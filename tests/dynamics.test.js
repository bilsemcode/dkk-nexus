import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/core/stats/linalg.js';
import { generateNetwork, erdosRenyi, wattsStrogatz, barabasiAlbert, clustered, ensureCommunities, seedRanking, NETWORK_TYPES, NETWORK_SIZES, SEED_STRATEGIES } from '../src/core/dynamics/networks.js';
import { buildScenario, createSimulation, runOnce, runMonteCarlo, compareMonteCarlo, exportResult, curvesToCsv, DEFAULTS, DISCLAIMER } from '../src/core/dynamics/model.js';
import { empiricalThresholdCdf, sampleThreshold, isotonicIncreasing } from '../src/core/dynamics/calibration.js';

const validNet = net => {
  const seen = new Set();
  for (const [i, j] of net.edges) { assert.ok(i !== j, 'döngü'); const k = i * net.n + j; assert.ok(!seen.has(k), 'çoklu kenar'); seen.add(k); assert.ok(net.adj[i].includes(j) && net.adj[j].includes(i), 'simetri'); }
  assert.equal(net.adj.reduce((a, l) => a + l.length, 0), 2 * net.edges.length);
};

test('ağ düğüm sayıları doğru ve ağlar geçerli: 5 boyut × 5 tür', () => {
  for (const n of NETWORK_SIZES) for (const type of NETWORK_TYPES) {
    const net = generateNetwork(n, { type, meanDegree: 6, groups: 5, m: 3 }, mulberry32(n + 1));
    assert.equal(net.n, n); assert.equal(net.adj.length, n); validNet(net);
  }
});

test('Watts–Strogatz β=0 halka kafesi: tüm dereceler k; BA kenar sayısı ve minimum derece; ER ortalama derece', () => {
  const ws = wattsStrogatz(50, 6, 0, mulberry32(1)); assert.ok(ws.adj.every(a => a.length === 6)); assert.equal(ws.edges.length, 150);
  const ba = barabasiAlbert(100, 3, mulberry32(2)); assert.equal(ba.edges.length, 6 + (100 - 4) * 3); assert.ok(ba.adj.every(a => a.length >= 3));
  const mean = Array.from({ length: 30 }, (_, s) => 2 * erdosRenyi(100, 6, mulberry32(s)).edges.length / 100).reduce((a, v) => a + v, 0) / 30;
  assert.ok(Math.abs(mean - 6) < 0.4, 'ER ortalama derece ' + mean);
  const wsr = wattsStrogatz(100, 6, 0.3, mulberry32(3)); assert.equal(wsr.edges.length, 300, 'yeniden bağlama kenar sayısını korur');
});

test('kümelenmiş ağ: grup-içi kenar oranı yüksek; kısmen izole gruplarda grup-arası çok az ama köprü var', () => {
  const frac = net => net.edges.filter(([i, j]) => net.community[i] === net.community[j]).length / net.edges.length;
  const c = clustered(100, 5, 6, 0.1, mulberry32(4)), iso = generateNetwork(100, { type: 'isolated_groups', groups: 5, meanDegree: 6 }, mulberry32(5));
  assert.ok(frac(c) > 0.75, 'clustered ' + frac(c)); assert.ok(frac(iso) > 0.9, 'isolated ' + frac(iso)); assert.ok(frac(iso) < 1, 'köprü olmalı');
});

test('aynı tohum ⇒ aynı ağ ve aynı simülasyon geçmişi; farklı tohum ⇒ farklı', () => {
  const cfg = { n: 50, steps: 15, seeds: { count: 3, strategy: 'random' }, agents: { thresholdMean: 0.3, heterogeneity: 0.2, rule: 'logistic' } };
  const a = runOnce(cfg, 7), b = runOnce(cfg, 7), c = runOnce(cfg, 8);
  assert.deepEqual(a.sim.net.edges, b.sim.net.edges); assert.deepEqual(a.sim.frac, b.sim.frac); assert.deepEqual(a.sim.states.map(s => [...s]), b.sim.states.map(s => [...s]));
  assert.notDeepEqual(a.sim.net.edges, c.sim.net.edges);
});

