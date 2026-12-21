"""Generate standalone apps from the English UI. Preserve existing identifiers."""

from pathlib import Path
import json, re, secrets, shutil, sys
from PIL import Image, ImageDraw, ImageFont

languages = [
    ("fr-FR", "francia", "🇫🇷 Français"),
    ("es-ES", "spanyol", "🇪🇸 Español"),
    ("it-IT", "olasz", "🇮🇹 Italiano"),
    ("ru-RU", "orosz", "🇷🇺 Русский"),
    ("ja-JP", "japán", "🇯🇵 日本語"),
    ("la", "latin", "🇻🇦 Latina"),
    ("ar-SA", "arab", "🇸🇦 العربية"),
    ("zh-CN", "kínai", "🇨🇳 简体中文"),
]
ref = Path("1/1")


def token():
    return secrets.token_hex(16)


def dump(data):
    return json.dumps(data, ensure_ascii=False, indent=2)


def build(i):
    locale, name, label = languages[i - 3]
    lang = locale[:2]
    code = lang.upper()
    title = "Mondatgenerátor HUN - " + code
    path = Path(f"{i}/1")
    manifest = path / "manifest.webmanifest"
    if (path / "index.html").exists() and (
        not manifest.exists() or json.loads(manifest.read_text())["name"] != title
    ):
        raise ValueError("Másik alkalmazás: " + str(path))
    pid = (
        json.loads(manifest.read_text())["id"].split("/")[-1]
        if manifest.exists()
        else token()
    )
    keys = (
        re.findall('"([a-f0-9]{32})"', (path / "app.js").read_text())
        if (path / "app.js").exists()
        else [token(), token()]
    )
    old = (
        re.findall('"([a-f0-9]{32})"', (path / "sw.js").read_text())
        if (path / "sw.js").exists()
        else []
    )
    m = json.loads((ref / "en.webmanifest").read_text())
    m.update(
        name=title,
        short_name=title,
        id=f"/5062/gabor/language/{i}/1/{pid}",
        start_url="./index.html",
    )
    manifest.write_text(dump(m) + "\n")
    for size in (180, 192, 512):
        im = Image.new("RGB", (512, 512), "#171717")
        draw = ImageDraw.Draw(im)
        for j, color in enumerate(["#ce2939", "white", "#477050"]):
            draw.rectangle((92, 82 + 46 * j, 420, 128 + 46 * j), fill=color)
        draw.text(
            (256, 345),
            code,
            font=ImageFont.truetype("DejaVuSans-Bold.ttf", 166),
            fill="white",
            anchor="mm",
        )
        im.resize((size, size), Image.Resampling.LANCZOS).save(path / f"{size}.png")
    for file in (
        "index.html",
        "app.js",
        "style.css",
        "worker.js",
        "speech.js",
        "report.js",
        "sw.js",
    ):
        s = (
            (ref / file)
            .read_text()
            .replace("en.webmanifest", "manifest.webmanifest")
            .replace("icon.svg", "192.png")
        )
        s = s.replace('  "192.png",\n  "180.png",', '  "180.png",')
        s = (
            s.replace("🇬🇧 English", label)
            .replace("HUN - EN", "HUN - " + code)
            .replace("angol", name)
            .replace("Angol", name.capitalize())
            .replace("en-US", locale)
        )
        s = s.replace(
            'lang="en"', f'lang="{lang}"' + (' dir="rtl"' if lang == "ar" else "")
        ).replace(
            "A felszólítás minden nehézségnél jelen idejű.",
            "A nehézség az időviszonyt választja ki.",
        )
        s = (
            s.replace("c1c4b46de2c3377354587cc5a5bbbc1e", pid)
            .replace("f12249ca5602d9764bd05b99265bfad5", keys[0])
            .replace("351e9248ae2bd256b62bfc4d48a245e7", keys[1])
        )
        s = s.replace("!voice && synth.getVoices().length", "!voice").replace(
            "v.lang === language", "v.lang === language"
        )
        if lang == "zh":
            s = s.replace(
                "language.slice(0, 2),",
                "language.slice(0, 2) && (k === 0 || /^zh([-_](CN|Hans|SG)|$)/i.test(v.lang)),",
            )
        if file in ("index.html", "app.js"):
            s = s.replace('"en"', '"' + lang + '"')
        if file == "sw.js":
            s = (
                f'const cacheId = "{token()}";\nconst old = {json.dumps(old)};\n'
                + s.split("\n", 2)[2]
            )
        if file == "report.js":
            s = (
                s.replace("en: d", "target: d")
                .replace("Ebből megerősített", "Egyértelmű magyar címszóegyezés")
                .replace("Numerikus párok", "Numeric fogalmak")
                .replace("Első fájl sorai", "Első fájl sorai")
                .replace(
                    "Kisbetűsítve:",
                    '"Forrásméret (bájt)":v.files.reduce((a,f)=>a+f[1],0), Kisbetűsítve:',
                )
                .replace("Nehézség", "Időviszony")
                .replace("h.vocabulary + d.vocabulary", "s.vocabulary")
                .replace("Egyéb:", "Idézett megnevezések:")
                .replace("Idézett megnevezések:", '"Idézett megnevezések":')
            )
        if file == "app.js":
            s = s.replace("console.error(e);", "console.error(e); offlineFailure();")
        (path / file).write_text(s)
    for file in ("grammar.js", "semantics.js", "stats.js"):
        shutil.copy("tools/" + file, path / file)
    lines = Path("tools/verbs.txt").read_text().splitlines()

    def table(l):
        n = next(j for j, r in enumerate(lines) if r.startswith(l + "|"))
        return [lines[n].split("|")[1:]] + [r.split() for r in lines[n + 1 : n + 11]]

    adj = [
        r.split()[1:]
        for r in Path("tools/adjectives.txt").read_text().splitlines()
        if r.split()[0] in ("hu", lang)
    ]
    subjects = [
        r.split("|")[1:]
        for r in Path("tools/subjects.txt").read_text().splitlines()
        if r.split("|")[0] in ("hu", lang)
    ]
    (path / "dictionary.js").write_text(
        "".join(
            f"export const {k} = {dump(v)};\n"
            for k, v in dict(
                lang=lang,
                subjects=subjects,
                hu=table("hu"),
                target=table(lang),
                adj=adj,
            ).items()
        )
    )


if __name__ == "__main__":
    for i in map(int, sys.argv[1:]):
        build(i)
