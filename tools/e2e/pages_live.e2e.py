# Yayın adresinde PWA doğrulaması (gerçek Chrome). Kullanım: python3 -I tools/e2e/pages_live.e2e.py https://<kullanıcı>.github.io/dkk-nexus/
# Sınanan: HTTPS, sw.js 200 + JavaScript MIME, manifest MIME, alt dizin (base path) uyumu, kayıt kapsamı = yayın kökü, sayfanın SW tarafından
# denetlenmesi, önbellek = liste, Chrome kurulabilirlik denetimi, çevrimdışı yeniden yükleme ve modüllerin çevrimdışı açılması, dış istek yok;
# deney ekranı (önizleme: kayıt gönderilmez | gerçek kayıt: Apps Script istekleri testte karşılanır, tabloya yazılmaz; masaüstü + mobil, akış alıştırmadan ilk senaryoya kadar);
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
    # Kullanım Kılavuzu: menüde sürümün altında, #/guide açılır, görseller image/webp
    st, ct, _ = head('assets/guide/tr/research.webp'); check('kılavuz görseli: 200 ve image/webp', st == 200 and 'image/webp' in (ct or ''), (st, ct))
    pg.goto(URL + '#/'); pg.wait_for_selector('.nav-foot .nav-guide'); pg.click('.nav-foot .nav-guide'); pg.wait_for_selector('.gd-paths')
    check('Kullanım Kılavuzu menüden açılır (#/guide)', pg.url.endswith('#/guide') and pg.locator('.gd-toc-nav a').count() >= 16)
    pg.goto(URL + '#/guide/threshold'); pg.wait_for_selector('.gsec[data-sec=threshold] .gconcept'); check('kılavuz derin bağlantısı (#/guide/threshold)', pg.locator('.gconcept').count() >= 20)
    # Deney ekranı (test modu): sunucuya/veri tabanına istek yok; akış çalışır; mobil düzen taşmaz
    st, ct, dbody = head('deney/'); dtext = dbody.decode('utf-8', 'replace')
    LIVE = '<meta name="dkk-deney-mode" content="live">' in dtext; SHEETS = 'https://script.google.com/'
    if LIVE:  # gerçek kayıt kopyası: test bandı yok, yalnızca Apps Script adresi; sağlık denetimi yazma yapmaz
        import re, urllib.request
        m = re.search(r'const SHEETS_ENDPOINT="(https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec)"', dtext)
        check('deney/: 200, gerçek kayıt modu: Apps Script adresi var, test bandı/mock/Supabase yok', st == 200 and m is not None and 'data-preview="test"' not in dtext and '127.0.0.1' not in dtext and 'supabase.co' not in dtext, (st, ct))
        try:
            rq = urllib.request.Request(m.group(1), data=b'{"action":"health"}', headers={'Content-Type': 'text/plain;charset=UTF-8'}); hj = json.loads(urllib.request.urlopen(rq, timeout=30).read().decode())
        except Exception as e: hj = {'error': str(e)[:120]}
        check('Google Sheets web uygulaması sağlık yanıtı (dkk-sheets-v2; yazma yapılmaz)', hj.get('ok') is True and hj.get('revision') == 'dkk-sheets-v2', hj)
    else:
        check('deney/: 200, test bandı var, üretim/mock uç noktası yok', st == 200 and 'data-preview="test"' in dtext and '127.0.0.1' not in dtext and 'script.google' not in dtext and 'supabase.co' not in dtext, (st, ct))
    def fake_sheets(route):  # canlı testte gerçek tabloya ASLA yazılmaz: Apps Script istekleri tarayıcıda karşılanır
        try: act = json.loads(route.request.post_data or '{}').get('action', '')
        except Exception: act = ''
        body = {'ok': True, 'revision': 'dkk-sheets-v2'} if act == 'health' else {'ok': True, 'code': 'K999', 'token': 'canli-test'} if act.endswith('allocate') else {'ok': True}
        route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    def run_deney(page, label):
        if LIVE: page.route(SHEETS + '**', fake_sheets)
        before = len(reqs); page.goto(URL + 'deney/'); page.wait_for_selector('#start.active')
        if not LIVE: page.wait_for_selector('[data-preview=test]')
        page.select_option('#grade', '9'); page.check('#consent'); page.click('#startBtn')
        for i in range(2):
            page.wait_for_selector('#practice.active #practiceChoices button', timeout=30000); page.locator('#practiceChoices button').first.click(); page.wait_for_timeout(900)
        page.wait_for_selector('#study.active #choices button', timeout=45000); page.wait_for_timeout(300)
        sig = page.evaluate("[...document.querySelectorAll('#choices button')].map(b => { const c = getComputedStyle(b); return [c.backgroundColor, c.borderColor, c.borderWidth, c.color, c.fontSize, c.fontWeight, c.borderRadius, c.boxShadow, c.paddingTop, b.offsetWidth].join('|'); })")
        check(f'deney ({label}): 5 karar seçeneği birebir aynı görünümde (eşit görsel ağırlık)', len(sig) == 5 and len(set(sig)) == 1, sig)
        page.locator('#choices button').first.click()
        page.wait_for_function("document.querySelector('#progressText').textContent.trim().startsWith('2')", timeout=30000)
        new = reqs[before:]; bad = [u for u in new if not u.startswith(origin + '/') and not u.startswith('data:') and not u.startswith('blob:') and not (LIVE and u.startswith(SHEETS))]
        check(f'deney ({label}): alıştırma → katılımcı kodu → 1. senaryo yanıtlandı (2/30); ' + ('Sheets istekleri test içinde karşılandı, gerçek tabloya yazılmadı' if LIVE else 'ağa/sunucuya istek yok'), not bad, bad[:3])
        return page
    origin = '/'.join(URL.split('/')[:3])
    run_deney(pg, 'masaüstü')
    mctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True); mp = mctx.new_page(); mctx.on('request', lambda r: reqs.append(r.url)); mp.on('pageerror', lambda e: errs.append('deney-mobil: ' + str(e)))
    run_deney(mp, 'mobil 390 px')
    ov = mp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth"); check(f'deney mobil: yatay taşma yok ({ov})', ov <= 1, ov); mctx.close()
    # Deney 2 (yeni tasarım): deney/ ile aynı mod; canlı testte gerçek tabloya yazılmaz; eşit görsel ağırlık; sabit yerleşim
    st2, _, d2b = head('deney2/'); d2t = d2b.decode('utf-8', 'replace')
    if LIVE: check('deney2/: 200, gerçek kayıt: deney/ ile aynı Apps Script adresi, test bandı yok; deney/ yeni tasarımı kullanır', st2 == 200 and m is not None and m.group(1) in d2t and 'data-preview="test"' not in d2t and '127.0.0.1' not in d2t and '../deney2/deney2.css' in dtext)
    else: check('deney2/: 200, test bandı var, sunucu adresi yok, ayrı yerel kuyruk', st2 == 200 and 'data-preview="test"' in d2t and 'script.google' not in d2t and '127.0.0.1' not in d2t and 'dkk_d2_preview_pending' in d2t)
    for vw, lab in [((1440, 900), 'masaüstü'), ((390, 844), 'mobil 390 px')]:
        c2 = b.new_context(viewport={'width': vw[0], 'height': vw[1]}); p2 = c2.new_page(); r2 = []; c2.on('request', lambda r: r2.append(r.url)); p2.on('pageerror', lambda e: errs.append('deney2: ' + str(e)))
        if LIVE: p2.route(SHEETS + '**', fake_sheets)
        p2.goto(URL + 'deney2/'); p2.wait_for_selector('#start.active'); p2.wait_for_selector('.d2-hero')
        if not LIVE: p2.wait_for_selector('[data-preview=test]')
        p2.select_option('#grade', '9'); p2.check('#consent'); p2.click('#startBtn')
        for i in range(2):
            p2.wait_for_selector('#practice.active #practiceChoices button:not([disabled])', timeout=30000); p2.locator('#practiceChoices button').first.click(); p2.wait_for_timeout(900)
        p2.wait_for_selector('#study.active #choices button', timeout=45000); p2.wait_for_timeout(300)
        sig = p2.evaluate("[...document.querySelectorAll('#choices button')].map(b => { const c = getComputedStyle(b); return [c.backgroundColor, c.borderColor, c.borderTopColor, c.color, c.fontSize, c.fontWeight, c.borderRadius, c.boxShadow, b.offsetWidth, b.offsetHeight].join('|'); })")
        bub = p2.evaluate("new Set([...document.querySelectorAll('#messages .d2-text')].map(e => { const c = getComputedStyle(e); return c.backgroundColor + c.color + c.fontWeight; })).size")
        check(f'deney2 ({lab}): 5 kart birebir aynı, bütün mesaj balonları aynı, aşama göstergesi 30 senaryoda', len(sig) == 5 and len(set(sig)) == 1 and bub == 1 and p2.locator('.d2-step.is-active[data-k="3"]').count() == 1, (sig[:1], bub))
        top = "Math.round(document.querySelector('#choices').getBoundingClientRect().top + scrollY)"; tops = [p2.evaluate(top)]
        p2.locator('#choices button').first.click(); p2.wait_for_function("document.querySelector('#progressText').textContent.trim().startsWith('2')", timeout=30000)
        for k in (3, 4): p2.wait_for_selector('#choices button:not([disabled])'); tops.append(p2.evaluate(top)); p2.locator('#choices button').nth(k).click(); p2.wait_for_function(f"document.querySelector('#progressText').textContent.trim().startsWith('{k}')", timeout=30000)
        tops.append(p2.evaluate(top)); check(f'deney2 ({lab}): kartlar senaryodan senaryoya kaymaz (sabit konum)', len(set(tops)) == 1, tops)
        ov2 = p2.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        bad2 = [u for u in r2 if not u.startswith(origin + '/') and not u.startswith('data:') and not u.startswith('blob:') and not (LIVE and u.startswith(SHEETS))]
        check(f'deney2 ({lab}): alıştırma → kod → 1. senaryo yanıtlandı; ' + ('Sheets istekleri testte karşılandı' if LIVE else 'ağa/sunucuya istek yok') + '; yatay taşma yok', not bad2 and ov2 <= 1, (bad2[:3], ov2)); c2.close()
    pg.goto(URL); pg.wait_for_selector('.pwa[data-pwa=ready]', timeout=30000)
    ctx.set_offline(True)
    try: pg.wait_for_selector('[data-field=offline-chip]', state='visible', timeout=8000); vis = True
    except Exception: vis = False
    check('bağlantı kesilince "Çevrimdışı" rozeti görünür', vis)
    for route, sel in [('', '.nav-item'), ('research', '.drop, .status'), ('threshold', '.thr h1'), ('dynamics', '.net-panel canvas'), ('school', '.sl, .view h1'), ('showcase', '.sh'), ('guide/threshold', '.gsec .gconcept'), ('@deney/', '#start'), ('@deney2/', '.d2-hero')]:
        pg.goto('about:blank'); pg.goto(URL + (route[1:] if route.startswith('@') else '#/' + route)); pg.wait_for_selector(sel, timeout=20000)
        check(f'çevrimdışı: {route} açılır', pg.locator(sel).count() > 0)
    pg.goto('about:blank'); pg.goto(URL + '#/guide'); pg.wait_for_selector('.gd-paths'); pg.fill('#gd-q', 'bootstrap'); pg.wait_for_timeout(300)
    check('çevrimdışı: Kullanım Kılavuzu araması çalışır', pg.locator('.gd-hits a').count() >= 3)
    pg.goto('about:blank'); pg.goto(URL + '#/guide/research'); pg.wait_for_selector('.gfig img'); pg.locator('.gfig img').first.scroll_into_view_if_needed(); pg.wait_for_timeout(800)
    check('çevrimdışı: kılavuz ekran görüntüsü önbellekten', pg.evaluate("(() => { const i = document.querySelector('.gfig img'); return i.complete && i.naturalWidth > 0; })()"))
    ctx.set_offline(False)
    origin = '/'.join(URL.split('/')[:3]); ext = [u for u in reqs if not (u.startswith(origin + '/') or u.startswith('blob:') or u.startswith('data:') or (LIVE and u.startswith(SHEETS)))]
    check('dış adrese istek yok' + (' (deneyin Apps Script istekleri testte karşılandı)' if LIVE else ''), not ext, ext[:5]); check('sayfa hatası yok', not errs, errs[:3])
    b.close()
print(f'\n{N[0]} denetim, {len(fails)} başarısız'); print('SONUÇ: ' + ('HEPSİ GEÇTİ' if not fails else 'BAŞARISIZ: ' + '; '.join(fails)))
sys.exit(1 if fails else 0)
