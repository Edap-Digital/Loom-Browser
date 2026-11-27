# Loom Browser — by Edap Digital

Mozilla Gecko motoru üzerine inşa edilen; minimalist, düşük RAM tüketimli, stüdyo estetiğine sahip masaüstü web tarayıcısı.

## Öne Çıkan Özellikler
- **Dikey Sekme Çubuğu & Yüzen Tuval:** Üst yatay sekme çubuğu gizli, pencere kontrolleri sol üstte, `52px ↔ 220px` daralabilen dikey sekme kenar çubuğu ve isteğe bağlı yüzen web tuvali.
- **Loom Studio (`about:preferences`):** Yeniden başlatma gerektirmeden anlık çalışan yüzey tonları (*Obsidian, Slate, Warm Noir, Pine, Graphite*), ortam ışığı, kenar boşluğu, RAM uyutma süresi ve gizlilik kalkanı kontrolleri (Mozilla Hesabı & Eşitleme tam uyumlu).
- **Akıllı RAM Koruyucu:** Sabitlenmemiş ve ses çalmayan arka plan sekmelerini hareketsizlik sonrasında otomatik uyutur (`discardBrowser`), uyuyan sekmelerin ikonlarını %50 opaklıkla işaretler ve tek tıkla manuel uyutma sunar.
- **Loom Çalışma Alanları (Spaces — `Ctrl+Alt+1..4`):** *Genel, İş, Geliştirme, Araştırma* sekmelerini ayırır; sabitlenmiş sekmeleri tüm alanlarda korur.
- **Loom Komut Paleti (`Ctrl+K`):** Açık sekmeler arası anlık geçiş, Loom komutları (`>`), yüzey tonları ve akıllı URL/web araması.
- **Weaver Odak Modu (`Alt+Z`):** Üst ve yan çerçeveyi gizler; ekran kenarına fare götürülünce sayfayı kaydırmadan (zero-reflow) geri gelir.
- **Loom Split Studio (`Ctrl+Shift+S`):** İki sekmeyi Gecko'nun yerel Split View motoruyla yan yana böler.
- **Loom Glance (`Alt + Tık`):** Bağlantıları yeni sekme kalabalığı yaratmadan yüzen önizleme penceresinde açar; `Esc` ile belleği tamamen boşaltarak kapanır.
- **Edap Digital Dev Kit (`Ctrl+Shift+D`):** Responsive görünüm, önbelleksiz yenileme, yalnızca aktif domain için çerez/önbellek temizliği, minimal FPS göstergesi ve site bazlı kalıcı CSS enjektörü (**Loom Boosts**).
- **Loom Shield & Clean Copy (`Ctrl+Shift+C`):** İzleyici parametrelerini (`utm_*`, `fbclid`, `gclid` vb.) kopyalarken otomatik temizler ve sıkı izleyici engelleme sunar.
- **Minimal Yeni Sekme (`about:newtab`):** Pocket, sponsorlu kısayollar ve telemetri bildirimleri kapalı; sade saat, arama çubuğu ve yerel otomatik kayıtlı Not Defteri.

---

## Ekip Kurulumu (İlk Kez Başlarken)

Bu depo **overlay + patch** yapısını kullanır (Zen Browser / LibreWolf yaklaşımı). Böylece 6 GB'lık Firefox geçmişi yerine yalnızca Loom'a ait dosyalar versiyonlanır.

```bash
git clone https://github.com/Edap-Digital/loom-browser.git
cd loom-browser
./scripts/setup.sh
```

İlk tam derleme (yalnızca bir kez):
```bash
cd firefox
$(uv python find 3.12) ./mach bootstrap --no-interactive --application-choice=browser
$(uv python find 3.12) ./mach build
```

---

## Günlük Geliştirme Akışı

1. Depodan güncel değişiklikleri çekip `firefox/` üzerine uygula:
   ```bash
   git pull
   ./scripts/apply.sh
   ```
2. Arayüz (XHTML/CSS/JS) değişikliklerini saniyeler içinde derle ve çalıştır:
   ```bash
   cd firefox
   $(uv python find 3.12) ./mach build faster
   $(uv python find 3.12) ./mach run
   ```
3. `firefox/` içinde yaptığın değişiklikleri bu depoya aktarıp push et:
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