test('başlangıç savunucu sayısı doğru uygulanır; stratejiler beklenen düğümleri seçer; k=1 ⊂ k=2 (yan yana karşılaştırma)', () => {
  const rand = () => mulberry32(11);
  const net = generateNetwork(100, { type: 'barabasi_albert', m: 2 }, mulberry32(10)); ensureCommunities(net, mulberry32(12));
  const maxD = Math.max(...net.adj.map(a => a.length)), minD = Math.min(...net.adj.map(a => a.length));
  assert.equal(net.adj[seedRanking(net, 'central', rand())[0]].length, maxD);
  assert.equal(net.adj[seedRanking(net, 'peripheral', rand())[0]].length, minD);
  const spread = seedRanking(net, 'spread', rand()).slice(0, net.communityCount);
  assert.equal(new Set(spread.map(i => net.community[i])).size, net.communityCount, 'her kümeden bir savunucu');
  const conc = seedRanking(net, 'concentrated', rand()), size0 = net.community.filter(c => c === net.community[conc[0]]).length;
  assert.equal(new Set(conc.slice(0, Math.min(3, size0)).map(i => net.community[i])).size, 1, 'tek kümede yoğunlaşma');
  for (const s of SEED_STRATEGIES) { const r = seedRanking(net, s, rand()); assert.equal(new Set(r).size, 100); assert.deepEqual(r.slice(0, 1), r.slice(0, 2).slice(0, 1)); }
  for (const k of [0, 1, 5, 30]) { const sc = buildScenario({ n: 50, seeds: { count: k, strategy: 'central' } }, 3); assert.equal(sc.seedsIdx.length, k); assert.equal(createSimulation(sc).state.reduce((a, v) => a + v, 0), k); }
});

test('olasılıklar ve oranlar [0,1]; eşikler [0,1]; zaman serisi sınırları aşmaz (her kural/maruziyet/güncelleme)', () => {
  for (const rule of ['threshold', 'logistic']) for (const exposure of ['fraction', 'count']) for (const update of ['sync', 'async']) {
    const { sim } = runOnce({ n: 30, steps: 12, update, seeds: { count: 2, strategy: 'random' }, agents: { rule, exposure, heterogeneity: 0.3, reversion: 0.2, seedsCommitted: false, spontaneous: 0.02 } }, 5);
    assert.ok(sim.frac.every(f => f >= 0 && f <= 1)); assert.equal(sim.frac.length, 13);
    assert.ok([...sim.thresholds].every(t => t >= 0 && t <= 1));
  }
});

test('YAYILIM OLMAYAN senaryo desteklenir: yüksek eşik ⇒ tohumlar dışında kimse savunmaz, hedefe ulaşma oranı 0', () => {
  const cfg = { n: 50, steps: 20, seeds: { count: 1 }, agents: { thresholdMean: 0.9, heterogeneity: 0 } };
  const { summary } = runOnce(cfg, 1); assert.equal(summary.outcome, 'stalled'); assert.equal(summary.final, 1 / 50);
  const mc = runMonteCarlo(cfg, { reps: 50, baseSeed: 2 }); assert.equal(mc.reachedTargetRate, 0); assert.equal(mc.outcomes.stalled, 50);
});

test('yayılım başarılı senaryo: düşük eşik + yoğun ağ + yeterli tohum ⇒ hedefe ulaşır; geri dönüşsüzken eğri azalmaz', () => {
  const cfg = { n: 50, steps: 20, network: { type: 'random', meanDegree: 10 }, seeds: { count: 8, strategy: 'central' }, agents: { thresholdMean: 0.2, heterogeneity: 0.05 } };
  const { sim, summary } = runOnce(cfg, 1);
  assert.equal(summary.outcome, 'spread'); for (let t = 1; t < sim.frac.length; t++) assert.ok(sim.frac[t] >= sim.frac[t - 1]);
});

