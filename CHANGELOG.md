# CHANGELOG
## [1.0.0-rc.2-dev] — 2026-12-01 (deney ekranı görsel revizyonu)
- Değişti (yalnızca görünüm): deney ekranı DKK NEXUS kimliğine uygun açık tema (Soft Petrol & Sage). Deney protokolü, uyaranlar ve betik değişmedi; seçeneklerde eşit görsel ağırlık (hover vurgusu yok) ve canlı test denetimi.

## [1.0.0-rc.2-dev] — 2026-12-01 (Kullanım Kılavuzu)
- Eklendi: uygulama içi **Kullanım Kılavuzu** (`#/guide`): menüde sürüm bilgisinin altında kitap ikonlu bağlantı; modül başlıklarında **?** yardım bağlantısı; 15 bölüm (hızlı başlangıç 14 adım + test verisiyle keşif, Ana sayfa, Deney [yayında test modu], Araştırma Merkezi, veri sözlüğü + boş şablonlar, Bütünlük, Eşik [23 kavram, iki düzeyli], Davranış, Dinamikler, ReproLab [bağımsız doğrulama adımları], Okul, Vitrin [sunum öncesi kontroller], 29 kavramlık sözlük, çevrimdışı/kurulum, 27 SSS); arama (Türkçe harf duyarsız, vurgulamalı, çevrimdışı), içindekiler, önceki/sonraki, başa dön, yazdırma, TR/EN, mobil/tablet; 25 numaralı ekran görüntüsü (WebP, toplam ~0,9 MB, sentetik test verisiyle).
- Testler: `tests/guide.test.js` (8), `tools/e2e/guide.e2e.py`; a11y denetimine kılavuz sayfaları; canlı teste kılavuz.

## [1.0.0-rc.2-dev] — 2026-12-01 (yayın: deney ekranı)
- Canlı yayında `deney/` 404 veriyordu: deney ekranı yayın paketine test modunda (kayıt gönderilmez) eklendi; çevrimdışı önbelleğe alındı; canlı teste deney kontrolleri eklendi. CI'daki üretim-izolasyon taraması çakışması giderildi.

