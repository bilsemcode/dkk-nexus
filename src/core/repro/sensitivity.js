// ReproLab — duyarlılık analizleri (saf işlevler; Worker'da ve testlerde aynen çalışır).
// Her analiz YALNIZCA verilen satırlardan hesaplanır. Amaç: sonucun makul analiz tercihlerine ne kadar bağlı olduğunu göstermek.
// Bu, sonucun DOĞRU olduğunu kanıtlamaz; yalnızca tercihlere karşı kararlılığını gösterir. Hiçbir kayıt silinmez: senaryolar kopya alt kümeler üzerinde çalışır.
import { analyzeThreshold, clusterBootstrap, compareModels, verdictKind, LEVELS } from '../threshold/analyze.js';
import { mulberry32, percentile } from '../stats/linalg.js';
import { pflagKey } from '../integrity/present.js';

const Z95 = 1.959963984540054;
const uniq = (rows, k) => [...new Set(rows.map(r => r[k]).filter(v => v !== undefined && v !== null && v !== ''))].sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b))));
const parts = rows => new Set(rows.map(r => r.participant_code));
const sd = a => { if (a.length < 2) return 0; const m = a.reduce((x, v) => x + v, 0) / a.length; return Math.sqrt(a.reduce((x, v) => x + (v - m) ** 2, 0) / (a.length - 1)); };
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? percentile(s, 0.5) : null; };
const range = a => (a.length ? { min: Math.min(...a), max: Math.max(...a), median: med(a), sd: sd(a) } : null);

// ——— Senaryo planı ———
// participantFlags: { kod: ['düşük çeşitlilik', ...] } (Bütünlük denetiminden). Dönüş: [{ id, group, param, rows }]
export function planScenarios(rows, { participantFlags = {} } = {}) {
  const out = [{ id: 'all', group: 'base', param: null, rows }];
  const flagged = new Set(Object.keys(participantFlags));
  const inScope = new Set(rows.map(r => r.participant_code));
  const flaggedHere = [...flagged].filter(c => inScope.has(c));
  if (flaggedHere.length) {
    out.push({ id: 'no_flagged', group: 'quality', param: flaggedHere.length, rows: rows.filter(r => !flagged.has(r.participant_code)) });
    const keys = [...new Set(flaggedHere.flatMap(c => participantFlags[c].map(pflagKey)))].sort();
    for (const k of keys) { const set = new Set(flaggedHere.filter(c => participantFlags[c].some(f => pflagKey(f) === k))); out.push({ id: 'flag', group: 'quality', param: k, n: set.size, rows: rows.filter(r => !set.has(r.participant_code)) }); }
  }
  const rt = rows.map(r => r.rt_ms).filter(v => Number.isFinite(v)).sort((a, b) => a - b);
  if (rt.length > 100) for (const q of [1, 5]) {
    const lo = percentile(rt, q / 100), hi = percentile(rt, 1 - q / 100);
    out.push({ id: 'rt_trim', group: 'rt', param: q, bounds: [lo, hi], rows: rows.filter(r => !Number.isFinite(r.rt_ms) || (r.rt_ms >= lo && r.rt_ms <= hi)) });
  }
  const hasOrder = rows.some(r => Number.isFinite(r.order_no));
  if (hasOrder) { const max = Math.max(...rows.map(r => r.order_no).filter(Number.isFinite)), mid = max / 2;
    out.push({ id: 'half', group: 'order', param: 'first', rows: rows.filter(r => !(r.order_no > mid)) }, { id: 'half', group: 'order', param: 'second', rows: rows.filter(r => !(r.order_no <= mid)) }); }
  for (const [grp, field] of [['grade', 'grade'], ['site', 'site_code'], ['device', 'device_class'], ['option', 'option_order_group']]) {
    const levels = uniq(rows, field); if (levels.length < 2) continue;
    for (const v of levels) out.push({ id: 'out', group: grp, param: v, rows: rows.filter(r => r[field] !== v) });
  }
  return out;
}

// Bir alt küme için özet (analyzeThreshold çıktısından)
export function summarizeScenario(th, rows) {
  const slope = th.slope && Number.isFinite(th.slope.est) ? { est: th.slope.est, se: th.slope.se, p: th.slope.p, lo: th.slope.est - Z95 * th.slope.se, hi: th.slope.est + Z95 * th.slope.se } : null;
  const inc = th.observedIncrements?.length ? th.observedIncrements.reduce((a, b) => (b.diff > a.diff ? b : a)) : null;
  const top = th.bootstrap ? [...th.bootstrap.largestIncrementFrequency].sort((a, b) => b.frequency - a.frequency)[0] : null;
  return { decisions: rows.length, participants: parts(rows).size, kind: th.kind, cells: th.cells.map(c => ({ n: c.n, p: Number.isFinite(c.p) ? c.p : null })), slope,
    nonlin: th.nonlinearity && Number.isFinite(th.nonlinearity.p) ? { chi2: th.nonlinearity.chi2, p: th.nonlinearity.p } : null,
    maxIncrement: inc ? { from: inc.from, to: inc.to, diff: inc.diff } : null, topBoot: top ? { from: top.from, to: top.to, frequency: top.frequency } : null };
}

