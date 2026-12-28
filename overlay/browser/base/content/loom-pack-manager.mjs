/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/**
 * Loom Texture Pack Manager — by Edap Digital
 *
 * Modular Texture Store & Package Manager for Loom Browser:
 * - Built-in official catalog (chrome://browser/content/loom-packs/catalog.json)
 * - Local .loompack (ZIP) installation into <ProfD>/loom-packs/<pack-id>/
 * - Dynamic manifest, studio-schema, locale (tr/en), theme & accent loading
 * - Live cross-window & New Tab runtime sync via loom.packs.runtime + observer topic
 * - Clean uninstall (pref cleanup, fallback mood/accent, root attribute removal)
 */

const CATALOG_URI = "chrome://browser/content/loom-packs/catalog.json";
const PREF_INSTALLED = "loom.packs.installed";
const PREF_ENABLED = "loom.packs.enabled";
const PREF_RUNTIME = "loom.packs.runtime";
export const PACKS_CHANGED_TOPIC = "loom-packs-changed";

const SAFE_PACK_ID_RE = /^[a-z0-9][a-z0-9._-]{1,63}$/i;

const _manifestCache = new Map();
const _schemaCache = new Map();
const _localeCache = new Map();
let _catalogCache = null;

function getServices() {
  return globalThis.Services || null;
}

