// Yayın paketi: YALNIZCA uygulama dosyaları (çevrimdışı önbellek listesi + sw.js + sw-precache.js) ve sentetik test Excel'i.
// Eski sayfalar, testler, belgeler, doğrulama dosyaları ve araştırma verisi yayına girmez. Kullanım: node tools/build-site.mjs <çıkış>
// deney/index.html yayına ÖNİZLEME / TEST kopyası olarak girer (kaynak dosya değişmez): uç noktalar kapatılır, istekler tarayıcı içinde
// karşılanır (hiçbir yanıt ağa, sunucuya ya da veri tabanına gitmez), görünür test bandı eklenir. Senaryolar ve akış aynıdır.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPrecache } from './build-precache.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || path.join(ROOT, '_site'));


// Deney önizlemesi: her değişiklik birebir eşleşmeyle yapılır; kaynak değişip eşleşme bulunamazsa yayın durur (sessiz bozulma yok).
export function previewExperiment(html) {
  const NOSERVER = 'https://kayit-gonderilmez.invalid';
  const swaps = [
    ['const SHEETS_ENDPOINT="http://127.0.0.1:8787/mock";', 'const SHEETS_ENDPOINT=""; // yayın önizlemesi: sunucu yok'],
    ['const SUPABASE_URL="http://127.0.0.1:8787/mock-supabase";', `const SUPABASE_URL="${NOSERVER}"; // yayın önizlemesi: istekler tarayıcı içinde karşılanır`],
    ['const SUPABASE_KEY="MOCK-NO-KEY";', 'const SUPABASE_KEY="";'],
    ['"Bu oturumun kayıtları sunucuya aktarıldı."', '"Test modu: yanıtlar hiçbir sunucuya gönderilmedi; yalnızca bu cihazda işlendi ve silindi."'],
    ['setSync(r.ok?"Bağlantı hazır":"Bağlantı denetlenemedi",r.ok?"ok":"bad");', 'setSync("Test modu · kayıt gönderilmez","ok");'],
  ];
  for (const [a, b] of swaps) { if (!html.includes(a)) throw new Error('deney önizlemesi: beklenen kod bulunamadı → ' + a.slice(0, 60)); html = html.replace(a, b); }
  const shim = `<script>/* YAYIN ÖNİZLEMESİ (tools/build-site.mjs): deneyin ağ istekleri bu sayfada karşılanır; hiçbir yanıt sunucuya ya da veri tabanına gönderilmez. */
(()=>{const real=window.fetch.bind(window);window.fetch=(u,o)=>{const s=String(u&&u.url||u);if(s.startsWith("${NOSERVER}")){if(/next_main_v1_participant_code/.test(s))return Promise.resolve(new Response(JSON.stringify("K9"+String(Math.floor(Math.random()*1e5)).padStart(5,"0")),{status:200,headers:{"Content-Type":"application/json"}}));return Promise.resolve(new Response(null,{status:204}));}return real(u,o);};})();
</script>
`;
  const banner = '<div class="dkk-preview" role="note" data-preview="test" style="margin:0;padding:8px 14px;background:#fff7e6;border-bottom:2px solid #e3b05a;color:#6a4204;font:600 13px/1.4 system-ui,sans-serif;text-align:center">Test modu: yanıtlar hiçbir sunucuya veya veri tabanına gönderilmez; katılımcı kodu bu cihazda üretilen bir test kodudur. <a href="../" style="color:#0b5d57">DKK NEXUS\'a dön</a></div>';
  if (!html.includes('<body>') || !html.includes('<script>\n// Participant sessions')) throw new Error('deney önizlemesi: gövde/betik başlangıcı bulunamadı');
  return html.replace('<body>', '<body>\n' + banner).replace('<script>\n// Participant sessions', shim + '<script>\n// Participant sessions');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pre = buildPrecache(ROOT);
  const files = [...pre.files, 'sw.js', 'sw-precache.js', 'test-data/DKK_NEXUS_Panel_Test_Verisi.xlsx'];
  fs.rmSync(OUT, { recursive: true, force: true });
  for (const f of files) { const d = path.join(OUT, f); fs.mkdirSync(path.dirname(d), { recursive: true }); if (f === 'deney/index.html') fs.writeFileSync(d, previewExperiment(fs.readFileSync(path.join(ROOT, f), 'utf8'))); else fs.copyFileSync(path.join(ROOT, f), d); }
  fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
  console.log(`yayın paketi: ${OUT} (${files.length} dosya, sürüm ${pre.version})`);
}
