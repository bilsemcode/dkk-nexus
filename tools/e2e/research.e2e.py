# Araştırma Merkezi uçtan uca testi (gerçek Chrome). Sunucu: node tools/serve.js 8080
# Beklenen değerler sonuçlardan değil, test dosyasından openpyxl ile BAĞIMSIZ olarak okunur.
import sys, json, re, random, csv, io
from collections import Counter
import openpyxl
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:8080'; fails = []
def check(name, cond, extra=''):
    print(('OK   ' if cond else 'FAIL ') + name + (' — ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
def tr_pct(x): return f"{x*100:.1f}".replace('.', ',') + '%'

# bağımsız beklenen değerler (xlsx → satırlar)
wb = openpyxl.load_workbook('test-data/DKK_NEXUS_Panel_Test_Verisi.xlsx', read_only=True, data_only=True)
best = max(wb.worksheets, key=lambda ws: ws.max_row or 0); it = best.iter_rows(values_only=True); head = [str(x) for x in next(it)]
ix = {k: head.index(k) for k in ['participant_code', 'defender_count', 'public_defend', 'grade', 'order_no']}
rows = [r for r in it if r[ix['participant_code']]]
EXP_N = len(rows); EXP_P = len({r[ix['participant_code']] for r in rows})
cells = Counter(); ys = Counter()
for r in rows: cells[int(r[ix['defender_count']])] += 1; ys[int(r[ix['defender_count']])] += int(r[ix['public_defend']])
EXP_PROP = [ys[k] / cells[k] for k in range(5)]
G9 = sum(1 for r in rows if int(r[ix['grade']]) == 9); FIRST = sum(1 for r in rows if int(r[ix['order_no']]) <= 15)
print('beklenen:', EXP_N, EXP_P, [round(v, 4) for v in EXP_PROP], 'sınıf9=', G9, 'ilk yarı=', FIRST)

def make_csv(headers, bad=True):
    rnd = random.Random(7); out = io.StringIO(); w = csv.writer(out); w.writerow(headers)
    decs = ['support_aggressor', 'silent', 'private_support', 'report', 'public_defend']
    for p in range(1, 41):
        for s in range(30):
            k = s % 5; d = 'public_defend' if rnd.random() < 0.3 + 0.05 * k else rnd.choice(decs[:4])
            w.writerow([f'K{p:03d}', f'S{s:02d}', k, d])
    if bad: w.writerow(['K001', 'S99', 7, 'silent']); w.writerow(['K002', 'S01', 1, 'silent'])   # geçersiz koşul + yinelenen
    return out.getvalue()

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 950}, accept_downloads=True); pg = ctx.new_page(); logs = []; reqs = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: logs.append('pageerror: ' + str(e)))
    pg.on('request', lambda r: reqs.append(r.url))
    pg.goto(BASE + '/#/research'); pg.wait_for_selector('.status'); pg.wait_for_timeout(900)
    # 1) ilk açılış tamamen boş
    st = pg.inner_text('.status'); nums = [x.strip() for x in pg.locator('.stat-v').all_inner_texts()]
    check('ilk açılış sayaçları 0/0/0', nums == ['0', '0', '0'], nums)
    check('etiketler: Katılımcı sayısı / Karar sayısı / Tamamlanan oturum', all(k in st for k in ['Katılımcı sayısı', 'Karar sayısı', 'Tamamlanan oturum']))
    check('Yüklenen veri seti: Yok', 'Yüklenen veri seti: Yok' in st, st); check('Analiz durumu: Veri bekleniyor', 'Analiz durumu: Veri bekleniyor' in st, st)
    check('üst çip: veri seti yok', 'Yok' in pg.inner_text('.chip.dataset'))
    check('test verisi otomatik yüklenmedi (istek yok)', not any('test-data' in u for u in reqs), [u for u in reqs if 'test-data' in u])
    check('grafik/sonuç alanı yok (profesyonel boş durum)', pg.locator('.rgrid').count() == 0 and pg.locator('.pre-card').count() == 6)
    check('gizlilik notu görünür', all(x in pg.inner_text('.privacy') for x in ['tarayıcıda saklanır', 'Google Sheets']))
    # 2) boş şablonlar
    with pg.expect_download() as d: pg.click('button:has-text("CSV şablonu indir")')
    txt = open(d.value.path(), encoding='utf-8').read(); check('CSV şablonu başlıkları', txt.startswith('participant_code,scenario_id,defender_count'), txt[:60])
    with pg.expect_download() as d: pg.click('button:has-text("JSON şablonu indir")')
    check('JSON şablonu geçerli', 'rows' in json.load(open(d.value.path(), encoding='utf-8')))
    # 3) test verisini açıkça yükle
    pg.click('[data-fid=test]'); pg.wait_for_selector('.st-done', timeout=30000); pg.wait_for_selector('.rgrid svg', timeout=10000); pg.wait_for_timeout(800)
    nums = [x.replace('.', '').strip() for x in pg.locator('.stat-v').all_inner_texts()]
    check('sayaçlar xlsx ile aynı (katılımcı/karar/oturum)', nums == [str(EXP_P), str(EXP_N), str(EXP_P)], nums)
    check('Test modu rozeti', pg.locator('.status .badge.test').count() == 1)
    pg.wait_for_selector('.kpi-band'); kp = pg.inner_text('.kpi-band')
    check('gösterge paneli: 5 kart, test etiketi, kritik geçiş durumu ve veri kalitesi ilk ekranda', pg.locator('[data-kpi]').count() == 5 and pg.locator('.kpi-tag.test').count() == 1 and 'Kritik geçiş durumu' in kp and '0 silindi' in kp and re.search(r'(\d+) bayrak', kp) and sum(int(x) for x in re.findall(r'(\d+) (?:hata|uyarı|inceleme)', kp)) == int(re.search(r'(\d+) bayrak', kp).group(1)) and pg.evaluate("document.querySelector('.kpi-band').getBoundingClientRect().top < 900")); check('test banner', 'gerçek saha verisi değildir' in pg.inner_text('.banner.test').lower())
    check('üst çip Test modu', 'Test modu' in pg.inner_text('.chip.dataset'))
    check('grafik SVG sayısı ≥ 4', pg.locator('.rgrid .chart svg').count() >= 4, pg.locator('.rgrid .chart svg').count())
    # 4) doz–yanıt tablo görünümü, bağımsız oranlarla karşılaştır
    pg.locator('#rc-dose').locator('xpath=..').locator('button:has-text("Tablo görünümü")').click(); pg.wait_for_timeout(300)
    tab = pg.locator('#rc-dose').locator('xpath=..').inner_text()
    check('doz–yanıt oranları bağımsız hesapla aynı', all(tr_pct(v) in tab for v in EXP_PROP), (tab[:300], [tr_pct(v) for v in EXP_PROP]))
    check('bootstrap bandı tabloda', '(alt)' in tab and '(üst)' in tab)
    # 5) bütünlük kartı
    ig = pg.locator('#rc-int').locator('xpath=..').inner_text()
    check('kanal: hazırlanmış/test', 'Hazırlanmış / test verisi' in ig); check('izin kapsamı bayrağı + test beklenir notu', 'İzin kapsamı' in ig and 'beklenir' in ig, ig[:400]); check('silinen kayıt 0', 'Silinen kayıt: 0' in ig)
    check('saha verisi yok uyarısı', 'Henüz doğrulanmış saha verisi bulunmamaktadır' in ig)
    mf = pg.locator('#rc-rep').locator('xpath=..').inner_text(); check('SHA-256 künyesi 64 hex', re.search(r'\b[0-9a-f]{64}\b', mf) is not None, mf[:200])
    # 6) filtreler
    pg.click('[data-fid="f-grade-9"]'); pg.wait_for_function(f"document.querySelector('.filters .note-s').innerText.includes('{G9:,}'.replace(',', '.'))", timeout=15000)
    check('sınıf 9 filtresi karar sayısı', f"{G9:,}".replace(',', '.') in pg.inner_text('.filters .note-s'), pg.inner_text('.filters .note-s'))
    pg.click('[data-fid="f-half-first"]'); pg.wait_for_timeout(1500)
    g9first = sum(1 for r in rows if int(r[ix['grade']]) == 9 and int(r[ix['order_no']]) <= 15)
    check('sınıf 9 + ilk yarı', f"{g9first:,}".replace(',', '.') in pg.inner_text('.filters .note-s'), pg.inner_text('.filters .note-s'))
    check('filtre sonrası grafikler yeniden çizildi', pg.locator('.rgrid .chart svg').count() >= 4)
    check('üst sayaçlar tam veri (filtreden bağımsız)', pg.locator('.stat-v').first.inner_text().strip() == str(EXP_P))
    pg.click('[data-fid="f-clear"]'); pg.wait_for_function(f"document.querySelector('.filters .note-s').innerText.includes('{EXP_N:,}'.replace(',', '.'))", timeout=15000); check('filtreler temizlendi', True)
    pg.click('[data-fid="f-grade-9"]'); pg.wait_for_timeout(1200); pg.click('[data-fid="f-optionGroup-G1"]'); pg.wait_for_timeout(1200)   # odak sürekliliği
    check('klavye odağı filtre düğmesinde korunur', pg.evaluate("document.activeElement.getAttribute('data-fid')") == 'f-optionGroup-G1')
    pg.click('[data-fid="f-clear"]'); pg.wait_for_timeout(1200)
    # 7) dışa aktarım
    with pg.expect_download() as d: pg.click('button:has-text("JSON (tüm sonuçlar")')
    js = json.load(open(d.value.path(), encoding='utf-8'))
    check('JSON dışa aktarım: test modu + 7200 + künye', js['dataset']['test_mode'] is True and js['dataset']['rows_analyzed'] == EXP_N and len(js['manifest']['sha256']) == 64 and js['dataset']['channel'] == 'prepared_demo' and js['field_data_warning'], list(js)[:8])
    check('JSON koşul tablosu bağımsız oranlarla aynı', all(abs(js['condition_table'][k]['p'] - EXP_PROP[k]) < 1e-12 for k in range(5)))
    with pg.expect_download() as d: pg.click('button:has-text("CSV (koşul tablosu)")')
    lines = open(d.value.path(), encoding='utf-8').read().strip().split('\n'); check('CSV 5 satır + başlık', len(lines) == 6, len(lines))
    # 8) Dynamics kalibrasyon yolu (veri seti modüller arası korunur)
    pg.click('.nav-item:has-text("Dinamikler")'); pg.wait_for_selector('.net-panel canvas'); pg.wait_for_timeout(1500)
    check('Dynamics çipi test modu', 'Test modu' in pg.inner_text('.chip.dataset'))
    cal = pg.locator('label:has-text("Yüklenen veriden kalibre et") input'); check('kalibrasyon seçeneği açık', cal.count() == 1)
    cal.check(); pg.wait_for_timeout(2500); check('kalibre rozet: test verisi (bulgu değil)', 'test verisinden kalibre' in pg.inner_text('.src-badge'), pg.inner_text('.src-badge'))
    pg.click('.nav-item:has-text("Araştırma")'); pg.wait_for_selector('.st-done'); check('geri dönünce veri seti korunur', pg.locator('.stat-v').first.inner_text().strip() == str(EXP_P))
    # 9) veri setini kaldır → boş
    pg.click('[data-fid=a-remove]'); pg.click('[data-fid=cf-yes]'); pg.wait_for_selector('.drop'); nums = [x.strip() for x in pg.locator('.stat-v').all_inner_texts()]
    check('kaldırınca sayaçlar yeniden 0', nums == ['0', '0', '0'], nums); check('Yok + Veri bekleniyor', 'Yüklenen veri seti: Yok' in pg.inner_text('.status') and 'Veri bekleniyor' in pg.inner_text('.status'))
    pg.click('.nav-item:has-text("Dinamikler")'); pg.wait_for_selector('.net-panel canvas'); pg.wait_for_timeout(800)
    check('Dynamics kalibrasyon kapandı, varsayımsal', 'varsayımsal' in pg.inner_text('.src-badge') and pg.locator('label:has-text("Yüklenen veriden kalibre et") input').count() == 0)
    pg.click('.nav-item:has-text("Araştırma")'); pg.wait_for_selector('.drop')
    # 10) eşlenemeyen sütunlar: elle eşleme + geçersiz/yinelenen kayıtlar silinmez
    pg.set_input_files('input[type=file][accept^=".xlsx"]', files=[{'name': 'benim.csv', 'mimeType': 'text/csv', 'buffer': make_csv(['alan_a', 'alan_b', 'alan_c', 'alan_d']).encode()}])
    pg.wait_for_selector('.dp', timeout=15000); pg.wait_for_timeout(500)
    check('eşleme gerekli durumu + zorunlu sütun hatası', 'Sütun eşlemesi gerekli' in pg.inner_text('.status') and pg.locator('.banner.err').count() >= 1)
    check('sayaçlar hâlâ 0 (analiz çalışmadı)', [x.strip() for x in pg.locator('.stat-v').all_inner_texts()] == ['0', '0', '0'])
    for key, col in [('participant_code', 0), ('scenario_id', 1), ('defender_count', 2), ('decision', 3)]:
        pg.select_option(f'[data-fid="map-{key}"]', str(col)); pg.wait_for_timeout(250)
    pg.wait_for_selector('.st-done', timeout=30000); pg.wait_for_selector('.rgrid svg', timeout=10000)
    nums = [x.replace('.', '').strip() for x in pg.locator('.stat-v').all_inner_texts()]
    check('elle eşleme sonrası 40/1200/40', nums == ['40', '1200', '40'], nums)
    pg.reload(); pg.wait_for_selector('.st-done', timeout=30000)
    check('yenilemede dosya ve elle eşleme korunur', [x.replace('.', '').strip() for x in pg.locator('.stat-v').all_inner_texts()] == nums)
    pg.click('[data-fid=a-remove]'); pg.click('.confirm button:last-child'); check('vazgeçince veri korunur', pg.locator('.st-done').count() > 0)
    check('2 kayıt ayrı tutuldu (silinmedi)', '2 kayıt analiz dışında tutuldu' in pg.inner_text('.status'), pg.inner_text('.status'))
    (pg.locator('summary:has-text("Veri ve eşleme")').click() if not pg.evaluate("document.querySelector('.dp').open") else None); pg.wait_for_timeout(300); dp = pg.inner_text('.dp')
    check('ayrı tutulan kayıt nedenleri listelenir', 'defender_count' in dp and 'yinelenen' in dp, dp[-500:])
    ig = pg.locator('#rc-int').locator('xpath=..').inner_text(); check('kanal Doğrulanmamış', 'Doğrulanmamış' in ig, ig[:200]); check('Kanal etiketi var, yinelenen bant yok', pg.inner_text('.kpi-tag') == 'Doğrulanmamış' and pg.locator('.banners .banner').count() == 0)
    # 11) saha beyanı etiketsiz veriyi saha verisi yapmaz
    pg.locator('summary:has-text("Analiz ayarları")').click(); pg.check('[data-fid=pv-verified]'); pg.wait_for_selector('.st-done', timeout=20000); pg.wait_for_timeout(600)
    check('beyan tek başına real_field yapmaz (etiket uyarısı)', 'data_origin' in pg.inner_text('.pv') and 'Doğrulanmamış' in pg.locator('#rc-int').locator('xpath=..').inner_text())
    # 12) ayar: bootstrap B ve tohum künyeye yansır
    pg.select_option('[data-fid=set-B]', '500'); pg.fill('[data-fid=set-seed]', '99'); pg.click('[data-fid=set-apply]'); pg.wait_for_selector('.st-done', timeout=20000); pg.wait_for_timeout(1200)
    mf = pg.locator('#rc-rep').locator('xpath=..').inner_text(); check('künyede tohum 99 ve B 500', '99' in mf and '500' in mf, mf[-300:])
    # 13) EN dili
    pg.click('.seg button:has-text("EN")'); pg.wait_for_timeout(1200); stt = pg.inner_text('.status')
    check('EN: Participants/Decisions/Completed sessions', all(k in stt for k in ['Participants', 'Decisions', 'Completed sessions']), stt)
    check('EN: grafik düğmesi çevrildi (ham anahtar yok)', re.search(r'\b(res|chart)\.[a-zA-Z]', pg.inner_text('.res')) is None)
    # 14) yeni analiz → sıfırla; EN boş durum
    pg.click('[data-fid=a-new]'); pg.click('[data-fid=cf-yes]'); pg.wait_for_selector('.drop'); stt = pg.inner_text('.status'); check('EN boş durum: Loaded dataset: None / Waiting for data', 'Loaded dataset: None' in stt and 'Waiting for data' in stt, stt)
    pg.click('.seg button:has-text("TR")'); pg.wait_for_timeout(800)
    # 15) sürükle-bırak
    pg.evaluate("""(txt) => { const dt = new DataTransfer(); dt.items.add(new File([txt], 'surukle.csv', {type: 'text/csv'})); document.querySelector('.res').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); }""", make_csv(['participant_code', 'scenario_id', 'defender_count', 'decision'], bad=False))
    pg.wait_for_selector('.st-done', timeout=30000); nums = [x.replace('.', '').strip() for x in pg.locator('.stat-v').all_inner_texts()]
    check('sürükle-bırak otomatik eşleme + analiz (40/1200)', nums[:2] == ['40', '1200'], nums)
    check('otomatik eşleme: eşleme panelinde “otomatik” etiketi', pg.locator('.dp .conf:has-text("otomatik")').count() >= 4 or (pg.locator('summary:has-text("Veri ve eşleme")').click() or True) and pg.locator('.dp .conf:has-text("otomatik")').count() >= 4)
    # 16) mobil
    mp = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2).new_page(); mp.goto(BASE + '/#/research'); mp.wait_for_selector('.drop'); mp.wait_for_timeout(600)
    ov = mp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth"); check('mobil boş durumda yatay taşma yok', ov <= 1, ov); mp.screenshot(path='/tmp/shots/res-mobile-empty.png', full_page=True)
    mp.click('[data-fid=test]'); mp.wait_for_selector('.st-done', timeout=30000); mp.wait_for_selector('.rgrid svg'); mp.wait_for_timeout(1200)
    ov = mp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth"); check('mobil dolu durumda yatay taşma yok', ov <= 1, ov); mp.screenshot(path='/tmp/shots/res-mobile-loaded.png', full_page=True)
    # 17) ağ ve konsol
    ext = [u for u in reqs if not u.startswith(BASE) and not u.startswith('blob:') and not u.startswith('data:')]; check('dış ağ isteği yok', not ext, ext)
    check('konsolda hata/uyarı yok', not logs, logs)
    b.close()
print('\nSONUÇ:', 'HEPSİ GEÇTİ' if not fails else f'{len(fails)} BAŞARISIZ: {fails}'); sys.exit(1 if fails else 0)
