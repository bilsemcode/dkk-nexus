# Öğrenci algoritma rehberi — DKK NEXUS neyi, nasıl hesaplıyor?

Bu rehber, jüri karşısında yazılımın içini kendi cümlelerinizle anlatabilmeniz için yazıldı. Formüller kısa tutuldu; her bölümde **bir cümlelik özet**, **sezgi**, **küçük bir örnek** ve **jüriye söylenmeyecek yanlış cümle** var. Teknik ayrıntı: `docs/ALGORITMALAR.md`.

> Bu rehberdeki sayılar uydurma ders örnekleridir; araştırma verisinden ya da rapordan alınmamıştır.

---

## 1. Oran, odds ve logit
**Özet:** Olasılığı (0–1) eksi sonsuzdan artı sonsuza uzanan bir ölçeğe taşırız; bu ölçekte "düz çizgi" anlamlı olur.
- Olasılık p = 0,20 ise **odds** = p / (1 − p) = 0,25; **logit** = ln(0,25) ≈ −1,39.
- p = 0,50 → logit 0; p = 0,80 → logit ≈ +1,39.
**Sezgi:** Olasılık 0 ile 1 arasında sıkışıktır; uçlarda küçük değişir, ortada büyük. Logit bu sıkışmayı açar.
**Yanlış cümle:** "Grafikte ortada en büyük artış var, demek ki eşik orada." → S biçimli eğri zaten ortada en diktir.

