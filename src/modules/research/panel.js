// Araştırma Merkezi: tek kontrol merkezi. İlk açılışta tamamen boştur (0 / Yok / Veri bekleniyor); sahte değer yoktur.
// Veri yüklendiğinde bütünlük + kritik geçiş analizi otomatik çalışır; tüm grafikler yüklenen satırlardan (ve filtrelerden) hesaplanır.
import { h, s, download } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { int, pct, num, signed } from '../../ui/format.js';
import { t, getLang } from '../../app/i18n.js';
import './strings.js';
import report from './published.js';
import { lineChart, barChart, ticksFor } from '../../ui/charts.js';
import { MODULES } from '../../app/modules.js';
import { FIELDS, templateCsv, templateJson } from '../../core/io/schema.js';
import { filterOptions, DECISION_ORDER, applyFilters } from '../../core/io/summary.js';
import { sortedFlags, severityCounts } from '../../core/integrity/present.js';
import { buildResultsExport, conditionTableCsv } from '../../core/io/pipeline.js';
import { S, permitCodes } from './state.js';
import { getController } from './controller.js';
import { dataPanel, fieldReq } from './datapanel.js';

const DEC_COLOR = { public_defend: 'var(--s1)', silent: 'var(--s2)', report: 'var(--s3)', private_support: 'var(--s4)', support_aggressor: 'var(--s5)' };
const ids = new WeakMap(); let idSeq = 0; const oid = o => (o && typeof o === 'object' ? (ids.get(o) || (ids.set(o, ++idSeq), idSeq)) : String(o));
const niceCeil = (v, step) => Math.ceil(v / step - 1e-9) * step;
const SEV = ['hata', 'uyarı', 'inceleme'];

// Kalıcı olmayan görünüm durumu
function slot(el = h('div')) {
  let key = null, destroy = null;
  return { el, put(k, build) { if (k === key) return; destroy?.(); destroy = null; const r = build(); key = k; if (r && r.node) { destroy = r.destroy; el.replaceChildren(r.node); } else el.replaceChildren(r || ''); }, drop() { destroy?.(); destroy = null; key = null; el.replaceChildren(); } };
}

