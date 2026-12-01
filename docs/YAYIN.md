# Yayın (GitHub Pages) — DKK NEXUS

- **Depo:** `bilsemcode/dkk-nexus` — kullanıcı kararıyla (2026-12-01) public; Git geçmişi değiştirilmez, force push yapılmaz.
- **Adres:** https://bilsemcode.github.io/dkk-nexus/
- **Ön koşul (bir kez):** Settings → Pages → Build and deployment → Source: **GitHub Actions**.
- **İş akışı:** `.github/workflows/pages.yml` — her `main` push'unda: önbellek listesi kontrolü → yayın paketi (`tools/build-site.mjs`) → **güvenlik denetimi** (`tools/audit-site.mjs`) → yayın → canlı adres testi (`tools/e2e/pages_live.e2e.py`). Elle yeniden sınama: `Actions → Live check → Run workflow`.

## Yayın paketine ne girer?
Yalnızca uygulama dosyaları (`index.html`, `src/`, `assets/`, `manifest.webmanifest`, `sw.js`, `sw-precache.js`), sentetik test Excel'i ve `.nojekyll`. Belgeler, eski sayfalar, testler, doğrulama betikleri ve araştırma verisi yayın paketine girmez (depo public olduğu için kaynak dosyalar GitHub'da görünür; yayın adresinde yalnızca uygulama vardır).

## Güvenlik denetimi
`node tools/audit-site.mjs <paket>`: izinli konum/dosya türleri; belge/veri/betik dosyası yok; Google Apps Script/E-Tablo/Drive bağlantısı ve kimliği, Supabase, API anahtarı/token, özel anahtar, JWT, şifre ataması, e-posta, 11 haneli kimlik benzeri sayı, mock uç noktası, araştırma belgesi göndermesi yok; test Excel'i depodakiyle aynı ve tüm satırları `test_fixture`. İhlalde yayın durur (sahte sızıntıyla sınandı).

## Canlı test kapsamı
HTTPS; `sw.js`/modüller JavaScript MIME; manifest MIME; alt dizin (`/dkk-nexus/`) uyumu; service worker kapsamı = yayın kökü; sayfanın SW denetiminde olması; önbellek = liste; Chrome kurulabilirliği; test Excel'inin yayından okunması ve dosya olarak yüklenmesi; sonuç ve Eşik dosyalarının indirilmesi; tüm modüllerin veriyle açılması; bağlantı kesilince "Çevrimdışı" rozeti ve modüllerin çevrimdışı açılması; dış istek yok.
