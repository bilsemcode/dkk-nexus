# Bilimsel Denetim

Bu belge Gemini önerilerini ve 2204-A rapor taslağını **bağımsız** değerlendirir. "Kanıtlandı" yalnızca burada doğrulanabilen şey için yazılır.

## 1. EN KRİTİK BULGU — Gerçek saha verisinin kaynağı doğrulanamıyor

Raporda (Özet, Bulgular §6) 240 öğrenci / 7.200 karar **gerçekleşmiş saha bulgusu** gibi anlatılıyor (ör. 0/4 %18,4 → 4/4 %65,6, F(3,236)=2,25). Depodaki ve Drive'daki kanıtlar şunu gösteriyor:

1. Aynı repo, kendi denetim uyarısında yazıyor: *"Özgün tahsis ve oturum metadata alanları kaynakta bulunmadığı için planın saha uygulaması doğrulanamamıştır"* ve *"30 karar kaydı bulunan 240 katılımcının **tamamında** koşul başına 6 senaryo kuralından sapma vardır."* Uygulamanın `buildOrder` algoritması her tam oturumda koşul başına tam 6 senaryo üretir; yani bu veri **mevcut uygulamanın tahsis mantığıyla üretilmiş görünmüyor**.
2. Panel veri kaynağı `study_phase="imported_final"` ve `session_id="IMP:K###"`: veri uygulamadan toplanmamış, **sonradan içe aktarılmış**. Drive'da "DKK Nihai Veri Aktarımı" 29.11.2026 18:21'de oluşturulmuş (7.200 satır); "Prepared Responses | Temsili 7200 Karar" aynı gün 19:36'da oluşturulmuş.
3. Canlı uygulama kod sayacı `FIRST_CODE=22`; protokol "gerçek ana veri toplamadan önce 30–40 kişilik pilot ve uzman doğrulaması gerekir" diyor ve 29.11.2026'da seçenek ifadelerinin değiştirildiğini kaydediyor.
4. İçe aktarılan verideki kurum kodları `BILSEM`, `FATMA-ZEHRA`, `TED-KOLEJI`. **MEB izin belgesi (MEB.TT.2026.054606.01, 31.10.2026–06.09.2027) yalnızca Batman BİLSEM (759970) ve Cezeri BİLSEM (769095)** kapsıyor. `FATMA-ZEHRA` ve `TED-KOLEJI` izin kapsamında görünmüyor.

**Ne söyleyebilirim, ne söyleyemem.** Bu verinin nasıl üretildiğini bilmiyorum; sahte olduğunu da kanıtlayamam. Ama kaynağı kanıtlanmadığı için DKK NEXUS bu veriyi `unverified` kanalında tutar ve **saha bulgusu olarak göstermez** (görevin kendi kuralı: kaynağı doğrulanamayan veri gerçek saha verisi sayılmaz).

**Eğer bu veri gerçek öğrencilerden toplanmadıysa**, raporun bulgular bölümü, özet ve sonuç kısımları TÜBİTAK ve MEB nezdinde ciddi bir bilimsel dürüstlük/hukuki sorumluluk sorunu yaratır (MEB taahhütnamesi madde 26: "yanlış beyan… hukuki sorumluluk"). Bu, yazılımla çözülecek bir şey değildir; takım ve danışman öğretmen tarafından **izlenebilir belgelerle** (ham oturum kayıtları, tahsis tablosu, uygulama günlükleri, hangi kurumda hangi tarihte kaç öğrenci) netleştirilmelidir. Doğrulanamıyorsa rapor, gerçekleşen veri ile planlananı ayırmalı ya da bulguları çıkarmalıdır.

## 2. Rapor taslağının yöntemsel sorunları
| Sorun | Açıklama |
|---|---|
| Protokol–rapor uyumsuzluğu | Protokol GLMM + Holm; rapor eşleştirilmiş t + Bonferroni + ANOVA. Önceden tanımlı analiz uygulanmamış. |
| Yapay zekâ beyanı | Beyan yalnızca "ChatGPT… yalnızca teknik ve yazım desteği" diyor. Bu depodaki geliştirme Claude Code ile, analiz değerlendirmesi Gemini ile yapıldı. Beyan gerçek kullanım kapsamını yansıtmalı (görev §21: katkılar doğru belgelenmeli). |
| "Kritik kütle" çıkarımı | "En büyük artış 2/4→3/4" tek başına kritik kütle kanıtı değildir (bkz. §3). Rapor "her grupta üç kişi gerekir çıkarımı doğru olmaz" diyerek doğru sınırı çiziyor. |
| k vs k/N | Sabit N=4 ⇒ sayı ve oran ayrışmaz; sınırlılıkta açık yazılmalı. |
| H5 (RT) | Karar süresi yorumu "kolaylaşma" (bilişsel çatışma) çıkarımı yapıyor; RT tek başına bunu kanıtlamaz. |

## 3. Sigmoid yanılgısı (NEXUS Threshold'un temel tasarım kararı)
Lojistik bağlantı altında **hiçbir kritik geçiş olmasa bile** (logit ölçeğinde tam doğrusal etki) olasılık artışları ortada daha büyüktür. Rapordaki yuvarlanmış oranlarla yapılan **yalnızca illüstratif aritmetik** (çıkarım değil):

