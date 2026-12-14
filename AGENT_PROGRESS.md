# Loom Browser — Autonomous Engineering Progress (`AGENT_PROGRESS.md`)

**Workspace:** `/home/koez/Belgeler/projeler/loom-browser`  
**Gecko Base Commit (`gecko.env`):** `deb2f407762a1d6f89f74018229d3a3a83fa937e`

---

## Phase 1: Analysis Summary

- **Loom Kalkan (Shield) Root Causes Identified:**
  1. `openShieldPanel()` Strict toggle in `loom-experience.js` manually writes 7 tracking/fingerprinting/cookie prefs after setting `browser.contentblocking.category`, causing Gecko `ContentBlockingPrefs.sys.mjs` to flip `browser.contentblocking.category` back to `"custom"`, while `loom-experience.js` did not observe `browser.contentblocking.category`.
  2. `firefox.js` defines `loom.shield.adBlock.enabled = true`, but `#loom-shield-panel` had no cosmetic ad-block switch, `loom-experience.js` never broadcast `LoomPage:SetAdBlock`, and `loom-page-features-child.mjs` did not reset `_reportedAdCount = 0` on disable.
  3. `LoomPageFeatures` was registered with `allFrames: false`, skipping iframe ads and cross-origin CMPs; `onLocationChange` failed to reset counts on same-URL reloads; `loom-page-features-child.mjs` lacked `pageshow`/`popstate`, shadow-DOM traversal, and bounded `MutationObserver` cleanup.
  4. `#loom-shield-backdrop`/`#loom-shield-panel` rendered behind `#loom-sel-bar`, lacked viewport clamping, and lacked competing-overlay/blur cleanup.
- **Shortcut System Root Causes Identified:**
  1. `DEFAULT_SHORTCUTS` (`loom-experience.js`) and `DEFAULT_CUSTOM_SHORTCUTS` (`loom-studio.mjs`) were duplicated.
  2. Gecko `<key id="key_search">` (`Ctrl+K`) and `<key id="key_screenshot">` (`Ctrl+Shift+S`) conflicted with Loom `commandBar` and `snap`.
  3. Chrome and web editable-input checks were missing on several shortcuts and Spaces `1..9`, and Studio's recorder did not suppress chrome shortcuts (`loom-shortcut-recording`) or validate against Gecko reserved / Spaces combos.
- **Security, Crash Protection, Quarantine & Performance Targets:**
  1. `safeRun` / `safeStudio` only wrapped synchronous throws (swallowing async rejections).
  2. Self-updater quoting/path validation, `--pv-wall` CSS URL escaping, backup JSON import sanitization, `LoomPageFeaturesParent` IPC payload validation, `runQuickTranslate` `AbortController`, and stale `scripts/install-locales.ps1` references in `loom-i18n.mjs`.
  3. Hidden-tab/pagehide timer leaks (`loom-studio.mjs`, `loom-newtab.js`, `contentAreaDownloadsView.js`, `loom-experience.js`) and uncleaned listeners/observers.
  4. Stale root artifacts eligible for `_quarantine_backup/`: `loom-linux-update-2026-12-10.tar.gz`, `BROWSER_AUDIT_REPORT.md`, `notes/`.

---

## Milestone M1: Centralized Shortcuts, Packaging, Studio, NewTab & i18n — **COMPLETED**

### Files Created / Modified
- `firefox/browser/base/content/loom-shortcuts.mjs` *(new)*:
  - Pure ESM (zero top-level Gecko/Services imports) exporting `LOOM_SHORTCUT_DEFS`, `LOOM_SHORTCUT_DEF_MAP`, `DEFAULT_SHORTCUTS`, `RESERVED_GECKO_SHORTCUTS`, `normalizeKeyToken`, `normalizeEventKey` (`ev.code` normalization for `KeyA..Z`, `Digit0..9`, `Numpad0..9`, punctuation, `Space`, `F1..F24`, `Arrow*`, with `ev.key` fallback), `parseShortcutSpec`, `normalizeShortcutSpec`, `matchesShortcut`, `formatShortcut`, and `findShortcutConflict`.
- `firefox/browser/base/jar.mn`:
  - Registered `content/browser/loom-shortcuts.mjs (content/loom-shortcuts.mjs)`.
- `scripts/pack_omni.py`:
  - Added `"browser/base/content/loom-shortcuts.mjs": "chrome/browser/content/browser/loom-shortcuts.mjs"` to `OVERLAY_TO_BROWSER_OMNI`.
- `firefox/browser/base/content/loom-i18n.mjs`:
  - Replaced stale `scripts/install-locales.ps1` references with `scripts/install-locales.sh` / `scripts/stage_locales.py`.
  - Added `"shield.adBlockTitle"`, `"shield.adBlockDesc"`, and `"system.shortcutReserved"` to both `en-US` and `tr` with exact key parity.
