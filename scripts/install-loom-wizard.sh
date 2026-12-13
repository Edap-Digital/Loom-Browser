#!/usr/bin/env bash
# =============================================================================
# Loom Browser — Interactive Linux Setup & Uninstall Wizard (by Edap Digital)
# Supports KDE Plasma (kdialog), GNOME/GTK (zenity), and ANSI CLI fallback.
# =============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_NAME="Loom Browser"
APP_SLUG="loom-browser"
BIN_NAME="loom"
DESKTOP_ID="loom-default"

# Defaults
MODE="install"
UI_BACKEND="auto"   # auto | kdialog | zenity | cli
SCOPE="user"        # user | system
CUSTOM_PREFIX=""
SOURCE_DIR=""
DO_SHORTCUT="ask"   # yes | no | ask
DO_DEFAULT="ask"    # yes | no | ask
DO_LAUNCH="ask"     # yes | no | ask
ASSUME_YES="false"
LANG_CODE=""

# Invoked as uninstall.sh -> default to uninstall mode
if [[ "$(basename "$0")" == *uninstall* ]]; then
  MODE="uninstall"
fi

usage() {
  cat <<'EOF'
Loom Browser — Linux Kurulum / Kaldırma Sihirbazı (by Edap Digital)

Kullanım / Usage:
  ./install.sh [seçenekler]

Seçenekler / Options:
  --install           Loom Browser'ı kur (varsayılan)
  --uninstall         Loom Browser'ı kaldır (kullanıcı profilleri korunur)
  --user              Sadece mevcut kullanıcı için kur (~/.local)
  --system            Sistem geneline kur (/opt/loom-browser, root gerekir)
  --prefix <dizin>    Özel kurulum dizini belirt
  --source <dizin>    Derlenmiş/paketlenmiş loom payload dizini
  --shortcut          Masaüstü kısayolu oluştur
  --no-shortcut       Masaüstü kısayolu oluşturma
  --default-browser   Varsayılan tarayıcı olarak ayarla
  --no-default        Varsayılan tarayıcıyı değiştirme
  --launch            Kurulum sonrası Loom'u başlat
  --no-launch         Kurulum sonrası başlatma
  --cli               Terminal arayüzünü zorla (GUI açma)
  --gui               GUI arayüzünü tercih et (kdialog / zenity)
  --lang <tr|en>      Sihirbaz dilini seç
  -y, --yes           Etkileşimsiz varsayılan onay
  -h, --help          Bu yardımı göster
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --install) MODE="install"; shift ;;
    --uninstall) MODE="uninstall"; shift ;;
    --user) SCOPE="user"; shift ;;
    --system) SCOPE="system"; shift ;;
    --prefix) CUSTOM_PREFIX="${2:?--prefix requires a path}"; shift 2 ;;
    --source) SOURCE_DIR="${2:?--source requires a path}"; shift 2 ;;
    --shortcut) DO_SHORTCUT="yes"; shift ;;
    --no-shortcut) DO_SHORTCUT="no"; shift ;;
    --default-browser) DO_DEFAULT="yes"; shift ;;
    --no-default) DO_DEFAULT="no"; shift ;;
    --launch) DO_LAUNCH="yes"; shift ;;
    --no-launch) DO_LAUNCH="no"; shift ;;
    --cli) UI_BACKEND="cli"; shift ;;
    --gui) UI_BACKEND="auto"; shift ;;
    --lang) LANG_CODE="${2:?--lang requires tr or en}"; shift 2 ;;
    -y|--yes) ASSUME_YES="true"; shift ;;
    -h|--help) usage; exit 0 ;;
    *)
      echo "Bilinmeyen seçenek / Unknown option: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

# -----------------------------------------------------------------------------
# Language Detection (TR / EN)
# -----------------------------------------------------------------------------
if [[ -z "$LANG_CODE" ]]; then
  sys_lang="${LC_ALL:-${LC_MESSAGES:-${LANG:-en}}}"
  if [[ "${sys_lang,,}" == tr* ]]; then
    LANG_CODE="tr"
  else
    LANG_CODE="en"
  fi
fi

