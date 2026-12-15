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

import base64
import http.server
import json
import os
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BIN_DIR = ROOT / "obj-loom" / "dist" / "bin"


def _make_solid_png_b64(r: int, g: int, b: int, size: int = 8) -> str:
    def chunk(ctype: bytes, data: bytes) -> bytes:
        c = ctype + data
        return struct.pack(">I", len(data)) + c + struct.pack(">I", zlib.crc32(c) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    row = b"\x00" + bytes([r, g, b, 255]) * size
    idat = zlib.compress(row * size)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")
    return base64.b64encode(png).decode("ascii")


_RED_PNG_B64 = _make_solid_png_b64(230, 30, 30)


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
        elif self.path == "/snap-test":
            body = (
                b"<!doctype html><html><head><title>Loom Snap Test Page</title><style>"
                b"*{box-sizing:border-box;margin:0;padding:0;}"
                b"body{background:rgb(16,185,129);font-family:sans-serif;}"
                b"#snap-fixed-header{position:fixed;top:0;left:0;right:0;height:56px;z-index:9999;"
                b"background:rgb(220,38,38);color:#fff;display:flex;align-items:center;padding:0 20px;}"
                b".snap-sec-top{height:1000px;background:rgb(16,185,129);padding:76px 24px 24px;}"
                b".snap-sec-mid{height:1000px;background:rgb(59,130,246);padding:32px 24px;}"
                b".snap-sec-bot{height:1000px;background:rgb(245,158,11);padding:32px 24px;}"
                b"#snap-focus-anchor{display:inline-block;padding:8px 14px;background:rgb(15,23,42);color:#fff;}"
                b"#snap-blur-target{width:360px;height:140px;margin-top:14px;"
                b"background:repeating-linear-gradient(45deg,rgb(255,255,255) 0 10px,rgb(15,23,42) 10px 20px);}"
                b"</style></head><body>"
                b'<header id="snap-fixed-header">FIXED HEADER</header>'
                b'<section class="snap-sec-top"><h1 id="snap-focus-anchor" tabindex="0">Top Section</h1><div id="snap-blur-target"></div></section>'
                b'<section class="snap-sec-mid"><h2>Middle Section</h2></section>'
                b'<section class="snap-sec-bot"><h2>Bottom Section</h2></section>'
                b"</body></html>"
            )
        elif self.path == "/ambient-red":
            body = (
                f'<!doctype html><html><head><title>YouTube Sim</title>'
                f'<link rel="icon" type="image/png" href="data:image/png;base64,{_RED_PNG_B64}">'
                f'</head><body><h1>Red Ambient Test</h1></body></html>'
            ).encode("utf-8")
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

    def pointer_actions(self, actions: list[dict], release: bool = False):
        self.cmd(
            "WebDriver:PerformActions",
            {
                "actions": [
                    {
                        "type": "pointer",
                        "id": "mouse",
                        "parameters": {"pointerType": "mouse"},
                        "actions": actions,
                    }
                ]
            },
        )
        if release:
            try:
                self.cmd("WebDriver:ReleaseActions", {})
            except Exception:
                pass

    def drag_pointer(self, x1: int, y1: int, x2: int, y2: int, steps: int = 4):
        actions = [
            {"type": "pointerMove", "duration": 0, "x": int(x1), "y": int(y1)},
            {"type": "pointerDown", "button": 0},
        ]
        for i in range(1, steps + 1):
            nx = int(round(x1 + (x2 - x1) * (i / steps)))
            ny = int(round(y1 + (y2 - y1) * (i / steps)))
            actions.append({"type": "pointerMove", "duration": 20, "x": nx, "y": ny})
        actions.append({"type": "pointerUp", "button": 0})
        self.pointer_actions(actions, release=True)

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
            assert 'pref("browser.tabs.unloadOnLowMemory", true);' in staged_prefs.splitlines()[-220:], (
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

        # TEST 17: Loom Snap Picker shortcut (Ctrl+Shift+S), Escape, focus & console hygiene
        def test_snap_picker_shortcut_and_focus():
            orig_handle = client.open_web_tab(base_url + "/snap-test")
            try:
                client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const br = win.gBrowser.selectedTab.linkedBrowser;
                    const deadline = Date.now() + 8000;
                    while (Date.now() < deadline && (br.webProgress?.isLoadingDocument || !(br.currentURI?.spec || "").includes("/snap-test"))) {
                      await new Promise(r => win.setTimeout(r, 60));
                    }
                    win.gBrowser.selectedBrowser.focus();
                    await new Promise(r => win.setTimeout(r, 150));
                    """
                )
                client.set_context("chrome")
                client.press_shortcut(["ctrl", "shift"], "s")
                opened = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const doc = win.document;
                    const deadline = Date.now() + 2500;
                    while (Date.now() < deadline && !doc.getElementById("loom-snap-picker")) {
                      await new Promise(r => win.setTimeout(r, 40));
                    }
                    const picker = doc.getElementById("loom-snap-picker");
                    if (!picker) throw new Error("Ctrl+Shift+S did not open #loom-snap-picker");
                    const btns = picker.querySelectorAll(".loom-snap-pick-btn");
                    return {
                      btnCount: btns.length,
                      tabIndex: picker.tabIndex,
                      focusInside: picker.contains(doc.activeElement),
                    };
                    """
                )
                assert opened["btnCount"] == 4, f"Expected 4 picker buttons, got {opened}"
                assert opened["tabIndex"] == -1, f"Expected picker tabIndex=-1, got {opened}"
                assert opened["focusInside"], f"Focus did not move into #loom-snap-picker: {opened}"

                client.press_shortcut([], "\uE00C")
                closed_esc = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const doc = win.document;
                    const deadline = Date.now() + 1500;
                    while (Date.now() < deadline && doc.getElementById("loom-snap-picker")) {
                      await new Promise(r => win.setTimeout(r, 40));
                    }
                    return !doc.getElementById("loom-snap-picker");
                    """
                )
                assert closed_esc, "Escape did not close #loom-snap-picker"

                # Re-open and close via Cancel button
                client.press_shortcut(["ctrl", "shift"], "s")
                closed_cancel = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const doc = win.document;
                    const deadline = Date.now() + 2000;
                    while (Date.now() < deadline && !doc.getElementById("loom-snap-picker")) {
                      await new Promise(r => win.setTimeout(r, 40));
                    }
                    const cancelBtn = doc.querySelector("#loom-snap-picker .loom-snap-pick-btn.is-cancel");
                    if (!cancelBtn) throw new Error("Missing picker cancel button");
                    cancelBtn.click();
                    return !doc.getElementById("loom-snap-picker");
                    """
                )
                assert closed_cancel, "Picker Cancel button did not close #loom-snap-picker"
                return f"Ctrl+Shift+S=OK, btns={opened['btnCount']}, focusInside=OK, Esc+Cancel=OK"
            finally:
                try:
                    client.exec_chrome(
                        """
                        const doc = Services.wm.getMostRecentWindow("navigator:browser").document;
                        doc.querySelector("#loom-snap-editor .loom-snap-btn.is-icon")?.click();
                        doc.querySelector("#loom-snap-picker .loom-snap-pick-btn.is-cancel")?.click();
                        """
                    )
                    if client.exec_chrome(
                        """
                        const doc = Services.wm.getMostRecentWindow("navigator:browser").document;
                        return Boolean(doc.getElementById("loom-snap-picker") || doc.getElementById("loom-snap-region-overlay") || doc.getElementById("loom-snap-editor"));
                        """
                    ):
                        client.set_context("chrome")
                        client.press_shortcut([], "\uE00C")
                except Exception:
                    pass
                client.close_current_web_tab(orig_handle)

        run_test("Loom Snap Picker Ctrl+Shift+S open, focus & Escape close", test_snap_picker_shortcut_and_focus)

        # TEST 18: Loom Snap Region Overlay real pointer drag, clamping & zoomed capture
        def test_snap_region_overlay_drag_and_zoom():
            orig_handle = client.open_web_tab(base_url + "/snap-test")
            try:
                client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const br = win.gBrowser.selectedTab.linkedBrowser;
                    const deadline = Date.now() + 8000;
                    while (Date.now() < deadline && (br.webProgress?.isLoadingDocument || !(br.currentURI?.spec || "").includes("/snap-test"))) {
                      await new Promise(r => win.setTimeout(r, 60));
                    }
                    win.LoomBrowser.openSnapPicker();
                    const pickBtn = win.document.querySelector("#loom-snap-picker .loom-snap-pick-btn");
                    if (!pickBtn) throw new Error("Missing Region picker button");
                    pickBtn.click();
                    """
                )
                ov_info = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const ov = win.document.getElementById("loom-snap-region-overlay");
                    if (!ov) throw new Error("#loom-snap-region-overlay did not mount");
                    const r = ov.getBoundingClientRect();
                    const cs = win.getComputedStyle(ov);
                    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height, overflow: cs.overflow };
                    """
                )
                assert ov_info["width"] > 100 and ov_info["height"] > 100, f"Invalid overlay bounds: {ov_info}"
                assert ov_info["overflow"] == "hidden", f"Overlay overflow must be hidden: {ov_info}"

                x1 = int(round(ov_info["left"] + 60))
                y1 = int(round(ov_info["top"] + 80))
                x2 = int(round(ov_info["left"] + 280))
                y2 = int(round(ov_info["top"] + 220))

                client.set_context("chrome")
                client.pointer_actions(
                    [
                        {"type": "pointerMove", "duration": 0, "x": x1, "y": y1},
                        {"type": "pointerDown", "button": 0},
                        {"type": "pointerMove", "duration": 30, "x": x2, "y": y2},
                    ],
                    release=False,
                )
                mid_state = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const ov = win.document.getElementById("loom-snap-region-overlay");
                    const box = ov.querySelector(".loom-snap-sel-box");
                    const dim = ov.querySelector(".loom-snap-sel-dim");
                    const br = box.getBoundingClientRect();
                    const dr = dim.getBoundingClientRect();
                    return {
                      isDragging: ov.classList.contains("is-dragging"),
                      boxHidden: box.hidden,
                      dimHidden: dim.hidden,
                      boxW: Math.round(br.width),
                      boxH: Math.round(br.height),
                      dimText: dim.textContent,
                      dimRight: dr.right,
                      dimTop: dr.top,
                    };
                    """
                )
                assert mid_state["isDragging"], f"Missing .is-dragging during region drag: {mid_state}"
                assert not mid_state["boxHidden"] and mid_state["boxW"] >= 180 and mid_state["boxH"] >= 100, f"Selection box invalid: {mid_state}"
                assert not mid_state["dimHidden"] and "px" in mid_state["dimText"], f"Dimension badge invalid: {mid_state}"

                # Drag near right/top edge to verify .loom-snap-sel-dim stays clamped inside overlay
                edge_x = int(round(ov_info["right"] - 6))
                edge_y = int(round(ov_info["top"] + 12))
                client.pointer_actions(
                    [{"type": "pointerMove", "duration": 20, "x": edge_x, "y": edge_y}],
                    release=False,
                )
                edge_state = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const ov = win.document.getElementById("loom-snap-region-overlay");
                    const dim = ov.querySelector(".loom-snap-sel-dim");
                    const or = ov.getBoundingClientRect();
                    const dr = dim.getBoundingClientRect();
                    return {
                      dimLeft: dr.left,
                      dimRight: dr.right,
                      dimTop: dr.top,
                      ovLeft: or.left,
                      ovRight: or.right,
                      ovTop: or.top,
                    };
                    """
                )
                assert edge_state["dimRight"] <= edge_state["ovRight"] + 1, f"Dimension badge overflowed right edge: {edge_state}"
                assert edge_state["dimTop"] >= edge_state["ovTop"] - 1, f"Dimension badge clipped top edge: {edge_state}"

                # Move back to final target and release to capture region
                client.pointer_actions(
                    [
                        {"type": "pointerMove", "duration": 20, "x": x2, "y": y2},
                        {"type": "pointerUp", "button": 0},
                    ],
                    release=True,
                )
                editor_res = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const doc = win.document;
                    const deadline = Date.now() + 5000;
                    while (Date.now() < deadline && !doc.getElementById("loom-snap-editor")) {
                      await new Promise(r => win.setTimeout(r, 50));
                    }
                    const ed = doc.getElementById("loom-snap-editor");
                    const canvas = ed?.querySelector(".loom-snap-canvas");
                    if (!ed || !canvas) throw new Error("Region capture did not open #loom-snap-editor");
                    const overlayLeft = Boolean(doc.getElementById("loom-snap-region-overlay"));
                    const info = { w: canvas.width, h: canvas.height, isTall: canvas.classList.contains("is-tall"), overlayLeft };
                    const closeBtn = ed.querySelector(".loom-snap-btn.is-icon");
                    if (!closeBtn) throw new Error("Missing editor close button");
                    closeBtn.click();
                    if (doc.getElementById("loom-snap-editor")) throw new Error("Editor close button did not close #loom-snap-editor");
                    return info;
                    """
                )
                assert not editor_res["overlayLeft"], "Region overlay remained mounted after capture"
                assert editor_res["w"] > 100 and editor_res["h"] > 80 and not editor_res["isTall"], f"Unexpected region canvas: {editor_res}"

                # Zoomed page (150%) region capture sanity
                client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    win.gBrowser.selectedBrowser.fullZoom = 1.5;
                    win.LoomBrowser.captureSnap("region");
                    """
                )
                client.set_context("chrome")
                client.drag_pointer(x1, y1, x1 + 200, y1 + 120)
                zoom_res = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const doc = win.document;
                    const deadline = Date.now() + 5000;
                    while (Date.now() < deadline && !doc.getElementById("loom-snap-editor")) {
                      await new Promise(r => win.setTimeout(r, 50));
                    }
                    const canvas = doc.querySelector("#loom-snap-editor .loom-snap-canvas");
                    if (!canvas) throw new Error("Zoomed region capture did not open editor");
                    const res = { w: canvas.width, h: canvas.height };
                    doc.querySelector("#loom-snap-editor .loom-snap-btn.is-icon")?.click();
                    return res;
                    """
                )
                ratio = zoom_res["w"] / max(1, zoom_res["h"])
                assert 1.3 <= ratio <= 2.1, f"Zoomed region aspect ratio skewed: {zoom_res}"
                return f"overlay={int(ov_info['width'])}x{int(ov_info['height'])}, regionCanvas={editor_res['w']}x{editor_res['h']}, zoom150={zoom_res['w']}x{zoom_res['h']}"
            finally:
                try:
                    client.exec_chrome(
                        """
                        const win = Services.wm.getMostRecentWindow("navigator:browser");
                        const doc = win.document;
                        try { win.gBrowser.selectedBrowser.fullZoom = 1; } catch {}
                        doc.querySelector("#loom-snap-editor .loom-snap-btn.is-icon")?.click();
                        doc.querySelector("#loom-snap-picker .loom-snap-pick-btn.is-cancel")?.click();
                        """
                    )
                    if client.exec_chrome(
                        """
                        const doc = Services.wm.getMostRecentWindow("navigator:browser").document;
                        return Boolean(doc.getElementById("loom-snap-picker") || doc.getElementById("loom-snap-region-overlay") || doc.getElementById("loom-snap-editor"));
                        """
                    ):
                        client.set_context("chrome")
                        client.press_shortcut([], "\uE00C")
                except Exception:
                    pass
                client.close_current_web_tab(orig_handle)

        run_test("Loom Snap Region Overlay pointer drag, clamping & zoomed capture", test_snap_region_overlay_drag_and_zoom)

        # TEST 19: Loom Snap Visible & Full-Page scrolled capture (fixed-header non-duplication + .is-tall)
        def test_snap_visible_and_full_page_capture():
            orig_handle = client.open_web_tab(base_url + "/snap-test")
            try:
                client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const br = win.gBrowser.selectedTab.linkedBrowser;
                    const deadline = Date.now() + 8000;
                    while (Date.now() < deadline && (br.webProgress?.isLoadingDocument || !(br.currentURI?.spec || "").includes("/snap-test"))) {
                      await new Promise(r => win.setTimeout(r, 60));
                    }
                    await new Promise(r => win.setTimeout(r, 150));
                    """
                )
                # 1. Visible capture
                vis_res = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const doc = win.document;
                    win.LoomBrowser.openSnapPicker();
                    const btns = doc.querySelectorAll("#loom-snap-picker .loom-snap-pick-btn");
                    btns[1].click();
                    const deadline = Date.now() + 5000;
                    while (Date.now() < deadline && !doc.getElementById("loom-snap-editor")) {
                      await new Promise(r => win.setTimeout(r, 50));
                    }
                    const canvas = doc.querySelector("#loom-snap-editor .loom-snap-canvas");
                    if (!canvas) throw new Error("Visible capture did not open editor");
                    const out = { w: canvas.width, h: canvas.height, isTall: canvas.classList.contains("is-tall") };
                    doc.querySelector("#loom-snap-editor .loom-snap-btn.is-icon")?.click();
                    return out;
                    """
                )
                assert vis_res["w"] > 200 and vis_res["h"] > 200 and not vis_res["isTall"], f"Unexpected visible canvas: {vis_res}"

                # 2. Scroll to mid-page and run Full-Page capture
                client.set_context("content")
                scroll_y = client.cmd(
                    "WebDriver:ExecuteScript",
                    {"script": "window.scrollTo(0, 1200); return window.scrollY;", "args": []},
                )["value"]
                assert scroll_y >= 1000, f"Failed to scroll /snap-test: scrollY={scroll_y}"

                full_res = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const doc = win.document;
                    win.LoomBrowser.openSnapPicker();
                    const btns = doc.querySelectorAll("#loom-snap-picker .loom-snap-pick-btn");
                    btns[2].click();
                    const deadline = Date.now() + 8000;
                    while (Date.now() < deadline && !doc.getElementById("loom-snap-editor")) {
                      await new Promise(r => win.setTimeout(r, 60));
                    }
                    const canvas = doc.querySelector("#loom-snap-editor .loom-snap-canvas");
                    if (!canvas) throw new Error("Full-page capture did not open editor");
                    const rect = canvas.getBoundingClientRect();
                    const ctx = canvas.getContext("2d");
                    const scale = canvas.height / 3000;
                    const sample = (px, py) => {
                      const d = ctx.getImageData(
                        Math.max(0, Math.min(canvas.width - 1, Math.floor(px))),
                        Math.max(0, Math.min(canvas.height - 1, Math.floor(py))),
                        1,
                        1
                      ).data;
                      return [d[0], d[1], d[2], d[3]];
                    };
                    const topPx = sample(200 * scale, 20 * scale);
                    const midPx = sample(200 * scale, 1220 * scale);
                    const botPx = sample(200 * scale, 2220 * scale);
                    const out = {
                      w: canvas.width,
                      h: canvas.height,
                      isTall: canvas.classList.contains("is-tall"),
                      rectW: Math.round(rect.width),
                      rectH: Math.round(rect.height),
                      topPx,
                      midPx,
                      botPx,
                    };
                    doc.querySelector("#loom-snap-editor .loom-snap-btn.is-icon")?.click();
                    return out;
                    """
                )
                assert full_res["isTall"], f"Full-page canvas missing .is-tall: {full_res}"
                assert full_res["h"] >= 2600, f"Full-page canvas height too small: {full_res}"
                assert full_res["rectW"] >= 300 and full_res["rectH"] >= 800, f"Full-page canvas crushed in stage: {full_res}"
                tr, tg, tb, _ = full_res["topPx"]
                mr, mg, mb, _ = full_res["midPx"]
                assert tr > 180 and tg < 80 and tb < 80, f"Fixed header missing at page top: {full_res['topPx']}"
                assert mb > 180 and mr < 100, f"Fixed header duplicated or wrong color at scrolled mid-page y=1220: {full_res['midPx']}"
                return f"visible={vis_res['w']}x{vis_res['h']}, full={full_res['w']}x{full_res['h']} (rendered {full_res['rectW']}x{full_res['rectH']}), fixedHeaderTopOnly=OK"
            finally:
                try:
                    client.exec_chrome(
                        """
                        const doc = Services.wm.getMostRecentWindow("navigator:browser").document;
                        doc.querySelector("#loom-snap-editor .loom-snap-btn.is-icon")?.click();
                        doc.querySelector("#loom-snap-picker .loom-snap-pick-btn.is-cancel")?.click();
                        """
                    )
                    if client.exec_chrome(
                        """
                        const doc = Services.wm.getMostRecentWindow("navigator:browser").document;
                        return Boolean(doc.getElementById("loom-snap-picker") || doc.getElementById("loom-snap-region-overlay") || doc.getElementById("loom-snap-editor"));
                        """
                    ):
                        client.set_context("chrome")
                        client.press_shortcut([], "\uE00C")
                except Exception:
                    pass
                client.close_current_web_tab(orig_handle)

        run_test("Loom Snap Visible & Full-Page scrolled capture (fixed header + .is-tall)", test_snap_visible_and_full_page_capture)

        # TEST 20: Loom Snap Editor tools, swatches, Undo/Redo/Clear, Copy & Save PNG
        def test_snap_editor_tools_undo_redo_copy_save():
            orig_handle = client.open_web_tab(base_url + "/snap-test")
            try:
                client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const br = win.gBrowser.selectedTab.linkedBrowser;
                    const deadline = Date.now() + 8000;
                    while (Date.now() < deadline && (br.webProgress?.isLoadingDocument || !(br.currentURI?.spec || "").includes("/snap-test"))) {
                      await new Promise(r => win.setTimeout(r, 60));
                    }
                    await win.LoomBrowser.captureSnap("visible");
                    const deadlineEd = Date.now() + 5000;
                    while (Date.now() < deadlineEd && !win.document.getElementById("loom-snap-editor")) {
                      await new Promise(r => win.setTimeout(r, 40));
                    }
                    """
                )

                init = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const doc = win.document;
                    const ed = doc.getElementById("loom-snap-editor");
                    if (!ed) throw new Error("#loom-snap-editor not open");
                    const swatches = [...ed.querySelectorAll(".loom-snap-swatch")];
                    const swStyles = swatches.map(s => {
                      const cs = win.getComputedStyle(s);
                      return { bg: cs.backgroundColor, pad: cs.paddingTop, box: cs.boxSizing };
                    });
                    const tools = [...ed.querySelectorAll(".loom-snap-tool")];
                    const actions = [...ed.querySelectorAll(".loom-snap-actions .loom-snap-btn")];
                    const canvas = ed.querySelector(".loom-snap-canvas");
                    const cr = canvas.getBoundingClientRect();
                    const hashCanvas = () => {
                      const ctx = canvas.getContext("2d");
                      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
                      let h = 2166136261;
                      for (let i = 0; i < data.length; i += 97) {
                        h = Math.imul(h ^ data[i], 16777619) >>> 0;
                      }
                      return h;
                    };
                    win.__loomTestCanvasHash = hashCanvas;
                    return {
                      tabIndex: ed.tabIndex,
                      focusInEditor: ed === doc.activeElement || ed.contains(doc.activeElement),
                      swatchCount: swatches.length,
                      swStyles,
                      toolCount: tools.length,
                      actionCount: actions.length,
                      undoDisabled: actions[0]?.disabled,
                      clearDisabled: actions[1]?.disabled,
                      baseHash: hashCanvas(),
                      canvasRect: { left: cr.left, top: cr.top, width: cr.width, height: cr.height },
                    };
                    """
                )
                assert init["tabIndex"] == -1 and init["focusInEditor"], f"Editor focus setup failed: {init}"
                assert init["swatchCount"] == 5 and init["toolCount"] == 4 and init["actionCount"] >= 5, f"Toolbar controls missing: {init}"
                assert init["undoDisabled"] and init["clearDisabled"], f"Undo/Clear must start disabled: {init}"
                distinct_bgs = {s["bg"] for s in init["swStyles"]}
                assert len(distinct_bgs) >= 4 and all(s["bg"] not in ("", "transparent", "rgba(0, 0, 0, 0)") for s in init["swStyles"]), f"Swatches missing colors: {init['swStyles']}"
                assert all(s["pad"] == "0px" and s["box"] == "border-box" for s in init["swStyles"]), f"Swatch box-sizing/padding wrong: {init['swStyles']}"

                # Select 2nd swatch (#ef4444) and verify aria-pressed
                client.exec_chrome(
                    """
                    const doc = Services.wm.getMostRecentWindow("navigator:browser").document;
                    const sw2 = doc.querySelectorAll("#loom-snap-editor .loom-snap-swatch")[1];
                    sw2.click();
                    if (!sw2.classList.contains("is-active") || sw2.getAttribute("aria-pressed") !== "true") {
                      throw new Error("Swatch click did not set active + aria-pressed");
                    }
                    """
                )

                # Exercise all 4 annotation tools via real pointer drags
                cr = init["canvasRect"]
                hashes = [init["baseHash"]]
                client.set_context("chrome")
                for idx in range(4):
                    client.exec_chrome(
                        """
                        const idx = arguments[0];
                        const doc = Services.wm.getMostRecentWindow("navigator:browser").document;
                        const toolBtn = doc.querySelectorAll("#loom-snap-editor .loom-snap-tool")[idx];
                        toolBtn.click();
                        if (!toolBtn.classList.contains("is-active") || toolBtn.getAttribute("aria-pressed") !== "true") {
                          throw new Error("Tool button " + idx + " did not activate");
                        }
                        """,
                        [idx],
                    )
                    if idx == 3:
                        # Drag Blur across the fixed-header/content boundary + striped #snap-blur-target
                        dx1 = int(round(cr["left"] + 24))
                        dy1 = int(round(cr["top"] + 24))
                        dx2 = int(round(cr["left"] + min(cr["width"] - 20, 220)))
                        dy2 = int(round(cr["top"] + min(cr["height"] - 20, 150)))
                    else:
                        dx1 = int(round(cr["left"] + 40 + idx * 70))
                        dy1 = int(round(cr["top"] + 80 + idx * 30))
                        dx2 = int(round(dx1 + 55))
                        dy2 = int(round(dy1 + 45))
                    client.drag_pointer(dx1, dy1, dx2, dy2)
                    step = client.exec_chrome(
                        """
                        const win = Services.wm.getMostRecentWindow("navigator:browser");
                        const actions = win.document.querySelectorAll("#loom-snap-editor .loom-snap-actions .loom-snap-btn");
                        return {
                          hash: win.__loomTestCanvasHash(),
                          undoDisabled: actions[0].disabled,
                          clearDisabled: actions[1].disabled,
                        };
                        """
                    )
                    assert step["hash"] != hashes[-1], f"Tool {idx} drag did not change canvas pixels"
                    assert not step["undoDisabled"] and not step["clearDisabled"], f"Undo/Clear remained disabled after tool {idx}"
                    hashes.append(step["hash"])

                # Ctrl+Z undo -> Ctrl+Shift+Z redo -> Ctrl+Z -> Ctrl+Y redo
                client.set_context("chrome")
                client.press_shortcut(["ctrl"], "z")
                h_undo1 = client.exec_chrome('return Services.wm.getMostRecentWindow("navigator:browser").__loomTestCanvasHash();')
                assert h_undo1 == hashes[3], f"Ctrl+Z did not revert 4th annotation: got {h_undo1}, expected {hashes[3]}"

                client.press_shortcut(["ctrl", "shift"], "z")
                h_redo1 = client.exec_chrome('return Services.wm.getMostRecentWindow("navigator:browser").__loomTestCanvasHash();')
                assert h_redo1 == hashes[4], f"Ctrl+Shift+Z did not redo 4th annotation: got {h_redo1}, expected {hashes[4]}"

                client.press_shortcut(["ctrl"], "z")
                client.press_shortcut(["ctrl"], "y")
                h_redo2 = client.exec_chrome('return Services.wm.getMostRecentWindow("navigator:browser").__loomTestCanvasHash();')
                assert h_redo2 == hashes[4], f"Ctrl+Y did not redo 4th annotation: got {h_redo2}, expected {hashes[4]}"

                # Undo button click -> Clear button click
                after_clear = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const actions = win.document.querySelectorAll("#loom-snap-editor .loom-snap-actions .loom-snap-btn");
                    actions[0].click();
                    const hBtnUndo = win.__loomTestCanvasHash();
                    actions[1].click();
                    const hClear = win.__loomTestCanvasHash();
                    return {
                      hBtnUndo,
                      hClear,
                      undoDisabled: actions[0].disabled,
                      clearDisabled: actions[1].disabled,
                    };
                    """
                )
                assert after_clear["hBtnUndo"] == hashes[3], "Undo button did not revert one annotation"
                assert after_clear["hClear"] == hashes[0], "Clear button did not restore baseline canvas"
                assert after_clear["undoDisabled"] and after_clear["clearDisabled"], "Undo/Clear not disabled after Clear"

                # Draw one Rect and test Copy to Clipboard
                client.set_context("chrome")
                client.exec_chrome('Services.wm.getMostRecentWindow("navigator:browser").document.querySelectorAll("#loom-snap-editor .loom-snap-tool")[1].click();')
                client.drag_pointer(int(round(cr["left"] + 60)), int(round(cr["top"] + 90)), int(round(cr["left"] + 160)), int(round(cr["top"] + 160)))
                copy_res = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    Cc["@mozilla.org/widget/clipboardhelper;1"]
                      .getService(Ci.nsIClipboardHelper)
                      .copyString("loom-clear");
                    const copyBtn = win.document.querySelectorAll("#loom-snap-editor .loom-snap-actions .loom-snap-btn")[2];
                    copyBtn.click();
                    const deadline = Date.now() + 3000;
                    while (Date.now() < deadline && win.document.getElementById("loom-snap-editor")) {
                      await new Promise(r => win.setTimeout(r, 50));
                    }
                    const closed = !win.document.getElementById("loom-snap-editor");
                    const hasPng = Services.clipboard.hasDataMatchingFlavors(["image/png"], Ci.nsIClipboard.kGlobalClipboard);
                    return { closed, hasPng };
                    """
                )
                assert copy_res["closed"] and copy_res["hasPng"], f"Copy to clipboard failed: {copy_res}"

                # Re-open Visible capture, draw Rect, and test Save PNG export pipeline via temporary mock nsIFilePicker
                save_res = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    await win.LoomBrowser.captureSnap("visible");
                    const deadlineEd = Date.now() + 4000;
                    while (Date.now() < deadlineEd && !win.document.getElementById("loom-snap-editor")) {
                      await new Promise(r => win.setTimeout(r, 40));
                    }
                    const registrar = Components.manager.QueryInterface(Ci.nsIComponentRegistrar);
                    const contractId = "@mozilla.org/filepicker;1";
                    const origCid = registrar.contractIDToCID(contractId);
                    const tempCid = Services.uuid.generateUUID();
                    const tmpFile = Services.dirsvc.get("TmpD", Ci.nsIFile);
                    tmpFile.append("loom-snap-e2e-" + Date.now());
                    const basePath = tmpFile.path;
                    const expectedPngPath = basePath + ".png";
                    const fpState = { defaultExtension: "" };
                    const mockFactory = {
                      QueryInterface: ChromeUtils.generateQI(["nsIFactory"]),
                      createInstance(iid) {
                        const inst = {
                          QueryInterface: ChromeUtils.generateQI(["nsIFilePicker"]),
                          defaultExtension: "",
                          defaultString: "",
                          file: tmpFile,
                          init() {},
                          appendFilter() {},
                          open(cb) {
                            fpState.defaultExtension = this.defaultExtension;
                            win.setTimeout(() => {
                              if (typeof cb === "function") cb(Ci.nsIFilePicker.returnOK);
                              else cb.done(Ci.nsIFilePicker.returnOK);
                            }, 10);
                          },
                        };
                        return inst.QueryInterface(iid);
                      },
                    };
                    registrar.registerFactory(tempCid, "LoomSnapTestFilePicker", contractId, mockFactory);
                    try {
                      const saveBtn = win.document.querySelectorAll("#loom-snap-editor .loom-snap-actions .loom-snap-btn")[3];
                      saveBtn.click();
                      const deadline = Date.now() + 4000;
                      while (Date.now() < deadline && win.document.getElementById("loom-snap-editor")) {
                        await new Promise(r => win.setTimeout(r, 50));
                      }
                      const closed = !win.document.getElementById("loom-snap-editor");
                      const writtenPath = (await IOUtils.exists(expectedPngPath))
                        ? expectedPngPath
                        : (await IOUtils.exists(basePath))
                          ? basePath
                          : "";
                      let header = [];
                      let size = 0;
                      if (writtenPath) {
                        const bytes = await IOUtils.read(writtenPath);
                        size = bytes.length;
                        header = [...bytes.slice(0, 8)];
                        await IOUtils.remove(writtenPath, { ignoreAbsent: true });
                      }
                      return { closed, defaultExtension: fpState.defaultExtension, writtenPath, size, header };
                    } finally {
                      registrar.registerFactory(origCid, "", contractId, null);
                      try { registrar.unregisterFactory(tempCid, mockFactory); } catch {}
                      await IOUtils.remove(expectedPngPath, { ignoreAbsent: true });
                      await IOUtils.remove(basePath, { ignoreAbsent: true });
                    }
                    """
                )
                assert save_res["closed"], f"Save PNG did not close editor: {save_res}"
                assert save_res["defaultExtension"] == "png", f"Missing fp.defaultExtension='png': {save_res}"
                assert save_res["writtenPath"].endswith(".png"), f"Save PNG did not ensure .png extension: {save_res}"
                assert save_res["header"] == [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A] and save_res["size"] > 100, f"Invalid PNG output: {save_res}"
                return f"swatches=5, tools=4, undo/redo/clear=OK, copyPNG=OK, savePNG={save_res['size']}B"
            finally:
                try:
                    client.exec_chrome(
                        """
                        const win = Services.wm.getMostRecentWindow("navigator:browser");
                        const doc = win.document;
                        delete win.__loomTestCanvasHash;
                        doc.querySelector("#loom-snap-editor .loom-snap-btn.is-icon")?.click();
                        doc.querySelector("#loom-snap-picker .loom-snap-pick-btn.is-cancel")?.click();
                        """
                    )
                    if client.exec_chrome(
                        """
                        const doc = Services.wm.getMostRecentWindow("navigator:browser").document;
                        return Boolean(doc.getElementById("loom-snap-picker") || doc.getElementById("loom-snap-region-overlay") || doc.getElementById("loom-snap-editor"));
                        """
                    ):
                        client.set_context("chrome")
                        client.press_shortcut([], "\uE00C")
                except Exception:
                    pass
                client.close_current_web_tab(orig_handle)

        run_test("Loom Snap Editor tools, swatches, Undo/Redo/Clear, Copy & Save PNG", test_snap_editor_tools_undo_redo_copy_save)

        # TEST 21: Loom Snap responsive layout at narrow (520x700) & wide (1280x800) viewports
        def test_snap_responsive_viewports():
            orig_handle = client.open_web_tab(base_url + "/snap-test")
            try:
                client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const br = win.gBrowser.selectedTab.linkedBrowser;
                    const deadline = Date.now() + 8000;
                    while (Date.now() < deadline && (br.webProgress?.isLoadingDocument || !(br.currentURI?.spec || "").includes("/snap-test"))) {
                      await new Promise(r => win.setTimeout(r, 60));
                    }
                    """
                )
                results = []
                for w, h in [(520, 700), (1280, 800)]:
                    client.set_context("chrome")
                    client.cmd("WebDriver:SetWindowRect", {"width": w, "height": h})
                    time.sleep(0.25)
                    res = client.exec_chrome(
                        """
                        const win = Services.wm.getMostRecentWindow("navigator:browser");
                        const doc = win.document;
                        const checkControls = (selector) => {
                          const els = [...doc.querySelectorAll(selector)];
                          if (!els.length) throw new Error("No elements matched " + selector);
                          const rects = els.map(e => e.getBoundingClientRect());
                          for (let i = 0; i < rects.length; i++) {
                            const r = rects[i];
                            if (r.width <= 0 || r.height <= 0 || r.left < -1 || r.right > win.innerWidth + 1 || r.bottom > win.innerHeight + 1) {
                              throw new Error(`Control clipped at ${win.innerWidth}x${win.innerHeight}: ${selector}[${i}] = ${JSON.stringify(r)}`);
                            }
                            for (let j = i + 1; j < rects.length; j++) {
                              const b = rects[j];
                              const overlap = r.left < b.right - 1 && r.right > b.left + 1 && r.top < b.bottom - 1 && r.bottom > b.top + 1;
                              if (overlap) {
                                throw new Error(`Controls overlapped at ${win.innerWidth}x${win.innerHeight}: ${selector}[${i}] & [${j}]`);
                              }
                            }
                          }
                          return rects.length;
                        };

                        win.LoomBrowser.openSnapPicker();
                        const pickerBtns = checkControls("#loom-snap-picker .loom-snap-pick-btn");
                        doc.querySelector("#loom-snap-picker .loom-snap-pick-btn.is-cancel")?.click();

                        await win.LoomBrowser.captureSnap("visible");
                        const deadlineEd = Date.now() + 4000;
                        while (Date.now() < deadlineEd && !doc.getElementById("loom-snap-editor")) {
                          await new Promise(r => win.setTimeout(r, 40));
                        }
                        const editorControls = checkControls("#loom-snap-editor .loom-snap-tool, #loom-snap-editor .loom-snap-swatch, #loom-snap-editor .loom-snap-btn");
                        const stageR = doc.querySelector("#loom-snap-editor .loom-snap-stage").getBoundingClientRect();
                        const canvasR = doc.querySelector("#loom-snap-editor .loom-snap-canvas").getBoundingClientRect();
                        if (stageR.height < 120 || canvasR.width > stageR.width + 2) {
                          throw new Error(`Stage/canvas overflow at ${win.innerWidth}x${win.innerHeight}: stage=${stageR.width}x${stageR.height}, canvas=${canvasR.width}x${canvasR.height}`);
                        }
                        doc.querySelector("#loom-snap-editor .loom-snap-btn.is-icon")?.click();
                        return { iw: win.innerWidth, ih: win.innerHeight, pickerBtns, editorControls };
                        """
                    )
                    results.append(f"{res['iw']}x{res['ih']}(pick={res['pickerBtns']},ed={res['editorControls']})")
                return ", ".join(results)
            finally:
                try:
                    client.set_context("chrome")
                    client.cmd("WebDriver:SetWindowRect", {"width": 1280, "height": 800})
                except Exception:
                    pass
                try:
                    client.exec_chrome(
                        """
                        const doc = Services.wm.getMostRecentWindow("navigator:browser").document;
                        doc.querySelector("#loom-snap-editor .loom-snap-btn.is-icon")?.click();
                        doc.querySelector("#loom-snap-picker .loom-snap-pick-btn.is-cancel")?.click();
                        """
                    )
                except Exception:
                    pass
                client.close_current_web_tab(orig_handle)

        run_test("Loom Snap responsive layout at narrow (520x700) & wide (1280x800)", test_snap_responsive_viewports)

        # TEST 22: Unified Sync/About (no null text, no Sync in About), Expanded Themes & 4-Tier Performance Profiles
        def test_sync_unification_themes_and_perf_profiles():
            res = client.exec_chrome(
                """
                const win = Services.wm.getMostRecentWindow("navigator:browser");
                const chromeRoot = win.document.documentElement;

                // 1. Default startup performance profile MUST be 'normal' and reduceMotion MUST be false
                const defPerf = Services.prefs.getStringPref("loom.perf.mode", "");
                const defReduce = Services.prefs.getBoolPref("loom.perf.reduceMotion", true);
                if (defPerf !== "normal" || defReduce !== false) {
                  throw new Error(`Unexpected startup perf defaults: mode=${defPerf}, reduceMotion=${defReduce}`);
                }
                if (chromeRoot.getAttribute("data-loom-perf") !== "normal" || chromeRoot.getAttribute("data-loom-reduce-motion") !== "false") {
                  throw new Error(`Chrome root perf attrs mismatch: perf=${chromeRoot.getAttribute("data-loom-perf")}, rm=${chromeRoot.getAttribute("data-loom-reduce-motion")}`);
                }

                // Open Loom Studio
                win.LoomBrowser.openStudioTab("about");
                const prefTab = win.gBrowser.selectedTab;
                const deadline = Date.now() + 8000;
                let pDoc = null;
                while (Date.now() < deadline) {
                  const d = prefTab.linkedBrowser.contentDocument;
                  if (d && d.readyState === "complete" && d.getElementById("loom-tabpanel-about")) {
                    pDoc = d;
                    break;
                  }
                  await new Promise(r => win.setTimeout(r, 120));
                }
                if (!pDoc) throw new Error("Loom Studio did not load for About/Sync/Perf test");

                try {
                  // 2. About tab must NOT contain Account & Sync controls
                  const aboutPanel = pDoc.getElementById("loom-tabpanel-about");
                  const aboutBtns = [...aboutPanel.querySelectorAll("button")].map(b => b.textContent.trim());
                  if (aboutBtns.some(txt => /sync|eşitleme/i.test(txt))) {
                    throw new Error("About tab still contains Account & Sync button: " + JSON.stringify(aboutBtns));
                  }

                  // 3. Sync tab must render zero literal "null" / "undefined" text nodes
                  pDoc.getElementById("loom-tab-sync").click();
                  await new Promise(r => win.setTimeout(r, 150));
                  const syncPanel = pDoc.getElementById("loom-tabpanel-sync");
                  const syncCardText = (syncPanel.querySelector(".loom-sync-account-card")?.textContent || "").trim();
                  if (/\bnull\b|\bundefined\b/i.test(syncCardText)) {
                    throw new Error("Literal null/undefined leaked into Sync account card: " + syncCardText);
                  }

                  // 4. Expanded Themes (11 moods, 10 accents) + Light & High Contrast live propagation
                  pDoc.getElementById("loom-tab-appearance").click();
                  await new Promise(r => win.setTimeout(r, 120));
                  const moodCards = pDoc.querySelectorAll("#loom-tabpanel-appearance .loom-mood-card");
                  const accentPills = pDoc.querySelectorAll("#loom-tabpanel-appearance .loom-accent-pill");
                  if (moodCards.length !== 11 || accentPills.length !== 10) {
                    throw new Error(`Expected 11 moods & 10 accents, got moods=${moodCards.length}, accents=${accentPills.length}`);
                  }
                  // Switch through all 3 light moods -> verify light color-scheme AND dark ink/icon contrast (no white-on-white!)
                  const parseRgbLum = (str) => {
                    const m = String(str || "").match(/rgba?\\(\\s*(\\d+)\\s*,\\s*(\\d+)\\s*,\\s*(\\d+)/i);
                    if (!m) return null;
                    return (0.2126 * Number(m[1]) + 0.7152 * Number(m[2]) + 0.0722 * Number(m[3])) / 255;
                  };
                  for (const lightMood of ["alabaster", "sage", "contrast-light"]) {
                    pDoc.querySelector(`#loom-tabpanel-appearance .loom-mood-card[data-mood="${lightMood}"]`).click();
                    await new Promise(r => win.setTimeout(r, 150));
                    const lightChromeScheme = win.getComputedStyle(chromeRoot).colorScheme;
                    const lightStudioScheme = pDoc.defaultView.getComputedStyle(pDoc.documentElement).colorScheme;
                    const contentThemePref = Services.prefs.getIntPref("layout.css.prefers-color-scheme.content-override", -1);
                    if (lightChromeScheme !== "light" || lightStudioScheme !== "light" || contentThemePref !== 1) {
                      throw new Error(`${lightMood} did not switch light scheme/websites: chrome=${lightChromeScheme}, studio=${lightStudioScheme}, contentOverride=${contentThemePref}`);
                    }
                    const sbEl = win.document.getElementById("sidebar-container");
                    const sbIconFill = sbEl ? win.getComputedStyle(sbEl).getPropertyValue("--toolbarbutton-icon-fill").trim() : "";
                    if (!sbIconFill || sbIconFill === "#c6cbd6" || sbIconFill === "#c8cdd8" || sbIconFill === "#ffffff") {
                      throw new Error(`${lightMood} sidebar icon fill bled pale/white: ${sbIconFill}`);
                    }
                    const urlbarEl = win.document.getElementById("urlbar");
                    const urlbarFocusBg = urlbarEl ? win.getComputedStyle(urlbarEl).getPropertyValue("--urlbar-background-color-focus").trim() : "";
                    if (urlbarFocusBg === "#16181d") {
                      throw new Error(`${lightMood} urlbar focus bg bled dark: ${urlbarFocusBg}`);
                    }
                    const ntBtn = win.document.getElementById("tabs-newtab-button");
                    const ntLum = ntBtn ? parseRgbLum(win.getComputedStyle(ntBtn).color) : 0;
                    if (ntLum !== null && ntLum > 0.45) {
                      throw new Error(`${lightMood} new-tab button text too light (lum=${ntLum.toFixed(2)}): ${win.getComputedStyle(ntBtn).color}`);
                    }
                    const secBtn = pDoc.querySelector("#loomStudioPane .loom-btn-secondary");
                    const secLum = secBtn ? parseRgbLum(pDoc.defaultView.getComputedStyle(secBtn).color) : 0;
                    if (secLum !== null && secLum > 0.45) {
                      throw new Error(`${lightMood} Studio secondary button text too light (lum=${secLum.toFixed(2)}): ${pDoc.defaultView.getComputedStyle(secBtn).color}`);
                    }
                    const sbIdentity = win.document.querySelector(".loom-sidebar-identity");
                    const sbIdLum = sbIdentity ? parseRgbLum(win.getComputedStyle(sbIdentity).color) : 0;
                    if (sbIdLum !== null && sbIdLum > 0.4) {
                      throw new Error(`${lightMood} sidebar space identity ('Genel') too light (lum=${sbIdLum.toFixed(2)}): ${win.getComputedStyle(sbIdentity).color}`);
                    }
                    const activeSpaceBtn = win.document.querySelector(".loom-space-btn.is-active");
                    const spBtnLum = activeSpaceBtn ? parseRgbLum(win.getComputedStyle(activeSpaceBtn).color) : 0;
                    if (spBtnLum !== null && spBtnLum > 0.4) {
                      throw new Error(`${lightMood} active space button too light (lum=${spBtnLum.toFixed(2)}): ${win.getComputedStyle(activeSpaceBtn).color}`);
                    }
                    const activeNav = pDoc.querySelector(".loom-unified-nav-item.is-active");
                    if (activeNav) {
                      const navBgLum = parseRgbLum(pDoc.defaultView.getComputedStyle(activeNav).backgroundColor);
                      const navLabel = activeNav.querySelector(".loom-unified-nav-label") || activeNav;
                      const navFgLum = parseRgbLum(pDoc.defaultView.getComputedStyle(navLabel).color);
                      if (navBgLum !== null && navFgLum !== null && Math.abs(navBgLum - navFgLum) < 0.4) {
                        throw new Error(`${lightMood} active Studio nav pill has low contrast: bgLum=${navBgLum.toFixed(2)} fgLum=${navFgLum.toFixed(2)}`);
                      }
                    }
                  }
                  // Switch to High Contrast Dark -> verify pure black background
                  pDoc.querySelector('#loom-tabpanel-appearance .loom-mood-card[data-mood="contrast-dark"]').click();
                  await new Promise(r => win.setTimeout(r, 150));
                  const hcBg = win.getComputedStyle(chromeRoot).getPropertyValue("--loom-shell-bg").trim();
                  if (hcBg !== "#000000") {
                    throw new Error("High Contrast Dark did not apply #000000 shell bg: " + hcBg);
                  }
                  // Restore obsidian
                  pDoc.querySelector('#loom-tabpanel-appearance .loom-mood-card[data-mood="obsidian"]').click();
                  await new Promise(r => win.setTimeout(r, 120));

                  // 5. 4-Tier Performance Profiles + Customization -> Custom + Reduce Motion (0.01ms)
                  pDoc.getElementById("loom-tab-system").click();
                  await new Promise(r => win.setTimeout(r, 150));
                  const perfCards = pDoc.querySelectorAll("#loom-tabpanel-system .loom-perf-card");
                  if (perfCards.length !== 4) {
                    throw new Error("Expected 4 performance profile cards, got " + perfCards.length);
                  }
                  const normalCard = pDoc.querySelector('#loom-tabpanel-system .loom-perf-card[data-perf-mode="normal"]');
                  if (!normalCard?.classList.contains("is-active")) {
                    throw new Error("Normal performance card is not active by default");
                  }

                  // Select Ultra -> verify animations collapse to 0.01ms
                  pDoc.querySelector('#loom-tabpanel-system .loom-perf-card[data-perf-mode="ultra"]').click();
                  await new Promise(r => win.setTimeout(r, 150));
                  const ultraDur = win.getComputedStyle(chromeRoot).getPropertyValue("--loom-duration-normal").trim();
                  if (ultraDur !== "0.01ms" || chromeRoot.getAttribute("data-loom-perf") !== "ultra") {
                    throw new Error(`Ultra profile failed: attr=${chromeRoot.getAttribute("data-loom-perf")}, dur=${ultraDur}`);
                  }

                  // Select Quality -> verify rich animations restore
                  pDoc.querySelector('#loom-tabpanel-system .loom-perf-card[data-perf-mode="quality"]').click();
                  await new Promise(r => win.setTimeout(r, 150));
                  const qualDur = win.getComputedStyle(chromeRoot).getPropertyValue("--loom-duration-normal").trim();
                  if (qualDur === "0.01ms" || chromeRoot.getAttribute("data-loom-perf") !== "quality") {
                    throw new Error(`Quality profile failed: attr=${chromeRoot.getAttribute("data-loom-perf")}, dur=${qualDur}`);
                  }

                  // Toggle Blur manually -> must switch profile to "custom"
                  pDoc.querySelector('#loom-tabpanel-system button[data-perf-pref="loom.perf.blur"]').click();
                  await new Promise(r => win.setTimeout(r, 150));
                  const customMode = Services.prefs.getStringPref("loom.perf.mode", "");
                  if (customMode !== "custom") {
                    throw new Error("Manual customization toggle did not switch mode to custom: " + customMode);
                  }

                  // Restore Normal, then enable Optional Reduce Motion -> verify 0.01ms transition duration
                  normalCard.click();
                  await new Promise(r => win.setTimeout(r, 150));
                  const rmSwitch = pDoc.querySelector('#loom-tabpanel-system button[data-perf-pref="loom.perf.reduceMotion"]');
                  rmSwitch.click();
                  await new Promise(r => win.setTimeout(r, 150));
                  const rmDur = win.getComputedStyle(chromeRoot).getPropertyValue("--loom-duration-normal").trim();
                  if (rmDur !== "0.01ms" || chromeRoot.getAttribute("data-loom-reduce-motion") !== "true") {
                    throw new Error(`Optional Reduce Motion failed: dur=${rmDur}, attr=${chromeRoot.getAttribute("data-loom-reduce-motion")}`);
                  }
                  // Turn Reduce Motion back off cleanly
                  rmSwitch.click();
                  await new Promise(r => win.setTimeout(r, 120));

                  return {
                    moods: moodCards.length,
                    accents: accentPills.length,
                    perfCards: perfCards.length,
                    ultraDur,
                    qualDur,
                    rmDur,
                  };
                } finally {
                  Services.prefs.setStringPref("loom.ui.mood", "obsidian");
                  Services.prefs.setStringPref("loom.perf.mode", "normal");
                  Services.prefs.setBoolPref("loom.perf.reduceMotion", false);
                  Services.prefs.setBoolPref("loom.perf.blur", true);
                  Services.prefs.setBoolPref("loom.perf.shadows", true);
                  Services.prefs.setBoolPref("loom.perf.animations", true);
                  Services.prefs.setBoolPref("loom.perf.tabPreviewAnim", true);
                  win.gBrowser.removeTab(prefTab);
                }
                """
            )
            return f"aboutClean+syncNoNull=OK, moods={res['moods']}, accents={res['accents']}, perf={res['perfCards']}(ultra={res['ultraDur']}, quality={res['qualDur']}, reduceMotion={res['rmDur']})"

        run_test("Unified Sync/About, 11 Moods & 10 Accents, 4-Tier Perf Profiles & Optional Reduce Motion", test_sync_unification_themes_and_perf_profiles)

        # TEST 23: Comprehensive 11 Moods x 10 Accents x Perf Profiles Chrome Contrast & Shadow Matrix
        def test_all_moods_accents_perf_matrix():
            res = client.exec_chrome(
                """
                const win = Services.wm.getMostRecentWindow("navigator:browser");
                const chromeRoot = win.document.documentElement;
                const moods = [
                  "obsidian", "slate", "noir", "pine", "graphite",
                  "midnight", "aurora", "alabaster", "sage", "contrast-dark", "contrast-light",
                ];
                const lightSet = new Set(["alabaster", "sage", "contrast-light"]);
                const accents = [
                  "mono", "slate", "pine", "sand", "indigo", "amber", "rose", "mint", "cobalt", "coral",
                ];
                const parseLum = (str) => {
                  const s = String(str || "").trim();
                  if (s.startsWith("#")) {
                    const h = s.slice(1);
                    const full = h.length === 3 ? h.split("").map(c => c + c).join("") : h.slice(0, 6);
                    const [r, g, b] = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16));
                    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
                  }
                  const m = s.match(/rgba?\\(\\s*(\\d+(?:\\.\\d+)?)\\s*,\\s*(\\d+(?:\\.\\d+)?)\\s*,\\s*(\\d+(?:\\.\\d+)?)/i);
                  if (!m) return null;
                  return (0.2126 * Number(m[1]) + 0.7152 * Number(m[2]) + 0.0722 * Number(m[3])) / 255;
                };
                const sbEl = win.document.getElementById("sidebar-container");

                let matrixCount = 0;
                try {
                  for (const mood of moods) {
                    const isLight = lightSet.has(mood);
                    for (const accent of accents) {
                      Services.prefs.setStringPref("loom.ui.mood", mood);
                      Services.prefs.setStringPref("loom.ui.accent", accent);
                      if (chromeRoot.getAttribute("data-loom-mood") !== mood || chromeRoot.getAttribute("data-loom-accent") !== accent) {
                        throw new Error(`Attr mismatch for ${mood}/${accent}`);
                      }
                      const cs = win.getComputedStyle(chromeRoot);
                      if (cs.colorScheme !== (isLight ? "light" : "dark")) {
                        throw new Error(`Color scheme mismatch for ${mood}/${accent}: ${cs.colorScheme}`);
                      }
                      const shellBg = cs.getPropertyValue("--loom-shell-bg").trim();
                      const surf = cs.getPropertyValue("--loom-surface").trim();
                      const textCol = cs.getPropertyValue("--loom-text").trim();
                      const tabPassive = cs.getPropertyValue("--loom-tab-text").trim();
                      const tabActive = cs.getPropertyValue("--loom-tab-text-selected").trim();
                      const iconFill = sbEl ? win.getComputedStyle(sbEl).getPropertyValue("--toolbarbutton-icon-fill").trim() : "";

                      if (!shellBg || !surf || !textCol || !iconFill) {
                        throw new Error(`Missing computed theme token for ${mood}/${accent}`);
                      }
                      const shellLum = parseLum(shellBg);
                      const textLum = parseLum(textCol);
                      const iconLum = parseLum(iconFill);
                      const passiveLum = parseLum(tabPassive);
                      const activeLum = parseLum(tabActive);
                      if (isLight) {
                        if (shellLum < 0.7 || textLum > 0.15 || iconLum > 0.25) {
                          throw new Error(`Light contrast broken on ${mood}/${accent}: shell=${shellLum}, text=${textLum}, icon=${iconLum}`);
                        }
                        if (activeLum > passiveLum + 0.01) {
                          throw new Error(`Active tab text lighter than passive on ${mood}: active=${activeLum}, passive=${passiveLum}`);
                        }
                      } else {
                        if (shellLum > 0.08 || textLum < 0.85 || iconLum < 0.5) {
                          throw new Error(`Dark contrast broken on ${mood}/${accent}: shell=${shellLum}, text=${textLum}, icon=${iconLum}`);
                        }
                        if (activeLum < passiveLum - 0.01) {
                          throw new Error(`Active tab text dimmer than passive on ${mood}: active=${activeLum}, passive=${passiveLum}`);
                        }
                      }
                      if (mood === "contrast-dark" || mood === "contrast-light") {
                        const bgA = cs.getPropertyValue("--loom-ambient-bg-alpha").trim();
                        const sbA = cs.getPropertyValue("--loom-ambient-sidebar-alpha").trim();
                        if (bgA !== "0" || sbA !== "0") {
                          throw new Error(`${mood} leaked ambient alpha: bg=${bgA}, sb=${sbA}`);
                        }
                        if (mood === "contrast-dark" && shellBg !== "#000000") {
                          throw new Error(`contrast-dark --loom-shell-bg !== #000000: ${shellBg}`);
                        }
                      }
                      matrixCount++;
                    }
                  }

                  // Verify all 4 perf modes + custom + reduceMotion on both obsidian & alabaster
                  const perfMatrix = [
                    ["ultra", false, false, false, false],
                    ["balanced", false, true, true, false],
                    ["normal", true, true, true, true],
                    ["quality", true, true, true, true],
                    ["custom", false, true, true, true],
                  ];
                  for (const mood of ["obsidian", "alabaster"]) {
                    Services.prefs.setStringPref("loom.ui.mood", mood);
                    for (const [mode, blur, shadows, anim, prevAnim] of perfMatrix) {
                      Services.prefs.setStringPref("loom.perf.mode", mode);
                      Services.prefs.setBoolPref("loom.perf.blur", blur);
                      Services.prefs.setBoolPref("loom.perf.shadows", shadows);
                      Services.prefs.setBoolPref("loom.perf.animations", anim);
                      Services.prefs.setBoolPref("loom.perf.tabPreviewAnim", prevAnim);
                      Services.prefs.setBoolPref("loom.perf.reduceMotion", false);

                      if (chromeRoot.getAttribute("data-loom-perf") !== mode) {
                        throw new Error(`Perf mode attr mismatch: expected ${mode}, got ${chromeRoot.getAttribute("data-loom-perf")}`);
                      }
                      const cs = win.getComputedStyle(chromeRoot);
                      const loomShadow = cs.getPropertyValue("--loom-shadow").trim();
                      const panelShadow = cs.getPropertyValue("--panel-box-shadow").trim();
                      if (mood === "alabaster" && (mode === "balanced" || mode === "quality")) {
                        if (loomShadow.includes("0, 0, 0") || panelShadow.includes("0, 0, 0")) {
                          throw new Error(`Light ${mode} leaked dark drop shadow: ${loomShadow} / ${panelShadow}`);
                        }
                      }
                      if (mode === "ultra") {
                        if (loomShadow !== "none" || cs.getPropertyValue("--loom-duration-normal").trim() !== "0.01ms") {
                          throw new Error(`Ultra failed on ${mood}: shadow=${loomShadow}`);
                        }
                      }
                    }
                    Services.prefs.setStringPref("loom.perf.mode", "normal");
                    Services.prefs.setBoolPref("loom.perf.blur", true);
                    Services.prefs.setBoolPref("loom.perf.shadows", true);
                    Services.prefs.setBoolPref("loom.perf.animations", true);
                    Services.prefs.setBoolPref("loom.perf.tabPreviewAnim", true);
                    Services.prefs.setBoolPref("loom.perf.reduceMotion", true);
                    const rmDur = win.getComputedStyle(chromeRoot).getPropertyValue("--loom-duration-normal").trim();
                    if (chromeRoot.getAttribute("data-loom-reduce-motion") !== "true" || rmDur !== "0.01ms") {
                      throw new Error(`reduceMotion=true failed on ${mood}: dur=${rmDur}`);
                    }
                  }
                  return { matrixCount };
                } finally {
                  Services.prefs.setStringPref("loom.ui.mood", "obsidian");
                  Services.prefs.setStringPref("loom.ui.accent", "mono");
                  Services.prefs.setStringPref("loom.perf.mode", "normal");
                  Services.prefs.setBoolPref("loom.perf.reduceMotion", false);
                  Services.prefs.setBoolPref("loom.perf.blur", true);
                  Services.prefs.setBoolPref("loom.perf.shadows", true);
                  Services.prefs.setBoolPref("loom.perf.animations", true);
                  Services.prefs.setBoolPref("loom.perf.tabPreviewAnim", true);
                }
                """
            )
            return f"verified {res['matrixCount']} moodxaccent combos + 5 perf modes + reduceMotion"

        run_test("11 Moods x 10 Accents x 4+Custom+ReduceMotion Chrome Contrast & Shadow Matrix", test_all_moods_accents_perf_matrix)

        # TEST 24: New Tab Dark & Light Visual Contracts (Technical Grid, Pill Search Host Transparency & + Add Tile)
        def test_newtab_dark_light_grid_pill_addtile():
            orig_handle = client.open_web_tab("about:newtab", trusted=True)
            prev_prefs = client.exec_chrome(
                """
                const prev = {
                  backdrop: Services.prefs.getStringPref("loom.newtab.backdrop", "vignette"),
                  searchStyle: Services.prefs.getStringPref("loom.newtab.searchStyle", "rounded"),
                  mood: Services.prefs.getStringPref("loom.ui.mood", "obsidian"),
                  perf: Services.prefs.getStringPref("loom.perf.mode", "normal"),
                };
                Services.prefs.setStringPref("loom.newtab.backdrop", "grid");
                Services.prefs.setStringPref("loom.newtab.searchStyle", "pill");
                return prev;
                """
            )
            try:
                def inspect_newtab_mood(mood: str):
                    client.exec_chrome(
                        """
                        const [mood] = arguments;
                        Services.prefs.setStringPref("loom.ui.mood", mood);
                        """,
                        [mood],
                    )
                    client.set_context("content")
                    res = client.cmd(
                        "WebDriver:ExecuteAsyncScript",
                        {
                            "script": """
                            const [mood, done] = arguments;
                            try { window.dispatchEvent(new Event("focus")); } catch {}
                            const deadline = Date.now() + 7000;
                            function poll() {
                              const root = document.documentElement;
                              if (
                                document.readyState === "complete" &&
                                document.body &&
                                root.getAttribute("data-loom-mood") === mood &&
                                root.getAttribute("data-loom-nt-backdrop") === "grid" &&
                                root.getAttribute("data-loom-nt-search-style") === "pill" &&
                                document.querySelector(".loom-nt-link-add-tile")
                              ) {
                                setTimeout(() => {
                                  const bodyCS = getComputedStyle(document.body);
                                  const beforeCS = getComputedStyle(document.body, "::before");
                                  let urlbar = document.querySelector(".search-wrapper moz-urlbar");
                                  const handoffHost = document.querySelector(".search-wrapper content-search-handoff-ui");
                                  const handoff = document.querySelector(".search-wrapper .search-handoff-button") || handoffHost?.shadowRoot?.querySelector(".search-handoff-button");
                                  let tempMount = null;
                                  if (!urlbar && !handoff && !handoffHost) {
                                    const rootNode = document.getElementById("root") || document.body;
                                    tempMount = document.createElement("div");
                                    tempMount.className = "search-wrapper";
                                    const innerWrap = document.createElement("div");
                                    innerWrap.className = "search-inner-wrapper";
                                    const mockUrlbar = document.createElement("moz-urlbar");
                                    const mockBg = document.createElement("div");
                                    mockBg.className = "urlbar-background";
                                    mockBg.style.minHeight = "50px";
                                    mockUrlbar.appendChild(mockBg);
                                    innerWrap.appendChild(mockUrlbar);
                                    tempMount.appendChild(innerWrap);
                                    rootNode.appendChild(tempMount);
                                    urlbar = mockUrlbar;
                                  }
                                  let searchInfo = null;
                                  try {
                                    if (urlbar) {
                                      const hostCS = getComputedStyle(urlbar);
                                      const innerBg = urlbar.querySelector(".urlbar-background") || urlbar.shadowRoot?.querySelector(".urlbar-background");
                                      const bgCS = innerBg ? getComputedStyle(innerBg) : null;
                                      searchInfo = {
                                        kind: tempMount ? "moz-urlbar(css-probe)" : "moz-urlbar",
                                        hostBg: hostCS.backgroundColor,
                                        hostBorderStyle: hostCS.borderTopStyle,
                                        hostBorderWidth: hostCS.borderTopWidth,
                                        hostShadow: hostCS.boxShadow,
                                        hostBlur: hostCS.backdropFilter || "none",
                                        innerRadius: bgCS ? bgCS.borderTopLeftRadius : "",
                                        innerShadow: bgCS ? bgCS.boxShadow : "",
                                      };
                                    } else if (handoff || handoffHost) {
                                      const hCS = getComputedStyle(handoff || handoffHost);
                                      const hhCS = handoffHost ? getComputedStyle(handoffHost) : null;
                                      searchInfo = {
                                        kind: "handoff",
                                        hasHandoffHost: Boolean(hhCS),
                                        hostBg: hhCS ? hhCS.backgroundColor : "",
                                        hostBorderStyle: hhCS ? hhCS.borderTopStyle : "",
                                        hostBorderWidth: hhCS ? hhCS.borderTopWidth : "",
                                        hostShadow: hhCS ? hhCS.boxShadow : "",
                                        innerRadius: handoff ? hCS.borderTopLeftRadius : (hhCS?.getPropertyValue("--content-search-handoff-ui-border-radius")?.trim() || ""),
                                        innerShadow: handoff ? hCS.boxShadow : (hhCS?.getPropertyValue("--box-shadow-level-3")?.trim() || ""),
                                      };
                                    }
                                  } finally {
                                    if (tempMount) tempMount.remove();
                                  }
                                  const addBtn = document.querySelector(".loom-nt-link-add");
                                  const addTile = document.querySelector(".loom-nt-link-add-tile");
                                  const addBtnCS = getComputedStyle(addBtn);
                                  const tileCS = getComputedStyle(addTile);
                                  done({
                                    ok: true,
                                    bgImg: bodyCS.backgroundImage || "",
                                    beforeBgImg: beforeCS.backgroundImage || "none",
                                    searchInfo,
                                    addBtnBorderStyle: addBtnCS.borderTopStyle,
                                    addBtnBorderWidth: addBtnCS.borderTopWidth,
                                    tileBorderStyle: tileCS.borderTopStyle,
                                    tileBorderWidth: tileCS.borderTopWidth,
                                    tileBorderColor: tileCS.borderTopColor,
                                  });
                                }, 140);
                                return;
                              }
                              if (Date.now() > deadline) {
                                done({
                                  ok: false,
                                  err: `Timeout waiting for mood=${mood}, curMood=${root?.getAttribute("data-loom-mood")}, backdrop=${root?.getAttribute("data-loom-nt-backdrop")}, search=${root?.getAttribute("data-loom-nt-search-style")}`,
                                });
                                return;
                              }
                              setTimeout(poll, 80);
                            }
                            poll();
                            """,
                            "args": [mood],
                            "scriptTimeout": 9000,
                        },
                    )["value"]
                    if not res.get("ok"):
                        raise AssertionError(res.get("err"))
                    return res

                for mood in ("obsidian", "alabaster", "contrast-light"):
                    r = inspect_newtab_mood(mood)
                    assert "linear-gradient" in r["bgImg"], f"{mood} grid missing linear-gradient: {r['bgImg']}"
                    if mood == "obsidian":
                        assert "255, 255, 255" in r["bgImg"], f"obsidian grid missing bright white contrast: {r['bgImg']}"
                    else:
                        assert "255, 255, 255" not in r["bgImg"] and ("15, 23, 42" in r["bgImg"] or "10, 13, 20" in r["bgImg"]), f"{mood} light grid missing dark slate lines: {r['bgImg']}"
                    assert r["beforeBgImg"] == "none", f"{mood} unexpectedly styled body::before: {r['beforeBgImg']}"

                ala = inspect_newtab_mood("alabaster")
                si = ala["searchInfo"]
                assert si is not None, "Missing search bar element on about:newtab"
                if si["kind"].startswith("moz-urlbar"):
                    assert si["hostBg"] in ("rgba(0, 0, 0, 0)", "transparent"), f"Light pill moz-urlbar host not transparent: {si}"
                    assert si["hostBorderStyle"] == "none" or float(si["hostBorderWidth"].rstrip("px") or 0) == 0, f"Light pill moz-urlbar host has border: {si}"
                    assert si["hostShadow"] == "none" and si["hostBlur"] == "none", f"Light pill moz-urlbar host leaked shadow/blur: {si}"
                    assert float(si["innerRadius"].rstrip("px") or 0) >= 20 and si["innerShadow"] != "none", f"Light pill .urlbar-background invalid: {si}"
                else:
                    if si.get("hasHandoffHost"):
                        assert si["hostBg"] in ("rgba(0, 0, 0, 0)", "transparent"), f"Light handoff host not transparent: {si}"
                        assert si["hostBorderStyle"] == "none" or float(si["hostBorderWidth"].rstrip("px") or 0) == 0, f"Light handoff host has border: {si}"
                        assert si["hostShadow"] == "none", f"Light handoff host leaked shadow: {si}"
                    assert float(si["innerRadius"].rstrip("px") or 0) >= 20 and si["innerShadow"] != "none", f"Light pill handoff invalid: {si}"

                # Verify alabaster + perf="ultra" clears focused moz-urlbar .urlbar-background box-shadow while preserving :focus-visible outline
                client.exec_chrome(
                    """
                    Services.prefs.setStringPref("loom.ui.mood", "alabaster");
                    Services.prefs.setStringPref("loom.perf.mode", "ultra");
                    """
                )
                client.set_context("content")
                ultra_res = client.cmd(
                    "WebDriver:ExecuteAsyncScript",
                    {
                        "script": """
                        const done = arguments[arguments.length - 1];
                        try { window.dispatchEvent(new Event("focus")); } catch {}
                        const deadline = Date.now() + 7000;
                        function poll() {
                          const root = document.documentElement;
                          if (
                            document.readyState === "complete" &&
                            root.getAttribute("data-loom-mood") === "alabaster" &&
                            root.getAttribute("data-loom-perf") === "ultra"
                          ) {
                            setTimeout(() => {
                              let urlbar = document.querySelector(".search-wrapper moz-urlbar");
                              let tempMount = null;
                              if (!urlbar) {
                                const rootNode = document.getElementById("root") || document.body;
                                tempMount = document.createElement("div");
                                tempMount.className = "search-wrapper";
                                const innerWrap = document.createElement("div");
                                innerWrap.className = "search-inner-wrapper";
                                const mockUrlbar = document.createElement("moz-urlbar");
                                const mockBg = document.createElement("div");
                                mockBg.className = "urlbar-background";
                                mockBg.style.minHeight = "50px";
                                const mockInput = document.createElement("input");
                                mockInput.className = "urlbar-input";
                                mockInput.type = "text";
                                mockUrlbar.appendChild(mockBg);
                                mockUrlbar.appendChild(mockInput);
                                innerWrap.appendChild(mockUrlbar);
                                tempMount.appendChild(innerWrap);
                                rootNode.appendChild(tempMount);
                                urlbar = mockUrlbar;
                              }
                              const hadFocused = urlbar.hasAttribute("focused");
                              const prevActive = document.activeElement;
                              try {
                                const innerBg = urlbar.querySelector(".urlbar-background") || urlbar.shadowRoot?.querySelector(".urlbar-background");
                                const focusTarget = urlbar.querySelector("input, .urlbar-input") || urlbar.shadowRoot?.querySelector("input, .urlbar-input") || urlbar;
                                urlbar.setAttribute("focused", "true");
                                try {
                                  focusTarget.focus({ focusVisible: true });
                                } catch {
                                  focusTarget.focus();
                                }
                                const bgCS = innerBg ? getComputedStyle(innerBg) : null;
                                done({
                                  ok: Boolean(innerBg),
                                  kind: tempMount ? "moz-urlbar(css-probe)" : "moz-urlbar",
                                  hasFocusVisible: Boolean(urlbar.matches(":has(:focus-visible)") || focusTarget.matches(":focus-visible")),
                                  boxShadow: bgCS ? bgCS.boxShadow : "",
                                  outlineStyle: bgCS ? bgCS.outlineStyle : "",
                                  outlineWidth: bgCS ? bgCS.outlineWidth : "",
                                });
                              } finally {
                                if (!hadFocused) urlbar.removeAttribute("focused");
                                try {
                                  if (prevActive && typeof prevActive.focus === "function" && prevActive !== document.body) {
                                    prevActive.focus();
                                  } else {
                                    document.activeElement?.blur?.();
                                  }
                                } catch {}
                                if (tempMount) tempMount.remove();
                              }
                            }, 140);
                            return;
                          }
                          if (Date.now() > deadline) {
                            done({
                              ok: false,
                              err: `Timeout waiting for alabaster+ultra: mood=${root?.getAttribute("data-loom-mood")}, perf=${root?.getAttribute("data-loom-perf")}`,
                            });
                            return;
                          }
                          setTimeout(poll, 80);
                        }
                        poll();
                        """,
                        "args": [],
                        "scriptTimeout": 9000,
                    },
                )["value"]
                assert ultra_res.get("ok"), f"alabaster+ultra moz-urlbar probe failed: {ultra_res}"
                assert ultra_res.get("hasFocusVisible"), f"Expected :focus-visible on focused moz-urlbar input: {ultra_res}"
                assert ultra_res["boxShadow"] == "none", f"alabaster+ultra focused moz-urlbar .urlbar-background leaked box-shadow: {ultra_res}"
                assert ultra_res["outlineStyle"] != "none" and float(ultra_res["outlineWidth"].rstrip("px") or 0) >= 1, (
                    f"alabaster+ultra :focus-visible missing visible outline on .urlbar-background: {ultra_res}"
                )

                assert ala["addBtnBorderStyle"] == "none" or float(ala["addBtnBorderWidth"].rstrip("px") or 0) == 0, f".loom-nt-link-add outer button has border: {ala}"
                assert ala["tileBorderStyle"] == "dashed" and float(ala["tileBorderWidth"].rstrip("px") or 0) >= 1, f".loom-nt-link-add-tile missing dashed border: {ala}"
                import re
                m = re.search(r"rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)", ala["tileBorderColor"])
                assert m and int(m.group(1)) < 120 and int(m.group(2)) < 120 and int(m.group(3)) < 120, f"Light + Add tile border too pale: {ala['tileBorderColor']}"

                return f"grids(obs/ala/hcl)=OK, pill={si['kind']}(r={si['innerRadius']}), addTile={ala['tileBorderColor']}"
            finally:
                client.exec_chrome(
                    """
                    const [prev] = arguments;
                    Services.prefs.setStringPref("loom.newtab.backdrop", prev.backdrop);
                    Services.prefs.setStringPref("loom.newtab.searchStyle", prev.searchStyle);
                    Services.prefs.setStringPref("loom.ui.mood", prev.mood);
                    Services.prefs.setStringPref("loom.perf.mode", prev.perf);
                    """,
                    [prev_prefs],
                )
                client.close_current_web_tab(orig_handle)

        run_test("New Tab Dark & Light Technical Grid, Pill Search Host Transparency & + Add Tile", test_newtab_dark_light_grid_pill_addtile)

        # TEST 25: Light Theme Sidebar Ambient Tint & Polarity-Aware colorCache Switch
        def test_light_ambient_tint_and_polarity_cache():
            orig_handle = client.open_web_tab(base_url + "/ambient-red")
            try:
                res = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const chromeRoot = win.document.documentElement;
                    const tab = win.gBrowser.selectedTab;
                    const prevMood = Services.prefs.getStringPref("loom.ui.mood", "obsidian");
                    const prevEnabled = Services.prefs.getBoolPref("loom.ui.ambientTint.enabled", true);
                    const prevInt = Services.prefs.getStringPref("loom.ui.ambientTint.intensity", "subtle");
                    try {
                      Services.prefs.setBoolPref("loom.ui.ambientTint.enabled", true);
                      Services.prefs.setStringPref("loom.ui.ambientTint.intensity", "balanced");
                      Services.prefs.setStringPref("loom.ui.mood", "obsidian");

                      // Wait for favicon image or ambient RGB to settle
                      const deadline = Date.now() + 4500;
                      while (Date.now() < deadline && !tab.image) {
                        await new Promise(r => win.setTimeout(r, 80));
                      }
                      await new Promise(r => win.setTimeout(r, 250));

                      const rgbSum = s => s.split(",").reduce((a, x) => a + Number(x.trim()), 0);
                      const darkRgb = chromeRoot.style.getPropertyValue("--loom-ambient-rgb").trim();
                      if (!darkRgb) throw new Error("Missing --loom-ambient-rgb on obsidian");

                      // Switch to light mood -> polarity cache must re-normalize immediately
                      Services.prefs.setStringPref("loom.ui.mood", "alabaster");
                      await new Promise(r => win.setTimeout(r, 220));
                      const lightRgb = chromeRoot.style.getPropertyValue("--loom-ambient-rgb").trim();
                      const lightSidebarAlpha = parseFloat(win.getComputedStyle(chromeRoot).getPropertyValue("--loom-ambient-sidebar-alpha"));
                      if (!lightRgb || lightRgb === darkRgb) {
                        throw new Error(`Ambient RGB did not adapt on light polarity switch: dark=${darkRgb}, light=${lightRgb}`);
                      }
                      if (rgbSum(lightRgb) >= rgbSum(darkRgb)) {
                        throw new Error(`Light ambient RGB not deeper than dark pastel: dark=${darkRgb}, light=${lightRgb}`);
                      }
                      if (!(lightSidebarAlpha >= 0.095 && lightSidebarAlpha <= 0.22)) {
                        throw new Error(`Unexpected light sidebar ambient alpha: ${lightSidebarAlpha}`);
                      }

                      // High-contrast moods lock sidebar ambient alpha to 0
                      for (const hc of ["contrast-light", "contrast-dark"]) {
                        Services.prefs.setStringPref("loom.ui.mood", hc);
                        const a = win.getComputedStyle(chromeRoot).getPropertyValue("--loom-ambient-sidebar-alpha").trim();
                        if (a !== "0") {
                          throw new Error(`${hc} failed to lock --loom-ambient-sidebar-alpha to 0: ${a}`);
                        }
                      }

                      // Switch back to obsidian -> must revert to darkRgb cleanly from raw cache
                      Services.prefs.setStringPref("loom.ui.mood", "obsidian");
                      await new Promise(r => win.setTimeout(r, 220));
                      const backDarkRgb = chromeRoot.style.getPropertyValue("--loom-ambient-rgb").trim();
                      if (backDarkRgb !== darkRgb) {
                        throw new Error(`Switching back to obsidian did not restore darkRgb: expected ${darkRgb}, got ${backDarkRgb}`);
                      }
                      return { darkRgb, lightRgb, lightSidebarAlpha, hasIcon: Boolean(tab.image) };
                    } finally {
                      Services.prefs.setStringPref("loom.ui.mood", prevMood);
                      Services.prefs.setBoolPref("loom.ui.ambientTint.enabled", prevEnabled);
                      Services.prefs.setStringPref("loom.ui.ambientTint.intensity", prevInt);
                    }
                    """
                )
                return f"dark={res['darkRgb']}, light={res['lightRgb']}, sbAlpha={res['lightSidebarAlpha']}, favicon={res['hasIcon']}"
            finally:
                client.close_current_web_tab(orig_handle)

        run_test("Light Theme Sidebar Ambient Tint & Polarity-Aware colorCache Switch", test_light_ambient_tint_and_polarity_cache)

        # TEST 26: Website Theme Auto-Sync, Legacy Pref Normalization & Downloads/Places Light Polarity
        def test_website_theme_autosync_legacy_migration_and_surfaces():
            orig_handle = client.open_web_tab("about:newtab", trusted=True)
            prev = client.exec_chrome(
                """
                return {
                  mood: Services.prefs.getStringPref("loom.ui.mood", "obsidian"),
                  accent: Services.prefs.getStringPref("loom.ui.accent", "mono"),
                  perf: Services.prefs.getStringPref("loom.perf.mode", "normal"),
                  autoSync: Services.prefs.getBoolPref("loom.ui.websiteThemeAutoSync", true),
                  contentOverride: Services.prefs.getIntPref("layout.css.prefers-color-scheme.content-override", 0),
                };
                """
            )
            try:
                res = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const chromeRoot = win.document.documentElement;
                    const parseLum = (str) => {
                      const s = String(str || "").trim();
                      if (s.startsWith("#")) {
                        const h = s.slice(1);
                        const full = h.length === 3 ? h.split("").map(c => c + c).join("") : h.slice(0, 6);
                        const [r, g, b] = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16));
                        return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
                      }
                      const m = s.match(/rgba?\\(\\s*(\\d+(?:\\.\\d+)?)\\s*,\\s*(\\d+(?:\\.\\d+)?)\\s*,\\s*(\\d+(?:\\.\\d+)?)/i);
                      if (!m) return null;
                      return (0.2126 * Number(m[1]) + 0.7152 * Number(m[2]) + 0.0722 * Number(m[3])) / 255;
                    };

                    let dlTab = null;
                    let placesTab = null;
                    try {
                      // 1. Website Theme Auto-Sync ON/OFF
                      Services.prefs.setBoolPref("loom.ui.websiteThemeAutoSync", true);
                      Services.prefs.setStringPref("loom.ui.mood", "alabaster");
                      if (Services.prefs.getIntPref("layout.css.prefers-color-scheme.content-override", -1) !== 1) {
                        throw new Error("Auto-sync did not set content-override=1 on alabaster");
                      }
                      Services.prefs.setStringPref("loom.ui.mood", "obsidian");
                      if (Services.prefs.getIntPref("layout.css.prefers-color-scheme.content-override", -1) !== 0) {
                        throw new Error("Auto-sync did not set content-override=0 on obsidian");
                      }
                      Services.prefs.setBoolPref("loom.ui.websiteThemeAutoSync", false);
                      Services.prefs.setIntPref("layout.css.prefers-color-scheme.content-override", 2);
                      Services.prefs.setStringPref("loom.ui.mood", "sage");
                      if (Services.prefs.getIntPref("layout.css.prefers-color-scheme.content-override", -1) !== 2) {
                        throw new Error("Manual Auto(2) was clobbered when websiteThemeAutoSync=false");
                      }
                      Services.prefs.setBoolPref("loom.ui.websiteThemeAutoSync", true);
                      if (Services.prefs.getIntPref("layout.css.prefers-color-scheme.content-override", -1) !== 1) {
                        throw new Error("Re-enabling websiteThemeAutoSync did not sync sage->1");
                      }

                      // 2. Open about:downloads (selected so it loads immediately) and verify malformed pref normalization
                      dlTab = win.gBrowser.addTrustedTab("about:downloads");
                      win.gBrowser.selectedTab = dlTab;
                      const waitDl = async () => {
                        const deadline = Date.now() + 8000;
                        while (Date.now() < deadline) {
                          const d = dlTab.linkedBrowser.contentDocument;
                          if (d && d.readyState === "complete" && d.getElementById("downloadsListBox")) return d;
                          await new Promise(r => win.setTimeout(r, 80));
                        }
                        throw new Error("about:downloads timed out");
                      };
                      const dlDoc = await waitDl();

                      Services.prefs.setStringPref("loom.ui.mood", "undefined");
                      Services.prefs.setStringPref("loom.ui.accent", "null");
                      Services.prefs.setStringPref("loom.perf.mode", "weird-tier");
                      await new Promise(r => win.setTimeout(r, 180));

                      for (const [ctxName, rootEl] of [
                        ["chrome", chromeRoot],
                        ["about:downloads", dlDoc.documentElement],
                      ]) {
                        if (
                          rootEl.getAttribute("data-loom-mood") !== "obsidian" ||
                          rootEl.getAttribute("data-loom-accent") !== "mono" ||
                          rootEl.getAttribute("data-loom-perf") !== "normal"
                        ) {
                          throw new Error(`${ctxName} failed malformed pref normalization: mood=${rootEl.getAttribute("data-loom-mood")}, accent=${rootEl.getAttribute("data-loom-accent")}, perf=${rootEl.getAttribute("data-loom-perf")}`);
                        }
                      }

                      // Legacy "light" alias -> "alabaster" + about:downloads light polarity
                      Services.prefs.setStringPref("loom.ui.mood", "  light ");
                      await new Promise(r => win.setTimeout(r, 200));
                      if (dlDoc.documentElement.getAttribute("data-loom-mood") !== "alabaster") {
                        throw new Error("about:downloads did not normalize '  light ' -> 'alabaster'");
                      }
                      const dlCS = dlDoc.defaultView.getComputedStyle(dlDoc.documentElement);
                      const dlBgLight = dlCS.backgroundColor;
                      if (dlCS.colorScheme !== "light" || parseLum(dlBgLight) < 0.85 || parseLum(dlCS.color) > 0.15) {
                        throw new Error(`about:downloads light polarity failed: scheme=${dlCS.colorScheme}, bg=${dlBgLight}, fg=${dlCS.color}`);
                      }

                      // 3. Places Bookmarks & History Sidebars (places/sidebar.css) light polarity under alabaster
                      let sbBg = "";
                      for (const sidebarUrl of [
                        "chrome://browser/content/places/bookmarksSidebar.xhtml",
                        "chrome://browser/content/places/historySidebar.xhtml",
                      ]) {
                        placesTab = win.gBrowser.addTrustedTab(sidebarUrl);
                        win.gBrowser.selectedTab = placesTab;
                        let sbPanel = null;
                        let sbWin = null;
                        const sbDeadline = Date.now() + 6000;
                        while (Date.now() < sbDeadline) {
                          const sbDoc = placesTab.linkedBrowser.contentDocument;
                          const p = sbDoc?.querySelector(".sidebar-panel");
                          if (sbDoc && sbDoc.readyState === "complete" && p) {
                            sbPanel = p;
                            sbWin = sbDoc.defaultView;
                            break;
                          }
                          await new Promise(r => win.setTimeout(r, 80));
                        }
                        if (!sbPanel) throw new Error(`Places sidebar did not load: ${sidebarUrl}`);
                        const sbPanelCS = sbWin.getComputedStyle(sbPanel);
                        if (parseLum(sbPanelCS.backgroundColor) < 0.85 || parseLum(sbPanelCS.color) > 0.15) {
                          throw new Error(`Places sidebar stayed dark under alabaster (${sidebarUrl}): bg=${sbPanelCS.backgroundColor}, fg=${sbPanelCS.color}`);
                        }
                        sbBg = sbPanelCS.backgroundColor;
                        win.gBrowser.removeTab(placesTab);
                        placesTab = null;
                      }

                      // 4. Revamped sidebar (sidebar-bookmarks.html + browser/components/sidebar/sidebar.css)
                      //    Verify dark readable text & colorScheme=light under alabaster, and light text & dark scheme under obsidian
                      const prevUpdatedBm = Services.prefs.getBoolPref("sidebar.updatedBookmarks.enabled", true);
                      try {
                        Services.prefs.setStringPref("loom.ui.mood", "alabaster");
                        Services.prefs.setBoolPref("sidebar.updatedBookmarks.enabled", true);
                        await win.SidebarController.show("viewBookmarksSidebar");
                        const scDeadline = Date.now() + 5000;
                        let scDoc = null;
                        while (Date.now() < scDeadline) {
                          const d = win.document.getElementById("sidebar")?.contentDocument;
                          if (d && d.URL && d.URL !== "about:blank" && d.readyState === "complete" && d.documentElement) {
                            scDoc = d;
                            break;
                          }
                          await new Promise(r => win.setTimeout(r, 80));
                        }
                        if (!scDoc) throw new Error("Revamped sidebar-bookmarks.html did not load");

                        const sbBox = win.document.getElementById("sidebar-box");
                        const sbBoxBg = sbBox ? win.getComputedStyle(sbBox).backgroundColor : "";
                        const scLightCS = scDoc.defaultView.getComputedStyle(scDoc.documentElement);
                        const scLightTextVar = scLightCS.getPropertyValue("--sidebar-text-color").trim();
                        if (
                          scLightCS.colorScheme !== "light" ||
                          parseLum(sbBoxBg) < 0.85 ||
                          parseLum(scLightCS.color) > 0.25 ||
                          parseLum(scLightTextVar) > 0.25
                        ) {
                          throw new Error(`Revamped sidebar stayed dark/white-text under alabaster: scheme=${scLightCS.colorScheme}, boxBg=${sbBoxBg}, color=${scLightCS.color}, var=${scLightTextVar}, url=${scDoc.URL}`);
                        }

                        // Switch to obsidian -> revamped sidebar must flip to dark scheme & light text
                        Services.prefs.setStringPref("loom.ui.mood", "obsidian");
                        await new Promise(r => win.setTimeout(r, 150));
                        const scDarkCS = scDoc.defaultView.getComputedStyle(scDoc.documentElement);
                        const scDarkTextVar = scDarkCS.getPropertyValue("--sidebar-text-color").trim();
                        if (
                          scDarkCS.colorScheme !== "dark" ||
                          parseLum(scDarkCS.color) < 0.75 ||
                          parseLum(scDarkTextVar) < 0.75
                        ) {
                          throw new Error(`Revamped sidebar did not flip to light text under obsidian: scheme=${scDarkCS.colorScheme}, color=${scDarkCS.color}, var=${scDarkTextVar}`);
                        }
                      } finally {
                        win.SidebarController.hide();
                        Services.prefs.setBoolPref("sidebar.updatedBookmarks.enabled", prevUpdatedBm);
                      }

                      return { dlBg: dlBgLight, sbBg };
                    } finally {
                      try { win.SidebarController.hide(); } catch {}
                      if (placesTab) win.gBrowser.removeTab(placesTab);
                      if (dlTab) win.gBrowser.removeTab(dlTab);
                    }
                    """
                )

                # Also verify about:newtab normalizes malformed/legacy prefs in its privilegedabout content process.
                # Seed non-default valid prefs first so the transition back to obsidian/mono/normal is genuine.
                client.exec_chrome(
                    """
                    Services.prefs.setStringPref("loom.ui.mood", "sage");
                    Services.prefs.setStringPref("loom.ui.accent", "cobalt");
                    Services.prefs.setStringPref("loom.perf.mode", "quality");
                    """
                )
                client.set_context("content")
                nt_seed_res = client.cmd(
                    "WebDriver:ExecuteAsyncScript",
                    {
                        "script": """
                        const done = arguments[arguments.length - 1];
                        try { window.dispatchEvent(new Event("focus")); } catch {}
                        const deadline = Date.now() + 6000;
                        function poll() {
                          const r = document.documentElement;
                          if (
                            r.getAttribute("data-loom-mood") === "sage" &&
                            r.getAttribute("data-loom-accent") === "cobalt" &&
                            r.getAttribute("data-loom-perf") === "quality"
                          ) {
                            done({ ok: true });
                            return;
                          }
                          if (Date.now() > deadline) {
                            done({ ok: false, mood: r.getAttribute("data-loom-mood"), accent: r.getAttribute("data-loom-accent"), perf: r.getAttribute("data-loom-perf") });
                            return;
                          }
                          setTimeout(poll, 80);
                        }
                        poll();
                        """,
                        "args": [],
                        "scriptTimeout": 7000,
                    },
                )["value"]
                assert nt_seed_res.get("ok"), f"about:newtab failed to reflect sage/cobalt/quality before malformed pref test: {nt_seed_res}"

                client.exec_chrome(
                    """
                    Services.prefs.setStringPref("loom.ui.mood", "undefined");
                    Services.prefs.setStringPref("loom.ui.accent", "null");
                    Services.prefs.setStringPref("loom.perf.mode", "weird-tier");
                    """
                )
                client.set_context("content")
                nt_res = client.cmd(
                    "WebDriver:ExecuteAsyncScript",
                    {
                        "script": """
                        const done = arguments[arguments.length - 1];
                        try { window.dispatchEvent(new Event("focus")); } catch {}
                        const deadline = Date.now() + 6000;
                        function poll() {
                          const r = document.documentElement;
                          if (
                            r.getAttribute("data-loom-mood") === "obsidian" &&
                            r.getAttribute("data-loom-accent") === "mono" &&
                            r.getAttribute("data-loom-perf") === "normal"
                          ) {
                            done({ ok: true });
                            return;
                          }
                          if (Date.now() > deadline) {
                            done({ ok: false, mood: r.getAttribute("data-loom-mood"), accent: r.getAttribute("data-loom-accent"), perf: r.getAttribute("data-loom-perf") });
                            return;
                          }
                          setTimeout(poll, 80);
                        }
                        poll();
                        """,
                        "args": [],
                        "scriptTimeout": 7000,
                    },
                )["value"]
                assert nt_res.get("ok"), f"about:newtab malformed pref normalization failed: {nt_res}"

                return f"autoSync+legacyNorm(chrome+dl+nt)=OK, downloadsBg={res['dlBg']}, placesBg={res['sbBg']}"
            finally:
                client.exec_chrome(
                    """
                    const [prev] = arguments;
                    Services.prefs.setStringPref("loom.ui.mood", prev.mood);
                    Services.prefs.setStringPref("loom.ui.accent", prev.accent);
                    Services.prefs.setStringPref("loom.perf.mode", prev.perf);
                    Services.prefs.setBoolPref("loom.ui.websiteThemeAutoSync", prev.autoSync);
                    Services.prefs.setIntPref("layout.css.prefers-color-scheme.content-override", prev.contentOverride);
                    """,
                    [prev],
                )
                client.close_current_web_tab(orig_handle)

        run_test("Website Theme Auto-Sync, Legacy Normalization & Downloads/Places Light Polarity", test_website_theme_autosync_legacy_migration_and_surfaces)

        # TEST 26: Technical Grid repeat, 7 Atmospheres, Local Data-URI Wallpaper & Loom SessionRestore
        def test_beta_atmospheres_local_wallpaper_and_sessionrestore():
            client.exec_chrome(
                """
                Services.prefs.setStringPref("loom.ui.mood", "obsidian");
                Services.prefs.setStringPref("loom.newtab.backdrop", "grid");
                """
            )
            orig_handle = client.open_web_tab("about:newtab")
            try:
                client.set_context("content")
                time.sleep(0.5)
                grid_info = client.cmd(
                    "WebDriver:ExecuteScript",
                    {
                        "script": """
                        const cs = getComputedStyle(document.body);
                        return {
                          backdrop: document.documentElement.getAttribute("data-loom-nt-backdrop"),
                          repeat: cs.backgroundRepeat,
                          bgImg: cs.backgroundImage,
                        };
                        """
                    },
                )["value"]
                if grid_info["backdrop"] != "grid" or "repeat" not in grid_info["repeat"] or grid_info["repeat"] == "no-repeat":
                    raise AssertionError(f"Technical Grid failed to repeat: {grid_info}")

                # Test Dot Matrix (dots), Soft Glow (aurora) & Local Base64 Data-URI Wallpaper
                for bd in ("dots", "aurora"):
                    client.exec_chrome(f'Services.prefs.setStringPref("loom.newtab.backdrop", "{bd}");')
                    client.set_context("content")
                    client.cmd("WebDriver:Navigate", {"url": "about:newtab"})
                    time.sleep(0.4)
                    bd_val = client.cmd(
                        "WebDriver:ExecuteScript",
                        {"script": 'return document.documentElement.getAttribute("data-loom-nt-backdrop");'},
                    )["value"]
                    if bd_val != bd:
                        raise AssertionError(f"Atmosphere {bd} did not apply: got {bd_val}")

                data_uri = f"data:image/png;base64,{_RED_PNG_B64}"
                client.exec_chrome(
                    f"""
                    Services.prefs.setStringPref("loom.newtab.wallpaperUrl", "{data_uri}");
                    Services.prefs.setStringPref("loom.newtab.backdrop", "custom");
                    """
                )
                client.set_context("content")
                client.cmd("WebDriver:Navigate", {"url": "about:newtab"})
                time.sleep(0.4)
                wall_info = client.cmd(
                    "WebDriver:ExecuteScript",
                    {
                        "script": """
                        return {
                          backdrop: document.documentElement.getAttribute("data-loom-nt-backdrop"),
                          wallVar: document.documentElement.style.getPropertyValue("--loom-nt-wallpaper"),
                        };
                        """
                    },
                )["value"]
                if wall_info["backdrop"] != "custom" or "data:image/png;base64," not in wall_info["wallVar"]:
                    raise AssertionError(f"Local data-URI wallpaper did not apply: {wall_info}")

                # Also verify profile-folder local wallpaper gallery -> Loom:ReadWallpaperMedia IPC -> blob: URL
                client.exec_chrome(
                    f"""
                    const dir = PathUtils.join(PathUtils.profileDir, "loom-wallpapers");
                    await IOUtils.makeDirectory(dir, {{ ignoreExisting: true }});
                    const raw = atob("{_RED_PNG_B64}");
                    const bytes = new Uint8Array(raw.length);
                    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
                    await IOUtils.write(PathUtils.join(dir, "wp_test01.png"), bytes);
                    const gallery = [{{ id: "wp_test01", name: "test.png", type: "image", mime: "image/png", file: "wp_test01.png" }}];
                    Services.prefs.setStringPref("loom.newtab.wallpaperUrl", "");
                    Services.prefs.setStringPref("loom.newtab.wallpaperGallery", JSON.stringify(gallery));
                    Services.prefs.setStringPref("loom.newtab.wallpaperActiveId", "wp_test01");
                    Services.prefs.setStringPref("loom.newtab.backdrop", "custom");
                    """
                )
                client.set_context("content")
                client.cmd("WebDriver:Navigate", {"url": "about:newtab"})
                blob_wall = ""
                for _ in range(25):
                    blob_wall = client.cmd(
                        "WebDriver:ExecuteScript",
                        {"script": 'return document.documentElement.style.getPropertyValue("--loom-nt-wallpaper");'},
                    )["value"]
                    if "blob:" in str(blob_wall):
                        break
                    time.sleep(0.12)
                if "blob:" not in str(blob_wall):
                    raise AssertionError(f"Local gallery wallpaper IPC did not produce blob: URL: {blob_wall}")

                # Verify Loom-branded about:sessionrestore in dark & light themes + Beta badges in Studio
                sr_res = client.exec_chrome(
                    """
                    const win = Services.wm.getMostRecentWindow("navigator:browser");
                    const srTab = win.gBrowser.addTrustedTab("about:sessionrestore");
                    win.gBrowser.selectedTab = srTab;
                    try {
                      let doc = null;
                      const deadline = Date.now() + 6000;
                      while (Date.now() < deadline) {
                        const d = srTab.linkedBrowser.contentDocument;
                        if (d && d.readyState === "complete" && d.querySelector(".loom-sr-brand")) {
                          doc = d;
                          break;
                        }
                        await new Promise(r => win.setTimeout(r, 80));
                      }
                      if (!doc) throw new Error("about:sessionrestore missing .loom-sr-brand");
                      const brandName = doc.querySelector(".loom-sr-brand-name")?.textContent?.trim() || "";
                      const darkScheme = doc.defaultView.getComputedStyle(doc.documentElement).colorScheme;
                      Services.prefs.setStringPref("loom.ui.mood", "alabaster");
                      await new Promise(r => win.setTimeout(r, 150));
                      const lightScheme = doc.defaultView.getComputedStyle(doc.documentElement).colorScheme;
                      if (brandName !== "Loom" || darkScheme !== "dark" || lightScheme !== "light") {
                        throw new Error(`about:sessionrestore mismatch: brand=${brandName}, dark=${darkScheme}, light=${lightScheme}`);
                      }
                      // Verify About -> "Security & Privacy Rules" button opens #loom-legal-section + 4 legal tabs + telemetry-off parity
                      const prefTab = win.gBrowser.addTrustedTab("about:preferences#loom");
                      win.gBrowser.selectedTab = prefTab;
                      let legalTabsCount = 0;
                      try {
                        let pDoc = null;
                        const pDeadline = Date.now() + 6000;
                        while (Date.now() < pDeadline) {
                          const d = prefTab.linkedBrowser.contentDocument;
                          if (d && d.getElementById("loom-about-privacy-btn")) {
                            pDoc = d;
                            break;
                          }
                          await new Promise(r => win.setTimeout(r, 80));
                        }
                        if (!pDoc) throw new Error("about:preferences#loom missing #loom-about-privacy-btn");
                        pDoc.getElementById("loom-tab-about")?.click();
                        await new Promise(r => win.setTimeout(r, 80));
                        pDoc.getElementById("loom-about-privacy-btn").click();
                        await new Promise(r => win.setTimeout(r, 120));
                        const legalSec = pDoc.getElementById("loom-legal-section");
                        const tabs = legalSec ? legalSec.querySelectorAll(".loom-legal-tab") : [];
                        legalTabsCount = tabs.length;
                        if (!legalSec || legalTabsCount !== 4) {
                          throw new Error(`Legal section missing or wrong tab count: ${legalTabsCount}`);
                        }
                        const docBox = legalSec.querySelector(".loom-legal-doc");
                        tabs[2].click(); // EULA
                        if (!docBox?.textContent || docBox.textContent.length < 40) {
                          throw new Error("Legal doc box did not update on tab click");
                        }
                        if (
                          Services.prefs.getBoolPref("datareporting.policy.dataSubmissionEnabled", true) !== false ||
                          Services.prefs.getBoolPref("toolkit.telemetry.unified", true) !== false
                        ) {
                          throw new Error("Telemetry parity failed: pref claims disabled but runtime pref is true");
                        }
                      } finally {
                        win.gBrowser.removeTab(prefTab);
                      }

                      return { brandName, darkScheme, lightScheme, legalTabsCount };
                    } finally {
                      Services.prefs.setStringPref("loom.ui.mood", "obsidian");
                      Services.prefs.setStringPref("loom.newtab.backdrop", "vignette");
                      Services.prefs.setStringPref("loom.newtab.wallpaperUrl", "");
                      Services.prefs.setStringPref("loom.newtab.wallpaperGallery", "[]");
                      Services.prefs.setStringPref("loom.newtab.wallpaperActiveId", "");
                      win.gBrowser.removeTab(srTab);
                    }
                    """
                )
                return f"gridRepeat=OK, dots+aurora+localGalleryBlobIPC=OK, sessionRestore={sr_res['brandName']}({sr_res['darkScheme']}/{sr_res['lightScheme']})"
            finally:
                client.close_current_web_tab(orig_handle)

        run_test("Beta: Grid Repeat, 7 Atmospheres, Local Wallpaper & Loom SessionRestore", test_beta_atmospheres_local_wallpaper_and_sessionrestore)

        # TEST 27: Check Browser Console for any Loom JS errors (errorFlag is 0x0 in nsIScriptError!)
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
