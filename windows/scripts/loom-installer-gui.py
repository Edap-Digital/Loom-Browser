#!/usr/bin/env python3
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
"""
Loom Browser — Studio Cross-Platform (Windows & Linux) Setup & Management Wizard
by Edap Digital

Bespoke dark-matte Qt6 (PySide6 / PyQt6) desktop installer featuring:
  - Obsidian palette + embedded Aperture Loom SVG emblem matching Loom Browser
  - Automatic existing-installation detector (Open / Open Folder / Update / Uninstall)
  - Scope cards (Current User vs System-Wide), custom folder picker & free-space check
  - Native Windows Start Menu / Desktop .lnk shortcuts, Add/Remove Programs & Default Browser registry
  - Custom animated pill toggle switches & smooth custom-painted progress bar
  - Live TR / EN language switcher
  - Offscreen screenshot capture mode (--screenshot-dir) for automated UI review
"""

from __future__ import annotations

import argparse
import ctypes
import locale
import os
import shutil
import stat
import subprocess
import sys
import time
from dataclasses import dataclass
from pathlib import Path

IS_WINDOWS = sys.platform == "win32"
if IS_WINDOWS:
    import winreg

# Exit code 42 signals wrapper scripts to fall back gracefully to native CLI/wizard
QT_UNAVAILABLE_EXIT = 42

try:
    from PySide6 import QtCore, QtGui, QtSvg, QtWidgets
    from PySide6.QtCore import Qt, Signal
    QT_BINDING = "PySide6"
except ImportError:
    try:
        from PyQt6 import QtCore, QtGui, QtSvg, QtWidgets
        from PyQt6.QtCore import Qt, pyqtSignal as Signal
        QT_BINDING = "PyQt6"
    except ImportError:
        sys.exit(QT_UNAVAILABLE_EXIT)


APP_NAME = "Loom Browser"
APP_SLUG = "loom-browser"
APP_WIN_DIR = "Loom Browser"
BIN_NAME = "loom.exe" if IS_WINDOWS else "loom"
DESKTOP_ID = "loom-default"
ARCH = "x86_64"

APERTURE_LOGO_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="loom-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1c1f27"/>
      <stop offset="100%" stop-color="#0b0c10"/>
    </linearGradient>
    <linearGradient id="loom-rim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0.05"/>
    </linearGradient>
  </defs>
  <rect x="20" y="20" width="472" height="472" rx="112" fill="url(#loom-bg)"/>
  <rect x="22" y="22" width="468" height="468" rx="110" fill="none" stroke="url(#loom-rim)" stroke-width="4"/>
  <rect x="112" y="112" width="288" height="288" rx="70" fill="none" stroke="#f3f5f9" stroke-opacity="0.18" stroke-width="20"/>
  <path d="M170 162 L170 308 C170 328 186 344 206 344 L344 344" fill="none" stroke="#f4f6fa" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M242 172 L242 268 L334 268" fill="none" stroke="#9aa3b2" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" opacity="0.62"/>
  <circle cx="330" cy="184" r="26" fill="#d3bfa7"/>
