# DKK NEXUS — Değişmez Kurallar (yeni oturum önce bunu okur)

**Proje:** DKK NEXUS — Hesaplamalı Sosyoloji Araştırma Laboratuvarı (TÜBİTAK 2204-A). Akademik proje başlığı DEĞİŞMEZ: "Dijital Kritik Kütle: Görünür Akran Savunmasının Kamusal Müdahale Davranışına Etkisi".
**Hedef sürüm:** v1.0.0 (henüz yok). Depo: `bilsemcode/dkk-nexus` (PRIVATE; GitHub'a bağlandı, `origin/main`; push force'suz).

## KAPSAM REVİZYONU (kullanıcı talimatı, 2026-11-30 02:02) — GEÇERLİ ÖNCELİK
- **Mevcut araştırma verileri çalışma kapsamı DIŞINDA.** Kullanma/okuma/işleme: 240 katılımcı, 7.200 karar, Google Sheets & Drive araştırma veri setleri, rapordaki sayısal sonuçlar, kurum kodu doğrulaması. Veri veya TÜBİTAK raporunu değiştirme/silme. Veri kaynağı doğrulaması geliştirmenin ÖN KOŞULU DEĞİLDİR; proje ekibi ayrıca yürütecek. `docs/BILIMSEL_DENETIM.md` olduğu gibi korunur.
- **DKK NEXUS bağımsız bir bilimsel yazılım platformudur**, belirli bir veri setine bağımlı panel değil. Görevi veri üretmek değil, araştırmacının yüklediği veriyi analiz etmektir. Veri yoksa: boş durum ekranı; yapay/rapordan alınmış değer GÖSTERİLMEZ.
- **Araştırmacı paneli sıfırdan** yazılır (eski paneli kopyalama yok); ilk açılışta 0 katılımcı / 0 karar / 0 oturum / "Yüklenen veri seti: Yok" / "Veri bekleniyor". `arastirmaci-hazirlik/` yalnızca görsel referans.
- **Bağımsız veri yükleme:** .xlsx, CSV, JSON, sürükle-bırak, önizleme, otomatik+manuel sütun eşleştirme, şema doğrulama, hatalı/yinelenen kayıt, veri seti değiştir/kaldır, boş şablon indir, sonuç dışa aktar. Her şey tarayıcıda (yerel); harici servise veri gönderilmez.
- **Test fixture'ları:** yalnızca yazılım testi için; araştırma verisinden bağımsız, rapor sonuçlarını taklit etmez, belirli hipotezi doğrulamaya göre kurulmaz, varsayılan panelde otomatik yüklenmez.
- **Geliştirme sırası:** Dynamics çekirdek → marka+ana sayfa → araştırma merkezi → veri yükleme → Threshold UI → Integrity UI → ReproLab → Behavior → SchoolLab → Showcase → PWA/çevrimdışı → doğrulamalar/tarayıcı testleri → dokümantasyon → v1 hazırlığı. Teknik bağımlılığa göre değişebilir.
- **Mevcut kod/testler korunur** (kanal ayrımı, küme-sağlam lojistik, bootstrap, model karşılaştırma, kalite, SHA-256, 35 test, belgeler). Her adımda regresyon için tüm testler yeniden çalıştırılır.
- **GLMM ve bağımsız R doğrulaması** uygun ortam sağlanınca yapılacak; doğrulanmamış yöntem tamamlanmış gösterilmez (arayüzde "doğrulanmadı" etiketi).
- **GitHub:** hedef `bilsemcode/dkk-nexus` (private); erişim sağlanınca yalnızca oraya push. Yerel geliştirme durmaz. Eski repo'ya müdahale yok.
- Rapor/yapay zekâ beyanı revizyonu ve veri doğrulaması proje ekibinin işidir; yazılım doğruluğuna ve algoritma dokümantasyonuna odaklan. Kapsam/üretim etkileyen işlemler dışında her aşamada yeniden onay bekleme.

## Dokunulmaz
- Eski repo `bilsemcode/dijital-kritik-kutle` (referans commit `1acf87d3024e4e26b36629d3843ef39ca3f8404d`): yalnızca OKU. Commit/push yok.
- Üretim Google Sheets / Apps Script / Supabase: yazma yok. Bu depoda tüm uç noktalar `127.0.0.1:8787` mock'tur. Üretime bağlanmak için kullanıcıdan AYRI onay.
- Deney protokolü (30 senaryo, 5 koşul 0/4–4/4, seçenekler, sıralama, RT ölçümü, şema, kodlar): kullanıcı onayı olmadan değişmez.
- Gerçek/öğrenci düzeyi veri bu depoya girmez (araştırmacı veriyi yalnızca tarayıcıda yükler; depoya/servise gitmez). Test verisi yalnızca `tests/fixtures.js` (sentetik, `data_origin=test_fixture`).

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
