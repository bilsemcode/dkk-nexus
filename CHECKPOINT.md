# CHECKPOINT (2026-12-01 — CANLI YAYIN: https://bilsemcode.github.io/dkk-nexus/)

## Durum
- **Deney ekranı görsel revizyonu (17:46 isteği):** `deney/index.html` sonuna yalnızca CSS katmanı eklendi (Soft Petrol & Sage paleti, DM Sans, yuvarlatılmış kartlar, ince ilerleme çubuğu, mobil boşluklar). Metin, senaryolar, koşullar, seçenekler, sıralama, rastgeleleştirme, süre ölçümü ve betik DEĞİŞMEDİ; uygulama adı (“Dijital Grup İletişimi”) protokol gereği korundu. Karar seçenekleri tek kuralla çizilir; fareyle üzerine gelme vurgusu bilinçli olarak kaldırıldı (yeni senaryoda imleç altındaki seçenek vurgulanmasın), yalnız klavye odağı görünür; canlı teste “5 seçenek birebir aynı görünüm” denetimi eklendi. WCAG AA: metin/zemin oranları 5,0–11,6, buton 6,55. Test modu bandı ve ağ izolasyonu aynı.
- **Kullanım Kılavuzu (17:06 isteği):** `#/guide` uygulama içi yardım merkezi eklendi (menüde sürümün altında, modül başlıklarında ? bağlantısı; 15 bölüm, arama, TR/EN, yazdırma, çevrimdışı, 25 WebP ekran görüntüsü — sentetik test verisiyle `tools/guide-shots.py`). Modül kodları, algoritmalar, deney değişmedi. Testler: birim 199/199 (+8 `tests/guide.test.js`), e2e: guide 66, Ana sayfa 21 (10 etkin modül), Araştırma 57, Dinamikler 23, Eşik 89, Bütünlük 60, ReproLab 101, Davranış 200, Okul 104, Vitrin 114, PWA 60, Erişilebilirlik 177 (kılavuz sayfaları eklendi); yayın testi yerel alt dizinde 40/41 (yalnız HTTPS). Sırada: deney ekranı görsel revizyonu (17:46 isteği).
- **Deney ekranı yayında (06:12 isteği):** `deney/` yayın paketine **test modunda** eklendi (kaynak dosya değişmedi; uç noktalar yayın sırasında kapatılır, istekler sayfa içinde karşılanır, görünür test bandı; ayrıntı `docs/YAYIN.md`). Önbellek listesinde (106 dosya); SW `deney/` → `deney/index.html`. Denetim deney önizlemesini zorunlu tutar. Canlı teste deney (masaüstü+mobil akış, ağ isteği yok, taşma yok, çevrimdışı) eklendi; yerel alt dizinde 34/35 (yalnızca HTTPS yerelde yok). PWA birim/e2e testleri yeni davranışa göre güncellendi (60/60). Ayrıca önceki commit'te CI'ı düşüren üretim-izolasyon taraması çakışması (`audit-site.mjs` içindeki "service role" anahtar deseni) giderildi; birim 191/191.
- Kullanıcı kararı (06:08): `dkk-nexus` **public kalır** (geçmişteki bilimsel denetim belgesinin görünürlüğü kabul edildi); ayrı yayın deposundan vazgeçildi; geçmiş değiştirilmez, force push yok.
- **Canlı:** https://bilsemcode.github.io/dkk-nexus/ — Pages run 46566355251: paket → güvenlik denetimi (`tools/audit-site.mjs`) → yayın → canlı test **30/30** (HTTPS, SW/modül/manifest MIME, alt dizin, SW kapsamı = kök, SW denetimi, önbellek 105/105, Chrome kurulabilirliği, test Excel'i yayından okuma + dosya yükleme, sonuç ve Eşik indirme, tüm modüller veriyle, çevrimdışı rozet + 6 rota çevrimdışı, dış istek yok, sayfa hatası yok).
- Her `main` push'u yeniden yayımlar ve canlı testi koşar; elle: `Actions → Live check`.
- `publish-web.yml` kaldırıldı (ayrı depo yok). Yayın paketinde yalnızca uygulama dosyaları + sentetik test Excel'i; depo public olduğu için kaynak/belgeler GitHub'da görünür.
- Not: 20 dk sonrasına kurulmuş eski hatırlatma (dkk-nexus-web erişimi) silinemedi (izin reddi); tetiklenirse yok sayılacak — artık geçersiz.

# (önceki)

