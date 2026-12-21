import { subjects, contexts, clauses, verbs } from "./dictionary.js";
export const types = ["Kijelentő", "Kérdő", "Tagadó", "Felszólító"];
export const lengths = ["Rövid", "Közepes", "Összetett"];
export const levels = [
  "Jelen és felszólítás",
  "Múlt",
  "Feltételes",
  "Folyamatos jelen",
  "Befejezett jelen",
  "Jövő",
  "Lehetőség",
];
const future = "fogok fogsz fog fogunk fogtok fognak".split(" ");
const infinitives =
  "tanulni beszélni írni olvasni fényképezni rajzolni enni inni olvasni".split(
    " ",
  );
const modal = [
  "tanulhatom tanulhatod tanulhatja tanulhatjuk tanulhatjátok tanulhatják",
  "beszélhetek beszélhetsz beszélhet beszélhetünk beszélhettek beszélhetnek",
  "írhatok írhatsz írhat írhatunk írhattok írhatnak",
  "olvashatok olvashatsz olvashat olvashatunk olvashattok olvashatnak",
  "fényképezhetem fényképezheted fényképezheti fényképezhetjük fényképezhetitek fényképezhetik",
  "rajzolhatom rajzolhatod rajzolhatja rajzolhatjuk rajzolhatjátok rajzolhatják",
  "ehetek ehetsz ehet ehetünk ehettek ehetnek",
  "ihatok ihatsz ihat ihatunk ihattok ihatnak",
  "olvashatom olvashatod olvashatja olvashatjuk olvashatjátok olvashatják",
];
const tables = Object.values(verbs).map((row) =>
  row.slice(0, 5).map((s) => s.split(" ")),
);
export const variationCount =
  tables.flat(2).length +
  modal.length * 6 +
  infinitives.length +
  future.length +
  6;