</svg>"""


# ---------------------------------------------------------------------------
# Bilingual TR / EN Dictionary
# ---------------------------------------------------------------------------
STRINGS: dict[str, dict[str, str]] = {
    "tr": {
        "win_title": "Loom Browser Kurulumu",
        "byline": "by Edap Digital",
        "step_1": "Karşılama",
        "step_2": "Seçenekler",
        "step_3": "Kurulum",
        "step_4": "Hazır",
        "pill_setup": "KURULUM SİHİRBAZI",
        "pill_manage": "KURULUM YÖNETİCİSİ",
        "pill_uninstall": "KALDIRMA",
        "payload_chip": "Paket · {size}",
        "payload_missing_chip": "Yönetim modu",
        "welcome_title_fresh": "Loom Browser'a Hoş Geldiniz",
        "welcome_sub_fresh": "Hız, sakinlik ve düşük bellek tüketimi için tasarlanmış Gecko tabanlı masaüstü tarayıcı.",
        "welcome_title_installed": "Loom Browser Kurulu",
        "welcome_sub_installed": "Sisteminizde mevcut bir kurulum algılandı. Hemen açabilir, güncelleyebilir veya kaldırabilirsiniz.",
        "feat1_title": "Akıllı RAM Tasarrufu",
        "feat1_desc": "Hareketsiz arka plan sekmelerini otomatik uyutarak belleği ferah tutar.",
        "feat2_title": "Çalışma Alanları ve Konteynerler",
        "feat2_desc": "İş, geliştirme ve kişisel oturumları tek tıkla izole alanlara ayırır.",
        "feat3_title": "Sakin Obsidian Stüdyo",
        "feat3_desc": "Loom Studio, Glance önizleme, temiz link kopyalama ve gizlilik kalkanı.",
        "fresh_hint": "Sistemde mevcut bir Loom kurulumu bulunmadı · Temiz kuruluma hazır.",
        "installed_badge": "KURULU",
        "scope_tag_user": "Kullanıcı",
        "scope_tag_system": "Sistem",
        "meta_path": "Konum",
        "meta_launcher": "Başlatıcı",
        "meta_integration": "Entegrasyon",
        "meta_size": "Disk Boyutu",
        "calculating": "hesaplanıyor…",
        "in_path": "PATH içinde",
        "menu_ok": "Menü ✓",
        "menu_no": "Menü —",
        "desktop_ok": "Masaüstü ✓",
        "desktop_no": "Masaüstü —",
        "default_ok": "Varsayılan ✓",
        "default_no": "Varsayılan —",
        "find_tip": "Açmak için KDE/GNOME uygulama menüsünde \"Loom Browser\" arayın veya masaüstü kısayoluna çift tıklayın.",
        "btn_open_browser": "Tarayıcıyı Aç",
        "btn_open_folder": "Klasörü Aç",
        "btn_uninstall": "Kaldır",
        "btn_cancel": "İptal",
        "btn_close": "Kapat",
        "btn_back": "← Geri",
        "btn_start": "Kuruluma Başla →",
        "btn_update": "Güncelle / Yeniden Kur →",
        "btn_no_payload": "Kurulum Paketi Yok",
        "no_payload_note": "Yanında kurulum dosyaları (loom/) bulunmadı. Yalnızca mevcut kurulumu açabilir veya kaldırabilirsiniz.",
        "opt_title": "Kurulum Seçenekleri",
        "opt_sub": "Kurulum kapsamını, hedef klasörü ve masaüstü entegrasyonlarını seçin.",
        "opt_user_title": "Mevcut Kullanıcı",
        "opt_user_badge": "Önerilen",
        "opt_user_desc": "Yalnızca hesabınız için kurar.\nYönetici şifresi gerektirmez.",
        "opt_sys_title": "Tüm Sistem",
        "opt_sys_badge": "Yönetici",
        "opt_sys_desc": "/opt altına tüm kullanıcılar için\nkurar (pkexec onayı ister).",
        "opt_path_label": "Kurulum Klasörü",
        "opt_browse": "Gözat…",
        "opt_browse_title": "Loom Browser kurulum klasörünü seçin",
        "opt_space": "Gereken: ~{req}  ·  Boş alan: {free}",
        "opt_space_low": "Uyarı: Yetersiz disk alanı! Gereken: ~{req}, Boş: {free}",
        "opt_switches_label": "Masaüstü Entegrasyonu",
        "sw_shortcut_title": "Masaüstü kısayolu oluştur",
        "sw_shortcut_desc": "Masaüstünüze Loom-Browser.desktop simgesi ekler.",
        "sw_menu_title": "Uygulama menüsü ve Wayland simgesi",
        "sw_menu_desc": "Aperture Loom simgeleri ve görev çubuğu eşleştirmesi.",
        "sw_default_title": "Varsayılan web tarayıcısı yap",
        "sw_default_desc": "http / https bağlantıları doğrudan Loom ile açılır.",
        "btn_install_now": "Şimdi Kur →",
        "btn_update_now": "Güncellemeyi Başlat →",
        "prog_title_install": "Loom Browser Kuruluyor",
        "prog_title_update": "Loom Browser Güncelleniyor",
        "prog_sub": "Lütfen bekleyin, dosyalar doğrulanarak yerleştiriliyor. Mevcut profilleriniz etkilenmez.",
        "prog_prep": "Dosyalar taranıyor…",
        "prog_admin": "Yönetici onayı bekleniyor (pkexec)…",
        "prog_step_1": "Tarayıcı dosyaları kopyalanıyor",
        "prog_step_2": "Aperture Loom simgeleri ve Wayland kaydı kuruluyor",
        "prog_step_3": "Başlatıcı ve masaüstü kısayolları oluşturuluyor",
        "prog_step_4": "Uygulama menüsü önbellekleri yenileniyor",
        "prog_err_title": "Kurulum tamamlanamadı",
        "btn_back_opts": "← Seçeneklere Dön",
        "done_title": "Kurulum Tamamlandı",
        "done_sub": "Loom Browser başarıyla kuruldu. Başlatıldığında özelleştirme sihirbazı otomatik açılacak.",
        "done_sub_update": "Loom Browser başarıyla güncellendi ve kullanıma hazır.",
        "done_dir": "Kurulum Dizini",
        "done_cmd": "Terminal Komutu",
        "done_menu": "Uygulama Menüsü",
        "done_menu_val": "Loom Browser",
        "done_menu_desk": "Loom Browser · Masaüstü kısayolu eklendi",
        "btn_launch_loom": "Loom Browser'ı Başlat",
        "uninst_title": "Loom Browser'ı Kaldır",
        "uninst_sub": "Aşağıdaki uygulama dosyaları ve kısayollar sistemden temizlenecek.",
        "uninst_item_dir": "Program dizini",
        "uninst_item_bin": "Başlatıcı komutu",
        "uninst_item_desk": "Menü ve simgeler",
        "uninst_item_short": "Masaüstü kısayolu",
        "uninst_safe": "✓  Kullanıcı profiliniz (yer imleri, parolalar, geçmiş ve çalışma alanları) GÜVENLE KORUNUR.",
        "uninst_btn_confirm": "Loom'u Kaldır",
        "uninst_working": "Loom Browser kaldırılıyor…",
        "uninst_done_title": "Kaldırma Tamamlandı",
        "uninst_done_sub": "Loom Browser sistemden kaldırıldı. Profil verileriniz korundu.",
        "uninst_reinstall": "Yeniden Kur",
        "btn_abort": "← Vazgeç",
    },
    "en": {
        "win_title": "Loom Browser Setup",
        "byline": "by Edap Digital",
        "step_1": "Welcome",
        "step_2": "Options",
        "step_3": "Install",
        "step_4": "Ready",
        "pill_setup": "SETUP WIZARD",
        "pill_manage": "INSTALL MANAGER",
        "pill_uninstall": "UNINSTALL",
        "payload_chip": "Bundle · {size}",
        "payload_missing_chip": "Manage mode",
        "welcome_title_fresh": "Welcome to Loom Browser",
        "welcome_sub_fresh": "A calm, fast, memory-conscious Gecko desktop browser crafted by Edap Digital.",
        "welcome_title_installed": "Loom Browser Is Installed",
        "welcome_sub_installed": "An existing installation was detected. Launch, update, inspect, or remove it right here.",
        "feat1_title": "Smart RAM Saver",
        "feat1_desc": "Automatically puts inactive background tabs to sleep to keep memory light.",
        "feat2_title": "Workspaces & Containers",
        "feat2_desc": "Separate work, dev, and personal sessions into clean isolated spaces.",
        "feat3_title": "Calm Obsidian Studio",
        "feat3_desc": "Loom Studio, Glance previews, Clean Copy links, and built-in Privacy Shield.",
        "fresh_hint": "No existing Loom installation found · Ready for a clean install.",
        "installed_badge": "INSTALLED",
        "scope_tag_user": "User",
        "scope_tag_system": "System",
        "meta_path": "Location",
        "meta_launcher": "Launcher",
        "meta_integration": "Integration",
        "meta_size": "Disk Size",
        "calculating": "calculating…",
        "in_path": "on PATH",
        "menu_ok": "Menu ✓",
        "menu_no": "Menu —",
        "desktop_ok": "Desktop ✓",
        "desktop_no": "Desktop —",
        "default_ok": "Default ✓",
        "default_no": "Default —",
        "find_tip": "Search for \"Loom Browser\" in your application launcher or double-click the desktop shortcut.",
        "btn_open_browser": "Launch Loom",
        "btn_open_folder": "Open Folder",
        "btn_uninstall": "Uninstall",
        "btn_cancel": "Cancel",
        "btn_close": "Close",
        "btn_back": "← Back",
        "btn_start": "Begin Setup →",
        "btn_update": "Update / Reinstall →",
        "btn_no_payload": "No Installer Bundle",
        "no_payload_note": "No local loom/ payload was found nearby. You can still launch or uninstall your installed copy.",
        "opt_title": "Installation Options",
        "opt_sub": "Choose installation scope, destination folder, and desktop integration.",
        "opt_user_title": "Current User",
        "opt_user_badge": "Recommended",
        "opt_user_desc": "Installs for your account only.\nNo administrator password needed.",
        "opt_sys_title": "System-Wide",
        "opt_sys_badge": "Admin",
        "opt_sys_desc": "Installs under /opt for all users\n(requires pkexec authorization).",
        "opt_path_label": "Install Folder",
        "opt_browse": "Browse…",
        "opt_browse_title": "Choose Loom Browser installation folder",
        "opt_space": "Required: ~{req}  ·  Available: {free}",
        "opt_space_low": "Warning: Low disk space! Required: ~{req}, Available: {free}",
        "opt_switches_label": "Desktop Integration",
        "sw_shortcut_title": "Create desktop shortcut",
        "sw_shortcut_desc": "Adds Loom-Browser.desktop to your Desktop folder.",
        "sw_menu_title": "Application menu & Wayland icon",
        "sw_menu_desc": "Installs Aperture Loom icons and taskbar matching.",
        "sw_default_title": "Set as default web browser",
        "sw_default_desc": "Opens http / https links directly in Loom.",
        "btn_install_now": "Install Now →",
        "btn_update_now": "Start Update →",
        "prog_title_install": "Installing Loom Browser",
        "prog_title_update": "Updating Loom Browser",
        "prog_sub": "Please wait while files are copied and verified. Your existing profiles remain untouched.",
        "prog_prep": "Scanning files…",
        "prog_admin": "Waiting for administrator authorization (pkexec)…",
        "prog_step_1": "Copying browser runtime files",
        "prog_step_2": "Installing Aperture Loom icons & Wayland entry",
        "prog_step_3": "Creating launcher & desktop shortcuts",
        "prog_step_4": "Refreshing desktop & menu caches",
        "prog_err_title": "Installation could not finish",
        "btn_back_opts": "← Back to Options",
        "done_title": "Installation Complete",
        "done_sub": "Loom Browser is installed. The customization wizard will open automatically on launch.",
        "done_sub_update": "Loom Browser has been updated and is ready to use.",
        "done_dir": "Install Folder",
        "done_cmd": "Terminal Command",
        "done_menu": "App Menu",
        "done_menu_val": "Loom Browser",
        "done_menu_desk": "Loom Browser · Desktop shortcut added",
        "btn_launch_loom": "Launch Loom Browser",
        "uninst_title": "Uninstall Loom Browser",
        "uninst_sub": "The following application files and shortcuts will be removed.",
        "uninst_item_dir": "Application directory",
        "uninst_item_bin": "Launcher wrapper",
        "uninst_item_desk": "Menu & icons",
        "uninst_item_short": "Desktop shortcut",
        "uninst_safe": "✓  Your user profile (bookmarks, passwords, history & workspaces) is SAFELY PRESERVED.",
        "uninst_btn_confirm": "Remove Loom",
        "uninst_working": "Removing Loom Browser…",
        "uninst_done_title": "Uninstall Complete",
        "uninst_done_sub": "Loom Browser was removed. Your profile data was preserved.",
        "uninst_reinstall": "Reinstall",
        "btn_abort": "← Cancel",
    },
}

if IS_WINDOWS:
    STRINGS["tr"].update({
        "find_tip": "Açmak için Windows Başlat Menüsü'nde \"Loom Browser\" arayın veya masaüstü kısayoluna çift tıklayın.",
        "opt_sys_desc": "Program Files altına tüm kullanıcılar için\nkurar (Windows UAC yönetici onayı ister).",
        "sw_shortcut_desc": "Masaüstünüze Loom Browser kısayolu (.lnk) ekler.",
        "sw_menu_title": "Başlat Menüsü ve Windows entegrasyonu",
        "sw_menu_desc": "Başlat Menüsü kısayolu, Program Ekle/Kaldır ve görev çubuğu simgesi.",
        "sw_default_desc": "Windows Varsayılan Uygulamalar kaydını ekler ve seçim ekranını açar.",
        "prog_admin": "Windows yönetici onayı (UAC) bekleniyor…",
        "prog_step_2": "Aperture Loom simgeleri ve Windows kayıtları kuruluyor",
        "prog_step_3": "Başlat Menüsü ve masaüstü kısayolları oluşturuluyor",
        "prog_step_4": "Windows kabuk ve simge önbellekleri yenileniyor",
        "done_cmd": "Uygulama Yolu",
        "done_menu": "Başlat Menüsü",
        "uninst_item_bin": "Uygulama yürütücüsü",
        "uninst_item_desk": "Başlat Menüsü ve Kayıt Defteri",
    })
    STRINGS["en"].update({
        "find_tip": "Search for \"Loom Browser\" in the Windows Start Menu or double-click the desktop shortcut.",
        "opt_sys_desc": "Installs under Program Files for all users\n(requires Windows UAC administrator approval).",
        "sw_shortcut_desc": "Adds a Loom Browser shortcut (.lnk) to your Desktop.",
        "sw_menu_title": "Start Menu & Windows integration",
        "sw_menu_desc": "Start Menu shortcut, Add/Remove Programs entry, and taskbar icon.",
        "sw_default_desc": "Registers Loom in Windows Default Apps and opens system settings.",
        "prog_admin": "Waiting for Windows administrator approval (UAC)…",
        "prog_step_2": "Installing Aperture Loom icons & Windows registry entries",
        "prog_step_3": "Creating Start Menu & desktop shortcuts",
        "prog_step_4": "Refreshing Windows shell & icon caches",
        "done_cmd": "Executable",
        "done_menu": "Start Menu",
        "uninst_item_bin": "Application executable",
        "uninst_item_desk": "Start Menu & Registry",
    })


# ---------------------------------------------------------------------------
# Filesystem & System Helpers
# ---------------------------------------------------------------------------
def fmt_bytes(num: int | float) -> str:
    n = float(max(0, num))
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if n < 1024.0 or unit == "TB":
            if unit == "B":
                return f"{int(n)} B"
            return f"{n:.0f} {unit}" if n >= 100 else f"{n:.1f} {unit}"
        n /= 1024.0
    return f"{n:.1f} TB"


def read_app_version(folder: Path, fallback: str = "1.0.0") -> str:
    ini = folder / "application.ini"
    if ini.is_file():
        try:
            for line in ini.read_text(encoding="utf-8", errors="ignore").splitlines():
                if line.startswith("Version="):
                    val = line.split("=", 1)[1].strip()
                    if val:
                        return val
        except OSError:
            pass
    return fallback


def is_admin() -> bool:
    if IS_WINDOWS:
        try:
            return bool(ctypes.windll.shell32.IsUserAnAdmin())
        except Exception:
            return False
    return os.geteuid() == 0


def get_xdg_data_home() -> Path:
    val = os.environ.get("XDG_DATA_HOME", "").strip()
    return Path(val) if val else Path.home() / ".local" / "share"


def get_desktop_dir() -> Path | None:
    if IS_WINDOWS:
        try:
            with winreg.OpenKey(
                winreg.HKEY_CURRENT_USER,
                r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders",
            ) as key:
                val, _ = winreg.QueryValueEx(key, "Desktop")
                expanded = os.path.expandvars(str(val))
                if expanded and Path(expanded).is_dir():
                    return Path(expanded)
        except Exception:
            pass
        for cand in (Path.home() / "Desktop", Path.home() / "OneDrive" / "Desktop"):
            if cand.is_dir():
                return cand
        return None

    if shutil.which("xdg-user-dir"):
        try:
            out = subprocess.check_output(
                ["xdg-user-dir", "DESKTOP"], text=True, timeout=2
            ).strip()
            if out and Path(out).is_dir():
                return Path(out)
        except Exception:
            pass
    for name in ("Masaüstü", "Desktop"):
        cand = Path.home() / name
        if cand.is_dir():
            return cand
    return None


def is_default_browser() -> bool:
    if IS_WINDOWS:
        try:
            with winreg.OpenKey(
                winreg.HKEY_CURRENT_USER,
                r"Software\Microsoft\Windows\Shell\Associations\UrlAssociations\http\UserChoice",
            ) as key:
                prog_id, _ = winreg.QueryValueEx(key, "ProgId")
                return "loom" in str(prog_id).lower()
        except Exception:
            return False

    if not shutil.which("xdg-settings"):
        return False
    try:
        out = subprocess.check_output(
            ["xdg-settings", "get", "default-web-browser"],
            text=True,
            stderr=subprocess.DEVNULL,
            timeout=2,
        ).strip()
        return out in (f"{DESKTOP_ID}.desktop", "loom.desktop")
    except Exception:
        return False


def is_dir_on_path(target_dir: Path) -> bool:
    resolved = os.path.normcase(os.path.normpath(str(target_dir)))
    for part in os.environ.get("PATH", "").split(os.pathsep):
        if part and os.path.normcase(os.path.normpath(os.path.expanduser(part))) == resolved:
            return True
    return False


def shorten_home(path: Path | str) -> str:
    s = str(path)
    if IS_WINDOWS:
        return s
    home = str(Path.home())
    if s == home:
        return "~"
    if s.startswith(home + os.sep):
        return "~" + s[len(home):]
    return s


def scope_paths(scope: str, custom_prefix: str = "") -> tuple[Path, Path, Path, Path]:
    if IS_WINDOWS:
        if scope == "system":
            prog_files = Path(os.environ.get("ProgramFiles", r"C:\Program Files"))
            prog_data = Path(os.environ.get("ProgramData", r"C:\ProgramData"))
            install_dir = Path(custom_prefix) if custom_prefix else prog_files / APP_WIN_DIR
            bin_dir = install_dir
            icon_root = install_dir / "icons"
            app_root = prog_data / "Microsoft" / "Windows" / "Start Menu" / "Programs"
        else:
            local_app = Path(os.environ.get("LOCALAPPDATA", str(Path.home() / "AppData" / "Local")))
            roaming_app = Path(os.environ.get("APPDATA", str(Path.home() / "AppData" / "Roaming")))
            install_dir = Path(custom_prefix) if custom_prefix else local_app / APP_WIN_DIR
            bin_dir = install_dir
            icon_root = install_dir / "icons"
            app_root = roaming_app / "Microsoft" / "Windows" / "Start Menu" / "Programs"
        return install_dir, bin_dir, icon_root, app_root

    if scope == "system":
        install_dir = Path(custom_prefix) if custom_prefix else Path(f"/opt/{APP_SLUG}")
        bin_dir = Path("/usr/local/bin")
        icon_root = Path("/usr/share/icons/hicolor")
        app_root = Path("/usr/share/applications")
    else:
        data_home = get_xdg_data_home()
        install_dir = Path(custom_prefix) if custom_prefix else data_home / APP_SLUG
        bin_dir = Path.home() / ".local" / "bin"
        icon_root = data_home / "icons" / "hicolor"
        app_root = data_home / "applications"
    return install_dir, bin_dir, icon_root, app_root


def _find_browser_exe(folder: Path) -> Path | None:
    names = ("loom.exe", "firefox.exe") if IS_WINDOWS else ("loom", "firefox")
    for name in names:
        p = folder / name
        if p.is_file():
            return p
    return None


def _create_windows_shortcut(
    lnk_path: Path,
    target_exe: Path,
    icon_path: Path | None,
    working_dir: Path,
    description: str = "Loom Browser — by Edap Digital",
) -> None:
    if not IS_WINDOWS:
        return
    lnk_path.parent.mkdir(parents=True, exist_ok=True)
    esc = lambda s: str(s).replace("'", "''")
    icon_loc = f"{esc(icon_path)},0" if (icon_path and icon_path.is_file()) else f"{esc(target_exe)},0"
    ps = (
        "$ws = New-Object -ComObject WScript.Shell; "
        f"$sc = $ws.CreateShortcut('{esc(lnk_path)}'); "
        f"$sc.TargetPath = '{esc(target_exe)}'; "
        f"$sc.WorkingDirectory = '{esc(working_dir)}'; "
        f"$sc.IconLocation = '{icon_loc}'; "
        f"$sc.Description = '{esc(description)}'; "
        "$sc.Save()"
    )
    subprocess.run(
        ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ps],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        check=False,
    )


def _register_windows_app(
    scope: str,
    install_dir: Path,
    exe_path: Path,
    icon_path: Path | None,
    version: str,
    size_kb: int,
) -> None:
    if not IS_WINDOWS:
        return
    root_hive = winreg.HKEY_LOCAL_MACHINE if scope == "system" else winreg.HKEY_CURRENT_USER
    ico_ref = str(icon_path) if (icon_path and icon_path.is_file()) else str(exe_path)
    uninst_bat = install_dir / "uninstall.bat"
    uninst_cmd = f'"{uninst_bat}"' if uninst_bat.is_file() else f'powershell -NoProfile -ExecutionPolicy Bypass -File "{install_dir / "install-loom-windows.ps1"}" -Uninstall'

    # 1. Add/Remove Programs
    with winreg.CreateKey(root_hive, r"Software\Microsoft\Windows\CurrentVersion\Uninstall\LoomBrowser") as k:
        winreg.SetValueEx(k, "DisplayName", 0, winreg.REG_SZ, APP_NAME)
        winreg.SetValueEx(k, "DisplayVersion", 0, winreg.REG_SZ, version)
        winreg.SetValueEx(k, "Publisher", 0, winreg.REG_SZ, "Edap Digital")
        winreg.SetValueEx(k, "InstallLocation", 0, winreg.REG_SZ, str(install_dir))
        winreg.SetValueEx(k, "DisplayIcon", 0, winreg.REG_SZ, f"{ico_ref},0")
        winreg.SetValueEx(k, "UninstallString", 0, winreg.REG_SZ, uninst_cmd)
        winreg.SetValueEx(k, "NoModify", 0, winreg.REG_DWORD, 1)
        winreg.SetValueEx(k, "NoRepair", 0, winreg.REG_DWORD, 1)
        winreg.SetValueEx(k, "EstimatedSize", 0, winreg.REG_DWORD, max(1, int(size_kb)))

    # 2. App Paths
    with winreg.CreateKey(root_hive, r"Software\Microsoft\Windows\CurrentVersion\App Paths\loom.exe") as k:
        winreg.SetValueEx(k, "", 0, winreg.REG_SZ, str(exe_path))
        winreg.SetValueEx(k, "Path", 0, winreg.REG_SZ, str(install_dir))

    # 3. Default Browser Capabilities (StartMenuInternet + RegisteredApplications)
    cap_path = r"Software\Clients\StartMenuInternet\LoomBrowser\Capabilities"
    with winreg.CreateKey(root_hive, r"Software\Clients\StartMenuInternet\LoomBrowser") as k:
        winreg.SetValueEx(k, "", 0, winreg.REG_SZ, APP_NAME)
    with winreg.CreateKey(root_hive, r"Software\Clients\StartMenuInternet\LoomBrowser\DefaultIcon") as k:
        winreg.SetValueEx(k, "", 0, winreg.REG_SZ, f"{ico_ref},0")
    with winreg.CreateKey(root_hive, r"Software\Clients\StartMenuInternet\LoomBrowser\shell\open\command") as k:
        winreg.SetValueEx(k, "", 0, winreg.REG_SZ, f'"{exe_path}"')
    with winreg.CreateKey(root_hive, cap_path) as k:
        winreg.SetValueEx(k, "ApplicationName", 0, winreg.REG_SZ, APP_NAME)
        winreg.SetValueEx(k, "ApplicationDescription", 0, winreg.REG_SZ, "Minimalist, memory-conscious Gecko web browser by Edap Digital")
        winreg.SetValueEx(k, "ApplicationIcon", 0, winreg.REG_SZ, f"{ico_ref},0")
    with winreg.CreateKey(root_hive, cap_path + r"\URLAssociations") as k:
        winreg.SetValueEx(k, "http", 0, winreg.REG_SZ, "LoomURL")
        winreg.SetValueEx(k, "https", 0, winreg.REG_SZ, "LoomURL")
    with winreg.CreateKey(root_hive, cap_path + r"\FileAssociations") as k:
        for ext in (".htm", ".html", ".shtml", ".xhtml", ".xht", ".pdf"):
            winreg.SetValueEx(k, ext, 0, winreg.REG_SZ, "LoomHTML")
    with winreg.CreateKey(root_hive, r"Software\RegisteredApplications") as k:
        winreg.SetValueEx(k, "LoomBrowser", 0, winreg.REG_SZ, cap_path)
    for prog_id, desc in (("LoomURL", "Loom Browser URL"), ("LoomHTML", "Loom Browser HTML Document")):
        with winreg.CreateKey(root_hive, rf"Software\Classes\{prog_id}") as k:
            winreg.SetValueEx(k, "", 0, winreg.REG_SZ, desc)
        with winreg.CreateKey(root_hive, rf"Software\Classes\{prog_id}\DefaultIcon") as k:
            winreg.SetValueEx(k, "", 0, winreg.REG_SZ, f"{ico_ref},0")
        with winreg.CreateKey(root_hive, rf"Software\Classes\{prog_id}\shell\open\command") as k:
            winreg.SetValueEx(k, "", 0, winreg.REG_SZ, f'"{exe_path}" -url "%1"')


def _delete_reg_tree(hive, subkey: str) -> None:
    if not IS_WINDOWS:
        return
    try:
        with winreg.OpenKey(hive, subkey, 0, winreg.KEY_READ | winreg.KEY_WRITE) as k:
            while True:
                try:
                    child = winreg.EnumKey(k, 0)
                    _delete_reg_tree(hive, f"{subkey}\\{child}")
                except OSError:
                    break
        winreg.DeleteKey(hive, subkey)
    except OSError:
        pass


def _unregister_windows_app(scope: str) -> None:
    if not IS_WINDOWS:
        return
    root_hive = winreg.HKEY_LOCAL_MACHINE if scope == "system" else winreg.HKEY_CURRENT_USER
    for key in (
        r"Software\Microsoft\Windows\CurrentVersion\Uninstall\LoomBrowser",
        r"Software\Microsoft\Windows\CurrentVersion\App Paths\loom.exe",
        r"Software\Clients\StartMenuInternet\LoomBrowser",
        r"Software\Classes\LoomURL",
        r"Software\Classes\LoomHTML",
    ):
        _delete_reg_tree(root_hive, key)
    try:
        with winreg.OpenKey(root_hive, r"Software\RegisteredApplications", 0, winreg.KEY_SET_VALUE) as k:
            winreg.DeleteValue(k, "LoomBrowser")
    except OSError:
        pass


def open_folder(folder: Path | str) -> None:
    if IS_WINDOWS:
        launch_detached(["explorer.exe", str(folder)])
    else:
        launch_detached(["xdg-open", str(folder)])


@dataclass
class InstalledCopy:
    scope: str
    install_dir: Path
    launcher: Path
    version: str
    has_menu: bool
    has_desktop_shortcut: bool
    is_default: bool
    launcher_on_path: bool
    size_bytes: int | None = None

    @property
    def exec_path(self) -> Path:
        if IS_WINDOWS:
            found = _find_browser_exe(self.install_dir)
            return found if found else self.launcher
        if self.launcher.is_file() and os.access(self.launcher, os.X_OK):
            return self.launcher
        for name in ("loom", "firefox"):
            p = self.install_dir / name
            if p.is_file() and os.access(p, os.X_OK):
                return p
        return self.launcher


def detect_existing_install(custom_prefix: str = "") -> InstalledCopy | None:
    candidates: list[tuple[str, Path]] = []
    if custom_prefix:
        p = Path(custom_prefix)
        if IS_WINDOWS:
            pf = os.environ.get("ProgramFiles", r"C:\Program Files").lower()
            candidates.append(("system" if str(p).lower().startswith(pf) else "user", p))
        else:
            candidates.append(("system" if str(p).startswith(("/opt", "/usr")) else "user", p))

    if IS_WINDOWS:
        u_dir, _, _, _ = scope_paths("user")
        s_dir, _, _, _ = scope_paths("system")
        candidates.append(("user", u_dir))
        candidates.append(("system", s_dir))
    else:
        candidates.append(("user", get_xdg_data_home() / APP_SLUG))
        candidates.append(("system", Path(f"/opt/{APP_SLUG}")))

    ddir = get_desktop_dir()
    short_name = f"{APP_NAME}.lnk" if IS_WINDOWS else "Loom-Browser.desktop"
    has_short = bool(ddir and (ddir / short_name).is_file())
    default_now = is_default_browser()

    seen: set[str] = set()
    for scope, folder in candidates:
        key = os.path.normcase(str(folder))
        if key in seen:
            continue
        seen.add(key)
        if not folder.is_dir():
            continue
        exe = _find_browser_exe(folder)
        if not exe:
            continue
        _, bin_dir, _, app_root = scope_paths(scope, str(folder))
        launcher = exe if IS_WINDOWS else (bin_dir / BIN_NAME)
        has_menu = (app_root / f"{APP_NAME}.lnk").is_file() if IS_WINDOWS else (app_root / f"{DESKTOP_ID}.desktop").is_file()
        return InstalledCopy(
            scope=scope,
            install_dir=folder,
            launcher=launcher,
            version=read_app_version(folder, "1.0.0"),
            has_menu=has_menu,
            has_desktop_shortcut=has_short,
            is_default=default_now,
            launcher_on_path=is_dir_on_path(bin_dir),
            size_bytes=None,
        )
    return None


def find_payload(script_dir: Path, source_arg: str = "") -> Path | None:
    cands: list[Path] = []
    if source_arg:
        cands.append(Path(source_arg))
    cands.extend([
        script_dir / "loom",
        script_dir.parent / "obj-loom" / "dist" / "bin",
    ])
    for c in cands:
        if c.is_dir() and _find_browser_exe(c) is not None:
            try:
                return c.resolve()
            except OSError:
                return c
    return None


def find_icon_source(payload_dir: Path | None, script_dir: Path) -> Path | None:
    cands: list[Path] = []
    if payload_dir:
        cands.append(payload_dir / "icons")
    cands.extend([
        script_dir / "icons",
        script_dir.parent / "firefox" / "browser" / "branding" / "unofficial",
        script_dir.parent / "overlay" / "browser" / "branding" / "unofficial",
    ])
    for c in cands:
        if c.is_dir():
            return c
    return None


def refresh_desktop_caches(icon_root: Path, app_root: Path) -> None:
    if IS_WINDOWS:
        try:
            # Notify Windows Explorer of shell association/icon changes (SHCNE_ASSOCCHANGED)
            ctypes.windll.shell32.SHChangeNotify(0x08000000, 0x0000, None, None)
        except Exception:
            pass
        return

    cmds: list[list[str]] = []
    if shutil.which("gtk-update-icon-cache"):
        cmds.append(["gtk-update-icon-cache", "-f", "-t", str(icon_root)])
    if shutil.which("update-desktop-database"):
        cmds.append(["update-desktop-database", str(app_root)])
    if not is_admin():
        if shutil.which("kbuildsycoca6"):
            cmds.append(["kbuildsycoca6", "--noincremental"])
        elif shutil.which("kbuildsycoca5"):
            cmds.append(["kbuildsycoca5", "--noincremental"])
    for cmd in cmds:
        try:
            subprocess.run(
                cmd,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=12,
                check=False,
            )
        except Exception:
            pass


def dir_size_fast(root: Path) -> int:
    total = 0
    try:
        for dp, _dns, fns in os.walk(root, followlinks=True):
            for fn in fns:
                fp = os.path.join(dp, fn)
                try:
                    total += os.path.getsize(fp)
                except OSError:
                    pass
    except OSError:
        pass
    return total


def disk_free_for(path: Path) -> int:
    cur = path
    while not cur.exists() and cur != cur.parent:
        cur = cur.parent
    try:
        return shutil.disk_usage(cur).free
    except OSError:
        return 0


def launch_detached(cmd: list[str], extra_env: dict[str, str] | None = None) -> None:
    try:
        env = os.environ.copy()
        if extra_env:
            env.update(extra_env)
        if IS_WINDOWS:
            flags = (
                getattr(subprocess, "DETACHED_PROCESS", 0x00000008)
                | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0x00000200)
            )
            subprocess.Popen(
                cmd,
                env=env,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                stdin=subprocess.DEVNULL,
                creationflags=flags,
            )
        else:
            subprocess.Popen(
                cmd,
                env=env,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                stdin=subprocess.DEVNULL,
                start_new_session=True,
                close_fds=True,
            )
    except Exception:
        pass


# ---------------------------------------------------------------------------
# Background Threads (Size Scan, Install, Uninstall)
# ---------------------------------------------------------------------------
class SizeWorker(QtCore.QThread):
    computed = Signal(str, int)  # tag, bytes

    def __init__(self, tag: str, folder: Path, parent: QtCore.QObject | None = None):
        super().__init__(parent)
        self._tag = tag
        self._folder = folder

    def run(self) -> None:
        self.computed.emit(self._tag, dir_size_fast(self._folder))


class InstallWorker(QtCore.QThread):
    progress = Signal(int, int, int, float, str)  # pct, copied, total, mb_s, current_file
    step_state = Signal(int, str)  # index 0..3, "pending"|"active"|"done"|"error"
    status_line = Signal(str)
    finished_ok = Signal(str, str, bool)  # install_dir, launcher_path, has_shortcut
    failed = Signal(str)

    def __init__(
        self,
        *,
        script_dir: Path,
        payload_dir: Path,
        scope: str,
        install_dir: Path,
        do_menu: bool,
        do_shortcut: bool,
        do_default: bool,
        is_fresh_install: bool,
        lang: str,
        parent: QtCore.QObject | None = None,
    ):
        super().__init__(parent)
        self.script_dir = script_dir
        self.payload_dir = payload_dir
        self.scope = scope
        self.install_dir = install_dir
        self.do_menu = do_menu
        self.do_shortcut = do_shortcut
        self.do_default = do_default
        self.is_fresh_install = is_fresh_install
        self.lang = lang

    def _tr(self, key: str) -> str:
        return STRINGS[self.lang].get(key, key)

    def run(self) -> None:
        try:
            if self.scope == "system" and not is_admin():
                self._run_privileged_helper()
                return
            self._run_direct()
        except Exception as exc:
            self.failed.emit(str(exc))

    def _run_privileged_helper(self) -> None:
        if IS_WINDOWS:
            helper = self.script_dir / "install-loom-windows.ps1"
            if not helper.is_file():
                raise RuntimeError(
                    "Sistem geneli kurulum için install-loom-windows.ps1 bulunamadı. Kurulumu Yönetici olarak çalıştırın."
                    if self.lang == "tr"
                    else "install-loom-windows.ps1 not found for system-wide install. Run setup as Administrator."
                )
            self.step_state.emit(0, "active")
            self.status_line.emit(self._tr("prog_admin"))
            self.progress.emit(15, 0, 0, 0.0, str(self.install_dir))
            arg_list = [
                "-NoProfile", "-ExecutionPolicy", "Bypass",
                "-File", str(helper),
                "-Install", "-System",
                "-Prefix", str(self.install_dir),
                "-Source", str(self.payload_dir),
                "-Lang", self.lang,
                "-Yes", "-NoLaunch",
            ]
            arg_list.append("-Shortcut" if self.do_shortcut else "-NoShortcut")
            arg_list.append("-DefaultBrowser" if self.do_default else "-NoDefault")
            arg_str = " ".join(f'"{a}"' if (" " in a or "\\" in a) else a for a in arg_list)
            ps_elev = (
                f"$p = Start-Process -FilePath powershell.exe -ArgumentList '{arg_str.replace(chr(39), chr(39)*2)}' "
                "-Verb RunAs -PassThru -Wait; exit $p.ExitCode"
            )
            res = subprocess.run(
                ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ps_elev],
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                check=False,
            )
            if res.returncode != 0:
                raise RuntimeError(
                    "Windows yönetici onayı (UAC) iptal edildi veya kurulum başarısız oldu."
                    if self.lang == "tr"
                    else "Windows administrator approval (UAC) was cancelled or install failed."
                )
            for idx in range(4):
                self.step_state.emit(idx, "done")
            self.progress.emit(100, 0, 0, 0.0, "")
            exe = _find_browser_exe(self.install_dir) or (self.install_dir / BIN_NAME)
            self.finished_ok.emit(str(self.install_dir), str(exe), self.do_shortcut)
            return

        helper = self.script_dir / "install.sh"
        if not helper.is_file():
            helper = self.script_dir / "install-loom-wizard.sh"
        pkexec = shutil.which("pkexec")
        if not pkexec or not helper.is_file():
            raise RuntimeError(
                "Sistem geneli kurulum için pkexec bulunamadı. Terminalden `sudo ./install.sh --system` çalıştırın."
                if self.lang == "tr"
                else "pkexec not found for system-wide install. Please run `sudo ./install.sh --system` in a terminal."
            )
        self.step_state.emit(0, "active")
        self.status_line.emit(self._tr("prog_admin"))
        self.progress.emit(12, 0, 0, 0.0, "")

        cmd = [
            pkexec,
            str(helper),
            "--install",
            "--system",
            "--prefix",
            str(self.install_dir),
            "--source",
            str(self.payload_dir),
            "--lang",
            self.lang,
            "--no-shortcut",
            "--no-default",
            "--no-launch",
            "--yes",
            "--cli",
        ]
        proc = subprocess.Popen(
            cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True
        )
        out_lines: list[str] = []
        pct = 15
        while proc.poll() is None:
            pct = min(84, pct + 2)
            self.progress.emit(pct, 0, 0, 0.0, str(self.install_dir))
            if pct >= 55:
                self.step_state.emit(0, "done")
                self.step_state.emit(1, "active")
            if pct >= 72:
                self.step_state.emit(1, "done")
                self.step_state.emit(2, "active")
            time.sleep(0.25)
        if proc.stdout:
            out_lines.append(proc.stdout.read())
        if proc.returncode != 0:
            detail = "\n".join(x.strip() for x in out_lines if x.strip())
            raise RuntimeError(
                detail
                or (
                    "Yönetici onayı iptal edildi veya kurulum başarısız oldu."
                    if self.lang == "tr"
                    else "Administrator authorization cancelled or install failed."
                )
            )
        self.step_state.emit(0, "done")
        self.step_state.emit(1, "done")
        self.step_state.emit(2, "done")
        self.step_state.emit(3, "active")
        self.progress.emit(90, 0, 0, 0.0, "")

        _, bin_dir, _, app_root = scope_paths("system", str(self.install_dir))
        launcher = bin_dir / BIN_NAME
        created_short = False
        if self.do_shortcut:
            ddir = get_desktop_dir()
            src_desk = app_root / f"{DESKTOP_ID}.desktop"
            if ddir and src_desk.is_file():
                dst = ddir / "Loom-Browser.desktop"
                shutil.copy2(src_desk, dst)
                os.chmod(dst, 0o755)
                created_short = True
        if self.do_default and shutil.which("xdg-settings"):
            subprocess.run(
                ["xdg-settings", "set", "default-web-browser", f"{DESKTOP_ID}.desktop"],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                check=False,
            )
        self.step_state.emit(3, "done")
        self.progress.emit(100, 0, 0, 0.0, "")
        self.finished_ok.emit(str(self.install_dir), str(launcher), created_short)

    def _run_direct(self) -> None:
        install_dir, bin_dir, icon_root, app_root = scope_paths(
            self.scope, str(self.install_dir)
        )
        launcher = bin_dir / BIN_NAME

        # Step 1: Scan & copy files with live byte progress
        self.step_state.emit(0, "active")
        self.status_line.emit(self._tr("prog_prep"))
        entries: list[tuple[str, str, int]] = []
        total_bytes = 0
        src_root = str(self.payload_dir)
        for dp, _dns, fns in os.walk(src_root, followlinks=True):
            rel_dir = os.path.relpath(dp, src_root)
            for fn in fns:
                s = os.path.join(dp, fn)
                if not os.path.exists(s):
                    continue  # skip dangling symlinks safely
                try:
                    sz = os.path.getsize(s)
                except OSError:
                    continue
                rel_path = fn if rel_dir == "." else os.path.join(rel_dir, fn)
                entries.append((s, rel_path, sz))
                total_bytes += sz

        tmp_dir = Path(f"{install_dir}.tmp.{os.getpid()}")
        old_dir = Path(f"{install_dir}.old.{os.getpid()}")
        if tmp_dir.exists():
            shutil.rmtree(tmp_dir, ignore_errors=True)
        tmp_dir.mkdir(parents=True, exist_ok=True)

        copied = 0
        t_start = time.monotonic()
        last_emit = 0.0
        chunk_size = 1024 * 1024  # 1 MiB

        try:
            for src_file, rel_path, sz in entries:
                dst_file = tmp_dir / rel_path
                dst_file.parent.mkdir(parents=True, exist_ok=True)
                with open(src_file, "rb") as rf, open(dst_file, "wb") as wf:
                    while True:
                        buf = rf.read(chunk_size)
                        if not buf:
                            break
                        wf.write(buf)
                        copied += len(buf)
                        now = time.monotonic()
                        if now - last_emit >= 0.045:
                            elapsed = max(0.05, now - t_start)
                            mb_s = (copied / (1024 * 1024)) / elapsed
                            pct = int(min(74, (copied / max(1, total_bytes)) * 74))
                            self.progress.emit(pct, copied, total_bytes, mb_s, rel_path)
                            last_emit = now
                shutil.copystat(src_file, dst_file, follow_symlinks=True)

            # Copy self + platform wrapper so uninstall launches the sleek UI too
            gui_self = Path(__file__).resolve()
            if gui_self.is_file():
                dst_gui = tmp_dir / "loom-installer-gui.py"
                shutil.copy2(gui_self, dst_gui)
                if not IS_WINDOWS:
                    os.chmod(dst_gui, 0o755)
            if IS_WINDOWS:
                ps_wiz = self.script_dir / "install-loom-windows.ps1"
                if ps_wiz.is_file():
                    shutil.copy2(ps_wiz, tmp_dir / "install-loom-windows.ps1")
                (tmp_dir / "uninstall.bat").write_text(
                    '@echo off\r\n'
                    'powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-loom-windows.ps1" -Uninstall %*\r\n',
                    encoding="utf-8",
                )
            else:
                shell_wiz = self.script_dir / "install.sh"
                if not shell_wiz.is_file():
                    shell_wiz = self.script_dir / "install-loom-wizard.sh"
                if shell_wiz.is_file():
                    dst_sh = tmp_dir / "uninstall.sh"
                    shutil.copy2(shell_wiz, dst_sh)
                    os.chmod(dst_sh, 0o755)

            browser_sub = tmp_dir / "browser"
            if browser_sub.is_dir():
                (browser_sub / ".purgecaches").touch()
            # One-shot sentinel ONLY for fresh user installs (never on updates)
            if self.scope == "user" and self.is_fresh_install:
                (tmp_dir / ".loom-show-onboarding").write_text("1\n", encoding="utf-8")

            # Atomic directory swap
            if old_dir.exists():
                shutil.rmtree(old_dir, ignore_errors=True)
            install_dir.parent.mkdir(parents=True, exist_ok=True)
            if install_dir.exists():
                install_dir.rename(old_dir)
            tmp_dir.rename(install_dir)
            if old_dir.exists():
                shutil.rmtree(old_dir, ignore_errors=True)
        except Exception:
            if tmp_dir.exists():
                shutil.rmtree(tmp_dir, ignore_errors=True)
            raise

        elapsed = max(0.05, time.monotonic() - t_start)
        mb_s = (copied / (1024 * 1024)) / elapsed
        self.progress.emit(76, total_bytes, total_bytes, mb_s, "")
        self.step_state.emit(0, "done")

        if IS_WINDOWS:
            # Step 2: Icons & Windows Registry integration
            self.step_state.emit(1, "active")
            ico_path = install_dir / "icons" / "loom.ico"
            icon_src = find_icon_source(self.payload_dir, self.script_dir)
            if icon_src:
                icon_root.mkdir(parents=True, exist_ok=True)
                for fn in ("loom.ico", "firefox.ico", "firefox64.ico"):
                    src_ico = icon_src / fn
                    if src_ico.is_file():
                        shutil.copy2(src_ico, icon_root / "loom.ico")
                        break
            real_bin = _find_browser_exe(install_dir) or (install_dir / BIN_NAME)
            if self.do_menu:
                _register_windows_app(
                    self.scope,
                    install_dir,
                    real_bin,
                    ico_path if ico_path.is_file() else None,
                    read_app_version(install_dir, "1.0.0"),
                    max(1, total_bytes // 1024),
                )
            self.progress.emit(85, total_bytes, total_bytes, mb_s, "")
            self.step_state.emit(1, "done")

            # Step 3: Start Menu & Desktop .lnk shortcuts
            self.step_state.emit(2, "active")
            if self.do_menu:
                _create_windows_shortcut(
                    app_root / f"{APP_NAME}.lnk",
                    real_bin,
                    ico_path if ico_path.is_file() else None,
                    install_dir,
                )
            created_short = False
            if self.do_shortcut:
                ddir = get_desktop_dir()
                if ddir:
                    _create_windows_shortcut(
                        ddir / f"{APP_NAME}.lnk",
                        real_bin,
                        ico_path if ico_path.is_file() else None,
                        install_dir,
                    )
                    created_short = True
            self.progress.emit(92, total_bytes, total_bytes, mb_s, "")
            self.step_state.emit(2, "done")

            # Step 4: Refresh Windows shell & optional default apps
            self.step_state.emit(3, "active")
            refresh_desktop_caches(icon_root, app_root)
            if self.do_default:
                try:
                    os.startfile("ms-settings:defaultapps")  # type: ignore[attr-defined]
                except Exception:
                    pass
            self.progress.emit(100, total_bytes, total_bytes, mb_s, "")
            self.step_state.emit(3, "done")
            self.finished_ok.emit(str(install_dir), str(real_bin), created_short)
            return

        # Step 2: Icons & Wayland app_id mapping (Linux)
        self.step_state.emit(1, "active")
        if self.do_menu:
            icon_src = find_icon_source(self.payload_dir, self.script_dir)
            if icon_src:
                for size in (16, 22, 24, 32, 48, 64, 128, 256):
                    png = icon_src / f"default{size}.png"
                    if not png.is_file():
                        png = icon_src / f"loom-{size}.png"
                    if png.is_file():
                        dest_dir = icon_root / f"{size}x{size}" / "apps"
                        dest_dir.mkdir(parents=True, exist_ok=True)
                        shutil.copy2(png, dest_dir / "loom.png")
                        link = dest_dir / f"{DESKTOP_ID}.png"
                        if link.exists() or link.is_symlink():
                            link.unlink()
                        link.symlink_to("loom.png")
                svg = icon_src / "loom.svg"
                if not svg.is_file():
                    svg = icon_src / "content" / "about-logo.svg"
                if svg.is_file():
                    sdir = icon_root / "scalable" / "apps"
                    sdir.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(svg, sdir / "loom.svg")
                    link = sdir / f"{DESKTOP_ID}.svg"
                    if link.exists() or link.is_symlink():
                        link.unlink()
                    link.symlink_to("loom.svg")
        self.progress.emit(85, total_bytes, total_bytes, mb_s, "")
        self.step_state.emit(1, "done")

        # Step 3: Launcher & .desktop files
        self.step_state.emit(2, "active")
        bin_dir.mkdir(parents=True, exist_ok=True)
        real_bin = install_dir / "loom"
        if not (real_bin.is_file() and os.access(real_bin, os.X_OK)):
            real_bin = install_dir / "firefox"
        launcher.write_text(
            f'#!/usr/bin/env bash\nexec "{real_bin}" "$@"\n',
            encoding="utf-8",
        )
        os.chmod(launcher, 0o755)

        desktop_content = (
            "[Desktop Entry]\n"
            "Version=1.0\n"
            "Type=Application\n"
            f"Name={APP_NAME}\n"
            "GenericName=Web Browser\n"
            "GenericName[tr]=Web Tarayıcısı\n"
            "Comment=Browser developed by Edap Digital\n"
            "Comment[tr]=Edap Digital tarafından geliştirilen tarayıcı\n"
            f"Exec={launcher} %u\n"
            "Icon=loom\n"
            "Terminal=false\n"
            "Categories=Network;WebBrowser;\n"
            "MimeType=text/html;text/xml;application/xhtml+xml;x-scheme-handler/http;x-scheme-handler/https;application/x-xpinstall;\n"
            "StartupNotify=true\n"
            f"StartupWMClass={DESKTOP_ID}\n"
            "Actions=new-window;new-private-window;\n\n"
            "[Desktop Action new-window]\n"
            "Name=New Window\n"
            "Name[tr]=Yeni Pencere\n"
            f"Exec={launcher} --new-window %u\n\n"
            "[Desktop Action new-private-window]\n"
            "Name=New Private Window\n"
            "Name[tr]=Yeni Gizli Pencere\n"
            f"Exec={launcher} --private-window %u\n"
        )
        if self.do_menu:
            app_root.mkdir(parents=True, exist_ok=True)
            (app_root / f"{DESKTOP_ID}.desktop").write_text(
                desktop_content, encoding="utf-8"
            )
            (app_root / "loom.desktop").write_text(
                "[Desktop Entry]\n"
                "Version=1.0\n"
                "Type=Application\n"
                f"Name={APP_NAME}\n"
                f"Exec={launcher} %u\n"
                "Icon=loom\n"
                "Terminal=false\n"
                "NoDisplay=true\n"
                "StartupNotify=true\n"
                "StartupWMClass=loom\n",
                encoding="utf-8",
            )

        created_short = False
        if self.do_shortcut and not is_admin():
            ddir = get_desktop_dir()
            if ddir:
                short_file = ddir / "Loom-Browser.desktop"
                short_file.write_text(desktop_content, encoding="utf-8")
                os.chmod(short_file, 0o755)
                created_short = True

        self.progress.emit(92, total_bytes, total_bytes, mb_s, "")
        self.step_state.emit(2, "done")

        # Step 4: Refresh caches & optional default browser
        self.step_state.emit(3, "active")
        if self.do_menu:
            refresh_desktop_caches(icon_root, app_root)
        if self.do_default and not is_admin() and shutil.which("xdg-settings"):
            subprocess.run(
                ["xdg-settings", "set", "default-web-browser", f"{DESKTOP_ID}.desktop"],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                check=False,
            )

        self.progress.emit(100, total_bytes, total_bytes, mb_s, "")
        self.step_state.emit(3, "done")
        self.finished_ok.emit(str(install_dir), str(launcher), created_short)


class UninstallWorker(QtCore.QThread):
    progress = Signal(int)
    finished_ok = Signal()
    failed = Signal(str)

    def __init__(
        self,
        *,
        script_dir: Path,
        copy: InstalledCopy,
        lang: str,
        parent: QtCore.QObject | None = None,
    ):
        super().__init__(parent)
        self.script_dir = script_dir
        self.copy = copy
        self.lang = lang

    def run(self) -> None:
        try:
            self.progress.emit(20)
            if IS_WINDOWS:
                if self.copy.scope == "system" and not is_admin():
                    helper = self.copy.install_dir / "install-loom-windows.ps1"
                    if not helper.is_file():
                        helper = self.script_dir / "install-loom-windows.ps1"
                    if not helper.is_file():
                        raise RuntimeError(
                            "Sistem kurulumunu kaldırmak için kaldırıcıyı Yönetici olarak çalıştırın."
                            if self.lang == "tr"
                            else "Please run the uninstaller as Administrator to remove a system installation."
                        )
                    arg_str = f'-NoProfile -ExecutionPolicy Bypass -File "{helper}" -Uninstall -System -Yes -Lang {self.lang}'
                    ps_elev = (
                        f"$p = Start-Process -FilePath powershell.exe -ArgumentList '{arg_str.replace(chr(39), chr(39)*2)}' "
                        "-Verb RunAs -PassThru -Wait; exit $p.ExitCode"
                    )
                    res = subprocess.run(
                        ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ps_elev],
                        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                        check=False,
                    )
                    if res.returncode != 0:
                        raise RuntimeError("Uninstall cancelled or failed.")
                else:
                    install_dir, _, icon_root, app_root = scope_paths(
                        self.copy.scope, str(self.copy.install_dir)
                    )
                    self.progress.emit(45)
                    if install_dir.exists():
                        shutil.rmtree(install_dir, ignore_errors=True)
                    self.progress.emit(70)
                    for lnk in (app_root / f"{APP_NAME}.lnk",):
                        try:
                            if lnk.exists():
                                lnk.unlink()
                        except OSError:
                            pass
                    ddir = get_desktop_dir()
                    if ddir:
                        sf = ddir / f"{APP_NAME}.lnk"
                        if sf.exists():
                            try:
                                sf.unlink()
                            except OSError:
                                pass
                    _unregister_windows_app(self.copy.scope)
                    self.progress.emit(88)
                    refresh_desktop_caches(icon_root, app_root)
                self.progress.emit(100)
                self.finished_ok.emit()
                return

            if self.copy.scope == "system" and not is_admin():
                pkexec = shutil.which("pkexec")
                helper = self.copy.install_dir / "uninstall.sh"
                if not helper.is_file():
                    helper = self.script_dir / "install.sh"
                if not helper.is_file():
                    helper = self.script_dir / "install-loom-wizard.sh"
                if not pkexec or not helper.is_file():
                    raise RuntimeError(
                        "Sistem kurulumunu kaldırmak için `sudo ./uninstall.sh` çalıştırın."
                        if self.lang == "tr"
                        else "Please run `sudo ./uninstall.sh` to remove a system installation."
                    )
                res = subprocess.run(
                    [pkexec, str(helper), "--uninstall", "--system", "--yes", "--cli", "--lang", self.lang],
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    text=True,
                )
                if res.returncode != 0:
                    raise RuntimeError(res.stdout.strip() or "Uninstall cancelled.")
            else:
                install_dir, bin_dir, icon_root, app_root = scope_paths(
                    self.copy.scope, str(self.copy.install_dir)
                )
                self.progress.emit(45)
                if install_dir.exists():
                    shutil.rmtree(install_dir)
                self.progress.emit(70)
                for p in (
                    bin_dir / BIN_NAME,
                    app_root / f"{DESKTOP_ID}.desktop",
                    app_root / "loom.desktop",
                    icon_root / "scalable" / "apps" / "loom.svg",
                    icon_root / "scalable" / "apps" / f"{DESKTOP_ID}.svg",
                ):
                    try:
                        if p.exists() or p.is_symlink():
                            p.unlink()
                    except OSError:
                        pass
                for size in (16, 22, 24, 32, 48, 64, 128, 256):
                    for fn in ("loom.png", f"{DESKTOP_ID}.png"):
                        p = icon_root / f"{size}x{size}" / "apps" / fn
                        try:
                            if p.exists() or p.is_symlink():
                                p.unlink()
                        except OSError:
                            pass
                ddir = get_desktop_dir()
                if ddir:
                    sf = ddir / "Loom-Browser.desktop"
                    if sf.exists() or sf.is_symlink():
                        sf.unlink()
                self.progress.emit(88)
                refresh_desktop_caches(icon_root, app_root)

            ddir = get_desktop_dir()
            if ddir:
                sf = ddir / "Loom-Browser.desktop"
                if sf.exists() or sf.is_symlink():
                    try:
                        sf.unlink()
                    except OSError:
                        pass
            self.progress.emit(100)
            self.finished_ok.emit()
        except Exception as exc:
            self.failed.emit(str(exc))


# ---------------------------------------------------------------------------
# Custom Painted Studio Widgets
# ---------------------------------------------------------------------------
class LogoWidget(QtWidgets.QWidget):
    """Crisp HiDPI Aperture Loom SVG emblem with subtle studio radial glow."""

    def __init__(self, size: int = 64, glow_color: str = "#d3bfa7", parent=None):
        super().__init__(parent)
        self._size = size
        self._glow = QtGui.QColor(glow_color)
        self._renderer = QtSvg.QSvgRenderer(QtCore.QByteArray(APERTURE_LOGO_SVG.encode("utf-8")))
        self.setFixedSize(size + 24, size + 24)
        self.setAttribute(Qt.WidgetAttribute.WA_TransparentForMouseEvents)

    def paintEvent(self, _event) -> None:
        p = QtGui.QPainter(self)
        p.setRenderHint(QtGui.QPainter.RenderHint.Antialiasing, True)
        p.setRenderHint(QtGui.QPainter.RenderHint.SmoothPixmapTransform, True)
        cx, cy = self.width() / 2.0, self.height() / 2.0
        grad = QtGui.QRadialGradient(cx, cy, self.width() * 0.52)
        c0 = QtGui.QColor(self._glow)
        c0.setAlpha(46)
        c1 = QtGui.QColor(self._glow)
        c1.setAlpha(0)
        grad.setColorAt(0.0, c0)
        grad.setColorAt(1.0, c1)
        p.setPen(Qt.PenStyle.NoPen)
        p.setBrush(grad)
        p.drawEllipse(self.rect())

        margin = (self.width() - self._size) / 2.0
        target = QtCore.QRectF(margin, margin, self._size, self._size)
        self._renderer.render(p, target)
        p.end()


class ToggleSwitch(QtWidgets.QAbstractButton):
    """Sleek animated dark pill switch matching Loom Studio."""

    def __init__(self, checked: bool = False, parent=None):
        super().__init__(parent)
        self.setCheckable(True)
        self.setChecked(checked)
        self.setFixedSize(40, 22)
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self._pos = 1.0 if checked else 0.0
        self._anim = QtCore.QVariantAnimation(self)
        self._anim.setDuration(150)
        self._anim.setEasingCurve(QtCore.QEasingCurve.Type.OutCubic)
        self._anim.valueChanged.connect(self._on_val)
        self.toggled.connect(self._start_anim)

    def _on_val(self, val) -> None:
        self._pos = float(val)
        self.update()

    def _start_anim(self, checked: bool) -> None:
        self._anim.stop()
        self._anim.setStartValue(self._pos)
        self._anim.setEndValue(1.0 if checked else 0.0)
        self._anim.start()

    def setCheckedInstant(self, checked: bool) -> None:
        self.blockSignals(True)
        self.setChecked(checked)
        self.blockSignals(False)
        self._pos = 1.0 if checked else 0.0
        self.update()

    def paintEvent(self, _event) -> None:
        p = QtGui.QPainter(self)
        p.setRenderHint(QtGui.QPainter.RenderHint.Antialiasing, True)
        r = QtCore.QRectF(0.5, 0.5, self.width() - 1.0, self.height() - 1.0)
        rad = r.height() / 2.0

        # Track color interpolation (#1c202a -> #d3bfa7)
        t = self._pos
        tr = int(28 + (211 - 28) * t)
        tg = int(32 + (191 - 32) * t)
        tb = int(42 + (167 - 42) * t)
        p.setBrush(QtGui.QColor(tr, tg, tb))
        border_alpha = int(34 + (90 - 34) * t)
        p.setPen(QtGui.QPen(QtGui.QColor(255, 255, 255, border_alpha), 1.0))
        p.drawRoundedRect(r, rad, rad)

        # Thumb
        d = 16.0
        x = 3.0 + (self.width() - d - 6.0) * t
        y = (self.height() - d) / 2.0
        thumb_col = QtGui.QColor("#0b0c10") if t > 0.55 else QtGui.QColor("#dce0e8")
        p.setPen(Qt.PenStyle.NoPen)
        p.setBrush(thumb_col)
        p.drawEllipse(QtCore.QRectF(x, y, d, d))
        p.end()


class StudioProgressBar(QtWidgets.QWidget):
    """Smooth glowing gradient progress bar with subtle specular sweep."""

    def __init__(self, parent=None, color_a: str = "#d3bfa7", color_b: str = "#f3f5f9"):
        super().__init__(parent)
        self._value = 0.0
        self._target = 0.0
        self._sweep = 0.0
        self._color_a = QtGui.QColor(color_a)
        self._color_b = QtGui.QColor(color_b)
        self.setFixedHeight(10)
        self._timer = QtCore.QTimer(self)
        self._timer.setInterval(24)
        self._timer.timeout.connect(self._tick)

    def setValue(self, val: float, instant: bool = False) -> None:
        self._target = max(0.0, min(100.0, float(val)))
        if instant:
            self._value = self._target
            self.update()
            return
        if not self._timer.isActive() and 0.0 < self._target < 100.0:
            self._timer.start()
        elif self._target >= 100.0:
            self._value = 100.0
            self._timer.stop()
            self.update()
        else:
            self.update()

    def _tick(self) -> None:
        diff = self._target - self._value
        if abs(diff) > 0.15:
            self._value += diff * 0.22
        else:
            self._value = self._target
        self._sweep = (self._sweep + 0.025) % 1.4
        if self._value >= 100.0 or (self._target <= 0.0 and self._value <= 0.1):
            self._timer.stop()
        self.update()

    def paintEvent(self, _event) -> None:
        p = QtGui.QPainter(self)
        p.setRenderHint(QtGui.QPainter.RenderHint.Antialiasing, True)
        rect = QtCore.QRectF(0, 0, self.width(), self.height())
        rad = rect.height() / 2.0

        # Well
        p.setPen(QtGui.QPen(QtGui.QColor(255, 255, 255, 20), 1.0))
        p.setBrush(QtGui.QColor("#08090d"))
        p.drawRoundedRect(rect.adjusted(0.5, 0.5, -0.5, -0.5), rad, rad)

        frac = self._value / 100.0
        if frac > 0.005:
            fill_w = max(rect.height(), rect.width() * frac)
            fill_rect = QtCore.QRectF(0, 0, min(fill_w, rect.width()), rect.height())
            grad = QtGui.QLinearGradient(0, 0, fill_rect.width(), 0)
            grad.setColorAt(0.0, self._color_a)
            grad.setColorAt(1.0, self._color_b)
            p.setPen(Qt.PenStyle.NoPen)
            p.setBrush(grad)
            p.drawRoundedRect(fill_rect, rad, rad)

            if 0.02 < frac < 0.99:
                sx = (self._sweep - 0.2) * fill_rect.width()
                sgrad = QtGui.QLinearGradient(sx - 40, 0, sx + 40, 0)
                sgrad.setColorAt(0.0, QtGui.QColor(255, 255, 255, 0))
                sgrad.setColorAt(0.5, QtGui.QColor(255, 255, 255, 78))
                sgrad.setColorAt(1.0, QtGui.QColor(255, 255, 255, 0))
                p.setClipRect(fill_rect)
                p.setBrush(sgrad)
                p.drawRoundedRect(fill_rect, rad, rad)
        p.end()


class MiniIcon(QtWidgets.QWidget):
    """Minimal monochrome vector glyph painted with crisp strokes."""

    def __init__(self, kind: str, color: str = "#d3bfa7", size: int = 34, parent=None):
        super().__init__(parent)
        self._kind = kind
        self._color = QtGui.QColor(color)
        self.setFixedSize(size, size)

    def paintEvent(self, _event) -> None:
        p = QtGui.QPainter(self)
        p.setRenderHint(QtGui.QPainter.RenderHint.Antialiasing, True)
        r = QtCore.QRectF(0.5, 0.5, self.width() - 1.0, self.height() - 1.0)
        p.setBrush(QtGui.QColor("#181b24"))
        p.setPen(QtGui.QPen(QtGui.QColor(255, 255, 255, 24), 1.0))
        p.drawRoundedRect(r, 9, 9)

        pen = QtGui.QPen(self._color, 1.7, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap, Qt.PenJoinStyle.RoundJoin)
        p.setPen(pen)
        p.setBrush(Qt.BrushStyle.NoBrush)
        cx, cy = self.width() / 2.0, self.height() / 2.0

        if self._kind == "ram":
            p.drawRoundedRect(QtCore.QRectF(cx - 6.5, cy - 6.5, 13, 13), 3, 3)
            p.drawEllipse(QtCore.QRectF(cx - 2.2, cy - 2.2, 4.4, 4.4))
            for d in (-3.0, 3.0):
                p.drawLine(QtCore.QPointF(cx + d, cy - 9.0), QtCore.QPointF(cx + d, cy - 6.5))
                p.drawLine(QtCore.QPointF(cx + d, cy + 6.5), QtCore.QPointF(cx + d, cy + 9.0))
        elif self._kind == "spaces":
            p.drawRoundedRect(QtCore.QRectF(cx - 7.5, cy - 7.5, 6.2, 6.2), 1.8, 1.8)
            p.drawRoundedRect(QtCore.QRectF(cx + 1.3, cy - 7.5, 6.2, 6.2), 1.8, 1.8)
            p.drawRoundedRect(QtCore.QRectF(cx - 7.5, cy + 1.3, 6.2, 6.2), 1.8, 1.8)
            p.drawRoundedRect(QtCore.QRectF(cx + 1.3, cy + 1.3, 6.2, 6.2), 1.8, 1.8)
        elif self._kind == "shield":
            path = QtGui.QPainterPath()
            path.moveTo(cx, cy - 8.0)
            path.lineTo(cx + 6.8, cy - 4.8)
            path.lineTo(cx + 6.0, cy + 1.5)
            path.quadTo(cx + 4.5, cy + 6.5, cx, cy + 8.5)
            path.quadTo(cx - 4.5, cy + 6.5, cx - 6.0, cy + 1.5)
            path.lineTo(cx - 6.8, cy - 4.8)
            path.closeSubpath()
            p.drawPath(path)
            p.drawLine(QtCore.QPointF(cx - 2.6, cy + 0.2), QtCore.QPointF(cx - 0.5, cy + 2.4))
            p.drawLine(QtCore.QPointF(cx - 0.5, cy + 2.4), QtCore.QPointF(cx + 3.2, cy - 2.1))
        elif self._kind == "check_big":
            p.setPen(QtGui.QPen(QtGui.QColor("#78c49c"), 2.6, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap, Qt.PenJoinStyle.RoundJoin))
            p.drawLine(QtCore.QPointF(cx - 8, cy + 1), QtCore.QPointF(cx - 2, cy + 7))
            p.drawLine(QtCore.QPointF(cx - 2, cy + 7), QtCore.QPointF(cx + 9, cy - 6))
        p.end()


class StepDot(QtWidgets.QWidget):
    """Checklist dot supporting pending / active (animated arc) / done (check) / error."""

    def __init__(self, size: int = 20, parent=None):
        super().__init__(parent)
        self._state = "pending"
        self._angle = 0
        self.setFixedSize(size, size)
        self._timer = QtCore.QTimer(self)
        self._timer.setInterval(30)
        self._timer.timeout.connect(self._spin)

    def setState(self, state: str) -> None:
        self._state = state
        if state == "active":
            self._timer.start()
        else:
            self._timer.stop()
        self.update()

    def _spin(self) -> None:
        self._angle = (self._angle + 12) % 360
        self.update()

    def paintEvent(self, _event) -> None:
        p = QtGui.QPainter(self)
        p.setRenderHint(QtGui.QPainter.RenderHint.Antialiasing, True)
        r = QtCore.QRectF(2.5, 2.5, self.width() - 5.0, self.height() - 5.0)
        if self._state == "done":
            p.setPen(Qt.PenStyle.NoPen)
            p.setBrush(QtGui.QColor(120, 196, 156, 36))
            p.drawEllipse(r.adjusted(-1.5, -1.5, 1.5, 1.5))
            p.setPen(QtGui.QPen(QtGui.QColor("#78c49c"), 1.6))
            p.drawEllipse(r)
            cx, cy = self.width() / 2.0, self.height() / 2.0
            p.setPen(QtGui.QPen(QtGui.QColor("#78c49c"), 1.8, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap, Qt.PenJoinStyle.RoundJoin))
            p.drawLine(QtCore.QPointF(cx - 3.3, cy + 0.1), QtCore.QPointF(cx - 0.8, cy + 2.7))
            p.drawLine(QtCore.QPointF(cx - 0.8, cy + 2.7), QtCore.QPointF(cx + 3.6, cy - 2.5))
        elif self._state == "active":
            p.setPen(QtGui.QPen(QtGui.QColor(255, 255, 255, 26), 1.8))
            p.drawEllipse(r)
            p.setPen(QtGui.QPen(QtGui.QColor("#d3bfa7"), 2.0, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap))
            p.drawArc(r, int(-self._angle * 16), 100 * 16)
        elif self._state == "error":
            p.setPen(QtGui.QPen(QtGui.QColor("#d97c7c"), 1.8))
            p.setBrush(QtGui.QColor(217, 124, 124, 30))
            p.drawEllipse(r)
        else:
            p.setPen(QtGui.QPen(QtGui.QColor(255, 255, 255, 38), 1.3))
            p.setBrush(Qt.BrushStyle.NoBrush)
            p.drawEllipse(r)
        p.end()


class LeftRail(QtWidgets.QFrame):
    """Deep-well sidebar rail with subtle ambient radial top glow."""

    def paintEvent(self, event) -> None:
        super().paintEvent(event)
        p = QtGui.QPainter(self)
        p.setRenderHint(QtGui.QPainter.RenderHint.Antialiasing, True)
        grad = QtGui.QRadialGradient(self.width() * 0.5, 86, 170)
        grad.setColorAt(0.0, QtGui.QColor(211, 191, 167, 18))
        grad.setColorAt(1.0, QtGui.QColor(211, 191, 167, 0))
        p.setPen(Qt.PenStyle.NoPen)
        p.setBrush(grad)
        p.drawRect(0, 0, self.width(), 240)
        p.end()


class RightStage(QtWidgets.QFrame):
    """Obsidian main stage with ultra-subtle architectural top spotlight."""

    def paintEvent(self, event) -> None:
        super().paintEvent(event)
        p = QtGui.QPainter(self)
        p.setRenderHint(QtGui.QPainter.RenderHint.Antialiasing, True)
        grad = QtGui.QRadialGradient(self.width() * 0.52, -40, self.width() * 0.65)
        grad.setColorAt(0.0, QtGui.QColor(229, 231, 236, 11))
        grad.setColorAt(1.0, QtGui.QColor(229, 231, 236, 0))
        p.setPen(Qt.PenStyle.NoPen)
        p.setBrush(grad)
        p.drawRect(0, 0, self.width(), 220)
        p.end()


class ScopeCard(QtWidgets.QFrame):
    clicked = Signal()

    def __init__(self, parent=None):
        super().__init__(parent)
        self.setObjectName("ScopeCard")
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.setProperty("selected", False)
        self.setMinimumHeight(84)
        self.setSizePolicy(
            QtWidgets.QSizePolicy.Policy.Expanding,
            QtWidgets.QSizePolicy.Policy.Minimum,
        )
        self._selected = False

        lay = QtWidgets.QVBoxLayout(self)
        lay.setContentsMargins(14, 12, 14, 12)
        lay.setSpacing(6)

        top = QtWidgets.QHBoxLayout()
        top.setSpacing(8)
        self.radio_dot = QtWidgets.QLabel()
        self.radio_dot.setFixedSize(14, 14)
        self.radio_dot.setObjectName("ScopeRadio")
        self.title_lbl = QtWidgets.QLabel()
        self.title_lbl.setObjectName("ScopeTitle")
        self.badge_lbl = QtWidgets.QLabel()
        self.badge_lbl.setObjectName("ScopeBadge")
        top.addWidget(self.radio_dot)
        top.addWidget(self.title_lbl)
        top.addStretch(1)
        top.addWidget(self.badge_lbl)
        lay.addLayout(top)

        self.desc_lbl = QtWidgets.QLabel()
        self.desc_lbl.setObjectName("ScopeDesc")
        self.desc_lbl.setWordWrap(True)
        lay.addWidget(self.desc_lbl)

    def setSelected(self, sel: bool) -> None:
        self._selected = sel
        self.setProperty("selected", sel)
        self.radio_dot.setProperty("selected", sel)
        self.badge_lbl.setProperty("selected", sel)
        for w in (self, self.radio_dot, self.badge_lbl):
            w.style().unpolish(w)
            w.style().polish(w)

    def mousePressEvent(self, event) -> None:
        if event.button() == Qt.MouseButton.LeftButton:
            self.clicked.emit()
        super().mousePressEvent(event)


class SwitchRow(QtWidgets.QFrame):
    def __init__(self, checked: bool = False, parent=None):
        super().__init__(parent)
        self.setObjectName("SwitchRow")
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.setMinimumHeight(52)
        lay = QtWidgets.QHBoxLayout(self)
        lay.setContentsMargins(14, 8, 14, 8)
        lay.setSpacing(12)

        col = QtWidgets.QVBoxLayout()
        col.setSpacing(2)
        self.title_lbl = QtWidgets.QLabel()
        self.title_lbl.setObjectName("SwitchTitle")
        self.desc_lbl = QtWidgets.QLabel()
        self.desc_lbl.setObjectName("SwitchDesc")
        col.addWidget(self.title_lbl)
        col.addWidget(self.desc_lbl)
        lay.addLayout(col, 1)

        self.switch = ToggleSwitch(checked=checked)
        lay.addWidget(self.switch, 0, Qt.AlignmentFlag.AlignVCenter)

    def mousePressEvent(self, event) -> None:
        if event.button() == Qt.MouseButton.LeftButton:
            if not self.switch.geometry().contains(event.position().toPoint()):
                self.switch.toggle()
        super().mousePressEvent(event)


# ---------------------------------------------------------------------------
# Pure Valid Qt6 Stylesheet (Zero QSS Warnings)
# ---------------------------------------------------------------------------
STYLESHEET = """
* {
  font-family: "Inter", "IBM Plex Sans", "Noto Sans", "Segoe UI", sans-serif;
  outline: none;
}

