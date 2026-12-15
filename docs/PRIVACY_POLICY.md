# Loom Browser (Edap Digital) — Gizlilik Politikası ve KVKK Bilgilendirme Metni

**Son Güncelleme:** 16 Aralık 2026  
**Hak Sahibi & İletişim:** Edap Digital (Bağımsız Geliştirici Kolektifi — İletişim: `destek@edapdigital.com.tr`)  
**Web:** `https://loom.edapdigital.com.tr` · `https://edapdigital.com.tr`

---

## 1. Özet: Edap Digital Sunucularına Veri Toplanmaz
**Loom Browser (Edap Digital)**, Mozilla Gecko motoru üzerine geliştirilmiş Kaynak Görünür (Source-Available) + Mozilla Gecko (MPL 2.0) lisanslı masaüstü bir web tarayıcısıdır. **Edap Digital merkezi bir sunucu üzerinden kişisel veri toplamaz; cihazda tutulan tüm yerel tarayıcı verilerinin kontrolü doğrudan kullanıcıya aittir. Yukarıdaki anahtarlardan isteğe bağlı olarak aktif edilen üçüncü taraf servislerde (GitHub, Google, Mozilla) ilgili sağlayıcıların kendi gizlilik koşulları geçerlidir.**

- Gezinme geçmişiniz, yer imleriniz, çerezleriniz, kayıtlı şifreleriniz, çalışma alanlarınız, not defteriniz ve yerel duvar kağıtlarınız **yalnızca kendi cihazınızdaki tarayıcı profil klasöründe** saklanır.
- Mozilla telemetri, Shield deneyleri, Normandy ve Crash Reporter (`--disable-crashreporter`, `datareporting.policy.dataSubmissionEnabled = false`, `toolkit.telemetry.unified = false`) Loom Browser (Edap Digital) varsayılanlarında kapalıdır.

## 2. Üçüncü Taraf ve İsteğe Bağlı Ağ Bağlantıları
Loom Browser (Edap Digital) çalışırken belirli güvenlik ve kolaylık işlevleri için cihazınızdan doğrudan aşağıdaki üçüncü taraf servislere bağlantı kurulabilir (bu servisler Edap Digital tarafından değil ilgili sağlayıcılar tarafından işletilir ve ilgili sağlayıcıların kendi gizlilik koşulları geçerlidir):

1. **Sürüm Kontrolü (GitHub Inc. — ABD):** Yeni sürüm kontrolü için `api.github.com/repos/Edap-Digital/Loom-Browser/releases/latest` adresine yalnızca sürüm bilgisi sorgusu yapılır. Ayarlar → Gizlilik & Güvenlik → *Loom Sürüm Denetimi* (`loom.updates.autoCheck`) ile kapatılabilir.
2. **Yeni Sekme Site İkonları (Google LLC — ABD):** Yeni Sekme'deki Hızlı Bağlantılar için alan adı ikonu (`www.google.com/s2/favicons`) alınabilir. *Yeni Sekme Harici Site İkonları* (`loom.newtab.externalFavicons`) kapatıldığında yalnızca yerel harf rozeti kullanılır.
3. **Güvenli Tarama / Safe Browsing (Google LLC / Mozilla — ABD):** Zararlı web siteleri ve indirmelere karşı koruma sağlar (`browser.safebrowsing.*`). Ayarlardan kapatılabilir.
4. **Ağ Giriş Algılama / Captive Portal (Mozilla — ABD):** Halka açık Wi-Fi giriş ekranlarını algılar (`network.captive-portal-service.enabled`). Ayarlardan kapatılabilir.
5. **Hızlı Çeviri (Google LLC — ABD, Yalnızca İsteğe Bağlı):** Yalnızca metin seçip "Çevir" butonuna bastığınızda seçili metin çerezsiz (`credentials: "omit"`) olarak çeviri servisine gönderilir.
6. **Mozilla Hesap Eşitleme & Eklenti Mağazası (Mozilla — ABD, Yalnızca İsteğe Bağlı):** Varsayılan olarak oturum kapalıdır. Kendi tercihinizle Mozilla hesabıyla giriş yaparsanız veya eklenti kurarsanız ilgili veriler Mozilla'nın kendi gizlilik politikası kapsamında işlenir.

## 3. İletişim ve Veri Kontrolü
Cihazınızda yerel olarak tutulan tüm tarayıcı verilerini istediğiniz an tarayıcı ayarlarından silebilirsiniz. Soru, gizlilik talepleri ve bildirimler için **Edap Digital (Bağımsız Geliştirici Kolektifi — İletişim: `destek@edapdigital.com.tr`)** adresi üzerinden bize ulaşabilirsiniz.

---

# Loom Browser (Edap Digital) — Privacy Policy & Data Protection Notice (English)

**Last Updated:** December 16, 2026  
**Maintainer & Contact:** Edap Digital (Independent Developer Collective — Contact: `destek@edapdigital.com.tr`)  
**Website:** `https://loom.edapdigital.com.tr` · `https://edapdigital.com.tr`

**Loom Browser (Edap Digital)** is a Source-Available + Mozilla Gecko (MPL 2.0) desktop web browser. **Edap Digital does not collect personal data through any central server; all local browser data stored on the device remains strictly under the user's direct control. For optional third-party services enabled via the switches above (GitHub, Google, Mozilla), each provider's own privacy terms apply.**

Mozilla telemetry, Shield studies, Normandy, and the Crash Reporter are disabled by default. Optional or security-related direct connections from your device to third parties (GitHub Releases for update checks, Google Safe Browsing, Google Favicons for Quick Links, Mozilla Captive Portal, on-demand Quick Translate, and opt-in Mozilla Sync / Add-ons) are transparently listed and controllable inside **Loom Studio → Privacy & Legal**.
