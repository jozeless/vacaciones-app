"""Run after node scripts/pages.js with a fictitious Supabase endpoint."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import copytree
from subprocess import run
from tempfile import TemporaryDirectory
from threading import Thread
import os

from playwright.sync_api import sync_playwright, expect


class Handler(SimpleHTTPRequestHandler):
    unavailable = False

    def do_GET(self):
        if self.unavailable:
            self.send_error(503)
        else:
            super().do_GET()

    def log_message(self, *args):
        pass


def mock(route):
    if "/auth/v1/token" in route.request.url:
        data = dict(access_token="fixture", refresh_token="fixture", expires_in=3600,
                    token_type="bearer", user=dict(id="demo"))
    elif "/rest/v1/vac_trips" in route.request.url:
        data = [dict(id="a", name="Demo")] if "offset=0" in route.request.url else []
    else:
        return route.abort()
    route.fulfill(json=data, headers={"Access-Control-Allow-Origin": "*"})


with TemporaryDirectory() as tmp, sync_playwright() as pw:
    folder = copytree("dist", Path(tmp) / "vacaciones-app")
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=tmp))
    Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/vacaciones-app/"
    chromium = os.getenv("CHROMIUM", "/usr/bin/chromium")
    device = pw.devices["Pixel 5"].copy()
    device.pop("default_browser_type", None)
    ctx = pw.chromium.launch_persistent_context("", executable_path=chromium, **device)
    ctx.route("https://**/*", mock)
    p = ctx.new_page()
    p.set_default_timeout(8000)
    p.goto(url)
    p.wait_for_function("!!navigator.serviceWorker.controller")
    assert p.evaluate("navigator.serviceWorker.ready.then(r=>r.scope)") == url
    assert not p.evaluate("navigator.serviceWorker.getRegistration('/other/').then(Boolean)")
    cdp = ctx.new_cdp_session(p)
    assert not cdp.send("Page.getInstallabilityErrors")["installabilityErrors"]
    p.evaluate("""() => {
        const e = new Event('beforeinstallprompt', {cancelable:true});
        e.prompt = async () => { window.prompted = true; return {outcome:'accepted'} };
        dispatchEvent(e);
    }""")
    p.get_by_text("Instalar aplicación").click()
    assert p.evaluate("window.prompted")
    expect(p.locator(".install")).to_have_count(0)
    p.locator("[name=email]").fill("demo@example.invalid")
    p.locator("[name=password]").fill("example")
    p.locator("form button").click()
    demo = p.locator('option[value="a"]')
    expect(demo).to_have_text("Demo")
    p.reload()
    expect(demo).to_have_text("Demo")
    ctx.set_offline(True)
    p.get_by_text("Sin conexión.", exact=False).wait_for()
    ctx.set_offline(False)
    expect(p.locator("aside[role=alert]")).to_have_count(0)
    Handler.unavailable = True
    assert p.reload().from_service_worker
    expect(demo).to_have_text("Demo")
    Handler.unavailable = False
    cached = p.evaluate("""async () => {
        const [name] = await caches.keys();
        const keys = await (await caches.open(name)).keys();
        return keys.map(k=>k.url)
    }""")
    expected = {url + path.relative_to(folder).as_posix()
                for path in folder.rglob("*") if path.is_file()
                and path.name != "sw.js" and path.suffix != ".txt"}
    assert set(cached) == expected
    old = p.evaluate("caches.keys().then(keys=>keys[0])")
    p.evaluate("caches.open('other-app')")
    index = folder / "index.html"
    index.write_text(index.read_text().replace("<title>", "<title>v2 "))
    run(["node", "--input-type=module", "-e", """
        import {workerSource} from './scripts/pwa.js';
        import {writeFileSync} from 'node:fs';
        const dir=process.argv[1];
        writeFileSync(dir+'/sw.js',workerSource(dir));
    """, str(folder)], check=True)
    p.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    p.wait_for_function("async old=>!(await caches.keys()).includes(old)", arg=old)
    keys = p.evaluate("caches.keys()")
    assert len(keys) == 2 and "other-app" in keys
    p.reload()
    expect(p).to_have_title("v2 Travel Buddies")
    expect(demo).to_have_text("Demo")
    print("Chromium OK")
    ctx.close()
    ios = pw.webkit.launch() if os.getenv("WEBKIT") else pw.chromium.launch(executable_path=chromium)
    for installed in (False, True):
        iphone = ios.new_page(**pw.devices["iPhone 13"])
        iphone.add_init_script("Object.defineProperty(navigator,'standalone',{value:" +
                               str(installed).lower() + "})")
        iphone.goto(url)
        iphone.locator("[name=email]").wait_for()
        if installed:
            expect(iphone.locator(".install")).to_have_count(0)
        else:
            iphone.get_by_text("Instalar aplicación").click()
            iphone.get_by_text("En Safari", exact=False).wait_for()
        iphone.close()
    print("iPhone profile OK", ios.browser_type.name)
    ios.close()
    server.shutdown()
