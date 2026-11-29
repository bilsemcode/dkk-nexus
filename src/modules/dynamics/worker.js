// Monte Carlo işçisi: arayüzü dondurmadan çalışır. İptal = işçiyi sonlandırma (eşzamanlı döngü mesaj alamaz).
import { runMonteCarlo, compareMonteCarlo } from '../../core/dynamics/model.js';
self.onmessage = e => {
  const { id, kind, cfgA, cfgB, reps, baseSeed } = e.data;
  try {
    const onProgress = (done, total) => self.postMessage({ id, type: 'progress', done, total });
    const result = kind === 'compare' ? compareMonteCarlo(cfgA, cfgB, { reps, baseSeed, onProgress }) : runMonteCarlo(cfgA, { reps, baseSeed, onProgress });
    self.postMessage({ id, type: 'result', kind, result });
  } catch (err) { self.postMessage({ id, type: 'error', message: String(err && err.message || err) }); }
};
