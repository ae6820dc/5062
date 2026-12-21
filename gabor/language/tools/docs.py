import json, re, subprocess
from pathlib import Path
from build import languages

meta = [("en", "angol", "🇬🇧 English"), ("de", "német", "🇩🇪 Deutsch")] + languages
licenses = [
    "Magyar Ispell, WordNet, Numeric Dictionary és Kaikki – részletes feltételek a helyi leírásban",
    "Magyar Ispell, igerman98 és Kaikki – részletes feltételek a helyi leírásban",
    "Grammalecte · MPL 2.0",
    "LibreOffice · MPL 1.1+",
    "Italian Writing Aids · GPL 3",
    "Alexander I. Lebedev · BSD-jellegű",
    "EDRDG JMdict · CC BY-SA 4.0",
    "Zeiler és Sutto · GPL 2+",
    "Ayaspell · újraterjesztési feltételek ellenőrzendők",
    "CC-CEDICT · CC BY-SA 4.0",
]


def fmt(x):
    return f"{int(x):,}".replace(",", " ")


def head(title):
    return f"""<!doctype html><html lang="hu"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title>
<style>body{{font:17px/1.55 system-ui;max-width:76rem;margin:auto;padding:1rem;color:#17283a}}h1,h2{{line-height:1.2}}a{{color:#0958a0}}section{{overflow:auto}}table{{border-collapse:separate;border-spacing:0;font-variant-numeric:tabular-nums}}th,td{{padding:.5rem .85rem;text-align:right;white-space:nowrap;border-bottom:1px solid #d5dfe6}}th{{background:#edf4fa}}th:first-child{{position:sticky;left:0;text-align:left}}td:first-child{{text-align:left}}p{{max-width:80ch}}code{{overflow-wrap:anywhere}}strong{{color:#075747}}</style>
<h1>{title}</h1>"""


def table(headers, rows):
    return (
        "<section><table><thead><tr>"
        + "".join("<th>" + v + "</th>" for v in headers)
        + "</tr></thead><tbody>"
        + "".join(
            "<tr><th>"
            + row[0]
            + "</th>"
            + "".join("<td>" + str(c) + "</td>" for c in row[1:])
            + "</tr>"
            for row in rows
        )
        + "</tbody></table></section>"
    )


