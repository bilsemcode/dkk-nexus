// Eşik analizi sonuçlarının sunuma hazır türevleri (saf işlevler; arayüzden bağımsız, test edilir).
// Yeni istatistik üretmez: yalnızca analyzeThreshold çıktısındaki katsayılardan uyum eğrileri ve tablo satırları türetir.
import { designs, LEVELS } from './analyze.js';

export const MODEL_ORDER = ['linear', 'quadratic', 'hinge1', 'hinge2', 'hinge3', 'categorical'];
const sigmoid = z => 1 / (1 + Math.exp(-z));

// Model katsayılarından koşul başına uyum olasılığı p̂(k), k = 0..4
export function fittedCurve(model, name) {
  const d = designs[name]; if (!d || !model?.beta) return null;
  return LEVELS.map(k => sigmoid(d(k).reduce((a, x, i) => a + x * model.beta[i], 0)));
}
// Doğrusal logit eğimi: ek her görünür savunucu için odds oranı ve %95 Wald aralığı (küme-sağlam SE)
export function slopeOddsRatio(slope) {
  if (!slope || !Number.isFinite(slope.est) || !Number.isFinite(slope.se)) return null;
  return { or: Math.exp(slope.est), lo: Math.exp(slope.est - 1.96 * slope.se), hi: Math.exp(slope.est + 1.96 * slope.se) };
}
// Model tablosu: en düşük AIC/BIC işaretlenir (yalnızca betimsel)
export function modelRows(models) {
  if (!models) return [];
  const rows = MODEL_ORDER.filter(n => models[n]).map(n => ({ name: n, ...models[n] }));
  const minAic = Math.min(...rows.map(r => r.aic)), minBic = Math.min(...rows.map(r => r.bic));
  return rows.map(r => ({ ...r, bestAic: r.aic === minAic, bestBic: r.bic === minBic }));
}
// Öğrenci düzeyinde yorum: AIC farkı büyüklüğü (Burnham & Anderson eşikleri; betimsel rehber)
export const deltaBand = d => (!Number.isFinite(d) ? 'na' : d < 2 ? 'close' : d < 7 ? 'some' : 'little');
