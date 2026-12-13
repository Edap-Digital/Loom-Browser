/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/**
 * LoomPageFeaturesParent — privileged chrome-side JSWindowActor bridging:
 *   1. Per-site Loom Dark Mode state
 *   2. Cookie Banner Auto-Dismiss (respecting per-site Loom Shield exceptions)
 *   3. Smart Text Selection Bar coordinates & text
 *   4. Full-page scroll metrics for Loom Snap
 */

import { ContentBlockingAllowList } from "moz-src:///toolkit/components/antitracking/ContentBlockingAllowList.sys.mjs";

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

export class LoomPageFeaturesParent extends JSWindowActorParent {
  _getBrowserAndWindow() {
    const topBC = this.browsingContext?.top;
    const browser = topBC?.embedderElement;
    const win = browser?.ownerGlobal;
    return { browser, win };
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

  _isCookieDismissEnabledForBrowser(browser) {
    if (!Services.prefs.getBoolPref("loom.shield.cookieDismiss.enabled", true)) {
      return false;
    }
    try {
      if (
        browser &&
        ContentBlockingAllowList.canHandle(browser) &&
        ContentBlockingAllowList.includes(browser)
      ) {
        return false;
      }
    } catch {}
    return true;
  }

  receiveMessage(msg) {
    const { browser, win } = this._getBrowserAndWindow();
    const loom = win?.LoomBrowser;

    switch (msg.name) {
      case "LoomPage:InitQuery": {
        const host = getHostFromUri(msg.data?.url || "");
        return {
          darkMode: this._isDarkEnabledForHost(host),
          cookieDismiss: this._isCookieDismissEnabledForBrowser(browser),
          selectionBar: Services.prefs.getBoolPref(
            "loom.features.selectionBar.enabled",
            true
          ),
        };
      }

      case "LoomPage:Selection": {
        if (
          loom &&
          typeof loom._handlePageSelection === "function" &&
          browser === win?.gBrowser?.selectedBrowser
        ) {
          loom._handlePageSelection(browser, msg.data);
        }
        return null;
      }

      case "LoomPage:SelectionClear": {
        if (loom && typeof loom._hideSelectionBar === "function") {
          loom._hideSelectionBar();
        }
        return null;
      }

      case "LoomPage:CookieDismissed": {
        if (loom && typeof loom._handleCookieDismissed === "function" && browser) {
          loom._handleCookieDismissed(browser, Number(msg.data?.count || 1));
        }
        return null;
      }
    }
    return null;
  }
}
