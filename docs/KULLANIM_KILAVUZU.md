# DKK NEXUS — Kullanım kılavuzu (araştırmacı için)

> Ayrıntılı, görsel ve aranabilir kılavuz uygulamanın içindedir: sol menüde sürüm numarasının altındaki **Kullanım Kılavuzu** (`#/guide`; her modül başlığındaki **?** düğmesi ilgili bölümü açar). Bu belge kısa özettir.

DKK NEXUS, **sizin yüklediğiniz** deney verisini tarayıcınızda analiz eden bağımsız bir yazılımdır. Veri üretmez, hazır sonuç göstermez. Veriniz tarayıcıdan çıkmaz: hiçbir servise gönderilmez, sayfayı yenilediğinizde bellekten silinir.

## 1. İlk açılış
Araştırma Merkezi'nde sayaçlar **0 katılımcı · 0 karar · 0 oturum**, durum satırı **"Yüklenen veri seti: Yok"** ve **"Veri bekleniyor"** olarak görünür. Laboratuvar sayfaları (Eşik, Davranış, Bütünlük, ReproLab) veri yokken boş durum ekranı gösterir. Dinamikler, Okul ve Vitrin veri gerektirmez; varsayımsal ya da kurgusaldır ve öyle etiketlenir.

## 2. Veri yükleme (Araştırma Merkezi)
1. **Dosyayı sürükleyip bırakın** ya da seçin: `.xlsx`, CSV/TSV/TXT veya JSON (eski `.xls` desteklenmez; `.xlsx`/CSV olarak kaydedin). Birden çok sayfalı `.xlsx`'te sayfa seçilir.
2. **Önizleme ve sütun eşleştirme:** başlıklar otomatik eşlenir (kesin ya da takma ad eşleşmesi); eşlenemeyenleri açılır listeden elle eşleyin. Zorunlu: `participant_code`, `scenario_id`, `defender_count` (0–4) ve `decision` ya da `public_defend`. İsteğe bağlı sütunlar (sınıf düzeyi, kurum kodu, cihaz, sıra, seçenek sırası grubu, karar süresi `rt_ms`, oturum…) eşlenmezse ilgili filtre ve grafikler kısıtlanır.
3. **Doğrulama:** geçersiz ve yinelenen kayıtlar **silinmez**; nedenleriyle listelenir ve analiz dışında tutulur.
4. **Boş şablon:** "CSV şablonu indir" / "JSON şablonu indir" ile beklenen sütunları görün.
5. **Veri setini değiştir / kaldır:** onay istenir; veri seti, filtreler ve ayarlar sıfırlanır, sayaçlar yeniden 0 olur.
6. **Kaynak beyanı:** veri varsayılan olarak **doğrulanmamış** (`unverified`) sayılır. Saha verisi olarak işaretlemek için kaynağı ve doğrulayanı kanıtla birlikte beyan etmeniz gerekir; yazılım bunu kendiliğinden doğrulamaz.
7. **Test verisi:** "Test verisini yükle" yazılımı denemek için hazırlanmış **sentetik** bir veri yükler ("Test modu"). Gerçek saha verisi değildir; sonuçları bilimsel bulgu değildir ve saha verisiyle birleşmez.

**Analiz ayarları** (Araştırma Merkezi): bootstrap tekrar sayısı (500/1000/2000/5000) ve rastgele tohum; anlamlılık düzeyi α = 0,05 sabittir. Aynı veri ve aynı tohumla sonuç aynıdır.

Yükleme bitince bütünlük denetimi ve kritik geçiş analizi **otomatik** çalışır. Sınıf, kurum vb. filtreler analizi daraltır (bütünlük denetimi her zaman tüm veriyi kapsar).

