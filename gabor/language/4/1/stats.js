import { plans, pattern, types, lengths, levels } from "./grammar.js";
import { lexicon } from "./semantics.js";
import { lang, subjects, adj, target, hu } from "./dictionary.js";
const seg =
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(lang, { granularity: "word" })
    : null;
const words = (s) =>
  seg
    ? [...seg.segment(s)].filter((x) => x.isWordLike).length
    : (
        s.match(
          /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{M}]+/gu,
        ) || []
      ).length;
const zeros = (a) => a.map(() => 0n);
export function statistics(rows, cfg) {
  const frames = lexicon(rows),
    cache = new Map(),
    templates = [new Map(), new Map()];
  const all = {
    types: zeros(types),
    levels: zeros(levels),
    lengths: zeros(lengths),
    pairs: 0n,
    hu: 0n,
    en: 0n,
    grammar: 0n,
    theory: 0n,
    words: 0n,
  };
  const nouns = rows.filter((r) => r.length === 5).length;
  let current = 0n;
  for (const plan of plans(frames)) {
    const { frame, type, tense, length } = plan,
      items = frame.items,
      n = BigInt(items.length);
    const t = pattern(plan);
    if (!cache.has(items))
      cache.set(items, {
        words: BigInt(items.reduce((s, p) => s + words(p[0]) + words(p[1]), 0)),
        unique: [0, 1].map((i) => new Set(items.map((x) => x[i]))),
      });
    const group = cache.get(items);
    all.words += group.words + n * BigInt(words(t[0]) + words(t[1]));
    all.pairs += n;
    all.grammar +=
      frame.state !== undefined
        ? 2n
        : BigInt(frame.quoted ? rows.length - nouns : nouns);
    all.theory += BigInt(rows.length + 2);
    all.types[type] += n;
    all.levels[tense] += n;
    all.lengths[length] += n;
    if (
      cfg.types.includes(type) &&
      (cfg.level < 0 || cfg.level === tense) &&
      (cfg.length < 0 || cfg.length === length)
    )
      current += n;
    t.forEach((s, i) => {
      const map = templates[i],
        set = group.unique[i];
      if (!map.has(s)) map.set(s, set);
      else if (map.get(s) !== set) map.set(s, new Set([...map.get(s), ...set]));
    });
  }
  for (const i of [0, 1])
    for (const set of templates[i].values())
      all[i ? "en" : "hu"] += BigInt(set.size);
  const forms = [0, 1].map(
    (i) =>
      new Set([
        ...adj[i],
        ...rows.flatMap((r) => (r.length === 5 ? [r[i], r[i + 3]] : [r[i]])),
      ]),
  );
  const vocabulary = [hu, target].reduce((n, [base, ...verbs], i) => {
    const actors = [...base.slice(0, 4), ...subjects[i]];
    const roots = [
      ...actors.filter((_, k) => k % 4 < 2),
      ...verbs.map((v) => v[0]),
      adj[i][0],
      adj[i][4],
      ...rows.map((r) => r[i]),
    ];
    for (const word of [...actors, ...verbs.flat()]) forms[i].add(word);
    return n + new Set(roots).size;
  }, 0);
  const seconds =
    (all.words * 600n) / BigInt(Math.round(cfg.rate * 1500)) +
    (all.pairs * BigInt(Math.round((cfg.gap + cfg.pause) * 1000))) / 1000n;
  return {
    all,
    current,
    seconds,
    vocabulary,
    pos: { noun: nouns + 8, verb: 10, adj: 2, label: rows.length - nouns },
    topics: rows.length,
    categories: new Set(rows.map((r) => r[2].split(":")[0])).size + 2,
    semantics: frames.length,
    structures: frames.length * lengths.length,
    tenses: levels.length,
    variations: [hu, target].reduce((n, a) => n + a.slice(1).flat().length, 0),
    forms: forms[0].size + forms[1].size,
  };
}
