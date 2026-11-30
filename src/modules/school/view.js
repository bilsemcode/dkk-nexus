// SchoolLab arayüzü — akıllı tahtaya uygun sınıf etkinliği.
// Bu ekran araştırma deposunu (store) KULLANMAZ: yüklenen veri setinden, analizlerden ve katılımcılardan tamamen bağımsızdır.
// Hiçbir kişi etiketlenmez/puanlanmaz; sayımlar yalnızca seçenek başına toplamdır ve yalnızca bu oturumun belleğinde tutulur.
import { h, download, clear } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { num, signed } from '../../ui/format.js';
import { t, getLang } from '../../app/i18n.js';
import './strings.js';
import { barChart } from '../../ui/charts.js';
import {
  STRATEGIES, NOTHING, TALLY_IDS, SCENARIOS, RED_LINES, AVOID, HELPLINES, HELPLINES_CHECKED, scenarioById, strategyById,
  emptyTally, tallyTotal, bump, supportiveShare, predictionGap, orderedSteps, defaultPlan, planText, buildSchoolExport,
} from '../../core/school/content.js';
import { runClass, repeatRuns, sweepSeeds, describeRun, normalizeParams, MAX_SEEDS, CLASS_N, CLASS_STEPS, MODEL_INFO } from '../../core/school/model.js';
import { NetView } from '../dynamics/netview.js';
import { SL, STEP_IDS, resetActivity } from './state.js';

const tx = o => o[getLang()] || o.tr;
const REPS = 100, SWEEP_REPS = 60;

