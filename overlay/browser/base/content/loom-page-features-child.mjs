/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/**
 * LoomPageFeaturesChild — lightweight web-process JSWindowActor providing:
 *   1. Loom Dark Mode (per-site intelligent Obsidian dark filter, top-frame http/https only)
 *   2. Loom Smart Selection Bar (reliable top-frame selection detection & viewport geometry)
 *   3. Editable focus reporting for centralized shortcut gating (http/https/file + Shadow DOM)
 *   4. Loom Snap full-page metrics (top-frame http/https/file)
 */

const LOOM_DARK_STYLE_ID = "loom-dark-style-v1";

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

const NON_TEXT_INPUT_TYPES = new Set([
  "button",
  "submit",
  "reset",
  "image",
  "checkbox",
  "radio",
  "file",
  "hidden",
  "color",
  "range",
]);

function isEditableNode(node) {
  let el = node?.nodeType === 1 ? node : node?.parentElement;
  while (el) {
    const tag = el.localName;
    if (tag === "input") {
      const inputType = String(el.type || "text").toLowerCase();
      return !NON_TEXT_INPUT_TYPES.has(inputType);
    }
    if (tag === "textarea" || tag === "select" || el.isContentEditable) {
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
    el = el.parentElement || el.getRootNode?.()?.host || null;
  }
  return false;
}

export class LoomPageFeaturesChild extends JSWindowActorChild {
  constructor() {
    super();
    this._initialized = false;
    this._initPromise = null;
    this._selectionEnabled = false;
    this._lastEditableFocus = false;
    this._selTimer = null;
    this._pointerDown = false;
    this._listenersBound = false;
    this._onMouseDown = null;
    this._onScroll = null;
  }

  _isHttpOrHttps() {
    try {
      const proto = this.document?.location?.protocol;
      return proto === "http:" || proto === "https:";
    } catch {
      return false;
    }
  }

  _isWebOrFile() {
    try {
      const proto = this.document?.location?.protocol;
      return proto === "http:" || proto === "https:" || proto === "file:";
    } catch {
      return false;
    }
  }

  _isTopContent() {
    try {
      const bc = this.browsingContext;
      return Boolean(bc && bc.isContent && bc.top === bc);
    } catch {
      return false;
    }
  }

  _frameId() {
    try {
      const id = this.browsingContext?.id;
      return Number.isInteger(id) && id >= 0 ? id : 0;
    } catch {
      return 0;
    }
  }

  _clearTimers() {
    const win = this.contentWindow;
    try {
      if (this._selTimer && win) {
        win.clearTimeout(this._selTimer);
      }
    } catch {}
    this._selTimer = null;
  }

  _bindDismissListeners() {
    if (
      !this._isTopContent() ||
      !this._isWebOrFile() ||
      this._listenersBound ||
      !this.contentWindow ||
      !this.document
    ) {
      return;
    }
    this._listenersBound = true;
    const win = this.contentWindow;
    const doc = this.document;

    this._onMouseDown = () => {
      this._pointerDown = true;
      this._clearTimers();
      this._sendSelectionClear();
    };
    this._onScroll = () => {
      this._clearTimers();
      this._sendSelectionClear();
    };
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
      if (!this._isTopContent() || !this._isWebOrFile()) {
        this._initialized = true;
        return;
      }
      let config = null;
      try {
        config = await this.sendQuery("LoomPage:InitQuery", {
          url: String(this.document?.location?.href || ""),
        });
      } catch {
        this._initPromise = null;
        return;
      }
      if (!config || !this.document) {
        this._initPromise = null;
        return;
      }
      this._initialized = true;
      this._selectionEnabled = Boolean(config.selectionBar);
      if (config.darkMode && this._isHttpOrHttps()) {
        this._applyDarkMode(true);
      }
    })();
    return this._initPromise;
  }

  _sendSelectionClear() {
    try {
      this.sendAsyncMessage("LoomPage:SelectionClear", {});
    } catch {}
  }

  _scheduleSelectionCheck(target, delayMs = 95) {
    if (
      !this._selectionEnabled ||
      !this._isTopContent() ||
      !this._isWebOrFile() ||
      !this.contentWindow
    ) {
      return;
    }
    if (this._selTimer) {
      this.contentWindow.clearTimeout(this._selTimer);
    }
    this._selTimer = this.contentWindow.setTimeout(() => {
      this._selTimer = null;
      this._inspectSelection(target);
    }, delayMs);
  }

  _inspectSelection(target) {
    if (
      !this._selectionEnabled ||
      !this._isTopContent() ||
      !this._isWebOrFile() ||
      !this.contentWindow ||
      !this.document
    ) {
      return;
    }
    if (isEditableNode(target)) {
      this._sendSelectionClear();
      return;
    }
    const sel = this.contentWindow.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      this._sendSelectionClear();
      return;
    }
    if (isEditableNode(sel.anchorNode) || isEditableNode(sel.focusNode)) {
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
    if (!this._isTopContent() || !this._isHttpOrHttps()) {
      return;
    }
    const doc = this.document;
    if (!doc) {
      return;
    }
    const existing = doc.getElementById(LOOM_DARK_STYLE_ID);
    if (!enabled) {
      existing?.remove();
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

  _handleEditableFocusIn(event) {
    const target = event.composedPath?.()[0] || event.target;
    const editable = isEditableNode(target);
    if (editable === this._lastEditableFocus) {
      return;
    }
    this._lastEditableFocus = editable;
    try {
      this.sendAsyncMessage("LoomPage:EditableFocus", {
        editable,
        frameId: this._frameId(),
      });
    } catch {}
  }

  _handleEditableFocusOut(event) {
    const related = event.relatedTarget;
    if (related && isEditableNode(related)) {
      return;
    }
    const target = event.composedPath?.()[0] || event.target;
    if (!isEditableNode(target) && !this._lastEditableFocus) {
      return;
    }
    const doc = this.document;
    if (!related && doc?.hasFocus?.() && isEditableNode(doc.activeElement)) {
      return;
    }
    this._lastEditableFocus = false;
    try {
      this.sendAsyncMessage("LoomPage:EditableFocus", {
        editable: false,
        frameId: this._frameId(),
      });
    } catch {}
  }

  async handleEvent(event) {
    switch (event.type) {
      case "DOMContentLoaded": {
        if (event.target !== this.document) {
          return;
        }
        await this._ensureInitialized();
        return;
      }

      case "pageshow": {
        if (!this._isWebOrFile()) {
          return;
        }
        if (!this._initialized) {
          await this._ensureInitialized();
        }
        return;
      }

      case "mouseup":
      case "pointerup": {
        this._pointerDown = false;
        if (
          !this._isTopContent() ||
          !this._isWebOrFile() ||
          event.button !== 0
        ) {
          return;
        }
        await this._ensureInitialized();
        const target = event.composedPath?.()[0] || event.target;
        this._scheduleSelectionCheck(target, 90);
        return;
      }

      case "dblclick": {
        this._pointerDown = false;
        if (!this._isTopContent() || !this._isWebOrFile()) {
          return;
        }
        await this._ensureInitialized();
        const target = event.composedPath?.()[0] || event.target;
        this._scheduleSelectionCheck(target, 70);
        return;
      }

      case "selectionchange": {
        if (
          this._pointerDown ||
          !this._isTopContent() ||
          !this._isWebOrFile()
        ) {
          return;
        }
        await this._ensureInitialized();
        const sel = this.contentWindow?.getSelection?.();
        if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
          this._clearTimers();
          this._sendSelectionClear();
          return;
        }
        this._scheduleSelectionCheck(sel.anchorNode || this.document?.activeElement, 180);
        return;
      }

      case "keyup": {
        if (!this._isTopContent() || !this._isWebOrFile()) {
          return;
        }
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
          const target = event.composedPath?.()[0] || event.target;
          this._scheduleSelectionCheck(target, 110);
        }
        return;
      }

      case "focusin": {
        this._handleEditableFocusIn(event);
        return;
      }

      case "focusout": {
        this._handleEditableFocusOut(event);
        return;
      }
    }
  }

  receiveMessage(msg) {
    switch (msg.name) {
      case "LoomPage:SetDarkMode":
        if (!this._isTopContent() || !this._isHttpOrHttps()) {
          return false;
        }
        this._applyDarkMode(Boolean(msg.data?.enabled));
        return true;

      case "LoomPage:SetSelectionBar":
        if (!this._isTopContent() || !this._isWebOrFile()) {
          return false;
        }
        this._selectionEnabled = Boolean(msg.data?.enabled);
        if (!this._selectionEnabled) {
          this._sendSelectionClear();
        }
        return true;

      case "LoomPage:GetPageMetrics": {
        if (!this._isTopContent() || !this._isWebOrFile()) {
          return null;
        }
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
        this.document.removeEventListener("mousedown", this._onMouseDown);
      }
      if (this._listenersBound && this.contentWindow) {
        this.contentWindow.removeEventListener("scroll", this._onScroll, {
          capture: true,
        });
      }
    } catch {}
    this._listenersBound = false;
    this._onMouseDown = null;
    this._onScroll = null;
  }
}
