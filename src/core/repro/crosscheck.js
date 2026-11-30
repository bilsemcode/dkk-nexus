// ReproLab — uygulama içi BAĞIMSIZ İKİNCİ HESAPLAMA (çapraz doğrulama).
// Ana motor satır düzeyinde IRLS + CR1 yapar. Burada aynı nicelikler FARKLI bir veri yapısı ve çözücüyle hesaplanır:
// veri 5 koşul hücresine (n, k) ve katılımcı×hücre sayımlarına indirgenir; Newton adımları hücre toplamları üzerinde atılır;
// ters alma ayrı bir Gauss eleme koduyla yapılır; Holm ayrıca yazılmıştır.
// SINIRLAR (ekranda da yazar): bu, R veya Python ile doğrulama DEĞİLDİR. Aynı dilde (JavaScript) ve aynı tasarım tanımlarıyla (5 koşul)
// çalışır; ki-kare ve normal kuyruk olasılığı işlevleri ortaktır (bunlar ayrıca scipy ile doğrulanmıştır, bkz. tests / e2e).
import { chi2sf, normSf2 } from '../stats/linalg.js';
import { MODEL_NAMES, compareQuantities, thresholdQuantities, TOLERANCE } from './quantities.js';

const sigm = z => 1 / (1 + Math.exp(-z));
// Tasarım satırları (koşul 0..4 için) — ana motordan ayrı yazılmıştır.
const DESIGN = {
  linear: l => [1, l],
  quadratic: l => [1, l, l * l],
  hinge1: l => [1, l, l > 1 ? l - 1 : 0],
  hinge2: l => [1, l, l > 2 ? l - 2 : 0],
  hinge3: l => [1, l, l > 3 ? l - 3 : 0],
  categorical: l => [0, 1, 2, 3, 4].map(j => +(j === l)),
};
// Ax = b çözücü (kısmi pivotlu Gauss); tekil ise null
function solve(A, B) {
  const n = A.length, m = B[0].length, M = A.map((r, i) => [...r, ...B[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-300) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; if (f) for (let k = c; k < n + m; k++) M[r][k] -= f * M[c][k]; }
  }
  const X = Array.from({ length: n }, () => new Array(m).fill(0));
  for (let j = 0; j < m; j++) for (let i = n - 1; i >= 0; i--) { let s = M[i][n + j]; for (let k = i + 1; k < n; k++) s -= M[i][k] * X[k][j]; X[i][j] = s / M[i][i]; }
  return X;
}
const eye = n => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => +(i === j)));
const mm = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
const tr = A => A[0].map((_, j) => A.map(r => r[j]));
function holmAdjust(ps) { const o = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(ps.length); let run = 0; o.forEach(([p, i], r) => { run = Math.max(run, Math.min(1, (ps.length - r) * p)); out[i] = run; }); return out; }

// Hücre düzeyine indirgeme: n[l], k[l] ve katılımcı×hücre sayıları
export function aggregate(rows) {
  const n = [0, 0, 0, 0, 0], k = [0, 0, 0, 0, 0], g = new Map();
  for (const r of rows) {
    const l = +r.defender_count, y = +r.public_defend; n[l]++; k[l] += y;
    let a = g.get(r.participant_code); if (!a) g.set(r.participant_code, a = { n: [0, 0, 0, 0, 0], k: [0, 0, 0, 0, 0] });
    a.n[l]++; a.k[l] += y;
  }
  return { n, k, clusters: [...g.values()], N: rows.length, G: g.size };
}
function fitAgg(design, agg) {
  const X = [0, 1, 2, 3, 4].map(design), q = X[0].length; let b = new Array(q).fill(0), ok = false;
  const probs = bb => X.map(x => sigm(x.reduce((s, v, j) => s + v * bb[j], 0)));
  for (let it = 0; it < 200; it++) {
    const p = probs(b), grad = new Array(q).fill(0), H = Array.from({ length: q }, () => new Array(q).fill(0));
    for (let l = 0; l < 5; l++) { const w = agg.n[l] * p[l] * (1 - p[l]), r = agg.k[l] - agg.n[l] * p[l]; for (let j = 0; j < q; j++) { grad[j] += X[l][j] * r; for (let m = 0; m < q; m++) H[j][m] += w * X[l][j] * X[l][m]; } }
    const st = solve(H, grad.map(v => [v])); if (!st) break;
    let mx = 0; for (let j = 0; j < q; j++) { b[j] += st[j][0]; mx = Math.max(mx, Math.abs(st[j][0])); }
    if (mx > 1e3) break; if (mx < 1e-12) { ok = true; break; }
  }
  const p = probs(b); let ll = 0;
  for (let l = 0; l < 5; l++) { if (agg.k[l]) ll += agg.k[l] * Math.log(p[l]); if (agg.n[l] - agg.k[l]) ll += (agg.n[l] - agg.k[l]) * Math.log(1 - p[l]); }
  const H = Array.from({ length: q }, () => new Array(q).fill(0));
  for (let l = 0; l < 5; l++) { const w = agg.n[l] * p[l] * (1 - p[l]); for (let j = 0; j < q; j++) for (let m = 0; m < q; m++) H[j][m] += w * X[l][j] * X[l][m]; }
  const bread = solve(H, eye(q)), sep = Math.max(...b.map(Math.abs)) >= 15;
  return { X, b, p, ll, q, bread, converged: ok && !sep && !!bread, separation: sep };
}
// CR1: V = c · B M B,  M = Σ_g s_g s_gᵀ,  s_g = Σ_l x_l (k_gl − n_gl p_l)
function cr1(fit, agg) {
  const { X, p, q, bread } = fit, M = Array.from({ length: q }, () => new Array(q).fill(0));
  for (const c of agg.clusters) { const s = new Array(q).fill(0); for (let l = 0; l < 5; l++) { const r = c.k[l] - c.n[l] * p[l]; for (let j = 0; j < q; j++) s[j] += X[l][j] * r; } for (let j = 0; j < q; j++) for (let m = 0; m < q; m++) M[j][m] += s[j] * s[m]; }
  const cc = (agg.G / (agg.G - 1)) * ((agg.N - 1) / (agg.N - q)), V = mm(mm(bread, M), bread);
  return V.map(r => r.map(v => cc * v));
}

