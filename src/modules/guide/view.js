// NEXUS Kullanım Kılavuzu — uygulama içi yardım merkezi (#/guide, #/guide/<bölüm>, #/guide/<bölüm>/<blok>).
// İçerik yerel ES modüllerindedir (content-tr.js / content-en.js); ağ isteği yapılmaz, arama çevrimdışı çalışır.
// Metinler textContent ile eklenir; içerikte yalnızca **kalın** ve `kod` işaretleri yorumlanır.
import { h, clear, download } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { t, getLang } from '../../app/i18n.js';
import { FIELDS, templateCsv, templateJson } from '../../core/io/schema.js';
import { SHOTS } from './shots.js';
import './strings.js';

const CONTENT = { tr: () => import('./content-tr.js'), en: () => import('./content-en.js') };
// Bölümden ilgili modüle giden adres (yalnızca uygulamada gerçekten bulunan sayfalar)
export const ROUTES = { home: '#/', experiment: 'deney/', research: '#/research', data: '#/research', integrity: '#/integrity', threshold: '#/threshold', behavior: '#/behavior', dynamics: '#/dynamics', repro: '#/repro', school: '#/school', showcase: '#/showcase' };
const UI = { q: '', hl: '', at: '' }; // arama sorgusu bölümler arasında korunur; hl: sonuca gidince vurgulanacak sözcükler

// ——— arama yardımcıları: uzunluğu koruyan katlama (Türkçe harfler ve aksanlar yok sayılır) ———
const foldCh = c => { let x = c.toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, ''); if (x === 'ı') x = 'i'; return x[0] || c; };
export const fold = s => Array.from(String(s), foldCh).join('');
const termsOf = q => fold(q).split(/\s+/).filter(w => w.length >= 2);

export function blockText(b) {
  const parts = [b.title, b.x, b.plain, b.adv, b.caption];
  for (const it of b.items || []) parts.push(Array.isArray(it) ? it.join(' ') : typeof it === 'object' ? Object.values(it).join(' ') : it);
  for (const k of ['good', 'bad', 'marks']) for (const it of b[k] || []) parts.push(it);
  return parts.filter(Boolean).join(' ').replace(/\*\*|`/g, '');
}
export function searchIndex(sections) {
  const out = [];
  for (const sec of sections) {
    out.push({ sec, bid: null, title: sec.title, text: sec.title + ' ' + (sec.desc || '') });
    sec.blocks.forEach((b, i) => {
      if (b.t === 'glossary') for (const [j, g] of b.items.entries()) out.push({ sec, bid: 'g' + j, title: g.term, text: [g.term, g.short, g.sci, g.use].join(' ') });
      else if (b.t === 'qa') for (const [j, [q, a]] of b.items.entries()) out.push({ sec, bid: bidOf(b, i) + '-' + j, title: q, text: q + ' ' + a.replace(/\*\*|`/g, '') });
      else out.push({ sec, bid: bidOf(b, i), title: b.title || sec.title, text: blockText(b) });
    });
  }
  return out.map(e => ({ ...e, f: fold(e.text), ft: fold(e.title) }));
}
export function search(index, q) {
  const terms = termsOf(q); if (!terms.length) return [];
  const hits = [];
  for (const e of index) {
    if (!terms.every(w => e.f.includes(w))) continue;
    const score = terms.reduce((a, w) => a + (e.ft.includes(w) ? 5 : 0) + (e.bid === null ? 2 : 0) + Math.min(3, e.f.split(w).length - 1), 0);
    hits.push({ ...e, score });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 40);
}
const bidOf = (b, i) => b.id || 'b' + i;

