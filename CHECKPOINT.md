# CHECKPOINT (2026-11-30 — kapsam revizyonu sonrası)

> **Önceliğin değişimi:** Kullanıcı, mevcut araştırma verilerinin doğrulanmasını/kullanımını çalışma kapsamı dışına aldı (bkz. CLAUDE.md "KAPSAM REVİZYONU"). Aşağıdaki "veri kaynağı doğrulanamıyor" maddesi proje ekibine devredilmiştir; geliştirmeyi engellemez.
> Sıradaki iş: Dynamics → marka/ana sayfa → araştırma merkezi + veri yükleme → Threshold/Integrity UI → ReproLab → Behavior → SchoolLab → Showcase → PWA.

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
