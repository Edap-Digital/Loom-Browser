#!/usr/bin/env python3
"""
Loom Browser Multi-Locale Stager — by Edap Digital

Stages Mozilla upstream l10n packs (e.g. tr, de, fr) plus Loom custom
Fluent/properties overrides from overlay-l10n/<locale>/ directly into
obj-loom/dist/bin/, working identically on Linux and Windows artifact builds.
"""

from __future__ import annotations

import argparse
import os
import re
import shutil
import stat
import sys
from pathlib import Path

FLUENT_ID_RE = re.compile(r"^([a-zA-Z-][a-zA-Z0-9_-]*)\s*=")


def parse_fluent_ids(text: str) -> set[str]:
    ids: set[str] = set()
    for line in text.splitlines():
        m = FLUENT_ID_RE.match(line)
        if m:
            ids.add(m.group(1))
    return ids


def merge_fluent_override(base_text: str, override_text: str) -> str:
    """Replace any Fluent message/term blocks whose ID appears in override_text."""
    override_ids = parse_fluent_ids(override_text)
    if not override_ids:
        return base_text

    out_lines: list[str] = []
    skipping = False
    for line in base_text.splitlines(keepends=True):
        m = FLUENT_ID_RE.match(line)
        if m:
            skipping = m.group(1) in override_ids
        elif skipping:
            # Indented lines or blank lines immediately inside a multiline message belong to it;
            # top-level comments (#) or new entries end the skipped block.
            if line.startswith("#") or (line.strip() and not line[0].isspace()):
                skipping = False
        if not skipping:
            out_lines.append(line)

    merged = "".join(out_lines).rstrip() + "\n\n" + override_text.strip() + "\n"
    return merged


def resolve_upstream_candidates(
    en_file: Path,
    bucket: str,
    rel_from_en: Path,
    firefox_dir: Path,
) -> list[Path]:
    """Return candidate relative paths inside .l10n-upstream/<locale>/."""
    candidates: list[Path] = []

    # Strategy A: symlink pointing into firefox/ (Linux dev builds)
    if en_file.is_symlink():
        try:
            target = en_file.resolve()
            rel_ff = target.relative_to(firefox_dir.resolve())
            parts = list(rel_ff.parts)
            # Strip /locales/en-US/ anywhere in path
            for i in range(len(parts) - 1):
                if parts[i] == "locales" and parts[i + 1] == "en-US":
                    mapped = parts[:i] + parts[i + 2 :]
                    # Branding lives under browser/branding/official/ in firefox-l10n
                    if len(mapped) >= 3 and mapped[0] == "browser" and mapped[1] == "branding":
                        mapped[2] = "official"
                    candidates.append(Path(*mapped))
                    break
        except ValueError:
            pass

    # Strategy B: deterministic path mapping (Windows / copied files / artifact builds)
    p = rel_from_en.as_posix()
    if bucket == "gre-l10n":
        if p.startswith("toolkit/"):
            candidates.append(Path("toolkit") / rel_from_en)
        elif p.startswith("crashreporter/") or p.startswith("services/"):
            candidates.append(Path("toolkit") / rel_from_en)
        elif p.startswith("dom/"):
            candidates.append(Path("dom") / rel_from_en)
        elif p.startswith("netwerk/"):
            candidates.append(Path("netwerk") / rel_from_en)
        elif p.startswith("security/"):
            candidates.append(Path("security/manager") / rel_from_en)
    elif bucket == "app-l10n":
        if p.startswith("branding/"):
            candidates.append(Path("browser/branding/official") / rel_from_en.relative_to("branding"))
        elif p.startswith("browser/"):
            candidates.append(Path("browser") / rel_from_en)
        elif p.startswith("devtools/"):
            candidates.append(rel_from_en)
    elif bucket == "gre-chrome":
        # rel_from_en starts with locale/en-US/...
        parts = rel_from_en.parts
        if len(parts) >= 3 and parts[0] == "locale" and parts[1] == "en-US":
            sub = Path(*parts[2:])
            sub_posix = sub.as_posix()
            if sub_posix.startswith("necko/"):
                candidates.append(Path("netwerk") / sub.relative_to("necko"))
            elif sub_posix.startswith("pipnss/") or sub_posix.startswith("pippki/"):
                candidates.append(Path("security/manager/chrome") / sub)
            elif sub_posix.startswith("global/"):
                inner = sub.relative_to("global")
                candidates.append(Path("toolkit/chrome/global") / inner)
                candidates.append(Path("dom/chrome") / inner)
                candidates.append(Path("dom/chrome/layout") / inner)
            else:
                candidates.append(Path("toolkit/chrome") / sub)
    elif bucket == "app-chrome":
        # rel_from_en starts with locale/...
        parts = rel_from_en.parts
        if len(parts) >= 2 and parts[0] == "locale":
            sub = Path(*parts[1:])
            sub_posix = sub.as_posix()
            if sub_posix.startswith("branding/"):
                candidates.append(Path("browser/branding/official") / sub.relative_to("branding"))
            elif sub_posix.startswith("browser/"):
                inner = sub.relative_to("browser")
                candidates.append(Path("browser/chrome/browser") / inner)
                candidates.append(Path("browser/chrome/overrides") / inner)
            elif sub_posix.startswith("en-US/devtools/"):
                candidates.append(Path("devtools") / sub.relative_to("en-US/devtools"))

    # Deduplicate while preserving order
    seen: set[Path] = set()
    uniq: list[Path] = []
    for c in candidates:
        if c not in seen:
            seen.add(c)
            uniq.append(c)
    return uniq


