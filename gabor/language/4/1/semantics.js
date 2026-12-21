import { adj } from "./dictionary.js";
// Verb order follows the inflection tables. Only compatible objects enter a frame.
const concrete = ["animal", "fruit", "food", "item", "nature", "place"];
const allowed = [
  ["text"],
  ["text"],
  [],
  ["text"],
  concrete,
  concrete,
  concrete.filter((x) => x !== "place" && x !== "nature"),
  ["fruit", "food", "item"],
  ["fruit", "food"],
  ["fruit"],
];
export function lexicon(rows) {
  const names = rows.filter((r) => r.length === 3).map(([h, t]) => [h, t]);
  const frames = [];
  for (const [verb, categories] of allowed.entries()) {
    if (verb < 4) frames.push({ verb, quoted: true, items: names });
    if (categories.length)
      frames.push({
        verb,
        quoted: false,
        items: rows
          .filter((r) => categories.includes(r[2]))
          .map((r) => r.slice(3)),
      });
  }
  for (let state = 0; state < 2; state++)
    frames.push({ state, items: [adj.map((a) => a[state * 4])] });
  return frames;
}
