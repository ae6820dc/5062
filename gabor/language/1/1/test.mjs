import { readFileSync as file } from "node:fs";
import assert from "node:assert/strict";
import { plans, pattern, generator } from "./grammar.js";
import { lexicon } from "./semantics.js";
import { statistics } from "./stats.js";
const rows = JSON.parse(file("pairs.json"));
const cfg = {
  level: -1,
  length: -1,
  types: [0, 1, 2, 3],
  rate: 1,
  pause: 1,
  gap: 2,
};
const lex = lexicon(rows);
assert.equal(
  new Set(rows.map((r) => r.slice(0, 2).join(":"))).size,
  rows.length,
);
for (const [h, e, p, a, obj, visible] of rows) {
  if (a) assert(p === "noun" && /r[óő]l$/.test(a) && obj.endsWith("t"));
  if (visible) assert(obj);
}
const result = statistics(rows, cfg);
console.log(result);
for (const list of [result.all.types, result.all.lengths, result.all.levels])
  assert.equal(
    list.reduce((a, b) => a + b),
    result.all.pairs,
  );
assert(
  result.all.theory >= result.all.grammar &&
    result.all.grammar >= result.all.pairs,
);
assert(result.current === result.all.pairs);
const next = generator(lex, cfg);
let prev;
for (let i = 0; i < 10000; i++) {
  const pair = next(prev);
  pair.forEach((s, j) => {
    assert(s !== prev?.[j]);
    assert(!/undefined|#|  /.test(s), s);
    assert(/[.!?]$/.test(s));
  });
  prev = pair;
}
const sample = [
  ["vár", "castle", "noun", "várról", "várat", true],
  ["vár", "wait", "verb"],
  ["kastély", "castle", "noun", "kastélyról", "kastélyt", true],
];
const tiny = lexicon(sample);
const unique = [new Set(), new Set()],
  pairs = new Set();
let count = 0n;
for (const plan of plans()) {
  const t = pattern(plan);
  assert(
    t.every((s) => s.split("#").length === 2 && !/undefined|null/.test(s)),
  );
  for (const o of tiny[plan.key]) {
    const pair = t.map((s, i) =>
      s.replace("#", !i && plan.subject[2] >= 3 && o[2] ? o[2] : o[i]),
    );
    pairs.add(pair.join("|"));
    pair.forEach((s, i) => unique[i].add(s));
    count += BigInt(
      pair
        .join(" ")
        .split(" ")
        .filter((w) => /\p{L}/u.test(w)).length,
    );
  }
}
const small = statistics(sample, cfg).all;
for (const [key, n] of Object.entries({
  pairs: pairs.size,
  hu: unique[0].size,
  en: unique[1].size,
  words: count,
}))
  assert.equal(small[key], BigInt(n), key);
for (const [v, m, type, h, e] of [
  [2, 1, 1, "Az orvos írt #?", "Did the doctor write #?"],
  [2, 4, 0, "Az orvos már írt #.", "The doctor has already written #."],
  [6, 3, 2, "Az orvos éppen nem eszik #.", "The doctor is not eating #."],
  [7, 1, 0, "Az orvos # ivott.", "The doctor drank #."],
  [5, 2, 0, "Az orvos rajzolná #.", "The doctor would draw #."],
  [9, 0, 1, "Az orvos #?", "Is the doctor #?"],
])
  assert.deepEqual(
    pattern({
      v,
      m,
      type,
      key: Object.keys({
        study: 1,
        talk: 1,
        write: 1,
        read: 1,
        photo: 1,
        draw: 1,
        food: 1,
        drink: 1,
        text: 1,
        quality: 1,
      })[v],
      subject: ["az orvos", "the doctor", 2],
      place: ["", ""],
      length: 0,
    }),
    [h, e],
  );
console.log("OK");
