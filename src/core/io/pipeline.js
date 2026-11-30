// Yüklenen veri üzerindeki otomatik analiz hattı (saf işlevler; Worker'da ve testlerde aynen çalışır).
// Her çıktı YALNIZCA verilen satırlardan hesaplanır; sabit/örnek sonuç yoktur.
import { fittedCurve, slopeOddsRatio, MODEL_ORDER } from '../threshold/present.js';
import { classifyDataset, NO_FIELD_DATA_WARNING } from '../integrity/origin.js';
import { runQualityChecks } from '../integrity/quality.js';
import { analyzeThreshold } from '../threshold/analyze.js';
import { HASH_DISCLAIMER } from '../integrity/manifest.js';
import { applyFilters, conditionTable, completedParticipants, datasetSummary, activeFilterCount } from './summary.js';

export const ANALYSIS_VERSION = 'nexus-analysis/1.0';
export const DEFAULT_SETTINGS = { B: 1000, seed: 12345, permitSiteCodes: [] };

// Bütünlük: tüm veri üzerinde (filtreden bağımsız). Kayıt silinmez.
export function runIntegrity(rows, { provenance = {}, permitSiteCodes = [] } = {}) {
  const origin = classifyDataset(rows, provenance);
  const quality = runQualityChecks(rows, { permitSiteCodes });
  return { origin, quality, completed: [...completedParticipants(rows)], summary: datasetSummary(rows, completedParticipants(rows)) };
}
// Kapsamlı (filtreli) analiz: koşul tablosu + kritik geçiş analizi.
export function runScoped(rows, filters = {}, { B = DEFAULT_SETTINGS.B, seed = DEFAULT_SETTINGS.seed } = {}) {
  const scoped = applyFilters(rows, filters);
  return {
    filters, activeFilters: activeFilterCount(filters), decisions: scoped.length, participants: new Set(scoped.map(r => r.participant_code)).size,
    table: conditionTable(scoped), threshold: analyzeThreshold(scoped, { B, seed }), summary: datasetSummary(scoped),
  };
}
export function runAll(rows, filters, settings = {}, provenance = {}) {
  const s = { ...DEFAULT_SETTINGS, ...settings };
  return { integrity: runIntegrity(rows, { provenance, permitSiteCodes: s.permitSiteCodes }), scoped: runScoped(rows, filters, s) };
}

// Sonuç dışa aktarımı: yalnızca yüklenen veriden hesaplanan değerler + yöntem/kaynak bilgisi.
export function buildResultsExport({ dataset, integrity, scoped, manifest, settings, filters, now = new Date() }) {
  const q = integrity?.quality, th = scoped?.threshold;
  return {
    format: 'dkk-nexus-results/1', generated_at: now.toISOString(), analysis_version: ANALYSIS_VERSION,
    notice: 'Bu çıktı yalnızca yüklenen veri setinden hesaplanmıştır. Başka bir kaynaktan değer içermez.',
    dataset: { name: dataset.name, test_mode: !!dataset.testMode, channel: integrity?.origin?.channel ?? null, channel_counts: integrity?.origin?.counts ?? null, rows_analyzed: dataset.rows.length, rows_set_aside: dataset.stats?.invalid ?? 0, participants: integrity?.summary?.participants ?? null, completed_sessions: integrity?.summary?.completedSessions ?? null },
    field_data_warning: integrity?.origin?.channel === 'real_field' ? null : NO_FIELD_DATA_WARNING,
    settings: { bootstrap_replicates: settings.B, seed: settings.seed, permit_site_codes: settings.permitSiteCodes }, filters,
    scope: scoped ? { decisions: scoped.decisions, participants: scoped.participants } : null,
    condition_table: scoped?.table ?? null,
    threshold: th ? { kind: th.kind, verdict: th.verdict, cells: th.cells, observed_increments: th.observedIncrements, slope: th.slope, nonlinearity: th.nonlinearity, transitions: th.transitions, models: th.models, bootstrap: th.bootstrap, limitations: th.limitations, alpha: th.alpha } : null,
    integrity: q ? { flags: q.flags, flagged_participants: Object.keys(q.participantFlags).length, info: q.info, records_deleted: q.deleted } : null,
    manifest: manifest ?? null, hash_disclaimer: HASH_DISCLAIMER,
  };
}
const csvCell = v => { const s = v === null || v === undefined ? '' : String(v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export function conditionTableCsv(table) {
  const head = ['visible_defenders', 'n_decisions', 'n_public_defend', 'p_public_defend', 'decisions_with_code', 'share_support_aggressor', 'share_silent', 'share_private_support', 'share_report', 'share_public_defend', 'rt_n', 'rt_q1_ms', 'rt_median_ms', 'rt_q3_ms'];
  const lines = table.map(c => [c.level, c.n, c.k, c.p, c.decisionN, c.shares.support_aggressor, c.shares.silent, c.shares.private_support, c.shares.report, c.shares.public_defend, c.rt.n, c.rt.q1, c.rt.median, c.rt.q3].map(csvCell).join(','));
  return [head.join(','), ...lines].join('\n') + '\n';
}

// Eşik analizi dışa aktarımı: yalnızca yüklenen veriden hesaplanan değerler; model uyum olasılıkları katsayılardan türetilir.
export function buildThresholdExport({ dataset, integrity, scoped, manifest, settings, filters, now = new Date() }) {
  const th = scoped?.threshold; if (!th) return null;
  const fitted = th.models ? Object.fromEntries(MODEL_ORDER.filter(n => th.models[n]).map(n => [n, fittedCurve(th.models[n], n)])) : null;
  return {
    format: 'dkk-nexus-threshold/1', generated_at: now.toISOString(), analysis_version: ANALYSIS_VERSION,
    notice: 'Bu çıktı yalnızca yüklenen veri setinden hesaplanmıştır. Başka bir kaynaktan değer içermez.',
    dataset: { name: dataset.name, test_mode: !!dataset.testMode, channel: integrity?.origin?.channel ?? dataset.channel ?? null, rows_analyzed: dataset.rows.length },
    field_data_warning: (integrity?.origin?.channel ?? dataset.channel) === 'real_field' ? null : NO_FIELD_DATA_WARNING,
    settings: { bootstrap_replicates: settings?.B ?? null, seed: settings?.seed ?? null }, filters: filters ?? null,
    scope: { decisions: scoped.decisions, participants: scoped.participants },
    decision_rule: 'Logit ölçeğinde doğrusallıktan sapma (küme-sağlam Wald, alpha=0,05) desteklenmedikçe kritik geçiş raporlanmaz.',
    threshold: { kind: th.kind, verdict: th.verdict, alpha: th.alpha, cells: th.cells, observed_increments: th.observedIncrements, slope: th.slope, slope_odds_ratio: slopeOddsRatio(th.slope), nonlinearity: th.nonlinearity, transitions: th.transitions, models: th.models, fitted_probabilities: fitted, bootstrap: th.bootstrap, limitations: th.limitations },
    manifest: manifest ?? null, hash_disclaimer: HASH_DISCLAIMER,
  };
}
