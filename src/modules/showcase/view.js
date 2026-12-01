// Vitrin: 90 saniyelik etkileşimli jüri gösterimi.
// Bu ekran araştırma deposunu (store) KULLANMAZ ve ağ isteği yapmaz: tüm sayılar bu sayfada, motorların gerçek çıktısıyla hesaplanır.
// Veri kurgusaldır ("örnek analiz") ve her sahnede böyle etiketlenir; saha bulgusu gösterilmez.
import { h, clear } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { logoMark } from '../../ui/logo.js';
import { num, pct } from '../../ui/format.js';
import { t, getLang } from '../../app/i18n.js';
import './strings.js';
import { lineChart } from '../../ui/charts.js';
import { NetView } from '../dynamics/netview.js';
import { createLayout } from '../dynamics/layout.js';
import { STRATEGIES } from '../../core/school/content.js';
import {
  SCENES, TOTAL_MS, sceneStart, sceneIndexAt, advanceClock, fmtClock, MODEL, PLACEMENTS, runModel, sweepModel, EXAMPLES, exampleById, analyzeExample, verdictDistribution,
  rowsHash, hashAvailable, tamperRow, TAMPER_INDEX, hashDiff, resultSignature, externalResourceCount, SAMPLE,
} from '../../core/showcase/show.js';
import { analyzeThreshold } from '../../core/threshold/analyze.js';

const tx = o => o[getLang()] || o.tr;
const TICK_MS = 100;
const sweepCache = {}; // yerleşim stratejisi başına belirlenimci hesap: modül yeniden açılınca tekrar hesaplanmaz

const pText = p => (!Number.isFinite(p) ? '—' : p < 0.001 ? t('sh.p.lt') : num(p, 3));
const groups8 = hex => hex.match(/.{1,8}/g) || [];

