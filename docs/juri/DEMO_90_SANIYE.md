# DKK NEXUS — 90 saniyelik demonstrasyon rehberi

Vitrin sayfası (sol menü → **Vitrin**) 90 saniyelik, altı sahneli otomatik bir gösterimdir. Tüm değerleri **kurgusal örnek veri ve varsayımsal modellerdir**; üst şeritteki "Kurgusal örnek veri ve varsayımsal modeller · saha bulgusu yok" etiketi bunu sürekli gösterir.

## Kullanım
- **Oynat** düğmesi gösterimi başlatır; boşluk tuşu oynat/duraklat, sağ/sol ok sahne değiştirir.
- **Tam ekran** düğmesi akıllı tahta içindir; **A− / A+** yazı boyutunu değiştirir.
- **Sahneleri elle gez:** soru gelirse gösterimi durdurup ilgili sahneye dönebilirsiniz.
- Gösterim internet gerektirmez ve sentetik/yüklenmiş veriye dokunmaz.

## Sahne sahne konuşma metni
| Zaman | Sahne | Ekranda | Söylenecek (kısa) |
|---|---|---|---|
| 0:00–0:12 | 1 · Soru | Sessiz ağ, tek bir destekçi | "Çevrimiçi bir olayı görenlerin çoğu sessiz kalır. Kaç kişi harekete geçince diğerleri de katılır?" |
| 0:12–0:30 | 2 · Eşik modeli | Ağda yayılma; başlangıç destekçisi sayısı değişir | "Her kişinin bir eşiği var: yeterince arkadaşını harekete geçmiş görünce katılır. Başlangıçtaki küçük bir fark, yayılmanın olup olmamasını değiştirebilir. Bu bir modeldir, gerçek öğrenciler değildir." |
| 0:30–0:54 | 3 · Örnek analiz | Beş koşul için oranlar ve karar cümlesi; üç örnek (doğrusal / sıçrama / etki yok) | "Deneyde beş koşul var: 0'dan 4'e kadar görünür savunucu. Yazılım bir sıçramayı gözle değil, önceden yazılmış bir sınamayla arar. Veri desteklemiyorsa bunu açıkça söyler." |
| 0:54–1:10 | 4 · Doğrulanabilirlik | SHA-256 parmak izi; tek kayıt değişince iz değişir | "Tek bir hücre değişse parmak izi değişir. Bu, dosyanın bozulmadığını gösterir; verinin gerçek olduğunu kanıtlamaz. Hesap Python ve R ile bağımsız olarak tekrarlanabilir." |
| 1:10–1:20 | 5 · Okul | Sınıf etkinliği | "Okulda tartışma için kurgusal senaryolar var; kimse puanlanmaz ya da etiketlenmez." |
| 1:20–1:30 | 6 · Verinizle | Araştırma Merkezi'ne bağlantılar ve "henüz yapılmayanlar" listesi | "Kendi verinizi yükleyip aynı analizi yapabilirsiniz. Henüz yapılmayanları da burada açıkça yazıyoruz." |

## Sık yapılan hatalar
- Sahne 3'teki oranları "bizim sonucumuz" diye sunmak → **yanlış**: bunlar kurgusal örneklerdir.
- Sahne 2'deki simülasyonu tahmin gibi anlatmak → **yanlış**: varsayımsal bir modeldir.
- Sahne 4'te "verimiz doğrulandı" demek → **yanlış**: SHA-256 yalnızca dosya bütünlüğünü gösterir.

## 90 saniyeyi aşmadan canlı uygulamaya geçiş (isteğe bağlı)
Vitrin bitince "Verinizle" sahnesindeki **Araştırma Merkezi** bağlantısıyla canlı uygulamaya geçin ve "Test verisini yükle"ye basın. Rozetin **Test modu** yazdığını gösterin.
