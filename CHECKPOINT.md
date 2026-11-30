# CHECKPOINT (2026-11-30 — Bütünlük arayüzü tamamlandı)

## Durum
Geliştirme sırasının 1–6. adımları tamam: Dynamics, marka ana sayfası, Araştırma Merkezi, bağımsız veri yükleme, Eşik Analizi arayüzü, **Bütünlük (Integrity) arayüzü** (`#/integrity`, durum 'active'). Birim testleri 87/87; Chrome e2e: Dynamics 20, Araştırma 56, Ana sayfa 21, Eşik 76, **Bütünlük 60** denetim.
## Bütünlük (özet)
- Yeni denetim ÜRETMEZ: `store.analysis.integrity` + `manifest` ve yükleme sırasındaki doğrulama sonucunu (Araştırma durumundaki `S.res`) sunar; sunum türevleri `src/core/integrity/present.js` (saf, testli). Metinler Araştırma dizgelerini (`res.flag.*`, `res.ch.*`, `res.field.*`) yeniden kullanır.
- Veri yoksa boş durum (künye/bayrak/örnek yok). Veri varsa: özet şeridi (kanal, analiz edilen, ayrı tutulan, bayrak, SİLİNEN = 0), kaynak/kanal tablosu + kanal çubuğu, **saha analizi kapısı** (açık/kapalı + neden; `assertFieldAnalysisAllowed` ile aynı karar, birim testli), kaynak beyanı (salt okunur; düzenleme Araştırma Merkezi'nde).
- Şema ve doğrulama: 15 alanın eşleme tablosu (zorunlu/isteğe bağlı, dosyadaki sütun, otomatik/takma ad/elle), okunan/geçerli/ayrı tutulan/yinelenen, ayrı tutma nedenleri (12 tür, dil-bağımsız anahtar).
- SHA-256 künyesi: özet, algoritma, kanonik sütunlar, gözlem/katılımcı, kanal, sürüm; kopyala; künyeyi indir (`dkk-nexus-manifest/1`); **yeniden hesapla ve karşılaştır**; **başka künye/sonuç dosyasıyla karşılaştır** (yerel, ≤5 MB; parse/no_manifest/bad_hash/bad_columns hataları anlaşılır). "SHA-256 yalnızca dosya bütünlüğünü gösterir" uyarısı görünür.
- Kalite bayrakları (hata→uyarı→inceleme; renk + metin etiketi), betimsel kontroller (seçenek sırası dengesi, sıra etkisi), bayrak türüne göre katılımcı grafiği (tablo görünümlü), **katılımcı inceleme listesi** (arama, tür süzgeci, CSV; "silme listesi değildir"; ilk 100 gösterilir), izin kapsamı tablosu (kapsam içinde/dışı/doğrulanamadı/kurum kodu yok), "neyi kanıtlar, neyi kanıtlamaz" bölümü.
## Bağımsız doğrulama (e2e)
`tools/e2e/integrity.e2e.py`: beklenenler dosyadan openpyxl+hashlib+math ile hesaplanır: **SHA-256 (kanonik metin) uygulamayla birebir aynı** (hem test xlsx'i hem etiketsiz CSV için), 240 katılımcıdan protokol eşikleriyle bayraklı 7 katılımcı (hepsi "düşük çeşitlilik") ve türleri, kanal sayıları, kurum tablosu, eşleme. Ayrıca künye indir→karşılaştır (eşleşir), tek karakter bozulmuş künye (eşleşmez), hatalı/5 MB üstü dosyalar, Araştırma sonuç dosyasındaki künye, izinli kod tanımlayınca bayrağın kalkması, CSV'de ayrı tutulan satırlar ve nedenleri, EN/TR, veri kaldırma, 390/1920 px, ağ ve konsol.
## Çalışan
`node tools/serve.js 8080` → `#/` · `#/research` · `#/dynamics` · `#/threshold` · `#/integrity`. Davranış/Tekrarlanabilirlik/Okul/Vitrin hâlâ "Geliştirmede".
## Sıradaki iş (sıra)
7) ReproLab · 8) Behavior · 9) SchoolLab · 10) Showcase · 11) PWA/çevrimdışı · 12) algoritma doğrulamaları (R yoksa "doğrulanmadı") · 13) erişilebilirlik + n=200 performans · 14) son belgeler · 15) GitHub sürüm hazırlığı.
## Engeller
GitHub `bilsemcode/dkk-nexus` erişimi bekleniyor (yerel geliştirme sürüyor; yalnızca yeni depoya push edilecek). R yok → GLMM/lme4 doğrulaması ertelendi.

