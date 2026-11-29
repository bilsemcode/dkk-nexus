// Paylaşılan veri seti deposu. İLK AÇILIŞTA BOŞTUR: veri seti yok, analiz durumu "veri bekleniyor". Hiçbir yerde sahte/örnek değer yoktur.
// Veri tarayıcı belleğinde kalır; hiçbir yere gönderilmez. Sayfa yenilenince silinir (kalıcı depolama yok).
const state = { dataset: null, analysis: { status: 'waiting' } };
const subs = new Set();
const emit = () => subs.forEach(f => f(state));
export const store = {
  get: () => state,
  subscribe(f) { subs.add(f); return () => subs.delete(f); },
  setDataset(ds) { state.dataset = ds; state.analysis = { status: 'ready' }; emit(); },
  setAnalysis(a) { state.analysis = a; emit(); },
  clear() { state.dataset = null; state.analysis = { status: 'waiting' }; emit(); },
  // Kalibrasyon için hücre oranları (yalnızca yüklenen satırlardan): p_k = ortalama(public_defend | defender_count=k)
  cellProportions() {
    const d = state.dataset; if (!d) return null;
    const n = [0, 0, 0, 0, 0], y = [0, 0, 0, 0, 0];
    for (const r of d.rows) { n[r.defender_count]++; y[r.defender_count] += r.public_defend; }
    return n.every(v => v > 0) ? n.map((v, i) => y[i] / v) : null;
  },
};
