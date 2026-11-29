// Lojistik regresyon (IRLS/Newton) + küme-sağlam (CR1 sandviç) kovaryans + Wald testi.
// ÖNEMLİ: loglik/AIC/BIC bağımsız gözlem varsayan sözde-olabilirliktir. Tekrarlı ölçümlerde
// resmi çıkarım için küme-sağlam Wald testi ve küme-bootstrap kullanılır; AIC/BIC betimseldir.
import { invert, chi2sf, normSf2 } from './linalg.js';

const sigmoid = z => 1 / (1 + Math.exp(-z));

export function fitLogistic(X, y, { maxIter = 100, tol = 1e-10, ridge = 1e-8 } = {}) {
  const n = X.length, q = X[0].length;
  let beta = new Array(q).fill(0), converged = false, iter = 0, ll = -Infinity;
  const softplus = z => (z > 0 ? z + Math.log1p(Math.exp(-z)) : Math.log1p(Math.exp(z)));
  const logLik = b => { let s = 0; for (let i = 0; i < n; i++) { let z = 0; for (let j = 0; j < q; j++) z += X[i][j] * b[j]; s += y[i] * z - softplus(z); } return s; };
  for (iter = 1; iter <= maxIter; iter++) {
    const g = new Array(q).fill(0), H = Array.from({ length: q }, () => new Array(q).fill(0));
    for (let i = 0; i < n; i++) {
      let z = 0; for (let j = 0; j < q; j++) z += X[i][j] * beta[j];
      const p = sigmoid(z), w = p * (1 - p), r = y[i] - p;
      for (let j = 0; j < q; j++) { g[j] += X[i][j] * r; for (let k = j; k < q; k++) H[j][k] += w * X[i][j] * X[i][k]; }
    }
    for (let j = 0; j < q; j++) { for (let k = 0; k < j; k++) H[j][k] = H[k][j]; H[j][j] += ridge; g[j] -= ridge * beta[j]; }
    const Hinv = invert(H);
    if (!Hinv) break;
    let maxStep = 0; const nb = beta.slice();
    for (let j = 0; j < q; j++) { let s = 0; for (let k = 0; k < q; k++) s += Hinv[j][k] * g[k]; nb[j] += s; maxStep = Math.max(maxStep, Math.abs(s)); }
    beta = nb;
    if (maxStep < tol) { converged = true; break; }
    if (maxStep > 1e3) break; // ayrışma/ıraksama
  }
  ll = logLik(beta);
  // Model-tabanlı bilgi matrisi ve p
  const p = new Array(n), H = Array.from({ length: q }, () => new Array(q).fill(0));
  for (let i = 0; i < n; i++) {
    let z = 0; for (let j = 0; j < q; j++) z += X[i][j] * beta[j];
    p[i] = sigmoid(z); const w = p[i] * (1 - p[i]);
    for (let j = 0; j < q; j++) for (let k = j; k < q; k++) H[j][k] += w * X[i][j] * X[i][k];
  }
  for (let j = 0; j < q; j++) for (let k = 0; k < j; k++) H[j][k] = H[k][j];
  const bread = invert(H);
  const maxAbs = Math.max(...beta.map(Math.abs));
  return {
    beta, p, loglik: ll, k: q, n, iterations: iter, converged: converged && maxAbs < 15 && !!bread,
    separation: maxAbs >= 15, bread,
    aic: -2 * ll + 2 * q, bic: -2 * ll + Math.log(n) * q,
  };
}

// CR1 küme-sağlam kovaryans: V = c * B M B,   M = Σ_g s_g s_g'
export function clusterRobustCov(fit, X, y, clusters) {
  if (!fit.bread) return null;
  const q = fit.k, n = fit.n, idx = new Map();
  for (let i = 0; i < n; i++) { const c = clusters[i]; if (!idx.has(c)) idx.set(c, new Array(q).fill(0)); const s = idx.get(c), r = y[i] - fit.p[i]; for (let j = 0; j < q; j++) s[j] += X[i][j] * r; }
  const G = idx.size, M = Array.from({ length: q }, () => new Array(q).fill(0));
  for (const s of idx.values()) for (let j = 0; j < q; j++) for (let k = 0; k < q; k++) M[j][k] += s[j] * s[k];
  const c = (G / (G - 1)) * ((n - 1) / (n - q)), B = fit.bread;
  const BM = B.map(row => M[0].map((_, k) => row.reduce((a, v, t) => a + v * M[t][k], 0)));
  return BM.map(row => B[0].map((_, k) => c * row.reduce((a, v, t) => a + v * B[t][k], 0)));
}

// H0: C·beta = 0 için Wald ki-kare (df = C satır sayısı)
export function waldTest(beta, V, C) {
  if (!V) return { chi2: NaN, df: C.length, p: NaN };
  const Cb = C.map(r => r.reduce((a, v, j) => a + v * beta[j], 0));
  const CV = C.map(r => V[0].map((_, k) => r.reduce((a, v, j) => a + v * V[j][k], 0)));
  const CVC = CV.map(r => C.map(c => r.reduce((a, v, j) => a + v * c[j], 0)));
  const inv = invert(CVC);
  if (!inv) return { chi2: NaN, df: C.length, p: NaN };
  let chi2 = 0; for (let i = 0; i < Cb.length; i++) for (let j = 0; j < Cb.length; j++) chi2 += Cb[i] * inv[i][j] * Cb[j];
  return { chi2, df: C.length, p: chi2sf(chi2, C.length) };
}

// Tek katsayı/kontrast için z ve iki yönlü p
export function waldZ(beta, V, c) {
  const est = c.reduce((a, v, j) => a + v * beta[j], 0);
  const cv = V[0].map((_, k) => c.reduce((a, v, j) => a + v * V[j][k], 0));
  const se = Math.sqrt(cv.reduce((a, v, k) => a + v * c[k], 0));
  const z = est / se; return { est, se, z, p: normSf2(z) };
}

export function holm(ps) {
  const m = ps.length, order = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(m);
  let run = 0;
  order.forEach(([p, i], r) => { run = Math.max(run, Math.min(1, (m - r) * p)); out[i] = run; });
  return out;
}