#ShellFrame {
  background-color: #0e1016;
  border: 1px solid rgba(255, 255, 255, 34);
  border-radius: 18px;
}

#LeftRail {
  background-color: #090a0e;
  border-top-left-radius: 17px;
  border-bottom-left-radius: 17px;
  border-right: 1px solid rgba(255, 255, 255, 18);
}

#RightStage {
  background-color: #0e1016;
  border-top-right-radius: 17px;
  border-bottom-right-radius: 17px;
}

#BrandTitle {
  color: #f3f5f9;
  font-size: 18px;
  font-weight: 600;
}

#BrandByline {
  color: #7c8394;
  font-size: 11px;
  font-weight: 500;
}

#VersionPill {
  background-color: #141720;
  color: #aeb5c4;
  border: 1px solid rgba(255, 255, 255, 20);
  border-radius: 10px;
  padding: 3px 10px;
  font-size: 10.5px;
  font-weight: 500;
}

#StepNum {
  background-color: #13161f;
  color: #6b7282;
  border: 1px solid rgba(255, 255, 255, 24);
  border-radius: 12px;
  font-size: 11px;
  font-weight: 600;
}

#StepNum[state="active"] {
  background-color: #d3bfa7;
  color: #090a0e;
  border: 1px solid #e6d6c3;
}

