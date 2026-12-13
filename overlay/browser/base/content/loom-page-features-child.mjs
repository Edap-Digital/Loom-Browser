/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/**
 * LoomPageFeaturesChild — lightweight web-process JSWindowActor providing:
 *   1. Loom Dark Mode (per-site intelligent Obsidian dark filter)
 *   2. Loom Shield (Cosmetic Ad Hider + CMP Cookie Banner Auto-Reject/Hide)
 *   3. Loom Smart Selection Bar (reliable selection detection & viewport geometry)
 *   4. Loom Snap full-page metrics
 */

const LOOM_DARK_STYLE_ID = "loom-dark-style-v1";
const LOOM_COOKIE_STYLE_ID = "loom-cookie-hide-v1";
const LOOM_ADBLOCK_STYLE_ID = "loom-adblock-style-v1";

const LOOM_DARK_CSS = `
html {
  filter: invert(0.92) hue-rotate(180deg) brightness(0.96) contrast(0.95) !important;
  background-color: #111318 !important;
  color-scheme: dark !important;
}
html :is(img, video, canvas, iframe, embed, object, svg image, [style*="background-image"]) {
  filter: invert(1) hue-rotate(180deg) !important;
}
html :is(img, video, canvas, iframe, embed, object) :is(img, video, canvas, iframe, embed, object) {
  filter: none !important;
}
`;

// Well-known, safe ad-slot cosmetic selectors (never matches video players or Shorts)
const AD_SLOT_SELECTORS = [
  "ins.adsbygoogle",
  ".adsbygoogle",
  "[id^='google_ads_iframe']",
  "iframe[src*='doubleclick.net']",
  "iframe[src*='googlesyndication.com']",
  "iframe[src*='adnxs.com']",
  "amp-ad",
  "amp-sticky-ad",
  "ytd-ad-slot-renderer",
  "ytd-in-feed-ad-layout-renderer",
  "ytd-banner-promo-renderer",
  "#player-ads",
  ".ytp-ad-overlay-container",
  "[data-ad-slot]",
];

const LOOM_ADBLOCK_CSS = `${AD_SLOT_SELECTORS.join(",\n")} {\n  display: none !important;\n  visibility: hidden !important;\n}\n`;

// Known CMP "Reject All / Necessary Only" button selectors
const CMP_REJECT_SELECTORS = [
  "#onetrust-reject-all-handler",
  ".ot-pc-refuse-all-handler",
  "#CybotCookiebotDialogBodyButtonDecline",
  "#CybotCookiebotDialogBodyLevelButtonLevelOptinDeclineAll",
  "#didomi-notice-disagree-button",
  "button.didomi-continue-without-agreeing",
  ".qc-cmp2-summary-buttons button[mode='secondary']",
  ".cky-btn-reject",
  ".cmplz-deny",
  "#truste-consent-required",
  ".osano-cm-denyAll",
  ".klaro .cm-btn-decline",
  ".brlbs-btn-refuse-all",
  ".fc-cta-do-not-consent",
  "button[data-testid='uc-deny-all-button']",
  "button[data-cookiefirst-action='reject']",
  "form[action*='consent.google'] button[aria-label*='Reject' i]",
  "form[action*='consent.google'] button[aria-label*='Reddet' i]",
  "ytd-consent-bump-v2-lightbox button[aria-label*='Reject' i]",
  "ytd-consent-bump-v2-lightbox button[aria-label*='Reddet' i]",
];

// Known CMP overlay containers for safe cosmetic fallback
const CMP_CONTAINER_SELECTORS = [
  "#onetrust-consent-sdk",
  "#CybotCookiebotDialog",
  "#CybotCookiebotDialogBodyUnderlay",
  "#didomi-host",
  ".qc-cmp2-container",
  ".fc-consent-root",
  ".cky-consent-container",
  ".cky-overlay",
  ".cmplz-cookiebanner-container",
  "#truste-consent-track",
  ".osano-cm-window",
  "#usercentrics-root",
  "#BorlabsCookieBox",
];

const REJECT_TEXT_RE =
  /^(reject all|decline all|deny all|only necessary|essential only|continue without accepting|tümünü reddet|hepsini reddet|reddet|yalnızca gerekli|sadece gerekli|kabul etmeden devam)$/i;

