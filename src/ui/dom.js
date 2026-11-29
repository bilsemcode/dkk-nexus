// Güvenli DOM yardımcıları: metin her zaman textContent ile eklenir (innerHTML ile veri yerleştirilmez).
const SVG_NS = 'http://www.w3.org/2000/svg';
function apply(node, attrs) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.setAttribute('class', Array.isArray(v) ? v.filter(Boolean).join(' ') : v);
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') node[k] = v;
    else node.setAttribute(k, v === true ? '' : String(v));
  }
}
function append(node, children) {
  for (const c of children.flat(Infinity)) { if (c === null || c === undefined || c === false) continue; node.append(c instanceof Node ? c : document.createTextNode(String(c))); }
}
export const h = (tag, attrs, ...children) => { const n = document.createElement(tag); apply(n, attrs); append(n, children); return n; };
export const s = (tag, attrs, ...children) => { const n = document.createElementNS(SVG_NS, tag); apply(n, attrs); append(n, children); return n; };
export const clear = node => { while (node.firstChild) node.removeChild(node.firstChild); return node; };
export const fmtPct = (x, d = 0) => (x === null || x === undefined || Number.isNaN(x) ? '—' : (x * 100).toFixed(d).replace('.', ',') + '%');
export const fmtNum = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? '—' : Number(x).toFixed(d).replace('.', ','));
export function download(filename, data, type = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const a = h('a', { href: URL.createObjectURL(blob), download: filename }); document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