## Durum
- Kullanıcı kararı (06:02): **ana `dkk-nexus` PRIVATE kalır**, geçmiş değiştirilmez/force push yok; yayın **public `bilsemcode/dkk-nexus-web`** üzerinden, yalnızca derlenmiş uygulama.
- ⚠️ **06:1x itibarıyla `dkk-nexus` GitHub API'de `visibility: public`.** Oturum depo ayarını değiştiremiyor (proxy: "Repository settings writes are not permitted"). Kullanıcıya acil bildirildi: Settings → General → Danger Zone → Make private. Geçmişte rapor taslağı değerlendirmesi (`docs/BILIMSEL_DENETIM.md`) ve eski paneldeki üretim E-Tablo kimliği var; anahtar/kişisel veri/katılımcı verisi taramada YOK (442 blob, tüm geçmiş).
- `dkk-nexus-web` oturumdan erişilemiyor (Claude GitHub uygulamasına depo izni gerekli). İzin gelince: `node tools/build-site.mjs` → `node tools/audit-site.mjs` → klonla, kopyala, tek commit, normal push → kullanıcı Pages'i (Deploy from branch main/root) açar → `Actions → Live check` (canlı adres, sandbox github.io'ya erişemez).
- Hazır: `tools/audit-site.mjs` (yayın paketi güvenlik denetimi; sahte sızıntıyla sınandı), `.github/workflows/publish-web.yml` (elle; test → paket → denetim → deploy key ile push → canlı test; WEB_DEPLOY_KEY gizli değişkeni gerekir), `.github/workflows/live-check.yml`, `tools/e2e/pages_live.e2e.py` (HTTPS/MIME/SW/önbellek/kurulabilirlik/Excel okuma+yükleme/indirme/tüm modüller/çevrimdışı; yerel alt dizinde 29/30, yalnız HTTPS yerelde yok), `docs/YAYIN.md`.
- Araştırma Merkezi "2 bayrak" tutarlılığı düzeltildi: alt satır artık "1 hata · 0 uyarı · 1 inceleme" (toplam = bayrak); e2e toplamı denetliyor.
- Özel depodaki `pages.yml` yalnızca elle (her push'ta düşmesin).

# (önceki)

## Durum
Kullanıcı (04:56) ekran değerlendirmesine göre hedefli UI/UX; (05:05) önizlemedeki service worker 403 hatası. Algoritmalar, istatistik motorları, veri yönetimi DEĞİŞMEDİ (Vitrin modeline yalnızca isteğe bağlı yerleşim parametresi eklendi; varsayılan önceki davranış, birim testli).
- **Araştırma Merkezi:** koyu petrol/altın "Gösterge paneli" (5 KPI: kamusal karşı çıkma, görünürlük farkı 4/4−0/4 betimsel, kritik geçiş durumu + 5 koşul mini çubuk, veri kalitesi, ortanca karar süresi; karar kategorisi dağılım çubuğu). Yalnızca mevcut sonuçlardan; test etiketi korunur.
- **Eşik:** sonuç kartı (cümle + 3 gösterge + karar kuralı) ile doz–yanıt grafiği ilk ekranda yan yana; ayrıntılar sekmelerde (Sınamalar · Model karşılaştırması · Geçişler ve hücreler · Bootstrap · GLMM · Yöntem ve sınırlılıklar · Tümü). `src/ui/tabs.js` (ARIA tabs, ←/→).
- **Davranış:** sekmeler (Görünürlük farkı · Karar kategorileri · Karar süreleri · Senaryolar · Tümü); hiçbir analiz kaldırılmadı.
- **Dinamikler:** üst çubukta "Jüri karşılaştırması" düğmesi; karşılaştırma modunda ağların hemen altında "Strateji karşılaştırması" şeridi (6 ön ayar çipi, A/B hedefe ulaşma oranı, fark, eşleştirilmiş sonuç; değerler çalışan motorun Monte Carlo sonucundan). Karşılaştırmada ağ yüksekliği küçültüldü (ilk ekran).
- **Bütünlük / ReproLab:** özet kutuları tıklanabilir, durum renkli "denetim/doğrulama hattı"na dönüştü (`src/ui/track.js`; aynı değerler, adım → ilgili bölüm).
- **SchoolLab:** renkli numaralı senaryo kartları, renkli adımlar, akıllı tahta için büyük yazı/hedefler (renkler AA kontrastlı).
- **Vitrin:** model sahnesinde jüri "başlangıç destekçileri nerede?" (rastgele/en bağlantılı/kenarda/dağılmış) seçer; ağ + grafik aynı motorla yeniden hesaplanır (mevcut sayı kaydırıcısı korunur).
- **Mobil:** ≤560 px başlık çubuğunda kesilen sayfa adı gizli (sayfa h1'i var); uzun giriş paragrafları 3 satır + "Devamını oku"; KPI ızgarası 2 sütun.
- **PWA:** önizlemede SW engellenince (403/gömülü) ham hata yerine anlaşılır bilgi ("Bu önizlemede çevrimdışı kurulum yok…", ham ileti "Teknik ayrıntı"da); PWA altyapısı değişmedi; e2e'de 403 senaryosu.
- **GitHub Pages (kullanıcı onayı 05:0x):** `.github/workflows/pages.yml` (yalnızca uygulama dosyaları + sentetik test Excel'i; `tools/build-site.mjs`), yayın sonrası `tools/e2e/pages_live.e2e.py` (HTTPS, MIME, kapsam, alt dizin, önbellek, kurulabilirlik, çevrimdışı). **Kullanıcı Settings → Pages → Source: GitHub Actions açmalı** (oturum Pages API'sine erişemiyor). Yerelde /dkk-nexus/ alt dizininde 19/20 (yalnız HTTPS yerelde yok).
- Regresyon: birim **191/191**; e2e Ana sayfa 21 · Araştırma 57 · Dinamikler 23 · Eşik 89 · Bütünlük 60 · ReproLab 101 · Davranış 200 · Okul 104 · Vitrin 114 · PWA 60 · **Erişilebilirlik 135** — hepsi 0 başarısız. Test tarafı uyarlamaları: sekmeli sayfalarda denetimler "Tümü" ile; gizli sekme öğeleri dokunma hedefi sayımından çıkarıldı; yatay kayan sekme çubuğu taşma sayılmaz; SchoolLab taban yazı 1,06 rem; ReproLab jackknife sıralamasında eşit etkili katılımcılar (CI kırılganlığı). **CI run 46563039136: 14/14 yeşil.** Pages iş akışı: kullanıcı Pages'i açana kadar "Get Pages site failed / Not Found" ile düşer (beklenen); açıldıktan sonra Actions → Pages → Run workflow ya da bir sonraki push. Önizleme artifact'ı güncellendi (sürüm 1796093125-1c57).

# (önceki)

## Durum
1.0.0-rc.1 üzerine (kullanıcı talimatı 2026-12-01 03:40): **gizli önizleme** yayımlandı (claude.ai artifact, yalnızca sahibine görünür; depo PRIVATE): https://claude.ai/artifact/AnRi8ocRnhEtmAQmvtKyt4 — önizleme kopyası `/home/claude/dkk-preview` (depoya girmez): sunucu .xlsx sunmadığından test düğmesi aynı sentetik Excel'in baytlarını base64 JSON'dan okur; indirmeler, service worker ve adres çubuğu yer imi görüntüleyici sandbox'ında çalışmaz.
- **GLMM uygulandı** (`src/core/stats/glmm.js` AGQ 11 nokta + BFGS; `src/core/threshold/glmm.js`; Eşik ekranında ayrı Worker'lı "duyarlılık analizi" kartı; karar kuralı ona dayanmaz). Doğrulama: `verify/glmm_reference.py` (yamuk kuralı, birim testi) + **CI'da lme4::glmer nAGQ=11: 9/9** (β farkı ≤1,4e-6, loglik ≤2,4e-10; run 46548789269). `verify_threshold.R` **CI'da 62/62** (R 4.6.2). Yalnızca SENTETİK test Excel'i; gerçek veride R = proje ekibi (`docs/R_DOGRULAMA.md`).
- ReproLab paketi artık `expected_glmm.json` + `glmm_lme4.R` içerir (ekip kendi verisinde çalıştırabilir).
- **CI:** `.github/workflows/ci.yml` (birim + precache, R doğrulaması, 12 e2e matris). İlk koşuda 4 e2e CI'da zamanlama yarışı yüzünden düştü → test tarafı düzeltildi (Bütünlük: gezinme bitmeden yanlış dosya girdisi seçiliyordu → tüm e2e yüklemeleri Araştırma girdisine sabitlendi; a11y: animasyon ortasında kontrast; perf: önceki MC koşusu; PWA: ERR_ABORTED gezinme iptalleri).
- **Arayüz düzeltmeleri (ekran incelemesi):** ReproLab'da donmuş ikinci ilerleme iletisi; Bütünlük tablosunda sayı başlıkları; SchoolLab kural kutusu stili; GLMM uyum notu; mobilde dil düğmesinin EN yarısı kesiliyordu; mobilde Dinamikler ağı ayarların altındaydı (artık önce ağ; DOM sırası değişmedi → odak sırası görsel sıradan farklı, ERISILEBILIRLIK'te not).
- **Jüri belgeleri:** `docs/juri/SUNUM_10_DAKIKA.md`, `DEMO_90_SANIYE.md`, `OGRENCI_ALGORITMA_REHBERI.md`, `JURI_SORU_CEVAP.md` (48 soru; `[Ekip doldurur]` yerleri öğrenci katkısı/etik/gerçekleşen sayılar — uydurulmadı).
- Ekran görüntüleri (2×, test Excel'i): `/home/claude/shots/` (depoya girmez; kullanıcıya gönderildi).
- Birim **190/190**. Yerel e2e: Ana sayfa 21 · Araştırma 56 · Dinamikler 20 · Eşik 86 · Bütünlük 60 · ReproLab 101 · Davranış 197 · Okul 104 · Vitrin 113 · PWA 58 · Erişilebilirlik 135 · Performans 54 — hepsi 0 başarısız. **CI run 46553391118: 14/14 iş yeşil** (R: 62/62 + lme4 9/9).
- Açık: gerçek veride R karşılaştırması (ekip), v1.0.0 etiketi (kapı maddeleri), rc.1 etiketi push 403.

# (önceki)

## Durum
1–13 tamam ve push'landı (13: 792b402). **Adım 14 (son belgeler) ve 15 (v1.0.0 hazırlığı) yerelde tamam → `1.0.0-rc.1` aday sürümü** (commit 1de940d push'landı). Etiket `v1.0.0-rc.1` **yalnızca yerelde** var: etiket push'u HTTP 403 verdi (oturumun GitHub izni etiket oluşturmuyor olabilir; dolanılmadı). GitHub'da Releases → rc.1 etiketini 1de940d üzerinde elle oluşturmak ya da etiket iznini açmak gerekir. **Kararlı `v1.0.0` OLUŞTURULMADI:** `docs/SURUM_KONTROL_LISTESI.md`'deki zorunlu maddeler açık (R ile bağımsız doğrulama/GLMM yok; proje ekibi işleri; okul rehberlik uzmanı incelemesi; lisans kararı). GitHub: `bilsemcode/dkk-nexus` (private), force yok, eski depoya dokunulmaz.
Birim **183/183**; Chrome e2e: Dynamics 20 · Araştırma 56 · Ana sayfa 21 · Eşik 83 · Bütünlük 60 · ReproLab 100 · Davranış 197 · SchoolLab 104 · Vitrin 113 · PWA 58 · Erişilebilirlik 135; performans 54 ölçüm.

## Adım 14–15 (özet)
- Belgeler: KULLANIM_KILAVUZU, ALGORITMALAR (kod açıklamalarından), SISTEM_MIMARISI (güncel), GELISTIRME_YOL_HARITASI/ROADMAP (güncel), README (yeniden), SURUM_KONTROL_LISTESI (v1.0.0 kapısı).
- Sürüm `1.0.0-rc.1`; v1.0.0 etiketi yalnızca zorunlu maddeler kapanınca.
- **Kullanıcıya bırakılanlar:** R ortamında `verify_threshold.R` ve GLMM; rapor/yapay zekâ beyanı ve veri kaynağı doğrulaması (proje ekibi); uzman incelemesi; lisans; public yapma/canlı yayın (ayrı onay).

## Adım 13 (özet) — ayrıntı: docs/ERISILEBILIRLIK.md, docs/PERFORMANS.md
- **Erişilebilirlik:** axe yok (çevrimdışı) → `tools/e2e/a11y_audit.js` (WCAG 2.2 AA'nın otomatikleştirilebilir kısmı: dil, başlık sırası, landmark, ad, kontrast 1.4.3, hedef boyutu 2.5.8, id/aria, tablo adı) + `tools/e2e/a11y.e2e.py`: 9 rota × boş/veri yüklü × 1440/390, 6 Vitrin sahnesi, EN, gerçek Tab ile odak göstergesi/örtülme/tuzak, azaltılmış hareket, 320/640 px taşma.
- **Bulunup giderilen gerçek kusurlar:** kontrast belirteçleri; hedef boyutları; Dinamikler'de h1 yoktu; Okul rehberi başlık atlaması; grafik klavye alanında odak halkası yoktu (`outline:none`); ReproLab dosya girdisi adsız; **"İçeriğe geç" bağlantısı hash yönlendiriciyle çakışıp sayfayı siliyor ve odağı taşımıyordu** (ilk kontrolüm zayıftı, sıkılaştırıldı; `main` artık `tabindex=-1` + tıklamada programatik odak, rota korunur).
- **Performans:** Dinamikler n=200 (Monte Carlo 500/1000 Worker'da ≈0,6/1,1 s; oynatma 17 ms/kare) ve 200 katılımcı × 30 = 6.000 karar sentetik veri (yükleme+analiz 0,26 s; ReproLab 2,8 s), 1× ve 4× CPU. **Gerçek sorun bulundu ve giderildi:** Davranış (B=1000 bootstrap) ana iş parçacığını 0,9 s (4×'te 3,7 s) kilitliyordu → `src/modules/behavior/worker.js`; kare aralığı 33/200 ms. Algoritma değişmedi.
- **Sınırlar:** CDP CPU kısıtı Worker'lara uygulanmaz (4× Worker süreleri kısıtsızdır; tahmin ayrı yazıldı); başsız Chrome/2 çekirdek = gerçek cihaz kanıtı değil; ekran okuyucu denemesi yok; n=200 yorumu iki türlü sınandı (200 düğüm + 200 katılımcı); bütçeler cömert (gerileme dedektörü değil).
- Test-tarafı düzeltmeleri (şeffaflık): Vitrin ilk Tab durağı testi tıklama sonrası odak başlangıç noktası yüzünden yanlıştı (taze yüklemeyle yeniden yazıldı); perf harnesinin ilk sürümünde önbellek boyutu 0 KB çıkmıştı (ayrıştırma hatası; boş geçen kontrol sıkılaştırıldı).
- Regresyon: değişikliklerden sonra 10 e2e paketi + birim yeniden koşuldu; Davranış/PWA/ana sayfa/erişilebilirlik son değişikliklerden sonra tekrar koşuldu.

# (önceki — Adım 12)

## Durum
1–11 tamam ve push'landı (son push'lanan: 6134f93 PWA). Adım 12 (algoritma doğrulamaları) yerelde tamam, commit/push bekliyor. Sırada 13 (erişilebilirlik + n=200 performans), 14 (son belgeler), 15 (v1.0.0 hazırlığı). GitHub: `bilsemcode/dkk-nexus` (private), force yok, eski depoya dokunulmaz.
Birim **183/183**; Chrome e2e: Dynamics 20 · Araştırma 56 · Ana sayfa 21 · Eşik **83** · Bütünlük 60 · ReproLab 100 · Davranış 197 · SchoolLab 104 · Vitrin 113 · PWA 58.

## Adım 12 (özet) — ayrıntı: docs/DOGRULAMA.md
- Mevcut doğrulama katmanları envanterlendi (tekrar yapılmadı): K1 bilinen-cevaplı birim testleri, K2 bağımsız uygulamalar (scipy BFGS, ReproLab Python paketi 62 nicelik, e2e'lerde numpy/scipy/hashlib karşılaştırmaları).
- **Yeni (K3): simülasyonla kalibrasyon** — `verify/calibration.js` (belirlenimci, ~30 sn; araştırma verisi YOK): karar kuralı bilinen gerçekle sınandı (etki yok / logit-doğrusal / sıçrama × 20–240 katılımcı). **Bulgu:** az kümede (20–30 katılımcı) yanlış "doğrusallıktan sapma/kritik geçiş" oranı ≈%8–10 (nominal %5); 60'ta ≈%6; 120+ ≈%5–6. Güç: 20 katılımcıda ≈%65, 60'ta ≈%98. Eğim aralığı kapsaması %92–96.
- **Eşik ekranı az-küme uyarısı** (küme < 100): rakamlar `src/core/threshold/calibration-data.js` içinde sonuç dosyasından ÜRETİLİR (elle yazılmaz; testle güncelliği denetlenir); motor sonucu DEĞİŞMEZ. `analyzeThreshold` sonucuna `clusters` alanı eklendi (additif).
- Doğrulanmayanlar belgede açıkça: R/lme4/GLMM, R ile bootstrap, gerçek veri, Dynamics validasyonu, Chrome dışı tarayıcılar, okul metni uzman incelemesi.
- Küçük örneklem düzeltmesi (t/F referansı, CR2) UYGULANMADI ve denenmedi — gelecek iş (motorun çıktısını değiştireceğinden onay/regresyon gerektirir).

## DOĞRULANMAMIŞ / SINIRLAR
- Kalibrasyon yalnızca ölçülen tasarım için geçerlidir (koşul başına 6 tekrar, katılımcı SD 0,8, belirli efekt boyutları). Uyarıdaki rakamlar o tasarımın rakamlarıdır ve uyarı metni bunu söyler.
- Az-küme uyarısının nedeni (CR1'in az kümedeki davranışı) bu çalışmada ayrıca sınanmadı; yalnızca davranış ölçüldü.
- R ortamı yok → `verify_threshold.R` çalıştırılmadı; GLMM yok.

## Çalışan
`node tools/serve.js 8080`; `npm run calibrate` (kalibrasyonu yeniden üretir ve `calibration-data.js`'i yazar → ardından `npm run precache`); `npm run precache` (src/assets/sw değişince).

## Sıradaki iş
13) erişilebilirlik denetimi (klavye/odak/aria/kontrast, axe benzeri elle+otomatik) + n=200 tarayıcı performansı · 14) son belgeler · 15) v1.0.0 hazırlığı.

# (önceki durum — PWA/çevrimdışı tamamlandı, Adım 11)

## Durum
1–11. adımlar tamam; sırada 12 (algoritma doğrulamaları), 13 (erişilebilirlik + n=200 performans), 14 (son belgeler), 15 (v1.0.0 hazırlığı). GitHub: `bilsemcode/dkk-nexus` (private) `origin/main`; son push'lanan commit 30df65e (Vitrin). PWA değişiklikleri commit edilir/push'lanır (force yok; eski depoya dokunulmaz).
Birim **174/174**; Chrome e2e: Dynamics 20 · Araştırma 56 · Ana sayfa 21 · Eşik 76 · Bütünlük 60 · ReproLab 100 · Davranış 197 · SchoolLab 104 · Vitrin 113 · **PWA 58**.

## PWA/çevrimdışı (özet) — ayrıntı: docs/CEVRIMDISI.md
- `manifest.webmanifest` (göreli adresler, kurulabilir: Chrome kurulabilirlik denetimi temiz), simgeler (192/512/maskable/apple-touch), `sw.js` + otomatik üretilen `sw-precache.js` (`npm run precache`; 96 dosya; sürüm = içeriklerin ve sw.js'in SHA-256 özeti). Kayıt/durum/güncelleme/kurulum/temizleme: `src/app/pwa.js` (gezinme çubuğu altında durum bloğu, üst çubukta bağlantı yokken "Çevrimdışı" rozeti).
- Önbellekte YALNIZCA uygulama dosyaları; veri seti hiçbir zaman saklanmaz; POST/çapraz-kaynak/listede olmayan istekler ve eski sayfalar (deney/, arastirmaci/, mobil…) ele alınmaz. Test veri seti (`test-data/`) bilinçli olarak önbelleğe ALINMAZ → çevrimdışıyken "Test verisini yükle" anlaşılır ileti verir.
- Güncelleme kullanıcı onayıyla: yeni sürüm arka planda iner, "Yeni sürümü uygula"ya basılana kadar eski sürüm çalışır; veri seti yüklüyse bellekten silineceği uyarılır (vazgeç/yine de uygula). Uygulanınca eski önbellek silinir.
- Çevrimdışı e2e: 9 modülün hepsi, Dynamics Worker'ı, CSV yükleme + Eşik analizi + SHA-256 (çevrimiçi = çevrimdışı özet), şablon indirme, Vitrin; kopya sunucuda gerçek güncelleme akışı (v1→v2→v3); önbellek temizleme; `?sw=off`; TR/EN; 390 px.
- **E2E'nin bulduğu gerçek hatalar (düzeltildi):** (1) önbellek silindikten sonra işçi boş önbelleği yeniden yaratıyordu → `DISABLE` iletisi + `caches.has` koruması + iki aşamalı silme; (2) "Çevrimdışı" rozeti çevrimiçiyken de görünüyordu (`[hidden]` CSS'i ezmişti); (3) mobil çekmecede marka alt başlığı marka adının yanına akıyordu (`display: revert` yazar stilini siliyordu; önceden vardı, düzeltildi).

## DOĞRULANMAMIŞ / SINIRLAR
- Yalnızca Chrome'da (Playwright) denendi; Safari/Firefox/iOS elle sınanmadı. Kurulabilirlik denetimi test bağlamı gizli oturum olduğundan yalnızca `in-incognito` kalan hata olarak kabul edildi.
- Çevrimdışı kurulum https veya localhost ister; GitHub Pages yayını yapılmadı (alt dizin davranışı birim testle sınandı, canlıda denenmedi).
- Model/analiz motorlarının R ile bağımsız doğrulaması ve GLMM hâlâ yok; SchoolLab/Vitrin okul metinleri uzman incelemesi bekliyor; erişilebilirlik denetimi (axe benzeri) ve n=200 tarayıcı performansı adım 13.

## Çalışan
`node tools/serve.js 8080` → `#/` · `#/research` · `#/dynamics` · `#/threshold` · `#/integrity` · `#/repro` · `#/behavior` · `#/school` · `#/showcase`. Dosya değiştirince: `npm run precache`.

## Sıradaki iş
12) algoritma doğrulamaları (R yok → "doğrulanmadı" etiketi; Python bağımsız referans varsa genişlet) · 13) erişilebilirlik + n=200 performans · 14) son belgeler · 15) v1.0.0 hazırlığı.

