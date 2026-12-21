# Újraépítés és ellenőrzés

A parancsokat a gabor/language könyvtárban futtasd. A tesztelt verziók Python 3.12 és Node.js 24. A forrás a 9062 tároló 32f081cbd2c2b67ae89c1b9b648fa3fdbbb33f9a állapota. A leltározás a news és a numeric_dictionary mappát csak olvassa. A magyar elemzést a meglévő 1/1/morph-hu.json.gz szolgáltatja. A build az 1/1 felületi fájljait használja mintaként.

```sh
python -m pip install Babel==2.19.0 simplemma==2.0.0 jieba fugashi unidic-lite Pillow playwright
npm install --prefix /tmp/cldr cldr-annotations-full@49.0.0
python tools/inventory.py /workspace/9062 /tmp/cldr/node_modules/cldr-annotations-full
python tools/build.py 3 4 5 6 7 8 9 10
python tools/docs.py
python tools/pending.py 3 fr /workspace/9062 > /tmp/pending-fr.txt
node tools/check.mjs 3
node tools/model_test.mjs
```

A build a meglévő azonosítókat megtartja és új gyorsítótár-azonosítót rendel a kiadáshoz. A PNG ikonokhoz a DejaVu Sans Bold betűkészlet szükséges. A számlálás ellenőrzése során a model_test.mjs kis szótáron külön felsorolja a generált szövegeket. A normál alkalmazás és a statisztikai worker ezt nem teszi.

A böngészőteszthez a 5062 szülőmappájából indítsd a `python -m http.server 8118 --bind 127.0.0.1` parancsot. A gabor/language mappában futtasd a `python tools/browser_test.py` parancsot. A teszt a /usr/bin/chromium programmal, ideiglenes profilban telepít és indít. A hangpróba a Web Speech API szimulációja.

A 3–10. mappák pairs.json fájljának ötmezős sorai magyar és célnyelvi címszót, kategóriát, magyar és célnyelvi tárgyat tartalmaznak. A hárommezős sorok utolsó eleme a közös CLDR-azonosító. Az idézet csak a név megjelenítésére szolgál. Az elemzőből származó lemmák önmagukban nem jogosítanak fel fordításra. A függő tételek sorszámjegyzéke csak a megfelelő SHA-256 lenyomatú fájlokkal használható.
