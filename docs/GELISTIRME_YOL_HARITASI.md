# Geliştirme Yol Haritası

Durum: ✅ bitti · 🟡 kısmen · ⬜ başlamadı · ⛔ dış engel/onay bekliyor

## Aşama 0 — Denetim, yeni depo, izolasyon
- ✅ Eski repo salt-okunur incelendi; sır/geçmiş taraması; yeni yerel depo, referans commit, üretim uç noktalarının mock'a çevrilmesi.
- ✅ İzolasyon testleri (üretim URL/anahtar taraması, mock servis).
- ⛔ GitHub'da `dkk-nexus` (private) oluşturma: bu oturumun GitHub belirteci (`gh`) geçersiz; `add_repo` yeni depo oluşturamaz ve boş repo için izin reddedildi → **kullanıcı boş private repo açmalı** (NEXT_STEPS).
- ⬜ Eski özelliklerin regresyon testleri (tarayıcı: Playwright; `buildOrder` Node eşdeğeri).
## Aşama 1 — NEXUS Integrity
- 🟡 Kanal eşleme, kalite denetimi, SHA-256 manifest (çekirdek + test ✅). Arayüz, şema doğrulama, ön-kayıt/sürüm geçmişi ayrımı ⬜.
## Aşama 2 — NEXUS Threshold
- 🟡 Lojistik motor, küme-sağlam Wald, küme-bootstrap, model karşılaştırma, karar kuralı (çekirdek + 35 test ✅; Python bağımsız doğrulama ✅ lojistik/dağılım için).
- ⛔ GLMM (lme4) ve GLMM'ye karşı doğrulama: R bu ortamda yok.
- ⬜ Parçalı model değerlendirmesi arayüzü, OR forest, marjinal etki, ECharts/SVG görselleri, Web Worker.
## Aşama 3 — NEXUS Dynamics (ABM) ⬜
## Aşama 4 — ReproLab, Behavior, Research paneli ⬜
## Aşama 5 — SchoolLab ⬜
## Aşama 6 — Marka, Showcase, PWA/çevrimdışı, i18n ⬜
## Aşama 7 — Nihai denetim, jüri paketi, v1.0.0 ⬜

## Sıra kararı
Bilimsel çekirdek (Integrity → Threshold) arayüzden önce yapıldı: arayüz, test edilmiş ve veri kaynağını doğru etiketleyen bir motor olmadan jüriye yanlış izlenim verebilir. **v1.0.0 etiketi** yalnızca görev §19.4'teki tüm izolasyon testleri, bağımsız R doğrulaması ve çevrimdışı testi geçince oluşturulur (şu an oluşturulmadı).
