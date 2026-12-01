# Behavior ekranı uçtan uca testi (gerçek Chrome). Sunucu: node tools/serve.js 8080
# Ekrandaki her sayı uygulamanın motoruyla DEĞİL, test dosyasından openpyxl + numpy/scipy ile BAĞIMSIZ hesaplanır (indep_behavior.py);
# Mulberry32'nin birebir Python karşılığı sayesinde katılımcı düzeyi bootstrap aralığı da uygulamayla aynı çekimleri kullanır.
import sys, os, re, json, math, tempfile
import numpy as np
import openpyxl
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import indep_behavior as IB
BASE = 'http://127.0.0.1:8080'; fails = []; NCHK = [0]
def check(name, cond, extra=''):
    NCHK[0] += 1; print(('OK   ' if cond else 'FAIL ') + name + (' — ' + str(extra)[:400] if extra and not cond else ''))
    if not cond: fails.append(name)
NUM = re.compile(r'[+−-]?\d{1,3}(?:\.\d{3})+(?:,\d+)?|[+−-]?\d+(?:,\d+)?')
def fnum(s):
    s = s.replace('−', '-').replace('+', '').strip()
    if re.fullmatch(r'-?\d{1,3}(\.\d{3})+', s): s = s.replace('.', '')
    return float(s.replace(',', '.'))
def nums(text): return [fnum(x) for x in NUM.findall(text)]
def close(a, b, tol): return a is not None and b is not None and abs(a - b) <= tol
def pstr_ok(txt, p):   # "< 0,001" ya da "= 0,123"
    return ('< 0,001' in txt) if p < 0.001 else close(nums(txt.split('=')[-1])[0], p, 0.0006)
DEC_TR = {'support_aggressor': 'Saldırgana destek', 'silent': 'Sessiz kalma', 'private_support': 'Özel destek', 'report': 'Bildirme', 'public_defend': 'Kamusal karşı çıkma'}

