// Çevrimdışı (PWA) testleri: önbellek listesi güncelliği ve eksiksizliği, manifest/simgeler, service worker davranışı (sahte ortamda), kaynak denetimi.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildPrecache, ROOT } from '../tools/build-precache.js';

const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const exists = f => fs.existsSync(path.join(ROOT, f));
const { files, version, body } = buildPrecache();
const SET = new Set(files);

const walkSrc = (dir, out = []) => { for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) { const r = dir + '/' + e.name; e.isDirectory() ? walkSrc(r, out) : out.push(r); } return out; };
const norm = p => path.posix.normalize(p);

test('sw-precache.js güncel (src/assets/index.html/manifest değişince `node tools/build-precache.js` çalıştırılmalı)', () => {
  assert.equal(read('sw-precache.js'), body, 'sw-precache.js eski — node tools/build-precache.js');
  assert.match(version, /^[0-9a-f]{12}$/);
});

test('önbellek listesi: uygulama kabuğu var; eski sayfalar, test verisi, belgeler, araçlar, sw dosyaları yok', () => {
  for (const f of ['index.html', 'manifest.webmanifest', 'src/app/main.js', 'src/app/pwa.js', 'src/app/styles.css', 'assets/favicon.svg', 'assets/fonts/dmsans.woff', 'assets/fonts/bitter.woff', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/icon-maskable-512.png', 'assets/icons/apple-touch-icon.png'])
    assert.ok(SET.has(f), f + ' listede yok');
  for (const m of ['home', 'research', 'threshold', 'integrity', 'repro', 'behavior', 'school', 'showcase', 'dynamics']) assert.ok(SET.has(`src/modules/${m}/view.js`), m + ' görünümü listede yok');
  for (const w of ['research/worker.js', 'repro/worker.js', 'dynamics/worker.js']) assert.ok(SET.has('src/modules/' + w), w);
  const bad = files.filter(f => !/^(src|assets)\//.test(f) && !['index.html', 'manifest.webmanifest', 'deney/index.html', 'deney2/index.html', 'deney2/deney2.css', 'deney2/deney2.js'].includes(f));
  assert.deepEqual(bad, [], 'listede beklenmeyen dosya');
  assert.ok(!files.some(f => /test-data|fixtures|\.xlsx$/i.test(f)), 'önbellekte test verisi/veri dosyası yok');
  for (const f of files) assert.ok(exists(f), f + ' diskte yok');
  assert.ok(files.length > 60 && files.length < 400, String(files.length));
  assert.deepEqual(files, [...files].sort());
});

test('listedeki her dosya sürümü etkiler: bir dosyanın içeriği değişince sürüm değişir; aynı içerikle sürüm sabit', () => {
  assert.equal(buildPrecache().version, version);
  const f = path.join(ROOT, 'assets/fonts/OFL-DMSans.txt'), orig = fs.readFileSync(f);
  try { fs.appendFileSync(f, ' '); assert.notEqual(buildPrecache().version, version); } finally { fs.writeFileSync(f, orig); }
  assert.equal(buildPrecache().version, version);
});

// Bilinçli istisna: isteğe bağlı sentetik test veri seti (geliştirme/yazılım testi). Çevrimdışı önbelleğe ALINMAZ (önbellek yalnızca uygulama dosyalarını tutar);
// bulunamazsa Araştırma Merkezi 'res.up.testFail' iletisini gösterir ve dosyanın elle seçilmesini önerir (tarayıcı e2e'sinde çevrimdışı sınanır).
const OPTIONAL = new Set(['src/modules/research/controller.js -> test-data/DKK_NEXUS_Panel_Test_Verisi.xlsx']);

test('başvuru kapanımı: src içindeki import()/import/new URL/CSS url() ve index.html bağlantıları diskte var ve çevrimdışı listede', () => {
  const missing = [];
  const check = (from, spec) => {
    if (/^(https?:|data:|blob:|#|mailto:)/.test(spec) || spec.startsWith('//')) { missing.push(`${from}: dış/özel başvuru ${spec}`); return; }
    const clean = spec.split(/[?#]/)[0]; if (!clean) return;
    const target = clean.startsWith('/') ? clean.slice(1) : norm(path.posix.join(path.posix.dirname(from), clean));
    if (!exists(target)) missing.push(`${from}: ${spec} diskte yok`);
    else if (!SET.has(target) && !OPTIONAL.has(`${from} -> ${target}`)) missing.push(`${from}: ${spec} çevrimdışı listede değil`);
  };
  for (const f of walkSrc('src').filter(f => f.endsWith('.js'))) {
    const s = read(f);
    for (const m of s.matchAll(/(?:^|[^\w.$])import\s*(?:[\w*{}\s,$]+\s+from\s*)?['"]([^'"]+)['"]/gm)) check(f, m[1]);
    for (const m of s.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)) check(f, m[1]);
    for (const m of s.matchAll(/new URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url/g)) check(f, m[1]);
    for (const m of s.matchAll(/export\s+(?:\*|\{[^}]*\})\s*from\s*['"]([^'"]+)['"]/g)) check(f, m[1]);
  }
  for (const f of walkSrc('src').filter(f => f.endsWith('.css'))) for (const m of read(f).matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) if (!m[1].startsWith('data:')) check(f, m[1]);
  for (const m of read('index.html').matchAll(/(?:href|src)=["']([^"']+)["']/g)) check('index.html', m[1]);
  assert.deepEqual(missing, []);
});

function png(file) { const b = fs.readFileSync(path.join(ROOT, file)); assert.equal(b.subarray(1, 4).toString(), 'PNG'); return [b.readUInt32BE(16), b.readUInt32BE(20)]; }

test('manifest: gerekli alanlar, kapsam, simgeler gerçek boyutta; index.html ile tutarlı', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  for (const k of ['id', 'name', 'short_name', 'start_url', 'scope', 'display', 'icons', 'background_color', 'theme_color', 'lang']) assert.ok(m[k], k);
  assert.ok(['standalone', 'fullscreen', 'minimal-ui'].includes(m.display));
  assert.ok(m.start_url.startsWith('./') && m.scope === './', 'göreli adres: alt dizinde (GitHub Pages) de çalışmalı');
  const html = read('index.html');
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.equal(html.match(/name="theme-color" content="([^"]+)"/)[1].toLowerCase(), m.theme_color.toLowerCase());
  assert.match(html, /rel="apple-touch-icon" href="assets\/icons\/apple-touch-icon\.png"/);
  const has = (size, purpose) => m.icons.some(i => i.sizes === size && i.type === 'image/png' && (i.purpose || 'any') === purpose);
  assert.ok(has('192x192', 'any') && has('512x512', 'any') && has('512x512', 'maskable'));
  for (const i of m.icons) { assert.ok(SET.has(norm(i.src)), i.src + ' listede değil'); if (i.type === 'image/png') assert.deepEqual(png(i.src), i.sizes.split('x').map(Number), i.src); }
  assert.deepEqual(png('assets/icons/apple-touch-icon.png'), [180, 180]);
  for (const s of m.shortcuts || []) { assert.ok(/^\.\/#\//.test(s.url), s.url); for (const i of s.icons || []) assert.ok(SET.has(norm(i.src))); }
  assert.ok(m.name.includes('DKK NEXUS'));
});

// ---- Service worker'ı sahte ortamda çalıştır ----
function makeSw(scope, { preset = [], failUrl = null } = {}) {
  const handlers = {}, net = [], store = new Map(); let skipped = 0, claimed = 0;
  const mkCache = name => { if (!store.has(name)) store.set(name, new Map()); const m = store.get(name); return {
    addAll: async reqs => { const got = []; for (const r of reqs) { net.push({ url: r.url, cache: r.cache }); if (r.url === failUrl) throw new TypeError('ağ hatası'); got.push([r.url, { ok: true, url: r.url, from: 'net' }]); } for (const [u, v] of got) m.set(u, v); },
    match: async k => m.get(typeof k === 'string' ? k : k.url), keys: async () => [...m.keys()].map(url => ({ url })) }; };
  for (const n of preset) mkCache(n);
  const ctx = {
    URL, Request: class { constructor(url, o = {}) { this.url = url; Object.assign(this, o); } }, console,
    caches: { open: async n => mkCache(n), keys: async () => [...store.keys()], delete: async n => store.delete(n), has: async n => store.has(n),
      match: async (k, o = {}) => { const m = store.get(o.cacheName); return m ? m.get(typeof k === 'string' ? k : k.url) : undefined; } },
    fetch: async r => { net.push({ url: r.url, live: true }); return { ok: true, url: r.url, from: 'net-live' }; },
    importScripts: f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx),
    registration: { scope }, clients: { claim: async () => { claimed++; } }, skipWaiting: () => { skipped++; },
    addEventListener: (t, fn) => { handlers[t] = fn; },
  };
  ctx.self = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), ctx);
  const api = {
    net, store, handlers, get skipped() { return skipped; }, get claimed() { return claimed; },
    install: async () => { let p; await handlers.install({ waitUntil: x => { p = x; } }); await p; },
    activate: async () => { let p; handlers.activate({ waitUntil: x => { p = x; } }); await p; },
    fetch: async (url, { method = 'GET', mode = 'cors' } = {}) => { const ev = { request: { method, url, mode }, responded: null, respondWith(p) { this.responded = p; } }; handlers.fetch(ev); return ev.responded ? { handled: true, res: await ev.responded } : { handled: false }; },
    message: async (data, port) => { let p; handlers.message({ data, ports: port ? [port] : [], waitUntil: x => { p = x; } }); if (p) await p; },
  };
  return api;
}
const ORIGIN = 'http://127.0.0.1:8080/';

test('SW kurulum: listedeki TÜM dosyalar sürümlü önbelleğe, HTTP önbelleği atlanarak alınır; skipWaiting kendiliğinden çağrılmaz', async () => {
  const sw = makeSw(ORIGIN); await sw.install();
  const c = sw.store.get('dkk-nexus-' + version); assert.ok(c); assert.equal(c.size, files.length);
  for (const f of files) assert.ok(c.has(ORIGIN + f), f);
  assert.ok(sw.net.every(n => n.cache === 'reload' && !n.live));
  assert.equal(sw.skipped, 0, 'güncelleme kullanıcı onayıyla uygulanır');
});

test('SW kurulum: bir dosya alınamazsa kurulum başarısız olur ve yarım önbellek bırakmaz', async () => {
  const sw = makeSw(ORIGIN, { failUrl: ORIGIN + 'src/app/main.js' });
  await assert.rejects(sw.install(), TypeError);
  assert.equal((sw.store.get('dkk-nexus-' + version) || new Map()).size, 0);
});

test('SW fetch: listedeki GET önbellekten gelir (ağ yok); gezinme `/` ve `/index.html?x` kabuğa gider', async () => {
  const sw = makeSw(ORIGIN); await sw.install(); sw.net.length = 0;
  for (const f of ['src/app/main.js', 'src/modules/research/worker.js', 'assets/fonts/dmsans.woff', 'manifest.webmanifest']) { const r = await sw.fetch(ORIGIN + f); assert.ok(r.handled && r.res.from === 'net', f); }
  const r2 = await sw.fetch(ORIGIN + 'src/app/main.js?v=3'); assert.ok(r2.handled && r2.res.url === ORIGIN + 'src/app/main.js');
  for (const u of [ORIGIN, ORIGIN + 'index.html', ORIGIN + 'index.html?x=1']) { const r = await sw.fetch(u, { mode: 'navigate' }); assert.ok(r.handled && r.res.url === ORIGIN + 'index.html', u); }
  assert.equal(sw.net.length, 0, 'çevrimdışı iken ağa gidilmez');
});

test('SW fetch: listede olmayan, POST, çapraz-kaynak ve eski sayfalar ELE ALINMAZ; deney/ (listede) dizin adresinden index.html sunulur', async () => {
  const sw = makeSw(ORIGIN); await sw.install();
  for (const u of ['arastirmaci/index.html', 'mobil.html', 'test-data/DKK_NEXUS_Panel_Test_Verisi.xlsx', 'sw.js', 'sw-precache.js', 'docs/BILIMSEL_DENETIM.md', 'api/kaydet', 'src/yok.js'])
    assert.equal((await sw.fetch(ORIGIN + u)).handled, false, u);
  const dn = await sw.fetch(ORIGIN + 'deney/', { mode: 'navigate' }); assert.equal(dn.handled, true, 'deney gezintisi önbellekten'); assert.equal((await sw.fetch(ORIGIN + 'deney/index.html')).handled, true);
  assert.equal((await sw.fetch(ORIGIN + 'arastirmaci/', { mode: 'navigate' })).handled, false);
  assert.equal((await sw.fetch(ORIGIN + 'src/app/main.js', { method: 'POST' })).handled, false);
  assert.equal((await sw.fetch(ORIGIN, { method: 'PUT', mode: 'navigate' })).handled, false);
  assert.equal((await sw.fetch('https://example.com/src/app/main.js')).handled, false);
  assert.equal((await sw.fetch('http://127.0.0.1:8787/events')).handled, false, 'yerel sahte uç nokta');
  assert.equal((await sw.fetch(ORIGIN)).handled, false, 'gezinme olmayan kök isteği');
});

test('SW fetch: önbellekte eksik dosya ağdan alınır (önbellek boşaltılmışsa uygulama bozulmaz)', async () => {
  const sw = makeSw(ORIGIN); await sw.install(); sw.store.get('dkk-nexus-' + version).delete(ORIGIN + 'src/app/i18n.js'); sw.net.length = 0;
  const r = await sw.fetch(ORIGIN + 'src/app/i18n.js'); assert.ok(r.handled && r.res.from === 'net-live'); assert.equal(sw.net.length, 1);
});

test('SW: önbellek silindikten sonra (Çevrimdışı önbelleği temizle) isteklere ağdan yanıt verilir ve boş önbellek yeniden YARATILMAZ', async () => {
  const sw = makeSw(ORIGIN); await sw.install(); await sw.store.delete('dkk-nexus-' + version); sw.net.length = 0;
  const r = await sw.fetch(ORIGIN + 'src/app/main.js'); assert.ok(r.handled && r.res.from === 'net-live');
  const n = await sw.fetch(ORIGIN, { mode: 'navigate' }); assert.ok(n.handled && n.res.from === 'net-live');
  assert.deepEqual([...sw.store.keys()], [], 'silinen önbellek yeniden oluşturulmamalı');
  let got; await sw.message({ type: 'STATUS' }, { postMessage: x => { got = x; } }); assert.equal(got.cached, 0); assert.deepEqual([...sw.store.keys()], []);
});

test('SW: DISABLE iletisinden sonra (temizle) hiçbir isteğe karışmaz, önbelleğe dokunmaz; STATUS 0 döner', async () => {
  const sw = makeSw(ORIGIN); await sw.install(); await sw.message({ type: 'DISABLE' }); sw.net.length = 0;
  assert.equal((await sw.fetch(ORIGIN + 'src/app/main.js')).handled, false);
  assert.equal((await sw.fetch(ORIGIN, { mode: 'navigate' })).handled, false);
  let got; await sw.message({ type: 'STATUS' }, { postMessage: x => { got = x; } }); assert.equal(got.cached, 0);
  assert.equal(sw.net.length, 0);
});

test('SW etkinleştirme: eski dkk-nexus-* önbellekleri silinir; başka uygulamanın önbelleği ve güncel önbellek korunur; clients.claim çağrılır', async () => {
  const cur = 'dkk-nexus-' + version, sw = makeSw(ORIGIN, { preset: ['dkk-nexus-eski1', 'dkk-nexus-eski2', 'baska-uygulama', cur] });
  await sw.activate();
  assert.deepEqual([...sw.store.keys()].sort(), ['baska-uygulama', cur].sort()); assert.equal(sw.claimed, 1);
});

test('SW iletileri: SKIP_WAITING yalnızca iletiyle çalışır; STATUS sürüm/sayıyı döndürür; bilinmeyen ileti yok sayılır', async () => {
  const sw = makeSw(ORIGIN); await sw.install();
  await sw.message({ type: 'WHATEVER' }); await sw.message(undefined); assert.equal(sw.skipped, 0);
  let got; await sw.message({ type: 'STATUS' }, { postMessage: x => { got = x; } }); assert.deepEqual(JSON.parse(JSON.stringify(got)), { version, total: files.length, cached: files.length });
  await sw.message({ type: 'SKIP_WAITING' }); assert.equal(sw.skipped, 1);
});

test('SW alt dizinde (GitHub Pages: /dkk-nexus/) da çalışır: adresler kapsama göre çözülür', async () => {
  const base = 'https://bilsemcode.github.io/dkk-nexus/', sw = makeSw(base); await sw.install();
  assert.ok(sw.store.get('dkk-nexus-' + version).has(base + 'src/app/main.js'));
  assert.ok((await sw.fetch(base, { mode: 'navigate' })).handled);
  assert.equal((await sw.fetch('https://bilsemcode.github.io/', { mode: 'navigate' })).handled, false, 'kapsam dışı kök');
  assert.equal((await sw.fetch('https://bilsemcode.github.io/baska/src/app/main.js')).handled, false);
});

test('kaynak denetimi: sw.js veri saklamaz/göndermez; yalnızca kendi önbellek önekini siler; pwa.js ağa istek atmaz', () => {
  const sw = read('sw.js'), pwa = read('src/app/pwa.js');
  assert.ok(!/indexedDB|localStorage|sessionStorage|sendBeacon|XMLHttpRequest|WebSocket|importScripts\(\s*['"]https?:/.test(sw));
  assert.ok(!/method\s*:\s*['"](POST|PUT|PATCH|DELETE)/i.test(sw));
  assert.ok(!/https?:\/\//.test(sw.replace(/\/\*[\s\S]*?\*\//g, '')), 'sw.js içinde dış adres olmamalı');
  assert.match(sw, /k\.startsWith\(PREFIX\) && k !== CACHE/);
  for (const m of sw.matchAll(/caches\.delete\(/g)) assert.ok(sw.includes('startsWith(PREFIX)'), m.index);
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB/.test(pwa), 'pwa.js ağ/depolama kullanmaz');
  assert.match(pwa, /type: 'DISABLE'/, 'temizlemeden önce işçi susturulur');
  assert.match(pwa, /register\('\.\/sw\.js', \{ scope: '\.\/'/);
  assert.match(pwa, /if \(!\('serviceWorker' in navigator\) \|\| !window\.isSecureContext\)/);
});

test('pwa dizgeleri: TR/EN anahtarları eşit; kullanılan ve evre anahtarlarının hepsi tanımlı', async () => {
  const s = read('src/app/pwa-strings.js'), keys = o => [...o.matchAll(/'(pwa\.[\w]+)':/g)].map(m => m[1]);
  const tr = s.slice(s.indexOf('const TR'), s.indexOf('const EN')), en = s.slice(s.indexOf('const EN'));
  assert.deepEqual(keys(tr).sort(), keys(en).sort());
  const defined = new Set(keys(tr));
  const used = [...read('src/app/pwa.js').matchAll(/t\('(pwa\.[\w]+)'/g)].map(m => m[1]);
  for (const k of used) assert.ok(defined.has(k), k);
  for (const ph of ['ready', 'registering', 'update', 'unsupported', 'disabled', 'cleared', 'error']) assert.ok(defined.has('pwa.' + ph), 'evre ' + ph);
});

test('sunucu: .webmanifest doğru MIME ile verilir', () => {
  assert.match(read('tools/serve.js'), /'\.webmanifest': 'application\/manifest\+json'/);
});
