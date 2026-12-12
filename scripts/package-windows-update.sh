#!/usr/bin/env bash
# =============================================================================
# Loom Browser — Windows Update Bundle Packager (by Edap Digital)
#
# Creates a self-contained, Windows-ready ZIP bundle containing:
#   - All Loom UI & Design files (overlay/, overlay-l10n/)
#   - All RAM / GC / Tabbrowser / Gecko core patches (patches/loom.patch)
#   - Exact 40-char Gecko commit pin (gecko.env) & mozconfig
#   - Windows-compatible build, icon, omni, locale & test scripts (scripts/)
#   - One-command appliers: apply-on-windows.sh + apply-on-windows.bat
#   - Notepad-friendly Turkish guide: README-WINDOWS-GUNCELLEME.txt
# =============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="${ROOT_DIR}/dist"
DATE_STAMP="$(date +%Y-%m-%d)"
BUNDLE_NAME="loom-windows-update-${DATE_STAMP}"
STAGE_DIR="${DIST_DIR}/${BUNDLE_NAME}"
ZIP_PATH="${DIST_DIR}/${BUNDLE_NAME}.zip"

# Verify patch integrity before packaging
if [[ -d "${ROOT_DIR}/firefox/.git" ]]; then
  if ! git -C "${ROOT_DIR}/firefox" apply --reverse --check "${ROOT_DIR}/patches/loom.patch" >/dev/null 2>&1; then
    echo "Uyarı: patches/loom.patch mevcut firefox/ ağacıyla birebir eşleşmiyor; önce ./scripts/sync-from-firefox.sh çalıştırın." >&2
    exit 1
  fi
fi

rm -rf "${STAGE_DIR}" "${ZIP_PATH}" "${ZIP_PATH}.sha256"
mkdir -p "${STAGE_DIR}/overlay" "${STAGE_DIR}/overlay-l10n" "${STAGE_DIR}/patches" "${STAGE_DIR}/scripts"

# 1. Copy all Loom design & l10n overlay files
cp -a "${ROOT_DIR}/overlay/." "${STAGE_DIR}/overlay/"
cp -a "${ROOT_DIR}/overlay-l10n/." "${STAGE_DIR}/overlay-l10n/"
cp -f "${ROOT_DIR}/patches/loom.patch" "${STAGE_DIR}/patches/loom.patch"
cp -f "${ROOT_DIR}/gecko.env" "${STAGE_DIR}/gecko.env"
cp -f "${ROOT_DIR}/mozconfig" "${STAGE_DIR}/mozconfig"

# 2. Copy Windows-compatible scripts only (exclude __pycache__ & Linux-only installers)
WIN_SCRIPTS=(
  apply.sh
  setup.sh
  install-locales.sh
  stage_locales.py
  generate_icons.py
  pack_omni.py
  sync-from-firefox.sh
  test-loom.mjs
  test-loom-e2e.py
)
for s in "${WIN_SCRIPTS[@]}"; do
  if [[ -f "${ROOT_DIR}/scripts/${s}" ]]; then
    cp -f "${ROOT_DIR}/scripts/${s}" "${STAGE_DIR}/scripts/${s}"
  fi
done

# 3. Generate apply-on-windows.sh (LF line endings for MozillaBuild / Git Bash)
cat > "${STAGE_DIR}/apply-on-windows.sh" <<'EOF'
#!/usr/bin/env bash
# =============================================================================
# Loom Browser — Windows Guncelleme Uygulayici (MozillaBuild / Git Bash)
# by Edap Digital
#
# Kullanim (C:\mozilla-build\start-shell.bat icinde):
#   ./apply-on-windows.sh /c/loom
#   ./apply-on-windows.sh /c/loom --artifact
#   ./apply-on-windows.sh /c/loom --full
#   ./apply-on-windows.sh /c/loom --skip-build
# =============================================================================
set -euo pipefail

PKG_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_REPO=""
BUILD_MODE="auto"   # auto | artifact | full
SKIP_BUILD="false"

for arg in "$@"; do
  case "$arg" in
    --artifact) BUILD_MODE="artifact" ;;
    --full) BUILD_MODE="full" ;;
    --skip-build) SKIP_BUILD="true" ;;
    -h|--help)
      echo "Kullanim: $0 [/c/loom] [--artifact | --full] [--skip-build]"
      exit 0
      ;;
    *)
      if [[ -z "$TARGET_REPO" ]]; then
        TARGET_REPO="$arg"
      fi
      ;;
  esac