# (önceki durum — Eşik Analizi arayüzü)

## Durum
Geliştirme sırasının 1–5. adımları tamam: Dynamics, marka ana sayfası, Araştırma Merkezi, bağımsız veri yükleme, **Eşik Analizi arayüzü** (`#/threshold`, durum 'active'). Birim testleri 79/79; Chrome e2e: Dynamics 20, Araştırma 56, Ana sayfa 21, **Eşik 76** denetim.
## Eşik Analizi (özet)
- Yeni istatistik HESAPLAMAZ: `store.analysis.scoped.threshold` alanını sunar; model uyum eğrileri yalnızca o alandaki katsayılardan türetilir (`src/core/threshold/present.js`, saf ve testli).
- Veri yoksa: boş durum kartı (örnek/sahte sonuç yok; veri gelince görünecekler listesi + Araştırma Merkezi bağlantısı). Analiz sürerken "çalışıyor"; filtre değişince önceki sonuç "güncelleniyor" şeridiyle kalır.
- Sonuç kartı: karar metni (TR/EN; "Mevcut veriler belirgin bir kritik geçiş örüntüsünü desteklememektedir." birebir), karar kuralının dayandığı sınamalar (logit doğrusallıktan sapma χ²/p, doğrusal eğim, savunucu başına odds oranı + %95 aralık).
- Gözlenen oran + doğrusal uyum + seçilebilir model eğrisi (ikinci derece, kırılma k>1/2/3; kesikli çizgi = renk tek başına anlam taşımaz) + %95 küme-bootstrap bandı; tablo görünümü; klavye ile ipucu.
- Model karşılaştırması (AIC/BIC/Δ, "yalnızca betimsel" notu, yakınsama/ayrışma durumu), ardışık geçişler (logit farkı, ham+Holm p, gözlenen fark, bootstrap aralığı, Cohen h), bootstrap "en büyük artış" kararlılığı (gerçek eşik olasılığı DEĞİL notu), koşul hücreleri, yöntem açıklaması (5 başlık), sınırlılıklar (TR/EN), JSON dışa aktarma (`dkk-nexus-threshold/1`).
- Yetersiz veri (bir koşul <30 gözlem) → model/çıkarım/grafik kartları GÖSTERİLMEZ; yalnızca karar + hücre tablosu.
- Kanal kuralı korunur: test verisi → "Test modu" uyarısı; etiketsiz veri → "Veri kaynağı doğrulanmadı" uyarısı.
## Bağımsız doğrulama (e2e)
`tools/e2e/threshold.e2e.py`: ekrandaki sayılar motorla DEĞİL, dosyadaki bağımsız numpy/scipy uygulamasıyla (Newton lojistik, CR1, Wald, Holm, küme-bootstrap) karşılaştırılır: tam veri, 9. sınıf filtresi, sentetik sıçramalı CSV, ters etkili CSV (hepsinde 6 modelin LL/AIC/BIC, 4 geçiş, eğim/OR, χ²). Bootstrap aralıkları farklı RNG ile ±0,8 puan içinde. Eksik koşullu CSV, EN/TR, dışa aktarma, 390/1920 px, ağ/konsol da denetlenir. (Bu, Adım 12'nin "algoritma doğrulaması" için kısmi, Python tabanlı bağımsız kanıttır; R/lme4 değildir.)
## Çalışan
`node tools/serve.js 8080` → `#/` · `#/research` · `#/dynamics` · `#/threshold`. Davranış/Bütünlük/Tekrarlanabilirlik/Okul/Vitrin hâlâ "Geliştirmede" olarak açıkça işaretli.
## Sıradaki iş (sıra)
6) Integrity arayüzü · 7) ReproLab · 8) Behavior · 9) SchoolLab · 10) Showcase · 11) PWA/çevrimdışı · 12) algoritma doğrulamaları (R yoksa "doğrulanmadı") · 13) erişilebilirlik + n=200 performans · 14) son belgeler · 15) GitHub sürüm hazırlığı.
## Engeller
GitHub `bilsemcode/dkk-nexus` erişimi bekleniyor (yerel geliştirme sürüyor; yalnızca yeni depoya push edilecek). R yok → GLMM/lme4 doğrulaması ertelendi.

