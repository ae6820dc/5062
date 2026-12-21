import { types, levels, lengths } from "./grammar.js";
const format = (n) => n.toLocaleString("hu-HU", { maximumFractionDigits: 2 });
export function report(el, s, u) {
  el.replaceChildren();
  function section(title, entries) {
    const h = document.createElement("h3"),
      dl = document.createElement("dl");
    h.textContent = title;
    for (const [name, value] of Object.entries(entries)) {
      const dt = document.createElement("dt"),
        dd = document.createElement("dd");
      dt.textContent = name;
      dd.textContent = format(value);
      dl.append(dt, dd);
    }
    el.append(h, dl);
  }
  const { hu: h, target: d } = s.inventory,
    a = s.all;
  section("Használat", {
    Összesen: u.generated,
    Induláskor: u.generated - u.manual - u.auto,
    Kézi: u.manual,
    Automatikus: u.auto,
    "Végigolvasott párok": u.complete,
    "Beszéd (mp)": u.speechMs / 1000,
    "Automatikus üzem (mp)": u.autoMs / 1000,
  });
  section("Mondatpárok", {
    "Aktuális választék": s.current,
    "Elméleti felső korlát": a.theory,
    "Nyelvtani keretek": a.grammar,
    "Jelentéstanilag engedélyezett": a.pairs,
    "Különböző magyar szövegek": a.hu,
    "Különböző francia szövegek": a.en,
  });
  for (const [name, labels, values] of [
    ["Típus", types, a.types],
    ["Hossz", lengths, a.lengths],
    ["Időviszony", levels, a.levels],
  ])
    section(
      name,
      Object.fromEntries(labels.map((label, i) => [label, values[i]])),
    );
  section("Becsült idő egyszeri bejárással", {
    Másodperc: s.seconds,
    Perc: Number(s.seconds) / 60,
    Óra: Number(s.seconds) / 3600,
    Nap: Number(s.seconds) / 86400,
    Év: Number(s.seconds) / 31557600,
  });
  el.append(
    "150 szó/perc alaptempóval, a beállított sebességgel és szünetekkel. Az időegységek kerekítettek. A véletlen sorrendben ismétlődés lehetséges.",
  );
  for (const [name, v] of [
    ["Magyar", h],
    ["Francia", d],
  ])
    section(name, {
      "Első fájl sorai": v.files[0][2],
      "Összes forrássor": v.total,
      "Egyedi tétel": v.unique,
      "Forrásméret (bájt)":v.files.reduce((a,f)=>a+f[1],0), Kisbetűsítve: v.lower,
      "Kiszűrt ismétlés": v.total - v.unique - (v === h ? h.files.length : 0),
      "Morfológiai találat": v.morph,
      "Azonosított lemmák": v.lemmas,
      "Ragozott alakok": v.forms,
      "Aktív News-tétel": v.active,
      "Feldolgozásra vár": v.pending,
      "Aktív arány (%)": (100 * v.active) / v.unique,
    });
  section("Szótárak együtt", {
    "Forrás (bájt)": [...h.files, ...d.files].reduce((n, f) => n + f[1], 0),
    "Beolvasott sorok": h.total + d.total,
    "Kiszűrt ismétlések":
      h.total + d.total - h.files.length - h.unique - d.unique,
    "News-szóalakok párban": h.active + d.active,
    "Feldolgozott egyedi tételek": h.unique + d.unique,
    "Aktív szótári alakok": s.forms,
    "Aktív szókészlet": s.vocabulary,
    "Numeric fogalmak": s.inventory.numeric,
    "Egyértelmű magyar címszóegyezés": s.inventory.confirmed,
    "Párosításra vár": h.pending + d.pending,
    "News-lefedettség (%)":
      (100 * (h.active + d.active)) / (h.unique + d.unique),
    "Futásidejű szótárak (bájt)": s.size,
    Szópárok: Object.values(s.pos).reduce((a, b) => a + b, 0),
    "Témaként használható": s.topics,
  });
  const { noun = 0, verb = 0, adj = 0, pron = 0, adv = 0, ...other } = s.pos;
  section("Szópárok szófaja", {
    Főnév: noun,
    Ige: verb,
    Melléknév: adj,
    Névmás: pron,
    Határozószó: adv,
    "Idézett megnevezések": Object.values(other).reduce((a, b) => a + b, 0),
  });
  section("Motor", {
    "Jelentéstani kategóriák": s.categories,
    "Jelentéstani kapcsolatok": s.semantics,
    Szerkezetek: s.structures,
    Idősíkok: s.tenses,
    "Cselekvő igék táblacellái": s.variations,
  });
  el.append(
    "A darabszámok a véges modellre vonatkoznak. A módszer és a korlátok a Névjegy dokumentációjában olvashatók.",
  );
}