done

if [[ -z "$TARGET_REPO" ]]; then
  if [[ -d "$PKG_DIR/firefox" ]]; then
    TARGET_REPO="$PKG_DIR"
  elif [[ -d "/c/loom/firefox" ]]; then
    TARGET_REPO="/c/loom"
  else
    echo "Hata: Loom repo dizini belirtilmedi." >&2
    echo "Kullanim: $0 /c/loom [--artifact | --full]" >&2
    exit 1
  fi
fi

# Convert Windows drive path (e.g. C:\loom) to MSYS path (/c/loom) if cygpath exists
if command -v cygpath >/dev/null 2>&1; then
  TARGET_REPO="$(cygpath -u "$TARGET_REPO")"
fi
TARGET_REPO="$(cd "$TARGET_REPO" && pwd)"

if [[ ! -d "$TARGET_REPO/firefox/.git" ]]; then
  echo "Hata: $TARGET_REPO/firefox/.git bulunamadi. Once ./scripts/setup.sh ile Gecko'yu kurun." >&2
  exit 1
fi

echo "[1/6] overlay/, overlay-l10n/, patches/loom.patch, gecko.env, mozconfig ve scripts/ kopyalaniyor..."
if [[ "$PKG_DIR" != "$TARGET_REPO" ]]; then
  rm -rf "$TARGET_REPO/overlay"
  mkdir -p "$TARGET_REPO/overlay" "$TARGET_REPO/overlay-l10n" "$TARGET_REPO/patches" "$TARGET_REPO/scripts"
  cp -a "$PKG_DIR/overlay/." "$TARGET_REPO/overlay/"
  cp -a "$PKG_DIR/overlay-l10n/." "$TARGET_REPO/overlay-l10n/"
  cp -f "$PKG_DIR/patches/loom.patch" "$TARGET_REPO/patches/loom.patch"
  cp -f "$PKG_DIR/gecko.env" "$TARGET_REPO/gecko.env"
  cp -f "$PKG_DIR/mozconfig" "$TARGET_REPO/mozconfig"
  cp -a "$PKG_DIR/scripts/." "$TARGET_REPO/scripts/"
fi
chmod +x "$TARGET_REPO/scripts/"*.sh "$TARGET_REPO/scripts/"*.py 2>/dev/null || true

# Auto-detect artifact build mode if already enabled in firefox/mozconfig
if [[ "$BUILD_MODE" == "auto" ]]; then
  if [[ -f "$TARGET_REPO/firefox/mozconfig" ]] && grep -q -- "--enable-artifact-builds" "$TARGET_REPO/firefox/mozconfig"; then
    BUILD_MODE="artifact"
  else
    BUILD_MODE="full"
  fi
fi
echo "      Secilen derleme modu: $BUILD_MODE"

echo "[2/6] Gecko taban commit'i kontrol ediliyor (gecko.env)..."
# shellcheck disable=SC1091
source "$TARGET_REPO/gecko.env"
CURRENT_HEAD="$(git -C "$TARGET_REPO/firefox" rev-parse HEAD 2>/dev/null || true)"
if [[ -n "${GECKO_COMMIT:-}" && "$CURRENT_HEAD" != "$GECKO_COMMIT" ]]; then
  echo "      firefox/ farkli commit'te ($CURRENT_HEAD) -> $GECKO_COMMIT cekiliyor..."
  git -C "$TARGET_REPO/firefox" reset --hard HEAD
  git -C "$TARGET_REPO/firefox" fetch --depth 1 origin "$GECKO_COMMIT"
  git -C "$TARGET_REPO/firefox" checkout --force FETCH_HEAD
fi

echo "[3/6] ./scripts/apply.sh ile Loom tasarimi ve bellek yamalari uygulaniyor..."
if [[ "$BUILD_MODE" == "artifact" ]]; then
  "$TARGET_REPO/scripts/apply.sh" --artifact
else
  "$TARGET_REPO/scripts/apply.sh"
fi

if [[ "$SKIP_BUILD" == "true" ]]; then
  echo "[4/6] Derleme atlandi (--skip-build)."
else
  if [[ -d "$TARGET_REPO/obj-loom/dist/bin" && "$BUILD_MODE" == "artifact" ]]; then
    echo "[4/6] Hizli arayuz + pref derlemesi calistiriliyor (./mach build faster)..."
    (cd "$TARGET_REPO/firefox" && ./mach build faster)
  else
    echo "[4/6] Tam derleme calistiriliyor (./mach build)..."
    echo "      Not: intl/locale/LocaleService.cpp degisikligi icerir (tam C++ derlemesinde Windows dil yolu duzelir)."
    (cd "$TARGET_REPO/firefox" && ./mach build)
  fi
