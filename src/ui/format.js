import { getLang } from '../app/i18n.js';
const loc = () => (getLang() === 'tr' ? 'tr-TR' : 'en-US');
export const num = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? '—' : x === Infinity ? '∞' : Number(x).toLocaleString(loc(), { minimumFractionDigits: d, maximumFractionDigits: d }));
export const pct = (x, d = 0) => (x === null || x === undefined || Number.isNaN(x) ? '—' : x === Infinity ? '∞' : (x * 100).toLocaleString(loc(), { minimumFractionDigits: d, maximumFractionDigits: d }) + '%');
export const int = x => (x === null || x === undefined ? '—' : Number(x).toLocaleString(loc()));
export const signed = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? '—' : (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toLocaleString(loc(), { minimumFractionDigits: d, maximumFractionDigits: d }));
