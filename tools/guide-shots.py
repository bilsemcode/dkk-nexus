# Kullanım Kılavuzu ekran görüntüleri: uygulamanın güncel hâlinden, sentetik test verisiyle (Test modu) alınır.
# Çıktı: assets/guide/<dil>/<id>.webp (genişlik 1000 px, WebP) + src/modules/guide/shots.js (numaralı işaret konumları, %).
# Kullanım: node tools/serve.js 8080 &  ve yayın paketi (deney önizlemesi) için: node tools/build-site.mjs /tmp/pub/dkk-nexus && python3 -m http.server 8097 (/tmp/pub)
#           python3 -I tools/guide-shots.py
import io, json, os, sys
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = 'http://127.0.0.1:8080/?sw=off#/'
DENEY = 'http://127.0.0.1:8097/dkk-nexus/deney/'
W_OUT = 1000
MAIN = (248, 56, 1192)   # ana içerik alanı (sol menü hariç), 1440 px pencerede
TESTBTN = {'tr': 'Test verisini yükle', 'en': 'Load test data'}
# (id, rota, veri gerekir mi, kırpma: ('main', y, yükseklik) | ('full',) | ('el', seçici, üst boşluk, yükseklik), işaret seçicileri, hazırlık)
SHOTS = [
  ('home', '', False, ('full',), ['.nav .nav-group', '.nav-guide', '.top .help-link', '.top .seg', '.chip.dataset', '.hero .cta', '.hero-fig'], None),
  ('research-empty', 'research', False, ('main', 56, 844), ['.status .stats', '.drop', '.up-actions > *|0', '.up-actions > *|1', '.privacy', '.pre'], None),
  ('research', 'research', True, ('main', 170, 800), ['.status .stats', '[data-kpi=k-rate]', '[data-kpi=k-gap]', '[data-kpi=k-crit]', '[data-kpi=k-qual]', '[data-kpi=k-rt]', '.toolbar', '.filters'], None),
  ('research-map', 'research', True, ('el', 'details.dp', 8, 600), ['details.dp .dp-meta select', 'details.dp .dp-valid', 'details.dp .maptab select'], 'open'),
  ('research-settings', 'research', True, ('el', 'details.pv', 8, 400), ['details.pv .channel', 'details.pv label.fld-l', 'details.pv .setgrid'], 'open'),
  ('threshold', 'threshold', True, ('main', 170, 900), ['.thr .banner.test', '.thr .scope', '.thr-lead > *|0', '.thr-lead > *|1', '.thr .tabs'], None),
  ('behavior', 'behavior', True, ('main', 236, 900), ['.beh-filters', '.beh-tiles', '.beh .tabs', '.beh-tabgrid'], None),
  ('integrity', 'integrity', True, ('main', 170, 900), ['.igr-tiles .step|0', '.igr-tiles .step|1', '.igr-tiles .step|2', '.igr-tiles .step|3', '.igr-tiles .step|5', '.thr-grid > *|0'], None),
  ('repro', 'repro', True, ('main', 56, 900), ['.rpl-status', '.rpl-tiles .step|0', '.rpl-tiles .step|1', '.rpl-tiles .step|2', '.rpl-tiles .step|3', '.rpl-tiles .step|4'], 'repro'),
  ('dynamics', 'dynamics', False, ('main', 56, 844), ['.dyn-rail .rail-head', '.dyn-rail details.group|0', '.net-panels', '.transport', '.duel-btn', '.dyn-top > .btn:not(.duel-btn)'], 'dyn'),
  ('school', 'school', False, ('main', 56, 1300), ['.sl-guide', '.sl-tools', '.sl-steps', '.sl-col|0', '.sl-col|1', '.sl-foot .btn.primary'], None),
  ('showcase', 'showcase', False, ('main', 56, 844), ['.sh-tools', '.sh-idle .btns', '.sh-list'], None),
]

def box(pg, sel):
    s, _, n = sel.partition('|'); loc = pg.locator(s).nth(int(n or 0))
    if loc.count() == 0: return None
    return loc.bounding_box()

def pin(b, clip):
    x = b['x'] + min(b['width'] / 2, 4); y = b['y'] + min(b['height'] / 2, 4)   # öğenin sol üst köşesi (yazıyı örtmesin)
    return [round(max(2, min(98, (x - clip['x']) / clip['width'] * 100)), 1), round(max(2, min(98, (y - clip['y']) / clip['height'] * 100)), 1)]

def save(png, path):
    im = Image.open(io.BytesIO(png)).convert('RGB'); w, hgt = im.size
    im = im.resize((W_OUT, round(hgt * W_OUT / w)), Image.LANCZOS); im.save(path, 'WEBP', quality=68, method=6)
    return im.size

