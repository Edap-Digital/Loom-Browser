#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FIREFOX_DIR="$ROOT_DIR/firefox"
OVERLAY_DIR="$ROOT_DIR/overlay"
PATCH_DIR="$ROOT_DIR/patches"

if [[ ! -d "$FIREFOX_DIR/.git" ]]; then
  echo "Hata: $FIREFOX_DIR bulunamadı." >&2
  exit 1
fi

rm -rf "$OVERLAY_DIR"
mkdir -p "$OVERLAY_DIR" "$PATCH_DIR"

# Export mozconfig only from full builds (don't overwrite root mozconfig from artifact-mode machines)
if [[ -f "$FIREFOX_DIR/mozconfig" ]] && ! grep -q -- "--enable-artifact-builds" "$FIREFOX_DIR/mozconfig"; then
  cp "$FIREFOX_DIR/mozconfig" "$ROOT_DIR/mozconfig"
fi

# Record exact upstream base commit (full 40-char SHA required by GitHub shallow fetch)
BASE_COMMIT="$(git -C "$FIREFOX_DIR" rev-parse HEAD)"
cat > "$ROOT_DIR/gecko.env" <<EOF
GECKO_REPO="https://github.com/mozilla-firefox/firefox.git"
GECKO_COMMIT="$BASE_COMMIT"
EOF

# Export clean text-only unified patch for tracked upstream Gecko files (including staged edits, excluding newly added Loom files)
# (about-logo.svg is overlaid directly and PNG/ICO icons are rendered from it during apply.sh)
git -C "$FIREFOX_DIR" diff HEAD --diff-filter=a -- . ':(exclude)*.png' ':(exclude)*.ico' ':(exclude)browser/branding/unofficial/content/about-logo.svg' > "$PATCH_DIR/loom.patch"

# Copy all newly created Loom source files (both untracked and staged-added) into overlay/
while IFS= read -r relpath; do
  [[ -z "$relpath" ]] && continue
  [[ "$relpath" == "mozconfig" ]] && continue
  if [[ -f "$FIREFOX_DIR/$relpath" ]]; then
    mkdir -p "$OVERLAY_DIR/$(dirname "$relpath")"
    cp -a "$FIREFOX_DIR/$relpath" "$OVERLAY_DIR/$relpath"
  fi
done < <({
  git -C "$FIREFOX_DIR" ls-files --others --exclude-standard
  git -C "$FIREFOX_DIR" diff --name-only --diff-filter=A HEAD
} | sort -u)

# Also keep canonical Loom branding SVG directly in overlay for packaging/docs
mkdir -p "$OVERLAY_DIR/browser/branding/unofficial/content"
cp -a "$FIREFOX_DIR/browser/branding/unofficial/content/about-logo.svg" \
      "$OVERLAY_DIR/browser/branding/unofficial/content/about-logo.svg"

echo "Senkronizasyon tamamlandı: overlay/ ve patches/loom.patch güncellendi (Gecko: $BASE_COMMIT)."
