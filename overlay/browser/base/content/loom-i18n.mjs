/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/**
 * Loom Browser i18n Engine — by Edap Digital
 *
 * Extensible multi-locale dictionary synced with Gecko's Services.locale.
 * To add a new language in the future (e.g. "de", "fr", "es"):
 *   1. Append an entry to LOOM_LOCALES
 *   2. Add a matching dictionary block in MESSAGES
 *   3. Add the locale code to LOOM_LOCALES in scripts/install-locales.sh / scripts/stage_locales.py
 */

export const LOOM_LOCALES = [
  { code: "tr", nativeName: "Türkçe", shortLabel: "TR" },
  { code: "en-US", nativeName: "English", shortLabel: "EN" },
];

const DEFAULT_SPACE_NAMES = {
  general: { tr: "Genel", "en-US": "General" },
  work: { tr: "İş", "en-US": "Work" },
  dev: { tr: "Geliştirme", "en-US": "Dev" },
  research: { tr: "Araştırma", "en-US": "Research" },
};

const KNOWN_DEFAULT_NAME_SETS = Object.assign(
  Object.create(null),
  Object.fromEntries(
    Object.entries(DEFAULT_SPACE_NAMES).map(([id, map]) => [
      id,
      new Set(Object.values(map)),
    ])
  )
);

