// NEXUS Threshold — kritik geçiş analiz motoru (çekirdek).
// Girdi satırı: { participant_code, defender_count (0-4), public_defend (0/1) }.
// Bilimsel kurallar (CLAUDE.md §3): sonuç önceden varsayılmaz; sürekli eşik değeri (ör. %62,5) iddia edilmez;
// AIC/BIC bağımsızlık varsayan sözde-olabilirliktir (betimsel); çıkarım küme-sağlam Wald + küme-bootstrap iledir.
import { fitLogistic, clusterRobustCov, waldTest, waldZ, holm } from '../stats/logistic.js';
import { mulberry32, percentile } from '../stats/linalg.js';

export const LEVELS = [0, 1, 2, 3, 4];
export const NO_TRANSITION_MESSAGE = 'Mevcut veriler belirgin bir kritik geçiş örüntüsünü desteklememektedir.';
export const LIMITATIONS = [
  'Yalnızca beş ayrık koşul (0/4–4/4) vardır; sürekli bir eşik değeri (ör. %62,5) doğrulanamaz.',
  'Grup büyüklüğü 4’e sabit olduğundan görünür savunucu SAYISI ile ORANI ayrıştırılamaz (k ve k/N karışıktır).',
  'Ölçülen şey senaryo tabanlı davranışsal niyettir; gerçek maliyetli davranış değildir.',
  'AIC/BIC bağımsız gözlem varsayan sözde-olabilirliğe dayanır; tekrarlı ölçümde yalnızca betimseldir. Karma etkili model (GLMM) ayrı bir duyarlılık analizidir; karar kuralı ona dayanmaz.',
  'Bootstrap frekansı gerçek eşik olasılığı ya da posterior olasılık değildir.',
];

export const designs = {
  linear: k => [1, k],
  quadratic: k => [1, k, k * k],
  hinge1: k => [1, k, Math.max(0, k - 1)],
  hinge2: k => [1, k, Math.max(0, k - 2)],
  hinge3: k => [1, k, Math.max(0, k - 3)],
  categorical: k => LEVELS.map(l => (l === k ? 1 : 0)),
};

export function validateRows(rows) {
  const problems = [];
  if (!rows.length) problems.push('veri boş');
  for (const r of rows) {
    if (!LEVELS.includes(Number(r.defender_count))) { problems.push('geçersiz defender_count: ' + r.defender_count); break; }
    if (r.public_defend !== 0 && r.public_defend !== 1) { problems.push('public_defend 0/1 değil'); break; }
  }
  const cells = LEVELS.map(l => rows.filter(r => +r.defender_count === l).length);
  cells.forEach((c, i) => { if (c < 30) problems.push(`yetersiz örneklem: ${i}/4 koşulunda ${c} gözlem`); });
  return problems;
}

export function cellSummary(rows) {
  return LEVELS.map(l => {
    const g = rows.filter(r => +r.defender_count === l), n = g.length, k = g.reduce((a, r) => a + r.public_defend, 0);
    return { level: l, n, k, p: n ? k / n : NaN };
  });
}

