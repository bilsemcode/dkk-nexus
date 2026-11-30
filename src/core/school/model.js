// SchoolLab "Sessizlikten eyleme" mini modeli: Dynamics çekirdeğinin (eşik modeli) küçük bir sınıf ağında KURGUSAL çalıştırılması.
// Bu bir SİMÜLASYONDUR: açık varsayımlara dayanır, gerçek bir sınıfı ya da bireyleri tahmin etmez; hiçbir veri seti kullanmaz.
// Düğümler isimsizdir ve tek tek incelenemez (bireye eşik/etiket atanıp gösterilmez).
import { runOnce, runMonteCarlo, ENGINE_VERSION } from '../dynamics/model.js';
import { parameterSource } from '../dynamics/calibration.js';

export const CLASS_N = 30, CLASS_STEPS = 24, TARGET = 0.5, MAX_SEEDS = 8, DEFAULT_SEED = 7;
// Komşularının hangi oranını açıkça destek verirken görünce katılırlar (ortalama eşik ve yayılımı). Tümü VARSAYIMDIR.
// Yayılım, eşiklerin pratikte hiç 0'a (yani "kimse görünmeden katılır") düşmeyeceği kadar dar tutulur; böylece 0 başlangıç destekçisinde
// kendiliğinden yayılma yapaylığı oluşmaz (ortalama − 3,5·sd > 0).
export const THRESHOLDS = { high: { mean: 0.5, sd: 0.12 }, mid: { mean: 0.3, sd: 0.08 }, low: { mean: 0.2, sd: 0.05 } };
// Kim kimi görüyor: ağ yapısı.
export const VISIBILITY = {
  wide: { type: 'random', meanDegree: 10 },
  close: { type: 'watts_strogatz', meanDegree: 4, rewire: 0.1 },
  groups: { type: 'clustered', meanDegree: 5, groups: 5, mixing: 0.05 },
};
export const THRESHOLD_IDS = Object.keys(THRESHOLDS), VISIBILITY_IDS = Object.keys(VISIBILITY);

export function normalizeParams(p = {}) {
  const seeds = Number.isFinite(p.seeds) ? Math.max(0, Math.min(MAX_SEEDS, Math.round(p.seeds))) : 2;
  return { seeds, threshold: THRESHOLD_IDS.includes(p.threshold) ? p.threshold : 'mid', visibility: VISIBILITY_IDS.includes(p.visibility) ? p.visibility : 'close', seed: Number.isInteger(p.seed) ? p.seed : DEFAULT_SEED };
}

export function classConfig(params) {
  const p = normalizeParams(params);
  return {
    n: CLASS_N, steps: CLASS_STEPS, target: TARGET, update: 'sync', seed: p.seed,
    network: { ...VISIBILITY[p.visibility] }, seeds: { count: p.seeds, strategy: 'random' },
    agents: { thresholdMean: THRESHOLDS[p.threshold].mean, heterogeneity: THRESHOLDS[p.threshold].sd, exposure: 'fraction', rule: 'threshold', seedsCommitted: true, reversion: 0, spontaneous: 0, calibration: null },
    mc: { resampleNetwork: true }, parameterSource: parameterSource('assumed'),
  };
}

// Tek kayıtlı çalıştırma (animasyon için).
export function runClass(params) { const cfg = classConfig(params), { sim, summary } = runOnce(cfg, cfg.seed, { record: true }); return { cfg, sim, summary }; }

// Aynı ayarlarla birçok rastgele sınıf düzeni: hedefe (yarıya) ulaşma oranı.
export function repeatRuns(params, reps = 100) {
  const cfg = classConfig(params), mc = runMonteCarlo(cfg, { reps, baseSeed: cfg.seed });
  return { reps: mc.reps, reached: mc.outcomes.spread, rate: mc.reps ? mc.outcomes.spread / mc.reps : null, medianFinal: mc.final.median, outcomes: mc.outcomes };
}

// Başlangıç destekçi sayısı 0..MAX için hedefe ulaşma oranı (diğer ayarlar sabit).
export function sweepSeeds(params, { reps = 60, max = MAX_SEEDS } = {}) {
  const p = normalizeParams(params), out = [];
  for (let k = 0; k <= max; k++) { const r = repeatRuns({ ...p, seeds: k }, reps); out.push({ seeds: k, reps: r.reps, reached: r.reached, rate: r.rate }); }
  return out;
}

// Okunabilir özet: yalnızca kaydedilen durumlardan.
export function describeRun(run) {
  const { sim, summary } = run, n = sim.cfg.n, f = sim.frac;
  return { n, initial: Math.round(f[0] * n), final: Math.round(f[f.length - 1] * n), steps: summary.steps, outcome: summary.outcome, reachedAt: summary.timeToTarget, counts: f.map(x => Math.round(x * n)) };
}

export const MODEL_INFO = { engine: ENGINE_VERSION, n: CLASS_N, steps: CLASS_STEPS, target: TARGET, kind: 'illustrative-simulation' };
