// Araştırma Merkezi denetleyicisi: dosya → sayfa seçimi → eşleme → doğrulama → store → otomatik analiz (Worker).
import { createBackup } from './backup.js';
import { readTabularFile } from '../../core/io/tabular.js';
import { autoMap, applyMapping, FIELDS } from '../../core/io/schema.js';
import { classifyDataset } from '../../core/integrity/origin.js';
import { datasetSummary, completedParticipants, activeFilterCount, filterList } from '../../core/io/summary.js';
import { buildManifest } from '../../core/integrity/manifest.js';
import { ANALYSIS_VERSION } from '../../core/io/pipeline.js';
import { createAnalysisClient } from './analysis-client.js';
import { S, fileState, emptyFilters, DEFAULT_SETTINGS, provenanceOf, permitCodes } from './state.js';
import { t } from '../../app/i18n.js';

const TEST_URL = new URL('../../../test-data/DKK_NEXUS_Panel_Test_Verisi.xlsx', import.meta.url);
export const TEST_FILE_NAME = 'DKK_NEXUS_Panel_Test_Verisi.xlsx';

// En uygun sayfa: önce zorunlu sütunları eşlenebilen, sonra en çok eşlenen alan, sonra en çok satır
export function bestSheet(sheets) {
  let best = 0, top = -1;
  sheets.forEach((sh, i) => { const m = autoMap(sh.headers), sc = (m.missingRequired.length === 0 ? 1e7 : 0) + Object.keys(m.mapping).length * 1e4 + Math.min(sh.rows.length, 9999); if (sc > top) { top = sc; best = i; } });
  return best;
}
export { filterList };