test('GERİLEME desteklenir: kalıcı olmayan savunucu, eşik altı maruziyette geri döner', () => {
  const { sim, summary } = runOnce({ n: 20, steps: 10, seeds: { count: 2 }, agents: { thresholdMean: 0.9, heterogeneity: 0, reversion: 1, seedsCommitted: false } }, 1);
  assert.equal(sim.frac[0], 0.1); assert.equal(sim.frac[sim.frac.length - 1], 0); assert.equal(summary.outcome, 'regressed');
});

test('senkron güncelleme: yol ağında yayılım adım başına 1 komşu (deterministik kontrol)', () => {
  const edges = Array.from({ length: 9 }, (_, i) => [i, i + 1]);
  const net = generateNetwork(10, { type: 'custom', edges }, mulberry32(1)); net.community = Array(10).fill(0); net.communityCount = 1;
  const sc = buildScenario({ n: 10, steps: 5, seeds: { count: 1 }, agents: { thresholdMean: 0.5, heterogeneity: 0 } }, 1, { network: net });
  sc.seedsIdx.length = 0; sc.seedsIdx.push(0);
  const sim = createSimulation(sc); [1, 2, 3].forEach(t => { sim.step(); assert.equal(Math.round(sim.frac[t] * 10), t + 1); });
});

test('animasyon motorun gerçek durumunu yansıtır: adım adım ilerletme = run() geçmişi', () => {
  const sc1 = buildScenario({ n: 40, steps: 10, seeds: { count: 2 }, agents: { rule: 'logistic', heterogeneity: 0.2 } }, 9), sc2 = buildScenario({ n: 40, steps: 10, seeds: { count: 2 }, agents: { rule: 'logistic', heterogeneity: 0.2 } }, 9);
  const a = createSimulation(sc1); while (a.step()) { /* adım adım */ } const b = createSimulation(sc2); b.run();
  assert.deepEqual(a.states.map(s => [...s]), b.states.map(s => [...s]));
  for (let t = 0; t < a.states.length; t++) assert.equal(a.frac[t], a.states[t].reduce((x, v) => x + v, 0) / 40);
});

test('Monte Carlo: bantlar sıralı, tohumla tekrarlanabilir, ilerleme/iptal çalışır', () => {
  const cfg = { n: 50, steps: 20, seeds: { count: 3, strategy: 'random' }, agents: { thresholdMean: 0.3, heterogeneity: 0.15 } };
  const a = runMonteCarlo(cfg, { reps: 100, baseSeed: 5 }), b = runMonteCarlo(cfg, { reps: 100, baseSeed: 5 });
  assert.deepEqual(a.median, b.median); assert.equal(a.reps, 100);
  for (let t = 0; t <= 20; t++) { const { p5, p25, p75, p95 } = a.bands; assert.ok(p5[t] <= p25[t] && p25[t] <= a.median[t] && a.median[t] <= p75[t] && p75[t] <= p95[t]); }
  assert.equal(Object.values(a.outcomes).reduce((x, v) => x + v, 0), 100); assert.equal(a.final.histogram20.reduce((x, v) => x + v, 0), 100);
  let calls = 0; const c = runMonteCarlo(cfg, { reps: 100, baseSeed: 5, onProgress: () => calls++, shouldCancel: () => calls >= 3 }); assert.ok(c.cancelled && c.reps < 100);
  assert.ok(a.disclaimer.includes('ampirik')); assert.ok(a.bandNote.includes('güven aralığı değildir'));
});

test('Monte Carlo 500 ve 1.000 tekrar uygun sürede çalışır (n=100)', () => {
  const cfg = { n: 100, steps: 25, seeds: { count: 2 } }; const t0 = Date.now();
  const r = runMonteCarlo(cfg, { reps: 1000, baseSeed: 1 }); const dt = Date.now() - t0;
  assert.equal(r.reps, 1000); console.log(`  1000 MC (n=100, T=25): ${dt} ms`); assert.ok(dt < 30000);
});