export function runScenarios(plan, { B, seed }, { onProgress, alpha = 0.05 } = {}) {
  const results = []; let base = null;
  plan.forEach((sc, i) => {
    onProgress?.(i, plan.length);
    const unchanged = sc.id !== 'all' && base && sc.rows.length === base.decisions;
    let sum; if (unchanged) sum = { ...base }; else sum = summarizeScenario(analyzeThreshold(sc.rows, { B, seed, alpha }), sc.rows);
    const r = { ...sum, id: sc.id, group: sc.group, param: sc.param, n: sc.n ?? null, bounds: sc.bounds ?? null, unchanged: !!unchanged };
    if (sc.id === 'all') base = r; results.push(r);
  });
  const usable = results.filter(r => r.id !== 'all' && !r.unchanged && r.kind !== 'insufficient_data' && r.slope);
  const bs = base?.slope;
  const summary = {
    scenarios: results.length - 1, changed: results.filter(r => r.id !== 'all' && !r.unchanged).length, usable: usable.length,
    sameKind: usable.filter(r => r.kind === base.kind).length, sameDirection: bs ? usable.filter(r => Math.sign(r.slope.est) === Math.sign(bs.est)).length : 0,
    insufficient: results.filter(r => r.kind === 'insufficient_data').length,
    slopeRange: usable.length ? { min: Math.min(...usable.map(r => r.slope.est)), max: Math.max(...usable.map(r => r.slope.est)) } : null,
    kindCounts: usable.reduce((m, r) => ((m[r.kind] = (m[r.kind] || 0) + 1), m), {}),
  };
  return { results, summary };
}

// ——— Tohum duyarlılığı: yalnızca bootstrap yeniden çekilir (eğim/Wald/AIC tohumdan bağımsızdır) ———
export function seedSensitivity(rows, { B = 1000, seed = 12345, K = 20 } = {}, { onProgress } = {}) {
  const runs = [];
  for (let i = 0; i < K; i++) { onProgress?.(i, K); runs.push(clusterBootstrap(rows, { B, seed: seed + i })); }
  const inc = [0, 1, 2, 3].map(t => ({ from: t, to: t + 1,
    lo: range(runs.map(r => r.consecutive[t].ci95Diff[0])), hi: range(runs.map(r => r.consecutive[t].ci95Diff[1])), freq: range(runs.map(r => r.largestIncrementFrequency[t].frequency)),
    base: { lo: runs[0].consecutive[t].ci95Diff[0], hi: runs[0].consecutive[t].ci95Diff[1], freq: runs[0].largestIncrementFrequency[t].frequency } }));
  const cells = LEVELS.map(l => ({ level: l, lo: range(runs.map(r => r.cellProbability[l].ci95[0])), hi: range(runs.map(r => r.cellProbability[l].ci95[1])) }));
  const topIdx = runs.map(r => r.largestIncrementFrequency.reduce((a, b) => (b.frequency > a.frequency ? b : a)).from);
  const modeCount = [0, 1, 2, 3].map(t => topIdx.filter(x => x === t).length);
  return { K, B, seed, seeds: Array.from({ length: K }, (_, i) => seed + i), increments: inc, cells, topIncrementCounts: modeCount.map((c, t) => ({ from: t, to: t + 1, runs: c })) };
}

// ——— Bootstrap sayısı (B) duyarlılığı: aynı tohum, artan B ———
export const B_GRID = [100, 250, 500, 1000, 2000, 4000];
export function bGrid(rows, { seed = 12345, grid = B_GRID } = {}, { onProgress } = {}) {
  return grid.map((B, i) => {
    onProgress?.(i, grid.length); const b = clusterBootstrap(rows, { B, seed });
    return { B, valid: b.validReplicates, increments: b.consecutive.map(c => ({ from: c.from, to: c.to, lo: c.ci95Diff[0], hi: c.ci95Diff[1], width: c.ci95Diff[1] - c.ci95Diff[0] })) };
  });
}

