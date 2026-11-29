// Dynamics ön ayarları ve yapılandırma yardımcıları (saf işlevler; arayüzden bağımsız, test edilir).
import { parameterSource } from '../../core/dynamics/calibration.js';

// Varsayılan senaryo: 50 kişilik küçük-dünya ağı, 3 rastgele başlangıç savunucusu, orta düzey eşik. TÜMÜ VARSAYIMDIR (ampirik değil).
export const BASE_CONFIG = {
  n: 50, steps: 30, target: 0.5, update: 'sync', seed: 7,
  network: { type: 'watts_strogatz', meanDegree: 6, rewire: 0.1, m: 3, groups: 5, mixing: 0.1 },
  seeds: { count: 3, strategy: 'random' },
  agents: { thresholdMean: 0.33, heterogeneity: 0.12, exposure: 'fraction', rule: 'threshold', steepness: 12, reversion: 0, seedsCommitted: true, spontaneous: 0, calibration: null },
  mc: { resampleNetwork: true }, parameterSource: parameterSource('assumed'),
};
export const clone = o => JSON.parse(JSON.stringify(o));
export const ALL_NETWORK_TYPES = ['watts_strogatz', 'barabasi_albert', 'random', 'clustered', 'isolated_groups'];
export const SEED_STRATEGY_IDS = ['random', 'central', 'peripheral', 'spread', 'concentrated'];

// Her ön ayar: temel yapılandırmadan iki yapılandırma (A, B) üretir. A ile B yalnızca belirtilen noktada ayrışır; tohum aynıdır.
export const PRESETS = [
  { id: 'center_periphery', make: base => { const a = clone(base), b = clone(base); a.seeds.strategy = 'central'; b.seeds.strategy = 'peripheral'; if (a.seeds.count < 2) a.seeds.count = b.seeds.count = 3; return [a, b]; } },
  { id: 'network_type', make: base => { const a = clone(base), b = clone(base); a.network.type = 'watts_strogatz'; b.network.type = 'barabasi_albert'; b.network.m = Math.max(1, Math.round(base.network.meanDegree / 2)); return [a, b]; } },
  { id: 'norm_sensitivity', make: base => { const a = clone(base), b = clone(base); a.agents.thresholdMean = 0.25; b.agents.thresholdMean = 0.4; a.agents.calibration = b.agents.calibration = null; return [a, b]; } },
  { id: 'seed_count', make: base => { const a = clone(base), b = clone(base); a.seeds.count = 1; b.seeds.count = 5; return [a, b]; } },
  { id: 'cluster_seeding', make: base => { const a = clone(base), b = clone(base); for (const c of [a, b]) { c.network.type = 'clustered'; c.network.groups = 5; c.network.mixing = 0.05; c.seeds.count = 5; } a.seeds.strategy = 'spread'; b.seeds.strategy = 'concentrated'; return [a, b]; } },
  { id: 'structure', make: base => { const a = clone(base), b = clone(base); a.network.type = 'clustered'; a.network.groups = 5; a.network.mixing = 0.05; b.network.type = 'random'; return [a, b]; } },
];
export const presetById = id => PRESETS.find(p => p.id === id);

// Ağ türüne göre hangi parametrelerin anlamlı olduğu
export const NETWORK_PARAMS = { watts_strogatz: ['meanDegree', 'rewire'], barabasi_albert: ['m'], random: ['meanDegree'], clustered: ['meanDegree', 'groups', 'mixing'], isolated_groups: ['meanDegree', 'groups'] };

// A ve B'nin ağ yapısı aynı olup olmadığı (yerleşim yeniden kullanılabilir mi?) — gerçek kenar kümelerine bakar.
export function sameEdges(netA, netB) {
  if (netA.n !== netB.n || netA.edges.length !== netB.edges.length) return false;
  const key = ([i, j]) => (i < j ? i * netA.n + j : j * netA.n + i), set = new Set(netA.edges.map(key));
  return netB.edges.every(e => set.has(key(e)));
}
export function describeNetwork(cfg, names) { return `${names.network[cfg.network.type]} · ${cfg.seeds.count} · ${names.strategy[cfg.seeds.strategy]}`; }
