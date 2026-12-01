# n=200 tarayıcı performansı (gerçek Chrome). Sunucu: node tools/serve.js 8080.   Kullanım: python3 -I tools/e2e/perf.e2e.py [--write]
# Ölçülen: (a) Dinamikler'de 200 düğümlü ağ: çekirdek tek koşu süresi, Monte Carlo 500/1000 tekrar (Worker), oynatma kare aralığı, ana iş parçacığı takılması;
#          (b) 200 katılımcılı (6.000 karar) SENTETİK performans verisi: yükleme+analiz, Eşik/Bütünlük/ReproLab/Davranış rotalarının açılışı, takılma, JS yığını;
#          (c) ilk yükleme ve çevrimdışı önbellek boyutu.  Her ölçüm 1× ve 4× CPU kısıtlamasıyla (orta sınıf telefon benzetimi) tekrarlanır.
# Bütçeler ÖNCEDEN (ölçümden önce) cömert seçilmiştir; amaç yarış değil, "kullanılamaz" sınırını yakalamaktır. Süreler bu sandbox'a (başsız Chrome, yazılım oluşturma) özgüdür:
# gerçek cihaz performansının KANITI değildir. Veri yalnızca bu dosyanın içinde, tohumlu RNG ile üretilir; depoya yazılmaz, araştırma verisi değildir.
import sys, os, io, csv, json, re, time, random, platform
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); BASE = 'http://127.0.0.1:8080'
WRITE = '--write' in sys.argv; fails = []; NCHK = [0]; RES = {'environment': {}, 'runs': {}}
def check(name, cond, extra=''):
    NCHK[0] += 1; print(('OK   ' if cond else 'FAIL ') + name + (' — ' + str(extra)[:500] if extra and not cond else ''), flush=True)
    if not cond: fails.append(name)
# ——— Bütçeler (1× CPU; 4× koşuda KAT ile çarpılır) ———
B = dict(route_open=3000, mc500=30000, mc1000=60000, core_run=60, mc_gap=300, play_mean=50, upload=10000, route_data=10000, repro=60000, upload_gap=500, heap_mb=300, shell_kb=1500, cache_kb=6000, route_gap=500)
KAT = {1: 1, 4: 5}   # 4× CPU kısıtlaması için bütçe çarpanı (zaman bütçeleri); takılma bütçeleri ayrıca ×2
def make_perf_csv(n_part=200, n_sc=30, seed=2024):
    rnd = random.Random(seed); out = io.StringIO(); w = csv.writer(out); w.writerow(['participant_code', 'scenario_id', 'defender_count', 'decision'])
    other = ['support_aggressor', 'silent', 'private_support', 'report']
    for p in range(1, n_part + 1):
        base = min(max(rnd.gauss(0.35, 0.12), 0.05), 0.8)
        for s in range(n_sc):
            k = s % 5; d = 'public_defend' if rnd.random() < min(base + 0.03 * k, 0.95) else rnd.choice(other)
            w.writerow([f'P{p:03d}', f'S{s:02d}', k, d])
    return out.getvalue()
INIT = """(() => { window.__perf = { long: [], gaps: [], on: false };
  try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__perf.long.push({ d: e.duration, t: e.startTime }))).observe({ type: 'longtask', buffered: true }); } catch (e) {}
  (function loop(prev) { requestAnimationFrame(ts => { if (prev && window.__perf.on) window.__perf.gaps.push(ts - prev); loop(ts); }); })(0); })();"""
def win_start(pg): pg.evaluate("window.__perf.gaps.length = 0; window.__perf.long.length = 0; window.__perf.on = true")
def win_end(pg):
    return pg.evaluate("""(() => { const P = window.__perf; P.on = false; const g = P.gaps.slice().sort((a, b) => a - b), n = g.length;
      return { frames: n, maxGap: n ? g[n - 1] : 0, p95Gap: n ? g[Math.floor(0.95 * (n - 1))] : 0, meanGap: n ? g.reduce((a, b) => a + b, 0) / n : 0, nLong: P.long.length, maxLong: P.long.reduce((a, b) => Math.max(a, b.d), 0) }; })()""")
