# Mevcut Sistem Analizi (Dijital Kritik Kütle, referans commit `1acf87d`)

Kaynak: `bilsemcode/dijital-kritik-kutle` (public), HEAD `1acf87d3024e4e26b36629d3843ef39ca3f8404d` (2026-11-29), 140 commit incelendi.
İncelenen: kaynak kod, protokol (`protokol/dkk-v1.0-main.md`), R şablonu, Apps Script (`Code.gs`), Google Drive (veri tabanı e-tabloları, MEB izin PDF'leri), 2204-A rapor taslağı, Gemini analizi.
Her madde **[DOĞRULANDI]** (kodda/belgede görüldü), **[KISMEN]** veya **[DOĞRULANAMADI]** olarak etiketlidir.

| # | Konu | Bulgu |
|---|---|---|
| 1 | Mimari | Sunucusuz: statik HTML/JS (GitHub Pages) + Google Apps Script web uygulaması + Google Sheets. Tek dosyalık, framework'süz sayfalar. **[DOĞRULANDI]** |
| 2 | Dil/kütüphane | Saf JS/HTML/CSS (SVG ile el yapımı grafikler), Apps Script (JS), R şablonu (`lme4`, `emmeans`, `performance`). Paket yöneticisi/derleme adımı yok. **[DOĞRULANDI]** |
| 3 | Ekranlar | `/` katılımcı deneyi, `/mobil/` yönlendirme, `/arastirmaci/` ana panel, `/arastirmaci-hazirlik/` hazırlık paneli, `/sergi/` sergi, `/protokol/`, `/uzman-degerlendirme/`. **[DOĞRULANDI]** |
| 4 | Katılımcı akışı | Sınıf seçimi → kod tahsisi → 2 alıştırma (kaydedilmez) → 30 senaryo (10. ve 20. sonrası mola) → farkındalık sorusu → debriefing. Yerel kalıcı kuyruk + arka plan eşitleme. **[DOĞRULANDI]** |
| 5 | Araştırmacı paneli | Araştırma anahtarı ile `admin_read` (sunucu tarafı sabit-zamanlı karşılaştırma) → sayfalı okuma. Anahtar istemcide saklanmıyor, kullanıcı girer. **[DOĞRULANDI]** |
| 6 | Hazırlık paneli | Renkli, zengin grafikli tasarım (kullanıcının beğendiği kimlik). Veriyi Drive'daki "TEMSİLİ HAZIRLIK" arşivinden okur (65×9 hücre, şema doğrulamalı). **[DOĞRULANDI]** |
| 7 | Sergi | Anahtar korumalı; `imported_final` kayıtlarını toplulaştırıp gösterir. **[DOĞRULANDI]** |
| 8 | Apps Script | `doPost`: allocate / response / meta / test_* / admin_read / admin_preparation. HMAC oturum belirteci, kilit (LockService), idempotent yazım, test sekmelerinin ayrılması. Kaynak: `legacy-reference/Code.gs`. **[DOĞRULANDI]** |
| 9 | Sheets şeması | `Kararlar` (20 sütun), `Oturumlar` (11), `Tahsisler` (6) + `Test*` sekmeleri. `data_origin` sütunu **yok**; ayrım `study_phase` ve site kodu ile yapılıyor. **[DOĞRULANDI]** |
| 10 | Kodlar/oturum | `K###` ardışık kod (üretimde `FIRST_CODE=22`, test `14`), oturum UUIDv4, oturum belirteci HMAC-SHA256. **[DOĞRULANDI]** |
| 11 | Rastgeleleştirme | Koşul = `(senaryo_idx + ofset) mod 5`, ofset = `(n−14) mod 5`; seçenek sırası grubu = `⌊(n−14)/5⌋ mod 5` (G1–G5); senaryo sırası mulberry32 tohumlu (`kod*1009+sınıf*37`), 6 tur × 5 koşul, tur sınırında aynı koşul engeli. **[DOĞRULANDI]** (`buildOrder`) |
| 12 | Hipotezler | H1–H5 (rapor). Protokol birincil sonucu: `public_defend` (0/1). **[DOĞRULANDI]** |
| 13 | İstatistik | **Rapor**: eşleştirilmiş t, Bonferroni, Cohen dz, ANOVA. **Protokol/R şablonu**: GLMM (`glmer`, katılımcı+senaryo rastgele kesişim), kategorik model, Holm ardışık karşılaştırma. İkisi **uyumsuz**: rapordaki analiz protokoldeki önceden tanımlı analiz değil. **[DOĞRULANDI]** |
| 14 | Veri kaynakları | Üç ayrı kanal fiilen var: canlı `Kararlar` (uygulamadan), `imported_final` (Drive'daki "DKK Nihai Veri Aktarımı", 7.200 satır), "TEMSİLİ" hazırlık (Drive'daki "Prepared Responses"). Etiketleme tutarsız (bkz. BILIMSEL_DENETIM §1). **[DOĞRULANDI]** |
| 15 | Teknik sorunlar | (a) Katılımcı sayfası HEAD'de hâlâ Supabase'e yazıyor, paneller Sheets'ten okuyor: iki farklı depo. (b) Sergi/panel `imported_final` etiketine bağımlı. (c) Protokolde 29.11.2026 seçenek ifadesi değişikliği (ana çalışma sırasında materyal değişikliği, protokol §15 ile çelişir). (d) Dışlama kriterleri kilitlenmemiş. **[DOĞRULANDI]** |
| 16 | Korunacaklar | Senaryo içeriği/sayısı, koşullar, `buildOrder`, katılımcı kodlama, karar süresi ölçümü, veri şeması, hazırlık paneli görsel kimliği. |
| 17 | Yeniden kullanım | `buildOrder`/`rng` (Node'a taşındı: yeniden üretim testi bekliyor), R şablonu (referans analiz), panel SVG grafik kalıpları, protokol metni. |
| 18 | Sınırlılıklar | k ve k/N karışıklığı; 5 ayrık düzey; senaryo temelli niyet; talep özellikleri; sosyal istenirlik; tek senaryo seti. Bkz. BILIMSEL_DENETIM. |
| 19 | Güvenlik | Apps Script uç noktası herkese açık (tasarım gereği); okuma anahtar korumalı; yazma oturum belirteçli. Sabit istemci şifresi **yok**. Repo **public**; geçmişte Supabase proje adresi ve *publishable* anahtar var (gizli anahtar bulunmadı). |
| 20 | Entegrasyon | Yeni modüller yalnızca **salt-okunur**, sürümlenmiş anlık görüntü üzerinde çalışır; yazma uç noktalarına kod yolu yoktur (testle doğrulanıyor). |

## Eski repo'ya dokunulmadığının kanıtı
Eski repo yalnızca `git clone --depth` + `git fetch` ile **okundu**; sürüm `1acf87d` değişmedi. Bu oturumda eski repo'ya push yetkisi bağlanmadı (`add_repo` access=read). Yeni depo eski geçmişi taşımaz (tek anlık görüntü), böylece Supabase adresi/anahtarı yeni depoya geçmedi.