function isElementVisible(el) {
  if (!el || !el.isConnected) {
    return false;
  }
  try {
    const win = el.ownerDocument?.defaultView;
    if (!win) {
      return false;
    }
    const style = win.getComputedStyle(el);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      Number(style.opacity) === 0
    ) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 4 && rect.height > 4;
  } catch {
    return false;
  }
}

function isEditableTarget(node) {
  let el = node?.nodeType === 1 ? node : node?.parentElement;
  while (el) {
    const tag = el.localName;
    if (
      tag === "input" ||
      tag === "textarea" ||
      tag === "select" ||
      el.isContentEditable
    ) {
      return true;
    }
    const cls = typeof el.className === "string" ? el.className : "";
    if (
      cls.includes("CodeMirror") ||
      cls.includes("monaco-editor") ||
      cls.includes("ace_editor")
    ) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

export class LoomPageFeaturesChild extends JSWindowActorChild {
  constructor() {
    super();
    this._initialized = false;
    this._initPromise = null;
    this._selectionEnabled = true;
    this._cookieDismissEnabled = false;
    this._adBlockEnabled = false;
    this._cookieDismissed = false;
    this._reportedAdCount = 0;
    this._selTimer = null;
    this._scanTimers = [];
    this._listenersBound = false;
    this._onMouseUp = null;
    this._onKeyUp = null;
    this._onMouseDown = null;
    this._onScroll = null;
  }

  _clearTimers() {
    try {
      if (this._selTimer && this.contentWindow) {
        this.contentWindow.clearTimeout(this._selTimer);
      }
    } catch {}
    this._selTimer = null;
    for (const id of this._scanTimers) {
      try {
        this.contentWindow?.clearTimeout(id);
      } catch {}
    }
    this._scanTimers = [];
  }

  _bindDismissListeners() {
    if (this._listenersBound || !this.contentWindow || !this.document) {
      return;
    }
    this._listenersBound = true;
    const win = this.contentWindow;
    const doc = this.document;

    this._onMouseUp = ev => {
      if (ev.button !== 0) {
        return;
      }
      this._scheduleSelectionCheck(ev.target);
    };
    this._onKeyUp = ev => {
      if (ev.key === "Escape") {
        this._sendSelectionClear();
        return;
      }
      if (
        ev.shiftKey ||
        ev.key === "ArrowLeft" ||
        ev.key === "ArrowRight" ||
        ev.key === "ArrowUp" ||
        ev.key === "ArrowDown"
      ) {
        this._scheduleSelectionCheck(ev.target);
      }
    };
    this._onMouseDown = () => {
      this._sendSelectionClear();
    };
    this._onScroll = () => {
      this._sendSelectionClear();
    };

    doc.addEventListener("mouseup", this._onMouseUp, { passive: true });
    doc.addEventListener("keyup", this._onKeyUp, { passive: true });
    doc.addEventListener("mousedown", this._onMouseDown, { passive: true });
    win.addEventListener("scroll", this._onScroll, {
      passive: true,
      capture: true,
    });
  }

  _ensureInitialized() {
    if (this._initialized) {
      return Promise.resolve();
    }
    if (this._initPromise) {
      return this._initPromise;
    }
    this._bindDismissListeners();
    this._initPromise = (async () => {
      let config = null;
      try {
        config = await this.sendQuery("LoomPage:InitQuery", {
          url: String(this.document?.location?.href || ""),
        });
      } catch {
        return;
      }
      if (!config || !this.document) {
        return;
      }
      this._initialized = true;
      this._selectionEnabled = Boolean(config.selectionBar);
      this._cookieDismissEnabled = Boolean(config.cookieDismiss);
      this._adBlockEnabled = Boolean(config.adBlock);
      if (config.darkMode) {
        this._applyDarkMode(true);
      }
      if (this._adBlockEnabled) {
        this._applyCosmeticAdBlock(true);
      }
      if (this._cookieDismissEnabled) {
        this._scheduleCookieScans();
      }
    })();
    return this._initPromise;
  }

  _sendSelectionClear() {
    try {
      this.sendAsyncMessage("LoomPage:SelectionClear", {});
    } catch {}
  }

  _scheduleSelectionCheck(target) {
    if (!this._selectionEnabled || !this.contentWindow) {
      return;
    }
    if (this._selTimer) {
      this.contentWindow.clearTimeout(this._selTimer);
    }
    this._selTimer = this.contentWindow.setTimeout(() => {
      this._selTimer = null;
      this._inspectSelection(target);
    }, 110);
  }

  _inspectSelection(target) {
    if (!this._selectionEnabled || !this.contentWindow || !this.document) {
      return;
    }
    if (isEditableTarget(target)) {
      this._sendSelectionClear();
      return;
    }
    const sel = this.contentWindow.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      this._sendSelectionClear();
      return;
    }
    if (isEditableTarget(sel.anchorNode) || isEditableTarget(sel.focusNode)) {
      this._sendSelectionClear();
      return;
    }
    const text = String(sel.toString() || "").replace(/\s+/g, " ").trim();
    if (text.length < 2 || text.length > 1500) {
      this._sendSelectionClear();
      return;
    }
    try {
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (!rect || (rect.width < 2 && rect.height < 2)) {
        this._sendSelectionClear();
        return;
      }
      this.sendAsyncMessage("LoomPage:Selection", {
        text,
        rect: {
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
        },
        pageTitle: String(this.document.title || ""),
        pageUrl: String(this.document.location?.href || ""),
      });
    } catch {}
  }

  _applyDarkMode(enabled) {
    const doc = this.document;
    if (!doc) {
      return;
    }
    const existing = doc.getElementById(LOOM_DARK_STYLE_ID);
    if (!enabled) {
      if (existing) {
        existing.remove();
      }
      return;
    }
    if (existing) {
      return;
    }
    const parent = doc.head || doc.documentElement;
    if (!parent) {
      return;
    }
    const style = doc.createElement("style");
    style.id = LOOM_DARK_STYLE_ID;
    style.textContent = LOOM_DARK_CSS;
    parent.appendChild(style);
  }

  _countAndReportAds() {
    if (!this._adBlockEnabled || !this.document) {
      return;
    }
    let count = 0;
    try {
      count = this.document.querySelectorAll(AD_SLOT_SELECTORS.join(",")).length;
    } catch {}
    if (count > this._reportedAdCount) {
      this._reportedAdCount = count;
      try {
        this.sendAsyncMessage("LoomPage:AdBlocked", { count });
      } catch {}
    }
  }

  _applyCosmeticAdBlock(enabled) {
    const doc = this.document;
    if (!doc) {
      return;
    }
    const existing = doc.getElementById(LOOM_ADBLOCK_STYLE_ID);
    if (!enabled) {
      if (existing) {
        existing.remove();
      }
      return;
    }
    if (!existing) {
      const parent = doc.head || doc.documentElement;
      if (parent) {
        const style = doc.createElement("style");
        style.id = LOOM_ADBLOCK_STYLE_ID;
        style.textContent = LOOM_ADBLOCK_CSS;
        parent.appendChild(style);
      }
    }
    this._countAndReportAds();
    if (this.contentWindow) {
      const id = this.contentWindow.setTimeout(() => {
        this._countAndReportAds();
      }, 1600);
      this._scanTimers.push(id);
    }
  }

  _tryDismissCookieBanners() {
    if (!this._cookieDismissEnabled || this._cookieDismissed || !this.document) {
      return;
    }
    const doc = this.document;

    for (const sel of CMP_REJECT_SELECTORS) {
      let btn = null;
      try {
        btn = doc.querySelector(sel);
      } catch {}
      if (btn && isElementVisible(btn)) {
        try {
          btn.click();
          this._cookieDismissed = true;
          this.sendAsyncMessage("LoomPage:CookieDismissed", { count: 1 });
          return;
        } catch {}
      }
    }

    const matchedContainers = [];
    for (const sel of CMP_CONTAINER_SELECTORS) {
      let node = null;
      try {
        node = doc.querySelector(sel);
      } catch {}
      if (node && isElementVisible(node)) {
        const buttons = node.querySelectorAll("button, a[role='button']");
        for (const btn of buttons) {
          const label = String(
            btn.getAttribute("aria-label") || btn.textContent || ""
          )
            .replace(/\s+/g, " ")
            .trim();
          if (REJECT_TEXT_RE.test(label) && isElementVisible(btn)) {
            try {
              btn.click();
              this._cookieDismissed = true;
              this.sendAsyncMessage("LoomPage:CookieDismissed", { count: 1 });
              return;
            } catch {}
          }
        }
        matchedContainers.push(sel);
      }
    }

    if (matchedContainers.length > 0 && !doc.getElementById(LOOM_COOKIE_STYLE_ID)) {
      const parent = doc.head || doc.documentElement;
      if (parent) {
        const style = doc.createElement("style");
        style.id = LOOM_COOKIE_STYLE_ID;
        style.textContent = `${matchedContainers.join(", ")} { display: none !important; visibility: hidden !important; pointer-events: none !important; }\nhtml, body { overflow: auto !important; }`;
        parent.appendChild(style);
        this._cookieDismissed = true;
        this.sendAsyncMessage("LoomPage:CookieDismissed", {
          count: matchedContainers.length,
        });
      }
    }
  }

  _scheduleCookieScans() {
    if (!this._cookieDismissEnabled || !this.contentWindow) {
      return;
    }
    this._tryDismissCookieBanners();
    for (const delay of [750, 2200]) {
      const id = this.contentWindow.setTimeout(() => {
        this._tryDismissCookieBanners();
      }, delay);
      this._scanTimers.push(id);
    }
  }

  async handleEvent(event) {
    if (event.type === "DOMContentLoaded") {
      if (event.target !== this.document) {
        return;
      }
      await this._ensureInitialized();
      return;
    }

    if (event.type === "mouseup") {
      if (event.button !== 0) {
        return;
      }
      await this._ensureInitialized();
      this._scheduleSelectionCheck(event.target);
      return;
    }

    if (event.type === "keyup") {
      if (event.key === "Escape") {
        this._sendSelectionClear();
        return;
      }
      if (
        event.shiftKey ||
        event.key === "ArrowLeft" ||
        event.key === "ArrowRight" ||
        event.key === "ArrowUp" ||
        event.key === "ArrowDown"
      ) {
        await this._ensureInitialized();
        this._scheduleSelectionCheck(event.target);
      }
    }
  }

  receiveMessage(msg) {
    switch (msg.name) {
      case "LoomPage:SetDarkMode":
        this._applyDarkMode(Boolean(msg.data?.enabled));
        return true;

      case "LoomPage:SetSelectionBar":
        this._selectionEnabled = Boolean(msg.data?.enabled);
        if (!this._selectionEnabled) {
          this._sendSelectionClear();
        }
        return true;

      case "LoomPage:RunCookieDismiss":
        this._cookieDismissEnabled = Boolean(msg.data?.enabled);
        if (!this._cookieDismissEnabled) {
          this.document?.getElementById(LOOM_COOKIE_STYLE_ID)?.remove();
          this._cookieDismissed = false;
        } else {
          this._cookieDismissed = false;
          this._scheduleCookieScans();
        }
        return true;

      case "LoomPage:SetAdBlock":
        this._adBlockEnabled = Boolean(msg.data?.enabled);
        this._applyCosmeticAdBlock(this._adBlockEnabled);
        return true;

      case "LoomPage:GetPageMetrics": {
        const win = this.contentWindow;
        const doc = this.document;
        if (!win || !doc) {
          return null;
        }
        const de = doc.documentElement;
        const body = doc.body;
        return {
          scrollWidth: Math.max(
            de?.scrollWidth || 0,
            body?.scrollWidth || 0,
            win.innerWidth || 0
          ),
          scrollHeight: Math.max(
            de?.scrollHeight || 0,
            body?.scrollHeight || 0,
            win.innerHeight || 0
          ),
          innerWidth: win.innerWidth || 0,
          innerHeight: win.innerHeight || 0,
          scrollX: win.scrollX || 0,
          scrollY: win.scrollY || 0,
          devicePixelRatio: win.devicePixelRatio || 1,
        };
      }
    }
    return null;
  }

  didDestroy() {
    this._clearTimers();
    try {
      if (this._listenersBound && this.document) {
        this.document.removeEventListener("mouseup", this._onMouseUp);
        this.document.removeEventListener("keyup", this._onKeyUp);
        this.document.removeEventListener("mousedown", this._onMouseDown);
      }
      if (this._listenersBound && this.contentWindow) {
        this.contentWindow.removeEventListener("scroll", this._onScroll, {
          capture: true,
        });
      }
    } catch {}
    this._listenersBound = false;
  }
}
