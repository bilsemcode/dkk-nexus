// NEXUS Dynamics — ajan tabanlı model (Granovetter eşik modeli + Centola tarzı karmaşık bulaşma seçeneği).
// Çekirdek model İKİLİDİR: ajan "görünür kamusal savunucu" (1) ya da değil (0). Beş davranış kategorili bir model,
// doğrulanmış geçiş olasılıkları olmadığından UYDURULMADI.
// Bu bir SİMÜLASYONDUR: açık varsayımlara dayanır, gerçek öğrencileri/gelecek davranışı tahmin etmez.
import { mulberry32, normalSampler, percentile } from '../stats/linalg.js';
import { generateNetwork, ensureCommunities, seedRanking } from './networks.js';
import { empiricalThresholdCdf, sampleThreshold, parameterSource } from './calibration.js';

export const ENGINE_VERSION = 'dkk-nexus-dynamics/0.1.0';
export const DISCLAIMER = 'Bu çıktı açık varsayımlara dayalı ajan tabanlı bir simülasyondur; ampirik araştırma bulgusu veya nedensellik kanıtı değildir ve gelecekteki gerçek davranışı tahmin etmez. Simülasyon yüzdelik bantları ampirik güven aralığı değildir.';

export const DEFAULTS = {
  n: 50,
  network: { type: 'watts_strogatz', meanDegree: 6, rewire: 0.1, m: 3, groups: 5, mixing: 0.1 },
  seeds: { count: 1, strategy: 'random' },
  agents: { thresholdMean: 0.35, heterogeneity: 0.15, exposure: 'fraction', rule: 'threshold', steepness: 12, reversion: 0, seedsCommitted: true, spontaneous: 0, refGroupSize: 4, calibration: null },
  update: 'sync', steps: 30, seed: 1, target: 0.5,
  mc: { resampleNetwork: true },
  parameterSource: parameterSource('assumed'),
};

