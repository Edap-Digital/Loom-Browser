#!/usr/bin/env python3
"""
Loom Browser Fast omni.ja Patcher & Locale Injector — by Edap Digital

Injects staged multi-locale packs (tr, etc.), Loom overlay UI files, and updated
firefox.js / Tabbrowser.sys.mjs directly into uncompressed (ZIP_STORED) omni.ja
and browser/omni.ja archives so Windows startup stays memory-mapped and blazing
fast (~60 total files, zero .purgecaches penalty).
"""

from __future__ import annotations

import argparse
import os
import sys
import zipfile
from pathlib import Path

OVERLAY_TO_BROWSER_OMNI = {
    "browser/base/content/loom-experience.js": "chrome/browser/content/browser/loom-experience.js",
    "browser/base/content/loom-i18n.mjs": "chrome/browser/content/browser/loom-i18n.mjs",
    "browser/base/content/loom-shortcuts.mjs": "chrome/browser/content/browser/loom-shortcuts.mjs",
    "browser/base/content/loom-newtab.js": "chrome/browser/content/browser/loom-newtab.js",
    "browser/base/content/loom-pack-manager.mjs": "chrome/browser/content/browser/loom-pack-manager.mjs",
    "browser/base/content/loom-page-features-parent.mjs": "chrome/browser/content/browser/loom-page-features-parent.mjs",
    "browser/base/content/loom-page-features-child.mjs": "chrome/browser/content/browser/loom-page-features-child.mjs",
    "browser/branding/unofficial/content/about-logo.svg": "chrome/browser/content/branding/about-logo.svg",
    "browser/components/preferences/loom-studio.mjs": "chrome/browser/content/browser/preferences/loom-studio.mjs",
    "browser/themes/shared/loom-newtab.css": "chrome/browser/skin/classic/browser/loom-newtab.css",
    "browser/themes/shared/loom-preferences.css": "chrome/browser/skin/classic/browser/loom-preferences.css",
    "browser/themes/shared/loom-ui.css": "chrome/browser/skin/classic/browser/loom-ui.css",
}


def update_omni_ja(
    omni_path: Path,
    replacements: dict[str, bytes],
    remove_prefixes: tuple[str, ...] = (),
    manifest_lines: list[str] | None = None,
) -> int:
    """Atomically rewrite omni.ja (ZIP_STORED) with updated/injected entries."""
    if not omni_path.is_file():
        raise FileNotFoundError(f"omni.ja not found: {omni_path}")

    if not replacements and not remove_prefixes and not manifest_lines:
        return 0

    tmp_path = omni_path.with_suffix(".ja.tmp")
    written = 0
    try:
        with zipfile.ZipFile(omni_path, "r") as zin, zipfile.ZipFile(
            tmp_path, "w", compression=zipfile.ZIP_STORED
        ) as zout:
            # Handle chrome.manifest augmentation if requested
            if manifest_lines and "chrome.manifest" in zin.namelist():
                orig_manifest = zin.read("chrome.manifest").decode("utf-8", "replace")
                lines = orig_manifest.splitlines()
                changed_manifest = False
                for ml in manifest_lines:
                    if ml not in lines:
                        lines.append(ml)
                        changed_manifest = True
                if changed_manifest:
                    replacements["chrome.manifest"] = ("\n".join(lines) + "\n").encode("utf-8")

            replace_keys = set(replacements.keys())
            for item in zin.infolist():
                name = item.filename
                if name in replace_keys:
                    continue
                if any(name.startswith(pref) for pref in remove_prefixes):
                    continue
                data = zin.read(name)
                zinfo = zipfile.ZipInfo(name, date_time=item.date_time)
                zinfo.compress_type = zipfile.ZIP_STORED
                zinfo.external_attr = item.external_attr
                zout.writestr(zinfo, data, compress_type=zipfile.ZIP_STORED)

            for name, data in sorted(replacements.items()):
                zinfo = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
                zinfo.compress_type = zipfile.ZIP_STORED
                zout.writestr(zinfo, data, compress_type=zipfile.ZIP_STORED)
                written += 1

        os.replace(tmp_path, omni_path)
    finally:
        if tmp_path.exists():
            try:
                tmp_path.unlink()
            except OSError:
                pass
    return written


def collect_dir_files(base_dir: Path, zip_prefix: str) -> dict[str, bytes]:
    out: dict[str, bytes] = {}
    if not base_dir.is_dir():
        return out
    for p in base_dir.rglob("*"):
        if p.is_file():
            rel = p.relative_to(base_dir).as_posix()
            out[f"{zip_prefix}/{rel}"] = p.read_bytes()
    return out


def remove_purgecaches(target_dir: Path) -> None:
    for rel in (".purgecaches", "browser/.purgecaches"):
        marker = target_dir / rel
        if marker.exists():
            try:
                marker.unlink()
            except OSError:
                pass


