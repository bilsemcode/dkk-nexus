// Kılavuz içerik blokları için kısa yapıcılar (content-tr.js ve content-en.js ortak kullanır).
export const P = x => ({ t: 'p', x });
export const H = (x, id) => ({ t: 'h', x, id });
export const L = items => ({ t: 'list', items });
export const FA = items => ({ t: 'facts', items });
export const S = (items, id) => ({ t: 'steps', items, id });
export const C = (kind, title, x, items) => ({ t: 'card', kind, title, x, items });
export const CT = (title, items) => ({ t: 'controls', title, items });
export const K = (title, plain, adv) => ({ t: 'concept', title, plain, adv });
export const RD = (good, bad) => ({ t: 'read', good, bad });
export const QA = (items, id) => ({ t: 'qa', items, id });
export const GO = items => ({ t: 'go', items });
export const F = (src, caption, marks) => ({ t: 'fig', src, caption, marks });
export const DICT = fields => ({ t: 'dict', fields });
export const TPL = () => ({ t: 'tpl' });
export const GL = items => ({ t: 'glossary', items, id: 'glossary' });
