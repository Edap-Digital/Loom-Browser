/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/**
 * Loom Browser Centralized Shortcut Registry & Conflict Validator — by Edap Digital
 *
 * Pure ES module with zero top-level Gecko/Services imports so it runs both in
 * Firefox/Gecko chrome (`ChromeUtils.importESModule` / `import`) and Node tests.
 */

export const LOOM_SHORTCUT_DEFS = Object.freeze([
  Object.freeze({
    id: "commandBar",
    defaultSpec: "Ctrl+K",
    allowInChromeEditable: "toggle-or-urlbar",
    allowInWebEditable: false,
    category: "navigation",
  }),
  Object.freeze({
    id: "focusMode",
    defaultSpec: "Alt+Z",
    allowInChromeEditable: false,
    allowInWebEditable: false,
    category: "view",
  }),
  Object.freeze({
    id: "splitView",
    defaultSpec: "Alt+Shift+S",
    allowInChromeEditable: false,
    allowInWebEditable: false,
    category: "view",
  }),
  Object.freeze({
    id: "snap",
    defaultSpec: "Ctrl+Shift+S",
    allowInChromeEditable: false,
    allowInWebEditable: false,
    category: "tools",
  }),
  Object.freeze({
    id: "cleanCopy",
    defaultSpec: "Alt+Shift+C",
    allowInChromeEditable: false,
    allowInWebEditable: false,
    category: "tools",
  }),
  Object.freeze({
    id: "devKit",
    defaultSpec: "Alt+Shift+D",
    allowInChromeEditable: "when-open",
    allowInWebEditable: false,
    category: "tools",
  }),
  Object.freeze({
    id: "darkMode",
    defaultSpec: "Alt+Shift+M",
    allowInChromeEditable: false,
    allowInWebEditable: false,
    category: "privacy",
  }),
]);

export const LOOM_SHORTCUT_DEF_MAP = Object.freeze(
  Object.fromEntries(LOOM_SHORTCUT_DEFS.map(def => [def.id, def]))
);

export const DEFAULT_SHORTCUTS = Object.freeze(
  Object.fromEntries(LOOM_SHORTCUT_DEFS.map(def => [def.id, def.defaultSpec]))
);

const MODIFIER_KEYS = new Set([
  "Control",
  "Shift",
  "Alt",
  "Meta",
  "AltGraph",
  "OS",
]);

const CODE_KEY_MAP = Object.freeze({
  Space: "Space",
  Minus: "-",
  Equal: "=",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Semicolon: ";",
  Quote: "'",
  Backquote: "`",
  Comma: ",",
  Period: ".",
  Slash: "/",
  ArrowUp: "ArrowUp",
  ArrowDown: "ArrowDown",
  ArrowLeft: "ArrowLeft",
  ArrowRight: "ArrowRight",
  Home: "Home",
  End: "End",
  PageUp: "PageUp",
  PageDown: "PageDown",
  Insert: "Insert",
  Delete: "Delete",
  Backspace: "Backspace",
  Tab: "Tab",
  Enter: "Enter",
  Escape: "Escape",
});