export function mount(host) {
  if (!document.getElementById('res-css')) document.head.append(h('link', { id: 'res-css', rel: 'stylesheet', href: new URL('../research/research.css', import.meta.url).href }));
  if (!document.getElementById('sl-css')) document.head.append(h('link', { id: 'sl-css', rel: 'stylesheet', href: new URL('./school.css', import.meta.url).href }));
  const root = h('div', { class: 'view sl view-enter', 'data-size': String(SL.size) });
  const head = h('header', { class: 'res-head sl-head' }), tools = h('div', { class: 'sl-tools' }), nav = h('nav', { class: 'sl-nav', 'aria-label': t('sl.steps') }), body = h('div', { class: 'sl-body' }), foot = h('div', { class: 'sl-foot' });
  root.append(head, tools, nav, body, foot); host.append(root);
  let stepCtl = null, resetAsk = false;

  // ——— Başlık ———
  head.append(h('h1', null, icon('school', 28), t('sl.title')), h('p', { class: 'lead' }, t('sl.lead')),
    h('p', { class: 'rule' }, icon('info', 17), h('span', null, t('sl.rule'))), h('p', { class: 'note-s sl-indep' }, t('sl.indep') + ' ' + t('sl.limits')),
    guide());
  function guide() {
    const ul = items => h('ul', null, ...items.map(k => h('li', null, t(k))));
    return h('details', { class: 'sl-guide' }, h('summary', null, icon('file', 16), t('sl.guide')), h('div', { class: 'sl-guide-body' },
      h('p', null, t('sl.guide.time')), h('h3', null, t('sl.guide.rulesH')), ul(['sl.guide.r1', 'sl.guide.r2', 'sl.guide.r3', 'sl.guide.r4', 'sl.guide.r5']),
      h('h3', null, t('sl.guide.flowH')), h('ol', null, ...[1, 2, 3, 4, 5].map(i => h('li', null, t('sl.guide.f' + i)))), h('h3', null, t('sl.guide.debriefH')), ul(['sl.guide.d1', 'sl.guide.d2', 'sl.guide.d3'])));
  }

  // ——— Araç çubuğu: yazı boyutu, tam ekran, sıfırla ———
  const fsBtn = h('button', { class: 'btn', type: 'button', 'data-act': 'fs', onClick: toggleFs }), smaller = h('button', { class: 'btn icon', type: 'button', 'data-act': 'smaller', 'aria-label': t('sl.smaller'), title: t('sl.smaller'), onClick: () => setSize(SL.size - 1) }, 'A−'),
    larger = h('button', { class: 'btn icon', type: 'button', 'data-act': 'larger', 'aria-label': t('sl.larger'), title: t('sl.larger'), onClick: () => setSize(SL.size + 1) }, 'A+'), resetHost = h('span', { class: 'sl-reset' });
  tools.append(h('span', { class: 'sl-size', role: 'group', 'aria-label': t('sl.textSize') }, smaller, larger), fsBtn, resetHost);
  function setSize(v) { SL.size = Math.max(0, Math.min(2, v)); root.dataset.size = String(SL.size); smaller.disabled = SL.size === 0; larger.disabled = SL.size === 2; }
  function renderFs() { const on = root.classList.contains('presenting'); fsBtn.replaceChildren(icon(on ? 'exitfs' : 'fullscreen', 17), on ? t('sl.fsExit') : t('sl.fs')); fsBtn.setAttribute('aria-pressed', String(on)); }
  function setPresenting(on) { root.classList.toggle('presenting', on); document.documentElement.classList.toggle('presenting', on); renderFs(); }
  function toggleFs() {
    const on = !root.classList.contains('presenting');
    if (on) { if (root.requestFullscreen) root.requestFullscreen().catch(() => setPresenting(true)); else setPresenting(true); } else if (document.fullscreenElement) document.exitFullscreen(); else setPresenting(false);
  }
  const onFs = () => setPresenting(document.fullscreenElement === root);
  function renderReset() {
    clear(resetHost);
    if (!resetAsk) resetHost.append(h('button', { class: 'btn ghost', type: 'button', 'data-act': 'reset', onClick: () => { resetAsk = true; renderReset(); resetHost.querySelector('[data-act=reset-no]')?.focus(); } }, icon('reset', 16), t('sl.reset')));
    else resetHost.append(h('span', { class: 'sl-confirm', role: 'alertdialog', 'aria-label': t('sl.resetConfirm') }, h('span', null, t('sl.resetConfirm')),
      h('button', { class: 'btn danger', type: 'button', 'data-act': 'reset-yes', onClick: () => { resetAsk = false; resetActivity(); setSize(SL.size); renderReset(); renderNav(); renderStep(); } }, t('sl.resetYes')),
      h('button', { class: 'btn', type: 'button', 'data-act': 'reset-no', onClick: () => { resetAsk = false; renderReset(); resetHost.querySelector('[data-act=reset]')?.focus(); } }, t('sl.resetNo'))));
  }

  // ——— Adım gezintisi ———
  function renderNav() {
    clear(nav);
    nav.append(h('ol', { class: 'sl-steps' }, ...STEP_IDS.map((id, i) => h('li', null, h('button', { type: 'button', class: 'sl-step', 'data-step': id, 'aria-current': i === SL.step ? 'step' : null, onClick: () => go(i) },
      h('span', { class: 'sl-n', 'aria-hidden': 'true' }, String(i + 1)), h('span', null, t('sl.step.' + id)))))));
    clear(foot);
    foot.append(h('button', { class: 'btn sl-big', type: 'button', 'data-act': 'prev', disabled: SL.step === 0, onClick: () => go(SL.step - 1) }, t('sl.prev')), h('span', { class: 'sl-of' }, t('sl.stepOf', { i: SL.step + 1, n: STEP_IDS.length })),
      h('button', { class: 'btn primary sl-big', type: 'button', 'data-act': 'next', disabled: SL.step === STEP_IDS.length - 1, onClick: () => go(SL.step + 1) }, t('sl.next')));
  }
  function go(i) { const n = Math.max(0, Math.min(STEP_IDS.length - 1, i)); if (n === SL.step) return; SL.step = n; renderNav(); renderStep(); }

  function renderStep() {
    stepCtl?.destroy?.(); const id = STEP_IDS[SL.step]; stepCtl = { story: storyStep, pulse: pulseStep, steps: stepsStep, model: modelStep, plan: planStep }[id]();
    body.replaceChildren(stepCtl.node); body.dataset.step = id;
  }
  const refocus = sel => { const el = body.querySelector(sel); if (el) el.focus(); };
  const scName = () => tx(scenarioById(SL.scenario)).title;

  // ——— 1 · Senaryo ———
  function storyStep() {
    const sc = scenarioById(SL.scenario), c = tx(sc);
    const picker = h('div', { class: 'sl-pick', role: 'group', 'aria-label': t('sl.s1.pick') }, ...SCENARIOS.map(s => h('button', { type: 'button', class: 'sl-opt', 'aria-pressed': String(s.id === SL.scenario), 'data-sid': s.id, onClick: () => { SL.scenario = s.id; renderStep(); refocus(`[data-sid="${s.id}"]`); } }, tx(s).title)));
    const story = h('article', { class: 'card sl-story', 'aria-labelledby': 'sl-story-h' }, h('p', { class: 'sl-fiction' }, icon('info', 16), t('sl.s1.fiction')), h('h2', { id: 'sl-story-h' }, c.title), h('p', { class: 'sl-text', 'data-field': 'story' }, c.story), h('p', { class: 'sl-you' }, t('sl.s1.you')),
      h('div', { class: 'sl-twist' }, h('b', null, t('sl.s1.twist')), h('p', null, c.twist)));
    const red = h('section', { class: 'card sl-red', 'aria-labelledby': 'sl-red-h' }, h('h3', { id: 'sl-red-h' }, icon('warn', 17), t('sl.s1.redH')), h('ul', null, ...RED_LINES.map(r => h('li', null, tx(r)))), h('p', { class: 'note-s' }, t('sl.s1.redNote')));
    const node = h('div', { class: 'sl-grid2' }, h('div', { class: 'sl-col' }, h('h2', { class: 'sl-h' }, t('sl.s1.pick')), picker), h('div', { class: 'sl-col' }, sc.redline ? h('div', { class: 'banner err', role: 'status', 'data-field': 'redline' }, icon('warn', 17), h('div', null, t('sl.s1.redline'))) : null, story, red));
    return { node };
  }

  // ——— 2 · Sınıf nabzı ———
  function pulseStep() {
    const sid = SL.scenario, tallyOf = () => SL.tallies[sid] || (SL.tallies[sid] = emptyTally()), visible = () => !SL.hidden || !!SL.revealed[sid];
    let chart = null; const ct = {}, short = id => tx(strategyById(id)).short, full = id => tx(strategyById(id)).name;
    const totalEl = h('p', { class: 'sl-total', 'aria-live': 'polite', 'data-field': 'total' }), shareEl = h('p', { class: 'sl-share', 'data-field': 'share' }), chartHost = h('div', { class: 'chart-host' }), emptyEl = h('p', { class: 'note-s', 'data-field': 'nodata' }, t('sl.s2.noData'));
    const tiles = TALLY_IDS.map(id => {
      const name = full(id); ct[id] = h('b', { class: 'sl-ct', 'data-ct': id });
      return h('div', { class: ['sl-tile', id === NOTHING.id ? 'neutral' : ''], 'data-opt': id },
        h('div', { class: 'sl-tile-t' }, h('span', { class: 'sl-tile-name' }, name), h('span', { class: 'sl-tile-ct' }, ct[id])),
        h('div', { class: 'sl-tile-b' }, h('button', { type: 'button', class: 'btn sl-dec', 'data-dec': id, 'aria-label': t('sl.s2.dec', { name }), onClick: () => change(id, -1) }, '−'), h('button', { type: 'button', class: 'btn primary sl-inc', 'data-inc': id, 'aria-label': t('sl.s2.inc', { name }), onClick: () => change(id, 1) }, '+')));
    });
    const hiddenToggle = h('label', { class: 'sl-check' }, h('input', { type: 'checkbox', 'data-act': 'hidden', checked: SL.hidden, onChange: e => { SL.hidden = e.target.checked; if (!SL.hidden) SL.revealed[sid] = false; update(); } }), h('span', null, t('sl.s2.hidden')));
    const revealBtn = h('button', { type: 'button', class: 'btn', 'data-act': 'reveal', onClick: () => { SL.revealed[sid] = !SL.revealed[sid]; update(); } });
    const clearBtn = h('button', { type: 'button', class: 'btn ghost', 'data-act': 'clear-tally', onClick: () => { SL.tallies[sid] = emptyTally(); SL.revealed[sid] = false; update(); } }, icon('trash', 15), t('sl.s2.clear'));
    // tahmin
    const pv = SL.predictions[sid] ?? 50, predOut = h('output', { class: 'sl-pred-out', 'data-field': 'pred-out' }), predResult = h('p', { class: 'sl-pred-res', 'data-field': 'pred-res', 'aria-live': 'polite' });
    const slider = h('input', { type: 'range', min: 0, max: 100, step: 5, value: pv, id: 'sl-pred', 'data-act': 'pred', onInput: () => { SL.predictions[sid] = +slider.value; update(); } });
    const pred = h('section', { class: 'card sl-pred', 'aria-labelledby': 'sl-pred-h' }, h('h3', { id: 'sl-pred-h' }, t('sl.s2.predH')), h('label', { for: 'sl-pred', class: 'sl-pred-q' }, t('sl.s2.predAsk')), h('div', { class: 'sl-pred-row' }, slider, predOut), predResult, h('p', { class: 'note-s' }, t('sl.s2.predNote')));

    function change(id, d) { SL.tallies[sid] = bump(tallyOf(), id, d); update(); }
    function update() {
      const c = tallyOf(), n = tallyTotal(c), vis = visible();
      for (const id of TALLY_IDS) ct[id].textContent = vis ? String(c[id]) : '•';
      totalEl.textContent = vis ? t('sl.s2.total', { n }) : t('sl.s2.hiddenTotal', { n });
      revealBtn.hidden = !SL.hidden; revealBtn.replaceChildren(icon(vis ? 'close' : 'check', 15), vis ? t('sl.s2.hide') : t('sl.s2.reveal'));
      const sh = supportiveShare(c); shareEl.textContent = vis && sh !== null ? t('sl.s2.supportive', { v: num(sh * 100, 1) }) : '';
      const spec = { height: 240, ariaLabel: t('sl.s2.chartAria'), categories: TALLY_IDS.map(short), x: { title: '' }, y: { format: v => String(Math.round(v)), max: Math.max(4, ...TALLY_IDS.map(id => c[id])) }, groups: [{ name: t('sl.s2.chartY'), color: 'var(--s1)', values: TALLY_IDS.map(id => c[id]) }] };
      chartHost.hidden = !(vis && n > 0); emptyEl.hidden = n > 0; if (vis && n > 0) { if (!chart) chart = barChart(chartHost, spec); else chart.update(spec); }
      predOut.textContent = t('sl.s2.predSet', { p: slider.value });
      if (n === 0) predResult.textContent = t('sl.s2.predNeed'); else if (!vis) predResult.textContent = t('sl.s2.predHiddenNote');
      else { const g = predictionGap(+slider.value, c); predResult.textContent = t('sl.s2.predResult', { p: num(g.predicted, 0), a: num(g.actual, 1), g: signed(g.gap, 1) }) + ' — ' + t('sl.s2.predTalk'); }
    }
    const left = h('div', { class: 'sl-col' }, h('h2', { class: 'sl-h' }, t('sl.s2.ask')), h('p', { class: 'note-s' }, `${t('sl.s1.fiction')} ${scName()}.`), h('p', { class: 'note-s' }, t('sl.s2.how')), h('div', { class: 'sl-tiles' }, ...tiles), h('div', { class: 'btns sl-tally-tools' }, hiddenToggle, revealBtn, clearBtn));
    const right = h('div', { class: 'sl-col' }, h('section', { class: 'card sl-res', 'aria-labelledby': 'sl-res-h' }, h('h3', { id: 'sl-res-h' }, t('sl.s2.chartTitle')), totalEl, shareEl, emptyEl, chartHost), pred);
    update();
    return { node: h('div', { class: 'sl-grid2' }, left, right), destroy() { chart?.destroy(); } };
  }

  // ——— 3 · Adımlar ———
  function stepsStep() {
    const sc = scenarioById(SL.scenario), c = tx(sc), focus = sc.focus;
    const safety = h('section', { class: 'card sl-safe', 'aria-labelledby': 'sl-safe-h' }, h('h3', { id: 'sl-safe-h' }, icon('check', 17), t('sl.s3.safeH')), h('ol', null, ...['q1', 'q2', 'q3'].map(k => h('li', null, t('sl.s3.' + k)))));
    const cards = STRATEGIES.map(s => {
      const idx = focus.indexOf(s.id), c2 = tx(s);
      return h('article', { class: ['sl-scard', idx >= 0 ? 'focus' : ''], 'data-strategy': s.id, 'aria-labelledby': 'sl-sc-' + s.id },
        idx >= 0 ? h('span', { class: 'sl-badge', 'data-focus': String(idx + 1) }, icon('check', 14), t('sl.s3.focus', { i: idx + 1 })) : null, h('h3', { id: 'sl-sc-' + s.id }, c2.name), h('p', null, c2.what),
        h('p', { class: 'sl-kv' }, h('b', null, t('sl.s3.when') + ': '), c2.when), h('p', { class: 'sl-kv care' }, h('b', null, t('sl.s3.care') + ': '), c2.care));
    });
    const watch = h('section', { class: 'card', 'aria-labelledby': 'sl-w-h' }, h('h3', { id: 'sl-w-h' }, `${t('sl.s3.watchH')}: ${c.title}`), h('ul', { 'data-field': 'watch' }, ...c.watch.map(w => h('li', null, w))));
    const avoid = h('section', { class: 'card', 'aria-labelledby': 'sl-a-h' }, h('h3', { id: 'sl-a-h' }, t('sl.s3.avoidH')), h('ul', null, ...AVOID.map(a => h('li', null, tx(a)))));
    const red = sc.redline ? h('div', { class: 'banner err', role: 'status' }, icon('warn', 17), h('div', null, t('sl.s1.redline'))) : null;
    return { node: h('div', { class: 'sl-stack' }, red, h('p', { class: 'sl-ctx' }, h('b', null, t('sl.s5.fictionLabel') + ': '), c.title), safety, h('h2', { class: 'sl-h' }, t('sl.s3.cardsH')), h('div', { class: 'sl-cards' }, ...cards), h('div', { class: 'sl-grid2' }, watch, avoid)) };
  }

  // ——— 4 · Sessizlikten eyleme (model) ———
  function modelStep() {
    let params = normalizeParams(SL.model), run = null, T = 0, playing = false, timer = 0, calcTimer = 0, view = null, chart = null, dead = false;
    const canvas = h('canvas', { class: 'sl-canvas', role: 'img', 'aria-label': t('sl.s4.canvasAria'), 'data-field': 'canvas' }), netWrap = h('div', { class: 'sl-net' }, canvas);
    const readEl = h('p', { class: 'sl-read', 'aria-live': 'polite', 'data-field': 'read' }), sumEl = h('p', { class: 'sl-sum', 'data-field': 'sum' }), repEl = h('p', { class: 'sl-rep', 'data-field': 'rep' }), sweepNote = h('p', { class: 'note-s', 'data-field': 'sweep-note' }), chartHost = h('div', { class: 'chart-host' });
    const scrub = h('input', { type: 'range', min: 0, max: CLASS_STEPS, step: 1, value: 0, 'aria-label': t('sl.s4.step'), 'data-act': 'scrub', onInput: () => { pause(); setT(+scrub.value); } });
    const playBtn = h('button', { type: 'button', class: 'btn primary sl-big', 'data-act': 'play', onClick: () => (playing ? pause() : play()) });
    const stepBtn = h('button', { type: 'button', class: 'btn', 'data-act': 'step', onClick: () => { pause(); setT(T + 1); } }, icon('step', 16), t('sl.s4.step')), backBtn = h('button', { type: 'button', class: 'btn', 'data-act': 'back', onClick: () => { pause(); setT(0); } }, icon('reset', 16), t('sl.s4.back'));
    const newBtn = h('button', { type: 'button', class: 'btn', 'data-act': 'new-class', onClick: () => { SL.model.seed = (SL.model.seed % 1000003) + 1; params = normalizeParams(SL.model); rebuild(); } }, icon('swap', 16), t('sl.s4.newClass'));

    const seedsOut = h('output', { class: 'sl-out', 'data-field': 'seeds-out' }), seedsIn = h('input', { type: 'range', id: 'sl-seeds', min: 0, max: MAX_SEEDS, step: 1, value: params.seeds, 'data-act': 'seeds', onInput: () => { SL.model.seeds = +seedsIn.value; params = normalizeParams(SL.model); seedsOut.textContent = String(params.seeds); rebuildSoon(); } });
    seedsOut.textContent = String(params.seeds);
    const segOf = (key, ids, label) => h('div', { class: 'sl-seg-wrap' }, h('span', { class: 'sl-lab', id: 'sl-l-' + key }, t('sl.s4.' + (key === 'threshold' ? 'thr' : 'vis'))),
      h('div', { class: 'seg sl-seg', role: 'group', 'aria-labelledby': 'sl-l-' + key }, ...ids.map(id => h('button', { type: 'button', 'aria-pressed': String(params[key] === id), 'data-act': `${key}-${id}`, onClick: e => { SL.model[key] = id; params = normalizeParams(SL.model); e.currentTarget.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); rebuild(); } }, t(`sl.s4.${key === 'threshold' ? 'thr' : 'vis'}.${id}`)))));
    const controls = h('section', { class: 'card sl-ctrl', 'aria-labelledby': 'sl-m-h' }, h('h2', { id: 'sl-m-h' }, t('sl.s4.title')), h('p', null, t('sl.s4.body')), h('p', { class: 'banner sl-modelnote' }, icon('info', 17), h('span', null, t('sl.s4.model'))),
      h('div', { class: 'sl-field' }, h('label', { for: 'sl-seeds', class: 'sl-lab' }, t('sl.s4.seeds')), h('div', { class: 'sl-pred-row' }, seedsIn, seedsOut)), segOf('threshold', ['high', 'mid', 'low']), segOf('visibility', ['wide', 'close', 'groups']), h('div', { class: 'btns' }, newBtn), h('p', { class: 'note-s' }, t('sl.s4.think')));
    const stage = h('div', { class: 'sl-stage' }, netWrap, h('div', { class: 'sl-transport' }, playBtn, stepBtn, backBtn, h('span', { class: 'sl-scrub' }, scrub)), readEl, sumEl, repEl,
      h('h3', null, t('sl.s4.sweepTitle')), chartHost, sweepNote, h('p', { class: 'sl-legend note-s' }, icon('info', 14), t('sl.s4.canvasAria')));

    function renderPlay() { playBtn.replaceChildren(icon(playing ? 'pause' : 'play', 18), playing ? t('sl.s4.pause') : t('sl.s4.play')); }
    function setT(v) { T = Math.max(0, Math.min(run.cfg.steps, v)); view.setStep(T); scrub.value = String(T); readout(); }
    function readout() { const n = CLASS_N, k = Math.round(run.sim.frac[T] * n); readEl.textContent = t('sl.s4.read', { t: T, T: run.cfg.steps, k, n }); }
    function play() { if (T >= run.cfg.steps) setT(0); playing = true; renderPlay(); tick(); }
    function pause() { playing = false; clearTimeout(timer); renderPlay(); }
    function tick() { clearTimeout(timer); if (!playing || dead) return; if (T >= run.cfg.steps) { playing = false; renderPlay(); return; } setT(T + 1); timer = setTimeout(tick, 650); }
    function rebuild() {
      pause(); run = runClass(params); view.setSimulation(run.sim, { seed: params.seed }); T = 0; view.setStep(0); scrub.value = '0'; readout();
      const d = describeRun(run); sumEl.textContent = t('sl.s4.sum', { k0: d.initial, T: d.steps, k: d.final }) + ' ' + (d.reachedAt === null ? t('sl.s4.sumNot') : t('sl.s4.sumReached', { t: d.reachedAt }));
      repEl.textContent = t('sl.s4.computing'); clearTimeout(calcTimer); calcTimer = setTimeout(calcMc, 20);
    }
    let soon = 0; function rebuildSoon() { clearTimeout(soon); soon = setTimeout(() => { if (!dead) rebuild(); }, 90); }
    function calcMc() {
      if (dead) return; const r = repeatRuns(params, REPS), sw = sweepSeeds(params, { reps: SWEEP_REPS });
      repEl.textContent = t('sl.s4.rep', { k: r.reached, reps: r.reps }); sweepNote.textContent = t('sl.s4.sweepNote', { reps: SWEEP_REPS });
      const spec = { height: 230, ariaLabel: t('sl.s4.sweepAria'), categories: sw.map(x => String(x.seeds)), x: { title: t('sl.s4.sweepX') }, y: { format: v => num(v * 100, 0) + '%', detailFormat: v => num(v * 100, 0) + '%', max: 1 }, groups: [{ name: t('sl.s4.sweepY'), color: 'var(--s1)', values: sw.map(x => x.rate) }] };
      if (!chart) chart = barChart(chartHost, spec); else chart.update(spec);
      stage.dataset.sweep = sw.map(x => x.reached).join(','); stage.dataset.rep = `${r.reached}/${r.reps}`;
    }
    const node = h('div', { class: 'sl-grid2 sl-model' }, controls, stage);
    // NetView, DOM'a eklendikten sonra boyut ölçer: bir sonraki çerçevede kur.
    queueMicrotask(() => { if (dead) return; view = new NetView(canvas, { onHover: null, margins: { top: 20, bottom: 20, side: 24 } }); renderPlay(); rebuild(); });
    renderPlay();
    return { node, destroy() { dead = true; pause(); clearTimeout(soon); clearTimeout(calcTimer); view?.destroy(); chart?.destroy(); } };
  }

  // ——— 5 · Güvenli adım planı ———
  function planStep() {
    const sid = SL.scenario, sc = scenarioById(sid), c = tx(sc);
    if (!SL.plans[sid]) SL.plans[sid] = defaultPlan(sid);
    const cardHost = h('div', { class: 'sl-plan', id: 'sl-plan', 'data-field': 'plan' });
    const checks = STRATEGIES.map(s => h('label', { class: 'sl-pick-step' }, h('input', { type: 'checkbox', 'data-plan': s.id, checked: SL.plans[sid].includes(s.id), onChange: e => { const set = new Set(SL.plans[sid]); e.target.checked ? set.add(s.id) : set.delete(s.id); SL.plans[sid] = orderedSteps([...set]); renderCard(); } }), h('span', null, tx(s).name)));
    function renderCard() {
      const steps = orderedSteps(SL.plans[sid]);
      cardHost.replaceChildren(h('h2', null, t('sl.s5.cardH')), h('p', { class: 'sl-fiction' }, h('b', null, t('sl.s5.fictionLabel') + ': '), c.title), h('p', { class: 'sl-text' }, c.story),
        h('p', { class: 'sl-plan-safe' }, icon('warn', 17), t('sl.s5.safe')), h('h3', null, t('sl.s1.redH')), h('ul', { class: 'sl-compact' }, ...RED_LINES.map(r => h('li', null, tx(r)))),
        h('h3', null, t('sl.s5.mine')), steps.length ? h('ol', { class: 'sl-mine', 'data-field': 'steps' }, ...steps.map(id => h('li', { 'data-step-id': id }, h('b', null, tx(strategyById(id)).name), ': ', tx(strategyById(id)).what))) : h('p', { class: 'note-s' }, t('sl.s5.empty')),
        h('p', { class: 'sl-blank' }, t('sl.s5.adult') + ' ', h('span', { class: 'sl-line', 'aria-hidden': 'true' })), h('p', { class: 'note-s sl-noprint' }, t('sl.s5.write')),
        h('h3', null, t('sl.s5.helpH')), h('ul', { class: 'sl-help' }, ...HELPLINES.map(x => h('li', null, h('b', null, x.number), ' ', tx(x), h('span', { class: 'sl-src' }, ` (${t('sl.s5.source')}: ${x.source})`)))), h('p', { class: 'note-s' }, t('sl.s5.helpNote', { date: HELPLINES_CHECKED })));
    }
    const exportJson = () => { const ex = buildSchoolExport({ tallies: SL.tallies, predictions: SL.predictions, plans: SL.plans, model: { ...MODEL_INFO, params: normalizeParams(SL.model), assumptions: 'varsayımsal; hiçbir veri setinden gelmez' }, lang: getLang() }); download('dkk-nexus-schoollab-ozet.json', JSON.stringify(ex, null, 2), 'application/json'); };
    const exportTxt = () => download(`dkk-nexus-guvenli-adim-plani-${sid}.md`, planText(sid, SL.plans[sid], getLang()), 'text/markdown');
    renderCard();
    const left = h('div', { class: 'sl-col sl-noprint' }, h('h2', { class: 'sl-h' }, t('sl.s5.title')), h('h3', null, t('sl.s5.pick')), h('div', { class: 'sl-picks' }, ...checks),
      h('div', { class: 'btns' }, h('button', { type: 'button', class: 'btn primary sl-big', 'data-act': 'print', onClick: () => window.print() }, icon('file', 17), t('sl.s5.print')), h('button', { type: 'button', class: 'btn', 'data-act': 'txt', onClick: exportTxt }, icon('download', 16), t('sl.s5.txt')), h('button', { type: 'button', class: 'btn', 'data-act': 'json', onClick: exportJson }, icon('download', 16), t('sl.s5.json'))),
      h('p', { class: 'note-s' }, t('sl.s5.exportNote')));
    return { node: h('div', { class: 'sl-grid2 sl-planwrap' }, left, h('div', { class: 'sl-col' }, cardHost)) };
  }

  // ——— Klavye: ←/→ adım, F tam ekran ———
  const onKey = e => {
    const tag = (e.target.tagName || '').toLowerCase(); if (['input', 'select', 'textarea'].includes(tag) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowRight' && !['button'].includes(tag)) go(SL.step + 1); else if (e.key === 'ArrowLeft' && !['button'].includes(tag)) go(SL.step - 1); else if (e.key.toLowerCase() === 'f' && tag !== 'button') toggleFs();
  };
  document.addEventListener('fullscreenchange', onFs); window.addEventListener('keydown', onKey);

  setSize(SL.size); renderFs(); renderReset(); renderNav(); renderStep();
  return { destroy() {
    stepCtl?.destroy?.(); document.removeEventListener('fullscreenchange', onFs); window.removeEventListener('keydown', onKey);
    if (document.fullscreenElement === root) document.exitFullscreen().catch(() => {}); document.documentElement.classList.remove('presenting');
  } };
}
