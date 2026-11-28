/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

const XHTML_NS = "http://www.w3.org/1999/xhtml";
const SVG_NS = "http://www.w3.org/2000/svg";

const STUDIO_TABS = [
  { id: "appearance", label: "Görünüm", icon: "swatch" },
  { id: "spaces", label: "Çalışma Alanları", icon: "grid" },
  { id: "sidebar", label: "Kenar Çubuğu", icon: "sidebar" },
  { id: "newtab", label: "Yeni Sekme", icon: "clock" },
  { id: "system", label: "Bellek & Araçlar", icon: "sliders" },
];

const MOODS = [
  {
    id: "obsidian",
    name: "Obsidian",
    desc: "Derin mat grafit",
    bg: "#0e0f12",
    surface: "#17191e",
    dot: "#d4d7df",
  },
  {
    id: "slate",
    name: "Slate",
    desc: "Soğuk arduvaz",
    bg: "#0e1217",
    surface: "#161c24",
    dot: "#9eb4ce",
  },
  {
    id: "noir",
    name: "Warm Noir",
    desc: "Sıcak kömür",
    bg: "#121010",
    surface: "#1c1919",
    dot: "#cbbba8",
  },
  {
    id: "pine",
    name: "Pine",
    desc: "Koyu çam",
    bg: "#0d1210",
    surface: "#151d1a",
    dot: "#97bda9",
  },
  {
    id: "graphite",
    name: "Graphite",
    desc: "Saf monokrom",
    bg: "#0a0a0b",
    surface: "#141416",
    dot: "#9ea2aa",
  },
];

