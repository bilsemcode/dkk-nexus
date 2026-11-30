// ReproLab — tekrarlanabilirlik kontrolleri ve tüm analizlerin düzenleyicisi (Worker'da çalışır; saf işlevler).
// Girdi yalnızca yüklenen satırlardır. Hiçbir ağ çağrısı yoktur; hiçbir kayıt silinmez.
import { runScoped } from '../io/pipeline.js';
import { applyFilters } from '../io/summary.js';
import { parseCsv } from '../io/tabular.js';
import { mulberry32 } from '../stats/linalg.js';
import { thresholdQuantities, bootstrapQuantities, compareQuantities } from './quantities.js';
import { crossCheck } from './crosscheck.js';
import { planScenarios, runScenarios, seedSensitivity, bGrid, jackknife, splitHalf } from './sensitivity.js';

export const STAGES = ['checks', 'crosscheck', 'seeds', 'bgrid', 'scenarios', 'jackknife', 'split'];
export const INPUT_COLUMNS = ['participant_code', 'defender_count', 'public_defend'];

const csvCell = v => { const s = String(v ?? ''); return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
// Doğrulama paketinin girdi dosyası: yalnızca analizde kullanılan üç sütun (kapsamdaki satırlar)
export const inputCsv = rows => INPUT_COLUMNS.join(',') + '\n' + rows.map(r => [r.participant_code, r.defender_count, r.public_defend].map(csvCell).join(',')).join('\n') + '\n';
export function parseInputCsv(text) {
  const t = parseCsv(text), head = t[0] || [], ix = INPUT_COLUMNS.map(c => head.indexOf(c));
  if (ix.some(i => i < 0)) throw new Error('missing_columns');
  return t.slice(1).filter(r => r.length >= 3).map(r => ({ participant_code: r[ix[0]], defender_count: Number(r[ix[1]]), public_defend: Number(r[ix[2]]) }));
}
export const allQuantities = th => ({ ...thresholdQuantities(th), ...bootstrapQuantities(th) });

// Tekrarlanabilirlik kontrolleri: her biri, temel sonuçla aynı nicelikleri karşılaştırır.
export function reproChecks(scopedRows, filters, settings, { stored = null, onProgress } = {}) {
  const run = rows => allQuantities(runScoped(rows, {}, { B: settings.B, seed: settings.seed }).threshold);
  const base = run(scopedRows), out = [];
  const add = (id, other, names = null, extra = {}) => { const c = compareQuantities(base, other, undefined, names); out.push({ id, ok: c.ok, compared: c.compared, maxAbs: c.maxAbs, maxRel: c.maxRel, worst: c.worst, ...extra }); };
  onProgress?.(0, 5);
  if (stored) { const c = compareQuantities(stored, base); out.push({ id: 'replay', ok: c.ok, compared: c.compared, maxAbs: c.maxAbs, maxRel: c.maxRel, worst: c.worst }); }
  else out.push({ id: 'replay', ok: null, compared: 0, maxAbs: 0, maxRel: 0, worst: null });
  onProgress?.(1, 5); add('rerun', run(scopedRows));
  onProgress?.(2, 5);
  const rand = mulberry32((settings.seed ^ 0x9e3779b9) >>> 0), sh = scopedRows.slice();
  for (let i = sh.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [sh[i], sh[j]] = [sh[j], sh[i]]; }
  add('order', run(sh));
  onProgress?.(3, 5); add('columns', run(scopedRows.map(r => ({ participant_code: r.participant_code, defender_count: r.defender_count, public_defend: r.public_defend }))));
  onProgress?.(4, 5); add('csv', run(parseInputCsv(inputCsv(scopedRows))));
  // Tohum yalnızca bootstrap'i etkiler: belirleyici nicelikler değişmemeli (bootstrap niceliklerinin değişmesi beklenir)
  const other = allQuantities(runScoped(scopedRows, {}, { B: settings.B, seed: settings.seed + 1 }).threshold), det = Object.keys(thresholdQuantities(runScoped(scopedRows, {}, { B: 0, seed: 1 }).threshold));
  const dc = compareQuantities(base, other, undefined, det), bn = Object.keys(bootstrapQuantities(runScoped(scopedRows, {}, { B: settings.B, seed: settings.seed }).threshold)).filter(n => n.startsWith('boot.cell.') || n.startsWith('boot.inc_'));
  const bc = compareQuantities(base, other, undefined, bn);
  out.push({ id: 'seed', ok: dc.ok, compared: dc.compared, maxAbs: dc.maxAbs, maxRel: dc.maxRel, worst: dc.worst, bootstrapChanged: !bc.ok });
  onProgress?.(5, 5);
  return { checks: out, baseQuantities: base };
}

// Tüm ReproLab analizlerini sırayla çalıştırır. onStage(ad, i, n): aşama ilerlemesi.
// Temel analiz için yeterli veri yoksa yalnızca kontroller ve çapraz doğrulama çalışır; duyarlılık analizleri anlamsız olacağından atlanır (null).
// Bir aşama hata verirse diğerleri sürer; hata out.errors[aşama] altında açıkça bildirilir.
export function runRepro({ rows, filters = {}, settings, participantFlags = {}, stored = null }, { onStage } = {}) {
  const t0 = Date.now(), timings = {}, errors = {}, scoped = applyFilters(rows, filters);
  const step = (name, f) => { onStage?.(name, 0, 1); const t = Date.now(); let r = null; try { r = f(); } catch (e) { errors[name] = String(e && e.message || e); } timings[name] = Date.now() - t; return r; };
  const { B, seed } = settings, base = runScoped(scoped, {}, { B, seed }), th = base.threshold, insufficient = th.kind === 'insufficient_data';
  const out = { scope: { decisions: scoped.length, participants: new Set(scoped.map(r => r.participant_code)).size }, settings: { B, seed }, insufficient,
    degenerate: !!th.models && Object.values(th.models).some(m => m.separation || !m.converged) };
  const ck = step('checks', () => reproChecks(scoped, filters, settings, { stored, onProgress: (i, n) => onStage?.('checks', i, n) }));
  out.checks = ck ? ck.checks : []; out.baseQuantities = ck ? ck.baseQuantities : {};
  out.crosscheck = step('crosscheck', () => crossCheck(scoped, th)) || { applicable: false, reason: 'error' };
  const heavy = (name, f) => (insufficient ? (timings[name] = 0, null) : step(name, f));
  out.seeds = heavy('seeds', () => seedSensitivity(scoped, { B, seed, K: 20 }, { onProgress: (i, n) => onStage?.('seeds', i, n) }));
  out.bgrid = heavy('bgrid', () => bGrid(scoped, { seed }, { onProgress: (i, n) => onStage?.('bgrid', i, n) }));
  out.scenarios = heavy('scenarios', () => runScenarios(planScenarios(scoped, { participantFlags }), { B, seed }, { onProgress: (i, n) => onStage?.('scenarios', i, n) }));
  out.jackknife = heavy('jackknife', () => jackknife(scoped, {}, { onProgress: (i, n) => onStage?.('jackknife', i, n) }));
  out.split = heavy('split', () => splitHalf(scoped, { M: 100, seed }, { onProgress: (i, n) => onStage?.('split', i, n) }));
  out.errors = errors; out.timings = timings; out.totalMs = Date.now() - t0; out.finishedAt = new Date().toISOString();
  return out;
}
