// Erişilebilir sekme çubuğu (WAI-ARIA tabs deseni): ←/→/Home/End ile gezinme, seçili sekme tek Tab durağı.
// Paneller DOM'da kalır (yalnızca `hidden`); grafikler görünür olunca kendi ResizeObserver'ı ile yeniden çizilir.
// "Tümü" sekmesi (id 'all') bütün panelleri birlikte gösterir: rapor/yazdırma ve eksiksiz inceleme için.
import { h } from './dom.js';
import { icon } from './icons.js';

let seq = 0;
// items: [{ id, label, icon?, panels: [Element,...] }]; state: { tab } (modül düzeyi nesne: sayfa değişince korunur)
export function tabs({ items, state, key = 'tab', label, onChange }) {
  const uid = 'tb' + (++seq), ids = items.map(it => it.id);
  if (!ids.includes(state[key])) state[key] = ids[0];
  const btns = items.map(it => h('button', { type: 'button', role: 'tab', id: `${uid}-${it.id}`, 'data-tab': it.id, onClick: () => select(it.id, false), onKeydown: e => keys(e, it.id) },
    it.icon ? icon(it.icon, 16) : null, h('span', null, it.label)));
  const bar = h('div', { class: 'tabs', role: 'tablist', 'aria-label': label }, ...btns);
  const panelsOf = it => it.panels.filter(Boolean);
  items.forEach(it => panelsOf(it).forEach(p => { p.setAttribute('role', 'tabpanel'); if (!p.hasAttribute('aria-labelledby')) p.setAttribute('aria-labelledby', `${uid}-${it.id}`); }));
  function apply() {
    const cur = state[key], all = cur === 'all';
    items.forEach((it, i) => {
      const on = it.id === cur; btns[i].setAttribute('aria-selected', String(on)); btns[i].tabIndex = on ? 0 : -1;
      panelsOf(it).forEach(p => { p.hidden = !(all || on) || (it.id === 'all'); });
    });
  }
  function select(id, focus) { state[key] = id; apply(); if (focus) btns[ids.indexOf(id)].focus(); onChange?.(id); }
  function keys(e, id) {
    const i = ids.indexOf(id), n = ids.length, to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (to >= 0) { e.preventDefault(); select(ids[to], true); }
  }
  apply();
  return { bar, select: id => select(id, false) };
}
