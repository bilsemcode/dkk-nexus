# Çevrimdışı (PWA) uçtan uca testi (gerçek Chrome). Sunucu: node tools/serve.js 8080  (güncelleme akışı için kendi geçici kopya sunucusunu 8091'de açar)
# Beklenenler uygulamadan ayrı hesaplanır: önbellek içeriği diskteki sw-precache.js listesiyle, hash'ler hashlib ile karşılaştırılır.
# Kapsam: kurulum/hazır durumu, önbellek tam ve yalnızca uygulama dosyası, kurulabilirlik (CDP), çevrimdışı yeniden yükleme + 9 modül + işçi (Worker),
# çevrimdışı veri yükleme/analiz/SHA-256/şablon indirme, çevrimiçi=çevrimdışı aynı özet, test veri seti yoksa anlaşılır ileti, eski sayfaların ele alınmaması,
# güncelleme akışı (kendiliğinden uygulanmaz, veri uyarısı, vazgeç, uygula, eski önbellek silinir), önbellek temizleme, ?sw=off, TR/EN, mobil, ağ/konsol temizliği.
import sys, os, re, json, io, csv, random, shutil, subprocess, tempfile, time, hashlib
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); BASE = 'http://127.0.0.1:8080'
fails = []; NCHK = [0]
def check(name, cond, extra=''):
    NCHK[0] += 1; print(('OK   ' if cond else 'FAIL ') + name + (' — ' + str(extra)[:500] if extra and not cond else ''))
    if not cond: fails.append(name)
def precache(root=ROOT):
    s = open(os.path.join(root, 'sw-precache.js'), encoding='utf-8').read(); return json.loads(s[s.index('{'):s.rindex('}') + 1])
DECS = ['support_aggressor', 'silent', 'private_support', 'public_defend', 'report']
def make_csv(n_p=40, seed=7):
    rnd = random.Random(seed); out = io.StringIO(); w = csv.writer(out); w.writerow(['participant_code', 'scenario_id', 'defender_count', 'decision'])
    for p in range(1, n_p + 1):
        for s in range(30): k = s % 5; w.writerow([f'K{p:03d}', f'S{s:02d}', k, 'public_defend' if rnd.random() < 0.3 + 0.05 * k else rnd.choice(DECS[:3])])
    return out.getvalue()
CSV = make_csv().encode()
def upload(pg):
    pg.goto(pg.url.split('#')[0] + '#/research'); pg.wait_for_selector('input[type=file]', state='attached')
    pg.set_input_files('input[type=file][accept^=".xlsx"]', files=[{'name': 'benim.csv', 'mimeType': 'text/csv', 'buffer': CSV}]); pg.wait_for_selector('.chip.dataset.loaded', timeout=30000)
    pg.wait_for_function("document.querySelector('.st-done') !== null && !document.querySelector('.st-running')", timeout=30000)
def integrity_hash(pg):
    pg.click('.nav-item[href="#/integrity"]'); pg.wait_for_selector('.igr code.hash'); h = pg.inner_text('.igr code.hash').strip(); return h
def ready(pg, timeout=30000): pg.wait_for_selector('.pwa[data-pwa=ready]', timeout=timeout)
def cache_state(pg): return pg.evaluate("(async()=>{const o={};for(const k of await caches.keys()){const c=await caches.open(k);o[k]=(await c.keys()).map(r=>r.url)}return o})()")