def timed(fn):
    t0 = time.perf_counter(); fn(); return (time.perf_counter() - t0) * 1000
def r0(x): return round(x, 1)

def run_rate(b, rate):
    k = KAT[rate]; R = {'cpuThrottle': rate}; RES['runs'][f'{rate}x'] = R; tag = f'[{rate}× CPU]'
    def ctx_page():
        ctx = b.new_context(viewport={'width': 1440, 'height': 900}); pg = ctx.new_page(); ctx.add_init_script(INIT)
        cdp = ctx.new_cdp_session(pg); cdp.send('Emulation.setCPUThrottlingRate', {'rate': rate}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        return ctx, pg, errs
    # ——— (a) Dinamikler, n = 200 ———
    ctx, pg, errs = ctx_page(); pg.goto('about:blank')
    ms = timed(lambda: (pg.goto(BASE + '/#/dynamics'), pg.wait_for_selector('.net-panel canvas')))
    R['dynamicsOpenMs'] = r0(ms); check(f'{tag} Dinamikler ilk açılış {ms:.0f} ms (bütçe ≤ {B["route_open"] * k})', ms <= B['route_open'] * k)
    pg.click('.seg[aria-label="Düğüm sayısı"] button:has-text("200")'); pg.wait_for_timeout(1200)
    check(f'{tag} düğüm sayısı 200 seçili', pg.get_attribute('.seg[aria-label="Düğüm sayısı"] button:has-text("200")', 'aria-pressed') == 'true')
    core = pg.evaluate("""async () => { const M = await import('/src/core/dynamics/model.js'); const cfg = { ...M.DEFAULTS, n: 200 }; M.runOnce(cfg, 1); const t0 = performance.now(), R = 15;
      for (let i = 0; i < R; i++) M.runOnce(cfg, 100 + i); return { msPerRun: (performance.now() - t0) / R, n: cfg.n, steps: cfg.steps }; }""")
    R['coreMsPerRun'] = r0(core['msPerRun']); R['coreN'] = core['n']; R['coreSteps'] = core['steps']
    check(f'{tag} çekirdek: n={core["n"]}, {core["steps"]} adım, tek koşu {core["msPerRun"]:.1f} ms (bütçe ≤ {B["core_run"] * k})', core['n'] == 200 and core['msPerRun'] <= B['core_run'] * k)
    for reps in (500, 1000):
        pg.wait_for_function("(() => { const e = document.querySelector('.mc-status'); return !!e && e.textContent === ''; })()", timeout=300000, polling=200)  # önceki (otomatik) koşu bitsin
        pg.evaluate("""() => { const el = document.querySelector('.mc-status'); window.__mc = { start: null, end: null }; new MutationObserver(() => { const tx = el.textContent; const now = performance.now();
            if (window.__mc.start === null && tx !== '') window.__mc.start = now; else if (window.__mc.start !== null && window.__mc.end === null && tx === '') window.__mc.end = now; }).observe(el, { childList: true, characterData: true, subtree: true }); }""")
        win_start(pg); pg.click(f'.seg[aria-label="Monte Carlo tekrar sayısı"] button:has-text("{reps}")')
        pg.wait_for_function("window.__mc.end !== null", timeout=300000, polling=200); g = win_end(pg); mc = pg.evaluate("window.__mc"); dur = mc['end'] - mc['start']
        R[f'mc{reps}'] = {'ms': r0(dur), 'maxGapMs': r0(g['maxGap']), 'p95GapMs': r0(g['p95Gap']), 'longTasks': g['nLong'], 'maxLongTaskMs': r0(g['maxLong'])}
        bud = B['mc500' if reps == 500 else 'mc1000'] * k; gap_bud = B['mc_gap'] * (2 if rate > 1 else 1)
        check(f'{tag} Monte Carlo {reps} tekrar (n=200, Worker): {dur / 1000:.1f} s (bütçe ≤ {bud / 1000:.0f} s)', dur <= bud)
        check(f'{tag} Monte Carlo {reps} sırasında arayüz akıcı: en büyük kare aralığı {g["maxGap"]:.0f} ms, uzun görev {g["nLong"]} (bütçe ≤ {gap_bud} ms)', g['maxGap'] <= gap_bud, g)
        pg.wait_for_timeout(500)
        tile = pg.locator('.tile .l').first.inner_text(); R[f'mc{reps}']['tileText'] = tile.strip()[:120]
        check(f'{tag} {reps} tekrar sonucu çizildi ve özet {reps} tekrara dayanıyor', pg.locator('.tile').count() >= 1 and re.search(r'/\s*' + (r'1\.?000' if reps == 1000 else '500') + r'\b', tile) is not None, tile)
        est = core['msPerRun'] * reps; R[f'mc{reps}']['estimateFromThrottledMainThreadMs'] = r0(est)
        check(f'{tag} Monte Carlo {reps}: Worker CPU kısıtlamasından etkilenmez; aynı çekirdeğin kısıtlı ana iş parçacığı tahmini {est / 1000:.1f} s (bütçe ≤ {bud / 1000:.0f} s)', est <= bud)
    # oynatma: canvas yeniden çizimi (n=200)
    pg.click('.seg[aria-label="Düğüm sayısı"] button:has-text("200")'); pg.wait_for_timeout(600)
    try:
        pg.click('button:has-text("Oynat")', timeout=3000); win_start(pg); pg.wait_for_timeout(3000); g = win_end(pg)
        R['playback'] = {'meanFrameMs': r0(g['meanGap']), 'p95FrameMs': r0(g['p95Gap']), 'frames': g['frames']}
        bud = B['play_mean'] * (4 if rate > 1 else 1); check(f'{tag} oynatma (n=200): ortalama kare aralığı {g["meanGap"]:.0f} ms (bütçe ≤ {bud})', g['frames'] >= 5 and g['meanGap'] <= bud, g)
        pg.click('button:has-text("Duraklat")', timeout=3000)
    except Exception as e: check(f'{tag} oynatma ölçülebildi', False, e)
    check(f'{tag} Dinamikler: sayfa hatası/konsol hatası yok', not errs, errs[:3]); ctx.close()
    # ——— (b) 200 katılımcı, 6.000 karar ———
    csv_text = make_perf_csv(); ctx, pg, errs = ctx_page(); pg.goto('about:blank'); pg.goto(BASE + '/#/research'); pg.wait_for_selector('.drop'); pg.wait_for_timeout(500)
    win_start(pg)
    ms = timed(lambda: (pg.set_input_files('input[type=file][accept^=".xlsx"]', files=[{'name': 'performans_200.csv', 'mimeType': 'text/csv', 'buffer': csv_text.encode()}]), pg.wait_for_selector('.st-done', timeout=300000)))
    g = win_end(pg); pg.wait_for_selector('.rgrid svg', timeout=60000); nums = [x.strip() for x in pg.locator('.stat-v').all_inner_texts()]
    R['upload'] = {'ms': r0(ms), 'maxGapMs': r0(g['maxGap']), 'longTasks': g['nLong'], 'maxLongTaskMs': r0(g['maxLong']), 'counters': nums}
    check(f'{tag} yüklenen veri doğru okundu: sayaçlar {nums}', nums[:2] == ['200', '6.000'] or (nums and nums[0] == '200' and '6' in nums[1]), nums)
    check(f'{tag} 200 katılımcı yükleme+okuma+doğrulama+analiz: {ms / 1000:.1f} s (bütçe ≤ {B["upload"] * k / 1000:.0f} s)', ms <= B['upload'] * k)
    gb = B['upload_gap'] * (3 if rate > 1 else 1); check(f'{tag} yükleme/analiz sırasında en büyük kare aralığı {g["maxGap"]:.0f} ms, uzun görev {g["nLong"]} (en uzun {g["maxLong"]:.0f} ms; bütçe ≤ {gb} ms)', g['maxGap'] <= gb, g)
    def route(name, hash_, sel, budget_ms, extra_wait=0):
        win_start(pg); ms = timed(lambda: (pg.evaluate(f"location.hash = '#/{hash_}'"), pg.wait_for_selector(sel, timeout=300000))); pg.wait_for_timeout(extra_wait); g = win_end(pg)
        R['route_' + hash_] = {'ms': r0(ms), 'maxGapMs': r0(g['maxGap']), 'longTasks': g['nLong'], 'maxLongTaskMs': r0(g['maxLong'])}
        check(f'{tag} {name} (200 katılımcı): {ms / 1000:.1f} s (bütçe ≤ {budget_ms * k / 1000:.0f} s)', ms <= budget_ms * k, g)
        gb = B['route_gap'] * (3 if rate > 1 else 1); check(f'{tag} {name}: ana iş parçacığı takılması — en büyük kare aralığı {g["maxGap"]:.0f} ms, uzun görev {g["nLong"]} (en uzun {g["maxLong"]:.0f} ms; bütçe ≤ {gb} ms)', g['maxGap'] <= gb, g); return g
    route('Eşik', 'threshold', '.thr-grid .verdict', B['route_data']); pg.wait_for_selector('.thr .chart svg', timeout=60000)
    route('Bütünlük', 'integrity', '.igr code.hash', B['route_data'])
    route('ReproLab', 'repro', '.rpl-status [data-state=done]', B['repro']); pg.wait_for_selector('.rpl-stack', timeout=60000)
    route('Davranış', 'behavior', '.beh-stack', B['route_data']); pg.wait_for_selector('[data-card=pat] .chart svg, [data-card=pat] [data-state=none]', timeout=120000, state='attached')
    heap = pg.evaluate("performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null"); R['jsHeapMB'] = r0(heap) if heap is not None else None
    check(f'{tag} JS yığını tüm rotalardan sonra {heap and round(heap)} MB (bütçe ≤ {B["heap_mb"]} MB)', heap is not None and heap <= B['heap_mb'])
    check(f'{tag} 200 katılımcı: sayfa/konsol hatası yok', not errs, errs[:3]); ctx.close()

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--enable-precise-memory-info'])
    RES['environment'] = {'chrome': b.version, 'platform': platform.platform(), 'cpuCount': os.cpu_count(), 'headless': True, 'note': 'Süreler bu sandbox için göstergedir; gerçek cihaz performansı kanıtı değildir.', 'perfData': '200 katılımcı × 30 senaryo = 6.000 karar, sentetik (tohum 2024), depoya yazılmaz'}
    # (c) ilk yükleme ve çevrimdışı önbellek boyutu
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}); pg = ctx.new_page(); pg.goto('about:blank')
    ms = timed(lambda: (pg.goto(BASE + '/'), pg.wait_for_selector('.nav-item')))
    res = pg.evaluate("performance.getEntriesByType('resource').map(e => e.encodedBodySize)"); shell_kb = sum(res) / 1024
    src = open(os.path.join(ROOT, 'sw-precache.js'), encoding='utf-8').read(); files = json.loads(src[src.index('{'):src.rindex('}') + 1])['files']
    missing = [f for f in files if not os.path.exists(os.path.join(ROOT, f))]; total_kb = sum(os.path.getsize(os.path.join(ROOT, f)) for f in files if f not in missing) / 1024
    RES['load'] = {'firstLoadMs': r0(ms), 'firstLoadTransferKB': round(shell_kb), 'precacheFiles': len(files), 'precacheTotalKB': round(total_kb)}
    check(f'ilk yükleme (ana sayfa) {ms:.0f} ms, aktarılan {shell_kb:.0f} KB (bütçe ≤ {B["route_open"]} ms, ≤ {B["shell_kb"]} KB)', ms <= B['route_open'] and shell_kb <= B['shell_kb'])
    check(f'çevrimdışı önbellek: {len(files)} dosya, {total_kb:.0f} KB (bütçe ≤ {B["cache_kb"]} KB; eksik dosya {len(missing)})', not missing and len(files) > 50 and 100 < total_kb <= B['cache_kb'], missing[:3]); ctx.close()
    for rate in (1, 4): run_rate(b, rate)
    b.close()
if WRITE:
    out = os.path.join(ROOT, 'verify/perf-results.json'); json.dump(RES, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=2); print('yazıldı:', out)
print(f'\n{NCHK[0]} ölçüm, {len(fails)} başarısız'); print('SONUÇ: ' + ('HEPSİ GEÇTİ' if not fails else 'BAŞARISIZ: ' + '; '.join(fails)))
sys.exit(1 if fails else 0)