def _rmtree_safe(path: Path) -> None:
    def _on_err(func, p, _exc_info):
        try:
            os.chmod(p, stat.S_IWRITE | stat.S_IREAD)
            func(p)
        except OSError:
            pass

    shutil.rmtree(path, onerror=_on_err)


def copy_file_clean(src: Path, dst: Path) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.exists() or dst.is_symlink():
        try:
            dst.unlink()
        except PermissionError:
            os.chmod(dst, stat.S_IWRITE | stat.S_IREAD)
            dst.unlink()
    shutil.copyfile(src, dst)


def stage_tree(
    en_root: Path,
    dst_root: Path,
    bucket: str,
    locale: str,
    upstream_loc_dir: Path,
    firefox_dir: Path,
) -> tuple[int, int]:
    """Mirror en_root -> dst_root substituting upstream localized files when available."""
    if not en_root.exists():
        return (0, 0)

    if dst_root.exists():
        _rmtree_safe(dst_root)

    localized_count = 0
    fallback_count = 0

    for root, _, files in os.walk(en_root):
        root_path = Path(root)
        for fname in files:
            en_file = root_path / fname
            rel_from_en = en_file.relative_to(en_root)

            # Replace /locale/en-US/ with /locale/<locale>/ in chrome trees
            dst_parts = list(rel_from_en.parts)
            if len(dst_parts) >= 2 and dst_parts[0] == "locale" and dst_parts[1] == "en-US":
                dst_parts[1] = locale
            dst_file = dst_root / Path(*dst_parts)

            chosen = None
            for cand in resolve_upstream_candidates(en_file, bucket, rel_from_en, firefox_dir):
                full_cand = upstream_loc_dir / cand
                if full_cand.is_file():
                    chosen = full_cand
                    break

            if chosen is not None:
                copy_file_clean(chosen, dst_file)
                localized_count += 1
            else:
                copy_file_clean(en_file, dst_file)
                fallback_count += 1

    return (localized_count, fallback_count)


def apply_loom_overrides(locale: str, overlay_loc_dir: Path, dist_bin: Path) -> int:
    """Apply overlay-l10n/<locale>/ files and .override.ftl patches onto dist/bin."""
    if not overlay_loc_dir.exists():
        return 0

    applied = 0
    prefix_map = [
        (Path("localization"), dist_bin / "localization" / locale),
        (Path("browser/localization"), dist_bin / "browser/localization" / locale),
        (Path("chrome"), dist_bin / "chrome" / locale),
        (Path("browser/chrome"), dist_bin / "browser/chrome" / locale),
    ]

    for root, _, files in os.walk(overlay_loc_dir):
        root_path = Path(root)
        for fname in files:
            src_file = root_path / fname
            rel = src_file.relative_to(overlay_loc_dir)

            target_base = None
            sub_rel = None
            for src_prefix, dst_base in prefix_map:
                try:
                    sub_rel = rel.relative_to(src_prefix)
                    target_base = dst_base
                    break
                except ValueError:
                    continue

            if target_base is None or sub_rel is None:
                continue

            if fname.endswith(".override.ftl"):
                real_name = fname[: -len(".override.ftl")] + ".ftl"
                dst_file = target_base / sub_rel.with_name(real_name)
                override_text = src_file.read_text(encoding="utf-8")
                base_text = dst_file.read_text(encoding="utf-8") if dst_file.exists() else ""
                dst_file.parent.mkdir(parents=True, exist_ok=True)
                dst_file.write_text(
                    merge_fluent_override(base_text, override_text),
                    encoding="utf-8",
                    newline="\n",
                )
            else:
                dst_file = target_base / sub_rel
                copy_file_clean(src_file, dst_file)

            applied += 1

    return applied