export function mount(host) {
  if (!document.getElementById('sh-css')) document.head.append(h('link', { id: 'sh-css', rel: 'stylesheet', href: new URL('./showcase.css', import.meta.url).href }));
  const reduce = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const root = h('div', { class: 'sh stage view-enter', 'data-size': '0', 'data-phase': 'idle' });
  const head = h('header', { class: 'sh-head' }), main = h('div', { class: 'sh-main' }), bar = h('div', { class: 'sh-bar', hidden: true }), live = h('div', { class: 'sr-only', 'aria-live': 'polite', 'data-field': 'announce' });
  root.append(head, main, bar, live); host.append(root);

  // ——— Durum (yalnızca bu açılışın belleğinde) ———
  const S = { phase: 'idle', ms: 0, playing: false, finished: false, status: 'manual', size: 0, scene: -1 };
  let sceneCtl = null, last = performance.now(), timer = 0, dead = false;

  // ——— Başlık ———
  const smaller = h('button', { class: 'btn icon', type: 'button', 'data-act': 'smaller', 'aria-label': t('sh.smaller'), title: t('sh.smaller'), onClick: () => setSize(S.size - 1) }, 'A−');
  const larger = h('button', { class: 'btn icon', type: 'button', 'data-act': 'larger', 'aria-label': t('sh.larger'), title: t('sh.larger'), onClick: () => setSize(S.size + 1) }, 'A+');
  const fsBtn = h('button', { class: 'btn', type: 'button', 'data-act': 'fs', onClick: toggleFs });
  head.append(h('div', { class: 'sh-brand' }, logoMark({ size: 30 }), h('h1', null, t('sh.title'))),
    h('p', { class: 'sh-badge', 'data-field': 'badge' }, icon('info', 16), h('span', null, t('sh.badge'))),
    h('div', { class: 'sh-tools' }, h('span', { class: 'sh-size', role: 'group', 'aria-label': t('sh.textSize') }, smaller, larger), fsBtn));
  function setSize(v) { S.size = Math.max(0, Math.min(2, v)); root.dataset.size = String(S.size); smaller.disabled = S.size === 0; larger.disabled = S.size === 2; }
  function renderFs() { const on = root.classList.contains('presenting'); fsBtn.replaceChildren(icon(on ? 'exitfs' : 'fullscreen', 17), on ? t('sh.fsExit') : t('sh.fs')); fsBtn.setAttribute('aria-pressed', String(on)); }
  function setPresenting(on) { root.classList.toggle('presenting', on); document.documentElement.classList.toggle('presenting', on); renderFs(); }
  function toggleFs() {
    const on = !root.classList.contains('presenting');
    if (on) { if (root.requestFullscreen) root.requestFullscreen().catch(() => setPresenting(true)); else setPresenting(true); } else if (document.fullscreenElement) document.exitFullscreen(); else setPresenting(false);
  }
  const onFs = () => setPresenting(document.fullscreenElement === root);

  // ——— Açılış kartı ———
  function idleCard() {
    const list = h('ol', { class: 'sh-list', 'aria-label': t('sh.list') }, ...SCENES.map((sc, i) => h('li', null, h('span', { class: 'sh-t' }, fmtClock(sceneStart(i))), h('span', null, t('sh.sc.' + sc.id)))));
    return h('section', { class: 'sh-idle', 'aria-labelledby': 'sh-idle-h' },
      h('p', { class: 'sh-slogan' }, t('app.slogan')), h('h2', { id: 'sh-idle-h' }, t('sh.idle.h')), h('p', { class: 'sh-lead' }, t('sh.idle.lead')), h('p', { class: 'note-s sh-indep' }, icon('info', 15), t('sh.indep')),
      h('div', { class: 'btns' }, h('button', { class: 'btn primary sh-big', type: 'button', 'data-act': 'start', onClick: () => begin(true) }, icon('play', 18), t('sh.start')), h('button', { class: 'btn sh-big', type: 'button', 'data-act': 'manual', onClick: () => begin(false) }, icon('showcase', 18), t('sh.manual'))),
      reduce ? h('p', { class: 'note-s' }, t('sh.reduced')) : null, list);
  }

  // ——— Kontrol çubuğu ———
  const prevBtn = h('button', { class: 'btn icon sh-prev', type: 'button', 'data-act': 'prev', 'aria-label': t('sh.prev'), title: t('sh.prev'), onClick: () => goScene(sceneIndexAt(S.ms) - 1) }, icon('step', 18));
  const nextBtn = h('button', { class: 'btn icon', type: 'button', 'data-act': 'next', 'aria-label': t('sh.next'), title: t('sh.next'), onClick: () => goScene(sceneIndexAt(S.ms) + 1) }, icon('step', 18));
  const playBtn = h('button', { class: 'btn primary sh-play', type: 'button', 'data-act': 'play', onClick: onPlay });
  const timeEl = h('span', { class: 'sh-time', 'data-field': 'time' }), statusEl = h('span', { class: 'sh-status', 'data-field': 'status', 'aria-live': 'polite' }), sceneOf = h('span', { class: 'sh-sceneof', 'data-field': 'sceneof' });
  const track = h('ol', { class: 'sh-track', 'aria-label': t('sh.track') }, ...SCENES.map((sc, i) => {
    const fill = h('span', { class: 'sh-fill', 'data-fill': String(i) }), name = t('sh.sc.' + sc.id);
    const b = h('button', { type: 'button', class: 'sh-seg', 'data-scene': sc.id, 'data-i': String(i), style: { flexGrow: String(sc.ms) }, title: name, 'aria-label': t('sh.goto', { i: i + 1, name, from: fmtClock(sceneStart(i)), to: fmtClock(sceneStart(i + 1)) }), onClick: () => goScene(i) }, fill, h('span', { class: 'sh-segl' }, h('b', null, String(i + 1)), h('span', { class: 'sh-segn' }, name)));
    return h('li', { style: { flexGrow: String(sc.ms) } }, b);
  }));
  bar.append(h('div', { class: 'sh-transport' }, prevBtn, playBtn, nextBtn), track, h('div', { class: 'sh-meta' }, timeEl, sceneOf, statusEl));
  function renderBar() {
    const idx = sceneIndexAt(S.ms), onLast = idx >= SCENES.length - 1, onFirst = idx <= 0;
    prevBtn.disabled = onFirst; nextBtn.disabled = onLast;
    const label = S.finished ? t('sh.restart') : S.playing ? t('sh.pause') : t('sh.play');
    playBtn.replaceChildren(icon(S.finished ? 'reset' : S.playing ? 'pause' : 'play', 18), label); playBtn.setAttribute('aria-label', label);
    timeEl.textContent = t('sh.time', { a: fmtClock(S.ms), b: fmtClock(TOTAL_MS) }); sceneOf.textContent = t('sh.sceneOf', { i: idx + 1, n: SCENES.length });
    track.querySelectorAll('.sh-seg').forEach((b, i) => {
      const st = sceneStart(i), w = SCENES[i].ms, f = Math.max(0, Math.min(1, (S.ms - st) / w)); b.querySelector('.sh-fill').style.width = (f * 100).toFixed(1) + '%';
      if (i === idx) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    statusEl.textContent = S.status === 'done' ? t('sh.st.done', { t: fmtClock(TOTAL_MS) }) : t('sh.st.' + S.status);
    root.dataset.playing = String(S.playing); root.dataset.ms = String(Math.round(S.ms)); root.dataset.finished = String(S.finished);
  }
  const announce = msg => { live.textContent = ''; setTimeout(() => { if (!dead) live.textContent = msg; }, 30); };

  // ——— Akış denetimi ———
  function begin(auto) {
    S.phase = 'show'; S.ms = 0; S.finished = false; S.playing = auto; S.status = auto ? 'playing' : 'manual'; last = performance.now(); root.dataset.phase = 'show'; bar.hidden = false; renderBar(); showScene(true);
  }
  function onPlay() {
    if (S.finished) { S.ms = 0; S.finished = false; S.playing = true; S.status = 'playing'; last = performance.now(); showScene(true); renderBar(); return; }
    S.playing = !S.playing; S.status = S.playing ? 'playing' : 'paused'; last = performance.now(); renderBar();
  }
  function goScene(i) {
    const n = Math.max(0, Math.min(SCENES.length - 1, i)); S.ms = sceneStart(n); S.finished = false; if (S.status === 'done') S.status = S.playing ? 'playing' : 'paused'; last = performance.now(); showScene(true); renderBar();
  }
  // Sahne ayarına dokunulunca gösterim duraklar (sunucu konuşurken sahne değişmesin).
  function touch() { if (S.phase === 'show' && S.playing) { S.playing = false; S.status = 'touch'; renderBar(); announce(t('sh.st.touch')); } }
  main.addEventListener('click', e => { if (e.target.closest('.sh-scene') && e.target.closest('button, input, a, summary')) touch(); });
  main.addEventListener('input', e => { if (e.target.closest('.sh-scene')) touch(); });
  function tick() {
    const now = performance.now(), dt = now - last; last = now; if (dead || S.phase !== 'show') return;
    if (S.playing) {
      const prevIdx = sceneIndexAt(S.ms), next = advanceClock({ ms: S.ms, playing: S.playing, finished: S.finished }, dt);
      S.ms = next.ms; S.playing = next.playing; S.finished = next.finished; if (S.finished) S.status = 'done';
      if (sceneIndexAt(S.ms) !== prevIdx) showScene(true); else sceneCtl?.beat?.(S.ms - sceneStart(sceneIndexAt(S.ms)));
      if (S.finished) announce(t('sh.done'));
      renderBar();
    }
  }

  // ——— Sahne yönetimi ———
  function showScene(force) {
    const idx = sceneIndexAt(S.ms); if (!force && idx === S.scene) return;
    sceneCtl?.destroy?.(); S.scene = idx; const id = SCENES[idx].id;
    sceneCtl = { ask: askScene, model: modelScene, sample: sampleScene, trust: trustScene, school: schoolScene, yours: yoursScene }[id]();
    clear(main).append(sceneCtl.node); main.dataset.scene = id; root.dataset.scene = id; sceneCtl.afterMount?.();
    announce(t('sh.sceneOf', { i: idx + 1, n: SCENES.length }) + ': ' + t('sh.sc.' + id)); sceneCtl.beat?.(S.ms - sceneStart(idx));
  }
  const scene = (cls, copy, vis) => h('section', { class: 'sh-scene sh-' + cls, 'aria-labelledby': 'sh-h-' + cls }, h('div', { class: 'sh-copy' }, ...copy), h('div', { class: 'sh-vis' }, ...vis));
  const heading = (cls, key) => h('h2', { id: 'sh-h-' + cls, tabindex: '-1' }, t(key));

  // Ortak: kayıtlı simülasyonu NetView'e koy. Konumlar eşzamanlı hesaplanır (aynı ağ ⇒ aynı yer); düğümler kaymaz.
  const settledPos = net => { const L = createLayout(net, MODEL.seed); while (!L.step(60)) { /* sabit sayıda yineleme */ } return L.normalized(true); };

  // ——— 1 · Soru ———
  function askScene() {
    const canvas = h('canvas', { 'aria-hidden': 'true' }), netWrap = h('div', { class: 'sh-net' }, canvas); let view = null, dead2 = false;
    const fig = h('figure', { class: 'sh-fig', role: 'img', 'aria-label': t('sh.ask.aria') }, netWrap, h('figcaption', { class: 'note-s' }, t('sh.ask.cap')), legend(['silent', 'start']));
    const node = scene('ask', [heading('ask', 'sh.ask.h'), h('p', { class: 'sh-lead' }, t('sh.ask.p1')), h('p', { class: 'sh-lead' }, t('sh.ask.p2'))], [fig]);
    return { node, afterMount() { queueMicrotask(() => { if (dead2) return; const run = runModel(1); view = new NetView(canvas, { margins: { top: 20, bottom: 20, side: 26 } }); view.setSimulation(run.sim, { follow: { pos: settledPos(run.sim.net) } }); view.setStep(0); }); }, destroy() { dead2 = true; view?.destroy(); } };
  }
  function legend(keys) {
    const items = { silent: ['silent', 'sh.legend.silent'], support: ['glow', 'sh.legend.support'], start: ['ring', 'sh.legend.start'] };
    return h('p', { class: 'sh-legend', role: 'list' }, ...keys.map(k => h('span', { role: 'listitem' }, h('i', { class: 'dot ' + items[k][0] }), t(items[k][1]))));
  }

  // ——— 2 · Eşik modeli ———
  function modelScene() {
    let dead2 = false, seeds = MODEL.defaultSeeds, place = 'random', userSet = false, run = null, T = 0, endT = 0, anim = 0, view = null, chart = null, pos = null;
    const canvas = h('canvas', { 'aria-hidden': 'true' }), netWrap = h('div', { class: 'sh-net' }, canvas);
    const out = h('output', { class: 'sh-out', 'data-field': 'seeds-out', for: 'sh-seeds' }, String(seeds));
    const slider = h('input', { type: 'range', id: 'sh-seeds', min: 0, max: MODEL.maxSeeds, step: 1, value: seeds, 'data-act': 'seeds', onInput: () => apply(+slider.value, true) });
    const readEl = h('p', { class: 'sh-read', 'data-field': 'read', 'aria-live': 'off' }), tipEl = h('p', { class: 'note-s', 'data-field': 'reach' });
    const replay = h('button', { class: 'btn', type: 'button', 'data-act': 'replay', onClick: () => { userSet = true; play(0); } }, icon('reset', 16), t('sh.model.replay'));
    const chartHost = h('div', { class: 'sh-chart', 'data-field': 'sweep' }), chartNote = h('p', { class: 'note-s', 'data-field': 'sweepnote' }, t('sh.model.sweepRunning'));
    const fig = h('figure', { class: 'sh-fig', role: 'img', 'aria-label': t('sh.model.aria') }, netWrap, legend(['silent', 'support', 'start']));
    // Jüri kararı: başlangıç destekçilerinin yerleşimi (aynı model, aynı kişiler ve ağ; yalnızca kimlerin başladığı değişir)
    const placeBtns = PLACEMENTS.map(id => h('button', { type: 'button', class: 'sh-chipbtn', 'data-place': id, 'aria-pressed': String(id === place), onClick: () => setPlace(id) }, t('sh.model.pl.' + id)));
    const placeField = h('div', { class: 'sh-field' }, h('span', { class: 'sh-flabel', id: 'sh-place-l' }, t('sh.model.place')), h('div', { class: 'sh-chips', role: 'group', 'aria-labelledby': 'sh-place-l' }, ...placeBtns));
    const copy = [heading('model', 'sh.model.h'), h('p', { class: 'sh-lead' }, t('sh.model.p1')), h('p', { class: 'banner sh-label' }, icon('info', 16), h('span', null, t('sh.model.label'))),
      h('div', { class: 'sh-field' }, h('label', { for: 'sh-seeds' }, t('sh.model.seeds')), h('div', { class: 'sh-row' }, slider, out, replay)), placeField, h('p', { class: 'note-s sh-you' }, icon('info', 14), t('sh.model.you')), readEl, tipEl];
    const node = scene('model', copy, [fig, h('h3', null, t('sh.model.chart')), chartHost, chartNote]);

    function readout() { const n = MODEL.n, a = run.counts[Math.min(T, run.counts.length - 1)]; readEl.textContent = t('sh.model.read', { a, n }); readEl.dataset.count = String(a); readEl.dataset.step = String(T); }
    function lastChange() { let e = 0; for (let i = 1; i < run.sim.frac.length; i++) if (run.sim.frac[i] !== run.sim.frac[i - 1]) e = i; return e; }
    function play(from) {
      clearInterval(anim); T = from; view?.setStep(T); readout(); delete tipEl.dataset.reached;
      if (reduce) { T = endT; view?.setStep(T); readout(); return finalNote(); }
      tipEl.textContent = ''; anim = setInterval(() => { if (dead2) return; if (T >= endT) { clearInterval(anim); return finalNote(); } T++; view?.setStep(T); readout(); }, 300);
    }
    function finalNote() { const reached = run.summary.outcome === 'spread'; tipEl.textContent = t(reached ? 'sh.model.read.tip' : 'sh.model.read.no'); tipEl.dataset.reached = String(reached); }
    function apply(k, byUser) {
      if (byUser) userSet = true; seeds = Math.max(0, Math.min(MODEL.maxSeeds, k)); slider.value = String(seeds); out.textContent = String(seeds); out.value = String(seeds);
      run = runModel(seeds, place); endT = lastChange(); view?.setSimulation(run.sim, { follow: { pos } }); node.dataset.seeds = String(seeds); node.dataset.final = String(run.counts[run.counts.length - 1]);
      play(0); chart?.setCursor(seeds);
    }
    function setPlace(id) {
      if (id === place) return; userSet = true; place = id; placeBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.place === id))); node.dataset.placement = id; apply(seeds, true);
      chartNote.textContent = t('sh.model.sweepRunning'); setTimeout(() => { if (dead2) return; sweepCache[place] = sweepCache[place] || sweepModel({ strategy: place }); drawChart(sweepCache[place]); }, 20);
    }
    function drawChart(sw) {
      const spec = { height: 170, endLabels: false, ariaLabel: t('sh.model.chartAria'), x: { min: 0, max: MODEL.maxSeeds, ticks: Array.from({ length: MODEL.maxSeeds + 1 }, (_, i) => i), title: t('sh.model.x') },
        y: { min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], format: v => pct(v, 0), detailFormat: v => pct(v, 0) }, tooltipX: i => t('sh.model.x') + ': ' + i,
        series: [{ name: t('sh.model.y'), color: 'var(--s2)', values: sw.map(x => x.rate) }] };
      if (chart) chart.update(spec); else chart = lineChart(chartHost, spec); chart.setCursor(seeds); chartNote.textContent = t('sh.model.note', { reps: MODEL.reps }); node.dataset.sweep = sw.map(x => x.reached).join(',');
    }
    const beats = [[4000, 5], [9000, 6]], fired = new Set();
    return { node,
      afterMount() { queueMicrotask(() => { if (dead2) return; const r0 = runModel(seeds); pos = settledPos(r0.sim.net); view = new NetView(canvas, { margins: { top: 20, bottom: 20, side: 26 } }); apply(seeds, false);
        setTimeout(() => { if (dead2) return; sweepCache[place] = sweepCache[place] || sweepModel({ strategy: place }); drawChart(sweepCache[place]); }, 20); }); },
      beat(ms) { if (userSet || !run) return; for (const [at, k] of beats) if (ms >= at && !fired.has(at)) { fired.add(at); apply(k, false); } },
      destroy() { dead2 = true; clearInterval(anim); view?.destroy(); chart?.destroy(); } };
  }

  // ——— 3 · Örnek analiz ———
  function sampleScene() {
    let id = 'linear', userSet = false, dead2 = false, chart = null; const cache = new Map();
    const seg = h('div', { class: 'seg sh-seg-ex', role: 'group', 'aria-label': t('sh.ex.pick') }, ...EXAMPLES.map(e => h('button', { type: 'button', 'data-ex': e.id, 'aria-pressed': 'false', onClick: () => pick(e.id, true) }, t('sh.ex.' + e.id))));
    const descEl = h('p', { class: 'note-s', 'data-field': 'exdesc' }), factsEl = h('p', { class: 'note-s', 'data-field': 'facts' });
    const verdictEl = h('div', { class: 'sh-verdict', 'data-field': 'verdict', 'aria-live': 'polite' }), chartHost = h('div', { class: 'sh-chart', 'data-field': 'samplechart' });
    const distBtn = h('button', { type: 'button', class: 'btn', 'data-act': 'repeat', onClick: runDist }, icon('swap', 16), t('sh.sample.repeat')), distEl = h('div', { class: 'sh-distwrap', 'data-field': 'dist' });
    const copy = [heading('sample', 'sh.sample.h'), h('p', { class: 'sh-lead' }, t('sh.sample.p1')), h('p', { class: 'sh-sample-badge', role: 'note' }, icon('warn', 16), t('sh.sample.badge')), seg, descEl];
    const vis = [verdictEl, chartHost, factsEl, h('div', { class: 'btns' }, distBtn), distEl, h('p', { class: 'note-s' }, t('sh.sample.honest'))];
    const node = scene('sample', copy, vis);
    function get(i) { if (!cache.has(i)) cache.set(i, analyzeExample(i)); return cache.get(i); }
    function pick(i, byUser) {
      if (byUser) userSet = true; id = i; seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ex === id)));
      const { rows, result } = get(id), kind = result.kind, nl = result.nonlinearity?.p, sl = result.slope?.p; descEl.textContent = t('sh.ex.' + id + '.d');
      clear(verdictEl).append(h('div', { class: 'sh-kind', 'data-kind': kind }, icon(kind === 'nonlinear_supported' ? 'check' : 'info', 18), h('b', null, t('sh.kind.' + kind))), h('p', null, t('thr.v.' + kind, { p: pText(nl) })),
        h('p', { class: 'note-s' }, t('sh.sample.nl', { p: pText(nl) }) + ' · ' + t('sh.sample.slope', { p: pText(sl) })));
      verdictEl.dataset.kind = kind; node.dataset.example = id; node.dataset.kind = kind; node.dataset.nlp = String(nl);
      factsEl.textContent = t('sh.sample.facts', { p: SAMPLE.participants, n: rows.length, b: SAMPLE.boot, seed: exampleById(id).seed });
      const boot = result.bootstrap, cells = result.cells;
      const spec = { height: 230, endLabels: false, ariaLabel: t('sh.sample.chartAria'), x: { min: 0, max: 4, ticks: [0, 1, 2, 3, 4], title: t('sh.sample.x'), format: v => t('sh.sample.cond', { k: v }) }, tooltipX: i => t('sh.sample.cond', { k: i }),
        y: { min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], format: v => pct(v, 0), detailFormat: v => pct(v, 1) }, series: [{ name: t('sh.sample.obs'), color: 'var(--s2)', values: cells.map(c => c.p) }],
        bands: boot ? [{ name: t('sh.sample.ci'), color: 'var(--s2)', lo: boot.cellProbability.map(c => c.ci95[0]), hi: boot.cellProbability.map(c => c.ci95[1]), opacity: 0.2 }] : [] };
      if (!chart) chart = lineChart(chartHost, spec); else chart.update(spec);
      node.dataset.cells = cells.map(c => c.p.toFixed(4)).join(',');
    }
    function runDist() {
      distBtn.disabled = true; distEl.textContent = t('sh.sample.repeatRunning');
      setTimeout(() => { if (dead2) return; const d = verdictDistribution(id); distBtn.disabled = false;
        const rows = Object.entries(d.counts).sort((a, b) => b[1] - a[1]);
        const li = ([k, n]) => h('li', { 'data-kind': k }, h('span', { class: 'sh-dl' }, t('sh.sample.dist.row', { label: t('sh.kind.' + k), n })),
          h('span', { class: 'sh-bar-bg', 'aria-hidden': 'true' }, h('span', { class: 'sh-bar-f', style: { width: (100 * n / d.n).toFixed(0) + '%' } })));
        clear(distEl).append(h('p', { class: 'note-s' }, t('sh.sample.dist', { id: t('sh.ex.' + id) })), h('ul', { class: 'sh-dist' }, ...rows.map(li)));
        distEl.dataset.counts = JSON.stringify(d.counts); }, 20);
    }
    const beats = [[0, 'linear'], [8000, 'jump'], [16000, 'none']], fired = new Set();
    pick('linear', false);
    return { node, beat(ms) { if (userSet) return; for (const [at, i] of beats) if (ms >= at && !fired.has(at)) { fired.add(at); pick(i, false); } }, destroy() { dead2 = true; chart?.destroy(); } };
  }

  // ——— 4 · Doğrulanabilirlik ———
  function trustScene() {
    let dead2 = false, userSet = false, origHash = '', curHash = '', changed = null, reruns = 0, prevSig = null, busy = 0;
    const base = analyzeExample('jump'), orig = base.rows; let cur = orig;
    const hashEl = k => h('div', { class: 'sh-hash', 'data-field': 'hash-' + k });
    const origEl = hashEl('orig'), curEl = hashEl('cur'), chip = h('p', { class: 'sh-chip', 'data-field': 'match', 'aria-live': 'polite' }), changeEl = h('p', { class: 'note-s', 'data-field': 'changed' });
    const flip = h('button', { class: 'btn', type: 'button', 'data-act': 'flip', onClick: () => doFlip(true) }, icon('swap', 16), t('sh.trust.flip')), undo = h('button', { class: 'btn', type: 'button', 'data-act': 'undo', onClick: () => doUndo(true) }, icon('reset', 16), t('sh.trust.undo'));
    const rerun = h('button', { class: 'btn primary', type: 'button', 'data-act': 'rerun', onClick: () => doRerun(true) }, icon('play', 16), t('sh.trust.rerun')), rerunEl = h('p', { 'data-field': 'rerun', 'aria-live': 'polite' }, t('sh.trust.rerun.none'));
    const lab = (k, txt, el) => h('div', { class: 'sh-hrow' }, h('span', { class: 'sh-hl' }, txt), el);
    const copy = [heading('trust', 'sh.trust.h'), h('p', { class: 'sh-lead' }, t('sh.trust.p1')), h('p', { class: 'sh-sample-badge', role: 'note' }, icon('warn', 16), t('sh.sample.badge')), h('p', { class: 'note-s' }, t('sh.trust.data') + ' · ' + t('sh.trust.rows', { n: orig.length })),
      h('div', { class: 'btns' }, flip, undo), changeEl];
    const vis = hashAvailable() ? [h('div', { class: 'sh-panel' }, lab('o', t('sh.trust.orig'), origEl), lab('c', t('sh.trust.now'), curEl), chip), h('div', { class: 'sh-panel' }, h('div', { class: 'btns' }, rerun), rerunEl), h('p', { class: 'note-s' }, icon('info', 14), t('sh.trust.disc'))]
      : [h('p', { class: 'banner' }, icon('warn', 16), t('sh.trust.noHash')), h('p', { class: 'note-s' }, t('sh.trust.disc'))];
    const node = scene('trust', copy, vis);
    function paintHash(el, hex, diff, who) {
      el.dataset.hash = hex;
      el.replaceChildren(h('span', { class: 'sr-only' }, t('sh.trust.hashAria', { who }) + ': ' + hex), ...groups8(hex).map((g, gi) => h('span', { class: 'sh-g', 'aria-hidden': 'true' }, ...[...g].map((ch, ci) => (diff && diff[gi * 8 + ci] ? h('mark', null, ch) : ch)))));
    }
    async function refreshHash() {
      if (!hashAvailable()) return; const my = ++busy; const hex = await rowsHash(cur); if (dead2 || my !== busy) return; curHash = hex;
      const diff = hashDiff(origHash, curHash), n = diff.filter(Boolean).length; paintHash(origEl, origHash, null, t('sh.trust.orig')); paintHash(curEl, curHash, n ? diff : null, t('sh.trust.now'));
      chip.className = 'sh-chip ' + (n ? 'bad' : 'ok'); chip.dataset.match = String(n === 0); chip.dataset.diff = String(n);
      chip.replaceChildren(icon(n ? 'warn' : 'check', 17), h('span', { 'aria-label': t(n ? 'sh.trust.diff.aria' : 'sh.trust.same.aria') }, n ? t('sh.trust.diff', { n }) : t('sh.trust.same')));
      node.dataset.orig = origHash; node.dataset.cur = curHash; node.dataset.diff = String(n);
    }
    function doFlip(byUser) { if (byUser) userSet = true; if (changed) return; const r = tamperRow(orig, TAMPER_INDEX); cur = r.rows; changed = r; changeEl.textContent = t('sh.trust.changed', { who: r.participant, k: r.level, a: r.was, b: r.now }); refreshHash(); }
    function doUndo(byUser) { if (byUser) userSet = true; cur = orig; changed = null; changeEl.textContent = ''; refreshHash(); }
    function doRerun(byUser) {
      if (byUser) userSet = true; const r = analyzeThreshold(orig, { B: SAMPLE.boot, seed: SAMPLE.bootSeed }), sig = resultSignature(r); reruns++;
      const same = prevSig === null ? sig === resultSignature(base.result) : sig === prevSig; prevSig = sig; rerunEl.dataset.same = String(same); rerunEl.dataset.runs = String(reruns); rerunEl.dataset.nlp = String(r.nonlinearity.p);
      rerunEl.textContent = t(same ? 'sh.trust.rerun.same' : 'sh.trust.rerun.diff', { n: reruns }) + ' ' + t('sh.sample.nl', { p: pText(r.nonlinearity.p) }) + ' · ' + t('sh.trust.seed', { seed: SAMPLE.bootSeed });
    }
    const beats = [[3000, 'flip'], [8500, 'undo'], [11000, 'rerun']], fired = new Set();
    if (hashAvailable()) rowsHash(orig).then(hx => { if (dead2) return; origHash = hx; curHash = hx; refreshHash(); });
    return { node, beat(ms) { if (userSet) return; for (const [at, a] of beats) if (ms >= at && !fired.has(at)) { fired.add(at); ({ flip: doFlip, undo: doUndo, rerun: doRerun })[a](false); } }, destroy() { dead2 = true; } };
  }

  // ——— 5 · Okul ———
  function schoolScene() {
    let sel = STRATEGIES[0].id, userSet = false; const detail = h('div', { class: 'sh-panel sh-detail', 'data-field': 'strategy', 'aria-live': 'polite' });
    const btns = STRATEGIES.map(s => h('button', { type: 'button', class: 'sh-chipbtn', 'data-strategy': s.id, 'aria-pressed': 'false', onClick: () => choose(s.id, true) }, tx(s).short));
    function choose(id, byUser) {
      if (byUser) userSet = true; sel = id; btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.strategy === id))); const s = STRATEGIES.find(x => x.id === id), c = tx(s);
      detail.dataset.id = id; detail.replaceChildren(h('h3', null, c.name), h('dl', null, h('dt', null, t('sh.school.what')), h('dd', null, c.what), h('dt', null, t('sh.school.when')), h('dd', null, c.when), h('dt', null, t('sh.school.care')), h('dd', null, c.care)));
    }
    const copy = [heading('school', 'sh.school.h'), h('p', { class: 'sh-lead' }, t('sh.school.p1')), h('p', { class: 'note-s' }, icon('info', 14), t('sh.school.nolabel')), h('div', { class: 'btns' }, h('a', { class: 'btn primary', href: '#/school', 'data-act': 'open-school' }, icon('school', 17), t('sh.school.open'))), h('p', { class: 'note-s' }, t('sh.school.note'))];
    const node = scene('school', copy, [h('p', { class: 'sh-lab', id: 'sh-pick' }, t('sh.school.pick')), h('div', { class: 'sh-chips', role: 'group', 'aria-labelledby': 'sh-pick' }, ...btns), detail]);
    choose(sel, false); const ids = STRATEGIES.map(s => s.id), fired = new Set();
    return { node, beat(ms) { if (userSet) return; const k = Math.min(ids.length - 1, Math.floor(ms / 1300)); if (!fired.has(k)) { fired.add(k); choose(ids[k], false); } }, destroy() {} };
  }

  // ——— 6 · Sizin verinizle ———
  function yoursScene() {
    let ext = 0; try { ext = externalResourceCount(performance.getEntriesByType('resource'), location.origin); } catch { ext = 0; }
    const copy = [heading('yours', 'sh.yours.h'), h('p', { class: 'sh-lead' }, t('sh.yours.p1')),
      h('div', { class: 'btns' }, h('a', { class: 'btn primary sh-big', href: '#/research', 'data-act': 'open-research' }, icon('upload', 18), t('sh.yours.cta1')), h('a', { class: 'btn sh-big', href: '#/dynamics' }, icon('dynamics', 18), t('sh.yours.cta2')), h('a', { class: 'btn sh-big', href: '#/school' }, icon('school', 18), t('sh.yours.cta3')))];
    const vis = [h('div', { class: 'sh-panel' }, h('h3', null, t('sh.yours.limitsH')), h('ul', { class: 'sh-limits' }, ...[1, 2, 3].map(i => h('li', null, t('sh.yours.l' + i))))),
      h('p', { class: 'sh-net-count', 'data-field': 'external', 'data-n': String(ext) }, icon('globe', 16), t('sh.yours.net', { n: ext })), h('p', { class: 'note-s' }, t('sh.yours.net.note')), h('p', { class: 'note-s' }, t('sh.indep'))];
    return { node: scene('yours', copy, vis), destroy() {} };
  }

  // ——— Klavye ———
  const onKey = e => {
    const tag = (e.target.tagName || '').toLowerCase(); if (['input', 'select', 'textarea'].includes(tag) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.toLowerCase() === 'f' && tag !== 'button') { toggleFs(); return; }
    if (S.phase !== 'show') return;
    if (e.key === 'ArrowRight' && tag !== 'button') goScene(sceneIndexAt(S.ms) + 1); else if (e.key === 'ArrowLeft' && tag !== 'button') goScene(sceneIndexAt(S.ms) - 1);
    else if (e.key === ' ' && tag !== 'button' && tag !== 'a') { e.preventDefault(); onPlay(); }
  };
  document.addEventListener('fullscreenchange', onFs); window.addEventListener('keydown', onKey);
  main.append(idleCard()); setSize(0); renderFs(); renderBar(); timer = setInterval(tick, TICK_MS);
  return { destroy() {
    dead = true; clearInterval(timer); sceneCtl?.destroy?.(); document.removeEventListener('fullscreenchange', onFs); window.removeEventListener('keydown', onKey);
    if (document.fullscreenElement === root) document.exitFullscreen().catch(() => {}); document.documentElement.classList.remove('presenting');
  } };
}
