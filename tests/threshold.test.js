import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { generate, patterns } from './fixtures.js';
import { fitLogistic } from '../src/core/stats/logistic.js';
import { chi2sf, normSf2 } from '../src/core/stats/linalg.js';
import { analyzeThreshold, clusterBootstrap, NO_TRANSITION_MESSAGE } from '../src/core/threshold/analyze.js';

const ref = payload => {
  const r = spawnSync('python3', ['-I', 'verify/python_reference.py'], { input: JSON.stringify(payload), encoding: 'utf8', cwd: new URL('..', import.meta.url).pathname });
  assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout);
};

test('bağımsız Python (scipy BFGS) referansı ile lojistik regresyon katsayıları ve log-olabilirlik eşleşir (tol 1e-5)', () => {
  const rows = generate({ N: 120, logitByK: patterns.strongLinear, seed: 7 });
  const X = rows.map(r => [1, r.defender_count, r.defender_count ** 2]), y = rows.map(r => r.public_defend);
  const js = fitLogistic(X, y), py = ref({ X, y });
  js.beta.forEach((b, i) => assert.ok(Math.abs(b - py.beta[i]) < 1e-5, `beta[${i}] ${b} vs ${py.beta[i]}`));
  assert.ok(Math.abs(js.loglik - py.loglik) < 1e-5 * Math.abs(py.loglik));
});

test('ki-kare ve normal p-değerleri scipy ile eşleşir (mutlak tol 1e-9)', () => {
  const pairs = [[0.5, 1], [3.2, 3], [7.8147, 3], [12, 3], [25, 4], [0.01, 3]], zs = [0, 0.5, 1.96, 3, 5];
  const py = ref({ X: [[1]], y: [1], chi2: pairs, z: zs });
  pairs.forEach(([x, df], i) => assert.ok(Math.abs(chi2sf(x, df) - py.chi2sf[i]) < 1e-9, `chi2 ${x},${df}`));
  zs.forEach((z, i) => assert.ok(Math.abs(normSf2(z) - py.normsf2[i]) < 1e-9, `z ${z}`));
});

test('aynı tohum + aynı parametre ⇒ birebir aynı bootstrap; farklı tohum ⇒ farklı', () => {
  const rows = generate({ N: 60, logitByK: patterns.strongLinear, seed: 3 });
  const a = clusterBootstrap(rows, { B: 300, seed: 99 }), b = clusterBootstrap(rows, { B: 300, seed: 99 }), c = clusterBootstrap(rows, { B: 300, seed: 100 });
  assert.deepEqual(a, b); assert.notDeepEqual(a.consecutive, c.consecutive);
});

test('bootstrap olasılıkları [0,1], frekanslar toplamı 1', () => {
  const rows = generate({ N: 60, logitByK: patterns.step(3), seed: 5 });
  const b = clusterBootstrap(rows, { B: 400 });
  b.cellProbability.forEach(c => { assert.ok(c.mean >= 0 && c.mean <= 1); assert.ok(c.ci95[0] >= 0 && c.ci95[1] <= 1); });
  assert.ok(Math.abs(b.largestIncrementFrequency.reduce((a, x) => a + x.frequency, 0) - 1) < 1e-9);
});

test('etki yok ⇒ doğrusal olmama ve eğilim bulunmaz; mesaj şablonu döner', () => {
  const r = analyzeThreshold(generate({ N: 240, logitByK: patterns.null, seed: 11 }), { B: 200 });
  assert.notEqual(r.kind, 'nonlinear_supported');
  if (r.kind === 'no_effect') assert.ok(r.verdict.startsWith(NO_TRANSITION_MESSAGE));
});

test('güçlü doğrusal logit artışı ⇒ kritik geçiş İDDİA EDİLMEZ (sigmoid biçimi tek başına eşik sayılmaz)', () => {
  const kinds = [21, 22, 23, 24, 25, 26].map(s => analyzeThreshold(generate({ N: 240, logitByK: patterns.strongLinear, seed: s }), { B: 100 }).kind);
  assert.ok(kinds.filter(k => k === 'nonlinear_supported').length <= 1, kinds.join());
  assert.ok(kinds.filter(k => k === 'monotone_logit_linear').length >= 5, kinds.join());
});

test('zayıf doğrusal etki: çökmez, kritik geçiş raporlamaz', () => {
  const r = analyzeThreshold(generate({ N: 240, logitByK: patterns.weakLinear, seed: 31 }), { B: 100 });
  assert.notEqual(r.kind, 'nonlinear_supported');
});

for (const j of [1, 2, 3, 4]) {
  test(`belirgin ayrık sıçrama ${j - 1}/4→${j}/4 ⇒ doğrusal olmama desteklenir ve en büyük artış doğru aralıkta`, () => {
    const r = analyzeThreshold(generate({ N: 240, logitByK: patterns.step(j), seed: 40 + j }), { B: 300 });
    assert.equal(r.kind, 'nonlinear_supported', r.verdict);
    const top = r.observedIncrements.reduce((a, b) => (b.diff > a.diff ? b : a));
    assert.equal(top.to, j);
    assert.ok(r.bootstrap.largestIncrementFrequency[j - 1].frequency > 0.6);
    assert.ok(r.verdict.includes('kanıtlamaz'));
  });
}

