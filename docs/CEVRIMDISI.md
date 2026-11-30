# DKK NEXUS — Çevrimdışı kullanım (PWA)

DKK NEXUS bir kez yüklendikten sonra internet olmadan çalışır; kurulabilir bir uygulama gibi de eklenebilir. Bu belge ne yapıldığını, neyin önbelleğe alınmadığını ve sınırları anlatır.

## Nasıl çalışır
- `sw.js` (service worker) ilk açılışta uygulama dosyalarını (`sw-precache.js` listesi: `index.html`, `manifest.webmanifest`, `src/`, `assets/`) tarayıcı önbelleğine alır. Sonraki açılışlarda dosyalar önbellekten gelir; Worker'lar (Dynamics, Araştırma, ReproLab), yazı tipleri ve tüm modüller dahildir.
- Gezinme çubuğunun altında durum görünür: **Çevrimdışı hazır** (tüm dosyalar önbellekte), hazırlanıyor, **Yeni sürüm hazır**, bu bağlamda yok (https/localhost gerekir). Bağlantı kesilirse üst çubukta **Çevrimdışı** rozeti çıkar.
- **Gizlilik:** Önbellekte yalnızca uygulama dosyaları bulunur. Yüklediğiniz veri setleri hiçbir zaman saklanmaz (yalnızca sayfa belleğinde durur; sayfa yenilenince silinir). Service worker POST, çapraz-kaynak ve listede olmayan hiçbir isteğe karışmaz; ağa veri göndermez.
- **Eski sayfalar** (`deney/`, `arastirmaci/`, `mobil.html` …) service worker tarafından sunulmaz ve etkilenmez.

## Güncelleme
Dosyalar değişince sürüm (dosya içeriklerinin ve `sw.js`'in SHA-256 özeti) değişir. Yeni sürüm arka planda indirilir ve **kendiliğinden uygulanmaz**: "Yeni sürümü uygula" düğmesine basana kadar eski sürüm çalışır. Veri seti yüklüyse uygulama, yenilemenin veri setini bellekten sileceğini söyler ve onay ister; önce sonuçları dışa aktarın. Uygulanınca eski sürümün önbelleği silinir.

## Kurulum
Chrome/Edge/Android: adres çubuğundaki "Yükle" simgesi ya da gezinme çubuğundaki **Uygulamayı yükle** düğmesi. iOS Safari: Paylaş → Ana Ekrana Ekle (iOS'ta düğme çıkmaz).

## Sorun giderme
- **Çevrimdışı ayrıntıları → Çevrimdışı önbelleği temizle**: kaydı ve önbelleği siler; sayfa yenilenince yeniden kurulur.
- `?sw=off` ile açmak: bu açılışta kaydı ve önbelleği siler, yeniden kurmaz (geliştirme sırasında eski dosya görüyorsanız kullanın).
- Çevrimdışı kurulum yalnızca **https://** veya **localhost / 127.0.0.1** üzerinde çalışır (tarayıcı kuralı). `file://` ile açılan sayfada yoktur.

## Geliştiriciler için
- `src/`, `assets/`, `index.html`, `manifest.webmanifest` veya `sw.js` değiştiyse **`npm run precache`** çalıştırın (listeyi ve sürümü yeniler). Çalıştırılmazsa `npm test` içindeki "sw-precache.js güncel" testi başarısız olur.
- Önbelleğe alınmayan tek bilinçli bağımlılık: Araştırma Merkezi'ndeki isteğe bağlı **sentetik test veri seti** (`test-data/…xlsx`). Çevrimdışıyken "Test verisini yükle" anlaşılır bir ileti verir ve dosyanın elle seçilmesini önerir. Önbellekte test verisi bulunmaz (test ile sabitlenmiştir).
- Alt dizinde yayın (ör. GitHub Pages `/dkk-nexus/`) desteklenir: tüm adresler göreli, service worker adresleri kapsama göre çözer (birim testle sınanır).
- Sınır: Chrome'un kurulabilirlik denetimi ve çevrimdışı akışlar otomatik testlidir (`npm run e2e:pwa`); Safari/Firefox'ta elle denenmemiştir.
