# DKK NEXUS — 10 dakikalık jüri sunum senaryosu

**Amaç:** Jüriye projenin sorusunu, deney tasarımını ve bu tasarımı dürüstçe analiz eden yazılımı çalışır hâlde göstermek.
**Kural:** Bu senaryoda **hiçbir araştırma sonucu söylenmez.** Saha verisinin doğrulanması proje ekibinin ayrı işidir; ekranda yalnızca **sentetik test verisi** (Test modu) kullanılır ve bu her seferinde söylenir. "Dünyada ilk / Türkiye'de tek" gibi ifadeler kullanılmaz.

**Hazırlık (sunumdan önce, 5 dk):** Uygulamayı açın (çevrimdışı da çalışır) → Araştırma Merkezi → "Test verisini yükle" → Eşik ve ReproLab sayfalarını bir kez açıp hesapların bitmesini bekleyin (önbelleğe alınır) → Ana sayfaya dönün. Akıllı tahtada tarayıcıyı tam ekran yapın. Yedek: `docs/` altındaki ekran görüntüleri.

| Süre | Bölüm | Ekran | Konuşan |
|---|---|---|---|
| 0:00–1:00 | Soru | Ana sayfa | Öğrenci 1 |
| 1:00–2:30 | Deney tasarımı | Ana sayfa → "Nasıl çalışır" | Öğrenci 2 |
| 2:30–4:30 | Veriyi yükleme ve bütünlük | Araştırma Merkezi → Bütünlük | Öğrenci 1 |
| 4:30–6:30 | Kritik geçiş sorusu | Eşik analizi | Öğrenci 2 |
| 6:30–7:30 | Tekrarlanabilirlik | ReproLab | Öğrenci 1 |
| 7:30–9:00 | Simülasyon ve okul | Dinamikler → Okul laboratuvarı | Öğrenci 2 |
| 9:00–10:00 | Sınırlılıklar ve kapanış | Vitrin son sahne / Ana sayfa | İkisi |

## 0:00–1:00 · Soru
**Ekran:** Ana sayfa (ağ animasyonu).
**Söylenecek (örnek):** "Çevrimiçi bir zorbalık anını görenlerin çoğu sessiz kalır. Bizim sorumuz şu: Bir kişinin açıkça karşı çıkması için, onun gibi davranan kaç kişiyi görmesi gerekir? Görünür savunucu sayısı arttıkça kamusal karşı çıkma düzgün mü artar, yoksa bir noktada ani bir sıçrama, yani 'kritik kütle' mi oluşur?"
**Dikkat:** "Kritik kütle vardır" demeyin; bunun sınanacak bir soru olduğunu vurgulayın.

## 1:00–2:30 · Deney tasarımı
**Ekran:** Ana sayfadaki üç adım.
**Söylenecek:** "Katılımcı 30 kurgusal senaryo görür. Her senaryoda dört akrandan 0, 1, 2, 3 ya da 4'ünün açıkça savunduğunu görür; bu beş koşuldur. Katılımcı dört seçenekten birini seçer: saldırgana destek, sessiz kalma, özel destek ya da kamusal karşı çıkma. Karar süresi de ölçülür. Planlanan örneklem 240 katılımcı ve 7.200 karardır; bu planlanan sayıdır, gerçekleşen sayıyı proje ekibi ayrıca raporlayacak."
**Dikkat:** Planlanan ve gerçekleşen sayıları karıştırmayın.

## 2:30–4:30 · Veriyi yükleme ve bütünlük
**Ekran:** Araştırma Merkezi (sayaçlar, "Test modu" rozeti) → Bütünlük.
**Söylenecek:** "DKK NEXUS kendi içinde hiçbir veri taşımaz: açılışta sıfır katılımcı görünür. Araştırmacı Excel, CSV ya da JSON dosyasını sürükler; sütunlar otomatik eşlenir, hatalı ve yinelenen kayıtlar **silinmez**, nedenleriyle ayrılır. Şu an gördüğünüz veri yazılımı sınamak için üretilmiş **sentetik test verisidir**; bilimsel bulgu değildir. Bütünlük sayfası verinin kaynağını ayırır: test verisi hiçbir zaman saha verisiyle birleşmez. Dosyanın SHA-256 parmak izi, tek bir hücre değişse bile fark edilmesini sağlar. Ama bu yalnızca dosyanın değişmediğini gösterir; verinin gerçek kişilerden geldiğini kanıtlamaz."
**Göster:** "Saha analizi kapısı: Geçmez" kutusu; "Silinen kayıt: 0".