def register_chrome_manifest(base_dir: Path, locale: str) -> None:
    en_manifest = base_dir / "chrome" / "en-US.manifest"
    loc_manifest = base_dir / "chrome" / f"{locale}.manifest"
    root_manifest = base_dir / "chrome.manifest"

    if en_manifest.is_file():
        content = en_manifest.read_text(encoding="utf-8")
        loc_content = content.replace("en-US", locale)
        loc_manifest.write_text(loc_content, encoding="utf-8", newline="\n")

    if root_manifest.is_file():
        entry = f"manifest chrome/{locale}.manifest"
        lines = root_manifest.read_text(encoding="utf-8").splitlines()
        if entry not in lines:
            lines.append(entry)
            root_manifest.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")


def update_multilocale(obj_dir: Path, dist_bin: Path, locales: list[str]) -> None:
    all_locales = ["en-US"] + [loc for loc in locales if loc != "en-US"]
    payload = ",".join(all_locales) + "\n"

    tk_multi = obj_dir / "toolkit" / "locales" / "multilocale.txt"
    if tk_multi.parent.exists():
        tk_multi.write_text(payload, encoding="utf-8", newline="\n")

    res_multi = dist_bin / "res" / "multilocale.txt"
    if res_multi.parent.exists():
        # If it is a symlink to toolkit/locales/multilocale.txt, it's already updated;
        # otherwise write directly (e.g. Windows copy builds).
        if not res_multi.is_symlink():
            res_multi.write_text(payload, encoding="utf-8", newline="\n")


def main() -> int:
    parser = argparse.ArgumentParser(description="Stage Loom Browser locales into obj-loom/dist/bin.")
    parser.add_argument("--repo-root", required=True)
    parser.add_argument("--obj-dir", required=True)
    parser.add_argument("--l10n-root", required=True)
    parser.add_argument("--overlay-root", required=True)
    parser.add_argument("--locales", required=True, help="Comma-separated locale codes, e.g. tr")
    args = parser.parse_args()

    repo_root = Path(args.repo_root)
    firefox_dir = repo_root / "firefox"
    obj_dir = Path(args.obj_dir)
    dist_bin = obj_dir / "dist" / "bin"
    l10n_root = Path(args.l10n_root)
    overlay_root = Path(args.overlay_root)
    locales = [loc.strip() for loc in args.locales.split(",") if loc.strip()]

    if not dist_bin.exists():
        print(f"Hata: {dist_bin} bulunamadı. Önce tarayıcıyı bir kez derleyin (./mach build).", file=sys.stderr)
        return 1

    staged_locales: list[str] = []
    for loc in locales:
        upstream_loc_dir = l10n_root / loc
        if not upstream_loc_dir.exists():
            print(f"Uyarı: {upstream_loc_dir} bulunamadı, {loc} atlandı.", file=sys.stderr)
            continue

        c1 = stage_tree(
            dist_bin / "localization" / "en-US",
            dist_bin / "localization" / loc,
            "gre-l10n",
            loc,
            upstream_loc_dir,
            firefox_dir,
        )
        c2 = stage_tree(
            dist_bin / "browser" / "localization" / "en-US",
            dist_bin / "browser" / "localization" / loc,
            "app-l10n",
            loc,
            upstream_loc_dir,
            firefox_dir,
        )
        c3 = stage_tree(
            dist_bin / "chrome" / "en-US",
            dist_bin / "chrome" / loc,
            "gre-chrome",
            loc,
            upstream_loc_dir,
            firefox_dir,
        )
        c4 = stage_tree(
            dist_bin / "browser" / "chrome" / "en-US",
            dist_bin / "browser" / "chrome" / loc,
            "app-chrome",
            loc,
            upstream_loc_dir,
            firefox_dir,
        )

        ov_count = apply_loom_overrides(loc, overlay_root / loc, dist_bin)
        register_chrome_manifest(dist_bin, loc)
        register_chrome_manifest(dist_bin / "browser", loc)
        staged_locales.append(loc)

        total_loc = c1[0] + c2[0] + c3[0] + c4[0]
        total_fb = c1[1] + c2[1] + c3[1] + c4[1]
        print(
            f"[Loom i18n] '{loc}' kuruldu: {total_loc} çevrilmiş dosya, "
            f"{total_fb} en-US yedeği, {ov_count} Loom özel geçersiz kılma."
        )

    if staged_locales:
        update_multilocale(obj_dir, dist_bin, staged_locales)
        print(f"[Loom i18n] multilocale.txt güncellendi: en-US,{','.join(staged_locales)}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
