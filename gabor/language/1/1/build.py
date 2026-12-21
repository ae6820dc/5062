"""python build.py /path/to/9062 Hungarian.jsonl wordnet hu.aff"""

from pathlib import Path
import json, sys, re, unicodedata, collections, hashlib, gzip

root, dump, wn = map(Path, sys.argv[1:4])
db = root / "numeric_dictionary"


def read(path):
    return json.loads(path.read_text())


def write(name, data):
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
    if name.endswith(".gz"):
        raw = gzip.compress(raw, mtime=0)
    Path(name).write_bytes(raw)


def norm(s):
    return unicodedata.normalize("NFC", s.strip().lower())


inv = {}
news = []
for i, lang, pattern in [(1, "hu", "*.dic"), (2, "en", "english*.txt")]:
    words = set()
    files = []
    for f in sorted((root / "news" / str(i)).rglob(pattern)):
        lines = f.read_text().splitlines()
        files.append([str(f.relative_to(root)), f.stat().st_size, len(lines)])
        for line in lines[int(i == 1) :]:
            words.add(norm(line.split("\t")[0].split("/")[0]))
    news.append(words)
    inv[lang] = dict(
        files=files, total=sum(x[2] for x in files), unique=len(words), lower=len(words)
    )
numeric = set(map(tuple, read(db / "1/1/pairs.json")))
indexes = [dict(read(db / f"1/1/{lang}.json")) for lang in ("hu", "en")]
assert all(set(indexes[0][h]) & set(indexes[1][e]) for h, e in numeric)
inv["numeric"] = len(numeric)
forms = read(db / "forms.json")
pos = [collections.defaultdict(set), collections.defaultdict(set)]
aliases = [
    s[3:]
    for s in Path(sys.argv[4]).read_text(errors="replace").splitlines()
    if s.startswith("AM ")
]
for line in next((root / "news/1").rglob("*.dic")).read_text().splitlines():
    raw, _, number = line.partition("\t")
    if number.isdigit():
        w = norm(raw.split("/")[0])
        props = dict(f.split(":", 1) for f in aliases[int(number)].split() if ":" in f)
        if "po" in props:
            pos[0][w].add(props["po"])
            if "st" in props:
                forms[0].setdefault(w, norm(props["st"]))
exceptions = {}
classes = collections.defaultdict(set)
for p in ("noun", "verb", "adj", "adv"):
    for line in (wn / ("data." + p)).open():
        if line.startswith(" "):
            continue
        a = line.split()
        for word in a[4 : 4 + 2 * int(a[3], 16) : 2]:
            pos[1][word.lower()].add(p)
            if p == "noun":
                classes[word.lower()].add(int(a[1]))
    for line in (wn / (p + ".exc")).open():
        w, *roots = line.split()
        if p in ("verb", "noun"):
            exceptions.setdefault(p, {})[w] = roots
        pos[1][w].add(p)
        forms[1].setdefault(w, roots[0])
write("exceptions-en.json.gz", exceptions)
hu, en = news
pairs = {}
hashcode = hashlib.sha256()
for line in dump.open("rb"):
    hashcode.update(line)
    entry = json.loads(line)
    h, p = entry["word"], entry["pos"]
    if p not in ("noun", "verb", "adj", "adv", "pron", "num", "conj", "prep", "intj"):
        continue
    pos[0][norm(h)].add(p)
    if not h.isalpha() or not h.islower():
        continue
    table = {
        tuple(x.get("tags", [])): x["form"]
        for x in entry.get("forms", [])
        if x["form"].isalpha()
    }
    for sense in entry["senses"]:
        if (
            sense.get("form_of")
            or sense.get("alt_of")
            or set(sense.get("tags", []))
            & {
                "obsolete",
                "archaic",
                "vulgar",
                "offensive",
                "derogatory",
                "rare",
                "slang",
                "abbreviation",
            }
        ):
            continue
        for g in [
            part
            for gloss in sense.get("glosses", [])
            for part in gloss.split(" (")[0].split(", ")
        ]:
            e = g.removeprefix("to ") if p == "verb" else g
            if not e.isalpha() or not e.islower() or p not in pos[1].get(e, ()):
                continue
            if (h, e) not in numeric and (
                sense is not entry["senses"][0]
                or g not in sense["glosses"]
                or (h not in hu and e not in en)
            ):
                continue
            row = [h, e, p]
            if p == "noun" and sense is entry["senses"][0]:
                about = table.get(("delative", "singular"))
                obj = table.get(("accusative", "singular"))
                if (
                    about
                    and obj
                    and about.endswith(("ról", "ről"))
                    and obj.endswith("t")
                    and e not in ("a", "an", "the")
                ):
                    row += [
                        about,
                        obj,
                        bool(classes[e]) and classes[e] <= {5, 6, 13, 17, 20, 25, 27},
                    ]
            pairs.setdefault((h, e), row)
inv["sha256"] = hashcode.hexdigest()
inv["confirmed"] = len(numeric & pairs.keys())
write("pending-numeric.json.gz", sorted(numeric - pairs.keys()))
write("pairs.json", sorted(pairs.values()))
for i, lang in enumerate(("hu", "en")):
    active = {k[i] for k in pairs}
    words = news[i]
    pending = sorted(words - active)
    morph = {
        w: [
            forms[i].get(w, w),
            sorted(pos[i].get(forms[i].get(w, w), set()) | pos[i].get(w, set())),
        ]
        for w in sorted(words)
        if w in forms[i] or w in pos[i]
    }
    write("pending-" + lang + ".json.gz", pending)
    write("morph-" + lang + ".json.gz", morph)
    inv[lang].update(
        active=len(words & active),
        pending=len(pending),
        morph=len(morph),
        lemmas=len({r[0] for r in morph.values()}),
        forms=sum(w != r[0] for w, r in morph.items()),
        vocabulary=len(active),
    )
write("inventory.json", inv)
print(inv, len(pairs), sum(len(x) > 3 for x in pairs.values()))
