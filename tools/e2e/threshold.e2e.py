# Eşik Analizi ekranı uçtan uca testi (gerçek Chrome). Sunucu: node tools/serve.js 8080
# Ekrandaki her sayı, motorun çıktısı ile DEĞİL, bu dosyadaki BAĞIMSIZ numpy/scipy uygulamasıyla karşılaştırılır
# (Newton-Raphson lojistik, CR1 küme-sağlam kovaryans, Wald, Holm, küme-bootstrap).
import sys, os, re, csv, io, json, random
from collections import Counter, defaultdict
import numpy as np
from scipy.stats import chi2 as chi2d, norm
import openpyxl
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:8080'; fails = []
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def tr_num(x, d): return f'{x:.{d}f}'.replace('.', ',')
def check(name, cond, extra=''):
    print(('OK   ' if cond else 'FAIL ') + name + (' — ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)

# ——— bağımsız istatistik uygulaması ———
def fit_logit(X, y):
    b = np.zeros(X.shape[1])
    for _ in range(200):
        p = 1 / (1 + np.exp(-(X @ b))); H = X.T @ (X * (p * (1 - p))[:, None]); step = np.linalg.solve(H, X.T @ (y - p)); b = b + step
        if np.abs(step).max() < 1e-12: break
    p = 1 / (1 + np.exp(-(X @ b))); ll = float(np.sum(y * np.log(p) + (1 - y) * np.log(1 - p)))
    return b, p, ll, np.linalg.inv(X.T @ (X * (p * (1 - p))[:, None]))
def cr1(X, y, p, bread, cl):
    codes = {c: i for i, c in enumerate(dict.fromkeys(cl))}; G = len(codes); n, q = X.shape
    S = np.zeros((G, q)); np.add.at(S, [codes[c] for c in cl], X * (y - p)[:, None])
    return (G / (G - 1)) * ((n - 1) / (n - q)) * bread @ (S.T @ S) @ bread
DESIGN = {'linear': lambda k: [1, k], 'quadratic': lambda k: [1, k, k * k], 'hinge1': lambda k: [1, k, max(0, k - 1)], 'hinge2': lambda k: [1, k, max(0, k - 2)],
          'hinge3': lambda k: [1, k, max(0, k - 3)], 'categorical': lambda k: [1 if k == l else 0 for l in range(5)]}
def expected(lv, y, cl):
    lv = np.array(lv); y = np.array(y, float); n = len(y); out = {'models': {}, 'fitted': {}}; fits = {}
    for name, f in DESIGN.items():
        X = np.array([f(k) for k in lv], float); b, p, ll, bread = fit_logit(X, y); fits[name] = (X, b, p, bread)
        out['models'][name] = {'k': X.shape[1], 'll': ll, 'aic': -2 * ll + 2 * X.shape[1], 'bic': -2 * ll + X.shape[1] * np.log(n)}
        out['fitted'][name] = [1 / (1 + np.exp(-(np.array(f(k), float) @ b))) for k in range(5)]
    ma = min(m['aic'] for m in out['models'].values()); mb = min(m['bic'] for m in out['models'].values())
    for m in out['models'].values(): m['daic'] = m['aic'] - ma; m['dbic'] = m['bic'] - mb
    X, b, p, bread = fits['linear']; V = cr1(X, y, p, bread, cl); est, se = b[1], np.sqrt(V[1, 1]); z = est / se
    out['slope'] = {'est': est, 'se': se, 'z': z, 'p': 2 * norm.sf(abs(z)), 'or': np.exp(est), 'lo': np.exp(est - 1.96 * se), 'hi': np.exp(est + 1.96 * se)}
    X, b, p, bread = fits['categorical']; V = cr1(X, y, p, bread, cl)
    C = np.array([[1, -2, 1, 0, 0], [0, 1, -2, 1, 0], [0, 0, 1, -2, 1]], float); Cb = C @ b; chi = float(Cb @ np.linalg.solve(C @ V @ C.T, Cb))
    out['nl'] = {'chi2': chi, 'p': float(chi2d.sf(chi, 3))}
    cells = [(int(np.sum(lv == k)), int(y[lv == k].sum())) for k in range(5)]; out['cells'] = cells; P = [c[1] / c[0] for c in cells]; out['P'] = P
    raw = []; tr = []
    for t in range(1, 5):
        c = np.zeros(5); c[t] = 1; c[t - 1] = -1; e = c @ b; s = float(np.sqrt(c @ V @ c)); raw.append(2 * norm.sf(abs(e / s))); tr.append({'logit': e, 'se': s})
    order = sorted(range(4), key=lambda i: raw[i]); run = 0; holm = [0] * 4
    for r, i in enumerate(order): run = max(run, min(1, (4 - r) * raw[i])); holm[i] = run
    for i, x in enumerate(tr):
        x['p'] = raw[i]; x['holm'] = holm[i]; x['diff'] = (P[i + 1] - P[i]) * 100; x['h'] = 2 * np.arcsin(np.sqrt(P[i + 1])) - 2 * np.arcsin(np.sqrt(P[i]))
    out['tr'] = tr; out['best_inc'] = int(np.argmax([P[i + 1] - P[i] for i in range(4)]))
    return out
def cluster_boot_ci(lv, y, cl, B=2000, seed=99):
    codes = {c: i for i, c in enumerate(dict.fromkeys(cl))}; G = len(codes); N = np.zeros((G, 5)); S = np.zeros((G, 5))
    for k, yy, c in zip(lv, y, cl): N[codes[c], k] += 1; S[codes[c], k] += yy
    rng = np.random.default_rng(seed); ps = []
    for _ in range(B):
        idx = rng.integers(0, G, G); n = N[idx].sum(0); s = S[idx].sum(0)
        if (n > 0).all(): ps.append(s / n)
    ps = np.array(ps); return np.percentile(ps, 2.5, axis=0) * 100, np.percentile(ps, 97.5, axis=0) * 100

# ——— ekran okuma yardımcıları ———
NUM = re.compile(r'[−-]?\d[\d.]*(?:,\d+)?')
def nums(text):
    out = []
    for m in NUM.findall(text.replace('−', '-').replace('−', '-')):
        s = m.replace('.', '').replace(',', '.'); out.append(float(s))
    return out
def first(text): return nums(text)[0]
def close(a, b, tol): return abs(a - b) <= tol
def row_cells(pg, sel): return [c.strip() for c in pg.locator(sel + ' td').all_inner_texts()]
def pcell_ok(txt, exp):  # ekran "<0,001" ya da 3 ondalık
    return (exp < 0.001) if txt.startswith('<') else close(first(txt), exp, 0.0006)

def verify_page(pg, label, exp, full=True):
    cells = [row_cells(pg, f'tr[data-cell="{i}"]') for i in range(5)]
    ok = all(int(c[1].replace('.', '')) == exp['cells'][i][0] and int(c[2].replace('.', '')) == exp['cells'][i][1] and close(first(c[3]), exp['P'][i] * 100, 0.051) for i, c in enumerate(cells))
    check(f'{label}: koşul hücreleri (n, k, oran) bağımsız hesapla aynı', ok, cells)
    if not full: return
    nl = row_cells(pg, 'tr[data-row=nonlin]'); check(f'{label}: doğrusallıktan sapma χ²={exp["nl"]["chi2"]:.2f} p={exp["nl"]["p"]:.3f}', close(first(nl[3].split('=')[1]), exp['nl']['chi2'], 0.006) and pcell_ok(nl[4], exp['nl']['p']), nl)
    sl = row_cells(pg, 'tr[data-row=slope]'); check(f'{label}: doğrusal eğim/SE/z/p', close(first(sl[1]), exp['slope']['est'], 0.0006) and close(first(sl[2]), exp['slope']['se'], 0.0006) and close(first(sl[3].split('=')[1]), exp['slope']['z'], 0.006) and pcell_ok(sl[4], exp['slope']['p']), (sl, exp['slope']))
    orr = row_cells(pg, 'tr[data-row=or]'); lo_hi = nums(orr[2]); check(f'{label}: odds oranı ve %95 aralığı', close(first(orr[1]), exp['slope']['or'], 0.006) and close(lo_hi[0], exp['slope']['lo'], 0.006) and close(lo_hi[1], exp['slope']['hi'], 0.006), (orr, exp['slope']))
    bad = []
    for name, m in exp['models'].items():
        c = row_cells(pg, f'tr[data-model={name}]')
        if not (int(first(c[1])) == m['k'] and close(first(c[2]), m['ll'], 0.051) and close(first(c[3]), m['aic'], 0.051) and close(first(c[4]), m['daic'], 0.051) and close(first(c[5]), m['bic'], 0.051) and close(first(c[6]), m['dbic'], 0.051)): bad.append((name, c, m))
    check(f'{label}: 6 modelin log-olabilirlik/AIC/BIC/Δ değerleri', not bad, bad[:1])
    best = [r for r in pg.locator('tr[data-model]').all() if 'en düşük' in r.inner_text()]; bm = min(exp['models'], key=lambda n: exp['models'][n]['aic'])
    check(f'{label}: en düşük AIC işareti {bm} satırında', pg.locator(f'tr[data-model={bm}] .best').count() >= 1)
    bad = []
    for i, x in enumerate(exp['tr']):
        c = row_cells(pg, f'tr[data-step="{i}"]')
        if not (close(first(c[1]), x['logit'], 0.006) and close(first(c[2]), x['se'], 0.006) and pcell_ok(c[3], x['p']) and pcell_ok(c[4], x['holm']) and close(first(c[6]), x['diff'], 0.051) and close(first(c[8]), x['h'], 0.006) and (('anlamlı değil' not in c[5]) == (x['holm'] < 0.05))): bad.append((i, c, x))
    check(f'{label}: 4 geçiş (logit farkı, SE, ham/Holm p, fark, Cohen h, sonuç)', not bad, bad[:1])

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 950}, accept_downloads=True); pg = ctx.new_page(); logs = []; reqs = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: logs.append('pageerror: ' + str(e)))
    pg.on('request', lambda r: reqs.append(r.url))

    # 1) ilk açılış: boş durum, hiçbir sayı/grafik yok
    pg.goto(BASE + '/#/threshold'); pg.wait_for_selector('.thr'); pg.wait_for_timeout(700)
    check('boş durum kartı görünür', pg.locator('.thr-empty').count() == 1 and 'Analiz için veri bekleniyor' in pg.inner_text('.thr-empty'))
    check('boş durumda tablo/grafik/sonuç yok', pg.locator('.thr table').count() == 0 and pg.locator('.thr svg.chart, .thr .chart').count() == 0 and pg.locator('.thr .verdict').count() == 0)
    check('boş durumda ekran metninde yüzde/olasılık değeri yok', re.search(r'\d+[.,]\d+\s*%|%\s*\d+|p\s*[=<]', pg.inner_text('.thr-body')) is None, pg.inner_text('.thr-body')[:200])
    check('karar kuralı ve 5 koşul uyarısı görünür', 'kritik geçiş raporlanmaz' in pg.inner_text('.thr .rule') and 'iddia edilemez' in pg.inner_text('.thr .rule'))
    check('Araştırma Merkezi bağlantısı var', pg.locator('.thr-empty a[href="#/research"]').count() == 1)
    check('kenar çubuğunda Eşik analizi "geliştirmede" etiketi yok', pg.locator('.nav-item[href="#/threshold"] .tag').count() == 0)
    check('test verisi otomatik yüklenmedi (istek yok)', not any('test-data' in u for u in reqs))

    # 2) test verisi → bağımsız beklenen değerler
    wb = openpyxl.load_workbook('test-data/DKK_NEXUS_Panel_Test_Verisi.xlsx', read_only=True, data_only=True)
    best = max(wb.worksheets, key=lambda ws: ws.max_row or 0); it = best.iter_rows(values_only=True); head = [str(x) for x in next(it)]
    ix = {k: head.index(k) for k in ['participant_code', 'defender_count', 'public_defend', 'grade']}; rows = [r for r in it if r[ix['participant_code']]]
    LV = [int(r[ix['defender_count']]) for r in rows]; Y = [int(r[ix['public_defend']]) for r in rows]; CL = [str(r[ix['participant_code']]) for r in rows]
    E = expected(LV, Y, CL); print('beklenen (tam veri): χ²=%.3f p=%.3f eğim=%.4f' % (E['nl']['chi2'], E['nl']['p'], E['slope']['est']))
    pg.click('.nav-item[href="#/research"]'); pg.wait_for_selector('[data-fid=test]'); pg.click('[data-fid=test]'); pg.wait_for_selector('.st-done', timeout=30000)
    pg.click('.nav-item[href="#/threshold"]'); pg.wait_for_selector('.thr-grid .verdict', timeout=15000); pg.wait_for_selector('.thr .chart svg', timeout=10000); pg.wait_for_timeout(600)
    # ilk ekran: sonuç ve grafik birlikte, ayrıntılar sekmede; ardından "Tümü" ile bütün tablolar denetlenir
    check('ilk ekran: sonuç kartı ve doz–yanıt grafiği 900 px yüksekliğin içinde', pg.evaluate("(() => { const v = document.querySelector('#thr-v').closest('section').getBoundingClientRect(), c = document.querySelector('section[aria-labelledby=thr-d] .chart svg').getBoundingClientRect(); return v.top < 900 && c.bottom <= 900 + 40; })()"))
    check('ayrıntı sekmeleri: varsayılan Sınamalar; model tablosu gizli', pg.get_attribute('[data-tab=tests]', 'aria-selected') == 'true' and not pg.is_visible('section[aria-labelledby=thr-m]'))
    pg.focus('[data-tab=tests]'); pg.keyboard.press('ArrowRight'); check('sekmeler: → ile sonraki sekme (Model karşılaştırması) açılır', pg.get_attribute('[data-tab=models]', 'aria-selected') == 'true' and pg.is_visible('section[aria-labelledby=thr-m]'))
    pg.click('[data-tab=all]'); pg.wait_for_timeout(300)
    sc = pg.inner_text('.thr .scope'); check('kapsam: 7.200 karar · 240 katılımcı', '7.200 karar' in sc and '240 katılımcı' in sc and 'Tüm veri kullanılıyor' in sc and 'Bootstrap 1.000' in sc, sc)
    check('test modu uyarısı görünür, bilimsel bulgu değil denir', 'bilimsel bulgu değildir' in pg.inner_text('.thr .banner.test'))
    kind = pg.get_attribute('.thr .verdict', 'data-kind'); vt = pg.inner_text('.thr .verdict')
    exp_kind = 'nonlinear_supported' if E['nl']['p'] < 0.05 else ('reverse_effect' if (E['slope']['est'] < 0 and E['slope']['p'] < 0.05) else ('monotone_logit_linear' if E['slope']['p'] < 0.05 else 'no_effect'))
    if E['slope']['est'] < 0 and E['slope']['p'] < 0.05: exp_kind = 'reverse_effect'
    check(f'karar türü bağımsız hesapla aynı ({exp_kind})', kind == exp_kind, kind)
    if exp_kind in ('monotone_logit_linear', 'no_effect'): check('"belirgin bir kritik geçiş örüntüsünü desteklememektedir" cümlesi birebir', 'Mevcut veriler belirgin bir kritik geçiş örüntüsünü desteklememektedir.' in vt, vt)
    check('kesin eşik değeri iddiası yok (karar metninde %62,5 / "eşik değeri bulundu" geçmez)', '62,5' not in vt and 'bulundu' not in vt)
    verify_page(pg, 'tam veri', E)
    # bootstrap: bağımsız küme-bootstrap ile %95 aralıklar (farklı RNG; MC hatası içinde)
    lo, hi = cluster_boot_ci(LV, Y, CL); ci_ok = True; ci_txt = []
    for i in range(5):
        c = row_cells(pg, f'tr[data-cell="{i}"]'); a = nums(c[4]); ci_txt.append((a, round(lo[i], 1), round(hi[i], 1)))
        ci_ok &= close(a[0], lo[i], 0.8) and close(a[1], hi[i], 0.8) and a[0] <= E['P'][i] * 100 <= a[1]
    check('bootstrap %95 aralıkları bağımsız küme-bootstrap ile ±0,8 puan içinde ve gözlenen oranı içeriyor', ci_ok, ci_txt)
    check('bootstrap künyesi: 1.000 tekrar · 240 küme · geçerli 1.000', '1.000 tekrar · 240 katılımcı kümesi · geçerli tekrar 1.000' in pg.inner_text('section[aria-labelledby=thr-b]'))
    # bootstrap tablo görünümü: paylar toplamı %100
    pg.click('section[aria-labelledby=thr-b] button:has-text("Tablo görünümü")'); vals = [first(c) for c in pg.locator('section[aria-labelledby=thr-b] table.data tbody td:nth-child(2)').all_inner_texts()]
    check('bootstrap en büyük artış payları 4 geçiş ve toplam ≈ %100', len(vals) == 4 and close(sum(vals), 100, 0.25), vals)

    # 3) doz–yanıt grafiği: tablo görünümü ve model eğrisi seçimi
    pg.click('section[aria-labelledby=thr-d] button:has-text("Tablo görünümü")'); pg.wait_for_selector('section[aria-labelledby=thr-d] table.data')
    hdr = pg.locator('section[aria-labelledby=thr-d] table.data thead th').all_inner_texts(); body = [[c.strip() for c in r.locator('td').all_inner_texts()] for r in pg.locator('section[aria-labelledby=thr-d] table.data tbody tr').all()]
    check('grafik tablo görünümü: gözlenen oranlar bağımsız oranlarla aynı', all(close(first(body[i][1]), E['P'][i] * 100, 0.051) for i in range(5)), body)
    check('grafik tablo görünümü: doğrusal uyum bağımsız modelle aynı', 'Doğrusal uyum' in hdr and all(close(first(body[i][2]), E['fitted']['linear'][i] * 100, 0.051) for i in range(5)), (hdr, body))
    pg.click('section[aria-labelledby=thr-d] button:has-text("Grafik görünümü")'); pg.click('[data-curve=hinge2]'); pg.wait_for_timeout(300)
    check('model seçimi: düğme basılı durumu güncellendi', pg.get_attribute('[data-curve=hinge2]', 'aria-pressed') == 'true' and pg.get_attribute('[data-curve=none]', 'aria-pressed') == 'false')
    check('model seçimi: efsanede "Kırılma: k > 2 uyumu" var', 'Kırılma: k > 2 uyumu' in pg.inner_text('section[aria-labelledby=thr-d] .legend'))
    pg.click('section[aria-labelledby=thr-d] button:has-text("Tablo görünümü")'); body = [[c.strip() for c in r.locator('td').all_inner_texts()] for r in pg.locator('section[aria-labelledby=thr-d] table.data tbody tr').all()]
    check('seçilen kırılma modeli eğrisi bağımsız hesapla aynı', all(close(first(body[i][3]), E['fitted']['hinge2'][i] * 100, 0.051) for i in range(5)), body)
    pg.click('section[aria-labelledby=thr-d] button:has-text("Grafik görünümü")'); pg.wait_for_timeout(250)
    check('seçilen eğri kesikli çizgi olarak çiziliyor (renk tek başına anlam taşımıyor)', pg.locator('section[aria-labelledby=thr-d] svg path[stroke-dasharray]').count() >= 2)
    pg.focus('section[aria-labelledby=thr-d] [role=application]'); pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(200)
    check('klavye: oklarla grafikte ipucu açılıyor', pg.locator('section[aria-labelledby=thr-d] .tip.on').count() == 1 and '1/4' in pg.inner_text('section[aria-labelledby=thr-d] .tip.on'), pg.inner_text('section[aria-labelledby=thr-d] .tip'))
    check('yöntem açıklaması 5 başlık, sınırlılıklar 5 madde', pg.locator('.how h3').count() == 5 and pg.locator('.thr .lim li').count() == 5)
    check('AIC/BIC notu "yalnızca betimsel" diyor', 'yalnızca betimseldir' in pg.inner_text('section[aria-labelledby=thr-m]'))

    # 3g) GLMM duyarlılık kartı: bağımsız Python referansı (verify/glmm_reference.py, yamuk kuralı integrali) ile aynı eğim/σ
    pg.wait_for_selector('[data-g=agree]', timeout=60000)
    gt = pg.inner_text('section[aria-labelledby=thr-g]')
    import subprocess as _sp
    _groups = {}
    for i in range(len(LV)): _groups.setdefault(CL[i], {}).setdefault(LV[i], [0, 0]); _groups[CL[i]][LV[i]][0] += 1; _groups[CL[i]][LV[i]][1] += Y[i]
    _gin = [[[[1, k], c[0], c[1]] for k, c in sorted(g.items())] for _, g in sorted(_groups.items())]
    _py = json.loads(_sp.run([sys.executable, '-I', os.path.join(ROOT, 'verify/glmm_reference.py')], input=json.dumps({'groups': _gin}), capture_output=True, text=True).stdout)
    check('GLMM kartı: eğim ve σ bağımsız Python referansıyla aynı (3 basamak)', tr_num(_py['beta'][1], 3) in gt and tr_num(_py['sigma'], 2) in gt, (_py, gt[:300]))
    check('GLMM kartı: LRT (3 sd), ICC, uyum notu ve "karar kuralı buna dayanmaz" açıklaması', '3 sd' in gt and 'ICC' in gt and 'aynı sonuca varıyor' in gt and 'küme-sağlam analize dayanır' in gt)
    check('GLMM kartı: doğrulama satırı yalnızca sentetik test verisi için iddiada bulunur', 'sentetik test verisinde' in gt and 'Gerçek veride' in gt)

    # 4) dışa aktarma
    with pg.expect_download() as d: pg.click('[data-act=export]')
    ex = json.load(open(d.value.path(), encoding='utf-8'))
    check('dışa aktarma: biçim, test modu, saha verisi uyarısı', ex['format'] == 'dkk-nexus-threshold/1' and ex['dataset']['test_mode'] is True and ex['field_data_warning'] and ex['scope']['decisions'] == 7200)
    check('dışa aktarma: hücreler ve kategorik uyum gözlenen oranlara eşit', [c['n'] for c in ex['threshold']['cells']] == [c[0] for c in E['cells']] and all(close(a, b2, 1e-6) for a, b2 in zip(ex['threshold']['fitted_probabilities']['categorical'], E['P'])))
    check('dışa aktarma: doğrusal uyum bağımsız modelle aynı (1e-6)', all(close(a, b2, 1e-6) for a, b2 in zip(ex['threshold']['fitted_probabilities']['linear'], E['fitted']['linear'])))
    check('dışa aktarma: künye SHA-256 içeriyor', bool(ex['manifest']) and re.search(r'[0-9a-f]{64}', json.dumps(ex['manifest'])) is not None)

    # 5) filtre (Araştırma Merkezi) → eşik ekranı alt küme ile yeniden hesaplanır
    g9 = [i for i, r in enumerate(rows) if int(r[ix['grade']]) == 9]; E9 = expected([LV[i] for i in g9], [Y[i] for i in g9], [CL[i] for i in g9])
    pg.click('.nav-item[href="#/research"]'); pg.wait_for_selector('[data-fid="f-grade-9"]'); pg.click('[data-fid="f-grade-9"]')
    pg.wait_for_function(f"document.querySelector('.filters .note-s').innerText.includes('{len(g9):,}'.replace(',', '.'))", timeout=15000); pg.wait_for_selector('.st-done'); pg.wait_for_timeout(500)
    pg.click('.nav-item[href="#/threshold"]'); pg.wait_for_selector('.thr-grid .verdict'); pg.wait_for_timeout(900)
    sc = pg.inner_text('.thr .scope'); check(f'filtre: kapsam {len(g9):,} karar ve filtre açıklaması'.replace(',', '.'), f'{len(g9):,}'.replace(',', '.') + ' karar' in sc and 'Filtre uygulanmış' in sc and 'grade' in sc, sc)
    verify_page(pg, '9. sınıf filtresi', E9)
    pg.click('.nav-item[href="#/research"]'); pg.click('[data-fid="f-clear"]'); pg.wait_for_function("document.querySelector('.filters .note-s').innerText.includes('7.200')", timeout=15000); pg.wait_for_selector('.st-done')

    # 6) EN
    pg.click('.nav-item[href="#/threshold"]'); pg.wait_for_selector('.thr-grid .verdict'); pg.click('.seg button:has-text("EN")'); pg.wait_for_selector('.thr h1:has-text("Threshold Analysis")'); pg.wait_for_selector('.thr .chart svg'); pg.wait_for_timeout(600)
    txt = pg.inner_text('.thr'); check('EN: sonuç, sınırlılık ve model karşılaştırması İngilizce', 'do not support a distinct critical-transition pattern' in txt and 'five discrete conditions' in txt and 'Model comparison' in txt and 'descriptive only' in txt)
    check('EN: ham anahtar ya da Türkçe kalıntı yok', re.search(r'\bthr\.[a-z]', txt) is None and 'Sınırlılıklar' not in txt and 'Gözlenen' not in txt, re.findall(r'\bthr\.[a-z.0-9A-Z]+', txt)[:3])
    check('EN: ondalık ayracı nokta (tablo sayıları)', re.search(r'\d,\d', pg.inner_text('tr[data-row=slope]')) is None, pg.inner_text('tr[data-row=slope]'))
    pg.click('.seg button:has-text("TR")'); pg.wait_for_selector('.thr h1:has-text("Eşik Analizi")'); pg.wait_for_timeout(500)

    # 7) sentetik CSV'ler: doğrusal olmayan / ters / yetersiz
    def make(levels_p, levels=(0, 1, 2, 3, 4), n_p=60, seed=5):
        rnd = random.Random(seed); out = io.StringIO(); w = csv.writer(out); w.writerow(['participant_code', 'scenario_id', 'defender_count', 'decision']); recs = []
        for pi in range(1, n_p + 1):
            for s in range(30):
                k = levels[s % len(levels)]; yes = rnd.random() < levels_p[k]; w.writerow([f'Z{pi:03d}', f'S{s:02d}', k, 'public_defend' if yes else rnd.choice(['silent', 'report', 'private_support', 'support_aggressor'])]); recs.append((k, int(yes), f'Z{pi:03d}'))
        return out.getvalue(), recs
    def upload(name, text):
        pg.click('.nav-item[href="#/research"]'); pg.wait_for_selector('input[type=file]', state='attached')
        pg.set_input_files('input[type=file][accept^=".xlsx"]', files=[{'name': name, 'mimeType': 'text/csv', 'buffer': text.encode()}]); pg.wait_for_function("document.querySelector('.st-done') !== null && !document.querySelector('.st-running')", timeout=30000); pg.wait_for_timeout(700)
        pg.click('.nav-item[href="#/threshold"]'); pg.wait_for_selector('.thr-grid .verdict', timeout=15000); pg.wait_for_timeout(900)
    # 7a) açık doğrusal olmayan sıçrama (2/4 → 3/4)
    text, recs = make({0: .10, 1: .12, 2: .15, 3: .70, 4: .75}); En = expected([r[0] for r in recs], [r[1] for r in recs], [r[2] for r in recs]); upload('sicrama.csv', text)
    check('sıçramalı veri: bağımsız χ² testi p<0,05 (beklenti doğrulandı)', En['nl']['p'] < 0.05 and En['best_inc'] == 2, En['nl'])
    vt = pg.inner_text('.thr .verdict'); check('sıçramalı veri: karar "doğrusallıktan sapma desteklenmektedir"', pg.get_attribute('.thr .verdict', 'data-kind') == 'nonlinear_supported' and 'doğrusallıktan sapma desteklenmektedir' in vt and 'kanıtlamaz' in vt, vt)
    check('sıçramalı veri: en büyük artış 2/4 → 3/4 olarak bildiriliyor', 'En büyük gözlenen artış 2/4 → 3/4' in pg.inner_text('.thr #thr-v').replace('\n', ' ') or '2/4 → 3/4 geçişindedir' in pg.inner_text('section[aria-labelledby=thr-v]'), pg.inner_text('section[aria-labelledby=thr-v]')[:400])
    verify_page(pg, 'sıçramalı CSV', En)
    check('sıçramalı CSV: kaynak durumu kapsamda, uyarı bandı yok', 'Doğrulanmamış' in pg.inner_text('.thr .scope') and pg.locator('.thr-stack > .banner:not([data-field])').count() == 0)
    check('sıçramalı CSV: 2/4→3/4 geçişi Holm düzeltmesinden sonra anlamlı', 'anlamlı' in row_cells(pg, 'tr[data-step="2"]')[5] and 'anlamlı değil' not in row_cells(pg, 'tr[data-step="2"]')[5])
    # 7b) ters yönlü etki
    text, recs = make({0: .60, 1: .50, 2: .40, 3: .30, 4: .20}, seed=11); Er = expected([r[0] for r in recs], [r[1] for r in recs], [r[2] for r in recs]); upload('ters.csv', text)
    check('ters veri: bağımsız eğim negatif ve anlamlı', Er['slope']['est'] < 0 and Er['slope']['p'] < 0.05)
    check('ters veri: karar "AZALMIŞTIR" ve kritik geçiş desteklenmiyor', pg.get_attribute('.thr .verdict', 'data-kind') == 'reverse_effect' and 'AZALMIŞTIR' in pg.inner_text('.thr .verdict'))
    verify_page(pg, 'ters CSV', Er)
    # 7c) yetersiz veri: 4/4 koşulu hiç yok
    text, recs = make({0: .3, 1: .35, 2: .4, 3: .45}, levels=(0, 1, 2, 3), n_p=40, seed=3); upload('eksik.csv', text)
    check('eksik koşul: karar "yeterli veri yok"', pg.get_attribute('.thr .verdict', 'data-kind') == 'insufficient_data' and 'yeterli veri yok' in pg.inner_text('.thr .verdict'))
    check('eksik koşul: model/çıkarım/doz-yanıt grafiği gösterilmiyor (uydurma yok)', pg.locator('.thr tr[data-model]').count() == 0 and pg.locator('.thr tr[data-step]').count() == 0 and pg.locator('.thr .chart svg').count() == 0)
    c4 = row_cells(pg, 'tr[data-cell="4"]'); check('eksik koşul: 4/4 hücresi 0 gözlem, oran "—"', c4[1] == '0' and c4[3] == '—', c4)
    # 7d) veri kaldırılınca ekran yeniden boş
    pg.click('.nav-item[href="#/research"]'); pg.click('[data-fid=a-remove]'); pg.click('[data-fid=cf-yes]'); pg.wait_for_selector('.drop'); pg.click('.nav-item[href="#/threshold"]'); pg.wait_for_selector('.thr-empty')
    check('veri kaldırılınca Eşik analizi boş duruma döner', pg.locator('.thr table').count() == 0 and pg.locator('.thr .verdict').count() == 0)

    # 7d) az katılımcı uyarısı: rakamlar kalibrasyon sonuç dosyasından (simülasyon çıktısı) bağımsız okunur; sabit yazılmaz
    CAL = json.load(open(__file__.rsplit('/tools/', 1)[0] + '/verify/calibration-results.json', encoding='utf-8')); cal = {(c['scenario'], c['G']): c for c in CAL['cells']}
    def tr_pct(x, d=1): return f"{x * 100:.{d}f}".replace('.', ',') + '%'
    text, recs = make({0: .10, 1: .12, 2: .15, 3: .70, 4: .75}, n_p=25); upload('az-katilimci.csv', text)
    few = pg.locator('[data-field=few-clusters]'); ft = few.inner_text() if few.count() else ''
    ref = 20; fc = max(cal[('linear', ref)]['criticalVerdict'], cal[('null', ref)]['criticalVerdict'])
    check('25 katılımcı: "Az katılımcı" uyarısı görünür ve katılımcı sayısı doğru (25)', few.count() == 1 and 'Az katılımcı' in ft and 'Yalnızca 25 katılımcı' in ft and pg.get_attribute('[data-field=few-clusters]', 'data-g') == '25', ft[:200])
    check('uyarıdaki rakamlar kalibrasyon sonuç dosyasıyla birebir (referans 20 katılımcı; yanlış sapma oranı, kapsama)', f'{ref} katılımcıda' in ft and tr_pct(fc) in ft and tr_pct(cal[('linear', ref)]['slopeCoverage95']) in ft, (ft, tr_pct(fc)))
    check('uyarı yalnızca bağlam verir: karar yine motorun kararı (sıçrama → sapma desteklenmektedir) ve uyarıda "yanlış-pozitif olabilir" notu', pg.get_attribute('.thr .verdict', 'data-kind') == 'nonlinear_supported' and 'yanlış-pozitif olabilir' in ft)
    check('uyarı kaynağı ve tasarım sınırı belirtilir', 'verify/calibration.js' in ft and 'başka tasarımlarda değişebilir' in ft)
    text, recs = make({0: .10, 1: .12, 2: .15, 3: .70, 4: .75}, n_p=45); upload('orta-katilimci.csv', text); ft = pg.inner_text('[data-field=few-clusters]'); ref = 30
    check('45 katılımcı: uyarı "orta" düzeyde, referans 30 katılımcı (aşağıdan en yakın)', pg.get_attribute('[data-field=few-clusters]', 'data-level') == 'moderate' and '30 katılımcıda' in ft and tr_pct(max(cal[('linear', ref)]['criticalVerdict'], cal[('null', ref)]['criticalVerdict'])) in ft, ft[:240])
    text, recs = make({0: .10, 1: .12, 2: .15, 3: .70, 4: .75}, n_p=120); upload('cok-katilimci.csv', text)
    check('120 katılımcı: az-küme uyarısı yok', pg.locator('[data-field=few-clusters]').count() == 0)
    pg.click('.seg button:has-text("EN")'); pg.wait_for_selector('.thr h1:has-text("Threshold Analysis")')
    text, recs = make({0: .10, 1: .12, 2: .15, 3: .70, 4: .75}, n_p=25); pg.click('.nav-item[href="#/research"]'); pg.wait_for_selector('input[type=file]', state='attached'); pg.set_input_files('input[type=file][accept^=".xlsx"]', files=[{'name': 'few-en.csv', 'mimeType': 'text/csv', 'buffer': text.encode()}])
    pg.wait_for_function("document.querySelector('.st-done') !== null && !document.querySelector('.st-running')", timeout=30000); pg.wait_for_timeout(700); pg.click('.nav-item[href="#/threshold"]'); pg.wait_for_selector('[data-field=few-clusters]', timeout=15000); ft = pg.inner_text('[data-field=few-clusters]')
    check('EN: uyarı İngilizce, ondalık nokta, Türkçe kalıntı yok', 'There are only 25 participants' in ft and f"{fc * 100:.1f}%" in ft and re.search(r'[çğıöşüÇĞİÖŞÜ]|katılımcı', ft) is None, ft[:240])
    pg.click('.seg button:has-text("TR")'); pg.wait_for_selector('.thr h1:has-text("Eşik Analizi")'); pg.wait_for_timeout(300)

    # 8) mobil ve akıllı tahta genişlikleri
    mp = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2).new_page(); mp.goto(BASE + '/#/research'); mp.wait_for_selector('.drop'); mp.click('[data-fid=test]'); mp.wait_for_selector('.st-done', timeout=30000)
    mp.evaluate("location.hash = '#/threshold'"); mp.wait_for_selector('.thr-grid .verdict'); mp.wait_for_selector('.thr .chart svg'); mp.wait_for_timeout(1000)
    ov = mp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth"); check('mobil: sayfada yatay taşma yok (tablolar kendi içinde kayar)', ov <= 1, ov); mp.screenshot(path='/tmp/shots/thr-mobile.png', full_page=True)
    bw = mp.evaluate("[...document.querySelectorAll('.thr .btn, .thr .fchip')].filter(e => e.offsetParent !== null && e.getBoundingClientRect().height < 30).length  /* gizli sekmedeki öğeler sayılmaz */"); check('mobil: dokunma hedefleri ≥ 30 px', bw == 0, bw)
    tb = b.new_context(viewport={'width': 1920, 'height': 1080}).new_page(); tb.goto(BASE + '/#/research'); tb.click('[data-fid=test]'); tb.wait_for_selector('.st-done', timeout=30000); tb.evaluate("location.hash = '#/threshold'"); tb.wait_for_selector('.thr .chart svg'); tb.wait_for_timeout(900); tb.screenshot(path='/tmp/shots/thr-1920.png', full_page=False)
    ov = tb.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth"); check('1920 px (akıllı tahta): yatay taşma yok', ov <= 1, ov)

    # 9) ağ ve konsol
    ext = [u for u in reqs if not u.startswith(BASE) and not u.startswith('blob:') and not u.startswith('data:')]; check('dış ağ isteği yok', not ext, ext)
    check('konsolda hata/uyarı yok', not logs, logs)
    b.close()
print('\nSONUÇ:', 'HEPSİ GEÇTİ' if not fails else f'{len(fails)} BAŞARISIZ: {fails}'); sys.exit(1 if fails else 0)
