import test from 'node:test';
import assert from 'node:assert/strict';
import { runQualityChecks } from '../src/core/integrity/quality.js';
import { classifyDataset, assertFieldAnalysisAllowed, CHANNELS } from '../src/core/integrity/origin.js';
import { buildManifest } from '../src/core/integrity/manifest.js';
import { applyMapping } from '../src/core/io/schema.js';
import { sortedFlags, severityCounts, pflagKey, PFLAG_ORDER, reasonKey, REASON_ORDER, reasonCounts, flaggedParticipants, flagTypeCounts, participantFlagsCsv, channelRows, fieldGate, siteTable, checkReference, manifestFromAny, FLAG_ORDER } from '../src/core/integrity/present.js';

const DEC = ['support_aggressor', 'silent', 'private_support', 'public_defend', 'report'];
function mk(p, { n = 30, rt = () => 5000, dec = i => DEC[i % 5], cond = i => i % 5, site = 'S1', origin } = {}) {
  return Array.from({ length: n }, (_, i) => { const d = dec(i); return { participant_code: p, grade: 9, scenario_id: 'S' + String(i).padStart(2, '0'), order_no: i + 1, defender_count: cond(i), decision: d, public_defend: d === 'public_defend' ? 1 : 0, rt_ms: rt(i), site_code: site, device_class: 'mobile', option_order_group: 'G1', ...(origin ? { data_origin: origin } : {}) }; });
}
const ROWS = [...mk('K001'), ...mk('K002', { dec: () => 'silent' }), ...mk('K003', { n: 12 }), ...mk('K004', { rt: () => 1000 }), ...mk('K005', { rt: i => (i === 3 ? 130000 : 5000) }),
  ...mk('K006', { dec: i => (i === 0 ? 'report' : 'silent') }), ...mk('K007', { cond: i => (i < 10 ? 0 : 1 + (i % 4)) })];

test('katılımcı bayrakları: çekirdeğin ürettiği her kısa etiket bilinen bir anahtara çevrilir ve 7 türün hepsi üretilir', () => {
  const q = runQualityChecks(ROWS, { permitSiteCodes: ['S1'] }), all = Object.values(q.participantFlags).flat();
  assert.ok(all.length > 0); for (const f of all) assert.notEqual(pflagKey(f), 'other', f);
  const list = flaggedParticipants(ROWS, q.participantFlags), by = Object.fromEntries(list.map(x => [x.code, x.flags]));
  assert.ok(by.K002.includes('straight') && by.K003.includes('incomplete') && by.K004.includes('fast_total') && by.K004.includes('fast_median') && by.K005.includes('long_rt') && by.K006.includes('low_div') && by.K007.includes('cond6'), JSON.stringify(by));
  assert.equal(by.K001, undefined, 'bayraksız katılımcı listede olmamalı');
  assert.deepEqual(new Set(flagTypeCounts(list).filter(x => x.participants > 0).map(x => x.key)), new Set(PFLAG_ORDER));
  assert.ok(list.every((x, i) => i === 0 || list[i - 1].flags.length >= x.flags.length), 'bayrak sayısına göre sıralı');
  assert.equal(list.find(x => x.code === 'K003').decisions, 12);
  assert.equal(q.deleted, 0);                                          // hiçbir kayıt silinmez
});

test('katılımcı inceleme CSV: başlık, kaçış ve etiket işlevi', () => {
  const csv = participantFlagsCsv([{ code: 'K1', decisions: 30, flags: ['straight', 'fast_total'] }, { code: 'A,"B"', decisions: 2, flags: [] }], k => k.toUpperCase());
  const lines = csv.trim().split('\n'); assert.equal(lines[0], 'participant_code,decisions,flag_count,flags'); assert.equal(lines[1], 'K1,30,2,STRAIGHT | FAST_TOTAL'); assert.equal(lines[2], '"A,""B""",2,0,');
});

test('bayrak sıralaması: hata → uyarı → inceleme; bilinmeyen kod sona; düzey sayıları', () => {
  const q = runQualityChecks(ROWS, {}), s = sortedFlags(q.flags), rank = { hata: 0, 'uyarı': 1, inceleme: 2 };
  assert.ok(s.every((f, i) => i === 0 || rank[s[i - 1].severity] <= rank[f.severity])); const c = severityCounts(q.flags); assert.equal(c.hata + c['uyarı'] + c.inceleme, q.flags.length);
  assert.deepEqual(sortedFlags([{ code: 'XYZ', severity: 'hata' }, { code: 'GECERSIZ_KOD', severity: 'hata' }]).map(f => f.code), ['GECERSIZ_KOD', 'XYZ']);
  for (const f of q.flags) assert.ok(FLAG_ORDER.includes(f.code), 'sıralama listesinde yok: ' + f.code);
});

