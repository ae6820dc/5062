"""Serve parent of 5062 on localhost:8118. Use a disposable Chromium profile."""

import os, tempfile, json, re
from pathlib import Path
from playwright.sync_api import sync_playwright

base = "http://127.0.0.1:8118/5062/gabor/language/"
with sync_playwright() as pw, tempfile.TemporaryDirectory() as home:
    ctx = pw.chromium.launch_persistent_context(
        home + "/profile",
        env={
            **os.environ,
            "HOME": home,
            "XDG_DATA_HOME": home + "/data",
            "XDG_CONFIG_HOME": home + "/config",
        },
        executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--enable-features=CDPWebAppInstallation"],
        viewport={"width": 375, "height": 750},
    )
    ctx.set_default_timeout(12000)
    browser = ctx.browser.new_browser_cdp_session()
    root = ctx.new_page()
    root_url = "http://127.0.0.1:8118/5062/index.html"
    root.goto(root_url)
    root.evaluate("navigator.serviceWorker.ready.then(()=>true)")
    root.reload()
    root_id = ctx.new_cdp_session(root).send("Page.getAppManifest")["manifest"]["id"]
    browser.send(
        "PWA.install", dict(manifestId=root_id, installUrlOrBundleUrl=root_url)
    )
    ids = {root_id}
    print("Parent installed", flush=True)
    keys = set()
    for i, code in enumerate("EN DE FR ES IT RU JA LA AR ZH".split(), 1):
        p = ctx.new_page()
        p.on("pageerror", lambda e: print("ERROR", e))
        url = base + str(i) + "/1/"
        p.goto(url + "index.html")
        p.wait_for_function(
            "navigator.serviceWorker.controller?.scriptURL===location.href.replace('index.html','sw.js')"
        )
        c = ctx.new_cdp_session(p)
        app = c.send("Page.getAppManifest")
        m = json.loads(app["data"])
        title = "Mondatgenerátor HUN - " + code
        assert p.title() == title == m["name"] == m["short_name"]
        for field in ["apple-mobile-web-app-title", "application-name"]:
            assert (
                p.locator('meta[name="' + field + '"]').get_attribute("content")
                == title
            )
        mid = app["manifest"]["id"]
        assert mid not in ids and app["manifest"]["scope"] == url
        assert not c.send("Page.getInstallabilityErrors")["installabilityErrors"]
        browser.send(
            "PWA.install",
            dict(manifestId=mid, installUrlOrBundleUrl=url + "index.html"),
        )
        ids.add(mid)
        print(code, "installed", flush=True)
        if i >= 3:
            p.wait_for_function('document.querySelector("#hu").textContent.length>0')
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
            if i == 9:
                assert (
                    p.locator("main p[lang]").evaluate(
                        "el=>getComputedStyle(el).direction"
                    )
                    == "rtl"
                )
            p.click("#next")
            p.click("#menu")
            for selector, value in [("#rate", "1.2"), ("#pause", "0"), ("#gap", "0")]:
                p.fill(selector, value)
                p.locator(selector).blur()
            p.click("#stats")
            p.wait_for_function(
                'document.querySelector("#data").innerText.includes("Használat")'
            )
            p.click("#back")
            p.click("#close")
            p.evaluate("""() => {speechSynthesis.getVoices=()=>[];}""")
            p.click("#start")
            assert "Hiányzó" in p.inner_text("#status")
            p.evaluate(
                """() => {const target=document.querySelector('main p[lang]').lang;window.calls=[];window.SpeechSynthesisUtterance=class{constructor(t){this.text=t}};
            speechSynthesis.getVoices=()=>['hu-HU',target==='zh'?'zh-CN':target].map(lang=>({lang,localService:true}));
            speechSynthesis.speak=u=>{calls.push([u.lang,u.rate]);u.onstart();setTimeout(()=>u.onend(),10)}}"""
            )
            p.click("#start")
            p.wait_for_function("calls.length>=3")
            p.click("#start")
            assert p.evaluate(
                "calls[0][0]==='hu-HU'&&calls[1][0].slice(0,2)===document.querySelector('main p[lang]').lang&&Math.abs(calls[0][1]-1.2)<0.001"
            )
            k = re.findall('"([0-9a-f]{32})"', Path(f"{i}/1/app.js").read_text())
            assert len(k) == 2 and not keys.intersection(k)
            keys.update(k)
            ctx.set_offline(True)
            p.reload()
            p.click("#next")
            assert p.input_value("#rate") == "1.2"
            assert p.evaluate("k=>JSON.parse(localStorage[k]).complete>=1", k[1])
            p.click("#menu")
            p.click("#stats")
            p.wait_for_function(
                'document.querySelector("#data").innerText.includes("Használat")'
            )
            ctx.set_offline(False)
            print(p.inner_text("#hu"), p.inner_text("main p[lang]"), flush=True)
        p.close()
    for mid in sorted(ids):
        browser.send("PWA.launch", dict(manifestId=mid))
    for mid in ids:
        browser.send("PWA.uninstall", dict(manifestId=mid))
    ctx.close()
    print("Parent and 10 launches OK")
