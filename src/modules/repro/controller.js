// ReproLab denetleyicisi (tekil): Araştırma Merkezi'nin analizi bittiğinde (ve ReproLab açıkken) tekrarlanabilirlik
// kontrollerini ve duyarlılık analizlerini Worker'da çalıştırır; sonuçlar sayfalar arası korunur.
// Sonuçlar yalnızca yüklenen veriden hesaplanır. Dış doğrulama raporları kullanıcı beyanıdır; uygulama değerleri yeniden karşılaştırır.
import { runRepro, STAGES, allQuantities } from '../../core/repro/run.js';
import { applyFilters } from '../../core/io/summary.js';
import { buildPackage, buildRecipe, buildExpected, compareRecipe, parseRecipe, parseReport, evaluateReport } from '../../core/repro/package.js';
import { inputCsv } from '../../core/repro/run.js';

export { STAGES };
const ids = new WeakMap(); let idSeq = 0; const oid = o => (o && typeof o === 'object' ? (ids.get(o) || (ids.set(o, ++idSeq), idSeq)) : String(o));
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

// Sayfalar arası kalıcı durum
export const R = { key: null, stopped: null, status: 'idle', stage: '', i: 0, n: 1, stageIdx: 0, result: null, error: '', started: 0, ctx: null, imports: { reports: [], recipe: null, recipeErr: '', reportErr: '' } };