# (önceki durum — Showcase tamamlandı; GitHub bağlandı)

## Durum
Sıranın 1–10. adımları tamam: Dynamics, marka ana sayfası, Araştırma Merkezi, veri yükleme, Eşik, Bütünlük, ReproLab, Davranış, SchoolLab ve **Vitrin/Showcase** (`#/showcase`, 'active'). Birim **156/156**; Chrome e2e: Dynamics 20 · Araştırma 56 · Ana sayfa 21 · Eşik 76 · Bütünlük 60 · ReproLab 100 · Davranış 197 · SchoolLab 104 · **Vitrin 113** denetim.
**GitHub:** `bilsemcode/dkk-nexus` (private) erişimi sağlandı; yerel geçmiş (0ea57df'e kadar 9 commit) force OLMADAN yalnızca bu depoya push edildi (`origin/main` doğrulandı). Eski depoya dokunulmadı. Sonraki her aşama commit + `git push origin main` (force yok).

## Vitrin (özet)
- 90 saniyelik, 6 sahneli jüri gösterimi: Soru (0:00) → Eşik modeli (0:12) → Örnek analiz (0:30) → Doğrulanabilirlik (0:54) → Okul (1:10) → Verinizle (1:20). Başlat (otomatik) ya da "Sahneleri elle gez"; oynat/duraklat, önceki/sonraki, tıklanabilir zaman çizelgesi, ←/→/Boşluk/f, A−/A+, tam ekran, TR/EN, 390–1920 px.
- **Araştırma deposunu kullanmaz, ağ isteği yapmaz** (kodda fetch/XHR/beacon/depolama yok: birim testi kaynağı tarar; e2e GET dışı/dış istek ve test verisi yüklüyken sahne metninin birebir aynı kaldığını doğrular). Kalıcı depolama yok. Rozet her zaman görünür: "Kurgusal örnek veri ve varsayımsal modeller · saha bulgusu yok".
- Her sayı o sayfada motorla hesaplanır: sahne 2 Dynamics eşik modeli (60 isimsiz düğüm, aynı kişi/ağ, yalnızca başlangıç destekçi sayısı değişir; 5→6 destekçi arasında yarıya ulaşma geçişi; 100 rastgele düzende ulaşma yüzdesi), sahne 3 **kurgusal** üç örnek veri (doğrusal artış / ani sıçrama / etki yok; 600 karar, 60 sanal katılımcı) Eşik motorundan geçer — yazılım "geçiş yok" da diyebilir —, sahne 4 SHA-256 (tek karar çevrilince özet değişir; geri al; aynı veri+tohumla birebir aynı sonuç), sahne 5 SchoolLab stratejileri, sahne 6 kendi verinizle + "henüz yapılmayanlar" (saha verisi yok, GLMM/R doğrulaması bekliyor, SchoolLab metinleri uzman incelemesi bekliyor).
- Sahne içi otomatik adımlar saat güdümlüdür; sahne ayarına dokunulunca gösterim duraklar ve kullanıcının ayarı ezilmez.
- **Dürüstlük önlemi:** gösterilen örnek tohumu "tipik okunuşu göstersin" diye sabit seçilmiştir (etki yok için 1. tohum şans eseri sapma verdiğinden 2.); arayüz bunu söyler ve "Aynı desenle 100 farklı veri üret" düğmesi karar dağılımını gösterir (ölçülen: doğrusal ≈%94, sıçrama ≈%86, etki yok ≈%79 beklenen karar; kalanlar şans eseri farklı çıkar). Birim testi bu oranların alt sınırını ve "%100 olmadığını" sabitler.

## DOĞRULANMAMIŞ / SİZİN ONAYINIZ GEREKEN
- Örnek veri desenleri (logit değerleri, katılımcı sapması 0,8, 60 kişi) ve model eşikleri VARSAYIMDIR; hiçbir veri setinden gelmez ve saha bulgusu iddia edilmez. Model/analiz motorları R ile bağımsız doğrulanmadı (R yok); GLMM yok.
- SchoolLab metinleri (sahne 5 dahil) uzman incelemesi bekler.
- Tarayıcıda çalışma süresi ölçümü yok (adım 13'te n=200 performans). Erişilebilirlik denetimi (axe benzeri) henüz yok; klavye/odak/aria elle ve e2e ile sınandı.

## Çalışan
`node tools/serve.js 8080` → `#/` · `#/research` · `#/dynamics` · `#/threshold` · `#/integrity` · `#/repro` · `#/behavior` · `#/school` · `#/showcase`.

## Sıradaki iş
11) PWA/çevrimdışı (service worker, manifest, çevrimdışı önbellek, kurulum) · 12) algoritma doğrulamaları (R yok → "doğrulanmadı" etiketi) · 13) erişilebilirlik + n=200 tarayıcı performans testleri · 14) son belgeler · 15) v1.0.0 hazırlığı.

