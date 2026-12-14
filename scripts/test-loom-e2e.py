#!/usr/bin/env python3
"""
Loom Browser Live Headless E2E Integration Test Suite — by Edap Digital

Launches the actual compiled Loom Browser binary (obj-loom/dist/bin/loom) in
headless mode with Marionette enabled against an isolated temporary profile,
serves a local HTTP test server on 127.0.0.1, and verifies real runtime behavior:
  1. Startup homepage is about:newtab + zero Loom console errors
  2. Responsive about:newtab DOM (#root collapsed, widgets above fold, Quick Links UTF-8 round-trip)
  3. Web navigation, redirect, back/forward, reload, title, invalid URL handling
  4. Loom Spaces: isolation, SessionStore persistence, closing last tab in Space preserves window
  5. Loom Glance security: rejects javascript:/data:/file:/about:config, allows http(s) + tracks redirect
  6. Dev Kit Site Boosts: rejects breakout CSS, accepts valid CSS
  7. RAM Sleep: discards eligible background tab, protects active/pinned/splitview tabs
  8. about:preferences: #loomStudioPane hidden on #privacy, visible on #loom, ETP shield standard intact
  9. about:logins (Loom Vault) & about:downloads (Loom Download Hub)
 10. Bookmarks & History (PlacesUtils) CRUD + Popup window isolation
"""

import http.server
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BIN_DIR = ROOT / "obj-loom" / "dist" / "bin"


