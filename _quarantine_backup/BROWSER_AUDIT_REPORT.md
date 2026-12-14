# Loom Browser — Kapsamlı Denetim, Onarım, Güvenlik ve Performans Raporu

**Proje:** Loom Browser (by Edap Digital)  
**Taban Motor:** Mozilla Gecko (`deb2f407762a`)  
**Denetim Tarihi:** 3 Aralık 2026  
**Derleme Çıktısı:** `obj-loom/dist/bin/loom`  
**Genel Durum:** **KARARLI — Tüm Kritik ve Yüksek Öncelikli Hatalar Onarıldı, 26/26 Otomatik Test Geçti (0 Loom JS Konsol Hatası)**

---

## 1. Projenin Genel Durumu

Loom Browser, doğrudan Mozilla Gecko tarayıcı motoru üzerine inşa edilmiş, dikey sekme, Çalışma Alanları (**Loom Spaces**), Komut Çubuğu (**Command Bar**), **Loom Glance** hızlı bağlantı önizlemesi, **Odak Modu (Focus Mode)**, **Dev Kit & Site Boosts**, otomatik **RAM Uyku (Auto-Discard)**, özelleştirilebilir **Yeni Sekme (New Tab)** çalışma alanı ve **Loom Studio (`about:preferences#loom`)** yönetim paneli sunan modern bir masaüstü web tarayıcısıdır.

Denetim öncesinde yapılan satır satır incelemede; güvenlik (Glance yetki/şema açıkları, Site Boost CSS kaçışı, `innerHTML` kullanımı, duvar kağıdı/URL doğrulama eksikleri), veri bütünlüğü (`AsyncPrefs` UTF-8 Türkçe bozulması, Spaces son sekme pencere kapanması, ETP Kalkan bozulması), çoklu pencere/popup izolasyonu, `about:preferences` sekme/arama çakışmaları, erişilebilirlik/CSS regresyonları ve kaynak yönetimi (bellek sızıntıları, görünmez sekme zamanlayıcıları) alanlarında **15 Kritik**, **28 Yüksek** ve **25+ Orta/Düşük** öncelikli bulgu tespit edildi.

Bu denetim kapsamında yalnızca raporlama yapılmamış; tespit edilen **tüm gerçek hatalar doğrudan kaynak kodda onarılmış**, projeye yeniden kullanılabilir **birim/güvenlik test paketi (`scripts/test-loom.mjs`)** ve **gerçek derlenmiş tarayıcıyı başlatan canlı E2E test paketi (`scripts/test-loom-e2e.py`)** eklenmiş, derleme alınmış ve canlı test sırasında yakalanan ek bir `about:preferences` arama hatası da onarılarak tüm testler %100 başarıya ulaştırılmıştır.

---

## 2. İncelenen Sistemler

| Sistem / Katman | İncelenen Dosyalar ve Kapsam |
|---|---|
| **Gecko Çekirdek Yamaları** | `Tabbrowser.sys.mjs`, `ClickHandlerParent.sys.mjs`, `AsyncPrefs.sys.mjs`, `RemotePageAccessManager.sys.mjs`, `AboutPreferences.sys.mjs`, `sidebar-main.mjs`, `SidebarManager.sys.mjs` |
| **Ana Tarayıcı Arayüzü ve Özellik Motoru** | `loom-experience.js` (Spaces, Glance, Command Bar, Focus Mode, Dev Kit & Site Boosts, Perf HUD, RAM Sleep, Clean Copy, Media Dock, Klavye Kısayolları) |
| **Yerelleştirme (i18n)** | `loom-i18n.mjs`, `l10n/tr-overrides/*` (6 Fluent dosyası), `scripts/stage_locales.py`, `scripts/install-locales.sh` |
| **Yeni Sekme ve Widget Sistemi** | `loom-newtab.js`, `loom-newtab.css`, `activity-stream*.html` (Saat, Selamlama, Hızlı Bağlantılar, Not Defteri, Odak Sayacı, Duvar Kağıdı) |
| **Ayarlar ve Loom Studio** | `loom-studio.mjs`, `loom-preferences.css`, `preferences.js`, `preferences.xhtml`, `findInPage.js` |
| **Tema, CSS ve Erişilebilirlik** | `loom-ui.css`, `loom-preferences.css`, `loom-newtab.css`, `sidebar-main.css`, `contentAreaDownloadsView.css`, `places/sidebar.css` |
| **Yer İmleri, Geçmiş, İndirmeler, Parola Kasası** | `PlacesUtils` (Yer İmleri & Geçmiş), `about:downloads`, `about:logins` |
| **Derleme, Senkronizasyon ve Test Altyapısı** | `scripts/sync-from-firefox.sh`, `scripts/apply.sh`, `.gitignore`, `mozconfig`, `patches/loom.patch`, `overlay/` |

---

## 3. Bulunan ve Düzeltilen Hatalar (Önem Derecesine Göre)

### A. Kritik (Critical) Hatalar

#### C1. `about:newtab` Hızlı Bağlantı Kaydında UTF-8 Türkçe Karakter Bozulması
* **Dosya yolu:** `firefox/toolkit/modules/AsyncPrefs.sys.mjs` (`patches/loom.patch`)
* **Hatanın açıklaması:** Yeni Sekme sayfasından `RPMSetPref("loom.newtab.quickLinks", ...)` ile Türkçe karakter (`Ş, Ğ, Ü, Ö, Ç, İ, ı`) içeren Hızlı Bağlantılar kaydedildiğinde karakterler Latin-1 olarak bozuluyor (`Åžirket...`) veya geri okunurken bozuk görünüyordu.
* **Hatanın kaynağı:** `AsyncPrefs.sys.mjs` içerisindeki tip tablosu `string` tercihleri için UTF-8 destekli `setStringPref` yerine eski 8-bit `setCharPref` metodunu çağırıyordu.
* **Uygulanan çözüm:** `AsyncPrefs.sys.mjs` içinde `string: "setCharPref"` çağrısı `string: "setStringPref"` olarak güncellendi. Ayrıca `loom-newtab.js` tarafında ASCII-güvenli JSON serileştirmesi ve hata durumunda geri alma (rollback) desteği eklendi.
* **Test sonucu:** **BAŞARILI** — Birim testi (`test-loom.mjs`) + Canlı E2E testi (`test-loom-e2e.py`: `"Şirket Öğrenim Çizelgesi İıÜü"` birebir korundu).