const MESSAGES = {
  "en-US": {
    // Language & Studio Header
    "lang.sectionTitle": "Language",
    "lang.rowTitle": "Browser Language",
    "lang.rowDesc":
      "Applies uniformly to Loom Studio, menus, New Tab, and all native browser settings.",
    "lang.missingPack":
      "{lang} language pack is not staged yet — run ./scripts/install-locales.sh (or scripts/stage_locales.py) and restart.",
    "lang.switchedToast": "Language · {lang}",

    "studio.title": "Loom Studio",
    "studio.subtitle":
      "Appearance, custom workspaces, top toolbar, New Tab widgets, and memory control.",
    "studio.resetAll": "Reset Defaults",
    "studio.resetDone": "Reset",
    "studio.tab.appearance": "Appearance",
    "studio.tab.packs": "Texture Store",
    "packs.title": "Loom Texture Store",
    "packs.subtitle": "Install modular theme, atmosphere, and interactive effect packs (.loompack) with one click. Uninstalling removes every layer cleanly.",
    "packs.installLocal": "Install Local .loompack…",
    "packs.officialBadge": "Official",
    "packs.activeBadge": "Active",
    "packs.installedBadge": "Installed",
    "packs.disabledBadge": "Disabled",
    "packs.installBtn": "Install",
    "packs.enableBtn": "Enable",
    "packs.disableBtn": "Disable",
    "packs.uninstallBtn": "Uninstall",
    "packs.openTabBtn": "Open Pack Studio",
    "packs.permissionsLabel": "Permissions",
    "packs.previewsLabel": "Previews",
    "packs.empty": "No texture packs available yet.",
    "packs.versionLabel": "v{v}",
    "packs.byAuthor": "by {name}",
    "packs.installSuccess": "Installed: {name}",
    "packs.uninstallSuccess": "Uninstalled: {name}",
    "packs.installError": "Failed to install pack: {err}",
    "studio.tab.spaces": "Workspaces",
    "studio.tab.sidebar": "Sidebar",
    "studio.tab.newtab": "New Tab",
    "studio.tab.browsing": "Search & Downloads",
    "studio.tab.privacy": "Privacy & Vault",
    "studio.tab.system": "Memory & Tools",
    "studio.tab.about": "About Loom",
    "studio.nav.addons": "Extensions & Themes",
    "studio.nav.legacyLink": "Advanced System Panes",
    "preview.label": "Live Shell Preview",
    "shield.custom": "Custom",
    "validation.invalidUrl": "Enter a valid http:// or https:// URL.",
    "validation.invalidWallpaper": "Enter a valid https:// image URL.",
    "validation.invalidHomeUrl": "Enter a valid http(s):// or about:newtab URL.",
    "validation.invalidCss": "CSS has unbalanced braces or unsupported directives.",
    "preview.floatingOn": "Floating",
    "preview.floatingOff": "Edge-to-Edge",
    "preview.ambientOn": "Ambient On",
    "preview.ambientOff": "Ambient Off",
    "preview.collapse": "Fold preview",
    "preview.expand": "Expand preview",

    // Metrics strip
    "metrics.ramUsage": "Live RAM",
    "metrics.processes": "{count} processes",
    "metrics.active": "Active",
    "metrics.sleeping": "Sleeping",
    "metrics.saved": "Memory Saved",
    "metrics.ready": "Ready",
    "metrics.sleepBtn": "Sleep Background",
    "metrics.trimBtn": "Free Memory",
    "metrics.trimmed": "Memory trimmed",
    "metrics.sleptCount": "{count} tabs put to sleep",
    "metrics.noneToSleep": "No tabs to sleep",

    // Moods & Accents
    "mood.obsidian.name": "Obsidian",
    "mood.obsidian.desc": "Deep matte graphite",
    "mood.slate.name": "Slate",
    "mood.slate.desc": "Cool slate stone",
    "mood.noir.name": "Warm Noir",
    "mood.noir.desc": "Warm charcoal",
    "mood.pine.name": "Pine",
    "mood.pine.desc": "Deep forest pine",
    "mood.graphite.name": "Graphite",
    "mood.graphite.desc": "Pure monochrome",
    "mood.midnight.name": "Midnight Dusk",
    "mood.midnight.desc": "Eye-friendly indigo night",
    "mood.aurora.name": "Aurora Pastel",
    "mood.aurora.desc": "Soft twilight mauve",
    "mood.alabaster.name": "Alabaster Light",
    "mood.alabaster.desc": "Calm warm daylight",
    "mood.sage.name": "Sage Pastel",
    "mood.sage.desc": "Soft mint-leaf daylight",
    "mood.contrast-dark.name": "High Contrast Dark",
    "mood.contrast-dark.desc": "Maximum OLED contrast",
    "mood.contrast-light.name": "High Contrast Light",
    "mood.contrast-light.desc": "Crisp high-legibility white",
    "accent.mono": "Monochrome",
    "accent.slate": "Slate",
    "accent.pine": "Pine",
    "accent.sand": "Sand",
    "accent.indigo": "Indigo",
    "accent.amber": "Amber",
    "accent.rose": "Pastel Rose",
    "accent.mint": "Vivid Mint",
    "accent.cobalt": "Vivid Cobalt",
    "accent.coral": "Soft Coral",

    // Appearance tab
    "appearance.surfaceGroup": "Surface & Accent",
    "appearance.accentTitle": "Accent Color",
    "appearance.accentDesc":
      "Active tab thread, primary controls, and New Tab highlights.",
    "appearance.ambientTitle": "Site-Adaptive Ambient Tint",
    "appearance.ambientDesc":
      "Reflects the active website's dominant tone softly on the browser shell.",
    "appearance.ambientIntensityTitle": "Tint Intensity",
    "appearance.ambientIntensityDesc":
      "How noticeable the ambient reflection appears on surfaces.",
    "appearance.ambient.subtle": "Subtle",
    "appearance.ambient.balanced": "Balanced",
    "appearance.ambient.vivid": "Vivid",
    "appearance.canvasGroup": "Canvas & Density",
    "appearance.floatingTitle": "Floating Web Canvas",
    "appearance.floatingDesc":
      "Frames the web page with subtle margins and rounded corners.",
    "appearance.gapTitle": "Canvas Margin",
    "appearance.gapDesc": "Spacing between the web canvas and the sidebar.",
    "appearance.radiusTitle": "Corner Radius",
    "appearance.radiusDesc":
      "Corner curvature for the web canvas and sidebar.",
    "appearance.densityTitle": "UI Density",
    "appearance.densityDesc": "Vertical tab row height and breathing room.",
    "appearance.density.compact": "Compact",
    "appearance.density.normal": "Balanced",
    "appearance.density.spacious": "Spacious",
    "appearance.startupAnimTitle": "Startup Animation",
    "appearance.startupAnimDesc":
      "Play the Aperture Portal logo reveal when Loom launches.",
    "appearance.startupAnimPreview": "Preview",
    "appearance.fsTransitionTitle": "Fullscreen Fade Transition",
    "appearance.fsTransitionDesc":
      "Play a smooth dark cinema fade when entering or leaving fullscreen.",
    "appearance.winControlsTitle": "Window Controls Position",
    "appearance.winControlsDesc":
      "Place minimize, maximize, and close buttons on the top-right or top-left.",
    "appearance.winControls.right": "Right",
    "appearance.winControls.left": "Left",
    "appearance.webThemeTitle": "Website Appearance",
    "appearance.webThemeDesc":
      "Choose whether websites use automatic, dark, or light color schemes.",
    "appearance.webTheme.auto": "Auto",
    "appearance.webTheme.dark": "Dark",
    "appearance.webTheme.light": "Light",
    "bridge.openStudio": "Open in Loom Studio",
    "bridge.homeTitle": "New Tab & Widgets Managed by Loom Studio",
    "bridge.homeDesc":
      "Clock, greeting, quick links, scratchpad, focus timer and wallpapers are configured in Loom Studio.",
    "bridge.tabsTitle": "Sidebar & Workspaces Managed by Loom Studio",
    "bridge.tabsDesc":
      "Vertical sidebar behavior, width, tools dock and Loom Spaces are configured in Loom Studio.",
    "bridge.langTitle": "Loom Interface Language",
    "bridge.langDesc":
      "Switch the browser UI instantly between Turkish and English from the top TR / EN toggle or Loom Studio.",
    "about.subtitle":
      "Minimal, fast, Gecko-powered desktop browser crafted by Edap Digital.",
    "about.engineLabel": "Gecko Engine",
    "about.platformLabel": "Platform",
    "about.openStudio": "Open Loom Studio",
    "about.repoBtn": "GitHub Repository",
    "update.groupTitle": "Loom Updates",
    "update.autoTitle": "Automatic Background Updates",
    "update.autoDesc":
      "Downloads new Loom releases silently and installs on restart. When off, an Update button appears next to Extensions.",
    "update.checkBtn": "Check for Updates",
    "update.installLatestPlatform": "Install Latest {platform} Package",
    "update.checking": "Checking for updates…",
    "update.upToDate": "Loom is up to date (v{ver})",
    "update.available": "Update available: v{ver}",
    "update.downloading": "Downloading update ({pct}%)…",
    "update.verifying": "Verifying SHA-256 checksum…",
    "update.ready": "Update v{ver} ready — restart to apply",
    "update.error": "Could not check for updates",
    "update.pillBtn": "Update",
    "update.pillReady": "Restart",
    "update.panelTitle": "Loom Update Available",
    "update.panelReadyTitle": "Update Ready to Install",
    "update.versionFlow": "v{cur} → v{next}",
    "update.installNow": "Download & Update",
    "update.restartNow": "Restart & Update",
    "update.releaseNotes": "Release Notes",
    "update.noNotes": "Performance, memory, and Loom Studio improvements.",
    "update.devNote": "Development build detected — opened GitHub Releases page.",

    // Loom Sync tab & Theme/Pref Protection
    "studio.tab.sync": "Sync",
    "sync.heroTitle": "Loom Sync",
    "sync.heroDesc":
      "Sync your bookmarks, passwords, open tabs, and Loom settings across devices without letting external Firefox themes overwrite your Obsidian UI.",
    "sync.statusSignedIn": "Connected & Syncing",
    "sync.statusPaused": "Signed in (Sync Paused)",
    "sync.statusNotVerified": "Email Verification Needed",
    "sync.statusLoginFailed": "Re-sign-in Required",
    "sync.statusSignedOut": "Not Signed In",
    "sync.statusDisabled": "Account Sync Disabled",
    "sync.statusError": "Sync Error",
    "sync.defaultAccountName": "Mozilla Account",
    "sync.unnamedDevice": "This Device",
    "sync.signedOutTitle": "Sign in to Sync Across Devices",
    "sync.signedOutDesc":
      "Use your Mozilla account to sync bookmarks, passwords, tabs, and Loom preferences safely — Loom automatically shields your theme and New Tab from unwanted changes.",
    "sync.disabledDesc":
      "Mozilla Account sync is disabled by configuration preference (identity.fxaccounts.enabled).",
    "sync.errorVerifyDesc":
      "Check your inbox and confirm your email verification link, then click Sync Now.",
    "sync.errorLoginDesc":
      "Your Mozilla Account session expired or changed. Reconnect to resume syncing bookmarks, tabs, and settings.",
    "sync.errorServiceDesc":
      "Last sync reported a connection or server error ({code}). Check your network and try Sync Now.",
    "sync.deviceSaveError": "Could not update device name.",
    "sync.activeEnginesCount": "{active} / {total} active",
    "sync.bridgeTitle": "Unified Loom Sync Settings",
    "sync.bridgeDesc":
      "Manage account sign-in, synced categories, connected devices, and Loom Theme Shields in one place inside Loom Studio.",
    "sync.bridgeBtn": "Open Unified Sync",
    "sync.importBrowserTitle": "Import Data from Another Browser",
    "sync.importBrowserDesc":
      "Bring passwords, bookmarks, and browsing history from Chrome, Edge, Brave, or Firefox.",
    "sync.importBrowserBtn": "Open Importer",
    "sync.signInBtn": "Sign In / Create Account",
    "sync.reconnectBtn": "Reconnect Account",
    "sync.enableSyncBtn": "Turn On Sync",
    "sync.syncNowBtn": "Sync Now",
    "sync.syncingBtn": "Syncing…",
    "sync.pairBtn": "Pair Another Device (QR)",
    "sync.manageBtn": "Manage Account",
    "sync.disconnectBtn": "Disconnect",
    "sync.disconnectKeepBtn": "Disconnect & Keep Local Data",
    "sync.disconnectWipeBtn": "Disconnect & Clear Synced Data",
    "sync.cancelBtn": "Cancel",
    "sync.disconnectConfirm":
      "Choose whether to keep your bookmarks, history, and passwords on this device after disconnecting:",
    "sync.lastSyncLabel": "Last synced: {time}",
    "sync.neverSynced": "Not synced yet",
    "sync.deviceGroup": "This Device & Connected Devices",
    "sync.deviceNameLabel": "Device Name",
    "sync.deviceSaveBtn": "Save Name",
    "sync.deviceSaved": "Device name updated",
    "sync.connectedDevices": "Connected Devices",
    "sync.noOtherDevices": "Only this device is currently connected.",
    "sync.currentBadge": "This device",
    "sync.enginesGroup": "Choose What to Sync",
    "sync.enginesDesc":
      "Pick exactly which data types sync on this Loom installation.",
    "sync.engine.bookmarks": "Bookmarks",
    "sync.engine.bookmarksDesc": "Folders, saved links, and bookmark bar items.",
    "sync.engine.tabs": "Open Tabs",
    "sync.engine.tabsDesc": "Access tabs open on your other devices.",
    "sync.engine.history": "History",
    "sync.engine.historyDesc": "Visited sites and address bar suggestions.",
    "sync.engine.passwords": "Passwords",
    "sync.engine.passwordsDesc": "Saved logins encrypted end-to-end.",
    "sync.engine.addons": "Extensions (No Themes)",
    "sync.engine.addonsDesc":
      "Syncs browser extensions only — external Firefox themes are blocked by Loom.",
    "sync.engine.prefs": "Preferences & Loom Settings",
    "sync.engine.prefsDesc":
      "Syncs privacy defaults and safe Loom preferences (theme, spaces, Atelier New Tab).",
    "sync.engine.addresses": "Addresses",
    "sync.engine.addressesDesc": "Saved shipping and form autofill addresses.",
    "sync.engine.creditcards": "Payment Methods",
    "sync.engine.creditcardsDesc": "Encrypted payment cards.",
    "sync.guardGroup": "Loom Sync Shields & Theme Safety",
    "sync.guardDesc":
      "Control how Loom protects your selected Mood theme and Atelier New Tab from external Firefox sync overrides.",
    "sync.protectThemeTitle": "Protect Loom Theme",
    "sync.protectThemeDesc":
      "Blocks synced Firefox themes (such as Alpenglow / purple themes) from overriding Loom's sidebar, colors, and borders.",
    "sync.resetThemeBtn": "Reset External Theme Now",
    "sync.resetThemeDesc":
      "Disables any active third-party Firefox add-on theme and restores Loom's clean surface tokens.",
    "sync.themeResetToast": "Loom theme restored",
    "sync.protectNewTabTitle": "Protect Loom Atelier New Tab",
    "sync.protectNewTabDesc":
      "Blocks Firefox sponsored shortcuts, Pocket stories, and homepage overrides from replacing Loom New Tab.",
    "sync.syncLoomPrefsTitle": "Sync Loom Preferences Between Loom Devices",
    "sync.syncLoomPrefsDesc":
      "Syncs Mood, Accent, Workspaces, Quick Links, Atelier Notes, Dark Mode sites, and Performance preferences across Loom devices.",
    "sync.perDeviceTitle": "Keep Sync Choices Local to This Device",
    "sync.perDeviceDesc":
      "Disabling a category here only affects this Loom installation and will not turn it off on your phone or other computers.",
    "sync.allowThemesTitle": "Allow External Add-on Themes (Advanced)",
    "sync.allowThemesDesc":
      "Off by default. Turn on only if you intentionally want to install or sync third-party Firefox themes.",
    "sync.syncedLoomList":
      "Synced across Loom: Mood & Accent · Workspaces · Atelier Layout & Notes · Quick Links · Performance Profile · Site Boosts · Dark Mode Sites",
    "sync.toastSynced": "Sync triggered",

    // Per-site Loom Dark Mode
    "dark.tooltip": "Loom Dark Mode (Per-Site)",
    "dark.enabledToast": "Loom Dark enabled for {host}",
    "dark.disabledToast": "Loom Dark disabled for {host}",
    "dark.globalTitle": "Auto Dark Mode on All Sites",
    "dark.globalDesc":
      "Apply Obsidian dark styling automatically to every website (can be toggled per site).",

    // Smart Text Selection Bar
    "sel.copy": "Copy",
    "sel.search": "Search",
    "sel.translate": "Translate",
    "sel.addNote": "Add to Notes",
    "sel.copiedToast": "Selection copied",
    "sel.noteAddedToast": "Added to Loom Atelier Notes",
    "sel.translating": "Translating…",
    "sel.translateError": "Could not translate offline — opening in Glance.",
    "sel.translateTitle": "Quick Translation",
    "sel.settingTitle": "Smart Text Selection Bar",
    "sel.settingDesc":
      "Show a compact Copy · Search · Translate · Add to Notes toolbar when selecting text on web pages.",

    // Loom Snap (Screenshot + Obsidian Annotation Editor)
    "snap.menuItem": "Loom Snap (Screenshot)",
    "snap.cmdVisible": "Loom Snap: Capture Visible Area",
    "snap.cmdRegion": "Loom Snap: Capture Selected Region",
    "snap.cmdFullPage": "Loom Snap: Capture Full Page",
    "snap.pickRegion": "Select Region",
    "snap.pickVisible": "Visible Screen",
    "snap.pickFull": "Full Page",
    "snap.pickCancel": "Cancel (Esc)",
    "snap.dragHint": "Drag to select an area · Esc to cancel",
    "snap.toolArrow": "Arrow",
    "snap.toolRect": "Box",
    "snap.toolHighlight": "Highlight",
    "snap.toolBlur": "Blur",
    "snap.undo": "Undo",
    "snap.clear": "Clear",
    "snap.copy": "Copy to Clipboard",
    "snap.save": "Save PNG",
    "snap.close": "Close",
    "snap.copiedToast": "Screenshot copied to clipboard",
    "snap.savedToast": "Screenshot saved",
    "snap.errorToast": "Could not capture this page",

    // Live Tab Hover Preview & Smart Tab Cleaner
    "tabPreview.settingTitle": "Live Tab Hover Preview Cards",
    "tabPreview.settingDesc":
      "Show a crisp page thumbnail, domain, audio, and sleep status card when hovering tabs.",
    "tabPreview.active": "Active Tab",
    "tabPreview.sleeping": "Sleeping (RAM Saved)",
    "tabPreview.playing": "Playing Audio",
    "tabPreview.muted": "Muted",
    "tabCleaner.closeDuplicates": "Close Duplicate Tabs",
    "tabCleaner.groupByDomain": "Group Tabs by Site",
    "tabCleaner.dupesClosed": "Closed {count} duplicate tabs",
    "tabCleaner.noDupes": "No duplicate tabs found",
    "tabCleaner.groupedToast": "Tabs organized by website",
    "shortcut.snap": "Loom Snap (Screenshot)",
    "shortcut.darkMode": "Site Dark Mode",
    "system.shortcutConflict": "Already assigned to another action",
    "system.shortcutReserved": "{combo} is reserved by the browser or Workspaces",
    "system.shortcutsResetAll": "Reset All Shortcuts",

    // Workspaces tab
    "spaces.behaviorGroup": "Workspace Behavior",
    "spaces.enableTitle": "Enable Loom Workspaces",
    "spaces.enableDesc":
      "Organize tabs into custom workspaces like Work, Dev, or Research (Alt+Shift+1..9).",
    "spaces.pinnedGlobalTitle": "Show Pinned Tabs Across All Workspaces",
    "spaces.pinnedGlobalDesc":
      "Keep pinned tabs accessible regardless of which workspace is active.",
    "spaces.showNameTitle": "Show Active Workspace Name in Sidebar",
    "spaces.showNameDesc":
      "Displays the current workspace title and color dot in the sidebar header.",
    "spaces.customGroup": "Your Workspaces",
    "spaces.addBtn": "+ New Workspace",
    "spaces.defaultsBtn": "Default Spaces",
    "spaces.newName": "Space {n}",
    "spaces.tabsCount": "{count} tabs",
    "spaces.homePrefix": "Start: {url}",
    "spaces.clickToEdit": "Click to edit",
    "spaces.activeBadge": "Active",
    "spaces.switchBtn": "Switch",
    "spaces.switchTitle": "Switch to {name}",
    "spaces.moveUp": "Move Up",
    "spaces.moveDown": "Move Down",
    "spaces.editBtn": "Edit",
    "spaces.closeBtn": "Close",
    "spaces.deleteBtn": "Delete",
    "spaces.deleteDisabled": "At least one workspace is required",
    "spaces.deleteTitle": "Delete workspace",
    "spaces.nameLabel": "Workspace Name",
    "spaces.namePlaceholder": "Workspace name",
    "spaces.homeLabel": "Default Start Page (Optional)",
    "spaces.homePlaceholder": "Optional start URL (e.g. github.com)",
    "spaces.iconLabel": "Icon",
    "spaces.colorLabel": "Accent Color",
    "spaces.containerLabel": "Session Container (Isolation)",
    "spaces.containerDefault": "Shared (Default)",
    "spaces.containerPersonal": "Personal",
    "spaces.containerWork": "Work",
    "spaces.containerBanking": "Banking",
    "spaces.containerShopping": "Shopping",
    "spaces.containerBadge": "Container: {name}",
    "spaces.switchNow": "Switch Here",
    "spaces.saveBtn": "Save",

    // Sidebar tab
    "sidebar.layoutGroup": "Position & Layout",
    "sidebar.toolsPosTitle": "Tools & Settings Position",
    "sidebar.toolsPosDesc":
      "Place Settings, Workspaces, and sidebar tool icons at the top or bottom.",
    "sidebar.posTopRec": "Top (Recommended)",
    "sidebar.posTop": "Top",
    "sidebar.posBottom": "Bottom",
    "sidebar.statusPosTitle": "Memory & Media Bar Position",
    "sidebar.statusPosDesc":
      "Position the active tab memory indicator and media dock at the top or bottom.",
    "sidebar.visibilityTitle": "Sidebar Behavior",
    "sidebar.visibilityDesc":
      "Expands smoothly on hover without shifting the page, or stays pinned wide.",
    "sidebar.vis.hover": "Expand on Hover",
    "sidebar.vis.always": "Always Expanded",
    "sidebar.vis.hide": "Hideable",
    "sidebar.widthTitle": "Sidebar Width",
    "sidebar.widthDesc": "Horizontal width when expanded.",
    "sidebar.sideTitle": "Sidebar Edge",
    "sidebar.sideDesc": "Dock the vertical tab strip on the left or right edge.",
    "sidebar.sideLeft": "Left",
    "sidebar.sideRight": "Right",
    "sidebar.iconsGroup": "Visible Icons & Panels",
    "sidebar.settingsBtnTitle": "Loom Studio Settings Icon",
    "sidebar.settingsBtnDesc":
      "One-click Settings icon in the sidebar header to open Loom Studio.",
    "sidebar.cmdBtnTitle": "Command Bar Icon",
    "sidebar.cmdBtnDesc":
      "Quick Command Palette (Ctrl+K) button when sidebar is expanded.",
    "sidebar.devBtnTitle": "Dev Kit Icon",
    "sidebar.devBtnDesc":
      "Quick Edap Digital Dev Kit button when sidebar is expanded.",
    "sidebar.dockFlipBtnTitle": "Dock Position Flip Button (↕)",
    "sidebar.dockFlipBtnDesc":
      "Optional header button to quickly move sidebar tools between top and bottom.",
    "sidebar.toolPasswordsTitle": "Passwords Panel Icon",
    "sidebar.toolPasswordsDesc":
      "Optional key icon to open saved passwords directly inside the sidebar.",
    "sidebar.toolHistoryTitle": "History Panel Icon",
    "sidebar.toolHistoryDesc":
      "Quick access to recently visited pages from the sidebar.",
    "sidebar.toolBookmarksTitle": "Bookmarks Panel Icon",
    "sidebar.toolBookmarksDesc": "Opens saved bookmarks inside the sidebar.",
    "sidebar.toolSyncedTitle": "Synced Tabs Icon",
    "sidebar.toolSyncedDesc":
      "Shows tabs from your other devices via Mozilla Account.",
    "sidebar.mediaTitle": "Background Media Controls",
    "sidebar.mediaDesc":
      "Compact mute and jump-to-tab bar whenever a tab plays audio.",
    "sidebar.ramPillTitle": "Sidebar Memory Indicator",
    "sidebar.ramPillDesc":
      "Displays active/sleeping tab count and lets you sleep tabs in one click.",
    "sidebar.nativeCustTitle": "Classic Sidebar Customize Icon",
    "sidebar.nativeCustDesc":
      "Optionally show the built-in sidebar customization gear in the tool strip.",

    // New Tab tab
    "newtab.previewLabel": "Live Home Screen Preview",
    "newtab.headerGroup": "Clock & Greeting",
    "newtab.clockTitle": "Loom Clock & Date",
    "newtab.clockDesc":
      "Shows a refined clock and date centered in your home screen.",
    "newtab.clockStyleTitle": "Clock Typography",
    "newtab.clockStyleDesc": "Choose the visual character of the home screen clock.",
    "newtab.clockStyle.minimal": "Minimal",
    "newtab.clockStyle.editorial": "Editorial",
    "newtab.clockStyle.mono": "Mono",
    "newtab.clockStyle.split": "Split Tiles",
    "newtab.clockSizeTitle": "Clock Scale",
    "newtab.clockSizeDesc": "Adjust the clock proportion on the home screen.",
    "newtab.clockSize.compact": "Compact",
    "newtab.clockSize.normal": "Balanced",
    "newtab.clockSize.large": "Statement",
    "newtab.clockFmtTitle": "Clock Format",
    "newtab.clockFmtDesc": "24-hour or 12-hour time display.",
    "newtab.clock24": "24-Hour",
    "newtab.clock12": "12-Hour",
    "newtab.secondsTitle": "Show Seconds",
    "newtab.secondsDesc": "Displays subtle ticking seconds beside the clock.",
    "newtab.greetingTitle": "Time-of-Day Greeting",
    "newtab.greetingDesc":
      "Automatically greets you with Good morning, Good afternoon, Good evening, or Good night.",
    "newtab.nameTitle": "Personal Name",
    "newtab.nameDesc": "Leave empty to show only the greeting and date.",
    "newtab.namePlaceholder": "e.g. Alex",
    "newtab.noteTitle": "Personal Focus Line",
    "newtab.noteDesc": "Optional quiet motto or daily focus shown beneath the greeting.",
    "newtab.notePlaceholder": "e.g. Ship calm, focused work.",
    "newtab.spaceBadgeTitle": "Active Workspace Badge",
    "newtab.spaceBadgeDesc":
      "Shows a subtle badge for your active workspace at the top of New Tab.",
    "newtab.brandFooterTitle": "Bottom Loom Logo & Wordmark",
    "newtab.brandFooterDesc":
      "Displays the Aperture Loom emblem and Loom title centered at the bottom of the home screen.",
    "newtab.layoutGroup": "Layout, Search & Atmosphere",
    "newtab.layoutTitle": "Home Alignment",
    "newtab.layoutDesc": "Classic centered focus or editorial left-aligned composition.",
    "newtab.layout.centered": "Centered",
    "newtab.layout.editorial": "Editorial Left",
    "newtab.searchTitle": "Search Bar",
    "newtab.searchDesc": "Seamless single-surface Loom search bar on the home screen.",
    "newtab.searchStyleTitle": "Search Bar Style",
    "newtab.searchStyleDesc": "Shape and framing of the home screen search input.",
    "newtab.searchStyle.rounded": "Frame",
    "newtab.searchStyle.pill": "Pill",
    "newtab.searchStyle.minimal": "Minimal Line",
    "newtab.backdropTitle": "Background Atmosphere",
    "newtab.backdropDesc": "Choose a studio darkroom surface or use your own wallpaper URL.",
    "newtab.backdrop.matte": "Matte",
    "newtab.backdrop.vignette": "Studio Vignette",
    "newtab.backdrop.grid": "Draft Grid",
    "newtab.backdrop.dots": "Dot Matrix",
    "newtab.backdrop.horizon": "Horizon",
    "newtab.backdrop.aurora": "Soft Glow",
    "newtab.backdrop.custom": "Custom Image",
    "newtab.wallpaperPick": "Add Images / Video…",
    "newtab.wallpaperClear": "Clear All",
    "newtab.wallpaperLocalSaved": "{count} local media saved.",
    "newtab.wallpaperLoadError": "Could not load file. Supported: PNG, JPG, WebP, GIF, MP4, WebM (max 25 MB).",
    "newtab.wallpaperSlideshowTitle": "Auto-Rotate Gallery",
    "newtab.wallpaperSlideshowDesc": "Automatically cycle through your added images and videos.",
    "newtab.wallpaperInterval.off": "Off",
    "newtab.wallpaperInterval.15": "15s",
    "newtab.wallpaperInterval.30": "30s",
    "newtab.wallpaperInterval.60": "1 min",
    "newtab.wallpaperInterval.300": "5 min",
    "newtab.wallpaperVideoBadge": "VIDEO",
    "newtab.wallpaperTitle": "Custom Wallpaper URL",
    "newtab.wallpaperDesc": "Direct image URL (https://…) with automatic readability veil.",
    "newtab.wallpaperPlaceholder": "https://images.unsplash.com/...",
    "newtab.widgetsGroup": "Loom Bespoke Widgets",
    "newtab.quickLinksTitle": "Quick Links Widget",
    "newtab.quickLinksDesc":
      "Sponsor-free quick links tailored entirely by you.",
    "newtab.scratchpadTitle": "Scratchpad Widget",
    "newtab.scratchpadDesc": "Locally auto-saved quick notes card on New Tab.",
    "newtab.timerTitle": "Focus Timer (Pomodoro) Widget",
    "newtab.timerDesc": "Minimal 25 / 15 / 5 minute focus timer.",
    "newtab.manageLinksGroup": "Manage Quick Links",
    "newtab.defaultsBtn": "Defaults",
    "newtab.emptyLinks": "No quick links added yet.",
    "newtab.removeBtn": "Remove",
    "newtab.linkTitlePh": "Title (e.g. Linear)",
    "newtab.linkUrlPh": "URL (e.g. linear.app)",
    "newtab.addBtn": "Add",

    // System tab
    "system.memGroup": "Memory & Privacy",
    "system.autoSleepTitle": "Automatic Tab Sleeping",
    "system.autoSleepDesc":
      "Unloads inactive unpinned background tabs without audio to save RAM.",
    "system.sleepTimeoutTitle": "Sleep After Inactivity",
    "system.sleepTimeoutDesc": "Put background tabs to sleep after this period.",
    "system.sleepMin": "{m} min",
    "system.dimTitle": "Dim Sleeping Tabs",
    "system.dimDesc": "Lowers icon opacity to 50% on sleeping tabs.",
    "system.shieldTitle": "Loom Privacy Shield",
    "system.shieldDesc":
      "Tracker, cryptominer, and fingerprinter protection level.",
    "system.shieldBalanced": "Balanced",
    "system.shieldStrict": "Strict",
    "system.cleanCopyTitle": "Clean Link Copy (Alt+Shift+C)",
    "system.cleanCopyDesc":
      "Strips utm, fbclid, gclid and tracking parameters when copying links.",
    "system.toolsGroup": "Flow & Developer Tools",
    "system.cmdBarTitle": "Command Bar (Ctrl+K)",
    "system.cmdBarDesc":
      "Search open tabs, workspaces, move tabs, and run quick commands.",
    "system.focusTitle": "Weaver Focus Mode (Alt+Z)",
    "system.focusDesc":
      "Hides top bar and sidebar; hover screen edges to reveal without reflow.",
    "system.glanceTitle": "Glance Link Preview (Alt+Click)",
    "system.glanceDesc":
      "Preview links in a floating modal without opening a new tab.",
    "system.devKitTitle": "Edap Digital Dev Kit (Alt+Shift+D)",
    "system.devKitDesc":
      "Responsive design mode, domain cache clear, and live per-site CSS Boosts.",
    "system.perfHudTitle": "Minimal Performance Pill",
    "system.perfHudDesc":
      "Displays a quiet FPS & frame-time counter in the top-right corner.",
    "system.shortcutsHint": "Click any shortcut pill to record a new key combination.",
    "system.shortcutPress": "Press keys…",
    "system.shortcutReset": "Reset",
    "system.backupGroup": "Backup, Restore & Welcome Tour",
    "system.backupTitle": "Export / Import Loom Settings",
    "system.backupDesc":
      "Save or restore your theme, workspaces, quick links, boosts, and shortcuts as a JSON file.",
    "system.exportBtn": "Export JSON",
    "system.importBtn": "Import JSON",
    "system.exportDone": "Backup downloaded",
    "system.importDone": "Settings restored ({count} items)",
    "system.importInvalid": "Invalid Loom backup file",
    "system.onboardingTitle": "Welcome Tour",
    "system.onboardingDesc":
      "Re-open the full-screen 4-step Loom setup & import wizard anytime.",
    "system.onboardingBtn": "Launch Tour",
    "onboarding.step": "Step {n} of 4",
    "onboarding.skip": "Skip setup",
    "onboarding.back": "Back",
    "onboarding.next": "Continue",
    "onboarding.finish": "Start Using Loom",
    "onboarding.s1Title": "Welcome to Loom",
    "onboarding.s1Desc":
      "Choose your language, surface mood, and studio accent. Changes apply live.",
    "onboarding.s1Lang": "Language",
    "onboarding.s1Mood": "Surface Mood",
    "onboarding.s1Accent": "Accent Color",
    "onboarding.s2Title": "Bring Your Data",
    "onboarding.s2Desc":
      "Import passwords, bookmarks, and history from another browser, or restore a Loom JSON backup.",
    "onboarding.importBrowserTitle": "Import from Another Browser",
    "onboarding.importBrowserDesc":
      "Transfer saved passwords, bookmarks, history, and autofill from Chrome, Firefox, Edge, or Brave.",
    "onboarding.importBrowserBtn": "Open Browser Importer",
    "onboarding.importBrowserOpened": "Browser import window opened — finish there to return here",
    "onboarding.importBrowserDone": "Browser import wizard closed",
    "onboarding.importBrowserError": "Could not open browser importer",
    "onboarding.importPasswordsTitle": "Import Passwords (CSV)",
    "onboarding.importPasswordsDesc":
      "Directly import Chrome, Firefox, Edge, Brave, or Bitwarden exported password CSV files without leaving setup.",
    "onboarding.importPasswordsBtn": "Choose CSV File",
    "onboarding.importPasswordsDone": "Imported: {added} added, {updated} updated",
    "onboarding.importPasswordsNone": "No new passwords found ({skipped} unchanged)",
    "onboarding.importPasswordsInvalid": "Invalid CSV format (requires url, username, password columns)",
    "onboarding.importBookmarksTitle": "Import Bookmarks (HTML)",
    "onboarding.importBookmarksDesc":
      "Import your saved bookmarks from any browser's exported bookmarks.html file.",
    "onboarding.importBookmarksBtn": "Choose HTML File",
    "onboarding.importBookmarksDone": "Bookmarks imported successfully",
    "onboarding.importBookmarksError": "Could not import bookmarks HTML file",
    "onboarding.importJsonTitle": "Restore Loom JSON Backup",
    "onboarding.importJsonDesc":
      "Load your saved Loom theme, workspaces, quick links, Site Boosts, and custom shortcuts.",
    "onboarding.importJsonBtn": "Choose JSON File",
    "onboarding.importing": "Importing…",
    "downloads.openFolder": "Open Folder",
    "downloads.clearList": "Clear Completed",
    "downloads.searchPlaceholder": "Search downloads by name or site…",
    "downloads.statTotal": "Total",
    "downloads.statActive": "Active",
    "downloads.statSize": "Total Size",
    "downloads.catAll": "All",
    "downloads.catImages": "Images",
    "downloads.catDocs": "Documents",
    "downloads.catArchives": "Archives",
    "downloads.catMedia": "Media",
    "downloads.catApps": "Apps",
    "downloads.catOther": "Other",
    "downloads.noMatch": "No downloads match this filter.",
    "onboarding.s3Title": "Home Screen & Motion",
    "onboarding.s3Desc":
      "Personalize your New Tab search bar, clock personality, and startup portal.",
    "onboarding.s3Search": "Search Bar Style",
    "onboarding.s3Clock": "Clock Typography",
    "onboarding.s4Title": "Built for Calm Speed",
    "onboarding.s4Desc":
      "Everything is configured and ready. You can refine any detail in Loom Studio.",
    "onboarding.s4SpacesTitle": "Workspaces & Containers",
    "onboarding.s4Spaces": "Separate work, dev, and personal tabs with optional per-space session isolation.",
    "onboarding.s4RamTitle": "Smart RAM Saver",
    "onboarding.s4Ram": "Inactive background tabs automatically sleep to keep memory usage low.",
    "onboarding.s4ShortcutsTitle": "Customizable Flow",
    "onboarding.s4Shortcuts": "Command Bar (Ctrl+K), Focus Mode (Alt+Z), Clean Copy (Alt+Shift+C), Loom Snap (Ctrl+Shift+S), and Glance (Alt+Click).",
    "onboarding.animLabel": "Aperture Portal Startup Animation",
    "shortcut.cmdBar": "Command Bar",
    "shortcut.focus": "Focus Mode",
    "shortcut.split": "Split View",
    "shortcut.glance": "Glance Preview",
    "shortcut.cleanCopy": "Clean Copy Link",
    "shortcut.devKit": "Dev Kit Panel",
    "shortcut.spaces": "Switch Workspace",
    "shortcut.urlbar": "Address Bar",
    "shortcut.altClick": "Alt + Click",

    // Chrome / Experience UI
    "chrome.moveDockTop": "Move tools & settings to top",
    "chrome.moveDockBottom": "Move tools & settings to bottom",
    "chrome.moveTopAria": "Move to top",
    "chrome.moveBottomAria": "Move to bottom",
    "chrome.movedTopToast": "Sidebar tools moved to top",
    "chrome.movedBottomToast": "Sidebar tools moved to bottom",
    "chrome.customizeSpaces": "Customize workspaces",
    "chrome.commandBarTitle": "Command Bar (Ctrl+K)",
    "chrome.commandBarAria": "Command Bar",
    "chrome.devKitTitle": "Edap Digital Dev Kit (Alt+Shift+D)",
    "chrome.settingsTitle": "Loom Studio Settings",
    "chrome.spaceTooltip": "Workspace: {name} · Click to switch",
    "chrome.spaceSwitchedToast": "Workspace · {name}",
    "chrome.tabMovedToast": "Tab moved to {name}",
    "chrome.ctxMoveToSpace": "Move to Workspace",
    "chrome.ctxCustomizeSpaces": "Customize Workspaces…",
    "chrome.ctxSleepTab": "Sleep Tab (Save RAM)",
    "chrome.ctxSleepTabs": "Sleep {count} Tabs (Save RAM)",
    "chrome.ctxCleanCopy": "Clean Copy Link",
    "chrome.ctxGlance": "Preview in Glance",
    "chrome.tabSleptSingle": "Tab put to sleep (RAM saved)",
    "chrome.splitClosed": "Split view closed",
    "chrome.splitOpened": "Split view enabled",
    "chrome.splitUnsupported": "This tab cannot be split",
    "chrome.cleanCopyStripped":
      "Clean link copied ({count} trackers removed)",
    "chrome.cleanCopyDone": "Link copied",
    "chrome.glanceCopyTitle": "Copy clean link",
    "chrome.glanceCopy": "Copy",
    "chrome.glanceOpenTabTitle": "Open in full tab",
    "chrome.glanceOpenTab": "Open in Tab",
    "chrome.glanceCloseTitle": "Close (Esc)",
    "chrome.glanceDialogAria": "Loom Glance Preview",
    "chrome.rdmFailed": "Could not start Responsive Design Mode",
    "chrome.webOnly": "Available on web pages only",
    "chrome.domainCleared": "Cleared cookies & cache for {host}",
    "chrome.perfHudText": "{fps} FPS · {ms} ms · {tabs} tabs",
    "chrome.localPage": "Local page",
    "chrome.dkClose": "Close",
    "chrome.dkResponsive": "Responsive",
    "chrome.dkHardReload": "Hard Reload",
    "chrome.dkReloading": "Reloading without cache",
    "chrome.dkClearSite": "Clear Site Data",
    "chrome.dkFps": "FPS Meter",
    "chrome.dkBoostPlaceholder":
      "/* Custom CSS for this site (Loom Boosts) */\nbody { max-width: 960px; margin: auto; }",
    "chrome.dkForceDark": "Force Dark",
    "chrome.dkClear": "Clear",
    "chrome.dkApply": "Apply",
    "chrome.dkBoostRemoved": "Boost removed for {host}",
    "chrome.dkBoostApplied": "CSS Boost applied to {host}",
    "chrome.dkBoostCleared": "Boost cleared for {host}",
    "chrome.dkBoostTitle": "Loom Boosts (Site CSS)",
    "chrome.ramActiveSleeping": "{active} active · {sleeping} sleeping",
    "chrome.ramActiveOnly": "{active} active tabs",
    "chrome.ramTitleSleeping":
      "Memory: {active} active, {sleeping} sleeping. Click to sleep background tabs.",
    "chrome.ramTitleActive":
      "Memory: {active} active tabs. Click to sleep background tabs.",
    "chrome.ramSleptLabel": "{count} tabs sleeping",
    "chrome.ramSleptToast": "{count} background tabs put to sleep",
    "chrome.ramNoneToast": "No background tabs to sleep",
    "chrome.mediaJump": "Jump to audio tab",
    "chrome.mediaToggle": "Mute / Unmute",
    "chrome.mediaPlaying": "Playing Media",
    "chrome.mediaUnmute": "Unmute",
    "chrome.mediaMute": "Mute",
    "chrome.focusOn": "Focus Mode on · Alt+Z to exit",
    "chrome.focusOff": "Focus Mode off",
    "chrome.fsPill": "Fullscreen · Press Esc to exit",

    // Command Bar
    "cmd.placeholder": "Search tabs, > run command, or type a URL…",
    "cmd.footerHint": "↑↓ Navigate · Enter Select · > Commands · Esc Close",
    "cmd.empty": "No matching tabs or commands.",
    "cmd.splitClose": "Close Split View",
    "cmd.splitOpen": "Split View Side-by-Side",
    "cmd.splitSub": "Pair active tab with its neighbor on one canvas",
    "cmd.cleanCopy": "Copy Clean Link",
    "cmd.cleanCopySub": "Copy current URL with tracking parameters removed",
    "cmd.devKit": "Open Edap Digital Dev Kit",
    "cmd.devKitSub": "Responsive view, domain cache clear & CSS Boosts",
    "cmd.sleep": "Sleep Background Tabs",
    "cmd.sleepSub": "Unload inactive unpinned tabs without audio to free RAM",
    "cmd.focusClose": "Exit Focus Mode",
    "cmd.focusOpen": "Enter Focus Mode",
    "cmd.focusSub": "Hide browser chrome for distraction-free reading",
    "cmd.studio": "Loom Studio Settings",
    "cmd.studioSub": "Appearance, workspaces, sidebar, language & widgets",
    "cmd.spaces": "Customize Workspaces",
    "cmd.spacesSub": "Add, rename, or style your workspaces",
    "cmd.sync": "Account & Sync",
    "cmd.syncSub": "Sync bookmarks, passwords, and tabs",
    "cmd.unpin": "Unpin Active Tab",
    "cmd.pin": "Pin Active Tab",
    "cmd.pinSub": "Pinned tabs never go to sleep",
    "cmd.badgeTab": "Tab",
    "cmd.spaceSwitch": "Workspace: {name}",
    "cmd.spaceSwitchSub": "Switch to tabs in {name}",
    "cmd.badgeSpace": "Space",
    "cmd.moveTab": "Move Active Tab → {name}",
    "cmd.moveTabSub": "Send current tab to this workspace",
    "cmd.badgeMove": "Move",
    "cmd.newTab": "New Tab",
    "cmd.newTabSub": "Open a new tab in the active workspace",
    "cmd.private": "New Private Window",
    "cmd.privateSub": "Start a private browsing session",
    "cmd.badgePrivate": "Private",
    "cmd.moodTitle": "Surface Mood: {name}",
    "cmd.badgeMood": "Mood",
    "cmd.moodToast": "Surface · {name}",
    "cmd.langSwitch": "Switch Language → {lang}",
    "cmd.langSwitchSub": "Change Loom and browser interface language",
    "cmd.badgeLang": "Lang",
    "cmd.tabFallback": "Tab",
    "cmd.badgeActive": "Active",
    "cmd.badgeAudio": "Audio",
    "cmd.badgeSleeping": "Sleeping",
    "cmd.badgePinned": "Pinned",
    "cmd.goUrl": "Go to: {q}",
    "cmd.searchWeb": "Search Web: \"{q}\"",
    "cmd.openNewTab": "Open in new tab",
    "cmd.searchDefault": "Search with default engine",

    // Unified Settings — Performance, Search & Downloads, Privacy & Vault, About
    "system.perfGroup": "Performance Profiles",
    "system.perfGroupDesc": "Choose a ready performance tier below, or customize individual visual and memory features.",
    "system.perfModeTitle": "Active Profile",
    "system.perfModeDesc": "Balances GPU effects, animation smoothness, process bounds, and background memory usage.",
    "system.perfMode.ultra": "Pure Performance",
    "system.perfMode.ultraBadge": "Max Speed",
    "system.perfMode.ultraDesc": "Turns off blur, shadows, and animations for zero-jank speed and lowest RAM/GPU use.",
    "system.perfMode.balanced": "Balanced Performance",
    "system.perfMode.balancedBadge": "Light",
    "system.perfMode.balancedDesc": "Keeps crisp micro-transitions and subtle shadows while trimming heavy blur overhead.",
    "system.perfMode.normal": "Normal",
    "system.perfMode.normalBadge": "Default",
    "system.perfMode.normalDesc": "Balanced Loom animations and refined visual identity without background reflow or repaint.",
    "system.perfMode.quality": "Maximum Visuals",
    "system.perfMode.qualityBadge": "Rich",
    "system.perfMode.qualityDesc": "Full frosted glass blur, deep studio shadows, and fluid animations using full GPU compositing.",
    "system.perfMode.custom": "Custom",
    "system.perfCustomGroup": "Customization",
    "system.perfCustomDesc": "Fine-tune each visual and performance feature independently. Changing any setting switches to Custom.",
    "system.perfBlurTitle": "Background Blur / Glass Effect",
    "system.perfBlurDesc": "Applies translucent backdrop-filter glass blur on floating menus, Command Bar, and Studio panels. Turn off to reduce GPU fill-rate load.",
    "system.perfShadowsTitle": "Window & Tab Shadows",
    "system.perfShadowsDesc": "Renders soft depth shadows under panels, sidebar, and cards. Turning off reduces repaint work on low-power GPUs.",
    "system.perfAnimTitle": "Interface & Panel Animations",
    "system.perfAnimDesc": "Smooth GPU transform and opacity transitions for tabs, sidebar, overlays, and fullscreen. Turn off for instant switches.",
    "system.perfPreviewAnimTitle": "Tab Preview & Equalizer Animations",
    "system.perfPreviewAnimDesc": "Animates the live tab hover preview card and audio equalizer motion when hovering or playing audio.",
    "system.reduceMotionTitle": "Reduce Motion (Optional)",
    "system.reduceMotionDesc": "Off by default. When enabled, all CSS transition and animation durations drop to near-instant (0.01ms).",
    "system.hwAccelTitle": "GPU Layer Acceleration",
    "system.hwAccelDesc": "Runs compositing and CSS transform/opacity animations on the GPU rather than CPU (restart recommended).",
    "system.smoothScrollTitle": "Smooth Scrolling",
    "system.smoothScrollDesc": "Interpolates mouse wheel and keyboard scroll motion across web pages.",
    "system.proxyTitle": "Network & Proxy Settings",
    "system.proxyDesc": "Configure HTTP/SOCKS proxies or manual network routing.",
    "system.proxyBtn": "Configure Proxy",

    "browsing.searchGroup": "Search Engine & Suggestions",
    "browsing.engineTitle": "Default Search Engine",
    "browsing.engineDesc": "Used for address bar searches and the New Tab search box.",
    "browsing.suggestSearchTitle": "Live Search Suggestions",
    "browsing.suggestSearchDesc": "Show search query completions as you type in the address bar.",
    "browsing.suggestHistoryTitle": "Suggest Browsing History",
    "browsing.suggestHistoryDesc": "Include recently visited pages in address bar suggestions.",
    "browsing.suggestBookmarksTitle": "Suggest Bookmarks",
    "browsing.suggestBookmarksDesc": "Match saved bookmarks when typing in the address bar.",

    "browsing.downloadsGroup": "Downloads",
    "browsing.dlFolderTitle": "Save Files To",
    "browsing.dlFolderDesc": "Default destination folder for downloaded files.",
    "browsing.dlChooseBtn": "Choose Folder…",
    "browsing.dlOpenBtn": "Open Folder",
    "browsing.dlAskTitle": "Always Ask Where to Save Files",
    "browsing.dlAskDesc": "Prompt for a destination folder before each download starts.",
    "browsing.dlHubBtn": "Open Download Hub",

    "browsing.startupGroup": "Startup & Default Browser",
    "browsing.startupModeTitle": "When Loom Starts",
    "browsing.startupModeDesc": "Open a clean New Tab workspace or restore your previous tabs.",
    "browsing.startupNewtab": "New Tab",
    "browsing.startupRestore": "Restore Session",
    "browsing.defaultBrowserTitle": "Default Web Browser",
    "browsing.defaultBrowserDesc": "Open web links from Windows and desktop apps directly in Loom.",
    "browsing.defaultBrowserIs": "Loom is your default browser",
    "browsing.defaultBrowserSetBtn": "Set as Default",

    "browsing.tabsBehaviorGroup": "Tab Opening & Closing",
    "browsing.bgTabTitle": "Open Links in Background",
    "browsing.bgTabDesc": "Middle-click or Ctrl+Click opens links without immediately leaving your current tab.",
    "browsing.warnCloseTitle": "Confirm Closing Multiple Tabs",
    "browsing.warnCloseDesc": "Ask before closing a window that has multiple open tabs.",

    "privacy.shieldGroup": "Tracking, Encryption & DNS",
    "privacy.httpsOnlyTitle": "HTTPS-Only Mode",
    "privacy.httpsOnlyDesc": "Automatically upgrades all connections to encrypted HTTPS and warns before insecure HTTP.",
    "privacy.gpcTitle": "Global Privacy Control (Do Not Sell/Share)",
    "privacy.gpcDesc": "Signals websites not to sell or share your personal browsing data.",
    "privacy.dohTitle": "DNS over HTTPS (DoH)",
    "privacy.dohDesc": "Encrypts DNS domain lookups to protect against network eavesdropping.",
    "privacy.dohDefault": "Default",
    "privacy.dohIncreased": "Increased",
    "privacy.dohMax": "Max Protection",
    "privacy.dohOff": "Off",

    "privacy.vaultGroup": "Loom Vault & Autofill",
    "privacy.rememberLoginsTitle": "Ask to Save Passwords",
    "privacy.rememberLoginsDesc": "Store encrypted credentials locally inside Loom Vault (about:logins).",
    "privacy.autofillAddrTitle": "Save and Fill Addresses",
    "privacy.autofillAddrDesc": "Automatically offer saved postal addresses in web forms.",
    "privacy.autofillCardTitle": "Save and Fill Payment Methods",
    "privacy.autofillCardDesc": "Store payment cards locally for faster checkout.",
    "privacy.openVaultBtn": "Open Loom Vault",

    "privacy.dataGroup": "Browsing Data & Site Permissions",
    "privacy.clearDataTitle": "Clear History, Cookies & Cache",
    "privacy.clearDataDesc": "Remove browsing history, site cookies, or cached files cleanly.",
    "privacy.clearDataBtn": "Clear Data…",
    "privacy.popupsTitle": "Block Pop-up Windows",
    "privacy.popupsDesc": "Prevent websites from opening unsolicited pop-up windows.",
    "privacy.notifBlockTitle": "Block Site Notification Prompts",
    "privacy.notifBlockDesc": "Automatically silence annoying 'Allow notifications' requests from websites.",

    "privacy.syncGroup": "Account Sync & Add-ons",
    "privacy.syncTitle": "Mozilla Account & Cloud Sync",
    "privacy.syncDesc": "Sign in to sync bookmarks, passwords, history, and open tabs across devices.",
    "privacy.syncOpenBtn": "Manage Sync",
    "privacy.addonsTitle": "Extensions & Themes",
    "privacy.addonsDesc": "Manage installed browser extensions and add-ons in about:addons.",
    "privacy.addonsBtn": "Open Extensions",

    "about.versionLabel": "Version",
    "about.engineGroup": "Architecture & Optimization",
    "about.memOptSummary": "Bounded multi-process isolation, idle background tab sleep, automatic memory trim, and zero telemetry overhead.",
    "about.advancedGroup": "System & Advanced Tools",
    "about.advancedDesc": "Direct access to network certificates, configuration editor, and low-level engine inspection.",
    "about.openCertsBtn": "Certificates",
    "about.openConfigBtn": "about:config",
    "about.legalGroup": "Security, Privacy & Legal",
    "about.legalDesc": "Read how Loom protects your data locally, which optional third-party services exist, and view KVKK, EULA & MPL 2.0 terms.",
    "about.privacyRulesBtn": "Security & Privacy Rules",
    "about.openWebPrivacyBtn": "loom.edapdigital.com.tr",
    "about.openLicensesBtn": "about:license",
    "legal.groupTitle": "Privacy, Security & Legal Notice (Edap Digital)",
    "legal.zeroServerTitle": "No Edap Digital Data Collection Servers",
    "legal.zeroServerDesc": "Loom stores your browsing history, bookmarks, cookies, passwords, workspaces, notes, and local wallpapers strictly on your device. Edap Digital does not operate telemetry, analytics, or user-data servers. Mozilla telemetry, Shield, Normandy, and the Crash Reporter are disabled by default.",
    "legal.telemetryBadge": "Mozilla Telemetry & Crash Reporter: Disabled",
    "legal.svcUpdatesTitle": "Loom Update Checks (GitHub Releases — USA)",
    "legal.svcUpdatesDesc": "Checks api.github.com/repos/Edap-Digital/Loom-Browser/releases/latest for newer Loom versions.",
    "legal.svcFaviconsTitle": "New Tab External Favicons (Google — USA)",
    "legal.svcFaviconsDesc": "Fetches Quick Link domain icons from Google's favicon service. Turn off to use local letter badges only.",
    "legal.svcSafeBrowsingTitle": "Safe Browsing Malware Protection (Google / Mozilla — USA)",
    "legal.svcSafeBrowsingDesc": "Protects against malicious sites and dangerous downloads using Gecko's Safe Browsing lists.",
    "legal.svcCaptiveTitle": "Captive Portal Detection (Mozilla — USA)",
    "legal.svcCaptiveDesc": "Detects hotel or public Wi-Fi sign-in pages via Mozilla's portal check.",
    "legal.tabKvkk": "KVKK Notice",
    "legal.tabPrivacy": "Privacy Policy",
    "legal.tabEula": "Terms & EULA",
    "legal.tabLicense": "License & Identity",
    "legal.docKvkk": "Maintainer & Contact: Edap Digital (Independent Developer Collective — Contact: destek@edapdigital.com.tr) · Web: https://loom.edapdigital.com.tr\n\nEdap Digital does not collect personal data through any central server; all local browser data stored on the device remains strictly under the user's direct control. For optional third-party services enabled via the switches above (GitHub, Google, Mozilla), each provider's own privacy terms apply.\n\n1. Local Storage: Loom Browser (Edap Digital) stores browsing history, bookmarks, cookies, encrypted logins, settings, workspaces, notes, and local wallpapers exclusively on your device.\n2. Optional Third-Party Services: Update checks (GitHub Releases), Safe Browsing (Google/Mozilla), external Quick Link favicons (Google), Captive Portal (Mozilla), on-demand Quick Translate (Google, credentials omitted), and opt-in Mozilla Sync/Add-ons can be controlled above or in Settings.\n3. Control & Contact: You can delete all locally stored browser data anytime via Settings, or reach us at destek@edapdigital.com.tr.",
    "legal.docPrivacy": "Loom Browser (Edap Digital) — Privacy Policy (Effective: Dec 16, 2026)\n\n• Local-First Control: Edap Digital does not collect personal data through any central server; all local browser data stored on the device remains strictly under the user's direct control. For optional third-party services enabled via the switches above (GitHub, Google, Mozilla), each provider's own privacy terms apply.\n• Disabled by Default: Mozilla telemetry (toolkit.telemetry.unified = false), data submission (datareporting.policy.dataSubmissionEnabled = false), Shield/Normandy studies, and the Crash Reporter (--disable-crashreporter) are disabled.\n• Contact: Edap Digital (Independent Developer Collective — Contact: destek@edapdigital.com.tr) · Web: https://loom.edapdigital.com.tr",
    "legal.docEula": "Loom Browser (Edap Digital) — End-User License Agreement (EULA) & Terms of Use\n\n1. Free Personal Use: Loom Browser (Edap Digital) is free for personal, non-commercial use on your own device.\n2. Source-Available Layer 1: Edap Digital's original UI, Studio, themes, scripts, docs, and visual identity (overlay/, scripts/, docs/) are source-available for personal inspection and personal builds. Redistribution of original or modified builds/sources to third parties, server hosting, resale, or commercial use without prior written permission (destek@edapdigital.com.tr) is prohibited.\n3. Project Name & Visual Identity Usage: 'Loom Browser (Edap Digital)', 'Loom Studio', 'Edap Digital', and the Loom logo may not be used without permission.\n4. Warranty Disclaimer: © 2026 Edap Digital (Independent Developer Collective). Loom Browser (Edap Digital) (Beta) is provided 'AS IS' without warranty of any kind.",
    "legal.docLicense": "Loom Browser (Edap Digital) — Source-Available + Mozilla Gecko (MPL 2.0) Dual-Layer License\n\n• Layer 1 (Edap Digital Proprietary License): © 2026 Edap Digital (Independent Developer Collective — Contact: destek@edapdigital.com.tr). overlay/, original Edap Digital assets in overlay-l10n/, scripts/, docs/, Loom Studio UI, themes, and visual identity elements are free solely for source inspection and personal, non-commercial builds/use on your own device. Redistribution, hosting, resale, or commercial use is prohibited. Written permission requests: destek@edapdigital.com.tr.\n• Layer 2 (Mozilla Public License 2.0): Mozilla Gecko core files under firefox/ and modifications in patches/loom.patch remain governed by MPL 2.0 (https://mozilla.org/MPL/2.0/). Full third-party license notices are available at about:license.",

    // Bespoke Loom App Menu & Toolbar Tooltips
    "toolbar.searchTabsTooltip": "Search Tabs & Command Bar",
    "toolbar.loomMenuTooltip": "Loom Menu",
    "toolbar.extensionsTooltip": "Loom Extensions",
    "extMenu.title": "Extensions",
    "extMenu.count": "{count} active",
    "extMenu.emptyTitle": "No extensions installed",
    "extMenu.emptyDesc": "Install add-ons to customize Loom with ad blockers, themes, and developer utilities.",
    "extMenu.manageBtn": "Manage Extensions",
    "extMenu.optionsBtn": "Options",
    "extMenu.enabled": "On",
    "extMenu.disabled": "Off",
    "ctx.glanceLink": "Preview in Glance",
    "ctx.cleanCopyLink": "Copy Clean Link",
    "ctx.loomSettings": "Loom Settings",
    "ctx.loomCommandBar": "Command Bar",
    "appMenu.ramCleaning": "Cleaning…",
    "appMenu.ramCleanBtn": "Clean RAM",
    "appMenu.newTab": "New Tab",
    "appMenu.newWindow": "New Window",
    "appMenu.privateWindow": "Private Window",
    "appMenu.splitView": "Split View",
    "appMenu.sectionLibrary": "Library & Vault",
    "appMenu.history": "History",
    "appMenu.bookmarks": "Bookmarks",
    "appMenu.downloads": "Downloads",
    "appMenu.passwords": "Loom Vault (Passwords)",
    "appMenu.addons": "Extensions & Themes",
    "appMenu.sectionPage": "Page & View",
    "appMenu.zoom": "Zoom",
    "appMenu.fullscreen": "Fullscreen",
    "appMenu.find": "Find in Page",
    "appMenu.print": "Print…",
    "appMenu.savePage": "Save Page As…",
    "appMenu.bookmarksBar": "Bookmarks Toolbar",
    "appMenu.sectionTools": "Loom Tools",
    "appMenu.commandBar": "Command Bar",
    "appMenu.focusMode": "Weaver Focus Mode",
    "appMenu.devKit": "Edap Digital Dev Kit",
    "appMenu.devTools": "Web Developer Tools",
    "appMenu.settings": "Loom Settings",
    "appMenu.privacySettings": "Privacy & Vault",
    "appMenu.about": "About Loom",
    "appMenu.quit": "Quit Loom",
  },

  tr: {
    // Language & Studio Header
    "lang.sectionTitle": "Dil",
    "lang.rowTitle": "Tarayıcı Dili",
    "lang.rowDesc":
      "Loom Studio, menüler, Yeni Sekme ve tüm yerleşik tarayıcı ayarlarına tek seferde uygulanır.",
    "lang.missingPack":
      "{lang} dil paketi henüz kurulmamış — ./scripts/install-locales.sh (veya scripts/stage_locales.py) çalıştırıp yeniden başlatın.",
    "lang.switchedToast": "Dil · {lang}",

    "studio.title": "Loom Studio",
    "studio.subtitle":
      "Görünüm, özel çalışma alanları, üst araç çubuğu, yeni sekme widget'ları ve bellek yönetimi.",
    "studio.resetAll": "Varsayılana Sıfırla",
    "studio.resetDone": "Sıfırlandı",
    "studio.tab.appearance": "Görünüm",
    "studio.tab.packs": "Texture Mağazası",
    "packs.title": "Loom Texture Mağazası",
    "packs.subtitle": "Tek tıkla modüler tema, atmosfer ve canlı efekt paketleri (.loompack) kur. Kaldırdığında tüm katmanlar iz bırakmadan temizlenir.",
    "packs.installLocal": "Yerel .loompack Yükle…",
    "packs.officialBadge": "Resmi",
    "packs.activeBadge": "Aktif",
    "packs.installedBadge": "Kurulu",
    "packs.disabledBadge": "Devre Dışı",
    "packs.installBtn": "Kur",
    "packs.enableBtn": "Aktif Et",
    "packs.disableBtn": "Devre Dışı Bırak",
    "packs.uninstallBtn": "Kaldır",
    "packs.openTabBtn": "Paket Ayarları",
    "packs.permissionsLabel": "İzinler",
    "packs.previewsLabel": "Önizlemeler",
    "packs.empty": "Henüz kullanılabilir texture paketi yok.",
    "packs.versionLabel": "v{v}",
    "packs.byAuthor": "{name}",
    "packs.installSuccess": "Kuruldu: {name}",
    "packs.uninstallSuccess": "Kaldırıldı: {name}",
    "packs.installError": "Paket yüklenemedi: {err}",
    "studio.tab.spaces": "Çalışma Alanları",
    "studio.tab.sidebar": "Kenar Çubuğu",
    "studio.tab.newtab": "Yeni Sekme",
    "studio.tab.browsing": "Arama & İndirilenler",
    "studio.tab.privacy": "Gizlilik & Kasa",
    "studio.tab.system": "Bellek & Araçlar",
    "studio.tab.about": "Loom Hakkında",
    "studio.nav.addons": "Uzantılar ve Temalar",
    "studio.nav.legacyLink": "Gelişmiş Sistem Panelleri",
    "preview.label": "Canlı Kabuk Önizlemesi",
    "shield.custom": "Özel",
    "validation.invalidUrl": "Geçerli bir http:// veya https:// adresi girin.",
    "validation.invalidWallpaper": "Geçerli bir https:// görsel adresi girin.",
    "validation.invalidHomeUrl": "Geçerli bir http(s):// veya about:newtab adresi girin.",
    "validation.invalidCss": "CSS süslü parantezleri dengesiz veya desteklenmeyen direktif içeriyor.",
    "preview.floatingOn": "Yüzen Tuval",
    "preview.floatingOff": "Tam Kenar",
    "preview.ambientOn": "Ortam Tonu Açık",
    "preview.ambientOff": "Ortam Tonu Kapalı",
    "preview.collapse": "Önizlemeyi küçült",
    "preview.expand": "Önizlemeyi genişlet",

    // Metrics strip
    "metrics.ramUsage": "Canlı RAM",
    "metrics.processes": "{count} süreç",
    "metrics.active": "Aktif",
    "metrics.sleeping": "Uykuda",
    "metrics.saved": "Bellek Kazancı",
    "metrics.ready": "Hazır",
    "metrics.sleepBtn": "Arka Planı Uyut",
    "metrics.trimBtn": "Belleği Temizle",
    "metrics.trimmed": "Bellek temizlendi",
    "metrics.sleptCount": "{count} sekme uyutuldu",
    "metrics.noneToSleep": "Uyutulacak sekme yok",

    // Moods & Accents
    "mood.obsidian.name": "Obsidian",
    "mood.obsidian.desc": "Derin mat grafit",
    "mood.slate.name": "Arduvaz",
    "mood.slate.desc": "Soğuk arduvaz taşı",
    "mood.noir.name": "Sıcak Kömür",
    "mood.noir.desc": "Sıcak mat siyah",
    "mood.pine.name": "Çam",
    "mood.pine.desc": "Koyu orman çamı",
    "mood.graphite.name": "Grafit",
    "mood.graphite.desc": "Saf monokrom",
    "mood.midnight.name": "Gece Laciverti",
    "mood.midnight.desc": "Göz yormayan koyu lacivert",
    "mood.aurora.name": "Pastel Şafak",
    "mood.aurora.desc": "Yumuşak pastel koyu ton",
    "mood.alabaster.name": "Açık Kâğıt",
    "mood.alabaster.desc": "Parlama yapmayan sıcak açık",
    "mood.sage.name": "Adaçayı Pastel",
    "mood.sage.desc": "Ferah pastel açık ton",
    "mood.contrast-dark.name": "Yüksek Kontrast Koyu",
    "mood.contrast-dark.desc": "Saf siyah, maksimum netlik",
    "mood.contrast-light.name": "Yüksek Kontrast Açık",
    "mood.contrast-light.desc": "Saf beyaz, yüksek okunabilirlik",
    "accent.mono": "Monokrom",
    "accent.slate": "Arduvaz",
    "accent.pine": "Çam",
    "accent.sand": "Kum",
    "accent.indigo": "İndigo",
    "accent.amber": "Kehribar",
    "accent.rose": "Pastel Gül",
    "accent.mint": "Canlı Nane",
    "accent.cobalt": "Canlı Kobalt",
    "accent.coral": "Yumuşak Mercan",

    // Appearance tab
    "appearance.surfaceGroup": "Yüzey ve Vurgu Tonu",
    "appearance.accentTitle": "Vurgu Rengi",
    "appearance.accentDesc":
      "Aktif sekme çizgisi, düğmeler ve yeni sekme vurgusu.",
    "appearance.ambientTitle": "Site Rengine Duyarlı Tonlama",
    "appearance.ambientDesc":
      "Aktif sitenin baskın rengini kabuk yüzeyine hafif yansıma olarak ekler.",
    "appearance.ambientIntensityTitle": "Tonlama Yoğunluğu",
    "appearance.ambientIntensityDesc":
      "Yansımanın yüzey üzerindeki belirginliği.",
    "appearance.ambient.subtle": "Hafif",
    "appearance.ambient.balanced": "Dengeli",
    "appearance.ambient.vivid": "Belirgin",
    "appearance.canvasGroup": "Tuval ve Yoğunluk",
    "appearance.floatingTitle": "Yüzen Web Tuvali",
    "appearance.floatingDesc":
      "Sayfa alanını ince kenar boşluğu ve yumuşak köşelerle ayırır.",
    "appearance.gapTitle": "Kenar Boşluğu",
    "appearance.gapDesc": "Tuval ve kenar çubuğu arasındaki mesafe.",
    "appearance.radiusTitle": "Köşe Yuvarlaklığı",
    "appearance.radiusDesc": "Web tuvali ve kenar çubuğu köşe yarıçapı.",
    "appearance.densityTitle": "Arayüz Yoğunluğu",
    "appearance.densityDesc": "Dikey sekme satır yüksekliği ve ferahlık seviyesi.",
    "appearance.density.compact": "Kompakt",
    "appearance.density.normal": "Dengeli",
    "appearance.density.spacious": "Ferah",
    "appearance.startupAnimTitle": "Açılış Animasyonu",
    "appearance.startupAnimDesc":
      "Loom ilk açıldığında Aperture Portal logo geçişini oynatır.",
    "appearance.startupAnimPreview": "Önizle",
    "appearance.fsTransitionTitle": "Tam Ekran Geçiş Animasyonu",
    "appearance.fsTransitionDesc":
      "Tam ekrana girerken ve çıkarken yumuşak karanlık sinema geçişi oynatır.",
    "appearance.winControlsTitle": "Pencere Düğmeleri Konumu",
    "appearance.winControlsDesc":
      "Küçült, büyüt ve kapat düğmelerini sağ üstte veya sol üstte konumlandır.",
    "appearance.winControls.right": "Sağ",
    "appearance.winControls.left": "Sol",
    "appearance.webThemeTitle": "Web Siteleri Görünümü",
    "appearance.webThemeDesc":
      "Web sitelerinin otomatik, koyu veya açık renk şemasında açılmasını seçer.",
    "appearance.webTheme.auto": "Otomatik",
    "appearance.webTheme.dark": "Koyu",
    "appearance.webTheme.light": "Açık",
    "bridge.openStudio": "Loom Studio'da Aç",
    "bridge.homeTitle": "Yeni Sekme ve Widget'lar Loom Studio'dan Yönetilir",
    "bridge.homeDesc":
      "Saat, karşılama, hızlı bağlantılar, not defteri, odak sayacı ve duvar kağıdı ayarları Loom Studio'da yer alır.",
    "bridge.tabsTitle": "Kenar Çubuğu ve Çalışma Alanları Loom Studio'dan Yönetilir",
    "bridge.tabsDesc":
      "Dikey kenar çubuğu davranışı, genişliği, araç çubuğu ve Loom Çalışma Alanları Loom Studio'dan özelleştirilir.",
    "bridge.langTitle": "Loom Arayüz Dili",
    "bridge.langDesc":
      "Tarayıcı arayüz dilini üstteki TR / EN düğmesinden veya Loom Studio'dan anında değiştirebilirsin.",
    "about.subtitle":
      "Edap Digital tarafından geliştirilen sade, hızlı ve Gecko tabanlı masaüstü web tarayıcısı.",
    "about.engineLabel": "Gecko Motoru",
    "about.platformLabel": "Platform",
    "about.openStudio": "Loom Studio'yu Aç",
    "about.repoBtn": "GitHub Deposu",
    "update.groupTitle": "Loom Güncellemeleri",
    "update.autoTitle": "Otomatik Güncelleme",
    "update.autoDesc":
      "Açıkken yeni Loom sürümleri arka planda indirilip yeniden başlatmada kurulur. Kapalıyken Uzantılar yanında Güncelle düğmesi çıkar.",
    "update.checkBtn": "Güncellemeleri Denetle",
    "update.installLatestPlatform": "Güncel {platform} Paketini Kur",
    "update.checking": "Güncellemeler denetleniyor…",
    "update.upToDate": "Loom güncel (v{ver})",
    "update.available": "Yeni sürüm hazır: v{ver}",
    "update.downloading": "Güncelleme indiriliyor ({pct}%)…",
    "update.verifying": "SHA-256 doğrulaması yapılıyor…",
    "update.ready": "v{ver} hazır — uygulamak için yeniden başlat",
    "update.error": "Güncelleme denetlenemedi",
    "update.pillBtn": "Güncelle",
    "update.pillReady": "Yeniden Başlat",
    "update.panelTitle": "Yeni Loom Sürümü Hazır",
    "update.panelReadyTitle": "Güncelleme Kuruluma Hazır",
    "update.versionFlow": "v{cur} → v{next}",
    "update.installNow": "İndir ve Güncelle",
    "update.restartNow": "Yeniden Başlat ve Güncelle",
    "update.releaseNotes": "Sürüm Notları",
    "update.noNotes": "Performans, bellek ve Loom Studio iyileştirmeleri.",
    "update.devNote": "Geliştirme derlemesi algılandı — GitHub Sürümler sayfası açıldı.",

    // Loom Sync tab & Theme/Pref Protection
    "studio.tab.sync": "Eşitleme",
    "sync.heroTitle": "Loom Eşitleme",
    "sync.heroDesc":
      "Yer imlerini, parolalarını, açık sekmelerini ve Loom ayarlarını cihazların arasında eşitle — harici Firefox temalarının Obsidian tasarımını bozmasına izin vermeden.",
    "sync.statusSignedIn": "Bağlı ve Eşitleniyor",
    "sync.statusPaused": "Oturum Açık (Eşitleme Duraklatıldı)",
    "sync.statusNotVerified": "E-posta Doğrulaması Gerekli",
    "sync.statusLoginFailed": "Yeniden Oturum Açın",
    "sync.statusSignedOut": "Bağlı Değil",
    "sync.statusDisabled": "Hesap Eşitleme Devre Dışı",
    "sync.statusError": "Eşitleme Hatası",
    "sync.defaultAccountName": "Mozilla Hesabı",
    "sync.unnamedDevice": "Bu Cihaz",
    "sync.signedOutTitle": "Cihazlar Arası Eşitleme İçin Oturum Aç",
    "sync.signedOutDesc":
      "Mozilla hesabınla yer imlerini, parolalarını, sekmelerini ve Loom tercihlerini güvenle eşitle. Loom, temanı ve Yeni Sekme ekranını istenmeyen değişikliklerden otomatik korur.",
    "sync.disabledDesc":
      "Mozilla Hesabı eşitlemesi tarayıcı yapılandırma ayarı (identity.fxaccounts.enabled) ile devre dışı bırakılmış.",
    "sync.errorVerifyDesc":
      "Gelen kutundaki doğrulama bağlantısını onaylayın, ardından Şimdi Eşitle düğmesine tıklayın.",
    "sync.errorLoginDesc":
      "Mozilla Hesabı oturumunun süresi dolmuş veya değişmiş. Yer imi ve ayar eşitlemesini sürdürmek için yeniden bağlan.",
    "sync.errorServiceDesc":
      "Son eşitlemede bağlantı veya sunucu hatası oluştu ({code}). İnternet bağlantını kontrol edip Şimdi Eşitle'yi deneyin.",
    "sync.deviceSaveError": "Cihaz adı güncellenemedi.",
    "sync.activeEnginesCount": "{active} / {total} etkin",
    "sync.bridgeTitle": "Birleşik Loom Eşitleme Ayarları",
    "sync.bridgeDesc":
      "Hesap oturumu, eşitlenen veri türleri, bağlı cihazlar ve Loom Tema Korumalarını tek yerden Loom Studio içinde yönetin.",
    "sync.bridgeBtn": "Birleşik Eşitlemeyi Aç",
    "sync.importBrowserTitle": "Başka Tarayıcıdan Veri İçe Aktar",
    "sync.importBrowserDesc":
      "Chrome, Edge, Brave veya Firefox'tan parolaları, yer imlerini ve geçmişi Loom'a aktarın.",
    "sync.importBrowserBtn": "Aktarma Aracını Aç",
    "sync.signInBtn": "Oturum Aç / Hesap Oluştur",
    "sync.reconnectBtn": "Yeniden Bağlan",
    "sync.enableSyncBtn": "Eşitlemeyi Başlat",
    "sync.syncNowBtn": "Şimdi Eşitle",
    "sync.syncingBtn": "Eşitleniyor…",
    "sync.pairBtn": "Başka Cihaz Eşle (QR)",
    "sync.manageBtn": "Hesabı Yönet",
    "sync.disconnectBtn": "Bağlantıyı Kes",
    "sync.disconnectKeepBtn": "Kes ve Yerel Verileri Koru",
    "sync.disconnectWipeBtn": "Kes ve Eşitlenmiş Verileri Sil",
    "sync.cancelBtn": "Vazgeç",
    "sync.disconnectConfirm":
      "Bağlantıyı kestikten sonra bu cihazdaki yer imleri, geçmiş ve parolaların kalmasını ister misin?",
    "sync.lastSyncLabel": "Son eşitleme: {time}",
    "sync.neverSynced": "Henüz eşitlenmedi",
    "sync.deviceGroup": "Bu Cihaz ve Bağlı Cihazlar",
    "sync.deviceNameLabel": "Cihaz Adı",
    "sync.deviceSaveBtn": "Adı Kaydet",
    "sync.deviceSaved": "Cihaz adı güncellendi",
    "sync.connectedDevices": "Bağlı Cihazlar",
    "sync.noOtherDevices": "Şu anda yalnızca bu cihaz bağlı.",
    "sync.currentBadge": "Bu cihaz",
    "sync.enginesGroup": "Neler Eşitlensin?",
    "sync.enginesDesc":
      "Bu Loom kurulumunda tam olarak hangi verilerin eşitleneceğini seç.",
    "sync.engine.bookmarks": "Yer İmleri",
    "sync.engine.bookmarksDesc": "Klasörler, kayıtlı bağlantılar ve yer imi çubuğu.",
    "sync.engine.tabs": "Açık Sekmeler",
    "sync.engine.tabsDesc": "Diğer cihazlarında açık olan sekmelere eriş.",
    "sync.engine.history": "Geçmiş",
    "sync.engine.historyDesc": "Ziyaret edilen siteler ve adres çubuğu önerileri.",
    "sync.engine.passwords": "Parolalar",
    "sync.engine.passwordsDesc": "Uçtan uca şifrelenmiş kayıtlı girişler.",
    "sync.engine.addons": "Eklentiler (Temalar Hariç)",
    "sync.engine.addonsDesc":
      "Yalnızca uzantıları eşitler — harici Firefox temaları Loom tarafından engellenir.",
    "sync.engine.prefs": "Tercihler ve Loom Ayarları",
    "sync.engine.prefsDesc":
      "Gizlilik tercihlerini ve güvenli Loom ayarlarını (tema, alanlar, Atelier Yeni Sekme) eşitler.",
    "sync.engine.addresses": "Adresler",
    "sync.engine.addressesDesc": "Kayıtlı form ve teslimat adresleri.",
    "sync.engine.creditcards": "Ödeme Yöntemleri",
    "sync.engine.creditcardsDesc": "Şifrelenmiş ödeme kartları.",
    "sync.guardGroup": "Loom Eşitleme Korumaları ve Tema Güvenliği",
    "sync.guardDesc":
      "Diğer cihazlardaki Firefox ayarlarının seçtiğin Loom temasını veya Yeni Sekme ekranını bozmasını nasıl engelleyeceğini yönet.",
    "sync.protectThemeTitle": "Loom Temasını Koru",
    "sync.protectThemeDesc":
      "Diğer cihazlardan gelen Firefox temalarının (mor Alpenglow vb.) kenar çubuğu, renkler ve çizgileri bozmasını engeller.",
    "sync.resetThemeBtn": "Harici Temayı Şimdi Sıfırla",
    "sync.resetThemeDesc":
      "Etkin üçüncü taraf Firefox eklenti temasını devre dışı bırakır ve Loom'un temiz tema renklerini geri yükler.",
    "sync.themeResetToast": "Loom teması geri yüklendi",
    "sync.protectNewTabTitle": "Loom Atelier Yeni Sekmeyi Koru",
    "sync.protectNewTabDesc":
      "Firefox sponsorlu kısayolları, Pocket akışı ve eski ana sayfa ayarlarının Loom Yeni Sekme'yi ezmesini engeller.",
    "sync.syncLoomPrefsTitle": "Loom Ayarlarını Loom Cihazları Arasında Eşitle",
    "sync.syncLoomPrefsDesc":
      "Tema, vurgu rengi, Çalışma Alanları, Hızlı Bağlantılar, Atelier Notları, Gece Modu siteleri ve Performans tercihlerini eşitler.",
    "sync.perDeviceTitle": "Eşitleme Seçimlerini Sadece Bu Cihaza Özel Tut",
    "sync.perDeviceDesc":
      "Burada bir kategoriyi kapatmak yalnızca bu Loom kurulumunu etkiler; telefonundaki veya diğer bilgisayarlarındaki eşitlemeyi kapatmaz.",
    "sync.allowThemesTitle": "Harici Eklenti Temalarına İzin Ver (Gelişmiş)",
    "sync.allowThemesDesc":
      "Varsayılan kapalıdır. Yalnızca bilinçli olarak üçüncü parti Firefox teması kullanmak istiyorsan aç.",
    "sync.syncedLoomList":
      "Loom'lar arası eşitlenenler: Tema ve Vurgu · Çalışma Alanları · Atelier Düzeni ve Notlar · Hızlı Bağlantılar · Performans Profili · Site Boost'ları · Gece Modu Siteleri",
    "sync.toastSynced": "Eşitleme başlatıldı",

    // Per-site Loom Dark Mode
    "dark.tooltip": "Loom Gece Modu (Site Bazlı)",
    "dark.enabledToast": "{host} için Loom Gece Modu açıldı",
    "dark.disabledToast": "{host} için Loom Gece Modu kapatıldı",
    "dark.globalTitle": "Tüm Sitelerde Otomatik Gece Modu",
    "dark.globalDesc":
      "Her web sitesine otomatik Obsidian karanlık görünüm uygular (site bazlı kapatılabilir).",

    // Smart Text Selection Bar
    "sel.copy": "Kopyala",
    "sel.search": "Ara",
    "sel.translate": "Çevir",
    "sel.addNote": "Notlara Ekle",
    "sel.copiedToast": "Seçilen metin kopyalandı",
    "sel.noteAddedToast": "Loom Atelier Not Defteri'ne eklendi",
    "sel.translating": "Çevriliyor…",
    "sel.translateError": "Çevrimdışı çevrilemedi — Glance ile açılıyor.",
    "sel.translateTitle": "Hızlı Çeviri",
    "sel.settingTitle": "Akıllı Metin Seçim Çubuğu",
    "sel.settingDesc":
      "Web sayfalarında metin seçtiğinde Kopyala · Ara · Çevir · Notlara Ekle mini çubuğunu gösterir.",

    // Loom Snap (Screenshot + Obsidian Annotation Editor)
    "snap.menuItem": "Loom Snap (Ekran Görüntüsü)",
    "snap.cmdVisible": "Loom Snap: Görünür Ekranı Yakala",
    "snap.cmdRegion": "Loom Snap: Seçili Bölgeyi Yakala",
    "snap.cmdFullPage": "Loom Snap: Tüm Sayfayı Yakala",
    "snap.pickRegion": "Seçili Bölge",
    "snap.pickVisible": "Görünür Ekran",
    "snap.pickFull": "Tüm Sayfa",
    "snap.pickCancel": "İptal (Esc)",
    "snap.dragHint": "Alan seçmek için sürükle · İptal için Esc",
    "snap.toolArrow": "Ok",
    "snap.toolRect": "Kutu",
    "snap.toolHighlight": "Fosforlu",
    "snap.toolBlur": "Bulanıklaştır",
    "snap.undo": "Geri Al",
    "snap.clear": "Temizle",
    "snap.copy": "Panoya Kopyala",
    "snap.save": "PNG Kaydet",
    "snap.close": "Kapat",
    "snap.copiedToast": "Ekran görüntüsü panoya kopyalandı",
    "snap.savedToast": "Ekran görüntüsü kaydedildi",
    "snap.errorToast": "Bu sayfa yakalanamadı",

    // Live Tab Hover Preview & Smart Tab Cleaner
    "tabPreview.settingTitle": "Canlı Sekme Önizleme Kartları",
    "tabPreview.settingDesc":
      "Sekmelerin üzerine gelince sayfa önizlemesi, alan adı, ses ve uyku durumunu gösterir.",
    "tabPreview.active": "Aktif Sekme",
    "tabPreview.sleeping": "Uyuyor (RAM Tasarrufu)",
    "tabPreview.playing": "Ses Çalıyor",
    "tabPreview.muted": "Sessiz",
    "tabCleaner.closeDuplicates": "Kopya Sekmeleri Kapat",
    "tabCleaner.groupByDomain": "Aynı Site Sekmelerini Topla",
    "tabCleaner.dupesClosed": "{count} kopya sekme kapatıldı",
    "tabCleaner.noDupes": "Kopya sekme bulunamadı",
    "tabCleaner.groupedToast": "Sekmeler alan adına göre düzenlendi",
    "shortcut.snap": "Loom Snap (Ekran Görüntüsü)",
    "shortcut.darkMode": "Site Gece Modu",
    "system.shortcutConflict": "Bu kısayol zaten başka bir eylemde kullanılıyor",
    "system.shortcutReserved": "{combo} tarayıcı veya Çalışma Alanları için ayrılmıştır",
    "system.shortcutsResetAll": "Tüm Kısayolları Sıfırla",

    // Workspaces tab
    "spaces.behaviorGroup": "Çalışma Alanı Davranışı",
    "spaces.enableTitle": "Loom Çalışma Alanlarını Etkinleştir",
    "spaces.enableDesc":
      "Sekmeleri iş, geliştirme, kişisel gibi kendi belirlediğin alanlara ayır (Alt+Shift+1..9).",
    "spaces.pinnedGlobalTitle": "Sabitlenmiş Sekmeler Tüm Alanlarda Görünsün",
    "spaces.pinnedGlobalDesc":
      "Sabitlediğin (pinned) sekmeler çalışma alanı değiştirsen bile hep erişilebilir kalır.",
    "spaces.showNameTitle": "Aktif Alan Adını Kenar Çubuğunda Göster",
    "spaces.showNameDesc":
      "Kenar çubuğunun üst başlığında aktif çalışma alanının adını ve renk noktasını gösterir.",
    "spaces.customGroup": "Özel Çalışma Alanların",
    "spaces.addBtn": "+ Yeni Çalışma Alanı",
    "spaces.defaultsBtn": "Varsayılan Alanlar",
    "spaces.newName": "Alan {n}",
    "spaces.tabsCount": "{count} sekme",
    "spaces.homePrefix": "Başlangıç: {url}",
    "spaces.clickToEdit": "Düzenlemek için tıkla",
    "spaces.activeBadge": "Aktif",
    "spaces.switchBtn": "Geç",
    "spaces.switchTitle": "{name} alanına geç",
    "spaces.moveUp": "Yukarı Taşı",
    "spaces.moveDown": "Aşağı Taşı",
    "spaces.editBtn": "Düzenle",
    "spaces.closeBtn": "Kapat",
    "spaces.deleteBtn": "Sil",
    "spaces.deleteDisabled": "En az bir çalışma alanı kalmalıdır",
    "spaces.deleteTitle": "Çalışma alanını sil",
    "spaces.nameLabel": "Alan Adı",
    "spaces.namePlaceholder": "Çalışma alanı adı",
    "spaces.homeLabel": "Varsayılan Açılış Sayfası (Opsiyonel)",
    "spaces.homePlaceholder": "Opsiyonel açılış adresi (ör. github.com)",
    "spaces.iconLabel": "İkon",
    "spaces.colorLabel": "Vurgu Rengi",
    "spaces.containerLabel": "Oturum Konteyneri (İzolasyon)",
    "spaces.containerDefault": "Paylaşımlı (Varsayılan)",
    "spaces.containerPersonal": "Kişisel",
    "spaces.containerWork": "İş",
    "spaces.containerBanking": "Bankacılık",
    "spaces.containerShopping": "Alışveriş",
    "spaces.containerBadge": "Konteyner: {name}",
    "spaces.switchNow": "Bu Alana Geç",
    "spaces.saveBtn": "Kaydet",

    // Sidebar tab
    "sidebar.layoutGroup": "Konum ve Yerleşim",
    "sidebar.toolsPosTitle": "Araç ve Ayar İkonları Konumu",
    "sidebar.toolsPosDesc":
      "Ayarlar, çalışma alanları ve kenar çubuğu araç ikonlarını üstte veya altta göster.",
    "sidebar.posTopRec": "Üst (Önerilen)",
    "sidebar.posTop": "Üst",
    "sidebar.posBottom": "Alt",
    "sidebar.statusPosTitle": "Bellek ve Medya Çubuğu Konumu",
    "sidebar.statusPosDesc":
      "Aktif sekme bellek göstergesi ve medya kontrolcüsünü üstte veya altta konumlandır.",
    "sidebar.visibilityTitle": "Kenar Çubuğu Davranışı",
    "sidebar.visibilityDesc":
      "Daraltılmış modda fare yaklaşınca sayfa kaymadan açılır veya sabit geniş kalır.",
    "sidebar.vis.hover": "Üzerine Gelince",
    "sidebar.vis.always": "Her Zaman Açık",
    "sidebar.vis.hide": "Gizlenebilir",
    "sidebar.widthTitle": "Kenar Çubuğu Genişliği",
    "sidebar.widthDesc": "Açık durumdaki yatay genişlik.",
    "sidebar.sideTitle": "Kenar Konumu",
    "sidebar.sideDesc": "Dikey sekme çubuğunu sol veya sağ kenara yerleştir.",
    "sidebar.sideLeft": "Sol",
    "sidebar.sideRight": "Sağ",
    "sidebar.iconsGroup": "Görünür İkonlar ve Paneller",
    "sidebar.settingsBtnTitle": "Loom Studio Ayarlar İkonu",
    "sidebar.settingsBtnDesc":
      "Kenar çubuğu üst çubuğunda tek tıkla Loom Studio'yu açan ayarlar ikonu.",
    "sidebar.cmdBtnTitle": "Komut Paleti İkonu",
    "sidebar.cmdBtnDesc":
      "Genişletilmiş üst çubukta hızlı Komut Paleti (Ctrl+K) düğmesi.",
    "sidebar.devBtnTitle": "Dev Kit İkonu",
    "sidebar.devBtnDesc":
      "Genişletilmiş üst çubukta Edap Digital Dev Kit kısayolu.",
    "sidebar.dockFlipBtnTitle": "Araç Konumu Değiştirme Butonu (↕)",
    "sidebar.dockFlipBtnDesc":
      "İsteğe bağlı: kenar çubuğu araçlarını üst/alt arasında hızlıca taşıyan üst çubuk düğmesi.",
    "sidebar.toolPasswordsTitle": "Parolalar Paneli İkonu",
    "sidebar.toolPasswordsDesc":
      "İsteğe bağlı: kayıtlı parolaları kenar çubuğunda açan anahtar ikonu.",
    "sidebar.toolHistoryTitle": "Geçmiş Paneli İkonu",
    "sidebar.toolHistoryDesc":
      "Son ziyaret edilen sayfalara kenar çubuğundan hızlı erişim.",
    "sidebar.toolBookmarksTitle": "Yer İmleri Paneli İkonu",
    "sidebar.toolBookmarksDesc": "Kayıtlı yer imlerini kenar çubuğunda açar.",
    "sidebar.toolSyncedTitle": "Eşitlenen Sekmeler İkonu",
    "sidebar.toolSyncedDesc":
      "Mozilla Hesabı üzerinden diğer cihazlardaki sekmeleri gösterir.",
    "sidebar.mediaTitle": "Arka Plan Medya Kontrolcüsü",
    "sidebar.mediaDesc":
      "Ses çalan sekmeler için kenar çubuğunda susturma ve geçiş çubuğu.",
    "sidebar.ramPillTitle": "Kenar Çubuğu Bellek Göstergesi",
    "sidebar.ramPillDesc":
      "Aktif/uyuyan sekme sayacını gösterir; tek tıkla arka planı uyutur.",
    "sidebar.nativeCustTitle": "Klasik Kenar Çubuğu Panel İkonu",
    "sidebar.nativeCustDesc":
      "İsteğe bağlı olarak yerleşik kenar çubuğu özelleştirme dişlisini araç şeridine ekler.",

    // New Tab tab
    "newtab.previewLabel": "Canlı Ana Ekran Önizlemesi",
    "newtab.headerGroup": "Saat ve Karşılama",
    "newtab.clockTitle": "Loom Saat ve Tarih",
    "newtab.clockDesc":
      "Ana ekranda sade saat ve tarih görünümünü açar.",
    "newtab.clockStyleTitle": "Saat Tipografisi",
    "newtab.clockStyleDesc": "Ana ekran saatinin yazı ve görünüm karakterini seç.",
    "newtab.clockStyle.minimal": "Minimal",
    "newtab.clockStyle.editorial": "Editoryal",
    "newtab.clockStyle.mono": "Mono",
    "newtab.clockStyle.split": "Karo Saat",
    "newtab.clockSizeTitle": "Saat Boyutu",
    "newtab.clockSizeDesc": "Ana ekrandaki saat oranını ayarla.",
    "newtab.clockSize.compact": "Kompakt",
    "newtab.clockSize.normal": "Dengeli",
    "newtab.clockSize.large": "Büyük",
    "newtab.clockFmtTitle": "Saat Formatı",
    "newtab.clockFmtDesc": "24 saatlik veya 12 saatlik zaman gösterimi.",
    "newtab.clock24": "24 Saat",
    "newtab.clock12": "12 Saat",
    "newtab.secondsTitle": "Saniyeyi Göster",
    "newtab.secondsDesc": "Saatin yanında sade akan saniye göstergesi ekler.",
    "newtab.greetingTitle": "Günün Saatine Göre Karşılama",
    "newtab.greetingDesc":
      "Saate göre otomatik olarak Günaydın, İyi günler, İyi akşamlar veya İyi geceler yazar.",
    "newtab.nameTitle": "Karşılama İsmi",
    "newtab.nameDesc": "Boş bırakırsan yalnızca selamlama ve tarih görünür.",
    "newtab.namePlaceholder": "Örn. Deniz",
    "newtab.noteTitle": "Kişisel Odak Satırı",
    "newtab.noteDesc": "İsteğe bağlı; karşılamanın altında sade bir günlük not veya motto gösterir.",
    "newtab.notePlaceholder": "Örn. Sakin ve odaklı çalış.",
    "newtab.spaceBadgeTitle": "Aktif Çalışma Alanı Rozeti",
    "newtab.spaceBadgeDesc":
      "Ana ekranın üstünde bulunduğun çalışma alanını ince bir rozetle gösterir.",
    "newtab.brandFooterTitle": "Alt Loom Logosu ve Yazısı",
    "newtab.brandFooterDesc":
      "Ana ekranın en alt ortasında Aperture Loom logosunu ve Loom yazısını gösterir.",
    "newtab.layoutGroup": "Yerleşim, Arama ve Arka Plan",
    "newtab.layoutTitle": "Ana Ekran Hizalaması",
    "newtab.layoutDesc": "Ortalanmış klasik odak veya sola hizalı editoryal düzen.",
    "newtab.layout.centered": "Ortalanmış",
    "newtab.layout.editorial": "Editoryal Sol",
    "newtab.searchTitle": "Arama Çubuğu",
    "newtab.searchDesc": "Ana ekrandaki tek parça Loom arama çubuğu.",
    "newtab.searchStyleTitle": "Arama Çubuğu Stili",
    "newtab.searchStyleDesc": "Ana ekran arama kutusunun kenar ve çerçeve biçimi.",
    "newtab.searchStyle.rounded": "Çerçeve",
    "newtab.searchStyle.pill": "Kapsül",
    "newtab.searchStyle.minimal": "Minimal Çizgi",
    "newtab.backdropTitle": "Arka Plan Atmosferi",
    "newtab.backdropDesc": "Stüdyo yüzeyi seç veya kendi duvar kağıdı bağlantını kullan.",
    "newtab.backdrop.matte": "Mat",
    "newtab.backdrop.vignette": "Stüdyo Vinyet",
    "newtab.backdrop.grid": "Teknik Izgara",
    "newtab.backdrop.dots": "Nokta Matrisi",
    "newtab.backdrop.horizon": "Ufuk Tonu",
    "newtab.backdrop.aurora": "Yumuşak Parıltı",
    "newtab.backdrop.custom": "Özel Görsel",
    "newtab.wallpaperPick": "Görsel / Video Ekle…",
    "newtab.wallpaperClear": "Tümünü Temizle",
    "newtab.wallpaperLocalSaved": "{count} yerel medya kayıtlı.",
    "newtab.wallpaperLoadError": "Dosya okunamadı. Desteklenen: PNG, JPG, WebP, GIF, MP4, WebM (maks. 25 MB).",
    "newtab.wallpaperSlideshowTitle": "Sırayla Döndür (Slayt)",
    "newtab.wallpaperSlideshowDesc": "Eklediğin görsel ve videoları belirlediğin aralıkla sırayla değiştir.",
    "newtab.wallpaperInterval.off": "Kapalı",
    "newtab.wallpaperInterval.15": "15 sn",
    "newtab.wallpaperInterval.30": "30 sn",
    "newtab.wallpaperInterval.60": "1 dk",
    "newtab.wallpaperInterval.300": "5 dk",
    "newtab.wallpaperVideoBadge": "VİDEO",
    "newtab.wallpaperTitle": "Özel Duvar Kağıdı URL",
    "newtab.wallpaperDesc": "Doğrudan görsel bağlantısı (https://…) — okunabilirlik perdesi otomatik uygulanır.",
    "newtab.wallpaperPlaceholder": "https://images.unsplash.com/...",
    "newtab.widgetsGroup": "Loom Özel Widget'ları",
    "newtab.quickLinksTitle": "Hızlı Bağlantılar Widget'ı",
    "newtab.quickLinksDesc":
      "Sponsorsuz, tamamen kendi seçtiğin hızlı erişim bağlantıları.",
    "newtab.scratchpadTitle": "Hızlı Not Defteri Widget'ı",
    "newtab.scratchpadDesc": "Yeni sekmede otomatik kaydedilen yerel not kartı.",
    "newtab.timerTitle": "Odak Sayacı (Pomodoro) Widget'ı",
    "newtab.timerDesc": "25 / 15 / 5 dakikalık sade odaklanma zamanlayıcısı.",
    "newtab.manageLinksGroup": "Hızlı Bağlantıları Yönet",
    "newtab.defaultsBtn": "Varsayılanlar",
    "newtab.emptyLinks": "Henüz hızlı bağlantı eklenmemiş.",
    "newtab.removeBtn": "Kaldır",
    "newtab.linkTitlePh": "Başlık (ör. Linear)",
    "newtab.linkUrlPh": "URL (ör. linear.app)",
    "newtab.addBtn": "Ekle",

    // System tab
    "system.memGroup": "Bellek ve Gizlilik",
    "system.autoSleepTitle": "Otomatik Sekme Uyutma",
    "system.autoSleepDesc":
      "Sabitlenmemiş ve ses çalmayan arka plan sekmelerini bellekten boşaltır.",
    "system.sleepTimeoutTitle": "Uyutma Süresi",
    "system.sleepTimeoutDesc": "Hareketsizlik süresi dolduğunda sekme uykuya alınır.",
    "system.sleepMin": "{m} dk",
    "system.dimTitle": "Uyuyan Sekmeleri Soluklaştır",
    "system.dimDesc": "Uykudaki sekmelerin ikon opaklığını %50 seviyesine indirir.",
    "system.shieldTitle": "Loom Gizlilik Kalkanı",
    "system.shieldDesc":
      "İzleyici, kripto madenciliği ve parmak izi koruma seviyesi.",
    "system.shieldBalanced": "Dengeli",
    "system.shieldStrict": "Sıkı Koruma",
    "system.cleanCopyTitle": "Temiz Bağlantı Kopyalama (Alt+Shift+C)",
    "system.cleanCopyDesc":
      "Bağlantı kopyalarken utm, fbclid ve gclid gibi izleme parametrelerini temizler.",
    "system.toolsGroup": "Akış ve Geliştirici Araçları",
    "system.cmdBarTitle": "Komut Paleti (Ctrl+K)",
    "system.cmdBarDesc":
      "Açık sekmeler, çalışma alanları, sekme taşıma ve hızlı arama.",
    "system.focusTitle": "Weaver Odak Modu (Alt+Z)",
    "system.focusDesc":
      "Üst ve yan çubuğu gizler; ekran kenarına yaklaşınca sayfayı kaydırmadan açılır.",
    "system.glanceTitle": "Glance Bağlantı Önizleme (Alt+Tık)",
    "system.glanceDesc":
      "Bağlantıları yeni sekme açmadan sayfa üstünde yüzen önizleme penceresinde açar.",
    "system.devKitTitle": "Edap Digital Dev Kit (Alt+Shift+D)",
    "system.devKitDesc":
      "Responsive görünüm, domain önbellek temizliği ve site bazlı canlı CSS Boosts.",
    "system.perfHudTitle": "Minimal Performans Göstergesi",
    "system.perfHudDesc":
      "Sağ üst köşede sade FPS ve kare süresi göstergesini açar.",
    "system.shortcutsHint": "Yeni kısayol atamak için herhangi bir tuş kutusuna tıklayın.",
    "system.shortcutPress": "Tuşlara basın…",
    "system.shortcutReset": "Sıfırla",
    "system.backupGroup": "Yedekleme, Geri Yükleme ve Karşılama Turu",
    "system.backupTitle": "Loom Ayarlarını Dışa / İçe Aktar",
    "system.backupDesc":
      "Temanı, çalışma alanlarını, hızlı bağlantılarını, Site Boost ve kısayollarını JSON dosyasıyla yedekle veya geri yükle.",
    "system.exportBtn": "JSON Dışa Aktar",
    "system.importBtn": "JSON İçe Aktar",
    "system.exportDone": "Yedek indirildi",
    "system.importDone": "Ayarlar geri yüklendi ({count} öğe)",
    "system.importInvalid": "Geçersiz Loom yedek dosyası",
    "system.onboardingTitle": "Karşılama Turu",
    "system.onboardingDesc":
      "Tam ekran 4 adımlı Loom kurulum ve veri aktarma sihirbazını istediğin zaman aç.",
    "system.onboardingBtn": "Turu Başlat",
    "onboarding.step": "Adım {n} / 4",
    "onboarding.skip": "Kurulumu atla",
    "onboarding.back": "Geri",
    "onboarding.next": "Devam Et",
    "onboarding.finish": "Loom'u Kullanmaya Başla",
    "onboarding.s1Title": "Loom'a Hoş Geldin",
    "onboarding.s1Desc":
      "Dilini, yüzey ruh halini ve vurgu rengini seç. Değişiklikler anında uygulanır.",
    "onboarding.s1Lang": "Tarayıcı Dili",
    "onboarding.s1Mood": "Yüzey Ruh Hali",
    "onboarding.s1Accent": "Vurgu Rengi",
    "onboarding.s2Title": "Verilerini İçe Aktar",
    "onboarding.s2Desc":
      "Başka tarayıcıdaki parolalarını, yer imlerini ve geçmişini aktar veya Loom JSON yedeğini geri yükle.",
    "onboarding.importBrowserTitle": "Başka Tarayıcıdan Aktar",
    "onboarding.importBrowserDesc":
      "Chrome, Firefox, Edge veya Brave'deki kayıtlı parolaları, yer imlerini ve geçmişi taşı.",
    "onboarding.importBrowserBtn": "Aktarım Sihirbazını Aç",
    "onboarding.importBrowserOpened": "Tarayıcı aktarım penceresi açıldı — bitirdiğinde buradan devam edebilirsin",
    "onboarding.importBrowserDone": "Tarayıcı aktarımı tamamlandı",
    "onboarding.importBrowserError": "Tarayıcı aktarım sihirbazı açılamadı",
    "onboarding.importPasswordsTitle": "Parolaları İçe Aktar (CSV)",
    "onboarding.importPasswordsDesc":
      "Chrome, Firefox, Edge, Brave veya Bitwarden'dan dışa aktarılan parola CSV dosyasını turdan çıkmadan yükle.",
    "onboarding.importPasswordsBtn": "CSV Dosyası Seç",
    "onboarding.importPasswordsDone": "Aktarıldı: {added} yeni, {updated} güncellendi",
    "onboarding.importPasswordsNone": "Yeni parola bulunamadı ({skipped} zaten mevcut)",
    "onboarding.importPasswordsInvalid": "Geçersiz CSV biçimi (url, username, password sütunları gerekir)",
    "onboarding.importBookmarksTitle": "Yer İmlerini İçe Aktar (HTML)",
    "onboarding.importBookmarksDesc":
      "Herhangi bir tarayıcıdan dışa aktarılan bookmarks.html dosyasındaki yer imlerini doğrudan ekle.",
    "onboarding.importBookmarksBtn": "HTML Dosyası Seç",
    "onboarding.importBookmarksDone": "Yer imleri başarıyla içe aktarıldı",
    "onboarding.importBookmarksError": "Yer imi HTML dosyası içe aktarılamadı",
    "onboarding.importJsonTitle": "Loom JSON Yedeğini Geri Yükle",
    "onboarding.importJsonDesc":
      "Kayıtlı Loom temanı, çalışma alanlarını, hızlı bağlantılarını, Site Boost ve kısayollarını yükle.",
    "onboarding.importJsonBtn": "JSON Dosyası Seç",
    "onboarding.importing": "İçe aktarılıyor…",
    "downloads.openFolder": "Klasörü Aç",
    "downloads.clearList": "Tamamlananları Temizle",
    "downloads.searchPlaceholder": "İndirilenlerde dosya adı veya site ara…",
    "downloads.statTotal": "Toplam",
    "downloads.statActive": "Aktif",
    "downloads.statSize": "Toplam Boyut",
    "downloads.catAll": "Tümü",
    "downloads.catImages": "Görseller",
    "downloads.catDocs": "Belgeler",
    "downloads.catArchives": "Arşivler",
    "downloads.catMedia": "Medya",
    "downloads.catApps": "Uygulamalar",
    "downloads.catOther": "Diğer",
    "downloads.noMatch": "Bu filtreye uyan indirme bulunamadı.",
    "onboarding.s3Title": "Ana Ekran ve Hareket",
    "onboarding.s3Desc":
      "Yeni Sekme arama çubuğu stilini, saat tipografisini ve açılış animasyonunu özelleştir.",
    "onboarding.s3Search": "Arama Çubuğu Stili",
    "onboarding.s3Clock": "Saat Tipografisi",
    "onboarding.s4Title": "Sakin Hız İçin Hazır",
    "onboarding.s4Desc":
      "Her şey ayarlandı. Tüm detayları istediğin zaman Loom Studio'dan değiştirebilirsin.",
    "onboarding.s4SpacesTitle": "Çalışma Alanları ve Konteynerler",
    "onboarding.s4Spaces": "İş, geliştirme ve kişisel sekmelerini isteğe bağlı oturum izolasyonuyla ayır.",
    "onboarding.s4RamTitle": "Akıllı Bellek Tasarrufu",
    "onboarding.s4Ram": "Hareketsiz arka plan sekmeleri otomatik uyuyarak RAM tüketimini düşük tutar.",
    "onboarding.s4ShortcutsTitle": "Özelleştirilebilir Akış",
    "onboarding.s4Shortcuts": "Komut Paleti (Ctrl+K), Odak Modu (Alt+Z), Temiz Kopya (Alt+Shift+C), Loom Snap (Ctrl+Shift+S) ve Glance (Alt+Tık).",
    "onboarding.animLabel": "Aperture Portal Açılış Animasyonu",
    "shortcut.cmdBar": "Komut Paleti",
    "shortcut.focus": "Odak Modu",
    "shortcut.split": "Yan Yana Böl",
    "shortcut.glance": "Glance Önizleme",
    "shortcut.cleanCopy": "Temiz Link Kopyala",
    "shortcut.devKit": "Geliştirici Paneli",
    "shortcut.spaces": "Çalışma Alanı Değiştir",
    "shortcut.urlbar": "Adres Çubuğu",
    "shortcut.altClick": "Alt + Tık",

    // Chrome / Experience UI
    "chrome.moveDockTop": "Ayarları ve araçları üste taşı",
    "chrome.moveDockBottom": "Ayarları ve araçları alta taşı",
    "chrome.moveTopAria": "Üste taşı",
    "chrome.moveBottomAria": "Alta taşı",
    "chrome.movedTopToast": "Kenar çubuğu araçları üste taşındı",
    "chrome.movedBottomToast": "Kenar çubuğu araçları alta taşındı",
    "chrome.customizeSpaces": "Çalışma alanlarını özelleştir",
    "chrome.commandBarTitle": "Komut Paleti (Ctrl+K)",
    "chrome.commandBarAria": "Komut Paleti",
    "chrome.devKitTitle": "Edap Digital Dev Kit (Alt+Shift+D)",
    "chrome.settingsTitle": "Loom Studio Ayarları",
    "chrome.spaceTooltip": "Çalışma Alanı: {name} · Değiştirmek için tıkla",
    "chrome.spaceSwitchedToast": "Çalışma Alanı · {name}",
    "chrome.tabMovedToast": "Sekme · {name} alanına taşındı",
    "chrome.ctxMoveToSpace": "Çalışma Alanına Taşı",
    "chrome.ctxCustomizeSpaces": "Çalışma Alanlarını Özelleştir…",
    "chrome.ctxSleepTab": "Sekmeyi Uyut (RAM)",
    "chrome.ctxSleepTabs": "{count} Sekmeyi Uyut (RAM)",
    "chrome.ctxCleanCopy": "Temiz Bağlantıyı Kopyala",
    "chrome.ctxGlance": "Glance ile Önizle",
    "chrome.tabSleptSingle": "Sekme uyutuldu (RAM tasarrufu)",
    "chrome.splitClosed": "Bölünmüş görünüm kapatıldı",
    "chrome.splitOpened": "Bölünmüş görünüm açıldı",
    "chrome.splitUnsupported": "Bu sekme bölünmüş görünüm için uygun değil",
    "chrome.cleanCopyStripped":
      "Temiz bağlantı kopyalandı ({count} izleyici parametresi silindi)",
    "chrome.cleanCopyDone": "Bağlantı kopyalandı",
    "chrome.glanceCopyTitle": "Temiz bağlantıyı kopyala",
    "chrome.glanceCopy": "Kopyala",
    "chrome.glanceOpenTabTitle": "Tam sekmede aç",
    "chrome.glanceOpenTab": "Sekmede Aç",
    "chrome.glanceCloseTitle": "Kapat (Esc)",
    "chrome.glanceDialogAria": "Loom Glance Önizleme",
    "chrome.rdmFailed": "Responsive görünüm başlatılamadı",
    "chrome.webOnly": "Yalnızca web sayfaları için geçerlidir",
    "chrome.domainCleared": "{host} çerez ve önbelleği temizlendi",
    "chrome.perfHudText": "{fps} FPS · {ms} ms · {tabs} sekme",
    "chrome.localPage": "Yerel sayfa",
    "chrome.dkClose": "Kapat",
    "chrome.dkResponsive": "Responsive",
    "chrome.dkHardReload": "Sert Yenile",
    "chrome.dkReloading": "Önbelleksiz yenileniyor",
    "chrome.dkClearSite": "Site Verisi Sil",
    "chrome.dkFps": "FPS Göstergesi",
    "chrome.dkBoostPlaceholder":
      "/* Aktif site için özel CSS (Loom Boosts) */\nbody { max-width: 960px; margin: auto; }",
    "chrome.dkForceDark": "Koyu Mod Zorla",
    "chrome.dkClear": "Temizle",
    "chrome.dkApply": "Uygula",
    "chrome.dkBoostRemoved": "{host} için Boost kaldırıldı",
    "chrome.dkBoostApplied": "{host} için CSS Boost uygulandı",
    "chrome.dkBoostCleared": "{host} için Boost temizlendi",
    "chrome.dkBoostTitle": "Loom Boosts (Site CSS)",
    "chrome.ramActiveSleeping": "{active} aktif · {sleeping} uykuda",
    "chrome.ramActiveOnly": "{active} aktif sekme",
    "chrome.ramTitleSleeping":
      "Bellek: {active} aktif, {sleeping} uykuda. Arka plan sekmelerini uyutmak için tıklayın.",
    "chrome.ramTitleActive":
      "Bellek: {active} aktif sekme. Arka plan sekmelerini uyutmak için tıklayın.",
    "chrome.ramSleptLabel": "{count} sekme uyutuldu",
    "chrome.ramSleptToast": "{count} arka plan sekmesi uyutuldu",
    "chrome.ramNoneToast": "Uyutulacak arka plan sekmesi yok",
    "chrome.mediaJump": "Ses çalan sekmeye git",
    "chrome.mediaToggle": "Sesi Kapat / Aç",
    "chrome.mediaPlaying": "Medya Oynatılıyor",
    "chrome.mediaUnmute": "Sesi Aç",
    "chrome.mediaMute": "Sesi Kapat",
    "chrome.focusOn": "Odak Modu açık · Çıkmak için Alt+Z",
    "chrome.focusOff": "Odak Modu kapatıldı",
    "chrome.fsPill": "Tam Ekran · Çıkmak için Esc",

    // Command Bar
    "cmd.placeholder": "Sekme ara, > komut çalıştır veya adres yaz…",
    "cmd.footerHint": "↑↓ Gezin · Enter Seç · > Komutlar · Esc Kapat",
    "cmd.empty": "Eşleşen sekme veya komut bulunamadı.",
    "cmd.splitClose": "Bölünmüş Görünümü Kapat",
    "cmd.splitOpen": "Yan Yana Böl (Split View)",
    "cmd.splitSub": "Aktif sekmeyi yanındaki sekmeyle tek tuvalde böl",
    "cmd.cleanCopy": "Temiz Bağlantıyı Kopyala",
    "cmd.cleanCopySub": "İzleyici parametrelerini silerek aktif URL'yi kopyala",
    "cmd.devKit": "Edap Digital Dev Kit Panelini Aç",
    "cmd.devKitSub": "Responsive görünüm, domain önbellek temizliği ve CSS Boosts",
    "cmd.sleep": "Arka Plan Sekmelerini Uyut",
    "cmd.sleepSub": "Sabitlenmemiş ve ses çalmayan sekmeleri bellekten boşalt",
    "cmd.focusClose": "Odak Modunu Kapat",
    "cmd.focusOpen": "Odak Modunu Aç",
    "cmd.focusSub": "Tüm çerçeveyi gizleyip sade okuma/çalışma akışına geç",
    "cmd.studio": "Loom Studio Ayarları",
    "cmd.studioSub": "Görünüm, çalışma alanları, kenar çubuğu, dil ve widgetlar",
    "cmd.spaces": "Çalışma Alanlarını Özelleştir",
    "cmd.spacesSub": "Alan isimleri, ikonları ve renklerini düzenle veya yenisini ekle",
    "cmd.sync": "Mozilla Hesabı ve Eşitleme",
    "cmd.syncSub": "Yer imleri, şifreler ve sekmeleri eşitle",
    "cmd.unpin": "Sekme Sabitlemesini Kaldır",
    "cmd.pin": "Aktif Sekmeyi Sabitle",
    "cmd.pinSub": "Sabitlenmiş sekmeler uyutulmaz",
    "cmd.badgeTab": "Sekme",
    "cmd.spaceSwitch": "Çalışma Alanı: {name}",
    "cmd.spaceSwitchSub": "{name} alanındaki sekmelere geç",
    "cmd.badgeSpace": "Alan",
    "cmd.moveTab": "Aktif Sekmeyi Taşı → {name}",
    "cmd.moveTabSub": "Seçili sekmeyi bu çalışma alanına aktar",
    "cmd.badgeMove": "Taşı",
    "cmd.newTab": "Yeni Sekme",
    "cmd.newTabSub": "Aktif çalışma alanında yeni sekme aç",
    "cmd.private": "Yeni Gizli Pencere",
    "cmd.privateSub": "İz bırakmadan gezinme oturumu başlat",
    "cmd.badgePrivate": "Gizli",
    "cmd.moodTitle": "Yüzey Tonu: {name}",
    "cmd.badgeMood": "Ton",
    "cmd.moodToast": "Yüzey · {name}",
    "cmd.langSwitch": "Dili Değiştir → {lang}",
    "cmd.langSwitchSub": "Loom ve tarayıcı arayüz dilini değiştir",
    "cmd.badgeLang": "Dil",
    "cmd.tabFallback": "Sekme",
    "cmd.badgeActive": "Aktif",
    "cmd.badgeAudio": "Ses",
    "cmd.badgeSleeping": "Uykuda",
    "cmd.badgePinned": "Sabit",
    "cmd.goUrl": "Adrese Git: {q}",
    "cmd.searchWeb": "Web'de Ara: \"{q}\"",
    "cmd.openNewTab": "Yeni sekmede aç",
    "cmd.searchDefault": "Varsayılan arama motorunda ara",

    // Unified Settings — Performance, Search & Downloads, Privacy & Vault, About
    "system.perfGroup": "Performans Profilleri",
    "system.perfGroupDesc": "Donanımına uygun bir hazır profil seç veya alttaki Özelleştirme seçeneklerini tek tek düzenle.",
    "system.perfModeTitle": "Etkin Profil",
    "system.perfModeDesc": "Görsel efektler, animasyon akıcılığı, süreç sayısı ve bellek tüketimini kademeli olarak dengeler.",
    "system.perfMode.ultra": "Saf Performans",
    "system.perfMode.ultraBadge": "Ultra Hız",
    "system.perfMode.ultraDesc": "Tüm bulanıklık, gölge ve animasyonları kapatarak sıfır takılma ve en düşük RAM/GPU kullanımı sağlar.",
    "system.perfMode.balanced": "Dengeli Performans",
    "system.perfMode.balancedBadge": "Hafif",
    "system.perfMode.balancedDesc": "Ağır bulanıklık efektlerini kısarken temel mikro geçişleri ve hafif gölgeleri korur.",
    "system.perfMode.normal": "Normal",
    "system.perfMode.normalBadge": "Varsayılan",
    "system.perfMode.normalDesc": "Loom'un şık animasyonlarını ve görsel kimliğini gereksiz çizim yükü olmadan akıcı şekilde sunar.",
    "system.perfMode.quality": "Maksimum Görsellik",
    "system.perfMode.qualityBadge": "Zengin Efekt",
    "system.perfMode.qualityDesc": "Cam efektleri, derin gölgeler ve zengin sekme/panel animasyonlarını tam GPU gücüyle açar.",
    "system.perfMode.custom": "Özel",
    "system.perfCustomGroup": "Özelleştirme",
    "system.perfCustomDesc": "Her özelliği ayrı ayrı açıp kapatabilirsin. Herhangi bir ayarı değiştirdiğinde profil otomatik olarak Özel moduna geçer.",
    "system.perfBlurTitle": "Arka Plan Bulanıklığı / Cam Efekti",
    "system.perfBlurDesc": "Yüzen menülerde, Komut Paleti'nde ve Studio panellerinde yarı saydam cam bulanıklığı (backdrop-filter) uygular. Kapatmak GPU yükünü düşürür.",
    "system.perfShadowsTitle": "Pencere ve Sekme Gölgeleri",
    "system.perfShadowsDesc": "Açılır paneller, kenar çubuğu ve kartlar için derinlik gölgelerini etkinleştirir. Düşük donanımlarda kapatılması önerilir.",
    "system.perfAnimTitle": "Arayüz ve Panel Animasyonları",
    "system.perfAnimDesc": "Sekme, kenar çubuğu, tam ekran ve panel geçişlerindeki akıcı GPU animasyonlarını yönetir. Kapatıldığında geçişler anlık olur.",
    "system.perfPreviewAnimTitle": "Sekme Önizleme Animasyonları",
    "system.perfPreviewAnimDesc": "Sekme üzerine gelindiğinde açılan canlı önizleme kartını ve ses çubuğu hareketini akıcı şekilde canlandırır.",
    "system.reduceMotionTitle": "Hareketleri Azalt (İsteğe Bağlı)",
    "system.reduceMotionDesc": "Varsayılan olarak kapalıdır. Açıldığında tüm CSS geçiş ve animasyon süreleri minimuma (0.01ms) indirilir.",
    "system.hwAccelTitle": "GPU Katman Hızlandırma",
    "system.hwAccelDesc": "Arayüz birleştirme ve animasyon işlemlerini işlemci yerine ekran kartı (GPU) üzerinden çalıştırır (yeniden başlatma gerekir).",
    "system.smoothScrollTitle": "Akıcı Kaydırma (Smooth Scroll)",
    "system.smoothScrollDesc": "Sayfalarda fare tekerleği ve klavye kaydırma hareketlerini yumuşatır.",
    "system.proxyTitle": "Ağ ve Vekil Sunucu (Proxy)",
    "system.proxyDesc": "HTTP/SOCKS vekil sunucularını veya özel ağ yönlendirmesini yapılandırın.",
    "system.proxyBtn": "Proxy Ayarları",

    "browsing.searchGroup": "Arama Motoru & Öneriler",
    "browsing.engineTitle": "Varsayılan Arama Motoru",
    "browsing.engineDesc": "Adres çubuğu ve Yeni Sekme arama kutusunda kullanılır.",
    "browsing.suggestSearchTitle": "Canlı Arama Önerileri",
    "browsing.suggestSearchDesc": "Adres çubuğuna yazarken arama önerilerini göster.",
    "browsing.suggestHistoryTitle": "Geçmişten Öner",
    "browsing.suggestHistoryDesc": "Daha önce ziyaret ettiğiniz sayfaları adres çubuğunda öner.",
    "browsing.suggestBookmarksTitle": "Yer İmlerinden Öner",
    "browsing.suggestBookmarksDesc": "Yazarken kayıtlı yer imlerinizle eşleştir.",

    "browsing.downloadsGroup": "İndirilenler",
    "browsing.dlFolderTitle": "Dosyaların Kaydedileceği Klasör",
    "browsing.dlFolderDesc": "İndirilen dosyalar için varsayılan hedef klasör.",
    "browsing.dlChooseBtn": "Klasör Seç…",
    "browsing.dlOpenBtn": "Klasörü Aç",
    "browsing.dlAskTitle": "Dosyaların Nereye Kaydedileceğini Her Zaman Sor",
    "browsing.dlAskDesc": "Her indirme başlamadan önce klasör seçme penceresi açar.",
    "browsing.dlHubBtn": "İndirme Merkezini Aç",

    "browsing.startupGroup": "Başlangıç & Varsayılan Tarayıcı",
    "browsing.startupModeTitle": "Loom Başladığında",
    "browsing.startupModeDesc": "Temiz bir Yeni Sekme ile başlayın veya önceki oturumunuzu geri yükleyin.",
    "browsing.startupNewtab": "Yeni Sekme",
    "browsing.startupRestore": "Önceki Oturumu Aç",
    "browsing.defaultBrowserTitle": "Varsayılan Web Tarayıcısı",
    "browsing.defaultBrowserDesc": "Windows ve masaüstü uygulamalarındaki bağlantıları doğrudan Loom ile açar.",
    "browsing.defaultBrowserIs": "Loom varsayılan tarayıcınız",
    "browsing.defaultBrowserSetBtn": "Varsayılan Yap",

    "browsing.tabsBehaviorGroup": "Sekme Açma & Kapatma",
    "browsing.bgTabTitle": "Bağlantıları Arka Planda Aç",
    "browsing.bgTabDesc": "Orta tık veya Ctrl+Tık ile açılan sekmelere hemen geçiş yapma.",
    "browsing.warnCloseTitle": "Birden Çok Sekmeyi Kapatırken Onay İste",
    "browsing.warnCloseDesc": "Çoklu sekme içeren pencere kapatılmadan önce uyar.",

    "privacy.shieldGroup": "İzleme Koruması, Şifreleme & DNS",
    "privacy.httpsOnlyTitle": "Yalnızca HTTPS Modu",
    "privacy.httpsOnlyDesc": "Tüm bağlantıları otomatik şifreli HTTPS'ye yükseltir, güvensiz bağlantıda uyarır.",
    "privacy.gpcTitle": "Küresel Gizlilik Kontrolü (GPC)",
    "privacy.gpcDesc": "Web sitelerine kişisel verilerinizi satmama/paylaşmama sinyali gönderir.",
    "privacy.dohTitle": "HTTPS Üzerinden DNS (DoH)",
    "privacy.dohDesc": "DNS sorgularını şifreleyerek ağ izlemelerine karşı koruma sağlar.",
    "privacy.dohDefault": "Varsayılan",
    "privacy.dohIncreased": "Artırılmış",
    "privacy.dohMax": "Maksimum",
    "privacy.dohOff": "Kapalı",

    "privacy.vaultGroup": "Loom Kasa & Otomatik Doldurma",
    "privacy.rememberLoginsTitle": "Parolaları Kaydetmeyi Sor",
    "privacy.rememberLoginsDesc": "Şifreleri cihazınızda şifreli Loom Kasa'da (about:logins) saklayın.",
    "privacy.autofillAddrTitle": "Adresleri Kaydet ve Doldur",
    "privacy.autofillAddrDesc": "Web formlarında kayıtlı adres bilgilerini otomatik önerir.",
    "privacy.autofillCardTitle": "Ödeme Yöntemlerini Kaydet ve Doldur",
    "privacy.autofillCardDesc": "Ödeme kartlarını yerelde saklayıp hızlı doldurma sunar.",
    "privacy.openVaultBtn": "Loom Kasa'yı Aç",

    "privacy.dataGroup": "Tarama Verileri & Site İzinleri",
    "privacy.clearDataTitle": "Geçmiş, Çerez ve Önbelleği Temizle",
    "privacy.clearDataDesc": "Tarama geçmişini, site çerezlerini veya önbellek dosyalarını temizleyin.",
    "privacy.clearDataBtn": "Verileri Temizle…",
    "privacy.popupsTitle": "Açılır Pencereleri (Pop-up) Engelle",
    "privacy.popupsDesc": "Sitelerin izinsiz açılır pencere açmasını engeller.",
    "privacy.notifBlockTitle": "Site Bildirim İsteklerini Sustur",
    "privacy.notifBlockDesc": "Web sitelerinin 'Bildirimlere izin ver' isteklerini otomatik engeller.",

    "privacy.syncGroup": "Hesap Eşitleme & Uzantılar",
    "privacy.syncTitle": "Mozilla Hesabı & Bulut Eşitleme",
    "privacy.syncDesc": "Yer imleri, şifreler, geçmiş ve açık sekmeleri cihazlar arasında eşitleyin.",
    "privacy.syncOpenBtn": "Eşitlemeyi Yönet",
    "privacy.addonsTitle": "Uzantılar ve Temalar",
    "privacy.addonsDesc": "Yüklü tarayıcı eklentilerini ve temaları about:addons içinde yönetin.",
    "privacy.addonsBtn": "Uzantıları Aç",

    "about.versionLabel": "Sürüm",
    "about.engineGroup": "Mimari & Bellek Optimizasyonu",
    "about.memOptSummary": "Sınırlandırılmış çoklu süreç izolasyonu, akıllı sekme uyutma, otomatik bellek temizliği ve sıfır telemetri yükü.",
    "about.advancedGroup": "Sistem ve Gelişmiş Araçlar",
    "about.advancedDesc": "Ağ sertifikaları ve gelişmiş tarayıcı motor ayarlarına doğrudan erişim.",
    "about.openCertsBtn": "Sertifikalar",
    "about.openConfigBtn": "about:config",
    "about.legalGroup": "Güvenlik, Gizlilik ve Hukuki Bilgilendirme",
    "about.legalDesc": "Loom'un verilerini nasıl cihazında koruduğunu, aktif üçüncü taraf servislerini, KVKK Aydınlatma Metni, EULA ve MPL 2.0 lisans bilgilerini incele.",
    "about.privacyRulesBtn": "Güvenlik & Gizlilik Kuralları",
    "about.openWebPrivacyBtn": "loom.edapdigital.com.tr",
    "about.openLicensesBtn": "about:license",
    "legal.groupTitle": "Gizlilik, Güvenlik ve Hukuki Bilgilendirme (Edap Digital)",
    "legal.zeroServerTitle": "Edap Digital Sunucularına Veri Toplanmaz",
    "legal.zeroServerDesc": "Loom gezinme geçmişini, yer imlerini, çerezlerini, şifrelerini, çalışma alanlarını, notlarını ve yerel duvar kağıtlarını yalnızca kendi cihazında saklar. Edap Digital'in veri toplayan sunucusu veya analitik servisi yoktur. Mozilla telemetri, Shield, Normandy ve Crash Reporter varsayılan olarak kapalıdır.",
    "legal.telemetryBadge": "Mozilla Telemetri ve Çökme Raporlayıcı: Kapalı",
    "legal.svcUpdatesTitle": "Loom Sürüm Denetimi (GitHub Releases — ABD)",
    "legal.svcUpdatesDesc": "Yeni Loom sürümlerini kontrol etmek için api.github.com/repos/Edap-Digital/Loom-Browser/releases/latest adresini sorgular.",
    "legal.svcFaviconsTitle": "Yeni Sekme Harici Site İkonları (Google — ABD)",
    "legal.svcFaviconsDesc": "Hızlı Bağlantı alan adlarının ikonlarını Google favicon servisinden alır. Kapatıldığında yalnızca yerel harf rozeti kullanılır.",
    "legal.svcSafeBrowsingTitle": "Güvenli Tarama / Zararlı Site Koruması (Google / Mozilla — ABD)",
    "legal.svcSafeBrowsingDesc": "Gecko Güvenli Tarama listeleriyle zararlı sitelere ve indirmelere karşı koruma sağlar.",
    "legal.svcCaptiveTitle": "Ağ Giriş Ekranı Algılama / Captive Portal (Mozilla — ABD)",
    "legal.svcCaptiveDesc": "Otel veya halka açık Wi-Fi giriş sayfalarını algılar.",
    "legal.tabKvkk": "KVKK Aydınlatma",
    "legal.tabPrivacy": "Gizlilik Politikası",
    "legal.tabEula": "Kullanım Koşulları & EULA",
    "legal.tabLicense": "Lisans & Görsel Kimlik",
    "legal.docKvkk": "Hak Sahibi & İletişim: Edap Digital (Bağımsız Geliştirici Kolektifi — İletişim: destek@edapdigital.com.tr) · Web: https://loom.edapdigital.com.tr\n\nEdap Digital merkezi bir sunucu üzerinden kişisel veri toplamaz; cihazda tutulan tüm yerel tarayıcı verilerinin kontrolü doğrudan kullanıcıya aittir. Yukarıdaki anahtarlardan isteğe bağlı olarak aktif edilen üçüncü taraf servislerde (GitHub, Google, Mozilla) ilgili sağlayıcıların kendi gizlilik koşulları geçerlidir.\n\n1. Cihaz İçi Yerel Depolama: Loom Browser (Edap Digital) gezinme geçmişini, yer imlerini, çerezleri, şifreli parolaları, ayarları, çalışma alanlarını, not defterini ve yerel duvar kağıtlarını yalnızca kendi cihazındaki profil klasöründe saklar.\n2. İsteğe Bağlı Üçüncü Taraf Servisleri: Sürüm kontrolü (GitHub Releases), Güvenli Tarama (Google/Mozilla), harici Hızlı Bağlantı ikonları (Google), Wi-Fi algılama (Mozilla Captive Portal), yalnızca tıklandığında çerezsiz Google Hızlı Çeviri ve isteğe bağlı Mozilla Eşitleme/Eklentiler yukarıdan veya Ayarlar'dan yönetilebilir.\n3. Kontrol ve İletişim: Cihazındaki tüm yerel verileri istediğin an Ayarlar'dan silebilir, soruların için destek@edapdigital.com.tr adresinden bize ulaşabilirsin.",
    "legal.docPrivacy": "Loom Browser (Edap Digital) — Gizlilik Politikası (Yürürlük: 16 Aralık 2026)\n\n• Yerel Kontrol: Edap Digital merkezi bir sunucu üzerinden kişisel veri toplamaz; cihazda tutulan tüm yerel tarayıcı verilerinin kontrolü doğrudan kullanıcıya aittir. Yukarıdaki anahtarlardan isteğe bağlı olarak aktif edilen üçüncü taraf servislerde (GitHub, Google, Mozilla) ilgili sağlayıcıların kendi gizlilik koşulları geçerlidir.\n• Varsayılan Kapalı Telemetri: Mozilla telemetri (toolkit.telemetry.unified = false), veri gönderimi (datareporting.policy.dataSubmissionEnabled = false), Shield/Normandy deneyleri ve Crash Reporter (--disable-crashreporter) kapalıdır.\n• Hak Sahibi & İletişim: Edap Digital (Bağımsız Geliştirici Kolektifi — İletişim: destek@edapdigital.com.tr) · Web: https://loom.edapdigital.com.tr",
    "legal.docEula": "Loom Browser (Edap Digital) — Son Kullanıcı Lisans Sözleşmesi (EULA) ve Kullanım Koşulları\n\n1. Ücretsiz Kişisel Kullanım: Loom Browser (Edap Digital) yalnızca kendi cihazınızda kişisel, ticari olmayan kullanım için ücretsizdir.\n2. Katman 1 (Edap Digital Özel Lisansı): overlay/, scripts/, docs/, Loom Studio arayüzü, temalar ve görsel kimlik unsurları yalnızca kaynak kod incelemesi ve kişisel derleme/kullanım için serbesttir. Orijinal veya değiştirilmiş derlemelerin/kaynakların üçüncü kişilere dağıtımı, sunucuda barındırılması, satışı veya ticari kullanımı yasaktır. Yazılı izin talepleri destek@edapdigital.com.tr üzerinden iletilir.\n3. Proje Adı ve Görsel Kimlik Kullanımı: 'Loom Browser (Edap Digital)', 'Loom Studio', 'Edap Digital' adları ve Loom logosu izinsiz kullanılamaz.\n4. Garanti Reddi: © 2026 Edap Digital (Bağımsız Geliştirici Kolektifi). Loom Browser (Edap Digital) (Beta) 'OLDUĞU GİBİ' sunulur.",
    "legal.docLicense": "Loom Browser (Edap Digital) — Kaynak Görünür (Source-Available) + Mozilla Gecko (MPL 2.0) Çift Katmanlı Lisans\n\n• Katman 1 (Edap Digital Özel Lisansı): © 2026 Edap Digital (Bağımsız Geliştirici Kolektifi — İletişim: destek@edapdigital.com.tr). overlay/, overlay-l10n/ içindeki Edap Digital özgün metinleri, scripts/, docs/, Loom Studio arayüzü, temalar ve görsel kimlik unsurları; yalnızca kaynak kod incelemesi ve kullanıcının kendi cihazında kişisel, ticari olmayan derleme/kullanımı için serbesttir. Üçüncü kişilere dağıtım, sunucuda barındırma, satış veya ticari kullanım yasaktır. Yazılı izin: destek@edapdigital.com.tr.\n• Katman 2 (Mozilla Public License 2.0): firefox/ altındaki Mozilla Gecko çekirdek dosyaları ve patches/loom.patch içindeki değişiklikler MPL 2.0 (https://mozilla.org/MPL/2.0/) kapsamındadır. Tüm üçüncü taraf lisans atıflarına tarayıcı içinden about:license adresinden ulaşılabilir.",

    // Bespoke Loom App Menu & Toolbar Tooltips
    "toolbar.searchTabsTooltip": "Sekmelerde Ara & Komut Paleti",
    "toolbar.loomMenuTooltip": "Loom Menüsü",
    "toolbar.extensionsTooltip": "Loom Uzantılar",
    "extMenu.title": "Uzantılar",
    "extMenu.count": "{count} aktif",
    "extMenu.emptyTitle": "Yüklü uzantı yok",
    "extMenu.emptyDesc": "Reklam engelleyici, tema veya geliştirici araçlarıyla Loom'u genişletmek için uzantı ekleyin.",
    "extMenu.manageBtn": "Uzantıları Yönet",
    "extMenu.optionsBtn": "Seçenekler",
    "extMenu.enabled": "Açık",
    "extMenu.disabled": "Kapalı",
    "ctx.glanceLink": "Glance ile Önizle",
    "ctx.cleanCopyLink": "Temiz Bağlantıyı Kopyala",
    "ctx.loomSettings": "Loom Ayarları",
    "ctx.loomCommandBar": "Komut Paleti",
    "appMenu.ramCleaning": "Temizleniyor…",
    "appMenu.ramCleanBtn": "Belleği Temizle",
    "appMenu.newTab": "Yeni Sekme",
    "appMenu.newWindow": "Yeni Pencere",
    "appMenu.privateWindow": "Gizli Pencere",
    "appMenu.splitView": "Bölünmüş Görünüm",
    "appMenu.sectionLibrary": "Kütüphane & Kasa",
    "appMenu.history": "Geçmiş",
    "appMenu.bookmarks": "Yer İmleri",
    "appMenu.downloads": "İndirilenler",
    "appMenu.passwords": "Loom Kasa (Parolalar)",
    "appMenu.addons": "Uzantılar ve Temalar",
    "appMenu.sectionPage": "Sayfa & Görünüm",
    "appMenu.zoom": "Yakınlaştır",
    "appMenu.fullscreen": "Tam Ekran",
    "appMenu.find": "Sayfada Bul",
    "appMenu.print": "Yazdır…",
    "appMenu.savePage": "Sayfayı Farklı Kaydet…",
    "appMenu.bookmarksBar": "Yer İmleri Çubuğu",
    "appMenu.sectionTools": "Loom Araçları",
    "appMenu.commandBar": "Komut Paleti",
    "appMenu.focusMode": "Weaver Odak Modu",
    "appMenu.devKit": "Edap Digital Dev Kit",
    "appMenu.devTools": "Web Geliştirici Araçları",
    "appMenu.settings": "Loom Ayarları",
    "appMenu.privacySettings": "Gizlilik & Kasa",
    "appMenu.about": "Loom Hakkında",
    "appMenu.quit": "Loom'dan Çık",
  },
};

