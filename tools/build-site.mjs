// Yayın paketi: YALNIZCA uygulama dosyaları (çevrimdışı önbellek listesi + sw.js + sw-precache.js) ve sentetik test Excel'i.
// Eski sayfalar, testler, belgeler, doğrulama dosyaları ve araştırma verisi yayına girmez. Kullanım: node tools/build-site.mjs <çıkış>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPrecache } from './build-precache.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || path.join(ROOT, '_site'));
const pre = buildPrecache(ROOT);
const files = [...pre.files, 'sw.js', 'sw-precache.js', 'test-data/DKK_NEXUS_Panel_Test_Verisi.xlsx'];
fs.rmSync(OUT, { recursive: true, force: true });
for (const f of files) { const d = path.join(OUT, f); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), d); }
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log(`yayın paketi: ${OUT} (${files.length} dosya, sürüm ${pre.version})`);