const ACCENTS = [
  { id: "mono", label: "Monokrom", color: "#e5e7ec" },
  { id: "slate", label: "Arduvaz", color: "#a6bdd8" },
  { id: "pine", label: "Çam", color: "#95c5aa" },
  { id: "sand", label: "Kum", color: "#d3bfa7" },
  { id: "indigo", label: "İndigo", color: "#adb5e2" },
  { id: "amber", label: "Kehribar", color: "#d9b485" },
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

const DEFAULT_SPACES = [
  { id: "general", name: "Genel", icon: "grid", color: "#d4d7df", homeUrl: "" },
  { id: "work", name: "İş", icon: "briefcase", color: "#9eb4ce", homeUrl: "" },
  { id: "dev", name: "Geliştirme", icon: "code", color: "#97bda9", homeUrl: "" },
  { id: "research", name: "Araştırma", icon: "book", color: "#cbbba8", homeUrl: "" },
];

const DEFAULT_QUICK_LINKS = [
  { title: "GitHub", url: "https://github.com" },
  { title: "YouTube", url: "https://youtube.com" },
  { title: "MDN Docs", url: "https://developer.mozilla.org" },
  { title: "Wikipedia", url: "https://wikipedia.org" },
];

const AMBIENT_LEVELS = [
  { id: "subtle", label: "Hafif" },
  { id: "balanced", label: "Dengeli" },
  { id: "vivid", label: "Belirgin" },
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

const DENSITIES = [
  { value: "compact", label: "Kompakt" },
  { value: "normal", label: "Dengeli" },
  { value: "spacious", label: "Ferah" },
];

const SIDEBAR_VISIBILITY = [
  { value: "expand-on-hover", label: "Üzerine Gelince" },
  { value: "always-show", label: "Her Zaman Açık" },
  { value: "hide-sidebar", label: "Gizlenebilir" },
];

const SIDEBAR_WIDTHS = [
  { value: 200, label: "200 px" },
  { value: 220, label: "220 px" },
  { value: 250, label: "250 px" },
  { value: 280, label: "280 px" },
];

const SLEEP_TIMEOUTS = [
  { value: 5 * 60 * 1000, label: "5 dk" },
  { value: 10 * 60 * 1000, label: "10 dk" },
  { value: 15 * 60 * 1000, label: "15 dk" },
  { value: 30 * 60 * 1000, label: "30 dk" },
  { value: 60 * 60 * 1000, label: "60 dk" },
];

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
        name: String(item.name || "Alan"),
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
  return DEFAULT_SPACES.map(s => ({ ...s }));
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

    section.append(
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

    mainPrefPane.prepend(section);
    this._container = section;

    this._consumePendingTab();
    this._selectTab(this._activeTab);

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

    Services.prefs.addObserver("loom.", prefObserver);
    Services.prefs.addObserver("sidebar.visibility", prefObserver);
    Services.prefs.addObserver("sidebar.position_start", prefObserver);
    Services.prefs.addObserver("sidebar.main.tools", prefObserver);
    Services.prefs.addObserver("browser.contentblocking.category", prefObserver);
    Services.obs.addObserver(tabTopicObserver, "loom-studio-select-tab");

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
        } catch {}
        if (this._statsTimer) {
          window.clearInterval(this._statsTimer);
          this._statsTimer = null;
        }
      },
      { once: true }
    );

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
      "aria-label": "Loom Studio Bölümleri",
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
        el("span", {}, tab.label)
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
            "loom.newtab.showGreeting",
            "loom.newtab.userName",
            "loom.newtab.showSearch",
            "loom.newtab.showQuickLinks",
            "loom.newtab.quickLinks",
            "loom.newtab.showScratchpad",
            "loom.newtab.showFocusTimer",
            "loom.newtab.showSpaceBadge",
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
          resetBtn.textContent = "Sıfırlandı";
          resetBtn.disabled = true;
          window.setTimeout(() => {
            resetBtn.textContent = "Varsayılana Sıfırla";
            resetBtn.disabled = false;
          }, 1600);
        },
      },
      "Varsayılana Sıfırla"
    );

    return el(
      "header",
      { className: "loom-studio-header" },
      el(
        "div",
        { className: "loom-studio-title-wrap" },
        el("h1", { className: "loom-studio-h1" }, "Loom Studio"),
        el(
          "p",
          { className: "loom-studio-subtitle" },
          "Görünüm, özel çalışma alanları, üst araç çubuğu, yeni sekme widget'ları ve bellek yönetimi."
        )
      ),
      resetBtn
    );
  },

  _buildMetricsStrip() {
    const activeVal = el("span", { className: "loom-metric-val" }, "0");
    const sleepingVal = el("span", { className: "loom-metric-val" }, "0");
    const ramVal = el("span", { className: "loom-metric-val" }, "Hazır");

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
            slept > 0 ? `${slept} sekme uyutuldu` : "Uyutulacak sekme yok";
          this._refreshStats();
          window.setTimeout(() => {
            sleepBtn.textContent = "Arka Planı Uyut";
            sleepBtn.disabled = false;
          }, 1800);
        },
      },
      "Arka Planı Uyut"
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
          el("span", { className: "loom-metric-label" }, "Aktif"),
          activeVal
        ),
        el("div", { className: "loom-metric-sep" }),
        el(
          "div",
          { className: "loom-metric-cell" },
          el("span", { className: "loom-metric-label" }, "Uykuda"),
          sleepingVal
        ),
        el("div", { className: "loom-metric-sep" }),
        el(
          "div",
          { className: "loom-metric-cell" },
          el("span", { className: "loom-metric-label" }, "Bellek Kazancı"),
          ramVal
        )
      ),
      sleepBtn
    );
  },

  /* ------------------------------------------------------------------------
   * TAB 1: Appearance & Canvas
   * ------------------------------------------------------------------------ */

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
        el("span", { className: "loom-mood-desc" }, mood.desc)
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
        el("span", {}, acc.label)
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
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, "Yüzey ve Vurgu Tonu"),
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
              el("div", { className: "loom-row-title" }, "Vurgu Rengi"),
              el(
                "div",
                { className: "loom-row-desc" },
                "Aktif sekme çizgisi, düğmeler ve yeni sekme vurgusu."
              )
            ),
            accentRow
          ),
          this._makeToggleRow({
            title: "Site Rengine Duyarlı Tonlama",
            desc: "Aktif sitenin baskın rengini kabuk yüzeyine hafif yansıma olarak ekler.",
            pref: "loom.ui.ambientTint.enabled",
            defaultValue: true,
          }),
          this._makeSegmentedRow({
            title: "Tonlama Yoğunluğu",
            desc: "Yansımanın yüzey üzerindeki belirginliği.",
            pref: "loom.ui.ambientTint.intensity",
            type: "string",
            defaultValue: "subtle",
            options: AMBIENT_LEVELS.map(l => ({ value: l.id, label: l.label })),
          })
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, "Tuval ve Yoğunluk"),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: "Yüzen Web Tuvali",
            desc: "Sayfa alanını ince kenar boşluğu ve yumuşak köşelerle ayırır.",
            pref: "loom.ui.floatingCanvas",
            defaultValue: true,
          }),
          this._makeSegmentedRow({
            title: "Kenar Boşluğu",
            desc: "Tuval ve kenar çubuğu arasındaki mesafe.",
            pref: "loom.ui.canvasGap",
            type: "int",
            defaultValue: 8,
            options: CANVAS_GAPS,
          }),
          this._makeSegmentedRow({
            title: "Köşe Yuvarlaklığı",
            desc: "Web tuvali ve kenar çubuğu köşe yarıçapı.",
            pref: "loom.ui.canvasRadius",
            type: "int",
            defaultValue: 12,
            options: CANVAS_RADII,
          }),
          this._makeSegmentedRow({
            title: "Arayüz Yoğunluğu",
            desc: "Dikey sekme satır yüksekliği ve ferahlık seviyesi.",
            pref: "loom.ui.density",
            type: "string",
            defaultValue: "normal",
            options: DENSITIES,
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
            name: `Alan ${nextNum}`,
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
      "+ Yeni Çalışma Alanı"
    );

    const resetSpacesBtn = el(
      "button",
      {
        type: "button",
        className: "loom-btn-secondary",
        onClick: () => {
          this._editingSpaceId = null;
          writeSpaces(DEFAULT_SPACES.map(s => ({ ...s })));
          setPref("loom.spaces.active", "string", "general");
          this._renderSpacesEditor();
        },
      },
      "Varsayılan Alanlar"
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
        el("h2", { className: "loom-group-title" }, "Çalışma Alanı Davranışı"),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: "Loom Çalışma Alanlarını Etkinleştir",
            desc: "Sekmeleri iş, geliştirme, kişisel gibi kendi belirlediğin alanlara ayır (Ctrl+Alt+1..9).",
            pref: "loom.features.spaces.enabled",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: "Sabitlenmiş Sekmeler Tüm Alanlarda Görünsün",
            desc: "Sabitlediğin (pinned) sekmeler çalışma alanı değiştirsen bile hep erişilebilir kalır.",
            pref: "loom.spaces.pinnedGlobal",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: "Aktif Alan Adını Kenar Çubuğunda Göster",
            desc: "Kenar çubuğunun üst başlığında aktif çalışma alanının adını ve renk noktasını gösterir.",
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
          el(
            "h2",
            { className: "loom-group-title" },
            "Özel Çalışma Alanların"
          ),
          el(
            "div",
            { className: "loom-btn-group" },
            resetSpacesBtn,
            addSpaceBtn
          )
        ),
        el(
          "div",
          { className: "loom-surface-panel" },
          editorWrap
        )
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

      const badgeShortcut = idx < 9 ? `Ctrl+Alt+${idx + 1}` : `#${idx + 1}`;
      const subParts = [`${count} sekme`];
      if (space.homeUrl) {
        subParts.push(`Başlangıç: ${space.homeUrl}`);
      } else if (!isActive) {
        subParts.push("Düzenlemek için tıkla");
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
            el("span", { className: "loom-space-row-name" }, space.name),
            isActive
              ? el("span", { className: "loom-space-active-badge" }, "Aktif")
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
              title: `${space.name} alanına geç`,
              onClick: () => setPref("loom.spaces.active", "string", space.id),
            },
            "Geç"
          )
        : null;

      const moveUpBtn = el(
        "button",
        {
          type: "button",
          className: "loom-icon-mini",
          title: "Yukarı Taşı",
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
          title: "Aşağı Taşı",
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
        isExpanded ? "Kapat" : "Düzenle"
      );

      const deleteBtn = el(
        "button",
        {
          type: "button",
          className: "loom-btn-danger loom-btn-xs",
          title:
            list.length <= 1
              ? "En az bir çalışma alanı kalmalıdır"
              : "Çalışma alanını sil",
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
        "Sil"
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
          value: space.name,
          placeholder: "Çalışma alanı adı",
        });

        const urlInput = el("input", {
          type: "text",
          className: "loom-text-input",
          value: space.homeUrl || "",
          placeholder: "Opsiyonel açılış adresi (ör. github.com)",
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
          "Bu Alana Geç"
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
          "Kaydet"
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
              el("span", { className: "loom-field-label" }, "Alan Adı"),
              nameInput
            ),
            el(
              "label",
              { className: "loom-field" },
              el(
                "span",
                { className: "loom-field-label" },
                "Varsayılan Açılış Sayfası (Opsiyonel)"
              ),
              urlInput
            )
          ),
          el(
            "div",
            { className: "loom-field" },
            el("span", { className: "loom-field-label" }, "İkon"),
            iconPicker
          ),
          el(
            "div",
            { className: "loom-space-editor-foot" },
            el(
              "div",
              { className: "loom-field" },
              el("span", { className: "loom-field-label" }, "Vurgu Rengi"),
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
        el("h2", { className: "loom-group-title" }, "Konum ve Yerleşim"),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeSegmentedRow({
            title: "Araç ve Ayar İkonları Konumu",
            desc: "Ayarlar, çalışma alanları ve kenar çubuğu araç ikonlarını üstte veya altta göster.",
            pref: "loom.sidebar.toolsPosition",
            type: "string",
            defaultValue: "top",
            options: [
              { value: "top", label: "Üst (Önerilen)" },
              { value: "bottom", label: "Alt" },
            ],
          }),
          this._makeSegmentedRow({
            title: "Bellek ve Medya Çubuğu Konumu",
            desc: "Aktif sekme bellek göstergesi ve medya kontrolcüsünü üstte veya altta konumlandır.",
            pref: "loom.sidebar.statusPosition",
            type: "string",
            defaultValue: "bottom",
            options: [
              { value: "bottom", label: "Alt" },
              { value: "top", label: "Üst" },
            ],
          }),
          this._makeSegmentedRow({
            title: "Kenar Çubuğu Davranışı",
            desc: "Daraltılmış modda fare yaklaşınca sayfa kaymadan açılır veya sabit geniş kalır.",
            pref: "sidebar.visibility",
            type: "string",
            defaultValue: "expand-on-hover",
            options: SIDEBAR_VISIBILITY,
          }),
          this._makeSegmentedRow({
            title: "Kenar Çubuğu Genişliği",
            desc: "Açık durumdaki yatay genişlik.",
            pref: "loom.ui.sidebarWidth",
            type: "int",
            defaultValue: 220,
            options: SIDEBAR_WIDTHS,
          }),
          this._makeSegmentedRow({
            title: "Kenar Konumu",
            desc: "Dikey sekme çubuğunu sol veya sağ kenara yerleştir.",
            pref: "sidebar.position_start",
            type: "bool",
            defaultValue: true,
            options: [
              { value: true, label: "Sol" },
              { value: false, label: "Sağ" },
            ],
          })
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, "Görünür İkonlar ve Paneller"),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: "Loom Studio Ayarlar İkonu",
            desc: "Kenar çubuğu üst çubuğunda tek tıkla Loom Studio'yu açan ayarlar ikonu.",
            pref: "loom.sidebar.showSettingsBtn",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: "Komut Paleti İkonu",
            desc: "Genişletilmiş üst çubukta hızlı Komut Paleti (Ctrl+K) düğmesi.",
            pref: "loom.sidebar.showCommandBtn",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: "Dev Kit İkonu",
            desc: "Genişletilmiş üst çubukta Edap Digital Dev Kit kısayolu.",
            pref: "loom.sidebar.showDevKitBtn",
            defaultValue: false,
          }),
          this._makeSidebarToolRow(
            "history",
            "Geçmiş Paneli İkonu",
            "Son ziyaret edilen sayfalara kenar çubuğundan hızlı erişim."
          ),
          this._makeSidebarToolRow(
            "bookmarks",
            "Yer İmleri Paneli İkonu",
            "Kayıtlı yer imlerini kenar çubuğunda açar."
          ),
          this._makeSidebarToolRow(
            "syncedtabs",
            "Eşitlenen Sekmeler İkonu",
            "Mozilla Hesabı üzerinden diğer cihazlardaki sekmeleri gösterir."
          ),
          this._makeToggleRow({
            title: "Arka Plan Medya Kontrolcüsü",
            desc: "Ses çalan sekmeler için kenar çubuğunda susturma ve geçiş çubuğu.",
            pref: "loom.features.mediaBar.enabled",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: "Kenar Çubuğu Bellek Göstergesi",
            desc: "Aktif/uyuyan sekme sayacını kenar çubuğunun altında gösterir.",
            pref: "loom.ui.showRamPill",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: "Klasik Kenar Çubuğu Panel İkonu",
            desc: "İsteğe bağlı olarak yerleşik kenar çubuğu özelleştirme dişlisini araç şeridine ekler.",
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
   * TAB 4: New Tab & Bespoke Loom Widgets
   * ------------------------------------------------------------------------ */

  _buildNewTabTab() {
    const nameInput = el("input", {
      type: "text",
      className: "loom-text-input loom-text-input-compact",
      placeholder: "Örn. Ege",
      value: getPref("loom.newtab.userName", "string", ""),
    });
    nameInput.addEventListener("change", () => {
      setPref("loom.newtab.userName", "string", nameInput.value.trim());
    });

    this._syncCallbacks.push(changedPref => {
      if (!changedPref || changedPref === "loom.newtab.userName") {
        const val = getPref("loom.newtab.userName", "string", "");
        if (document.activeElement !== nameInput) {
          nameInput.value = val;
        }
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
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, "Yeni Sekme Başlığı ve Saat"),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: "Loom Saat ve Tarih",
            desc: "Yeni sekmenin merkezinde sade saat ve tarih gösterir (hiçbir öğeyle çakışmaz).",
            pref: "loom.newtab.showClock",
            defaultValue: true,
          }),
          this._makeSegmentedRow({
            title: "Saat Formatı",
            desc: "24 saatlik veya 12 saatlik zaman gösterimi.",
            pref: "loom.newtab.clock24h",
            type: "bool",
            defaultValue: true,
            options: [
              { value: true, label: "24 Saat" },
              { value: false, label: "12 Saat" },
            ],
          }),
          this._makeToggleRow({
            title: "Kişisel Karşılama Satırı",
            desc: "Günün saatine göre sade selamlama metni gösterir.",
            pref: "loom.newtab.showGreeting",
            defaultValue: true,
          }),
          el(
            "div",
            { className: "loom-row loom-row-wrap" },
            el(
              "div",
              { className: "loom-row-copy" },
              el("div", { className: "loom-row-title" }, "Karşılama İsmi"),
              el(
                "div",
                { className: "loom-row-desc" },
                "Boş bırakırsan yalnızca selamlama ve tarih görünür."
              )
            ),
            nameInput
          ),
          this._makeToggleRow({
            title: "Aktif Çalışma Alanı Rozeti",
            desc: "Yeni sekmenin en üstünde bulunduğun çalışma alanını ince bir rozetle gösterir.",
            pref: "loom.newtab.showSpaceBadge",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: "Arama Çubuğu",
            desc: "Yeni sekmedeki ortalanmış Loom arama çubuğu.",
            pref: "loom.newtab.showSearch",
            defaultValue: true,
          })
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, "Loom Özel Widget'ları"),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: "Hızlı Bağlantılar Widget'ı",
            desc: "Sponsorsuz, tamamen kendi seçtiğin hızlı erişim bağlantıları.",
            pref: "loom.newtab.showQuickLinks",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: "Hızlı Not Defteri Widget'ı",
            desc: "Yeni sekmede otomatik kaydedilen yerel not kartı.",
            pref: "loom.newtab.showScratchpad",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: "Odak Sayacı (Pomodoro) Widget'ı",
            desc: "25 / 15 / 5 dakikalık sade odaklanma zamanlayıcısı.",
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
          el("h2", { className: "loom-group-title" }, "Hızlı Bağlantıları Yönet"),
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
            "Varsayılanlar"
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
        el(
          "div",
          { className: "loom-empty-note" },
          "Henüz hızlı bağlantı eklenmemiş."
        )
      );
    } else {
      links.forEach((item, idx) => {
        const upBtn = el(
          "button",
          {
            type: "button",
            className: "loom-icon-mini",
            title: "Yukarı Taşı",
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
            title: "Aşağı Taşı",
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
          "Kaldır"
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
            el("div", { className: "loom-space-row-actions" }, upBtn, downBtn, delBtn)
          )
        );
      });
    }

    const titleIn = el("input", {
      type: "text",
      className: "loom-text-input",
      placeholder: "Başlık (ör. Linear)",
    });
    const urlIn = el("input", {
      type: "text",
      className: "loom-text-input",
      placeholder: "URL (ör. linear.app)",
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
      "Ekle"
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
      { id: "standard", label: "Dengeli" },
      { id: "strict", label: "Sıkı Koruma" },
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
        el("div", { className: "loom-row-title" }, "Loom Gizlilik Kalkanı"),
        el(
          "div",
          { className: "loom-row-desc" },
          "İzleyici, kripto madenciliği ve parmak izi koruma seviyesi."
        )
      ),
      shieldGroup
    );

    const shortcuts = el(
      "div",
      { className: "loom-shortcuts-grid" },
      this._makeShortcutRow("Ctrl + K", "Komut Paleti"),
      this._makeShortcutRow("Alt + Z", "Odak Modu"),
      this._makeShortcutRow("Ctrl + Shift + S", "Yan Yana Böl"),
      this._makeShortcutRow("Alt + Tık", "Glance Önizleme"),
      this._makeShortcutRow("Ctrl + Shift + C", "Temiz Link Kopyala"),
      this._makeShortcutRow("Ctrl + Shift + D", "Geliştirici Paneli"),
      this._makeShortcutRow("Ctrl + Alt + 1..9", "Çalışma Alanı Değiştir"),
      this._makeShortcutRow("Ctrl + L", "Adres Çubuğu")
    );

    return el(
      "div",
      { className: "loom-tab-stack" },
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, "Bellek ve Gizlilik"),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: "Otomatik Sekme Uyutma",
            desc: "Sabitlenmemiş ve ses çalmayan arka plan sekmelerini bellekten boşaltır.",
            pref: "loom.tabs.autoDiscard.enabled",
            defaultValue: true,
          }),
          this._makeSegmentedRow({
            title: "Uyutma Süresi",
            desc: "Hareketsizlik süresi dolduğunda sekme uykuya alınır.",
            pref: "loom.tabs.autoDiscard.timeoutMs",
            type: "int",
            defaultValue: 10 * 60 * 1000,
            options: SLEEP_TIMEOUTS,
          }),
          this._makeToggleRow({
            title: "Uyuyan Sekmeleri Soluklaştır",
            desc: "Uykudaki sekmelerin ikon opaklığını %50 seviyesine indirir.",
            pref: "loom.ui.dimDiscardedTabs",
            defaultValue: true,
          }),
          shieldRow,
          this._makeToggleRow({
            title: "Temiz Bağlantı Kopyalama (Ctrl+Shift+C)",
            desc: "Bağlantı kopyalarken utm, fbclid ve gclid gibi izleme parametrelerini temizler.",
            pref: "loom.features.cleanCopy.enabled",
            defaultValue: true,
          })
        )
      ),
      el(
        "section",
        { className: "loom-group" },
        el("h2", { className: "loom-group-title" }, "Akış ve Geliştirici Araçları"),
        el(
          "div",
          { className: "loom-surface-panel" },
          this._makeToggleRow({
            title: "Komut Paleti (Ctrl+K)",
            desc: "Açık sekmeler, çalışma alanları, sekme taşıma ve hızlı arama.",
            pref: "loom.features.commandBar.enabled",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: "Weaver Odak Modu (Alt+Z)",
            desc: "Üst ve yan çubuğu gizler; ekran kenarına yaklaşınca sayfayı kaydırmadan açılır.",
            pref: "loom.features.focusMode.enabled",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: "Glance Bağlantı Önizleme (Alt+Tık)",
            desc: "Bağlantıları yeni sekme açmadan sayfa üstünde yüzen önizleme penceresinde açar.",
            pref: "loom.features.glance.enabled",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: "Edap Digital Dev Kit (Ctrl+Shift+D)",
            desc: "Responsive görünüm, domain önbellek temizliği ve site bazlı canlı CSS Boosts.",
            pref: "loom.features.devkit.enabled",
            defaultValue: true,
          }),
          this._makeToggleRow({
            title: "Minimal Performans Göstergesi",
            desc: "Sağ üst köşede sade FPS ve kare süresi göstergesini açar.",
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
      stats.estimatedSavedMb > 0 ? `~${stats.estimatedSavedMb} MB` : "Hazır";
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
