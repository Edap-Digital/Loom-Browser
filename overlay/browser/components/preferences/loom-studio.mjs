/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

const _loomI18n = ChromeUtils.importESModule(
  "chrome://browser/content/loom-i18n.mjs"
);
const _loomShortcuts = ChromeUtils.importESModule(
  "chrome://browser/content/loom-shortcuts.mjs"
);
const _loomPacks = ChromeUtils.importESModule(
  "chrome://browser/content/loom-pack-manager.mjs"
);
const { AppConstants } = ChromeUtils.importESModule(
  "resource://gre/modules/AppConstants.sys.mjs"
);
const {
  LOOM_LOCALES,
  getActiveLocale,
  isLocaleInstalled,
  setBrowserLocale,
  t,
  localizeSpaceName,
  getDefaultSpacesForLocale,
} = _loomI18n;
const {
  DEFAULT_SHORTCUTS,
  normalizeEventKey,
  normalizeShortcutSpec,
  findShortcutConflict,
} = _loomShortcuts;
const formatShortcut =
  typeof _loomShortcuts.formatShortcut === "function"
    ? _loomShortcuts.formatShortcut
    : typeof _loomI18n.formatShortcut === "function"
      ? _loomI18n.formatShortcut
      : shortcut => String(shortcut || "");

const XHTML_NS = "http://www.w3.org/1999/xhtml";
const SVG_NS = "http://www.w3.org/2000/svg";
const HEX_COLOR_RE =
  /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const ALLOWED_SPACE_ABOUT_URLS = new Set([
  "about:newtab",
  "about:home",
  "about:blank",
]);
const VALID_CLOCK_STYLES = new Set(["minimal", "editorial", "mono", "split"]);
const VALID_CLOCK_SIZES = new Set(["compact", "normal", "large"]);
const VALID_LAYOUTS = new Set(["centered", "editorial"]);
const VALID_SEARCH_STYLES = new Set(["rounded", "pill", "minimal"]);
const VALID_BACKDROPS = new Set(["vignette", "matte", "grid", "dots", "horizon", "aurora", "custom"]);

const STUDIO_TABS = [
  { id: "appearance", labelKey: "studio.tab.appearance", icon: "swatch" },
  { id: "packs", labelKey: "studio.tab.packs", icon: "package" },
  { id: "spaces", labelKey: "studio.tab.spaces", icon: "grid" },
  { id: "sidebar", labelKey: "studio.tab.sidebar", icon: "sidebar" },
  { id: "newtab", labelKey: "studio.tab.newtab", icon: "clock" },
  { id: "browsing", labelKey: "studio.tab.browsing", icon: "search" },
  { id: "privacy", labelKey: "studio.tab.privacy", icon: "shield" },
  { id: "sync", labelKey: "studio.tab.sync", icon: "cloud" },
  { id: "system", labelKey: "studio.tab.system", icon: "sliders" },
  { id: "about", labelKey: "studio.tab.about", icon: "info" },
];

const MOODS = [
  {
    id: "obsidian",
    nameKey: "mood.obsidian.name",
    descKey: "mood.obsidian.desc",
    bg: "#0c0d10",
    surface: "#171a21",
    dot: "#e5e7ec",
  },
  {
    id: "slate",
    nameKey: "mood.slate.name",
    descKey: "mood.slate.desc",
    bg: "#0a0f16",
    surface: "#172231",
    dot: "#9eb8d9",
  },
  {
    id: "noir",
    nameKey: "mood.noir.name",
    descKey: "mood.noir.desc",
    bg: "#110e0d",
    surface: "#211c19",
    dot: "#d4bfa8",
  },
  {
    id: "pine",
    nameKey: "mood.pine.name",
    descKey: "mood.pine.desc",
    bg: "#09100d",
    surface: "#16261f",
    dot: "#95c7ad",
  },
  {
    id: "graphite",
    nameKey: "mood.graphite.name",
    descKey: "mood.graphite.desc",
    bg: "#080809",
    surface: "#18181c",
    dot: "#b4b8c2",
  },
  {
    id: "midnight",
    nameKey: "mood.midnight.name",
    descKey: "mood.midnight.desc",
    bg: "#0a1020",
    surface: "#192544",
    dot: "#8fa8e8",
  },
  {
    id: "aurora",
    nameKey: "mood.aurora.name",
    descKey: "mood.aurora.desc",
    bg: "#130f1e",
    surface: "#251d3b",
    dot: "#c7aef0",
  },
  {
    id: "alabaster",
    nameKey: "mood.alabaster.name",
    descKey: "mood.alabaster.desc",
    bg: "#e6e9ef",
    surface: "#ffffff",
    dot: "#1e2430",
  },
  {
    id: "sage",
    nameKey: "mood.sage.name",
    descKey: "mood.sage.desc",
    bg: "#dae6df",
    surface: "#f7fbf8",
    dot: "#1f4d36",
  },
  {
    id: "contrast-dark",
    nameKey: "mood.contrast-dark.name",
    descKey: "mood.contrast-dark.desc",
    bg: "#000000",
    surface: "#151820",
    dot: "#ffffff",
  },
  {
    id: "contrast-light",
    nameKey: "mood.contrast-light.name",
    descKey: "mood.contrast-light.desc",
    bg: "#e5e9f0",
    surface: "#ffffff",
    dot: "#050608",
  },
];

const ACCENTS = [
  { id: "mono", labelKey: "accent.mono", color: "#e5e7ec" },
  { id: "slate", labelKey: "accent.slate", color: "#a6bdd8" },
  { id: "pine", labelKey: "accent.pine", color: "#95c5aa" },
  { id: "sand", labelKey: "accent.sand", color: "#d3bfa7" },
  { id: "indigo", labelKey: "accent.indigo", color: "#adb5e2" },
  { id: "amber", labelKey: "accent.amber", color: "#d9b485" },
  { id: "rose", labelKey: "accent.rose", color: "#e6a8b8" },
  { id: "mint", labelKey: "accent.mint", color: "#4fd1a5" },
  { id: "cobalt", labelKey: "accent.cobalt", color: "#7ca8ff" },
  { id: "coral", labelKey: "accent.coral", color: "#f09a82" },
];

const PERF_MODES = [
  {
    id: "ultra",
    titleKey: "system.perfMode.ultra",
    badgeKey: "system.perfMode.ultraBadge",
    descKey: "system.perfMode.ultraDesc",
  },
  {
    id: "balanced",
    titleKey: "system.perfMode.balanced",
    badgeKey: "system.perfMode.balancedBadge",
    descKey: "system.perfMode.balancedDesc",
  },
  {
    id: "normal",
    titleKey: "system.perfMode.normal",
    badgeKey: "system.perfMode.normalBadge",
    descKey: "system.perfMode.normalDesc",
  },
  {
    id: "quality",
    titleKey: "system.perfMode.quality",
    badgeKey: "system.perfMode.qualityBadge",
    descKey: "system.perfMode.qualityDesc",
  },
];

const SPACE_COLORS = [
  "#d4d7df",
  "#9eb4ce",
  "#97bda9",
  "#cbbba8",
  "#b4a9d6",
  "#d49da6",
  "#8fc0c4",
  "#d9b485",
];

const SPACE_ICONS = Object.assign(Object.create(null), {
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
});

const UI_ICONS = Object.assign(Object.create(null), SPACE_ICONS, {
  swatch: [
    ["circle", { cx: 8, cy: 8, r: 5.3 }],
    ["path", { d: "M8 2.7v10.6" }],
  ],
  sidebar: [
    ["rect", { x: 2, y: 2.5, width: 12, height: 11, rx: 1.8 }],
    ["path", { d: "M6 2.5v11" }],
  ],
  clock: [
    ["circle", { cx: 8, cy: 8, r: 5.5 }],
    ["path", { d: "M8 4.8V8l2.2 1.4" }],
  ],
  sliders: [
    ["path", { d: "M3 4.5h10M3 8h10M3 11.5h10" }],
    ["circle", { cx: 6, cy: 4.5, r: 1.2, fill: "currentColor" }],
    ["circle", { cx: 10.2, cy: 8, r: 1.2, fill: "currentColor" }],
    ["circle", { cx: 7, cy: 11.5, r: 1.2, fill: "currentColor" }],
  ],
  search: [
    ["circle", { cx: 7, cy: 7, r: 4.5 }],
    ["path", { d: "m10.4 10.4 3.2 3.2" }],
  ],
  shield: [
    ["path", { d: "M8 1.8 13.2 3.8v4c0 3.2-2.2 5.2-5.2 6.4-3-1.2-5.2-3.2-5.2-6.4v-4z" }],
  ],
  info: [
    ["circle", { cx: 8, cy: 8, r: 5.5 }],
    ["path", { d: "M8 7.3v3.8M8 4.9h.01" }],
  ],
  puzzle: [
    ["path", { d: "M5 3.5h3v1a1.5 1.5 0 0 0 3 0v-1h2v3h-1a1.5 1.5 0 0 0 0 3h1v3.5H3.5V9.5h1a1.5 1.5 0 0 0 0-3h-1V3.5z" }],
  ],
  cloud: [
    ["path", { d: "M4.5 12.2h7.2a2.6 2.6 0 0 0 .4-5.2A3.7 3.7 0 0 0 5 6.1a2.7 2.7 0 0 0-.5 6.1z" }],
  ],
  package: [
    ["path", { d: "M8 2 13.5 5v6L8 14 2.5 11V5z" }],
    ["path", { d: "M2.5 5 8 8l5.5-3" }],
    ["path", { d: "M8 8v6" }],
  ],
  snowflake: [
    ["path", { d: "M8 2v12M2.8 5l10.4 6M13.2 5 2.8 11" }],
    ["path", { d: "M6.5 3.3 8 4.6l1.5-1.3M6.5 12.7 8 11.4l1.5 1.3" }],
  ],
});

const DEFAULT_QUICK_LINKS = [
  { title: "GitHub", url: "https://github.com" },
  { title: "YouTube", url: "https://youtube.com" },
  { title: "MDN Docs", url: "https://developer.mozilla.org" },
  { title: "Wikipedia", url: "https://wikipedia.org" },
];

const CANVAS_GAPS = [
  { value: 0, label: "0 px" },
  { value: 4, label: "4 px" },
  { value: 8, label: "8 px" },
  { value: 12, label: "12 px" },
];

const CANVAS_RADII = [
  { value: 0, label: "0 px" },
  { value: 8, label: "8 px" },
  { value: 12, label: "12 px" },
  { value: 16, label: "16 px" },
];

const SIDEBAR_WIDTHS = [
  { value: 200, label: "200 px" },
  { value: 220, label: "220 px" },
  { value: 250, label: "250 px" },
  { value: 280, label: "280 px" },
];

const SLEEP_MINUTES = [2, 3, 5, 10, 30];

function appendSafe(parent, ...children) {
  if (!parent) {
    return parent;
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) {
      continue;
    }
    if (typeof child === "string" || typeof child === "number") {
      parent.appendChild(document.createTextNode(String(child)));
    } else {
      parent.appendChild(child);
    }
  }
  return parent;
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElementNS(XHTML_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null) {
      continue;
    }
    if (k === "className") {
      node.className = v;
    } else if (k === "style" && typeof v === "object") {
      Object.assign(node.style, v);
    } else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else {
      node.setAttribute(k, String(v));
    }
  }
  appendSafe(node, ...children);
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
  const shapes = Object.hasOwn(UI_ICONS, name) ? UI_ICONS[name] : UI_ICONS.grid;
  for (const [tag, attrs] of shapes) {
    const shape = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      shape.setAttribute(k, String(v));
    }
    svg.appendChild(shape);
  }
  return svg;
}

function validateQuickLinkUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return "";
  }
  let candidate = trimmed;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    if (!/^https?:\/\//i.test(trimmed)) {
      return "";
    }
  } else {
    candidate = `https://${trimmed}`;
  }
  try {
    const parsed = new URL(candidate);
    if (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      parsed.hostname &&
      (parsed.hostname === "localhost" || parsed.hostname.includes("."))
    ) {
      return parsed.href;
    }
  } catch {}
  return "";
}

const WALLPAPER_MIME_MAP = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  mp4: "video/mp4",
  webm: "video/webm",
};

const WALLPAPER_VIDEO_EXTS = new Set(["mp4", "webm"]);
const wallpaperBlobCache = new Map();

function readWallpaperGallery() {
  try {
    const raw = getPref("loom.newtab.wallpaperGallery", "string", "[]");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter(
        it =>
          it &&
          typeof it.id === "string" &&
          typeof it.file === "string" &&
          /^[a-z0-9_-]{4,64}\.(jpg|jpeg|png|webp|gif|mp4|webm)$/i.test(it.file) &&
          (it.type === "image" || it.type === "video")
      )
      .slice(0, 12);
  } catch {
    return [];
  }
}

function writeWallpaperGallery(items) {
  const clean = (Array.isArray(items) ? items : []).slice(0, 12);
  setPref("loom.newtab.wallpaperGallery", "string", JSON.stringify(clean));
}

async function getWallpaperBlobUrl(file, mime) {
  if (!file) {
    return "";
  }
  if (wallpaperBlobCache.has(file)) {
    return wallpaperBlobCache.get(file);
  }
  try {
    const fullPath = PathUtils.join(
      PathUtils.profileDir,
      "loom-wallpapers",
      file
    );
    if (!(await IOUtils.exists(fullPath))) {
      return "";
    }
    const bytes = await IOUtils.read(fullPath);
    const url = URL.createObjectURL(
      new Blob([bytes], { type: mime || "application/octet-stream" })
    );
    wallpaperBlobCache.set(file, url);
    return url;
  } catch {
    return "";
  }
}

window.addEventListener("unload", () => {
  for (const url of wallpaperBlobCache.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {}
  }
  wallpaperBlobCache.clear();
});

function validateWallpaperUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed || /[\x00-\x1f\x7f]/.test(trimmed)) {
    return "";
  }
  if (/^data:image\/(png|jpeg|jpg|webp|avif|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= 1800000 ? trimmed : "";
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" || !parsed.hostname) {
      return "";
    }
    if (parsed.href.length > 2048) {
      return "";
    }
    return parsed.href
      .replace(/\\/g, "%5C")
      .replace(/"/g, "%22")
      .replace(/'/g, "%27")
      .replace(/\(/g, "%28")
      .replace(/\)/g, "%29")
      .replace(/\s/g, "%20");
  } catch {
    return "";
  }
}

function validateSpaceHomeUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) {
    return "";
  }
  const lower = trimmed.toLowerCase();
  if (ALLOWED_SPACE_ABOUT_URLS.has(lower)) {
    return lower;
  }
  return validateQuickLinkUrl(trimmed);
}