- `firefox/browser/components/preferences/loom-studio.mjs`:
  - Imported `chrome://browser/content/loom-shortcuts.mjs`, removed duplicate `DEFAULT_CUSTOM_SHORTCUTS`, and updated the shortcut recorder to normalize `ev.code`, broadcast `loom-shortcut-recording` (`"1"`/`"0"`) via `Services.obs` (guaranteed cleanup on `Escape`, capture, `blur`, `pagehide`, `unload`), and reject Loom/Spaces/Gecko conflicts via `findShortcutConflict`.
  - Fixed `safeStudio` to catch async rejected Promises.
  - Added whitespace escaping in `validateWallpaperUrl` (with `https:`-only enforcement) for `--pv-wall` CSS `url(...)` safety and added `isBalancedSafeCss`.
  - Hardened backup JSON import (`loom.`-only, excluding `loom.studio.`, `<= 65536` string length, finite 32-bit integers, per-key sanitization for `loom.boosts.rules`, `loom.newtab.wallpaperUrl`, `loom.newtab.quickLinks`, `loom.shortcuts.custom`, `loom.spaces.list`, `loom.darkMode.sites`).
  - Gated `_statsTimer` (`_syncStatsTicker` / `_stopStatsTicker`) and `_previewClockTimer` (`_syncPreviewClockTicker` / `_stopPreviewClockTicker`) on `!document.hidden && document.visibilityState === "visible"`, and cleaned up timers/listeners (`onScroll`, `paneshown`, `visibilitychange`, `pagehide`, `unload`).
- `firefox/browser/base/content/loom-newtab.js`:
  - Reinforced `--loom-nt-wallpaper` (`safeWallpaperUrl` `https:`-only + data:image base64 + CSS char/whitespace escaping).
  - Gated `scheduleNextClockTick` and `armFocusInterval` on `!document.hidden && document.visibilityState === "visible"` and added `AbortController` (`lifecycleAC`) + `pagehide`/`unload` cleanup for timers and listeners.
- `scripts/test-loom.mjs`:
  - Updated test #19 to import and validate `loom-shortcuts.mjs`, `normalizeEventKey`, `findShortcutConflict`, `RESERVED_GECKO_SHORTCUTS`, `loom-studio.mjs` integration, `browser/base/jar.mn`, `scripts/pack_omni.py`, and `loom-experience.js` consistency.

### Verification Output (M1 Gate)
- Command:
  ```bash
  node --check firefox/browser/base/content/loom-shortcuts.mjs firefox/browser/components/preferences/loom-studio.mjs firefox/browser/base/content/loom-newtab.js firefox/browser/base/content/loom-i18n.mjs && python3 -m py_compile scripts/pack_omni.py && node scripts/test-loom.mjs
  ```
- Result:
  - Syntax checks (`node --check`, `py_compile`): **0 errors**
  - `node scripts/test-loom.mjs`: **19 passed, 0 failed**

---

## Phase 2: Loom Kalkan (Shield) End-to-End Fixes (M2 + M3) — **COMPLETED**

### Root Causes & Fixes Applied
1. **Strict / Standard Category Drift (`firefox/browser/base/content/loom-experience.js`):**
   - Removed the 7 manual `privacy.trackingprotection.*` / `privacy.fingerprintingProtection` / `network.cookie.cookieBehavior` pref writes inside `openShieldPanel()` Strict toggle; now only sets `browser.contentblocking.category` (`"strict"` / `"standard"`), letting Gecko `ContentBlockingPrefs.sys.mjs` atomically manage underlying defaults without flipping to `"custom"`.
   - Registered `Services.prefs.addObserver("browser.contentblocking.category", prefObserver)` (and cleaned it up on `unload`) so external category changes refresh `#loom-shield-btn` and Shield UI immediately.
2. **Cosmetic Ad-Block UI Switch, Cross-Frame Broadcast & Cumulative Counter (`loom-experience.js`, `loom-page-features-child.mjs`, `loom-i18n.mjs`):**
   - Added Cosmetic Ad-Blocker switch (`loom.shield.adBlock.enabled`) to `#loom-shield-panel` (`shield.adBlockTitle`, `shield.adBlockDesc`), plus `prefObserver` broadcast (`broadcastShieldFeatureState`) to all tabs and subframes via `pushActorMessageToBrowser` (`bc.getAllBrowsingContextsInSubtree()`).
   - In `loom-page-features-child.mjs`, marked hidden slots with `[data-loom-ad-hidden="1"]` in `_countAndReportAds()` for accurate cumulative per-frame counting (`MAX_AD_BLOCK_COUNT = 500`), and on `_applyCosmeticAdBlock(false)` removed styles + attributes, reset `_reportedAdCount = 0`, and emitted `LoomPage:AdBlocked { count: 0, frameId }`.
