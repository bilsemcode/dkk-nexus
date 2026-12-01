// Denetim/doğrulama hattı: sıralı adımlar, durum rengi (ok/warn/fail/info/none) ve ilgili bölüme götüren düğme.
// Değerler çağıran modülün zaten hesapladığı sonuçlardır; bu bileşen yalnızca sunar.
import { h } from './dom.js';
import { icon } from './icons.js';

const ICON = { ok: 'check', warn: 'warn', fail: 'close', info: 'info', none: 'info' };
// Hedef: aria-labelledby kimliği (ör. 'igr-s'); tıklanınca o bölüme kayar ve başlığına odaklanır.
export function stepTile({ n, label, value, hint, state = 'none', target, cls = '' }) {
  const go = () => {
    const head = target && document.getElementById(target); if (!head) return;
    const sec = head.closest('section') || head; sec.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    head.setAttribute('tabindex', '-1'); head.focus({ preventScroll: true });
  };
  return h('button', { type: 'button', class: ['stat', 'step', 's-' + state, cls], 'data-state': state, 'data-target': target || null, onClick: go },
    h('span', { class: 'step-n', 'aria-hidden': 'true', 'data-n': n != null ? String(n) : null }, icon(ICON[state] || 'info', 14)), // numara CSS ile (metin içeriğine karışmaz)
    h('span', { class: 'stat-v sm' }, value), h('span', { class: 'stat-l' }, label), hint ? h('span', { class: 'stat-h' }, hint) : null);
}
