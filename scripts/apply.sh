#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FIREFOX_DIR="$ROOT_DIR/firefox"
OVERLAY_DIR="$ROOT_DIR/overlay"
PATCH_FILE="$ROOT_DIR/patches/loom.patch"

if [[ ! -d "$FIREFOX_DIR" ]]; then
  echo "Hata: $FIREFOX_DIR bulunamadı. Önce ./scripts/setup.sh çalıştırın." >&2
  exit 1
fi

# Preserve local artifact-build opt-in if already enabled or requested via --artifact
KEEP_ARTIFACT=false
for arg in "$@"; do
  if [[ "$arg" == "--artifact" ]]; then
    KEEP_ARTIFACT=true
  fi
done
if [[ -f "$FIREFOX_DIR/mozconfig" ]] && grep -q -- "--enable-artifact-builds" "$FIREFOX_DIR/mozconfig"; then
  KEEP_ARTIFACT=true
fi

if [[ -f "$ROOT_DIR/mozconfig" ]]; then
  if [[ "$KEEP_ARTIFACT" == true ]]; then
    # Artifact builds download prebuilt firefox/firefox.exe and disallow C++ compiler flags
    grep -Ev -- "--enable-optimize|MOZ_APP_NAME=" "$ROOT_DIR/mozconfig" > "$FIREFOX_DIR/mozconfig"
    echo "ac_add_options --enable-artifact-builds" >> "$FIREFOX_DIR/mozconfig"
    echo "Not: Artifact build modu (hızlı arayüz derlemesi) korundu."
  else
    cp "$ROOT_DIR/mozconfig" "$FIREFOX_DIR/mozconfig"
  fi
fi

# 1. Apply clean unified patch onto upstream Gecko files (idempotent & update-safe)
if [[ -s "$PATCH_FILE" ]]; then
  if git -C "$FIREFOX_DIR" apply --reverse --check "$PATCH_FILE" >/dev/null 2>&1; then
    echo "Loom yaması (patches/loom.patch) zaten güncel."
  else
    # If an older Loom patch is currently applied to tracked upstream files,
    # reset tracked files cleanly (staged and unstaged) before applying the new patch.
    if ! git -C "$FIREFOX_DIR" diff HEAD --quiet; then
      echo "Eski Loom yaması temizlenip güncel yama uygulanıyor..."
      git -C "$FIREFOX_DIR" checkout HEAD -- .
    fi
    git -C "$FIREFOX_DIR" apply --3way "$PATCH_FILE"
    echo "Loom yaması (patches/loom.patch) uygulandı."
  fi
fi

# 2. Copy all Loom-specific files from overlay/
cp -a "$OVERLAY_DIR"/. "$FIREFOX_DIR"/

# 3. Render Loom PNG & Windows ICO branding icons (magick -> QtSvg -> zero-dep pure-Python fallback)
BRAND_DIR="$FIREFOX_DIR/browser/branding/unofficial"
SVG="$BRAND_DIR/content/about-logo.svg"
PY_ICO="$(command -v python3 || command -v python || true)"
if [[ -n "$PY_ICO" && -f "$ROOT_DIR/scripts/generate_icons.py" && -f "$SVG" ]]; then
  "$PY_ICO" "$ROOT_DIR/scripts/generate_icons.py" "$BRAND_DIR" --svg "$SVG"
else
  echo "Not: Python 3 veya generate_icons.py bulunamadı; PNG/ICO ikon üretimi atlandı."
fi

echo "Loom dosyaları firefox/ üzerine uygulandı."
case "$(uname -s 2>/dev/null || echo "")" in
  MINGW*|MSYS*|CYGWIN*)
    echo "Hızlı derleme + dil paketi için: cd firefox && ./mach build faster && ../scripts/install-locales.sh && ./mach run"
    ;;
  *)
    echo "Hızlı derleme + dil paketi için: cd firefox && \$(uv python find 3.12) ./mach build faster && ../scripts/install-locales.sh"
    ;;
esac
