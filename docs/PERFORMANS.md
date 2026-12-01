# DKK NEXUS — Performans (n=200)

Bu belge **bu geliştirme ortamında** ölçülen süreleri ve bütçeleri anlatır. Süreler gerçek cihaz (telefon, akıllı tahta, okul bilgisayarı) performansının **kanıtı değildir**; başsız Chrome (yazılım oluşturma, 2 çekirdek) ve CPU kısıtlama benzetimi ile alınmış göstergelerdir.

## Ne ölçüldü
`n=200` iki anlamda alındı (ana belgedeki ifade tek bir yorum bırakmadığı için ikisi de sınandı):
1. **Dinamikler — 200 düğümlü ağ** (arayüzün en büyük seçeneği): çekirdek tek koşu süresi, Monte Carlo 500 ve 1000 tekrar (Worker), oynatma kare aralığı, Monte Carlo sırasında arayüz takılması.
2. **200 katılımcılı veri seti** (200 katılımcı × 30 senaryo = **6.000 karar**, SENTETİK, tohumlu RNG, `tools/e2e/perf.e2e.py` içinde üretilir, depoya yazılmaz, araştırma verisi değildir): dosya yükleme + okuma + doğrulama + analiz, ardından Eşik, Bütünlük, ReproLab, Davranış rotalarının açılışı, ana iş parçacığı takılması, JS yığını.

Her ölçüm **1×** ve **4×** CPU kısıtlamasıyla (orta sınıf telefon benzetimi) tekrarlandı. Ölçüm düzeneği: `tools/e2e/perf.e2e.py` (`npm run e2e:perf`; sonuçlar `verify/perf-results.json`).

## Sonuçlar (son ölçüm 2026-12-01, GLMM eklendikten sonra; Chrome 153, 2 çekirdek, başsız)
| Ölçüm | 1× CPU | 4× CPU |
|---|---|---|
| İlk yükleme (ana sayfa, aktarılan) | 0,25 s · 258 KB | — |
| Çevrimdışı önbellek (103 dosya) | 1.031 KB | — |
| Dinamikler ilk açılış | 0,42 s | 0,81 s |
| Çekirdek tek koşu (n=200, 30 adım, ana iş parçacığı) | 1,1 ms | 4,8 ms |
| Monte Carlo 500 tekrar (Worker) | 0,66 s | 0,73 s * |
| Monte Carlo 1000 tekrar (Worker) | 1,03 s | 1,22 s * |
| Monte Carlo sırasında en büyük kare aralığı | 100 ms | 183 ms |
| Oynatma (n=200), ortalama kare aralığı | 18 ms | 20 ms |
| 200 katılımcı: yükleme + okuma + doğrulama + analiz | 0,37 s | 0,79 s |
| Eşik rotası açılışı (karar cümlesi; GLMM kartı ardından Worker'da dolar) | 0,07 s | 0,22 s |
| Bütünlük rotası açılışı | 0,09 s | 0,44 s |
| ReproLab (analiz + yeniden üretim paketi, GLMM beklenen değerleri dahil) | 3,3 s | 4,0 s |
| Davranış (B=1000 bootstrap) | 1,3 s | 1,6 s * |
| En büyük kare aralığı (yükleme + tüm rotalar) | 67 ms | 250 ms |
| JS yığını (tüm rotalardan sonra) | 12 MB | 12 MB |

Önceki ölçüme (Adım 13) göre ReproLab ≈0,5 s uzadı: doğrulama paketi artık GLMM beklenen değerlerini de hesaplıyor. Tüm bütçelerin çok altında. GLMM (240 katılımcı) tek başına ≈0,3 s sürer ve ayrı Worker'da çalışır. Sonuçlar CI'da da (`perf` işi, `perf-results-ci` çıktısı) her push'ta yeniden ölçülür.

\* **Sınır:** CDP CPU kısıtlaması yalnızca sayfanın ana iş parçacığına uygulanır, **Worker'lara uygulanmaz**. Worker'da çalışan işlerin (Monte Carlo, Davranış, Araştırma analizi, ReproLab) 4× satırı bu yüzden kısıtlanmamış hız ile aynıdır. Kısıtlı bir cihaz için gerçekçi tahmin, aynı çekirdeğin kısıtlı ana iş parçacığındaki tek koşu süresinin tekrar sayısıyla çarpımıdır: Monte Carlo 500 ≈ 2,7 s, 1000 ≈ 5,5 s (`verify/perf-results.json`, `estimateFromThrottledMainThreadMs`). Bu bir tahmindir, ölçüm değildir.

Monte Carlo özeti ekranda tekrar sayısını gösterir ("110 / 500 tekrar", "215 / 1.000 tekrar"); ölçüm, özetin gerçekten istenen tekrar sayısına dayandığını doğrular.

## Bütçeler
Bütçeler ölçümden **önce**, cömert ve sabit seçildi (1×: ilk yükleme ≤ 3 s; yükleme+analiz ≤ 10 s; rota açılışı ≤ 10 s, ReproLab ≤ 60 s; Monte Carlo 500 ≤ 30 s, 1000 ≤ 60 s; çekirdek tek koşu ≤ 60 ms; kare aralığı ≤ 300–500 ms; oynatma ≤ 50 ms/kare; JS yığını ≤ 300 MB; ilk yükleme ≤ 1.500 KB; çevrimdışı önbellek ≤ 6.000 KB; 4× koşuda zaman bütçeleri 5 katı, takılma bütçeleri 2–3 katı). Gerçek değerler bütçelerin çok altındadır; bütçeler **"kullanılamaz" sınırını** yakalar, küçük gerilemeleri yakalamaz. Küçük gerileme takibi istenirse `verify/perf-results.json` bir önceki koşuyla karşılaştırılmalıdır (otomatik karşılaştırma yoktur).

## Ölçüm sırasında bulunan gerçek sorun (giderildi)
İlk koşuda **Davranış rotası** 200 katılımcıda ana iş parçacığını kilitledi: en büyük kare aralığı **933 ms** (1×) ve **3.666 ms** (4×) — B=1000 bootstrap ana iş parçacığında çalışıyordu. Telefonda arayüz dört saniyeye yakın donardı. Hesap Dinamikler/Araştırma ile aynı kalıpla yeni bir Worker'a taşındı (`src/modules/behavior/worker.js`; Worker kurulamazsa ana iş parçacığında yedek yol). Sonuç: kare aralığı **33 ms / 200 ms**. Algoritma değişmedi; Davranış e2e (197 kontrol) ve çekirdek birim testleri aynen geçer.

## Sınırlar (dürüst liste)
- Başsız Chrome + 2 çekirdekli sandbox: gerçek cihaz, Safari/Firefox, düşük bellekli telefon ölçülmedi.
- Worker'lar için CPU kısıtlaması uygulanamadı (yukarıdaki not); kısıtlı Worker süreleri **ölçülmedi**.
- n=200'den büyük veri seti (ör. 2.000 katılımcı) ölçülmedi; ölçeklenme davranışı bilinmiyor.
- Sentetik veri tek bir desen üretir (katılımcı etkisi + hafif koşul eğimi); gerçek verinin dağılımı farklı olabilir.
- Veri yükleme yalnızca CSV ile ölçüldü; `.xlsx` ayrıştırma ayrıca ölçülmedi.
- Ölçümler `±` 50 ms Playwright yoklama gürültüsü içerir.
