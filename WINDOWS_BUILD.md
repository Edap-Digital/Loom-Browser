# Loom Browser (Edap Digital) — Windows 10/11 (MozillaBuild) Kurulum ve Derleme Rehberi

Bu depoda Windows'a özel yerel derleme, MozillaBuild ve Inno Setup paketleme ortamı doğrudan **`windows/`** klasörü altında yer alır.

---

## 1. Klasör Düzeni

```text
Loom-Browser/
├── overlay/, patches/, scripts/   # Linux kaynak ve paketleme ortamı
└── windows/                       # Windows (MozillaBuild + Inno Setup) ortamı
    ├── gecko.env                  # Sabitlenmiş Mozilla Gecko commit bilgisi
    ├── mozconfig                  # Windows derleme yapılandırması
    ├── overlay/ & overlay-l10n/   # Windows arayüz ve dil dosyaları
    ├── patches/loom.patch         # Windows Gecko çekirdek yaması
    ├── scripts/
    │   ├── setup.ps1              # Gecko klonlama + overlay & yama uygulama
    │   ├── build-windows.ps1      # MozillaBuild ./mach wrapper (bootstrap/build/faster/run)
    │   ├── dev-windows.ps1        # Geliştirme kısayol betiği
    │   ├── install-locales.ps1    # Türkçe (tr) dil paketi kurulumu
    │   ├── package-windows.ps1    # .exe (Inno Setup) + .zip + .sha256 paketleyici
    │   └── loom-setup.iss         # Inno Setup kurulum betiği
    └── dist/                      # (GitHub'a gönderilmez — yerel .exe / .zip çıktıları)
```

---

## 2. Ön Gereksinimler (Tek Seferlik)

1. **Git for Windows:** https://git-scm.com/download/win
   - Kurulumda *"Checkout as-is, commit Unix-style line endings"* seçeneğini tercih edin (depodaki `.gitattributes` satır sonlarını otomatik korur).
2. **MozillaBuild (Zorunlu):** https://ftp.mozilla.org/pub/mozilla/libraries/win32/MozillaBuildSetup-Latest.exe
   - Varsayılan dizine (`C:\mozilla-build`) kurun.
3. **Inno Setup 6 (Opsiyonel — `.exe` kurulum paketi için):** https://jrsoftware.org/isinfo.php
4. **Kısa Klasör Yolu:** Windows uzun yol sınırına takılmamak için depoyu `C:\loom` gibi kısa bir yola klonlayın.

---

## 3. Kurulum, Derleme ve Paketleme Adımları

PowerShell'i açın ve **`windows/`** klasörüne girerek aşağıdaki adımları çalıştırın:

```powershell
cd C:\
git clone https://github.com/Edap-Digital/Loom-Browser.git loom
cd C:\loom\windows

# 1. Gecko kaynağını indirip Loom overlay & yamalarını uygula (Artifact modu için -Artifact)
powershell -ExecutionPolicy Bypass -File .\scripts\setup.ps1 -Artifact

# 2. MozillaBuild bootstrap ve derleme
powershell -ExecutionPolicy Bypass -File .\scripts\build-windows.ps1 bootstrap -Artifact
powershell -ExecutionPolicy Bypass -File .\scripts\build-windows.ps1 build

# 3. Türkçe dil paketini kur ve tarayıcıyı başlat
powershell -ExecutionPolicy Bypass -File .\scripts\install-locales.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\build-windows.ps1 run
```

> **Arayüz (UI/CSS/JS) değişikliklerinden sonra hızlı yeniden derleme:**
> ```powershell
> powershell -ExecutionPolicy Bypass -File .\scripts\build-windows.ps1 faster
> ```

---

## 4. Windows `.exe` ve `.zip` Yayın Paketi Oluşturma

```powershell
cd C:\loom\windows
powershell -ExecutionPolicy Bypass -File .\scripts\package-windows.ps1
```

Paketleme tamamlandığında `C:\loom\windows\dist\` içinde şunlar oluşur (`.gitignore` ile GitHub deposundan otomatik hariç tutulur; yalnızca **GitHub Releases** sayfasına yüklenir):
- `Loom-Browser-163.0a1-win64-setup.exe` + `.sha256`
- `Loom-Browser-163.0a1-win64.zip` + `.sha256`
- `Loom-Browser-163.0a1-win64/` (taşınabilir klasör)

---

## 5. Sık Karşılaşılan Durumlar

- **MozillaBuild konumu farklıysa:** Betiklere `-MozillaBuildDir "D:\mozilla-build"` parametresi geçilebilir.
- **`patch does not apply`:** Depoyu `git status` ile temiz tutun; `.gitattributes` `.patch`/`.js`/`.mjs`/`.css` dosyalarını `LF`, `.ps1`/`.iss` dosyalarını `CRLF` olarak korur.
- **Windows SmartScreen uyarısı:** İmzalanmamış Beta paketlerinde Windows SmartScreen uyarısı çıkabilir; SHA-256 doğrulamasından sonra *"Ek bilgi → Yine de çalıştır"* ile kurabilirsiniz.