#StepNum[state="done"] {
  background-color: rgba(120, 196, 156, 38);
  color: #78c49c;
  border: 1px solid rgba(120, 196, 156, 130);
}

#StepLabel {
  color: #6b7282;
  font-size: 12.5px;
  font-weight: 500;
}

#StepLabel[state="active"] {
  color: #f3f5f9;
  font-weight: 600;
}

#StepLabel[state="done"] {
  color: #b4bccb;
}

#PayloadChip {
  color: #7b8293;
  font-size: 11px;
}

#LangWrap {
  background-color: #11131b;
  border: 1px solid rgba(255, 255, 255, 18);
  border-radius: 9px;
}

QPushButton#LangBtn {
  background: transparent;
  color: #7f8697;
  border: none;
  border-radius: 6px;
  padding: 4px 12px;
  font-size: 11px;
  font-weight: 600;
}

QPushButton#LangBtn:hover {
  color: #d7dce6;
}

QPushButton#LangBtn[active="true"] {
  background-color: #202431;
  color: #f4f6fa;
}

#TopStatusPill {
  color: #8b92a3;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 1px;
  padding: 3px 9px;
  border-radius: 8px;
  background-color: rgba(255, 255, 255, 9);
  border: 1px solid rgba(255, 255, 255, 14);
}

