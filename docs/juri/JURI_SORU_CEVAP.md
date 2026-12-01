# DKK NEXUS — Jüri soruları ve cevapları (48 soru)

**Nasıl kullanılır:** Cevaplar ezberlenmek için değil, ne söyleyip ne söylemeyeceğinizi netleştirmek için yazıldı. Kendi cümlelerinizle söyleyin.
**Değişmez ilkeler:** Araştırma sonucu iddia edilmez (saha verisinin doğrulanması proje ekibinin ayrı işidir). Planlanan sayılar (240 katılımcı / 7.200 karar) gerçekleşen sayılarla karıştırılmaz. "Dünyada ilk / Türkiye'de tek" denmez. Bilinmeyen bir şey sorulursa "bilmiyoruz / sınamadık" denir.
`[Ekip doldurur]` işaretli yerler yalnızca proje ekibinin bildiği bilgilerdir; boş bırakılmamalı, uydurulmamalıdır.

---

## A. Araştırma sorusu ve tasarım (1–10)

**1. Projenin sorusu tam olarak nedir?**
Çevrimiçi bir zorbalık anında, görünür akran savunucularının sayısı arttıkça bir kişinin kamusal olarak karşı çıkma olasılığının nasıl değiştiğini; bu artışın düzgün mü olduğunu, yoksa belirli bir noktada ani bir sıçrama (kritik geçiş) mı gösterdiğini sınamak.

**2. "Dijital kritik kütle" ile neyi kastediyorsunuz?**
Belirli sayıda kişinin harekete geçmesinin diğerlerinin katılımını orantısız biçimde artırdığı durum. Bunu bir varsayım olarak değil, **sınanacak bir soru** olarak ele alıyoruz; yazılım veriler desteklemiyorsa bunu açıkça söyler.

**3. Deneyde katılımcı ne yapıyor?**
30 kurgusal senaryo görür. Her senaryoda dört akrandan 0, 1, 2, 3 ya da 4'ünün açıkça savunduğunu görür (beş koşul). Dört seçenekten birini seçer: saldırgana destek, sessiz kalma, özel destek, kamusal karşı çıkma. Karar süresi ölçülür.

**4. Neden tam olarak beş koşul?**
Dört kişilik bir akran grubunda görünür savunucu sayısının alabileceği tüm değerler (0–4). Bunun bedeli: sürekli bir eşik değeri tahmin edilemez ve "kaç kişi" ile "grubun yüzde kaçı" ayrışmaz. Bu sınırlılığı her sonuçla birlikte gösteriyoruz.

**5. Senaryoların ve seçeneklerin sırası etkiyi bozmaz mı?**
Seçenek sırası gruplara göre değiştirilir ve sıra etkisi ile yorgunluk Bütünlük ekranında betimsel olarak izlenir. Protokol (senaryolar, koşullar, seçenekler, sıralama) kullanıcı onayı olmadan değiştirilemez.

**6. Örneklem kaç kişi?**
Planlanan örneklem 240 katılımcı ve 7.200 karardır. Gerçekleşen sayıları ve veri kaynağının doğrulanmasını proje ekibi ayrıca raporlayacaktır. `[Ekip doldurur: gerçekleşen sayı ve doğrulama durumu]`

**7. Etik onay ve veli izni nasıl sağlandı?**
`[Ekip doldurur]` Yazılım tarafında: veri yalnızca araştırmacının tarayıcısında işlenir, hiçbir servise gönderilmez, depoya öğrenci düzeyinde veri girmez, bireysel öğrenci puanı ya da etiketi üretilmez.

**8. Senaryolar gerçek olaylardan mı alındı?**
Hayır. Senaryolar kurgusaldır; gerçek kişi, olay ya da öğrenci verisi içermez.

**9. Laboratuvar senaryosundaki karar gerçek hayattaki davranışı yansıtır mı?**
Tam olarak yansıtmaz; bu bir **dış geçerlilik** sınırlılığıdır. Senaryo yanıtı niyet ve eğilimi ölçer; gerçek bir olayda sosyal baskı ve risk farklı olabilir.

**10. Kontrol grubu var mı?**
0/4 koşulu (hiç görünür savunucu yok) referans düzeydir; her katılımcı tüm koşulları gördüğü için kişi içi bir karşılaştırma yapılır.

