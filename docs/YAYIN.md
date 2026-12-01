# Yayın (GitHub Pages) — DKK NEXUS

- **Kaynak depo:** `bilsemcode/dkk-nexus` — PRIVATE kalır; Git geçmişi değiştirilmez, force push yapılmaz.
- **Yayın deposu:** `bilsemcode/dkk-nexus-web` — public; yalnızca derlenmiş uygulama dosyaları (tek dal `main`).
- **Adres:** https://bilsemcode.github.io/dkk-nexus-web/ (Settings → Pages → Deploy from a branch → `main` / `(root)`).

## Yayın paketine ne girer?
`tools/build-site.mjs`: çevrimdışı önbellek listesindeki uygulama dosyaları (`index.html`, `src/`, `assets/`, `manifest.webmanifest`), `sw.js`, `sw-precache.js`, sentetik test Excel'i ve `.nojekyll`. **Girmez:** belgeler (`docs/`, `*.md`), eski sayfalar (`deney/`, `arastirmaci/`, `protokol/`, `uzman-degerlendirme/` …), testler, doğrulama betikleri, araştırma verisi, rapor.

## Güvenlik denetimi (her yayında zorunlu)
`node tools/audit-site.mjs <paket>`: izinli konum ve dosya türleri; belge/veri/betik dosyası yok; Google Apps Script / E-Tablo / Drive bağlantısı ve kimliği, Supabase, API anahtarı/token, özel anahtar, JWT, şifre ataması, e-posta, 11 haneli kimlik benzeri sayı, mock uç noktası ve araştırma belgesi göndermesi yok; test Excel'i depodakiyle aynı ve tüm satırları `test_fixture`. İhlalde yayın durur. (Sahte sızıntıyla sınandı: yakalıyor.)

## Kontrollü otomatik dağıtım
`Actions → Publish web → Run workflow` (yalnızca elle): birim testleri → paket → denetim → yayın deposuna normal push → canlı adres testi (`tools/e2e/pages_live.e2e.py`: HTTPS, MIME, service worker kapsamı, önbellek, kurulabilirlik, Excel okuma/yükleme, dosya indirme, tüm modüller, çevrimdışı).

**Bir kez yapılacak kurulum (depo sahibi):**
1. Kendi bilgisayarınızda: `ssh-keygen -t ed25519 -f dkk_web_deploy -N "" -C dkk-nexus-publish`
2. `dkk-nexus-web` → Settings → Deploy keys → Add deploy key: `dkk_web_deploy.pub` içeriği, **Allow write access** işaretli.
3. `dkk-nexus` → Settings → Secrets and variables → Actions → New repository secret: ad `WEB_DEPLOY_KEY`, değer `dkk_web_deploy` (özel anahtar) içeriği.
4. Özel anahtar dosyasını bilgisayarınızdan silin. Anahtarı kimseyle (sohbet dahil) paylaşmayın.

Canlı adresi yeniden sınamak için: `Actions → Live check → Run workflow`.
