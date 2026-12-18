/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/**
 * LoomPageFeaturesParent — privileged chrome-side JSWindowActor bridging:
 *   1. Per-site Loom Dark Mode state
 *   2. Smart Text Selection Bar coordinates & text
 *   3. Editable focus state across remote frames (http/https/file)
 *   4. Full-page scroll metrics for Loom Snap
 */

const ALLOWED_MESSAGES = new Set([
  "LoomPage:InitQuery",
  "LoomPage:Selection",
  "LoomPage:SelectionClear",
  "LoomPage:EditableFocus",
]);

const MAX_SELECTION_TEXT_LEN = 4000;
const MAX_URL_LEN = 4096;
const MAX_TITLE_LEN = 512;
const MIN_COORD = -10000;
const MAX_COORD = 20000;

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function parseFrameId(data, browsingContext) {
  if (isPlainObject(data) && Object.hasOwn(data, "frameId") && data.frameId !== undefined) {
    if (
      typeof data.frameId !== "number" ||
      !Number.isFinite(data.frameId) ||
      !Number.isInteger(data.frameId) ||
      data.frameId < 0
    ) {
      return null;
    }
  }
  const bcId = browsingContext?.id;
  if (typeof bcId === "number" && Number.isFinite(bcId) && Number.isInteger(bcId) && bcId >= 0) {
    return bcId;
  }
  if (isPlainObject(data) && typeof data.frameId === "number") {
    return data.frameId;
  }
  return 0;
}