const join = (...a) => a.filter(Boolean).join(" ");
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const byPerson = Array.from({ length: 6 }, (_, i) =>
  subjects.filter((s) => s[2] === i),
);
const representatives = byPerson.map((group) => group[0]);
export function* plans(cfg = {}, compact = false) {
  for (let type = 0; type < 4; type++) {
    if (cfg.types && !cfg.types.includes(type)) continue;
    for (const [v, row] of [
      ...Object.values(verbs),
      [, , , , , "quality"],
    ].entries()) {
      const key = row[5];
      for (let m = 0; m < (type === 3 ? 1 : levels.length); m++) {
        if (key === "quality" && (m === 3 || m === 6)) continue;
        if (type !== 3 && cfg.level >= 0 && cfg.level !== m) continue;
        for (let length = 0; length < 3; length++) {
          if (cfg.length >= 0 && cfg.length !== length) continue;
          // A tárgy helyét fényképezéskor nem ismerjük.
          const places =
            length !== 1
              ? [["", ""]]
              : key === "visible" && v === 4
                ? [
                    ["újra", "again"],
                    ["óvatosan", "carefully"],
                  ]
                : contexts;
          for (const place of places)
            for (const subject of compact ? representatives : subjects) {
              if (type === 3 && ![1, 4].includes(subject[2])) continue;
              yield { type, v, key, m, length, place, subject };
            }
        }
      }
    }
  }
}
export function pattern({
  type,
  v,
  key,
  m,
  length,
  place: [loc, where],
  subject: [h, e, p],
}) {
  const q = type === 1,
    neg = type === 2,
    cmd = type === 3,
    third = p === 2;
  if (key === "quality") {
    const be = third ? "is" : p === 0 ? "am" : "are";
    const aux = [
      be,
      third || p === 0 ? "was" : "were",
      "would",
      null,
      third ? "has" : "have",
      "will",
    ][m];
    const copula = [
      ["vagyok", "vagy", "", "vagyunk", "vagytok", ""],
      "voltam voltál volt voltunk voltatok voltak".split(" "),
      "lennék lennél lenne lennénk lennétek lennének".split(" "),
      null,
      "voltam voltál volt voltunk voltatok voltak".split(" "),
      "leszek leszel lesz leszünk lesztek lesznek".split(" "),
    ][m][p];
    const hu = cmd
      ? join(p === 1 ? "légy" : "legyetek", "#", loc)
      : join(
          h,
          loc,
          m === 4 && (neg ? "még" : "már"),
          neg && "nem",
          neg && copula,
          "#",
          !neg && copula,
        );
    const en = cmd
      ? join("be", "#", where)
      : join(
          q ? aux : e,
          q ? e : aux,
          neg && "not",
          m === 4 && !neg && "already",
          m === 4 ? "been" : m >= 2 ? "be" : "",
          "#",
          where,
          m === 4 && neg && "yet",
        );
    return finish(hu, en.replace(" can not ", " cannot "), m, length, q, cmd);
  }
  const [[base, s, past, part, ing], present, preterite, cond, command] =
    tables[v];
  let hv = [present, preterite, cond, present, preterite][m]?.[p];
  let aux = third ? "does" : "do",
    verb = third ? s : base;
  if (m === 1) {
    aux = "did";
    verb = past;
  }
  if (m === 2) {
    aux = "would";
    verb = base;
  }
  if (m === 3) {
    aux = third ? "is" : p === 0 ? "am" : "are";
    verb = ing;
  }
  if (m === 4) {
    aux = third ? "has" : "have";
    verb = part;
  }
  if (m === 5) {
    aux = "will";
    verb = base;
    hv = join(
      ["pair", "visible", "text"].includes(key)
        ? "fogom fogod fogja fogjuk fogjátok fogják".split(" ")[p]
        : future[p],
      infinitives[v],
    );
  }
  if (m === 6) {
    aux = "can";
    verb = base;
    hv = modal[v].split(" ")[p];
  }
  if (m < 2) {
    if (q || neg) verb = base;
    else aux = "";
  }
  const adverb = m === 3 ? "éppen" : m === 4 ? (neg ? "még" : "már") : "";
  const hu =
    !cmd && !neg && ["food", "drink"].includes(key) && m !== 4
      ? join(h, loc, adverb, "#", hv)
      : cmd
        ? join(command[p === 1 ? 0 : 1], "#", loc)
        : join(h, loc, adverb, neg && "nem", hv, "#");
  const en = cmd
    ? join(base, "#", where)
    : join(
        q ? aux : e,
        q ? e : aux,
        neg && "not",
        m === 4 && !neg && "already",
        verb,
        "#",
        where,
        m === 4 && neg && "yet",
      );
  return finish(hu, en.replace(" can not ", " cannot "), m, length, q, cmd);
}
function finish(hu, en, m, length, q, cmd) {
  const clause = cmd ? 0 : [0, 1, 2, 3, 4, 5, 0][m];
  return [hu, en].map(
    (s, i) =>
      cap(s) +
      (length === 2 ? (i ? " " : ", ") + clauses[clause][i] : "") +
      (q ? "?" : cmd ? "!" : "."),
  );
}
const random = new Uint32Array(1);
export function pick(a) {
  if (!a.length) throw Error("Üres választék");
  const range = 2 ** 32,
    limit = range - (range % a.length);
  let n;
  do {
    n = globalThis.crypto?.getRandomValues
      ? crypto.getRandomValues(random)[0]
      : Math.floor(Math.random() * range);
  } while (n >= limit);
  return a[n % a.length];
}
export function generator(lex, cfg) {
  const groups = new Map();
  for (const plan of plans(cfg, true)) {
    const key = plan.type + "-" + plan.v;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(plan);
  }
  const choices = [...groups.values()];
  return (previous) => {
    let result;
    do {
      const plan = pick(pick(choices)),
        object = pick(lex[plan.key]);
      result = pattern({
        ...plan,
        subject: pick(byPerson[plan.subject[2]]),
      }).map((s, i) =>
        s.replace(
          "#",
          i === 0 && plan.subject[2] >= 3 && object[2] ? object[2] : object[i],
        ),
      );
    } while (previous && result.some((s, i) => s === previous[i]));
    return result;
  };
}
