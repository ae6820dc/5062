import {
  plans,
  pattern,
  levels,
  lengths,
  types,
  variationCount,
} from "./grammar.js";
import { subjects, contexts, verbs } from "./dictionary.js";
import { lexicon } from "./semantics.js";
const words = (s) => s.split(" ").filter((w) => /\p{L}/u.test(w)).length;
const zeros = (a) => a.map(() => 0n);
export function statistics(rows, cfg) {
  const lex = lexicon(rows),
    pos = {},
    forms = [new Set(), new Set()];
  for (const [h, e, p, about, obj, visible] of rows) {
    pos[p] = (pos[p] || 0) + 1;
    for (const w of [h, about, visible ? obj : null]) if (w) forms[0].add(w);
    forms[1].add(e);
  }
  const groups = {};
  for (const [key, items] of Object.entries(lex)) {
    groups[key] = {
      n: BigInt(items.length),
      unique: [0, 1].map((i) => BigInt(new Set(items.map((x) => x[i])).size)),
      words: BigInt(items.reduce((n, [a, b]) => n + words(a) + words(b), 0)),
      seen: [new Set(), new Set()],
    };
  }
  const all = {
    types: zeros(types),
    levels: zeros(levels),
    lengths: zeros(lengths),
    pairs: 0n,
    hu: 0n,
    en: 0n,
    grammar: 0n,
    words: 0n,
  };
  const role = {
    quality: ["quality"],
    topic: ["topic"],
    food: ["food", "drink"],
    drink: ["food", "drink"],
    pair: ["pair", "text", "visible"],
    text: ["pair", "text", "visible"],
    visible: ["pair", "text", "visible"],
  };
  let current = 0n;
  for (const plan of plans()) {
    const { key, type, m, length } = plan,
      g = groups[key],
      tpl = pattern(plan);
    all.pairs += g.n;
    all.types[type] += g.n;
    all.levels[m] += g.n;
    all.lengths[length] += g.n;
    all.grammar += role[key].reduce((n, k) => n + groups[k].n, 0n);
    all.words += g.words + BigInt(words(tpl.join(" "))) * g.n;
    if (
      cfg.types.includes(type) &&
      (cfg.length < 0 || length === cfg.length) &&
      (type === 3 || cfg.level < 0 || m === cfg.level)
    )
      current += g.n;
    tpl.forEach((s, i) => g.seen[i].add(s));
  }
  for (const g of Object.values(groups)) {
    all.hu += BigInt(g.seen[0].size) * g.unique[0];
    all.en += BigInt(g.seen[1].size) * g.unique[1];
  }
  const categories = Object.keys(groups).length,
    semantics = Object.keys(verbs).length + 1;
  all.theory =
    BigInt(
      types.length *
        (levels.length + 1) *
        subjects.length *
        lengths.length *
        (1 + contexts.length + 2) *
        semantics,
    ) * Object.values(groups).reduce((n, g) => n + g.n, 0n);
  const seconds =
    (all.words * 600n) / BigInt(Math.round(cfg.rate * 1500)) +
    (all.pairs * BigInt(Math.round((cfg.gap + cfg.pause) * 1000))) / 1000n;
  return {
    all,
    current,
    seconds,
    pos,
    topics: lex.topic.length,
    categories,
    semantics,
    structures: semantics * lengths.length,
    tenses: 3,
    variations: variationCount,
    forms: forms[0].size + forms[1].size,
  };
}