# (önceki durum — Marka ana sayfası + Araştırma Merkezi)

## Durum
Geliştirme sırasının 1–4. adımları tamam: **Dynamics**, **marka ana sayfası**, **sıfırdan Araştırma Merkezi**, **bağımsız veri yükleme**. Birim testleri 76/76; Chrome e2e: Dynamics 20, Araştırma Merkezi 56, Ana sayfa 21 denetim (hepsi geçti). Kabuk (TR/EN, yönlendirici, boş başlayan depo), grafik kütüphanesi, logo ve gömülü yazı tipleri hazır.
## Çalışan
`node tools/serve.js 8080` → http://127.0.0.1:8080/ (ana sayfa), `#/research` (Araştırma Merkezi), `#/dynamics`. Eşik/Davranış/Bütünlük/Tekrarlanabilirlik/Okul/Vitrin modülleri "Geliştirmede" olarak açıkça işaretli; tamamlanmış gösterilmiyor (Research kartlarındaki bütünlük ve eşik özeti çekirdek motor çıktısıdır, ayrıntılı modül arayüzleri henüz yok).
## Araştırma Merkezi (özet)
- İlk açılış: Katılımcı sayısı 0 · Karar sayısı 0 · Tamamlanan oturum 0 · "Yüklenen veri seti: Yok" · "Analiz durumu: Veri bekleniyor". Hiçbir veri otomatik yüklenmez (e2e: test-data isteği yok).
- Yükleme: sürükle-bırak/seçici, .xlsx/.csv/.tsv/.json, sayfa seçimi (en uygun sayfa otomatik), otomatik + elle sütun eşleme, karar değeri eşleme, doğrulama özeti, ayrı tutulan (silinmeyen) kayıtlar + CSV, ham önizleme, şema sözlüğü, boş CSV/JSON şablon, değiştir/kaldır/yeni analiz (inline onay), kaynak beyanı + izinli kurum kodları, B/tohum ayarı.
- Otomatik analiz (Worker, tekil denetleyici; modül değişse de sürer): Integrity (`classifyDataset`, `runQualityChecks`) + kapsamlı Threshold (`analyzeThreshold`) + SHA-256 künyesi; sonuçlar `store.analysis` içinde (diğer modüller yeniden hesaplamadan okuyabilir).
- Filtreler (sınıf, cihaz, kurum, seçenek sırası grubu, oturum yarısı) grafikleri ve eşik analizini kapsamlar; bütünlük her zaman tüm veriyi kapsar.
- Grafikler (hepsi yüklenen satırlardan): doz–yanıt + %95 küme-bootstrap bandı, karar dağılımı, karar süresi (medyan+IQR), kapsam; kritik geçiş özeti; bütünlük bayrakları (şekil+metin); tekrarlanabilirlik künyesi; JSON/CSV dışa aktarma.
- Test modu: `Test verisini yükle` eylemiyle (veya DKK-TEST etiketli dosyayla) `prepared_demo` kanalı + "Test modu" rozeti; kaynak beyanı kilitli; gerçek veriyle birleştirilmez. Dynamics kalibrasyonu yüklü veriden çalışır ("test verisinden kalibre (bulgu değil)").
## Sıradaki iş (sıra)
5) Threshold arayüzü · 6) Integrity arayüzü · 7) ReproLab · 8) Behavior (ısı haritaları, karar süresi, görünürlük farkı) · 9) SchoolLab · 10) Showcase · 11) PWA/çevrimdışı · 12) algoritma doğrulamaları · 13) tarayıcı/otomatik testler (erişilebilirlik, n=200 performans) · 14) son belgeler · 15) GitHub kararlı sürüm hazırlığı.
## Test verisi
`test-data/DKK_NEXUS_Panel_Test_Verisi.xlsx` (kullanıcı sağladı; sentetik; `test_fixture` → `prepared_demo`). Panelde otomatik yüklenmez; yalnızca "Test verisini yükle" eylemiyle, "Test modu" rozetiyle; gerçek saha verisiyle birleştirilmez. Eski araştırma verileri/rapor kapsam dışı (dokunulmadı).
## Engeller
GitHub `bilsemcode/dkk-nexus` erişimi bekleniyor (yerel geliştirme sürüyor; yalnızca yeni depoya push edilecek). R yok → GLMM/lme4 doğrulaması ertelendi.

