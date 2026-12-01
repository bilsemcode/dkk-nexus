# R ve lme4 ile bağımsız doğrulama — gereksinimler ve çalıştırma

DKK NEXUS'un hesapları iki R betiğiyle bağımsız olarak tekrarlanabilir. Bu geliştirme ortamında R yoktur ve paket kurulumu kapalıdır; bu yüzden betikler **GitHub Actions CI**'da çalıştırılır. Proje ekibi aynı betikleri kendi bilgisayarında, kendi verisiyle çalıştırabilir (veri hiçbir yere gönderilmez).

## Ne doğrulanır
| Betik | Kapsam | Paketler | CI sonucu (sentetik test Excel'i) |
|---|---|---|---|
| `verify_threshold.R` | Eşik analizinin 62 belirleyici niceliği (hücre oranları, 6 model, log-olabilirlik/AIC/BIC, küme-sağlam eğim, doğrusallıktan sapma Wald, geçişler, Holm) | yalnızca temel R (`digest` varsa SHA-256 da denetlenir) | **62/62 eşleşti** (R 4.6.2) |
| `glmm_lme4.R` | Karma etkili model: doğrusal ve kategorik GLMM, σ, log-olabilirlik, SE, LRT — `lme4::glmer(..., nAGQ = 11)` ile | `lme4`, `jsonlite` | **9/9 eşleşti** (lme4 2.1.0; β farkı ≤ 1,4·10⁻⁶, log-olabilirlik farkı ≤ 2,4·10⁻¹⁰) |

Bootstrap aralıkları farklı rastgele sayı üreteci kullandığından karşılaştırılmaz. Bu sonuçlar **yalnızca sentetik test verisi** içindir; gerçek veride doğrulama ekibin kendi çalıştırmasıyla yapılır.

## Gereksinimler
- **R ≥ 4.3** (CI'da 4.6.2 kullanıldı). Windows: CRAN'dan R kurulum dosyası (+ isteğe bağlı RStudio). macOS: CRAN `.pkg`. Ubuntu: `sudo apt install r-base` ya da CRAN deposu.
- **Paketler:** `install.packages(c("lme4", "jsonlite", "digest"))`. `lme4` derleme gerektirebilir (Matrix, Rcpp, RcppEigen, minqa, nloptr bağımlılıkları); Windows ve macOS'ta CRAN ikili paketleri hazır gelir, Linux'ta Posit Public Package Manager ikilileri (CI'daki `use-public-rspm: true`) derlemeyi önler. Kurulum için internet gerekir; çalıştırma çevrimdışıdır.
- **Disk/bellek:** birkaç yüz MB; 240 katılımcı / 7.200 kararlık bir veri saniyeler içinde çalışır.

## Kendi verinizde çalıştırma (proje ekibi)
1. DKK NEXUS'ta verinizi yükleyin → **ReproLab → Doğrulama paketi indir** (zip). Paket yalnızca analizde kullanılan üç sütunu (`participant_code`, `defender_count`, `public_defend`) içerir.
2. Zip'i bir klasöre açın; o klasörde:
   ```
   Rscript verify_threshold.R      # → verification_report.json
   Rscript glmm_lme4.R             # → glmm_lme4_report.json
   ```
3. `verification_report.json` dosyasını ReproLab → Doğrulama bölümüne yükleyin. Uygulama raporun "geçti" beyanına güvenmez; bildirilen değerleri kendi beklenenleriyle yeniden karşılaştırır.
4. `glmm_lme4_report.json` sonucunu (status, passed/compared) proje kayıtlarına ekleyin. Paket GLMM kurulamayan veride (eksik koşul ya da 10'dan az katılımcı) GLMM dosyalarını içermez.

## CI'da nasıl çalışır
`.github/workflows/ci.yml` → `r-verify` işi: R kurulur → `node verify/r/export.mjs` test Excel'ini uygulamanın kendi okuma hattından geçirip aynı doğrulama paketini üretir → iki betik çalışır → raporlar CI çıktısı (artifact) olarak saklanır. Uyuşmazlıkta iş başarısız olur.
