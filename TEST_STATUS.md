# TEST_STATUS (2026-12-01, on dördüncü bölüm — UI/UX turu, PWA uyarısı, Pages)
Kullanım Kılavuzu: birim **199/199**; e2e guide **66/66**, Ana sayfa 21, Araştırma 57, Dinamikler 23, Eşik 89, Bütünlük 60, ReproLab 101, Davranış 200, Okul 104, Vitrin 114, PWA 60, Erişilebilirlik **177/177**; yayın testi yerel 40/41 (HTTPS yerelde yok).
Deney yayını: birim **191/191**; PWA e2e **60/60** (deney/ önbellekten, çevrimdışı açılır); yayın testi yerel `/dkk-nexus/` alt dizininde **34/35** (tek fark: yerelde HTTPS yok; deney masaüstü+mobil akış, ağ isteği yok, taşma yok, çevrimdışı geçti). Canlı sonuç Pages iş akışında.
Birim **191/191** (+1 Vitrin yerleşim stratejisi). e2e (yerel Chrome): Ana sayfa 21 · Araştırma 57 (+gösterge paneli) · Dinamikler 23 (+karşılaştırma şeridi/jüri düğmesi) · Eşik 89 (+ilk ekran, sekmeler) · Bütünlük 60 · ReproLab 101 · Davranış 200 (+sekmeler) · Okul 104 · Vitrin 114 (+jüri yerleşim seçimi, Node ile aynı) · PWA 60 (+SW 403 → anlaşılır bilgi) · Erişilebilirlik 135 — hepsi 0 başarısız.
Yeni: `tools/e2e/pages_live.e2e.py` (yayın adresinde HTTPS/MIME/kapsam/alt dizin/önbellek/kurulabilirlik/çevrimdışı) — yerel /dkk-nexus/ alt dizininde 19/20 (HTTPS yerelde yok); gerçek adreste Pages iş akışının `verify` işinde çalışır (Pages açıldıktan sonra).

# (önceki — on üçüncü bölüm)
Birim: `npm test` → **190 test, 190 geçti** (+7 GLMM: Gauss–Hermite momentleri, sıra bağımsızlığı, bilinen parametreyi geri bulma, LRT, az veri, Laplace/AGQ, bağımsız Python referansı).
Tarayıcı e2e (yerel Chrome): ayrıntı CHECKPOINT; Eşik 86 (+3 GLMM kartı, Python referansıyla), ReproLab 101 (+GLMM paket dosyaları). Performans 54 ölçüm geçti.
**CI (GitHub Actions, `.github/workflows/ci.yml`):** birim + precache; **R doğrulaması: `verify_threshold.R` 62/62 (R 4.6.2), GLMM `lme4::glmer` nAGQ=11 9/9 (lme4 2.1.0)** — yalnızca sentetik test Excel'i; 12 e2e paketi matris (ilk koşuda 4 paket CI zamanlamasında düştü → test tarafı düzeltildi; **run 46553391118: 14/14 iş yeşil**).
### ÇalıştırılMAMIŞ / eksik
Gerçek veride R/lme4 karşılaştırması (proje ekibi), küçük-örneklem düzeltmeleri, Safari/Firefox/iOS, ekran okuyucu, gerçek cihaz performansı.