// only: yalnızca bu tasarımlar uydurulur (ör. ['linear','categorical'] — duyarlılık analizlerinde hız için). Varsayılan: hepsi.
// Eğim ve doğrusallık sınaması tasarımlara göre bağımsızdır; ΔAIC/ΔBIC yalnızca uydurulan tasarımlar arasında anlamlıdır.
export function compareModels(rows, { only = null } = {}) {
  const y = rows.map(r => r.public_defend), cl = rows.map(r => r.participant_code), out = {};
  for (const [name, f] of Object.entries(designs)) {
    if (only && !only.includes(name)) continue;
    const X = rows.map(r => f(+r.defender_count));
    const fit = fitLogistic(X, y);
    out[name] = { aic: fit.aic, bic: fit.bic, k: fit.k, loglik: fit.loglik, converged: fit.converged, separation: fit.separation, beta: fit.beta };
    out[name]._fit = fit; out[name]._X = X;
  }
  const minAic = Math.min(...Object.values(out).map(m => m.aic));
  for (const m of Object.values(out)) m.deltaAic = m.aic - minAic;
  const minBic = Math.min(...Object.values(out).map(m => m.bic));
  for (const m of Object.values(out)) m.deltaBic = m.bic - minBic;
  // Küme-sağlam çıkarım: doğrusal eğim ve logit ölçeğinde doğrusallıktan sapma (ikinci farklar)
  const lin = out.linear, cat = out.categorical;
  const Vlin = lin ? clusterRobustCov(lin._fit, lin._X, y, cl) : null, Vcat = cat ? clusterRobustCov(cat._fit, cat._X, y, cl) : null;
  const slope = Vlin ? waldZ(lin._fit.beta, Vlin, [0, 1]) : { est: NaN, se: NaN, z: NaN, p: NaN };
  const nonlin = Vcat && !cat.separation ? waldTest(cat._fit.beta, Vcat, [[1, -2, 1, 0, 0], [0, 1, -2, 1, 0], [0, 0, 1, -2, 1]]) : { chi2: NaN, df: 3, p: NaN };
  const transitions = [];
  const raw = [];
  for (let t = 1; t <= 4; t++) {
    const c = new Array(5).fill(0); c[t] = 1; c[t - 1] = -1;
    const z = Vcat && !cat.separation ? waldZ(cat._fit.beta, Vcat, c) : { est: NaN, se: NaN, z: NaN, p: NaN };
    raw.push(z.p); transitions.push({ from: t - 1, to: t, logitDiff: z.est, se: z.se, pRaw: z.p });
  }
  const adj = holm(raw.map(p => (Number.isFinite(p) ? p : 1)));
  transitions.forEach((t, i) => (t.pHolm = adj[i]));
  for (const m of Object.values(out)) { delete m._fit; delete m._X; }
  return { models: out, slope, nonlinearity: nonlin, transitions };
}

// Küme-bootstrap: katılımcıları yerine koyarak yeniden örnekle (tekrarlı ölçümleri koru)
export function clusterBootstrap(rows, { B = 1000, seed = 12345 } = {}) {
  const byP = new Map();
  for (const r of rows) {
    if (!byP.has(r.participant_code)) byP.set(r.participant_code, { n: [0, 0, 0, 0, 0], s: [0, 0, 0, 0, 0] });
    const a = byP.get(r.participant_code), l = +r.defender_count; a.n[l]++; a.s[l] += r.public_defend;
  }
  // Katılımcılar KOD sırasına göre dizilir: aynı veri farklı satır sırasıyla yüklense de aynı tohumla aynı çekimler yapılır.
  const P = [...byP.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).map(k => byP.get(k)), G = P.length, rand = mulberry32(seed);
  const pk = LEVELS.map(() => []), dl = [0, 1, 2, 3].map(() => []), orr = [0, 1, 2, 3].map(() => []);
  const argmaxCount = [0, 0, 0, 0];
  let valid = 0;
  for (let b = 0; b < B; b++) {
    const n = [0, 0, 0, 0, 0], s = [0, 0, 0, 0, 0];
    for (let g = 0; g < G; g++) { const a = P[Math.floor(rand() * G)]; for (let l = 0; l < 5; l++) { n[l] += a.n[l]; s[l] += a.s[l]; } }
    if (n.some(v => v === 0)) continue;
    const p = s.map((v, l) => v / n[l]); valid++;
    p.forEach((v, l) => pk[l].push(v));
    let best = 0;
    for (let t = 0; t < 4; t++) {
      const d = p[t + 1] - p[t]; dl[t].push(d);
      const o = (p[t + 1] / (1 - p[t + 1] || 1e-9)) / (p[t] / (1 - p[t] || 1e-9)); orr[t].push(o);
      if (d > p[best + 1] - p[best]) best = t;
    }
    argmaxCount[best]++;
  }
  const ci = arr => { const s = [...arr].sort((a, b) => a - b); return [percentile(s, 0.025), percentile(s, 0.975)]; };
  const mean = arr => arr.reduce((a, v) => a + v, 0) / arr.length;
  return {
    B, seed, validReplicates: valid, clusters: G,
    cellProbability: pk.map((a, l) => ({ level: l, mean: mean(a), ci95: ci(a) })),
    consecutive: dl.map((a, t) => ({ from: t, to: t + 1, meanDiff: mean(a), ci95Diff: ci(a), oddsRatioMedian: [...orr[t]].sort((x, y) => x - y)[Math.floor(orr[t].length / 2)], ci95OR: ci(orr[t]) })),
    largestIncrementFrequency: argmaxCount.map((c, t) => ({ from: t, to: t + 1, frequency: c / valid })),
    note: 'Frekanslar, gözlenen en büyük artışın bootstrap tekrarlarındaki kararlılığını gösterir; gerçek eşik veya posterior olasılığı değildir.',
  };
}

