# Loom Browser (Edap Digital) — Windows 10/11 Kurulum ve Derleme Rehberi

Bu rehber, **Loom Browser** deposunu Windows 10/11 üzerinde sıfırdan klonlayıp derlemeniz ve dağıtıma hazır `.exe` / `.zip` paketi (+ `SHA256SUMS.txt`) üretmeniz için hazırlanmıştır.

---

## 1. Ön Gereksinimler (Tek Seferlik)

1. **Git for Windows:** https://git-scm.com/download/win
   - Kurulumda *"Checkout as-is, commit Unix-style line endings"* seçeneğini tercih edin (depodaki `.gitattributes` satır sonlarını otomatik korur).
2. **MozillaBuild (Zorunlu):** https://ftp.mozilla.org/pub/mozilla/libraries/win32/MozillaBuildSetup-Latest.exe
   - Varsayılan dizine (`C:\mozilla-build`) kurun.
3. **Kısa Klasör Yolu:** Windows uzun yol sınırına takılmamak için depoyu `C:\loom` gibi kısa bir yola klonlayın.

---

## 2. Tek Komutla Kurulum, Derleme ve Paketleme (Önerilen — Hızlı Artifact Build)

PowerShell'i açın ve aşağıdaki komutları çalıştırın:

```powershell
cd C:\
git clone https://github.com/Edap-Digital/Loom-Browser.git loom
cd loom
powershell -ExecutionPolicy Bypass -File .\scripts\setup-windows.ps1
```

Bu betik sırasıyla şunları otomatik yapar:
1. `C:\mozilla-build` ortamını kontrol eder.
2. `gecko.env` dosyasında tanımlı doğru Mozilla Gecko sürümünü `firefox/` klasörüne indirir.
3. `patches/loom.patch`, `overlay/`, `overlay-l10n/` ve Windows uyumlu `mozconfig` ayarlarını uygular.
4. `./mach bootstrap` ve `./mach build` çalıştırır (Artifact modunda ~3–5 dk sürer).
5. Türkçe dil paketini kurar (`./scripts/install-locales.sh`).
6. `./mach package` ile Windows kurulum paketini üretip **`dist\windows\`** klasörüne ve **`SHA256SUMS.txt`** dosyasına kaydeder.

> **Tam C++ Derlemesi (opsiyonel, ~45–90 dk):**
> ```powershell
> powershell -ExecutionPolicy Bypass -File .\scripts\setup-windows.ps1 -FullBuild
> ```

---

## 3. Tarayıcıyı Doğrudan Başlatma

`C:\mozilla-build\start-shell.bat` penceresini açıp:

```bash
cd /c/loom/firefox
./mach run
```

---

## 4. Çıktı Dosyaları

Paketleme tamamlandığında `C:\loom\dist\windows\` içinde şunlar oluşur:
- Loom Windows kurulum / taşınabilir arşivi (`.exe` / `.zip`)
- `SHA256SUMS.txt` (GitHub Releases sayfasına eklenecek doğrulama özeti)

---

## 5. Sık Karşılaşılan Durumlar

- **`--enable-optimize is not available in this configuration`:** Artifact modunda `scripts/apply.sh --artifact` bu satırı otomatik kaldırır; el ile `mozconfig` düzenlemeyin.
- **`patch does not apply`:** Depoyu `git status` ile temiz tutun ve `.gitattributes` aktifken `git checkout -- .` ile LF satır sonlarını koruyun.
- **Windows SmartScreen uyarısı:** İmzalanmamış Beta paketlerinde Windows SmartScreen uyarısı çıkabilir; *"Ek bilgi → Yine de çalıştır"* ile test edebilirsiniz.