# (önceki durum — SchoolLab)

## Durum
Geliştirme sırasının 1–9. adımları tamam: Dynamics, marka ana sayfası, Araştırma Merkezi, bağımsız veri yükleme, Eşik Analizi, Bütünlük, ReproLab, Davranış ve **SchoolLab** (`#/school`, durum 'active'). Birim testleri **144/144**; Chrome e2e: Dynamics 20 · Araştırma 56 · Ana sayfa 21 · Eşik 76 · Bütünlük 60 · ReproLab 100 · Davranış 197 · **SchoolLab 104** denetim.

## SchoolLab (özet)
- Akıllı tahtaya uygun sınıf etkinliği; **araştırma deposunu (store) hiç kullanmaz**: veri okumaz/yazmaz, veriyle birleştirilemez. Beş adım: Senaryo → Sınıf nabzı → Adımlar → Sessizlikten eyleme (model) → Güvenli adım planı. Tam ekran/sunum modu, 3 yazı boyutu (A−/A+), ←/→ ile adım, dokunma hedefleri ≥ 36 px (tahta boyutunda ≥ 45 px), TR/EN, mobil, yazdırma görünümü (yalnızca plan kartı).
- İçerik (`src/core/school/content.js`): 6 KURGUSAL senaryo (yalnızca "Kişi A–F"; gerçek kişi/olay/kullanıcı adı/bağlantı yok), 7 güvenli strateji (büyütme, özel destek, kanıtı sakla, platformda bildir, yetişkine anlat, birlikte hareket, güvenliyse açıktan sakin destek) + "hiçbir şey yapmam" (yalnızca sayımda), 6 "hemen yetişkin" kırmızı çizgisi, 5 kaçınılacak tepki, güvenlik kontrolü, öğretmen yönergesi. Kişi etiketi ("zorba/kurban/mağdur") ve risk puanı kavramı yoktur (birim testi alan adlarını ve metni tarar).
- Sınıf nabzı: her kişi TEK ilk adım seçer; öğretmen +/− ile sayar; yalnızca seçenek başına toplam tutulur (kimseyle eşleşmez), yalnızca oturum belleğinde (yenilemede silinir; localStorage/cookie/ağ yok). "Gizli sayım" (sonuç sonra açılır) ve tahmin–sayım karşılaştırması (yorum eklemez: "kim haklıydı" değil, sınıfın birbirini nasıl gördüğü).
- Model (`src/core/school/model.js`): Dynamics eşik modeli, 30 isimsiz düğüm, ayarlar: başlangıç destekçi sayısı (0–8), katılma eşiği (3 düzey), kim kimi görüyor (3 ağ). Tuvalde düğüm ipucu/bireysel bilgi YOK. Etiketli "model; gerçek sınıfı tahmin etmez; ayarlar varsayımdır, hiçbir veri setinden gelmez". Eşik yayılımı dar tutulur (ort − 3,5·sd > 0): ilk sürümde geniş yayılım 0 destekçide bile kendiliğinden yayılma yaratıyordu (yapaylık, düzeltildi ve testlendi). 100 rastgele düzende yarıya ulaşma sayısı ve destekçi sayısına göre 9 çubuk gösterilir.
- Plan: seçilen adımlar her zaman strateji sırasında; "güvendiğim yetişkin" yalnızca elle yazılacak boş çizgi (kaydedilmez); yardım hatları 112 / 155 / 156 / 183 (magdur.adalet.gov.tr ve aile.gov.tr) ve 141 (BTK İnternet Yardım Merkezi; AA/NTV/CNN Türk haberleri) kaynak ve kontrol tarihiyle, "resmî siteden doğrulayın" notuyla. Dışa aktarma: plan metni (.md), etkinlik özeti `dkk-nexus-school/1` (yalnızca toplamlar, `not_research_data: true`); Araştırma Merkezi bu JSON'u veri seti olarak REDDEDER (e2e'de doğrulandı).

