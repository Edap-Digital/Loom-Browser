#!/usr/bin/env node
/**
 * Loom Browser Automated Unit, i18n, CSS & Security Test Suite — by Edap Digital
 *
 * Verifies:
 * 1. loom-i18n.mjs dictionary parity (en-US vs tr), zero duplicates, placeholder parity,
 *    prototype-pollution safety, single-pass interpolation, locale normalization, OS shortcuts
 * 2. Clean Copy tracking stripper (preserves YouTube t=, WordPress s=, GitHub ref=, presigned URLs)
 * 3. Site Boosts CSS breakout validator (rejects unbalanced braces, @-moz-document, @import)
 * 4. URL / Wallpaper / Quick Link / Space homeUrl security validators
 * 5. Zero innerHTML usage across all Loom privileged/content JS/MJS files
 * 6. Zero undeclared CSS namespaces or dead legacy panel/urlbar selectors in Loom CSS
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const FF = path.join(ROOT, "firefox");
const OVERLAY = path.join(ROOT, "overlay");
const PATCH_PATH = path.join(ROOT, "patches", "loom.patch");
const HAS_FF = fs.existsSync(path.join(FF, "browser", "base", "content", "loom-i18n.mjs"));
const LOOM_SRC_ROOT = HAS_FF ? FF : OVERLAY;
const PATCH_TEXT = fs.existsSync(PATCH_PATH) ? fs.readFileSync(PATCH_PATH, "utf8") : "";

function readLoomFile(rel) {
  return fs.readFileSync(path.join(LOOM_SRC_ROOT, rel), "utf8");
}

function readGeckoOrPatch(rel) {
  const ffPath = path.join(FF, rel);
  if (fs.existsSync(ffPath)) {
    return { text: fs.readFileSync(ffPath, "utf8"), fromPatch: false };
  }
  const marker = `diff --git a/${rel} b/${rel}`;
  const start = PATCH_TEXT.indexOf(marker);
  assert.ok(start >= 0, `Could not find ${rel} in firefox/ or patches/loom.patch`);
  const next = PATCH_TEXT.indexOf("\ndiff --git ", start + marker.length);
  return {
    text: next >= 0 ? PATCH_TEXT.slice(start, next) : PATCH_TEXT.slice(start),
    fromPatch: true,
  };
}

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL  ${name}\n        ${err.message}`);
  }
}

// ---------------------------------------------------------------------------
// 1. loom-i18n.mjs Unit & Security Tests
// ---------------------------------------------------------------------------
console.log("\n[1/5] loom-i18n.mjs Tests");

// Provide minimal Gecko Services stub for pure Node execution
globalThis.Services = {
  locale: {
    availableLocales: ["en-US", "tr"],
    appLocaleAsBCP47: "tr",
    requestedLocales: ["tr"],
  },
  prefs: {
    _map: new Map([["loom.ui.locale", "tr"]]),
    getStringPref(k, fb) {
      return this._map.has(k) ? this._map.get(k) : fb;
    },
    setStringPref(k, v) {
      this._map.set(k, String(v));
    },
  },
  obs: { addObserver() {} },
  appinfo: { OS: "Linux" },
};

const i18nPath = path.join(LOOM_SRC_ROOT, "browser/base/content/loom-i18n.mjs");
const i18n = await import(pathToFileURL(i18nPath).href);

test("en-US and tr dictionaries have identical key sets with zero duplicates", () => {
  const src = readLoomFile("browser/base/content/loom-i18n.mjs");
  const enStart = src.indexOf('"en-US": {');
  const trStart = src.indexOf("  tr: {");
  const endIdx = src.indexOf("\n};\n", trStart);
  assert.ok(enStart > 0 && trStart > enStart && endIdx > trStart);

  const extractKeys = block => {
    const keys = [];
    for (const m of block.matchAll(/^\s+"([^"]+)":/gm)) {
      keys.push(m[1]);
    }
    return keys;
  };
  const enKeys = extractKeys(src.slice(enStart, trStart));
  const trKeys = extractKeys(src.slice(trStart, endIdx));

  assert.equal(new Set(enKeys).size, enKeys.length, "Duplicate keys in en-US");
  assert.equal(new Set(trKeys).size, trKeys.length, "Duplicate keys in tr");

  const enSet = new Set(enKeys);
  const trSet = new Set(trKeys);
  const missingInTr = enKeys.filter(k => !trSet.has(k));
  const missingInEn = trKeys.filter(k => !enSet.has(k));
  assert.deepEqual(missingInTr, [], `Missing in tr: ${missingInTr.join(", ")}`);
  assert.deepEqual(missingInEn, [], `Missing in en-US: ${missingInEn.join(", ")}`);
  assert.ok(enKeys.length >= 340, `Expected >= 340 keys, got ${enKeys.length}`);
});

test("prototype property lookups (toString, constructor, __proto__) never crash t() or localizeSpaceName()", () => {
  assert.equal(i18n.t("toString"), "toString");
  assert.equal(i18n.t("constructor"), "constructor");
  assert.equal(i18n.t("__proto__"), "__proto__");
  assert.equal(i18n.t("valueOf", { x: 1 }), "valueOf");
  assert.equal(
    i18n.localizeSpaceName({ id: "toString", name: "Custom" }),
    "Custom"
  );
  assert.equal(
    i18n.localizeSpaceName({ id: "constructor", name: "Dev" }),
    "Dev"
  );
});

test("single-pass interpolation prevents chained placeholder injection", () => {
  const out = i18n.t(
    "chrome.ramTitleSleeping",
    { active: "{sleeping}", sleeping: "42" },
    "en-US"
  );
  assert.ok(
    out.includes("{sleeping}") && out.includes("42"),
    `Chained substitution occurred: ${out}`
  );
});

test("isLocaleInstalled handles null, undefined, empty string, and valid codes", () => {
  assert.equal(i18n.isLocaleInstalled(null), false);
  assert.equal(i18n.isLocaleInstalled(undefined), false);
  assert.equal(i18n.isLocaleInstalled(""), false);
  assert.equal(i18n.isLocaleInstalled("tr"), true);
  assert.equal(i18n.isLocaleInstalled("tr-TR"), true);
  assert.equal(i18n.isLocaleInstalled("en-US"), true);
  assert.equal(i18n.isLocaleInstalled("ja"), false);
});

test("normalizeLocale & formatShortcut work on Linux, Windows (WINNT), and macOS", () => {
  assert.equal(i18n.normalizeLocale("tr-TR"), "tr");
  assert.equal(i18n.normalizeLocale("EN-us"), "en-US");
  assert.equal(i18n.normalizeLocale("de"), "en-US");
  assert.equal(i18n.formatShortcut("Ctrl+Alt+1"), "Ctrl+Alt+1");
  globalThis.Services.appinfo.OS = "WINNT";
  assert.equal(i18n.formatShortcut("Ctrl+Alt+1"), "Ctrl+Alt+1");
  globalThis.Services.appinfo.OS = "Darwin";
  assert.equal(i18n.formatShortcut("Ctrl+Alt+1"), "⌘+⌥+1");
  globalThis.Services.appinfo.OS = "Linux";
});

// ---------------------------------------------------------------------------
// 2. Security Validators (extracted directly from source files & verified)
// ---------------------------------------------------------------------------
console.log("\n[2/5] Security & URL Validator Tests");

const expSrc = readLoomFile("browser/base/content/loom-experience.js");
const ntSrc = readLoomFile("browser/base/content/loom-newtab.js");
const studioSrc = readLoomFile("browser/components/preferences/loom-studio.mjs");

function extractFn(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `Function ${name} not found`);
  let pDepth = 0;
  let i = source.indexOf("(", start);
  for (; i < source.length; i++) {
    if (source[i] === "(") pDepth++;
    else if (source[i] === ")") {
      pDepth--;
      if (pDepth === 0) break;
    }
  }
  let depth = 0;
  i = source.indexOf("{", i);
  for (; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}") {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`Unclosed function ${name}`);
}

const isBalancedSafeCss = new Function(
  `${extractFn(expSrc, "isBalancedSafeCss")}; return isBalancedSafeCss;`
)();
const safeWallpaperUrl = new Function(
  `${extractFn(ntSrc, "safeWallpaperUrl")}; return safeWallpaperUrl;`
)();
const validateLinkHref = new Function(
  `${extractFn(ntSrc, "validateLinkHref")}; return validateLinkHref;`
)();
const isLikelyUrl = new Function(
  `${extractFn(expSrc, "isLikelyUrl")}; return isLikelyUrl;`
)();

test("isBalancedSafeCss blocks brace breakout, @-moz-document, @import, and allows valid CSS", () => {
  assert.equal(
    isBalancedSafeCss("body { color: #fff; } /* } */ a::after { content: '}'; }"),
    true
  );
  assert.equal(
    isBalancedSafeCss("body { color: red; } } #nav-bar { display: none !important; }"),
    false
  );
  assert.equal(
    isBalancedSafeCss("@-moz-document url-prefix(chrome://) { * { display: none; } }"),
    false
  );
  assert.equal(
    isBalancedSafeCss("@import url('https://evil.example/a.css');"),
    false
  );
  assert.equal(isBalancedSafeCss("body { color: red;"), false);
  assert.equal(isBalancedSafeCss(null), false);
});

test("safeWallpaperUrl rejects http:, javascript:, file:, SVG data URIs, form-feed, and escapes parens", () => {
  assert.equal(safeWallpaperUrl("http://example.com/a.jpg"), "");
  assert.equal(safeWallpaperUrl("javascript:alert(1)"), "");
  assert.equal(safeWallpaperUrl("file:///etc/passwd"), "");
  assert.equal(
    safeWallpaperUrl("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="),
    ""
  );
  assert.equal(safeWallpaperUrl("https://example.com/a.jpg\fbad"), "");
  assert.equal(safeWallpaperUrl("https://"), "");
  const encoded = safeWallpaperUrl("https://cdn.example.com/photo(1).jpg");
  assert.equal(encoded, "https://cdn.example.com/photo%281%29.jpg");
  assert.ok(
    safeWallpaperUrl("data:image/png;base64,iVBORw0KGgo=").startsWith(
      "data:image/png;base64,"
    )
  );
});

