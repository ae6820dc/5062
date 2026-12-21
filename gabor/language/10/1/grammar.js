import { subjects, adj, hu, target, lang } from "./dictionary.js";
export const types = ["Kijelentő", "Kérdő", "Tagadó", "Felkiáltó"];
export const lengths = ["Rövid", "Helyhatározós", "Hely- és időhatározós"];
export const levels = ["Jelen", "Múlt"];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const join = (...words) => words.filter(Boolean).join(" ");
export function* plans(frames, cfg = {}) {
  for (const frame of frames)
    for (let group = 0; group <= subjects[0].length / 4; group++)
      for (let subject = 0; subject < 4; subject++)
        for (const type of cfg.types || types.keys())
          for (const tense of levels.keys())
            for (const length of lengths.keys()) {
              if (
                (cfg.level >= 0 && tense !== cfg.level) ||
                (cfg.length >= 0 && length !== cfg.length)
              )
                continue;
              if (frame.state !== undefined) {
                const k = 4 * frame.state + subject;
                yield {
                  group,
                  frame: {
                    ...frame,
                    items: [
                      [
                        adj[0][k],
                        adj[1][
                          k + (lang === "ar" && (tense || type === 2) ? 8 : 0)
                        ],
                      ],
                    ],
                  },
                  subject,
                  type,
                  tense,
                  length,
                };
              } else yield { group, frame, subject, type, tense, length };
            }
}
export function pattern(plan) {
  if (plan.frame.state !== undefined)
    return description(plan, plan.frame.state);
  const {
    frame: { verb, quoted },
    group,
    subject: i,
    type,
    tense: p,
    length: l,
  } = plan;
  const q = type === 1,
    n = type === 2,
    e = type === 3,
    plural = +(i >= 2);
  const end = q ? "?" : e ? "!" : ".";
  const [H, ...hv] = hu,
    [T, ...tv] = target,
    v = tv[verb],
    s = group ? subjects[1][4 * (group - 1) + i] : T[i],
    time = l === 2 ? T[4 + p] : "",
    place = l ? T[5 + l] : "";
  const h =
    cap(
      join(
        group ? subjects[0][4 * (group - 1) + i] : H[i],
        l === 2 && H[4 + p],
        l && H[5 + l],
        n && "nem",
        hv[verb][1 + 2 * p + Number(i === 3)],
        quoted ? "ezt: „@”" : "@",
      ),
    ) + end;
  let o = quoted
    ? {
        fr: "« @ »",
        es: "«@»",
        it: "«@»",
        ru: "«@»",
        ja: "「@」",
        la: "“@”",
        ar: "«@»",
        zh: "“@”",
      }[lang]
    : "@";
  let text;
  switch (lang) {
    case "fr": {
      const aux = p ? ["a", "ont"][plural] : v[plural];
      const pred = n
        ? (/^[aeioué]/.test(aux) ? "n’" : "ne ") + aux + " pas"
        : aux;
      text =
        cap(join(q && "est-ce que", s, pred, p && v[2], o, place, time)) +
        (q || e ? " " : "") +
        end;
      break;
    }
    case "es":
      text =
        (q ? "¿" : e ? "¡" : "") +
        cap(
          join(
            time,
            q ? "" : s,
            n && "no",
            v[2 * p + plural],
            q && s,
            o,
            place,
          ),
        ) +
        end;
      break;
    case "it":
      text =
        cap(
          join(
            time,
            s,
            n && "non",
            p ? ["ha", "hanno"][plural] : v[plural],
            p && v[2],
            o,
            place,
          ),
        ) + end;
      break;
    case "ru":
      text =
        cap(
          join(
            s,
            time,
            place,
            n && "не",
            p ? v[2] + ["", "а", "и", "и"][i] : v[plural],
            o,
          ),
        ) + end;
      break;
    case "ja": {
      const polite =
        v[0].slice(0, -2) +
        ["ます", "ません", "ました", "ませんでした"][2 * p + Number(n)];
      text =
        (time ? time + "、" : "") +
        s +
        "は" +
        (place ? place + "で" : "") +
        o +
        "を" +
        (e ? v[1 + 2 * p] : polite) +
        (q ? "か。" : e ? "！" : "。");
      break;
    }
    case "la": {
      const finite = v[2 * p + plural];
      text =
        cap(
          join(q && finite + "ne", s, time, place, o, n && "non", !q && finite),
        ) + end;
      break;
    }
    case "ar": {
      const initial = q || e;
      const finite = v[4 * p + (initial ? Number(i === 1) : i)].replaceAll(
        "_",
        " ",
      );
      text =
        join(
          q && "هل",
          !initial && s,
          n && (p ? "ما" : "لا"),
          initial ? finite.split(" ")[0] : finite,
          initial && s,
          initial && finite.split(" ")[1],
          o,
          place,
          time,
        ) + (q ? "؟" : end);
      break;
    }
    case "zh":
      text =
        s +
        time +
        place +
        (n && !p && verb === 4
          ? "看不见"
          : (n ? (p ? "没" : "不") : "") + v[0]) +
        (p && !n ? "了" : "") +
        o +
        (q ? "吗？" : e ? "！" : "。");
      break;
  }
  return [h, text];
}
export const render = (plan, item) =>
  pattern(plan).map((t, i) => t.replace("@", () => item[i]));