## Bağımsız doğrulama (e2e)
`tools/e2e/school.e2e.py`: sayım/pay/tahmin farkı tıklama senaryosundan ayrı Python hesabı; içerik kaynak dosyadan Node ile okunup ekranla birebir; model ekranı Node'da çalıştırılan motorla (25 adım × 5 ayar, 100 düzende ulaşma, 9 çubuk) + bağımsız değişmezlerle (başlangıç = kaydırıcı, monotonluk, 0 destekçi → 0 piksel, tuval ekran görüntüsünden parlak piksel sayısı) karşılaştırılır. Ayrıca: **test verisi yüklüyken beş adımın metni veri yokken ile birebir aynı**, veri setinin SchoolLab kullanımından etkilenmediği, gizli sayım, senaryolar arası bağımsız sayım, modül değişiminde kalıcılık / yenilemede silinme, plan .md = `planText`, JSON içeriği, yazdırma görünümü, EN (Türkçe sızıntı yok), 390/1920 px, yazı boyutu/tam ekran/klavye, depolama yalnızca dil tercihi, GET dışı ağ isteği YOK, konsol temiz.

## SİZİN ONAYINIZ GEREKEN / DOĞRULANMAMIŞ
- **İçerik (senaryolar, strateji metinleri, kırmızı çizgiler, yönerge) bir okul rehberlik uzmanı/çocuk güvenliği uzmanı tarafından İNCELENMEMİŞTİR**; sınıfta kullanılmadan önce incelenmelidir. Modül hiçbir stratejinin işe yaradığını iddia etmez.
- Yardım hatları: 112/155/156/183 resmî kaynaklara dayanır; **141 için BTK sitesi açılamadı** (robots), yalnızca haber kaynakları var. Numaralar değişebilir; arayüz "resmî siteden doğrulayın" der.
- Model ekranı motorun Node'daki koşusuyla ve değişmezlerle sınandı; motorun kendisi bağımsız bir yeniden uygulamayla (R/Python) doğrulanmadı.
- 390 px'te sınıf nabzı grafiğinin x etiketleri kısaltılır (tablo görünümü tam adı verir). Erişilebilirlik denetimi (axe benzeri) henüz yok (adım 13).