## 4:30–6:30 · Kritik geçiş sorusu
**Ekran:** Eşik analizi → Sonuç kutusu → model eğrileri → GLMM kartı.
**Söylenecek:** "Sıçramayı gözle aramak yanıltıcıdır: olasılık eğrisi zaten S biçimlidir, ortada en dik görünür. Bu yüzden kararı logit ölçeğinde doğrusallıktan sapma sınamasıyla veriyoruz. Aynı kişinin 30 kararı birbirinden bağımsız olmadığı için kişi düzeyinde küme-sağlam standart hata kullanıyoruz. Karar kuralı önceden yazılı: sapma anlamlı değilse ekran 'Mevcut veriler belirgin bir kritik geçiş örüntüsünü desteklememektedir' der. Beş ayrık koşul olduğu için '%62,5'te eşik var' gibi sürekli bir değer söyleyemeyiz. Alttaki karma etkili model ikinci bir bakış: aynı soruyu kişiye özgü rastgele kesişimle sınar ve sonucu R'daki lme4 paketiyle sentetik test verisinde aynı çıkar."
**Dikkat:** Ekrandaki sonuç sentetik veriye aittir; "bizim bulgumuz" demeyin.

## 6:30–7:30 · Tekrarlanabilirlik
**Ekran:** ReproLab özet kutuları ("6/6 kontrol", "62/62 nicelik").
**Söylenecek:** "Bir başkası aynı veriyle aynı sonuca ulaşabilmeli. ReproLab analizi yeniden üretir, ikinci bir hesapla karşılaştırır, tohum ve bootstrap sayısını değiştirip kararın değişip değişmediğine bakar. Ayrıca Python ve R betikleri içeren bir doğrulama paketi üretir; R betiği bağımsız olarak 62 niceliğin hepsini aynı bulur. Bu, sonucun doğru olduğunu değil, hesabın tekrarlanabilir olduğunu gösterir."

## 7:30–9:00 · Simülasyon ve okul
**Ekran:** Dinamikler (Oynat; isterseniz "Yan yana karşılaştır") → Okul laboratuvarı (1. adım).
**Söylenecek:** "Deney bize 'dört kişilik bir grupta kaç savunucu' sorusunu yanıtlar. Bir okul ağında bunun nasıl yayılabileceğini görmek için bir ajan tabanlı simülasyon yaptık. Bu bir simülasyondur, açık varsayımlara dayanır, gerçek öğrencileri temsil etmez ve tahmin değildir. Okul laboratuvarı ise sınıfta tartışma için kurgusal senaryolar sunar; kimseye puan ya da etiket vermez."
**Göster:** Başlangıç savunucularının dağınık ve kümelenmiş olması farkını (strateji seçimiyle).

## 9:00–10:00 · Sınırlılıklar ve kapanış
**Ekran:** Vitrin → "Verinizle" sahnesi ya da Ana sayfa.
**Söylenecek:** "Neyi yapmadığımızı da söylemek istiyoruz: saha verisinin doğrulanması proje ekibinin ayrı işidir ve burada gösterilmedi; GLMM ve R doğrulamaları yalnızca sentetik test verisinde yapıldı; okul içerikleri bir rehberlik uzmanının incelemesini bekliyor; testler otomatik olarak yalnızca Chrome'da yapıldı. DKK NEXUS, kendi verisini getiren her araştırmacının aynı soruyu aynı titizlikle sınayabilmesi için yazıldı. Teşekkür ederiz."

## Yedek planlar
- **İnternet yok:** Uygulama ilk açılıştan sonra çevrimdışı çalışır (alt köşede "Çevrimdışı hazır").
- **Hesap uzun sürerse:** ReproLab birkaç saniye sürer; önceden açılırsa önbellekten gelir. Beklerken üstteki ilerleme şeridini gösterin.
- **Bilgisayar sorunu:** `docs/` altındaki ekran görüntüleri ve 90 saniyelik Vitrin (`docs/juri/DEMO_90_SANIYE.md`).
- **Zaman azalırsa:** 7:30–9:00 bölümünü atlayın, yalnızca Vitrin'in "Okul" sahnesini gösterin.
