// NEXUS Behavior — davranış örüntüleri, karar süreleri, senaryo dağılımları ve görünürlük farkı.
// HER DEĞER yüklenen satırlardan hesaplanır; sabit/örnek/rapor değeri yoktur. Hiçbir kayıt silinmez ya da dışlanmaz:
// geçersiz/eksik alanlı satırlar yalnızca ilgili hesabın dışında kalır ve sayıları raporlanır.
//
// Tanımlar (yazılım tanımıdır; araştırma ekibi kendi operasyonel tanımını kullanıyorsa ekranlardaki adlandırma ona göre güncellenmelidir):
//  • Oran ve aralığı: katılımcı kümelerine göre sağlam (doğrusallaştırılmış oran tahmincisi), normal yaklaşımlı %95 aralık, [0,1]'e kırpılır.
//  • Görünürlük farkı: yüksek görünürlük koşullarındaki kamusal savunma oranı − düşük görünürlük koşullarındaki oran (yüzde puan).
//    İki karşılaştırma: "uç" (4 görünür savunucu vs 0) ve "bant" (3–4 vs 0–1). Orta koşul (2) farka girmez.
//  • Görünmez destek payı: destekleyici davranışlar (özel destek + kamusal savunma) içinde kamusal OLMAYANIN payı.
import { mulberry32, percentile, fsf } from '../stats/linalg.js';
import { fitLogistic, clusterRobustCov, waldTest } from '../stats/logistic.js';
import { DECISIONS } from '../integrity/quality.js';
import { DECISION_ORDER } from '../io/summary.js';
import { NO_FIELD_DATA_WARNING } from '../integrity/origin.js';
import { HASH_DISCLAIMER } from '../integrity/manifest.js';
import { ANALYSIS_VERSION } from '../io/pipeline.js';

export const BEHAVIOR_VERSION = 'nexus-behavior/1';
export const Z95 = 1.959963984540054;
export const LEVELS = [0, 1, 2, 3, 4];
export const CONTRASTS = { extreme: { low: [0], high: [4] }, band: { low: [0, 1], high: [3, 4] } };
export const RT_BINS = 24, GAP_BINS = 10, ENTROPY_BINS = 8, FAST_MS = 1000, LONG_MS = 120000;
export const MIN_PER_SCENARIO = 5;

const natCmp = (a, b) => String(a).localeCompare(String(b), 'en', { numeric: true });
const codeCmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const isBin = v => v === 0 || v === 1;
const validRt = r => Number.isFinite(r.rt_ms) && r.rt_ms > 0;

