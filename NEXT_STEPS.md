# NEXT_STEPS
1. Marka ana sayfası (canlı ağ kahramanı, 4 ilke, modül listesi) — `src/modules/home/view.js` yeniden.
2. Araştırma merkezi (`src/modules/research/`): boş durum + yükleme alanı (sürükle-bırak, önizleme, otomatik/elle eşleştirme, doğrulama özeti, hatalı/yinelenen kayıtlar, değiştir/kaldır, yeni analiz, boş şablon, sonuç dışa aktarma). IO katmanı `src/core/io/*` hazır ve testli.
3. Yüklemede otomatik: Integrity (kanal/kalite) + Threshold (`analyzeThreshold`); sonuçlar `store.setAnalysis`.
4. Threshold arayüzü → Integrity arayüzü → ReproLab → Behavior → SchoolLab → Showcase → PWA.
5. Dynamics kalibrasyon yolunu yükleme sonrası e2e ile doğrula (store.cellProportions).