msg() {
  local key="$1"
  if [[ "$LANG_CODE" == "tr" ]]; then
    case "$key" in
      title) echo "Loom Browser Kurulum Sihirbazı" ;;
      uninst_title) echo "Loom Browser Kaldırma Sihirbazı" ;;
      welcome) echo "Edap Digital tarafından geliştirilen sade, hızlı ve düşük RAM tüketimli Gecko tabanlı tarayıcı Loom Browser'ı kurmaya hazırsınız.\n\nKurulum kapsamını seçin:" ;;
      scope_user) echo "Mevcut Kullanıcı (~/.local — Önerilen, şifre gerekmez)" ;;
      scope_system) echo "Tüm Sistem (/opt/loom-browser — Yönetici yetkisi gerekir)" ;;
      opts_prompt) echo "Ek kurulum seçeneklerini işaretleyin:" ;;
      opt_shortcut) echo "Masaüstüne Loom Browser kısayolu ekle" ;;
      opt_default) echo "Loom'u varsayılan web tarayıcısı yap" ;;
      err_no_payload) echo "Loom tarayıcı dosyaları bulunamadı. Lütfen paketi tam olarak çıkarıp install.sh dosyasını klasöründen çalıştırın (veya --source belirtin)." ;;
      err_root) echo "Sistem geneli kurulum için yönetici yetkisi gerekir. Lütfen sudo ile tekrar çalıştırın." ;;
      prog_copy) echo "Loom Browser dosyaları kopyalanıyor…" ;;
      prog_icons) echo "Aperture Loom simgeleri ve Wayland görev çubuğu entegrasyonu kuruluyor…" ;;
      prog_desktop) echo "Uygulama menüsü ve kısayollar güncelleniyor…" ;;
      prog_default) echo "Varsayılan web tarayıcısı ayarlanıyor…" ;;
      prog_done) echo "Kurulum tamamlandı!" ;;
      done_launch) echo "Loom Browser başarıyla kuruldu!\n\nKonum: %s\nBaşlatıcı: %s\n\nLoom Browser'ı şimdi başlatmak ister misiniz?" ;;
      done_simple) echo "Loom Browser başarıyla kuruldu!\n\nKonum: %s\nKomut: %s" ;;
      cancelled) echo "Kurulum kullanıcı tarafından iptal edildi." ;;
      uninst_confirm) echo "Loom Browser kaldırılacak:\n\n• Program: %s\n• Başlatıcı: %s\n• Menü simgeleri ve .desktop kayıtları\n\nNot: Yer imleriniz, parolalarınız ve çalışma alanlarınız (profil verileri) GÜVENLE KORUNUR.\n\nDevam edilsin mi?" ;;
      uninst_done) echo "Loom Browser kaldırıldı. Profil verileriniz korundu." ;;
      uninst_cancel) echo "Kaldırma işlemi iptal edildi." ;;
      yn_hint) echo "[E/h]" ;;
      ny_hint) echo "[e/H]" ;;
      *) echo "$key" ;;
    esac
  else
    case "$key" in
      title) echo "Loom Browser Setup Wizard" ;;
      uninst_title) echo "Loom Browser Uninstaller" ;;
      welcome) echo "Welcome to Loom Browser — a calm, fast, memory-conscious Gecko browser by Edap Digital.\n\nChoose installation scope:" ;;
      scope_user) echo "Current User (~/.local — Recommended, no password)" ;;
      scope_system) echo "System-Wide (/opt/loom-browser — Requires admin privileges)" ;;
      opts_prompt) echo "Select optional integration features:" ;;
      opt_shortcut) echo "Create a desktop shortcut" ;;
      opt_default) echo "Set Loom as the default web browser" ;;
      err_no_payload) echo "Loom browser payload not found. Extract the full archive and run install.sh from inside it (or pass --source)." ;;
      err_root) echo "Administrator privileges are required for system-wide installation. Please rerun with sudo." ;;
      prog_copy) echo "Copying Loom Browser files…" ;;
      prog_icons) echo "Installing Aperture Loom icons & Wayland taskbar entries…" ;;
      prog_desktop) echo "Updating application menu & shortcuts…" ;;
      prog_default) echo "Setting default web browser…" ;;
      prog_done) echo "Installation complete!" ;;
      done_launch) echo "Loom Browser has been installed!\n\nLocation: %s\nLauncher: %s\n\nWould you like to launch Loom Browser now?" ;;
      done_simple) echo "Loom Browser has been installed!\n\nLocation: %s\nCommand: %s" ;;
      cancelled) echo "Setup cancelled by user." ;;
      uninst_confirm) echo "This will remove Loom Browser:\n\n• Program: %s\n• Launcher: %s\n• Menu icons and .desktop entries\n\nNote: Your bookmarks, passwords, and workspaces (user profile) will be SAFELY PRESERVED.\n\nContinue?" ;;
      uninst_done) echo "Loom Browser has been removed. Your profile data was preserved." ;;
      uninst_cancel) echo "Uninstall cancelled." ;;
      yn_hint) echo "[Y/n]" ;;
      ny_hint) echo "[y/N]" ;;
      *) echo "$key" ;;
    esac
  fi
}

# -----------------------------------------------------------------------------
# Detect UI Backend (kdialog -> zenity -> cli)
# -----------------------------------------------------------------------------
has_display() {
  [[ -n "${DISPLAY:-}" || -n "${WAYLAND_DISPLAY:-}" ]]
}

