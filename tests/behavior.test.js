import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, patterns } from './fixtures.js';
import { mulberry32, percentile, fsf } from '../src/core/stats/linalg.js';
import { analyzeBehavior, clusterRatio, quantSummary, scenarioCsv, buildBehaviorExport, CONTRASTS, Z95, GAP_BINS, RT_BINS } from '../src/core/behavior/analyze.js';
import { DECISION_ORDER } from '../src/core/io/summary.js';
import { NO_FIELD_DATA_WARNING } from '../src/core/integrity/origin.js';
import { ANALYSIS_VERSION } from '../src/core/io/pipeline.js';

const close = (a, b, tol = 1e-9, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} ${a} ≠ ${b} (tol ${tol})`);
const row = (p, level, y, extra = {}) => ({ participant_code: p, scenario_id: 'S01', defender_count: level, public_defend: y, decision: y ? 'public_defend' : 'silent', ...extra });
const shuffle = (a, seed = 7) => { const o = a.slice(); let s = seed; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };

test('kümeye göre sağlam oran: elle hesaplanmış küçük örnek (p=0,25, SE=0,25, alt sınır 0’a kırpılır)', () => {
  const rows = [row('A', 0, 1), row('A', 0, 0), row('B', 0, 0), row('B', 0, 0)];
  const r = clusterRatio(rows, () => true, x => x.public_defend === 1);
  assert.equal(r.n, 4); assert.equal(r.k, 1); close(r.p, 0.25); close(r.se, 0.25); assert.equal(r.lo, 0); close(r.hi, Math.min(1, 0.25 + Z95 * 0.25)); assert.equal(r.G, 2);
});
test('tek küme: SE ve aralık hesaplanmaz (null), oran yine verilir; boş küme: p null', () => {
  const one = clusterRatio([row('A', 0, 1), row('A', 0, 0)], () => true, x => x.public_defend === 1);
  assert.equal(one.p, 0.5); assert.equal(one.se, null); assert.equal(one.lo, null); assert.equal(one.G, 1);
  const none = clusterRatio([], () => true, () => true); assert.equal(none.p, null); assert.equal(none.n, 0);
});
test('quantSummary: doğrusal aradeğerleme yüzdelikleri (numpy varsayılanı) ve örneklem SD', () => {
  const q = quantSummary([1, 2, 3, 4, 10]);
  assert.equal(q.n, 5); assert.equal(q.median, 3); assert.equal(q.q1, 2); assert.equal(q.q3, 4); close(q.p95, 4 + 0.8 * 6); close(q.mean, 4); close(q.sd, Math.sqrt(((9 + 4 + 1 + 0 + 36) / 4)));
  assert.equal(quantSummary([]).n, 0); assert.equal(quantSummary([NaN, undefined]).median, null);
});

test('görünürlük farkı: elle hesaplanmış 4 katılımcı (fark 0,25; SE 0,322749; işaretler 2/1/1; histogram kutuları)', () => {
  // P1: L 0,0 · H 1,1 → +1 | P2: L 0,1 · H 1,1 → +0,5 | P3: L 1,1 · H 1,0 → −0,5 | P4: hepsi 0 → 0
  const mk = (p, lows, highs) => [...lows.map(y => row(p, 0, y)), ...highs.map(y => row(p, 4, y))];
  const rows = [...mk('P1', [0, 0], [1, 1]), ...mk('P2', [0, 1], [1, 1]), ...mk('P3', [1, 1], [1, 0]), ...mk('P4', [0, 0], [0, 0])];
  const v = analyzeBehavior(rows, { B: 200, seed: 5 }).visibility.contrasts.extreme;
  assert.equal(v.status, 'ok'); close(v.pooled.pHigh, 0.625); close(v.pooled.pLow, 0.375); close(v.pooled.diff, 0.25);
  const se = Math.sqrt(1.25 / 3) / 2; close(v.pooled.se, se, 1e-12); close(v.pooled.lo, 0.25 - Z95 * se, 1e-12);
  assert.equal(v.participant.m, 4); close(v.participant.mean, 0.25); close(v.participant.se, se, 1e-12);
  assert.deepEqual([v.participant.positive, v.participant.zero, v.participant.negative], [2, 1, 1]);
  const h = v.participant.hist.counts; assert.equal(h.length, GAP_BINS); assert.equal(h.reduce((a, b) => a + b, 0), 4); assert.equal(h[9], 1); assert.equal(h[7], 1); assert.equal(h[2], 1); assert.equal(h[5], 1);
});
test('görünürlük farkı bootstrap: aynı tohum aynı sonuç, satır sırasından bağımsız; farklı tohum farklı; çekimler Mulberry32 ile elle yeniden üretilir', () => {
  const rows = generate({ N: 40, logitByK: patterns.strongLinear, seed: 11 });
  const a = analyzeBehavior(rows, { B: 300, seed: 9 }).visibility.contrasts.band.participant, b = analyzeBehavior(shuffle(rows), { B: 300, seed: 9 }).visibility.contrasts.band.participant, c = analyzeBehavior(rows, { B: 300, seed: 10 }).visibility.contrasts.band.participant;
  assert.deepEqual(a.boot, b.boot); assert.notDeepEqual(a.boot.lo, c.boot.lo);
  // bağımsız yeniden üretim: katılımcı farkları kod sırasında, b-ana sıralı çekimler
  const per = new Map(); for (const r of rows) { if (![0, 1, 3, 4].includes(r.defender_count)) continue; if (!per.has(r.participant_code)) per.set(r.participant_code, { nH: 0, yH: 0, nL: 0, yL: 0 }); const o = per.get(r.participant_code); if (r.defender_count >= 3) { o.nH++; o.yH += r.public_defend; } else { o.nL++; o.yL += r.public_defend; } }
  const gaps = [...per.keys()].sort().map(k => per.get(k).yH / per.get(k).nH - per.get(k).yL / per.get(k).nL), rand = mulberry32(9), means = [];
  for (let i = 0; i < 300; i++) { let s = 0; for (let j = 0; j < gaps.length; j++) s += gaps[Math.floor(rand() * gaps.length)]; means.push(s / gaps.length); }
  means.sort((x, y) => x - y); close(a.boot.lo, percentile(means, 0.025), 1e-12); close(a.boot.hi, percentile(means, 0.975), 1e-12);
});
test('genel kamusal karşı çıkma oranı ve koşul dozu: toplamlar satırlarla aynı', () => {
  const rows = generate({ N: 40, logitByK: patterns.strongLinear, seed: 3 }), v = analyzeBehavior(rows).visibility;
  close(v.overall.p, rows.reduce((a, r) => a + r.public_defend, 0) / rows.length, 1e-12); assert.equal(v.overall.n, rows.length); assert.equal(v.dose.reduce((a, d) => a + d.n, 0), rows.length); assert.ok(v.overall.lo < v.overall.p && v.overall.p < v.overall.hi);
});
test('görünürlük: bir tarafta hiç gözlem yoksa "insufficient"; iki karşılaştırma tanımları', () => {
  const rows = [row('A', 0, 1), row('A', 1, 0), row('B', 0, 0)];
  assert.equal(analyzeBehavior(rows).visibility.contrasts.extreme.status, 'insufficient');
  assert.deepEqual(CONTRASTS.extreme, { low: [0], high: [4] }); assert.deepEqual(CONTRASTS.band, { low: [0, 1], high: [3, 4] });
});
test('görünürlük: iki tarafta da gözlemi olmayan katılımcı yalnızca katılımcı düzeyinden düşer (sayılır), havuzlanmış farka girer', () => {
  const rows = [row('A', 0, 0), row('A', 4, 1), row('B', 0, 1), row('B', 4, 1), row('C', 4, 1), row('C', 4, 1)];
  const v = analyzeBehavior(rows).visibility.contrasts.extreme;
  assert.equal(v.participant.m, 2); assert.equal(v.participant.skipped, 1); assert.equal(v.pooled.nHigh, 4); assert.equal(v.pooled.nLow, 2); assert.equal(v.pooled.G, 3);
});

test('görünmez destek payı: yalnızca özel destek + kamusal savunma içinde özel desteğin payı', () => {
  const rows = [
    { participant_code: 'A', scenario_id: 'S1', defender_count: 0, decision: 'private_support', public_defend: 0 }, { participant_code: 'A', scenario_id: 'S2', defender_count: 0, decision: 'public_defend', public_defend: 1 },
    { participant_code: 'B', scenario_id: 'S1', defender_count: 4, decision: 'private_support', public_defend: 0 }, { participant_code: 'B', scenario_id: 'S2', defender_count: 4, decision: 'silent', public_defend: 0 },
    { participant_code: 'C', scenario_id: 'S1', defender_count: 4, decision: 'public_defend', public_defend: 1 }, { participant_code: 'C', scenario_id: 'S2', defender_count: 4, decision: 'report', public_defend: 0 },
  ];
  const h = analyzeBehavior(rows).visibility.hidden;
  assert.equal(h.overall.n, 4); assert.equal(h.overall.k, 2); close(h.overall.p, 0.5); const c4 = h.byCondition.find(x => x.level === 4), c0 = h.byCondition.find(x => x.level === 0);
  assert.equal(c4.n, 2); close(c4.p, 0.5); assert.equal(c0.n, 2); close(c0.p, 0.5); assert.equal(h.byCondition.find(x => x.level === 2).n, 0);
});

test('karar kategorileri: paylar toplamı 1, kodsuz karar sayısı bildirilir, karar sütunu yoksa kategori bölümü "yok"', () => {
  const rows = generate({ N: 30, logitByK: patterns.strongLinear, seed: 2 }); rows[0] = { ...rows[0], decision: 'bilinmeyen' };
  const c = analyzeBehavior(rows).categories; assert.equal(c.available, true); assert.equal(c.excluded, 1); close(c.overall.reduce((a, d) => a + d.p, 0), 1, 1e-12);
  for (const lv of c.byCondition) if (lv.n) close(DECISION_ORDER.reduce((a, d) => a + lv.decisions[d].p, 0), 1, 1e-12);
  const nodec = rows.map(r => ({ ...r, decision: undefined })), r2 = analyzeBehavior(nodec);
  assert.equal(r2.categories.available, false); assert.equal(r2.patterns.available, false); assert.equal(r2.visibility.hidden, null); assert.equal(r2.rt.byDecision, null); assert.equal(r2.visibility.available, true);
});

test('karar süreleri: geçersiz (≤0, eksik) RT ayrı sayılır, kutular toplamı = geçerli sayı, kırpma işaretleri yalnızca bildirilir', () => {
  const rows = [row('A', 0, 1, { rt_ms: 500 }), row('A', 1, 0, { rt_ms: 2000 }), row('B', 2, 0, { rt_ms: 130000 }), row('B', 3, 1, { rt_ms: 0 }), row('C', 4, 1, {}), row('C', 4, 0, { rt_ms: 4000 })];
  const rt = analyzeBehavior(rows).rt;
  assert.equal(rt.overall.n, 4); assert.equal(rt.flags.missing, 2); assert.equal(rt.flags.fast, 1); assert.equal(rt.flags.long, 1);
  assert.equal(rt.hist.counts.length, RT_BINS); assert.equal(rt.hist.counts.reduce((a, b) => a + b, 0), 4); assert.equal(rt.hist.edges[0], 500); assert.equal(rt.hist.edges.at(-1), 130000); assert.equal(rt.hist.counts[0], 1); assert.equal(rt.hist.counts.at(-1), 1);
  assert.equal(rt.byCondition.find(c => c.level === 3).n, 0);
});
test('karar süreleri: tek değer / hepsi aynı → tek kutulu histogram; RT yoksa bölüm "yok"', () => {
  const same = analyzeBehavior([row('A', 0, 1, { rt_ms: 3000 }), row('A', 1, 0, { rt_ms: 3000 })]).rt.hist; assert.deepEqual(same.counts, [2]); assert.equal(same.degenerate, true);
  const none = analyzeBehavior([row('A', 0, 1), row('A', 1, 0)]).rt; assert.equal(none.available, false); assert.equal(none.missing, 2);
});
test('sıraya göre: sıra numarası yoksa byOrder null; varsa sıralı ve her sıra için oran/ortanca', () => {
  const rows = [row('A', 0, 1, { rt_ms: 1000, order_no: 2 }), row('A', 1, 0, { rt_ms: 2000, order_no: 1 }), row('B', 0, 0, { rt_ms: 3000, order_no: 1 })];
  const bo = analyzeBehavior(rows).rt.byOrder; assert.deepEqual(bo.map(o => o.order), [1, 2]); assert.equal(bo[0].n, 2); close(bo[0].pd, 0); close(bo[0].rt.median, 2500); close(bo[1].pd, 1);
  assert.equal(analyzeBehavior(rows.map(r => ({ ...r, order_no: undefined }))).rt.byOrder, null);
});

test('baskın karar ve eşitlik: eşit en çok yapılan karar "mixed"; yalnızca toplulaştırılmış sayılar döner (kod yok)', () => {
  const mk = (p, ds) => ds.map((d, i) => ({ participant_code: p, scenario_id: 'S' + i, defender_count: 0, decision: d, public_defend: d === 'public_defend' ? 1 : 0, order_no: i + 1 }));
  const rows = [...mk('A', ['silent', 'silent', 'report']), ...mk('B', ['silent', 'report']), ...mk('C', ['public_defend'])];
  const p = analyzeBehavior(rows).patterns; assert.equal(p.dominant.silent, 1); assert.equal(p.dominant.mixed, 1); assert.equal(p.dominant.public_defend, 1); assert.equal(Object.values(p.dominant).reduce((a, b) => a + b, 0), 3);
  assert.ok(!JSON.stringify(p).includes('"A"') && !JSON.stringify(p).includes('"B"'));
  close(p.entropy.min, 0); close(p.entropy.max, 1); assert.equal(p.entropy.hist.counts.reduce((a, b) => a + b, 0), 3);
});
test('geçiş matrisi: elle sayım (s→s, s→p, p→p), tekrar oranı 2/3, beklenen 4/9; aynı sıra numaralı çift atlanır; sıra karışık verilse de aynı', () => {
  const ds = ['silent', 'silent', 'public_defend', 'public_defend'], rows = ds.map((d, i) => ({ participant_code: 'A', scenario_id: 'S' + i, defender_count: 0, decision: d, public_defend: d === 'public_defend' ? 1 : 0, order_no: i + 1 }));
  const t = analyzeBehavior(shuffle(rows)).patterns.transitions, S = DECISION_ORDER.indexOf('silent'), P = DECISION_ORDER.indexOf('public_defend');
  assert.equal(t.N, 3); assert.equal(t.counts[S][S], 1); assert.equal(t.counts[S][P], 1); assert.equal(t.counts[P][P], 1); close(t.repeat, 2 / 3); close(t.expected, 4 / 9); close(t.rows[S][S], 0.5); assert.equal(t.rows[0].every(v => v === null), true);
  const dup = [...rows.slice(0, 2), { ...rows[2], order_no: 2 }]; assert.equal(analyzeBehavior(dup).patterns.transitions.N, 1);
  assert.equal(analyzeBehavior(rows.map(r => ({ ...r, order_no: undefined }))).patterns.transitions, null);
});

test('senaryo dağılımları: senaryo başına oran/CI; ısı haritası hücre toplamı = satır sayısı; en düşük/en yüksek senaryo', () => {
  const rows = generate({ N: 60, logitByK: patterns.strongLinear, seed: 4 }), a = analyzeBehavior(rows).scenarios;
  assert.equal(a.ids.length, 30); assert.equal(a.list.length, 30); assert.equal(a.matrix.length, 30);
  assert.equal(a.matrix.flat().reduce((s, c) => s + c.n, 0), rows.length); assert.equal(a.list.reduce((s, x) => s + x.n, 0), rows.length);
  const sc = a.list[0], set = rows.filter(r => r.scenario_id === sc.id); close(sc.pd.p, set.reduce((s, r) => s + r.public_defend, 0) / set.length, 1e-12);
  assert.ok(a.list.every(x => x.pd.p >= a.min.p - 1e-12 && x.pd.p <= a.max.p + 1e-12));
});
test('senaryo heterojenliği: güçlü senaryo etkisi varken çok küçük p; senaryo etkisi yokken (10 farklı tohum) yanlış ret sayısı ≤2 (düzeltilmiş test)', () => {
  const strong = analyzeBehavior(generate({ N: 200, logitByK: patterns.strongLinear, seed: 5, scenarioSD: 1.2 })).scenarios.heterogeneity;
  assert.equal(strong.status, 'ok'); assert.equal(strong.df, 29); assert.equal(strong.df2, 171); assert.ok(strong.p < 1e-6, 'p=' + strong.p);
  let rej = 0, rejChi = 0; for (let seed = 5; seed < 15; seed++) { const h = analyzeBehavior(generate({ N: 200, logitByK: patterns.strongLinear, seed, scenarioSD: 0 })).scenarios.heterogeneity; assert.equal(h.status, 'ok'); assert.ok(h.p >= h.pChi2 - 1e-15, 'F-düzeltmesi χ²’den iyimser olamaz'); if (h.p < 0.05) rej++; if (h.pChi2 < 0.05) rejChi++; }
  assert.ok(rej <= 2, 'yanlış ret: ' + rej + ' (χ² iyimser: ' + rejChi + ')');
});
test('F dağılımı üst kuyruğu: bilinen kritik değerler (F0,05(2;10)=4,1028; F0,05(5;20)=2,7109; F0,05(29;171)=1,53394) ve uç durumlar', () => {
  close(fsf(4.102821, 2, 10), 0.05, 2e-6); close(fsf(2.710890, 5, 20), 0.05, 2e-6); assert.equal(fsf(0, 3, 9), 1); assert.equal(fsf(-1, 3, 9), 1); assert.ok(fsf(1e6, 3, 9) < 1e-10);
  close(fsf(1, 7, 7), 0.5, 1e-9); // simetri: F(7,7) medyanı 1
  close(fsf(1.5339385502777791, 29, 171), 0.05, 1e-8); close(fsf(1.4986, 29, 171), 0.0599765762321479, 1e-8);
});
test('senaryo heterojenliği: <3 senaryo veya küçük hücre → "insufficient"; senaryo sütunu yoksa bölüm yok', () => {
  assert.equal(analyzeBehavior([row('A', 0, 1), row('A', 1, 0)]).scenarios.heterogeneity.reason, 'few_scenarios');
  const few = []; for (const sid of ['S1', 'S2', 'S3']) for (let i = 0; i < 4; i++) few.push({ ...row('P' + i, i % 5, i % 2), scenario_id: sid }); assert.equal(analyzeBehavior(few).scenarios.heterogeneity.reason, 'small_cell');
  assert.equal(analyzeBehavior([{ participant_code: 'A', defender_count: 0, public_defend: 1 }]).scenarios.available, false);
});

test('boş veri ve eksik sütunlar hata vermez; hiçbir bölüm uydurma değer döndürmez', () => {
  const e = analyzeBehavior([]);
  assert.equal(e.n.decisions, 0); assert.equal(e.categories.available, false); assert.equal(e.scenarios.available, false); assert.equal(e.rt.available, false); assert.equal(e.visibility.available, false); assert.equal(e.patterns.available, false);
  const only = analyzeBehavior([{ participant_code: 'A', scenario_id: 'S1', defender_count: 0, public_defend: 1 }]); assert.equal(only.visibility.available, true); assert.equal(only.visibility.contrasts.extreme.status, 'insufficient');
});
test('belirlenimcilik: aynı girdi → aynı çıktı; satır sırası değişse de aynı sonuç (sayısal tolerans içinde); kapsam filtresi eksik veride çalışır', () => {
  const rows = generate({ N: 50, logitByK: patterns.weakLinear, seed: 8, missingRate: 0.05 });
  const a = analyzeBehavior(rows, { B: 100, seed: 3 }), a2 = analyzeBehavior(rows, { B: 100, seed: 3 }), b = analyzeBehavior(shuffle(rows), { B: 100, seed: 3 });
  assert.deepEqual(a, a2); close(a.visibility.contrasts.band.pooled.diff, b.visibility.contrasts.band.pooled.diff, 1e-12); assert.deepEqual(a.visibility.contrasts.band.participant.boot, b.visibility.contrasts.band.participant.boot);
  close(a.scenarios.heterogeneity.chi2, b.scenarios.heterogeneity.chi2, 1e-6); assert.deepEqual(a.patterns.dominant, b.patterns.dominant); assert.deepEqual(a.rt.hist.counts, b.rt.hist.counts);
});

test('dışa aktarma ve CSV: biçim, tanımlar, kapsam; katılımcı kodu / satır verisi yok; senaryo CSV’si 30 satır + başlık', () => {
  const rows = generate({ N: 30, logitByK: patterns.strongLinear, seed: 6 }), beh = analyzeBehavior(rows);
  const ex = buildBehaviorExport({ dataset: { name: 't.xlsx', testMode: true, rows }, integrity: null, scoped: { decisions: rows.length, participants: 30 }, manifest: null, settings: { B: 1000, seed: 12345 }, filters: null, behavior: beh });
  assert.equal(ex.format, 'dkk-nexus-behavior/1'); assert.ok(ex.definitions.visibility_gap && ex.definitions.hidden_support_share); assert.equal(ex.dataset.test_mode, true); assert.equal(ex.field_data_warning, NO_FIELD_DATA_WARNING); assert.equal(ex.analysis_version, ANALYSIS_VERSION); assert.ok(ex.hash_disclaimer);
  const txt = JSON.stringify(ex); assert.ok(!/"K0\d\d"/.test(txt), 'katılımcı kodu sızmamalı'); assert.equal(buildBehaviorExport({ behavior: null }), null);
  const csv = scenarioCsv(beh.scenarios).trim().split('\n'); assert.equal(csv.length, 31); assert.ok(csv[0].startsWith('scenario_id,n_decisions'));
});

// ——— TR/EN dize paritesi (Davranış ekranı) ———
test('behavior strings: TR ve EN aynı anahtar kümesine ve aynı yer tutuculara sahip, boş dize yok', async () => {
  const { TR, EN } = await import('../src/modules/behavior/strings.js');
  const kt = Object.keys(TR).sort(), ke = Object.keys(EN).sort();
  assert.deepEqual(kt.filter(k => !(k in EN)), [], 'EN’de eksik anahtarlar');
  assert.deepEqual(ke.filter(k => !(k in TR)), [], 'TR’de eksik anahtarlar');
  const ph = s => (String(s).match(/\{[a-zA-Z0-9_]+\}/g) || []).sort().join(',');
  for (const k of kt) {
    assert.ok(String(TR[k]).trim().length && String(EN[k]).trim().length, `boş dize: ${k}`);
    assert.equal(ph(TR[k]), ph(EN[k]), `yer tutucu uyuşmazlığı: ${k}`);
  }
});
