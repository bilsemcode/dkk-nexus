# TEST_STATUS (2026-11-30)
Çalıştırma: `node --test tests/*.test.js` → **35 test, 35 geçti, 0 başarısız**, süre ≈ 9 sn.
- Lojistik katsayı/log-olabilirlik vs bağımsız Python (scipy BFGS): geçti (tol 1e-5).
- χ² ve normal p vs scipy: geçti (tol 1e-9).
- Bootstrap tohum tekrarlanabilirliği, olasılık sınırları: geçti.
- Desenler: etki yok, güçlü/zayıf doğrusal, 4 ayrı konumda sıçrama, ters yön, eşit-olasılık iki geçiş, eksik/dengesiz/yetersiz/boş veri, aykırı RT: geçti.
- Yanlış pozitif: etkisiz veri 12/200 = %6,0; doğrusal-logit 9/200 = %4,5 (eşik ≤ %10).
- İzolasyon: hazırlık/test/imported_final/kanıtsız main saha olamaz; karışık kanal reddi; üretim URL/anahtar taraması; mock servis: geçti.
### Düzeltmeler (şeffaflık)
- İlk koşuda 2 test başarısızdı: (a) boş veride motor çöküyordu → GERÇEK HATA, düzeltildi; (b) "iki benzer geçiş" testi eşit LOGİT sıçramasını eşit olasılık sıçraması sanmıştı → test varsayımı hatalıydı, eşit olasılık sıçramalı desenle yeniden yazıldı (+ sigmoid keşif testi eklendi).
### ÇalıştırılMAMIŞ / eksik
Tarayıcı E2E, erişilebilirlik, performans, çevrimdışı, mobil, i18n, R/lme4 referansı, GLMM, CI (GitHub Actions), eski özellik regresyonu, Showcase POST yasağı testi (modül yok).