// ——— Genel yardımcılar ———
export function quantSummary(vals) {
  const a = vals.filter(Number.isFinite).sort((x, y) => x - y), n = a.length;
  if (!n) return { n: 0, min: null, p5: null, q1: null, median: null, q3: null, p95: null, max: null, mean: null, sd: null };
  const mean = a.reduce((s, v) => s + v, 0) / n, sd = n > 1 ? Math.sqrt(a.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1)) : null;
  return { n, min: a[0], p5: percentile(a, 0.05), q1: percentile(a, 0.25), median: percentile(a, 0.5), q3: percentile(a, 0.75), p95: percentile(a, 0.95), max: a[n - 1], mean, sd };
}
// Kümeye (katılımcıya) göre sağlam oran: p = Σy/Σn; Var = G/(G−1) · Σ(y_i − p n_i)² / (Σn)²
export function clusterRatio(rows, inSet, isEvent) {
  const m = new Map();
  for (const r of rows) { if (!inSet(r)) continue; let a = m.get(r.participant_code); if (!a) m.set(r.participant_code, a = [0, 0]); a[0]++; if (isEvent(r)) a[1]++; }
  let N = 0, Y = 0; for (const [n, y] of m.values()) { N += n; Y += y; }
  const G = m.size;
  if (!N) return { n: 0, k: 0, p: null, se: null, lo: null, hi: null, G };
  const p = Y / N; let se = null, lo = null, hi = null;
  if (G >= 2) { let ss = 0; for (const [n, y] of m.values()) ss += (y - p * n) ** 2; se = Math.sqrt((G / (G - 1)) * ss) / N; lo = Math.max(0, p - Z95 * se); hi = Math.min(1, p + Z95 * se); }
  return { n: N, k: Y, p, se, lo, hi, G };
}
const byKey = (rows, key) => { const m = new Map(); for (const r of rows) { const k = r[key]; if (k === undefined || k === null || k === '') continue; if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; };
const byParticipant = rows => byKey(rows, 'participant_code');
const sortedKeys = (m, cmp = natCmp) => [...m.keys()].sort(cmp);

// ——— 1) Karar kategorileri ———
function categories(rows) {
  const withDec = rows.filter(r => DECISIONS.includes(r.decision));
  if (!withDec.length) return { available: false, n: 0 };
  const stat = (set, d) => clusterRatio(set, () => true, r => r.decision === d);
  const overall = DECISION_ORDER.map(d => ({ decision: d, ...stat(withDec, d) }));
  const byCondition = LEVELS.map(level => { const set = withDec.filter(r => r.defender_count === level); return { level, n: set.length, decisions: Object.fromEntries(DECISION_ORDER.map(d => [d, set.length ? stat(set, d) : { n: 0, k: 0, p: null, se: null, lo: null, hi: null, G: 0 }])) }; });
  const grp = key => { const m = byKey(withDec, key); return sortedKeys(m).map(v => { const set = m.get(v); return { value: v, n: set.length, participants: byParticipant(set).size, shares: Object.fromEntries(DECISION_ORDER.map(d => [d, set.filter(r => r.decision === d).length / set.length])) }; }); };
  return { available: true, n: withDec.length, excluded: rows.length - withDec.length, overall, byCondition, byGrade: grp('grade'), byDevice: grp('device_class'), bySite: grp('site_code') };
}

// ——— 2) Senaryo dağılımları ———
function scenarioHeterogeneity(rows, ids) {
  const used = rows.filter(r => isBin(r.public_defend) && LEVELS.includes(r.defender_count));
  if (ids.length < 3) return { status: 'insufficient', reason: 'few_scenarios', S: ids.length };
  const idx = new Map(ids.map((id, i) => [id, i])), counts = new Array(ids.length).fill(0);
  for (const r of used) counts[idx.get(r.scenario_id)]++;
  if (counts.some(c => c < MIN_PER_SCENARIO)) return { status: 'insufficient', reason: 'small_cell', S: ids.length, minN: Math.min(...counts) };
  const q = 2 + (ids.length - 1), X = used.map(r => { const row = new Array(q).fill(0); row[0] = 1; row[1] = r.defender_count; const j = idx.get(r.scenario_id); if (j > 0) row[1 + j] = 1; return row; });
  const y = used.map(r => r.public_defend), fit = fitLogistic(X, y);
  if (!fit.converged || fit.separation) return { status: 'unstable', S: ids.length };
  const V = clusterRobustCov(fit, X, y, used.map(r => r.participant_code)); if (!V) return { status: 'unstable', S: ids.length };
  const C = []; for (let j = 2; j < q; j++) { const row = new Array(q).fill(0); row[j] = 1; C.push(row); }
  const w = waldTest(fit.beta, V, C), G = new Set(used.map(r => r.participant_code)).size, df = w.df;
  if (!Number.isFinite(w.chi2)) return { status: 'unstable', S: ids.length };
  if (G - df < 1) return { status: 'insufficient', reason: 'few_participants', S: ids.length, G, df };
  // Çok sayıda katsayıyı birlikte sınayan küme-sağlam χ² iyimserdir (benzetimde ~%15 yanlış ret / %5 hedef);
  // bu yüzden Hotelling türü düzeltme kullanılır: F = (G−df)/(df·(G−1)) · W ~ F(df, G−df). χ² p-değeri karşılaştırma için de saklanır.
  const F = ((G - df) / (df * (G - 1))) * w.chi2, df2 = G - df;
  return { status: 'ok', S: ids.length, chi2: w.chi2, df, F, df2, p: fsf(F, df, df2), pChi2: w.p, G, n: used.length, adjusted_for: 'defender_count (doğrusal)' };
}
function scenarios(rows, hasDec) {
  const m = byKey(rows, 'scenario_id'), ids = sortedKeys(m);
  if (!ids.length) return { available: false };
  const list = ids.map(id => {
    const set = m.get(id), pd = clusterRatio(set, r => isBin(r.public_defend), r => r.public_defend === 1), dec = set.filter(r => DECISIONS.includes(r.decision)), rts = set.filter(validRt).map(r => r.rt_ms);
    return { id, n: set.length, participants: byParticipant(set).size, pd, shares: hasDec && dec.length ? Object.fromEntries(DECISION_ORDER.map(d => [d, dec.filter(r => r.decision === d).length / dec.length])) : null, rtMedian: rts.length ? percentile(rts.sort((a, b) => a - b), 0.5) : null };
  });
  const matrix = ids.map(id => LEVELS.map(level => { const set = m.get(id).filter(r => r.defender_count === level && isBin(r.public_defend)); const k = set.reduce((a, r) => a + r.public_defend, 0); return { n: set.length, k, p: set.length ? k / set.length : null }; }));
  const rated = list.filter(s => s.pd.p !== null), lo = rated.reduce((a, s) => (a === null || s.pd.p < a.pd.p ? s : a), null), hi = rated.reduce((a, s) => (a === null || s.pd.p > a.pd.p ? s : a), null);
  return { available: true, ids, list, matrix, min: lo && { id: lo.id, p: lo.pd.p, n: lo.pd.n }, max: hi && { id: hi.id, p: hi.pd.p, n: hi.pd.n }, heterogeneity: scenarioHeterogeneity(rows, ids) };
}

// ——— 3) Karar süreleri ———
function logHistogram(vals, K = RT_BINS) {
  if (!vals.length) return { edges: [], counts: [], n: 0 };
  const lo = Math.min(...vals), hi = Math.max(...vals);
  if (lo === hi) return { edges: [lo, hi], counts: [vals.length], n: vals.length, degenerate: true };
  const l0 = Math.log(lo), l1 = Math.log(hi), edges = Array.from({ length: K + 1 }, (_, i) => Math.exp(l0 + ((l1 - l0) * i) / K));
  edges[0] = lo; edges[K] = hi;
  const counts = new Array(K).fill(0);
  for (const v of vals) { let b = Math.floor(((Math.log(v) - l0) / (l1 - l0)) * K); if (b >= K) b = K - 1; if (b < 0) b = 0; counts[b]++; }
  return { edges, counts, n: vals.length };
}
function decisionTimes(rows, hasDec) {
  const valid = rows.filter(validRt);
  if (!valid.length) return { available: false, missing: rows.length };
  const all = valid.map(r => r.rt_ms);
  const byCondition = LEVELS.map(level => ({ level, ...quantSummary(valid.filter(r => r.defender_count === level).map(r => r.rt_ms)) }));
  const byDecision = hasDec ? DECISION_ORDER.map(d => ({ decision: d, ...quantSummary(valid.filter(r => r.decision === d).map(r => r.rt_ms)) })) : null;
  const byPublic = [{ key: 'public', ...quantSummary(valid.filter(r => r.public_defend === 1).map(r => r.rt_ms)) }, { key: 'other', ...quantSummary(valid.filter(r => r.public_defend === 0).map(r => r.rt_ms)) }];
  const om = byKey(rows, 'order_no'), byOrder = [...om.keys()].filter(Number.isFinite).sort((a, b) => a - b).map(o => {
    const set = om.get(o), rt = set.filter(validRt).map(r => r.rt_ms), pd = set.filter(r => isBin(r.public_defend));
    return { order: o, n: set.length, rt: quantSummary(rt), pd: pd.length ? pd.reduce((a, r) => a + r.public_defend, 0) / pd.length : null, pdN: pd.length };
  });
  const pm = byParticipant(valid), partMed = [...pm.values()].map(set => percentile(set.map(r => r.rt_ms).sort((a, b) => a - b), 0.5));
  return {
    available: true, overall: quantSummary(all), byCondition, byDecision, byPublic, byOrder: byOrder.length ? byOrder : null, hist: logHistogram(all), participantMedian: quantSummary(partMed),
    flags: { missing: rows.length - valid.length, fast: valid.filter(r => r.rt_ms < FAST_MS).length, long: valid.filter(r => r.rt_ms > LONG_MS).length, fastMs: FAST_MS, longMs: LONG_MS },
  };
}

// ——— 4) Görünürlük farkı ———
function pooledGap(rows, c) {
  const pm = new Map();
  for (const r of rows) {
    if (!isBin(r.public_defend)) continue;
    const hi = c.high.includes(r.defender_count), lo = c.low.includes(r.defender_count); if (!hi && !lo) continue;
    let a = pm.get(r.participant_code); if (!a) pm.set(r.participant_code, a = { nH: 0, yH: 0, nL: 0, yL: 0 });
    if (hi) { a.nH++; a.yH += r.public_defend; } else { a.nL++; a.yL += r.public_defend; }
  }
  return pm;
}
function visibilityContrast(rows, c, { B, seed }) {
  const pm = pooledGap(rows, c), G = pm.size;
  let NH = 0, YH = 0, NL = 0, YL = 0; for (const a of pm.values()) { NH += a.nH; YH += a.yH; NL += a.nL; YL += a.yL; }
  if (!NH || !NL) return { status: 'insufficient', nHigh: NH, nLow: NL };
  const pH = YH / NH, pL = YL / NL; let ss = 0;
  for (const a of pm.values()) { const d = (a.yH - pH * a.nH) / NH - (a.yL - pL * a.nL) / NL; ss += d * d; }
  const diff = pH - pL, se = G >= 2 ? Math.sqrt((G / (G - 1)) * ss) : null;
  const pooled = { pHigh: pH, pLow: pL, nHigh: NH, nLow: NL, diff, se, lo: se === null ? null : diff - Z95 * se, hi: se === null ? null : diff + Z95 * se, G };
  // Katılımcı düzeyi (yalnızca iki tarafta da gözlemi olanlar) — dağılım toplulaştırılmıştır; tekil kayıt listelenmez
  const codes = [...pm.keys()].filter(k => pm.get(k).nH > 0 && pm.get(k).nL > 0).sort(codeCmp), gaps = codes.map(k => { const a = pm.get(k); return a.yH / a.nH - a.yL / a.nL; }), m = gaps.length;
  let part = { m, skipped: G - m };
  if (m >= 1) {
    const mean = gaps.reduce((s, v) => s + v, 0) / m, sd = m > 1 ? Math.sqrt(gaps.reduce((s, v) => s + (v - mean) ** 2, 0) / (m - 1)) : null, seM = sd === null ? null : sd / Math.sqrt(m);
    let boot = null;
    if (m >= 2) { const rand = mulberry32(seed), means = new Array(B); for (let b = 0; b < B; b++) { let s = 0; for (let j = 0; j < m; j++) s += gaps[Math.floor(rand() * m)]; means[b] = s / m; } means.sort((x, y) => x - y); boot = { B, seed, lo: percentile(means, 0.025), hi: percentile(means, 0.975) }; }
    const counts = new Array(GAP_BINS).fill(0), w = 2 / GAP_BINS; for (const g of gaps) { let b = Math.floor((g + 1) / w + 1e-9); if (b >= GAP_BINS) b = GAP_BINS - 1; if (b < 0) b = 0; counts[b]++; }
    part = { m, skipped: G - m, mean, sd, se: seM, lo: seM === null ? null : mean - Z95 * seM, hi: seM === null ? null : mean + Z95 * seM, boot, positive: gaps.filter(g => g > 1e-12).length, zero: gaps.filter(g => Math.abs(g) <= 1e-12).length, negative: gaps.filter(g => g < -1e-12).length, hist: { counts, edges: Array.from({ length: GAP_BINS + 1 }, (_, i) => -1 + i * w) } };
  }
  return { status: 'ok', low: c.low, high: c.high, pooled, participant: part };
}
function visibility(rows, hasDec, opts) {
  const usable = rows.filter(r => isBin(r.public_defend) && LEVELS.includes(r.defender_count));
  if (!usable.length) return { available: false };
  const dose = LEVELS.map(level => ({ level, ...clusterRatio(usable, r => r.defender_count === level, r => r.public_defend === 1) }));
  const contrasts = Object.fromEntries(Object.entries(CONTRASTS).map(([k, c]) => [k, visibilityContrast(usable, c, opts)]));
  let hidden = null;
  if (hasDec) {
    const sup = rows.filter(r => r.decision === 'private_support' || r.decision === 'public_defend');
    const per = f => clusterRatio(sup, f, r => r.decision === 'private_support');
    hidden = { overall: per(() => true), byCondition: LEVELS.map(level => ({ level, ...per(r => r.defender_count === level) })) };
  }
  const overall = clusterRatio(usable, () => true, r => r.public_defend === 1);
  return { available: true, overall, dose, contrasts, hidden };
}

// ——— 5) Davranış örüntüleri (toplulaştırılmış; katılımcı listesi/etiketi yoktur) ———
function patterns(rows) {
  const dec = rows.filter(r => DECISIONS.includes(r.decision));
  if (!dec.length) return { available: false };
  const pm = byParticipant(dec), parts = [...pm.keys()].sort(codeCmp);
  const dominant = Object.fromEntries([...DECISION_ORDER, 'mixed'].map(k => [k, 0])), ent = [];
  for (const code of parts) {
    const set = pm.get(code), c = Object.fromEntries(DECISION_ORDER.map(d => [d, 0])); for (const r of set) c[r.decision]++;
    const mx = Math.max(...Object.values(c)), tops = DECISION_ORDER.filter(d => c[d] === mx); dominant[tops.length === 1 ? tops[0] : 'mixed']++;
    ent.push(-DECISION_ORDER.reduce((s, d) => (c[d] ? s + (c[d] / set.length) * Math.log2(c[d] / set.length) : s), 0));
  }
  const maxH = Math.log2(DECISION_ORDER.length), eCounts = new Array(ENTROPY_BINS).fill(0);
  for (const e of ent) { let b = Math.floor((e / maxH) * ENTROPY_BINS + 1e-9); if (b >= ENTROPY_BINS) b = ENTROPY_BINS - 1; eCounts[b]++; }
  // Ardışık karar geçişleri (sunum sırasına göre; aynı sıra numaralı çiftler atlanır)
  let transitions = null;
  if (dec.some(r => Number.isFinite(r.order_no))) {
    const cnt = DECISION_ORDER.map(() => DECISION_ORDER.map(() => 0)); let N = 0;
    for (const code of parts) {
      const set = pm.get(code).filter(r => Number.isFinite(r.order_no)).sort((a, b) => a.order_no - b.order_no);
      for (let i = 1; i < set.length; i++) { if (set[i].order_no === set[i - 1].order_no) continue; cnt[DECISION_ORDER.indexOf(set[i - 1].decision)][DECISION_ORDER.indexOf(set[i].decision)]++; N++; }
    }
    if (N) {
      const rowSum = cnt.map(r => r.reduce((a, v) => a + v, 0)), colSum = DECISION_ORDER.map((_, j) => cnt.reduce((a, r) => a + r[j], 0));
      const repeat = cnt.reduce((a, r, i) => a + r[i], 0) / N, expected = DECISION_ORDER.reduce((a, _, i) => a + (rowSum[i] / N) * (colSum[i] / N), 0);
      transitions = { counts: cnt, rowSum, colSum, rows: cnt.map((r, i) => r.map(v => (rowSum[i] ? v / rowSum[i] : null))), N, repeat, expected };
    }
  }
  return { available: true, participants: parts.length, dominant, entropy: { ...quantSummary(ent), maxBits: maxH, hist: { counts: eCounts, edges: Array.from({ length: ENTROPY_BINS + 1 }, (_, i) => (maxH * i) / ENTROPY_BINS) } }, transitions };
}

// ——— Ana giriş ———
export function analyzeBehavior(rows, { B = 1000, seed = 12345 } = {}) {
  const hasDec = rows.some(r => DECISIONS.includes(r.decision));
  const cat = categories(rows), n = { decisions: rows.length, participants: byParticipant(rows).size, withDecision: cat.available ? cat.n : 0, withRt: rows.filter(validRt).length, withOrder: rows.filter(r => Number.isFinite(r.order_no)).length, withPublic: rows.filter(r => isBin(r.public_defend)).length };
  return {
    version: BEHAVIOR_VERSION, settings: { B, seed }, n,
    categories: cat, scenarios: scenarios(rows, hasDec), rt: decisionTimes(rows, hasDec), visibility: visibility(rows, hasDec, { B, seed }), patterns: patterns(rows),
  };
}

// ——— Dışa aktarma ———
const csvCell = v => { const s = v === null || v === undefined ? '' : String(v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export function scenarioCsv(sc) {
  if (!sc?.available) return '';
  const head = ['scenario_id', 'n_decisions', 'n_participants', 'p_public_defend', 'ci95_lo', 'ci95_hi', ...DECISION_ORDER.map(d => 'share_' + d), 'rt_median_ms'];
  return [head.join(','), ...sc.list.map(s => [s.id, s.n, s.participants, s.pd.p, s.pd.lo, s.pd.hi, ...DECISION_ORDER.map(d => s.shares?.[d] ?? ''), s.rtMedian].map(csvCell).join(','))].join('\n') + '\n';
}
export function buildBehaviorExport({ dataset, integrity, scoped, manifest, settings, filters, behavior, now = new Date() }) {
  if (!behavior) return null;
  const channel = integrity?.origin?.channel ?? dataset.channel ?? null;
  return {
    format: 'dkk-nexus-behavior/1', generated_at: now.toISOString(), analysis_version: ANALYSIS_VERSION, behavior_version: BEHAVIOR_VERSION, notice: 'Bu çıktı yalnızca yüklenen veri setinden hesaplanmıştır. Başka bir kaynaktan değer içermez.',
    dataset: { name: dataset.name, test_mode: !!dataset.testMode, channel, rows_analyzed: dataset.rows.length }, field_data_warning: channel === 'real_field' ? null : NO_FIELD_DATA_WARNING,
    settings: { bootstrap_replicates: settings?.B ?? null, seed: settings?.seed ?? null }, filters: filters ?? null, scope: scoped ? { decisions: scoped.decisions, participants: scoped.participants } : null,
    definitions: {
      proportion_ci: 'Katılımcı kümelerine göre sağlam (doğrusallaştırılmış oran tahmincisi); normal yaklaşımlı %95 aralık; [0,1]’e kırpılır.',
      visibility_gap: 'Yüksek görünürlük koşullarındaki kamusal savunma oranı − düşük görünürlük koşullarındaki oran. uç: 4 vs 0; bant: 3–4 vs 0–1. Orta koşul (2) farka girmez.',
      hidden_support_share: 'Destekleyici davranışlar (özel destek + kamusal savunma) içinde kamusal olmayanın payı.',
      scenario_heterogeneity: 'Kamusal savunma ~ senaryo kuklaları + doğrusal görünür savunucu sayısı; senaryo kuklaları için küme-sağlam (CR1) ortak Wald χ².',
      transitions: 'Katılımcı içinde sunum sırasına göre ardışık kararlar; aynı sıra numaralı çiftler atlanır. Beklenen tekrar = Σ_d (satır payı_d × sütun payı_d).',
    },
    behavior, manifest: manifest ?? null, hash_disclaimer: HASH_DISCLAIMER,
  };
}
