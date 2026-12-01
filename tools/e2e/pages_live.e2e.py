# Yayın adresinde PWA doğrulaması (gerçek Chrome). Kullanım: python3 -I tools/e2e/pages_live.e2e.py https://<kullanıcı>.github.io/dkk-nexus/
# Sınanan: HTTPS, sw.js 200 + JavaScript MIME, manifest MIME, alt dizin (base path) uyumu, kayıt kapsamı = yayın kökü, sayfanın SW tarafından
# denetlenmesi, önbellek = liste, Chrome kurulabilirlik denetimi, çevrimdışı yeniden yükleme ve modüllerin çevrimdışı açılması, dış istek yok;
# sentetik test Excel'inin sunucudan okunması ve dosya olarak yüklenmesi, şablon/sonuç dosyası indirme, tüm modüllerin veriyle açılması.
import sys, json, time, os, tempfile
from urllib.request import urlopen, Request
from playwright.sync_api import sync_playwright
URL = sys.argv[1].rstrip('/') + '/'; fails = []; N = [0]
def check(name, cond, extra=''):
    N[0] += 1; print(('OK   ' if cond else 'FAIL ') + name + (' — ' + str(extra)[:400] if extra and not cond else ''), flush=True)
    if not cond: fails.append(name)
def head(path):
    for i in range(10):  # yeni dağıtım CDN'e yayılırken birkaç saniye 404 dönebilir
        try:
            with urlopen(Request(URL + path, headers={'Cache-Control': 'no-cache'}), timeout=20) as r: return r.status, r.headers.get('content-type', ''), r.read()
        except Exception as e:
            last = e; time.sleep(6)
    return 0, str(last), b''