# Launch bespoke Qt6 (PySide6/PyQt6) Loom Studio Installer GUI when available
if [[ "$ASSUME_YES" != "true" && "$UI_BACKEND" == "auto" ]] && has_display; then
  GUI_SCRIPT="${SCRIPT_DIR}/loom-installer-gui.py"
  if [[ -f "$GUI_SCRIPT" ]] && command -v python3 >/dev/null 2>&1; then
    gui_args=(--lang "$LANG_CODE")
    [[ "$MODE" == "uninstall" ]] && gui_args+=(--uninstall) || gui_args+=(--install)
    [[ "$SCOPE" == "system" ]] && gui_args+=(--system) || gui_args+=(--user)
    [[ -n "$CUSTOM_PREFIX" ]] && gui_args+=(--prefix "$CUSTOM_PREFIX")
    [[ -n "$SOURCE_DIR" ]] && gui_args+=(--source "$SOURCE_DIR")
    [[ "$DO_SHORTCUT" == "no" ]] && gui_args+=(--no-shortcut)
    [[ "$DO_SHORTCUT" == "yes" ]] && gui_args+=(--shortcut)
    [[ "$DO_DEFAULT" == "yes" ]] && gui_args+=(--default-browser)

    set +e
    python3 "$GUI_SCRIPT" "${gui_args[@]}"
    gui_rc=$?
    set -e
    # Exit code 42 means Qt6 Python binding isn't installed -> fall back gracefully
    if [[ "$gui_rc" -ne 42 ]]; then
      exit "$gui_rc"
    fi
  fi
fi

if [[ "$ASSUME_YES" == "true" ]]; then
  UI_BACKEND="cli"
elif [[ "$UI_BACKEND" == "auto" ]]; then
  if has_display; then
    desktop_lc="${XDG_CURRENT_DESKTOP:-}"
    desktop_lc="${desktop_lc,,}"
    if [[ "$desktop_lc" == *kde* || "$desktop_lc" == *plasma* ]] && command -v kdialog >/dev/null 2>&1; then
      UI_BACKEND="kdialog"
    elif command -v zenity >/dev/null 2>&1; then
      UI_BACKEND="zenity"
    elif command -v kdialog >/dev/null 2>&1; then
      UI_BACKEND="kdialog"
    else
      UI_BACKEND="cli"
    fi
  else
    UI_BACKEND="cli"
  fi
fi

# ANSI colors for CLI mode
if [[ -t 1 ]]; then
  C_RESET=$'\033[0m'
  C_BOLD=$'\033[1m'
  C_DIM=$'\033[2m'
  C_ACCENT=$'\033[38;5;153m'
  C_OK=$'\033[38;5;114m'
  C_ERR=$'\033[38;5;210m'
else
  C_RESET=""; C_BOLD=""; C_DIM=""; C_ACCENT=""; C_OK=""; C_ERR=""
fi

print_cli_banner() {
  printf "\n%s  ┌───────────────────────────────────────────────────┐%s\n" "$C_DIM" "$C_RESET"
  printf "%s  │%s  %s◉  Loom Browser%s  %s— by Edap Digital%s              %s│%s\n" \
    "$C_DIM" "$C_RESET" "$C_BOLD" "$C_RESET" "$C_DIM" "$C_RESET" "$C_DIM" "$C_RESET"
  printf "%s  └───────────────────────────────────────────────────┘%s\n\n" "$C_DIM" "$C_RESET"
}

ui_error() {
  local title="$1" body="$2"
  case "$UI_BACKEND" in
    kdialog) kdialog --title "$title" --error "$body" || true ;;
    zenity) zenity --error --title="$title" --text="$body" --width=440 2>/dev/null || true ;;
    *) printf "%s✗ %s%s\n" "$C_ERR" "$body" "$C_RESET" >&2 ;;
  esac
}

ui_info() {
  local title="$1" body="$2"
  case "$UI_BACKEND" in
    kdialog) kdialog --title "$title" --msgbox "$body" || true ;;
    zenity) zenity --info --title="$title" --text="$body" --width=440 2>/dev/null || true ;;
    *) printf "%s✓ %b%s\n" "$C_OK" "$body" "$C_RESET" ;;
  esac
}

ui_yesno() {
  local title="$1" body="$2" default_yes="${3:-yes}"
  case "$UI_BACKEND" in
    kdialog)
      kdialog --title "$title" --yesno "$(printf "%b" "$body")"
      return $?
      ;;
    zenity)
      zenity --question --title="$title" --text="$(printf "%b" "$body")" --width=460 2>/dev/null
      return $?
      ;;
    *)
      if [[ "$ASSUME_YES" == "true" ]]; then
        [[ "$default_yes" == "yes" ]]
        return $?
      fi
      local hint ans
      hint="$([[ "$default_yes" == "yes" ]] && msg yn_hint || msg ny_hint)"
      printf "%b %s " "$body" "$hint"
      read -r ans || ans=""
      ans="${ans,,}"
      if [[ -z "$ans" ]]; then
        [[ "$default_yes" == "yes" ]]
        return $?
      fi
      [[ "$ans" == "e" || "$ans" == "evet" || "$ans" == "y" || "$ans" == "yes" ]]
      return $?
      ;;
  esac
}

# Resolve XDG desktop directory safely
get_desktop_dir() {
  if command -v xdg-user-dir >/dev/null 2>&1; then
    local d
    d="$(xdg-user-dir DESKTOP 2>/dev/null || true)"
    if [[ -n "$d" && -d "$d" ]]; then
      printf "%s" "$d"
      return 0
    fi
  fi
  if [[ -d "${HOME}/Masaüstü" ]]; then
    printf "%s" "${HOME}/Masaüstü"
  elif [[ -d "${HOME}/Desktop" ]]; then
    printf "%s" "${HOME}/Desktop"
  else
    printf ""
  fi
}