info = """<h2>Telepítés és felolvasás</h2><p>Nyisd meg a választott alkalmazást HTTPS-en. Androidon és Windowson válaszd a böngésző telepítési parancsát, iPhone-on és iPaden a Safari Megosztás → Főképernyőhöz adás lehetőségét. Az első online betöltéskor várd meg az offline mentést. Hiba esetén próbáld újra. A telepítések saját hatókört és azonosítót használnak. Más alkalmazást nem kell eltávolítani.</p>
<p>A kezdőképernyő a hosszú nevet levághatja. A rendszer a meglévő telepítés nevét később frissítheti, a korábban kézzel létrehozott parancsikon neve megmaradhat. A hangok eszközfüggők. Helyi hang hiányában az online hang hálózatot igényelhet, latin hang sok eszközön nincs.</p>
<h2>Ellenőrzés</h2><p>Linuxos Chromium, közös ideiglenes profil, CDP. Mind a tíz cím, két metaadat, manifestnév, ikontelepíthetőség, elkülönített hatókör, telepítés és indítás ellenőrizve. Az új változatoknál 375 pixeles nézet, offline újratöltés, tárolás, statisztika, arab írásirány és szimulált beszédteszt. Fizikai telefon, iPad, Windows, valódi beszédhang, az operációs rendszer saját parancsikondialógusa és a már telepített név átvezetése nem volt tesztelhető.</p>"""
method = """<h2>Számítás és korlátok</h2><p>Az idő becslés 150 szó/perc, 1× sebesség, páronként 1 + 2 másodperc szünet mellett. Az alkalmazás a mindenkori beállításokkal számol. A két nyelv szószáma × 60 / (150 × sebesség) és a szünetek összege adja a másodperceket, egészre lefelé kerekítve. Egy év 365,25 nap. A szegmentálás böngészőfüggő, különösen japánul és kínaiul. A véletlenszerű lejátszás ismételhet.</p>
<p>A számlálás a véges szabálymodellre vonatkozik. A 3–10. változatban a felső korlát minden szerkezettel minden tárgyat, megnevezést és tulajdonságot társít. A nyelvtani szűrés a bővítmény fajtáját, a jelentéstani szűrés az igével és az állapottal való kompatibilitást vizsgálja. A különböző szövegeket az azonos sablonokban előálló egyedi alakok szerint számoljuk. A szerkezetek száma a kapcsolatok és a három hosszváltozat szorzata. A számlálás nem igazolja minden mondat természetességét vagy minden fordítás pontosságát.</p>
<p>Az új motor 16 alanyt, tíz tárgyas igét, 42 közvetlenül ragozott tárgyat és két melléknévi állítmányt használ. A többi név idézetként használható olvasás, másolás, ismétlés és írás mellett. Így a nagy választék főleg idézett nevekből származik. A jelen és múlt idejű kijelentő, kérdő, tagadó és felkiáltó alakokra korlátozott modell további anyanyelvi ellenőrzést és bővítést igényel. A hanglejtés és a kontextus módosíthatja a jelentést.</p>
<p>Az aktív készlet az új változatokban a két oldal különböző címszavainak összege, az alakokhoz a tárolt ragozási táblák és névszói szerkezetek is hozzátartoznak. A futásidejű méret a pairs.json, inventory.json és dictionary.js együttes bájtszáma. A korábbi változatok saját leltára érvényes, az angol kisbetűsít, a német az aktív News-alakokat jelzi, a német aktív címszavakat a pairs.json két oszlopából számoltuk.</p>"""
source = (
    "https://github.com/ae6820dc/9062/tree/32f081cbd2c2b67ae89c1b9b648fa3fdbbb33f9a/"
)
rows = []
catalog = []
total = seconds = 0
for i, (locale, name, label) in enumerate(meta, 1):
    d = Path(f"{i}/1")
    code = locale[:2].upper()
    pid = re.search("<code>([0-9a-f]+)", (d / "index.html").read_text())[1]
    inv = json.loads((d / "inventory.json").read_text())
    h, t = inv["hu"], inv.get("target", inv.get(code.lower()))
    s = json.loads(subprocess.check_output(["node", "tools/check.mjs", str(i)]))
    a = s["all"]
    voc = s.get("vocabulary", h.get("vocabulary", 0) + t.get("vocabulary", 0))
    if i == 2:
        pairs = json.loads((d / "pairs.json").read_text())
        voc = sum(len({r[j] for r in pairs}) for j in (0, 1))
    sec = int(s["seconds"])
    seconds += sec
    total += int(a["pairs"])
    fields = [
        "Magyar forrás",
        "Célnyelvi forrás",
        "Aktív készlet",
        "Szópárok",
        "Aktív alakok",
        "Szerkezetek",
        "Kategóriák",
        "Kapcsolatok",
        "Felső korlát",
        "Nyelvtani",
        "Engedélyezett párok",
        "Egyedi magyar",
        "Egyedi célnyelvi",
        "Becsült mp",
        "Szótár (B)",
    ]
    values = list(
        map(
            fmt,
            [
                h["unique"],
                t["unique"],
                voc,
                sum(s["pos"].values()),
                s.get("forms", h["active"] + t["active"]),
                s["structures"],
                s["categories"],
                s["semantics"],
                a["theory"],
                a["grammar"],
                a["pairs"],
                a["hu"],
                a.get("en", a.get("de")),
                sec,
                s["size"],
            ],
        )
    )
    title = "Mondatgenerátor HUN - " + code
    link = f'<a href="{i}/1/">{label.split()[0]} Magyar–{name} · {code}</a>'
    rows.append([link] + values)
    news = f'<a href="{source}news/{i+1}/1/">News {i+1}</a> · ' + licenses[i - 1]
    catalog.append(
        [
            link,
            f'<a href="{i}/1/readme.html">{i}/1/</a>',
            pid,
            "1.0",
            title,
            "Chromium ✓",
            news,
        ]
    )
    if i < 3:
        continue
    local = (
        head(title)
        + f'<a href="index.html">Gyakorlás</a> · <a href="../../readme.html">Tíz nyelvpár</a><p>{label} · Magyar–{name} · 1.0 · Program ID <code>{pid}</code></p><p>Az Új véletlen mondat egy párt választ. Automatikus módban a két hang egymás után szólal meg. A ⋮ menüben állítható a sorrend, sebesség, szünet, hossz, idő és mondattípus. Itt található a másolás, a link megosztása és a statisztika is. A számlálók nullázása külön megerősítést kér.</p>'
    )
    local += table(["Mutató", "Érték"], list(zip(fields, values)))
    local += f"""<h2>Források</h2><p><a href="{source}news/1/1/">Magyar Ispell · MPL 2.0</a> és {news}. A 7–7 News-fájl neve, mérete, sorszáma és SHA-256 lenyomata a <a href="inventory.json">leltárban</a>. Aktív találat magyarul {h['active']}, a célnyelven {t['active']}. A morfológiai találatok automatikus becslések. A magyar elemzés az angol alkalmazás morph-hu adatait használja. A célnyelvi elemzés eszköze {dict(ja="Fugashi és UniDic Lite",zh="Jieba").get(locale[:2],"Simplemma 2.0")}.</p>
<p>A <a href="{source}numeric_dictionary/">Numeric Dictionary</a> magyar címszavainak egyértelmű egyezései a numeric-index.json fájlban szerepelnek. Nincs önálló {name} Numeric-adatbázis. Az egyezés nem igazol fordítást. A névpárok Unicode CLDR-kódok és azonos szimbólumok nevei alapján készültek (Babel 2.19, CLDR annotations 49, <a href="../../tools/UNICODE.txt">Unicode License v3</a>). A CLDR lokalizált nevei között lehetnek leíró változatok. Az igéket, alanyokat, tárgyalakokat és tulajdonságokat kézzel adtuk meg. Bizonytalan News-tételekhez nincs automatikus fordítás.</p>
<p>A pending-hu.json és pending-{locale[:2]}.json a párosítatlan szavak első előfordulását tárolja egytől számozott zárt sorintervallumokban, a leltár szerinti fájlokat egymás után olvasva. A tools/pending.py a rögzített forrásból kiírja a szavakat. A forráslisták újraterjesztésére az eredeti licencek vonatkoznak. A generálás csak a saját helyi adatokat használja.</p>"""
    (d / "readme.html").write_text(local + method + info + "\n")
