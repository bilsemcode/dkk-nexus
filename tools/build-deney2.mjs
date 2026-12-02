// Deney 2 (alternatif arayüz): deney2/index.html = deney/index.html + yalnızca iki satır (deney2.css ve deney2.js) + sayfa başlığı.
// Deney betiği, senaryolar, seçenekler, rastgeleleştirme, süre ölçümü ve kayıt mantığı BİREBİR aynıdır (tek kaynak: deney/index.html).
// Kullanım: node tools/build-deney2.mjs  (deney/index.html değişince yeniden çalıştırılır; tests/deney2.test.js eşitliği denetler)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const D2_HEAD = '<link rel="stylesheet" href="deney2.css">';
export const D2_TAIL = '<script src="deney2.js"></script>';
// base: tasarım dosyalarının göreli yolu ('' → deney2/ içinde; '../deney2/' → yayında deney/ sayfası yeni tasarımı kullanır)
export function makeDeney2(html, base = '') {
  const swaps = [['<title>Dijital Grup İletişimi Araştırması</title>', '<title>Dijital Grup İletişimi Araştırması · Tasarım 2</title>'], ['</head>', D2_HEAD.replace('deney2.css', base + 'deney2.css') + '\n</head>'], ['</body>', D2_TAIL.replace('deney2.js', base + 'deney2.js') + '\n</body>']];
  for (const [a, b] of swaps) { if (html.split(a).length !== 2) throw new Error('deney2: beklenen işaret tam bir kez bulunamadı → ' + a); html = html.replace(a, b); }
  if (!html.startsWith('<!doctype html>\n')) throw new Error('deney2: doctype bulunamadı');
  return html.replace('<!doctype html>\n', '<!doctype html>\n<!-- OTOMATİK ÜRETİLDİ: tools/build-deney2.mjs — elle düzenlemeyin; kaynak deney/index.html -->\n');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = makeDeney2(fs.readFileSync(path.join(ROOT, 'deney/index.html'), 'utf8'));
  fs.writeFileSync(path.join(ROOT, 'deney2/index.html'), out); console.log('deney2/index.html yazıldı (' + out.length + ' bayt)');
}
