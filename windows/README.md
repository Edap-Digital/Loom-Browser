<div align="center">

<img src="overlay/browser/branding/unofficial/content/about-logo.svg" alt="Loom Browser — Aperture Loom" width="84" height="84" />

# Loom Browser

**Minimalist, düşük RAM tüketimli, stüdyo estetiğine sahip masaüstü web tarayıcısı.**  
Mozilla Gecko motoru üzerine **Edap Digital** tarafından sıfırdan tasarlanmıştır.

[![Engine](https://img.shields.io/badge/Engine-Mozilla%20Gecko-181b23?style=flat-square&logo=firefox&logoColor=eef0f4)](https://firefox-source-docs.mozilla.org/)
[![Platform](https://img.shields.io/badge/Platform-Linux%20%7C%20Windows-181b23?style=flat-square)](https://github.com/Edap-Digital/loom-browser)
[![Languages](https://img.shields.io/badge/Languages-TR%20%7C%20EN-181b23?style=flat-square)](#dil-paketi-yönetimi)
[![License](https://img.shields.io/badge/License-MPL--2.0-181b23?style=flat-square)](https://www.mozilla.org/en-US/MPL/2.0/)

</div>

---

## Neden Loom?

Loom, modern tarayıcıların görsel kalabalığını, reklam/öneri akışlarını ve gereksiz bellek tüketimini ortadan kaldırarak odağı yalnızca içeriğe ve üretkenliğe veren **mimari bir çalışma alanı** sunar.

### Öne Çıkan Özellikler

| Alan | Özellikler |
| :--- | :--- |
| **Aperture Loom Kimliği** | Özel tasarlanmış Aperture Loom logosu, pencere/görev çubuğu simgeleri, özel gizli pencere amblemi ve mat darkroom yüzey dili. |
| **Yeni Sekme & Ana Ekran** | Ekran boyutuna tam duyarlı (responsive) tek ekran yerleşim; **4 farklı saat stili** (_Minimal, Editorial Serif, Technical Mono, Split Tiles_), saniye/12-24 saat ayarı, **5 atmosferik arka plan** + özel duvar kağıdı, **Hızlı Bağlantılar**, otomatik kaydedilen **Not Defteri**, **Odak Sayacı (Pomodoro)** ve kapatılabilir alt marka çubuğu. |
| **Loom Studio (`about:preferences`)** | Baştan sona yeniden tasarlanmış ayarlar deneyimi. Canlı **Tarayıcı Kabuğu Önizlemesi** ve **Ana Ekran Önizlemesi** (kaydırırken üstte sabit kalır), anlık yüzey tonları (_Obsidian, Slate, Warm Noir, Pine, Graphite_), vurgu renkleri ve tam Mozilla Hesabı / Eşitleme uyumu. |
| **İki Dilli Arayüz (`TR ↔ EN`)** | Loom Studio, Yeni Sekme, Kenar Çubuğu, Komut Paleti, Loom Kasa, İndirilenler ve tüm yerleşik Gecko ayarları tek tıkla anında Türkçe veya İngilizce arasında geçiş yapar. |
| **Dikey Sekmeler & Çalışma Alanları** | `52px ↔ 220px` daralabilen dikey sekme kenar çubuğu, özelleştirilebilir **Çalışma Alanları (Spaces)**, üst/alt taşınabilir araç çubuğu ve isteğe bağlı yüzen web tuvali. |
| **Akıllı RAM Koruyucu** | Sabitlenmemiş ve ses çalmayan arka plan sekmelerini belirlenen süre sonunda otomatik uyutur (`discardBrowser`), tek tıkla manuel bellek temizliği sunar. |
| **Yerleşik Üretkenlik Araçları** | **Loom Komut Paleti**, **Weaver Odak Modu**, **Split Studio** (bölünmüş ekran), **Loom Glance**, **Loom Kasa (`about:logins`)**, **Edap Digital Dev Kit** ve **Clean Copy**. |

---

## Kısayollar

| Kısayol | İşlev |
| :--- | :--- |
| `Ctrl + K` | Loom Komut Paleti |
| `Ctrl + Shift + S` | Split Studio (Yan Yana Bölünmüş Görünüm) |
| `Alt + Z` | Weaver Odak Modu |
| `Alt + Tık` | Loom Glance (Hızlı Önizleme) |
| `Ctrl + Alt + 1..9` | Çalışma Alanları (Spaces) Arası Geçiş |
| `Ctrl + Shift + D` | Edap Digital Dev Kit |
| `Ctrl + Shift + C` | Clean Copy (Temiz Bağlantı Kopyala) |

---

## Ekip Kurulumu (Linux & Windows)

Bu depo **overlay + patch** mimarisini kullanır. Tüm Loom dosyaları `overlay/`, Gecko çekirdek değişiklikleri ise `patches/loom.patch` içinde tutulur. Windows ve Linux geliştiricileri aynı repo üzerinden iki yönlü çalışır.

### Windows Kurulumu (Doğrudan PowerShell — Önerilen)

1. [Git for Windows](https://git-scm.com/download/win), [Python 3](https://www.python.org/downloads/windows/) ve [MozillaBuild](https://ftp.mozilla.org/pub/mozilla/libraries/win32/MozillaBuildSetup-Latest.exe) kurun.
2. **PowerShell** açın ve proje klasöründe şu komutları çalıştırın:
   ```powershell
   # Hızlı UI geliştirme (Artifact Build — 3-5 dk)
   .\scripts\setup.ps1 -Artifact
   .\scripts\build-windows.ps1 bootstrap -Artifact
   .\scripts\build-windows.ps1 build
   .\scripts\install-locales.ps1
   .\scripts\build-windows.ps1 run
   ```
   > **Tam C++ / Release `.exe` kurulum paketi** için Visual Studio 2022 C++ Build Tools kurulu sistemde `-Artifact` olmadan `.\scripts\setup.ps1`, ardından `.\scripts\build-windows.ps1 bootstrap`, `.\scripts\build-windows.ps1 build`, `.\scripts\install-locales.ps1` ve `.\scripts\package-windows.ps1` çalıştırın.
   > `setup.ps1` otomatik olarak `core.autocrlf=false` ve `core.longpaths=true` ayarlar; `apply.ps1` ise ImageMagick gerektirmeden saf Python ile tüm Aperture Loom PNG ve Windows `.ico` simgelerini üretir.

### Linux Kurulumu

```bash
git clone https://github.com/Edap-Digital/loom-browser.git
cd loom-browser
./scripts/setup.sh
cd firefox
$(uv python find 3.12) ./mach --no-interactive bootstrap --application-choice=browser
$(uv python find 3.12) ./mach build
cd .. && ./scripts/install-locales.sh
cd firefox && $(uv python find 3.12) ./mach run
```

---

## Günlük Geliştirme Akışı (Windows ↔ Linux)

1. **Son değişiklikleri çekin ve `firefox/` ağacına uygulayın:**
   - **Windows (PowerShell):** `git pull; .\scripts\apply.ps1`
   - **Linux:** `git pull && ./scripts/apply.sh`
2. **Arayüz (XHTML/CSS/JS) değişikliklerini saniyeler içinde derleyin ve Türkçe dil paketini tazeleyin:**
   - **Windows (PowerShell):**
     ```powershell
     .\scripts\build-windows.ps1 faster
     .\scripts\install-locales.ps1
     .\scripts\build-windows.ps1 run
     ```
   - **Linux:**
     ```bash
     cd firefox && $(uv python find 3.12) ./mach build faster
     cd .. && ./scripts/install-locales.sh
     cd firefox && $(uv python find 3.12) ./mach run
     ```
3. **Kendi değişikliklerinizi depoya aktarıp gönderin:**
   - **Windows (PowerShell):** `.\scripts\sync-from-firefox.ps1`
   - **Linux:** `./scripts/sync-from-firefox.sh`
   ```bash
   git add .
   git commit -m "feat: açıklama"
   git push
   ```

---

## Dil Paketi Yönetimi

Varsayılan kurulum `tr` (Türkçe) ve `en-US` (İngilizce) dillerini kurar:

```bash
./scripts/install-locales.sh
```

Yeni dil eklemek için (`de`, `fr`, `es` vb.) `LOOM_LOCALES="tr,de,fr" ./scripts/install-locales.sh` çalıştırıp `overlay/browser/base/content/loom-i18n.mjs` sözlüğüne ilgili dili eklemek yeterlidir.

---

## Dağıtım Paketi (Windows & Linux)

### Windows (`.zip` + Kurulum Sihirbazı + Inno Setup `.exe`)

```powershell
.\scripts\package-windows.ps1
```

Çıktılar `dist/` altında oluşturulur:
- `dist\Loom-Browser-<sürüm>-win64.zip` (+ `.sha256`) — Taşınabilir + `install.bat` / `uninstall.bat` etkileşimli kurulum sihirbazı (Qt6 Studio GUI + sıfır bağımlılıklı PowerShell sihirbazı, Başlat Menüsü/Masaüstü `.lnk`, Program Ekle/Kaldır, Varsayılan Tarayıcı kaydı).
- `dist\Loom-Browser-<sürüm>-win64-setup.exe` (+ `.sha256`) — Sistemde [Inno Setup 6](https://jrsoftware.org/isinfo.php) (`winget install JRSoftware.InnoSetup`) kuruluysa `scripts/loom-setup.iss` üzerinden otomatik üretilen tek dosya Windows kurulum yöneticisi.

### Linux (`.tar.xz` + AppImage)

```bash
./scripts/package-linux.sh
```

Çıktı `dist/Loom-Browser-<sürüm>-linux-x86_64.tar.xz` konumunda oluşturulur.

---

<div align="center">
  <sub>Crafted with precision by <strong>Edap Digital</strong>.</sub>
</div>