let _cachedLocale = null;
let _localeObserverInstalled = false;

function ensureLocaleCacheObserver() {
  if (_localeObserverInstalled) {
    return;
  }
  _localeObserverInstalled = true;
  try {
    Services.obs.addObserver(
      () => {
        _cachedLocale = null;
      },
      "intl:app-locales-changed"
    );
  } catch {}
}

export function isMacOS() {
  try {
    return Services.appinfo.OS === "Darwin";
  } catch {
    return false;
  }
}

export function formatShortcut(combo) {
  const s = String(combo || "");
  if (!isMacOS()) {
    return s;
  }
  return s.replace(/\bCtrl\b/g, "⌘").replace(/\bAlt\b/g, "⌥");
}

export function normalizeLocale(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) {
    return "en-US";
  }
  for (const entry of LOOM_LOCALES) {
    const codeLower = entry.code.toLowerCase();
    const base = codeLower.split("-")[0];
    if (s === codeLower || s === base || s.startsWith(`${base}-`)) {
      return entry.code;
    }
  }
  return "en-US";
}

export function getAvailableGeckoLocales() {
  try {
    return new Set(Services.locale.availableLocales || ["en-US"]);
  } catch {
    return new Set(["en-US"]);
  }
}

export function isLocaleInstalled(code) {
  if (typeof code !== "string" || !code.trim()) {
    return false;
  }
  const avail = getAvailableGeckoLocales();
  if (avail.has(code)) {
    return true;
  }
  const base = code.split("-")[0].toLowerCase();
  for (const loc of avail) {
    if (loc.toLowerCase() === base || loc.toLowerCase().startsWith(`${base}-`)) {
      return true;
    }
  }
  return false;
}

