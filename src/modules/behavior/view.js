// NEXUS Behavior arayüzü.
// Bu ekran YENİ VERİ ÜRETMEZ ve sınıflama yapmaz: yüklenen (filtrelenmiş) satırlardan betimleyici özetler hesaplar ve gösterir.
// Veri yoksa hiçbir örnek sonuç gösterilmez. Katılımcı kodları listelenmez; örüntüler yalnızca toplulaştırılmış sayılardır.
import { h, download, clear } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { int, num, signed } from '../../ui/format.js';
import { t, getLang } from '../../app/i18n.js';
import './strings.js';
import '../research/strings.js';
import { lineChart, barChart, forestChart, heatmapChart, boxChart, ticksFor } from '../../ui/charts.js';
import { DECISION_ORDER, filterList, filterOptions, activeFilterCount } from '../../core/io/summary.js';
import { buildBehaviorExport, scenarioCsv, LEVELS, RT_BINS, CONTRASTS } from '../../core/behavior/analyze.js';
import { getController } from '../research/controller.js';
import { S } from '../research/state.js';
import { BV, UI, ensure, keyOf, setListener } from './controller.js';
import { tabs } from '../../ui/tabs.js';

const pc = (v, d = 1) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : getLang() === 'tr' ? '%' + num(v * 100, d) : num(v * 100, d) + '%');
const pp = (v, d = 1) => signed(v * 100, d);
const sec = (ms, d = 1) => num(ms / 1000, d);
const cond = k => t('beh.cond', { k });
const pStr = p => (!Number.isFinite(p) ? '—' : p < 0.001 ? '< ' + num(0.001, 3) : '= ' + num(p, 3));
const decName = d => t('res.dec.' + d);
const DEC_COLOR = { public_defend: 'var(--s1)', silent: 'var(--s2)', report: 'var(--s3)', private_support: 'var(--s4)', support_aggressor: 'var(--s5)' };
const ids = new WeakMap(); let idSeq = 0; const oid = o => (o && typeof o === 'object' ? (ids.get(o) || (ids.set(o, ++idSeq), idSeq)) : String(o));