// Tekil denetleyici: analiz, kullanıcı başka modüle geçse de sürer; görünüm yalnızca dinleyici olarak bağlanır.
let singleton = null;
export function getController(store) { return singleton || (singleton = createController(store)); }
function createController(store) {
  const client = createAnalysisClient(); let runSeq = 0, filterTimer = null, listener = null;
  const settingsObj = () => ({ B: S.settings.B, seed: S.settings.seed, permitSiteCodes: permitCodes() });
  const emit = () => listener?.();

  let restoring = false;
  const backup = createBackup(snapshot => {
    if (!snapshot.file?.sheets?.[snapshot.sheet]?.rows?.length) throw Error('remote');
    reset(true);
    Object.assign(S, snapshot);
    restoring = true;
    try { applyAll(); } finally { restoring = false; }
  }, emit);
  const ready = backup.init();

  async function ingestFile(file, { test = false } = {}) {
    await ready;
    if (backup.state.busy) return;
    S.err = ''; S.status = 'reading'; emit();
    try {
      const tab = await readTabularFile(file);
      const sheets = tab.sheets.filter(s => s.headers.length && s.rows.length);
      if (!sheets.length) throw new Error(t('res.up.empty'));
      client.cancel(); clearTimeout(filterTimer); runSeq++; store.clear();
      Object.assign(S, fileState(), { file: { fileName: tab.fileName || file.name, kind: tab.kind, sheets }, testMode: test, filters: emptyFilters(), step: '' });
      S.sheet = bestSheet(sheets); useSheet();
    } catch (e) { S.err = t('res.up.readFail', { msg: e.message || e }); S.status = store.get().dataset ? 'done' : 'waiting'; emit(); }
  }
  async function loadTest() {
    await ready;
    if (backup.state.busy) return;
    S.err = ''; S.status = 'reading'; emit();
    try {
      const r = await fetch(TEST_URL); if (!r.ok) throw new Error('HTTP ' + r.status);
      await ingestFile(new File([await r.blob()], TEST_FILE_NAME), { test: true });
    } catch (e) { S.err = t('res.up.testFail', { msg: e.message || e }); S.status = store.get().dataset ? 'done' : 'waiting'; emit(); }
  }
  function useSheet() { const sh = S.file.sheets[S.sheet], am = autoMap(sh.headers); S.mapping = { ...am.mapping }; S.conf = { ...am.confidence }; S.decisionMap = {}; applyAll(); }
  function applyAll() {
    const sh = S.file.sheets[S.sheet]; S.res = applyMapping(sh, S.mapping, { decisionMap: S.decisionMap });
    if (S.res.missingColumns.length || !S.res.valid.length) { client.cancel(); runSeq++; if (store.get().dataset) store.clear(); S.status = 'mapping'; emit(); return; }
    commit();
  }
  function commit() {
    const rows = S.res.valid, origin = classifyDataset(rows, provenanceOf());
    const ds = { name: S.file.fileName, fileName: S.file.fileName, sheet: S.file.sheets[S.sheet].name, testMode: S.testMode || origin.channel === 'prepared_demo', channel: origin.channel, origin, rows, stats: S.res.stats, summary: datasetSummary(rows, completedParticipants(rows)), mapping: { ...S.mapping }, loadedAt: new Date().toISOString() };
    S.filters = emptyFilters(); store.setDataset(ds);
    if (!restoring && !S.testMode) {
      const { file, sheet, mapping, conf, decisionMap } = S;
      backup.save({ file, sheet, mapping, conf, decisionMap });
    }
    run('all');
  }
  async function run(which) {
    const ds = store.get().dataset; if (!ds) return;
    const my = ++runSeq, tasks = which === 'scoped' ? ['scoped'] : ['integrity', 'scoped'], prev = store.get().analysis;
    S.status = 'running'; S.step = ''; S.err = ''; store.setAnalysis({ ...(which === 'scoped' ? prev : {}), status: 'running' }); emit();
    try {
      const out = await client.run({ tasks, rows: ds.rows, filters: S.filters, settings: settingsObj(), provenance: provenanceOf(), onStep: n => { if (my === runSeq) { S.step = n; emit(); } } });
      if (my !== runSeq) return;
      const base = which === 'scoped' ? store.get().analysis : {};
      store.setAnalysis({ ...base, ...out, status: 'done', settings: settingsObj(), filters: structuredClone(S.filters) }); S.status = 'done'; S.step = ''; emit();
      const prevM = base.manifest;
      const manifest = which === 'scoped' && prevM ? { ...prevM, filters: filterList(S.filters), random_seed: S.settings.seed, algorithm_parameters: { ...prevM.algorithm_parameters, bootstrap_replicates: S.settings.B } }
        : await buildManifest(ds.rows, { dataVersion: ds.name, dataOrigin: ds.channel ?? 'unverified', analysisCodeVersion: ANALYSIS_VERSION, algorithm: { method: 'IRLS logistic + CR1 cluster-robust Wald + cluster bootstrap', bootstrap_replicates: S.settings.B, alpha: 0.05 }, seed: S.settings.seed, filters: filterList(S.filters) });
      if (my === runSeq) { store.setAnalysis({ ...store.get().analysis, manifest }); emit(); }
    } catch (e) {
      if (String(e.message) === 'cancelled') return;
      S.status = 'error'; S.err = t('res.err.analysis', { msg: e.message || e }); store.setAnalysis({ status: 'error', error: String(e.message || e) }); emit();
    }
  }
  function recommit() { // kaynak beyanı / izinli kurumlar değişti: kanalı yeniden sınıfla, bütünlük denetimini yenile
    const ds = store.get().dataset; if (!ds) return;
    const origin = classifyDataset(ds.rows, provenanceOf()); ds.origin = origin; ds.channel = origin.channel; ds.testMode = S.testMode || origin.channel === 'prepared_demo'; run('all');
  }
  const scheduleScoped = () => { clearTimeout(filterTimer); filterTimer = setTimeout(() => run('scoped'), 120); };
  const reset = (keepSettings) => { client.cancel(); clearTimeout(filterTimer); runSeq++; store.clear(); const keep = keepSettings ? { settings: S.settings, permit: S.permit } : { settings: { ...DEFAULT_SETTINGS }, permit: '' }; Object.assign(S, fileState(), { status: 'waiting', step: '', err: '', filters: emptyFilters(), dpOpen: null }, keep); emit(); };

  return {
    ingestFile, loadTest, recommit, run, backup,
    async clearPanel(all = false) {
      if (backup.state.busy || S.status === 'reading') return;
      if (S.testMode) {
        reset(!all);
        await backup.init();
      } else if (await backup.clear()) reset(!all);
    },
    setSheet(i) { S.sheet = i; useSheet(); },
    setMap(field, idx) { if (idx === null) { delete S.mapping[field]; delete S.conf[field]; } else { S.mapping[field] = idx; S.conf[field] = 'manual'; } applyAll(); },
    setDecisionValue(value, code) { if (code) S.decisionMap[value] = code; else delete S.decisionMap[value]; applyAll(); },
    setDeclared(patch) { Object.assign(S.declared, patch); if (patch.verified !== undefined) recommit(); else emit(); },
    commitDeclaredText() { if (S.declared.verified) recommit(); },
    setPermit(text) { S.permit = text; recommit(); },
    setSettings(patch) { Object.assign(S.settings, patch); run('all'); },
    toggleFilter(key, v) { const a = S.filters[key], i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); emit(); scheduleScoped(); },
    setHalf(v) { S.filters.half = v; emit(); scheduleScoped(); },
    clearFilters() { S.filters = emptyFilters(); emit(); scheduleScoped(); },
    remove: () => reset(true), resetAll: () => reset(false),
    activeFilters: () => activeFilterCount(S.filters),
    setListener(fn) { listener = fn; },
  };
}
export { FIELDS };
