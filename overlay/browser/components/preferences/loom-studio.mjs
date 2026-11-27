/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

const XHTML_NS = "http://www.w3.org/1999/xhtml";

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
    desc: "Soğuk taş ve arduvaz",
    bg: "#0e1217",
    surface: "#161c24",
    dot: "#9eb4ce",
  },
  {
    id: "noir",
    name: "Warm Noir",
    desc: "Sıcak kömür ve kum",
    bg: "#121010",
    surface: "#1c1919",
    dot: "#cbbba8",
  },
  {
    id: "pine",
    name: "Pine",
    desc: "Koyu çam ve dinginlik",
    bg: "#0d1210",
    surface: "#151d1a",
    dot: "#97bda9",
  },
  {
    id: "graphite",
    name: "Graphite",
    desc: "Saf monokrom siyah",
    bg: "#0a0a0b",
    surface: "#141416",
    dot: "#9ea2aa",
  },
];

const AMBIENT_LEVELS = [
  { id: "subtle", label: "Hafif" },
  { id: "balanced", label: "Dengeli" },
  { id: "vivid", label: "Belirgin" },
];

const CANVAS_GAPS = [
  { value: 4, label: "4 px" },
  { value: 8, label: "8 px" },
  { value: 12, label: "12 px" },
];

const SIDEBAR_VISIBILITY = [
  { value: "expand-on-hover", label: "Üzerine Gelince" },
  { value: "always-show", label: "Her Zaman Açık" },
  { value: "hide-sidebar", label: "Gizlenebilir" },
];

