// Yayın paketi güvenlik denetimi: tools/build-site.mjs çıktısı public depoya gitmeden ÖNCE çalışır; ihlalde çıkış kodu 1.
// Denetlenen: yalnızca izinli dosya türleri ve dizinler; belge/araştırma/eski sayfa yok; üretim bağlantısı, Google E-Tablo/Script kimliği,
// Supabase, anahtar/token/şifre, e-posta, TC kimlik benzeri sayı yok; test Excel'i depodakiyle aynı ve yalnızca test_fixture satırları.
// Kullanım: node tools/audit-site.mjs <paket_klasörü>
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readTabularFile } from '../src/core/io/tabular.js';
import { autoMap, applyMapping } from '../src/core/io/schema.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.resolve(process.argv[2] || path.join(ROOT, '_site'));
const ALLOWED_TOP = new Set(['index.html', 'manifest.webmanifest', 'sw.js', 'sw-precache.js', '.nojekyll', 'src', 'assets', 'test-data', 'deney', 'deney2']);
const ALLOWED_EXT = new Set(['.html', '.js', '.css', '.svg', '.png', '.webp', '.woff', '.webmanifest', '.txt', '.xlsx', '']);
const TEST_XLSX = 'test-data/DKK_NEXUS_Panel_Test_Verisi.xlsx';
// Gerçek kayıt kopyasında (dkk-deney-mode=live) deney/index.html tek bir Apps Script /exec adresi taşıyabilir; biçimi aşağıda ayrıca denetlenir.
const LIVE_DENEY = (() => { try { return fs.readFileSync(path.join(DIR, 'deney/index.html'), 'utf8').includes('<meta name="dkk-deney-mode" content="live">'); } catch { return false; } })();
const FORBIDDEN = [
  [/script\.google(usercontent)?\.com/i, 'Google Apps Script adresi'], [/docs\.google\.com\/spreadsheets/i, 'Google E-Tablo bağlantısı'],
  [/drive\.google\.com/i, 'Google Drive bağlantısı'], [/\b1[A-Za-z0-9_-]{32,}\b/, 'Google kimliğine benzeyen dizi'], [/AKfy[0-9A-Za-z_-]{8,}/, 'Apps Script dağıtım kimliği'],
  [/supabase\.(co|in)/i, 'Supabase adresi'], [/sb_(publishable|secret)_/i, 'Supabase anahtarı'], [/service[_]role/i, 'service role anahtarı'],
  [/AIza[0-9A-Za-z_-]{20,}/, 'Google API anahtarı'], [/gh[pousr]_[0-9A-Za-z]{20,}|github_pat_/, 'GitHub token'], [/sk-[A-Za-z0-9]{20,}/, 'API anahtarı'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY/, 'özel anahtar'], [/eyJhbGciOi[0-9A-Za-z_-]{10,}/, 'JWT'], [/(password|passwd|secret|api[_-]?key)\s*[:=]\s*['"][^'"]{6,}['"]/i, 'şifre/anahtar ataması'],
  [/[A-Za-z0-9._%+-]+@(?!example\.)[A-Za-z0-9.-]+\.(com|net|org|edu|gov|tr|io)\b/i, 'e-posta adresi'], [/\b[1-9][0-9]{10}\b/, 'TC kimlik benzeri 11 haneli sayı'],
  [/127\.0\.0\.1:8787|mock-server/i, 'geliştirme mock uç noktası'], [/BILIMSEL_DENETIM|rapor taslağı|2204-A rapor/i, 'araştırma belgesi göndermesi'],
];
const problems = [], files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isSymbolicLink()) problems.push('sembolik bağlantı: ' + path.relative(DIR, p)); else if (e.isDirectory()) walk(p); else files.push(path.relative(DIR, p).split(path.sep).join('/')); } })(DIR);
for (const f of files) {
  const top = f.split('/')[0], ext = path.extname(f).toLowerCase();
  if (!ALLOWED_TOP.has(top)) problems.push('izinsiz konum: ' + f);
  if (!ALLOWED_EXT.has(ext)) problems.push('izinsiz dosya türü: ' + f);
  if (/\.(md|pdf|docx?|pptx?|csv|json|zip|R|py|gs|sqlite|db)$/i.test(f)) problems.push('belge/veri/betik dosyası: ' + f);
  if (top === 'test-data' && f !== TEST_XLSX) problems.push('izinsiz test-data dosyası: ' + f);
  if (['.js', '.html', '.css', '.svg', '.webmanifest', '.txt'].includes(ext)) {
    let text = fs.readFileSync(path.join(DIR, f), 'utf8');
    if (LIVE_DENEY && f === 'src/modules/research/backup.js') text = text.replace(fs.readFileSync(path.join(ROOT, 'deploy/deney-sheets-endpoint.txt'), 'utf8').trim(), '');
    for (const [re, what] of FORBIDDEN) { const m = text.match(re); if (m && !(f.startsWith('assets/fonts/OFL') && what === 'e-posta adresi') && !(LIVE_DENEY && (f === 'deney/index.html' || f === 'deney2/index.html') && (what === 'Google Apps Script adresi' || what === 'Apps Script dağıtım kimliği'))) problems.push(`${what}: ${f} → ${m[0].slice(0, 40)}`); }
  }
}
// Test Excel'i: depodaki dosyayla birebir aynı ve tüm satırlar sentetik (data_origin = test_fixture)
if (files.includes(TEST_XLSX)) {
  const a = fs.readFileSync(path.join(DIR, TEST_XLSX)), b = fs.readFileSync(path.join(ROOT, TEST_XLSX)), sha = x => crypto.createHash('sha256').update(x).digest('hex');
  if (sha(a) !== sha(b)) problems.push('test Excel\'i depodakinden farklı');
  const tab = await readTabularFile({ name: 'x.xlsx', arrayBuffer: async () => a.buffer.slice(a.byteOffset, a.byteOffset + a.byteLength) });
  const sh = tab.sheets.find(s => s.name === 'Kararlar') || tab.sheets[0], res = applyMapping(sh, autoMap(sh.headers).mapping);
  const bad = res.valid.filter(r => r.data_origin !== 'test_fixture').length + res.invalid.length;
  if (!res.valid.length || bad) problems.push(`test Excel'inde sentetik olmayan/geçersiz satır: ${bad}`);
}
// Deney önizlemesi: sunucu adresi yok, test bandı ve istek karşılayıcı var
if (files.includes('deney/index.html')) { const d = fs.readFileSync(path.join(DIR, 'deney/index.html'), 'utf8');
  if (d.includes('<meta name="dkk-deney-mode" content="live">')) { // gerçek kayıt: yalnızca tek bir Apps Script /exec adresi; Supabase/mock yok, test bandı yok
    const m = d.match(/const SHEETS_ENDPOINT="([^"]*)"/); if (!m || !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/.test(m[1]) || !/const SUPABASE_URL="";/.test(d) || d.includes('data-preview="test"') || /supabase\.co/i.test(d)) problems.push('deney gerçek kayıt kopyası beklenen biçimde değil');
  } else if (!d.includes('data-preview="test"') || !d.includes('kayit-gonderilmez.invalid') || /const SHEETS_ENDPOINT="[^"]+"/.test(d)) problems.push('deney önizlemesi test modunda değil'); }