fi

echo "[5/6] Turkce / Ingilizce dil paketleri (install-locales.sh) yenileniyor..."
if [[ -d "$TARGET_REPO/obj-loom/dist/bin" && -x "$TARGET_REPO/scripts/install-locales.sh" ]]; then
  "$TARGET_REPO/scripts/install-locales.sh"
fi

echo "[6/6] Birim ve guvenlik testleri kontrol ediliyor..."
if command -v node >/dev/null 2>&1; then
  node "$TARGET_REPO/scripts/test-loom.mjs"
else
  echo "      Not: Node.js bulunamadi; test-loom.mjs atlandi (istege bagli)."
fi

echo ""
echo "========================================================================"
echo "  Loom Browser Windows guncellemesi basariyla uygulandi!"
echo "========================================================================"
echo "  Tarayiciyi baslatmak icin:"
echo "    cd $TARGET_REPO/firefox && ./mach run"
echo ""
echo "  Windows kurulum paketi (.zip / installer) uretmek icin (tam derlemede):"
echo "    cd $TARGET_REPO/firefox && ./mach package"
EOF
chmod +x "${STAGE_DIR}/apply-on-windows.sh"

# 4. Generate Windows batch launcher (CRLF line endings)
python3 - "${STAGE_DIR}/apply-on-windows.bat" <<'PYEOF'
import pathlib, sys
content = r"""@echo off
setlocal
set "PKG_DIR=%~dp0"
set "TARGET=%~1"
if "%TARGET%"=="" set "TARGET=C:\loom"

set "BASH_EXE=C:\mozilla-build\msys2\usr\bin\bash.exe"
if not exist "%BASH_EXE%" (
  echo [Hata] MozillaBuild bulunamadi: %BASH_EXE%
  echo Lutfen MozillaBuild kurun veya C:\mozilla-build\start-shell.bat icinden ./apply-on-windows.sh calistirin.
  pause
  exit /b 1
)

echo Loom Browser Windows Guncelleme Uygulayici baslatiliyor...
echo Hedef repo: %TARGET%
"%BASH_EXE%" --login -c "cd \"$(cygpath -u '%PKG_DIR%')\" && ./apply-on-windows.sh \"$(cygpath -u '%TARGET%')\" %~2 %~3"
set "RC=%ERRORLEVEL%"
if not "%RC%"=="0" (
  echo.
  echo [Hata] Islem hata kodu %RC% ile sonlandi.
  pause
  exit /b %RC%
)
echo.
pause
"""
pathlib.Path(sys.argv[1]).write_bytes(content.replace("\r\n", "\n").replace("\n", "\r\n").encode("utf-8"))
PYEOF