const SIDEBAR_WIDTHS = [
  { value: 200, label: "200 px" },
  { value: 220, label: "220 px" },
  { value: 260, label: "260 px" },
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

  init() {
    if (this._initialized) {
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

    section.append(
      this._buildHeader(),
      this._buildMetricsStrip(),
      this._buildAppearanceSection(),
      this._buildWorkspaceSection(),
      this._buildRamAndShieldSection(),
      this._buildToolsAndShortcutsSection(),
      this._buildFooter()
    );

    mainPrefPane.prepend(section);
    this._container = section;

    const prefObserver = {
      observe: () => {
        this._refreshAll();
      },
    };
    Services.prefs.addObserver("loom.", prefObserver);
    Services.prefs.addObserver("sidebar.visibility", prefObserver);
    Services.prefs.addObserver("sidebar.position_start", prefObserver);
    Services.prefs.addObserver("browser.contentblocking.category", prefObserver);

    this._statsTimer = window.setInterval(() => {
      if (this._container && !this._container.hidden) {
        this._refreshStats();
      }
    }, 3000);

    document.addEventListener("paneshown", e => {
      if (e.detail?.category === "paneLoom") {
        this._refreshAll();
      }
    });

    window.addEventListener(
      "unload",
      () => {
        Services.prefs.removeObserver("loom.", prefObserver);
        Services.prefs.removeObserver("sidebar.visibility", prefObserver);
        Services.prefs.removeObserver("sidebar.position_start", prefObserver);
        Services.prefs.removeObserver(
          "browser.contentblocking.category",
          prefObserver
        );
        if (this._statsTimer) {
          window.clearInterval(this._statsTimer);
          this._statsTimer = null;
        }
      },
      { once: true }
    );

    this._refreshAll();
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
            "loom.ui.ambientTint.enabled",
            "loom.ui.ambientTint.intensity",
            "loom.ui.floatingCanvas",
            "loom.ui.canvasGap",
            "loom.ui.sidebarWidth",
            "loom.ui.dimDiscardedTabs",
            "loom.ui.showRamPill",
            "loom.tabs.autoDiscard.enabled",
            "loom.tabs.autoDiscard.timeoutMs",
            "loom.features.commandBar.enabled",
            "loom.features.focusMode.enabled",
            "loom.features.mediaBar.enabled",
            "loom.features.spaces.enabled",
            "loom.features.glance.enabled",
            "loom.features.devkit.enabled",
            "loom.features.cleanCopy.enabled",
            "loom.devkit.perfHud",
          ];
          for (const p of prefs) {
            Services.prefs.clearUserPref(p);
          }
          Services.prefs.setStringPref("sidebar.visibility", "expand-on-hover");
          Services.prefs.setBoolPref("sidebar.position_start", true);
          this._refreshAll();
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
          "Tarayıcı görünümü, çalışma alanları, bellek yönetimi ve geliştirici araçları."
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

  _buildAppearanceSection() {
    const swatchGrid = el("div", { className: "loom-mood-grid" });
    const buttons = [];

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
      buttons.push(btn);
      swatchGrid.appendChild(btn);
    }

    this._syncCallbacks.push(() => {
      const current = getPref("loom.ui.mood", "string", "obsidian");
      document.documentElement.setAttribute("data-loom-mood", current);
      for (const b of buttons) {
        const active = b.getAttribute("data-mood") === current;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      }
    });

    return el(
      "section",
      { className: "loom-group" },
      el("h2", { className: "loom-group-title" }, "Yüzey ve Ton"),
      el(
        "div",
        { className: "loom-surface-panel" },
        el("div", { className: "loom-panel-pad" }, swatchGrid),
        this._makeToggleRow({
          title: "Site Rengine Duyarlı Tonlama",
          desc: "Aktif sitenin baskın rengini kabuk yüzeyine çok hafif bir yansıma olarak ekler.",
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
    );
  },

  _buildWorkspaceSection() {
    return el(
      "section",
      { className: "loom-group" },
      el("h2", { className: "loom-group-title" }, "Tuval ve Kenar Çubuğu"),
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
          title: "Kenar Çubuğu Davranışı",
          desc: "Daraltılmış modda fare yaklaşınca açılır veya sabit geniş kalır.",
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
          title: "Konum",
          desc: "Dikey sekme çubuğunu sol veya sağ kenara yerleştir.",
          pref: "sidebar.position_start",
          type: "bool",
          defaultValue: true,
          options: [
            { value: true, label: "Sol" },
            { value: false, label: "Sağ" },
          ],
        }),
        this._makeToggleRow({
          title: "Loom Çalışma Alanları (Spaces)",
          desc: "Genel, İş, Geliştirme ve Araştırma sekmelerini kenar çubuğundan ayırır (Ctrl+Alt+1..4).",
          pref: "loom.features.spaces.enabled",
          defaultValue: true,
        })
      )
    );
  },

  _buildRamAndShieldSection() {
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

    return el(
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
        this._makeToggleRow({
          title: "Kenar Çubuğu Bellek Göstergesi",
          desc: "Aktif/uyuyan sekme sayacını kenar çubuğunun altında gösterir.",
          pref: "loom.ui.showRamPill",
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
    );
  },

  _buildToolsAndShortcutsSection() {
    const shortcuts = el(
      "div",
      { className: "loom-shortcuts-grid" },
      this._makeShortcutRow("Ctrl + K", "Komut Paleti"),
      this._makeShortcutRow("Alt + Z", "Odak Modu"),
      this._makeShortcutRow("Ctrl + Shift + S", "Yan Yana Böl"),
      this._makeShortcutRow("Alt + Tık", "Glance Önizleme"),
      this._makeShortcutRow("Ctrl + Shift + C", "Temiz Link Kopyala"),
      this._makeShortcutRow("Ctrl + Shift + D", "Geliştirici Paneli"),
      this._makeShortcutRow("Ctrl + Alt + 1..4", "Çalışma Alanı Değiştir"),
      this._makeShortcutRow("Ctrl + L", "Adres Çubuğu")
    );

    return el(
      "section",
      { className: "loom-group" },
      el("h2", { className: "loom-group-title" }, "Akış ve Geliştirici Araçları"),
      el(
        "div",
        { className: "loom-surface-panel" },
        this._makeToggleRow({
          title: "Komut Paleti (Ctrl+K)",
          desc: "Açık sekmeler, Loom komutları, çalışma alanları ve hızlı arama.",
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
          title: "Arka Plan Medya Kontrolcüsü",
          desc: "Ses çalan sekmeler için kenar çubuğunda hızlı susturma ve geçiş çubuğu.",
          pref: "loom.features.mediaBar.enabled",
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
          desc: "Sağ alt köşede sade FPS ve kare süresi göstergesini açar.",
          pref: "loom.devkit.perfHud",
          defaultValue: false,
        }),
        el("div", { className: "loom-panel-pad" }, shortcuts)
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

  _refreshAll() {
    for (const fn of this._syncCallbacks) {
      try {
        fn();
      } catch (e) {
        console.error(e);
      }
    }
    this._refreshStats();
  },
};