function parseDarkSites() {
  try {
    const raw = Services.prefs.getStringPref("loom.darkMode.sites", "{}");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function getHostFromUri(uriStr) {
  if (typeof uriStr !== "string" || uriStr.length > MAX_URL_LEN) {
    return "";
  }
  try {
    const u = new URL(uriStr);
    if (u.protocol !== "http:" && u.protocol !== "https:") {
      return "";
    }
    return u.hostname.toLowerCase();
  } catch {
    return "";
  }
}

function sanitizeWebOrFileUrl(uriStr) {
  if (typeof uriStr !== "string" || uriStr.length > MAX_URL_LEN) {
    return "";
  }
  try {
    const u = new URL(uriStr);
    if (u.protocol !== "http:" && u.protocol !== "https:" && u.protocol !== "file:") {
      return "";
    }
    return u.href;
  } catch {
    return "";
  }
}

function sanitizeSelectionPayload(rawData) {
  if (!isPlainObject(rawData) || typeof rawData.text !== "string") {
    return null;
  }
  if (rawData.text.length > MAX_SELECTION_TEXT_LEN) {
    return null;
  }
  const text = rawData.text.trim();
  if (!text.length || text.length > MAX_SELECTION_TEXT_LEN) {
    return null;
  }
  const rawRect = rawData.rect;
  if (!isPlainObject(rawRect)) {
    return null;
  }
  const rawX = Number.isFinite(rawRect.x) ? rawRect.x : rawRect.left;
  const rawY = Number.isFinite(rawRect.y) ? rawRect.y : rawRect.top;
  const rawW = rawRect.width;
  const rawH = rawRect.height;
  if (
    typeof rawX !== "number" ||
    !Number.isFinite(rawX) ||
    typeof rawY !== "number" ||
    !Number.isFinite(rawY) ||
    typeof rawW !== "number" ||
    !Number.isFinite(rawW) ||
    typeof rawH !== "number" ||
    !Number.isFinite(rawH) ||
    rawW < 0 ||
    rawH < 0 ||
    (rawW < 1 && rawH < 1)
  ) {
    return null;
  }

  const x = clampNumber(rawX, MIN_COORD, MAX_COORD);
  const y = clampNumber(rawY, MIN_COORD, MAX_COORD);
  const width = clampNumber(rawW, 0, MAX_COORD);
  const height = clampNumber(rawH, 0, MAX_COORD);
  const right = Number.isFinite(rawRect.right)
    ? clampNumber(rawRect.right, MIN_COORD, MAX_COORD)
    : clampNumber(x + width, MIN_COORD, MAX_COORD);
  const bottom = Number.isFinite(rawRect.bottom)
    ? clampNumber(rawRect.bottom, MIN_COORD, MAX_COORD)
    : clampNumber(y + height, MIN_COORD, MAX_COORD);

  const pageTitle =
    typeof rawData.pageTitle === "string"
      ? rawData.pageTitle.slice(0, MAX_TITLE_LEN)
      : "";
  const pageUrl = sanitizeWebOrFileUrl(rawData.pageUrl);

  return {
    text,
    rect: {
      x,
      y,
      left: x,
      top: y,
      right,
      bottom,
      width,
      height,
    },
    pageTitle,
    pageUrl,
  };
}

export class LoomPageFeaturesParent extends JSWindowActorParent {
  _getBrowserAndWindow() {
    const topBC = this.browsingContext?.top;
    const topBrowser =
      topBC?.embedderElement || this.browsingContext?.embedderElement || null;
    const win =
      topBC?.topChromeWindow ||
      topBrowser?.ownerDocument?.defaultView ||
      topBrowser?.ownerGlobal ||
      null;
    return { topBrowser, win };
  }

  _isDarkEnabledForHost(host) {
    if (!host) {
      return false;
    }
    const sites = parseDarkSites();
    if (Object.hasOwn(sites, host)) {
      return Boolean(sites[host]);
    }
    return Services.prefs.getBoolPref("loom.darkMode.autoGlobal", false);
  }

  receiveMessage(msg) {
    try {
      if (!msg || typeof msg.name !== "string" || !ALLOWED_MESSAGES.has(msg.name)) {
        return null;
      }
      const { topBrowser, win } = this._getBrowserAndWindow();
      const loom = win?.LoomBrowser;
      if (!topBrowser || !loom) {
        return null;
      }

      switch (msg.name) {
        case "LoomPage:InitQuery": {
          const validUrl = sanitizeWebOrFileUrl(msg.data?.url);
          if (!validUrl) {
            return {
              darkMode: false,
              selectionBar: false,
            };
          }
          const host = getHostFromUri(validUrl);
          return {
            darkMode: host ? this._isDarkEnabledForHost(host) : false,
            selectionBar: Services.prefs.getBoolPref(
              "loom.features.selectionBar.enabled",
              true
            ),
          };
        }

        case "LoomPage:Selection": {
          const bc = this.browsingContext;
          if (!bc || !bc.isContent || bc.top !== bc) {
            return null;
          }
          if (
            typeof loom._handlePageSelection !== "function" ||
            topBrowser !== win.gBrowser?.selectedBrowser
          ) {
            return null;
          }
          const sanitized = sanitizeSelectionPayload(msg.data);
          if (!sanitized) {
            return null;
          }
          loom._handlePageSelection(topBrowser, sanitized);
          return null;
        }

        case "LoomPage:SelectionClear": {
          const bc = this.browsingContext;
          if (!bc || !bc.isContent || bc.top !== bc) {
            return null;
          }
          if (
            typeof loom._hideSelectionBar === "function" &&
            (!win.gBrowser || topBrowser === win.gBrowser.selectedBrowser)
          ) {
            loom._hideSelectionBar();
          }
          return null;
        }

        case "LoomPage:EditableFocus": {
          if (!isPlainObject(msg.data) || typeof msg.data.editable !== "boolean") {
            return null;
          }
          const frameId = parseFrameId(msg.data, this.browsingContext);
          if (frameId === null) {
            return null;
          }
          if (typeof loom.onWebEditableFocus === "function") {
            loom.onWebEditableFocus(topBrowser, msg.data.editable, frameId);
          }
          return null;
        }
      }
    } catch {
      return null;
    }
    return null;
  }
}
