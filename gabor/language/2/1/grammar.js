import {
  subjects,
  contexts,
  verbs,
  conditional,
  clauses,
} from "./dictionary.js";
import { frames, category } from "./semantics.js";
export const types = ["Kijelentő", "Kérdő", "Tagadó", "Felszólító"];
export const lengths = ["Rövid", "Közepes", "Összetett"];
export const levels = ["Jelen és felszólítás", "Múlt", "Feltételes"];
export const modes = Object.keys(clauses);
export const tenses = {
  present: "jelen",
  past: "múlt",
  conditional: "jelen",
  command: "jelen",
};
const inflections = Object.fromEntries(
  Object.entries(verbs).map(([v, forms]) => [
    v,
    forms.map((s) => s.split(" ")),
  ]),
);
export const variationCount =
  Object.values(inflections).flat(2).length + conditional.split(" ").length;
export const rules = {
  place: (t, m, p, l, c, v) => v !== "photo" || c < 4 || c > 6,
  time: (t, m, p, l, c) =>
    m !== 1 || !["holnap", "jövő héten"].includes(contexts[c][0]),
  person: (t, m, p) => t !== 3 || p === 1 || p === 4,
  mood: (t, m) => (t === 3) === (m === 3),
  context: (t, m, p, l, c) => (l === 0 ? c === 0 : l === 1 ? c !== 0 : c === 0),
  agreement: (t, m, p, l, c, v) => v !== "quality" || ![2, 5].includes(p),
};
const tests = Object.values(rules);
const byPerson = subjects.reduce((groups, subject) => {
  (groups[subject[2]] ??= []).push(subject);
  return groups;
}, []);
export function* plans(cfg = {}, compact = false) {
  for (let type = 0; type < types.length; type++) {
    if (cfg.types && !cfg.types.includes(type)) continue;
    for (let m = 0; m < modes.length; m++) {
      const level = m === 3 ? 0 : m;
      if (cfg.level >= 0 && level !== cfg.level && type !== 3) continue;
      for (let length = 0; length < lengths.length; length++) {
        if (cfg.length >= 0 && length !== cfg.length) continue;
        for (const frame of Object.keys(frames))
          for (const subject of compact
            ? byPerson.filter(Boolean).map((g) => g[0])
            : subjects)
            for (const context of contexts) {
              const p = subject[2],
                c = contexts.indexOf(context);
              if (!tests.every((test) => test(type, m, p, length, c, frame)))
                continue;
              yield {
                type,
                m,
                level,
                length,
                subject,
                context,
                frame,
                key: category(frame, p),
              };
            }
      }
    }
  }
}
const join = (...a) => a.filter(Boolean).join(" ");
const capitalize = (s) => s[0].toUpperCase() + s.slice(1);
export function render(
  { type, m, length, subject: [h, d, p], context: [ht, dt], frame },
  [ho, do_],
) {
  const cmd = type === 3,
    neg = type === 2,
    q = type === 1,
    adj = frame === "quality";
  const forms = inflections[frame],
    i = cmd ? Number(p === 4) : p;
  const hv = forms[m][i],
    dv =
      m === 2
        ? (adj ? "wäre wärst wäre wären wärt wären" : conditional).split(" ")[p]
        : forms[m + 4][i];
  const tail = m === 2 && !adj ? forms[6][0] : "";
  const indefinite = ["draw", "read"].includes(frame);
  const no = neg && indefinite;
  if (no) do_ = /^ein(e|en)? /.test(do_) ? "k" + do_ : "keine " + do_;
  const first = cmd ? "" : h;
  const hu =
    cmd || neg
      ? join(first, neg && "nem", hv, ht, ho)
      : join(first, ht, ho, hv);
  const de = join(
    cmd ? dv : q ? join(dv, d) : join(d, dv),
    dt,
    neg && !no && !["study", "photo"].includes(frame) && "nicht",
    do_,
    neg && ["study", "photo"].includes(frame) && "nicht",
    tail,
  );
  const end = cmd ? "!" : q ? "?" : ".";
  return [hu, de].map(
    (s, k) =>
      capitalize(s) + (length === 2 ? ", " + clauses[modes[m]][k] : "") + end,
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
    if (!lex[plan.key]?.length) continue;
    const key = plan.type + "-" + plan.frame;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(plan);
  }
  const choices = [...groups.values()];
  return (previous) => {
    let result;
    do {
      const plan = pick(pick(choices));
      result = render(
        { ...plan, subject: pick(byPerson[plan.subject[2]]) },
        pick(lex[plan.key]),
      );
    } while (previous && result.some((s, i) => s === previous[i]));
    return result;
  };
}
