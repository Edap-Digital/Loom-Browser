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
  let depth = 0;
  let i = source.indexOf("{", start);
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
  assert.ok(ffPrefs.includes('pref("privacy.trackingprotection.enabled", true);'), "Tracking protection must be enabled for Loom Shield");
});

test("All default Loom keyboard shortcuts are unique with zero collisions across experience & studio", () => {
  const expBlock = expSrc.match(/const DEFAULT_SHORTCUTS = Object\.freeze\(\{([\s\S]*?)\}\);/);
  const studioBlock = studioSrc.match(/const DEFAULT_CUSTOM_SHORTCUTS = \{([\s\S]*?)\};/);
  assert.ok(expBlock && studioBlock, "Could not locate DEFAULT_SHORTCUTS maps");
  const parsePairs = raw => {
    const out = {};
    for (const m of raw.matchAll(/(\w+):\s*"([^"]+)"/g)) {
      out[m[1]] = m[2];
    }
    return out;
  };
  const expMap = parsePairs(expBlock[1]);
  const studioMap = parsePairs(studioBlock[1]);
  assert.deepEqual(expMap, studioMap, "loom-experience.js and loom-studio.mjs shortcuts diverged");
  const vals = Object.values(expMap).map(v => v.toLowerCase());
  assert.equal(new Set(vals).size, vals.length, `Duplicate default shortcuts found: ${vals.join(", ")}`);
});

console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
if (failed > 0) {
  process.exit(1);
}
