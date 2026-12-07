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

# 3. Render Loom PNG & Windows ICO branding icons from about-logo.svg if ImageMagick is available
BRAND_DIR="$FIREFOX_DIR/browser/branding/unofficial"
SVG="$BRAND_DIR/content/about-logo.svg"
if command -v magick >/dev/null 2>&1 && [[ -f "$SVG" ]]; then
  magick -background none -density 384 "$SVG" -resize 192x192 "PNG32:$BRAND_DIR/content/about-logo.png"
  magick -background none -density 512 "$SVG" -resize 384x384 "PNG32:$BRAND_DIR/content/about-logo@2x.png"
  magick -background "#0b0c0f" -density 384 "$SVG" -resize 168x168 -gravity center -extent 300x236 "PNG24:$BRAND_DIR/content/about.png"
  TMP_PRIV="$(mktemp --suffix=.svg 2>/dev/null || echo "/tmp/loom-priv-$$.svg")"
  trap 'rm -f "${TMP_PRIV:-}"' EXIT
  sed 's/#d3bfa7/#adb5e2/g; s/#16171c/#15141e/g' "$SVG" > "$TMP_PRIV"
  magick -background none -density 384 "$TMP_PRIV" -resize 192x192 "PNG32:$BRAND_DIR/content/about-logo-private.png"
  magick -background none -density 512 "$TMP_PRIV" -resize 384x384 "PNG32:$BRAND_DIR/content/about-logo-private@2x.png"
  rm -f "$TMP_PRIV"
  for s in 16 22 24 32 48 64 128 256; do
    magick -background none -density 384 "$SVG" -resize "${s}x${s}" "PNG32:$BRAND_DIR/default${s}.png"
  done
  magick -background none -density 384 "$SVG" -resize 70x70 "PNG32:$BRAND_DIR/VisualElements_70.png"
  magick -background none -density 384 "$SVG" -resize 150x150 "PNG32:$BRAND_DIR/VisualElements_150.png"
  PY_ICO="$(command -v python3 || command -v python || true)"
  if [[ -n "$PY_ICO" ]]; then
    "$PY_ICO" - "$BRAND_DIR" <<'PYEOF'
import struct, sys, pathlib
brand = pathlib.Path(sys.argv[1])
sizes = [16, 24, 32, 48, 64, 128, 256]
images = [(s, (brand / f"default{s}.png").read_bytes()) for s in sizes]
header = struct.pack("<HHH", 0, 1, len(images))
offset = 6 + 16 * len(images)
entries, body = bytearray(), bytearray()
for s, data in images:
    dim = 0 if s >= 256 else s
    entries += struct.pack("<BBBBHHII", dim, dim, 0, 0, 1, 32, len(data), offset)
    body += data
    offset += len(data)
ico = header + bytes(entries) + bytes(body)
(brand / "firefox.ico").write_bytes(ico)
(brand / "firefox64.ico").write_bytes(ico)
PYEOF
  fi
  echo "Loom PNG ve ICO marka ikonları about-logo.svg üzerinden üretildi."
else
  echo "Not: ImageMagick (magick) kurulu değil; PNG/ICO ikon üretimi atlandı."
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
