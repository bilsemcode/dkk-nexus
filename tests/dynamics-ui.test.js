import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/core/stats/linalg.js';
import { generateNetwork } from '../src/core/dynamics/networks.js';
import { buildScenario, normalizeConfig, runMonteCarlo } from '../src/core/dynamics/model.js';
import { createLayout } from '../src/modules/dynamics/layout.js';
import { PRESETS, BASE_CONFIG, sameEdges, clone, ALL_NETWORK_TYPES } from '../src/modules/dynamics/presets.js';

test('yerleşim: deterministik, sonlu, [-1,1] içinde; kenarlar ortalama çiftten daha kısa', () => {
  const net = generateNetwork(50, { type: 'watts_strogatz', meanDegree: 6, rewire: 0.1 }, mulberry32(3));
  const a = createLayout(net, 5).finish(), b = createLayout(net, 5).finish(), c = createLayout(net, 6).finish();
  assert.deepEqual([...a], [...b]); assert.notDeepEqual([...a], [...c]);
  assert.ok([...a].every(v => Number.isFinite(v) && Math.abs(v) <= 1 + 1e-9));
  const d = (i, j) => Math.hypot(a[2 * i] - a[2 * j], a[2 * i + 1] - a[2 * j + 1]);
  const edgeMean = net.edges.reduce((s, [i, j]) => s + d(i, j), 0) / net.edges.length; let all = 0, cnt = 0;
  for (let i = 0; i < net.n; i++) for (let j = i + 1; j < net.n; j++) { all += d(i, j); cnt++; }
  assert.ok(edgeMean < 0.6 * (all / cnt), `kenar ${edgeMean.toFixed(3)} vs çift ${(all / cnt).toFixed(3)}`);
});

test('yerleşim: tüm ağ türleri ve boyutlar için sonlu konum; artımlı çalışma bitişi bildirir', () => {
  for (const n of [20, 100, 200]) for (const type of ALL_NETWORK_TYPES) {
    const net = generateNetwork(n, { type, meanDegree: 6, groups: 5, m: 3 }, mulberry32(n)), L = createLayout(net, 1, { iterations: 60 });
    let calls = 0; while (!L.step(10)) calls++; assert.equal(calls, 5); assert.ok([...L.normalized()].every(Number.isFinite));
  }
});

test('ön ayarlar: geçerli yapılandırma çifti; A ve B yalnızca hedeflenen noktada ayrışır; tohum ortak; ağ/eşikler ortak rastgele sayılarla aynı', () => {
  for (const p of PRESETS) {
    const [A, B] = p.make(BASE_CONFIG); normalizeConfig(A); normalizeConfig(B); assert.equal(A.seed, B.seed);
    assert.notDeepEqual(A, B, p.id);
  }
  // merkez/çevre: aynı ağ + aynı eşikler, yalnız tohum düğümleri farklı
  const [A, B] = PRESETS.find(p => p.id === 'center_periphery').make(BASE_CONFIG), sa = buildScenario(A, A.seed), sb = buildScenario(B, B.seed);
  assert.ok(sameEdges(sa.net, sb.net)); assert.deepEqual([...sa.thresholds], [...sb.thresholds]); assert.notDeepEqual(sa.seedsIdx, sb.seedsIdx);
  const deg = i => sa.net.adj[i].length;
  assert.ok(Math.min(...sa.seedsIdx.map(deg)) >= Math.max(...sb.seedsIdx.map(deg)), 'merkez tohumlar çevre tohumlarından yüksek dereceli');
  const [C, D] = PRESETS.find(p => p.id === 'network_type').make(BASE_CONFIG); assert.ok(!sameEdges(buildScenario(C, 1).net, buildScenario(D, 1).net));
});

test('varsayılan senaryo ve ön ayar çiftleri: motorla çalışır; sonuçlar [0,1]; hedefe ulaşma oranları gerçekçi aralıkta (en az bir koşulda yayılım olmayabilir)', () => {
  const r = runMonteCarlo(BASE_CONFIG, { reps: 60, baseSeed: 7 }); assert.ok(r.reachedTargetRate >= 0 && r.reachedTargetRate <= 1);
  const [A, B] = PRESETS.find(p => p.id === 'norm_sensitivity').make(BASE_CONFIG);
  const ra = runMonteCarlo(A, { reps: 80, baseSeed: 7 }), rb = runMonteCarlo(B, { reps: 80, baseSeed: 7 });
  assert.ok(ra.reachedTargetRate > rb.reachedTargetRate, 'daha duyarlı (düşük eşik) topluluk daha sık yayılır');
  const [C, D] = PRESETS.find(p => p.id === 'cluster_seeding').make(BASE_CONFIG);
  assert.ok(runMonteCarlo(C, { reps: 80, baseSeed: 7 }).final.mean > runMonteCarlo(D, { reps: 80, baseSeed: 7 }).final.mean, 'kümelenmiş ağda dağınık başlangıç, yoğunlaşmışa göre daha geniş yayılır (bu varsayımlar altında)');
});

test('clone bağımsız kopya üretir', () => { const c = clone(BASE_CONFIG); c.seeds.count = 99; assert.equal(BASE_CONFIG.seeds.count, 3); });