# Resolve paths based on scope
resolve_paths() {
  if [[ "$SCOPE" == "system" ]]; then
    INSTALL_DIR="${CUSTOM_PREFIX:-/opt/${APP_SLUG}}"
    BIN_DIR="/usr/local/bin"
    ICON_ROOT="/usr/share/icons/hicolor"
    APP_ROOT="/usr/share/applications"
  else
    INSTALL_DIR="${CUSTOM_PREFIX:-${XDG_DATA_HOME:-${HOME}/.local/share}/${APP_SLUG}}"
    BIN_DIR="${HOME}/.local/bin"
    ICON_ROOT="${XDG_DATA_HOME:-${HOME}/.local/share}/icons/hicolor"
    APP_ROOT="${XDG_DATA_HOME:-${HOME}/.local/share}/applications"
  fi
  LAUNCHER_PATH="${BIN_DIR}/${BIN_NAME}"
}

register_default_browser() {
  local desktop_file="${DESKTOP_ID}.desktop"
  if command -v xdg-mime >/dev/null 2>&1; then
    xdg-mime default "$desktop_file" x-scheme-handler/http x-scheme-handler/https text/html application/xhtml+xml 2>/dev/null || true
  fi
  if command -v xdg-settings >/dev/null 2>&1; then
    xdg-settings set default-web-browser "$desktop_file" 2>/dev/null || true
  fi
  if command -v gio >/dev/null 2>&1; then
    gio mime x-scheme-handler/http "$desktop_file" 2>/dev/null || true
    gio mime x-scheme-handler/https "$desktop_file" 2>/dev/null || true
    gio mime text/html "$desktop_file" 2>/dev/null || true
  fi
  if command -v kwriteconfig6 >/dev/null 2>&1; then
    kwriteconfig6 --file kdeglobals --group General --key BrowserApplication "$desktop_file" 2>/dev/null || true
  elif command -v kwriteconfig5 >/dev/null 2>&1; then
    kwriteconfig5 --file kdeglobals --group General --key BrowserApplication "$desktop_file" 2>/dev/null || true
  fi
  if command -v kbuildsycoca6 >/dev/null 2>&1; then
    kbuildsycoca6 --noincremental 2>/dev/null || true
  elif command -v kbuildsycoca5 >/dev/null 2>&1; then
    kbuildsycoca5 --noincremental 2>/dev/null || true
  fi
}

refresh_desktop_caches() {
  if command -v gtk-update-icon-cache >/dev/null 2>&1; then
    gtk-update-icon-cache -f -t "$ICON_ROOT" 2>/dev/null || true
  fi
  if command -v update-desktop-database >/dev/null 2>&1; then
    update-desktop-database "$APP_ROOT" 2>/dev/null || true
  fi
  if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
    if command -v kbuildsycoca6 >/dev/null 2>&1; then
      kbuildsycoca6 --noincremental 2>/dev/null || true
    elif command -v kbuildsycoca5 >/dev/null 2>&1; then
      kbuildsycoca5 --noincremental 2>/dev/null || true
    fi
  fi
}

# -----------------------------------------------------------------------------
# UNINSTALL FLOW
# -----------------------------------------------------------------------------
run_uninstall() {
  local title
  title="$(msg uninst_title)"
  [[ "$UI_BACKEND" == "cli" ]] && print_cli_banner

  # Auto-detect installed location if not explicitly forced
  if [[ -z "$CUSTOM_PREFIX" && "$SCOPE" == "user" ]]; then
    local user_dir="${XDG_DATA_HOME:-${HOME}/.local/share}/${APP_SLUG}"
    if [[ ! -d "$user_dir" && -d "/opt/${APP_SLUG}" ]]; then
      SCOPE="system"
    fi
  fi
  resolve_paths

  local confirm_text
  # shellcheck disable=SC2059
  confirm_text="$(printf "$(msg uninst_confirm)" "$INSTALL_DIR" "$LAUNCHER_PATH")"
  if [[ "$ASSUME_YES" != "true" ]] && ! ui_yesno "$title" "$confirm_text" "no"; then
    printf "%s\n" "$(msg uninst_cancel)"
    exit 0
  fi

  if [[ "$SCOPE" == "system" && "${EUID:-$(id -u)}" -ne 0 ]]; then
    if [[ "$UI_BACKEND" != "cli" ]] && command -v pkexec >/dev/null 2>&1; then
      exec pkexec "$0" --uninstall --system --yes --lang "$LANG_CODE"
    elif command -v sudo >/dev/null 2>&1; then
      exec sudo "$0" --uninstall --system --yes --lang "$LANG_CODE"
    else
      ui_error "$title" "$(msg err_root)"
      exit 1
    fi
  fi

  rm -rf "$INSTALL_DIR"
  rm -f "$LAUNCHER_PATH"
  rm -f "${APP_ROOT}/${DESKTOP_ID}.desktop" "${APP_ROOT}/loom.desktop"
  for size in 16 22 24 32 48 64 128 256; do
    rm -f "${ICON_ROOT}/${size}x${size}/apps/loom.png" \
          "${ICON_ROOT}/${size}x${size}/apps/${DESKTOP_ID}.png"
  done
  rm -f "${ICON_ROOT}/scalable/apps/loom.svg" \
        "${ICON_ROOT}/scalable/apps/${DESKTOP_ID}.svg"

  local ddir
  ddir="$(get_desktop_dir)"
  if [[ -n "$ddir" && -f "${ddir}/Loom-Browser.desktop" ]]; then
    rm -f "${ddir}/Loom-Browser.desktop"
  fi

  refresh_desktop_caches
  ui_info "$title" "$(msg uninst_done)"
}