# (önceki — on ikinci bölüm)
Çalıştırma: `node --test tests/*.test.js` → **183 test, 183 geçti, 0 başarısız** (birim sayısı değişmedi; Davranış Worker'ı e2e ile sınanır).
Tarayıcı e2e: Dynamics 20 · Araştırma 56 · Ana sayfa 21 · Eşik 83 · Bütünlük 60 · ReproLab 100 · Davranış 197 · SchoolLab 104 · Vitrin 113 · PWA 58 · **Erişilebilirlik 135** · **Performans 54 ölçüm**.
## Kapsam (yeni)
- `tools/e2e/a11y.e2e.py` (135): otomatik denetim (9 rota × boş/veri yüklü × 1440/390 + 6 Vitrin sahnesi + EN), gerçek Tab ile odak göstergesi/örtülme/tuzak, atlama bağlantısı (odak `main`'de, rota değişmez), azaltılmış hareket, 320/640 px taşma, konsol hatası yok. Denetçi: `tools/e2e/a11y_audit.js` (axe-core DEĞİL).
- `tools/e2e/perf.e2e.py` (54): Dinamikler n=200, Monte Carlo 500/1000, oynatma, 200 katılımcı/6.000 karar yükleme-analiz, rotalar, takılma, JS yığını, önbellek boyutu; 1× ve 4× CPU; sonuç `verify/perf-results.json`.
### Dürüstlük notları
- Otomatik erişilebilirlik denetimi erişilebilirliği KANITLAMAZ; ekran okuyucu/gerçek kullanıcı denemesi yok; degrade/canvas arka planlı metinler kontrast denetiminde atlanır (sayıları raporlanır).
- Performans süreleri sandbox'a özgü göstergedir; Worker'lar CPU kısıtlamasına girmez; bütçeler cömert.
- İlk denetim koşusu hataları: gerçek uygulama kusurları (yukarıda) ve test-tarafı kusurları (Vitrin odak başlangıcı, önbellek boyutu ayrıştırması, zayıf atlama-bağlantısı kontrolü) birbirinden ayrı kaydedildi (CHECKPOINT).
### ÇalıştırılMAMIŞ / eksik
R (`verify_threshold.R`), GLMM, küçük-örneklem düzeltmeleri, Safari/Firefox/iOS, ekran okuyucu denemesi, gerçek cihaz performansı, CI.

# (önceki — on birinci bölüm)
Çalıştırma: `node --test tests/*.test.js` → **183 test, 183 geçti, 0 başarısız** (önceki 174 + kalibrasyon 9).
Tarayıcı e2e: Dynamics 20 · Araştırma 56 · Ana sayfa 21 · Eşik **83** (+7 az-küme uyarısı) · Bütünlük 60 · ReproLab 100 · Davranış 197 · SchoolLab 104 · Vitrin 113 · PWA 58.
## Kapsam (yeni)
- `tests/calibration.test.js` (9): `calibration-data.js` ↔ sonuç dosyası üretim güncelliği; sonuç dosyası protokolle tutarlı (3×5 hücre, ≥400 tekrar, başarısız yok); **bulgu** (az kümede yanlış "sapma" nominalin ≥3 MCSE üstünde, 120+ kümede <%8,5, küme arttıkça azalır, eğilim her zaman yakalanır, güç ve kapsama bantları); motor yeniden koşulunca kayıtlı sonuçla uyum (G=60, 4 MCSE tolerans); simülasyon belirlenimciliği; `fewClustersCaution` eşikleri ve referans satırı (aşağıdan en yakın simüle küme); `analyzeThreshold().clusters`; görünüm/dizgiler (TR/EN yer tutucu eşitliği, sabit rakam yok); bağımsızlık (veri/ağ yok).
- E2E (Eşik +7): 25 katılımcıda uyarı + rakamlar `verify/calibration-results.json`'dan birebir; karar yine motorun kararı; 45 katılımcıda "orta" düzey ve referans 30; 120 katılımcıda uyarı yok; EN çeviri.
### Dürüstlük notları
- Birim testlerinin "bulgu" testi, kayıtlı sonuç dosyasının içeriğini sınar (statik) — motoru sınayan kısım ayrı test (yeniden koşu, 4 MCSE). Sonuç dosyası yeniden üretildiğinde bulgular değişirse testler başarısız olur ve belge güncellenmelidir.
- Simülasyon rakamları Monte Carlo hatası içerir (±%0,8–1,2); belgede gösterilmiştir.
### ÇalıştırılMAMIŞ / eksik
R (`verify_threshold.R`), GLMM, küçük-örneklem düzeltmeleri, Safari/Firefox, erişilebilirlik denetimi, n=200 tarayıcı performansı, CI.

# (önceki — onuncu bölüm)
Çalıştırma: `node --test tests/*.test.js` → **174 test, 174 geçti, 0 başarısız** (önceki 156 + PWA 18).
Tarayıcı uçtan uca (gerçek Chrome; `node tools/serve.js 8080` açıkken): Dynamics 20 · Araştırma 56 · Ana sayfa 21 · Eşik 76 · Bütünlük 60 · ReproLab 100 · Davranış 197 · SchoolLab 104 · Vitrin 113 · **PWA 58** (`npm run e2e:pwa`).
## PWA kapsamı
- Birim (18): `sw-precache.js` güncelliği (eskiyse test düşer); liste içeriği (kabuk/Worker/yazı tipi/simgeler var; eski sayfalar, test verisi, belgeler, araçlar, .xlsx yok); sürüm içerik değişince değişir; **başvuru kapanımı** (src içindeki import/import()/new URL/CSS url()/index.html bağlantılarının hepsi diskte ve çevrimdışı listede; tek bilinçli istisna test veri seti); manifest (alanlar, göreli kapsam, simgelerin gerçek PNG boyutları, theme-color uyumu); **service worker sahte ortamda**: kurulum (tüm liste, HTTP önbelleği atlanır, skipWaiting yok; bir dosya düşerse kurulum başarısız), fetch (listedeki GET önbellekten/ağsız; gezinme kabuğa; listede olmayan, POST, çapraz-kaynak, eski sayfalar, yerel sahte uç nokta ELE ALINMAZ; eksik dosya ağdan), etkinleştirme (yalnızca eski dkk-nexus-* silinir), iletiler (SKIP_WAITING, STATUS, DISABLE), silinen önbelleğin yeniden yaratılmaması, alt dizin (/dkk-nexus/) kapsamı; kaynak denetimi (ağ/depolama/POST yok); TR/EN anahtarları.
- E2E (58): hazır durumu ve sürüm = diskteki liste; önbellek = liste (fazla/eksik yok), tek sürümlü; kurulabilirlik (CDP `Page.getInstallabilityErrors`) ve manifest ayrıştırma; çevrimdışı yeniden yükleme (4 adres biçimi) ve 9 modül; Dynamics Worker; çevrimdışı CSV + Eşik + SHA-256 (çevrimiçi = çevrimdışı); şablon indirme; Vitrin; çevrimdışı test veri seti iletisi; eski sayfalar sunulmaz; EN; önbellek temizleme; `?sw=off`; dış istek/GET dışı istek yok; mobil 390 px ve dar ray; **güncelleme akışı** geçici kopya sunucuda (kendiliğinden uygulanmaz, iki önbellek, veri uyarısı, vazgeç, uygula, eski önbellek silinir, uyarısız yol, güncel sürüm çevrimdışı çalışır).
### Düzeltmeler (şeffaflık)
- Uygulama hataları (e2e/görsel bulgu): silinen önbelleğin işçi tarafından boş yeniden yaratılması; "Çevrimdışı" rozetinin çevrimiçiyken görünmesi; mobil çekmece marka alt başlığı akışı (önceden vardı).
- Test-tarafı: yalnızca hash değişimiyle (`/#/research`) gezinmede `goto` yanıt döndürmez → denetim `about:blank` üzerinden yeniden yazıldı; eski sayfaların sahte uç nokta isteği (8787) uygulama ağ denetiminden ayrıldı; kurulabilirlikte yalnızca `in-incognito` (test bağlamı) kabul edildi; anlamsız bir "hashlib" denetimi kaldırıldı (hiçbir şey sınamıyordu).
### ÇalıştırılMAMIŞ / eksik
Safari/Firefox/iOS elle denemesi; canlı https yayında çevrimdışı; R (`verify_threshold.R` çalıştırılmadı; GLMM yok); erişilebilirlik denetimi; n=200 tarayıcı performansı; CI.

# (önceki — dokuzuncu bölüm)
Çalıştırma: `node --test tests/*.test.js` → **156 test, 156 geçti, 0 başarısız** (önceki 144 + Vitrin 12).
Tarayıcı uçtan uca (gerçek Chrome; `node tools/serve.js 8080` açıkken): Dynamics 20 · Araştırma 56 · Ana sayfa 21 · Eşik 76 · Bütünlük 60 · ReproLab 100 · Davranış 197 · SchoolLab 104 · **Vitrin 113** (`npm run e2e:showcase`).
## Vitrin kapsamı
- Birim (12): 90 sn çizelge ve sahne sınırları; saat (yalnızca oynatılırken, dt üst sınırı, 90 sn'de biter: 900 tik); örnek veri belirlenimciliği/dengesi; her örneğin gerçek motor kararı; **100 üretimin karar dağılımı** (≥%85/%75/%70, <%100); model (0 destekçide yayılma yok, monotonluk, 5→6 geçişi, aynı ağ); süpürme; SHA-256 (çığ etkisi, satır silinmez, geri al); yeniden çalıştırma imzası; dış kaynak sayacı; **kaynak taraması** (ağ/depolama/store yok); TR/EN anahtar eşitliği ve kullanılan tüm anahtarların tanımlı olması.
- E2E (113): açılış (idle, kendiliğinden başlamaz); 6 sahne içeriği; model sayıları Node motoruyla + bağımsız değişmezler (başlangıç = kaydırıcı, monotonluk, tuval parlak piksel sayısı); örnek oranları ve şekil **Python/numpy ile** satırlardan; SHA-256 **hashlib** ile (özgün/değiştirilmiş/geri alınmış, farklı karakter sayısı, işaretli karakterler); strateji metinleri kaynak dosyadan; **Playwright sahte saatiyle 90 sn**: sahne sınırları (12/30/54/70/80 sn), sahne içi otomatik adımlar, duraklat/sürdür, dokununca duraklama, bitiş (tam 90000 ms, "Gösterim bitti"), baştan başlat, çizelgeden atlama, Boşluk; klavye ←/→/f; A−/A+; dokunma hedefleri; **test verisi yüklüyken 6 sahne metni birebir aynı**; EN (Türkçe sızıntı yok); 390/1920 px yatay taşma yok; GET dışı/dış istek yok; konsol temiz.
### Düzeltmeler (şeffaflık)
- Uygulama bulguları (e2e/görsel): model sahnesi 1440×900'de sığmıyordu → ağ yüksekliği ve grafik küçültüldü; "ulaşıldı" göstergesi yeni koşuda eski değerini taşıyordu → silinir; başlık yazı boyutu vw'ye bağlıydı, A+ ölçeklemiyordu → em; bağlantı düğmeleri altı çizili görünüyordu; simge–metin boşluğu.
- Kod-içi dürüstlük bulgusu: "etki yok" örneğinde 1. tohum şans eseri "doğrusallıktan sapma" veriyordu → tohum 2 seçildi ve dağılım düğmesi/testi eklendi. Ölçüm: 60 küme ile küme-sağlam Wald sapma sınaması "etki yok"ta ≈%5–7 yanlış pozitif (≈nominal).
- Test-tarafı yarış durumu (Bütünlük e2e, tam regresyonda 1 kez, tek başına geçiyordu): CSV yüklemesinde önceki yüklemenin `.st-done` göstergesi bekleme koşulunu erken sağlıyordu → e2e artık sonucun kendisini (okunan = 1.202) bekliyor; uygulama kodu değişmedi. Düzeltme sonrası Bütünlük 60/60.
- Test hataları: doğrusal örnekte "en büyük adım < 0,15" varsayımı yanlıştı (sigmoid ortada adım büyük; CLAUDE.md kural 3) → betimsel, kanıt olmayan bir kontrole indirgendi; "yoktur" olumsuzlaması etiket yasağı taramasına takılıyordu; okul sahnesi strateji dizini aritmetik hatası.
### ÇalıştırılMAMIŞ / eksik
R (`verify_threshold.R` çalıştırılmadı; GLMM yok), PWA/çevrimdışı, erişilebilirlik denetimi (axe benzeri), n=200 tarayıcı performansı, CI. SchoolLab/Vitrin okul metinlerinin uzman incelemesi.

# (önceki — sekizinci bölüm)
Çalıştırma: `node --test tests/*.test.js` → **144 test, 144 geçti, 0 başarısız** (önceki 130 + SchoolLab 14).
Tarayıcı uçtan uca (gerçek Chrome; `node tools/serve.js 8080` açıkken): Dynamics 20 · Araştırma 56 · Ana sayfa 21 · Eşik 76 · Bütünlük 60 · ReproLab 100 · Davranış 197 · **SchoolLab 104** denetim; hepsi geçti (`npm run e2e:school` vb.).
## SchoolLab kapsamı
- Birim (14): içerik şeması (TR/EN, benzersiz kimlik, odak adımları var), kurgusallık (yalnızca "Kişi A–F"; bağlantı/kullanıcı adı/sayı yok), kişi etiketi/risk puanı alan adı ve sözcüğü yok, yardım hatları kaynaklı (112/141/155/156/183), sayım mantığı (alt/üst sınır, girdiyi değiştirmeme, paylar toplamı 1, destekleyici pay, tahmin farkı), plan sırası ve metni, dışa aktarma (yalnızca toplamlar), model (parametre doğrulama, eşik yayılımı dar ⇒ 0 destekçide yayılma yok — 9 ayar kombinasyonu, belirlenimcilik, destekçi artışı/eşik düşüşü yönü, süpürme tutarlılığı).
- E2E: yukarıda CHECKPOINT'te. Sayım beklenenleri tıklama senaryosundan Python ile; içerik ve model beklenenleri Node'da kaynak/motor koşusundan (ekran↔kaynak bağlantısı) — motorun bağımsız yeniden uygulaması YOKTUR.
### Düzeltmeler (şeffaflık)
- Uygulama bulgusu: eşik yayılımı geniş olunca 0 başlangıç destekçisinde bile yayılma görülüyordu (eşik 0'a kırpılıyor) → yayılım daraltıldı, birim testi eklendi.
- Uygulama bulguları (e2e): grafik araç düğmesi < 36 px → tahta için 40 px; ortak bileşenlerin rem ölçüleri yazı boyutuyla ölçeklenmiyordu → em.
- Test hataları: odak rozeti eşlemesi ters kurulmuştu; ekranda gösterilen varsayılan planın dışa aktarıldığı unutulmuştu; boş geçen bir denetim gerçek denetime çevrildi; piksel okuma uygulamanın canvas'ına dokunmadan ekran görüntüsüyle yapıldı (konsol uyarısını tetikliyordu).
### ÇalıştırılMAMIŞ / eksik
**R**: `verify_threshold.R` çalıştırılmadı (R yok). GLMM/lme4 uygulanmadı. Çevrimdışı/PWA, erişilebilirlik denetimi (axe benzeri), n=200 tarayıcı performansı, Showcase arayüzü, CI. **SchoolLab içeriğinin uzman incelemesi yapılmadı.**

# (önceki — yedinci bölüm)
Çalıştırma: `node --test tests/*.test.js` → **130 test, 130 geçti, 0 başarısız** (önceki 107 + Davranış çekirdeği 22 + TR/EN dize paritesi 1).
Tarayıcı uçtan uca (gerçek Chrome; `node tools/serve.js 8080` açıkken): Dynamics 20 · Araştırma 56 · Ana sayfa 21 · Eşik 76 · Bütünlük 60 · ReproLab 100 · **Davranış 197** denetim; hepsi geçti (`npm run e2e:behavior` vb.). Grafik kütüphanesi değişikliklerinden (çubuk etiket sarma, orman/kutu `tableFormat`, ısı haritası) sonra tüm eski takımlar yeniden çalıştırıldı: gerileme yok.
## Davranış kapsamı
- Birim (22+1): küme-sağlam oran (elle hesap), görünürlük kontrastları (uç/bant, havuzlanmış SE doğrusallaştırması, katılımcı düzeyi, atlananlar), bootstrap determinizmi (aynı tohum = aynı aralık, katılımcı sırasından bağımsız), görünmez destek payı, senaryo heterojenliği (F düzeltmesi; scipy referans değerleri ile `fsf`), yetersiz veri durumları (`few_scenarios`/`small_cell`/`few_participants`), RT özetleri ve işaretler (dışlama yok), örüntüler (eşitlik = karışık, entropi, geçiş + beklenen tekrar), kısmi veri, dışa aktarma (katılımcı kodu yok, uyarılar), TR/EN dize paritesi.
- E2E bağımsızlığı: yukarıda CHECKPOINT'te. Beklenen değerlerin hiçbiri uygulamanın çıktısından alınmaz.
### Düzeltmeler (şeffaflık)
- Uygulama hatası değil, test hatası olarak bulunanlar: entropi cümlesindeki "Q1–Q3" etiketi sayı sanılıyordu; ısı haritası sekmesi önceki doğrulamadan karar × koşul'da kalıyordu; JSON'daki alan adları ("decision", "rows") katılımcı verisi sanılıyordu — kural artık gerçek katılımcı kodlarını ve ham alan değerlerini arar.
- Uygulama bulgusu: senaryo Wald χ² anti-tutucu (bkz. CHECKPOINT) → F düzeltmesi.
### ÇalıştırılMAMIŞ / eksik
**R**: `verify_threshold.R` çalıştırılmadı (R yok). GLMM/lme4 uygulanmadı. Çevrimdışı/PWA, erişilebilirlik denetimi (axe benzeri), n=200 tarayıcı performansı, SchoolLab/Showcase arayüzleri, CI. Davranış: görünürlük farkı/görünmez destek payı tanımları ekip onayı bekler; Davranış sonuçları R ile doğrulanmadı (bağımsız Python ile doğrulandı).

# (önceki — altıncı bölüm)
Çalıştırma: `node --test tests/*.test.js` → **107 test, 107 geçti, 0 başarısız** (önceki 87 + ReproLab çekirdeği 20).
Tarayıcı uçtan uca (gerçek Chrome; `node tools/serve.js 8080` açıkken): Dynamics 20 · Araştırma 56 · Ana sayfa 21 · Eşik 76 · Bütünlük 60 · **ReproLab 100** denetim; hepsi geçti (`npm run e2e:repro` vb.).
## ReproLab kapsamı
- Birim (20): nicelik haritası ve tolerans, özet (digest) kararlılığı, uygulama içi çapraz hesaplama = ana hesap (62 nicelik), tek hücre boş/tek katılımcı durumları, senaryo planı, jackknife (G<3 atlanır), bölünmüş-yarı determinizmi, tohum duyarlılığı, yeniden üretim kontrolleri, tarif karşılaştırma, rapor değerlendirmesi (sahte rapor yakalanır, yanlış özet "bağlı değil"), zip bütünlüğü, **paketteki Python betiği gerçekten çalıştırılır (62/62; kurcalanmış CSV → çıkış 1)**.
- E2E bağımsızlığı: yukarıda CHECKPOINT'te. Beklenen değerlerin hiçbiri uygulamanın çıktısından alınmaz.
### Düzeltmeler (şeffaflık)
- Durdur sonrası kendiliğinden yeniden başlama (e2e bulgusu) düzeltildi ve test edildi (2,5 sn bekleme + sayfa değişimi).
- E2E'de iki yalancı-olumlu risk temizlendi: her zaman geçen iki `True` denetimi kaldırıldı; "tarif veri içermez" denetimi sütun adlarını veri sanmayacak şekilde katılımcı kodlarını arar.
### ÇalıştırılMAMIŞ / eksik
**R**: `verify_threshold.R` çalıştırılmadı (R yok) → ekranda ve pakette "doğrulanmadı". GLMM/lme4 uygulanmadı. Çevrimdışı/PWA, erişilebilirlik denetimi (axe benzeri), n=200 tarayıcı performansı, Behavior/SchoolLab/Showcase arayüzleri, CI.

# (önceki — beşinci bölüm)
Çalıştırma: `node --test tests/*.test.js` → **87 test, 87 geçti, 0 başarısız** (35 özgün + 17 Dynamics çekirdeği + 19 IO/özet/hat + 5 Dynamics arayüz mantığı; ayrıca Araştırma Merkezi ve Ana sayfa dizge pariteleri + animasyon senaryosu testi).
Tarayıcı uçtan uca (gerçek Chrome; `node tools/serve.js 8080` açıkken): `python3 -I tools/e2e/dynamics.e2e.py` → 20 denetim geçti; `python3 -I tools/e2e/research.e2e.py` → **56 denetim geçti**; `python3 -I tools/e2e/threshold.e2e.py` → **76 denetim geçti**; `python3 -I tools/e2e/integrity.e2e.py` → **60 denetim geçti**; `python3 -I tools/e2e/home.e2e.py` → **21 denetim geçti**.
## Kapsam
- Bütünlük e2e (yeni): SHA-256 (kanonik metin) dosyadan bağımsız hashlib ile AYNI (test xlsx'i + etiketsiz CSV); bağımsız Python bayrak hesabı (protokol eşikleri) = ekran listesi; kanal/kurum/eşleme bağımsız; künye indir→karşılaştır, bozuk/hatalı/5 MB üstü dosyalar, sonuç dosyası künyesi; izinli kod → bayrak kalkar; CSV'de ayrı tutulan satırlar ve nedenleri; boş durum; EN/TR; veri kaldırma; mobil/1920 px; ağ+konsol.
- Bütünlük birim testleri (yeni, 8): her çekirdek katılımcı bayrağı ve satır-doğrulama nedeni bilinen anahtara çevrilir (12 neden + 7 bayrak türü üretilip kapsama doğrulanır), fieldGate = assertFieldAnalysisAllowed (6 durum), künye eşleşme/bozulma/sarmalayıcı/hata kodları, kurum tablosu, CSV kaçışı, dizge paritesi.
- Ana sayfa e2e güncellendi: 5 etkin / 4 geliştirmede modül etiketi.
- Eşik Analizi e2e (yeni): ekrandaki her sayı BAĞIMSIZ numpy/scipy hesabıyla karşılaştırılır (tam veri, sınıf-9 filtresi, sıçramalı CSV, ters CSV): 6 modelin log-olabilirlik/AIC/BIC/Δ, doğrusallıktan sapma χ²/p, eğim/SE/z/p, odds oranı+aralık, 4 geçişin logit farkı/SE/ham+Holm p/fark/Cohen h; bootstrap aralıkları farklı RNG ile ±0,8 puan; karar türü bağımsız hesapla aynı; eksik koşul → model/grafik yok; boş durum; EN/TR; JSON; mobil/1920 px; ağ+konsol.
- Eşik birim testleri (yeni): kategorik uyum = gözlenen oran, her modelde Σ n·p̂ = Σ k (lojistik skor denklemi), odds oranı eğimden türer, ΔAIC bandı, dizge paritesi.
- Ana sayfa e2e güncellendi: 4 etkin / 5 geliştirmede modül etiketi; duraklat testi NetView nabız süresine (900 ms) göre kararlı hale getirildi.
- Özet/filtre/hat (yeni): katılımcı/karar/tamamlanan oturum yüklenen satırlardan (test verisinde 240/7.200/240; boş durumda 0/0/0), koşul tablosu `Test_Ozet` ile aynı hücre sayıları, filtre toplamları korunur, aynı tohum → aynı bootstrap, yapılandırılmış sonuç Worker'a klonlanabilir, `real_field` yalnızca provenans + etiketle, dışa aktarım yalnızca hesaplanan değerler + SHA-256.
- Araştırma Merkezi e2e (yeni): bağımsız beklenen değerler openpyxl ile test dosyasından okunur (sonuçlardan değil): sayaçlar, doz–yanıt oranları (tablo görünümü), filtre karar sayıları (sınıf 9 = 1.800, sınıf 9 + ilk yarı), JSON/CSV dışa aktarım, Dynamics kalibrasyon yolu, kaldırınca sıfırlanma, elle eşleme + geçersiz/yinelenen kayıtların silinmeden ayrı tutulması, beyan ≠ saha verisi, ayar→künye, TR/EN, sürükle-bırak, klavye odağı sürekliliği, mobil taşma yok, dış ağ yok, konsol temiz.
- Ana sayfa e2e (yeni): slogan, tuval çizimi/animasyon, duraklat/sürdür, iki senaryo ve dağılmış başlangıcın ≥40/50'ye ulaşması (motor çıktısı), modül durum etiketleri (3 etkin/6 geliştirmede), azaltılmış hareket, EN, mobil.
- Özgün 35 test (lojistik/küme-sağlam/bootstrap/model karşılaştırma/izolasyon/mock): değişmedi, regresyon yok.
- Dynamics çekirdeği: ağ geçerliliği (5×5), Watts–Strogatz β=0, BA kenar/derece, ER ortalama derece, kümelenmiş oranlar, determinizm, tohum stratejileri ve iç içe sıralama, olasılık sınırları, YAYILMAYAN/GERİLEYEN senaryolar, eşzamanlı yol-zinciri, animasyon=motor durumu, MC bant sıralaması/iptal/ilerleme, 1.000 tekrar süresi (≈0,4 sn, n=100), ortak rastgele sayılar, geçersiz yapılandırma, kalibrasyon (izotonik, CDF), dışa aktarma.
- IO: kullanıcının xlsx test dosyası (7.200 satır, 3 sayfa) bağımsız okunur; otomatik eşleştirme 15/15; Test_Ozet ile birebir hücre sayıları; kanal `prepared_demo`; CSV/JSON; hatalı/yinelenen kayıt tespiti (silinmez); eksik sütun uyarısı; şablonlar.
- Dynamics arayüz mantığı: yerleşim determinizmi/sınırları, ön ayarlar (merkez/çevre aynı ağ+eşik), ön ayar çiftlerinin motorla davranışı.
- E2E (Chrome): ilk açılış boş durum (veri seti Yok), rozet, banner, MC sonucu, oynat/duraklat/adım/başa al, tuval değişimi, aynı tohum=aynı sonuç, A/B + ön ayar, JSON/CSV içerik, sunum modu, EN dili, tablo görünümü, dış ağ isteği YOK, konsol hatası YOK, mobilde yatay taşma YOK.
### Düzeltmeler (şeffaflık)
- xlsx okuyucu ilk sürümde `x:` ad alanı önekli dosyada sıfır sayfa buldu → önek-bağımsız yeniden yazıldı (test dosyasıyla doğrulandı).
- `addStrings` imza hatası (TR anahtarları İngilizceyle eziliyordu) → düzeltildi; TR/EN anahtar eşitliği denetlendi (144/144).
- Arayüz hataları e2e ile bulundu/düzeltildi: "null" metni, `.chart svg` kuralının ikonu 113 px yapması (mobil 9 px taşma), panel başlığı taşması.
- Araştırma Merkezi: tablo/ipucu için ayrıntılı biçim (eksen kısa, tablo %37,4) e2e ile bulundu/düzeltildi; grafik dizgeleri yalnızca Dynamics yüklenince geliyordu → `src/ui/chart-strings.js`; sihirbazda eksik zorunlu sütunken tüm satırları “geçersiz” göstermek yanıltıcıydı → yalnızca eşleme hatası gösterilir.
### ÇalıştırılMAMIŞ / eksik
Çevrimdışı/PWA, erişilebilirlik denetimi (axe benzeri), n=200 performans ölçümü (tarayıcı), Threshold/Integrity/Behavior/ReproLab/SchoolLab/Showcase ayrıntılı arayüzleri, R/lme4 referansı, GLMM, CI.
