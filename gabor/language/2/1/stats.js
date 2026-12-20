import {
  tenses,
  plans,
  render,
  types,
  levels,
  lengths,
  modes,
  rules,
  variationCount,
} from "./grammar.js";
import { subjects, contexts } from "./dictionary.js";
import { frames, lexicon } from "./semantics.js";
export const multiply = (...values) =>
  values.reduce((n, v) => n * BigInt(v), 1n);
const words = (s) => s.split(/\s+/).filter((w) => w !== "–").length;
// A sablon és a behelyettesíthető alakok külön halmazok.
export function capacity(rows, cfg = {}) {
  const lex = lexicon(rows),
    cache = new Map(),
    seen = [new Set(), new Set(), new Set()];
  const result = {
    hu: 0n,
    de: 0n,
    pairs: 0n,
    grammar: 0n,
    words: 0n,
    types: types.map(() => 0n),
    lengths: lengths.map(() => 0n),
    levels: levels.map(() => 0n),
  };
  // A névszói alanyok azonos személyben azonos ragozást kapnak.
  const people = new Map();
  for (const [h, d, p] of subjects) {
    if (!people.has(p))
      people.set(p, { sets: [new Set(), new Set(), new Set()], words: 0 });
    const group = people.get(p);
    if (!group.sets[2].has(h + "|" + d)) group.words += words(h) + words(d);
    [h, d, h + "|" + d].forEach((value, i) => group.sets[i].add(value));
  }
  for (const plan of plans(cfg, true)) {
    const { key, type, level, length } = plan;
    const id = key + (type === 2 ? "!" : "");
    if (!cache.has(id)) {
      const pieces = lex[key].map(([h, d]) => [
        h,
        type === 2 && ["draw", "read"].includes(key)
          ? /^ein(e|en)? /.test(d)
            ? "k" + d
            : "keine " + d
          : d,
      ]);
      const unique = [
        ...new Map(pieces.map((x) => [JSON.stringify(x), x])).values(),
      ];
      cache.set(id, {
        counts: [
          ...[0, 1].map((i) => new Set(unique.map((a) => a[i])).size),
          unique.length,
        ].map(BigInt),
        words: BigInt(unique.reduce((n, [a, b]) => n + words(a) + words(b), 0)),
      });
    }
    const data = cache.get(id);
    const [h, d] = render(plan, ["#", "ein #"]);
    const shells = [h, d, h + "|" + d];
    for (const [i, name] of ["hu", "de", "pairs"].entries()) {
      const shell = shells[i];
      if (seen[i].has(shell)) continue;
      seen[i].add(shell);
      const group = people.get(plan.subject[2]);
      const factor = type === 3 ? 1n : BigInt(group.sets[i].size);
      const count = data.counts[i] * factor;
      result[name] += count;
      if (i === 2) {
        result.types[type] += count;
        result.lengths[length] += count;
        result.levels[level] += count;
        result.grammar +=
          count +
          factor *
            BigInt(
              key === "read"
                ? lex.draw.length
                : key === "draw"
                  ? lex.read.length
                  : 0,
            );
        const subjectWords =
          type === 3 ? 0 : words(plan.subject[0]) + words(plan.subject[1]);
        result.words +=
          factor * data.words +
          BigInt(words(h) + words(d) - 3 - subjectWords) * count;
        if (type !== 3) result.words += BigInt(group.words) * data.counts[i];
      }
    }
  }
  result.theory = multiply(
    subjects.length,
    contexts.length,
    modes.length,
    types.length,
    lengths.length,
    Object.keys(frames).length,
    Object.values(lex).reduce((n, a) => n + a.length, 0),
  );
  return result;
}
export function statistics(rows, cfg) {
  const all = capacity(rows),
    now =
      cfg.length === -1 &&
      cfg.level === -1 &&
      cfg.types?.length === types.length
        ? all
        : capacity(rows, cfg);
  const pos = {};
  for (const [, , p] of rows) pos[p] = (pos[p] || 0) + 1;
  const seconds =
    (all.words * 600n) / BigInt(Math.round(cfg.rate * 1500)) +
    (all.pairs * BigInt(Math.round((cfg.gap + cfg.pause) * 1000))) / 1000n;
  return {
    all,
    tenses: new Set(Object.values(tenses)).size,
    current: now.pairs,
    seconds,
    pos,
    grammar: Object.keys(rules).length,
    semantics: Object.keys(frames).length,
    categories: new Set(Object.values(frames)).size,
    structures: Object.keys(frames).length * lengths.length,
    variations: variationCount,
    topics: rows.filter((r) => r[3]).length,
  };
}