if [[ "$MODE" == "uninstall" ]]; then
  run_uninstall
  exit 0
fi

# -----------------------------------------------------------------------------
# INSTALL FLOW — Locate Payload
# -----------------------------------------------------------------------------
find_payload() {
  local candidates=()
  [[ -n "$SOURCE_DIR" ]] && candidates+=("$SOURCE_DIR")
  candidates+=(
    "${SCRIPT_DIR}/loom"
    "${SCRIPT_DIR}/../obj-loom/dist/bin"
  )
  for c in "${candidates[@]}"; do
    if [[ -d "$c" && ( -x "${c}/loom" || -x "${c}/firefox" ) ]]; then
      cd "$c" && pwd
      return 0
    fi
  done
  return 1
}

TITLE="$(msg title)"
[[ "$UI_BACKEND" == "cli" ]] && print_cli_banner

if ! PAYLOAD_DIR="$(find_payload)"; then
  ui_error "$TITLE" "$(msg err_no_payload)"
  exit 1
fi

APP_VERSION="1.0.0"
if [[ -f "${PAYLOAD_DIR}/application.ini" ]]; then
  parsed_ver="$(grep -E '^Version=' "${PAYLOAD_DIR}/application.ini" | head -n1 | cut -d= -f2- || true)"
  [[ -n "$parsed_ver" ]] && APP_VERSION="$parsed_ver"
fi
if [[ -f "${SCRIPT_DIR}/VERSION" ]]; then
  APP_VERSION="$(tr -d '[:space:]' < "${SCRIPT_DIR}/VERSION")"
fi

# -----------------------------------------------------------------------------
# Step 1: Choose Scope (User vs System)
# -----------------------------------------------------------------------------
if [[ "$ASSUME_YES" != "true" && -z "$CUSTOM_PREFIX" ]]; then
  welcome_text="$(printf "%b" "$(msg welcome)")"
  case "$UI_BACKEND" in
    kdialog)
      chosen="$(kdialog --title "$TITLE (${APP_VERSION})" --radiolist "$welcome_text" \
        user "$(msg scope_user)" on \
        system "$(msg scope_system)" off)" || {
          printf "%s\n" "$(msg cancelled)"
          exit 0
        }
      [[ "$chosen" == "system" ]] && SCOPE="system" || SCOPE="user"
      ;;
    zenity)
      chosen="$(zenity --list --radiolist \
        --title="$TITLE (${APP_VERSION})" \
        --text="$welcome_text" \
        --width=520 --height=280 \
        --column="" --column="ID" --column="Seçenek / Scope" \
        --hide-column=2 \
        TRUE user "$(msg scope_user)" \
        FALSE system "$(msg scope_system)" 2>/dev/null)" || {
          printf "%s\n" "$(msg cancelled)"
          exit 0
        }
      [[ "$chosen" == "system" ]] && SCOPE="system" || SCOPE="user"
      ;;
    cli)
      printf "%b\n\n" "$(msg welcome)"
      printf "  %s1)%s %s\n" "$C_ACCENT" "$C_RESET" "$(msg scope_user)"
      printf "  %s2)%s %s\n\n" "$C_ACCENT" "$C_RESET" "$(msg scope_system)"
      printf "Seçim / Choice [1]: "
      read -r choice || choice="1"
      [[ "$choice" == "2" ]] && SCOPE="system" || SCOPE="user"
      ;;
  esac
fi

