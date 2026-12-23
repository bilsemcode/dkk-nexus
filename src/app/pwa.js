// DKK NEXUS — çevrimdışı (PWA) denetleyicisi ve arayüzü.
// Service worker yalnızca uygulama dosyalarını önbelleğe alır (sw.js); burada kayıt, durum, güncelleme, kurulum ve önbellek temizleme yönetilir.
// Veri setleri hiçbir yerde saklanmaz; ağa hiçbir şey gönderilmez (yalnızca sw.js'in güncelliği için kendi kaynağına GET).
import './pwa-strings.js';
import { h } from '../ui/dom.js';
import { t } from './i18n.js';
import { store } from './store.js';

const PREFIX = 'dkk-nexus-';
const S = { phase: 'checking', online: typeof navigator === 'undefined' ? true : navigator.onLine !== false, canInstall: false, installed: false, version: null, cached: 0, total: 0, error: null };
const subs = new Set();
let reg = null, deferred = null, started = false, applying = false;
const set = patch => { Object.assign(S, patch); for (const f of [...subs]) f(S); };
export const pwaState = () => ({ ...S });
export const onPwa = f => { subs.add(f); return () => subs.delete(f); };

function ask(worker, type, ms = 4000) {
  return new Promise(resolve => {
    const ch = new MessageChannel(), timer = setTimeout(() => resolve(null), ms);
    ch.port1.onmessage = e => { clearTimeout(timer); resolve(e.data); };
    try { worker.postMessage({ type }, [ch.port2]); } catch { clearTimeout(timer); resolve(null); }
  });
}

async function refresh() {
  if (!reg) return;
  if (reg.waiting && navigator.serviceWorker.controller) { set({ phase: 'update' }); return; }
  const w = reg.active;
  if (!w) { set({ phase: 'registering' }); return; }
  const st = await ask(w, 'STATUS');
  if (!st) { set({ phase: 'registering' }); return; }
  set({ phase: st.cached >= st.total && st.total > 0 ? 'ready' : 'registering', version: st.version, cached: st.cached, total: st.total });
}

async function register() {
  set({ phase: 'registering' });
  try { reg = await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }); }
  catch (e) {
    // Gömülü önizleyiciler (ör. claude.ai artifact görüntüleyicisi) ve bazı barındırıcılar service worker'ı engeller (403/SecurityError).
    // Bu bir uygulama hatası değildir: kullanıcıya ham ileti yerine anlaşılır açıklama gösterilir; ham ileti "Teknik ayrıntı"da kalır.
    const msg = String(e && e.message || e);
    let embedded = false; try { embedded = window.top !== window; } catch { embedded = true; }
    set({ phase: embedded || /\b40\d\b|SecurityError|not allowed|denied|disallowed/i.test(msg) ? 'blocked' : 'error', error: msg }); return;
  }
  if (!reg) { set({ phase: 'blocked', error: 'Service worker unavailable' }); return; }
  const watch = w => w && w.addEventListener('statechange', refresh);
  watch(reg.installing); watch(reg.waiting);
  reg.addEventListener('updatefound', () => { watch(reg.installing); refresh(); });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (applying) location.reload(); else refresh(); });
  navigator.serviceWorker.ready.then(refresh);
  refresh();
}

export async function clearOffline() {
  const sweep = async () => { try { for (const k of await caches.keys()) if (k.startsWith(PREFIX)) await caches.delete(k); } catch { /* yoksay */ } };
  try { const r = reg || await navigator.serviceWorker.getRegistration(); if (r) { if (r.active) r.active.postMessage({ type: 'DISABLE' }); await r.unregister(); } } catch { /* yoksay */ }
  await sweep(); await new Promise(res => setTimeout(res, 400)); await sweep(); // işçi kapanmadan önce yarım kalan istekler boş bir önbellek bırakmasın
  reg = null; set({ phase: 'cleared', version: null, cached: 0, total: 0 });
}

export function applyUpdate() {
  if (!reg || !reg.waiting) return false;
  applying = true; reg.waiting.postMessage({ type: 'SKIP_WAITING' }); return true;
}

export async function installApp() {
  if (!deferred) return null;
  const ev = deferred; deferred = null; set({ canInstall: false });
  try { ev.prompt(); const r = await ev.userChoice; return r && r.outcome; } catch { return null; }
}