export function normalizeKeyToken(rawKey) {
  const s = String(rawKey ?? "");
  if (!s || MODIFIER_KEYS.has(s)) {
    return "";
  }
  if (s === " ") {
    return "Space";
  }
  const trimmed = s.trim();
  if (!trimmed || MODIFIER_KEYS.has(trimmed)) {
    return "";
  }
  const lower = trimmed.toLowerCase();
  if (lower === "space" || lower === "spacebar") {
    return "Space";
  }
  if (lower === "left" || lower === "arrowleft") {
    return "ArrowLeft";
  }
  if (lower === "right" || lower === "arrowright") {
    return "ArrowRight";
  }
  if (lower === "up" || lower === "arrowup") {
    return "ArrowUp";
  }
  if (lower === "down" || lower === "arrowdown") {
    return "ArrowDown";
  }
  if (lower === "esc" || lower === "escape") {
    return "Escape";
  }
  if (lower === "del" || lower === "delete") {
    return "Delete";
  }
  if (lower === "ins" || lower === "insert") {
    return "Insert";
  }
  if (lower === "pgup" || lower === "pageup") {
    return "PageUp";
  }
  if (lower === "pgdn" || lower === "pagedown") {
    return "PageDown";
  }
  if (lower === "tab") {
    return "Tab";
  }
  if (lower === "enter" || lower === "return") {
    return "Enter";
  }
  if (lower === "backspace") {
    return "Backspace";
  }
  if (lower === "home") {
    return "Home";
  }
  if (lower === "end") {
    return "End";
  }
  if (/^f([1-9]|1[0-9]|2[0-4])$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (trimmed.length === 1) {
    return trimmed.toUpperCase();
  }
  return trimmed;
}

/**
 * Normalizes a KeyboardEvent using physical `ev.code` first so Option/AltGr dead keys
 * and Shift+Digit symbols map deterministically across keyboard layouts and OSes.
 */
export function normalizeEventKey(ev) {
  if (!ev) {
    return "";
  }
  const rawKey = typeof ev.key === "string" ? ev.key : "";
  if (MODIFIER_KEYS.has(rawKey)) {
    return "";
  }
  const code = typeof ev.code === "string" ? ev.code : "";
  if (code) {
    const letterMatch = /^Key([A-Z])$/.exec(code);
    if (letterMatch) {
      return letterMatch[1];
    }
    const digitMatch = /^Digit([0-9])$/.exec(code);
    if (digitMatch) {
      return digitMatch[1];
    }
    const numpadMatch = /^Numpad([0-9])$/.exec(code);
    if (numpadMatch) {
      return numpadMatch[1];
    }
    if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) {
      return code;
    }
    if (Object.hasOwn(CODE_KEY_MAP, code)) {
      return CODE_KEY_MAP[code];
    }
  }
  return normalizeKeyToken(rawKey);
}

export function parseShortcutSpec(spec, fallbackSpec = "") {
  const raw = String(spec || fallbackSpec || "").trim();
  if (!raw) {
    return null;
  }
  const parts = raw
    .split("+")
    .map(p => p.trim())
    .filter(Boolean);
  if (parts.length < 2) {
    return null;
  }
  const keyToken = normalizeKeyToken(parts[parts.length - 1]);
  if (!keyToken) {
    return null;
  }
  let accel = false;
  let alt = false;
  let shift = false;
  for (const modRaw of parts.slice(0, -1)) {
    const mod = modRaw.toLowerCase();
    if (mod === "ctrl" || mod === "control" || mod === "cmd" || mod === "meta" || mod === "accel") {
      accel = true;
    } else if (mod === "alt" || mod === "option") {
      alt = true;
    } else if (mod === "shift") {
      shift = true;
    } else {
      return null;
    }
  }
  if (!accel && !alt) {
    return null;
  }
  const canonicalParts = [];
  if (accel) {
    canonicalParts.push("Ctrl");
  }
  if (alt) {
    canonicalParts.push("Alt");
  }
  if (shift) {
    canonicalParts.push("Shift");
  }
  canonicalParts.push(keyToken);
  return {
    accel,
    alt,
    shift,
    key: keyToken.toLowerCase(),
    canonical: canonicalParts.join("+"),
  };
}

export function normalizeShortcutSpec(spec) {
  return parseShortcutSpec(spec)?.canonical || "";
}

export function matchesShortcut(ev, binding) {
  if (!ev || !binding) {
    return false;
  }
  const accel = Boolean(ev.ctrlKey || ev.metaKey);
  if (
    accel !== Boolean(binding.accel) ||
    Boolean(ev.altKey) !== Boolean(binding.alt) ||
    Boolean(ev.shiftKey) !== Boolean(binding.shift)
  ) {
    return false;
  }
  const evCodeKey = normalizeEventKey(ev).toLowerCase();
  if (evCodeKey && evCodeKey === binding.key) {
    return true;
  }
  const evKey = normalizeKeyToken(ev.key).toLowerCase();
  return Boolean(evKey && evKey === binding.key);
}