# -----------------------------------------------------------------------------
# Step 2: Optional Features (Desktop Shortcut, Default Browser)
# -----------------------------------------------------------------------------
if [[ "$DO_SHORTCUT" == "ask" || "$DO_DEFAULT" == "ask" ]]; then
  if [[ "$ASSUME_YES" == "true" ]]; then
    [[ "$DO_SHORTCUT" == "ask" ]] && DO_SHORTCUT="no"
    [[ "$DO_DEFAULT" == "ask" ]] && DO_DEFAULT="no"
  else
    case "$UI_BACKEND" in
      kdialog)
        selected="$(kdialog --title "$TITLE" --checklist "$(msg opts_prompt)" \
          shortcut "$(msg opt_shortcut)" on \
          default "$(msg opt_default)" off)" || {
            printf "%s\n" "$(msg cancelled)"
            exit 0
          }
        [[ "$DO_SHORTCUT" == "ask" ]] && { [[ "$selected" == *shortcut* ]] && DO_SHORTCUT="yes" || DO_SHORTCUT="no"; }
        [[ "$DO_DEFAULT" == "ask" ]] && { [[ "$selected" == *default* ]] && DO_DEFAULT="yes" || DO_DEFAULT="no"; }
        ;;
      zenity)
        selected="$(zenity --list --checklist \
          --title="$TITLE" \
          --text="$(msg opts_prompt)" \
          --width=500 --height=250 \
          --column="" --column="ID" --column="Seçenek / Option" \
          --hide-column=2 \
          TRUE shortcut "$(msg opt_shortcut)" \
          FALSE default "$(msg opt_default)" 2>/dev/null)" || {
            printf "%s\n" "$(msg cancelled)"
            exit 0
          }
        [[ "$DO_SHORTCUT" == "ask" ]] && { [[ "$selected" == *shortcut* ]] && DO_SHORTCUT="yes" || DO_SHORTCUT="no"; }
        [[ "$DO_DEFAULT" == "ask" ]] && { [[ "$selected" == *default* ]] && DO_DEFAULT="yes" || DO_DEFAULT="no"; }
        ;;
      cli)
        if [[ "$DO_SHORTCUT" == "ask" ]]; then
          ui_yesno "$TITLE" "$(msg opt_shortcut)" "yes" && DO_SHORTCUT="yes" || DO_SHORTCUT="no"
        fi
        if [[ "$DO_DEFAULT" == "ask" ]]; then
          ui_yesno "$TITLE" "$(msg opt_default)" "no" && DO_DEFAULT="yes" || DO_DEFAULT="no"
        fi
        ;;
    esac
  fi
fi

# Escalate if system install requested without root
if [[ "$SCOPE" == "system" && "${EUID:-$(id -u)}" -ne 0 ]]; then
  extra_args=(--install --system --source "$PAYLOAD_DIR" --lang "$LANG_CODE" --yes --no-launch)
  [[ -n "$CUSTOM_PREFIX" ]] && extra_args+=(--prefix "$CUSTOM_PREFIX")
  extra_args+=(--no-shortcut --no-default)
  if [[ "$UI_BACKEND" != "cli" ]] && command -v pkexec >/dev/null 2>&1; then
    pkexec "$0" "${extra_args[@]}"
  elif command -v sudo >/dev/null 2>&1; then
    sudo "$0" "${extra_args[@]}"
  else
    ui_error "$TITLE" "$(msg err_root)"
    exit 1
  fi
  # Finish per-user integrations (desktop shortcut & default browser) as regular user
  resolve_paths
  if [[ "$DO_SHORTCUT" == "yes" ]]; then
    ddir="$(get_desktop_dir)"
    if [[ -n "$ddir" && -f "${APP_ROOT}/${DESKTOP_ID}.desktop" ]]; then
      cp -f "${APP_ROOT}/${DESKTOP_ID}.desktop" "${ddir}/Loom-Browser.desktop"
      chmod +x "${ddir}/Loom-Browser.desktop"
    fi
  fi
  if [[ "$DO_DEFAULT" == "yes" ]]; then
    register_default_browser
  fi
  if [[ "$DO_LAUNCH" == "ask" ]]; then
    # shellcheck disable=SC2059
    done_txt="$(printf "$(msg done_launch)" "$INSTALL_DIR" "$LAUNCHER_PATH")"
    if ui_yesno "$TITLE" "$done_txt" "yes"; then
      if [[ ! -d "$INSTALL_DIR" || "${IS_FRESH_INSTALL:-false}" == "true" ]]; then
        LOOM_SHOW_ONBOARDING=1 nohup "$LAUNCHER_PATH" >/dev/null 2>&1 &
      else
        nohup "$LAUNCHER_PATH" >/dev/null 2>&1 &
      fi
      disown || true
    fi
  elif [[ "$DO_LAUNCH" == "yes" ]]; then
    if [[ "${IS_FRESH_INSTALL:-false}" == "true" ]]; then
      LOOM_SHOW_ONBOARDING=1 nohup "$LAUNCHER_PATH" >/dev/null 2>&1 &
    else
      nohup "$LAUNCHER_PATH" >/dev/null 2>&1 &
    fi
    disown || true
  fi
  exit 0
fi

resolve_paths

# -----------------------------------------------------------------------------
# Step 3: Perform Installation (with progress UI)
# -----------------------------------------------------------------------------
DBUS_REF=""
cleanup_progress() {
  if [[ -n "$DBUS_REF" ]]; then
    if command -v qdbus6 >/dev/null 2>&1; then
      # shellcheck disable=SC2086
      qdbus6 $DBUS_REF close >/dev/null 2>&1 || true
    elif command -v qdbus >/dev/null 2>&1; then
      # shellcheck disable=SC2086
      qdbus $DBUS_REF close >/dev/null 2>&1 || true
    fi
    DBUS_REF=""
  fi
}
trap cleanup_progress EXIT