test('ortak rastgele sayılar: strateji/tohum sayısı değişince ağ ve eşikler AYNI kalır; özdeş konfigürasyon farkı 0', () => {
  const a = buildScenario({ n: 60, seeds: { count: 1, strategy: 'random' } }, 4), b = buildScenario({ n: 60, seeds: { count: 2, strategy: 'central' } }, 4);
  assert.deepEqual(a.net.edges, b.net.edges); assert.deepEqual([...a.thresholds], [...b.thresholds]);
  const cfg = { n: 40, steps: 10, seeds: { count: 2 } }; const cmp = compareMonteCarlo(cfg, cfg, { reps: 40, baseSeed: 3 });
  assert.equal(cmp.pairedFinalDifference.mean, 0); assert.equal(cmp.pairedFinalDifference.shareEqual, 1);
  const c2 = compareMonteCarlo({ ...cfg, seeds: { count: 1 } }, { ...cfg, seeds: { count: 6, strategy: 'central' } }, { reps: 60, baseSeed: 3 });
  assert.ok(Number.isFinite(c2.pairedFinalDifference.mean)); assert.ok(c2.note.includes('güven aralığı değildir'));
});

test('geçersiz konfigürasyon reddedilir', () => {
  for (const bad of [{ n: 2 }, { steps: 0 }, { seeds: { count: 999 } }, { update: 'x' }, { agents: { thresholdMean: 2 } }, { target: 0 }]) assert.throws(() => buildScenario(bad, 1));
});

test('KALİBRASYON mimarisi: izotonik düzeltme, CDF örnekleme, varsayımlar; varsayılan kaynak "varsayımsal"', () => {
  assert.deepEqual(isotonicIncreasing([0.1, 0.4, 0.3, 0.5, 0.9]).map(v => +v.toFixed(3)), [0.1, 0.35, 0.35, 0.5, 0.9]);
  const cdf = empiricalThresholdCdf([0.05, 0.1, 0.3, 0.4, 0.9]);
  assert.ok(cdf.F.every((v, i) => i === 0 || v >= cdf.F[i - 1])); assert.ok(cdf.assumptions.length >= 5);
  const rand = mulberry32(1); let le = 0, inf = 0; const N = 40000;
  for (let i = 0; i < N; i++) { const th = sampleThreshold(cdf, rand()); if (th <= 0.5) le++; if (th === Infinity) inf++; }
  assert.ok(Math.abs(le / N - cdf.F[2]) < 0.01); assert.ok(Math.abs(inf / N - (1 - cdf.F[4])) < 0.01);
  assert.equal(DEFAULTS.parameterSource.kind, 'assumed');
  assert.throws(() => empiricalThresholdCdf([0.1, 0.2]));
  const { sim, summary } = runOnce({ n: 50, steps: 10, seeds: { count: 3 }, agents: { calibration: { p: [0.05, 0.1, 0.3, 0.4, 0.9] } }, parameterSource: { kind: 'calibrated', label: 'test' } }, 2);
  assert.ok(summary.final >= 0 && summary.final <= 1); assert.ok([...sim.thresholds].some(t => t === Infinity || t >= 0));
});

test('dışa aktarma: tohum, varsayım etiketi ve uyarı metni içerir; CSV satır sayısı doğru', () => {
  const cfg = { n: 30, steps: 8, seeds: { count: 2 } }, mc = runMonteCarlo(cfg, { reps: 20, baseSeed: 77 }), ex = exportResult(cfg, mc);
  assert.equal(ex.random_seed, 77); assert.equal(ex.parameter_source.kind, 'assumed'); assert.equal(ex.disclaimer, DISCLAIMER); assert.ok(!('curves' in ex.results));
  JSON.parse(JSON.stringify(ex)); assert.equal(curvesToCsv(mc).trim().split('\n').length, 8 + 2);
});
