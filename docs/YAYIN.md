# Yayın (GitHub Pages) — DKK NEXUS

- **Depo:** `bilsemcode/dkk-nexus` — kullanıcı kararıyla (2026-12-01) public; Git geçmişi değiştirilmez, force push yapılmaz.
- **Adres:** https://bilsemcode.github.io/dkk-nexus/
- **Ön koşul (bir kez):** Settings → Pages → Build and deployment → Source: **GitHub Actions**.
- **İş akışı:** `.github/workflows/pages.yml` — her `main` push'unda: önbellek listesi kontrolü → yayın paketi (`tools/build-site.mjs`) → **güvenlik denetimi** (`tools/audit-site.mjs`) → yayın → canlı adres testi (`tools/e2e/pages_live.e2e.py`). Elle yeniden sınama: `Actions → Live check → Run workflow`.

## Yayın paketine ne girer?
Yalnızca uygulama dosyaları (`index.html`, `src/`, `assets/`, `manifest.webmanifest`, `sw.js`, `sw-precache.js`), sentetik test Excel'i ve `.nojekyll`. Belgeler, eski sayfalar, testler, doğrulama betikleri ve araştırma verisi yayın paketine girmez (depo public olduğu için kaynak dosyalar GitHub'da görünür; yayın adresinde yalnızca uygulama vardır).

**Deney ekranı (`deney/`) — test modu:** `deney/index.html` yayına bir önizleme/test kopyası olarak girer; depodaki kaynak dosya değişmez. `tools/build-site.mjs` yayın sırasında: Sheets/Supabase uç noktalarını kapatır (`SHEETS_ENDPOINT=""`, sunucu adresi `https://kayit-gonderilmez.invalid`), deneyin istek çağrılarını sayfa içinde yanıtlayan küçük bir karşılayıcı ekler (katılımcı kodu yalnızca cihazda üretilen `K9…` test kodudur; yanıtlar ağa, sunucuya ya da veri tabanına gitmez), görünür bir "Test modu" bandı ekler ve "Bağlantı hazır / sunucuya aktarıldı" metinlerini test moduna uygun biçimde değiştirir. Senaryolar, koşullar, seçenekler, sıralama ve süre ölçümü aynıdır. Beklenen kod satırı bulunamazsa yayın durur. `deney/index.html` çevrimdışı önbellek listesindedir; service worker `deney/` adresini `deney/index.html` ile karşılar. Üretim bağlantısı için ayrı kullanıcı onayı gerekir.

## Güvenlik denetimi
`node tools/audit-site.mjs <paket>`: izinli konum/dosya türleri; belge/veri/betik dosyası yok; Google Apps Script/E-Tablo/Drive bağlantısı ve kimliği, Supabase, API anahtarı/token, özel anahtar, JWT, şifre ataması, e-posta, 11 haneli kimlik benzeri sayı, mock uç noktası, araştırma belgesi göndermesi yok; test Excel'i depodakiyle aynı ve tüm satırları `test_fixture`. İhlalde yayın durur (sahte sızıntıyla sınandı).

## Canlı test kapsamı
HTTPS; `sw.js`/modüller JavaScript MIME; manifest MIME; alt dizin (`/dkk-nexus/`) uyumu; service worker kapsamı = yayın kökü; sayfanın SW denetiminde olması; önbellek = liste; Chrome kurulabilirliği; test Excel'inin yayından okunması ve dosya olarak yüklenmesi; sonuç ve Eşik dosyalarının indirilmesi; tüm modüllerin veriyle açılması; bağlantı kesilince "Çevrimdışı" rozeti ve modüllerin çevrimdışı açılması; dış istek yok.
Deney: `deney/` 200 ve test bandı var, üretim/mock adresi yok; masaüstü ve mobilde (390 px) alıştırma → katılımcı kodu → 1. senaryo yanıtlanır (2/30), bu sırada yayın kökü dışına hiçbir istek gitmez; mobilde yatay taşma yok; çevrimdışı `deney/` açılır.