function isBalancedSafeCss(css) {
  if (typeof css !== "string" || css.length > 65536) {
    return false;
  }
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

function countTabsBySpace(fallbackId) {
  const counts = new Map();
  for (const win of Services.wm.getEnumerator("navigator:browser")) {
    if (win.closed || !win.gBrowser) {
      continue;
    }
    for (const tab of win.gBrowser.tabs) {
      if (tab.closing) {
        continue;
      }
      const sid = tab.getAttribute("loom-space") || fallbackId;
      counts.set(sid, (counts.get(sid) || 0) + 1);
    }
  }
  return counts;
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

function setPref(name, type, value) {
  try {
    if (type === "bool") {
      Services.prefs.setBoolPref(name, Boolean(value));
    } else if (type === "int") {
      const n = Math.trunc(Number(value));
      if (!Number.isFinite(n)) {
        return false;
      }
      Services.prefs.setIntPref(name, n);
    } else {
      const s = String(value ?? "");
      if (s.length > 32768) {
        return false;
      }
      Services.prefs.setStringPref(name, s);
    }
    return true;
  } catch (e) {
    console.error(`Loom setPref failed for ${name}:`, e);
    return false;
  }
}

function generateSpaceId(existingIds) {
  let candidate = "";
  try {
    candidate = `space_${crypto.randomUUID().slice(0, 8)}`;
  } catch {
    candidate = `space_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }
  while (existingIds.has(candidate)) {
    candidate = `space_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }
  return candidate;
}

function readSpaces() {
  try {
    const parsed = JSON.parse(getPref("loom.spaces.list", "string", "[]"));
    if (Array.isArray(parsed) && parsed.length) {
      const seen = new Set();
      const cleaned = [];
      for (const item of parsed) {
        if (!item || typeof item !== "object") {
          continue;
        }
        let id = typeof item.id === "string" ? item.id.trim() : "";
        if (!id || seen.has(id)) {
          id = generateSpaceId(seen);
        }
        seen.add(id);
        const name =
          typeof item.name === "string" && item.name.trim()
            ? item.name.trim()
            : t("cmd.badgeSpace");
        cleaned.push({
          id,
          name,
          icon: Object.hasOwn(SPACE_ICONS, item.icon) ? item.icon : "grid",
          color:
            typeof item.color === "string" && HEX_COLOR_RE.test(item.color)
              ? item.color
              : "#d4d7df",
          homeUrl: validateSpaceHomeUrl(item.homeUrl),
          userContextId:
            Number.isInteger(item.userContextId) &&
            item.userContextId >= 0 &&
            item.userContextId <= 4
              ? item.userContextId
              : 0,
        });
      }
      if (cleaned.length) {
        return cleaned;
      }
    }
  } catch {}
  return getDefaultSpacesForLocale();
}

function writeSpaces(list) {
  setPref("loom.spaces.list", "string", JSON.stringify(list));
}

function readQuickLinks() {
  try {
    const parsed = JSON.parse(getPref("loom.newtab.quickLinks", "string", "[]"));
    if (Array.isArray(parsed)) {
      return parsed
        .filter(
          item =>
            item &&
            typeof item.title === "string" &&
            typeof item.url === "string" &&
            item.title.trim() &&
            validateQuickLinkUrl(item.url)
        )
        .map(item => ({
          title: item.title.trim(),
          url: validateQuickLinkUrl(item.url),
        }));
    }
  } catch {}
  return DEFAULT_QUICK_LINKS.map(l => ({ ...l }));
}

function writeQuickLinks(list) {
  setPref("loom.newtab.quickLinks", "string", JSON.stringify(list));
}

function getSidebarToolsSet() {
  const raw = getPref("sidebar.main.tools", "string", "");
  return new Set(
    raw
      .split(",")
      .map(s => s.trim())
      .filter(Boolean)
  );
}

function toggleSidebarTool(toolName) {
  const set = getSidebarToolsSet();
  if (set.has(toolName)) {
    set.delete(toolName);
  } else {
    set.add(toolName);
  }
  setPref("sidebar.main.tools", "string", [...set].join(","));
}

function collectBrowserStats() {
  let activeTabs = 0;
  let sleepingTabs = 0;

  for (const win of Services.wm.getEnumerator("navigator:browser")) {
    if (win.closed || !win.gBrowser) {
      continue;
    }
    for (const tab of win.gBrowser.tabs) {
      if (tab.closing) {
        continue;
      }
      const isSleeping =
        !tab.linkedPanel ||
        tab.hasAttribute("discarded") ||
        tab.hasAttribute("pending");
      if (isSleeping) {
        sleepingTabs++;
      } else {
        activeTabs++;
      }
    }
  }

  return {
    activeTabs,
    sleepingTabs,
    estimatedSavedMb: sleepingTabs * 85,
  };
}

function isTabEligibleForManualSleep(tab) {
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
  } catch {}
  return true;
}

async function sleepAllBackgroundTabs() {
  let count = 0;
  for (const win of Services.wm.getEnumerator("navigator:browser")) {
    if (win.closed || !win.gBrowser) {
      continue;
    }
    const gBrowser = win.gBrowser;
    for (const tab of [...gBrowser.tabs]) {
      if (win.closed) {
        break;
      }
      if (!isTabEligibleForManualSleep(tab)) {
        continue;
      }
      try {
        await gBrowser.prepareDiscardBrowser(tab);
        if (win.closed || !isTabEligibleForManualSleep(tab)) {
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
      } catch (e) {
        console.error("Loom Studio sleep tab failed:", e);
      }
    }
  }
  trimMemoryInAllProcesses();
  return count;
}

function trimMemoryInAllProcesses() {
  try {
    Services.tm.idleDispatchToMainThread(() => {
      try {
        Cc["@mozilla.org/memory-reporter-manager;1"]
          .getService(Ci.nsIMemoryReporterManager)
          .minimizeMemoryUsage(() => {});
      } catch {}
    });
  } catch {}
}

async function sampleLiveMemory() {
  try {
    const info = await ChromeUtils.requestProcInfo();
    const children = info?.children || [];
    let bytes = Number(info?.memory) || 0;
    for (const ch of children) {
      bytes += Number(ch?.memory) || 0;
    }
    return {
      totalMb: Math.round(bytes / (1024 * 1024)),
      processCount: 1 + children.length,
    };
  } catch {
    return null;
  }
}

const VALID_MOODS = new Set(MOODS.map(m => m.id));
const LIGHT_MOODS = new Set(["alabaster", "sage", "contrast-light"]);
const VALID_ACCENTS = new Set(ACCENTS.map(a => a.id));
const VALID_PERF_MODES = new Set([
  "ultra",
  "balanced",
  "normal",
  "quality",
  "custom",
]);

function getAllMoods() {
  const dyn = _loomPacks.getDynamicThemes();
  if (!dyn.length) {
    return MOODS;
  }
  const seen = new Set(MOODS.map(m => m.id));
  const merged = [...MOODS];
  for (const th of dyn) {
    if (!th?.id || seen.has(th.id)) {
      continue;
    }
    seen.add(th.id);
    merged.push({
      id: th.id,
      nameKey: th.nameKey || th.id,
      descKey: th.descKey || "",
      bg: th.bg || "#0c1220",
      surface: th.surface || "#16243b",
      dot: th.dot || "#8ad8ff",
      light: Boolean(th.light),
      packId: th.packId || "",
    });
  }
  return merged;
}

function getAllAccents() {
  const dyn = _loomPacks.getDynamicAccents();
  if (!dyn.length) {
    return ACCENTS;
  }
  const seen = new Set(ACCENTS.map(a => a.id));
  const merged = [...ACCENTS];
  for (const ac of dyn) {
    if (!ac?.id || seen.has(ac.id)) {
      continue;
    }
    seen.add(ac.id);
    merged.push({
      id: ac.id,
      labelKey: ac.labelKey || ac.id,
      color: ac.color || "#8ad8ff",
      packId: ac.packId || "",
    });
  }
  return merged;
}

function isLightMoodId(moodId) {
  if (LIGHT_MOODS.has(moodId)) {
    return true;
  }
  const found = _loomPacks.getDynamicThemes().find(th => th.id === moodId);
  return Boolean(found?.light);
}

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

function applyPerformanceMode(mode) {
  const m = normalizePerfMode(mode);
  if (m === "custom") {
    setPref("loom.perf.mode", "string", "custom");
    return;
  }
  setPref("loom.perf.mode", "string", m);
  if (m === "ultra") {
    setPref("loom.perf.blur", "bool", false);
    setPref("loom.perf.shadows", "bool", false);
    setPref("loom.perf.animations", "bool", false);
    setPref("loom.perf.tabPreviewAnim", "bool", false);
    setPref("general.smoothScroll", "bool", false);
    setPref("loom.tabs.autoDiscard.enabled", "bool", true);
    setPref("loom.tabs.autoDiscard.timeoutMs", "int", 2 * 60 * 1000);
    setPref("dom.ipc.processCount", "int", 2);
    setPref("dom.ipc.processCount.webIsolated", "int", 1);
    setPref("dom.ipc.processPrelaunch.enabled", "bool", false);
    setPref("dom.ipc.processPrelaunch.fission.number", "int", 0);
    setPref("browser.cache.memory.capacity", "int", 8192);
    setPref("image.mem.surfacecache.max_size_kb", "int", 32768);
    setPref("image.mem.surfacecache.min_expiration_ms", "int", 10000);
  } else if (m === "balanced") {
    setPref("loom.perf.blur", "bool", false);
    setPref("loom.perf.shadows", "bool", true);
    setPref("loom.perf.animations", "bool", true);
    setPref("loom.perf.tabPreviewAnim", "bool", false);
    setPref("general.smoothScroll", "bool", true);
    setPref("loom.tabs.autoDiscard.enabled", "bool", true);
    setPref("loom.tabs.autoDiscard.timeoutMs", "int", 3 * 60 * 1000);
    setPref("dom.ipc.processCount", "int", 3);
    setPref("dom.ipc.processCount.webIsolated", "int", 2);
    setPref("dom.ipc.processPrelaunch.enabled", "bool", false);
    setPref("dom.ipc.processPrelaunch.fission.number", "int", 0);
    setPref("browser.cache.memory.capacity", "int", 32768);
    setPref("image.mem.surfacecache.max_size_kb", "int", 65536);
    setPref("image.mem.surfacecache.min_expiration_ms", "int", 15000);
  } else if (m === "quality") {
    setPref("loom.perf.blur", "bool", true);
    setPref("loom.perf.shadows", "bool", true);
    setPref("loom.perf.animations", "bool", true);
    setPref("loom.perf.tabPreviewAnim", "bool", true);
    setPref("general.smoothScroll", "bool", true);
    setPref("loom.tabs.autoDiscard.enabled", "bool", true);
    setPref("loom.tabs.autoDiscard.timeoutMs", "int", 10 * 60 * 1000);
    setPref("dom.ipc.processCount", "int", 6);
    setPref("dom.ipc.processCount.webIsolated", "int", 2);
    setPref("dom.ipc.processPrelaunch.enabled", "bool", true);
    setPref("dom.ipc.processPrelaunch.fission.number", "int", 1);
    setPref("browser.cache.memory.capacity", "int", 98304);
    setPref("image.mem.surfacecache.max_size_kb", "int", 262144);
    setPref("image.mem.surfacecache.min_expiration_ms", "int", 45000);
  } else {
    // Normal (Default): smooth Loom visual identity with video-safe RAM defaults
    setPref("loom.perf.blur", "bool", true);
    setPref("loom.perf.shadows", "bool", true);
    setPref("loom.perf.animations", "bool", true);
    setPref("loom.perf.tabPreviewAnim", "bool", true);
    setPref("general.smoothScroll", "bool", true);
    setPref("loom.tabs.autoDiscard.enabled", "bool", true);
    setPref("loom.tabs.autoDiscard.timeoutMs", "int", 3 * 60 * 1000);
    setPref("dom.ipc.processCount", "int", 4);
    setPref("dom.ipc.processCount.webIsolated", "int", 2);
    setPref("dom.ipc.processPrelaunch.enabled", "bool", false);
    setPref("dom.ipc.processPrelaunch.fission.number", "int", 0);
    setPref("browser.cache.memory.capacity", "int", 65536);
    setPref("image.mem.surfacecache.max_size_kb", "int", 131072);
    setPref("image.mem.surfacecache.min_expiration_ms", "int", 30000);
  }
}

function applyShieldLevel(level) {
  const target = level === "strict" ? "strict" : "standard";
  // Delegate exclusively to browser.contentblocking.category so Gecko's
  // ContentBlockingPrefs.sys.mjs atomically manages all 23 ETP prefs cleanly.
  setPref("browser.contentblocking.category", "string", target);
}

function safeStudio(label, fn, fallback = undefined) {
  try {
    const res = fn();
    if (res && typeof res.then === "function") {
      return res.catch(err => {
        console.error(`[LoomStudio:${label}]`, err);
        return fallback;
      });
    }
    return res;
  } catch (err) {
    console.error(`[LoomStudio:${label}]`, err);
    return fallback;
  }
}

function syncDocumentThemeAttrs() {
  try {
    const root = document.documentElement;
    const mood = normalizeMoodId(getPref("loom.ui.mood", "string", "obsidian"));
    const accent = normalizeAccentId(getPref("loom.ui.accent", "string", "mono"));
    const perfMode = normalizePerfMode(getPref("loom.perf.mode", "string", "normal"));
    const reduceMotion = getPref("loom.perf.reduceMotion", "bool", false);
    const perfBlur = getPref("loom.perf.blur", "bool", true);
    const perfShadows = getPref("loom.perf.shadows", "bool", true);
    const perfAnim = getPref("loom.perf.animations", "bool", true);
    const perfPreviewAnim = getPref("loom.perf.tabPreviewAnim", "bool", true);
    root.setAttribute("data-loom-mood", mood);
    root.setAttribute("data-loom-accent", accent);
    root.setAttribute("data-loom-perf", perfMode);
    root.setAttribute("data-loom-reduce-motion", String(reduceMotion));
    root.setAttribute("data-loom-perf-blur", String(perfBlur));
    root.setAttribute("data-loom-perf-shadows", String(perfShadows));
    root.setAttribute("data-loom-perf-anim", String(perfAnim));
    root.setAttribute("data-loom-perf-preview-anim", String(perfPreviewAnim));
  } catch {}
}

let syncUnifiedRailState = null;

function initLoomSettingsShell() {
  if (document.documentElement.hasAttribute("data-loom-shell-ready")) {
    return;
  }
  document.documentElement.setAttribute("data-loom-shell-ready", "true");
  document.documentElement.setAttribute("data-loom-unified-settings", "true");
  syncDocumentThemeAttrs();

  // 1. Enhance sticky #search-container with shortcut hint and global TR/EN pill
  const searchContainer = document.getElementById("search-container");
  const searchInput = document.getElementById("searchInput");
  let topbarLangBtns = [];
  let topbarLangPill = null;
  let syncSearchHasVal = null;

  safeStudio("topbar", () => {
    if (searchContainer && searchInput && !document.getElementById("loom-topbar-row")) {
      const kbdHint = el(
        "kbd",
        { className: "loom-search-kbd", "aria-hidden": "true" },
        formatShortcut("Ctrl+F")
      );
      const searchWrap = el("div", { className: "loom-topbar-search-wrap" });

      syncSearchHasVal = () => {
        safeStudio("syncSearchHasVal", () => {
          searchWrap.classList.toggle("has-value", Boolean(searchInput.value?.trim()));
        });
      };
      searchInput.addEventListener("input", syncSearchHasVal);
      document.addEventListener("paneshown", syncSearchHasVal);
      window.addEventListener("PreferencesSearchCompleted", syncSearchHasVal);

      const langPill = el("div", {
        className: "loom-topbar-lang",
        role: "group",
        "aria-label": t("lang.rowTitle"),
      });
      topbarLangPill = langPill;

      topbarLangBtns = LOOM_LOCALES.map(loc => {
        const installed = isLocaleInstalled(loc.code);
        const b = el(
          "button",
          {
            type: "button",
            disabled: installed ? null : "",
            title: installed
              ? loc.nativeName
              : t("lang.missingPack", { lang: loc.nativeName }),
            onClick: () => {
              safeStudio("switchLocale", () => {
                if (installed && loc.code !== getActiveLocale()) {
                  setBrowserLocale(loc.code);
                }
              });
            },
          },
          loc.shortLabel
        );
        langPill.appendChild(b);
        return { btn: b, code: loc.code, nativeName: loc.nativeName, installed };
      });

      const topbarRow = el(
        "div",
        { id: "loom-topbar-row", className: "loom-topbar-row" },
        searchWrap,
        langPill
      );
      searchContainer.insertBefore(topbarRow, searchInput);
      searchWrap.append(searchInput, kbdHint);
      syncSearchHasVal();
    }
  });

  // Keep sticky preview card offset dynamically synced with #search-container height (rAF-batched)
  let stickyResizeObserver = null;
  let stickyRaf = 0;
  safeStudio("stickyObserver", () => {
    if (searchContainer && typeof ResizeObserver === "function") {
      const updateStickyTopNow = () => {
        stickyRaf = 0;
        safeStudio("updateStickyTop", () => {
          const h = Math.ceil(searchContainer.getBoundingClientRect().height);
          if (h > 0) {
            document.documentElement.style.setProperty("--loom-sticky-top", `${h + 4}px`);
          }
        });
      };
      const scheduleStickyTop = () => {
        if (!stickyRaf) {
          stickyRaf = window.requestAnimationFrame(updateStickyTopNow);
        }
      };
      stickyResizeObserver = new ResizeObserver(scheduleStickyTop);
      stickyResizeObserver.observe(searchContainer);
      updateStickyTopNow();
    }
  });

  const syncTopbarLang = () => {
    safeStudio("syncTopbarLang", () => {
      const cur = getActiveLocale();
      if (topbarLangPill) {
        topbarLangPill.setAttribute("aria-label", t("lang.rowTitle"));
      }
      for (const { btn, code, nativeName, installed } of topbarLangBtns) {
        const active = code === cur;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
        btn.setAttribute(
          "title",
          installed ? nativeName : t("lang.missingPack", { lang: nativeName })
        );
      }
    });
  };
  syncTopbarLang();

  // 2. Scroll hairline state on .main-content (passive + rAF-throttled)
  const mainContent = document.querySelector(".main-content");
  let onMainScroll = null;
  let mainScrollRaf = 0;
  if (mainContent) {
    const flushMainScroll = () => {
      mainScrollRaf = 0;
      mainContent.classList.toggle("is-scrolled", mainContent.scrollTop > 8);
    };
    onMainScroll = () => {
      if (!mainScrollRaf) {
        mainScrollRaf = window.requestAnimationFrame(flushMainScroll);
      }
    };
    mainContent.addEventListener("scroll", onMainScroll, { passive: true });
    flushMainScroll();
  }

  // 3. Unified Firefox-independent Loom Settings left rail + Edap Digital signature
  let unifiedNavBtns = [];
  let unifiedAddonsBtn = null;

  const rebuildUnifiedRailLabels = () => {
    for (const item of unifiedNavBtns) {
      if (item.labelEl) {
        item.labelEl.textContent = t(item.labelKey);
      }
    }
    if (unifiedAddonsBtn) {
      const lbl = unifiedAddonsBtn.querySelector(".loom-unified-nav-label");
      if (lbl) {
        lbl.textContent = t("studio.nav.addons");
      }
    }
  };

  syncUnifiedRailState = activeId => {
    for (const item of unifiedNavBtns) {
      const active = item.id === activeId;
      item.btn.classList.toggle("is-active", active);
      if (active) {
        item.btn.setAttribute("aria-current", "page");
      } else {
        item.btn.removeAttribute("aria-current");
      }
    }
  };

  safeStudio("unifiedLeftRail", () => {
    const categoriesNav = document.getElementById("categories");
    if (!categoriesNav) {
      return;
    }

    if (!document.getElementById("loom-unified-nav")) {
      const navList = el("nav", {
        id: "loom-unified-nav",
        className: "loom-unified-nav",
        "aria-label": t("studio.title"),
      });

      unifiedNavBtns = STUDIO_TABS.map(tab => {
        const labelEl = el("span", { className: "loom-unified-nav-label" }, t(tab.labelKey));
        const btn = el(
          "button",
          {
            type: "button",
            className: "loom-unified-nav-item",
            "data-loom-nav": tab.id,
            onClick: () => {
              safeStudio("unifiedNavClick", () => {
                try {
                  Services.prefs.setStringPref("loom.studio.pendingTab", tab.id);
                } catch {}
                if (typeof window.gotoPref === "function") {
                  window.gotoPref("loom");
                }
                gLoomPane._selectTab(tab.id);
                syncUnifiedRailState?.(tab.id);
              });
            },
          },
          svgIcon(tab.icon, 15),
          labelEl
        );
        navList.appendChild(btn);
        return { id: tab.id, labelKey: tab.labelKey, btn, labelEl };
      });

      const sep = el("div", { className: "loom-unified-nav-sep", role: "separator" });
      unifiedAddonsBtn = el(
        "button",
        {
          type: "button",
          className: "loom-unified-nav-item is-secondary",
          onClick: () => {
            safeStudio("openAddons", () => {
              window.browsingContext?.topChromeWindow?.openTrustedLinkIn?.(
                "about:addons",
                "tab"
              );
            });
          },
        },
        svgIcon("puzzle", 15),
        el("span", { className: "loom-unified-nav-label" }, t("studio.nav.addons"))
      );
      navList.append(sep, unifiedAddonsBtn);
      categoriesNav.prepend(navList);
      syncUnifiedRailState(gLoomPane._activeTab || "appearance");
    }

    if (!document.getElementById("loom-rail-signature")) {
      const railMark = el("img", {
        className: "loom-rail-mark",
        src: "chrome://branding/content/about-logo.svg",
        alt: "",
        width: "16",
        height: "16",
      });
      const sig = el(
        "div",
        {
          id: "loom-rail-signature",
          slot: "secondary-nav",
          className: "loom-rail-signature",
        },
        el(
          "span",
          { className: "loom-rail-signature-left" },
          railMark,
          el("span", { className: "loom-rail-signature-brand" }, "Loom"),
          el("span", { className: "loom-beta-badge is-xs" }, "BETA")
        ),
        el("span", { className: "loom-rail-signature-tag" }, "Edap Digital")
      );
      categoriesNav.appendChild(sig);
    }
  });

  // 4. Contextual Loom Studio bridge cards on native panes + clean Loom About card
  const openStudioSubTab = tabId => {
    try {
      Services.prefs.setStringPref("loom.studio.pendingTab", tabId);
    } catch {}
    try {
      if (typeof window.gotoPref === "function") {
        window.gotoPref("loom");
      }
    } catch {}
    try {
      Services.obs.notifyObservers(null, "loom-studio-select-tab", tabId);
    } catch {}
  };

  const syncNativePaneBridges = () => {
    safeStudio("syncNativePaneBridges", () => {
      const curLocale = getActiveLocale();
      const bridges = [
        {
          category: "paneHome",
          id: "loom-bridge-home",
          icon: "clock",
          titleKey: "bridge.homeTitle",
          descKey: "bridge.homeDesc",
          tabId: "newtab",
        },
        {
          category: "paneTabsBrowsing",
          id: "loom-bridge-tabs",
          icon: "sidebar",
          titleKey: "bridge.tabsTitle",
          descKey: "bridge.tabsDesc",
          tabId: "sidebar",
        },
        {
          category: "paneLanguages",
          id: "loom-bridge-lang",
          icon: "globe",
          titleKey: "bridge.langTitle",
          descKey: "bridge.langDesc",
          tabId: "appearance",
        },
        {
          category: "paneSync",
          id: "loom-bridge-sync",
          icon: "cloud",
          titleKey: "sync.bridgeTitle",
          descKey: "sync.bridgeDesc",
          tabId: "sync",
        },
      ];

      for (const cfg of bridges) {
        const pane = document.querySelector(
          `setting-pane[data-category="${cfg.category}"]`
        );
        if (!pane) {
          continue;
        }
        const existing = pane.querySelector(`#${cfg.id}`);
        if (existing) {
          if (existing.dataset.loomLocale === curLocale) {
            continue;
          }
          existing.remove();
        }
        const card = el(
          "div",
          {
            id: cfg.id,
            className: "loom-bridge-card",
            "data-loom-locale": curLocale,
          },
          el(
            "div",
            { className: "loom-bridge-copy" },
            el(
              "div",
              { className: "loom-bridge-title" },
              svgIcon(cfg.icon, 15),
              el("span", {}, t(cfg.titleKey))
            ),
            el("div", { className: "loom-bridge-desc" }, t(cfg.descKey))
          ),
          el(
            "button",
            {
              type: "button",
              className: "loom-bridge-btn",
              onClick: () => openStudioSubTab(cfg.tabId),
            },
            t("bridge.openStudio")
          )
        );
        pane.appendChild(card);
      }

      // Clean Loom Browser · Edap Digital info card inside About pane
      const aboutPane = document.querySelector(
        'setting-pane[data-category="paneAbout"]'
      );
      if (aboutPane) {
        const existingAbout = aboutPane.querySelector("#loom-about-card");
        if (existingAbout) {
          if (existingAbout.dataset.loomLocale === curLocale) {
            return;
          }
          existingAbout.remove();
        }
        const engineVer =
          Services.appinfo?.platformVersion || AppConstants.MOZ_APP_VERSION || "";
        const platformLabel =
          AppConstants.platform === "macosx"
            ? "macOS"
            : AppConstants.platform === "win"
              ? "Windows"
              : "Linux";

        const aboutCard = el(
          "div",
          {
            id: "loom-about-card",
            className: "loom-about-card",
            "data-loom-locale": curLocale,
          },
          el(
            "div",
            { className: "loom-about-head" },
            el("img", {
              className: "loom-about-logo",
              src: "chrome://branding/content/about-logo.svg",
              alt: "Loom",
              width: "52",
              height: "52",
            }),
            el(
              "div",
              { className: "loom-about-head-copy" },
              el("div", { className: "loom-about-eyebrow" }, "EDAP DIGITAL"),
              el(
            "div",
            { className: "loom-about-name" },
            el("span", {}, "Loom Browser"),
            el("span", { className: "loom-beta-badge" }, "BETA")
          ),
              el("div", { className: "loom-about-sub" }, t("about.subtitle"))
            )
          ),
          el(
            "div",
            { className: "loom-about-meta" },
            el(
              "div",
              { className: "loom-about-meta-item" },
              el("span", { className: "loom-about-meta-k" }, t("about.engineLabel")),
              el("span", { className: "loom-about-meta-v" }, `Gecko ${engineVer}`)
            ),
            el(
              "div",
              { className: "loom-about-meta-item" },
              el("span", { className: "loom-about-meta-k" }, t("about.platformLabel")),
              el("span", { className: "loom-about-meta-v" }, platformLabel)
            )
          ),
          el(
            "div",
            { className: "loom-about-actions" },
            el(
              "button",
              {
                type: "button",
                className: "loom-bridge-btn loom-bridge-btn-primary",
                onClick: () => openStudioSubTab("appearance"),
              },
              t("about.openStudio")
            ),
            el(
              "button",
              {
                type: "button",
                className: "loom-bridge-btn",
                onClick: () => {
                  try {
                    window.browsingContext?.topChromeWindow?.openWebLinkIn?.(
                      "https://github.com/Edap-Digital/Loom-Browser",
                      "tab"
                    );
                  } catch {}
                },
              },
              t("about.repoBtn")
            )
          )
        );
        aboutPane.appendChild(aboutCard);
      }
    });
  };

  const onBridgePaneShown = e => {
    const cat = e.detail?.category;
    if (cat === "paneLoom") {
      syncUnifiedRailState?.(gLoomPane._activeTab || "appearance");
    } else if (cat) {
      syncUnifiedRailState?.("");
    }
    if (
      cat === "paneHome" ||
      cat === "paneTabsBrowsing" ||
      cat === "paneLanguages" ||
      cat === "paneSync" ||
      cat === "paneAbout"
    ) {
      window.requestAnimationFrame(syncNativePaneBridges);
    }
  };
  document.addEventListener("paneshown", onBridgePaneShown);
  window.requestAnimationFrame(syncNativePaneBridges);

  // Keep mood, accent & topbar language synced even on native panes
  const shellPrefObs = {
    observe() {
      syncDocumentThemeAttrs();
    },
  };
  const shellLocaleObs = {
    observe() {
      syncTopbarLang();
      rebuildUnifiedRailLabels();
      syncNativePaneBridges();
    },
  };
  try {
    Services.prefs.addObserver("loom.ui.mood", shellPrefObs);
    Services.prefs.addObserver("loom.ui.accent", shellPrefObs);
    Services.prefs.addObserver("loom.perf.", shellPrefObs);
    Services.obs.addObserver(shellLocaleObs, "intl:app-locales-changed");
  } catch (err) {
    console.error("[LoomStudio:shellObservers]", err);
  }

  window.addEventListener(
    "unload",
    () => {
      try {
        Services.prefs.removeObserver("loom.ui.mood", shellPrefObs);
      } catch {}
      try {
        Services.prefs.removeObserver("loom.ui.accent", shellPrefObs);
      } catch {}
      try {
        Services.prefs.removeObserver("loom.perf.", shellPrefObs);
      } catch {}
      if (stickyRaf) {
        window.cancelAnimationFrame(stickyRaf);
        stickyRaf = 0;
      }
      if (mainScrollRaf) {
        window.cancelAnimationFrame(mainScrollRaf);
        mainScrollRaf = 0;
      }
      try {
        Services.obs.removeObserver(shellLocaleObs, "intl:app-locales-changed");
      } catch {}
      try {
        stickyResizeObserver?.disconnect();
      } catch {}
      try {
        document.removeEventListener("paneshown", onBridgePaneShown);
      } catch {}
      if (mainContent && onMainScroll) {
        try {
          mainContent.removeEventListener("scroll", onMainScroll);
        } catch {}
      }
      if (syncSearchHasVal) {
        try {
          searchInput?.removeEventListener("input", syncSearchHasVal);
          document.removeEventListener("paneshown", syncSearchHasVal);
          window.removeEventListener(
            "PreferencesSearchCompleted",
            syncSearchHasVal
          );
        } catch {}
      }
    },
    { once: true }
  );
}

// Apply Loom surface mood/accent immediately, before first paint
syncDocumentThemeAttrs();
if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    () => safeStudio("initShell", initLoomSettingsShell),
    { once: true }
  );
} else {
  safeStudio("initShell", initLoomSettingsShell);
}

