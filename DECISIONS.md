# DECISIONS
- **D-01** Yeni depo eski geçmişi taşımaz; HEAD anlık görüntüsü tek kök commit. Gerekçe: geçmişteki Supabase adresi/anahtarı ve olası veri izlerinin taşınmaması.
- **D-02** Framework değişikliği yok; çekirdek saf ES modülleri (bağımlılıksız).
- **D-03** Katılımcı/panel/sergi sayfalarındaki üretim uç noktaları `127.0.0.1:8787` mock'a çevrildi; Supabase anahtarı kaldırıldı. Deney mantığı/senaryo/şema DEĞİŞMEDİ.
- **D-04** Karar kuralı logit-doğrusallıktan sapma Wald testine bağlı (sigmoid yanılgısı; BILIMSEL_DENETIM §3).
- **D-05** `imported_final` ve kanıtsız `main` etiketi → `unverified`. `real_field` yalnızca `provenance.verified===true` ile.
- **D-06** Önce Integrity+Threshold çekirdeği, sonra arayüz.
- **D-07** Bu oturumda bağımsız doğrulama: Python/scipy (farklı algoritma). R/lme4 sonraya.
