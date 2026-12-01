# Erişilebilirlik denetimi (gerçek Chrome). Sunucu: node tools/serve.js 8080
# axe-core bu (çevrimdışı) ortamda yok; yerine tools/e2e/a11y_audit.js (WCAG 2.2 AA'nın otomatikleştirilebilen bölümü) sayfa içinde çalıştırılır:
# dil, başlık, landmark, başlık sırası, erişilebilir ad, görsel/tuval alternatifi, benzersiz id, aria başvuruları, rol geçerliliği, tabindex>0,
# kontrast (1.4.3), hedef boyutu (2.5.8), tablo adı. Ek olarak GERÇEK Tab tuşuyla: atlama bağlantısı, odak göstergesi (2.4.7), odağın örtülmemesi (2.4.11),
# klavye tuzağı yok (2.1.2); azaltılmış hareket; 320 px yeniden akış (1.4.10) ve 640 px (≈%200 yakınlaştırma) taşma.
# SINIR: otomatik denetim erişilebilirliği KANITLAMAZ; ekran okuyucu ve gerçek kullanıcı denemesi yapılmadı. Canvas içeriği (ağ çizimi) metin alternatifiyle sınırlıdır.
import sys, os, json
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); BASE = 'http://127.0.0.1:8080'
AUDIT = open(os.path.join(ROOT, 'tools/e2e/a11y_audit.js'), encoding='utf-8').read().strip().rstrip(';')
fails = []; NCHK = [0]
def check(name, cond, extra=''):
    NCHK[0] += 1; print(('OK   ' if cond else 'FAIL ') + name + (' — ' + str(extra)[:700] if extra and not cond else ''))
    if not cond: fails.append(name)
ROUTES = ['', 'research', 'dynamics', 'threshold', 'integrity', 'repro', 'behavior', 'school', 'showcase', 'guide', 'guide/threshold', 'guide/data']
NAME = {'': 'ana sayfa'}
def audit(pg, lang='tr'):
    # denetim SON görünümü ölçer: sonlu giriş animasyonları (opaklık geçişi) bitirilir; sonsuz animasyonlara dokunulmaz
    pg.evaluate("document.getAnimations().forEach(a => { const t = a.effect && a.effect.getTiming(); if (t && t.iterations !== Infinity) { try { a.finish(); } catch (e) {} } })")
    return pg.evaluate('(' + AUDIT + ')({lang:"' + lang + '"})')
def settle(pg, r): pg.wait_for_timeout(2500 if r in ('repro', 'behavior', 'dynamics') else 1200)
def load_test_data(pg):
    pg.goto(BASE + '/#/research'); pg.wait_for_selector('[data-fid=test]'); pg.click('[data-fid=test]'); pg.wait_for_selector('.st-done', timeout=60000)
def fmt(v): return '; '.join(f"{x['rule']} {x['sel'][-50:]} {x['msg'][:80]}" for x in v[:4])

FOCUS_JS = """() => { const e = document.activeElement; if (!e || e === document.body) return null; const s = getComputedStyle(e), r = e.getBoundingClientRect();
  const oc = s.outlineColor.match(/[\\d.]+/g) || [], oa = oc.length > 3 ? +oc[3] : 1;
  const outline = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 && oa > 0, shadow = s.boxShadow !== 'none';
  const cx = Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1), cy = Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1), top = document.elementFromPoint(cx, cy);
  return { id: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''), text: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30), indicator: outline || shadow, fv: e.matches(':focus-visible'),
    covered: !!top && !(e === top || e.contains(top) || top.contains(e)), inView: r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight, key: e.tagName + '|' + r.left.toFixed(0) + '|' + r.top.toFixed(0) } }"""

