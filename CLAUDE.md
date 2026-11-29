# DKK NEXUS — Değişmez Kurallar (yeni oturum önce bunu okur)

**Proje:** DKK NEXUS — Hesaplamalı Sosyoloji Araştırma Laboratuvarı (TÜBİTAK 2204-A). Akademik proje başlığı DEĞİŞMEZ: "Dijital Kritik Kütle: Görünür Akran Savunmasının Kamusal Müdahale Davranışına Etkisi".
**Hedef sürüm:** v1.0.0 (henüz yok). Depo: `bilsemcode/dkk-nexus` (PRIVATE; henüz GitHub'da oluşturulmadı → NEXT_STEPS).

## Dokunulmaz
- Eski repo `bilsemcode/dijital-kritik-kutle` (referans commit `1acf87d3024e4e26b36629d3843ef39ca3f8404d`): yalnızca OKU. Commit/push yok.
- Üretim Google Sheets / Apps Script / Supabase: yazma yok. Bu depoda tüm uç noktalar `127.0.0.1:8787` mock'tur. Üretime bağlanmak için kullanıcıdan AYRI onay.
- Deney protokolü (30 senaryo, 5 koşul 0/4–4/4, seçenekler, sıralama, RT ölçümü, şema, kodlar): kullanıcı onayı olmadan değişmez.
- Gerçek/öğrenci düzeyi veri bu depoya girmez. Test verisi yalnızca `tests/fixtures.js` (sentetik, `data_origin=test_fixture`).

## Bilimsel kurallar
1. Sonuç önceden varsayılmaz (2/4→3/4 dahil). Veri desteklemiyorsa: "Mevcut veriler belirgin bir kritik geçiş örüntüsünü desteklememektedir."
2. Beş ayrık koşulla sürekli eşik (ör. %62,5) iddia edilmez. k ile k/N ayrışmaz — sınırlılık hep gösterilir.
3. Kritik geçiş kararı = logit ölçeğinde doğrusallıktan sapma (küme-sağlam Wald). Ham "en büyük artış" sigmoid nedeniyle tek başına kanıt DEĞİLDİR.
4. AIC/BIC yalnızca betimsel (bağımsızlık varsayar). Bootstrap frekansı ≠ eşik/posterior olasılığı. Simülasyon bandı ≠ güven aralığı.
5. Kaynağı doğrulanamayan veri `unverified`; `real_field` yalnızca provenans doğrulamasıyla. Hazırlık/simülasyon/test verisi hiçbir zaman saha verisiyle birleşmez.
6. Şüpheli kayıtlar silinmez, bayraklanır. SHA-256 yalnızca dosya bütünlüğünü gösterir.
7. "Dünyada ilk / Türkiye'de tek" yasak. Planlanan (240/7.200) ile gerçekleşen sayılar ayrı gösterilir.
8. Bireysel öğrenci puanı/etiketi üretilmez. Okul modülü deney verisinden bağımsız.
9. Çalıştırılmamış/başarısız test başarılı raporlanmaz. Tamamlanmamış özellik tamamlanmış raporlanmaz.
10. Yapay zekâ ve öğrenci katkıları doğru belgelenir; öğrencilerin yapmadığı iş yapılmış gösterilmez.

## Mimari (özet) — ayrıntı: docs/SISTEM_MIMARISI.md
`src/core/{stats,threshold,integrity}` saf ES modülleri (ağ yok). Mevcut sayfalar kök dizinde korunur. Test: `npm test` (= `node --test tests/*.test.js`; Python `-I verify/python_reference.py` gerekir, R yok).

## Çalışma düzeni
Her önemli işlemden sonra CHECKPOINT.md güncelle. Küçük teknik kararlar için onay isteme; onay gerektirenler: eski repo/üretim, gerçek veri, public yapma, ücretli hizmet/anahtar, protokol değişikliği, yeni veri toplama, canlı yayın.
Commit sonuna: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` + `Claude-Session:` satırı.
