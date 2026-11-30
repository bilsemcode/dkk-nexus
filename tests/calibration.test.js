// Karar kuralının simülasyonla kalibrasyonu (verify/calibration.js) ve az-küme uyarısı.
// Bu simülasyon araştırma verisi KULLANMAZ; bilinen gerçekten sentetik veri üretir.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROTOCOL, genRows, runCell, moduleSource, MODULE_PATH } from '../verify/calibration.js';
import { CALIBRATION } from '../src/core/threshold/calibration-data.js';
import { fewClustersCaution, countClusters, CAUTION_BELOW, CAUTION_HIGH_BELOW } from '../src/core/threshold/caution.js';
import { analyzeThreshold } from '../src/core/threshold/analyze.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const RES = JSON.parse(read('verify/calibration-results.json')), cell = (sc, G) => RES.cells.find(c => c.scenario === sc && c.G === G);

test('uygulamadaki calibration-data.js, sonuç dosyasından üretilmiştir (elle değiştirilmemiş; eskiyse `node verify/calibration.js`)', () => {
  assert.equal(read('src/core/threshold/calibration-data.js'), moduleSource(RES));
  assert.ok(fs.existsSync(MODULE_PATH));
});

test('sonuç dosyası: protokol ile tutarlı, 3 senaryo × 5 küme sayısı, yeterli tekrar, hata/başarısız yok', () => {
  assert.equal(RES.protocol.version, PROTOCOL.version);
  for (const k of ['alpha', 'repeatsPerLevel', 'personSd', 'seed']) assert.equal(RES.protocol[k], PROTOCOL[k], k);
  assert.deepEqual(RES.protocol.clusters, PROTOCOL.clusters); assert.equal(RES.protocol.quick, false);
  assert.equal(RES.cells.length, 15);
  for (const c of RES.cells) { assert.ok(c.reps >= 400 && c.failed === 0, `${c.scenario} G=${c.G}`); assert.equal(Object.values(c.verdicts).reduce((a, b) => a + b, 0), c.reps); }
  assert.deepEqual(Object.keys(PROTOCOL.scenarios), ['null', 'linear', 'jump']);
});

test('BULGU (belgelenen): az kümede yanlış "sapma" oranı nominalin (%5) belirgin üstünde; çok kümede nominale yakın', () => {
  for (const sc of ['null', 'linear']) {
    for (const G of [20, 30]) { const c = cell(sc, G); assert.ok(c.criticalVerdict > 0.05 + 3 * c.mcse.criticalVerdict, `${sc} G=${G}: ${c.criticalVerdict}`); }
    for (const G of [120, 240]) { const c = cell(sc, G); assert.ok(c.criticalVerdict < 0.085, `${sc} G=${G}: ${c.criticalVerdict}`); }
    assert.ok(cell(sc, 20).criticalVerdict > cell(sc, 240).criticalVerdict, 'küme sayısı arttıkça düşmeli');
  }
  // sigmoid biçimi (doğrusal logit) tek başına eşik sayılmaz: eğilim yakalanır ama "sapma" nominal düzeyde kalır
  for (const G of PROTOCOL.clusters) assert.equal(cell('linear', G).trendReject, 1);
  // güç: sıçrama yeterli kümede yakalanır; az kümede kaçırılabilir (belgelenir)
  assert.ok(cell('jump', 60).criticalVerdict > 0.95 && cell('jump', 20).criticalVerdict < 0.8);
  // eğim aralığı kapsaması %90–97 bandında
  for (const c of RES.cells.filter(c => c.scenario === 'linear')) assert.ok(c.slopeCoverage95 > 0.9 && c.slopeCoverage95 < 0.975, `G=${c.G}: ${c.slopeCoverage95}`);
});

test('motor yeniden çalıştırılınca kayıtlı sonuçla uyumlu (regresyon bekçisi): G=60 logit-doğrusal ve sıçrama', () => {
  const fresh = runCell('linear', 60, 250), old = cell('linear', 60), se = Math.sqrt(fresh.mcse.criticalVerdict ** 2 + old.mcse.criticalVerdict ** 2);
  assert.ok(Math.abs(fresh.criticalVerdict - old.criticalVerdict) < 4 * se + 0.005, `${fresh.criticalVerdict} vs ${old.criticalVerdict}`);
  const j = runCell('jump', 60, 120); assert.ok(j.criticalVerdict > 0.9, String(j.criticalVerdict));
});

