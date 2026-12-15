# Loom Browser (Edap Digital) — Gizlilik Politikası ve KVKK Aydınlatma Metni

**Son Güncelleme:** 15 Aralık 2026  
**Veri Sorumlusu ve İletişim:** Edap Digital Geliştirici Ekibi (E-posta: `destek@edapdigital.com.tr`)  
**Web:** `https://loom.edapdigital.com.tr` · `https://edapdigital.com.tr`

---

## 1. Özet: Edap Digital Sunucularına Veri Toplanmaz
**Loom Browser (Edap Digital)**, Mozilla Gecko motoru üzerine geliştirilmiş masaüstü bir web tarayıcısıdır. **Edap Digital'in gezinme verilerinizi toplayan bir arka uç (backend) sunucusu, analitik sistemi veya merkezi veritabanı yoktur.**

- Gezinme geçmişiniz, yer imleriniz, çerezleriniz, kayıtlı şifreleriniz, çalışma alanlarınız, not defteriniz ve yerel duvar kağıtlarınız **yalnızca kendi cihazınızdaki tarayıcı profil klasöründe** saklanır.
- Mozilla telemetri, Shield deneyleri, Normandy ve Crash Reporter (`--disable-crashreporter`, `datareporting.policy.dataSubmissionEnabled = false`, `toolkit.telemetry.unified = false`) Loom Browser (Edap Digital) varsayılanlarında kapalıdır.

## 2. Üçüncü Taraf ve İsteğe Bağlı Ağ Bağlantıları (Yurt Dışı Aktarım Bilgilendirmesi)
Loom Browser (Edap Digital) çalışırken belirli güvenlik ve kolaylık işlevleri için cihazınızdan doğrudan aşağıdaki üçüncü taraf servislere bağlantı kurulabilir (bu servisler Edap Digital tarafından değil ilgili sağlayıcılar tarafından işletilir):

1. **Sürüm Kontrolü (GitHub Inc. — ABD):** Yeni sürüm kontrolü için `api.github.com/repos/Edap-Digital/loom-browser/releases/latest` adresine yalnızca sürüm bilgisi sorgusu yapılır. Ayarlar → Gizlilik & Güvenlik → *Loom Sürüm Denetimi* (`loom.updates.autoCheck`) ile kapatılabilir.
2. **Yeni Sekme Site İkonları (Google LLC — ABD):** Yeni Sekme'deki Hızlı Bağlantılar için alan adı ikonu (`www.google.com/s2/favicons`) alınabilir. *Yeni Sekme Harici Site İkonları* (`loom.newtab.externalFavicons`) kapatıldığında yalnızca yerel harf rozeti kullanılır.
3. **Güvenli Tarama / Safe Browsing (Google LLC / Mozilla — ABD):** Zararlı web siteleri ve indirmelere karşı koruma sağlar (`browser.safebrowsing.*`). Ayarlardan kapatılabilir.
4. **Ağ Giriş Algılama / Captive Portal (Mozilla — ABD):** Halka açık Wi-Fi giriş ekranlarını algılar (`network.captive-portal-service.enabled`). Ayarlardan kapatılabilir.
5. **Hızlı Çeviri (Google LLC — ABD, Yalnızca İsteğe Bağlı):** Yalnızca metin seçip "Çevir" butonuna bastığınızda seçili metin çerezsiz (`credentials: "omit"`) olarak çeviri servisine gönderilir.
6. **Mozilla Hesap Eşitleme & Eklenti Mağazası (Mozilla — ABD, Yalnızca İsteğe Bağlı):** Varsayılan olarak oturum kapalıdır. Kendi tercihinizle Mozilla hesabıyla giriş yaparsanız veya eklenti kurarsanız ilgili veriler Mozilla'nın kendi gizlilik politikası kapsamında işlenir.

## 3. 6698 Sayılı KVKK Kapsamında Haklarınız (m.11 ve m.13)
KVKK m.11 uyarınca Veri Sorumlusu **Edap Digital Geliştirici Ekibi (E-posta: `destek@edapdigital.com.tr`)** iletişim kanalı üzerinden başvurarak kişisel verilerinizin işlenip işlenmediğini öğrenme, bilgi talep etme, düzeltilmesini veya silinmesini isteme ve kanuna aykırı işleme halinde zararın giderilmesini talep etme haklarına sahipsiniz. Cihazınızda yerel olarak tutulan tüm verileri istediğiniz an tarayıcı ayarlarından silebilirsiniz.

---

# Loom Browser (Edap Digital) — Privacy Policy & Data Protection Notice (English)

**Last Updated:** December 15, 2026  
**Data Controller & Contact:** Edap Digital Developer Team (Email: `destek@edapdigital.com.tr`)  
**Website:** `https://loom.edapdigital.com.tr`

**Loom Browser (Edap Digital)** is a desktop web browser built on Mozilla Gecko. **Edap Digital operates no telemetry, analytics, or user-data collection servers.** Your browsing history, bookmarks, cookies, passwords, workspaces, notes, and local wallpapers remain strictly on your device.

Mozilla telemetry, Shield studies, Normandy, and the Crash Reporter are disabled by default. Optional or security-related direct connections from your device to third parties (GitHub Releases for update checks, Google Safe Browsing, Google Favicons for Quick Links, Mozilla Captive Portal, on-demand Quick Translate, and opt-in Mozilla Sync / Add-ons) are transparently listed and controllable inside **Loom Studio → Privacy & Legal**.