progress_set() {
  local pct="$1" label="$2"
  if [[ "$UI_BACKEND" == "kdialog" && -n "$DBUS_REF" ]]; then
    local qcmd=""
    command -v qdbus6 >/dev/null 2>&1 && qcmd="qdbus6"
    [[ -z "$qcmd" ]] && command -v qdbus >/dev/null 2>&1 && qcmd="qdbus"
    if [[ -n "$qcmd" ]]; then
      # shellcheck disable=SC2086
      "$qcmd" $DBUS_REF Set "" value "$pct" >/dev/null 2>&1 || true
      # shellcheck disable=SC2086
      "$qcmd" $DBUS_REF setLabelText "$label" >/dev/null 2>&1 || true
    fi
  elif [[ "$UI_BACKEND" == "cli" ]]; then
    printf "  %s[%3d%%]%s %s\n" "$C_ACCENT" "$pct" "$C_RESET" "$label"
  fi
}

do_install_steps() {
  progress_set 15 "$(msg prog_copy)"

  local tmp_dir="${INSTALL_DIR}.tmp.$$"
  rm -rf "$tmp_dir"
  mkdir -p "$tmp_dir"

  # Safe copy that dereferences valid symlinks while skipping any dangling ones
  python3 - "$PAYLOAD_DIR" "$tmp_dir" <<'PYEOF'
import os, shutil, sys
src_root, dst_root = sys.argv[1], sys.argv[2]
for dirpath, dirnames, filenames in os.walk(src_root, followlinks=True):
    rel = os.path.relpath(dirpath, src_root)
    dst_dir = dst_root if rel == "." else os.path.join(dst_root, rel)
    os.makedirs(dst_dir, exist_ok=True)
    for name in filenames:
        s = os.path.join(dirpath, name)
        d = os.path.join(dst_dir, name)
        if not os.path.exists(s):
            continue
        shutil.copy2(s, d, follow_symlinks=True)
PYEOF

  # Swap atomically as closely as possible
  local old_dir="${INSTALL_DIR}.old.$$"
  rm -rf "$old_dir"
  IS_FRESH_INSTALL="true"
  if [[ -d "$INSTALL_DIR" ]]; then
    IS_FRESH_INSTALL="false"
    mv "$INSTALL_DIR" "$old_dir"
  fi
  mkdir -p "$(dirname "$INSTALL_DIR")"
  mv "$tmp_dir" "$INSTALL_DIR"
  rm -rf "$old_dir"

  # Preserve .purgecaches so first startup refreshes localized chrome/CSS caches
  if [[ -d "${INSTALL_DIR}/browser" ]]; then
    touch "${INSTALL_DIR}/browser/.purgecaches"
  fi
  # One-shot marker ONLY for fresh user installs (never on updates)
  if [[ "$SCOPE" == "user" && "$IS_FRESH_INSTALL" == "true" ]]; then
    printf "1\n" > "${INSTALL_DIR}/.loom-show-onboarding" 2>/dev/null || true
  fi

  # Copy self + studio GUI into install dir so uninstall.sh launches the sleek UI too
  cp -f "$0" "${INSTALL_DIR}/uninstall.sh"
  chmod +x "${INSTALL_DIR}/uninstall.sh"
  if [[ -f "${SCRIPT_DIR}/loom-installer-gui.py" ]]; then
    cp -f "${SCRIPT_DIR}/loom-installer-gui.py" "${INSTALL_DIR}/loom-installer-gui.py"
    chmod +x "${INSTALL_DIR}/loom-installer-gui.py"
  fi

  # Create launcher wrapper
  mkdir -p "$BIN_DIR"
  local real_bin="${INSTALL_DIR}/loom"
  [[ ! -x "$real_bin" && -x "${INSTALL_DIR}/firefox" ]] && real_bin="${INSTALL_DIR}/firefox"
  cat > "$LAUNCHER_PATH" <<EOF
#!/usr/bin/env bash
exec "${real_bin}" "\$@"
EOF
  chmod +x "$LAUNCHER_PATH"

  progress_set 65 "$(msg prog_icons)"

  # Locate Aperture Loom icon sources
  local icon_src=""
  for cand in \
    "${PAYLOAD_DIR}/icons" \
    "${SCRIPT_DIR}/icons" \
    "${SCRIPT_DIR}/../firefox/browser/branding/unofficial" \
    "${SCRIPT_DIR}/../overlay/browser/branding/unofficial"; do
    if [[ -d "$cand" ]]; then
      icon_src="$cand"
      break
    fi
  done

  if [[ -n "$icon_src" ]]; then
    for size in 16 22 24 32 48 64 128 256; do
      local png=""
      [[ -f "${icon_src}/default${size}.png" ]] && png="${icon_src}/default${size}.png"
      [[ -z "$png" && -f "${icon_src}/loom-${size}.png" ]] && png="${icon_src}/loom-${size}.png"
      if [[ -n "$png" ]]; then
        mkdir -p "${ICON_ROOT}/${size}x${size}/apps"
        cp -f "$png" "${ICON_ROOT}/${size}x${size}/apps/loom.png"
        ln -sf "loom.png" "${ICON_ROOT}/${size}x${size}/apps/${DESKTOP_ID}.png"
      fi
    done

    local svg=""
    [[ -f "${icon_src}/loom.svg" ]] && svg="${icon_src}/loom.svg"
    [[ -z "$svg" && -f "${icon_src}/content/about-logo.svg" ]] && svg="${icon_src}/content/about-logo.svg"
    if [[ -n "$svg" ]]; then
      mkdir -p "${ICON_ROOT}/scalable/apps"
      cp -f "$svg" "${ICON_ROOT}/scalable/apps/loom.svg"
      ln -sf "loom.svg" "${ICON_ROOT}/scalable/apps/${DESKTOP_ID}.svg"
    fi
  fi

  progress_set 82 "$(msg prog_desktop)"

  mkdir -p "$APP_ROOT"
  cat > "${APP_ROOT}/${DESKTOP_ID}.desktop" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=${APP_NAME}
GenericName=Web Browser
GenericName[tr]=Web Tarayıcısı
Comment=Browser developed by Edap Digital
Comment[tr]=Edap Digital tarafından geliştirilen tarayıcı
Exec=${LAUNCHER_PATH} %u
Icon=loom
Terminal=false
Categories=Network;WebBrowser;
MimeType=text/html;text/xml;application/xhtml+xml;x-scheme-handler/http;x-scheme-handler/https;application/x-xpinstall;
StartupNotify=true
StartupWMClass=${DESKTOP_ID}
Actions=new-window;new-private-window;

[Desktop Action new-window]
Name=New Window
Name[tr]=Yeni Pencere
Exec=${LAUNCHER_PATH} --new-window %u

[Desktop Action new-private-window]
Name=New Private Window
Name[tr]=Yeni Gizli Pencere
Exec=${LAUNCHER_PATH} --private-window %u
EOF

  # Hidden alias matching standalone "loom" WM_CLASS / app_id
  cat > "${APP_ROOT}/loom.desktop" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=${APP_NAME}
Exec=${LAUNCHER_PATH} %u
Icon=loom
Terminal=false
NoDisplay=true
StartupNotify=true
StartupWMClass=loom
EOF

  if [[ "$DO_SHORTCUT" == "yes" && "${EUID:-$(id -u)}" -ne 0 ]]; then
    local ddir
    ddir="$(get_desktop_dir)"
    if [[ -n "$ddir" ]]; then
      cp -f "${APP_ROOT}/${DESKTOP_ID}.desktop" "${ddir}/Loom-Browser.desktop"
      chmod +x "${ddir}/Loom-Browser.desktop"
    fi
  fi

  refresh_desktop_caches

  if [[ "$DO_DEFAULT" == "yes" && "${EUID:-$(id -u)}" -ne 0 ]]; then
    progress_set 94 "$(msg prog_default)"
    register_default_browser
  fi

  progress_set 100 "$(msg prog_done)"
}

