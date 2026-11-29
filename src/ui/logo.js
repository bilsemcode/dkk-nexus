// DKK NEXUS özgün logosu: dört düğümlü bir ağ "N" harfini çizer. Düğümler sessizlikten (içi boş) eyleme (dolu, sıcak) doğru yanar:
// "Dijital sessizlikten kolektif harekete." Dış kaynaktan görsel/şekil kullanılmamıştır.
import { s, h } from './dom.js';
export const LOGO_SVG = (animated = false) => `
<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="DKK NEXUS">
  <path d="M10 37V11l28 26V11" fill="none" stroke="#14B8A6" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>
  <circle cx="10" cy="37" r="6.2" fill="#F5A623" opacity=".18"${animated ? ' class="lg-halo"' : ''}/>
  <circle cx="10" cy="37" r="4.6" fill="#F5A623"${animated ? ' class="lg-n lg-n1"' : ''}/>
  <circle cx="10" cy="11" r="4.6" fill="#F5A623"${animated ? ' class="lg-n lg-n2"' : ''}/>
  <circle cx="38" cy="37" r="4.6" fill="#0B1F20" stroke="#F5A623" stroke-width="2.2"${animated ? ' class="lg-n lg-n3"' : ''}/>
  <circle cx="38" cy="11" r="4.6" fill="#0B1F20" stroke="#5F8F8F" stroke-width="2"${animated ? ' class="lg-n lg-n4"' : ''}/>
</svg>`;
export function logoMark({ size = 36, animated = false } = {}) {
  const w = h('span', { class: 'logo-mark', style: { width: size + 'px', height: size + 'px' } });
  w.innerHTML = LOGO_SVG(animated); // sabit, kod içi işaretleme
  return w;
}
export function wordmark({ compact = false } = {}) {
  return h('span', { class: 'wordmark' }, h('b', null, 'DKK'), h('span', { class: 'wm-nexus' }, ' NEXUS'), compact ? null : null);
}