test("validateLinkHref rejects dangerous/malformed schemes and accepts valid web URLs", () => {
  assert.equal(validateLinkHref("javascript:alert(1)"), "");
  assert.equal(validateLinkHref("data:text/html,<h1>x</h1>"), "");
  assert.equal(validateLinkHref("file:///etc/passwd"), "");
  assert.equal(validateLinkHref("about:config"), "");
  assert.equal(validateLinkHref("https://"), "");
  assert.equal(validateLinkHref("figma.com"), "https://figma.com/");
  assert.equal(
    validateLinkHref("http://localhost:3000/app"),
    "http://localhost:3000/app"
  );
});

test("isLikelyUrl recognizes developer localhost & ports while rejecting search queries", () => {
  assert.equal(isLikelyUrl("localhost"), true);
  assert.equal(isLikelyUrl("localhost:3000"), true);
  assert.equal(isLikelyUrl("127.0.0.1:8080/api"), true);
  assert.equal(isLikelyUrl("[::1]:5173"), true);
  assert.equal(isLikelyUrl("example.com:8443/path"), true);
  assert.equal(isLikelyUrl("about:preferences"), true);
  assert.equal(isLikelyUrl("how to center a div"), false);
  assert.equal(isLikelyUrl("file:///etc/passwd"), false);
});

// ---------------------------------------------------------------------------
// 3. Clean Copy Tracking Stripper Tests
// ---------------------------------------------------------------------------
console.log("\n[3/5] Clean Copy Link Stripper Tests");

const trackingBlock = expSrc.slice(
  expSrc.indexOf("const TRACKING_PARAMS"),
  expSrc.indexOf("const ICON_SHAPES")
);
const stripTrackingFromUrl = new Function(
  `${trackingBlock}\n${extractFn(expSrc, "stripTrackingFromUrl")}; return stripTrackingFromUrl;`
)();

test("Clean Copy preserves YouTube t=, WordPress s=, GitHub ref=, and presigned URLs verbatim", () => {
  const yt = "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s";
  assert.deepEqual(stripTrackingFromUrl(yt), { cleanUrl: yt, removed: 0 });

  const wp = "https://blog.example.com/?s=gecko+engine";
  assert.deepEqual(stripTrackingFromUrl(wp), { cleanUrl: wp, removed: 0 });

  const gh = "https://github.com/org/repo/blob/main/file.js?ref=main";
  assert.deepEqual(stripTrackingFromUrl(gh), { cleanUrl: gh, removed: 0 });

  const presigned =
    "https://s3.amazonaws.com/bucket/a%20b.pdf?X-Amz-Signature=abc%2Bdef";
  assert.deepEqual(stripTrackingFromUrl(presigned), {
    cleanUrl: presigned,
    removed: 0,
  });
});

test("Clean Copy strips global trackers and domain-scoped trackers cleanly", () => {
  const utm = stripTrackingFromUrl(
    "https://example.com/post?id=7&utm_source=x&fbclid=123&gclid=456"
  );
  assert.equal(utm.removed, 3);
  assert.equal(utm.cleanUrl, "https://example.com/post?id=7");

  const xUrl = stripTrackingFromUrl(
    "https://x.com/user/status/12345?s=20&t=abcdef"
  );
  assert.equal(xUrl.removed, 2);
  assert.equal(xUrl.cleanUrl, "https://x.com/user/status/12345");

  const ytSi = stripTrackingFromUrl(
    "https://youtu.be/abc123?si=trackme&t=90"
  );
  assert.equal(ytSi.removed, 1);
  assert.equal(ytSi.cleanUrl, "https://youtu.be/abc123?t=90");
});

// ---------------------------------------------------------------------------
// 4. Privileged Chrome Hygiene & CSS Regression Guards
// ---------------------------------------------------------------------------
console.log("\n[4/5] Chrome Security & CSS Regression Checks");

test("Zero innerHTML usage in Loom scripts and page actors", () => {
  const dlJsSrc = readGeckoOrPatch("browser/components/downloads/content/contentAreaDownloadsView.js").text;
  const actorParentSrc = readLoomFile("browser/base/content/loom-page-features-parent.mjs");
  const actorChildSrc = readLoomFile("browser/base/content/loom-page-features-child.mjs");
  for (const [name, src] of [
    ["loom-experience.js", expSrc],
    ["loom-newtab.js", ntSrc],
    ["loom-studio.mjs", studioSrc],
    ["loom-page-features-parent.mjs", actorParentSrc],
    ["loom-page-features-child.mjs", actorChildSrc],
    ["contentAreaDownloadsView.js", dlJsSrc],
  ]) {
    assert.ok(!src.includes("innerHTML"), `Found innerHTML in ${name}`);
  }
  assert.ok(
    expSrc.includes("safeForUntrustedWebProcess: true"),
    "LoomPageFeatures actor must set safeForUntrustedWebProcess: true for Gecko 163"
  );
});

test("No broken legacy selectors (#urlbar-background, html|h1, [focused=\"true\"]) in Loom CSS", () => {
  const uiCss = readLoomFile("browser/themes/shared/loom-ui.css");
  const prefCss = readLoomFile("browser/themes/shared/loom-preferences.css");
  const ntCss = readLoomFile("browser/themes/shared/loom-newtab.css");

  assert.ok(!uiCss.includes("#urlbar-background"), "Dead #urlbar-background found");
  assert.ok(!uiCss.includes("--arrowpanel-background"), "Dead --arrowpanel-background found");
  assert.ok(uiCss.includes("color-scheme: dark;"), "Missing color-scheme: dark in loom-ui.css");
  assert.ok(uiCss.includes(".urlbar-background"), "Missing .urlbar-background in loom-ui.css");
  assert.ok(uiCss.includes("@media (-moz-platform: windows)"), "Missing Windows titlebar media query in loom-ui.css");
  assert.ok(!prefCss.includes("html|h1"), "Undeclared html|h1 found in loom-preferences.css");
  assert.ok(!prefCss.includes("--in-content-page-background"), "Dead --in-content-* found");
  assert.ok(!ntCss.includes('moz-urlbar[focused="true"]'), 'Broken [focused="true"] found');
  assert.ok(ntCss.includes("moz-urlbar:is([focused], :focus-within)"), "Missing fixed focus selector");

  const dlCssEntry = readGeckoOrPatch("browser/themes/shared/downloads/contentAreaDownloadsView.css");
  const dlCss = dlCssEntry.text;

  // Guard against invalid CSS Media Queries Level 4 `@media not (...) and (...)` grammar & unbalanced braces
  const cssList = [
    ["loom-ui.css", uiCss, true],
    ["loom-preferences.css", prefCss, true],
    ["loom-newtab.css", ntCss, true],
    ["contentAreaDownloadsView.css", dlCss, !dlCssEntry.fromPatch],
  ];
  for (const [cssName, cssSrc, checkBraces] of cssList) {
    assert.ok(
      !/@media\s+not\s+\([^)]+\)\s+and\s+/i.test(cssSrc),
      `Invalid CSS @media not (...) and (...) syntax in ${cssName}`
    );
    if (checkBraces) {
      const stripped = cssSrc.replace(/\/\*[\s\S]*?\*\//g, "");
      const opens = (stripped.match(/\{/g) || []).length;
      const closes = (stripped.match(/\}/g) || []).length;
      assert.equal(
        opens,
        closes,
        `Unbalanced CSS braces in ${cssName}: ${opens} '{' vs ${closes} '}'`
      );
    }
  }
  assert.ok(!dlCss.includes("backdrop-filter:"), "Avoid backdrop-filter in contentAreaDownloadsView.css");

  // Guard against regressions: no 999px urlbar semicircle, no clobbered vertical tab animation, no stuttery blur/pane animations
  assert.ok(
    !/--urlbar-background-border-radius:\s*999px/i.test(ntCss),
    "999px on --urlbar-background-border-radius breaks open search dropdown into a semicircle"
  );
  assert.ok(!uiCss.includes("loom-tab-enter"), "loom-tab-enter clobbers native Gecko vertical tab height animation");
  assert.ok(!prefCss.includes("backdrop-filter:"), "backdrop-filter in loom-preferences.css causes scroll/pane stutter");
  assert.ok(!prefCss.includes("loomPaneEnter"), "loomPaneEnter causes choppy Settings pane navigation");
});

// ---------------------------------------------------------------------------
// 5. AsyncPrefs UTF-8 & RemotePageAccessManager Verification
// ---------------------------------------------------------------------------
console.log("\n[5/5] Gecko Core Patch Invariants");

test("AsyncPrefs uses setStringPref (UTF-8) instead of setCharPref", () => {
  const { text: asyncPrefsSrc, fromPatch } = readGeckoOrPatch("toolkit/modules/AsyncPrefs.sys.mjs");
  assert.ok(asyncPrefsSrc.includes('string: "setStringPref"'));
  if (!fromPatch) {
    assert.ok(!asyncPrefsSrc.includes('string: "setCharPref"'));
  } else {
    assert.ok(asyncPrefsSrc.includes('-  string: "setCharPref",'));
    assert.ok(asyncPrefsSrc.includes('+  string: "setStringPref",'));
  }
});

test("loom-studio.mjs creates #loomStudioPane with hidden attribute", () => {
  assert.ok(
    /id:\s*"loomStudioPane"[\s\S]{0,160}hidden:\s*""/.test(studioSrc),
    "#loomStudioPane must start hidden"
  );
});

test("Fault-isolation wrappers and anti-freeze guards are active across Loom modules", () => {
  assert.ok(expSrc.includes("function safeRun("), "Missing safeRun in loom-experience.js");
  assert.ok(expSrc.includes("function scheduleSpaceSync("), "Missing coalesced scheduleSpaceSync in loom-experience.js");
  assert.ok(studioSrc.includes("function safeStudio("), "Missing safeStudio in loom-studio.mjs");
  assert.ok(ntSrc.includes("function safeNt("), "Missing safeNt in loom-newtab.js");

  const { text: tbSrc } = readGeckoOrPatch("browser/components/tabbrowser/Tabbrowser.sys.mjs");
  assert.ok(
    tbSrc.includes("MAX_DISCARDS_PER_TICK"),
    "Missing bounded auto-discard batching in Tabbrowser.sys.mjs"
  );
});