if [[ "$UI_BACKEND" == "kdialog" ]]; then
  DBUS_REF="$(kdialog --title "$TITLE" --progressbar "$(msg prog_copy)" 100 2>/dev/null || true)"
  do_install_steps
  cleanup_progress
elif [[ "$UI_BACKEND" == "zenity" ]]; then
  (
    echo "15"; echo "# $(msg prog_copy)"
    do_install_steps >/dev/null
    echo "100"; echo "# $(msg prog_done)"
  ) | zenity --progress --title="$TITLE" --percentage=0 --auto-close --no-cancel --width=440 2>/dev/null
else
  do_install_steps
fi

# -----------------------------------------------------------------------------
# Step 4: Finish & Optional Launch
# -----------------------------------------------------------------------------
if [[ "$DO_LAUNCH" == "no" || "$ASSUME_YES" == "true" ]]; then
  if [[ "$DO_LAUNCH" == "yes" ]]; then
    if [[ "${IS_FRESH_INSTALL:-false}" == "true" ]]; then
      LOOM_SHOW_ONBOARDING=1 nohup "$LAUNCHER_PATH" >/dev/null 2>&1 &
    else
      nohup "$LAUNCHER_PATH" >/dev/null 2>&1 &
    fi
    disown || true
  fi
  # shellcheck disable=SC2059
  ui_info "$TITLE" "$(printf "$(msg done_simple)" "$INSTALL_DIR" "$LAUNCHER_PATH")"
else
  # shellcheck disable=SC2059
  done_txt="$(printf "$(msg done_launch)" "$INSTALL_DIR" "$LAUNCHER_PATH")"
  if ui_yesno "$TITLE" "$done_txt" "yes"; then
    if [[ "${IS_FRESH_INSTALL:-false}" == "true" ]]; then
      LOOM_SHOW_ONBOARDING=1 nohup "$LAUNCHER_PATH" >/dev/null 2>&1 &
    else
      nohup "$LAUNCHER_PATH" >/dev/null 2>&1 &
    fi
    disown || true
  fi
fi