## Çalışan
`node tools/serve.js 8080` → `#/` · `#/research` · `#/dynamics` · `#/threshold` · `#/integrity` · `#/repro` · `#/behavior` · `#/school`. Showcase hâlâ "Geliştirmede".

## Sıradaki iş (sıra)
10) Showcase · 11) PWA/çevrimdışı · 12) algoritma doğrulamaları (R yok → "doğrulanmadı") · 13) erişilebilirlik + n=200 performans · 14) son belgeler · 15) GitHub sürüm hazırlığı.

## Engeller
GitHub `bilsemcode/dkk-nexus` erişimi bekleniyor (yerel geliştirme sürüyor; yalnızca yeni depoya push edilecek). R yok → GLMM/lme4 ve `verify_threshold.R` doğrulaması ertelendi.

# (önceki durum — Davranış)

## Durum
Geliştirme sırasının 1–8. adımları tamam: Dynamics, marka ana sayfası, Araştırma Merkezi, bağımsız veri yükleme, Eşik Analizi, Bütünlük, ReproLab ve **Davranış** (`#/behavior`, durum 'active'). Birim testleri **130/130**; Chrome e2e: Dynamics 20 · Araştırma 56 · Ana sayfa 21 · Eşik 76 · Bütünlük 60 · ReproLab 100 · **Davranış 197** denetim.

## Davranış (özet)
- Yalnızca BETİMLEYİCİ: neden-sonuç iddiası, bireysel sınıflama, risk puanı yok; katılımcı kodu hiçbir yerde listelenmez ve dışa aktarmaya girmez. Veri yoksa boş durum (tablo/grafik/kutucuk/filtre yok). Her değer yüklenen satırlardan, filtre kapsamında hesaplanır; test verisinde "araştırma bulgusu değildir" uyarısı vardır.
- Çekirdek: `src/core/behavior/analyze.js` (`nexus-behavior/1`); Araştırma Merkezi ile ORTAK filtreler (sınıf/okul/cihaz/seçenek sırası/yarı); kapsam değişince 30 ms sonra yeniden hesaplanır, sayfalar arası geçişte sonuç korunur.
- Bölümler: karar kategorileri (küme-sağlam oran + %95 aralık; sınıf/cihaz/kuruma göre tablo), görünürlük farkı (iki karşılaştırma: uç 0/4–4/4 ve bant 0–1/4 – 3–4/4; havuzlanmış fark + doğrusallaştırılmış SE; katılımcı düzeyi ortalama, tohumlu yüzdelik bootstrap, işaret sayıları, histogram; **görünmez destek payı**), karar süreleri (log histogram 24 kutu, koşula/karara göre kutu grafiği, sunum sırasına göre ortanca ve kamusal oran, <1 sn / >120 sn / eksik işaretleri — kayıtlar DIŞLANMAZ), senaryo dağılımları (30 senaryo orman grafiği, sıralama, senaryolar arası fark sınaması), ısı haritaları (senaryo × koşul, karar × koşul, karar geçişleri + tekrar/beklenen tekrar), örüntüler (en sık karar, Shannon entropisi histogramı).
- **Yazılım tanımlıdır:** "görünürlük farkı" ve "görünmez destek payı" yazılımın kendi tanımlarıdır (ekranda ve dışa aktarmada açıkça belirtilir); ekip onayı bekler (bkz. DECISIONS D-20).
- Dışa aktarma: `dkk-nexus-behavior/1` (JSON; tanımlar, kapsam, uyarılar, sonuçlar) ve senaryo CSV'si; satır verisi ve katılımcı kodu yok.

## Bağımsız doğrulama (e2e)
`tools/e2e/behavior.e2e.py` + `tools/e2e/indep_behavior.py`: beklenenler test dosyasından openpyxl + numpy/scipy ile hesaplanır (kendi IRLS+CR1, Hotelling düzeltmesi, Mulberry32'nin birebir Python karşılığı ile aynı bootstrap çekimleri). Ekranda okunan sayılar (kutucuklar, kategori oranları ve aralıkları, iki görünürlük karşılaştırması, katılımcı düzeyi bootstrap aralığı, histogramlar, RT özetleri/kutu tabloları, 30 senaryo oranı, F ve p, ısı hücreleri, geçiş matrisi, entropi) tam veri, sınıf 9, sınıf 9 + ilk yarı ve filtre temizlenmiş durumlar için karşılaştırılır. Ayrıca: klavye/fare ipuçları, JSON/CSV içeriği ve katılımcı kodu sızıntısı yok, sayfalar arası kalıcılık, EN dili ve Türkçe sızıntı yok, 390 / 1920 px (taşma yok, dokunma hedefleri), kısmi veri (yalnızca 4 sütun → karar/süre bölümleri "yok" der, uydurma değer yok), veri kaldırılınca boş durum, dış ağ isteği YOK, konsol temiz.

## Bu bölümde bulunup düzeltilenler
- Senaryo bazlı Wald χ² küme sayısı azken tutucu değildi (simülasyonda %5 yerine ~%15 yanlış pozitif): **Hotelling tipi F düzeltmesi** uygulandı (aynı simülasyonda ~%4); ekran ve dışa aktarma hem düzeltilmiş F/p hem düzeltilmemiş χ²/p gösterir. F kuyruğu için `fsf` (düzenlenmiş eksik beta) eklendi ve scipy ile doğrulandı.
- Çubuk grafik etiketleri çakışıyordu → ≤8 kategoride iki satıra sarılır; ısı haritası/kutu grafiği/orman grafiği tablo görünümü ondalık biçimi (`tableFormat`).
- Düzen: kategori kartı yarım satırda tek kalıyor ve tablo kırpılıyordu → iki sütunlu bölme + devrik tablo.

## Çalışan
`node tools/serve.js 8080` → `#/` · `#/research` · `#/dynamics` · `#/threshold` · `#/integrity` · `#/repro` · `#/behavior`. SchoolLab/Showcase hâlâ "Geliştirmede".

## Sıradaki iş (sıra)
9) SchoolLab · 10) Showcase · 11) PWA/çevrimdışı · 12) algoritma doğrulamaları (R yok → "doğrulanmadı") · 13) erişilebilirlik + n=200 performans · 14) son belgeler · 15) GitHub sürüm hazırlığı.

## Engeller
GitHub `bilsemcode/dkk-nexus` erişimi bekleniyor (yerel geliştirme sürüyor; yalnızca yeni depoya push edilecek). R yok → GLMM/lme4 ve `verify_threshold.R` doğrulaması ertelendi.

# (önceki durum — ReproLab)

## Durum
Geliştirme sırasının 1–7. adımları tamam: Dynamics, marka ana sayfası, Araştırma Merkezi, bağımsız veri yükleme, Eşik Analizi, Bütünlük ve **ReproLab** (`#/repro`, durum 'active'). Birim testleri **107/107**; Chrome e2e: Dynamics 20, Araştırma 56, Ana sayfa 21, Eşik 76, Bütünlük 60, **ReproLab 100**. Hepsi geçti.

