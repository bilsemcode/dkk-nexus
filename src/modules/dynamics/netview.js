// Canvas ağ görünümü. Gösterilen her şey motorun kaydettiği durumlardır (sim.states[t]); görsel mantık simülasyon mantığından bağımsızdır.
// Durum yalnızca renkle değil BOYUT + HALKA + ŞEKİL ile de kodlanır: sessiz = küçük içi koyu halka, savunucu = büyük dolu sıcak düğüm,
// başlangıç savunucusu = dış çift halka, bu adımda katılan = genişleyen darbe halkası, geri dönen = kesikli halka.
import { createLayout } from './layout.js';

const C = { silentFill: '#0f2b2b', silentStroke: '#79a8a4', edge: 'rgba(130,190,184,0.20)', edgeLit: 'rgba(245,166,35,0.60)', glow: '#f5a623', glowCore: '#ffd27a', seedRing: '#ffffff', hub: '#5eead4', text: '#e8f1f0' };

export class NetView {
  constructor(canvas, { onHover = null, margins = null } = {}) {
    this.margins = { top: 48, bottom: 22, side: 34, ...(margins || {}) }; this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.onHover = onHover; this.sim = null; this.t = 0; this.pos = null; this.layout = null;
    this.opts = { sizeByDegree: false, highlight: false }; this.pulseAt = 0; this.hover = -1; this.raf = 0; this.dpr = 1; this.w = 0; this.h = 0; this.dirty = true;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement || canvas);
    canvas.addEventListener('pointermove', e => this.pointer(e)); canvas.addEventListener('pointerleave', () => { this.hover = -1; this.onHover?.(null); this.dirty = true; });
    this.loop = this.loop.bind(this); this.raf = requestAnimationFrame(this.loop); this.resize();
  }
  resize() {
    const p = this.canvas.parentElement, w = Math.max(160, Math.round(p.clientWidth)), h = Math.max(160, Math.round(p.clientHeight)); this.dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr); this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px'; this.dirty = true;
  }
  // sim: createSimulation(...) sonucu (record:true). follow verilirse (aynı ağ) o görünümün konumları kullanılır: A/B karşılaştırmada düğümler aynı yerde durur.
  setSimulation(sim, { follow = null, seed = 1 } = {}) {
    if (!sim) { this.sim = null; this.pos = null; this.layout = null; this.follow = null; this.dirty = true; return; }
    this.sim = sim; this.t = 0; this.pulseAt = performance.now(); this.deg = sim.net.adj.map(a => a.length); this.maxDeg = Math.max(1, ...this.deg);
    const sorted = [...this.deg].sort((a, b) => a - b); this.hubCut = sorted[Math.floor(sorted.length * 0.85)]; this.periCut = sorted[Math.floor(sorted.length * 0.15)];
    this.follow = follow;
    if (follow) { this.layout = null; this.pos = follow.pos; } else { this.layout = createLayout(sim.net, seed); this.pos = this.layout.normalized(true); }
    this.dirty = true;
  }
  setStep(t) { if (!this.sim) return; const nt = Math.max(0, Math.min(this.sim.states.length - 1, t)); if (nt !== this.t) { this.t = nt; this.pulseAt = performance.now(); this.dirty = true; } }
  setOptions(o) { Object.assign(this.opts, o); this.dirty = true; }
  getPositions() { return this.pos; }
  px(i) { const { top, bottom, side } = this.margins, sx = (this.w - 2 * side) / 2, sy = (this.h - top - bottom) / 2; return [this.w / 2 + this.pos[2 * i] * sx, top + sy + this.pos[2 * i + 1] * sy]; }
  radius(i) {
    const n = this.sim.net.n, spacing = Math.sqrt((this.w * this.h) / n), r0 = Math.max(2.6, Math.min(10, spacing * 0.17));
    return this.opts.sizeByDegree ? r0 * (0.65 + 0.75 * (this.deg[i] / this.maxDeg)) : r0;
  }
  pointer(e) {
    if (!this.sim) return; const r = this.canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = -1, bd = 1e9;
    for (let i = 0; i < this.sim.net.n; i++) { const [px, py] = this.px(i), d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = i; } }
    const hit = best >= 0 && bd <= this.radius(best) * 1.25 + 6 ? best : -1; if (hit !== this.hover) { this.hover = hit; this.dirty = true; }
    this.onHover?.(hit >= 0 ? { index: hit, x, y, degree: this.deg[hit], threshold: this.sim.thresholds[hit], state: this.sim.states[this.t][hit], adoptedAt: this.sim.adoptedAt[hit], seed: this.sim.seedsIdx.includes(hit), community: this.sim.net.community ? this.sim.net.community[hit] : null } : null);
  }
  loop() {
    this.raf = requestAnimationFrame(this.loop);
    if (this.layout && !this.layout.done) { this.layout.step(10); this.pos = this.layout.normalized(true); this.dirty = true; }
    if (this.follow) { if (this.follow.pos !== this.pos) { this.pos = this.follow.pos; this.dirty = true; } }
    const age = performance.now() - this.pulseAt; if (age < 900) this.dirty = true;
    if (this.dirty) { this.dirty = false; this.render(age); }
  }
  render(age = 1000) {
    const { ctx, w, h, dpr } = this; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    if (!this.sim || !this.pos) return;
    const net = this.sim.net, st = this.sim.states[this.t], prev = this.t > 0 ? this.sim.states[this.t - 1] : null, P = Array.from({ length: net.n }, (_, i) => this.px(i));
    ctx.lineWidth = 1; ctx.strokeStyle = C.edge; ctx.beginPath(); const lit = [];
    for (const [i, j] of net.edges) { if (st[i] && st[j]) { lit.push([i, j]); continue; } ctx.moveTo(P[i][0], P[i][1]); ctx.lineTo(P[j][0], P[j][1]); } ctx.stroke();
    if (lit.length) { ctx.lineWidth = 1.7; ctx.strokeStyle = C.edgeLit; ctx.beginPath(); for (const [i, j] of lit) { ctx.moveTo(P[i][0], P[i][1]); ctx.lineTo(P[j][0], P[j][1]); } ctx.stroke(); }
    const seedSet = new Set(this.sim.seedsIdx), pulse = Math.min(1, age / 800);
    for (let i = 0; i < net.n; i++) {
      const [x, y] = P[i], r = this.radius(i), on = st[i] === 1, wasOn = prev ? prev[i] === 1 : on;
      if (this.opts.highlight && this.deg[i] >= this.hubCut) { ctx.beginPath(); ctx.arc(x, y, r + 5, 0, 6.2832); ctx.strokeStyle = C.hub; ctx.lineWidth = 1.4; ctx.stroke(); }
      if (this.opts.highlight && this.deg[i] <= this.periCut) { ctx.beginPath(); ctx.arc(x, y, r + 5, 0, 6.2832); ctx.setLineDash([2.5, 3]); ctx.strokeStyle = '#9db8b5'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]); }
      if (on) {
        const R = r * 1.3, g = ctx.createRadialGradient(x, y, 0, x, y, R * 2.4); g.addColorStop(0, 'rgba(245,166,35,0.55)'); g.addColorStop(1, 'rgba(245,166,35,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R * 2.4, 0, 6.2832); ctx.fill();
        const f = ctx.createRadialGradient(x - R * 0.3, y - R * 0.3, 0, x, y, R); f.addColorStop(0, C.glowCore); f.addColorStop(1, C.glow); ctx.fillStyle = f; ctx.beginPath(); ctx.arc(x, y, R, 0, 6.2832); ctx.fill();
        if (!wasOn) { ctx.beginPath(); ctx.arc(x, y, R + 3 + pulse * R * 2.2, 0, 6.2832); ctx.strokeStyle = `rgba(255,210,122,${0.9 * (1 - pulse)})`; ctx.lineWidth = 2; ctx.stroke(); }
      } else {
        ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = C.silentFill; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = C.silentStroke; ctx.stroke();
        if (prev && prev[i] === 1) { ctx.beginPath(); ctx.arc(x, y, r + 3 + pulse * 3, 0, 6.2832); ctx.setLineDash([3, 3]); ctx.strokeStyle = `rgba(255,210,122,${0.9 * (1 - pulse * 0.6)})`; ctx.lineWidth = 1.6; ctx.stroke(); ctx.setLineDash([]); }
      }
      if (seedSet.has(i)) { ctx.beginPath(); ctx.arc(x, y, (on ? r * 1.3 : r) + 3.2, 0, 6.2832); ctx.strokeStyle = C.seedRing; ctx.lineWidth = 1.6; ctx.stroke(); }
      if (i === this.hover) { ctx.beginPath(); ctx.arc(x, y, r * 1.3 + 7, 0, 6.2832); ctx.strokeStyle = C.text; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
  }
  toBlob() { return new Promise(res => { this.render(); this.canvas.toBlob(res, 'image/png'); }); }
  destroy() { cancelAnimationFrame(this.raf); this.ro.disconnect(); }
}
