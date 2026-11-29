# Geliştirme yardımcısı: yerel sunucuya bağlanıp ekran görüntüsü + konsol hataları alır. Kullanım: python3 -I tools/e2e/shot.py <yol> <çıktı.png> [genişlik yükseklik] [bekleme_ms]
import sys, json
from playwright.sync_api import sync_playwright
path, out = sys.argv[1], sys.argv[2]
w, hgt = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (1440, 900)
wait = int(sys.argv[5]) if len(sys.argv) > 5 else 1200
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': w, 'height': hgt}); logs = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
    pg.on('pageerror', lambda e: logs.append('pageerror: ' + str(e)))
    pg.on('requestfailed', lambda r: logs.append('requestfailed: ' + r.url))
    pg.goto('http://127.0.0.1:8080' + path); pg.wait_for_timeout(wait)
    full = len(sys.argv) > 6 and sys.argv[6] == 'full'
    if full:
        pg.evaluate("document.querySelectorAll('.dyn-rail').forEach(e=>{e.style.position='static';e.style.maxHeight='none'})")
    pg.screenshot(path=out, full_page=full); print('console:', json.dumps(logs, ensure_ascii=False)); b.close()