| | 0/4→1/4 | 1/4→2/4 | 2/4→3/4 | 3/4→4/4 |
|---|---|---|---|---|
| Rapordaki artış (yüzde puan) | 5,7 | 13,5 | 18,6 | 9,4 |
| Uç noktalardan geçen doğrusal-logit modelin beklentisi | 9,4 | 11,8 | 13,2 | 12,8 |

"En büyük artış ortada" bulgusunun bir kısmı sigmoid biçiminden beklenir; 2/4→3/4'te beklentiyi aşan kısım ≈5,4 puandır. Gerçek katılımcı düzeyi veriyle, küme-sağlam Wald (logit ölçeğinde ikinci farklar) ve küme-bootstrap ile sınanması gerekir. Motor bu yüzden kararı **"logit doğrusallığından sapma"** testine bağlar ve ham "en büyük artış"ı yalnızca betimsel verir. Testlerle doğrulandı: doğrusal-logit veride yanlış pozitif %4,5, etkisiz veride %6,0.

## 4. Gemini değerlendirmesi
**Doğru/kullanılabilir bulunanlar:** eşik belirsizliği için küme-bootstrap; model karşılaştırma; ReproLab; ABM; kaynak ayrımı; k–k/N sınırlılığı; hazırlık verisinin ayrıştırılması.
**Düzeltilenler / reddedilenler:**
- "`data_origin` sütunu" varsayımı yanlış: şemada böyle bir sütun yok (bkz. MEVCUT_SISTEM_ANALIZI §9). NEXUS bunu geriye uyumlu eşleme katmanıyla ekliyor.
- "R çıktısıyla 10⁻³ hassasiyet" tek tolerans: tüm istatistiklere tek sabit tolerans uygulanmaz (görev §12.2). NEXUS: katsayı için 1e-5, dağılım fonksiyonları için 1e-9, bootstrap için dağılımsal yakınlık.
- "Gerçek veri %100 izole, WOW 98": jüri puanları/etki puanları Gemini'nin öznel tahminidir, doğrulanamaz; kullanılmadı.
- Centola et al. (2018) başlığı Crossref'te **"…tipping points in social convention"** (Gemini "conventions" yazmış). "≈%25 kararlı azınlık" ifadesi makale metninden henüz doğrulanmadı; doğrulanana kadar sunumda kullanılmayacak.
- "Dijital Kritik Kütle 2.0 / dünyada eşsiz" tipi iddialar yasak (görev §20).
- Gemini'nin önerdiği IRT/Rasch (özellik 12) ve NormEndeks psikometrik iddia riski taşır; yalnızca keşifsel/betimsel olarak, iddiasız sunulacak.
- Önerilen "Jüri 90"" modülü doğru; ancak 'saha dağılımları' yalnızca doğrulanmış saha verisiyle gösterilir, yoksa "örnek analiz" etiketi zorunlu.

## 5. Kaynak doğrulaması (Crossref ile, 2026-11-30)
| Kaynak | Sonuç |
|---|---|
| Granovetter (1978) AJS 83(6):1420–1443, 10.1086/226707 | ✔ doğrulandı |
| Oliver, Marwell, Teixeira (1985) AJS 91(3):522–556, 10.1086/228313 | ✔ doğrulandı (tam başlık: "A Theory of the Critical Mass. I. Interdependence, Group Heterogeneity, and the Production of Collective Action") |
| Centola, Becker, Brackbill, Baronchelli (2018) Science 360(6393):1116–1119, 10.1126/science.aas8827 | ✔ başlık "convention" (tekil) |
| Salmivalli (2010) Aggress. Violent Behav. 15(2):112–120, 10.1016/j.avb.2009.08.007 | ✔ |
| Bastiaensens et al. (2014) Comput. Hum. Behav. 31:259–271, 10.1016/j.chb.2013.10.036 | ✔ (Gemini'nin yazdığı başlık eksik; tam başlık "…bystanders' behavioural intentions to help the victim or reinforce the bully") |
| Tankard & Paluck (2016) Soc. Issues Policy Rev. 10(1):181–211, 10.1111/sipr.12022 | ✔ |
| Latané & Darley (1970); Bicchieri (2006) | kitap, DOI yok; künye doğrulanacak (bekliyor) |
| Rapor kaynakları (Richters 2025; Sobol 2025; Macaulay 2022; Peker 2024; Talu 2022; Dinç Kırlı 2020; Cialdini 1990) | **henüz doğrulanmadı** |

## 6. Bu aşamada uygulanan bilimsel kurallar (kodda ve testte)
Sonuç önceden varsayılmaz; sürekli eşik değeri verilmez; veri desteklemiyorsa "Mevcut veriler belirgin bir kritik geçiş örüntüsünü desteklememektedir." çıktısı; ters yönlü etki ayrı raporlanır; bootstrap frekansı "gerçek eşik olasılığı" diye adlandırılmaz; AIC/BIC yalnızca betimsel (bağımsızlık varsayımı); GLMM **henüz uygulanmadı** (R yok, bkz. TEST_STATUS).
