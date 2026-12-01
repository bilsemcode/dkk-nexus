# DKK NEXUS — Doğrulama durumu (algoritmalar)

Bu belge hangi yöntemin **neyle** doğrulandığını, neyin doğrulanmadığını ve ölçülmüş sınırları ayrı ayrı kaydeder. Doğrulanmayan hiçbir yöntem tamamlanmış gösterilmez. Hiçbir araştırma verisi (240 katılımcı / 7.200 karar, rapor değerleri) kullanılmaz; tüm doğrulamalar sentetik veya bilinen-cevaplı girdilerle yapılır. Test fixture'ı yalnızca yazılım testidir.

## Katmanlar
**K1 — Bilinen cevaplı birim testleri** (`npm test`): elle hesaplanmış küçük örnekler (Behavior: oran/SE/görünürlük farkı/geçiş matrisi), bilinen test vektörleri (SHA-256 "abc", CRC-32), bilinen kritik değerler (F dağılımı: F0,05(2;10)=4,1028 …), `openpyxl` ile aynı satır/sayfa sayıları (xlsx okuyucu), deterministik yol-ağı yayılımı (Dynamics), uç durumlar (boş veri, tek küme, ayrışma).

**K2 — Farklı koddan/dilden bağımsız uygulamalar:**
- Lojistik regresyon: JS (IRLS) ↔ `scipy` BFGS (katsayı ve log-olabilirlik, tol 1e-5); ki-kare ve normal p-değerleri ↔ `scipy` (mutlak tol 1e-9) — `tests/threshold.test.js`, `verify/python_reference.py`.
- Eşik motoru tüm nicelikleri (CR1 küme-sağlam kovaryans, Wald, Holm, hücre düzeyi hesaplar; 62 nicelik): ReproLab paketindeki `verify_threshold.py` (numpy/scipy) testte gerçekten çalıştırılır; bozulmuş girdi/rapor yakalanır — `tests/repro.test.js`.
- Tarayıcı e2e'lerinde ekrandaki sayılar motorla değil **ayrı numpy/scipy uygulamasıyla** karşılaştırılır: Eşik (Newton-Raphson, CR1, Wald, Holm, küme-bootstrap), ReproLab (`tools/e2e/indep_repro.py`: Mulberry32'nin Python karşılığıyla bootstrap/tohum/bölünmüş-yarı birebir), Behavior (`indep_behavior.py`), Vitrin (hashlib SHA-256, numpy oranlar), Çevrimdışı (çevrimiçi = çevrimdışı SHA-256).
- **Sınır:** K2 "aynı tanımı iki kez hesaplamak"tır; tanımın kendisinin (ör. CR1 düzeltme çarpanı) doğru seçildiğini kanıtlamaz. Bu yüzden K3 vardır.

**K3 — Simülasyonla kalibrasyon (bilinen gerçekle):** `verify/calibration.js` (belirlenimci; tohum sabit). Karar kuralının (küme-sağlam Wald, α=0,05) veri üretim süreci BİLİNİRKEN ne sıklıkla doğru/yanlış karar verdiğini ölçer. Tasarım: koşul başına 6 tekrar (30 senaryo/5 koşul), katılımcı kesişim SD'si 0.8 (logit), 3 gerçek: *etki yok*, *logit-doğrusal artış (eşik yok)*, *sıçrama* (2/4→3/4 arasında +1,0 logit).

| Katılımcı (küme) sayısı | Tekrar | Yanlış "sapma/kritik geçiş" — etki yok | Yanlış "sapma/kritik geçiş" — doğrusal | Sıçramayı yakalama (güç) | Eğim %95 aralığı kapsaması |
|---:|---:|---:|---:|---:|---:|
| 20 | 1000 | 9,7% ± 0,9% | 10,3% ± 1,0% | 65,1% | 94,0% |
| 30 | 1000 | 9,4% ± 0,9% | 7,7% ± 0,8% | 80,8% | 92,2% |
| 60 | 1000 | 6,4% ± 0,8% | 6,3% ± 0,8% | 98,2% | 95,6% |
| 120 | 500 | 6,2% ± 1,1% | 5,2% ± 1,0% | 100,0% | 93,6% |
| 240 | 400 | 5,5% ± 1,1% | 6,0% ± 1,2% | 100,0% | 95,5% |

