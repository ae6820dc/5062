"""Run from gabor/language with paths to 9062 and cldr-annotations-full."""

import csv, gzip, hashlib, json, re, sys, unicodedata
from pathlib import Path
from babel import Locale
from simplemma.strategies.dictionaries import DefaultDictionaryFactory

root, cldr = map(Path, sys.argv[1:3])
codes = "fr es it ru ja la ar zh".split()


def write(path, data):
    Path(path).write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n"
    )


def normalize(s):
    return unicodedata.normalize("NFC", s.strip())


def news(n):
    files = []
    entries = {}
    for path in sorted(
        (root / "news" / str(n)).glob(
            "*/" + ("hu_HU.dic" if n == 1 else "*-dictionary.txt")
        )
    ):
        data = path.read_bytes()
        lines = data.decode("utf-8-sig").splitlines()
        offset = sum(f[2] for f in files)
        files.append(
            [
                str(path.relative_to(root)),
                len(data),
                len(lines),
                hashlib.sha256(data).hexdigest(),
            ]
        )
        for k, line in enumerate(lines, 1):
            if n == 1 and k == 1:
                continue
            word = normalize(line.split("\t")[0].split("/")[0] if n == 1 else line)
            if word:
                entries.setdefault(word, offset + k)
    return entries, files


def morphology(lang, words):
    if lang == "hu":
        with gzip.open("1/1/morph-hu.json.gz") as f:
            return {w: x[0] for w, x in json.load(f).items() if w in words}
    if lang == "ja":
        import fugashi

        tag = fugashi.Tagger()

        def lemma(w):
            t = tag(w)
            if len(t) == 1 and not t[0].is_unk:
                return t[0].feature.orthBase

    elif lang == "zh":
        import jieba

        jieba.initialize()

        def lemma(w):
            return w if jieba.dt.FREQ.get(w) else None

    else:
        lemma = DefaultDictionaryFactory().get_dictionary(lang).get
    return {w: l for w in words if (l := lemma(w))}


def inventory(src, morph, vocab, path):
    words, files = src
    pending = []
    for w, k in words.items():
        if w in vocab:
            continue
        if pending and pending[-1][1] + 1 == k:
            pending[-1][1] = k
        else:
            pending.append([k, k])
    write(path, pending)
    return dict(
        files=files,
        total=sum(f[2] for f in files),
        unique=len(words),
        lower=len({w.lower() for w in words}),
        active=len(words.keys() & vocab),
        pending=len(words.keys() - vocab),
        morph=len(morph),
        lemmas=len(set(morph.values())),
        forms=sum(w != l for w, l in morph.items()),
        vocabulary=len(vocab),
    )


def annotations(l):
    f = cldr / "annotations" / l / "annotations.json"
    if not f.exists():
        return {}
    return {
        k: v["tts"][0]
        for k, v in json.loads(f.read_text())["annotations"]["annotations"].items()
        if v.get("tts")
    }


def labels(l):
    loc = Locale.parse(l)
    for kind in ["languages", "territories", "scripts", "currencies"]:
        for k, v in getattr(loc, kind).items():
            if k not in (
                "ZZ",
                "XXX",
                "und",
                "zxx",
                "mis",
                "Zzzz",
                "Zxxx",
                "Zyyy",
                "Zinh",
                "mul",
            ) and not re.search(r"\d", v):
                yield kind + ":" + k, normalize(v)
    for k, v in annotations(l).items():
        if len(k) == 1 and 0x1F300 <= ord(k) <= 0x1FAFF:
            yield "symbol:" + k, normalize(v)


hu = news(1)
hm = morphology("hu", hu[0])
hl = dict(labels("hu"))
with (root / "numeric_dictionary/concepts.csv").open() as f:
    numeric = {}
    for r in csv.DictReader(f):
        numeric.setdefault(normalize(r["hu"]), []).append(r["id"])
for i, l in enumerate(codes):
    path = Path(f"{i+3}/1")
    if (path / "index.html").exists() and (
        not (path / "manifest.webmanifest").exists()
        or json.loads((path / "manifest.webmanifest").read_text())["name"]
        != "Mondatgenerátor HUN - " + l.upper()
    ):
        print("Ütközés", path)
        continue
    path.mkdir(parents=True, exist_ok=True)
    src = news(i + 4)
    morph = morphology(l, src[0])
    rows = []
    for line in Path("tools/objects.txt").read_text().splitlines():
        kind, h, obj, *targets = line.split()
        form = targets[i].replace("_", " ")
        base, *acc = form.split(":")
        lemma = (
            re.sub("^(le |la |el |il |lo |l’|ال)", "", base)
            if l in ("fr", "it", "es", "ar")
            else base
        )
        rows.append(
            [
                h,
                lemma,
                kind,
                ("az " if h[0] in "aáeéiíoóöőuúüű" else "a ") + obj,
                (acc or [base])[0],
            ]
        )
    seen = {(r[0], r[1]) for r in rows}
    for k, t in labels(l):
        h = hl.get(k)
        if not h or (h, t) in seen or any(c in h + t for c in '«»„”「」"'):
            continue
        seen.add((h, t))
        rows.append([h, t, k])
    for j in [0, 1]:
        assert len({r[j + 3] for r in rows if len(r) == 5}) == 42
    write(path / "pairs.json", rows)
    hv = {r[0] for r in rows} | {r[3].split(" ")[1] for r in rows if len(r) == 5}
    tv = {r[1] for r in rows} | {
        r[4].split(":")[0] for r in rows if len(r) == 5 and l in ("ru", "la")
    }
    ids = {
        w: numeric[w][0]
        for w in sorted(hv & numeric.keys())
        if len(numeric[w]) == 1 and w in {r[0] for r in rows}
    }
    write(path / "numeric-index.json", ids)
    inv = dict(
        hu=inventory(hu, hm, hv, path / "pending-hu.json"),
        target=inventory(src, morph, tv, path / f"pending-{l}.json"),
        numeric=sum(map(len, numeric.values())),
        confirmed=len(ids),
    )
    write(path / "inventory.json", inv)
    print(l, len(rows), inv["target"]["active"], flush=True)