function createClient() {
  let worker = null, seq = 0, pending = null;
  const kill = () => { if (worker) { worker.terminate(); worker = null; } if (pending) { pending.reject(new Error('cancelled')); pending = null; } };
  function run(payload, onStage) {
    kill(); const id = ++seq;
    return new Promise((resolve, reject) => {
      pending = { resolve, reject }; let w = null;
      try { w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch { w = null; }
      if (!w) { setTimeout(() => { try { const out = runRepro(payload, { onStage }); if (id === seq) { pending = null; resolve(out); } } catch (e) { pending = null; reject(e); } }, 0); return; }
      worker = w;
      w.onmessage = e => { const m = e.data; if (m.id !== id) return; if (m.type === 'stage') onStage?.(m.name, m.i, m.n); else if (m.type === 'result') { pending = null; worker?.terminate(); worker = null; resolve(m.result); } else if (m.type === 'error') { pending = null; worker?.terminate(); worker = null; reject(new Error(m.message)); } };
      w.onerror = e => { pending = null; reject(new Error(e.message || 'worker error')); };
      w.postMessage({ id, payload });
    });
  }
  return { run, cancel: kill };
}

let singleton = null;
export function getRepro(store) { return singleton || (singleton = createRepro(store)); }
function createRepro(store) {
  const client = createClient(); let listener = null, token = 0;
  const emit = () => listener?.();
  const current = () => {
    const { dataset: ds, analysis: an } = store.get();
    if (!ds || !an?.scoped?.threshold || an.status !== 'done') return null;
    return { ds, an, key: oid(ds) + '|' + oid(an.scoped), scopedRows: applyFilters(ds.rows, an.filters || {}) };
  };
  async function ensure(force = false) {
    const c = current();
    if (!c) { if (!store.get().dataset) reset(); return; }
    if (!force && c.key === R.key && (R.status === 'running' || R.status === 'done')) { R.ctx = c; return; }
    if (!force && R.stopped === c.key) { R.ctx = c; return; }   // kullanıcı durdurdu: veri/ayar değişmedikçe kendiliğinden yeniden başlatma
    R.stopped = null;
    const my = ++token; R.key = c.key; R.ctx = c; R.status = 'running'; R.stage = STAGES[0]; R.stageIdx = 0; R.i = 0; R.n = 1; R.result = null; R.error = ''; R.started = Date.now(); R.imports = { reports: [], recipe: null, recipeErr: '', reportErr: '' }; R.cache = null; emit();
    const { ds, an } = c;
    try {
      const out = await client.run({ rows: ds.rows, filters: an.filters || {}, settings: { B: an.settings.B, seed: an.settings.seed }, participantFlags: an.integrity?.quality?.participantFlags || {}, stored: allQuantities(an.scoped.threshold) },
        (name, i, n) => { if (my === token) { R.stage = name; R.stageIdx = STAGES.indexOf(name); R.i = i; R.n = n; emit(); } });
      if (my !== token) return; R.result = out; R.status = 'done'; R.stage = ''; emit();
    } catch (e) { if (String(e.message) === 'cancelled' || my !== token) return; R.status = 'error'; R.error = String(e.message || e); emit(); }
  }
  function reset() { if (R.status === 'idle' && R.key === null && !R.result && !R.ctx) return; token++; client.cancel(); R.key = null; R.stopped = null; R.status = 'idle'; R.result = null; R.error = ''; R.ctx = null; R.cache = null; R.imports = { reports: [], recipe: null, recipeErr: '', reportErr: '' }; emit(); }
  // Tarif, beklenen sonuçlar ve girdi CSV: yalnızca künye hazır olduğunda üretilir (önbellekli)
  async function material() {
    const c = R.ctx || current(); if (!c || !c.an.manifest) return null;
    if (R.cache && R.cache.key === c.key && R.cache.sha === c.an.manifest.sha256) return R.cache;
    const { ds, an, scopedRows } = c, csvText = inputCsv(scopedRows);
    const [recipe, expected] = await Promise.all([buildRecipe({ dataset: ds, manifest: an.manifest, integrity: an.integrity, scoped: an.scoped, settings: an.settings, filters: an.filters }), buildExpected({ scoped: an.scoped, settings: an.settings, csvText, datasetSha: an.manifest.sha256 })]);
    recipe.verification = { input_file: 'analysis_input.csv', input_csv_sha256: expected.input_csv_sha256, expected_results_digest: expected.results_digest };
    return (R.cache = { key: c.key, sha: an.manifest.sha256, recipe, expected, csvText });
  }
  async function makePackage() { const c = R.ctx || current(); if (!c || !c.an.manifest) return null; return buildPackage({ dataset: c.ds, manifest: c.an.manifest, integrity: c.an.integrity, scoped: c.an.scoped, settings: c.an.settings, filters: c.an.filters, scopedRows: c.scopedRows }); }
  const readText = async file => { if (file.size > MAX_IMPORT_BYTES) throw new Error('too_big'); return file.text(); };
  async function importRecipe(file) {
    R.imports.recipeErr = ''; R.imports.recipe = null;
    try { const m = await material(); if (!m) throw new Error('no_manifest'); const imp = parseRecipe(await readText(file)); R.imports.recipe = { name: file.name, imported: imp, cmp: compareRecipe(imp, m.recipe) }; }
    catch (e) { R.imports.recipeErr = e.message || 'parse'; } emit();
  }
  async function importReport(file) {
    R.imports.reportErr = '';
    try { const m = await material(); if (!m) throw new Error('no_manifest'); const rep = parseReport(await readText(file)), ev = evaluateReport(rep, m.expected); R.imports.reports = [...R.imports.reports.filter(x => x.tool !== ev.tool), { name: file.name, ...ev }]; }
    catch (e) { R.imports.reportErr = e.message || 'parse'; } emit();
  }
  return { ensure, rerun: () => ensure(true), cancel: () => { const k = R.key; token++; client.cancel(); R.status = 'idle'; R.key = null; R.result = null; R.stopped = k; emit(); }, reset, material, makePackage, importRecipe, importReport, clearReport: tool => { R.imports.reports = R.imports.reports.filter(x => x.tool !== tool); emit(); }, clearRecipe: () => { R.imports.recipe = null; R.imports.recipeErr = ''; emit(); }, setListener(fn) { listener = fn; } };
}
