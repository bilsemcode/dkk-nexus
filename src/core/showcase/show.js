// NEXUS Vitrin (Showcase) çekirdeği: 90 saniyelik jüri gösteriminin saf mantığı (arayüzden bağımsız, test edilir).
// Hiçbir şey araştırma verisinden gelmez: örnek veriler bu dosyadaki açık parametrelerle, sabit tohumla ÜRETİLİR ve her yerde
// "örnek analiz / kurgusal" diye etiketlenir. Bu dosya ağ isteği yapmaz; hiçbir veri yüklemez ya da göndermez.
import { mulberry32, normalSampler } from '../stats/linalg.js';
import { runOnce, runMonteCarlo } from '../dynamics/model.js';
import { parameterSource } from '../dynamics/calibration.js';
import { analyzeThreshold, compareModels, verdictKind } from '../threshold/analyze.js';
import { canonicalize, sha256Hex } from '../integrity/manifest.js';

export const SHOW_VERSION = 'nexus-showcase/1';

// ——— Zaman çizelgesi: toplam tam 90 sn ———
export const SCENES = [
  { id: 'ask', ms: 12000 }, { id: 'model', ms: 18000 }, { id: 'sample', ms: 24000 },
  { id: 'trust', ms: 16000 }, { id: 'school', ms: 10000 }, { id: 'yours', ms: 10000 },
];
export const TOTAL_MS = SCENES.reduce((a, s) => a + s.ms, 0);
export const MAX_TICK_MS = 250; // sekme arka planda kalıp geri gelince zaman sıçramasın
export const sceneStart = i => SCENES.slice(0, Math.max(0, Math.min(SCENES.length, i))).reduce((a, s) => a + s.ms, 0);
export function sceneIndexAt(ms) {
  const m = Math.max(0, Math.min(TOTAL_MS, ms)); let acc = 0;
  for (let i = 0; i < SCENES.length; i++) { acc += SCENES[i].ms; if (m < acc) return i; }
  return SCENES.length - 1; // tam 90 sn = son sahne (bitti)
}
export const clampMs = ms => Math.max(0, Math.min(TOTAL_MS, ms));
// Saat ilerletme: yalnızca "oynatılıyor" ise ilerler; dt üst sınırlıdır; 90 sn'de durur ve biter.
export function advanceClock(state, dtMs) {
  if (!state.playing || state.finished) return { ...state };
  const dt = Math.max(0, Math.min(MAX_TICK_MS, dtMs)), ms = Math.min(TOTAL_MS, state.ms + dt), finished = ms >= TOTAL_MS;
  return { ms, playing: finished ? false : state.playing, finished };
}
export function fmtClock(ms) { const s = Math.floor(clampMs(ms) / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

// ——— Sahne 2: eşik modeli (Dynamics çekirdeği; tüm ayarlar VARSAYIMDIR) ———
export const MODEL = { n: 60, steps: 24, target: 0.5, seed: 11, maxSeeds: 10, defaultSeeds: 3, reps: 100, thresholdMean: 0.3, sd: 0.05, meanDegree: 8 };
// Eşiklerin pratikte 0'a düşmemesi için (ort − 3,5·sd > 0): 0 destekçide kendiliğinden yayılma yapaylığı oluşmaz.
// strategy: başlangıç destekçilerinin ağdaki yerleşimi (dynamics çekirdeğinin stratejileri); varsayılan 'random' (önceki davranış).
export const PLACEMENTS = ['random', 'central', 'peripheral', 'spread'];
export function modelConfig(seeds, { seed = MODEL.seed, strategy = 'random' } = {}) {
  const k = Math.max(0, Math.min(MODEL.maxSeeds, Math.round(Number.isFinite(seeds) ? seeds : MODEL.defaultSeeds)));
  return {
    n: MODEL.n, steps: MODEL.steps, target: MODEL.target, update: 'sync', seed,
    network: { type: 'random', meanDegree: MODEL.meanDegree }, seeds: { count: k, strategy: PLACEMENTS.includes(strategy) ? strategy : 'random' },
    agents: { thresholdMean: MODEL.thresholdMean, heterogeneity: MODEL.sd, exposure: 'fraction', rule: 'threshold', seedsCommitted: true, reversion: 0, spontaneous: 0, calibration: null },
    mc: { resampleNetwork: true }, parameterSource: parameterSource('assumed'),
  };
}
// Tek kayıtlı koşu: aynı tohum ⇒ aynı kişiler ve aynı ağ; yalnızca başlangıç destekçi sayısı değişir (iç içe tohumlar).
export function runModel(seeds, strategy = 'random') { const cfg = modelConfig(seeds, { strategy }), { sim, summary } = runOnce(cfg, cfg.seed, { record: true }); return { cfg, sim, summary, counts: sim.frac.map(f => Math.round(f * cfg.n)) }; }
// 0..maxSeeds için "yarıya ulaşan rastgele düzen yüzdesi" (aynı ayarlar, her düzende yeni ağ ve eşikler).
export function sweepModel({ reps = MODEL.reps, strategy = 'random' } = {}) {
  const out = [];
  for (let k = 0; k <= MODEL.maxSeeds; k++) { const mc = runMonteCarlo(modelConfig(k, { strategy }), { reps, baseSeed: MODEL.seed }); out.push({ seeds: k, reps: mc.reps, reached: mc.outcomes.spread, rate: mc.reps ? mc.outcomes.spread / mc.reps : null }); }
  return out;
}

// ——— Sahne 3: KURGUSAL örnek veriler ———
export const SAMPLE = { participants: 60, repeats: 2, personSd: 0.8, boot: 400, bootSeed: 20260, columns: ['participant_code', 'defender_count', 'public_defend'] };
const logit = p => Math.log(p / (1 - p));
// Kondisyon başına (0/4…4/4) kurgusal "kamusal savunma" olasılığı (logit ölçeğinde). Bunlar VARSAYIMLARDIR; hiçbir saha verisinden gelmez.
// Gösterilen örnek, desenin TİPİK okunuşunu göstersin diye sabit tohumla seçilir (her desen için 1'den başlayarak beklenen kararı veren ilk tohum;
// "etki yok" için 1. tohum şans eseri sapma gösterdiğinden 2). Bu seçim arayüzde açıkça söylenir ve verdictDistribution ile 100 farklı üretimin dağılımı gösterilir.
export const EXAMPLES = [
  { id: 'linear', seed: 1, expect: 'monotone_logit_linear', logits: [0, 1, 2, 3, 4].map(k => -1.4 + 0.6 * k) },
  { id: 'jump', seed: 1, expect: 'nonlinear_supported', logits: [0.12, 0.15, 0.20, 0.60, 0.68].map(logit) },
  { id: 'none', seed: 2, expect: 'no_effect', logits: [0, 1, 2, 3, 4].map(() => -0.8) },
];
export const exampleById = id => EXAMPLES.find(e => e.id === id) ?? EXAMPLES[0];
// Her sanal katılımcıya bir "yatkınlık" (normal rastgele kesişim) eklenir: tekrarlı ölçümler bağımsız olmadığından küme-sağlam çıkarım gerekir.
export function exampleRows(id, seed = exampleById(id).seed) {
  const ex = exampleById(id), rnd = mulberry32(seed), norm = normalSampler(rnd), rows = [];
  for (let i = 0; i < SAMPLE.participants; i++) {
    const u = SAMPLE.personSd * norm(), code = 'V' + String(i + 1).padStart(3, '0');
    for (let r = 0; r < SAMPLE.repeats; r++) for (let k = 0; k <= 4; k++) {
      const p = 1 / (1 + Math.exp(-(ex.logits[k] + u)));
      rows.push({ participant_code: code, defender_count: k, public_defend: rnd() < p ? 1 : 0 });
    }
  }
  return rows;
}
export function analyzeExample(id, { B = SAMPLE.boot } = {}) { const rows = exampleRows(id); return { rows, result: analyzeThreshold(rows, { B, seed: SAMPLE.bootSeed }) }; }
// Aynı desenle N farklı veri üretilir; karar dağılımı gösterilir. Böylece tek bir "güzel" örnek seçmenin yanıltıcılığı görünür kalır.
export function verdictDistribution(id, { n = 100, baseSeed = 1000 } = {}) {
  const counts = {};
  for (let i = 0; i < n; i++) {
    const c = compareModels(exampleRows(id, baseSeed + i), { only: ['linear', 'categorical'] }), kind = verdictKind(c.slope, c.nonlinearity);
    counts[kind] = (counts[kind] || 0) + 1;
  }
  return { id, n, counts, expect: exampleById(id).expect, matches: counts[exampleById(id).expect] || 0 };
}

// ——— Sahne 4: bütünlük özeti ———
export async function rowsHash(rows) { return sha256Hex(canonicalize(rows, SAMPLE.columns)); }
export const hashAvailable = () => !!globalThis.crypto?.subtle;
// Belirli bir satırın public_defend değerini 0↔1 çevirir (özgün diziye dokunmaz). KAYIT SİLİNMEZ.
export function tamperRow(rows, index) {
  const i = Math.max(0, Math.min(rows.length - 1, index)), out = rows.map(r => ({ ...r }));
  out[i].public_defend = out[i].public_defend ? 0 : 1; return { rows: out, index: i, was: rows[i].public_defend, now: out[i].public_defend, participant: rows[i].participant_code, level: rows[i].defender_count };
}
export const TAMPER_INDEX = 137;
// İki onaltılık özet arasındaki farklı karakter konumları
export function hashDiff(a, b) { return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => a[i] !== b[i]); }
// "Aynı veri + aynı tohum ⇒ aynı sonuç": iki bağımsız koşunun sayısal imzası
export function resultSignature(r) { return JSON.stringify([r.kind, r.slope.est, r.slope.p, r.nonlinearity.chi2, r.nonlinearity.p, r.bootstrap?.seed, r.bootstrap?.cellProbability.map(c => c.ci95), r.cells.map(c => c.k)]); }

// ——— Sahne 6: tarayıcının kaydettiği, başka bir alan adından yüklenen kaynak sayısı ———
export function externalResourceCount(entries, origin) {
  let n = 0;
  for (const e of entries || []) { try { if (new URL(e.name, origin).origin !== origin) n++; } catch { n++; } }
  return n;
}