test('ters yönlü etki ⇒ reverse_effect', () => {
  const r = analyzeThreshold(generate({ N: 240, logitByK: patterns.reverse, seed: 61 }), { B: 100 });
  assert.equal(r.kind, 'reverse_effect');
});

test('eşit olasılık büyüklüklü iki geçiş ⇒ bootstrap frekansı iki aralığa bölünür; tek aralık "kesin" gösterilmez', () => {
  const r = analyzeThreshold(generate({ N: 240, logitByK: patterns.twoJumps, seed: 71, participantSD: 0.5, scenarioSD: 0.2 }), { B: 600 });
  const f = r.bootstrap.largestIncrementFrequency.map(x => x.frequency);
  assert.ok(f[0] + f[2] > 0.9, 'frekans iki gerçek geçiş aralığında toplanmalı: ' + f.map(x => x.toFixed(2)));
  assert.ok(Math.max(...f) < 0.85, 'tek aralığın kararlılığı yüksek çıkmamalı: ' + f.map(x => x.toFixed(2)));
});

test('KEŞİF: eşit LOGİT sıçramaları olasılık ölçeğinde eşit değildir — en büyük olasılık artışı sigmoidin ortasında çıkar', () => {
  // Bu, ham "en büyük artış" kanıtının neden tek başına kritik geçiş sayılmadığını gösterir.
  const r = analyzeThreshold(generate({ N: 240, logitByK: k => -1.8 + 0.9 * k, seed: 72, participantSD: 0.3, scenarioSD: 0.1 }), { B: 100 });
  const top = r.observedIncrements.reduce((a, b) => (b.diff > a.diff ? b : a));
  assert.ok(top.from >= 1 && top.from <= 2, 'en büyük artış orta aralıkta: ' + top.from);
  assert.notEqual(r.kind, 'nonlinear_supported');
});

test('eksik kayıtlar ve dengesiz örneklem: çökmez, tutarlı sonuç döner', () => {
  const r1 = analyzeThreshold(generate({ N: 200, logitByK: patterns.step(3), seed: 81, missingRate: 0.15 }), { B: 100 });
  const r2 = analyzeThreshold(generate({ N: 200, logitByK: patterns.step(3), seed: 82, unbalanced: true }), { B: 100 });
  for (const r of [r1, r2]) { assert.ok(r.verdict.length > 10); r.cells.forEach(c => assert.ok(c.n > 0)); }
});

test('yetersiz örneklem ⇒ insufficient_data / uyarı; yanlış kritik geçiş iddiası yok', () => {
  const r = analyzeThreshold(generate({ N: 3, logitByK: patterns.step(3), seed: 91 }), { B: 100 });
  assert.ok(r.problems.some(p => p.includes('yetersiz')));
  assert.notEqual(r.kind, 'nonlinear_supported');
  assert.equal(r.bootstrap, null);
});

test('boş veri çökmez', () => {
  const r = analyzeThreshold([], { B: 10 });
  assert.equal(r.kind, 'insufficient_data');
});

test('aykırı karar süreleri eşik analizini etkilemez (RT yalnızca ikincil)', () => {
  const rows = generate({ N: 120, logitByK: patterns.step(3), seed: 95 });
  const wild = rows.map((r, i) => ({ ...r, rt_ms: i % 50 === 0 ? 9e7 : r.rt_ms }));
  const a = analyzeThreshold(rows, { B: 100 }), b = analyzeThreshold(wild, { B: 100 });
  assert.equal(a.nonlinearity.p, b.nonlinearity.p);
});

test('YANLIŞ POZİTİF: 200 etkisiz veri setinde (katılımcı varyanslı) "kritik geçiş desteklendi" oranı ≤ %10', () => {
  let fp = 0; const T = 200;
  for (let s = 0; s < T; s++) {
    const r = analyzeThreshold(generate({ N: 120, logitByK: patterns.null, seed: 1000 + s, participantSD: 1.2 }), { B: 0 });
    if (r.kind === 'nonlinear_supported') fp++;
  }
  console.log(`  yanlış pozitif oranı: ${fp}/${T} = ${(100 * fp / T).toFixed(1)}% (α=5% beklenir)`);
  assert.ok(fp / T <= 0.10, `FPR=${fp / T}`);
});

test('YANLIŞ POZİTİF (doğrusal logit): 200 doğrusal-logit veri setinde sigmoid biçimi "kritik geçiş" sayılmaz (≤ %10)', () => {
  let fp = 0; const T = 200;
  for (let s = 0; s < T; s++) {
    const r = analyzeThreshold(generate({ N: 120, logitByK: patterns.strongLinear, seed: 5000 + s }), { B: 0 });
    if (r.kind === 'nonlinear_supported') fp++;
  }
  console.log(`  doğrusal-logit yanlış pozitif: ${fp}/${T} = ${(100 * fp / T).toFixed(1)}%`);
  assert.ok(fp / T <= 0.10, `FPR=${fp / T}`);
});