wb = openpyxl.load_workbook('test-data/DKK_NEXUS_Panel_Test_Verisi.xlsx', read_only=True, data_only=True)
ws = max(wb.worksheets, key=lambda w: w.max_row or 0); it = ws.iter_rows(values_only=True); head = [str(x).strip() for x in next(it)]
RAW = [dict(zip(head, r)) for r in it if r[head.index('participant_code')] not in (None, '')]
D = IB.DS(RAW); ALL = np.ones(D.n, bool)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 950}, accept_downloads=True); pg = ctx.new_page(); logs = []; reqs = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: logs.append('pageerror: ' + str(e)))
    pg.on('request', lambda r: reqs.append(r.url)); tmp = tempfile.mkdtemp(prefix='beh-e2e-')
    def goto(route, sel): pg.evaluate(f"location.hash = '#/{route}'"); pg.wait_for_selector(sel, timeout=15000)
    def ready(timeout=30000):
        pg.wait_for_selector('.beh-stack', timeout=timeout)
        if pg.locator('[data-tab=all][aria-selected=false]').count(): pg.click('[data-tab=all]')  # sekmeli düzen: denetimler tüm kartlar görünürken yapılır (sekme davranışı ayrıca sınanır)
        pg.wait_for_selector('[data-card=pat] .chart svg, [data-card=pat] [data-state=none]', timeout=timeout); pg.wait_for_function("!document.querySelector('.beh-status [data-state=updating]')", timeout=timeout); pg.wait_for_timeout(350)
    def tbl(card, nth=0):
        ch = pg.locator(f'[data-card={card}] .chart').nth(nth); btn = ch.locator('.chart-tools button'); btn.click(); pg.wait_for_selector(f'[data-card={card}] .chart:nth-of-type(1) table, [data-card={card}] table.data', timeout=5000)
        rows = [[c.strip() for c in r.locator('th,td').all_inner_texts()] for r in ch.locator('tbody tr').all()]; ch.locator('.chart-tools button').click(); pg.wait_for_timeout(120); return rows
    def seg(act): pg.click(f'[data-act={act}]'); pg.wait_for_timeout(450)
    def tile(name): return pg.inner_text(f'[data-tile={name}]').split('\n')

    # ——— 1) boş durum ———
    pg.goto(BASE + '/#/behavior'); pg.wait_for_selector('.beh'); pg.wait_for_timeout(700)
    check('boş durum: başlık ve açıklama', 'Davranış analizi için veri bekleniyor' in pg.inner_text('.beh-empty') and 'örnek ya da rapordan alınmış hiçbir sonuç gösterilmez' in pg.inner_text('.beh-empty'))
    check('boş durumda tablo/grafik/kutucuk/filtre yok', pg.locator('.beh table').count() == 0 and pg.locator('.beh .chart').count() == 0 and pg.locator('.beh-tiles').count() == 0 and pg.locator('.beh .filters').count() == 0)
    check('boş durum: "Yüklenen veri seti: Yok"; Araştırma Merkezi bağlantısı', 'Yok' in pg.inner_text('.chip.dataset') and pg.locator('.beh-empty a[href="#/research"]').count() == 1)
    check('kenar çubuğunda Davranış "Geliştirmede" etiketi yok', pg.locator('.nav-item[href="#/behavior"] .tag').count() == 0)

    # ——— 2) veriyi yükle ———
    pg.click('.nav-item[href="#/research"]'); pg.wait_for_selector('[data-fid=test]'); pg.click('[data-fid=test]'); pg.wait_for_selector('.st-done', timeout=40000)
    goto('behavior', '.beh'); pg.wait_for_selector('.beh-stack .tabs', timeout=30000)
    check('sekmeler: varsayılan "Görünürlük farkı"; yalnızca o kart görünür, diğer analizler kaybolmadı (DOM\'da)', pg.get_attribute('[data-tab=vis]', 'aria-selected') == 'true' and pg.is_visible('[data-card=vis]') and not pg.is_visible('[data-card=rt]') and pg.locator('[data-card]').count() == 6)
    pg.click('[data-tab=rt]'); check('sekme: "Karar süreleri" yalnızca karar süresi kartını gösterir', pg.is_visible('[data-card=rt]') and not pg.is_visible('[data-card=vis]'))
    pg.focus('[data-tab=rt]'); pg.keyboard.press('ArrowRight'); check('sekme: → ile "Senaryolar" (senaryo + ısı haritası)', pg.get_attribute('[data-tab=sc]', 'aria-selected') == 'true' and pg.is_visible('[data-card=sc]') and pg.is_visible('[data-card=heat]'))
    ready()
    RUN1 = pg.get_attribute('.beh-stack', 'data-run')

    def verify_all(E, label, full=False):
        def ck(name, cond, extra=''): check(f'[{label}] {name}', cond, extra)
        # kapsam şeridi + banner
        st = pg.inner_text('.beh-status'); n_txt = f'{E["n"]:,}'.replace(',', '.')
        ck('kapsam şeridi karar/katılımcı sayısı bağımsız', f'{n_txt} karar · {E["participants"]} katılımcı' in st, st)
        if full: ck('test modu uyarısı', 'araştırma bulgusu değildir' in pg.inner_text('.beh .banner.test'))
        # kutucuklar
        t = tile('dec'); ck('kutucuk: karar ve katılımcı sayısı', fnum(t[0]) == E['n'] and nums(t[2])[0] == E['participants'], t)
        t = tile('pd'); P = E['pd']; ck('kutucuk: kamusal karşı çıkma oranı ve %95 aralığı (kümeye göre sağlam)', close(nums(t[0])[0], P['p'] * 100, 0.051) and close(nums(t[2].split(':')[1])[0], P['lo'] * 100, 0.051) and close(nums(t[2].split(':')[1])[1], P['hi'] * 100, 0.051), (t, P))
        seg('vis-band'); g = E['gap']['band']; t = tile('gap'); ck('kutucuk: görünürlük farkı (bant) ve aralığı', close(nums(t[0])[0], g['diff'] * 100, 0.051) and close(nums(t[2].split(';')[-2].split(':')[-1])[0], g['lo'] * 100, 0.051) and close(nums(t[2].split(';')[-1])[0], g['hi'] * 100, 0.051), (t, g['diff'], g['lo'], g['hi']))
        t = tile('rt'); R = E['rt']; ck('kutucuk: ortanca süre ve Q1–Q3 (sn)', close(nums(t[0])[0], R['median'] / 1000, 0.051) and close(nums(t[2].split(':')[1])[0], R['q1'] / 1000, 0.051) and close(nums(t[2].split(':')[1])[1], R['q3'] / 1000, 0.051), (t, R['median']))
        rates = {s: E['sc'][s]['p'] for s in E['scs']}; lo_s, hi_s = min(rates, key=rates.get), max(rates, key=rates.get); t = tile('sc')
        ck('kutucuk: senaryo aralığı (en düşük/en yüksek oran ve senaryo no)', close(nums(t[0])[0], rates[lo_s] * 100, 0.51) and close(nums(t[0])[1], rates[hi_s] * 100, 0.51) and f'{lo_s} – {hi_s}' in t[2], (t, lo_s, hi_s))
        # karar kategorileri
        rows = tbl('cat', 0); ok = len(rows) == 5 and all(r[0] == DEC_TR[d] and close(nums(r[1])[0], E['cat'][d]['p'] * 100, 0.06) and close(nums(r[2])[0], E['cat'][d]['lo'] * 100, 0.06) and close(nums(r[2])[1], E['cat'][d]['hi'] * 100, 0.06) for r, d in zip(rows, IB.DECS))
        ck('karar kategorileri: 5 kararın payı ve %95 aralığı bağımsız (kümeye göre sağlam)', ok, rows)
        # gruba göre tablo (sınıf)
        for gname, key in (('cat-grade', 'grade'),):
            seg(gname); th = [x.strip() for x in pg.locator('table[data-table=cat-group] thead th').all_inner_texts()][1:]
            ck('sınıfa göre tablo: sütunlar filtre kapsamındaki sınıflar', th == [f'{g}. sınıf' for g in sorted(E['grade'])], th)
            okg = True
            for gi, gv in enumerate(sorted(E['grade'])):
                for dec in IB.DECS:
                    cell = pg.locator(f'table[data-table=cat-group] tr[data-dec={dec}] td').nth(gi).inner_text(); okg &= close(nums(cell)[0], E['grade'][gv]['shares'][dec] * 100, 0.06)
                okg &= fnum(pg.locator('table[data-table=cat-group] tr[data-row=n] td').nth(gi).inner_text()) == E['grade'][gv]['n'] and fnum(pg.locator('table[data-table=cat-group] tr[data-row=participants] td').nth(gi).inner_text()) == E['grade'][gv]['parts']
            ck('sınıfa göre tablo: karar payları, karar ve katılımcı sayıları bağımsız', okg)
        # görünürlük farkı: iki karşılaştırma
        for cname, lbl in (('extreme', 'uç'), ('band', 'bant')):
            seg('vis-' + cname); g = E['gap'][cname]; txt = pg.inner_text('[data-field=gap]'); m = re.search(r'oranı ([^;]+); .*?\) ([^.]*?)\. Fark: (\S+) yüzde puan \(%95 aralık (\S+); (\S+)\)', txt)
            vals = [nums(m.group(i))[0] for i in range(1, 6)] if m else []
            ck(f'görünürlük farkı ({lbl}): yüksek/düşük oran, fark ve %95 aralık bağımsız', bool(m) and close(vals[0], g['pH'] * 100, 0.06) and close(vals[1], g['pL'] * 100, 0.06) and close(vals[2], g['diff'] * 100, 0.06) and close(vals[3], g['lo'] * 100, 0.06) and close(vals[4], g['hi'] * 100, 0.06), (txt, g))
            pt = pg.inner_text('[data-field=part]'); mm = re.search(r'Ortalama fark (\S+) \(bootstrap %95 aralık (\S+); (\S+); B = ([\d.]+), tohum (\d+)\)\. Daha çok savunan (\d+) \(%([\d,]+)\), fark yok (\d+) \(%([\d,]+)\), daha az savunan (\d+) \(%([\d,]+)\)', pt)
            ck(f'katılımcı düzeyi ({lbl}): ortalama, bootstrap aralığı (birebir RNG), işaret sayıları ve yüzdeleri bağımsız', bool(mm) and close(fnum(mm.group(1)), g['mean'], 0.0006) and close(fnum(mm.group(2)), g['boot'][0], 0.0006) and close(fnum(mm.group(3)), g['boot'][1], 0.0006) and fnum(mm.group(4)) == 1000 and int(mm.group(5)) == 12345
                and [int(mm.group(6)), int(mm.group(8)), int(mm.group(10))] == [g['pos'], g['zero'], g['neg']] and close(fnum(mm.group(7)), g['pos'] / g['m'] * 100, 0.06) and close(fnum(mm.group(9)), g['zero'] / g['m'] * 100, 0.06) and close(fnum(mm.group(11)), g['neg'] / g['m'] * 100, 0.06), (pt, g))
            hr = tbl('vis', 1); ck(f'katılımcı fark histogramı ({lbl}): 10 kutu sayıları bağımsız', [int(fnum(r[1])) for r in hr] == g['hist'], (hr, g['hist']))
            if g['skipped']: ck(f'katılımcı düzeyi ({lbl}): atlanan katılımcı notu', f'{g["skipped"]} katılımcı' in pg.inner_text('[data-card=vis]'))
        dr = tbl('vis', 0); okd = len(dr) == 5
        for r, l in zip(dr, range(5)): okd &= r[0] == f'{l}/4' and close(nums(r[1])[0], E['dose'][l]['p'] * 100, 0.06) and close(nums(r[2])[0], E['dose'][l]['lo'] * 100, 0.06) and close(nums(r[3])[0], E['dose'][l]['hi'] * 100, 0.06)
        ck('koşula göre kamusal karşı çıkma (oran ve %95 bant) bağımsız', okd, dr)
        hr = tbl('vis', 2); H = E['hidden']; exp_rows = [('Tüm koşullar', H['all'])] + [(f'{l}/4', H[l]) for l in range(5) if H[l]['n']]
        ck('görünmez destek payı: tüm koşullar + koşul başına pay ve %95 aralık bağımsız', len(hr) == len(exp_rows) and all(r[0] == nm and close(nums(r[1])[0], v['p'] * 100, 0.06) and close(nums(r[2])[0], v['lo'] * 100, 0.06) and close(nums(r[2])[1], v['hi'] * 100, 0.06) for r, (nm, v) in zip(hr, exp_rows)), hr)
        # karar süreleri
        txt = pg.inner_text('[data-field=rt-sum]'); mm = re.search(r'Ortanca (\S+) sn \(Q1–Q3: (\S+)–(\S+) sn\); P5–P95: (\S+)–(\S+) sn; n = ([\d.]+)\. Katılımcı ortancalarının ortancası: (\S+) sn', txt)
        ck('karar süresi özeti: ortanca, Q1–Q3, P5–P95, n, katılımcı ortancalarının ortancası bağımsız', bool(mm) and all(close(fnum(mm.group(i)), v / 1000, 0.0051) for i, v in ((1, R['median']), (2, R['q1']), (3, R['q3']), (4, R['p5']), (5, R['p95']), (7, E['rt_pmed']))) and fnum(mm.group(6)) == R['n'], (txt, R))
        fl = pg.inner_text('[data-field=rt-flags]'); ck('süre işaretleri: eksik/<1 sn/>120 sn sayıları bağımsız', [int(x) for x in re.findall(r': (\d+)', fl)] == [0, E['rt_flags']['fast'], E['rt_flags']['long']], fl)
        hr = tbl('rt', 0); ck('süre histogramı: 24 logaritmik kutunun sayıları bağımsız', [int(fnum(r[1])) for r in hr] == E['rt_hist'] and sum(E['rt_hist']) == E['rt']['n'], (hr, E['rt_hist']))
        seg('rt-cond'); br = tbl('rt', 1); okb = len(br) == 5
        for r, l in zip(br, range(5)): q = E['rt_cond'][l]; okb &= r[0] == f'{l}/4' and int(fnum(r[1])) == q['n'] and all(close(fnum(r[2 + i]), q[k] / 1000, 0.0051) for i, k in enumerate(['p5', 'q1', 'median', 'q3', 'p95']))
        ck('koşula göre kutu grafiği tablosu: n, P5, Q1, ortanca, Q3, P95 bağımsız', okb, br)
        seg('rt-dec'); br = tbl('rt', 1); okb = len(br) == 5
        for r, dec in zip(br, IB.DECS): q = E['rt_dec'][dec]; okb &= r[0] == DEC_TR[dec] and int(fnum(r[1])) == q['n'] and all(close(fnum(r[2 + i]), q[k] / 1000, 0.0051) for i, k in enumerate(['p5', 'q1', 'median', 'q3', 'p95']))
        ck('karara göre kutu grafiği tablosu bağımsız', okb, br); seg('rt-cond')
        orr = tbl('rt', 2); okr = len(orr) == len(E['by_order'])
        for r, o in zip(orr, E['by_order']): okr &= int(fnum(r[0])) == o['order'] and close(fnum(r[1]), o['rt']['median'] / 1000, 0.0051) and close(fnum(r[2]), o['rt']['q1'] / 1000, 0.0051) and close(fnum(r[3]), o['rt']['q3'] / 1000, 0.0051)
        ck('sunum sırasına göre ortanca süre ve Q1–Q3 bağımsız', okr, orr[:2])
        pr = tbl('rt', 3); ck('sunum sırasına göre kamusal karşı çıkma oranı bağımsız', len(pr) == len(E['by_order']) and all(int(fnum(r[0])) == o['order'] and close(nums(r[1])[0], o['pd'] * 100, 0.06) for r, o in zip(pr, E['by_order'])), pr[:2])
        # senaryolar
        H = E['het']; txt = pg.inner_text('[data-field=het]'); mm = re.search(r'F\((\d+); (\d+)\) = (\S+); p (.*?)\. Düzeltilmemiş χ²\((\d+)\) = (\S+) için p (.*)\.$', txt)
        ck('senaryolar arası fark: df, df2=G−df, düzeltilmiş F ve p, χ² ve p (bağımsız IRLS + CR1 + Hotelling düzeltmesi)', bool(mm) and int(mm.group(1)) == H['df'] and int(mm.group(2)) == H['df2'] and close(fnum(mm.group(3)), H['F'], 0.0051) and pstr_ok(mm.group(4), H['p']) and close(fnum(mm.group(6)), H['chi2'], 0.0051) and pstr_ok(mm.group(7), H['pchi']), (txt, H))
        rng = pg.inner_text('[data-field=sc-range]'); ck('senaryo aralığı notu: en düşük/en yüksek ve n', f'En düşük: {lo_s} ({"%" + format(rates[lo_s] * 100, ".1f").replace(".", ",")})' in rng and f'en yüksek: {hi_s}' in rng, rng)
        def sc_rows(): return tbl('sc', 0)
        sr = sc_rows(); ck('senaryo grafiği tablosu: her senaryonun oranı ve %95 aralığı bağımsız (senaryo no sırası)', [r[0] for r in sr] == E['scs'] and all(close(nums(r[1])[0], E['sc'][r[0]]['p'] * 100, 0.06) and close(nums(r[2])[0], E['sc'][r[0]]['lo'] * 100, 0.06) and close(nums(r[2])[1], E['sc'][r[0]]['hi'] * 100, 0.06) for r in sr), sr[:2])
        seg('heat-scenario'); seg('sc-desc'); sr = sc_rows(); exp = sorted(E['scs'], key=lambda s: -E['sc'][s]['p']); got = [r[0] for r in sr]
        ck('senaryo sıralaması "orana göre azalan"', all(E['sc'][a]['p'] >= E['sc'][b]['p'] - 1e-12 for a, b in zip(got, got[1:])) and set(got) == set(E['scs']) and got[0] == exp[0], got[:4])
        hs = tbl('heat', 0); ck('ısı haritası satırları senaryo sıralamasını izler (azalan)', [r[0] for r in hs] == got, [r[0] for r in hs][:4])
        seg('sc-asc'); sr = sc_rows(); got = [r[0] for r in sr]; ck('senaryo sıralaması "orana göre artan"', all(E['sc'][a]['p'] <= E['sc'][b]['p'] + 1e-12 for a, b in zip(got, got[1:])) and got[0] == min(E['scs'], key=lambda s: E['sc'][s]['p']), got[:4]); seg('sc-id')
        # ısı haritaları
        seg('heat-scenario'); hs = tbl('heat', 0); okh = [r[0] for r in hs] == E['scs'] and len(hs) == len(E['scs'])
        for r in hs:
            for l in range(5): n_, k_ = E['heat_sc'][r[0]][l]; okh &= close(nums(r[1 + l])[0], k_ / n_ * 100, 0.5 + 1e-9)
        ck('ısı haritası senaryo × koşul: tüm hücrelerin oranı bağımsız (tam sayıya yuvarlı)', okh, hs[:2]); ck('ısı haritası: hücre sayısı senaryo×5 (+1 seçim çerçevesi)', pg.locator('[data-card=heat] .chart svg rect[rx="3"]').count() == len(E['scs']) * 5 + 1, pg.locator('[data-card=heat] .chart svg rect[rx="3"]').count())
        seg('heat-decision'); hd = tbl('heat', 0); okh = [r[0] for r in hd] == [DEC_TR[d] for d in IB.DECS]
        for r, dec in zip(hd, IB.DECS):
            for l in range(5): okh &= close(nums(r[1 + l])[0], E['cond_cat'][l][dec]['p'] * 100, 0.06)
        ck('ısı haritası karar × koşul: koşul içi paylar bağımsız', okh, hd); ck('karar × koşul: her koşul sütunu %100', all(abs(sum(nums(r[1 + l])[0] for r in hd) - 100) < 0.3 for l in range(5)))
        seg('heat-transition'); ht = tbl('heat', 0); T = E['trans']; okh = len(ht) == 5
        for i, r in enumerate(ht):
            for j in range(5):
                exp_ = T['rows'][i][j]; okh &= close(nums(r[1 + j])[0], exp_ * 100, 0.5 + 1e-9) if sum(T['counts'][i]) else r[1 + j] == '—'
        ck('ısı haritası karar geçişleri: satır payları bağımsız (sunum sırasına göre ardışık kararlar)', okh, ht)
        rp = pg.inner_text('[data-field=repeat]'); ck('geçiş: tekrar oranı, beklenen tekrar, geçiş sayısı bağımsız', close(nums(rp)[0], T['repeat'] * 100, 0.06) and close(nums(rp)[1], T['expected'] * 100, 0.06) and nums(rp)[2] == T['N'], (rp, T['repeat'], T['expected'], T['N']))
        # örüntüler
        dr = tbl('pat', 0); ck('en sık verilen karar: katılımcı sayıları bağımsız (eşitlik = Karışık)', [int(fnum(r[1])) for r in dr] == [E['dom'][k] for k in IB.DECS + ['mixed']] and sum(E['dom'].values()) == E['participants'], (dr, E['dom']))
        et = pg.inner_text('[data-field=ent]'); Q = E['ent']['q']; me = re.search(r'2,32|\d,\d\d(?= = beş)', et); mq = re.search(r'Ortanca (\S+); Q1–Q3: (\S+)–(\S+)\.', et); mx = re.search(r'(\S+) = beş karar', et)
        ck('karar çeşitliliği: maksimum bit, ortanca, Q1–Q3 bağımsız', bool(mq) and bool(mx) and close(fnum(mx.group(1)), E['ent']['maxH'], 0.006) and close(fnum(mq.group(1)), Q['median'], 0.006) and close(fnum(mq.group(2)), Q['q1'], 0.006) and close(fnum(mq.group(3)), Q['q3'], 0.006), (et, Q))
        er = tbl('pat', 1); ck('karar çeşitliliği histogramı: 8 kutu bağımsız', [int(fnum(r[1])) for r in er] == E['ent']['hist'], (er, E['ent']['hist']))
        # toplulaştırma: kod yok
        ck('ekranda katılımcı kodu listelenmez', not re.search(r'\bK\d{3}\b', pg.inner_text('.beh')))

    E_all = IB.expected(D, ALL); verify_all(E_all, 'tam veri', full=True)

    # ——— 3) tooltip + klavye gezinme ———
    seg('heat-scenario'); pg.wait_for_selector('[data-card=heat] svg rect[tabindex="0"]'); pg.focus('[data-card=heat] svg rect[tabindex="0"]'); pg.wait_for_timeout(150)
    flat = lambda: re.sub(r'\s+', ' ', pg.inner_text('[data-card=heat] .tip.on')); tip = flat(); n0, k0 = E_all['heat_sc']['S01'][0]; mt = re.search(r'n ([\d.]+) kamusal (\d+)', tip)
    check('klavye odağı: ilk hücre ipucu (S01 · 0/4, n ve kamusal sayısı bağımsız)', 'S01 · 0/4' in tip and bool(mt) and fnum(mt.group(1)) == n0 and int(mt.group(2)) == k0, tip)
    pg.keyboard.press('ArrowRight'); pg.keyboard.press('ArrowDown'); pg.wait_for_timeout(120); tip = flat(); n1, k1 = E_all['heat_sc']['S02'][1]; mt = re.search(r'n ([\d.]+) kamusal (\d+)', tip)
    check('ok tuşları: S02 · 1/4 hücresi ve sayıları bağımsız', 'S02 · 1/4' in tip and bool(mt) and fnum(mt.group(1)) == n1 and int(mt.group(2)) == k1, tip)
    pg.keyboard.press('Tab'); pg.wait_for_timeout(100); check('odak ayrılınca ipucu kapanır', pg.locator('[data-card=heat] .tip.on').count() == 0)
    pg.locator('[data-card=sc] svg rect[tabindex="0"]').scroll_into_view_if_needed(); pg.wait_for_timeout(200); box = pg.locator('[data-card=sc] svg rect[tabindex="0"]').bounding_box(); pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + 14); pg.wait_for_timeout(150)
    check('fare ile orman grafiği ipucu: senaryo adı ve n görünür', pg.locator('[data-card=sc] .tip.on').count() == 1 and re.search(r'S\d\d', pg.inner_text('[data-card=sc] .tip.on')) is not None and 'n = ' in pg.inner_text('[data-card=sc] .tip.on'), pg.inner_text('[data-card=sc] .tip.on') if pg.locator('[data-card=sc] .tip.on').count() else 'yok'); pg.mouse.move(5, 5)

    # ——— 4) cihaz / kurum grup tabloları ———
    seg('cat-device'); th = [x.strip() for x in pg.locator('table[data-table=cat-group] thead th').all_inner_texts()][1:]; check('cihaza göre tablo: tek cihaz sınıfı (desktop) ve %100 toplam', th == ['desktop'] and abs(sum(nums(pg.locator(f'table[data-table=cat-group] tr[data-dec={d}] td').first.inner_text())[0] for d in IB.DECS) - 100) < 0.3, th)
    seg('cat-site'); th = [x.strip() for x in pg.locator('table[data-table=cat-group] thead th').all_inner_texts()][1:]; check('kuruma göre tablo: DKK-TEST', th == ['DKK-TEST'], th); seg('cat-grade')

    # ——— 5) filtreler: sınıf 9 → bağımsız yeniden hesap ———
    pg.click('[data-fid="f-grade-9"]'); pg.wait_for_function("document.querySelector('.beh-status [data-state=updating]') !== null || document.querySelector('.beh-status').innerText.includes('1.800')", timeout=15000); ready(); m9 = D.grade == 9
    check('filtre: sınıf 9 düğmesi basılı ve kapsam değişti', pg.get_attribute('[data-fid="f-grade-9"]', 'aria-pressed') == 'true' and pg.get_attribute('.beh-stack', 'data-run') != RUN1)
    verify_all(IB.expected(D, m9), 'sınıf 9')
    pg.click('[data-fid="f-half-first"]'); pg.wait_for_function("document.querySelector('.beh-status').innerText.includes('900')", timeout=15000); ready()
    verify_all(IB.expected(D, m9 & (D.order <= 15)), 'sınıf 9 + ilk yarı')
    check('Araştırma Merkezi ile ortak kapsam: filtre Araştırma sayfasında da seçili', (goto('research', '[data-fid="f-grade-9"]'), pg.get_attribute('[data-fid="f-grade-9"]', 'aria-pressed') == 'true')[1]); goto('behavior', '.beh'); ready()
    pg.click('[data-fid=f-clear]'); pg.wait_for_function("document.querySelector('.beh-status').innerText.includes('7.200')", timeout=15000); ready()
    verify_all(E_all, 'filtre temizlendi')

    # ——— 6) dışa aktarma ———
    seg('vis-band')
    with pg.expect_download() as dl: pg.click('[data-act=export]')
    dl.value.save_as(os.path.join(tmp, 'davranis.json')); ex = json.load(open(os.path.join(tmp, 'davranis.json'), encoding='utf-8')); raw_txt = open(os.path.join(tmp, 'davranis.json'), encoding='utf-8').read()
    bh = ex['behavior']; gb = E_all['gap']['band']
    check('JSON: biçim, tanımlar, kapsam, test kanalı uyarısı', ex['format'] == 'dkk-nexus-behavior/1' and ex['dataset']['test_mode'] is True and ex['scope'] == {'decisions': 7200, 'participants': 240} and 'visibility_gap' in ex['definitions'] and ex['field_data_warning'])
    check('JSON: görünürlük farkı, bootstrap aralığı, genel oran bağımsız hesapla aynı', close(bh['visibility']['contrasts']['band']['pooled']['diff'], gb['diff'], 1e-9) and close(bh['visibility']['contrasts']['band']['participant']['boot']['lo'], gb['boot'][0], 1e-9) and close(bh['visibility']['overall']['p'], E_all['pd']['p'], 1e-12))
    check('JSON: senaryo heterojenliği (F, p) bağımsız hesapla aynı', close(bh['scenarios']['heterogeneity']['F'], E_all['het']['F'], 1e-4) and close(bh['scenarios']['heterogeneity']['chi2'], E_all['het']['chi2'], 1e-4))
    CODES = {str(r['participant_code']) for r in RAW}; check('JSON: hiçbir katılımcı kodu ve ham satır alanı yok (yalnızca toplulaştırma)', len(CODES) == 240 and not any('"' + c + '"' in raw_txt for c in CODES) and not any(c in raw_txt for c in CODES) and not re.search(r'"(participant_code|rt_ms)"\s*:\s*("|\d)', raw_txt))
    with pg.expect_download() as dl: pg.click('[data-act=export-csv]')
    dl.value.save_as(os.path.join(tmp, 'senaryo.csv')); lines = open(os.path.join(tmp, 'senaryo.csv'), encoding='utf-8').read().strip().split('\n')
    check('CSV: 30 senaryo + başlık; oranlar bağımsız', len(lines) == 31 and lines[0].startswith('scenario_id,n_decisions') and all(close(float(l.split(',')[3]), E_all['sc'][l.split(',')[0]]['p'], 1e-9) and int(l.split(',')[1]) == E_all['sc'][l.split(',')[0]]['n'] for l in lines[1:]))

    # ——— 7) kalıcılık ———
    seg('vis-extreme'); seg('sc-desc'); seg('rt-dec'); seg('heat-transition'); seg('cat-device'); RUN2 = pg.get_attribute('.beh-stack', 'data-run')
    goto('threshold', '.thr-grid'); goto('behavior', '.beh-stack'); ready()
    check('sayfalar arası kalıcılık: seçimler korunur, sonuç yeniden hesaplanmaz', pg.get_attribute('.beh-stack', 'data-run') == RUN2 and all(pg.get_attribute(f'[data-act={a}]', 'aria-pressed') == 'true' for a in ['vis-extreme', 'sc-desc', 'rt-dec', 'heat-transition', 'cat-device']))
    seg('vis-band'); seg('sc-id'); seg('rt-cond'); seg('heat-scenario'); seg('cat-grade')

    # ——— 8) dil: EN ———
    pg.click('.seg button[lang=en]'); pg.wait_for_selector('.beh-stack'); ready(); etxt = pg.inner_text('.beh')
    check('EN: başlıklar', all(w in etxt for w in ['Behavior patterns', 'Decision categories', 'Visibility gap', 'Decision times', 'Scenario distributions', 'Heatmaps', 'Hidden support share']), etxt[:150])
    check('EN: Türkçe sızıntı yok', not any(w in etxt for w in ['Karar', 'Görünürlük', 'Senaryo', 'senaryo', 'Isı', 'Sınırlılıklar', 'katılımcı', 'Ortanca']), [w for w in ['Karar', 'Görünürlük', 'Senaryo', 'senaryo', 'Isı', 'Sınırlılıklar', 'katılımcı', 'Ortanca'] if w in etxt])
    check('EN: sayı biçimi (ondalık nokta, % sonda)', re.search(r'\d+\.\d%', pg.inner_text('[data-tile=pd]')) is not None and '7,200' in pg.inner_text('[data-tile=dec]'), pg.inner_text('[data-tile=pd]'))
    check('EN: görünürlük cümlesi ve tanım', 'percentage points' in pg.inner_text('[data-field=gap]') and 'Definition (software definition)' in pg.inner_text('[data-card=vis]'))
    pg.click('.seg button[lang=tr]'); pg.wait_for_selector('.beh-stack'); ready()

    # ——— 9) mobil + geniş ekran ———
    for w, hgt in [(390, 800), (1920, 1080)]:
        pg.set_viewport_size({'width': w, 'height': hgt}); pg.wait_for_timeout(900)
        ov = pg.evaluate("document.documentElement.scrollWidth - window.innerWidth"); wide = pg.evaluate("[...document.querySelectorAll('.beh *')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1 && !e.closest('.table-wrap') && !e.closest('.tabs') && !e.closest('svg') && getComputedStyle(e).position !== 'fixed').map(e => e.tagName + '.' + e.className).slice(0, 5)")
        check(f'{w} px: yatay taşma yok', ov <= 0 and not wide, (ov, wide))
        small = pg.evaluate("[...document.querySelectorAll('.beh button, .beh a.btn, .beh summary')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 30).map(e => e.textContent.trim().slice(0, 30)).slice(0, 6)")
        check(f'{w} px: dokunma hedefleri ≥ 30 px', not small, small)
        ncharts = pg.locator('.beh .chart svg').count(); check(f'{w} px: grafikler çizili ve genişlikleri kabın içinde', ncharts >= 12 and pg.evaluate("[...document.querySelectorAll('.beh .chart svg')].every(s => s.getBoundingClientRect().width <= s.parentElement.getBoundingClientRect().width + 2)"), ncharts)
    pg.screenshot(path='/tmp/shots/beh-1920.png', full_page=True); pg.set_viewport_size({'width': 390, 'height': 800}); pg.wait_for_timeout(700); pg.screenshot(path='/tmp/shots/beh-mobile.png', full_page=True); pg.set_viewport_size({'width': 1440, 'height': 950}); pg.wait_for_timeout(600)

    # ——— 10) kısmi veri: yalnızca zorunlu sütunlar + public_defend (karar/süre/sıra yok) ———
    pg.click('.nav-item[href="#/research"]'); pg.click('[data-fid=a-remove]'); pg.click('[data-fid=cf-yes]'); pg.wait_for_selector('.drop')
    csv_lines = ['participant_code,scenario_id,defender_count,public_defend'] + [f'{r["participant_code"]},{r["scenario_id"]},{r["defender_count"]},{r["public_defend"]}' for r in RAW]
    pg.set_input_files('input[type=file][accept^=".xlsx"]', files=[{'name': 'kismi.csv', 'mimeType': 'text/csv', 'buffer': '\n'.join(csv_lines).encode()}]); pg.wait_for_function("document.querySelector('.st-done') !== null && !document.querySelector('.st-running')", timeout=40000); pg.wait_for_timeout(800)
    goto('behavior', '.beh'); pg.wait_for_selector('.beh-stack', timeout=20000); pg.wait_for_selector('[data-card=sc] .chart svg', timeout=20000); pg.wait_for_timeout(600)
    check('kısmi veri: karar kategorisi/süre/örüntü bölümleri "yok" der, uydurma değer göstermez', all(pg.locator(f'[data-card={c}] [data-state=none]').count() >= 1 for c in ['cat', 'rt', 'pat']) and pg.locator('[data-card=cat] .chart').count() == 0 and pg.locator('[data-card=rt] .chart').count() == 0 and pg.locator('[data-card=pat] .chart').count() == 0)
    check('kısmi veri: ısı haritası "karar" ve "geçiş" sekmeleri yok iletisi verir', (seg('heat-decision'), 'Karar kategorisi olmadığından' in pg.inner_text('[data-card=heat]'))[1] and (seg('heat-transition'), 'geçiş haritası yok' in pg.inner_text('[data-card=heat]'))[1]); seg('heat-scenario')
    seg('vis-band'); g = IB.gap(D, ALL, [0, 1], [3, 4], 1000, 12345); txt = pg.inner_text('[data-field=gap]'); mm = re.search(r'oranı ([^;]+); .*?\) ([^.]*?)\. Fark: (\S+) yüzde puan', txt)
    check('kısmi veri: görünürlük farkı yine bağımsız hesapla aynı; görünmez destek payı "hesaplanamaz" der', bool(mm) and close(nums(mm.group(3))[0], g['diff'] * 100, 0.06) and 'görünmez destek payı hesaplanamaz' in pg.inner_text('[data-card=vis]'), txt)
    Hh = IB.hetero(D, ALL); txt = pg.inner_text('[data-field=het]'); check('kısmi veri: senaryolar arası fark yine bağımsız hesapla aynı', close(nums(re.search(r'= (\S+); p', txt).group(1))[0], Hh['F'], 0.0051), txt)
    check('kısmi veri: kutucuk "ortanca karar süresi" boş (—) ve nedeni yazılı', pg.inner_text('[data-tile=rt]').split('\n')[0].strip() == '—' and 'karar süresi' in pg.inner_text('[data-tile=rt]'))

    # ——— 11) veri kaldırılınca boş durum; ağ + konsol ———
    pg.click('.nav-item[href="#/research"]'); pg.click('[data-fid=a-remove]'); pg.click('[data-fid=cf-yes]'); pg.wait_for_selector('.drop'); goto('behavior', '.beh-empty')
    check('veri kaldırılınca Davranış boş duruma döner (sonuç/tablo kalmaz)', pg.locator('.beh table').count() == 0 and pg.locator('.beh .chart').count() == 0 and pg.locator('.beh-tiles').count() == 0)
    ext = [u for u in reqs if not (u.startswith(BASE) or u.startswith('blob:') or u.startswith('data:'))]; check('ağ: dış istek yok (yalnızca yerel sunucu)', not ext, ext[:3])
    bad = [l for l in logs if 'favicon' not in l]; check('konsol: hata/uyarı yok', not bad, bad[:3])
    b.close()
print(f'\n{NCHK[0]} denetim; ' + ('HEPSİ GEÇTİ' if not fails else f'{len(fails)} BAŞARISIZ: {fails}')); sys.exit(1 if fails else 0)
