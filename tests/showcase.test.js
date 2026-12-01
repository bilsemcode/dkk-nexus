import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SCENES, TOTAL_MS, MAX_TICK_MS, sceneStart, sceneIndexAt, advanceClock, fmtClock, MODEL, modelConfig, runModel, sweepModel, EXAMPLES, exampleRows, analyzeExample,
  verdictDistribution, rowsHash, tamperRow, TAMPER_INDEX, hashDiff, resultSignature, externalResourceCount, SAMPLE,
} from '../src/core/showcase/show.js';

test('zaman çizelgesi: toplam tam 90 sn, sahne sınırları ve süre biçimi', () => {
  assert.equal(TOTAL_MS, 90000); assert.equal(SCENES.length, 6); assert.equal(SCENES.reduce((a, s) => a + s.ms, 0), 90000);
  assert.equal(new Set(SCENES.map(s => s.id)).size, 6);
  assert.deepEqual(SCENES.map((_, i) => sceneStart(i)), [0, 12000, 30000, 54000, 70000, 80000]); assert.equal(sceneStart(6), 90000);
  assert.equal(sceneIndexAt(0), 0); assert.equal(sceneIndexAt(11999), 0); assert.equal(sceneIndexAt(12000), 1); assert.equal(sceneIndexAt(79999), 4); assert.equal(sceneIndexAt(80000), 5); assert.equal(sceneIndexAt(90000), 5); assert.equal(sceneIndexAt(-5), 0); assert.equal(sceneIndexAt(1e9), 5);
  assert.equal(fmtClock(0), '0:00'); assert.equal(fmtClock(59999), '0:59'); assert.equal(fmtClock(61000), '1:01'); assert.equal(fmtClock(90000), '1:30'); assert.equal(fmtClock(1e9), '1:30');
});

test('saat: yalnızca oynatılırken ilerler, dt üst sınırlıdır, 90 sn\'de durur ve biter', () => {
  const paused = advanceClock({ ms: 5000, playing: false, finished: false }, 100); assert.equal(paused.ms, 5000);
  const big = advanceClock({ ms: 5000, playing: true, finished: false }, 60000); assert.equal(big.ms, 5000 + MAX_TICK_MS); // arka plan sekmesi sıçratmaz
  assert.equal(advanceClock({ ms: 5000, playing: true, finished: false }, -50).ms, 5000);
  let s = { ms: 89900, playing: true, finished: false }; s = advanceClock(s, 200); assert.equal(s.ms, 90000); assert.equal(s.finished, true); assert.equal(s.playing, false);
  const after = advanceClock(s, 200); assert.equal(after.ms, 90000);
  // 90 sn gerçek zamanlı tik akışı (100 ms) ≈ 900 tik
  let c = { ms: 0, playing: true, finished: false }, ticks = 0; while (!c.finished && ticks < 2000) { c = advanceClock(c, 100); ticks++; } assert.equal(ticks, 900);
});

test('örnek veri: belirlenimci, 600 satır, 60 sanil katılımcı × 10 karar, ikili sonuç, 0/4…4/4 dengeli', () => {
  for (const e of EXAMPLES) {
    const a = exampleRows(e.id), b = exampleRows(e.id); assert.deepEqual(a, b);
    assert.equal(a.length, SAMPLE.participants * SAMPLE.repeats * 5); assert.equal(new Set(a.map(r => r.participant_code)).size, SAMPLE.participants);
    assert.ok(a.every(r => (r.public_defend === 0 || r.public_defend === 1) && r.defender_count >= 0 && r.defender_count <= 4 && /^V\d{3}$/.test(r.participant_code)));
    for (let k = 0; k <= 4; k++) assert.equal(a.filter(r => r.defender_count === k).length, SAMPLE.participants * SAMPLE.repeats);
    assert.notDeepEqual(a, exampleRows(e.id, e.seed + 1));
  }
});

test('örnek analiz: gösterilen her örnek motorda beklenen kararı verir (gerçek analiz, sabit sonuç yok)', () => {
  for (const e of EXAMPLES) {
    const { rows, result } = analyzeExample(e.id);
    assert.equal(result.kind, e.expect, e.id); assert.equal(result.bootstrap.seed, SAMPLE.bootSeed); assert.equal(result.cells.length, 5);
    assert.equal(result.bootstrap.cellProbability.length, 5); assert.equal(rows.length, 600);
    result.cells.forEach((c, i) => { const rr = rows.filter(r => r.defender_count === i); assert.ok(Math.abs(c.p - rr.reduce((a, r) => a + r.public_defend, 0) / rr.length) < 1e-12); });
  }
  const jump = analyzeExample('jump').result, none = analyzeExample('none').result; assert.ok(jump.nonlinearity.p < 0.01); assert.ok(none.slope.p > 0.05);
});

