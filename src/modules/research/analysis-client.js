// Analiz istemcisi: Worker varsa onda, yoksa ana iş parçacığında çalıştırır. Yeni çağrı öncekini iptal eder ('cancelled').
import { runIntegrity, runScoped } from '../../core/io/pipeline.js';
export function createAnalysisClient() {
  let worker = null, seq = 0, pending = null;
  const kill = () => { if (worker) { worker.terminate(); worker = null; } if (pending) { pending.reject(new Error('cancelled')); pending = null; } };
  function run({ tasks, rows, filters, settings, provenance, onStep }) {
    kill(); const id = ++seq;
    return new Promise((resolve, reject) => {
      pending = { resolve, reject };
      let w = null; try { w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch { w = null; }
      if (!w) {
        setTimeout(() => {
          try {
            const out = {};
            for (const name of tasks) { onStep?.(name); if (name === 'integrity') out.integrity = runIntegrity(rows, { provenance, permitSiteCodes: settings.permitSiteCodes }); else if (name === 'scoped') out.scoped = runScoped(rows, filters, settings); }
            if (id === seq) { pending = null; resolve(out); }
          } catch (e) { pending = null; reject(e); }
        }, 0); return;
      }
      worker = w;
      w.onmessage = e => { const m = e.data; if (m.id !== id) return; if (m.type === 'step') onStep?.(m.name); else if (m.type === 'result') { pending = null; worker?.terminate(); worker = null; resolve(m.result); } else if (m.type === 'error') { pending = null; reject(new Error(m.message)); } };
      w.onerror = e => { pending = null; reject(new Error(e.message || 'worker error')); };
      w.postMessage({ id, tasks, rows, filters, settings, provenance });
    });
  }
  return { run, cancel: kill };
}