test("firefox.js places Loom RAM and telemetry overrides after upstream Normandy defaults", () => {
  const { text: ffPrefs, fromPatch } = readGeckoOrPatch("browser/app/profile/firefox.js");
  const loomNormandyOff = ffPrefs.lastIndexOf('pref("app.normandy.enabled", false);');
  const loomBfcacheCap = ffPrefs.lastIndexOf('pref("browser.sessionhistory.max_total_viewers", 2);');
  const loomUnloadLowMem = ffPrefs.lastIndexOf('pref("browser.tabs.unloadOnLowMemory", true);');

  if (!fromPatch) {
    const upstreamNormandy = ffPrefs.indexOf('pref("app.normandy.enabled", true);');
    assert.ok(upstreamNormandy > 0, "Expected upstream normandy pref");
    assert.ok(
      loomNormandyOff > upstreamNormandy,
      "Loom app.normandy.enabled=false must appear AFTER upstream true"
    );
    assert.ok(loomBfcacheCap > upstreamNormandy, "Missing Loom bfcache cap at EOF");
    assert.ok(loomUnloadLowMem > upstreamNormandy, "Missing Loom unloadOnLowMemory override at EOF");
  } else {
    assert.ok(loomNormandyOff > 0, "Missing Loom app.normandy.enabled=false in patch");
    assert.ok(loomBfcacheCap > 0, "Missing Loom bfcache cap in patch");
    assert.ok(loomUnloadLowMem > 0, "Missing Loom unloadOnLowMemory in patch");
  }
});

test("Loom Sync theme and preference protection invariants are enforced", () => {
  const { text: addonsSync } = readGeckoOrPatch("services/sync/modules/engines/addons.sys.mjs");
  const { text: addonUtils } = readGeckoOrPatch("services/sync/modules/addonutils.sys.mjs");
  const { text: prefsSync } = readGeckoOrPatch("services/sync/modules/engines/prefs.sys.mjs");
  const { text: ffPrefs } = readGeckoOrPatch("browser/app/profile/firefox.js");

  assert.ok(addonsSync.includes("loom.sync.allowExternalThemes"), "addons.sys.mjs must gate theme sync");
  assert.ok(addonUtils.includes("loom.sync.allowExternalThemes"), "addonutils.sys.mjs must block theme installs");
  assert.ok(prefsSync.includes("isLoomBlockedSyncPref"), "prefs.sys.mjs must hard-block unsafe sync prefs");
  assert.ok(prefsSync.includes("extensions.activeThemeID"), "prefs.sys.mjs must guard extensions.activeThemeID");
  assert.ok(ffPrefs.includes('pref("loom.sync.protectTheme", true);'), "Missing loom.sync.protectTheme default");
  assert.ok(ffPrefs.includes('pref("services.sync.perDeviceEngineChoices", true);'), "Missing perDeviceEngineChoices default");
  assert.ok(ffPrefs.includes('pref("services.sync.prefs.sync.loom.ui.mood", true);'), "Missing Loom-to-Loom syncable prefs");
  assert.ok(ffPrefs.includes('pref("media.hardware-video-decoding-vulkan.enabled", false);'), "Vulkan video decode must be disabled to prevent YouTube Shorts freeze");
});

const shortcutsPath = path.join(LOOM_SRC_ROOT, "browser/base/content/loom-shortcuts.mjs");
const shortcutsMod = await import(pathToFileURL(shortcutsPath).href);

test("All default Loom keyboard shortcuts are centralized, normalized, and conflict-free across experience, studio, and packaging", () => {
  const {
    LOOM_SHORTCUT_DEFS,
    DEFAULT_SHORTCUTS,
    RESERVED_GECKO_SHORTCUTS,
    normalizeEventKey,
    findShortcutConflict,
  } = shortcutsMod;

  assert.equal(LOOM_SHORTCUT_DEFS.length, 7, "Expected 7 centralized Loom shortcut definitions");
  const vals = Object.values(DEFAULT_SHORTCUTS).map(v => v.toLowerCase());
  assert.equal(new Set(vals).size, vals.length, `Duplicate default shortcuts found: ${vals.join(", ")}`);

  for (const [id, spec] of Object.entries(DEFAULT_SHORTCUTS)) {
    assert.equal(
      findShortcutConflict(spec, id, DEFAULT_SHORTCUTS),
      null,
      `Default shortcut ${id}=${spec} has unexpected conflict`
    );
  }

  assert.ok(RESERVED_GECKO_SHORTCUTS.includes("Ctrl+T"), "Missing Ctrl+T in RESERVED_GECKO_SHORTCUTS");
  assert.ok(RESERVED_GECKO_SHORTCUTS.includes("Alt+Shift+1"), "Missing Spaces Alt+Shift+1 in RESERVED_GECKO_SHORTCUTS");
  assert.ok(RESERVED_GECKO_SHORTCUTS.includes("Ctrl+Alt+9"), "Missing Spaces Ctrl+Alt+9 in RESERVED_GECKO_SHORTCUTS");

  assert.equal(normalizeEventKey({ code: "KeyZ", key: "Ω" }), "Z");
  assert.equal(normalizeEventKey({ code: "Digit1", key: "!" }), "1");
  assert.equal(normalizeEventKey({ code: "Numpad5", key: "5" }), "5");
  assert.equal(normalizeEventKey({ code: "Space", key: " " }), "Space");
  assert.equal(normalizeEventKey({ code: "F12", key: "F12" }), "F12");
  assert.equal(normalizeEventKey({ code: "ArrowLeft", key: "ArrowLeft" }), "ArrowLeft");
  assert.equal(normalizeEventKey({ code: "ControlLeft", key: "Control" }), "");

  assert.equal(findShortcutConflict("Alt+Z", "splitView", DEFAULT_SHORTCUTS)?.reason, "loom");
  assert.equal(findShortcutConflict("Alt+Shift+1", "splitView", DEFAULT_SHORTCUTS)?.reason, "reserved");
  assert.equal(findShortcutConflict("Ctrl+Alt+3", "splitView", DEFAULT_SHORTCUTS)?.reason, "reserved");
  assert.equal(findShortcutConflict("Ctrl+T", "commandBar", DEFAULT_SHORTCUTS)?.reason, "reserved");
  assert.equal(findShortcutConflict("Ctrl+Shift+C", "cleanCopy", DEFAULT_SHORTCUTS)?.reason, "reserved");

  assert.ok(
    studioSrc.includes("chrome://browser/content/loom-shortcuts.mjs"),
    "loom-studio.mjs must import chrome://browser/content/loom-shortcuts.mjs"
  );
  assert.ok(
    !studioSrc.includes("DEFAULT_CUSTOM_SHORTCUTS"),
    "loom-studio.mjs must not keep duplicate DEFAULT_CUSTOM_SHORTCUTS"
  );

  const jarMn = readGeckoOrPatch("browser/base/jar.mn").text;
  assert.ok(
    jarMn.includes("content/browser/loom-shortcuts.mjs"),
    "browser/base/jar.mn must register content/browser/loom-shortcuts.mjs"
  );
  const packOmniSrc = fs.readFileSync(path.join(ROOT, "scripts/pack_omni.py"), "utf8");
  assert.ok(
    packOmniSrc.includes('"browser/base/content/loom-shortcuts.mjs"'),
    "scripts/pack_omni.py must include loom-shortcuts.mjs in OVERLAY_TO_BROWSER_OMNI"
  );

  assert.ok(
    expSrc.includes("chrome://browser/content/loom-shortcuts.mjs"),
    "loom-experience.js must import chrome://browser/content/loom-shortcuts.mjs"
  );
  assert.ok(
    !/const DEFAULT_SHORTCUTS = Object\.freeze\(/.test(expSrc),
    "loom-experience.js must not duplicate DEFAULT_SHORTCUTS once importing loom-shortcuts.mjs"
  );
});

async function testAsync(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL  ${name}\n        ${err.message}`);
  }
}

// ---------------------------------------------------------------------------
// 6. R3 Centralized Shortcut Rules & Editable Gating
// ---------------------------------------------------------------------------
console.log("\n[6/8] R3 Centralized Shortcut Rules & Editable Gating");

test("LOOM_SHORTCUT_DEF_MAP enforces granular chrome & web editable rules", () => {
  const { LOOM_SHORTCUT_DEF_MAP } = shortcutsMod;
  assert.equal(LOOM_SHORTCUT_DEF_MAP.commandBar?.allowInChromeEditable, "toggle-or-urlbar");
  assert.equal(LOOM_SHORTCUT_DEF_MAP.devKit?.allowInChromeEditable, "when-open");
  for (const id of ["focusMode", "splitView", "snap", "cleanCopy", "darkMode"]) {
    assert.equal(LOOM_SHORTCUT_DEF_MAP[id]?.allowInChromeEditable, false, `${id} chrome editable rule`);
  }
  for (const def of shortcutsMod.LOOM_SHORTCUT_DEFS) {
    assert.equal(def.allowInWebEditable, false, `${def.id} must never fire in web editable inputs`);
  }
});

test("loom-shortcuts.mjs normalizes ev.code punctuation, parses specs, and rejects conflicts", () => {
  const {
    DEFAULT_SHORTCUTS,
    normalizeEventKey,
    parseShortcutSpec,
    normalizeShortcutSpec,
    matchesShortcut,
    findShortcutConflict,
  } = shortcutsMod;

  for (const [code, expected, keyVal = "Unidentified"] of [
    ["KeyA", "A"],
    ["Digit9", "9"],
    ["Numpad0", "0"],
    ["Minus", "-"],
    ["Equal", "="],
    ["BracketLeft", "["],
    ["BracketRight", "]"],
    ["Slash", "/"],
    ["Backslash", "\\"],
    ["Comma", ","],
    ["Period", "."],
    ["Semicolon", ";"],
    ["Quote", "'"],
    ["Backquote", "`"],
    ["ShiftLeft", "", "Shift"],
    ["AltRight", "", "Alt"],
  ]) {
    assert.equal(normalizeEventKey({ code, key: keyVal }), expected, `code=${code}`);
  }

  assert.equal(normalizeShortcutSpec("cmd+shift+s"), "Ctrl+Shift+S");
  assert.equal(normalizeShortcutSpec("option+z"), "Alt+Z");
  assert.equal(parseShortcutSpec("A"), null, "Single non-modifier key must be rejected");
  assert.equal(parseShortcutSpec("Shift+A"), null, "Shift-only shortcut must be rejected");

  const altZ = parseShortcutSpec("Alt+Z");
  assert.equal(matchesShortcut({ code: "KeyZ", key: "Ω", altKey: true, ctrlKey: false, metaKey: false, shiftKey: false }, altZ), true);
  const cmdK = parseShortcutSpec("Ctrl+K");
  assert.equal(matchesShortcut({ code: "KeyK", key: "k", ctrlKey: false, metaKey: true, altKey: false, shiftKey: false }, cmdK), true);

  for (const reserved of ["Ctrl+W", "Ctrl+L", "Ctrl+N", "Alt+D", "Ctrl+Shift+T", "Alt+Shift+9", "Ctrl+Alt+1"]) {
    assert.equal(findShortcutConflict(reserved, "focusMode", DEFAULT_SHORTCUTS)?.reason, "reserved", reserved);
  }
  assert.equal(findShortcutConflict("Alt+Z", "focusMode", DEFAULT_SHORTCUTS), null);
  assert.equal(findShortcutConflict("Ctrl+Alt+Shift+J", "focusMode", DEFAULT_SHORTCUTS), null);
});