/**
 * Always matches Gecko's actual resolved appLocale so Loom UI and native
 * browser Settings/Menus NEVER show mixed languages.
 */
export function getActiveLocale() {
  ensureLocaleCacheObserver();
  if (_cachedLocale) {
    return _cachedLocale;
  }
  try {
    const appLoc = Services.locale.appLocaleAsBCP47;
    if (appLoc) {
      _cachedLocale = normalizeLocale(appLoc);
      return _cachedLocale;
    }
  } catch {}
  try {
    const pref = Services.prefs.getStringPref("loom.ui.locale", "");
    if (pref) {
      _cachedLocale = normalizeLocale(pref);
      return _cachedLocale;
    }
  } catch {}
  _cachedLocale = "en-US";
  return _cachedLocale;
}

export function setBrowserLocale(code) {
  const target = normalizeLocale(code);
  if (!isLocaleInstalled(target)) {
    return false;
  }
  try {
    _cachedLocale = null;
    Services.locale.requestedLocales = [target];
    Services.prefs.setStringPref("loom.ui.locale", target);
    return true;
  } catch (e) {
    console.error("Loom setBrowserLocale failed:", e);
    return false;
  }
}

export function t(key, vars = {}, localeOverride = "") {
  const safeKey = String(key ?? "");
  const loc = localeOverride ? normalizeLocale(localeOverride) : getActiveLocale();
  const table = Object.hasOwn(MESSAGES, loc) ? MESSAGES[loc] : MESSAGES["en-US"];
  let str = Object.hasOwn(table, safeKey)
    ? table[safeKey]
    : Object.hasOwn(MESSAGES["en-US"], safeKey)
      ? MESSAGES["en-US"][safeKey]
      : safeKey;
  if (vars && typeof vars === "object") {
    str = String(str).replace(/\{([a-zA-Z0-9_]+)\}/g, (match, k) =>
      Object.hasOwn(vars, k) ? String(vars[k]) : match
    );
  }
  return str;
}

