#!/usr/bin/env bash
# =============================================================================
# Loom Browser — Linux Release Packager (.tar.xz + Setup Wizard + AppDir/AppImage)
# by Edap Digital
# =============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OBJ_BIN="${ROOT_DIR}/obj-loom/dist/bin"
DIST_DIR="${ROOT_DIR}/dist"
WIZARD_SRC="${ROOT_DIR}/scripts/install-loom-wizard.sh"
GUI_SRC="${ROOT_DIR}/scripts/loom-installer-gui.py"
ARCH="x86_64"

BUILD_TAR="true"
BUILD_APPDIR="true"
STRIP_BINARIES="true"
RUN_LOCALES="true"
VERSION_OVERRIDE=""

usage() {
  cat <<'EOF'
Loom Browser — Linux Paketleyici (.tar.xz + Kurulum Sihirbazı + AppDir/AppImage)

Kullanım / Usage:
  ./scripts/package-linux.sh [seçenekler]

Seçenekler / Options:
  --tar-only          Sadece .tar.xz dağıtım arşivini üret
  --appdir-only       Sadece .AppDir (ve varsa .AppImage) üret
  --no-strip          ELF debug sembollerini temizleme (daha hızlı ama çok büyük)
  --skip-locales      install-locales.sh adımını atla
  --version <sürüm>   Paket sürüm etiketini elle belirle (ör. 1.0.0)
  -h, --help          Bu yardımı göster
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --tar-only) BUILD_TAR="true"; BUILD_APPDIR="false"; shift ;;
    --appdir-only) BUILD_TAR="false"; BUILD_APPDIR="true"; shift ;;
    --no-strip) STRIP_BINARIES="false"; shift ;;
    --skip-locales) RUN_LOCALES="false"; shift ;;
    --version) VERSION_OVERRIDE="${2:?--version requires a value}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *)
      echo "Hata: Bilinmeyen seçenek: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

if [[ ! -x "${OBJ_BIN}/loom" && ! -x "${OBJ_BIN}/firefox" ]]; then
  echo "Hata: Derlenmiş ikili dosya ${OBJ_BIN} altında bulunamadı. Önce ./mach build çalıştırın." >&2
  exit 1
fi

if [[ ! -f "${WIZARD_SRC}" ]]; then
  echo "Hata: Kurulum sihirbazı bulunamadı: ${WIZARD_SRC}" >&2
  exit 1
fi

# Locate branding icons
BRAND_DIR=""
for cand in \
  "${ROOT_DIR}/firefox/browser/branding/unofficial" \
  "${ROOT_DIR}/overlay/browser/branding/unofficial"; do
  if [[ -d "$cand" ]]; then
    BRAND_DIR="$cand"
    break
  fi
done
if [[ -z "$BRAND_DIR" ]]; then
  echo "Hata: Branding/simge dizini bulunamadı." >&2
  exit 1
fi

# Refresh TR/EN locale packs & .purgecaches before staging
if [[ "$RUN_LOCALES" == "true" && -x "${ROOT_DIR}/scripts/install-locales.sh" ]]; then
  echo "[1/5] Dil paketleri (tr / en-US) ve .purgecaches hazırlanıyor…"
  "${ROOT_DIR}/scripts/install-locales.sh"
else
  echo "[1/5] Dil paketi adımı atlandı."
fi

VERSION="${VERSION_OVERRIDE}"
if [[ -z "$VERSION" && -f "${OBJ_BIN}/application.ini" ]]; then
  VERSION="$(grep -E '^Version=' "${OBJ_BIN}/application.ini" | head -n1 | cut -d= -f2- | tr -d '[:space:]' || true)"
fi
VERSION="${VERSION:-1.0.0}"

BUNDLE_NAME="Loom-Browser-${VERSION}-linux-${ARCH}"
STAGE_ROOT="${DIST_DIR}/${BUNDLE_NAME}"
STAGE_LOOM="${STAGE_ROOT}/loom"
STAGE_ICONS="${STAGE_LOOM}/icons"
APPDIR="${DIST_DIR}/Loom-Browser-${VERSION}-${ARCH}.AppDir"
ARCHIVE="${DIST_DIR}/${BUNDLE_NAME}.tar.xz"
APPIMAGE="${DIST_DIR}/Loom-Browser-${VERSION}-${ARCH}.AppImage"

mkdir -p "${DIST_DIR}"
rm -rf "${STAGE_ROOT}"
mkdir -p "${STAGE_LOOM}" "${STAGE_ICONS}"

echo "[2/5] Derlenmiş dosyalar kopyalanıyor (test ikilileri ve kırık bağlar filtrelenir)…"
python3 - "${OBJ_BIN}" "${STAGE_LOOM}" <<'PYEOF'
import os, shutil, sys