# 5. Generate Notepad-friendly README-WINDOWS-GUNCELLEME.txt (CRLF line endings)
GIT_REV="$(git -C "${ROOT_DIR}" rev-parse --short HEAD 2>/dev/null || echo "local")"
python3 - "${STAGE_DIR}/README-WINDOWS-GUNCELLEME.txt" "${DATE_STAMP}" "${GIT_REV}" <<'PYEOF'
import pathlib, sys
out_path, date_stamp, git_rev = sys.argv[1], sys.argv[2], sys.argv[3]
content = f"""========================================================================
  Loom Browser — Windows Birlesik Tasarim & Bellek Paketi ({date_stamp})
  Commit: {git_rev}  |  by Edap Digital
========================================================================

PAKET ICERIGI
-------------
1. Bellek & Performans Optimizasyonlari (patches/loom.patch):
   - firefox.js: webIsolated=1, prelaunch=0, bfcache=2, 16 MB RAM onbellek,
     64 MB surface cache, sikilastirilmis SpiderMonkey GC, arka plan zamanlayici
     kisitlamasi, telemetri & Normandy kapali.
   - Tabbrowser.sys.mjs: Adaptif Calisma Kumesi uyutma (varsayilan 3 dk,
     3+ arka plan sekmesinde 60 sn) + 45 sn proaktif bosta bellek kirpma.
   - intl/locale/LocaleService.cpp: Windows ters-egik cizgi dil yolu duzeltmesi.

2. Tum Guncel Loom Tasarimi (overlay/ + overlay-l10n/ + patches/loom.patch):
   - Loom Atelier Yeni Sekme: Yuzen squircle Hizli Baglantilar, Aperture kose
     isaretli mat studyo kartlari, dairesel SVG Odak Sayaci ve widget/saat
     kapatildiginda otomatik dikey ortalama.
   - 8 bolumlu bagimsiz Loom Ayarlari (about:preferences) + canli RAM gostergesi.
   - Minimal 3 cizgili Loom menusu (#loom-app-menu), ozel Uzantilar menusu
     (#loom-extensions-menu), #alltabs-button -> Komut Paleti, Obsidian sag tik.
   - Gelistirilmis about:downloads (canli arama, 7 kategori, istatistikler).
   - 4 adimli tam ekran Ilk Kurulum Sihirbazi (Adim 2: baska tarayicidan
     ayri pencere aktarimi, CSV parola, HTML yer imi ve Loom JSON geri yukleme).
   - Aperture Loom marka ikonlari (about-logo.svg + loom.ico + generate_icons.py).

3. Windows Uyumlu Betikler (scripts/):
   - apply.sh (artifact modunda --enable-optimize ve MOZ_APP_NAME=loom otomatik
     temizlenir; firefox.exe sorunu cozuldu).
   - setup.sh (40 karakterlik tam Gecko SHA + dogru mach --no-interactive sirasi).
   - install-locales.sh, stage_locales.py, generate_icons.py, pack_omni.py,
     test-loom.mjs, test-loom-e2e.py.

========================================================================
WINDOWS'TA TEK KOMUTLA UYGULAMA (Mevcut C:\\loom Kurulumuna)
========================================================================
Yontem A — MozillaBuild Terminali (Onerilen):
  1. Bu ZIP dosyasini bir klasore cikarin (or. C:\\loom-update).
  2. C:\\mozilla-build\\start-shell.bat acin ve su komutlari calistirin:

     cd /c/loom-update/loom-windows-update-{date_stamp}
     ./apply-on-windows.sh /c/loom

  (Artifact build kullaniyorsaniz otomatik algilar; zorlamak icin --artifact,
   tam C++ derlemesi icin --full ekleyebilirsiniz.)

  3. Ardindan tarayiciyi baslatin:
     cd /c/loom/firefox && ./mach run

Yontem B — Cift Tiklama / CMD:
  Klasordeki apply-on-windows.bat dosyasina cift tiklayin (varsayilan hedef
  C:\\loom; farkli klasor icin: apply-on-windows.bat D:\\projeler\\loom).

SIFIRDAN WINDOWS KURULUMU ICIN:
  1. C:\\mozilla-build\\start-shell.bat acin:
     cd /c
     git clone https://github.com/Edap-Digital/loom-browser.git loom
     cd loom
     ./scripts/setup.sh --artifact
     cd firefox && ./mach --no-interactive bootstrap --application-choice=browser_artifact_mode
     ./mach build
     cd .. && ./scripts/install-locales.sh
     cd firefox && ./mach run
"""
pathlib.Path(out_path).write_bytes(content.replace("\r\n", "\n").replace("\n", "\r\n").encode("utf-8"))
PYEOF

# 6. Create portable Windows ZIP + SHA-256 checksum
python3 - "${DIST_DIR}" "${BUNDLE_NAME}" "${ZIP_PATH}" <<'PYEOF'
import os, pathlib, sys, zipfile

dist_dir = pathlib.Path(sys.argv[1])
bundle_name = sys.argv[2]
zip_path = pathlib.Path(sys.argv[3])
stage_root = dist_dir / bundle_name

with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for root, dirs, files in os.walk(stage_root):
        dirs.sort()
        files.sort()
        for fn in files:
            full = pathlib.Path(root) / fn
            arcname = full.relative_to(dist_dir).as_posix()
            zf.write(full, arcname)
PYEOF

(cd "${DIST_DIR}" && sha256sum "$(basename "${ZIP_PATH}")" > "$(basename "${ZIP_PATH}").sha256")

echo ""
echo "================================================================"
echo "  Windows Birlesik Guncelleme Paketi Hazir!"
echo "================================================================"
echo "  ZIP Paketi : ${ZIP_PATH} ($(du -sh "${ZIP_PATH}" | cut -f1))"
echo "  SHA-256    : ${ZIP_PATH}.sha256"
echo "  Klasor     : ${STAGE_DIR}"
echo ""
