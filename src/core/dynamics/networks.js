// NEXUS Dynamics — sanal sosyal ağ üreticileri. Ajanlar GERÇEK öğrencileri temsil ETMEZ.
// Tüm üreticiler tohumlu PRNG (rand) alır; aynı tohum ⇒ aynı ağ. Ağlar yönsüz, basit (döngü/çoklu kenar yok).

class Builder {
  constructor(n) { this.n = n; this.adj = Array.from({ length: n }, () => []); this.set = new Set(); this.edges = []; }
  has(i, j) { return this.set.has(i < j ? i * this.n + j : j * this.n + i); }
  add(i, j) {
    if (i === j || this.has(i, j)) return false;
    this.set.add(i < j ? i * this.n + j : j * this.n + i);
    this.adj[i].push(j); this.adj[j].push(i); this.edges.push(i < j ? [i, j] : [j, i]); return true;
  }
  remove(i, j) {
    if (!this.has(i, j)) return;
    this.set.delete(i < j ? i * this.n + j : j * this.n + i);
    this.adj[i] = this.adj[i].filter(x => x !== j); this.adj[j] = this.adj[j].filter(x => x !== i);
    this.edges = this.edges.filter(([a, b]) => !((a === i && b === j) || (a === j && b === i)));
  }
}
const shuffle = (arr, rand) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function erdosRenyi(n, meanDegree, rand) {
  const b = new Builder(n), p = Math.min(1, meanDegree / (n - 1));
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (rand() < p) b.add(i, j);
  return finish(b, 'random', { meanDegree });
}

export function wattsStrogatz(n, k, beta, rand) {
  if (k % 2 !== 0 || k >= n) throw new Error('Watts–Strogatz: k çift olmalı ve n’den küçük olmalı');
  const b = new Builder(n);
  for (let i = 0; i < n; i++) for (let s = 1; s <= k / 2; s++) b.add(i, (i + s) % n);
  for (let i = 0; i < n; i++) for (let s = 1; s <= k / 2; s++) {
    const j = (i + s) % n;
    if (rand() < beta && b.has(i, j)) {
      let t, tries = 0;
      do { t = Math.floor(rand() * n); tries++; } while ((t === i || b.has(i, t)) && tries < 50);
      if (tries < 50) { b.remove(i, j); b.add(i, t); }
    }
  }
  return finish(b, 'watts_strogatz', { k, beta });
}

export function barabasiAlbert(n, m, rand) {
  if (m < 1 || m >= n) throw new Error('Barabási–Albert: 1 ≤ m < n olmalı');
  const b = new Builder(n), m0 = m + 1, bag = [];
  for (let i = 0; i < m0; i++) for (let j = i + 1; j < m0; j++) { b.add(i, j); bag.push(i, j); }
  for (let v = m0; v < n; v++) {
    const targets = new Set();
    while (targets.size < m) targets.add(bag[Math.floor(rand() * bag.length)]);
    for (const t of targets) { b.add(v, t); bag.push(v, t); }
  }
  return finish(b, 'barabasi_albert', { m });
}

// Stokastik blok modeli: groups sınıf/grup; mixing = kenarların gruplar-arası olması beklenen oranı.
export function clustered(n, groups, meanDegree, mixing, rand, { type = 'clustered', bridges = 0 } = {}) {
  const community = Array.from({ length: n }, (_, i) => i % groups);
  const size = n / groups, b = new Builder(n);
  const pin = Math.min(1, meanDegree * (1 - mixing) / Math.max(1, size - 1)), pout = Math.min(1, meanDegree * mixing / Math.max(1, n - size));
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (rand() < (community[i] === community[j] ? pin : pout)) b.add(i, j);
  // Kısmen izole gruplarda en az `bridges` köprü kenarı: ardışık gruplar arasında
  for (let g = 0; g < groups && bridges > 0 && groups > 1; g++) {
    const h = (g + 1) % groups; if (groups === 2 && g === 1) break;
    const A = shuffle(community.map((c, i) => (c === g ? i : -1)).filter(i => i >= 0), rand), B = shuffle(community.map((c, i) => (c === h ? i : -1)).filter(i => i >= 0), rand);
    let added = 0; for (let t = 0; t < Math.min(A.length, B.length) && added < bridges; t++) if (b.add(A[t], B[t])) added++;
  }
  const net = finish(b, type, { groups, meanDegree, mixing, bridges });
  net.community = community; net.communityCount = groups; net.communitySource = 'generator';
  return net;
}

