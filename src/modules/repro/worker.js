// ReproLab işçisi: tekrarlanabilirlik kontrolleri + duyarlılık analizleri arayüzü dondurmadan çalışır.
// İptal = işçiyi sonlandırma. Girdi yalnızca yüklenen satırlardır; hiçbir ağ çağrısı yapılmaz.
import { runRepro } from '../../core/repro/run.js';
self.onmessage = e => {
  const { id, payload } = e.data;
  try { self.postMessage({ id, type: 'result', result: runRepro(payload, { onStage: (name, i, n) => self.postMessage({ id, type: 'stage', name, i, n }) }) }); }
  catch (err) { self.postMessage({ id, type: 'error', message: String(err && err.message || err) }); }
};