export function localizeSpaceName(space, localeOverride = "") {
  if (!space || typeof space !== "object") {
    return "";
  }
  const loc = localeOverride ? normalizeLocale(localeOverride) : getActiveLocale();
  const id = String(space.id ?? "");
  const known = Object.hasOwn(KNOWN_DEFAULT_NAME_SETS, id)
    ? KNOWN_DEFAULT_NAME_SETS[id]
    : null;
  if (known && known.has(space.name)) {
    return DEFAULT_SPACE_NAMES[id]?.[loc] || space.name;
  }
  return space.name;
}

export function getDefaultSpacesForLocale(localeOverride = "") {
  const loc = localeOverride ? normalizeLocale(localeOverride) : getActiveLocale();
  return [
    {
      id: "general",
      name: DEFAULT_SPACE_NAMES.general[loc] || "General",
      icon: "grid",
      color: "#d4d7df",
      homeUrl: "",
    },
    {
      id: "work",
      name: DEFAULT_SPACE_NAMES.work[loc] || "Work",
      icon: "briefcase",
      color: "#9eb4ce",
      homeUrl: "",
    },
    {
      id: "dev",
      name: DEFAULT_SPACE_NAMES.dev[loc] || "Dev",
      icon: "code",
      color: "#97bda9",
      homeUrl: "",
    },
    {
      id: "research",
      name: DEFAULT_SPACE_NAMES.research[loc] || "Research",
      icon: "book",
      color: "#cbbba8",
      homeUrl: "",
    },
  ];
}