export function mount(host, { store, resultsOnly = false }) {
  if (!document.getElementById('res-css')) document.head.append(h('link', { id: 'res-css', rel: 'stylesheet', href: new URL('./research.css', import.meta.url).href }));
  const shared = resultsOnly || location.hash.split('?')[0] === '#/research/results';
  const tr = getLang() === 'tr';
  const reportTitle = tr ? 'Araştırma sonuçları' : 'Research results';
  const ctl = shared ? null : getController(store); let destroyed = false, confirm = null, mode = null, sl = {}, dragDepth = 0;
  const root = h('div', { class: 'view res view-enter' });
  const fileInput = h('input', { type: 'file', class: 'sr-only', accept: '.xlsx,.csv,.tsv,.txt,.json', tabindex: '-1', 'aria-hidden': 'true', onChange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) ctl.ingestFile(f); } });
  const pick = () => fileInput.click();
  const backup = ctl?.backup, bs = backup?.state;
  const label = key => t('res.b.' + key);
  const password = h('input', { type: 'password', autocomplete: 'off', placeholder: label('password'), 'aria-label': label('password'), style: { maxWidth: '100%', padding: '8px' } });
  const note = h('span', { role: 'status', class: 'note-s' });
  const connect = download => {
    if (!password.value.trim()) { password.focus(); return; }
    if (download && bs.saved && !window.confirm(label('replace'))) return;
    backup.connect(password.value, download);
    password.value = '';
  };
  const cloud = h('div', { class: 'toolbar' }, password,
    h('button', { class:'btn', type:'button', onClick: () => connect(false) }, label('connect')),
    h('button', { class:'btn', type:'button', onClick: () => connect(true) }, label('restore')), note);
  const statusSlot = slot(), alertSlot = slot(), bodyHost = h('div', { class: 'res-body' });
  const preview = h('div'), workspace = h('div',{class:'res'});
  let summaryView, usedWorkspace = false;
  if (!shared) {
    root.append(preview, workspace);
    workspace.append(h('header', { class: 'res-head' }, h('h1', null, t('res.title')), h('p', { class: 'lead' }, t('res.lead'))), h('a', {class:'btn primary', href:'#/research/results'}, reportTitle),
    statusSlot.el, h('details', {class:'card'}, h('summary',{style:{cursor:'pointer'}}, tr ? 'Araştırmacı yedekleme ayarları' : 'Researcher backup settings'), cloud), alertSlot.el, bodyHost, fileInput);
  }
  host.append(root);

  // Sürükle-bırak (tüm sayfa)
  const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
  if (!shared) {
  root.addEventListener('dragenter', e => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth++; root.classList.add('dragging'); });
  root.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
  root.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) root.classList.remove('dragging'); });
  root.addEventListener('drop', e => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth = 0; root.classList.remove('dragging'); const f = e.dataTransfer.files[0]; if (f) ctl.ingestFile(f); });

  }
  // ——— Durum şeridi ———
  const analysisLabel = () => {
    const base = { waiting: 'res.an.waiting', reading: 'res.an.reading', mapping: 'res.an.mapping', running: 'res.an.running', done: 'res.an.done', error: 'res.an.error' }[S.status] || 'res.an.waiting';
    return t(base) + (S.status === 'running' && S.step ? ' — ' + t('res.step.' + S.step) : '');
  };
  function statusBlock(ds) {
    const sum = ds?.summary, tile = (label, value, hint) => h('div', { class: 'stat' }, h('div', { class: 'stat-v' }, value), h('div', { class: 'stat-l' }, label), hint ? h('div', { class: 'stat-h' }, hint) : null);
    return h('section', { class: 'status', 'aria-label': t('res.title') },
      h('div', { class: 'stats' }, tile(t('res.s.participants'), int(sum?.participants ?? 0)), tile(t('res.s.decisions'), int(sum?.decisions ?? 0), ds?.stats?.invalid ? t('res.s.setAside', { n: int(ds.stats.invalid) }) : null), tile(t('res.s.completed'), int(sum?.completedSessions ?? 0), ds ? t('res.s.completedHint') : null)),
      h('div', { class: 'kvs', role: 'status' },
        h('span', { class: 'kv' }, t('res.s.dataset') + ': ', h('b', null, ds ? ds.name : t('res.s.none'))), ds?.testMode ? h('span', { class: 'badge test' }, t('res.mode.test')) : null,
        h('span', { class: 'kv' }, t('res.s.analysis') + ': ', h('b', { class: ['st', 'st-' + (shared ? 'done' : S.status)] }, shared ? t('res.an.done') : S.status === 'running' ? h('i', { class: 'spin', 'aria-hidden': 'true' }) : null, shared ? null : analysisLabel()))));
  }

  // ——— Boş açılış ———
  const skel = kind => {
    const W = 220, H = 84, g = [0, 1, 2, 3].map(i => s('line', { x1: 24, x2: W - 6, y1: 8 + i * 20, y2: 8 + i * 20, stroke: 'var(--hair)', 'stroke-width': 1 }));
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'skel', 'aria-hidden': 'true' }, ...g);
    if (kind === 'list') { svg.replaceChildren(...[0, 1, 2].map(i => s('rect', { x: 8, y: 10 + i * 24, width: 204, height: 14, rx: 4, fill: 'none', stroke: 'var(--hair-2)', 'stroke-dasharray': '4 4' }))); return svg; }
    if (kind === 'net') { svg.replaceChildren(...[[40, 54], [100, 24], [160, 58], [120, 70]].map(([x, y]) => s('circle', { cx: x, cy: y, r: 7, fill: 'none', stroke: 'var(--hair-2)', 'stroke-dasharray': '3 3' }))); return svg; }
    svg.append(s('line', { x1: 24, x2: 24, y1: 8, y2: 68, stroke: 'var(--axis)' }), s('line', { x1: 24, x2: W - 6, y1: 68, y2: 68, stroke: 'var(--axis)' }));
    return svg;
  };
  const PRE = [['dose', 'chart', 'axes'], ['decisions', 'behavior', 'axes'], ['rt', 'chart', 'axes'], ['integrity', 'integrity', 'list'], ['threshold', 'threshold', 'axes'], ['dynamics', 'dynamics', 'net']];
  const previewCard = ([k, ic, sk]) => h('article', { class: 'card pre-card' }, h('div', { class: 'pre-h' }, icon(ic, 18), h('h3', null, t('res.pre.' + k))), skel(sk), h('p', { class: 'note-s' }, t('res.pre.' + k + 'D')), h('span', { class: 'waiting' }, t('res.pre.waiting')));
  const schemaDetails = () => h('details', { class: 'card schema' }, h('summary', null, h('span', { class: 'sum-l' }, icon('table', 18), h('b', null, t('res.up.schemaTitle')))),
    h('div', { class: 'dp-body' }, h('p', { class: 'note-s' }, t('res.up.schemaLead')), h('div', { class: 'table-wrap' }, h('table', { class: 'data schema-tab' }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, t('res.up.colField')), h('th', { scope: 'col' }, t('res.up.colReq')), h('th', { scope: 'col' }, t('res.up.colDesc')))),
      h('tbody', null, ...FIELDS.map(f => h('tr', null, h('td', null, h('span', { class: 'fld' }, t('res.field.' + f.key)), h('code', null, f.key)), h('td', null, h('span', { class: ['req', 'req-' + fieldReq(f)] }, t('res.req.' + fieldReq(f)))), h('td', { class: 'left' }, t('res.desc.' + f.key)))))))));
  const uploadCard = () => h('section', { class: 'card up', 'aria-labelledby': 'up-h' },
    h('h2', { id: 'up-h' }, t('res.up.title')),
    h('div', { class: 'drop' }, icon('upload', 32), h('b', null, t('res.up.drop')), h('span', { class: 'or' }, t('res.up.or')), h('button', { class: 'btn primary', type: 'button', 'data-fid': 'pick', onClick: pick }, icon('file', 16), t('res.up.choose')), h('span', { class: 'fmt' }, t('res.up.formats'))),
    h('div', { class: 'up-actions' },
      h('div', { class: 'ua' }, h('b', null, t('res.up.template')), h('div', { class: 'btns' }, h('button', { class: 'btn', type: 'button', onClick: () => download('dkk-nexus-sablon.csv', templateCsv(), 'text/csv;charset=utf-8') }, icon('download', 16), t('res.up.templateCsv')), h('button', { class: 'btn', type: 'button', onClick: () => download('dkk-nexus-sablon.json', templateJson(), 'application/json') }, icon('download', 16), t('res.up.templateJson')))),
      h('div', { class: 'ua' }, toolbar(null, true), h('p', { class: 'note-s' }, t('res.up.testNote')))),
    h('p', { class: 'privacy' }, icon('integrity', 16), t('res.up.privacy')));

  // ——— Panolar ———
  const toolbar = (ds, empty = false) => {
    const b = (label, ic, fn, fid) => h('button', { class: 'btn', type: 'button', 'data-fid': fid, onClick: fn }, icon(ic, 16), label);
    const ask = (q, yes, go) => h('div', { class: 'confirm', role: 'alertdialog', 'aria-label': q }, h('span', null, q), h('button', { class: 'btn danger', type: 'button', 'data-fid': 'cf-yes', onClick: () => { confirm = null; go(); } }, yes), h('button', { class: 'btn', type: 'button', onClick: () => { confirm = null; render(); } }, t('res.act.no')));
    const question = label(S.testMode ? 'testAsk' : bs.linked ? 'cloudAsk' : 'ask');
    const clear = b(label('clear'), 'trash', () => { confirm = 'remove'; render(); }, 'a-remove');
    clear.disabled = bs.busy || S.status === 'reading' || (!S.file && !bs.saved);
    const prompt = confirm === 'remove' ? ask(question, label('yes'), () => ctl.clearPanel()) : null;
    const test = b(t('res.up.test'), 'experiment', () => { confirm = null; ctl.loadTest(); }, 'test');
    if (empty) return h('div', {class:'btns'}, test, clear, prompt);
    return h('div', { class: 'toolbar' },
      b(t('res.act.replace'), 'upload', pick, 'a-replace'), b(t('res.act.rerun'), 'reset', () => ctl.run('all'), 'a-rerun'),
      b(t('res.act.new'), 'swap', () => { confirm = 'new'; render(); }, 'a-new'), test, clear,
      prompt || (confirm === 'new' ? ask(question + ' ' + t('res.act.confirmNew'), t('res.act.yesNew'), () => ctl.clearPanel(true)) : null));
  };
  const filtersBlock = (ds, an) => {
    const o = filterOptions(ds.rows), sc = an.scoped, f = S.filters, hasOrder = ds.rows.some(r => r.order_no !== undefined);
    const grp = (key, label, vals, lab, optKey) => (vals.length < 2 ? null : h('div', { class: 'fgroup', role: 'group', 'aria-label': label }, h('span', { class: 'flabel' }, label),
      h('div', { class: 'chips' }, ...vals.map(v => h('button', { class: 'fchip', type: 'button', 'aria-pressed': String(f[optKey].includes(v)), 'data-fid': `f-${optKey}-${v}`, onClick: () => ctl.toggleFilter(optKey, v) }, lab(v))))));
    const half = hasOrder ? h('div', { class: 'fgroup', role: 'group', 'aria-label': t('res.flt.half') }, h('span', { class: 'flabel' }, t('res.flt.half')),
      h('div', { class: 'seg' }, ...['all', 'first', 'second'].map(v => h('button', { type: 'button', 'aria-pressed': String(f.half === v), 'data-fid': 'f-half-' + v, onClick: () => ctl.setHalf(v) }, t('res.flt.' + v))))) : null;
    const n = ctl.activeFilters();
    return h('section', { class: 'card filters', 'aria-labelledby': 'flt-h' }, h('div', { class: 'flt-top' }, h('h2', { id: 'flt-h' }, icon('filter', 17), t('res.flt.title')), n ? h('button', { class: 'btn ghost', type: 'button', 'data-fid': 'f-clear', onClick: () => ctl.clearFilters() }, icon('close', 15), t('res.flt.clear')) : null),
      h('div', { class: 'frow' }, grp('grade', t('res.flt.grade'), o.grade, v => t('res.flt.gradeN', { g: v }), 'grade'), grp('device', t('res.flt.device'), o.device, v => t('res.flt.' + v) === 'res.flt.' + v ? v : t('res.flt.' + v), 'device'), grp('site', t('res.flt.site'), o.site, v => String(v), 'site'), grp('group', t('res.flt.group'), o.optionGroup, v => String(v), 'optionGroup'), half),
      sc ? h('p', { class: 'note-s', 'aria-live': 'polite' }, t('res.flt.scope', { a: int(sc.decisions), b: int(sc.participants) })) : null);
  };
  const banners = ds => h('div', { class: 'banners' },
    ds.testMode ? h('div', { class: 'banner test', role: 'note' }, icon('experiment', 17), h('div', null, t('res.mode.testBanner'))) : null,
    !ds.testMode && ds.channel !== 'real_field' && ds.channel !== 'unverified' ? h('div', { class: 'banner', role: 'note' }, icon('info', 17), h('div', null, t('res.mode.unverifiedBanner'))) : null);

  // ——— Sonuç kartları ———
  const card = (title, body, cls = '', id) => h('section', { class: ['card rc', cls], 'aria-labelledby': id }, h('h2', { id }, title), body);
  const verdictOf = th => (getLang() === 'tr' ? th.verdict : t('res.v.' + th.kind, { p: th.nonlinearity && Number.isFinite(th.nonlinearity.p) ? th.nonlinearity.p.toExponential(2) : '—' }));
  // ——— Gösterge paneli (ilk ekran): yalnızca bu veri setinin zaten hesaplanmış sonuçlarından; yeni istatistik üretmez ———
  function kpiBand(ds, an) {
    const sc = an.scoped, th = sc?.threshold, ig = an.integrity;
    if (!sc || !sc.decisions || !th) return '';
    const cells = th.cells, N = cells.reduce((a, c) => a + c.n, 0), K = cells.reduce((a, c) => a + c.k, 0), all = N ? K / N : NaN;
    const gap = Number.isFinite(cells[4]?.p) && Number.isFinite(cells[0]?.p) ? (cells[4].p - cells[0].p) * 100 : NaN;
    const decN = sc.table.reduce((a, c) => a + c.decisionN, 0), shares = DECISION_ORDER.map(d => ({ d, v: decN ? sc.table.reduce((a, c) => a + (c.shares[d] ?? 0) * c.decisionN, 0) / decN : 0 }));
    const rt = shared ? [] : applyFilters(ds.rows, an.filters || {}).map(r => r.rt_ms).filter(Number.isFinite).sort((a, b) => a - b), med = shared ? sc.medianSeconds : rt.length ? rt[Math.floor((rt.length - 1) / 2)] / 1000 : NaN;
    const sev = ig ? severityCounts(sortedFlags(ig.quality?.flags || [])) : null, ch = ig?.origin?.mixed ? 'mixed' : (ig?.origin?.channel || ds.channel || 'unverified');
    const maxP = Math.max(0.05, ...cells.map(c => c.p || 0));
    const card = (cls, href, label, value, sub, extra) => h(shared ? 'div' : 'a', { class: ['kpi', cls], href: shared ? null : href, 'data-kpi': cls }, h('span', { class: 'kpi-l' }, label), h('b', { class: 'kpi-v' }, value), sub ? h('span', { class: 'kpi-s' }, sub) : null, extra || null);
    const spark = h('span', { class: 'kpi-spark', 'aria-hidden': 'true' }, ...cells.map(c => h('i', { style: `height:${Math.max(4, Math.round(((c.p || 0) / maxP) * 100))}%` })));
    return h('section', { class: 'kpi-band', 'aria-labelledby': 'kpi-h' },
      h('div', { class: 'kpi-head' }, h('h2', { id: 'kpi-h' }, t('res.k.title')), ch === 'unverified' && !ds.testMode ? null : h('span', { class: ['kpi-tag', ds.testMode ? 'test' : ''] }, ds.testMode ? t('res.k.testTag') : t('res.ch.' + ch))),
      h('div', { class: 'kpi-grid' },
        card('k-rate', '#/behavior', t('res.k.rate'), Number.isFinite(all) ? pct(all, 1) : '—', t('res.k.rateSub', { n: int(N) })),
        card('k-gap', '#/behavior', t('res.k.gap'), Number.isFinite(gap) ? signed(gap, 1) + ' ' + t('res.k.pp') : '—', shared ? null : t('res.k.gapSub')),
        card('k-crit', '#/threshold', t('res.k.crit'), t('res.k.kind.' + th.kind), t('res.k.critSub', { p: Number.isFinite(th.nonlinearity?.p) ? (th.nonlinearity.p < 0.001 ? '< 0,001' : '= ' + num(th.nonlinearity.p, 3)) : '—' }), spark),
        card('k-qual', '#/integrity', t('res.k.qual'), sev ? int(sev['hata'] + sev['uyarı'] + sev['inceleme']) + ' ' + t('res.k.flags') : '—', t('res.k.qualSub', { e: int(sev?.['hata'] || 0), w: int(sev?.['uyarı'] || 0), r: int(sev?.['inceleme'] || 0), set: int(ds.stats?.invalid || 0) })),
        card('k-rt', '#/behavior', t('res.k.rt'), Number.isFinite(med) ? num(med, 1) + ' ' + t('res.k.sec') : '—', t('res.k.rtSub', { n: int(shared ? sc.rtCount : rt.length) }))),
      decN ? h('div', { class: 'kpi-mix' }, h('span', { class: 'kpi-l' }, t('res.k.mix')),
        h('div', { class: 'mix-bar', role: 'img', 'aria-label': shares.map(x => t('res.dec.' + x.d) + ' ' + pct(x.v, 1)).join(', ') }, ...shares.filter(x => x.v > 0).map(x => h('i', { style: `width:${(x.v * 100).toFixed(2)}%;background:${DEC_COLOR[x.d]}`, title: t('res.dec.' + x.d) + ' ' + pct(x.v, 1) }))),
        h('ul', { class: 'mix-legend' }, ...shares.map(x => h('li', null, h('i', { style: `background:${DEC_COLOR[x.d]}` }), t('res.dec.' + x.d) + ' ', h('b', null, pct(x.v, 1)))))) : null,
      shared ? null : h('p', { class: 'kpi-note' }, t('res.k.note')));
  }

  function resultsBlock(ds, an) {
    let dead = false; const sc = an.scoped, ig = an.integrity, charts = [], th = sc.threshold, cond = k => t('res.c.cond', { k });
    if (!sc.decisions) return { node: h('div', { class: 'empty' }, icon('filter', 30), h('p', null, t('res.flt.none'))), destroy() {} };
    const chartHost = (build) => { const hostEl = h('div', { class: 'chart-host' }); queueMicrotask(() => { if (!destroyed && !dead) charts.push(build(hostEl)); }); return hostEl; };
    // Doz–yanıt
    const doseBody = th.kind === 'insufficient_data' && !th.cells.every(c => c.n) ? h('p', { class: 'note-s' }, t('res.t.insufficient')) : [chartHost(hostEl => {
      const p = th.cells.map(c => c.p), boot = th.bootstrap, hi = boot ? boot.cellProbability.map(c => c.ci95[1]) : [], lo = boot ? boot.cellProbability.map(c => c.ci95[0]) : [];
      const ymax = Math.min(1, niceCeil(Math.max(...p, ...hi) * 1.1, 0.05));
      return lineChart(hostEl, { height: 290, ariaLabel: t('res.c.doseAria'), series: [{ name: t('res.c.doseObs'), color: 'var(--s1)', values: p }], bands: boot ? [{ name: t('res.c.doseBand'), color: 'var(--s1)', lo, hi }] : [],
        x: { min: 0, max: 4, ticks: [0, 1, 2, 3, 4], title: t('res.c.doseX'), format: v => cond(v) }, y: { min: 0, max: ymax, ticks: ticksFor(0, ymax, 5), format: v => pct(v), detailFormat: v => pct(v, 1) }, tooltipX: i => t('res.c.doseX') + ' ' + cond(i) + ' · n = ' + int(th.cells[i].n) });
    }), h('p', { class: 'note-s' }, t('res.c.doseNote')), !th.bootstrap ? h('p', { class: 'note-s' }, t('res.t.noBoot')) : null];
    // Kritik geçiş özeti
    const incRows = th.observedIncrements?.length ? th.observedIncrements.map((x, i) => { const b = th.bootstrap?.consecutive?.[i]; return h('tr', null, h('td', null, cond(x.from) + ' → ' + cond(x.to)), h('td', null, signed(x.diff * 100, 1)), h('td', null, b ? '[' + signed(b.ci95Diff[0] * 100, 1) + '; ' + signed(b.ci95Diff[1] * 100, 1) + ']' : '—'), h('td', null, signed(x.cohensH, 2))); }) : [];
    const thBody = [h('p', { class: ['verdict', 'v-' + th.kind] }, icon('info', 18), h('span', null, verdictOf(th))),
      incRows.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('caption', { class: 'sr-only' }, t('res.t.increments')), h('thead', null, h('tr', null, h('th', { scope: 'col' }, t('res.t.increments')), h('th', { scope: 'col' }, t('res.t.pp')), h('th', { scope: 'col' }, t('res.c.doseBand')), h('th', { scope: 'col' }, t('res.t.h')))), h('tbody', null, ...incRows))) : null,
      h('details', { class: 'prev' }, h('summary', null, t('res.t.limits')), h('ul', { class: 'lim' }, ...(th.limitations || []).map(x => h('li', null, x)))), shared ? null : h('p', { class: 'note-s' }, t('res.t.detail'))];
    // Karar dağılımı
    const hasDec = sc.table.some(c => c.decisionN > 0);
    const decBody = hasDec ? chartHost(hostEl => barChart(hostEl, { height: 250, ariaLabel: t('res.c.decAria'), categories: sc.table.map(c => cond(c.level)), x: { title: t('res.c.doseX') }, y: { format: v => pct(v), detailFormat: v => pct(v, 1) },
      groups: DECISION_ORDER.map(d => ({ name: t('res.dec.' + d), color: DEC_COLOR[d], values: sc.table.map(c => c.shares[d] ?? 0) })) })) : h('p', { class: 'note-s' }, t('res.c.decNone'));
    // Karar süresi
    const hasRt = sc.table.some(c => c.rt.n > 0);
    const rtBody = hasRt ? chartHost(hostEl => { const med = sc.table.map(c => (c.rt.median ?? 0) / 1000), q1 = sc.table.map(c => (c.rt.q1 ?? 0) / 1000), q3 = sc.table.map(c => (c.rt.q3 ?? 0) / 1000), ymax = Math.max(1, niceCeil(Math.max(...q3) * 1.1, 1));
      return lineChart(hostEl, { height: 250, ariaLabel: t('res.c.rtAria'), series: [{ name: t('res.c.rtMedian'), color: 'var(--s3)', values: med }], bands: [{ name: t('res.c.rtBand'), color: 'var(--s3)', lo: q1, hi: q3 }], x: { min: 0, max: 4, ticks: [0, 1, 2, 3, 4], title: t('res.c.doseX'), format: v => cond(v) }, y: { min: 0, max: ymax, format: v => num(v, 1), detailFormat: v => num(v, 2), title: t('res.c.rtY') }, tooltipX: i => t('res.c.doseX') + ' ' + cond(i) }); }) : h('p', { class: 'note-s' }, t('res.c.rtNone'));
    // Kapsam
    const gr = sc.summary.byGrade, covBody = gr.length ? chartHost(hostEl => barChart(hostEl, { height: 220, ariaLabel: t('res.c.covAria'), categories: gr.map(g => t('res.flt.gradeN', { g: g.value })), y: { format: v => int(v) }, groups: [{ name: t('res.c.covY'), color: 'var(--s3)', values: gr.map(g => g.participants) }] })) : h('p', { class: 'note-s' }, t('res.c.covNone'));
    // Bütünlük
    const o = ig?.origin, chKey = o ? (o.mixed ? 'mixed' : o.channel) : 'unverified', flags = ig ? [...ig.quality.flags].sort((a, b) => SEV.indexOf(a.severity) - SEV.indexOf(b.severity)) : [];
    const flagText = f => (getLang() === 'tr' ? f.message : (t('res.flag.' + f.code, { n: f.n ?? '' }) === 'res.flag.' + f.code ? f.message : t('res.flag.' + f.code, { n: f.n ?? '' }) + (f.code === 'IZIN_KAPSAMI' && f.outside ? ': ' + f.outside.join(', ') : '')));
    const sev = x => h('span', { class: ['sev', 'sev-' + (x === 'uyarı' ? 'uyari' : x)] }, sevGlyph(x), t('res.i.sev.' + x));
    const intBody = ig ? [chKey === 'unverified' ? null : h('div', { class: ['channel', 'ch-' + chKey] }, h('b', null, t('res.i.channel') + ': ' + t('res.ch.' + chKey)), h('span', null, t('res.ch.' + chKey + 'D'))), chKey !== 'real_field' && chKey !== 'unverified' ? h('p', { class: 'note-s warn' }, t('res.i.fieldWarn')) : null,
      flags.length ? h('h3', null, t('res.i.flags')) : null, flags.length ? h('ul', { class: 'flags' }, ...flags.map(f => h('li', null, sev(f.severity), h('span', null, flagText(f))))) : h('p', { class: 'note-s' }, t('res.i.none')),
      ds.testMode && flags.some(f => f.code === 'IZIN_KAPSAMI') ? h('p', { class: 'note-s' }, t('res.i.testExpect')) : null,
      h('p', { class: 'note-s' }, [Object.keys(ig.quality.participantFlags).length ? t('res.i.flaggedP', { n: int(Object.keys(ig.quality.participantFlags).length) }) + ' · ' : '', t('res.i.deleted', { n: ig.quality.deleted })].join(''))] : h('p', { class: 'note-s' }, t('res.an.running'));
    // Künye
    const m = an.manifest, reproBody = m ? [h('div', { class: 'sha' }, h('span', { class: 'sha-l' }, t('res.r.sha')), h('code', { title: m.sha256 }, m.sha256), h('button', { class: 'btn ghost', type: 'button', 'data-fid': 'copy-sha', onClick: e => { navigator.clipboard?.writeText(m.sha256).then(() => { e.currentTarget.textContent = t('res.r.copied'); }).catch(() => {}); } }, icon('copy', 15), t('res.r.copy'))),
      h('dl', { class: 'meta' }, ...[[t('res.r.obs'), int(m.observations)], [t('res.s.participants'), int(m.participants)], [t('res.r.seed'), String(m.random_seed)], [t('res.r.B'), int(m.algorithm_parameters?.bootstrap_replicates)], [t('res.r.ver'), m.analysis_code_version]].flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])), h('p', { class: 'note-s' }, t('res.r.disclaimer'))] : h('p', { class: 'note-s' }, t('res.r.pending'));
    // Sonraki adımlar
    const cal = !shared && !!store.cellProportions(), nextBody = [h('a', { class: 'next-link', href: '#/dynamics' }, icon('dynamics', 20), h('span', null, h('b', null, t('mod.dynamics')), h('small', null, cal ? t('res.next.dynamics') : t('desc.dynamics')))),
      h('ul', { class: 'roadmap' }, ...MODULES.filter(x => x.status === 'planned' && x.id !== 'research').map(x => h('li', null, icon(x.icon, 16), h('span', null, t('mod.' + x.id)), h('span', { class: 'tag-s' }, t('res.next.planned')))))];
    const grid = h('div', { class: 'rgrid' },
      card(t('res.c.dose'), doseBody, 'span2', 'rc-dose'), card(t('res.t.title'), thBody, '', 'rc-th'), card(t('res.c.dec'), decBody, '', 'rc-dec'), card(t('res.c.rt'), rtBody, '', 'rc-rt'),
      card(t('res.c.cov'), covBody, shared ? 'span2' : '', 'rc-cov'), shared && !flags.length && !ig?.quality.deleted ? null : card(t('res.i.title'), intBody, '', 'rc-int'), shared ? null : [card(t('res.r.title'), reproBody, '', 'rc-rep'), card(t('res.next.title'), nextBody, '', 'rc-next')]);
    return { node: grid, destroy: () => { dead = true; charts.forEach(c => c.destroy?.()); } };
  }
  function sevGlyph(x) {
    const g = x === 'hata' ? [s('circle', { cx: 8, cy: 8, r: 6.2, fill: 'currentColor' }), s('path', { d: 'm5.6 5.6 4.8 4.8M10.4 5.6l-4.8 4.8', stroke: '#fff', 'stroke-width': 1.6, 'stroke-linecap': 'round' })]
      : x === 'uyarı' ? [s('path', { d: 'M8 1.8 14.6 13.4H1.4z', fill: 'currentColor' }), s('path', { d: 'M8 6v3.4', stroke: '#fff', 'stroke-width': 1.5, 'stroke-linecap': 'round' }), s('circle', { cx: 8, cy: 11.4, r: .9, fill: '#fff' })]
      : [s('path', { d: 'M8 1.6 14.4 8 8 14.4 1.6 8z', fill: 'currentColor' }), s('circle', { cx: 8, cy: 8, r: 2, fill: '#fff' })];
    return s('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': 'true' }, ...g);
  }
  const exportBlock = (ds, an) => {
    const ready = an.status === 'done' && an.scoped && an.integrity && an.manifest;
    const dl = (name, fn, type) => () => download(name, fn(), type);
    return h('section', { class: 'card ex', 'aria-labelledby': 'ex-h' }, h('h2', { id: 'ex-h' }, icon('download', 17), t('res.ex.title')),
      h('div', { class: 'btns' }, h('button', { class: 'btn primary', type: 'button', disabled: !ready, onClick: dl('dkk-nexus-sonuclar.json', () => JSON.stringify(buildResultsExport({ dataset: ds, integrity: an.integrity, scoped: an.scoped, manifest: an.manifest, settings: an.settings, filters: an.filters }), null, 2), 'application/json') }, icon('download', 16), t('res.ex.json')),
        h('button', { class: 'btn', type: 'button', disabled: !ready, onClick: dl('dkk-nexus-kosul-tablosu.csv', () => conditionTableCsv(an.scoped.table), 'text/csv;charset=utf-8') }, icon('table', 16), t('res.ex.csv'))), h('p', { class: 'note-s' }, t('res.ex.note')));
  };
  const settingsBlock = ds => {
    const locked = S.testMode, o = ds.origin, chKey = o?.mixed ? 'mixed' : (ds.channel || 'unverified');
    const Bsel = h('select', { id: 'set-B', 'data-fid': 'set-B' }, ...[500, 1000, 2000, 5000].map(v => h('option', { value: v, selected: v === S.settings.B }, int(v)))), seed = h('input', { id: 'set-seed', type: 'number', step: 1, value: S.settings.seed, 'data-fid': 'set-seed' });
    return h('details', { class: 'card pv', open: S.pvOpen || undefined, onToggle: e => { S.pvOpen = e.currentTarget.open; } }, h('summary', null, h('span', { class: 'sum-l' }, icon('settings', 18), h('b', null, t('res.pv.title') + ' · ' + t('res.set.title')))),
      h('div', { class: 'dp-body' }, h('div', { class: ['channel', 'ch-' + chKey] }, h('b', null, t('res.pv.channel') + ': ' + t('res.ch.' + chKey)), h('span', null, t('res.ch.' + chKey + 'D'))),
        locked ? h('p', { class: 'note-s' }, t('res.pv.testLocked')) : [
          h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.declared.verified, 'data-fid': 'pv-verified', onChange: e => ctl.setDeclared({ verified: e.target.checked }) }), h('span', null, t('res.pv.verified'))),
          h('label', { class: 'fld-l' }, t('res.pv.who'), h('input', { type: 'text', value: S.declared.by, placeholder: t('res.pv.whoPh'), 'data-fid': 'pv-by', onChange: e => { S.declared.by = e.target.value; ctl.commitDeclaredText(); } })),
          S.declared.verified && ds.channel !== 'real_field' ? h('p', { class: 'note-s warn' }, t('res.pv.noTag')) : null],
        h('label', { class: 'fld-l' }, t('res.pv.permit'), h('input', { type: 'text', value: S.permit, 'data-fid': 'pv-permit', onChange: e => ctl.setPermit(e.target.value) })), h('p', { class: 'note-s' }, t('res.pv.permitHint')),
        h('div', { class: 'setgrid' }, h('label', { class: 'fld-l', for: 'set-B' }, t('res.set.B'), Bsel), h('label', { class: 'fld-l', for: 'set-seed' }, t('res.set.seed'), seed),
          h('button', { class: 'btn', type: 'button', 'data-fid': 'set-apply', onClick: () => { const sd = Math.trunc(Number(seed.value)); ctl.setSettings({ B: +Bsel.value, seed: Number.isFinite(sd) ? sd : S.settings.seed }); } }, icon('reset', 16), t('res.set.apply'))), h('p', { class: 'note-s' }, t('res.set.alpha'))));
  };

  // ——— Çizim ———
  function withFocus(fn) {
    const a = document.activeElement, fid = a && root.contains(a) ? a.getAttribute('data-fid') : null; fn();
    if (fid) { const n = root.querySelector(`[data-fid="${CSS.escape(fid)}"]`); if (n && n !== document.activeElement) n.focus({ preventScroll: true }); }
  }
  function setMode(m) {
    if (mode === m) return; Object.values(sl).forEach(x => x.drop?.()); sl = {}; mode = m; bodyHost.replaceChildren();
    if (m === 'dash') { sl = { kpi: slot(), toolbar: slot(), banners: slot(), filters: slot(), results: slot(h('div', { class: 'results-host' })), exp: slot(), dp: slot(), pv: slot() }; bodyHost.append(sl.kpi.el, sl.toolbar.el, sl.banners.el, sl.filters.el, sl.results.el, sl.exp.el, sl.dp.el, sl.pv.el); }
    else if (m === 'wizard') { sl = { dp: slot(), pick: slot() }; bodyHost.append(sl.pick.el, sl.dp.el); }
    else { sl = { empty: slot() }; bodyHost.append(sl.empty.el); }
  }
  function render() {
    if (destroyed) return;
    withFocus(() => {
      const st = store.get(), ds = st.dataset, an = st.analysis || {};
      if (ds || S.file) usedWorkspace = true;
      const showPreview = !usedWorkspace && location.hash.split('?')[0] === '#/research';
      if (showPreview && !summaryView) {
        summaryView = mount(preview, {store, resultsOnly:true});
        preview.querySelector('.view').style.padding = '0';
      } else if (!showPreview && summaryView) {
        summaryView.destroy(); summaryView = null; preview.replaceChildren();
      }
      preview.style.display = showPreview ? '' : 'none';
      statusSlot.el.style.display = showPreview ? 'none' : '';
      workspace.querySelector('a[href="#/research/results"]').style.display = showPreview ? 'none' : '';

      note.textContent = bs.message ? label(bs.message) : '';
      for (const button of cloud.querySelectorAll('button')) button.disabled = S.testMode || bs.busy || S.status === 'reading';
      const actionKey = [oid(ds), confirm, bs.busy, bs.linked, bs.saved, S.status === 'reading'].join('|');
      statusSlot.put([oid(ds), S.status, S.step, getLang()].join('|'), () => statusBlock(ds));
      alertSlot.put(S.err, () => (S.err ? h('div', { class: 'banner err', role: 'alert' }, icon('warn', 17), h('div', null, S.err)) : ''));
      const m = ds ? 'dash' : S.file ? 'wizard' : 'empty'; setMode(m);
      if (m === 'empty') sl.empty.put(actionKey, () => h('div', { class: 'empty-grid' }, uploadCard(), h('section', { class: 'pre', 'aria-labelledby': 'pre-h' }, h('h2', { id: 'pre-h' }, t('res.pre.title')), h('div', { class: 'pre-grid' }, ...PRE.map(previewCard))), schemaDetails()));
      else if (m === 'wizard') { sl.pick.put(S.status, () => h('div', { class: 'wiz-bar' }, S.status === 'mapping' ? h('p', { class: 'note-s' }, t('res.an.mapping')) : '', h('button', { class: 'btn', type: 'button', 'data-fid': 'a-replace', onClick: pick }, icon('upload', 16), t('res.act.replace')), h('button', { class: 'btn ghost', type: 'button', 'data-fid': 'a-cancel', onClick: () => ctl.remove() }, icon('close', 15), t('res.act.no')))); sl.dp.put([oid(S.res), S.sheet].join('|'), () => dataPanel(ctl, { open: true })); }
      else {
        sl.kpi.put([oid(ds), oid(an.scoped), oid(an.integrity), getLang()].join('|'), () => kpiBand(ds, an));
        sl.toolbar.put(actionKey, () => toolbar(ds)); sl.banners.put([oid(ds), ds.channel, ds.testMode].join('|'), () => banners(ds));
        if (an.scoped) sl.filters.put([oid(ds), JSON.stringify(S.filters), oid(an.scoped)].join('|'), () => filtersBlock(ds, an));
        else sl.filters.put('x', () => '');
        if (an.scoped) sl.results.put([oid(an.scoped), oid(an.integrity), oid(an.manifest), an.status].join('|'), () => resultsBlock(ds, an)); else sl.results.put('wait' + S.status, () => h('div', { class: 'busy' }, h('i', { class: 'spin', 'aria-hidden': 'true' }), t('res.an.running')));
        sl.exp.put([oid(ds), oid(an.scoped), oid(an.manifest), an.status].join('|'), () => exportBlock(ds, an));
        sl.dp.put([oid(S.res), S.sheet, S.dpOpen].join('|'), () => dataPanel(ctl, { open: !!S.dpOpen }));
        sl.pv.put([oid(ds), ds.channel, S.declared.verified, S.settings.B, S.settings.seed, S.permit, S.pvOpen].join('|'), () => settingsBlock(ds));
        sl.results.el.setAttribute('aria-busy', String(an.status === 'running'));
      }
    });
  }
  if (shared) {
    // Read-only aggregates. Never initialize the private research store or its backup.
    let grade = 0, half = 'all', current;
    const ds = {summary:report.summary, channel:report.origin.channel, name:tr ? 'Dijital Kritik Kütle' : 'Digital Critical Mass'};
    const integrity = {origin:report.origin, quality:{flags:[],participantFlags:{},deleted:report.deleted}};
    const kpi = h('div'), chart = h('div'), scope = h('p',{class:'note-s','aria-live':'polite'}), tableHost = h('div',{class:'table-wrap'});
    function draw() {
      current?.destroy();
      const scoped = report.sets[grade + half], an = {scoped, integrity};
      kpi.replaceChildren(kpiBand(ds,an));
      scope.textContent = t('res.flt.scope',{a:int(scoped.decisions),b:int(scoped.participants)});
      const heads = [t('res.c.doseX'),t('res.s.decisions'),t('res.k.rate'),tr?'Oran':'Rate'];
      tableHost.replaceChildren(h('table',{class:'data'},
        h('thead',null,h('tr',null,...heads.map(v=>h('th',{scope:'col'},v)))),
        h('tbody',null,...scoped.table.map(c=>h('tr',null,...[c.level+'/4',int(c.n),int(c.k),pct(c.p,1)].map(v=>h('td',null,v)))))));
      current = resultsBlock(ds,an);
      chart.replaceChildren(current.node);
    }
    function picker(label,options,set) {
      const group = h('div',{class:'chips',role:'group','aria-label':label});
      options.forEach(([value,text],i)=>group.append(h('button',{type:'button',class:'fchip','aria-pressed':String(i===0),onClick:e=>{
        for (const btn of group.children) btn.setAttribute('aria-pressed',String(btn===e.currentTarget));
        set(value); draw();
      }},text)));
      return h('div',{class:'fgroup'},h('span',{class:'flabel'},label),group);
    }
    root.append(h('header',{class:'res-head'},h(resultsOnly && !location.pathname.endsWith('/sonuclar.html') ? 'h2' : 'h1',null,reportTitle),
        h('p',{class:'note-s'},tr?'Analiz için oluşturulan karar kayıtlarının özeti':'Summary of decision records created for analysis')),statusBlock(ds),
      h('section',{class:'card filters'},h('div',{class:'frow'},
        picker(t('res.flt.grade'),[[0,t('res.flt.all')],...report.summary.byGrade.map(g=>[g.value,t('res.flt.gradeN',{g:g.value})])],v=>grade=v),
        picker(t('res.flt.half'),['all','first','second'].map(v=>[v,t('res.flt.'+v)]),v=>half=v)),scope),
      kpi,h('section',{class:'card rc'},h('h2',null,tr?'Koşullara göre kamusal savunma':'Public defense by condition'),tableHost),chart);
    draw();
    return {destroy(){destroyed=true;current?.destroy();}};
  }
  ctl.setListener(render); render();
  return { destroy() { destroyed = true; summaryView?.destroy(); ctl.setListener(null); Object.values(sl).forEach(x => x.drop?.()); statusSlot.drop(); } };
}
