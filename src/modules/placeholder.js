import { h, clear } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { t } from '../app/i18n.js';
export function mountPlaceholder(root, mod) {
  clear(root).append(h('div', { class: 'view view-enter' },
    h('div', { class: 'empty', style: { maxWidth: '720px', margin: '40px auto' } },
      icon(mod.icon, 36), h('h1', null, t('ph.title', { name: t('mod.' + mod.id) })),
      h('p', { class: 'note' }, t('ph.body')),
      h('div', null, h('b', null, t('ph.scope') + ': '), t('desc.' + mod.id)),
      h('a', { class: 'btn primary', href: '#/dynamics' }, icon('dynamics', 16), t('ph.try') + ': ' + t('mod.dynamics')))));
}
