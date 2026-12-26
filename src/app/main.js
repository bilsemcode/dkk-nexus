import './strings.js';
import { h, clear } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { logoMark, wordmark } from '../ui/logo.js';
import { t, getLang, setLang, onLang } from './i18n.js';
import { store } from './store.js';
import { MODULES } from './modules.js';
import { mountPlaceholder } from '../modules/placeholder.js';
import { initPwa, pwaWidget, offlineChip } from './pwa.js';

export const VERSION = '1.0.0-rc.1';
const loaders = {
  home: () => import('../modules/home/view.js'),
  research: () => import('../modules/research/view.js'),
  threshold: () => import('../modules/threshold/view.js'),
  integrity: () => import('../modules/integrity/view.js'),
  repro: () => import('../modules/repro/view.js'),
  behavior: () => import('../modules/behavior/view.js'),
  school: () => import('../modules/school/view.js'),
  showcase: () => import('../modules/showcase/view.js'),
  dynamics: () => import('../modules/dynamics/view.js'),
  guide: () => import('../modules/guide/view.js'),
};
const root = document.getElementById('root');
let current = null, navEl, viewHost, titleEl, chipSlot, token = 0;

const routeId = () => { const r = location.hash.replace(/^#\/?/, '').split(/[?/]/)[0]; return MODULES.find(m => m.route === r && !m.href) || MODULES[0]; };

// Dar ekranda uzun giriş paragrafları 3 satıra kısaltılır (yalnızca görsel; metnin tamamı DOM'da ve ekran okuyucuda kalır) + "Devamını oku"
function enhanceLeads(root) {
  if (!matchMedia('(max-width: 600px)').matches) return;
  for (const p of root.querySelectorAll('.res-head .lead')) {
    if (p.dataset.clamp) continue; p.dataset.clamp = '1'; p.classList.add('clamp');
    requestAnimationFrame(() => {
      if (p.scrollHeight <= p.clientHeight + 2) { p.classList.remove('clamp'); return; }
      const b = h('button', { type: 'button', class: 'more-btn', 'aria-expanded': 'false', onClick: () => { const open = p.classList.toggle('clamp') === false; b.setAttribute('aria-expanded', String(open)); b.textContent = t(open ? 'app.less' : 'app.more'); } }, t('app.more'));
      p.after(b);
    });
  }
}
function datasetChip() {
  if (location.hash.split('?')[0] === '#/research/results' || (location.hash === '#/research' && !store.get().dataset)) return h('a',{class:'chip dataset loaded',href:'#/research/results'},h('span',{class:'dot'}),getLang()==='tr'?'Araştırma sonuçları':'Research results');
  const ds = store.get().dataset;
  if (!ds) return h('a', { class: 'chip dataset', href: '#/research', title: t('ds.label') }, h('span', { class: 'dot' }), h('span', null, h('span', { class: 'lbl-long' }, t('ds.label') + ': '), h('b', null, t('ds.none'))));
  return h('a', { class: ['chip dataset', 'loaded', ds.testMode && 'test'], href: '#/research', title: ds.name },
    h('span', { class: 'dot' }), h('span', null, h('span', { class: 'lbl-long' }, t('ds.label') + ': '), h('b', null, ds.testMode ? t('ds.test') : ds.name), ' — ' + t('ds.records', { n: ds.rows.length.toLocaleString(getLang() === 'tr' ? 'tr-TR' : 'en-US') })));
}

// Modül başlığının yanındaki küçük yardım bağlantısı: Kullanım Kılavuzu'nun o modüle ait bölümünü açar
const helpLink = mod => mod.id === 'guide' ? null : h('a', { class: 'btn icon ghost help-link', href: '#/guide/' + mod.id, title: t('nav.help'), 'aria-label': t('nav.help') + ': ' + t('mod.' + mod.id) }, icon('help', 18));

function buildShell() {
  clear(root);
  const groups = { main: 'nav.main', lab: 'nav.lab', edu: 'nav.edu' };
  const items = g => MODULES.filter(m => m.group === g).map(m => {
    const href = m.href ? m.href : '#/' + m.route, active = !m.href && routeId().id === m.id && location.hash !== '#/research/results';
    return h('a', { class: 'nav-item', href, 'aria-current': active ? 'page' : null, onClick: () => navEl.classList.remove('open') },
      icon(m.icon, 19), h('span', { class: 'lbl' }, t('mod.' + m.id)), m.status === 'planned' ? h('span', { class: 'tag', title: t('status.planned'), role: 'img', 'aria-label': t('status.planned') }) : null);
  });
  navEl = h('nav', { class: 'nav', 'aria-label': t('app.name') },
    h('button', { class: 'btn icon ghost nav-close', 'aria-label': t('nav.close'), onClick: () => navEl.classList.remove('open') }, icon('close', 18)),
    h('a', { class: 'brand', href: '#/' }, logoMark({ size: 38 }), h('span', null, wordmark(), h('span', { class: 'brand-sub' }, t('app.subtitle')))),
    h('a', {class:['nav-item', location.hash === '#/research/results' && 'active'],href:'#/research/results','aria-current':location.hash === '#/research/results'?'page':null,onClick:()=>navEl.classList.remove('open')},icon('chart',19),h('span',{class:'lbl'},getLang()==='tr'?'Araştırma sonuçları':'Research results')),
    ...Object.entries(groups).map(([g, k]) => h('div', { class: 'nav-group' }, h('div', { class: 'nav-group-label' }, t(k)), ...items(g))),
    h('div', { class: 'nav-foot' }, pwaWidget(), h('span', { class: 'nav-ver' }, 'v' + VERSION),
      h('a', { class: 'nav-item nav-guide', href: '#/guide', 'aria-current': routeId().id === 'guide' ? 'page' : null, onClick: () => navEl.classList.remove('open') }, icon('guide', 19), h('span', { class: 'lbl' }, t('mod.guide')))));
  titleEl = h('div', { class: 'top-title' });
  chipSlot = h('span', { class: 'chip-slot' });
  const langSeg = h('div', { class: 'seg', role: 'group', 'aria-label': t('lang.label') },
    ...['tr', 'en'].map(l => h('button', { 'aria-pressed': String(getLang() === l), lang: l, onClick: () => setLang(l) }, l.toUpperCase())));
  const top = h('header', { class: ['top', routeId().dark && 'stage'] },
    h('button', { class: 'btn icon ghost menu-btn', 'aria-label': t('nav.open'), onClick: () => navEl.classList.add('open') }, icon('menu', 20)),
    titleEl, helpLink(routeId()), h('div', { class: 'top-spacer' }), offlineChip(), chipSlot, langSeg);
  viewHost = h('main', { id: 'main', tabindex: '-1' });
  root.append(h('a', { class: 'skip', href: '#main', onClick: e => { e.preventDefault(); viewHost.focus(); } }, t('nav.skip')), h('div', { class: 'app' }, navEl, h('div', { class: 'main' }, top, viewHost)));
  chipSlot.replaceWith(chipSlot = h('span', { class: 'chip-slot' }, datasetChip()));
}

async function render() {
  const my = ++token, mod = routeId();
  if (current?.destroy) { try { current.destroy(); } catch (e) { console.error(e); } }
  current = null; buildShell();
  titleEl.textContent = t('mod.' + mod.id); document.title = `${t('mod.' + mod.id)} — DKK NEXUS`;
  clear(viewHost);
  try {
    if (loaders[mod.id]) { const m = await loaders[mod.id](); if (my !== token) return; current = await m.mount(viewHost, { t, store, module: mod }) || null; enhanceLeads(viewHost); }
    else mountPlaceholder(viewHost, mod);
  } catch (e) {
    console.error(e); clear(viewHost).append(h('div', { class: 'view' }, h('div', { class: 'banner' }, icon('info', 18), h('div', null, h('b', null, 'Hata / Error: '), String(e.message || e)))));
  }
}
store.subscribe(() => { if (chipSlot) chipSlot.replaceChildren(datasetChip()); });
window.addEventListener('hashchange', render);
onLang(render);
render();
initPwa();
