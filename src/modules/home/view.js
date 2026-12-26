// Marka ana sayfası. Kahraman alanı motorun GERÇEK çıktısını oynatır: aynı ağ, aynı eşikler, iki farklı başlangıç.
// Her adımdaki sayı simülasyonun kaydettiği durumdan okunur; görsel için ayrı bir "sahte" mantık yoktur.
import { h, clear } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { logoMark, wordmark } from '../../ui/logo.js';
import { t } from '../../app/i18n.js';
import './strings.js';
import { MODULES } from '../../app/modules.js';
import { buildScenario, createSimulation } from '../../core/dynamics/model.js';
import { BASE_CONFIG, presetById } from '../dynamics/presets.js';
import { NetView } from '../dynamics/netview.js';

const SEED = 3;          // aynı ağda iki başlangıç: kümeye yığılmış / kümelere dağılmış (motorda doğrulanmış örnek)
const STEP_MS = 360, HOLD_START = 1100, HOLD_END = 3000;

function buildScenes() {
  const [A, B] = presetById('cluster_seeding').make(BASE_CONFIG), mk = c => { const sim = createSimulation(buildScenario(c, SEED)); sim.run(); return sim; };
  const lastChange = sim => { let e = 0; for (let i = 1; i < sim.frac.length; i++) if (sim.frac[i] !== sim.frac[i - 1]) e = i; return Math.max(1, e); };
  return [{ key: 'home.sc.conc', sim: mk(B) }, { key: 'home.sc.spread', sim: mk(A) }].map(s => ({ ...s, end: lastChange(s.sim) }));
}

export function mount(host) {
  if (!document.getElementById('home-css')) document.head.append(h('link', { id: 'home-css', rel: 'stylesheet', href: new URL('./home.css', import.meta.url).href }));
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; let playing = !reduce, timer = 0, destroyed = false, sceneIdx = 0, step = 0, pos = null;
  const scenes = buildScenes(), n = scenes[0].sim.net.n;

  // ——— Kahraman alanı ———
  const canvas = h('canvas', { 'aria-hidden': 'true' }), wrap = h('div', { class: 'hero-net' }, canvas);
  const sceneLbl = h('b', { class: 'sc' }), read = h('span', { class: 'rd', 'aria-live': 'off' });
  const playBtn = h('button', { class: 'btn icon ghost', type: 'button', onClick: () => { playing = !playing; sync(); if (playing) schedule(300); else clearTimeout(timer); } });
  const fig = h('figure', { class: 'hero-fig', role: 'img', 'aria-label': t('home.hero.aria') }, wrap,
    h('figcaption', null, h('div', { class: 'cap-l' }, sceneLbl, read), h('div', { class: 'cap-r' }, h('span', { class: 'lg' }, h('i', { class: 'dot silent' }), t('home.legend.silent')), h('span', { class: 'lg' }, h('i', { class: 'dot act' }), t('home.legend.active')), playBtn)),
    h('p', { class: 'disc' }, t('home.disc')));
  const hero = h('section', { class: 'hero stage' },
    h('div', { class: 'hero-copy' },
      h('div', { class: 'logo-anim hero-brand' }, logoMark({ size: 46, animated: true }), wordmark()),
      h('h1', null, t('app.slogan')), h('p', { class: 'lead' }, t('home.lead')),
      h('div', { class: 'cta' }, h('a', { class: 'btn primary', href: '#/research/results' }, icon('chart',17), t('home.results')), h('a', { class: 'btn', href: '#/research/local' }, icon('upload', 17), t('home.cta.upload')), h('a', { class: 'btn', href: '#/dynamics' }, icon('dynamics', 17), t('home.cta.explore')))),
    fig);

  const view = new NetView(canvas, { margins: { top: 26, bottom: 26, side: 40 } });
  function sync() { playBtn.replaceChildren(icon(playing ? 'pause' : 'play', 17)); playBtn.setAttribute('aria-label', playing ? t('home.pause') : t('home.play')); playBtn.title = playBtn.getAttribute('aria-label'); }
  function showStep(s) { step = s; const sc = scenes[sceneIdx]; view.setStep(s); sceneLbl.textContent = t(sc.key); read.textContent = t('home.read', { t: s, a: Math.round(sc.sim.frac[s] * n), n }); }
  function loadScene(i) { sceneIdx = i; view.setSimulation(scenes[i].sim, i === 0 && !pos ? { seed: 5 } : { follow: { pos } }); showStep(0); }
  function schedule(ms) { clearTimeout(timer); timer = setTimeout(tick, ms); }
  function tick() {
    if (destroyed || !playing) return; if (document.hidden) return schedule(600);
    if (!pos) { if (view.layout && !view.layout.done) return schedule(120); pos = view.getPositions(); } // konumlar oturana kadar bekle
    const sc = scenes[sceneIdx];
    if (step < sc.end) { showStep(step + 1); return schedule(step === sc.end ? HOLD_END : STEP_MS); }
    loadScene((sceneIdx + 1) % scenes.length); schedule(HOLD_START);
  }
  loadScene(0); sync();
  if (reduce) { const check = () => { if (view.layout && !view.layout.done) return setTimeout(check, 120); pos = view.getPositions(); loadScene(1); showStep(scenes[1].end); }; check(); }
  else schedule(HOLD_START + 700);

  // ——— Nasıl çalışır ———
  const how = h('section', { class: 'how', 'aria-labelledby': 'how-h' }, h('h2', { id: 'how-h' }, t('home.how.title')),
    h('ol', { class: 'flow' }, ...[['1', '#/research', 'research'], ['2', '#/research', 'integrity'], ['3', '#/dynamics', 'dynamics']].map(([k, href, ic]) =>
      h('li', null, h('a', { href }, h('span', { class: 'n', 'aria-hidden': 'true' }, k), h('span', { class: 'ft' }, icon(ic, 18), h('b', null, t('home.how.' + k))), h('span', { class: 'fd' }, t('home.how.' + k + 'd')))))));

  // ——— Modüller ———
  const modules = h('section', { class: 'mods', 'aria-labelledby': 'mods-h' }, h('div', { class: 'mods-head' }, h('h2', { id: 'mods-h' }, t('home.modules')), h('p', { class: 'note-s' }, t('home.mod.sub'))),
    h('ul', { class: 'mlist' }, ...MODULES.filter(m => m.id !== 'home').map(m => h('li', { class: m.status === 'active' ? 'on' : 'off' },
      h('a', { href: m.href || '#/' + m.route }, h('span', { class: 'mi' }, icon(m.icon, 22)), h('span', { class: 'mt' }, h('b', null, t('mod.' + m.id)), h('span', null, t('desc.' + m.id))), h('span', { class: ['mtag', m.status] }, t('status.' + m.status)))))));

  // ——— İlkeler ———
  const principles = h('section', { class: 'prin', 'aria-labelledby': 'prin-h' }, h('h2', { id: 'prin-h' }, t('home.p.title')),
    h('div', { class: 'prin-grid' }, ...[1, 2, 3, 4].map(k => h('div', { class: 'pr' }, h('b', null, t('home.p' + k)), h('p', null, t('home.p' + k + 'd'))))));

  clear(host).append(h('div', { class: 'view home view-enter' }, hero, how, modules, principles));
  return { destroy() { destroyed = true; clearTimeout(timer); view.destroy(); } };
}