test("loom-experience.js integrates dynamic <key> de-confliction, recording guard & editable gating", () => {
  assert.ok(expSrc.includes("function syncNativeKeysetConflicts()"), "Missing syncNativeKeysetConflicts");
  assert.ok(expSrc.includes('"key_search"') && expSrc.includes('"key_screenshot"'), "Missing dynamic #key_search/#key_screenshot handling");
  assert.ok(expSrc.includes('"loom-shortcut-recording"'), "Missing loom-shortcut-recording observer");
  assert.ok(expSrc.includes("function deepActiveElement("), "Missing deepActiveElement");
  assert.ok(expSrc.includes("browserEditableFocusMap"), "Missing browserEditableFocusMap");
  assert.ok(studioSrc.includes('"loom-shortcut-recording"'), "loom-studio.mjs must notify loom-shortcut-recording");
});

// ---------------------------------------------------------------------------
// 7. Page Actor Hygiene, Loom Kalkan Removal & IPC Validation Tests
// ---------------------------------------------------------------------------
console.log("\n[7/8] Page Actor Hygiene & IPC Validation Tests");

const parentSrc = readLoomFile("browser/base/content/loom-page-features-parent.mjs");
const childSrc = readLoomFile("browser/base/content/loom-page-features-child.mjs");
const uiCss = readLoomFile("browser/themes/shared/loom-ui.css");

test("Loom Kalkan UI, actors, and prefs are cleanly removed without regressions", () => {
  assert.ok(!expSrc.includes("openShieldPanel"), "openShieldPanel should be removed");
  assert.ok(!expSrc.includes("loom-shield-btn"), "#loom-shield-btn should be removed");
  assert.ok(!uiCss.includes("#loom-shield-panel"), "#loom-shield-panel CSS should be removed");
  assert.ok(!childSrc.includes("AD_SLOT_SELECTORS"), "Cosmetic adblock selectors should be removed");
  assert.ok(!parentSrc.includes("LoomPage:AdBlocked"), "AdBlocked IPC should be removed");
  assert.ok(expSrc.includes("allFrames: true"), "LoomPageFeatures actor must keep allFrames: true for editable focus");
  assert.ok(expSrc.includes("mountDarkModeButton"), "Per-site Dark Mode button must remain active");
});

test("loom-page-features-child.mjs keeps single selection listener & accurate isEditableNode", () => {
  const bindSection = childSrc.slice(
    childSrc.indexOf("_bindDismissListeners()"),
    childSrc.indexOf("_ensureInitialized()")
  );
  assert.ok(
    !bindSection.includes('"mouseup"') && !bindSection.includes('"keyup"'),
    "_bindDismissListeners must not attach duplicate mouseup/keyup listeners"
  );

  const nonTextSet = childSrc.slice(
    childSrc.indexOf("const NON_TEXT_INPUT_TYPES"),
    childSrc.indexOf("function isEditableNode")
  );
  const checkEditable = new Function(`${nonTextSet}\n${extractFn(childSrc, "isEditableNode")}; return isEditableNode;`)();
  assert.equal(checkEditable({ nodeType: 1, localName: "input", type: "text" }), true);
  assert.equal(checkEditable({ nodeType: 1, localName: "input", type: "search" }), true);
  assert.equal(checkEditable({ nodeType: 1, localName: "input", type: "button" }), false);
  assert.equal(checkEditable({ nodeType: 1, localName: "input", type: "checkbox" }), false);
  assert.equal(checkEditable({ nodeType: 1, localName: "textarea" }), true);
  assert.equal(checkEditable({ nodeType: 1, localName: "div", isContentEditable: true }), true);
  assert.equal(checkEditable({ nodeType: 1, localName: "div", isContentEditable: false }), false);
});

test("LoomPageFeaturesParent strictly validates IPC message allowlist, bounds, and subframe restrictions", () => {
  const strippedParent = parentSrc.replace(
    "export class LoomPageFeaturesParent extends JSWindowActorParent",
    "class LoomPageFeaturesParent"
  );

  const calls = [];
  const fakeBrowser = { id: "top-browser" };
  const fakeWin = {
    gBrowser: { selectedBrowser: fakeBrowser },
    LoomBrowser: {
      _handlePageSelection(br, payload) { calls.push(["selection", br, payload]); },
      _hideSelectionBar() { calls.push(["selectionClear"]); },
      onWebEditableFocus(br, editable, frameId) { calls.push(["focus", br, editable, frameId]); },
    },
  };
  const makeParent = new Function(
    "JSWindowActorParent",
    `${strippedParent}\nreturn LoomPageFeaturesParent;`
  );
  const ParentClass = makeParent(class {});
  const topBc = { id: 7, isContent: true, embedderElement: fakeBrowser, topChromeWindow: fakeWin };
  topBc.top = topBc;
  const subBc = { id: 8, isContent: true, top: topBc };
  const parent = new ParentClass();
  parent.browsingContext = topBc;

  assert.ok(
    !/browsingContext\??\.isTopContent/.test(parentSrc) &&
      !/browsingContext\??\.isTopContent/.test(childSrc),
    "browsingContext.isTopContent does not exist on Gecko BrowsingContext"
  );

  assert.equal(parent.receiveMessage({ name: "LoomPage:Unknown", data: {} }), null);
  assert.equal(parent.receiveMessage({ name: "LoomPage:AdBlocked", data: { count: 1 } }), null);
  assert.equal(parent.receiveMessage({ name: "LoomPage:Selection", data: { text: "x".repeat(4500), rect: { x: 1, y: 1, width: 50, height: 20 } } }), null);
  assert.equal(parent.receiveMessage({ name: "LoomPage:Selection", data: { text: "ok", rect: { x: Number.NaN, y: 1, width: 50, height: 20 } } }), null);
  assert.equal(parent.receiveMessage({ name: "LoomPage:EditableFocus", data: { editable: "true" } }), null);

  parent.browsingContext = subBc;
  parent.receiveMessage({ name: "LoomPage:Selection", data: { text: "hello", rect: { x: 10, y: 20, width: 40, height: 15 } } });
  parent.receiveMessage({ name: "LoomPage:EditableFocus", data: { editable: true } });
  assert.equal(calls.filter(c => c[0] === "selection").length, 0, "Subframe Selection must be rejected");
  assert.deepEqual(calls.find(c => c[0] === "focus"), ["focus", fakeBrowser, true, 8]);

  parent.browsingContext = topBc;
  parent.receiveMessage({
    name: "LoomPage:Selection",
    data: {
      text: "  valid selection  ",
      rect: { x: -20000, y: 30, width: 100, height: 20 },
      pageUrl: "javascript:alert(1)",
    },
  });
  const selCall = calls.find(c => c[0] === "selection");
  assert.ok(selCall, "Valid selection must be forwarded");
  assert.equal(selCall[2].text, "valid selection");
  assert.equal(selCall[2].rect.x, -10000);
  assert.equal(selCall[2].pageUrl, "");
});

// ---------------------------------------------------------------------------
// 8. R4/R6b Security, Async Fault Isolation & Lifecycle Protections
// ---------------------------------------------------------------------------
console.log("\n[8/8] R4/R6b Fault Isolation, Security & Lifecycle Tests");

await testAsync("safeRun and safeStudio catch both sync throws and rejected async promises", async () => {
  const safeRun = new Function(`${extractFn(expSrc, "safeRun")}; return safeRun;`)();
  const safeStudio = new Function(`${extractFn(studioSrc, "safeStudio")}; return safeStudio;`)();

  const origErr = console.error;
  console.error = () => {};
  try {
    assert.equal(safeRun("sync", () => { throw new Error("sync boom"); }, "fb1"), "fb1");
    assert.equal(await safeRun("async", async () => { throw new Error("async boom"); }, "fb2"), "fb2");
    assert.equal(safeStudio("sync", () => { throw new Error("sync boom"); }, "sfb1"), "sfb1");
    assert.equal(await safeStudio("async", async () => { throw new Error("async boom"); }, "sfb2"), "sfb2");
  } finally {
    console.error = origErr;
  }
});

test("validateWallpaperUrl enforces https: and escapes CSS url() breakout characters", () => {
  const validateWallpaperUrl = new Function(`${extractFn(studioSrc, "validateWallpaperUrl")}; return validateWallpaperUrl;`)();
  assert.equal(validateWallpaperUrl("http://example.com/a.jpg"), "");
  assert.equal(validateWallpaperUrl("javascript:alert(1)"), "");
  assert.equal(validateWallpaperUrl("https://example.com/a.jpg\nbad"), "");
  assert.equal(
    validateWallpaperUrl('https://cdn.example.com/a(1)"\' .jpg?k=\\'),
    "https://cdn.example.com/a%281%29%22%27%20.jpg?k=%5C"
  );
});