def run(lang, b, out):
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, device_scale_factor=1, reduced_motion='reduce')
    ctx.add_init_script(f"try{{localStorage.setItem('dkk-lang','{lang}')}}catch(e){{}}")
    pg = ctx.new_page(); loaded = False
    for sid, route, needs, crop, marks, prep in SHOTS:
        if needs and not loaded:
            pg.goto(APP + 'research'); pg.wait_for_timeout(600); pg.get_by_role('button', name=TESTBTN[lang]).click(); pg.wait_for_selector('[data-kpi]', timeout=90000); pg.wait_for_timeout(800); loaded = True
        if pg.url.startswith('http://127.0.0.1:8080/'): pg.evaluate("r => { location.hash = '#/' + r; }", route)   # bellekteki veri korunur (sayfa yenilenmez)
        else: pg.goto(APP + route)
        pg.wait_for_timeout(2500 if needs else 1500)
        if prep == 'open': pg.evaluate("document.querySelectorAll('details.dp, details.pv').forEach(d => d.open = true)"); pg.wait_for_timeout(500)
        if prep == 'repro': pg.wait_for_selector('.rpl-tiles', timeout=180000); pg.wait_for_function("!document.querySelector('.rpl-status')?.textContent.match(/Çalışıyor|Running/)", timeout=180000); pg.wait_for_timeout(800)
        if prep == 'dyn': pg.wait_for_timeout(2500)
        pg.evaluate("window.scrollTo(0,0)"); pg.mouse.move(5, 895)
        if crop[0] == 'full': clip = {'x': 0, 'y': 0, 'width': 1440, 'height': 900}
        elif crop[0] == 'main': clip = {'x': MAIN[0], 'y': crop[1], 'width': MAIN[2], 'height': crop[2]}
        else:
            eb = box(pg, crop[1]); clip = {'x': MAIN[0], 'y': eb['y'] - crop[2], 'width': MAIN[2], 'height': crop[3]}
        ps = []
        for m in marks:
            bb = box(pg, m)
            if bb is None or bb['y'] > clip['y'] + clip['height'] or bb['y'] + bb['height'] < clip['y']: print(f'  !! {lang}/{sid}: işaret bulunamadı/kadraj dışı: {m}'); ps.append(None)
            else: ps.append(pin(bb, clip))
        png = pg.screenshot(clip=clip, full_page=True)
        w, hgt = save(png, os.path.join(ROOT, 'assets/guide', lang, sid + '.webp'))
        out.setdefault(lang, {})[sid] = {'w': w, 'h': hgt, 'test': needs, 'marks': ps}
        print(f'{lang}/{sid}: {w}x{hgt}, {os.path.getsize(os.path.join(ROOT, "assets/guide", lang, sid + ".webp")) // 1024} KB, işaret {sum(1 for p in ps if p)}/{len(ps)}')
    ctx.close()

def deney(b, out):
    ctx = b.new_context(viewport={'width': 1100, 'height': 860}, device_scale_factor=1, reduced_motion='reduce'); pg = ctx.new_page()
    pg.goto(DENEY); pg.wait_for_selector('#start.active'); pg.wait_for_timeout(500)
    clip = {'x': 0, 'y': 0, 'width': 1100, 'height': 1240}
    ps = [pin(box(pg, m), clip) for m in ['[data-preview=test]', '.hero, #start h1', '#grade', '#consent', '#startBtn']]
    png = pg.screenshot(clip=clip, full_page=True); w, hgt = save(png, os.path.join(ROOT, 'assets/guide/tr/experiment.webp'))
    meta = {'w': w, 'h': hgt, 'test': False, 'marks': ps}; out.setdefault('tr', {})['experiment'] = meta; out.setdefault('en', {})['experiment'] = {**meta, 'lang': 'tr'}
    print('experiment:', w, hgt, os.path.getsize(os.path.join(ROOT, 'assets/guide/tr/experiment.webp')) // 1024, 'KB'); ctx.close()

if __name__ == '__main__':
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for lang in ['tr', 'en']: run(lang, b, out)
        deney(b, out); b.close()
    js = '// tools/guide-shots.py tarafından üretilir — elle düzenlemeyin. İşaret konumları görüntü genişliği/yüksekliğine göre yüzdedir.\nexport const SHOTS = ' + json.dumps(out, ensure_ascii=False) + ';\n'
    open(os.path.join(ROOT, 'src/modules/guide/shots.js'), 'w', encoding='utf-8').write(js)
    print('shots.js yazıldı')
