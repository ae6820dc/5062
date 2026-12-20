"""Optional build inputs. The web application never imports this module."""

from pathlib import Path
import sys, urllib.request, json

dest = Path(sys.argv[1])
dest.mkdir(exist_ok=True, parents=True)
base = "https://kaikki.org/"
urls = {
    name: base + "dictionary/" + name + "/kaikki.org-dictionary-" + name + ".jsonl"
    for name in ["German", "Hungarian"]
}
urls["trans"] = base + "dewiktionary/Deutsch/kaikki.org-dictionary-Deutsch.jsonl"
urls["hu.aff"] = (
    "https://raw.githubusercontent.com/LibreOffice/dictionaries/74b6ae2a2df22fd9d6e253f0391ac3a67cb7b3f8/hu_HU/hu_HU.aff"
)
for name, url in urls.items():
    path = dest / name
    if path.exists():
        continue
    tmp = path.with_suffix(".part")
    with urllib.request.urlopen(url) as src, tmp.open("wb") as out:
        for line in src:
            if name == "trans" and b'"hu"' not in line:
                continue
            if name != "hu.aff":
                json.loads(line)
            out.write(line)
        if src.headers.get("Content-Length") and src.length:
            raise IOError(url)
    tmp.replace(path)