test('simülasyon belirlenimci: aynı protokol ve tohum ⇒ aynı hücre; üretilen veri yapısı doğru', () => {
  assert.deepEqual(runCell('null', 30, 25), runCell('null', 30, 25));
  const rows = genRows(10, PROTOCOL.scenarios.linear.logits, { seed: 3 });
  assert.equal(rows.length, 10 * 5 * PROTOCOL.repeatsPerLevel); assert.equal(countClusters(rows), 10);
  assert.deepEqual(genRows(10, PROTOCOL.scenarios.linear.logits, { seed: 3 }), rows);
});

test('az-küme uyarısı: eşikler, referans satırı (aşağıdan en yakın simüle küme sayısı) ve değerler tablodan gelir', () => {
  assert.equal(CAUTION_BELOW, 100); assert.equal(CAUTION_HIGH_BELOW, 40);
  for (const bad of [NaN, undefined, 0, 1, 100, 240, 7200]) assert.equal(fewClustersCaution(bad), null, String(bad));
  const rowOf = G => CALIBRATION.rows.find(r => r.G === G);
  for (const [G, level, refG, below] of [[10, 'high', 20, true], [20, 'high', 20, false], [25, 'high', 20, false], [30, 'high', 30, false], [39, 'high', 30, false], [40, 'moderate', 30, false], [59, 'moderate', 30, false], [60, 'moderate', 60, false], [99, 'moderate', 60, false]]) {
    const f = fewClustersCaution(G); assert.equal(f.level, level, 'G=' + G); assert.equal(f.ref.G, refG, 'G=' + G); assert.equal(f.belowRange, below);
    const r = rowOf(refG); assert.equal(f.ref.falseCriticalLinear, r.falseCriticalLinear); assert.equal(f.ref.falseCritical, Math.max(r.falseCriticalLinear, r.falseCriticalNull)); assert.equal(f.ref.coverage95, r.slopeCoverage95);
    assert.ok(f.ref.G <= Math.max(G, 20), 'muhafazakâr (aşağıdan) referans');
  }
  assert.ok(fewClustersCaution(25).ref.falseCritical > 0.05);
});

test('analyzeThreshold sonucu küme sayısını taşır (yeterli ve yetersiz veri yolunda)', () => {
  const rows = genRows(25, PROTOCOL.scenarios.jump.logits, { seed: 8 }), r = analyzeThreshold(rows, { B: 20, seed: 1 });
  assert.equal(r.clusters, 25);
  const none = analyzeThreshold(rows.filter(x => x.defender_count !== 2), { B: 20 }); assert.equal(none.kind, 'insufficient_data'); assert.equal(none.clusters, 25);
  assert.equal(analyzeThreshold([], { B: 5 }).clusters, 0);
});

test('Eşik görünümü uyarıyı kalibrasyon işlevinden üretir; TR/EN dizgileri aynı yer tutuculara sahip; sabit rakam yazılmamış', () => {
  const v = read('src/modules/threshold/view.js'), st = read('src/modules/threshold/strings.js');
  assert.match(v, /fewClustersCaution\(th\.clusters\)/); assert.match(v, /data-field': 'few-clusters'/);
  const grab = (lang, key) => { const i = st.indexOf(lang === 'tr' ? "'thr.few':" : "'thr.few':", lang === 'tr' ? 0 : st.indexOf('const EN')); const m = st.slice(i).match(/'thr\.few': '((?:[^'\\]|\\.)*)'/); return m[1]; };
  const ph = x => [...x.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
  assert.equal(ph(grab('tr')), ph(grab('en'))); assert.equal(ph(grab('tr')), 'G,R,cov,fc,nom,refG,sd');
  for (const k of ['thr.few.title', 'thr.few.below', 'thr.few.verdict', 'thr.few.src']) assert.equal((st.match(new RegExp("'" + k.replace('.', '\\.') + "':", 'g')) || []).length, 2, k);
  assert.ok(!/%\s?(8|9|10)[,.]\d/.test(st.slice(st.indexOf("'thr.few':"), st.indexOf("'thr.few':") + 700)), 'rakamlar sabit yazılmamalı');
});

test('bağımsızlık: kalibrasyon betiği araştırma/test verisine ve ağa dokunmaz', () => {
  const s = read('verify/calibration.js'), c = read('src/core/threshold/caution.js');
  for (const x of [s, c]) assert.ok(!/test-data|fixtures|fetch\(|XMLHttpRequest|xlsx|DKK_NEXUS_Panel/i.test(x.replace(/\/\/.*$/gm, '')), 'veri/ağ başvurusu yok');
});
