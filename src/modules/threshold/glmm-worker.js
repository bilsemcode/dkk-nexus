// GLMM işçisi: optimizasyon birkaç yüz ms sürebilir; arayüzü kilitlememek için ayrı iş parçacığında. Ağ çağrısı yok.
import { analyzeGlmm } from '../../core/threshold/glmm.js';
self.onmessage = e => {
  const { id, rows } = e.data;
  try { self.postMessage({ id, result: analyzeGlmm(rows) }); } catch (err) { self.postMessage({ id, error: String(err && err.message || err) }); }
};