test('dürüstlük: aynı desenle 100 farklı üretimin karar dağılımı beklenen karara çoğunlukla, ama %100 değil, uyar', () => {
  const need = { linear: 85, jump: 75, none: 70 }; // ölçülen: ≈94 / ≈86 / ≈79
  for (const e of EXAMPLES) {
    const d = verdictDistribution(e.id); assert.equal(Object.values(d.counts).reduce((a, b) => a + b, 0), 100);
    assert.ok(d.matches >= need[e.id], `${e.id}: ${d.matches}`); assert.ok(d.matches < 100, `${e.id}: yanlış karar payı gizlenemez`);
  }
  assert.deepEqual(verdictDistribution('jump'), verdictDistribution('jump'));
});

test('model: tüm ayarlar sınırlı; 0 destekçide yayılma yok; iç içe tohumlarla tek koşu monoton; 5→6 arasında eşik', () => {
  assert.ok(MODEL.thresholdMean - 3.5 * MODEL.sd > 0); // kendiliğinden yayılma yapaylığı yok
  for (const bad of [-3, 99, NaN, undefined, 2.6]) { const k = modelConfig(bad).seeds.count; assert.ok(Number.isInteger(k) && k >= 0 && k <= MODEL.maxSeeds); }
  assert.equal(runModel(0).counts.at(-1), 0); assert.equal(runModel(0).summary.outcome, 'stalled'); assert.equal(runModel(5).summary.outcome, 'partial'); assert.equal(runModel(6).summary.outcome, 'spread'); // 'spread' = hedefe (yarıya) ulaşıldı
  const finals = Array.from({ length: MODEL.maxSeeds + 1 }, (_, k) => runModel(k).counts.at(-1));
  for (let i = 1; i < finals.length; i++) assert.ok(finals[i] >= finals[i - 1], finals.join(','));
  assert.ok(finals[5] < MODEL.n * MODEL.target && finals[6] >= MODEL.n * MODEL.target, finals.join(',')); // sahnede anlatılan geçiş; ayar değişirse bu test uyarır
  assert.deepEqual(runModel(4).counts, runModel(4).counts); assert.equal(runModel(3).counts[0], 3);
  // aynı kişiler ve ağ: kaydırıcı yalnızca başlangıç destekçi sayısını değiştirir
  const a = runModel(2).sim.net.edges, b = runModel(9).sim.net.edges; assert.deepEqual(a, b);
});

test('model süpürmesi: 0 destekçide %0, yüksek destekçide yüksek, belirlenimci', () => {
  const sw = sweepModel(); assert.equal(sw.length, MODEL.maxSeeds + 1); assert.equal(sw[0].reached, 0); assert.ok(sw[3].rate < 0.1); assert.ok(sw[10].rate >= 0.95);
  assert.ok(sw.every(x => x.reps === MODEL.reps && x.reached >= 0 && x.reached <= x.reps)); assert.deepEqual(sweepModel().map(x => x.reached), sw.map(x => x.reached));
});

test('bütünlük: özet belirlenimci; tek değer değişince tamamen değişir; satır silinmez; özgün dizi değişmez', async () => {
  const { rows } = analyzeExample('jump'), snapshot = JSON.stringify(rows), h0 = await rowsHash(rows), h1 = await rowsHash(rows.map(r => ({ ...r })));
  assert.match(h0, /^[0-9a-f]{64}$/); assert.equal(h0, h1);
  const tm = tamperRow(rows, TAMPER_INDEX); assert.equal(JSON.stringify(rows), snapshot); assert.equal(tm.rows.length, rows.length);
  const changed = tm.rows.filter((r, i) => r.public_defend !== rows[i].public_defend); assert.equal(changed.length, 1); assert.equal(tm.now, 1 - tm.was);
  const h2 = await rowsHash(tm.rows); assert.notEqual(h2, h0); const diff = hashDiff(h0, h2); assert.equal(diff.length, 64); assert.ok(diff.filter(Boolean).length > 40, 'çığ etkisi: karakterlerin büyük kısmı değişir');
  assert.equal(hashDiff(h0, h0).filter(Boolean).length, 0); assert.equal(await rowsHash(tamperRow(tm.rows, TAMPER_INDEX).rows), h0); // geri al
  assert.equal(tamperRow(rows, 1e9).index, rows.length - 1); assert.equal(tamperRow(rows, -4).index, 0);
});

test('yeniden çalıştırma: aynı veri + aynı tohum aynı imza; veri değişince imza değişir', () => {
  const a = analyzeExample('jump').result, b = analyzeExample('jump').result; assert.equal(resultSignature(a), resultSignature(b));
  assert.notEqual(resultSignature(a), resultSignature(analyzeExample('linear').result));
});

