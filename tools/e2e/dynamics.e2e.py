# Dynamics uçtan uca testi (gerçek Chrome). Sunucu: node tools/serve.js 8080
import sys, json, re
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:8080'; fails = []
def check(name, cond, extra=''):
    print(('OK   ' if cond else 'FAIL ') + name + (' — ' + str(extra) if extra and not cond else '')); 
    if not cond: fails.append(name)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1500, 'height': 950}, accept_downloads=True); pg = ctx.new_page(); logs = []; reqs = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: logs.append('pageerror: ' + str(e)))
    pg.on('request', lambda r: reqs.append(r.url))
    pg.goto(BASE + '/#/dynamics'); pg.wait_for_selector('.net-panel canvas'); pg.wait_for_timeout(1800)
    # 1) ilk açılış: veri seti yok, rozet varsayımsal, banner görünür
    check('veri seti yok çipi', 'Yok' in pg.inner_text('.chip.dataset'))
    check('varsayımsal rozet', 'varsayımsal' in pg.inner_text('.src-badge'))
    check('banner uyarısı', 'ampirik' in pg.inner_text('.dyn-top .banner').lower())
    check('kalibrasyon pasif metni', 'Yüklenen veri seti yok' in pg.inner_text('.dyn-rail'))
    # 2) Monte Carlo sonucu geldi
    pg.wait_for_selector('.tiles .tile .v', timeout=15000)
    reach = pg.inner_text('.tiles .tile .v'); check('MC hedefe ulaşma oranı yüzde', re.fullmatch(r'\d+%', reach.strip()) is not None, reach)
    # 3) oynat: adım ilerler, tuval piksel değiştirir
    def snap(): return pg.evaluate("(()=>{const c=document.querySelector('.net-panel canvas');return c.toDataURL().length+':'+c.toDataURL().slice(-80)})()")
    s0 = snap(); pg.click('text=Oynat'); pg.wait_for_timeout(2600)
    step = pg.inner_text('.readout .small').replace('\n',' '); m = re.search(r'Adım (\d+) / 30', step); check('oynatma adımı ilerledi', m and int(m.group(1)) >= 2, step)
    s1 = snap(); check('tuval değişti', s0 != s1)
    pg.click('button:has-text("Duraklat")'); t_pause = pg.inner_text('.readout .small').replace('\n',' '); pg.wait_for_timeout(700); check('duraklat durdurur', t_pause == pg.inner_text('.readout .small').replace('\n',' '))
    pg.click('button:has-text("Bir adım")'); check('bir adım +1', pg.inner_text('.readout .small').replace('\n',' ') != t_pause)
    pg.click('button:has-text("Başa al")'); check('başa al adım 0', 'Adım 0 / 30' in pg.inner_text('.readout .small').replace('\n',' '))
    # 4) aynı tohum aynı sonuç (yeniden çalıştır son durumu aynı)
    def final_count():
        pg.click('button:has-text("Aynı tohumla yeniden")'); pg.wait_for_selector('.readout .state', timeout=40000); pg.wait_for_function("document.querySelector('.readout .small').innerText.includes('Adım 30 / 30')", timeout=40000); return pg.inner_text('.readout .small').replace('\n',' ')
    f1 = final_count(); f2 = final_count(); check('aynı tohum = aynı son durum', f1 == f2, (f1, f2))
    # 5) yan yana karşılaştırma + ön ayar
    pg.click('button:has-text("Yan yana karşılaştır")'); pg.wait_for_selector('.net-panel >> nth=1'); pg.wait_for_selector('text=Eşleştirilmiş fark', timeout=30000)
    check('iki panel', pg.locator('.net-panel').count() == 2); pg.select_option('#preset', 'cluster_seeding'); pg.wait_for_timeout(1800); pg.wait_for_selector('text=Eşleştirilmiş fark', timeout=30000)
    pg.wait_for_function("(() => { const v = document.querySelector('.duel-side.d-A .duel-v'); return v && v.textContent.trim() !== '—' && !document.querySelector('.duel .busy'); })()", timeout=60000)
    check('strateji karşılaştırma şeridi: 6 ön ayar, A/B oranı ve fark motorun Monte Carlo özetiyle aynı', pg.locator('.duel-chip').count() == 6 and pg.get_attribute('[data-preset=cluster_seeding]', 'aria-pressed') == 'true' and pg.inner_text('.duel-side.d-A .duel-v').strip() in pg.inner_text('.tiles'))
    pg.click('[data-act=duel]'); pg.wait_for_timeout(600); check('jüri düğmesi tek ağa döndürür (şerit gizlenir)', pg.locator('.net-panel').count() == 1 and not pg.is_visible('.duel'))
    pg.click('[data-act=duel]'); pg.wait_for_selector('.net-panel >> nth=1'); check('jüri düğmesi karşılaştırmayı açar', pg.is_visible('.duel'))
    pg.screenshot(path='/tmp/shots/dyn_compare.png')
    # 6) dışa aktarma: JSON içeriği
    with pg.expect_download() as d: pg.click('button:has-text("JSON")')
    data = json.load(open(d.value.path())); check('JSON tohum + uyarı + A/B', data.get('random_seed') == 7 and 'ampirik' in data.get('disclaimer', '') and 'A' in data and 'B' in data and data['A']['parameter_source']['kind'] == 'assumed')
    with pg.expect_download() as d2: pg.click('button:has-text("CSV")')
    csv = open(d2.value.path(), encoding='utf-8').read().strip().split('\n'); check('CSV satır sayısı = adım+2', len(csv) == 32, len(csv))
    # 7) sunum modu (sahte tam ekran sınıfı)
    pg.click('button:has-text("Sunum modu")'); pg.wait_for_timeout(700); check('sunum modu sınıfı', pg.evaluate("document.querySelector('.dyn').classList.contains('presenting')")); pg.screenshot(path='/tmp/shots/dyn_present.png')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    # 8) EN dil
    pg.evaluate("document.fullscreenElement && document.exitFullscreen()"); pg.click('.seg button:has-text("EN")'); pg.wait_for_timeout(1200); check('EN dili', 'simulation' in pg.inner_text('.dyn-top .banner').lower() and 'Spread over time' in pg.inner_text('.results')); pg.screenshot(path='/tmp/shots/dyn_en.png')
    # 9) tablo görünümü
    pg.click('.chart-tools .btn >> nth=0'); pg.wait_for_timeout(300); check('tablo görünümü', pg.locator('.results table.data').count() >= 1)
    # 10) dış ağ isteği yok
    ext = [u for u in reqs if not u.startswith(BASE) and not u.startswith('blob:') and not u.startswith('data:')]; check('dış ağ isteği yok', not ext, ext)
    check('konsolda hata/uyarı yok', not logs, logs)
    # 11) mobil görünüm
    mp = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2).new_page(); mp.goto(BASE + '/#/dynamics'); mp.wait_for_selector('.net-panel canvas'); mp.wait_for_timeout(2200); mp.screenshot(path='/tmp/shots/dyn_mobile.png', full_page=False)
    ov = mp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth"); check('mobilde yatay taşma yok', ov <= 1, ov)
    b.close()
print('\nSONUÇ:', 'HEPSİ GEÇTİ' if not fails else f'{len(fails)} BAŞARISIZ: {fails}'); sys.exit(1 if fails else 0)