#TopStatusPill[kind="installed"] {
  color: #8ad3ad;
  background-color: rgba(120, 196, 156, 22);
  border: 1px solid rgba(120, 196, 156, 56);
}

#TopStatusPill[kind="danger"] {
  color: #e69d9d;
  background-color: rgba(217, 124, 124, 22);
  border: 1px solid rgba(217, 124, 124, 56);
}

QPushButton#WinBtn {
  background-color: rgba(255, 255, 255, 10);
  color: #9ba2b2;
  border: 1px solid rgba(255, 255, 255, 14);
  border-radius: 13px;
  font-size: 14px;
  font-weight: 500;
}

QPushButton#WinBtn:hover {
  background-color: rgba(255, 255, 255, 24);
  color: #ffffff;
}

QPushButton#WinBtnClose:hover {
  background-color: #c25555;
  border-color: #d97c7c;
  color: #ffffff;
}

#PageTitle {
  color: #f4f6fa;
  font-size: 23px;
  font-weight: 600;
}

#PageSub {
  color: #8d94a4;
  font-size: 12.5px;
}

#SectionLabel {
  color: #9da4b4;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.4px;
}

#FeatureCard {
  background-color: #13161e;
  border: 1px solid rgba(255, 255, 255, 18);
  border-radius: 12px;
}

#FeatureTitle {
  color: #eef0f5;
  font-size: 13px;
  font-weight: 600;
}

#FeatureDesc {
  color: #8890a0;
  font-size: 11.5px;
}

#HintBanner {
  background-color: #11141c;
  border: 1px solid rgba(255, 255, 255, 14);
  border-radius: 10px;
  color: #8c93a3;
  font-size: 11.5px;
  padding: 9px 13px;
}

#InstalledCard {
  background-color: #121819;
  border: 1px solid rgba(120, 196, 156, 78);
  border-radius: 14px;
}

#InstalledDot {
  background-color: #78c49c;
  border-radius: 4px;
}

#InstalledBadge {
  color: #8fd6b1;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.8px;
}

#InstalledChip {
  background-color: rgba(255, 255, 255, 14);
  color: #d8dde8;
  border-radius: 7px;
  padding: 2px 8px;
  font-size: 10.5px;
  font-weight: 500;
}

#MetaKey {
  color: #7c8594;
  font-size: 11.5px;
  font-weight: 500;
}

#MetaVal {
  color: #e9ecf3;
  font-size: 11.5px;
  font-family: "JetBrains Mono", "Fira Code", "Noto Sans Mono", monospace;
}

#MetaValSoft {
  color: #cfd5e2;
  font-size: 11.5px;
}

#ScopeCard {
  background-color: #13161e;
  border: 1px solid rgba(255, 255, 255, 18);
  border-radius: 12px;
}

#ScopeCard:hover {
  background-color: #171b25;
  border: 1px solid rgba(255, 255, 255, 34);
}

#ScopeCard[selected="true"] {
  background-color: #191a20;
  border: 1.5px solid #d3bfa7;
}

#ScopeRadio {
  background-color: transparent;
  border: 1.5px solid rgba(255, 255, 255, 55);
  border-radius: 7px;
}

#ScopeRadio[selected="true"] {
  background-color: #d3bfa7;
  border: 3px solid #2b2622;
}

#ScopeTitle {
  color: #f1f3f8;
  font-size: 13px;
  font-weight: 600;
}

#ScopeBadge {
  background-color: rgba(255, 255, 255, 12);
  color: #a6adbd;
  border-radius: 6px;
  padding: 2px 7px;
  font-size: 10px;
  font-weight: 600;
}

#ScopeBadge[selected="true"] {
  background-color: rgba(211, 191, 167, 36);
  color: #e6d4be;
}

#ScopeDesc {
  color: #8890a0;
  font-size: 11px;
}

QLineEdit#PathInput {
  background-color: #08090d;
  color: #eceff5;
  border: 1px solid rgba(255, 255, 255, 22);
  border-radius: 9px;
  padding: 8px 12px;
  font-size: 12px;
  font-family: "JetBrains Mono", "Fira Code", "Noto Sans Mono", monospace;
}

QLineEdit#PathInput:focus {
  border: 1px solid #d3bfa7;
}

#SpaceHint {
  color: #7d8596;
  font-size: 11px;
}

#SpaceHint[warn="true"] {
  color: #e69d9d;
}

#SwitchRow {
  background-color: #13161e;
  border: 1px solid rgba(255, 255, 255, 16);
  border-radius: 11px;
}

#SwitchRow:hover {
  background-color: #171b24;
  border: 1px solid rgba(255, 255, 255, 28);
}

#SwitchTitle {
  color: #eceff5;
  font-size: 12.5px;
  font-weight: 500;
}

#SwitchDesc {
  color: #808797;
  font-size: 11px;
}

#ProgressHero {
  background-color: #12151d;
  border: 1px solid rgba(255, 255, 255, 20);
  border-radius: 14px;
}

#PctLabel {
  color: #f5f7fb;
  font-size: 32px;
  font-weight: 600;
}

#SpeedLabel {
  color: #9ca3b4;
  font-size: 11.5px;
  font-family: "JetBrains Mono", "Fira Code", "Noto Sans Mono", monospace;
}

#FileLabel {
  color: #6f7788;
  font-size: 11px;
  font-family: "JetBrains Mono", "Fira Code", "Noto Sans Mono", monospace;
}

#CheckText {
  color: #858d9e;
  font-size: 12.5px;
}

#CheckText[state="active"] {
  color: #f2f4f8;
  font-weight: 500;
}

#CheckText[state="done"] {
  color: #a9dfc1;
}

#ErrorBanner {
  background-color: rgba(217, 124, 124, 24);
  border: 1px solid rgba(217, 124, 124, 95);
  border-radius: 11px;
  color: #f2bebe;
  font-size: 11.5px;
  padding: 10px 13px;
}

#SummaryCard {
  background-color: #13161e;
  border: 1px solid rgba(255, 255, 255, 20);
  border-radius: 14px;
}

#DangerCard {
  background-color: #191315;
  border: 1px solid rgba(217, 124, 124, 66);
  border-radius: 13px;
}

#SafeBanner {
  background-color: rgba(120, 196, 156, 22);
  border: 1px solid rgba(120, 196, 156, 70);
  border-radius: 10px;
  color: #9be0bc;
  font-size: 11.5px;
  font-weight: 500;
  padding: 10px 13px;
}

#FooterRule {
  background-color: rgba(255, 255, 255, 16);
}

QPushButton#PrimaryBtn {
  background-color: #eef0f5;
  color: #090a0e;
  border: 1px solid #ffffff;
  border-radius: 10px;
  padding: 9px 20px;
  font-size: 12.5px;
  font-weight: 600;
}

QPushButton#PrimaryBtn:hover {
  background-color: #ffffff;
}

QPushButton#PrimaryBtn:pressed {
  background-color: #d8dce6;
}

QPushButton#PrimaryBtn:disabled {
  background-color: #252935;
  color: #6b7282;
  border-color: rgba(255, 255, 255, 14);
}

QPushButton#SecondaryBtn {
  background-color: #171a23;
  color: #e2e6ef;
  border: 1px solid rgba(255, 255, 255, 24);
  border-radius: 10px;
  padding: 8px 15px;
  font-size: 12px;
  font-weight: 500;
}

QPushButton#SecondaryBtn:hover {
  background-color: #1e222e;
  border-color: rgba(255, 255, 255, 44);
  color: #ffffff;
}

QPushButton#GhostBtn {
  background: transparent;
  color: #8f96a6;
  border: 1px solid transparent;
  border-radius: 10px;
  padding: 8px 14px;
  font-size: 12px;
  font-weight: 500;
}

QPushButton#GhostBtn:hover {
  background-color: rgba(255, 255, 255, 12);
  color: #eef0f5;
}

QPushButton#SmallAccentBtn {
  background-color: #78c49c;
  color: #08120d;
  border: none;
  border-radius: 8px;
  padding: 7px 14px;
  font-size: 11.5px;
  font-weight: 600;
}

QPushButton#SmallAccentBtn:hover {
  background-color: #8fd6b1;
}

QPushButton#SmallBtn {
  background-color: rgba(255, 255, 255, 12);
  color: #dce1eb;
  border: 1px solid rgba(255, 255, 255, 22);
  border-radius: 8px;
  padding: 7px 12px;
  font-size: 11.5px;
  font-weight: 500;
}

QPushButton#SmallBtn:hover {
  background-color: rgba(255, 255, 255, 22);
  color: #ffffff;
}

QPushButton#SmallDangerBtn {
  background-color: rgba(217, 124, 124, 18);
  color: #eea8a8;
  border: 1px solid rgba(217, 124, 124, 72);
  border-radius: 8px;
  padding: 7px 12px;
  font-size: 11.5px;
  font-weight: 500;
}

QPushButton#SmallDangerBtn:hover {
  background-color: rgba(217, 124, 124, 42);
  color: #ffffff;
}

QPushButton#DangerBtn {
  background-color: #b84a4a;
  color: #ffffff;
  border: 1px solid #d97c7c;
  border-radius: 10px;
  padding: 9px 20px;
  font-size: 12.5px;
  font-weight: 600;
}

QPushButton#DangerBtn:hover {
  background-color: #cc5858;
}