export function formatShortcut(spec, isMac = undefined) {
  const s = String(spec || "");
  let mac = false;
  if (typeof isMac === "boolean") {
    mac = isMac;
  } else {
    try {
      mac = globalThis.Services?.appinfo?.OS === "Darwin";
    } catch {
      mac = false;
    }
  }
  if (!mac) {
    return s;
  }
  return s.replace(/\bCtrl\b/g, "⌘").replace(/\bAlt\b/g, "⌥");
}

const SPACES_DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

export const RESERVED_GECKO_SHORTCUTS = Object.freeze([
  // Core editing & clipboard
  "Ctrl+C",
  "Ctrl+V",
  "Ctrl+X",
  "Ctrl+A",
  "Ctrl+Z",
  "Ctrl+Y",
  "Ctrl+Shift+Z",
  // Document / Browser actions
  "Ctrl+S",
  "Ctrl+P",
  "Ctrl+O",
  "Ctrl+U",
  "Ctrl+B",
  "Ctrl+E",
  "Ctrl+G",
  "Ctrl+Shift+G",
  "Ctrl+Shift+O",
  "Ctrl+Shift+B",
  "Ctrl+Shift+Delete",
  // Tab & window lifecycle
  "Ctrl+T",
  "Ctrl+W",
  "Ctrl+N",
  "Ctrl+Shift+N",
  "Ctrl+Shift+P",
  "Ctrl+Shift+T",
  "Ctrl+Shift+W",
  "Ctrl+Q",
  "Ctrl+L",
  "Ctrl+F",
  "Ctrl+R",
  "Ctrl+H",
  "Ctrl+J",
  "Ctrl+D",
  "Ctrl+Tab",
  "Ctrl+Shift+Tab",
  // DevTools
  "Ctrl+Shift+I",
  "Ctrl+Shift+J",
  "Ctrl+Shift+C",
  "Ctrl+Shift+K",
  "Ctrl+Shift+M",
  // Navigation
  "Alt+D",
  "Alt+ArrowLeft",
  "Alt+ArrowRight",
  "Alt+Home",
  // Tab index & Loom Spaces (1..9)
  ...SPACES_DIGITS.map(d => `Ctrl+${d}`),
  ...SPACES_DIGITS.map(d => `Alt+${d}`),
  ...SPACES_DIGITS.map(d => `Alt+Shift+${d}`),
  ...SPACES_DIGITS.map(d => `Ctrl+Alt+${d}`),
]);

const RESERVED_GECKO_SET = new Set(
  RESERVED_GECKO_SHORTCUTS.map(s => normalizeShortcutSpec(s).toLowerCase()).filter(Boolean)
);

/**
 * Checks whether `candidateSpec` collides with reserved Gecko/Spaces shortcuts
 * or another Loom shortcut action. Returns `{ conflict: true, reason, conflictWith }`
 * or `null` when valid and conflict-free.
 */
export function findShortcutConflict(candidateSpec, actionId = "", customMap = {}) {
  const canonical = normalizeShortcutSpec(candidateSpec);
  if (!canonical) {
    return {
      conflict: true,
      reason: "invalid",
      conflictWith: "",
    };
  }
  const norm = canonical.toLowerCase();
  if (RESERVED_GECKO_SET.has(norm)) {
    return {
      conflict: true,
      reason: "reserved",
      conflictWith: canonical,
    };
  }
  const map = customMap && typeof customMap === "object" && !Array.isArray(customMap) ? customMap : {};
  for (const def of LOOM_SHORTCUT_DEFS) {
    if (def.id === actionId) {
      continue;
    }
    const rawOther =
      typeof map[def.id] === "string" && map[def.id].trim()
        ? map[def.id]
        : def.defaultSpec;
    const otherCanonical =
      normalizeShortcutSpec(rawOther) || normalizeShortcutSpec(def.defaultSpec);
    if (otherCanonical && otherCanonical.toLowerCase() === norm) {
      return {
        conflict: true,
        reason: "loom",
        conflictWith: def.id,
      };
    }
  }
  return null;
}
