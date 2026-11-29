# DECISIONS
- **D-01** Yeni depo eski geçmişi taşımaz; HEAD anlık görüntüsü tek kök commit. Gerekçe: geçmişteki Supabase adresi/anahtarı ve olası veri izlerinin taşınmaması.
- **D-02** Framework değişikliği yok; çekirdek saf ES modülleri (bağımlılıksız).
- **D-03** Katılımcı/panel/sergi sayfalarındaki üretim uç noktaları `127.0.0.1:8787` mock'a çevrildi; Supabase anahtarı kaldırıldı. Deney mantığı/senaryo/şema DEĞİŞMEDİ.
- **D-04** Karar kuralı logit-doğrusallıktan sapma Wald testine bağlı (sigmoid yanılgısı; BILIMSEL_DENETIM §3).
- **D-05** `imported_final` ve kanıtsız `main` etiketi → `unverified`. `real_field` yalnızca `provenance.verified===true` ile.
- **D-06** Önce Integrity+Threshold çekirdeği, sonra arayüz.
- **D-07** Bu oturumda bağımsız doğrulama: Python/scipy (farklı algoritma). R/lme4 sonraya.
- **D-08** Uygulama mimarisi: tek kabuklu, hash-yönlendirmeli SPA (`index.html` + `src/app`). Gerekçe: yüklenen veri seti tüm modüller arasında paylaşılır; tek Service Worker; yumuşak geçişler. Eski deney sayfası `deney/index.html` altına TAŞINDI (içeriği değişmedi); `mobil*` yönlendirmeleri ve `protokol` bağlantısı güncellendi.
- **D-09** Yazı tipleri: DM Sans (arayüz/sayılar) + Bitter (bilimsel açıklama metni), ikisi de OFL; sistemde mevcut olanlardan Latin+Türkçe alt-kümeye indirgenip `assets/fonts/` altına gömüldü (çevrimdışı; CDN yok). Lisans metinleri yanında.
- **D-10** Grafik renkleri dataviz doğrulayıcısından geçirildi (açık: `#2563EB,#D97706,#0D9488,#7C3AED,#DB2777,#65A30D`; koyu sahne `#0f2a2a` yüzeyi: `#3B82F6,#D9860B,#0FA596,#8B6CF0,#E04F96,#6BAE12`). Marka petrolü `#0F766E` kroma tabanını geçemediği için yalnızca arayüz kromunda kullanılır, grafik serisinde `#0D9488`.
- **D-11** Dynamics animasyonu motorun KAYDETTİĞİ durumları oynatır (ayrı görsel mantık yok); yerleşim yalnızca çizimdir. Monte Carlo Web Worker'da; iptal = işçiyi sonlandırma. Test fixture veri seti `test-data/` altında, panelde otomatik YÜKLENMEZ.

