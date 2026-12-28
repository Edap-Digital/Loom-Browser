/* This Source Code Form is subject to the terms of the Mozilla Public
* License, v. 2.0. If a copy of the MPL was not distributed with this
* file, You can obtain one at http://mozilla.org/MPL/2.0/. */

"use strict";

/**
 * Loom Browser Experience Controller — by Edap Digital
 *
 * Quiet, handcrafted studio interactions on top of Gecko:
 * 1. Live Pref Sync (moods, custom accents, ambient tint, floating canvas, density, sidebar)
 * 2. Top-Mounted Sidebar Utility Bar & Custom Spaces Switcher (zero hover-jump)
 * 3. 100% Customizable Loom Spaces (dynamic list, icons, colors, homeUrl, Ctrl+Alt+1..9,
 *    SplitView-safe visibility, deleted-space migration, & Tab Context Menu "Move to Space")
 * 4. Loom Split Studio (native Gecko SplitView via Ctrl+Shift+S)
 * 5. Loom Glance (Alt+Click instant floating content preview modal)
 * 6. Edap Digital Dev Kit (Ctrl+Shift+D) + Site Boosts + non-overlapping Perf Pill
 * 7. Clean Copy Link (Ctrl+Shift+C), Command Bar (Ctrl+K), Weaver Focus Mode (Alt+Z),
 *    Media Dock, and RAM Pill
 */
(function initLoomExperience() {
  const XHTML_NS = "http://www.w3.org/1999/xhtml";
  const SVG_NS = "http://www.w3.org/2000/svg";

  const _loomI18n = ChromeUtils.importESModule(
    "chrome://browser/content/loom-i18n.mjs"
  );
  const {
    LOOM_LOCALES,
    t,
    getActiveLocale,
    isLocaleInstalled,
    setBrowserLocale,
    localizeSpaceName,
    getDefaultSpacesForLocale,
  } = _loomI18n;
  const _loomShortcuts = ChromeUtils.importESModule(
    "chrome://browser/content/loom-shortcuts.mjs"
  );
  const _loomPacks = ChromeUtils.importESModule(
    "chrome://browser/content/loom-pack-manager.mjs"
  );
  const {
    LOOM_SHORTCUT_DEFS,
    DEFAULT_SHORTCUTS,
    parseShortcutSpec,
    matchesShortcut,
  } = _loomShortcuts;
  const isMacPlatform =
    typeof _loomI18n.isMacOS === "function"
      ? _loomI18n.isMacOS()
      : AppConstants?.platform === "macosx";
  const formatShortcut =
    typeof _loomShortcuts.formatShortcut === "function"
      ? spec => _loomShortcuts.formatShortcut(spec, isMacPlatform)
      : typeof _loomI18n.formatShortcut === "function"
        ? _loomI18n.formatShortcut
        : shortcut => String(shortcut || "");
  const SHORTCUT_DEF_MAP = Object.create(null);
  for (const def of LOOM_SHORTCUT_DEFS) {
    SHORTCUT_DEF_MAP[def.id] = def;
  }

  const MOOD_ACCENTS = Object.assign(Object.create(null), {
    obsidian: "184, 192, 210",
    slate: "154, 178, 206",
    noir: "203, 187, 168",
    pine: "151, 189, 169",
    graphite: "160, 164, 172",
    midnight: "138, 162, 224",
    aurora: "196, 168, 240",
    alabaster: "100, 116, 148",
    sage: "82, 132, 104",
    "contrast-dark": "255, 255, 255",
    "contrast-light": "20, 24, 34",
  });

  const VALID_MOODS = new Set([
    "obsidian",
    "slate",
    "noir",
    "pine",
    "graphite",
    "midnight",
    "aurora",
    "alabaster",
    "sage",
    "contrast-dark",
    "contrast-light",
  ]);
  const LIGHT_MOODS = new Set(["alabaster", "sage", "contrast-light"]);
  const VALID_ACCENTS = new Set([
    "mono",
    "slate",
    "pine",
    "sand",
    "indigo",
    "amber",
    "rose",
    "mint",
    "cobalt",
    "coral",
  ]);
  const VALID_PERF_MODES = new Set([
    "ultra",
    "balanced",
    "normal",
    "quality",
    "custom",
  ]);

  function normalizeMoodId(raw) {
    const s = String(raw || "").trim().toLowerCase();
    if (!s || s === "null" || s === "undefined" || s === "default" || s === "dark") {
      return "obsidian";
    }
    if (s === "light" || s === "white" || s === "paper") {
      return "alabaster";
    }
    if (s === "hc-dark" || s === "high-contrast-dark") {
      return "contrast-dark";
    }
    if (s === "hc-light" || s === "high-contrast-light") {
      return "contrast-light";
    }
    if (VALID_MOODS.has(s)) {
      return s;
    }
    if (typeof _loomPacks !== "undefined" && _loomPacks.getDynamicThemes().some(th => th.id === s)) {
      return s;
    }
    return "obsidian";
  }

  function normalizeAccentId(raw) {
    const s = String(raw || "").trim().toLowerCase();
    if (!s || s === "null" || s === "undefined" || s === "default" || s === "white") {
      return "mono";
    }
    if (VALID_ACCENTS.has(s)) {
      return s;
    }
    if (typeof _loomPacks !== "undefined" && _loomPacks.getDynamicAccents().some(ac => ac.id === s)) {
      return s;
    }
    return "mono";
  }

  function isLightMoodId(mood) {
    const norm = normalizeMoodId(mood);
    if (LIGHT_MOODS.has(norm)) {
      return true;
    }
    const dyn = _loomPacks.getDynamicThemes().find(th => th.id === norm);
    return Boolean(dyn?.light);
  }

  function isCurrentMoodLight() {
    return isLightMoodId(getPref("loom.ui.mood", "string", "obsidian"));
  }

  function normalizePerfMode(raw) {
    const s = String(raw || "").trim().toLowerCase();
    if (s === "eco") {
      return "ultra";
    }
    if (s === "performance") {
      return "quality";
    }
    return VALID_PERF_MODES.has(s) ? s : "normal";
  }

  function isMotionReduced() {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      return true;
    }
    if (getPref("loom.perf.reduceMotion", "bool", false)) {
      return true;
    }
    const mode = normalizePerfMode(getPref("loom.perf.mode", "string", "normal"));
    if (mode === "ultra") {
      return true;
    }
    return !getPref("loom.perf.animations", "bool", true);
  }

  function syncPerfRootAttrs(root) {
    if (!root) {
      return;
    }
    const perfMode = normalizePerfMode(getPref("loom.perf.mode", "string", "normal"));
    const reduceMotion = getPref("loom.perf.reduceMotion", "bool", false);
    const perfBlur = getPref("loom.perf.blur", "bool", true);
    const perfShadows = getPref("loom.perf.shadows", "bool", true);
    const perfAnim = getPref("loom.perf.animations", "bool", true);
    const perfPreviewAnim = getPref("loom.perf.tabPreviewAnim", "bool", true);
    root.setAttribute("data-loom-perf", perfMode);
    root.setAttribute("data-loom-reduce-motion", String(reduceMotion));
    root.setAttribute("data-loom-perf-blur", String(perfBlur));
    root.setAttribute("data-loom-perf-shadows", String(perfShadows));
    root.setAttribute("data-loom-perf-anim", String(perfAnim));
    root.setAttribute("data-loom-perf-preview-anim", String(perfPreviewAnim));
  }

  const CURATED_PALETTE = [
    "156, 172, 204",
    "148, 186, 206",
    "150, 190, 172",
    "182, 168, 206",
    "204, 168, 178",
    "206, 184, 152",
    "148, 188, 186",
    "170, 178, 204",
  ];

  // Unambiguous cross-site tracking parameters stripped globally
  const TRACKING_PARAMS = new Set([
    "fbclid",
    "gclid",
    "dclid",
    "gbraid",
    "wbraid",
    "yclid",
    "mc_cid",
    "mc_eid",
    "igshid",
    "ref_src",
    "ref_url",
    "spm",
    "_hsenc",
    "_hsmi",
    "mkt_tok",
    "vero_id",
    "oly_anon_id",
    "oly_enc_id",
    "wickedid",
    "twclid",
    "msclkid",
  ]);

  // Ambiguous params (s, t, si, ref) scoped strictly to domains where they are trackers
  const DOMAIN_TRACKING_PARAMS = [
    { hosts: ["x.com", "twitter.com"], params: new Set(["s", "t"]) },
    {
      hosts: ["youtube.com", "youtu.be", "open.spotify.com"],
      params: new Set(["si"]),
    },
    { hosts: ["producthunt.com"], params: new Set(["ref"]) },
  ];

  const ICON_SHAPES = Object.assign(Object.create(null), {
    grid: [
      ["rect", { x: 2.5, y: 2.5, width: 4.5, height: 4.5, rx: 1 }],
      ["rect", { x: 9, y: 2.5, width: 4.5, height: 4.5, rx: 1 }],
      ["rect", { x: 2.5, y: 9, width: 4.5, height: 4.5, rx: 1 }],
      ["rect", { x: 9, y: 9, width: 4.5, height: 4.5, rx: 1 }],
    ],
    briefcase: [
      ["rect", { x: 2, y: 5, width: 12, height: 8.5, rx: 1.5 }],
      ["path", { d: "M5.5 5V3.5A1.5 1.5 0 0 1 7 2h2a1.5 1.5 0 0 1 1.5 1.5V5" }],
      ["path", { d: "M2 8.5h12" }],
    ],
    code: [
      ["path", { d: "M5.5 4.5 2 8l3.5 3.5" }],
      ["path", { d: "M10.5 4.5 14 8l-3.5 3.5" }],
      ["path", { d: "M9 3 7 13" }],
    ],
    book: [
      ["path", { d: "M2.5 3.5h4.2A2.3 2.3 0 0 1 9 5.8V13a1.8 1.8 0 0 0-1.8-1.5H2.5z" }],
      ["path", { d: "M13.5 3.5H9.3A2.3 2.3 0 0 0 7 5.8V13a1.8 1.8 0 0 1 1.8-1.5h4.7z" }],
    ],
    compass: [
      ["circle", { cx: 8, cy: 8, r: 5.5 }],
      ["path", { d: "m10.4 5.6-1.4 3.4-3.4 1.4 1.4-3.4z" }],
    ],
    globe: [
      ["circle", { cx: 8, cy: 8, r: 5.5 }],
      ["path", { d: "M2.5 8h11M8 2.5c1.7 1.6 2.5 3.4 2.5 5.5S9.7 11.9 8 13.5C6.3 11.9 5.5 10.1 5.5 8S6.3 4.1 8 2.5z" }],
    ],
    layers: [
      ["path", { d: "M8 2.5 13.5 5.5 8 8.5 2.5 5.5z" }],
      ["path", { d: "M2.5 8.5 8 11.5l5.5-3" }],
      ["path", { d: "M2.5 11.2 8 14.2l5.5-3" }],
    ],
    terminal: [
      ["rect", { x: 2, y: 2.5, width: 12, height: 11, rx: 1.8 }],
      ["path", { d: "M4.8 6.5 7 8.5l-2.2 2" }],
      ["path", { d: "M8.5 10.5h2.8" }],
    ],
    pen: [["path", { d: "M11.3 2.7a1.7 1.7 0 0 1 2.4 2.4L6.2 12.6 2.8 13.5l.9-3.4z" }]],
    music: [
      ["path", { d: "M6.5 11.8V4.2l7-1.4v7.6" }],
      ["circle", { cx: 4.8, cy: 11.8, r: 1.7 }],
      ["circle", { cx: 11.8, cy: 10.4, r: 1.7 }],
    ],
    film: [
      ["rect", { x: 2, y: 3, width: 12, height: 10, rx: 1.6 }],
      ["path", { d: "M5 3v10M11 3v10M2 6.5h3M11 6.5h3M2 9.5h3M11 9.5h3" }],
    ],
    cart: [
      ["path", { d: "M2.2 3h1.8l1.4 6.8h6.8l1.3-4.8H4.6" }],
      ["circle", { cx: 6.2, cy: 12.5, r: 1 }],
      ["circle", { cx: 11.4, cy: 12.5, r: 1 }],
    ],
    star: [["path", { d: "m8 2.4 1.7 3.5 3.8.6-2.8 2.7.7 3.8L8 11.2 4.6 13l.7-3.8-2.8-2.7 3.8-.6z" }]],
    folder: [["path", { d: "M2 4.5A1.5 1.5 0 0 1 3.5 3h2.8l1.4 1.6h4.8A1.5 1.5 0 0 1 14 6.1v5.9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 12z" }]],
    mail: [
      ["rect", { x: 2, y: 3.5, width: 12, height: 9, rx: 1.5 }],
      ["path", { d: "m2.5 4.5 5.5 4 5.5-4" }],
    ],
    home: [
      ["path", { d: "M2.5 7.5 8 2.8l5.5 4.7" }],
      ["path", { d: "M4 6.5v6.5h8V6.5" }],
    ],
    settings: [
      ["circle", { cx: 8, cy: 8, r: 2.2 }],
      ["path", { d: "M8 2.2v1.4M8 12.4v1.4M2.2 8h1.4M12.4 8h1.4M3.9 3.9l1 1M11.1 11.1l1 1M12.1 3.9l-1 1M4.9 11.1l-1 1" }],
    ],
    command: [["path", { d: "M5.5 5.5V4a1.5 1.5 0 1 0-1.5 1.5h8A1.5 1.5 0 1 0 10.5 4v8a1.5 1.5 0 1 0 1.5-1.5H4A1.5 1.5 0 1 0 5.5 12z" }]],
    sleep: [["path", { d: "M12.5 9.8A5.5 5.5 0 1 1 6.2 3.5a4.5 4.5 0 0 0 6.3 6.3z" }]],
    focus: [["path", { d: "M2.5 6V3.5A1 1 0 0 1 3.5 2.5H6M10 2.5h2.5a1 1 0 0 1 1 1V6M13.5 10v2.5a1 1 0 0 1-1 1H10M6 13.5H3.5a1 1 0 0 1-1-1V10" }]],
    split: [
      ["rect", { x: 2, y: 2.5, width: 12, height: 11, rx: 1.8 }],
      ["path", { d: "M8 2.5v11" }],
    ],
    sliders: [
      ["path", { d: "M3 4.5h10M3 8h10M3 11.5h10" }],
      ["circle", { cx: 6, cy: 4.5, r: 1.3, fill: "currentColor" }],
      ["circle", { cx: 10.5, cy: 8, r: 1.3, fill: "currentColor" }],
      ["circle", { cx: 7, cy: 11.5, r: 1.3, fill: "currentColor" }],
    ],
    user: [
      ["circle", { cx: 8, cy: 5.5, r: 2.7 }],
      ["path", { d: "M3 13.5c.8-2.6 2.8-3.8 5-3.8s4.2 1.2 5 3.8" }],
    ],
    pin: [["path", { d: "M9.8 2.5 13.5 6.2l-2.3 2.3.5 2.5-1.5 1.5-2.7-2.7-3.5 3.5-.7-.7 3.5-3.5-2.7-2.7L5.6 5l2.5.5z" }]],
    plus: [["path", { d: "M8 3v10M3 8h10" }]],
    shield: [["path", { d: "M8 2 13 4v4c0 3.2-2.1 5.1-5 6-2.9-.9-5-2.8-5-6V4z" }]],
    link: [
      ["path", { d: "M6.5 9.5 9.5 6.5" }],
      ["path", { d: "M5.2 10.8a2.5 2.5 0 0 1 0-3.5l1.5-1.5a2.5 2.5 0 0 1 3.5 0" }],
      ["path", { d: "M10.8 5.2a2.5 2.5 0 0 1 0 3.5l-1.5 1.5a2.5 2.5 0 0 1-3.5 0" }],
    ],
    search: [
      ["circle", { cx: 7.2, cy: 7.2, r: 4.5 }],
      ["path", { d: "m10.7 10.7 3 3" }],
    ],
    arrowUpRight: [["path", { d: "M4.5 11.5 11.5 4.5M6 4.5h5.5V10" }]],
    volumeOn: [
      ["path", { d: "M2.5 6.3h2.6l3.4-2.8v9L5.1 9.7H2.5z" }],
      ["path", { d: "M11 5.8a3.2 3.2 0 0 1 0 4.4M12.8 4a5.6 5.6 0 0 1 0 8" }],
    ],
    volumeOff: [
      ["path", { d: "M2.5 6.3h2.6l3.4-2.8v9L5.1 9.7H2.5z" }],
      ["path", { d: "m11 6.2 3 3.6M14 6.2l-3 3.6" }],
    ],
    close: [["path", { d: "m4 4 8 8M12 4l-8 8" }]],
    eye: [
      ["path", { d: "M1.8 8s2.4-4 6.2-4 6.2 4 6.2 4-2.4 4-6.2 4-6.2-4-6.2-4z" }],
      ["circle", { cx: 8, cy: 8, r: 1.7 }],
    ],
    refresh: [
      ["path", { d: "M13 8a5 5 0 1 1-1.3-3.4" }],
      ["path", { d: "M13 2.8v2.6h-2.6" }],
    ],
    trash: [["path", { d: "M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" }]],
    swatch: [
      ["circle", { cx: 8, cy: 8, r: 5.2 }],
      ["path", { d: "M8 2.8v10.4" }],
    ],
    flipDock: [
      ["path", { d: "M8 2.6v10.8" }],
      ["path", { d: "m5.2 5.4 2.8-2.8 2.8 2.8" }],
      ["path", { d: "m5.2 10.6 2.8 2.8 2.8-2.8" }],
    ],
    history: [
      ["path", { d: "M3.2 8a4.8 4.8 0 1 0 1.4-3.4" }],
      ["path", { d: "M3.2 3.2v2.4h2.4" }],
      ["path", { d: "M8 5.4V8l2 1.2" }],
    ],
    download: [
      ["path", { d: "M8 2.8v7.2" }],
      ["path", { d: "m5.2 7.4 2.8 2.8 2.8-2.8" }],
      ["path", { d: "M3 12.6h10" }],
    ],
    key: [
      ["circle", { cx: "5.4", cy: "8", r: "2.4" }],
      ["path", { d: "M7.8 8h5.4" }],
      ["path", { d: "M11.2 8v2.2" }],
      ["path", { d: "M13 8v1.6" }],
    ],
    puzzle: [
      [
        "path",
        {
          d: "M6.2 3.4a1.3 1.3 0 1 1 2.6 0h2.8v2.8a1.3 1.3 0 1 1 0 2.6v2.8H8.8a1.3 1.3 0 1 0-2.6 0H3.4V8.8a1.3 1.3 0 1 0 0-2.6V3.4h2.8Z",
        },
      ],
    ],
    print: [
      ["path", { d: "M4.5 6V3h7v3" }],
      ["rect", { x: "2.6", y: "6", width: "10.8", height: "4.6", rx: "1.2" }],
      ["path", { d: "M4.5 9.2h7v3.8h-7z" }],
    ],
    save: [
      ["path", { d: "M3.2 2.8h7.6l2 2v8.4H3.2z" }],
      ["path", { d: "M5.2 2.8v3.2h5.2V2.8" }],
      ["path", { d: "M5 13.2V9.4h6v3.8" }],
    ],
    fullscreen: [
      ["path", { d: "M2.8 6V2.8H6" }],
      ["path", { d: "M10 2.8h3.2V6" }],
      ["path", { d: "M13.2 10v3.2H10" }],
      ["path", { d: "M6 13.2H2.8V10" }],
    ],
    camera: [
      ["path", { d: "M2.5 5.2A1.5 1.5 0 0 1 4 3.7h1.4l.9-1.4h3.4l.9 1.4H12a1.5 1.5 0 0 1 1.5 1.5v6.6a1.5 1.5 0 0 1-1.5 1.5H4a1.5 1.5 0 0 1-1.5-1.5z" }],
      ["circle", { cx: "8", cy: "8.4", r: "2.3" }],
    ],
    cloud: [
      ["path", { d: "M4.5 12.2h7.2a2.6 2.6 0 0 0 .4-5.2A3.7 3.7 0 0 0 5 6.1a2.7 2.7 0 0 0-.5 6.1z" }],
    ],
    copy: [
      ["rect", { x: "5.2", y: "5.2", width: "8", height: "8", rx: "1.4" }],
      ["path", { d: "M10.8 5.2V3.8A1.3 1.3 0 0 0 9.5 2.5H3.8A1.3 1.3 0 0 0 2.5 3.8v5.7a1.3 1.3 0 0 0 1.3 1.3h1.4" }],
    ],
    translate: [
      ["path", { d: "M2.5 4h6M5.5 2.5V4M7.2 4c-.6 2.5-2.1 4.6-4.4 6M3.8 6.4c.9 1.3 2 2.4 3.4 3.2" }],
      ["path", { d: "M9 13.5 11.4 7l2.4 6.5M9.8 11.4h3.2" }],
    ],
    note: [
      ["rect", { x: "2.8", y: "2.2", width: "10.4", height: "11.6", rx: "1.6" }],
      ["path", { d: "M5.2 5.6h5.6M5.2 8.2h5.6M5.2 10.8h3.4" }],
    ],
    sun: [
      ["circle", { cx: "8", cy: "8", r: "2.8" }],
      ["path", { d: "M8 2v1.4M8 12.6V14M2 8h1.4M12.6 8H14M3.8 3.8l1 1M11.2 11.2l1 1M12.2 3.8l-1 1M4.8 11.2l-1 1" }],
    ],
    sparkles: [
      ["path", { d: "M8 2.2 9.1 5.6 12.5 6.7 9.1 7.8 8 11.2 6.9 7.8 3.5 6.7 6.9 5.6z" }],
      ["path", { d: "M12.5 10.4 13 12l1.6.5-1.6.5-.5 1.6-.5-1.6-1.6-.5 1.6-.5z" }],
    ],
    snowflake: [
      ["path", { d: "M8 2v12M2.8 5l10.4 6M13.2 5 2.8 11" }],
      ["path", { d: "M6.5 3.3 8 4.6l1.5-1.3M6.5 12.7 8 11.4l1.5 1.3" }],
    ],
    undo: [
      ["path", { d: "M4 6.2H9.8a3.2 3.2 0 1 1 0 6.4H6.5" }],
      ["path", { d: "M6.4 3.8 4 6.2l2.4 2.4" }],
    ],
    rectTool: [
      ["rect", { x: "2.5", y: "3.5", width: "11", height: "9", rx: "1.5" }],
    ],
    blurTool: [
      ["rect", { x: "2.5", y: "2.5", width: "4.5", height: "4.5", rx: "0.7" }],
      ["rect", { x: "9", y: "2.5", width: "4.5", height: "4.5", rx: "0.7" }],
      ["rect", { x: "2.5", y: "9", width: "4.5", height: "4.5", rx: "0.7" }],
      ["rect", { x: "9", y: "9", width: "4.5", height: "4.5", rx: "0.7" }],
    ],
    info: [
      ["circle", { cx: "8", cy: "8", r: "5.4" }],
      ["path", { d: "M8 7.4v3.4" }],
      ["circle", { cx: "8", cy: "5.2", r: "0.55", fill: "currentColor", stroke: "none" }],
    ],
    power: [
      ["path", { d: "M8 2.6v5" }],
      ["path", { d: "M4.8 4.6a4.8 4.8 0 1 0 6.4 0" }],
    ],
    window: [
      ["rect", { x: "2.4", y: "3", width: "11.2", height: "10", rx: "1.8" }],
      ["path", { d: "M2.4 6.2h11.2" }],
    ],
  });

  const HEX_COLOR_RE =
    /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
  const ALLOWED_SPACE_ABOUT_URLS = new Set([
    "about:newtab",
    "about:home",
    "about:blank",
  ]);
  const SAFE_FAVICON_RE =
    /^(?:page-icon:|chrome:\/\/|data:image\/(?:png|jpeg|jpg|gif|webp|x-icon|vnd\.microsoft\.icon);base64,)/i;

  const colorCache = new Map();
  const MAX_CACHE_SIZE = 100;
  let sampleCanvas = null;
  let sampleCtx = null;
  let faviconSampleToken = 0;
  let activeFaviconImg = null;
  let lastAmbientRgb = "";

  let spacesList = getDefaultSpacesForLocale();
  let activeSpaceId = "general";
  let isSyncingSpaces = false;
  let pendingSpaceSync = false;
  let isApplyingPrefs = false;
  let isSleepingTabs = false;
  let lastRamStatsKey = "";
  const lifecycleAC = new AbortController();

  // Hot boolean pref cache refreshed in applyAllPrefs() to avoid repeated XPCOM crossings
  const hotPrefs = {
    ambientTint: true,
    spaces: true,
    pinnedGlobal: true,
    commandBar: true,
    focusMode: true,
    cleanCopy: true,
    devkit: true,
    showSpaceName: true,
  };

  function getActiveShortcutSpec(id) {
    try {
      const parsed = JSON.parse(getPref("loom.shortcuts.custom", "string", "{}"));
      if (parsed && typeof parsed === "object" && typeof parsed[id] === "string" && parsed[id].trim()) {
        return parsed[id].trim();
      }
    } catch { }
    return DEFAULT_SHORTCUTS[id] || "";
  }

  function getActiveShortcutLabel(id) {
    return formatShortcut(getActiveShortcutSpec(id));
  }

  function loadHotShortcuts() {
    let custom = {};
    try {
      const parsed = JSON.parse(getPref("loom.shortcuts.custom", "string", "{}"));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        custom = parsed;
      }
    } catch { }
    const out = {};
    for (const [id, def] of Object.entries(DEFAULT_SHORTCUTS)) {
      out[id] =
        parseShortcutSpec(custom[id], def) || parseShortcutSpec(def, def);
    }
    return out;
  }

  let hotShortcuts = {
    commandBar: parseShortcutSpec(DEFAULT_SHORTCUTS.commandBar),
    focusMode: parseShortcutSpec(DEFAULT_SHORTCUTS.focusMode),
    splitView: parseShortcutSpec(DEFAULT_SHORTCUTS.splitView),
    snap: parseShortcutSpec(DEFAULT_SHORTCUTS.snap),
    cleanCopy: parseShortcutSpec(DEFAULT_SHORTCUTS.cleanCopy),
    devKit: parseShortcutSpec(DEFAULT_SHORTCUTS.devKit),
    darkMode: parseShortcutSpec(DEFAULT_SHORTCUTS.darkMode),
  };

  function syncNativeKeysetConflicts() {
    const keySearch = document.getElementById("key_search");
    if (keySearch) {
      const b = hotShortcuts.commandBar;
      const ownsCtrlK = Boolean(
        hotPrefs.commandBar &&
        b &&
        b.accel &&
        !b.alt &&
        !b.shift &&
        b.key === "k"
      );
      if (ownsCtrlK) {
        keySearch.setAttribute("disabled", "true");
      } else {
        keySearch.removeAttribute("disabled");
      }
    }

    const keyScreenshot = document.getElementById("key_screenshot");
    if (keyScreenshot) {
      const b = hotShortcuts.snap;
      const ownsCtrlShiftS = Boolean(
        b && b.accel && !b.alt && b.shift && b.key === "s"
      );
      if (ownsCtrlShiftS) {
        keyScreenshot.setAttribute("disabled", "true");
      } else {
        keyScreenshot.removeAttribute("disabled");
      }
    }
  }

  let onboardingOverlayEl = null;
  let onboardingTimer = null;
  let onboardingAC = null;
  let onboardingMigObserver = null;

  function safeRun(label, fn, fallback = undefined) {
    try {
      const res = fn();
      if (res && typeof res.then === "function") {
        return res.catch(err => {
          console.error(`[Loom:${label}]`, err);
          return fallback;
        });
      }
      return res;
    } catch (err) {
      console.error(`[Loom:${label}]`, err);
      return fallback;
    }
  }

  let sidebarTopEl = null;
  let utilityRowEl = null;
  let headerIdentityEl = null;
  let spaceHeaderDotEl = null;
  let spaceHeaderLabelEl = null;
  let settingsQuickBtn = null;
  let commandQuickBtn = null;
  let devkitQuickBtn = null;
  let flipDockBtn = null;
  let spacesBarEl = null;
  let spaceCollapsedBtn = null;
  let spaceExpandedStrip = null;
  let mediaJumpBtn = null;

  let ramPillEl = null;
  let ramLabelEl = null;
  let ramCompactEl = null;
  let pendingStatsFrame = 0;
  let ramResetTimer = null;

  let mediaDockEl = null;
  let mediaTitleEl = null;
  let mediaIconEl = null;
  let mediaMuteBtn = null;
  let trackedMediaTab = null;
  let mediaDockRaf = 0;
  let lastMediaTitle = "";
  let lastMediaIcon = "";
  let lastMediaMuted = null;

  let commandOverlayEl = null;
  let commandInputEl = null;
  let commandListEl = null;
  let commandItems = [];
  let commandSelectedIdx = 0;
  let commandFocusRaf = 0;
  let previousFocusEl = null;

  let glanceOverlayEl = null;
  let glanceUrlEl = null;
  let glanceFrameWrapEl = null;
  let glanceBrowserEl = null;
  let glanceProgressListener = null;
  let glanceOpenRaf = 0;
  let glanceCurrentUrl = "";
  let glanceUserContextId = 0;
  let glanceTriggeringPrincipal = null;

  let devkitDrawerEl = null;
  let devkitHostEl = null;
  let devkitCssAreaEl = null;
  let devkitPerfBtn = null;
  let devkitLastHost = null;

  let perfHudEl = null;
  let perfHudRaf = 0;
  let perfHudEnabledState = false;
  let perfFrames = 0;
  let perfLastSample = 0;

  let toastEl = null;
  let toastTimer = null;
  let focusRevealTopTimer = null;
  let focusRevealSidebarTimer = null;

  let closeSnapPickerOrRegionHook = null;
  let handleSnapEditorKeyDownHook = null;
  let isSnapBlockingShortcutsHook = null;

  function getSharedBoostState() {
    try {
      const globalObj = Cu.getGlobalForObject(Services);
      if (!globalObj.__loomBoostState) {
        globalObj.__loomBoostState = { uri: null, cssKey: "" };
      }
      return globalObj.__loomBoostState;
    } catch {
      if (!window.__loomBoostStateFallback) {
        window.__loomBoostStateFallback = { uri: null, cssKey: "" };
      }
      return window.__loomBoostStateFallback;
    }
  }

  function isSafeFaviconUrl(url) {
    return typeof url === "string" && SAFE_FAVICON_RE.test(url);
  }

  function normalizeSearchText(str) {
    try {
      return String(str || "")
        .toLocaleLowerCase(getActiveLocale())
        .normalize("NFC");
    } catch {
      return String(str || "").toLowerCase();
    }
  }

  function sanitizeSpaceHomeUrl(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed) {
      return "";
    }
    const lower = trimmed.toLowerCase();
    if (ALLOWED_SPACE_ABOUT_URLS.has(lower)) {
      return lower;
    }
    try {
      const candidate = /^https?:\/\//i.test(trimmed)
        ? trimmed
        : /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
          ? ""
          : `https://${trimmed}`;
      if (!candidate) {
        return "";
      }
      const parsed = new URL(candidate);
      if (
        (parsed.protocol === "http:" || parsed.protocol === "https:") &&
        parsed.hostname
      ) {
        return parsed.href;
      }
    } catch { }
    return "";
  }

  function isBalancedSafeCss(css) {
    if (typeof css !== "string" || css.length > 65536) {
      return false;
    }
    // Disallow breaking out via nested @-moz-document or remote @import
    if (/@-moz-document\b|@import\b/i.test(css)) {
      return false;
    }
    let depth = 0;
    let inSingle = false;
    let inDouble = false;
    let inComment = false;
    for (let i = 0; i < css.length; i++) {
      const ch = css[i];
      const next = css[i + 1];
      if (inComment) {
        if (ch === "*" && next === "/") {
          inComment = false;
          i++;
        }
        continue;
      }
      if (inSingle) {
        if (ch === "\\") {
          i++;
        } else if (ch === "'") {
          inSingle = false;
        }
        continue;
      }
      if (inDouble) {
        if (ch === "\\") {
          i++;
        } else if (ch === '"') {
          inDouble = false;
        }
        continue;
      }
      if (ch === "/" && next === "*") {
        inComment = true;
        i++;
      } else if (ch === "'") {
        inSingle = true;
      } else if (ch === '"') {
        inDouble = true;
      } else if (ch === "{") {
        depth++;
      } else if (ch === "}") {
        depth--;
        if (depth < 0) {
          return false;
        }
      }
    }
    return depth === 0 && !inSingle && !inDouble && !inComment;
  }

  function isPopupOrChromelessWindow() {
    const root = document.documentElement;
    if (!root) {
      return true;
    }
    if (
      !window.toolbar?.visible ||
      root.hasAttribute("popup-window") ||
      root.hasAttribute("mini-window") ||
      root.hasAttribute("chromeless-window") ||
      root.hasAttribute("web-extension-popup-window") ||
      root.hasAttribute("taskbartab")
    ) {
      return true;
    }
    const ch = root.getAttribute("chromehidden") || "";
    return ch.split(/\s+/).includes("toolbar");
  }

  function getPref(name, type, fallback) {
    try {
      if (type === "bool") {
        return Services.prefs.getBoolPref(name, fallback);
      }
      if (type === "int") {
        return Services.prefs.getIntPref(name, fallback);
      }
      return Services.prefs.getStringPref(name, fallback);
    } catch {
      return fallback;
    }
  }

  function readSpacesList() {
    try {
      const raw = getPref("loom.spaces.list", "string", "");
      if (!raw) {
        return getDefaultSpacesForLocale();
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || !parsed.length) {
        return getDefaultSpacesForLocale();
      }
      const cleaned = [];
      const seen = new Set();
      for (const item of parsed) {
        if (!item || typeof item !== "object") {
          continue;
        }
        const id = String(item.id || "").trim();
        const name = String(item.name || "").trim();
        if (!id || !name || seen.has(id)) {
          continue;
        }
        seen.add(id);
        cleaned.push({
          id,
          name,
          icon: Object.hasOwn(ICON_SHAPES, item.icon) ? item.icon : "grid",
          color:
            typeof item.color === "string" && HEX_COLOR_RE.test(item.color)
              ? item.color
              : "#d4d7df",
          homeUrl: sanitizeSpaceHomeUrl(item.homeUrl),
          userContextId:
            Number.isInteger(item.userContextId) &&
              item.userContextId >= 0 &&
              item.userContextId <= 4
              ? item.userContextId
              : 0,
        });
      }
      return cleaned.length ? cleaned : getDefaultSpacesForLocale();
    } catch {
      return getDefaultSpacesForLocale();
    }
  }

  function getActiveSpace() {
    return spacesList.find(s => s.id === activeSpaceId) || spacesList[0];
  }

  function getActiveSpaceHomeUrl() {
    const space = getActiveSpace();
    return sanitizeSpaceHomeUrl(space?.homeUrl);
  }

  function getActiveSpaceContainerId() {
    const space = getActiveSpace();
    return Number.isInteger(space?.userContextId) && space.userContextId > 0
      ? space.userContextId
      : 0;
  }

  function getMoodAccentRgb() {
    const mood = normalizeMoodId(getPref("loom.ui.mood", "string", "obsidian"));
    if (Object.hasOwn(MOOD_ACCENTS, mood)) {
      return MOOD_ACCENTS[mood];
    }
    const dyn = _loomPacks.getDynamicThemes().find(th => th.id === mood);
    if (dyn?.ambientRgb) {
      return dyn.ambientRgb;
    }
    return MOOD_ACCENTS.obsidian;
  }

  function el(tag, attrs = {}, ...children) {
    const node = document.createElementNS(XHTML_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null) {
        continue;
      }
      if (k === "className") {
        node.className = v;
      } else if (k === "style") {
        if (typeof v === "object" && !Array.isArray(v)) {
          Object.assign(node.style, v);
        } else {
          node.setAttribute("style", String(v));
        }
      } else if (k.startsWith("on") && typeof v === "function") {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (typeof v === "boolean") {
        if (v) {
          node.setAttribute(k, "");
        }
      } else {
        node.setAttribute(k, String(v));
      }
    }
    for (const child of children) {
      if (child === null || child === undefined) {
        continue;
      }
      if (typeof child === "string") {
        node.appendChild(document.createTextNode(child));
      } else {
        node.appendChild(child);
      }
    }
    return node;
  }

  function svgIcon(name, size = 14) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.5");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    const shapes = Object.hasOwn(ICON_SHAPES, name)
      ? ICON_SHAPES[name]
      : ICON_SHAPES.grid;
    for (const [tag, attrs] of shapes) {
      const shape = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) {
        shape.setAttribute(k, String(v));
      }
      svg.appendChild(shape);
    }
    return svg;
  }

  function getActiveHostname() {
    try {
      const uri = window.gBrowser?.selectedBrowser?.currentURI;
      if (!uri || !/^https?$/i.test(uri.scheme)) {
        return "";
      }
      return uri.host || "";
    } catch {
      return "";
    }
  }

  function openStudioTab(tabId = "appearance") {
    try {
      Services.prefs.setStringPref("loom.studio.pendingTab", tabId);
    } catch { }
    window.openPreferences?.("loom");
    try {
      Services.obs.notifyObservers(null, "loom-studio-select-tab", tabId);
    } catch { }
  }

  /* ------------------------------------------------------------------------
   * 1. Live Pref Sync
   * ------------------------------------------------------------------------ */

  let isRepairingSidebarState = false;

  function ensureVerticalSidebarIntegrity() {
    if (isRepairingSidebarState) {
      return;
    }
    isRepairingSidebarState = true;
    try {
      const revamp = getPref("sidebar.revamp", "bool", true);
      const vertical = getPref("sidebar.verticalTabs", "bool", true);
      const visibility = getPref(
        "sidebar.visibility",
        "string",
        "expand-on-hover"
      );

      if (!revamp) {
        Services.prefs.setBoolPref("sidebar.revamp", true);
      }
      if (!vertical) {
        Services.prefs.setBoolPref("sidebar.verticalTabs", true);
      }
      if (visibility === "hide-on-close" || visibility === "hide-launcher") {
        Services.prefs.setStringPref("sidebar.visibility", "expand-on-hover");
      }
    } catch (e) {
      console.error("Loom sidebar integrity sync failed:", e);
    } finally {
      isRepairingSidebarState = false;
    }
  }

  function applyMinimalThemePrefs() {
    const root = document.documentElement;
    if (!root) {
      return;
    }
    const mood = normalizeMoodId(getPref("loom.ui.mood", "string", "obsidian"));
    const accent = normalizeAccentId(getPref("loom.ui.accent", "string", "mono"));
    const density = getPref("loom.ui.density", "string", "normal");
    const winControlsSide =
      getPref("loom.ui.windowControlsSide", "string", "right") === "left"
        ? "left"
        : "right";
    root.setAttribute("data-loom-mood", mood);
    root.setAttribute("data-loom-accent", accent);
    root.setAttribute("data-loom-density", density);
    root.setAttribute("data-loom-win-controls", winControlsSide);
    syncPerfRootAttrs(root);
  }

  function applyAllPrefs(changedPref = "") {
    if (isApplyingPrefs) {
      return;
    }
    // Ignore prefs that belong purely to New Tab, Studio UI, or Locale (handled separately)
    if (
      changedPref &&
      (changedPref.startsWith("loom.newtab.") ||
        changedPref.startsWith("loom.studio.") ||
        changedPref === "loom.ui.locale" ||
        changedPref === "loom.spaces.active")
    ) {
      return;
    }
    // Fast-path: boost CSS rules only need boost stylesheet sync
    if (changedPref === "loom.boosts.rules") {
      syncBoostStylesheet();
      refreshDevKitContext(true);
      return;
    }
    // Fast-path: Perf HUD toggle only needs HUD sync
    if (changedPref === "loom.devkit.perfHud") {
      setPerfHudActive(getPref("loom.devkit.perfHud", "bool", false));
      refreshDevKitContext();
      return;
    }

    isApplyingPrefs = true;
    try {
      ensureVerticalSidebarIntegrity();
      const root = document.documentElement;
      const verticalTabsEnabled = getPref("sidebar.verticalTabs", "bool", true);
      root.toggleAttribute("loom-horizontal-tabs", !verticalTabsEnabled);
      const rawMoodPref = getPref("loom.ui.mood", "string", "obsidian");
      const mood = normalizeMoodId(rawMoodPref);
      // Persist normalized mood (legacy aliases / corrupt values) so chrome-only
      // CSS (-moz-pref media queries in places/sidebar.css), other windows and
      // Sync all see one canonical theme ID instead of stale/garbage strings.
      if (rawMoodPref !== mood) {
        try {
          Services.prefs.setStringPref("loom.ui.mood", mood);
        } catch { }
      }
      const websiteThemeAutoSync = getPref(
        "loom.ui.websiteThemeAutoSync",
        "bool",
        true
      );
      if (
        websiteThemeAutoSync &&
        (!changedPref ||
          changedPref === "loom.ui.mood" ||
          changedPref === "loom.ui.websiteThemeAutoSync")
      ) {
        const targetOverride = isLightMoodId(mood) ? 1 : 0;
        try {
          if (
            getPref(
              "layout.css.prefers-color-scheme.content-override",
              "int",
              -1
            ) !== targetOverride
          ) {
            Services.prefs.setIntPref(
              "layout.css.prefers-color-scheme.content-override",
              targetOverride
            );
          }
        } catch { }
      }
      const rawAccentPref = getPref("loom.ui.accent", "string", "mono");
      const accent = normalizeAccentId(rawAccentPref);
      if (rawAccentPref !== accent) {
        try {
          Services.prefs.setStringPref("loom.ui.accent", accent);
        } catch { }
      }
      const density = getPref("loom.ui.density", "string", "normal");
      const ambientEnabled = getPref("loom.ui.ambientTint.enabled", "bool", true);
      const ambientIntensity = getPref(
        "loom.ui.ambientTint.intensity",
        "string",
        "subtle"
      );
      const floatingCanvas = getPref("loom.ui.floatingCanvas", "bool", true);
      const canvasGap = Math.max(
        0,
        Math.min(20, getPref("loom.ui.canvasGap", "int", 8))
      );
      const canvasRadius = Math.max(
        0,
        Math.min(20, getPref("loom.ui.canvasRadius", "int", 12))
      );
      const sidebarWidth = Math.max(
        180,
        Math.min(340, getPref("loom.ui.sidebarWidth", "int", 220))
      );
      const dimDiscarded = getPref("loom.ui.dimDiscardedTabs", "bool", true);
      const showRamPill = getPref("loom.ui.showRamPill", "bool", true);
      const toolsPosition = getPref("loom.sidebar.toolsPosition", "string", "top");
      const statusPosition = getPref(
        "loom.sidebar.statusPosition",
        "string",
        "bottom"
      );
      const showSettingsBtn = getPref("loom.sidebar.showSettingsBtn", "bool", true);
      const showCommandBtn = getPref("loom.sidebar.showCommandBtn", "bool", true);
      const showDevKitBtn = getPref("loom.sidebar.showDevKitBtn", "bool", false);
      const showDockFlipBtn = getPref("loom.sidebar.showDockFlipBtn", "bool", false);
      const commandBarEnabled = getPref(
        "loom.features.commandBar.enabled",
        "bool",
        true
      );
      const devkitEnabled = getPref("loom.features.devkit.enabled", "bool", true);
      const glanceEnabled = getPref("loom.features.glance.enabled", "bool", true);
      const spacesEnabled = getPref("loom.features.spaces.enabled", "bool", true);
      const showSpaceName = getPref("loom.spaces.showNameInSidebar", "bool", true);
      const focusEnabled = getPref(
        "loom.features.focusMode.enabled",
        "bool",
        true
      );
      const pinnedGlobal = getPref("loom.spaces.pinnedGlobal", "bool", true);
      const cleanCopyEnabled = getPref(
        "loom.features.cleanCopy.enabled",
        "bool",
        true
      );
      const perfHudEnabled =
        devkitEnabled && getPref("loom.devkit.perfHud", "bool", false);
      const positionStart = getPref("sidebar.position_start", "bool", true);
      const winControlsSide =
        getPref("loom.ui.windowControlsSide", "string", "right") === "left"
          ? "left"
          : "right";
      // Disable Gecko's C++ fullscreen stall so Loom's 60 FPS GPU transition runs cleanly on all OSes
      try {
        if (
          Services.prefs.getStringPref(
            "full-screen-api.transition-duration.enter",
            ""
          ) !== "0 0"
        ) {
          Services.prefs.setStringPref(
            "full-screen-api.transition-duration.enter",
            "0 0"
          );
        }
        if (
          Services.prefs.getStringPref(
            "full-screen-api.transition-duration.leave",
            ""
          ) !== "0 0"
        ) {
          Services.prefs.setStringPref(
            "full-screen-api.transition-duration.leave",
            "0 0"
          );
        }
      } catch { }

      hotPrefs.ambientTint = ambientEnabled;
      hotPrefs.spaces = spacesEnabled;
      hotPrefs.pinnedGlobal = pinnedGlobal;
      hotPrefs.commandBar = commandBarEnabled;
      hotPrefs.focusMode = focusEnabled;
      hotPrefs.cleanCopy = cleanCopyEnabled;
      hotPrefs.devkit = devkitEnabled;
      hotPrefs.showSpaceName = showSpaceName;
      hotShortcuts = loadHotShortcuts();
      syncNativeKeysetConflicts();

      root.setAttribute("data-loom-mood", mood);
      root.setAttribute("data-loom-accent", accent);
      root.setAttribute("data-loom-density", density);
      root.setAttribute("data-loom-win-controls", winControlsSide);
      syncPerfRootAttrs(root);
      root.setAttribute(
        "data-loom-ambient",
        ambientEnabled ? ambientIntensity : "off"
      );
      root.setAttribute("data-loom-floating", String(floatingCanvas));
      root.setAttribute("data-loom-dim-discarded", String(dimDiscarded));
      root.setAttribute(
        "data-loom-tools-pos",
        toolsPosition === "bottom" ? "bottom" : "top"
      );
      root.setAttribute(
        "data-loom-status-pos",
        statusPosition === "top" ? "top" : "bottom"
      );
      root.setAttribute("data-loom-sidebar-pos", positionStart ? "start" : "end");
      if (flipDockBtn) {
        flipDockBtn.hidden = !showDockFlipBtn;
        const isBottom = toolsPosition === "bottom";
        flipDockBtn.setAttribute(
          "title",
          isBottom ? t("chrome.moveDockTop") : t("chrome.moveDockBottom")
        );
        flipDockBtn.setAttribute(
          "aria-label",
          isBottom ? t("chrome.moveTopAria") : t("chrome.moveBottomAria")
        );
      }
      root.style.setProperty("--loom-canvas-gap", `${canvasGap}px`);
      root.style.setProperty("--loom-canvas-radius", `${canvasRadius}px`);
      root.style.setProperty("--loom-sidebar-expanded-width", `${sidebarWidth}px`);
      root.style.setProperty(
        "--sidebar-expanded-launcher-width",
        `${sidebarWidth}px`
      );
      if (
        changedPref === "loom.ui.sidebarWidth" &&
        window.SidebarController?._state
      ) {
        try {
          window.SidebarController._state.expandedLauncherWidth = sidebarWidth;
        } catch { }
      }

      // Reload dynamic spaces list & keep per-window activeSpaceId intact unless deleted
      spacesList = readSpacesList();
      if (!spacesList.some(s => s.id === activeSpaceId)) {
        const prefActive = getPref("loom.spaces.active", "string", spacesList[0].id);
        activeSpaceId = spacesList.some(s => s.id === prefActive)
          ? prefActive
          : spacesList[0].id;
      }
      migrateOrphanedSpaceTabs();

      if (settingsQuickBtn) {
        settingsQuickBtn.hidden = !showSettingsBtn;
      }
      const commandVisible = showCommandBtn && commandBarEnabled;
      const devkitVisible = showDevKitBtn && devkitEnabled;
      if (commandQuickBtn) {
        commandQuickBtn.hidden = !commandVisible;
      }
      if (devkitQuickBtn) {
        devkitQuickBtn.hidden = !devkitVisible;
      }

      if (utilityRowEl) {
        const anyQuickBtn =
          showSettingsBtn || commandVisible || devkitVisible || showDockFlipBtn;
        utilityRowEl.hidden = !anyQuickBtn && (!spacesEnabled || !showSpaceName);
        utilityRowEl.setAttribute("data-has-collapsed", String(showSettingsBtn));
      }

      if (spacesBarEl) {
        spacesBarEl.hidden = !spacesEnabled;
        renderSpacesUI();
        if (!spacesEnabled) {
          revealAllSpaceTabs();
        } else {
          syncSpaceTabsVisibility();
        }
      }

      if (spaceHeaderDotEl && spaceHeaderLabelEl) {
        const curSpace = getActiveSpace();
        if (spacesEnabled && showSpaceName && curSpace) {
          spaceHeaderDotEl.hidden = false;
          spaceHeaderDotEl.style.backgroundColor = curSpace.color;
          spaceHeaderLabelEl.textContent = localizeSpaceName(curSpace);
        } else {
          spaceHeaderDotEl.hidden = true;
          spaceHeaderLabelEl.textContent = "Loom";
        }
      }

      if (sidebarTopEl) {
        const hideAll =
          (!utilityRowEl || utilityRowEl.hidden) &&
          (!spacesBarEl || spacesBarEl.hidden);
        sidebarTopEl.hidden = hideAll;
      }

      if (ramPillEl) {
        ramPillEl.hidden = !showRamPill;
      }

      if (!focusEnabled && root.hasAttribute("loom-focus-mode")) {
        setFocusMode(false, false);
      }
      if (!commandBarEnabled && commandOverlayEl && !commandOverlayEl.hidden) {
        closeCommandBar();
      }
      if (!glanceEnabled && glanceOverlayEl && !glanceOverlayEl.hidden) {
        closeGlance();
      }
      if (!devkitEnabled && devkitDrawerEl && !devkitDrawerEl.hidden) {
        devkitDrawerEl.hidden = true;
      }

      safeRun("setPerfHud", () => setPerfHudActive(perfHudEnabled));
      if (!changedPref) {
        safeRun("syncBoosts", syncBoostStylesheet);
      }
      safeRun("ambientTint", updateAmbientForActiveTab);
      safeRun("mediaDock", updateMediaDock);
    } catch (err) {
      console.error("[Loom:applyAllPrefs]", err);
    } finally {
      isApplyingPrefs = false;
    }
  }

  /* ------------------------------------------------------------------------
   * 2. Ambient Site Tint (Understated & Refined)
   * ------------------------------------------------------------------------ */

  function hashHostnameToRgb(urlStr, isLightMood = isCurrentMoodLight()) {
    if (!urlStr || urlStr.startsWith("about:")) {
      return getMoodAccentRgb();
    }
    try {
      const host = new URL(urlStr).hostname || urlStr;
      let hash = 0;
      for (let i = 0; i < host.length; i++) {
        hash = (hash * 31 + host.charCodeAt(i)) | 0;
      }
      const baseRgb = CURATED_PALETTE[Math.abs(hash) % CURATED_PALETTE.length];
      if (!isLightMood) {
        return baseRgb;
      }
      const [r, g, b] = baseRgb.split(",").map(n => Number(n.trim()));
      return normalizeAmbientRgb(r, g, b, true) || baseRgb;
    } catch {
      return getMoodAccentRgb();
    }
  }

  function normalizeAmbientRgb(r, g, b, isLightMood = false) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const delta = max - min;

    if (delta < 0.14) {
      return null;
    }

    let h = 0;
    if (max === rn) {
      h = ((gn - bn) / delta) % 6;
    } else if (max === gn) {
      h = (bn - rn) / delta + 2;
    } else {
      h = (rn - gn) / delta + 4;
    }
    h = Math.round(h * 60);
    if (h < 0) {
      h += 360;
    }

    const l = (max + min) / 2;
    const s = delta / (1 - Math.abs(2 * l - 1));
    const clampedS = isLightMood
      ? Math.min(0.72, Math.max(0.42, s * 0.85))
      : Math.min(0.45, Math.max(0.2, s * 0.6));
    const clampedL = isLightMood
      ? Math.min(0.52, Math.max(0.38, l * 0.85))
      : Math.min(0.68, Math.max(0.56, l));

    const c = (1 - Math.abs(2 * clampedL - 1)) * clampedS;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = clampedL - c / 2;

    let r1 = 0;
    let g1 = 0;
    let b1 = 0;
    if (h < 60) {
      [r1, g1, b1] = [c, x, 0];
    } else if (h < 120) {
      [r1, g1, b1] = [x, c, 0];
    } else if (h < 180) {
      [r1, g1, b1] = [0, c, x];
    } else if (h < 240) {
      [r1, g1, b1] = [0, x, c];
    } else if (h < 300) {
      [r1, g1, b1] = [x, 0, c];
    } else {
      [r1, g1, b1] = [c, 0, x];
    }

    return `${Math.round((r1 + m) * 255)}, ${Math.round((g1 + m) * 255)}, ${Math.round((b1 + m) * 255)}`;
  }

  function sampleFaviconColor(iconUrl, fallbackUrl, onResolved) {
    const token = ++faviconSampleToken;
    if (activeFaviconImg) {
      activeFaviconImg.onload = null;
      activeFaviconImg.onerror = null;
      activeFaviconImg = null;
    }

    const isLightMood = isCurrentMoodLight();

    if (!iconUrl || !isSafeFaviconUrl(iconUrl)) {
      onResolved(hashHostnameToRgb(fallbackUrl, isLightMood));
      return;
    }

    if (colorCache.has(iconUrl)) {
      const raw = colorCache.get(iconUrl);
      const resolved = raw
        ? normalizeAmbientRgb(raw.r, raw.g, raw.b, isLightMood)
        : null;
      onResolved(resolved || hashHostnameToRgb(fallbackUrl, isLightMood));
      return;
    }

    const img = new Image();
    activeFaviconImg = img;
    img.decoding = "async";
    const detachImg = () => {
      img.onload = null;
      img.onerror = null;
      if (activeFaviconImg === img) {
        activeFaviconImg = null;
      }
    };
    img.onload = () => {
      detachImg();
      if (window.closed) {
        return;
      }
      const liveLightMood = isCurrentMoodLight();
      try {
        if (!sampleCanvas) {
          sampleCanvas = document.createElementNS(XHTML_NS, "canvas");
          sampleCanvas.width = 8;
          sampleCanvas.height = 8;
          sampleCtx = sampleCanvas.getContext("2d", {
            willReadFrequently: true,
          });
        }
        sampleCtx.clearRect(0, 0, 8, 8);
        sampleCtx.drawImage(img, 0, 0, 8, 8);
        const data = sampleCtx.getImageData(0, 0, 8, 8).data;

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 128) {
            continue;
          }
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const spread = Math.max(r, g, b) - Math.min(r, g, b);
          if (spread < 24) {
            continue;
          }
          const weight = (spread / 255) * (a / 255);
          rSum += r * weight;
          gSum += g * weight;
          bSum += b * weight;
          weightSum += weight;
        }

        let raw = null;
        let resolved = null;
        if (weightSum > 0.1) {
          const avgR = rSum / weightSum;
          const avgG = gSum / weightSum;
          const avgB = bSum / weightSum;
          resolved = normalizeAmbientRgb(avgR, avgG, avgB, liveLightMood);
          if (resolved) {
            raw = { r: avgR, g: avgG, b: avgB };
          }
        }
        if (colorCache.size >= MAX_CACHE_SIZE) {
          colorCache.delete(colorCache.keys().next().value);
        }
        // Store raw weighted RGB (or null for monochrome icons) so dark/light mood toggles re-normalize cleanly
        colorCache.set(iconUrl, raw);
        if (token === faviconSampleToken) {
          onResolved(resolved || hashHostnameToRgb(fallbackUrl, liveLightMood));
        }
      } catch {
        if (token === faviconSampleToken) {
          onResolved(hashHostnameToRgb(fallbackUrl, liveLightMood));
        }
      }
    };
    img.onerror = () => {
      detachImg();
      if (!window.closed && token === faviconSampleToken) {
        onResolved(hashHostnameToRgb(fallbackUrl, isCurrentMoodLight()));
      }
    };
    img.src = iconUrl;
  }

  function applyAmbientRgb(rgb) {
    if (rgb === lastAmbientRgb) {
      return;
    }
    lastAmbientRgb = rgb;
    document.documentElement.style.setProperty("--loom-ambient-rgb", rgb);
  }

  function updateAmbientForActiveTab() {
    if (!hotPrefs.ambientTint) {
      applyAmbientRgb(getMoodAccentRgb());
      return;
    }

    const gBrowser = window.gBrowser;
    const tab = gBrowser?.selectedTab;
    if (!tab) {
      applyAmbientRgb(getMoodAccentRgb());
      return;
    }

    const urlStr = tab.linkedBrowser?.currentURI?.spec || "";
    const iconUrl = tab.image || "";
    const targetTab = tab;

    sampleFaviconColor(iconUrl, urlStr, rgb => {
      if (window.gBrowser?.selectedTab === targetTab && hotPrefs.ambientTint) {
        applyAmbientRgb(rgb);
      }
    });
  }

  /* ------------------------------------------------------------------------
   * 3. Quiet Floating Toast
   * ------------------------------------------------------------------------ */

  function showToast(message) {
    if (!toastEl) {
      toastEl = el("div", { id: "loom-toast", role: "status" });
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    if (toastTimer) {
      window.clearTimeout(toastTimer);
    }
    toastTimer = window.setTimeout(() => {
      toastEl?.classList.remove("is-visible");
    }, 2200);
  }

  /* ------------------------------------------------------------------------
   * 4. Customizable Loom Spaces + Top Sidebar Dock (Zero Hover Jump)
   * ------------------------------------------------------------------------ */

  function persistTabSpace(tab, spaceId) {
    if (!tab || !spaceId) {
      return;
    }
    tab.setAttribute("loom-space", spaceId);
    try {
      window.SessionStore?.setCustomTabValue?.(tab, "loom-space", spaceId);
    } catch { }
  }

  function restoreTabSpaceFromSession(tab) {
    if (!tab) {
      return;
    }
    try {
      const saved = window.SessionStore?.getCustomTabValue?.(tab, "loom-space");
      if (saved && spacesList.some(s => s.id === saved)) {
        tab.setAttribute("loom-space", saved);
        return;
      }
    } catch { }
    if (!tab.hasAttribute("loom-space")) {
      persistTabSpace(tab, activeSpaceId);
    }
  }

  function getTabSpace(tab) {
    const fallback = spacesList[0]?.id || "general";
    const id = tab?.getAttribute("loom-space");
    if (id && spacesList.some(s => s.id === id)) {
      return id;
    }
    return fallback;
  }

  function migrateOrphanedSpaceTabs() {
    const gBrowser = window.gBrowser;
    if (!gBrowser || !spacesList.length) {
      return;
    }
    const validIds = new Set(spacesList.map(s => s.id));
    const fallbackId = spacesList[0].id;
    for (const tab of gBrowser.tabs) {
      const current = tab.getAttribute("loom-space");
      if (current && !validIds.has(current)) {
        persistTabSpace(tab, fallbackId);
      }
    }
  }

  function isTabGlobalPinned(tab) {
    return Boolean(tab?.pinned) && hotPrefs.pinnedGlobal;
  }

  function getSplitGroupTabs(tab) {
    if (tab?.splitview?.tabs?.length) {
      return [...tab.splitview.tabs];
    }
    return [tab];
  }

  function setTabSpace(tab, spaceId, notify = false) {
    const space = spacesList.find(s => s.id === spaceId);
    if (!tab || !space) {
      return;
    }
    for (const member of getSplitGroupTabs(tab)) {
      persistTabSpace(member, space.id);
    }
    syncSpaceTabsVisibility();
    scheduleTabStatsUpdate();
    if (notify) {
      showToast(t("chrome.tabMovedToast", { name: localizeSpaceName(space) }));
    }
  }

  function revealAllSpaceTabs() {
    const gBrowser = window.gBrowser;
    if (!gBrowser) {
      return;
    }
    for (const tab of gBrowser.tabs) {
      tab.removeAttribute("loom-space-hidden");
      if (tab.hidden) {
        try {
          gBrowser.showTab(tab);
        } catch {
          tab.hidden = false;
          gBrowser.tabContainer._invalidateCachedVisibleTabs?.();
        }
      }
    }
    for (const grp of gBrowser.tabGroups || []) {
      grp.removeAttribute("loom-space-hidden");
    }
  }

  function openNewTabInSpace(spaceId) {
    const gBrowser = window.gBrowser;
    if (!gBrowser) {
      return null;
    }
    const space = spacesList.find(s => s.id === spaceId);
    const safeUrl = sanitizeSpaceHomeUrl(space?.homeUrl) || "about:newtab";
    const userContextId =
      Number.isInteger(space?.userContextId) && space.userContextId > 0
        ? space.userContextId
        : 0;
    const opts = userContextId > 0 ? { userContextId } : undefined;
    let created = null;
    try {
      if (/^https?:\/\//i.test(safeUrl)) {
        created = gBrowser.addWebTab(safeUrl, opts);
      } else {
        created = gBrowser.addTrustedTab(safeUrl, opts);
      }
    } catch {
      created = gBrowser.addTrustedTab("about:newtab");
    }
    if (created) {
      persistTabSpace(created, spaceId);
    }
    return created;
  }

  function scheduleSpaceSync() {
    if (pendingSpaceSync || window.closed) {
      return;
    }
    pendingSpaceSync = true;
    window.queueMicrotask(() => {
      pendingSpaceSync = false;
      if (!window.closed) {
        safeRun("spaceSync", syncSpaceTabsVisibility);
      }
    });
  }

  function syncSpaceTabsVisibility() {
    const gBrowser = window.gBrowser;
    if (!gBrowser || isSyncingSpaces || !hotPrefs.spaces) {
      return;
    }

    isSyncingSpaces = true;
    try {
      for (const tab of gBrowser.tabs) {
        if (!tab.hasAttribute("loom-space")) {
          restoreTabSpaceFromSession(tab);
        }
      }

      const selected = gBrowser.selectedTab;
      if (
        selected &&
        !isTabGlobalPinned(selected) &&
        getTabSpace(selected) !== activeSpaceId
      ) {
        // Prefer tabs actually owned by the target space before falling back to global pinned tabs
        const ownTab = [...gBrowser.tabs].find(
          t => !t.closing && getTabSpace(t) === activeSpaceId
        );
        const targetSpace = spacesList.find(s => s.id === activeSpaceId);
        const fallbackGlobalPinned =
          !ownTab && !targetSpace?.homeUrl
            ? [...gBrowser.tabs].find(t => !t.closing && isTabGlobalPinned(t))
            : null;
        const targetTab = ownTab || fallbackGlobalPinned;

        if (targetTab) {
          targetTab.removeAttribute("loom-space-hidden");
          if (targetTab.hidden) {
            try {
              gBrowser.showTab(targetTab);
            } catch {
              targetTab.hidden = false;
              gBrowser.tabContainer._invalidateCachedVisibleTabs?.();
            }
          }
          gBrowser.selectedTab = targetTab;
        } else {
          const created = openNewTabInSpace(activeSpaceId);
          if (created) {
            gBrowser.selectedTab = created;
          }
        }
      }

      const activeSelected = gBrowser.selectedTab;
      const selectedGroup = activeSelected
        ? new Set(getSplitGroupTabs(activeSelected))
        : new Set();

      for (const tab of gBrowser.tabs) {
        if (tab.closing) {
          continue;
        }
        const visible =
          isTabGlobalPinned(tab) ||
          tab.selected ||
          selectedGroup.has(tab) ||
          getTabSpace(tab) === activeSpaceId;

        if (tab.pinned) {
          // Tabbrowser.hideTab() is a no-op on pinned tabs, so enforce per-space pinned visibility via attribute
          tab.toggleAttribute("loom-space-hidden", !visible);
        } else {
          tab.removeAttribute("loom-space-hidden");
          try {
            if (visible && tab.hidden) {
              gBrowser.showTab(tab);
            } else if (!visible && !tab.hidden) {
              gBrowser.hideTab(tab);
            }
          } catch {
            tab.hidden = !visible;
            gBrowser.tabContainer._invalidateCachedVisibleTabs?.();
          }
        }
      }

      // Sync native Tab Groups visibility with active Space
      for (const grp of gBrowser.tabGroups || []) {
        const grpTabs = grp.tabs || [];
        const hasVisibleTab = grpTabs.some(
          t => !t.closing && !t.hidden && !t.hasAttribute("loom-space-hidden")
        );
        grp.toggleAttribute("loom-space-hidden", grpTabs.length > 0 && !hasVisibleTab);
      }

      updateSpacesVisualState();
    } finally {
      isSyncingSpaces = false;
    }
  }

  function updateSpacesVisualState() {
    const curSpace = getActiveSpace();
    if (!curSpace) {
      return;
    }
    const showName = hotPrefs.showSpaceName;
    const spacesEnabled = hotPrefs.spaces;

    if (spaceHeaderDotEl && spaceHeaderLabelEl) {
      if (spacesEnabled && showName) {
        spaceHeaderDotEl.hidden = false;
        spaceHeaderDotEl.style.backgroundColor = curSpace.color;
        spaceHeaderLabelEl.textContent = localizeSpaceName(curSpace);
      } else {
        spaceHeaderDotEl.hidden = true;
        spaceHeaderLabelEl.textContent = "Loom";
      }
    }

    if (spaceCollapsedBtn) {
      const displayName = localizeSpaceName(curSpace);
      spaceCollapsedBtn.replaceChildren(
        svgIcon(curSpace.icon, 14),
        el("span", {
          className: "loom-space-active-dot",
          style: `background-color: ${curSpace.color}`,
        })
      );
      spaceCollapsedBtn.setAttribute(
        "title",
        t("chrome.spaceTooltip", { name: displayName })
      );
      spaceCollapsedBtn.setAttribute("aria-label", displayName);
    }

    if (spaceExpandedStrip) {
      for (const btn of spaceExpandedStrip.querySelectorAll(".loom-space-btn")) {
        const isCurrent = btn.getAttribute("data-space") === activeSpaceId;
        btn.classList.toggle("is-active", isCurrent);
        btn.setAttribute("aria-pressed", String(isCurrent));
      }
    }
  }

  function renderSpacesUI() {
    if (!spaceExpandedStrip) {
      return;
    }
    spaceExpandedStrip.textContent = "";

    spacesList.forEach((space, idx) => {
      const displayName = localizeSpaceName(space);
      const shortcutHint =
        idx < 9 ? ` (${formatShortcut(`Alt+Shift+${idx + 1}`)})` : "";
      const btn = el(
        "button",
        {
          type: "button",
          className: `loom-space-btn${space.id === activeSpaceId ? " is-active" : ""}`,
          "data-space": space.id,
          title: `${displayName}${shortcutHint}`,
          "aria-label": displayName,
        },
        svgIcon(space.icon, 13),
        el("span", {
          className: "loom-space-dot",
          style: `background-color: ${space.color}`,
        })
      );
      btn.addEventListener("click", () => switchSpace(space.id, true));
      spaceExpandedStrip.appendChild(btn);
    });

    const manageBtn = el(
      "button",
      {
        type: "button",
        className: "loom-space-add-btn",
        title: t("chrome.customizeSpaces"),
        "aria-label": t("chrome.customizeSpaces"),
      },
      svgIcon("plus", 12)
    );
    manageBtn.addEventListener("click", () => openStudioTab("spaces"));
    spaceExpandedStrip.appendChild(manageBtn);

    updateSpacesVisualState();
  }

  function switchSpace(spaceId, notify = true) {
    const space = spacesList.find(s => s.id === spaceId);
    if (!space) {
      return;
    }
    activeSpaceId = space.id;
    try {
      window.SessionStore?.setCustomWindowValue?.(
        window,
        "loom-active-space",
        space.id
      );
      Services.prefs.setStringPref("loom.spaces.active", space.id);
    } catch { }
    syncSpaceTabsVisibility();
    scheduleTabStatsUpdate();
    if (notify) {
      showToast(
        t("chrome.spaceSwitchedToast", { name: localizeSpaceName(space) })
      );
    }
  }

  function cycleNextSpace() {
    if (spacesList.length < 2) {
      return;
    }
    const idx = spacesList.findIndex(s => s.id === activeSpaceId);
    const next = spacesList[(idx + 1) % spacesList.length];
    if (next) {
      switchSpace(next.id, true);
    }
  }

  function mountSidebarTopDock() {
    const sidebarContainer = document.getElementById("sidebar-container");
    if (!sidebarContainer || document.getElementById("loom-sidebar-top")) {
      return;
    }

    spacesList = readSpacesList();
    let initialSpace = "";
    try {
      initialSpace =
        window.SessionStore?.getCustomWindowValue?.(
          window,
          "loom-active-space"
        ) || "";
    } catch { }
    const prefActive =
      initialSpace || getPref("loom.spaces.active", "string", spacesList[0].id);
    activeSpaceId = spacesList.some(s => s.id === prefActive)
      ? prefActive
      : spacesList[0].id;

    // Row 1 (Fixed 34px): Active Space Title / Loom label + Top Utility Icons (Settings, Command Bar, DevKit)
    const headerDot = el("span", { className: "loom-header-space-dot" });
    const headerLabel = el(
      "span",
      { className: "loom-header-space-name" },
      localizeSpaceName(getActiveSpace()) || "Loom"
    );
    const headerIdentity = el(
      "button",
      {
        type: "button",
        className: "loom-sidebar-identity",
        title: t("chrome.customizeSpaces"),
      },
      headerDot,
      headerLabel
    );
    headerIdentity.addEventListener("click", () => openStudioTab("spaces"));

    const cmdBtn = el(
      "button",
      {
        type: "button",
        className: "loom-util-btn loom-util-expanded-only",
        title: t("chrome.commandBarTitle"),
        "aria-label": t("chrome.commandBarAria"),
      },
      svgIcon("command", 13)
    );
    cmdBtn.addEventListener("click", () => toggleCommandBar());

    const dkBtn = el(
      "button",
      {
        type: "button",
        className: "loom-util-btn loom-util-expanded-only",
        title: t("chrome.devKitTitle"),
        "aria-label": "Dev Kit",
      },
      svgIcon("terminal", 13)
    );
    dkBtn.addEventListener("click", () => toggleDevKit());

    const flipBtn = el(
      "button",
      {
        type: "button",
        className: "loom-util-btn loom-util-expanded-only",
        title: t("chrome.moveDockBottom"),
        "aria-label": t("chrome.moveBottomAria"),
      },
      svgIcon("flipDock", 13)
    );
    flipBtn.addEventListener("click", () => {
      const cur = getPref("loom.sidebar.toolsPosition", "string", "top");
      const next = cur === "bottom" ? "top" : "bottom";
      try {
        Services.prefs.setStringPref("loom.sidebar.toolsPosition", next);
        showToast(
          next === "top"
            ? t("chrome.movedTopToast")
            : t("chrome.movedBottomToast")
        );
      } catch { }
    });

    const gearBtn = el(
      "button",
      {
        type: "button",
        className: "loom-util-btn loom-util-primary-gear",
        title: t("chrome.settingsTitle"),
        "aria-label": t("chrome.settingsTitle"),
      },
      svgIcon("settings", 14)
    );
    gearBtn.addEventListener("click", () => openStudioTab("appearance"));

    const utilActions = el(
      "div",
      { className: "loom-util-actions" },
      cmdBtn,
      dkBtn,
      flipBtn,
      gearBtn
    );

    const utilityRow = el(
      "div",
      { id: "loom-sidebar-utility" },
      headerIdentity,
      utilActions
    );

    // Row 2 (Fixed 32px): Space Switcher (Collapsed single cycle button <-> Expanded icon strip)
    const collapsedBtn = el("button", {
      type: "button",
      className: "loom-space-collapsed-btn",
    });
    collapsedBtn.addEventListener("click", cycleNextSpace);

    const expandedStrip = el("div", {
      className: "loom-spaces-strip",
      role: "toolbar",
      "aria-label": t("studio.tab.spaces"),
    });

    const spacesBar = el(
      "div",
      { id: "loom-spaces-bar" },
      collapsedBtn,
      expandedStrip
    );

    const topDock = el(
      "div",
      { id: "loom-sidebar-top" },
      utilityRow,
      spacesBar
    );

    sidebarContainer.prepend(topDock);

    sidebarTopEl = topDock;
    utilityRowEl = utilityRow;
    headerIdentityEl = headerIdentity;
    spaceHeaderDotEl = headerDot;
    spaceHeaderLabelEl = headerLabel;
    settingsQuickBtn = gearBtn;
    commandQuickBtn = cmdBtn;
    devkitQuickBtn = dkBtn;
    flipDockBtn = flipBtn;
    spacesBarEl = spacesBar;
    spaceCollapsedBtn = collapsedBtn;
    spaceExpandedStrip = expandedStrip;

    renderSpacesUI();
  }

  async function sleepTargetTabs(tabs) {
    const gBrowser = window.gBrowser;
    if (!gBrowser || !Array.isArray(tabs) || window.closed) {
      return 0;
    }
    let count = 0;
    for (const tab of tabs) {
      if (window.closed || !isTabEligibleForSleep(tab)) {
        continue;
      }
      try {
        await gBrowser.prepareDiscardBrowser(tab);
        if (window.closed || !isTabEligibleForSleep(tab)) {
          continue;
        }
        if (
          gBrowser.discardBrowser(tab, {
            forceDiscard: false,
            renderDiscarded: true,
            skipOnClose: false,
          })
        ) {
          count++;
        }
      } catch (err) {
        console.error("[Loom:sleepTargetTabs]", err);
      }
    }
    if (!window.closed && count > 0) {
      lastRamStatsKey = "";
      scheduleTabStatsUpdate();
      showToast(
        count === 1
          ? t("chrome.tabSleptSingle")
          : t("chrome.ramSleptToast", { count })
      );
    }
    return count;
  }

  function collapseDanglingMenuSeparators(menupopup) {
    let prevVisibleWasSep = true;
    let lastVisibleSep = null;
    for (const node of menupopup.children) {
      const isSep = node.localName === "menuseparator";
      if (isSep) {
        // Restore separators hidden previously by us before recalculating visibility
        if (node.dataset.loomCollapsedSep === "1") {
          node.hidden = false;
          delete node.dataset.loomCollapsedSep;
        }
        if (node.hidden) {
          continue;
        }
        if (prevVisibleWasSep) {
          node.hidden = true;
          node.dataset.loomCollapsedSep = "1";
        } else {
          prevVisibleWasSep = true;
          lastVisibleSep = node;
        }
      } else if (!node.hidden) {
        prevVisibleWasSep = false;
        lastVisibleSep = null;
      }
    }
    if (lastVisibleSep) {
      lastVisibleSep.hidden = true;
      lastVisibleSep.dataset.loomCollapsedSep = "1";
    }
  }

  function mountTabContextSpaceMenu() {
    const tabContextMenu = document.getElementById("tabContextMenu");
    if (!tabContextMenu || document.getElementById("loom-context-move-space")) {
      return;
    }

    // 1. Move to Workspace submenu
    const spaceMenu = document.createXULElement("menu");
    spaceMenu.id = "loom-context-move-space";
    spaceMenu.setAttribute("label", t("chrome.ctxMoveToSpace"));
    const spacePopup = document.createXULElement("menupopup");
    spacePopup.id = "loom-context-move-space-popup";
    spaceMenu.appendChild(spacePopup);

    // 2. Sleep Tab (RAM Saver) — replaces raw Firefox #context_unloadTab
    const sleepItem = document.createXULElement("menuitem");
    sleepItem.id = "loom-context-sleep-tab";
    sleepItem.setAttribute("label", t("chrome.ctxSleepTab"));
    sleepItem.addEventListener("command", () => {
      safeRun("ctx.sleepTab", () => {
        const targetTab = window.TabContextMenu?.contextTab;
        if (!targetTab) {
          return;
        }
        const targets =
          targetTab.multiselected && window.gBrowser?.selectedTabs?.length
            ? [...window.gBrowser.selectedTabs]
            : [targetTab];
        sleepTargetTabs(targets).catch(err =>
          console.error("[Loom:ctx.sleepTab]", err)
        );
      });
    });

    // 3. Clean Copy Link (strips tracking parameters for the right-clicked tab)
    const cleanCopyItem = document.createXULElement("menuitem");
    cleanCopyItem.id = "loom-context-clean-copy";
    cleanCopyItem.setAttribute("label", t("chrome.ctxCleanCopy"));
    cleanCopyItem.addEventListener("command", () => {
      safeRun("ctx.cleanCopy", () => {
        const targetTab = window.TabContextMenu?.contextTab;
        const spec = targetTab?.linkedBrowser?.currentURI?.spec || "";
        if (spec) {
          cleanCopyUrl(spec);
        }
      });
    });

    // 4. Preview in Glance (instant floating preview of any http(s) tab)
    const glanceItem = document.createXULElement("menuitem");
    glanceItem.id = "loom-context-glance";
    glanceItem.setAttribute("label", t("chrome.ctxGlance"));
    glanceItem.addEventListener("command", () => {
      safeRun("ctx.glance", () => {
        const targetTab = window.TabContextMenu?.contextTab;
        const spec = targetTab?.linkedBrowser?.currentURI?.spec || "";
        if (!/^https?:\/\//i.test(spec)) {
          return;
        }
        openGlance(spec, {
          userContextId: Number(targetTab.getAttribute("usercontextid")) || 0,
          isPrivate:
            typeof PrivateBrowsingUtils !== "undefined" &&
            PrivateBrowsingUtils.isWindowPrivate(window),
        });
      });
    });

    // 5. Close Duplicate Tabs & Group Tabs by Domain (Loom Smart Tab Cleaner)
    const dedupeItem = document.createXULElement("menuitem");
    dedupeItem.id = "loom-context-close-dupes";
    dedupeItem.setAttribute("label", t("tabCleaner.closeDuplicates"));
    dedupeItem.addEventListener("command", () => {
      safeRun("ctx.closeDupes", () => window.LoomBrowser?.closeDuplicateTabs?.());
    });

    const groupDomainItem = document.createXULElement("menuitem");
    groupDomainItem.id = "loom-context-group-domain";
    groupDomainItem.setAttribute("label", t("tabCleaner.groupByDomain"));
    groupDomainItem.addEventListener("command", () => {
      safeRun("ctx.groupDomain", () => window.LoomBrowser?.groupTabsByDomain?.());
    });

    const placeLoomItems = () => {
      const orgSep = document.getElementById("context_openAndOrganizeSeparator");
      if (orgSep && orgSep.parentNode === tabContextMenu) {
        tabContextMenu.insertBefore(spaceMenu, orgSep);
        tabContextMenu.insertBefore(groupDomainItem, orgSep);
        tabContextMenu.insertBefore(dedupeItem, orgSep);
      } else if (!spaceMenu.parentNode) {
        tabContextMenu.append(spaceMenu, groupDomainItem, dedupeItem);
      }

      const stateSep = document.getElementById("context_tabStateSeparator");
      if (stateSep && stateSep.parentNode === tabContextMenu) {
        tabContextMenu.insertBefore(sleepItem, stateSep);
        tabContextMenu.insertBefore(cleanCopyItem, stateSep);
        tabContextMenu.insertBefore(glanceItem, stateSep);
      } else if (!sleepItem.parentNode) {
        tabContextMenu.append(sleepItem, cleanCopyItem, glanceItem);
      }
    };

    placeLoomItems();

    const LOOM_HIDDEN_NATIVE_ITEMS = [
      "context_unloadTab",
      "context_addNote",
      "context_editNote",
      "context_openTabInMiniWindow",
      "context_shareSelectedTabs",
      "context_shareSelectedTabsSeparator",
      "context_sendTabToDevice",
      "context_sendTabToDeviceSeparator",
      "context_askChat",
      "context_askChatSummarize",
      "context_createAITab",
      "context_aiSeparator",
    ];
    const TAB_GROUP_ITEMS = [
      "context_moveTabToNewGroup",
      "context_moveSplitViewToNewGroup",
      "context_moveTabToGroup",
      "context_addTabToGroup",
      "context_ungroupTab",
      "context_ungroupSplitView",
    ];

    tabContextMenu.addEventListener(
      "popupshowing",
      e => {
        if (e.target !== tabContextMenu) {
          return;
        }
        safeRun("tabContextMenu.popupshowing", () => {
          placeLoomItems();

          // Hide non-Loom Firefox clutter & duplicate unload item
          for (const id of LOOM_HIDDEN_NATIVE_ITEMS) {
            const node = document.getElementById(id);
            if (node) {
              node.hidden = true;
            }
          }

          // Native Tab Groups remain available alongside Loom Spaces; ensure lazy Fluent IDs resolve
          try {
            window.MozXULElement?.insertFTLIfNeeded?.("browser/tabbrowser.ftl");
            window.MozXULElement?.insertFTLIfNeeded?.("browser/tabContextMenu.ftl");
          } catch { }
          for (const id of TAB_GROUP_ITEMS) {
            const node = document.getElementById(id);
            if (node && node.hasAttribute("data-lazy-l10n-id") && !node.hasAttribute("data-l10n-id")) {
              node.setAttribute("data-l10n-id", node.getAttribute("data-lazy-l10n-id"));
              node.removeAttribute("data-lazy-l10n-id");
            }
          }

          const targetTab = window.TabContextMenu?.contextTab;
          const selectedTargets =
            targetTab?.multiselected && window.gBrowser?.selectedTabs?.length
              ? [...window.gBrowser.selectedTabs]
              : targetTab
                ? [targetTab]
                : [];

          // Update Loom Sleep Tab item
          const sleepableCount = selectedTargets.filter(isTabEligibleForSleep).length;
          sleepItem.setAttribute(
            "label",
            sleepableCount > 1
              ? t("chrome.ctxSleepTabs", { count: sleepableCount })
              : t("chrome.ctxSleepTab")
          );
          sleepItem.hidden = !targetTab;
          sleepItem.disabled = sleepableCount === 0;

          // Update Clean Copy & Glance items (only for web http(s) tabs)
          const tabSpec = targetTab?.linkedBrowser?.currentURI?.spec || "";
          const isHttpTab = /^https?:\/\//i.test(tabSpec);
          cleanCopyItem.setAttribute("label", t("chrome.ctxCleanCopy"));
          cleanCopyItem.hidden = !hotPrefs.cleanCopy || !isHttpTab;

          const glanceEnabled = getPref("loom.features.glance.enabled", "bool", true);
          glanceItem.setAttribute("label", t("chrome.ctxGlance"));
          glanceItem.hidden = !glanceEnabled || !isHttpTab;

          // Update Move to Workspace submenu
          spaceMenu.setAttribute("label", t("chrome.ctxMoveToSpace"));
          if (!spacesEnabled || !targetTab || spacesList.length < 2) {
            spaceMenu.hidden = true;
          } else {
            spaceMenu.hidden = false;
            spacePopup.textContent = "";
            const currentTabSpace = getTabSpace(targetTab);

            for (const space of spacesList) {
              const item = document.createXULElement("menuitem");
              item.setAttribute("label", localizeSpaceName(space));
              item.setAttribute("type", "radio");
              if (space.id === currentTabSpace) {
                item.setAttribute("checked", "true");
              }
              item.addEventListener("command", () => {
                safeRun("ctx.moveToSpace", () => {
                  for (let i = 0; i < selectedTargets.length; i++) {
                    setTabSpace(
                      selectedTargets[i],
                      space.id,
                      i === selectedTargets.length - 1
                    );
                  }
                });
              });
              spacePopup.appendChild(item);
            }

            const sep = document.createXULElement("menuseparator");
            const manageItem = document.createXULElement("menuitem");
            manageItem.setAttribute("label", t("chrome.ctxCustomizeSpaces"));
            manageItem.addEventListener("command", () =>
              safeRun("ctx.customizeSpaces", () => openStudioTab("spaces"))
            );
            spacePopup.append(sep, manageItem);
          }

          collapseDanglingMenuSeparators(tabContextMenu);
        });
      },
      { signal: lifecycleAC.signal }
    );
  }

  /* ------------------------------------------------------------------------
   * 5. Loom Split Studio (Native Split View — Ctrl+Shift+S)
   * ------------------------------------------------------------------------ */

  function toggleSplitView() {
    const gBrowser = window.gBrowser;
    if (!gBrowser || typeof gBrowser.addTabSplitView !== "function") {
      showToast(t("chrome.splitUnsupported"));
      return;
    }
    const current = gBrowser.selectedTab;
    if (!current || current.closing) {
      return;
    }

    if (current.splitview) {
      try {
        current.splitview.unsplitTabs();
        showToast(t("chrome.splitClosed"));
      } catch (e) {
        console.error(e);
      }
      return;
    }

    if (current.pinned) {
      showToast(t("chrome.splitUnsupported"));
      return;
    }

    const visibleTabs = [...gBrowser.tabs].filter(
      t => !t.closing && !t.hidden && !t.pinned && !t.splitview
    );
    const idx = visibleTabs.indexOf(current);
    let partner =
      idx >= 0 ? visibleTabs[idx + 1] || visibleTabs[idx - 1] : null;
    let createdPartner = false;

    if (!partner) {
      partner = openNewTabInSpace(activeSpaceId);
      createdPartner = Boolean(partner);
    }

    if (!partner) {
      showToast(t("chrome.splitUnsupported"));
      return;
    }

    try {
      const splitView = gBrowser.addTabSplitView([current, partner], {
        insertBefore: current,
      });
      if (!splitView) {
        if (createdPartner && partner.isConnected && !partner.closing) {
          gBrowser.removeTab(partner);
        }
        showToast(t("chrome.splitUnsupported"));
        return;
      }
      showToast(t("chrome.splitOpened"));
    } catch (e) {
      console.error(e);
      if (createdPartner && partner.isConnected && !partner.closing) {
        try {
          gBrowser.removeTab(partner);
        } catch { }
      }
      showToast(t("chrome.splitUnsupported"));
    }
  }

  /* ------------------------------------------------------------------------
   * 6. Clean Copy Link (Ctrl+Shift+C)
   * ------------------------------------------------------------------------ */

  function stripTrackingFromUrl(rawUrl) {
    try {
      const url = new URL(rawUrl);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        return { cleanUrl: rawUrl, removed: 0 };
      }
      const host = url.hostname.toLowerCase();
      const domainParams = new Set();
      for (const rule of DOMAIN_TRACKING_PARAMS) {
        if (rule.hosts.some(h => host === h || host.endsWith(`.${h}`))) {
          for (const p of rule.params) {
            domainParams.add(p);
          }
        }
      }
      const toDelete = [];
      for (const key of url.searchParams.keys()) {
        const lower = key.toLowerCase();
        if (
          lower.startsWith("utm_") ||
          TRACKING_PARAMS.has(lower) ||
          domainParams.has(lower)
        ) {
          toDelete.push(key);
        }
      }
      if (!toDelete.length) {
        // Return original URL verbatim so presigned/encoded URLs are never altered
        return { cleanUrl: rawUrl, removed: 0 };
      }
      for (const k of toDelete) {
        url.searchParams.delete(k);
      }
      return { cleanUrl: url.toString(), removed: toDelete.length };
    } catch {
      return { cleanUrl: rawUrl, removed: 0 };
    }
  }

  function cleanCopyUrl(rawUrl) {
    const target =
      rawUrl || window.gBrowser?.selectedBrowser?.currentURI?.spec || "";
    if (!target) {
      return;
    }
    const { cleanUrl, removed } = stripTrackingFromUrl(target);
    try {
      Cc["@mozilla.org/widget/clipboardhelper;1"]
        .getService(Ci.nsIClipboardHelper)
        .copyString(cleanUrl);
      showToast(
        removed > 0
          ? t("chrome.cleanCopyStripped", { count: removed })
          : t("chrome.cleanCopyDone")
      );
    } catch (e) {
      console.error(e);
    }
  }

  /* ------------------------------------------------------------------------
   * 7. Loom Glance (Alt+Click Floating Link Preview Modal)
   * ------------------------------------------------------------------------ */

  function formatGlanceUrlDisplay(rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      const path = parsed.pathname === "/" ? "" : parsed.pathname;
      return `${parsed.protocol}//${parsed.host}${path}`;
    } catch {
      return String(rawUrl || "");
    }
  }

  function closeGlance() {
    if (glanceOpenRaf) {
      window.cancelAnimationFrame(glanceOpenRaf);
      glanceOpenRaf = 0;
    }
    if (glanceBrowserEl && glanceProgressListener) {
      try {
        glanceBrowserEl.removeProgressListener(glanceProgressListener);
      } catch { }
    }
    glanceProgressListener = null;
    if (glanceBrowserEl) {
      try {
        glanceBrowserEl.remove();
      } catch { }
      glanceBrowserEl = null;
    }
    if (glanceOverlayEl && !glanceOverlayEl.hidden) {
      glanceOverlayEl.classList.remove("is-open");
      glanceOverlayEl.hidden = true;
    }
    glanceCurrentUrl = "";
    glanceUserContextId = 0;
    glanceTriggeringPrincipal = null;
  }

  function openGlance(url, opts = {}) {
    if (!url || !getPref("loom.features.glance.enabled", "bool", true)) {
      return;
    }

    // Strict security allowlist: Glance only previews http/https web URLs
    let targetUri = null;
    try {
      targetUri = Services.io.newURI(String(url));
    } catch {
      return;
    }
    if (targetUri.scheme !== "http" && targetUri.scheme !== "https") {
      return;
    }
    const safeUrl = targetUri.spec;

    const originatingTab = window.gBrowser?.selectedTab;
    const userContextId = Number.isInteger(opts.userContextId)
      ? opts.userContextId
      : Number(originatingTab?.getAttribute("usercontextid") || 0) || 0;
    const isPrivate =
      Boolean(opts.isPrivate) ||
      Boolean(window.PrivateBrowsingUtils?.isWindowPrivate?.(window));
    const principal =
      opts.triggeringPrincipal ||
      Services.scriptSecurityManager.createNullPrincipal({
        userContextId,
        privateBrowsingId: isPrivate ? 1 : 0,
      });

    if (!glanceOverlayEl) {
      const urlLabel = el("span", { className: "loom-glance-url" }, "");

      const copyBtn = el(
        "button",
        {
          type: "button",
          className: "loom-glance-btn",
          title: t("chrome.glanceCopyTitle"),
        },
        svgIcon("link", 13),
        el("span", {}, t("chrome.glanceCopy"))
      );
      copyBtn.addEventListener("click", () => cleanCopyUrl(glanceCurrentUrl));

      const expandBtn = el(
        "button",
        {
          type: "button",
          className: "loom-glance-btn loom-glance-btn-primary",
          title: t("chrome.glanceOpenTabTitle"),
        },
        svgIcon("arrowUpRight", 13),
        el("span", {}, t("chrome.glanceOpenTab"))
      );
      expandBtn.addEventListener("click", () => {
        const target = glanceCurrentUrl;
        const ctxId = glanceUserContextId;
        const trigPrincipal = glanceTriggeringPrincipal;
        closeGlance();
        if (!target || !/^https?:\/\//i.test(target)) {
          return;
        }
        try {
          if (typeof window.openLinkIn === "function") {
            window.openLinkIn(target, "tab", {
              triggeringPrincipal:
                trigPrincipal ||
                Services.scriptSecurityManager.createNullPrincipal({
                  userContextId: ctxId,
                }),
              userContextId: ctxId,
            });
          } else if (window.gBrowser) {
            window.gBrowser.selectedTab = window.gBrowser.addWebTab(target, {
              userContextId: ctxId,
            });
          }
        } catch (e) {
          console.error("Loom Glance open in tab failed:", e);
        }
      });

      const closeBtn = el(
        "button",
        {
          type: "button",
          className: "loom-glance-icon-btn",
          title: t("chrome.glanceCloseTitle"),
        },
        svgIcon("close", 14)
      );
      closeBtn.addEventListener("click", closeGlance);

      const header = el(
        "div",
        { className: "loom-glance-header" },
        el(
          "div",
          { className: "loom-glance-meta" },
          svgIcon("eye", 13),
          urlLabel
        ),
        el(
          "div",
          { className: "loom-glance-actions" },
          copyBtn,
          expandBtn,
          closeBtn
        )
      );

      const frameWrap = el("div", { className: "loom-glance-frame-wrap" });

      const modal = el(
        "div",
        {
          id: "loom-glance-modal",
          role: "dialog",
          "aria-label": t("chrome.glanceDialogAria"),
        },
        header,
        frameWrap
      );

      const overlay = el(
        "div",
        { id: "loom-glance-overlay", hidden: "" },
        modal
      );
      overlay.addEventListener("mousedown", e => {
        if (e.target === overlay) {
          closeGlance();
        }
      });

      document.body.appendChild(overlay);
      glanceOverlayEl = overlay;
      glanceUrlEl = urlLabel;
      glanceFrameWrapEl = frameWrap;
    }

    if (glanceOpenRaf) {
      window.cancelAnimationFrame(glanceOpenRaf);
      glanceOpenRaf = 0;
    }
    if (glanceBrowserEl && glanceProgressListener) {
      try {
        glanceBrowserEl.removeProgressListener(glanceProgressListener);
      } catch { }
    }
    glanceProgressListener = null;
    if (glanceBrowserEl) {
      try {
        glanceBrowserEl.remove();
      } catch { }
      glanceBrowserEl = null;
    }

    glanceCurrentUrl = safeUrl;
    glanceUserContextId = userContextId;
    glanceTriggeringPrincipal = principal;
    glanceUrlEl.textContent = formatGlanceUrlDisplay(safeUrl);

    const browser = document.createXULElement("browser");
    browser.setAttribute("type", "content");
    browser.setAttribute("remote", "true");
    browser.setAttribute("disableglobalhistory", "true");
    browser.setAttribute("flex", "1");
    if (userContextId > 0) {
      browser.setAttribute("usercontextid", String(userContextId));
    }
    browser.className = "loom-glance-browser";

    glanceFrameWrapEl.appendChild(browser);
    glanceBrowserEl = browser;

    const progressListener = {
      QueryInterface: ChromeUtils.generateQI([
        "nsIWebProgressListener",
        "nsISupportsWeakReference",
      ]),
      onLocationChange(aWebProgress, aRequest, aLocation) {
        if (!aWebProgress?.isTopLevel || !aLocation) {
          return;
        }
        if (glanceBrowserEl !== browser || glanceOverlayEl?.hidden) {
          return;
        }
        if (aLocation.scheme === "http" || aLocation.scheme === "https") {
          glanceCurrentUrl = aLocation.spec;
          if (glanceUrlEl) {
            glanceUrlEl.textContent = formatGlanceUrlDisplay(aLocation.spec);
          }
        }
      },
    };
    glanceProgressListener = progressListener;
    try {
      browser.addProgressListener(
        progressListener,
        Ci.nsIWebProgress.NOTIFY_LOCATION
      );
    } catch { }

    glanceOverlayEl.hidden = false;
    glanceOpenRaf = window.requestAnimationFrame(() => {
      glanceOpenRaf = 0;
      if (glanceBrowserEl !== browser || !glanceOverlayEl || glanceOverlayEl.hidden) {
        return;
      }
      glanceOverlayEl.classList.add("is-open");
      try {
        const loadOpts = {
          triggeringPrincipal: principal,
        };
        if (opts.referrerInfo) {
          loadOpts.referrerInfo = opts.referrerInfo;
        }
        if (opts.policyContainer) {
          loadOpts.policyContainer = opts.policyContainer;
        }
        browser.loadURI(targetUri, loadOpts);
      } catch (e) {
        console.error("Loom Glance loadURI failed:", e);
      }
    });
  }

  /* ------------------------------------------------------------------------
   * 8. Edap Digital Dev Kit (Ctrl+Shift+D), Site Boosts & Minimal Perf Pill
   * ------------------------------------------------------------------------ */

  function readBoostRules() {
    try {
      const parsed = JSON.parse(getPref("loom.boosts.rules", "string", "{}"));
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : {};
    } catch {
      return {};
    }
  }

  function writeBoostRules(rules) {
    Services.prefs.setStringPref("loom.boosts.rules", JSON.stringify(rules));
    syncBoostStylesheet();
  }

  function syncBoostStylesheet() {
    try {
      const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(
        Ci.nsIStyleSheetService
      );
      const shared = getSharedBoostState();
      const rules = readBoostRules();
      const blocks = [];
      for (const [host, css] of Object.entries(rules)) {
        if (!host || typeof css !== "string" || !css.trim()) {
          continue;
        }
        const safeHost = host.replace(/[^a-zA-Z0-9.-]/g, "");
        if (!safeHost || !/^[a-zA-Z0-9.-]+$/.test(safeHost)) {
          continue;
        }
        // Prevent CSS breakout from @-moz-document into browser chrome or other sites
        if (!isBalancedSafeCss(css)) {
          continue;
        }
        blocks.push(`@-moz-document domain("${safeHost}") {\n${css}\n}`);
      }

      const cssPayload = blocks.join("\n");
      if (
        shared.cssKey === cssPayload &&
        (!cssPayload ||
          (shared.uri && sss.sheetRegistered(shared.uri, sss.USER_SHEET)))
      ) {
        return;
      }

      if (shared.uri) {
        try {
          if (sss.sheetRegistered(shared.uri, sss.USER_SHEET)) {
            sss.unregisterSheet(shared.uri, sss.USER_SHEET);
          }
        } catch { }
        shared.uri = null;
      }

      shared.cssKey = cssPayload;
      if (!cssPayload) {
        return;
      }

      const cssData = `data:text/css;charset=utf-8,${encodeURIComponent(cssPayload)}`;
      const uri = Services.io.newURI(cssData);
      sss.loadAndRegisterSheet(uri, sss.USER_SHEET);
      shared.uri = uri;
    } catch (e) {
      console.error("Loom Boosts sync failed:", e);
    }
  }

  function toggleResponsiveMode() {
    try {
      const selectedTab = window.gBrowser?.selectedTab;
      if (!selectedTab) {
        return;
      }
      const { require } = ChromeUtils.importESModule(
        "resource://devtools/shared/loader/Loader.sys.mjs"
      );
      const ResponsiveUIManager = require("devtools/client/responsive/manager");
      ResponsiveUIManager.toggle(window, selectedTab);
    } catch (e) {
      console.error(e);
      showToast(t("chrome.rdmFailed"));
    }
  }

  function clearActiveDomainData() {
    const host = getActiveHostname();
    const targetBrowser = window.gBrowser?.selectedBrowser;
    if (!host || !targetBrowser) {
      showToast(t("chrome.webOnly"));
      return;
    }
    try {
      const flags =
        Ci.nsIClearDataService.CLEAR_COOKIES |
        Ci.nsIClearDataService.CLEAR_DOM_STORAGES |
        Ci.nsIClearDataService.CLEAR_NETWORK_CACHE;
      Services.clearData.deleteDataFromHost(host, true, flags, () => {
        if (window.closed) {
          return;
        }
        showToast(t("chrome.domainCleared", { host }));
        try {
          if (targetBrowser.isConnected) {
            targetBrowser.reloadWithFlags(
              Ci.nsIWebNavigation.LOAD_FLAGS_BYPASS_CACHE
            );
          }
        } catch { }
      });
    } catch (e) {
      console.error(e);
    }
  }

  function startPerfHudLoop() {
    if (!perfHudEnabledState || document.hidden || perfHudRaf || window.closed) {
      return;
    }
    perfFrames = 0;
    perfLastSample = performance.now();
    const tick = now => {
      if (!perfHudEnabledState || document.hidden || window.closed) {
        perfHudRaf = 0;
        return;
      }
      perfFrames++;
      const delta = now - perfLastSample;
      if (delta >= 650) {
        const fps = Math.round((perfFrames * 1000) / delta);
        const frameMs = (delta / perfFrames).toFixed(1);
        const tabCount = window.gBrowser?.tabs?.length || 0;
        if (perfHudEl) {
          perfHudEl.textContent = t("chrome.perfHudText", {
            fps,
            ms: frameMs,
            tabs: tabCount,
          });
        }
        perfFrames = 0;
        perfLastSample = now;
      }
      perfHudRaf = window.requestAnimationFrame(tick);
    };
    perfHudRaf = window.requestAnimationFrame(tick);
  }

  function setPerfHudActive(enabled) {
    perfHudEnabledState = Boolean(enabled);
    if (!perfHudEnabledState) {
      if (perfHudRaf) {
        window.cancelAnimationFrame(perfHudRaf);
        perfHudRaf = 0;
      }
      if (perfHudEl) {
        perfHudEl.hidden = true;
      }
      if (devkitPerfBtn) {
        devkitPerfBtn.classList.remove("is-active");
      }
      return;
    }

    if (!perfHudEl) {
      perfHudEl = el("div", { id: "loom-perf-hud" }, "60 FPS");
      document.body.appendChild(perfHudEl);
    }
    perfHudEl.hidden = false;
    if (devkitPerfBtn) {
      devkitPerfBtn.classList.add("is-active");
    }
    startPerfHudLoop();
  }

  function refreshDevKitContext(forceReloadCss = false) {
    if (!devkitDrawerEl || devkitDrawerEl.hidden) {
      return;
    }
    const host = getActiveHostname();
    devkitHostEl.textContent = host || t("chrome.localPage");
    // Only reset textarea when navigating to a different host (avoid wiping edits on SPA pushState)
    if (forceReloadCss || host !== devkitLastHost) {
      devkitLastHost = host;
      const rules = readBoostRules();
      devkitCssAreaEl.value = host && typeof rules[host] === "string" ? rules[host] : "";
    }
    devkitCssAreaEl.disabled = !host;
    if (devkitPerfBtn) {
      devkitPerfBtn.classList.toggle(
        "is-active",
        getPref("loom.devkit.perfHud", "bool", false)
      );
    }
  }

  function toggleDevKit() {
    if (!getPref("loom.features.devkit.enabled", "bool", true)) {
      return;
    }

    if (!devkitDrawerEl) {
      const hostTag = el("span", { className: "loom-dk-host" }, "");
      const closeBtn = el(
        "button",
        {
          type: "button",
          className: "loom-glance-icon-btn",
          title: t("chrome.dkClose"),
        },
        svgIcon("close", 13)
      );
      closeBtn.addEventListener("click", () => {
        devkitDrawerEl.hidden = true;
      });

      const rdmBtn = el(
        "button",
        { type: "button", className: "loom-dk-action" },
        svgIcon("split", 13),
        el("span", {}, t("chrome.dkResponsive"))
      );
      rdmBtn.addEventListener("click", toggleResponsiveMode);

      const reloadBtn = el(
        "button",
        { type: "button", className: "loom-dk-action" },
        svgIcon("refresh", 13),
        el("span", {}, t("chrome.dkHardReload"))
      );
      reloadBtn.addEventListener("click", () => {
        try {
          window.gBrowser?.selectedBrowser?.reloadWithFlags(
            Ci.nsIWebNavigation.LOAD_FLAGS_BYPASS_CACHE
          );
          showToast(t("chrome.dkReloading"));
        } catch { }
      });

      const clearBtn = el(
        "button",
        { type: "button", className: "loom-dk-action" },
        svgIcon("trash", 13),
        el("span", {}, t("chrome.dkClearSite"))
      );
      clearBtn.addEventListener("click", clearActiveDomainData);

      const perfBtn = el(
        "button",
        { type: "button", className: "loom-dk-action" },
        svgIcon("terminal", 13),
        el("span", {}, t("chrome.dkFps"))
      );
      perfBtn.addEventListener("click", () => {
        const cur = getPref("loom.devkit.perfHud", "bool", false);
        Services.prefs.setBoolPref("loom.devkit.perfHud", !cur);
      });

      const cssArea = el("textarea", {
        className: "loom-dk-textarea",
        spellcheck: "false",
        placeholder: t("chrome.dkBoostPlaceholder"),
      });

      const darkPresetBtn = el(
        "button",
        { type: "button", className: "loom-dk-mini-btn" },
        t("chrome.dkForceDark")
      );
      darkPresetBtn.addEventListener("click", () => {
        cssArea.value =
          "html { filter: invert(0.92) hue-rotate(180deg) !important; background: #111 !important; }\nimg, video, picture, canvas { filter: invert(1) hue-rotate(180deg) !important; }";
      });

      const clearBoostBtn = el(
        "button",
        { type: "button", className: "loom-dk-mini-btn" },
        t("chrome.dkClear")
      );
      clearBoostBtn.addEventListener("click", () => {
        const host = getActiveHostname();
        if (!host) {
          return;
        }
        const rules = readBoostRules();
        delete rules[host];
        cssArea.value = "";
        writeBoostRules(rules);
        showToast(t("chrome.dkBoostRemoved", { host }));
      });

      const applyBoostBtn = el(
        "button",
        {
          type: "button",
          className: "loom-dk-mini-btn loom-dk-mini-primary",
        },
        t("chrome.dkApply")
      );
      applyBoostBtn.addEventListener("click", () => {
        const host = getActiveHostname();
        if (!host) {
          return;
        }
        const rules = readBoostRules();
        const rawCss = cssArea.value;
        if (rawCss.trim()) {
          if (!isBalancedSafeCss(rawCss)) {
            showToast(t("validation.invalidCss"));
            return;
          }
          rules[host] = rawCss;
          writeBoostRules(rules);
          showToast(t("chrome.dkBoostApplied", { host }));
        } else {
          delete rules[host];
          writeBoostRules(rules);
          showToast(t("chrome.dkBoostCleared", { host }));
        }
      });

      const drawer = el(
        "aside",
        {
          id: "loom-devkit-drawer",
          hidden: "",
          role: "dialog",
          "aria-label": "Loom Dev Kit",
        },
        el(
          "div",
          { className: "loom-dk-head" },
          el(
            "div",
            { className: "loom-dk-title-row" },
            svgIcon("terminal", 13),
            el("span", { className: "loom-dk-title" }, "Dev Kit"),
            hostTag
          ),
          closeBtn
        ),
        el(
          "div",
          { className: "loom-dk-actions" },
          rdmBtn,
          reloadBtn,
          clearBtn,
          perfBtn
        ),
        el(
          "div",
          { className: "loom-dk-boost-section" },
          el(
            "div",
            { className: "loom-dk-boost-head" },
            el("span", {}, t("chrome.dkBoostTitle")),
            darkPresetBtn
          ),
          cssArea,
          el(
            "div",
            { className: "loom-dk-boost-foot" },
            el("span", { className: "loom-dk-sig" }, "by Edap Digital"),
            el(
              "div",
              { className: "loom-dk-boost-btns" },
              clearBoostBtn,
              applyBoostBtn
            )
          )
        )
      );

      document.body.appendChild(drawer);
      devkitDrawerEl = drawer;
      devkitHostEl = hostTag;
      devkitCssAreaEl = cssArea;
      devkitPerfBtn = perfBtn;
    }

    devkitDrawerEl.hidden = !devkitDrawerEl.hidden;
    if (!devkitDrawerEl.hidden) {
      refreshDevKitContext();
    }
  }

  /* ------------------------------------------------------------------------
   * 9. Tactile RAM Pulse Pill + Sleep Action
   * ------------------------------------------------------------------------ */

  function updateTabStatsNow() {
    pendingStatsFrame = 0;
    try {
      const gBrowser = window.gBrowser;
      if (!gBrowser || !ramPillEl || !ramLabelEl || !ramCompactEl) {
        return;
      }

      let activeCount = 0;
      let sleepingCount = 0;

      for (const tab of gBrowser.tabs) {
        if (tab.closing) {
          continue;
        }
        const isSleeping =
          !tab.linkedPanel ||
          tab.hasAttribute("discarded") ||
          tab.hasAttribute("pending");
        if (isSleeping) {
          sleepingCount++;
        } else {
          activeCount++;
        }
      }

      const statsKey = `${activeCount}:${sleepingCount}:${getActiveLocale()}`;
      if (statsKey === lastRamStatsKey) {
        return;
      }
      lastRamStatsKey = statsKey;

      ramCompactEl.textContent = String(activeCount);
      ramLabelEl.textContent =
        sleepingCount > 0
          ? t("chrome.ramActiveSleeping", {
            active: activeCount,
            sleeping: sleepingCount,
          })
          : t("chrome.ramActiveOnly", { active: activeCount });
      ramPillEl.setAttribute(
        "title",
        sleepingCount > 0
          ? t("chrome.ramTitleSleeping", {
            active: activeCount,
            sleeping: sleepingCount,
          })
          : t("chrome.ramTitleActive", { active: activeCount })
      );
      ramPillEl.toggleAttribute("has-sleeping", sleepingCount > 0);
    } catch (err) {
      console.error("[Loom:tabStats]", err);
    }
  }

  function scheduleTabStatsUpdate() {
    if (!pendingStatsFrame) {
      pendingStatsFrame = window.requestAnimationFrame(updateTabStatsNow);
    }
  }

  function isTabEligibleForSleep(tab) {
    if (
      !tab ||
      !tab.isConnected ||
      tab.selected ||
      tab.pinned ||
      tab.closing ||
      tab.multiselected ||
      !tab.linkedPanel ||
      tab.hasAttribute("pending") ||
      tab.hasAttribute("discarded") ||
      tab.hasAttribute("crashed") ||
      tab.soundPlaying ||
      tab.hasAttribute("soundplaying") ||
      tab.hasAttribute("pictureinpicture") ||
      tab.hasAttribute("sharing") ||
      tab.linkedBrowser?._sharingState?.webRTC?.sharing ||
      tab.hasAttribute("busy") ||
      tab.undiscardable ||
      tab.splitview?.tabs.some(t => t.selected)
    ) {
      return false;
    }
    try {
      const scheme = tab.linkedBrowser?.currentURI?.scheme;
      if (scheme === "about" || scheme === "chrome") {
        return false;
      }
    } catch { }
    return true;
  }

  function trimMemoryNow() {
    try {
      Services.tm.idleDispatchToMainThread(() => {
        try {
          Cc["@mozilla.org/memory-reporter-manager;1"]
            .getService(Ci.nsIMemoryReporterManager)
            .minimizeMemoryUsage(() => { });
        } catch { }
      });
      return true;
    } catch {
      return false;
    }
  }

  async function sleepBackgroundTabsNow() {
    const gBrowser = window.gBrowser;
    if (!gBrowser || isSleepingTabs || window.closed) {
      return 0;
    }

    isSleepingTabs = true;
    let discardedCount = 0;
    try {
      for (const tab of [...gBrowser.tabs]) {
        if (window.closed) {
          break;
        }
        if (!isTabEligibleForSleep(tab)) {
          continue;
        }

        try {
          await gBrowser.prepareDiscardBrowser(tab);
          if (window.closed || !isTabEligibleForSleep(tab)) {
            continue;
          }
          if (
            gBrowser.discardBrowser(tab, {
              forceDiscard: false,
              renderDiscarded: true,
              skipOnClose: false,
            })
          ) {
            discardedCount++;
          }
        } catch (ex) {
          console.error("Loom manual tab sleep failed:", ex);
        }
      }

      trimMemoryNow();

      if (!window.closed) {
        if (ramPillEl && discardedCount > 0 && ramLabelEl) {
          ramLabelEl.textContent = t("chrome.ramSleptLabel", {
            count: discardedCount,
          });
          if (ramResetTimer) {
            window.clearTimeout(ramResetTimer);
          }
          ramResetTimer = window.setTimeout(() => {
            ramResetTimer = null;
            lastRamStatsKey = "";
            scheduleTabStatsUpdate();
          }, 1800);
        } else {
          scheduleTabStatsUpdate();
        }

        showToast(
          discardedCount > 0
            ? t("chrome.ramSleptToast", { count: discardedCount })
            : t("chrome.ramNoneToast")
        );
      }
    } finally {
      isSleepingTabs = false;
    }
    return discardedCount;
  }

  function mountRamPill() {
    const sidebarContainer = document.getElementById("sidebar-container");
    if (!sidebarContainer || document.getElementById("loom-ram-pill")) {
      return;
    }

    const pill = el(
      "button",
      { id: "loom-ram-pill", type: "button" },
      el("span", { className: "loom-ram-dot" }),
      el("span", { className: "loom-ram-compact" }, "1"),
      el(
        "span",
        { className: "loom-ram-label" },
        t("chrome.ramActiveOnly", { active: 1 })
      )
    );
    pill.addEventListener("click", () => {
      sleepBackgroundTabsNow().catch(console.error);
    });

    sidebarContainer.appendChild(pill);
    ramPillEl = pill;
    ramCompactEl = pill.querySelector(".loom-ram-compact");
    ramLabelEl = pill.querySelector(".loom-ram-label");
  }

  /* ------------------------------------------------------------------------
   * 10. Sidebar Live Media Dock (Monochrome SVG, Zero Emojis)
   * ------------------------------------------------------------------------ */

  function mountMediaDock() {
    const sidebarContainer = document.getElementById("sidebar-container");
    if (!sidebarContainer || document.getElementById("loom-media-dock")) {
      return;
    }

    const eq = el(
      "span",
      { className: "loom-media-eq", "aria-hidden": "true" },
      el("span", { className: "loom-eq-bar" }),
      el("span", { className: "loom-eq-bar" }),
      el("span", { className: "loom-eq-bar" })
    );

    const icon = el("img", { className: "loom-media-favicon", alt: "" });
    const title = el("span", { className: "loom-media-title" }, "");

    const jumpBtn = el(
      "button",
      {
        type: "button",
        className: "loom-media-jump",
        title: t("chrome.mediaJump"),
      },
      eq,
      icon,
      title
    );
    jumpBtn.addEventListener("click", () => {
      if (
        trackedMediaTab?.isConnected &&
        !trackedMediaTab.closing &&
        window.gBrowser
      ) {
        if (trackedMediaTab.hidden || trackedMediaTab.hasAttribute("loom-space-hidden")) {
          switchSpace(getTabSpace(trackedMediaTab), false);
        }
        window.gBrowser.selectedTab = trackedMediaTab;
      }
    });

    const muteBtn = el(
      "button",
      {
        type: "button",
        className: "loom-media-mute",
        title: t("chrome.mediaToggle"),
      },
      svgIcon("volumeOn", 13)
    );
    muteBtn.addEventListener("click", e => {
      e.stopPropagation();
      if (trackedMediaTab?.isConnected && !trackedMediaTab.closing) {
        trackedMediaTab.toggleMuteAudio();
        scheduleMediaDockUpdate();
      }
    });

    const dock = el(
      "div",
      { id: "loom-media-dock", hidden: "" },
      jumpBtn,
      muteBtn
    );

    if (ramPillEl && ramPillEl.parentNode === sidebarContainer) {
      sidebarContainer.insertBefore(dock, ramPillEl);
    } else {
      sidebarContainer.appendChild(dock);
    }

    mediaDockEl = dock;
    mediaJumpBtn = jumpBtn;
    mediaTitleEl = title;
    mediaIconEl = icon;
    mediaMuteBtn = muteBtn;
  }

  function scheduleMediaDockUpdate() {
    if (!mediaDockRaf && !window.closed) {
      mediaDockRaf = window.requestAnimationFrame(() => {
        mediaDockRaf = 0;
        updateMediaDock();
      });
    }
  }

  function isTabMediaActiveWhenMuted(tab) {
    if (!tab?.isConnected || tab.closing || !tab.muted) {
      return false;
    }
    try {
      const controller = tab.linkedBrowser?.browsingContext?.mediaController;
      if (controller && typeof controller.isActive === "boolean") {
        return controller.isActive;
      }
    } catch { }
    return tab.hasAttribute("soundplaying") || tab.hasAttribute("activemedia-blocked");
  }

  function updateMediaDock() {
    if (!mediaDockEl || !window.gBrowser || window.closed) {
      return;
    }
    if (!getPref("loom.features.mediaBar.enabled", "bool", true)) {
      mediaDockEl.hidden = true;
      trackedMediaTab = null;
      return;
    }

    const tabs = [...window.gBrowser.tabs].filter(t => !t.closing);
    const bgAudioTab = tabs.find(
      t => !t.selected && (t.soundPlaying || t.hasAttribute("soundplaying"))
    );
    const anyAudioTab =
      bgAudioTab ||
      tabs.find(t => t.soundPlaying || t.hasAttribute("soundplaying"));

    let target = anyAudioTab;
    if (!target && isTabMediaActiveWhenMuted(trackedMediaTab)) {
      target = trackedMediaTab;
    }

    trackedMediaTab = target || null;

    if (!trackedMediaTab) {
      mediaDockEl.hidden = true;
      return;
    }

    mediaDockEl.hidden = false;
    const isMuted = Boolean(trackedMediaTab.muted);
    mediaDockEl.classList.toggle("is-muted", isMuted);

    const nextTitle = trackedMediaTab.label || t("chrome.mediaPlaying");
    if (nextTitle !== lastMediaTitle) {
      lastMediaTitle = nextTitle;
      mediaTitleEl.textContent = nextTitle;
    }

    const rawIcon = trackedMediaTab.image || "";
    const safeIcon = isSafeFaviconUrl(rawIcon) ? rawIcon : "";
    if (safeIcon !== lastMediaIcon) {
      lastMediaIcon = safeIcon;
      if (safeIcon) {
        mediaIconEl.src = safeIcon;
        mediaIconEl.hidden = false;
      } else {
        mediaIconEl.removeAttribute("src");
        mediaIconEl.hidden = true;
      }
    }

    if (isMuted !== lastMediaMuted) {
      lastMediaMuted = isMuted;
      mediaMuteBtn.replaceChildren(
        svgIcon(isMuted ? "volumeOff" : "volumeOn", 13)
      );
      mediaMuteBtn.setAttribute(
        "title",
        isMuted ? t("chrome.mediaUnmute") : t("chrome.mediaMute")
      );
    }
  }

  /* ------------------------------------------------------------------------
   * 11. Loom Weaver Focus Mode (Alt+Z)
   * ------------------------------------------------------------------------ */

  function hasOpenChromePopup() {
    return Boolean(
      document.querySelector(
        "menupopup[open], panel[panelopen], #urlbar[open]"
      )
    );
  }

  function setFocusMode(enabled, notify = true) {
    const root = document.documentElement;
    if (enabled) {
      root.setAttribute("loom-focus-mode", "true");
      if (notify) {
        showToast(t("chrome.focusOn"));
      }
    } else {
      if (focusRevealTopTimer) {
        window.clearTimeout(focusRevealTopTimer);
        focusRevealTopTimer = null;
      }
      if (focusRevealSidebarTimer) {
        window.clearTimeout(focusRevealSidebarTimer);
        focusRevealSidebarTimer = null;
      }
      root.removeAttribute("loom-focus-mode");
      root.removeAttribute("loom-focus-reveal-top");
      root.removeAttribute("loom-focus-reveal-sidebar");
      if (notify) {
        showToast(t("chrome.focusOff"));
      }
    }
  }

  function toggleFocusMode() {
    if (!getPref("loom.features.focusMode.enabled", "bool", true)) {
      return;
    }
    setFocusMode(!document.documentElement.hasAttribute("loom-focus-mode"), true);
  }

  function mountFocusEdges() {
    if (document.getElementById("loom-focus-edge-top")) {
      return;
    }

    const root = document.documentElement;
    const topEdge = el("div", { id: "loom-focus-edge-top" });
    const sideEdge = el("div", { id: "loom-focus-edge-left" });
    const toolbox = document.getElementById("navigator-toolbox");
    const sidebar = document.getElementById("sidebar-container");
    const sig = { signal: lifecycleAC.signal };

    const revealTop = () => {
      if (!root.hasAttribute("loom-focus-mode")) {
        return;
      }
      if (focusRevealTopTimer) {
        window.clearTimeout(focusRevealTopTimer);
        focusRevealTopTimer = null;
      }
      root.setAttribute("loom-focus-reveal-top", "true");
    };

    const scheduleHideTop = () => {
      if (focusRevealTopTimer) {
        window.clearTimeout(focusRevealTopTimer);
      }
      focusRevealTopTimer = window.setTimeout(() => {
        focusRevealTopTimer = null;
        if (
          toolbox &&
          !toolbox.matches(":hover, :focus-within") &&
          !hasOpenChromePopup()
        ) {
          root.removeAttribute("loom-focus-reveal-top");
        }
      }, 280);
    };

    const revealSidebar = () => {
      if (!root.hasAttribute("loom-focus-mode")) {
        return;
      }
      if (focusRevealSidebarTimer) {
        window.clearTimeout(focusRevealSidebarTimer);
        focusRevealSidebarTimer = null;
      }
      root.setAttribute("loom-focus-reveal-sidebar", "true");
    };

    const scheduleHideSidebar = () => {
      if (focusRevealSidebarTimer) {
        window.clearTimeout(focusRevealSidebarTimer);
      }
      focusRevealSidebarTimer = window.setTimeout(() => {
        focusRevealSidebarTimer = null;
        if (
          sidebar &&
          !sidebar.matches(":hover, :focus-within") &&
          !hasOpenChromePopup()
        ) {
          root.removeAttribute("loom-focus-reveal-sidebar");
        }
      }, 280);
    };

    topEdge.addEventListener("mouseenter", revealTop, sig);
    toolbox?.addEventListener("mouseenter", revealTop, sig);
    toolbox?.addEventListener("mouseleave", scheduleHideTop, sig);
    toolbox?.addEventListener("focusin", revealTop, sig);
    toolbox?.addEventListener("focusout", scheduleHideTop, sig);

    sideEdge.addEventListener("mouseenter", revealSidebar, sig);
    sidebar?.addEventListener("mouseenter", revealSidebar, sig);
    sidebar?.addEventListener("mouseleave", scheduleHideSidebar, sig);
    sidebar?.addEventListener("focusin", revealSidebar, sig);
    sidebar?.addEventListener("focusout", scheduleHideSidebar, sig);

    document.body.append(topEdge, sideEdge);
  }

  /* ------------------------------------------------------------------------
   * 12. Loom Command Bar (Ctrl+K)
   * ------------------------------------------------------------------------ */

  function isLikelyUrl(input) {
    if (/\s/.test(input)) {
      return false;
    }
    if (/^(https?|about):\/\//i.test(input)) {
      return true;
    }
    if (/^about:[a-z0-9-]+/i.test(input)) {
      return true;
    }
    if (/^localhost(:\d{1,5})?([/?#].*)?$/i.test(input)) {
      return true;
    }
    if (/^\d{1,3}(\.\d{1,3}){3}(:\d{1,5})?([/?#].*)?$/.test(input)) {
      return true;
    }
    if (/^\[[0-9a-f:]+\](:\d{1,5})?([/?#].*)?$/i.test(input)) {
      return true;
    }
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d{1,5})?([/?#].*)?$/i.test(input);
  }

  async function navigateFromCommandBar(query) {
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }
    let targetUrl = trimmed;
    let postData = null;
    let isTrustedAbout = false;

    if (!isLikelyUrl(trimmed)) {
      try {
        const engine = await Services.search.getDefault();
        const submission = engine?.getSubmission(trimmed);
        if (submission?.uri?.spec) {
          targetUrl = submission.uri.spec;
          postData = submission.postData || null;
        } else {
          targetUrl = `https://duckduckgo.com/?q=${encodeURIComponent(trimmed)}`;
        }
      } catch {
        targetUrl = `https://duckduckgo.com/?q=${encodeURIComponent(trimmed)}`;
      }
    } else if (/^about:/i.test(trimmed)) {
      isTrustedAbout = true;
    } else if (!/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
      const scheme = /^(localhost|127\.|10\.|192\.168\.|\[::1\])/i.test(trimmed)
        ? "http"
        : "https";
      targetUrl = `${scheme}://${trimmed}`;
    }

    try {
      if (isTrustedAbout && typeof window.openTrustedLinkIn === "function") {
        window.openTrustedLinkIn(targetUrl, "tab");
      } else if (typeof window.openWebLinkIn === "function" && !postData) {
        window.openWebLinkIn(targetUrl, "tab");
      } else if (typeof window.openTrustedLinkIn === "function") {
        window.openTrustedLinkIn(targetUrl, "tab", { postData });
      } else if (window.gBrowser) {
        window.gBrowser.selectedTab = window.gBrowser.addWebTab(targetUrl, {
          postData,
          triggeringPrincipal: Services.scriptSecurityManager.createNullPrincipal({}),
        });
      }
    } catch (e) {
      console.error("Loom Command Bar navigation failed:", e);
    }
  }

  function getBuiltinCommands() {
    const gBrowser = window.gBrowser;
    const selectedTab = gBrowser?.selectedTab;
    const isPinned = Boolean(selectedTab?.pinned);
    const isFocus = document.documentElement.hasAttribute("loom-focus-mode");
    const isSplit = Boolean(selectedTab?.splitview);
    const currentLocale = getActiveLocale();

    const languageCommands = LOOM_LOCALES.filter(
      loc => loc.code !== currentLocale && isLocaleInstalled(loc.code)
    ).map(loc => ({
      kind: "action",
      iconName: "globe",
      title: t("cmd.langSwitch", { lang: loc.nativeName }),
      subtitle: t("cmd.langSwitchSub"),
      keywords: `dil language locale ${loc.code} ${loc.nativeName} turkce turkish english ingilizce`,
      badge: t("cmd.badgeLang"),
      run: () => {
        if (setBrowserLocale(loc.code)) {
          showToast(t("lang.switchedToast", { lang: loc.nativeName }, loc.code));
        }
      },
    }));

    return [
      {
        kind: "action",
        iconName: "split",
        title: isSplit ? t("cmd.splitClose") : t("cmd.splitOpen"),
        subtitle: t("cmd.splitSub"),
        keywords: "split bol yan yana iki ekran side",
        badge: getActiveShortcutLabel("splitView"),
        run: () => toggleSplitView(),
      },
      {
        kind: "action",
        iconName: "link",
        title: t("cmd.cleanCopy"),
        subtitle: t("cmd.cleanCopySub"),
        keywords: "link url kopyala clean copy utm gizlilik privacy",
        badge: getActiveShortcutLabel("cleanCopy"),
        run: () => cleanCopyUrl(),
      },
      {
        kind: "action",
        iconName: "terminal",
        title: t("cmd.devKit"),
        subtitle: t("cmd.devKitSub"),
        keywords: "dev gelistirici developer css boost responsive fps",
        badge: getActiveShortcutLabel("devKit"),
        run: () => toggleDevKit(),
      },
      {
        kind: "action",
        iconName: "sleep",
        title: t("cmd.sleep"),
        subtitle: t("cmd.sleepSub"),
        keywords: "ram uyut sleep discard bellek memory",
        badge: "RAM",
        run: () => sleepBackgroundTabsNow().catch(console.error),
      },
      {
        kind: "action",
        iconName: "focus",
        title: isFocus ? t("cmd.focusClose") : t("cmd.focusOpen"),
        subtitle: t("cmd.focusSub"),
        keywords: "odak focus weaver zen gizle hide",
        badge: getActiveShortcutLabel("focusMode"),
        run: () => toggleFocusMode(),
      },
      {
        kind: "action",
        iconName: "sliders",
        title: t("cmd.studio"),
        subtitle: t("cmd.studioSub"),
        keywords: "ayarlar settings studio preferences ozellestir customize",
        badge: "Studio",
        run: () => openStudioTab("appearance"),
      },
      {
        kind: "action",
        iconName: "grid",
        title: t("cmd.spaces"),
        subtitle: t("cmd.spacesSub"),
        keywords: "calisma alani space workspace ekle duzenle ozellestir",
        badge: "Spaces",
        run: () => openStudioTab("spaces"),
      },
      ...languageCommands,
      {
        kind: "action",
        iconName: "camera",
        title: t("snap.cmdVisible"),
        subtitle: t("snap.menuItem"),
        keywords: "snap ekran goruntusu screenshot capture png",
        badge: getActiveShortcutLabel("snap"),
        run: () => window.LoomBrowser?.captureSnap?.("visible"),
      },
      {
        kind: "action",
        iconName: "camera",
        title: t("snap.cmdRegion"),
        subtitle: t("snap.menuItem"),
        keywords: "snap bolge region ekran goruntusu screenshot",
        badge: "Snap",
        run: () => window.LoomBrowser?.captureSnap?.("region"),
      },
      {
        kind: "action",
        iconName: "camera",
        title: t("snap.cmdFullPage"),
        subtitle: t("snap.menuItem"),
        keywords: "snap tum sayfa full page ekran goruntusu screenshot",
        badge: "Snap",
        run: () => window.LoomBrowser?.captureSnap?.("full"),
      },
      {
        kind: "action",
        iconName: "sleep",
        title: t("dark.tooltip"),
        subtitle: t("dark.globalTitle"),
        keywords: "gece modu dark mode karanlik tema site",
        badge: getActiveShortcutLabel("darkMode"),
        run: () => window.LoomBrowser?.toggleSiteDarkMode?.(),
      },
      {
        kind: "action",
        iconName: "sparkles",
        title: t("tabCleaner.closeDuplicates"),
        subtitle: t("tabCleaner.groupByDomain"),
        keywords: "kopya duplicate sekme temizle kapat tab cleaner",
        badge: "Tabs",
        run: () => window.LoomBrowser?.closeDuplicateTabs?.(),
      },
      {
        kind: "action",
        iconName: "layers",
        title: t("tabCleaner.groupByDomain"),
        subtitle: t("tabCleaner.closeDuplicates"),
        keywords: "site grupla topla domain tab cleaner sekme",
        badge: "Tabs",
        run: () => window.LoomBrowser?.groupTabsByDomain?.(),
      },
      {
        kind: "action",
        iconName: "cloud",
        title: t("cmd.sync"),
        subtitle: t("cmd.syncSub"),
        keywords: "mozilla hesap account sync esitleme",
        badge: "Sync",
        run: () => openStudioTab("sync"),
      },
      {
        kind: "action",
        iconName: "pin",
        title: isPinned ? t("cmd.unpin") : t("cmd.pin"),
        subtitle: t("cmd.pinSub"),
        keywords: "sabitle pin unpin",
        badge: t("cmd.badgeTab"),
        run: () => {
          if (selectedTab?.isConnected && !selectedTab.closing && gBrowser) {
            if (selectedTab.pinned) {
              gBrowser.unpinTab(selectedTab);
            } else {
              gBrowser.pinTab(selectedTab);
            }
          }
        },
      },
      ...spacesList.map((space, i) => {
        const displayName = localizeSpaceName(space);
        return {
          kind: "action",
          iconName: space.icon,
          title: t("cmd.spaceSwitch", { name: displayName }),
          subtitle: t("cmd.spaceSwitchSub", { name: displayName }),
          keywords: `space alan calisma workspace ${displayName} ${space.name} ${space.id}`,
          badge: i < 9 ? formatShortcut(`Alt+Shift+${i + 1}`) : t("cmd.badgeSpace"),
          run: () => switchSpace(space.id, true),
        };
      }),
      ...(selectedTab && spacesList.length > 1
        ? spacesList
          .filter(s => s.id !== getTabSpace(selectedTab))
          .map(space => {
            const displayName = localizeSpaceName(space);
            return {
              kind: "action",
              iconName: space.icon,
              title: t("cmd.moveTab", { name: displayName }),
              subtitle: t("cmd.moveTabSub"),
              keywords: `tasi move space alan workspace ${displayName} ${space.name}`,
              badge: t("cmd.badgeMove"),
              run: () => {
                if (selectedTab?.isConnected && !selectedTab.closing) {
                  setTabSpace(selectedTab, space.id, true);
                }
              },
            };
          })
        : []),
      {
        kind: "action",
        iconName: "plus",
        title: t("cmd.newTab"),
        subtitle: t("cmd.newTabSub"),
        keywords: "yeni sekme new tab",
        badge: "Ctrl+T",
        run: () => {
          if (window.BrowserCommands?.openTab) {
            window.BrowserCommands.openTab();
          } else {
            openNewTabInSpace(activeSpaceId);
          }
        },
      },
      {
        kind: "action",
        iconName: "shield",
        title: t("cmd.private"),
        subtitle: t("cmd.privateSub"),
        keywords: "gizli private pencere window",
        badge: t("cmd.badgePrivate"),
        run: () => window.OpenBrowserWindow?.({ private: true }),
      },
      ...[
        { id: "obsidian", kw: "tema theme mood obsidian grafit dark" },
        { id: "slate", kw: "tema theme mood slate mavi arduvaz" },
        { id: "noir", kw: "tema theme mood noir sicak warm" },
        { id: "pine", kw: "tema theme mood pine yesil forest cam" },
        { id: "graphite", kw: "tema theme mood graphite minimal siyah mono" },
        { id: "midnight", kw: "tema theme mood midnight gece lacivert indigo" },
        { id: "aurora", kw: "tema theme mood aurora pastel safak mor" },
        { id: "alabaster", kw: "tema theme mood alabaster light acik beyaz kagit" },
        { id: "sage", kw: "tema theme mood sage pastel adacayi acik" },
        { id: "contrast-dark", kw: "tema theme mood contrast yuksek kontrast koyu oled" },
        { id: "contrast-light", kw: "tema theme mood contrast yuksek kontrast acik" },
      ].map(m => {
        const label = t(`mood.${m.id}.name`);
        return {
          kind: "action",
          iconName: "swatch",
          title: t("cmd.moodTitle", { name: label }),
          subtitle: t(`mood.${m.id}.desc`),
          keywords: m.kw,
          badge: t("cmd.badgeMood"),
          run: () => {
            const normMood = normalizeMoodId(m.id);
            Services.prefs.setBoolPref("loom.ui.websiteThemeAutoSync", true);
            Services.prefs.setStringPref("loom.ui.mood", normMood);
            Services.prefs.setIntPref(
              "layout.css.prefers-color-scheme.content-override",
              isLightMoodId(normMood) ? 1 : 0
            );
            showToast(t("cmd.moodToast", { name: label }));
          },
        };
      }),
    ];
  }

  function buildCommandResults(rawQuery) {
    const trimmed = rawQuery.trim();
    const q = normalizeSearchText(trimmed);
    const gBrowser = window.gBrowser;
    const isCommandOnly = q.startsWith(">");
    const tabMatches = [];

    if (gBrowser && !isCommandOnly) {
      for (const tab of gBrowser.tabs) {
        if (tab.closing) {
          continue;
        }
        const label = tab.label || t("cmd.tabFallback");
        const spec = tab.linkedBrowser?.currentURI?.spec || "";
        const tabSpaceObj = spacesList.find(s => s.id === getTabSpace(tab));
        const spaceName = tabSpaceObj ? localizeSpaceName(tabSpaceObj) : "";
        const haystack = normalizeSearchText(`${label} ${spec} ${spaceName}`);
        if (!q || haystack.includes(q)) {
          const isSleeping =
            !tab.linkedPanel ||
            tab.hasAttribute("discarded") ||
            tab.hasAttribute("pending");
          const isAudio = tab.soundPlaying || tab.hasAttribute("soundplaying");
          let badge = spaceName || t("cmd.tabFallback");
          if (tab.selected) {
            badge = t("cmd.badgeActive");
          } else if (isAudio) {
            badge = t("cmd.badgeAudio");
          } else if (isSleeping) {
            badge = t("cmd.badgeSleeping");
          } else if (tab.pinned) {
            badge = t("cmd.badgePinned");
          }

          let host = spec;
          try {
            const u = new URL(spec);
            host = u.protocol === "about:" ? spec : u.hostname || spec;
          } catch { }

          const safeIcon = isSafeFaviconUrl(tab.image) ? tab.image : "";
          tabMatches.push({
            kind: "tab",
            iconSrc: safeIcon,
            title: label,
            subtitle: host,
            badge,
            sleeping: isSleeping,
            run: () => {
              if (!tab.isConnected || tab.closing) {
                return;
              }
              if (tab.hidden || tab.hasAttribute("loom-space-hidden")) {
                switchSpace(getTabSpace(tab), false);
              }
              gBrowser.selectedTab = tab;
            },
          });
        }
      }
    }

    const cmdQuery = isCommandOnly ? q.slice(1).trim() : q;
    const commands = getBuiltinCommands().filter(cmd => {
      if (!cmdQuery) {
        return true;
      }
      return normalizeSearchText(
        `${cmd.title} ${cmd.subtitle} ${cmd.keywords}`
      ).includes(cmdQuery);
    });

    let webAction = null;
    if (trimmed && !isCommandOnly) {
      const urlMode = isLikelyUrl(trimmed);
      webAction = {
        kind: "web",
        iconName: urlMode ? "arrowUpRight" : "search",
        title: urlMode
          ? t("cmd.goUrl", { q: trimmed })
          : t("cmd.searchWeb", { q: trimmed }),
        subtitle: urlMode ? t("cmd.openNewTab") : t("cmd.searchDefault"),
        badge: "Enter",
        run: () => navigateFromCommandBar(trimmed).catch(console.error),
      };
    }

    // Reserve balanced slots so commands and Go-to-URL/Search are never cut off by many open tabs
    const maxTotal = 12;
    const reservedForWeb = webAction ? 1 : 0;
    const maxTabs = isCommandOnly ? 0 : Math.min(tabMatches.length, 6);
    const maxCommands = Math.max(0, maxTotal - reservedForWeb - maxTabs);
    const results = [
      ...tabMatches.slice(0, maxTabs),
      ...commands.slice(0, maxCommands),
    ];
    if (results.length < maxTotal - reservedForWeb && tabMatches.length > maxTabs) {
      const extraTabs = tabMatches.slice(
        maxTabs,
        maxTabs + (maxTotal - reservedForWeb - results.length)
      );
      results.splice(maxTabs, 0, ...extraTabs);
    }
    if (webAction) {
      results.push(webAction);
    }
    return results;
  }

  function renderCommandList() {
    if (!commandListEl) {
      return;
    }
    commandListEl.textContent = "";

    if (!commandItems.length) {
      commandListEl.appendChild(
        el("div", { className: "loom-cmd-empty" }, t("cmd.empty"))
      );
      return;
    }

    commandSelectedIdx = Math.max(
      0,
      Math.min(commandSelectedIdx, commandItems.length - 1)
    );

    commandItems.forEach((item, idx) => {
      const iconNode = item.iconSrc
        ? el("img", { className: "loom-cmd-favicon", src: item.iconSrc, alt: "" })
        : svgIcon(item.iconName || "grid", 14);

      const row = el(
        "button",
        {
          type: "button",
          className: `loom-cmd-item${idx === commandSelectedIdx ? " is-selected" : ""}${item.sleeping ? " is-sleeping" : ""}`,
        },
        el("span", { className: "loom-cmd-icon" }, iconNode),
        el(
          "span",
          { className: "loom-cmd-text" },
          el("span", { className: "loom-cmd-title" }, item.title),
          el("span", { className: "loom-cmd-sub" }, item.subtitle || "")
        ),
        el("span", { className: "loom-cmd-badge" }, item.badge || "")
      );

      row.addEventListener("mouseenter", () => {
        commandSelectedIdx = idx;
        updateCommandSelectionVisual();
      });
      row.addEventListener("click", () => executeCommandItem(idx));
      commandListEl.appendChild(row);
    });
  }

  function updateCommandSelectionVisual() {
    if (!commandListEl) {
      return;
    }
    const rows = commandListEl.querySelectorAll(".loom-cmd-item");
    rows.forEach((row, idx) => {
      const selected = idx === commandSelectedIdx;
      row.classList.toggle("is-selected", selected);
      if (selected) {
        row.scrollIntoView({ block: "nearest" });
      }
    });
  }

  function executeCommandItem(idx) {
    const item = commandItems[idx];
    closeCommandBar();
    if (item?.run) {
      item.run();
    }
  }

  function openCommandBar() {
    if (!getPref("loom.features.commandBar.enabled", "bool", true)) {
      return;
    }
    closeAppMenu();
    closeExtensionsMenu();
    closeSnapPickerOrRegionHook?.();
    mountCommandBar();
    if (!commandOverlayEl || !commandInputEl) {
      return;
    }
    previousFocusEl = document.activeElement;
    commandOverlayEl.hidden = false;
    commandOverlayEl.classList.add("is-open");
    commandInputEl.value = "";
    commandSelectedIdx = 0;
    commandItems = buildCommandResults("");
    renderCommandList();
    if (commandFocusRaf) {
      window.cancelAnimationFrame(commandFocusRaf);
    }
    commandFocusRaf = window.requestAnimationFrame(() => {
      commandFocusRaf = 0;
      if (commandOverlayEl && !commandOverlayEl.hidden && commandInputEl) {
        commandInputEl.focus();
      }
    });
  }

  function closeCommandBar() {
    if (commandFocusRaf) {
      window.cancelAnimationFrame(commandFocusRaf);
      commandFocusRaf = 0;
    }
    if (!commandOverlayEl || commandOverlayEl.hidden) {
      commandItems = [];
      return;
    }
    commandOverlayEl.classList.remove("is-open");
    commandOverlayEl.hidden = true;
    commandItems = [];
    if (commandListEl) {
      commandListEl.textContent = "";
    }
    if (previousFocusEl && typeof previousFocusEl.focus === "function") {
      try {
        previousFocusEl.focus();
      } catch { }
    }
    previousFocusEl = null;
  }

  function toggleCommandBar() {
    if (commandOverlayEl && !commandOverlayEl.hidden) {
      closeCommandBar();
    } else {
      openCommandBar();
    }
  }

  function mountCommandBar() {
    if (commandOverlayEl) {
      return;
    }

    const input = el("input", {
      id: "loom-cmd-input",
      type: "text",
      autocomplete: "off",
      spellcheck: "false",
      placeholder: t("cmd.placeholder"),
    });

    const list = el("div", { id: "loom-cmd-list", role: "listbox" });

    const footer = el(
      "div",
      { className: "loom-cmd-footer" },
      el("span", {}, t("cmd.footerHint")),
      el("span", { className: "loom-cmd-brand" }, "Loom · by Edap Digital")
    );

    const dialog = el(
      "div",
      {
        id: "loom-command-dialog",
        role: "dialog",
        "aria-label": t("chrome.commandBarAria"),
      },
      el(
        "div",
        { className: "loom-cmd-input-wrap" },
        el("span", { className: "loom-cmd-search-icon" }, svgIcon("search", 15)),
        input,
        el("kbd", { className: "loom-cmd-esc" }, "ESC")
      ),
      list,
      footer
    );

    const overlay = el(
      "div",
      { id: "loom-command-overlay", hidden: "" },
      dialog
    );

    overlay.addEventListener("mousedown", e => {
      if (e.target === overlay) {
        closeCommandBar();
      }
    });

    input.addEventListener("input", () => {
      commandSelectedIdx = 0;
      commandItems = buildCommandResults(input.value);
      renderCommandList();
    });

    dialog.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeCommandBar();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        if (commandItems.length) {
          commandSelectedIdx = (commandSelectedIdx + 1) % commandItems.length;
          updateCommandSelectionVisual();
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (commandItems.length) {
          commandSelectedIdx =
            (commandSelectedIdx - 1 + commandItems.length) %
            commandItems.length;
          updateCommandSelectionVisual();
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (commandItems.length) {
          executeCommandItem(commandSelectedIdx);
        } else if (input.value.trim()) {
          const val = input.value.trim();
          closeCommandBar();
          navigateFromCommandBar(val).catch(console.error);
        }
      }
    });

    document.body.appendChild(overlay);
    commandOverlayEl = overlay;
    commandInputEl = input;
    commandListEl = list;
  }

  function syncLoomLocalePref() {
    try {
      const active = getActiveLocale();
      if (getPref("loom.ui.locale", "string", "") !== active) {
        Services.prefs.setStringPref("loom.ui.locale", active);
      }
    } catch { }
  }

  let themeGuardBusy = false;

  function ensureCleanLoomTheme({ force = false } = {}) {
    try {
      const protect = getPref("loom.sync.protectTheme", "bool", true);
      const allowExternal = getPref("loom.sync.allowExternalThemes", "bool", false);
      if (!force && (!protect || allowExternal)) {
        return false;
      }
      if (Services.prefs.prefHasUserValue("extensions.pendingActiveThemeID")) {
        Services.prefs.clearUserPref("extensions.pendingActiveThemeID");
      }
      const activeTheme = getPref("extensions.activeThemeID", "string", "");
      const needsReset =
        force || (activeTheme && activeTheme !== "default-theme@mozilla.org");
      if (needsReset && !themeGuardBusy) {
        themeGuardBusy = true;
        const { AddonManager } = ChromeUtils.importESModule(
          "resource://gre/modules/AddonManager.sys.mjs"
        );
        AddonManager.getAddonByID("default-theme@mozilla.org")
          .then(addon => addon?.enable())
          .catch(() => { })
          .finally(() => {
            window.setTimeout(() => {
              themeGuardBusy = false;
            }, 300);
          });
      }
      if (needsReset) {
        // Strip leftover inline LightweightTheme CSS variables immediately
        const rootStyle = document.documentElement.style;
        const lwtProps = [
          "--lwt-accent-color",
          "--lwt-text-color",
          "--toolbar-bgcolor",
          "--toolbar-color",
          "--toolbar-field-background-color",
          "--toolbar-field-color",
          "--toolbar-field-border-color",
          "--toolbar-field-focus-background-color",
          "--toolbar-field-focus-color",
          "--toolbar-field-focus-border-color",
          "--lwt-tab-line-color",
          "--tab-selected-bgcolor",
          "--tab-selected-textcolor",
          "--lwt-sidebar-background-color",
          "--lwt-sidebar-text-color",
          "--lwt-sidebar-highlight-background-color",
          "--lwt-sidebar-highlight-text-color",
          "--sidebar-border-color",
          "--panel-background-color",
          "--panel-color",
          "--panel-border-color",
        ];
        for (const p of lwtProps) {
          rootStyle.removeProperty(p);
        }
        return true;
      }
    } catch { }
    return false;
  }

  function updateLocalizedChromeStrings() {
    syncLoomLocalePref();
    syncLoomToolbarTooltips();

    if (headerIdentityEl) {
      headerIdentityEl.setAttribute("title", t("chrome.customizeSpaces"));
    }
    if (commandQuickBtn) {
      commandQuickBtn.setAttribute("title", t("chrome.commandBarTitle"));
      commandQuickBtn.setAttribute("aria-label", t("chrome.commandBarAria"));
    }
    if (devkitQuickBtn) {
      devkitQuickBtn.setAttribute("title", t("chrome.devKitTitle"));
    }
    if (settingsQuickBtn) {
      settingsQuickBtn.setAttribute("title", t("chrome.settingsTitle"));
      settingsQuickBtn.setAttribute("aria-label", t("chrome.settingsTitle"));
    }
    if (spaceExpandedStrip) {
      spaceExpandedStrip.setAttribute("aria-label", t("studio.tab.spaces"));
    }
    if (mediaJumpBtn) {
      mediaJumpBtn.setAttribute("title", t("chrome.mediaJump"));
    }
    const moveMenu = document.getElementById("loom-context-move-space");
    if (moveMenu) {
      moveMenu.setAttribute("label", t("chrome.ctxMoveToSpace"));
    }
    const sleepMenu = document.getElementById("loom-context-sleep-tab");
    if (sleepMenu) {
      sleepMenu.setAttribute("label", t("chrome.ctxSleepTab"));
    }
    const copyMenu = document.getElementById("loom-context-clean-copy");
    if (copyMenu) {
      copyMenu.setAttribute("label", t("chrome.ctxCleanCopy"));
    }
    const dedupeMenu = document.getElementById("loom-context-close-dupes");
    if (dedupeMenu) {
      dedupeMenu.setAttribute("label", t("tabCleaner.closeDuplicates"));
    }
    const groupMenu = document.getElementById("loom-context-group-domain");
    if (groupMenu) {
      groupMenu.setAttribute("label", t("tabCleaner.groupByDomain"));
    }
    const glanceMenu = document.getElementById("loom-context-glance");
    if (glanceMenu) {
      glanceMenu.setAttribute("label", t("chrome.ctxGlance"));
    }

    // Re-build lazy floating overlays cleanly so their labels match the new locale
    if (commandOverlayEl) {
      closeCommandBar();
      commandOverlayEl.remove();
      commandOverlayEl = null;
      commandInputEl = null;
      commandListEl = null;
    }
    if (glanceOverlayEl) {
      closeGlance();
      glanceOverlayEl.remove();
      glanceOverlayEl = null;
      glanceUrlEl = null;
      glanceFrameWrapEl = null;
    }
    if (devkitDrawerEl) {
      devkitDrawerEl.hidden = true;
      devkitDrawerEl.remove();
      devkitDrawerEl = null;
      devkitHostEl = null;
      devkitCssAreaEl = null;
      devkitPerfBtn = null;
      devkitLastHost = null;
    }

    lastMediaTitle = "";
    lastMediaMuted = null;
    lastRamStatsKey = "";
    applyAllPrefs();
    scheduleTabStatsUpdate();
    updateMediaDock();
  }

  /* ------------------------------------------------------------------------
   * 13. Public Window API & Lifecycle
   * ------------------------------------------------------------------------ */

  const NON_TEXT_INPUT_TYPES = new Set([
    "button",
    "submit",
    "reset",
    "checkbox",
    "radio",
    "range",
    "color",
    "file",
    "image",
    "hidden",
  ]);

  function deepActiveElement(rootDoc) {
    let curDoc = rootDoc || document;
    let active = null;
    const seen = new Set();
    for (let depth = 0; depth < 16 && curDoc; depth++) {
      let node = null;
      try {
        node = curDoc.activeElement;
      } catch {
        break;
      }
      if (!node || seen.has(node)) {
        break;
      }
      seen.add(node);
      active = node;
      while (
        active?.shadowRoot?.activeElement &&
        !seen.has(active.shadowRoot.activeElement)
      ) {
        active = active.shadowRoot.activeElement;
        seen.add(active);
      }
      let innerDoc = null;
      try {
        if (
          (active.localName === "iframe" || active.localName === "browser") &&
          active.contentDocument &&
          active.contentDocument !== curDoc
        ) {
          innerDoc = active.contentDocument;
        }
      } catch {
        innerDoc = null;
      }
      if (!innerDoc) {
        break;
      }
      curDoc = innerDoc;
    }
    return active;
  }

  function isEditableChromeElement(el) {
    if (!el) {
      return false;
    }
    const tag = el.localName;
    if (tag === "textarea" || tag === "select") {
      return true;
    }
    if (tag === "input") {
      const inputType = String(el.type || "text").toLowerCase();
      return !NON_TEXT_INPUT_TYPES.has(inputType);
    }
    if (el.isContentEditable) {
      return true;
    }
    const role = el.getAttribute?.("role");
    return role === "textbox" || role === "combobox";
  }

  let activeSplashCleanup = null;

  function playStartupAnimation({ force = false } = {}) {
    try {
      if (!force) {
        if (!getPref("loom.ui.startupAnimation.enabled", "bool", true)) {
          return false;
        }
        if (isMotionReduced()) {
          return false;
        }
        const procState = Cu.getGlobalForObject(Services);
        if (procState.__loomSplashPlayed) {
          return false;
        }
        procState.__loomSplashPlayed = true;
      }

      if (activeSplashCleanup) {
        activeSplashCleanup();
      }

      const rootEl = document.documentElement;
      if (!rootEl) {
        return false;
      }

      const svgEl = (tag, attrs = {}) => {
        const node = document.createElementNS(SVG_NS, tag);
        for (const [k, v] of Object.entries(attrs)) {
          node.setAttribute(k, String(v));
        }
        return node;
      };

      const defs = svgEl("defs");
      const bgGrad = svgEl("linearGradient", {
        id: "loom-splash-tile-bg",
        x1: "0",
        y1: "0",
        x2: "0",
        y2: "1",
      });
      bgGrad.append(
        svgEl("stop", { offset: "0%", "stop-color": "#181a20" }),
        svgEl("stop", { offset: "100%", "stop-color": "#0d0e12" })
      );
      const rimGrad = svgEl("linearGradient", {
        id: "loom-splash-tile-rim",
        x1: "0",
        y1: "0",
        x2: "0",
        y2: "1",
      });
      rimGrad.append(
        svgEl("stop", {
          offset: "0%",
          "stop-color": "#ffffff",
          "stop-opacity": "0.22",
        }),
        svgEl("stop", {
          offset: "100%",
          "stop-color": "#ffffff",
          "stop-opacity": "0.05",
        })
      );
      defs.append(bgGrad, rimGrad);

      const tileGroup = svgEl("g");
      tileGroup.append(
        svgEl("rect", {
          x: "20",
          y: "20",
          width: "472",
          height: "472",
          rx: "112",
          fill: "url(#loom-splash-tile-bg)",
        }),
        svgEl("rect", {
          x: "22",
          y: "22",
          width: "468",
          height: "468",
          rx: "110",
          fill: "none",
          stroke: "url(#loom-splash-tile-rim)",
          "stroke-width": "5",
        })
      );

      const apertureRect = svgEl("rect", {
        x: "112",
        y: "112",
        width: "288",
        height: "288",
        rx: "70",
        fill: "none",
        stroke: "#f3f5f9",
        "stroke-opacity": "0.22",
        "stroke-width": "20",
      });

      const lMainPath = svgEl("path", {
        d: "M170 162 L170 308 C170 328 186 344 206 344 L344 344",
        fill: "none",
        stroke: "#f4f6fa",
        "stroke-width": "44",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
      });

      const lInnerPath = svgEl("path", {
        d: "M242 172 L242 268 L334 268",
        fill: "none",
        stroke: "#9aa3b2",
        "stroke-width": "22",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        opacity: "0.62",
      });

      const dotCircle = svgEl("circle", {
        cx: "330",
        cy: "184",
        r: "24",
        fill: "#d3bfa7",
      });

      const logoSvg = svgEl("svg", {
        class: "loom-splash-svg",
        viewBox: "0 0 512 512",
        width: "84",
        height: "84",
        "aria-hidden": "true",
      });
      logoSvg.append(defs, tileGroup, apertureRect, lMainPath, lInnerPath, dotCircle);

      const splashBg = el("div", { className: "loom-splash-bg" });
      const portalRing = el("div", { className: "loom-splash-ring" });
      const wordmark = el(
        "div",
        { className: "loom-splash-wordmark" },
        "Loom · Edap Digital"
      );
      const emblemWrap = el(
        "div",
        { className: "loom-splash-emblem" },
        logoSvg,
        wordmark
      );
      const overlay = el(
        "div",
        {
          id: "loom-splash-overlay",
          className: "is-animating",
          "aria-hidden": "true",
        },
        splashBg,
        portalRing,
        emblemWrap
      );

      rootEl.appendChild(overlay);

      const L_MAIN_LEN = 365;
      const L_INNER_LEN = 200;
      const APERTURE_LEN = 1100;
      lMainPath.style.strokeDasharray = String(L_MAIN_LEN);
      lInnerPath.style.strokeDasharray = String(L_INNER_LEN);
      apertureRect.style.strokeDasharray = String(APERTURE_LEN);
      dotCircle.style.transformOrigin = "330px 184px";

      const easeOutExpo = "cubic-bezier(0.16, 1, 0.3, 1)";
      const easeInOut = "cubic-bezier(0.65, 0, 0.35, 1)";
      const anims = [];
      const runAnim = (target, keyframes, opts) => {
        try {
          if (target?.animate) {
            anims.push(target.animate(keyframes, { fill: "both", ...opts }));
          }
        } catch { }
      };

      runAnim(
        tileGroup,
        [
          { opacity: 0, transform: "scale(0.86)", transformOrigin: "256px 256px" },
          { opacity: 1, transform: "scale(1)", transformOrigin: "256px 256px" },
        ],
        { duration: 240, easing: easeOutExpo }
      );
      runAnim(
        dotCircle,
        [
          { opacity: 0, transform: "scale(0.1)" },
          { opacity: 1, transform: "scale(1.18)", offset: 0.7 },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: 260, delay: 40, easing: easeOutExpo }
      );
      runAnim(
        lMainPath,
        [
          { strokeDashoffset: L_MAIN_LEN, opacity: 0.2 },
          { strokeDashoffset: 0, opacity: 1 },
        ],
        { duration: 340, delay: 70, easing: easeOutExpo }
      );
      runAnim(
        lInnerPath,
        [
          { strokeDashoffset: L_INNER_LEN, opacity: 0 },
          { strokeDashoffset: 0, opacity: 0.62 },
        ],
        { duration: 280, delay: 140, easing: easeOutExpo }
      );
      runAnim(
        apertureRect,
        [
          { strokeDashoffset: APERTURE_LEN, opacity: 0 },
          { strokeDashoffset: 0, opacity: 1 },
        ],
        { duration: 360, delay: 90, easing: easeOutExpo }
      );
      runAnim(
        wordmark,
        [
          { opacity: 0, transform: "translateY(6px)" },
          { opacity: 0.68, transform: "translateY(0)" },
        ],
        { duration: 220, delay: 250, easing: easeOutExpo }
      );

      // Aperture Portal expansion directly into the live Loom browser window
      runAnim(
        portalRing,
        [
          { opacity: 0, transform: "scale(0.68)" },
          { opacity: 0.72, transform: "scale(1.1)", offset: 0.2 },
          { opacity: 0, transform: "scale(12.5)" },
        ],
        { duration: 460, delay: 500, easing: easeInOut }
      );
      runAnim(
        emblemWrap,
        [
          { transform: "scale(1)", opacity: 1 },
          { transform: "scale(5.4)", opacity: 0 },
        ],
        { duration: 430, delay: 520, easing: easeInOut }
      );
      runAnim(
        splashBg,
        [
          { opacity: 1, transform: "scale(1)" },
          { opacity: 0, transform: "scale(1.06)" },
        ],
        { duration: 400, delay: 560, easing: easeOutExpo }
      );

      const browserDeck = document.getElementById("browser");
      if (browserDeck) {
        runAnim(
          browserDeck,
          [
            { transform: "scale(0.972)", opacity: 0.65 },
            { transform: "scale(1)", opacity: 1 },
          ],
          { duration: 460, delay: 520, easing: easeOutExpo }
        );
      }

      let cleaned = false;
      const cleanup = () => {
        if (cleaned) {
          return;
        }
        cleaned = true;
        if (doneTimer) {
          window.clearTimeout(doneTimer);
          doneTimer = null;
        }
        window.removeEventListener("keydown", onSkipKey, true);
        overlay.removeEventListener("pointerdown", cleanup);
        for (const a of anims) {
          try {
            a.cancel();
          } catch { }
        }
        overlay.remove();
        if (activeSplashCleanup === cleanup) {
          activeSplashCleanup = null;
        }
      };

      const onSkipKey = e => {
        if (e.key === "Escape") {
          cleanup();
        }
      };

      overlay.addEventListener("pointerdown", cleanup, { once: true });
      window.addEventListener("keydown", onSkipKey, true);
      let doneTimer = window.setTimeout(cleanup, 1020);
      activeSplashCleanup = cleanup;
      return true;
    } catch {
      return false;
    }
  }

  /* ------------------------------------------------------------------------
   * 13b. Full-Screen 4-Step Loom Setup & Data Import Studio
   * ------------------------------------------------------------------------ */

  function closeOnboarding(markComplete = true) {
    if (onboardingTimer) {
      window.clearTimeout(onboardingTimer);
      onboardingTimer = null;
    }
    if (onboardingAC) {
      try {
        onboardingAC.abort();
      } catch { }
      onboardingAC = null;
    }
    if (onboardingMigObserver) {
      try {
        Services.obs.removeObserver(onboardingMigObserver, "domwindowclosed");
      } catch { }
      onboardingMigObserver = null;
    }
    if (markComplete) {
      try {
        Services.prefs.setBoolPref("loom.onboarding.completed", true);
      } catch { }
    }
    if (onboardingOverlayEl) {
      onboardingOverlayEl.remove();
      onboardingOverlayEl = null;
    }
  }

  function openOnboarding({ force = false } = {}) {
    if (window.closed || isPopupOrChromelessWindow()) {
      return false;
    }
    if (!force && getPref("loom.onboarding.completed", "bool", false)) {
      return false;
    }
    if (onboardingOverlayEl) {
      closeOnboarding(false);
    }
    onboardingAC = new AbortController();

    let step = 1;
    const importStates = {
      browser: null,
      passwords: null,
      bookmarks: null,
      json: null,
    };
    const TOTAL_STEPS = 4;

    const pickLocalFile = (title, filterLabel, filterPattern) =>
      new Promise(resolve => {
        try {
          const fp = Cc["@mozilla.org/filepicker;1"].createInstance(
            Ci.nsIFilePicker
          );
          fp.init(window.browsingContext, title, Ci.nsIFilePicker.modeOpen);
          fp.appendFilter(filterLabel, filterPattern);
          fp.open(res => {
            if (res === Ci.nsIFilePicker.returnOK && fp.file?.path) {
              resolve(fp.file.path);
            } else {
              resolve(null);
            }
          });
        } catch (err) {
          console.error("[Loom:onboarding.filePicker]", err);
          resolve(null);
        }
      });

    const overlay = el("div", {
      id: "loom-onboarding-overlay",
      role: "dialog",
      "aria-modal": "true",
    });
    const shell = el("div", { id: "loom-onboarding-card" });
    overlay.appendChild(shell);

    const MOOD_CHOICES = [
      { id: "obsidian", label: t("mood.obsidian.name"), bg: "#0c0d10" },
      { id: "slate", label: t("mood.slate.name"), bg: "#0a0f16" },
      { id: "noir", label: t("mood.noir.name"), bg: "#110e0d" },
      { id: "pine", label: t("mood.pine.name"), bg: "#09100d" },
      { id: "graphite", label: t("mood.graphite.name"), bg: "#080809" },
      { id: "midnight", label: t("mood.midnight.name"), bg: "#0a1020" },
      { id: "aurora", label: t("mood.aurora.name"), bg: "#130f1e" },
      { id: "alabaster", label: t("mood.alabaster.name"), bg: "#e6e9ef" },
      { id: "sage", label: t("mood.sage.name"), bg: "#dae6df" },
      { id: "contrast-dark", label: t("mood.contrast-dark.name"), bg: "#000000" },
      { id: "contrast-light", label: t("mood.contrast-light.name"), bg: "#e5e9f0" },
    ];
    const ACCENT_CHOICES = [
      { id: "mono", hex: "#e5e7ec" },
      { id: "slate", hex: "#a6bdd8" },
      { id: "pine", hex: "#95c5aa" },
      { id: "sand", hex: "#d3bfa7" },
      { id: "indigo", hex: "#adb5e2" },
      { id: "amber", hex: "#d9b485" },
      { id: "rose", hex: "#e6a8b8" },
      { id: "mint", hex: "#4fd1a5" },
      { id: "cobalt", hex: "#7ca8ff" },
      { id: "coral", hex: "#f09a82" },
    ];

    const makeSectionBlock = (labelText, contentEl) =>
      el(
        "div",
        { className: "loom-ob-section" },
        el("div", { className: "loom-ob-section-label" }, labelText),
        contentEl
      );

    const renderStep = () => {
      shell.textContent = "";

      // Full-screen top bar: Aperture Loom brand + 4-step progress pills + Skip
      const brandLogo = el("img", {
        className: "loom-ob-brand-logo",
        src: "chrome://branding/content/about-logo.svg",
        alt: "Loom",
        width: "26",
        height: "26",
      });
      const brandGroup = el(
        "div",
        { className: "loom-ob-brand" },
        brandLogo,
        el("span", { className: "loom-ob-brand-name" }, "Loom"),
        el("span", { className: "loom-ob-brand-tag" }, "Edap Digital")
      );

      const progressBar = el("div", { className: "loom-ob-progress" });
      for (let i = 1; i <= TOTAL_STEPS; i++) {
        const dot = el("button", {
          type: "button",
          className: `loom-ob-step-bar${i === step ? " is-active" : i < step ? " is-done" : ""}`,
          "aria-label": t("onboarding.step", { n: i }),
        });
        dot.addEventListener("click", () => {
          step = i;
          renderStep();
        });
        progressBar.appendChild(dot);
      }

      const skipBtn = el(
        "button",
        { type: "button", className: "loom-ob-skip" },
        t("onboarding.skip")
      );
      skipBtn.addEventListener("click", () => closeOnboarding(true));

      const topBar = el(
        "header",
        { className: "loom-ob-topbar" },
        brandGroup,
        progressBar,
        skipBtn
      );

      const stepBadge = el(
        "span",
        { className: "loom-ob-step-pill" },
        t("onboarding.step", { n: step })
      );

      const titleKey = `onboarding.s${step}Title`;
      const descKey = `onboarding.s${step}Desc`;
      const heroBlock = el(
        "div",
        { className: "loom-ob-hero" },
        stepBadge,
        el("h1", { className: "loom-ob-title" }, t(titleKey)),
        el("p", { className: "loom-ob-desc" }, t(descKey))
      );

      const body = el("div", { className: "loom-ob-body" });

      if (step === 1) {
        // Language pills
        const curLoc = getActiveLocale();
        const langRow = el("div", { className: "loom-ob-row" });
        for (const loc of LOOM_LOCALES) {
          const installed = isLocaleInstalled(loc.code);
          const b = el(
            "button",
            {
              type: "button",
              className: `loom-ob-chip${curLoc === loc.code ? " is-active" : ""}`,
              disabled: installed ? null : "",
            },
            loc.nativeName
          );
          b.addEventListener("click", () => {
            if (installed && loc.code !== getActiveLocale()) {
              setBrowserLocale(loc.code);
              window.setTimeout(renderStep, 80);
            }
          });
          langRow.appendChild(b);
        }

        // Mood pills
        const curMood = normalizeMoodId(getPref("loom.ui.mood", "string", "obsidian"));
        const moodRow = el("div", { className: "loom-ob-row" });
        for (const m of MOOD_CHOICES) {
          const b = el(
            "button",
            {
              type: "button",
              className: `loom-ob-chip${curMood === m.id ? " is-active" : ""}`,
            },
            el("span", {
              className: "loom-ob-dot",
              style: `background-color: ${m.bg}`,
            }),
            m.label
          );
          b.addEventListener("click", () => {
            try {
              const normMood = normalizeMoodId(m.id);
              Services.prefs.setBoolPref("loom.ui.websiteThemeAutoSync", true);
              Services.prefs.setStringPref("loom.ui.mood", normMood);
              Services.prefs.setIntPref(
                "layout.css.prefers-color-scheme.content-override",
                isLightMoodId(normMood) ? 1 : 0
              );
            } catch { }
            renderStep();
          });
          moodRow.appendChild(b);
        }

        // Accent dots
        const curAccent = normalizeAccentId(getPref("loom.ui.accent", "string", "mono"));
        const accRow = el("div", { className: "loom-ob-row" });
        for (const a of ACCENT_CHOICES) {
          const b = el("button", {
            type: "button",
            className: `loom-ob-swatch${curAccent === a.id ? " is-active" : ""}`,
            style: `background-color: ${a.hex}`,
            "aria-label": a.id,
          });
          b.addEventListener("click", () => {
            try {
              Services.prefs.setStringPref(
                "loom.ui.accent",
                normalizeAccentId(a.id)
              );
            } catch { }
            renderStep();
          });
          accRow.appendChild(b);
        }

        body.append(
          makeSectionBlock(t("onboarding.s1Lang"), langRow),
          makeSectionBlock(t("onboarding.s1Mood"), moodRow),
          makeSectionBlock(t("onboarding.s1Accent"), accRow)
        );
      } else if (step === 2) {
        // Step 2: Rock-solid in-place data importers (NEVER kicks user out of onboarding!)
        const setCardState = (key, kind, text) => {
          importStates[key] = text ? { kind, text } : null;
          if (!window.closed && onboardingOverlayEl === overlay && step === 2) {
            renderStep();
          }
        };

        const openBrowserImporter = () => {
          safeRun("onboarding.browserImport", () => {
            const mig =
              window.MigrationUtils ||
              ChromeUtils.importESModule(
                "moz-src:///browser/components/migration/MigrationUtils.sys.mjs"
              ).MigrationUtils;
            const entrypoint =
              mig?.MIGRATION_ENTRYPOINTS?.FIRSTRUN || "firstrun";
            const existingMig = Services.ww.getWindowByName(
              "loom-migration-wizard",
              null
            );
            if (existingMig && !existingMig.closed) {
              try {
                existingMig.focus();
              } catch { }
              setCardState("browser", "info", t("onboarding.importBrowserOpened"));
              return;
            }
            // Open as a true standalone top-level dialog window so it floats cleanly ON TOP
            // of the full-screen onboarding studio without switching tabs to about:preferences!
            const migWin = Services.ww.openWindow(
              window,
              "chrome://browser/content/migration/migration-dialog-window.html",
              "loom-migration-wizard",
              "dialog,centerscreen,resizable=no",
              {
                options: {
                  entrypoint,
                },
              }
            );
            if (!migWin) {
              setCardState("browser", "error", t("onboarding.importBrowserError"));
              return;
            }
            setCardState("browser", "info", t("onboarding.importBrowserOpened"));
            try {
              migWin.focus();
            } catch { }
            // Track true outer-window close via domwindowclosed (survives initial about:blank swap)
            if (onboardingMigObserver) {
              try {
                Services.obs.removeObserver(onboardingMigObserver, "domwindowclosed");
              } catch { }
              onboardingMigObserver = null;
            }
            const onMigClosed = subject => {
              if (subject !== migWin) {
                return;
              }
              try {
                Services.obs.removeObserver(onMigClosed, "domwindowclosed");
              } catch { }
              if (onboardingMigObserver === onMigClosed) {
                onboardingMigObserver = null;
              }
              if (!window.closed) {
                setCardState("browser", "ok", t("onboarding.importBrowserDone"));
                try {
                  window.focus();
                } catch { }
              }
            };
            onboardingMigObserver = onMigClosed;
            Services.obs.addObserver(onMigClosed, "domwindowclosed");
          });
        };

        const importPasswordsCsv = async () => {
          const filePath = await pickLocalFile(
            t("onboarding.importPasswordsTitle"),
            "CSV (*.csv; *.tsv)",
            "*.csv; *.tsv"
          );
          if (!filePath || window.closed) {
            return;
          }
          setCardState("passwords", "info", t("onboarding.importing"));
          try {
            const { LoginCSVImport } = ChromeUtils.importESModule(
              "resource://gre/modules/LoginCSVImport.sys.mjs"
            );
            const report = await LoginCSVImport.importFromCSV(filePath);
            let added = 0;
            let updated = 0;
            let skipped = 0;
            if (Array.isArray(report)) {
              for (const row of report) {
                if (row?.result === "added") {
                  added++;
                } else if (row?.result === "modified") {
                  updated++;
                } else {
                  skipped++;
                }
              }
            }
            if (added > 0 || updated > 0) {
              setCardState(
                "passwords",
                "ok",
                t("onboarding.importPasswordsDone", { added, updated })
              );
            } else {
              setCardState(
                "passwords",
                "info",
                t("onboarding.importPasswordsNone", { skipped })
              );
            }
          } catch (err) {
            console.error("[Loom:onboarding.importCsv]", err);
            setCardState(
              "passwords",
              "error",
              t("onboarding.importPasswordsInvalid")
            );
          }
        };

        const importBookmarksHtml = async () => {
          const filePath = await pickLocalFile(
            t("onboarding.importBookmarksTitle"),
            "HTML (*.html; *.htm)",
            "*.html; *.htm"
          );
          if (!filePath || window.closed) {
            return;
          }
          setCardState("bookmarks", "info", t("onboarding.importing"));
          try {
            const { BookmarkHTMLUtils } = ChromeUtils.importESModule(
              "resource://gre/modules/BookmarkHTMLUtils.sys.mjs"
            );
            await BookmarkHTMLUtils.importFromFile(filePath);
            setCardState("bookmarks", "ok", t("onboarding.importBookmarksDone"));
          } catch (err) {
            console.error("[Loom:onboarding.importBookmarks]", err);
            setCardState(
              "bookmarks",
              "error",
              t("onboarding.importBookmarksError")
            );
          }
        };

        const importLoomJson = async () => {
          const filePath = await pickLocalFile(
            t("onboarding.importJsonTitle"),
            "JSON (*.json)",
            "*.json"
          );
          if (!filePath || window.closed) {
            return;
          }
          setCardState("json", "info", t("onboarding.importing"));
          try {
            const text = await IOUtils.readUTF8(filePath);
            const parsed = JSON.parse(text);
            if (
              !parsed ||
              parsed.app !== "Loom Browser" ||
              !parsed.prefs ||
              typeof parsed.prefs !== "object" ||
              Array.isArray(parsed.prefs)
            ) {
              setCardState("json", "error", t("system.importInvalid"));
              return;
            }
            let applied = 0;
            for (const [k, v] of Object.entries(parsed.prefs)) {
              if (
                !k.startsWith("loom.") ||
                k.startsWith("loom.studio.") ||
                k.startsWith("loom.onboarding.")
              ) {
                continue;
              }
              if (typeof v === "boolean") {
                Services.prefs.setBoolPref(k, v);
                applied++;
              } else if (typeof v === "number" && Number.isInteger(v)) {
                Services.prefs.setIntPref(k, v);
                applied++;
              } else if (typeof v === "string") {
                Services.prefs.setStringPref(k, v);
                applied++;
              }
            }
            applyAllPrefs();
            setCardState("json", "ok", t("system.importDone", { count: applied }));
          } catch (err) {
            console.error("[Loom:onboarding.importJson]", err);
            setCardState("json", "error", t("system.importInvalid"));
          }
        };

        const makeImportCard = (key, iconName, titleTxt, descTxt, btnTxt, onClick) => {
          const st = importStates[key];
          const btn = el(
            "button",
            { type: "button", className: "loom-ob-btn" },
            btnTxt
          );
          btn.addEventListener("click", () => {
            Promise.resolve()
              .then(() => onClick())
              .catch(err => console.error(`[Loom:onboarding.${key}]`, err));
          });
          const badge = st
            ? el(
              "div",
              { className: `loom-ob-card-badge is-${st.kind}` },
              st.kind === "ok" ? `✓ ${st.text}` : st.text
            )
            : null;
          return el(
            "div",
            { className: `loom-ob-import-card${st?.kind === "ok" ? " is-done" : ""}` },
            el(
              "div",
              { className: "loom-ob-import-left" },
              el("div", { className: "loom-ob-import-icon" }, svgIcon(iconName, 16)),
              el(
                "div",
                { className: "loom-ob-import-copy" },
                el("div", { className: "loom-ob-import-title" }, titleTxt),
                el("div", { className: "loom-ob-import-desc" }, descTxt),
                badge
              )
            ),
            btn
          );
        };

        const importStack = el(
          "div",
          { className: "loom-ob-import-stack" },
          makeImportCard(
            "browser",
            "globe",
            t("onboarding.importBrowserTitle"),
            t("onboarding.importBrowserDesc"),
            t("onboarding.importBrowserBtn"),
            openBrowserImporter
          ),
          makeImportCard(
            "passwords",
            "shield",
            t("onboarding.importPasswordsTitle"),
            t("onboarding.importPasswordsDesc"),
            t("onboarding.importPasswordsBtn"),
            importPasswordsCsv
          ),
          makeImportCard(
            "bookmarks",
            "star",
            t("onboarding.importBookmarksTitle"),
            t("onboarding.importBookmarksDesc"),
            t("onboarding.importBookmarksBtn"),
            importBookmarksHtml
          ),
          makeImportCard(
            "json",
            "sliders",
            t("onboarding.importJsonTitle"),
            t("onboarding.importJsonDesc"),
            t("onboarding.importJsonBtn"),
            importLoomJson
          )
        );

        body.appendChild(importStack);
      } else if (step === 3) {
        const curSearch = getPref("loom.newtab.searchStyle", "string", "rounded");
        const searchRow = el("div", { className: "loom-ob-row" });
        for (const s of [
          { id: "rounded", label: t("newtab.searchStyle.rounded") },
          { id: "pill", label: t("newtab.searchStyle.pill") },
          { id: "minimal", label: t("newtab.searchStyle.minimal") },
        ]) {
          const b = el(
            "button",
            {
              type: "button",
              className: `loom-ob-chip${curSearch === s.id ? " is-active" : ""}`,
            },
            s.label
          );
          b.addEventListener("click", () => {
            try {
              Services.prefs.setStringPref("loom.newtab.searchStyle", s.id);
            } catch { }
            renderStep();
          });
          searchRow.appendChild(b);
        }

        const curClock = getPref("loom.newtab.clockStyle", "string", "minimal");
        const clockRow = el("div", { className: "loom-ob-row" });
        for (const c of [
          { id: "minimal", label: t("newtab.clockStyle.minimal") },
          { id: "editorial", label: t("newtab.clockStyle.editorial") },
          { id: "mono", label: t("newtab.clockStyle.mono") },
          { id: "split", label: t("newtab.clockStyle.split") },
        ]) {
          const b = el(
            "button",
            {
              type: "button",
              className: `loom-ob-chip${curClock === c.id ? " is-active" : ""}`,
            },
            c.label
          );
          b.addEventListener("click", () => {
            try {
              Services.prefs.setStringPref("loom.newtab.clockStyle", c.id);
            } catch { }
            renderStep();
          });
          clockRow.appendChild(b);
        }

        const animOn = getPref("loom.ui.startupAnimation.enabled", "bool", true);
        const animBtn = el(
          "button",
          {
            type: "button",
            className: `loom-ob-chip${animOn ? " is-active" : ""}`,
          },
          `${t("onboarding.animLabel")}: ${animOn ? "ON" : "OFF"}`
        );
        animBtn.addEventListener("click", () => {
          try {
            Services.prefs.setBoolPref("loom.ui.startupAnimation.enabled", !animOn);
          } catch { }
          renderStep();
        });

        body.append(
          makeSectionBlock(t("onboarding.s3Search"), searchRow),
          makeSectionBlock(t("onboarding.s3Clock"), clockRow),
          el("div", { className: "loom-ob-row" }, animBtn)
        );
      } else {
        const makeFeatureCard = (iconName, titleTxt, descTxt) =>
          el(
            "div",
            { className: "loom-ob-feature-card" },
            el("div", { className: "loom-ob-import-icon" }, svgIcon(iconName, 16)),
            el("div", { className: "loom-ob-import-title" }, titleTxt),
            el("div", { className: "loom-ob-import-desc" }, descTxt)
          );

        const grid = el(
          "div",
          { className: "loom-ob-feature-grid" },
          makeFeatureCard(
            "layers",
            t("onboarding.s4SpacesTitle"),
            t("onboarding.s4Spaces")
          ),
          makeFeatureCard(
            "sleep",
            t("onboarding.s4RamTitle"),
            t("onboarding.s4Ram")
          ),
          makeFeatureCard(
            "command",
            t("onboarding.s4ShortcutsTitle"),
            t("onboarding.s4Shortcuts")
          )
        );
        body.appendChild(grid);
      }

      const backBtn =
        step > 1
          ? el("button", { type: "button", className: "loom-ob-btn" }, t("onboarding.back"))
          : el("span");
      if (step > 1) {
        backBtn.addEventListener("click", () => {
          step--;
          renderStep();
        });
      }

      const primaryBtn = el(
        "button",
        { type: "button", className: "loom-ob-btn loom-ob-btn-primary" },
        step < TOTAL_STEPS ? t("onboarding.next") : t("onboarding.finish")
      );
      primaryBtn.addEventListener("click", () => {
        if (step < TOTAL_STEPS) {
          step++;
          renderStep();
        } else {
          closeOnboarding(true);
        }
      });

      const stage = el(
        "main",
        { className: "loom-ob-stage" },
        heroBlock,
        body,
        el("footer", { className: "loom-ob-foot" }, backBtn, primaryBtn)
      );
      shell.append(topBar, stage);
    };

    renderStep();
    document.body.appendChild(overlay);
    onboardingOverlayEl = overlay;
    return true;
  }

  /* ------------------------------------------------------------------------
   * 11. Bespoke Loom App Menu (#loom-app-menu) & Toolbar Button Rewiring
   * ------------------------------------------------------------------------ */

  let appMenuBackdrop = null;
  let appMenuEl = null;
  let appMenuEscHandler = null;
  let appMenuBlurHandler = null;
  let appMenuOutsideHandler = null;

  function syncLoomToolbarTooltips() {
    const allTabsBtn = document.getElementById("alltabs-button");
    if (allTabsBtn) {
      const tip = `${t("toolbar.searchTabsTooltip")} (${formatShortcut("Ctrl+K")})`;
      allTabsBtn.setAttribute("tooltiptext", tip);
      allTabsBtn.setAttribute("aria-label", tip);
    }
    const menuBtn = document.getElementById("PanelUI-menu-button");
    if (menuBtn) {
      const mTip = t("toolbar.loomMenuTooltip");
      menuBtn.setAttribute("tooltiptext", mTip);
      menuBtn.setAttribute("aria-label", mTip);
    }
    const extBtn = document.getElementById("unified-extensions-button");
    if (extBtn) {
      const eTip = t("toolbar.extensionsTooltip");
      extBtn.setAttribute("tooltiptext", eTip);
      extBtn.setAttribute("aria-label", eTip);
    }
  }

  function closeAppMenu() {
    if (appMenuEscHandler) {
      window.removeEventListener("keydown", appMenuEscHandler, true);
      appMenuEscHandler = null;
    }
    if (appMenuBlurHandler) {
      window.removeEventListener("blur", appMenuBlurHandler);
      appMenuBlurHandler = null;
    }
    if (appMenuOutsideHandler) {
      window.removeEventListener("mousedown", appMenuOutsideHandler, true);
      appMenuOutsideHandler = null;
    }
    if (appMenuBackdrop) {
      appMenuBackdrop.remove();
      appMenuBackdrop = null;
    }
    appMenuEl = null;
    const menuBtn = document.getElementById("PanelUI-menu-button");
    if (menuBtn) {
      menuBtn.removeAttribute("open");
    }
  }

  function runMenuAction(fn) {
    closeAppMenu();
    window.setTimeout(() => {
      safeRun("loomAppMenu.action", fn);
    }, 0);
  }

  function isBookmarksBarVisible() {
    try {
      const bar = document.getElementById("PersonalToolbar");
      return Boolean(bar && !bar.collapsed);
    } catch {
      return false;
    }
  }

  function toggleBookmarksBar() {
    try {
      const visible = isBookmarksBarVisible();
      if (typeof window.setToolbarVisibility === "function") {
        const bar = document.getElementById("PersonalToolbar");
        window.setToolbarVisibility(bar, visible ? "never" : "always");
      } else {
        Services.prefs.setStringPref(
          "browser.toolbars.bookmarks.visibility",
          visible ? "never" : "always"
        );
      }
    } catch (e) {
      console.error("[Loom:toggleBookmarksBar]", e);
    }
  }

  function openAppMenu(anchorEl) {
    if (appMenuBackdrop) {
      closeAppMenu();
      return;
    }
    closeCommandBar();
    closeExtensionsMenu();
    closeSnapPickerOrRegionHook?.();

    const anchor = anchorEl || document.getElementById("PanelUI-menu-button");
    if (anchor) {
      anchor.setAttribute("open", "true");
    }

    const ramBadge = el("span", { className: "loom-am-ram-badge" }, "—");
    const ramCleanBtn = el(
      "button",
      {
        type: "button",
        className: "loom-am-ram-btn",
        onClick: async e => {
          e.stopPropagation();
          ramCleanBtn.disabled = true;
          ramCleanBtn.textContent = t("appMenu.ramCleaning");
          try {
            await sleepBackgroundTabsNow();
          } catch { }
          window.setTimeout(async () => {
            if (!ramBadge.isConnected) {
              return;
            }
            try {
              const info = await ChromeUtils.requestProcInfo();
              let bytes = info?.memory || 0;
              for (const c of info?.children || []) {
                bytes += c?.memory || 0;
              }
              ramBadge.textContent = `${Math.round(bytes / 1048576)} MB`;
            } catch { }
            if (ramCleanBtn.isConnected) {
              ramCleanBtn.textContent = t("appMenu.ramCleanBtn");
              ramCleanBtn.disabled = false;
            }
          }, 450);
        },
      },
      t("appMenu.ramCleanBtn")
    );

    const header = el(
      "div",
      { className: "loom-am-header" },
      el(
        "div",
        { className: "loom-am-brand" },
        el("img", {
          className: "loom-am-logo",
          src: "chrome://branding/content/about-logo.svg",
          alt: "",
          width: "20",
          height: "20",
        }),
        el(
          "div",
          { className: "loom-am-brand-copy" },
          el("span", { className: "loom-am-brand-name" }, "Loom Browser"),
          ramBadge
        )
      ),
      ramCleanBtn
    );

    const makeTile = (iconName, label, shortcut, onClick) =>
      el(
        "button",
        {
          type: "button",
          className: "loom-am-tile",
          title: shortcut ? `${label} (${formatShortcut(shortcut)})` : label,
          onClick: () => runMenuAction(onClick),
        },
        svgIcon(iconName, 14),
        el("span", { className: "loom-am-tile-label" }, label)
      );

    const makeIconAction = (iconName, label, shortcut, onClick) =>
      el(
        "button",
        {
          type: "button",
          className: "loom-am-icon-btn",
          title: shortcut ? `${label} (${formatShortcut(shortcut)})` : label,
          "aria-label": label,
          onClick: () => runMenuAction(onClick),
        },
        svgIcon(iconName, 14),
        el("span", { className: "loom-am-icon-lbl" }, label)
      );

    const makeRow = (iconName, label, shortcut, onClick, opts = {}) =>
      el(
        "button",
        {
          type: "button",
          className: `loom-am-row${opts.danger ? " is-danger" : ""}${opts.active ? " is-active" : ""}`,
          onClick: () => runMenuAction(onClick),
        },
        el(
          "span",
          { className: "loom-am-row-left" },
          svgIcon(iconName, 14),
          el("span", { className: "loom-am-row-label" }, label)
        ),
        opts.badge
          ? el("span", { className: "loom-am-pill" }, opts.badge)
          : shortcut
            ? el("span", { className: "loom-am-kbd" }, formatShortcut(shortcut))
            : null
      );

    const quickGrid = el(
      "div",
      { className: "loom-am-grid" },
      makeTile("plus", t("appMenu.newTab"), "Ctrl+T", () => {
        if (window.BrowserCommands?.openTab) {
          window.BrowserCommands.openTab();
        } else {
          document.getElementById("cmd_newNavigatorTab")?.doCommand();
        }
      }),
      makeTile("window", t("appMenu.newWindow"), "Ctrl+N", () => {
        window.OpenBrowserWindow?.();
      }),
      makeTile("shield", t("appMenu.privateWindow"), "Ctrl+Shift+P", () => {
        window.OpenBrowserWindow?.({ private: true });
      }),
      makeTile("split", t("appMenu.splitView"), getActiveShortcutSpec("splitView"), () => {
        toggleSplitView();
      })
    );

    const getZoomText = () => {
      try {
        return `${Math.round((window.ZoomManager?.zoom || 1) * 100)}%`;
      } catch {
        return "100%";
      }
    };
    const zoomResetBtn = el(
      "button",
      {
        type: "button",
        className: "loom-am-zoom-val",
        onClick: e => {
          e.stopPropagation();
          try {
            window.FullZoom?.reset?.();
          } catch { }
          zoomResetBtn.textContent = getZoomText();
        },
      },
      getZoomText()
    );
    const zoomRow = el(
      "div",
      { className: "loom-am-zoom-bar" },
      el("span", { className: "loom-am-zoom-title" }, t("appMenu.zoom")),
      el(
        "div",
        { className: "loom-am-zoom-controls" },
        el(
          "button",
          {
            type: "button",
            className: "loom-am-zoom-btn",
            "aria-label": "-",
            onClick: e => {
              e.stopPropagation();
              try {
                window.FullZoom?.reduce?.();
              } catch { }
              zoomResetBtn.textContent = getZoomText();
            },
          },
          "−"
        ),
        zoomResetBtn,
        el(
          "button",
          {
            type: "button",
            className: "loom-am-zoom-btn",
            "aria-label": "+",
            onClick: e => {
              e.stopPropagation();
              try {
                window.FullZoom?.enlarge?.();
              } catch { }
              zoomResetBtn.textContent = getZoomText();
            },
          },
          "+"
        ),
        el(
          "button",
          {
            type: "button",
            className: "loom-am-zoom-btn",
            title: `${t("appMenu.fullscreen")} (F11)`,
            "aria-label": t("appMenu.fullscreen"),
            onClick: () =>
              runMenuAction(() => {
                if (window.BrowserCommands?.fullScreen) {
                  window.BrowserCommands.fullScreen();
                } else {
                  document.getElementById("View:FullScreen")?.doCommand();
                }
              }),
          },
          svgIcon("fullscreen", 13)
        )
      )
    );

    const pageToolsStrip = el(
      "div",
      { className: "loom-am-icon-strip" },
      makeIconAction("search", t("appMenu.find"), "Ctrl+F", () => {
        if (typeof window.gLazyFindCommand === "function") {
          window.gLazyFindCommand("onFindCommand");
        } else {
          document.getElementById("cmd_find")?.doCommand();
        }
      }),
      makeIconAction("print", t("appMenu.print"), "Ctrl+P", () => {
        document.getElementById("cmd_print")?.doCommand();
      }),
      makeIconAction("save", t("appMenu.savePage"), "Ctrl+S", () => {
        document.getElementById("Browser:SavePage")?.doCommand();
      }),
      makeIconAction("code", "DevTools", "F12", () => {
        document.getElementById("key_toggleToolboxF12")?.doCommand();
      })
    );

    const bookmarksBarOn = isBookmarksBarVisible();

    const menuCard = el(
      "div",
      {
        id: "loom-app-menu",
        className: "loom-app-menu",
        role: "menu",
        "aria-label": t("toolbar.loomMenuTooltip"),
        onClick: e => e.stopPropagation(),
        onMousedown: e => e.stopPropagation(),
      },
      header,
      quickGrid,
      el("div", { className: "loom-am-sep" }),
      makeRow("history", t("appMenu.history"), "Ctrl+H", () => {
        if (window.PlacesCommandHook?.showPlacesOrganizer) {
          window.PlacesCommandHook.showPlacesOrganizer("History");
        } else {
          window.SidebarController?.toggle?.("viewHistorySidebar");
        }
      }),
      makeRow("star", t("appMenu.bookmarks"), "Ctrl+Shift+O", () => {
        if (window.PlacesCommandHook?.showPlacesOrganizer) {
          window.PlacesCommandHook.showPlacesOrganizer("AllBookmarks");
        } else {
          window.SidebarController?.toggle?.("viewBookmarksSidebar");
        }
      }),
      makeRow("download", t("appMenu.downloads"), "Ctrl+J", () => {
        window.openTrustedLinkIn?.("about:downloads", "tab");
      }),
      makeRow("key", t("appMenu.passwords"), "", () => {
        window.openTrustedLinkIn?.("about:logins", "tab");
      }),
      makeRow("puzzle", t("appMenu.addons"), "Ctrl+Shift+A", () => {
        window.openTrustedLinkIn?.("about:addons", "tab");
      }),
      el("div", { className: "loom-am-sep" }),
      zoomRow,
      pageToolsStrip,
      el("div", { className: "loom-am-sep" }),
      makeRow(
        "folder",
        t("appMenu.bookmarksBar"),
        "Ctrl+Shift+B",
        () => toggleBookmarksBar(),
        { active: bookmarksBarOn, badge: bookmarksBarOn ? "ON" : "" }
      ),
      makeRow("camera", t("snap.menuItem"), getActiveShortcutSpec("snap"), () => {
        window.LoomBrowser?.openSnapPicker?.();
      }),
      makeRow("focus", t("appMenu.focusMode"), getActiveShortcutSpec("focusMode"), () => {
        toggleFocusMode();
      }),
      makeRow("cloud", t("studio.tab.sync"), "", () => {
        openStudioTab("sync");
      }),
      makeRow("settings", t("appMenu.settings"), "", () => {
        openStudioTab("appearance");
      }),
      makeRow(
        "power",
        t("appMenu.quit"),
        "Ctrl+Shift+Q",
        () => {
          window.goQuitApplication?.();
        },
        { danger: true }
      )
    );

    const backdrop = el(
      "div",
      {
        id: "loom-app-menu-backdrop",
        className: "loom-app-menu-backdrop",
        onMousedown: () => closeAppMenu(),
        onClick: () => closeAppMenu(),
      },
      menuCard
    );

    // Position neatly right below #PanelUI-menu-button
    if (anchor) {
      const rect = anchor.getBoundingClientRect();
      const rightOffset = Math.max(8, Math.round(window.innerWidth - rect.right));
      const topOffset = Math.max(36, Math.round(rect.bottom + 6));
      menuCard.style.top = `${topOffset}px`;
      menuCard.style.right = `${rightOffset}px`;
    }

    document.documentElement.appendChild(backdrop);
    appMenuBackdrop = backdrop;
    appMenuEl = menuCard;

    appMenuEscHandler = e => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeAppMenu();
      }
    };
    appMenuBlurHandler = () => closeAppMenu();
    appMenuOutsideHandler = e => {
      if (!menuCard.contains(e.target) && (!anchor || !anchor.contains(e.target))) {
        closeAppMenu();
      }
    };
    window.addEventListener("keydown", appMenuEscHandler, true);
    window.addEventListener("blur", appMenuBlurHandler);
    window.addEventListener("mousedown", appMenuOutsideHandler, true);

    // Populate live RAM asynchronously
    ChromeUtils.requestProcInfo()
      .then(info => {
        if (!ramBadge.isConnected) {
          return;
        }
        let bytes = info?.memory || 0;
        for (const c of info?.children || []) {
          bytes += c?.memory || 0;
        }
        ramBadge.textContent = `${Math.round(bytes / 1048576)} MB`;
      })
      .catch(() => { });
  }

  function toggleAppMenu(anchorEl) {
    if (appMenuBackdrop) {
      closeAppMenu();
    } else {
      openAppMenu(anchorEl);
    }
  }

  /* ------------------------------------------------------------------------
   * 12. Bespoke Loom Extensions Menu (#loom-extensions-menu)
   * ------------------------------------------------------------------------ */

  let extMenuBackdrop = null;
  let extMenuEscHandler = null;
  let extMenuBlurHandler = null;
  let extMenuOutsideHandler = null;
  let cachedAddonManager = null;

  function getAddonManager() {
    if (!cachedAddonManager) {
      try {
        ({ AddonManager: cachedAddonManager } = ChromeUtils.importESModule(
          "resource://gre/modules/AddonManager.sys.mjs"
        ));
      } catch { }
    }
    return cachedAddonManager;
  }

  function closeExtensionsMenu() {
    if (extMenuEscHandler) {
      window.removeEventListener("keydown", extMenuEscHandler, true);
      extMenuEscHandler = null;
    }
    if (extMenuBlurHandler) {
      window.removeEventListener("blur", extMenuBlurHandler);
      extMenuBlurHandler = null;
    }
    if (extMenuOutsideHandler) {
      window.removeEventListener("mousedown", extMenuOutsideHandler, true);
      extMenuOutsideHandler = null;
    }
    if (extMenuBackdrop) {
      extMenuBackdrop.remove();
      extMenuBackdrop = null;
    }
    const extBtn = document.getElementById("unified-extensions-button");
    if (extBtn) {
      extBtn.removeAttribute("open");
    }
  }

  async function openExtensionsMenu(anchorEl) {
    if (extMenuBackdrop) {
      closeExtensionsMenu();
      return;
    }
    closeCommandBar();
    closeAppMenu();
    closeSnapPickerOrRegionHook?.();

    const anchor = anchorEl || document.getElementById("unified-extensions-button");
    if (anchor) {
      anchor.setAttribute("open", "true");
    }

    const countBadge = el("span", { className: "loom-am-ram-badge" }, "");
    const listWrap = el("div", { className: "loom-ext-list" });

    const header = el(
      "div",
      { className: "loom-am-header" },
      el(
        "div",
        { className: "loom-am-brand" },
        svgIcon("puzzle", 18),
        el(
          "div",
          { className: "loom-am-brand-copy" },
          el("span", { className: "loom-am-brand-name" }, t("extMenu.title")),
          countBadge
        )
      ),
      el(
        "button",
        {
          type: "button",
          className: "loom-am-ram-btn",
          onClick: () => {
            closeExtensionsMenu();
            window.openTrustedLinkIn?.("about:addons", "tab");
          },
        },
        t("extMenu.manageBtn")
      )
    );

    const footer = el(
      "div",
      { className: "loom-ext-footer" },
      el(
        "button",
        {
          type: "button",
          className: "loom-am-row",
          onClick: () => {
            closeExtensionsMenu();
            window.openTrustedLinkIn?.("about:addons", "tab");
          },
        },
        el(
          "span",
          { className: "loom-am-row-left" },
          svgIcon("puzzle", 14),
          el("span", { className: "loom-am-row-label" }, t("extMenu.manageBtn"))
        ),
        el("span", { className: "loom-am-kbd" }, formatShortcut("Ctrl+Shift+A"))
      ),
      el(
        "button",
        {
          type: "button",
          className: "loom-am-row",
          onClick: () => {
            closeExtensionsMenu();
            openStudioTab("appearance");
          },
        },
        el(
          "span",
          { className: "loom-am-row-left" },
          svgIcon("settings", 14),
          el("span", { className: "loom-am-row-label" }, t("appMenu.settings"))
        )
      )
    );

    const menuCard = el(
      "div",
      {
        id: "loom-extensions-menu",
        className: "loom-app-menu loom-extensions-menu",
        role: "menu",
        "aria-label": t("extMenu.title"),
        onClick: e => e.stopPropagation(),
        onMousedown: e => e.stopPropagation(),
      },
      header,
      listWrap,
      el("div", { className: "loom-am-sep" }),
      footer
    );

    const backdrop = el(
      "div",
      {
        id: "loom-extensions-menu-backdrop",
        className: "loom-app-menu-backdrop",
        onMousedown: () => closeExtensionsMenu(),
        onClick: () => closeExtensionsMenu(),
      },
      menuCard
    );

    if (anchor) {
      const rect = anchor.getBoundingClientRect();
      const rightOffset = Math.max(8, Math.round(window.innerWidth - rect.right));
      const topOffset = Math.max(36, Math.round(rect.bottom + 6));
      menuCard.style.top = `${topOffset}px`;
      menuCard.style.right = `${rightOffset}px`;
    }

    document.documentElement.appendChild(backdrop);
    extMenuBackdrop = backdrop;

    extMenuEscHandler = e => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeExtensionsMenu();
      }
    };
    extMenuBlurHandler = () => closeExtensionsMenu();
    extMenuOutsideHandler = e => {
      if (!menuCard.contains(e.target) && (!anchor || !anchor.contains(e.target))) {
        closeExtensionsMenu();
      }
    };
    window.addEventListener("keydown", extMenuEscHandler, true);
    window.addEventListener("blur", extMenuBlurHandler);
    window.addEventListener("mousedown", extMenuOutsideHandler, true);

    const renderAddons = async () => {
      if (!listWrap.isConnected) {
        return;
      }
      const AM = getAddonManager();
      let addons = [];
      try {
        const all = AM ? await AM.getAddonsByTypes(["extension"]) : [];
        addons = (all || []).filter(
          a => a && !a.isSystem && !a.hidden && !a.isBuiltin
        );
      } catch { }

      if (!listWrap.isConnected) {
        return;
      }
      listWrap.replaceChildren();
      const activeCount = addons.filter(a => a.isActive).length;
      countBadge.textContent = t("extMenu.count", { count: activeCount });

      if (addons.length === 0) {
        listWrap.appendChild(
          el(
            "div",
            { className: "loom-ext-empty" },
            svgIcon("puzzle", 22),
            el("div", { className: "loom-ext-empty-title" }, t("extMenu.emptyTitle")),
            el("div", { className: "loom-ext-empty-desc" }, t("extMenu.emptyDesc"))
          )
        );
        return;
      }

      addons.sort((a, b) => Number(b.isActive) - Number(a.isActive) || String(a.name || "").localeCompare(String(b.name || "")));

      for (const addon of addons) {
        const iconNode = addon.iconURL
          ? el("img", {
            className: "loom-ext-icon",
            src: addon.iconURL,
            alt: "",
            width: "18",
            height: "18",
          })
          : el("span", { className: "loom-ext-icon-fallback" }, svgIcon("puzzle", 15));

        const toggleBtn = el(
          "button",
          {
            type: "button",
            className: `loom-ext-toggle${addon.isActive ? " is-on" : ""}`,
            "aria-pressed": String(Boolean(addon.isActive)),
            onClick: async e => {
              e.stopPropagation();
              toggleBtn.disabled = true;
              try {
                if (addon.userDisabled) {
                  await addon.enable();
                } else {
                  await addon.disable();
                }
              } catch (err) {
                console.error("[Loom:extToggle]", err);
              }
              await renderAddons();
            },
          },
          addon.isActive ? t("extMenu.enabled") : t("extMenu.disabled")
        );

        const rowActions = el("div", { className: "loom-ext-actions" });
        if (addon.optionsURL && addon.isActive) {
          rowActions.appendChild(
            el(
              "button",
              {
                type: "button",
                className: "loom-ext-opt-btn",
                title: t("extMenu.optionsBtn"),
                "aria-label": t("extMenu.optionsBtn"),
                onClick: e => {
                  e.stopPropagation();
                  closeExtensionsMenu();
                  window.openTrustedLinkIn?.(addon.optionsURL, "tab");
                },
              },
              svgIcon("settings", 13)
            )
          );
        }
        rowActions.appendChild(toggleBtn);

        const item = el(
          "div",
          {
            className: `loom-ext-item${addon.isActive ? "" : " is-disabled"}`,
            onClick: () => {
              // Trigger real browser action widget if present, else open options/addons
              try {
                const wid = `${window.makeWidgetId?.(addon.id) || ""}-browser-action`;
                const widget = wid && window.CustomizableUI?.getWidget?.(wid);
                const node = widget?.forWindow?.(window)?.node;
                if (node && addon.isActive) {
                  closeExtensionsMenu();
                  node.click();
                  return;
                }
              } catch { }
              if (addon.optionsURL && addon.isActive) {
                closeExtensionsMenu();
                window.openTrustedLinkIn?.(addon.optionsURL, "tab");
              }
            },
          },
          iconNode,
          el(
            "div",
            { className: "loom-ext-copy" },
            el("span", { className: "loom-ext-name" }, addon.name || addon.id),
            el("span", { className: "loom-ext-ver" }, `v${addon.version || ""}`)
          ),
          rowActions
        );
        listWrap.appendChild(item);
      }
    };

    renderAddons();
  }

  function toggleExtensionsMenu(anchorEl) {
    if (extMenuBackdrop) {
      closeExtensionsMenu();
    } else {
      openExtensionsMenu(anchorEl);
    }
  }

  /* ------------------------------------------------------------------------
   * 13. Right-Click Context Menus Adaptation (#contentAreaContextMenu & #toolbar-context-menu)
   * ------------------------------------------------------------------------ */

  function mountLoomContextMenus() {
    const sig = { signal: lifecycleAC.signal };

    // A. Page / Link Context Menu (#contentAreaContextMenu)
    const contentMenu = document.getElementById("contentAreaContextMenu");
    if (contentMenu && !document.getElementById("loom-ctx-glance-link")) {
      const glanceLinkItem = document.createXULElement("menuitem");
      glanceLinkItem.id = "loom-ctx-glance-link";
      glanceLinkItem.setAttribute("label", t("ctx.glanceLink"));
      glanceLinkItem.addEventListener("command", () => {
        safeRun("ctx.glanceLink", () => {
          const url = window.gContextMenu?.linkURL;
          if (url) {
            openGlance(url);
          }
        });
      });

      const cleanCopyLinkItem = document.createXULElement("menuitem");
      cleanCopyLinkItem.id = "loom-ctx-clean-copy-link";
      cleanCopyLinkItem.setAttribute("label", t("ctx.cleanCopyLink"));
      cleanCopyLinkItem.addEventListener("command", () => {
        safeRun("ctx.cleanCopyLink", () => {
          const url = window.gContextMenu?.linkURL;
          if (url) {
            cleanCopyUrl(url);
          }
        });
      });

      const sepCopy = document.getElementById("context-sep-copylink");
      if (sepCopy && sepCopy.parentNode === contentMenu) {
        contentMenu.insertBefore(glanceLinkItem, sepCopy);
        contentMenu.insertBefore(cleanCopyLinkItem, sepCopy);
      } else {
        contentMenu.append(glanceLinkItem, cleanCopyLinkItem);
      }

      const PAGE_CLUTTER_IDS = [
        "context-sendpagetodevice",
        "context-sep-sendpagetodevice",
        "context-sendlinktodevice",
        "context-sep-sendlinktodevice",
        "context-ask-chat",
        "context-previewlink",
        "context-openlinksmartwindow",
      ];

      contentMenu.addEventListener(
        "popupshowing",
        e => {
          if (e.target !== contentMenu) {
            return;
          }
          safeRun("contentAreaContextMenu.popupshowing", () => {
            for (const id of PAGE_CLUTTER_IDS) {
              const node = document.getElementById(id);
              if (node) {
                node.hidden = true;
              }
            }
            const onLink = Boolean(
              window.gContextMenu?.onLink && window.gContextMenu?.linkURL
            );
            glanceLinkItem.setAttribute("label", t("ctx.glanceLink"));
            cleanCopyLinkItem.setAttribute("label", t("ctx.cleanCopyLink"));
            glanceLinkItem.hidden = !onLink || !hotPrefs.glance;
            cleanCopyLinkItem.hidden = !onLink;
          });
        },
        sig
      );
    }

    // B. Toolbar Right-Click Context Menu (#toolbar-context-menu)
    const toolbarMenu = document.getElementById("toolbar-context-menu");
    if (toolbarMenu && !document.getElementById("loom-toolbar-ctx-settings")) {
      const sep = document.createXULElement("menuseparator");
      sep.id = "loom-toolbar-ctx-sep";

      const cmdItem = document.createXULElement("menuitem");
      cmdItem.id = "loom-toolbar-ctx-command";
      cmdItem.setAttribute("label", t("ctx.loomCommandBar"));
      cmdItem.addEventListener("command", () => {
        safeRun("toolbarCtx.commandBar", () => openCommandBar());
      });

      const settingsItem = document.createXULElement("menuitem");
      settingsItem.id = "loom-toolbar-ctx-settings";
      settingsItem.setAttribute("label", t("ctx.loomSettings"));
      settingsItem.addEventListener("command", () => {
        safeRun("toolbarCtx.settings", () => openStudioTab("appearance"));
      });

      toolbarMenu.append(sep, cmdItem, settingsItem);
      toolbarMenu.addEventListener(
        "popupshowing",
        e => {
          if (e.target !== toolbarMenu) {
            return;
          }
          safeRun("toolbarContextMenu.popupshowing", () => {
            cmdItem.setAttribute("label", t("ctx.loomCommandBar"));
            settingsItem.setAttribute("label", t("ctx.loomSettings"));
          });
        },
        sig
      );
    }
  }

  function mountLoomToolbarMenus() {
    const sig = { capture: true, signal: lifecycleAC.signal };

    // 1. Rewire #PanelUI-menu-button (≡) to open our bespoke Loom App Menu
    const menuBtn = document.getElementById("PanelUI-menu-button");
    if (menuBtn) {
      const interceptMenu = e => {
        if (e.type === "mousedown" && e.button !== 0) {
          return;
        }
        if (e.type === "keypress" && e.key !== "Enter" && e.key !== " ") {
          return;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.type === "mousedown" || e.type === "keypress") {
          toggleAppMenu(menuBtn);
        }
      };
      menuBtn.addEventListener("mousedown", interceptMenu, sig);
      menuBtn.addEventListener("click", interceptMenu, sig);
      menuBtn.addEventListener("keypress", interceptMenu, sig);
    }

    // 2. Rewire #alltabs-button (folder+search icon) to open Loom Command Bar (Ctrl+K)
    const allTabsBtn = document.getElementById("alltabs-button");
    if (allTabsBtn) {
      const interceptAllTabs = e => {
        if (e.type === "mousedown" && e.button !== 0) {
          return;
        }
        if (e.type === "keypress" && e.key !== "Enter" && e.key !== " ") {
          return;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.type === "mousedown" || e.type === "keypress") {
          closeAppMenu();
          toggleCommandBar();
        }
      };
      allTabsBtn.addEventListener("mousedown", interceptAllTabs, sig);
      allTabsBtn.addEventListener("click", interceptAllTabs, sig);
      allTabsBtn.addEventListener("keypress", interceptAllTabs, sig);
      allTabsBtn.addEventListener("command", interceptAllTabs, sig);
    }

    // 3. Rewire #unified-extensions-button (puzzle icon) to open bespoke Loom Extensions Menu
    const extBtn = document.getElementById("unified-extensions-button");
    if (extBtn) {
      const interceptExt = e => {
        if (e.type === "mousedown" && e.button !== 0) {
          return;
        }
        if (e.type === "keypress" && e.key !== "Enter" && e.key !== " ") {
          return;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.type === "mousedown" || e.type === "keypress") {
          toggleExtensionsMenu(extBtn);
        }
      };
      extBtn.addEventListener("mousedown", interceptExt, sig);
      extBtn.addEventListener("click", interceptExt, sig);
      extBtn.addEventListener("keypress", interceptExt, sig);
      extBtn.addEventListener("command", interceptExt, sig);
    }

    syncLoomToolbarTooltips();
  }

  function setup() {
    const gBrowser = window.gBrowser;
    if (!gBrowser?.tabContainer) {
      return;
    }

    // Popup, OAuth, mini, chromeless, and WebExtension popup windows receive minimal theme sync only
    if (isPopupOrChromelessWindow()) {
      safeRun("popupTheme", applyMinimalThemePrefs);
      const popupPrefObs = {
        observe(_s, _t, data) {
          if (
            data === "loom.ui.mood" ||
            data === "loom.ui.accent" ||
            data === "loom.ui.density" ||
            data === "loom.ui.windowControlsSide" ||
            (typeof data === "string" && data.startsWith("loom.perf."))
          ) {
            safeRun("popupThemeObs", applyMinimalThemePrefs);
          }
        },
      };
      Services.prefs.addObserver("loom.ui.", popupPrefObs);
      Services.prefs.addObserver("loom.perf.", popupPrefObs);
      window.addEventListener(
        "unload",
        () => {
          try {
            Services.prefs.removeObserver("loom.ui.", popupPrefObs);
          } catch { }
          try {
            Services.prefs.removeObserver("loom.perf.", popupPrefObs);
          } catch { }
        },
        { once: true }
      );
      return;
    }

    window.LoomBrowser = {
      openGlance: (url, opts) =>
        safeRun("api.openGlance", () => openGlance(url, opts)),
      closeGlance: () => safeRun("api.closeGlance", closeGlance),
      toggleSplitView: () => safeRun("api.toggleSplitView", toggleSplitView),
      toggleDevKit: () => safeRun("api.toggleDevKit", toggleDevKit),
      toggleCommandBar: () => safeRun("api.toggleCommandBar", toggleCommandBar),
      toggleAppMenu: () => safeRun("api.toggleAppMenu", () => toggleAppMenu()),
      closeAppMenu: () => safeRun("api.closeAppMenu", closeAppMenu),
      toggleExtensionsMenu: () =>
        safeRun("api.toggleExtensionsMenu", () => toggleExtensionsMenu()),
      closeExtensionsMenu: () =>
        safeRun("api.closeExtensionsMenu", closeExtensionsMenu),
      toggleFocusMode: () => safeRun("api.toggleFocusMode", toggleFocusMode),
      switchSpace: (id, notify) =>
        safeRun("api.switchSpace", () => switchSpace(id, notify)),
      setTabSpace: (tab, spaceId, notify) =>
        safeRun("api.setTabSpace", () => setTabSpace(tab, spaceId, notify)),
      getActiveSpaceHomeUrl: () =>
        safeRun("api.getActiveSpaceHomeUrl", getActiveSpaceHomeUrl, ""),
      getActiveSpaceContainerId: () =>
        safeRun("api.getActiveSpaceContainerId", getActiveSpaceContainerId, 0),
      openStudioTab: tab =>
        safeRun("api.openStudioTab", () => openStudioTab(tab)),
      cleanCopyUrl: () => safeRun("api.cleanCopyUrl", cleanCopyUrl),
      sleepBackgroundTabsNow: () =>
        Promise.resolve()
          .then(() => sleepBackgroundTabsNow())
          .catch(err => {
            console.error("[Loom:api.sleepBackgroundTabsNow]", err);
            return 0;
          }),
      trimMemoryNow: () =>
        safeRun("api.trimMemoryNow", trimMemoryNow, false),
      playStartupAnimation: opts =>
        safeRun("api.playStartupAnimation", () => playStartupAnimation(opts), false),
      openOnboarding: opts =>
        safeRun("api.openOnboarding", () => openOnboarding(opts), false),
      updater: null,
    };

    /* ----------------------------------------------------------------------
     * 14. Loom In-Browser Auto & Manual Updater (GitHub Releases + SHA-256)
     * ---------------------------------------------------------------------- */
    const LOOM_RELEASES_API =
      "https://api.github.com/repos/Edap-Digital/Loom-Browser/releases/latest";
    const LOOM_UPDATE_INTERVAL_MS = 6 * 60 * 60 * 1000;
    const procGlobal = Cu.getGlobalForObject(Services);
    if (!procGlobal.__loomUpdaterState) {
      procGlobal.__loomUpdaterState = {
        currentVersion: getPref("loom.app.version", "string", "1.0.1"),
        status: "idle", // idle | checking | upToDate | available | downloading | verifying | ready | error
        progress: 0,
        latest: null,
        stagedPath: "",
        lastCheckedAt: 0,
      };
    }
    const updState = procGlobal.__loomUpdaterState;

    const parseSemver = raw => {
      const m = String(raw || "")
        .trim()
        .replace(/^v/i, "")
        .match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
      if (!m) {
        return [0, 0, 0];
      }
      return [Number(m[1] || 0), Number(m[2] || 0), Number(m[3] || 0)];
    };

    const compareSemver = (a, b) => {
      const pa = parseSemver(a);
      const pb = parseSemver(b);
      for (let i = 0; i < 3; i++) {
        if (pa[i] !== pb[i]) {
          return pa[i] - pb[i];
        }
      }
      return 0;
    };

    const notifyUpdaterChanged = () => {
      try {
        Services.obs.notifyObservers(null, "loom-updater-changed");
      } catch { }
    };

    const isDevBuildDir = () => {
      try {
        const greDir = Services.dirsvc.get("GreD", Ci.nsIFile)?.path || "";
        return /obj-loom/i.test(greDir);
      } catch {
        return true;
      }
    };

    const pickReleaseAsset = assets => {
      if (!Array.isArray(assets) || !assets.length) {
        return { asset: null, shaAsset: null };
      }
      const isWin = AppConstants.platform === "win";
      const patterns = isWin
        ? [/\.exe$/i, /windows.*\.zip$/i, /\.zip$/i]
        : [/linux.*\.tar\.xz$/i, /\.tar\.xz$/i, /\.AppImage$/i];
      let chosen = null;
      for (const re of patterns) {
        chosen = assets.find(
          a =>
            typeof a?.name === "string" &&
            re.test(a.name) &&
            !a.name.endsWith(".sha256") &&
            typeof a?.browser_download_url === "string" &&
            a.browser_download_url.startsWith("https://")
        );
        if (chosen) {
          break;
        }
      }
      const shaAsset = chosen
        ? assets.find(
          a =>
            a?.name === `${chosen.name}.sha256` &&
            typeof a?.browser_download_url === "string" &&
            a.browser_download_url.startsWith("https://")
        ) || null
        : null;
      return { asset: chosen, shaAsset };
    };

    let updateBtnEl = null;
    let updatePanelEl = null;
    let updateBackdropEl = null;

    const closeUpdatePanel = () => {
      if (updatePanelEl) {
        updatePanelEl.remove();
        updatePanelEl = null;
      }
      if (updateBackdropEl) {
        updateBackdropEl.remove();
        updateBackdropEl = null;
      }
    };

    const syncUpdateButton = () => {
      if (!updateBtnEl) {
        return;
      }
      const show =
        updState.status === "available" ||
        updState.status === "downloading" ||
        updState.status === "verifying" ||
        updState.status === "ready";
      updateBtnEl.hidden = !show;
      const isReady = updState.status === "ready";
      updateBtnEl.classList.toggle("is-ready", isReady);
      const labelEl = updateBtnEl.querySelector(".loom-upd-label");
      if (labelEl) {
        if (isReady) {
          labelEl.textContent = t("update.pillReady");
        } else if (updState.status === "downloading") {
          labelEl.textContent = `${updState.progress || 0}%`;
        } else {
          labelEl.textContent = t("update.pillBtn");
        }
      }
      if (updatePanelEl) {
        renderUpdatePanelContents();
      }
    };

    const renderUpdatePanelContents = () => {
      if (!updatePanelEl) {
        return;
      }
      updatePanelEl.textContent = "";
      const latest = updState.latest;
      if (!latest) {
        closeUpdatePanel();
        return;
      }
      const isReady = updState.status === "ready";
      const isBusy =
        updState.status === "downloading" || updState.status === "verifying";

      const head = el(
        "div",
        { className: "loom-upd-head" },
        el(
          "div",
          { className: "loom-upd-title" },
          isReady ? t("update.panelReadyTitle") : t("update.panelTitle")
        ),
        el(
          "span",
          { className: "loom-upd-ver" },
          t("update.versionFlow", {
            cur: updState.currentVersion,
            next: latest.version,
          })
        )
      );

      const notesText = (latest.notes || "").trim() || t("update.noNotes");
      const notesEl = el(
        "div",
        { className: "loom-upd-notes" },
        notesText.slice(0, 600)
      );

      const progWrap = el(
        "div",
        { className: "loom-upd-prog-wrap", hidden: !isBusy },
        el(
          "div",
          { className: "loom-upd-prog-track" },
          el("div", {
            className: "loom-upd-prog-fill",
            style: `transform:scaleX(${Math.max(0, Math.min(100, updState.progress || 0)) / 100})`,
          })
        ),
        el(
          "div",
          { className: "loom-upd-status" },
          updState.status === "verifying"
            ? t("update.verifying")
            : t("update.downloading", { pct: updState.progress || 0 })
        )
      );

      const primaryBtn = el(
        "button",
        {
          type: "button",
          className: "loom-upd-btn-primary",
          disabled: isBusy,
        },
        isReady ? t("update.restartNow") : t("update.installNow")
      );
      primaryBtn.addEventListener("click", () => {
        if (updState.status === "ready") {
          applyStagedUpdateAndRestart();
        } else {
          downloadAndStageUpdate();
        }
      });

      const notesBtn = el(
        "button",
        {
          type: "button",
          className: "loom-upd-btn-secondary",
        },
        t("update.releaseNotes")
      );
      notesBtn.addEventListener("click", () => {
        closeUpdatePanel();
        if (latest.htmlUrl && latest.htmlUrl.startsWith("https://")) {
          window.openWebLinkIn?.(latest.htmlUrl, "tab");
        }
      });

      updatePanelEl.append(
        head,
        notesEl,
        progWrap,
        el("div", { className: "loom-upd-actions" }, primaryBtn, notesBtn)
      );
    };

    const openUpdatePanel = () => {
      if (updatePanelEl) {
        closeUpdatePanel();
        return;
      }
      if (!updState.latest) {
        return;
      }
      updateBackdropEl = el("div", { id: "loom-update-backdrop" });
      updateBackdropEl.addEventListener("click", closeUpdatePanel);
      updatePanelEl = el("div", {
        id: "loom-update-panel",
        role: "dialog",
        "aria-label": t("update.panelTitle"),
      });
      renderUpdatePanelContents();
      (document.body || document.documentElement)?.append(
        updateBackdropEl,
        updatePanelEl
      );
      const anchor = updateBtnEl || document.getElementById("unified-extensions-button");
      if (anchor) {
        const rect = anchor.getBoundingClientRect();
        const left = Math.max(12, Math.min(window.innerWidth - 332, rect.right - 320));
        updatePanelEl.style.top = `${Math.round(rect.bottom + 8)}px`;
        updatePanelEl.style.left = `${Math.round(left)}px`;
      } else {
        updatePanelEl.style.top = "48px";
        updatePanelEl.style.right = "16px";
      }
    };

    const downloadAndStageUpdate = async () => {
      if (
        !updState.latest ||
        updState.status === "downloading" ||
        updState.status === "verifying"
      ) {
        return false;
      }
      const { assetUrl, assetName, sha256Url, htmlUrl } = updState.latest;
      if (!assetUrl || isDevBuildDir()) {
        if (htmlUrl && htmlUrl.startsWith("https://")) {
          window.openWebLinkIn?.(htmlUrl, "tab");
        }
        showToast(t("update.devNote"));
        closeUpdatePanel();
        return false;
      }
      try {
        updState.status = "downloading";
        updState.progress = 2;
        notifyUpdaterChanged();

        const resp = await fetch(assetUrl, { credentials: "omit" });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }
        const total = Number(resp.headers.get("content-length") || 0);
        const chunks = [];
        let received = 0;
        const reader = resp.body?.getReader?.();
        if (reader) {
          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              break;
            }
            chunks.push(value);
            received += value.byteLength;
            if (total > 0) {
              const pct = Math.max(2, Math.min(96, Math.round((received / total) * 96)));
              if (pct !== updState.progress) {
                updState.progress = pct;
                notifyUpdaterChanged();
              }
            }
          }
        } else {
          const ab = await resp.arrayBuffer();
          chunks.push(new Uint8Array(ab));
          received = ab.byteLength;
        }

        const merged = new Uint8Array(received);
        let offset = 0;
        for (const c of chunks) {
          merged.set(c, offset);
          offset += c.byteLength;
        }

        if (sha256Url) {
          updState.status = "verifying";
          updState.progress = 98;
          notifyUpdaterChanged();
          const shaResp = await fetch(sha256Url, { credentials: "omit" });
          if (shaResp.ok) {
            const expected = (await shaResp.text()).trim().split(/\s+/)[0].toLowerCase();
            if (/^[0-9a-f]{64}$/.test(expected)) {
              const hashBuf = await crypto.subtle.digest("SHA-256", merged);
              const actual = Array.from(new Uint8Array(hashBuf))
                .map(b => b.toString(16).padStart(2, "0"))
                .join("");
              if (actual !== expected) {
                throw new Error("SHA-256 mismatch");
              }
            }
          }
        }

        const safeName = String(assetName || "loom-update.tar.xz").replace(
          /[^A-Za-z0-9._-]/g,
          "_"
        );
        const destPath = PathUtils.join(PathUtils.tempDir, `loom-upd-${safeName}`);
        await IOUtils.write(destPath, merged);
        updState.stagedPath = destPath;
        updState.progress = 100;
        updState.status = "ready";
        notifyUpdaterChanged();
        return true;
      } catch (err) {
        console.error("[Loom:updater.download]", err);
        updState.status = "error";
        notifyUpdaterChanged();
        return false;
      }
    };

    const applyStagedUpdateAndRestart = () => {
      safeRun("updater.apply", async () => {
        if (!updState.stagedPath || isDevBuildDir()) {
          if (updState.latest?.htmlUrl) {
            window.openWebLinkIn?.(updState.latest.htmlUrl, "tab");
          }
          showToast(t("update.devNote"));
          closeUpdatePanel();
          return;
        }
        const installDir = Services.dirsvc.get("GreD", Ci.nsIFile)?.path || "";
        if (!installDir) {
          return;
        }
        const tempDir = PathUtils.normalize(PathUtils.tempDir);
        const stagedNorm = PathUtils.normalize(updState.stagedPath);
        const stagedName = PathUtils.filename(stagedNorm);
        const parentNorm = PathUtils.parent(stagedNorm);
        const validStaged =
          typeof stagedName === "string" &&
          /^[A-Za-z0-9._-]+$/.test(stagedName) &&
          !stagedName.includes("..") &&
          parentNorm === tempDir &&
          (await IOUtils.exists(stagedNorm));
        if (!validStaged) {
          updState.status = "error";
          updState.stagedPath = "";
          notifyUpdaterChanged();
          showToast(t("update.error"));
          return;
        }

        let launched = false;
        try {
          if (AppConstants.platform === "win") {
            const escPs = s => String(s).replace(/'/g, "''");
            const escCmd = s => String(s).replace(/["\r\n]/g, "");
            const procFile = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
            if (stagedNorm.toLowerCase().endsWith(".exe")) {
              procFile.initWithPath(stagedNorm);
              const proc = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
              proc.init(procFile);
              // Inno Setup silent update flags (closes running Loom & relaunches after install)
              const args = ["/SILENT", "/CLOSEAPPLICATIONS", "/RESTARTAPPLICATIONS"];
              proc.run(false, args, args.length);
              launched = true;
            } else {
              const cmdPath = PathUtils.join(PathUtils.tempDir, "loom-self-update.cmd");
              const script =
                `@echo off\r\n` +
                `timeout /t 2 /nobreak >nul\r\n` +
                `powershell -NoProfile -Command "Expand-Archive -Force '${escPs(stagedNorm)}' '${escPs(installDir)}'"\r\n` +
                `start "" "${escCmd(installDir)}\\loom.exe"\r\n`;
              await IOUtils.writeUTF8(cmdPath, script);
              procFile.initWithPath(Services.env.get("ComSpec") || "C:\\Windows\\System32\\cmd.exe");
              const proc = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
              proc.init(procFile);
              proc.run(false, ["/c", cmdPath], 2);
              launched = true;
            }
          } else {
            const shPath = PathUtils.join(PathUtils.tempDir, "loom-self-update.sh");
            const script = [
              "#!/bin/sh",
              "sleep 1.5",
              `ARCHIVE='${stagedNorm.replace(/'/g, "'\\''")}'`,
              `DEST='${installDir.replace(/'/g, "'\\''")}'`,
              "TMPD=$(mktemp -d /tmp/loom-selfupd-XXXXXX)",
              'tar -xJf "$ARCHIVE" -C "$TMPD" || exit 1',
              'SRC=$(find "$TMPD" -maxdepth 2 -type d -name loom | head -n 1)',
              '[ -d "$SRC" ] || exit 1',
              'rm -rf "${DEST}.old" && mv "$DEST" "${DEST}.old" && mv "$SRC" "$DEST" && rm -rf "${DEST}.old" "$TMPD" "$ARCHIVE"',
              'touch "${DEST}/browser/.purgecaches" 2>/dev/null || true',
              'nohup "${DEST}/loom" >/dev/null 2>&1 &',
            ].join("\n");
            await IOUtils.writeUTF8(shPath, script + "\n");
            await IOUtils.setPermissions(shPath, 0o755);
            const shBin = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
            shBin.initWithPath("/bin/sh");
            const proc = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
            proc.init(shBin);
            proc.run(false, [shPath], 1);
            launched = true;
          }
        } catch (err) {
          console.error("[Loom:updater.launch]", err);
          updState.status = "error";
          notifyUpdaterChanged();
          showToast(t("update.error"));
          return;
        }
        if (launched) {
          Services.startup.quit(Ci.nsIAppStartup.eAttemptQuit);
        }
      });
    };

    const checkForUpdates = async ({ manual = false } = {}) => {
      if (updState.status === "checking" || updState.status === "downloading") {
        return updState;
      }
      const now = Date.now();
      if (!manual && now - updState.lastCheckedAt < LOOM_UPDATE_INTERVAL_MS) {
        return updState;
      }
      updState.status = "checking";
      updState.lastCheckedAt = now;
      notifyUpdaterChanged();
      try {
        const resp = await fetch(LOOM_RELEASES_API, {
          headers: { Accept: "application/vnd.github+json" },
          credentials: "omit",
        });
        if (!resp.ok) {
          updState.status = resp.status === 404 ? "upToDate" : "error";
          notifyUpdaterChanged();
          return updState;
        }
        const data = await resp.json();
        const tag = String(data?.tag_name || "").trim();
        const ver = tag.replace(/^v/i, "");
        if (!ver || compareSemver(ver, updState.currentVersion) <= 0) {
          updState.status = "upToDate";
          updState.latest = null;
          notifyUpdaterChanged();
          return updState;
        }
        const { asset, shaAsset } = pickReleaseAsset(data.assets);
        if (!asset) {
          updState.status = "upToDate";
          updState.latest = null;
          notifyUpdaterChanged();
          return updState;
        }
        updState.latest = {
          version: ver,
          tag,
          notes: String(data?.body || ""),
          htmlUrl: String(
            data?.html_url || "https://github.com/Edap-Digital/Loom-Browser/releases"
          ),
          assetUrl: asset?.browser_download_url || "",
          assetName: asset?.name || "",
          sha256Url: shaAsset?.browser_download_url || "",
        };
        updState.status = "available";
        notifyUpdaterChanged();

        if (
          getPref("loom.updates.autoInstall", "bool", false) &&
          updState.latest.assetUrl &&
          !isDevBuildDir()
        ) {
          downloadAndStageUpdate();
        }
        return updState;
      } catch (err) {
        console.error("[Loom:updater.check]", err);
        updState.status = "error";
        notifyUpdaterChanged();
        return updState;
      }
    };

    const mountUpdateButton = () => {
      if (document.getElementById("loom-update-btn")) {
        updateBtnEl = document.getElementById("loom-update-btn");
        syncUpdateButton();
        return;
      }
      const extBtn = document.getElementById("unified-extensions-button");
      const navTarget =
        extBtn?.parentElement ||
        document.getElementById("nav-bar-customization-target") ||
        document.getElementById("nav-bar");
      if (!navTarget) {
        return;
      }
      updateBtnEl = el(
        "button",
        {
          id: "loom-update-btn",
          type: "button",
          hidden: true,
        },
        el("span", { className: "loom-upd-dot", "aria-hidden": "true" }),
        el("span", { className: "loom-upd-label" }, t("update.pillBtn"))
      );
      updateBtnEl.addEventListener("click", openUpdatePanel);
      if (extBtn && extBtn.parentElement === navTarget) {
        navTarget.insertBefore(updateBtnEl, extBtn);
      } else {
        navTarget.appendChild(updateBtnEl);
      }
      syncUpdateButton();
    };

    const installLatestForPlatform = async () => {
      if (updState.status === "checking" || updState.status === "downloading") {
        return updState;
      }
      updState.status = "checking";
      updState.lastCheckedAt = Date.now();
      notifyUpdaterChanged();
      try {
        const resp = await fetch(LOOM_RELEASES_API, {
          headers: { Accept: "application/vnd.github+json" },
          credentials: "omit",
        });
        if (!resp.ok) {
          updState.status = "error";
          notifyUpdaterChanged();
          return updState;
        }
        const data = await resp.json();
        const tag = String(data?.tag_name || "").trim();
        const ver = tag.replace(/^v/i, "") || updState.currentVersion;
        const { asset, shaAsset } = pickReleaseAsset(data.assets);
        if (!asset) {
          updState.status = "error";
          notifyUpdaterChanged();
          return updState;
        }
        updState.latest = {
          version: ver,
          tag,
          notes: String(data?.body || ""),
          htmlUrl: String(
            data?.html_url || "https://github.com/Edap-Digital/Loom-Browser/releases"
          ),
          assetUrl: asset.browser_download_url || "",
          assetName: asset.name || "",
          sha256Url: shaAsset?.browser_download_url || "",
        };
        updState.status = "available";
        notifyUpdaterChanged();

        await downloadAndStageUpdate();
        if (updState.status === "ready") {
          applyStagedUpdateAndRestart();
        }
        return updState;
      } catch (err) {
        console.error("[Loom:updater.installLatestForPlatform]", err);
        updState.status = "error";
        notifyUpdaterChanged();
        return updState;
      }
    };

    window.LoomBrowser.updater = {
      getState: () => ({ ...updState }),
      checkForUpdates: opts => checkForUpdates(opts),
      downloadAndStageUpdate: () => downloadAndStageUpdate(),
      applyStagedUpdateAndRestart: () => applyStagedUpdateAndRestart(),
      installLatestForPlatform: () => installLatestForPlatform(),
      openUpdatePanel: () => safeRun("updater.openPanel", openUpdatePanel),
      simulateUpdateForPreview: (ver = "1.1.0", notes = "") => {
        updState.latest = {
          version: ver,
          tag: `v${ver}`,
          notes:
            notes ||
            "• Yeni Loom Atelier favori ikonları\n• Gelişmiş bellek optimizasyonları\n• Tam ekran Aperture geçişleri",
          htmlUrl: "https://github.com/Edap-Digital/Loom-Browser/releases",
          assetUrl: "",
          assetName: "",
          sha256Url: "",
        };
        updState.status = "available";
        notifyUpdaterChanged();
        return true;
      },
    };

    const updWinObs = {
      observe: () => safeRun("updater.syncBtn", syncUpdateButton),
    };
    Services.obs.addObserver(updWinObs, "loom-updater-changed");
    let updAutoTimer = null;
    if (
      !Cu.isInAutomation &&
      Services.env.get("MOZ_HEADLESS") !== "1" &&
      getPref("loom.updates.checkEnabled", "bool", true)
    ) {
      updAutoTimer = window.setTimeout(() => {
        updAutoTimer = null;
        if (!window.closed) {
          checkForUpdates({ manual: false });
        }
      }, 8000);
    }
    window.addEventListener(
      "unload",
      () => {
        if (updAutoTimer) {
          window.clearTimeout(updAutoTimer);
          updAutoTimer = null;
        }
        try {
          Services.obs.removeObserver(updWinObs, "loom-updater-changed");
        } catch { }
        closeUpdatePanel();
      },
      { once: true }
    );

    // =========================================================================
    // 15. Loom Page Actor + Per-Site Loom Dark Mode (#loom-dark-btn)
    // =========================================================================
    try {
      ChromeUtils.registerWindowActor("LoomPageFeatures", {
        parent: {
          esModuleURI: "chrome://browser/content/loom-page-features-parent.mjs",
        },
        child: {
          esModuleURI: "chrome://browser/content/loom-page-features-child.mjs",
          events: {
            DOMContentLoaded: { capture: true },
            pageshow: { capture: true },
            mouseup: { capture: true },
            pointerup: { capture: true },
            dblclick: { capture: true },
            selectionchange: { capture: true },
            keyup: { capture: true },
            focusin: { capture: true },
            focusout: { capture: true },
          },
        },
        allFrames: true,
        includeChrome: false,
        matches: ["http://*/*", "https://*/*", "file://*/*"],
        messageManagerGroups: ["browsers"],
        safeForUntrustedWebProcess: true,
      });
    } catch { }

    const browserLastUrlMap = new WeakMap();
    const browserEditableFocusMap = new WeakMap();
    let darkBtnEl = null;

    const getActiveWebHost = (browser = gBrowser?.selectedBrowser) => {
      try {
        const uri = browser?.currentURI;
        if (!uri || (uri.scheme !== "http" && uri.scheme !== "https")) {
          return "";
        }
        return String(uri.host || "").toLowerCase();
      } catch {
        return "";
      }
    };

    const getDarkSitesMap = () => {
      try {
        const parsed = JSON.parse(getPref("loom.darkMode.sites", "string", "{}"));
        return parsed && typeof parsed === "object" ? parsed : {};
      } catch {
        return {};
      }
    };

    const isDarkActiveForHost = host => {
      if (!host) {
        return false;
      }
      const map = getDarkSitesMap();
      if (Object.hasOwn(map, host)) {
        return Boolean(map[host]);
      }
      return getPref("loom.darkMode.autoGlobal", "bool", false);
    };

    const pushActorMessageToBrowser = (browser, msgName, data) => {
      try {
        const bc = browser?.browsingContext;
        if (!bc) {
          return;
        }
        const contexts =
          typeof bc.getAllBrowsingContextsInSubtree === "function"
            ? bc.getAllBrowsingContextsInSubtree()
            : [bc];
        for (const ctx of contexts) {
          try {
            const actor = ctx?.currentWindowGlobal?.getActor("LoomPageFeatures");
            actor?.sendAsyncMessage(msgName, data);
          } catch { }
        }
      } catch { }
    };

    const syncDarkModeButton = () => {
      const browser = gBrowser?.selectedBrowser;
      const host = getActiveWebHost(browser);

      if (darkBtnEl) {
        darkBtnEl.setAttribute(
          "title",
          `${t("dark.tooltip")} (${getActiveShortcutLabel("darkMode")})`
        );
        const darkOn = Boolean(host) && isDarkActiveForHost(host);
        darkBtnEl.classList.toggle("is-active", darkOn);
        darkBtnEl.classList.toggle("is-disabled", !host);
      }
    };

    const toggleSiteDarkMode = (targetBrowser = gBrowser?.selectedBrowser) => {
      const host = getActiveWebHost(targetBrowser);
      if (!host) {
        return false;
      }
      const map = getDarkSitesMap();
      const next = !isDarkActiveForHost(host);
      map[host] = next;
      try {
        Services.prefs.setStringPref("loom.darkMode.sites", JSON.stringify(map));
      } catch { }
      for (const tab of gBrowser?.tabs || []) {
        const br = tab.linkedBrowser;
        if (getActiveWebHost(br) === host) {
          pushActorMessageToBrowser(br, "LoomPage:SetDarkMode", { enabled: next });
        }
      }
      syncDarkModeButton();
      showToast(
        t(next ? "dark.enabledToast" : "dark.disabledToast", { host })
      );
      return next;
    };

    const mountDarkModeButton = () => {
      const extBtn = document.getElementById("unified-extensions-button");
      const updBtn = document.getElementById("loom-update-btn");
      const anchor = updBtn || extBtn;
      const navTarget =
        anchor?.parentElement ||
        document.getElementById("nav-bar-customization-target") ||
        document.getElementById("nav-bar");
      if (!navTarget) {
        return;
      }

      if (!document.getElementById("loom-dark-btn")) {
        darkBtnEl = el(
          "button",
          {
            id: "loom-dark-btn",
            type: "button",
            className: "loom-nav-pill-btn",
            title: t("dark.tooltip"),
            "aria-label": t("dark.tooltip"),
            onMousedown: e => {
              e.stopPropagation();
              e.preventDefault();
            },
            onClick: e => {
              e.stopPropagation();
              toggleSiteDarkMode();
            },
          },
          svgIcon("sleep", 14)
        );
        if (anchor && anchor.parentElement === navTarget) {
          navTarget.insertBefore(darkBtnEl, anchor);
        } else {
          navTarget.appendChild(darkBtnEl);
        }
      }

      syncDarkModeButton();
    };

    // =========================================================================
    // 16. Smart Text Selection Bar (#loom-sel-bar) — Copy / Search / Translate / Notes
    // =========================================================================
    let selBarEl = null;
    let selCurrentData = null;
    let selTranslateBox = null;
    let selTranslateAC = null;

    const hideSelectionBar = () => {
      if (selTranslateAC) {
        try {
          selTranslateAC.abort();
        } catch { }
        selTranslateAC = null;
      }
      selCurrentData = null;
      selTranslateBox = null;
      if (selBarEl) {
        selBarEl.remove();
        selBarEl = null;
      }
    };

    const appendTextToAtelierNotes = (text, pageUrl) => {
      const snippet = String(text || "").trim().slice(0, 400);
      if (!snippet) {
        return;
      }
      let host = "";
      try {
        host = new URL(pageUrl).hostname.replace(/^www\./, "");
      } catch { }
      const entry = host ? `• "${snippet}" — ${host}` : `• "${snippet}"`;
      const prev = getPref("loom.newtab.scratchpad", "string", "").trim();
      const combined = prev ? `${prev}\n${entry}` : entry;
      const capped =
        combined.length > 32000 ? combined.slice(combined.length - 32000) : combined;
      try {
        Services.prefs.setStringPref("loom.newtab.scratchpad", capped);
      } catch { }
      showToast(t("sel.noteAddedToast"));
    };

    const runQuickTranslate = async (text, boxEl) => {
      if (!boxEl || !boxEl.isConnected || window.closed) {
        return;
      }
      if (selTranslateAC) {
        try {
          selTranslateAC.abort();
        } catch { }
        selTranslateAC = null;
      }
      const ac = new AbortController();
      selTranslateAC = ac;
      let timedOut = false;
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        try {
          ac.abort();
        } catch { }
      }, 8000);

      boxEl.hidden = false;
      boxEl.replaceChildren(
        el("div", { className: "loom-sel-trans-status" }, t("sel.translating"))
      );
      const locale = getActiveLocale();
      const looksTurkish = /[çğıöşüÇĞİÖŞÜ]/.test(text);
      const targetLang = locale.startsWith("tr")
        ? looksTurkish
          ? "en"
          : "tr"
        : "en";
      const apiUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
        targetLang
      )}&dt=t&q=${encodeURIComponent(text.slice(0, 600))}`;

      try {
        const res = await fetch(apiUrl, {
          headers: { Accept: "application/json" },
          credentials: "omit",
          signal: ac.signal,
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const payload = await res.json();
        const translated = Array.isArray(payload?.[0])
          ? payload[0]
            .map(seg => (Array.isArray(seg) ? String(seg[0] || "") : ""))
            .join("")
            .trim()
          : "";
        if (!translated) {
          throw new Error("Empty translation");
        }
        if (ac.signal.aborted || window.closed || !boxEl.isConnected) {
          return;
        }
        const copyTransBtn = el(
          "button",
          {
            type: "button",
            className: "loom-sel-trans-copy",
            onClick: e => {
              e.stopPropagation();
              try {
                Cc["@mozilla.org/widget/clipboardhelper;1"]
                  .getService(Ci.nsIClipboardHelper)
                  .copyString(translated);
                showToast(t("sel.copiedToast"));
              } catch { }
            },
          },
          t("sel.copy")
        );
        boxEl.replaceChildren(
          el(
            "div",
            { className: "loom-sel-trans-head" },
            el(
              "span",
              {},
              `${t("sel.translateTitle")} (${targetLang.toUpperCase()})`
            ),
            copyTransBtn
          ),
          el("div", { className: "loom-sel-trans-body" }, translated)
        );
      } catch {
        if (window.closed || (!timedOut && (ac.signal.aborted || !boxEl.isConnected))) {
          return;
        }
        hideSelectionBar();
        showToast(t("sel.translateError"));
        openGlance(
          `https://translate.google.com/?sl=auto&tl=${targetLang}&text=${encodeURIComponent(
            text.slice(0, 600)
          )}`
        );
      } finally {
        window.clearTimeout(timeoutId);
        if (selTranslateAC === ac) {
          selTranslateAC = null;
        }
      }
    };

    const handlePageSelection = (browser, data) => {
      if (!getPref("loom.features.selectionBar.enabled", "bool", true)) {
        hideSelectionBar();
        return;
      }
      if (!browser || !data?.text || !data?.rect) {
        hideSelectionBar();
        return;
      }
      hideSelectionBar();
      selCurrentData = data;

      const makeSelBtn = (iconName, label, onClick) =>
        el(
          "button",
          {
            type: "button",
            className: "loom-sel-btn",
            onMousedown: e => e.preventDefault(),
            onClick: e => {
              e.stopPropagation();
              onClick();
            },
          },
          svgIcon(iconName, 13),
          el("span", {}, label)
        );

      selTranslateBox = el("div", {
        className: "loom-sel-trans-box",
        hidden: "true",
      });

      const row = el(
        "div",
        { className: "loom-sel-row" },
        makeSelBtn("copy", t("sel.copy"), () => {
          try {
            Cc["@mozilla.org/widget/clipboardhelper;1"]
              .getService(Ci.nsIClipboardHelper)
              .copyString(data.text);
            showToast(t("sel.copiedToast"));
          } catch { }
          hideSelectionBar();
        }),
        makeSelBtn("search", t("sel.search"), () => {
          const query = data.text.slice(0, 260);
          let searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
          try {
            const sub = Services.search?.defaultEngine?.getSubmission(query);
            if (sub?.uri?.spec) {
              searchUrl = sub.uri.spec;
            }
          } catch { }
          window.openTrustedLinkIn?.(searchUrl, "tab");
          hideSelectionBar();
        }),
        makeSelBtn("translate", t("sel.translate"), () => {
          runQuickTranslate(data.text, selTranslateBox);
        }),
        makeSelBtn("note", t("sel.addNote"), () => {
          appendTextToAtelierNotes(data.text, data.pageUrl || "");
          hideSelectionBar();
        })
      );

      selBarEl = el(
        "div",
        {
          id: "loom-sel-bar",
          role: "toolbar",
          onMousedown: e => e.stopPropagation(),
          onClick: e => e.stopPropagation(),
        },
        row,
        selTranslateBox
      );
      document.documentElement.appendChild(selBarEl);

      // Position cleanly centered above selection inside browser viewport (zoom-aware)
      const brRect = browser.getBoundingClientRect();
      const zoom = Number(browser.fullZoom) || 1;
      const barRect = selBarEl.getBoundingClientRect();
      const barW = barRect.width || 310;
      const barH = barRect.height || 36;
      const selLeft = data.rect.left * zoom;
      const selTop = data.rect.top * zoom;
      const selWidth = data.rect.width * zoom;
      const selBottom = data.rect.bottom * zoom;
      const centerX = brRect.left + selLeft + selWidth / 2;
      const maxLeft = Math.min(brRect.right, window.innerWidth) - barW - 10;
      const minLeft = Math.max(brRect.left + 10, 10);
      const left = Math.max(minLeft, Math.min(centerX - barW / 2, maxLeft));
      let top = brRect.top + selTop - barH - 10;
      if (top < Math.max(brRect.top + 8, 8)) {
        top = Math.min(
          Math.min(brRect.bottom, window.innerHeight) - barH - 12,
          brRect.top + selBottom + 10
        );
      }
      selBarEl.style.left = `${Math.round(left)}px`;
      selBarEl.style.top = `${Math.round(top)}px`;
    };

    // =========================================================================
    // 17. Loom Snap — Screenshot Capture (Region/Visible/Full) + Obsidian Editor
    // =========================================================================
    let snapPickerEl = null;
    let snapRegionEl = null;
    let snapEditorEl = null;
    let snapPickerAC = null;
    let snapRegionAC = null;
    let snapEditorAC = null;
    let snapPreviousFocusEl = null;
    let snapSessionToken = 0;
    let snapCaptureInFlight = false;
    let activeEditorKeyHandler = null;

    const captureSnapFocusAnchor = () => {
      if (snapPreviousFocusEl) {
        return;
      }
      const activeEl = deepActiveElement(document) || document.activeElement;
      if (
        activeEl &&
        !activeEl.closest?.(
          "#loom-snap-picker, #loom-snap-region-overlay, #loom-snap-editor"
        )
      ) {
        snapPreviousFocusEl = activeEl;
      }
    };

    const closeSnapPickerOrRegion = (opts = {}) => {
      snapSessionToken += 1;
      if (!snapEditorEl) {
        snapCaptureInFlight = false;
      }
      if (snapPickerAC) {
        try {
          snapPickerAC.abort();
        } catch { }
        snapPickerAC = null;
      }
      if (snapRegionAC) {
        try {
          snapRegionAC.abort();
        } catch { }
        snapRegionAC = null;
      }
      const hadPickerOrRegion = Boolean(snapPickerEl || snapRegionEl);
      if (snapPickerEl) {
        snapPickerEl.remove();
        snapPickerEl = null;
      }
      if (snapRegionEl) {
        snapRegionEl.remove();
        snapRegionEl = null;
      }
      if (!snapEditorEl) {
        if (opts.restoreFocus && hadPickerOrRegion && snapPreviousFocusEl) {
          const prev = snapPreviousFocusEl;
          snapPreviousFocusEl = null;
          if (prev.isConnected && typeof prev.focus === "function") {
            try {
              prev.focus({ preventScroll: true });
            } catch { }
          }
        } else if (!opts.keepFocusAnchor) {
          snapPreviousFocusEl = null;
        }
      }
    };

    const closeSnapUi = (opts = {}) => {
      snapSessionToken += 1;
      snapCaptureInFlight = false;
      activeEditorKeyHandler = null;
      const activeEl = deepActiveElement(document) || document.activeElement;
      const focusWasInSnap = Boolean(
        activeEl &&
        (snapPickerEl?.contains(activeEl) ||
          snapRegionEl?.contains(activeEl) ||
          snapEditorEl?.contains(activeEl))
      );
      const focusLostOrInSnap =
        focusWasInSnap ||
        !activeEl ||
        activeEl === document.documentElement ||
        activeEl === document.body;

      if (snapPickerAC) {
        try {
          snapPickerAC.abort();
        } catch { }
        snapPickerAC = null;
      }
      if (snapRegionAC) {
        try {
          snapRegionAC.abort();
        } catch { }
        snapRegionAC = null;
      }
      if (snapEditorAC) {
        try {
          snapEditorAC.abort();
        } catch { }
        snapEditorAC = null;
      }
      if (snapPickerEl) {
        snapPickerEl.remove();
        snapPickerEl = null;
      }
      if (snapRegionEl) {
        snapRegionEl.remove();
        snapRegionEl = null;
      }
      if (snapEditorEl) {
        snapEditorEl.remove();
        snapEditorEl = null;
      }
      if (!opts.keepFocusAnchor) {
        const prev = snapPreviousFocusEl;
        snapPreviousFocusEl = null;
        if (
          opts.restoreFocus !== false &&
          focusLostOrInSnap &&
          prev &&
          prev.isConnected &&
          typeof prev.focus === "function"
        ) {
          try {
            prev.focus({ preventScroll: true });
          } catch { }
        }
      }
    };

    const handleSnapEditorKeyDown = ev => {
      if (!snapEditorEl || !activeEditorKeyHandler) {
        return false;
      }
      return activeEditorKeyHandler(ev);
    };

    closeSnapPickerOrRegionHook = closeSnapPickerOrRegion;
    handleSnapEditorKeyDownHook = handleSnapEditorKeyDown;
    isSnapBlockingShortcutsHook = () => Boolean(snapEditorEl || snapRegionEl);

    const openSnapEditor = (sourceCanvas, mode = "visible") => {
      closeSnapUi({ restoreFocus: false, keepFocusAnchor: true });
      snapEditorAC = new AbortController();
      const snapSig = { signal: snapEditorAC.signal };
      const baseCanvas = document.createElementNS(XHTML_NS, "canvas");
      baseCanvas.width = sourceCanvas.width;
      baseCanvas.height = sourceCanvas.height;
      baseCanvas.getContext("2d").drawImage(sourceCanvas, 0, 0);

      const isTall =
        mode === "full" ||
        baseCanvas.height / Math.max(1, baseCanvas.width) > 2.2;
      const viewCanvas = document.createElementNS(XHTML_NS, "canvas");
      viewCanvas.className = `loom-snap-canvas${isTall ? " is-tall" : ""}`;
      viewCanvas.width = baseCanvas.width;
      viewCanvas.height = baseCanvas.height;
      const ctx = viewCanvas.getContext("2d");

      const annotations = [];
      const redoStack = [];
      const MAX_REDO_STACK = 50;
      let activeTool = "arrow";
      let activeColor = "#f59e0b";
      let draft = null;
      let activePointerId = null;
      let exportBusy = false;
      let undoBtn = null;
      let clearBtn = null;

      const drawAnnotation = (targetCtx, ann, isDraft = false) => {
        targetCtx.save();
        const refDim = Math.max(
          360,
          Math.min(2000, Math.min(baseCanvas.width, baseCanvas.height) * 1.25)
        );
        const scaleStroke = Math.max(2.5, Math.round(refDim / 360));
        if (ann.tool === "arrow") {
          const dx = ann.x2 - ann.x1;
          const dy = ann.y2 - ann.y1;
          const len = Math.hypot(dx, dy);
          if (len < 2) {
            targetCtx.restore();
            return;
          }
          targetCtx.strokeStyle = ann.color;
          targetCtx.fillStyle = ann.color;
          targetCtx.lineWidth = scaleStroke * 1.15;
          targetCtx.lineCap = "round";
          const angle = Math.atan2(dy, dx);
          const headLen = Math.min(len * 0.85, scaleStroke * 4.2);
          const shaftEndX =
            len > headLen * 0.65
              ? ann.x2 - headLen * 0.65 * Math.cos(angle)
              : ann.x1;
          const shaftEndY =
            len > headLen * 0.65
              ? ann.y2 - headLen * 0.65 * Math.sin(angle)
              : ann.y1;
          targetCtx.beginPath();
          targetCtx.moveTo(ann.x1, ann.y1);
          targetCtx.lineTo(shaftEndX, shaftEndY);
          targetCtx.stroke();
          targetCtx.beginPath();
          targetCtx.moveTo(ann.x2, ann.y2);
          targetCtx.lineTo(
            ann.x2 - headLen * Math.cos(angle - Math.PI / 6),
            ann.y2 - headLen * Math.sin(angle - Math.PI / 6)
          );
          targetCtx.lineTo(
            ann.x2 - headLen * Math.cos(angle + Math.PI / 6),
            ann.y2 - headLen * Math.sin(angle + Math.PI / 6)
          );
          targetCtx.closePath();
          targetCtx.fill();
        } else if (ann.tool === "rect") {
          targetCtx.strokeStyle = ann.color;
          targetCtx.lineWidth = scaleStroke * 1.1;
          targetCtx.lineJoin = "round";
          const rx = Math.min(ann.x1, ann.x2);
          const ry = Math.min(ann.y1, ann.y2);
          const rw = Math.abs(ann.x2 - ann.x1);
          const rh = Math.abs(ann.y2 - ann.y1);
          targetCtx.strokeRect(rx, ry, rw, rh);
        } else if (ann.tool === "highlight" && ann.points?.length > 1) {
          targetCtx.strokeStyle = ann.color;
          targetCtx.globalAlpha = 0.36;
          targetCtx.lineWidth = scaleStroke * 5.5;
          targetCtx.lineCap = "round";
          targetCtx.lineJoin = "round";
          targetCtx.beginPath();
          targetCtx.moveTo(ann.points[0][0], ann.points[0][1]);
          for (let i = 1; i < ann.points.length; i++) {
            targetCtx.lineTo(ann.points[i][0], ann.points[i][1]);
          }
          targetCtx.stroke();
        } else if (ann.tool === "blur") {
          const rx = Math.max(0, Math.round(Math.min(ann.x1, ann.x2)));
          const ry = Math.max(0, Math.round(Math.min(ann.y1, ann.y2)));
          const rw = Math.min(
            baseCanvas.width - rx,
            Math.round(Math.abs(ann.x2 - ann.x1))
          );
          const rh = Math.min(
            baseCanvas.height - ry,
            Math.round(Math.abs(ann.y2 - ann.y1))
          );
          if (rw > 4 && rh > 4) {
            const block = Math.max(
              8,
              Math.min(22, Math.round(Math.min(rw, rh) / 5))
            );
            const tinyW = Math.max(1, Math.round(rw / block));
            const tinyH = Math.max(1, Math.round(rh / block));
            const tmp = document.createElementNS(XHTML_NS, "canvas");
            tmp.width = tinyW;
            tmp.height = tinyH;
            const tctx = tmp.getContext("2d");
            tctx.drawImage(baseCanvas, rx, ry, rw, rh, 0, 0, tinyW, tinyH);
            const prevSmooth = targetCtx.imageSmoothingEnabled;
            targetCtx.imageSmoothingEnabled = false;
            targetCtx.drawImage(tmp, 0, 0, tinyW, tinyH, rx, ry, rw, rh);
            targetCtx.imageSmoothingEnabled = prevSmooth;
          }
          if (isDraft && rw > 0 && rh > 0) {
            targetCtx.strokeStyle = "rgba(255,255,255,0.65)";
            targetCtx.lineWidth = 1;
            targetCtx.setLineDash([4, 3]);
            targetCtx.strokeRect(
              rx + 0.5,
              ry + 0.5,
              Math.max(1, rw - 1),
              Math.max(1, rh - 1)
            );
          }
        }
        targetCtx.restore();
      };

      const render = () => {
        ctx.clearRect(0, 0, viewCanvas.width, viewCanvas.height);
        ctx.drawImage(baseCanvas, 0, 0);
        for (const ann of annotations) {
          drawAnnotation(ctx, ann, false);
        }
        if (draft) {
          drawAnnotation(ctx, draft, true);
        }
        const isEmpty = annotations.length === 0;
        if (undoBtn) {
          undoBtn.disabled = isEmpty;
        }
        if (clearBtn) {
          clearBtn.disabled = isEmpty;
        }
      };

      const toCanvasPoint = ev => {
        const r = viewCanvas.getBoundingClientRect();
        const contentLeft = r.left + viewCanvas.clientLeft;
        const contentTop = r.top + viewCanvas.clientTop;
        const contentW = Math.max(
          1,
          viewCanvas.clientWidth || r.width - viewCanvas.clientLeft * 2
        );
        const contentH = Math.max(
          1,
          viewCanvas.clientHeight || r.height - viewCanvas.clientTop * 2
        );
        const sx = viewCanvas.width / contentW;
        const sy = viewCanvas.height / contentH;
        return [
          Math.max(
            0,
            Math.min(viewCanvas.width, (ev.clientX - contentLeft) * sx)
          ),
          Math.max(
            0,
            Math.min(viewCanvas.height, (ev.clientY - contentTop) * sy)
          ),
        ];
      };

      viewCanvas.addEventListener(
        "pointerdown",
        ev => {
          if (ev.button !== 0 || activePointerId !== null) {
            return;
          }
          activePointerId = ev.pointerId;
          try {
            viewCanvas.setPointerCapture?.(ev.pointerId);
          } catch { }
          const [x, y] = toCanvasPoint(ev);
          if (activeTool === "highlight") {
            draft = { tool: "highlight", color: activeColor, points: [[x, y]] };
          } else {
            draft = {
              tool: activeTool,
              color: activeColor,
              x1: x,
              y1: y,
              x2: x,
              y2: y,
            };
          }
          render();
        },
        snapSig
      );

      viewCanvas.addEventListener(
        "pointermove",
        ev => {
          if (!draft || ev.pointerId !== activePointerId) {
            return;
          }
          const [x, y] = toCanvasPoint(ev);
          if (draft.tool === "highlight") {
            draft.points.push([x, y]);
          } else {
            draft.x2 = x;
            draft.y2 = y;
          }
          render();
        },
        snapSig
      );

      const finishDraft = (ev, cancelled = false) => {
        if (activePointerId === null || ev.pointerId !== activePointerId) {
          return;
        }
        const pointerId = activePointerId;
        activePointerId = null;
        try {
          if (viewCanvas.hasPointerCapture?.(pointerId)) {
            viewCanvas.releasePointerCapture(pointerId);
          } else {
            viewCanvas.releasePointerCapture?.(pointerId);
          }
        } catch { }
        if (!draft) {
          return;
        }
        if (!cancelled) {
          const keep =
            draft.tool === "highlight"
              ? draft.points.length > 1
              : draft.tool === "blur"
                ? Math.abs(draft.x2 - draft.x1) > 4 &&
                Math.abs(draft.y2 - draft.y1) > 4
                : Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1) > 4;
          if (keep) {
            annotations.push(draft);
            redoStack.length = 0;
          }
        }
        draft = null;
        render();
      };
      viewCanvas.addEventListener(
        "pointerup",
        ev => finishDraft(ev, false),
        snapSig
      );
      viewCanvas.addEventListener(
        "pointercancel",
        ev => finishDraft(ev, true),
        snapSig
      );

      const exportPngBuffer = () =>
        new Promise((resolve, reject) => {
          viewCanvas.toBlob(async blob => {
            if (!blob) {
              reject(new Error("PNG blob failed"));
              return;
            }
            try {
              resolve(await blob.arrayBuffer());
            } catch (err) {
              reject(err);
            }
          }, "image/png");
        });

      const undoAnnotation = () => {
        if (annotations.length === 0) {
          return;
        }
        const item = annotations.pop();
        if (item) {
          redoStack.push(item);
          if (redoStack.length > MAX_REDO_STACK) {
            redoStack.shift();
          }
        }
        render();
      };

      const redoAnnotation = () => {
        if (redoStack.length === 0) {
          return;
        }
        const item = redoStack.pop();
        if (item) {
          annotations.push(item);
        }
        render();
      };

      const clearAnnotations = () => {
        if (annotations.length === 0 && redoStack.length === 0) {
          return;
        }
        annotations.length = 0;
        redoStack.length = 0;
        render();
      };

      const doCopy = async () => {
        if (exportBusy) {
          return;
        }
        exportBusy = true;
        try {
          draft = null;
          render();
          const buf = await exportPngBuffer();
          if (window.closed || !viewCanvas.isConnected) {
            return;
          }
          const { BrowserUtils } = ChromeUtils.importESModule(
            "resource://gre/modules/BrowserUtils.sys.mjs"
          );
          BrowserUtils.copyImageToClipboard(buf);
          showToast(t("snap.copiedToast"));
          closeSnapUi();
        } catch (err) {
          console.error("[Loom:snap.copy]", err);
          if (!window.closed) {
            showToast(t("snap.errorToast"));
          }
        } finally {
          exportBusy = false;
        }
      };

      const doSave = async () => {
        if (exportBusy) {
          return;
        }
        exportBusy = true;
        try {
          draft = null;
          render();
          const fp = Cc["@mozilla.org/filepicker;1"].createInstance(
            Ci.nsIFilePicker
          );
          fp.init(
            window.browsingContext,
            t("snap.save"),
            Ci.nsIFilePicker.modeSave
          );
          fp.appendFilter("PNG", "*.png");
          fp.defaultExtension = "png";
          const stamp = new Date()
            .toISOString()
            .replace(/[:T]/g, "-")
            .slice(0, 19);
          fp.defaultString = `loom-snap-${stamp}.png`;
          const res = await new Promise(r => fp.open(r));
          if (window.closed || !viewCanvas.isConnected) {
            return;
          }
          if (
            (res === Ci.nsIFilePicker.returnOK ||
              res === Ci.nsIFilePicker.returnReplace) &&
            fp.file?.path
          ) {
            let outPath = fp.file.path;
            if (!/\.png$/i.test(outPath)) {
              outPath = `${outPath}.png`;
            }
            const buf = await exportPngBuffer();
            await IOUtils.write(outPath, new Uint8Array(buf));
            showToast(t("snap.savedToast"));
            closeSnapUi();
          }
        } catch (err) {
          console.error("[Loom:snap.save]", err);
          if (!window.closed) {
            showToast(t("snap.errorToast"));
          }
        } finally {
          exportBusy = false;
        }
      };

      const toolButtons = new Map();
      const makeToolBtn = (id, iconName, label) => {
        const btn = el(
          "button",
          {
            type: "button",
            className: `loom-snap-tool${id === activeTool ? " is-active" : ""}`,
            "aria-pressed": String(id === activeTool),
            onClick: () => {
              activeTool = id;
              for (const [k, b] of toolButtons.entries()) {
                const isActive = k === id;
                b.classList.toggle("is-active", isActive);
                b.setAttribute("aria-pressed", String(isActive));
              }
            },
          },
          svgIcon(iconName, 14),
          el("span", {}, label)
        );
        toolButtons.set(id, btn);
        return btn;
      };

      const COLORS = ["#f59e0b", "#ef4444", "#34d399", "#38bdf8", "#f4f6fa"];
      const swatchBtns = [];
      const swatches = el(
        "div",
        { className: "loom-snap-swatches" },
        ...COLORS.map(hex => {
          const sw = el("button", {
            type: "button",
            className: `loom-snap-swatch${hex === activeColor ? " is-active" : ""}`,
            style: { backgroundColor: hex },
            title: hex,
            "aria-label": hex,
            "aria-pressed": String(hex === activeColor),
            onClick: () => {
              activeColor = hex;
              for (const b of swatchBtns) {
                const isActive = b === sw;
                b.classList.toggle("is-active", isActive);
                b.setAttribute("aria-pressed", String(isActive));
              }
            },
          });
          swatchBtns.push(sw);
          return sw;
        })
      );

      undoBtn = el(
        "button",
        {
          type: "button",
          className: "loom-snap-btn",
          disabled: true,
          onClick: undoAnnotation,
        },
        svgIcon("undo", 14),
        el("span", {}, t("snap.undo"))
      );
      clearBtn = el(
        "button",
        {
          type: "button",
          className: "loom-snap-btn",
          disabled: true,
          onClick: clearAnnotations,
        },
        el("span", {}, t("snap.clear"))
      );

      const toolbar = el(
        "div",
        { className: "loom-snap-toolbar" },
        el(
          "div",
          { className: "loom-snap-tools" },
          makeToolBtn("arrow", "arrowUpRight", t("snap.toolArrow")),
          makeToolBtn("rect", "rectTool", t("snap.toolRect")),
          makeToolBtn("highlight", "pen", t("snap.toolHighlight")),
          makeToolBtn("blur", "blurTool", t("snap.toolBlur")),
          swatches
        ),
        el(
          "div",
          { className: "loom-snap-actions" },
          undoBtn,
          clearBtn,
          el(
            "button",
            {
              type: "button",
              className: "loom-snap-btn is-primary",
              onClick: doCopy,
            },
            svgIcon("copy", 14),
            el("span", {}, t("snap.copy"))
          ),
          el(
            "button",
            {
              type: "button",
              className: "loom-snap-btn",
              onClick: doSave,
            },
            svgIcon("download", 14),
            el("span", {}, t("snap.save"))
          ),
          el(
            "button",
            {
              type: "button",
              className: "loom-snap-btn is-icon",
              title: t("snap.close"),
              "aria-label": t("snap.close"),
              onClick: () => closeSnapUi(),
            },
            svgIcon("close", 14)
          )
        )
      );

      activeEditorKeyHandler = ev => {
        const accel = ev.ctrlKey || ev.metaKey;
        if (!accel || ev.altKey) {
          return false;
        }
        const keyLower = ev.key?.toLowerCase();
        const isZ = ev.code === "KeyZ" || keyLower === "z";
        const isY = ev.code === "KeyY" || keyLower === "y";
        const isC = ev.code === "KeyC" || keyLower === "c";
        const isS = ev.code === "KeyS" || keyLower === "s";

        if (isZ && !ev.shiftKey) {
          ev.preventDefault();
          ev.stopPropagation();
          undoAnnotation();
          return true;
        }
        if ((isZ && ev.shiftKey) || (isY && !ev.shiftKey)) {
          ev.preventDefault();
          ev.stopPropagation();
          redoAnnotation();
          return true;
        }
        if (isC && !ev.shiftKey) {
          ev.preventDefault();
          ev.stopPropagation();
          if (!ev.repeat) {
            doCopy();
          }
          return true;
        }
        if (isS && !ev.shiftKey) {
          ev.preventDefault();
          ev.stopPropagation();
          if (!ev.repeat) {
            doSave();
          }
          return true;
        }
        return false;
      };

      snapEditorEl = el(
        "div",
        {
          id: "loom-snap-editor",
          role: "dialog",
          "aria-modal": "true",
          tabindex: "-1",
        },
        toolbar,
        el("div", { className: "loom-snap-stage" }, viewCanvas)
      );
      document.documentElement.appendChild(snapEditorEl);
      render();
      try {
        snapEditorEl.focus({ preventScroll: true });
      } catch { }
    };

    const captureSnap = async (mode = "visible") => {
      closeAppMenu();
      closeExtensionsMenu();
      captureSnapFocusAnchor();
      closeSnapUi({ restoreFocus: false, keepFocusAnchor: true });
      const token = ++snapSessionToken;
      const browser = gBrowser?.selectedBrowser;
      const wg = browser?.browsingContext?.currentWindowGlobal;
      if (!browser || !wg) {
        closeSnapUi();
        showToast(t("snap.errorToast"));
        return;
      }
      const targetBrowser = browser;
      const isCaptureStale = () =>
        token !== snapSessionToken ||
        window.closed ||
        gBrowser?.selectedBrowser !== targetBrowser;

      const zoom = browser.fullZoom || 1;
      const dpr = window.devicePixelRatio || 1;

      if (mode === "visible") {
        snapCaptureInFlight = true;
        try {
          const scale = Math.min(2, dpr * zoom);
          const bmp = await wg.drawSnapshot(null, scale, "rgb(14,15,18)");
          if (isCaptureStale()) {
            bmp?.close?.();
            return;
          }
          const canvas = document.createElementNS(XHTML_NS, "canvas");
          canvas.width = bmp.width;
          canvas.height = bmp.height;
          canvas.getContext("2d").drawImage(bmp, 0, 0);
          bmp.close();
          openSnapEditor(canvas, "visible");
        } catch (err) {
          if (isCaptureStale()) {
            return;
          }
          console.error("[Loom:snap.visible]", err);
          closeSnapUi();
          showToast(t("snap.errorToast"));
        } finally {
          if (token === snapSessionToken) {
            snapCaptureInFlight = false;
          }
        }
        return;
      }

      if (mode === "full") {
        snapCaptureInFlight = true;
        try {
          let metrics = null;
          try {
            metrics = await wg
              .getActor("LoomPageFeatures")
              .sendQuery("LoomPage:GetPageMetrics", {});
          } catch { }
          if (isCaptureStale()) {
            return;
          }
          if (
            !metrics ||
            !(metrics.scrollWidth > 0) ||
            !(metrics.scrollHeight > 0)
          ) {
            await captureSnap("visible");
            return;
          }
          const scale = Math.min(
            1.5,
            metrics.devicePixelRatio || dpr * zoom
          );
          const maxW = Math.min(metrics.scrollWidth, 8192);
          const maxH = Math.min(
            metrics.scrollHeight,
            Math.floor(48000000 / Math.max(1, maxW * scale * scale)),
            14000
          );
          const canvas = document.createElementNS(XHTML_NS, "canvas");
          canvas.width = Math.max(1, Math.floor(maxW * scale));
          canvas.height = Math.max(1, Math.floor(maxH * scale));
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "rgb(14,15,18)";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          const TILE = 1024;
          for (let y = 0; y < maxH; y += TILE) {
            const th = Math.min(TILE, maxH - y);
            for (let x = 0; x < maxW; x += TILE) {
              const tw = Math.min(TILE, maxW - x);
              const rect = new DOMRect(x, y, tw, th);
              const bmp = await wg.drawSnapshot(rect, scale, "rgb(14,15,18)", {
                resetScrollPosition: true,
              });
              if (isCaptureStale()) {
                bmp?.close?.();
                return;
              }
              ctx.drawImage(
                bmp,
                Math.floor(x * scale),
                Math.floor(y * scale)
              );
              bmp.close();
            }
          }
          openSnapEditor(canvas, "full");
        } catch (err) {
          if (isCaptureStale()) {
            return;
          }
          console.error("[Loom:snap.full]", err);
          closeSnapUi();
          showToast(t("snap.errorToast"));
        } finally {
          if (token === snapSessionToken) {
            snapCaptureInFlight = false;
          }
        }
        return;
      }

      if (mode === "region") {
        const brRect = browser.getBoundingClientRect();
        if (!brRect || brRect.width <= 0 || brRect.height <= 0) {
          closeSnapUi();
          showToast(t("snap.errorToast"));
          return;
        }
        snapRegionAC = new AbortController();
        const regionSig = { signal: snapRegionAC.signal };
        const boxEl = el("div", { className: "loom-snap-sel-box", hidden: "true" });
        const dimEl = el("div", { className: "loom-snap-sel-dim", hidden: "true" });
        const hintEl = el("div", { className: "loom-snap-hint" }, t("snap.dragHint"));
        let startX = 0;
        let startY = 0;
        let dragging = false;
        let activePointerId = null;

        snapRegionEl = el(
          "div",
          {
            id: "loom-snap-region-overlay",
            style: {
              left: `${Math.round(brRect.left)}px`,
              top: `${Math.round(brRect.top)}px`,
              width: `${Math.round(brRect.width)}px`,
              height: `${Math.round(brRect.height)}px`,
              overflow: "hidden",
            },
          },
          hintEl,
          boxEl,
          dimEl
        );

        const updateSelectionBox = (curX, curY) => {
          const rx = Math.min(startX, curX);
          const ry = Math.min(startY, curY);
          const rw = Math.abs(curX - startX);
          const rh = Math.abs(curY - startY);
          boxEl.style.left = `${Math.round(rx)}px`;
          boxEl.style.top = `${Math.round(ry)}px`;
          boxEl.style.width = `${Math.round(rw)}px`;
          boxEl.style.height = `${Math.round(rh)}px`;
          dimEl.textContent = `${Math.round(rw)} × ${Math.round(rh)} px`;
          const dimWidth = Math.ceil(dimEl.getBoundingClientRect().width) || 92;
          const maxLeft = Math.max(8, brRect.width - dimWidth - 8);
          const dimLeft = Math.max(8, Math.min(maxLeft, Math.round(rx)));
          const dimTop =
            ry < 36
              ? Math.min(
                Math.max(8, Math.round(brRect.height - 28)),
                Math.round(ry + rh + 8)
              )
              : Math.round(ry - 28);
          dimEl.style.left = `${dimLeft}px`;
          dimEl.style.top = `${dimTop}px`;
          return { rx, ry, rw, rh };
        };

        snapRegionEl.addEventListener(
          "pointerdown",
          ev => {
            if (ev.button !== 0 || activePointerId !== null) {
              return;
            }
            activePointerId = ev.pointerId;
            dragging = true;
            startX = Math.max(
              0,
              Math.min(brRect.width, ev.clientX - brRect.left)
            );
            startY = Math.max(
              0,
              Math.min(brRect.height, ev.clientY - brRect.top)
            );
            snapRegionEl.classList.add("is-dragging");
            hintEl.hidden = true;
            boxEl.hidden = false;
            dimEl.hidden = false;
            updateSelectionBox(startX, startY);
            try {
              snapRegionEl.setPointerCapture?.(ev.pointerId);
            } catch { }
          },
          regionSig
        );

        snapRegionEl.addEventListener(
          "pointermove",
          ev => {
            if (!dragging || ev.pointerId !== activePointerId) {
              return;
            }
            const curX = Math.max(
              0,
              Math.min(brRect.width, ev.clientX - brRect.left)
            );
            const curY = Math.max(
              0,
              Math.min(brRect.height, ev.clientY - brRect.top)
            );
            updateSelectionBox(curX, curY);
          },
          regionSig
        );

        const cancelRegion = ev => {
          if (
            !dragging ||
            (ev?.pointerId !== undefined && ev.pointerId !== activePointerId)
          ) {
            return;
          }
          const pointerId = activePointerId;
          dragging = false;
          activePointerId = null;
          try {
            snapRegionEl?.releasePointerCapture?.(pointerId);
          } catch { }
          closeSnapUi();
        };

        snapRegionEl.addEventListener("pointercancel", cancelRegion, regionSig);
        window.addEventListener("blur", () => closeSnapUi(), regionSig);

        snapRegionEl.addEventListener(
          "pointerup",
          async ev => {
            if (!dragging || ev.pointerId !== activePointerId) {
              return;
            }
            const pointerId = activePointerId;
            dragging = false;
            activePointerId = null;
            try {
              snapRegionEl?.releasePointerCapture?.(pointerId);
            } catch { }
            const curX = Math.max(
              0,
              Math.min(brRect.width, ev.clientX - brRect.left)
            );
            const curY = Math.max(
              0,
              Math.min(brRect.height, ev.clientY - brRect.top)
            );
            const { rx, ry, rw, rh } = updateSelectionBox(curX, curY);
            if (rw < 12 || rh < 12) {
              closeSnapUi();
              return;
            }
            if (snapRegionAC) {
              try {
                snapRegionAC.abort();
              } catch { }
              snapRegionAC = null;
            }
            if (snapRegionEl) {
              snapRegionEl.remove();
              snapRegionEl = null;
            }
            snapCaptureInFlight = true;
            try {
              const curZoom = targetBrowser.fullZoom || 1;
              const scale = Math.min(2, (window.devicePixelRatio || 1) * curZoom);
              const bmp = await wg.drawSnapshot(
                new DOMRect(
                  rx / curZoom,
                  ry / curZoom,
                  rw / curZoom,
                  rh / curZoom
                ),
                scale,
                "rgb(14,15,18)",
                { drawView: true }
              );
              if (isCaptureStale()) {
                bmp?.close?.();
                return;
              }
              const canvas = document.createElementNS(XHTML_NS, "canvas");
              canvas.width = bmp.width;
              canvas.height = bmp.height;
              canvas.getContext("2d").drawImage(bmp, 0, 0);
              bmp.close();
              openSnapEditor(canvas, "region");
            } catch (err) {
              if (isCaptureStale()) {
                return;
              }
              console.error("[Loom:snap.region]", err);
              closeSnapUi();
              showToast(t("snap.errorToast"));
            } finally {
              if (token === snapSessionToken) {
                snapCaptureInFlight = false;
              }
            }
          },
          regionSig
        );

        document.documentElement.appendChild(snapRegionEl);
      }
    };

    const openSnapPicker = () => {
      if (snapPickerEl || snapRegionEl || snapEditorEl || snapCaptureInFlight) {
        closeSnapUi();
        return;
      }
      closeAppMenu();
      closeExtensionsMenu();
      captureSnapFocusAnchor();
      snapPickerAC = new AbortController();
      const pickerSig = { signal: snapPickerAC.signal };
      const makePickBtn = (iconName, label, mode) =>
        el(
          "button",
          {
            type: "button",
            className: "loom-snap-pick-btn",
            onClick: () => captureSnap(mode),
          },
          svgIcon(iconName, 15),
          el("span", {}, label)
        );
      snapPickerEl = el(
        "div",
        { id: "loom-snap-picker", role: "toolbar", tabindex: "-1" },
        makePickBtn("rectTool", t("snap.pickRegion"), "region"),
        makePickBtn("camera", t("snap.pickVisible"), "visible"),
        makePickBtn("layers", t("snap.pickFull"), "full"),
        el(
          "button",
          {
            type: "button",
            className: "loom-snap-pick-btn is-cancel",
            onClick: () => closeSnapUi(),
          },
          svgIcon("close", 14),
          el("span", {}, t("snap.pickCancel"))
        )
      );
      document.documentElement.appendChild(snapPickerEl);
      const firstPickBtn = snapPickerEl.querySelector(".loom-snap-pick-btn");
      try {
        (firstPickBtn || snapPickerEl).focus({ preventScroll: true });
      } catch { }
      window.addEventListener("blur", () => closeSnapUi(), pickerSig);
      window.addEventListener(
        "mousedown",
        ev => {
          if (snapPickerEl && !snapPickerEl.contains(ev.target)) {
            closeSnapUi();
          }
        },
        { capture: true, signal: snapPickerAC.signal }
      );
    };

    // =========================================================================
    // 18. Live Tab Hover Preview Card (#loom-tab-preview) & Smart Tab Cleaner
    // =========================================================================
    let PageThumbsMod = null;
    try {
      PageThumbsMod = ChromeUtils.importESModule(
        "resource://gre/modules/PageThumbs.sys.mjs"
      ).PageThumbs;
    } catch { }

    const tabThumbCache = new Map();
    const MAX_THUMB_CACHE = 24;
    let tabPreviewEl = null;
    let tabPreviewTimer = null;
    let tabPreviewActiveTab = null;

    const cacheTabThumbnail = async tab => {
      if (!PageThumbsMod || !tab?.linkedBrowser || tab.hasAttribute("pending")) {
        return "";
      }
      const key = tab.linkedPanel || tab.linkedBrowser.currentURI?.spec || "";
      if (!key) {
        return "";
      }
      try {
        const uri = tab.linkedBrowser.currentURI?.spec || "";
        if (!/^https?:\/\//i.test(uri)) {
          return "";
        }
        const c = document.createElementNS(XHTML_NS, "canvas");
        c.width = 520;
        c.height = 292;
        const ok = await PageThumbsMod.captureTabPreviewThumbnail(
          tab.linkedBrowser,
          c
        );
        if (!ok) {
          return "";
        }
        const dataUrl = c.toDataURL("image/jpeg", 0.78);
        if (tabThumbCache.size >= MAX_THUMB_CACHE) {
          const oldest = tabThumbCache.keys().next().value;
          tabThumbCache.delete(oldest);
        }
        tabThumbCache.set(key, dataUrl);
        return dataUrl;
      } catch {
        return "";
      }
    };

    const hideTabPreview = () => {
      if (tabPreviewTimer) {
        window.clearTimeout(tabPreviewTimer);
        tabPreviewTimer = null;
      }
      tabPreviewActiveTab = null;
      if (tabPreviewEl) {
        tabPreviewEl.remove();
        tabPreviewEl = null;
      }
    };

    const showTabPreviewForTab = async tab => {
      if (
        !tab ||
        !tab.isConnected ||
        tab.closing ||
        !getPref("loom.ui.tabHoverPreview.enabled", "bool", true)
      ) {
        hideTabPreview();
        return;
      }
      tabPreviewActiveTab = tab;
      const title = String(tab.label || "Loom");
      const spec = tab.linkedBrowser?.currentURI?.spec || "";
      let host = "";
      try {
        const u = new URL(spec);
        host = u.hostname ? u.hostname.replace(/^www\./, "") : spec;
      } catch {
        host = spec;
      }
      const isDiscarded =
        tab.hasAttribute("pending") ||
        (tab.linkedBrowser && !tab.linkedBrowser.browsingContext);
      const isPlaying = tab.hasAttribute("soundplaying");
      const isMuted = tab.hasAttribute("muted");
      const isSelected = tab.selected;

      const thumbImg = el("img", {
        className: "loom-tp-img",
        alt: "",
        hidden: "true",
      });
      const thumbFallback = el(
        "div",
        { className: "loom-tp-fallback" },
        el("span", { className: "loom-tp-fallback-host" }, host || "Loom")
      );
      const key = tab.linkedPanel || spec;
      const cached = tabThumbCache.get(key);
      if (cached) {
        thumbImg.src = cached;
        thumbImg.hidden = false;
        thumbFallback.hidden = true;
      }

      const badges = [];
      if (isSelected) {
        badges.push(el("span", { className: "loom-tp-chip is-active" }, t("tabPreview.active")));
      }
      if (isDiscarded) {
        badges.push(el("span", { className: "loom-tp-chip is-sleep" }, t("tabPreview.sleeping")));
      }
      if (isMuted) {
        badges.push(el("span", { className: "loom-tp-chip is-muted" }, t("tabPreview.muted")));
      } else if (isPlaying) {
        badges.push(el("span", { className: "loom-tp-chip is-audio" }, t("tabPreview.playing")));
      }

      const iconSrc = tab.getAttribute("image") || "";
      const card = el(
        "div",
        { id: "loom-tab-preview", role: "tooltip" },
        el("div", { className: "loom-tp-thumb" }, thumbImg, thumbFallback),
        el(
          "div",
          { className: "loom-tp-meta" },
          el(
            "div",
            { className: "loom-tp-title-row" },
            iconSrc
              ? el("img", { className: "loom-tp-fav", src: iconSrc, alt: "" })
              : null,
            el("div", { className: "loom-tp-title" }, title)
          ),
          el("div", { className: "loom-tp-host" }, host),
          badges.length
            ? el("div", { className: "loom-tp-chips" }, ...badges)
            : null
        )
      );

      if (tabPreviewEl) {
        tabPreviewEl.remove();
      }
      tabPreviewEl = card;
      document.documentElement.appendChild(card);

      // Position card cleanly beside vertical sidebar or below horizontal tab
      const tabRect = tab.getBoundingClientRect();
      const cardW = 264;
      const cardH = card.getBoundingClientRect().height || 226;
      const horizontal = document.documentElement.hasAttribute(
        "loom-horizontal-tabs"
      );
      let left = 0;
      let top = 0;
      if (horizontal) {
        left = Math.max(
          10,
          Math.min(tabRect.left, window.innerWidth - cardW - 10)
        );
        top = Math.min(window.innerHeight - cardH - 12, tabRect.bottom + 8);
      } else {
        const sidebarRight = !getPref("sidebar.position_start", "bool", true);
        left = sidebarRight
          ? Math.max(10, tabRect.left - cardW - 12)
          : Math.min(window.innerWidth - cardW - 10, tabRect.right + 12);
        top = Math.max(
          44,
          Math.min(tabRect.top - 8, window.innerHeight - cardH - 14)
        );
      }
      card.style.left = `${Math.round(left)}px`;
      card.style.top = `${Math.round(top)}px`;

      // Capture live thumbnail asynchronously if tab is awake
      if (!isDiscarded && /^https?:\/\//i.test(spec)) {
        const fresh = await cacheTabThumbnail(tab);
        if (fresh && tabPreviewActiveTab === tab && thumbImg.isConnected) {
          thumbImg.src = fresh;
          thumbImg.hidden = false;
          thumbFallback.hidden = true;
        }
      }
    };

    const closeDuplicateTabs = () => {
      if (!gBrowser) {
        return 0;
      }
      const tabs = [...gBrowser.tabs].filter(
        tab => !tab.closing && !tab.hidden && !tab.pinned
      );
      const groups = new Map();
      for (const tab of tabs) {
        const spec = tab.linkedBrowser?.currentURI?.spec || "";
        if (!/^https?:\/\//i.test(spec)) {
          continue;
        }
        let canon = spec;
        try {
          const u = new URL(spec);
          canon = `${u.origin}${u.pathname.replace(/\/+$/, "")}${u.search}${u.hash}`;
        } catch { }
        if (!groups.has(canon)) {
          groups.set(canon, []);
        }
        groups.get(canon).push(tab);
      }
      const toClose = [];
      for (const list of groups.values()) {
        if (list.length < 2) {
          continue;
        }
        // Prefer keeping selected, audible, or first tab
        const keep =
          list.find(tItem => tItem.selected) ||
          list.find(tItem => tItem.hasAttribute("soundplaying")) ||
          list[0];
        for (const tItem of list) {
          if (tItem !== keep) {
            toClose.push(tItem);
          }
        }
      }
      for (const tItem of toClose) {
        try {
          gBrowser.removeTab(tItem);
        } catch { }
      }
      showToast(
        toClose.length > 0
          ? t("tabCleaner.dupesClosed", { count: toClose.length })
          : t("tabCleaner.noDupes")
      );
      return toClose.length;
    };

    const groupTabsByDomain = () => {
      if (!gBrowser) {
        return false;
      }
      const allTabs = [...gBrowser.tabs];
      const pinnedCount = allTabs.filter(tItem => tItem.pinned).length;
      const movable = allTabs.filter(
        tItem => !tItem.pinned && !tItem.hidden && !tItem.closing
      );
      if (movable.length < 2) {
        return false;
      }
      const domainOrder = [];
      const buckets = new Map();
      for (const tab of movable) {
        const spec = tab.linkedBrowser?.currentURI?.spec || "";
        let key = "~other";
        try {
          const u = new URL(spec);
          if (u.hostname) {
            key = u.hostname.replace(/^www\./, "").toLowerCase();
          }
        } catch { }
        if (!buckets.has(key)) {
          buckets.set(key, []);
          domainOrder.push(key);
        }
        buckets.get(key).push(tab);
      }
      let targetIdx = pinnedCount;
      for (const key of domainOrder) {
        for (const tab of buckets.get(key)) {
          try {
            gBrowser.moveTabTo(tab, { tabIndex: targetIdx });
          } catch {
            try {
              gBrowser.moveTabTo(tab, targetIdx);
            } catch { }
          }
          targetIdx += 1;
        }
      }
      showToast(t("tabCleaner.groupedToast"));
      return true;
    };

    // Expose new APIs on window.LoomBrowser
    window.LoomBrowser.resetExternalTheme = () => {
      const changed = ensureCleanLoomTheme({ force: true });
      showToast(t("sync.themeResetToast"));
      return changed;
    };
    window.LoomBrowser.toggleSiteDarkMode = () =>
      safeRun("api.toggleSiteDarkMode", () => toggleSiteDarkMode());
    window.LoomBrowser.openSnapPicker = () =>
      safeRun("api.openSnapPicker", openSnapPicker);
    window.LoomBrowser.captureSnap = mode =>
      safeRun("api.captureSnap", () => captureSnap(mode));
    window.LoomBrowser.closeDuplicateTabs = () =>
      safeRun("api.closeDuplicateTabs", closeDuplicateTabs, 0);
    window.LoomBrowser.groupTabsByDomain = () =>
      safeRun("api.groupTabsByDomain", groupTabsByDomain, false);
    window.LoomBrowser.onSelection = (browserOrData, maybeData) =>
      safeRun("api.pageSelection", () => {
        if (maybeData !== undefined) {
          return handlePageSelection(browserOrData, maybeData);
        }
        return handlePageSelection(gBrowser?.selectedBrowser, browserOrData);
      });
    window.LoomBrowser.onSelectionClear = browser =>
      safeRun("api.hideSelectionBar", () => {
        if (!browser || browser === gBrowser?.selectedBrowser) {
          hideSelectionBar();
        }
      });
    window.LoomBrowser.onWebEditableFocus = (browser, editable, frameId = 0) =>
      safeRun("api.webEditableFocus", () => {
        if (!browser) {
          return;
        }
        const fid = Number.isFinite(Number(frameId)) ? Number(frameId) : 0;
        let frames = browserEditableFocusMap.get(browser);
        if (editable) {
          if (!frames) {
            frames = new Set();
            browserEditableFocusMap.set(browser, frames);
          }
          frames.add(fid);
        } else if (frames) {
          frames.delete(fid);
          if (frames.size === 0) {
            browserEditableFocusMap.delete(browser);
          }
        }
      });
    // =========================================================================
    // 18. Modular Texture Pack Chrome Runtime (Dynamic CSS, Effects & Quick Toggle)
    // =========================================================================
    const activeChromePackControllers = new Map();
    const activeChromePackButtons = new Map();
    const activeChromePackAttrs = new Map();

    const readWinterChromeOptions = () => ({
      ornaments: getPref("loom.winter.ornaments", "bool", true),
      ornamentStyle: getPref("loom.winter.ornamentStyle", "string", "classic"),
      ornamentLength: getPref("loom.winter.ornamentLength", "string", "medium"),
      snowDensity: getPref("loom.winter.snowDensity", "string", "normal"),
      aurora: getPref("loom.winter.aurora", "bool", true),
    });

    const syncChromePackOptions = () => {
      const root = document.documentElement;
      const packs = _loomPacks.getRuntimeSnapshot();
      const opts = readWinterChromeOptions();

      for (const pack of packs) {
        const qt = pack.modules?.chrome?.quickToggle;
        const chromeModePref = qt?.pref || "loom.winter.chromeMode";
        const chromeOn = getPref(chromeModePref, "bool", true);
        const ctrl = activeChromePackControllers.get(pack.id);
        if (ctrl) {
          try {
            ctrl.setOptions?.(opts);
            ctrl.setEnabled?.(chromeOn);
          } catch {}
        }
        const btn = activeChromePackButtons.get(pack.id);
        if (btn) {
          btn.classList.toggle("is-active", chromeOn);
          btn.setAttribute("aria-pressed", String(chromeOn));
        }
        if (pack.id === "edap.winter-edition-2026" || pack.preferences?.namespace === "loom.winter.") {
          root.setAttribute("data-loom-winter", chromeOn ? "true" : "false");
          root.setAttribute("data-loom-winter-aurora", opts.aurora ? "true" : "false");
          root.setAttribute("data-loom-winter-ornaments", opts.ornaments ? "true" : "false");
          root.setAttribute("data-loom-winter-style", opts.ornamentStyle || "classic");
        }
      }
    };

    const notifyNewTabPacksChanged = () => {
      try {
        for (const tab of gBrowser?.tabs || []) {
          const br = tab.linkedBrowser;
          const spec = br?.currentURI?.spec || "";
          if (spec.startsWith("about:newtab") || spec.startsWith("about:home")) {
            try {
              const actor = br?.browsingContext?.currentWindowGlobal?.getActor("AboutNewTab");
              actor?.sendAsyncMessage("ActivityStream:MainToContent", {
                type: "LOOM_PACKS_SYNC",
              });
            } catch {}
          }
        }
      } catch {}
    };

    const destroyChromePack = (packId, extraRemoveAttrs = []) => {
      const ctrl = activeChromePackControllers.get(packId);
      if (ctrl) {
        try {
          ctrl.destroy?.();
        } catch {}
        activeChromePackControllers.delete(packId);
      }
      const btn = activeChromePackButtons.get(packId);
      if (btn) {
        try {
          btn.remove();
        } catch {}
        activeChromePackButtons.delete(packId);
      }
      const attrs = new Set([
        ...(activeChromePackAttrs.get(packId) || []),
        ...(Array.isArray(extraRemoveAttrs) ? extraRemoveAttrs : []),
      ]);
      for (const attr of attrs) {
        try {
          document.documentElement.removeAttribute(attr);
        } catch {}
      }
      activeChromePackAttrs.delete(packId);
    };

    const destroyAllChromePacks = () => {
      for (const packId of Array.from(activeChromePackControllers.keys())) {
        destroyChromePack(packId);
      }
      for (const packId of Array.from(activeChromePackButtons.keys())) {
        destroyChromePack(packId);
      }
      for (const link of Array.from(
        document.querySelectorAll('link[data-loom-pack="chrome"]')
      )) {
        try {
          link.remove();
        } catch {}
      }
    };

    const syncActiveChromePacks = async () => {
      if (window.closed) {
        return;
      }
      let packs = _loomPacks.getRuntimeSnapshot();
      if (!packs.length && _loomPacks.getEnabledIds().length) {
        packs = await _loomPacks.rebuildRuntimeSnapshot();
      }
      const activeIds = new Set(packs.map(p => p.id));

      // 1. Destroy controllers & buttons for packs no longer enabled
      for (const pid of Array.from(activeChromePackControllers.keys())) {
        if (!activeIds.has(pid)) {
          destroyChromePack(pid);
        }
      }
      for (const pid of Array.from(activeChromePackButtons.keys())) {
        if (!activeIds.has(pid)) {
          destroyChromePack(pid);
        }
      }

      // 2. Sync dynamic chrome CSS stylesheets
      const desiredCss = new Set();
      for (const pack of packs) {
        for (const href of pack.styles?.chrome || []) {
          desiredCss.add(href);
        }
      }
      for (const link of Array.from(
        document.querySelectorAll('link[data-loom-pack="chrome"]')
      )) {
        const href = link.getAttribute("href") || "";
        if (!desiredCss.has(href)) {
          link.remove();
        } else {
          desiredCss.delete(href);
        }
      }
      const head = document.head || document.documentElement;
      for (const href of desiredCss) {
        const link = document.createElementNS(XHTML_NS, "link");
        link.setAttribute("rel", "stylesheet");
        link.setAttribute("href", href);
        link.setAttribute("data-loom-pack", "chrome");
        head.appendChild(link);
      }

      // 3. Instantiate chrome effect controllers & quick toggle buttons for newly enabled packs
      const utilActionsEl = utilityRowEl?.querySelector(".loom-util-actions");
      for (const pack of packs) {
        activeChromePackAttrs.set(
          pack.id,
          Array.isArray(pack.uninstall?.removeRootAttributes)
            ? pack.uninstall.removeRootAttributes
            : []
        );

        const modSpec = pack.modules?.chrome;
        if (modSpec?.entryUri && !activeChromePackControllers.has(pack.id)) {
          try {
            const mod = await import(modSpec.entryUri);
            if (window.closed || !_loomPacks.isPackEnabled(pack.id)) {
              continue;
            }
            const factory = mod[modSpec.export || "createChromeWinterController"];
            if (typeof factory === "function") {
              const ctrl = factory({
                window,
                document,
                Services,
                getPref,
              });
              activeChromePackControllers.set(pack.id, ctrl);
            }
          } catch (err) {
            console.error(`[LoomPack:chrome:${pack.id}]`, err);
          }
        }

        const qt = modSpec?.quickToggle;
        if (qt && utilActionsEl && !activeChromePackButtons.has(pack.id)) {
          const qtPref = qt.pref || "loom.winter.chromeMode";
          const qtBtn = el(
            "button",
            {
              type: "button",
              className: "loom-util-btn loom-pack-quick-toggle",
              "data-loom-pack-id": pack.id,
              title: "Winter Mode",
              "aria-label": "Winter Mode",
              onClick: e => {
                e.stopPropagation();
                const cur = getPref(qtPref, "bool", true);
                try {
                  Services.prefs.setBoolPref(qtPref, !cur);
                } catch {}
                syncChromePackOptions();
              },
            },
            svgIcon(qt.icon || "snowflake", 13)
          );
          utilActionsEl.prepend(qtBtn);
          activeChromePackButtons.set(pack.id, qtBtn);
        }
      }

      syncChromePackOptions();
    };

    window.LoomBrowser._handlePageSelection = window.LoomBrowser.onSelection;
    window.LoomBrowser._hideSelectionBar = window.LoomBrowser.onSelectionClear;

    safeRun("syncLocale", syncLoomLocalePref);
    safeRun("cleanTheme", ensureCleanLoomTheme);
    safeRun("minimalTheme", applyMinimalThemePrefs);
    safeRun("startupAnim", () => playStartupAnimation());
    safeRun("mountSidebarTopDock", mountSidebarTopDock);
    safeRun("mountRamPill", mountRamPill);
    safeRun("mountMediaDock", mountMediaDock);
    safeRun("mountFocusEdges", mountFocusEdges);
    safeRun("mountTabContextSpaceMenu", mountTabContextSpaceMenu);
    safeRun("mountLoomToolbarMenus", mountLoomToolbarMenus);
    safeRun("mountUpdateButton", mountUpdateButton);
    safeRun("mountDarkModeButton", mountDarkModeButton);
    safeRun("mountLoomContextMenus", mountLoomContextMenus);
    safeRun("applyAllPrefs", () => applyAllPrefs());
    safeRun("syncActiveChromePacks", () => {
      syncActiveChromePacks().catch(err =>
        console.error("[Loom:syncActiveChromePacks]", err)
      );
    });

    const triggerPostInstallOnboarding = async () => {
      let forceFromInstaller = false;
      try {
        if (Services.env.get("LOOM_SHOW_ONBOARDING") === "1") {
          forceFromInstaller = true;
          Services.env.set("LOOM_SHOW_ONBOARDING", "");
        }
      } catch { }
      try {
        const greDir = Services.dirsvc.get("GreD", Ci.nsIFile)?.path;
        if (greDir) {
          const markerPath = PathUtils.join(greDir, ".loom-show-onboarding");
          if (await IOUtils.exists(markerPath)) {
            try {
              await IOUtils.remove(markerPath, { ignoreAbsent: true });
              forceFromInstaller = true;
            } catch { }
          }
        }
      } catch { }

      if (window.closed) {
        return;
      }
      if (forceFromInstaller || !getPref("loom.onboarding.completed", "bool", false)) {
        const delay = getPref("loom.ui.startupAnimation.enabled", "bool", true)
          ? 1120
          : 220;
        onboardingTimer = window.setTimeout(() => {
          onboardingTimer = null;
          if (!window.closed) {
            safeRun("onboardingAuto", () =>
              openOnboarding({ force: forceFromInstaller })
            );
          }
        }, delay);
      }
    };
    triggerPostInstallOnboarding().catch(err =>
      console.error("[Loom:onboardingTrigger]", err)
    );

    const tc = gBrowser.tabContainer;
    const sig = { signal: lifecycleAC.signal };

    // Loom 60 FPS GPU Fullscreen Transitions (Top Layer via popover="manual"):
    //   - F11 (browser fullscreen): #1 Aperture Frame Expand
    //   - Video / DOM fullscreen:   #4 Aperture + Cinema Vignette + Pill
    const rootElFs = document.documentElement;
    let lastInFs = Boolean(rootElFs?.hasAttribute("inFullscreen"));
    let lastWasDomFs = Boolean(rootElFs?.hasAttribute("inDOMFullscreen"));
    let fsCleanupTimer = null;
    let fsDebounceTimer = null;
    let fsAnims = [];

    const clearFsFx = () => {
      if (fsCleanupTimer) {
        window.clearTimeout(fsCleanupTimer);
        fsCleanupTimer = null;
      }
      for (const a of fsAnims) {
        try {
          a.cancel();
        } catch { }
      }
      fsAnims = [];
      const existing = document.getElementById("loom-fs-fx");
      if (existing) {
        try {
          if (typeof existing.hidePopover === "function") {
            existing.hidePopover();
          }
        } catch { }
        existing.remove();
      }
    };

    const playFullscreenTransition = (isDomFs, entering) => {
      safeRun("fullscreenTransition", () => {
        if (!getPref("loom.ui.fullscreenTransition.enabled", "bool", true)) {
          return;
        }
        if (isMotionReduced()) {
          return;
        }
        clearFsFx();

        const blackEl = el("div", { className: "loom-fs-black" });
        const vigEl = el("div", { className: "loom-fs-vignette" });
        const apertureEl = el(
          "div",
          { className: "loom-fs-aperture" },
          el("span", { className: "loom-fs-corner tl" }),
          el("span", { className: "loom-fs-corner tr" }),
          el("span", { className: "loom-fs-corner bl" }),
          el("span", { className: "loom-fs-corner br" })
        );
        const pillEl = el(
          "div",
          { className: "loom-fs-pill" },
          el("span", { className: "loom-fs-pill-dot" }),
          el("span", {}, t("chrome.fsPill"))
        );
        const fxHost = el(
          "div",
          {
            id: "loom-fs-fx",
            className: "is-active",
            popover: "manual",
            "aria-hidden": "true",
          },
          blackEl,
          vigEl,
          apertureEl,
          pillEl
        );
        (document.body || rootElFs)?.appendChild(fxHost);
        // Promote into Top Layer so overlay paints ABOVE :fullscreen video <browser>
        try {
          if (typeof fxHost.showPopover === "function") {
            fxHost.showPopover();
          }
        } catch { }

        const easeOut = "cubic-bezier(0.22, 1, 0.36, 1)";
        const runFs = (node, frames, opts) => {
          try {
            if (node?.animate) {
              fsAnims.push(node.animate(frames, { fill: "none", ...opts }));
            }
          } catch { }
        };

        const deck = document.getElementById("browser");

        if (isDomFs) {
          // #4 Aperture + Cinema Mix for video / DOM fullscreen
          runFs(
            vigEl,
            [
              { opacity: 0, transform: "scale(1.06)", offset: 0 },
              { opacity: 0.94, transform: "scale(1)", offset: 0.28 },
              { opacity: 0.88, transform: "scale(1)", offset: 0.52 },
              { opacity: 0, transform: "scale(1.03)", offset: 1 },
            ],
            { duration: 680, easing: easeOut }
          );
          runFs(
            apertureEl,
            entering
              ? [
                { opacity: 0, transform: "scale(0.8)", offset: 0 },
                { opacity: 1, transform: "scale(0.96)", offset: 0.34 },
                { opacity: 1, transform: "scale(0.99)", offset: 0.58 },
                { opacity: 0, transform: "scale(1.04)", offset: 1 },
              ]
              : [
                { opacity: 0, transform: "scale(1.04)", offset: 0 },
                { opacity: 0.95, transform: "scale(0.95)", offset: 0.34 },
                { opacity: 0, transform: "scale(0.82)", offset: 1 },
              ],
            { duration: 680, easing: easeOut }
          );
          if (deck) {
            runFs(
              deck,
              [
                {
                  transform: entering ? "scale(0.975)" : "scale(1.015)",
                  opacity: 0.78,
                },
                { transform: "scale(1)", opacity: 1 },
              ],
              { duration: 480, easing: easeOut }
            );
          }
          if (entering) {
            runFs(
              pillEl,
              [
                {
                  opacity: 0,
                  transform: "translateX(-50%) translateY(-10px)",
                  offset: 0,
                },
                {
                  opacity: 1,
                  transform: "translateX(-50%) translateY(0)",
                  offset: 0.14,
                },
                {
                  opacity: 1,
                  transform: "translateX(-50%) translateY(0)",
                  offset: 0.8,
                },
                {
                  opacity: 0,
                  transform: "translateX(-50%) translateY(-6px)",
                  offset: 1,
                },
              ],
              { duration: 1850, delay: 140, easing: easeOut }
            );
          }
          fsCleanupTimer = window.setTimeout(
            clearFsFx,
            entering ? 2050 : 740
          );
        } else {
          // #1 Aperture Frame Expand for F11 browser fullscreen
          runFs(
            blackEl,
            [
              { opacity: 0, offset: 0 },
              { opacity: 0.8, offset: 0.28 },
              { opacity: 0.72, offset: 0.48 },
              { opacity: 0, offset: 1 },
            ],
            { duration: 620, easing: easeOut }
          );
          runFs(
            apertureEl,
            entering
              ? [
                { opacity: 0, transform: "scale(0.8)", offset: 0 },
                { opacity: 1, transform: "scale(0.96)", offset: 0.34 },
                { opacity: 1, transform: "scale(0.99)", offset: 0.56 },
                { opacity: 0, transform: "scale(1.04)", offset: 1 },
              ]
              : [
                { opacity: 0, transform: "scale(1.04)", offset: 0 },
                { opacity: 0.95, transform: "scale(0.95)", offset: 0.34 },
                { opacity: 0, transform: "scale(0.84)", offset: 1 },
              ],
            { duration: 640, easing: easeOut }
          );
          if (deck) {
            runFs(
              deck,
              [
                {
                  transform: entering ? "scale(0.975)" : "scale(1.02)",
                  opacity: 0.8,
                },
                { transform: "scale(1)", opacity: 1 },
              ],
              { duration: 460, easing: easeOut }
            );
          }
          fsCleanupTimer = window.setTimeout(clearFsFx, 700);
        }
      });
    };

    const scheduleFsCheck = () => {
      if (fsDebounceTimer) {
        window.clearTimeout(fsDebounceTimer);
      }
      // Wait 110ms so KDE/Wayland finishes resizing the window and Gecko finishes
      // promoting :fullscreen into the Top Layer before we show our Top-Layer popover
      fsDebounceTimer = window.setTimeout(() => {
        fsDebounceTimer = null;
        if (window.closed || !rootElFs) {
          return;
        }
        const nowInFs = rootElFs.hasAttribute("inFullscreen");
        const nowDomFs = rootElFs.hasAttribute("inDOMFullscreen");
        if (nowInFs !== lastInFs) {
          const useDomMode = nowInFs ? nowDomFs : lastWasDomFs;
          lastInFs = nowInFs;
          lastWasDomFs = nowDomFs;
          playFullscreenTransition(useDomMode, nowInFs);
        } else if (nowDomFs !== lastWasDomFs) {
          lastWasDomFs = nowDomFs;
          if (nowInFs && nowDomFs) {
            playFullscreenTransition(true, true);
          }
        }
      }, 110);
    };

    const fsAttrObserver = rootElFs
      ? new MutationObserver(scheduleFsCheck)
      : null;
    if (fsAttrObserver && rootElFs) {
      fsAttrObserver.observe(rootElFs, {
        attributes: true,
        attributeFilter: ["inFullscreen", "inDOMFullscreen"],
      });
      window.addEventListener(
        "unload",
        () => {
          if (fsDebounceTimer) {
            window.clearTimeout(fsDebounceTimer);
            fsDebounceTimer = null;
          }
          try {
            fsAttrObserver.disconnect();
          } catch { }
          clearFsFx();
        },
        { once: true }
      );
    }

    const onTabOpen = event => {
      safeRun("onTabOpen", () => {
        const tab = event.target;
        if (tab && !tab.hasAttribute("loom-space")) {
          restoreTabSpaceFromSession(tab);
        }
        scheduleTabStatsUpdate();
        scheduleMediaDockUpdate();
      });
    };

    const onTabRestored = event => {
      safeRun("onTabRestored", () => {
        const tab = event.target;
        if (tab) {
          restoreTabSpaceFromSession(tab);
          scheduleSpaceSync();
        }
        scheduleTabStatsUpdate();
      });
    };

    const onTabSelect = () => {
      safeRun("onTabSelect", () => {
        const selected = gBrowser.selectedTab;
        if (
          !isSyncingSpaces &&
          selected &&
          !isTabGlobalPinned(selected) &&
          hotPrefs.spaces
        ) {
          const targetSpace = getTabSpace(selected);
          if (targetSpace !== activeSpaceId) {
            activeSpaceId = targetSpace;
            try {
              window.SessionStore?.setCustomWindowValue?.(
                window,
                "loom-active-space",
                activeSpaceId
              );
              Services.prefs.setStringPref("loom.spaces.active", activeSpaceId);
            } catch { }
            syncSpaceTabsVisibility();
          }
        }

        updateAmbientForActiveTab();
        scheduleTabStatsUpdate();
        scheduleMediaDockUpdate();
        refreshDevKitContext();
      });
    };

    const onTabClose = event => {
      safeRun("onTabClose", () => {
        const closedTab = event.target;
        const closedBrowser = closedTab?.linkedBrowser;
        if (closedBrowser) {
          browserEditableFocusMap.delete(closedBrowser);
          browserLastUrlMap.delete(closedBrowser);
        }
        if (
          !isSyncingSpaces &&
          closedTab &&
          hotPrefs.spaces &&
          getTabSpace(closedTab) === activeSpaceId
        ) {
          const remainingInSpace = [...gBrowser.tabs].some(
            t =>
              t !== closedTab &&
              !t.closing &&
              (isTabGlobalPinned(t) || getTabSpace(t) === activeSpaceId)
          );
          const totalRemaining = [...gBrowser.tabs].filter(
            t => t !== closedTab && !t.closing
          ).length;
          if (!remainingInSpace && totalRemaining > 0) {
            window.queueMicrotask(() => {
              safeRun("onTabClose.recover", () => {
                if (!window.closed && window.gBrowser) {
                  const hasVisible = [...window.gBrowser.tabs].some(
                    t =>
                      !t.closing &&
                      (isTabGlobalPinned(t) || getTabSpace(t) === activeSpaceId)
                  );
                  if (!hasVisible) {
                    const fresh = openNewTabInSpace(activeSpaceId);
                    if (fresh) {
                      window.gBrowser.selectedTab = fresh;
                    }
                    syncSpaceTabsVisibility();
                  }
                }
              });
            });
          }
        }
        scheduleTabStatsUpdate();
        scheduleMediaDockUpdate();
      });
    };

    const syncTabAudioEqualizer = tab => {
      if (!tab || tab.closing) {
        return;
      }
      const isPlaying = tab.hasAttribute("soundplaying");
      const isMuted = tab.hasAttribute("muted");
      const active = isPlaying || isMuted;
      let btn = tab.querySelector(".loom-tab-eq");
      if (!active) {
        if (btn) {
          btn.hidden = true;
        }
        return;
      }
      if (!btn) {
        const content = tab.querySelector(".tab-content");
        if (!content) {
          return;
        }
        btn = el(
          "button",
          {
            type: "button",
            className: "loom-tab-eq",
          },
          el(
            "span",
            { className: "loom-eq-bars", "aria-hidden": "true" },
            el("span", { className: "loom-eq-bar b1" }),
            el("span", { className: "loom-eq-bar b2" }),
            el("span", { className: "loom-eq-bar b3" })
          ),
          el("span", { className: "loom-eq-slash", "aria-hidden": "true" })
        );
        btn.addEventListener("pointerdown", e => {
          e.stopPropagation();
        });
        btn.addEventListener("click", e => {
          e.preventDefault();
          e.stopPropagation();
          try {
            tab.toggleMuteAudio();
          } catch { }
        });
        const closeBtn = content.querySelector(".tab-close-button");
        if (closeBtn) {
          content.insertBefore(btn, closeBtn);
        } else {
          content.appendChild(btn);
        }
      }
      const label = isMuted ? t("chrome.mediaUnmute") : t("chrome.mediaMute");
      btn.setAttribute("title", label);
      btn.setAttribute("aria-label", label);
      btn.hidden = false;
    };

    for (const existingTab of gBrowser.tabs) {
      safeRun("initTabEq", () => syncTabAudioEqualizer(existingTab));
    }

    const onTabAttrModified = event => {
      safeRun("onTabAttrModified", () => {
        const changed = event.detail?.changed;
        if (!changed) {
          return;
        }
        if (event.target === gBrowser.selectedTab && changed.includes("image")) {
          updateAmbientForActiveTab();
        }
        if (
          changed.includes("discarded") ||
          changed.includes("pending") ||
          changed.includes("pinned")
        ) {
          scheduleTabStatsUpdate();
        }
        if (
          changed.includes("soundplaying") ||
          changed.includes("muted") ||
          (event.target === trackedMediaTab &&
            (changed.includes("label") || changed.includes("image")))
        ) {
          if (changed.includes("soundplaying") || changed.includes("muted")) {
            syncTabAudioEqualizer(event.target);
          }
          scheduleMediaDockUpdate();
        }
      });
    };

    const onTabChange = () => {
      safeRun("onTabChange", () => {
        scheduleTabStatsUpdate();
        scheduleMediaDockUpdate();
      });
    };

    const onVisibilityChange = () => {
      safeRun("onVisibilityChange", () => {
        if (document.hidden) {
          if (perfHudRaf) {
            window.cancelAnimationFrame(perfHudRaf);
            perfHudRaf = 0;
          }
        } else if (perfHudEnabledState) {
          startPerfHudLoop();
        }
      });
    };

    let isStudioRecordingShortcut = false;
    const shortcutRecordObserver = {
      observe(_subject, _topic, data) {
        isStudioRecordingShortcut = data === "1";
      },
    };
    Services.obs.addObserver(shortcutRecordObserver, "loom-shortcut-recording");

    const onKeyDown = e => {
      if (e.defaultPrevented || isStudioRecordingShortcut) {
        return;
      }
      const accel = e.ctrlKey || e.metaKey;
      const key = e.key?.toLowerCase();
      // Fast-path: ignore plain character typing immediately (zero DOM/pref overhead)
      if (!accel && !e.altKey && key !== "escape") {
        return;
      }

      safeRun("onKeyDown", () => {
        const isAltGraph =
          typeof e.getModifierState === "function" &&
          e.getModifierState("AltGraph");

        if (key === "escape") {
          if (onboardingOverlayEl) {
            e.preventDefault();
            e.stopPropagation();
            closeOnboarding(true);
            return;
          }
          if (glanceOverlayEl && !glanceOverlayEl.hidden) {
            e.preventDefault();
            e.stopPropagation();
            closeGlance();
            return;
          }
          if (commandOverlayEl && !commandOverlayEl.hidden) {
            e.preventDefault();
            e.stopPropagation();
            closeCommandBar();
            return;
          }
          if (snapEditorEl || snapRegionEl || snapPickerEl || snapCaptureInFlight) {
            e.preventDefault();
            e.stopPropagation();
            closeSnapUi();
            return;
          }
          if (appMenuBackdrop) {
            e.preventDefault();
            e.stopPropagation();
            closeAppMenu();
            return;
          }
          if (extMenuBackdrop) {
            e.preventDefault();
            e.stopPropagation();
            closeExtensionsMenu();
            return;
          }
          if (selBarEl) {
            hideSelectionBar();
          }
          if (devkitDrawerEl && !devkitDrawerEl.hidden) {
            e.preventDefault();
            e.stopPropagation();
            devkitDrawerEl.hidden = true;
            return;
          }
          return;
        }

        if (isAltGraph) {
          return;
        }

        if (handleSnapEditorKeyDownHook?.(e)) {
          return;
        }

        const chromeActiveEl = deepActiveElement(document);
        const inChromeEdit = isEditableChromeElement(chromeActiveEl);
        const selectedBrowser = gBrowser?.selectedBrowser;
        const webEditFrames = selectedBrowser
          ? browserEditableFocusMap.get(selectedBrowser)
          : null;
        const inWebEdit =
          !inChromeEdit &&
          Boolean(webEditFrames && webEditFrames.size > 0) &&
          (!chromeActiveEl ||
            chromeActiveEl === selectedBrowser ||
            chromeActiveEl === document.documentElement ||
            chromeActiveEl === document.body);

        const canTriggerAction = actionId => {
          const def = SHORTCUT_DEF_MAP[actionId];
          if (inWebEdit && !def?.allowInWebEditable) {
            return false;
          }
          if (inChromeEdit) {
            const rule = def?.allowInChromeEditable;
            if (rule === "toggle-or-urlbar") {
              const isCmdOpen = Boolean(
                commandOverlayEl && !commandOverlayEl.hidden
              );
              const isUrlBar = Boolean(
                chromeActiveEl?.id === "urlbar-input" ||
                chromeActiveEl?.closest?.("#urlbar")
              );
              const isCmdInput = chromeActiveEl?.id === "loom-cmd-input";
              return isCmdOpen || isUrlBar || isCmdInput;
            }
            if (rule === "when-open") {
              const isDevKitOpen = Boolean(
                devkitDrawerEl && !devkitDrawerEl.hidden
              );
              return (
                isDevKitOpen &&
                Boolean(chromeActiveEl?.closest?.("#loom-devkit-drawer"))
              );
            }
            return Boolean(rule);
          }
          return true;
        };

        if (isSnapBlockingShortcutsHook?.()) {
          if (matchesShortcut(e, hotShortcuts.snap)) {
            e.preventDefault();
            e.stopPropagation();
            closeSnapUi();
          }
          return;
        }

        if (
          hotPrefs.commandBar &&
          matchesShortcut(e, hotShortcuts.commandBar) &&
          canTriggerAction("commandBar")
        ) {
          e.preventDefault();
          e.stopPropagation();
          toggleCommandBar();
        } else if (
          hotPrefs.focusMode &&
          matchesShortcut(e, hotShortcuts.focusMode) &&
          canTriggerAction("focusMode")
        ) {
          e.preventDefault();
          e.stopPropagation();
          toggleFocusMode();
        } else if (
          getPref("browser.tabs.splitView.enabled", "bool", true) &&
          matchesShortcut(e, hotShortcuts.splitView) &&
          canTriggerAction("splitView")
        ) {
          e.preventDefault();
          e.stopPropagation();
          toggleSplitView();
        } else if (
          matchesShortcut(e, hotShortcuts.snap) &&
          canTriggerAction("snap")
        ) {
          e.preventDefault();
          e.stopPropagation();
          openSnapPicker();
        } else if (
          hotPrefs.cleanCopy &&
          matchesShortcut(e, hotShortcuts.cleanCopy) &&
          canTriggerAction("cleanCopy")
        ) {
          e.preventDefault();
          e.stopPropagation();
          cleanCopyUrl();
        } else if (
          hotPrefs.devkit &&
          matchesShortcut(e, hotShortcuts.devKit) &&
          canTriggerAction("devKit")
        ) {
          e.preventDefault();
          e.stopPropagation();
          toggleDevKit();
        } else if (
          matchesShortcut(e, hotShortcuts.darkMode) &&
          canTriggerAction("darkMode")
        ) {
          e.preventDefault();
          e.stopPropagation();
          toggleSiteDarkMode();
        } else if (
          !inChromeEdit &&
          !inWebEdit &&
          hotPrefs.spaces &&
          ((accel && e.altKey && !e.shiftKey) ||
            (e.altKey && e.shiftKey && !accel))
        ) {
          // Match physical Digit1..Digit9 so Turkish Q (AltGr) & macOS Option layouts work reliably
          const digitMatch = /^Digit([1-9])$/.exec(e.code || "");
          const digitStr = digitMatch ? digitMatch[1] : /^[1-9]$/.test(e.key) ? e.key : "";
          if (digitStr) {
            const idx = Number(digitStr) - 1;
            if (spacesList[idx]) {
              e.preventDefault();
              e.stopPropagation();
              switchSpace(spacesList[idx].id, true);
            }
          }
        }
      });
    };

    const prefObserver = {
      observe(_subject, _topic, data) {
        safeRun("prefObserver", () => {
          applyAllPrefs(data || "");
          if (
            data === "loom.sync.protectTheme" ||
            data === "loom.sync.allowExternalThemes" ||
            data === "loom.ui.mood" ||
            data === "loom.ui.accent"
          ) {
            ensureCleanLoomTheme();
          }
          if (
            data === "loom.darkMode.sites" ||
            data === "loom.darkMode.autoGlobal"
          ) {
            syncDarkModeButton();
          }
          if (
            data &&
            (data.startsWith("loom.winter.") || data === "loom.ui.winterMode")
          ) {
            syncChromePackOptions();
            notifyNewTabPacksChanged();
          }
          if (data && data.startsWith("loom.packs.")) {
            syncActiveChromePacks()
              .then(() => {
                applyAllPrefs();
                notifyNewTabPacksChanged();
              })
              .catch(() => {});
          }
          if (data === "loom.features.selectionBar.enabled") {
            const on = getPref("loom.features.selectionBar.enabled", "bool", true);
            if (!on) {
              hideSelectionBar();
            }
            for (const tab of gBrowser?.tabs || []) {
              pushActorMessageToBrowser(
                tab.linkedBrowser,
                "LoomPage:SetSelectionBar",
                { enabled: on }
              );
            }
          }
        });
      },
    };
    const themeGuardObserver = {
      observe() {
        safeRun("themeGuardObserver", () => ensureCleanLoomTheme());
      },
    };
    const localeObserver = {
      observe() {
        safeRun("localeObserver", () => {
          updateLocalizedChromeStrings();
          syncDarkModeButton();
        });
      },
    };
    const packsObserver = {
      observe(_subject, topic, data) {
        if (topic !== _loomPacks.PACKS_CHANGED_TOPIC) {
          return;
        }
        safeRun("packsObserver", () => {
          try {
            const info = data ? JSON.parse(data) : null;
            if (info?.packId && (info.action === "disable" || info.action === "uninstall")) {
              destroyChromePack(info.packId, info.removeRootAttributes || []);
            }
          } catch {}
          syncActiveChromePacks()
            .then(() => {
              applyAllPrefs();
              notifyNewTabPacksChanged();
            })
            .catch(() => {});
        });
      },
    };
    const startupPreviewObserver = {
      observe() {
        safeRun("startupPreviewObserver", () => playStartupAnimation(true));
      },
    };
    Services.prefs.addObserver("loom.", prefObserver);
    Services.prefs.addObserver("extensions.activeThemeID", themeGuardObserver);
    Services.prefs.addObserver("sidebar.position_start", prefObserver);
    Services.prefs.addObserver("sidebar.visibility", prefObserver);
    Services.obs.addObserver(packsObserver, _loomPacks.PACKS_CHANGED_TOPIC);
    Services.obs.addObserver(startupPreviewObserver, "loom-play-startup-animation");
    Services.prefs.addObserver("sidebar.verticalTabs", prefObserver);
    Services.obs.addObserver(localeObserver, "intl:app-locales-changed");

    const onTabHoverStart = ev => {
      const tab = ev.target?.closest?.(".tabbrowser-tab");
      if (!tab || !getPref("loom.ui.tabHoverPreview.enabled", "bool", true)) {
        return;
      }
      if (tabPreviewTimer) {
        window.clearTimeout(tabPreviewTimer);
      }
      const delay = tabPreviewEl ? 40 : 240;
      tabPreviewTimer = window.setTimeout(() => {
        tabPreviewTimer = null;
        showTabPreviewForTab(tab);
      }, delay);
    };
    const onTabHoverEnd = () => {
      if (tabPreviewTimer) {
        window.clearTimeout(tabPreviewTimer);
        tabPreviewTimer = null;
      }
      tabPreviewTimer = window.setTimeout(() => {
        tabPreviewTimer = null;
        hideTabPreview();
      }, 90);
    };
    tc.addEventListener("TabHoverStart", onTabHoverStart, sig);
    tc.addEventListener("TabHoverEnd", onTabHoverEnd, sig);
    tc.addEventListener(
      "mousedown",
      () => hideTabPreview(),
      sig
    );
    tc.addEventListener(
      "TabSelect",
      ev => {
        hideSelectionBar();
        closeSnapPickerOrRegion();
        hideTabPreview();
        const prevTab = ev.detail?.previousTab;
        if (prevTab?.linkedBrowser) {
          browserEditableFocusMap.delete(prevTab.linkedBrowser);
        }
        syncDarkModeButton();
        if (prevTab) {
          cacheTabThumbnail(prevTab).catch(() => { });
        }
      },
      sig
    );
    window.addEventListener(
      "mousedown",
      e => {
        if (selBarEl && !selBarEl.contains(e.target)) {
          hideSelectionBar();
        }
      },
      { capture: true, signal: lifecycleAC.signal }
    );
    window.addEventListener(
      "blur",
      () => {
        hideTabPreview();
      },
      sig
    );

    const tabsProgressListener = {
      onLocationChange(browser, webProgress, _request, location, flags) {
        if (
          webProgress?.isTopLevel &&
          !(flags & Ci.nsIWebProgressListener.LOCATION_CHANGE_SAME_DOCUMENT)
        ) {
          const nextSpec = location?.spec || browser?.currentURI?.spec || "";
          browserLastUrlMap.set(browser, nextSpec);
          browserEditableFocusMap.delete(browser);
          if (browser === gBrowser?.selectedBrowser) {
            hideSelectionBar();
            closeSnapPickerOrRegion();
            safeRun("dark.locChange", syncDarkModeButton);
          }
        }
      },
    };
    gBrowser.addTabsProgressListener(tabsProgressListener);

    window.addEventListener("keydown", onKeyDown, {
      capture: true,
      signal: lifecycleAC.signal,
    });
    document.addEventListener("visibilitychange", onVisibilityChange, sig);
    tc.addEventListener("TabOpen", onTabOpen, sig);
    tc.addEventListener("SSTabRestoring", onTabRestored, sig);
    tc.addEventListener("SSTabRestored", onTabRestored, sig);
    tc.addEventListener("TabSelect", onTabSelect, sig);
    tc.addEventListener("TabClose", onTabClose, sig);
    tc.addEventListener("TabPinned", scheduleSpaceSync, sig);
    tc.addEventListener("TabUnpinned", scheduleSpaceSync, sig);
    tc.addEventListener("TabBrowserDiscarded", onTabChange, sig);
    tc.addEventListener("TabBrowserInserted", onTabChange, sig);
    tc.addEventListener("TabAttrModified", onTabAttrModified, sig);

    const progressListener = {
      onLocationChange() {
        safeRun("progressListener", () => {
          updateAmbientForActiveTab();
          refreshDevKitContext();
        });
      },
    };
    gBrowser.addProgressListener(progressListener);

    window.addEventListener(
      "unload",
      () => {
        try {
          lifecycleAC.abort();
        } catch { }
        try {
          Services.prefs.removeObserver("loom.", prefObserver);
        } catch { }
        try {
          Services.obs.removeObserver(shortcutRecordObserver, "loom-shortcut-recording");
        } catch { }
        isStudioRecordingShortcut = false;
        try {
          Services.prefs.removeObserver("extensions.activeThemeID", themeGuardObserver);
        } catch { }
        try {
          gBrowser.removeTabsProgressListener(tabsProgressListener);
        } catch { }
        try {
          hideSelectionBar();
          closeSnapUi({ restoreFocus: false });
          hideTabPreview();
          tabThumbCache.clear();
        } catch { }
        closeSnapPickerOrRegionHook = null;
        handleSnapEditorKeyDownHook = null;
        isSnapBlockingShortcutsHook = null;
        try {
          Services.prefs.removeObserver("sidebar.position_start", prefObserver);
        } catch { }
        try {
          Services.prefs.removeObserver("sidebar.visibility", prefObserver);
        } catch { }
        try {
          Services.prefs.removeObserver("sidebar.verticalTabs", prefObserver);
        } catch { }
        try {
          Services.obs.removeObserver(localeObserver, "intl:app-locales-changed");
        } catch { }
        try {
          Services.obs.removeObserver(packsObserver, _loomPacks.PACKS_CHANGED_TOPIC);
        } catch { }
        try {
          Services.obs.removeObserver(startupPreviewObserver, "loom-play-startup-animation");
        } catch { }
        try {
          destroyAllChromePacks();
        } catch { }
        try {
          gBrowser.removeProgressListener(progressListener);
        } catch { }

        try {
          if (activeSplashCleanup) {
            activeSplashCleanup();
          }
        } catch { }
        if (toastTimer) {
          window.clearTimeout(toastTimer);
          toastTimer = null;
        }
        if (ramResetTimer) {
          window.clearTimeout(ramResetTimer);
          ramResetTimer = null;
        }
        if (focusRevealTopTimer) {
          window.clearTimeout(focusRevealTopTimer);
          focusRevealTopTimer = null;
        }
        if (focusRevealSidebarTimer) {
          window.clearTimeout(focusRevealSidebarTimer);
          focusRevealSidebarTimer = null;
        }
        if (pendingStatsFrame) {
          window.cancelAnimationFrame(pendingStatsFrame);
          pendingStatsFrame = 0;
        }
        if (mediaDockRaf) {
          window.cancelAnimationFrame(mediaDockRaf);
          mediaDockRaf = 0;
        }
        if (glanceOpenRaf) {
          window.cancelAnimationFrame(glanceOpenRaf);
          glanceOpenRaf = 0;
        }
        if (commandFocusRaf) {
          window.cancelAnimationFrame(commandFocusRaf);
          commandFocusRaf = 0;
        }
        if (activeFaviconImg) {
          activeFaviconImg.onload = null;
          activeFaviconImg.onerror = null;
          activeFaviconImg = null;
        }
        pendingSpaceSync = false;
        lastRamStatsKey = "";

        try {
          setPerfHudActive(false);
        } catch { }
        try {
          closeOnboarding(false);
        } catch { }
        try {
          closeGlance();
        } catch { }
        try {
          closeCommandBar();
        } catch { }
        try {
          closeAppMenu();
        } catch { }
        try {
          closeExtensionsMenu();
        } catch { }

        trackedMediaTab = null;
        previousFocusEl = null;
        commandItems = [];
        colorCache.clear();
        sampleCanvas = null;
        sampleCtx = null;
        try {
          delete window.LoomBrowser;
        } catch { }
      },
      { once: true }
    );

    safeRun("initTabStats", scheduleTabStatsUpdate);
  }

  if (document.readyState === "complete") {
    safeRun("setup", setup);
  } else {
    window.addEventListener("load", () => safeRun("setup", setup), {
      once: true,
    });
  }
})();
