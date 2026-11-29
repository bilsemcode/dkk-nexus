# CHECKPOINT (2026-11-30 — Dynamics tamamlandı)

## Durum
Sıradaki iş sırasının 1. adımı (**NEXUS Dynamics**) tamamlandı: çekirdek motor + tam arayüz + testler (66/66 birim, 21/21 Chrome e2e). Kabuk (TR/EN, yönlendirici, boş durumlu depo), grafik kütüphanesi, logo ve yazı tipleri hazır.
## Çalışan
`node tools/serve.js 8080` → http://127.0.0.1:8080/#/dynamics. Ana sayfa geçici (görev #5'te marka ana sayfası). Diğer modüller "Geliştirmede" olarak açıkça işaretli (tamamlanmış gösterilmiyor).
## Sıradaki iş (sıra)
2) marka + ana sayfa (canlı ağ kahramanı) · 3) sıfırdan Araştırma merkezi (boş durum: Katılımcı 0 / Karar 0 / Tamamlanan oturum 0 / Yüklenen veri seti: Yok / Analiz durumu: Veri bekleniyor) · 4) bağımsız veri yükleme arayüzü (IO katmanı hazır) · 5) Threshold UI · 6) Integrity UI · 7) ReproLab · 8) Behavior · 9) SchoolLab · 10) Showcase · 11) PWA/çevrimdışı · 12) algoritma doğrulamaları · 13) tarayıcı/otomatik testler · 14) belgeler · 15) sürüm hazırlığı.
## Test verisi
`test-data/DKK_NEXUS_Panel_Test_Verisi.xlsx` (kullanıcı sağladı; sentetik; `test_fixture` → `prepared_demo`). Panelde otomatik yüklenmez; "Test verisini yükle" eylemiyle, "Test modu" rozetiyle, gerçek veriyle birleştirilmeden.
## Engeller
GitHub `bilsemcode/dkk-nexus` erişimi bekleniyor (yerel geliştirme sürüyor). R yok → GLMM/lme4 doğrulaması ertelendi.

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
