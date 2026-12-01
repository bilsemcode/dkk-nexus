# DKK NEXUS
Hesaplamalı Sosyoloji Araştırma Laboratuvarı · *Dijital sessizlikten kolektif harekete.* · Computational Sociology Research Laboratory · *From Digital Silence to Collective Action.*

**Dijital Kritik Kütle: Görünür Akran Savunmasının Kamusal Müdahale Davranışına Etkisi** (TÜBİTAK 2204-A) projesinin bağımsız, yerel çalışan bilimsel yazılım platformu. Belirli bir veri setine bağlı değildir: araştırmacının yüklediği veriyi tarayıcıda analiz eder; veri üretmez, hazır sonuç göstermez; **hiçbir veri bir servise gönderilmez**. Çevrimdışı çalışır (PWA); mobil ve geniş ekran (akıllı tahta/sunum) düzenleri için tasarlandı (otomatik testler 390 ve 1440 px'te yapıldı, gerçek cihaz denemesi yok); Türkçe ve İngilizce.

**Durum: `1.0.0-rc.1` (aday sürüm).** Kararlı `v1.0.0` henüz yok; kapanmayan maddeler `docs/SURUM_KONTROL_LISTESI.md` içindedir (GLMM ve R/lme4 doğrulaması CI'da yalnızca sentetik test verisiyle yapıldı; gerçek veride R karşılaştırması ekibin işidir). CI: GitHub Actions (birim + R doğrulaması + 12 tarayıcı paketi).

**Canlı adres:** https://bilsemcode.github.io/dkk-nexus/ (çevrimdışı kurulabilir PWA; yayın ve doğrulama: `docs/YAYIN.md`).

## Modüller
| Modül | Ne yapar |
|---|---|
| Araştırma Merkezi | Veri yükleme (.xlsx/CSV/JSON, sürükle-bırak), önizleme, sütun eşleştirme, şema doğrulama, filtreler, dışa aktarım |
| Eşik (Threshold) | Kritik geçiş analizi: küme-sağlam lojistik, doğrusallıktan sapma sınaması, bootstrap, karar cümlesi |
| Bütünlük (Integrity) | Kanal ayrımı, kalite bayrakları (kayıt silinmez), SHA-256 künye |
| ReproLab | Analiz tarifi, tekrarlanabilirlik/duyarlılık, ikinci hesaplama, doğrulama paketi |
| Davranış (Behavior) | Karar kategorileri, senaryo dağılımları, karar süreleri, görünürlük farkı (toplulaştırılmış) |
| Dinamikler (Dynamics) | Varsayımsal ajan tabanlı simülasyon (ağ, eşik modeli, Monte Carlo, isteğe bağlı kalibrasyon) |
| SchoolLab · Vitrin | Kurgusal, veri gerektirmeyen eğitim ve 90 saniyelik sunum sayfaları |
| Kullanım Kılavuzu | Uygulama içi yardım merkezi (`#/guide`, menüde sürümün altında): hızlı başlangıç, her modülün ayrıntılı anlatımı, veri sözlüğü, kavramlar sözlüğü, SSS; arama, TR/EN, yazdırma, çevrimdışı. Doğrudan adres: https://bilsemcode.github.io/dkk-nexus/#/guide |

## Çalıştırma
```
npm run serve        # http://127.0.0.1:8080  (Node 22+, bağımlılık yok)
npm test             # birim testleri (node --test); Python referansı için python3 gerekir
```
Tarayıcı testleri (gerçek Chrome + Playwright, sunucu açıkken): `npm run e2e:<home|research|dynamics|threshold|integrity|repro|behavior|school|showcase|pwa|a11y|perf>`. `src/`, `assets/`, `index.html`, `manifest.webmanifest` veya `sw.js` değişince **`npm run precache`**. Yerel mock uç nokta: `npm run mock`.

## Belgeler
- Kullanım: uygulama içi **Kullanım Kılavuzu** (`#/guide`, içerik `src/modules/guide/content-{tr,en}.js`) ve özet `docs/KULLANIM_KILAVUZU.md` · Algoritmalar: `docs/ALGORITMALAR.md` · Mimari: `docs/SISTEM_MIMARISI.md`
- Doğrulama ve ölçülmüş sınırlar: `docs/DOGRULAMA.md` · Erişilebilirlik: `docs/ERISILEBILIRLIK.md` · Performans (n=200): `docs/PERFORMANS.md` · Çevrimdışı: `docs/CEVRIMDISI.md`
- R/lme4 doğrulaması: `docs/R_DOGRULAMA.md` · Jüri: `docs/juri/` (10 dk sunum, 90 sn demo, öğrenci algoritma rehberi, 48 soru-cevap)
- Sürüm kapısı: `docs/SURUM_KONTROL_LISTESI.md` · Yol haritası: `docs/GELISTIRME_YOL_HARITASI.md` · Değişiklikler: `CHANGELOG.md` · Kararlar: `DECISIONS.md` · Bilimsel denetim (değiştirilmez): `docs/BILIMSEL_DENETIM.md`
- Geliştirme: önce `CLAUDE.md` (değişmez kurallar) ve `CHECKPOINT.md`.

## İlkeler ve sınırlar (özet)
- Sonuç önceden varsayılmaz; veri desteklemiyorsa "Mevcut veriler belirgin bir kritik geçiş örüntüsünü desteklememektedir." yazılır. Beş ayrık koşulla sürekli eşik iddia edilmez; k ile k/N ayrışmaz.
- AIC/BIC betimseldir; bootstrap frekansı eşik olasılığı değildir; simülasyon bandı güven aralığı değildir; SHA-256 yalnızca dosya bütünlüğünü gösterir.
- Şüpheli kayıtlar silinmez, bayraklanır. Bireysel öğrenci puanı/etiketi üretilmez. Kaynağı doğrulanamayan veri `unverified` kalır.
- Test verisi yalnızca yazılım testi içindir (sentetik, "test modu"); saha verisiyle birleşmez. Bu depoda gerçek/öğrenci düzeyi veri yoktur.
- Otomatik testler kanıtı sınırlar: yalnızca Chrome, R yok, ekran okuyucu ve gerçek cihaz denemesi yok (ayrıntı belgelerde).
