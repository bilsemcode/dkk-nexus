// ReproLab — analiz tarifi, doğrulama paketi (zip) ve dış doğrulama raporu işlemleri.
// Yalnızca yüklenen veriden hesaplanan değerler içerir. Hiçbir ağ çağrısı yoktur; paket tarayıcıda yerel olarak oluşturulur ve indirilir.
import { sha256Hex, HASH_DISCLAIMER } from '../integrity/manifest.js';
import { ANALYSIS_VERSION, runScoped } from '../io/pipeline.js';
import { filterList } from '../io/summary.js';
import { zipStore } from '../io/zip.js';
import { thresholdQuantities, bootstrapQuantities, resultsDigest, compareQuantities, TOLERANCE } from './quantities.js';
import { inputCsv, allQuantities } from './run.js';
import { PY_SCRIPT, R_SCRIPT, GLMM_R_SCRIPT, readme } from './scripts.js';
import { analyzeGlmm, GLMM_NQ } from '../threshold/glmm.js';

export const RECIPE_FORMAT = 'dkk-nexus-recipe/1', EXPECTED_FORMAT = 'dkk-nexus-expected/1', REPORT_FORMAT = 'dkk-nexus-verification/1';
export const INPUT_FILE = 'analysis_input.csv';
const STEPS = ['Kapsam filtreleri uygulanır (satır silinmez; kopya alt küme)', 'Lojistik regresyon: IRLS/Newton, 6 tasarım (doğrusal, ikinci derece, 3 eşik-kırılma, kategorik)',
  'Küme-sağlam kovaryans: CR1 (katılımcı kümeleri)', 'Wald sınamaları: eğim ve doğrusallıktan sapma; geçişler için Holm düzeltmesi', 'Küme-bootstrap (katılımcılar yerine konularak), yüzdelik %95 aralık, mulberry32 tohumu'];

export async function buildRecipe({ dataset, manifest, integrity, scoped, settings, filters, now = new Date() }) {
  const th = scoped.threshold, det = thresholdQuantities(th), boot = bootstrapQuantities(th), all = { ...det, ...boot };
  return {
    format: RECIPE_FORMAT, generated_at: now.toISOString(), analysis_version: ANALYSIS_VERSION,
    notice: 'Bu tarif yalnızca yüklenen veri setinden hesaplanan değerleri içerir. Başka bir kaynaktan değer içermez.',
    dataset: { name: dataset.name, test_mode: !!dataset.testMode, channel: integrity?.origin?.channel ?? dataset.channel ?? null, observations: dataset.rows.length,
      participants: new Set(dataset.rows.map(r => r.participant_code)).size, sha256: manifest?.sha256 ?? null, hash_columns: manifest?.columns ?? null, hash_disclaimer: HASH_DISCLAIMER },
    scope: { filters: filterList(filters || {}), filter_object: filters ?? {}, decisions: scoped.decisions, participants: scoped.participants },
    settings: { bootstrap_replicates: settings.B, seed: settings.seed },
    algorithm: { steps: STEPS },
    results: { digest: await resultsDigest(all), deterministic_digest: await resultsDigest(det), quantities: det, bootstrap_quantities: boot, verdict_kind: th.kind },
  };
}
// Tarif karşılaştırma: içe aktarılan tarif ↔ şu anki sonuç
export function compareRecipe(imported, current) {
  const sameData = !!imported?.dataset?.sha256 && imported.dataset.sha256 === current.dataset.sha256;
  const sameSettings = imported?.settings?.bootstrap_replicates === current.settings.bootstrap_replicates && imported?.settings?.seed === current.settings.seed;
  const sameFilters = JSON.stringify(imported?.scope?.filters ?? []) === JSON.stringify(current.scope.filters);
  const sameCode = imported?.analysis_version === current.analysis_version;
  const q = compareQuantities({ ...(imported?.results?.quantities || {}), ...(imported?.results?.bootstrap_quantities || {}) }, { ...current.results.quantities, ...current.results.bootstrap_quantities });
  return { sameData, sameSettings, sameFilters, sameCode, sameDigest: imported?.results?.digest === current.results.digest, quantities: q };
}
export function parseRecipe(text) {
  let o; try { o = JSON.parse(text); } catch { throw new Error('parse'); }
  // sonuç dosyası / eşik dışa aktarımı değil, tarif beklenir
  if (!o || typeof o !== 'object') throw new Error('parse');
  if (o.format !== RECIPE_FORMAT) throw new Error('format');
  if (!o.results?.quantities) throw new Error('no_results');
  return o;
}