export function initPwa() {
  if (started || typeof window === 'undefined') return; started = true;
  window.addEventListener('online', () => { set({ online: true }); if (reg) reg.update().catch(() => {}); });
  window.addEventListener('offline', () => set({ online: false }));
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; set({ canInstall: true }); });
  window.addEventListener('appinstalled', () => { deferred = null; set({ canInstall: false, installed: true }); });
  if (!('serviceWorker' in navigator) || !window.isSecureContext) { set({ phase: 'unsupported' }); return; }
  if (/[?&]sw=off(&|$)/.test(location.search)) { clearOffline().then(() => set({ phase: 'disabled' })); return; }
  const go = () => register();
  if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
}

/** Gezinme çubuğu altındaki çevrimdışı durum bloğu (kabuk her yeniden çizildiğinde yeniden kurulur; eski dinleyiciler kendiliğinden düşer). */
export function pwaWidget() {
  let confirming = false;
  const box = h('div', { class: 'pwa', 'aria-live': 'polite' });
  const draw = () => {
    const s = S, hasData = !!store.get().dataset;
    box.dataset.pwa = s.phase; box.dataset.online = String(s.online); box.dataset.version = s.version || ''; box.dataset.cached = String(s.cached); box.dataset.total = String(s.total);
    const label = t('pwa.' + (s.phase === 'checking' ? 'registering' : s.phase));
    const sub = s.phase === 'ready' || s.phase === 'update' ? t('pwa.sub', { n: s.total, v: s.version || '—' }) : s.phase === 'registering' && s.total ? t('pwa.subProgress', { c: s.cached, n: s.total }) : s.phase === 'unsupported' ? t('pwa.unsupportedHint') : s.phase === 'blocked' ? t('pwa.blockedHint') : s.phase === 'error' ? t('pwa.errorHint') : s.phase === 'cleared' ? t('pwa.clearedHint') : s.phase === 'error' ? (s.error || '') : '';
    const kids = [h('div', { class: 'pwa-line' }, h('span', { class: 'pwa-dot', 'aria-hidden': 'true' }), h('span', { class: 'pwa-label', 'data-field': 'pwa-label' }, label))];
    if (sub) kids.push(h('div', { class: 'pwa-sub', 'data-field': 'pwa-sub' }, sub));
    if (s.canInstall) kids.push(h('button', { class: 'btn pwa-btn', 'data-act': 'pwa-install', onClick: () => installApp() }, t('pwa.install')));
    if (s.phase === 'update') {
      if (!confirming) kids.push(h('button', { class: 'btn pwa-btn primary', 'data-act': 'pwa-apply', onClick: () => { if (hasData) { confirming = true; draw(); } else applyUpdate(); } }, t('pwa.apply')), h('div', { class: 'pwa-sub' }, hasData ? '' : t('pwa.applyHint')));
      else kids.push(h('div', { class: 'pwa-warn', role: 'alert', 'data-field': 'pwa-warn' }, t('pwa.applyWarn')), h('div', { class: 'pwa-row' }, h('button', { class: 'btn pwa-btn primary', 'data-act': 'pwa-apply-now', onClick: () => applyUpdate() }, t('pwa.applyNow')), h('button', { class: 'btn pwa-btn ghost', 'data-act': 'pwa-cancel', onClick: () => { confirming = false; draw(); } }, t('pwa.cancel'))));
    }
    if ((s.phase === 'blocked' || s.phase === 'error') && s.error) kids.push(h('details', { class: 'pwa-more', 'data-field': 'pwa-tech' }, h('summary', null, t('pwa.tech')), h('p', { class: 'pwa-raw' }, s.error)));
    if (s.phase === 'ready' || s.phase === 'update' || s.phase === 'registering' || s.phase === 'error')
      kids.push(h('details', { class: 'pwa-more' }, h('summary', null, t('pwa.more')), h('p', null, t('pwa.privacy')), h('button', { class: 'btn pwa-btn ghost', 'data-act': 'pwa-clear', onClick: () => clearOffline() }, t('pwa.clear'))));
    box.replaceChildren(...kids);
  };
  const unsub = onPwa(() => { if (!box.isConnected) { unsub(); return; } draw(); });
  draw(); return box;
}

/** Üst çubukta yalnızca bağlantı yokken görünen rozet. */
export function offlineChip() {
  const el = h('span', { class: 'chip offline', 'data-field': 'offline-chip', title: t('pwa.offlineTitle'), hidden: true }, h('span', { class: 'dot' }), h('span', null, t('pwa.offlineChip')));
  const draw = () => { el.hidden = S.online; };
  const unsub = onPwa(() => { if (!el.isConnected) { unsub(); return; } draw(); });
  draw(); return el;
}
