"""python build.py /path/to/9062/news /path/to/kaikki"""

import json, sys, re, hashlib, unicodedata
from pathlib import Path
from collections import defaultdict, Counter

news, data = map(Path, sys.argv[1:3])


def save(name, value):
    Path(name + ".json").write_text(
        json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n"
    )


def inventory(folder, pattern):
    words = Counter()
    files = []
    for path in sorted((news / folder).rglob(pattern)):
        raw = path.read_bytes()
        rows = raw.decode("utf-8-sig").splitlines()
        if rows[0].isdigit():
            rows.pop(0)
        entries = [
            unicodedata.normalize("NFC", r.split("\t")[0].split("/")[0].strip())
            for r in rows
        ]
        words.update(filter(bool, entries))
        files.append(
            [
                str(path.relative_to(news)),
                len(raw),
                len(entries),
                hashlib.sha256(raw).hexdigest(),
            ]
        )
    assert files and words
    return words, files


hu, hfiles = inventory("1", "*.dic")
de, dfiles = inventory("3", "*dictionary.txt")


def records(name):
    with (data / name).open() as src:
        for line in src:
            yield json.loads(line)


classes = defaultdict(set)
accusatives = defaultdict(set)


def morphology(name, words):
    index = defaultdict(set)
    topics = defaultdict(set)
    meanings = defaultdict(set)
    for x in records(name):
        w = x["word"]
        pos = x["pos"]
        if w in words:
            for s in x.get("senses", []):
                for c in s.get("categories", []):
                    if (
                        not c["name"].startswith("Pages ")
                        and c["name"][0:1].isupper()
                        and len(c["name"]) < 30
                    ):
                        classes[name, w].add(c["name"])
                for g in s.get("glosses", []):
                    gloss = re.sub(r"\([^()]*\)", "", g).lower().strip()
                    for term in re.split(r"[,;] ", gloss):
                        term = re.sub("^(a |an |the |to )", "", term.strip())
                        if re.fullmatch("[a-z]+( [a-z]+){0,2}", term):
                            meanings[w + "|" + pos].add(term)
                roots = s.get("form_of", [])
                if roots:
                    for r in roots:
                        index[w].add((r["word"], pos, "form"))
                elif "form-of" not in s.get("tags", []):
                    index[w].add((w, pos, "lemma"))
        for f in x.get("forms", []):
            form = f["form"]
            tags = f.get("tags", [])
            if (
                form.isalpha()
                and form in words
                and form != w
                and f.get("source") in ("declension", "conjugation")
                and set(tags) & {"singular", "plural", "past", "present"}
            ):
                index[form].add((w, pos, ",".join(tags)))
            if (
                name == "Hungarian"
                and w in words
                and pos == "noun"
                and set(tags) == {"accusative", "singular"}
                and form.endswith("t")
                and form.isalpha()
            ):
                accusatives[w].add(form)
            if (
                name == "Hungarian"
                and w in words
                and pos == "noun"
                and set(tags) == {"delative", "singular"}
                and form.endswith(("ról", "ről"))
                and form.isalpha()
            ):
                topics[w].add(form)
    save(name, {k: sorted(v) for k, v in meanings.items()})
    return {k: sorted(v) for k, v in index.items()}, topics


hi, topics = morphology("Hungarian", hu)
di, _ = morphology("German", de)
save("morph-de", di)


def lemma(i, w, p):
    return any(t == "lemma" and pos == p for _, pos, t in i.get(w, []))


