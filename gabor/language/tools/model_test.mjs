import fs from "node:fs";
import assert from "node:assert/strict";
const translations = [
  "La petite fille ne voit pas le chien.",
  "La niña pequeña no ve el perro.",
  "La bambina piccola non vede il cane.",
  "Маленькая девочка не видит собаку.",
  "小さな女の子は犬を見ません。",
  "Puella parva canem non videt.",
  "البنت الصغيرة لا ترى الكلب.",
  "小女孩看不见狗。",
];
for (let i = 3; i <= 10; i++) {
  const path = "../" + i + "/1/";
  const { plans, render, pattern } = await import(path + "grammar.js");
  const { lexicon } = await import(path + "semantics.js");
  const { statistics } = await import(path + "stats.js");
  const rows = JSON.parse(
    fs.readFileSync(new URL(path + "pairs.json", import.meta.url)),
  );
  // Count a smaller vocabulary independently, including ambiguous labels.
  const sample = rows
    .filter((r) => r.length === 5)
    .concat(rows.filter((r) => r.length === 3).slice(0, 3), [
      ["azonos", "one", "symbol:1"],
      ["azonos", "two", "symbol:2"],
      ["más", "two", "symbol:3"],
    ]);
  const cfg = {
    types: [2],
    length: 0,
    level: 0,
    pause: 0.5,
    gap: 2,
    rate: 1.5,
  };
  const frames = lexicon(sample);
  const seen = [new Set(), new Set(), new Set()];
  let selected = 0n;
  for (const plan of plans(frames)) {
    const [left, right] = pattern(plan);
    for (const item of plan.frame.items) {
      const h = left.replace("@", () => item[0]),
        t = right.replace("@", () => item[1]);
      seen[0].add(h);
      seen[1].add(t);
      seen[2].add(h + "|" + t);
      if (plan.type === 2 && !plan.length && !plan.tense) selected++;
    }
    if (plan.frame.verb === 8)
      assert(!plan.frame.items.some(([h]) => h === "a kutyát"));
  }
  const s = statistics(sample, cfg);
  assert.equal(selected, s.current);
  assert.equal(
    s.seconds,
    (s.all.words * 600n) / 2250n + (s.all.pairs * 2500n) / 1000n,
  );
  assert.deepEqual(
    seen.map((set) => BigInt(set.size)),
    [s.all.hu, s.all.en, s.all.pairs],
  );
  const plan = [...plans(frames, cfg)].find(
    (p) => p.group === 0 && p.subject === 1 && p.frame.verb === 4,
  );
  assert.deepEqual(render(plan, plan.frame.items[0]), [
    "A kislány nem látja a kutyát.",
    translations[i - 3],
  ]);
  console.log(i, "OK");
}
