// Türkçe + İngilizce. Eksik İngilizce anahtarlar Türkçeye, o da yoksa anahtarın kendisine düşer (eksik çeviri görünür kalır).
const dict = { tr: {}, en: {} }; const listeners = new Set();
let lang = 'tr';
try { const saved = localStorage.getItem('dkk-lang'); if (saved === 'tr' || saved === 'en') lang = saved; } catch { /* depolama kapalı olabilir */ }
if (typeof document !== 'undefined') document.documentElement.lang = lang;
export const addStrings = (tr, en) => { Object.assign(dict.tr, tr); Object.assign(dict.en, en); };
export const getLang = () => lang;
export function setLang(l) {
  if (l !== 'tr' && l !== 'en') return; lang = l;
  try { localStorage.setItem('dkk-lang', l); } catch { /* yoksay */ }
  document.documentElement.lang = l; listeners.forEach(f => f(l));
}
export const onLang = f => { listeners.add(f); return () => listeners.delete(f); };
export function t(key, params) {
  let str = dict[lang][key] ?? dict.tr[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) str = str.replaceAll(`{${k}}`, String(v));
  return str;
}
