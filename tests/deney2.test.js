// Deney 2 (alternatif arayüz): aynı deney motoru, yalnızca sunum katmanı; her zaman önizleme/test kopyası.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeDeney2 } from '../tools/build-deney2.mjs';
import { previewDeney2, previewExperiment } from '../tools/build-site.mjs';
const rd = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const src = rd('deney/index.html'), d2 = rd('deney2/index.html'), js = rd('deney2/deney2.js'), css = rd('deney2/deney2.css');
const scripts = h => [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
test('deney2/index.html güncel: deney/index.html + yalnızca tasarım satırları (tools/build-deney2.mjs çalıştırılmalı)', () => assert.equal(d2, makeDeney2(src)));
test('iki ekran birebir aynı deney betiğini, senaryoları ve stilleri kullanır', () => {
  assert.deepEqual(scripts(d2), scripts(src));
  const strip = h => h.replace(/<!-- OTOMATİK[^\n]*\n/, '').replace(' · Tasarım 2', '').replace('<link rel="stylesheet" href="deney2.css">\n', '').replace('<script src="deney2.js"></script>\n', '');
  assert.equal(strip(d2), src);
});
test('deney2 yayın kopyası her zaman önizleme/test: sunucu adresi yok, test bandı var, yerel kuyruk anahtarları ayrı', () => {
  const out = previewDeney2(d2);
  assert.ok(out.includes('data-preview="test"') && out.includes('const SHEETS_ENDPOINT="";') && !out.includes('127.0.0.1') && !out.includes('dkk-deney-mode'));
  assert.ok(out.includes('dkk_d2_preview_pending') && out.includes('dkk_d2_preview_meta_pending') && !out.includes('"dkk_v1_main_pending"'));
  assert.ok(previewExperiment(src).includes('"dkk_v1_main_pending"'), 'deney/ anahtarları değişmez');
});
test('tasarım betiği deney durumunu değiştirmez ve koşul/kategori/amaç bilgisi göstermez', () => {
  assert.equal(/\bstate\.[A-Za-z_]+\s*(=(?!=)|\+\+|--|\+=|-=)/.test(js), false, 'state yalnızca okunur');
  assert.equal(/localStorage|sessionStorage|fetch\(|XMLHttpRequest|sendBeacon/.test(js), false, 'ağ/depolama erişimi yok');
  for (const w of ['savunucu', 'savunan', 'koşul', 'kritik', 'hipotez', 'defender', 'condition', 'Kamusal savunma', 'Saldırgana destek', 'Sessiz kalma', 'Özel destek', 'Bildirme']) assert.equal(js.includes(w), false, w);
});
test('seçenek kartları ve mesaj balonları için öğeye özgü (sıraya/içeriğe bağlı) stil yok', () => {
  assert.equal(/\.choice:nth-child\((?!n\))|\.choice:(first|last)-child|\.msg:nth-child|\.msg:(first|last)-child|\.choice:hover[^{]*\{[^}]*(transform|box-shadow:[^;n])/.test(css), false);
  assert.ok(/\.choice:hover,body\.d2 \.choice:focus\{background:var\(--card\);border-color:var\(--line\)/.test(css), 'hover vurgusu nötr');
});
test('yayın: deney/ yeni tasarımı ../deney2/ yolundan kullanır; gerçek kayıt kopyası iki adreste aynı motoru ve adresi taşır', async () => {
  const { liveExperiment } = await import('../tools/build-site.mjs');
  const URL_OK = 'https://script.google.com/macros/s/TESTONLY_notarealdeployment_1234567890/exec';
  const main = liveExperiment(makeDeney2(src, '../deney2/'), URL_OK), alt = liveExperiment(d2, URL_OK);
  assert.ok(main.includes('href="../deney2/deney2.css"') && main.includes('src="../deney2/deney2.js"'));
  assert.deepEqual(scripts(main), scripts(alt));
  assert.ok(!main.includes('data-preview="test"') && !alt.includes('data-preview="test"'));
});
