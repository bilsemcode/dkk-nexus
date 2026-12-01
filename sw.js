/* DKK NEXUS service worker — yalnızca uygulama dosyalarını (sw-precache.js listesi) çevrimdışı önbelleğe alır.
 * Veri, kullanıcı girdisi, POST, çapraz-kaynak ve listede olmayan hiçbir istek önbelleğe alınmaz ya da araya girilmez
 * (eski sayfalar — arastirmaci/, mobil… — etkilenmez; deney/ listede, dizin adresi deney/index.html'e eşlenir). Ağ'a hiçbir şey gönderilmez.
 * Güncelleme kullanıcı onayıyla uygulanır: yeni sürüm "bekliyor" durumuna geçer; skipWaiting yalnızca SKIP_WAITING iletisiyle çalışır
 * (yüklü veri seti bellekte olduğundan sessiz yeniden yükleme yapılmaz). */
'use strict';
importScripts('./sw-precache.js');

const PREFIX = 'dkk-nexus-';
const { version, files } = self.NEXUS_PRECACHE;
const CACHE = PREFIX + version;
const SCOPE = self.registration.scope;
const URLS = files.map(f => new URL(f, SCOPE).href);
const KEYS = new Set(URLS.map(u => u.split(/[?#]/)[0]));
let disabled = false; // 'Çevrimdışı önbelleği temizle' sonrası: bu işçi artık önbelleğe dokunmaz (silinen önbelleğin boş olarak yeniden oluşmasını önler)
const SHELL = new Set([SCOPE, new URL('index.html', SCOPE).href]);

self.addEventListener('install', e => {
  // cache:'reload' → tarayıcı HTTP önbelleğinden eski dosya alınmaz; tüm liste ya eksiksiz kaydolur ya da kurulum başarısız olur.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(URLS.map(u => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (disabled || req.method !== 'GET') return;
  let url; try { url = new URL(req.url); } catch { return; }
  if (url.origin !== new URL(SCOPE).origin) return;
  const bare = url.origin + url.pathname;
  const isShell = req.mode === 'navigate' && SHELL.has(bare);
  const dirIndex = req.mode === 'navigate' && !isShell && url.pathname.endsWith('/') && KEYS.has(bare + 'index.html') ? bare + 'index.html' : null; // ör. deney/ → deney/index.html
  if (!isShell && !dirIndex && !KEYS.has(bare)) return;
  const key = isShell ? new URL('index.html', SCOPE).href : dirIndex || bare;
  // Önce caches.has: önbellek silinmişse (temizle) hiçbir şey açılmaz/yaratılmaz, istek doğrudan ağa gider.
  e.respondWith(caches.has(CACHE).then(has => (has && !disabled ? caches.match(key, { cacheName: CACHE }) : undefined)).then(hit => hit || fetch(req)));
});

self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'SKIP_WAITING') self.skipWaiting();
  else if (d.type === 'DISABLE') disabled = true;
  else if (d.type === 'STATUS' && e.ports && e.ports[0]) {
    e.waitUntil((async () => {
      const n = !disabled && (await caches.has(CACHE)) ? (await (await caches.open(CACHE)).keys()).length : 0;
      e.ports[0].postMessage({ version, total: URLS.length, cached: n });
    })());
  }
});
