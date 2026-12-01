# Ana sayfa uçtan uca testi (gerçek Chrome). Sunucu: node tools/serve.js 8080
import sys, re
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:8080'; fails = []
def check(name, cond, extra=''):
    print(('OK   ' if cond else 'FAIL ') + name + (' — ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
SNAP = "(()=>{const c=document.querySelector('.hero-net canvas');return c.toDataURL().length+':'+c.toDataURL().slice(-60)})()"
def nonblank(pg): return pg.evaluate("(()=>{const c=document.querySelector('.hero-net canvas');const b=document.createElement('canvas');b.width=c.width;b.height=c.height;return c.toDataURL()!==b.toDataURL()})()")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}); pg = ctx.new_page(); logs = []; reqs = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: logs.append('pageerror: ' + str(e))); pg.on('request', lambda r: reqs.append(r.url))
    pg.goto(BASE + '/#/'); pg.wait_for_selector('.hero-net canvas'); pg.wait_for_timeout(1500)
    check('slogan başlıkta', pg.inner_text('.hero h1').strip() == 'Dijital sessizlikten kolektif harekete.', pg.inner_text('.hero h1'))
    check('tuval boş değil (ağ çizildi)', nonblank(pg))
    check('açıklama: varsayımsal örnek simülasyon notu', 'bulgusu değildir' in pg.inner_text('.disc'))
    s0 = pg.evaluate(SNAP); pg.wait_for_timeout(4200); s1 = pg.evaluate(SNAP); check('animasyon ilerliyor (tuval değişti)', s0 != s1)
    rd = pg.inner_text('.cap-l .rd'); check('okuma satırı motor sayısı biçiminde', re.search(r'Adım \d+ · \d+ / 50 savunucu', rd) is not None, rd)
    # duraklat
    pg.click('.cap-r .btn'); pg.wait_for_timeout(1100); a = pg.evaluate(SNAP); pg.wait_for_timeout(1500); check('duraklat durdurur', a == pg.evaluate(SNAP)); check('düğme etiketi oynat', pg.get_attribute('.cap-r .btn', 'aria-label') == 'Animasyonu oynat')
    pg.click('.cap-r .btn'); pg.wait_for_timeout(2600); check('sürdür devam ettirir', pg.get_attribute('.cap-r .btn', 'aria-label') == 'Animasyonu duraklat')
    # her iki senaryo da sırayla görülür ve hedefe ulaşan senaryo gerçekten 50/50'ye varır
    seen = set(); full = False
    for _ in range(60):
        seen.add(pg.inner_text('.cap-l .sc')); m = re.search(r'(\d+) / 50', pg.inner_text('.cap-l .rd')); full = full or (m and 'dağılmış' in pg.inner_text('.cap-l .sc') and int(m.group(1)) >= 40)
        if len(seen) == 2 and full: break
        pg.wait_for_timeout(500)
    check('iki senaryo da oynadı', len(seen) == 2, seen); check('dağılmış başlangıç ≥40/50 savunucuya ulaştı', bool(full))
    # modüller ve durum etiketleri
    check('10 etkin modül etiketi (Deney, Araştırma, Dinamikler, Eşik analizi, Bütünlük, ReproLab, Davranış, SchoolLab, Vitrin, Kullanım Kılavuzu)', pg.locator('.mtag.active').count() == 10, pg.locator('.mtag.active').count()); check('geliştirmede (planned) etiketi yok', pg.locator('.mtag.planned').count() == 0, pg.locator('.mtag.planned').count())
    check('Deney bağlantısı /deney/', pg.get_attribute('.mlist a >> nth=0', 'href') == 'deney/')
    # CTA → araştırma merkezi boş durum
    pg.click('.hero .cta a:has-text("Verinizi yükleyin")'); pg.wait_for_selector('.status'); pg.wait_for_timeout(500); check('CTA araştırma merkezine götürür, sayaçlar 0', [x.strip() for x in pg.locator('.stat-v').all_inner_texts()] == ['0', '0', '0'])
    pg.click('.nav-item:has-text("Ana sayfa")'); pg.wait_for_selector('.hero-net canvas')
    # EN
    pg.click('.seg button:has-text("EN")'); pg.wait_for_timeout(900); check('EN slogan', pg.inner_text('.hero h1').strip() == 'From digital silence to collective action.', pg.inner_text('.hero h1')); check('EN ham anahtar yok', re.search(r'\bhome\.[a-z]', pg.inner_text('.home')) is None)
    pg.click('.seg button:has-text("TR")'); pg.wait_for_timeout(600)
    # azaltılmış hareket: otomatik döngü yok, son durum statik
    rm = b.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce').new_page(); rm.goto(BASE + '/#/'); rm.wait_for_selector('.hero-net canvas'); rm.wait_for_timeout(2500)
    r0 = rm.inner_text('.cap-l .rd'); rm.wait_for_timeout(2500); r1 = rm.inner_text('.cap-l .rd'); check('azaltılmış hareket: animasyon kendiliğinden oynamaz', r0 == r1 and 'dağılmış' in rm.inner_text('.cap-l .sc'), (r0, r1))
    check('azaltılmış hareket: düğme oynat', rm.get_attribute('.cap-r .btn', 'aria-label') == 'Animasyonu oynat')
    # mobil
    mp = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2).new_page(); mp.goto(BASE + '/#/'); mp.wait_for_selector('.hero-net canvas'); mp.wait_for_timeout(1800)
    ov = mp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth"); check('mobilde yatay taşma yok', ov <= 1, ov); mp.screenshot(path='/tmp/shots/home-mobile.png', full_page=True)
    ext = [u for u in reqs if not u.startswith(BASE) and not u.startswith('blob:') and not u.startswith('data:')]; check('dış ağ isteği yok', not ext, ext); check('konsolda hata/uyarı yok', not logs, logs)
    b.close()
print('\nSONUÇ:', 'HEPSİ GEÇTİ' if not fails else f'{len(fails)} BAŞARISIZ: {fails}'); sys.exit(1 if fails else 0)