3. **Iframe / Subframe, Same-URL Reload, BFCache, Shadow DOM & SPA Mutation (`loom-experience.js`, `loom-page-features-parent.mjs`, `loom-page-features-child.mjs`):**
   - Registered `LoomPageFeatures` with `allFrames: true` and `matches: ["http://*/*", "https://*/*", "file://*/*"]`.
   - Guarded `_applyDarkMode`, `_inspectSelection`, `_scheduleSelectionCheck`, and `GetPageMetrics` with `_isTopContent()` (`bc && bc.isContent && bc.top === bc` in `loom-page-features-child.mjs:315–322`, repaired during E2E verification after finding `isTopContent` absent in Gecko `BrowsingContext.webidl`) so subframes never apply Dark Mode or corrupt Selection Bar coordinates.
   - Updated `LoomPageFeaturesParent._getBrowserAndWindow()` (`loom-page-features-parent.mjs:172–182`) to resolve `topBrowser = this.browsingContext?.top?.embedderElement`, guarded `LoomPage:Selection` and `LoomPage:SelectionClear` with `bc && bc.isContent && bc.top === bc` (`lines 247–249, 266–268`), and aggregated per-frame counts in `cosmeticAdCounts` / `cookieBannerCounts` (`WeakMap<browser, Map<frameId, count>>`), plus live Shield panel refresh via `refreshOpenPanelStatsRef` inside `syncShieldAndDarkButtons()` (`loom-experience.js:7390, 7502`).
   - Updated `tabsProgressListener.onLocationChange` to unconditionally clear `cookieBannerCounts`, `cosmeticAdCounts`, and `browserEditableFocusMap` on every top-level non-same-document navigation (including same-URL reloads), and coalesced `onContentBlockingEvent` via `scheduleShieldSync()` (`60ms`).
   - Added `pageshow` (BFCache `persisted` re-sweep), `popstate` (SPA route re-sweep), bounded deep shadow-DOM traversal (`MAX_DEEP_NODES = 2500`), and a debounced (`250ms`), auto-disconnecting `MutationObserver` (`12s` budget, cleaned up in `didDestroy()`).
   - Removed duplicate `mouseup`/`keyup` DOM listeners from `_bindDismissListeners()` (actor `events` already dispatch them), preventing double selection firing.
4. **Per-Site Pause Cross-Tab Sync & Panel Layering (`loom-experience.js`, `loom-ui.css`):**
   - Paused sites (`ContentBlockingAllowList`) now display `0` across all 4 stat tiles and total `0`, and toggling pause syncs `LoomPage:SetAdBlock` / `LoomPage:RunCookieDismiss` across all tabs sharing that host.
   - Raised `#loom-shield-backdrop` (`z-index: 2147483638`) and `#loom-shield-panel` (`z-index: 2147483639`) above `#loom-sel-bar` (`2147483635`), closed competing overlays (`hideSelectionBar()`, `closeAppMenu()`, `closeExtensionsMenu()`, `closeCommandBar()`), clamped panel X position to viewport, and added `window` `blur` auto-close with `closeShieldPanel()` cleanup.

---

## Phase 3: Centralized Shortcut System & Conflict Resolution (M1 + M2 + M3) — **COMPLETED**

### Architecture & Fixes Applied
- **Single Source of Truth (`firefox/browser/base/content/loom-shortcuts.mjs`):**
  - Centralized `LOOM_SHORTCUT_DEFS`, `DEFAULT_SHORTCUTS`, `RESERVED_GECKO_SHORTCUTS`, `ev.code` normalization (`normalizeEventKey`), `parseShortcutSpec`, `matchesShortcut`, `formatShortcut`, and `findShortcutConflict` across `loom-experience.js`, `loom-studio.mjs`, `browser/base/jar.mn`, and `scripts/pack_omni.py`.
- **Dynamic Native `<keyset>` De-confliction (`loom-experience.js`):**
  - Added `syncNativeKeysetConflicts()` (called at startup and on shortcut/feature pref changes) to dynamically set/restore `disabled="true"` on `#key_search` (`Ctrl+K`) and `#key_screenshot` (`Ctrl+Shift+S`) only when Loom actively owns those combos.
- **Studio Recording Suppression & Conflict Rejection (`loom-studio.mjs` <-> `loom-experience.js`):**
  - Studio broadcasts `loom-shortcut-recording` (`"1"`/`"0"`) via `Services.obs` during capture (cleaned up on `Escape`, capture, `blur`, `pagehide`, `unload`) and rejects collisions with Loom actions, Spaces `1..9`, and `RESERVED_GECKO_SHORTCUTS`.
