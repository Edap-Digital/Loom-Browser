# Loom Browser — by Edap Digital

Mozilla Gecko motoru üzerine inşa edilen; minimalist, düşük RAM tüketimli, stüdyo estetiğine sahip masaüstü web tarayıcısı.

## Öne Çıkan Özellikler
- **Dikey Sekme Çubuğu & Yüzen Tuval:** Üst yatay sekme çubuğu gizli, `52px ↔ 220px` daralabilen dikey sekme kenar çubuğu, üst/alt taşınabilir araç ve bellek çubuğu ve isteğe bağlı yüzen web tuvali.
- **İki Dilli Arayüz (`Türkçe ↔ English`):** Loom Studio, Yeni Sekme, Kenar Çubuğu, Komut Paleti, Loom Kasa, İndirilenler ve tüm yerleşik Gecko ayarları tek dilde uyumlu çalışır; Loom Studio › Görünüm veya `Ctrl+K` üzerinden anında dil değiştirilebilir.
- **Loom Studio (`about:preferences`):** Yeniden başlatma gerektirmeden anlık çalışan yüzey tonları (*Obsidian, Slate, Warm Noir, Pine, Graphite*), ortam ışığı, kenar boşluğu, RAM uyutma süresi, özelleştirilebilir çalışma alanları ve yeni sekme widget'ları (Mozilla Hesabı & Eşitleme tam uyumlu).
- **Loom Kasa (`about:logins`):** Edap Digital tasarım dilinde mat obsidian yerel şifre kasası.
- **Loom Hızlı Menü, Yer İmleri & İndirilenler:** Sağ menüde Komut/Böl/Odak/Studio hızlı şeridi, yenilenmiş yer imi panelleri ve `about:downloads` indirme merkezi.
- **Akıllı RAM Koruyucu:** Sabitlenmemiş ve ses çalmayan arka plan sekmelerini hareketsizlik sonrasında otomatik uyutur (`discardBrowser`), tek tıkla manuel uyutma sunar.
- **Özelleştirilebilir Çalışma Alanları (Spaces — `Ctrl+Alt+1..9`):** İsim, ikon, renk ve varsayılan açılış sayfası özelleştirilebilir çalışma alanları.
- **Loom Komut Paleti (`Ctrl+K`), Weaver Odak Modu (`Alt+Z`), Split Studio (`Ctrl+Shift+S`), Loom Glance (`Alt + Tık`), Edap Digital Dev Kit (`Ctrl+Shift+D`) & Clean Copy (`Ctrl+Shift+C`).**

---

## Ekip Kurulumu (Linux & Windows)

Bu depo **overlay + patch** yapısını kullanır. Windows'ta ve Linux'ta yapılan tüm değişiklikler aynı `overlay/` ve `patches/loom.patch` dosyaları üzerinden iki yönlü eşitlenir.

### Windows Kurulumu (Önerilen Hızlı Yol — Artifact Build, 3–5 dk)
1. [MozillaBuild](https://ftp.mozilla.org/pub/mozilla/libraries/win32/MozillaBuildSetup-Latest.exe) ve [Git](https://git-scm.com/) kur.
2. **`C:\mozilla-build\start-shell.bat`** terminalini aç *(PowerShell değil)*:
   ```bash
   cd /c
   git clone https://github.com/Edap-Digital/loom-browser.git loom
   cd loom
   ./scripts/setup.sh --artifact
   cd firefox
   ./mach bootstrap --no-interactive --application-choice=browser_artifact_mode
   ./mach build
   cd .. && ./scripts/install-locales.sh
   cd firefox && ./mach run
   ```
*(Tam C++ derlemesi ve `.exe` paketi için `--artifact` olmadan `./scripts/setup.sh` çalıştırıp Visual Studio 2022 C++ Build Tools ile `./mach build && ../scripts/install-locales.sh && ./mach package` kullanabilirsin.)*

### Linux Kurulumu
```bash
git clone https://github.com/Edap-Digital/loom-browser.git
cd loom-browser
./scripts/setup.sh
cd firefox
$(uv python find 3.12) ./mach bootstrap --no-interactive --application-choice=browser
$(uv python find 3.12) ./mach build
cd .. && ./scripts/install-locales.sh
```

### Dil Paketi Yönetimi (Genişletilebilir)
- Varsayılan kurulum `tr` (Türkçe) ve `en-US` (İngilizce) dillerini kurar:
  ```bash
  ./scripts/install-locales.sh
  ```
- İleride yeni dil eklemek için (`de`, `fr`, `es` vb.) `LOOM_LOCALES="tr,de,fr" ./scripts/install-locales.sh` çalıştırmak ve `loom-i18n.mjs` sözlüğüne ilgili dili eklemek yeterlidir.

---

## Karşılıklı Günlük Geliştirme Akışı (Windows ↔ Linux)

1. **Ekip arkadaşının yeni değişikliklerini çek ve uygula:**
   ```bash
   git pull
   ./scripts/apply.sh
   ```
2. **Arayüz (XHTML/CSS/JS) değişikliklerini saniyeler içinde derle ve çalıştır:**
   - **Windows (MozillaBuild):**
     ```bash
     cd firefox && ./mach build faster && ./mach run
     ```
   - **Linux:**
     ```bash
     cd firefox && $(uv python find 3.12) ./mach build faster && $(uv python find 3.12) ./mach run
     ```
3. **Kendi yaptığın değişiklikleri GitHub'a gönder:**
   ```bash
   ./scripts/sync-from-firefox.sh
   git add .
   git commit -m "feat: açıklama"
   git push
   ```

## Linux Dağıtım Paketi
```bash
./scripts/package-linux.sh
```
Çıktı `dist/loom-linux-x86_64.tar.xz` olarak oluşturulur.

---
*Crafted by **Edap Digital**.*
