// Monte Carlo istemcisi. Worker varsa onda çalışır; yoksa (ör. çok eski tarayıcı) ana iş parçacığında çalışır.
// Yeni çağrı öncekini iptal eder (işçi sonlandırılır). İptal edilen çağrı 'cancelled' hatasıyla reddedilir.
import { runMonteCarlo, compareMonteCarlo } from '../../core/dynamics/model.js';
export function createMcClient() {
  let worker = null, seq = 0, pending = null;
  const kill = () => { if (worker) { worker.terminate(); worker = null; } if (pending) { pending.reject(new Error('cancelled')); pending = null; } };
  function run({ kind, cfgA, cfgB, reps, baseSeed, onProgress }) {
    kill(); const id = ++seq;
    return new Promise((resolve, reject) => {
      pending = { resolve, reject };
      let w = null; try { w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch { w = null; }
      if (!w) { // yedek yol
        setTimeout(() => { try { const r = kind === 'compare' ? compareMonteCarlo(cfgA, cfgB, { reps, baseSeed }) : runMonteCarlo(cfgA, { reps, baseSeed }); if (id === seq) { pending = null; resolve(r); } } catch (e) { reject(e); } }, 0); return;
      }
      worker = w;
      w.onmessage = e => { const m = e.data; if (m.id !== id) return; if (m.type === 'progress') onProgress?.(m.done, m.total); else if (m.type === 'result') { pending = null; worker?.terminate(); worker = null; resolve(m.result); } else if (m.type === 'error') { pending = null; reject(new Error(m.message)); } };
      w.onerror = e => { pending = null; reject(new Error(e.message || 'worker error')); };
      w.postMessage({ id, kind, cfgA, cfgB, reps, baseSeed });
    });
  }
  return { run, cancel: kill };
}