test("runQuickTranslate uses AbortController + credentials:omit, i18n drops .ps1, downloads hub cleans up listeners", () => {
  const transSection = expSrc.slice(
    expSrc.indexOf("const hideSelectionBar = () =>"),
    expSrc.indexOf("const showSelectionBar =")
  );
  assert.ok(transSection.includes("new AbortController()"), "Missing AbortController in runQuickTranslate");
  assert.ok(transSection.includes('credentials: "omit"'), "Missing credentials: omit in runQuickTranslate");
  assert.ok(transSection.includes("selTranslateAC.abort()"), "hideSelectionBar must abort pending translation");

  const i18nSrc = readLoomFile("browser/base/content/loom-i18n.mjs");
  assert.ok(!i18nSrc.includes("install-locales.ps1"), "Stale install-locales.ps1 reference remains in loom-i18n.mjs");

  const dlJsSrc = readGeckoOrPatch("browser/components/downloads/content/contentAreaDownloadsView.js").text;
  assert.ok(
    dlJsSrc.includes('removeEventListener("visibilitychange"') &&
      dlJsSrc.includes('"pagehide"') &&
      dlJsSrc.includes("LoomDownloadsHub.destroy()"),
    "contentAreaDownloadsView.js must clean up visibilitychange and destroy LoomDownloadsHub on pagehide/unload"
  );
});

// ---------------------------------------------------------------------------
// 9. Loom Snap Logic, Actor Metrics & CSS Invariants
// ---------------------------------------------------------------------------
console.log("\n[9/9] Loom Snap Logic, Actor Metrics & CSS Invariants");

test("el() applies plain style objects via node.style without breaking string style attributes", () => {
  const makeMockDoc = () => ({
    createElementNS(ns, tag) {
      return {
        namespaceURI: ns,
        tagName: tag,
        className: "",
        attrs: {},
        style: {},
        listeners: {},
        children: [],
        setAttribute(k, v) {
          this.attrs[k] = v;
        },
        addEventListener(type, fn) {
          this.listeners[type] = fn;
        },
        appendChild(child) {
          this.children.push(child);
        },
      };
    },
    createTextNode(text) {
      return { nodeType: 3, textContent: text };
    },
  });
  const elFn = new Function(
    "document",
    "XHTML_NS",
    `${extractFn(expSrc, "el")}; return el;`
  )(makeMockDoc(), "http://www.w3.org/1999/xhtml");

  const objStyled = elFn(
    "div",
    {
      id: "loom-snap-region-overlay",
      className: "overlay-cls",
      style: { left: "12px", top: "24px", width: "400px", backgroundColor: "#ef4444" },
      hidden: false,
      "aria-modal": "true",
      onClick: () => "clicked",
    },
    "hello",
    null,
    undefined
  );
  assert.equal(objStyled.attrs.id, "loom-snap-region-overlay");
  assert.equal(objStyled.className, "overlay-cls");
  assert.equal(objStyled.attrs.style, undefined, "Plain style object must not serialize to [object Object]");
  assert.equal(objStyled.style.left, "12px");
  assert.equal(objStyled.style.top, "24px");
  assert.equal(objStyled.style.width, "400px");
  assert.equal(objStyled.style.backgroundColor, "#ef4444");
  assert.equal("hidden" in objStyled.attrs, false);
  assert.equal(objStyled.attrs["aria-modal"], "true");
  assert.equal(typeof objStyled.listeners.click, "function");
  assert.equal(objStyled.children.length, 1);
  assert.equal(objStyled.children[0].textContent, "hello");

  const strStyled = elFn("span", { style: "color: #fff; opacity: 0.5;", hidden: true });
  assert.equal(strStyled.attrs.style, "color: #fff; opacity: 0.5;");
  assert.equal(strStyled.attrs.hidden, "");
});

