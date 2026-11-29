# CHECKPOINT (2026-11-30 — Marka ana sayfası + Araştırma Merkezi tamamlandı)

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