## B. İstatistik ve karar kuralı (11–24)

**11. Kritik geçişe nasıl karar veriyorsunuz?**
Logit ölçeğinde doğrusallıktan sapma sınamasıyla: beş koşulun logitlerinin ikinci farklarının birlikte sıfır olup olmadığı, kişi düzeyinde küme-sağlam Wald sınamasıyla (3 sd, α = 0,05) sınanır. Kural veriyi görmeden önce yazılmıştır ve tek bir yerde (koddaki `verdictKind`) tanımlıdır.

**12. Neden gözle en büyük artışa bakmıyorsunuz?**
Olasılık eğrisi S biçimlidir; tamamen düzgün bir etki bile ortada en dik görünür. Ham "en büyük artış" tek başına kanıt değildir.

**13. Neden logit ölçeği?**
Lojistik modelin doğal ölçeğidir; düzgün bir etki burada düz çizgidir ve sapma ölçülebilir hâle gelir.

**14. Aynı kişinin 30 kararı bağımsız değil; bunu nasıl ele aldınız?**
Ana analizde kişi düzeyinde küme-sağlam (CR1 sandviç) standart hatalar; bootstrap'te kişilerin yeniden örneklenmesi; ek olarak kişiye özgü rastgele kesişimli karma etkili model (GLMM).

**15. GLMM varken neden ana karar küme-sağlam analize dayanıyor?**
Karar kuralı önceden bu yöntemle tanımlandı; sonuç gördükten sonra yöntem değiştirmek uygun değildir. GLMM bir duyarlılık analizidir: iki yaklaşım aynı yöne işaret etmezse ekran bunu uyarı olarak gösterir.

**16. GLMM'yi nasıl hesaplıyorsunuz, doğru olduğunu nereden biliyorsunuz?**
Rastgele kesişimli lojistik model; marjinal olabilirlik uyarlamalı Gauss–Hermite kareleme (11 nokta) ile, parametreler BFGS ile bulunur. Sentetik test verisinde (a) farklı bir integral yöntemi kullanan bağımsız bir Python uygulamasıyla, (b) R'daki `lme4::glmer` (nAGQ = 11) ile karşılaştırıldı; tüm karşılaştırılan nicelikler tolerans içinde eşleşti. Gerçek veride R karşılaştırması ayrıca yapılmalıdır.

**17. p < 0,05 çıkarsa kritik kütle kanıtlanmış olur mu?**
Hayır. Doğrusallıktan sapma desteklenir; bu tek başına bir kritik kütle mekanizmasını ya da belirli bir eşik değerini kanıtlamaz.

**18. Sonuç anlamlı çıkmazsa proje başarısız mı?**
Hayır. "Mevcut veriler belirgin bir kritik geçiş örüntüsünü desteklememektedir" de bilimsel bir sonuçtur. Yazılım bu sonucu açıkça yazacak şekilde tasarlandı.

**19. AIC/BIC kullanıyor musunuz?**
Yalnızca betimsel olarak. Bu ölçüler bağımsız gözlem varsayar; tekrarlı ölçümde karar için kullanılmaz.

**20. Bootstrap ne işe yarıyor?**
Kişileri yerine koyarak 1.000 kez yeniden örnekleyip hücre oranlarının belirsizliğini gösterir. "Bootstrapların şu kadarında en büyük artış şu geçişte" bilgisi bir frekanstır; eşik ya da posterior olasılığı değildir.

**21. Çoklu karşılaştırma sorunu?**
Ardışık geçiş sınamalarında Holm düzeltmesi uygulanır. Karar ise tek bir önceden tanımlı sınamaya dayanır.

**22. Az katılımcıyla yöntem güvenilir mi?**
Simülasyonla ölçtük: gerçekte sıçrama yokken 20–30 katılımcıda kural yaklaşık %8–10 oranında "sapma var" diyebiliyor (beklenen %5). Bu yüzden 100'den az katılımcıda ekranda uyarı çıkar. Küçük örneklem düzeltmeleri (t/F, CR2) henüz uygulanmadı.