test('dış kaynak sayacı: yalnızca başka alan adından yüklenenleri sayar', () => {
  const o = 'http://localhost:8080', e = n => ({ name: n });
  assert.equal(externalResourceCount([e('http://localhost:8080/src/a.js'), e('/src/b.css'), e('./c.json')], o), 0);
  assert.equal(externalResourceCount([e('https://fonts.example.com/x.css'), e('http://localhost:8080/a.js'), e('http://localhost:9999/a.js')], o), 2);
  assert.equal(externalResourceCount(null, o), 0); assert.equal(externalResourceCount([e('http://[bad')], o), 1);
});

test('bağımsızlık ve gizlilik: Vitrin kodu ağ/depolama/çerez kullanmaz ve araştırma deposuna bağlanmaz', () => {
  const files = ['src/core/showcase/show.js', 'src/modules/showcase/view.js', 'src/modules/showcase/strings.js'].map(f => [f, readFileSync(new URL('../' + f, import.meta.url), 'utf8')]);
  for (const [f, src] of files) {
    const code = src.replace(/\/\/.*$/gm, '');
    for (const bad of [/\bfetch\s*\(/, /XMLHttpRequest/, /sendBeacon/, /WebSocket/, /EventSource/, /localStorage/, /sessionStorage/, /indexedDB/, /document\.cookie/, /app\/store/, /\bstore\b/, /test-data/, /Google|Sheets|Supabase|Apps Script/]) assert.ok(!bad.test(code), `${f}: ${bad}`);
    if (!f.endsWith('strings.js')) assert.ok(!/\.xlsx/i.test(code), `${f}: dosya okuma/test verisi yok`); // metinde .xlsx anılabilir (yükleme biçimleri), kodda dosya adı yok
  }
});

test('metinler: her sh.* anahtar TR ve EN\'de var; arayüzün kullandığı tüm anahtarlar tanımlı', () => {
  const src = readFileSync(new URL('../src/modules/showcase/strings.js', import.meta.url), 'utf8'), iTR = src.indexOf('const TR'), iEN = src.indexOf('const EN'), iAdd = src.indexOf('addStrings(TR, EN)');
  const keys = s => [...s.matchAll(/'(sh\.[A-Za-z0-9_.]+)':/g)].map(m => m[1]);
  const tr = keys(src.slice(iTR, iEN)), en = keys(src.slice(iEN, iAdd)); assert.deepEqual([...new Set(tr)].sort(), [...new Set(en)].sort()); assert.equal(new Set(tr).size, tr.length, 'tekrarlı anahtar');
  const view = readFileSync(new URL('../src/modules/showcase/view.js', import.meta.url), 'utf8'), used = new Set([...view.matchAll(/\bt\('(sh\.[A-Za-z0-9_.]+)'\s*[,)]/g)].map(m => m[1])); // 'sh.sc.' + id gibi birleşik anahtarlar aşağıda sayılır
  for (const id of SCENES.map(s => s.id)) used.add('sh.sc.' + id);
  for (const e of EXAMPLES) { used.add('sh.ex.' + e.id); used.add('sh.ex.' + e.id + '.d'); used.add('sh.kind.' + e.expect); }
  for (const k of ['playing', 'paused', 'touch', 'manual', 'done']) used.add('sh.st.' + k);
  for (const k of ['reverse_effect', 'insufficient_data']) used.add('sh.kind.' + k); for (const i of [1, 2, 3]) used.add('sh.yours.l' + i);
  for (const k of used) assert.ok(tr.includes(k), 'eksik anahtar: ' + k);
  // Eşik karar cümleleri (thr.v.*) örnek analizin kullandığı her tür için tanımlı olmalı
  const thr = readFileSync(new URL('../src/modules/threshold/strings.js', import.meta.url), 'utf8');
  for (const e of EXAMPLES) assert.ok(thr.includes(`'thr.v.${e.expect}'`), e.expect);
});
test('Vitrin modeli: yerleşim stratejisi (jüri seçimi) aynı ağ ve kişilerle çalışır, belirlenimcidir; varsayılan önceki davranış', () => {
  assert.deepEqual(runModel(3).counts, runModel(3, 'random').counts);
  assert.deepEqual(runModel(3, 'central').counts, runModel(3, 'central').counts);
  assert.deepEqual(runModel(3, 'central').sim.net.edges, runModel(3, 'peripheral').sim.net.edges);
  assert.equal(modelConfig(3, { strategy: 'bilinmeyen' }).seeds.strategy, 'random');
  const sw = sweepModel({ reps: 20, strategy: 'central' }); assert.equal(sw.length, MODEL.maxSeeds + 1); assert.equal(sw[0].reached, 0);
});
