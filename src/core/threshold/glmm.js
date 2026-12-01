// Eşik analizi için karma etkili duyarlılık modeli (GLMM, katılımcıya rastgele kesişim).
// Küme-sağlam GEE-benzeri ana analizi DEĞİŞTİRMEZ; tekrarlı ölçümü olabilirlik temelinde ele alan ikinci bir bakış sunar.
//  • Doğrusal: logit P = β0 + β1·k + b_i  → eğim, SE (model temelli), z, p, odds oranı
//  • Kategorik (5 hücre): logit P = μ_k + b_i  → doğrusallıktan sapma için olabilirlik oranı testi (LRT, sd = 3)
//  • σ (rastgele kesişim SD'si) ve gizil ölçekte ICC = σ² / (σ² + π²/3)
// LRT χ² yaklaşımı: büyük örneklem varsayar; az kümede (≈ < 50) yaklaşık kalır. Karar kuralı (verdictKind) bu modele DAYANMAZ.
import { fitGlmm } from '../stats/glmm.js';
import { chi2sf, normSf2 } from '../stats/linalg.js';

export const GLMM_VERSION = 'nexus-glmm/1';
export const GLMM_NQ = 11;
// Doğrulama durumu (arayüz etiketi): 'python' = bağımsız Python referansıyla eşleşti (birim testi); 'python_lme4' = ek olarak CI'da lme4::glmer ile eşleşti.
export const GLMM_VALIDATION = 'python_lme4'; // CI 46548789269: lme4 2.1.0, nAGQ=11, 9/9 nicelik (β farkı ≤ 1e-6, log-olabilirlik ≤ 1e-10)
const LINEAR = k => [1, k], CATEGORICAL = k => [0, 1, 2, 3, 4].map(j => (k === j ? 1 : 0));

export function analyzeGlmm(rows, { nq = GLMM_NQ } = {}) {
  const levels = new Set(rows.map(r => Math.round(Number(r.defender_count))));
  if (![0, 1, 2, 3, 4].every(k => levels.has(k))) return { ok: false, reason: 'levels' };
  const lin = fitGlmm(rows, LINEAR, { nq });
  if (!lin || lin.clusters < 10) return { ok: false, reason: 'clusters' };
  const cat = fitGlmm(rows, CATEGORICAL, { nq, start: [...[0, 1, 2, 3, 4].map(() => lin.beta[0] + 2 * lin.beta[1]), Math.log(lin.sigma)] });
  const est = lin.beta[1], se = lin.se ? lin.se[1] : NaN, z = est / se;
  const chi2 = Math.max(0, 2 * (cat.loglik - lin.loglik));
  return {
    ok: true, version: GLMM_VERSION, nq, clusters: lin.clusters, nobs: lin.nobs, converged: lin.converged && cat.converged,
    slope: { est, se, z, p: normSf2(z), or: Math.exp(est), orCi95: [Math.exp(est - 1.959963984540054 * se), Math.exp(est + 1.959963984540054 * se)] },
    intercept: { est: lin.beta[0], se: lin.se ? lin.se[0] : NaN },
    sigma: lin.sigma, icc: lin.sigma ** 2 / (lin.sigma ** 2 + Math.PI ** 2 / 3),
    loglik: { linear: lin.loglik, categorical: cat.loglik },
    nonlinLRT: { chi2, df: 3, p: chi2sf(chi2, 3) },
    cellLogit: cat.beta, sigmaCategorical: cat.sigma,
  };
}