## ReproLab (özet)
- Yeni analiz KURMAZ: Eşik Analizi sonucunu (`store.analysis.scoped.threshold`) ve yüklenen satırları alır; sonuçları farklı yollarla yeniden üretir, duyarlılığını ölçer, bağımsız doğrulama için paket üretir. Veri yoksa yalnızca boş durum (örnek sonuç yok). Analiz, sayfa açılınca/ana analiz bitince kendiliğinden başlar; Durdur ile durdurulursa veri/ayar değişmedikçe kendiliğinden yeniden başlamaz.
- **Yeniden üretim kontrolleri (6):** kayıtlı sonuçla aynı girdi, yeniden çalıştırma, satır sırası karıştırma, yalnızca analiz sütunları, CSV gidiş-dönüş, tohum bağımsızlığı. Karşılaştırma toleransı `{rel:1e-6, abs:1e-9, p_rel:1e-4, p_abs:1e-12}`; sonuç özeti = kanonik JSON'un (9 anlamlı basamak) SHA-256'sı.
- **Uygulama içi ikinci hesaplama (62 nicelik):** hücre-toplamlı Newton çözücü + kendi Gauss eleme/Holm kodu; ana hesapla karşılaştırır. Ekranda açıkça "R veya Python doğrulaması değildir".
- **Duyarlılık:** 20 tohum, B ızgarası (100–4000), 15 senaryo (bayraklı katılımcılar çıkarılır / bayrak türüne göre, RT %1 ve %5 kırpma, ilk/ikinci yarı, sınıf/okul/cihaz/seçenek sırası çıkarma), tek katılımcı çıkarma (jackknife), 100 bölünmüş-yarı. Orman grafiği (tablo görünümlü). "Kararlılık doğruluğu kanıtlamaz" ve "kodlar silme önerisi değildir" notları ekranda.
- **Doğrulama paketi (zip):** README (TR+EN), `analysis_input.csv` (3 sütun), beklenen sonuçlar/nicelikler/künye, tarif, `verify_threshold.py` (Python 3 + numpy + scipy gerekir; uygulama koduna bağımlı değildir), `verify_threshold.R`. **Python betiği burada gerçekten çalıştırıldı: 62/62.** **R betiği ÇALIŞTIRILAMADI (R yok) → "doğrulanmadı".** Rapor yüklenince uygulama `actual` değerlerini kendisi yeniden karşılaştırır ("geçti" beyanına güvenmez), rapor `results_digest` + girdi SHA-256 ile analize bağlanır; başka analize ait rapor "bağlı değil" olur.
- **Tarif içe/dışa aktarma** (`dkk-nexus-recipe/1`): veri satırı/katılımcı kodu içermez; içe aktarılan tarif veri/ayar/filtre/sürüm/özet ve niceliklerle karşılaştırılır. Dışa aktarma `dkk-nexus-repro/1`.
- **GLMM: Uygulanmadı** (ekranda da öyle yazar). R/lme4 doğrulaması ertelendi.

## Bağımsız doğrulama (e2e)
`tools/e2e/repro.e2e.py` + `tools/e2e/indep_repro.py`: beklenenler dosyadan openpyxl + numpy/scipy ile hesaplanır; **Mulberry32'nin birebir uint32 Python karşılığı** sayesinde 20 tohumlu bootstrap uçları, B ızgarası genişlikleri ve 100 bölünmüş-yarı **uygulamayla aynı çekimlerle** karşılaştırılır; 15 senaryonun eğim/%95 aralık/p/doğrusallık p/sonuç türü, jackknife (aralık, SE, ilk 5 etkili katılımcı) bağımsız; SHA-256 hashlib; paket indirilip içindeki Python betiği çalıştırılır ve raporu geri yüklenir (geçti / kurcalanmış → "Fark var" / başka analiz → "bağlı değil"); filtreli kapsam (sınıf 9), B=500·tohum 99, durdur/yeniden çalıştır, sayfalar arası kalıcılık, EN, 390/1920 px taşma ve dokunma hedefi, dış istek ve konsol temizliği, veri kaldırılınca boş durum.

## Bu bölümde bulunup düzeltilenler
- Durdur düğmesi analizi bitiriyor ama sayfa kendiliğinden yeniden başlatıyordu → `R.stopped` işareti.
- Bootstrap, katılımcı sırasına bağlıydı → katılımcılar kodla sıralanır (satır sırası değişse de aynı sonuç); `ANALYSIS_VERSION` = `nexus-analysis/1.1`.
- `<summary>` dokunma hedefi < 30 px → 36 px.
- Ayrışmış veride (tüm yanıtlar 1) "satır sırası" kontrolü kayan nokta kararsızlığıyla başarısız olur; bu dürüstçe gösterilir, ekranda "ayrışma" uyarısı çıkar.

## Çalışan
`node tools/serve.js 8080` → `#/` · `#/research` · `#/dynamics` · `#/threshold` · `#/integrity` · `#/repro`. Davranış/Okul/Vitrin hâlâ "Geliştirmede".

## Sıradaki iş (sıra)
8) Behavior · 9) SchoolLab · 10) Showcase · 11) PWA/çevrimdışı · 12) algoritma doğrulamaları (R yok → "doğrulanmadı") · 13) erişilebilirlik + n=200 performans · 14) son belgeler · 15) GitHub sürüm hazırlığı.

## Engeller
GitHub `bilsemcode/dkk-nexus` erişimi bekleniyor (yerel geliştirme sürüyor; yalnızca yeni depoya push edilecek). R yok → GLMM/lme4 ve `verify_threshold.R` doğrulaması ertelendi.

# (önceki durum — Bütünlük arayüzü)

## Durum
Geliştirme sırasının 1–6. adımları tamam: Dynamics, marka ana sayfası, Araştırma Merkezi, bağımsız veri yükleme, Eşik Analizi arayüzü, **Bütünlük (Integrity) arayüzü** (`#/integrity`, durum 'active'). Birim testleri 87/87; Chrome e2e: Dynamics 20, Araştırma 56, Ana sayfa 21, Eşik 76, **Bütünlük 60** denetim.
## Bütünlük (özet)
- Yeni denetim ÜRETMEZ: `store.analysis.integrity` + `manifest` ve yükleme sırasındaki doğrulama sonucunu (Araştırma durumundaki `S.res`) sunar; sunum türevleri `src/core/integrity/present.js` (saf, testli). Metinler Araştırma dizgelerini (`res.flag.*`, `res.ch.*`, `res.field.*`) yeniden kullanır.
- Veri yoksa boş durum (künye/bayrak/örnek yok). Veri varsa: özet şeridi (kanal, analiz edilen, ayrı tutulan, bayrak, SİLİNEN = 0), kaynak/kanal tablosu + kanal çubuğu, **saha analizi kapısı** (açık/kapalı + neden; `assertFieldAnalysisAllowed` ile aynı karar, birim testli), kaynak beyanı (salt okunur; düzenleme Araştırma Merkezi'nde).
- Şema ve doğrulama: 15 alanın eşleme tablosu (zorunlu/isteğe bağlı, dosyadaki sütun, otomatik/takma ad/elle), okunan/geçerli/ayrı tutulan/yinelenen, ayrı tutma nedenleri (12 tür, dil-bağımsız anahtar).
- SHA-256 künyesi: özet, algoritma, kanonik sütunlar, gözlem/katılımcı, kanal, sürüm; kopyala; künyeyi indir (`dkk-nexus-manifest/1`); **yeniden hesapla ve karşılaştır**; **başka künye/sonuç dosyasıyla karşılaştır** (yerel, ≤5 MB; parse/no_manifest/bad_hash/bad_columns hataları anlaşılır). "SHA-256 yalnızca dosya bütünlüğünü gösterir" uyarısı görünür.
- Kalite bayrakları (hata→uyarı→inceleme; renk + metin etiketi), betimsel kontroller (seçenek sırası dengesi, sıra etkisi), bayrak türüne göre katılımcı grafiği (tablo görünümlü), **katılımcı inceleme listesi** (arama, tür süzgeci, CSV; "silme listesi değildir"; ilk 100 gösterilir), izin kapsamı tablosu (kapsam içinde/dışı/doğrulanamadı/kurum kodu yok), "neyi kanıtlar, neyi kanıtlamaz" bölümü.
## Bağımsız doğrulama (e2e)
`tools/e2e/integrity.e2e.py`: beklenenler dosyadan openpyxl+hashlib+math ile hesaplanır: **SHA-256 (kanonik metin) uygulamayla birebir aynı** (hem test xlsx'i hem etiketsiz CSV için), 240 katılımcıdan protokol eşikleriyle bayraklı 7 katılımcı (hepsi "düşük çeşitlilik") ve türleri, kanal sayıları, kurum tablosu, eşleme. Ayrıca künye indir→karşılaştır (eşleşir), tek karakter bozulmuş künye (eşleşmez), hatalı/5 MB üstü dosyalar, Araştırma sonuç dosyasındaki künye, izinli kod tanımlayınca bayrağın kalkması, CSV'de ayrı tutulan satırlar ve nedenleri, EN/TR, veri kaldırma, 390/1920 px, ağ ve konsol.
## Çalışan
`node tools/serve.js 8080` → `#/` · `#/research` · `#/dynamics` · `#/threshold` · `#/integrity`. Davranış/Tekrarlanabilirlik/Okul/Vitrin hâlâ "Geliştirmede".
## Sıradaki iş (sıra)
7) ReproLab · 8) Behavior · 9) SchoolLab · 10) Showcase · 11) PWA/çevrimdışı · 12) algoritma doğrulamaları (R yoksa "doğrulanmadı") · 13) erişilebilirlik + n=200 performans · 14) son belgeler · 15) GitHub sürüm hazırlığı.
## Engeller
GitHub `bilsemcode/dkk-nexus` erişimi bekleniyor (yerel geliştirme sürüyor; yalnızca yeni depoya push edilecek). R yok → GLMM/lme4 doğrulaması ertelendi.