test('satır doğrulama nedenleri: schema.applyMapping’in ürettiği her neden bilinen anahtara çevrilir (12 tür)', () => {
  const headers = ['participant_code', 'scenario_id', 'defender_count', 'decision', 'grade', 'device_class', 'order_no', 'rt_ms', 'peer_total', 'public_defend'], mapping = Object.fromEntries(headers.map((h, i) => [h, i]));
  const ok = ['K1', 'S0', 1, 'silent', 9, 'mobile', 5, 3000, 4, 0];
  const rows = [['', 'S1', 1, 'silent'], ['K1', '', 1, 'silent'], ['K1', 'S2', 7, 'silent'], ['K1', 'S3', 1, 'zzz'], ['K1', 'S4', 1, 'silent', 9, 'mobile', 5, 3000, 4, 1], ['K1', 'S5', 1, 'silent', 5], ['K1', 'S6', 1, 'silent', 9, 'fax'],
    ['K1', 'S7', 1, 'silent', 9, 'mobile', 999], ['K1', 'S8', 1, 'silent', 9, 'mobile', 5, -5], ['K1', 'S9', 1, 'silent', 9, 'mobile', 5, 3000, 3], ['K9', 'S9', 1, 'silent'], ['K9', 'S9', 1, 'silent'], ok, ok.map((v, i) => (i === 1 ? 'S0b' : v))];
  const res = applyMapping({ headers, rows }, mapping), all = res.invalid.flatMap(x => x.reasons);
  for (const r of all) assert.notEqual(reasonKey(r), 'other', r);
  assert.deepEqual(new Set(all.map(reasonKey)), new Set(REASON_ORDER)); assert.equal(res.invalid.length, 11);   // 10 farklı geçersiz satır + yinelenen çiftin ikincisi
  const rc = reasonCounts(res.invalid); assert.equal(rc.reduce((a, x) => a + x.rows, 0) >= res.invalid.length, true); assert.ok(rc.every((x, i) => i === 0 || rc[i - 1].rows >= x.rows)); assert.deepEqual(reasonCounts([]), []);
});

test('saha analizi kapısı: fieldGate, assertFieldAnalysisAllowed ile aynı kararı verir (5 durum)', () => {
  const tag = (o, n = 6) => mk('K' + o, { n, origin: o });
  const cases = [[tag('real_field'), { verified: true }], [tag('real_field'), { verified: false }], [tag('test_fixture'), {}], [tag('sandbox'), {}], [[...tag('real_field'), ...mk('K900', { n: 6, origin: 'test_fixture' })], { verified: true }], [mk('K1', { n: 6 }), {}]];
  const reasons = ['ok', 'unverified', 'prepared_demo', 'sandbox_sim', 'mixed', 'unverified'];
  cases.forEach(([rows, prov], i) => {
    let allowed = true; try { assertFieldAnalysisAllowed(rows, prov); } catch { allowed = false; }
    const g = fieldGate(classifyDataset(rows, prov)); assert.equal(g.allowed, allowed, 'durum ' + i); assert.equal(g.reason, reasons[i], 'neden ' + i);
  });
  assert.deepEqual(fieldGate(null), { allowed: false, reason: 'unverified' });
});

test('kanal satırları: 4 kanal, paylar toplamı 1; kurum tablosu izin durumu', () => {
  const o = classifyDataset([...mk('K1', { n: 6, origin: 'test_fixture' }), ...mk('K2', { n: 2 })]), cr = channelRows(o);
  assert.deepEqual(cr.map(x => x.channel), CHANNELS); assert.equal(cr.find(x => x.channel === 'prepared_demo').n, 6); assert.equal(cr.find(x => x.channel === 'unverified').n, 2); assert.ok(Math.abs(cr.reduce((a, x) => a + x.share, 0) - 1) < 1e-12);
  assert.equal(channelRows(null).every(x => x.n === 0 && x.share === 0), true);
  const rows = [...mk('K1', { n: 4, site: 'A' }), ...mk('K2', { n: 3, site: 'B' }), ...mk('K3', { n: 1, site: null })];
  const t0 = siteTable(rows, []), t1 = siteTable(rows, ['A']);
  assert.deepEqual(t0.map(x => [x.site, x.rows, x.participants, x.status]), [['A', 4, 1, 'undefined'], ['B', 3, 1, 'undefined'], ['', 1, 1, 'none']]);
  assert.deepEqual(t1.map(x => x.status), ['inside', 'outside', 'none']);
});

test('künye karşılaştırma: aynı veri eşleşir; tek değer değişirse eşleşmez; sarmalayıcı/bozuk girdi hataları', async () => {
  const m = await buildManifest(ROWS, { dataVersion: 'x', dataOrigin: 'unverified' });
  const ok = await checkReference(ROWS, JSON.stringify(m)); assert.deepEqual([ok.ok, ok.match, ok.observationsMatch], [true, true, true]); assert.equal(ok.actual, m.sha256);
  const wrapped = await checkReference(ROWS, JSON.stringify({ format: 'dkk-nexus-results/1', manifest: m })); assert.equal(wrapped.match, true); assert.equal(wrapped.source, 'dkk-nexus-results/1');
  const tampered = ROWS.map((r, i) => (i === 5 ? { ...r, rt_ms: r.rt_ms + 1 } : r)); const bad = await checkReference(tampered, JSON.stringify(m)); assert.equal(bad.match, false); assert.equal(bad.observationsMatch, true); assert.notEqual(bad.actual, bad.expected);
  const fewer = await checkReference(ROWS.slice(1), JSON.stringify(m)); assert.equal(fewer.match, false); assert.equal(fewer.observationsMatch, false); assert.equal(fewer.manifestObservations, ROWS.length);
  assert.equal((await checkReference(ROWS, '{bozuk')).error, 'parse'); assert.equal((await checkReference(ROWS, '{"a":1}')).error, 'no_manifest'); assert.equal((await checkReference(ROWS, '{"sha256":"abc"}')).error, 'bad_hash');
  assert.equal((await checkReference(ROWS, JSON.stringify({ ...m, columns: ['a b'] }))).error, 'bad_columns'); assert.equal((await checkReference(ROWS, JSON.stringify({ ...m, columns: 'x' }))).error, 'bad_columns');
  assert.equal((await checkReference(ROWS, JSON.stringify({ ...m, sha256: m.sha256.toUpperCase() }))).match, true);   // büyük/küçük harf farkı eşleşmeyi bozmaz
  assert.equal(manifestFromAny(null), null); assert.equal(manifestFromAny([]), null);
});