src_root, dst_root = sys.argv[1], sys.argv[2]
SKIP_DIRS = {"gtest", "__pycache__", "gmp-fake", "gmp-fakeopenh264"}
SKIP_TOP_FILES = {
    "http3server",
    "BadCertAndPinningServer",
    "DelegatedCredentialsServer",
    "EncryptedClientHelloServer",
    "FaultyServer",
    "GenerateOCSPResponse",
    "OCSPStaplingServer",
    "SanctionsTestServer",
    "ZeroRttAcceptServer",
    "ssltunnel",
    "xpcshell",
    "SmokeDMD",
    "ShowSSEConfig",
    "WriteArgument",
    "logalloc-replay",
    "rapl",
    "screentopng",
    "gfxtest",
    "certutil",
    "pk12util",
    "modutil",
    "dmd.py",
    "fix_stacks.py",
    "libxul.so-gdb.py",
    ".lldbinit",
    "dependentlibs.list.gtest",
    ".mkdir.done",
}
skipped_links = []
skipped_tests = 0

for dirpath, dirnames, filenames in os.walk(src_root, followlinks=True):
    dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
    rel = os.path.relpath(dirpath, src_root)
    is_top = rel == "."
    dst_dir = dst_root if is_top else os.path.join(dst_root, rel)
    os.makedirs(dst_dir, exist_ok=True)
    for name in filenames:
        if is_top and (name in SKIP_TOP_FILES or (name.startswith("Test") and "." not in name)):
            skipped_tests += 1
            continue
        s = os.path.join(dirpath, name)
        d = os.path.join(dst_dir, name)
        if not os.path.exists(s):
            skipped_links.append(os.path.relpath(s, src_root))
            continue
        shutil.copy2(s, d, follow_symlinks=True)

if skipped_tests:
    print(f"  [Bilgi] {skipped_tests} derleme/test ikilisi hariç tutuldu.")
if skipped_links:
    print(f"  [Uyarı] {len(skipped_links)} kırık sembolik bağ atlandı: {', '.join(skipped_links)}")
PYEOF

# Ensure executable entry & .purgecaches inside staged payload
if [[ -d "${STAGE_LOOM}/browser" ]]; then
  touch "${STAGE_LOOM}/browser/.purgecaches"
fi

# Bundle full Aperture Loom icon set inside payload
for size in 16 22 24 32 48 64 128 256; do
  src_png="${BRAND_DIR}/default${size}.png"
  if [[ -f "$src_png" ]]; then
    cp -f "$src_png" "${STAGE_ICONS}/default${size}.png"
  fi
done
if [[ -f "${BRAND_DIR}/content/about-logo.svg" ]]; then
  cp -f "${BRAND_DIR}/content/about-logo.svg" "${STAGE_ICONS}/loom.svg"
fi

raw_size="$(du -sh "${STAGE_LOOM}" | cut -f1)"
if [[ "$STRIP_BINARIES" == "true" ]]; then
  STRIP_BIN=""
  if command -v llvm-strip >/dev/null 2>&1; then
    STRIP_BIN="llvm-strip"
  elif command -v strip >/dev/null 2>&1; then
    STRIP_BIN="strip"
  fi
  if [[ -n "$STRIP_BIN" ]]; then
    echo "[3/5] Debug sembolleri temizleniyor (${STRIP_BIN} — orijinal obj-loom değiştirilmez)…"
    while IFS= read -r -d '' f; do
      "$STRIP_BIN" --strip-unneeded "$f" 2>/dev/null || true
    done < <(find "${STAGE_LOOM}" -type f \( -name '*.so' -o -name 'loom' -o -name 'loom-bin' -o -name 'firefox' -o -name 'firefox-bin' -o -name 'updater' -o -name 'pingsender' -o -name 'minidump-analyzer' -o -name 'plugin-container' -o -name 'vaapitest' -o -name 'glxtest' \) -print0)
    stripped_size="$(du -sh "${STAGE_LOOM}" | cut -f1)"
    echo "      Boyut: ${raw_size} -> ${stripped_size}"
  else
    echo "[3/5] Uyarı: strip / llvm-strip bulunamadı; semboller korundu (${raw_size})."
  fi
else
  echo "[3/5] --no-strip etkin; semboller korundu (${raw_size})."
fi

# Stage interactive studio GUI + CLI setup wizard, uninstaller, double-click launcher & README
cp -f "${WIZARD_SRC}" "${STAGE_ROOT}/install.sh"
chmod +x "${STAGE_ROOT}/install.sh"
if [[ -f "${GUI_SRC}" ]]; then
  cp -f "${GUI_SRC}" "${STAGE_ROOT}/loom-installer-gui.py"
  chmod +x "${STAGE_ROOT}/loom-installer-gui.py"
