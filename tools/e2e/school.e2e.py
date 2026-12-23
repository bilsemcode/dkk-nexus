# SchoolLab uçtan uca testi (gerçek Chrome). Sunucu: node tools/serve.js 8080
# Beklenenler: (1) sınıf sayımı/tahmin/payı tıklama senaryosundan AYRI Python hesabıyla, (2) içerik kaynak dosyadan Node ile okunarak ekranla,
# (3) model Node'da çalıştırılan motorla (ekran ↔ motor bağlantısı) + bağımsız değişmezlerle (başlangıç destekçi sayısı, monotonluk, tuval piksel sayısı) karşılaştırılır.
# Motorun kendisi Dynamics testlerinde sınanır; bu dosya SchoolLab'ın veriden bağımsızlığını, gizlilik sınırlarını ve ekran doğruluğunu sınar.
import sys, os, re, json, subprocess, tempfile, io
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); BASE = 'http://127.0.0.1:8080'
fails = []; NCHK = [0]
def check(name, cond, extra=''):
    NCHK[0] += 1; print(('OK   ' if cond else 'FAIL ') + name + (' — ' + str(extra)[:500] if extra and not cond else ''))
    if not cond: fails.append(name)
def node(js):
    r = subprocess.run(['node', '--input-type=module', '-e', js], capture_output=True, text=True, cwd=ROOT, timeout=180)
    if r.returncode: raise RuntimeError(r.stderr[-800:])
    return json.loads(r.stdout)
C = node("import * as c from './src/core/school/content.js'; console.log(JSON.stringify({S:c.STRATEGIES,SC:c.SCENARIOS,RL:c.RED_LINES,AV:c.AVOID,HL:c.HELPLINES,NO:c.NOTHING,CK:c.HELPLINES_CHECKED}))")
STR, SCEN, RL, AV, HL, NOTHING = C['S'], C['SC'], C['RL'], C['AV'], C['HL'], C['NO']; SID = {s['id']: s for s in SCEN}
def model_oracle(p):
    return node("import * as m from './src/core/school/model.js'; const p=%s; const r=m.runClass(p), d=m.describeRun(r), rep=m.repeatRuns(p,100), sw=m.sweepSeeds(p,{reps:60}); console.log(JSON.stringify({counts:d.counts,initial:d.initial,final:d.final,reachedAt:d.reachedAt,steps:d.steps,rep:[rep.reached,rep.reps],sweep:sw.map(x=>x.reached)}))" % json.dumps(p))