export const gLoomPane = {
  _initialized: false,
  _container: null,
  _syncCallbacks: [],
  _statsTimer: null,
  _previewClockTimer: null,
  _resetBtnTimer: null,
  _sleepBtnTimer: null,
  _statEls: null,
  _lastStatsKey: "",
  _activeTab: "appearance",
  _tabButtons: new Map(),
  _tabPanels: new Map(),
  _editingSpaceId: null,
  _suppressSpacesRerender: false,
  _batching: false,
  _spacesEditorWrap: null,
  _linksEditorWrap: null,
  _updateNewTabPreviewClock: null,

  init() {
    safeStudio("pane.init", () => {
      if (this._initialized) {
        this._consumePendingTab();
        this._refreshAll();
        return;
      }

      const mainPrefPane = document.getElementById("mainPrefPane");
      if (!mainPrefPane) {
        return;
      }
      this._initialized = true;

      // Start hidden so findInPage idle initialization never leaks Studio onto other panes!
      const section = el("section", {
        id: "loomStudioPane",
        className: "loom-studio-pane",
        "data-category": "paneLoom",
        hidden: "",
      });

      mainPrefPane.prepend(section);
      this._container = section;

      this._consumePendingTab();
      this._renderSection();

      const prefObserver = {
        observe: (_subject, _topic, data) => {
          safeStudio("prefObserver", () => {
            if (this._batching) {
              return;
            }
            if (data === "loom.studio.pendingTab") {
              this._consumePendingTab();
              return;
            }
            this._refreshAll(data);
          });
        },
      };
      const tabTopicObserver = {
        observe: (_subject, _topic, data) => {
          safeStudio("tabTopicObserver", () => {
            if (data && this._tabPanels.has(data)) {
              this._selectTab(data);
            }
          });
        },
      };
      const localeObserver = {
        observe: () => {
          safeStudio("localeObserver", () => {
            this._renderSection();
          });
        },
      };

      const watchedExtraPrefs = [
        "dom.security.https_only_mode",
        "privacy.globalprivacycontrol.enabled",
        "network.trr.mode",
        "signon.rememberSignons",
        "extensions.formautofill.addresses.enabled",
        "extensions.formautofill.creditCards.enabled",
        "browser.download.dir",
        "browser.download.folderList",
        "browser.download.useDownloadDir",
        "browser.startup.page",
        "browser.tabs.loadInBackground",
        "browser.tabs.warnOnClose",
        "browser.search.suggest.enabled",
        "browser.urlbar.suggest.searches",
        "browser.urlbar.suggest.history",
        "browser.urlbar.suggest.bookmark",
        "dom.disable_open_during_load",
        "permissions.default.desktop-notification",
        "layers.acceleration.disabled",
        "general.smoothScroll",
      ];

      Services.prefs.addObserver("loom.", prefObserver);
      Services.prefs.addObserver("sidebar.visibility", prefObserver);
      Services.prefs.addObserver("sidebar.position_start", prefObserver);
      Services.prefs.addObserver("sidebar.main.tools", prefObserver);
      Services.prefs.addObserver("browser.contentblocking.category", prefObserver);
      Services.prefs.addObserver(
        "layout.css.prefers-color-scheme.content-override",
        prefObserver
      );
      for (const wp of watchedExtraPrefs) {
        try {
          Services.prefs.addObserver(wp, prefObserver);
        } catch {}
      }
      const packsObserver = {
        observe: (_subject, topic, data) => {
          if (topic !== _loomPacks.PACKS_CHANGED_TOPIC) {
            return;
          }
          safeStudio("packsObserver", () => {
            try {
              const info = data ? JSON.parse(data) : null;
              if (Array.isArray(info?.removeRootAttributes)) {
                for (const attr of info.removeRootAttributes) {
                  document.documentElement.removeAttribute(attr);
                }
              }
            } catch {}
            this._loadPackStudioState(true);
          });
        },
      };

      Services.obs.addObserver(tabTopicObserver, "loom-studio-select-tab");
      Services.obs.addObserver(localeObserver, "intl:app-locales-changed");
      Services.obs.addObserver(packsObserver, _loomPacks.PACKS_CHANGED_TOPIC);

      this._loadPackStudioState(false);

      this._syncStatsTicker();

      const onVisibilityChange = () => {
        safeStudio("visibilityChange", () => {
          this._syncStatsTicker();
          this._syncPreviewClockTicker();
        });
      };
      document.addEventListener("visibilitychange", onVisibilityChange);

      const syncSearchVisibility = () => {
        safeStudio("syncSearchVisibility", () => {
          if (!this._container) {
            return;
          }
          const searchInput = document.getElementById("searchInput");
          const query = (searchInput?.value || "")
            .trim()
            .toLocaleLowerCase(getActiveLocale());
          const inSearch = Boolean(query);

          this._container.classList.toggle("is-search-mode", inSearch);
          if (!inSearch) {
            this._container.classList.remove("visually-hidden");
            for (const group of this._container.querySelectorAll(".loom-group")) {
              group.hidden = false;
            }
            this._selectTab(this._activeTab);
            return;
          }

          // Make all 5 Loom Studio tabs searchable by unhiding only groups that match the query
          let anyMatch = false;
          for (const [, panel] of this._tabPanels.entries()) {
            let panelMatched = false;
            for (const group of panel.querySelectorAll(".loom-group")) {
              const text = (group.textContent || "").toLocaleLowerCase(
                getActiveLocale()
              );
              const matched = text.includes(query);
              group.hidden = !matched;
              if (matched) {
                panelMatched = true;
                anyMatch = true;
              }
            }
            panel.hidden = !panelMatched;
          }
          this._container.hidden = !anyMatch;
          this._container.classList.toggle("visually-hidden", !anyMatch);
          if (anyMatch) {
            const noResults = document.getElementById("no-results-message");
            if (noResults) {
              noResults.hidden = true;
            }
          }
        });
      };

      const onPaneShown = e => {
        safeStudio("onPaneShown", () => {
          if (!this._container) {
            return;
          }
          if (e.detail?.category === "paneLoom") {
            this._container.classList.remove("is-search-mode", "visually-hidden");
            for (const group of this._container.querySelectorAll(".loom-group")) {
              group.hidden = false;
            }
            this._consumePendingTab();
            this._selectTab(this._activeTab);
            this._refreshAll();
            this._syncStatsTicker();
            this._syncPreviewClockTicker();
          } else if (e.detail?.category === "paneSearchResults") {
            this._stopStatsTicker();
            syncSearchVisibility();
          } else {
            this._stopStatsTicker();
            this._stopPreviewClockTicker();
          }
        });
      };

      const onPageHide = () => {
        safeStudio("pagehide", () => {
          this._stopStatsTicker();
          this._stopPreviewClockTicker();
        });
      };

      window.addEventListener("PreferencesSearchCompleted", syncSearchVisibility);
      document.addEventListener("paneshown", onPaneShown);
      window.addEventListener("pagehide", onPageHide);

      window.addEventListener(
        "unload",
        () => {
          try {
            window.removeEventListener(
              "PreferencesSearchCompleted",
              syncSearchVisibility
            );
            document.removeEventListener("paneshown", onPaneShown);
            document.removeEventListener("visibilitychange", onVisibilityChange);
            window.removeEventListener("pagehide", onPageHide);
          } catch {}
          try {
            Services.prefs.removeObserver("loom.", prefObserver);
          } catch {}
          try {
            Services.prefs.removeObserver("sidebar.visibility", prefObserver);
          } catch {}
          try {
            Services.prefs.removeObserver("sidebar.position_start", prefObserver);
          } catch {}
          try {
            Services.prefs.removeObserver("sidebar.main.tools", prefObserver);
          } catch {}
          try {
            Services.prefs.removeObserver(
              "browser.contentblocking.category",
              prefObserver
            );
          } catch {}
          try {
            Services.prefs.removeObserver(
              "layout.css.prefers-color-scheme.content-override",
              prefObserver
            );
          } catch {}
          for (const wp of watchedExtraPrefs) {
            try {
              Services.prefs.removeObserver(wp, prefObserver);
            } catch {}
          }
          try {
            Services.obs.removeObserver(
              tabTopicObserver,
              "loom-studio-select-tab"
            );
          } catch {}
          try {
            Services.obs.removeObserver(localeObserver, "intl:app-locales-changed");
          } catch {}
          try {
            Services.obs.removeObserver(
              packsObserver,
              _loomPacks.PACKS_CHANGED_TOPIC
            );
          } catch {}
          this._stopStatsTicker();
          this._stopPreviewClockTicker();
          if (this._resetBtnTimer) {
            window.clearTimeout(this._resetBtnTimer);
            this._resetBtnTimer = null;
          }
          if (this._sleepBtnTimer) {
            window.clearTimeout(this._sleepBtnTimer);
            this._sleepBtnTimer = null;
          }
          this._syncCallbacks = [];
          this._statEls = null;
          this._lastStatsKey = "";
        },
        { once: true }
      );
    });
  },

  _stopStatsTicker() {
    if (this._statsTimer) {
      window.clearInterval(this._statsTimer);
      this._statsTimer = null;
    }
  },

  _syncStatsTicker() {
    this._stopStatsTicker();
    if (
      window.closed ||
      document.hidden ||
      document.visibilityState !== "visible" ||
      !this._container ||
      this._container.hidden
    ) {
      return;
    }
    this._statsTimer = window.setInterval(() => {
      if (
        !window.closed &&
        !document.hidden &&
        document.visibilityState === "visible" &&
        this._container &&
        !this._container.hidden
      ) {
        this._refreshStats();
      } else {
        this._stopStatsTicker();
      }
    }, 3000);
  },

  _stopPreviewClockTicker() {
    if (this._previewClockTimer) {
      window.clearInterval(this._previewClockTimer);
      this._previewClockTimer = null;
    }
  },

  _syncPreviewClockTicker() {
    this._stopPreviewClockTicker();
    if (
      window.closed ||
      document.hidden ||
      document.visibilityState !== "visible" ||
      !this._container ||
      this._container.hidden ||
      this._activeTab !== "newtab" ||
      typeof this._updateNewTabPreviewClock !== "function"
    ) {
      return;
    }
    const showClock = getPref("loom.newtab.showClock", "bool", true);
    if (!showClock) {
      return;
    }
    const showSeconds = getPref("loom.newtab.showSeconds", "bool", false);
    this._previewClockTimer = window.setInterval(
      () => {
        if (
          !window.closed &&
          !document.hidden &&
          document.visibilityState === "visible" &&
          this._container &&
          !this._container.hidden &&
          this._activeTab === "newtab"
        ) {
          safeStudio("previewClock", () => this._updateNewTabPreviewClock?.());
        } else {
          this._stopPreviewClockTicker();
        }
      },
      showSeconds ? 1000 : 15000
    );
  },

  _tPack(packId, key) {
    if (!key) {
      return "";
    }
    const dict = this._packLocales?.get(packId);
    if (dict && Object.hasOwn(dict, key)) {
      return dict[key];
    }
    const base = t(key);
    if (base && base !== key) {
      return base;
    }
    if (this._packLocales) {
      for (const d of this._packLocales.values()) {
        if (d && Object.hasOwn(d, key)) {
          return d[key];
        }
      }
    }
    return base;
  },

  _getAllStudioTabs() {
    const tabs = [...STUDIO_TABS];
    const seen = new Set(tabs.map(tb => tb.id));
    for (const entry of this._packSchemas || []) {
      const tabDef = entry?.schema?.tab;
      if (!tabDef?.id || seen.has(tabDef.id)) {
        continue;
      }
      seen.add(tabDef.id);
      tabs.splice(2, 0, {
        id: tabDef.id,
        labelKey: tabDef.labelKey || tabDef.id,
        icon: tabDef.icon || "package",
        packId: entry.pack.id,
      });
    }
    return tabs;
  },

  _syncPackStudioStyles() {
    const activePacks = _loomPacks.getRuntimeSnapshot();
    const desired = new Set();
    for (const pack of activePacks) {
      for (const href of pack.styles?.studio || []) {
        desired.add(href);
      }
    }
    for (const link of Array.from(
      document.querySelectorAll('link[data-loom-pack="studio"]')
    )) {
      const href = link.getAttribute("href") || "";
      if (!desired.has(href)) {
        link.remove();
      } else {
        desired.delete(href);
      }
    }
    const head = document.head || document.documentElement;
    for (const href of desired) {
      const link = document.createElementNS(XHTML_NS, "link");
      link.setAttribute("rel", "stylesheet");
      link.setAttribute("href", href);
      link.setAttribute("data-loom-pack", "studio");
      head.appendChild(link);
    }
  },

  async _loadPackStudioState(forceRender = false) {
    try {
      const loc = getActiveLocale();
      this._packLocales = this._packLocales || new Map();
      this._packCatalog = await _loomPacks.loadCatalog(false);
      await _loomPacks.rebuildRuntimeSnapshot();

      const activePacks = _loomPacks.getRuntimeSnapshot();
      const schemas = [];
      for (const pack of activePacks) {
        const dict = await _loomPacks.getPackLocaleDict(pack.id, loc);
        this._packLocales.set(pack.id, dict);
        const schema = await _loomPacks.getPackStudioSchema(pack.id);
        if (schema && schema.tab?.id) {
          schemas.push({ pack, schema, dict });
        }
      }
      // Also load locale dicts for installed-but-disabled & catalog packs for display
      for (const rec of _loomPacks.getInstalledRecords()) {
        if (!this._packLocales.has(rec.id)) {
          const dict = await _loomPacks.getPackLocaleDict(rec.id, loc);
          this._packLocales.set(rec.id, dict);
        }
      }
      this._packSchemas = schemas;
      this._syncPackStudioStyles();

      const allTabIds = new Set(this._getAllStudioTabs().map(tb => tb.id));
      if (!allTabIds.has(this._activeTab)) {
        this._activeTab = "packs";
      }
      if (forceRender || this._container) {
        this._renderSection();
      }
    } catch (err) {
      console.error("[LoomStudio:_loadPackStudioState]", err);
    }
  },

  _renderSection() {
    safeStudio("renderSection", () => {
      if (!this._container) {
        return;
      }
      this._syncCallbacks = [];
      this._tabButtons = new Map();
      this._tabPanels = new Map();
      this._lastStatsKey = "";
      this._container.textContent = "";

      const tabNav = this._buildTabBar();

      const panels = {
        appearance: this._buildAppearanceTab(),
        packs: this._buildPacksTab(),
        spaces: this._buildSpacesTab(),
        sidebar: this._buildSidebarTab(),
        newtab: this._buildNewTabTab(),
        browsing: this._buildBrowsingTab(),
        privacy: this._buildPrivacyTab(),
        sync: this._buildSyncTab(),
        system: this._buildSystemTab(),
        about: this._buildAboutTab(),
      };

      for (const entry of this._packSchemas || []) {
        const tid = entry?.schema?.tab?.id;
        if (tid && !Object.hasOwn(panels, tid)) {
          panels[tid] = this._buildSchemaPackTab(entry);
        }
      }

      const panelNodes = [];
      for (const [id, panel] of Object.entries(panels)) {
        panel.id = `loom-tabpanel-${id}`;
        panel.setAttribute("role", "tabpanel");
        panel.setAttribute("aria-labelledby", `loom-tab-${id}`);
        panel.classList.add("loom-tab-panel");
        this._tabPanels.set(id, panel);
        panelNodes.push(panel);
      }

      this._container.append(
        this._buildHeader(),
        this._buildMetricsStrip(),
        tabNav,
        ...panelNodes,
        this._buildFooter()
      );

      if (!this._tabPanels.has(this._activeTab)) {
        this._activeTab = "appearance";
      }
      this._selectTab(this._activeTab);
      this._refreshAll();
      this._syncPreviewClockTicker();
    });
  },

  _consumePendingTab() {
    try {
      const pending = Services.prefs.getStringPref(
        "loom.studio.pendingTab",
        ""
      );
      const allTabs = this._getAllStudioTabs();
      if (pending && allTabs.some(tab => tab.id === pending)) {
        this._activeTab = pending;
        if (this._tabPanels.has(pending)) {
          this._selectTab(pending);
        }
        Services.prefs.clearUserPref("loom.studio.pendingTab");
      }
    } catch {}
  },

  _selectTab(tabId) {
    if (!this._tabPanels.has(tabId)) {
      return;
    }
    this._activeTab = tabId;
    for (const [id, btn] of this._tabButtons.entries()) {
      const active = id === tabId;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
      btn.setAttribute("tabindex", active ? "0" : "-1");
    }
    for (const [id, panel] of this._tabPanels.entries()) {
      panel.hidden = id !== tabId;
    }
    syncUnifiedRailState?.(tabId);
    this._syncPreviewClockTicker();
  },

  _buildTabBar() {
    const bar = el("nav", {
      className: "loom-studio-tabs",
      role: "tablist",
      "aria-label": t("studio.title"),
    });

    const allTabs = this._getAllStudioTabs();
    const tabIds = allTabs.map(tab => tab.id);
    for (const tab of allTabs) {
      const labelText = tab.packId
        ? this._tPack(tab.packId, tab.labelKey)
        : t(tab.labelKey);
      const btn = el(
        "button",
        {
          id: `loom-tab-${tab.id}`,
          type: "button",
          role: "tab",
          "aria-controls": `loom-tabpanel-${tab.id}`,
          className: "loom-studio-tab",
          onClick: () => this._selectTab(tab.id),
          onKeydown: e => {
            const idx = tabIds.indexOf(tab.id);
            let nextIdx = -1;
            if (e.key === "ArrowRight") {
              nextIdx = (idx + 1) % tabIds.length;
            } else if (e.key === "ArrowLeft") {
              nextIdx = (idx - 1 + tabIds.length) % tabIds.length;
            } else if (e.key === "Home") {
              nextIdx = 0;
            } else if (e.key === "End") {
              nextIdx = tabIds.length - 1;
            }
            if (nextIdx >= 0) {
              e.preventDefault();
              const nextId = tabIds[nextIdx];
              this._selectTab(nextId);
              this._tabButtons.get(nextId)?.focus();
            }
          },
        },
        svgIcon(tab.icon, 13),
        el("span", {}, labelText)
      );
      this._tabButtons.set(tab.id, btn);
      bar.appendChild(btn);
    }

    return bar;
  },

  _buildHeader() {
    const resetBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn-secondary",
        onClick: () => {
          const prefs = [
            "loom.ui.mood",
            "loom.ui.accent",
            "loom.ui.websiteThemeAutoSync",
            "loom.ui.density",
            "loom.ui.ambientTint.enabled",
            "loom.ui.ambientTint.intensity",
            "loom.ui.floatingCanvas",
            "loom.ui.canvasGap",
            "loom.ui.canvasRadius",
            "loom.ui.sidebarWidth",
            "loom.ui.dimDiscardedTabs",
            "loom.ui.showRamPill",
            "loom.ui.startupAnimation.enabled",
            "loom.ui.fullscreenTransition.enabled",
            "loom.ui.windowControlsSide",
            "loom.updates.autoInstall",
            "layout.css.prefers-color-scheme.content-override",
            "loom.sidebar.toolsPosition",
            "loom.sidebar.statusPosition",
            "loom.sidebar.showSettingsBtn",
            "loom.sidebar.showCommandBtn",
            "loom.sidebar.showDevKitBtn",
            "loom.sidebar.showDockFlipBtn",
            "loom.sidebar.showNativeCustomize",
            "loom.tabs.autoDiscard.enabled",
            "loom.tabs.autoDiscard.timeoutMs",
            "loom.features.commandBar.enabled",
            "loom.features.focusMode.enabled",
            "loom.features.mediaBar.enabled",
            "loom.features.spaces.enabled",
            "loom.features.glance.enabled",
            "loom.features.devkit.enabled",
            "loom.features.cleanCopy.enabled",
            "loom.spaces.active",
            "loom.spaces.list",
            "loom.spaces.pinnedGlobal",
            "loom.spaces.showNameInSidebar",
            "loom.devkit.perfHud",
            "loom.newtab.showClock",
            "loom.newtab.clock24h",
            "loom.newtab.clockStyle",
            "loom.newtab.clockSize",
            "loom.newtab.showSeconds",
            "loom.newtab.showGreeting",
            "loom.newtab.userName",
            "loom.newtab.customNote",
            "loom.newtab.layout",
            "loom.newtab.showSearch",
            "loom.newtab.searchStyle",
            "loom.newtab.backdrop",
            "loom.newtab.wallpaperUrl",
            "loom.newtab.showQuickLinks",
            "loom.newtab.quickLinks",
            "loom.newtab.showScratchpad",
            "loom.newtab.showFocusTimer",
            "loom.newtab.showSpaceBadge",
            "loom.newtab.showBrandFooter",
            "loom.perf.mode",
            "loom.perf.reduceMotion",
            "loom.perf.blur",
            "loom.perf.shadows",
            "loom.perf.animations",
            "loom.perf.tabPreviewAnim",
            "browser.contentblocking.category",
          ];
          this._batching = true;
          try {
            for (const p of prefs) {
              try {
                Services.prefs.clearUserPref(p);
              } catch {}
            }
            applyPerformanceMode("normal");
            setPref("sidebar.visibility", "string", "expand-on-hover");
            setPref("sidebar.position_start", "bool", true);
            setPref(
              "sidebar.main.tools",
              "string",
              "history,bookmarks,syncedtabs"
            );
          } finally {
            this._batching = false;
          }
          this._editingSpaceId = null;
          this._refreshAll();
          resetBtn.textContent = t("studio.resetDone");
          resetBtn.disabled = true;
          if (this._resetBtnTimer) {
            window.clearTimeout(this._resetBtnTimer);
          }
          this._resetBtnTimer = window.setTimeout(() => {
            this._resetBtnTimer = null;
            if (resetBtn.isConnected) {
              resetBtn.textContent = t("studio.resetAll");
              resetBtn.disabled = false;
            }
          }, 1600);
        },
      },
      t("studio.resetAll")
    );

    return el(
      "header",
      { className: "loom-studio-header" },
      el(
        "div",
        { className: "loom-studio-title-wrap" },
        el(
          "div",
          { className: "loom-studio-eyebrow" },
          el("img", {
            className: "loom-studio-eyebrow-mark",
            src: "chrome://branding/content/about-logo.svg",
            alt: "",
            width: "15",
            height: "15",
          }),
          el("span", {}, "LOOM STUDIO · EDAP DIGITAL")
        ),
        el(
          "h1",
          { className: "loom-studio-h1" },
          el("span", {}, t("studio.title")),
          el("span", { className: "loom-beta-badge is-lg" }, "BETA")
        ),
        el("p", { className: "loom-studio-subtitle" }, t("studio.subtitle"))
      ),
      resetBtn
    );
  },

  _buildMetricsStrip() {
    const activeVal = el("span", { className: "loom-metric-val" }, "0");
    const sleepingVal = el("span", { className: "loom-metric-val" }, "0");
    const ramVal = el("span", { className: "loom-metric-val" }, "—");
    const procSub = el("span", { className: "loom-metric-sub" }, "");
    const savedVal = el("span", { className: "loom-metric-val" }, t("metrics.ready"));

    this._statEls = { activeVal, sleepingVal, ramVal, procSub, savedVal };

    const sleepBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn-primary",
        onClick: async () => {
          sleepBtn.disabled = true;
          let slept = 0;
          try {
            slept = await sleepAllBackgroundTabs();
            if (sleepBtn.isConnected) {
              sleepBtn.textContent =
                slept > 0
                  ? t("metrics.sleptCount", { count: slept })
                  : t("metrics.trimmed");
            }
            this._refreshStats();
            window.setTimeout(() => {
              if (!window.closed && this._statEls) {
                this._refreshLiveMemory();
              }
            }, 450);
          } catch (e) {
            console.error("Loom Studio sleepAllBackgroundTabs failed:", e);
          } finally {
            if (this._sleepBtnTimer) {
              window.clearTimeout(this._sleepBtnTimer);
            }
            this._sleepBtnTimer = window.setTimeout(() => {
              this._sleepBtnTimer = null;
              if (sleepBtn.isConnected) {
                sleepBtn.textContent = t("metrics.trimBtn");
                sleepBtn.disabled = false;
              }
            }, 1800);
          }
        },
      },
      t("metrics.trimBtn")
    );

    return el(
      "div",
      { className: "loom-metrics-bar" },
      el(
        "div",
        { className: "loom-metrics-group" },
        el(
          "div",
          { className: "loom-metric-cell" },
          el("span", { className: "loom-metric-label" }, t("metrics.ramUsage")),
          el("div", { className: "loom-metric-inline" }, ramVal, procSub)
        ),
        el("div", { className: "loom-metric-sep" }),
        el(
          "div",
          { className: "loom-metric-cell" },
          el("span", { className: "loom-metric-label" }, t("metrics.active")),
          activeVal
        ),
        el("div", { className: "loom-metric-sep" }),
        el(
          "div",
          { className: "loom-metric-cell" },
          el("span", { className: "loom-metric-label" }, t("metrics.sleeping")),
          sleepingVal
        ),
        el("div", { className: "loom-metric-sep" }),
        el(
          "div",
          { className: "loom-metric-cell" },
          el("span", { className: "loom-metric-label" }, t("metrics.saved")),
          savedVal
        )
      ),
      sleepBtn
    );
  },

  _buildLanguageRow() {
    const pillGroup = el("div", { className: "loom-segmented" });
    const btns = [];
    let hasMissing = false;

    for (const loc of LOOM_LOCALES) {
      const installed = isLocaleInstalled(loc.code);
      if (!installed) {
        hasMissing = true;
      }
      const b = el(
        "button",
        {
          type: "button",
          className: "loom-seg-btn",
          disabled: installed ? null : "",
          title: installed
            ? loc.nativeName
            : t("lang.missingPack", { lang: loc.nativeName }),
          onClick: () => {
            if (installed && loc.code !== getActiveLocale()) {
              setBrowserLocale(loc.code);
            }
          },
        },
        loc.nativeName
      );
      btns.push({ btn: b, code: loc.code });
      pillGroup.appendChild(b);
    }

    this._syncCallbacks.push(() => {
      const cur = getActiveLocale();
      for (const { btn, code } of btns) {
        const active = code === cur;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      }
    });

    const missingLoc = LOOM_LOCALES.find(l => !isLocaleInstalled(l.code));
    return el(
      "div",
      { className: "loom-row loom-row-wrap" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("lang.rowTitle")),
        el(
          "div",
          { className: "loom-row-desc" },
          hasMissing && missingLoc
            ? t("lang.missingPack", { lang: missingLoc.nativeName })
            : t("lang.rowDesc")
        )
      ),
      pillGroup
    );
  },

  /* ------------------------------------------------------------------------
   * TAB 1: Appearance, Language & Canvas
   * ------------------------------------------------------------------------ */

  _buildLivePreviewCard() {
    const specsEl = el("span", { className: "loom-preview-specs" }, "");
    const pvSpaceDot = el("span", { className: "loom-pv-space-dot" });
    const pvSpaceName = el("span", {}, "Loom");

    const pvSidebar = el(
      "div",
      { className: "loom-preview-sidebar" },
      el(
        "div",
        { className: "loom-pv-dock" },
        el("span", { className: "loom-pv-space" }, pvSpaceDot, pvSpaceName),
        el(
          "span",
          { className: "loom-pv-icons" },
          el("span", {}),
          el("span", {})
        )
      ),
      el(
        "div",
        { className: "loom-pv-tabs" },
        el("div", { className: "loom-pv-tab is-active" }),
        el("div", { className: "loom-pv-tab" }),
        el("div", { className: "loom-pv-tab is-sleeping" })
      )
    );

    const pvCanvas = el(
      "div",
      { className: "loom-preview-canvas" },
      el("div", { className: "loom-pv-line-lg" }),
      el("div", { className: "loom-pv-line-md" }),
      el(
        "div",
        { className: "loom-pv-cards" },
        el("div", { className: "loom-pv-mini-card is-accent" }, el("span", {}), el("span", {})),
        el("div", { className: "loom-pv-mini-card" }, el("span", {}), el("span", {})),
        el("div", { className: "loom-pv-mini-card" }, el("span", {}), el("span", {}))
      )
    );

    const pvBody = el(
      "div",
      { className: "loom-preview-body" },
      pvSidebar,
      pvCanvas
    );

    const stage = el(
      "div",
      { className: "loom-preview-stage", "aria-hidden": "true" },
      el(
        "div",
        { className: "loom-preview-chrome" },
        el(
          "div",
          { className: "loom-preview-dots" },
          el("span", {}),
          el("span", {}),
          el("span", {})
        ),
        el("div", { className: "loom-preview-url" }, "loom.edap.digital")
      ),
      pvBody
    );

    this._syncCallbacks.push(() => {
      const moodId = normalizeMoodId(getPref("loom.ui.mood", "string", "obsidian"));
      const accentId = normalizeAccentId(getPref("loom.ui.accent", "string", "mono"));
      const density = getPref("loom.ui.density", "string", "normal");
      const floating = getPref("loom.ui.floatingCanvas", "bool", true);
      const gap = floating
        ? Math.max(0, Math.min(20, getPref("loom.ui.canvasGap", "int", 8)))
        : 0;
      const radius = floating
        ? Math.max(0, Math.min(20, getPref("loom.ui.canvasRadius", "int", 12)))
        : 0;
      const ambient = getPref("loom.ui.ambientTint.enabled", "bool", true);
      const ambientIntensity = getPref(
        "loom.ui.ambientTint.intensity",
        "string",
        "subtle"
      );
      const dimDiscarded = getPref("loom.ui.dimDiscardedTabs", "bool", true);
      const sidebarWidth = Math.max(
        180,
        Math.min(340, getPref("loom.ui.sidebarWidth", "int", 220))
      );
      const posStart = getPref("sidebar.position_start", "bool", true);
      const toolsPos = getPref("loom.sidebar.toolsPosition", "string", "top");
      const spacesEnabled = getPref("loom.features.spaces.enabled", "bool", true);
      const showSpaceName = getPref("loom.spaces.showNameInSidebar", "bool", true);

      const spaces = readSpaces();
      const activeId = getPref("loom.spaces.active", "string", spaces[0]?.id || "general");
      const activeSpace = spaces.find(s => s.id === activeId) || spaces[0];
      if (spacesEnabled && showSpaceName && activeSpace) {
        pvSpaceDot.hidden = false;
        pvSpaceDot.style.backgroundColor = activeSpace.color;
        pvSpaceName.textContent = localizeSpaceName(activeSpace);
      } else {
        pvSpaceDot.hidden = true;
        pvSpaceName.textContent = "Loom";
      }

      pvBody.style.setProperty("--pv-gap", `${Math.max(0, Math.round(gap * 0.75))}px`);
      pvBody.style.setProperty("--pv-radius", `${Math.max(0, Math.round(radius * 0.65))}px`);
      pvBody.style.setProperty("--pv-sidebar-w", `${Math.round(sidebarWidth * 0.56)}px`);
      pvBody.setAttribute("data-side", posStart ? "left" : "right");
      pvBody.setAttribute("data-ambient", ambient ? ambientIntensity : "off");
      pvBody.setAttribute("data-density", density);
      pvBody.setAttribute("data-dim", String(dimDiscarded));
      pvSidebar.setAttribute("data-tools", toolsPos === "bottom" ? "bottom" : "top");

      const allMoods = getAllMoods();
      const allAccents = getAllAccents();
      const moodObj = allMoods.find(m => m.id === moodId) || allMoods[0];
      const accentObj = allAccents.find(a => a.id === accentId) || allAccents[0];
      const moodLabel = moodObj.packId
        ? this._tPack(moodObj.packId, moodObj.nameKey)
        : t(moodObj.nameKey);
      const accentLabel = accentObj.packId
        ? this._tPack(accentObj.packId, accentObj.labelKey)
        : t(accentObj.labelKey);
      const floatTxt = floating
        ? `${t("preview.floatingOn")} ${gap}px · R${radius}`
        : t("preview.floatingOff");
      const ambTxt = ambient ? t("preview.ambientOn") : t("preview.ambientOff");
      specsEl.textContent = `${moodLabel} · ${accentLabel} · ${floatTxt} · ${ambTxt}`;
    });

    let folded = false;
    const foldBtn = el(
      "button",
      {
        type: "button",
        className: "loom-preview-fold-btn",
        title: t("preview.collapse"),
        "aria-expanded": "true",
        onClick: () => {
          folded = !folded;
          stage.hidden = folded;
          foldBtn.textContent = folded ? "▾" : "▴";
          foldBtn.title = folded ? t("preview.expand") : t("preview.collapse");
          foldBtn.setAttribute("aria-expanded", String(!folded));
          card.classList.toggle("is-folded", folded);
        },
      },
      "▴"
    );

    const card = el(
      "div",
      { className: "loom-live-preview-card" },
      el(
        "div",
        { className: "loom-preview-head" },
        el("span", { className: "loom-preview-title" }, t("preview.label")),
        el("div", { className: "loom-preview-head-right" }, specsEl, foldBtn)
      ),
      stage
    );
    return card;
  },

  _buildAppearanceTab() {
    const swatchGrid = el("div", { className: "loom-mood-grid" });
    const moodButtons = [];

    for (const mood of getAllMoods()) {
      const preview = el(
        "div",
        {
          className: "loom-mood-preview",
          style: { backgroundColor: mood.bg },
        },
        el("span", {
          className: "loom-mood-bar",
          style: { backgroundColor: mood.surface },
        }),
        el(
          "span",
          {
            className: "loom-mood-canvas",
            style: { backgroundColor: mood.surface },
          },
          el("span", {
            className: "loom-mood-dot",
            style: { backgroundColor: mood.dot },
          })
        )
      );

      const moodName = mood.packId
        ? this._tPack(mood.packId, mood.nameKey)
        : t(mood.nameKey);
      const moodDesc = mood.packId
        ? this._tPack(mood.packId, mood.descKey)
        : t(mood.descKey);

      const btn = el(
        "button",
        {
          type: "button",
          className: "loom-mood-card",
          "data-mood": mood.id,
          onClick: () => {
            const normMood = normalizeMoodId(mood.id);
            setPref("loom.ui.websiteThemeAutoSync", "bool", true);
            setPref("loom.ui.mood", "string", normMood);
            const isLightMood = isLightMoodId(normMood);
            setPref(
              "layout.css.prefers-color-scheme.content-override",
              "int",
              isLightMood ? 1 : 0
            );
          },
        },
        preview,
        el("span", { className: "loom-mood-name" }, moodName),
        el("span", { className: "loom-mood-desc" }, moodDesc)
      );
      moodButtons.push(btn);
      swatchGrid.appendChild(btn);
    }

    const accentRow = el("div", { className: "loom-accent-strip" });
    const accentButtons = [];
    for (const acc of getAllAccents()) {
      const accLabel = acc.packId
        ? this._tPack(acc.packId, acc.labelKey)
        : t(acc.labelKey);
      const btn = el(
        "button",
        {
          type: "button",
          className: "loom-accent-pill",
          "data-accent": acc.id,
          onClick: () => setPref("loom.ui.accent", "string", acc.id),
        },
        el("span", {
          className: "loom-accent-swatch",
          style: { backgroundColor: acc.color },
        }),
        el("span", {}, accLabel)
      );
      accentButtons.push(btn);
      accentRow.appendChild(btn);
    }

    this._syncCallbacks.push(() => {
      const currentMood = normalizeMoodId(getPref("loom.ui.mood", "string", "obsidian"));
      const currentAccent = normalizeAccentId(getPref("loom.ui.accent", "string", "mono"));
      document.documentElement.setAttribute("data-loom-mood", currentMood);
      document.documentElement.setAttribute("data-loom-accent", currentAccent);

      for (const b of moodButtons) {
        const active = b.getAttribute("data-mood") === currentMood;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      }
      for (const b of accentButtons) {
        const active = b.getAttribute("data-accent") === currentAccent;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      }
    });

    return el(
      "div",
      { className: "loom-tab-stack" },
      this._buildLivePreviewCard(),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("lang.sectionTitle")),
        el("div", { className: "loom-surface-panel" }, this._buildLanguageRow())
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("appearance.surfaceGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          el("div", { className: "loom-panel-pad" }, swatchGrid),
          el(
            "div",
            { className: "loom-row loom-row-wrap" },
            el(
              "div",
              { className: "loom-row-copy" },
              el("div", { className: "loom-row-title" }, t("appearance.accentTitle")),
              el("div", { className: "loom-row-desc" }, t("appearance.accentDesc"))
            ),
            accentRow
          ),
          this._makeToggleRow({
            title: t("appearance.ambientTitle"),
            desc: t("appearance.ambientDesc"),
            pref: "loom.ui.ambientTint.enabled",
            defaultValue: true,
          }),
          this._makeSegmentedRow({
            title: t("appearance.ambientIntensityTitle"),
            desc: t("appearance.ambientIntensityDesc"),
            pref: "loom.ui.ambientTint.intensity",
            type: "string",
            defaultValue: "subtle",
            options: [
              { value: "subtle", label: t("appearance.ambient.subtle") },
              { value: "balanced", label: t("appearance.ambient.balanced") },
              { value: "vivid", label: t("appearance.ambient.vivid") },
            ],
          }),
          this._makeSegmentedRow({
            title: t("appearance.webThemeTitle"),
            desc: t("appearance.webThemeDesc"),
            pref: "layout.css.prefers-color-scheme.content-override",
            type: "int",
            defaultValue: 2,
            options: [
              { value: 2, label: t("appearance.webTheme.auto") },
              { value: 0, label: t("appearance.webTheme.dark") },
              { value: 1, label: t("appearance.webTheme.light") },
            ],
            onSelect: () => {
              setPref("loom.ui.websiteThemeAutoSync", "bool", false);
            },
          })
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("appearance.canvasGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: t("appearance.floatingTitle"),
            desc: t("appearance.floatingDesc"),
            pref: "loom.ui.floatingCanvas",
            defaultValue: true,
          }),
          this._makeSegmentedRow({
            title: t("appearance.gapTitle"),
            desc: t("appearance.gapDesc"),
            pref: "loom.ui.canvasGap",
            type: "int",
            defaultValue: 8,
            options: CANVAS_GAPS,
          }),
          this._makeSegmentedRow({
            title: t("appearance.radiusTitle"),
            desc: t("appearance.radiusDesc"),
            pref: "loom.ui.canvasRadius",
            type: "int",
            defaultValue: 12,
            options: CANVAS_RADII,
          }),
          this._makeSegmentedRow({
            title: t("appearance.densityTitle"),
            desc: t("appearance.densityDesc"),
            pref: "loom.ui.density",
            type: "string",
            defaultValue: "normal",
            options: [
              { value: "compact", label: t("appearance.density.compact") },
              { value: "normal", label: t("appearance.density.normal") },
              { value: "spacious", label: t("appearance.density.spacious") },
            ],
          }),
          this._makeSegmentedRow({
            title: t("appearance.winControlsTitle"),
            desc: t("appearance.winControlsDesc"),
            pref: "loom.ui.windowControlsSide",
            type: "string",
            defaultValue: "right",
            options: [
              { value: "right", label: t("appearance.winControls.right") },
              { value: "left", label: t("appearance.winControls.left") },
            ],
          }),
          this._makeToggleRow({
            title: t("appearance.fsTransitionTitle"),
            desc: t("appearance.fsTransitionDesc"),
            pref: "loom.ui.fullscreenTransition.enabled",
            defaultValue: true,
          }),
          (() => {
            const row = this._makeToggleRow({
              title: t("appearance.startupAnimTitle"),
              desc: t("appearance.startupAnimDesc"),
              pref: "loom.ui.startupAnimation.enabled",
              defaultValue: true,
            });
            const previewBtn = el(
              "button",
              {
                type: "button",
                className: "loom-btn-secondary loom-btn-xs",
                onClick: () => {
                  window.browsingContext?.topChromeWindow?.LoomBrowser?.playStartupAnimation?.(
                    { force: true }
                  );
                },
              },
              t("appearance.startupAnimPreview")
            );
            const switchEl = row.querySelector(".loom-switch");
            if (switchEl) {
              const actions = el(
                "div",
                {
                  className: "loom-row-actions",
                  style: "display:inline-flex;align-items:center;gap:10px;",
                },
                previewBtn,
                switchEl
              );
              row.appendChild(actions);
            }
            return row;
          })()
        )
      )
    );
  },

  /* ------------------------------------------------------------------------
   * TAB 2: Full Custom Spaces Manager
   * ------------------------------------------------------------------------ */

  _buildSpacesTab() {
    const editorWrap = el("div", { className: "loom-spaces-editor" });
    this._spacesEditorWrap = editorWrap;

    const addSpaceBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn-primary",
        onClick: () => {
          const list = readSpaces();
          const nextNum = list.length + 1;
          const id = generateSpaceId(new Set(list.map(s => s.id)));
          const color = SPACE_COLORS[list.length % SPACE_COLORS.length];
          const iconKeys = Object.keys(SPACE_ICONS);
          const icon = iconKeys[list.length % iconKeys.length];
          list.push({
            id,
            name: t("spaces.newName", { n: nextNum }),
            icon,
            color,
            homeUrl: "",
          });
          this._editingSpaceId = id;
          this._focusSpaceNameId = id;
          writeSpaces(list);
        },
      },
      t("spaces.addBtn")
    );

    const resetSpacesBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn-secondary",
        onClick: () => {
          this._editingSpaceId = null;
          this._batching = true;
          try {
            writeSpaces(getDefaultSpacesForLocale());
            setPref("loom.spaces.active", "string", "general");
          } finally {
            this._batching = false;
          }
          this._refreshAll("loom.spaces.list");
        },
      },
      t("spaces.defaultsBtn")
    );

    this._syncCallbacks.push(changedPref => {
      if (
        !this._suppressSpacesRerender &&
        (!changedPref ||
          changedPref === "loom.spaces.list" ||
          changedPref === "loom.spaces.active")
      ) {
        this._renderSpacesEditor();
      }
    });

    return el(
      "div",
      { className: "loom-tab-stack" },
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("spaces.behaviorGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: t("spaces.enableTitle"),
            desc: t("spaces.enableDesc"),
            pref: "loom.features.spaces.enabled",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("spaces.pinnedGlobalTitle"),
            desc: t("spaces.pinnedGlobalDesc"),
            pref: "loom.spaces.pinnedGlobal",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("spaces.showNameTitle"),
            desc: t("spaces.showNameDesc"),
            pref: "loom.spaces.showNameInSidebar",
            defaultValue: true,
          })
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el(
          "div",
          { className: "loom-group-head-row" },
          el("h2", { className: "loom-group-title" }, t("spaces.customGroup")),
          el(
            "div",
            { className: "loom-btn-group" },
            resetSpacesBtn,
            addSpaceBtn
          )
        ),
        el("div", { className: "loom-surface-panel" }, editorWrap)
      )
    );
  },

  _renderSpacesEditor() {
    if (!this._spacesEditorWrap) {
      return;
    }
    const list = readSpaces();
    const fallbackId = list[0]?.id || "general";
    const activeId = getPref("loom.spaces.active", "string", fallbackId);
    const tabCounts = countTabsBySpace(fallbackId);
    this._spacesEditorWrap.textContent = "";

    list.forEach((space, idx) => {
      const isExpanded = this._editingSpaceId === space.id;
      const isActive = space.id === activeId;
      const count = tabCounts.get(space.id) || 0;
      const displayName = localizeSpaceName(space);

      const badgeShortcut =
        idx < 9 ? formatShortcut(`Alt+Shift+${idx + 1}`) : `#${idx + 1}`;
      const subParts = [t("spaces.tabsCount", { count })];
      if (space.homeUrl) {
        subParts.push(t("spaces.homePrefix", { url: space.homeUrl }));
      } else if (!isActive) {
        subParts.push(t("spaces.clickToEdit"));
      }

      const rowNameEl = el("span", { className: "loom-space-row-name" }, displayName);
      const rowSubEl = el("span", { className: "loom-space-row-sub" }, subParts.join(" · "));

      const activateBtn = el(
        "button",
        {
          type: "button",
          className: `loom-space-row-main${isActive ? " is-current" : ""}`,
          onClick: () => {
            this._editingSpaceId = isExpanded ? null : space.id;
            this._renderSpacesEditor();
          },
        },
        el(
          "span",
          { className: "loom-space-row-icon" },
          svgIcon(space.icon, 15),
          el("span", {
            className: "loom-space-row-dot",
            style: { backgroundColor: space.color },
          })
        ),
        el(
          "span",
          { className: "loom-space-row-info" },
          el(
            "span",
            { className: "loom-space-name-line" },
            rowNameEl,
            isActive
              ? el(
                  "span",
                  { className: "loom-space-active-badge" },
                  t("spaces.activeBadge")
                )
              : null
          ),
          rowSubEl
        ),
        el("kbd", { className: "loom-kbd" }, badgeShortcut)
      );

      const quickSwitchBtn = !isActive
        ? el(
            "button",
            {
              type: "button",
              className: "loom-btn-secondary loom-btn-xs",
              title: t("spaces.switchTitle", { name: displayName }),
              onClick: () => {
                const win = window.browsingContext?.topChromeWindow;
                if (win?.LoomBrowser?.switchSpace) {
                  win.LoomBrowser.switchSpace(space.id, true);
                } else {
                  setPref("loom.spaces.active", "string", space.id);
                }
              },
            },
            t("spaces.switchBtn")
          )
        : null;

      const moveUpBtn = el(
        "button",
        {
          type: "button",
          className: "loom-icon-mini",
          title: t("spaces.moveUp"),
          disabled: idx === 0 ? "" : null,
          onClick: () => {
            if (idx === 0) {
              return;
            }
            const next = readSpaces();
            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
            writeSpaces(next);
          },
        },
        "↑"
      );

      const moveDownBtn = el(
        "button",
        {
          type: "button",
          className: "loom-icon-mini",
          title: t("spaces.moveDown"),
          disabled: idx === list.length - 1 ? "" : null,
          onClick: () => {
            if (idx >= list.length - 1) {
              return;
            }
            const next = readSpaces();
            [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
            writeSpaces(next);
          },
        },
        "↓"
      );

      const editBtn = el(
        "button",
        {
          type: "button",
          className: "loom-btn-secondary loom-btn-xs",
          onClick: () => {
            this._editingSpaceId = isExpanded ? null : space.id;
            this._renderSpacesEditor();
          },
        },
        isExpanded ? t("spaces.closeBtn") : t("spaces.editBtn")
      );

      const deleteBtn = el(
        "button",
        {
          type: "button",
          className: "loom-btn-danger loom-btn-xs",
          title:
            list.length <= 1
              ? t("spaces.deleteDisabled")
              : t("spaces.deleteTitle"),
          disabled: list.length <= 1 ? "" : null,
          onClick: () => {
            if (list.length <= 1) {
              return;
            }
            const next = readSpaces().filter(s => s.id !== space.id);
            if (this._editingSpaceId === space.id) {
              this._editingSpaceId = null;
            }
            this._batching = true;
            try {
              if (activeId === space.id && next[0]) {
                setPref("loom.spaces.active", "string", next[0].id);
              }
              writeSpaces(next);
            } finally {
              this._batching = false;
            }
            this._refreshAll("loom.spaces.list");
          },
        },
        t("spaces.deleteBtn")
      );

      const topRow = el(
        "div",
        { className: "loom-space-row-top" },
        activateBtn,
        el(
          "div",
          { className: "loom-space-row-actions" },
          quickSwitchBtn,
          moveUpBtn,
          moveDownBtn,
          editBtn,
          deleteBtn
        )
      );

      const itemWrap = el("div", { className: "loom-space-editor-item" }, topRow);

      if (isExpanded) {
        const nameInput = el("input", {
          type: "text",
          className: "loom-text-input",
          maxlength: "40",
          value: displayName,
          placeholder: t("spaces.namePlaceholder"),
        });

        const urlInput = el("input", {
          type: "text",
          className: "loom-text-input",
          maxlength: "512",
          value: space.homeUrl || "",
          placeholder: t("spaces.homePlaceholder"),
        });
        urlInput.addEventListener("input", () => urlInput.setCustomValidity(""));

        const saveFieldChanges = () => {
          const cleanName = nameInput.value.trim();
          if (!cleanName) {
            return false;
          }
          const rawHome = urlInput.value.trim();
          const validHome = validateSpaceHomeUrl(rawHome);
          if (rawHome && !validHome) {
            urlInput.setCustomValidity(t("validation.invalidHomeUrl"));
            urlInput.reportValidity();
            return false;
          }
          urlInput.setCustomValidity("");
          const next = readSpaces();
          const target = next.find(s => s.id === space.id);
          if (target) {
            target.name = cleanName;
            target.homeUrl = validHome;
            // Suppress full editor DOM teardown during inline edits so blur/Tab/Save clicks never get swallowed
            this._suppressSpacesRerender = true;
            try {
              writeSpaces(next);
            } finally {
              this._suppressSpacesRerender = false;
            }
            rowNameEl.textContent = cleanName;
            const updatedParts = [t("spaces.tabsCount", { count })];
            if (validHome) {
              updatedParts.push(t("spaces.homePrefix", { url: validHome }));
            } else if (!isActive) {
              updatedParts.push(t("spaces.clickToEdit"));
            }
            rowSubEl.textContent = updatedParts.join(" · ");
          }
          return true;
        };

        const onKeyEnter = e => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (saveFieldChanges()) {
              this._editingSpaceId = null;
              this._renderSpacesEditor();
            }
          }
        };

        nameInput.addEventListener("change", saveFieldChanges);
        urlInput.addEventListener("change", saveFieldChanges);
        nameInput.addEventListener("keydown", onKeyEnter);
        urlInput.addEventListener("keydown", onKeyEnter);

        if (this._focusSpaceNameId === space.id) {
          this._focusSpaceNameId = null;
          window.requestAnimationFrame(() => {
            nameInput.focus();
            nameInput.select();
          });
        }

        const iconPicker = el("div", { className: "loom-icon-picker" });
        for (const iconKey of Object.keys(SPACE_ICONS)) {
          const iconBtn = el(
            "button",
            {
              type: "button",
              className: `loom-icon-choice${space.icon === iconKey ? " is-active" : ""}`,
              title: iconKey,
              onClick: () => {
                const next = readSpaces();
                const target = next.find(s => s.id === space.id);
                if (target) {
                  target.icon = iconKey;
                  writeSpaces(next);
                }
              },
            },
            svgIcon(iconKey, 14)
          );
          iconPicker.appendChild(iconBtn);
        }

        const colorPicker = el("div", { className: "loom-color-picker" });
        for (const hex of SPACE_COLORS) {
          const colBtn = el("button", {
            type: "button",
            className: `loom-color-choice${space.color.toLowerCase() === hex.toLowerCase() ? " is-active" : ""}`,
            style: { backgroundColor: hex },
            "aria-label": hex,
            onClick: () => {
              const next = readSpaces();
              const target = next.find(s => s.id === space.id);
              if (target) {
                target.color = hex;
                writeSpaces(next);
              }
            },
          });
          colorPicker.appendChild(colBtn);
        }

        const switchNowBtn = el(
          "button",
          {
            type: "button",
            className: "loom-btn-secondary loom-btn-xs",
            onClick: () => {
              saveFieldChanges();
              const win = window.browsingContext?.topChromeWindow;
              if (win?.LoomBrowser?.switchSpace) {
                win.LoomBrowser.switchSpace(space.id, true);
              } else {
                setPref("loom.spaces.active", "string", space.id);
              }
            },
          },
          t("spaces.switchNow")
        );

        const doneEditBtn = el(
          "button",
          {
            type: "button",
            className: "loom-btn-primary loom-btn-xs",
            onClick: () => {
              if (saveFieldChanges()) {
                this._editingSpaceId = null;
                this._renderSpacesEditor();
              }
            },
          },
          t("spaces.saveBtn")
        );

        const containerSelect = el(
          "select",
          { className: "loom-text-input loom-select" },
          ...[
            { id: 0, label: t("spaces.containerDefault") },
            { id: 1, label: t("spaces.containerPersonal") },
            { id: 2, label: t("spaces.containerWork") },
            { id: 3, label: t("spaces.containerBanking") },
            { id: 4, label: t("spaces.containerShopping") },
          ].map(opt =>
            el(
              "option",
              {
                value: String(opt.id),
                selected: (space.userContextId || 0) === opt.id ? "" : null,
              },
              opt.label
            )
          )
        );
        containerSelect.addEventListener("change", () => {
          safeStudio("spaceContainerChange", () => {
            const nextId = Math.max(0, Math.min(4, Number(containerSelect.value) || 0));
            const next = readSpaces();
            const target = next.find(s => s.id === space.id);
            if (target) {
              target.userContextId = nextId;
              writeSpaces(next);
            }
          });
        });

        const details = el(
          "div",
          { className: "loom-space-editor-body" },
          el(
            "div",
            { className: "loom-field-grid" },
            el(
              "label",
              { className: "loom-field" },
              el("span", { className: "loom-field-label" }, t("spaces.nameLabel")),
              nameInput
            ),
            el(
              "label",
              { className: "loom-field" },
              el("span", { className: "loom-field-label" }, t("spaces.homeLabel")),
              urlInput
            )
          ),
          el(
            "label",
            { className: "loom-field" },
            el("span", { className: "loom-field-label" }, t("spaces.containerLabel")),
            containerSelect
          ),
          el(
            "div",
            { className: "loom-field" },
            el("span", { className: "loom-field-label" }, t("spaces.iconLabel")),
            iconPicker
          ),
          el(
            "div",
            { className: "loom-space-editor-foot" },
            el(
              "div",
              { className: "loom-field" },
              el("span", { className: "loom-field-label" }, t("spaces.colorLabel")),
              colorPicker
            ),
            el("div", { className: "loom-btn-group" }, switchNowBtn, doneEditBtn)
          )
        );
        itemWrap.appendChild(details);
      }

      this._spacesEditorWrap.appendChild(itemWrap);
    });
  },

  /* ------------------------------------------------------------------------
   * TAB 3: Sidebar & Top Icons Customization
   * ------------------------------------------------------------------------ */

  _buildSidebarTab() {
    return el(
      "div",
      { className: "loom-tab-stack" },
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("sidebar.layoutGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeSegmentedRow({
            title: t("sidebar.toolsPosTitle"),
            desc: t("sidebar.toolsPosDesc"),
            pref: "loom.sidebar.toolsPosition",
            type: "string",
            defaultValue: "top",
            options: [
              { value: "top", label: t("sidebar.posTopRec") },
              { value: "bottom", label: t("sidebar.posBottom") },
            ],
          }),
          this._makeSegmentedRow({
            title: t("sidebar.statusPosTitle"),
            desc: t("sidebar.statusPosDesc"),
            pref: "loom.sidebar.statusPosition",
            type: "string",
            defaultValue: "bottom",
            options: [
              { value: "bottom", label: t("sidebar.posBottom") },
              { value: "top", label: t("sidebar.posTop") },
            ],
          }),
          this._makeSegmentedRow({
            title: t("sidebar.visibilityTitle"),
            desc: t("sidebar.visibilityDesc"),
            pref: "sidebar.visibility",
            type: "string",
            defaultValue: "expand-on-hover",
            options: [
              { value: "expand-on-hover", label: t("sidebar.vis.hover") },
              { value: "always-show", label: t("sidebar.vis.always") },
              { value: "hide-sidebar", label: t("sidebar.vis.hide") },
            ],
          }),
          this._makeSegmentedRow({
            title: t("sidebar.widthTitle"),
            desc: t("sidebar.widthDesc"),
            pref: "loom.ui.sidebarWidth",
            type: "int",
            defaultValue: 220,
            options: SIDEBAR_WIDTHS,
          }),
          this._makeSegmentedRow({
            title: t("sidebar.sideTitle"),
            desc: t("sidebar.sideDesc"),
            pref: "sidebar.position_start",
            type: "bool",
            defaultValue: true,
            options: [
              { value: true, label: t("sidebar.sideLeft") },
              { value: false, label: t("sidebar.sideRight") },
            ],
          }),
          this._makeToggleRow({
            title: t("tabPreview.settingTitle"),
            desc: t("tabPreview.settingDesc"),
            pref: "loom.ui.tabHoverPreview.enabled",
            defaultValue: true,
          })
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("sidebar.iconsGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: t("sidebar.settingsBtnTitle"),
            desc: t("sidebar.settingsBtnDesc"),
            pref: "loom.sidebar.showSettingsBtn",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("sidebar.cmdBtnTitle"),
            desc: t("sidebar.cmdBtnDesc"),
            pref: "loom.sidebar.showCommandBtn",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("sidebar.devBtnTitle"),
            desc: t("sidebar.devBtnDesc"),
            pref: "loom.sidebar.showDevKitBtn",
            defaultValue: false,
          }),
          this._makeToggleRow({
            title: t("sidebar.dockFlipBtnTitle"),
            desc: t("sidebar.dockFlipBtnDesc"),
            pref: "loom.sidebar.showDockFlipBtn",
            defaultValue: false,
          }),
          this._makeSidebarToolRow(
            "passwords",
            t("sidebar.toolPasswordsTitle"),
            t("sidebar.toolPasswordsDesc")
          ),
          this._makeSidebarToolRow(
            "history",
            t("sidebar.toolHistoryTitle"),
            t("sidebar.toolHistoryDesc")
          ),
          this._makeSidebarToolRow(
            "bookmarks",
            t("sidebar.toolBookmarksTitle"),
            t("sidebar.toolBookmarksDesc")
          ),
          this._makeSidebarToolRow(
            "syncedtabs",
            t("sidebar.toolSyncedTitle"),
            t("sidebar.toolSyncedDesc")
          ),
          this._makeToggleRow({
            title: t("sidebar.mediaTitle"),
            desc: t("sidebar.mediaDesc"),
            pref: "loom.features.mediaBar.enabled",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("sidebar.ramPillTitle"),
            desc: t("sidebar.ramPillDesc"),
            pref: "loom.ui.showRamPill",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("sidebar.nativeCustTitle"),
            desc: t("sidebar.nativeCustDesc"),
            pref: "loom.sidebar.showNativeCustomize",
            defaultValue: false,
          })
        )
      )
    );
  },

  _makeSidebarToolRow(toolName, title, desc) {
    const toggleBtn = el(
      "button",
      {
        type: "button",
        role: "switch",
        className: "loom-switch",
        "aria-label": title,
        onClick: () => toggleSidebarTool(toolName),
      },
      el("span", { className: "loom-switch-thumb" })
    );

    this._syncCallbacks.push(() => {
      const active = getSidebarToolsSet().has(toolName);
      toggleBtn.classList.toggle("is-on", active);
      toggleBtn.setAttribute("aria-checked", String(active));
    });

    return el(
      "div",
      { className: "loom-row" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, title),
        el("div", { className: "loom-row-desc" }, desc)
      ),
      toggleBtn
    );
  },

  /* ------------------------------------------------------------------------
   * TAB 4: New Tab / Home Screen Studio & Bespoke Loom Widgets
   * ------------------------------------------------------------------------ */

  _buildNewTabLivePreview() {
    const specsEl = el("span", { className: "loom-preview-specs" }, "");
    const pvBadgeDot = el("span", { className: "loom-nt-pv-badge-dot" });
    const pvBadgeLabel = el("span", {}, "Loom");
    const pvBadge = el("div", { className: "loom-nt-pv-badge" }, pvBadgeDot, pvBadgeLabel);

    const pvHH = el("span", { className: "loom-nt-pv-hh" }, "22");
    const pvColon = el("span", { className: "loom-nt-pv-colon" }, ":");
    const pvMM = el("span", { className: "loom-nt-pv-mm" }, "48");
    const pvSS = el("span", { className: "loom-nt-pv-ss", hidden: "" }, ":15");
    const pvAmPm = el("span", { className: "loom-nt-pv-ampm", hidden: "" }, "PM");
    const pvClock = el(
      "div",
      { className: "loom-nt-pv-clock" },
      pvHH,
      pvColon,
      pvMM,
      pvSS,
      pvAmPm
    );
    const pvWordmark = el(
      "div",
      { className: "loom-nt-pv-wordmark", hidden: "" },
      el("img", {
        src: "chrome://branding/content/about-logo.svg",
        alt: "",
        width: "16",
        height: "16",
      }),
      el("span", {}, "Loom")
    );
    const pvGreeting = el("div", { className: "loom-nt-pv-greeting" }, "");
    const pvNote = el("div", { className: "loom-nt-pv-note", hidden: "" }, "");
    const pvSearch = el(
      "div",
      { className: "loom-nt-pv-search" },
      el("span", { className: "loom-nt-pv-search-dot" }),
      el("span", { className: "loom-nt-pv-search-bar" })
    );
    const pvChips = el("div", { className: "loom-nt-pv-chips" });
    const pvScratchMini = el(
      "div",
      { className: "loom-nt-pv-widget" },
      el("span", { className: "loom-nt-pv-widget-bar" }),
      el("span", { className: "loom-nt-pv-widget-line" })
    );
    const pvTimerMini = el(
      "div",
      { className: "loom-nt-pv-widget" },
      el("span", { className: "loom-nt-pv-widget-num" }, "25:00")
    );
    const pvWidgets = el(
      "div",
      { className: "loom-nt-pv-widgets" },
      pvScratchMini,
      pvTimerMini
    );
    const pvBrandFoot = el(
      "div",
      { className: "loom-nt-pv-brand-foot" },
      el("img", {
        src: "chrome://branding/content/about-logo.svg",
        alt: "",
        width: "12",
        height: "12",
      }),
      el("span", {}, "Loom")
    );

    const pvInner = el(
      "div",
      { className: "loom-nt-pv-inner" },
      pvBadge,
      pvClock,
      pvWordmark,
      pvGreeting,
      pvNote,
      pvSearch,
      pvChips,
      pvWidgets,
      pvBrandFoot
    );

    const pvVideo = document.createElementNS("http://www.w3.org/1999/xhtml", "video");
    pvVideo.className = "loom-nt-pv-video";
    pvVideo.muted = true;
    pvVideo.loop = true;
    pvVideo.autoplay = true;
    pvVideo.playsInline = true;
    pvVideo.hidden = true;

    const pvVeil = el("div", { className: "loom-nt-pv-veil", hidden: true });

    const stage = el(
      "div",
      { className: "loom-nt-pv-stage", "aria-hidden": "true" },
      pvVideo,
      pvVeil,
      pvInner
    );
    let pvMediaToken = 0;

    const updateClockDigits = () => {
      const clock24h = getPref("loom.newtab.clock24h", "bool", true);
      const showSeconds = getPref("loom.newtab.showSeconds", "bool", false);
      const now = new Date();
      const h24 = now.getHours();
      const mm = String(now.getMinutes()).padStart(2, "0");
      const ss = String(now.getSeconds()).padStart(2, "0");
      if (clock24h) {
        pvHH.textContent = String(h24).padStart(2, "0");
        pvMM.textContent = mm;
        pvAmPm.hidden = true;
      } else {
        pvHH.textContent = String(h24 % 12 || 12).padStart(2, "0");
        pvMM.textContent = mm;
        pvAmPm.textContent = h24 >= 12 ? "PM" : "AM";
        pvAmPm.hidden = false;
      }
      pvSS.hidden = !showSeconds;
      pvSS.textContent = `:${ss}`;
      return now;
    };
    this._updateNewTabPreviewClock = updateClockDigits;

    this._syncCallbacks.push(changedPref => {
      const showClock = getPref("loom.newtab.showClock", "bool", true);
      const rawClockStyle = getPref("loom.newtab.clockStyle", "string", "minimal");
      const rawClockSize = getPref("loom.newtab.clockSize", "string", "normal");
      const clockStyle = VALID_CLOCK_STYLES.has(rawClockStyle)
        ? rawClockStyle
        : "minimal";
      const clockSize = VALID_CLOCK_SIZES.has(rawClockSize)
        ? rawClockSize
        : "normal";
      const showGreeting = getPref("loom.newtab.showGreeting", "bool", true);
      const userName = getPref("loom.newtab.userName", "string", "").trim();
      const customNote = getPref("loom.newtab.customNote", "string", "").trim();
      const spacesEnabled = getPref("loom.features.spaces.enabled", "bool", true);
      const showSpaceBadge = getPref("loom.newtab.showSpaceBadge", "bool", true);
      const rawLayout = getPref("loom.newtab.layout", "string", "centered");
      const layout = VALID_LAYOUTS.has(rawLayout) ? rawLayout : "centered";
      const showSearch = getPref("loom.newtab.showSearch", "bool", true);
      const rawSearchStyle = getPref("loom.newtab.searchStyle", "string", "rounded");
      const searchStyle = VALID_SEARCH_STYLES.has(rawSearchStyle)
        ? rawSearchStyle
        : "rounded";
      const rawBackdrop = getPref("loom.newtab.backdrop", "string", "vignette");
      const backdrop = VALID_BACKDROPS.has(rawBackdrop)
        ? rawBackdrop
        : "vignette";
      const wallUrl = validateWallpaperUrl(
        getPref("loom.newtab.wallpaperUrl", "string", "")
      );
      const showLinks = getPref("loom.newtab.showQuickLinks", "bool", true);
      const showScratchpad = getPref("loom.newtab.showScratchpad", "bool", true);
      const showFocusTimer = getPref("loom.newtab.showFocusTimer", "bool", true);
      const showBrandFoot = getPref("loom.newtab.showBrandFooter", "bool", true);

      const now = updateClockDigits();
      const h24 = now.getHours();

      pvClock.hidden = !showClock;
      pvWordmark.hidden = showClock;
      pvClock.setAttribute("data-style", clockStyle);
      pvClock.setAttribute("data-size", clockSize);

      if (
        changedPref === "loom.newtab.showClock" ||
        changedPref === "loom.newtab.showSeconds"
      ) {
        this._syncPreviewClockTicker();
      }

      const loc = getActiveLocale();
      const isTr = loc === "tr";
      let greet = isTr ? "İyi günler" : "Good afternoon";
      if (h24 >= 5 && h24 < 12) {
        greet = isTr ? "Günaydın" : "Good morning";
      } else if (h24 >= 18 && h24 < 22) {
        greet = isTr ? "İyi akşamlar" : "Good evening";
      } else if (h24 >= 22 || h24 < 5) {
        greet = isTr ? "İyi geceler" : "Good night";
      }
      const dateStr = now.toLocaleDateString(isTr ? "tr-TR" : "en-US", {
        day: "numeric",
        month: "long",
      });
      if (showGreeting) {
        pvGreeting.hidden = false;
        pvGreeting.textContent = `${userName ? `${greet}, ${userName}` : greet} · ${dateStr}`;
      } else if (showClock) {
        pvGreeting.hidden = false;
        pvGreeting.textContent = dateStr;
      } else {
        pvGreeting.hidden = true;
      }

      pvNote.hidden = !customNote;
      pvNote.textContent = customNote;

      const spaces = readSpaces();
      const activeId = getPref("loom.spaces.active", "string", spaces[0]?.id || "general");
      const activeSpace = spaces.find(s => s.id === activeId) || spaces[0];
      pvBadge.hidden = !spacesEnabled || !showSpaceBadge || !activeSpace;
      if (activeSpace) {
        pvBadgeDot.style.backgroundColor = activeSpace.color;
        pvBadgeLabel.textContent = localizeSpaceName(activeSpace);
      }

      pvSearch.hidden = !showSearch;
      pvSearch.setAttribute("data-style", searchStyle);

      pvChips.hidden = !showLinks;
      if (showLinks) {
        const chipCount = Math.max(1, Math.min(5, readQuickLinks().length));
        if (pvChips.childElementCount !== chipCount) {
          pvChips.textContent = "";
          for (let i = 0; i < chipCount; i++) {
            pvChips.appendChild(el("span", {}));
          }
        }
      }

      pvScratchMini.hidden = !showScratchpad;
      pvTimerMini.hidden = !showFocusTimer;
      pvWidgets.hidden = !showScratchpad && !showFocusTimer;
      pvBrandFoot.hidden = !showBrandFoot;
      pvInner.setAttribute("data-layout", layout);

      const gallery = readWallpaperGallery();
      const activeWallId = getPref("loom.newtab.wallpaperActiveId", "string", "");
      const activeItem =
        gallery.find(it => it.id === activeWallId) || gallery[0] || null;
      const hasCustomMedia = Boolean(activeItem || wallUrl);
      const effectiveBackdrop =
        backdrop === "custom" && !hasCustomMedia ? "vignette" : backdrop;
      stage.setAttribute("data-backdrop", effectiveBackdrop);

      const reqToken = ++pvMediaToken;
      if (effectiveBackdrop === "custom" && activeItem) {
        pvVeil.hidden = false;
        getWallpaperBlobUrl(activeItem.file, activeItem.mime).then(blobUrl => {
          if (reqToken !== pvMediaToken) {
            return;
          }
          if (!blobUrl) {
            pvVideo.hidden = true;
            pvVideo.pause();
            pvVideo.removeAttribute("src");
            pvVeil.hidden = true;
            stage.style.removeProperty("--pv-wall");
            return;
          }
          if (activeItem.type === "video") {
            stage.style.removeProperty("--pv-wall");
            if (pvVideo.src !== blobUrl) {
              pvVideo.src = blobUrl;
            }
            pvVideo.hidden = false;
            pvVideo.play().catch(() => {});
          } else {
            pvVideo.hidden = true;
            pvVideo.pause();
            pvVideo.removeAttribute("src");
            stage.style.setProperty("--pv-wall", `url("${blobUrl}")`);
          }
        });
      } else if (effectiveBackdrop === "custom" && wallUrl) {
        pvVideo.hidden = true;
        pvVideo.pause();
        pvVideo.removeAttribute("src");
        pvVeil.hidden = true;
        stage.style.setProperty("--pv-wall", `url("${wallUrl}")`);
      } else {
        pvVideo.hidden = true;
        pvVideo.pause();
        pvVideo.removeAttribute("src");
        pvVeil.hidden = true;
        stage.style.removeProperty("--pv-wall");
      }

      specsEl.textContent = `${t(`newtab.clockStyle.${clockStyle}`)} · ${t(`newtab.layout.${layout}`)} · ${t(`newtab.backdrop.${effectiveBackdrop}`)}`;
    });

    let folded = false;
    const foldBtn = el(
      "button",
      {
        type: "button",
        className: "loom-preview-fold-btn",
        title: t("preview.collapse"),
        "aria-expanded": "true",
        onClick: () => {
          folded = !folded;
          stage.hidden = folded;
          foldBtn.textContent = folded ? "▾" : "▴";
          foldBtn.title = folded ? t("preview.expand") : t("preview.collapse");
          foldBtn.setAttribute("aria-expanded", String(!folded));
          card.classList.toggle("is-folded", folded);
        },
      },
      "▴"
    );

    const card = el(
      "div",
      { className: "loom-live-preview-card" },
      el(
        "div",
        { className: "loom-preview-head" },
        el("span", { className: "loom-preview-title" }, t("newtab.previewLabel")),
        el("div", { className: "loom-preview-head-right" }, specsEl, foldBtn)
      ),
      stage
    );
    return card;
  },

  _buildNewTabTab() {
    const nameInput = el("input", {
      type: "text",
      className: "loom-text-input loom-text-input-compact",
      maxlength: "60",
      placeholder: t("newtab.namePlaceholder"),
      value: getPref("loom.newtab.userName", "string", ""),
    });
    nameInput.addEventListener("input", () => {
      setPref("loom.newtab.userName", "string", nameInput.value);
    });

    const noteInput = el("input", {
      type: "text",
      className: "loom-text-input loom-text-input-compact",
      maxlength: "160",
      placeholder: t("newtab.notePlaceholder"),
      value: getPref("loom.newtab.customNote", "string", ""),
    });
    noteInput.addEventListener("input", () => {
      setPref("loom.newtab.customNote", "string", noteInput.value);
    });

    const wallpaperInput = el("input", {
      type: "text",
      className: "loom-text-input loom-text-input-wide",
      maxlength: "2048",
      placeholder: t("newtab.wallpaperPlaceholder"),
      value: getPref("loom.newtab.wallpaperUrl", "string", ""),
    });
    wallpaperInput.addEventListener("input", () =>
      wallpaperInput.setCustomValidity("")
    );
    const wallpaperStatus = el("span", {
      className: "loom-metric-sub",
      hidden: true,
    });

    const wallpaperGalleryEl = el("div", {
      className: "loom-wp-gallery",
      hidden: true,
    });

    const renderWallpaperGallery = () => {
      const items = readWallpaperGallery();
      const activeId = getPref("loom.newtab.wallpaperActiveId", "string", "");
      const currentActive = items.find(it => it.id === activeId)?.id || items[0]?.id || "";
      wallpaperGalleryEl.textContent = "";
      wallpaperGalleryEl.hidden = items.length === 0;
      for (const item of items) {
        const isActive = item.id === currentActive;
        const thumbWrap = el("div", { className: "loom-wp-thumb-wrap" });
        if (item.type === "video") {
          const vid = document.createElementNS("http://www.w3.org/1999/xhtml", "video");
          vid.className = "loom-wp-thumb";
          vid.muted = true;
          vid.preload = "metadata";
          thumbWrap.appendChild(vid);
          thumbWrap.appendChild(
            el("span", { className: "loom-wp-badge" }, t("newtab.wallpaperVideoBadge"))
          );
          getWallpaperBlobUrl(item.file, item.mime).then(url => {
            if (url) {
              vid.src = url;
            }
          });
        } else {
          const img = el("img", { className: "loom-wp-thumb", alt: item.name || "" });
          thumbWrap.appendChild(img);
          getWallpaperBlobUrl(item.file, item.mime).then(url => {
            if (url) {
              img.src = url;
            }
          });
        }
        const removeBtn = el(
          "button",
          {
            type: "button",
            className: "loom-wp-remove",
            title: t("newtab.wallpaperClear"),
            onClick: async ev => {
              ev.stopPropagation();
              const next = readWallpaperGallery().filter(x => x.id !== item.id);
              writeWallpaperGallery(next);
              if (getPref("loom.newtab.wallpaperActiveId", "string", "") === item.id) {
                setPref("loom.newtab.wallpaperActiveId", "string", next[0]?.id || "");
              }
              const cachedUrl = wallpaperBlobCache.get(item.file);
              if (cachedUrl) {
                try {
                  URL.revokeObjectURL(cachedUrl);
                } catch {}
                wallpaperBlobCache.delete(item.file);
              }
              try {
                await IOUtils.remove(
                  PathUtils.join(PathUtils.profileDir, "loom-wallpapers", item.file),
                  { ignoreAbsent: true }
                );
              } catch {}
              refreshWallpaperFieldState();
            },
          },
          "×"
        );
        const card = el(
          "button",
          {
            type: "button",
            className: `loom-wp-item${isActive ? " is-active" : ""}`,
            title: item.name || item.file,
            onClick: () => {
              setPref("loom.newtab.wallpaperActiveId", "string", item.id);
              setPref("loom.newtab.backdrop", "string", "custom");
            },
          },
          thumbWrap,
          removeBtn
        );
        wallpaperGalleryEl.appendChild(card);
      }
    };

    const refreshWallpaperFieldState = () => {
      const val = getPref("loom.newtab.wallpaperUrl", "string", "");
      const gallery = readWallpaperGallery();
      const isDataUri = val.startsWith("data:image/");
      if (document.activeElement !== wallpaperInput) {
        wallpaperInput.value = isDataUri ? "" : val;
      }
      if (gallery.length > 0) {
        wallpaperStatus.hidden = false;
        wallpaperStatus.textContent = t("newtab.wallpaperLocalSaved", {
          count: String(gallery.length),
        });
      } else if (isDataUri) {
        wallpaperStatus.hidden = false;
        wallpaperStatus.textContent = t("newtab.wallpaperLocalSaved", { count: "1" });
      } else {
        wallpaperStatus.hidden = true;
      }
      wallpaperClearBtn.hidden = !val && gallery.length === 0;
      renderWallpaperGallery();
    };

    const applyWallpaperUrl = () => {
      const cleaned = wallpaperInput.value.trim();
      if (!cleaned) {
        wallpaperInput.setCustomValidity("");
        setPref("loom.newtab.wallpaperUrl", "string", "");
        refreshWallpaperFieldState();
        return;
      }
      const valid = validateWallpaperUrl(cleaned);
      if (!valid) {
        wallpaperInput.setCustomValidity(t("validation.invalidWallpaper"));
        wallpaperInput.reportValidity();
        return;
      }
      wallpaperInput.setCustomValidity("");
      setPref("loom.newtab.wallpaperUrl", "string", valid);
      setPref("loom.newtab.backdrop", "string", "custom");
      refreshWallpaperFieldState();
    };
    wallpaperInput.addEventListener("change", applyWallpaperUrl);
    wallpaperInput.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyWallpaperUrl();
      }
    });

    const pickLocalWallpapers = async () => {
      try {
        const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
        fp.init(
          window.browsingContext,
          t("newtab.wallpaperPick"),
          Ci.nsIFilePicker.modeOpenMultiple
        );
        fp.appendFilter(
          "Images & Videos (*.png, *.jpg, *.webp, *.gif, *.mp4, *.webm)",
          "*.png; *.jpg; *.jpeg; *.webp; *.gif; *.mp4; *.webm"
        );
        fp.appendFilters(Ci.nsIFilePicker.filterImages);
        const result = await new Promise(resolve => fp.open(resolve));
        if (result !== Ci.nsIFilePicker.returnOK) {
          return;
        }
        const dir = PathUtils.join(PathUtils.profileDir, "loom-wallpapers");
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        const gallery = readWallpaperGallery();
        let lastAddedId = "";
        let hadError = false;
        for (const fileObj of fp.files) {
          if (gallery.length >= 12) {
            break;
          }
          const ext = String(fileObj.leafName || "")
            .split(".")
            .pop()
            .toLowerCase();
          const mime = WALLPAPER_MIME_MAP[ext];
          if (!mime || fileObj.fileSize <= 0 || fileObj.fileSize > 25 * 1024 * 1024) {
            hadError = true;
            continue;
          }
          const bytes = await IOUtils.read(fileObj.path);
          const id = `wp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
          const safeFile = `${id}.${ext}`;
          await IOUtils.write(PathUtils.join(dir, safeFile), bytes);
          gallery.push({
            id,
            name: String(fileObj.leafName || safeFile).slice(0, 64),
            type: WALLPAPER_VIDEO_EXTS.has(ext) ? "video" : "image",
            mime,
            file: safeFile,
          });
          lastAddedId = id;
        }
        if (lastAddedId) {
          writeWallpaperGallery(gallery);
          setPref("loom.newtab.wallpaperActiveId", "string", lastAddedId);
          setPref("loom.newtab.backdrop", "string", "custom");
          refreshWallpaperFieldState();
        } else if (hadError) {
          wallpaperStatus.hidden = false;
          wallpaperStatus.textContent = t("newtab.wallpaperLoadError");
        }
      } catch {
        wallpaperStatus.hidden = false;
        wallpaperStatus.textContent = t("newtab.wallpaperLoadError");
      }
    };

    const wallpaperApplyBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn loom-btn-secondary",
        onClick: applyWallpaperUrl,
      },
      t("chrome.dkApply")
    );

    const wallpaperPickBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn loom-btn-primary",
        id: "loom-wallpaper-pick-btn",
        onClick: () => pickLocalWallpapers(),
      },
      t("newtab.wallpaperPick")
    );

    const wallpaperClearBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn loom-btn-ghost",
        hidden: true,
        onClick: async () => {
          const oldItems = readWallpaperGallery();
          wallpaperInput.value = "";
          wallpaperInput.setCustomValidity("");
          setPref("loom.newtab.wallpaperUrl", "string", "");
          writeWallpaperGallery([]);
          setPref("loom.newtab.wallpaperActiveId", "string", "");
          for (const it of oldItems) {
            const cachedUrl = wallpaperBlobCache.get(it.file);
            if (cachedUrl) {
              try {
                URL.revokeObjectURL(cachedUrl);
              } catch {}
              wallpaperBlobCache.delete(it.file);
            }
            try {
              await IOUtils.remove(
                PathUtils.join(PathUtils.profileDir, "loom-wallpapers", it.file),
                { ignoreAbsent: true }
              );
            } catch {}
          }
          refreshWallpaperFieldState();
        },
      },
      t("newtab.wallpaperClear")
    );

    const wallpaperControls = el(
      "div",
      { className: "loom-row-actions" },
      wallpaperInput,
      wallpaperApplyBtn,
      wallpaperPickBtn,
      wallpaperClearBtn
    );

    const wallpaperSlideshowRow = this._makeSegmentedRow({
      title: t("newtab.wallpaperSlideshowTitle"),
      desc: t("newtab.wallpaperSlideshowDesc"),
      pref: "loom.newtab.wallpaperInterval",
      type: "int",
      defaultValue: 0,
      options: [
        { value: 0, label: t("newtab.wallpaperInterval.off") },
        { value: 15, label: t("newtab.wallpaperInterval.15") },
        { value: 30, label: t("newtab.wallpaperInterval.30") },
        { value: 60, label: t("newtab.wallpaperInterval.60") },
        { value: 300, label: t("newtab.wallpaperInterval.300") },
      ],
    });

    const wallpaperRow = el(
      "div",
      { className: "loom-wp-section" },
      el(
        "div",
        { className: "loom-row loom-row-wrap" },
        el(
          "div",
          { className: "loom-row-copy" },
          el("div", { className: "loom-row-title" }, t("newtab.wallpaperTitle")),
          el("div", { className: "loom-row-desc" }, t("newtab.wallpaperDesc")),
          wallpaperStatus
        ),
        wallpaperControls
      ),
      wallpaperGalleryEl,
      wallpaperSlideshowRow
    );

    this._syncCallbacks.push(changedPref => {
      if (!changedPref || changedPref === "loom.newtab.userName") {
        const val = getPref("loom.newtab.userName", "string", "");
        if (document.activeElement !== nameInput) {
          nameInput.value = val;
        }
      }
      if (!changedPref || changedPref === "loom.newtab.customNote") {
        const val = getPref("loom.newtab.customNote", "string", "");
        if (document.activeElement !== noteInput) {
          noteInput.value = val;
        }
      }
      if (
        !changedPref ||
        changedPref === "loom.newtab.wallpaperUrl" ||
        changedPref === "loom.newtab.wallpaperGallery" ||
        changedPref === "loom.newtab.wallpaperActiveId"
      ) {
        refreshWallpaperFieldState();
      }
      if (!changedPref || changedPref === "loom.newtab.backdrop") {
        const bd = getPref("loom.newtab.backdrop", "string", "vignette");
        wallpaperRow.hidden = bd !== "custom";
      }
    });

    const linksWrap = el("div", { className: "loom-links-editor" });
    this._linksEditorWrap = linksWrap;

    this._syncCallbacks.push(changedPref => {
      if (!changedPref || changedPref === "loom.newtab.quickLinks") {
        this._renderQuickLinksEditor();
      }
    });

    return el(
      "div",
      { className: "loom-tab-stack" },
      this._buildNewTabLivePreview(),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("newtab.headerGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: t("newtab.clockTitle"),
            desc: t("newtab.clockDesc"),
            pref: "loom.newtab.showClock",
            defaultValue: true,
          }),
          this._makeSegmentedRow({
            title: t("newtab.clockStyleTitle"),
            desc: t("newtab.clockStyleDesc"),
            pref: "loom.newtab.clockStyle",
            type: "string",
            defaultValue: "minimal",
            options: [
              { value: "minimal", label: t("newtab.clockStyle.minimal") },
              { value: "editorial", label: t("newtab.clockStyle.editorial") },
              { value: "mono", label: t("newtab.clockStyle.mono") },
              { value: "split", label: t("newtab.clockStyle.split") },
            ],
          }),
          this._makeSegmentedRow({
            title: t("newtab.clockSizeTitle"),
            desc: t("newtab.clockSizeDesc"),
            pref: "loom.newtab.clockSize",
            type: "string",
            defaultValue: "normal",
            options: [
              { value: "compact", label: t("newtab.clockSize.compact") },
              { value: "normal", label: t("newtab.clockSize.normal") },
              { value: "large", label: t("newtab.clockSize.large") },
            ],
          }),
          this._makeSegmentedRow({
            title: t("newtab.clockFmtTitle"),
            desc: t("newtab.clockFmtDesc"),
            pref: "loom.newtab.clock24h",
            type: "bool",
            defaultValue: true,
            options: [
              { value: true, label: t("newtab.clock24") },
              { value: false, label: t("newtab.clock12") },
            ],
          }),
          this._makeToggleRow({
            title: t("newtab.secondsTitle"),
            desc: t("newtab.secondsDesc"),
            pref: "loom.newtab.showSeconds",
            defaultValue: false,
          }),
          this._makeToggleRow({
            title: t("newtab.greetingTitle"),
            desc: t("newtab.greetingDesc"),
            pref: "loom.newtab.showGreeting",
            defaultValue: true,
          }),
          el(
            "div",
            { className: "loom-row loom-row-wrap" },
            el(
              "div",
              { className: "loom-row-copy" },
              el("div", { className: "loom-row-title" }, t("newtab.nameTitle")),
              el("div", { className: "loom-row-desc" }, t("newtab.nameDesc"))
            ),
            nameInput
          ),
          el(
            "div",
            { className: "loom-row loom-row-wrap" },
            el(
              "div",
              { className: "loom-row-copy" },
              el("div", { className: "loom-row-title" }, t("newtab.noteTitle")),
              el("div", { className: "loom-row-desc" }, t("newtab.noteDesc"))
            ),
            noteInput
          ),
          this._makeToggleRow({
            title: t("newtab.spaceBadgeTitle"),
            desc: t("newtab.spaceBadgeDesc"),
            pref: "loom.newtab.showSpaceBadge",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("newtab.brandFooterTitle"),
            desc: t("newtab.brandFooterDesc"),
            pref: "loom.newtab.showBrandFooter",
            defaultValue: true,
          })
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("newtab.layoutGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeSegmentedRow({
            title: t("newtab.layoutTitle"),
            desc: t("newtab.layoutDesc"),
            pref: "loom.newtab.layout",
            type: "string",
            defaultValue: "centered",
            options: [
              { value: "centered", label: t("newtab.layout.centered") },
              { value: "editorial", label: t("newtab.layout.editorial") },
            ],
          }),
          this._makeToggleRow({
            title: t("newtab.searchTitle"),
            desc: t("newtab.searchDesc"),
            pref: "loom.newtab.showSearch",
            defaultValue: true,
          }),
          this._makeSegmentedRow({
            title: t("newtab.searchStyleTitle"),
            desc: t("newtab.searchStyleDesc"),
            pref: "loom.newtab.searchStyle",
            type: "string",
            defaultValue: "rounded",
            options: [
              { value: "rounded", label: t("newtab.searchStyle.rounded") },
              { value: "pill", label: t("newtab.searchStyle.pill") },
              { value: "minimal", label: t("newtab.searchStyle.minimal") },
            ],
          }),
          this._makeSegmentedRow({
            title: t("newtab.backdropTitle"),
            desc: t("newtab.backdropDesc"),
            pref: "loom.newtab.backdrop",
            type: "string",
            defaultValue: "vignette",
            options: [
              { value: "matte", label: t("newtab.backdrop.matte") },
              { value: "vignette", label: t("newtab.backdrop.vignette") },
              { value: "grid", label: t("newtab.backdrop.grid") },
              { value: "dots", label: t("newtab.backdrop.dots") },
              { value: "horizon", label: t("newtab.backdrop.horizon") },
              { value: "aurora", label: t("newtab.backdrop.aurora") },
              { value: "custom", label: t("newtab.backdrop.custom") },
            ],
          }),
          wallpaperRow
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("newtab.widgetsGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: t("newtab.quickLinksTitle"),
            desc: t("newtab.quickLinksDesc"),
            pref: "loom.newtab.showQuickLinks",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("newtab.scratchpadTitle"),
            desc: t("newtab.scratchpadDesc"),
            pref: "loom.newtab.showScratchpad",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("newtab.timerTitle"),
            desc: t("newtab.timerDesc"),
            pref: "loom.newtab.showFocusTimer",
            defaultValue: true,
          })
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el(
          "div",
          { className: "loom-group-head-row" },
          el(
            "h2",
            { className: "loom-group-title" },
            t("newtab.manageLinksGroup")
          ),
          el(
            "button",
            {
              type: "button",
              className: "loom-btn-secondary loom-btn-xs",
              onClick: () => {
                writeQuickLinks(DEFAULT_QUICK_LINKS.map(l => ({ ...l })));
                this._renderQuickLinksEditor();
              },
            },
            t("newtab.defaultsBtn")
          )
        ),
        el("div", { className: "loom-surface-panel" }, linksWrap)
      )
    );
  },

  _renderQuickLinksEditor() {
    if (!this._linksEditorWrap) {
      return;
    }
    const links = readQuickLinks();
    this._linksEditorWrap.textContent = "";

    const listEl = el("div", { className: "loom-link-rows" });
    if (!links.length) {
      listEl.appendChild(
        el("div", { className: "loom-empty-note" }, t("newtab.emptyLinks"))
      );
    } else {
      links.forEach((item, idx) => {
        const upBtn = el(
          "button",
          {
            type: "button",
            className: "loom-icon-mini",
            title: t("spaces.moveUp"),
            disabled: idx === 0 ? "" : null,
            onClick: () => {
              if (idx === 0) {
                return;
              }
              const next = readQuickLinks();
              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
              writeQuickLinks(next);
              this._renderQuickLinksEditor();
            },
          },
          "↑"
        );

        const downBtn = el(
          "button",
          {
            type: "button",
            className: "loom-icon-mini",
            title: t("spaces.moveDown"),
            disabled: idx === links.length - 1 ? "" : null,
            onClick: () => {
              if (idx >= links.length - 1) {
                return;
              }
              const next = readQuickLinks();
              [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
              writeQuickLinks(next);
              this._renderQuickLinksEditor();
            },
          },
          "↓"
        );

        const delBtn = el(
          "button",
          {
            type: "button",
            className: "loom-btn-danger loom-btn-xs",
            onClick: () => {
              const next = readQuickLinks().filter((_, i) => i !== idx);
              writeQuickLinks(next);
            },
          },
          t("newtab.removeBtn")
        );

        listEl.appendChild(
          el(
            "div",
            { className: "loom-link-row" },
            el(
              "div",
              { className: "loom-link-row-copy" },
              el("span", { className: "loom-row-title" }, item.title),
              el("span", { className: "loom-row-desc" }, item.url)
            ),
            el(
              "div",
              { className: "loom-space-row-actions" },
              upBtn,
              downBtn,
              delBtn
            )
          )
        );
      });
    }

    const titleIn = el("input", {
      type: "text",
      className: "loom-text-input",
      maxlength: "60",
      placeholder: t("newtab.linkTitlePh"),
    });
    const urlIn = el("input", {
      type: "text",
      className: "loom-text-input",
      maxlength: "512",
      placeholder: t("newtab.linkUrlPh"),
    });
    urlIn.addEventListener("input", () => urlIn.setCustomValidity(""));

    const submitQuickLink = () => {
      const title = titleIn.value.trim();
      const rawUrl = urlIn.value.trim();
      if (!title || !rawUrl) {
        return;
      }
      const validUrl = validateQuickLinkUrl(rawUrl);
      if (!validUrl) {
        urlIn.setCustomValidity(t("validation.invalidUrl"));
        urlIn.reportValidity();
        return;
      }
      urlIn.setCustomValidity("");
      const next = [...readQuickLinks(), { title, url: validUrl }];
      writeQuickLinks(next);
    };

    const onEnterAdd = e => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitQuickLink();
      }
    };
    titleIn.addEventListener("keydown", onEnterAdd);
    urlIn.addEventListener("keydown", onEnterAdd);

    const addBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn-primary",
        onClick: submitQuickLink,
      },
      t("newtab.addBtn")
    );

    const addBar = el(
      "div",
      { className: "loom-link-add-bar" },
      titleIn,
      urlIn,
      addBtn
    );

    this._linksEditorWrap.append(listEl, addBar);
  },

  /* ------------------------------------------------------------------------
   * TAB 5: Search, Downloads, Startup & Tab Behavior
   * ------------------------------------------------------------------------ */

  _buildBrowsingTab() {
    // 1. Search Engine Selector (async via SearchService.sys.mjs)
    const engineSelect = el("select", {
      className: "loom-text-input loom-select",
      "aria-label": t("browsing.engineTitle"),
    });
    let searchSvc = null;
    safeStudio("loadSearchEngines", async () => {
      try {
        const mod = ChromeUtils.importESModule(
          "moz-src:///toolkit/components/search/SearchService.sys.mjs"
        );
        searchSvc = mod.SearchService;
        const [engines, curDef] = await Promise.all([
          searchSvc.getVisibleEngines(),
          searchSvc.getDefault(),
        ]);
        if (!engineSelect.isConnected) {
          return;
        }
        engineSelect.textContent = "";
        for (const eng of engines || []) {
          const opt = el("option", { value: eng.id }, eng.name);
          if (curDef && eng.id === curDef.id) {
            opt.selected = true;
          }
          engineSelect.appendChild(opt);
        }
      } catch (err) {
        console.error("[LoomStudio:searchEngines]", err);
      }
    });
    engineSelect.addEventListener("change", () => {
      safeStudio("setDefaultSearchEngine", async () => {
        if (!searchSvc) {
          return;
        }
        const eng = searchSvc.getEngineById(engineSelect.value);
        if (eng) {
          await searchSvc.setDefault(eng, searchSvc.CHANGE_REASON.USER);
        }
      });
    });

    const engineRow = el(
      "div",
      { className: "loom-row loom-row-wrap" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("browsing.engineTitle")),
        el("div", { className: "loom-row-desc" }, t("browsing.engineDesc"))
      ),
      engineSelect
    );

    // 2. Downloads Folder & Options
    const dlPathEl = el("span", { className: "loom-path-pill" }, "…");
    const refreshDlPath = () => {
      safeStudio("refreshDlPath", async () => {
        try {
          const { Downloads } = ChromeUtils.importESModule(
            "resource://gre/modules/Downloads.sys.mjs"
          );
          const dir = await Downloads.getPreferredDownloadsDirectory();
          if (dlPathEl.isConnected) {
            dlPathEl.textContent = dir || "—";
            dlPathEl.title = dir || "";
          }
        } catch {}
      });
    };
    this._syncCallbacks.push(changedPref => {
      if (
        !changedPref ||
        changedPref === "browser.download.dir" ||
        changedPref === "browser.download.folderList"
      ) {
        refreshDlPath();
      }
    });

    const chooseDlFolderBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn-secondary",
        onClick: () => {
          safeStudio("chooseDlFolder", async () => {
            const fp = Cc["@mozilla.org/filepicker;1"].createInstance(
              Ci.nsIFilePicker
            );
            fp.init(
              window.browsingContext,
              t("browsing.dlFolderTitle"),
              Ci.nsIFilePicker.modeGetFolder
            );
            try {
              const { Downloads } = ChromeUtils.importESModule(
                "resource://gre/modules/Downloads.sys.mjs"
              );
              const curDir = await Downloads.getPreferredDownloadsDirectory();
              if (curDir) {
                const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
                f.initWithPath(curDir);
                if (f.exists()) {
                  fp.displayDirectory = f;
                }
              }
            } catch {}
            const res = await new Promise(resolve => fp.open(resolve));
            if (res === Ci.nsIFilePicker.returnOK && fp.file?.path) {
              setPref("browser.download.dir", "string", fp.file.path);
              setPref("browser.download.folderList", "int", 2);
              refreshDlPath();
            }
          });
        },
      },
      t("browsing.dlChooseBtn")
    );

    const openDlFolderBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn-secondary",
        onClick: () => {
          safeStudio("openDlFolder", async () => {
            const { Downloads } = ChromeUtils.importESModule(
              "resource://gre/modules/Downloads.sys.mjs"
            );
            const curDir = await Downloads.getPreferredDownloadsDirectory();
            if (curDir) {
              const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
              f.initWithPath(curDir);
              if (!f.exists()) {
                f.create(Ci.nsIFile.DIRECTORY_TYPE, 0o755);
              }
              f.launch();
            }
          });
        },
      },
      t("browsing.dlOpenBtn")
    );

    const openDlHubBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn-secondary",
        onClick: () => {
          window.browsingContext?.topChromeWindow?.openTrustedLinkIn?.(
            "about:downloads",
            "tab"
          );
        },
      },
      t("browsing.dlHubBtn")
    );

    const dlFolderRow = el(
      "div",
      { className: "loom-row loom-row-wrap" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("browsing.dlFolderTitle")),
        el("div", { className: "loom-row-desc" }, t("browsing.dlFolderDesc")),
        dlPathEl
      ),
      el(
        "div",
        { className: "loom-btn-group" },
        chooseDlFolderBtn,
        openDlFolderBtn,
        openDlHubBtn
      )
    );

    // 3. Default Browser Status & Action
    const defStatusEl = el("span", { className: "loom-row-desc" }, "");
    const setDefBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn-primary",
        onClick: () => {
          safeStudio("setDefaultBrowser", () => {
            const shell = window.getShellService?.();
            if (shell) {
              shell.setDefaultBrowser(false, false);
              window.setTimeout(syncDefaultBrowser, 450);
            }
          });
        },
      },
      t("browsing.defaultBrowserSetBtn")
    );
    const syncDefaultBrowser = () => {
      safeStudio("syncDefaultBrowser", () => {
        let isDef = false;
        try {
          isDef = Boolean(window.getShellService?.()?.isDefaultBrowser(false, true));
        } catch {}
        if (defStatusEl.isConnected) {
          defStatusEl.textContent = isDef ? t("browsing.defaultBrowserIs") : "";
        }
        if (setDefBtn.isConnected) {
          setDefBtn.hidden = isDef;
        }
      });
    };
    this._syncCallbacks.push(syncDefaultBrowser);

    const defRow = el(
      "div",
      { className: "loom-row loom-row-wrap" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("browsing.defaultBrowserTitle")),
        el("div", { className: "loom-row-desc" }, t("browsing.defaultBrowserDesc")),
        defStatusEl
      ),
      setDefBtn
    );

    return el(
      "div",
      { className: "loom-tab-stack" },
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("browsing.searchGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          engineRow,
          this._makeToggleRow({
            title: t("browsing.suggestSearchTitle"),
            desc: t("browsing.suggestSearchDesc"),
            pref: "browser.search.suggest.enabled",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("browsing.suggestHistoryTitle"),
            desc: t("browsing.suggestHistoryDesc"),
            pref: "browser.urlbar.suggest.history",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("browsing.suggestBookmarksTitle"),
            desc: t("browsing.suggestBookmarksDesc"),
            pref: "browser.urlbar.suggest.bookmark",
            defaultValue: true,
          })
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("browsing.downloadsGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          dlFolderRow,
          this._makeInvertedToggleRow({
            title: t("browsing.dlAskTitle"),
            desc: t("browsing.dlAskDesc"),
            pref: "browser.download.useDownloadDir",
            defaultValue: true,
          })
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("browsing.startupGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeSegmentedRow({
            title: t("browsing.startupModeTitle"),
            desc: t("browsing.startupModeDesc"),
            pref: "browser.startup.page",
            type: "int",
            defaultValue: 1,
            options: [
              { value: 1, label: t("browsing.startupNewtab") },
              { value: 3, label: t("browsing.startupRestore") },
            ],
          }),
          defRow
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("browsing.tabsBehaviorGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: t("browsing.bgTabTitle"),
            desc: t("browsing.bgTabDesc"),
            pref: "browser.tabs.loadInBackground",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("browsing.warnCloseTitle"),
            desc: t("browsing.warnCloseDesc"),
            pref: "browser.tabs.warnOnClose",
            defaultValue: false,
          }),
          this._makeToggleRow({
            title: t("sel.settingTitle"),
            desc: t("sel.settingDesc"),
            pref: "loom.features.selectionBar.enabled",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("dark.globalTitle"),
            desc: t("dark.globalDesc"),
            pref: "loom.darkMode.autoGlobal",
            defaultValue: false,
          })
        )
      )
    );
  },

  /* ------------------------------------------------------------------------
   * TAB 6: Privacy, Vault, Permissions & Sync
   * ------------------------------------------------------------------------ */

  _buildPrivacyTab() {
    const shieldGroup = el("div", {
      className: "loom-segmented",
      "data-loom-control": "etp-shield",
    });
    const shieldBtns = [
      { id: "standard", label: t("system.shieldBalanced") },
      { id: "strict", label: t("system.shieldStrict") },
    ].map(opt => {
      const b = el(
        "button",
        {
          type: "button",
          className: "loom-seg-btn",
          onClick: () => applyShieldLevel(opt.id),
        },
        opt.label
      );
      shieldGroup.appendChild(b);
      return { btn: b, value: opt.id };
    });

    this._syncCallbacks.push(() => {
      const cat = getPref("browser.contentblocking.category", "string", "standard");
      for (const { btn, value } of shieldBtns) {
        const active = cat === value;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      }
    });

    const shieldRow = el(
      "div",
      { className: "loom-row" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("system.shieldTitle")),
        el("div", { className: "loom-row-desc" }, t("system.shieldDesc"))
      ),
      shieldGroup
    );

    // Block Notification Prompts (0 = prompt, 2 = deny)
    const notifSwitch = el(
      "button",
      {
        type: "button",
        role: "switch",
        className: "loom-switch",
        "aria-label": t("privacy.notifBlockTitle"),
        onClick: () => {
          const cur = getPref("permissions.default.desktop-notification", "int", 0);
          setPref("permissions.default.desktop-notification", "int", cur === 2 ? 0 : 2);
        },
      },
      el("span", { className: "loom-switch-thumb" })
    );
    this._syncCallbacks.push(() => {
      const blocked =
        getPref("permissions.default.desktop-notification", "int", 0) === 2;
      notifSwitch.classList.toggle("is-on", blocked);
      notifSwitch.setAttribute("aria-checked", String(blocked));
    });
    const notifRow = el(
      "div",
      { className: "loom-row" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("privacy.notifBlockTitle")),
        el("div", { className: "loom-row-desc" }, t("privacy.notifBlockDesc"))
      ),
      notifSwitch
    );

    const openVaultRow = el(
      "div",
      { className: "loom-row" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("privacy.vaultGroup")),
        el("div", { className: "loom-row-desc" }, t("privacy.rememberLoginsDesc"))
      ),
      el(
        "button",
        {
          type: "button",
          className: "loom-btn-secondary",
          onClick: () => {
            window.browsingContext?.topChromeWindow?.openTrustedLinkIn?.(
              "about:logins",
              "tab"
            );
          },
        },
        t("privacy.openVaultBtn")
      )
    );

    const clearDataRow = el(
      "div",
      { className: "loom-row" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("privacy.clearDataTitle")),
        el("div", { className: "loom-row-desc" }, t("privacy.clearDataDesc"))
      ),
      el(
        "button",
        {
          type: "button",
          className: "loom-btn-secondary",
          onClick: () => {
            safeStudio("clearData", () => {
              try {
                const { Sanitizer } = ChromeUtils.importESModule(
                  "resource:///modules/Sanitizer.sys.mjs"
                );
                if (typeof window.gSubDialog?.open === "function") {
                  window.gSubDialog.open(
                    "chrome://browser/content/sanitize_v2.xhtml",
                    { features: "resizable=no" },
                    { entryPoint: Sanitizer.DIALOG_ENTRY_POINTS?.SETTINGS_SITE_DATA }
                  );
                  return;
                }
                Sanitizer.showUI?.(window);
              } catch {
                window.gSubDialog?.open?.(
                  "chrome://browser/content/sanitize_v2.xhtml",
                  { features: "resizable=no" }
                );
              }
            });
          },
        },
        t("privacy.clearDataBtn")
      )
    );

    const syncRow = el(
      "div",
      { className: "loom-row" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("privacy.syncTitle")),
        el("div", { className: "loom-row-desc" }, t("privacy.syncDesc"))
      ),
      el(
        "button",
        {
          type: "button",
          className: "loom-btn-secondary",
          onClick: () => {
            this._selectTab("sync");
          },
        },
        t("privacy.syncOpenBtn")
      )
    );

    const addonsRow = el(
      "div",
      { className: "loom-row" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("privacy.addonsTitle")),
        el("div", { className: "loom-row-desc" }, t("privacy.addonsDesc"))
      ),
      el(
        "button",
        {
          type: "button",
          className: "loom-btn-secondary",
          onClick: () => {
            window.browsingContext?.topChromeWindow?.openTrustedLinkIn?.(
              "about:addons",
              "tab"
            );
          },
        },
        t("privacy.addonsBtn")
      )
    );

    return el(
      "div",
      { className: "loom-tab-stack" },
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("privacy.shieldGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          shieldRow,
          this._makeToggleRow({
            title: t("privacy.httpsOnlyTitle"),
            desc: t("privacy.httpsOnlyDesc"),
            pref: "dom.security.https_only_mode",
            defaultValue: false,
          }),
          this._makeToggleRow({
            title: t("privacy.gpcTitle"),
            desc: t("privacy.gpcDesc"),
            pref: "privacy.globalprivacycontrol.enabled",
            defaultValue: false,
          }),
          this._makeSegmentedRow({
            title: t("privacy.dohTitle"),
            desc: t("privacy.dohDesc"),
            pref: "network.trr.mode",
            type: "int",
            defaultValue: 0,
            options: [
              { value: 0, label: t("privacy.dohDefault") },
              { value: 2, label: t("privacy.dohIncreased") },
              { value: 3, label: t("privacy.dohMax") },
              { value: 5, label: t("privacy.dohOff") },
            ],
          }),
          this._makeToggleRow({
            title: t("system.cleanCopyTitle"),
            desc: t("system.cleanCopyDesc"),
            pref: "loom.features.cleanCopy.enabled",
            defaultValue: true,
          })
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("privacy.vaultGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: t("privacy.rememberLoginsTitle"),
            desc: t("privacy.rememberLoginsDesc"),
            pref: "signon.rememberSignons",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("privacy.autofillAddrTitle"),
            desc: t("privacy.autofillAddrDesc"),
            pref: "extensions.formautofill.addresses.enabled",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("privacy.autofillCardTitle"),
            desc: t("privacy.autofillCardDesc"),
            pref: "extensions.formautofill.creditCards.enabled",
            defaultValue: true,
          }),
          openVaultRow
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("privacy.dataGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          clearDataRow,
          this._makeToggleRow({
            title: t("privacy.popupsTitle"),
            desc: t("privacy.popupsDesc"),
            pref: "dom.disable_open_during_load",
            defaultValue: true,
          }),
          notifRow
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("privacy.syncGroup")),
        el("div", { className: "loom-surface-panel" }, syncRow, addonsRow)
      ),
      this._buildLegalComplianceSection()
    );
  },

  _buildLegalComplianceSection() {
    const docBody = el("pre", { className: "loom-legal-doc" }, t("legal.docKvkk"));
    const legalTabs = [
      { id: "kvkk", labelKey: "legal.tabKvkk", docKey: "legal.docKvkk" },
      { id: "privacy", labelKey: "legal.tabPrivacy", docKey: "legal.docPrivacy" },
      { id: "eula", labelKey: "legal.tabEula", docKey: "legal.docEula" },
      { id: "license", labelKey: "legal.tabLicense", docKey: "legal.docLicense" },
    ];
    const tabBtns = [];
    const selectLegalDoc = id => {
      const target = legalTabs.find(item => item.id === id) || legalTabs[0];
      docBody.textContent = t(target.docKey);
      for (const b of tabBtns) {
        const active = b.getAttribute("data-legal-doc") === target.id;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      }
    };
    const tabStrip = el("div", { className: "loom-legal-tabs" });
    for (const item of legalTabs) {
      const btn = el(
        "button",
        {
          type: "button",
          className: `loom-btn-secondary loom-legal-tab${item.id === "kvkk" ? " is-active" : ""}`,
          "data-legal-doc": item.id,
          "aria-pressed": String(item.id === "kvkk"),
          onClick: () => selectLegalDoc(item.id),
        },
        t(item.labelKey)
      );
      tabBtns.push(btn);
      tabStrip.appendChild(btn);
    }

    const zeroServerBanner = el(
      "div",
      { className: "loom-legal-banner" },
      el(
        "div",
        { className: "loom-legal-banner-head" },
        el("div", { className: "loom-row-title" }, t("legal.zeroServerTitle")),
        el("span", { className: "loom-sync-badge is-ok" }, t("legal.telemetryBadge"))
      ),
      el("div", { className: "loom-row-desc" }, t("legal.zeroServerDesc"))
    );

    const legalFooterRow = el(
      "div",
      { className: "loom-row loom-row-wrap" },
      el(
        "div",
        { className: "loom-row-copy" },
        el(
          "div",
          { className: "loom-row-title" },
          "Edap Digital (Bağımsız Geliştirici Kolektifi — İletişim: destek@edapdigital.com.tr)"
        ),
        el("div", { className: "loom-row-desc" }, "https://loom.edapdigital.com.tr")
      ),
      el(
        "div",
        { className: "loom-btn-group" },
        el(
          "button",
          {
            type: "button",
            className: "loom-btn-secondary",
            onClick: () => {
              window.browsingContext?.topChromeWindow?.openTrustedLinkIn?.(
                "https://loom.edapdigital.com.tr",
                "tab"
              );
            },
          },
          t("about.openWebPrivacyBtn")
        ),
        el(
          "button",
          {
            type: "button",
            className: "loom-btn-secondary",
            onClick: () => {
              window.browsingContext?.topChromeWindow?.openTrustedLinkIn?.(
                "about:license",
                "tab"
              );
            },
          },
          t("about.openLicensesBtn")
        )
      )
    );

    return el(
      "section",
      { id: "loom-legal-section", className: "loom-group" },
      el("h2", { className: "loom-group-title" }, t("legal.groupTitle")),
      el(
        "div",
        { className: "loom-surface-panel" },
        zeroServerBanner,
        this._makeToggleRow({
          title: t("legal.svcUpdatesTitle"),
          desc: t("legal.svcUpdatesDesc"),
          pref: "loom.updates.autoCheck",
          defaultValue: true,
        }),
        this._makeToggleRow({
          title: t("legal.svcFaviconsTitle"),
          desc: t("legal.svcFaviconsDesc"),
          pref: "loom.newtab.externalFavicons",
          defaultValue: true,
        }),
        this._makeToggleRow({
          title: t("legal.svcSafeBrowsingTitle"),
          desc: t("legal.svcSafeBrowsingDesc"),
          pref: "browser.safebrowsing.malware.enabled",
          defaultValue: true,
        }),
        this._makeToggleRow({
          title: t("legal.svcCaptiveTitle"),
          desc: t("legal.svcCaptiveDesc"),
          pref: "network.captive-portal-service.enabled",
          defaultValue: true,
        }),
        el("div", { className: "loom-legal-reader" }, tabStrip, docBody),
        legalFooterRow
      )
    );
  },

  /* ------------------------------------------------------------------------
   * TAB 6.5: Loom Sync (Mozilla Account + Granular Engines + Sync Shields)
   * ------------------------------------------------------------------------ */

  _buildSyncTab() {
    let FxAccountsMod = null;
    let fxAccounts = null;
    let WeaveMod = null;
    let UIStateMod = null;
    let SyncDisconnectMod = null;
    try {
      const mod = ChromeUtils.importESModule(
        "resource://gre/modules/FxAccounts.sys.mjs"
      );
      FxAccountsMod = mod.FxAccounts;
      fxAccounts = mod.getFxAccountsSingleton();
    } catch {}
    try {
      WeaveMod = ChromeUtils.importESModule(
        "resource://services-sync/main.sys.mjs"
      ).Weave;
    } catch {}
    try {
      UIStateMod = ChromeUtils.importESModule(
        "resource://services-sync/UIState.sys.mjs"
      ).UIState;
    } catch {}
    try {
      SyncDisconnectMod = ChromeUtils.importESModule(
        "resource://services-sync/SyncDisconnect.sys.mjs"
      ).SyncDisconnect;
    } catch {}

    const openLink = url => {
      if (!url) {
        return;
      }
      const win = window.browsingContext?.topChromeWindow;
      if (win?.openTrustedLinkIn) {
        win.openTrustedLinkIn(url, "tab");
      } else {
        window.open(url, "_blank");
      }
    };

    const startSignIn = async () => {
      try {
        if (FxAccountsMod && !(await FxAccountsMod.canConnectAccount())) {
          return;
        }
        const url = await FxAccountsMod?.config?.promiseConnectAccountURI(
          "sync",
          "loom-studio"
        );
        openLink(url);
      } catch (err) {
        console.error("[LoomStudio:sync.signIn]", err);
      }
    };

    const startPairDevice = async () => {
      try {
        if (typeof window.gSubDialog?.open === "function") {
          window.gSubDialog.open(
            "chrome://browser/content/preferences/fxaPairDevice.xhtml",
            { features: "resizable=no" }
          );
          return;
        }
      } catch {}
      try {
        const url = await FxAccountsMod?.config?.promiseConnectDeviceURI(
          "sync",
          "loom-studio"
        );
        openLink(url);
      } catch (err) {
        console.error("[LoomStudio:sync.pair]", err);
      }
    };

    const accountCard = el("div", { className: "loom-sync-account-card" });
    const deviceInput = el("input", {
      type: "text",
      className: "loom-text-input loom-sync-device-input",
      maxlength: "120",
    });
    const deviceStatus = el("span", { className: "loom-sync-inline-note" }, "");
    const deviceSaveBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn-secondary",
        onClick: async () => {
          const val = String(deviceInput.value || "").trim();
          if (!val) {
            return;
          }
          try {
            if (fxAccounts?.device?.setLocalName) {
              await fxAccounts.device.setLocalName(val);
            } else {
              Services.prefs.setStringPref(
                "identity.fxaccounts.account.device.name",
                val
              );
            }
            deviceStatus.textContent = t("sync.deviceSaved");
            window.setTimeout(() => {
              if (deviceStatus.isConnected) {
                deviceStatus.textContent = "";
              }
            }, 2500);
          } catch (err) {
            console.error("[LoomStudio:sync.deviceName]", err);
            deviceStatus.textContent = t("sync.deviceSaveError");
          }
        },
      },
      t("sync.deviceSaveBtn")
    );
    const devicesListEl = el("div", { className: "loom-sync-devices-list" });
    const deviceSection = el(
      "section",
      { className: "loom-group", hidden: "true" },
      el("h2", { className: "loom-group-title" }, t("sync.deviceGroup")),
      el(
        "div",
        { className: "loom-surface-panel loom-sync-device-panel" },
        el(
          "div",
          { className: "loom-sync-device-row" },
          el("span", { className: "loom-row-title" }, t("sync.deviceNameLabel")),
          el(
            "div",
            { className: "loom-sync-device-controls" },
            deviceInput,
            deviceSaveBtn,
            deviceStatus
          )
        ),
        el(
          "div",
          { className: "loom-sync-devices-wrap" },
          el(
            "div",
            { className: "loom-row-desc" },
            t("sync.connectedDevices")
          ),
          devicesListEl
        )
      )
    );

    let showDisconnectConfirm = false;

    const refreshDevices = async () => {
      try {
        const localName =
          fxAccounts?.device?.getLocalName?.() ||
          Services.prefs.getStringPref(
            "identity.fxaccounts.account.device.name",
            ""
          );
        if (document.activeElement !== deviceInput) {
          deviceInput.value = localName;
        }
        if (fxAccounts?.device?.refreshDeviceList) {
          await fxAccounts.device.refreshDeviceList();
        }
        const list = fxAccounts?.device?.recentDeviceList || [];
        devicesListEl.textContent = "";
        if (!list.length) {
          devicesListEl.appendChild(
            el("div", { className: "loom-row-desc" }, t("sync.noOtherDevices"))
          );
          return;
        }
        for (const dev of list.slice(0, 10)) {
          const devName =
            typeof dev?.name === "string" && dev.name.trim()
              ? dev.name.trim()
              : typeof dev?.type === "string" && dev.type.trim()
                ? dev.type.trim()
                : t("sync.unnamedDevice");
          const devType =
            typeof dev?.type === "string" && dev.type.trim()
              ? dev.type.trim()
              : "desktop";
          devicesListEl.appendChild(
            el(
              "div",
              { className: "loom-sync-device-item" },
              el("span", { className: "loom-sync-device-name" }, devName),
              el(
                "span",
                { className: "loom-sync-device-meta" },
                dev?.isCurrentDevice ? t("sync.currentBadge") : devType
              )
            )
          );
        }
      } catch {}
    };

    let syncFeedbackMsg = "";
    const renderAccountState = () => {
      let state = { status: "not_configured" };
      try {
        if (UIStateMod) {
          state = UIStateMod.get() || state;
        }
      } catch {}

      accountCard.textContent = "";
      const fxaEnabled = getPref("identity.fxaccounts.enabled", "bool", true);
      if (!fxaEnabled) {
        deviceSection.hidden = true;
        showDisconnectConfirm = false;
        appendSafe(
          accountCard,
          el(
            "div",
            { className: "loom-sync-signedout" },
            el("div", { className: "loom-sync-badge is-warn" }, t("sync.statusDisabled")),
            el("h3", { className: "loom-sync-heading" }, t("sync.statusDisabled")),
            el("p", { className: "loom-sync-sub" }, t("sync.disabledDesc"))
          )
        );
        return;
      }

      const status = state.status || "not_configured";

      if (status === "not_configured") {
        deviceSection.hidden = true;
        showDisconnectConfirm = false;
        appendSafe(
          accountCard,
          el(
            "div",
            { className: "loom-sync-signedout" },
            el("div", { className: "loom-sync-badge is-idle" }, t("sync.statusSignedOut")),
            el("h3", { className: "loom-sync-heading" }, t("sync.signedOutTitle")),
            el("p", { className: "loom-sync-sub" }, t("sync.signedOutDesc")),
            el(
              "div",
              { className: "loom-sync-btn-row" },
              el(
                "button",
                {
                  type: "button",
                  className: "loom-btn-primary",
                  onClick: () => startSignIn(),
                },
                t("sync.signInBtn")
              ),
              el(
                "button",
                {
                  type: "button",
                  className: "loom-btn-secondary",
                  onClick: () => startPairDevice(),
                },
                t("sync.pairBtn")
              )
            )
          )
        );
        return;
      }

      deviceSection.hidden = false;
      const isSignedIn = status === "signed_in";
      const isSyncEnabled = Boolean(state.syncEnabled);
      const isSyncing = Boolean(state.syncing);

      let serviceErrCode = "";
      try {
        const svcStatus = WeaveMod?.Status?.service;
        const okStatus = WeaveMod?.STATUS_OK;
        if (svcStatus && okStatus && svcStatus !== okStatus && isSignedIn && isSyncEnabled) {
          serviceErrCode = String(svcStatus);
        }
      } catch {}

      let badgeText = t("sync.statusSignedIn");
      let badgeCls = "is-ok";
      let errorBannerText = "";
      if (status === "not_verified") {
        badgeText = t("sync.statusNotVerified");
        badgeCls = "is-warn";
        errorBannerText = t("sync.errorVerifyDesc");
      } else if (status === "login_failed") {
        badgeText = t("sync.statusLoginFailed");
        badgeCls = "is-warn";
        errorBannerText = t("sync.errorLoginDesc");
      } else if (!isSyncEnabled) {
        badgeText = t("sync.statusPaused");
        badgeCls = "is-idle";
      } else if (serviceErrCode) {
        badgeText = t("sync.statusError");
        badgeCls = "is-warn";
        errorBannerText = t("sync.errorServiceDesc", { code: serviceErrCode });
      }

      const lastSyncStr =
        state.lastSync instanceof Date && !Number.isNaN(state.lastSync.getTime())
          ? t("sync.lastSyncLabel", {
              time: state.lastSync.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
            })
          : t("sync.neverSynced");

      const avatarImg = el("img", {
        className: "loom-sync-avatar",
        src: state.avatarURL || "chrome://browser/skin/fxa/avatar-color.svg",
        alt: "",
      });
      avatarImg.addEventListener("error", () => {
        if (!avatarImg.src.endsWith("avatar-color.svg")) {
          avatarImg.src = "chrome://browser/skin/fxa/avatar-color.svg";
        }
      });

      const primaryBtn = isSignedIn && isSyncEnabled
        ? el(
            "button",
            {
              type: "button",
              className: "loom-btn-primary",
              disabled: isSyncing ? "true" : null,
              onClick: async () => {
                try {
                  syncFeedbackMsg = t("sync.toastSynced");
                  fxAccounts?.commands?.pollDeviceCommands?.().catch(() => {});
                  WeaveMod?.Service?.queueSync?.("loom-studio");
                  renderAccountState();
                } catch (err) {
                  console.error("[LoomStudio:sync.now]", err);
                }
              },
            },
            isSyncing ? t("sync.syncingBtn") : t("sync.syncNowBtn")
          )
        : isSignedIn && !isSyncEnabled
          ? el(
              "button",
              {
                type: "button",
                className: "loom-btn-primary",
                onClick: async () => {
                  try {
                    if (state.hasSyncKeys && WeaveMod?.Service?.configure) {
                      await WeaveMod.Service.configure();
                      WeaveMod.Service.queueSync?.("loom-studio");
                    } else {
                      await startSignIn();
                    }
                  } catch (err) {
                    console.error("[LoomStudio:sync.enable]", err);
                  }
                },
              },
              t("sync.enableSyncBtn")
            )
          : el(
              "button",
              {
                type: "button",
                className: "loom-btn-primary",
                onClick: () => startSignIn(),
              },
              t("sync.reconnectBtn")
            );

      const confirmBox = showDisconnectConfirm
        ? el(
            "div",
            { className: "loom-sync-disconnect-box" },
            el("div", { className: "loom-row-desc" }, t("sync.disconnectConfirm")),
            el(
              "div",
              { className: "loom-sync-btn-row" },
              el(
                "button",
                {
                  type: "button",
                  className: "loom-btn-secondary",
                  onClick: async () => {
                    showDisconnectConfirm = false;
                    try {
                      await SyncDisconnectMod?.disconnect(false);
                    } catch (err) {
                      console.error("[LoomStudio:sync.disconnectKeep]", err);
                    }
                    renderAccountState();
                  },
                },
                t("sync.disconnectKeepBtn")
              ),
              el(
                "button",
                {
                  type: "button",
                  className: "loom-btn-danger",
                  onClick: async () => {
                    showDisconnectConfirm = false;
                    try {
                      await SyncDisconnectMod?.disconnect(true);
                    } catch (err) {
                      console.error("[LoomStudio:sync.disconnectWipe]", err);
                    }
                    renderAccountState();
                  },
                },
                t("sync.disconnectWipeBtn")
              ),
              el(
                "button",
                {
                  type: "button",
                  className: "loom-btn-secondary",
                  onClick: () => {
                    showDisconnectConfirm = false;
                    renderAccountState();
                  },
                },
                t("sync.cancelBtn")
              )
            )
          )
        : null;

      const rawDisplayName =
        typeof state.displayName === "string" ? state.displayName.trim() : "";
      const rawEmail =
        typeof state.email === "string" ? state.email.trim() : "";
      const primaryTitle =
        rawDisplayName || rawEmail || t("sync.defaultAccountName");
      const showSecondaryEmail = Boolean(rawEmail && rawEmail !== primaryTitle);

      appendSafe(
        accountCard,
        el(
          "div",
          { className: "loom-sync-profile-head" },
          avatarImg,
          el(
            "div",
            { className: "loom-sync-profile-meta" },
            el(
              "div",
              { className: "loom-sync-profile-name-row" },
              el("span", { className: "loom-sync-name" }, primaryTitle),
              el("span", { className: `loom-sync-badge ${badgeCls}` }, badgeText)
            ),
            showSecondaryEmail
              ? el("div", { className: "loom-sync-email" }, rawEmail)
              : null,
            el(
              "div",
              { className: "loom-sync-last" },
              syncFeedbackMsg ? `${lastSyncStr} · ${syncFeedbackMsg}` : lastSyncStr
            )
          )
        ),
        errorBannerText
          ? el("div", { className: "loom-sync-error-banner", role: "status" }, errorBannerText)
          : null,
        el(
          "div",
          { className: "loom-sync-btn-row" },
          primaryBtn,
          el(
            "button",
            {
              type: "button",
              className: "loom-btn-secondary",
              onClick: () => startPairDevice(),
            },
            t("sync.pairBtn")
          ),
          el(
            "button",
            {
              type: "button",
              className: "loom-btn-secondary",
              onClick: async () => {
                try {
                  const url = await FxAccountsMod?.config?.promiseManageURI(
                    "loom-studio"
                  );
                  openLink(url);
                } catch {}
              },
            },
            t("sync.manageBtn")
          ),
          el(
            "button",
            {
              type: "button",
              className: "loom-btn-secondary is-danger-ghost",
              onClick: () => {
                showDisconnectConfirm = !showDisconnectConfirm;
                renderAccountState();
              },
            },
            t("sync.disconnectBtn")
          )
        ),
        confirmBox
      );

      refreshDevices();
    };

    // Observe live UIState & Weave Sync lifecycle topics cleanly
    const syncTopics = [
      ...(UIStateMod?.ON_UPDATE ? [UIStateMod.ON_UPDATE] : []),
      "weave:service:sync:start",
      "weave:service:sync:finish",
      "weave:service:sync:error",
    ];
    if (this._syncUiObs && Array.isArray(this._syncUiTopics)) {
      for (const tp of this._syncUiTopics) {
        try {
          Services.obs.removeObserver(this._syncUiObs, tp);
        } catch {}
      }
    }
    this._syncUiTopics = syncTopics;
    this._syncUiObs = {
      observe: (_subj, topic) =>
        safeStudio("syncUiState", () => {
          if (topic === "weave:service:sync:finish") {
            syncFeedbackMsg = "";
          }
          renderAccountState();
        }),
    };
    for (const tp of syncTopics) {
      try {
        Services.obs.addObserver(this._syncUiObs, tp);
      } catch {}
    }
    window.addEventListener(
      "unload",
      () => {
        if (this._syncUiObs && Array.isArray(this._syncUiTopics)) {
          for (const tp of this._syncUiTopics) {
            try {
              Services.obs.removeObserver(this._syncUiObs, tp);
            } catch {}
          }
          this._syncUiObs = null;
          this._syncUiTopics = null;
        }
      },
      { once: true }
    );
    if (UIStateMod?.refresh) {
      UIStateMod.refresh()
        .then(() => safeStudio("syncUiRefresh", renderAccountState))
        .catch(() => {});
    }
    this._syncCallbacks.push(() => safeStudio("syncUiSyncCb", renderAccountState));

    const ENGINE_DEFS = [
      { id: "bookmarks", defaultVal: true },
      { id: "tabs", defaultVal: true },
      { id: "history", defaultVal: true },
      { id: "passwords", defaultVal: true },
      { id: "addons", defaultVal: true },
      { id: "prefs", defaultVal: true },
      { id: "addresses", defaultVal: false, availPref: "services.sync.engine.addresses.available" },
      { id: "creditcards", defaultVal: false, availPref: "services.sync.engine.creditcards.available" },
    ];

    const engineCountBadge = el("span", { className: "loom-perf-status-pill" }, "");
    const updateEngineCount = () => {
      let active = 0;
      for (const eng of ENGINE_DEFS) {
        if (Services.prefs.getBoolPref(`services.sync.engine.${eng.id}`, eng.defaultVal)) {
          active++;
        }
      }
      engineCountBadge.textContent = t("sync.activeEnginesCount", {
        active,
        total: ENGINE_DEFS.length,
      });
    };

    const engineGrid = el(
      "div",
      { className: "loom-sync-engine-grid" },
      ...ENGINE_DEFS.map(eng => {
        const prefName = `services.sync.engine.${eng.id}`;
        const toggleBtn = el(
          "button",
          {
            type: "button",
            role: "switch",
            className: "loom-switch",
            "aria-label": t(`sync.engine.${eng.id}`),
            onClick: () => {
              try {
                const cur = Services.prefs.getBoolPref(prefName, eng.defaultVal);
                const next = !cur;
                if (next && eng.availPref) {
                  Services.prefs.setBoolPref(eng.availPref, true);
                }
                Services.prefs.setBoolPref(prefName, next);
                syncBtn();
                updateEngineCount();
                WeaveMod?.Service?.queueSync?.("cwts");
              } catch {}
            },
          },
          el("span", { className: "loom-switch-thumb" })
        );
        const syncBtn = () => {
          const checked = Services.prefs.getBoolPref(prefName, eng.defaultVal);
          toggleBtn.classList.toggle("is-on", checked);
          toggleBtn.setAttribute("aria-checked", String(checked));
        };
        this._syncCallbacks.push(() => {
          syncBtn();
          updateEngineCount();
        });
        syncBtn();
        return el(
          "div",
          { className: "loom-sync-engine-card" },
          el(
            "div",
            { className: "loom-row-copy" },
            el("div", { className: "loom-row-title" }, t(`sync.engine.${eng.id}`)),
            el("div", { className: "loom-row-desc" }, t(`sync.engine.${eng.id}Desc`))
          ),
          toggleBtn
        );
      })
    );
    updateEngineCount();

    const resetThemeStatus = el("span", { className: "loom-sync-inline-note" }, "");
    const resetThemeBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn-secondary",
        onClick: () => {
          try {
            const topWin = window.browsingContext?.topChromeWindow;
            if (topWin?.LoomBrowser?.resetExternalTheme) {
              topWin.LoomBrowser.resetExternalTheme();
            } else {
              const { AddonManager } = ChromeUtils.importESModule(
                "resource://gre/modules/AddonManager.sys.mjs"
              );
              AddonManager.getAddonByID("default-theme@mozilla.org")
                .then(a => a?.enable())
                .catch(() => {});
            }
            resetThemeStatus.textContent = t("sync.themeResetToast");
            window.setTimeout(() => {
              if (resetThemeStatus.isConnected) {
                resetThemeStatus.textContent = "";
              }
            }, 3000);
          } catch {}
        },
      },
      t("sync.resetThemeBtn")
    );

    const resetThemeRow = el(
      "div",
      { className: "loom-row" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("sync.resetThemeBtn")),
        el("div", { className: "loom-row-desc" }, t("sync.resetThemeDesc"))
      ),
      el(
        "div",
        { className: "loom-sync-btn-row" },
        resetThemeStatus,
        resetThemeBtn
      )
    );

    const importBrowserRow = el(
      "div",
      { className: "loom-row" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("sync.importBrowserTitle")),
        el("div", { className: "loom-row-desc" }, t("sync.importBrowserDesc"))
      ),
      el(
        "button",
        {
          type: "button",
          className: "loom-btn-secondary",
          onClick: () => {
            safeStudio("syncImportBrowser", () => {
              const { MigrationUtils } = ChromeUtils.importESModule(
                "resource:///modules/MigrationUtils.sys.mjs"
              );
              const topWin = window.browsingContext?.topChromeWindow || window;
              MigrationUtils.showMigrationWizard(topWin, {
                entrypoint: MigrationUtils.MIGRATION_ENTRYPOINTS?.PREFERENCES,
              });
            });
          },
        },
        t("sync.importBrowserBtn")
      )
    );

    renderAccountState();

    return el(
      "div",
      { className: "loom-tab-stack" },
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("sync.heroTitle")),
        el("p", { className: "loom-group-subtitle" }, t("sync.heroDesc")),
        accountCard
      ),
      deviceSection,
      el(
        "section",
        { className: "loom-group" },
        el(
          "div",
          { className: "loom-sync-engines-head" },
          el("h2", { className: "loom-group-title" }, t("sync.enginesGroup")),
          engineCountBadge
        ),
        el("p", { className: "loom-group-subtitle" }, t("sync.enginesDesc")),
        engineGrid
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("sync.guardGroup")),
        el("p", { className: "loom-group-subtitle" }, t("sync.guardDesc")),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: t("sync.protectThemeTitle"),
            desc: t("sync.protectThemeDesc"),
            pref: "loom.sync.protectTheme",
            defaultValue: true,
          }),
          resetThemeRow,
          this._makeToggleRow({
            title: t("sync.protectNewTabTitle"),
            desc: t("sync.protectNewTabDesc"),
            pref: "loom.sync.protectNewTab",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("sync.syncLoomPrefsTitle"),
            desc: t("sync.syncLoomPrefsDesc"),
            pref: "loom.sync.syncLoomPrefs",
            defaultValue: true,
          }),
          el("div", { className: "loom-sync-info-chip" }, t("sync.syncedLoomList")),
          this._makeToggleRow({
            title: t("sync.perDeviceTitle"),
            desc: t("sync.perDeviceDesc"),
            pref: "services.sync.perDeviceEngineChoices",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("sync.allowThemesTitle"),
            desc: t("sync.allowThemesDesc"),
            pref: "loom.sync.allowExternalThemes",
            defaultValue: false,
          }),
          importBrowserRow
        )
      )
    );
  },

  /* ------------------------------------------------------------------------
   * TAB 7: Memory, Performance Profile & Power Tools
   * ------------------------------------------------------------------------ */

  _buildSystemTab() {
    const perfStatusPill = el("span", {
      className: "loom-perf-status-pill",
      "data-loom-perf-status": "normal",
    });

    const perfGrid = el("div", { className: "loom-perf-grid" });
    const perfCards = PERF_MODES.map(opt => {
      const card = el(
        "button",
        {
          type: "button",
          className: "loom-perf-card",
          "data-perf-mode": opt.id,
          onClick: () => {
            this._batching = true;
            try {
              applyPerformanceMode(opt.id);
            } finally {
              this._batching = false;
            }
            syncDocumentThemeAttrs();
            this._refreshAll("loom.perf.mode");
          },
        },
        el(
          "div",
          { className: "loom-perf-card-top" },
          el("span", { className: "loom-perf-card-title" }, t(opt.titleKey)),
          el("span", { className: "loom-perf-badge" }, t(opt.badgeKey))
        ),
        el("span", { className: "loom-perf-card-desc" }, t(opt.descKey))
      );
      perfGrid.appendChild(card);
      return { card, value: opt.id };
    });

    this._syncCallbacks.push(() => {
      const mode = normalizePerfMode(getPref("loom.perf.mode", "string", "normal"));
      perfStatusPill.textContent = t(`system.perfMode.${mode}`);
      perfStatusPill.classList.toggle("is-custom", mode === "custom");
      perfStatusPill.setAttribute("data-loom-perf-status", mode);
      for (const { card, value } of perfCards) {
        const active = mode === value;
        card.classList.toggle("is-active", active);
        card.setAttribute("aria-pressed", String(active));
      }
    });

    const makePerfCustomToggle = ({ title, desc, pref, defaultValue, inverted = false, markCustom = true }) => {
      const toggleBtn = el(
        "button",
        {
          type: "button",
          role: "switch",
          className: "loom-switch",
          "aria-label": title,
          "data-perf-pref": pref,
          onClick: () => {
            const cur = getPref(pref, "bool", defaultValue);
            setPref(pref, "bool", !cur);
            if (markCustom) {
              setPref("loom.perf.mode", "string", "custom");
            }
            syncDocumentThemeAttrs();
          },
        },
        el("span", { className: "loom-switch-thumb" })
      );

      this._syncCallbacks.push(() => {
        const raw = getPref(pref, "bool", defaultValue);
        const checked = inverted ? !raw : raw;
        toggleBtn.classList.toggle("is-on", checked);
        toggleBtn.setAttribute("aria-checked", String(checked));
      });

      return el(
        "div",
        { className: "loom-row" },
        el(
          "div",
          { className: "loom-row-copy" },
          el("div", { className: "loom-row-title" }, title),
          el("div", { className: "loom-row-desc" }, desc)
        ),
        toggleBtn
      );
    };

    const perfCustomSection = el(
      "div",
      { className: "loom-perf-custom-header" },
      el("div", { className: "loom-row-title" }, t("system.perfCustomGroup")),
      el("div", { className: "loom-row-desc" }, t("system.perfCustomDesc"))
    );

    const proxyRow = el(
      "div",
      { className: "loom-row" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("system.proxyTitle")),
        el("div", { className: "loom-row-desc" }, t("system.proxyDesc"))
      ),
      el(
        "button",
        {
          type: "button",
          className: "loom-btn-secondary",
          onClick: () => {
            window.gSubDialog?.open?.("chrome://browser/content/preferences/dialogs/connection.xhtml");
          },
        },
        t("system.proxyBtn")
      )
    );

    const shortcutConflictEl = el("div", {
      className: "loom-shortcut-conflict",
      hidden: "",
    });

    const readCustomShortcutsMap = () => {
      try {
        const parsed = JSON.parse(getPref("loom.shortcuts.custom", "string", "{}"));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed;
        }
      } catch {}
      return {};
    };

    const writeCustomShortcutsMap = map => {
      setPref("loom.shortcuts.custom", "string", JSON.stringify(map));
    };

    const makeEditableShortcutRow = (id, label) => {
      const defSpec = DEFAULT_SHORTCUTS[id];
      const keyBtn = el(
        "button",
        {
          type: "button",
          className: "loom-kbd loom-kbd-btn",
          title: t("system.shortcutsHint"),
        },
        formatShortcut(defSpec)
      );
      const resetBtn = el(
        "button",
        {
          type: "button",
          className: "loom-btn-secondary loom-btn-xs",
          hidden: "",
          onClick: () => {
            const cur = readCustomShortcutsMap();
            delete cur[id];
            writeCustomShortcutsMap(cur);
          },
        },
        t("system.shortcutReset")
      );

      let recording = false;
      const syncBtn = () => {
        if (recording) {
          return;
        }
        const cur = readCustomShortcutsMap();
        const activeSpec =
          typeof cur[id] === "string" && normalizeShortcutSpec(cur[id])
            ? normalizeShortcutSpec(cur[id])
            : defSpec;
        keyBtn.textContent = formatShortcut(activeSpec);
        keyBtn.classList.remove("is-recording");
        resetBtn.hidden = !cur[id] || activeSpec === defSpec;
      };
      this._syncCallbacks.push(syncBtn);

      keyBtn.addEventListener("click", () => {
        if (recording) {
          return;
        }
        recording = true;
        try {
          Services.obs.notifyObservers(null, "loom-shortcut-recording", "1");
        } catch {}
        keyBtn.textContent = t("system.shortcutPress");
        keyBtn.classList.add("is-recording");

        const cleanup = () => {
          if (!recording) {
            return;
          }
          recording = false;
          try {
            Services.obs.notifyObservers(null, "loom-shortcut-recording", "0");
          } catch {}
          window.removeEventListener("keydown", onCapture, true);
          keyBtn.removeEventListener("blur", cleanup);
          window.removeEventListener("pagehide", cleanup);
          window.removeEventListener("unload", cleanup);
          syncBtn();
        };

        const onCapture = ev => {
          ev.preventDefault();
          ev.stopPropagation();
          if (ev.key === "Escape" || ev.code === "Escape") {
            cleanup();
            return;
          }
          if (ev.getModifierState?.("AltGraph")) {
            return;
          }
          const keyLabel = normalizeEventKey(ev);
          if (!keyLabel) {
            return;
          }
          const accel = ev.ctrlKey || ev.metaKey;
          if (!accel && !ev.altKey) {
            return;
          }
          const parts = [];
          if (accel) {
            parts.push("Ctrl");
          }
          if (ev.altKey) {
            parts.push("Alt");
          }
          if (ev.shiftKey) {
            parts.push("Shift");
          }
          parts.push(keyLabel);
          const candidate = normalizeShortcutSpec(parts.join("+"));
          if (!candidate) {
            return;
          }
          const next = readCustomShortcutsMap();
          const conflict = findShortcutConflict(candidate, id, next);
          if (conflict) {
            shortcutConflictEl.textContent =
              conflict.reason === "reserved"
                ? t("system.shortcutReserved", { combo: formatShortcut(candidate) })
                : `${formatShortcut(candidate)} — ${t("system.shortcutConflict")}`;
            shortcutConflictEl.hidden = false;
            cleanup();
            return;
          }
          shortcutConflictEl.hidden = true;
          next[id] = candidate;
          cleanup();
          writeCustomShortcutsMap(next);
        };

        window.addEventListener("keydown", onCapture, true);
        keyBtn.addEventListener("blur", cleanup, { once: true });
        window.addEventListener("pagehide", cleanup, { once: true });
        window.addEventListener("unload", cleanup, { once: true });
      });

      return el(
        "div",
        { className: "loom-shortcut-item" },
        el("span", { className: "loom-shortcut-label" }, label),
        el("div", { className: "loom-shortcut-actions" }, resetBtn, keyBtn)
      );
    };

    const resetAllShortcutsBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn-secondary loom-btn-xs",
        onClick: () => {
          shortcutConflictEl.hidden = true;
          writeCustomShortcutsMap({});
        },
      },
      t("system.shortcutsResetAll")
    );

    const shortcutsHint = el(
      "div",
      { className: "loom-shortcuts-head-row" },
      el("div", { className: "loom-row-desc" }, t("system.shortcutsHint")),
      resetAllShortcutsBtn
    );

    const shortcuts = el(
      "div",
      { className: "loom-shortcuts-wrap" },
      shortcutConflictEl,
      el(
        "div",
        { className: "loom-shortcuts-grid" },
        makeEditableShortcutRow("commandBar", t("shortcut.cmdBar")),
        makeEditableShortcutRow("focusMode", t("shortcut.focus")),
        makeEditableShortcutRow("splitView", t("shortcut.split")),
        makeEditableShortcutRow("snap", t("shortcut.snap")),
        makeEditableShortcutRow("cleanCopy", t("shortcut.cleanCopy")),
        makeEditableShortcutRow("devKit", t("shortcut.devKit")),
        makeEditableShortcutRow("darkMode", t("shortcut.darkMode")),
        this._makeShortcutRow(formatShortcut(t("shortcut.altClick")), t("shortcut.glance")),
        this._makeShortcutRow(formatShortcut("Alt + Shift + 1..9"), t("shortcut.spaces")),
        this._makeShortcutRow(formatShortcut("Ctrl + L"), t("shortcut.urlbar"))
      )
    );

    // JSON Backup & Restore (strictly scoped to loom.* prefs)
    const backupStatus = el("span", { className: "loom-row-desc" }, "");
    const importInput = el("input", {
      type: "file",
      accept: "application/json,.json",
      hidden: "",
    });

    const exportLoomBackup = () => {
      safeStudio("exportBackup", () => {
        const names = Services.prefs.getChildList("loom.");
        const prefs = {};
        for (const name of names) {
          if (name.startsWith("loom.studio.")) {
            continue;
          }
          const prefType = Services.prefs.getPrefType(name);
          if (prefType === Services.prefs.PREF_BOOL) {
            prefs[name] = Services.prefs.getBoolPref(name);
          } else if (prefType === Services.prefs.PREF_INT) {
            prefs[name] = Services.prefs.getIntPref(name);
          } else if (prefType === Services.prefs.PREF_STRING) {
            prefs[name] = Services.prefs.getStringPref(name);
          }
        }
        const payload = JSON.stringify(
          {
            app: "Loom Browser",
            version: 1,
            exportedAt: new Date().toISOString(),
            prefs,
          },
          null,
          2
        );
        const blob = new Blob([payload], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = el("a", {
          href: url,
          download: "loom-settings-backup.json",
        });
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
        backupStatus.textContent = t("system.exportDone");
      });
    };

    const sanitizeBackupStringPref = (k, rawVal) => {
      if (typeof rawVal !== "string" || rawVal.length > 65536) {
        return { ok: false, value: "" };
      }
      if (k === "loom.ui.mood") {
        return { ok: true, value: normalizeMoodId(rawVal) };
      }
      if (k === "loom.ui.accent") {
        return { ok: true, value: normalizeAccentId(rawVal) };
      }
      if (k === "loom.perf.mode") {
        return { ok: true, value: normalizePerfMode(rawVal) };
      }
      if (k === "loom.boosts.rules") {
        try {
          const obj = JSON.parse(rawVal);
          if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
            return { ok: false, value: "" };
          }
          const clean = {};
          for (const [host, css] of Object.entries(obj)) {
            if (
              typeof host !== "string" ||
              !host ||
              host.length > 255 ||
              /[\s\x00-\x1f\x7f]/.test(host) ||
              host === "__proto__" ||
              host === "constructor" ||
              host === "prototype"
            ) {
              continue;
            }
            if (isBalancedSafeCss(css)) {
              clean[host] = css;
            }
          }
          return { ok: true, value: JSON.stringify(clean) };
        } catch {
          return { ok: false, value: "" };
        }
      }
      if (k === "loom.newtab.wallpaperUrl") {
        const trimmed = rawVal.trim();
        if (!trimmed) {
          return { ok: true, value: "" };
        }
        const valid = validateWallpaperUrl(trimmed);
        return valid ? { ok: true, value: valid } : { ok: false, value: "" };
      }
      if (k === "loom.newtab.quickLinks") {
        try {
          const arr = JSON.parse(rawVal);
          if (!Array.isArray(arr)) {
            return { ok: false, value: "" };
          }
          const clean = [];
          for (const item of arr) {
            if (!item || typeof item !== "object") {
              continue;
            }
            const title = typeof item.title === "string" ? item.title.trim().slice(0, 120) : "";
            const href = validateQuickLinkUrl(item.url);
            if (title && href) {
              clean.push({ title, url: href });
            }
          }
          return { ok: true, value: JSON.stringify(clean) };
        } catch {
          return { ok: false, value: "" };
        }
      }
      if (k === "loom.shortcuts.custom") {
        try {
          const obj = JSON.parse(rawVal);
          if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
            return { ok: false, value: "" };
          }
          const clean = {};
          for (const [actionId, spec] of Object.entries(obj)) {
            if (!Object.hasOwn(DEFAULT_SHORTCUTS, actionId) || typeof spec !== "string") {
              continue;
            }
            const normSpec = normalizeShortcutSpec(spec);
            if (normSpec && !findShortcutConflict(normSpec, actionId, clean)) {
              clean[actionId] = normSpec;
            }
          }
          return { ok: true, value: JSON.stringify(clean) };
        } catch {
          return { ok: false, value: "" };
        }
      }
      if (k === "loom.spaces.list") {
        try {
          const arr = JSON.parse(rawVal);
          if (!Array.isArray(arr)) {
            return { ok: false, value: "" };
          }
          const seen = new Set();
          const clean = [];
          for (const item of arr) {
            if (!item || typeof item !== "object") {
              continue;
            }
            let id = typeof item.id === "string" ? item.id.trim().slice(0, 64) : "";
            if (!id || seen.has(id) || id === "__proto__" || id === "constructor" || id === "prototype") {
              id = generateSpaceId(seen);
            }
            seen.add(id);
            const name =
              typeof item.name === "string" && item.name.trim()
                ? item.name.trim().slice(0, 80)
                : "";
            if (!name) {
              continue;
            }
            clean.push({
              id,
              name,
              icon: Object.hasOwn(SPACE_ICONS, item.icon) ? item.icon : "grid",
              color:
                typeof item.color === "string" && HEX_COLOR_RE.test(item.color)
                  ? item.color
                  : "#d4d7df",
              homeUrl: validateSpaceHomeUrl(item.homeUrl),
              userContextId:
                Number.isInteger(item.userContextId) &&
                item.userContextId >= 0 &&
                item.userContextId <= 4
                  ? item.userContextId
                  : 0,
            });
          }
          return clean.length ? { ok: true, value: JSON.stringify(clean) } : { ok: false, value: "" };
        } catch {
          return { ok: false, value: "" };
        }
      }
      if (k === "loom.darkMode.sites") {
        try {
          const obj = JSON.parse(rawVal);
          if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
            return { ok: false, value: "" };
          }
          const clean = {};
          for (const [host, enabled] of Object.entries(obj)) {
            if (
              typeof host !== "string" ||
              !host ||
              host.length > 255 ||
              /[\s\x00-\x1f\x7f]/.test(host) ||
              host === "__proto__" ||
              host === "constructor" ||
              host === "prototype" ||
              typeof enabled !== "boolean"
            ) {
              continue;
            }
            clean[host] = enabled;
          }
          return { ok: true, value: JSON.stringify(clean) };
        } catch {
          return { ok: false, value: "" };
        }
      }
      return { ok: true, value: rawVal };
    };

    importInput.addEventListener("change", () => {
      safeStudio("importBackup", async () => {
        const file = importInput.files?.[0];
        importInput.value = "";
        if (!file) {
          return;
        }
        try {
          const text = await file.text();
          if (typeof text !== "string" || text.length > 1024 * 1024) {
            backupStatus.textContent = t("system.importInvalid");
            return;
          }
          const parsed = JSON.parse(text);
          if (
            !parsed ||
            parsed.app !== "Loom Browser" ||
            !parsed.prefs ||
            typeof parsed.prefs !== "object" ||
            Array.isArray(parsed.prefs)
          ) {
            backupStatus.textContent = t("system.importInvalid");
            return;
          }
          let applied = 0;
          this._batching = true;
          try {
            for (const [k, v] of Object.entries(parsed.prefs)) {
              if (
                typeof k !== "string" ||
                !k.startsWith("loom.") ||
                k.startsWith("loom.studio.") ||
                k.length > 128 ||
                /[\s\x00-\x1f\x7f]/.test(k) ||
                k === "__proto__" ||
                k === "constructor" ||
                k === "prototype"
              ) {
                continue;
              }
              if (typeof v === "boolean") {
                Services.prefs.setBoolPref(k, v);
                applied++;
              } else if (
                typeof v === "number" &&
                Number.isFinite(v) &&
                Number.isInteger(v) &&
                v >= -2147483648 &&
                v <= 2147483647
              ) {
                Services.prefs.setIntPref(k, v);
                applied++;
              } else if (typeof v === "string") {
                const sanitized = sanitizeBackupStringPref(k, v);
                if (sanitized.ok && sanitized.value.length <= 65536) {
                  Services.prefs.setStringPref(k, sanitized.value);
                  applied++;
                }
              }
            }
          } finally {
            this._batching = false;
          }
          this._refreshAll();
          backupStatus.textContent = t("system.importDone", { count: applied });
        } catch {
          backupStatus.textContent = t("system.importInvalid");
        }
      });
    });

    const backupRow = el(
      "div",
      { className: "loom-row loom-row-wrap" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("system.backupTitle")),
        el("div", { className: "loom-row-desc" }, t("system.backupDesc")),
        backupStatus
      ),
      el(
        "div",
        { className: "loom-btn-group" },
        el(
          "button",
          {
            type: "button",
            className: "loom-btn-secondary",
            onClick: exportLoomBackup,
          },
          t("system.exportBtn")
        ),
        el(
          "button",
          {
            type: "button",
            className: "loom-btn-primary",
            onClick: () => importInput.click(),
          },
          t("system.importBtn")
        ),
        importInput
      )
    );

    const onboardingRow = el(
      "div",
      { className: "loom-row" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("system.onboardingTitle")),
        el("div", { className: "loom-row-desc" }, t("system.onboardingDesc"))
      ),
      el(
        "button",
        {
          type: "button",
          className: "loom-btn-secondary",
          onClick: () => {
            safeStudio("launchOnboarding", () => {
              window.browsingContext?.topChromeWindow?.LoomBrowser?.openOnboarding?.({
                force: true,
              });
            });
          },
        },
        t("system.onboardingBtn")
      )
    );

    return el(
      "div",
      { className: "loom-tab-stack" },
      el(
        "section",
        { className: "loom-group", "data-loom-perf-section": "true" },
        el(
          "div",
          { className: "loom-perf-head-row" },
          el("h2", { className: "loom-group-title" }, t("system.perfGroup")),
          perfStatusPill
        ),
        el("p", { className: "loom-group-subtitle" }, t("system.perfGroupDesc")),
        el(
          "div",
          { className: "loom-surface-panel" },
          el("div", { className: "loom-panel-pad" }, perfGrid),
          perfCustomSection,
          makePerfCustomToggle({
            title: t("system.perfBlurTitle"),
            desc: t("system.perfBlurDesc"),
            pref: "loom.perf.blur",
            defaultValue: true,
          }),
          makePerfCustomToggle({
            title: t("system.perfShadowsTitle"),
            desc: t("system.perfShadowsDesc"),
            pref: "loom.perf.shadows",
            defaultValue: true,
          }),
          makePerfCustomToggle({
            title: t("system.perfAnimTitle"),
            desc: t("system.perfAnimDesc"),
            pref: "loom.perf.animations",
            defaultValue: true,
          }),
          makePerfCustomToggle({
            title: t("system.perfPreviewAnimTitle"),
            desc: t("system.perfPreviewAnimDesc"),
            pref: "loom.perf.tabPreviewAnim",
            defaultValue: true,
          }),
          makePerfCustomToggle({
            title: t("system.reduceMotionTitle"),
            desc: t("system.reduceMotionDesc"),
            pref: "loom.perf.reduceMotion",
            defaultValue: false,
            markCustom: false,
          }),
          makePerfCustomToggle({
            title: t("system.autoSleepTitle"),
            desc: t("system.autoSleepDesc"),
            pref: "loom.tabs.autoDiscard.enabled",
            defaultValue: true,
          }),
          makePerfCustomToggle({
            title: t("system.hwAccelTitle"),
            desc: t("system.hwAccelDesc"),
            pref: "layers.acceleration.disabled",
            defaultValue: false,
            inverted: true,
          }),
          makePerfCustomToggle({
            title: t("system.smoothScrollTitle"),
            desc: t("system.smoothScrollDesc"),
            pref: "general.smoothScroll",
            defaultValue: true,
          })
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("system.memGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeSegmentedRow({
            title: t("system.sleepTimeoutTitle"),
            desc: t("system.sleepTimeoutDesc"),
            pref: "loom.tabs.autoDiscard.timeoutMs",
            type: "int",
            defaultValue: 3 * 60 * 1000,
            options: SLEEP_MINUTES.map(m => ({
              value: m * 60 * 1000,
              label: t("system.sleepMin", { m }),
            })),
          }),
          this._makeToggleRow({
            title: t("system.dimTitle"),
            desc: t("system.dimDesc"),
            pref: "loom.ui.dimDiscardedTabs",
            defaultValue: true,
          })
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("system.toolsGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: t("system.cmdBarTitle"),
            desc: t("system.cmdBarDesc"),
            pref: "loom.features.commandBar.enabled",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("system.focusTitle"),
            desc: t("system.focusDesc"),
            pref: "loom.features.focusMode.enabled",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("system.glanceTitle"),
            desc: t("system.glanceDesc"),
            pref: "loom.features.glance.enabled",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("system.devKitTitle"),
            desc: t("system.devKitDesc"),
            pref: "loom.features.devkit.enabled",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: t("system.perfHudTitle"),
            desc: t("system.perfHudDesc"),
            pref: "loom.devkit.perfHud",
            defaultValue: false,
          }),
          el("div", { className: "loom-panel-pad" }, shortcutsHint, shortcuts)
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("system.backupGroup")),
        el("div", { className: "loom-surface-panel" }, backupRow, onboardingRow, proxyRow)
      )
    );
  },

  /* ------------------------------------------------------------------------
   * TAB: Texture Pack Store (Texture Mağazası)
   * ------------------------------------------------------------------------ */

  _buildPacksTab() {
    const loc = getActiveLocale();
    const installed = _loomPacks.getInstalledRecords();
    const installedMap = new Map(installed.map(r => [r.id, r]));
    const enabledSet = new Set(_loomPacks.getEnabledIds());
    const catalog = Array.isArray(this._packCatalog) ? this._packCatalog : [];

    const statusBanner = el("div", {
      className: "loom-packs-status",
      hidden: !this._packsStatusMsg,
    });
    if (this._packsStatusMsg) {
      statusBanner.textContent = this._packsStatusMsg;
    }

    const setStatus = msg => {
      this._packsStatusMsg = msg || "";
      statusBanner.textContent = this._packsStatusMsg;
      statusBanner.hidden = !this._packsStatusMsg;
    };

    const installLocalBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn loom-btn-primary",
        onClick: async () => {
          try {
            installLocalBtn.disabled = true;
            const manifest = await _loomPacks.pickAndInstallLocalPack(window);
            if (manifest) {
              const name = _loomPacks.pickLocalizedText(manifest.name, loc) || manifest.id;
              setStatus(t("packs.statusInstalled", { name }));
              await this._loadPackStudioState(true);
            }
          } catch (err) {
            setStatus(t("packs.statusError", { error: err?.message || String(err) }));
          } finally {
            installLocalBtn.disabled = false;
          }
        },
      },
      svgIcon("package", 14),
      el("span", {}, t("packs.installLocal"))
    );

    const header = el(
      "div",
      { className: "loom-packs-header" },
      el(
        "div",
        { className: "loom-packs-header-copy" },
        el("h2", { className: "loom-packs-title" }, t("packs.title")),
        el("p", { className: "loom-packs-subtitle" }, t("packs.subtitle"))
      ),
      installLocalBtn
    );

    const grid = el("div", { className: "loom-packs-grid" });

    // Merge catalog entries + any locally installed packs not in catalog
    const items = [];
    const seenIds = new Set();
    for (const cat of catalog) {
      if (!cat?.id || !cat?.manifest) {
        continue;
      }
      seenIds.add(cat.id);
      items.push({
        id: cat.id,
        baseUri: installedMap.get(cat.id)?.baseUri || cat.baseUri,
        manifest: cat.manifest,
        official: Boolean(cat.official),
        source: installedMap.get(cat.id)?.source || "builtin",
      });
    }
    for (const rec of installed) {
      if (seenIds.has(rec.id)) {
        continue;
      }
      seenIds.add(rec.id);
      items.push({
        id: rec.id,
        baseUri: rec.baseUri,
        manifest: null,
        official: false,
        source: rec.source || "local",
      });
    }

    if (!items.length) {
      grid.appendChild(
        el("div", { className: "loom-surface-panel loom-packs-empty" }, t("packs.empty"))
      );
    }

    for (const item of items) {
      const card = el("article", { className: "loom-pack-card loom-surface-panel" });
      const renderCardContent = manifest => {
        card.textContent = "";
        const isInstalled = installedMap.has(item.id);
        const isEnabled = enabledSet.has(item.id);
        const packName = _loomPacks.pickLocalizedText(manifest?.name, loc) || item.id;
        const tagline = _loomPacks.pickLocalizedText(manifest?.tagline, loc) || "";
        const desc = _loomPacks.pickLocalizedText(manifest?.description, loc) || "";
        const version = manifest?.version || "1.0.0";
        const author = manifest?.author?.name || "Edap Digital";
        const iconUri = _loomPacks.resolvePackAssetUri(
          item.baseUri,
          manifest?.assets?.icon || "assets/icon.png"
        );

        const badges = el("div", { className: "loom-pack-badges" });
        if (isEnabled) {
          badges.appendChild(
            el("span", { className: "loom-pack-badge is-active" }, t("packs.badgeActive"))
          );
        } else if (isInstalled) {
          badges.appendChild(
            el("span", { className: "loom-pack-badge is-installed" }, t("packs.badgeInstalled"))
          );
        }
        if (item.official) {
          badges.appendChild(
            el("span", { className: "loom-pack-badge is-official" }, t("packs.badgeOfficial"))
          );
        }

        const topRow = el(
          "div",
          { className: "loom-pack-card-head" },
          iconUri
            ? el("img", {
                className: "loom-pack-icon",
                src: iconUri,
                alt: packName,
              })
            : el("div", { className: "loom-pack-icon is-fallback" }, svgIcon("package", 24)),
          el(
            "div",
            { className: "loom-pack-meta" },
            el(
              "div",
              { className: "loom-pack-title-row" },
              el("h3", { className: "loom-pack-name" }, packName),
              badges
            ),
            tagline ? el("div", { className: "loom-pack-tagline" }, tagline) : null,
            el(
              "div",
              { className: "loom-pack-submeta" },
              el("span", {}, `v${version}`),
              el("span", {}, "·"),
              el("span", {}, t("packs.byAuthor", { author }))
            )
          )
        );

        const body = el("div", { className: "loom-pack-body" });
        if (desc) {
          body.appendChild(el("p", { className: "loom-pack-desc" }, desc));
        }

        const previews = Array.isArray(manifest?.assets?.previews)
          ? manifest.assets.previews
          : [];
        if (previews.length) {
          const previewRow = el("div", { className: "loom-pack-previews" });
          for (const rel of previews.slice(0, 4)) {
            const pUri = _loomPacks.resolvePackAssetUri(item.baseUri, rel);
            if (pUri) {
              previewRow.appendChild(
                el("img", {
                  className: "loom-pack-preview-img",
                  src: pUri,
                  alt: packName,
                  loading: "lazy",
                })
              );
            }
          }
          body.appendChild(previewRow);
        }

        const tags = Array.isArray(manifest?.tags) ? manifest.tags : [];
        if (tags.length) {
          const tagsRow = el("div", { className: "loom-pack-tags" });
          for (const tag of tags.slice(0, 8)) {
            tagsRow.appendChild(el("span", { className: "loom-pack-tag" }, `#${tag}`));
          }
          body.appendChild(tagsRow);
        }

        const perms = Array.isArray(manifest?.permissions) ? manifest.permissions : [];
        if (perms.length) {
          const permsBox = el(
            "div",
            { className: "loom-pack-perms" },
            el("span", { className: "loom-pack-perms-label" }, `${t("packs.permissions")}: `),
            el("span", { className: "loom-pack-perms-list" }, perms.join(" · "))
          );
          body.appendChild(permsBox);
        }

        const actions = el("div", { className: "loom-pack-actions" });
        if (!isInstalled) {
          const installBtn = el(
            "button",
            {
              type: "button",
              className: "loom-btn loom-btn-primary",
              onClick: async () => {
                try {
                  installBtn.disabled = true;
                  await _loomPacks.installBuiltinPack(item.id);
                  setStatus(t("packs.statusInstalled", { name: packName }));
                  await this._loadPackStudioState(true);
                } catch (err) {
                  setStatus(t("packs.statusError", { error: err?.message || String(err) }));
                  installBtn.disabled = false;
                }
              },
            },
            t("packs.install")
          );
          actions.appendChild(installBtn);
        } else {
          if (isEnabled) {
            const schemaEntry = (this._packSchemas || []).find(
              s => s.pack.id === item.id && s.schema?.tab?.id
            );
            if (schemaEntry) {
              actions.appendChild(
                el(
                  "button",
                  {
                    type: "button",
                    className: "loom-btn loom-btn-primary",
                    onClick: () => this._selectTab(schemaEntry.schema.tab.id),
                  },
                  t("packs.openStudio")
                )
              );
            }
            const disableBtn = el(
              "button",
              {
                type: "button",
                className: "loom-btn",
                onClick: async () => {
                  try {
                    disableBtn.disabled = true;
                    await _loomPacks.disablePack(item.id);
                    setStatus(t("packs.statusDisabled", { name: packName }));
                    await this._loadPackStudioState(true);
                  } catch (err) {
                    setStatus(t("packs.statusError", { error: err?.message || String(err) }));
                    disableBtn.disabled = false;
                  }
                },
              },
              t("packs.disable")
            );
            actions.appendChild(disableBtn);
          } else {
            const enableBtn = el(
              "button",
              {
                type: "button",
                className: "loom-btn loom-btn-primary",
                onClick: async () => {
                  try {
                    enableBtn.disabled = true;
                    await _loomPacks.enablePack(item.id);
                    setStatus(t("packs.statusEnabled", { name: packName }));
                    await this._loadPackStudioState(true);
                  } catch (err) {
                    setStatus(t("packs.statusError", { error: err?.message || String(err) }));
                    enableBtn.disabled = false;
                  }
                },
              },
              t("packs.enable")
            );
            actions.appendChild(enableBtn);
          }

          const uninstallBtn = el(
            "button",
            {
              type: "button",
              className: "loom-btn loom-btn-danger",
              onClick: async () => {
                try {
                  uninstallBtn.disabled = true;
                  await _loomPacks.uninstallPack(item.id);
                  setStatus(t("packs.statusUninstalled", { name: packName }));
                  await this._loadPackStudioState(true);
                } catch (err) {
                  setStatus(t("packs.statusError", { error: err?.message || String(err) }));
                  uninstallBtn.disabled = false;
                }
              },
            },
            t("packs.uninstall")
          );
          actions.appendChild(uninstallBtn);
        }

        card.append(topRow, body, actions);
      };

      if (item.manifest) {
        renderCardContent(item.manifest);
      } else {
        card.appendChild(el("div", { className: "loom-pack-loading" }, item.id));
        _loomPacks
          .getPackManifest(item.id, item.baseUri)
          .then(m => renderCardContent(m || { id: item.id }))
          .catch(() => {});
      }

      grid.appendChild(card);
    }

    return el("div", { className: "loom-tab-stack" }, header, statusBanner, grid);
  },

  /* ------------------------------------------------------------------------
   * DECLARATIVE PACK STUDIO TAB (from studio-schema.json)
   * ------------------------------------------------------------------------ */

  _buildSchemaPackTab(entry) {
    const { pack, schema } = entry;
    const packId = pack.id;
    const tx = key => this._tPack(packId, key);
    const children = [];

    if (schema.hero) {
      const hero = schema.hero;
      const logoUri = hero.logo
        ? _loomPacks.resolvePackAssetUri(pack.baseUri, hero.logo)
        : "";
      const actionsRow = el("div", { className: "loom-winter-banner-actions" });

      for (const preset of hero.presets || []) {
        const variantClass =
          preset.variant === "warm"
            ? " is-warm"
            : preset.variant === "aurora"
              ? " is-aurora"
              : preset.variant === "ghost"
                ? " is-ghost"
                : "";
        const btn = el(
          "button",
          {
            type: "button",
            className: `loom-winter-chip${variantClass}`,
            onClick: () => {
              if (preset.action === "loom.playStartupAnimation") {
                try {
                  Services.obs.notifyObservers(
                    null,
                    "loom-play-startup-animation",
                    packId
                  );
                } catch {}
                return;
              }
              if (preset.prefs && typeof preset.prefs === "object") {
                for (const [prefName, val] of Object.entries(preset.prefs)) {
                  if (typeof val === "boolean") {
                    setPref(prefName, "bool", val);
                  } else if (typeof val === "number") {
                    setPref(prefName, "int", val);
                  } else {
                    setPref(prefName, "string", String(val));
                  }
                }
                this._refreshAll();
              }
            },
          },
          preset.icon ? el("span", {}, `${preset.icon} `) : null,
          el("span", {}, tx(preset.labelKey || preset.id))
        );
        actionsRow.appendChild(btn);
      }

      const heroEl = el(
        "div",
        { className: "loom-winter-banner" },
        el(
          "div",
          { className: "loom-winter-banner-head" },
          logoUri
            ? el("img", {
                className: "loom-winter-banner-logo",
                src: logoUri,
                alt: tx(hero.titleKey || ""),
              })
            : null,
          el(
            "div",
            { className: "loom-winter-banner-copy" },
            el(
              "div",
              { className: "loom-winter-banner-title-row" },
              el("span", { className: "loom-winter-banner-title" }, tx(hero.titleKey)),
              hero.badgeKey
                ? el("span", { className: "loom-winter-badge" }, tx(hero.badgeKey))
                : null
            ),
            hero.descKey
              ? el("div", { className: "loom-winter-banner-desc" }, tx(hero.descKey))
              : null
          )
        ),
        actionsRow
      );
      children.push(heroEl);
    }

    for (const sec of schema.sections || []) {
      const panel = el("div", {
        className: "loom-surface-panel loom-winter-panel-card",
      });
      for (const ctrl of sec.controls || []) {
        if (ctrl.type === "toggle") {
          panel.appendChild(
            this._makeToggleRow({
              title: tx(ctrl.titleKey),
              desc: tx(ctrl.descKey),
              pref: ctrl.pref,
              defaultValue: Boolean(ctrl.defaultValue),
            })
          );
        } else if (ctrl.type === "segmented") {
          panel.appendChild(
            this._makeSegmentedRow({
              title: tx(ctrl.titleKey),
              desc: tx(ctrl.descKey),
              pref: ctrl.pref,
              type: ctrl.valueType || "string",
              defaultValue: ctrl.defaultValue,
              options: (ctrl.options || []).map(opt => ({
                value: opt.value,
                label: tx(opt.labelKey),
              })),
            })
          );
        }
      }
      const secTitle = sec.icon
        ? `${sec.icon} ${tx(sec.titleKey)}`
        : tx(sec.titleKey);
      children.push(
        el(
          "section",
          { className: "loom-group" },
          el("h2", { className: "loom-group-title" }, secTitle),
          panel
        )
      );
    }

    return el("div", { className: "loom-tab-stack loom-panel-stack" }, ...children);
  },

  /* ------------------------------------------------------------------------
   * TAB 8: About Loom & Advanced Tools
   * ------------------------------------------------------------------------ */

  _buildAboutTab() {
    const appVer = AppConstants.MOZ_APP_VERSION || "1.0";
    const engineVer = Services.appinfo?.platformVersion || appVer;
    const platformLabel =
      AppConstants.platform === "macosx"
        ? "macOS"
        : AppConstants.platform === "win"
          ? "Windows"
          : "Linux";

    const heroCard = el(
      "div",
      { className: "loom-about-card loom-about-hero" },
      el(
        "div",
        { className: "loom-about-head" },
        el("img", {
          className: "loom-about-logo",
          src: "chrome://branding/content/about-logo.svg",
          alt: "",
          width: "44",
          height: "44",
        }),
        el(
          "div",
          { className: "loom-about-titles" },
          el(
            "div",
            { className: "loom-about-name" },
            el("span", {}, "Loom Browser"),
            el("span", { className: "loom-beta-badge" }, "BETA")
          ),
          el("div", { className: "loom-about-sub" }, t("about.subtitle"))
        )
      ),
      el(
        "div",
        { className: "loom-about-meta" },
        el(
          "div",
          { className: "loom-about-meta-item" },
          el("span", { className: "loom-about-meta-k" }, t("about.versionLabel")),
          el("span", { className: "loom-about-meta-v" }, appVer)
        ),
        el(
          "div",
          { className: "loom-about-meta-item" },
          el("span", { className: "loom-about-meta-k" }, t("about.engineLabel")),
          el("span", { className: "loom-about-meta-v" }, `Mozilla Gecko ${engineVer}`)
        ),
        el(
          "div",
          { className: "loom-about-meta-item" },
          el("span", { className: "loom-about-meta-k" }, t("about.platformLabel")),
          el("span", { className: "loom-about-meta-v" }, platformLabel)
        )
      )
    );

    const topChrome = window.browsingContext?.topChromeWindow;
    const updApi = topChrome?.LoomBrowser?.updater;
    const updStatusText = el("div", { className: "loom-row-desc" }, "");
    const updActionBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn-secondary",
      },
      t("update.checkBtn")
    );
    const updInstallLatestBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn loom-btn-primary",
        onClick: () => {
          if (!updApi) {
            return;
          }
          updInstallLatestBtn.disabled = true;
          updApi.installLatestForPlatform?.().finally(() => {
            updInstallLatestBtn.disabled = false;
            refreshUpdaterRow();
          });
          refreshUpdaterRow();
        },
      },
      t("update.installLatestPlatform", { platform: platformLabel })
    );
    const refreshUpdaterRow = () => {
      const st = updApi?.getState?.() || {
        currentVersion: "1.0.1",
        status: "idle",
        progress: 0,
        latest: null,
      };
      if (st.status === "checking") {
        updStatusText.textContent = t("update.checking");
        updActionBtn.textContent = t("update.checkBtn");
        updActionBtn.disabled = true;
      } else if (st.status === "available" && st.latest) {
        updStatusText.textContent = t("update.available", {
          ver: st.latest.version,
        });
        updActionBtn.textContent = t("update.installNow");
        updActionBtn.disabled = false;
      } else if (st.status === "downloading") {
        updStatusText.textContent = t("update.downloading", {
          pct: st.progress || 0,
        });
        updActionBtn.textContent = t("update.downloading", {
          pct: st.progress || 0,
        });
        updActionBtn.disabled = true;
      } else if (st.status === "verifying") {
        updStatusText.textContent = t("update.verifying");
        updActionBtn.disabled = true;
      } else if (st.status === "ready" && st.latest) {
        updStatusText.textContent = t("update.ready", {
          ver: st.latest.version,
        });
        updActionBtn.textContent = t("update.restartNow");
        updActionBtn.disabled = false;
      } else if (st.status === "error") {
        updStatusText.textContent = t("update.error");
        updActionBtn.textContent = t("update.checkBtn");
        updActionBtn.disabled = false;
      } else {
        updStatusText.textContent = t("update.upToDate", {
          ver: st.currentVersion || "1.0.1",
        });
        updActionBtn.textContent = t("update.checkBtn");
        updActionBtn.disabled = false;
      }
    };
    updActionBtn.addEventListener("click", () => {
      const st = updApi?.getState?.();
      if (!updApi) {
        return;
      }
      if (st?.status === "ready") {
        updApi.applyStagedUpdateAndRestart?.();
      } else if (st?.status === "available") {
        updApi.downloadAndStageUpdate?.().finally(refreshUpdaterRow);
      } else {
        updApi.checkForUpdates?.({ manual: true }).finally(refreshUpdaterRow);
      }
      refreshUpdaterRow();
    });
    refreshUpdaterRow();
    const updObs = { observe: () => refreshUpdaterRow() };
    Services.obs.addObserver(updObs, "loom-updater-changed");
    window.addEventListener(
      "unload",
      () => {
        try {
          Services.obs.removeObserver(updObs, "loom-updater-changed");
        } catch {}
      },
      { once: true }
    );

    const updateSection = el(
      "section",
      { className: "loom-group" },
      el("h2", { className: "loom-group-title" }, t("update.groupTitle")),
      el(
        "div",
        { className: "loom-surface-panel" },
        this._makeToggleRow({
          title: t("update.autoTitle"),
          desc: t("update.autoDesc"),
          pref: "loom.updates.autoInstall",
          defaultValue: false,
        }),
        el(
          "div",
          { className: "loom-row" },
          el(
            "div",
            { className: "loom-row-copy" },
            el("div", { className: "loom-row-title" }, t("update.groupTitle")),
            updStatusText
          ),
          el(
            "div",
            { style: { display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" } },
            updActionBtn,
            updInstallLatestBtn
          )
        )
      )
    );

    const optSummaryRow = el(
      "div",
      { className: "loom-row" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("about.engineGroup")),
        el("div", { className: "loom-row-desc" }, t("about.memOptSummary"))
      ),
      el(
        "button",
        {
          type: "button",
          className: "loom-btn-secondary",
          onClick: () => {
            window.browsingContext?.topChromeWindow?.openWebLinkIn?.(
              "https://github.com/Edap-Digital/Loom-Browser",
              "tab"
            );
          },
        },
        t("about.repoBtn")
      )
    );

    const advancedRow = el(
      "div",
      { className: "loom-row loom-row-wrap" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("about.advancedGroup")),
        el("div", { className: "loom-row-desc" }, t("about.advancedDesc"))
      ),
      el(
        "div",
        { className: "loom-btn-group" },
        el(
          "button",
          {
            type: "button",
            className: "loom-btn-secondary",
            onClick: () => {
              window.gSubDialog?.open?.(
                "chrome://pippki/content/certManager.xhtml"
              );
            },
          },
          t("about.openCertsBtn")
        ),
        el(
          "button",
          {
            type: "button",
            className: "loom-btn-secondary",
            onClick: () => {
              window.browsingContext?.topChromeWindow?.openTrustedLinkIn?.(
                "about:config",
                "tab"
              );
            },
          },
          t("about.openConfigBtn")
        )
      )
    );

    const legalRow = el(
      "div",
      { className: "loom-row loom-row-wrap" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("about.legalGroup")),
        el("div", { className: "loom-row-desc" }, t("about.legalDesc"))
      ),
      el(
        "div",
        { className: "loom-btn-group" },
        el(
          "button",
          {
            type: "button",
            id: "loom-about-privacy-btn",
            className: "loom-btn-primary",
            onClick: () => {
              this._selectTab("privacy");
              window.requestAnimationFrame(() => {
                document
                  .getElementById("loom-legal-section")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              });
            },
          },
          t("about.privacyRulesBtn")
        ),
        el(
          "button",
          {
            type: "button",
            className: "loom-btn-secondary",
            onClick: () => {
              window.browsingContext?.topChromeWindow?.openTrustedLinkIn?.(
                "https://loom.edapdigital.com.tr",
                "tab"
              );
            },
          },
          t("about.openWebPrivacyBtn")
        ),
        el(
          "button",
          {
            type: "button",
            className: "loom-btn-secondary",
            onClick: () => {
              window.browsingContext?.topChromeWindow?.openTrustedLinkIn?.(
                "about:license",
                "tab"
              );
            },
          },
          t("about.openLicensesBtn")
        )
      )
    );

    return el(
      "div",
      { className: "loom-tab-stack" },
      el(
        "section",
        { className: "loom-group" },
        heroCard
      ),
      updateSection,
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("about.engineGroup")),
        el("div", { className: "loom-surface-panel" }, optSummaryRow, advancedRow)
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("about.legalGroup")),
        el("div", { className: "loom-surface-panel" }, legalRow)
      )
    );
  },

  _makeInvertedToggleRow({ title, desc, pref, defaultValue }) {
    const toggleBtn = el(
      "button",
      {
        type: "button",
        role: "switch",
        className: "loom-switch",
        "aria-label": title,
        onClick: () => {
          const cur = getPref(pref, "bool", defaultValue);
          setPref(pref, "bool", !cur);
        },
      },
      el("span", { className: "loom-switch-thumb" })
    );

    this._syncCallbacks.push(() => {
      const checked = !getPref(pref, "bool", defaultValue);
      toggleBtn.classList.toggle("is-on", checked);
      toggleBtn.setAttribute("aria-checked", String(checked));
    });

    return el(
      "div",
      { className: "loom-row" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, title),
        el("div", { className: "loom-row-desc" }, desc)
      ),
      toggleBtn
    );
  },

  _buildFooter() {
    return el(
      "footer",
      { className: "loom-studio-footer" },
      el("span", { className: "loom-studio-footer-brand" }, "Loom Browser"),
      el("span", {}, "·"),
      el("span", {}, "by Edap Digital")
    );
  },

  _makeShortcutRow(keys, label) {
    return el(
      "div",
      { className: "loom-shortcut-item" },
      el("span", { className: "loom-shortcut-label" }, label),
      el("kbd", { className: "loom-kbd" }, keys)
    );
  },

  _makeToggleRow({ title, desc, pref, defaultValue }) {
    const toggleBtn = el(
      "button",
      {
        type: "button",
        role: "switch",
        className: "loom-switch",
        "aria-label": title,
        onClick: () => {
          const cur = getPref(pref, "bool", defaultValue);
          setPref(pref, "bool", !cur);
        },
      },
      el("span", { className: "loom-switch-thumb" })
    );

    this._syncCallbacks.push(() => {
      const checked = getPref(pref, "bool", defaultValue);
      toggleBtn.classList.toggle("is-on", checked);
      toggleBtn.setAttribute("aria-checked", String(checked));
    });

    return el(
      "div",
      { className: "loom-row" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, title),
        el("div", { className: "loom-row-desc" }, desc)
      ),
      toggleBtn
    );
  },

  _makeSegmentedRow({ title, desc, pref, type, defaultValue, options, onSelect }) {
    const pillGroup = el("div", { className: "loom-segmented" });
    const btns = [];

    for (const opt of options) {
      const b = el(
        "button",
        {
          type: "button",
          className: "loom-seg-btn",
          onClick: () => {
            setPref(pref, type, opt.value);
            onSelect?.(opt.value);
          },
        },
        opt.label
      );
      btns.push({ btn: b, value: opt.value });
      pillGroup.appendChild(b);
    }

    this._syncCallbacks.push(() => {
      const cur = getPref(pref, type, defaultValue);
      for (const { btn, value } of btns) {
        const active = value === cur;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      }
    });

    return el(
      "div",
      { className: "loom-row loom-row-wrap" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, title),
        el("div", { className: "loom-row-desc" }, desc)
      ),
      pillGroup
    );
  },

  _refreshLiveMemory() {
    safeStudio("refreshLiveMemory", async () => {
      if (!this._statEls) {
        return;
      }
      const mem = await sampleLiveMemory();
      if (!mem || !this._statEls?.ramVal?.isConnected) {
        return;
      }
      this._statEls.ramVal.textContent = `${mem.totalMb} MB`;
      if (this._statEls.procSub) {
        this._statEls.procSub.textContent = t("metrics.processes", {
          count: mem.processCount,
        });
      }
    });
  },

  _refreshStats() {
    safeStudio("refreshStats", () => {
      if (!this._statEls) {
        return;
      }
      this._refreshLiveMemory();
      const stats = collectBrowserStats();
      const key = `${stats.activeTabs}:${stats.sleepingTabs}:${stats.estimatedSavedMb}:${getActiveLocale()}`;
      if (key === this._lastStatsKey) {
        return;
      }
      this._lastStatsKey = key;
      this._statEls.activeVal.textContent = String(stats.activeTabs);
      this._statEls.sleepingVal.textContent = String(stats.sleepingTabs);
      if (this._statEls.savedVal) {
        this._statEls.savedVal.textContent =
          stats.estimatedSavedMb > 0
            ? `~${stats.estimatedSavedMb} MB`
            : t("metrics.ready");
      }
    });
  },

  _refreshAll(changedPref = "") {
    if (this._batching) {
      return;
    }
    for (const fn of this._syncCallbacks) {
      try {
        fn(changedPref);
      } catch (e) {
        console.error(e);
      }
    }
    if (
      !changedPref ||
      changedPref.startsWith("loom.tabs.") ||
      changedPref.startsWith("loom.spaces.")
    ) {
      this._refreshStats();
    }
  },
};