# (önceki durum — 2026-11-30 ilk oturum)

## Tamamlanan
- Eski repo (HEAD 1acf87d) salt-okunur incelendi; 140 commitlik geçmiş sır/veri açısından tarandı (gizli anahtar yok; Supabase proje adresi + publishable key geçmişte var; SQL dosyaları yalnızca şema).
- Drive incelendi: MEB izin PDF'i, "DKK Nihai Veri Aktarımı", "Prepared Responses | Temsili 7200", araştırma veri tabanı, hazırlık arşivi.
- Yerel `dkk-nexus` deposu: eski HEAD anlık görüntüsü (geçmişsiz), üretim uç noktaları mock'a çevrildi, `legacy-reference/Code.gs` (sheet kimliği sansürlü).
- `src/core`: lojistik/IRLS, küme-sağlam Wald, Holm, küme-bootstrap, model karşılaştırma, karar kuralı; Integrity: kanal eşleme, kalite, SHA-256 manifest.
- 5 analiz belgesi + bu süreklilik dosyaları.

## Son test sonucu
35 test, 35 geçti, 0 başarısız (TEST_STATUS.md). Yanlış pozitif: etkisiz %6,0; doğrusal-logit %4,5.

## Mevcut sorunlar / engeller
1. **Veri kaynağı doğrulanamıyor** (BILIMSEL_DENETIM §1) — takımdan belge bekleniyor. Bu en yüksek öncelikli açık konu.
2. GitHub `dkk-nexus` oluşturulamadı (gh belirteci geçersiz; add_repo reddedildi). Yerel depo hazır, push bekliyor.
3. R yok → GLMM/lme4 doğrulaması yapılamadı.

## Sonraki görev
NEXT_STEPS.md

## Tamamlanmayan modüller
Dynamics, ReproLab, Behavior, SchoolLab, Showcase, Research paneli, arayüzler, i18n, PWA, CI, jüri belgeleri.

## Bilimsel doğrulama durumu
Lojistik katsayılar + dağılım fonksiyonları: bağımsız Python (scipy) ile doğrulandı. Bootstrap/karar kuralı: sentetik desenlerle test edildi. GLMM: yok. Gerçek veri üzerinde analiz: yapılmadı (doğrulanmış saha verisi yok).

## Bekleyen izinler/onaylar
GitHub repo oluşturma/erişim; üretim bağlantısı yok (istenmedi); protokol/materyal değişikliği yok.