## [1.0.0-rc.2-dev] — 2026-12-01 (UI/UX turu)
- Arayüz: Araştırma Merkezi gösterge paneli; Eşik ilk ekranda sonuç+grafik, ayrıntılar sekmelerde; Davranış sekmeleri; Dinamikler jüri karşılaştırma düğmesi + strateji karşılaştırma şeridi; Bütünlük/ReproLab tıklanabilir denetim hattı; SchoolLab renkli kartlar ve büyük hedefler; Vitrin'de jüri yerleşim seçimi; mobil başlık/uzun açıklama iyileştirmeleri. Ortak bileşenler: `src/ui/tabs.js`, `src/ui/track.js`.
- PWA: SW engellenen ortamlarda (claude.ai önizlemesi, 403) anlaşılır bilgi; altyapı değişmedi.
- Yayın: GitHub Pages iş akışı (`.github/workflows/pages.yml`, `tools/build-site.mjs`) ve yayın adresi PWA testi (`tools/e2e/pages_live.e2e.py`); kullanıcı onayıyla, yalnızca uygulama dosyaları.
## [1.0.0-rc.2-dev] — 2026-12-01
- Eklendi: **GLMM** (rastgele kesişimli lojistik, uyarlamalı Gauss–Hermite) — Eşik ekranında duyarlılık kartı; `tests/glmm.test.js` (7), `verify/glmm_reference.py`; ReproLab paketine `expected_glmm.json` + `glmm_lme4.R`.
- Eklendi: **GitHub Actions CI** (birim, R doğrulaması: `verify_threshold.R` 62/62 + lme4 9/9, 12 tarayıcı paketi); `verify/r/export.mjs`; `docs/R_DOGRULAMA.md`.
- Eklendi: jüri belgeleri (`docs/juri/`): 10 dk sunum senaryosu, 90 sn demo rehberi, öğrenci algoritma rehberi, 48 jüri sorusu-cevabı.
- Düzeltildi (arayüz): ReproLab donmuş ilerleme iletisi; Bütünlük sayı başlıkları; SchoolLab kural kutusu; mobil dil düğmesi; mobil Dinamikler sırası.
- Düzeltildi (testler): e2e yüklemeleri Araştırma Merkezi girdisine sabitlendi; animasyon/zamanlama yarışları.
- Değişti: R betiği ve README metinleri artık "CI'da sentetik veriyle çalıştırıldı; sizin veriniz için değil" der (önceki "çalıştırılamadı" artık doğru değildi).
## [1.0.0-rc.1] — 2026-12-01 (aday sürüm; kararlı v1.0.0 DEĞİL)
- Eklendi (Adım 14, belgeler): `docs/KULLANIM_KILAVUZU.md`, `docs/ALGORITMALAR.md` (koddan çıkarıldı), güncel `docs/SISTEM_MIMARISI.md`, `docs/GELISTIRME_YOL_HARITASI.md`, yeniden yazılan `README.md`.
- Eklendi (Adım 15): `docs/SURUM_KONTROL_LISTESI.md` (v1.0.0 kapısı; açık maddeler: R doğrulaması/GLMM, proje ekibi işleri, uzman incelemesi, lisans, çok-tarayıcı/ekran okuyucu/gerçek cihaz).
- Değişti: sürüm `0.1.0-dev` → `1.0.0-rc.1` (`package.json`, `src/app/main.js`).
## [0.1.0-dev] — 2026-12-01 (on ikinci bölüm)
- Eklendi: **erişilebilirlik denetimi** `tools/e2e/a11y_audit.js` + `a11y.e2e.py` (135), `docs/ERISILEBILIRLIK.md`; **n=200 performans** `tools/e2e/perf.e2e.py` (54), `verify/perf-results.json`, `docs/PERFORMANS.md`; `npm run e2e:a11y`, `npm run e2e:perf`.
- Düzeltildi (erişilebilirlik): "İçeriğe geç" bağlantısı sayfayı siliyordu (`#main` ↔ hash yönlendirici) → odak `main`'e taşınır, rota korunur; grafik klavye alanlarına odak halkası; kontrast belirteçleri (`--text-3`, `--crit`, rozet/şerit metinleri); 24 px hedef boyutu; Dinamikler'e h1; Okul rehberi başlık sırası; ReproLab dosya girdisi `aria-hidden`.
- Değişti (performans): **Davranış analizi Worker'a taşındı** (`src/modules/behavior/worker.js`, `controller.js`); ana iş parçacığı kilidi 933→33 ms (1×), 3.666→200 ms (4×). Algoritma ve sonuçlar değişmedi.
## [0.1.0-dev] — 2026-12-01 (on birinci bölüm)
- Eklendi: **simülasyonla kalibrasyon** `verify/calibration.js` (+ `calibration-results.json`), `docs/DOGRULAMA.md` (doğrulama katmanları, ölçülmüş sınırlar, doğrulanmayanlar).
- Eklendi: Eşik ekranında **az katılımcı uyarısı** (`src/core/threshold/caution.js`, `calibration-data.js` — otomatik üretilir); `analyzeThreshold` sonucuna `clusters` alanı (additif; sonuçlar değişmedi).
- Eklendi: `tests/calibration.test.js` (9), Eşik e2e +7; `npm run calibrate`.
## [0.1.0-dev] — 2026-11-30 (onuncu bölüm)
- Eklendi: **PWA/çevrimdışı**: `manifest.webmanifest`, simgeler, `sw.js` + `sw-precache.js` (üretici: `tools/build-precache.js`, `npm run precache`), `src/app/pwa.js` (durum bloğu, çevrimdışı rozeti, güncelleme/kurulum/temizleme), `docs/CEVRIMDISI.md`.
- Eklendi: `tests/pwa.test.js` (18), `tools/e2e/pwa.e2e.py` (58), `npm run e2e:pwa`.
- Düzeltildi: mobil çekmecede marka alt başlığı marka adının yanına akıyordu (`display: revert`).
- Değişti: `index.html` (manifest, apple-touch-icon, mobile-web-app etiketleri); `src/app/main.js` (durum bloğu + rozet + `initPwa`); `src/app/styles.css` (çevrimdışı blok stilleri).
## [0.1.0-dev] — 2026-11-30 (dokuzuncu bölüm)
- Eklendi: **Vitrin/Showcase** (`#/showcase`): 90 saniyelik, 6 sahneli, saha verisi gerektirmeyen jüri gösterimi (canlı eşik modeli, kurgusal örnek analiz, SHA-256 doğrulaması, SchoolLab, kendi verinizle); sahte saatle test edilir; ağ isteği yapmaz.
- Eklendi: `src/core/showcase/show.js`, `src/modules/showcase/*`, `tests/showcase.test.js` (12), `tools/e2e/showcase.e2e.py` (113), `npm run e2e:showcase`.
- Değişti: Vitrin modülü 'active' (koyu sahne); Ana sayfa e2e (9 etkin / 0 geliştirmede).
- Altyapı: `bilsemcode/dkk-nexus` (private) bağlandı; yerel geçmiş force olmadan push edildi.
## [0.1.0-dev] — 2026-11-30 (sekizinci bölüm)
- Eklendi: **SchoolLab** (`#/school`): kurgusal senaryolar, isimsiz sınıf nabzı (gizli sayım, tahmin–sayım), güvenli adım kartları, "sessizlikten eyleme" mini modeli (Dynamics çekirdeği), güvenli adım planı (yazdır, .md, özet JSON); tam ekran, yazı boyutu, klavye; veri setinden ve araştırma deposundan tamamen bağımsız.
- Eklendi: `src/core/school/content.js` + `model.js`, `src/modules/school/*`, `tests/school.test.js` (14), `tools/e2e/school.e2e.py` (104 denetim).
- Değişti: SchoolLab modülü 'active'; Ana sayfa e2e (8 etkin / 1 geliştirmede).
## [0.1.0-dev] — 2026-11-30 (yedinci bölüm)
- Eklendi: **Davranış** (`#/behavior`): karar kategorileri, görünürlük farkı (uç + bant; havuzlanmış ve katılımcı düzeyi; görünmez destek payı), karar süreleri, 30 senaryo dağılımı + senaryolar arası fark sınaması, ısı haritaları (senaryo × koşul, karar × koşul, geçişler), örüntüler (en sık karar, entropi); Araştırma Merkezi ile ortak filtreler; JSON (`dkk-nexus-behavior/1`) ve senaryo CSV dışa aktarma.
- Eklendi: `src/core/behavior/analyze.js`, `src/modules/behavior/*`, `tests/behavior.test.js` (23), `tools/e2e/behavior.e2e.py` (197 denetim) + `indep_behavior.py` (bağımsız Python), `heatmapChart` ve `boxChart`, `fsf`/`betaInc` (`linalg.js`).
- Değişti: Davranış modülü 'active'; çubuk grafik etiketleri sarılır; orman/kutu grafiği tablo görünümü `tableFormat`; Ana sayfa e2e (7 etkin / 2 geliştirmede).
## [0.1.0-dev] — 2026-11-30 (altıncı bölüm)
- Eklendi: **ReproLab** (`#/repro`): 6 yeniden üretim kontrolü, uygulama içi ikinci hesaplama (62 nicelik), duyarlılık (20 tohum, B ızgarası, 15 senaryo + orman grafiği, tek katılımcı çıkarma, 100 bölünmüş-yarı), doğrulama paketi (zip: Python betiği çalıştırıldı 62/62; R betiği çalıştırılamadı → doğrulanmadı), rapor/tarif içe aktarma, sonuç dışa aktarma.
- Eklendi: `src/core/repro/*`, `src/core/io/zip.js`, `src/modules/repro/*`, `forestChart`, `tests/repro.test.js` (20), `tools/e2e/repro.e2e.py` + `indep_repro.py` (bağımsız Python; Mulberry32 uint32 karşılığı).
- Değişti: küme bootstrap katılımcıları kodla sıralar (satır sırasından bağımsız); `ANALYSIS_VERSION` → `nexus-analysis/1.1`; `compareModels` yalnızca istenen tasarımlar (`only`); `verdictKind` dışa aktarıldı; ReproLab modülü 'active'; Ana sayfa e2e: 6 etkin / 3 geliştirmede.
- Düzeltildi: Durdur sonrası ekranın kendiliğinden yeniden başlaması; `<summary>` dokunma hedefi.
## [0.1.0-dev] — 2026-11-30 (beşinci bölüm)
- Eklendi: **Bütünlük arayüzü** (`#/integrity`): kaynak/kanal ayrımı + saha analizi kapısı, şema eşleme ve kayıt doğrulaması (ayrı tutma nedenleri), SHA-256 künyesi (yeniden hesapla, indir, başka künye/sonuç dosyasıyla karşılaştır), kalite bayrakları, katılımcı inceleme listesi (CSV), izin kapsamı tablosu, sınırlılıklar; boş durum.
- Eklendi: `src/core/integrity/present.js` (bayrak/neden anahtarları, inceleme listesi, kanal/kurum tabloları, `fieldGate`, `checkReference`), `integrity.e2e.py` (bağımsız hashlib/Python doğrulaması), 8 yeni birim testi.
- Değişti: Bütünlük modülü 'active'; Ana sayfa e2e beklentileri.
## [0.1.0-dev] — 2026-11-30 (dördüncü bölüm)
- Eklendi: **Eşik Analizi arayüzü** (`#/threshold`): karar metni + sınamalar, gözlenen oran/model eğrileri/bootstrap bandı, model karşılaştırması, ardışık geçişler (Holm), bootstrap kararlılığı, hücre tablosu, yöntem açıklaması, sınırlılıklar, JSON dışa aktarma; boş durum.
- Eklendi: `src/core/threshold/present.js` (uyum eğrileri, odds oranı, model satırları), `buildThresholdExport` (`dkk-nexus-threshold/1`), `threshold.e2e.py` (bağımsız numpy/scipy doğrulaması), 3 yeni birim testi.
- Değişti: grafik kütüphanesi seri başına çizgi deseni (`dash`) ve efsanede desen gösterimi; grafik araç düğmesi 32 px; `filterList` çekirdeğe (`summary.js`) taşındı; `analyze.js` `designs` dışa aktarıldı; Eşik modülü 'active'.
## [0.1.0-dev] — 2026-11-30 (üçüncü bölüm)
- Eklendi: **Araştırma Merkezi** (sıfırdan): boş başlangıç, sürükle-bırak/seçici yükleme, otomatik+elle sütun eşleme, karar değeri eşleme, doğrulama, silinmeyen ayrı kayıtlar, şablonlar, değiştir/kaldır/yeni analiz, kaynak beyanı, ayarlar; yüklemede otomatik bütünlük + kritik geçiş analizi (Worker), filtreler, grafikler, künye, JSON/CSV dışa aktarma; Test modu.
- Eklendi: **marka ana sayfası** (motorun gerçek çıktısını oynatan canlı ağ kahramanı, nasıl çalışır, modül durumları, ilkeler; azaltılmış hareket ve duraklatma desteği).
- Eklendi: `src/core/io/summary.js` (özet/filtre/koşul tablosu) ve `pipeline.js` (analiz hattı, dışa aktarım), 13 yeni birim testi, `research.e2e.py`, `home.e2e.py`.
- Değişti: grafik kütüphanesi eksen için kısa, tablo/ipucu için ayrıntılı biçim; grafik dizgeleri kütüphaneye taşındı; NetView `margins` seçeneği.
## [0.1.0-dev] — 2026-11-30 (ikinci bölüm)
- Eklendi: NEXUS Dynamics çekirdeği (5 ağ türü × 5 boyut, tohum stratejileri, ortak rastgele sayılar, Monte Carlo + bantlar, eşleştirilmiş karşılaştırma, kalibrasyon mimarisi).
- Eklendi: bağımsız veri yükleme katmanı (xlsx/CSV/JSON okuyucu, otomatik/elle sütun eşleştirme, hatalı/yinelenen kayıt tespiti, şablonlar).
- Eklendi: uygulama kabuğu (TR/EN, yönlendirici, boş durumlu veri deposu), SVG grafik kütüphanesi, özgün logo, gömülü yazı tipleri.
- Eklendi: Dynamics arayüzü (canvas ağ animasyonu, A/B karşılaştırma, Worker Monte Carlo, sunum modu, JSON/CSV/PNG dışa aktarma).
- Değişti: deney sayfası `/deney/` altına taşındı (içerik aynı).
## [0.1.0-dev] — 2026-11-30
- Eski sistem anlık görüntüsü `1acf87d` temel alındı (geçmiş taşınmadı).
- Üretim uç noktaları (Apps Script, Supabase) yerel mock ile değiştirildi; Sheets kimliği sansürlendi.
- Eklendi: istatistik çekirdeği, Threshold motoru, Integrity (kanal/kalite/manifest), mock servis, Python referans doğrulayıcı, 35 test.
- Eklendi: analiz belgeleri ve süreklilik dosyaları.