def main() -> int:
    ap = argparse.ArgumentParser(description="Patch Loom omni.ja archives cleanly.")
    ap.add_argument("--target", required=True, help="Directory containing omni.ja and browser/omni.ja")
    ap.add_argument("--bin-dir", default="", help="obj-loom/dist/bin directory for staged locales & prefs")
    ap.add_argument("--overlay-dir", default="", help="overlay/ directory for fast UI hot-patching")
    ap.add_argument("--inject-locales", action="store_true", help="Inject staged locales (e.g. tr) + multilocale.txt")
    ap.add_argument("--patch-overlay", action="store_true", help="Patch overlay UI files into browser/omni.ja")
    ap.add_argument("--patch-core", action="store_true", help="Patch firefox.js & Tabbrowser.sys.mjs from bin-dir")
    ap.add_argument("--locales", default="tr", help="Comma-separated extra locales to inject (default: tr)")
    args = ap.parse_args()

    target = Path(args.target)
    gre_omni = target / "omni.ja"
    app_omni = target / "browser" / "omni.ja"
    if not gre_omni.is_file() or not app_omni.is_file():
        print(f"ERROR: omni.ja not found under {target}", file=sys.stderr)
        return 1

    gre_repl: dict[str, bytes] = {}
    app_repl: dict[str, bytes] = {}
    gre_rm: list[str] = []
    app_rm: list[str] = []
    gre_manifests: list[str] = []
    app_manifests: list[str] = []

    bin_dir = Path(args.bin_dir) if args.bin_dir else None
    overlay_dir = Path(args.overlay_dir) if args.overlay_dir else None

    if args.inject_locales:
        if not bin_dir or not bin_dir.is_dir():
            print("ERROR: --bin-dir is required with --inject-locales", file=sys.stderr)
            return 1
        locales = [loc.strip() for loc in args.locales.split(",") if loc.strip() and loc.strip() != "en-US"]
        multi = bin_dir / "res" / "multilocale.txt"
        if multi.is_file():
            gre_repl["res/multilocale.txt"] = multi.read_bytes()
        else:
            gre_repl["res/multilocale.txt"] = (",".join(["en-US"] + locales) + "\n").encode("utf-8")

        for loc in locales:
            gre_rm.extend([f"localization/{loc}/", f"chrome/{loc}/"])
            app_rm.extend([f"localization/{loc}/", f"chrome/{loc}/"])

            gre_repl.update(collect_dir_files(bin_dir / "localization" / loc, f"localization/{loc}"))
            gre_repl.update(collect_dir_files(bin_dir / "chrome" / loc, f"chrome/{loc}"))
            gre_loc_manifest = bin_dir / "chrome" / f"{loc}.manifest"
            if gre_loc_manifest.is_file():
                gre_repl[f"chrome/{loc}.manifest"] = gre_loc_manifest.read_bytes()
                gre_manifests.append(f"manifest chrome/{loc}.manifest")

            app_repl.update(collect_dir_files(bin_dir / "browser" / "localization" / loc, f"localization/{loc}"))
            app_repl.update(collect_dir_files(bin_dir / "browser" / "chrome" / loc, f"chrome/{loc}"))
            app_loc_manifest = bin_dir / "browser" / "chrome" / f"{loc}.manifest"
            if app_loc_manifest.is_file():
                app_repl[f"chrome/{loc}.manifest"] = app_loc_manifest.read_bytes()
                app_manifests.append(f"manifest chrome/{loc}.manifest")

    if args.patch_core and bin_dir and bin_dir.is_dir():
        ff_js = bin_dir / "browser" / "defaults" / "preferences" / "firefox.js"
        if ff_js.is_file():
            app_repl["defaults/preferences/firefox.js"] = ff_js.read_bytes()
        nt_parent = bin_dir / "browser" / "actors" / "AboutNewTabParent.sys.mjs"
        if nt_parent.is_file():
            app_repl["actors/AboutNewTabParent.sys.mjs"] = nt_parent.read_bytes()
        tabs_mjs = bin_dir / "browser" / "chrome" / "browser" / "content" / "browser" / "tabbrowser" / "tabs.mjs"
        if tabs_mjs.is_file():
            app_repl["chrome/browser/content/browser/tabbrowser/tabs.mjs"] = tabs_mjs.read_bytes()
        for rel in (
            "moz-src/browser/components/tabbrowser/Tabbrowser.sys.mjs",
            "modules/AsyncPrefs.sys.mjs",
            "modules/RemotePageAccessManager.sys.mjs",
            "modules/services-sync/engines/addons.sys.mjs",
            "modules/services-sync/engines/prefs.sys.mjs",
            "modules/services-sync/addonutils.sys.mjs",
        ):
            src_mod = bin_dir / rel
            if src_mod.is_file():
                gre_repl[rel] = src_mod.read_bytes()

    if args.patch_overlay:
        if not overlay_dir or not overlay_dir.is_dir():
            print("ERROR: --overlay-dir is required with --patch-overlay", file=sys.stderr)
            return 1
        for src_rel, zip_dst in OVERLAY_TO_BROWSER_OMNI.items():
            src = overlay_dir / src_rel
            if src.is_file():
                app_repl[zip_dst] = src.read_bytes()
        packs_dir = overlay_dir / "browser" / "base" / "content" / "loom-packs"
        if packs_dir.is_dir():
            for p in packs_dir.rglob("*"):
                if p.is_file() and not p.name.endswith((".loompack", ".sha256")):
                    rel = p.relative_to(packs_dir).as_posix()
                    app_repl[f"chrome/browser/content/browser/loom-packs/{rel}"] = p.read_bytes()

    gre_n = update_omni_ja(gre_omni, gre_repl, tuple(gre_rm), gre_manifests)
    app_n = update_omni_ja(app_omni, app_repl, tuple(app_rm), app_manifests)
    remove_purgecaches(target)
    print(f"[Loom omni.ja] Guncellendi: omni.ja (+{gre_n}), browser/omni.ja (+{app_n}), .purgecaches temizlendi.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