- **Chrome + Web Editable Input Gating (`loom-page-features-child.mjs`, `loom-experience.js`):**
  - Child actor dispatches `LoomPage:EditableFocus { editable, frameId }` on `focusin`/`focusout` (using `composedPath()` for Shadow DOM and `doc.hasFocus()` guards for iframes across `http:`, `https:`, and `file:`), tracked per-frame in `browserEditableFocusMap` (cleared on `TabSelect`, `TabClose`, and top-level navigation).
  - Chrome `onKeyDown` resolves `deepActiveElement(document)` + `browserEditableFocusMap` and enforces `allowInChromeEditable` / `allowInWebEditable` and `!isAltGraph` on all 8 Loom shortcuts and Spaces `1..9` (`Digit1..9`).

### Old vs. New Shortcut Conflict Matrix

| Action / ID | Combo | Old State / Conflict | New Centralized Resolution |
|---|---|---|---|
| `commandBar` | `Ctrl+K` (`Cmd+K`) | Collided with Gecko `<key id="key_search">` (`Tools:Search`); lacked web/plain-chrome editable check | `syncNativeKeysetConflicts()` disables `#key_search` while active; `allowInWebEditable: false`, `allowInChromeEditable: "toggle-or-urlbar"` |
| `focusMode` | `Alt+Z` | Checked `inEditableChrome` only; hijacked web `<input>`/`<textarea>`/`[contenteditable]` | `allowInWebEditable: false`, `allowInChromeEditable: false` via `browserEditableFocusMap` + `deepActiveElement` |
| `splitView` | `Alt+Shift+S` | No `inEditableChrome` or web-editable check | `allowInWebEditable: false`, `allowInChromeEditable: false` |
| `snap` | `Ctrl+Shift+S` | Collided with Gecko `<key id="key_screenshot">` (`Browser:Screenshot`); missed web editable inputs | `syncNativeKeysetConflicts()` disables `#key_screenshot` while owned; `allowInWebEditable: false`, `allowInChromeEditable: false` |
| `cleanCopy` | `Alt+Shift+C` | Missed web editable elements | `allowInWebEditable: false`, `allowInChromeEditable: false` |
| `devKit` | `Alt+Shift+D` | No `inEditableChrome` or web-editable check | `allowInWebEditable: false`, `allowInChromeEditable: "when-open"` (toggles closed inside Dev Kit drawer only) |
| `darkMode` | `Alt+Shift+M` | Missed web editable elements | `allowInWebEditable: false`, `allowInChromeEditable: false` |
| `shield` | `Alt+Shift+K` | Missed web editable elements | `allowInWebEditable: false`, `allowInChromeEditable: false` |
| Spaces `1..9` | `Ctrl+Alt+1..9`, `Alt+Shift+1..9` | No editable checks; omitted from Studio reserved check; could collide with custom bindings | Enforces `!inChromeEdit && !inWebEdit && !isAltGraph`; `Digit1..9` `ev.code` match; all 18 combos in `RESERVED_GECKO_SHORTCUTS` |
| Studio Recorder | Custom combos | Allowed binding `Ctrl+T`, `Ctrl+W`, `Alt+Shift+1..9`, etc.; chrome intercepted keys while recording | `loom-shortcut-recording` suppresses chrome `onKeyDown`; `findShortcutConflict()` blocks Loom, Spaces, and `RESERVED_GECKO_SHORTCUTS` |

---

## Phase 4: General Bugs, Security Hardening, Crash Protection & Performance (M1 + M2 + M3) — **COMPLETED**

### Security & Crash Protection Fixes
1. **Async Promise Rejection Handling (`loom-experience.js`, `loom-studio.mjs`):**
   - `safeRun` (`loom-experience.js:454`) and `safeStudio` (`loom-studio.mjs`) now detect returned thenables (`res && typeof res.then === "function"`) and attach `.catch(...)` handlers so async failures (e.g. `updater.apply`, Studio actions) never trigger unhandled rejections.
2. **Self-Updater Path & Quote Hardening (`loom-experience.js:6820–6895`):**
   - Validated `updState.stagedPath` filename (`/^[A-Za-z0-9._-]+$/`, no `..`), verified parent equals `PathUtils.tempDir`, verified `IOUtils.exists(stagedNorm)`, escaped PowerShell single quotes (`''`) and `cmd` characters, and guarded `proc.run` before quitting.
3. **Strict IPC Payload Validation (`loom-page-features-parent.mjs:16–350`):**
   - Added `ALLOWED_MESSAGES` allowlist, top-frame `bc && bc.isContent && bc.top === bc` checks on `LoomPage:Selection` and `LoomPage:SelectionClear` (`lines 247–249, 266–268`), `sanitizeSelectionPayload()` finite/bounded geometry (`MIN_COORD..MAX_COORD`) and URL (`http:`/`https:`) validation, bounded counts (`MAX_AD_BLOCK_COUNT = 500`, `MAX_COOKIE_DISMISS_COUNT = 50`), and boolean/integer type checks for `EditableFocus` / `frameId`.
