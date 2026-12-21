import { extras, qualities } from "./dictionary.js";
const article = (w) => (/^[aáeéiíoóöőuúüű]/.test(w) ? "az " : "a ");
export function lexicon(rows) {
  const lex = {
    quality: qualities.flatMap(([h, hp, e, c, cp, ec, es]) => [
      [h, e, hp],
      [c, ec, cp],
      ["a leg" + c, "the " + es, "a leg" + cp],
    ]),
    pair: [],
    topic: [],
    visible: [],
  };
  for (const [h, e, , about, obj, visible] of rows) {
    const label = h + " – " + e;
    lex.pair.push([
      article(h) + "„" + label + "” szópárt",
      "the word pair “" + label + "”",
    ]);
    if (about) lex.topic.push([article(h) + about, "about the " + e]);
    if (visible) lex.visible.push([article(h) + obj, "the " + e]);
  }
  for (const [key, items] of Object.entries(extras))
    lex[key] = items.map((x) => x.split("|"));
  return lex;
}