function readJsonPref(prefName, fallback) {
  try {
    const svc = getServices();
    if (!svc?.prefs) {
      return fallback;
    }
    const raw = svc.prefs.getStringPref(prefName, "");
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonPref(prefName, value) {
  try {
    const svc = getServices();
    if (!svc?.prefs) {
      return false;
    }
    svc.prefs.setStringPref(prefName, JSON.stringify(value));
    return true;
  } catch (err) {
    console.error(`[LoomPackManager:writeJsonPref:${prefName}]`, err);
    return false;
  }
}

export function resolvePackAssetUri(baseUri, relPath) {
  if (!baseUri || !relPath) {
    return "";
  }
  const cleanRel = String(relPath).replace(/^\/+/, "");
  if (cleanRel.includes("..")) {
    return "";
  }
  const normalizedBase = baseUri.endsWith("/") ? baseUri : `${baseUri}/`;
  return `${normalizedBase}${cleanRel}`;
}

async function fetchJson(uri) {
  const res = await fetch(uri, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} loading ${uri}`);
  }
  return res.json();
}

export async function loadCatalog(force = false) {
  if (_catalogCache && !force) {
    return _catalogCache;
  }
  try {
    const data = await fetchJson(CATALOG_URI);
    const entries = Array.isArray(data?.packs) ? data.packs : [];
    const hydrated = [];
    for (const entry of entries) {
      if (!entry?.id || !entry?.baseUri) {
        continue;
      }
      try {
        const manifestUri = resolvePackAssetUri(
          entry.baseUri,
          entry.manifestPath || "manifest.json"
        );
        const manifest = await fetchJson(manifestUri);
        _manifestCache.set(entry.id, manifest);
        hydrated.push({
          ...entry,
          manifest,
        });
      } catch (err) {
        console.error(`[LoomPackManager:catalog:${entry.id}]`, err);
      }
    }
    _catalogCache = hydrated;
    return hydrated;
  } catch (err) {
    console.error("[LoomPackManager:loadCatalog]", err);
    return [];
  }
}

export function getInstalledRecords() {
  const arr = readJsonPref(PREF_INSTALLED, []);
  return Array.isArray(arr) ? arr.filter(r => r && r.id && r.baseUri) : [];
}

export function getEnabledIds() {
  const arr = readJsonPref(PREF_ENABLED, []);
  return Array.isArray(arr) ? arr.filter(id => typeof id === "string" && id) : [];
}

export function isPackInstalled(packId) {
  return getInstalledRecords().some(r => r.id === packId);
}

export function isPackEnabled(packId) {
  return getEnabledIds().includes(packId);
}

export async function getPackManifest(packId, baseUriOverride = "") {
  if (!packId) {
    return null;
  }
  if (_manifestCache.has(packId)) {
    return _manifestCache.get(packId);
  }
  let baseUri = baseUriOverride;
  if (!baseUri) {
    const rec = getInstalledRecords().find(r => r.id === packId);
    baseUri = rec?.baseUri || "";
  }
  if (!baseUri) {
    const catalog = await loadCatalog();
    const cat = catalog.find(c => c.id === packId);
    if (cat?.manifest) {
      return cat.manifest;
    }
    baseUri = cat?.baseUri || "";
  }
  if (!baseUri) {
    return null;
  }
  try {
    const manifest = await fetchJson(resolvePackAssetUri(baseUri, "manifest.json"));
    _manifestCache.set(packId, manifest);
    return manifest;
  } catch (err) {
    console.error(`[LoomPackManager:getPackManifest:${packId}]`, err);
    return null;
  }
}

export async function getPackStudioSchema(packId) {
  const rec = getInstalledRecords().find(r => r.id === packId);
  if (!rec) {
    return null;
  }
  if (_schemaCache.has(packId)) {
    return _schemaCache.get(packId);
  }
  const manifest = await getPackManifest(packId, rec.baseUri);
  const schemaRel = manifest?.modules?.studio?.schema;
  if (!schemaRel) {
    return null;
  }
  try {
    const schema = await fetchJson(resolvePackAssetUri(rec.baseUri, schemaRel));
    _schemaCache.set(packId, schema);
    return schema;
  } catch (err) {
    console.error(`[LoomPackManager:getPackStudioSchema:${packId}]`, err);
    return null;
  }
}

export async function getPackLocaleDict(packId, locale = "tr") {
  const rec = getInstalledRecords().find(r => r.id === packId);
  let baseUri = rec?.baseUri || "";
  if (!baseUri) {
    const catalog = await loadCatalog();
    baseUri = catalog.find(c => c.id === packId)?.baseUri || "";
  }
  if (!baseUri) {
    return {};
  }
  const manifest = await getPackManifest(packId, baseUri);
  const files = manifest?.locales?.files || {};
  const shortLoc = String(locale || "tr").toLowerCase().startsWith("tr")
    ? "tr"
    : "en";
  const cacheKey = `${packId}:${shortLoc}`;
  if (_localeCache.has(cacheKey)) {
    return _localeCache.get(cacheKey);
  }
  const rel = files[shortLoc] || files[manifest?.locales?.default || "tr"] || files.en;
  if (!rel) {
    return {};
  }
  try {
    const dict = await fetchJson(resolvePackAssetUri(baseUri, rel));
    _localeCache.set(cacheKey, dict || {});
    return dict || {};
  } catch {
    return {};
  }
}

export function pickLocalizedText(val, locale = "tr") {
  if (typeof val === "string") {
    return val;
  }
  if (!val || typeof val !== "object") {
    return "";
  }
  const isTr = String(locale || "").toLowerCase().startsWith("tr");
  if (isTr && typeof val.tr === "string") {
    return val.tr;
  }
  if (!isTr && typeof val.en === "string") {
    return val.en;
  }
  return val.tr || val.en || Object.values(val)[0] || "";
}

function applyPackDefaultPrefs(manifest) {
  const svc = getServices();
  const defaults = manifest?.preferences?.defaults;
  if (!svc?.prefs || !defaults || typeof defaults !== "object") {
    return;
  }
  for (const [prefName, spec] of Object.entries(defaults)) {
    if (!prefName || !spec || typeof spec !== "object") {
      continue;
    }
    try {
      if (svc.prefs.prefHasUserValue(prefName)) {
        continue;
      }
      if (spec.type === "bool") {
        svc.prefs.setBoolPref(prefName, Boolean(spec.default));
      } else if (spec.type === "int") {
        svc.prefs.setIntPref(prefName, Number(spec.default) || 0);
      } else {
        svc.prefs.setStringPref(prefName, String(spec.default ?? ""));
      }
    } catch {}
  }
}

function resetPackMoodAndAccentIfActive(manifest) {
  const svc = getServices();
  if (!svc?.prefs || !manifest) {
    return;
  }
  const packThemeIds = new Set((manifest.themes || []).map(t => t.id));
  const packAccentIds = new Set((manifest.accents || []).map(a => a.id));
  const fallbackMood = manifest.uninstall?.fallbackMood || "obsidian";
  const fallbackAccent = manifest.uninstall?.fallbackAccent || "indigo";

  try {
    const curMood = svc.prefs.getStringPref("loom.ui.mood", "obsidian");
    if (packThemeIds.has(curMood)) {
      svc.prefs.setStringPref("loom.ui.mood", fallbackMood);
    }
  } catch {}
  try {
    const curAccent = svc.prefs.getStringPref("loom.ui.accent", "mono");
    if (packAccentIds.has(curAccent)) {
      svc.prefs.setStringPref("loom.ui.accent", fallbackAccent);
    }
  } catch {}
}

function clearPackPreferences(manifest) {
  const svc = getServices();
  if (!svc?.prefs || !manifest) {
    return;
  }
  const ns = manifest.preferences?.namespace;
  if (ns && typeof ns === "string") {
    try {
      const childList = svc.prefs.getChildList(ns);
      for (const p of childList) {
        try {
          if (svc.prefs.prefHasUserValue(p)) {
            svc.prefs.clearUserPref(p);
          }
        } catch {}
      }
    } catch {}
  }
  const defaults = manifest.preferences?.defaults || {};
  for (const prefName of Object.keys(defaults)) {
    try {
      if (svc.prefs.prefHasUserValue(prefName)) {
        svc.prefs.clearUserPref(prefName);
      }
    } catch {}
  }
}

export async function rebuildRuntimeSnapshot() {
  const installed = getInstalledRecords();
  const enabledSet = new Set(getEnabledIds());
  const activePacks = [];

  for (const rec of installed) {
    if (!enabledSet.has(rec.id)) {
      continue;
    }
    const manifest = await getPackManifest(rec.id, rec.baseUri);
    if (!manifest) {
      continue;
    }
    const resolveList = list =>
      (Array.isArray(list) ? list : [])
        .map(rel => resolvePackAssetUri(rec.baseUri, rel))
        .filter(Boolean);

    activePacks.push({
      id: rec.id,
      version: manifest.version || rec.version || "1.0.0",
      baseUri: rec.baseUri,
      themes: Array.isArray(manifest.themes) ? manifest.themes : [],
      accents: Array.isArray(manifest.accents) ? manifest.accents : [],
      styles: {
        chrome: resolveList(manifest.styles?.chrome),
        newtab: resolveList(manifest.styles?.newtab),
        studio: resolveList(manifest.styles?.studio),
      },
      modules: {
        chrome: manifest.modules?.chrome
          ? {
              ...manifest.modules.chrome,
              entryUri: resolvePackAssetUri(rec.baseUri, manifest.modules.chrome.entry),
            }
          : null,
        newtab: manifest.modules?.newtab
          ? {
              ...manifest.modules.newtab,
              entryUri: resolvePackAssetUri(rec.baseUri, manifest.modules.newtab.entry),
            }
          : null,
        studio: manifest.modules?.studio
          ? {
              ...manifest.modules.studio,
              schemaUri: resolvePackAssetUri(rec.baseUri, manifest.modules.studio.schema),
            }
          : null,
      },
      preferences: manifest.preferences || {},
      uninstall: manifest.uninstall || {},
    });
  }

  writeJsonPref(PREF_RUNTIME, { version: 1, packs: activePacks });
  return activePacks;
}

export function getRuntimeSnapshot() {
  const snap = readJsonPref(PREF_RUNTIME, null);
  if (snap && Array.isArray(snap.packs)) {
    return snap.packs;
  }
  return [];
}

export function getDynamicThemes() {
  const out = [];
  for (const pack of getRuntimeSnapshot()) {
    for (const th of pack.themes || []) {
      if (th?.id) {
        out.push({ ...th, packId: pack.id });
      }
    }
  }
  return out;
}

export function getDynamicAccents() {
  const out = [];
  for (const pack of getRuntimeSnapshot()) {
    for (const ac of pack.accents || []) {
      if (ac?.id) {
        out.push({ ...ac, packId: pack.id });
      }
    }
  }
  return out;
}

function notifyPacksChanged(detail) {
  try {
    const svc = getServices();
    if (svc?.obs) {
      svc.obs.notifyObservers(null, PACKS_CHANGED_TOPIC, JSON.stringify(detail));
    }
  } catch {}
}

export async function installBuiltinPack(packId) {
  const catalog = await loadCatalog();
  const entry = catalog.find(c => c.id === packId);
  if (!entry || !entry.manifest) {
    throw new Error(`Catalog pack not found: ${packId}`);
  }
  const installed = getInstalledRecords().filter(r => r.id !== packId);
  installed.push({
    id: packId,
    source: "builtin",
    baseUri: entry.baseUri,
    version: entry.manifest.version || "1.0.0",
    installedAt: Date.now(),
  });
  writeJsonPref(PREF_INSTALLED, installed);

  applyPackDefaultPrefs(entry.manifest);

  const enabled = new Set(getEnabledIds());
  enabled.add(packId);
  writeJsonPref(PREF_ENABLED, Array.from(enabled));

  await rebuildRuntimeSnapshot();
  notifyPacksChanged({ action: "install", packId });
  return entry.manifest;
}

export async function enablePack(packId) {
  const rec = getInstalledRecords().find(r => r.id === packId);
  if (!rec) {
    return installBuiltinPack(packId);
  }
  const manifest = await getPackManifest(packId, rec.baseUri);
  if (manifest) {
    applyPackDefaultPrefs(manifest);
  }
  const enabled = new Set(getEnabledIds());
  enabled.add(packId);
  writeJsonPref(PREF_ENABLED, Array.from(enabled));

  await rebuildRuntimeSnapshot();
  notifyPacksChanged({ action: "enable", packId });
  return manifest;
}

export async function disablePack(packId) {
  const rec = getInstalledRecords().find(r => r.id === packId);
  const manifest = rec ? await getPackManifest(packId, rec.baseUri) : null;
  const enabled = getEnabledIds().filter(id => id !== packId);
  writeJsonPref(PREF_ENABLED, enabled);

  if (manifest) {
    resetPackMoodAndAccentIfActive(manifest);
  }

  await rebuildRuntimeSnapshot();
  notifyPacksChanged({
    action: "disable",
    packId,
    removeRootAttributes: manifest?.uninstall?.removeRootAttributes || [],
  });
}

export async function uninstallPack(packId) {
  const rec = getInstalledRecords().find(r => r.id === packId);
  const manifest = rec ? await getPackManifest(packId, rec.baseUri) : null;

  writeJsonPref(
    PREF_ENABLED,
    getEnabledIds().filter(id => id !== packId)
  );
  writeJsonPref(
    PREF_INSTALLED,
    getInstalledRecords().filter(r => r.id !== packId)
  );

  if (manifest) {
    resetPackMoodAndAccentIfActive(manifest);
    if (manifest.uninstall?.clearScopedPrefs !== false) {
      clearPackPreferences(manifest);
    }
  }

  // Delete extracted local pack folder from <ProfD>/loom-packs/<packId>
  if (rec?.source === "local") {
    try {
      const svc = getServices();
      const dir = svc?.dirsvc?.get("ProfD", Ci.nsIFile);
      if (dir) {
        dir.append("loom-packs");
        dir.append(packId);
        if (dir.exists()) {
          dir.remove(true);
        }
      }
    } catch (err) {
      console.error(`[LoomPackManager:removeLocalDir:${packId}]`, err);
    }
  }

  _manifestCache.delete(packId);
  _schemaCache.delete(packId);
  for (const k of Array.from(_localeCache.keys())) {
    if (k.startsWith(`${packId}:`)) {
      _localeCache.delete(k);
    }
  }

  await rebuildRuntimeSnapshot();
  notifyPacksChanged({
    action: "uninstall",
    packId,
    removeRootAttributes: manifest?.uninstall?.removeRootAttributes || [],
  });
}

export async function installLocalLoompackFile(nsIFile) {
  const svc = getServices();
  if (!svc?.dirsvc || !nsIFile || !nsIFile.exists()) {
    throw new Error("Invalid .loompack file");
  }

  const zipReader = Cc["@mozilla.org/libjar/zip-reader;1"].createInstance(
    Ci.nsIZipReader
  );
  zipReader.open(nsIFile);

  try {
    // Locate manifest.json (at root or inside a single top-level folder)
    let manifestEntry = "";
    let prefix = "";
    if (zipReader.hasEntry("manifest.json")) {
      manifestEntry = "manifest.json";
    } else {
      const entries = zipReader.findEntries("*/manifest.json");
      while (entries.hasMore()) {
        const candidate = entries.getNext();
        if (candidate.split("/").length === 2) {
          manifestEntry = candidate;
          prefix = candidate.slice(0, candidate.length - "manifest.json".length);
          break;
        }
      }
    }
    if (!manifestEntry) {
      throw new Error("manifest.json not found in .loompack archive");
    }

    // Read & parse manifest.json
    const stream = zipReader.getInputStream(manifestEntry);
    const converter = Cc[
      "@mozilla.org/intl/converter-input-stream;1"
    ].createInstance(Ci.nsIConverterInputStream);
    converter.init(stream, "UTF-8", 8192, 0);
    let rawManifest = "";
    const out = {};
    while (converter.readString(8192, out) !== 0) {
      rawManifest += out.value;
    }
    converter.close();
    stream.close();

    const manifest = JSON.parse(rawManifest);
    const packId = String(manifest?.id || "").trim();
    if (!SAFE_PACK_ID_RE.test(packId)) {
      throw new Error(`Invalid pack id in manifest.json: ${packId}`);
    }

    const targetDir = svc.dirsvc.get("ProfD", Ci.nsIFile);
    targetDir.append("loom-packs");
    if (!targetDir.exists()) {
      targetDir.create(Ci.nsIFile.DIRECTORY_TYPE, 0o755);
    }
    targetDir.append(packId);
    if (targetDir.exists()) {
      targetDir.remove(true);
    }
    targetDir.create(Ci.nsIFile.DIRECTORY_TYPE, 0o755);

    // Extract safely (blocking Zip-Slip)
    const allEntries = zipReader.findEntries("*");
    while (allEntries.hasMore()) {
      const entryName = allEntries.getNext();
      if (entryName.endsWith("/")) {
        continue;
      }
      let rel = entryName;
      if (prefix && rel.startsWith(prefix)) {
        rel = rel.slice(prefix.length);
      }
      const parts = rel.split("/").filter(Boolean);
      if (
        !parts.length ||
        parts.some(p => p === "." || p === ".." || p.includes("\\") || p.includes(":"))
      ) {
        continue;
      }
      const destFile = targetDir.clone();
      for (let i = 0; i < parts.length; i++) {
        destFile.append(parts[i]);
        if (i < parts.length - 1 && !destFile.exists()) {
          destFile.create(Ci.nsIFile.DIRECTORY_TYPE, 0o755);
        }
      }
      zipReader.extract(entryName, destFile);
    }

    const baseUri = svc.io.newFileURI(targetDir).spec;
    const normalizedBase = baseUri.endsWith("/") ? baseUri : `${baseUri}/`;

    _manifestCache.set(packId, manifest);
    _schemaCache.delete(packId);

    const installed = getInstalledRecords().filter(r => r.id !== packId);
    installed.push({
      id: packId,
      source: "local",
      baseUri: normalizedBase,
      version: manifest.version || "1.0.0",
      installedAt: Date.now(),
    });
    writeJsonPref(PREF_INSTALLED, installed);

    applyPackDefaultPrefs(manifest);

    const enabled = new Set(getEnabledIds());
    enabled.add(packId);
    writeJsonPref(PREF_ENABLED, Array.from(enabled));

    await rebuildRuntimeSnapshot();
    notifyPacksChanged({ action: "install", packId });
    return manifest;
  } finally {
    try {
      zipReader.close();
    } catch {}
  }
}

export async function pickAndInstallLocalPack(win) {
  const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
  fp.init(win.browsingContext, "Loom Texture Pack (.loompack)", Ci.nsIFilePicker.modeOpen);
  fp.appendFilter("Loom Texture Pack (*.loompack, *.zip)", "*.loompack; *.zip");
  const rv = await new Promise(resolve => fp.open(resolve));
  if (rv !== Ci.nsIFilePicker.returnOK || !fp.file) {
    return null;
  }
  return installLocalLoompackFile(fp.file);
}