export function mount(host, { store }) {
  if (!document.getElementById('res-css')) document.head.append(h('link', { id: 'res-css', rel: 'stylesheet', href: new URL('../research/research.css', import.meta.url).href }));
  if (!document.getElementById('beh-css')) document.head.append(h('link', { id: 'beh-css', rel: 'stylesheet', href: new URL('./behavior.css', import.meta.url).href }));
  const rctl = getController(store), root = h('div', { class: 'view beh view-enter' }), statusHost = h('div'), body = h('div', { class: 'beh-body' });
  root.append(h('header', { class: 'res-head' }, h('h1', null, t('beh.title')), h('p', { class: 'lead' }, t('beh.lead')), h('p', { class: 'rule' }, icon('behavior', 17), h('span', null, t('beh.rule')))), statusHost, body);
  host.append(root);
  let destroyed = false, cur = { key: null, destroy: null, refresh: null };
  const put = (key, build) => { if (cur.key === key) return; cur.destroy?.(); const r = build(); cur = { key, destroy: r.destroy || null, refresh: r.refresh || null }; body.replaceChildren(r.node || r); };
  const message = (text, cls = '') => h('div', { class: ['banner', cls], role: cls === 'err' ? 'alert' : 'status' }, icon('info', 17), h('div', null, text));

  const emptyState = () => h('section', { class: 'card beh-empty', 'aria-labelledby': 'beh-e-h' }, icon('behavior', 34), h('h2', { id: 'beh-e-h' }, t('beh.empty.title')), h('p', { class: 'note-s' }, t('beh.empty.body')),
    h('div', { class: 'will' }, h('b', null, t('beh.empty.will')), h('ul', null, ...[1, 2, 3, 4, 5, 6].map(i => h('li', null, icon('table', 15), t('beh.empty.w' + i))))), h('a', { class: 'btn primary', href: '#/research' }, icon('research', 16), t('beh.empty.cta')));

  // ——— Filtreler (Araştırma Merkezi ile ortak) ———
  function filtersCard(ds, an) {
    const o = filterOptions(ds.rows), f = S.filters, hasOrder = ds.rows.some(r => r.order_no !== undefined), after = fn => { fn(); render(); };
    const grp = (label, vals, lab, optKey) => (vals.length < 2 ? null : h('div', { class: 'fgroup', role: 'group', 'aria-label': label }, h('span', { class: 'flabel' }, label),
      h('div', { class: 'chips' }, ...vals.map(v => h('button', { class: 'fchip', type: 'button', 'aria-pressed': String(f[optKey].includes(v)), 'data-fid': `f-${optKey}-${v}`, onClick: () => after(() => rctl.toggleFilter(optKey, v)) }, lab(v))))));
    const half = hasOrder ? h('div', { class: 'fgroup', role: 'group', 'aria-label': t('res.flt.half') }, h('span', { class: 'flabel' }, t('res.flt.half')),
      h('div', { class: 'seg' }, ...['all', 'first', 'second'].map(v => h('button', { type: 'button', 'aria-pressed': String(f.half === v), 'data-fid': 'f-half-' + v, onClick: () => after(() => rctl.setHalf(v)) }, t('res.flt.' + v))))) : null;
    const n = activeFilterCount(f);
    return h('section', { class: 'card filters', 'aria-label': t('beh.aria.filters') }, h('div', { class: 'flt-top' }, h('h2', null, icon('filter', 17), t('res.flt.title')), n ? h('button', { class: 'btn ghost', type: 'button', 'data-fid': 'f-clear', onClick: () => after(() => rctl.clearFilters()) }, icon('close', 15), t('res.flt.clear')) : null),
      h('div', { class: 'frow' }, grp(t('res.flt.grade'), o.grade, v => t('res.flt.gradeN', { g: v }), 'grade'), grp(t('res.flt.device'), o.device, v => (t('res.flt.' + v) === 'res.flt.' + v ? v : t('res.flt.' + v)), 'device'), grp(t('res.flt.site'), o.site, v => String(v), 'site'), grp(t('res.flt.group'), o.optionGroup, v => String(v), 'optionGroup'), half),
      h('p', { class: 'note-s' }, t('beh.flt.hint')));
  }

  // ——— Durum şeridi ———
  function renderStatus() {
    const { dataset: ds, analysis: an } = store.get(); clear(statusHost); if (!ds) return;
    const sc = an?.scoped, flt = filterList(an?.filters || {}), r = BV.result, line = [];
    if (r) line.push(h('span', null, t('beh.scope', { a: int(r.n.decisions), b: int(r.n.participants) })), h('span', null, flt.length ? t('beh.scope.filtered', { f: flt.join(' · ') }) : t('beh.scope.all')));
    else if (sc) line.push(h('span', null, t('beh.scope', { a: int(sc.decisions), b: int(sc.participants) })));
    if (BV.computing || an?.status === 'running' || JSON.stringify(S.filters) !== JSON.stringify(an?.filters || S.filters)) line.push(h('span', { class: 'busy', 'data-state': 'updating' }, h('i', { class: 'spin', 'aria-hidden': 'true' }), t(r ? 'beh.updating' : 'beh.computing')));
    statusHost.append(h('div', { class: 'beh-status', 'aria-live': 'polite' }, h('div', { class: 'line' }, ...line)));
  }

  // ——— Sonuç ekranı ———
  function results(ds, an) {
    let dead = false; const r = BV.result, cardCharts = {}, paints = {}, resultKey = BV.resultKey;
    let painting = null;
    const chartHost = (_name, build) => { const el = h('div', { class: 'chart-host' }), owner = painting; queueMicrotask(() => { if (!dead) (cardCharts[owner] ||= []).push(build(el)); }); return el; };
    const seg = (items, value, onPick, label) => h('div', { class: 'seg', role: 'group', 'aria-label': label }, ...items.map(([v, text, act]) => h('button', { type: 'button', 'aria-pressed': String(value === v), 'data-act': act, onClick: () => { onPick(v); } }, text)));
    const card = (name, title, id, build, cls = '') => {
      const sec0 = h('section', { class: ['card rc', cls], 'aria-labelledby': id, 'data-card': name }, h('h2', { id }, title)), slot = h('div', { class: 'beh-slot' }); sec0.append(slot);
      paints[name] = () => { (cardCharts[name] || []).forEach(c => c.destroy?.()); cardCharts[name] = []; painting = name; try { slot.replaceChildren(...[].concat(build()).filter(Boolean)); } finally { painting = null; } };
      return sec0;
    };
    const repaint = name => paints[name]?.();
    const banners = [ds.testMode ? h('div', { class: 'banner test', role: 'note' }, icon('experiment', 17), h('div', null, t('beh.test'))) : null, !ds.testMode && ds.channel !== 'real_field' && ds.channel !== 'unverified' ? h('div', { class: 'banner', role: 'note' }, icon('info', 17), h('div', null, t('beh.unverified'))) : null].filter(Boolean);
    const cat = r.categories, vis = r.visibility, rt = r.rt, sc = r.scenarios, pat = r.patterns;

    // ——— Kutucuklar ———
    const tile = (label, value, hint, field) => h('div', { class: 'stat', 'data-tile': field }, h('div', { class: 'stat-v sm' }, value), h('div', { class: 'stat-l' }, label), hint ? h('div', { class: 'stat-h' }, hint) : null);
    const gapNow = () => vis.available ? vis.contrasts[UI.contrast] : null;
    const tilesEl = h('section', { class: 'beh-tiles', 'aria-label': t('beh.title') });
    const paintTiles = () => {
      const g = gapNow(), ok = g && g.status === 'ok';
      const o = vis.available ? vis.overall : null;
      tilesEl.replaceChildren(
        tile(t('beh.t.dec'), int(r.n.decisions), t('beh.t.decH', { b: int(r.n.participants) }), 'dec'),
        tile(t('beh.t.pd'), o && o.p !== null ? pc(o.p) : '—', o && o.p !== null ? (o.lo === null ? `n = ${int(o.n)}` : t('beh.t.pdH', { a: pc(o.lo), b: pc(o.hi) })) : t('beh.vis.none'), 'pd'),
        tile(t('beh.t.gap'), ok ? t('beh.t.gapV', { v: pp(g.pooled.diff) }) : '—', ok ? t('beh.t.gapH', { c: t('beh.vis.' + UI.contrast), a: g.pooled.lo === null ? '—' : pp(g.pooled.lo), b: g.pooled.hi === null ? '—' : pp(g.pooled.hi) }) : vis.available ? t('beh.vis.insufficient') : t('beh.vis.none'), 'gap'),
        tile(t('beh.t.rt'), rt.available ? t('beh.t.rtV', { v: sec(rt.overall.median) }) : '—', rt.available ? t('beh.t.rtH', { a: sec(rt.overall.q1), b: sec(rt.overall.q3) }) : t('beh.rt.none'), 'rt'),
        tile(t('beh.t.sc'), sc.available && sc.min ? `${pc(sc.min.p, 0)} – ${pc(sc.max.p, 0)}` : '—', sc.available && sc.min ? t('beh.t.scH', { a: sc.min.id, b: sc.max.id }) : t('beh.sc.none'), 'sc'));
    };

    // ——— Karar kategorileri ———
    const catCard = card('cat', t('beh.cat.title'), 'beh-cat', () => {
      if (!cat.available) return [h('p', { class: 'note-s', 'data-state': 'none' }, t('beh.cat.none'))];
      const rows = cat.overall.map(d => ({ label: decName(d.decision), est: d.p, lo: d.lo ?? d.p, hi: d.hi ?? d.p, note: `n = ${int(d.k)}` })), hi = Math.min(1, Math.max(...rows.map(x => x.hi)) * 1.12);
      const grpKey = { grade: 'byGrade', device: 'byDevice', site: 'bySite' }[UI.catGroup], list = cat[grpKey] || [];
      const lab = v => (UI.catGroup === 'grade' ? t('beh.cat.gradeN', { g: v }) : String(v));
      return [h('p', { class: 'note-s' }, t('beh.cat.note')), cat.excluded ? h('p', { class: 'note-s', 'data-field': 'cat-excluded' }, t('beh.cat.excluded', { n: int(cat.excluded) })) : null,
        chartHost('cat', el => forestChart(el, { ariaLabel: t('beh.cat.aria'), labelTitle: t('beh.cat.label'), rows, x: { min: 0, max: hi, title: t('beh.cat.x'), format: v => pc(v, 0), tableFormat: v => pc(v, 1) }, detail: x => `${pc(x.est)} [${pc(x.lo)}; ${pc(x.hi)}]` })),
        h('div', { class: 'beh-sub' }, h('b', null, t('beh.cat.by')), seg([['grade', t('beh.cat.grade'), 'cat-grade'], ['device', t('beh.cat.device'), 'cat-device'], ['site', t('beh.cat.site'), 'cat-site']], UI.catGroup, v => { UI.catGroup = v; repaint('cat'); }, t('beh.cat.by'))),
        list.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'data', 'data-table': 'cat-group' }, h('thead', null, h('tr', null, h('th', { class: 'left' }, t('beh.cat.label')), ...list.map(g => h('th', { 'data-group': String(g.value) }, lab(g.value))))),
          h('tbody', null, ...DECISION_ORDER.map(d => h('tr', { 'data-dec': d }, h('th', { class: 'left', scope: 'row' }, decName(d)), ...list.map(g => h('td', null, pc(g.shares[d]))))),
            h('tr', { 'data-row': 'n' }, h('th', { class: 'left', scope: 'row' }, t('beh.cat.colN')), ...list.map(g => h('td', null, int(g.n)))), h('tr', { 'data-row': 'participants' }, h('th', { class: 'left', scope: 'row' }, t('beh.cat.colP')), ...list.map(g => h('td', null, int(g.participants)))))))
          : h('p', { class: 'note-s' }, t('beh.cat.noGroup'))];
    });

    // ——— Görünürlük farkı ———
    const visCard = card('vis', t('beh.vis.title'), 'beh-vis', () => {
      if (!vis.available) return [h('p', { class: 'note-s', 'data-state': 'none' }, t('beh.vis.none'))];
      const g = vis.contrasts[UI.contrast], cl = c => (c.length > 1 ? `${cond(c[0])}–${cond(c[c.length - 1])}`.replace('/4–', '–') : cond(c[0]));
      const out = [h('p', { class: 'note-s' }, t('beh.vis.def')), seg([['extreme', t('beh.vis.extreme'), 'vis-extreme'], ['band', t('beh.vis.band'), 'vis-band']], UI.contrast, v => { UI.contrast = v; repaint('vis'); paintTiles(); }, t('beh.vis.pick'))];
      if (g.status !== 'ok') { out.push(h('p', { class: 'note-s', 'data-state': 'insufficient' }, t('beh.vis.insufficient'))); }
      else {
        const p = g.pooled; out.push(h('p', { class: 'beh-big', 'data-field': 'gap' }, t('beh.vis.sentence', { h: cl(g.high), l: cl(g.low), ph: pc(p.pHigh), pl: pc(p.pLow), d: pp(p.diff), lo: p.lo === null ? '—' : pp(p.lo), hi: p.hi === null ? '—' : pp(p.hi) })), p.se === null ? h('p', { class: 'note-s' }, t('beh.vis.noci')) : null);
      }
      out.push(h('p', { class: 'note-s' }, t('beh.vis.causal')));
      // dozlu: koşula göre oran
      const ok = vis.dose.filter(d => d.p !== null);
      out.push(h('h3', null, t('beh.vis.doseTitle')), chartHost('vis-dose', el => lineChart(el, { height: 230, ariaLabel: t('beh.vis.doseAria'), endLabels: false, series: [{ name: t('beh.vis.doseY'), color: 'var(--s1)', values: vis.dose.map(d => d.p ?? 0) }],
        bands: vis.dose.every(d => d.lo !== null) ? [{ name: t('beh.vis.doseBand'), color: 'var(--s1)', lo: vis.dose.map(d => d.lo), hi: vis.dose.map(d => d.hi) }] : [], x: { min: 0, max: 4, ticks: [0, 1, 2, 3, 4], title: t('beh.vis.doseX'), format: v => cond(v) }, y: { min: 0, max: Math.min(1, Math.max(0.1, niceCeil(Math.max(...ok.map(d => d.hi ?? d.p)) * 1.08, 0.1))), format: v => pc(v, 0), detailFormat: v => pc(v) } })));
      // katılımcı düzeyi
      const pa = g.status === 'ok' ? g.participant : null;
      if (pa && pa.m >= 1) {
        const lbls = pa.hist.counts.map((_, i) => `${num(pa.hist.edges[i], 1)}…${num(pa.hist.edges[i + 1], 1)}`), tot = pa.m;
        out.push(h('h3', null, t('beh.vis.partTitle')),
          h('p', { class: 'note-s', 'data-field': 'part' }, t('beh.vis.partText', { m: signed(pa.mean, 3), lo: pa.boot ? signed(pa.boot.lo, 3) : '—', hi: pa.boot ? signed(pa.boot.hi, 3) : '—', B: int(r.settings.B), seed: r.settings.seed, pos: int(pa.positive), pp: num((pa.positive / tot) * 100, 1), zero: int(pa.zero), pz: num((pa.zero / tot) * 100, 1), neg: int(pa.negative), pn: num((pa.negative / tot) * 100, 1) })),
          pa.skipped ? h('p', { class: 'note-s' }, t('beh.vis.partSkip', { n: int(pa.skipped) })) : null,
          chartHost('vis-part', el => barChart(el, { height: 200, ariaLabel: t('beh.vis.partAria'), categories: lbls, x: { title: t('beh.vis.partX') }, y: { format: v => int(v) }, groups: [{ name: t('beh.vis.partY'), color: 'var(--s1)', values: pa.hist.counts }] })),
          h('p', { class: 'note-s' }, t('beh.vis.partNote')));
      }
      // görünmez destek payı
      out.push(h('h3', null, t('beh.vis.hidTitle')), h('p', { class: 'note-s' }, t('beh.vis.hidDef')));
      if (!vis.hidden) out.push(h('p', { class: 'note-s', 'data-state': 'none' }, t('beh.vis.hidNone')));
      else {
        const hr = [{ ...vis.hidden.overall, label: t('beh.vis.hidAll') }, ...vis.hidden.byCondition.map(c => ({ ...c, label: cond(c.level) }))].filter(x => x.n > 0).map(x => ({ label: x.label, est: x.p, lo: x.lo ?? x.p, hi: x.hi ?? x.p, note: t('beh.vis.hidDetail', { n: int(x.n) }), base: x.label === t('beh.vis.hidAll') }));
        out.push(chartHost('vis-hid', el => forestChart(el, { ariaLabel: t('beh.vis.hidAria'), labelTitle: t('beh.cat.colGroup'), rows: hr, x: { min: 0, max: Math.min(1, Math.max(...hr.map(x => x.hi)) * 1.1), title: t('beh.vis.hidX'), format: v => pc(v, 0), tableFormat: v => pc(v, 1) }, detail: x => `${pc(x.est)} [${pc(x.lo)}; ${pc(x.hi)}]` })));
      }
      return out;
    });

    // ——— Karar süreleri ———
    const rtCard = card('rt', t('beh.rt.title'), 'beh-rt', () => {
      if (!rt.available) return [h('p', { class: 'note-s', 'data-state': 'none' }, t('beh.rt.none'))];
      const o = rt.overall, f = rt.flags, edges = rt.hist.edges, binLabels = rt.hist.counts.map((_, i) => num(edges[i] / 1000, 1));
      const boxRows = UI.rtGroup === 'cond' ? rt.byCondition.map(c => ({ ...c, label: cond(c.level), color: 'var(--s1)' })) : (rt.byDecision || []).map(d => ({ ...d, label: decName(d.decision), color: DEC_COLOR[d.decision] }));
      const out = [h('p', { class: 'note-s', 'data-field': 'rt-sum' }, t('beh.rt.sum', { m: sec(o.median, 2), a: sec(o.q1, 2), b: sec(o.q3, 2), p5: sec(o.p5, 2), p95: sec(o.p95, 2), n: int(o.n), pm: sec(rt.participantMedian.median, 2) })), h('p', { class: 'note-s', 'data-field': 'rt-flags' }, t('beh.rt.flags', { a: int(f.missing), b: int(f.fast), c: int(f.long) })),
        h('h3', null, t('beh.rt.histTitle')), chartHost('rt-hist', el => barChart(el, { height: 210, ariaLabel: t('beh.rt.histAria'), categories: binLabels, x: { title: t('beh.rt.histX') }, y: { format: v => int(v) }, groups: [{ name: t('beh.rt.histY'), color: 'var(--s1)', values: rt.hist.counts }] })),
        h('h3', null, t('beh.rt.boxTitle')), (rt.byDecision ? seg([['cond', t('beh.rt.byCond'), 'rt-cond'], ['dec', t('beh.rt.byDec'), 'rt-dec']], UI.rtGroup, v => { UI.rtGroup = v; repaint('rt'); }, t('beh.rt.boxTitle')) : null),
        chartHost('rt-box', el => boxChart(el, { ariaLabel: t('beh.rt.boxAria'), labelTitle: t('beh.cat.label'), rows: boxRows.map(x => ({ ...x, n: x.n, p5: x.p5 / 1000, q1: x.q1 / 1000, median: x.median / 1000, q3: x.q3 / 1000, p95: x.p95 / 1000 })), x: { title: t('beh.rt.boxX'), format: v => num(v, 1), tableFormat: v => num(v, 2) } })),
        h('h3', null, t('beh.rt.orderTitle'))];
      if (!rt.byOrder) out.push(h('p', { class: 'note-s', 'data-state': 'none' }, t('beh.rt.noOrder')));
      else {
        const bo = rt.byOrder.filter(x => x.rt.n > 0), maxSec = Math.max(...bo.map(x => x.rt.q3 / 1000)) * 1.08, pds = rt.byOrder.filter(x => x.pd !== null);
        out.push(chartHost('rt-order', el => lineChart(el, { height: 240, ariaLabel: t('beh.rt.orderAria'), endLabels: false, series: [{ name: t('beh.rt.orderMed'), color: 'var(--s3)', values: bo.map(x => x.rt.median / 1000) }], bands: [{ name: t('beh.rt.orderBand'), color: 'var(--s3)', lo: bo.map(x => x.rt.q1 / 1000), hi: bo.map(x => x.rt.q3 / 1000) }],
          x: { min: 0, max: bo.length - 1, ticks: ticksFor(0, bo.length - 1, 7).filter(v => Number.isInteger(v)), title: t('beh.rt.orderX'), format: i => String(bo[Math.round(i)]?.order ?? i) }, y: { min: 0, max: niceCeil(maxSec, 5), format: v => num(v, 0), detailFormat: v => num(v, 2) } })),
        pds.length ? chartHost('rt-pd', el => lineChart(el, { height: 200, ariaLabel: t('beh.rt.pdOrderAria'), endLabels: false, series: [{ name: t('beh.rt.pdOrder'), color: 'var(--s1)', values: pds.map(x => x.pd) }],
          x: { min: 0, max: pds.length - 1, ticks: ticksFor(0, pds.length - 1, 7).filter(v => Number.isInteger(v)), title: t('beh.rt.orderX'), format: i => String(pds[Math.round(i)]?.order ?? i) }, y: { min: 0, max: Math.min(1, niceCeil(Math.max(...pds.map(x => x.pd)) * 1.15, 0.1)), format: v => pc(v, 0), detailFormat: v => pc(v) } })) : null);
      }
      return out;
    });

    // ——— Senaryo dağılımları ———
    const scCard = card('sc', t('beh.sc.title'), 'beh-sc', () => {
      if (!sc.available) return [h('p', { class: 'note-s', 'data-state': 'none' }, t('beh.sc.none'))];
      const het = sc.heterogeneity; let hetEl;
      if (het.status === 'ok') hetEl = h('p', { class: 'beh-big sm', 'data-field': 'het', 'data-status': 'ok' }, t('beh.sc.het', { df: het.df, df2: het.df2, F: num(het.F, 2), p: pStr(het.p), chi: num(het.chi2, 2), pc: pStr(het.pChi2) }));
      else hetEl = h('p', { class: 'note-s', 'data-field': 'het', 'data-status': het.status }, het.reason === 'few_scenarios' ? t('beh.sc.hetFew') : het.reason === 'small_cell' ? t('beh.sc.hetSmall', { n: het.minN, m: 5 }) : het.reason === 'few_participants' ? t('beh.sc.hetPart', { g: het.G, df: het.df }) : t('beh.sc.hetUnstable'));
      const list = [...sc.list]; if (UI.scSort === 'desc') list.sort((a, b) => b.pd.p - a.pd.p); else if (UI.scSort === 'asc') list.sort((a, b) => a.pd.p - b.pd.p);
      const rows = list.map(s => ({ label: s.id, est: s.pd.p, lo: s.pd.lo ?? s.pd.p, hi: s.pd.hi ?? s.pd.p, note: t('beh.sc.detail', { n: int(s.n), k: int(s.pd.k) }) })), all = sc.list.reduce((a, s) => a + s.pd.k, 0) / sc.list.reduce((a, s) => a + s.pd.n, 0);
      return [hetEl, h('p', { class: 'note-s' }, t('beh.sc.hetNote')), h('p', { class: 'note-s', 'data-field': 'sc-range' }, t('beh.sc.range', { a: sc.min.id, pa: num(sc.min.p * 100, 1), b: sc.max.id, pb: num(sc.max.p * 100, 1), n: int(sc.min.n) })),
        h('div', { class: 'beh-sub' }, h('b', null, t('beh.sc.sort')), seg([['id', t('beh.sc.sortId'), 'sc-id'], ['desc', t('beh.sc.sortDesc'), 'sc-desc'], ['asc', t('beh.sc.sortAsc'), 'sc-asc']], UI.scSort, v => { UI.scSort = v; repaint('sc'); repaint('heat'); }, t('beh.sc.sort'))),
        chartHost('sc', el => forestChart(el, { ariaLabel: t('beh.sc.aria'), labelTitle: t('beh.sc.labelTitle'), rows, ref: { value: all, label: t('beh.sc.ref') }, x: { min: 0, max: Math.min(1, Math.max(...rows.map(x => x.hi)) * 1.08), title: t('beh.sc.x'), format: v => pc(v, 0), tableFormat: v => pc(v, 1) }, detail: x => `${pc(x.est)} [${pc(x.lo)}; ${pc(x.hi)}]` }))];
    });

    // ——— Isı haritaları ———
    const heatCard = card('heat', t('beh.heat.title'), 'beh-heat', () => {
      const tabs = seg([['scenario', t('beh.heat.scenario'), 'heat-scenario'], ['decision', t('beh.heat.decision'), 'heat-decision'], ['transition', t('beh.heat.transition'), 'heat-transition']], UI.heat, v => { UI.heat = v; repaint('heat'); }, t('beh.heat.title'));
      const lg = { lo: t('beh.heat.lo'), hi: t('beh.heat.hi') };
      if (UI.heat === 'scenario') {
        if (!sc.available) return [tabs, h('p', { class: 'note-s', 'data-state': 'none' }, t('beh.sc.none'))];
        const order = sc.list.map((s, i) => ({ s, i })); if (UI.scSort === 'desc') order.sort((a, b) => b.s.pd.p - a.s.pd.p); else if (UI.scSort === 'asc') order.sort((a, b) => a.s.pd.p - b.s.pd.p);
        const rows = order.map(({ s, i }) => ({ label: s.id, cells: sc.matrix[i].map(c => ({ v: c.p, text: c.p === null ? '—' : pc(c.p, 0), tip: [[t('beh.heat.tipN'), int(c.n)], [t('beh.heat.tipK'), int(c.k)], [t('beh.t.pd'), pc(c.p)]] })) }));
        return [tabs, h('p', { class: 'note-s', 'data-field': 'heat-note' }, t('beh.heat.sNote')), chartHost('heat', el => heatmapChart(el, { ariaLabel: t('beh.heat.sAria'), rows, cols: LEVELS.map(cond), rowTitle: t('beh.heat.rowS'), colTitle: t('beh.heat.colS'), legend: lg }))];
      }
      if (UI.heat === 'decision') {
        if (!cat.available) return [tabs, h('p', { class: 'note-s', 'data-state': 'none' }, t('beh.heat.noDec'))];
        const rows = DECISION_ORDER.map(d => ({ label: decName(d), cells: cat.byCondition.map(c => { const x = c.decisions[d]; return { v: x.p, text: x.p === null ? '—' : pc(x.p, 1), tip: [[t('beh.heat.tipN'), int(x.n)], [t('beh.heat.tipK'), int(x.k)], [t('beh.cat.x'), pc(x.p)]] }; }) }));
        return [tabs, h('p', { class: 'note-s', 'data-field': 'heat-note' }, t('beh.heat.dNote')), chartHost('heat', el => heatmapChart(el, { ariaLabel: t('beh.heat.dAria'), rows, cols: LEVELS.map(cond), rowTitle: t('beh.heat.rowD'), colTitle: t('beh.heat.colS'), legend: lg }))];
      }
      const tr = pat.available ? pat.transitions : null;
      if (!tr) return [tabs, h('p', { class: 'note-s', 'data-state': 'none' }, t('beh.heat.noTrans'))];
      const rows = DECISION_ORDER.map((d, i) => ({ label: decName(d), cells: DECISION_ORDER.map((_, j) => ({ v: tr.rows[i][j], text: tr.rows[i][j] === null ? '—' : pc(tr.rows[i][j], 0), tip: [[t('beh.heat.tipCount'), int(tr.counts[i][j])], [t('beh.cat.x'), pc(tr.rows[i][j])]] })) }));
      return [tabs, h('p', { class: 'note-s', 'data-field': 'heat-note' }, t('beh.heat.tNote')), h('p', { class: 'beh-big sm', 'data-field': 'repeat' }, t('beh.heat.repeat', { r: pc(tr.repeat), e: pc(tr.expected), n: int(tr.N) })),
        chartHost('heat', el => heatmapChart(el, { ariaLabel: t('beh.heat.tAria'), rows, cols: DECISION_ORDER.map(decName), rowTitle: t('beh.heat.rowT'), colTitle: t('beh.heat.colT'), legend: lg, rowH: 34 }))];
    });

    // ——— Davranış örüntüleri ———
    const patCard = card('pat', t('beh.pat.title'), 'beh-pat', () => {
      if (!pat.available) return [h('p', { class: 'note-s', 'data-state': 'none' }, t('beh.pat.none'))];
      const keys = [...DECISION_ORDER, 'mixed'], e = pat.entropy;
      return [h('h3', null, t('beh.pat.domTitle')), h('p', { class: 'note-s' }, t('beh.pat.domNote')),
        chartHost('pat-dom', el => barChart(el, { height: 210, ariaLabel: t('beh.pat.domAria'), categories: keys.map(k => (k === 'mixed' ? t('beh.pat.mixed') : decName(k))), y: { format: v => int(v) }, groups: [{ name: t('beh.pat.domY'), color: 'var(--s1)', values: keys.map(k => pat.dominant[k]) }] })),
        h('h3', null, t('beh.pat.entTitle')), h('p', { class: 'note-s', 'data-field': 'ent' }, t('beh.pat.entNote', { m: num(e.maxBits, 2), med: num(e.median, 2), a: num(e.q1, 2), b: num(e.q3, 2) })),
        chartHost('pat-ent', el => barChart(el, { height: 200, ariaLabel: t('beh.pat.entAria'), categories: e.hist.counts.map((_, i) => `${num(e.hist.edges[i], 1)}…${num(e.hist.edges[i + 1], 1)}`), x: { title: t('beh.pat.entX') }, y: { format: v => int(v) }, groups: [{ name: t('beh.pat.domY'), color: 'var(--s4)', values: e.hist.counts }] }))];
    });

    const lim = h('section', { class: 'card rc', 'aria-labelledby': 'beh-l' }, h('h2', { id: 'beh-l' }, t('beh.lim.title')), h('ul', { class: 'lim' }, ...[1, 2, 3, 4, 5].map(i => h('li', null, t('beh.lim.' + i)))));
    const how = h('details', { class: 'card how' }, h('summary', null, h('span', { class: 'sum-l' }, icon('info', 18), h('b', null, t('beh.how.title')))), h('div', { class: 'how-grid' }, ...[1, 2, 3].map(i => h('div', null, h('h3', null, t('beh.how.' + i + 'h')), h('p', { class: 'note-s' }, t('beh.how.' + i + 'p'))))));
    const exp = h('div', { class: 'actions' },
      h('button', { class: 'btn', type: 'button', 'data-act': 'export', onClick: () => { const st = store.get(); download('dkk-nexus-davranis.json', JSON.stringify(buildBehaviorExport({ dataset: st.dataset, integrity: st.analysis.integrity, scoped: st.analysis.scoped, manifest: st.analysis.manifest, settings: st.analysis.settings, filters: st.analysis.filters, behavior: r }), null, 2), 'application/json'); } }, icon('download', 16), t('beh.act.json')),
      sc.available ? h('button', { class: 'btn', type: 'button', 'data-act': 'export-csv', onClick: () => download('dkk-nexus-senaryo-tablosu.csv', scenarioCsv(sc), 'text/csv;charset=utf-8') }, icon('table', 16), t('beh.act.csv')) : null);

    // Alt sekmeler: uzun sayfa yerine konu başına bir görünüm; "Tümü" eski tam sayfayı verir (hiçbir analiz kaldırılmadı)
    const tb = tabs({ state: UI, key: 'tab', label: t('beh.tabs'), items: [
      { id: 'vis', label: t('beh.tab.vis'), icon: 'chart', panels: [visCard] }, { id: 'cat', label: t('beh.tab.cat'), icon: 'table', panels: [catCard, patCard] },
      { id: 'rt', label: t('beh.tab.rt'), icon: 'info', panels: [rtCard] }, { id: 'sc', label: t('beh.tab.sc'), icon: 'filter', panels: [scCard, heatCard] }, { id: 'all', label: t('beh.tab.all'), panels: [] }] });
    const node = h('div', { class: 'beh-stack', 'data-run': resultKey }, ...banners, filtersHost(), tilesEl, tb.bar, h('div', { class: 'beh-tabgrid' }, visCard, catCard, patCard, rtCard, scCard, heatCard), lim, how, exp);
    function filtersHost() { const f = h('div', { class: 'beh-filters' }); f.append(filtersCard(ds, an)); fHost = f; return f; }
    paintTiles(); Object.keys(paints).forEach(k => paints[k]());
    return { node, refresh() { fHost.replaceChildren(filtersCard(ds, store.get().analysis)); }, destroy() { dead = true; Object.values(cardCharts).flat().forEach(c => c?.destroy?.()); } };
  }
  let fHost = null;
  const niceCeil = (v, step) => Math.ceil(v / step - 1e-9) * step;

  function render() {
    if (destroyed) return;
    renderStatus();
    const { dataset: ds, analysis: an } = store.get();
    if (!ds) { put('empty', () => ({ node: emptyState() })); return; }
    if (an.status === 'error') { put('error:' + an.error, () => ({ node: message(t('beh.noAnalysis') + ' ' + (an.error || ''), 'err') })); return; }
    if (!an.scoped || !an.settings) { put('busy:' + an.status, () => ({ node: message(t('beh.waiting')) })); return; }
    ensure(ds, an);
    if (BV.error) { put('berr:' + BV.error, () => ({ node: message(BV.error, 'err') })); return; }
    if (!BV.result) { put('computing', () => ({ node: message(t('beh.computing')) })); return; }
    const key = 'done:' + BV.resultKey + ':' + getLang();
    if (cur.key === key) { cur.refresh?.(); return; }
    put(key, () => results(ds, an));
  }
  setListener(render); const un = store.subscribe(render); render();
  return { destroy() { destroyed = true; setListener(null); un(); cur.destroy?.(); } };
}