check('adres HTTPS', URL.startswith('https://'), URL)
st, ct, body = head('sw.js'); check(f'sw.js: 200 ve JavaScript MIME ({ct})', st == 200 and 'javascript' in ct, (st, ct))
st, ct, pre = head('sw-precache.js'); check('sw-precache.js: 200', st == 200, st)
ver = json.loads(pre.decode()[pre.decode().index('{'):pre.decode().rindex('}') + 1]) if st == 200 else {'version': None, 'files': []}
st, ct, _ = head('manifest.webmanifest'); check(f'manifest: 200 ve manifest/json MIME ({ct})', st == 200 and ('manifest+json' in ct or 'json' in ct), (st, ct))
st, ct, _ = head('src/app/main.js'); check(f'ES modülü: JavaScript MIME ({ct})', st == 200 and 'javascript' in ct, (st, ct))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True); pg = ctx.new_page(); errs = []; reqs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); ctx.on('request', lambda r: reqs.append(r.url))
    pg.goto(URL); pg.wait_for_selector('.nav-item', timeout=30000)
    check('alt dizinde (base path) uygulama açılır, göreli modüller yüklenir', pg.locator('.nav-item').count() >= 8)
    pg.wait_for_selector('.pwa[data-pwa=ready]', timeout=90000)
    check('"Çevrimdışı hazır"; sürüm yayın listesiyle aynı', pg.get_attribute('.pwa', 'data-version') == ver['version'], (pg.get_attribute('.pwa', 'data-version'), ver['version']))
    scope = pg.evaluate("navigator.serviceWorker.getRegistration().then(r => r && r.scope)")
    check(f'kayıt kapsamı yayın kökü ({scope})', scope == URL, scope)
    pg.reload(); pg.wait_for_selector('.pwa[data-pwa=ready]', timeout=30000)
    check('sayfa service worker tarafından denetleniyor', pg.evaluate("!!navigator.serviceWorker.controller"))
    n = pg.evaluate("(async () => { const k = (await caches.keys()).filter(x => x.startsWith('dkk-nexus-')); if (k.length !== 1) return -k.length; return (await (await caches.open(k[0])).keys()).length; })()")
    check(f'tek sürümlü önbellek ve dosya sayısı listeyle aynı ({n}/{len(ver["files"])})', n == len(ver['files']), n)
    cdp = ctx.new_cdp_session(pg); ie = [e.get('errorId') for e in cdp.send('Page.getInstallabilityErrors').get('installabilityErrors', [])]
    check(f'Chrome kurulabilirlik: manifest/simge/SW hatası yok ({ie})', all(x == 'in-incognito' for x in ie), ie)
    # Excel: sunucudaki sentetik test dosyası ("Test verisini yükle") ve aynı dosyanın elle yüklenmesi
    pg.goto(URL + '#/research'); pg.wait_for_selector('[data-fid=test]'); pg.click('[data-fid=test]'); pg.wait_for_selector('.st-done', timeout=90000)
    nums = [x.strip() for x in pg.locator('.stat-v').all_inner_texts()][:2]
    check(f'test Excel\'i yayından okunur: {nums}', nums == ['240', '7.200'] and pg.locator('.status .badge.test').count() == 1, nums)
    st, ct, xbytes = head('test-data/DKK_NEXUS_Panel_Test_Verisi.xlsx')
    tmp = os.path.join(tempfile.mkdtemp(), 'DKK_NEXUS_Panel_Test_Verisi.xlsx'); open(tmp, 'wb').write(xbytes)
    pg.click('[data-fid=a-new]') if pg.locator('[data-fid=a-new]').count() else None
    if pg.locator('[data-fid=cf-yes]').count(): pg.click('[data-fid=cf-yes]')
    pg.wait_for_selector('input[type=file][accept^=".xlsx"]', state='attached'); pg.set_input_files('input[type=file][accept^=".xlsx"]', tmp)
    pg.wait_for_function("document.querySelector('.st-done') && document.querySelectorAll('.stat-v')[0]?.textContent.trim() === '240'", timeout=90000)
    check('Excel dosyası sürükle/seç ile yüklenir ve okunur (240 katılımcı)', pg.locator('.stat-v').first.inner_text().strip() == '240')
    # indirme: sonuç dosyası (JSON) ve Eşik dışa aktarımı
    with pg.expect_download(timeout=30000) as d: pg.click('button:has-text("JSON (tüm sonuçlar")')
    try: ok_json = json.load(open(d.value.path(), encoding='utf-8')).get('format', '').startswith('dkk-nexus')
    except Exception: ok_json = False
    check('dosya indirme: sonuçlar JSON indirilir ve geçerlidir', ok_json)
    pg.goto(URL + '#/threshold'); pg.wait_for_selector('.thr-grid .verdict', timeout=60000)
    with pg.expect_download(timeout=30000) as d: pg.click('[data-act=export]')
    check('dosya indirme: Eşik analizi dışa aktarımı', d.value.suggested_filename.endswith('.json'))
    for route, sel in [('integrity', '.igr code.hash'), ('repro', '.rpl-status [data-state=done]'), ('behavior', '.beh-stack'), ('dynamics', '.net-panel canvas'), ('school', '.sl'), ('showcase', '.sh')]:
        pg.goto(URL + '#/' + route); pg.wait_for_selector(sel, timeout=120000, state='attached'); check(f'veriyle açılır: #/{route}', pg.locator(sel).count() > 0)
    pg.goto(URL); pg.wait_for_selector('.pwa[data-pwa=ready]', timeout=30000)
    ctx.set_offline(True)
    try: pg.wait_for_selector('[data-field=offline-chip]', state='visible', timeout=8000); vis = True
    except Exception: vis = False
    check('bağlantı kesilince "Çevrimdışı" rozeti görünür', vis)
    for route, sel in [('', '.nav-item'), ('research', '.drop, .status'), ('threshold', '.thr h1'), ('dynamics', '.net-panel canvas'), ('school', '.sl, .view h1'), ('showcase', '.sh')]:
        pg.goto('about:blank'); pg.goto(URL + '#/' + route); pg.wait_for_selector(sel, timeout=20000)
        check(f'çevrimdışı: #/{route} açılır', pg.locator(sel).count() > 0)
    ctx.set_offline(False)
    origin = '/'.join(URL.split('/')[:3]); ext = [u for u in reqs if not (u.startswith(origin + '/') or u.startswith('blob:') or u.startswith('data:'))]
    check('dış adrese istek yok', not ext, ext[:5]); check('sayfa hatası yok', not errs, errs[:3])
    b.close()
print(f'\n{N[0]} denetim, {len(fails)} başarısız'); print('SONUÇ: ' + ('HEPSİ GEÇTİ' if not fails else 'BAŞARISIZ: ' + '; '.join(fails)))
sys.exit(1 if fails else 0)
