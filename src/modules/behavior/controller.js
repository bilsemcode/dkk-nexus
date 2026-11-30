// NEXUS Behavior — hesaplama önbelleği (modül düzeyi): sayfalar arasında ve dil değişiminde korunur.
// Hesap, filtrelenmiş satırlar üzerinde tarayıcıda, ayrı bir Worker'da yapılır (arayüz donmaz; Worker yoksa ana iş parçacığında); veri hiçbir yere gönderilmez.
import { applyFilters } from '../../core/io/summary.js';
import { analyzeBehavior } from '../../core/behavior/analyze.js';

const ids = new WeakMap(); let idSeq = 0; const oid = o => (o && typeof o === 'object' ? (ids.get(o) || (ids.set(o, ++idSeq), idSeq)) : String(o));
// UI tercihleri (veri değildir): sayfaya dönünce korunur
export const UI = { contrast: 'band', scSort: 'id', heat: 'scenario', rtGroup: 'cond', catGroup: 'grade' };
export const BV = { key: null, resultKey: null, result: null, computing: false, error: '' };
let timer = 0, listener = null, worker = null, seq = 0, pending = null;
const kill = () => { if (worker) { worker.terminate(); worker = null; } if (pending) { pending.reject(new Error('cancelled')); pending = null; } };
// Tek uçuş: yeni çağrı öncekini iptal eder ('cancelled'). Worker kurulamazsa (eski tarayıcı, Node testleri) ana iş parçacığında çalışır.
function compute(rows, opts) {
  kill(); const id = ++seq;
  return new Promise((resolve, reject) => {
    pending = { resolve, reject }; let w = null;
    try { w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch { w = null; }
    if (!w) { setTimeout(() => { try { const r = analyzeBehavior(rows, opts); if (id === seq) { pending = null; resolve(r); } } catch (e) { if (id === seq) { pending = null; reject(e); } } }, 0); return; }
    worker = w;
    w.onmessage = e => { const m = e.data; if (m.id !== id) return; if (m.type === 'result') { pending = null; worker?.terminate(); worker = null; resolve(m.result); } else if (m.type === 'error') { pending = null; worker?.terminate(); worker = null; reject(new Error(m.message)); } };
    w.onerror = e => { pending = null; worker = null; reject(new Error(e.message || 'worker error')); };
    w.postMessage({ id, rows, opts });
  });
}

export const setListener = fn => { listener = fn; };
export const keyOf = (ds, an) => [oid(ds), JSON.stringify(an.filters || {}), an.settings?.B, an.settings?.seed].join('|');
export function ensure(ds, an) {
  const key = keyOf(ds, an);
  if (BV.key === key && (BV.computing || BV.resultKey === key)) return;
  BV.key = key; BV.computing = true; BV.error = ''; clearTimeout(timer);
  timer = setTimeout(async () => {
    if (BV.key !== key) return;
    try {
      const rows = applyFilters(ds.rows, an.filters || {}), t0 = performance.now();
      const res = await compute(rows, { B: an.settings.B, seed: an.settings.seed });
      if (BV.key !== key) return;
      BV.result = { rowsInScope: rows.length, ms: 0, ...res }; BV.result.ms = Math.round(performance.now() - t0); BV.resultKey = key;
    } catch (e) {
      if (String(e?.message) === 'cancelled' || BV.key !== key) return;
      BV.error = String(e?.message || e); BV.result = null; BV.resultKey = null;
    }
    BV.computing = false; listener?.();
  }, 30);
}
export function reset() { clearTimeout(timer); kill(); BV.key = null; BV.resultKey = null; BV.result = null; BV.computing = false; BV.error = ''; }