def default_plan(sid): foc = SID[sid]['focus'][:3]; chosen = {'no_amplify', *foc}; return [s['id'] for s in STR if s['id'] in chosen]
def tr1(x): return f'{x:.1f}'.replace('.', ',')
TR_ONLY = ['Senaryo', 'Sınıf nabzı', 'Adımlar', 'Güvenli adım', 'Etkinlik', 'Önceki', 'Sonraki', 'Yazdır', 'Büyütme', 'destek', 'kişi ', 'Kurgusal']
BAD = [r'risk puan', r'risk score', r'zorba\b', r'kurban', r'mağdur', r'victim', r'bully\b', r'perpetrator']

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 950}, accept_downloads=True); pg = ctx.new_page(); logs = []; reqs = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: logs.append('pageerror: ' + str(e)))
    pg.on('request', lambda r: reqs.append((r.method, r.url))); tmp = tempfile.mkdtemp(prefix='sl-e2e-')
    def goto(route, sel): pg.evaluate(f"location.hash = '#/{route}'"); pg.wait_for_selector(sel, timeout=15000)
    def step(sid_):
        pg.click(f'[data-step={sid_}]'); pg.wait_for_selector(f'.sl-body[data-step={sid_}]'); pg.wait_for_timeout(250)
        if sid_ == 'model': model_ready()
    def model_ready(): pg.wait_for_function("document.querySelector('[data-field=rep]') && !document.querySelector('[data-field=rep]').innerText.includes('Hesaplan') && !document.querySelector('[data-field=rep]').innerText.includes('Computing') && document.querySelector('.sl-stage').dataset.sweep", timeout=30000); pg.wait_for_timeout(300)
    def pick(sid_): pg.click(f'[data-step=story]'); pg.wait_for_selector('.sl-body[data-step=story]'); pg.click(f'[data-sid={sid_}]'); pg.wait_for_timeout(150)
    def body(): return pg.inner_text('.sl-body')
    def lis(sel): return [x.strip() for x in pg.locator(sel).all_inner_texts()]

    # ——— A) veri yokken açılış ve veriden bağımsızlık ———
    pg.goto(BASE + '/#/school'); pg.wait_for_selector('.sl'); pg.wait_for_timeout(500)
    check('açılış: başlık, kurgusal/etiketsiz kural metni ve bağımsızlık notu', all(x in pg.inner_text('.sl-head') for x in ['SchoolLab', 'Senaryolar kurgusaldır', 'etiketlenmez, puanlanmaz ya da sınıflandırılmaz', 'bağımsızdır', 'kanıtlamaz']))
    check('kenar çubuğunda Okul laboratuvarı etkin (Geliştirmede etiketi yok)', pg.locator('.nav-item[href="#/school"] .tag').count() == 0 and pg.locator('.nav-item[href="#/school"]').count() == 1)
    check('veri seti çipi "Yok" (SchoolLab veri yüklemez/istemez)', 'Yok' in pg.inner_text('.chip.dataset'))
    before = {}
    for s_ in ['story', 'pulse', 'steps', 'model', 'plan']: step(s_); before[s_] = body()
    pg.click('.nav-item[href="#/research"]'); pg.wait_for_selector('[data-fid=test]'); pg.click('[data-fid=test]'); pg.wait_for_selector('.st-done', timeout=40000)
    check('test verisi yüklendi (çip Yok değil)', 'Yok' not in pg.inner_text('.chip.dataset'))
    goto('school', '.sl'); pg.wait_for_timeout(400); same = True; diff = ''
    for s_ in ['story', 'pulse', 'steps', 'model', 'plan']:
        step(s_); now = body()
        if now != before[s_]: same = False; diff = s_
    check('VERİDEN BAĞIMSIZLIK: test verisi yüklüyken beş adımın metni, veri yokken ile birebir aynı', same, diff)
    txt_all = ' '.join(before.values()); check('ekranda katılımcı/karar sayısı, kod ya da araştırma sayıları yok', not re.search(r'7\.200|\b240\b|Katılımcı sayısı|Karar sayısı|\bK\d{3}\b|prepared_demo', txt_all))
    check('yasak etiket/puan sözcüğü yok (TR)', not any(re.search(x, txt_all, re.I) for x in BAD), [x for x in BAD if re.search(x, txt_all, re.I)])
    goto('research', '[data-fid=a-remove]'); check('SchoolLab kullanımı veri setini etkilemedi (Araştırma verisi duruyor: 7.200 karar)', '7.200' in pg.inner_text('.view'))
    pg.click('[data-fid=a-remove]'); pg.click('[data-fid=cf-yes]'); pg.wait_for_selector('.drop'); goto('school', '.sl')

    # ——— B) senaryo seçici ve içerik (kaynak dosyadan) ———
    step('story'); okc = True; why = ''
    for s in SCEN:
        pg.click(f'[data-sid={s["id"]}]'); pg.wait_for_timeout(120)
        got = pg.inner_text('[data-field=story]').strip(); title = pg.inner_text('.sl-story h2').strip(); twist = pg.inner_text('.sl-twist p').strip(); red = pg.locator('[data-field=redline]').count()
        if not (got == s['tr']['story'] and title == s['tr']['title'] and twist == s['tr']['twist'] and red == (1 if s['redline'] else 0) and pg.get_attribute(f'[data-sid={s["id"]}]', 'aria-pressed') == 'true'): okc = False; why = s['id']
    check('6 senaryo: hikâye, başlık, tartışma sorusu kaynakla birebir; yalnızca tehdit senaryosunda kırmızı çizgi uyarısı', okc and len(SCEN) == 6, why)
    check('"Hemen yetişkine" listesi 6 kırmızı çizgiyi kaynakla birebir verir ve 112 notu içerir', lis('.sl-red li') == [r['tr'] for r in RL] and '112' in pg.inner_text('.sl-red'))
    check('senaryo yalnızca "Kişi A–F" etiketleri kullanır; bağlantı/kullanıcı adı yok', all(not re.search(r'https?:|www\.|@\w', SID[s]['tr']['story']) for s in SID) and all(re.search(r'Kişi [A-F]\b', SID[s]['tr']['story']) for s in SID))

    # ——— C) sınıf nabzı ———
    pick('rumor_story'); step('pulse')
    check('boş sayım: toplam 0, boş durum notu, grafik yok, tahmin için sayım beklenir', 'Toplam: 0 kişi' in pg.inner_text('[data-field=total]') and pg.is_visible('[data-field=nodata]') and not pg.is_visible('.sl-res .chart') and 'Sayım başlayınca' in pg.inner_text('[data-field=pred-res]'))
    check('8 seçenek kutusu: 7 strateji + "Hiçbir şey yapmam" (kaynak sırası); her birinde +/− düğmesi', [x for x in lis('.sl-tile-name')] == [s['tr']['name'] for s in STR] + [NOTHING['tr']['name']] and pg.locator('.sl-inc').count() == 8 and pg.locator('.sl-dec').count() == 8)
    clicks = [('private', 3), ('nothing', 1), ('no_amplify', 2), ('report_adult', 2), ('public_support', 1)]
    for oid, k in clicks:
        for _ in range(k): pg.click(f'[data-inc={oid}]')
    pg.click('[data-dec=keep_evidence]'); pg.click('[data-dec=private]'); pg.click('[data-inc=private]')   # 0'ın altına inmez; −1 sonra +1
    exp = {s['id']: 0 for s in STR}; exp['nothing'] = 0
    for oid, k in clicks: exp[oid] += k
    N = sum(exp.values()); SUP = sum(exp[i] for i in exp if i in ('private', 'keep_evidence', 'report_platform', 'report_adult', 'group_together', 'public_support'))
    check('sayımlar tıklamalarla aynı; "−" sıfırın altına inmez', all(int(pg.inner_text(f'[data-ct={i}]')) == v for i, v in exp.items()), {i: pg.inner_text(f'[data-ct={i}]') for i in exp})
    check(f'toplam {N} kişi; destekleyici adım payı elle hesapla aynı (%{tr1(SUP / N * 100)})', f'Toplam: {N} kişi' in pg.inner_text('[data-field=total]') and f'Destekleyici adım payı: %{tr1(SUP / N * 100)}' in pg.inner_text('[data-field=share]'), pg.inner_text('[data-field=share]'))
    pg.click('.sl-res .chart-tools button'); pg.wait_for_selector('.sl-res table tbody tr'); rows = [[c.strip() for c in r.locator('th,td').all_inner_texts()] for r in pg.locator('.sl-res table tbody tr').all()]
    check('grafik tablo görünümü: 8 satır, kısa etiket ve sayım kaynakla/tıklamayla aynı', [r[0] for r in rows] == [s['tr']['short'] for s in STR] + [NOTHING['tr']['short']] and [int(r[1]) for r in rows] == [exp[s['id']] for s in STR] + [exp['nothing']], rows); pg.click('.sl-res .chart-tools button')
    pg.evaluate("() => { const e = document.querySelector('[data-act=pred]'); e.value = 80; e.dispatchEvent(new Event('input', { bubbles: true })); }"); pg.wait_for_timeout(120)
    pr = pg.inner_text('[data-field=pred-res]'); m = re.search(r'Tahmin %(\d+) · Sayım %([\d,]+) · Fark ([+−-][\d,]+) yüzde puan', pr)
    gap = 80 - SUP / N * 100
    check('tahmin–sayım farkı bağımsız hesapla aynı (tahmin 80)', bool(m) and int(m.group(1)) == 80 and m.group(2) == tr1(SUP / N * 100) and m.group(3).replace('−', '-') == ('+' if gap > 0 else '-') + tr1(abs(gap)).replace('+', ''), pr)
    check('tahmin notu: "kim haklıydı" değil sınıfın birbirini görmesi', 'kim haklıydı' in pr and 'Destekleyici adım:' in pg.inner_text('.sl-pred'))
    # gizli sayım
    pg.check('[data-act=hidden]'); pg.wait_for_timeout(150)
    check('gizli sayım: sayılar "•", dağılım/grafik/pay gizli, toplam "dağılım gizli", tahmin sonucu gizli', all(pg.inner_text(f'[data-ct={i}]') == '•' for i in exp) and not pg.is_visible('.sl-res .chart') and pg.inner_text('[data-field=share]').strip() == '' and f'Sayım sürüyor: {N} kişi (dağılım gizli)' in pg.inner_text('[data-field=total]') and 'Sonuç açılınca gösterilir' in pg.inner_text('[data-field=pred-res]'))
    pg.click('[data-act=reveal]'); pg.wait_for_timeout(150)
    check('"Sonucu göster": sayılar ve grafik görünür; düğme "Sonucu gizle"', all(int(pg.inner_text(f'[data-ct={i}]')) == v for i, v in exp.items()) and pg.is_visible('.sl-res .chart') and 'Sonucu gizle' in pg.inner_text('[data-act=reveal]'))
    pg.uncheck('[data-act=hidden]'); pg.wait_for_timeout(120); check('gizli sayım kapanınca "Sonucu göster" düğmesi kalkar, sayılar görünür', not pg.is_visible('[data-act=reveal]') and int(pg.inner_text('[data-ct=private]')) == exp['private'])
    # senaryolar arası bağımsızlık + kalıcılık
    pick('leaked_chat'); step('pulse'); check('başka senaryoda sayım sıfırdan başlar', 'Toplam: 0 kişi' in pg.inner_text('[data-field=total]') and all(int(pg.inner_text(f'[data-ct={i}]')) == 0 for i in exp))
    for _ in range(4): pg.click('[data-inc=report_adult]')
    pg.click('[data-inc=nothing]'); pg.evaluate("() => { const e = document.querySelector('[data-act=pred]'); e.value = 40; e.dispatchEvent(new Event('input', { bubbles: true })); }"); pg.wait_for_timeout(120)
    pr = pg.inner_text('[data-field=pred-res]'); check('ikinci senaryo: 4/5 destekleyici = %80,0; tahmin 40 → fark −40,0', 'Tahmin %40 · Sayım %80,0 · Fark −40,0 yüzde puan' in pr, pr)
    pick('rumor_story'); step('pulse'); check('ilk senaryoya dönünce sayım ve tahmin korunur', all(int(pg.inner_text(f'[data-ct={i}]')) == v for i, v in exp.items()) and 'Tahminim: %80' in pg.inner_text('[data-field=pred-out]'))
    goto('research', '.drop'); goto('school', '.sl'); step('pulse'); check('başka modüle gidip dönünce sayım korunur (oturum belleği)', int(pg.inner_text('[data-ct=private]')) == exp['private'])
    pg.click('[data-act=clear-tally]'); pg.wait_for_timeout(120); check('"sayımı sıfırla": yalnızca bu senaryo sıfırlanır', 'Toplam: 0 kişi' in pg.inner_text('[data-field=total]')); pg.click('[data-inc=private]')
    for oid, k in clicks:
        for _ in range(k): pg.click(f'[data-inc={oid}]')
    pg.click('[data-dec=private]'); pg.evaluate("() => { const e = document.querySelector('[data-act=pred]'); e.value = 80; e.dispatchEvent(new Event('input', { bubbles: true })); }")   # özet için: private=3 (1 + 3 − 1)
    pg.wait_for_timeout(150); pick('leaked_chat'); step('pulse'); check('diğer senaryonun sayımı sıfırlamadan etkilenmedi (4/1)', pg.inner_text('[data-ct=report_adult]') == '4' and pg.inner_text('[data-ct=nothing]') == '1'); pick('rumor_story')

    # ——— D) adımlar ———
    okd = True; why = ''
    for s in SCEN:
        pick(s['id']); step('steps'); names = lis('.sl-scard h3'); badges = {pg.get_attribute(f'[data-strategy={x["id"]}] .sl-badge', 'data-focus') if pg.locator(f'[data-strategy={x["id"]}] .sl-badge').count() else None: x['id'] for x in STR}
        order_ok = names == [x['tr']['name'] for x in STR]
        focus_map = {k: v for k, v in badges.items() if k}; focus_ok = [focus_map.get(str(i + 1)) for i in range(len(s['focus']))] == s['focus'] and len(focus_map) == len(s['focus'])
        texts_ok = all(re.sub(r'\s+', ' ', pg.inner_text(f'[data-strategy={x["id"]}]')).find(x['tr']['what']) >= 0 and x['tr']['when'] in pg.inner_text(f'[data-strategy={x["id"]}]') and x['tr']['care'] in pg.inner_text(f'[data-strategy={x["id"]}]') for x in STR)
        watch_ok = lis('[data-field=watch] li') == s['tr']['watch']; red_ok = (pg.locator('.sl-stack > .banner.err').count() == 1) == s['redline']
        if not (order_ok and focus_ok and texts_ok and watch_ok and red_ok): okd = False; why += f'{s["id"]}:{order_ok}{focus_ok}{texts_ok}{watch_ok}{red_ok} '
    check('6 senaryo × 7 strateji: kart sırası, "öne çıkan #n" rozetleri (odak sırası), ne/ne zaman/dikkat metinleri, senaryo uyarıları, kırmızı çizgi bandı kaynakla birebir', okd, why)
    check('"Kaçınılacak tepkiler" listesi kaynakla birebir; güvenlik kontrolü (3 soru) kartlardan ÖNCE gelir', lis('.sl-stack .sl-grid2 .card:nth-child(2) li') == [a['tr'] for a in AV] and pg.evaluate("() => { const s = document.querySelector('.sl-safe'), c = document.querySelector('.sl-cards'); return !!(s.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) && s.querySelectorAll('li').length === 3; }"))
    check('odak olmayan stratejilerde rozet yok; hiçbir kartta "garantili/kesin işe yarar" gibi ampirik iddia yok', not re.search(r'garanti|kesin(likle)? işe yar|%100|kanıtlanmıştır', body(), re.I))

    # ——— E) model ———
    pick('groupchat_photo'); step('model')
    def read_t():
        m = re.search(r'Adım (\d+) / (\d+): (\d+) / (\d+) kişi', pg.inner_text('[data-field=read]')); return tuple(int(x) for x in m.groups()) if m else None
    def glow():   # tuvalin ekran görüntüsünden (uygulamanın canvas API'sine dokunmadan) parlak/sıcak renkli piksel sayısı
        bb = pg.locator('.sl-canvas').bounding_box(); im = np.array(Image.open(io.BytesIO(pg.screenshot(clip=bb))).convert('RGB')).astype(int)
        return int(((im[..., 0] > 225) & (im[..., 1] > 140) & (im[..., 1] < 225) & (im[..., 2] < 135)).sum())
    def run_screen(label, o):
        counts = []; t0 = read_t(); counts.append(t0[2]); g0 = glow()
        for _ in range(o['steps']): pg.click('[data-act=step]'); counts.append(read_t()[2])
        ck = lambda n, c, e='': check(f'model[{label}] {n}', c, e)
        ck('adım adım kişi sayıları Node motoruyla aynı (25 değer)', counts == o['counts'], (counts, o['counts']))
        ck('başlangıç = kaydırıcı; sayılar azalmaz (geri dönüş yok); ilk okuma "Adım 0 / 24"', counts[0] == o['initial'] and all(b_ >= a_ for a_, b_ in zip(counts, counts[1:])) and t0[:2] == (0, 24))
        sm = pg.inner_text('[data-field=sum]'); ck('özet cümlesi: başlangıç, son sayı ve yarıya ulaşma adımı', f'{o["initial"]} kişiyle başlayan destek 24 adımda {o["final"]} kişiye ulaştı.' in sm and ((f'Yarıya {o["reachedAt"]}. adımda ulaşıldı.' in sm) if o['reachedAt'] is not None else 'Yarıya ulaşılmadı.' in sm), sm)
        ck('100 rastgele düzende yarıya ulaşma sayısı Node motoruyla aynı', f'{o["rep"][1]} rastgele sınıf düzeninin {o["rep"][0]} tanesinde' in pg.inner_text('[data-field=rep]'), pg.inner_text('[data-field=rep]'))
        ck('başlangıç destekçi sayısına göre 9 çubuk (60\'ar düzen) Node motoruyla aynı', pg.get_attribute('.sl-stage', 'data-sweep') == ','.join(map(str, o['sweep'])), (pg.get_attribute('.sl-stage', 'data-sweep'), o['sweep']))
        g1 = glow(); ck('tuval: parlak (destek veren) düğüm pikselleri destekçi sayısıyla birlikte değişir (0 destekçi → 0 piksel)', (g0 == 0) == (o['initial'] == 0) and ((g1 == 0) if o['final'] == 0 else (g1 > g0 * 1.3 if o['final'] > o['initial'] else g1 >= g0 * 0.7)), (g0, g1, o['initial'], o['final']))
        return counts
    base = dict(seeds=2, threshold='mid', visibility='close', seed=7); wait_calc = model_ready
    run_screen('varsayılan', model_oracle(base))
    sw = [int(x) for x in pg.get_attribute('.sl-stage', 'data-sweep').split(',')]; check('süpürmede 0 destekçi → hiçbir düzende yayılma yok; 8 destekçi 0\'dan çok fazla', sw[0] == 0 and sw[8] > 30, sw)
    pg.click('[data-act=back]'); check('"Başa al": adım 0 ve başlangıç sayısı', read_t()[0] == 0 and read_t()[2] == 2)
    pg.click('[data-act=play]'); pg.wait_for_timeout(2200); t1 = read_t()[0]; check('Oynat: adım otomatik ilerler (≥2) ve düğme "Duraklat" olur', t1 >= 2 and 'Duraklat' in pg.inner_text('[data-act=play]'), t1)
    pg.click('[data-act=play]'); t2 = read_t()[0]; pg.wait_for_timeout(1600); check('Duraklat: adım sabit kalır', read_t()[0] == t2 and 'Oynat' in pg.inner_text('[data-act=play]'))
    pg.evaluate("() => { const e = document.querySelector('[data-act=scrub]'); e.value = 5; e.dispatchEvent(new Event('input', { bubbles: true })); }"); pg.wait_for_timeout(120); check('kaydırıcı ile adım 5\'e atlanır', read_t()[0] == 5)
    pg.evaluate("() => { const e = document.querySelector('[data-act=seeds]'); e.value = 5; e.dispatchEvent(new Event('input', { bubbles: true })); }"); model_ready(); pg.wait_for_timeout(400)
    run_screen('5 destekçi, orta, yakın çevre', model_oracle({**base, 'seeds': 5}))
    pg.click('[data-act=threshold-high]'); pg.click('[data-act=visibility-wide]'); model_ready(); pg.wait_for_timeout(300)
    check('eşik/görünürlük düğmeleri basılı durumu gösterir (aria-pressed)', pg.get_attribute('[data-act=threshold-high]', 'aria-pressed') == 'true' and pg.get_attribute('[data-act=threshold-mid]', 'aria-pressed') == 'false' and pg.get_attribute('[data-act=visibility-wide]', 'aria-pressed') == 'true')
    run_screen('5 destekçi, yüksek eşik, herkes görür', model_oracle({**base, 'seeds': 5, 'threshold': 'high', 'visibility': 'wide'}))
    pg.click('[data-act=threshold-low]'); pg.click('[data-act=visibility-groups]'); pg.evaluate("() => { const e = document.querySelector('[data-act=seeds]'); e.value = 1; e.dispatchEvent(new Event('input', { bubbles: true })); }"); model_ready(); pg.wait_for_timeout(400)
    run_screen('1 destekçi, düşük eşik, küçük gruplar', model_oracle({**base, 'seeds': 1, 'threshold': 'low', 'visibility': 'groups'}))
    pg.evaluate("() => { const e = document.querySelector('[data-act=seeds]'); e.value = 0; e.dispatchEvent(new Event('input', { bubbles: true })); }"); model_ready(); pg.wait_for_timeout(400)
    o0 = model_oracle({**base, 'seeds': 0, 'threshold': 'low', 'visibility': 'groups'}); run_screen('0 destekçi', o0); check('0 destekçi: hiçbir adımda destek yok ("0 kişiyle başlayan destek … 0 kişiye")', o0['final'] == 0 and '0 kişiyle başlayan destek 24 adımda 0 kişiye ulaştı' in pg.inner_text('[data-field=sum]'))
    pg.click('[data-act=new-class]'); model_ready(); pg.wait_for_timeout(300); o8 = model_oracle({**base, 'seed': 8, 'seeds': 0, 'threshold': 'low', 'visibility': 'groups'}); check('"Yeni sınıf düzeni": tohum 8 ile aynı ayarlar → Node motoruyla aynı süpürme', pg.get_attribute('.sl-stage', 'data-sweep') == ','.join(map(str, o8['sweep'])) and pg.get_attribute('.sl-stage', 'data-sweep') != ','.join(map(str, o0['sweep'])), (pg.get_attribute('.sl-stage', 'data-sweep'), o8['sweep'], o0['sweep']))
    check('model açıklamaları: "model, gerçek sınıfı tahmin etmez", varsayım ve veri setinden gelmez notu; tuvalde düğüm adı/ipucu yok', 'gerçek bir sınıfı ya da tek tek kişileri tahmin etmez' in pg.inner_text('.sl-modelnote') and 'hiçbir veri setinden gelmez' in pg.inner_text('.sl-modelnote') and pg.locator('.sl-canvas').count() == 1 and pg.get_attribute('.sl-canvas', 'aria-label').startswith('Sınıftaki isimsiz kişilerin ağı'))
    box = pg.locator('.sl-canvas').bounding_box(); pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); pg.wait_for_timeout(200)
    check('düğümün üzerine gelince bireysel bilgi/ipucu çıkmaz', pg.locator('.sl-net .tip, .sl-net [role=tooltip]').count() == 0 and pg.locator('.tip.on').count() == 0)

    # ——— F) plan, dışa aktarma, yazdırma, Araştırma reddi ———
    bad_plans = []
    for s in SCEN:
        pick(s['id']); step('plan'); got = [x.get_attribute('data-step-id') for x in pg.locator('[data-field=steps] li').all()]
        if got != default_plan(s['id']) or len(got) < 3 or 'no_amplify' not in got: bad_plans.append((s['id'], got, default_plan(s['id'])))
    check('varsayılan plan: büyütme + ilk 3 odak adımı, strateji sırasında (6 senaryo)', not bad_plans and len(SCEN) == 6, bad_plans)
    pick('rumor_story'); step('plan'); pg.uncheck('[data-plan=no_amplify]'); pg.check('[data-plan=group_together]'); pg.check('[data-plan=report_adult]'); pg.wait_for_timeout(150)
    chosen = [x for x in [s['id'] for s in STR] if x in set(default_plan('rumor_story')) - {'no_amplify'} | {'group_together', 'report_adult'}]
    check('onay kutuları planı günceller; sıra her zaman strateji sırasındadır', [x.get_attribute('data-step-id') for x in pg.locator('[data-field=steps] li').all()] == chosen, chosen)
    check('plan kartı: önce güvenlik uyarısı, 6 kırmızı çizgi, elle yazılacak boş çizgi (kaydedilmez), 5 yardım hattı + kontrol tarihi + "resmî siteden doğrulayın"',
          pg.inner_text('.sl-plan').index('Önce güvenlik') < pg.inner_text('.sl-plan').index('Planım') and pg.locator('.sl-plan .sl-compact li').count() == 6 and pg.locator('.sl-line').count() == 1 and pg.locator('.sl-plan input, .sl-plan textarea').count() == 0
          and sorted(x.inner_text().split(' ')[0] for x in pg.locator('.sl-help li b').all()) == sorted(h['number'] for h in HL) and f'Son kontrol: {C["CK"]}' in pg.inner_text('.sl-plan') and 'resmî sitelerden doğrulayın' in pg.inner_text('.sl-plan'))
    with pg.expect_download() as dl: pg.click('[data-act=txt]')
    f = os.path.join(tmp, 'plan.md'); dl.value.save_as(f); md = open(f, encoding='utf-8').read()
    pn = node("import * as c from './src/core/school/content.js'; console.log(JSON.stringify(c.planText('rumor_story', %s, 'tr')))" % json.dumps(chosen))
    check('plan metni (.md) planText ile birebir aynı', md == pn and dl.value.suggested_filename == 'dkk-nexus-guvenli-adim-plani-rumor_story.md', dl.value.suggested_filename)
    check('plan metni: seçilen adımlar sırayla, tüm kırmızı çizgiler ve 5 hat numarası, elle doldurulacak boşluk; kişi verisi/bağlantı yok', all(x['tr']['name'] in md for x in STR if x['id'] in chosen) and all(r['tr'] in md for r in RL) and all(f'- {h["number"]}:' in md for h in HL) and '______' in md and not re.search(r'https?:|@\w', md))
    with pg.expect_download() as dl: pg.click('[data-act=json]')
    f = os.path.join(tmp, 'ozet.json'); dl.value.save_as(f); raw = open(f, encoding='utf-8').read(); ex = json.loads(raw)
    act = {a['scenario_id']: a for a in ex['activity']}; ra = act.get('rumor_story'); la = act.get('leaked_chat')
    sup_ids = ('private', 'keep_evidence', 'report_platform', 'report_adult', 'group_together', 'public_support')
    check('JSON özet: biçim, "araştırma verisi değildir", uyarı metni; yalnızca sayım yapılan/planlanan senaryolar', ex['format'] == 'dkk-nexus-school/1' and ex['not_research_data'] is True and 'Araştırma verisi değildir' in ex['notice'] and ex['model']['kind'] == 'illustrative-simulation' and 'rumor_story' in act and 'leaked_chat' in act)
    check('JSON özet: rumor_story sayımı, n, destekleyici pay, tahmin 80 ve fark bağımsız hesapla aynı', bool(ra) and ra['counts']['private'] == 3 and all(ra['counts'][k] == exp[k] for k in exp) and ra['n'] == N and abs(ra['supportive_share'] - SUP / N) < 1e-12 and ra['prediction_pct'] == 80 and abs(ra['prediction_gap']['gap'] - (80 - SUP / N * 100)) < 1e-9 and ra['plan_steps'] == chosen, ra)
    check('JSON özet: leaked_chat 4 yetişkin + 1 "hiçbir şey" → pay 0,8; tahmin 40 → fark −40; plan = ekranda gösterilen varsayılan plan', bool(la) and la['counts']['report_adult'] == 4 and la['counts']['nothing'] == 1 and la['n'] == 5 and abs(la['supportive_share'] - 0.8) < 1e-12 and la['prediction_pct'] == 40 and abs(la['prediction_gap']['gap'] + 40) < 1e-9 and la['plan_steps'] == default_plan('leaked_chat'), la)
    check('JSON özet: katılımcı/satır/veri seti alanı ve kimlik izi yok', not re.search(r'"(rows|participants|participant_code|dataset|sha256|data)"', raw) and not re.search(r'\bK\d{3}\b', raw))
    goto('research', '.drop'); pg.set_input_files('input[type=file][accept^=".xlsx"]', f); pg.wait_for_timeout(1800)
    check('Araştırma Merkezi bu JSON\'u veri seti olarak REDDEDER ("Dosya okunamadı") ve veri yüklenmez', 'Dosya okunamadı' in pg.inner_text('.view') and 'Yok' in pg.inner_text('.chip.dataset') and pg.locator('[data-fid=a-remove]').is_disabled())
    goto('school', '.sl'); step('plan'); pg.emulate_media(media='print'); vis = pg.evaluate("() => ({ h1: getComputedStyle(document.querySelector('.sl-head h1')).visibility, plan: getComputedStyle(document.querySelector('#sl-plan')).visibility, planH2: getComputedStyle(document.querySelector('#sl-plan h2')).visibility, tools: getComputedStyle(document.querySelector('.sl-tools')).visibility, left: getComputedStyle(document.querySelector('.sl-noprint')).display })")
    check('yazdırma görünümü: yalnızca plan kartı görünür (başlık/araçlar/seçici gizli)', vis == {'h1': 'hidden', 'plan': 'visible', 'planH2': 'visible', 'tools': 'hidden', 'left': 'none'}, vis); pg.emulate_media(media='screen')

    # ——— G) sıfırlama ———
    pg.click('[data-act=reset]'); check('sıfırla: onay istenir (Evet/Vazgeç), henüz silinmez', pg.is_visible('[data-act=reset-yes]') and pg.is_visible('[data-act=reset-no]'))
    pg.click('[data-act=reset-no]'); step('pulse'); check('Vazgeç: sayım duruyor', int(pg.inner_text('[data-ct=private]')) == 3)
    pg.click('[data-act=reset]'); pg.click('[data-act=reset-yes]'); pg.wait_for_timeout(250)
    check('Evet: ilk adıma dönülür; tüm sayımlar ve tahminler silinir', pg.get_attribute('[data-step=story]', 'aria-current') == 'step' and pg.get_attribute('[data-sid=groupchat_photo]', 'aria-pressed') == 'true')
    pick('rumor_story'); step('pulse'); check('sıfırlama sonrası sayım 0, tahmin 50', 'Toplam: 0 kişi' in pg.inner_text('[data-field=total]') and 'Tahminim: %50' in pg.inner_text('[data-field=pred-out]'))

    # ——— H) İngilizce ———
    pg.click('.seg button[lang=en]'); pg.wait_for_selector('.sl'); pg.wait_for_timeout(500); en = {}
    pick('rumor_story'); en['story'] = body(); check('EN: senaryo metni ve tartışma sorusu kaynakla aynı; kırmızı çizgi listesi EN', SID['rumor_story']['en']['story'] in en['story'] and SID['rumor_story']['en']['twist'] in en['story'] and lis('.sl-red li') == [r['en'] for r in RL])
    for s_ in ['pulse', 'steps', 'model', 'plan']: step(s_); en[s_] = body()
    check('EN: Türkçe sızıntı yok (5 adım)', not any(w in ' '.join(en.values()) + pg.inner_text('.sl-head') for w in TR_ONLY), [w for w in TR_ONLY if w in ' '.join(en.values()) + pg.inner_text('.sl-head')])
    check('EN: yasak etiket/puan sözcüğü yok', not any(re.search(x, ' '.join(en.values()), re.I) for x in BAD))
    step('pulse'); [pg.click('[data-inc=private]') for _ in range(2)]; pg.click('[data-inc=no_amplify]'); pg.wait_for_timeout(100)
    check('EN: sayı biçimi (ondalık nokta, % sonda)', 'Supportive-step share: 66.7%' in pg.inner_text('[data-field=share]') and 'Total: 3 people' in pg.inner_text('[data-field=total]'), pg.inner_text('[data-field=share]'))
    step('steps'); check('EN: strateji adı/odak rozeti ve senaryo uyarıları kaynakla aynı', lis('.sl-scard h3') == [x['en']['name'] for x in STR] and lis('[data-field=watch] li') == SID['rumor_story']['en']['watch'] and 'Stands out here #1' in pg.inner_text('.sl-badge'))
    step('plan'); check('EN: plan kartı İngilizce; hat açıklamaları EN', 'Safe step plan' in pg.inner_text('.sl-plan') and 'Last checked' in pg.inner_text('.sl-plan') and 'Police report line' in pg.inner_text('.sl-help'))
    pg.click('.seg button[lang=tr]'); pg.wait_for_selector('.sl'); pg.wait_for_timeout(400)

    # ——— I) boyut, tam ekran, klavye, mobil + geniş ekran ———
    pg.click('[data-act=larger]'); pg.click('[data-act=larger]'); fs2 = pg.evaluate("getComputedStyle(document.querySelector('.sl')).fontSize")
    check('yazı boyutu: A+ iki kez → 21 px; A+ pasif; A− ile geri', fs2 == '21px' and pg.is_disabled('[data-act=larger]') and pg.get_attribute('.sl', 'data-size') == '2')
    pg.click('[data-act=smaller]'); pg.click('[data-act=smaller]'); check('A− iki kez → taban boyut (akıllı tahta için 1,06 rem ≈ 15,9 px); A− pasif', pg.evaluate("getComputedStyle(document.querySelector('.sl')).fontSize") == '15.9px' and pg.is_disabled('[data-act=smaller]'))
    pg.click('[data-act=fs]'); pg.wait_for_timeout(500); check('Tam ekran: sunum modu açılır (üst açıklamalar gizlenir), düğme "Tam ekrandan çık"', pg.evaluate("document.querySelector('.sl').classList.contains('presenting')") and not pg.is_visible('.sl-head .lead') and 'Tam ekrandan çık' in pg.inner_text('[data-act=fs]'))
    pg.click('[data-act=fs]'); pg.wait_for_timeout(500); check('Tam ekrandan çıkınca açıklamalar geri gelir', not pg.evaluate("document.querySelector('.sl').classList.contains('presenting')") and pg.is_visible('.sl-head .lead'))
    pg.click('[data-step=story]'); pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(200)
    check('klavye: → bir sonraki adım, ← bir önceki', pg.get_attribute('[data-step=pulse]', 'aria-current') == 'step' and (pg.keyboard.press('ArrowLeft'), pg.wait_for_timeout(200), pg.get_attribute('[data-step=story]', 'aria-current') == 'step')[2])
    for w, hgt, sz in [(390, 800, 0), (1920, 1080, 2)]:
        pg.set_viewport_size({'width': w, 'height': hgt}); 
        while int(pg.get_attribute('.sl', 'data-size')) < sz: pg.click('[data-act=larger]')
        bad = []
        for s_ in ['story', 'pulse', 'steps', 'model', 'plan']:
            step(s_); pg.wait_for_timeout(300)
            ov = pg.evaluate("document.documentElement.scrollWidth - window.innerWidth"); wide = pg.evaluate("[...document.querySelectorAll('.sl *')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1 && !e.closest('svg') && !e.closest('.table-wrap') && getComputedStyle(e).position !== 'fixed').map(e => e.tagName + '.' + e.className).slice(0, 4)")
            small = pg.evaluate("[...document.querySelectorAll('.sl button, .sl .btn, .sl summary, .sl label.sl-pick-step, .sl-check')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 36).map(e => e.textContent.trim().slice(0, 24)).slice(0, 5)")
            if ov > 0 or wide or small: bad.append((s_, ov, wide, small))
        check(f'{w} px (yazı boyutu {sz}): 5 adımda yatay taşma yok ve dokunma hedefleri ≥ 36 px', not bad, bad)
        if w == 1920:
            step('model'); cw = pg.evaluate("(() => { const c = document.querySelector('.sl-canvas').getBoundingClientRect(), w = document.querySelector('.sl-net').getBoundingClientRect(); return [c.width <= w.width + 1, c.height >= 300]; })()"); check('1920 px: model tuvali kabın içinde ve ≥ 300 px yüksek', cw == [True, True], cw); pg.screenshot(path='/tmp/shots/sl-1920-model.png', full_page=True)
        if w == 390: step('pulse'); pg.screenshot(path='/tmp/shots/sl-mobile-pulse.png', full_page=True)
    pg.set_viewport_size({'width': 1440, 'height': 950})
    while int(pg.get_attribute('.sl', 'data-size')) > 0: pg.click('[data-act=smaller]')

    # ——— J) yenilemede silinir; K) ağ, depolama, konsol ———
    step('pulse'); pg.click('[data-inc=private]'); pg.reload(); pg.wait_for_selector('.sl'); pg.wait_for_timeout(500); step('pulse'); check('sayfa yenilenince sayım silinir (kalıcı depolama yok)', 'Toplam: 0 kişi' in pg.inner_text('[data-field=total]') and pg.get_attribute('[data-step=pulse]', 'aria-current') == 'step')
    store = pg.evaluate("({ ls: Object.keys(localStorage), ss: Object.keys(sessionStorage), cookies: document.cookie })"); check('depolama: yalnızca dil tercihi; sayım/plan/oturum anahtarı yok', set(store['ls']) <= {'dkk-lang'} and not store['ss'] and not store['cookies'], store)
    nonget = [(m_, u) for m_, u in reqs if m_ != 'GET']; check('ağ: hiç GET dışı istek (POST/PUT) yok; sayım ve plan hiçbir yere gönderilmez', not nonget, nonget[:3])
    ext = [u for _, u in reqs if not (u.startswith(BASE) or u.startswith('blob:') or u.startswith('data:'))]; check('ağ: dış istek yok (yalnızca yerel sunucu)', not ext, ext[:3])
    bad = [l for l in logs if 'favicon' not in l]; check('konsol: hata/uyarı yok', not bad, bad[:3])
    b.close()
print(f'\n{NCHK[0]} denetim; ' + ('HEPSİ GEÇTİ' if not fails else f'{len(fails)} BAŞARISIZ: {fails}')); sys.exit(1 if fails else 0)
