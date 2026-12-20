import assert from "node:assert/strict";
import { capacity, multiply } from "./stats.js";
import { plans, render, generator } from "./grammar.js";
import { lexicon } from "./semantics.js";
import pairs from "./pairs.json" with { type: "json" };
import inventory from "./inventory.json" with { type: "json" };
import fs from "node:fs";
const lex = lexicon(pairs);
for (const [i, lang] of ["hu", "de"].entries()) {
  const pending = JSON.parse(fs.readFileSync("pending-" + lang + ".json"));
  const active = new Set(pairs.map((r) => r[i]));
  assert.equal(active.size, inventory[lang].active);
  assert.equal(new Set([...pending, ...active]).size, inventory[lang].unique);
  assert.ok(pending.every((w) => !active.has(w)));
}
assert.equal(multiply(2 ** 30, 2 ** 30, 3), 3458764513820540928n);
const all = [...plans()];
function example(frame, person, m, type, length, word, hu, de) {
  const plan = all.find(
    (p) =>
      p.frame === frame &&
      p.subject[0] === person &&
      p.m === m &&
      p.type === type &&
      p.length === length,
  );
  const item = lex[plan.key].find((x) => x[0] === word);
  assert.deepEqual(render(plan, item), [hu, de]);
}
example(
  "tell",
  "a tanár",
  0,
  0,
  0,
  "az ablakról",
  "A tanár az ablakról mesél.",
  "Der Lehrer erzählt vom Fenster.",
);
example(
  "topic",
  "a tanár",
  0,
  1,
  0,
  "a házról",
  "A tanár a házról beszél?",
  "Spricht der Lehrer über das Haus?",
);
example(
  "photo",
  "a diákok",
  1,
  0,
  0,
  "a kutyát",
  "A diákok a kutyát fényképezték.",
  "Die Schüler fotografierten den Hund.",
);
example(
  "read",
  "én",
  2,
  2,
  2,
  "könyvet",
  "Én nem olvasnék könyvet, ha csend lenne.",
  "Ich würde kein Buch lesen, wenn es ruhig wäre.",
);
example(
  "quality",
  "ti",
  3,
  3,
  0,
  "óvatosabbak",
  "Legyetek óvatosabbak!",
  "Seid vorsichtiger!",
);
example("draw", "te", 3, 3, 0, "házat", "Rajzolj házat!", "Zeichne ein Haus!");
example(
  "report",
  "mi",
  1,
  0,
  2,
  "a házról",
  "Mi a házról írtunk, amikor csend volt.",
  "Wir schrieben über das Haus, als es ruhig war.",
);
assert(!lex.read.some((x) => x[0] === "kutyát"));
assert(!all.some((p) => p.type === 3 && ![1, 4].includes(p.subject[2])));
assert(!all.some((p) => p.frame === "photo" && p.context[0] === "otthon"));
const tiny = pairs.filter((r) => ["kutya", "ház", "ló", "gebe"].includes(r[0]));
const smallCfg = { length: 0 };
const mini = lexicon(tiny),
  sets = [new Set(), new Set(), new Set()];
for (const p of plans(smallCfg))
  for (const obj of mini[p.key]) {
    const result = render(p, obj);
    assert(!result.join().includes("undefined"));
    [...result, result.join("|")].forEach((v, i) => sets[i].add(v));
  }
const check = capacity(tiny, smallCfg);
assert.deepEqual(
  sets.map((s) => BigInt(s.size)),
  [check.hu, check.de, check.pairs],
);
const full = capacity(pairs);
for (const field of ["types", "lengths", "levels"])
  assert.equal(
    full[field].reduce((a, b) => a + b),
    full.pairs,
  );
const next = generator(lex, {});
console.time("10000");
let prev;
for (let i = 0; i < 10000; i++) {
  const pair = next(prev);
  assert(pair.every((v, k) => v !== prev?.[k] && /[?!.]$/.test(v)));
  prev = pair;
}
console.timeEnd("10000");
console.log(full);