function finish(b, type, params) {
  const net = { n: b.n, adj: b.adj, edges: b.edges, type, params, community: null, communityCount: 0, communitySource: null };
  return net;
}

// Topluluk bilgisi olmayan ağlar için asenkron etiket yayılımı (tohumlu).
export function labelPropagation(net, rand, maxIter = 30) {
  const n = net.n, label = Array.from({ length: n }, (_, i) => i);
  for (let it = 0; it < maxIter; it++) {
    let changed = false;
    for (const i of shuffle([...Array(n).keys()], rand)) {
      if (!net.adj[i].length) continue;
      const cnt = new Map(); for (const j of net.adj[i]) cnt.set(label[j], (cnt.get(label[j]) || 0) + 1);
      const mx = Math.max(...cnt.values()), best = [...cnt].filter(([, c]) => c === mx).map(([l]) => l);
      const pick = best.includes(label[i]) ? label[i] : best[Math.floor(rand() * best.length)];
      if (pick !== label[i]) { label[i] = pick; changed = true; }
    }
    if (!changed) break;
  }
  const map = new Map(); const out = label.map(l => { if (!map.has(l)) map.set(l, map.size); return map.get(l); });
  return { community: out, count: map.size };
}

export function ensureCommunities(net, rand) {
  if (net.community) return net;
  const r = labelPropagation(net, rand);
  net.community = r.community; net.communityCount = r.count; net.communitySource = 'label_propagation';
  return net;
}

export const NETWORK_TYPES = ['random', 'watts_strogatz', 'barabasi_albert', 'clustered', 'isolated_groups'];
export const NETWORK_SIZES = [20, 30, 50, 100, 200];

export function generateNetwork(n, spec, rand) {
  const s = { meanDegree: 6, rewire: 0.1, m: 3, groups: 5, mixing: 0.1, ...spec };
  switch (s.type) {
    case 'random': return erdosRenyi(n, s.meanDegree, rand);
    case 'watts_strogatz': return wattsStrogatz(n, Math.max(2, 2 * Math.round(s.meanDegree / 2)), s.rewire, rand);
    case 'barabasi_albert': return barabasiAlbert(n, Math.min(s.m, n - 1), rand);
    case 'clustered': return clustered(n, Math.min(s.groups, Math.floor(n / 2)), s.meanDegree, s.mixing, rand);
    case 'isolated_groups': return clustered(n, Math.min(s.groups, Math.floor(n / 2)), s.meanDegree, Math.min(s.mixing, 0.03), rand, { type: 'isolated_groups', bridges: 1 });
    case 'custom': { const b = new Builder(n); s.edges.forEach(([i, j]) => b.add(i, j)); return finish(b, 'custom', {}); }
    default: throw new Error('Bilinmeyen ağ türü: ' + s.type);
  }
}

export const degree = (net, i) => net.adj[i].length;

// Tohum (başlangıç savunucu) seçimi: sıralamayı rand ile TAM üretir; ilk k eleman alınır ⇒ k=1 kümesi k=2 kümesinin alt kümesidir (yan yana karşılaştırma için).
export const SEED_STRATEGIES = ['random', 'central', 'peripheral', 'spread', 'concentrated'];
export function seedRanking(net, strategy, rand) {
  const n = net.n, ids = [...Array(n).keys()];
  const key = ids.map(() => rand()); // eşitlik bozucu
  switch (strategy) {
    case 'random': return shuffle(ids, rand);
    case 'central': return ids.slice().sort((a, b) => degree(net, b) - degree(net, a) || key[a] - key[b]);
    case 'peripheral': return ids.slice().sort((a, b) => degree(net, a) - degree(net, b) || key[a] - key[b]);
    case 'spread': case 'concentrated': {
      if (!net.community) throw new Error('Topluluk bilgisi gerekli (ensureCommunities)');
      const groups = Array.from({ length: net.communityCount }, () => []);
      shuffle(ids, rand).forEach(i => groups[net.community[i]].push(i));
      const order = shuffle([...groups.keys()], rand);
      if (strategy === 'concentrated') return order.flatMap(g => groups[g]);
      const out = []; let more = true;
      for (let r = 0; more; r++) { more = false; for (const g of order) if (r < groups[g].length) { out.push(groups[g][r]); more = true; } }
      return out;
    }
    default: throw new Error('Bilinmeyen tohum stratejisi: ' + strategy);
  }
}