# (önceki durum — Eşik Analizi arayüzü)

## Durum
Geliştirme sırasının 1–5. adımları tamam: Dynamics, marka ana sayfası, Araştırma Merkezi, bağımsız veri yükleme, **Eşik Analizi arayüzü** (`#/threshold`, durum 'active'). Birim testleri 79/79; Chrome e2e: Dynamics 20, Araştırma 56, Ana sayfa 21, **Eşik 76** denetim.
## Eşik Analizi (özet)
- Yeni istatistik HESAPLAMAZ: `store.analysis.scoped.threshold` alanını sunar; model uyum eğrileri yalnızca o alandaki katsayılardan türetilir (`src/core/threshold/present.js`, saf ve testli).
- Veri yoksa: boş durum kartı (örnek/sahte sonuç yok; veri gelince görünecekler listesi + Araştırma Merkezi bağlantısı). Analiz sürerken "çalışıyor"; filtre değişince önceki sonuç "güncelleniyor" şeridiyle kalır.
- Sonuç kartı: karar metni (TR/EN; "Mevcut veriler belirgin bir kritik geçiş örüntüsünü desteklememektedir." birebir), karar kuralının dayandığı sınamalar (logit doğrusallıktan sapma χ²/p, doğrusal eğim, savunucu başına odds oranı + %95 aralık).
- Gözlenen oran + doğrusal uyum + seçilebilir model eğrisi (ikinci derece, kırılma k>1/2/3; kesikli çizgi = renk tek başına anlam taşımaz) + %95 küme-bootstrap bandı; tablo görünümü; klavye ile ipucu.
- Model karşılaştırması (AIC/BIC/Δ, "yalnızca betimsel" notu, yakınsama/ayrışma durumu), ardışık geçişler (logit farkı, ham+Holm p, gözlenen fark, bootstrap aralığı, Cohen h), bootstrap "en büyük artış" kararlılığı (gerçek eşik olasılığı DEĞİL notu), koşul hücreleri, yöntem açıklaması (5 başlık), sınırlılıklar (TR/EN), JSON dışa aktarma (`dkk-nexus-threshold/1`).
- Yetersiz veri (bir koşul <30 gözlem) → model/çıkarım/grafik kartları GÖSTERİLMEZ; yalnızca karar + hücre tablosu.
- Kanal kuralı korunur: test verisi → "Test modu" uyarısı; etiketsiz veri → "Veri kaynağı doğrulanmadı" uyarısı.
## Bağımsız doğrulama (e2e)
`tools/e2e/threshold.e2e.py`: ekrandaki sayılar motorla DEĞİL, dosyadaki bağımsız numpy/scipy uygulamasıyla (Newton lojistik, CR1, Wald, Holm, küme-bootstrap) karşılaştırılır: tam veri, 9. sınıf filtresi, sentetik sıçramalı CSV, ters etkili CSV (hepsinde 6 modelin LL/AIC/BIC, 4 geçiş, eğim/OR, χ²). Bootstrap aralıkları farklı RNG ile ±0,8 puan içinde. Eksik koşullu CSV, EN/TR, dışa aktarma, 390/1920 px, ağ/konsol da denetlenir. (Bu, Adım 12'nin "algoritma doğrulaması" için kısmi, Python tabanlı bağımsız kanıttır; R/lme4 değildir.)
## Çalışan
`node tools/serve.js 8080` → `#/` · `#/research` · `#/dynamics` · `#/threshold`. Davranış/Bütünlük/Tekrarlanabilirlik/Okul/Vitrin hâlâ "Geliştirmede" olarak açıkça işaretli.
## Sıradaki iş (sıra)
6) Integrity arayüzü · 7) ReproLab · 8) Behavior · 9) SchoolLab · 10) Showcase · 11) PWA/çevrimdışı · 12) algoritma doğrulamaları (R yoksa "doğrulanmadı") · 13) erişilebilirlik + n=200 performans · 14) son belgeler · 15) GitHub sürüm hazırlığı.
## Engeller
GitHub `bilsemcode/dkk-nexus` erişimi bekleniyor (yerel geliştirme sürüyor; yalnızca yeni depoya push edilecek). R yok → GLMM/lme4 doğrulaması ertelendi.

# (önceki durum — Marka ana sayfası + Araştırma Merkezi)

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

## 02.12.2026 — Deney yayında gerçek kayıt (Google Sheets)
- Kullanıcı onayıyla deney/ yayında araştırma ekibinin gizli Google E-Tablosuna yazar (`deploy/deney-sheets-endpoint.txt`, arka uç `apps-script/Code.gs`, setup + testSheets kullanıcı tarafından BAŞARILI çalıştırıldı).
- `?test=1` → yalnızca Test* sekmeleri (araştırmacı anahtarı gerekir). Canlı testler Apps Script isteklerini tarayıcıda karşılar; gerçek tabloya yazmaz. Sağlık yanıtı dkk-sheets-v2 doğrulandı.
- Adres dosyası silinirse yayın otomatik olarak önizleme/test kopyasına döner.

## 02.12.2026 — Deney 2 alternatif arayüz (/deney2/)
- `deney2/index.html` = `deney/index.html` + `deney2.css` + `deney2.js` (`node tools/build-deney2.mjs`; tests/deney2.test.js eşitliği ve aynı betiği denetler). /deney/ değişmedi.
- Yayında her zaman önizleme/test kopyası (gerçek tabloya yazmaz; ayrı yerel kuyruk anahtarı). Süre göstergesi yalnızca gösterim modunda.
- Ana menüdeki Deney bağlantısı değişmedi. Hangi tasarımın kullanılacağına ekip karar verecek.

## 02.12.2026 — Yeni tasarım gerçek kayıtta (kullanıcı kararı)
- Yayında deney/ ve deney2/ yeni tasarımla (deney2.css/js) ve aynı Google Sheets adresine gerçek kayıtla çalışır; eski tasarım yayından kalktı (kaynak motor deney/index.html değişmedi).
- Süre göstergesi gerçek kayıtta gizli (yalnızca ?demo=1). ?test=1 → Test* sekmeleri. Adres dosyası kaldırılırsa ikisi de önizleme/test kopyasına döner.
