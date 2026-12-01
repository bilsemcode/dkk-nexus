# Kullanım Kılavuzu kabul testi (gerçek Chrome). Sunucu: node tools/serve.js 8080
# Menü yerleşimi, açılış, bölüm gezintisi, arama (+vurgulama), modül bağlantıları, modül başlığındaki yardım bağlantısı,
# TR/EN, mobil, yazdırma görünümü, şablon indirme, klavye, çevrimdışı (service worker ile) ve ağ isteği yokluğu.
import sys
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:8080'; fails = []
def check(name, cond, extra=''):
    print(('OK   ' if cond else 'FAIL ') + name + (' — ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
SECTIONS = ['start', 'home', 'experiment', 'research', 'data', 'integrity', 'threshold', 'behavior', 'dynamics', 'repro', 'school', 'showcase', 'glossary', 'offline', 'faq']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True); pg = ctx.new_page(); errs = []; reqs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('request', lambda r: reqs.append(r.url))
    pg.goto(BASE + '/?sw=off#/'); pg.wait_for_selector('.nav-foot .nav-guide')
    # 1) menü: sürüm bilgisinin hemen altında
    order = pg.evaluate("(() => { const f = document.querySelector('.nav-foot'); const kids = [...f.children]; return [kids.indexOf(f.querySelector('.nav-ver')), kids.indexOf(f.querySelector('.nav-guide'))]; })()")
    check('menü: Kullanım Kılavuzu sürüm bilgisinin hemen altında', order[1] == order[0] + 1, order)
    vb, gb = pg.locator('.nav-ver').bounding_box(), pg.locator('.nav-guide').bounding_box()
    check('menü: bağlantı görsel olarak sürümün altında', gb['y'] >= vb['y'] + vb['height'] - 1, (vb, gb))
    check('menü: kitap ikonu ve “Kullanım Kılavuzu”', pg.locator('.nav-guide svg').count() == 1 and pg.inner_text('.nav-guide').strip() == 'Kullanım Kılavuzu')
    check('menü: uygulama içi adres #/guide', pg.get_attribute('.nav-guide', 'href') == '#/guide')
    # 2) açılış
    pg.click('.nav-guide'); pg.wait_for_selector('.gd-paths')
    check('kılavuz açılır: başlık', pg.inner_text('#gd-h1').strip() == 'Kullanım Kılavuzu')
    check('menüde etkin (aria-current)', pg.get_attribute('.nav-guide', 'aria-current') == 'page')
    check('hızlı başlangıç yolları: 4 (İlk kez kullanıyorum, Test verisiyle keşfet…)', pg.locator('.gd-path').count() == 4 and 'İlk kez kullanıyorum' in pg.inner_text('.gd-paths') and 'Test verisiyle keşfet' in pg.inner_text('.gd-paths'))
    check('içindekiler: 15 bölüm + kılavuz ana sayfası', pg.locator('.gd-toc .gd-toc-nav a').count() == 16)
    # 3) her bölüm açılır, içerik ve önceki/sonraki
    for s in SECTIONS:
        pg.goto(BASE + '/?sw=off#/guide/' + s); pg.wait_for_selector(f'.gsec[data-sec="{s}"]')
        n = pg.locator('.gsec .gblk').count(); cur = pg.get_attribute(f'.gd-toc a[href="#/guide/{s}"]', 'aria-current')
        if n < (1 if s == 'glossary' else 3) or cur != 'page': check(f'bölüm {s}: içerik ve içindekiler işareti', False, (n, cur))
    check('15 bölümün hepsi içerikle açılıyor', not any(f.startswith('bölüm ') for f in fails))
    pg.goto(BASE + '/?sw=off#/guide/start'); pg.wait_for_selector('.gd-pager')
    check('ilk bölümde “Önceki” yok, “Sonraki” var', pg.locator('.gd-pager a.prev').count() == 0 and pg.locator('.gd-pager a.next').count() == 1)
    pg.click('.gd-pager a.next'); pg.wait_for_selector('.gsec[data-sec="home"]'); check('sonraki bölüm bağlantısı çalışır', True)
    pg.click('.gd-pager a.prev'); pg.wait_for_selector('.gsec[data-sec="start"]'); check('önceki bölüm bağlantısı çalışır', True)
    check('hızlı başlangıç: 14 adım, her adımda çalışan bağlantı', pg.locator('#gb-b3 > li').count() == 14 and pg.locator('#gb-b3 > li a.btn').count() == 14, pg.locator('#gb-b3 > li').count())
    pg.goto(BASE + '/?sw=off#/guide/start/test'); pg.wait_for_selector('.gflash'); check('derin bağlantı: #/guide/start/test bloğa gider', pg.get_attribute('.gflash', 'id') == 'gb-test')
    pg.click('.gd-toc a[href="#/guide/threshold"]'); pg.wait_for_selector('.gsec[data-sec="threshold"]'); check('içindekiler bağlantısı bölümü açar', True)
    # 4) arama (+ çevrimdışı çalışan yerel dizin)
    pg.fill('#gd-q', 'p-değeri'); pg.wait_for_timeout(250)
    hits = pg.locator('.gd-hits a').count(); check(f'arama: “p-değeri” sonuç verir ({hits})', hits >= 3, pg.inner_text('#gd-status'))
    check('arama: sonuçlarda vurgulama (mark)', pg.locator('.gd-hits mark').count() >= 1)
    check('arama: durum metni canlı bölge', pg.get_attribute('#gd-status', 'aria-live') == 'polite')
    pg.fill('#gd-q', 'deger p'); pg.wait_for_timeout(200); check('arama: Türkçe harf/sıra duyarsız', pg.locator('.gd-hits a').count() >= 3)
    pg.fill('#gd-q', 'zzqxw'); pg.wait_for_timeout(200); check('arama: sonuç yok iletisi', 'sonuç yok' in pg.inner_text('#gd-status'))
    pg.fill('#gd-q', 'SHA-256 bütünlük'); pg.wait_for_timeout(200); hit = pg.locator('.gd-hits a[href*="/b"]').first; first = hit.get_attribute('href')
    hit.click(); pg.wait_for_timeout(700)
    check('arama sonucu bölüme/bloğa götürür ve vurgular', first.split('#')[-1] in pg.url and pg.locator('.gflash').count() == 1 and pg.locator('.gflash mark').count() >= 1, (first, pg.url))
    check('sonuca gidince arama temizlenir, bölüm görünür', pg.input_value('#gd-q') == '' and pg.is_visible('.gd-body'))
    # 5) modüle git ve modül başlığındaki yardım bağlantısı
    pg.goto(BASE + '/?sw=off#/guide/threshold'); pg.wait_for_selector('.gsec-go')
    check('“Modülü aç” Eşik analizine gider', pg.get_attribute('.gsec-go', 'href') == '#/threshold')
    pg.click('.gsec-go'); pg.wait_for_selector('.thr'); check('modül açıldı', '#/threshold' in pg.url)
    hl = pg.locator('.top .help-link'); check('modül başlığında yardım (?) bağlantısı', hl.count() == 1 and hl.get_attribute('href') == '#/guide/threshold')
    hl.click(); pg.wait_for_selector('.gsec[data-sec="threshold"]'); check('yardım bağlantısı kılavuzun ilgili bölümünü açar', True)
    for r, sec in [('research', 'research'), ('dynamics', 'dynamics'), ('school', 'school'), ('showcase', 'showcase')]:
        pg.goto(BASE + '/?sw=off#/' + r); pg.wait_for_selector('.top .help-link')
        if pg.get_attribute('.top .help-link', 'href') != '#/guide/' + sec: check(f'yardım bağlantısı {r}', False)
    check('yardım bağlantıları diğer modüllerde doğru bölüme', not any(f.startswith('yardım bağlantısı ') for f in fails))
    pg.goto(BASE + '/?sw=off#/guide/experiment'); pg.wait_for_selector('.gsec-go'); check('Deney bölümü deney/ ekranına bağlanır', pg.get_attribute('.gsec-go', 'href') == 'deney/')
    check('Deney bölümü gerçek kaydı ve ?test=1 deneme modunu açıkça belirtir', 'gizli Google E-Tablosuna' in pg.inner_text('.gsec') and '?test=1' in pg.inner_text('.gsec') and 'Test sekmelerine' in pg.inner_text('.gsec'))
    # 6) içerik doğruluğu: veri sözlüğü kaynak şemayla birebir, şablon indirme, kavramlar, SSS
    pg.goto(BASE + '/?sw=off#/guide/data'); pg.wait_for_selector('.gdict')
    fields = pg.evaluate("import('/src/core/io/schema.js').then(m => m.FIELDS.map(f => f.key))")
    shown = pg.eval_on_selector_all('.gdict tbody tr', 'els => els.map(e => e.dataset.field)')
    check('veri sözlüğü kaynak şemayla aynı sütunlar', shown == fields, (shown, fields))
    check('her sütunun türü, örneği ve kullanım alanı dolu', pg.evaluate("[...document.querySelectorAll('.gdict tbody tr')].every(tr => [...tr.children].slice(1).every(td => td.textContent.trim() && td.textContent.trim() !== '—'))"))
    with pg.expect_download() as d: pg.click('[data-tpl=csv]')
    path = d.value.path(); txt = open(path, encoding='utf-8').read()
    check('boş CSV şablonu iner ve yalnızca başlık içerir', d.value.suggested_filename == 'dkk-nexus-sablon.csv' and txt.strip() == ','.join(fields), txt[:80])
    pg.goto(BASE + '/?sw=off#/guide/glossary'); pg.wait_for_selector('.ggl')
    terms = pg.eval_on_selector_all('.ggl h4', 'els => els.map(e => e.textContent)')
    check(f'sözlük: en az 29 kavram ({len(terms)})', len(terms) >= 29)
    check('sözlük alfabetik (Türkçe sıralama)', terms == sorted(terms, key=lambda x: x) or pg.evaluate("t => t.every((x, i) => i === 0 || t[i-1].localeCompare(x, 'tr') <= 0)", terms))
    pg.fill('#ggl-q', 'bootstrap'); pg.wait_for_timeout(150); check('sözlük içi süzme', 1 <= pg.locator('.ggl').count() < len(terms))
    pg.goto(BASE + '/?sw=off#/guide/faq'); pg.wait_for_selector('.gq'); nq = pg.locator('.gq').count(); check(f'SSS: en az 25 soru ({nq})', nq >= 25)
    pg.goto(BASE + '/?sw=off#/guide/threshold'); pg.wait_for_selector('.gconcept')
    check('Eşik: kavramlar iki düzeyli (sade + ileri)', pg.locator('.gconcept').count() >= 20 and pg.locator('.gconcept .glevel.plain').count() == pg.locator('.gconcept .glevel.adv').count())
    check('Eşik: p = 0,977 örneği ve “kesinlikle bulunmadığı anlamına gelmez” uyarısı', '0,977' in pg.inner_text('.gsec') and 'kesinlikle bulunmadığı anlamına gelmez' in pg.inner_text('.gsec'))
    figs = pg.locator('.gfig img'); figs.first.scroll_into_view_if_needed(); pg.wait_for_timeout(600)
    check('ekran görüntüsü yüklenir, numaralı işaretler ve test notu var', pg.evaluate("(() => { const i = document.querySelector('.gfig img'); return i.complete && i.naturalWidth > 0; })()") and pg.locator('.gfig .gpin').count() >= 3 and 'sentetik test' in pg.inner_text('.gfig figcaption'))
    # 7) klavye: arama kutusuna ulaşma, sonuçlarda Enter, açılır öğe
    pg.goto(BASE + '/?sw=off#/guide'); pg.wait_for_selector('.gd-paths'); pg.focus('#gd-q'); pg.keyboard.type('Watts'); pg.wait_for_timeout(200)
    pg.keyboard.press('Tab'); pg.keyboard.press('Tab'); f = pg.evaluate("document.activeElement.closest('.gd-hits') ? 'hit' : document.activeElement.tagName")
    pg.keyboard.press('Enter'); pg.wait_for_timeout(600); check('klavye: aramadan sonuca Tab + Enter', f == 'hit' and '#/guide/' in pg.url and pg.locator('.gflash').count() == 1, f)
    pg.goto(BASE + '/?sw=off#/guide/faq'); pg.wait_for_selector('.gq'); pg.focus('.gq summary >> nth=0'); pg.keyboard.press('Enter')
    check('klavye: SSS açılır öğesi Enter ile açılır', pg.evaluate("document.querySelector('.gq').open"))
    pg.goto(BASE + '/?sw=off#/guide'); pg.wait_for_selector('.gd-paths'); pg.focus('#gd-q'); pg.keyboard.type('bootstrap'); pg.keyboard.press('Enter')
    check('klavye: aramada Enter ilk sonuca odaklanır', pg.evaluate("!!document.activeElement.closest('.gd-hits')"))
    pg.focus('#gd-q'); pg.keyboard.type('xx'); pg.keyboard.press('Escape'); check('klavye: Esc aramayı temizler', pg.input_value('#gd-q') == '')
    # 8) TR/EN
    pg.goto(BASE + '/?sw=off#/guide/threshold'); pg.wait_for_selector('.gsec'); pg.click('.top .seg button[lang=en]'); pg.wait_for_selector('.gsec')
    check('EN: başlık ve içerik İngilizce', pg.inner_text('.top-title').strip() == 'User Guide' and pg.inner_text('#gs-h-threshold').strip() == 'Threshold analysis' and 'Decision rule' in pg.inner_text('.gsec'))
    check('EN: menü bağlantısı “User Guide”', pg.inner_text('.nav-guide').strip() == 'User Guide')
    pg.fill('#gd-q', 'odds ratio'); pg.wait_for_timeout(200); check('EN: arama İngilizce içerikte', pg.locator('.gd-hits a').count() >= 2)
    pg.goto(BASE + '/?sw=off#/guide/data'); pg.wait_for_selector('.gdict'); check('EN: veri sözlüğü İngilizce', 'Participant code' in pg.inner_text('.gdict'))
    pg.click('.top .seg button[lang=tr]'); pg.wait_for_selector('.gdict'); check('TR’ye geri döner', 'Katılımcı kodu' in pg.inner_text('.gdict'))
    # 9) yazdırma görünümü: tüm bölümler, açılır öğeler açık, kabuk gizli
    pg.goto(BASE + '/?sw=off#/guide/start'); pg.wait_for_selector('.gsec'); pg.emulate_media(media='print'); pg.evaluate("window.dispatchEvent(new Event('beforeprint'))"); pg.wait_for_timeout(400)
    check('yazdırma: 15 bölümün hepsi', pg.locator('.gsec').count() == 15)
    check('yazdırma: açılır açıklamalar açık', pg.evaluate("[...document.querySelectorAll('.gd-body details')].every(d => d.open)"))
    check('yazdırma: menü, üst çubuk, arama ve içindekiler gizli', all(not pg.is_visible(s) for s in ['.nav', '.top', '.gd-tools', '.gd-toc']))
    pg.evaluate("window.dispatchEvent(new Event('afterprint'))"); pg.emulate_media(media='screen'); pg.wait_for_timeout(200)
    check('yazdırmadan sonra tek bölüme döner', pg.locator('.gsec').count() == 1)
    import subprocess, shutil, os; pg.pdf(path='/tmp/guide_print.pdf', format='A4')   # Chrome yazdırırken beforeprint/afterprint olaylarını kendisi gönderir
    if shutil.which('pdftotext'): txt = subprocess.run(['pdftotext', '/tmp/guide_print.pdf', '-'], capture_output=True, text=True).stdout
    else: print('  (pdftotext yok: PDF metin denetimi yerine boyut denetimi)'); txt = None
    titles = pg.evaluate("import('/src/modules/guide/content-tr.js').then(m => m.SECTIONS.map(s => s.title))")
    miss = [x for x in titles if x not in txt] if txt is not None else ([] if os.path.getsize('/tmp/guide_print.pdf') > 300000 else ['boyut'])
    check(f'yazdırma: PDF bütün bölüm başlıklarını içerir ({len(titles) - len(miss)}/{len(titles)})', not miss, miss)
    check('yazdırmadan (PDF) sonra yine tek bölüm', pg.locator('.gsec').count() == 1)
    # 10) mobil (390 px) ve tablet (820 px)
    for w, hgt, label in [(390, 844, 'mobil'), (820, 1180, 'tablet')]:
        mc = b.new_context(viewport={'width': w, 'height': hgt}, is_mobile=w < 500, has_touch=True); mp = mc.new_page(); mp.on('pageerror', lambda e: errs.append(label + ': ' + str(e)))
        bad = []
        for s in ['', 'research', 'threshold', 'data', 'dynamics', 'glossary', 'faq']:
            mp.goto(BASE + '/?sw=off#/guide' + ('/' + s if s else '')); mp.wait_for_selector('.gd-body'); mp.wait_for_timeout(250)
            ov = mp.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
            if ov > 1: bad.append((s, ov))
        check(f'{label} ({w} px): yatay taşma yok', not bad, bad)
        mp.goto(BASE + '/?sw=off#/guide/research'); mp.wait_for_selector('.gd-toc-m')
        check(f'{label}: içindekiler açılır listede, kenar sütunu gizli', mp.is_visible('.gd-toc-m') and not mp.is_visible('.gd-toc'))
        mp.click('.gd-toc-m summary'); mp.click('.gd-toc-m a[href="#/guide/threshold"]'); mp.wait_for_selector('.gsec[data-sec="threshold"]'); check(f'{label}: içindekilerden bölüm açılır', True)
        if w < 500:
            mp.mouse.wheel(0, 2500); mp.wait_for_timeout(400); check('mobil: “Başa dön” görünür ve çalışır', mp.is_visible('.gd-top'))
            mp.click('.gd-top'); mp.wait_for_timeout(800); check('mobil: başa döndü', mp.evaluate('scrollY') < 50)
        mc.close()
    # 11) çevrimdışı: service worker ile önbellekten, arama ve görseller çalışır
    oc = b.new_context(viewport={'width': 1280, 'height': 860}); op = oc.new_page()
    op.goto(BASE + '/#/guide'); op.wait_for_selector('.pwa[data-pwa=ready]', timeout=60000)
    oc.set_offline(True); op.goto(BASE + '/#/guide/threshold'); op.wait_for_selector('.gsec', timeout=15000)
    op.fill('#gd-q', 'bootstrap'); op.wait_for_timeout(250); check('çevrimdışı: kılavuz açılır ve arama çalışır', op.locator('.gd-hits a').count() >= 3)
    op.fill('#gd-q', ''); op.wait_for_timeout(200); op.locator('.gfig img').first.scroll_into_view_if_needed(); op.wait_for_timeout(800)
    check('çevrimdışı: ekran görüntüsü önbellekten yüklenir', op.evaluate("(() => { const i = document.querySelector('.gfig img'); return i.complete && i.naturalWidth > 0; })()"))
    oc.close()
    ext = [u for u in reqs if not u.startswith(BASE) and not u.startswith('data:') and not u.startswith('blob:')]
    check('ağ: dış kaynağa istek yok', not ext, ext[:3])
    check('sayfa hatası yok', not errs, errs[:3])
    b.close()
print('\nSONUÇ:', 'HEPSİ GEÇTİ' if not fails else f'{len(fails)} BAŞARISIZ: {fails}'); sys.exit(1 if fails else 0)
