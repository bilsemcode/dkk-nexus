# DKK NEXUS — Algoritma belgesi

Bu belge yazılımın **ne hesapladığını** ve **hangi varsayımlarla** hesapladığını anlatır. Her madde kaynak koddaki tanımlara dayanır (dosya yolu verilmiştir). Neyin bağımsız olarak doğrulandığı ve neyin doğrulanmadığı ayrıca `docs/DOGRULAMA.md` içindedir; bu belge bir doğrulama iddiası taşımaz.

## 0. Genel ilkeler
- **Veri yoksa sonuç yok.** Her sayı yalnızca araştırmacının yüklediği satırlardan hesaplanır. Sabit, örnek ya da rapordan alınmış değer gösterilmez; veri yokken boş durum ekranı görünür.
- **Her şey yerel.** Hesaplar tarayıcıda (ağır işler Web Worker'da) yapılır; hiçbir veri bir servise gönderilmez. `src/core` modülleri ağ API'si kullanmaz.
- **Kayıt silinmez.** Hatalı, yinelenen ya da şüpheli kayıtlar silinmez; nedenleriyle ayrı tutulur/bayraklanır ve sayıları raporlanır.
- **Belirlenimcilik.** Rastgele işlemler tohumlu Mulberry32 ile yapılır; aynı veri + aynı tohum ⇒ aynı sonuç (katılımcılar kod sırasına dizilir, dosya satır sırası sonucu etkilemez).
- **Önceden varsayılmış sonuç yok.** Karar kuralı veriyi gördükten sonra "kritik geçiş" demeyi yalnızca belirli koşulda yapar (bölüm 4).

## 1. Veri alma ve şema (`src/core/io/*`)
- **Biçimler:** `.xlsx` (yerel ayrıştırıcı: `zip.js`, `xlsx.js`), CSV/TSV/TXT, JSON. Eski `.xls` desteklenmez (hata iletisi dönüştürmeyi söyler).
- **Sütun eşleştirme:** başlıklar kesin ya da takma ad eşleşmesiyle otomatik eşlenir (güven düzeyi `exact`/`alias` olarak tutulur); eşlenemeyenler ve eksik zorunlu alanlar listelenir; araştırmacı elle eşleyebilir.
- **Doğrulama:** her satır normalleştirilir; **tüm satırlar korunur**, geçersiz olanlar `invalid` listesine nedenleriyle girer ve analiz dışında kalır; yinelenenler tespit edilir. Boş CSV/JSON şablonu indirilebilir.

## 2. Bütünlük (`src/core/integrity/*`)
- **Kanal eşleme (`origin.js`):** ham kaynak etiketleri değiştirilmez; geriye uyumlu bir eşleme üretilir. Kaynağı doğrulanamayan veri `unverified` kalır. `real_field` yalnızca araştırmacının kanıtla verdiği provenans (`verified`, `source`, `verifiedBy`) ile atanır. Saha analizi kapısı karışık ya da doğrulanmamış kanalı reddeder. Test/hazırlık/simülasyon verisi saha verisiyle birleştirilmez.
- **Kalite bayrakları (`quality.js`):** eksik/geçersiz alan, yinelenen kayıt, katılımcı bazlı göstergeler, seçenek sırası dengesi (sıra grubu × koşul ki-kare, betimsel), sıra ve yorgunluk etkisi (küme-sağlam, betimsel), veri kaynağı/sürüm uyuşmazlığı, izin kapsamı (kurum kodu). **Hiçbir kayıt silinmez;** göstergeler katılımcının geçersiz ya da dürüst olmadığını kanıtlamaz.
- **Künye (`manifest.js`):** Web Crypto ile SHA-256. **Yalnızca dosya bütünlüğünü gösterir;** verinin gerçek kişilerden toplandığını kanıtlamaz.

## 3. Lojistik regresyon çekirdeği (`src/core/stats/*`)
- **IRLS/Newton** ile lojistik regresyon; `linalg.js`: matris çarpma/ters alma, ki-kare / F / normal kuyruk olasılıkları (eksik gama ve beta fonksiyonları), tohumlu Mulberry32, Box–Muller normal örnekleyici, yüzdelik.
- **Küme-sağlam kovaryans (CR1 sandviç):** `V = c · B M B`, `M = Σ_g s_g s_gᵀ` (g = katılımcı). Tekrarlı ölçümler bağımsız olmadığından çıkarım bununla yapılır.
- **Wald testi:** `H0: C·β = 0` için ki-kare (df = C satır sayısı); tek katsayı için z ve iki yönlü p. Çoklu karşılaştırma için **Holm** düzeltmesi.
- **Uyarı:** log-olabilirlik, AIC ve BIC **bağımsız gözlem varsayan sözde-olabilirliğe** dayanır; tekrarlı ölçümde yalnızca betimseldir.

## 4. Eşik / kritik geçiş (`src/core/threshold/*`)
- **Girdi:** `participant_code`, `defender_count` (0–4), `public_defend` (0/1). Beş ayrık koşul vardır; sürekli eşik değeri (ör. %62,5) iddia edilmez; görünür savunucu **sayısı** ile **oranı** (k ve k/N) ayrışmaz — sınırlılık her sonuçta gösterilir.
- **Modeller:** doğrusal, ikinci derece, hinge (1/2/3 noktasında kırılma) ve kategorik (beş hücre) tasarımlar. ΔAIC/ΔBIC yalnızca uydurulan tasarımlar arasında ve betimseldir.
- **Çıkarım:** (a) küme-sağlam Wald ile **doğrusal eğim** (yön ve anlamlılık); (b) logit ölçeğinde **doğrusallıktan sapma** (ikinci farkların küme-sağlam Wald testi); (c) ardışık geçişler (Holm düzeltmeli).
- **Karar kuralı (tek yerde: `verdictKind`):**
  - eğim negatif ve anlamlı ⇒ `reverse_effect` (kritik geçiş desteklenmez);
  - doğrusallıktan sapma anlamlı değil (α = 0,05) ⇒ `monotone_logit_linear` (eğim anlamlıysa) ya da `no_effect`; metin: "Mevcut veriler belirgin bir kritik geçiş örüntüsünü desteklememektedir.";
  - doğrusallıktan sapma anlamlı ⇒ `nonlinear_supported` — bu bile tek başına bir kritik kütle mekanizmasını ya da belirli bir eşiği kanıtlamaz.
  Ham "en büyük artış" sigmoid nedeniyle tek başına kanıt sayılmaz.
- **Küme-bootstrap:** katılımcılar yerine koyarak yeniden örneklenir (tekrarlı ölçümler korunur); varsayılan B = 1000, tohum 12345. Hücre olasılıkları için yüzdelik aralıklar ve "en büyük artışın hangi geçişte olduğu" frekansı verilir. **Frekans, eşik ya da posterior olasılığı değildir.**
- **Az küme uyarısı (`caution.js`, `calibration-data.js`):** 100'den az katılımcıda küme-sağlam Wald sınaması "sapma var" kararını simülasyonda beklenenden sık verir (yaklaşık %8–10, 20–30 katılımcıda). Rakamlar `verify/calibration-results.json` dosyasından üretilir; motorun sonucu **değiştirilmez**, ekranda uyarı gösterilir. Küçük örneklem düzeltmeleri (t/F, CR2) **uygulanmadı**.
- **Karma etkili model (GLMM, `src/core/stats/glmm.js`, `src/core/threshold/glmm.js`):** logit P = xβ + b_i, b_i ~ N(0, σ²) (katılımcıya rastgele kesişim). Veri her katılımcı için en çok 5 hücreye (n, y) indirgenir. Marjinal olabilirlik **uyarlamalı Gauss–Hermite kareleme** (her kümede kip Newton ile bulunur, 11 nokta; 1 nokta = Laplace); parametreler (β, log σ) BFGS ile; SE sayısal Hessian'ın tersinden. Doğrusal model → eğim, odds oranı; kategorik model → doğrusallıktan sapma için olabilirlik oranı testi (3 sd); ICC = σ²/(σ²+π²/3). **Duyarlılık analizidir; karar kuralı ona dayanmaz.** Eksik koşul ya da 10'dan az katılımcıda kurulmaz. Doğrulama: bağımsız Python referansı (yamuk kuralı integrali) ve CI'da `lme4::glmer(nAGQ=11)` — yalnızca sentetik test verisinde.

## 5. Davranış (`src/core/behavior/analyze.js`, sürüm `nexus-behavior/1`)
- Beş bölüm: **karar kategorileri**, **senaryo dağılımları** (senaryo başına en az 5 gözlem), **karar süreleri** (logaritmik histogram, 24 kutu; < 1 sn ve > 120 sn karar süreleri yalnızca sayılıp bayraklanır; eksik süre yalnızca süre hesabının dışında kalır), **görünürlük farkı**, **davranış örüntüleri** (toplulaştırılmış; katılımcı listesi ya da etiketi yoktur).
- **Oran ve aralık:** katılımcı kümelerine göre sağlam (doğrusallaştırılmış oran tahmincisi): `p = Σy/Σn`, `Var = G/(G−1) · Σ(y_i − p n_i)² / (Σn)²`; normal yaklaşımlı %95 aralık, [0,1]'e kırpılır.
- **Görünürlük farkı:** yüksek görünürlükteki kamusal savunma oranı − düşük görünürlükteki oran (yüzde puan). İki karşılaştırma: "uç" (4 vs 0) ve "bant" (3–4 vs 0–1); orta koşul (2) farka girmez.
- **Görünmez destek payı:** destekleyici davranışlar (özel destek + kamusal savunma) içinde kamusal **olmayanın** payı.
- Tanımlar yazılım tanımıdır; araştırma ekibi kendi operasyonel tanımını kullanıyorsa ekran adlandırması ona göre güncellenmelidir. Bootstrap (B = 1000) Worker'da çalışır.

## 6. Dinamikler — ajan tabanlı model (`src/core/dynamics/*`)
- **Bir simülasyondur:** açık varsayımlara dayanır; ampirik bulgu ya da nedensellik kanıtı değildir, gerçek öğrencileri ya da gelecek davranışı tahmin etmez; ajanlar gerçek öğrencileri temsil etmez. Yüzdelik bantları güven aralığı değildir.
- **Model:** Granovetter eşik modeli (+ Centola tarzı karmaşık bulaşma seçeneği). Çekirdek model **ikilidir** (ajan görünür kamusal savunucu ya da değil); doğrulanmış geçiş olasılıkları olmadığından beş kategorili model uydurulmadı.
- **Ağlar (yönsüz, basit):** `random` (Erdős–Rényi), `watts_strogatz`, `barabasi_albert`, `clustered` (stokastik blok), `isolated_groups`; düğüm sayıları 20/30/50/100/200 (çekirdek 4–1000 kabul eder). Aynı tohum ⇒ aynı ağ. Topluluk bilgisi olmayan ağlar için tohumlu etiket yayılımı.
- **Başlangıç savunucu seçimi:** `random`, `central`, `peripheral`, `spread`, `concentrated`; sıralama tam üretilip ilk k alınır (k = 1 kümesi k = 2'nin alt kümesidir).
- **Ajan kuralı:** `threshold` (komşuluktaki savunucu oranı ≥ ajan eşiği) ya da `logistic` (dikliği ayarlanabilir); maruziyet `fraction` (komşuların savunucu oranı) ya da `count` (referans grup boyutu 4 için gereken görünür savunucu sayısı ⌈θ·4⌉); güncelleme `sync` ya da `async` (rastgele sıra); isteğe bağlı geri dönüş ve kendiliğinden başlama olasılığı.
- **Monte Carlo:** çok sayıda tekrar (100–1000), her tekrarda ağ (isteğe bağlı) ve eşikler yeniden çekilir; hedefe ulaşma oranı, son oran dağılımı, sonuç sınıfları ve (karşılaştırmada) eşleştirilmiş fark raporlanır. Ayrı rastgele akışlar (ağ / eşik / tohum seçimi / dinamik) kullanılır: strateji ya da tohum sayısı değişince ağ ve eşikler değişmez.
- **Veriden kalibrasyon (isteğe bağlı, `calibration.js`):** yüklenen verinin koşullu olasılıkları (0/4…4/4) izotonik düzeltme (PAVA) ve düğüm noktaları 0, ¼, ½, ¾, 1 arasında doğrusal enterpolasyonla eşik dağılımına (CDF) çevrilir. Varsayımlar ekranda listelenir: dört kişilik statik senaryo olasılıkları **zamansal geçiş olasılığı değildir**; k ile k/N ayrışmaz; bireysel heterojenlik, ağ yapısı ve güncelleme sırası deneyden çıkarılamaz. Kalibre edilmiş çalıştırma "test verisinden kalibre" ya da "yüklenen veriden kalibre" olarak etiketlenir, aksi halde "varsayımsal".

## 7. ReproLab (`src/core/repro/*`)
- **Tarif:** analiz ayarları + tohum + veri SHA-256 özeti; içe aktarılan tarif ile mevcut sonuç karşılaştırılır.
- **Tekrarlanabilirlik kontrolleri ve duyarlılık analizleri:** tohum duyarlılığı (yalnızca bootstrap yeniden çekilir), bootstrap sayısı (B) duyarlılığı, tek katılımcı etkisi (leave-one-participant-out), bölünmüş-yarı tekrarlanabilirlik (rastgele iki yarı; yarılar daha az katılımcı içerir, uyuşmazlık güç kaybından da gelebilir) ve Bütünlük bayraklarına dayalı alt küme senaryoları. Senaryolar kopya alt kümelerde çalışır, kayıt silinmez. Bu analizler sonucun **doğru** olduğunu kanıtlamaz; yalnızca analiz tercihlerine karşı kararlılığını gösterir.
- **Uygulama içi ikinci hesaplama (`crosscheck.js`):** aynı nicelikler farklı veri yapısı (5 hücre sayımı) ve ayrı bir çözücüyle yeniden hesaplanır. Aynı dilde (JavaScript) olduğundan **R/Python doğrulaması değildir**; ekranda böyle yazar.
- **Doğrulama paketi:** yerelde zip (analiz için kullanılan üç sütun, Python ve R betikleri, beklenen değerler). Araştırmacı betiği kendi ortamında çalıştırıp raporu yükleyebilir; uygulama raporun "geçti" beyanına **güvenmez**, bildirilen değerleri kendi beklenenleriyle yeniden karşılaştırır. Bu geliştirme ortamında R yoktur; `verify_threshold.R` çalıştırılmamıştır.

## 8. SchoolLab ve Vitrin (`src/core/school/*`, `src/core/showcase/*`)
- İkisi de araştırma verisinden ve yüklenen veri setinden **bağımsızdır**; Dinamikler çekirdeğinin küçük, kurgusal bir sınıf ağında çalıştırılmasıdır. Tüm değerler varsayımdır ve "kurgusal / örnek analiz / saha bulgusu yok" diye etiketlenir. Düğümler isimsizdir; bireye eşik, puan ya da etiket atanıp gösterilmez.
- Vitrin 90 saniyelik sabit bir çizelgedir; örnek veriler açık parametrelerle ve sabit tohumla üretilir (seçim ve 100 üretimin dağılımı ekranda açıklanır).

## 9. Sürüm numaraları
`ENGINE_VERSION = dkk-nexus-dynamics/0.1.0`, `BEHAVIOR_VERSION = nexus-behavior/1`, analiz hattı sürümü `ANALYSIS_VERSION` (`src/core/io/pipeline.js`) dışa aktarımlarda ve tariflerde yer alır; sonuç dosyaları bu sürümleri taşır.
