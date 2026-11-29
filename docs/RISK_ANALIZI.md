# Risk Analizi

| # | Risk | Olasılık | Etki | Önlem / durum |
|---|---|---|---|---|
| R1 | **Raporda doğrulanamayan veri "gerçek bulgu" olarak sunuluyor** | Yüksek | Çok yüksek (diskalifiye, hukuki) | Kanal ayrımı; `unverified` veri saha sayılmaz; takımdan provenans belgesi iste. **Açık.** |
| R2 | İzin kapsamı dışı kurum kodları (FATMA-ZEHRA, TED-KOLEJI) | Yüksek | Çok yüksek | `permitScopeCheck` + kalite bayrağı; izin eşlemesini takım netleştirmeli. **Açık.** |
| R3 | Protokol–rapor analiz uyumsuzluğu | Kesin | Yüksek | Önceden tanımlı GLMM hattı kurulacak (R gerekli). |
| R4 | Sigmoid biçiminin "kritik kütle" sanılması | Yüksek | Yüksek | Karar kuralı logit-doğrusallıktan sapmaya bağlı, testli. |
| R5 | Ana çalışma sırasında materyal değişikliği (29.11 ifade değişikliği) | Gerçekleşti | Orta | Protokol notu var; birleştirme öncesi yöntemsel etki değerlendirmesi gerekir. |
| R6 | Yapay zekâ kullanım beyanı eksik | Yüksek | Orta | Beyan Claude/Gemini'yi ve gerçek kapsamı içermeli; takım karar verir. |
| R7 | Eski üretim sistemine yanlışlıkla yazma | Düşük (şimdi) | Çok yüksek | Uç noktalar mock; depo taraması testi; push yetkisi yok. |
| R8 | Geçmişteki Supabase adresi / publishable anahtar (eski public repo) | Orta | Düşük–orta | Yeni depoya taşınmadı. Eski repo'da anahtar rotasyonu ve repo görünürlüğü takım kararı. |
| R9 | Tek bir bilimsel sonucu "WOW" için öne çıkarma baskısı | Orta | Yüksek | Hipotez desteklenmezse mesaj şablonu; sunumda "örnek analiz" etiketi. |
| R10 | GLMM/R doğrulaması yapılamadı | Kesin (bu ortam) | Orta | Python bağımsız doğrulama (lojistik); R hattı ayrı ortamda. |
| R11 | Jüri algoritma sorularına öğrenciler hâkim değil | Orta | Yüksek | Öğrenci rehberi (Aşama 7) + tamamlanmış kod okuma oturumları. |
| R12 | Çevrimdışı çalışma garantisi | Orta | Orta | Service Worker/PWA henüz yok; "garanti" verilmiyor. |
| R13 | Ajan tabanlı model gelecekteki davranış tahmini sanılması | Orta | Yüksek | Sabit "varsayımsal simülasyon" bandı (Aşama 3). |
| R14 | Okul modülünde bireysel etiketleme | Düşük | Çok yüksek | Tasarım kuralı: bireysel puan/etiket yok (Aşama 5). |
