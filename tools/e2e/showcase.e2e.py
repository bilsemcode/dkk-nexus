# Vitrin (Showcase) uçtan uca testi (gerçek Chrome). Sunucu: node tools/serve.js 8080
# Beklenenler uygulamadan ayrı hesaplanır: (1) örnek veri satırlarından Python ile gözlenen oranlar, şekil (ani sıçrama/doğrusal) ve hashlib SHA-256,
# (2) model sayıları Node motorunun koşusundan + bağımsız değişmezler (başlangıç = kaydırıcı, monotonluk, tuval piksel sayısı),
# (3) zaman çizelgesi Playwright sahte saatiyle: 90 sn'lik gösterim, sahne sınırları, sahne içi adımlar (beat), duraklatma, dokununca duraklama, bitiş.
# Motorların kendisi birim ve diğer modül testlerinde sınanır; bu dosya Vitrin'in bağımsızlığını, gizlilik sınırlarını ve ekran doğruluğunu sınar.
import sys, os, re, json, subprocess, hashlib
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); BASE = 'http://127.0.0.1:8080'
fails = []; NCHK = [0]
def check(name, cond, extra=''):
    NCHK[0] += 1; print(('OK   ' if cond else 'FAIL ') + name + (' — ' + str(extra)[:500] if extra and not cond else ''))
    if not cond: fails.append(name)
def node(js):
    r = subprocess.run(['node', '--input-type=module', '-e', js], capture_output=True, text=True, cwd=ROOT, timeout=300)
    if r.returncode: raise RuntimeError(r.stderr[-800:])
    return json.loads(r.stdout)
