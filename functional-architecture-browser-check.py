"""Optional real-browser smoke test. Requires Python Playwright + Chromium.
Run locally: python tests/functional-architecture-browser-check.py
No paid API calls, no external network and no audio upload.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/index.html"
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for width, height in [(390,844),(1280,900)]:
            page = browser.new_page(viewport={"width":width,"height":height})
            page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url.rsplit("/",1)[0]+"/") else r.abort())
            page.goto(url, wait_until="domcontentloaded")
            page.wait_for_function("!!window.MELOVA_FUNCTIONAL_ARCHITECTURE")
            audit = page.evaluate("MELOVA_FUNCTIONAL_ARCHITECTURE.initialAudit")
            assert audit["connected"] == audit["assigned"] == audit["originalControls"], audit
            for group, subpage, target in [
                ("studio","import","engineSpeedReset"),
                ("studio","master","sonFinRunMastering"),
                ("studio","mix","mixFiles"),
                ("engine","config","hubRunAutoConfig"),
                ("engine","core","melovaProcessorRegistryCard"),
                ("rea","humour","reaHumourBuild"),
                ("services","requests","melovaServiceForm"),
                ("finance","guard","melovaFinanceGuard"),
                ("admin","services","hubServicesAdminToken")
            ]:
                page.evaluate("([g,p])=>MELOVA_FUNCTIONAL_ARCHITECTURE.navigate(g,p)", [group,subpage])
                assert page.locator(f"#{target}").is_visible(), target
                assert page.locator("[data-mf-screen]:visible").count()==1
            # Preserve source speed controls and state on navigation.
            page.evaluate("MELOVA_FUNCTIONAL_ARCHITECTURE.navigate('studio','import')")
            page.locator("#engineSpeedUp").click()
            page.locator("#engineSpeedReset").click()
            assert float(page.locator("#engineSpeed").input_value()) == 0
            # Old shortcuts must reveal the target screen before scrolling.
            page.evaluate("MELOVA_FUNCTIONAL_ARCHITECTURE.navigate('home','shortcuts')")
            page.locator("button[onclick*=\"sonFinEngine\"]").first.click()
            assert page.locator("#sonFinEngine").is_visible()
            # Command search: opens actual owning page, not a duplicate control.
            page.locator(".mf-nav-button[data-mf-group=more]").click()
            page.locator("#mf-command-search").fill("sonFinRunMastering")
            page.locator(".mf-search-result").first.click()
            assert page.locator("#sonFinRunMastering").is_visible()
            page.evaluate("MELOVA_FUNCTIONAL_ARCHITECTURE.showAll()")
            assert page.locator("[data-mf-screen]:visible").count()==audit["pages"]
            assert page.evaluate("MELOVA_FUNCTIONAL_ARCHITECTURE.initialAudit.connected") == audit["originalControls"]
            print(f"PASS browser viewport {width}x{height}: {audit}")
            page.close()
        browser.close()
finally:
    server.shutdown()
