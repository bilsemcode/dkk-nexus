# ReproLab ekranı uçtan uca testi (gerçek Chrome). Sunucu: node tools/serve.js 8080
# Ekrandaki her sayı uygulamanın motoruyla DEĞİL, test dosyasından openpyxl + numpy/scipy ile BAĞIMSIZ hesaplanır
# (Mulberry32'nin birebir Python karşılığı dahil: bootstrap, tohum, B ızgarası ve bölünmüş-yarı uygulamayla aynı çekimleri kullanır).
# Doğrulama paketi uygulamadan indirilir, İÇİNDEKİ Python betiği gerçekten çalıştırılır ve raporu geri yüklenir.
import sys, os, re, io, json, math, hashlib, zipfile, subprocess, tempfile
from collections import Counter, defaultdict
import numpy as np
import openpyxl
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import indep_repro as I
BASE = 'http://127.0.0.1:8080'; fails = []
def check(name, cond, extra=''):
    print(('OK   ' if cond else 'FAIL ') + name + (' — ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
def fnum(s):
    s = s.replace('−', '-').replace(' ', '').strip()
    if re.fullmatch(r'-?\d{1,3}(\.\d{3})+', s): s = s.replace('.', '')
    return float(s.replace(',', '.'))
def nums(text): return [fnum(x) for x in re.findall(r'[−-]?\d+(?:[.,]\d+)?(?:\.\d{3})*', text)]
def close(a, b, tol): return abs(a - b) <= tol

# ——— bağımsız veri ———
COLS = ['participant_code', 'grade', 'site_code', 'device_class', 'scenario_id', 'order_no', 'defender_count', 'option_order_group', 'decision', 'public_defend', 'rt_ms']
DECS = ['support_aggressor', 'silent', 'private_support', 'public_defend', 'report']
def js_str(v):
    if v is None: return ''
    if isinstance(v, bool): return 'true' if v else 'false'
    if isinstance(v, float) and v.is_integer(): return str(int(v))
    return str(v).strip() if isinstance(v, str) else str(v)
wb = openpyxl.load_workbook('test-data/DKK_NEXUS_Panel_Test_Verisi.xlsx', read_only=True, data_only=True)
ws = max(wb.worksheets, key=lambda w: w.max_row or 0); it = ws.iter_rows(values_only=True); head = [str(x).strip() for x in next(it)]
raw = [r for r in it if r[head.index('participant_code')] not in (None, '')]
def col(r, c): return r[head.index(c)] if c in head else None
canon = [','.join(js_str(str(col(r, c)).lower() if c == 'device_class' and isinstance(col(r, c), str) else col(r, c)) for c in COLS) for r in raw]
EXP_SHA = hashlib.sha256((','.join(COLS) + '\n' + '\n'.join(canon) + '\n').encode('utf-8')).hexdigest()
PC = [str(col(r, 'participant_code')).strip() for r in raw]; LV = [int(col(r, 'defender_count')) for r in raw]; Y = [int(col(r, 'public_defend')) for r in raw]
GRADE = np.array([int(col(r, 'grade')) for r in raw]); OPT = np.array([str(col(r, 'option_order_group')) for r in raw]); ORD = np.array([int(col(r, 'order_no')) for r in raw]); RT = np.array([float(col(r, 'rt_ms')) for r in raw])
D = I.Data(PC, LV, Y)
byp = defaultdict(list)
for r in raw: byp[str(col(r, 'participant_code')).strip()].append(r)
def shannon(rs):
    c = Counter(str(col(r, 'decision')) for r in rs); n = sum(c[d] for d in DECS); return -sum((c[d] / n) * math.log2(c[d] / n) for d in DECS if c[d]) if n else 0
def median(a): s = sorted(a); m = len(s) // 2; return s[m] if len(s) % 2 else (s[m - 1] + s[m]) / 2
FLAGS = {}
for pc, rs in byp.items():
    f = []; uniq = len({str(col(r, 'scenario_id')) for r in rs}); rts = [float(col(r, 'rt_ms')) for r in rs if col(r, 'rt_ms') is not None]; cc = [sum(1 for r in rs if int(col(r, 'defender_count')) == l) for l in range(5)]
    if uniq < 30: f.append('incomplete')
    if uniq == 30 and any(c != 6 for c in cc): f.append('cond6')
    if uniq == 30 and sum(rts) < 150000: f.append('fast_total')
    if uniq == 30 and rts and median(rts) < 3500: f.append('fast_median')
    if any(v > 120000 for v in rts): f.append('long_rt')
    if len(rs) >= 10 and len({str(col(r, 'decision')) for r in rs}) == 1: f.append('straight')
    if len(rs) >= 10 and shannon(rs) < 0.8 and len({str(col(r, 'decision')) for r in rs}) > 1: f.append('low_div')
    if f: FLAGS[pc] = f
PCARR = np.array(PC)
KIND_TR = {'monotone_logit_linear': 'Doğrusal artış', 'no_effect': 'Etki saptanmadı', 'reverse_effect': 'Ters yönlü etki', 'nonlinear_supported': 'Doğrusal olmayan', 'insufficient_data': 'Veri yetersiz'}

def scenarios_expected(mask_scope=None):
    """uygulamanın senaryo planının bağımsız karşılığı: {anahtar: (maske, etiket-parçası)} (kapsam maskesi içinde)"""
    m0 = np.ones(len(PC), bool) if mask_scope is None else mask_scope; out = {'all:': m0.copy()}
    inscope = set(PCARR[m0]); fl = {c for c in FLAGS if c in inscope}
    if fl:
        out[f'no_flagged:{len(fl)}'] = m0 & ~np.isin(PCARR, list(fl))
        for k in sorted({k for c in fl for k in FLAGS[c]}): s = {c for c in fl if k in FLAGS[c]}; out[f'flag:{k}'] = m0 & ~np.isin(PCARR, list(s))
    rts = np.sort(RT[m0 & ~np.isnan(RT)])
    for q in (1, 5):
        lo, hi = I.percentile(rts, q / 100), I.percentile(rts, 1 - q / 100); out[f'rt_trim:{q}'] = m0 & (np.isnan(RT) | ((RT >= lo) & (RT <= hi)))
    mid = ORD[m0].max() / 2; out['half:first'] = m0 & ~(ORD > mid); out['half:second'] = m0 & ~(ORD <= mid)
    for key, arr in (('out', GRADE), ('out', OPT)):
        lv = sorted(set(arr[m0].tolist()))
        if len(lv) > 1:
            for v in lv: out[f'{key}:{v}'] = m0 & (arr != v)
    return out

def seeds_expected(D0, B, seed, K=20):
    runs = [I.boot(D0, B, seed + i) for i in range(K)]; inc = []
    for t in range(4):
        lo = [r['inc'][t][0] for r in runs]; hi = [r['inc'][t][1] for r in runs]; fr = [r['freq'][t] for r in runs]
        inc.append(dict(base=runs[0]['inc'][t], lo=(min(lo), max(lo)), hi=(min(hi), max(hi)), fr=(min(fr), max(fr))))
    tops = [int(np.argmax(r['freq'])) for r in runs]; return inc, [tops.count(t) for t in range(4)]

def full_expected(Dx):
    f = Dx.fit(); return f

def download_to(pg, selector, path):
    with pg.expect_download() as d: pg.click(selector)
    d.value.save_as(path); return path

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 950}, accept_downloads=True); pg = ctx.new_page(); logs = []; reqs = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: logs.append('pageerror: ' + str(e)))
    pg.on('request', lambda r: reqs.append(r.url))
    tmp = tempfile.mkdtemp(prefix='rpl-e2e-')
    def upload(sel, name, body, mime='application/json'): pg.set_input_files(sel, files=[{'name': name, 'mimeType': mime, 'buffer': body if isinstance(body, bytes) else body.encode()}]); pg.wait_for_timeout(500)
    def wait_done(timeout=60000): pg.wait_for_selector('.rpl-status [data-state=done]', timeout=timeout); pg.wait_for_selector('.rpl-stack', timeout=timeout); pg.wait_for_timeout(500)
    def open_settings():
        pg.wait_for_selector('summary:has-text("Analiz ayarları")'); pg.wait_for_timeout(400)
        if not pg.evaluate("[...document.querySelectorAll('details')].find(d => d.querySelector('[data-fid=set-B]'))?.open"): pg.locator('summary:has-text("Analiz ayarları")').click()
        pg.wait_for_selector('[data-fid=set-B]', state='visible', timeout=5000)
    def goto(route, sel): pg.evaluate(f"location.hash = '#/{route}'"); pg.wait_for_selector(sel, timeout=15000)

    # 1) boş durum
    pg.goto(BASE + '/#/repro'); pg.wait_for_selector('.rpl'); pg.wait_for_timeout(700)
    check('boş durum: başlık ve açıklama', 'Tekrarlanabilirlik analizi için veri bekleniyor' in pg.inner_text('.rpl-empty') and 'örnek ya da rapordan alınmış hiçbir sonuç gösterilmez' in pg.inner_text('.rpl-empty'))
    check('boş durumda tablo/grafik/kutucuk/durum şeridi yok', pg.locator('.rpl table').count() == 0 and pg.locator('.rpl .chart').count() == 0 and pg.locator('.rpl-tiles').count() == 0 and pg.locator('.rpl-status').count() == 0)
    check('boş durumda sayı içeren sonuç yok (sağ üstte "Yüklenen veri seti: Yok")', 'Yok' in pg.inner_text('.chip.dataset'))
    check('boş durum: Araştırma Merkezi bağlantısı', pg.locator('.rpl-empty a[href="#/research"]').count() == 1)
    check('kenar çubuğunda ReproLab "Geliştirmede" etiketi yok', pg.locator('.nav-item[href="#/repro"] .tag').count() == 0)

    # 2) veri yükle → otomatik çalışır
    pg.click('.nav-item[href="#/research"]'); pg.wait_for_selector('[data-fid=test]'); pg.click('[data-fid=test]'); pg.wait_for_selector('.st-done', timeout=40000)
    pg.click('.nav-item[href="#/repro"]'); pg.wait_for_selector('.rpl-status', timeout=15000)
    check('analiz otomatik başlar (düğmeye basmadan): çalışıyor durumu görünür', pg.locator('.rpl-status [data-state=running]').count() == 1 or pg.locator('.rpl-status [data-state=done]').count() == 1)
    wait_done(); RUN1 = pg.get_attribute('.rpl-stack', 'data-run'); DONE_TXT = pg.inner_text('.rpl-status [data-state=done]')
    sc = pg.inner_text('.rpl-status'); check('kapsam şeridi: 7.200 karar · 240 katılımcı · tüm veri · B = 1.000 · tohum 12345', '7.200 karar' in sc and '240 katılımcı' in sc and 'Tüm veri kullanılıyor' in sc and 'B = 1.000' in sc and 'tohum 12345' in sc, sc)
    check('test modu uyarısı', 'araştırma bulgusu değildir' in pg.inner_text('.rpl .banner.test'))
    tiles = [x.strip() for x in pg.locator('.rpl-tiles .stat').all_inner_texts()]
    check('özet: 6/6 kontrol', '6/6 kontrol' in tiles[0], tiles[0]); check('özet: 62/62 nicelik (çapraz doğrulama)', '62/62 nicelik' in tiles[1], tiles[1])
    EXP_SC = scenarios_expected(); n_sc = len(EXP_SC) - 1
    check(f'özet: {n_sc}/{n_sc} senaryo, sonuç türü aynı', f'{n_sc}/{n_sc} senaryo' in tiles[2], tiles[2]); check('özet: 0 katılımcı sonuç türünü değiştiriyor', tiles[3].startswith('0 katılımcı'), tiles[3])
    check('özet: dış doğrulama "Python: rapor yok" ve "R: doğrulanmadı"', 'Python: rapor yok' in tiles[4] and 'R: doğrulanmadı' in tiles[4], tiles[4])

    # 3) kontroller
    for cid in ['replay', 'rerun', 'order', 'columns', 'csv', 'seed']:
        row = pg.locator(f'tr[data-check={cid}]'); check(f'kontrol "{cid}": Aynı', row.get_attribute('data-ok') == 'true' and 'Aynı' in row.inner_text())
    check('kontrol: "aynı girdi yeniden çalıştırma" fark = 0', pg.locator('tr[data-check=rerun] td').nth(3).inner_text().strip() == '0')
    ordr = pg.locator('tr[data-check=order] td').nth(3).inner_text().strip(); check('kontrol: satır sırası karıştırılınca göreli fark ≤ 1e-9', ordr == '0' or float(ordr) <= 1e-9, ordr)
    check('kontrol: tohum değişince bootstrap aralıkları değişti (beklenen)', 'Bootstrap aralıkları değişti' in pg.inner_text('tr[data-check=seed]'))
    check('kontrol: kaydedilmiş sonuçla karşılaştırma 100 nicelik', pg.locator('tr[data-check=replay] td').nth(2).inner_text().strip() == '100')

    # 4) çapraz doğrulama + tarif
    cc_status = pg.get_attribute('[data-layer=internal] [data-status]', 'data-status'); check('uygulama içi ikinci hesaplama: eşleşti, 62/62', cc_status == 'ok' and '62/62' in pg.inner_text('[data-layer=internal]'))
    check('çapraz doğrulama sınırı açıkça yazılı: "R veya Python doğrulaması değildir"', 'R veya Python doğrulaması değildir' in pg.inner_text('[data-layer=internal]'))
    pg.click('[data-layer=internal] summary'); rows_cc = pg.locator('table[data-table=crosscheck] tbody tr'); check('çapraz doğrulama tablosu: 62 satır, hepsi ✓', rows_cc.count() == 62 and all('✓' in x for x in pg.locator('table[data-table=crosscheck] tbody tr td:last-child').all_inner_texts()))
    FULL = D.fit(); print('bağımsız tam veri:', FULL)
    pg.wait_for_selector('[data-field=sha]', timeout=15000); sha_ui = pg.inner_text('[data-field=sha]').strip(); check('tarif: veri SHA-256, dosyadan bağımsız hashlib ile AYNI', sha_ui == EXP_SHA, (sha_ui, EXP_SHA))
    rec_path = download_to(pg, '[data-act=dl-recipe]', os.path.join(tmp, 'tarif.json')); rec = json.load(open(rec_path, encoding='utf-8'))
    check('tarif dosyası: biçim, SHA-256, ayarlar, kapsam', rec['format'] == 'dkk-nexus-recipe/1' and rec['dataset']['sha256'] == EXP_SHA and rec['settings'] == {'bootstrap_replicates': 1000, 'seed': 12345} and rec['scope']['decisions'] == 7200 and rec['scope']['participants'] == 240 and rec['analysis_version'] == 'nexus-analysis/1.1')
    q = rec['results']['quantities']; check('tarif: eğim ve doğrusallık p bağımsız hesapla aynı', close(q['slope.est'], FULL['est'], 1e-8) and close(q['slope.se'], FULL['se'], 1e-8) and close(q['nonlin.p'], FULL['nlp'], 1e-8), (q['slope.est'], FULL))
    rtxt = json.dumps(rec, ensure_ascii=False); leaked = [c for c in D.uniq if f'"{c}"' in rtxt or f'{c},' in rtxt]; check('tarif: katılımcı kodu / veri satırı içermez (yalnızca özet nicelikler; sütun adları hariç)', not leaked and len(rtxt) < 40000 and 'rows' not in rec and 'participants_list' not in rec, (leaked[:3], len(rtxt)))
    check('tarif: SHA-256 uyarısı görünür', 'yalnızca dosya bütünlüğünü gösterir' in pg.inner_text('section[aria-labelledby=rpl-rec]'))

    # 5) tohum duyarlılığı (bootstrap birebir)
    inc, tops = seeds_expected(D, 1000, 12345)
    ok_all = True; det = []
    for t in range(4):
        cells = [c.strip() for c in pg.locator(f'section[aria-labelledby=rpl-seed] tr[data-inc="{t}"] td').all_inner_texts()]
        base_ui = nums(cells[1]); lo_ui = nums(cells[2]); hi_ui = nums(cells[3]); fr_ui = nums(cells[4]); e = inc[t]
        good = (close(base_ui[0], e['base'][0] * 100, 0.06) and close(base_ui[1], e['base'][1] * 100, 0.06) and close(lo_ui[0], e['lo'][0] * 100, 0.06) and close(lo_ui[1], e['lo'][1] * 100, 0.06)
                and close(hi_ui[0], e['hi'][0] * 100, 0.06) and close(hi_ui[1], e['hi'][1] * 100, 0.06) and close(fr_ui[0], e['fr'][0] * 100, 0.51) and close(fr_ui[1], e['fr'][1] * 100, 0.51))
        ok_all &= good; det.append((t, cells, [round(x * 100, 2) for x in e['base']]))
    check('tohum tablosu: 20 tohumun bootstrap aralık uçları ve en büyük artış payları bağımsız (birebir RNG) hesapla aynı', ok_all, det)
    mx = max(max(e['lo'][1] - e['lo'][0], e['hi'][1] - e['hi'][0]) for e in inc) * 100; mtxt = pg.inner_text('[data-field=seed-max]')
    check('tohum: "en fazla X yüzde puan oynuyor" bağımsız', close(nums(mtxt)[0], mx, 0.06), (mtxt, mx))
    tt = pg.inner_text('[data-field=seed-top]'); top_t = int(np.argmax(tops)); check('tohum: en büyük artışın yeri ve sayısı bağımsız', f'{top_t}/4→{top_t + 1}/4' in tt and f'{tops[top_t]}/20' in tt, (tt, tops))

    # 6) B ızgarası (grafik tablo görünümü)
    pg.click('section[aria-labelledby=rpl-b] button:has-text("Tablo görünümü")'); pg.wait_for_selector('section[aria-labelledby=rpl-b] table')
    BG = [100, 250, 500, 1000, 2000, 4000]; trs = pg.locator('section[aria-labelledby=rpl-b] tbody tr'); ok_b = trs.count() == 6; det = []
    for i, Bv in enumerate(BG):
        cells = [c.strip() for c in trs.nth(i).locator('td').all_inner_texts()]; r = I.boot(D, Bv, 12345); exp = [(r['inc'][t][1] - r['inc'][t][0]) * 100 for t in range(4)]
        ok_b &= abs(fnum(cells[0]) - Bv) < 1 and all(close(fnum(cells[1 + t]), exp[t], 0.06) for t in range(4)); det.append((Bv, cells, [round(x, 2) for x in exp]))
    check('B ızgarası: 6 B değeri için %95 aralık genişlikleri bağımsız (birebir RNG) hesapla aynı', ok_b, det)
    check('B notu: şu anki B = 1.000', 'Şu anki B = 1.000' in pg.inner_text('section[aria-labelledby=rpl-b]'))

    # 7) senaryolar
    def verify_scenarios(label, EXP, base_est):
        ok = True; det = []; kinds = []
        for key, mask in EXP.items():
            sd = D.subset(mask); f = sd.fit(); row = pg.locator(f'tr[data-scenario="{key}"]')
            if row.count() != 1: ok = False; det.append((key, 'satır yok')); continue
            cells = [c.strip() for c in row.locator('td').all_inner_texts()]; sl = nums(cells[3]); n_ui = int(fnum(cells[1])); p_ui = int(fnum(cells[2]))
            good = (n_ui == int(mask.sum()) and p_ui == sd.G and close(sl[0], f['est'], 0.0015) and close(sl[1], f['est'] - 1.959964 * f['se'], 0.0015) and close(sl[2], f['est'] + 1.959964 * f['se'], 0.0015)
                    and ((cells[4] == '<0,001') if f['p'] < 0.001 else close(fnum(cells[4]), f['p'], 0.0015)) and close(fnum(cells[5]), f['nlp'], 0.0015) and KIND_TR[f['kind']] in cells[6] and row.get_attribute('data-kind') == f['kind'])
            ok &= good; kinds.append(f['kind'])
            if not good: det.append((key, cells, f))
        check(f'senaryolar ({label}): {len(EXP)} satır; karar/katılımcı sayıları, eğim ve %95 aralık, p, doğrusallık p, sonuç türü bağımsız hesapla aynı', ok and pg.locator('tr[data-scenario]').count() == len(EXP), det)
        return kinds
    kinds = verify_scenarios('tüm veri', EXP_SC, FULL['est'])
    summ = pg.inner_text('[data-field=sc-summary]'); same_dir = sum(1 for k, m in EXP_SC.items() if k != 'all:' and np.sign(D.subset(m).fit()['est']) == np.sign(FULL['est'])); same_kind = sum(1 for k in kinds[1:] if k == FULL['kind'])
    check('senaryo özeti: yön ve sonuç türü sayıları bağımsız', f'{n_sc} senaryodan {same_dir} tanesinde' in summ and f'{same_kind} tanesinde sonuç türü' in summ and 'doğru olduğunu kanıtlamaz' in summ, summ)
    pg.click('section[aria-labelledby=rpl-sc] button:has-text("Tablo görünümü")'); pg.wait_for_selector('section[aria-labelledby=rpl-sc] .chart table')
    check('orman grafiği tablo görünümü: senaryo sayısı + temel analiz', pg.locator('section[aria-labelledby=rpl-sc] .chart tbody tr').count() == len(EXP_SC), pg.locator('section[aria-labelledby=rpl-sc] .chart tbody tr').count())
    pg.click('section[aria-labelledby=rpl-sc] .chart button:has-text("Grafik görünümü")'); pg.wait_for_selector('section[aria-labelledby=rpl-sc] .chart svg')
    check('orman grafiği: her senaryo için nokta ve aralık çizili, kesikli temel çizgi var', pg.locator('section[aria-labelledby=rpl-sc] .chart svg circle').count() == len(EXP_SC) - 1 and pg.locator('section[aria-labelledby=rpl-sc] .chart svg path[d*="l6 6"]').count() == 1 and pg.locator('section[aria-labelledby=rpl-sc] .chart svg line[stroke-dasharray]').count() == 1)

    # 8) tek katılımcı etkisi (bağımsız leave-one-out)
    ests = []; deltas = []
    for c in D.uniq:
        keep = PCARR != c; f = D.subset(keep).fit(); ests.append(f); deltas.append((c, f['est'] - FULL['est'], f['kind']))
    jk_min = min(e['est'] for e in ests); jk_max = max(e['est'] for e in ests); me = np.mean([e['est'] for e in ests]); jk_se = math.sqrt((D.G - 1) / D.G * sum((e['est'] - me) ** 2 for e in ests)); flips = [c for c, d, k in deltas if k != FULL['kind']]
    tl = [x.strip() for x in pg.locator('[data-block=jackknife] .stat').all_inner_texts()]
    check('jackknife: tam veri eğimi', close(nums(tl[0])[0], FULL['est'], 0.0006), tl[0]); r2 = nums(tl[1]); check('jackknife: bir kişi çıkarılınca eğim aralığı (min–maks) bağımsız', close(r2[0], jk_min, 0.0006) and close(r2[1], jk_max, 0.0006), (tl[1], jk_min, jk_max))
    check('jackknife: SE bağımsız (4 ondalık)', close(nums(tl[2])[0], jk_se, 0.00006), (tl[2], jk_se)); check('jackknife: sonuç türünü değiştiren katılımcı sayısı bağımsız', int(nums(tl[3])[0]) == len(flips), (tl[3], len(flips)))
    check('jackknife: "hiçbir tekil çıkarma sonuç türünü değiştirmedi"', ('Hiçbir tekil çıkarma' in pg.inner_text('[data-field=jk-flips]')) == (len(flips) == 0))
    top = sorted(deltas, key=lambda x: -abs(x[1]))[:5]; ui_top = [(r.get_attribute('data-code'), fnum(r.locator('td').nth(1).inner_text())) for r in pg.locator('tr[data-code]').all()]
    dmap = {c: d for c, d, _ in deltas}; tol = 1e-9  # mutlak etkisi (kayan nokta düzeyinde) eşit katılımcıların sırası iki uygulamada farklı olabilir: eşitlik kabul edilir
    check('jackknife: en çok etkileyen 5 katılımcı (kod ve eğim değişimi) bağımsız', len(ui_top) == 5 and all(c in dmap and close(v, dmap[c], 0.00006) for c, v in ui_top) and sorted(round(abs(dmap[c]), 7) for c, _ in ui_top) == sorted(round(abs(d), 7) for _, d, _ in top) and all(abs(dmap[a[0]]) >= abs(dmap[b[0]]) - tol for a, b in zip(ui_top, ui_top[1:])), (ui_top, [(c, round(d, 4)) for c, d, _ in top]))
    check('jackknife: kodların silme önerisi olmadığı yazılı', 'silme ya da dışlama önerisi değildir' in pg.inner_text('section[aria-labelledby=rpl-jk]'))

    # 9) bölünmüş-yarı (bağımsız, birebir RNG)
    sp = I.split_half(D, 100, 12345); sig = lambda f: f['p'] < .05
    exp_sp = dict(sign=sum(1 for a, c in sp if np.sign(a['est']) == np.sign(c['est'])), kind=sum(1 for a, c in sp if a['kind'] == c['kind']), both=sum(1 for a, c in sp if sig(a) and sig(c)), one=sum(1 for a, c in sp if sig(a) != sig(c)), none=sum(1 for a, c in sp if not sig(a) and not sig(c)))
    mt = [x.strip() for x in pg.locator('[data-block=split] .meter b').all_inner_texts()]; got = [int(re.match(r'(\d+)/', x).group(1)) for x in mt]
    check('bölünmüş-yarı: yön/tür/anlamlılık sayıları bağımsız (aynı rastgele bölünmeler)', got == [exp_sp['sign'], exp_sp['kind'], exp_sp['both'], exp_sp['one'], exp_sp['none']], (got, exp_sp))
    est2 = [e['est'] for a, c in sp for e in (a, c)]; dif = sorted(abs(a['est'] - c['est']) for a, c in sp); st_txt = pg.inner_text('section[aria-labelledby=rpl-sp]')
    check('bölünmüş-yarı: yarım örneklem eğim aralığı ve |fark| ortanca/%95 bağımsız', all(close(v, e, 0.0006) for v, e in zip(nums(st_txt.split('Yarım örneklem eğim aralığı:')[1].split('\n')[0])[:2], [min(est2), max(est2)])) and close(fnum(re.search(r'ortanca (\d+(?:,\d+)?)', st_txt).group(1)), float(np.median(dif)), 0.0006) and close(fnum(re.search(r'%95’i (\d+(?:,\d+)?)', st_txt).group(1)), I.percentile(dif, .95), 0.0006), st_txt[-260:])
    check('bölünmüş-yarı: güç kaybı uyarısı', 'güç kaybından da kaynaklanabilir' in st_txt)

    # 10) doğrulama paketi: indir, içindeki Python betiğini ÇALIŞTIR, raporu geri yükle
    pk_path = download_to(pg, '[data-act=dl-package]', os.path.join(tmp, 'paket.zip')); z = zipfile.ZipFile(pk_path)
    check('paket: zip bütünlüğü ve dosya listesi', z.testzip() is None and z.namelist() == ['README.md', 'analysis_input.csv', 'expected_results.json', 'expected_quantities.csv', 'expected_meta.csv', 'recipe.json', 'verify_threshold.py', 'verify_threshold.R', 'expected_glmm.json', 'glmm_lme4.R'], z.namelist())
    csv_text = z.read('analysis_input.csv').decode('utf-8'); lines = csv_text.strip().split('\n')
    check('paket girdisi: yalnızca 3 sütun, 7.200 satır, değerler dosyadan bağımsız aynı', lines[0] == 'participant_code,defender_count,public_defend' and len(lines) == 7201 and [l.split(',') for l in lines[1:]] == [[a, str(b), str(c)] for a, b, c in zip(PC, LV, Y)])
    exp = json.loads(z.read('expected_results.json')); check('beklenen sonuçlar: girdi SHA-256 hashlib ile aynı; eğim bağımsız hesapla aynı', exp['input_csv_sha256'] == hashlib.sha256(csv_text.encode()).hexdigest() and close(exp['quantities']['slope.est'], FULL['est'], 1e-8) and exp['dataset_sha256'] == EXP_SHA)
    check('R betiği yalnızca sentetik test verisinde çalıştırıldığını söyler (sizin veriniz için değil); README iki dilde', 'SENTETİK test verisiyle' in z.read('verify_threshold.R').decode() and 'Neither run verifies YOUR data' in z.read('README.md').decode() and 'TR — ' in z.read('README.md').decode())
    _g = json.loads(z.read('expected_glmm.json').decode())
    check('paket: GLMM beklenen değerleri (nAGQ 11, 240 küme) ve lme4 betiği', _g['format'] == 'dkk-nexus-glmm-expected/1' and _g['nAGQ'] == 11 and _g['clusters'] == 240 and 'glmer' in z.read('glmm_lme4.R').decode())
    pdir = os.path.join(tmp, 'pkg'); os.makedirs(pdir); z.extractall(pdir)
    pr = subprocess.run(['python3', '-I', os.path.join(pdir, 'verify_threshold.py')], capture_output=True, text=True, cwd=pdir); check('paketteki Python betiği çalıştı: GEÇTİ 62/62', pr.returncode == 0 and 'GEÇTİ: 62/62' in pr.stdout, pr.stdout + pr.stderr)
    rep_path = os.path.join(pdir, 'verification_report.json'); rep = json.load(open(rep_path)); check('rapor: python, 62 geçti, 0 başarısız', rep['tool'] == 'python' and rep['n_pass'] == 62 and rep['n_fail'] == 0)
    upload('input[data-input=report]', 'verification_report.json', open(rep_path, 'rb').read())
    py = pg.locator('[data-layer=python] [data-result]'); check('rapor yüklendi: "Doğrulandı — 62/62" (uygulama değerleri yeniden karşılaştırdı)', py.get_attribute('data-result') == 'python-pass' and '62/62' in py.inner_text(), py.inner_text())
    check('Python durumu özet kutucuğuna yansır; R hâlâ doğrulanmadı', 'Python: geçti' in pg.inner_text('[data-tile=ext]') and 'R: doğrulanmadı' in pg.inner_text('[data-tile=ext]'))
    check('R hattı: "R ile doğrulandı" iddiası YOK; "doğrulanmadı" durumu var; geçti/doğrulandı durumu yok', 'R ile doğrulandı' not in pg.inner_text('[data-layer=r]') and pg.locator('[data-layer=r] [data-status=unverified]').count() == 1 and pg.locator('[data-layer=r] [data-result$="-pass"]').count() == 0 and 'R ile doğrulama yapılmadıkça' in pg.inner_text('.rpl'))
    check('GLMM satırı: duyarlılık analizi, R/lme4 notu', 'Duyarlılık analizi' in pg.inner_text('[data-layer=glmm]') and 'R/lme4' in pg.inner_text('[data-layer=glmm]'))
    # kurcalanmış rapor: "pass" beyanı aynı, bir değer değişik → uygulama yakalar
    forged = json.loads(json.dumps(rep)); [r for r in forged['results'] if r['name'] == 'slope.est'][0]['actual'] *= 1.01
    upload('input[data-input=report]', 'sahte.json', json.dumps(forged)); fx = pg.locator('[data-layer=python] [data-result]')
    check('kurcalanmış rapor: "Fark var — eşleşmeyen: slope.est"; rapor beyanı ile uyuşmazlık notu', fx.get_attribute('data-result') == 'python-fail' and 'slope.est' in fx.inner_text() and 'uyuşmuyor' in fx.inner_text(), fx.inner_text())
    other = json.loads(json.dumps(rep)); other['results_digest'] = 'a' * 64; upload('input[data-input=report]', 'baska.json', json.dumps(other)); ub = pg.locator('[data-layer=python] [data-result]')
    check('başka analize ait rapor: "bağlı değil" ve geçti sayılmaz', ub.get_attribute('data-result') == 'python-unbound' and 'bu analize ait değil' in ub.inner_text())
    upload('input[data-input=report]', 'verification_report.json', open(rep_path, 'rb').read()); check('doğru rapor tekrar yüklenince "Doğrulandı"', pg.locator('[data-layer=python] [data-result]').get_attribute('data-result') == 'python-pass')
    for name, body, msg in [('a.json', '{bozuk', 'geçerli bir JSON değil'), ('b.json', json.dumps({'format': 'dkk-nexus-threshold/1'}), 'beklenen biçimde değil'), ('c.json', json.dumps({'format': 'dkk-nexus-verification/1', 'results': []}), 'sonuç bulunamadı')]:
        upload('input[data-input=report]', name, body); e = pg.locator('[data-result=report-err]'); check(f'rapor hatası ({name}): anlaşılır ileti', e.count() == 1 and msg in e.inner_text(), e.inner_text() if e.count() else '')
    upload('input[data-input=report]', 'buyuk.json', b' ' * (5 * 1024 * 1024 + 10)); check('5 MB üstü rapor reddedilir', '5 MB’tan büyük' in pg.inner_text('[data-result=report-err]'))
    upload('input[data-input=report]', 'verification_report.json', open(rep_path, 'rb').read()); check('hatalı yüklemeden sonra geçerli rapor durumu korunur/yenilenir', pg.locator('[data-layer=python] [data-result=python-pass]').count() == 1 and pg.locator('[data-result=report-err]').count() == 0)

    # 11) tarif içe aktarma
    upload('input[data-input=recipe]', 'tarif.json', open(rec_path, 'rb').read()); cm = pg.locator('[data-result=recipe-cmp]')
    check('aynı tarif: veri/ayar/filtre/sürüm/özet hepsi "Evet", 100 nicelik aynı', cm.count() == 1 and all(l.get_attribute('data-ok') == 'true' for l in cm.locator('li').all()) and cm.locator('li').count() == 5 and 'Tüm 100 niceliğin hepsi aynı' in cm.inner_text() or '100 niceliğin hepsi aynı' in cm.inner_text(), cm.inner_text())
    mod = json.loads(open(rec_path).read()); mod['dataset']['sha256'] = '0' * 64; mod['settings']['seed'] = 7; mod['results']['quantities']['slope.est'] *= 1.1; mod['results']['digest'] = 'f' * 64
    upload('input[data-input=recipe]', 'farkli.json', json.dumps(mod)); cm = pg.locator('[data-result=recipe-cmp]'); flags = {l.get_attribute('data-cmp'): l.get_attribute('data-ok') for l in cm.locator('li').all()}
    check('farklı tarif: veri/ayar/özet "Hayır"; filtre ve sürüm "Evet"; fark listesinde slope.est; replikasyon notu', flags == {'sameData': 'false', 'sameSettings': 'false', 'sameFilters': 'true', 'sameCode': 'true', 'sameDigest': 'false'} and 'slope.est' in cm.inner_text() and 'replikasyon' in cm.inner_text(), (flags, cm.inner_text()[:300]))
    upload('input[data-input=recipe]', 'x.json', json.dumps({'format': 'dkk-nexus-recipe/1'})); check('tarif hatası: sonuç yok', 'sonuç bulunamadı' in pg.inner_text('[data-result=recipe-err]'))
    upload('input[data-input=recipe]', 'y.json', 'bozuk{'); check('tarif hatası: JSON değil', 'geçerli bir JSON değil' in pg.inner_text('[data-result=recipe-err]'))
    pg.click('[data-act=clear-recipe]') if pg.locator('[data-act=clear-recipe]').count() else None

    # 12) kalıcılık: başka sayfaya git, geri dön → yeniden hesaplanmaz
    goto('threshold', '.thr-grid'); goto('repro', '.rpl-status'); pg.wait_for_timeout(300)
    check('sayfalar arası kalıcılık: sonuç aynı çalıştırma (yeniden hesaplanmadı)', pg.get_attribute('.rpl-stack', 'data-run') == RUN1 and DONE_TXT == pg.inner_text('.rpl-status [data-state=done]'), (RUN1, pg.get_attribute('.rpl-stack', 'data-run')))
    check('sayfa değişince içe aktarılan Python raporu korunur', pg.locator('[data-layer=python] [data-result=python-pass]').count() == 1)

    # 13) yeniden çalıştır / durdur
    pg.click('[data-act=rerun]'); pg.wait_for_selector('.rpl-status [data-state=running]', timeout=5000); check('yeniden çalıştır: ilerleme çubuğu ve 7 aşamalı liste', pg.locator('.rpl-status progress').count() == 1 and pg.locator('.rpl-status .stages li').count() == 7)
    pg.wait_for_timeout(300); pg.click('[data-act=cancel]'); pg.wait_for_selector('.rpl-status [data-state=idle]', timeout=5000); check('durdur: "Durduruldu" iletisi ve yeniden başlatma düğmesi', 'Durduruldu' in pg.inner_text('.rpl-status') and pg.locator('[data-act=rerun]').count() == 1)
    pg.wait_for_timeout(2500); check('durdurduktan sonra kendiliğinden yeniden BAŞLAMAZ (2,5 sn sonra hâlâ durduruldu; sonuç/tablo yok)', pg.locator('.rpl-status [data-state=idle]').count() == 1 and pg.locator('.rpl-status [data-state=running]').count() == 0 and pg.locator('.rpl-stack').count() == 0)
    goto('threshold', '.thr-grid'); goto('repro', '.rpl-status'); pg.wait_for_timeout(1500); check('başka sayfaya gidip dönünce de durdurulmuş kalır (sonuç gösterilmez)', pg.locator('.rpl-status [data-state=idle]').count() == 1 and pg.locator('.rpl-stack').count() == 0)
    pg.click('[data-act=rerun]'); wait_done(); check('durdurduktan sonra yeniden çalıştırma tamamlanır, sonuçlar aynı', pg.locator('tr[data-check=rerun]').get_attribute('data-ok') == 'true' and '62/62' in pg.inner_text('[data-layer=internal]'))
    check('yeni çalıştırmada eski rapor kalmaz ("Python ile doğrulanmadı")', pg.locator('[data-layer=python] [data-result=python-none]').count() == 1)
    upload('input[data-input=report]', 'verification_report.json', open(rep_path, 'rb').read()); check('aynı analiz için eski rapor hâlâ geçerli (özet ve girdi aynı)', pg.locator('[data-layer=python] [data-result=python-pass]').count() == 1)

    # 14) ayar değişimi (B=500, tohum=99) → yeniden hesaplanır, B/tohum ekrana yansır
    pg.click('.nav-item[href="#/research"]'); pg.wait_for_selector('summary:has-text("Analiz ayarları")'); open_settings(); pg.select_option('[data-fid=set-B]', '500'); pg.fill('[data-fid=set-seed]', '99'); pg.click('[data-fid=set-apply]'); pg.wait_for_selector('.st-done', timeout=30000); pg.wait_for_timeout(1000)
    goto('repro', '.rpl-status'); wait_done(); RUN2 = pg.get_attribute('.rpl-stack', 'data-run')
    check('ayar değişince yeni çalıştırma; kapsam şeridi B = 500 · tohum 99', RUN2 != RUN1 and 'B = 500' in pg.inner_text('.rpl-status') and 'tohum 99' in pg.inner_text('.rpl-status'))
    inc2, tops2 = seeds_expected(D, 500, 99); cells = [c.strip() for c in pg.locator('section[aria-labelledby=rpl-seed] tr[data-inc="1"] td').all_inner_texts()]; l2 = nums(cells[2])
    check('B=500, tohum=99: tohum tablosu bağımsız (birebir RNG) hesapla aynı', close(l2[0], inc2[1]['lo'][0] * 100, 0.06) and close(l2[1], inc2[1]['lo'][1] * 100, 0.06) and close(nums(cells[1])[0], inc2[1]['base'][0] * 100, 0.06), (cells, inc2[1]))
    check('B notu: şu anki B = 500', 'Şu anki B = 500' in pg.inner_text('section[aria-labelledby=rpl-b]'))
    pg.click('.nav-item[href="#/research"]'); open_settings(); pg.select_option('[data-fid=set-B]', '1000'); pg.fill('[data-fid=set-seed]', '12345'); pg.click('[data-fid=set-apply]'); pg.wait_for_selector('.st-done', timeout=30000); pg.wait_for_timeout(800)

    # 15) filtre: sınıf 9 → kapsam değişir; senaryo planı kapsamdaki alt kümeden türer
    pg.click('[data-fid="f-grade-9"]'); pg.wait_for_timeout(1500)
    goto('repro', '.rpl-status'); wait_done(); m9 = GRADE == 9; n9 = int(m9.sum())
    sc = pg.inner_text('.rpl-status'); check('filtreli kapsam: kapsam şeridi "1.800 karar · 60 katılımcı" ve filtre adı', f'{n9:,}'.replace(',', '.') in sc and f'{len(set(PCARR[m9]))} katılımcı' in sc and 'grade' in sc, sc)
    D9 = D.subset(m9); EXP9 = scenarios_expected(m9); kinds9 = verify_scenarios('sınıf 9 kapsamı', EXP9, D9.fit()['est'])
    check('filtreli kapsamda sınıf çıkarma senaryosu yok (tek sınıf), seçenek sırası senaryoları var', pg.locator('tr[data-scenario^="out:"]').count() == 5 and pg.locator('tr[data-scenario="out:9"]').count() == 0)
    rec9_path = download_to(pg, '[data-act=dl-recipe]', os.path.join(tmp, 'tarif9.json')); rec9 = json.load(open(rec9_path)); check('filtreli tarif: kapsam 1.800 karar, filtre listesi, aynı veri SHA-256', rec9['scope']['decisions'] == n9 and rec9['scope']['filters'] and rec9['dataset']['sha256'] == EXP_SHA)
    upload('input[data-input=recipe]', 'tarif.json', open(rec_path, 'rb').read()); cm = pg.locator('[data-result=recipe-cmp]'); flags = {l.get_attribute('data-cmp'): l.get_attribute('data-ok') for l in cm.locator('li').all()}
    check('tam-veri tarifi filtreli sonuçla karşılaştırılınca: veri aynı, filtre ve özet farklı, nicelikler farklı', flags == {'sameData': 'true', 'sameSettings': 'true', 'sameFilters': 'false', 'sameCode': 'true', 'sameDigest': 'false'} and 'niceliğin' in pg.inner_text('[data-field=qsum]') and 'farklı' in pg.inner_text('[data-field=qsum]'), (flags, pg.inner_text('[data-field=qsum]')))
    upload('input[data-input=report]', 'verification_report.json', open(rep_path, 'rb').read()); ub = pg.locator('[data-layer=python] [data-result]')
    check('tam-veri Python raporu filtreli analize yüklenince "bağlı değil" (özet/girdi uyuşmuyor)', ub.get_attribute('data-result') == 'python-unbound', ub.inner_text())
    pg.click('.nav-item[href="#/research"]'); pg.click('[data-fid=f-clear]'); pg.wait_for_timeout(1500); goto('repro', '.rpl-status'); wait_done()

    # 16) dil: EN
    pg.click('.seg button[lang=en]'); pg.wait_for_selector('.rpl-stack'); pg.wait_for_timeout(500)
    etxt = pg.inner_text('.rpl'); check('EN: başlıklar ve durum metinleri', 'Reproduction checks' in etxt and 'Independent verification' in etxt and 'Not verified with Python' in etxt and 'has not been verified with R' in etxt and 'Sensitivity analysis' in etxt and 'Split-half reproducibility' in etxt, etxt[:200])
    check('EN: "doğru olduğunu kanıtlamaz" karşılığı', 'does not prove the result is correct' in etxt and 'GLMM' in etxt)
    check('EN: Türkçe sızıntı yok (anahtar kelimeler)', not any(w in etxt for w in ['Kontrol', 'Doğrulama paketi', 'tohum', 'Senaryo', 'Sınırlılıklar']))
    pg.click('.seg button[lang=tr]'); pg.wait_for_selector('.rpl-stack'); pg.wait_for_timeout(400)

    # 17) mobil + geniş ekran
    for w, hgt in [(390, 800), (1920, 1080)]:
        pg.set_viewport_size({'width': w, 'height': hgt}); pg.wait_for_timeout(700)
        ov = pg.evaluate("document.documentElement.scrollWidth - window.innerWidth"); wide = pg.evaluate("[...document.querySelectorAll('.rpl *')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1 && !e.closest('.table-wrap') && !e.closest('svg') && getComputedStyle(e).position !== 'fixed').map(e => e.tagName + '.' + e.className).slice(0, 5)")
        check(f'{w} px: yatay taşma yok', ov <= 0 and not wide, (ov, wide))
        small = pg.evaluate("[...document.querySelectorAll('.rpl button, .rpl a.btn, .rpl summary')].filter(e => e.offsetParent && (e.getBoundingClientRect().height < 30)).map(e => e.textContent.trim().slice(0, 30)).slice(0, 5)")
        check(f'{w} px: dokunma hedefleri ≥ 30 px', not small, small)
    pg.screenshot(path='/tmp/shots/rpl-1920.png', full_page=True); pg.set_viewport_size({'width': 390, 'height': 800}); pg.wait_for_timeout(500); pg.screenshot(path='/tmp/shots/rpl-mobile.png', full_page=True); pg.set_viewport_size({'width': 1440, 'height': 950})

    # 18) veri kaldırılınca boş duruma dönüş; ağ ve konsol
    pg.click('.nav-item[href="#/research"]'); pg.click('[data-fid=a-remove]'); pg.click('[data-fid=cf-yes]'); pg.wait_for_selector('.drop'); goto('repro', '.rpl-empty')
    check('veri kaldırılınca ReproLab boş duruma döner (sonuç/tablo kalmaz)', pg.locator('.rpl table').count() == 0 and pg.locator('.rpl .chart').count() == 0 and pg.locator('.rpl-status').count() == 0)
    ext = [u for u in reqs if not (u.startswith(BASE) or u.startswith('blob:') or u.startswith('data:'))]; check('ağ: dış istek yok (yalnızca yerel sunucu)', not ext, ext[:3])
    bad = [l for l in logs if 'favicon' not in l]; check('konsol: hata/uyarı yok', not bad, bad[:3])
    b.close()
print('\nHEPSİ GEÇTİ' if not fails else f'\n{len(fails)} BAŞARISIZ: {fails}'); sys.exit(1 if fails else 0)
