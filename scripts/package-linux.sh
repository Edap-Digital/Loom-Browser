#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OBJ_BIN="$ROOT_DIR/obj-loom/dist/bin"
DIST_DIR="$ROOT_DIR/dist"
STAGE_DIR="$DIST_DIR/loom"

if [[ ! -x "$OBJ_BIN/loom" && ! -x "$OBJ_BIN/firefox" ]]; then
  echo "Hata: Derlenmiş ikili dosya $OBJ_BIN altında bulunamadı. Önce ./mach build çalıştırın." >&2
  exit 1
fi

if [[ -x "$ROOT_DIR/scripts/install-locales.sh" ]]; then
  "$ROOT_DIR/scripts/install-locales.sh"
fi

rm -rf "$STAGE_DIR"
mkdir -p "$STAGE_DIR"

cp -aL "$OBJ_BIN"/. "$STAGE_DIR"/

cat > "$STAGE_DIR/loom.desktop" <<'EOF'
[Desktop Entry]
Name=Loom
Comment=Minimalist, low-RAM desktop web browser by Edap Digital
Exec=loom %u
Icon=loom
Terminal=false
Type=Application
Categories=Network;WebBrowser;
StartupWMClass=Loom
EOF

cp "$ROOT_DIR/overlay/browser/branding/unofficial/content/about-logo.svg" "$STAGE_DIR/loom.svg"

ARCHIVE="$DIST_DIR/loom-linux-x86_64.tar.xz"
tar -C "$DIST_DIR" -cJf "$ARCHIVE" loom
echo "Dağıtım paketi hazır: $ARCHIVE"