// ——— satır içi biçim: **kalın**, `kod`; isteğe bağlı vurgulama ———
function rich(str, terms) {
  const out = []; const re = /(\*\*[^*]+\*\*|`[^`]+`)/g; let last = 0, m;
  const txt = s => terms?.length ? marked(s, terms) : [s];
  while ((m = re.exec(str))) { if (m.index > last) out.push(...txt(str.slice(last, m.index))); const v = m[0]; out.push(v[0] === '*' ? h('strong', null, ...txt(v.slice(2, -2))) : h('code', null, v.slice(1, -1))); last = m.index + v.length; }
  if (last < str.length) out.push(...txt(str.slice(last)));
  return out;
}
function marked(s, terms) {
  const f = fold(s), spans = [];
  for (const w of terms) { let i = f.indexOf(w); while (i >= 0) { spans.push([i, i + w.length]); i = f.indexOf(w, i + w.length); } }
  if (!spans.length) return [s];
  spans.sort((a, b) => a[0] - b[0]); const merged = [];
  for (const sp of spans) { const l = merged[merged.length - 1]; if (l && sp[0] <= l[1]) l[1] = Math.max(l[1], sp[1]); else merged.push([...sp]); }
  const out = []; let p = 0; for (const [a, b] of merged) { if (a > p) out.push(s.slice(p, a)); out.push(h('mark', null, s.slice(a, b))); p = b; } if (p < s.length) out.push(s.slice(p));
  return out;
}
function snippet(text, terms, n = 170) {
  const f = fold(text); const i = Math.max(0, Math.min(...terms.map(w => { const k = f.indexOf(w); return k < 0 ? Infinity : k; })));
  const a = Math.max(0, (Number.isFinite(i) ? i : 0) - 60), s = text.slice(a, a + n);
  return (a > 0 ? '…' : '') + s + (a + n < text.length ? '…' : '');
}

// ——— blok çiziciler ———
const R = {
  p: b => h('p', null, ...rich(b.x)),
  h: b => h('h3', { class: 'gh3' }, b.x),
  list: b => h('ul', { class: 'glist' }, ...b.items.map(x => h('li', null, ...rich(x)))),
  facts: b => h('dl', { class: 'gfacts' }, ...b.items.map(([k, v], i) => h('div', { class: 'gfact c' + (i % 4) }, h('dt', null, k), h('dd', null, ...rich(v))))),
  steps: b => h('ol', { class: 'gsteps' }, ...b.items.map((it, i) => h('li', null, h('span', { class: 'gn', 'aria-hidden': 'true' }, String(i + 1)), h('div', null, it.title ? h('b', null, it.title) : null, it.x ? h('p', null, ...rich(it.x)) : null),
    it.go ? h('a', { class: 'btn sm', href: it.go }, it.goLabel || t('gd.open'), icon('arrow', 15)) : null))),
  card: b => h('div', { class: ['gcard', 'k-' + (b.kind || 'info')] }, h('div', { class: 'gcard-h' }, icon({ warn: 'warn', sci: 'chart', ok: 'check', example: 'guide', info: 'info', limit: 'warn' }[b.kind] || 'info', 18), h('b', null, b.title)),
    b.x ? h('p', null, ...rich(b.x)) : null, b.items ? h('ul', null, ...b.items.map(x => h('li', null, ...rich(x)))) : null),
  controls: b => h('div', { class: 'gtable-wrap' }, h('table', { class: 'gtable' }, b.title ? h('caption', null, b.title) : null,
    h('tbody', null, ...b.items.map(([k, v]) => h('tr', null, h('th', { scope: 'row' }, k), h('td', null, ...rich(v))))))),
  concept: b => h('details', { class: 'gconcept' }, h('summary', null, icon('info', 17), h('span', null, b.title)),
    h('div', { class: 'gconcept-b' }, h('div', { class: 'glevel plain' }, h('span', { class: 'glevel-t' }, t('gd.plain')), h('p', null, ...rich(b.plain))),
      h('div', { class: 'glevel adv' }, h('span', { class: 'glevel-t' }, t('gd.adv')), h('p', null, ...rich(b.adv))))),
  read: b => h('div', { class: 'gread' }, h('div', { class: 'gcard k-ok' }, h('div', { class: 'gcard-h' }, icon('check', 18), h('b', null, t('gd.good'))), h('ul', null, ...b.good.map(x => h('li', null, ...rich(x))))),
    h('div', { class: 'gcard k-warn' }, h('div', { class: 'gcard-h' }, icon('warn', 18), h('b', null, t('gd.bad'))), h('ul', null, ...b.bad.map(x => h('li', null, ...rich(x)))))),
  qa: (b, i) => h('div', { class: 'gqa' }, ...b.items.map(([q, a], j) => h('details', { class: 'gq', id: 'gb-' + bidOf(b, i) + '-' + j }, h('summary', null, q), h('div', { class: 'gq-a' }, ...a.split('\n\n').map(p => h('p', null, ...rich(p))))))),
  go: b => h('div', { class: 'ggo' }, ...b.items.map(([href, label]) => h('a', { class: 'btn', href }, label, icon('arrow', 15)))),
  fig: b => figure(b),
  dict: b => dictionary(b),
  tpl: () => h('div', { class: 'gtpl' }, h('div', { class: 'btns' },
    h('button', { class: 'btn', type: 'button', 'data-tpl': 'csv', onClick: () => download('dkk-nexus-sablon.csv', templateCsv(), 'text/csv;charset=utf-8') }, icon('download', 16), t('gd.tpl.csv')),
    h('button', { class: 'btn', type: 'button', 'data-tpl': 'json', onClick: () => download('dkk-nexus-sablon.json', templateJson(), 'application/json') }, icon('download', 16), t('gd.tpl.json'))), h('p', { class: 'hint' }, t('gd.tpl.note'))),
  glossary: b => glossary(b),
};

function figure(b) {
  const lang = getLang(), meta = SHOTS[lang]?.[b.src] || SHOTS.tr?.[b.src]; if (!meta) return null;
  const src = new URL(`../../../assets/guide/${meta.lang || lang}/${b.src}.webp`, import.meta.url).href;
  return h('figure', { class: 'gfig', 'data-shot': b.src },
    h('div', { class: 'gshot' }, h('img', { src, alt: b.alt || b.caption || t('gd.fig'), width: meta.w, height: meta.h, loading: 'lazy', decoding: 'async' }),
      ...(b.marks || []).map((_, i) => meta.marks[i] ? h('span', { class: 'gpin', style: { left: meta.marks[i][0] + '%', top: meta.marks[i][1] + '%' }, 'aria-hidden': 'true' }, String(i + 1)) : null)),
    h('figcaption', null, b.caption ? h('p', null, h('b', null, t('gd.fig') + ': '), b.caption) : null,
      b.marks?.length ? h('ol', { class: 'gpins' }, ...b.marks.map(m => h('li', null, ...rich(m)))) : null,
      h('p', { class: 'hint' }, meta.test ? t('gd.figTest') : t('gd.figNoData'))));
}
function dictionary(b) {
  const info = b.fields;
  return h('div', { class: 'gtable-wrap' }, h('table', { class: 'gtable gdict' },
    h('thead', null, h('tr', null, ...['field', 'name', 'type', 'req', 'values', 'example', 'used'].map(k => h('th', { scope: 'col' }, t('gd.dict.' + k))))),
    h('tbody', null, ...FIELDS.map(f => { const x = info[f.key] || {}; const req = f.required ? 'required' : (f.key === 'decision' || f.key === 'public_defend') ? 'either' : 'optional';
      return h('tr', { 'data-field': f.key }, h('th', { scope: 'row' }, h('code', null, f.key), h('span', { class: 'galias' }, t('gd.dict.aliases') + ': ' + f.aliases.filter(a => a !== f.key).join(', '))),
        h('td', null, x.name || '—'), h('td', null, x.type || '—'), h('td', null, h('span', { class: ['greq', req] }, t('gd.req.' + req))), h('td', null, ...rich(x.values || '—')), h('td', null, h('code', null, x.example ?? '—')), h('td', null, x.used || '—')); }))));
}
function glossary(b) {
  const lang = getLang(), items = [...b.items].sort((a, c) => a.term.localeCompare(c.term, lang === 'tr' ? 'tr' : 'en'));
  const list = h('div', { class: 'ggl-list' }), count = h('span', { class: 'hint', 'aria-live': 'polite' });
  const paint = q => {
    const w = termsOf(q); clear(list); let letter = '', n = 0;
    for (const g of items) {
      if (w.length && !w.every(x => fold([g.term, g.short, g.sci, g.use].join(' ')).includes(x))) continue;
      const L = g.term[0].toLocaleUpperCase(lang); if (L !== letter) { letter = L; list.append(h('h3', { class: 'ggl-letter' }, L)); }
      n++; list.append(h('article', { class: 'ggl', id: 'gb-g' + b.items.indexOf(g) }, h('h4', null, g.term), h('p', { class: 'ggl-short' }, ...rich(g.short)),
        h('dl', null, h('dt', null, t('gd.gl.sci')), h('dd', null, ...rich(g.sci)), h('dt', null, t('gd.gl.use')), h('dd', null, ...rich(g.use)))));
    }
    if (!n) list.append(h('p', { class: 'hint' }, t('gd.gl.none'))); count.textContent = t('gd.gl.count', { n });
  };
  const inp = h('input', { type: 'search', id: 'ggl-q', class: 'ggl-q', placeholder: t('gd.gl.filter'), 'aria-label': t('gd.gl.filter'), onInput: () => paint(inp.value) });
  paint(''); return h('div', { class: 'ggl-wrap' }, h('div', { class: 'ggl-bar' }, icon('search', 17), inp, count), list);
}

export async function mount(root) {
  const lang = getLang(), C = await (CONTENT[lang] || CONTENT.tr)();
  if (!document.getElementById('gd-css')) document.head.append(h('link', { id: 'gd-css', rel: 'stylesheet', href: new URL('./guide.css', import.meta.url).href }));
  const SECS = C.SECTIONS, byId = Object.fromEntries(SECS.map(s => [s.id, s])), INDEX = searchIndex(SECS);
  const [, , secId, blockId] = location.hash.replace(/^#\/?/, '#/').split('/');
  const cur = byId[secId] || null;
  if (UI.at !== location.hash) UI.q = ''; // arama yalnızca aynı adreste (ör. dil değişiminde) korunur; başka bölüme geçince temizlenir
  let printing = false;

  const view = h('div', { class: 'view gd', 'data-section': cur ? cur.id : 'home' });
  const head = h('header', { class: 'res-head gd-head' }, h('h1', { id: 'gd-h1', tabindex: '-1' }, cur ? h('span', { class: 'gd-crumb' }, h('a', { href: '#/guide' }, t('gd.title')), ' / ') : null, cur ? cur.title : t('gd.title')),
    h('p', { class: 'lead' }, cur ? cur.desc : t('gd.lead')));
  // arama + yazdır
  const q = h('input', { type: 'search', id: 'gd-q', value: UI.q, placeholder: t('gd.searchPh'), autocomplete: 'off', 'aria-describedby': 'gd-status', onInput: () => { UI.q = q.value; UI.at = location.hash; paintSearch(); }, onKeydown: e => { if (e.key === 'Escape') { q.value = UI.q = ''; paintSearch(); } else if (e.key === 'Enter') { e.preventDefault(); results.querySelector('a')?.focus(); } } });
  const status = h('p', { id: 'gd-status', class: 'gd-status', 'aria-live': 'polite' });
  const tools = h('div', { class: 'gd-tools', role: 'search' }, h('label', { class: 'gd-search', for: 'gd-q' }, icon('search', 18), h('span', { class: 'sr-only' }, t('gd.search')), q),
    h('button', { class: 'btn', type: 'button', 'data-act': 'print', onClick: () => window.print() }, icon('print', 17), h('span', null, t('gd.print'))));
  const results = h('div', { class: 'gd-results', hidden: true });

  // içindekiler (masaüstünde yapışkan kenar sütunu; dar ekranda açılır liste)
  const tocList = () => h('nav', { class: 'gd-toc-nav', 'aria-label': t('gd.toc') },
    h('a', { href: '#/guide', class: 'gd-toc-home', 'aria-current': cur ? null : 'page' }, icon('guide', 16), t('gd.home')),
    ...Object.entries(C.GROUPS).map(([g, label]) => h('div', { class: 'gd-toc-g' }, h('div', { class: 'gd-toc-l' }, label),
      ...SECS.filter(s => s.group === g).map(s => h('a', { href: '#/guide/' + s.id, 'aria-current': cur?.id === s.id ? 'page' : null }, icon(s.icon, 16), h('span', null, s.title))))));
  const toc = h('aside', { class: 'gd-toc' }, h('div', { class: 'gd-toc-in' }, h('div', { class: 'gd-toc-t' }, t('gd.toc')), tocList()));
  const tocM = h('details', { class: 'gd-toc-m' }, h('summary', null, icon('menu', 17), t('gd.toc'), cur ? h('span', { class: 'gd-toc-cur' }, ' · ' + cur.title) : null), tocList());

  const body = h('div', { class: 'gd-body' });
  const sectionEl = (sec, terms) => {
    const route = ROUTES[sec.id];
    return h('section', { class: 'gsec', id: 'gs-' + sec.id, 'data-sec': sec.id, 'aria-labelledby': 'gs-h-' + sec.id },
      h('div', { class: 'gsec-head' }, h('span', { class: 'gsec-ic', 'aria-hidden': 'true' }, icon(sec.icon, 24)), h('h2', { id: 'gs-h-' + sec.id }, sec.title),
        route ? h('a', { class: 'btn primary gsec-go', href: route, 'data-go': sec.id }, sec.id === 'experiment' ? t('gd.openExp') : t('gd.open'), icon('arrow', 15)) : null),
      sec.desc && printing ? h('p', { class: 'lead' }, sec.desc) : null,
      ...sec.blocks.map((b, i) => { const el = R[b.t] ? R[b.t](b, i, terms) : null; if (el) { if (!el.id) el.id = 'gb-' + bidOf(b, i); el.classList.add('gblk'); } return el; }));
  };
  const pager = sec => { const i = SECS.indexOf(sec), p = SECS[i - 1], n = SECS[i + 1];
    return h('nav', { class: 'gd-pager', 'aria-label': t('gd.prev') + ' / ' + t('gd.next') },
      p ? h('a', { class: 'prev', href: '#/guide/' + p.id, rel: 'prev' }, h('span', null, icon('back', 15), t('gd.prev')), h('b', null, p.title)) : h('span'),
      n ? h('a', { class: 'next', href: '#/guide/' + n.id, rel: 'next' }, h('span', null, t('gd.next'), icon('arrow', 15)), h('b', null, n.title)) : h('span')); };
  const landing = () => h('div', { class: 'gd-land' },
    h('h2', { class: 'gd-h2' }, t('gd.paths')),
    h('div', { class: 'gd-paths' }, ...C.PATHS.map((p, i) => h('a', { class: 'gd-path c' + i, href: p.to, 'data-path': p.id }, h('span', { class: 'gd-path-ic' }, icon(p.icon, 22)), h('b', null, p.title), h('span', null, p.desc), h('span', { class: 'gd-path-go' }, icon('arrow', 16))))),
    h('h2', { class: 'gd-h2' }, t('gd.cats')),
    ...Object.entries(C.GROUPS).map(([g, label]) => h('section', { class: 'gd-cat' }, h('h3', null, label),
      h('div', { class: 'gd-cards' }, ...SECS.filter(s => s.group === g).map(s => h('a', { class: 'gd-card', href: '#/guide/' + s.id }, h('span', { class: 'gd-card-ic' }, icon(s.icon, 20)), h('b', null, s.title), h('span', null, s.desc)))))));

  function paintBody() {
    clear(body);
    if (printing) { body.append(h('p', { class: 'gd-print-note' }, t('gd.printNote')), ...SECS.map(s => sectionEl(s))); body.querySelectorAll('details').forEach(d => { d.open = true; }); return; }
    body.append(cur ? sectionEl(cur) : landing()); if (cur) body.append(pager(cur));
  }
  function paintSearch() {
    const terms = termsOf(UI.q), active = UI.q.trim().length > 0;
    results.hidden = !active; body.hidden = active; view.classList.toggle('searching', active); clear(results);
    if (!active) { status.textContent = ''; return; }
    if (!terms.length) { status.textContent = t('gd.searchHint'); return; }
    const hits = search(INDEX, UI.q);
    status.textContent = hits.length ? t('gd.results', { q: UI.q.trim(), n: hits.length }) : t('gd.results0', { q: UI.q.trim() });
    results.append(h('ol', { class: 'gd-hits' }, ...hits.map(e => h('li', null, h('a', { href: '#/guide/' + e.sec.id + (e.bid ? '/' + e.bid : ''), 'data-hit': e.sec.id, onClick: () => { UI.hl = UI.q; UI.q = ''; } },
      h('span', { class: 'gd-hit-sec' }, icon(e.sec.icon, 15), e.sec.title), h('b', null, ...marked(e.title, terms)), h('span', { class: 'gd-hit-s' }, ...marked(snippet(e.text, terms), terms)))))));
  }

  const topBtn = h('button', { class: 'btn icon gd-top', type: 'button', 'aria-label': t('gd.top'), title: t('gd.top'), hidden: true, onClick: () => { window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); document.getElementById('gd-h1')?.focus({ preventScroll: true }); } }, icon('up', 20));
  const onScroll = () => { topBtn.hidden = window.scrollY < 500; };
  const before = () => { printing = true; paintBody(); body.hidden = false; results.hidden = true; };
  const after = () => { printing = false; paintBody(); paintSearch(); };
  window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('beforeprint', before); window.addEventListener('afterprint', after);

  view.append(head, tools, status, results, h('div', { class: 'gd-grid' }, toc, h('div', { class: 'gd-main' }, tocM, body)), topBtn); // sonuçlar içindekilerden önce: klavyede aramadan hemen sonra gelir
  root.append(view);
  paintBody(); paintSearch();

  // derin bağlantı: #/guide/<bölüm>/<blok> → bloğa kaydır, açılır öğeyi aç, eşleşmeleri vurgula
  requestAnimationFrame(() => {
    const target = blockId ? document.getElementById('gb-' + blockId) : null;
    if (target) {
      if (target.tagName === 'DETAILS') target.open = true; target.querySelectorAll?.('details').forEach(d => { d.open = true; });
      target.classList.add('gflash'); target.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70);
      const terms = termsOf(UI.hl); UI.hl = ''; if (terms.length) markIn(target, terms);
      target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true });
    } // bölüm açılınca odak taşınmaz (diğer modüllerle aynı: ilk Tab durağı “İçeriğe geç” bağlantısıdır)
  });
  return { destroy() { window.removeEventListener('scroll', onScroll); window.removeEventListener('beforeprint', before); window.removeEventListener('afterprint', after); } };
}
function markIn(el, terms) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) { if (n.parentElement.closest('mark,code')) continue; const parts = marked(n.nodeValue, terms); if (parts.some(x => typeof x !== 'string')) n.replaceWith(...parts); }
}