test("Loom Snap preserves drawView, resetScrollPosition, Math.floor tiling, defaultExtension=png, and snapSessionToken", () => {
  const snapStart = expSrc.indexOf("// 17. Loom Snap");
  const snapEnd = expSrc.indexOf("// 18. Live Tab Hover Preview Card");
  assert.ok(snapStart > 0 && snapEnd > snapStart, "Could not locate Section 17 Loom Snap in loom-experience.js");
  const snapSection = expSrc.slice(snapStart, snapEnd);

  assert.ok(
    /drawSnapshot\([\s\S]{0,500}drawView\s*:\s*true/.test(snapSection),
    "Region capture must pass { drawView: true } to wg.drawSnapshot"
  );
  assert.ok(
    /drawSnapshot\([\s\S]{0,240}resetScrollPosition\s*:\s*true/.test(snapSection),
    "Full-page capture must pass { resetScrollPosition: true } to wg.drawSnapshot"
  );
  assert.ok(
    /drawImage\(\s*bmp\s*,\s*Math\.floor\(\s*x\s*\*\s*scale\s*\)\s*,\s*Math\.floor\(\s*y\s*\*\s*scale\s*\)\s*\)/.test(
      snapSection
    ),
    "Full-page tiling must draw tiles at (Math.floor(x * scale), Math.floor(y * scale)) with native tile size"
  );
  assert.ok(
    /fp\.defaultExtension\s*=\s*["']png["']/.test(snapSection),
    'Save PNG nsIFilePicker must set fp.defaultExtension = "png"'
  );
  assert.ok(
    snapSection.includes("snapSessionToken") &&
      /(?:\+\+snapSessionToken|snapSessionToken\+\+)/.test(snapSection),
    "Loom Snap must track monotonic snapSessionToken to cancel stale async captures"
  );
});

test("LoomPageFeaturesChild GetPageMetrics supports http, https, and file:// top-frame documents only", () => {
  const strippedChild = childSrc.replace(
    "export class LoomPageFeaturesChild extends JSWindowActorChild",
    "class LoomPageFeaturesChild extends JSWindowActorChild"
  );
  const ChildClass = new Function(
    "JSWindowActorChild",
    `${strippedChild}\nreturn LoomPageFeaturesChild;`
  )(class {});

  const makeChild = (protocol, isTop = true) => {
    const inst = new ChildClass();
    const topBc = { id: 1, isContent: true };
    topBc.top = topBc;
    const subBc = { id: 2, isContent: true, top: topBc };
    Object.defineProperty(inst, "browsingContext", {
      value: isTop ? topBc : subBc,
      configurable: true,
    });
    Object.defineProperty(inst, "document", {
      value: {
        location: { protocol },
        documentElement: { scrollWidth: 1280, scrollHeight: 3200 },
        body: { scrollWidth: 1280, scrollHeight: 3200 },
      },
      configurable: true,
    });
    Object.defineProperty(inst, "contentWindow", {
      value: { innerWidth: 1280, innerHeight: 800, scrollX: 0, scrollY: 420, devicePixelRatio: 1.5 },
      configurable: true,
    });
    return inst;
  };

  for (const proto of ["http:", "https:", "file:"]) {
    const m = makeChild(proto, true).receiveMessage({ name: "LoomPage:GetPageMetrics", data: {} });
    assert.ok(m && m.scrollWidth === 1280 && m.scrollHeight === 3200, `Expected metrics for ${proto}`);
    assert.equal(m.scrollY, 420);
  }
  assert.equal(
    makeChild("about:", true).receiveMessage({ name: "LoomPage:GetPageMetrics", data: {} }),
    null,
    "about: pages should return null for GetPageMetrics"
  );
  assert.equal(
    makeChild("file:", false).receiveMessage({ name: "LoomPage:GetPageMetrics", data: {} }),
    null,
    "Subframe file: documents must return null for GetPageMetrics"
  );
});

test("loom-ui.css enforces Loom Snap toast layering, tall canvas, swatch box-sizing, and region overlay rules", () => {
  const extractCssBlock = (css, selector) => {
    const start = css.indexOf(`${selector} {`);
    assert.ok(start >= 0, `Missing CSS block for ${selector}`);
    let depth = 0;
    for (let i = css.indexOf("{", start); i < css.length; i++) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}") {
        depth--;
        if (depth === 0) return css.slice(start, i + 1);
      }
    }
    throw new Error(`Unclosed CSS block for ${selector}`);
  };
  const getZIndex = block => {
    const m = block.match(/z-index:\s*(\d+)\s*;/);
    assert.ok(m, `Missing numeric z-index in block: ${block.slice(0, 60)}`);
    return Number(m[1]);
  };

  const toastBlock = extractCssBlock(uiCss, "#loom-toast");
  const pickerBlock = extractCssBlock(uiCss, "#loom-snap-picker");
  const regionBlock = extractCssBlock(uiCss, "#loom-snap-region-overlay");
  const editorBlock = extractCssBlock(uiCss, "#loom-snap-editor");

  const toastZ = getZIndex(toastBlock);
  assert.ok(
    toastZ > getZIndex(pickerBlock) &&
      toastZ > getZIndex(regionBlock) &&
      toastZ > getZIndex(editorBlock),
    `#loom-toast z-index (${toastZ}) must sit above all Loom Snap overlays`
  );

  const canvasBlock = extractCssBlock(uiCss, ".loom-snap-canvas");
  assert.ok(
    /&\.is-tall\s*\{[^}]*max-height:\s*none\s*;/.test(canvasBlock) ||
      /\.loom-snap-canvas\.is-tall\s*\{[^}]*max-height:\s*none\s*;/.test(uiCss),
    "Missing .loom-snap-canvas.is-tall { max-height: none; } rule"
  );
  assert.ok(
    /box-sizing:\s*border-box\s*;/.test(canvasBlock) && /margin:\s*auto\s*;/.test(canvasBlock),
    ".loom-snap-canvas must set box-sizing: border-box and margin: auto"
  );

  const swatchBlock = extractCssBlock(uiCss, ".loom-snap-swatch");
  assert.ok(
    /box-sizing:\s*border-box\s*;/.test(swatchBlock) && /padding:\s*0\s*;/.test(swatchBlock),
    ".loom-snap-swatch must set box-sizing: border-box and padding: 0"
  );

  assert.ok(
    /overflow:\s*hidden\s*;/.test(regionBlock),
    "#loom-snap-region-overlay must set overflow: hidden"
  );
  assert.ok(
    /&\.is-dragging\s*\{/.test(regionBlock) || /#loom-snap-region-overlay\.is-dragging\s*\{/.test(uiCss),
    "Missing #loom-snap-region-overlay.is-dragging state rule"
  );
});

// ---------------------------------------------------------------------------
// 10. Sync Consolidation, Expanded Themes WCAG Contrast & 4-Tier Performance
// ---------------------------------------------------------------------------
console.log("\n[10/10] Sync Unification, Expanded Themes (WCAG) & 4-Tier Performance Tests");

test("Sync is removed from About, uses null-safe appendSafe, and deduplicates email display", () => {
  const studioSrc = readLoomFile("browser/components/preferences/loom-studio.mjs");
  const aboutStart = studioSrc.indexOf("  _buildAboutTab() {");
  const aboutEnd = studioSrc.indexOf("  _makeInvertedToggleRow(", aboutStart);
  const aboutBlock = studioSrc.slice(aboutStart, aboutEnd);
  assert.ok(aboutStart > 0 && aboutEnd > aboutStart, "Could not locate _buildAboutTab()");
  assert.ok(!aboutBlock.includes('gotoPref("sync")'), "About tab must not contain legacy Sync button");
  assert.ok(!aboutBlock.includes("about.openSyncBtn"), "about.openSyncBtn must be removed from About tab");

  const syncStart = studioSrc.indexOf("  _buildSyncTab() {");
  const syncEnd = studioSrc.indexOf("  _buildSystemTab() {", syncStart);
  const syncBlock = studioSrc.slice(syncStart, syncEnd);
  assert.ok(syncStart > 0 && syncEnd > syncStart, "Could not locate _buildSyncTab()");
  assert.ok(!syncBlock.includes("accountCard.append("), "Sync accountCard must use appendSafe instead of native .append()");
  assert.ok(/appendSafe\(\s*accountCard/.test(syncBlock), "Sync accountCard must render via appendSafe");
  assert.ok(syncBlock.includes("showSecondaryEmail"), "Sync card must prevent duplicate email lines");
  assert.ok(syncBlock.includes("loom-sync-error-banner"), "Sync card must render error/status banner");
  assert.ok(syncBlock.includes("weave:service:sync:error"), "Sync tab must observe Weave sync error events");
});

test("All 11 Moods & 10 Accents stay in parity across Studio, Chrome, NewTab, Downloads, CSS & WCAG AA/AAA contrast", () => {
  const expectedMoods = [
    "obsidian", "slate", "noir", "pine", "graphite",
    "midnight", "aurora", "alabaster", "sage", "contrast-dark", "contrast-light",
  ];
  const expectedAccents = [
    "mono", "slate", "pine", "sand", "indigo", "amber", "rose", "mint", "cobalt", "coral",
  ];
  const studioSrc = readLoomFile("browser/components/preferences/loom-studio.mjs");
  const expSrc = readLoomFile("browser/base/content/loom-experience.js");
  const ntSrc = readLoomFile("browser/base/content/loom-newtab.js");
  const uiCss = readLoomFile("browser/themes/shared/loom-ui.css");
  const prefCss = readLoomFile("browser/themes/shared/loom-preferences.css");
  const ntCss = readLoomFile("browser/themes/shared/loom-newtab.css");
  const dlCss = readLoomFile("browser/themes/shared/downloads/contentAreaDownloadsView.css");

  for (const m of expectedMoods) {
    assert.ok(studioSrc.includes(`id: "${m}"`), `Missing mood ${m} in loom-studio.mjs`);
    assert.ok(expSrc.includes(`"${m}"`) || expSrc.includes(`${m}:`), `Missing mood ${m} in loom-experience.js`);
    assert.ok(ntSrc.includes(`"${m}"`), `Missing mood ${m} in loom-newtab.js`);
    if (m !== "obsidian") {
      assert.ok(uiCss.includes(`[data-loom-mood="${m}"]`), `Missing mood ${m} in loom-ui.css`);
      assert.ok(prefCss.includes(`[data-loom-mood="${m}"]`), `Missing mood ${m} in loom-preferences.css`);
      assert.ok(ntCss.includes(`[data-loom-mood="${m}"]`), `Missing mood ${m} in loom-newtab.css`);
      assert.ok(dlCss.includes(`[data-loom-mood="${m}"]`), `Missing mood ${m} in contentAreaDownloadsView.css`);
    }
  }
  for (const a of expectedAccents) {
    assert.ok(studioSrc.includes(`id: "${a}"`), `Missing accent ${a} in loom-studio.mjs`);
    assert.ok(ntSrc.includes(`"${a}"`), `Missing accent ${a} in loom-newtab.js`);
    if (a !== "mono") {
      assert.ok(uiCss.includes(`[data-loom-accent="${a}"]`), `Missing accent ${a} in loom-ui.css`);
      assert.ok(prefCss.includes(`[data-loom-accent="${a}"]`), `Missing accent ${a} in loom-preferences.css`);
      assert.ok(ntCss.includes(`[data-loom-accent="${a}"]`), `Missing accent ${a} in loom-newtab.css`);
      assert.ok(dlCss.includes(`[data-loom-accent="${a}"]`), `Missing accent ${a} in contentAreaDownloadsView.css`);
    }
  }

  // Programmatic WCAG 2.1 contrast ratio verification for all 11 moods
  const lum = hex => {
    const h = hex.replace("#", "");
    const [r, g, b] = [0, 2, 4].map(i => {
      const c = parseInt(h.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const palettePairs = [
    ["obsidian", "#0b0c0f", "#121419", "#edeff3", "#8e94a2", 4.5],
    ["slate", "#0b0f14", "#121821", "#edeff3", "#8e94a2", 4.5],
    ["noir", "#100e0d", "#181514", "#edeff3", "#8e94a2", 4.5],
    ["pine", "#0a0f0d", "#121a16", "#edeff3", "#8e94a2", 4.5],
    ["graphite", "#080809", "#111114", "#edeff3", "#8e94a2", 4.5],
    ["midnight", "#0d121f", "#141b2e", "#eef2fc", "#94a3c7", 4.5],
    ["aurora", "#13101b", "#1b1627", "#f3eefb", "#aa9cc7", 4.5],
    ["alabaster", "#f4f5f8", "#ffffff", "#14171f", "#525a6b", 4.5],
    ["sage", "#edf3ef", "#f7faf8", "#131d17", "#445b4e", 4.5],
    ["contrast-dark", "#000000", "#0a0b0e", "#ffffff", "#c4cad6", 10.0],
    ["contrast-light", "#ffffff", "#f5f7fa", "#050608", "#2f3644", 10.0],
  ];
  for (const [id, bg, surf, text, muted, minMuted] of palettePairs) {
    assert.ok(contrast(text, bg) >= 12, `${id} primary text/bg contrast too low`);
    assert.ok(contrast(text, surf) >= 12, `${id} primary text/surface contrast too low`);
    assert.ok(contrast(muted, surf) >= minMuted, `${id} muted/surface contrast below ${minMuted}:1`);
  }
});

test("4-tier Performance Profiles default to Normal, Reduce Motion defaults OFF, and CSS enforces GPU/containment rules", () => {
  const { text: ffPrefs } = readGeckoOrPatch("browser/app/profile/firefox.js");
  const uiCss = readLoomFile("browser/themes/shared/loom-ui.css");
  const prefCss = readLoomFile("browser/themes/shared/loom-preferences.css");
  const ntCss = readLoomFile("browser/themes/shared/loom-newtab.css");

  assert.ok(ffPrefs.includes('pref("loom.perf.mode", "normal");'), "Default performance profile must be 'normal'");
  assert.ok(ffPrefs.includes('pref("loom.perf.reduceMotion", false);'), "Reduce Motion must default to false");
  assert.ok(ffPrefs.includes('pref("loom.perf.blur", true);'), "Missing loom.perf.blur default");
  assert.ok(ffPrefs.includes('pref("loom.perf.shadows", true);'), "Missing loom.perf.shadows default");
  assert.ok(ffPrefs.includes('pref("loom.perf.animations", true);'), "Missing loom.perf.animations default");

  assert.ok(!uiCss.includes("transition: width 160ms"), "Reflowing width transition must be replaced with GPU transform");
  assert.ok(uiCss.includes("contain: layout style;"), "loom-ui.css must apply contain: layout style");
  assert.ok(prefCss.includes("contain: layout style;"), "loom-preferences.css must apply contain: layout style");
  assert.ok(ntCss.includes("contain: layout style;"), "loom-newtab.css must apply contain: layout style");
  assert.ok(
    uiCss.includes('[data-loom-reduce-motion="true"], [data-loom-perf="ultra"], [data-loom-perf-anim="false"]'),
    "loom-ui.css must collapse transitions on reduceMotion/ultra/perf-anim=false"
  );
  assert.ok(
    !uiCss.includes("#loom-fs-fx .loom-fs-black {\n  position: absolute;\n  inset: 0;\n  background-color: #000000;\n  opacity: 0;\n  will-change: opacity;"),
    "Idle #loom-fs-fx must not permanently keep will-change"
  );
});

// ---------------------------------------------------------------------------
// 11. Overlay <-> Firefox Parity & Tracked Gecko Hygiene
// ---------------------------------------------------------------------------
console.log("\n[11/13] Overlay <-> Firefox Parity & Tracked Gecko Hygiene");

test("overlay/ and firefox/ are byte-identical for all overlay files with zero tracked Gecko copies in overlay/", () => {
  assert.ok(fs.existsSync(OVERLAY), "overlay/ directory must exist");
  const walkFiles = dir => {
    const out = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) out.push(...walkFiles(full));
      else if (ent.isFile()) out.push(full);
    }
    return out;
  };
  const overlayFiles = walkFiles(OVERLAY);
  assert.ok(overlayFiles.length > 0, "Expected files in overlay/");
  for (const ovFile of overlayFiles) {
    const rel = path.relative(OVERLAY, ovFile);
    const ffFile = path.join(FF, rel);
    assert.ok(fs.existsSync(ffFile), `Missing firefox/ counterpart for overlay/${rel}`);
    assert.equal(
      Buffer.compare(fs.readFileSync(ovFile), fs.readFileSync(ffFile)),
      0,
      `overlay/${rel} differs from firefox/${rel}`
    );
  }
  const trackedOnly = [
    "browser/themes/shared/downloads/contentAreaDownloadsView.css",
    "browser/components/downloads/content/contentAreaDownloadsView.js",
    "browser/themes/shared/places/sidebar.css",
    "browser/components/sidebar/sidebar.css",
    "browser/themes/shared/downloads/progressmeter.css",
    "browser/app/profile/firefox.js",
  ];
  for (const rel of trackedOnly) {
    assert.ok(
      !fs.existsSync(path.join(OVERLAY, rel)),
      `Tracked upstream Gecko file must not be duplicated in overlay/: ${rel}`
    );
  }
});

// ---------------------------------------------------------------------------
// 12. Light/Dark CSS Parity, Wordmarks & Placeholder Parity
// ---------------------------------------------------------------------------
console.log("\n[12/13] Light/Dark CSS Parity, Wordmarks & i18n Placeholders");

test("loom-ui.css enforces light-mode selector parity, semantic tokens, Windows body overrides & contrast isolation", () => {
  for (const tok of ["--loom-surface-solid:", "--loom-text:", "--loom-text-muted:"]) {
    assert.ok(uiCss.includes(tok), `Missing ${tok} in loom-ui.css`);
  }
  assert.ok(
    uiCss.includes('[privatebrowsingmode="temporary"]:is(:not([data-loom-mood]), [data-loom-mood="obsidian"])'),
    "Private browsing surface override must not clobber light or custom dark moods"
  );
  assert.ok(
    uiCss.includes(':not([data-loom-mood^="contrast-"])') &&
      /:root\[loom-ui="true"\]:is\(\[data-loom-mood="contrast-dark"\],\s*\[data-loom-mood="contrast-light"\]\)\s*\{\s*--loom-ambient-bg-alpha:\s*0\s*!important;\s*--loom-ambient-sidebar-alpha:\s*0\s*!important;/.test(
        uiCss
      ),
    "contrast-dark and contrast-light must lock ambient alphas at 0"
  );

  const lightStart = uiCss.indexOf(" * Light / Pastel Light / High-Contrast Light — Full Cascade-Safe Overrides");
  const lightAltStart = uiCss.indexOf("/* Light, Pastel Light & High Contrast Light Chrome Tokens");
  assert.ok(lightAltStart > 0 && lightStart > 0, "Missing light section");
  const winBlockIdx = uiCss.lastIndexOf("@media (-moz-platform: windows)");
  const lightSection = uiCss.slice(winBlockIdx);

  assert.ok(
    /:root\[loom-ui="true"\]:is\(\[data-loom-mood="alabaster"\],\s*\[data-loom-mood="sage"\],\s*\[data-loom-mood="contrast-light"\]\),\s*:root\[loom-ui="true"\]:is\(\[data-loom-mood="alabaster"\],\s*\[data-loom-mood="sage"\],\s*\[data-loom-mood="contrast-light"\]\)\s*body\s*\{[\s\S]{0,220}--toolbarbutton-icon-fill:\s*var\(--loom-light-icon\)\s*!important;[\s\S]{0,220}--toolbar-field-text-color:\s*var\(--loom-light-ink\)\s*!important;/.test(
      lightSection
    ),
    "Windows light override must target both :root and body with !important"
  );
  assert.ok(
    lightSection.includes("--urlbar-background-color-focus: var(--loom-surface-elevated);") &&
      lightSection.includes("#urlbar:is([focused], [focused=\"true\"], [open]) > .urlbar-background"),
    "Light URL bar focus must use --loom-surface-elevated and :is([focused], [focused=\"true\"], [open])"
  );

  for (const sel of [
    "#loom-sidebar-identity",
    ".loom-util-btn",
    ".loom-space-collapsed-btn",
    ".loom-space-add-btn",
    "#vertical-tabs-newtab-button",
    "#loom-cmd-input",
    "&.is-selected",
    ".loom-glance-header",
    ".loom-dk-action",
    ".loom-dk-mini-btn",
    ".loom-dk-textarea",
    ".loom-dk-host",
    ".loom-ext-item",
    "#loom-extensions-menu",
    "#loom-toast",
    "#loom-onboarding-overlay",
    "#loom-splash-overlay",
    "#loom-sel-bar",
    "#loom-update-panel",
    "menupopup :is(menuitem, menu)",
    "--panel-background-color: var(--loom-surface-elevated) !important;",
    "color: var(--loom-light-ink) !important;",
  ]) {
    assert.ok(lightSection.includes(sel), `Missing light-mode rule/selector in loom-ui.css: ${sel}`);
  }

  for (const perfCheck of [
    ':is([data-loom-mood="alabaster"], [data-loom-mood="sage"], [data-loom-mood="contrast-light"])[data-loom-perf="balanced"]',
    ':is([data-loom-mood="alabaster"], [data-loom-mood="sage"], [data-loom-mood="contrast-light"])[data-loom-perf="quality"]',
    ":focus-visible",
  ]) {
    assert.ok(uiCss.includes(perfCheck), `Missing perf/focus-visible rule in loom-ui.css: ${perfCheck}`);
  }
});

test("loom-preferences.css enforces light-mode overrides, preview grid/vignette, and zero .loom-seg-group typo", () => {
  const prefCss = readLoomFile("browser/themes/shared/loom-preferences.css");
  assert.ok(!prefCss.includes(".loom-seg-group"), "Dead .loom-seg-group typo must be removed");
  for (const needle of [
    "input.loom-text-input:focus",
    ".loom-space-row-icon",
    ".loom-segmented",
    ".loom-kbd-btn:hover",
    ".loom-sync-info-chip",
    ".loom-perf-status-pill",
    '.loom-nt-pv-stage[data-backdrop="grid"]',
    '.loom-nt-pv-stage[data-backdrop="vignette"]',
    ".loom-nt-pv-search-dot",
    ".loom-nt-pv-search-bar",
    ".loom-nt-pv-widget-bar",
    ".loom-nt-pv-widget-line",
    ':is([data-loom-mood="alabaster"], [data-loom-mood="sage"], [data-loom-mood="contrast-light"])[data-loom-perf="balanced"]',
    ':is([data-loom-mood="alabaster"], [data-loom-mood="sage"], [data-loom-mood="contrast-light"])[data-loom-perf="quality"]',
    "*:not(:focus-visible)",
  ]) {
    assert.ok(prefCss.includes(needle), `Missing light/perf selector in loom-preferences.css: ${needle}`);
  }
});

test("loom-newtab.css enforces dark & light Technical Grid, transparent moz-urlbar host, and .loom-nt-link-add-tile", () => {
  const ntCss = readLoomFile("browser/themes/shared/loom-newtab.css");
  assert.ok(!ntCss.includes("body.activity-stream::before"), "Grid must not use nonexistent body.activity-stream::before");
  assert.ok(!ntCss.includes(".loom-nt-preset-btn"), "Dead .loom-nt-preset-btn must be removed");
  assert.ok(!ntCss.includes(".loom-nt-seg-btn"), "Dead .loom-nt-seg-btn must be removed");
  assert.ok(!ntCss.includes(".loom-nt-brand-mark"), "Dead .loom-nt-brand-mark must be removed");

  assert.ok(
    ntCss.includes('[data-loom-nt-backdrop="grid"] body.activity-stream'),
    "Dark New Tab Technical Grid must target body.activity-stream"
  );
  const lightNtStart = ntCss.indexOf(':root:is([data-loom-mood="alabaster"], [data-loom-mood="sage"], [data-loom-mood="contrast-light"])');
  assert.ok(lightNtStart > 0, "Missing light-mode block in loom-newtab.css");
  const lightNt = ntCss.slice(lightNtStart);

  assert.ok(lightNt.includes('&[data-loom-nt-backdrop="grid"] body.activity-stream'), "Light grid must override body.activity-stream");
  assert.ok(
    /& \.search-wrapper moz-urlbar\s*\{[\s\S]{0,260}background:\s*transparent\s*!important;[\s\S]{0,260}border:\s*none\s*!important;[\s\S]{0,260}box-shadow:\s*none\s*!important;[\s\S]{0,260}backdrop-filter:\s*none\s*!important;/.test(
      lightNt
    ),
    "Light .search-wrapper moz-urlbar host must stay transparent/borderless/no-shadow/no-backdrop-filter"
  );
  assert.ok(
    lightNt.includes("& .search-wrapper moz-urlbar .urlbar-background") &&
      lightNt.includes("& .search-wrapper .search-handoff-button"),
    "Light search styling must target .urlbar-background and .search-handoff-button"
  );
  assert.ok(
    /& \.loom-nt-link-add\s*\{[\s\S]{0,120}border:\s*none\s*!important;[\s\S]{0,120}background:\s*transparent\s*!important;/.test(
      lightNt
    ) &&
      /& \.loom-nt-link-add-tile\s*\{[\s\S]{0,160}border:\s*1px dashed rgba\(15,\s*23,\s*42,\s*0\.28\)\s*!important;/.test(
        lightNt
      ),
    "Light + Add tile must apply dashed border to .loom-nt-link-add-tile while keeping .loom-nt-link-add borderless"
  );
  for (const sel of [
    ".loom-nt-link-badge",
    ".loom-nt-preset",
    ".loom-nt-brand-emblem",
    ".loom-nt-emblem",
    "#loom-nt-note",
    ".loom-nt-card-meta",
    "#loom-nt-notes-area::placeholder",
  ]) {
    assert.ok(lightNt.includes(sel), `Missing light-mode selector in loom-newtab.css: ${sel}`);
  }

  const perfStart = ntCss.indexOf("/* Graduated performance tier overrides");
  assert.ok(perfStart > lightNtStart, "Graduated performance overrides must follow light-mode block in loom-newtab.css");
  const perfNt = ntCss.slice(perfStart);
  assert.ok(
    /\[data-loom-perf="ultra"\][^{}]*\[data-loom-perf-shadows="false"\][^{}]*moz-urlbar:is\(\[focused\],\s*:focus-within\):not\(\[popover-open\]\)\s*\.urlbar-background[^{}]*\{[^}]*box-shadow:\s*none\s*!important;/s.test(
      perfNt
    ),
    'loom-newtab.css ultra / perf-shadows="false" must reset focused light moz-urlbar .urlbar-background box-shadow'
  );
});

test("contentAreaDownloadsView.css, places/sidebar.css, progressmeter.css, and wordmarks support light/dark & reduced motion", () => {
  const dlCss = readGeckoOrPatch("browser/themes/shared/downloads/contentAreaDownloadsView.css").text;
  assert.ok(
    !/(?:^|,)\s*#contentAreaDownloadsView\s*[,{]/m.test(dlCss),
    "contentAreaDownloadsView.css must not use bare #contentAreaDownloadsView ID selector (beats :root[data-loom-mood])"
  );
  for (const needle of [
    ".loom-dlp-title",
    ".loom-dlp-btn-subtle",
    ".loom-dlp-btn:not(:disabled):hover",
    ".loom-dl-stat-val",
    ".loom-dl-cat",
    ':root:is([data-loom-perf="ultra"], [data-loom-perf-shadows="false"])',
  ]) {
    assert.ok(dlCss.includes(needle), `Missing light/perf rule in contentAreaDownloadsView.css: ${needle}`);
  }

  const placesCss = readGeckoOrPatch("browser/themes/shared/places/sidebar.css").text;
  assert.ok(placesCss.includes("color-scheme: light dark;"), "places/sidebar.css must declare color-scheme: light dark");
  assert.ok(placesCss.includes("light-dark("), "places/sidebar.css must use light-dark() tokens");

  const revampSbCss = readGeckoOrPatch("browser/components/sidebar/sidebar.css").text;
  assert.ok(
    revampSbCss.includes("color-scheme: dark !important;") &&
      revampSbCss.includes("--sidebar-text-color: #e4e7ee !important;") &&
      revampSbCss.includes('-moz-pref("loom.ui.mood", "alabaster")') &&
      revampSbCss.includes("color-scheme: light !important;") &&
      revampSbCss.includes("--sidebar-text-color: #141821 !important;"),
    "browser/components/sidebar/sidebar.css must enforce dark/light color-scheme and --sidebar-text-color per loom.ui.mood"
  );

  const progCss = readGeckoOrPatch("browser/themes/shared/downloads/progressmeter.css").text;
  assert.ok(progCss.includes("color-scheme: light dark;"), "progressmeter.css must declare color-scheme: light dark");
  assert.ok(progCss.includes("light-dark("), "progressmeter.css must use light-dark() tokens");
  assert.ok(
    progCss.includes("@media (prefers-reduced-motion: reduce)") &&
      progCss.includes('[data-loom-perf="ultra"], [data-loom-perf-anim="false"]'),
    "progressmeter.css must honor reduced-motion and ultra/perf-anim=false"
  );

  for (const svgRel of [
    "browser/branding/unofficial/content/about-wordmark.svg",
    "browser/branding/unofficial/content/firefox-wordmark.svg",
  ]) {
    const svgSrc = readGeckoOrPatch(svgRel).text;
    assert.ok(svgSrc.includes("color-scheme: light dark;"), `${svgRel} missing color-scheme: light dark`);
    assert.ok(svgSrc.includes("light-dark("), `${svgRel} missing light-dark() fill`);
  }
});

test("loom-i18n.mjs placeholders ({var}) match identically between en-US and tr", () => {
  const src = readLoomFile("browser/base/content/loom-i18n.mjs");
  const enStart = src.indexOf('"en-US": {');
  const trStart = src.indexOf("  tr: {");
  const endIdx = src.indexOf("\n};\n", trStart);
  const parseDict = block => {
    const map = new Map();
    for (const m of block.matchAll(/^\s+"([^"]+)":\s*"((?:[^"\\]|\\.)*)"/gm)) {
      const ph = [...m[2].matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map(x => x[1]).sort();
      map.set(m[1], ph);
    }
    return map;
  };
  const enMap = parseDict(src.slice(enStart, trStart));
  const trMap = parseDict(src.slice(trStart, endIdx));
  assert.equal(enMap.size, trMap.size, "Parsed dictionary size mismatch");
  for (const [k, enPh] of enMap) {
    assert.deepEqual(trMap.get(k), enPh, `Placeholder mismatch for i18n key "${k}"`);
  }
});

// ---------------------------------------------------------------------------
// 13. JS Normalization, Polarity-Aware Ambient Cache & Website Theme Sync
// ---------------------------------------------------------------------------
console.log("\n[13/13] JS Normalization, Ambient Polarity & Website Theme Sync");

test("firefox.js declares loom.ui.websiteThemeAutoSync default and Sync allowlist", () => {
  const { text: ffPrefs } = readGeckoOrPatch("browser/app/profile/firefox.js");
  assert.ok(
    ffPrefs.includes('pref("loom.ui.websiteThemeAutoSync", true);'),
    "Missing loom.ui.websiteThemeAutoSync default"
  );
  assert.ok(
    ffPrefs.includes('pref("services.sync.prefs.sync.loom.ui.websiteThemeAutoSync", true);'),
    "Missing services.sync.prefs.sync.loom.ui.websiteThemeAutoSync allowlist"
  );
});

test("normalizeMoodId, normalizeAccentId & normalizePerfMode match across experience, studio, newtab & downloads", () => {
  const dlJsSrc = readGeckoOrPatch("browser/components/downloads/content/contentAreaDownloadsView.js").text;
  const extractSetDefs = (src, names) =>
    names
      .map(n => {
        const m = src.match(new RegExp(`const ${n} = new Set\\([\\s\\S]*?\\);`));
        assert.ok(m, `Could not find ${n}`);
        return m[0];
      })
      .join("\n");

  const makeNormalizers = (src, setNames) =>
    new Function(
      `${extractSetDefs(src, setNames)}\n${extractFn(src, "normalizeMoodId")}\n${extractFn(src, "normalizeAccentId")}\n${extractFn(src, "normalizePerfMode")}\nreturn { normalizeMoodId, normalizeAccentId, normalizePerfMode };`
    )();

  const mods = [
    ["loom-experience.js", makeNormalizers(expSrc, ["VALID_MOODS", "VALID_ACCENTS", "VALID_PERF_MODES"])],
    ["loom-newtab.js", makeNormalizers(ntSrc, ["VALID_MOODS", "VALID_ACCENTS", "VALID_PERF_MODES"])],
    [
      "loom-studio.mjs",
      new Function(
        `const VALID_MOODS = new Set(["obsidian","slate","noir","pine","graphite","midnight","aurora","alabaster","sage","contrast-dark","contrast-light"]);\nconst VALID_ACCENTS = new Set(["mono","slate","pine","sand","indigo","amber","rose","mint","cobalt","coral"]);\n${extractSetDefs(studioSrc, ["VALID_PERF_MODES"])}\n${extractFn(studioSrc, "normalizeMoodId")}\n${extractFn(studioSrc, "normalizeAccentId")}\n${extractFn(studioSrc, "normalizePerfMode")}\nreturn { normalizeMoodId, normalizeAccentId, normalizePerfMode };`
      )(),
    ],
    ["contentAreaDownloadsView.js", makeNormalizers(dlJsSrc, ["VALID_LOOM_MOODS", "VALID_LOOM_ACCENTS", "VALID_LOOM_PERF_MODES"])],
  ];

  const moodCases = [
    ["", "obsidian"],
    [null, "obsidian"],
    [undefined, "obsidian"],
    ["  NULL ", "obsidian"],
    ["undefined", "obsidian"],
    ["default", "obsidian"],
    ["DARK", "obsidian"],
    ["light", "alabaster"],
    ["White", "alabaster"],
    ["paper", "alabaster"],
    ["hc-dark", "contrast-dark"],
    ["high-contrast-dark", "contrast-dark"],
    ["HC-LIGHT", "contrast-light"],
    ["high-contrast-light", "contrast-light"],
    [" SAGE ", "sage"],
    ["unknown-mood", "obsidian"],
  ];
  const accentCases = [
    ["", "mono"],
    [null, "mono"],
    ["undefined", "mono"],
    ["default", "mono"],
    ["white", "mono"],
    [" COBALT ", "cobalt"],
    ["unknown-accent", "mono"],
  ];
  const perfCases = [
    ["", "normal"],
    [null, "normal"],
    ["ECO", "ultra"],
    ["Performance", "quality"],
    ["custom", "custom"],
    ["weird-tier", "normal"],
  ];

  for (const [modName, api] of mods) {
    for (const [raw, exp] of moodCases) {
      assert.equal(api.normalizeMoodId(raw), exp, `${modName} normalizeMoodId(${String(raw)})`);
    }
    for (const [raw, exp] of accentCases) {
      assert.equal(api.normalizeAccentId(raw), exp, `${modName} normalizeAccentId(${String(raw)})`);
    }
    for (const [raw, exp] of perfCases) {
      assert.equal(api.normalizePerfMode(raw), exp, `${modName} normalizePerfMode(${String(raw)})`);
    }
  }
});

test("loom-experience.js handles polarity-aware ambient RGB, colorCache raw storage, websiteThemeAutoSync & popup perf observer", () => {
  const normAmbient = new Function(
    `${extractFn(expSrc, "normalizeAmbientRgb")}; return normalizeAmbientRgb;`
  )();
  const darkRed = normAmbient(230, 30, 30, false);
  const lightRed = normAmbient(230, 30, 30, true);
  assert.ok(darkRed && lightRed && darkRed !== lightRed, `Expected distinct dark vs light ambient RGB: ${darkRed} vs ${lightRed}`);
  const rgbSum = s => s.split(",").reduce((a, x) => a + Number(x.trim()), 0);
  assert.ok(rgbSum(lightRed) < rgbSum(darkRed), `Light ambient RGB (${lightRed}) should be deeper than dark pastel (${darkRed})`);
  assert.equal(normAmbient(128, 128, 128, true), null, "Monochrome gray must return null");

  assert.ok(
    expSrc.includes("colorCache.set(iconUrl, raw);") &&
      expSrc.includes("normalizeAmbientRgb(raw.r, raw.g, raw.b, isLightMood)"),
    "colorCache must store raw weighted RGB and re-normalize per current mood polarity"
  );
  assert.ok(
    expSrc.includes('Services.prefs.addObserver("loom.perf.", popupPrefObs);') &&
      expSrc.includes('Services.prefs.removeObserver("loom.perf.", popupPrefObs);'),
    "popupPrefObs must observe and clean up loom.perf."
  );
  assert.ok(
    expSrc.includes('changedPref === "loom.ui.websiteThemeAutoSync"') &&
      (expSrc.includes("!changedPref ||") || expSrc.includes('changedPref === "" ||')) &&
      expSrc.includes("layout.css.prefers-color-scheme.content-override"),
    "applyAllPrefs must sync website theme override on startup, mood change, and websiteThemeAutoSync change"
  );
  assert.ok(
    studioSrc.includes('"loom.ui.websiteThemeAutoSync"') &&
      studioSrc.includes("return { ok: true, value: normalizeMoodId(rawVal) };") &&
      studioSrc.includes("return { ok: true, value: normalizeAccentId(rawVal) };") &&
      studioSrc.includes("return { ok: true, value: normalizePerfMode(rawVal) };"),
    "loom-studio.mjs must reset websiteThemeAutoSync and normalize mood/accent/perf in backup sanitizer"
  );
});

console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
if (failed > 0) {
  process.exit(1);
}