export function cohensH(p1, p2) { return 2 * Math.asin(Math.sqrt(p2)) - 2 * Math.asin(Math.sqrt(p1)); }

// Karar kuralı tek yerde: eğim yönü/anlamlılığı ve logit ölçeğinde doğrusallıktan sapma. ReproLab duyarlılık analizleri de aynı kuralı kullanır.
export function verdictKind(slope, nonlin, alpha = 0.05) {
  const nonlinOK = Number.isFinite(nonlin?.p) && nonlin.p < alpha, trendOK = Number.isFinite(slope?.p) && slope.p < alpha;
  if (slope?.est < 0 && trendOK) return 'reverse_effect';
  if (!nonlinOK) return trendOK ? 'monotone_logit_linear' : 'no_effect';
  return 'nonlinear_supported';
}
// Karar kuralı: logit ölçeğinde doğrusallıktan sapma (küme-sağlam Wald, α=0,05) desteklenmedikçe kritik geçiş raporlanmaz.
export function analyzeThreshold(rows, { B = 1000, seed = 12345, alpha = 0.05 } = {}) {
  const problems = validateRows(rows);
  const cells = cellSummary(rows), clusters = new Set(rows.map(r => r.participant_code)).size; // katılımcı (küme) sayısı: az kümede Wald sınaması fazla sık reddeder (caution.js)
  if (cells.some(c => c.n === 0)) { // en az bir koşulda hiç gözlem yok: model kurulamaz
    return { kind: 'insufficient_data', verdict: 'Analiz için yeterli veri yok: ' + (problems.join('; ') || 'koşul hücresi boş'), problems, cells, observedIncrements: [], models: null, slope: null, nonlinearity: null, transitions: [], bootstrap: null, limitations: LIMITATIONS, alpha, clusters };
  }
  const cmp = compareModels(rows);
  const boot = problems.some(p => p.startsWith('yetersiz')) ? null : clusterBootstrap(rows, { B, seed });
  const observedIncrements = [0, 1, 2, 3].map(t => ({ from: t, to: t + 1, diff: cells[t + 1].p - cells[t].p, cohensH: cohensH(cells[t].p, cells[t + 1].p) }));
  const trendOK = Number.isFinite(cmp.slope.p) && cmp.slope.p < alpha;
  let verdict, kind = verdictKind(cmp.slope, cmp.nonlinearity, alpha);
  if (problems.length && !cells.every(c => c.n > 0)) { kind = 'insufficient_data'; verdict = 'Analiz için yeterli veri yok: ' + problems.join('; '); }
  else if (kind === 'reverse_effect') { verdict = 'Görünür savunucu sayısı arttıkça kamusal karşı çıkma AZALMIŞTIR (ters yönlü etki). Kritik geçiş desteklenmemektedir.'; }
  else if (kind === 'monotone_logit_linear' || kind === 'no_effect') { verdict = NO_TRANSITION_MESSAGE + (trendOK ? ' Artış, logit ölçeğinde doğrusal bir eğilimle uyumludur.' : ' Anlamlı bir koşul etkisi de saptanmamıştır.'); }
  else {
    const top = boot ? [...boot.largestIncrementFrequency].sort((a, b) => b.frequency - a.frequency) : null;
    verdict = 'Logit ölçeğinde doğrusallıktan sapma desteklenmektedir (küme-sağlam Wald p=' + cmp.nonlinearity.p.toExponential(2) + '). En büyük gözlenen artış ' + observedIncrements.reduce((a, b) => (b.diff > a.diff ? b : a)).from + '/4→' + (observedIncrements.reduce((a, b) => (b.diff > a.diff ? b : a)).to) + '/4 aralığındadır'
      + (top ? ` ve bootstrap tekrarlarının %${(100 * top[0].frequency).toFixed(0)}’inde en büyük artış ${top[0].from}/4→${top[0].to}/4 olmuştur.` : '.') + ' Bu, tek başına bir kritik kütle mekanizmasını veya belirli bir eşik değerini kanıtlamaz.';
  }
  return { kind, verdict, problems, cells, observedIncrements, ...cmp, bootstrap: boot, limitations: LIMITATIONS, alpha, clusters };
}
