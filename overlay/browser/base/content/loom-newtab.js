/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

"use strict";

/**
 * Loom New Tab Companion
 * - Minimal editorial clock (tabular HH:MM + subtle date)
 * - Quiet collapsible Scratchpad (auto-saved locally)
 */
(function initLoomNewTab() {
  const STORAGE_KEY = "loom.newtab.scratchpad.v1";
  const OPEN_KEY = "loom.newtab.scratchpad.open";

  function mountClock() {
    if (document.getElementById("loom-nt-clock")) {
      return;
    }
    const wrap = document.createElement("div");
    wrap.id = "loom-nt-clock";

    const timeEl = document.createElement("div");
    timeEl.className = "loom-nt-time";

    const dateEl = document.createElement("div");
    dateEl.className = "loom-nt-date";

    wrap.append(timeEl, dateEl);
    document.body.appendChild(wrap);

    const update = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      timeEl.textContent = `${hh}:${mm}`;
      try {
        dateEl.textContent = now.toLocaleDateString("tr-TR", {
          weekday: "long",
          day: "numeric",
          month: "long",
        });
      } catch {
        dateEl.textContent = now.toDateString();
      }
    };

    update();
    window.setInterval(update, 15000);
  }

  function mountScratchpad() {
    if (document.getElementById("loom-nt-notes-wrap")) {
      return;
    }
    const wrap = document.createElement("div");
    wrap.id = "loom-nt-notes-wrap";

    const toggle = document.createElement("button");
    toggle.id = "loom-nt-notes-toggle";
    toggle.type = "button";
    toggle.innerHTML =
      '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2.5h10v11H3z"/><path d="M5.5 6h5M5.5 8.8h5M5.5 11.5h3"/></svg><span>Not Defteri</span>';

    const panel = document.createElement("div");
    panel.id = "loom-nt-notes-panel";

    const head = document.createElement("div");
    head.className = "loom-nt-notes-head";

    const title = document.createElement("span");
    title.textContent = "Hızlı Notlar";

    const status = document.createElement("span");
    status.className = "loom-nt-notes-status";
    status.textContent = "Otomatik kaydedilir";

    head.append(title, status);

    const area = document.createElement("textarea");
    area.id = "loom-nt-notes-area";
    area.placeholder = "Aklındakini buraya bırak...";

    try {
      area.value = window.localStorage.getItem(STORAGE_KEY) || "";
    } catch {}

    let saveTimer = null;
    area.addEventListener("input", () => {
      status.textContent = "Kaydediliyor...";
      if (saveTimer) {
        window.clearTimeout(saveTimer);
      }
      saveTimer = window.setTimeout(() => {
        try {
          window.localStorage.setItem(STORAGE_KEY, area.value);
          status.textContent = "Kaydedildi";
        } catch {
          status.textContent = "";
        }
      }, 280);
    });

    panel.append(head, area);

    const setOpen = open => {
      panel.hidden = !open;
      toggle.classList.toggle("is-open", open);
      try {
        window.localStorage.setItem(OPEN_KEY, open ? "1" : "0");
      } catch {}
      if (open) {
        window.requestAnimationFrame(() => area.focus());
      }
    };

    let initiallyOpen = false;
    try {
      initiallyOpen = window.localStorage.getItem(OPEN_KEY) === "1";
    } catch {}
    panel.hidden = !initiallyOpen;
    toggle.classList.toggle("is-open", initiallyOpen);

    toggle.addEventListener("click", () => {
      setOpen(panel.hidden);
    });

    wrap.append(toggle, panel);
    document.body.appendChild(wrap);
  }

  function init() {
    mountClock();
    mountScratchpad();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
