"""Simulate an upgrade in a disposable origin using the previous Git revision."""

import os
import tempfile, subprocess, shutil, threading
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright

here = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    root = Path(tmp)
    target = root / "5062/gabor/language/1/1"
    target.mkdir(parents=True)
    for name in ["index.html", "manifest.json", "sw.js", "icon.svg", "dictionary.js"]:
        (target / name).write_bytes(
            subprocess.check_output(
                [
                    "git",
                    "show",
                    "167ef573acf4407277c06fcd3bc20a063fc60124:gabor/language/1/1/"
                    + name,
                ],
                cwd=here,
            )
        )
        os.utime(target / name, (1000000000, 1000000000))
    server = ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=tmp)
    )
    threading.Thread(target=server.serve_forever, daemon=True).start()
    b = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    page = b.new_page()
    page.set_default_timeout(12000)
    url = f"http://127.0.0.1:{server.server_port}/5062/gabor/language/1/1/index.html"
    page.goto(url)
    page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
    old = "d8a4c921f76e305b"
    assert page.evaluate("k=>caches.has(k)", old)
    page.evaluate(
        """async()=>{localStorage.setItem('c6e19a8f4b307d25','{"rate":1.9}');await caches.open('2fd7c7e3d72d8ecb2b97ced8')}"""
    )
    (target / "manifest.json").unlink()
    shutil.copytree(here, target, dirs_exist_ok=True)
    page.goto(url)
    page.evaluate(
        "navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)"
    )
    page.wait_for_function("async()=>!(await caches.has('d8a4c921f76e305b'))")
    assert page.evaluate("caches.has('2fd7c7e3d72d8ecb2b97ced8')")
    assert page.evaluate(
        "JSON.parse(localStorage.getItem('c6e19a8f4b307d25')).rate===1.9"
    )
    assert page.input_value("#rate") == "1"
    page.context.set_offline(True)
    page.goto(url + "?en=1")
    page.wait_for_selector("#en:not(:empty)")
    page.click("#next")
    b.close()
    server.shutdown()
    print("OK")