4. **`runQuickTranslate` Network Timeout & Lifecycle Guard (`loom-experience.js:7807–7880`):**
   - Added `credentials: "omit"`, `AbortController` with `8000ms` timeout (aborted on `hideSelectionBar()` / `unload`), and `boxEl.isConnected && !window.closed` guards.
5. **CSS URL Injection, Backup JSON Validation & Stale Script Cleanup (`loom-studio.mjs`, `loom-newtab.js`, `loom-i18n.mjs`):**
   - Preserved `https:`-only wallpaper validation with whitespace/CSS-char escaping, hardened backup JSON import (`loom.`-only, excluding `loom.studio.`, `<= 65536` chars, finite 32-bit integers, per-key validators `isBalancedSafeCss`, `validateWallpaperUrl`, `validateLinkHref`), and replaced `install-locales.ps1` references in `loom-i18n.mjs`.
6. **Lifecycle / Memory Leak & Performance Cleanups (`loom-experience.js`, `loom-page-features-child.mjs`, `loom-studio.mjs`, `loom-newtab.js`, `contentAreaDownloadsView.js`):**
   - Cleaned up overlay listeners on close and `unload`, canceled `glanceOpenRaf`/`commandFocusRaf` on `unload`, coalesced `onContentBlockingEvent` (`60ms`), auto-disconnected `MutationObserver` in `loom-page-features-child.mjs`, gated Studio/NewTab timers on `!document.hidden`, and removed the `visibilitychange` listener + called `LoomDownloadsHub.destroy()` on `pagehide`/`unload` in `contentAreaDownloadsView.js:584–603`.

---

## Phase 5: Dead / Broken File Quarantine & `overlay/` Sync (M4) — **COMPLETED**

### Reference Verification & Pre-Sync Checks
- Scanned `scripts/*`, `firefox/`, `overlay/`, `overlay-l10n/`, `patches/`, `.gitignore`, and `README.md` for static and dynamic references.
- Verified all 14 scripts in `scripts/` (`bash -n`, `py_compile`, `node --check`), all 6 files in `overlay-l10n/tr/`, and all 11 Loom files in `firefox/` are active and referenced.
- Compared `overlay/browser/branding/unofficial/loom.ico` vs. `firefox/browser/branding/unofficial/loom.ico` prior to sync: identical SHA-256 (`d1fd78131aaa158d3209dddce814f1e03e87f90550d8940ee86efdb8e4519dd6`), size (`30167` bytes), and mtime (`2026-12-12 16:29:34`).

### `_quarantine_backup/` Manifest & Justifications
1. `_quarantine_backup/loom-linux-update-2026-12-10.tar.gz` *(moved via `mv`)*
   - **Justification:** Superseded Dec 10 Linux update tarball (`254,432` bytes, untracked in repo root) containing outdated pre-refactor copies of `overlay/` and `patches/`; zero code or script references across the repo.
2. `_quarantine_backup/BROWSER_AUDIT_REPORT.md` *(moved via `git mv`)*
   - **Justification:** Outdated Dec 3 audit report (`40,975` bytes) referencing removed `l10n/tr-overrides/*` paths and pre-refactor state; zero code, build, or script references.
3. `_quarantine_backup/notes/` *(moved via `mv`)*
   - **Justification:** Empty leftover directory (`0` files) in repo root from Nov 20; listed only in `.gitignore`, zero code/build/script references.

### `sync-from-firefox.sh` & Unit Gate Output (M4)
- `./scripts/sync-from-firefox.sh`:
  - Synced `gecko.env` (`GECKO_COMMIT="deb2f407762a61a775f79b4dbe605f95c92e9d6d"`), `patches/loom.patch` (`257K`, byte-identical to `git -C firefox diff HEAD --diff-filter=a`), and all 12 files in `overlay/` (including `loom-shortcuts.mjs`, `loom-experience.js`, `loom-page-features-parent.mjs`, `loom-page-features-child.mjs`, `loom-studio.mjs`, `loom-newtab.js`, `loom-i18n.mjs`, `loom-ui.css`, `loom-newtab.css`, `loom-preferences.css`, `loom.ico`, `about-logo.svg` — all `cmp -s` verified 1:1 against `firefox/`).
- Syntax checks (`bash -n scripts/*.sh`, `py_compile scripts/*.py`, `node --check` on `scripts/test-loom.mjs` & M2/M3 JS/MJS files): **0 errors**
- `node scripts/test-loom.mjs`: **19 passed, 0 failed** *(expanded to 28 tests in Phase 6)*

---

## Phase 6: Automated Tests (`scripts/test-loom.mjs` & `scripts/test-loom-e2e.py`) — **COMPLETED**