**23. Karar süreleri ne için kullanılıyor?**
Davranış ekranında betimsel olarak (dağılım, çok kısa/çok uzun süreler bayraklanır; kayıt silinmez). Ana karar kuralına girmez.

**24. "Görünürlük farkı" nedir?**
Yüksek görünürlük koşullarındaki kamusal karşı çıkma oranı eksi düşük görünürlük koşullarındaki oran (yüzde puan); iki tanım gösterilir (4/4 – 0/4 ve 3–4/4 – 0–1/4). Bu bir yazılım tanımıdır; ekibin operasyonel tanımı farklıysa ona göre yorumlanır.

## C. Yazılım, doğrulama ve güvenilirlik (25–34)

**25. DKK NEXUS nedir, bir anket uygulaması mı?**
Hayır. Araştırmacının yüklediği deney verisini analiz eden, tarayıcıda yerel çalışan bağımsız bir bilimsel yazılımdır. Veri üretmez; veri yoksa sıfır gösterir.

**26. Ekranda gördüğümüz sayılar sizin sonuçlarınız mı?**
Hayır. Sunumda yalnızca yazılımı sınamak için üretilmiş **sentetik test verisi** kullanıldı ("Test modu" rozeti). Bu sonuçlar bilimsel bulgu değildir.

**27. Yazılımın doğru hesapladığını nasıl biliyorsunuz?**
Üç katman: (1) cevabı bilinen birim testleri; (2) bağımsız uygulamalarla karşılaştırma (Python/scipy, temel R betiği 62/62 nicelik, GLMM için lme4); (3) gerçek cevabı bilinen simülasyonlarla kalibrasyon. Her değişiklikte birim ve tarayıcı testleri yeniden çalışır; GitHub Actions bunları otomatik çalıştırır.

**28. Kaç test var?**
190 birim testi ve 12 tarayıcı test paketi (yüzlerce kontrol). Sayılar `TEST_STATUS.md` içinde güncel tutulur. Testler otomatik olarak yalnızca Chrome'da yapıldı.

**29. Veri tarayıcıdan dışarı çıkıyor mu?**
Hayır. Hesaplar tarayıcıda yapılır; testler sayfanın kaynak sunucusu dışına istek yapılmadığını doğrular. Veri sayfa yenilenince bellekten silinir.

**30. Hatalı ya da şüpheli kayıtları ne yapıyorsunuz?**
Silmiyoruz; nedenleriyle bayraklayıp analiz dışında tutuyoruz ve sayılarını gösteriyoruz. Bir bayrak, katılımcının dürüst olmadığını kanıtlamaz.

**31. SHA-256 parmak izi neyi kanıtlar?**
Dosyanın değişmediğini. Verinin gerçek kişilerden toplandığını kanıtlamaz.

**32. Test verisi saha verisiyle karışabilir mi?**
Hayır. Test verisi her zaman "Test modu" ile işaretlenir; Bütünlük ekranındaki saha analizi kapısı test, simülasyon ya da doğrulanmamış veriyi saha bulgusu olarak geçirmez.

**33. Başka bir araştırmacı sonuçlarınızı tekrarlayabilir mi?**
Evet: ReproLab analiz tarifini (ayarlar, tohum, veri özeti) ve Python/R doğrulama paketini üretir. Aynı veri ve tohumla aynı sonuç elde edilir.

**34. İnternet olmadan çalışır mı?**
İlk açılıştan sonra evet (çevrimdışı önbellek). Akıllı tahtada ve telefonda kullanılabilecek şekilde tasarlandı; gerçek cihaz denemesi henüz yapılmadı.

## D. Simülasyon ve okul uygulaması (35–40)

**35. Dinamikler sayfası ne gösteriyor?**
Açık varsayımlara dayalı bir ajan tabanlı simülasyon: her kişinin bir eşiği var; yeterince komşusu savununca o da savunur. Ağ yapısı ve başlangıç savunucularının yeri değiştirilebilir.

**36. Simülasyon gerçek okulu tahmin eder mi?**
Hayır. Ajanlar gerçek öğrencileri temsil etmez; simülasyon bir varsayım deneyidir, tahmin değildir. Simülasyon bandı bir güven aralığı değildir.