// Bağımsız niceliklerin tamamı (thresholdQuantities ile AYNI adlar). Uygulanamıyorsa { applicable:false, reason }.
export function independentQuantities(rows) {
  const agg = aggregate(rows);
  if (agg.n.some(v => v === 0)) return { applicable: false, reason: 'empty_cell' };
  if (agg.G < 2) return { applicable: false, reason: 'one_cluster' };
  const q = {}; agg.n.forEach((n, l) => { q[`cells.${l}.n`] = n; q[`cells.${l}.k`] = agg.k[l]; q[`cells.${l}.p`] = agg.k[l] / n; });
  const fits = {}; for (const name of MODEL_NAMES) fits[name] = fitAgg(DESIGN[name], agg);
  for (const name of MODEL_NAMES) { const f = fits[name]; q[`model.${name}.k`] = f.q; q[`model.${name}.loglik`] = f.ll; q[`model.${name}.aic`] = -2 * f.ll + 2 * f.q; q[`model.${name}.bic`] = -2 * f.ll + Math.log(agg.N) * f.q; }
  const lin = fits.linear, cat = fits.categorical;
  if (lin.bread) { const V = cr1(lin, agg), est = lin.b[1], se = Math.sqrt(V[1][1]), z = est / se; q['slope.est'] = est; q['slope.se'] = se; q['slope.z'] = z; q['slope.p'] = normSf2(z); }
  if (cat.bread && !cat.separation) {
    const V = cr1(cat, agg), b = cat.b, C = [[1, -2, 1, 0, 0], [0, 1, -2, 1, 0], [0, 0, 1, -2, 1]];
    const Cb = C.map(r => [r.reduce((s, v, j) => s + v * b[j], 0)]), S = mm(mm(C, V), tr(C)), x = solve(S, Cb);
    if (x) { const chi = Cb.reduce((s, r, i) => s + r[0] * x[i][0], 0); q['nonlin.chi2'] = chi; q['nonlin.df'] = 3; q['nonlin.p'] = chi2sf(chi, 3); }
    const raw = [];
    for (let t = 1; t <= 4; t++) {
      const est = b[t] - b[t - 1], v = V[t][t] + V[t - 1][t - 1] - 2 * V[t][t - 1], se = Math.sqrt(v), p = normSf2(est / se); raw.push(p);
      const base = `trans_${t - 1}_${t}`; q[base + '.logit_diff'] = est; q[base + '.se'] = se; q[base + '.p_raw'] = p;
    }
    holmAdjust(raw).forEach((p, i) => { q[`trans_${i}_${i + 1}.p_holm`] = p; });
  }
  return { applicable: true, quantities: q, separation: Object.fromEntries(MODEL_NAMES.map(n => [n, fits[n].separation])) };
}

// Ana motor sonucu (th) ile bağımsız hesaplama karşılaştırılır. Yalnızca İKİ tarafta da bulunan adlar karşılaştırılır.
export function crossCheck(rows, th, tol = TOLERANCE) {
  const ind = independentQuantities(rows);
  if (!ind.applicable) return { applicable: false, reason: ind.reason };
  const main = thresholdQuantities(th), names = Object.keys(main).filter(n => n in ind.quantities || main[n] === null);
  const cmp = compareQuantities(main, ind.quantities, tol, names);
  // ana motorda sonlu ama bağımsızda olmayan (ör. ayrışma) adlar
  const onlyMain = Object.keys(main).filter(n => main[n] !== null && !(n in ind.quantities));
  return { applicable: true, ...cmp, onlyMain, separation: ind.separation };
}
