/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

const {
  LOOM_LOCALES,
  getActiveLocale,
  isLocaleInstalled,
  setBrowserLocale,
  t,
  localizeSpaceName,
  getDefaultSpacesForLocale,
} = ChromeUtils.importESModule("chrome://browser/content/loom-i18n.mjs");

const XHTML_NS = "http://www.w3.org/1999/xhtml";
const SVG_NS = "http://www.w3.org/2000/svg";

const STUDIO_TABS = [
  { id: "appearance", labelKey: "studio.tab.appearance", icon: "swatch" },
  { id: "spaces", labelKey: "studio.tab.spaces", icon: "grid" },
  { id: "sidebar", labelKey: "studio.tab.sidebar", icon: "sidebar" },
  { id: "newtab", labelKey: "studio.tab.newtab", icon: "clock" },
  { id: "system", labelKey: "studio.tab.system", icon: "sliders" },
];

const MOODS = [
  {
    id: "obsidian",
    name: "Obsidian",
    descKey: "mood.obsidian.desc",
    bg: "#0e0f12",
    surface: "#17191e",
    dot: "#d4d7df",
  },
  {
    id: "slate",
    name: "Slate",
    descKey: "mood.slate.desc",
    bg: "#0e1217",
    surface: "#161c24",
    dot: "#9eb4ce",
  },
  {
    id: "noir",
    name: "Warm Noir",
    descKey: "mood.noir.desc",
    bg: "#121010",
    surface: "#1c1919",
    dot: "#cbbba8",
  },
  {
    id: "pine",
    name: "Pine",
    descKey: "mood.pine.desc",
    bg: "#0d1210",
    surface: "#151d1a",
    dot: "#97bda9",
  },
  {
    id: "graphite",
    name: "Graphite",
    descKey: "mood.graphite.desc",
    bg: "#0a0a0b",
    surface: "#141416",
    dot: "#9ea2aa",
  },
];

const ACCENTS = [
  { id: "mono", labelKey: "accent.mono", color: "#e5e7ec" },
  { id: "slate", labelKey: "accent.slate", color: "#a6bdd8" },
  { id: "pine", labelKey: "accent.pine", color: "#95c5aa" },
  { id: "sand", labelKey: "accent.sand", color: "#d3bfa7" },
  { id: "indigo", labelKey: "accent.indigo", color: "#adb5e2" },
  { id: "amber", labelKey: "accent.amber", color: "#d9b485" },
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

const SPACE_ICONS = {
  grid: '<rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/>',
  briefcase:
    '<rect x="2" y="5" width="12" height="8.5" rx="1.5"/><path d="M5.5 5V3.5A1.5 1.5 0 0 1 7 2h2a1.5 1.5 0 0 1 1.5 1.5V5"/><path d="M2 8.5h12"/>',
  code: '<path d="M5.5 4.5 2 8l3.5 3.5"/><path d="M10.5 4.5 14 8l-3.5 3.5"/><path d="M9 3 7 13"/>',
  book: '<path d="M2.5 3.5h4.2A2.3 2.3 0 0 1 9 5.8V13a1.8 1.8 0 0 0-1.8-1.5H2.5z"/><path d="M13.5 3.5H9.3A2.3 2.3 0 0 0 7 5.8V13a1.8 1.8 0 0 1 1.8-1.5h4.7z"/>',
  compass:
    '<circle cx="8" cy="8" r="5.5"/><path d="m10.4 5.6-1.4 3.4-3.4 1.4 1.4-3.4z"/>',
  globe:
    '<circle cx="8" cy="8" r="5.5"/><path d="M2.5 8h11M8 2.5c1.7 1.6 2.5 3.4 2.5 5.5S9.7 11.9 8 13.5C6.3 11.9 5.5 10.1 5.5 8S6.3 4.1 8 2.5z"/>',
  layers:
    '<path d="M8 2.5 13.5 5.5 8 8.5 2.5 5.5z"/><path d="M2.5 8.5 8 11.5l5.5-3"/><path d="M2.5 11.2 8 14.2l5.5-3"/>',
  terminal:
    '<rect x="2" y="2.5" width="12" height="11" rx="1.8"/><path d="M4.8 6.5 7 8.5l-2.2 2"/><path d="M8.5 10.5h2.8"/>',
  pen: '<path d="M11.3 2.7a1.7 1.7 0 0 1 2.4 2.4L6.2 12.6 2.8 13.5l.9-3.4z"/>',
  music:
    '<path d="M6.5 11.8V4.2l7-1.4v7.6"/><circle cx="4.8" cy="11.8" r="1.7"/><circle cx="11.8" cy="10.4" r="1.7"/>',
  film: '<rect x="2" y="3" width="12" height="10" rx="1.6"/><path d="M5 3v10M11 3v10M2 6.5h3M11 6.5h3M2 9.5h3M11 9.5h3"/>',
  cart: '<path d="M2.2 3h1.8l1.4 6.8h6.8l1.3-4.8H4.6"/><circle cx="6.2" cy="12.5" r="1"/><circle cx="11.4" cy="12.5" r="1"/>',
  star: '<path d="m8 2.4 1.7 3.5 3.8.6-2.8 2.7.7 3.8L8 11.2 4.6 13l.7-3.8-2.8-2.7 3.8-.6z"/>',
  folder:
    '<path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h2.8l1.4 1.6h4.8A1.5 1.5 0 0 1 14 6.1v5.9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 12z"/>',
  mail: '<rect x="2" y="3.5" width="12" height="9" rx="1.5"/><path d="m2.5 4.5 5.5 4 5.5-4"/>',
  home: '<path d="M2.5 7.5 8 2.8l5.5 4.7"/><path d="M4 6.5v6.5h8V6.5"/>',
};

const UI_ICONS = {
  ...SPACE_ICONS,
  swatch: '<circle cx="8" cy="8" r="5.3"/><path d="M8 2.7v10.6"/>',
  sidebar:
    '<rect x="2" y="2.5" width="12" height="11" rx="1.8"/><path d="M6 2.5v11"/>',
  clock: '<circle cx="8" cy="8" r="5.5"/><path d="M8 4.8V8l2.2 1.4"/>',
  sliders:
    '<path d="M3 4.5h10M3 8h10M3 11.5h10"/><circle cx="6" cy="4.5" r="1.2" fill="currentColor"/><circle cx="10.2" cy="8" r="1.2" fill="currentColor"/><circle cx="7" cy="11.5" r="1.2" fill="currentColor"/>',
};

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

const SLEEP_MINUTES = [5, 10, 15, 30, 60];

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
  svg.innerHTML = UI_ICONS[name] || UI_ICONS.grid;
  return svg;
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
  if (type === "bool") {
    Services.prefs.setBoolPref(name, Boolean(value));
  } else if (type === "int") {
    Services.prefs.setIntPref(name, Number(value));
  } else {
    Services.prefs.setStringPref(name, String(value));
  }
}

