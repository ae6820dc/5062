"""Run against localhost with python -m http.server 8117."""

from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path="/usr/bin/chromium", args=["--no-sandbox"]
    )
    ctx = browser.new_context(viewport={"width": 360, "height": 740})
    ctx.add_init_script("""window.calls=[]
    window.cancelled=0
    Object.defineProperty(window,'speechSynthesis',{value:{
      speak(u){calls.push(u);u.onstart()},
      getVoices(){return []},
      cancel(){cancelled++}
    }})""")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(6000)
    ctx.grant_permissions(["clipboard-read", "clipboard-write"])
    page.add_init_script("navigator.share=async data=>window.shared=data")
    page.goto("http://127.0.0.1:8117/index.html")
    page.wait_for_selector("#hu:not(:empty)")
    page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
    page.click("#menu")
    page.click("#share")
    assert page.evaluate("shared.url===location.href")
    page.click("#copy")
    assert page.evaluate(
        r"navigator.clipboard.readText().then(s=>s===document.querySelector('#hu').textContent+'\n'+document.querySelector('#en').textContent)"
    )
    page.click("#menu")
    page.click("#about")
    assert page.locator("#info code").inner_text() == "c1c4b46de2c3377354587cc5a5bbbc1e"
    page.click("#info button")
    for key, value in [("pause", "0"), ("gap", "0"), ("rate", "1.2")]:
        page.fill("#" + key, value)
        page.press("#" + key, "Tab")
    page.select_option("#order", "en")
    page.select_option("#length", "2")
    page.click("#close")
    page.click("#start")
    page.wait_for_timeout(200)
    assert page.evaluate(
        'calls.length===1 && calls[0].lang==="en-US" && Math.abs(calls[0].rate-1.2)<.01'
    )
    page.evaluate("calls[0].onend();calls[0].onend()")
    page.wait_for_function("calls.length===2")
    assert page.evaluate('calls[1].lang==="hu-HU"')
    page.evaluate("calls[1].onend()")
    page.wait_for_function("calls.length===3")
    page.click("#start")
    page.click("#start")
    page.evaluate("calls[2].onend()")
    page.wait_for_timeout(150)
    assert page.evaluate("calls.length===4 && cancelled===1")
    page.click("#next")
    assert page.evaluate("cancelled===2")
    ctx.set_offline(True)
    page.reload()
    page.wait_for_selector("#hu:not(:empty)")
    for width in [320, 768, 1280]:
        page.set_viewport_size({"width": width, "height": 800})
        page.click("#next")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.click("#menu")
    assert page.input_value("#order") == "en" and page.input_value("#length") == "2"
    page.click("#stats")
    page.wait_for_selector("#data dl")
    print(page.locator("#data dl").first.inner_text())
    assert page.locator("#data dl").first.locator("dd").nth(4).inner_text() == "1"
    page.on("dialog", lambda dialog: dialog.accept())
    page.click("#reset")
    assert page.locator("#data dl").first.locator("dd").first.inner_text() == "0"
    assert not errors, errors
    browser.close()
