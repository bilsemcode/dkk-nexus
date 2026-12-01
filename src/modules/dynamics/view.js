// NEXUS Dynamics görünümü. Durum modül düzeyinde saklanır (dil değişince / sayfadan dönünce korunur).
import { h, s, clear, download } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { pct, num, int, signed } from '../../ui/format.js';
import { t, getLang } from '../../app/i18n.js';
import './strings.js';
import { lineChart, barChart } from '../../ui/charts.js';
import { buildScenario, createSimulation, summarize, exportResult, DISCLAIMER, ENGINE_VERSION } from '../../core/dynamics/model.js';
import { parameterSource, CALIBRATION_ASSUMPTIONS } from '../../core/dynamics/calibration.js';
import { BASE_CONFIG, PRESETS, presetById, clone, ALL_NETWORK_TYPES, SEED_STRATEGY_IDS, NETWORK_PARAMS, sameEdges } from './presets.js';
import { NetView } from './netview.js';
import { createMcClient } from './mcclient.js';

const CAL_EN = ['The response probabilities of the 4-peer static scenario experiment are NOT temporal transition probabilities; they are read only as an “exposure share r → decision probability” relation.', 'Scaling rule: an agent’s visible-defender share r in its neighborhood is mapped to the experiment’s k/4 share (count vs share cannot be separated).', 'Granovetter reading: P(decision | r) = P(θ ≤ r); agent thresholds are distributed by this CDF. Individual heterogeneity cannot be inferred at group level.', 'Probabilities across conditions are made monotone (isotonic correction); the size of the correction is reported.', 'Values between 0, ¼, ½, ¾, 1 are filled by linear interpolation; this is a method assumption, not an empirical observation.', 'If p(0/4) > 0 some agents get threshold 0; if p(4/4) < 1 some agents never defend at any exposure (θ = ∞).', 'Network structure, update order and heterogeneity cannot be estimated from the experiment; they are user assumptions.'];

// ——— Kalıcı durum ———
const state = {
  mode: 'single', editing: 'A', preset: 'center_periphery', reps: 200, speed: 2, t: 0, playing: false, view: { sizeByDegree: false, highlight: false }, calibrate: false, closedGroups: new Set(),
  global: { n: BASE_CONFIG.n, steps: BASE_CONFIG.steps, target: BASE_CONFIG.target, update: BASE_CONFIG.update, seed: BASE_CONFIG.seed, resample: true },
  A: { network: clone(BASE_CONFIG.network), seeds: clone(BASE_CONFIG.seeds), agents: clone(BASE_CONFIG.agents) }, B: null,
};
const keys = () => (state.mode === 'compare' ? ['A', 'B'] : ['A']);
function cfgOf(k, ds) {
  const g = state.global, c = state[k], agents = clone(c.agents), calibrated = state.calibrate && ds;
  if (calibrated) agents.calibration = { p: ds.p };
  return { n: g.n, steps: g.steps, target: g.target, update: g.update, seed: g.seed, network: clone(c.network), seeds: clone(c.seeds), agents, mc: { resampleNetwork: g.resample },
    parameterSource: calibrated ? parameterSource('calibrated', { datasetName: ds.name, testMode: ds.testMode, dataOrigin: ds.origin }) : parameterSource('assumed') };
}

