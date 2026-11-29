import { h, clear } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { logoMark } from '../../ui/logo.js';
import { t } from '../../app/i18n.js';
import { MODULES } from '../../app/modules.js';
// Geçici ana sayfa; marka ana sayfası görev #5'te tamamlanacak.
export function mount(root) {
  clear(root).append(h('div', { class: 'view view-enter' },
    h('div', { class: 'logo-anim', style: { display: 'flex', gap: '20px', alignItems: 'center', marginBottom: '22px' } }, logoMark({ size: 72, animated: true }),
      h('div', null, h('h1', null, t('app.name')), h('p', { class: 'note' }, t('app.slogan')))),
    h('h2', { style: { margin: '18px 0 10px' } }, t('home.modules')),
    h('div', null, ...MODULES.filter(m => m.id !== 'home').map(m => h('a', { href: m.href || '#/' + m.route, style: { display: 'flex', gap: '12px', padding: '10px 0', borderBottom: '1px solid var(--hair)', textDecoration: 'none', color: 'inherit', alignItems: 'center' } },
      icon(m.icon, 20), h('b', { style: { minWidth: '170px' } }, t('mod.' + m.id)), h('span', { class: 'note', style: { fontFamily: 'var(--font-ui)', fontSize: '.92rem' } }, t('desc.' + m.id)))))));
}