## 3. Laboratuvar sayfaları
- **Eşik:** beş koşulda (0/4–4/4) kamusal savunma oranları, model karşılaştırması, doğrusallıktan sapma sınaması, bootstrap bantları ve **karar cümlesi**. Sonuç önceden varsayılmaz; veri desteklemiyorsa "Mevcut veriler belirgin bir kritik geçiş örüntüsünü desteklememektedir." yazar. 100'den az katılımcıda az-küme uyarısı çıkar. Grafiklerde "Tablo görünümü" ile sayısal karşılığı görülür. Sonuç dışa aktarılabilir.
- **Bütünlük:** kanal etiketi, kalite bayrakları (kayıt silinmez; bayrak suçlama değildir), dosya **SHA-256 künyesi** (yalnızca dosya bütünlüğü), künye/kayıt listesi indirme ve başka bir künyeyle karşılaştırma.
- **ReproLab:** analiz tarifi, tekrarlanabilirlik kontrolleri ve duyarlılık analizleri, uygulama içi ikinci hesaplama, **doğrulama paketi** (Python/R betikleri; kendi ortamınızda çalıştırıp raporu geri yükleyebilirsiniz).
- **Davranış:** karar kategorileri, senaryo dağılımları, karar süreleri, görünürlük farkı ve toplulaştırılmış örüntüler; bireysel liste ya da etiket yoktur. Tanımlar yazılımın tanımlarıdır (bkz. `docs/ALGORITMALAR.md`); ekibinizin operasyonel tanımı farklıysa adlandırmayı ona göre yorumlayın.
- **Dinamikler:** varsayımsal ajan tabanlı simülasyon. Ağ türünü, düğüm sayısını (20–200), başlangıç savunucularını ve ajan kurallarını ayarlayın; Oynat/Duraklat ile ilerlemeyi izleyin; Monte Carlo tekrarlarıyla dağılımı görün; A/B karşılaştırması yapın; tam ekran sunum modu vardır. Veri yüklüyse **"Yüklenen veriden kalibre et"** seçilebilir (varsayımlar ekranda listelenir). Çıktı bulgu değil, simülasyondur.
- **Okul ve Vitrin:** kurgusal, veri gerektirmeyen eğitim ve sunum sayfaları (Vitrin 90 saniyelik otomatik gösterimdir; "Sahneleri elle gez" ile elle ilerletilir). Bireysel öğrenci puanı ya da etiketi üretmez.

## 4. Çıktıların yorumu (özet)
- Beş ayrık koşulla **sürekli eşik** (ör. "%62,5") söylenemez; görünür savunucu sayısı ile oranı ayrışmaz.
- AIC/BIC yalnızca betimseldir; bootstrap frekansı eşik ya da posterior olasılığı değildir; simülasyon bandı güven aralığı değildir.
- Karma etkili model (GLMM) Eşik ekranında ayrı bir **duyarlılık** kartıdır; karar cümlesi ona dayanmaz. R/lme4 karşılaştırması sentetik test verisinde yapıldı; kendi verinizde ReproLab paketindeki `glmm_lme4.R` ile yapabilirsiniz (`docs/R_DOGRULAMA.md`).
- Ayrıntı: `docs/ALGORITMALAR.md`, ölçülmüş sınırlar: `docs/DOGRULAMA.md`.

## 5. Çevrimdışı kullanım ve kurulum
İlk açılıştan sonra uygulama internetsiz çalışır (alt çubukta **Çevrimdışı hazır** görünür). Chrome/Edge'de "Uygulamayı yükle" ile kurulabilir; iOS Safari'de Paylaş → Ana Ekrana Ekle. Yeni sürüm kendiliğinden uygulanmaz: "Yeni sürümü uygula" düğmesine basılır (bellekteki veri seti silineceği uyarılır). Önbelleği temizlemek için "Çevrimdışı önbelleği temizle". Ayrıntı: `docs/CEVRIMDISI.md`.

## 6. Klavye ve erişilebilirlik
Tüm sayfalar klavyeyle gezilebilir; ilk `Tab` durağı "İçeriğe geç" bağlantısıdır. Grafiklerde odaklanıp ok tuşlarıyla noktalar arasında gezilir. Dil (TR/EN) üst çubuktan değiştirilir. Sınırlar için `docs/ERISILEBILIRLIK.md`.

## 7. Sorun giderme
- Bir dosya okunmuyorsa: biçimi (.xlsx/CSV/JSON) ve başlıkları kontrol edin; boş şablonla karşılaştırın.
- "Sütun eşlemesi gerekli": zorunlu üç sütunu ve karar sütununu elle eşleyin.
- Eski sürüm görünüyorsa: adresin sonuna `?sw=off` ekleyip bir kez açın.
- Büyük dosyada (binlerce satır) analiz birkaç saniye sürebilir; arayüz donmaz (hesap Worker'da yapılır). Ölçülen süreler: `docs/PERFORMANS.md`.
