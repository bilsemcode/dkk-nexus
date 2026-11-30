// Davranış analiz işçisi: B tekrarlı bootstrap ana iş parçacığını kilitlemesin diye (özellikle telefon/akıllı tahta) ayrı iş parçacığında çalışır.
// Girdi yalnızca süzülmüş satırlardır; ağ çağrısı yoktur. İptal = işçiyi sonlandırma.
import { analyzeBehavior } from '../../core/behavior/analyze.js';
self.onmessage = e => {
  const { id, rows, opts } = e.data;
  try { self.postMessage({ id, type: 'result', result: analyzeBehavior(rows, opts) }); }
  catch (err) { self.postMessage({ id, type: 'error', message: String(err && err.message || err) }); }
};