def tab_walk(pg, limit=70):
    stops = []; same = 0; last = None
    pg.evaluate("window.scrollTo(0,0); document.activeElement && document.activeElement.blur && document.activeElement.blur()")
    for i in range(limit):
        pg.keyboard.press('Tab'); st = pg.evaluate(FOCUS_JS)
        if st is None: break
        same = same + 1 if last == st['key'] else 0; last = st['key']; stops.append(st)
        if same >= 3: break
    return stops

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    # 1) boş durum (veri yok) ve veri yüklüyken: tüm modüller × 1440/390
    for vw, vh in [(1440, 900), (390, 844)]:
        ctx = b.new_context(viewport={'width': vw, 'height': vh}); pg = ctx.new_page(); logs = []
        pg.on('console', lambda m: logs.append(m.text) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: logs.append(str(e)))
        for state in ('boş durum', 'veri yüklü'):
            if state == 'veri yüklü': load_test_data(pg)
            for r in ROUTES:
                pg.goto(BASE + '/#/' + r); settle(pg, r)
                if r == 'showcase': pg.click('button:has-text("Sahneleri elle gez")'); pg.wait_for_timeout(400)
                o = audit(pg); check(f'{vw}px · {state} · {NAME.get(r, r)}: otomatik denetim ihlali yok (kontrast {o["contrast"]["checked"]} metin)', not o['violations'], fmt(o['violations']))
        if vw == 1440:
            # Vitrin: 6 sahnenin hepsi (ileri düğmesiyle) — koyu sahne kontrastı dahil
            pg.goto(BASE + '/#/'); pg.wait_for_timeout(300); pg.goto(BASE + '/#/showcase'); pg.click('button:has-text("Sahneleri elle gez")'); pg.wait_for_timeout(300)
            for i in range(6):
                pg.wait_for_timeout(700); o = audit(pg); check(f'Vitrin sahne {i + 1}/6: denetim ihlali yok', not o['violations'], fmt(o['violations']))
                if i < 5: pg.keyboard.press('ArrowRight')
            # İngilizce: dil özniteliği ve ihlal yok
            pg.click('.seg button:has-text("EN")'); pg.wait_for_timeout(400)
            for r in ROUTES:
                pg.goto(BASE + '/#/' + r); settle(pg, r)
                if r == 'showcase':
                    try: pg.click('button:has-text("Browse scenes"), button:has-text("Browse the scenes")', timeout=1500)
                    except Exception: pass
                o = audit(pg, 'en'); check(f'EN · {NAME.get(r, r)}: html lang=en ve denetim ihlali yok', pg.evaluate('document.documentElement.lang') == 'en' and not o['violations'], fmt(o['violations']))
            pg.click('.seg button:has-text("TR")'); pg.wait_for_timeout(300)
            check('dil değiştirme düğmeleri aria-pressed taşır ve TR seçilince lang=tr', pg.evaluate("document.documentElement.lang") == 'tr' and pg.get_attribute('.seg button:has-text("TR")', 'aria-pressed') == 'true' and pg.get_attribute('.seg button:has-text("EN")', 'aria-pressed') == 'false')
        check(f'{vw}px: konsolda hata/uyarı yok', not logs, logs[:3]); ctx.close()

    # 2) klavye: atlama bağlantısı, odak göstergesi, odağın örtülmemesi, tuzak yok
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}); pg = ctx.new_page(); load_test_data(pg)
    for r in ROUTES:
        if r == 'showcase': pg.goto('about:blank')  # taze yükleme: tıklama, odak başlangıç noktasını kaydırmasın
        pg.goto(BASE + '/#/' + r); settle(pg, r)
        stops = tab_walk(pg); first = stops[0] if stops else None
        check(f'klavye · {NAME.get(r, r)}: ilk Tab durağı "içeriğe geç" bağlantısı', bool(first) and first['id'].startswith('a.skip'), first)
        noind = [s['id'] + ' "' + s['text'] + '"' for s in stops if not s['indicator'] or not s['fv']]
        check(f'klavye · {NAME.get(r, r)}: {len(stops)} durağın hepsinde odak göstergesi var (2.4.7)', stops and not noind, noind[:4])
        cov = [s['id'] + ' "' + s['text'] + '"' for s in stops if s['covered']]
        check(f'klavye · {NAME.get(r, r)}: odaklanan öğe başka bir öğeyle örtülmüyor (2.4.11)', not cov, cov[:4])
        check(f'klavye · {NAME.get(r, r)}: Tab ile ilerlenir, klavye tuzağı yok ve gizli öğeye düşülmez', len(stops) >= 8 and all(s['inView'] for s in stops), len(stops))
        # atlama bağlantısını AYRI, taze bir sayfada sına: Tab dolaşması odak başlangıç noktasını kaydırır (Chrome), bu yüzden aynı sayfada güvenilmez
        p2 = ctx.new_page(); p2.goto(BASE + '/#/' + r); settle(p2, r); h0 = p2.evaluate('location.hash'); v0 = p2.evaluate("document.getElementById('main').innerHTML.length"); p2.keyboard.press('Tab'); p2.keyboard.press('Enter'); p2.wait_for_timeout(300)
        ok = p2.evaluate("(() => { const m = document.getElementById('main'); return !!m && (document.activeElement === m || m.contains(document.activeElement)); })()")
        h1 = p2.evaluate('location.hash'); v1 = p2.evaluate("document.getElementById('main').innerHTML.length")
        check(f'klavye · {NAME.get(r, r)}: atlama bağlantısı (Tab, Enter) odağı ana içeriğe taşır', ok, p2.evaluate("document.activeElement && document.activeElement.outerHTML.slice(0, 100)"))
        check(f'klavye · {NAME.get(r, r)}: atlama bağlantısı sayfayı/yolu değiştirmez (hash {h0!r} aynı, içerik silinmedi)', h1 == h0 and v1 > 0.5 * v0, (h0, h1, v0, v1)); p2.close()
    ctx.close()

    # 3) azaltılmış hareket, yeniden akış, yakınlaştırma
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); pg = ctx.new_page(); load_test_data(pg)
    for r in ROUTES:
        pg.goto(BASE + '/#/' + r); settle(pg, r)
        n = pg.evaluate("document.getAnimations().filter(a => { const t = a.effect && a.effect.getTiming(); return t && (t.duration > 50 && (t.iterations === Infinity || t.iterations > 1)); }).length")
        check(f'azaltılmış hareket · {NAME.get(r, r)}: sonsuz/uzun CSS animasyonu yok', n == 0, n)
    ctx.close()
    for vw, vh, label in [(320, 640, '320 px (1.4.10 yeniden akış)'), (640, 450, '640 px (≈%200 yakınlaştırma)')]:
        ctx = b.new_context(viewport={'width': vw, 'height': vh}); pg = ctx.new_page(); load_test_data(pg)
        for r in ROUTES:
            pg.goto(BASE + '/#/' + r); settle(pg, r)
            if r == 'showcase': pg.click('button:has-text("Sahneleri elle gez")'); pg.wait_for_timeout(300)
            ov = pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth"); check(f'{label} · {NAME.get(r, r)}: yatay taşma yok', ov <= 1, ov)
        ctx.close()
    b.close()
print(f'\n{NCHK[0]} denetim, {len(fails)} başarısız'); print('SONUÇ: ' + ('HEPSİ GEÇTİ' if not fails else 'BAŞARISIZ: ' + '; '.join(fails)))
sys.exit(1 if fails else 0)
