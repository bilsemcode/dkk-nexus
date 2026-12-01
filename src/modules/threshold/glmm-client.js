// GLMM sonucu önbelleği (modül düzeyi; sayfa değişiminde korunur). Anahtar: kapsamlı analiz nesnesi (veri + filtre + ayar değişince yenilenir).
// Worker yoksa ana iş parçacığında çalışır. Tek uçuş: yeni anahtar öncekini iptal eder.
import { applyFilters } from '../../core/io/summary.js';
import { analyzeGlmm } from '../../core/threshold/glmm.js';

const G = { key: null, result: null, error: '', busy: false, subs: new Set() };
let worker = null, seq = 0;
const notify = () => G.subs.forEach(f => { try { f(); } catch { /* yoksay */ } });
export function glmmState(key, ds, filters) {
  if (G.key === key) return G;
  if (worker) { worker.terminate(); worker = null; }
  Object.assign(G, { key, result: null, error: '', busy: true }); const id = ++seq;
  const rows = applyFilters(ds.rows, filters || {}).map(r => ({ participant_code: r.participant_code, defender_count: r.defender_count, public_defend: r.public_defend }));
  const done = (res, err) => { if (id !== seq) return; G.busy = false; G.result = res || null; G.error = err || ''; if (worker) { worker.terminate(); worker = null; } notify(); };
  try { worker = new Worker(new URL('./glmm-worker.js', import.meta.url), { type: 'module' }); } catch { worker = null; }
  if (worker) { worker.onmessage = e => done(e.data.result, e.data.error); worker.onerror = e => done(null, e.message || 'worker'); worker.postMessage({ id, rows }); }
  else setTimeout(() => { try { done(analyzeGlmm(rows)); } catch (e) { done(null, String(e?.message || e)); } }, 0);
  return G;
}
export const onGlmm = f => (G.subs.add(f), () => G.subs.delete(f));
export function resetGlmm() { if (worker) { worker.terminate(); worker = null; } seq++; Object.assign(G, { key: null, result: null, error: '', busy: false }); }
