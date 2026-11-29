// Analiz işçisi: bütünlük denetimi ve kapsamlı (filtreli) kritik geçiş analizi arayüzü dondurmadan çalışır.
// İptal = işçiyi sonlandırma. Girdi yalnızca yüklenen satırlardır; hiçbir ağ çağrısı yapılmaz.
import { runIntegrity, runScoped } from '../../core/io/pipeline.js';
self.onmessage = e => {
  const { id, tasks, rows, filters, settings, provenance } = e.data;
  try {
    const out = {};
    for (const name of tasks) {
      self.postMessage({ id, type: 'step', name });
      if (name === 'integrity') out.integrity = runIntegrity(rows, { provenance, permitSiteCodes: settings.permitSiteCodes });
      else if (name === 'scoped') out.scoped = runScoped(rows, filters, settings);
    }
    self.postMessage({ id, type: 'result', result: out });
  } catch (err) { self.postMessage({ id, type: 'error', message: String(err && err.message || err) }); }
};