QPushButton#DangerBtn:disabled {
  background-color: #3a2325;
  color: #8a6467;
  border-color: rgba(217, 124, 124, 30);
}
"""


# ---------------------------------------------------------------------------
# Main Installer Window
# ---------------------------------------------------------------------------
class LoomInstallerWindow(QtWidgets.QWidget):
    def __init__(
        self,
        *,
        script_dir: Path,
        payload_dir: Path | None,
        version: str,
        lang: str,
        start_mode: str = "install",
        initial_scope: str = "user",
        custom_prefix: str = "",
        default_shortcut: bool = True,
        default_browser: bool = False,
        offscreen: bool = False,
    ):
        super().__init__()
        self.script_dir = script_dir
        self.payload_dir = payload_dir
        self.version = version
        self.lang = "tr" if lang == "tr" else "en"
        self.scope = initial_scope if initial_scope in ("user", "system") else "user"
        self.custom_prefix = custom_prefix
        self.payload_bytes: int = 0
        self.installed: InstalledCopy | None = detect_existing_install(custom_prefix)
        self._busy = False
        self._drag_pos: QtCore.QPoint | None = None
        self._size_workers: list[SizeWorker] = []
        self._install_worker: InstallWorker | None = None
        self._uninstall_worker: UninstallWorker | None = None
        self._last_install_dir: str = ""
        self._last_launcher: str = ""
        self._last_has_shortcut: bool = False
        self._uninstalled_done: bool = False
        self._is_updating: bool = False

        self.setWindowFlags(
            Qt.WindowType.FramelessWindowHint | Qt.WindowType.Window
        )
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground, True)
        margin = 0 if offscreen else 14
        self.setFixedSize(880 + margin * 2, 608 + margin * 2)

        # Window icon from embedded Aperture SVG
        pm = QtGui.QPixmap(128, 128)
        pm.fill(Qt.GlobalColor.transparent)
        ip = QtGui.QPainter(pm)
        QtSvg.QSvgRenderer(QtCore.QByteArray(APERTURE_LOGO_SVG.encode("utf-8"))).render(ip)
        ip.end()
        self.setWindowIcon(QtGui.QIcon(pm))

        outer = QtWidgets.QVBoxLayout(self)
        outer.setContentsMargins(margin, margin, margin, margin)

        self.shell = QtWidgets.QFrame()
        self.shell.setObjectName("ShellFrame")
        if not offscreen:
            shadow = QtWidgets.QGraphicsDropShadowEffect(self.shell)
            shadow.setBlurRadius(28)
            shadow.setOffset(0, 8)
            shadow.setColor(QtGui.QColor(0, 0, 0, 150))
            self.shell.setGraphicsEffect(shadow)
        outer.addWidget(self.shell)

        root_h = QtWidgets.QHBoxLayout(self.shell)
        root_h.setContentsMargins(0, 0, 0, 0)
        root_h.setSpacing(0)

        self._build_left_rail(root_h)
        self._build_right_stage(root_h, default_shortcut, default_browser)

        self.setStyleSheet(STYLESHEET)
        self._apply_texts()
        self._select_scope(self.scope, keep_custom=bool(custom_prefix))
        self._refresh_welcome_view()

        if start_mode == "uninstall" and self.installed:
            self._go_uninstall()
        else:
            self._go_page(0)

        # Compute sizes asynchronously so startup feels instantaneous
        if not offscreen:
            self._start_size_scans()

    def _tr(self, key: str, **kwargs) -> str:
        text = STRINGS[self.lang].get(key, key)
        if kwargs:
            for k, v in kwargs.items():
                text = text.replace("{" + k + "}", str(v))
        return text

    # ---- Left Rail ----
    def _build_left_rail(self, parent_layout: QtWidgets.QHBoxLayout) -> None:
        self.rail = LeftRail()
        self.rail.setObjectName("LeftRail")
        self.rail.setFixedWidth(244)
        lay = QtWidgets.QVBoxLayout(self.rail)
        lay.setContentsMargins(24, 28, 24, 22)
        lay.setSpacing(0)

        self.logo = LogoWidget(size=62)
        lay.addWidget(self.logo, 0, Qt.AlignmentFlag.AlignHCenter)
        lay.addSpacing(8)

        self.brand_title = QtWidgets.QLabel(APP_NAME)
        self.brand_title.setObjectName("BrandTitle")
        self.brand_title.setAlignment(Qt.AlignmentFlag.AlignCenter)
        lay.addWidget(self.brand_title)

        self.brand_by = QtWidgets.QLabel()
        self.brand_by.setObjectName("BrandByline")
        self.brand_by.setAlignment(Qt.AlignmentFlag.AlignCenter)
        lay.addWidget(self.brand_by)
        lay.addSpacing(10)

        self.ver_pill = QtWidgets.QLabel(f"v{self.version} · {ARCH}")
        self.ver_pill.setObjectName("VersionPill")
        self.ver_pill.setAlignment(Qt.AlignmentFlag.AlignCenter)
        lay.addWidget(self.ver_pill, 0, Qt.AlignmentFlag.AlignHCenter)

        lay.addSpacing(34)

        # Vertical 4-step indicator
        self.step_nums: list[QtWidgets.QLabel] = []
        self.step_labels: list[QtWidgets.QLabel] = []
        for idx in range(4):
            row_w = QtWidgets.QWidget()
            rh = QtWidgets.QHBoxLayout(row_w)
            rh.setContentsMargins(6, 0, 6, 0)
            rh.setSpacing(12)
            num = QtWidgets.QLabel(str(idx + 1))
            num.setObjectName("StepNum")
            num.setFixedSize(24, 24)
            num.setAlignment(Qt.AlignmentFlag.AlignCenter)
            lbl = QtWidgets.QLabel()
            lbl.setObjectName("StepLabel")
            rh.addWidget(num)
            rh.addWidget(lbl, 1)
            lay.addWidget(row_w)
            self.step_nums.append(num)
            self.step_labels.append(lbl)
            if idx < 3:
                line_wrap = QtWidgets.QHBoxLayout()
                line_wrap.setContentsMargins(17, 2, 0, 2)
                vline = QtWidgets.QFrame()
                vline.setFixedSize(1, 16)
                vline.setStyleSheet("background-color: rgba(255, 255, 255, 22);")
                line_wrap.addWidget(vline)
                line_wrap.addStretch(1)
                lay.addLayout(line_wrap)

        lay.addStretch(1)

        self.payload_chip = QtWidgets.QLabel()
        self.payload_chip.setObjectName("PayloadChip")
        self.payload_chip.setAlignment(Qt.AlignmentFlag.AlignCenter)
        lay.addWidget(self.payload_chip)
        lay.addSpacing(10)

        # TR / EN toggle pill
        lang_wrap = QtWidgets.QFrame()
        lang_wrap.setObjectName("LangWrap")
        lh = QtWidgets.QHBoxLayout(lang_wrap)
        lh.setContentsMargins(3, 3, 3, 3)
        lh.setSpacing(2)
        self.btn_tr = QtWidgets.QPushButton("TR")
        self.btn_tr.setObjectName("LangBtn")
        self.btn_tr.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_tr.clicked.connect(lambda: self._set_lang("tr"))
        self.btn_en = QtWidgets.QPushButton("EN")
        self.btn_en.setObjectName("LangBtn")
        self.btn_en.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_en.clicked.connect(lambda: self._set_lang("en"))
        lh.addWidget(self.btn_tr)
        lh.addWidget(self.btn_en)
        lay.addWidget(lang_wrap, 0, Qt.AlignmentFlag.AlignHCenter)

        parent_layout.addWidget(self.rail)

    # ---- Right Content Stage ----
    def _build_right_stage(
        self,
        parent_layout: QtWidgets.QHBoxLayout,
        default_shortcut: bool,
        default_browser: bool,
    ) -> None:
        self.stage = RightStage()
        self.stage.setObjectName("RightStage")
        lay = QtWidgets.QVBoxLayout(self.stage)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(0)

        # Top drag bar
        topbar = QtWidgets.QWidget()
        topbar.setFixedHeight(48)
        th = QtWidgets.QHBoxLayout(topbar)
        th.setContentsMargins(34, 14, 18, 0)
        th.setSpacing(8)
        self.top_pill = QtWidgets.QLabel()
        self.top_pill.setObjectName("TopStatusPill")
        th.addWidget(self.top_pill, 0, Qt.AlignmentFlag.AlignVCenter)
        th.addStretch(1)

        self.btn_min = QtWidgets.QPushButton("–")
        self.btn_min.setObjectName("WinBtn")
        self.btn_min.setFixedSize(26, 26)
        self.btn_min.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_min.clicked.connect(self.showMinimized)

        self.btn_close = QtWidgets.QPushButton("×")
        self.btn_close.setObjectName("WinBtnClose")
        self.btn_close.setFixedSize(26, 26)
        self.btn_close.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_close.setStyleSheet(
            "QPushButton#WinBtnClose { background-color: rgba(255,255,255,10); color: #9ba2b2; "
            "border: 1px solid rgba(255,255,255,14); border-radius: 13px; font-size: 15px; font-weight: 500; }"
            "QPushButton#WinBtnClose:hover { background-color: #c25555; border-color: #d97c7c; color: #ffffff; }"
        )
        self.btn_close.clicked.connect(self._try_close)

        th.addWidget(self.btn_min)
        th.addWidget(self.btn_close)
        lay.addWidget(topbar)

        # Pages stack
        self.stack = QtWidgets.QStackedWidget()
        lay.addWidget(self.stack, 1)

        self.stack.addWidget(self._build_page_welcome())
        self.stack.addWidget(self._build_page_options(default_shortcut, default_browser))
        self.stack.addWidget(self._build_page_progress())
        self.stack.addWidget(self._build_page_done())
        self.stack.addWidget(self._build_page_uninstall())

        parent_layout.addWidget(self.stage, 1)

    def _make_footer(self) -> tuple[QtWidgets.QWidget, QtWidgets.QHBoxLayout]:
        wrap = QtWidgets.QWidget()
        v = QtWidgets.QVBoxLayout(wrap)
        v.setContentsMargins(0, 0, 0, 0)
        v.setSpacing(14)
        rule = QtWidgets.QFrame()
        rule.setObjectName("FooterRule")
        rule.setFixedHeight(1)
        v.addWidget(rule)
        h = QtWidgets.QHBoxLayout()
        h.setContentsMargins(0, 0, 0, 0)
        h.setSpacing(10)
        v.addLayout(h)
        return wrap, h

    # ---- Page 0: Welcome & Existing Installation Detector ----
    def _build_page_welcome(self) -> QtWidgets.QWidget:
        page = QtWidgets.QWidget()
        lay = QtWidgets.QVBoxLayout(page)
        lay.setContentsMargins(34, 18, 34, 24)
        lay.setSpacing(0)

        self.w_title = QtWidgets.QLabel()
        self.w_title.setObjectName("PageTitle")
        self.w_sub = QtWidgets.QLabel()
        self.w_sub.setObjectName("PageSub")
        self.w_sub.setWordWrap(True)
        lay.addWidget(self.w_title)
        lay.addSpacing(6)
        lay.addWidget(self.w_sub)
        lay.addSpacing(22)

        # Sub-container A: Existing Installation Card
        self.w_installed_wrap = QtWidgets.QWidget()
        iw = QtWidgets.QVBoxLayout(self.w_installed_wrap)
        iw.setContentsMargins(0, 0, 0, 0)
        iw.setSpacing(12)

        icard = QtWidgets.QFrame()
        icard.setObjectName("InstalledCard")
        icl = QtWidgets.QVBoxLayout(icard)
        icl.setContentsMargins(18, 16, 18, 16)
        icl.setSpacing(12)

        badge_row = QtWidgets.QHBoxLayout()
        badge_row.setSpacing(8)
        dot = QtWidgets.QFrame()
        dot.setObjectName("InstalledDot")
        dot.setFixedSize(8, 8)
        self.inst_badge = QtWidgets.QLabel()
        self.inst_badge.setObjectName("InstalledBadge")
        self.inst_scope_chip = QtWidgets.QLabel()
        self.inst_scope_chip.setObjectName("InstalledChip")
        self.inst_ver_chip = QtWidgets.QLabel()
        self.inst_ver_chip.setObjectName("InstalledChip")
        badge_row.addWidget(dot)
        badge_row.addWidget(self.inst_badge)
        badge_row.addStretch(1)
        badge_row.addWidget(self.inst_scope_chip)
        badge_row.addWidget(self.inst_ver_chip)
        icl.addLayout(badge_row)

        grid = QtWidgets.QGridLayout()
        grid.setHorizontalSpacing(14)
        grid.setVerticalSpacing(7)
        grid.setColumnStretch(1, 1)
        self.mk_path = QtWidgets.QLabel(); self.mk_path.setObjectName("MetaKey")
        self.mv_path = QtWidgets.QLabel(); self.mv_path.setObjectName("MetaVal")
        self.mv_path.setTextInteractionFlags(Qt.TextInteractionFlag.TextSelectableByMouse)
        self.mk_bin = QtWidgets.QLabel(); self.mk_bin.setObjectName("MetaKey")
        self.mv_bin = QtWidgets.QLabel(); self.mv_bin.setObjectName("MetaVal")
        self.mk_size = QtWidgets.QLabel(); self.mk_size.setObjectName("MetaKey")
        self.mv_size = QtWidgets.QLabel(); self.mv_size.setObjectName("MetaValSoft")
        self.mk_int = QtWidgets.QLabel(); self.mk_int.setObjectName("MetaKey")
        self.mv_int = QtWidgets.QLabel(); self.mv_int.setObjectName("MetaValSoft")
        for r_i, (k_w, v_w) in enumerate((
            (self.mk_path, self.mv_path),
            (self.mk_bin, self.mv_bin),
            (self.mk_size, self.mv_size),
            (self.mk_int, self.mv_int),
        )):
            grid.addWidget(k_w, r_i, 0, Qt.AlignmentFlag.AlignLeft)
            grid.addWidget(v_w, r_i, 1, Qt.AlignmentFlag.AlignLeft)
        icl.addLayout(grid)

        sep = QtWidgets.QFrame()
        sep.setFixedHeight(1)
        sep.setStyleSheet("background-color: rgba(255,255,255,16);")
        icl.addWidget(sep)

        acts = QtWidgets.QHBoxLayout()
        acts.setSpacing(8)
        self.btn_inst_open = QtWidgets.QPushButton()
        self.btn_inst_open.setObjectName("SmallAccentBtn")
        self.btn_inst_open.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_inst_open.clicked.connect(self._launch_installed)

        self.btn_inst_folder = QtWidgets.QPushButton()
        self.btn_inst_folder.setObjectName("SmallBtn")
        self.btn_inst_folder.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_inst_folder.clicked.connect(self._open_installed_folder)

        self.btn_inst_remove = QtWidgets.QPushButton()
        self.btn_inst_remove.setObjectName("SmallDangerBtn")
        self.btn_inst_remove.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_inst_remove.clicked.connect(self._go_uninstall)

        acts.addWidget(self.btn_inst_open)
        acts.addWidget(self.btn_inst_folder)
        acts.addStretch(1)
        acts.addWidget(self.btn_inst_remove)
        icl.addLayout(acts)
        iw.addWidget(icard)

        self.w_find_tip = QtWidgets.QLabel()
        self.w_find_tip.setObjectName("HintBanner")
        self.w_find_tip.setWordWrap(True)
        iw.addWidget(self.w_find_tip)

        self.w_no_payload_note = QtWidgets.QLabel()
        self.w_no_payload_note.setObjectName("HintBanner")
        self.w_no_payload_note.setWordWrap(True)
        self.w_no_payload_note.setVisible(False)
        iw.addWidget(self.w_no_payload_note)

        lay.addWidget(self.w_installed_wrap)

        # Sub-container B: Fresh Install Feature Highlights
        self.w_fresh_wrap = QtWidgets.QWidget()
        fw = QtWidgets.QVBoxLayout(self.w_fresh_wrap)
        fw.setContentsMargins(0, 0, 0, 0)
        fw.setSpacing(10)

        self.feat_titles: list[QtWidgets.QLabel] = []
        self.feat_descs: list[QtWidgets.QLabel] = []
        for kind, col in (("ram", "#d3bfa7"), ("spaces", "#a6bdd8"), ("shield", "#95c5aa")):
            card = QtWidgets.QFrame()
            card.setObjectName("FeatureCard")
            ch = QtWidgets.QHBoxLayout(card)
            ch.setContentsMargins(14, 12, 16, 12)
            ch.setSpacing(13)
            ch.addWidget(MiniIcon(kind, col, 34))
            tcol = QtWidgets.QVBoxLayout()
            tcol.setSpacing(2)
            ft = QtWidgets.QLabel(); ft.setObjectName("FeatureTitle")
            fd = QtWidgets.QLabel(); fd.setObjectName("FeatureDesc")
            fd.setWordWrap(True)
            tcol.addWidget(ft)
            tcol.addWidget(fd)
            ch.addLayout(tcol, 1)
            fw.addWidget(card)
            self.feat_titles.append(ft)
            self.feat_descs.append(fd)

        fw.addSpacing(4)
        self.w_fresh_hint = QtWidgets.QLabel()
        self.w_fresh_hint.setObjectName("HintBanner")
        fw.addWidget(self.w_fresh_hint)
        lay.addWidget(self.w_fresh_wrap)

        lay.addStretch(1)

        footer, fh = self._make_footer()
        self.w_btn_cancel = QtWidgets.QPushButton()
        self.w_btn_cancel.setObjectName("GhostBtn")
        self.w_btn_cancel.setCursor(Qt.CursorShape.PointingHandCursor)
        self.w_btn_cancel.clicked.connect(self._try_close)

        self.w_btn_next = QtWidgets.QPushButton()
        self.w_btn_next.setObjectName("PrimaryBtn")
        self.w_btn_next.setCursor(Qt.CursorShape.PointingHandCursor)
        self.w_btn_next.clicked.connect(lambda: self._go_page(1))

        fh.addWidget(self.w_btn_cancel)
        fh.addStretch(1)
        fh.addWidget(self.w_btn_next)
        lay.addWidget(footer)
        return page

    # ---- Page 1: Options & Location ----
    def _build_page_options(self, default_shortcut: bool, default_browser: bool) -> QtWidgets.QWidget:
        page = QtWidgets.QWidget()
        lay = QtWidgets.QVBoxLayout(page)
        lay.setContentsMargins(34, 16, 34, 24)
        lay.setSpacing(0)

        self.o_title = QtWidgets.QLabel(); self.o_title.setObjectName("PageTitle")
        self.o_sub = QtWidgets.QLabel(); self.o_sub.setObjectName("PageSub")
        self.o_sub.setWordWrap(True)
        lay.addWidget(self.o_title)
        lay.addSpacing(5)
        lay.addWidget(self.o_sub)
        lay.addSpacing(18)

        scope_row = QtWidgets.QHBoxLayout()
        scope_row.setSpacing(12)
        self.card_user = ScopeCard()
        self.card_user.clicked.connect(lambda: self._select_scope("user"))
        self.card_sys = ScopeCard()
        self.card_sys.clicked.connect(lambda: self._select_scope("system"))
        self.card_user.desc_lbl.setMinimumHeight(30)
        self.card_sys.desc_lbl.setMinimumHeight(30)
        scope_row.addWidget(self.card_user, 1)
        scope_row.addWidget(self.card_sys, 1)
        lay.addLayout(scope_row)

        lay.addSpacing(14)
        self.o_path_lbl = QtWidgets.QLabel(); self.o_path_lbl.setObjectName("SectionLabel")
        lay.addWidget(self.o_path_lbl)
        lay.addSpacing(6)

        prow = QtWidgets.QHBoxLayout()
        prow.setSpacing(8)
        self.path_input = QtWidgets.QLineEdit()
        self.path_input.setObjectName("PathInput")
        self.path_input.textChanged.connect(self._update_space_hint)
        self.btn_browse = QtWidgets.QPushButton()
        self.btn_browse.setObjectName("SecondaryBtn")
        self.btn_browse.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_browse.clicked.connect(self._browse_dir)
        prow.addWidget(self.path_input, 1)
        prow.addWidget(self.btn_browse)
        lay.addLayout(prow)

        lay.addSpacing(5)
        self.space_hint = QtWidgets.QLabel(); self.space_hint.setObjectName("SpaceHint")
        lay.addWidget(self.space_hint)

        lay.addSpacing(16)
        self.o_sw_lbl = QtWidgets.QLabel(); self.o_sw_lbl.setObjectName("SectionLabel")
        lay.addWidget(self.o_sw_lbl)
        lay.addSpacing(7)

        self.sw_shortcut = SwitchRow(checked=default_shortcut)
        self.sw_menu = SwitchRow(checked=True)
        self.sw_default = SwitchRow(checked=default_browser)
        lay.addWidget(self.sw_shortcut)
        lay.addSpacing(7)
        lay.addWidget(self.sw_menu)
        lay.addSpacing(7)
        lay.addWidget(self.sw_default)

        lay.addStretch(1)

        footer, fh = self._make_footer()
        self.o_btn_back = QtWidgets.QPushButton()
        self.o_btn_back.setObjectName("GhostBtn")
        self.o_btn_back.setCursor(Qt.CursorShape.PointingHandCursor)
        self.o_btn_back.clicked.connect(lambda: self._go_page(0))

        self.o_btn_install = QtWidgets.QPushButton()
        self.o_btn_install.setObjectName("PrimaryBtn")
        self.o_btn_install.setCursor(Qt.CursorShape.PointingHandCursor)
        self.o_btn_install.clicked.connect(self._start_install)

        fh.addWidget(self.o_btn_back)
        fh.addStretch(1)
        fh.addWidget(self.o_btn_install)
        lay.addWidget(footer)
        return page

    # ---- Page 2: Live Progress ----
    def _build_page_progress(self) -> QtWidgets.QWidget:
        page = QtWidgets.QWidget()
        lay = QtWidgets.QVBoxLayout(page)
        lay.setContentsMargins(34, 18, 34, 24)
        lay.setSpacing(0)

        self.p_title = QtWidgets.QLabel(); self.p_title.setObjectName("PageTitle")
        self.p_sub = QtWidgets.QLabel(); self.p_sub.setObjectName("PageSub")
        self.p_sub.setWordWrap(True)
        lay.addWidget(self.p_title)
        lay.addSpacing(6)
        lay.addWidget(self.p_sub)
        lay.addSpacing(24)

        hero = QtWidgets.QFrame()
        hero.setObjectName("ProgressHero")
        hl = QtWidgets.QVBoxLayout(hero)
        hl.setContentsMargins(20, 18, 20, 18)
        hl.setSpacing(12)

        top_m = QtWidgets.QHBoxLayout()
        self.pct_lbl = QtWidgets.QLabel("0%")
        self.pct_lbl.setObjectName("PctLabel")
        self.speed_lbl = QtWidgets.QLabel("")
        self.speed_lbl.setObjectName("SpeedLabel")
        self.speed_lbl.setAlignment(Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignBottom)
        top_m.addWidget(self.pct_lbl)
        top_m.addStretch(1)
        top_m.addWidget(self.speed_lbl, 0, Qt.AlignmentFlag.AlignBottom)
        hl.addLayout(top_m)

        self.prog_bar = StudioProgressBar()
        hl.addWidget(self.prog_bar)

        self.file_lbl = QtWidgets.QLabel("")
        self.file_lbl.setObjectName("FileLabel")
        hl.addWidget(self.file_lbl)
        lay.addWidget(hero)

        lay.addSpacing(22)

        self.check_dots: list[StepDot] = []
        self.check_texts: list[QtWidgets.QLabel] = []
        for _ in range(4):
            rw = QtWidgets.QWidget()
            rh = QtWidgets.QHBoxLayout(rw)
            rh.setContentsMargins(6, 5, 6, 5)
            rh.setSpacing(12)
            dot = StepDot(20)
            txt = QtWidgets.QLabel()
            txt.setObjectName("CheckText")
            rh.addWidget(dot)
            rh.addWidget(txt, 1)
            lay.addWidget(rw)
            self.check_dots.append(dot)
            self.check_texts.append(txt)

        lay.addSpacing(14)
        self.p_error = QtWidgets.QLabel()
        self.p_error.setObjectName("ErrorBanner")
        self.p_error.setWordWrap(True)
        self.p_error.setVisible(False)
        lay.addWidget(self.p_error)

        lay.addStretch(1)

        footer, fh = self._make_footer()
        self.p_btn_back = QtWidgets.QPushButton()
        self.p_btn_back.setObjectName("SecondaryBtn")
        self.p_btn_back.setCursor(Qt.CursorShape.PointingHandCursor)
        self.p_btn_back.setVisible(False)
        self.p_btn_back.clicked.connect(lambda: self._go_page(1))
        fh.addWidget(self.p_btn_back)
        fh.addStretch(1)
        lay.addWidget(footer)
        return page

    # ---- Page 3: Complete ----
    def _build_page_done(self) -> QtWidgets.QWidget:
        page = QtWidgets.QWidget()
        lay = QtWidgets.QVBoxLayout(page)
        lay.setContentsMargins(34, 24, 34, 24)
        lay.setSpacing(0)

        badge_row = QtWidgets.QHBoxLayout()
        badge_row.setSpacing(14)
        self.done_icon = MiniIcon("check_big", "#78c49c", 48)
        tcol = QtWidgets.QVBoxLayout()
        tcol.setSpacing(3)
        self.d_title = QtWidgets.QLabel(); self.d_title.setObjectName("PageTitle")
        self.d_sub = QtWidgets.QLabel(); self.d_sub.setObjectName("PageSub")
        self.d_sub.setWordWrap(True)
        tcol.addWidget(self.d_title)
        tcol.addWidget(self.d_sub)
        badge_row.addWidget(self.done_icon, 0, Qt.AlignmentFlag.AlignTop)
        badge_row.addLayout(tcol, 1)
        lay.addLayout(badge_row)

        lay.addSpacing(26)

        scard = QtWidgets.QFrame()
        scard.setObjectName("SummaryCard")
        sl = QtWidgets.QVBoxLayout(scard)
        sl.setContentsMargins(18, 16, 18, 16)
        sl.setSpacing(12)

        grid = QtWidgets.QGridLayout()
        grid.setHorizontalSpacing(16)
        grid.setVerticalSpacing(10)
        grid.setColumnStretch(1, 1)
        self.dk_dir = QtWidgets.QLabel(); self.dk_dir.setObjectName("MetaKey")
        self.dv_dir = QtWidgets.QLabel(); self.dv_dir.setObjectName("MetaVal")
        self.dv_dir.setTextInteractionFlags(Qt.TextInteractionFlag.TextSelectableByMouse)
        self.dk_cmd = QtWidgets.QLabel(); self.dk_cmd.setObjectName("MetaKey")
        self.dv_cmd = QtWidgets.QLabel(); self.dv_cmd.setObjectName("MetaVal")
        self.dk_menu = QtWidgets.QLabel(); self.dk_menu.setObjectName("MetaKey")
        self.dv_menu = QtWidgets.QLabel(); self.dv_menu.setObjectName("MetaValSoft")
        for r_i, (kw, vw) in enumerate((
            (self.dk_dir, self.dv_dir),
            (self.dk_cmd, self.dv_cmd),
            (self.dk_menu, self.dv_menu),
        )):
            grid.addWidget(kw, r_i, 0, Qt.AlignmentFlag.AlignLeft)
            grid.addWidget(vw, r_i, 1, Qt.AlignmentFlag.AlignLeft)
        sl.addLayout(grid)

        dsep = QtWidgets.QFrame()
        dsep.setFixedHeight(1)
        dsep.setStyleSheet("background-color: rgba(255,255,255,14);")
        sl.addWidget(dsep)

        drow = QtWidgets.QHBoxLayout()
        self.d_btn_folder = QtWidgets.QPushButton()
        self.d_btn_folder.setObjectName("SmallBtn")
        self.d_btn_folder.setCursor(Qt.CursorShape.PointingHandCursor)
        self.d_btn_folder.clicked.connect(
            lambda: open_folder(self._last_install_dir)
            if self._last_install_dir
            else None
        )
        drow.addWidget(self.d_btn_folder)
        drow.addStretch(1)
        sl.addLayout(drow)
        lay.addWidget(scard)

        lay.addSpacing(14)
        self.d_tip = QtWidgets.QLabel()
        self.d_tip.setObjectName("HintBanner")
        self.d_tip.setWordWrap(True)
        lay.addWidget(self.d_tip)

        lay.addStretch(1)

        footer, fh = self._make_footer()
        self.d_btn_close = QtWidgets.QPushButton()
        self.d_btn_close.setObjectName("GhostBtn")
        self.d_btn_close.setCursor(Qt.CursorShape.PointingHandCursor)
        self.d_btn_close.clicked.connect(self.close)

        self.d_btn_launch = QtWidgets.QPushButton()
        self.d_btn_launch.setObjectName("PrimaryBtn")
        self.d_btn_launch.setCursor(Qt.CursorShape.PointingHandCursor)
        self.d_btn_launch.clicked.connect(self._launch_just_installed)

        fh.addWidget(self.d_btn_close)
        fh.addStretch(1)
        fh.addWidget(self.d_btn_launch)
        lay.addWidget(footer)
        return page

    # ---- Page 4: Uninstall ----
    def _build_page_uninstall(self) -> QtWidgets.QWidget:
        page = QtWidgets.QWidget()
        lay = QtWidgets.QVBoxLayout(page)
        lay.setContentsMargins(34, 18, 34, 24)
        lay.setSpacing(0)

        self.u_title = QtWidgets.QLabel(); self.u_title.setObjectName("PageTitle")
        self.u_sub = QtWidgets.QLabel(); self.u_sub.setObjectName("PageSub")
        self.u_sub.setWordWrap(True)
        lay.addWidget(self.u_title)
        lay.addSpacing(6)
        lay.addWidget(self.u_sub)
        lay.addSpacing(22)

        self.u_card = QtWidgets.QFrame()
        self.u_card.setObjectName("DangerCard")
        ul = QtWidgets.QGridLayout(self.u_card)
        ul.setContentsMargins(18, 16, 18, 16)
        ul.setHorizontalSpacing(14)
        ul.setVerticalSpacing(9)
        ul.setColumnStretch(1, 1)

        self.uk_dir = QtWidgets.QLabel(); self.uk_dir.setObjectName("MetaKey")
        self.uv_dir = QtWidgets.QLabel(); self.uv_dir.setObjectName("MetaVal")
        self.uk_bin = QtWidgets.QLabel(); self.uk_bin.setObjectName("MetaKey")
        self.uv_bin = QtWidgets.QLabel(); self.uv_bin.setObjectName("MetaVal")
        self.uk_desk = QtWidgets.QLabel(); self.uk_desk.setObjectName("MetaKey")
        self.uv_desk = QtWidgets.QLabel(); self.uv_desk.setObjectName("MetaVal")
        self.uk_short = QtWidgets.QLabel(); self.uk_short.setObjectName("MetaKey")
        self.uv_short = QtWidgets.QLabel(); self.uv_short.setObjectName("MetaVal")
        for r_i, (kw, vw) in enumerate((
            (self.uk_dir, self.uv_dir),
            (self.uk_bin, self.uv_bin),
            (self.uk_desk, self.uv_desk),
            (self.uk_short, self.uv_short),
        )):
            ul.addWidget(kw, r_i, 0, Qt.AlignmentFlag.AlignLeft | Qt.AlignmentFlag.AlignVCenter)
            ul.addWidget(vw, r_i, 1, Qt.AlignmentFlag.AlignVCenter)
        lay.addWidget(self.u_card)

        lay.addSpacing(14)
        self.u_safe = QtWidgets.QLabel()
        self.u_safe.setObjectName("SafeBanner")
        self.u_safe.setWordWrap(True)
        lay.addWidget(self.u_safe)

        lay.addSpacing(18)
        self.u_prog = StudioProgressBar(color_a="#c25555", color_b="#eea8a8")
        self.u_prog.setVisible(False)
        lay.addWidget(self.u_prog)

        lay.addSpacing(10)
        self.u_error = QtWidgets.QLabel()
        self.u_error.setObjectName("ErrorBanner")
        self.u_error.setWordWrap(True)
        self.u_error.setVisible(False)
        lay.addWidget(self.u_error)

        lay.addStretch(1)

        footer, fh = self._make_footer()
        self.u_btn_back = QtWidgets.QPushButton()
        self.u_btn_back.setObjectName("GhostBtn")
        self.u_btn_back.setCursor(Qt.CursorShape.PointingHandCursor)
        self.u_btn_back.clicked.connect(lambda: self._go_page(0))

        self.u_btn_reinstall = QtWidgets.QPushButton()
        self.u_btn_reinstall.setObjectName("SecondaryBtn")
        self.u_btn_reinstall.setCursor(Qt.CursorShape.PointingHandCursor)
        self.u_btn_reinstall.setVisible(False)
        self.u_btn_reinstall.clicked.connect(lambda: self._go_page(1))

        self.u_btn_confirm = QtWidgets.QPushButton()
        self.u_btn_confirm.setObjectName("DangerBtn")
        self.u_btn_confirm.setCursor(Qt.CursorShape.PointingHandCursor)
        self.u_btn_confirm.clicked.connect(self._start_uninstall)

        fh.addWidget(self.u_btn_back)
        fh.addStretch(1)
        fh.addWidget(self.u_btn_reinstall)
        fh.addWidget(self.u_btn_confirm)
        lay.addWidget(footer)
        return page

    # ---- State, i18n & Navigation ----
    def _set_lang(self, code: str) -> None:
        self.lang = code
        self._apply_texts()
        self._refresh_welcome_view()
        self._update_space_hint()
        self._update_top_pill()

    def _apply_texts(self) -> None:
        self.setWindowTitle(self._tr("win_title"))
        self.brand_by.setText(self._tr("byline"))
        for idx, lbl in enumerate(self.step_labels):
            lbl.setText(self._tr(f"step_{idx + 1}"))

        self.btn_tr.setProperty("active", self.lang == "tr")
        self.btn_en.setProperty("active", self.lang == "en")
        for b in (self.btn_tr, self.btn_en):
            b.style().unpolish(b)
            b.style().polish(b)

        if self.payload_dir:
            sz = fmt_bytes(self.payload_bytes) if self.payload_bytes > 0 else self._tr("calculating")
            self.payload_chip.setText(self._tr("payload_chip", size=sz))
        else:
            self.payload_chip.setText(self._tr("payload_missing_chip"))

        # Welcome fresh
        for i in range(3):
            self.feat_titles[i].setText(self._tr(f"feat{i + 1}_title"))
            self.feat_descs[i].setText(self._tr(f"feat{i + 1}_desc"))
        self.w_fresh_hint.setText(self._tr("fresh_hint"))

        # Welcome installed
        self.inst_badge.setText(self._tr("installed_badge"))
        self.mk_path.setText(self._tr("meta_path"))
        self.mk_bin.setText(self._tr("meta_launcher"))
        self.mk_size.setText(self._tr("meta_size"))
        self.mk_int.setText(self._tr("meta_integration"))
        self.btn_inst_open.setText(self._tr("btn_open_browser"))
        self.btn_inst_folder.setText(self._tr("btn_open_folder"))
        self.btn_inst_remove.setText(self._tr("btn_uninstall"))
        self.w_find_tip.setText(self._tr("find_tip"))
        self.w_no_payload_note.setText(self._tr("no_payload_note"))

        # Options
        self.o_title.setText(self._tr("opt_title"))
        self.o_sub.setText(self._tr("opt_sub"))
        self.card_user.title_lbl.setText(self._tr("opt_user_title"))
        self.card_user.badge_lbl.setText(self._tr("opt_user_badge"))
        self.card_user.desc_lbl.setText(self._tr("opt_user_desc"))
        self.card_sys.title_lbl.setText(self._tr("opt_sys_title"))
        self.card_sys.badge_lbl.setText(self._tr("opt_sys_badge"))
        self.card_sys.desc_lbl.setText(self._tr("opt_sys_desc"))
        self.o_path_lbl.setText(self._tr("opt_path_label"))
        self.btn_browse.setText(self._tr("opt_browse"))
        self.o_sw_lbl.setText(self._tr("opt_switches_label"))
        self.sw_shortcut.title_lbl.setText(self._tr("sw_shortcut_title"))
        self.sw_shortcut.desc_lbl.setText(self._tr("sw_shortcut_desc"))
        self.sw_menu.title_lbl.setText(self._tr("sw_menu_title"))
        self.sw_menu.desc_lbl.setText(self._tr("sw_menu_desc"))
        self.sw_default.title_lbl.setText(self._tr("sw_default_title"))
        self.sw_default.desc_lbl.setText(self._tr("sw_default_desc"))
        self.o_btn_back.setText(self._tr("btn_back"))
        self.o_btn_install.setText(
            self._tr("btn_update_now") if self.installed else self._tr("btn_install_now")
        )

        # Progress
        self.p_title.setText(
            self._tr("prog_title_update") if self._is_updating else self._tr("prog_title_install")
        )
        self.p_sub.setText(self._tr("prog_sub"))
        for i in range(4):
            self.check_texts[i].setText(self._tr(f"prog_step_{i + 1}"))
        self.p_btn_back.setText(self._tr("btn_back_opts"))

        # Done
        self.d_title.setText(self._tr("done_title"))
        self.d_sub.setText(
            self._tr("done_sub_update") if self._is_updating else self._tr("done_sub")
        )
        self.dk_dir.setText(self._tr("done_dir"))
        self.dk_cmd.setText(self._tr("done_cmd"))
        self.dk_menu.setText(self._tr("done_menu"))
        self.dv_menu.setText(
            self._tr("done_menu_desk") if self._last_has_shortcut else self._tr("done_menu_val")
        )
        self.d_btn_folder.setText(self._tr("btn_open_folder"))
        self.d_tip.setText(self._tr("find_tip"))
        self.d_btn_close.setText(self._tr("btn_close"))
        self.d_btn_launch.setText(self._tr("btn_launch_loom"))

        # Uninstall
        if self._uninstalled_done:
            self.u_title.setText(self._tr("uninst_done_title"))
            self.u_sub.setText(self._tr("uninst_done_sub"))
            self.u_btn_back.setText(self._tr("btn_close"))
        else:
            self.u_title.setText(self._tr("uninst_title"))
            self.u_sub.setText(self._tr("uninst_sub"))
            self.u_btn_back.setText(self._tr("btn_abort"))
        self.uk_dir.setText(self._tr("uninst_item_dir"))
        self.uk_bin.setText(self._tr("uninst_item_bin"))
        self.uk_desk.setText(self._tr("uninst_item_desk"))
        self.uk_short.setText(self._tr("uninst_item_short"))
        self.u_safe.setText(self._tr("uninst_safe"))
        self.u_btn_confirm.setText(self._tr("uninst_btn_confirm"))
        self.u_btn_reinstall.setText(self._tr("uninst_reinstall"))

    def _refresh_welcome_view(self) -> None:
        has_inst = self.installed is not None
        self.w_installed_wrap.setVisible(has_inst)
        self.w_fresh_wrap.setVisible(not has_inst)
        if has_inst and self.installed:
            ic = self.installed
            self.w_title.setText(self._tr("welcome_title_installed"))
            self.w_sub.setText(self._tr("welcome_sub_installed"))
            self.inst_scope_chip.setText(
                self._tr("scope_tag_system" if ic.scope == "system" else "scope_tag_user")
            )
            self.inst_ver_chip.setText(f"v{ic.version}")
            self.mv_path.setText(shorten_home(ic.install_dir))
            bin_txt = shorten_home(ic.launcher)
            if ic.launcher_on_path:
                bin_txt += f"  ({self._tr('in_path')})"
            self.mv_bin.setText(bin_txt)
            self.mv_size.setText(
                fmt_bytes(ic.size_bytes) if ic.size_bytes is not None else self._tr("calculating")
            )
            parts = [
                self._tr("menu_ok" if ic.has_menu else "menu_no"),
                self._tr("desktop_ok" if ic.has_desktop_shortcut else "desktop_no"),
                self._tr("default_ok" if ic.is_default else "default_no"),
            ]
            self.mv_int.setText("  ·  ".join(parts))
            self.w_btn_cancel.setText(self._tr("btn_close"))
            self.w_no_payload_note.setVisible(self.payload_dir is None)
            if self.payload_dir:
                self.w_btn_next.setText(self._tr("btn_update"))
                self.w_btn_next.setEnabled(True)
            else:
                self.w_btn_next.setText(self._tr("btn_no_payload"))
                self.w_btn_next.setEnabled(False)
        else:
            self.w_title.setText(self._tr("welcome_title_fresh"))
            self.w_sub.setText(self._tr("welcome_sub_fresh"))
            self.w_btn_cancel.setText(self._tr("btn_cancel"))
            if self.payload_dir:
                self.w_btn_next.setText(self._tr("btn_start"))
                self.w_btn_next.setEnabled(True)
            else:
                self.w_btn_next.setText(self._tr("btn_no_payload"))
                self.w_btn_next.setEnabled(False)
        self.o_btn_install.setText(
            self._tr("btn_update_now") if has_inst else self._tr("btn_install_now")
        )

    def _update_rail_steps(self, active_idx: int) -> None:
        for i in range(4):
            num = self.step_nums[i]
            lbl = self.step_labels[i]
            if active_idx < 0:
                st = "pending"
                num.setText(str(i + 1))
            elif i < active_idx:
                st = "done"
                num.setText("✓")
            elif i == active_idx:
                st = "active"
                num.setText(str(i + 1))
            else:
                st = "pending"
                num.setText(str(i + 1))
            num.setProperty("state", st)
            lbl.setProperty("state", st)
            for w in (num, lbl):
                w.style().unpolish(w)
                w.style().polish(w)

    def _update_top_pill(self) -> None:
        idx = self.stack.currentIndex()
        if idx == 4:
            self.top_pill.setText(self._tr("pill_uninstall"))
            self.top_pill.setProperty("kind", "danger")
        elif idx == 0 and self.installed is not None:
            self.top_pill.setText(self._tr("pill_manage"))
            self.top_pill.setProperty("kind", "installed")
        else:
            self.top_pill.setText(self._tr("pill_setup"))
            self.top_pill.setProperty("kind", "normal")
        self.top_pill.style().unpolish(self.top_pill)
        self.top_pill.style().polish(self.top_pill)

    def _go_page(self, idx: int) -> None:
        self.stack.setCurrentIndex(idx)
        self._update_rail_steps(idx if idx < 4 else -1)
        self._update_top_pill()
        if idx == 1:
            self._update_space_hint()

    def _go_uninstall(self) -> None:
        if not self.installed:
            return
        self._uninstalled_done = False
        ic = self.installed
        self.uv_dir.setText(shorten_home(ic.install_dir))
        self.uv_bin.setText(shorten_home(ic.launcher))
        self.uv_desk.setText(
            "Start Menu · Windows Registry" if IS_WINDOWS else f"{DESKTOP_ID}.desktop · hicolor/loom.*"
        )
        ddir = get_desktop_dir()
        short_name = f"{APP_NAME}.lnk" if IS_WINDOWS else "Loom-Browser.desktop"
        if ddir and (ddir / short_name).is_file():
            self.uv_short.setText(shorten_home(ddir / short_name))
            self.uk_short.setVisible(True)
            self.uv_short.setVisible(True)
        else:
            self.uk_short.setVisible(False)
            self.uv_short.setVisible(False)
        self.u_card.setVisible(True)
        self.u_prog.setVisible(False)
        self.u_prog.setValue(0, instant=True)
        self.u_error.setVisible(False)
        self.u_btn_confirm.setVisible(True)
        self.u_btn_confirm.setEnabled(True)
        self.u_btn_reinstall.setVisible(False)
        self.u_btn_back.setEnabled(True)
        try:
            self.u_btn_back.clicked.disconnect()
        except Exception:
            pass
        self.u_btn_back.clicked.connect(lambda: self._go_page(0))
        self._apply_texts()
        self._go_page(4)

    def _select_scope(self, scope: str, keep_custom: bool = False) -> None:
        self.scope = scope
        self.card_user.setSelected(scope == "user")
        self.card_sys.setSelected(scope == "system")
        if not keep_custom:
            default_dir, _, _, _ = scope_paths(scope, "")
            self.path_input.setText(str(default_dir))
        elif self.custom_prefix:
            self.path_input.setText(self.custom_prefix)
        self._update_space_hint()

    def _browse_dir(self) -> None:
        start = self.path_input.text().strip() or str(Path.home())
        chosen = QtWidgets.QFileDialog.getExistingDirectory(
            self, self._tr("opt_browse_title"), start
        )
        if chosen:
            p = Path(chosen)
            dir_slug = APP_WIN_DIR if IS_WINDOWS else APP_SLUG
            if p.name.lower() != dir_slug.lower():
                p = p / dir_slug
            self.path_input.setText(str(p))

    def _update_space_hint(self) -> None:
        target = Path(os.path.expanduser(self.path_input.text().strip() or str(Path.home())))
        free = disk_free_for(target)
        req = self.payload_bytes if self.payload_bytes > 0 else 360 * 1024 * 1024
        low = free > 0 and free < int(req * 1.15)
        key = "opt_space_low" if low else "opt_space"
        self.space_hint.setText(self._tr(key, req=fmt_bytes(req), free=fmt_bytes(free)))
        self.space_hint.setProperty("warn", low)
        self.space_hint.style().unpolish(self.space_hint)
        self.space_hint.style().polish(self.space_hint)
        self.o_btn_install.setEnabled(bool(self.payload_dir) and not low)

    # ---- Size Background Scans ----
    def _start_size_scans(self) -> None:
        if self.payload_dir:
            w = SizeWorker("payload", self.payload_dir, self)
            w.computed.connect(self._on_size_computed)
            self._size_workers.append(w)
            w.start()
        if self.installed:
            w = SizeWorker("installed", self.installed.install_dir, self)
            w.computed.connect(self._on_size_computed)
            self._size_workers.append(w)
            w.start()

    def _on_size_computed(self, tag: str, num_bytes: int) -> None:
        if tag == "payload":
            self.payload_bytes = num_bytes
            self.payload_chip.setText(self._tr("payload_chip", size=fmt_bytes(num_bytes)))
            self._update_space_hint()
        elif tag == "installed" and self.installed:
            self.installed.size_bytes = num_bytes
            self.mv_size.setText(fmt_bytes(num_bytes))

    # ---- Actions ----
    def _launch_installed(self) -> None:
        if not self.installed:
            return
        launch_detached([str(self.installed.exec_path)])
        self.close()

    def _open_installed_folder(self) -> None:
        if not self.installed:
            return
        open_folder(self.installed.install_dir)

    def _launch_just_installed(self) -> None:
        if self._last_launcher:
            extra = None if self._is_updating else {"LOOM_SHOW_ONBOARDING": "1"}
            launch_detached([self._last_launcher], extra_env=extra)
        self.close()

    def _set_check_state(self, idx: int, state: str) -> None:
        if 0 <= idx < 4:
            self.check_dots[idx].setState(state)
            lbl = self.check_texts[idx]
            lbl.setProperty("state", state)
            lbl.style().unpolish(lbl)
            lbl.style().polish(lbl)

    def _start_install(self) -> None:
        if not self.payload_dir or self._busy:
            return
        target_str = os.path.expanduser(self.path_input.text().strip())
        if not target_str:
            return
        self._busy = True
        self._is_updating = self.installed is not None
        self.btn_close.setEnabled(False)
        self.p_error.setVisible(False)
        self.p_btn_back.setVisible(False)
        self.pct_lbl.setText("0%")
        self.speed_lbl.setText("")
        self.file_lbl.setText(self._tr("prog_prep"))
        self.prog_bar.setValue(0, instant=True)
        for i in range(4):
            self._set_check_state(i, "pending")
        self._apply_texts()
        self._go_page(2)

        worker = InstallWorker(
            script_dir=self.script_dir,
            payload_dir=self.payload_dir,
            scope=self.scope,
            install_dir=Path(target_str),
            do_menu=self.sw_menu.switch.isChecked(),
            do_shortcut=self.sw_shortcut.switch.isChecked(),
            do_default=self.sw_default.switch.isChecked(),
            is_fresh_install=not self._is_updating,
            lang=self.lang,
            parent=self,
        )
        worker.progress.connect(self._on_install_progress)
        worker.step_state.connect(self._set_check_state)
        worker.status_line.connect(self.file_lbl.setText)
        worker.finished_ok.connect(self._on_install_done)
        worker.failed.connect(self._on_install_error)
        self._install_worker = worker
        worker.start()

    def _on_install_progress(
        self, pct: int, copied: int, total: int, mb_s: float, rel_file: str
    ) -> None:
        self.pct_lbl.setText(f"{pct}%")
        self.prog_bar.setValue(pct)
        if total > 0:
            self.speed_lbl.setText(
                f"{fmt_bytes(copied)} / {fmt_bytes(total)}  ·  {mb_s:.0f} MB/s"
            )
        if rel_file:
            shown = rel_file if len(rel_file) <= 56 else "…" + rel_file[-55:]
            self.file_lbl.setText(shown)

    def _on_install_done(self, inst_dir: str, launcher: str, has_shortcut: bool) -> None:
        self._busy = False
        self.btn_close.setEnabled(True)
        self._last_install_dir = inst_dir
        self._last_launcher = launcher
        self._last_has_shortcut = has_shortcut
        self.installed = detect_existing_install(inst_dir)
        self.dv_dir.setText(shorten_home(inst_dir))
        l_path = Path(launcher)
        self.dv_cmd.setText(BIN_NAME if is_dir_on_path(l_path.parent) else shorten_home(launcher))
        self._apply_texts()
        self._refresh_welcome_view()
        self._go_page(3)

    def _on_install_error(self, message: str) -> None:
        self._busy = False
        self.btn_close.setEnabled(True)
        self.p_error.setText(f"{self._tr('prog_err_title')}: {message}")
        self.p_error.setVisible(True)
        self.p_btn_back.setVisible(True)

    def _start_uninstall(self) -> None:
        if not self.installed or self._busy:
            return
        self._busy = True
        self.btn_close.setEnabled(False)
        self.u_btn_confirm.setEnabled(False)
        self.u_btn_back.setEnabled(False)
        self.u_error.setVisible(False)
        self.u_prog.setVisible(True)
        self.u_prog.setValue(10)
        self.u_sub.setText(self._tr("uninst_working"))

        worker = UninstallWorker(
            script_dir=self.script_dir,
            copy=self.installed,
            lang=self.lang,
            parent=self,
        )
        worker.progress.connect(lambda v: self.u_prog.setValue(v))
        worker.finished_ok.connect(self._on_uninstall_done)
        worker.failed.connect(self._on_uninstall_error)
        self._uninstall_worker = worker
        worker.start()

    def _on_uninstall_done(self) -> None:
        self._busy = False
        self._uninstalled_done = True
        self.btn_close.setEnabled(True)
        self.installed = None
        self.u_card.setVisible(False)
        self.u_prog.setValue(100, instant=True)
        self.u_btn_confirm.setVisible(False)
        self.u_btn_reinstall.setVisible(self.payload_dir is not None)
        self.u_btn_back.setEnabled(True)
        try:
            self.u_btn_back.clicked.disconnect()
        except Exception:
            pass
        self.u_btn_back.clicked.connect(self.close)
        self._apply_texts()
        self._refresh_welcome_view()

    def _on_uninstall_error(self, message: str) -> None:
        self._busy = False
        self.btn_close.setEnabled(True)
        self.u_btn_confirm.setEnabled(True)
        self.u_btn_back.setEnabled(True)
        self.u_error.setText(message)
        self.u_error.setVisible(True)

    def _try_close(self) -> None:
        if not self._busy:
            self.close()

    # ---- Wayland & X11 Smooth Dragging ----
    def mousePressEvent(self, event) -> None:
        if event.button() == Qt.MouseButton.LeftButton:
            pos = event.position().toPoint()
            if pos.y() < 64 or pos.x() < 258:
                wh = self.windowHandle()
                if wh and hasattr(wh, "startSystemMove") and wh.startSystemMove():
                    return
                self._drag_pos = event.globalPosition().toPoint() - self.frameGeometry().topLeft()
        super().mousePressEvent(event)

    def mouseMoveEvent(self, event) -> None:
        if self._drag_pos is not None and (event.buttons() & Qt.MouseButton.LeftButton):
            self.move(event.globalPosition().toPoint() - self._drag_pos)
        super().mouseMoveEvent(event)

    def mouseReleaseEvent(self, event) -> None:
        self._drag_pos = None
        super().mouseReleaseEvent(event)


def capture_preview_screenshots(win: LoomInstallerWindow, out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    app = QtWidgets.QApplication.instance()

    def snap(name: str) -> None:
        win.show()
        win.repaint()
        if app:
            app.processEvents()
        pm = win.grab()
        pm.save(str(out_dir / name), "PNG")

    # 1. Existing installation view
    win.payload_bytes = 358 * 1024 * 1024
    win.installed = InstalledCopy(
        scope="user",
        install_dir=Path.home() / ".local" / "share" / APP_SLUG,
        launcher=Path.home() / ".local" / "bin" / BIN_NAME,
        version=win.version,
        has_menu=True,
        has_desktop_shortcut=True,
        is_default=False,
        launcher_on_path=True,
        size_bytes=358 * 1024 * 1024,
    )
    win._apply_texts()
    win._refresh_welcome_view()
    win._go_page(0)
    snap("01-welcome-installed.png")

    # 2. Fresh welcome view
    saved_inst = win.installed
    win.installed = None
    win._apply_texts()
    win._refresh_welcome_view()
    win._go_page(0)
    snap("02-welcome-fresh.png")

    # 3. Options view
    win.installed = saved_inst
    win._apply_texts()
    win._refresh_welcome_view()
    win._go_page(1)
    snap("03-options.png")

    # 4. Live progress view
    win._is_updating = True
    win._apply_texts()
    win._go_page(2)
    win.pct_lbl.setText("64%")
    win.prog_bar.setValue(64, instant=True)
    win.speed_lbl.setText("229 MB / 358 MB  ·  412 MB/s")
    win.file_lbl.setText("libxul.so")
    win._set_check_state(0, "done")
    win._set_check_state(1, "active")
    win._set_check_state(2, "pending")
    win._set_check_state(3, "pending")
    snap("04-progress.png")

    # 5. Done view
    win._last_install_dir = str(Path.home() / ".local" / "share" / APP_SLUG)
    win._last_launcher = str(Path.home() / ".local" / "bin" / BIN_NAME)
    win._last_has_shortcut = True
    win.dv_dir.setText("~/.local/share/loom-browser")
    win.dv_cmd.setText("loom")
    win._apply_texts()
    win._go_page(3)
    snap("05-done.png")

    # 6. Uninstall view
    win._go_uninstall()
    snap("06-uninstall.png")


def detect_default_lang() -> str:
    if IS_WINDOWS:
        try:
            # Windows LANGID 0x041F = Turkish (tr-TR)
            if (ctypes.windll.kernel32.GetUserDefaultUILanguage() & 0x3FF) == 0x1F:
                return "tr"
        except Exception:
            pass
        try:
            loc = locale.getlocale()[0] or ""
            if loc.lower().startswith("tr"):
                return "tr"
        except Exception:
            pass
        return "en"
    raw = os.environ.get("LC_ALL") or os.environ.get("LC_MESSAGES") or os.environ.get("LANG") or "en"
    return "tr" if raw.lower().startswith("tr") else "en"


def main() -> int:
    parser = argparse.ArgumentParser(description="Loom Browser Studio Setup GUI (Windows & Linux)")
    parser.add_argument("--install", action="store_const", const="install", dest="mode")
    parser.add_argument("--uninstall", action="store_const", const="uninstall", dest="mode")
    parser.add_argument("--user", action="store_const", const="user", dest="scope")
    parser.add_argument("--system", action="store_const", const="system", dest="scope")
    parser.add_argument("--prefix", default="")
    parser.add_argument("--source", default="")
    parser.add_argument("--lang", choices=("tr", "en"), default="")
    parser.add_argument("--shortcut", action="store_true", default=True)
    parser.add_argument("--no-shortcut", action="store_false", dest="shortcut")
    parser.add_argument("--default-browser", action="store_true", default=False)
    parser.add_argument("--screenshot-dir", default="")
    args = parser.parse_args()

    script_dir = Path(__file__).resolve().parent
    payload = find_payload(script_dir, args.source)
    version = "1.0.0"
    ver_file = script_dir / "VERSION"
    if ver_file.is_file():
        v = ver_file.read_text(encoding="utf-8", errors="ignore").strip()
        if v:
            version = v
    elif payload:
        version = read_app_version(payload, version)
    else:
        inst = detect_existing_install(args.prefix)
        if inst:
            version = inst.version

    offscreen = bool(args.screenshot_dir)
    if offscreen and "QT_QPA_PLATFORM" not in os.environ:
        os.environ["QT_QPA_PLATFORM"] = "offscreen"

    app = QtWidgets.QApplication(sys.argv)
    app.setApplicationName(APP_NAME)
    if not IS_WINDOWS and hasattr(app, "setDesktopFileName"):
        app.setDesktopFileName(DESKTOP_ID)

    win = LoomInstallerWindow(
        script_dir=script_dir,
        payload_dir=payload if not offscreen else (payload or script_dir),
        version=version,
        lang=args.lang or detect_default_lang(),
        start_mode=args.mode or "install",
        initial_scope=args.scope or "user",
        custom_prefix=args.prefix,
        default_shortcut=args.shortcut,
        default_browser=args.default_browser,
        offscreen=offscreen,
    )

    if offscreen:
        capture_preview_screenshots(win, Path(args.screenshot_dir))
        return 0

    # Center on primary screen
    screen = app.primaryScreen()
    if screen:
        geo = screen.availableGeometry()
        win.move(
            geo.x() + (geo.width() - win.width()) // 2,
            geo.y() + (geo.height() - win.height()) // 2,
        )
    win.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
