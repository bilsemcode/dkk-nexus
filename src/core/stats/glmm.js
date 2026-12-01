// Rastgele kesişimli lojistik karma etkili model (GLMM)
//   y_ij ~ Bernoulli(logit⁻¹(x_ij·β + b_i)),  b_i ~ N(0, σ²)   (i = katılımcı, j = karar)
// Marjinal olabilirlik: uyarlamalı Gauss–Hermite kareleme (AGQ). nq = 1 Laplace yaklaşımıdır (lme4 nAGQ = 1);
// varsayılan nq = 11 (lme4'te nAGQ = 11 ile aynı yaklaşım). Optimizasyon: BFGS (merkezi fark gradyanı, geri izlemeli doğru araması).
// Standart hatalar: −log-olabilirliğin sayısal Hessian'ının tersi (β bloğu; σ'nın parametrizasyonundan bağımsızdır).
// Tasarım satırı yalnızca koşula (k) bağlı olduğundan her katılımcının verisi en çok 5 hücreye (n, y) indirgenir.
// Saf işlev; ağ yok. Bağımsız doğrulama: tests/glmm.test.js (Python, farklı integral yöntemi) ve verify/r (lme4::glmer).
import { invert } from './linalg.js';

// Gauss–Hermite düğüm/ağırlıkları (ağırlık fonksiyonu e^{−x²}); Numerical Recipes gauher (Newton yinelemesi).
export function gaussHermite(n) {
  const EPS = 3e-14, PIM4 = 0.7511255444649425, x = new Array(n), w = new Array(n), m = (n + 1) >> 1;
  let z = 0, pp = 0;
  for (let i = 1; i <= m; i++) {
    if (i === 1) z = Math.sqrt(2 * n + 1) - 1.85575 * Math.pow(2 * n + 1, -0.16667);
    else if (i === 2) z -= 1.14 * Math.pow(n, 0.426) / z;
    else if (i === 3) z = 1.86 * z - 0.86 * x[0];
    else if (i === 4) z = 1.91 * z - 0.91 * x[1];
    else z = 2 * z - x[i - 3];
    for (let it = 0; it < 100; it++) {
      let p1 = PIM4, p2 = 0;
      for (let j = 1; j <= n; j++) { const p3 = p2; p2 = p1; p1 = z * Math.sqrt(2 / j) * p2 - Math.sqrt((j - 1) / j) * p3; }
      pp = Math.sqrt(2 * n) * p2; const z1 = z; z = z1 - p1 / pp;
      if (Math.abs(z - z1) <= EPS) break;
    }
    x[i - 1] = z; x[n - i] = -z; w[i - 1] = 2 / (pp * pp); w[n - i] = w[i - 1];
  }
  return { x, w };
}

const log1pexp = t => (t > 0 ? t + Math.log1p(Math.exp(-t)) : Math.log1p(Math.exp(t)));
const sigm = t => (t >= 0 ? 1 / (1 + Math.exp(-t)) : Math.exp(t) / (1 + Math.exp(t)));

// rows → kümeler: [{ cells: [{ x: [...], n, y }] }]; design(k) → tasarım satırı. Katılımcılar kod sırasına dizilir (sıradan bağımsız).
export function groupCells(rows, design) {
  const by = new Map();
  for (const r of rows) {
    const id = String(r.participant_code), k = Math.round(Number(r.defender_count)), y = Number(r.public_defend);
    if (!Number.isFinite(k) || (y !== 0 && y !== 1)) continue;
    let g = by.get(id); if (!g) by.set(id, g = new Map());
    const c = g.get(k) || { k, n: 0, y: 0 }; c.n++; c.y += y; g.set(k, c);
  }
  return [...by.keys()].sort().map(id => ({ id, cells: [...by.get(id).values()].sort((a, b) => a.k - b.k).map(c => ({ x: design(c.k), n: c.n, y: c.y })) }));
}

// Bir kümenin log marjinal olabilirliği (AGQ). eta: hücre başına x·β.
function clusterLogLik(cells, eta, sigma, gh) {
  const s2 = sigma * sigma, cst = -0.5 * Math.log(2 * Math.PI * s2);
  const hfun = b => { let v = -b * b / (2 * s2) + cst; for (let c = 0; c < cells.length; c++) { const t = eta[c] + b; v += cells[c].y * t - cells[c].n * log1pexp(t); } return v; };
  let b = 0, H = 1;
  for (let it = 0; it < 100; it++) { // h(b) içbükey: Newton güvenle yakınsar
    let g = -b / s2; H = 1 / s2;
    for (let c = 0; c < cells.length; c++) { const p = sigm(eta[c] + b); g += cells[c].y - cells[c].n * p; H += cells[c].n * p * (1 - p); }
    const step = g / H; b += step; if (Math.abs(step) < 1e-12 * (1 + Math.abs(b))) break;
  }
  H = 1 / s2; for (let c = 0; c < cells.length; c++) { const p = sigm(eta[c] + b); H += cells[c].n * p * (1 - p); }
  const sc = Math.SQRT2 / Math.sqrt(H), terms = gh.x.map((xk, k) => Math.log(gh.w[k]) + xk * xk + hfun(b + sc * xk)), mx = Math.max(...terms);
  return Math.log(sc) + mx + Math.log(terms.reduce((a, t) => a + Math.exp(t - mx), 0));
}