// Deney 2: her zaman önizleme/test (sunucu adresi yok, test bandı ve ayrı yerel kuyruk anahtarı var)
if (files.includes('deney2/index.html')) { const d = fs.readFileSync(path.join(DIR, 'deney2/index.html'), 'utf8'), main = files.includes('deney/index.html') ? fs.readFileSync(path.join(DIR, 'deney/index.html'), 'utf8') : '';
  const ep = h => (h.match(/const SHEETS_ENDPOINT="([^"]*)"/) || [])[1];
  if (LIVE_DENEY) { if (!d.includes('<meta name="dkk-deney-mode" content="live">') || ep(d) !== ep(main) || d.includes('data-preview="test"') || !main.includes('../deney2/deney2.css')) problems.push('deney2 gerçek kayıt kopyası deney/ ile aynı biçimde değil'); }
  else if (!d.includes('data-preview="test"') || !d.includes('kayit-gonderilmez.invalid') || /const SHEETS_ENDPOINT="[^"]+"/.test(d) || !d.includes('dkk_d2_preview_pending') || d.includes('dkk-deney-mode')) problems.push('deney2 önizleme/test modunda değil'); }
for (const must of ['index.html', 'sw.js', 'sw-precache.js', 'manifest.webmanifest', 'deney/index.html']) if (!files.includes(must)) problems.push('eksik zorunlu dosya: ' + must);
if (problems.length) { console.error('YAYIN PAKETİ DENETİMİ BAŞARISIZ:\n - ' + problems.join('\n - ')); process.exit(1); }
console.log(`yayın paketi denetimi geçti: ${files.length} dosya; belge/araştırma verisi/üretim bağlantısı/kimlik/anahtar yok; test Excel'i yalnızca sentetik satır.`);
