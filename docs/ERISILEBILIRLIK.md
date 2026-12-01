# DKK NEXUS — Erişilebilirlik denetimi

Bu belge neyin otomatik denetlendiğini, hangi kusurların bulunup giderildiğini ve **neyin denetlenmediğini** anlatır. Otomatik denetim erişilebilirliği **kanıtlamaz**: ekran okuyucu ve gerçek kullanıcı denemesi yapılmamıştır.

## Yöntem
- **Araç:** `axe-core` bu (çevrimdışı) geliştirme ortamında yoktur; yerine `tools/e2e/a11y_audit.js` yazıldı. Sayfa içinde çalışır ve WCAG 2.2 AA'nın **otomatikleştirilebilen** bölümünü sınar: belge dili ve başlığı, landmark'lar ve atlama bağlantısı, başlık sırası, erişilebilir ad (düğme/bağlantı/girdi/grafik), görsel ve tuval alternatifi, benzersiz `id`, `aria-*` başvuruları, geçerli rol, `tabindex>0` yasağı, **kontrast (1.4.3)**, **hedef boyutu (2.5.8, 24 px)**, tablo adı.
- **Gerçek klavye:** `tools/e2e/a11y.e2e.py` her rotada gerçek `Tab` tuşuyla dolaşır: ilk durak "içeriğe geç" bağlantısı, her durakta **görünür odak göstergesi (2.4.7)**, odaklanan öğenin başka bir öğeyle örtülmemesi (2.4.11), klavye tuzağı yok (2.1.2), atlama bağlantısı odağı ana içeriğe taşır.
- **Kapsam:** 9 rota (ana sayfa, Araştırma, Dinamikler, Eşik, Bütünlük, ReproLab, Davranış, Okul, Vitrin) × boş durum / veri yüklü × 1440 ve 390 px; Vitrin'in 6 sahnesi; İngilizce arayüz; azaltılmış hareket; 320 px (1.4.10 yeniden akış) ve 640 px (≈%200 yakınlaştırma) yatay taşma.
- **Çalıştırma:** `node tools/serve.js 8080` açıkken `npm run e2e:a11y` (135 denetim; sonuç `SONUÇ: HEPSİ GEÇTİ`).

## Bulunup giderilen gerçek kusurlar
| Alan | Kusur | Düzeltme |
|---|---|---|
| Kontrast | `--text-3` ve `--crit` ile bazı açık zemin metinleri 4,5:1 altındaydı; test verisi rozetinin kalın metni; Bütünlük şeridinde bazı kanal renkleri üstünde yetersiz kontrast | Belirteç renkleri koyulaştırıldı; rozet ve şerit metinleri için koyu renk |
| Hedef boyutu | Özet (`summary`), onay kutuları, kaydırıcılar, ikon düğmeleri 24 px altındaydı | `min-height` 24–28 px, ikon düğme `flex:none` |
| **İçeriğe geç bağlantısı** | `href="#main"` hash yönlendiriciyle çakıştı: bağlantıya basınca adres `#main` oluyor, açık sayfa siliniyor ve odak ana içeriğe geçmiyordu (2.4.1 atlama bağlantısı fiilen çalışmıyordu; ilk denetimim bunu zayıf bir kontrolle kaçırmıştı) | Tıklamada varsayılan davranış iptal, `<main tabindex="-1">`'e programatik odak; adres ve sayfa korunur. 9 rotada Tab+Enter ile sınanır (odak `main` içinde, hash aynı, içerik silinmedi) |
| Başlıklar | Dinamikler'de `h1` yoktu; Okul rehberinde h1 → h3 atlaması | Ekran okuyucuya görünür `h1`; rehber başlıkları `h2` |
| Grafik klavye alanı | Grafik üzerindeki odaklanabilir alanın (`role=application`) **odak halkası yoktu** (yalnızca ipucu kutusu çıkıyordu) | `outline:none` kaldırıldı, `:focus-visible` halkası eklendi |
| ReproLab | Gizli dosya girdisinin erişilebilir adı yoktu (diğer modüllerdeki gibi `aria-hidden`; tetikleyen düğme adlı) | `aria-hidden="true"` |

## Kalan sınırlar (dürüst liste)
- **Ekran okuyucu** (NVDA/JAWS/VoiceOver/TalkBack) ile deneme yapılmadı. Grafiklerin metin karşılıkları (tablo görünümü, ipucu kutusu, `aria-label`) vardır ama okuma deneyimi sınanmadı.
- **Dinamikler'deki ağ çizimi** `canvas` üzerindedir; içeriğinin (düğüm sıralaması) metin eşdeğeri özet sayılar ve tablolardır, düğüm düğüm anlatım değildir.
- **Kontrast denetimi** degrade/görsel/canvas arka planlı metinleri atlar ve sayar (Dinamikler ağ paneli, Vitrin koyu sahneleri); bunlar elle gözden geçirilmiştir, otomatik kanıtı yoktur. Devre dışı denetimler atlanır (1.4.3 istisnası).
- **Kaydırıcı başparmağı** 18–20 px'tir; girdi kutusu 28 px'tir ve satırın etiketi tıklanabilir hedef olarak ek eşdeğerdir (2.5.8'in "eşdeğer" istisnası). Satır içi bağlantılar 2.5.8'den muaftır.
- **Odak sırası (mobil Dinamikler):** 760 px altında ağ çizimi görsel olarak ayarların üstüne alınır (CSS `order`); DOM ve klavye odak sırası değişmez (önce ayarlar). Bu, telefonda ilk ekranda simülasyonu göstermek için bilinçli bir ödünleşimdir (2.4.3 açısından not).
- **Tarayıcı:** yalnızca Chrome otomatik sınandı. Safari/Firefox/iOS elle sınanmalıdır.
- **Okul/Vitrin metinleri** okul rehberlik uzmanı incelemesini bekler; bu belge dil sadeliğini (3.1.5) değerlendirmez.
- **WCAG'ın otomatikleştirilemeyen ölçütleri** (anlamlı sıra, bağlam, hata önleme, bilişsel yük vb.) uzman incelemesi gerektirir.

## Geliştiriciler için
Yeni bir arayüz bileşeni eklerken: görünür metin kontrastı ≥ 4,5:1, etkileşimli öğe ≥ 24 px, her etkileşimli öğenin adı, `outline` kaldırılacaksa yerine görünür bir gösterge. `npm run e2e:a11y` bunları yakalar; yakalanmayanlar yukarıdaki sınırlardır.