**37. Simülasyonu deney verisiyle bağladınız mı?**
İsteğe bağlı bir kalibrasyon var: yüklenen verinin koşullu olasılıkları bir eşik dağılımına çevrilir. Varsayımları ekranda listelenir; dört kişilik statik senaryo olasılıkları zamansal geçiş olasılığı değildir.

**38. Okul laboratuvarı öğrencileri değerlendiriyor mu?**
Hayır. Kurgusal senaryolarla sınıf içi tartışma etkinliğidir; kimse puanlanmaz, etiketlenmez, sınıflandırılmaz. Deney verisinden bağımsızdır.

**39. Okul içerikleri uzman tarafından incelendi mi?**
Henüz hayır; okul rehberlik uzmanı incelemesi bekliyor. Yardım hattı bilgisi resmî kaynakla yeniden doğrulanmalıdır.

**40. Bu yazılım okullarda zorbalığı önler mi?**
Bunu iddia etmiyoruz. Tek başına bir önleme programı değildir; tartışma ve araştırma aracıdır.

## E. Yapay zekâ, ekip katkısı ve özgünlük (41–45)

**41. Yazılımı kim yazdı? Yapay zekâ kullandınız mı?**
Evet, kullandık ve bunu açıkça belgeliyoruz: yazılımın kodu yapay zekâ destekli bir geliştirme aracıyla (Anthropic Claude) yazıldı; commit kayıtlarında bu katkı ayrıca işaretlidir. Öğrencilerin katkısı: `[Ekip doldurur: araştırma sorusu, senaryo yazımı, veri toplama, kararlar, test ve inceleme gibi öğrencilerin gerçekten yaptığı işler]`. Öğrencilerin yapmadığı bir iş yapılmış gibi gösterilmez.

**42. Yapay zekânın yazdığı koda nasıl güvendiniz?**
Koda değil, doğrulamaya güveniyoruz: bağımsız Python ve R karşılaştırmaları, simülasyon kalibrasyonu, otomatik testler. Başarısız ya da çalıştırılmamış bir test başarılı raporlanmadı; doğrulanmamış yöntemler "doğrulanmadı" etiketiyle gösterildi.

**43. Bu yaklaşım ilk mi / benzersiz mi?**
Böyle bir iddiada bulunmuyoruz. Eşik modelleri (Granovetter) ve kritik kütle literatürü uzun süredir vardır; bizim katkımız bu soruyu dijital akran savunması bağlamında, önceden yazılmış bir karar kuralı ve tekrarlanabilir bir yazılımla sınamaktır.

**44. Öğrenciler algoritmaları anlıyor mu?**
`docs/juri/OGRENCI_ALGORITMA_REHBERI.md` öğrencilerin her yöntemi kendi cümleleriyle açıklayabilmesi için hazırlandı. `[Ekip doldurur: öğrencilerin bu konudaki hazırlığı]`

**45. Raporunuzdaki sayısal sonuçlar ekrandakilerle aynı mı?**
Ekrandakiler sentetik test verisidir, rapordaki sonuçlarla karşılaştırılamaz. Rapor ve saha verisinin doğrulanması proje ekibinin ayrı işidir.

## F. Sınırlılıklar ve gelecek (46–48)

**46. En büyük sınırlılık nedir?**
Beş ayrık koşul (sürekli eşik yok, sayı ile oran ayrışmaz); senaryo yanıtının gerçek davranışı tam yansıtmaması; az katılımcıda sınamanın fazla sık "sapma var" demesi.

**47. Henüz yapılmamış olan nedir?**
Gerçek veride R/lme4 karşılaştırması; küçük örneklem düzeltmeleri; Safari/Firefox/iOS ve ekran okuyucu denemeleri; gerçek cihaz performans ölçümü; okul içeriklerinin uzman incelemesi; lisans kararı. Liste: `docs/SURUM_KONTROL_LISTESI.md`.

**48. Proje bundan sonra nasıl gelişebilir?**
Grup büyüklüğünün (N) değiştirildiği bir tasarımla "kaç kişi" ile "yüzde kaç" ayrıştırılabilir; daha fazla koşulla eşik konumu daha ince incelenebilir; gerçek ağ verisiyle simülasyon sınanabilir (etik onayla).
