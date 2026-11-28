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
 *   1. Hızlı Bağlantılar (Quick Links — add/remove inline or from Loom Studio)
 *   2. Hızlı Not Defteri (Auto-saved Scratchpad)
 *   3. Odak Sayacı (Minimal Pomodoro / Focus Timer)
 * - Direct "Özelleştir" button opening Loom Studio -> Yeni Sekme & Widget'lar
 */
(function initLoomNewTab() {
  const SCRATCH_KEY = "loom.newtab.scratchpad.v1";
  const DEFAULT_LINKS = [
    { title: "GitHub", url: "https://github.com" },
    { title: "YouTube", url: "https://youtube.com" },
    { title: "MDN Docs", url: "https://developer.mozilla.org" },
    { title: "Wikipedia", url: "https://wikipedia.org" },
  ];

  let clockTimer = null;
  let focusInterval = null;
  let focusDurationSec = 25 * 60;
  let focusRemainingSec = 25 * 60;
  let focusRunning = false;

  let els = null;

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
        return window.RPMGetStringPref(pref);
      }
    } catch {}
    return fallback;
  }

  function rpmSet(pref, value) {
    try {
      if (typeof window.RPMSetPref === "function") {
        window.RPMSetPref(pref, value);
      }
    } catch {}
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

  function readQuickLinks() {
    try {
      const raw = rpmStr("loom.newtab.quickLinks", "");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter(
            item =>
              item &&
              typeof item.title === "string" &&
              typeof item.url === "string" &&
              item.title.trim() &&
              item.url.trim()
          );
        }
      }
    } catch {}
    return [...DEFAULT_LINKS];
  }

  function writeQuickLinks(links) {
    rpmSet("loom.newtab.quickLinks", JSON.stringify(links));
    renderQuickLinks(links);
  }

  function readActiveSpace() {
    try {
      const activeId = rpmStr("loom.spaces.active", "general");
      const raw = rpmStr("loom.spaces.list", "");
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) {
          const found = list.find(s => s && s.id === activeId) || list[0];
          if (found?.name) {
            return {
              name: String(found.name),
              color:
                typeof found.color === "string" &&
                /^#[0-9a-fA-F]{3,8}$/.test(found.color)
                  ? found.color
                  : "#d4d7df",
            };
          }
        }
      }
    } catch {}
    return null;
  }

  function getGreeting(hour, userName) {
    let base = "İyi günler";
    if (hour >= 5 && hour < 12) {
      base = "Günaydın";
    } else if (hour >= 12 && hour < 18) {
      base = "İyi günler";
    } else if (hour >= 18 && hour < 23) {
      base = "İyi akşamlar";
    } else {
      base = "İyi geceler";
    }
    const cleanName = userName.trim();
    return cleanName ? `${base}, ${cleanName}` : base;
  }

  function formatTimer(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function safeHref(rawUrl) {
    const trimmed = rawUrl.trim();
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return `https://${trimmed}`;
  }

  function hostInitial(urlStr, title) {
    try {
      const host = new URL(safeHref(urlStr)).hostname.replace(/^www\./, "");
      return (host[0] || title[0] || "L").toUpperCase();
    } catch {
      return (title[0] || "L").toUpperCase();
    }
  }

  function renderQuickLinks(links) {
    if (!els?.linksList) {
      return;
    }
    els.linksList.textContent = "";

    for (let i = 0; i < links.length; i++) {
      const item = links[i];
      const href = safeHref(item.url);

      const chip = document.createElement("div");
      chip.className = "loom-nt-link-chip";

      const anchor = document.createElement("a");
      anchor.className = "loom-nt-link-a";
      anchor.href = href;
      anchor.title = href;

      const badge = document.createElement("span");
      badge.className = "loom-nt-link-badge";
      badge.textContent = hostInitial(href, item.title);

      const text = document.createElement("span");
      text.className = "loom-nt-link-title";
      text.textContent = item.title;

      anchor.append(badge, text);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "loom-nt-link-del";
      delBtn.title = "Kaldır";
      delBtn.setAttribute("aria-label", `${item.title} bağlantısını kaldır`);
      delBtn.textContent = "×";
      delBtn.addEventListener("click", e => {
        e.preventDefault();
        e.stopPropagation();
        const next = readQuickLinks().filter((_, idx) => idx !== i);
        writeQuickLinks(next);
      });

      chip.append(anchor, delBtn);
      els.linksList.appendChild(chip);
    }

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "loom-nt-link-add";
    addBtn.title = "Hızlı bağlantı ekle";
    addBtn.textContent = "+ Ekle";
    addBtn.addEventListener("click", () => {
      els.addForm.hidden = !els.addForm.hidden;
      if (!els.addForm.hidden) {
        els.addTitleInput.focus();
      }
    });
    els.linksList.appendChild(addBtn);
  }

  function updateClockAndHeader() {
    if (!els) {
      return;
    }
    const showClock = rpmBool("loom.newtab.showClock", true);
    const clock24h = rpmBool("loom.newtab.clock24h", true);
    const showGreeting = rpmBool("loom.newtab.showGreeting", true);
    const userName = rpmStr("loom.newtab.userName", "");
    const showSpaceBadge = rpmBool("loom.newtab.showSpaceBadge", true);

    const now = new Date();
    const h24 = now.getHours();
    const mm = String(now.getMinutes()).padStart(2, "0");

    if (showClock) {
      els.timeEl.hidden = false;
      if (clock24h) {
        els.timeEl.textContent = `${String(h24).padStart(2, "0")}:${mm}`;
      } else {
        const suffix = h24 >= 12 ? "PM" : "AM";
        const h12 = h24 % 12 || 12;
        els.timeEl.textContent = `${h12}:${mm} ${suffix}`;
      }
      els.wordmarkEl.hidden = true;
    } else {
      els.timeEl.hidden = true;
      els.wordmarkEl.hidden = false;
    }

    let dateStr = "";
    try {
      dateStr = now.toLocaleDateString("tr-TR", {
        weekday: "long",
        day: "numeric",
        month: "long",
      });
    } catch {
      dateStr = now.toDateString();
    }

    if (showGreeting) {
      els.sublineEl.hidden = false;
      els.sublineEl.textContent = `${getGreeting(h24, userName)} · ${dateStr}`;
    } else if (showClock) {
      els.sublineEl.hidden = false;
      els.sublineEl.textContent = dateStr;
    } else {
      els.sublineEl.hidden = true;
    }

    const activeSpace = showSpaceBadge ? readActiveSpace() : null;
    if (activeSpace) {
      els.spacePill.hidden = false;
      els.spaceDot.style.backgroundColor = activeSpace.color;
      els.spaceName.textContent = activeSpace.name;
    } else {
      els.spacePill.hidden = true;
    }
  }

  function syncSettings() {
    if (!els) {
      return;
    }
    const mood = rpmStr("loom.ui.mood", "obsidian");
    const accent = rpmStr("loom.ui.accent", "mono");
    document.documentElement.setAttribute("data-loom-mood", mood);
    document.documentElement.setAttribute("data-loom-accent", accent);

    const showSearch = rpmBool("loom.newtab.showSearch", true);
    document.documentElement.setAttribute(
      "data-loom-nt-search",
      String(showSearch)
    );

    const showQuickLinks = rpmBool("loom.newtab.showQuickLinks", true);
    const showScratchpad = rpmBool("loom.newtab.showScratchpad", true);
    const showFocusTimer = rpmBool("loom.newtab.showFocusTimer", true);

    els.linksWrap.hidden = !showQuickLinks;
    if (showQuickLinks) {
      renderQuickLinks(readQuickLinks());
    }

    els.scratchCard.hidden = !showScratchpad;
    els.timerCard.hidden = !showFocusTimer;

    const visibleCards = (showScratchpad ? 1 : 0) + (showFocusTimer ? 1 : 0);
    els.widgetsGrid.hidden = visibleCards === 0;
    els.widgetsGrid.setAttribute("data-cols", String(visibleCards));
    els.workspace.hidden = !showQuickLinks && visibleCards === 0;

    updateClockAndHeader();
  }

  function buildUI() {
    if (document.getElementById("loom-nt-hero")) {
      return;
    }

    // 1. Hero Block (centered in normal flow — zero fixed-position collisions!)
    const spaceDot = document.createElement("span");
    spaceDot.className = "loom-nt-space-dot";
    const spaceName = document.createElement("span");
    const spacePill = document.createElement("button");
    spacePill.id = "loom-nt-space-pill";
    spacePill.type = "button";
    spacePill.title = "Çalışma alanlarını özelleştir";
    spacePill.append(spaceDot, spaceName);
    spacePill.addEventListener("click", () => openStudioTab("spaces"));

    const timeEl = document.createElement("div");
    timeEl.id = "loom-nt-time";

    const wordmarkEl = document.createElement("div");
    wordmarkEl.id = "loom-nt-wordmark";
    wordmarkEl.textContent = "Loom";
    wordmarkEl.hidden = true;

    const sublineEl = document.createElement("div");
    sublineEl.id = "loom-nt-subline";

    const hero = document.createElement("header");
    hero.id = "loom-nt-hero";
    hero.append(spacePill, timeEl, wordmarkEl, sublineEl);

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
    addTitleInput.placeholder = "Başlık (ör. Figma)";

    const addUrlInput = document.createElement("input");
    addUrlInput.type = "text";
    addUrlInput.className = "loom-nt-input";
    addUrlInput.placeholder = "Adres (ör. figma.com)";

    const addSaveBtn = document.createElement("button");
    addSaveBtn.type = "submit";
    addSaveBtn.className = "loom-nt-btn loom-nt-btn-primary";
    addSaveBtn.textContent = "Kaydet";

    const addCancelBtn = document.createElement("button");
    addCancelBtn.type = "button";
    addCancelBtn.className = "loom-nt-btn";
    addCancelBtn.textContent = "İptal";

    const addForm = document.createElement("form");
    addForm.className = "loom-nt-link-form";
    addForm.hidden = true;
    addForm.append(addTitleInput, addUrlInput, addSaveBtn, addCancelBtn);

    addCancelBtn.addEventListener("click", () => {
      addForm.hidden = true;
      addTitleInput.value = "";
      addUrlInput.value = "";
    });

    addForm.addEventListener("submit", e => {
      e.preventDefault();
      const title = addTitleInput.value.trim();
      const url = addUrlInput.value.trim();
      if (!title || !url) {
        return;
      }
      const next = [...readQuickLinks(), { title, url: safeHref(url) }];
      writeQuickLinks(next);
      addTitleInput.value = "";
      addUrlInput.value = "";
      addForm.hidden = true;
    });

    const linksWrap = document.createElement("div");
    linksWrap.id = "loom-nt-links";
    linksWrap.append(linksList, addForm);

    // Widget A: Hızlı Not Defteri (Auto-saved Scratchpad)
    const scratchStatus = document.createElement("span");
    scratchStatus.className = "loom-nt-card-meta";
    scratchStatus.textContent = "Otomatik kaydolur";

    const scratchClearBtn = document.createElement("button");
    scratchClearBtn.type = "button";
    scratchClearBtn.className = "loom-nt-mini-ghost";
    scratchClearBtn.textContent = "Temizle";
    scratchClearBtn.hidden = true;

    const scratchHeadRight = document.createElement("div");
    scratchHeadRight.className = "loom-nt-card-head-right";
    scratchHeadRight.append(scratchStatus, scratchClearBtn);

    const scratchHead = document.createElement("div");
    scratchHead.className = "loom-nt-card-head";
    const scratchTitle = document.createElement("span");
    scratchTitle.textContent = "Not Defteri";
    scratchHead.append(scratchTitle, scratchHeadRight);

    const scratchArea = document.createElement("textarea");
    scratchArea.id = "loom-nt-notes-area";
    scratchArea.placeholder = "Hızlı bir fikir, yapılacaklar veya bağlantı bırak...";
    try {
      scratchArea.value = window.localStorage.getItem(SCRATCH_KEY) || "";
    } catch {}
    scratchClearBtn.hidden = !scratchArea.value.trim();

    scratchClearBtn.addEventListener("click", () => {
      scratchArea.value = "";
      scratchClearBtn.hidden = true;
      try {
        window.localStorage.removeItem(SCRATCH_KEY);
      } catch {}
      scratchStatus.textContent = "Temizlendi";
      scratchArea.focus();
    });

    let saveTimer = null;
    scratchArea.addEventListener("input", () => {
      scratchClearBtn.hidden = !scratchArea.value.trim();
      scratchStatus.textContent = "Kaydediliyor...";
      if (saveTimer) {
        window.clearTimeout(saveTimer);
      }
      saveTimer = window.setTimeout(() => {
        try {
          window.localStorage.setItem(SCRATCH_KEY, scratchArea.value);
          scratchStatus.textContent = "Kaydedildi";
        } catch {
          scratchStatus.textContent = "";
        }
      }, 260);
    });

    const scratchCard = document.createElement("article");
    scratchCard.id = "loom-nt-scratchpad";
    scratchCard.className = "loom-nt-card";
    scratchCard.append(scratchHead, scratchArea);

    // Widget B: Odak Sayacı (Minimal Matte Focus Timer with Progress Track)
    const timerHead = document.createElement("div");
    timerHead.className = "loom-nt-card-head";
    const timerTitle = document.createElement("span");
    timerTitle.textContent = "Odak Sayacı";

    const presetsWrap = document.createElement("div");
    presetsWrap.className = "loom-nt-timer-presets";

    const timerDisplay = document.createElement("div");
    timerDisplay.className = "loom-nt-timer-display";
    timerDisplay.textContent = formatTimer(focusRemainingSec);

    const timerProgressFill = document.createElement("div");
    timerProgressFill.className = "loom-nt-timer-progress-fill";
    const timerProgressTrack = document.createElement("div");
    timerProgressTrack.className = "loom-nt-timer-progress";
    timerProgressTrack.appendChild(timerProgressFill);

    const updateTimerProgress = () => {
      const ratio =
        focusDurationSec > 0
          ? Math.max(0, Math.min(1, 1 - focusRemainingSec / focusDurationSec))
          : 0;
      timerProgressFill.style.width = `${(ratio * 100).toFixed(1)}%`;
    };

    const timerToggleBtn = document.createElement("button");
    timerToggleBtn.type = "button";
    timerToggleBtn.className = "loom-nt-btn loom-nt-btn-primary";
    timerToggleBtn.textContent = "Başlat";

    const timerResetBtn = document.createElement("button");
    timerResetBtn.type = "button";
    timerResetBtn.className = "loom-nt-btn";
    timerResetBtn.textContent = "Sıfırla";

    const stopTimer = () => {
      focusRunning = false;
      if (focusInterval) {
        window.clearInterval(focusInterval);
        focusInterval = null;
      }
      timerToggleBtn.textContent = "Başlat";
    };

    const presetBtns = [25, 15, 5].map(mins => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `loom-nt-preset${mins === 25 ? " is-active" : ""}`;
      b.textContent = `${mins} dk`;
      b.addEventListener("click", () => {
        stopTimer();
        focusDurationSec = mins * 60;
        focusRemainingSec = focusDurationSec;
        timerDisplay.textContent = formatTimer(focusRemainingSec);
        updateTimerProgress();
        for (const other of presetBtns) {
          other.classList.toggle("is-active", other === b);
        }
      });
      presetsWrap.appendChild(b);
      return b;
    });

    timerToggleBtn.addEventListener("click", () => {
      if (focusRunning) {
        stopTimer();
        return;
      }
      if (focusRemainingSec <= 0) {
        focusRemainingSec = focusDurationSec;
      }
      focusRunning = true;
      timerToggleBtn.textContent = "Duraklat";
      updateTimerProgress();
      focusInterval = window.setInterval(() => {
        focusRemainingSec = Math.max(0, focusRemainingSec - 1);
        timerDisplay.textContent = formatTimer(focusRemainingSec);
        updateTimerProgress();
        if (focusRemainingSec === 0) {
          stopTimer();
          timerDisplay.textContent = "Tamamlandı";
        }
      }, 1000);
    });

    timerResetBtn.addEventListener("click", () => {
      stopTimer();
      focusRemainingSec = focusDurationSec;
      timerDisplay.textContent = formatTimer(focusRemainingSec);
      updateTimerProgress();
    });

    timerHead.append(timerTitle, presetsWrap);

    const timerControls = document.createElement("div");
    timerControls.className = "loom-nt-timer-controls";
    timerControls.append(timerToggleBtn, timerResetBtn);

    const timerBody = document.createElement("div");
    timerBody.className = "loom-nt-timer-body";
    timerBody.append(timerDisplay, timerProgressTrack, timerControls);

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

    // 3. Footer (in normal flow — NEVER overlaps widgets!)
    const brandSpan = document.createElement("span");
    brandSpan.className = "loom-nt-brand";
    brandSpan.textContent = "Loom  ·  by Edap Digital";

    const customizeBtn = document.createElement("button");
    customizeBtn.id = "loom-nt-customize-btn";
    customizeBtn.type = "button";
    customizeBtn.innerHTML =
      '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 4.5h10M3 8h10M3 11.5h10"/><circle cx="6" cy="4.5" r="1.2" fill="currentColor"/><circle cx="10.5" cy="8" r="1.2" fill="currentColor"/><circle cx="7" cy="11.5" r="1.2" fill="currentColor"/></svg><span>Özelleştir</span>';
    customizeBtn.addEventListener("click", () => openStudioTab("newtab"));

    const footer = document.createElement("footer");
    footer.id = "loom-nt-footer";
    footer.append(brandSpan, customizeBtn);

    document.body.append(workspace, footer);

    els = {
      spacePill,
      spaceDot,
      spaceName,
      timeEl,
      wordmarkEl,
      sublineEl,
      workspace,
      linksWrap,
      linksList,
      addForm,
      addTitleInput,
      addUrlInput,
      widgetsGrid,
      scratchCard,
      timerCard,
    };

    syncSettings();
    clockTimer = window.setInterval(updateClockAndHeader, 15000);

    // Live-sync when user switches back from Loom Studio Settings tab
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        syncSettings();
      }
    });
    window.addEventListener("focus", syncSettings);
    window.addEventListener("storage", e => {
      if (e.key === SCRATCH_KEY) {
        scratchArea.value = e.newValue || "";
        scratchClearBtn.hidden = !scratchArea.value.trim();
      }
    });
    window.addEventListener(
      "unload",
      () => {
        if (clockTimer) {
          window.clearInterval(clockTimer);
        }
        if (focusInterval) {
          window.clearInterval(focusInterval);
        }
      },
      { once: true }
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", buildUI, { once: true });
  } else {
    buildUI();
  }
})();