export function mount(host, { store }) {
  if (!document.getElementById('dyn-css')) document.head.append(h('link', { id: 'dyn-css', rel: 'stylesheet', href: new URL('./dynamics.css', import.meta.url).href }));
  const client = createMcClient(); let timer = null, mcTimer = null, simTimer = null, mc = null, sims = {}, charts = {}, views = {}, panels = {}, errMsg = '', destroyed = false;
  const storeDs = () => { const d = store.get().dataset, p = d ? store.cellProportions() : null; return d && p ? { name: d.name, testMode: !!d.testMode, origin: d.channel || null, p } : null; };
  if (state.calibrate && !storeDs()) state.calibrate = false;
  if (state.mode === 'compare' && !state.B) applyPreset(state.preset);

  // ——— DOM iskeleti ———
  const root = h('div', { class: ['dyn stage', state.mode === 'compare' && 'compare'] }), live = h('div', { class: 'sr-only', 'aria-live': 'polite' });
  const badge = h('span', { class: 'src-badge' }), fsBtn = h('button', { class: 'btn', type: 'button', onClick: toggleFs });
  // Jüri için öne çıkarılmış karşılaştırma düğmesi (mevcut "Yan yana karşılaştır" moduna geçer; yeni hesap yok)
  const duelBtn = h('button', { class: 'btn duel-btn', type: 'button', 'data-act': 'duel', onClick: () => setMode(state.mode === 'compare' ? 'single' : 'compare') });
  const top = h('div', { class: 'dyn-top' }, h('div', { class: 'banner', role: 'note' }, icon('info', 17), h('div', null, t('dyn.banner'))), badge, duelBtn, fsBtn);
  const rail = h('aside', { class: 'dyn-rail', 'aria-label': t('dyn.title') });
  const panelsEl = h('div', { class: 'net-panels' }), transportEl = h('div', { class: 'transport' }), resultsEl = h('div', { class: 'results' });
  const duelEl = h('section', { class: 'duel', 'aria-label': t('dyn.duel.title'), 'aria-live': 'polite' });
  const main = h('section', { class: 'dyn-main' }, h('p', { class: 'note' }, t('dyn.lead')), panelsEl, duelEl, transportEl, resultsEl, helpEl(), live);
  root.append(h('h1', { class: 'sr-only' }, t('dyn.title')), top, h('div', { class: 'dyn-body' }, rail, main)); host.append(root);

  // ——— Yardımcılar ———
  const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
  const label = k => (state.mode === 'compare' ? k : '');
  const color = k => (k === 'A' ? 'var(--s1)' : 'var(--s2)');
  const nodeCount = () => state.global.n;
  function applyPreset(id) {
    const p = presetById(id); if (!p) return;
    const base = { ...cfgOf('A', null), network: clone(state.A.network), seeds: clone(state.A.seeds), agents: clone(state.A.agents) };
    const [a, b] = p.make(base); state.A = { network: a.network, seeds: a.seeds, agents: a.agents }; state.B = { network: b.network, seeds: b.seeds, agents: b.agents }; state.preset = id;
  }
  const activeDs = () => storeDs();

  // ——— Simülasyon ve Monte Carlo ———
  function rebuild() {
    errMsg = '';
    try {
      const ds = activeDs(); if (state.calibrate && !ds) state.calibrate = false;
      sims = {};
      for (const k of keys()) { const cfg = cfgOf(k, state.calibrate ? ds : null); const sim = createSimulation(buildScenario(cfg, cfg.seed), { record: true }); sim.run(); sims[k] = { sim, cfg }; }
    } catch (e) { errMsg = e.message; sims = {}; }
    state.t = Math.min(state.t, state.global.steps);
    for (const k of keys()) {
      const v = views[k]; if (!v) continue;
      if (!sims[k]) { v.setSimulation(null); continue; }
      const follow = k === 'B' && sims.A && views.A && sameEdges(sims.A.sim.net, sims.B.sim.net) ? views.A : null;
      v.setSimulation(sims[k].sim, { follow, seed: state.global.seed }); v.setOptions(state.view);
    }
    updateBadge(); updateStep(true); renderTransport(); drawResults();
  }
  function scheduleRebuild() { clearTimeout(simTimer); simTimer = setTimeout(() => { if (destroyed) return; rebuild(); scheduleMc(); }, 120); }
  function scheduleMc() { clearTimeout(mcTimer); mcTimer = setTimeout(runMc, 380); mc = mc ? { ...mc, stale: true } : null; drawResults(); }
  async function runMc() {
    if (destroyed || errMsg || !sims.A) return; const ds = activeDs(); const useDs = state.calibrate ? ds : null;
    statusEl.textContent = t('dyn.stale'); bar.style.width = '0%';
    try {
      const A = cfgOf('A', useDs), B = state.mode === 'compare' ? cfgOf('B', useDs) : null;
      const res = await client.run({ kind: B ? 'compare' : 'single', cfgA: A, cfgB: B, reps: state.reps, baseSeed: state.global.seed, onProgress: (d, tt) => { statusEl.textContent = t('dyn.mc.running', { done: d, total: tt }); bar.style.width = (100 * d / tt) + '%'; } });
      if (destroyed) return; mc = B ? { kind: 'compare', A: res.A, B: res.B, diff: res.pairedFinalDifference, note: res.note } : { kind: 'single', A: res }; statusEl.textContent = ''; bar.style.width = '0%'; drawResults();
    } catch (e) { if (e.message !== 'cancelled') { statusEl.textContent = t('dyn.err', { msg: e.message }); } }
  }

  // ——— Rozet / başlık ———
  function updateBadge() {
    const cal = state.calibrate && activeDs(); badge.className = 'src-badge' + (cal ? ' cal' : '');
    badge.replaceChildren(icon(cal ? 'integrity' : 'info', 15), cal ? (activeDs().testMode ? t('dyn.src.calibratedTest') : t('dyn.src.calibrated')) : t('dyn.src.assumed'));
    fsBtn.replaceChildren(icon(root.classList.contains('presenting') ? 'exitfs' : 'fullscreen', 17), root.classList.contains('presenting') ? t('dyn.fsExit') : t('dyn.fs'));
  }

  // ——— Kontrol rafı ———
  function changed() { scheduleRebuild(); }
  const field = (lbl, input, { out, hint, off, id } = {}) => h('div', { class: 'field', 'data-off': off ? 'true' : null }, h('div', { class: 'f-row' }, h('label', { for: id }, lbl), out || null), input, hint ? h('div', { class: 'hint' }, hint) : null);
  function slider({ id, lbl, min, max, step, get, set, fmt, hint, off }) {
    const out = h('output', { for: id }, fmt(get())), inp = h('input', { type: 'range', id, min, max, step, value: get(), onInput: () => { const v = +inp.value; set(v); out.textContent = fmt(v); changed(); } });
    return field(lbl, inp, { out, hint, off, id });
  }
  function select({ id, lbl, options, get, set, structural = true }) {
    const sel = h('select', { id, onChange: () => { set(sel.value); if (structural) renderRail(); changed(); } }, ...options.map(([v, l]) => h('option', { value: v, selected: v === get() }, l))); return field(lbl, sel, { id });
  }
  function seg({ lbl, options, get, set, structural = true }) {
    const wrap = h('div', { class: 'seg', role: 'group', 'aria-label': lbl, style: { display: 'flex' } }); const draw = () => options.forEach(([v], i) => wrap.children[i].setAttribute('aria-pressed', String(v === get())));
    options.forEach(([v, l]) => wrap.append(h('button', { type: 'button', style: { flex: 1 }, onClick: () => { set(v); draw(); if (structural) renderRail(); changed(); } }, l))); draw();
    return h('div', { class: 'field' }, h('div', { class: 'f-row' }, h('span', null, lbl)), wrap);
  }
  const check = ({ lbl, get, set, disabled, structural }) => { const i = h('input', { type: 'checkbox', checked: get(), disabled, onChange: () => { set(i.checked); if (structural) renderRail(); changed(); } }); return h('label', { class: 'check' }, i, h('span', null, lbl)); };
  function group(id, title, ...children) {
    const d = h('details', { class: 'group', open: !state.closedGroups.has(id) }, h('summary', null, title), ...children);
    d.addEventListener('toggle', () => { d.open ? state.closedGroups.delete(id) : state.closedGroups.add(id); }); return d;
  }
  function renderRail() {
    const ek = state.mode === 'compare' ? state.editing : 'A', cur = state[ek], g = state.global, ds = activeDs(), nt = cur.network.type, np = NETWORK_PARAMS[nt] || [], locked = state.calibrate && ds;
    const head = h('div', { class: 'rail-head' },
      h('div', { class: 'seg', role: 'group', 'aria-label': 'mod' }, ...[['single', 'dyn.mode.single'], ['compare', 'dyn.mode.compare']].map(([m, k]) => h('button', { type: 'button', 'aria-pressed': String(state.mode === m), onClick: () => setMode(m) }, t(k)))));
    if (state.mode === 'compare') {
      head.append(select({ id: 'preset', lbl: t('dyn.preset'), get: () => state.preset, set: v => { if (v !== 'custom') { applyPreset(v); } state.preset = v; }, options: [...PRESETS.map(p => [p.id, t('dyn.preset.' + p.id)]), ['custom', t('dyn.preset.custom')]] }),
        h('div', { class: 'seg', role: 'group', 'aria-label': t('dyn.editing') }, ...['A', 'B'].map(k => h('button', { type: 'button', 'aria-pressed': String(state.editing === k), onClick: () => { state.editing = k; renderRail(); } }, t('dyn.editing') + ' ' + k))));
    }
    const netOptions = ALL_NETWORK_TYPES.map(v => [v, t('dyn.net.' + v)]);
    const gNet = group('net', t('dyn.g.network'),
      select({ id: 'type', lbl: t('dyn.p.type'), options: netOptions, get: () => cur.network.type, set: v => { cur.network.type = v; markCustom(); } }),
      seg({ lbl: t('dyn.p.n'), options: [20, 30, 50, 100, 200].map(v => [v, String(v)]), get: () => g.n, set: v => { g.n = v; cur.seeds.count = Math.min(cur.seeds.count, v); if (state.B) state.B.seeds.count = Math.min(state.B.seeds.count, v); } }),
      np.includes('meanDegree') ? slider({ id: 'k', lbl: t('dyn.p.k'), min: 2, max: 12, step: 2, get: () => cur.network.meanDegree, set: v => { cur.network.meanDegree = v; markCustom(); }, fmt: v => String(v) }) : null,
      np.includes('rewire') ? slider({ id: 'rw', lbl: t('dyn.p.rewire'), min: 0, max: 1, step: 0.05, get: () => cur.network.rewire, set: v => { cur.network.rewire = v; markCustom(); }, fmt: v => num(v, 2) }) : null,
      np.includes('m') ? slider({ id: 'm', lbl: t('dyn.p.m'), min: 1, max: 6, step: 1, get: () => cur.network.m, set: v => { cur.network.m = v; markCustom(); }, fmt: v => String(v) }) : null,
      np.includes('groups') ? slider({ id: 'gr', lbl: t('dyn.p.groups'), min: 2, max: 10, step: 1, get: () => cur.network.groups, set: v => { cur.network.groups = v; markCustom(); }, fmt: v => String(v) }) : null,
      np.includes('mixing') ? slider({ id: 'mx', lbl: t('dyn.p.mixing'), min: 0.01, max: 0.5, step: 0.01, get: () => cur.network.mixing, set: v => { cur.network.mixing = v; markCustom(); }, fmt: v => pct(v, 0) }) : null);
    const gSeeds = group('seeds', t('dyn.g.seeds'),
      slider({ id: 'sc', lbl: t('dyn.p.seedCount'), min: 0, max: Math.min(g.n, 40), step: 1, get: () => cur.seeds.count, set: v => { cur.seeds.count = v; markCustom(); }, fmt: v => String(v) }),
      select({ id: 'ss', lbl: t('dyn.p.strategy'), options: SEED_STRATEGY_IDS.map(v => [v, t('dyn.str.' + v)]), get: () => cur.seeds.strategy, set: v => { cur.seeds.strategy = v; markCustom(); } }),
      check({ lbl: t('dyn.p.committed'), get: () => cur.agents.seedsCommitted, set: v => { cur.agents.seedsCommitted = v; markCustom(); } }));
    const ag = cur.agents;
    const gNorm = group('norm', t('dyn.g.norm'),
      locked ? h('div', { class: 'hint', style: { paddingBottom: '6px' } }, t('dyn.cal.locked')) : null,
      slider({ id: 'th', lbl: t('dyn.p.thr'), min: 0.05, max: 0.9, step: 0.01, get: () => ag.thresholdMean, set: v => { ag.thresholdMean = v; markCustom(); }, fmt: v => pct(v, 0), hint: t('dyn.p.thrHint'), off: locked }),
      slider({ id: 'het', lbl: t('dyn.p.het'), min: 0, max: 0.4, step: 0.01, get: () => ag.heterogeneity, set: v => { ag.heterogeneity = v; markCustom(); }, fmt: v => num(v, 2), off: locked }),
      seg({ lbl: t('dyn.p.exposure'), options: [['fraction', t('dyn.exp.fraction')], ['count', t('dyn.exp.count')]], get: () => ag.exposure, set: v => { ag.exposure = v; markCustom(); } }),
      seg({ lbl: t('dyn.p.rule'), options: [['threshold', t('dyn.rule.threshold')], ['logistic', t('dyn.rule.logistic')]], get: () => ag.rule, set: v => { ag.rule = v; markCustom(); } }),
      ag.rule === 'logistic' ? slider({ id: 'st', lbl: t('dyn.p.steep'), min: 2, max: 40, step: 1, get: () => ag.steepness, set: v => { ag.steepness = v; markCustom(); }, fmt: v => String(v) }) : null,
      slider({ id: 'rv', lbl: t('dyn.p.reversion'), min: 0, max: 1, step: 0.05, get: () => ag.reversion, set: v => { ag.reversion = v; markCustom(); }, fmt: v => pct(v, 0) }),
      slider({ id: 'sp', lbl: t('dyn.p.spont'), min: 0, max: 0.2, step: 0.005, get: () => ag.spontaneous, set: v => { ag.spontaneous = v; markCustom(); }, fmt: v => pct(v, 1) }));
    const gRun = group('run', t('dyn.g.run'),
      slider({ id: 'steps', lbl: t('dyn.p.steps'), min: 5, max: 100, step: 1, get: () => g.steps, set: v => { g.steps = v; }, fmt: v => String(v) }),
      slider({ id: 'tg', lbl: t('dyn.p.target'), min: 0.1, max: 1, step: 0.05, get: () => g.target, set: v => { g.target = v; }, fmt: v => pct(v, 0) }),
      seg({ lbl: t('dyn.p.update'), options: [['sync', t('dyn.upd.sync')], ['async', t('dyn.upd.async')]], get: () => g.update, set: v => { g.update = v; } }),
      (() => { const inp = h('input', { type: 'number', id: 'seedn', min: 0, max: 4294967295, value: g.seed, onChange: () => { g.seed = Math.max(0, Math.floor(+inp.value) || 0); changed(); } }); const re = h('button', { class: 'btn', type: 'button', onClick: () => { g.seed = 1 + Math.floor(Math.random() * 99999); inp.value = g.seed; changed(); } }, icon('swap', 15), t('dyn.reseed')); return field(t('dyn.p.seed'), h('div', { style: { display: 'grid', gridTemplateColumns: '1fr auto', gap: '8px' } }, inp, re), { id: 'seedn' }); })(),
      seg({ lbl: t('dyn.p.reps'), options: [100, 200, 500, 1000].map(v => [v, String(v)]), get: () => state.reps, set: v => { state.reps = v; }, structural: false }),
      check({ lbl: t('dyn.p.resample'), get: () => g.resample, set: v => { g.resample = v; } }));
    const gView = group('view', t('dyn.g.view'),
      check({ lbl: t('dyn.v.degree'), get: () => state.view.sizeByDegree, set: v => { state.view.sizeByDegree = v; Object.values(views).forEach(x => x.setOptions(state.view)); }, structural: false }),
      check({ lbl: t('dyn.v.center'), get: () => state.view.highlight, set: v => { state.view.highlight = v; Object.values(views).forEach(x => x.setOptions(state.view)); renderPanelLegend(); }, structural: false }));
    const calBody = ds ? [check({ lbl: t('dyn.cal.use'), get: () => state.calibrate, set: v => { state.calibrate = v; }, structural: true }), ds.testMode ? h('div', { class: 'hint' }, t('dyn.cal.test')) : null,
      h('details', { class: 'explain', style: { marginTop: '6px' } }, h('summary', null, t('dyn.cal.assump')), h('ol', { class: 'hint', style: { paddingLeft: '18px' } }, ...(getLang() === 'tr' ? CALIBRATION_ASSUMPTIONS : CAL_EN).map(a => h('li', null, a))))] : [h('div', { class: 'hint' }, t('dyn.cal.off'))];
    const gCal = group('cal', t('dyn.g.cal'), ...calBody);
    rail.replaceChildren(head, gNet, gSeeds, gNorm, gRun, gCal, gView);
  }
  function markCustom() { if (state.mode === 'compare' && state.preset !== 'custom') { state.preset = 'custom'; const sel = rail.querySelector('#preset'); if (sel) sel.value = 'custom'; } }
  function setMode(m) {
    if (m === state.mode) return; state.mode = m; drawDuelBtn(); root.classList.toggle('compare', m === 'compare'); if (m === 'compare') { if (!state.B) applyPreset(state.preset); } else state.editing = 'A';
    buildPanels(); renderRail(); rebuild(); scheduleMc();
  }

  // ——— Ağ panelleri ———
  function lgIcon(kind) {
    const svg = s('svg', { viewBox: '0 0 16 16', class: 'lg-i', 'aria-hidden': 'true' });
    if (kind === 'silent') svg.append(s('circle', { cx: 8, cy: 8, r: 4, fill: '#0f2b2b', stroke: '#79a8a4', 'stroke-width': 1.5 }));
    if (kind === 'defender') svg.append(s('circle', { cx: 8, cy: 8, r: 5, fill: '#f5a623' }));
    if (kind === 'seed') svg.append(s('circle', { cx: 8, cy: 8, r: 4, fill: '#f5a623' }), s('circle', { cx: 8, cy: 8, r: 6.4, fill: 'none', stroke: '#fff', 'stroke-width': 1.4 }));
    if (kind === 'new') svg.append(s('circle', { cx: 8, cy: 8, r: 3.2, fill: '#f5a623' }), s('circle', { cx: 8, cy: 8, r: 6.4, fill: 'none', stroke: '#ffd27a', 'stroke-width': 1.4, opacity: 0.8 }));
    if (kind === 'rev') svg.append(s('circle', { cx: 8, cy: 8, r: 3.4, fill: '#0f2b2b', stroke: '#79a8a4', 'stroke-width': 1.4 }), s('circle', { cx: 8, cy: 8, r: 6.4, fill: 'none', stroke: '#ffd27a', 'stroke-width': 1.4, 'stroke-dasharray': '2.5 2.5' }));
    if (kind === 'hub') svg.append(s('circle', { cx: 8, cy: 8, r: 3.4, fill: '#0f2b2b', stroke: '#79a8a4', 'stroke-width': 1.4 }), s('circle', { cx: 8, cy: 8, r: 6.4, fill: 'none', stroke: '#5eead4', 'stroke-width': 1.4 }));
    if (kind === 'peri') svg.append(s('circle', { cx: 8, cy: 8, r: 3.4, fill: '#0f2b2b', stroke: '#79a8a4', 'stroke-width': 1.4 }), s('circle', { cx: 8, cy: 8, r: 6.4, fill: 'none', stroke: '#9db8b5', 'stroke-width': 1.2, 'stroke-dasharray': '2 2.5' }));
    return svg;
  }
  const legendItems = () => [['silent', 'dyn.l.silent'], ['defender', 'dyn.l.defender'], ['seed', 'dyn.l.seed'], ['new', 'dyn.l.new'], ['rev', 'dyn.l.rev'], ...(state.view.highlight ? [['hub', 'dyn.l.hub'], ['peri', 'dyn.l.peri']] : [])];
  function renderPanelLegend() { for (const k of keys()) panels[k]?.legend.replaceChildren(...legendItems().map(([i, l]) => h('span', null, lgIcon(i), t(l)))); }
  function buildPanels() {
    Object.values(views).forEach(v => v.destroy()); views = {}; panels = {}; clear(panelsEl);
    for (const k of keys()) {
      const canvas = h('canvas', { role: 'img', 'aria-label': t('dyn.title') + ' ' + k }), tip = h('div', { class: 'node-tip' }), tagText = h('span'), big = h('div', { class: 'big' }), small = h('div', { class: 'small' }), badgeEl = h('div');
      const legend = h('div', { class: 'net-legend', 'aria-label': 'legend' });
      const wrap = h('div', { class: 'net-wrap' }, canvas, h('div', { class: 'net-head' }, h('div', { class: 'net-tag' }, state.mode === 'compare' ? h('b', null, k) : icon('dynamics', 16), tagText)), tip);
      const foot = h('figcaption', { class: 'net-foot' }, h('div', { class: 'readout' }, big, h('div', { class: 'ro-col' }, small, badgeEl)), legend);
      const fig = h('figure', { class: ['net-panel', state.mode === 'compare' && state.editing === k && 'active'] }, wrap, foot); panelsEl.append(fig);
      const v = new NetView(canvas, { onHover: info => {
        if (!info) { tip.classList.remove('on'); return; } const st = info.state === 1;
        const when = st && info.adoptedAt > 0 ? t('dyn.tip.when', { t: info.adoptedAt }) : '';
        tip.textContent = t('dyn.tip', { i: info.index + 1, d: info.degree, th: info.threshold === Infinity ? '∞' : pct(info.threshold, 0), state: (st ? t('dyn.tip.on', { when }) : t('dyn.tip.off')) + (info.seed ? t('dyn.tip.seed') : '') });
        tip.style.left = info.x + 'px'; tip.style.top = info.y + 'px'; tip.classList.add('on'); } });
      views[k] = v; panels[k] = { fig, canvas, tagText, big, small, badgeEl, legend };
    }
    renderPanelLegend();
  }
  function describe(k) { const c = state[k]; return `${t('dyn.net.' + c.network.type)} · ${c.seeds.count} · ${t('dyn.str.' + c.seeds.strategy)}`; }
  function updateStep(announce = false) {
    const T = state.global.steps;
    for (const k of keys()) {
      const p = panels[k], sm = sims[k]; if (!p) continue; p.tagText.textContent = describe(k); p.fig.classList.toggle('active', state.mode === 'compare' && state.editing === k);
      if (!sm) { p.big.textContent = '—'; p.small.textContent = errMsg ? t('dyn.err', { msg: errMsg }) : ''; p.badgeEl.replaceChildren(); continue; }
      views[k].setStep(state.t); const f = sm.sim.frac[state.t], n = nodeCount(), a = Math.round(f * n), sum = summarize(sm.sim), hit = sm.sim.frac.findIndex(x => x >= state.global.target - 1e-12);
      p.big.textContent = pct(f, 0); p.small.replaceChildren(h('div', null, t('dyn.r.step', { t: state.t, T })), h('div', null, t('dyn.r.count', { a, n })));
      const atEnd = state.t >= T, reached = hit >= 0 && state.t >= hit;
      p.badgeEl.replaceChildren(atEnd ? h('span', { class: ['state', sum.outcome === 'spread' && 'spread'] }, t('dyn.o.' + sum.outcome)) : reached ? h('span', { class: 'state spread' }, t('dyn.r.reached', { t: hit })) : (state.playing ? h('span', { class: 'state' }, t('dyn.r.running')) : ''));
      p.canvas.setAttribute('aria-label', `${label(k)} ${t('dyn.r.step', { t: state.t, T })}: ${t('dyn.r.count', { a, n })}`.trim());
    }
    charts.spread?.setCursor(state.t); if (scrub) { scrub.value = state.t; scrub.max = T; scrubOut.textContent = t('dyn.r.step', { t: state.t, T }); }
    if (announce || !state.playing) live.textContent = keys().filter(k => sims[k]).map(k => `${label(k)} ${t('dyn.r.step', { t: state.t, T })}: ${t('dyn.r.count', { a: Math.round(sims[k].sim.frac[state.t] * nodeCount()), n: nodeCount() })}`).join(' · ');
  }

  // ——— Oynatma ———
  let scrub = null, scrubOut = null, playBtn = null;
  const setT = v => { state.t = Math.max(0, Math.min(state.global.steps, v)); updateStep(); };
  function play() {
    if (!sims.A) return; if (state.t >= state.global.steps) setT(0); state.playing = true; renderTransportBtn();
    const tick = () => { if (!state.playing || destroyed) return; if (state.t >= state.global.steps) { state.playing = false; renderTransportBtn(); updateStep(true); return; } setT(state.t + 1); timer = setTimeout(tick, 1000 / state.speed); };
    clearTimeout(timer); timer = setTimeout(tick, 250);
  }
  function pause() { state.playing = false; clearTimeout(timer); renderTransportBtn(); updateStep(true); }
  const toggle = () => (state.playing ? pause() : play());
  function renderTransportBtn() { if (!playBtn) return; const mid = state.t > 0 && state.t < state.global.steps; playBtn.replaceChildren(icon(state.playing ? 'pause' : 'play', 17), state.playing ? t('dyn.pause') : mid ? t('dyn.resume') : t('dyn.play')); }
  function renderTransport() {
    playBtn = h('button', { class: 'btn primary', type: 'button', onClick: toggle });
    const stepBtn = h('button', { class: 'btn', type: 'button', onClick: () => { pause(); setT(state.t + 1); } }, icon('step', 17), t('dyn.step'));
    const resetBtn = h('button', { class: 'btn', type: 'button', onClick: () => { pause(); setT(0); } }, icon('reset', 16), t('dyn.reset'));
    const rerunBtn = h('button', { class: 'btn', type: 'button', onClick: () => { pause(); rebuild(); setT(0); play(); } }, t('dyn.rerun'));
    scrub = h('input', { type: 'range', min: 0, max: state.global.steps, step: 1, value: state.t, 'aria-label': t('dyn.scrub'), onInput: () => { pause(); setT(+scrub.value); } }); scrubOut = h('span');
    const speed = h('div', { class: 'speed' }, t('dyn.speed'), h('div', { class: 'seg', role: 'group', 'aria-label': t('dyn.speed') }, ...[1, 2, 4, 8].map(v => h('button', { type: 'button', 'aria-pressed': String(state.speed === v), onClick: e => { state.speed = v; [...e.currentTarget.parentElement.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, '×' + v))));
    transportEl.replaceChildren(playBtn, stepBtn, resetBtn, rerunBtn, h('div', { class: 'scrub' }, h('div', { class: 'f-row' }, h('span', null, t('dyn.scrub')), scrubOut), scrub), speed, h('span', { class: 'keys-hint' }, t('dyn.keys')));
    renderTransportBtn(); scrubOut.textContent = t('dyn.r.step', { t: state.t, T: state.global.steps });
  }

  // ——— Sonuçlar ———
  const statusEl = h('div', { class: 'mc-status', role: 'status' }), bar = h('i'), barWrap = h('div', { class: 'mc-bar' }, bar);
  const chartHost = h('div'), histHost = h('div'), sumHost = h('div'), exportHost = h('div');
  resultsEl.append(h('div', { class: 'panel' }, h('h2', null, t('dyn.c.spread')), chartHost), h('div', { class: 'panel' }, h('h2', null, t('dyn.c.final')), histHost),
    h('div', { class: 'panel wide' }, h('h2', null, t('dyn.mc.title')), statusEl, barWrap, sumHost), h('div', { class: 'panel wide exports' }, h('h2', null, t('dyn.ex.title')), exportHost));
  function drawResults() {
    const T = state.global.steps, cmp = state.mode === 'compare';
    const specSeries = [], specBands = [];
    if (mc) for (const k of keys()) { const r = mc[k]; if (!r) continue;
      specBands.push({ name: `${label(k)} ${t('dyn.c.b90')}`.trim(), color: color(k), lo: r.bands.p5, hi: r.bands.p95, opacity: 0.08, legend: !cmp });
      specBands.push({ name: `${label(k)} ${t('dyn.c.b50')}`.trim(), color: color(k), lo: r.bands.p25, hi: r.bands.p75, opacity: 0.2 });
      specSeries.push({ name: `${label(k)} ${t('dyn.c.median')}`.trim().replace(/^./, c => c.toUpperCase()), color: color(k), values: r.median, endDot: false }); }
    if (!cmp && sims.A) specSeries.push({ name: t('dyn.c.run'), color: 'var(--text)', values: sims.A.sim.frac, progressive: true });
    const spec = { ariaLabel: t('dyn.c.spread'), height: 280, x: { min: 0, max: T, title: t('dyn.c.x') }, y: { min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], format: v => pct(v, 0) }, series: specSeries, bands: specBands, refLines: [{ y: state.global.target, label: `${t('dyn.c.target')} ${pct(state.global.target, 0)}` }], tooltipX: i => `${t('dyn.c.x')} ${i}` };
    if (!charts.spread) charts.spread = lineChart(chartHost, spec); else charts.spread.update(spec); charts.spread.setCursor(state.t);
    const cats = Array.from({ length: 20 }, (_, i) => String(i * 5)), groups = mc ? keys().filter(k => mc[k]).map(k => ({ name: cmp ? k : t('dyn.c.reps'), color: color(k), values: mc[k].final.histogram20.map(v => v / mc[k].reps) })) : [];
    const hspec = { ariaLabel: t('dyn.c.final'), height: 280, categories: groups.length ? cats : [], groups, x: { title: t('dyn.c.xbin') }, y: { format: v => pct(v, 0) } };
    if (!charts.hist) charts.hist = barChart(histHost, hspec); else charts.hist.update(hspec);
    drawSummary(); drawExports();
  }
  function drawSummary() {
    if (!mc) { sumHost.replaceChildren(h('p', { class: 'note' }, errMsg ? t('dyn.err', { msg: errMsg }) : t('dyn.stale'))); return; }
    const cmp = mc.kind === 'compare', ks = keys().filter(k => mc[k]), stale = mc.stale;
    const tiles = h('div', { class: 'tiles', style: stale ? { opacity: 0.5 } : null }, ...ks.flatMap(k => { const r = mc[k]; return [
      h('div', { class: 'tile' }, h('div', { class: 'v' }, pct(r.reachedTargetRate, 0)), h('div', { class: 'l' }, h('span', { class: 'tag', style: { borderColor: color(k) } }), `${cmp ? k + ' · ' : ''}${t('dyn.mc.reached')} (${pct(state.global.target, 0)}) — ${t('dyn.mc.of', { x: int(r.reachedCount), n: int(r.reps) })}`)),
      h('div', { class: 'tile' }, h('div', { class: 'v' }, pct(r.final.median, 0)), h('div', { class: 'l' }, `${cmp ? k + ' · ' : ''}${t('dyn.mc.medFinal')}`)),
      h('div', { class: 'tile' }, h('div', { class: 'v' }, r.timeToTarget.medianAmongReached === null ? '—' : String(r.timeToTarget.medianAmongReached)), h('div', { class: 'l' }, `${cmp ? k + ' · ' : ''}${t('dyn.mc.time')}`))]; }));
    const cls = ['spread', 'partial', 'stalled', 'regressed'];
    const table = h('table', { class: 'out-table' }, h('caption', { class: 'sr-only' }, t('dyn.mc.outcomes')), h('thead', null, h('tr', null, h('th', { scope: 'col' }, t('dyn.mc.outcomes')), ...ks.map(k => h('th', { scope: 'col' }, cmp ? k : t('dyn.c.reps'))))),
      h('tbody', null, ...cls.map(c => h('tr', null, h('td', null, t('dyn.o.' + c)), ...ks.map(k => { const r = mc[k], v = r.outcomes[c] / r.reps; return h('td', null, h('span', { class: 'bar', style: { width: Math.round(v * 90) + 'px', background: color(k) } }), pct(v, 0)); })))));
    const diff = cmp && mc.diff ? h('p', { class: 'note', style: { marginTop: '10px' } }, h('b', null, t('dyn.mc.diff') + ': '), t('dyn.mc.diffText', { mean: signed(mc.diff.mean, 2), lo: signed(mc.diff.p5, 2), hi: signed(mc.diff.p95, 2), a: Math.round(mc.diff.shareAGreater * 100), e: Math.round(mc.diff.shareEqual * 100), b: Math.round(mc.diff.shareBGreater * 100) })) : null;
    drawDuel();
    sumHost.replaceChildren(...[tiles, table, diff, h('p', { class: 'note', style: { marginTop: '10px', fontSize: '.88rem' } }, t('dyn.mc.note'))].filter(Boolean));
  }
  function drawDuelBtn() { duelBtn.replaceChildren(icon(state.mode === 'compare' ? 'dynamics' : 'chart', 16), t(state.mode === 'compare' ? 'dyn.duel.single' : 'dyn.duel.btn')); duelBtn.setAttribute('aria-pressed', String(state.mode === 'compare')); }
  // Karşılaştırma şeridi: iki ağın Monte Carlo sonuçları ve farkı ağların hemen altında (değerler çalışan motorun mc sonucundan)
  function drawDuel() {
    if (state.mode !== 'compare') { duelEl.hidden = true; duelEl.replaceChildren(); return; }
    duelEl.hidden = false;
    const chips = h('div', { class: 'duel-presets', role: 'group', 'aria-label': t('dyn.preset') }, h('span', { class: 'flabel' }, t('dyn.duel.pick')),
      ...PRESETS.map(p => h('button', { type: 'button', class: 'duel-chip', 'data-preset': p.id, 'aria-pressed': String(state.preset === p.id), onClick: () => { if (state.preset === p.id) return; applyPreset(p.id); buildPanels(); renderRail(); rebuild(); scheduleMc(); } }, t('dyn.preset.' + p.id))));
    const ready = mc && mc.kind === 'compare' && mc.A && mc.B, stale = !ready || mc.stale;
    const side = k => { const r = ready ? mc[k] : null; return h('div', { class: ['duel-side', 'd-' + k] }, h('div', { class: 'duel-k' }, h('b', null, k), h('span', null, describe(k))),
      h('div', { class: 'duel-v' }, r ? pct(r.reachedTargetRate, 0) : '—'), h('div', { class: 'duel-l' }, t('dyn.duel.reach', { tg: pct(state.global.target, 0), n: r ? r.reps : state.reps })),
      h('div', { class: 'duel-m' }, t('dyn.duel.med', { f: r ? pct(r.final.median, 0) : '—', s: r && r.timeToTarget.medianAmongReached !== null ? String(r.timeToTarget.medianAmongReached) : '—' }))); };
    const d = ready ? (mc.A.reachedTargetRate - mc.B.reachedTargetRate) * 100 : NaN;
    const mid = h('div', { class: 'duel-mid' }, h('div', { class: 'duel-l' }, t('dyn.duel.diff')), h('div', { class: 'duel-dv' }, Number.isFinite(d) ? signed(d, 0) + ' ' + t('dyn.duel.pp') : '—'),
      ready && mc.diff ? h('div', { class: 'duel-m' }, t('dyn.duel.paired', { a: Math.round(mc.diff.shareAGreater * 100), e: Math.round(mc.diff.shareEqual * 100), b: Math.round(mc.diff.shareBGreater * 100) })) : null);
    duelEl.replaceChildren(h('div', { class: 'duel-head' }, h('h2', null, t('dyn.duel.title')), stale ? h('span', { class: 'busy' }, h('i', { class: 'spin', 'aria-hidden': 'true' }), t('dyn.duel.wait')) : null), chips,
      h('div', { class: 'duel-row', style: stale ? { opacity: 0.55 } : null }, side('A'), mid, side('B')), h('p', { class: 'duel-note' }, t('dyn.duel.note')));
  }
  function drawExports() {
    const ok = !!mc && !mc.stale && !errMsg, dis = !ok;
    const json = h('button', { class: 'btn', type: 'button', disabled: dis, onClick: exportJson }, icon('download', 16), t('dyn.ex.json')), csv = h('button', { class: 'btn', type: 'button', disabled: dis, onClick: exportCsv }, icon('download', 16), t('dyn.ex.csv')), png = h('button', { class: 'btn', type: 'button', onClick: exportPng }, icon('camera', 16), t('dyn.ex.png'));
    exportHost.replaceChildren(h('div', { class: 'export-row' }, json, csv, png));
  }
  function exportJson() {
    const ds = activeDs(), use = state.calibrate ? ds : null, stamp = `dkk-nexus-dynamics-${state.global.seed}`;
    const A = exportResult(cfgOf('A', use), mc.A);
    const out = mc.kind === 'compare' ? { engine: ENGINE_VERSION, exported_at: new Date().toISOString(), mode: 'compare', preset: state.preset, random_seed: state.global.seed, disclaimer: DISCLAIMER, A, B: exportResult(cfgOf('B', use), mc.B), paired_final_difference: mc.diff, note: mc.note } : A;
    download(stamp + '.json', JSON.stringify(out, null, 2), 'application/json');
  }
  function exportCsv() {
    const ks = keys(), cols = r => [r.median, r.bands.p5, r.bands.p25, r.bands.p75, r.bands.p95], head = ['adim', ...ks.flatMap(k => ['medyan', 'p5', 'p25', 'p75', 'p95'].map(c => (ks.length > 1 ? k + '_' : '') + c))], rows = [head.join(',')];
    for (let i = 0; i <= state.global.steps; i++) rows.push([i, ...ks.flatMap(k => cols(mc[k]).map(a => +a[i].toFixed(6)))].join(','));
    download(`dkk-nexus-dynamics-${state.global.seed}.csv`, rows.join('\n') + '\n', 'text/csv');
  }
  async function exportPng() {
    const ks = keys().filter(k => views[k]?.sim), cv = ks.map(k => views[k].canvas), W = cv.reduce((a, c) => a + c.width, 0), H = Math.max(...cv.map(c => c.height)) + 64, out = document.createElement('canvas'); out.width = W; out.height = H; const g = out.getContext('2d');
    g.fillStyle = '#0b1f20'; g.fillRect(0, 0, W, H); let x = 0; cv.forEach(c => { views[ks[cv.indexOf(c)]].render(); g.drawImage(c, x, 0); x += c.width; });
    g.fillStyle = '#a9c0be'; g.font = '16px sans-serif'; g.fillText(`DKK NEXUS Dynamics · seed ${state.global.seed} · ${t('dyn.src.assumed')}`, 16, H - 36); g.fillText(DISCLAIMER.slice(0, 150) + '…', 16, H - 14);
    out.toBlob(b => download(`dkk-nexus-dynamics-${state.global.seed}.png`, b, 'image/png'));
  }

  // ——— Yardım ———
  function helpEl() {
    const sec = (a, b) => [h('h3', null, t(a)), h('p', null, t(b))];
    return h('details', { class: 'explain help' }, h('summary', null, icon('info', 17), t('dyn.help.title')), h('div', { class: 'note' }, ...sec('dyn.help.model', 'dyn.help.modelP1'), ...sec('dyn.help.net', 'dyn.help.netP'), ...sec('dyn.help.read', 'dyn.help.readP'), ...sec('dyn.help.not', 'dyn.help.notP')));
  }

  // ——— Tam ekran / sunum modu ———
  function setPresenting(on) { root.classList.toggle('presenting', on); document.documentElement.classList.toggle('presenting', on); updateBadge(); Object.values(views).forEach(v => v.resize()); }
  function toggleFs() {
    const on = !root.classList.contains('presenting');
    if (on) { if (root.requestFullscreen) root.requestFullscreen().catch(() => setPresenting(true)); else setPresenting(true); } else { if (document.fullscreenElement) document.exitFullscreen(); else setPresenting(false); }
  }
  const onFs = () => setPresenting(document.fullscreenElement === root);
  const onKey = e => {
    const tag = (e.target.tagName || '').toLowerCase(); if (['input', 'select', 'textarea', 'button', 'summary'].includes(tag) && e.key === ' ') return; if (['input', 'select', 'textarea'].includes(tag)) return;
    if (e.key === ' ') { e.preventDefault(); toggle(); } else if (e.key === 'ArrowRight') { pause(); setT(state.t + 1); } else if (e.key === 'ArrowLeft') { pause(); setT(state.t - 1); } else if (e.key.toLowerCase() === 'r') { pause(); setT(0); } else if (e.key === 'Escape' && root.classList.contains('presenting') && !document.fullscreenElement) setPresenting(false);
  };
  document.addEventListener('fullscreenchange', onFs); window.addEventListener('keydown', onKey);
  const unsub = store.subscribe(() => { if (state.calibrate && !activeDs()) state.calibrate = false; renderRail(); rebuild(); scheduleMc(); });

  // ——— Başlat ———
  drawDuelBtn(); drawDuel();
  buildPanels(); renderRail(); renderTransport(); rebuild(); scheduleMc(); updateBadge();
  return { destroy() {
    destroyed = true; clearTimeout(timer); clearTimeout(mcTimer); clearTimeout(simTimer); client.cancel(); unsub(); document.removeEventListener('fullscreenchange', onFs); window.removeEventListener('keydown', onKey);
    Object.values(views).forEach(v => v.destroy()); Object.values(charts).forEach(c => c.destroy()); if (document.fullscreenElement === root) document.exitFullscreen().catch(() => {}); document.documentElement.classList.remove('presenting'); state.playing = false;
  } };
}