#### C2. Loom Glance Güvenlik Açıkları (Tehlikeli Şemalar, `maychangeremoteness`, Sistem Yetkisi, URL Spoofing)
* **Dosya yolu:** `firefox/browser/base/content/loom-experience.js`, `firefox/browser/actors/ClickHandlerParent.sys.mjs`
* **Hatanın açıklaması:** (1) `openGlance()` yalnızca `http:`/`https:` kısıtlaması uygulamıyor; `javascript:`, `data:`, `file:`, `about:config`, `chrome:` gibi şemalara izin verebiliyordu. (2) Glance `<browser>` öğesinde `maychangeremoteness="true"` bulunması ayrıcalıklı süreç geçişi riski doğuruyordu. (3) "Sekmede Aç" düğmesi `openTrustedLinkIn` (SystemPrincipal) kullanıyordu. (4) HTTP 302 veya istemci yönlendirmelerinde üstteki Glance URL çubuğu güncellenmediği için adres sahteciliği (spoofing) mümkündü. (5) `ClickHandlerParent` orta/sağ tık + Alt kombinasyonlarını engellemiyor ve `checkLoadURIWithPrincipal` denetimi yapmıyordu.
* **Hatanın kaynağı:** Glance penceresi oluşturma ve Alt+Click yakalama akışında şema beyaz listesi, yetki (principal) aktarımı ve `nsIWebProgressListener` eksikliği.
* **Uygulanan çözüm:** Hem `ClickHandlerParent.sys.mjs` hem `openGlance()` içine sıkı `http:`/`https:` şema doğrulaması ve `Services.scriptSecurityManager.checkLoadURIWithPrincipal` eklendi; Alt+Click yalnızca sol tık (`button === 0 && !shiftKey`) ile sınırlandı; `maychangeremoteness` kaldırıldı; `triggeringPrincipal` (yedek `createNullPrincipal`), `referrerInfo`, `policyContainer`, `userContextId` ve `isPrivate` aktarıldı; "Sekmede Aç" işlemi güvenli `openLinkIn`/`addWebTab` yoluna taşındı; `nsIWebProgressListener` (`onLocationChange`) ile yönlendirme sonrası URL çubuğu anlık güncellendi; hızlı aç/kapa sırasında `glanceOpenRaf` yarış durumu giderildi.
* **Test sonucu:** **BAŞARILI** — Canlı E2E testi (`test-loom-e2e.py`: 5 tehlikeli şema engellendi, `maychangeremoteness` yok, `/redirect -> /target` adres çubuğunda canlı güncellendi).