fi
printf "%s\n" "${VERSION}" > "${STAGE_ROOT}/VERSION"

cat > "${STAGE_ROOT}/uninstall.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec "${SCRIPT_DIR}/install.sh" --uninstall "$@"
EOF
chmod +x "${STAGE_ROOT}/uninstall.sh"

cat > "${STAGE_ROOT}/Loom-Kurulum.desktop" <<'EOF'
[Desktop Entry]
Version=1.0
Type=Application
Name=Loom Browser Kurulumu
Name[en]=Install Loom Browser
Comment=Etkileşimli Loom Browser kurulum sihirbazını başlat
Comment[en]=Launch the interactive Loom Browser setup wizard
Exec=sh -c 'cd "$(dirname "$1")" && ./install.sh' _ %k
Icon=system-software-install
Terminal=false
Categories=System;Utility;
EOF
chmod +x "${STAGE_ROOT}/Loom-Kurulum.desktop"

cat > "${STAGE_ROOT}/README-KURULUM.txt" <<EOF
================================================================
  Loom Browser ${VERSION} (Linux ${ARCH}) — by Edap Digital
================================================================

[TÜRKÇE — Hızlı Kurulum]
1. Bu arşivi bir klasöre çıkarın.
2. Etkileşimli kurulum sihirbazını başlatın:
     ./install.sh
   (Özel Loom Studio Qt6 kurulum penceresi açılır; yoksa kdialog/zenity/CLI'a geçer.)
   Ayrıca dosya yöneticisinde "Loom-Kurulum.desktop" dosyasına çift tıklayabilirsiniz.
3. Kurulumsuz doğrudan çalıştırmak için:
     ./loom/loom
4. Kaldırmak için (yer imleriniz ve parolalarınız korunur):
     ./uninstall.sh

Otomatik / Sessiz kurulum örneği:
  ./install.sh --user --shortcut --yes

----------------------------------------------------------------

[ENGLISH — Quick Setup]
1. Extract this archive to any folder.
2. Launch the interactive setup wizard:
     ./install.sh
   (Opens the bespoke Loom Studio Qt6 installer; falls back to kdialog/zenity/CLI.)
3. To run portable without installing:
     ./loom/loom
4. To uninstall (your profile, bookmarks & passwords are preserved):
     ./uninstall.sh

Unattended install example:
  ./install.sh --user --shortcut --yes
EOF

# Build .tar.xz archive
if [[ "$BUILD_TAR" == "true" ]]; then
  echo "[4/5] Sıkıştırılmış arşiv oluşturuluyor: ${ARCHIVE} (xz -T0)…"
  rm -f "${ARCHIVE}" "${ARCHIVE}.sha256"
  tar -C "${DIST_DIR}" -cf - "${BUNDLE_NAME}" | xz -T0 -6 -c > "${ARCHIVE}"
  (cd "${DIST_DIR}" && sha256sum "$(basename "${ARCHIVE}")" > "$(basename "${ARCHIVE}").sha256")
else
  echo "[4/5] .tar.xz üretimi atlandı (--appdir-only)."
fi

# Build AppDir (+ .AppImage if appimagetool is available)
PACKED_APPIMAGE="false"
if [[ "$BUILD_APPDIR" == "true" ]]; then
  echo "[5/5] AppDir hazırlanıyor: ${APPDIR}…"
  rm -rf "${APPDIR}"
  mkdir -p "${APPDIR}/usr/lib/loom" "${APPDIR}/usr/bin"

  # Hardlink staged files to save disk space & copy instantly
  cp -al "${STAGE_LOOM}"/. "${APPDIR}/usr/lib/loom"/

  REAL_ENTRY="loom"
  [[ ! -x "${APPDIR}/usr/lib/loom/loom" && -x "${APPDIR}/usr/lib/loom/firefox" ]] && REAL_ENTRY="firefox"

  cat > "${APPDIR}/usr/bin/loom" <<EOF
#!/usr/bin/env bash
HERE="\$(cd "\$(dirname "\${BASH_SOURCE[0]}")/../.." && pwd)"
exec "\${HERE}/usr/lib/loom/${REAL_ENTRY}" "\$@"
EOF
  chmod +x "${APPDIR}/usr/bin/loom"

  cat > "${APPDIR}/AppRun" <<EOF
#!/usr/bin/env bash
set -euo pipefail
HERE="\$(dirname "\$(readlink -f "\${0}")")"
export MOZ_APP_LAUNCHER="\${APPIMAGE:-\${0}}"
exec "\${HERE}/usr/lib/loom/${REAL_ENTRY}" "\$@"
EOF
  chmod +x "${APPDIR}/AppRun"

  for size in 16 22 24 32 48 64 128 256; do
    if [[ -f "${STAGE_ICONS}/default${size}.png" ]]; then
      mkdir -p "${APPDIR}/usr/share/icons/hicolor/${size}x${size}/apps"
      cp -f "${STAGE_ICONS}/default${size}.png" "${APPDIR}/usr/share/icons/hicolor/${size}x${size}/apps/loom.png"
      ln -sf "loom.png" "${APPDIR}/usr/share/icons/hicolor/${size}x${size}/apps/loom-default.png"
    fi
  done
  if [[ -f "${STAGE_ICONS}/loom.svg" ]]; then
    mkdir -p "${APPDIR}/usr/share/icons/hicolor/scalable/apps"
    cp -f "${STAGE_ICONS}/loom.svg" "${APPDIR}/usr/share/icons/hicolor/scalable/apps/loom.svg"
    ln -sf "loom.svg" "${APPDIR}/usr/share/icons/hicolor/scalable/apps/loom-default.svg"
    cp -f "${STAGE_ICONS}/loom.svg" "${APPDIR}/loom.svg"
  fi
  if [[ -f "${STAGE_ICONS}/default256.png" ]]; then
    cp -f "${STAGE_ICONS}/default256.png" "${APPDIR}/loom.png"
    ln -sf "loom.png" "${APPDIR}/.DirIcon"
  elif [[ -f "${APPDIR}/loom.svg" ]]; then
    ln -sf "loom.svg" "${APPDIR}/.DirIcon"
  fi

  cat > "${APPDIR}/loom-default.desktop" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=Loom Browser
GenericName=Web Browser
GenericName[tr]=Web Tarayıcısı
Comment=Calm, fast, memory-conscious browser by Edap Digital
Comment[tr]=Edap Digital tarafından geliştirilen sade, hızlı ve düşük RAM'li tarayıcı
Exec=loom %u
Icon=loom
Terminal=false
Categories=Network;WebBrowser;
MimeType=text/html;text/xml;application/xhtml+xml;x-scheme-handler/http;x-scheme-handler/https;
StartupNotify=true
StartupWMClass=loom-default
X-AppImage-Version=${VERSION}
EOF

  APPIMAGETOOL_BIN="${APPIMAGETOOL:-}"
  if [[ -z "$APPIMAGETOOL_BIN" ]] && command -v appimagetool >/dev/null 2>&1; then
    APPIMAGETOOL_BIN="$(command -v appimagetool)"
  fi
  if [[ -n "$APPIMAGETOOL_BIN" && -x "$APPIMAGETOOL_BIN" ]]; then
    echo "      appimagetool bulundu — tek dosya .AppImage paketleniyor…"
    rm -f "${APPIMAGE}" "${APPIMAGE}.sha256"
    ARCH="${ARCH}" "${APPIMAGETOOL_BIN}" "${APPDIR}" "${APPIMAGE}"
    chmod +x "${APPIMAGE}"
    (cd "${DIST_DIR}" && sha256sum "$(basename "${APPIMAGE}")" > "$(basename "${APPIMAGE}").sha256")
    PACKED_APPIMAGE="true"
  fi
else
  echo "[5/5] AppDir üretimi atlandı (--tar-only)."
fi

echo ""
echo "================================================================"
echo "  Loom Browser ${VERSION} dağıtım çıktıları hazır!"
echo "================================================================"
echo "  Kurulum klasörü : ${STAGE_ROOT} ($(du -sh "${STAGE_ROOT}" | cut -f1))"
if [[ "$BUILD_TAR" == "true" ]]; then
  echo "  Tar.xz arşivi   : ${ARCHIVE} ($(du -sh "${ARCHIVE}" | cut -f1))"
  echo "  SHA-256         : ${ARCHIVE}.sha256"
fi
if [[ "$BUILD_APPDIR" == "true" ]]; then
  echo "  AppDir          : ${APPDIR}"
  if [[ "$PACKED_APPIMAGE" == "true" ]]; then
    echo "  AppImage        : ${APPIMAGE} ($(du -sh "${APPIMAGE}" | cut -f1))"
    echo "  SHA-256         : ${APPIMAGE}.sha256"
  else
    echo "  AppImage notu   : appimagetool kurulu değil. Tek dosya .AppImage üretmek için:"
    echo "    curl -fLo /tmp/appimagetool https://github.com/AppImage/appimagetool/releases/download/continuous/appimagetool-x86_64.AppImage"
    echo "    chmod +x /tmp/appimagetool && APPIMAGETOOL=/tmp/appimagetool ./scripts/package-linux.sh --appdir-only"
  fi
fi
echo ""
