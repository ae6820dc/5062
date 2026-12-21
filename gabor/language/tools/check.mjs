import fs from "node:fs";
import assert from "node:assert/strict";
const dir = "../" + process.argv[2] + "/1/";
const read = (p) => fs.readFileSync(new URL(dir + p, import.meta.url));
const rows = JSON.parse(read("pairs.json")),
  inv = JSON.parse(read("inventory.json"));
const { statistics } = await import(dir + "stats.js");
const { types } = await import(dir + "grammar.js");
const cfg = {
  rate: 1,
  pause: 1,
  gap: 2,
  length: -1,
  level: -1,
  types: types.map((_, i) => i),
};
const s = statistics(rows, cfg);
assert.equal(s.current, s.all.pairs);
assert.equal(
  s.all.types.reduce((x, y) => x + y),
  s.current,
);
assert(s.all.theory >= s.all.grammar && s.all.grammar >= s.current);
s.size = ["inventory.json", "dictionary.js", "pairs.json"].reduce(
  (n, f) => n + read(f).length,
  0,
);
if (+process.argv[2] > 2) {
  const { lexicon } = await import(dir + "semantics.js");
  const { plans, render } = await import(dir + "grammar.js");
  const { lang } = await import(dir + "dictionary.js");
  let count = 0n;
  for (const plan of plans(lexicon(rows))) {
    count += BigInt(plan.frame.items.length);
    for (const item of [plan.frame.items[0], plan.frame.items.at(-1)]) {
      const pair = render(plan, item);
      for (const t of pair) assert(!/undefined|@|  |null|_/.test(t), t);
      if (plan.type === 1)
        assert(
          pair[1].endsWith({ ja: "か。", zh: "吗？", ar: "؟" }[lang] || "?"),
        );
    }
  }
  assert.equal(count, s.current);
  for (const [l, v] of [
    ["hu", inv.hu],
    [lang, inv.target],
  ]) {
    const ranges = JSON.parse(read("pending-" + l + ".json"));
    assert.equal(
      v.pending,
      ranges.reduce((n, [a, b]) => n + b - a + 1, 0),
    );
    assert.equal(v.unique, v.pending + v.active);
  }
  assert.equal(
    new Set(rows.map((r) => JSON.stringify(r.slice(0, 2)))).size,
    rows.length,
  );
}
console.log(
  JSON.stringify(s, (_, v) => (typeof v === "bigint" ? v.toString() : v)),
);