export function generator(frames, cfg) {
  const choices = [...plans(frames, cfg)];
  return (previous) => {
    let pair;
    do {
      const plan = pick(choices);
      pair = render(plan, pick(plan.frame.items));
    } while (previous && pair.every((s, i) => s === previous[i]));
    return pair;
  };
}

function description({ group, subject: i, type, tense: p, length: l }, state) {
  const q = type === 1,
    n = type === 2,
    e = type === 3,
    plural = +(i >= 2),
    many = +(i === 3);
  const end = q ? "?" : e ? "!" : ".",
    [H] = hu,
    [T] = target;
  const s = group ? subjects[1][4 * (group - 1) + i] : T[i],
    time = l === 2 ? T[4 + p] : "",
    place = l ? T[5 + l] : "";
  const h =
    cap(
      join(
        group ? subjects[0][4 * (group - 1) + i] : H[i],
        l === 2 && H[4 + p],
        l && H[5 + l],
        n && "nem",
        n && p && (many ? "voltak" : "volt"),
        "@",
        !n && p && (many ? "voltak" : "volt"),
      ),
    ) + end;
  const idx = p * 2 + plural;
  let text;
  switch (lang) {
    case "fr": {
      const aux = ["est", "sont", "était", "étaient"][idx];
      text =
        cap(
          join(
            q && "est-ce que",
            s,
            n ? (plural && !p ? "ne " : "n’") + aux + " pas" : aux,
            "@",
            place,
            time,
          ),
        ) +
        (q || e ? " " : "") +
        end;
      break;
    }
    case "es": {
      const cop = (
        state
          ? ["está", "están", "estaba", "estaban"]
          : ["es", "son", "era", "eran"]
      )[idx];
      text =
        (q ? "¿" : e ? "¡" : "") +
        cap(join(time, q ? "" : s, n && "no", cop, q && s, "@", place)) +
        end;
      break;
    }
    case "it":
      text =
        cap(
          join(
            time,
            s,
            n && "non",
            ["è", "sono", "era", "erano"][idx],
            "@",
            place,
          ),
        ) + end;
      break;
    case "ru":
      text =
        cap(
          join(
            s,
            time,
            place,
            n && "не",
            p && ["был", "была", "были", "были"][i],
            "@",
          ),
        ) + end;
      break;
    case "ja":
      text =
        (time ? time + "、" : "") +
        s +
        "は" +
        (place ? place + "では" : "") +
        "@" +
        (state
          ? ["います", "いません", "いました", "いませんでした"]
          : ["です", "ではありません", "でした", "ではありませんでした"])[
          2 * p + Number(n)
        ] +
        (q ? "か。" : e ? "！" : "。");
      break;
    case "la": {
      const aux = ["est", "sunt", "erat", "erant"][idx];
      text =
        cap(join(q && aux + "ne", s, time, place, n && "non", "@", !q && aux)) +
        end;
      break;
    }
    case "ar":
      text =
        join(
          q && "هل",
          s,
          time,
          place,
          p && n && "ما",
          p
            ? ["كان", "كانت", "كانا", "كانوا"][i]
            : n && ["ليس", "ليست", "ليسا", "ليسوا"][i],
          "@",
        ) + (q ? "؟" : end);
      break;
    case "zh":
      text =
        s +
        (time || (p ? "以前" : "")) +
        place +
        (n ? "不" : "很") +
        "@" +
        (q ? "吗？" : e ? "！" : "。");
      break;
  }
  return [h, text];
}
