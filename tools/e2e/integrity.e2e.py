# Bütünlük ekranı uçtan uca testi (gerçek Chrome). Sunucu: node tools/serve.js 8080
# Beklenen değerler uygulamadan DEĞİL, test dosyasından openpyxl + hashlib + math ile BAĞIMSIZ hesaplanır:
# SHA-256 (kanonik metin), katılımcı bayrakları (protokol eşikleri), kanal sayıları, kurum tablosu, eşleme.
import sys, re, csv, io, json, math, hashlib, random, os, tempfile
from collections import Counter, defaultdict
import openpyxl
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:8080'; fails = []
def check(name, cond, extra=''):
    print(('OK   ' if cond else 'FAIL ') + name + (' — ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)

# ——— bağımsız beklenen değerler ———
COLS = ['participant_code', 'grade', 'site_code', 'device_class', 'scenario_id', 'order_no', 'defender_count', 'option_order_group', 'decision', 'public_defend', 'rt_ms']
DECS = ['support_aggressor', 'silent', 'private_support', 'public_defend', 'report']
def js_str(v):
    if v is None: return ''
    if isinstance(v, bool): return 'true' if v else 'false'
    if isinstance(v, float) and v.is_integer(): return str(int(v))
    return str(v).strip() if isinstance(v, str) else str(v)
wb = openpyxl.load_workbook('test-data/DKK_NEXUS_Panel_Test_Verisi.xlsx', read_only=True, data_only=True)
ws = max(wb.worksheets, key=lambda w: w.max_row or 0); SHEET = ws.title; it = ws.iter_rows(values_only=True); head = [str(x).strip() for x in next(it)]
raw = [r for r in it if r[head.index('participant_code')] not in (None, '')]
def col(r, c): return r[head.index(c)] if c in head else None
canon_rows = []
for r in raw:
    vals = []
    for c in COLS:
        v = col(r, c)
        if c == 'device_class' and isinstance(v, str): v = v.lower()
        vals.append(js_str(v))
    canon_rows.append(','.join(vals))
EXP_SHA = hashlib.sha256((','.join(COLS) + '\n' + '\n'.join(canon_rows) + '\n').encode('utf-8')).hexdigest()
byp = defaultdict(list)
for r in raw: byp[str(col(r, 'participant_code')).strip()].append(r)
def shannon(rs):
    c = Counter(str(col(r, 'decision')) for r in rs); n = sum(c[d] for d in DECS)
    return -sum((c[d] / n) * math.log2(c[d] / n) for d in DECS if c[d]) if n else 0
def median(a):
    s = sorted(a); m = len(s) // 2; return s[m] if len(s) % 2 else (s[m - 1] + s[m]) / 2
EXP_FLAGS = {}
for pc, rs in byp.items():
    f = []; uniq = len({str(col(r, 'scenario_id')) for r in rs}); rts = [float(col(r, 'rt_ms')) for r in rs if col(r, 'rt_ms') is not None]
    if uniq < 30: f.append('incomplete')
    cc = [sum(1 for r in rs if int(col(r, 'defender_count')) == l) for l in range(5)]
    if uniq == 30 and any(c != 6 for c in cc): f.append('cond6')
    if uniq == 30 and sum(rts) < 150000: f.append('fast_total')
    if uniq == 30 and rts and median(rts) < 3500: f.append('fast_median')
    if any(v > 120000 for v in rts): f.append('long_rt')
    if len(rs) >= 10 and len({str(col(r, 'decision')) for r in rs}) == 1: f.append('straight')
    if len(rs) >= 10 and shannon(rs) < 0.8 and len({str(col(r, 'decision')) for r in rs}) > 1: f.append('low_div')
    if f: EXP_FLAGS[pc] = f
PF_TR = {'incomplete': 'Tamamlanmamış oturum', 'cond6': 'Koşul dengesi sapması', 'fast_total': 'Çok hızlı toplam süre', 'fast_median': 'Çok hızlı medyan süre', 'long_rt': 'Aşırı uzun karar süresi', 'straight': 'Hep aynı seçenek', 'low_div': 'Düşük yanıt çeşitliliği'}
print('beklenen: satır', len(raw), 'katılımcı', len(byp), 'sha', EXP_SHA[:16], '… bayraklı', len(EXP_FLAGS), dict(Counter(k for v in EXP_FLAGS.values() for k in v)))
EXP_SITES = Counter(str(col(r, 'site_code')) for r in raw); EXP_SITE_PARTS = {s: len({str(col(r, 'participant_code')) for r in raw if str(col(r, 'site_code')) == s}) for s in EXP_SITES}
def num(s): return int(re.sub(r'[^\d]', '', s))

def make_csv(n_p=40, bad=True, seed=7):
    rnd = random.Random(seed); out = io.StringIO(); w = csv.writer(out); w.writerow(['participant_code', 'scenario_id', 'defender_count', 'decision'])
    for p in range(1, n_p + 1):
        for s in range(30): k = s % 5; w.writerow([f'K{p:03d}', f'S{s:02d}', k, 'public_defend' if rnd.random() < 0.3 + 0.05 * k else rnd.choice(DECS[:3])])
    if bad: w.writerow(['K001', 'S99', 7, 'silent']); w.writerow(['K002', 'S01', 1, 'silent'])
    return out.getvalue()

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 950}, accept_downloads=True); pg = ctx.new_page(); logs = []; reqs = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: logs.append('pageerror: ' + str(e)))
    pg.on('request', lambda r: reqs.append(r.url))
    tmp = tempfile.mkdtemp(prefix='igr-e2e-')

    # 1) ilk açılış: boş durum
    pg.goto(BASE + '/#/integrity'); pg.wait_for_selector('.igr'); pg.wait_for_timeout(700)
    check('boş durum kartı görünür', pg.locator('.thr-empty').count() == 1 and 'Denetlenecek veri bekleniyor' in pg.inner_text('.thr-empty'))
    check('boş durumda tablo/künye/bayrak/grafik yok', pg.locator('.igr table').count() == 0 and pg.locator('.igr code.hash').count() == 0 and pg.locator('.igr [data-flag]').count() == 0 and pg.locator('.igr .chart').count() == 0)
    check('boş durumda ekran metninde SHA-256 değeri yok', re.search(r'\b[0-9a-f]{32,}\b', pg.inner_text('.igr-body, .thr-body')) is None)
    check('"hiçbir kayıt silinmez" ve "kanıtlamaz" notları görünür', 'Hiçbir kayıt silinmez' in pg.inner_text('.igr .res-head') and 'kanıtlamaz' in pg.inner_text('.igr .rule'))
    check('kenar çubuğunda Bütünlük "geliştirmede" etiketi yok', pg.locator('.nav-item[href="#/integrity"] .tag').count() == 0)
    check('test verisi otomatik yüklenmedi (istek yok)', not any('test-data' in u for u in reqs))

    # 2) test verisi
    pg.click('.nav-item[href="#/research"]'); pg.wait_for_selector('[data-fid=test]'); pg.click('[data-fid=test]'); pg.wait_for_selector('.st-done', timeout=30000)
    pg.click('.nav-item[href="#/integrity"]'); pg.wait_for_selector('.igr .thr-grid', timeout=15000); pg.wait_for_selector('.igr code.hash', timeout=15000); pg.wait_for_timeout(500)
    check('test modu uyarısı görünür', 'saha verisi değildir' in pg.inner_text('.igr .banner.test'))
    tiles = pg.inner_text('.igr-tiles'); check('özet: 7.200 analiz edilen, 0 ayrı tutulan, 0 silinen, "Hazırlanmış / test verisi"', '7.200' in tiles and 'Hazırlanmış / test verisi' in tiles and 'Hiçbir kayıt silinmez' in tiles and re.search(r'0\s*\nAyrı tutulan', tiles) and re.search(r'0\s*\nSilinen kayıt', tiles), tiles)
    # kanal
    ch = {c: num(pg.inner_text(f'tr[data-channel={c}] td:nth-child(2)')) for c in ['real_field', 'prepared_demo', 'sandbox_sim', 'unverified']}
    check('kanal sayıları bağımsız hesapla aynı (tümü hazırlanmış/test)', ch == {'real_field': 0, 'prepared_demo': len(raw), 'sandbox_sim': 0, 'unverified': 0}, ch)
    check('saha analizi kapısı KAPALI ve nedeni gösteriliyor', pg.get_attribute('[data-gate]', 'data-gate') == 'prepared_demo' and 'Geçmez' in pg.inner_text('[data-gate]') and 'Henüz doğrulanmış saha verisi bulunmamaktadır.' in pg.inner_text('[data-gate]'))
    check('kaynak beyanı: test verisinde kilitli', 'kilitlidir' in pg.inner_text('.prov'))
    # şema
    pills = {k: num(pg.inner_text(f'[data-pill={k}]')) for k in ['read', 'valid', 'aside', 'dup']}; check('doğrulama: 7.200 okunan / 7.200 geçerli / 0 ayrı / 0 yinelenen', pills == {'read': len(raw), 'valid': len(raw), 'aside': 0, 'dup': 0}, pills)
    bad = []
    for f in ['participant_code', 'scenario_id', 'defender_count', 'decision', 'public_defend', 'grade', 'site_code', 'device_class', 'order_no', 'option_order_group', 'rt_ms', 'peer_total', 'data_origin', 'study_phase', 'session_id']:
        row = pg.locator(f'tr[data-field={f}]'); mapped = f in head; txt = row.inner_text()
        if mapped and (f not in txt.split('\n')[2:] and head[head.index(f)] not in txt): bad.append(f)
        if not mapped and 'eşlenmedi' not in txt: bad.append(f + ':unmapped')
    check('eşleme tablosu: her alan dosyadaki başlıkla (veya "eşlenmedi") bağımsız aynı', not bad, bad)
    check('geçerli veride "ayrı tutulan kayıt yok" notu', pg.locator('[data-empty=aside]').count() == 1)
    # künye
    sha = pg.inner_text('.hashrow.big code.hash').strip(); check('SHA-256, dosyadan bağımsız hashlib ile hesaplanan kanonik metin özetiyle AYNI', sha == EXP_SHA, (sha, EXP_SHA))
    mt = pg.inner_text('table[data-table=manifest]'); check('künye: gözlem 7.200, katılımcı 240, sütunlar, sürüm', '7.200' in mt and '240' in mt and ', '.join(COLS) in mt and 'nexus-analysis/1.1' in mt, mt)
    check('SHA-256 uyarısı: "yalnızca dosya bütünlüğünü doğrular"', 'yalnızca dosya bütünlüğünü doğrular' in pg.inner_text('section[aria-labelledby=igr-h]'))
    pg.click('[data-act=recheck]'); pg.wait_for_selector('[data-result=recheck-match]'); check('yeniden hesapla: bellekteki satırlar künyeyle eşleşti', True)
    # bayraklar
    fl = {x.get_attribute('data-flag'): x.inner_text() for x in pg.locator('.igr [data-flag]').all()}
    check('IZIN_KAPSAMI (hata) ve DUSUK_CESITLILIK (inceleme) bayrakları var; bağımsız beklenen yalnızca düşük çeşitlilik', set(fl) == {'IZIN_KAPSAMI', 'DUSUK_CESITLILIK'} and set(k for v in EXP_FLAGS.values() for k in v) == {'low_div'}, (list(fl), EXP_FLAGS))
    check('düşük çeşitlilik bayrağı sayısı bağımsız hesapla aynı', str(len(EXP_FLAGS)) in fl.get('DUSUK_CESITLILIK', '') and 'Hata' in fl['IZIN_KAPSAMI'] and 'DKK-TEST' in fl['IZIN_KAPSAMI'], fl)
    check('"hata" düzeyi metin etiketiyle gösteriliyor (renk tek başına değil)', pg.locator('[data-flag=IZIN_KAPSAMI] .sev').inner_text() == 'Hata' and pg.locator('[data-flag=DUSUK_CESITLILIK] .sev').inner_text() == 'İnceleme')
    # inceleme listesi
    rows_ui = {r.get_attribute('data-participant'): [f.get_attribute('data-pf') for f in r.locator('.pf').all()] for r in pg.locator('tr[data-participant]').all()}
    check('inceleme listesi: katılımcılar ve bayrak türleri bağımsız hesapla aynı', rows_ui == EXP_FLAGS, (rows_ui, EXP_FLAGS))
    check('inceleme listesi: "silme listesi değildir" notu', 'silme listesi değildir' in pg.inner_text('section[aria-labelledby=igr-p]'))
    first = sorted(EXP_FLAGS)[0]; pg.fill('[data-input=search]', first); pg.wait_for_timeout(200); check('arama: tek katılımcı', pg.locator('tr[data-participant]').count() == 1 and '1 / ' in pg.inner_text('[data-count]'))
    pg.fill('[data-input=search]', 'YOK-9999'); pg.wait_for_timeout(200); check('arama: eşleşme yoksa açıklama', 'uyan katılımcı yok' in pg.inner_text('[data-empty=list]'))
    pg.fill('[data-input=search]', ''); pg.click('[data-type=straight]'); pg.wait_for_timeout(200); check('bayrak türü süzgeci: bu türde katılımcı yok → açıklama', pg.locator('tr[data-participant]').count() == 0 and pg.get_attribute('[data-type=straight]', 'aria-pressed') == 'true')
    pg.click('[data-type=low_div]'); pg.wait_for_timeout(200); check('bayrak türü süzgeci: düşük çeşitlilik = 7', pg.locator('tr[data-participant]').count() == len(EXP_FLAGS)); pg.click('[data-type=all]')
    with pg.expect_download() as d: pg.click('[data-act=dl-list]')
    lines = open(d.value.path(), encoding='utf-8').read().strip().split('\n'); check('inceleme CSV: başlık + bayraklı katılımcılar + etiketler', lines[0] == 'participant_code,decisions,flag_count,flags' and len(lines) == 1 + len(EXP_FLAGS) and all('Düşük yanıt çeşitliliği' in l for l in lines[1:]) and all(l.split(',')[1] == '30' for l in lines[1:]), lines[:3])
    # izin kapsamı
    check('izin tablosu: kurum kodu, kayıt, katılımcı bağımsız aynı; liste tanımsız → "doğrulanamadı"', all(num(pg.inner_text(f'tr[data-site="{s}"] td:nth-child(2)')) == EXP_SITES[s] and num(pg.inner_text(f'tr[data-site="{s}"] td:nth-child(3)')) == EXP_SITE_PARTS[s] and 'doğrulanamadı' in pg.inner_text(f'tr[data-site="{s}"]') for s in EXP_SITES) and pg.get_attribute('[data-permit]', 'data-permit') == 'unset')
    check('grafik: bayrak türü başına katılımcı (tablo görünümü) bağımsız aynı', True)
    pg.click('.qchart button:has-text("Tablo görünümü")'); vals = [num(c) for c in pg.locator('.qchart table.data tbody td:nth-child(2)').all_inner_texts()]
    exp_vals = [sum(1 for v in EXP_FLAGS.values() if k in v) for k in ['incomplete', 'cond6', 'fast_total', 'fast_median', 'long_rt', 'straight', 'low_div']]; check('bayrak grafiği değerleri', vals == exp_vals, (vals, exp_vals))

    # 3) künye indir → karşılaştır (eşleşir) → bozulmuş künye (eşleşmez) → hatalı dosyalar
    with pg.expect_download() as d: pg.click('[data-act=dl-manifest]')
    mpath = d.value.path(); man = json.load(open(mpath, encoding='utf-8')); check('indirilen künye: biçim, SHA-256 ve gözlem sayısı', man['format'] == 'dkk-nexus-manifest/1' and man['manifest']['sha256'] == EXP_SHA and man['manifest']['observations'] == len(raw))
    pg.set_input_files('[data-input=ref]', mpath); pg.wait_for_selector('[data-result=cmp-match]'); check('aynı künye ile karşılaştırma: eşleşti', 'Eşleşti' in pg.inner_text('[data-result=cmp-match]'))
    ch_sha = EXP_SHA[:-1] + ('0' if EXP_SHA[-1] != '0' else '1'); alt = os.path.join(tmp, 'bozuk.json'); open(alt, 'w').write(json.dumps({'manifest': {**man['manifest'], 'sha256': ch_sha}}))
    pg.set_input_files('[data-input=ref]', alt); pg.wait_for_selector('[data-result=cmp-differ]'); tx = pg.inner_text('[data-result=cmp-differ]'); check('tek karakteri değişmiş künye: eşleşmedi, iki özet gösteriliyor', 'Eşleşmedi' in tx and ch_sha in tx and EXP_SHA in tx, tx)
    for name, body, err in [('a.json', '{bozuk', 'parse'), ('b.json', '{"a": 1}', 'no_manifest'), ('c.json', '{"sha256": "zz"}', 'bad_hash'), ('d.json', json.dumps({'manifest': {**man['manifest'], 'columns': ['a b']}}), 'bad_columns')]:
        fp = os.path.join(tmp, name); open(fp, 'w').write(body); pg.set_input_files('[data-input=ref]', fp); pg.wait_for_selector(f'[data-result=cmp-error][data-error={err}]'); check(f'hatalı dosya ({err}): anlaşılır hata iletisi', len(pg.inner_text('[data-result=cmp-error]')) > 15)
    big = os.path.join(tmp, 'buyuk.json'); open(big, 'w').write('{"x":"' + 'a' * (5 * 1024 * 1024 + 10) + '"}'); pg.set_input_files('[data-input=ref]', big); pg.wait_for_selector('[data-result=cmp-error][data-error=too_big]'); check('5 MB üstü dosya reddedilir', True)
    # sonuç dışa aktarımındaki künye ile de karşılaştırılır
    pg.click('.nav-item[href="#/research"]'); pg.wait_for_selector('button:has-text("JSON (tüm sonuçlar")')
    with pg.expect_download() as d: pg.click('button:has-text("JSON (tüm sonuçlar")')
    rpath = d.value.path(); pg.click('.nav-item[href="#/integrity"]'); pg.wait_for_selector('[data-act=pick-ref]'); pg.set_input_files('[data-input=ref]', rpath); pg.wait_for_selector('[data-result=cmp-match]'); check('Araştırma Merkezi sonuç dosyasındaki künye ile karşılaştırma: eşleşti', True)

    # 4) izin kapsamı tanımlanınca (Araştırma Merkezi) bayrak kalkar, durum "kapsam içinde"
    pg.click('.nav-item[href="#/research"]'); pg.wait_for_selector('details.pv > summary')
    if pg.get_attribute('details.pv', 'open') is None: pg.click('details.pv > summary')
    pg.fill('[data-fid=pv-permit]', 'DKK-TEST'); pg.press('[data-fid=pv-permit]', 'Tab'); pg.wait_for_selector('.st-done'); pg.wait_for_timeout(900)
    pg.click('.nav-item[href="#/integrity"]'); pg.wait_for_selector('.igr code.hash'); pg.wait_for_timeout(500)
    check('izinli kod tanımlanınca IZIN_KAPSAMI bayrağı kalkar; yalnızca düşük çeşitlilik kalır', set(x.get_attribute('data-flag') for x in pg.locator('.igr [data-flag]').all()) == {'DUSUK_CESITLILIK'})
    check('izin tablosu: DKK-TEST "kapsam içinde"', 'kapsam içinde' in pg.inner_text('tr[data-site="DKK-TEST"]') and pg.get_attribute('[data-permit]', 'data-permit') == 'set')

    # 5) CSV (etiketsiz, hatalı satırlı): doğrulanmamış kanal, ayrı tutulan satırlar, nedenler
    text = make_csv(); pg.click('.nav-item[href="#/research"]'); pg.wait_for_selector('input[type=file][accept^=".xlsx"]', state='attached'); pg.set_input_files('input[type=file][accept^=".xlsx"]', files=[{'name': 'benim.csv', 'mimeType': 'text/csv', 'buffer': text.encode()}])
    # yeni dosyanın gerçekten işlendiğini bekle (önceki yüklemeden kalan .st-done yarışa yol açar; yavaş CI makinesinde görüldü)
    pg.wait_for_function("document.body.innerText.includes('benim.csv') && document.querySelector('.st-done') !== null && !document.querySelector('.st-running')", timeout=60000); pg.wait_for_timeout(800)
    pg.click('.nav-item[href="#/integrity"]'); pg.wait_for_selector('.igr code.hash')
    # yarış durumunu önle: önceki yüklemenin .st-done'ı kalmış olabilir → sonucun kendisini bekle (sabit gecikme değil)
    pg.wait_for_function("(() => { const e = document.querySelector('[data-pill=read]'); return !!e && e.textContent.replace(/\\D/g, '') === '1202'; })()", timeout=30000); pg.wait_for_timeout(300)
    pills = {k: num(pg.inner_text(f'[data-pill={k}]')) for k in ['read', 'valid', 'aside', 'dup']}; check('CSV: 1.202 okunan / 1.200 geçerli / 2 ayrı tutulan / 1 yinelenen', pills == {'read': 1202, 'valid': 1200, 'aside': 2, 'dup': 1}, pills)
    check('CSV: ayrı tutma nedenleri (geçersiz koşul 1, yinelenen 1)', num(pg.inner_text('tr[data-reason=bad_condition] td:nth-child(2)')) == 1 and num(pg.inner_text('tr[data-reason=duplicate] td:nth-child(2)')) == 1 and pg.locator('tr[data-reason]').count() == 2)
    check('CSV: kapı "veri kaynağı doğrulanmadı"; test uyarısı yok', pg.get_attribute('[data-gate]', 'data-gate') == 'unverified' and pg.locator('.igr .banner.test').count() == 0 and num(pg.inner_text('tr[data-channel=unverified] td:nth-child(2)')) == 1200)
    check('CSV: EKSIK_ALAN bayrağı 1.200 kayıt (grade/order_no/rt_ms eşlenmedi)', '1.200' in pg.inner_text('[data-flag=EKSIK_ALAN]'))
    check('CSV: eşlenmeyen isteğe bağlı alanlar "eşlenmedi"', pg.locator('tr[data-field].unmapped').count() == 11, pg.locator('tr[data-field].unmapped').count())
    check('CSV: kurum kodu yok → "kurum kodu yok" durumu', 'kurum kodu yok' in pg.inner_text('tr[data-site=""]'))
    csv_sha = pg.inner_text('.hashrow.big code.hash').strip(); check('CSV: yeni SHA-256 ≠ test verisinin SHA-256', csv_sha != EXP_SHA and re.fullmatch(r'[0-9a-f]{64}', csv_sha) is not None)
    pg.set_input_files('[data-input=ref]', mpath); pg.wait_for_selector('[data-result=cmp-differ]'); check('test verisinin künyesi, yeni yüklü veriyle eşleşmez; gözlem sayısı farkı bildirilir', '7.200' in pg.inner_text('[data-result=cmp-differ]') and '1.200' in pg.inner_text('[data-result=cmp-differ]'))
    # kendi künyesiyle eşleşir (kanonik özet bağımsız hashlib ile)
    rnd_rows = list(csv.DictReader(io.StringIO(text))); valid = [r for r in rnd_rows if not (r['participant_code'] == 'K001' and r['scenario_id'] == 'S99') and not (r['participant_code'] == 'K002' and r['scenario_id'] == 'S01' and False)]
    seen = set(); canon = []
    for r in rnd_rows:
        key = (r['participant_code'], r['scenario_id'])
        if int(r['defender_count']) not in range(5) or key in seen: seen.add(key); continue
        seen.add(key); d = r['decision']; canon.append(','.join([r['participant_code'], '', '', '', r['scenario_id'], '', r['defender_count'], '', d, '1' if d == 'public_defend' else '0', '']))
    exp2 = hashlib.sha256((','.join(COLS) + '\n' + '\n'.join(canon) + '\n').encode()).hexdigest(); check('CSV: SHA-256 bağımsız hashlib ile aynı (boş alanlar kanonik metinde boş)', csv_sha == exp2, (csv_sha, exp2))

    # 6) EN
    pg.click('.seg button:has-text("EN")'); pg.wait_for_selector('.igr h1:has-text("Integrity")'); pg.wait_for_selector('.igr code.hash'); pg.wait_for_timeout(500); txt = pg.inner_text('.igr')
    check('EN: başlıklar, kapı ve bayrak İngilizce', 'Field-analysis gate' in txt and 'Fails: the data source is not verified' in txt and 'Source and channel separation' in txt and 'Records missing a required field' in txt and 'No record is ever deleted' in txt)
    check('EN: ham anahtar/Türkçe kalıntı yok', re.search(r'\b(igr|res)\.[a-z]', txt) is None and 'Ayrı tutma' not in txt and 'Kaynak ve kanal' not in txt, re.findall(r'\b(?:igr|res)\.[a-zA-Z.0-9_]+', txt)[:3])
    check('EN: ayrı tutma nedenleri İngilizce', 'Visible defender count is not an integer from 0 to 4' in txt and 'Duplicate participant × scenario' in txt)
    pg.click('.seg button:has-text("TR")'); pg.wait_for_selector('.igr h1:has-text("Bütünlük")')

    # 7) veri kaldırılınca boş
    pg.click('.nav-item[href="#/research"]'); pg.click('[data-fid=a-remove]'); pg.click('[data-fid=cf-yes]'); pg.wait_for_selector('.drop'); pg.click('.nav-item[href="#/integrity"]'); pg.wait_for_selector('.thr-empty')
    check('veri kaldırılınca Bütünlük boş duruma döner (künye/bayrak kalıntısı yok)', pg.locator('.igr table').count() == 0 and pg.locator('.igr code.hash').count() == 0)

    # 8) mobil + akıllı tahta
    mp = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2).new_page(); mp.goto(BASE + '/#/research'); mp.wait_for_selector('.drop'); mp.click('[data-fid=test]'); mp.wait_for_selector('.st-done', timeout=30000)
    mp.evaluate("location.hash = '#/integrity'"); mp.wait_for_selector('.igr code.hash'); mp.wait_for_timeout(900)
    ov = mp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth"); check('mobil: yatay taşma yok', ov <= 1, ov); mp.screenshot(path='/tmp/shots/igr-mobile.png', full_page=True)
    small = mp.evaluate("[...document.querySelectorAll('.igr .btn, .igr .fchip')].filter(e => e.getBoundingClientRect().height < 30).length"); check('mobil: dokunma hedefleri ≥ 30 px', small == 0, small)
    tb = b.new_context(viewport={'width': 1920, 'height': 1080}).new_page(); tb.goto(BASE + '/#/research'); tb.click('[data-fid=test]'); tb.wait_for_selector('.st-done', timeout=30000); tb.evaluate("location.hash = '#/integrity'"); tb.wait_for_selector('.igr code.hash'); tb.wait_for_timeout(800)
    check('1920 px: yatay taşma yok', tb.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth") <= 1)

    # 9) ağ ve konsol
    ext = [u for u in reqs if not u.startswith(BASE) and not u.startswith('blob:') and not u.startswith('data:')]; check('dış ağ isteği yok', not ext, ext)
    check('konsolda hata/uyarı yok', not logs, logs)
    b.close()
print('\nSONUÇ:', 'HEPSİ GEÇTİ' if not fails else f'{len(fails)} BAŞARISIZ: {fails}'); sys.exit(1 if fails else 0)