O = node("""import * as S from './src/core/showcase/show.js'; import * as C from './src/core/school/content.js'; import { analyzeThreshold } from './src/core/threshold/analyze.js';
const ex = {}; for (const e of S.EXAMPLES) { const a = S.analyzeExample(e.id); ex[e.id] = { expect: e.expect, kind: a.result.kind, rows: a.rows, nlp: a.result.nonlinearity.p, slp: a.result.slope.p, seed: e.seed, dist: S.verdictDistribution(e.id).counts }; }
const model = {}; for (let k = 0; k <= 10; k++) { const r = S.runModel(k); model[k] = r.counts; } const central8 = S.runModel(8, 'central').counts;
console.log(JSON.stringify({ scenes: S.SCENES, total: S.TOTAL_MS, ex, model, sweep: S.sweepModel().map(x => x.reached), tamper: S.TAMPER_INDEX, central8, N: S.MODEL.n, strat: C.STRATEGIES, boot: S.SAMPLE.bootSeed }))""")
SC = O['scenes']; IDS = [s['id'] for s in SC]; EX = O['ex']; MODEL = {int(k): v for k, v in O['model'].items()}; STRAT = O['strat']; N = O['N']
def fmt_t(ms): s = int(ms // 1000); return f'{s // 60}:{s % 60:02d}'
def canon(rows): return 'participant_code,defender_count,public_defend\n' + '\n'.join(f"{r['participant_code']},{r['defender_count']},{r['public_defend']}" for r in rows) + '\n'
def sha(rows): return hashlib.sha256(canon(rows).encode()).hexdigest()
def props(rows): return [float(np.mean([r['public_defend'] for r in rows if r['defender_count'] == k])) for k in range(5)]
KIND_TR = {'monotone_logit_linear': 'Geçiş desteklenmiyor, doğrusal artış', 'nonlinear_supported': 'Doğrusallıktan sapma', 'no_effect': 'Etki yok'}
SCENE_H_TR = {'ask': 'Kaç kişi harekete geçince, diğerleri de katılır?', 'model': 'Herkesin katılma eşiği farklıdır.', 'sample': 'Yazılım bir kritik geçiş bulmayı varsaymaz.', 'trust': 'Her sonuç yeniden doğrulanabilir.', 'school': 'Sessizlikten güvenli eyleme.', 'yours': 'Kendi verinizi yükleyin; her şey bu cihazda kalır.'}
SCENE_H_EN = {'ask': 'How many people must act before the others join in?', 'model': 'Everyone has a different threshold for joining.', 'sample': 'The software does not assume a critical transition.', 'trust': 'Every result can be re-verified.', 'school': 'From silence to safe action.', 'yours': 'Upload your own data; everything stays on this device.'}
BAD = [r'risk puan', r'risk score', r'zorba\b', r'kurban', r'mağdur', r'victim', r'bully\b', r'perpetrator']
FIX = os.path.join(ROOT, 'test-data', 'DKK_NEXUS_Panel_Test_Verisi.xlsx')

def amber(pg, sel):
    png = pg.locator(sel).screenshot(); import io; im = np.array(Image.open(io.BytesIO(png)).convert('RGB')).astype(int)
    return int(((im[..., 0] > 220) & (im[..., 1] > 140) & (im[..., 1] < 225) & (im[..., 2] < 120)).sum())

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 950}, accept_downloads=True); pg = ctx.new_page(); logs = []; reqs = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: logs.append('pageerror: ' + str(e)))
    pg.on('request', lambda r: reqs.append((r.method, r.url)))
    def goto(route, sel): pg.evaluate(f"location.hash = '#/{route}'"); pg.wait_for_selector(sel, timeout=15000)
    def scene(i): pg.click(f'.sh-seg[data-i="{i}"]'); pg.wait_for_selector(f'.sh[data-scene={IDS[i]}] .sh-scene'); pg.wait_for_timeout(150)
    def txt(sel): return pg.inner_text(sel)
    def wait_anim(): pg.wait_for_function("document.querySelector('[data-field=reach]') && document.querySelector('[data-field=reach]').dataset.reached !== undefined", timeout=15000)

    # ——— A) açılış: veri yokken, kendiliğinden başlamaz ———
    pg.goto(BASE + '/#/showcase'); pg.wait_for_selector('.sh'); pg.wait_for_timeout(500)
    check('açılış: başlık, kurgusal/saha bulgusu yok rozeti ve bağımsızlık notu', 'Vitrin: 90 saniyede DKK NEXUS' in txt('.sh-head') and 'Kurgusal örnek veri ve varsayımsal modeller · saha bulgusu yok' in txt('.sh-badge') and 'hiçbir şey yüklemez ve ağ isteği yapmaz' in txt('.sh-idle'))
    check('açılış: slogan, iki düğme, 6 sahne (süre başlangıçlarıyla, Node çizelgesinden)', 'Dijital sessizlikten kolektif harekete.' in txt('.sh-slogan') and pg.locator('[data-act=start]').count() == 1 and pg.locator('[data-act=manual]').count() == 1
          and [x.replace('\n', ' ') for x in pg.locator('.sh-list li').all_inner_texts()] == [f"{fmt_t(sum(s['ms'] for s in SC[:i]))} {t_}" for i, t_ in enumerate(['Soru', 'Eşik modeli', 'Örnek analiz', 'Doğrulanabilirlik', 'Okul', 'Verinizle'])])
    check('toplam süre 90 sn ve 6 sahne', O['total'] == 90000 and len(SC) == 6 and sum(s['ms'] for s in SC) == 90000)
    check('açılışta kontrol çubuğu gizli, evre "idle", kendiliğinden başlamaz (1,5 sn bekle)', not pg.is_visible('.sh-bar') and pg.get_attribute('.sh', 'data-phase') == 'idle'); pg.wait_for_timeout(1500); check('1,5 sn sonra hâlâ idle', pg.get_attribute('.sh', 'data-phase') == 'idle')
    check('kenar çubuğunda Vitrin etkin (Geliştirmede etiketi yok); veri seti çipi "Yok"', pg.locator('.nav-item[href="#/showcase"] .tag').count() == 0 and 'Yok' in txt('.chip.dataset'))
    pg.screenshot(path='/tmp/shots/sh-e2e-idle.png')

    # ——— B) elle gezme: her sahne içeriği ———
    pg.click('[data-act=manual]'); pg.wait_for_selector('.sh-scene'); pg.wait_for_timeout(300)
    check('elle gezme: çubuk görünür, durum "Elle gezme", oynatılmıyor, 1/6; 1,2 sn sonra zaman ilerlemedi', pg.is_visible('.sh-bar') and txt('[data-field=status]') == 'Elle gezme' and pg.get_attribute('.sh', 'data-playing') == 'false' and 'Sahne 1 / 6' in txt('[data-field=sceneof]') and txt('[data-field=time]') == '0:00 / 1:30'); pg.wait_for_timeout(1200)
    check('elle gezmede saat ilerlemez', pg.get_attribute('.sh', 'data-ms') == '0')
    for i, sid in enumerate(IDS):
        if i: scene(i)
        check(f'sahne {i + 1} ({sid}): başlık metni, sahne sayacı, zaman {fmt_t(sum(s["ms"] for s in SC[:i]))}', txt('.sh-scene h2') == SCENE_H_TR[sid] and f'Sahne {i + 1} / 6' in txt('[data-field=sceneof]') and txt('[data-field=time]').startswith(fmt_t(sum(s['ms'] for s in SC[:i]))) and pg.get_attribute(f'.sh-seg[data-i="{i}"]', 'aria-current') == 'step')
    check('kurgusal rozet: örnek analiz ve doğrulanabilirlik sahnelerinde "ÖRNEK ANALİZ: kurgusal veri, saha bulgusu değildir"', all('ÖRNEK ANALİZ: kurgusal veri, saha bulgusu değildir' in (scene(i) or '') + pg.inner_text('.sh-scene') for i in (2, 3)))

    # Sahne 1: tuval — tek başlangıç destekçisi (parlak piksel var), açıklama metni
    scene(0); pg.wait_for_timeout(700); a1 = amber(pg, '.sh-net'); check('sahne 1: tuvalde yalnızca bir parlak düğüm (parlak piksel > 150 ve az)', 150 < a1 < 6000, a1)
    check('sahne 1: açıklama metni ve gösterge', 'yalnızca bir kişi açıkça destek veriyor' in txt('.sh-fig') and 'Başlangıç destekçisi' in txt('.sh-legend') and pg.get_attribute('.sh-fig', 'role') == 'img')

    # Sahne 2: model — kaydırıcı ↔ Node motoru
    scene(1); pg.wait_for_selector('[data-field=sweep] svg', timeout=15000); pg.wait_for_timeout(300)
    def set_seeds(k): pg.evaluate("(k) => { const s = document.querySelector('#sh-seeds'); s.value = String(k); s.dispatchEvent(new Event('input', { bubbles: true })); }", k)
    finals = {}
    for k in [0, 2, 5, 6, 10]:
        set_seeds(k); pg.wait_for_timeout(60); r0 = int(pg.get_attribute('[data-field=read]', 'data-count')); st0 = int(pg.get_attribute('[data-field=read]', 'data-step'))
        pg.evaluate("document.querySelector('[data-field=reach]').removeAttribute('data-reached')"); wait_anim(); fin = int(pg.get_attribute('[data-field=read]', 'data-count')); finals[k] = fin
        check(f'model k={k}: ilk okuma = kaydırıcı ({k}), son sayı Node motoruyla aynı ({MODEL[k][-1]}/{N})', r0 == k and st0 == 0 and fin == MODEL[k][-1] and pg.get_attribute('.sh-model', 'data-final') == str(MODEL[k][-1]) and f'Sonunda destek veren: {fin} / {N} kişi' in txt('[data-field=read]'), (r0, st0, fin, MODEL[k][-1]))
    check('model: 0 destekçide yayılma yok (tuvalde parlak piksel yok); 10 destekçide çok', (set_seeds(0), pg.wait_for_timeout(1400))[0] is None and amber(pg, '.sh-net') == 0)
    set_seeds(10); pg.wait_for_timeout(2600); a10 = amber(pg, '.sh-net'); set_seeds(2); pg.wait_for_timeout(2600); a2 = amber(pg, '.sh-net'); check('parlak piksel: 10 destekçi >> 2 destekçi', a10 > 5 * max(a2, 1), (a10, a2))
    check('bağımsız değişmez: son sayılar başlangıç destekçi sayısıyla azalmaz (0,2,5,6,10)', all(finals[a_] <= finals[b_] for a_, b_ in zip([0, 2, 5, 6], [2, 5, 6, 10])) and finals[0] == 0 and finals[6] >= N * 0.5 > finals[5], finals)
    check('hedefe ulaşıldı notu: k=6 ulaştı, k=5 ulaşmadı (sahnedeki anlatı)', (set_seeds(6), pg.evaluate("document.querySelector('[data-field=reach]').removeAttribute('data-reached')"), wait_anim())[0] is None and pg.get_attribute('[data-field=reach]', 'data-reached') == 'true' and 'ulaşıldı' in txt('[data-field=reach]') and (set_seeds(5), pg.evaluate("document.querySelector('[data-field=reach]').removeAttribute('data-reached')"), wait_anim())[0] is None and pg.get_attribute('[data-field=reach]', 'data-reached') == 'false' and 'ulaşılmadı' in txt('[data-field=reach]'))
    check('süpürme grafiği: 11 değer Node motoruyla aynı; 0 destekçide 0, yüksekte ≈100', pg.get_attribute('.sh-model', 'data-sweep') == ','.join(map(str, O['sweep'])) and O['sweep'][0] == 0 and O['sweep'][10] >= 95, (pg.get_attribute('.sh-model', 'data-sweep'), O['sweep']))
    pg.click('[data-field=sweep] .chart-tools button'); pg.wait_for_timeout(200); tbl = pg.locator('[data-field=sweep] table tbody tr').all_inner_texts(); check('süpürme tablo görünümü: 11 satır, ilk satır 0 → %0', len(tbl) == 11 and tbl[0].replace('\t', ' ').split()[0] == '0' and '0%' in tbl[0].replace('\t', ' '), tbl[:2]); pg.click('[data-field=sweep] .chart-tools button')
    check('model etiketi: "eşikler varsayımdır; gerçek bir sınıfı, okulu ya da öğrenciyi tahmin etmez"', 'eşikler varsayımdır; gerçek bir sınıfı, okulu ya da öğrenciyi tahmin etmez' in txt('.sh-label') and 'Granovetter, 1978' in txt('.sh-copy'))
    pg.screenshot(path='/tmp/shots/sh-e2e-model.png')

    # Sahne 3: örnek analiz — bağımsız Python oranları + şekil + karar dağılımı
    scene(2)
    for eid, label in [('linear', 'Doğrusal artış'), ('jump', 'Ani sıçrama'), ('none', 'Etki yok')]:
        pg.click(f'[data-ex={eid}]'); pg.wait_for_timeout(250); rows = EX[eid]['rows']; pr = props(rows); cells = [float(x) for x in pg.get_attribute('.sh-sample', 'data-cells').split(',')]
        check(f'örnek {eid}: seçili düğme, gözlenen oranlar Python ile aynı (5 koşul)', pg.get_attribute(f'[data-ex={eid}]', 'aria-pressed') == 'true' and all(abs(a_ - b_) < 1e-4 for a_, b_ in zip(cells, pr)), (cells, pr))
        kind = pg.get_attribute('.sh-sample', 'data-kind'); check(f'örnek {eid}: motor kararı beklenen ({EX[eid]["expect"]}) ve ekrandaki etiket doğru', kind == EX[eid]['expect'] == EX[eid]['kind'] and KIND_TR[kind] in txt('[data-field=verdict]'), kind)
        check(f'örnek {eid}: 600 satır, 60 sanal katılımcı, 400 küme-bootstrap, tohum {EX[eid]["seed"]}', f'60 sanal katılımcı · 600 karar · küme-sağlam Wald · 400 küme-bootstrap · tohum {EX[eid]["seed"]}' in txt('[data-field=facts]') and len(rows) == 600 and len({r['participant_code'] for r in rows}) == 60)
        pg.click('.sh-sample [data-field=samplechart] .chart-tools button'); pg.wait_for_timeout(150); tr = [x.replace('\t', ' ') for x in pg.locator('[data-field=samplechart] table tbody tr').all_inner_texts()]
        chart_p = [float(re.findall(r'(\d+,\d+)%', r_)[0].replace(',', '.')) / 100 for r_ in tr if re.findall(r'(\d+,\d+)%', r_)]
        check(f'örnek {eid}: grafik tablosu 5 satır; gözlenen oranlar Python oranlarıyla (±0,0006)', len(tr) == 5 and len(chart_p) == 5 and all(abs(a_ - b_) < 6e-4 for a_, b_ in zip(chart_p, pr)), (tr[:2], pr)); pg.click('[data-field=samplechart] .chart-tools button')
    steps = {eid: max(np.diff(props(EX[eid]['rows']))) for eid in EX}
    check('bağımsız şekil (betimsel; kanıt değil): "ani sıçrama" en büyük adımı > 0,30 ve 2/4→3/4 arasında, "doğrusal" oranlar artan ve en büyük adım < 0,25, "etki yok" aralığı < 0,25', steps['jump'] > 0.30 and int(np.argmax(np.diff(props(EX['jump']['rows'])))) == 2 and steps['linear'] < 0.25 and all(x < y for x, y in zip(props(EX['linear']['rows']), props(EX['linear']['rows'])[1:])) and (max(props(EX['none']['rows'])) - min(props(EX['none']['rows']))) < 0.25, steps)
    check('dürüstlük notu görünür: sabit tohumla seçildi; şans eseri farklı çıkar', 'sabit bir tohumla seçildi' in txt('.sh-vis') and 'şans eseri farklı çıkar' in txt('.sh-vis'))
    for eid in ['jump', 'none']:
        pg.click(f'[data-ex={eid}]'); pg.click('[data-act=repeat]'); pg.wait_for_function("document.querySelector('[data-field=dist]').dataset.counts", timeout=20000); cnt = json.loads(pg.get_attribute('[data-field=dist]', 'data-counts'))
        check(f'100 farklı üretim ({eid}): dağılım Node ile aynı, toplam 100, beklenen karar çoğunlukta ama %100 değil, satırlar ekranda', cnt == EX[eid]['dist'] and sum(cnt.values()) == 100 and 50 < cnt.get(EX[eid]['expect'], 0) < 100 and all(f'{KIND_TR.get(k, k)}: {n}' in txt('[data-field=dist]') for k, n in cnt.items() if k in KIND_TR), cnt)
        pg.evaluate("document.querySelector('[data-field=dist]').removeAttribute('data-counts')")
    pg.screenshot(path='/tmp/shots/sh-e2e-sample.png')

    # Sahne 4: SHA-256 (hashlib) — özgün, değiştirilmiş, geri alınmış
    scene(3); pg.wait_for_function("document.querySelector('.sh-trust').dataset.orig", timeout=10000); jr = EX['jump']['rows']; h0 = sha(jr); tr_rows = [dict(r) for r in jr]; ti = O['tamper']; tr_rows[ti]['public_defend'] = 1 - tr_rows[ti]['public_defend']; h1 = sha(tr_rows)
    shown = lambda k: ''.join(pg.get_attribute(f'[data-field=hash-{k}]', 'data-hash') or '')
    check('SHA-256: özgün ve şimdiki özet hashlib ile aynı; "eşleşiyor"', shown('orig') == h0 == shown('cur') and pg.get_attribute('[data-field=match]', 'data-match') == 'true' and 'Özetler eşleşiyor' in txt('[data-field=match]') and '600 satır' in txt('.sh-copy'))
    grp = pg.locator('[data-field=hash-orig] .sh-g').all_inner_texts(); check('özet ekranda 8 karakterlik 8 grup olarak yazılı', len(grp) == 8 and all(len(g_) == 8 for g_ in grp) and ''.join(grp) == h0, grp)
    pg.click('[data-act=flip]'); pg.wait_for_function(f"document.querySelector('.sh-trust').dataset.cur !== '{h0}'", timeout=5000); nd = sum(1 for a_, b_ in zip(h0, h1) if a_ != b_)
    check('bir kararı değiştir: şimdiki özet hashlib(değiştirilmiş) ile aynı, özgün değişmedi, "eşleşmiyor"', shown('cur') == h1 and shown('orig') == h0 and pg.get_attribute('[data-field=match]', 'data-match') == 'false')
    check(f'farklı karakter sayısı bağımsız hesapla aynı ({nd}/64) ve işaretli karakter sayısı', pg.get_attribute('.sh-trust', 'data-diff') == str(nd) and f'{nd} / 64 karakter farklı' in txt('[data-field=match]') and pg.locator('[data-field=hash-cur] mark').count() == nd and pg.locator('[data-field=hash-orig] mark').count() == 0 and nd > 40, nd)
    r_ = jr[ti]; check('değişiklik açıklaması: katılımcı, koşul, 0→1 (Python satırından) ve "satır silinmedi"', f"katılımcı {r_['participant_code']}, {r_['defender_count']}/4 koşulu, savunma {r_['public_defend']} → {1 - r_['public_defend']}" in txt('[data-field=changed]') and 'Satır silinmedi' in txt('[data-field=changed]'))
    pg.click('[data-act=undo]'); pg.wait_for_function(f"document.querySelector('.sh-trust').dataset.cur === '{h0}'", timeout=5000); check('geri al: özet özgüne döner, "eşleşiyor", açıklama silinir', shown('cur') == h0 and pg.get_attribute('[data-field=match]', 'data-match') == 'true' and txt('[data-field=changed]').strip() == '')
    pg.click('[data-act=rerun]'); pg.wait_for_timeout(300); a_nlp = pg.get_attribute('[data-field=rerun]', 'data-nlp'); pg.click('[data-act=rerun]'); pg.wait_for_timeout(300)
    check('yeniden çalıştır ×2: birebir aynı sonuç; p değeri Node motoruyla aynı; tohum 20260', pg.get_attribute('[data-field=rerun]', 'data-same') == 'true' and pg.get_attribute('[data-field=rerun]', 'data-runs') == '2' and float(pg.get_attribute('[data-field=rerun]', 'data-nlp')) == float(a_nlp) == EX['jump']['nlp'] and 'birebir aynı sonuç' in txt('[data-field=rerun]') and f"tohum {O['boot']}" in txt('[data-field=rerun]'), (a_nlp, EX['jump']['nlp']))
    check('SHA-256 uyarısı: yalnızca dosya bütünlüğünü gösterir, gerçek katılımcıdan toplandığını kanıtlamaz', 'yalnızca dosya bütünlüğünü gösterir' in txt('.sh-vis') and 'kanıtlamaz' in txt('.sh-vis'))
    pg.screenshot(path='/tmp/shots/sh-e2e-trust.png')

    # Sahne 5: SchoolLab içeriği kaynaktan (Node) okunur
    scene(4); chips = [x.strip() for x in pg.locator('.sh-chipbtn').all_inner_texts()]
    check('okul: 7 strateji düğmesi kaynak sırasıyla; ilki seçili', chips == [s['tr']['short'] for s in STRAT] and pg.locator('.sh-chipbtn[aria-pressed=true]').count() == 1 and len(chips) == 7)
    ok = True
    for s in STRAT:
        pg.click(f'[data-strategy={s["id"]}]'); pg.wait_for_timeout(60); d = pg.inner_text('[data-field=strategy]'); ok &= all(x in d for x in [s['tr']['name'], s['tr']['what'], s['tr']['when'], s['tr']['care']]) and pg.get_attribute('[data-field=strategy]', 'data-id') == s['id']
    check('her strateji: ad/ne yapılır/ne zaman/dikkat metni kaynakla birebir', ok)
    body = txt('.sh-scene').replace('Kişi etiketi ve risk puanı yoktur', ''); check('okul: ("yoktur" olumsuzlaması dışında) etiket/risk puanı sözcüğü yok; uzman incelemesi notu ve SchoolLab bağlantısı var', not any(re.search(x, body, re.I) for x in BAD) and 'uzmanı tarafından henüz incelenmedi' in body and pg.get_attribute('[data-act=open-school]', 'href') == '#/school')

    # Sahne 6
    scene(5); ext = [u for _, u in reqs if not (u.startswith(BASE) or u.startswith('blob:') or u.startswith('data:'))]
    check('sizin verinizle: 3 bağlantı (Araştırma Merkezi/Dinamikler/Okul), "henüz yapılmayanlar" 3 madde (GLMM/R yalnızca sentetik veride, saha verisi, uzman incelemesi)', [pg.get_attribute(x, 'href') for x in ['.sh-yours .btn.primary', '.sh-yours .btns .btn:nth-child(2)', '.sh-yours .btns .btn:nth-child(3)']] == ['#/research', '#/dynamics', '#/school'] and pg.locator('.sh-limits li').count() == 3 and 'GLMM' in txt('.sh-limits') and 'R doğrulaması yalnızca sentetik test verisinde' in txt('.sh-limits'))
    check('dış kaynak sayacı: ekrandaki sayı, Playwright istek günlüğünden bağımsız sayıyla aynı (0)', pg.get_attribute('[data-field=external]', 'data-n') == str(len(ext)) == '0' and 'yüklenen kaynak: 0' in txt('[data-field=external]'), ext[:3])
    pg.screenshot(path='/tmp/shots/sh-e2e-yours.png')

    # ——— C) gezinme: düğmeler, zaman çizelgesi, klavye, yazı boyutu ———
    scene(0); check('ilk sahnede önceki devre dışı; son sahnede sonraki devre dışı', pg.is_disabled('[data-act=prev]') and not pg.is_disabled('[data-act=next]')); scene(5); check('son sahnede sonraki devre dışı', pg.is_disabled('[data-act=next]') and not pg.is_disabled('[data-act=prev]'))
    pg.click('[data-act=prev]'); pg.wait_for_timeout(150); check('önceki: sahne 5, saat 1:10', pg.get_attribute('.sh', 'data-scene') == 'school' and txt('[data-field=time]').startswith('1:10')); pg.click('[data-act=next]'); pg.wait_for_timeout(150)
    labs = pg.locator('.sh-seg').evaluate_all("els => els.map(e => e.getAttribute('aria-label'))"); check('zaman çizelgesi: 6 düğme, erişilebilir adlar (sahne, ad, süre aralığı)', len(labs) == 6 and labs[2] == 'Sahne 3: Örnek analiz (0:30–0:54)' and labs[5] == 'Sahne 6: Verinizle (1:20–1:30)', labs)
    pg.keyboard.press('Escape'); pg.locator('body').click(position={'x': 700, 'y': 5}); pg.keyboard.press('ArrowLeft'); pg.wait_for_timeout(120); k1 = pg.get_attribute('.sh', 'data-scene'); pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(120); k2 = pg.get_attribute('.sh', 'data-scene')
    check('klavye: ← önceki sahne, → sonraki sahne', k1 == 'school' and k2 == 'yours', (k1, k2))
    pg.keyboard.press('f'); pg.wait_for_timeout(300); fs1 = pg.evaluate("document.querySelector('.sh').classList.contains('presenting')"); pg.keyboard.press('f'); pg.wait_for_timeout(300); fs2 = pg.evaluate("document.querySelector('.sh').classList.contains('presenting')")
    check('klavye f: tam ekran/sunum modu açılır ve kapanır', fs1 is True and fs2 is False, (fs1, fs2))
    f0 = pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.sh-copy h2')).fontSize)"); pg.click('[data-act=larger]'); pg.click('[data-act=larger]'); f2 = pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.sh-copy h2')).fontSize)")
    check('yazı boyutu: A+ iki kez → data-size 2 ve başlık büyür; A+ devre dışı', pg.get_attribute('.sh', 'data-size') == '2' and f2 > f0 * 1.3 and pg.is_disabled('[data-act=larger]'), (f0, f2)); pg.click('[data-act=smaller]'); pg.click('[data-act=smaller]'); check('A− iki kez: boyut 0', pg.get_attribute('.sh', 'data-size') == '0' and pg.is_disabled('[data-act=smaller]'))
    h_btn = pg.evaluate("[...document.querySelectorAll('.sh-bar button, .sh-tools button')].map(b => Math.round(b.getBoundingClientRect().height))"); check('dokunma hedefleri: kontrol çubuğu ve araç düğmeleri ≥ 36 px', min(h_btn) >= 36, h_btn)

    # ——— D) bağımsızlık: test verisi yüklüyken Vitrin metni birebir aynı ———
    def collect():
        out = []
        for i in range(6): scene(i); pg.wait_for_timeout(400); out.append(re.sub(r'\s+', ' ', pg.inner_text('.sh-scene')))
        return out
    before = collect(); goto('research', '.drop'); pg.set_input_files('input[type=file][accept^=".xlsx"]', FIX); pg.wait_for_timeout(2500)
    check('Araştırma Merkezi test verisini aldı (Vitrin dışında)', 'Yok' not in txt('.chip.dataset'))
    goto('showcase', '.sh'); check('Vitrin yeniden açılınca yine açılışta (idle) ve veri seti çipi yüklü veriyi gösteriyor', pg.get_attribute('.sh', 'data-phase') == 'idle' and 'Yok' not in txt('.chip.dataset'))
    pg.click('[data-act=manual]'); pg.wait_for_selector('.sh-scene'); after = collect()
    check('test verisi yüklüyken 6 sahnenin metni, veri yokkenle birebir aynı (Vitrin veri kullanmaz)', before == after, [i for i, (a_, b_) in enumerate(zip(before, after)) if a_ != b_])
    check('Vitrin içinde test verisine ait ad/sayı geçmez (dosya adı, 240, 7200)', not any(re.search(r'Test_Verisi|\b7\.?200\b|\b240\b', x) for x in after))

    # ——— E) İngilizce ———
    pg.click('.seg button[lang=en]'); pg.wait_for_selector('.sh'); pg.wait_for_timeout(500)
    en = {}
    pg.click('[data-act=manual]'); pg.wait_for_selector('.sh-scene')
    for i, sid in enumerate(IDS):
        if i: scene(i)
        en[sid] = pg.inner_text('.sh-scene')
    TR_LEAK = ['Soru', 'Eşik', 'Örnek', 'kurgusal', 'Gösterim', 'Kendi verinizi', 'Doğrusal', 'sanal', 'Hesaplan', 'Okul', 'katılımcı ', 'Özet']
    check('EN: 6 sahne başlığı İngilizce', all(SCENE_H_EN[sid] in en[sid] for sid in IDS), [sid for sid in IDS if SCENE_H_EN[sid] not in en[sid]])
    check('EN: Türkçe sızıntı yok (sahne metinleri)', not any(w in ' '.join(en.values()) for w in TR_LEAK), [w for w in TR_LEAK if w in ' '.join(en.values())])
    check('EN: rozet ve kontroller İngilizce', 'Fictional sample data and assumed models' in txt('.sh-badge') and 'Next scene' == pg.get_attribute('[data-act=next]', 'aria-label') and 'Scene 6 / 6' in txt('[data-field=sceneof]'))
    scene(2); pg.wait_for_timeout(300); check('EN: örnek analiz kararı İngilizce (Threshold sözlüğü), kind aynı', 'Linear rise' in txt('.sh-seg-ex') and pg.get_attribute('.sh-sample', 'data-kind') in KIND_TR and not re.search(r'[ğüşıöçĞÜŞİÖÇ]', txt('[data-field=verdict]')))
    pg.click('.seg button[lang=tr]'); pg.wait_for_selector('.sh'); pg.wait_for_timeout(300)

    # ——— F) duyarlı: 390 px ve 1920 px ———
    pg.click('[data-act=manual]'); pg.wait_for_selector('.sh-scene')
    for w, hgt in [(390, 800), (1920, 1080)]:
        pg.set_viewport_size({'width': w, 'height': hgt}); pg.wait_for_timeout(400); of = []
        for i in range(6):
            scene(i); pg.wait_for_timeout(350); sw = pg.evaluate("document.documentElement.scrollWidth - window.innerWidth"); of.append(sw)
            if w == 390 and i in (1, 2): pg.screenshot(path=f'/tmp/shots/sh-e2e-mobile-{i}.png', full_page=True)
            if w == 1920 and i in (1, 3): pg.screenshot(path=f'/tmp/shots/sh-e2e-1920-{i}.png')
        check(f'{w}px: hiçbir sahnede yatay taşma yok', max(of) <= 1, of)
    if True:
        hb = pg.evaluate("[...document.querySelectorAll('.sh-seg')].map(b => Math.round(b.getBoundingClientRect().height))"); check('1920px: zaman çizelgesi düğmeleri ≥ 44 px', min(hb) >= 44, hb)
    pg.set_viewport_size({'width': 1440, 'height': 950})

    # ——— G) ağ, depolama, konsol ———
    store = pg.evaluate("({ ls: Object.keys(localStorage), ss: Object.keys(sessionStorage), cookies: document.cookie })")
    nonget = [(m_, u) for m_, u in reqs if m_ != 'GET']; check('ağ: hiç GET dışı istek (POST/PUT) yok', not nonget, nonget[:3])
    ext = [u for _, u in reqs if not (u.startswith(BASE) or u.startswith('blob:') or u.startswith('data:'))]; check('ağ: dış istek yok (yalnızca yerel sunucu)', not ext, ext[:3])
    check('depolama: Vitrin yeni anahtar eklemedi (yalnızca uygulama tercihleri), çerez yok', not store['ss'] and not store['cookies'] and not [k for k in store['ls'] if 'show' in k.lower() or 'sh-' in k.lower()], store)
    pg.close()

    # ——— H) sahte saatle 90 sn'lik gösterim ———
    ctx2 = b.new_context(viewport={'width': 1440, 'height': 950}); T0 = 1_800_000_000_000; pg = ctx2.new_page(); logs2 = []
    pg.on('console', lambda m: logs2.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: logs2.append('pageerror: ' + str(e)))
    pg.clock.install(time=T0); pg.clock.pause_at(T0 + 5000); pg.goto(BASE + '/#/showcase'); pg.wait_for_selector('.sh'); pg.clock.run_for(800)
    def ms(): return int(pg.get_attribute('.sh', 'data-ms'))
    def sc_(): return pg.get_attribute('.sh', 'data-scene')
    def run(msec):
        left = msec
        while left > 0: step_ = min(500, left); pg.clock.run_for(step_); left -= step_
    pg.click('[data-act=start]'); pg.clock.run_for(100); check('sahte saat: başla → oynatılıyor, saat ≈ 0, durum "Oynatılıyor"', pg.get_attribute('.sh', 'data-playing') == 'true' and ms() <= 200 and txt('[data-field=status]') == 'Oynatılıyor' and txt('[data-field=time]').startswith('0:0'), ms())
    pg.wait_for_timeout(1500); check('gerçek zaman akışı sahte saati ilerletmez (kontrollü saat)', ms() <= 200, ms())
    run(4900); check('5. saniyede hâlâ sahne 1 (ask), saat 5000±200', sc_() == 'ask' and abs(ms() - 5000) <= 200, ms())
    run(6900); check('11,9 sn: ask; 12,0 sn: model (sahne sınırı)', sc_() == 'ask', ms()); run(300); check('≈12,2 sn: model sahnesi', sc_() == 'model' and 12000 <= ms() <= 12600, (sc_(), ms()))
    # model sahnesi içi adımlar: 4 sn → 5 destekçi, 9 sn → 6 destekçi (başlangıç 3)
    pg.clock.run_for(300); check('model: başlangıç 3 destekçi (sahne içi saat ≈ 0,5 sn)', pg.get_attribute('.sh-model', 'data-seeds') == '3', pg.get_attribute('.sh-model', 'data-seeds'))
    run(4000); check('model: ≈4,5 sn → 5 destekçi (otomatik adım)', pg.get_attribute('.sh-model', 'data-seeds') == '5' and pg.get_attribute('.sh-model', 'data-final') == str(MODEL[5][-1]), pg.get_attribute('.sh-model', 'data-seeds'))
    run(5000); check('model: ≈9,5 sn → 6 destekçi, hedefe ulaşıldı (Node: %d/%d)' % (MODEL[6][-1], N), pg.get_attribute('.sh-model', 'data-seeds') == '6' and pg.get_attribute('.sh-model', 'data-final') == str(MODEL[6][-1]) and int(pg.get_attribute('[data-field=read]', 'data-count')) >= 0, pg.get_attribute('.sh-model', 'data-seeds'))
    run(3000); check('≈12,5 sn sahne içi: animasyon bitti, ulaşıldı notu', pg.get_attribute('[data-field=reach]', 'data-reached') == 'true' and int(pg.get_attribute('[data-field=read]', 'data-count')) == MODEL[6][-1], pg.get_attribute('[data-field=read]', 'data-count'))
    # duraklat / sürdür
    pg.click('[data-act=play]'); pg.clock.run_for(100); m1 = ms(); check('duraklat: durum "Duraklatıldı", oynatılmıyor', pg.get_attribute('.sh', 'data-playing') == 'false' and txt('[data-field=status]') == 'Duraklatıldı'); run(8000); check('duraklatılmışken 8 sn geçse de saat ilerlemez', ms() == m1, (m1, ms()))
    pg.click('[data-act=play]'); run(1000); check('sürdür: saat ilerler', ms() > m1 + 800, (m1, ms()))
    # dokununca duraklama: kaydırıcıyı oynat → durur, adımlar kullanıcının ayarını ezmez
    pg.evaluate("(k) => { const s = document.querySelector('#sh-seeds'); s.value = String(k); s.dispatchEvent(new Event('input', { bubbles: true })); }", 8); pg.clock.run_for(100)
    check('sahne ayarına dokununca duraklar ("sahne ayarına dokundunuz") ve kullanıcının değeri (8) uygulanır', pg.get_attribute('.sh', 'data-playing') == 'false' and 'sahne ayarına dokundunuz' in txt('[data-field=status]') and pg.get_attribute('.sh-model', 'data-seeds') == '8')
    pg.click('button[data-place=central]'); pg.clock.run_for(100)
    check('jüri kararı: yerleşim "En bağlantılı kişiler" seçilince model aynı motorla yeniden koşar (Node ile aynı son sayı)', pg.get_attribute('.sh-model', 'data-placement') == 'central' and pg.get_attribute('button[data-place=central]', 'aria-pressed') == 'true' and pg.get_attribute('.sh-model', 'data-final') == str(O['central8'][-1]), (pg.get_attribute('.sh-model', 'data-final'), O['central8'][-1]))
    pg.click('button[data-place=random]'); pg.clock.run_for(100)
    m2 = ms(); run(3000); check('dokununca durunca saat ilerlemez', ms() == m2); pg.click('[data-act=play]'); run(2000); check('sürdürünce kullanıcının ayarı bozulmaz (otomatik adım yok)', pg.get_attribute('.sh-model', 'data-seeds') == '8' and ms() > m2)
    # 30 sn → örnek analiz; sahne içi 0/8/16 sn: linear/jump/none
    to = lambda t_: pg.clock.run_for(0) or run(max(0, t_ - ms()))
    to(30_300); check('30,3 sn: örnek analiz sahnesi, doğrusal artış seçili', sc_() == 'sample' and pg.get_attribute('.sh-sample', 'data-example') == 'linear' and pg.get_attribute('.sh-sample', 'data-kind') == EX['linear']['kind'], (sc_(), ms()))
    to(38_500); check('38,5 sn (sahne içi 8,5): ani sıçrama otomatik seçildi, karar nonlinear_supported', pg.get_attribute('.sh-sample', 'data-example') == 'jump' and pg.get_attribute('.sh-sample', 'data-kind') == 'nonlinear_supported')
    to(46_500); check('46,5 sn (sahne içi 16,5): etki yok seçildi', pg.get_attribute('.sh-sample', 'data-example') == 'none' and pg.get_attribute('.sh-sample', 'data-kind') == 'no_effect')
    # 54 sn → güven: 3 sn'de değiştir, 8,5'te geri al, 11'de yeniden çalıştır
    to(54_300); check('54,3 sn: doğrulanabilirlik sahnesi, özetler eşleşiyor', sc_() == 'trust' and pg.get_attribute('.sh-trust', 'data-diff') == '0')
    to(58_000); pg.wait_for_function("document.querySelector('.sh-trust').dataset.diff !== '0'", timeout=5000); check('57,3+ sn (sahne içi 3 sn): otomatik "bir kararı değiştir" → özetler farklı', int(pg.get_attribute('.sh-trust', 'data-diff')) > 40)
    to(63_000); pg.wait_for_function("document.querySelector('.sh-trust').dataset.diff === '0'", timeout=5000); check('≈62,5+ sn: otomatik geri al → eşleşiyor', pg.get_attribute('.sh-trust', 'data-diff') == '0')
    to(66_000); pg.wait_for_timeout(300); check('≈65+ sn: otomatik yeniden çalıştırma: aynı sonuç', pg.get_attribute('[data-field=rerun]', 'data-same') == 'true' and pg.get_attribute('[data-field=rerun]', 'data-runs') == '1')
    # 70 sn → okul: 1,3 sn'de bir sonraki strateji
    to(70_400); first = pg.get_attribute('[data-field=strategy]', 'data-id'); to(72_000); second = pg.get_attribute('[data-field=strategy]', 'data-id'); to(74_000); fourth = pg.get_attribute('[data-field=strategy]', 'data-id')
    check('okul sahnesi: stratejiler 1,3 sn aralıkla sırayla seçilir (kaynak sırası)', sc_() == 'school' and first == STRAT[0]['id'] and second == STRAT[1]['id'] and fourth == STRAT[3]['id'], (first, second, fourth))
    to(80_400); check('80,4 sn: sizin verinizle (son sahne)', sc_() == 'yours' and pg.is_disabled('[data-act=next]'))
    # bitiş
    to(89_900); check('89,9 sn: hâlâ oynatılıyor', pg.get_attribute('.sh', 'data-playing') == 'true' and pg.get_attribute('.sh', 'data-finished') == 'false', ms()); run(400)
    check('90 sn: gösterim biter — saat tam 90000, 1:30 / 1:30, "Gösterim bitti (1:30)", oynat düğmesi "Baştan başlat"', ms() == 90000 and pg.get_attribute('.sh', 'data-finished') == 'true' and pg.get_attribute('.sh', 'data-playing') == 'false' and 'Gösterim bitti (1:30)' in txt('[data-field=status]') and txt('[data-act=play]').strip() == 'Baştan başlat' and txt('[data-field=time]') == '1:30 / 1:30', (ms(), txt('[data-act=play]')))
    run(5000); check('bittikten sonra saat 90000\'de kalır', ms() == 90000)
    pg.click('[data-act=play]'); pg.clock.run_for(200); check('baştan başlat: sahne 1, saat ≈ 0, oynatılıyor', sc_() == 'ask' and ms() <= 400 and pg.get_attribute('.sh', 'data-playing') == 'true' and pg.get_attribute('.sh', 'data-finished') == 'false', (sc_(), ms()))
    # çizelge düğmesine tıkla: sahneye atla, oynatma sürer; boşluk tuşu duraklatır
    pg.click('.sh-seg[data-i="3"]'); pg.clock.run_for(200); check('çizelgeden 4. sahneye atla: saat ≈ 54 sn, oynatma sürer', sc_() == 'trust' and 54000 <= ms() <= 54600 and pg.get_attribute('.sh', 'data-playing') == 'true', (sc_(), ms()))
    pg.locator('body').click(position={'x': 700, 'y': 5}); pg.keyboard.press(' '); pg.clock.run_for(100); check('boşluk tuşu: duraklatır', pg.get_attribute('.sh', 'data-playing') == 'false')
    bad2 = [l for l in logs2 if 'favicon' not in l]; check('sahte saatli oturumda konsol: hata/uyarı yok', not bad2, bad2[:3])
    ctx2.close()
    bad = [l for l in logs if 'favicon' not in l]; check('konsol: hata/uyarı yok (ana oturum)', not bad, bad[:3])
    b.close()
print(f'\n{NCHK[0]} denetim; ' + ('HEPSİ GEÇTİ' if not fails else f'{len(fails)} BAŞARISIZ: {fails}')); sys.exit(1 if fails else 0)
