// DKK NEXUS grafik kütüphanesi (bağımlılıksız, SVG). Dataviz kuralları: ince işaretler (2 px çizgi), hairline ızgara,
// 2 px yüzey halkalı uç noktalar, ≥2 seri için her zaman efsane, çok serili ipucu, her grafik için TABLO GÖRÜNÜMÜ eşi.
// Tüm etiketler textContent ile eklenir. Renkler CSS değişkenlerinden (--s1…--s6) gelir; renk tek başına anlam taşımaz (efsane + tablo).
import { h, s, clear } from './dom.js';
import { icon } from './icons.js';
import { t } from '../app/i18n.js';
import './chart-strings.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function niceStep(range, target = 6) {
  const raw = range / target, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
}
export function ticksFor(min, max, target = 6) {
  const st = niceStep(max - min || 1, target), out = [];
  for (let v = Math.ceil(min / st) * st; v <= max + 1e-9; v += st) out.push(+v.toFixed(10));
  return out;
}

function makeTip(stage) { const tip = h('div', { class: 'tip', role: 'presentation' }); stage.append(tip); return tip; }
function placeTip(tip, stage, x, y) {
  const w = stage.clientWidth, tw = tip.offsetWidth || 170;
  tip.style.left = clamp(x, tw / 2 + 4, w - tw / 2 - 4) + 'px'; tip.style.top = Math.max(y, (tip.offsetHeight || 60) + 8) + 'px';
}

function legendEl(items) {
  return h('div', { class: 'legend', role: 'list' }, ...items.map(it => h('span', { role: 'listitem' }, h('i', { class: it.band ? 'band' : '', style: { borderColor: it.color, background: it.band ? it.color : 'transparent', ...(it.dash ? { borderTopStyle: 'dashed' } : {}) } }), it.name)));
}

function tableEl(spec, cols, rows, caption) {
  return h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('caption', { class: 'sr-only' }, caption || spec.ariaLabel || ''),
    h('thead', null, h('tr', null, ...cols.map(c => h('th', { scope: 'col' }, c)))),
    h('tbody', null, ...rows.map(r => h('tr', null, ...r.map(c => h('td', null, c)))))));
}