const merge = (a, b) => { const o = { ...a }; for (const k of Object.keys(b || {})) o[k] = (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') ? merge(a[k], b[k]) : b[k]; return o; };
export function normalizeConfig(cfg = {}) {
  const c = merge(DEFAULTS, cfg);
  if (!Number.isInteger(c.n) || c.n < 4 || c.n > 1000) throw new Error('n 4–1000 arasında tam sayı olmalı');
  if (!(c.steps >= 1 && c.steps <= 1000)) throw new Error('steps 1–1000 olmalı');
  if (!Number.isInteger(c.seeds.count) || c.seeds.count < 0 || c.seeds.count > c.n) throw new Error('başlangıç savunucu sayısı 0..n olmalı');
  if (!['sync', 'async'].includes(c.update)) throw new Error('update sync|async olmalı');
  if (!['threshold', 'logistic'].includes(c.agents.rule)) throw new Error('rule threshold|logistic olmalı');
  if (!['fraction', 'count'].includes(c.agents.exposure)) throw new Error('exposure fraction|count olmalı');
  for (const [k, lo, hi] of [['thresholdMean', 0, 1], ['heterogeneity', 0, 1], ['reversion', 0, 1], ['spontaneous', 0, 1]]) if (!(c.agents[k] >= lo && c.agents[k] <= hi)) throw new Error(`agents.${k} ${lo}–${hi} olmalı`);
  if (!(c.target > 0 && c.target <= 1)) throw new Error('target (0,1] olmalı');
  return c;
}

// Bağımsız rastgelelik akışları: ağ / eşikler / tohum seçimi / dinamik. Strateji ya da tohum sayısı değişince ağ ve eşikler DEĞİŞMEZ (ortak rastgele sayılar).
export function mixSeed(a, b) {
  let h = (a ^ Math.imul(b + 0x7F4A7C15, 0x9E3779B1)) >>> 0;
  h ^= h >>> 16; h = Math.imul(h, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return h >>> 0;
}
export const streams = seed => ({ net: mulberry32(mixSeed(seed, 1)), thr: mulberry32(mixSeed(seed, 2)), seeds: mulberry32(mixSeed(seed, 3)), dyn: mulberry32(mixSeed(seed, 4)) });

export function buildScenario(cfgIn, seed = cfgIn.seed ?? 1, { network = null } = {}) {
  const cfg = normalizeConfig(cfgIn), st = streams(seed);
  const net = network ?? generateNetwork(cfg.n, cfg.network, st.net);
  if (!net.community && ['spread', 'concentrated'].includes(cfg.seeds.strategy)) ensureCommunities(net, mulberry32(mixSeed(seed, 5)));
  // eşikler
  const norm = normalSampler(st.thr), cdf = cfg.agents.calibration ? empiricalThresholdCdf(cfg.agents.calibration.p) : null;
  const thresholds = new Float64Array(cfg.n);
  for (let i = 0; i < cfg.n; i++) {
    const z = norm(), u = st.thr(); // her ikisi de HER ajan için tüketilir ⇒ akış kalibrasyondan bağımsız hizalı
    thresholds[i] = cdf ? sampleThreshold(cdf, u) : Math.min(1, Math.max(0, cfg.agents.thresholdMean + cfg.agents.heterogeneity * z));
  }
  const ranking = cfg.seeds.count > 0 ? seedRanking(net, cfg.seeds.strategy, st.seeds) : [];
  const seedsIdx = ranking.slice(0, cfg.seeds.count);
  return { cfg, net, thresholds, seedsIdx, dyn: st.dyn, seed };
}

export function createSimulation(scenario, { record = true } = {}) {
  const { cfg, net, thresholds, seedsIdx, dyn } = scenario, n = cfg.n, a = cfg.agents;
  const committed = new Uint8Array(n), state = new Uint8Array(n), adoptedAt = new Int16Array(n).fill(-1);
  for (const i of seedsIdx) { state[i] = 1; adoptedAt[i] = 0; if (a.seedsCommitted) committed[i] = 1; }
  const required = a.exposure === 'count' ? Array.from(thresholds, th => (th === Infinity ? Infinity : Math.ceil(th * a.refGroupSize - 1e-9))) : null;
  const frac = [seedsIdx.length / n], states = record ? [state.slice()] : null, events = [];
  let t = 0;
  const prob = (i, s) => { // P(ajan i bu adımda savunmaya yönelir | komşuluk)
    const deg = net.adj[i].length; let c = 0; for (const j of net.adj[i]) c += s[j];
    let q;
    if (a.rule === 'threshold') q = a.exposure === 'fraction' ? ((deg ? c / deg : 0) >= thresholds[i] - 1e-12 ? 1 : 0) : (c >= required[i] ? 1 : 0);
    else { const x = a.exposure === 'fraction' ? (deg ? c / deg : 0) - thresholds[i] : (c - required[i] + 0.5) / a.refGroupSize; q = 1 / (1 + Math.exp(-a.steepness * x)); if (!Number.isFinite(x)) q = x > 0 ? 1 : 0; }
    return a.spontaneous ? q + (1 - q) * a.spontaneous : q;
  };
  const decide = (i, s) => {
    const q = prob(i, s);
    if (s[i] === 0) return dyn() < q ? 1 : 0;
    if (committed[i] || a.reversion === 0) return 1;
    return dyn() < a.reversion * (1 - q) ? 0 : 1;
  };
  function step() {
    if (t >= cfg.steps) return false;
    t++;
    const before = state.slice(); let flips = 0, rev = 0;
    if (cfg.update === 'sync') {
      const next = new Uint8Array(n); for (let i = 0; i < n; i++) next[i] = decide(i, before);
      for (let i = 0; i < n; i++) { if (next[i] !== state[i]) { next[i] ? flips++ : rev++; if (next[i] && adoptedAt[i] < 0) adoptedAt[i] = t; } state[i] = next[i]; }
    } else {
      const order = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(dyn() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      for (const i of order) { const nv = decide(i, state); if (nv !== state[i]) { nv ? flips++ : rev++; if (nv && adoptedAt[i] < 0) adoptedAt[i] = t; } state[i] = nv; }
    }
    let sum = 0; for (let i = 0; i < n; i++) sum += state[i];
    frac.push(sum / n); events.push({ t, adopted: flips, reverted: rev });
    if (states) states.push(state.slice());
    return true;
  }
  return { cfg, net, thresholds, seedsIdx, state, adoptedAt, frac, states, events, get t() { return t; }, step, run() { while (step()); return summarize(this); } };
}

export function summarize(sim) {
  const { frac, cfg } = sim, init = frac[0], fin = frac[frac.length - 1], peak = Math.max(...frac);
  const hit = frac.findIndex(f => f >= cfg.target - 1e-12);
  let outcome = 'partial';
  if (fin >= cfg.target - 1e-12) outcome = 'spread'; else if (fin < peak - 1e-12) outcome = 'regressed'; else if (peak === init) outcome = 'stalled';
  return { initial: init, final: fin, peak, timeToTarget: hit < 0 ? null : hit, outcome, steps: frac.length - 1 };
}

export function runOnce(cfg, seed = cfg.seed ?? 1, opts = {}) {
  const sim = createSimulation(buildScenario(cfg, seed, opts), { record: opts.record ?? true });
  const summary = sim.run(); return { sim, summary };
}

// ---- Monte Carlo ----
export function runMonteCarlo(cfgIn, { reps = 100, baseSeed = cfgIn.seed ?? 1, onProgress = null, shouldCancel = null } = {}) {
  const cfg = normalizeConfig(cfgIn), T = cfg.steps, curves = new Float32Array(reps * (T + 1)), finals = [], outcomes = { spread: 0, partial: 0, stalled: 0, regressed: 0 }, times = [];
  const fixedNet = cfg.mc.resampleNetwork ? null : buildScenario(cfg, baseSeed).net;
  let done = 0;
  for (let r = 0; r < reps; r++) {
    if (shouldCancel && shouldCancel()) break;
    const seed = mixSeed(baseSeed, r + 1000);
    const { sim, summary } = runOnce(cfg, seed, { record: false, network: fixedNet });
    for (let t = 0; t <= T; t++) curves[r * (T + 1) + t] = sim.frac[t];
    finals.push(summary.final); outcomes[summary.outcome]++; if (summary.timeToTarget !== null) times.push(summary.timeToTarget);
    done++; if (onProgress && (r % 10 === 9 || r === reps - 1)) onProgress(done, reps);
  }
  const band = q => Array.from({ length: T + 1 }, (_, t) => { const col = []; for (let r = 0; r < done; r++) col.push(curves[r * (T + 1) + t]); col.sort((x, y) => x - y); return percentile(col, q); });
  const sortedF = [...finals].sort((a, b) => a - b), sortedT = [...times].sort((a, b) => a - b);
  const hist = Array.from({ length: 20 }, () => 0); finals.forEach(f => hist[Math.min(19, Math.floor(f * 20))]++);
  return {
    engine: ENGINE_VERSION, reps: done, requestedReps: reps, cancelled: done < reps, baseSeed, steps: T, target: cfg.target,
    median: band(0.5), bands: { p5: band(0.05), p25: band(0.25), p75: band(0.75), p95: band(0.95) },
    final: { mean: finals.reduce((a, v) => a + v, 0) / Math.max(1, done), median: sortedF.length ? percentile(sortedF, 0.5) : null, histogram20: hist },
    reachedTargetRate: done ? (done - (done - times.length)) / done : 0, reachedCount: times.length,
    timeToTarget: { medianAmongReached: sortedT.length ? percentile(sortedT, 0.5) : null, nReached: sortedT.length },
    outcomes, curves, disclaimer: DISCLAIMER, bandNote: 'Bantlar simülasyon çıktılarının yüzdeliğidir; ampirik güven aralığı değildir.',
  };
}

// İki konfigürasyonu AYNI tohum ve ortak rastgele sayılarla karşılaştır (eşleştirilmiş fark).
export function compareMonteCarlo(cfgA, cfgB, { reps = 100, baseSeed = 1, onProgress = null, shouldCancel = null } = {}) {
  const A = runMonteCarlo(cfgA, { reps, baseSeed, shouldCancel, onProgress: onProgress && ((d, r) => onProgress(d, r * 2)) }), B = runMonteCarlo(cfgB, { reps, baseSeed, shouldCancel });
  const T = Math.min(A.steps, B.steps), n = Math.min(A.reps, B.reps), diffs = [];
  for (let r = 0; r < n; r++) diffs.push(A.curves[r * (A.steps + 1) + T] - B.curves[r * (B.steps + 1) + T]);
  const s = [...diffs].sort((a, b) => a - b), mean = diffs.reduce((a, v) => a + v, 0) / Math.max(1, n);
  return { A, B, pairedFinalDifference: { mean, median: n ? percentile(s, 0.5) : null, p5: n ? percentile(s, 0.05) : null, p95: n ? percentile(s, 0.95) : null, shareAGreater: diffs.filter(d => d > 1e-12).length / Math.max(1, n), shareEqual: diffs.filter(d => Math.abs(d) <= 1e-12).length / Math.max(1, n), shareBGreater: diffs.filter(d => d < -1e-12).length / Math.max(1, n), n },
    note: 'Eşleştirilmiş fark: aynı tohum ve ortak ağ/eşik rastgeleliği altında A − B. Yüzdelikler simülasyon dağılımıdır, güven aralığı değildir. Yayılımın başarısız olduğu/gerilediği koşullar sonuçlara dahildir.' };
}

// ---- Dışa aktarma ----
export function exportResult(cfgIn, mc, { includeCurves = false } = {}) {
  const cfg = normalizeConfig(cfgIn), { curves, ...rest } = mc;
  const cfgOut = JSON.parse(JSON.stringify(cfg, (k, v) => (v === Infinity ? null : v)));
  return { engine: ENGINE_VERSION, exported_at: new Date().toISOString(), parameter_source: cfg.parameterSource, config: cfgOut, random_seed: mc.baseSeed, disclaimer: DISCLAIMER, results: { ...rest, ...(includeCurves ? { curves: Array.from(curves) } : {}) } };
}
export function curvesToCsv(mc) {
  const rows = ['adim,medyan,p5,p25,p75,p95'];
  for (let t = 0; t <= mc.steps; t++) rows.push([t, mc.median[t], mc.bands.p5[t], mc.bands.p25[t], mc.bands.p75[t], mc.bands.p95[t]].map(v => (typeof v === 'number' ? +v.toFixed(6) : v)).join(','));
  return rows.join('\n') + '\n';
}