### Unit & Invariant Suite (`node scripts/test-loom.mjs`: **28 passed, 0 failed**)
- Preserved all 19 baseline tests covering `loom-i18n.mjs` (`en-US`/`tr` parity, prototype safety, single-pass interpolation, locale normalization), URL/CSS/Clean-Copy security validators, zero `innerHTML` usage, CSS regression guards, `AsyncPrefs` UTF-8, `firefox.js` ordering, Loom Sync protections, and centralized `loom-shortcuts.mjs` validation.
- Added 9 new unit/invariant tests (Sections 6–8):
  - **R3 Centralized Shortcut Rules & Editable Gating (3 tests):** granular `LOOM_SHORTCUT_DEF_MAP` chrome/web editable rules (`commandBar` `"toggle-or-urlbar"`, `devKit` `"when-open"`), `ev.code` punctuation/Spec normalization & conflict rejection, and `loom-experience.js` / `loom-studio.mjs` dynamic `<key>` de-confliction + `loom-shortcut-recording` + `deepActiveElement` + `browserEditableFocusMap` integration.
  - **R2 Loom Kalkan & IPC Validation (3 tests):** absence of the 7 manual Strict prefs, `browser.contentblocking.category` observer, `allFrames: true`, `getAllBrowsingContextsInSubtree`, Cosmetic Ad Blocker toggle, unconditional non-same-doc `onLocationChange` reset, Shield z-index layering above `#loom-sel-bar`, Shadow DOM CMP / BFCache / SPA / `MutationObserver` cleanup / single selection listener / `isEditableNode` checks, and `LoomPageFeaturesParent` IPC allowlist/bounds/subframe rejection tests (`bc.isContent && bc.top === bc`).
  - **R4/R6b Fault Isolation, Security & Lifecycle (3 tests):** async `safeRun` & `safeStudio` catching both sync throws and rejected Promises, `validateWallpaperUrl` `https:`-only & CSS `url()` escaping, and `runQuickTranslate` (`AbortController` + `credentials: "omit"`) + `loom-i18n.mjs` (`.ps1` removed) + `contentAreaDownloadsView.js` lifecycle cleanup.

### Live Headless Marionette E2E Suite (`python3 scripts/test-loom-e2e.py`: **17 passed, 0 failed**)
- Preserved all 12 baseline Marionette tests (startup `about:newtab` layout, Quick Links UTF-8 Turkish round-trip, core navigation/302 redirect, Spaces & last-tab window survival, Glance security, RAM Sleep, `about:preferences` Studio isolation/ETP/Boost CSS guard, Bookmarks/History CRUD + `about:downloads`/`about:logins`, Popup/OAuth isolation, fault isolation & RAM/CPU defaults, Shield/Dark Mode/Snap/Tab Cleaner/Sync Studio, and zero Loom console errors).
- Added 5 new live E2E scenarios against `obj-loom/dist/bin/loom` using a local `http.server` fixture:
  1. **Kalkan Scenario 1 (`test_kalkan_category_and_adblock_toggle`):** Strict <-> Standard toggling in `#loom-shield-panel` preserves `"standard"` (never drifts to `"custom"`), and Cosmetic AdBlock toggling unhides `.adsbygoogle` / `[data-ad-slot]` nodes and resets reported counts to `0`.
  2. **Kalkan Scenario 2 (`test_kalkan_reload_reset_and_site_pause`):** Same-URL reload unconditionally resets Shield counts without inflation, per-site Pause (`ContentBlockingAllowList`) displays `0` stats and exposes hidden elements, and unpausing restores blocking.
  3. **Kalkan Scenario 3 (`test_kalkan_shadow_spa_and_layering`):** Open `#usercentrics-root` Shadow DOM CMP dismissal, dynamically injected SPA banner, iframe ad counting, top-frame-safe Dark Mode / Selection Bar, and `#loom-shield-panel` z-index layering above `#loom-sel-bar`.
  4. **Shortcut Scenario 4 (`test_shortcuts_focus_and_conflicts`):** Web `<input>`/`<textarea>` focus protects `Alt+Z` / `Alt+Shift+S` / `Alt+Shift+1` from firing while non-editable focus triggers them, and Studio recorder rejects `Ctrl+T` and `Alt+Shift+1` conflicts.
  5. **Crash / Security Scenario 5 (`test_crash_and_ipc_security`):** Rejects invalid wallpaper URL CSS injection and malformed/oversized `LoomPageFeaturesParent` IPC payloads cleanly with **0 Loom JS console errors** (`test_zero_loom_console_errors`).

### Gate 2 Review & Empirical Verification
- **Gate 2 Empirical Challenger:** **PASS (391/391 probes passed across R2, R3, R4, R5)**.
- **Gate 2 Cold-Start Reviewers (Shard 1 & Shard 2):** **APPROVED**.

