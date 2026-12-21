"""Serve the directory containing 5062 at 127.0.0.1:8118."""

import json

from itertools import permutations
import tempfile, os
from playwright.sync_api import sync_playwright

base = "http://127.0.0.1:8118/5062/"
urls = [base + p for p in ["", "gabor/language/1/1/", "gabor/language/2/1/"]]
with sync_playwright() as pw:
    for order in permutations(urls):
        with tempfile.TemporaryDirectory() as home:
            env = {
                **os.environ,
                "HOME": home,
                "XDG_DATA_HOME": home + "/data",
                "XDG_CONFIG_HOME": home + "/config",
            }
            ctx = pw.chromium.launch_persistent_context(
                home + "/profile",
                env=env,
                executable_path="/usr/bin/chromium",
                args=["--no-sandbox", "--enable-features=CDPWebAppInstallation"],
            )
            browser = ctx.browser.new_browser_cdp_session()
            ids = []
            for url in order:
                page = ctx.new_page()
                page.goto(url + "index.html", wait_until="domcontentloaded")
                if url == base:
                    page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
                    page.reload(wait_until="domcontentloaded")
                page.wait_for_function(
                    "navigator.serviceWorker.controller?.scriptURL===location.href.replace('index.html','sw.js')",
                    timeout=12000,
                )
                cdp = ctx.new_cdp_session(page)
                manifest = cdp.send("Page.getAppManifest")["manifest"]
                mid = manifest["id"]
                errors = cdp.send("Page.getInstallabilityErrors")[
                    "installabilityErrors"
                ]
                assert not errors, errors
                print(url, mid, flush=True)
                if url == urls[1]:
                    assert (
                        "EN"
                        in json.loads(cdp.send("Page.getAppManifest")["data"])[
                            "short_name"
                        ]
                    )
                assert mid not in ids
                browser.send(
                    "PWA.install",
                    dict(manifestId=mid, installUrlOrBundleUrl=url + "index.html"),
                )
                ids.append(mid)
            for mid in ids:
                print(browser.send("PWA.launch", dict(manifestId=mid)), flush=True)
            for mid in ids:
                browser.send("PWA.uninstall", dict(manifestId=mid))
            ctx.close()
