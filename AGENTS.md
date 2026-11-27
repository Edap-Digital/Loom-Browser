# Loom Browser Geliştirme Kuralları
- Bu proje Mozilla Gecko tabanlı özel bir tarayıcıdır (Loom).
- Derleme çıktı dizini: `../obj-loom`
- Arayüz (XHTML/CSS/JS) değişikliklerini test etmek için `$(uv python find 3.12) ./mach build faster` komutunu kullan.
- C++ veya Rust çekirdek dosyaları değiştiğinde `$(uv python find 3.12) ./mach build` çalıştır.
- Tarayıcıyı başlatmak için `$(uv python find 3.12) ./mach run` kullan.
- Arayüz iskeleti `browser/base/content/browser.xhtml`, temalar `browser/themes/shared/`, sekme ve RAM yönetimi `browser/components/tabbrowser/` altındadır.