---

## Phase 7: Performance Optimizations (Exact Files, Line Numbers & Functions) — **COMPLETED**

1. **`firefox/browser/base/content/loom-experience.js`:**
   - `scheduleShieldSync()` (`lines 7394–7404`) & `tabsProgressListener.onContentBlockingEvent()` (`lines 9913–9916`): Coalesces rapid multi-tracker blocking events into a single `60ms` UI/allowlist sync; `shieldSyncTimer` cleared in `unload` (`lines 9980–9983`).
   - `openShieldPanel()` / `closeShieldPanel()` (`lines 7342–7352, 7406, 7700`): Registers `shieldBlurHandler` on open and removes it immediately on close (and on `unload` at `line 9991`).
   - `openSnapPicker()` / `openSnapEditor()` / `closeSnapUi()` (`lines 8026–8035, 8049–8052, 8486–8487, 8590–8634`): Manages `snapAC` (`AbortController`) to tear down all Snap picker/region/editor listeners immediately on close.
   - `openOnboarding()` / `closeOnboarding()` (`lines 4745–4755, 4768–4778`): Cleans up `onboardingAC` (`AbortController`) and disconnects `onboardingMigObserver` on close and `unload` (`line 10062`).
   - `hideSelectionBar()` / `runQuickTranslate()` (`lines 7777–7785, 7807–7825, 7914–7915`): Aborts in-flight `selTranslateAC` (`AbortController`, `8000ms` timeout) when closing or re-triggering Selection Bar.
   - `unload` listener (`lines 9963–10088`): Cancels `glanceOpenRaf` (`lines 10042–10045`), `commandFocusRaf` (`lines 10046–10049`), `pendingStatsFrame` (`lines 10034–10037`), `mediaDockRaf` (`lines 10038–10041`), `perfHudRaf` via `setPerfHudActive(false)` (`lines 9561–9564, 10059`), and `shieldSyncTimer` (`lines 9980–9983`).
2. **`firefox/browser/base/content/loom-page-features-child.mjs`:**
   - `_bindDismissListeners()` (`lines 422–470`): Removed duplicate `mouseup`/`keyup` DOM listeners (already dispatched via actor `events`), keeping passive `mousedown`/`scroll`/`popstate` listeners cleaned up in `didDestroy()` (`lines 1038–1059`).
   - `_ensureMutationObserver()` / `_onCookieDismissSuccess()` / `_disconnectMutationObserver()` / `didDestroy()` (`lines 355–419, 709–715, 1038–1059`): `250ms` debounced (`MUTATION_DEBOUNCE_MS`) `MutationObserver` auto-disconnecting immediately upon banner dismissal or after the `12000ms` budget (`MUTATION_BUDGET_MS`), and always disconnected in `didDestroy()`.
   - `_countAndReportAds()` (`lines 632–659`): Tracks hidden slots via `[data-loom-ad-hidden="1"]` attribute to avoid redundant recounts and IPC traffic.
3. **`firefox/browser/components/preferences/loom-studio.mjs`:**
   - `_syncStatsTicker()` / `_stopStatsTicker()` (`lines 1596–1627`) and `_syncPreviewClockTicker()` / `_stopPreviewClockTicker()` (`lines 1629–1670`): Pauses Studio telemetry and preview clock intervals whenever `document.hidden` is true, and clears timers/listeners on `pagehide`/`unload` (`lines 1517–1579, 5379, 5436`).
4. **`firefox/browser/base/content/loom-newtab.js`:**
   - `scheduleNextClockTick()` (`lines 396–417`) and `armFocusInterval()` (`lines 1259–1304`): Pauses New Tab clock/Pomodoro timers when `document.hidden` is true and tears down `lifecycleAC` (`AbortController`, `lines 1408–1500`) on `pagehide`/`unload`.
5. **`firefox/browser/components/downloads/content/contentAreaDownloadsView.js`:**
   - `ContentAreaDownloadsView.init()` (`lines 584–603`): Removes `onVisibilityChange` listener on `document` and calls `LoomDownloadsHub.destroy()` inside `onCleanup` on `pagehide`/`unload`.

---

## Phase 8: Final Build, Sync & Gate Verification — **COMPLETED**

