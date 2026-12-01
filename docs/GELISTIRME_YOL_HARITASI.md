# Geliştirme Yol Haritası

Durum: ✅ bitti · 🟡 kısmen · ⬜ başlamadı · ⛔ dış engel/onay bekliyor
(Güncel ayrıntı: `CHECKPOINT.md`, `TEST_STATUS.md`, `NEXT_STEPS.md`.)

## Aşama 0 — Denetim, yeni depo, izolasyon ✅
- Eski repo salt-okunur incelendi; yeni depo `bilsemcode/dkk-nexus` (private) bağlandı, yerel geçmiş force olmadan push'landı; üretim uç noktaları mock'a çevrildi; izolasyon testleri var.
## Aşama 1–2 — Bütünlük ve Eşik çekirdeği + arayüz ✅ (GLMM ✅ duyarlılık analizi)
- Kanal ayrımı, kalite bayrakları, SHA-256 künye; lojistik/küme-sağlam Wald/bootstrap/model karşılaştırma/karar kuralı; arayüzler.
- ✅ GLMM (AGQ) ve R ile bağımsız doğrulama CI'da (sentetik veri: 62/62, lme4 9/9). ⛔ Gerçek veride R karşılaştırması: proje ekibi.
## Aşama 3 — Dinamikler (ABM) ✅
## Aşama 4 — Araştırma Merkezi, veri yükleme, ReproLab, Davranış ✅
## Aşama 5 — SchoolLab ✅ (içerik, okul rehberlik uzmanı incelemesini bekler)
## Aşama 6 — Marka, ana sayfa, Vitrin, PWA/çevrimdışı, TR/EN ✅
## Aşama 7 — Doğrulama, erişilebilirlik, performans, belgeler 🟡
- ✅ Algoritma doğrulamaları (K1–K3; `docs/DOGRULAMA.md`), erişilebilirlik (`docs/ERISILEBILIRLIK.md`), n=200 performans (`docs/PERFORMANS.md`), son belgeler.
- ⛔/🟡 Sürüm kapısı (`docs/SURUM_KONTROL_LISTESI.md`): gerçek veride R karşılaştırması, ekran okuyucu denemesi, Safari/Firefox/iOS elle deneme, gerçek cihaz ölçümü, SchoolLab/Vitrin uzman incelemesi, lisans kararı, proje ekibinin rapor/yapay zekâ beyanı işleri.

## Sıra kararı
Bilimsel çekirdek arayüzden önce yapıldı: test edilmiş ve veri kaynağını doğru etiketleyen bir motor olmadan arayüz yanlış izlenim verebilir. **`v1.0.0` etiketi** sürüm kapısındaki "zorunlu" maddeler kapanmadan oluşturulmaz; hazırlık aşamasında yalnızca `v1.0.0-rc.1` aday etiketi kullanılır.
