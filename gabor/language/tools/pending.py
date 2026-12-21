"""python tools/pending.py 3 fr /path/to/9062 > pending-fr.txt"""

import hashlib, json, sys, unicodedata
from pathlib import Path

number, lang, source = sys.argv[1:]
folder = Path(number) / "1"
stats = json.loads((folder / "inventory.json").read_text())[
    "hu" if lang == "hu" else "target"
]
indices = iter(
    k
    for a, b in json.loads((folder / f"pending-{lang}.json").read_text())
    for k in range(a, b + 1)
)
wanted = next(indices, None)
offset = 0
for name, size, count, sha in stats["files"]:
    content = (Path(source) / name).read_bytes()
    if hashlib.sha256(content).hexdigest() != sha:
        raise ValueError(name)
    for k, line in enumerate(content.decode("utf-8-sig").splitlines(), offset + 1):
        if k == wanted:
            if lang == "hu":
                line = line.split("\t")[0].split("/")[0]
            print(unicodedata.normalize("NFC", line.strip()))
            wanted = next(indices, None)
    offset += count
assert wanted is None