// ——— Tek katılımcı etkisi (leave-one-participant-out / jackknife) ———
export function jackknife(rows, { alpha = 0.05 } = {}, { onProgress } = {}) {
  const by = new Map(); for (const r of rows) { if (!by.has(r.participant_code)) by.set(r.participant_code, []); by.get(r.participant_code).push(r); }
  const codes = [...by.keys()].sort(), G = codes.length;
  if (G < 3) return { G, skipped: true };                                   // tek/iki katılımcıda dışarıda bırakılacak anlamlı küme kalmaz
  const full = compareModels(rows, { only: ['linear', 'categorical'] });
  const fullKind = verdictKind(full.slope, full.nonlinearity, alpha);
  const per = [];
  codes.forEach((c, i) => {
    if (i % 20 === 0) onProgress?.(i, G);
    const sub = []; for (const k of codes) if (k !== c) for (const r of by.get(k)) sub.push(r);
    const m = compareModels(sub, { only: ['linear', 'categorical'] });
    per.push({ code: c, decisions: by.get(c).length, est: m.slope.est, se: m.slope.se, p: m.slope.p, nonlinP: m.nonlinearity.p, kind: verdictKind(m.slope, m.nonlinearity, alpha) });
  });
  const ests = per.map(x => x.est).filter(Number.isFinite), mean = ests.reduce((a, v) => a + v, 0) / (ests.length || 1);
  const jkSE = Math.sqrt(((G - 1) / G) * ests.reduce((a, v) => a + (v - mean) ** 2, 0));
  const withDelta = per.map(x => ({ ...x, delta: x.est - full.slope.est })).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  return { G, full: { est: full.slope.est, se: full.slope.se, p: full.slope.p, kind: fullKind }, jackknifeSE: jkSE, min: Math.min(...ests), max: Math.max(...ests), maxAbsDelta: Math.abs(withDelta[0].delta),
    kindCounts: per.reduce((m, x) => ((m[x.kind] = (m[x.kind] || 0) + 1), m), {}), flips: per.filter(x => x.kind !== fullKind).map(x => x.code), top: withDelta.slice(0, 5).map(x => ({ code: x.code, delta: x.delta, kind: x.kind })) };
}

// ——— Bölünmüş-yarı tekrarlanabilirlik: katılımcılar rastgele iki yarıya bölünür; iki yarı bağımsız analiz edilir ———
// Yarılar daha az katılımcı içerir: sonuç türü uyuşmazlığı güç kaybından da kaynaklanabilir.
export function splitHalf(rows, { M = 100, seed = 12345, alpha = 0.05 } = {}, { onProgress } = {}) {
  const by = new Map(); for (const r of rows) { if (!by.has(r.participant_code)) by.set(r.participant_code, []); by.get(r.participant_code).push(r); }
  const codes = [...by.keys()].sort(), G = codes.length, half = Math.floor(G / 2), res = [];
  if (G < 4) return { M: 0, G, half, splits: [], summary: null };
  for (let m = 0; m < M; m++) {
    if (m % 10 === 0) onProgress?.(m, M);
    const rand = mulberry32(seed + 7919 * (m + 1)), idx = codes.slice();
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    const one = list => { const sub = []; for (const c of list) for (const r of by.get(c)) sub.push(r); const f = compareModels(sub, { only: ['linear', 'categorical'] }); return { est: f.slope.est, p: f.slope.p, kind: verdictKind(f.slope, f.nonlinearity, alpha), n: list.length }; };
    res.push({ a: one(idx.slice(0, half)), b: one(idx.slice(half, half * 2)) });
  }
  const ok = res.filter(s => Number.isFinite(s.a.est) && Number.isFinite(s.b.est));
  const diffs = ok.map(s => Math.abs(s.a.est - s.b.est)), sig = s => Number.isFinite(s.p) && s.p < alpha;
  return { M: res.length, G, half, summary: {
    valid: ok.length, sameSign: ok.filter(s => Math.sign(s.a.est) === Math.sign(s.b.est)).length, sameKind: ok.filter(s => s.a.kind === s.b.kind).length,
    bothSignificant: ok.filter(s => sig(s.a) && sig(s.b)).length, neitherSignificant: ok.filter(s => !sig(s.a) && !sig(s.b)).length, oneSignificant: ok.filter(s => sig(s.a) !== sig(s.b)).length,
    estRange: range(ok.flatMap(s => [s.a.est, s.b.est])), diffMedian: med(diffs), diffP95: diffs.length ? percentile([...diffs].sort((x, y) => x - y), 0.95) : null,
    kindCounts: ok.flatMap(s => [s.a.kind, s.b.kind]).reduce((m, k) => ((m[k] = (m[k] || 0) + 1), m), {}) } };
}