out = head("Mondatgenerátorok · magyar és tíz célnyelv")
out += (
    f"<p><strong>{fmt(total)} engedélyezett mondatpár</strong> a tíz készletben összesen. A magyar mondatok átfedhetnek. Egyetlen teljes bejárás becsült ideje {fmt(seconds)} másodperc, azaz "
    + str(round(seconds / 31557600, 2)).replace(".", ",")
    + " év.</p>"
)
out += (
    "<p>A nyelvpár megnyitja a generátort, az útvonal a helyi dokumentációt. A táblázatok oldalra görgethetők.</p>"
    + table(
        [
            "Alkalmazás",
            "Útvonal",
            "Program ID",
            "Verzió",
            "Parancsikonnév",
            "PWA",
            "Célnyelv és licenc",
        ],
        catalog,
    )
)
out += "<h2>Összehasonlítás</h2>" + table(["Nyelvpár"] + fields, rows) + method + info
out += f'<p>Közös <a href="{source}news/1/">magyar News-forrás</a> · Magyar Ispell, MPL 2.0. <a href="{source}numeric_dictionary/">Numeric Dictionary</a> · <a href="tools/UNICODE.txt">Unicode CLDR licenc</a>. A további adatforrásokat és a függő tételek formátumát a helyi dokumentációk ismertetik.</p>'
Path("readme.html").write_text(out + "\n")
print(total, seconds, seconds / 31557600)
for r in rows:
    print(r[0].split("·")[-1][:3], r[4], r[11])