function readSpaces() {
  try {
    const parsed = JSON.parse(getPref("loom.spaces.list", "string", "[]"));
    if (Array.isArray(parsed) && parsed.length) {
      return parsed.map(item => ({
        id: String(item.id || `space_${Date.now()}`),
        name: String(item.name || t("cmd.badgeSpace")),
        icon: SPACE_ICONS[item.icon] ? item.icon : "grid",
        color:
          typeof item.color === "string" &&
          /^#[0-9a-fA-F]{3,8}$/.test(item.color)
            ? item.color
            : "#d4d7df",
        homeUrl: typeof item.homeUrl === "string" ? item.homeUrl : "",
      }));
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
      return parsed.filter(
        item => item && typeof item.title === "string" && typeof item.url === "string"
      );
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

async function sleepAllBackgroundTabs() {
  let count = 0;
  for (const win of Services.wm.getEnumerator("navigator:browser")) {
    if (win.closed || !win.gBrowser) {
      continue;
    }
    const gBrowser = win.gBrowser;
    for (const tab of [...gBrowser.tabs]) {
      if (
        !tab ||
        tab.selected ||
        tab.pinned ||
        tab.closing ||
        !tab.linkedPanel ||
        tab.hasAttribute("pending") ||
        tab.hasAttribute("discarded") ||
        tab.soundPlaying ||
        tab.hasAttribute("soundplaying") ||
        tab.hasAttribute("pictureinpicture") ||
        tab.hasAttribute("sharing") ||
        tab.hasAttribute("busy") ||
        tab.undiscardable
      ) {
        continue;
      }

      await gBrowser.prepareDiscardBrowser(tab);
      if (
        tab.isConnected &&
        !tab.selected &&
        !tab.pinned &&
        !tab.closing &&
        tab.linkedPanel &&
        !tab.soundPlaying
      ) {
        if (
          gBrowser.discardBrowser(tab, {
            forceDiscard: false,
            renderDiscarded: true,
            skipOnClose: false,
          })
        ) {
          count++;
        }
      }
    }
  }
  return count;
}

function applyShieldLevel(level) {
  const strict = level === "strict";
  Services.prefs.setStringPref(
    "browser.contentblocking.category",
    strict ? "strict" : "standard"
  );
  Services.prefs.setBoolPref("privacy.trackingprotection.enabled", strict);
  Services.prefs.setBoolPref(
    "privacy.trackingprotection.cryptomining.enabled",
    true
  );
  Services.prefs.setBoolPref(
    "privacy.trackingprotection.fingerprinting.enabled",
    true
  );
  Services.prefs.setBoolPref("privacy.query_stripping.enabled", true);
  Services.prefs.setBoolPref("privacy.query_stripping.enabled.pbmode", true);
}

function syncDocumentThemeAttrs() {
  try {
    const mood = getPref("loom.ui.mood", "string", "obsidian");
    const accent = getPref("loom.ui.accent", "string", "mono");
    document.documentElement.setAttribute("data-loom-mood", mood);
    document.documentElement.setAttribute("data-loom-accent", accent);
  } catch {}
}

function initLoomSettingsShell() {
  if (document.documentElement.hasAttribute("data-loom-shell-ready")) {
    return;
  }
  document.documentElement.setAttribute("data-loom-shell-ready", "true");
  syncDocumentThemeAttrs();

  // 1. Enhance sticky #search-container with Ctrl+F hint and global TR/EN pill
  const searchContainer = document.getElementById("search-container");
  const searchInput = document.getElementById("searchInput");
  let topbarLangBtns = [];

  if (searchContainer && searchInput && !document.getElementById("loom-topbar-row")) {
    const kbdHint = el("kbd", { className: "loom-search-kbd", "aria-hidden": "true" }, "Ctrl+F");
    const searchWrap = el("div", { className: "loom-topbar-search-wrap" });

    const syncSearchHasVal = () => {
      searchWrap.classList.toggle("has-value", Boolean(searchInput.value?.trim()));
    };
    searchInput.addEventListener("input", syncSearchHasVal);

    const langPill = el("div", {
      className: "loom-topbar-lang",
      role: "group",
      "aria-label": t("lang.rowTitle"),
    });

    topbarLangBtns = LOOM_LOCALES.map(loc => {
      const installed = isLocaleInstalled(loc.code);
      const b = el(
        "button",
        {
          type: "button",
          disabled: installed ? null : "",
          title: installed ? loc.nativeName : t("lang.missingPack"),
          onClick: () => {
            if (installed && loc.code !== getActiveLocale()) {
              setBrowserLocale(loc.code);
            }
          },
        },
        loc.shortLabel
      );
      langPill.appendChild(b);
      return { btn: b, code: loc.code };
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

  const syncTopbarLang = () => {
    const cur = getActiveLocale();
    for (const { btn, code } of topbarLangBtns) {
      const active = code === cur;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    }
  };
  syncTopbarLang();

  // 2. Scroll hairline state on .main-content
  const mainContent = document.querySelector(".main-content");
  if (mainContent) {
    const onScroll = () => {
      mainContent.classList.toggle("is-scrolled", mainContent.scrollTop > 8);
    };
    mainContent.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // 3. Subtle Edap Digital signature with Aperture Loom emblem at bottom of left rail
  const categoriesNav = document.getElementById("categories");
  if (categoriesNav && !document.getElementById("loom-rail-signature")) {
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
        el("span", { className: "loom-rail-signature-brand" }, "Loom")
      ),
      el("span", { className: "loom-rail-signature-tag" }, "Edap Digital")
    );
    categoriesNav.appendChild(sig);
  }

  // Keep mood, accent & topbar language synced even on native panes
  const shellPrefObs = {
    observe() {
      syncDocumentThemeAttrs();
    },
  };
  const shellLocaleObs = {
    observe() {
      syncTopbarLang();
    },
  };
  Services.prefs.addObserver("loom.ui.mood", shellPrefObs);
  Services.prefs.addObserver("loom.ui.accent", shellPrefObs);
  Services.obs.addObserver(shellLocaleObs, "intl:app-locales-changed");

  window.addEventListener(
    "unload",
    () => {
      try {
        Services.prefs.removeObserver("loom.ui.mood", shellPrefObs);
        Services.prefs.removeObserver("loom.ui.accent", shellPrefObs);
        Services.obs.removeObserver(shellLocaleObs, "intl:app-locales-changed");
      } catch {}
    },
    { once: true }
  );
}

// Apply Loom surface mood/accent immediately, before first paint
syncDocumentThemeAttrs();
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initLoomSettingsShell, { once: true });
} else {
  initLoomSettingsShell();
}

export const gLoomPane = {
  _initialized: false,
  _container: null,
  _syncCallbacks: [],
  _statsTimer: null,
  _statEls: null,
  _activeTab: "appearance",
  _tabButtons: new Map(),
  _tabPanels: new Map(),
  _editingSpaceId: null,
  _spacesEditorWrap: null,
  _linksEditorWrap: null,

  init() {
    if (this._initialized) {
      this._consumePendingTab();
      this._refreshAll();
      return;
    }
    this._initialized = true;

    const mainPrefPane = document.getElementById("mainPrefPane");
    if (!mainPrefPane) {
      return;
    }

    const section = el("section", {
      id: "loomStudioPane",
      className: "loom-studio-pane",
      "data-category": "paneLoom",
    });

    mainPrefPane.prepend(section);
    this._container = section;

    this._consumePendingTab();
    this._renderSection();

    const prefObserver = {
      observe: (_subject, _topic, data) => {
        if (data === "loom.studio.pendingTab") {
          this._consumePendingTab();
          return;
        }
        this._refreshAll(data);
      },
    };
    const tabTopicObserver = {
      observe: (_subject, _topic, data) => {
        if (data && this._tabPanels.has(data)) {
          this._selectTab(data);
        }
      },
    };
    const localeObserver = {
      observe: () => {
        this._renderSection();
      },
    };

    Services.prefs.addObserver("loom.", prefObserver);
    Services.prefs.addObserver("sidebar.visibility", prefObserver);
    Services.prefs.addObserver("sidebar.position_start", prefObserver);
    Services.prefs.addObserver("sidebar.main.tools", prefObserver);
    Services.prefs.addObserver("browser.contentblocking.category", prefObserver);
    Services.obs.addObserver(tabTopicObserver, "loom-studio-select-tab");
    Services.obs.addObserver(localeObserver, "intl:app-locales-changed");

    this._statsTimer = window.setInterval(() => {
      if (this._container && !this._container.hidden) {
        this._refreshStats();
      }
    }, 3000);

    document.addEventListener("paneshown", e => {
      if (e.detail?.category === "paneLoom") {
        this._consumePendingTab();
        this._refreshAll();
      }
    });

    window.addEventListener(
      "unload",
      () => {
        Services.prefs.removeObserver("loom.", prefObserver);
        Services.prefs.removeObserver("sidebar.visibility", prefObserver);
        Services.prefs.removeObserver("sidebar.position_start", prefObserver);
        Services.prefs.removeObserver("sidebar.main.tools", prefObserver);
        Services.prefs.removeObserver(
          "browser.contentblocking.category",
          prefObserver
        );
        try {
          Services.obs.removeObserver(
            tabTopicObserver,
            "loom-studio-select-tab"
          );
          Services.obs.removeObserver(localeObserver, "intl:app-locales-changed");
        } catch {}
        if (this._statsTimer) {
          window.clearInterval(this._statsTimer);
          this._statsTimer = null;
        }
      },
      { once: true }
    );
  },

  _renderSection() {
    if (!this._container) {
      return;
    }
    this._syncCallbacks = [];
    this._tabButtons = new Map();
    this._tabPanels = new Map();
    this._container.textContent = "";

    const tabNav = this._buildTabBar();

    const panels = {
      appearance: this._buildAppearanceTab(),
      spaces: this._buildSpacesTab(),
      sidebar: this._buildSidebarTab(),
      newtab: this._buildNewTabTab(),
      system: this._buildSystemTab(),
    };

    for (const [id, panel] of Object.entries(panels)) {
      panel.classList.add("loom-tab-panel");
      this._tabPanels.set(id, panel);
    }

    this._container.append(
      this._buildHeader(),
      this._buildMetricsStrip(),
      tabNav,
      panels.appearance,
      panels.spaces,
      panels.sidebar,
      panels.newtab,
      panels.system,
      this._buildFooter()
    );

    this._selectTab(this._activeTab);
    this._refreshAll();
  },

  _consumePendingTab() {
    try {
      const pending = Services.prefs.getStringPref(
        "loom.studio.pendingTab",
        ""
      );
      if (pending && this._tabPanels.has(pending)) {
        this._activeTab = pending;
        this._selectTab(pending);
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
    }
    for (const [id, panel] of this._tabPanels.entries()) {
      panel.hidden = id !== tabId;
    }
  },

  _buildTabBar() {
    const bar = el("nav", {
      className: "loom-studio-tabs",
      role: "tablist",
      "aria-label": t("studio.title"),
    });

    for (const tab of STUDIO_TABS) {
      const btn = el(
        "button",
        {
          type: "button",
          role: "tab",
          className: "loom-studio-tab",
          onClick: () => this._selectTab(tab.id),
        },
        svgIcon(tab.icon, 13),
        el("span", {}, t(tab.labelKey))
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
            "loom.ui.density",
            "loom.ui.ambientTint.enabled",
            "loom.ui.ambientTint.intensity",
            "loom.ui.floatingCanvas",
            "loom.ui.canvasGap",
            "loom.ui.canvasRadius",
            "loom.ui.sidebarWidth",
            "loom.ui.dimDiscardedTabs",
            "loom.ui.showRamPill",
            "loom.sidebar.toolsPosition",
            "loom.sidebar.statusPosition",
            "loom.sidebar.showSettingsBtn",
            "loom.sidebar.showCommandBtn",
            "loom.sidebar.showDevKitBtn",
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
          ];
          for (const p of prefs) {
            Services.prefs.clearUserPref(p);
          }
          Services.prefs.setStringPref("sidebar.visibility", "expand-on-hover");
          Services.prefs.setBoolPref("sidebar.position_start", true);
          Services.prefs.setStringPref(
            "sidebar.main.tools",
            "history,bookmarks,syncedtabs"
          );
          this._editingSpaceId = null;
          this._refreshAll();
          resetBtn.textContent = t("studio.resetDone");
          resetBtn.disabled = true;
          window.setTimeout(() => {
            resetBtn.textContent = t("studio.resetAll");
            resetBtn.disabled = false;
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
        el("h1", { className: "loom-studio-h1" }, t("studio.title")),
        el("p", { className: "loom-studio-subtitle" }, t("studio.subtitle"))
      ),
      resetBtn
    );
  },

  _buildMetricsStrip() {
    const activeVal = el("span", { className: "loom-metric-val" }, "0");
    const sleepingVal = el("span", { className: "loom-metric-val" }, "0");
    const ramVal = el("span", { className: "loom-metric-val" }, t("metrics.ready"));

    this._statEls = { activeVal, sleepingVal, ramVal };

    const sleepBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn-primary",
        onClick: async () => {
          sleepBtn.disabled = true;
          const slept = await sleepAllBackgroundTabs();
          sleepBtn.textContent =
            slept > 0
              ? t("metrics.sleptCount", { count: slept })
              : t("metrics.noneToSleep");
          this._refreshStats();
          window.setTimeout(() => {
            sleepBtn.textContent = t("metrics.sleepBtn");
            sleepBtn.disabled = false;
          }, 1800);
        },
      },
      t("metrics.sleepBtn")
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
          ramVal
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
          title: installed ? loc.nativeName : t("lang.missingPack"),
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
          hasMissing ? t("lang.missingPack") : t("lang.rowDesc")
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
      const moodId = getPref("loom.ui.mood", "string", "obsidian");
      const accentId = getPref("loom.ui.accent", "string", "mono");
      const floating = getPref("loom.ui.floatingCanvas", "bool", true);
      const gap = floating ? getPref("loom.ui.canvasGap", "int", 8) : 0;
      const radius = floating ? getPref("loom.ui.canvasRadius", "int", 12) : 0;
      const ambient = getPref("loom.ui.ambientTint.enabled", "bool", true);
      const posStart = getPref("sidebar.position_start", "bool", true);
      const toolsPos = getPref("loom.sidebar.toolsPosition", "string", "top");

      const spaces = readSpaces();
      const activeId = getPref("loom.spaces.active", "string", spaces[0]?.id || "general");
      const activeSpace = spaces.find(s => s.id === activeId) || spaces[0];
      if (activeSpace) {
        pvSpaceDot.style.backgroundColor = activeSpace.color;
        pvSpaceName.textContent = localizeSpaceName(activeSpace);
      }

      pvBody.style.setProperty("--pv-gap", `${Math.max(0, Math.round(gap * 0.75))}px`);
      pvBody.style.setProperty("--pv-radius", `${Math.max(0, Math.round(radius * 0.65))}px`);
      pvBody.setAttribute("data-side", posStart ? "left" : "right");
      pvBody.setAttribute("data-ambient", String(ambient));
      pvSidebar.setAttribute("data-tools", toolsPos === "bottom" ? "bottom" : "top");

      const moodObj = MOODS.find(m => m.id === moodId) || MOODS[0];
      const accentObj = ACCENTS.find(a => a.id === accentId) || ACCENTS[0];
      const floatTxt = floating
        ? `${t("preview.floatingOn")} ${gap}px · R${radius}`
        : t("preview.floatingOff");
      const ambTxt = ambient ? t("preview.ambientOn") : t("preview.ambientOff");
      specsEl.textContent = `${moodObj.name} · ${t(accentObj.labelKey)} · ${floatTxt} · ${ambTxt}`;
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

    for (const mood of MOODS) {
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

      const btn = el(
        "button",
        {
          type: "button",
          className: "loom-mood-card",
          "data-mood": mood.id,
          onClick: () => setPref("loom.ui.mood", "string", mood.id),
        },
        preview,
        el("span", { className: "loom-mood-name" }, mood.name),
        el("span", { className: "loom-mood-desc" }, t(mood.descKey))
      );
      moodButtons.push(btn);
      swatchGrid.appendChild(btn);
    }

    const accentRow = el("div", { className: "loom-accent-strip" });
    const accentButtons = [];
    for (const acc of ACCENTS) {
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
        el("span", {}, t(acc.labelKey))
      );
      accentButtons.push(btn);
      accentRow.appendChild(btn);
    }

    this._syncCallbacks.push(() => {
      const currentMood = getPref("loom.ui.mood", "string", "obsidian");
      const currentAccent = getPref("loom.ui.accent", "string", "mono");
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
          })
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
          const id = `space_${Date.now().toString(36)}`;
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
          this._renderSpacesEditor();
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
          writeSpaces(getDefaultSpacesForLocale());
          setPref("loom.spaces.active", "string", "general");
          this._renderSpacesEditor();
        },
      },
      t("spaces.defaultsBtn")
    );

    this._syncCallbacks.push(changedPref => {
      if (
        !changedPref ||
        changedPref === "loom.spaces.list" ||
        changedPref === "loom.spaces.active"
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

      const badgeShortcut = idx < 9 ? `Ctrl+Alt+${idx + 1}` : `#${idx + 1}`;
      const subParts = [t("spaces.tabsCount", { count })];
      if (space.homeUrl) {
        subParts.push(t("spaces.homePrefix", { url: space.homeUrl }));
      } else if (!isActive) {
        subParts.push(t("spaces.clickToEdit"));
      }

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
            el("span", { className: "loom-space-row-name" }, displayName),
            isActive
              ? el(
                  "span",
                  { className: "loom-space-active-badge" },
                  t("spaces.activeBadge")
                )
              : null
          ),
          el("span", { className: "loom-space-row-sub" }, subParts.join(" · "))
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
              onClick: () => setPref("loom.spaces.active", "string", space.id),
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
            this._renderSpacesEditor();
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
            this._renderSpacesEditor();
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
            if (activeId === space.id && next[0]) {
              setPref("loom.spaces.active", "string", next[0].id);
            }
            writeSpaces(next);
            this._renderSpacesEditor();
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
          value: displayName,
          placeholder: t("spaces.namePlaceholder"),
        });

        const urlInput = el("input", {
          type: "text",
          className: "loom-text-input",
          value: space.homeUrl || "",
          placeholder: t("spaces.homePlaceholder"),
        });

        const saveFieldChanges = () => {
          const cleanName = nameInput.value.trim();
          if (!cleanName) {
            return;
          }
          const next = readSpaces();
          const target = next.find(s => s.id === space.id);
          if (target) {
            target.name = cleanName;
            target.homeUrl = urlInput.value.trim();
            writeSpaces(next);
          }
        };

        const onKeyEnter = e => {
          if (e.key === "Enter") {
            e.preventDefault();
            saveFieldChanges();
            this._editingSpaceId = null;
            this._renderSpacesEditor();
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
                  this._renderSpacesEditor();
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
                this._renderSpacesEditor();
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
              setPref("loom.spaces.active", "string", space.id);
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
              saveFieldChanges();
              this._editingSpaceId = null;
              this._renderSpacesEditor();
            },
          },
          t("spaces.saveBtn")
        );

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
    const pvWordmark = el("div", { className: "loom-nt-pv-wordmark", hidden: "" }, "Loom");
    const pvGreeting = el("div", { className: "loom-nt-pv-greeting" }, "");
    const pvNote = el("div", { className: "loom-nt-pv-note", hidden: "" }, "");
    const pvSearch = el(
      "div",
      { className: "loom-nt-pv-search" },
      el("span", { className: "loom-nt-pv-search-dot" }),
      el("span", { className: "loom-nt-pv-search-bar" })
    );
    const pvChips = el(
      "div",
      { className: "loom-nt-pv-chips" },
      el("span", {}),
      el("span", {}),
      el("span", {}),
      el("span", {})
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
      pvBrandFoot
    );

    const stage = el(
      "div",
      { className: "loom-nt-pv-stage", "aria-hidden": "true" },
      pvInner
    );

    this._syncCallbacks.push(() => {
      const showClock = getPref("loom.newtab.showClock", "bool", true);
      const clock24h = getPref("loom.newtab.clock24h", "bool", true);
      const clockStyle = getPref("loom.newtab.clockStyle", "string", "minimal") || "minimal";
      const clockSize = getPref("loom.newtab.clockSize", "string", "normal") || "normal";
      const showSeconds = getPref("loom.newtab.showSeconds", "bool", false);
      const showGreeting = getPref("loom.newtab.showGreeting", "bool", true);
      const userName = getPref("loom.newtab.userName", "string", "").trim();
      const customNote = getPref("loom.newtab.customNote", "string", "").trim();
      const showSpaceBadge = getPref("loom.newtab.showSpaceBadge", "bool", true);
      const layout = getPref("loom.newtab.layout", "string", "centered") || "centered";
      const showSearch = getPref("loom.newtab.showSearch", "bool", true);
      const searchStyle = getPref("loom.newtab.searchStyle", "string", "rounded") || "rounded";
      const backdrop = getPref("loom.newtab.backdrop", "string", "vignette") || "vignette";
      const rawWall = getPref("loom.newtab.wallpaperUrl", "string", "").trim();
      const wallUrl = /^(https?:\/\/|data:image\/)/i.test(rawWall)
        ? rawWall.replace(/["'()\\\r\n]/g, "")
        : "";
      const showLinks = getPref("loom.newtab.showQuickLinks", "bool", true);
      const showBrandFoot = getPref("loom.newtab.showBrandFooter", "bool", true);

      const now = new Date();
      const h24 = now.getHours();
      const mm = String(now.getMinutes()).padStart(2, "0");
      const ss = String(now.getSeconds()).padStart(2, "0");

      pvClock.hidden = !showClock;
      pvWordmark.hidden = showClock;
      pvClock.setAttribute("data-style", clockStyle);
      pvClock.setAttribute("data-size", clockSize);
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
      pvBadge.hidden = !showSpaceBadge || !activeSpace;
      if (activeSpace) {
        pvBadgeDot.style.backgroundColor = activeSpace.color;
        pvBadgeLabel.textContent = localizeSpaceName(activeSpace);
      }

      pvSearch.hidden = !showSearch;
      pvSearch.setAttribute("data-style", searchStyle);
      pvChips.hidden = !showLinks;
      pvBrandFoot.hidden = !showBrandFoot;
      pvInner.setAttribute("data-layout", layout);

      const effectiveBackdrop = backdrop === "custom" && !wallUrl ? "vignette" : backdrop;
      stage.setAttribute("data-backdrop", effectiveBackdrop);
      if (effectiveBackdrop === "custom" && wallUrl) {
        stage.style.setProperty("--pv-wall", `url("${wallUrl}")`);
      } else {
        stage.style.removeProperty("--pv-wall");
      }

      specsEl.textContent = `${t(`newtab.clockStyle.${clockStyle}`)} · ${t(`newtab.layout.${layout}`)} · ${t(`newtab.backdrop.${backdrop}`)}`;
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
      placeholder: t("newtab.namePlaceholder"),
      value: getPref("loom.newtab.userName", "string", ""),
    });
    nameInput.addEventListener("input", () => {
      setPref("loom.newtab.userName", "string", nameInput.value);
    });

    const noteInput = el("input", {
      type: "text",
      className: "loom-text-input loom-text-input-compact",
      placeholder: t("newtab.notePlaceholder"),
      value: getPref("loom.newtab.customNote", "string", ""),
    });
    noteInput.addEventListener("input", () => {
      setPref("loom.newtab.customNote", "string", noteInput.value);
    });

    const wallpaperInput = el("input", {
      type: "text",
      className: "loom-text-input loom-text-input-wide",
      placeholder: t("newtab.wallpaperPlaceholder"),
      value: getPref("loom.newtab.wallpaperUrl", "string", ""),
    });
    wallpaperInput.addEventListener("change", () => {
      const cleaned = wallpaperInput.value.trim();
      setPref("loom.newtab.wallpaperUrl", "string", cleaned);
      if (cleaned) {
        setPref("loom.newtab.backdrop", "string", "custom");
      }
    });

    const wallpaperRow = el(
      "div",
      { className: "loom-row loom-row-wrap" },
      el(
        "div",
        { className: "loom-row-copy" },
        el("div", { className: "loom-row-title" }, t("newtab.wallpaperTitle")),
        el("div", { className: "loom-row-desc" }, t("newtab.wallpaperDesc"))
      ),
      wallpaperInput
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
      if (!changedPref || changedPref === "loom.newtab.wallpaperUrl") {
        const val = getPref("loom.newtab.wallpaperUrl", "string", "");
        if (document.activeElement !== wallpaperInput) {
          wallpaperInput.value = val;
        }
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
              { value: "horizon", label: t("newtab.backdrop.horizon") },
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
              this._renderQuickLinksEditor();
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
      placeholder: t("newtab.linkTitlePh"),
    });
    const urlIn = el("input", {
      type: "text",
      className: "loom-text-input",
      placeholder: t("newtab.linkUrlPh"),
    });

    const submitQuickLink = () => {
      const title = titleIn.value.trim();
      let url = urlIn.value.trim();
      if (!title || !url) {
        return;
      }
      if (!/^https?:\/\//i.test(url)) {
        url = `https://${url}`;
      }
      const next = [...readQuickLinks(), { title, url }];
      writeQuickLinks(next);
      this._renderQuickLinksEditor();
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
   * TAB 5: Memory, Privacy Shield & Power Tools
   * ------------------------------------------------------------------------ */

  _buildSystemTab() {
    const shieldGroup = el("div", { className: "loom-segmented" });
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
      const current = cat === "strict" ? "strict" : "standard";
      for (const { btn, value } of shieldBtns) {
        const active = value === current;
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

    const shortcuts = el(
      "div",
      { className: "loom-shortcuts-grid" },
      this._makeShortcutRow("Ctrl + K", t("shortcut.cmdBar")),
      this._makeShortcutRow("Alt + Z", t("shortcut.focus")),
      this._makeShortcutRow("Ctrl + Shift + S", t("shortcut.split")),
      this._makeShortcutRow(t("shortcut.altClick"), t("shortcut.glance")),
      this._makeShortcutRow("Ctrl + Shift + C", t("shortcut.cleanCopy")),
      this._makeShortcutRow("Ctrl + Shift + D", t("shortcut.devKit")),
      this._makeShortcutRow("Ctrl + Alt + 1..9", t("shortcut.spaces")),
      this._makeShortcutRow("Ctrl + L", t("shortcut.urlbar"))
    );

    return el(
      "div",
      { className: "loom-tab-stack" },
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, t("system.memGroup")),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: t("system.autoSleepTitle"),
            desc: t("system.autoSleepDesc"),
            pref: "loom.tabs.autoDiscard.enabled",
            defaultValue: true,
          }),
          this._makeSegmentedRow({
            title: t("system.sleepTimeoutTitle"),
            desc: t("system.sleepTimeoutDesc"),
            pref: "loom.tabs.autoDiscard.timeoutMs",
            type: "int",
            defaultValue: 10 * 60 * 1000,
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
          }),
          shieldRow,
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
          el("div", { className: "loom-panel-pad" }, shortcuts)
        )
      )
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

  _makeSegmentedRow({ title, desc, pref, type, defaultValue, options }) {
    const pillGroup = el("div", { className: "loom-segmented" });
    const btns = [];

    for (const opt of options) {
      const b = el(
        "button",
        {
          type: "button",
          className: "loom-seg-btn",
          onClick: () => setPref(pref, type, opt.value),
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

  _refreshStats() {
    if (!this._statEls) {
      return;
    }
    const stats = collectBrowserStats();
    this._statEls.activeVal.textContent = String(stats.activeTabs);
    this._statEls.sleepingVal.textContent = String(stats.sleepingTabs);
    this._statEls.ramVal.textContent =
      stats.estimatedSavedMb > 0
        ? `~${stats.estimatedSavedMb} MB`
        : t("metrics.ready");
  },

  _refreshAll(changedPref = "") {
    for (const fn of this._syncCallbacks) {
      try {
        fn(changedPref);
      } catch (e) {
        console.error(e);
      }
    }
    this._refreshStats();
  },
};
