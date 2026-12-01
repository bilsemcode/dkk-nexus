# Sistem mimarisi (güncel durum — v1.0.0 adayı)

DKK NEXUS, **bağımsız ve yerel çalışan** bir bilimsel yazılım platformudur: belirli bir veri setine bağlı değildir, araştırmacının yüklediği veriyi tarayıcıda analiz eder. Çalışma zamanı bağımlılığı yoktur (framework ve harici kütüphane yok; grafikler yerel SVG/canvas, yazı tipleri yerel).

```
 index.html ─► src/app/main.js (hash yönlendirmeli ES-modül SPA, modüller tembel yüklenir)
                 ├─ src/app/{i18n,store,pwa,modules,styles}  → TR/EN, bellek içi veri deposu, PWA kaydı, kabuk
                 ├─ src/modules/<modül>/ view · controller · strings · css · (worker)
                 │     home · research · dynamics · threshold · behavior · integrity · repro · school · showcase
                 ├─ src/ui/   dom (h()), charts (SVG), icons, format
                 └─ src/core/ SAF hesap modülleri (ağ yok; Node'da test, tarayıcıda Worker'da çalışır)
                       stats · io · integrity · threshold · behavior · dynamics · repro · school · showcase
 Web Worker'lar: research (bütünlük + kapsamlı analiz) · dynamics (Monte Carlo) · behavior (bootstrap) · repro
 sw.js + sw-precache.js: çevrimdışı önbellek (yalnızca uygulama dosyaları; veri seti ASLA önbelleğe girmez)
```

## Veri akışı ve gizlilik
Dosya → tarayıcı belleği (`src/app/store.js`) → Worker'larda hesap → ekran/dışa aktarım. Veri hiçbir servise gönderilmez; e2e testleri (Dinamikler, Davranış, Bütünlük, PWA) sayfanın kaynak sunucusu dışına istek yapılmadığını doğrular. Veri sayfa yenilenince silinir; depoya, önbelleğe ya da `localStorage`'a yazılmaz (yalnızca dil tercihi `dkk-lang` saklanır). Test verisi yalnızca `tests/fixtures.js` ve isteğe bağlı sentetik `test-data/` dosyasıdır ve her zaman "test modu" etiketlidir.

## Katmanlar ve kurallar
1. **`src/core`** — saf işlevler, `fetch`/DOM yok. Rastgelelik tohumlu (Mulberry32). Algoritmalar: `docs/ALGORITMALAR.md`.
2. **`src/modules`** — arayüz + denetleyici. Ağır işler Worker'a gönderilir; Worker kurulamazsa ana iş parçacığında yedek yol vardır (eski tarayıcı, Node testleri).
3. **Kabuk** — kenar çubuğu/üst çubuk her yönlendirmede yeniden kurulur; bileşenler `isConnected` ile kendini abonelikten çıkarır.
4. **PWA** — `sw.js` yalnızca `sw-precache.js` listesindeki aynı-kaynak GET isteklerine karışır; sürüm = dosya içeriklerinin SHA-256 özeti; güncelleme kullanıcı onaylıdır (`docs/CEVRIMDISI.md`).

## Kullanım Kılavuzu modülü
`src/modules/guide/`: `view.js` (yönlendirme `#/guide/<bölüm>/<blok>`, arama dizini, içindekiler, yazdırma — `beforeprint`/`afterprint` ile tüm bölümler açık hâlde), `content-tr.js` / `content-en.js` (aynı yapı; `tests/guide.test.js` eşliği denetler), `blocks.js`, `shots.js` (üretilmiş işaret konumları), `guide.css`. Ekran görüntüleri `assets/guide/<dil>/*.webp`, `tools/guide-shots.py` ile uygulamanın güncel hâlinden sentetik test verisiyle üretilir. Veri sözlüğü doğrudan `src/core/io/schema.js` FIELDS'tan çizilir. Ağ isteği yoktur; dosyalar önbellek listesindedir (çevrimdışı arama). Modül başlığındaki yardım bağlantısı `main.js`'te tek yerden eklenir; modül kodlarına dokunulmaz.

## Depo düzeni
- `src/`, `assets/`, `index.html`, `manifest.webmanifest`, `sw.js`, `sw-precache.js` — uygulama.
- `tests/` (birim, `node --test`), `tools/e2e/` (gerçek Chrome, Playwright), `verify/` (kalibrasyon, Python referansı, performans sonuçları), `tools/` (sunucu, mock, önbellek üretici).
- `docs/` — belgeler. Kökte korunan eski sayfalar (`deney/`, `arastirmaci/`, `mobil.html`, `protokol/`, `sergi/`, `analiz/`, `uzman-degerlendirme/`, `legacy-reference/`, `arastirmaci-hazirlik/`) **yeni uygulamadan bağımsızdır**; yalnızca görsel/tarihsel referanstır. Bu depoda tüm uç noktalar `127.0.0.1:8787` mock'a bağlıdır (DECISIONS D-03); üretime bağlantı ayrı onay ister.

## Kararlar
- **Çerçeve yok:** bağımlılık yüzeyi küçük, çevrimdışı ve denetlenebilir kalsın diye.
- **GLMM:** tarayıcıda uyarlamalı Gauss–Hermite ile uygulandı (`src/core/stats/glmm.js`, ayrı Worker); doğrulaması Python referansı ve CI'da lme4 ile (D-28). Önceki karar: (DECISIONS).
- **Göreli yollar:** tüm adresler göreli; GitHub Pages benzeri alt dizinlerde çalışır (birim testle sınanır). Private depoda yayın gizli varsayılmaz; hassas veri hiç yayımlanmaz.
- **Dağıtım:** yayın (Pages/canlı) ayrı onay gerektirir; bu belge bir yayın iddiası taşımaz.
