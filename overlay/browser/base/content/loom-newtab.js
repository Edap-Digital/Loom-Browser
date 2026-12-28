/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

"use strict";

/**
 * Loom New Tab Studio — by Edap Digital
 *
 * Conflict-free vertical flow (zero fixed-position collisions):
 * - Theme & Accent synced live from Loom Studio prefs
 * - Editorial Clock + Date + Optional Personal Greeting + Active Space Badge
 * - Bespoke Loom Widgets (100% user-toggleable & customizable):
 *   1. Quick Links (add/remove inline or from Loom Studio)
 *   2. Scratchpad (auto-saved with flush-on-hide/blur)
 *   3. Focus Timer (wall-clock accurate Pomodoro with composited progress bar)
 * - Direct Customize button opening Loom Studio -> New Tab
 */
(function initLoomNewTab() {
  const SVG_NS = "http://www.w3.org/2000/svg";
  const SCRATCH_KEY = "loom.newtab.scratchpad.v1";
  const SCRATCH_SYNCED_KEY = "loom.newtab.scratchpad.synced.v1";
  const HEX_COLOR_RE =
    /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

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
  const VALID_LAYOUTS = new Set(["centered", "editorial"]);
  const VALID_SEARCH_STYLES = new Set(["rounded", "pill", "minimal"]);
  const VALID_BACKDROPS = new Set(["vignette", "matte", "grid", "dots", "horizon", "aurora", "custom"]);
  const VALID_CLOCK_STYLES = new Set(["minimal", "editorial", "mono", "split"]);
  const VALID_CLOCK_SIZES = new Set(["compact", "normal", "large"]);

  const activeNtPackControllers = new Map();
  const activeNtPackUi = new Map();
  const activeNtPackAttrs = new Map();
  let cachedRuntimePacks = [];

  function readRuntimePacks() {
    try {
      const raw = rpmStr("loom.packs.runtime", "");
      if (!raw) {
        cachedRuntimePacks = [];
        return cachedRuntimePacks;
      }
      const parsed = JSON.parse(raw);
      cachedRuntimePacks = Array.isArray(parsed?.packs) ? parsed.packs : [];
      return cachedRuntimePacks;
    } catch {
      cachedRuntimePacks = [];
      return cachedRuntimePacks;
    }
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
    if (typeof cachedRuntimePacks !== "undefined") {
      for (const pack of cachedRuntimePacks) {
        if ((pack.themes || []).some(th => th?.id === s)) {
          return s;
        }
      }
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
    if (typeof cachedRuntimePacks !== "undefined") {
      for (const pack of cachedRuntimePacks) {
        if ((pack.accents || []).some(ac => ac?.id === s)) {
          return s;
        }
      }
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

  const DEFAULT_LINKS = [
    { title: "GitHub", url: "https://github.com" },
    { title: "YouTube", url: "https://youtube.com" },
    { title: "MDN Docs", url: "https://developer.mozilla.org" },
    { title: "Wikipedia", url: "https://wikipedia.org" },
  ];

  const DEFAULT_SPACE_NAMES = Object.assign(Object.create(null), {
    general: { tr: "Genel", "en-US": "General" },
    work: { tr: "İş", "en-US": "Work" },
    dev: { tr: "Geliştirme", "en-US": "Dev" },
    research: { tr: "Araştırma", "en-US": "Research" },
  });
  const KNOWN_DEFAULT_SPACE_SET = Object.assign(
    Object.create(null),
    Object.fromEntries(
      Object.entries(DEFAULT_SPACE_NAMES).map(([id, map]) => [
        id,
        new Set(Object.values(map)),
      ])
    )
  );

  const NT_MESSAGES = Object.assign(Object.create(null), {
    "en-US": {
      dateLocale: "en-US",
      morning: "Good morning",
      afternoon: "Good afternoon",
      evening: "Good evening",
      night: "Good night",
      customizeSpaces: "Customize workspaces",
      removeLink: "Remove",
      removeLinkAria: "Remove {title}",
      addLinkTitle: "Add quick link",
      addLinkBtn: "+ Add",
      titlePh: "Title (e.g. Figma)",
      urlPh: "URL (e.g. figma.com)",
      invalidUrl: "Enter a valid http:// or https:// URL",
      save: "Save",
      cancel: "Cancel",
      scratchTitle: "Scratchpad",
      scratchAuto: "Auto-saved",
      scratchSaving: "Saving…",
      scratchSaved: "Saved",
      scratchCleared: "Cleared",
      scratchError: "Could not save",
      scratchClearBtn: "Clear",
      scratchPh: "Jot down a quick thought, task, or link…",
      timerTitle: "Focus Timer",
      timerUnit: "{m}m",
      timerStart: "Start",
      timerPause: "Pause",
      timerReset: "Reset",
      timerDone: "Done",
      customizeBtn: "Customize",
    },
    tr: {
      dateLocale: "tr-TR",
      morning: "Günaydın",
      afternoon: "İyi günler",
      evening: "İyi akşamlar",
      night: "İyi geceler",
      customizeSpaces: "Çalışma alanlarını özelleştir",
      removeLink: "Kaldır",
      removeLinkAria: "{title} bağlantısını kaldır",
      addLinkTitle: "Hızlı bağlantı ekle",
      addLinkBtn: "+ Ekle",
      titlePh: "Başlık (ör. Figma)",
      urlPh: "Adres (ör. figma.com)",
      invalidUrl: "Geçerli bir http:// veya https:// adresi girin",
      save: "Kaydet",
      cancel: "İptal",
      scratchTitle: "Not Defteri",
      scratchAuto: "Otomatik kaydolur",
      scratchSaving: "Kaydediliyor…",
      scratchSaved: "Kaydedildi",
      scratchCleared: "Temizlendi",
      scratchError: "Kaydedilemedi",
      scratchClearBtn: "Temizle",
      scratchPh: "Hızlı bir fikir, yapılacaklar veya bağlantı bırak…",
      timerTitle: "Odak Sayacı",
      timerUnit: "{m} dk",
      timerStart: "Başlat",
      timerPause: "Duraklat",
      timerReset: "Sıfırla",
      timerDone: "Tamamlandı",
      customizeBtn: "Özelleştir",
    },
  });

  let clockTimer = null;
  let focusInterval = null;
  let focusDurationSec = 25 * 60;
  let focusRemainingSec = 25 * 60;
  let focusEndAt = 0;
  let focusRunning = false;
  let focusFinished = false;
  let scratchState = "auto";
  let scratchSaveTimer = null;
  let scratchDirty = false;
  let syncScheduled = false;

  let currentLinks = [...DEFAULT_LINKS];
  let lastRenderedLinksKey = "";
  let quickLinksWriteInFlight = 0;

  let cachedHeaderSettings = {
    locale: "en-US",
    showClock: true,
    clock24h: true,
    showSeconds: false,
    clockStyle: "minimal",
    clockSize: "normal",
    showGreeting: true,
    userName: "",
    customNote: "",
    showSpaceBadge: true,
    spacesEnabled: true,
    activeSpace: null,
  };

  let els = null;

  function safeNt(label, fn, fallback = undefined) {
    try {
      return fn();
    } catch (err) {
      console.error(`[LoomNewTab:${label}]`, err);
      return fallback;
    }
  }

  function resolveLocale() {
    const raw =
      rpmStr("loom.ui.locale", "") ||
      document.documentElement.getAttribute("lang") ||
      navigator.language ||
      "en-US";
    const s = String(raw).trim().toLowerCase();
    if (s === "tr" || s.startsWith("tr-")) {
      return "tr";
    }
    return "en-US";
  }

  function msg(key, vars = {}, localeOverride = "") {
    const loc = localeOverride || cachedHeaderSettings.locale || resolveLocale();
    const table = Object.hasOwn(NT_MESSAGES, loc)
      ? NT_MESSAGES[loc]
      : NT_MESSAGES["en-US"];
    const base = Object.hasOwn(table, key)
      ? table[key]
      : Object.hasOwn(NT_MESSAGES["en-US"], key)
        ? NT_MESSAGES["en-US"][key]
        : String(key);
    return String(base).replace(/\{([a-zA-Z0-9_]+)\}/g, (match, k) =>
      Object.hasOwn(vars, k) ? String(vars[k]) : match
    );
  }

  function localizeSpaceName(id, name, loc) {
    const known = Object.hasOwn(KNOWN_DEFAULT_SPACE_SET, id)
      ? KNOWN_DEFAULT_SPACE_SET[id]
      : null;
    if (known && known.has(name)) {
      return DEFAULT_SPACE_NAMES[id]?.[loc] || name;
    }
    return name;
  }

  function rpmBool(pref, fallback) {
    try {
      if (typeof window.RPMGetBoolPref === "function") {
        return window.RPMGetBoolPref(pref, fallback);
      }
    } catch {}
    return fallback;
  }

  function rpmStr(pref, fallback) {
    try {
      if (typeof window.RPMGetStringPref === "function") {
        const val = window.RPMGetStringPref(pref);
        return typeof val === "string" ? val : fallback;
      }
    } catch {}
    return fallback;
  }

  function rpmSetAsync(pref, value) {
    try {
      if (typeof window.RPMSetPref === "function") {
        return Promise.resolve(window.RPMSetPref(pref, value));
      }
    } catch (e) {
      return Promise.reject(e);
    }
    return Promise.resolve();
  }

  function openStudioTab(tab = "newtab") {
    try {
      if (typeof window.RPMSendAsyncMessage === "function") {
        window.RPMSendAsyncMessage("ActivityStream:ContentToMain", {
          type: "LOOM_OPEN_STUDIO",
          data: { tab },
        });
      }
    } catch {}
  }

  function validateLinkHref(rawUrl) {
    const trimmed = String(rawUrl || "").trim();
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

  function rpmInt(name, fallback) {
    try {
      if (typeof window.RPMGetIntPref === "function") {
        const val = window.RPMGetIntPref(name);
        return typeof val === "number" && Number.isFinite(val) ? val : fallback;
      }
    } catch {}
    return fallback;
  }

  let pageUnloaded = false;
  const ntMediaBlobCache = new Map();
  let ntSlideshowTimer = null;
  let ntSlideshowIndex = 0;
  let ntSlideshowGalleryKey = "";
  let ntMediaReqToken = 0;
  let ntBgMediaWrap = null;
  let ntBgVideo = null;
  let ntBgVeil = null;

  function readNtWallpaperGallery() {
    try {
      const raw = rpmStr("loom.newtab.wallpaperGallery", "[]");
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

  async function getNtWallpaperBlobUrl(file, mime) {
    if (!file) {
      return "";
    }
    if (ntMediaBlobCache.has(file)) {
      return ntMediaBlobCache.get(file);
    }
    try {
      if (typeof window.RPMSendQuery !== "function") {
        return "";
      }
      const res = await window.RPMSendQuery("Loom:ReadWallpaperMedia", { file });
      if (!res?.ok || !res.bytes) {
        return "";
      }
      const url = URL.createObjectURL(
        new Blob([res.bytes], { type: res.mime || mime || "application/octet-stream" })
      );
      ntMediaBlobCache.set(file, url);
      return url;
    } catch {
      return "";
    }
  }

  function ensureNtBgMediaLayer() {
    if (ntBgMediaWrap || !document.body) {
      return;
    }
    ntBgMediaWrap = document.createElement("div");
    ntBgMediaWrap.id = "loom-nt-bg-media";
    ntBgMediaWrap.setAttribute("aria-hidden", "true");
    ntBgMediaWrap.hidden = true;

    ntBgVideo = document.createElement("video");
    ntBgVideo.className = "loom-nt-bg-video";
    ntBgVideo.muted = true;
    ntBgVideo.loop = true;
    ntBgVideo.autoplay = true;
    ntBgVideo.playsInline = true;
    ntBgVideo.hidden = true;

    ntBgVeil = document.createElement("div");
    ntBgVeil.className = "loom-nt-bg-veil";
    ntBgVeil.hidden = true;

    ntBgMediaWrap.append(ntBgVideo, ntBgVeil);
    document.body.prepend(ntBgMediaWrap);
  }

  function clearNtSlideshowTimer() {
    if (ntSlideshowTimer !== null) {
      window.clearInterval(ntSlideshowTimer);
      ntSlideshowTimer = null;
    }
  }

  function hideNtVideoLayer() {
    if (ntBgVideo) {
      try {
        ntBgVideo.pause();
        ntBgVideo.removeAttribute("src");
        ntBgVideo.hidden = true;
      } catch {}
    }
    if (ntBgVeil) {
      ntBgVeil.hidden = true;
    }
    if (ntBgMediaWrap) {
      ntBgMediaWrap.hidden = true;
    }
  }

  function applyNtGalleryItem(item) {
    ensureNtBgMediaLayer();
    const token = ++ntMediaReqToken;
    getNtWallpaperBlobUrl(item.file, item.mime).then(blobUrl => {
      if (token !== ntMediaReqToken || pageUnloaded) {
        return;
      }
      if (!blobUrl) {
        hideNtVideoLayer();
        return;
      }
      if (item.type === "video") {
        document.documentElement.style.removeProperty("--loom-nt-wallpaper");
        if (ntBgMediaWrap && ntBgVideo && ntBgVeil) {
          ntBgMediaWrap.hidden = false;
          ntBgVeil.hidden = false;
          if (ntBgVideo.src !== blobUrl) {
            ntBgVideo.src = blobUrl;
          }
          ntBgVideo.hidden = false;
          if (!document.hidden) {
            ntBgVideo.play().catch(() => {});
          }
        }
      } else {
        hideNtVideoLayer();
        document.documentElement.style.setProperty(
          "--loom-nt-wallpaper",
          `url("${blobUrl}")`
        );
      }
    });
  }

  function safeWallpaperUrl(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed || /[\x00-\x1f\x7f]/.test(trimmed)) {
      return "";
    }
    if (/^data:image\/(png|jpeg|jpg|webp|avif|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
      return trimmed.length <= 1800000 ? trimmed : "";
    }
    try {
      const parsed = new URL(trimmed);
      // CSP on about:newtab allows https: only (http: is blocked by img-src)
      if (parsed.protocol !== "https:" || !parsed.hostname) {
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

  function readQuickLinks() {
    try {
      const raw = rpmStr("loom.newtab.quickLinks", "");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const valid = [];
          for (const item of parsed) {
            if (
              !item ||
              typeof item.title !== "string" ||
              typeof item.url !== "string"
            ) {
              continue;
            }
            const title = item.title.trim();
            const href = validateLinkHref(item.url);
            if (title && href) {
              valid.push({ title, url: href });
            }
          }
          return valid;
        }
      }
    } catch {}
    return [...DEFAULT_LINKS];
  }

  function serializeAsciiSafeJson(obj) {
    return JSON.stringify(obj).replace(
      /[^\x20-\x7E]/g,
      ch => `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`
    );
  }

  function writeQuickLinks(nextLinks) {
    const prevLinks = currentLinks;
    currentLinks = nextLinks;
    renderQuickLinks(currentLinks, true);
    quickLinksWriteInFlight++;
    rpmSetAsync("loom.newtab.quickLinks", serializeAsciiSafeJson(nextLinks))
      .catch(err => {
        console.error("Loom Quick Links save failed:", err);
        currentLinks = prevLinks;
        renderQuickLinks(currentLinks, true);
      })
      .finally(() => {
        quickLinksWriteInFlight = Math.max(0, quickLinksWriteInFlight - 1);
      });
  }

  function readActiveSpace(loc) {
    try {
      const activeId = rpmStr("loom.spaces.active", "general");
      const raw = rpmStr("loom.spaces.list", "");
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) {
          const found = list.find(s => s && s.id === activeId) || list[0];
          if (found?.name) {
            return {
              name: localizeSpaceName(
                String(found.id || ""),
                String(found.name),
                loc
              ),
              color:
                typeof found.color === "string" && HEX_COLOR_RE.test(found.color)
                  ? found.color
                  : "#d4d7df",
            };
          }
        }
      }
    } catch {}
    return null;
  }

  function getGreeting(hour, userName, loc) {
    let base = msg("afternoon", {}, loc);
    if (hour >= 5 && hour < 12) {
      base = msg("morning", {}, loc);
    } else if (hour >= 12 && hour < 18) {
      base = msg("afternoon", {}, loc);
    } else if (hour >= 18 && hour < 22) {
      base = msg("evening", {}, loc);
    } else {
      base = msg("night", {}, loc);
    }
    const cleanName = userName.trim();
    return cleanName ? `${base}, ${cleanName}` : base;
  }

  function stopClockTimer() {
    if (clockTimer !== null) {
      window.clearTimeout(clockTimer);
      clockTimer = null;
    }
  }

  function scheduleNextClockTick() {
    stopClockTimer();
    if (document.hidden || document.visibilityState !== "visible") {
      return;
    }
    const { showClock, showSeconds, showGreeting } = cachedHeaderSettings;
    if (!showClock && !showGreeting) {
      return;
    }
    const nowMs = Date.now();
    const delayMs =
      showClock && showSeconds
        ? 1000 - (nowMs % 1000) + 15
        : 60000 - (nowMs % 60000) + 50;
    clockTimer = window.setTimeout(() => {
      clockTimer = null;
      if (!document.hidden && document.visibilityState === "visible") {
        safeNt("clockTick", () => {
          renderClockAndHeaderFromCache();
          scheduleNextClockTick();
        });
      }
    }, delayMs);
  }

  function formatTimer(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function hostInitial(urlStr, title) {
    try {
      const host = new URL(urlStr).hostname.replace(/^www\./, "");
      const firstHost = Array.from(host)[0];
      if (firstHost) {
        return firstHost.toUpperCase();
      }
    } catch {}
    const firstTitle = Array.from(String(title || "").trim())[0];
    return (firstTitle || "L").toUpperCase();
  }

  function createSvgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    return node;
  }

  function createApertureEmblemSvg(className, size, strokeAlpha) {
    const svg = createSvgEl("svg", {
      class: className,
      width: size,
      height: size,
      viewBox: "0 0 512 512",
      "aria-hidden": "true",
    });
    svg.append(
      createSvgEl("rect", {
        x: 20,
        y: 20,
        width: 472,
        height: 472,
        rx: 112,
        fill: "#13151b",
        stroke: `rgba(255,255,255,${strokeAlpha})`,
        "stroke-width": 10,
      }),
      createSvgEl("rect", {
        x: 112,
        y: 112,
        width: 288,
        height: 288,
        rx: 70,
        fill: "none",
        stroke: "rgba(243,245,249,0.22)",
        "stroke-width": 22,
      }),
      createSvgEl("path", {
        d: "M170 162 L170 308 C170 328 186 344 206 344 L344 344",
        fill: "none",
        stroke: "#f4f6fa",
        "stroke-width": 46,
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
      }),
      createSvgEl("path", {
        d: "M242 172 L242 268 L334 268",
        fill: "none",
        stroke: "#9aa3b2",
        "stroke-width": 24,
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        opacity: "0.6",
      }),
      createSvgEl("circle", { cx: 330, cy: 184, r: 24, fill: "#d3bfa7" })
    );
    return svg;
  }

  function createSlidersSvg() {
    const svg = createSvgEl("svg", {
      width: 13,
      height: 13,
      viewBox: "0 0 16 16",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": 1.5,
      "stroke-linecap": "round",
      "aria-hidden": "true",
    });
    svg.append(
      createSvgEl("path", { d: "M3 4.5h10M3 8h10M3 11.5h10" }),
      createSvgEl("circle", { cx: 6, cy: 4.5, r: 1.2, fill: "currentColor" }),
      createSvgEl("circle", { cx: 10.5, cy: 8, r: 1.2, fill: "currentColor" }),
      createSvgEl("circle", { cx: 7, cy: 11.5, r: 1.2, fill: "currentColor" })
    );
    return svg;
  }

  function renderQuickLinks(links, force = false) {
    if (!els?.linksList) {
      return;
    }
    const key = `${cachedHeaderSettings.locale}|${JSON.stringify(links)}`;
    if (!force && key === lastRenderedLinksKey) {
      return;
    }
    lastRenderedLinksKey = key;
    els.linksList.textContent = "";

    for (let i = 0; i < links.length; i++) {
      const item = links[i];
      const href = validateLinkHref(item.url);
      if (!href) {
        continue;
      }

      const chip = document.createElement("div");
      chip.className = "loom-nt-link-chip";

      const anchor = document.createElement("a");
      anchor.className = "loom-nt-link-a";
      anchor.href = href;
      anchor.rel = "noopener noreferrer";
      anchor.title = href;

      const badge = document.createElement("span");
      badge.className = "loom-nt-link-badge";

      const fallbackGlyph = document.createElement("span");
      fallbackGlyph.className = "loom-nt-link-glyph";
      fallbackGlyph.textContent = hostInitial(href, item.title);
      badge.appendChild(fallbackGlyph);

      try {
        const parsedUrl = new URL(href);
        const host = parsedUrl.hostname;
        if (
          (parsedUrl.protocol === "https:" || parsedUrl.protocol === "http:") &&
          host &&
          host !== "localhost" &&
          !/^(\d{1,3}\.){3}\d{1,3}$/.test(host) &&
          rpmBool("loom.newtab.externalFavicons", true)
        ) {
          const favImg = document.createElement("img");
          favImg.className = "loom-nt-link-favicon";
          favImg.alt = "";
          favImg.width = 28;
          favImg.height = 28;
          favImg.decoding = "async";
          favImg.loading = "lazy";
          favImg.referrerPolicy = "no-referrer";
          favImg.addEventListener("load", () => {
            if (favImg.naturalWidth >= 16) {
              favImg.classList.add("is-loaded");
              fallbackGlyph.hidden = true;
            } else {
              favImg.remove();
            }
          });
          favImg.addEventListener("error", () => {
            favImg.remove();
          });
          favImg.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(
            host
          )}&sz=64`;
          badge.appendChild(favImg);
        }
      } catch {}

      const text = document.createElement("span");
      text.className = "loom-nt-link-title";
      text.textContent = item.title;

      anchor.append(badge, text);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "loom-nt-link-del";
      delBtn.title = msg("removeLink");
      delBtn.setAttribute(
        "aria-label",
        msg("removeLinkAria", { title: item.title })
      );
      delBtn.textContent = "×";
      delBtn.addEventListener("click", e => {
        e.preventDefault();
        e.stopPropagation();
        const next = currentLinks.filter((_, idx) => idx !== i);
        writeQuickLinks(next);
      });

      chip.append(anchor, delBtn);
      els.linksList.appendChild(chip);
    }

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "loom-nt-link-add";
    addBtn.title = msg("addLinkTitle");
    const addTile = document.createElement("span");
    addTile.className = "loom-nt-link-add-tile";
    addTile.setAttribute("aria-hidden", "true");
    addTile.textContent = "+";
    const addLabel = document.createElement("span");
    addLabel.className = "loom-nt-link-title";
    addLabel.textContent = msg("addLinkBtn").replace(/^\+\s*/, "");
    addBtn.append(addTile, addLabel);
    addBtn.addEventListener("click", () => {
      els.addForm.hidden = !els.addForm.hidden;
      els.addUrlInput.setCustomValidity("");
      if (!els.addForm.hidden) {
        els.addTitleInput.focus();
      }
    });
    els.linksList.appendChild(addBtn);
  }

  function renderClockAndHeaderFromCache() {
    if (!els) {
      return;
    }
    const {
      locale,
      showClock,
      clock24h,
      showSeconds,
      clockStyle,
      clockSize,
      showGreeting,
      userName,
      customNote,
      showSpaceBadge,
      spacesEnabled,
      activeSpace,
    } = cachedHeaderSettings;

    const now = new Date();
    const h24 = now.getHours();
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");

    els.timeEl.setAttribute("data-style", clockStyle);
    els.timeEl.setAttribute("data-size", clockSize);

    if (showClock) {
      els.timeEl.hidden = false;
      if (clock24h) {
        els.timeHH.textContent = String(h24).padStart(2, "0");
        els.timeMM.textContent = mm;
        els.timeAmPm.hidden = true;
      } else {
        const suffix = h24 >= 12 ? "PM" : "AM";
        const h12 = h24 % 12 || 12;
        els.timeHH.textContent = String(h12).padStart(2, "0");
        els.timeMM.textContent = mm;
        els.timeAmPm.textContent = suffix;
        els.timeAmPm.hidden = false;
      }
      if (showSeconds) {
        els.timeSS.textContent = `:${ss}`;
        els.timeSS.hidden = false;
      } else {
        els.timeSS.hidden = true;
      }
      els.wordmarkEl.hidden = true;
    } else {
      els.timeEl.hidden = true;
      els.wordmarkEl.hidden = false;
    }

    let dateStr = "";
    try {
      dateStr = now.toLocaleDateString(msg("dateLocale", {}, locale), {
        weekday: "long",
        day: "numeric",
        month: "long",
      });
    } catch {
      dateStr = now.toDateString();
    }

    if (showGreeting) {
      els.sublineEl.hidden = false;
      els.greetingSpan.hidden = false;
      els.greetingSpan.textContent = getGreeting(h24, userName, locale);
      els.subSep.hidden = false;
      els.dateSpan.textContent = dateStr;
    } else if (showClock) {
      els.sublineEl.hidden = false;
      els.greetingSpan.hidden = true;
      els.subSep.hidden = true;
      els.dateSpan.textContent = dateStr;
    } else {
      els.sublineEl.hidden = true;
    }

    if (customNote) {
      els.noteEl.hidden = false;
      els.noteEl.textContent = customNote;
    } else {
      els.noteEl.hidden = true;
    }

    if (spacesEnabled && showSpaceBadge && activeSpace) {
      els.spacePill.hidden = false;
      els.spaceDot.style.backgroundColor = activeSpace.color;
      els.spaceName.textContent = activeSpace.name;
    } else {
      els.spacePill.hidden = true;
    }
  }

  function applyLocalizedNewTabLabels() {
    if (!els) {
      return;
    }
    els.spacePill.title = msg("customizeSpaces");
    els.addTitleInput.placeholder = msg("titlePh");
    els.addUrlInput.placeholder = msg("urlPh");
    els.addSaveBtn.textContent = msg("save");
    els.addCancelBtn.textContent = msg("cancel");
    els.scratchTitle.textContent = msg("scratchTitle");
    els.scratchClearBtn.textContent = msg("scratchClearBtn");
    els.scratchArea.placeholder = msg("scratchPh");
    if (scratchState === "auto") {
      els.scratchStatus.textContent = msg("scratchAuto");
    } else if (scratchState === "saving") {
      els.scratchStatus.textContent = msg("scratchSaving");
    } else if (scratchState === "saved") {
      els.scratchStatus.textContent = msg("scratchSaved");
    } else if (scratchState === "cleared") {
      els.scratchStatus.textContent = msg("scratchCleared");
    } else if (scratchState === "error") {
      els.scratchStatus.textContent = msg("scratchError");
    }
    els.timerTitle.textContent = msg("timerTitle");
    els.timerToggleBtn.textContent = focusRunning
      ? msg("timerPause")
      : msg("timerStart");
    els.timerResetBtn.textContent = msg("timerReset");
    if (focusFinished) {
      els.timerDisplay.textContent = msg("timerDone");
    }
    els.presetBtns.forEach(({ btn, mins }) => {
      btn.textContent = msg("timerUnit", { m: mins });
    });
    els.customizeLabel.textContent = msg("customizeBtn");
  }

  function readWinterNewTabOptions() {
    return {
      ornaments: rpmBool("loom.winter.ornaments", true),
      ornamentStyle: rpmStr("loom.winter.ornamentStyle", "classic"),
      ornamentLength: rpmStr("loom.winter.ornamentLength", "medium"),
      snowDensity: rpmStr("loom.winter.snowDensity", "normal"),
      snowAccumulation: rpmStr("loom.winter.snowAccumulation", "fast"),
      reindeer: rpmBool("loom.winter.reindeer", true),
      interactive: rpmBool("loom.winter.interactive", true),
      aurora: rpmBool("loom.winter.aurora", true),
      cursorTrail: rpmBool("loom.winter.cursorTrail", true),
      snowmanStyle: rpmStr("loom.winter.snowmanStyle", "classic"),
    };
  }

  function destroyNewTabPack(packId) {
    const ctrl = activeNtPackControllers.get(packId);
    if (ctrl) {
      try {
        ctrl.destroy?.();
      } catch {}
      activeNtPackControllers.delete(packId);
    }
    const ui = activeNtPackUi.get(packId);
    if (ui) {
      for (const node of [ui.toggleBtn, ui.blizzardBtn, ui.hintEl]) {
        try {
          node?.remove();
        } catch {}
      }
      activeNtPackUi.delete(packId);
    }
    for (const attr of activeNtPackAttrs.get(packId) || []) {
      try {
        document.documentElement.removeAttribute(attr);
      } catch {}
    }
    activeNtPackAttrs.delete(packId);
  }

  function destroyAllNewTabPacks() {
    for (const pid of Array.from(activeNtPackControllers.keys())) {
      destroyNewTabPack(pid);
    }
    for (const pid of Array.from(activeNtPackUi.keys())) {
      destroyNewTabPack(pid);
    }
    for (const link of Array.from(
      document.querySelectorAll('link[data-loom-pack="newtab"]')
    )) {
      try {
        link.remove();
      } catch {}
    }
  }

  function applyNewTabPackOptions(packs) {
    const opts = readWinterNewTabOptions();
    const isTr = resolveLocale() === "tr";
    for (const pack of packs) {
      const qt = pack.modules?.newtab?.quickToggle;
      const modePref = qt?.pref || "loom.ui.winterMode";
      const enabled = rpmBool(modePref, true);
      const ctrl = activeNtPackControllers.get(pack.id);
      if (ctrl) {
        try {
          ctrl.setOptions?.(opts);
          ctrl.setEnabled?.(enabled);
          if (!document.hidden && document.visibilityState === "visible") {
            ctrl.resume?.();
          }
        } catch {}
      }
      const ui = activeNtPackUi.get(pack.id);
      if (ui) {
        if (ui.toggleBtn) {
          ui.toggleBtn.classList.toggle("is-active", enabled);
          ui.toggleBtn.setAttribute("aria-pressed", String(enabled));
          ui.toggleBtn.title = isTr ? "Kış Modu" : "Winter Mode";
        }
        if (ui.blizzardBtn) {
          ui.blizzardBtn.hidden = !enabled;
          ui.blizzardBtn.title = isTr ? "Kar Fırtınası" : "Snow Blizzard";
        }
      }
      if (pack.id === "edap.winter-edition-2026" || pack.preferences?.namespace === "loom.winter.") {
        document.documentElement.setAttribute(
          "data-loom-winter",
          enabled ? "true" : "false"
        );
        document.documentElement.setAttribute(
          "data-loom-winter-aurora",
          opts.aurora ? "true" : "false"
        );
        document.documentElement.setAttribute(
          "data-loom-winter-ornaments",
          opts.ornaments ? "true" : "false"
        );
        document.documentElement.setAttribute(
          "data-loom-winter-style",
          opts.ornamentStyle || "classic"
        );
      }
    }
  }

  async function syncNewTabPacks(packs) {
    if (pageUnloaded) {
      return;
    }
    const activeIds = new Set(packs.map(p => p.id));

    for (const pid of Array.from(activeNtPackControllers.keys())) {
      if (!activeIds.has(pid)) {
        destroyNewTabPack(pid);
      }
    }
    for (const pid of Array.from(activeNtPackUi.keys())) {
      if (!activeIds.has(pid)) {
        destroyNewTabPack(pid);
      }
    }

    // Sync dynamic newtab stylesheets
    const desiredCss = new Set();
    for (const pack of packs) {
      for (const href of pack.styles?.newtab || []) {
        desiredCss.add(href);
      }
    }
    for (const link of Array.from(
      document.querySelectorAll('link[data-loom-pack="newtab"]')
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
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      link.setAttribute("data-loom-pack", "newtab");
      head.appendChild(link);
    }

    // Load & mount dynamic newtab effect controllers
    const footer = document.getElementById("loom-nt-footer");
    const customizeBtn = document.getElementById("loom-nt-customize-btn");
    for (const pack of packs) {
      activeNtPackAttrs.set(
        pack.id,
        Array.isArray(pack.uninstall?.removeRootAttributes)
          ? pack.uninstall.removeRootAttributes
          : []
      );

      const modSpec = pack.modules?.newtab;
      if (!modSpec?.entryUri || activeNtPackControllers.has(pack.id)) {
        continue;
      }

      try {
        const mod = await import(modSpec.entryUri);
        if (pageUnloaded || !readRuntimePacks().some(p => p.id === pack.id)) {
          continue;
        }
        const factory = mod[modSpec.export || "createWinterModeController"];
        if (typeof factory !== "function") {
          continue;
        }

        const hintEl = document.createElement("div");
        hintEl.id = "loom-winter-hint";
        hintEl.className = "loom-winter-hint";
        hintEl.hidden = true;
        document.body.appendChild(hintEl);

        const ctrl = factory(hintEl);
        activeNtPackControllers.set(pack.id, ctrl);

        let toggleBtn = null;
        let blizzardBtn = null;
        if (footer) {
          const qtPref = modSpec.quickToggle?.pref || "loom.ui.winterMode";
          toggleBtn = document.createElement("button");
          toggleBtn.id = "loom-nt-winter-btn";
          toggleBtn.type = "button";
          toggleBtn.className = "loom-nt-winter-btn";
          if (typeof mod.createSnowflakeSvg === "function") {
            toggleBtn.appendChild(mod.createSnowflakeSvg());
          } else {
            toggleBtn.textContent = "❄️";
          }
          toggleBtn.addEventListener("click", () => {
            const cur = rpmBool(qtPref, true);
            try {
              if (typeof window.RPMSetPref === "function") {
                window.RPMSetPref(qtPref, !cur);
              }
            } catch {}
            applyNewTabPackOptions(readRuntimePacks());
          });

          blizzardBtn = document.createElement("button");
          blizzardBtn.id = "loom-nt-blizzard-btn";
          blizzardBtn.type = "button";
          blizzardBtn.className = "loom-nt-winter-btn is-blizzard";
          blizzardBtn.textContent = "🌨️";
          blizzardBtn.addEventListener("click", () => {
            try {
              ctrl.triggerBlizzard?.();
            } catch {}
          });

          if (customizeBtn && customizeBtn.parentElement === footer) {
            footer.insertBefore(toggleBtn, customizeBtn);
            footer.insertBefore(blizzardBtn, customizeBtn);
          } else {
            footer.append(toggleBtn, blizzardBtn);
          }
        }

        activeNtPackUi.set(pack.id, { toggleBtn, blizzardBtn, hintEl });
      } catch (err) {
        console.error(`[LoomPack:newtab:${pack.id}]`, err);
      }
    }

    applyNewTabPackOptions(packs);
  }

  function syncSettings() {
    syncScheduled = false;
    safeNt("syncSettings", () => {
      if (!els) {
        return;
      }
      const runtimePacks = readRuntimePacks();
      const locale = resolveLocale();
      const rawMood = rpmStr("loom.ui.mood", "obsidian");
      const rawAccent = rpmStr("loom.ui.accent", "mono");
      const rawLayout = rpmStr("loom.newtab.layout", "centered").trim().toLowerCase();
      const rawSearchStyle = rpmStr("loom.newtab.searchStyle", "rounded").trim().toLowerCase();
      const rawBackdrop = rpmStr("loom.newtab.backdrop", "vignette").trim().toLowerCase();
      const rawClockStyle = rpmStr("loom.newtab.clockStyle", "minimal").trim().toLowerCase();
      const rawClockSize = rpmStr("loom.newtab.clockSize", "normal").trim().toLowerCase();

      const mood = normalizeMoodId(rawMood);
      const accent = normalizeAccentId(rawAccent);
      const layout = VALID_LAYOUTS.has(rawLayout) ? rawLayout : "centered";
      const searchStyle = VALID_SEARCH_STYLES.has(rawSearchStyle)
        ? rawSearchStyle
        : "rounded";
      const backdrop = VALID_BACKDROPS.has(rawBackdrop) ? rawBackdrop : "vignette";
      const clockStyle = VALID_CLOCK_STYLES.has(rawClockStyle)
        ? rawClockStyle
        : "minimal";
      const clockSize = VALID_CLOCK_SIZES.has(rawClockSize)
        ? rawClockSize
        : "normal";
      const wallpaperUrl = safeWallpaperUrl(rpmStr("loom.newtab.wallpaperUrl", ""));

      const spacesEnabled = rpmBool("loom.features.spaces.enabled", true);
      const showSpaceBadge = rpmBool("loom.newtab.showSpaceBadge", true);

      cachedHeaderSettings = {
        locale,
        showClock: rpmBool("loom.newtab.showClock", true),
        clock24h: rpmBool("loom.newtab.clock24h", true),
        showSeconds: rpmBool("loom.newtab.showSeconds", false),
        clockStyle,
        clockSize,
        showGreeting: rpmBool("loom.newtab.showGreeting", true),
        userName: rpmStr("loom.newtab.userName", ""),
        customNote: rpmStr("loom.newtab.customNote", "").trim(),
        showSpaceBadge,
        spacesEnabled,
        activeSpace:
          spacesEnabled && showSpaceBadge ? readActiveSpace(locale) : null,
      };

      document.documentElement.setAttribute("data-loom-mood", mood);
      document.documentElement.setAttribute("data-loom-accent", accent);
      const perfMode = normalizePerfMode(rpmStr("loom.perf.mode", "normal"));
      document.documentElement.setAttribute("data-loom-perf", perfMode);
      document.documentElement.setAttribute(
        "data-loom-reduce-motion",
        String(rpmBool("loom.perf.reduceMotion", false))
      );
      document.documentElement.setAttribute(
        "data-loom-perf-blur",
        String(rpmBool("loom.perf.blur", true))
      );
      document.documentElement.setAttribute(
        "data-loom-perf-shadows",
        String(rpmBool("loom.perf.shadows", true))
      );
      document.documentElement.setAttribute(
        "data-loom-perf-anim",
        String(rpmBool("loom.perf.animations", true))
      );
      document.documentElement.setAttribute(
        "data-loom-perf-preview-anim",
        String(rpmBool("loom.perf.tabPreviewAnim", true))
      );
      const ntGallery = readNtWallpaperGallery();
      const ntActiveWallId = rpmStr("loom.newtab.wallpaperActiveId", "");
      const ntWallInterval = Math.max(0, rpmInt("loom.newtab.wallpaperInterval", 0));
      const hasCustomMedia = Boolean(ntGallery.length > 0 || wallpaperUrl);
      const effectiveBackdrop =
        backdrop === "custom" && !hasCustomMedia ? "vignette" : backdrop;

      document.documentElement.setAttribute("data-loom-nt-layout", layout);
      document.documentElement.setAttribute("data-loom-nt-search-style", searchStyle);
      document.documentElement.setAttribute("data-loom-nt-backdrop", effectiveBackdrop);

      if (effectiveBackdrop === "custom" && ntGallery.length > 0) {
        const galleryKey = `${ntGallery.map(g => g.id).join(",")}|${ntActiveWallId}|${ntWallInterval}`;
        if (galleryKey !== ntSlideshowGalleryKey) {
          ntSlideshowGalleryKey = galleryKey;
          const idx = ntGallery.findIndex(g => g.id === ntActiveWallId);
          ntSlideshowIndex = idx >= 0 ? idx : 0;
          applyNtGalleryItem(ntGallery[ntSlideshowIndex]);
          clearNtSlideshowTimer();
          if (ntWallInterval > 0 && ntGallery.length >= 2) {
            ntSlideshowTimer = window.setInterval(() => {
              if (document.hidden || pageUnloaded) {
                return;
              }
              const latest = readNtWallpaperGallery();
              if (latest.length < 2) {
                clearNtSlideshowTimer();
                return;
              }
              ntSlideshowIndex = (ntSlideshowIndex + 1) % latest.length;
              applyNtGalleryItem(latest[ntSlideshowIndex]);
            }, ntWallInterval * 1000);
          }
        }
      } else if (effectiveBackdrop === "custom" && wallpaperUrl) {
        ntSlideshowGalleryKey = "";
        clearNtSlideshowTimer();
        hideNtVideoLayer();
        document.documentElement.style.setProperty(
          "--loom-nt-wallpaper",
          `url("${wallpaperUrl}")`
        );
      } else {
        ntSlideshowGalleryKey = "";
        clearNtSlideshowTimer();
        hideNtVideoLayer();
        document.documentElement.style.removeProperty("--loom-nt-wallpaper");
      }

      const showSearch = rpmBool("loom.newtab.showSearch", true);
      document.documentElement.setAttribute(
        "data-loom-nt-search",
        String(showSearch)
      );

      const showQuickLinks = rpmBool("loom.newtab.showQuickLinks", true);
      const showScratchpad = rpmBool("loom.newtab.showScratchpad", true);
      const showFocusTimer = rpmBool("loom.newtab.showFocusTimer", true);
      const showBrandFooter = rpmBool("loom.newtab.showBrandFooter", true);

      applyLocalizedNewTabLabels();

      els.linksWrap.hidden = !showQuickLinks;
      if (showQuickLinks) {
        if (quickLinksWriteInFlight === 0) {
          currentLinks = readQuickLinks();
        }
        renderQuickLinks(currentLinks);
      }

      els.scratchCard.hidden = !showScratchpad;
      els.timerCard.hidden = !showFocusTimer;

      const visibleCards = (showScratchpad ? 1 : 0) + (showFocusTimer ? 1 : 0);
      els.widgetsGrid.hidden = visibleCards === 0;
      els.widgetsGrid.setAttribute("data-cols", String(visibleCards));
      els.workspace.hidden = !showQuickLinks && visibleCards === 0;
      els.brandCenter.hidden = !showBrandFooter;

      document.documentElement.setAttribute(
        "data-loom-nt-widgets",
        String(visibleCards)
      );
      document.documentElement.setAttribute(
        "data-loom-nt-has-clock",
        String(cachedHeaderSettings.showClock)
      );

      renderClockAndHeaderFromCache();
      scheduleNextClockTick();
      if (els.syncScratchFromPref) {
        els.syncScratchFromPref();
      }
      syncNewTabPacks(runtimePacks).catch(() => {});
    });
  }

  function scheduleSyncSettings() {
    if (!syncScheduled) {
      syncScheduled = true;
      window.queueMicrotask(syncSettings);
    }
  }

  function buildUI() {
    if (document.getElementById("loom-nt-hero")) {
      return;
    }

    cachedHeaderSettings.locale = resolveLocale();

    // 1. Hero Block (centered in normal flow — zero fixed-position collisions)
    const spaceDot = document.createElement("span");
    spaceDot.className = "loom-nt-space-dot";
    const spaceName = document.createElement("span");
    const spacePill = document.createElement("button");
    spacePill.id = "loom-nt-space-pill";
    spacePill.type = "button";
    spacePill.title = msg("customizeSpaces");
    spacePill.append(spaceDot, spaceName);
    spacePill.addEventListener("click", () => openStudioTab("spaces"));

    const timeHH = document.createElement("span");
    timeHH.className = "loom-nt-time-hh";
    const timeColon = document.createElement("span");
    timeColon.className = "loom-nt-time-colon";
    timeColon.textContent = ":";
    const timeMM = document.createElement("span");
    timeMM.className = "loom-nt-time-mm";
    const timeSS = document.createElement("span");
    timeSS.className = "loom-nt-time-ss";
    timeSS.hidden = true;
    const timeAmPm = document.createElement("span");
    timeAmPm.className = "loom-nt-time-ampm";
    timeAmPm.hidden = true;

    const timeEl = document.createElement("div");
    timeEl.id = "loom-nt-time";
    timeEl.append(timeHH, timeColon, timeMM, timeSS, timeAmPm);

    const wordmarkEl = document.createElement("div");
    wordmarkEl.id = "loom-nt-wordmark";
    const wordmarkText = document.createElement("span");
    wordmarkText.textContent = "Loom";
    wordmarkEl.append(
      createApertureEmblemSvg("loom-nt-emblem", 28, "0.14"),
      wordmarkText
    );
    wordmarkEl.hidden = true;

    const greetingSpan = document.createElement("span");
    greetingSpan.className = "loom-nt-greeting";
    const subSep = document.createElement("span");
    subSep.className = "loom-nt-sub-sep";
    subSep.textContent = "·";
    const dateSpan = document.createElement("span");
    dateSpan.className = "loom-nt-date";

    const sublineEl = document.createElement("div");
    sublineEl.id = "loom-nt-subline";
    sublineEl.append(greetingSpan, subSep, dateSpan);

    const noteEl = document.createElement("div");
    noteEl.id = "loom-nt-note";
    noteEl.hidden = true;

    const hero = document.createElement("header");
    hero.id = "loom-nt-hero";
    hero.append(spacePill, timeEl, wordmarkEl, sublineEl, noteEl);

    const rootEl = document.getElementById("root");
    if (rootEl && rootEl.parentNode === document.body) {
      document.body.insertBefore(hero, rootEl);
    } else {
      document.body.prepend(hero);
    }

    // 2. Bespoke Loom Workspace (Quick Links + Custom Widgets)
    const linksList = document.createElement("div");
    linksList.className = "loom-nt-links-list";

    const addTitleInput = document.createElement("input");
    addTitleInput.type = "text";
    addTitleInput.className = "loom-nt-input";
    addTitleInput.maxLength = 60;
    addTitleInput.placeholder = msg("titlePh");

    const addUrlInput = document.createElement("input");
    addUrlInput.type = "text";
    addUrlInput.className = "loom-nt-input";
    addUrlInput.maxLength = 512;
    addUrlInput.placeholder = msg("urlPh");
    addUrlInput.addEventListener("input", () => {
      addUrlInput.setCustomValidity("");
    });

    const addSaveBtn = document.createElement("button");
    addSaveBtn.type = "submit";
    addSaveBtn.className = "loom-nt-btn loom-nt-btn-primary";
    addSaveBtn.textContent = msg("save");

    const addCancelBtn = document.createElement("button");
    addCancelBtn.type = "button";
    addCancelBtn.className = "loom-nt-btn";
    addCancelBtn.textContent = msg("cancel");

    const addForm = document.createElement("form");
    addForm.className = "loom-nt-link-form";
    addForm.hidden = true;
    addForm.append(addTitleInput, addUrlInput, addSaveBtn, addCancelBtn);

    addCancelBtn.addEventListener("click", () => {
      addForm.hidden = true;
      addTitleInput.value = "";
      addUrlInput.value = "";
      addUrlInput.setCustomValidity("");
    });

    addForm.addEventListener("submit", e => {
      e.preventDefault();
      const title = addTitleInput.value.trim();
      const rawUrl = addUrlInput.value.trim();
      if (!title || !rawUrl) {
        return;
      }
      const validHref = validateLinkHref(rawUrl);
      if (!validHref) {
        addUrlInput.setCustomValidity(msg("invalidUrl"));
        addUrlInput.reportValidity();
        return;
      }
      const next = [...currentLinks, { title, url: validHref }];
      writeQuickLinks(next);
      addTitleInput.value = "";
      addUrlInput.value = "";
      addUrlInput.setCustomValidity("");
      addForm.hidden = true;
    });

    const linksWrap = document.createElement("div");
    linksWrap.id = "loom-nt-links";
    linksWrap.append(linksList, addForm);

    // Widget A: Scratchpad (Auto-saved with flush on blur/hide/pagehide)
    const scratchStatus = document.createElement("span");
    scratchStatus.className = "loom-nt-card-meta";
    scratchStatus.textContent = msg("scratchAuto");

    const scratchClearBtn = document.createElement("button");
    scratchClearBtn.type = "button";
    scratchClearBtn.className = "loom-nt-mini-ghost";
    scratchClearBtn.textContent = msg("scratchClearBtn");
    scratchClearBtn.hidden = true;

    const scratchHeadRight = document.createElement("div");
    scratchHeadRight.className = "loom-nt-card-head-right";
    scratchHeadRight.append(scratchStatus, scratchClearBtn);

    const scratchHead = document.createElement("div");
    scratchHead.className = "loom-nt-card-head";
    const scratchTitleWrap = document.createElement("span");
    scratchTitleWrap.className = "loom-nt-card-title-wrap";
    const scratchDot = document.createElement("span");
    scratchDot.className = "loom-nt-card-dot";
    scratchDot.setAttribute("aria-hidden", "true");
    const scratchTitle = document.createElement("span");
    scratchTitle.textContent = msg("scratchTitle");
    scratchTitleWrap.append(scratchDot, scratchTitle);
    scratchHead.append(scratchTitleWrap, scratchHeadRight);

    const scratchArea = document.createElement("textarea");
    scratchArea.id = "loom-nt-notes-area";
    scratchArea.placeholder = msg("scratchPh");
    const readInitialScratch = () => {
      const prefVal = rpmStr("loom.newtab.scratchpad", "");
      let lsVal = "";
      let lsSynced = false;
      try {
        lsVal = window.localStorage.getItem(SCRATCH_KEY) || "";
        lsSynced = window.localStorage.getItem(SCRATCH_SYNCED_KEY) === "1";
      } catch {}
      if (prefVal) {
        try {
          if (lsVal !== prefVal) {
            window.localStorage.setItem(SCRATCH_KEY, prefVal);
          }
          if (!lsSynced) {
            window.localStorage.setItem(SCRATCH_SYNCED_KEY, "1");
          }
        } catch {}
        return prefVal;
      }
      if (lsSynced) {
        try {
          if (lsVal) {
            window.localStorage.removeItem(SCRATCH_KEY);
          }
        } catch {}
        return "";
      }
      if (lsVal) {
        rpmSetAsync("loom.newtab.scratchpad", lsVal.slice(0, 32000))
          .then(() => {
            try {
              window.localStorage.setItem(SCRATCH_SYNCED_KEY, "1");
            } catch {}
          })
          .catch(() => {});
      }
      return lsVal;
    };
    scratchArea.value = readInitialScratch();
    scratchClearBtn.hidden = !scratchArea.value.trim();

    const syncScratchFromPref = () => {
      if (scratchDirty || document.activeElement === scratchArea) {
        return;
      }
      const prefVal = rpmStr("loom.newtab.scratchpad", "");
      let lsSynced = false;
      try {
        lsSynced = window.localStorage.getItem(SCRATCH_SYNCED_KEY) === "1";
      } catch {}
      if (prefVal) {
        if (prefVal !== scratchArea.value) {
          scratchArea.value = prefVal;
          scratchClearBtn.hidden = !prefVal.trim();
          scratchState = "saved";
          scratchStatus.textContent = msg("scratchSaved");
        }
        try {
          if ((window.localStorage.getItem(SCRATCH_KEY) || "") !== prefVal) {
            window.localStorage.setItem(SCRATCH_KEY, prefVal);
          }
          if (!lsSynced) {
            window.localStorage.setItem(SCRATCH_SYNCED_KEY, "1");
          }
        } catch {}
      } else if (lsSynced && scratchArea.value !== "") {
        scratchArea.value = "";
        scratchClearBtn.hidden = true;
        scratchState = "auto";
        scratchStatus.textContent = msg("scratchAuto");
        try {
          window.localStorage.removeItem(SCRATCH_KEY);
        } catch {}
      }
    };

    const flushScratchpad = () => {
      if (scratchSaveTimer !== null) {
        window.clearTimeout(scratchSaveTimer);
        scratchSaveTimer = null;
      }
      if (!scratchDirty) {
        return;
      }
      scratchDirty = false;
      try {
        window.localStorage.setItem(SCRATCH_KEY, scratchArea.value);
        rpmSetAsync("loom.newtab.scratchpad", scratchArea.value.slice(0, 32000))
          .then(() => {
            try {
              window.localStorage.setItem(SCRATCH_SYNCED_KEY, "1");
            } catch {}
          })
          .catch(() => {});
        scratchState = "saved";
        scratchStatus.textContent = msg("scratchSaved");
      } catch {
        scratchState = "error";
        scratchStatus.textContent = msg("scratchError");
      }
    };

    scratchClearBtn.addEventListener("click", () => {
      if (scratchSaveTimer !== null) {
        window.clearTimeout(scratchSaveTimer);
        scratchSaveTimer = null;
      }
      scratchDirty = false;
      scratchArea.value = "";
      scratchClearBtn.hidden = true;
      try {
        window.localStorage.removeItem(SCRATCH_KEY);
        window.localStorage.setItem(SCRATCH_SYNCED_KEY, "1");
        rpmSetAsync("loom.newtab.scratchpad", "").catch(() => {});
        scratchState = "cleared";
        scratchStatus.textContent = msg("scratchCleared");
      } catch {
        scratchState = "error";
        scratchStatus.textContent = msg("scratchError");
      }
      scratchArea.focus();
    });

    scratchArea.addEventListener("input", () => {
      scratchDirty = true;
      scratchClearBtn.hidden = !scratchArea.value.trim();
      scratchState = "saving";
      scratchStatus.textContent = msg("scratchSaving");
      if (scratchSaveTimer !== null) {
        window.clearTimeout(scratchSaveTimer);
      }
      scratchSaveTimer = window.setTimeout(flushScratchpad, 260);
    });
    scratchArea.addEventListener("blur", flushScratchpad);

    const scratchCard = document.createElement("article");
    scratchCard.id = "loom-nt-scratchpad";
    scratchCard.className = "loom-nt-card";
    scratchCard.append(scratchHead, scratchArea);

    // Widget B: Focus Timer (Wall-clock accurate, circular SVG progress ring)
    const timerHead = document.createElement("div");
    timerHead.className = "loom-nt-card-head";
    const timerTitleWrap = document.createElement("span");
    timerTitleWrap.className = "loom-nt-card-title-wrap";
    const timerDot = document.createElement("span");
    timerDot.className = "loom-nt-card-dot";
    timerDot.setAttribute("aria-hidden", "true");
    const timerTitle = document.createElement("span");
    timerTitle.textContent = msg("timerTitle");
    timerTitleWrap.append(timerDot, timerTitle);

    const presetsWrap = document.createElement("div");
    presetsWrap.className = "loom-nt-timer-presets";

    const RING_CIRC = 2 * Math.PI * 37;
    const ringSvg = createSvgEl("svg", {
      class: "loom-nt-timer-ring-svg",
      width: "88",
      height: "88",
      viewBox: "0 0 88 88",
      "aria-hidden": "true",
    });
    ringSvg.append(
      createSvgEl("circle", {
        class: "loom-nt-timer-ring-track",
        cx: "44",
        cy: "44",
        r: "37",
        fill: "none",
        "stroke-width": "4.5",
      })
    );
    const ringArc = createSvgEl("circle", {
      class: "loom-nt-timer-ring-arc",
      cx: "44",
      cy: "44",
      r: "37",
      fill: "none",
      "stroke-width": "4.5",
      "stroke-linecap": "round",
      "stroke-dasharray": RING_CIRC.toFixed(2),
      "stroke-dashoffset": RING_CIRC.toFixed(2),
    });
    ringSvg.append(ringArc);

    const timerDisplay = document.createElement("div");
    timerDisplay.className = "loom-nt-timer-display";
    timerDisplay.textContent = formatTimer(focusRemainingSec);

    const timerRingWrap = document.createElement("div");
    timerRingWrap.className = "loom-nt-timer-ring";
    timerRingWrap.append(ringSvg, timerDisplay);

    const updateTimerProgress = () => {
      const ratio =
        focusDurationSec > 0
          ? Math.max(0, Math.min(1, 1 - focusRemainingSec / focusDurationSec))
          : 0;
      const offset = RING_CIRC * (1 - ratio);
      ringArc.setAttribute("stroke-dashoffset", offset.toFixed(2));
    };

    const timerToggleBtn = document.createElement("button");
    timerToggleBtn.type = "button";
    timerToggleBtn.className = "loom-nt-btn loom-nt-btn-primary";
    timerToggleBtn.textContent = msg("timerStart");

    const timerResetBtn = document.createElement("button");
    timerResetBtn.type = "button";
    timerResetBtn.className = "loom-nt-btn";
    timerResetBtn.textContent = msg("timerReset");

    const clearFocusInterval = () => {
      if (focusInterval !== null) {
        window.clearInterval(focusInterval);
        focusInterval = null;
      }
    };

    const stopTimer = () => {
      if (focusRunning && focusEndAt > 0) {
        focusRemainingSec = Math.max(
          0,
          Math.ceil((focusEndAt - Date.now()) / 1000)
        );
      }
      focusRunning = false;
      focusEndAt = 0;
      clearFocusInterval();
      timerToggleBtn.textContent = msg("timerStart");
    };

    const syncRunningFocusTick = () => {
      safeNt("focusTick", () => {
        if (!focusRunning || focusEndAt <= 0) {
          return;
        }
        focusRemainingSec = Math.max(
          0,
          Math.ceil((focusEndAt - Date.now()) / 1000)
        );
        timerDisplay.textContent = formatTimer(focusRemainingSec);
        updateTimerProgress();
        if (focusRemainingSec === 0) {
          stopTimer();
          focusFinished = true;
          timerDisplay.textContent = msg("timerDone");
        }
      });
    };

    const armFocusInterval = () => {
      clearFocusInterval();
      if (!focusRunning || document.hidden || document.visibilityState !== "visible") {
        return;
      }
      syncRunningFocusTick();
      if (focusRunning) {
        focusInterval = window.setInterval(syncRunningFocusTick, 500);
      }
    };

    const presetBtns = [25, 15, 5].map(mins => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `loom-nt-preset${mins === 25 ? " is-active" : ""}`;
      b.textContent = msg("timerUnit", { m: mins });
      b.addEventListener("click", () => {
        stopTimer();
        focusFinished = false;
        focusDurationSec = mins * 60;
        focusRemainingSec = focusDurationSec;
        timerDisplay.textContent = formatTimer(focusRemainingSec);
        updateTimerProgress();
        for (const other of presetBtns) {
          other.btn.classList.toggle("is-active", other.btn === b);
        }
      });
      presetsWrap.appendChild(b);
      return { btn: b, mins };
    });

    timerToggleBtn.addEventListener("click", () => {
      if (focusRunning) {
        stopTimer();
        return;
      }
      if (focusRemainingSec <= 0) {
        focusRemainingSec = focusDurationSec;
      }
      focusFinished = false;
      focusRunning = true;
      focusEndAt = Date.now() + focusRemainingSec * 1000;
      timerToggleBtn.textContent = msg("timerPause");
      armFocusInterval();
    });

    timerResetBtn.addEventListener("click", () => {
      stopTimer();
      focusFinished = false;
      focusRemainingSec = focusDurationSec;
      timerDisplay.textContent = formatTimer(focusRemainingSec);
      updateTimerProgress();
    });

    timerHead.append(timerTitleWrap, presetsWrap);

    const timerControls = document.createElement("div");
    timerControls.className = "loom-nt-timer-controls";
    timerControls.append(timerToggleBtn, timerResetBtn);

    const timerBody = document.createElement("div");
    timerBody.className = "loom-nt-timer-body";
    timerBody.append(timerRingWrap, timerControls);

    const timerCard = document.createElement("article");
    timerCard.id = "loom-nt-timer";
    timerCard.className = "loom-nt-card";
    timerCard.append(timerHead, timerBody);

    const widgetsGrid = document.createElement("div");
    widgetsGrid.id = "loom-nt-widgets-grid";
    widgetsGrid.append(scratchCard, timerCard);

    const workspace = document.createElement("section");
    workspace.id = "loom-nt-workspace";
    workspace.append(linksWrap, widgetsGrid);

    // 3. Footer (Centered Aperture Loom + Loom Wordmark, toggleable from Loom Studio)
    const footerSpacer = document.createElement("span");
    footerSpacer.className = "loom-nt-footer-spacer";
    footerSpacer.setAttribute("aria-hidden", "true");

    const brandCenter = document.createElement("div");
    brandCenter.id = "loom-nt-brand-center";
    brandCenter.className = "loom-nt-brand-center";
    const brandWord = document.createElement("span");
    brandWord.className = "loom-nt-brand-word";
    brandWord.textContent = "Loom";
    brandCenter.append(
      createApertureEmblemSvg("loom-nt-brand-emblem", 26, "0.16"),
      brandWord
    );

    const customizeBtn = document.createElement("button");
    customizeBtn.id = "loom-nt-customize-btn";
    customizeBtn.type = "button";
    const customizeLabel = document.createElement("span");
    customizeLabel.textContent = msg("customizeBtn");
    customizeBtn.append(createSlidersSvg(), customizeLabel);
    customizeBtn.addEventListener("click", () => openStudioTab("newtab"));

    const footer = document.createElement("footer");
    footer.id = "loom-nt-footer";
    footer.append(footerSpacer, brandCenter, customizeBtn);

    document.body.append(workspace, footer);

    els = {
      spacePill,
      spaceDot,
      spaceName,
      timeEl,
      timeHH,
      timeMM,
      timeSS,
      timeAmPm,
      wordmarkEl,
      sublineEl,
      greetingSpan,
      subSep,
      dateSpan,
      noteEl,
      workspace,
      linksWrap,
      linksList,
      addForm,
      addTitleInput,
      addUrlInput,
      addSaveBtn,
      addCancelBtn,
      widgetsGrid,
      scratchCard,
      scratchTitle,
      scratchStatus,
      scratchClearBtn,
      scratchArea,
      timerCard,
      timerTitle,
      timerDisplay,
      timerToggleBtn,
      timerResetBtn,
      presetBtns,
      brandCenter,
      customizeLabel,
      syncScratchFromPref,
    };

    syncSettings();

    // Visibility-aware lifecycle: zero background polling, flush notes on hide/pagehide/unload
    const lifecycleAC = new AbortController();
    const listenerOpts = { signal: lifecycleAC.signal };
    pageUnloaded = false;

    try {
      if (typeof window.RPMAddMessageListener === "function") {
        window.RPMAddMessageListener("ActivityStream:MainToContent", message => {
          safeNt("activityStreamMsg", () => {
            if (pageUnloaded || document.hidden || document.visibilityState !== "visible") {
              return;
            }
            const msgType = String(message?.data?.type || "");
            if (
              msgType === "PREF_CHANGED" ||
              msgType === "PREFS_INITIAL_VALUES" ||
              msgType.startsWith("LOOM_")
            ) {
              scheduleSyncSettings();
            }
          });
        });
      }
    } catch {}

    document.addEventListener(
      "visibilitychange",
      () => {
        safeNt("visibilitychange", () => {
          if (!document.hidden && document.visibilityState === "visible") {
            scheduleSyncSettings();
            syncScratchFromPref();
            if (focusRunning) {
              armFocusInterval();
            }
            if (ntBgVideo && !ntBgVideo.hidden && ntBgVideo.src) {
              ntBgVideo.play().catch(() => {});
            }
            for (const ctrl of activeNtPackControllers.values()) {
              try {
                ctrl.resume?.();
              } catch {}
            }
          } else {
            stopClockTimer();
            clearFocusInterval();
            flushScratchpad();
            if (ntBgVideo && !ntBgVideo.paused) {
              ntBgVideo.pause();
            }
            for (const ctrl of activeNtPackControllers.values()) {
              try {
                ctrl.pause?.();
              } catch {}
            }
          }
        });
      },
      listenerOpts
    );

    window.addEventListener(
      "focus",
      () => {
        safeNt("focus", () => {
          if (!document.hidden && document.visibilityState === "visible") {
            scheduleSyncSettings();
            syncScratchFromPref();
          }
        });
      },
      listenerOpts
    );

    window.addEventListener(
      "storage",
      e => {
        safeNt("storage", () => {
          if (e.key === null || e.key === SCRATCH_KEY) {
            if (scratchSaveTimer !== null) {
              window.clearTimeout(scratchSaveTimer);
              scratchSaveTimer = null;
            }
            scratchDirty = false;
            scratchArea.value = e.key === SCRATCH_KEY ? e.newValue || "" : "";
            scratchClearBtn.hidden = !scratchArea.value.trim();
            scratchState = scratchArea.value ? "saved" : "auto";
            scratchStatus.textContent = msg(
              scratchArea.value ? "scratchSaved" : "scratchAuto"
            );
          }
        });
      },
      listenerOpts
    );

    const teardownNewTabLifecycle = () => {
      stopClockTimer();
      clearFocusInterval();
      clearNtSlideshowTimer();
      for (const ctrl of activeNtPackControllers.values()) {
        try {
          ctrl.pause?.();
        } catch {}
      }
      if (ntBgVideo && !ntBgVideo.paused) {
        try {
          ntBgVideo.pause();
        } catch {}
      }
      flushScratchpad();
    };

    window.addEventListener(
      "pagehide",
      () => {
        safeNt("pagehide", teardownNewTabLifecycle);
      },
      listenerOpts
    );

    window.addEventListener(
      "pageshow",
      e => {
        safeNt("pageshow", () => {
          if (e.persisted && !document.hidden && document.visibilityState === "visible") {
            scheduleSyncSettings();
            if (focusRunning) {
              armFocusInterval();
            }
          }
        });
      },
      listenerOpts
    );

    window.addEventListener(
      "unload",
      () => {
        safeNt("unload", () => {
          pageUnloaded = true;
          teardownNewTabLifecycle();
          destroyAllNewTabPacks();
          for (const url of ntMediaBlobCache.values()) {
            try {
              URL.revokeObjectURL(url);
            } catch {}
          }
          ntMediaBlobCache.clear();
          lifecycleAC.abort();
        });
      },
      { once: true }
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      () => safeNt("buildUI", buildUI),
      { once: true }
    );
  } else {
    safeNt("buildUI", buildUI);
  }
})();