(± = Monte Carlo standart hatası. Nominal yanlış-pozitif oranı %5; nominal kapsama %95.)

**Bulgular (ölçüldü, yorumlanmadı ötesine geçilmedi):**
1. Doğrusal logit gerçeğinde sigmoid biçimi tek başına "kritik geçiş" sayılmaz — karar kuralının amaçladığı gibi; yanlış "sapma" oranı çok kümede nominale (%5–6) yakındır.
2. **Az kümede (20–30 katılımcı) küme-sağlam Wald sınaması fazla sık "sapma var" der** (≈%8–10; 60'ta ≈%6; 120+ ≈%5–6). Motorun CR1 hesabı bağımsız Python uygulamasıyla uyumlu olduğundan (K2) bu, bir uygulama hatasından çok küme-sağlam (sandviç) varyansın az kümedeki bilinen yetersizliğiyle tutarlıdır — ancak nedeni bu çalışmada ayrıca sınanmadı. Nedeni ne olursa olsun kullanıcıya gösterilmelidir. **Eşik ekranı küme sayısı < 100 iken bu rakamlarla uyarır** (`src/core/threshold/caution.js`; rakamlar `calibration-data.js` içinde sonuç dosyasından üretilir, elle yazılmaz). Uyarı sonucu değiştirmez.
3. Güç küme sayısına bağlıdır: bu efektte 20 katılımcıda ≈%65, 60'ta ≈%98.
4. Eğim aralığı kapsaması %92–96 aralığındadır (30 katılımcıda ≈%92).
- **Sınırlar:** Yalnızca bu tasarım/efekt boyutları için geçerlidir; başka tekrar sayısı, katılımcı varyansı veya efekt büyüklüğünde değişebilir. Küçük örneklem düzeltmesi (ör. t/F referansı, CR2) uygulanmadı ve bu düzeltmelerin gerçekten işe yarayıp yaramadığı sınanmadı — gelecek iş.
- Yeniden üretim: `node verify/calibration.js` (~30 sn) aynı sonucu verir; `tests/calibration.test.js` sonuç dosyası ↔ uygulama tablosu ↔ güncel motor tutarlılığını ve yukarıdaki bulguların varlığını denetler.

## Doğrulanmayanlar (açıkça)
- **R / lme4 / GLMM (CI'da yapıldı, yalnızca sentetik veri):** R bu geliştirme ortamında yok; betikler GitHub Actions'ta çalışır (`docs/R_DOGRULAMA.md`). `verify_threshold.R` sentetik test Excel'inde **62/62** eşleşti (R 4.6.2). GLMM (rastgele kesişimli lojistik, AGQ 11 nokta) uygulandı: bağımsız Python referansıyla (`verify/glmm_reference.py`, yamuk kuralı integrali; birim testi) ve `lme4::glmer` ile (nAGQ 11; **9/9**, β farkı ≤ 1,4·10⁻⁶) eşleşti. **Gerçek veride R karşılaştırması yapılmadı** (ekibin işi). `analiz/dkk_main_analysis_template.R` (eski şablon) çalıştırılmadı. AIC/BIC yalnızca betimseldir (bağımsızlık varsayar).
- **Bootstrap ↔ R `boot`:** Python eşdeğeri Mulberry32 ile birebirdir; R'ın farklı üreteciyle aynı sonuç beklenmez (yalnızca dağılımsal uyum denenebilir; yapılmadı).
- **Dynamics (ABM):** model davranışı değişmezlerle ve sınır durumlarla sınanır; parametreler **varsayımdır**, hiçbir veri setiyle kalibre/validasyon yapılmamıştır ("varsayımsal" etiketi zorunludur).
- **Gerçek veri üzerinde doğrulama:** yapılmadı (kapsam dışı; proje ekibi yürütür).
- **Tarayıcılar:** otomatik testler Chrome'dadır; Safari/Firefox/iOS elle sınanmadı.
- **SchoolLab / Vitrin metinleri:** uzman (okul rehberliği) incelemesi bekliyor.