- **Overlay & Patch Sync:** `./scripts/sync-from-firefox.sh` -> exit `0` (`12/12` `overlay/` files `cmp -s` verified 1:1 with `firefox/`, `patches/loom.patch` byte-identical, `gecko.env` synced to `deb2f407762a61a775f79b4dbe605f95c92e9d6d`).
- **Build & Locale Staging:** `cd firefox && $(uv python find 3.12) ./mach build faster && ../scripts/install-locales.sh` -> exit `0` (`0` compiler warnings, `tr` locale + `multilocale.txt` + `.purgecaches` refreshed).
- **Syntax / Static Checks:** `node --check` (`9/9` Loom JS/MJS files), `python3 -m py_compile scripts/*.py`, `bash -n scripts/*.sh` -> exit `0`.
- **Unit & Invariant Suite:** `node scripts/test-loom.mjs` -> **28 passed, 0 failed**.
- **Live Headless Marionette E2E Suite:** `python3 scripts/test-loom-e2e.py` -> **17 passed, 0 failed** (**0** Loom JS console errors).
- **Final Gate Summary:**
  - **Gate 1 (`GATE_RESULT.md`):** **PASS**
  - **Gate 2 Cold-Start Reviewers (Shard 1 & Shard 2):** **APPROVED**
  - **Gate 2 Empirical Challenger:** **PASS (391/391)**


---

## Phase 9: Loom Kalkan Removal (User Request) — **COMPLETED**

- **User Decision:** Removed the custom **Loom Kalkan** UI, cosmetic ad-slot hider, CMP cookie-banner auto-dismisser, and `Alt+Shift+K` shortcut (`#loom-shield-btn`, `#loom-shield-panel`, `#loom-shield-backdrop`, `loom.shield.cookieDismiss.enabled`, `loom.shield.adBlock.enabled`) so the feature can be redesigned properly later, while preserving Gecko's native Enhanced Tracking Protection (`browser.contentblocking.category` Balanced / Strict selector in Loom Studio), Per-Site Loom Dark Mode (`#loom-dark-btn`), Smart Text Selection Bar (`#loom-sel-bar`), Loom Snap, Tab Hover Previews & Tab Cleaner, Loom Sync Studio, and all centralized shortcut / security / lifecycle hardening.
- **Verification:**
  - `./scripts/sync-from-firefox.sh` + `git -C firefox apply --reverse --check ../patches/loom.patch`: **0 errors**
  - `node scripts/test-loom.mjs`: **28 passed, 0 failed**
  - `cd firefox && $(uv python find 3.12) ./mach build faster && ../scripts/install-locales.sh`: **0 errors, 0 warnings**
  - `python3 scripts/test-loom-e2e.py`: **15 passed, 0 failed (0 Loom JS console errors)**


---

## Phase 10: Sync Unification, Expanded Themes (WCAG AA/AAA), `null` Leak Fix & 4-Tier Performance Profiles — **COMPLETED**

- **Sync & About Consolidation + `null` Bug Fix:**
  - Removed the legacy Account & Sync button/description from About (`_buildAboutTab()`), added a unified `paneSync` bridge, and enhanced `#loom-tabpanel-sync` (`loom-studio.mjs`) with live `weave:service:sync:*` error/status banners, active engine counters, Browser Data Importer access, broken-avatar fallback, and accurate theme reset copy.
  - Fixed the literal `"null"` text leak in the Sync account card caused by native `accountCard.append(..., confirmBox)` by introducing `appendSafe(...)`, and eliminated duplicate email lines when `displayName` is empty.
- **Expanded Theme Palette (11 Moods, 10 Accents, WCAG Verified):**
  - Added 6 new moods (`midnight`, `aurora`, `alabaster`, `sage`, `contrast-dark`, `contrast-light`) and 4 new accents (`rose`, `mint`, `cobalt`, `coral`) with full light-mode `color-scheme` and contrast-safe light accent overrides across `loom-ui.css`, `loom-preferences.css`, `loom-newtab.css`, `contentAreaDownloadsView.css`, `loom-studio.mjs`, `loom-experience.js`, `loom-newtab.js`, and `loom-i18n.mjs` (`en-US` & `tr`, 804/804 parity).
- **4-Tier Graduated Performance Profiles, Customization & Optional Reduce Motion:**
  - Default startup profile set to **`normal`** (`loom.perf.mode = "normal"`) with optional **`loom.perf.reduceMotion = false`** (off by default).
  - Implemented 4 preset cards (**Saf Performans / `ultra`**, **Dengeli Performans / `balanced`**, **Normal / `normal`**, **Maksimum Görsellik / `quality`**) plus the **Özelleştirme / Customization** panel (auto-switching to `"custom"` on manual toggle) and GPU compositor / `contain: layout style` / interaction-only `will-change` / `rAF` throttling optimizations.
- **Verification:**
  - `./scripts/sync-from-firefox.sh` + `git -C firefox apply --reverse --check ../patches/loom.patch`: **0 errors**
  - `node scripts/test-loom.mjs`: **35 passed, 0 failed**
  - `cd firefox && $(uv python find 3.12) ./mach build faster && ../scripts/install-locales.sh`: **0 errors, 0 warnings**
  - `python3 scripts/test-loom-e2e.py`: **21 passed, 0 failed (0 Loom JS console errors)**