hg, dg = [json.load(open(k + ".json")) for k in ("Hungarian", "German")]
pairs = {}
review = []
for x in records("trans"):
    d, p = x["word"], x["pos"]
    if d not in de:
        continue
    acc = {
        (f.get("article"), f["form"])
        for f in x.get("forms", [])
        if set(f.get("tags", [])) == {"accusative", "singular"}
        and f.get("article") in ("den", "die", "das")
        and f["form"].isalpha()
    }
    dat = {
        (f.get("article"), f["form"])
        for f in x.get("forms", [])
        if set(f.get("tags", [])) == {"dative", "singular"}
        and f.get("article") in ("dem", "der")
        and f["form"].isalpha()
        and not f.get("tags_extra")
    }
    for tr in x.get("translations", []):
        h = tr.get("word", "")
        if tr.get("lang_code") != "hu" or h not in hu:
            continue
        if not (
            lemma(hi, h, p)
            and lemma(di, d, p)
            and h.isalpha()
            and d.isalpha()
            and not tr.get("tags")
            and not tr.get("raw_tags")
            and tr.get("sense")
        ):
            review.append([h, d, p])
            continue
        row = [h, d, p]
        match = set(hg.get(h + "|" + p, [])) & set(dg.get(d + "|" + p, []))
        if not match or (h, d) in {
            ("abbé", "Abt"),
            ("hajóroncs", "Schiffbruch"),
            ("vacsora", "Abendmahl"),
            ("cár", "Kaiser"),
            ("mellbimbó", "Warze"),
        }:
            review.append(row)
            continue
        if (
            p == "noun"
            and len(topics[h]) == len(acc) == 1
            and h.islower()
            and d.istitle()
        ):
            article, form = next(iter(acc))
            row.extend([next(iter(topics[h])), article, form])
            shared = classes["Hungarian", h] & classes["German", d]
            obj = next(iter(accusatives[h])) if len(accusatives[h]) == 1 else None
            gender = {"den": "der", "die": "die", "das": "das"}[article]
            dative = sorted(
                form for a, form in dat if a == ("der" if gender == "die" else "dem")
            )
            row.extend(
                [obj, sorted(shared), gender, dative[0] if len(dative) == 1 else None]
            )
        if len(row) > len(pairs.get((h, d), [])):
            pairs[h, d] = row
rows = sorted(pairs.values())
save("pairs", rows)
for file in ("Hungarian.json", "German.json"):
    Path(file).unlink()
save("review", sorted(set(tuple(r) for r in review if tuple(r[:2]) not in pairs)))


# The News dictionary stores one-based Hunspell AM references after tabs.
def enrich_hu(index):
    aliases = [
        s[3:]
        for s in (data / "hu.aff").read_text(errors="replace").splitlines()
        if s.startswith("AM ")
    ]
    assert int(aliases[0]) == len(aliases) - 1
    for path in (news / "1").rglob("*.dic"):
        for line in path.read_text().splitlines():
            raw, sep, number = line.partition("\t")
            if not number.isdigit():
                continue
            word = unicodedata.normalize("NFC", raw.split("/")[0].strip())
            fields = aliases[int(number)].split()
            props = dict(f.split(":", 1) for f in fields if ":" in f)
            if "po" not in props or "�" in aliases[int(number)]:
                continue
            root = props.get("st", word)
            kind = (
                "derived"
                if "ds" in props
                else "inflected" if "is" in props and word != root else "stem"
            )
            item = [root, props["po"], kind + ":" + aliases[int(number)]]
            if item not in index.setdefault(word, []):
                index[word].append(item)


enrich_hu(hi)
save("morph-hu", hi)

meta = {}
for n, (lang, words, files, index) in enumerate(
    [("hu", hu, hfiles, hi), ("de", de, dfiles, di)]
):
    active = {row[n] for row in rows}
    pending = sorted(words.keys() - active)
    save("pending-" + lang, pending)
    meta[lang] = dict(
        files=files,
        total=sum(words.values()),
        unique=len(words),
        lower=len(set(w.lower() for w in words)),
        active=len(active),
        pending=len(pending),
        morph=len(index),
        lemmas=len({r for a in index.values() for r, _, _ in a}),
        forms=sum(
            any(
                t != "lemma" and not t.startswith(("derived:", "stem:"))
                for _, _, t in a
            )
            for a in index.values()
        ),
    )
save("inventory", meta)
print(meta, Counter(r[2] for r in rows), len(rows), sum(len(r) > 3 for r in rows))
