#!/usr/bin/env bash
# Installs Loom Browser's Aperture Loom app icon and .desktop integration on Linux
# so KDE Plasma / GNOME Wayland & X11 taskbars display the Loom logo cleanly.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BRAND_DIR="${ROOT_DIR}/firefox/browser/branding/unofficial"
BIN_PATH="${ROOT_DIR}/obj-loom/dist/bin/loom"
ICON_ROOT="${XDG_DATA_HOME:-${HOME}/.local/share}/icons/hicolor"
APP_ROOT="${XDG_DATA_HOME:-${HOME}/.local/share}/applications"

if [ ! -d "${BRAND_DIR}" ]; then
  echo "Hata: Branding dizini bulunamadı: ${BRAND_DIR}" >&2
  exit 1
fi

for size in 16 22 24 32 48 64 128 256; do
  src="${BRAND_DIR}/default${size}.png"
  if [ -f "${src}" ]; then
    dest_dir="${ICON_ROOT}/${size}x${size}/apps"
    mkdir -p "${dest_dir}"
    cp -f "${src}" "${dest_dir}/loom.png"
    ln -sf "loom.png" "${dest_dir}/loom-default.png"
  fi
done

if [ -f "${BRAND_DIR}/content/about-logo.svg" ]; then
  scalable_dir="${ICON_ROOT}/scalable/apps"
  mkdir -p "${scalable_dir}"
  cp -f "${BRAND_DIR}/content/about-logo.svg" "${scalable_dir}/loom.svg"
  ln -sf "loom.svg" "${scalable_dir}/loom-default.svg"
fi

mkdir -p "${APP_ROOT}"

# Primary .desktop matching Gecko's Wayland app_id / X11 WM_CLASS (RemotingName=loom-default)
cat > "${APP_ROOT}/loom-default.desktop" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=Loom Browser
GenericName=Web Browser
Comment=Browser developed by Edap Digital
Comment[tr]=Edap Digital tarafından geliştirilen tarayıcı
Exec=${BIN_PATH} %u
Icon=loom
Terminal=false
Categories=Network;WebBrowser;
MimeType=text/html;text/xml;application/xhtml+xml;x-scheme-handler/http;x-scheme-handler/https;
StartupNotify=true
StartupWMClass=loom-default
EOF

# Alias for packaged/standalone "loom" app_id (hidden from launcher to avoid duplicate entry)
cat > "${APP_ROOT}/loom.desktop" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=Loom Browser
Exec=${BIN_PATH} %u
Icon=loom
Terminal=false
NoDisplay=true
StartupNotify=true
StartupWMClass=loom
EOF

if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -f -t "${ICON_ROOT}" 2>/dev/null || true
fi
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "${APP_ROOT}" 2>/dev/null || true
fi
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental 2>/dev/null || true
elif command -v kbuildsycoca5 >/dev/null 2>&1; then
  kbuildsycoca5 --noincremental 2>/dev/null || true
fi

echo "[Loom Desktop] Aperture Loom simgeleri (${ICON_ROOT}) ve .desktop kısayolu (${APP_ROOT}/loom-default.desktop) kuruldu."