// ——— Çizgi grafiği (zaman serisi, bantlı) ———
export function lineChart(host, initial) {
  let spec = initial, cursor = null, table = false, width = 0;
  const legendSlot = h('div'), toggle = h('button', { class: 'btn ghost', type: 'button', 'aria-pressed': 'false', onClick: () => { table = !table; draw(); } });
  const stage = h('div', { class: 'chart-stage', style: { position: 'relative' } }), tip = makeTip(stage);
  const tools = h('div', { class: 'chart-tools' }, legendSlot, toggle);
  const root = h('div', { class: 'chart' }, tools, stage); host.append(root);
  const ro = new ResizeObserver(() => { const w = Math.round(stage.clientWidth); if (w && w !== width) { width = w; draw(); } }); ro.observe(stage);

  function draw() {
    clear(stage); stage.append(tip);
    const items = [...(spec.series || []).map(x => ({ name: x.name, color: x.color, dash: !!x.dash })), ...(spec.bands || []).filter(b => b.legend !== false).map(b => ({ name: b.name, color: b.color, band: true }))];
    clear(legendSlot); if (items.length >= 2 || (spec.bands || []).length) legendSlot.append(legendEl(items));
    toggle.replaceChildren(icon(table ? 'chart' : 'table', 15), table ? t('chart.chartView') : t('chart.tableView')); toggle.setAttribute('aria-pressed', String(table));
    const n = Math.max(0, ...(spec.series || []).map(x => x.values.length), ...(spec.bands || []).map(b => b.lo.length));
    if (!n) return;
    const xs = spec.x || {}, xmin = xs.min ?? 0, xmax = xs.max ?? n - 1, ymin = spec.y?.min ?? 0, ymax = spec.y?.max ?? 1, fmtY = spec.y?.format || (v => String(v)), fmtD = spec.y?.detailFormat || fmtY; // eksen: kısa; tablo ve ipucu: ayrıntılı
    if (table) {
      const cols = [xs.title || 'x', ...(spec.series || []).map(x => x.name), ...(spec.bands || []).flatMap(b => [b.name + ' (alt)', b.name + ' (üst)'])];
      const rows = Array.from({ length: n }, (_, i) => [xs.format ? xs.format(i) : i, ...(spec.series || []).map(x => (x.values[i] === undefined ? '—' : fmtD(x.values[i]))), ...(spec.bands || []).flatMap(b => [fmtD(b.lo[i]), fmtD(b.hi[i])])]);
      stage.append(tableEl(spec, cols, rows)); return;
    }
    const W = Math.max(240, stage.clientWidth || 600), H = spec.height || 260, m = { l: 46, r: spec.endLabels === false ? 16 : 52, t: 12, b: spec.x?.title ? 44 : 30 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b, X = i => m.l + ((i - xmin) / (xmax - xmin || 1)) * pw, Y = v => m.t + (1 - (v - ymin) / (ymax - ymin || 1)) * ph;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': spec.ariaLabel || '' });
    const yt = spec.y?.ticks || ticksFor(ymin, ymax, 5);
    yt.forEach(v => { svg.append(s('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: v === ymin ? 'var(--axis)' : 'var(--grid)', 'stroke-width': 1 }), s('text', { x: m.l - 8, y: Y(v) + 4, 'text-anchor': 'end', class: 'tick' }, fmtY(v))); });
    const xt = xs.ticks || ticksFor(xmin, xmax, Math.max(3, Math.floor(pw / 70)));
    xt.forEach(v => svg.append(s('text', { x: X(v), y: H - m.b + 18, 'text-anchor': 'middle', class: 'tick' }, xs.format ? xs.format(v) : String(v))));
    if (xs.title) svg.append(s('text', { x: m.l + pw / 2, y: H - 6, 'text-anchor': 'middle', class: 'axis-title' }, xs.title));
    (spec.refLines || []).forEach(r => { svg.append(s('line', { x1: m.l, x2: W - m.r, y1: Y(r.y), y2: Y(r.y), stroke: 'var(--axis)', 'stroke-width': 1 }), s('text', { x: W - m.r - 4, y: Y(r.y) - 5, 'text-anchor': 'end', class: 'tick' }, r.label)); });
    (spec.bands || []).forEach(b => { const up = b.hi.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`), dn = b.lo.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).reverse(); svg.append(s('polygon', { points: [...up, ...dn].join(' '), fill: b.color, opacity: b.opacity ?? 0.13 })); });
    const ends = [];
    (spec.series || []).forEach(sr => {
      const pts = sr.values.map((v, i) => [X(i), Y(v)]);
      const path = a => a.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
      const split = sr.progressive && cursor !== null ? clamp(Math.round(cursor), 0, pts.length - 1) : pts.length - 1;
      if (sr.progressive && cursor !== null && split < pts.length - 1) svg.append(s('path', { d: path(pts.slice(split)), fill: 'none', stroke: sr.color, 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.28 }));
      svg.append(s('path', { d: path(pts.slice(0, split + 1)), fill: 'none', stroke: sr.color, 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...(sr.dash ? { 'stroke-dasharray': sr.dash } : {}) }));
      const last = pts[split]; if (last && (sr.endDot !== false)) svg.append(s('circle', { cx: last[0], cy: last[1], r: 4, fill: sr.color, stroke: 'var(--chalk)', 'stroke-width': 2 }));
      if (last && spec.endLabels !== false) ends.push({ y: last[1], v: sr.values[split], x: last[0] });
    });
    ends.sort((a, b) => a.y - b.y); let prev = -99;
    ends.forEach(e => { if (e.y - prev >= 14) { svg.append(s('text', { x: W - m.r + 8, y: e.y + 4, class: 'tick', style: 'font-weight:650' }, fmtY(e.v))); prev = e.y; } });
    const guide = s('line', { y1: m.t, y2: m.t + ph, stroke: 'var(--axis)', 'stroke-width': 1, opacity: 0 });
    const hoverDots = s('g'); svg.append(guide, hoverDots);
    const ov = s('rect', { x: m.l, y: m.t, width: pw, height: ph, fill: 'transparent', tabindex: 0, role: 'application', 'aria-label': (spec.ariaLabel || '') + ' — ' + t('chart.keys'), style: 'cursor:crosshair; outline:none' });
    const show = i => {
      i = clamp(i, 0, n - 1); guide.setAttribute('x1', X(i)); guide.setAttribute('x2', X(i)); guide.setAttribute('opacity', 1); clear(hoverDots);
      const rows = [h('div', { class: 'tip-h' }, spec.tooltipX ? spec.tooltipX(i) : (xs.title ? xs.title + ' ' : '') + i)];
      (spec.series || []).forEach(sr => { if (sr.values[i] === undefined) return; hoverDots.append(s('circle', { cx: X(i), cy: Y(sr.values[i]), r: 4, fill: sr.color, stroke: 'var(--chalk)', 'stroke-width': 2 })); rows.push(h('div', { class: 'tip-r' }, h('i', { style: { borderColor: sr.color } }), h('span', null, sr.name), h('b', null, fmtD(sr.values[i])))); });
      (spec.bands || []).forEach(b => rows.push(h('div', { class: 'tip-r' }, h('i', { style: { borderColor: b.color, opacity: .5 } }), h('span', null, b.name), h('b', null, fmtD(b.lo[i]) + '–' + fmtD(b.hi[i])))));
      clear(tip).append(...rows); tip.classList.add('on'); placeTip(tip, stage, X(i), m.t + 4);
    };
    const hide = () => { guide.setAttribute('opacity', 0); clear(hoverDots); tip.classList.remove('on'); };
    ov.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(); show(Math.round(xmin + ((e.clientX - r.left - m.l) / pw) * (xmax - xmin))); });
    ov.addEventListener('pointerleave', hide); ov.addEventListener('blur', hide);
    let kb = 0; ov.addEventListener('focus', () => show(kb));
    ov.addEventListener('keydown', e => { if (e.key === 'ArrowRight') kb = Math.min(n - 1, kb + 1); else if (e.key === 'ArrowLeft') kb = Math.max(0, kb - 1); else return; e.preventDefault(); show(kb); });
    if (cursor !== null) { const cx = X(clamp(cursor, xmin, xmax)); svg.append(s('line', { x1: cx, x2: cx, y1: m.t, y2: m.t + ph, stroke: 'var(--text-2)', 'stroke-width': 1, opacity: .55 })); }
    svg.append(ov); stage.insertBefore(svg, tip);
  }
  draw();
  return { update(next) { spec = next; draw(); }, setCursor(c) { if (c !== cursor) { cursor = c; if (!table) draw(); } }, destroy() { ro.disconnect(); root.remove(); } };
}

// ——— Sütun grafiği (histogram / gruplu) ———
export function barChart(host, initial) {
  let spec = initial, table = false, width = 0;
  const legendSlot = h('div'), toggle = h('button', { class: 'btn ghost', type: 'button', 'aria-pressed': 'false', onClick: () => { table = !table; draw(); } });
  const stage = h('div', { class: 'chart-stage', style: { position: 'relative' } }), tip = makeTip(stage);
  const root = h('div', { class: 'chart' }, h('div', { class: 'chart-tools' }, legendSlot, toggle), stage); host.append(root);
  const ro = new ResizeObserver(() => { const w = Math.round(stage.clientWidth); if (w && w !== width) { width = w; draw(); } }); ro.observe(stage);
  function draw() {
    clear(stage); stage.append(tip); clear(legendSlot);
    const groups = spec.groups || [], cats = spec.categories || [];
    if (groups.length >= 2) legendSlot.append(legendEl(groups.map(g => ({ name: g.name, color: g.color }))));
    toggle.replaceChildren(icon(table ? 'chart' : 'table', 15), table ? t('chart.chartView') : t('chart.tableView'));
    if (!cats.length) return;
    const fmtY = spec.y?.format || (v => String(v)), fmtD = spec.y?.detailFormat || fmtY, ymax = spec.y?.max ?? Math.max(...groups.flatMap(g => g.values), 1e-9) * 1.1;
    if (table) { stage.append(tableEl(spec, [spec.x?.title || '', ...groups.map(g => g.name)], cats.map((c, i) => [c, ...groups.map(g => fmtD(g.values[i]))]))); return; }
    const W = Math.max(240, stage.clientWidth || 500), H = spec.height || 200, m = { l: 46, r: 12, t: 10, b: spec.x?.title ? 44 : 30 }, pw = W - m.l - m.r, ph = H - m.t - m.b, Y = v => m.t + (1 - v / ymax) * ph;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': spec.ariaLabel || '' });
    ticksFor(0, ymax, 4).forEach(v => svg.append(s('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: v === 0 ? 'var(--axis)' : 'var(--grid)' }), s('text', { x: m.l - 8, y: Y(v) + 4, 'text-anchor': 'end', class: 'tick' }, fmtY(v))));
    const slot = pw / cats.length, gap = 2, bw = Math.min(24, (slot - 4 - gap * (groups.length - 1)) / groups.length), every = Math.ceil(cats.length / Math.max(2, Math.floor(pw / 56)));
    cats.forEach((c, i) => {
      const cx = m.l + slot * (i + 0.5), total = bw * groups.length + gap * (groups.length - 1);
      if (i % every === 0) svg.append(s('text', { x: cx, y: H - m.b + 18, 'text-anchor': 'middle', class: 'tick' }, c));
      groups.forEach((g, gi) => {
        const v = g.values[i] ?? 0, x = cx - total / 2 + gi * (bw + gap), y = Y(v), hh = Math.max(0, m.t + ph - y), r = Math.min(4, bw / 2, hh);
        const bar = hh > 0 ? s('path', { d: `M${x} ${m.t + ph} V${y + r} Q${x} ${y} ${x + r} ${y} H${x + bw - r} Q${x + bw} ${y} ${x + bw} ${y + r} V${m.t + ph} Z`, fill: g.color }) : s('g');
        const hit = s('rect', { x: cx - slot / 2, y: m.t, width: slot, height: ph, fill: 'transparent' });
        const on = () => { clear(tip).append(h('div', { class: 'tip-h' }, (spec.x?.title ? spec.x.title + ': ' : '') + c), ...groups.map(g2 => h('div', { class: 'tip-r' }, h('i', { style: { borderColor: g2.color } }), h('span', null, g2.name), h('b', null, fmtD(g2.values[i] ?? 0))))); tip.classList.add('on'); placeTip(tip, stage, cx, y); bar.setAttribute('opacity', .8); };
        hit.addEventListener('pointermove', on); hit.addEventListener('pointerleave', () => { tip.classList.remove('on'); bar.removeAttribute('opacity'); });
        if (gi === 0) svg.append(hit); svg.append(bar);
      });
    });
    if (spec.x?.title) svg.append(s('text', { x: m.l + pw / 2, y: H - 6, 'text-anchor': 'middle', class: 'axis-title' }, spec.x.title));
    stage.insertBefore(svg, tip);
  }
  draw();
  return { update(next) { spec = next; draw(); }, destroy() { ro.disconnect(); root.remove(); } };
}

// ——— Orman grafiği (nokta + güven aralığı; satır başına bir tahmin) ———
// spec: { height?, ariaLabel, rows: [{ label, est, lo, hi, note?, base? }], ref?: { value, label }, x: { min, max, title, format, ticks }, detail?: v => text }
// Renk tek başına anlam taşımaz: temel analiz satırı (base) dolu elmas, diğerleri daire; her satırın değerleri ipucu ve tablo görünümünde yazılıdır.
export function forestChart(host, initial) {
  let spec = initial, table = false, width = 0, kb = 0;
  const toggle = h('button', { class: 'btn ghost', type: 'button', 'aria-pressed': 'false', onClick: () => { table = !table; draw(); } });
  const stage = h('div', { class: 'chart-stage', style: { position: 'relative' } }), tip = makeTip(stage);
  const root = h('div', { class: 'chart' }, h('div', { class: 'chart-tools' }, h('div'), toggle), stage); host.append(root);
  const ro = new ResizeObserver(() => { const w = Math.round(stage.clientWidth); if (w && w !== width) { width = w; draw(); } }); ro.observe(stage);
  function draw() {
    clear(stage); stage.append(tip);
    toggle.replaceChildren(icon(table ? 'chart' : 'table', 15), table ? t('chart.chartView') : t('chart.tableView')); toggle.setAttribute('aria-pressed', String(table));
    const rows = spec.rows || []; if (!rows.length) return;
    const fmt = spec.x?.format || (v => String(v)), fd = spec.detail || (r => `${fmt(r.est)} [${fmt(r.lo)}; ${fmt(r.hi)}]`);
    if (table) { stage.append(tableEl(spec, [spec.labelTitle || '', spec.x?.title || '', t('chart.interval')], rows.map(r => [r.label, fmt(r.est), `[${fmt(r.lo)}; ${fmt(r.hi)}]`]))); return; }
    const W = Math.max(260, stage.clientWidth || 600), narrow = W < 520, rowH = 26, H = rows.length * rowH + 52, m = { l: narrow ? Math.round(W * 0.4) : Math.min(330, Math.round(W * 0.4)), r: 14, t: 8, b: 40 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b, lo = spec.x?.min ?? Math.min(...rows.map(r => r.lo)), hi = spec.x?.max ?? Math.max(...rows.map(r => r.hi)), X = v => m.l + ((v - lo) / (hi - lo || 1)) * pw, Yr = i => m.t + rowH * (i + 0.5);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': spec.ariaLabel || '' });
    (spec.x?.ticks || ticksFor(lo, hi, Math.max(3, Math.floor(pw / 80)))).forEach(v => svg.append(s('line', { x1: X(v), x2: X(v), y1: m.t, y2: m.t + ph, stroke: 'var(--grid)', 'stroke-width': 1 }), s('text', { x: X(v), y: H - m.b + 16, 'text-anchor': 'middle', class: 'tick' }, fmt(v))));
    svg.append(s('line', { x1: m.l, x2: W - m.r, y1: m.t + ph, y2: m.t + ph, stroke: 'var(--axis)' }));
    if (spec.x?.title) svg.append(s('text', { x: m.l + pw / 2, y: H - 6, 'text-anchor': 'middle', class: 'axis-title' }, spec.x.title));
    if (spec.ref && spec.ref.value >= lo && spec.ref.value <= hi) svg.append(s('line', { x1: X(spec.ref.value), x2: X(spec.ref.value), y1: m.t, y2: m.t + ph, stroke: 'var(--text-2)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }));
    const maxChars = Math.max(8, Math.floor((m.l - 12) / 6.6)), sel = s('rect', { x: 0, width: W, height: rowH, fill: 'var(--brand-2)', opacity: 0, 'pointer-events': 'none' }); svg.append(sel);
    rows.forEach((r, i) => {
      const y = Yr(i), lab = r.label.length > maxChars ? r.label.slice(0, maxChars - 1) + '…' : r.label;
      svg.append(s('text', { x: m.l - 10, y: y + 4, 'text-anchor': 'end', class: 'tick', style: r.base ? 'font-weight:700' : '' }, lab));
      svg.append(s('line', { x1: X(Math.max(lo, r.lo)), x2: X(Math.min(hi, r.hi)), y1: y, y2: y, stroke: r.base ? 'var(--s1)' : 'var(--s2)', 'stroke-width': 2, 'stroke-linecap': 'round' }));
      svg.append(r.base ? s('path', { d: `M${X(r.est)} ${y - 6} l6 6 l-6 6 l-6 -6 z`, fill: 'var(--s1)', stroke: 'var(--chalk)', 'stroke-width': 2 }) : s('circle', { cx: X(r.est), cy: y, r: 4, fill: 'var(--s2)', stroke: 'var(--chalk)', 'stroke-width': 2 }));
    });
    const show = i => {
      i = clamp(i, 0, rows.length - 1); kb = i; sel.setAttribute('y', Yr(i) - rowH / 2); sel.setAttribute('opacity', 0.09);
      clear(tip).append(h('div', { class: 'tip-h' }, rows[i].label), h('div', { class: 'tip-r' }, h('span', null, spec.x?.title || ''), h('b', null, fd(rows[i]))), ...(rows[i].note ? [h('div', { class: 'tip-r' }, h('span', null, rows[i].note))] : []));
      tip.classList.add('on'); placeTip(tip, stage, X(rows[i].est), Yr(i) - 4);
    };
    const hide = () => { sel.setAttribute('opacity', 0); tip.classList.remove('on'); };
    const ov = s('rect', { x: 0, y: m.t, width: W, height: ph, fill: 'transparent', tabindex: 0, role: 'application', 'aria-label': (spec.ariaLabel || '') + ' — ' + t('chart.keysRows'), style: 'cursor:crosshair; outline:none' });
    ov.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(); show(Math.floor((e.clientY - r.top - m.t) / rowH)); });
    ov.addEventListener('pointerleave', hide); ov.addEventListener('blur', hide); ov.addEventListener('focus', () => show(kb));
    ov.addEventListener('keydown', e => { if (e.key === 'ArrowDown') kb = Math.min(rows.length - 1, kb + 1); else if (e.key === 'ArrowUp') kb = Math.max(0, kb - 1); else return; e.preventDefault(); show(kb); });
    svg.append(ov); stage.insertBefore(svg, tip);
  }
  draw();
  return { update(next) { spec = next; draw(); }, destroy() { ro.disconnect(); root.remove(); } };
}