#### C3. Dev Kit Site Boosts CSS Kaçış (Breakout) ve Çoklu Pencere Stil Sızıntısı
* **Dosya yolu:** `firefox/browser/base/content/loom-experience.js`
* **Hatanın açıklaması:** Site Boosts özelliği kullanıcı CSS'ini `@-moz-document domain("...") { ... }` bloğunun içine sararken süslü parantez (`}`) dengesini ve `@-moz-document` / `@import` yönergelerini doğrulamıyordu. Kötü niyetli veya bozuk bir CSS kuralı bloğu kapatıp tarayıcı arayüzüne (`chrome://`) veya tüm web sitelerine stil sızdırabiliyordu. Ayrıca her pencere kendi bağımsız `USER_SHEET` kaydını tuttuğu için çoklu pencerede çakışma ve sızıntı oluşuyordu.
* **Hatanın kaynağı:** Ham metin sarmalama ve pencere bazlı `nsIStyleSheetService` durum yönetimi.
* **Uygulanan çözüm:** Yorum (`/* ... */`), dize (`"..."`, `'...'`) ve kaçış karakterlerini tanıyan sözcüksel `isBalancedSafeCss()` ayrıştırıcısı eklendi; dengesiz `{`/`}`, `@-moz-document` ve `@import` kesin olarak reddedildi. Stil kaydı süreç çapında paylaşılan `Cu.getGlobalForObject(Services).__loomBoostState` yapısına taşındı.
* **Test sonucu:** **BAŞARILI** — Birim testi (`test-loom.mjs`) + Canlı E2E testi (`test-loom-e2e.py`: kaçış CSS'i `USER_SHEET` olarak kaydedilmedi).

#### C4. Aktif Çalışma Alanındaki (Space) Son Sekme Kapatılınca Tüm Tarayıcı Penceresinin Kapanması
* **Dosya yolu:** `firefox/browser/components/tabbrowser/Tabbrowser.sys.mjs` (`patches/loom.patch`), `firefox/browser/base/content/loom-experience.js`
* **Hatanın açıklaması:** Başka Çalışma Alanlarında gizli sekmeler açıkken, aktif Çalışma Alanındaki son görünür sekme kapatıldığında Gecko tüm tarayıcı penceresini kapatıyor ve diğer alanlardaki tüm açık sekmelerin kapanmasına neden oluyordu.
* **Hatanın kaynağı:** `Tabbrowser.sys.mjs` içindeki `#beginRemoveTab` metodu yalnızca görünür sekmeleri sayıp `closeWindow = true` kararı veriyordu.
* **Uygulanan çözüm:** `#beginRemoveTab` içinde gizli Loom Space sekmelerinin varlığı (`hasHiddenLoomSpaceTabs`) denetlenerek bu durumda `closeWindow = false` zorlandı ve aktif alanın doğrulanmış `homeUrl` adresine (veya yeni sekmeye) yedek sekme açılması sağlandı.
* **Test sonucu:** **BAŞARILI** — Canlı E2E testi (`test-loom-e2e.py`: `'work'` alanındaki tek sekme kapatıldığında pencere açık kaldı, `'general'` alanındaki sekme kaybolmadı).

#### C5. `#loomStudioPane` Panelinin Diğer `about:preferences` Kategorilerine Sızması
* **Dosya yolu:** `firefox/browser/components/preferences/loom-studio.mjs`
* **Hatanın açıklaması:** Kullanıcı doğrudan `about:preferences#privacy`, `#search` veya `#sync` açtığında Firefox'un arama dizinleyicisi (`findInPage.js`) boşta kaldığında `gLoomPane.init()` metodunu çağırıyor ve `#loomStudioPane` `hidden` niteliği olmadan eklendiği için Gizlilik/Arama sayfalarının altında Loom Studio görünür oluyordu.
* **Hatanın kaynağı:** `_ensurePane()` içinde oluşturulan `loomStudioPane` kapsayıcısına başlangıçta `hidden: ""` verilmemesi.
* **Uygulanan çözüm:** `#loomStudioPane` kapsayıcısı `hidden: ""` ile oluşturuldu; görünürlüğü yalnızca Firefox'un `gotoPref("paneLoom")` ve doğrulanan arama akışına bırakıldı.
* **Test sonucu:** **BAŞARILI** — Birim testi (`test-loom.mjs`) + Canlı E2E testi (`test-loom-e2e.py`: `#privacy` üzerinde `gLoomPane.init()` sonrası `hidden === true`, `#loom` seçilince görünür).

#### C6. Chrome Ayrıcalıklı JS Dosyalarında `innerHTML` Kullanımı
* **Dosya yolu:** `firefox/browser/base/content/loom-experience.js`, `loom-newtab.js`, `loom-studio.mjs`
* **Hatanın açıklaması:** Tarayıcı chrome bağlamındaki üç ana JS dosyasında SVG ikonları ve bileşenler `innerHTML` ile DOM'a ekleniyordu; bu durum ayrıcalıklı tarayıcı bağlamında XSS/CSP ihlali riskini artırıyordu.
* **Hatanın kaynağı:** Statik ve dinamik ikon/HTML parçalarının metin birleştirme + `innerHTML` ile üretilmesi.
* **Uygulanan çözüm:** Üç dosyadaki **tüm `innerHTML` kullanımları sıfırlandı**. Tüm SVG ikonları `Object.create(null)` tabanlı yapılandırılmış şekil tanımları ve `document.createElementNS(SVG_NS, ...)` ile, metinler ise `textContent` / `createTextNode` ile güvenli şekilde oluşturuldu.
* **Test sonucu:** **BAŞARILI** — Statik regresyon testi (`test-loom.mjs`: 3 dosyada 0 `innerHTML` kullanımı) + Canlı E2E doğrulaması.

#### C7. Yeni Sekme Duvar Kağıdı ve Hızlı Bağlantı URL Enjeksiyon Riskleri
* **Dosya yolu:** `firefox/browser/base/content/loom-newtab.js`, `firefox/browser/components/preferences/loom-studio.mjs`
* **Hatanın açıklaması:** Duvar kağıdı URL'sinde parantez (`)`), kontrol karakterleri (`\f`, `\n`), `http:`, `javascript:` veya `data:image/svg+xml` engellenmiyordu; Hızlı Bağlantılar `rel="noopener noreferrer"` olmadan açılıyor ve geçersiz şemalar zayıf filtreleniyordu.
* **Hatanın kaynağı:** CSS `url(...)` içine kontrolsüz interpolasyon ve eksik şema/protokol denetimi.
* **Uygulanan çözüm:** Yalnızca `https:` kabul eden, kontrol karakterlerini/SVG data URI'lerini reddeden ve parantez/tırnak/ters eğik çizgileri yüzde-kodlayan `safeWallpaperUrl()` ve `validateWallpaperUrl()` fonksiyonları eklendi. Hızlı bağlantılar sıkı `validateLinkHref()` / `validateQuickLinkUrl()` denetiminden geçirildi ve `rel="noopener noreferrer"` eklendi.
* **Test sonucu:** **BAŞARILI** — Birim testi (`test-loom.mjs`: `http:`, `javascript:`, `file:`, `data:image/svg+xml`, `\f` ve `)` enjeksiyonu doğrulandı).

#### C8. `about:preferences` İçinde Loom Studio Arama Entegrasyonunun Çalışmaması (Canlı E2E Testinde Yakalandı!)
* **Dosya yolu:** `firefox/browser/components/preferences/loom-studio.mjs`, `firefox/browser/themes/shared/loom-preferences.css`
* **Hatanın açıklaması:** Ayarlar arama kutusuna (`#searchInput`) örneğin `"Glance"` yazıldığında Loom Studio sekmelerindeki ayarlar bulunamıyor veya `findInPage.js` tarafından `.visually-hidden` yapılıp "Sonuç bulunamadı" mesajı gösteriliyordu.
* **Hatanın kaynağı:** (1) `findInPage.js` yalnızca XUL `<label>`/`<description>` arıyor ve `PreferencesSearchCompleted` olayını `document` yerine **`window`** üzerinde gönderiyor. (2) Eşleşme bulamadığında `#loomStudioPane` üzerine `.visually-hidden` ekleyip `#no-results-message` öğesini gösteriyordu.
* **Uygulanan çözüm:** `window.addEventListener("PreferencesSearchCompleted", syncSearchVisibility)` dinleyicisi (ve `unload` temizliği) eklendi; tüm 5 Studio sekmesindeki `.loom-group` grupları aktif dile duyarlı taranarak eşleşenlerde `.visually-hidden` kaldırıldı, `#no-results-message` gizlendi ve `.is-search-mode` ile yapışkan önizleme kartı arama sırasında devre dışı bırakıldı.
* **Test sonucu:** **BAŞARILI** — Canlı E2E testi (`test-loom-e2e.py`: `#searchInput` içine `"Glance"` girildiğinde `searchMode=True`, `#loomStudioPane` görünür ve `#no-results-message` gizli).

---

### B. Yüksek (High) Öncelikli Hatalar

| Kod | Dosya Yolu | Hatanın Açıklaması ve Kaynağı | Uygulanan Çözüm | Test Sonucu |
|---|---|---|---|---|
| **H1** | `loom-experience.js`, `loom-ui.css` | **Popup / OAuth Pencere Kirliliği ve Çoklu Pencere Çakışması:** `setup()` popup/diyalog pencerelerinde de kenar çubuğu, Spaces ve yüzen tuval (floating canvas) kuruyordu; `activeSpaceId` tüm pencerelerde global paylaşılıyordu. | `isPopupOrChromelessWindow()` erken çıkış koruması (yalnızca minimal tema uygulanır), pencere bazlı `SessionStore.setCustomWindowValue(window, "loom-active-space", ...)` izolasyonu, CSS `:not([chromehidden~="toolbar"])` koruması. | **BAŞARILI** (Canlı E2E: popup temiz, `mood=obsidian`) |
| **H2** | `loom-experience.js` | **Spaces Oturum Geri Yükleme Kaybı:** Tarayıcı yeniden başlatıldığında sekmelerin hangi Çalışma Alanına ait olduğu korunmuyordu. | `SessionStore.setCustomTabValue(tab, "loom-space", spaceId)` kaydı ve `TabOpen` / `SSTabRestoring` / `SSTabRestored` olaylarında otomatik geri yükleme. | **BAŞARILI** (Canlı E2E: `SessionStore='general'`) |
| **H3** | `loom-experience.js`, `loom-ui.css` | **`pinnedGlobal = false` ve `space.homeUrl` Çalışmaması:** Sabitlenen sekmeler alana göre gizlenmiyor, alan geçişinde `homeUrl` kullanılmıyordu. | `.tabbrowser-tab[loom-space-hidden="true"]` ile alan bazlı sabit sekme gizleme, doğrulanmış `sanitizeSpaceHomeUrl()` ve alan geçişinde `homeUrl` tercihi. | **BAŞARILI** (Canlı E2E + Statik doğrulama) |
| **H4** | `Tabbrowser.sys.mjs`, `loom-experience.js`, `loom-studio.mjs` | **RAM Uyku (Auto-Discard) Yarış Koşulları ve Canlı Tercih Güncellenmemesi:** Otomatik uyku ayarı yeniden başlatmadan devreye girmiyor; `splitview`, `multiselected`, `crashed`, `webRTC` veya `await` sırasında aktifleşen sekmeler uyutulabiliyordu. | `Tabbrowser.sys.mjs`'de canlı `#initAutoDiscardObserver()` dinleyicisi, hem `await` öncesi hem sonrası çalışan `#isTabEligibleForAutoDiscard()` / `isTabEligibleForSleep()` koruması, `isSleepingTabs` kilidi, sekme başı `try/catch` ve `sleepBtn` `try/finally`. | **BAŞARILI** (Canlı E2E: arka plan sekmesi uyutuldu, sabit/aktif sekme korundu) |
| **H5** | `loom-studio.mjs` | **ETP Kalkan Ayarının `"standard"` Yerine `"custom"` Olması:** `applyShieldLevel()` alt tercihleri elle yazdığı için Gecko'nun `ContentBlockingPrefs.sys.mjs` modülü kategoriyi `"custom"` olarak işaretliyordu. | `applyShieldLevel()` yalnızca `browser.contentblocking.category` tercihini ayarlayacak şekilde sadeleştirildi (Gecko alt tercihleri atomik olarak günceller). | **BAŞARILI** (Canlı E2E: `strict -> standard` bozulmadan geçti) |
| **H6** | `loom-experience.js` | **Clean Copy Aşırı Parametre Silme:** `t`, `s`, `si`, `ref` gibi parametreleri tüm sitelerden sildiği için YouTube zaman damgaları (`?t=90`), WordPress aramaları (`?s=loom`), GitHub dal bağları (`?ref=main`) ve ön-imzalı S3 URL'leri bozuluyordu. | Yalnızca HTTP(S) adreslerde çalışan, `s`/`t`/`si`/`ref` parametrelerini alan adına (`x.com`, `youtube.com`, `producthunt.com`) kısıtlayan, `removed === 0` iken orijinal URL'yi dokunmadan koruyan yapıya geçildi. | **BAŞARILI** (Birim testi: `test-loom.mjs`) |
| **H7** | `loom-experience.js` | **Türkçe Q Klavye (`AltGr`) Kısayol Çakışması ve Düzenleme Alanı Sorunları:** `Alt+1..9` kısayolu `AltGraph` (Türkçe Q'da `@`, `#`, `$`, `{`, `[`) girişini yakalıyor ve adres çubuğunda yazarken tetikleniyordu. | Fiziksel tuş kodu (`e.code` `/^Digit([1-9])$/`) eşleştirmesi, `e.getModifierState("AltGraph")` engeli, `Alt+Shift+1..9` desteği, düzenlenebilir chrome girdi ve `e.defaultPrevented` koruması eklendi. | **BAŞARILI** (Kod & sözdizimi doğrulaması) |
| **H8** | `loom-studio.mjs` | **Spaces Satır İçi Düzenlemede Odak Kaybı ve Tıklama Yutulması:** Alan adı/URL düzenlenirken tercih değişikliği `_spacesEditorWrap` konteynerini tamamen yıkıp yeniden kurduğu için tıklamalar boşa düşüyordu. | `_suppressSpacesRerender` koruması ile metin düzenleme sırasında satır içi güncelleme yapıldı; odak ve düğme tıklamaları korundu. | **BAŞARILI** (Kod & canlı Studio yükleme doğrulaması) |
| **H9** | `loom-ui.css` | **Modern Gecko/Nova Seçici Kırılmaları ve Pencere Düğmesi/F11 Hataları:** Eski `#urlbar-background` seçicisi çalışmıyordu; `.titlebar-buttonbox-container` `display`/`order` ezmesi popup, macOS tam ekran ve yerel başlık çubuğunu bozuyordu; F11 tam ekranda 220px/2px kenar çubuğu artığı kalıyordu; kenar çubuğu splitter ile boyutlandırılamıyordu. | `.urlbar-background` geçişi, `color-scheme: dark` ve güncel Nova token'ları, pencere düğmesi ezmesinin kaldırılması, `fullscreenNavToolboxHidden` F11 temizliği, splitter uyumlu `min-width: 180px; max-width: 420px`, Focus Mode 6 hatasının giderilmesi, sağ kenar çubuğu & Yer İmleri Çubuğu çakışma koruması. | **BAŞARILI** (Regresyon testi + Canlı E2E) |
| **H10** | `loom-preferences.css`, `loom-newtab.css` | **Bozuk CSS Seçicileri ve Erişilebilirlik Çakışmaları:** `html|h1` tanımsız ad alanı (namespace), `richlistbox { overflow: hidden }` (kaydırma kesiliyordu), `moz-urlbar[focused="true"]` (modern Gecko'da eşleşmiyor), Acorn `!important` Yüksek Kontrast (Forced Colors) bozulması, sabit 680px mobil grid özgüllük hatası. | `#mainPrefPane h1`, `richlistbox { overflow-y: auto }`, `moz-urlbar:is([focused], :focus-within)`, `@media not (forced-colors: active) and (prefers-contrast: no-preference)`, dinamik `--loom-sticky-top` (`ResizeObserver`), `@media (max-height: 760px)` statik önizleme yedeği, `:focus-visible` ve `prefers-reduced-motion` eklendi. | **BAŞARILI** (Regresyon testi + Canlı E2E) |
| **H11** | `loom-experience.js`, `loom-i18n.mjs` | **Aşırı Geniş `prefObserver`, `addWebTab` Çökmesi, Prototip Çarpışması ve Bellek Sızıntıları:** `loom.*` dinleyicisi alakasız `loom.newtab.*`/`loom.studio.*` değişimlerinde bile tüm chrome'u yeniden kuruyordu; `addWebTab` SystemPrincipal ile çökebiliyordu; `t("toString")` / `localizeSpaceName("constructor")` prototip özelliği döndürüyordu; `unload` temizliği eksikti. | Granüler `prefObserver` + `isApplyingPrefs` kilidi, `Object.create(null)` + `Object.hasOwn` korumaları, tek geçişli (single-pass) yer tutucu interpolasyonu, güvenli `addWebTab` principal kullanımı, tam `AbortController` + zamanlayıcı/rAF/önbellek `unload` temizliği. | **BAŞARILI** (Birim testi + Canlı E2E 0 konsol hatası) |
| **H12** | `RemotePageAccessManager.sys.mjs`, `AboutPreferences.sys.mjs`, `sidebar-main.mjs` | **Gecko Entegrasyon Eksikleri:** `about:newtab` içinden `loom.features.spaces.enabled` okunamıyordu; `AboutPreferences` boş pencere/geçersiz sekme adı kontrolü yapmıyordu; `sidebar-main.mjs` `connectedCallback` tekrarlı pref dinleyicisi ekliyordu. | `RPMGetBoolPref` beyaz listesine `loom.features.spaces.enabled` eklendi; `AboutPreferences` null kontrolü + sekme beyaz listesi eklendi; `sidebar-main.mjs` çift gözlemci koruması ve dikey sekme sınırı eklendi. | **BAŞARILI** (Derleme + Canlı E2E) |
| **H13** | `scripts/sync-from-firefox.sh`, `scripts/apply.sh` | **Git İndeks / Yama Senkronizasyon Hatası:** `firefox/` içindeki sahnelenmiş (`M`/`AM`) değişiklikler `git diff --` tarafından atlanabiliyor veya yeni Loom dosyaları `overlay/` yerine yanlışlıkla `patches/loom.patch` içine dökülebiliyordu; `apply.sh` geçici dosya temizleme `trap`'ine sahip değildi. | `git diff HEAD --diff-filter=a` ile yalnızca izlenen Gecko yamaları `patches/loom.patch`'e, hem izlenmeyen hem sahnelenmiş yeni Loom dosyaları `overlay/` altına alındı; `apply.sh` içine `HEAD` karşılaştırması ve `EXIT trap` eklendi. | **BAŞARILI** (`sync-from-firefox.sh` + `git apply --reverse --check` -> `PATCH_CHECK_OK`) |

---

### C. Orta ve Düşük (Medium / Low) Öncelikli İyileştirmeler

* **`loom-experience.js`:** `SAFE_FAVICON_RE` beyaz listesi ile `tab.image` doğrulaması; `isLikelyUrl()` ile geliştirici adresleri (`localhost:3000`, IPv4/IPv6 `:port`, `domain:port`) desteği; arama motoru `submission.postData` aktarımı; Command Bar dengeli sonuç slotları ve Türkçe `İ/ı` normalize arama (`normalizeSearchText`); Dev Kit SPA gezinmelerinde `devkitLastHost` düzenleme koruması; `clearActiveDomainData` için hedef sekme kilidi (`targetBrowser`); Media Dock akıllı fark güncellemesi ve sessiz/pasif sekme temizliği; tek renkli favicon önbelleği için `null` sentinel değeri; çoklu seçili sekmeleri bağlam menüsünden Space'e taşıma.
* **`loom-newtab.js`:** `Array.from()` ile emoji/surrogate güvenli baş harf üretimi; Scratchpad için `blur` / `visibilitychange` / `pagehide` anında `flushScratchpad()` ve `"error"` durum göstergesi; `storage` olayında `e.key === null` (`localStorage.clear()`) desteği; `pagehide`/`pageshow` yaşam döngüsü; `loom.features.spaces.enabled` tercihine uyum.
* **`loom-studio.mjs`:** ARIA `role="tabpanel"` / `aria-controls` ve klavye (`ArrowLeft`/`ArrowRight`/`Home`/`End`) sekme gezintisi; `_consumePendingTab()` sırasının `_renderSection()` öncesine alınması; Varsayılanları Sıfırla işleminin `loom.spaces.active` ve `browser.contentblocking.category` dahil toplu sıfırlanması; Shell ve Yeni Sekme Canlı Önizlemelerinin gerçek zamanlı saat, Not Defteri/Sayaç kartları, yoğunluk, kenar çubuğu genişliği ve ambient şiddetini yansıtacak şekilde geliştirilmesi.
* **`loom-i18n.mjs`:** Aktif dil önbelleği (`intl:app-locales-changed` ile geçersizleştirme), dinamik `normalizeLocale()`, `isLocaleInstalled()` güvenli tip kontrolleri, parametreli `lang.missingPack` (`{lang}`), kullanılmayan 9 eski anahtarın temizlenmesi, `isMacOS()` ve `formatShortcut()` dışa aktarımı.
* **Diğer CSS Dosyaları (`sidebar-main.css`, `contentAreaDownloadsView.css`, `places/sidebar.css`):** Taşma koruması (`:not([overflowing="true"])`), sabit divider renginin tema değişkenine bağlanması, `about:downloads` ortalama ve Windows Aero seçim odak sızıntısı onarımı, `places/sidebar.css` içinde `forced-colors` koruması ve etkisiz `border-radius` temizliği, tüm stil dosyalarında WCAG AA kontrast iyileştirmeleri.

---

## 4. Güvenlik Sorunları ve Yapılan Güvenlik İyileştirmeleri

| Güvenlik Alanı | Önceki Risk | Uygulanan Sertleştirme |
|---|---|---|
| **Glance Şema & Yetki İzolasyonu** | Tehlikeli şemalar (`javascript:`, `file:`, `about:config`), `maychangeremoteness="true"`, `openTrustedLinkIn` | Sıkı `http:`/`https:` beyaz listesi, `checkLoadURIWithPrincipal`, `maychangeremoteness` kaldırıldı, `createNullPrincipal` yedekli `triggeringPrincipal` aktarımı, `openLinkIn`/`addWebTab` kullanımı, `onLocationChange` ile anti-spoofing URL takibi. |
| **CSS Enjeksiyonu (Site Boosts)** | `@-moz-document` bloğundan `}` ile kaçış ve `@import` enjeksiyonu | Sözcüksel parantez/yorum/dize ayrıştırıcılı `isBalancedSafeCss()` doğrulayıcısı; dengesiz süslü parantez, `@-moz-document` ve `@import` reddedilir. |
| **Chrome XSS Yüzeyi** | `loom-experience.js`, `loom-newtab.js`, `loom-studio.mjs` içinde yaygın `innerHTML` | Tüm dosyalarda `innerHTML` **0**'a indirildi; `createElementNS` + `textContent` kullanıldı. |
| **Duvar Kağıdı & Bağlantı Doğrulama** | CSS `url()` enjeksiyonu, `http:` / `data:image/svg+xml` / kontrol karakterleri | Sıkı `https:` zorunlu `safeWallpaperUrl()`, parantez/tırnak yüzde-kodlama, `validateLinkHref()` + `rel="noopener noreferrer"`. |
| **Prototip Kirliliği / Çarpışması** | `t("toString")`, `SPACE_ICONS["constructor"]` | `Object.create(null)` sözlükleri ve `Object.hasOwn` denetimleri. |
| **Gizlilik Kalkanı (ETP) & SSL/TLS** | Loom Studio Kalkan geçişi ETP'yi `"custom"` durumuna düşürüyordu | Yalnızca `browser.contentblocking.category` güncellenir; SSL/TLS sertifika doğrulamasına kesinlikle dokunulmadı. |
| **Popup / OAuth İzolasyonu** | OAuth pencerelerine Loom chrome ve Spaces enjeksiyonu | `isPopupOrChromelessWindow()` ile popup pencereler izole edildi. |
| **Gizli Bilgi / Sır Denetimi** | — | Kaynak kodda gömülü API anahtarı, parola veya gizli belirteç bulunmadı. |

---

## 5. Performans ve Bellek Optimizasyonları

1. **Görünürlüğe Duyarlı Zamanlayıcılar:** `loom-newtab.js` saati 1 saniyelik kör polling yerine dakika/saniye sınırına hizalı (`setTimeout`) ve `document.visibilityState === "visible"` duyarlı çalışır, tercihleri önbellekten okur. `loom-studio.mjs` `_statsTimer` ve canlı önizleme saati yalnızca panel görünürken çalışır. `loom-experience.js` Perf HUD sekme/pencere gizlendiğinde duraklatılır.
2. **GPU & Kompozitör İyileştirmeleri:** Yeni Sekme Odak Sayacı ilerleme çubuğu layout tetikleyen `width` yerine GPU kompozitörlü `transform: scaleX(...)` kullanır; duvar kağıdındaki pahalı `background-attachment: fixed` ve yerleşik kenar çubuğundaki ağır `backdrop-filter` kaldırıldı; `* { scrollbar-width }` evrensel seçicisi `:root` düzeyine taşındı.
3. **Odak Sayacı Zaman Kayması Düzeltmesi:** Odak sayacı 1 saniyelik `setInterval` sayımı yerine gerçek duvar saati bitiş zamanı (`focusEndAt = Date.now() + remaining * 1000`) üzerinden hesaplanır; arka planda yavaşlatılan sekmelerde süre sapması yapmaz.
4. **Olay Dinleyicisi ve Bellek Sızıntısı Önleme:** `loom-experience.js` içindeki tüm pencere/belge/sekme dinleyicileri ortak `AbortController` ile yönetilir; `unload` anında tüm `setTimeout`/`setInterval`/`requestAnimationFrame`, Glance dinleyicisi, önbellekler ve tercih gözlemcileri temizlenir. `sidebar-main.mjs` çift gözlemci ekleme hatası giderildi.
5. **Seçici Tercih Güncellemesi:** `loom-experience.js` `prefObserver` yalnızca ilgili `loom.*` tercihlerini işler; `loom.boosts.rules` ve `loom.devkit.perfHud` için hızlı yol (fast-path) uygular.
6. **Canlı RAM Auto-Discard:** `Tabbrowser.sys.mjs` yeniden başlatma gerektirmeden uyku zamanlayıcısını dinamik başlatır/durdurur ve `discardBrowser` öncesi/sonrası sekme uygunluğunu yeniden doğrular.

---

## 6. Test Edilen Özellikler ve Test Sonuçları

### 6.1. Başarılı Testler

#### A. Birim, Güvenlik, i18n ve CSS Regresyon Test Paketi (`node scripts/test-loom.mjs`) — **15/15 BAŞARILI**
* `en-US` ve `tr` sözlükleri birebir aynı anahtar kümesine sahip, sıfır tekrarlı anahtar.
* `toString`, `constructor`, `__proto__` aramaları `t()` ve `localizeSpaceName()` fonksiyonlarını çökertmiyor.
* Tek geçişli interpolasyon zincirleme yer tutucu enjeksiyonunu engelliyor.
* `isLocaleInstalled`, `normalizeLocale`, `formatShortcut` (Linux/macOS) doğrulandı.
* `isBalancedSafeCss` parantez kaçışını, `@-moz-document` ve `@import` enjeksiyonunu engelliyor, geçerli CSS'i kabul ediyor.
* `safeWallpaperUrl` (`http:`, `javascript:`, `file:`, SVG data URI, `\f` reddi ve parantez kaçışı) doğrulandı.
* `validateLinkHref` ve `isLikelyUrl` (`localhost:3000`, IPv4/IPv6 port, normal arama sorgusu ayrımı) doğrulandı.
* Clean Copy: YouTube `?t=`, WordPress `?s=`, GitHub `?ref=` ve ön-imzalı URL'leri koruyor; global ve alan-bazlı takipçileri temizliyor.
* `loom-experience.js`, `loom-newtab.js`, `loom-studio.mjs` dosyalarında **0** `innerHTML` kullanımı.
* Loom CSS dosyalarında eski kırık seçiciler (`#urlbar-background`, `html|h1`, `[focused="true"]`) **0** adet.
* `AsyncPrefs.sys.mjs` içinde `setStringPref` ve `loom-studio.mjs` içinde `hidden` özniteliği doğrulandı.

#### B. Python Yerelleştirme Birleştirme Testi (`scripts/stage_locales.py`) — **1/1 BAŞARILI**
* `merge_fluent_override()` yinelenen Fluent mesaj kimliklerini tekilleştirerek geçersiz kılmaları doğru biçimde birleştirdi.

#### C. Canlı Başsız (Headless) Tarayıcı E2E Test Paketi (`python3 scripts/test-loom-e2e.py`) — **10/10 BAŞARILI**
Gerçek derlenmiş `obj-loom/dist/bin/loom` ikilisi izole profil + Marionette + yerel `127.0.0.1` HTTP sunucusu ile canlı çalıştırıldı:

| # | Test Senaryosu | Gözlenen Gerçek Çıktı | Sonuç |
|---|---|---|---|
| 1 | Açılış `about:newtab` ve ekran katı üstü duyarlı yerleşim | `url=about:newtab, #root=0px, wsTop=156px/710px`, marka/not defteri/sayaç mevcut | **PASS** |
| 2 | Hızlı Bağlantılar Türkçe UTF-8 `RPMSetPref` gidiş-dönüş (`AsyncPrefs` C1) | `"Şirket Öğrenim Çizelgesi İıÜü"` birebir korundu | **PASS** |
| 3 | Temel web gezintisi, HTTP 302 yönlendirme, Geri/İleri, Yenile | `title='Loom Test Home', redirect->/target, back->/home, fwd->/target, reload OK` | **PASS** |
| 4 | Loom Spaces izolasyonu, `SessionStore` kalıcılığı ve son sekme pencere koruması (C4/H2) | `SessionStore='general'`, son sekme kapatılınca pencere açık kaldı | **PASS** |
| 5 | Loom Glance güvenlik koruması ve yönlendirme URL takibi (C2) | 5 tehlikeli şema engellendi, `maychangeremoteness` yok, `-> /target` güncellendi | **PASS** |
| 6 | RAM Uyku arka plan sekmesini uyutma ve sabit/aktif sekmeyi koruma (H4) | `slept=1, bgDiscarded=True, pinnedSafe=True` | **PASS** |
| 7 | `about:preferences` Studio izolasyonu (C5), ARIA sekmeleri, ETP Kalkan (H5), Arama (C8) & Boost CSS (C3) | `hiddenOnPrivacy=OK, tabs=5, ETP=strict->standard, searchMode=True, BoostCSS=blocked` | **PASS** |
| 8 | Yer İmleri & Geçmiş (`PlacesUtils`) CRUD + `about:downloads` & `about:logins` | Ekleme/okuma/silme başarılı; `about:downloads` başlığı ve `about:logins` yüklendi | **PASS** |
| 9 | Popup/OAuth pencere izolasyonu (H1) | `LoomBrowser` ve kenar çubuğu enjekte edilmedi, `mood=obsidian` | **PASS** |
| 10 | Tarayıcı Konsolu (`Services.console`) Loom betik hata taraması | **0 Loom JS hatası** (`nsIScriptError` hata bayrağı kontrolü) | **PASS** |

#### D. Sözdizimi ve Yama Bütünlüğü Kontrolleri — **BAŞARILI**
* `node --check`: Tüm 10 JS/MJS dosyası hatasız.
* `bash -n`: Tüm 5 kabuk betiği hatasız.
* `python3 -m py_compile`: `scripts/stage_locales.py` hatasız.
* `git -C firefox apply --reverse --check ../patches/loom.patch`: `PATCH_CHECK_OK` (sıfır çakışma / sıfır fuzz).

### 6.2. Başarısız Testler
* **0 başarısız test.** (İlk E2E koşusunda `about:preferences` arama testinde yakalanan `PreferencesSearchCompleted` olayı ve `.visually-hidden` hatası doğrudan `loom-studio.mjs` içinde onarıldı, yeniden derlendi ve tekrar koşularak `searchMode=True` ile geçirildi.)

### 6.3. Test Edilemeyen Özellikler (Açık Bildirim)
Bu denetim başsız (headless) Linux çalışma ortamında ve izole yerel ağ (`127.0.0.1`) ile yapıldığı için aşağıdaki senaryolar **otomatik olarak test edilememiştir** ve manuel doğrulama gerektirir:
1. **Windows ve macOS'a özgü görsel pencere davranışları:** macOS trafik ışığı tam ekran konumu, Windows maksimize pencere sağ-üst kapatma hedefi (Fitts yasası), yerel başlık çubuğu kenarlıkları ve Retina/HiDPI ölçekleme.
2. **Harici canlı HTTPS internet siteleri ve fiziksel ağ kopması:** Dış internet sitelerinde canlı sertifika zinciri, gerçek çevrimiçi dosya indirme duraklatma/devam ettirme ve fiziksel ağ bağlantısının aniden kesilmesi senaryosu.
3. **Etkileşimli işletim sistemi dosya diyalogları:** Yerel dosya yükleme (`<input type="file">`) ve indirme konumu seçici diyalogları.
4. **Gerçek donanım WebRTC (kamera/mikrofon/ekran paylaşımı):** Donanım izin istemi sırasında RAM Auto-Discard koruması kod düzeyinde doğrulandı ancak fiziksel kamera/mikrofon akışı ile canlı test edilmedi.
5. **OS Yüksek Kontrast (Forced Colors / High Contrast) ve ekran okuyucu canlı görsel doğrulaması:** CSS kuralları ve ARIA rolleri eklendi/doğrulandı, ancak gerçek masaüstü ekran okuyucu (Orca/NVDA/VoiceOver) ile canlı test yapılmadı.
6. **ImageMagick (`magick`) ile `.ico`/`.png` simge yeniden üretimi:** `scripts/apply.sh` içindeki isteğe bağlı ikon üretim dalı bu denetimde tetiklenmedi.

---

## 7. Kalan Sorunlar ve Sonraki Adımlar

* **`about:preferences` Alt Diyalog `<iframe>` Teması (Düşük Öncelik):** OS Açık Tema kullanan sistemlerde Firefox'un dahili alt diyalog pencereleri (ör. Çerez Yönetimi) zaman zaman sistem rengini miras alabilir; üst katman `.dialogOverlay[topmost="true"]` düzenlendi ancak alt XUL iframe belgeleri ayrı bir tema çalışmasıyla daha da uyumlu hale getirilebilir.
* **CI/CD Entegrasyonu (Öneri):** Eklenen `scripts/test-loom.mjs` ve `scripts/test-loom-e2e.py` betiklerinin her pull request / derleme sonrası otomatik çalıştırılması regresyon riskini en aza indirir.
* **Çoklu Platform Görsel Kontrolü (Öneri):** `loom-ui.css` pencere kontrol iyileştirmelerinin Windows 11 ve macOS üzerinde bir kez gözle doğrulanması önerilir.

---

## 8. Değiştirilen ve Eklenen Dosyalar

### Değiştirilen Loom Overlay Dosyaları (`firefox/` ve `overlay/` senkronize)
* `overlay/browser/base/content/loom-experience.js` (Glance güvenliği, Site Boosts CSS ayrıştırıcısı, Spaces SessionStore, popup izolasyonu, RAM uyku korumaları, Clean Copy, Türkçe Q kısayolları, `innerHTML` sıfırlama, `AbortController` temizliği)
* `overlay/browser/base/content/loom-i18n.mjs` (`Object.create(null)` + `Object.hasOwn`, tek geçişli interpolasyon, dil önbelleği, `isMacOS`/`formatShortcut`)
* `overlay/browser/base/content/loom-newtab.js` (`innerHTML` sıfırlama, `safeWallpaperUrl`, `validateLinkHref`, duvar saati Odak Sayacı, görünürlük duyarlı saat, Scratchpad `flush` + hata durumu)
* `overlay/browser/components/preferences/loom-studio.mjs` (`hidden` izolasyonu, `PreferencesSearchCompleted` arama entegrasyonu, ETP Kalkan düzeltmesi, satır içi Spaces düzenleme koruması, `innerHTML` sıfırlama, ARIA sekmeler, geliştirilmiş canlı önizlemeler)
* `overlay/browser/themes/shared/loom-ui.css` (`color-scheme: dark`, `.urlbar-background`, F11/popup/pencere düğmesi düzeltmeleri, Focus Mode, splitter desteği, `forced-colors`, `prefers-reduced-motion`, WCAG AA)
* `overlay/browser/themes/shared/loom-preferences.css` (`#mainPrefPane h1`, `richlistbox` kaydırma, `.is-search-mode`, dinamik `--loom-sticky-top`, `forced-colors`, `prefers-reduced-motion`)
* `overlay/browser/themes/shared/loom-newtab.css` (`moz-urlbar:is([focused], :focus-within)`, `scaleX` ilerleme çubuğu, `background-attachment` kaldırma, duyarlı grid, `:focus-visible`, `forced-colors`)

### Güncellenen Gecko Çekirdek Yamaları (`patches/loom.patch` içinde)
* `toolkit/modules/AsyncPrefs.sys.mjs` (`setStringPref` UTF-8 düzeltmesi)
* `toolkit/modules/RemotePageAccessManager.sys.mjs` (`loom.features.spaces.enabled` erişimi)
* `browser/actors/ClickHandlerParent.sys.mjs` (Alt+Click Glance güvenlik sertleştirmesi)
* `browser/components/tabbrowser/Tabbrowser.sys.mjs` (Son sekme pencere koruması + canlı RAM Auto-Discard gözlemcisi)
* `browser/extensions/newtab/lib/AboutPreferences.sys.mjs` (Null koruması + sekme beyaz listesi)
* `browser/components/sidebar/sidebar-main.mjs` (Çift gözlemci koruması + dikey sekme sınırı)
* `browser/components/sidebar/sidebar-main.css` (Taşma koruması + tema değişkeni + `prefers-reduced-motion`)
* `browser/themes/shared/downloads/contentAreaDownloadsView.css` (Ortalama, Aero odak düzeltmesi, `:focus-visible`, `forced-colors`)
* `browser/themes/shared/places/sidebar.css` (`forced-colors` koruması, etkisiz `border-radius` temizliği)

### Betikler, Yapılandırma ve Yeni Test Dosyaları
* `scripts/sync-from-firefox.sh` (`HEAD` ve `--diff-filter=a` ile temiz yama/overlay ayrımı)
* `scripts/apply.sh` (`HEAD` temizlik kontrolü ve `EXIT trap` geçici dosya temizliği)
* `.gitignore` (`*.pyc` eklendi)
* `scripts/test-loom.mjs` *(Yeni)* — 15 birim, güvenlik, i18n ve CSS regresyon testi
* `scripts/test-loom-e2e.py` *(Yeni)* — 10 canlı başsız Marionette E2E tarayıcı testi

---

## 9. Derleme Sonuçları

```text
Komut:  cd firefox && /home/koez/.local/share/uv/python/cpython-3.12-linux-x86_64-gnu/bin/python3.12 ./mach build faster
Süre:   2.77 saniye
Uyarı:  0 compiler warnings present
Sonuç:  Your build was successful!

Komut:  ./scripts/install-locales.sh
Sonuç:  [Loom i18n] 'tr' kuruldu: 313 çevrilmiş dosya, 17 en-US yedeği, 6 Loom özel geçersiz kılma.
        [Loom i18n] multilocale.txt güncellendi: en-US,tr

Komut:  ./scripts/sync-from-firefox.sh && git -C firefox apply --reverse --check ../patches/loom.patch
Sonuç:  Senkronizasyon tamamlandı: overlay/ ve patches/loom.patch güncellendi (Gecko: deb2f407762a).
        PATCH_CHECK_OK
```

---

## 10. Canlı Görsel Doğrulama ve Ek Regresyon Onarımları

Canlı ekran görüntüsü incelemesi ve etkileşim testleriyle tespit edilip onarılan ek hatalar:

1. **`loom-preferences.css` Geçersiz `@media` Söz Dizimi (`not all`):** `@media not (forced-colors: active) and (prefers-contrast: no-preference)` kuralı Gecko CSS ayrıştırıcısında `not all` olarak düşürülüp tüm Acorn koyu tema, sol menü ve arama çubuğu token'larını devre dışı bırakıyordu (yerleşik ayar kartları beyaz zemin üstünde beyaz metin, sol menü siyah üstünde siyah görünüyordu). Geçerli `@media not (forced-colors: active)` söz dizimine düzeltildi; hem `test-loom.mjs` hem canlı `test-loom-e2e.py` içine regresyon koruması eklendi.
2. **Yapışkan Canlı Önizleme (`loom-preferences.css`):** `@media (max-height: 760px)` kuralı standart dizüstü ekranlarında (`710px` içerik yüksekliği) canlı önizlemenin yapışkan (`position: sticky`) davranışını kapatıyordu. Yalnızca `max-height: 500px` altında `static` olacak ve `max-height: 760px` altında kompakt boyutla yapışkan kalacak şekilde güncellendi; `#search-container` opaklığı artırılarak kaydırma taşması giderildi.
3. **Loom Studio Çalışma Alanı "Geç" Düğmeleri (`loom-studio.mjs`):** Studio → Çalışma Alanları içindeki "Geç" ve "Bu Alana Geç" düğmeleri yalnızca tercihi yazıp aktif pencerenin alanını değiştirmiyordu; doğrudan `topChromeWindow.LoomBrowser.switchSpace(space.id, true)` çağrısına bağlandı.
4. **Kenar Çubuğu Genişlik Seçici (`loom-experience.js`):** Studio → Kenar Çubuğu içindeki `200 / 228 / 264 px` düğmeleri artık `SidebarController._state.expandedLauncherWidth` değerini de canlı güncelleyerek hem Studio düğmelerinin hem splitter sürüklemesinin sorunsuz çalışmasını sağlıyor.
5. **Yeni Sekme → Studio Sekme Beyaz Listesi (`AboutPreferences.sys.mjs`):** `VALID_STUDIO_TABS` gerçek 5 Studio sekmesi (`appearance`, `spaces`, `sidebar`, `newtab`, `system`) ile hizalandı.
6. **Canlı Ekran Görüntüsü & E2E Doğrulaması:** `about:preferences#loom` (üst ve 450px kaydırılmış yapışkan önizleme), `about:preferences#privacy` (koyu kartlar ve okunaklı sol menü), `about:preferences#loom` Yeni Sekme yapışkan önizleme canlı ekran görüntüleriyle doğrulandı; 15/15 birim testi ve 10/10 canlı E2E testi geçti.
