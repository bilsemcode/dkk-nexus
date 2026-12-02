// DKK NEXUS — çevrimdışı önbellek listesi üreticisi.
// Kullanım: node tools/build-precache.js          → sw-precache.js yazar
//           node tools/build-precache.js --check  → güncel değilse 1 ile çıkar (testler de aynı işlevi çağırır)
// Liste src/ + assets/ + index.html + manifest.webmanifest dosyalarının yoludur; sürüm = bu dosyaların ve sw.js'in içeriklerinin SHA-256 özeti.
// Deney/arastirmaci/mobil gibi eski sayfalar ve test-data/ listeye GİRMEZ (service worker onlara dokunmaz).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..');
const DIRS = ['src', 'assets'];
const FILES = ['index.html', 'manifest.webmanifest', 'deney/index.html', 'deney2/index.html', 'deney2/deney2.css', 'deney2/deney2.js']; // deney: katılımcı ekranı (yayında önizleme/test kopyası, tools/build-site.mjs)
export const OUT = 'sw-precache.js';

function walk(dir, out) {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
    const rel = dir + '/' + e.name;
    if (e.isDirectory()) walk(rel, out); else if (!e.name.startsWith('.')) out.push(rel);
  }
  return out;
}

export function buildPrecache(root = ROOT) {
  const files = [...FILES, ...DIRS.flatMap(d => walk(d, []))].filter(f => fs.existsSync(path.join(root, f))).sort();
  const hash = crypto.createHash('sha256');
  hash.update('sw.js\0'); hash.update(fs.readFileSync(path.join(root, 'sw.js'))); hash.update('\0');
  const ep = path.join(root, 'deploy/deney-sheets-endpoint.txt'); if (fs.existsSync(ep)) { hash.update('deney-endpoint\0'); hash.update(fs.readFileSync(ep)); hash.update('\0'); } // gerçek kayıt adresi değişince sürüm değişir
  const site = path.join(root, 'tools/build-site.mjs'); if (fs.existsSync(site)) { hash.update('build-site\0'); hash.update(fs.readFileSync(site)); hash.update('\0'); } // yayın dönüşümü (deney önizlemesi) değişince de sürüm değişir // service worker mantığı değişince de sürüm değişir (sw.js listede değildir)
  for (const f of files) { hash.update(f + '\0'); hash.update(fs.readFileSync(path.join(root, f))); hash.update('\0'); }
  const version = hash.digest('hex').slice(0, 12);
  const body = `// Otomatik üretildi: node tools/build-precache.js — elle düzenlemeyin.\n// Sürüm = dosya içeriklerinin SHA-256 özeti (ilk 12 hane); herhangi bir dosya değişince service worker güncellenir.\nself.NEXUS_PRECACHE = ${JSON.stringify({ version, files }, null, 1)};\n`;
  return { version, files, body };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { body, files, version } = buildPrecache();
  const target = path.join(ROOT, OUT);
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
    if (cur !== body) { console.error(`${OUT} güncel değil — çalıştırın: node tools/build-precache.js`); process.exit(1); }
    console.log(`${OUT} güncel (${files.length} dosya, sürüm ${version})`);
  } else { fs.writeFileSync(target, body); console.log(`${OUT} yazıldı: ${files.length} dosya, sürüm ${version}`); }
}
