import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { generate, patterns } from './fixtures.js';
import { gaussHermite, fitGlmm, groupCells } from '../src/core/stats/glmm.js';
import { analyzeGlmm } from '../src/core/threshold/glmm.js';

const HAVE_PY = spawnSync('python3', ['-I', '-c', 'import numpy, scipy']).status === 0;
const LIN = k => [1, k], CAT = k => [0, 1, 2, 3, 4].map(j => (k === j ? 1 : 0));
const rel = (a, b) => Math.abs(a - b) / Math.max(1e-12, Math.abs(b));

test('Gauss–Hermite: bilinen momentler (∫e^{−x²}=√π, ∫x²e^{−x²}=√π/2, ∫x⁴e^{−x²}=3√π/4)', () => {
  for (const n of [1, 5, 11, 20]) {
    const { x, w } = gaussHermite(n), m = q => x.reduce((a, xi, i) => a + w[i] * xi ** q, 0);
    assert.ok(rel(m(0), Math.sqrt(Math.PI)) < 1e-12, 'n=' + n);
    if (n >= 2) assert.ok(rel(m(2), Math.sqrt(Math.PI) / 2) < 1e-12);
    if (n >= 3) assert.ok(rel(m(4), 3 * Math.sqrt(Math.PI) / 4) < 1e-11);
  }
});
test('GLMM: veri hücrelere indirgenir, satır sırası sonucu değiştirmez', () => {
  const rows = generate({ N: 40, logitByK: patterns.strongLinear, seed: 9 }), g = groupCells(rows, LIN);
  assert.equal(g.length, 40); assert.equal(g.reduce((a, x) => a + x.cells.reduce((b, c) => b + c.n, 0), 0), rows.length);
  const a = fitGlmm(rows, LIN), b = fitGlmm(rows.slice().reverse(), LIN);
  assert.deepEqual(a.beta, b.beta); assert.equal(a.loglik, b.loglik);
});
test('GLMM: bilinen parametreleri geri bulur (katılımcı SD 1,0; senaryo etkisi yok) — 600 katılımcı', () => {
  const rows = generate({ N: 600, logitByK: k => -1.5 + 0.5 * k, participantSD: 1.0, scenarioSD: 0, seed: 21 }), r = analyzeGlmm(rows);
  assert.ok(r.ok && r.converged);
  assert.ok(Math.abs(r.slope.est - 0.5) < 3 * r.slope.se, 'eğim ' + r.slope.est);
  assert.ok(Math.abs(r.sigma - 1.0) < 0.12, 'σ ' + r.sigma);
  assert.ok(r.nonlinLRT.df === 3 && r.nonlinLRT.p > 0.001);
});
test('GLMM: basamak deseninde doğrusallıktan sapma LRT ile yakalanır; null desende eğim anlamsız', () => {
  const step = analyzeGlmm(generate({ N: 240, logitByK: patterns.step(2), seed: 4 }));
  assert.ok(step.ok && step.nonlinLRT.p < 0.001, 'step p ' + step.nonlinLRT.p);
  const nul = analyzeGlmm(generate({ N: 240, logitByK: patterns.null, seed: 4 }));
  assert.ok(nul.ok && nul.slope.p > 0.01, 'null p ' + nul.slope.p);
});
test('GLMM: eksik koşul ya da az küme → sonuç yok (uydurma değer yok)', () => {
  const rows = generate({ N: 40, logitByK: patterns.strongLinear, seed: 2 });
  assert.equal(analyzeGlmm(rows.filter(r => r.defender_count !== 4)).ok, false);
  assert.equal(analyzeGlmm(rows.filter(r => r.participant_code <= 'K005')).ok, false);
});
test('GLMM: nq=1 (Laplace) ile nq=11 yakın ama aynı değil', () => {
  const rows = generate({ N: 120, logitByK: patterns.strongLinear, seed: 5 }), a = fitGlmm(rows, LIN, { nq: 1 }), b = fitGlmm(rows, LIN, { nq: 11 });
  assert.ok(Math.abs(a.beta[1] - b.beta[1]) < 0.02 && a.loglik !== b.loglik);
});
test('GLMM: bağımsız Python referansıyla aynı (yamuk kuralı integrali + L-BFGS-B) — doğrusal ve kategorik', { skip: !HAVE_PY && 'python3+numpy+scipy yok' }, () => {
  const rows = generate({ N: 240, logitByK: patterns.strongLinear, seed: 3 });
  for (const [name, design] of [['linear', LIN], ['categorical', CAT]]) {
    const js = fitGlmm(rows, design, { nq: 25 }), groups = groupCells(rows, design).map(g => g.cells.map(c => [c.x, c.n, c.y]));
    const r = spawnSync('python3', ['-I', 'verify/glmm_reference.py'], { input: JSON.stringify({ groups }), encoding: 'utf8', maxBuffer: 1 << 26 });
    assert.equal(r.status, 0, r.stderr); const py = JSON.parse(r.stdout);
    assert.ok(Math.abs(js.loglik - py.loglik) < 1e-5, `${name} loglik ${js.loglik} vs ${py.loglik}`);
    js.beta.forEach((b, i) => assert.ok(Math.abs(b - py.beta[i]) < 1e-4, `${name} β${i} ${b} vs ${py.beta[i]}`));
    assert.ok(Math.abs(js.sigma - py.sigma) < 1e-4, `${name} σ ${js.sigma} vs ${py.sigma}`);
    js.se.forEach((s, i) => assert.ok(rel(s, py.se[i]) < 2e-3, `${name} SE${i} ${s} vs ${py.se[i]}`));
  }
});
