import { objects, qualities } from "./dictionary.js";
export const frames = {
  tell: "téma",
  photo: "fényképezhető",
  topic: "téma",
  report: "téma",
  study: "szópár",
  read: "olvasmány",
  draw: "ábrázolható",
  quality: "tulajdonság",
};
const article = (w) => (/^[aáeéiíoóöőuúüű]/i.test(w) ? "az " : "a ");
export function lexicon(rows) {
  const tell = [],
    photo = [],
    topics = [],
    study = [];
  for (const [
    h,
    d,
    pos,
    about,
    acc,
    noun,
    obj,
    categories,
    gender,
    dative,
  ] of rows) {
    const pair = "„" + h + " – " + d + "”";
    study.push([
      article(h) + pair + " szópárt",
      "das Wortpaar " + pair.replace("”", "“"),
    ]);
    if (about)
      topics.push([article(about) + about, "über " + acc + " " + noun]);
    if (dative)
      tell.push([
        article(about) + about,
        (gender === "die" ? "von der " : "vom ") + dative,
      ]);
    if (
      obj &&
      categories?.some((c) => visible.has(c)) &&
      h !== "kontinens" &&
      !(h === "kerékpár" && d === "Rad")
    )
      photo.push([article(obj) + obj, acc + " " + noun]);
  }
  const expand = (rows) =>
    rows.flatMap(([h, hp, d, dp]) => [
      [h, d],
      [hp, dp],
    ]);
  const adj = (plural) =>
    qualities.flatMap((q) =>
      q
        .slice(0, 3)
        .map((w, i) => [
          (i === 2 ? "a " : "") +
            w +
            (plural ? (w.includes("óvatos") ? "ak" : "ek") : ""),
          q[i + 3],
        ]),
    );
  return {
    tell,
    photo,
    topic: topics,
    report: topics,
    study,
    read: expand(objects.text),
    draw: expand(objects.image),
    singular: adj(false),
    plural: adj(true),
  };
}
export function category(frame, p) {
  if (frame !== "quality") return frame;
  if (p === 2 || p === 5) return null;
  return p >= 3 ? "plural" : "singular";
}
const visible = new Set(
  "Landforms|Vegetables|Buildings|Tools|Musical instruments|Fruits|Places of worship|Bodies of water|Clothing|Horses|Vehicles|Headwear|Dogs|Containers|Roads|Baby animals|Flowers|Herbs".split(
    "|",
  ),
);