// Beklenen sonuçlar (Python/R betikleri bunlarla karşılaştırır). Bootstrap yalnızca bilgi amaçlıdır.
export async function buildExpected({ scoped, settings, csvText, datasetSha, now = new Date() }) {
  const th = scoped.threshold, q = thresholdQuantities(th), b = th.bootstrap;
  return {
    format: EXPECTED_FORMAT, generated_at: now.toISOString(), analysis_version: ANALYSIS_VERSION, input_file: INPUT_FILE,
    input_csv_sha256: await sha256Hex(csvText), dataset_sha256: datasetSha ?? null, results_digest: await resultsDigest(q), tolerance: TOLERANCE, quantities: q,
    bootstrap: b ? { B: settings.B, seed: settings.seed, clusters: b.clusters, note: 'Bilgi amaçlıdır; farklı rastgele sayı üreteci nedeniyle birebir karşılaştırılmaz.', increments: b.consecutive.map(c => ({ from: c.from, to: c.to, lo: c.ci95Diff[0], hi: c.ci95Diff[1] })) } : null,
  };
}
const csvLine = a => a.map(v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
export const expectedQuantitiesCsv = exp => 'name,value\n' + Object.entries(exp.quantities).map(([k, v]) => csvLine([k, v === null ? '' : v])).join('\n') + '\n';
export const expectedMetaCsv = exp => 'key,value\n' + [['input_file', exp.input_file], ['input_csv_sha256', exp.input_csv_sha256], ['results_digest', exp.results_digest], ['tol_rel', exp.tolerance.rel], ['tol_abs', exp.tolerance.abs], ['tol_p_rel', exp.tolerance.p_rel], ['tol_p_abs', exp.tolerance.p_abs]].map(csvLine).join('\n') + '\n';

// Paket: { files: [{name,text}], zip: Uint8Array, expected, recipe, csvText }
export async function buildPackage({ dataset, manifest, integrity, scoped, settings, filters, scopedRows, now = new Date() }) {
  const csvText = inputCsv(scopedRows), recipe = await buildRecipe({ dataset, manifest, integrity, scoped, settings, filters, now });
  const expected = await buildExpected({ scoped, settings, csvText, datasetSha: manifest?.sha256 ?? null, now });
  recipe.verification = { input_file: INPUT_FILE, input_csv_sha256: expected.input_csv_sha256, expected_results_digest: expected.results_digest };
  const files = [
    { name: 'README.md', text: readme({ generated_at: now.toISOString(), analysis_version: ANALYSIS_VERSION, dataset_name: dataset.name, dataset_sha256: manifest?.sha256 ?? null, decisions: scoped.decisions, participants: scoped.participants, filters: filterList(filters || {}).join('; ') || '—', B: settings.B, seed: settings.seed }) },
    { name: INPUT_FILE, text: csvText }, { name: 'expected_results.json', text: JSON.stringify(expected, null, 1) + '\n' }, { name: 'expected_quantities.csv', text: expectedQuantitiesCsv(expected) }, { name: 'expected_meta.csv', text: expectedMetaCsv(expected) },
    { name: 'recipe.json', text: JSON.stringify(recipe, null, 1) + '\n' }, { name: 'verify_threshold.py', text: PY_SCRIPT }, { name: 'verify_threshold.R', text: R_SCRIPT },
  ];
  const glmm = glmmExpected(scopedRows, dataset);
  if (glmm) files.push({ name: 'expected_glmm.json', text: JSON.stringify(glmm, null, 1) + '\n' }, { name: 'glmm_lme4.R', text: GLMM_R_SCRIPT });
  return { files, zip: zipStore(files.map(f => ({ name: f.name, data: f.text })), now), expected, recipe, csvText };
}

// GLMM beklenen değerleri (R/lme4 karşılaştırması için). Model kurulamazsa (eksik koşul, az küme) dosya eklenmez.
export function glmmExpected(rows, dataset = {}) {
  const g = analyzeGlmm(rows, { nq: GLMM_NQ });
  if (!g.ok) return null;
  return { format: 'dkk-nexus-glmm-expected/1', source: dataset.testMode ? 'test_fixture (sentetik)' : (dataset.channel || 'unverified'), nAGQ: GLMM_NQ, n: g.nobs, clusters: g.clusters,
    linear: { beta0: g.intercept.est, beta1: g.slope.est, se0: g.intercept.se, se1: g.slope.se, sigma: g.sigma, loglik: g.loglik.linear },
    categorical: { loglik: g.loglik.categorical, sigma: g.sigmaCategorical, cellLogit: g.cellLogit }, lrt: g.nonlinLRT };
}

// ——— Dış doğrulama raporu (kullanıcı betiği kendi ortamında çalıştırıp raporu yükler) ———
// Uygulama, raporun "geçti" beyanına GÜVENMEZ: bildirilen gerçek değerleri kendi beklenen değerleriyle yeniden karşılaştırır.
export function parseReport(text) {
  let o; try { o = JSON.parse(text); } catch { throw new Error('parse'); }
  if (!o || o.format !== REPORT_FORMAT) throw new Error('format');
  if (!Array.isArray(o.results) || !o.results.length) throw new Error('no_results');
  return o;
}
export function evaluateReport(report, expected) {
  const bound = report.results_digest === expected.results_digest;                       // rapor bu analize ait mi
  const inputBound = report.input_csv_sha256 === expected.input_csv_sha256;              // betik aynı girdi dosyasını okudu mu
  const exp = expected.quantities, act = {}; for (const r of report.results) if (r.name in exp) act[r.name] = r.actual ?? null;
  const missing = Object.keys(exp).filter(n => !(n in act));
  const cmp = compareQuantities(exp, act, expected.tolerance || TOLERANCE, Object.keys(exp).filter(n => n in act));
  const claimedPass = report.overall === 'pass', recomputedPass = cmp.ok && !missing.length && bound && inputBound;
  return { tool: report.tool, toolVersion: report.tool_version, packages: report.packages || {}, platform: report.platform || '', finishedAt: report.finished_at || null,
    bound, inputBound, compared: cmp.compared, missing, mismatches: cmp.mismatches.map(m => m.name), maxRel: cmp.maxRel, claimedPass, recomputedPass, consistent: claimedPass === recomputedPass,
    status: recomputedPass ? 'pass' : (bound && inputBound ? 'fail' : 'unbound'), informational: report.informational || [] };
}

// ReproLab sonuç dışa aktarımı (yalnızca yüklenen veriden hesaplanan değerler + yöntem/durum bilgisi)
export function buildReproExport({ dataset, manifest, integrity, scoped, settings, filters, repro, reports = [], now = new Date() }) {
  const cc = repro.crosscheck;
  return {
    format: 'dkk-nexus-repro/1', generated_at: now.toISOString(), analysis_version: ANALYSIS_VERSION,
    notice: 'Bu çıktı yalnızca yüklenen veri setinden hesaplanmıştır. Kararlılık ve yeniden üretilebilirlik, sonucun doğru olduğunu kanıtlamaz.',
    dataset: { name: dataset.name, test_mode: !!dataset.testMode, channel: integrity?.origin?.channel ?? dataset.channel ?? null, rows_analyzed: dataset.rows.length, sha256: manifest?.sha256 ?? null, hash_disclaimer: HASH_DISCLAIMER },
    scope: { filters: filterList(filters || {}), decisions: repro.scope.decisions, participants: repro.scope.participants }, settings: { bootstrap_replicates: settings.B, seed: settings.seed },
    reproduction_checks: repro.checks,
    cross_check: cc.applicable ? { applicable: true, compared: cc.compared, all_match: cc.ok, max_relative_difference: cc.maxRel, mismatches: cc.mismatches.map(m => m.name), note: 'Uygulama içi ikinci hesaplama; R/Python doğrulaması değildir.' } : { applicable: false, reason: cc.reason },
    seed_sensitivity: repro.seeds, bootstrap_count_sensitivity: repro.bgrid, scenarios: repro.scenarios, single_participant_influence: repro.jackknife, split_half: repro.split,
    external_verification: { python: reports.find(r => r.tool === 'python')?.status ?? 'no_report', r: reports.find(r => r.tool === 'R')?.status ?? 'not_verified', reports: reports.map(r => ({ tool: r.tool, status: r.status, compared: r.compared, mismatches: r.mismatches, bound: r.bound, input_bound: r.inputBound, tool_version: r.toolVersion, packages: r.packages, finished_at: r.finishedAt })) },
    glmm: { implemented: true, role: 'sensitivity', note: 'Karma etkili model (GLMM, rastgele kesişim) duyarlılık analizidir; karar kuralı ona dayanmaz. Sentetik test verisinde bağımsız Python uygulaması ve R/lme4 (glmer, nAGQ=11) ile eşleşir.' },
    timings_ms: repro.timings,
  };
}
