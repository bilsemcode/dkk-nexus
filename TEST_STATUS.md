# TEST_STATUS (2026-11-30, ikinci bölüm)
Çalıştırma: `node --test tests/*.test.js` → **66 test, 66 geçti, 0 başarısız** (35 özgün + 17 Dynamics çekirdeği + 9 IO + 5 Dynamics arayüz mantığı).
Tarayıcı uçtan uca: `node tools/serve.js 8080` + `python3 -I tools/e2e/dynamics.e2e.py` (gerçek Chrome) → **21 denetim, 21 geçti**.
## Kapsam
- Özgün 35 test (lojistik/küme-sağlam/bootstrap/model karşılaştırma/izolasyon/mock): değişmedi, regresyon yok.
- Dynamics çekirdeği: ağ geçerliliği (5×5), Watts–Strogatz β=0, BA kenar/derece, ER ortalama derece, kümelenmiş oranlar, determinizm, tohum stratejileri ve iç içe sıralama, olasılık sınırları, YAYILMAYAN/GERİLEYEN senaryolar, eşzamanlı yol-zinciri, animasyon=motor durumu, MC bant sıralaması/iptal/ilerleme, 1.000 tekrar süresi (≈0,4 sn, n=100), ortak rastgele sayılar, geçersiz yapılandırma, kalibrasyon (izotonik, CDF), dışa aktarma.
- IO: kullanıcının xlsx test dosyası (7.200 satır, 3 sayfa) bağımsız okunur; otomatik eşleştirme 15/15; Test_Ozet ile birebir hücre sayıları; kanal `prepared_demo`; CSV/JSON; hatalı/yinelenen kayıt tespiti (silinmez); eksik sütun uyarısı; şablonlar.
- Dynamics arayüz mantığı: yerleşim determinizmi/sınırları, ön ayarlar (merkez/çevre aynı ağ+eşik), ön ayar çiftlerinin motorla davranışı.
- E2E (Chrome): ilk açılış boş durum (veri seti Yok), rozet, banner, MC sonucu, oynat/duraklat/adım/başa al, tuval değişimi, aynı tohum=aynı sonuç, A/B + ön ayar, JSON/CSV içerik, sunum modu, EN dili, tablo görünümü, dış ağ isteği YOK, konsol hatası YOK, mobilde yatay taşma YOK.
### Düzeltmeler (şeffaflık)
- xlsx okuyucu ilk sürümde `x:` ad alanı önekli dosyada sıfır sayfa buldu → önek-bağımsız yeniden yazıldı (test dosyasıyla doğrulandı).
- `addStrings` imza hatası (TR anahtarları İngilizceyle eziliyordu) → düzeltildi; TR/EN anahtar eşitliği denetlendi (144/144).
- Arayüz hataları e2e ile bulundu/düzeltildi: "null" metni, `.chart svg` kuralının ikonu 113 px yapması (mobil 9 px taşma), panel başlığı taşması.
### ÇalıştırılMAMIŞ / eksik
Çevrimdışı/PWA, erişilebilirlik denetimi (axe benzeri), n=200 performans ölçümü (tarayıcı), Research/Threshold/Integrity/Behavior/ReproLab/SchoolLab/Showcase arayüzleri, kalibrasyon yolunun arayüzde uçtan uca testi (veri yükleme görevi #5 ile), R/lme4 referansı, GLMM, CI.