## 2. Lojistik regresyon
**Özet:** "Kamusal karşı çıkma olasılığı görünür savunucu sayısına (k) nasıl bağlı?" sorusunu logit ölçeğinde bir doğruyla yanıtlar: logit P = β₀ + β₁·k.
- β₁ > 0: savunucu arttıkça karşı çıkma eğilimi artar. **Odds oranı** = e^β₁ (ör. 1,10 → her ek savunucu odds'u yaklaşık %10 artırır).
- Katsayılar, verinin en olası olduğu değerler olarak (en çok olabilirlik) adım adım bulunur (IRLS / Newton yöntemi).
**Yanlış cümle:** "Odds oranı 1,10, yani olasılık %10 artıyor." → Odds ile olasılık aynı şey değildir.

## 3. Neden "küme-sağlam" standart hata?
**Özet:** Aynı kişinin 30 kararı birbirine benzer; bunları 30 bağımsız kişi gibi saymak belirsizliği olduğundan küçük gösterir.
**Sezgi:** 240 kişiden 7.200 karar topladığımızda elimizde 7.200 değil, 240 "bağımsız bilgi kaynağı" vardır. Küme-sağlam (CR1 sandviç) yöntem, standart hatayı kişi düzeyinde hesaplar.
**Örnek:** Aynı soruyu bir kişiye 30 kez sormak, 30 farklı kişiye bir kez sormakla aynı bilgiyi vermez.

## 4. Wald sınaması ve p değeri
**Özet:** "Bu tahmin sıfırdan (ya da bir kısıttan) gerçekten farklı mı?" sorusunu, tahmini standart hatasına bölerek sınar (z ya da χ²).
- p < 0,05 → "rastlantıyla bu kadar uç bir sonuç görmek olası değil" (α = 0,05 önceden seçildi).
**Yanlış cümle:** "p = 0,03, yani hipotezimizin doğru olma olasılığı %97." → p değeri böyle yorumlanmaz.

## 5. Kritik geçiş kararı: doğrusallıktan sapma
**Özet:** Beş koşulun her birine ayrı bir logit verilir (kategorik model). Eğer artış logit ölçeğinde düzgünse, ardışık farklar eşittir; yani **ikinci farklar** sıfırdır. Üç ikinci farkın birlikte sıfır olup olmadığı küme-sağlam Wald sınamasıyla (3 serbestlik derecesi) sınanır.
- İkinci fark örneği: logitler −1,0; −0,6; −0,2; 0,2; 0,6 → farklar 0,4; 0,4; 0,4; 0,4 → ikinci farklar 0 (sıçrama yok).
- Logitler −1,0; −0,9; −0,8; 0,4; 0,5 → 2/4'ten 3/4'e büyük sıçrama → ikinci farklar sıfırdan uzak.
**Karar kuralı:** Sapma anlamlı değilse ekran "Mevcut veriler belirgin bir kritik geçiş örüntüsünü desteklememektedir." der. Anlamlıysa bile bu, tek başına bir kritik kütle mekanizmasını kanıtlamaz.
**Yanlış cümle:** "Eşik %62,5." → Beş ayrık koşulla sürekli bir eşik değeri söylenemez; ayrıca "kaç kişi" ile "grubun yüzde kaçı" bu tasarımda ayrılamaz.

## 6. AIC ve BIC
**Özet:** Farklı modellerin (doğrusal, ikinci derece, kırılmalı, kategorik) veriye uyumunu karmaşıklığına göre cezalandırarak karşılaştırır; küçük olan daha iyi.
**Sınır:** Bu ölçüler kararların bağımsız olduğunu varsayar; tekrarlı ölçümde **yalnızca betimseldir**. Karar kuralı bunlara dayanmaz.

## 7. Küme-bootstrap
**Özet:** Kişileri **yerine koyarak** yeniden örnekleyip (aynı kişi iki kez seçilebilir) analizi 1.000 kez tekrarlarız; sonuçların yayılımı belirsizliği gösterir.
- Kararlar değil kişiler örneklenir; böylece aynı kişinin kararları birlikte kalır.
- Rastgelelik **tohumludur** (varsayılan 12345): aynı veri + aynı tohum → aynı sonuç.
**Yanlış cümle:** "Bootstrap'ların %70'inde en büyük artış 2→3'te; yani eşik %70 olasılıkla orada." → Bu frekans bir eşik olasılığı değildir.

## 8. Karma etkili model (GLMM)
**Özet:** Her kişiye kendi "başlangıç eğilimi"ni (rastgele kesişim, b_i) veren lojistik model: logit P = β₀ + β₁·k + b_i, b_i ~ Normal(0, σ²).
- σ, kişiler arası farklılığın büyüklüğüdür. **ICC** = σ² / (σ² + π²/3), kararlardaki farklılığın ne kadarının kişiden kaynaklandığını kabaca gösterir.
- Kişinin b_i değeri bilinmediği için olasılığın bu değer üzerinden ortalaması alınır (bir integral). DKK NEXUS bunu **uyarlamalı Gauss–Hermite kareleme** ile 11 noktada hesaplar; en iyi parametreler BFGS yöntemiyle bulunur.
- Doğrusallıktan sapma burada **olabilirlik oranı testi** ile sınanır: 2 × (kategorik model log-olabilirliği − doğrusal model log-olabilirliği), 3 serbestlik derecesi.
**Rolü:** Duyarlılık analizi. Karar cümlesi küme-sağlam analize dayanır; GLMM "iki yaklaşım aynı yöne mi işaret ediyor?" sorusunu yanıtlar.
**Doğrulama:** Sentetik test verisinde bağımsız bir Python uygulamasıyla ve R'daki `lme4::glmer` ile aynı sonucu verir (CI raporu). Gerçek veride R karşılaştırması ayrıca yapılmalıdır.

## 9. Simülasyonla kalibrasyon (yazılımı yazılımla sınamak)
**Özet:** Gerçek cevabı **bildiğimiz** binlerce yapay veri üretip karar kuralının ne sıklıkla yanıldığını sayarız.
**Bulgu:** 20–30 katılımcıda kural, gerçekte sıçrama yokken yaklaşık %8–10 oranında "sapma var" diyebiliyor (beklenen %5). Bu yüzden 100'den az katılımcıda Eşik ekranında uyarı çıkar. Motorun sonucu değiştirilmedi; uyarı eklendi.

## 10. Ajan tabanlı model (Dinamikler)
**Özet:** Her düğüm bir "ajan"dır; her ajanın bir eşiği vardır (Granovetter). Komşularının yeterli bir kısmı açıkça savunuyorsa o da savunmaya başlar.
- **Ağ türleri:** rastgele (Erdős–Rényi), küçük dünya (Watts–Strogatz), ölçekten bağımsız (Barabási–Albert), kümeli, yalıtılmış gruplar.
- **Başlangıç stratejisi:** rastgele, merkezî, çevresel, dağınık, yoğunlaşmış.
- **Monte Carlo:** aynı ayarla yüzlerce kez çalıştırıp "hedefe ulaşma oranı"nı ölçeriz.
**Sınır:** Simülasyon bir varsayım deneyidir; gerçek öğrencileri temsil etmez, gelecek davranışı tahmin etmez. Simülasyon bandı bir güven aralığı değildir.

## 11. SHA-256 parmak izi
**Özet:** Dosyanın her baytından 64 karakterlik bir özet üretilir; tek bir karakter değişse özet tamamen değişir.
**Sınır:** Dosyanın **değişmediğini** gösterir; verinin gerçek kişilerden toplandığını kanıtlamaz.

## 12. Tekrarlanabilirlik (ReproLab)
**Özet:** Aynı veri ve ayarla analiz yeniden yapılır, satır sırası karıştırılır, analiz dışı sütunlar çıkarılır, ikinci bir hesapla karşılaştırılır, tohum ve bootstrap sayısı değiştirilir, bir kişi çıkarılınca karar değişiyor mu bakılır. Python ve R betikleri içeren paket, aynı 62 niceliği bağımsız yazılımla hesaplar.
**Sınır:** Kararlılık, sonucun **doğru** olduğunu kanıtlamaz.

---

## Kendinizi sınayın (cevaplar altta)
1. Logit ölçeğine neden geçiyoruz?
2. 7.200 kararı neden 7.200 bağımsız gözlem sayamayız?
3. "Eşik %62,5" demek neden yanlış?
4. Bootstrap frekansı neden bir olasılık değildir?
5. GLMM'deki σ neyi anlatır?
6. SHA-256 neyi kanıtlamaz?

<details><summary>Cevaplar</summary>

1. Olasılık eğrisi S biçimlidir; düzgün bir etki bile ortada sıçrama gibi görünür. Logit ölçeğinde düzgün etki düz çizgidir, sapma ölçülebilir.
2. Aynı kişinin kararları birbirine bağımlıdır; bağımsız bilgi kaynağı kişi sayısıdır.
3. Yalnızca beş ayrık koşul vardır ve sayı ile oran ayrışmaz.
4. Yeniden örneklemenin bir özelliğidir; parametrenin bir değerde olma olasılığı değildir.
5. Kişiler arasındaki başlangıç eğilimi farklılığının büyüklüğünü (logit ölçeğinde).
6. Verinin gerçek kişilerden toplandığını; yalnızca dosyanın değişmediğini gösterir.
</details>