export function negLogLik(groups, theta, gh) {
  const p = theta.length - 1, sigma = Math.exp(theta[p]); let ll = 0;
  for (const g of groups) { const eta = g.cells.map(c => { let v = 0; for (let j = 0; j < p; j++) v += c.x[j] * theta[j]; return v; }); ll += clusterLogLik(g.cells, eta, sigma, gh); }
  return -ll;
}

function numGrad(f, th, fx) {
  return th.map((v, i) => { const h = 1e-5 * (1 + Math.abs(v)), a = th.slice(), b = th.slice(); a[i] += h; b[i] -= h; return (f(a) - f(b)) / (2 * h); });
}
function numHessian(f, th) {
  const n = th.length, H = Array.from({ length: n }, () => new Array(n).fill(0)), h = th.map(v => 1e-4 * (1 + Math.abs(v))), f0 = f(th);
  const at = (i, di, j, dj) => { const a = th.slice(); a[i] += di; if (j !== undefined) a[j] += dj; return f(a); };
  for (let i = 0; i < n; i++) {
    H[i][i] = (at(i, h[i]) - 2 * f0 + at(i, -h[i])) / (h[i] * h[i]);
    for (let j = 0; j < i; j++) H[i][j] = H[j][i] = (at(i, h[i], j, h[j]) - at(i, h[i], j, -h[j]) - at(i, -h[i], j, h[j]) + at(i, -h[i], j, -h[j])) / (4 * h[i] * h[j]);
  }
  return H;
}

// BFGS (ters Hessian güncellemesi, Armijo geri izleme).
function bfgs(f, x0, { maxIter = 300, gtol = 1e-6 } = {}) {
  const n = x0.length; let x = x0.slice(), fx = f(x), g = numGrad(f, x, fx), Hi = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  let it = 0, converged = false;
  for (; it < maxIter; it++) {
    if (Math.max(...g.map(Math.abs)) < gtol) { converged = true; break; }
    let d = Hi.map(r => -r.reduce((a, v, j) => a + v * g[j], 0)), gd = d.reduce((a, v, i) => a + v * g[i], 0);
    if (!(gd < 0)) { d = g.map(v => -v); gd = -g.reduce((a, v) => a + v * v, 0); Hi = Hi.map((r, i) => r.map((_, j) => (i === j ? 1 : 0))); }
    let t = 1, xn, fn;
    for (let ls = 0; ls < 60; ls++) { xn = x.map((v, i) => v + t * d[i]); fn = f(xn); if (Number.isFinite(fn) && fn <= fx + 1e-4 * t * gd) break; t *= 0.5; }
    if (!(fn <= fx)) { converged = Math.max(...g.map(Math.abs)) < 1e-3; break; }
    const gn = numGrad(f, xn, fn), s = xn.map((v, i) => v - x[i]), yv = gn.map((v, i) => v - g[i]), sy = s.reduce((a, v, i) => a + v * yv[i], 0);
    if (sy > 1e-12) {
      const Hy = Hi.map(r => r.reduce((a, v, j) => a + v * yv[j], 0)), yHy = yv.reduce((a, v, i) => a + v * Hy[i], 0);
      Hi = Hi.map((r, i) => r.map((v, j) => v + ((sy + yHy) * s[i] * s[j]) / (sy * sy) - (Hy[i] * s[j] + s[i] * Hy[j]) / sy));
    }
    const df = fx - fn; x = xn; fx = fn; g = gn;
    if (df < 1e-13 * (1 + Math.abs(fx)) && Math.max(...g.map(Math.abs)) < 1e-4) { converged = true; it++; break; }
  }
  return { x, fx, g, iterations: it, converged };
}

// rows + design → { beta, se, vcov, sigma, logSigmaSE, loglik, nq, iterations, converged, clusters, nobs }
export function fitGlmm(rows, design, { nq = 11, start } = {}) {
  const groups = groupCells(rows, design), gh = gaussHermite(nq);
  if (groups.length < 2) return null;
  const p = groups[0].cells[0].x.length, f = th => negLogLik(groups, th, gh);
  const x0 = start ? start.slice() : [...new Array(p).fill(0), Math.log(0.5)];
  const opt = bfgs(f, x0);
  const H = numHessian(f, opt.x); let V = null;
  try { V = invert(H); } catch { V = null; }
  const okV = V && V.every((r, i) => Number.isFinite(r[i]) && r[i] > 0);
  return {
    beta: opt.x.slice(0, p), se: okV ? opt.x.slice(0, p).map((_, i) => Math.sqrt(V[i][i])) : null, vcov: okV ? V.slice(0, p).map(r => r.slice(0, p)) : null,
    sigma: Math.exp(opt.x[p]), logSigmaSE: okV ? Math.sqrt(V[p][p]) : null, loglik: -opt.fx, nq, iterations: opt.iterations,
    converged: opt.converged && !!okV, gradMax: Math.max(...opt.g.map(Math.abs)), clusters: groups.length, nobs: groups.reduce((a, g) => a + g.cells.reduce((b, c) => b + c.n, 0), 0),
  };
}
