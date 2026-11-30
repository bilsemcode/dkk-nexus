// NEXUS Behavior — hesaplama önbelleği (modül düzeyi): sayfalar arasında ve dil değişiminde korunur.
// Hesap, filtrelenmiş satırlar üzerinde tarayıcıda yapılır (tüm analizler test verisinde ~0,25 sn); veri hiçbir yere gönderilmez.
import { applyFilters } from '../../core/io/summary.js';
import { analyzeBehavior } from '../../core/behavior/analyze.js';

const ids = new WeakMap(); let idSeq = 0; const oid = o => (o && typeof o === 'object' ? (ids.get(o) || (ids.set(o, ++idSeq), idSeq)) : String(o));
// UI tercihleri (veri değildir): sayfaya dönünce korunur
export const UI = { contrast: 'band', scSort: 'id', heat: 'scenario', rtGroup: 'cond', catGroup: 'grade' };
export const BV = { key: null, resultKey: null, result: null, computing: false, error: '' };
let timer = 0, listener = null;

export const setListener = fn => { listener = fn; };
export const keyOf = (ds, an) => [oid(ds), JSON.stringify(an.filters || {}), an.settings?.B, an.settings?.seed].join('|');
export function ensure(ds, an) {
  const key = keyOf(ds, an);
  if (BV.key === key && (BV.computing || BV.resultKey === key)) return;
  BV.key = key; BV.computing = true; BV.error = ''; clearTimeout(timer);
  timer = setTimeout(() => {
    if (BV.key !== key) return;
    try {
      const rows = applyFilters(ds.rows, an.filters || {}), t0 = performance.now();
      BV.result = { rowsInScope: rows.length, ms: Math.round(performance.now() - t0), ...analyzeBehavior(rows, { B: an.settings.B, seed: an.settings.seed }) };
      BV.result.ms = Math.round(performance.now() - t0); BV.resultKey = key;
    } catch (e) { BV.error = String(e?.message || e); BV.result = null; BV.resultKey = null; }
    BV.computing = false; listener?.();
  }, 30);
}
export function reset() { clearTimeout(timer); BV.key = null; BV.resultKey = null; BV.result = null; BV.computing = false; BV.error = ''; }
