// Deterministik kuvvet-yönlü yerleşim (Fruchterman–Reingold). YALNIZCA görsel konumdur; simülasyon sonucunu etkilemez.
// Aynı ağ + aynı tohum ⇒ aynı konumlar. Artımlı çalışır: animasyonda "yerine oturma" etkisi için step(k) çağrılır.
import { mulberry32 } from '../../core/stats/linalg.js';
export function createLayout(net, seed = 1, { iterations = 320 } = {}) {
  const n = net.n, rand = mulberry32((seed ^ 0x5bd1e995) >>> 0), pos = new Float64Array(2 * n), disp = new Float64Array(2 * n);
  const groups = net.community ? net.communityCount : 0;
  for (let i = 0; i < n; i++) {
    // Topluluklar varsa başlangıçta farklı açılara yerleştir (kümelerin ayrışmasına yardım eder); yoksa halka + gürültü.
    const base = groups ? (net.community[i] / groups) * 2 * Math.PI : (i / n) * 2 * Math.PI, r = groups ? 0.45 + 0.35 * rand() : 0.7 + 0.25 * rand();
    const a = base + (groups ? (rand() - 0.5) * 1.0 : (rand() - 0.5) * 0.4);
    pos[2 * i] = Math.cos(a) * r; pos[2 * i + 1] = Math.sin(a) * r;
  }
  const k = Math.sqrt(4 / n) * 0.95; let temp = 0.25, it = 0;
  function step(count = 1) {
    for (let c = 0; c < count && it < iterations; c++, it++) {
      disp.fill(0);
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        let dx = pos[2 * i] - pos[2 * j], dy = pos[2 * i + 1] - pos[2 * j + 1], d2 = dx * dx + dy * dy;
        if (d2 < 1e-9) { dx = (rand() - 0.5) * 1e-3; dy = (rand() - 0.5) * 1e-3; d2 = dx * dx + dy * dy + 1e-9; }
        const d = Math.sqrt(d2), f = (k * k) / d / d; // itme: k²/d, birim vektörle
        disp[2 * i] += dx * f; disp[2 * i + 1] += dy * f; disp[2 * j] -= dx * f; disp[2 * j + 1] -= dy * f;
      }
      for (const [i, j] of net.edges) {
        const dx = pos[2 * i] - pos[2 * j], dy = pos[2 * i + 1] - pos[2 * j + 1], d = Math.sqrt(dx * dx + dy * dy) + 1e-9, f = d / k; // çekme: d²/k
        disp[2 * i] -= dx * f; disp[2 * i + 1] -= dy * f; disp[2 * j] += dx * f; disp[2 * j + 1] += dy * f;
      }
      for (let i = 0; i < n; i++) {
        disp[2 * i] -= pos[2 * i] * 0.35; disp[2 * i + 1] -= pos[2 * i + 1] * 0.35; // hafif merkez çekimi: kopuk bileşenler uzaklaşmasın
        const dl = Math.sqrt(disp[2 * i] ** 2 + disp[2 * i + 1] ** 2) + 1e-12, m = Math.min(dl, temp) / dl;
        pos[2 * i] += disp[2 * i] * m; pos[2 * i + 1] += disp[2 * i + 1] * m;
      }
      temp = Math.max(0.004, temp * 0.975);
    }
    return it >= iterations;
  }
  // Görüntü için [-1,1] kutusuna sığdırılmış konumlar (varsayılan: orantılı)
  function normalized(fill = false) {
    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    for (let i = 0; i < n; i++) { minx = Math.min(minx, pos[2 * i]); maxx = Math.max(maxx, pos[2 * i]); miny = Math.min(miny, pos[2 * i + 1]); maxy = Math.max(maxy, pos[2 * i + 1]); }
    const cx = (minx + maxx) / 2, cy = (miny + maxy) / 2, half = Math.max(maxx - minx, maxy - miny) / 2 || 1, scx = fill ? (maxx - minx) / 2 || 1 : half, scy = fill ? (maxy - miny) / 2 || 1 : half, out = new Float64Array(2 * n);
    // fill=true: her eksen ayrı [-1,1]'e yayılır (geniş tuvali doldurur; yalnızca çizim, topolojiyi değiştirmez)
    for (let i = 0; i < n; i++) { out[2 * i] = (pos[2 * i] - cx) / scx; out[2 * i + 1] = (pos[2 * i + 1] - cy) / scy; }
    return out;
  }
  return { step, normalized, get done() { return it >= iterations; }, get progress() { return it / iterations; }, finish() { step(iterations); return normalized(); } };
}