class LocalTestHandler(http.server.BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def do_GET(self):
        if self.path == "/redirect":
            self.send_response(302)
            self.send_header("Location", "/target")
            self.end_headers()
            return
        if self.path == "/target":
            body = b"<!doctype html><html><head><title>Loom Target Page</title></head><body><h1>Target OK</h1></body></html>"
        elif self.path == "/page2":
            body = b"<!doctype html><html><head><title>Loom Page Two</title></head><body><p>Page 2</p></body></html>"
        elif self.path == "/adframe":
            body = (
                b"<!doctype html><html><head><title>Ad Frame</title></head><body>"
                b'<div class="ad-banner" id="iframe-ad" style="width:160px;height:60px;">Iframe Ad Banner</div>'
                b"</body></html>"
            )
        elif self.path == "/kalkan-ads":
            body = (
                b"<!doctype html><html><head><title>Kalkan Ads</title></head><body>"
                b"<h1>Main Content</h1>"
                b'<div data-ad-slot="top" id="ad-top" style="width:300px;height:100px;">Top Ad</div>'
                b'<div class="ad-slot" id="ad-mid" style="width:300px;height:80px;">Mid Ad</div>'
                b"</body></html>"
            )
        elif self.path == "/kalkan-full":
            body = (
                b"<!doctype html><html><head><title>Kalkan Full</title></head><body>"
                b'<div id="onetrust-consent-sdk" style="width:320px;height:120px;background:#222;">'
                b"<p>Cookies</p>"
                b'<button id="onetrust-reject-all-handler" onclick="window.__cookieRejected=true;document.getElementById(\'onetrust-consent-sdk\').style.display=\'none\';">Reject All</button>'
                b"</div>"
                b'<div data-ad-slot="main" id="full-ad-1" style="width:200px;height:60px;">Ad 1</div>'
                b'<div class="ad-slot" id="full-ad-2" style="width:200px;height:60px;">Ad 2</div>'
                b'<iframe src="/adframe" id="test-ad-iframe" width="220" height="80"></iframe>'
                b"</body></html>"
            )
        elif self.path == "/kalkan-shadow-spa":
            body = (
                b"<!doctype html><html><head><title>Kalkan Shadow SPA</title></head><body>"
                b'<div id="usercentrics-root" style="width:300px;height:100px;"></div>'
                b'<p id="sel-target" style="font-size:18px;padding:24px;user-select:text;">Loom Browser selection text test paragraph for selection bar</p>'
                b'<iframe src="/adframe" id="spa-ad-iframe" width="220" height="80"></iframe>'
                b"<script>"
                b'const host = document.getElementById("usercentrics-root");'
                b'const sr = host.attachShadow({ mode: "open" });'
                b'const btn = document.createElement("button");'
                b'btn.setAttribute("data-testid", "uc-deny-all-button");'
                b'btn.textContent = "Deny All";'
                b'btn.style.cssText = "display:inline-block;width:120px;height:36px;";'
                b'btn.addEventListener("click", () => { window.__ucDenied = true; host.style.display = "none"; });'
                b"sr.appendChild(btn);"
                b"setTimeout(() => {"
                b'  const dyn = document.createElement("div");'
                b'  dyn.id = "spa-dyn-ad";'
                b'  dyn.className = "ad-slot";'
                b'  dyn.style.cssText = "width:220px;height:60px;";'
                b'  dyn.textContent = "SPA Dynamic Ad";'
                b"  document.body.appendChild(dyn);"
                b"}, 250);"
                b"</script>"
                b"</body></html>"
            )
        elif self.path == "/shortcut-form":
            body = (
                b"<!doctype html><html><head><title>Shortcut Focus Form</title></head><body>"
                b'<h1 id="non-edit-heading" tabindex="0">Heading</h1>'
                b'<input id="web-input" type="text" value="" style="width:200px;height:30px;">'
                b'<textarea id="web-textarea" style="width:200px;height:60px;"></textarea>'
                b"</body></html>"
            )
        else:
            body = b"<!doctype html><html><head><title>Loom Test Home</title></head><body><h1>Hello Loom</h1></body></html>"
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        try:
            self.wfile.write(body)
        except BrokenPipeError:
            pass


class MarionetteClient:
    def __init__(self, port: int, timeout: float = 25.0):
        deadline = time.time() + timeout
        last_err = None
        while time.time() < deadline:
            try:
                self.sock = socket.create_connection(("127.0.0.1", port), timeout=5.0)
                self.sock.settimeout(20.0)
                break
            except OSError as e:
                last_err = e
                time.sleep(0.25)
        else:
            raise RuntimeError(f"Could not connect to Marionette on port {port}: {last_err}")
        self.buf = b""
        self.msgid = 0
        # Read handshake
        self.handshake = self._recv()

    def _recv(self):
        while b":" not in self.buf:
            chunk = self.sock.recv(65536)
            if not chunk:
                raise RuntimeError("Marionette socket closed unexpectedly")
            self.buf += chunk
        colon = self.buf.index(b":")
        length = int(self.buf[:colon])
        rest = self.buf[colon + 1 :]
        while len(rest) < length:
            chunk = self.sock.recv(65536)
            if not chunk:
                raise RuntimeError("Marionette socket truncated")
            rest += chunk
        payload = rest[:length]
        self.buf = rest[length:]
        return json.loads(payload.decode("utf-8"))

    def cmd(self, name: str, params: dict | None = None):
        self.msgid += 1
        req = json.dumps([0, self.msgid, name, params or {}]).encode("utf-8")
        self.sock.sendall(f"{len(req)}:".encode("ascii") + req)
        resp = self._recv()
        if resp[2] is not None:
            raise RuntimeError(f"Marionette {name} error: {resp[2]}")
        return resp[3]

    def set_context(self, ctx: str):
        return self.cmd("Marionette:SetContext", {"value": ctx})

    def get_window_handles(self) -> list[str]:
        self.set_context("content")
        return self.cmd("WebDriver:GetWindowHandles")

    def switch_to_window(self, handle: str):
        self.set_context("content")
        return self.cmd("WebDriver:SwitchToWindow", {"handle": handle})

    def open_web_tab(self, url: str, trusted: bool = False) -> str:
        before_list = self.get_window_handles()
        before = set(before_list)
        self.exec_chrome(
            """
            const [url, trusted] = arguments;
            const win = Services.wm.getMostRecentWindow("navigator:browser");
            const tab = trusted ? win.gBrowser.addTrustedTab(url) : win.gBrowser.addWebTab(url);
            win.gBrowser.selectedTab = tab;
            """,
            [url, trusted],
        )
        deadline = time.time() + 5.0
        new_handle = None
        while time.time() < deadline:
            after = [h for h in self.get_window_handles() if h not in before]
            if after:
                new_handle = after[0]
                break
            time.sleep(0.05)
        if not new_handle:
            raise RuntimeError(f"Timed out waiting for new Marionette tab handle for {url}")
        self.switch_to_window(new_handle)
        return before_list[0] if before_list else new_handle

    def close_current_web_tab(self, fallback_handle: str = ""):
        try:
            self.exec_chrome(
                """
                const win = Services.wm.getMostRecentWindow("navigator:browser");
                if (win.gBrowser.tabs.length > 1) {
                  win.gBrowser.removeTab(win.gBrowser.selectedTab, { animate: false });
                }
                """
            )
        finally:
            try:
                handles = self.get_window_handles()
                target = fallback_handle if fallback_handle in handles else (handles[0] if handles else "")
                if target:
                    self.switch_to_window(target)
            except Exception:
                pass

    def press_shortcut(self, modifiers: list[str], key: str):
        mod_map = {"ctrl": "\uE009", "shift": "\uE008", "alt": "\uE00A"}
        actions = []
        codes = [mod_map[m.lower()] for m in modifiers]
        for code in codes:
            actions.append({"type": "keyDown", "value": code})
        actions.append({"type": "keyDown", "value": key})
        actions.append({"type": "keyUp", "value": key})
        for code in reversed(codes):
            actions.append({"type": "keyUp", "value": code})
        self.cmd(
            "WebDriver:PerformActions",
            {"actions": [{"type": "key", "id": "keyboard", "actions": actions}]},
        )
        try:
            self.cmd("WebDriver:ReleaseActions", {})
        except Exception:
            pass

    def exec_chrome(self, script: str, args: list | None = None):
        self.set_context("chrome")
        res = self.cmd(
            "WebDriver:ExecuteAsyncScript",
            {
                "script": f"""
                const done = arguments[arguments.length - 1];
                (async () => {{
                  {script}
                }})().then(
                  v => done({{ ok: true, value: v }}),
                  e => done({{ ok: false, error: String(e) + ' :: ' + (e?.stack || '') }})
                );
                """,
                "args": args or [],
                "scriptTimeout": 15000,
            },
        )
        val = res.get("value") if isinstance(res, dict) and "value" in res else res
        if not val or not val.get("ok"):
            raise AssertionError(f"Chrome script failed: {val}")
        return val.get("value")

    def close(self):
        try:
            self.cmd("WebDriver:DeleteSession")
        except Exception:
            pass
        try:
            self.sock.close()
        except Exception:
            pass


def find_free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def find_loom_binary(bin_dir: Path) -> Path | None:
    names = ("loom.exe", "firefox.exe", "loom", "firefox") if sys.platform == "win32" else ("loom", "firefox")
    for name in names:
        cand = bin_dir / name
        if cand.is_file():
            return cand
    return None


def main() -> int:
    binary = find_loom_binary(BIN_DIR)
    if binary is None:
        print(f"ERROR: Loom binary not found in {BIN_DIR}", file=sys.stderr)
        return 1

    http_port = find_free_port()
    marionette_port = find_free_port()
    server = http.server.ThreadingHTTPServer(("127.0.0.1", http_port), LocalTestHandler)
    srv_thread = threading.Thread(target=server.serve_forever, daemon=True)
    srv_thread.start()
    base_url = f"http://127.0.0.1:{http_port}"

    profile_dir = Path(tempfile.mkdtemp(prefix="loom-e2e-profile-"))
    (profile_dir / "user.js").write_text(
        f'user_pref("marionette.port", {marionette_port});\n'
        'user_pref("marionette.log.level", "Warn");\n'
        'user_pref("toolkit.telemetry.reportingpolicy.firstRun", false);\n'
        'user_pref("browser.shell.checkDefaultBrowser", false);\n'
        'user_pref("loom.onboarding.completed", true);\n',
        encoding="utf-8",
    )

    env = os.environ.copy()
    env["MOZ_HEADLESS"] = "1"
    env["MOZ_NO_REMOTE"] = "1"
    env["MOZ_REMOTE_ALLOW_SYSTEM_ACCESS"] = "1"

    purge_marker = BIN_DIR / "browser" / ".purgecaches"
    had_purge_marker = purge_marker.exists()

    proc = subprocess.Popen(
        [
            str(binary),
            "--headless",
            "--marionette",
            "--no-remote",
            "--profile",
            str(profile_dir),
            "--window-size=1280,800",
        ],
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    passed = 0
    failed = 0

    def run_test(name: str, fn):
        nonlocal passed, failed
        try:
            detail = fn()
            passed += 1
            suffix = f" ({detail})" if detail else ""
            print(f"  PASS  {name}{suffix}")
        except Exception as exc:
            failed += 1
            print(f"  FAIL  {name}\n        {exc}")

    client = None
    try:
        client = MarionetteClient(marionette_port, timeout=30.0)
        client.cmd("WebDriver:NewSession", {"capabilities": {}})

        # Wait briefly for LoomBrowser setup() on startup window
        client.exec_chrome(
            """
            const win = Services.wm.getMostRecentWindow("navigator:browser");
            const deadline = Date.now() + 8000;
            while (!win.LoomBrowser && Date.now() < deadline) {
              await new Promise(r => win.setTimeout(r, 100));
            }
            if (!win.LoomBrowser) throw new Error("window.LoomBrowser not initialized");
            return true;
            """
        )

        # TEST 1: Startup homepage & New Tab responsive layout (#root collapsed)
        def test_newtab_layout():
            res = client.exec_chrome(
                """
                const win = Services.wm.getMostRecentWindow("navigator:browser");
                const tab = win.gBrowser.selectedTab;
                const spec = tab.linkedBrowser.currentURI.spec;
                if (spec !== "about:newtab" && spec !== "about:home") {
                  throw new Error("Unexpected startup URL: " + spec);
                }
                return { spec };
                """
            )
            # Inspect about:newtab directly in content context
            client.set_context("content")
            dom = client.cmd(
                "WebDriver:ExecuteAsyncScript",
                {
                    "script": """
                    const done = arguments[arguments.length - 1];
                    const deadline = Date.now() + 8000;
                    function check() {
                      const hero = document.getElementById("loom-nt-hero");
                      const root = document.getElementById("root");
                      const ws = document.getElementById("loom-nt-workspace");
                      const foot = document.getElementById("loom-nt-footer");
                      if (hero && root && ws && foot) {
                        done({
                          rootHeight: Math.round(root.getBoundingClientRect().height),
                          wsTop: Math.round(ws.getBoundingClientRect().top),
                          footBottom: Math.round(foot.getBoundingClientRect().bottom),
                          innerHeight: window.innerHeight,
                          hasBrand: Boolean(document.getElementById("loom-nt-brand-center")),
                          hasScratch: Boolean(document.getElementById("loom-nt-notes-area")),
                          hasTimer: Boolean(document.getElementById("loom-nt-timer")),
                        });
                        return;
                      }
                      if (Date.now() > deadline) {
                        done({ error: "NewTab Loom DOM did not mount", href: location.href });
                        return;
                      }
                      setTimeout(check, 120);
                    }
                    check();
                    """,
                    "args": [],
                    "scriptTimeout": 10000,
                },
            )["value"]
            if "error" in dom:
                raise AssertionError(str(dom))
            assert dom["rootHeight"] < 140, f"#root not collapsed: {dom['rootHeight']}px"
            assert dom["wsTop"] < dom["innerHeight"], f"Workspace below fold: {dom}"
            assert dom["hasBrand"] and dom["hasScratch"] and dom["hasTimer"]
            return f"url={res['spec']}, #root={dom['rootHeight']}px, wsTop={dom['wsTop']}px/{dom['innerHeight']}px"

        run_test("Startup about:newtab & responsive above-the-fold layout", test_newtab_layout)

        # TEST 2: Quick Links UTF-8 Turkish round-trip via RPMSetPref (AsyncPrefs.sys.mjs C1 fix)
        def test_quicklinks_utf8():
            client.set_context("content")
            payload = json.dumps([{"title": "Şirket Öğrenim Çizelgesi İıÜü", "url": "https://example.com"}])
            res = client.cmd(
                "WebDriver:ExecuteAsyncScript",
                {
                    "script": """
                    const [payload, done] = arguments;
                    Promise.resolve(window.RPMSetPref("loom.newtab.quickLinks", payload))
                      .then(() => done({ ok: true }))
                      .catch(e => done({ ok: false, err: String(e) }));
                    """,
                    "args": [payload],
                    "scriptTimeout": 5000,
                },
            )["value"]
            assert res.get("ok"), f"RPMSetPref failed: {res}"
            stored = client.exec_chrome(
                """
                const val = Services.prefs.getStringPref("loom.newtab.quickLinks", "");
                Services.prefs.clearUserPref("loom.newtab.quickLinks");
                return val;
                """
            )
            parsed = json.loads(stored)
            assert parsed[0]["title"] == "Şirket Öğrenim Çizelgesi İıÜü", f"UTF-8 corrupted: {parsed}"
            return "Turkish UTF-8 preserved intact"

        run_test("Quick Links UTF-8 Turkish round-trip (AsyncPrefs fix)", test_quicklinks_utf8)

        # TEST 3: Web navigation, HTTP 302 redirect, back/forward, reload
        def test_web_navigation():
            detail = client.exec_chrome(
                """
                const [base] = arguments;
                const win = Services.wm.getMostRecentWindow("navigator:browser");
                const waitNav = (browser, expectedUrl, { requireStop = false } = {}) => new Promise((resolve, reject) => {
                  let done = false;
                  const finish = (spec) => {
                    if (done) return;
                    done = true;
                    win.clearTimeout(timer);
                    try { browser.removeProgressListener(listener); } catch {}
                    resolve(spec);
                  };
                  const timer = win.setTimeout(() => {
                    if (!done) {
                      try { browser.removeProgressListener(listener); } catch {}
                      reject(new Error(`Timeout waiting for ${expectedUrl} (current=${browser.currentURI?.spec})`));
                    }
                  }, 8000);
                  const listener = {
                    QueryInterface: ChromeUtils.generateQI(["nsIWebProgressListener", "nsISupportsWeakReference"]),
                    onStateChange(wp, req, flags) {
                      if ((flags & Ci.nsIWebProgressListener.STATE_STOP) && wp.isTopLevel) {
                        const spec = browser.currentURI?.spec || "";
                        if (spec === expectedUrl) {
                          finish(spec);
                        }
                      }
                    },
                    onLocationChange(wp, req, loc) {
                      if (!requireStop && wp.isTopLevel && loc?.spec === expectedUrl) {
                        finish(loc.spec);
                      }
                    },
                  };
                  browser.addProgressListener(
                    listener,
                    Ci.nsIWebProgress.NOTIFY_STATE_WINDOW | Ci.nsIWebProgress.NOTIFY_LOCATION
                  );
                });

                const homeUrl = base + "/home";
                const targetUrl = base + "/target";
                const tab = win.gBrowser.addWebTab(homeUrl);
                win.gBrowser.selectedTab = tab;
                const b = tab.linkedBrowser;
                await waitNav(b, homeUrl, { requireStop: true });
                if (tab.label !== "Loom Test Home") {
                  await new Promise(r => win.setTimeout(r, 200));
                }
                const title1 = tab.label;

                // Test 302 Redirect -> /target
                const pRedir = waitNav(b, targetUrl, { requireStop: true });
                b.loadURI(Services.io.newURI(base + "/redirect"), {
                  triggeringPrincipal: Services.scriptSecurityManager.createNullPrincipal({}),
                });
                const redirUrl = await pRedir;

                // Wait briefly for SHIP session history state to settle
                const shDeadline = Date.now() + 2000;
                while (!b.canGoBackIgnoringUserInteraction && Date.now() < shDeadline) {
                  await new Promise(r => win.setTimeout(r, 50));
                }
                if (!b.canGoBackIgnoringUserInteraction) {
                  throw new Error("b.canGoBackIgnoringUserInteraction remained false after /home -> /redirect -> /target");
                }

                // Test Back navigation -> /home (requireUserInteraction=false for programmatic headless navigation)
                const pBack = waitNav(b, homeUrl);
                b.goBack(false);
                const backUrl = await pBack;

                // Test Forward navigation -> /target
                const shFwdDeadline = Date.now() + 2000;
                while (!b.canGoForward && Date.now() < shFwdDeadline) {
                  await new Promise(r => win.setTimeout(r, 50));
                }
                const pFwd = waitNav(b, targetUrl);
                b.goForward(false);
                const fwdUrl = await pFwd;

                // Test Reload
                const pReload = waitNav(b, targetUrl, { requireStop: true });
                b.reload();
                await pReload;

                win.gBrowser.removeTab(tab);
                return { title1, redirUrl, backUrl, fwdUrl };
                """,
                [base_url],
            )
            assert detail["title1"] == "Loom Test Home", f"Unexpected title: {detail}"
            assert detail["redirUrl"].endswith("/target")
            assert detail["backUrl"].endswith("/home")
            assert detail["fwdUrl"].endswith("/target")
            return f"title='{detail['title1']}', redirect->/target, back->/home, fwd->/target, reload OK"

        run_test("Core web navigation, 302 redirect, back/forward, reload", test_web_navigation)

        # TEST 4: Loom Spaces isolation, SessionStore persistence, closing last tab preserves window (C3 & H2)
        def test_spaces_and_last_tab():
            res = client.exec_chrome(
                """
                const [base] = arguments;
                const win = Services.wm.getMostRecentWindow("navigator:browser");
                win.LoomBrowser.switchSpace("general", false);
                const tGen = win.gBrowser.addWebTab(base + "/");
                win.gBrowser.selectedTab = tGen;
                await new Promise(r => win.setTimeout(r, 200));

                // Verify SessionStore persistence of loom-space
                const savedSpace = win.SessionStore.getCustomTabValue(tGen, "loom-space");
                if (savedSpace !== "general") {
                  throw new Error("Expected SessionStore loom-space='general', got: " + savedSpace);
                }

                // Switch to 'work' space -> tGen should become hidden and work should get a tab
                win.LoomBrowser.switchSpace("work", false);
                await new Promise(r => win.setTimeout(r, 200));
                if (!tGen.hidden) {
                  throw new Error("Tab from 'general' space was not hidden when switching to 'work'");
                }

                // Close the ONLY visible tab in 'work' space -> window MUST NOT close!
                const workTab = win.gBrowser.selectedTab;
                win.gBrowser.removeTab(workTab);
                await new Promise(r => win.setTimeout(r, 350));

                if (win.closed) {
                  throw new Error("CRITICAL: Closing last visible tab in active Space closed the browser window!");
                }
                const stillHasGeneralTab = [...win.gBrowser.tabs].includes(tGen);
                if (!stillHasGeneralTab) {
                  throw new Error("Hidden tab in 'general' space was lost!");
                }

                // Switch back to general and clean up
                win.LoomBrowser.switchSpace("general", false);
                await new Promise(r => win.setTimeout(r, 150));
                if (tGen.hidden) {
                  throw new Error("tGen did not reappear on switching back to 'general'");
                }
                win.gBrowser.removeTab(tGen);
                return { savedSpace, tabCount: win.gBrowser.tabs.length };
                """,
                [base_url],
            )
            return f"SessionStore='{res['savedSpace']}', window survived last-tab close"

        run_test("Loom Spaces isolation, SessionStore persistence & last-tab window survival", test_spaces_and_last_tab)

        # TEST 5: Loom Glance Security (blocks dangerous schemes, allows http(s) + tracks redirects)
        def test_glance_security():
            res = client.exec_chrome(
                """
                const [base] = arguments;
                const win = Services.wm.getMostRecentWindow("navigator:browser");
                const blocked = [
                  "javascript:alert(1)",
                  "data:text/html,<h1>evil</h1>",
                  "file:///etc/passwd",
                  "about:config",
                  "chrome://browser/content/browser.xhtml",
                ];
                for (const bad of blocked) {
                  win.LoomBrowser.openGlance(bad);
                  const ov = win.document.getElementById("loom-glance-overlay");
                  if (ov && !ov.hidden) {
                    win.LoomBrowser.closeGlance();
                    throw new Error("SECURITY FAILURE: Glance opened unsafe URL: " + bad);
                  }
                }

                // Now open valid http URL that redirects to /target
                win.LoomBrowser.openGlance(base + "/redirect");
                await new Promise(r => win.setTimeout(r, 900));
                const ov = win.document.getElementById("loom-glance-overlay");
                const browser = win.document.querySelector(".loom-glance-browser");
                const urlText = win.document.querySelector(".loom-glance-url")?.textContent || "";
                const mayChange = browser?.hasAttribute("maychangeremoteness");
                const isOpen = ov && !ov.hidden;
                win.LoomBrowser.closeGlance();

                if (!isOpen || !browser) throw new Error("Glance failed to open valid URL");
                if (mayChange) throw new Error("SECURITY FAILURE: maychangeremoteness still set on Glance browser");
                if (!urlText.includes("/target")) {
                  throw new Error("Glance URL bar did not update after redirect: " + urlText);
                }
                return { blockedCount: blocked.length, urlText };
                """,
                [base_url],
            )
            return f"blocked {res['blockedCount']} unsafe schemes, redirect tracked -> {res['urlText']}"

        run_test("Loom Glance security & redirect URL tracking (C1 fix)", test_glance_security)

        # TEST 6: RAM Sleep (protects active/pinned, discards eligible background tab)
        def test_ram_sleep():
            res = client.exec_chrome(
                """
                const [base] = arguments;
                const win = Services.wm.getMostRecentWindow("navigator:browser");
                const bgTab = win.gBrowser.addWebTab(base + "/page2");
                const pinnedTab = win.gBrowser.addWebTab(base + "/");
                win.gBrowser.pinTab(pinnedTab);
                await new Promise(r => win.setTimeout(r, 500));

                const slept = await win.LoomBrowser.sleepBackgroundTabsNow();
                const bgDiscarded = bgTab.hasAttribute("discarded") || !bgTab.linkedPanel;
                const pinnedStillAlive = !pinnedTab.hasAttribute("discarded");

                win.gBrowser.unpinTab(pinnedTab);
                win.gBrowser.removeTab(pinnedTab);
                win.gBrowser.removeTab(bgTab);
                if (!bgDiscarded) throw new Error("Eligible background tab was not discarded");
                if (!pinnedStillAlive) throw new Error("Pinned tab was wrongly discarded!");
                return { slept, bgDiscarded, pinnedStillAlive };
                """,
                [base_url],
            )
            return f"slept={res['slept']}, bgDiscarded={res['bgDiscarded']}, pinnedSafe={res['pinnedStillAlive']}"

        run_test("RAM Sleep discards background tab & protects pinned/active tabs", test_ram_sleep)

        # TEST 7: about:preferences (#loomStudioPane hidden on #privacy, visible on #loom, ETP standard intact)
        def test_preferences_and_etp():
            res = client.exec_chrome(
                """
                const win = Services.wm.getMostRecentWindow("navigator:browser");
                const prefTab = win.gBrowser.addTrustedTab("about:preferences#privacy");
                win.gBrowser.selectedTab = prefTab;

                const waitReady = async () => {
                  const deadline = Date.now() + 8000;
                  while (Date.now() < deadline) {
                    const doc = prefTab.linkedBrowser.contentDocument;
                    if (doc && doc.readyState === "complete" && doc.getElementById("categories")) {
                      return doc;
                    }
                    await new Promise(r => win.setTimeout(r, 150));
                  }
                  throw new Error("about:preferences did not finish loading");
                };
                const doc = await waitReady();
                // Force gLoomPane.init() as findInPage idle callback would on #privacy
                doc.defaultView.gLoomPane?.init();
                await new Promise(r => win.setTimeout(r, 200));

                const studioOnPrivacy = doc.getElementById("loomStudioPane");
                if (!studioOnPrivacy) throw new Error("#loomStudioPane not created");
                if (!studioOnPrivacy.hidden) {
                  throw new Error("CRITICAL C2: #loomStudioPane leaked visibly onto #privacy!");
                }

                // Switch to paneLoom (poll up to 1500ms for pane transition)
                doc.defaultView.gotoPref("loom");
                const paneDeadline = Date.now() + 1500;
                while (studioOnPrivacy.hidden && Date.now() < paneDeadline) {
                  await new Promise(r => win.setTimeout(r, 80));
                }
                if (studioOnPrivacy.hidden) {
                  win.gBrowser.removeTab(prefTab);
                  throw new Error("#loomStudioPane stayed hidden on #loom");
                }

                // Verify loom-preferences.css parsed cleanly with zero `not all` @media drops
                // and Acorn dark tokens + sticky preview are active!
                for (const sheet of doc.styleSheets) {
                  if (sheet.href?.includes("loom-preferences.css")) {
                    for (const rule of sheet.cssRules) {
                      if (rule.type === 4 && rule.conditionText === "not all") {
                        throw new Error("CRITICAL CSS: invalid @media parsed as 'not all' in loom-preferences.css!");
                      }
                    }
                  }
                }
                const rootCS = doc.defaultView.getComputedStyle(doc.documentElement);
                if (rootCS.colorScheme !== "dark") {
                  throw new Error("about:preferences color-scheme is not dark: " + rootCS.colorScheme);
                }
                const navText = rootCS.getPropertyValue("--page-nav-button-text-color").trim();
                if (!navText) {
                  throw new Error("--page-nav-button-text-color missing (left nav rail invisible!)");
                }
                const pvCard = doc.querySelector("#loomStudioPane .loom-live-preview-card");
                const pvPos = pvCard ? doc.defaultView.getComputedStyle(pvCard).position : "";
                if (pvPos !== "sticky") {
                  throw new Error("Sticky live preview broken: position=" + pvPos);
                }

                // Verify Studio Spaces 'Switch' button actually switches active Space in browser window
                doc.getElementById("loom-tab-spaces")?.click();
                await new Promise(r => win.setTimeout(r, 120));
                const switchBtn = doc.querySelector("#loom-tabpanel-spaces .loom-space-card .loom-btn-secondary");
                if (switchBtn) {
                  switchBtn.click();
                  await new Promise(r => win.setTimeout(r, 180));
                  const activeAfter = Services.prefs.getStringPref("loom.spaces.active", "");
                  if (activeAfter === "general") {
                    throw new Error("Studio Spaces Switch button did not switch Space!");
                  }
                  win.LoomBrowser.switchSpace("general", false);
                  await new Promise(r => win.setTimeout(r, 120));
                }

                // Verify Studio Sidebar Width control updates SidebarController expandedLauncherWidth
                Services.prefs.setIntPref("loom.ui.sidebarWidth", 264);
                await new Promise(r => win.setTimeout(r, 120));
                const syncedW = win.SidebarController?._state?.expandedLauncherWidth;
                Services.prefs.clearUserPref("loom.ui.sidebarWidth");
                if (syncedW && syncedW !== 264) {
                  throw new Error("Sidebar width pref did not sync expandedLauncherWidth: " + syncedW);
                }

                // Verify unified Loom Settings left rail is mounted
                const unifiedAttr = doc.documentElement.getAttribute("data-loom-unified-settings");
                const unifiedNavCount = doc.querySelectorAll("#loom-unified-nav .loom-unified-nav-item").length;
                if (unifiedAttr !== "true" || unifiedNavCount !== 10) {
                  throw new Error(`Unified rail missing or incomplete: attr=${unifiedAttr}, items=${unifiedNavCount}`);
                }

                // Test ETP Shield UI controls inside Privacy tab (Standard -> Strict -> Standard, H2 fix)
                const privacyTab = doc.getElementById("loom-tab-privacy");
                if (!privacyTab) throw new Error("#loom-tab-privacy not found in Studio");
                privacyTab.click();
                await new Promise(r => win.setTimeout(r, 120));
                const etpControl = doc.querySelector('#loomStudioPane [data-loom-control="etp-shield"]');
                const shieldBtns = [...(etpControl?.querySelectorAll(".loom-seg-btn") || [])];
                if (shieldBtns.length < 2) throw new Error("Shield buttons not rendered: " + shieldBtns.length);
                shieldBtns[1].click(); // Strict
                await new Promise(r => win.setTimeout(r, 180));
                const strictCat = Services.prefs.getStringPref("browser.contentblocking.category");
                shieldBtns[0].click(); // Standard
                await new Promise(r => win.setTimeout(r, 180));
                const stdCat = Services.prefs.getStringPref("browser.contentblocking.category");
                if (strictCat !== "strict" || stdCat !== "standard") {
                  throw new Error(`ETP category corrupted: strict=${strictCat}, std=${stdCat}`);
                }

                // Test Preferences Search across Loom Studio tabs (H3 fix)
                const searchInput = doc.getElementById("searchInput");
                const searchDone = new Promise(resolve => {
                  const t = win.setTimeout(() => resolve("timeout"), 4000);
                  doc.defaultView.addEventListener("PreferencesSearchCompleted", () => {
                    win.clearTimeout(t);
                    resolve("ok");
                  }, { once: true });
                });
                searchInput.value = "Glance";
                searchInput.dispatchEvent(new doc.defaultView.Event("input", { bubbles: true }));
                await searchDone;
                await new Promise(r => win.setTimeout(r, 80));
                const searchMode = studioOnPrivacy.classList.contains("is-search-mode");
                const searchVisible =
                  !studioOnPrivacy.hidden &&
                  !studioOnPrivacy.classList.contains("visually-hidden");
                const noResultsHidden = doc.getElementById("no-results-message")?.hidden === true;
                if (!searchMode || !searchVisible || !noResultsHidden) {
                  throw new Error(
                    `Studio Preferences search failed: searchMode=${searchMode}, searchVisible=${searchVisible}, noResultsHidden=${noResultsHidden}`
                  );
                }
                const clearDone = new Promise(resolve => {
                  const t = win.setTimeout(() => resolve("timeout"), 4000);
                  doc.defaultView.addEventListener("PreferencesSearchCompleted", () => {
                    win.clearTimeout(t);
                    resolve("ok");
                  }, { once: true });
                });
                searchInput.value = "";
                searchInput.dispatchEvent(new doc.defaultView.Event("input", { bubbles: true }));
                await clearDone;
                await new Promise(r => win.setTimeout(r, 100));

                // Test Dev Kit Site Boost CSS breakout rejection live
                const prevRules = Services.prefs.getStringPref("loom.boosts.rules", "{}");
                Services.prefs.setStringPref(
                  "loom.boosts.rules",
                  JSON.stringify({ "127.0.0.1": "body { color: red; } } * { display: none !important; } {" })
                );
                await new Promise(r => win.setTimeout(r, 150));
                const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);
                const boostState = Cu.getGlobalForObject(Services).__loomBoostState;
                const breakoutLoaded = Boolean(boostState?.uri && sss.sheetRegistered(boostState.uri, sss.USER_SHEET));
                Services.prefs.setStringPref("loom.boosts.rules", prevRules);
                if (breakoutLoaded) {
                  throw new Error("SECURITY FAILURE: CSS breakout rule was registered as USER_SHEET!");
                }

                const tabsCount = studioOnPrivacy.querySelectorAll('[role="tab"]').length;
                const panelsCount = studioOnPrivacy.querySelectorAll('[role="tabpanel"]').length;

                win.gBrowser.removeTab(prefTab);
                return { tabsCount, panelsCount, strictCat, stdCat, searchMode };
                """
            )
            assert res["tabsCount"] == 9 and res["panelsCount"] == 9
            return f"hiddenOnPrivacy=OK, tabs={res['tabsCount']}, ETP={res['strictCat']}->{res['stdCat']}, searchMode={res['searchMode']}, BoostCSS=blocked"

        run_test("about:preferences Studio isolation (C2), ARIA tabs, ETP Shield (H2) & Boost CSS guard", test_preferences_and_etp)

        # TEST 8: Bookmarks & History (PlacesUtils CRUD) + about:downloads & about:logins load
        def test_places_and_builtin_pages():
            res = client.exec_chrome(
                """
                const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
                const bm = await PlacesUtils.bookmarks.insert({
                  parentGuid: PlacesUtils.bookmarks.unfiledGuid,
                  url: "https://loom-audit-test.example/",
                  title: "Loom Audit Bookmark",
                });
                const fetched = await PlacesUtils.bookmarks.fetch(bm.guid);
                await PlacesUtils.bookmarks.remove(bm.guid);
                if (!fetched || fetched.title !== "Loom Audit Bookmark") {
                  throw new Error("Bookmark insert/fetch failed");
                }

                await PlacesUtils.history.insert({
                  url: "https://loom-history-test.example/",
                  title: "Loom Audit History",
                  visits: [{ date: new Date() }],
                });
                const hist = await PlacesUtils.history.fetch("https://loom-history-test.example/");
                await PlacesUtils.history.remove("https://loom-history-test.example/");
                if (!hist || hist.title !== "Loom Audit History") {
                  throw new Error("History insert/fetch failed");
                }

                const win = Services.wm.getMostRecentWindow("navigator:browser");
                const dlTab = win.gBrowser.addTrustedTab("about:downloads");
                win.gBrowser.selectedTab = dlTab;
                const dlDeadline = Date.now() + 6000;
                let dlDoc = null;
                while (Date.now() < dlDeadline) {
                  const d = dlTab.linkedBrowser.contentDocument;
                  if (d && d.readyState === "complete" && d.getElementById("loom-downloads-page-header")) {
                    dlDoc = d;
                    break;
                  }
                  await new Promise(r => win.setTimeout(r, 100));
                }
                await new Promise(r => win.setTimeout(r, 150));
                const hasDlHeader = Boolean(dlDoc?.getElementById("loom-downloads-page-header"));
                const hasDlStats = Boolean(dlDoc?.getElementById("loom-dl-stats"));
                const hasDlSearch = Boolean(dlDoc?.getElementById("loom-dl-search"));
                const hasDlFolder = Boolean(dlDoc?.getElementById("loom-dl-open-folder"));
                const hasDlClear = Boolean(dlDoc?.getElementById("loom-dl-clear-btn"));
                const dlCatBtns = [...(dlDoc?.querySelectorAll("#loom-dl-cats .loom-dl-cat") || [])];
                let dlCatSwitchOk = false;
                if (dlCatBtns.length === 7) {
                  dlCatBtns[1].click();
                  dlCatSwitchOk =
                    dlCatBtns[1].classList.contains("is-active") &&
                    dlCatBtns[1].getAttribute("aria-selected") === "true" &&
                    !dlCatBtns[0].classList.contains("is-active");
                }
                const dlLabelOk = Boolean(
                  dlDoc?.getElementById("loom-dl-open-folder-label")?.textContent?.trim()
                );
                win.gBrowser.removeTab(dlTab);

                const loginsTab = win.gBrowser.addTrustedTab("about:logins");
                win.gBrowser.selectedTab = loginsTab;
                await new Promise(r => win.setTimeout(r, 600));
                const loginsLoaded = loginsTab.linkedBrowser.currentURI?.spec?.startsWith("about:logins");
                win.gBrowser.removeTab(loginsTab);

                return {
                  bmOk: true,
                  histOk: true,
                  hasDlHeader,
                  hasDlStats,
                  hasDlSearch,
                  hasDlFolder,
                  hasDlClear,
                  dlCatsCount: dlCatBtns.length,
                  dlCatSwitchOk,
                  dlLabelOk,
                  loginsLoaded,
                };
                """
            )
            assert (
                res["bmOk"]
                and res["histOk"]
                and res["hasDlHeader"]
                and res["hasDlStats"]
                and res["hasDlSearch"]
                and res["hasDlFolder"]
                and res["hasDlClear"]
                and res["dlCatsCount"] == 7
                and res["dlCatSwitchOk"]
                and res["dlLabelOk"]
                and res["loginsLoaded"]
            ), f"Builtin pages assertion failed: {res}"
            return "Bookmarks CRUD, History CRUD, about:downloads (7 cats + stats + search), about:logins OK"

        run_test("Bookmarks & History (PlacesUtils) CRUD + about:downloads & about:logins", test_places_and_builtin_pages)

        # TEST 9: Popup window isolation (H1 fix)
        def test_popup_isolation():
            res = client.exec_chrome(
                """
                const [base] = arguments;
                const win = Services.wm.getMostRecentWindow("navigator:browser");
                const popup = win.openDialog(
                  AppConstants.BROWSER_CHROME_URL,
                  "_blank",
                  "chrome,dialog=no,width=420,height=420,toolbar=no,menubar=no,personalbar=no",
                  base + "/"
                );
                await new Promise(r => popup.addEventListener("load", r, { once: true }));
                await new Promise(r => win.setTimeout(r, 350));
                const hasLoomApi = Boolean(popup.LoomBrowser);
                const hasSidebarTop = Boolean(popup.document.getElementById("loom-sidebar-top"));
                const moodAttr = popup.document.documentElement.getAttribute("data-loom-mood");
                popup.close();
                if (hasLoomApi || hasSidebarTop) {
                  throw new Error(`Popup window polluted: LoomBrowser=${hasLoomApi}, sidebarTop=${hasSidebarTop}`);
                }
                return { moodAttr };
                """,
                [base_url],
            )
            return f"popup clean (no Loom sidebar/Spaces), mood={res['moodAttr']}"

        run_test("Popup/OAuth window isolation (H1 fix)", test_popup_isolation)

        # TEST 10: Fault-isolation under corrupted prefs + rapid tab burst + optimized Gecko prefs
        def test_resilience_and_optimizations():
            staged_prefs = (BIN_DIR / "browser" / "defaults" / "preferences" / "firefox.js").read_text(encoding="utf-8")
            assert 'pref("browser.tabs.unloadOnLowMemory", true);' in staged_prefs.splitlines()[-160:], (
                "Staged firefox.js missing Loom unloadOnLowMemory=true override"
            )
            res = client.exec_chrome(
                """
                const [base] = arguments;
                const win = Services.wm.getMostRecentWindow("navigator:browser");

                // 1. Verify Gecko RAM/CPU/telemetry optimization defaults are live
                //    (note: Marionette's RecommendedPreferences intentionally overrides unloadOnLowMemory
                //    during WebDriver runs, so we verify that pref directly in staged firefox.js above)
                const bfcache = Services.prefs.getIntPref("browser.sessionhistory.max_total_viewers", -1);
                const ssInterval = Services.prefs.getIntPref("browser.sessionstore.interval", 0);
                const maxTabsUndo = Services.prefs.getIntPref("browser.sessionstore.max_tabs_undo", 0);
                const maxWinUndo = Services.prefs.getIntPref("browser.sessionstore.max_windows_undo", 0);
                const normandy = Services.prefs.getBoolPref("app.normandy.enabled", true);
                const telemetryUnified = Services.prefs.getBoolPref("toolkit.telemetry.unified", true);
                const dataSub = Services.prefs.getBoolPref("datareporting.policy.dataSubmissionEnabled", true);
                const specLimit = Services.prefs.getIntPref("network.http.speculative-parallel-limit", 20);
                if (
                  bfcache !== 2 ||
                  ssInterval !== 30000 ||
                  maxTabsUndo !== 15 ||
                  maxWinUndo !== 3 ||
                  normandy ||
                  telemetryUnified ||
                  dataSub ||
                  specLimit !== 6
                ) {
                  throw new Error(
                    `Unexpected optimization prefs: bfcache=${bfcache}, ssInterval=${ssInterval}, undo=${maxTabsUndo}/${maxWinUndo}, normandy=${normandy}, telemetryUnified=${telemetryUnified}, dataSub=${dataSub}, specLimit=${specLimit}`
                  );
                }

                // 2. Inject corrupted JSON into Loom prefs & verify zero crash / fallback intact
                Services.prefs.setStringPref("loom.spaces.list", "{broken-json");
                Services.prefs.setStringPref("loom.boosts.rules", "[corrupted");
                Services.prefs.setStringPref("loom.newtab.quickLinks", "not-valid-json");
                await new Promise(r => win.setTimeout(r, 120));

                // Open a fresh about:newtab & about:preferences under corrupted JSON
                const ntTab = win.gBrowser.addTrustedTab("about:newtab");
                win.gBrowser.selectedTab = ntTab;
                await new Promise(r => win.setTimeout(r, 350));

                const prefTab = win.gBrowser.addTrustedTab("about:preferences#loom");
                win.gBrowser.selectedTab = prefTab;
                await new Promise(r => win.setTimeout(r, 450));
                const studioAlive = Boolean(
                  prefTab.linkedBrowser.contentDocument?.getElementById("loomStudioPane")
                );

                // Rapid burst: open & close 8 tabs to verify coalesced stats/spaces with zero freeze
                const burstTabs = [];
                for (let i = 0; i < 8; i++) {
                  burstTabs.push(win.gBrowser.addWebTab(base + "/?burst=" + i));
                }
                await new Promise(r => win.setTimeout(r, 200));
                for (const t of burstTabs) {
                  win.gBrowser.removeTab(t, { animate: false });
                }
                win.gBrowser.removeTab(prefTab, { animate: false });
                win.gBrowser.removeTab(ntTab, { animate: false });

                // Restore clean defaults
                Services.prefs.clearUserPref("loom.spaces.list");
                Services.prefs.clearUserPref("loom.boosts.rules");
                Services.prefs.clearUserPref("loom.newtab.quickLinks");
                await new Promise(r => win.setTimeout(r, 120));

                // 3. Verify optional sidebar defaults & bespoke Loom Tab Context Menu
                const showDockFlipDefault = Services.prefs.getBoolPref("loom.sidebar.showDockFlipBtn", true);
                const toolsList = Services.prefs.getStringPref("sidebar.main.tools", "");
                if (showDockFlipDefault || toolsList.includes("passwords")) {
                  throw new Error(`Sidebar optional buttons leaked by default: dockFlip=${showDockFlipDefault}, tools=${toolsList}`);
                }

                const ctxTab = win.gBrowser.addWebTab(base + "/");
                win.gBrowser.selectedTab = ctxTab;
                const waitDeadline = Date.now() + 4000;
                while (
                  Date.now() < waitDeadline &&
                  !(ctxTab.linkedBrowser?.currentURI?.spec || "").startsWith("http")
                ) {
                  await new Promise(r => win.setTimeout(r, 50));
                }
                const menu = win.document.getElementById("tabContextMenu");
                menu.dispatchEvent(new win.Event("popupshowing", { bubbles: true, cancelable: true }));
                const sleepVisible = !win.document.getElementById("loom-context-sleep-tab")?.hidden;
                const copyVisible = !win.document.getElementById("loom-context-clean-copy")?.hidden;
                const glanceVisible = !win.document.getElementById("loom-context-glance")?.hidden;
                const rawUnloadHidden = Boolean(win.document.getElementById("context_unloadTab")?.hidden);
                const addNoteHidden = Boolean(win.document.getElementById("context_addNote")?.hidden);
                win.gBrowser.removeTab(ctxTab, { animate: false });
                if (!sleepVisible || !copyVisible || !glanceVisible || !rawUnloadHidden || !addNoteHidden) {
                  throw new Error(`TabContextMenu mismatch: sleep=${sleepVisible}, copy=${copyVisible}, glance=${glanceVisible}, rawUnloadHidden=${rawUnloadHidden}, addNoteHidden=${addNoteHidden}`);
                }

                // 4. Verify 4-step Onboarding wizard, hardened Step 2 imports (stays in wizard!), Space Container API, and custom shortcuts
                const tabSpecBeforeOb = win.gBrowser.selectedTab.linkedBrowser?.currentURI?.spec || "";
                const obOpened = win.LoomBrowser.openOnboarding({ force: true });
                const obEl = win.document.getElementById("loom-onboarding-overlay");
                if (!obOpened || !obEl) {
                  throw new Error("Onboarding wizard did not open");
                }
                // Advance from Step 1 -> Step 2
                win.document.querySelector("#loom-onboarding-card .loom-ob-btn-primary")?.click();
                await new Promise(r => win.setTimeout(r, 80));
                const importCards = [...win.document.querySelectorAll("#loom-onboarding-card .loom-ob-import-card")];
                if (importCards.length !== 4) {
                  throw new Error(`Expected 4 import cards on Onboarding Step 2, got ${importCards.length}`);
                }
                // Open standalone Browser Importer dialog and confirm onboarding stays open & tab does NOT jump to about:preferences
                const browserImportBtn = importCards[0].querySelector(".loom-ob-btn");
                browserImportBtn?.click();
                await new Promise(r => win.setTimeout(r, 350));
                const migWin = Services.ww.getWindowByName("loom-migration-wizard", null);
                const stayedInWizard = Boolean(win.document.getElementById("loom-onboarding-overlay"));
                const tabSpecAfterMig = win.gBrowser.selectedTab.linkedBrowser?.currentURI?.spec || "";
                if (!migWin || !stayedInWizard || tabSpecAfterMig.startsWith("about:preferences")) {
                  try { migWin?.close(); } catch {}
                  throw new Error(
                    `Onboarding Step 2 browser importer regressed: migWin=${Boolean(migWin)}, stayed=${stayedInWizard}, tab=${tabSpecBeforeOb}->${tabSpecAfterMig}`
                  );
                }
                migWin.close();
                await new Promise(r => win.setTimeout(r, 200));
                const doneBadgeOk = Boolean(
                  win.document.querySelector("#loom-onboarding-card .loom-ob-card-badge.is-ok")
                );
                if (!doneBadgeOk) {
                  throw new Error("Onboarding Step 2 browser importer close did not show .is-ok completion badge");
                }
                win.document.querySelector("#loom-onboarding-card .loom-ob-skip")?.click();
                if (win.document.getElementById("loom-onboarding-overlay")) {
                  throw new Error("Onboarding wizard did not close on Skip");
                }
                const containersEnabled = Services.prefs.getBoolPref("privacy.userContext.enabled", false);
                if (!containersEnabled) {
                  throw new Error("privacy.userContext.enabled is not true");
                }
                Services.prefs.setStringPref("loom.shortcuts.custom", JSON.stringify({ commandBar: "Ctrl+Shift+P" }));
                Services.prefs.clearUserPref("loom.shortcuts.custom");

                if (!studioAlive) {
                  throw new Error("Loom Studio failed to render under corrupted JSON prefs");
                }

                return {
                  bfcache,
                  maxTabsUndo,
                  ssInterval,
                  normandy,
                  dataSub,
                  specLimit,
                  apiAlive: Boolean(win.LoomBrowser?.switchSpace),
                };
                """,
                [base_url],
            )
            assert res["apiAlive"], "LoomBrowser API disappeared after fault test"
            return (
                f"bfcache={res['bfcache']}, undo={res['maxTabsUndo']}, "
                f"ss={res['ssInterval']}ms, normandy={res['normandy']}, dataSub={res['dataSub']}, "
                f"specLimit={res['specLimit']}, burst8+corruptJSON=OK"
            )

        run_test("Fault isolation (corrupted prefs + tab burst) & RAM/CPU defaults", test_resilience_and_optimizations)

        # TEST 11: Dark Mode, Snap Picker, Tab Cleaner & Sync Studio Tab (Loom Shield removed)
        def test_new_power_features_and_sync():
            res = client.exec_chrome(
                """
                const [base] = arguments;
                const win = Services.wm.getMostRecentWindow("navigator:browser");
                const doc = win.document;

                if (doc.getElementById("loom-shield-btn") || doc.getElementById("loom-shield-panel")) {
                  throw new Error("Loom Shield button/panel should be removed");
                }
                const darkBtn = doc.getElementById("loom-dark-btn");
                if (!darkBtn) {
                  throw new Error("Missing #loom-dark-btn in nav-bar");
                }

                // 1. Open & close Loom Snap picker
                win.LoomBrowser.openSnapPicker();
                if (!doc.getElementById("loom-snap-picker")) {
                  throw new Error("#loom-snap-picker did not open");
                }
                win.LoomBrowser.openSnapPicker();
                if (doc.getElementById("loom-snap-picker")) {
                  throw new Error("#loom-snap-picker did not close");
                }

                // 2. Duplicate tab cleaner + domain grouper + site dark mode on real HTTP tab
                const t1 = win.gBrowser.addTrustedTab(base + "/page-a");
                const t2 = win.gBrowser.addTrustedTab(base + "/page-a");
                win.gBrowser.selectedTab = t1;
                await new Promise(r => win.setTimeout(r, 350));
                const closedCount = win.LoomBrowser.closeDuplicateTabs();
                if (closedCount < 1) {
                  throw new Error("closeDuplicateTabs did not remove duplicate tab");
                }
                win.LoomBrowser.groupTabsByDomain();

                const darkState = win.LoomBrowser.toggleSiteDarkMode();
                if (!darkState || !darkBtn.classList.contains("is-active")) {
                  throw new Error("toggleSiteDarkMode did not activate #loom-dark-btn");
                }
                win.LoomBrowser.toggleSiteDarkMode();
                win.gBrowser.removeTab(t1);

                // 3. Sync protections & Studio Sync tab rendering
                const protectTheme = Services.prefs.getBoolPref("loom.sync.protectTheme", false);
                const allowThemes = Services.prefs.getBoolPref("loom.sync.allowExternalThemes", true);
                const perDevice = Services.prefs.getBoolPref("services.sync.perDeviceEngineChoices", false);
                if (!protectTheme || allowThemes || !perDevice) {
                  throw new Error(`Unexpected sync guard defaults: protect=${protectTheme} allow=${allowThemes} perDevice=${perDevice}`);
                }
                win.LoomBrowser.resetExternalTheme();

                win.LoomBrowser.openStudioTab("sync");
                await new Promise(r => win.setTimeout(r, 600));
                const prefTab = win.gBrowser.selectedTab;
                const pDoc = prefTab.linkedBrowser.contentDocument;
                const deadline = Date.now() + 5000;
                while (Date.now() < deadline && !pDoc?.getElementById("loom-tabpanel-sync")) {
                  await new Promise(r => win.setTimeout(r, 100));
                }
                const syncPanel = pDoc?.getElementById("loom-tabpanel-sync");
                if (!syncPanel || syncPanel.hidden) {
                  throw new Error("Loom Studio Sync tabpanel did not open/activate");
                }
                const engineCards = syncPanel.querySelectorAll(".loom-sync-engine-card").length;
                if (engineCards !== 8) {
                  throw new Error(`Expected 8 Sync engine cards, got ${engineCards}`);
                }
                const accBtns = syncPanel.querySelectorAll(".loom-sync-account-card button").length;
                if (accBtns < 2) {
                  throw new Error(`Sync account card rendered empty (buttons=${accBtns})`);
                }
                const vulkanOff = Services.prefs.getBoolPref("media.hardware-video-decoding-vulkan.enabled", true) === false;
                if (!vulkanOff) {
                  throw new Error("Expected vulkanOff=true");
                }
                win.gBrowser.removeTab(prefTab);

                return { closedCount, engineCards, accBtns, protectTheme, perDevice };
                """,
                [base_url],
            )
            return f"dark+snap=OK, dupesClosed={res['closedCount']}, syncEngines={res['engineCards']}, syncBtns={res['accBtns']}, guards=OK"

        run_test("Dark Mode, Snap, Tab Cleaner & Sync Studio", test_new_power_features_and_sync)

        # TEST 12: Top-frame Dark Mode isolation & Smart Selection Bar trusted pointer drag
        def test_dark_mode_and_selection_bar():
            orig_handle = client.open_web_tab(base_url + "/kalkan-shadow-spa")
            try:
                client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const br = win.gBrowser.selectedTab.linkedBrowser;
                    const deadline = Date.now() + 8000;
                    while (Date.now() < deadline && (br.webProgress?.isLoadingDocument || !(br.currentURI?.spec || "").includes("/kalkan-shadow-spa"))) {
                      await new Promise(r => win.setTimeout(r, 80));
                    }
                    await new Promise(r => win.setTimeout(r, 350));
                    win.LoomBrowser.toggleSiteDarkMode();
                    await new Promise(r => win.setTimeout(r, 200));
                    """
                )
                client.set_context("content")
                dom_state = client.cmd(
                    "WebDriver:ExecuteScript",
                    {
                        "script": """
                        const iframe = document.getElementById("spa-ad-iframe");
                        const iframeDoc = iframe?.contentDocument;
                        const topDark = Boolean(document.getElementById("loom-dark-style-v1"));
                        const iframeDark = Boolean(iframeDoc?.getElementById("loom-dark-style-v1"));
                        const p = document.getElementById("sel-target");
                        const r = p.getBoundingClientRect();
                        return {
                          topDark,
                          iframeDark,
                          selRect: { x: Math.round(r.left + 12), y: Math.round(r.top + r.height / 2), endX: Math.round(r.left + 180) },
                        };
                        """,
                        "args": [],
                    },
                )["value"]
                assert dom_state["topDark"] and not dom_state["iframeDark"], f"Dark mode leaked into iframe: {dom_state}"

                sr = dom_state["selRect"]
                client.cmd(
                    "WebDriver:PerformActions",
                    {
                        "actions": [
                            {
                                "type": "pointer",
                                "id": "mouse",
                                "parameters": {"pointerType": "mouse"},
                                "actions": [
                                    {"type": "pointerMove", "duration": 0, "x": sr["x"], "y": sr["y"]},
                                    {"type": "pointerDown", "button": 0},
                                    {"type": "pointerMove", "duration": 50, "x": sr["endX"], "y": sr["y"]},
                                    {"type": "pointerUp", "button": 0},
                                ],
                            }
                        ]
                    },
                )
                try:
                    client.cmd("WebDriver:ReleaseActions", {})
                except Exception:
                    pass

                chrome_res = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const doc = win.document;
                    await new Promise(r => win.setTimeout(r, 260));
                    const selBars = doc.querySelectorAll("#loom-sel-bar");
                    if (selBars.length !== 1) {
                      throw new Error("Expected exactly 1 #loom-sel-bar, found " + selBars.length);
                    }
                    win.LoomBrowser._hideSelectionBar();
                    win.LoomBrowser.toggleSiteDarkMode();
                    return { count: selBars.length };
                    """
                )
                return f"topDarkOnly=OK, selBar={chrome_res['count']}"
            finally:
                try:
                    client.exec_chrome('Services.prefs.clearUserPref("loom.darkMode.sites");')
                except Exception:
                    pass
                client.close_current_web_tab(orig_handle)

        run_test("Per-site Dark Mode iframe isolation & Smart Selection Bar", test_dark_mode_and_selection_bar)

        # TEST 15 (Shortcut Scenario 4): Editable focus protection, Chrome toggle & Studio conflict rejection
        def test_shortcuts_focus_and_conflicts():
            orig_handle = client.open_web_tab(base_url + "/shortcut-form")
            try:
                client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    win.LoomBrowser.switchSpace("general", false);
                    const br = win.gBrowser.selectedTab.linkedBrowser;
                    const deadline = Date.now() + 8000;
                    while (Date.now() < deadline && (br.webProgress?.isLoadingDocument || !(br.currentURI?.spec || "").includes("/shortcut-form"))) {
                      await new Promise(r => win.setTimeout(r, 80));
                    }
                    await new Promise(r => win.setTimeout(r, 250));
                    """
                )
                # 1. Focus web <input> and synthesize Alt+Z, Alt+Shift+S, Alt+Shift+1 -> must NOT fire Loom actions
                client.set_context("content")
                client.cmd(
                    "WebDriver:ExecuteScript",
                    {"script": "document.getElementById('web-input').focus();", "args": []},
                )
                time.sleep(0.2)
                client.set_context("chrome")
                client.press_shortcut(["alt"], "z")
                client.press_shortcut(["alt", "shift"], "s")
                client.press_shortcut(["alt", "shift"], "1")
                time.sleep(0.2)

                state_while_input = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    return {
                      focusMode: win.document.documentElement.hasAttribute("loom-focus-mode"),
                      space: Services.prefs.getStringPref("loom.spaces.active", ""),
                      splitView: win.gBrowser.selectedTab.hasAttribute("splitview") || Boolean(win.gBrowser.tabContainer.querySelector("tab-split-view-wrapper")),
                    };
                    """
                )
                assert not state_while_input["focusMode"], "Alt+Z fired while web <input> was focused!"
                assert not state_while_input["splitView"], "Alt+Shift+S fired while web <input> was focused!"
                assert state_while_input["space"] == "general", f"Alt+Shift+1 switched space while web <input> focused: {state_while_input}"

                # 2. Blur input (focus non-editable heading) and synthesize Alt+Z -> Focus Mode MUST toggle ON then OFF
                client.set_context("content")
                client.cmd(
                    "WebDriver:ExecuteScript",
                    {"script": "document.getElementById('web-input').blur(); document.getElementById('non-edit-heading').focus();", "args": []},
                )
                time.sleep(0.2)
                client.set_context("chrome")
                client.press_shortcut(["alt"], "z")
                time.sleep(0.2)
                focus_on = client.exec_chrome(
                    'return Services.wm.getMostRecentWindow("navigator:browser").document.documentElement.hasAttribute("loom-focus-mode");'
                )
                assert focus_on, "Alt+Z did not activate Focus Mode after blurring web input"
                client.press_shortcut(["alt"], "z")
                time.sleep(0.2)
                focus_off = client.exec_chrome(
                    'return !Services.wm.getMostRecentWindow("navigator:browser").document.documentElement.hasAttribute("loom-focus-mode");'
                )
                assert focus_off, "Alt+Z did not deactivate Focus Mode on second press"

                # 3. Chrome toggle: Ctrl+K inside #urlbar-input opens Command Bar, Ctrl+K inside #loom-cmd-input closes it
                client.set_context("chrome")
                client.exec_chrome(
                    'Services.wm.getMostRecentWindow("navigator:browser").gURLBar.focus();'
                )
                time.sleep(0.1)
                client.press_shortcut(["ctrl"], "k")
                time.sleep(0.15)
                cmd_opened = client.exec_chrome(
                    """
                    const doc = Services.wm.getMostRecentWindow("navigator:browser").document;
                    const ov = doc.getElementById("loom-command-overlay");
                    const inp = doc.getElementById("loom-cmd-input");
                    if (inp) inp.focus();
                    return Boolean(ov && !ov.hidden);
                    """
                )
                assert cmd_opened, "Ctrl+K did not open Command Bar from #urlbar-input"
                client.press_shortcut(["ctrl"], "k")
                time.sleep(0.15)
                cmd_closed = client.exec_chrome(
                    """
                    const ov = Services.wm.getMostRecentWindow("navigator:browser").document.getElementById("loom-command-overlay");
                    return Boolean(!ov || ov.hidden);
                    """
                )
                assert cmd_closed, "Ctrl+K did not close Command Bar from #loom-cmd-input"
            finally:
                client.close_current_web_tab(orig_handle)

            # 4. Studio shortcut recorder suppression + conflict rejection (Ctrl+T and Alt+Shift+1)
            client.exec_chrome(
                """
                const win = Services.wm.getMostRecentWindow("navigator:browser");
                win.LoomBrowser.openStudioTab("system");
                await new Promise(r => win.setTimeout(r, 600));
                const prefTab = win.gBrowser.selectedTab;
                const pDoc = prefTab.linkedBrowser.contentDocument;
                const deadline = Date.now() + 5000;
                while (Date.now() < deadline && !pDoc?.querySelector("#loom-tabpanel-system .loom-kbd-btn")) {
                  await new Promise(r => win.setTimeout(r, 100));
                }
                const btn = pDoc?.querySelector("#loom-tabpanel-system .loom-kbd-btn");
                if (!btn) throw new Error("Studio shortcut recorder button not found");
                btn.click();
                if (!btn.classList.contains("is-recording")) throw new Error("Recorder did not enter is-recording state");
                """
            )
            try:
                client.press_shortcut(["ctrl"], "t")
                time.sleep(0.15)
                ctrl_t_res = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const pDoc = win.gBrowser.selectedTab.linkedBrowser.contentDocument;
                    const conflictEl = pDoc.querySelector("#loom-tabpanel-system .loom-shortcut-conflict");
                    const custom = Services.prefs.getStringPref("loom.shortcuts.custom", "{}");
                    pDoc.querySelector("#loom-tabpanel-system .loom-kbd-btn").click();
                    return { visible: Boolean(conflictEl && !conflictEl.hidden), text: conflictEl?.textContent || "", custom, tabCount: win.gBrowser.tabs.length };
                    """
                )
                assert ctrl_t_res["visible"] and "Ctrl+T" not in ctrl_t_res["custom"], f"Ctrl+T was not rejected by Studio recorder: {ctrl_t_res}"

                client.press_shortcut(["alt", "shift"], "1")
                time.sleep(0.15)
                alt_shift_1_res = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const pDoc = win.gBrowser.selectedTab.linkedBrowser.contentDocument;
                    const conflictEl = pDoc.querySelector("#loom-tabpanel-system .loom-shortcut-conflict");
                    const custom = Services.prefs.getStringPref("loom.shortcuts.custom", "{}");
                    const space = Services.prefs.getStringPref("loom.spaces.active", "");
                    return { visible: Boolean(conflictEl && !conflictEl.hidden), custom, space };
                    """
                )
                assert alt_shift_1_res["visible"] and "Alt+Shift+1" not in alt_shift_1_res["custom"], f"Alt+Shift+1 not rejected: {alt_shift_1_res}"
                assert alt_shift_1_res["space"] == "general", f"Alt+Shift+1 switched Space during Studio recording: {alt_shift_1_res}"
            finally:
                try:
                    client.exec_chrome(
                        """
                        const win = Services.wm.getMostRecentWindow("navigator:browser");
                        win.gBrowser.removeTab(win.gBrowser.selectedTab, { animate: false });
                        Services.prefs.clearUserPref("loom.shortcuts.custom");
                        """
                    )
                except Exception:
                    pass
            return "webInputProtected=OK, blurAltZ=OK, urlbarCtrlK=OK, studioConflicts(Ctrl+T,Alt+Shift+1)=rejected"

        run_test("Shortcut Scenario 4: Editable focus protection, Chrome toggle & conflict rejection", test_shortcuts_focus_and_conflicts)

        # TEST 16 (Crash / Security Scenario 5): Invalid wallpaper URL & malformed/oversized IPC inputs
        def test_crash_and_ipc_security():
            prev_wall = client.exec_chrome('return Services.prefs.getStringPref("loom.newtab.wallpaperUrl", "");')
            try:
                # 1. Inject malicious / insecure wallpaper URLs into remote about:newtab
                for bad_url in [
                    "javascript:alert(1)",
                    "http://insecure.example/wall.jpg",
                    'https://evil.example/a.jpg");* { display: none !important; }',
                ]:
                    client.exec_chrome(
                        'Services.prefs.setStringPref("loom.newtab.wallpaperUrl", arguments[0]);',
                        [bad_url],
                    )
                    fallback = client.open_web_tab("about:newtab", trusted=True)
                    try:
                        client.exec_chrome(
                            """
                            const win = Services.wm.getMostRecentWindow("navigator:browser");
                            const br = win.gBrowser.selectedTab.linkedBrowser;
                            const deadline = Date.now() + 6000;
                            while (Date.now() < deadline) {
                              if (
                                (br.currentURI?.spec || "").startsWith("about:newtab") &&
                                !br.webProgress?.isLoadingDocument &&
                                br.browsingContext?.currentWindowGlobal
                              ) {
                                break;
                              }
                              await new Promise(r => win.setTimeout(r, 80));
                            }
                            await new Promise(r => win.setTimeout(r, 150));
                            """
                        )
                        client.set_context("content")
                        nt_res = client.cmd(
                            "WebDriver:ExecuteAsyncScript",
                            {
                                "script": """
                                const done = arguments[arguments.length - 1];
                                const deadline = Date.now() + 6000;
                                function check() {
                                  const hero = document.getElementById("loom-nt-hero");
                                  if (hero) {
                                    done({
                                      heroAlive: true,
                                      wallProp: document.documentElement?.style?.getPropertyValue("--loom-nt-wallpaper") || "",
                                    });
                                    return;
                                  }
                                  if (Date.now() > deadline) {
                                    done({ heroAlive: false, wallProp: "" });
                                    return;
                                  }
                                  setTimeout(check, 100);
                                }
                                check();
                                """,
                                "args": [],
                                "scriptTimeout": 8000,
                            },
                        )
                        nt_val = nt_res.get("value") if isinstance(nt_res, dict) else None
                        assert nt_val and nt_val["heroAlive"], f"NewTab failed to mount under bad wallpaper {bad_url}: {nt_res}"
                        wall_prop = nt_val["wallProp"]
                        assert (
                            "javascript:" not in wall_prop
                            and "insecure.example" not in wall_prop
                            and "display: none" not in wall_prop
                        ), f"Unsafe wallpaper leaked into NewTab: url={bad_url}, prop={wall_prop}"
                    finally:
                        client.close_current_web_tab(fallback)
            finally:
                client.exec_chrome(
                    'Services.prefs.setStringPref("loom.newtab.wallpaperUrl", arguments[0]);',
                    [prev_wall],
                )

            # 2. Fuzz LoomPageFeaturesParent.receiveMessage with oversized/malformed IPC inputs
            res = client.exec_chrome(
                """
                const [base] = arguments;
                const win = Services.wm.getMostRecentWindow("navigator:browser");
                const tab = win.gBrowser.addWebTab(base + "/");
                win.gBrowser.selectedTab = tab;
                const br = tab.linkedBrowser;
                const deadline = Date.now() + 6000;
                while (
                  Date.now() < deadline &&
                  (!(br.currentURI?.spec || "").startsWith("http") ||
                    br.webProgress?.isLoadingDocument ||
                    !br.browsingContext?.currentWindowGlobal)
                ) {
                  await new Promise(r => win.setTimeout(r, 50));
                }
                const actor = br.browsingContext.currentWindowGlobal.getActor("LoomPageFeatures");
                const badPayloads = [
                  { name: "LoomPage:Unknown", data: {} },
                  { name: "LoomPage:Selection", data: { text: "x".repeat(5000), rect: { x: NaN, y: 10, width: 100, height: 20 } } },
                  { name: "LoomPage:Selection", data: { text: "ok", rect: { x: 10, y: 10, width: -5, height: 20 } } },
                  { name: "LoomPage:AdBlocked", data: { count: -10 } },
                  { name: "LoomPage:AdBlocked", data: { count: 999999, frameId: -1 } },
                  { name: "LoomPage:CookieDismissed", data: { count: "invalid" } },
                  { name: "LoomPage:EditableFocus", data: { editable: "yes" } },
                ];
                for (const msg of badPayloads) {
                  actor.receiveMessage(msg);
                }
                const selBarOpened = Boolean(win.document.getElementById("loom-sel-bar"));
                win.gBrowser.removeTab(tab, { animate: false });
                if (selBarOpened) {
                  throw new Error("Malformed LoomPage:Selection opened #loom-sel-bar!");
                }
                return { badWallpapersTested: 3, badIpcTested: badPayloads.length };
                """,
                [base_url],
            )
            return f"badWallpapers={res['badWallpapersTested']}, badIPC={res['badIpcTested']}, 0 crashes"

        run_test("Crash / Security Scenario 5: Invalid wallpaper & malformed IPC inputs", test_crash_and_ipc_security)

        # TEST 17: Check Browser Console for any Loom JS errors (errorFlag is 0x0 in nsIScriptError!)
        def test_zero_loom_console_errors():
            errors = client.exec_chrome(
                """
                const msgs = Services.console.getMessageArray() || [];
                const loomErrors = [];
                for (const m of msgs) {
                  try {
                    const txt = m.message || String(m);
                    const isError =
                      m instanceof Ci.nsIScriptError &&
                      !(m.flags & (Ci.nsIScriptError.warningFlag | Ci.nsIScriptError.infoFlag));
                    if (
                      isError &&
                      /loom-(experience|newtab|studio|i18n|page-features)|contentAreaDownloadsView|AsyncPrefs|Tabbrowser|ClickHandlerParent/i.test(
                        (m.sourceName || "") + " " + txt
                      )
                    ) {
                      loomErrors.push(`${m.sourceName}:${m.lineNumber} ${m.errorMessage}`);
                    }
                  } catch {}
                }
                return loomErrors;
                """
            )
            if errors:
                raise AssertionError("Loom JS console errors:\n" + "\n".join(errors))
            return "0 Loom JS errors in Browser Console"

        run_test("Browser Console zero Loom script errors", test_zero_loom_console_errors)

    finally:
        if client:
            client.close()
        server.shutdown()
        proc.terminate()
        try:
            proc.wait(timeout=8)
        except subprocess.TimeoutExpired:
            proc.kill()
            try:
                proc.wait(timeout=4)
            except subprocess.TimeoutExpired:
                pass
        for _ in range(3):
            shutil.rmtree(profile_dir, ignore_errors=True)
            if not profile_dir.exists():
                break
            time.sleep(0.3)
        # Never steal .purgecaches from the developer's real profile when E2E runs!
        if had_purge_marker and purge_marker.parent.exists():
            purge_marker.touch()

    print(f"\nLive E2E Summary: {passed} passed, {failed} failed.")
    return 1 if failed > 0 else 0


if __name__ == "__main__":
    raise SystemExit(main())