PC = precache(); VER = PC['version']; FILES = PC['files']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 950}, accept_downloads=True); pg = ctx.new_page(); logs = []; reqs = []; failed = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: logs.append('pageerror: ' + str(e)))
    ctx.on('request', lambda r: reqs.append((r.method, r.url))); ctx.on('requestfailed', lambda r: failed.append(r.url) if 'ERR_ABORTED' not in (r.failure or '') else None)  # gezinmeyle iptal edilen (ERR_ABORTED) yüklemeler hata değildir

    # 1) kurulum ve önbellek
    pg.goto(BASE + '/'); ready(pg)
    check('durum "Çevrimdışı hazır"; sürüm ve dosya sayısı diskteki listeyle aynı', pg.get_attribute('.pwa', 'data-version') == VER and int(pg.get_attribute('.pwa', 'data-total')) == len(FILES) == int(pg.get_attribute('.pwa', 'data-cached')) and 'Çevrimdışı hazır' in pg.inner_text('.pwa-label'), (pg.get_attribute('.pwa', 'data-version'), VER))
    cs = cache_state(pg)
    check('tek sürümlü önbellek var: dkk-nexus-<sürüm>', list(cs.keys()) == ['dkk-nexus-' + VER], list(cs.keys()))
    got = sorted(u.replace(BASE + '/', '') for u in cs['dkk-nexus-' + VER])
    check('önbellek = liste (eksik/fazla dosya yok)', got == sorted(FILES), (set(got) ^ set(FILES)))
    check('önbellekte test verisi/.xlsx/.csv/eski sayfa yok', not any(re.search(r'test-data|\.xlsx|\.csv|arastirmaci|mobil|docs/', u) for u in got))
    check('sürüm özetleri: listedeki sürüm 12 haneli onaltılık', re.fullmatch(r'[0-9a-f]{12}', VER) is not None)
    check('service worker kapsamı kök; sayfa service worker tarafından denetleniyor', pg.evaluate("(async()=>{const r=await navigator.serviceWorker.getRegistration();return !!navigator.serviceWorker.controller && r.scope === location.origin + '/'})()"))
    check('çevrimiçi iken "Çevrimdışı" rozeti gizli', not pg.locator('[data-field=offline-chip]').is_visible())
    mf = pg.evaluate("(async()=>{const l=document.querySelector('link[rel=manifest]');const r=await fetch(l.href);return {href:l.getAttribute('href'),ok:r.ok,ct:r.headers.get('content-type')}})()")
    check('manifest bağlantısı var, 200 ve application/manifest+json', mf['href'] == 'manifest.webmanifest' and mf['ok'] and 'manifest+json' in mf['ct'], mf)
    cdp = ctx.new_cdp_session(pg); inst = cdp.send('Page.getInstallabilityErrors'); am = cdp.send('Page.getAppManifest')
    errs = [e['errorId'] for e in inst.get('installabilityErrors', [])]
    check('Chrome kurulabilirlik denetimi: manifest/simge/service worker hatası yok (yalnızca test bağlamının gizli oturum olması kalabilir)', all(e == 'in-incognito' for e in errs), inst)
    check('Chrome manifest ayrıştırması: hata/uyarı yok', not am.get('errors'), am.get('errors'))
    pg.screenshot(path='/tmp/shots/pwa-ready.png')

    # 2) çevrimiçi: veri yükle, özetini kaydet (çevrimdışı ile karşılaştırılacak)
    upload(pg); H_ONLINE = integrity_hash(pg)
    check('çevrimiçi SHA-256 (64 onaltılık)', re.fullmatch(r'[0-9a-f]{64}', H_ONLINE) is not None, H_ONLINE)
    L0 = len(reqs)
    r = pg.goto(BASE + '/deney/'); check('deney/ önbellek listesinde: service worker sunar', r is not None and r.from_service_worker)
    r = pg.goto(BASE + '/arastirmaci/'); check('eski sayfa (arastirmaci/) service worker tarafından sunulmaz', r is not None and not r.from_service_worker); pg.wait_for_timeout(500); L1 = len(reqs)
    pg.goto(BASE + '/'); ready(pg)

    # 3) çevrimdışı: yeniden yükleme ve tüm modüller
    ctx.set_offline(True); pg.wait_for_selector('[data-field=offline-chip]', state='visible', timeout=5000)
    check('çevrimdışı rozeti görünür ve durum "online=false"', pg.get_attribute('.pwa', 'data-online') == 'false' and 'Çevrimdışı' in pg.inner_text('[data-field=offline-chip]'))
    pg.screenshot(path='/tmp/shots/pwa-offline-chip.png')
    n_logs = len(logs)
    for u in ['/', '/index.html', '/#/research', '/index.html?x=1#/showcase']:
        pg.goto('about:blank'); resp = pg.goto(BASE + u); pg.reload(); pg.goto('about:blank'); resp = pg.goto(BASE + u)
        ok = pg.wait_for_selector('.app', timeout=15000) is not None
        check(f'çevrimdışı {u}: sayfa açılır, service worker sunar', ok and resp is not None and resp.from_service_worker and 'DKK NEXUS' in pg.title(), pg.title())
    mods = {'': '.hero, .home, h1', 'research': 'input[type=file]', 'dynamics': '.net-panel canvas', 'threshold': '.thr h1', 'integrity': '.igr, .view', 'repro': '.view', 'behavior': '.view', 'school': '.view', 'showcase': '.sh'}
    for r_, sel in mods.items():
        pg.goto(BASE + '/#/' + r_); pg.wait_for_selector(sel, timeout=15000); pg.wait_for_timeout(250)
        check(f'çevrimdışı modül "{r_ or "ana sayfa"}" açılır, hata afişi yok', pg.locator('#main .banner:has-text("Hata / Error")').count() == 0 and len(pg.inner_text('#main')) > 200, pg.inner_text('#main')[:200])
    pg.goto(BASE + '/#/dynamics'); pg.wait_for_selector('.tiles .tile .v', timeout=30000); mc = pg.inner_text('.tiles .tile .v').strip()
    check('çevrimdışı Dynamics: Worker çalıştı, Monte Carlo sonucu yüzde', re.fullmatch(r'\d+%', mc) is not None, mc)

    # 4) çevrimdışı veri yükleme/analiz
    pg.goto(BASE + '/#/research'); pg.wait_for_selector('.st-done')
    check('çevrimdışı kayıt geri geldi', 'benim.csv' in pg.inner_text('.chip.dataset'))
    pg.click('[data-fid=a-remove]'); pg.click('[data-fid=cf-yes]'); pg.wait_for_selector('.drop')
    with pg.expect_download() as d: pg.click('button:has-text("CSV şablonu indir")')
    check('çevrimdışı boş şablon indirilir', open(d.value.path(), encoding='utf-8').read().startswith('participant_code,scenario_id,defender_count'))
    pg.reload(); upload(pg)
    check('çevrimdışı CSV: veri seti yüklendi, analiz tamamlandı', 'benim.csv' in pg.inner_text('.chip.dataset') and pg.locator('.st-done').count() > 0)
    pg.click('.nav-item[href="#/threshold"]'); pg.wait_for_selector('.thr-grid .verdict', timeout=60000)
    check('çevrimdışı Eşik analizi: karar cümlesi üretildi', len(pg.inner_text('.thr-grid .verdict')) > 20)
    H_OFF = integrity_hash(pg)
    check('çevrimdışı SHA-256 = çevrimiçi SHA-256 (aynı dosya, aynı özet)', H_OFF == H_ONLINE, (H_OFF, H_ONLINE))
    pg.click('.nav-item[href="#/showcase"]'); pg.wait_for_selector('.sh'); pg.click('button:has-text("Sahneleri elle gez")'); pg.wait_for_selector('.sh-scene')
    check('çevrimdışı Vitrin: sahne açılır', pg.locator('.sh-scene').count() == 1)
    # test veri seti sunucuda aranır → önbellekte yok → anlaşılır ileti, çökme yok
    pg.reload(); pg.goto(BASE + '/#/research'); pg.wait_for_selector('.st-done'); k0 = len(logs)
    pg.click('button:has-text("Test verisini yükle")'); pg.wait_for_selector('.banner.err', timeout=15000)
    check('çevrimdışı test veri seti: "okunamadı" iletisi, veri seti yüklenmedi', 'okunamadı' in pg.inner_text('.banner.err') and 'benim.csv' in pg.inner_text('.chip.dataset'), pg.inner_text('.banner.err'))
    new = [l for l in logs[k0:] if 'ERR_INTERNET_DISCONNECTED' in l or 'Failed to fetch' in l]; rest = [l for l in logs[n_logs:] if l not in new and 'ERR_INTERNET_DISCONNECTED' not in l]
    check('çevrimdışı oturumda beklenen dışı konsol hatası yok', rest == [], rest[:3])
    # deney/ önbellek listesinde: çevrimdışı açılır (depodaki kaynak yerel sahte uç noktayı dener; o istekler bu denetimin dışında)
    L2 = len(reqs)
    try: pg.goto(BASE + '/deney/', timeout=8000); pg.wait_for_selector('#start', timeout=5000); served = True
    except Exception as e: served = False
    check('çevrimdışı deney/ önbellekten açılır', served)
    ctx.set_offline(False); pg.goto(BASE + '/'); ready(pg); L3 = len(reqs)

    # 5) yerelleştirme
    pg.click('.seg button:has-text("EN")'); pg.wait_for_selector('.pwa-label:has-text("Ready offline")')
    check('EN: çevrimdışı bloğunda Türkçe sızıntı yok', not re.search(r'[çğıöşüÇĞİÖŞÜ]|hazır|sürüm|dosya', pg.inner_text('.pwa')), pg.inner_text('.pwa'))
    pg.click('.seg button:has-text("TR")'); pg.wait_for_selector('.pwa-label:has-text("Çevrimdışı hazır")')

    # 6) önbelleği temizle ve ?sw=off
    pg.click('.pwa-more summary'); pg.click('[data-act=pwa-clear]'); pg.wait_for_selector('.pwa[data-pwa=cleared]')
    st = pg.evaluate("(async()=>({regs:(await navigator.serviceWorker.getRegistrations()).length,caches:(await caches.keys()).length}))()")
    check('önbellek temizle: kayıt ve önbellek kalmadı; ileti gösterilir', st == {'regs': 0, 'caches': 0} and 'silindi' in pg.inner_text('.pwa-label'), st)
    pg.goto(BASE + '/'); pg.reload(); ready(pg)
    check('sayfa yenilenince çevrimdışı kurulum yeniden hazır', pg.get_attribute('.pwa', 'data-version') == VER)
    pg.goto(BASE + '/?sw=off'); pg.wait_for_selector('.pwa[data-pwa=disabled]', timeout=15000)
    st = pg.evaluate("(async()=>({regs:(await navigator.serviceWorker.getRegistrations()).length,caches:(await caches.keys()).length}))()")
    check('?sw=off: kayıt/önbellek yok, "kapalı" durumu', st == {'regs': 0, 'caches': 0} and 'kapalı' in pg.inner_text('.pwa-label'), st)
    pg.goto(BASE + '/'); pg.reload(); ready(pg)

    # 7) ağ ve konsol
    reqs_app = reqs[:L0] + reqs[L1:L2] + reqs[L3:]   # eski sayfaların / deney kaynağının kendi (sahte uç nokta) istekleri bu denetimin dışında
    ext = [u for m_, u in reqs_app if not u.startswith(BASE + '/') and not u.startswith('data:') and not u.startswith('blob:')]
    check('dış adrese istek yok (yalnızca 127.0.0.1:8080)', ext == [], ext[:5])
    nong = [(m_, u) for m_, u in reqs_app if m_ != 'GET']
    check('GET dışı istek yok (veri gönderimi yok)', nong == [], nong[:5])
    fl = [u for u in failed if '/deney/' not in u and 'test-data' not in u and ':8787' not in u]
    check('beklenen dışı başarısız istek yok', fl == [], fl[:5])
    check('konsolda (çevrimdışı beklenenler hariç) hata/uyarı yok', [l for l in logs if 'ERR_INTERNET_DISCONNECTED' not in l and 'Failed to fetch' not in l and 'Failed to load resource' not in l] == [], logs[:4])

    # 8) mobil ve dar ray
    mctx = b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True); mp = mctx.new_page(); mp.goto(BASE + '/'); ready(mp)
    mp.click('.menu-btn'); mp.wait_for_selector('.nav.open .pwa'); mp.wait_for_timeout(500); box = mp.locator('.nav.open .pwa').bounding_box(); sw_ = mp.evaluate('document.documentElement.scrollWidth')
    check('390 px: menü açılınca çevrimdışı bloğu görünür ve ekran içinde; yatay taşma yok', box is not None and box['x'] >= 0 and box['x'] + box['width'] <= 390 and sw_ <= 390, (box, sw_))
    mp.screenshot(path='/tmp/shots/pwa-mobile.png'); mctx.close()
    rctx = b.new_context(viewport={'width': 1000, 'height': 800}); rp = rctx.new_page(); rp.goto(BASE + '/'); ready(rp)
    check('dar ray (1000 px): yalnızca nokta görünür, metin gizli', rp.locator('.pwa-dot').is_visible() and not rp.locator('.pwa-label').is_visible()); rctx.close()

    # 9) güncelleme akışı — geçici kopya sunucuda (8091)
    tmp = tempfile.mkdtemp(prefix='pwa-e2e-'); app = os.path.join(tmp, 'app'); os.makedirs(os.path.join(app, 'tools'))
    for f in ['index.html', 'manifest.webmanifest', 'sw.js', 'sw-precache.js', 'package.json']: shutil.copy(os.path.join(ROOT, f), app)
    for d in ['src', 'assets', 'deney', 'deney2']: shutil.copytree(os.path.join(ROOT, d), os.path.join(app, d))
    for f in ['serve.js', 'build-precache.js']: shutil.copy(os.path.join(ROOT, 'tools', f), os.path.join(app, 'tools'))
    srv = subprocess.Popen(['node', os.path.join(app, 'tools', 'serve.js'), '8091'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.2)
    def bump(tag):
        with open(os.path.join(app, 'src/app/i18n.js'), 'a', encoding='utf-8') as fh: fh.write(f'\n// {tag}\n')
        subprocess.run(['node', os.path.join(app, 'tools', 'build-precache.js')], check=True, capture_output=True); return precache(app)['version']
    try:
        U = 'http://127.0.0.1:8091'; uctx = b.new_context(viewport={'width': 1440, 'height': 950}); up = uctx.new_page(); ulogs = []
        up.on('console', lambda m: ulogs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None); up.on('pageerror', lambda e: ulogs.append(str(e)))
        up.goto(U + '/'); ready(up); V1 = up.get_attribute('.pwa', 'data-version'); check('güncelleme testi: kopya sunucuda v1 hazır', V1 == precache(app)['version'])
        upload(up); up.evaluate('window.__marker = 42')
        V2 = bump('v2'); check('kopyada sürüm değişti', V2 != V1)
        up.evaluate("navigator.serviceWorker.getRegistration().then(r => r.update())"); up.wait_for_selector('.pwa[data-pwa=update]', timeout=30000)
        up.wait_for_timeout(1500)
        check('yeni sürüm bulundu: kendiliğinden uygulanmadı (eski sürüm etkin, sayfa yenilenmedi, veri seti duruyor)', up.get_attribute('.pwa', 'data-version') == V1 and up.evaluate('window.__marker') == 42 and 'benim.csv' in up.inner_text('.chip.dataset'))
        cs2 = cache_state(up); check('iki sürümlü önbellek bir arada (eski çalışmaya devam eder)', sorted(cs2.keys()) == sorted(['dkk-nexus-' + V1, 'dkk-nexus-' + V2]), list(cs2.keys()))
        check('"Yeni sürüm hazır" etiketi ve uygula düğmesi', 'Yeni sürüm hazır' in up.inner_text('.pwa-label') and up.locator('[data-act=pwa-apply]').is_visible())
        up.screenshot(path='/tmp/shots/pwa-update.png')
        up.click('[data-act=pwa-apply]'); up.wait_for_selector('[data-field=pwa-warn]')
        check('veri seti yüklüyken uygula: bellekten silineceği uyarılır, sayfa henüz yenilenmedi', 'bellekten siler' in up.inner_text('[data-field=pwa-warn]') and up.evaluate('window.__marker') == 42)
        up.click('[data-act=pwa-cancel]'); up.wait_for_selector('[data-act=pwa-apply]')
        check('vazgeç: uyarı kalkar, güncelleme beklemeye devam eder', up.locator('[data-field=pwa-warn]').count() == 0 and up.get_attribute('.pwa', 'data-pwa') == 'update' and up.evaluate('window.__marker') == 42)
        up.click('[data-act=pwa-apply]'); up.click('[data-act=pwa-apply-now]')
        up.wait_for_function("window.__marker === undefined", timeout=20000); up.wait_for_selector('.pwa[data-pwa=ready]', timeout=30000)
        up.wait_for_selector('.st-done')
        check('uygulandı: sayfa yenilendi, yeni sürüm etkin, kayıtlı veri seti geri geldi', up.get_attribute('.pwa', 'data-version') == V2 and 'benim.csv' in up.inner_text('.chip.dataset'), up.get_attribute('.pwa', 'data-version'))
        cs3 = cache_state(up); check('eski sürümün önbelleği silindi, yalnızca yeni kaldı', list(cs3.keys()) == ['dkk-nexus-' + V2] and len(cs3['dkk-nexus-' + V2]) == len(precache(app)['files']), list(cs3.keys()))
        up.click('[data-fid=a-remove]'); up.click('[data-fid=cf-yes]'); up.wait_for_selector('.drop')
        # veri seti yokken: uyarısız doğrudan uygula
        V3 = bump('v3'); up.evaluate('window.__marker = 7'); up.evaluate("navigator.serviceWorker.getRegistration().then(r => r.update())"); up.wait_for_selector('.pwa[data-pwa=update]', timeout=30000)
        up.click('[data-act=pwa-apply]'); up.wait_for_function("window.__marker === undefined", timeout=20000); up.wait_for_selector('.pwa[data-pwa=ready]', timeout=30000)
        check('veri seti yokken: uyarısız doğrudan uygulanır, v3 etkin', up.get_attribute('.pwa', 'data-version') == V3)
        # güncellenmiş uygulama çevrimdışı çalışır
        uctx.set_offline(True); up.reload(); up.wait_for_selector('.pwa[data-pwa=ready]', timeout=20000)
        check('güncelleme sonrası çevrimdışı yeniden yükleme çalışır', up.get_attribute('.pwa', 'data-version') == V3)
        check('güncelleme oturumunda konsol hatası yok', [l for l in ulogs if 'ERR_INTERNET' not in l] == [], ulogs[:3]); uctx.close()
    finally:
        srv.terminate(); shutil.rmtree(tmp, ignore_errors=True)
    # service worker'ı engelleyen ortam (claude.ai önizlemesindeki gibi sw.js → 403): ham hata değil, anlaşılır bilgi; uygulama çalışır
    bctx = b.new_context(viewport={'width': 1440, 'height': 900}); bp = bctx.new_page(); berr = []
    bp.on('pageerror', lambda e: berr.append(str(e)))
    bctx.route('**/sw.js', lambda route: route.fulfill(status=403, body='forbidden'))
    bp.goto(BASE + '/#/research'); bp.wait_for_selector('.pwa[data-pwa=blocked]', timeout=15000)
    lbl, sub = bp.inner_text('[data-field=pwa-label]'), bp.inner_text('[data-field=pwa-sub]')
    check('SW engellenince (403): "Bu önizlemede çevrimdışı kurulum yok" + https açıklaması; ham ileti yalnızca "Teknik ayrıntı" içinde', 'Bu önizlemede çevrimdışı kurulum yok' in lbl and 'https' in sub and 'Failed to register' not in sub and bp.locator('[data-field=pwa-tech] .pwa-raw').count() == 1, (lbl, sub))
    bp.click('[data-fid=test]'); bp.wait_for_selector('.st-done', timeout=60000)
    check('SW engelliyken uygulama çalışır (test verisi yüklenir, sayfa hatası yok)', bp.locator('.stat-v').first.inner_text().strip() == '240' and not berr, berr[:2]); bctx.close()
    b.close()
print(f'\n{NCHK[0]} denetim, {len(fails)} başarısız')
print('SONUÇ: ' + ('HEPSİ GEÇTİ' if not fails else 'BAŞARISIZ: ' + '; '.join(fails)))
sys.exit(1 if fails else 0)
