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

if [[ -f "$ROOT_DIR/mozconfig" ]]; then
  cp "$ROOT_DIR/mozconfig" "$FIREFOX_DIR/mozconfig"
fi

# 1. Apply clean unified patch onto upstream Gecko files (idempotent check)
if [[ -s "$PATCH_FILE" ]]; then
  if git -C "$FIREFOX_DIR" apply --reverse --check "$PATCH_FILE" >/dev/null 2>&1; then
    echo "Loom yaması (patches/loom.patch) zaten uygulanmış."
  else
    git -C "$FIREFOX_DIR" apply --3way "$PATCH_FILE"
    echo "Loom yaması (patches/loom.patch) uygulandı."
  fi
fi

# 2. Copy all Loom-specific files from overlay/
cp -a "$OVERLAY_DIR"/. "$FIREFOX_DIR"/

# 3. Render Loom PNG branding icons from about-logo.svg if ImageMagick is available
SVG="$FIREFOX_DIR/browser/branding/unofficial/content/about-logo.svg"
if command -v magick >/dev/null 2>&1 && [[ -f "$SVG" ]]; then
  magick -background none -density 384 "$SVG" -resize 192x192 "PNG32:$FIREFOX_DIR/browser/branding/unofficial/content/about-logo.png"
  magick -background none -density 512 "$SVG" -resize 384x384 "PNG32:$FIREFOX_DIR/browser/branding/unofficial/content/about-logo@2x.png"
  magick -background "#0b0d14" -density 384 "$SVG" -resize 168x168 -gravity center -extent 300x236 "PNG24:$FIREFOX_DIR/browser/branding/unofficial/content/about.png"
  for s in 16 22 24 32 48 64 128 256; do
    magick -background none -density 384 "$SVG" -resize "${s}x${s}" "PNG32:$FIREFOX_DIR/browser/branding/unofficial/default${s}.png"
  done
  echo "Loom PNG marka ikonları about-logo.svg üzerinden üretildi."
else
  echo "Not: ImageMagick (magick) kurulu değil; PNG ikon üretimi atlandı."
fi

echo "Loom dosyaları firefox/ üzerine uygulandı."
echo "Hızlı derleme için: cd firefox && \$(uv python find 3.12) ./mach build faster"
