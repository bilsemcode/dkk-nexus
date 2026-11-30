// DKK NEXUS erişilebilirlik denetçisi — sayfa içinde çalışır (axe-core çevrimdışı ortamda yok; WCAG 2.2 AA'nın otomatikleştirilebilen bölümü).
// Dönüş: [{rule, sel, msg, html}]. Kurallar: dil, başlık, landmark, başlık sırası, erişilebilir ad, görsel/tuval alternatifi, benzersiz id,
// aria başvuruları, geçerli rol, tabindex>0, kontrast (1.4.3), hedef boyutu (2.5.8), tablo adı.
(opts => {
  const V = [], MAXPER = 12, cnt = {};
  const sel = el => { if (el.id) return '#' + el.id; const p = []; let e = el; for (let i = 0; e && e.nodeType === 1 && i < 4; i++, e = e.parentElement) { let s = e.tagName.toLowerCase(); if (e.classList.length) s += '.' + [...e.classList].slice(0, 2).join('.'); p.unshift(s); } return p.join(' > '); };
  const add = (rule, el, msg) => { cnt[rule] = (cnt[rule] || 0) + 1; if (cnt[rule] <= MAXPER) V.push({ rule, sel: sel(el), msg, html: el.outerHTML.slice(0, 110).replace(/\s+/g, ' ') }); };
  const cs = el => getComputedStyle(el);
  const visible = el => { const r = el.getBoundingClientRect(), s = cs(el); if (r.width <= 0 || r.height <= 0 || s.visibility === 'hidden' || s.display === 'none') return false; for (let e = el; e; e = e.parentElement) if (e.hidden || e.getAttribute('aria-hidden') === 'true' || cs(e).display === 'none') return false; return true; };
  const txt = el => (el.innerText || el.textContent || '').trim();
  const nameOf = el => {
    const lb = el.getAttribute('aria-labelledby'); if (lb) { const t = lb.split(/\s+/).map(i => document.getElementById(i)).filter(Boolean).map(x => x.textContent.trim()).join(' ').trim(); if (t) return t; }
    const al = (el.getAttribute('aria-label') || '').trim(); if (al) return al;
    if (el.labels && el.labels.length) { const t = [...el.labels].map(l => l.textContent.trim()).join(' ').trim(); if (t) return t; }
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) && el.closest('label')) { const t = el.closest('label').textContent.trim(); if (t) return t; }
    const t = txt(el); if (t) return t;
    const im = el.querySelector('img[alt]'); if (im && im.alt.trim()) return im.alt.trim();
    const svg = el.querySelector('svg[aria-label], svg title'); if (svg) { const s = (svg.getAttribute('aria-label') || svg.textContent || '').trim(); if (s) return s; }
    return (el.getAttribute('title') || '').trim() || (el.tagName === 'INPUT' && ['button', 'submit'].includes(el.type) ? el.value : '');
  };
  // 1) belge
  const lang = document.documentElement.lang; if (!/^(tr|en)$/.test(lang) || (opts.lang && lang !== opts.lang)) add('doc-lang', document.documentElement, 'lang=' + lang + ' beklenen=' + opts.lang);
  if (!document.title.trim()) add('doc-title', document.documentElement, 'başlık boş');
  // 2) landmark
  const mains = [...document.querySelectorAll('main, [role=main]')].filter(visible); if (mains.length !== 1) add('landmark-main', document.body, 'görünür main sayısı ' + mains.length);
  if (![...document.querySelectorAll('nav, [role=navigation]')].some(visible)) add('landmark-nav', document.body, 'nav yok');
  const skip = document.querySelector('a.skip, a[href="#main"]'); if (!skip || !document.querySelector(skip.getAttribute('href'))) add('skip-link', document.body, 'atlama bağlantısı yok / hedefi yok');
  // 3) başlıklar
  const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(visible); const h1s = hs.filter(h => h.tagName === 'H1'); if (h1s.length !== 1) add('h1', document.body, 'görünür h1 sayısı ' + h1s.length);
  let prev = 0; for (const h of hs) { const l = +h.tagName[1]; if (prev && l > prev + 1) add('heading-order', h, `h${prev} → h${l}`); if (!txt(h)) add('heading-empty', h, 'boş başlık'); prev = l; }
  // 4) erişilebilir ad
  const ROLES = new Set('alert alertdialog application article banner button cell checkbox columnheader combobox complementary contentinfo definition dialog directory document feed figure form generic grid gridcell group heading img link list listbox listitem log main marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox separator slider spinbutton status switch tab table tablist tabpanel term textbox timer toolbar tooltip tree treegrid treeitem'.split(' '));
  const inter = document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=switch], [role=checkbox], [role=link], [role=menuitem], [role=slider], [tabindex]:not([tabindex="-1"])');
  for (const el of inter) { if (!visible(el)) continue; if (!nameOf(el)) add('name', el, 'erişilebilir ad yok'); if (+el.getAttribute('tabindex') > 0) add('tabindex', el, 'tabindex>0'); }
  for (const el of document.querySelectorAll('[role]')) { for (const r of el.getAttribute('role').split(/\s+/)) if (!ROLES.has(r)) add('role-valid', el, 'geçersiz rol ' + r); }
  // 5) görseller
  for (const el of document.querySelectorAll('img')) if (visible(el) && !el.hasAttribute('alt')) add('img-alt', el, 'alt yok');
  for (const el of document.querySelectorAll('svg[role=img]')) if (visible(el) && !nameOf(el)) add('svg-name', el, 'role=img svg adsız');
  for (const el of document.querySelectorAll('canvas')) if (visible(el) && !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || (el.getAttribute('role') === 'img' && nameOf(el)) || el.closest('[aria-label],[aria-labelledby]'))) add('canvas-name', el, 'tuvalin metin alternatifi yok');
  // 6) id ve aria başvuruları
  const ids = {}; for (const el of document.querySelectorAll('[id]')) { ids[el.id] = (ids[el.id] || 0) + 1; } for (const [i, n] of Object.entries(ids)) if (n > 1) add('dup-id', document.getElementById(i), `id="${i}" ${n} kez`);
  for (const el of document.querySelectorAll('[aria-labelledby],[aria-describedby],[aria-controls],[aria-owns]')) for (const a of ['aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns']) { const v = el.getAttribute(a); if (v) for (const i of v.split(/\s+/)) if (!document.getElementById(i)) add('aria-ref', el, `${a}="${i}" bulunamadı`); }
  // 7) tablolar
  for (const t of document.querySelectorAll('table')) if (visible(t) && !(t.querySelector('caption') && txt(t.querySelector('caption')) || nameOf(t) || t.getAttribute('role') === 'presentation')) add('table-name', t, 'tablo adı yok');
  // 8) hedef boyutu (2.5.8: 24×24; satır içi bağlantılar ve doğal metin içindekiler muaf)
  for (const el of inter) { if (!visible(el)) continue; const r = el.getBoundingClientRect(), s = cs(el); if (el.tagName === 'A' && s.display === 'inline') continue; if (el.closest('.sr-only')) continue; if (el.matches('input[type=file]')) continue; if (r.width < 24 || r.height < 24) add('target-size', el, `${Math.round(r.width)}×${Math.round(r.height)} px`); }
  // 9) kontrast (1.4.3) — arka planı çözülemeyenler (gradyan/görsel/tuval) atlanır ve sayılır
  const parse = c => { const cm = c.match(/color\(srgb ([^)]+)\)/); if (cm) { const p = cm[1].split(/[ \/]+/).filter(Boolean).map(Number); return { r: p[0] * 255, g: p[1] * 255, b: p[2] * 255, a: p.length > 3 ? p[3] : 1 }; } const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const bgOf = el => { const layers = []; for (let e = el; e; e = e.parentElement) { const s = cs(e); if (s.backgroundImage !== 'none') return null; const c = parse(s.backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; } } let b = { r: 255, g: 255, b: 255, a: 1 }; for (const l of layers.reverse()) b = over(l, b); return b; };
  const opAcc = el => { let o = 1; for (let e = el; e; e = e.parentElement) o *= +cs(e).opacity; return o; };
  let skipped = 0, checked = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const seen = new Set();
  for (let n; (n = walker.nextNode());) {
    const el = n.parentElement; if (el && (el.closest(':disabled,[aria-disabled="true"]'))) continue; /* etkin olmayan bileşenler 1.4.3 kapsamı dışı */ if (!el || seen.has(el) || !n.textContent.trim() || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName) || !visible(el) || el.closest('.sr-only')) continue; seen.add(el);
    const s = cs(el), fg0 = parse(s.color), bg = bgOf(el); if (!fg0 || !bg) { skipped++; continue; }
    const op = opAcc(el); const fg = over({ ...fg0, a: fg0.a * op }, bg); const L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
    const px = parseFloat(s.fontSize), bold = +s.fontWeight >= 700, large = px >= 24 || (px >= 18.66 && bold); const need = large ? 3 : 4.5; checked++;
    if (ratio < need - 0.005) add('contrast', el, `oran ${ratio.toFixed(2)} < ${need} (${s.color} / ${bg.r | 0},${bg.g | 0},${bg.b | 0}; ${Math.round(px)}px) "${n.textContent.trim().slice(0, 30)}"`);
  }
  return { violations: V, counts: cnt, contrast: { checked, skipped } };
})
