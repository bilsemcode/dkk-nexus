import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readTabularFile, parseCsv, parseJson } from '../src/core/io/tabular.js';
import { autoMap, applyMapping, templateCsv, templateJson, FIELDS, normHeader } from '../src/core/io/schema.js';
import { classifyDataset } from '../src/core/integrity/origin.js';
import { analyzeThreshold } from '../src/core/threshold/analyze.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const XLSX = path.join(dir, '..', 'test-data', 'DKK_NEXUS_Panel_Test_Verisi.xlsx');
const fileLike = p => ({ name: path.basename(p), arrayBuffer: async () => { const b = fs.readFileSync(p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); } });
const memFile = (name, text) => ({ name, arrayBuffer: async () => new TextEncoder().encode(text).buffer });

test('xlsx okuyucu: test dosyasındaki sayfalar ve 7.200 karar satırı (openpyxl ile aynı sayılar)', async () => {
  const t = await readTabularFile(fileLike(XLSX));
  assert.equal(t.kind, 'xlsx'); assert.deepEqual(t.sheets.map(s => s.name), ['Kararlar', 'Kullanim', 'Test_Ozet']);
  const k = t.sheets[0]; assert.equal(k.rows.length, 7200); assert.equal(k.headers.length, 15); assert.equal(k.headers[0], 'participant_code');
  assert.equal(k.rows[0][0], 'K001'); assert.equal(typeof k.rows[0][5], 'number');
});

test('otomatik eşleştirme: 15 alanın tamamı tam adla eşleşir, eksik zorunlu alan yok', async () => {
  const k = (await readTabularFile(fileLike(XLSX))).sheets[0], m = autoMap(k.headers);
  assert.deepEqual(m.missingRequired, []); assert.equal(Object.keys(m.mapping).length, 15); assert.ok(Object.values(m.confidence).every(c => c === 'exact'));
});

test('uygulama: 7.200 satırın tamamı geçerli, hatalı/yinelenen yok, 240 katılımcı; test modu kanalı prepared_demo', async () => {
  const k = (await readTabularFile(fileLike(XLSX))).sheets[0], m = autoMap(k.headers), r = applyMapping(k, m.mapping);
  assert.equal(r.stats.total, 7200); assert.equal(r.stats.valid, 7200); assert.equal(r.stats.invalid, 0); assert.equal(r.stats.duplicates, 0); assert.equal(r.stats.participants, 240);
  const cls = classifyDataset(r.valid.map(x => ({ data_origin: x.data_origin, study_phase: x.study_phase, site_code: x.site_code })));
  assert.equal(cls.channel, 'prepared_demo', 'test_fixture asla real_field olamaz');
});

test('test verisi üzerinde eşik motoru çalışır; sonuçlar yüklenen değerlerden gelir (Test_Ozet ile birebir)', async () => {
  const k = (await readTabularFile(fileLike(XLSX))).sheets[0], r = applyMapping(k, autoMap(k.headers).mapping);
  const a = analyzeThreshold(r.valid, { B: 200, seed: 1 });
  const ozet = (await readTabularFile(fileLike(XLSX))).sheets[2].rows.filter(x => typeof x[0] === 'number');
  for (const row of ozet) { const cell = a.cells.find(c => c.level === row[0]); assert.ok(cell, 'hücre ' + row[0]); assert.equal(cell.n, row[1]); assert.equal(cell.k, row[2]); assert.ok(Math.abs(cell.p - row[3]) < 1e-9); }
  assert.equal(ozet.length, 5);
  assert.equal(a.kind, 'monotone_logit_linear', 'zayıf doğrusal fixture: kritik geçiş desteklenmemeli'); assert.match(a.verdict, /desteklememektedir/);
});

test('CSV: ; ve , ayracı, tırnak içinde ayraç/satır sonu, BOM; JSON: dizi ve {rows}', async () => {
  const t = parseCsv('﻿a;b;c\n1;"x;y";3\n4;"çok\nsatır";6\n'); assert.deepEqual(t, [['a', 'b', 'c'], ['1', 'x;y', '3'], ['4', 'çok\nsatır', '6']]);
  assert.deepEqual(parseJson('[{"a":1,"b":2},{"a":3,"c":4}]'), { headers: ['a', 'b', 'c'], rows: [[1, 2, null], [3, null, 4]] });
  assert.deepEqual(parseJson('{"rows":[[ "x","y"],[1,2]]}'), { headers: ['x', 'y'], rows: [[1, 2]] });
  assert.throws(() => parseJson('{"foo":1}'));
  const f = await readTabularFile(memFile('a.csv', 'Katılımcı Kodu,Senaryo,Savunucu Sayısı,Karar\nK1,S1,0,silent\nK1,S2,4,public_defend\n'));
  const m = autoMap(f.sheets[0].headers); assert.deepEqual(m.missingRequired, []); const r = applyMapping(f.sheets[0], m.mapping);
  assert.equal(r.stats.valid, 2); assert.equal(r.valid[1].public_defend, 1); assert.equal(r.valid[0].public_defend, 0);
});

test('hatalı ve yinelenen kayıtlar tespit edilir, SİLİNMEZ; neden listelenir', () => {
  const rows = [['K1', 'S1', 0, 'silent'], ['K1', 'S1', 1, 'silent'], ['K2', 'S1', 9, 'silent'], ['', 'S2', 1, 'silent'], ['K3', 'S1', 2, 'bilinmeyen'], ['K4', 'S1', 3, 'public_defend']];
  const t = { headers: ['participant_code', 'scenario_id', 'defender_count', 'decision'], rows }, r = applyMapping(t, autoMap(t.headers).mapping);
  assert.equal(r.rows.length, 6); assert.equal(r.stats.valid, 2); assert.equal(r.stats.duplicates, 1);
  const why = i => r.invalid.find(x => x.index === i)?.reasons.join(' | ') ?? '';
  assert.match(why(1), /yinelenen/); assert.match(why(2), /0–4/); assert.match(why(3), /katılımcı kodu boş/); assert.match(why(4), /bilinmeyen karar/);
});

test('eksik zorunlu sütun uyarısı: analiz satırı üretilmez, hata bildirilir; manuel eşleştirme kurtarır', () => {
  const t = { headers: ['kisi', 'madde', 'sayi', 'sonuc'], rows: [['A', 'S1', 2, 1], ['A', 'S2', 4, 0]] };
  const m = autoMap(t.headers); assert.deepEqual(m.missingRequired.sort(), ['defender_count', 'participant_code', 'scenario_id']);
  const bad = applyMapping(t, m.mapping); assert.equal(bad.valid.length, 0); assert.ok(bad.issues.some(i => i.code === 'EKSIK_SUTUN'));
  const ok = applyMapping(t, { participant_code: 0, scenario_id: 1, defender_count: 2, public_defend: 3 }); assert.equal(ok.valid.length, 2);
});

test('şablonlar tüm alanları içerir; başlık normalleştirme Türkçe karakterleri çözer', () => {
  assert.equal(templateCsv().trim().split(',').length, FIELDS.length); assert.equal(Object.keys(JSON.parse(templateJson()).rows[0]).length, FIELDS.length);
  assert.equal(normHeader('Savunucu Sayısı'), 'savunucu_sayisi'); assert.equal(normHeader('KARAR SÜRESİ (ms)'), 'karar_suresi_ms');
});

test('bozuk/yanlış dosyalar anlaşılır hata verir', async () => {
  await assert.rejects(() => readTabularFile(memFile('x.xlsx', 'bu bir zip değil')), /zip|xlsx/i);
  await assert.rejects(() => readTabularFile(memFile('x.xls', '')), /xls/);
  await assert.rejects(() => readTabularFile(memFile('x.pdf', '')), /Desteklenmeyen/);
});

import { applyFilters, filterOptions, datasetSummary, completedParticipants, conditionTable, activeFilterCount } from '../src/core/io/summary.js';
async function loadFixture() { const k = (await readTabularFile(fileLike(XLSX))).sheets[0]; return applyMapping(k, autoMap(k.headers).mapping).valid; }

test('özet: katılımcı/karar/tamamlanan oturum yüklenen satırlardan; test verisinde 240/7200/240', async () => {
  const rows = await loadFixture(), comp = completedParticipants(rows), s = datasetSummary(rows, comp);
  assert.equal(s.participants, 240); assert.equal(s.decisions, 7200); assert.equal(s.completedSessions, 240); assert.equal(s.sessions, 240);
  assert.equal(s.byGrade.reduce((a, g) => a + g.participants, 0), 240); assert.deepEqual(s.byGrade.map(g => g.value), [9, 10, 11, 12]);
  const e = datasetSummary([], new Set()); assert.deepEqual([e.participants, e.decisions, e.completedSessions], [0, 0, 0], 'boş durum: hepsi 0');
});

test('koşul tablosu bağımsız olarak Test_Ozet (openpyxl okuması) ile uyuşur; karar payları toplamı 1', async () => {
  const rows = await loadFixture(), tab = conditionTable(rows); const exp = [[1440, 538], [1440, 571], [1440, 613], [1440, 643], [1440, 673]];
  tab.forEach((c, i) => { assert.equal(c.n, exp[i][0]); assert.equal(c.k, exp[i][1]); assert.ok(Math.abs(Object.values(c.shares).reduce((a, v) => a + v, 0) - 1) < 1e-12); assert.ok(c.rt.q1 <= c.rt.median && c.rt.median <= c.rt.q3); });
  assert.ok(tab.every(c => Math.abs(c.shares.public_defend - c.p) < 1e-12), 'public_defend payı = kamusal karşı çıkma oranı (kodlama tutarlı)');
});

test('filtreler: tek ve çoklu alan, ilk/ikinci yarı, boş filtre = hepsi; sayılar toplamı korunur', async () => {
  const rows = await loadFixture(), o = filterOptions(rows); assert.deepEqual(o.grade, [9, 10, 11, 12]); assert.deepEqual(o.device, ['desktop']); assert.equal(o.optionGroup.length, 5);
  assert.equal(applyFilters(rows, {}).length, 7200); assert.equal(applyFilters(rows, { grade: [] }).length, 7200);
  const parts = o.grade.map(g => applyFilters(rows, { grade: [g] }).length); assert.equal(parts.reduce((a, v) => a + v, 0), 7200);
  assert.equal(applyFilters(rows, { half: 'first' }).length + applyFilters(rows, { half: 'second' }).length, 7200);
  const f = { grade: [9, 10], optionGroup: ['G1'] }; const r = applyFilters(rows, f); assert.ok(r.every(x => [9, 10].includes(x.grade) && x.option_order_group === 'G1')); assert.equal(activeFilterCount(f), 2);
  const empty = applyFilters(rows, { grade: [99] }); assert.equal(empty.length, 0); assert.doesNotThrow(() => conditionTable(empty));
});

import { runAll, runIntegrity, runScoped, buildResultsExport, conditionTableCsv, ANALYSIS_VERSION } from '../src/core/io/pipeline.js';
import { buildManifest } from '../src/core/integrity/manifest.js';

test('hat: test verisi → kanal prepared_demo, 240/7200/240, kritik geçiş analizi yalnızca bu veriden; filtre kapsamı daraltır', async () => {
  const rows = await loadFixture(), r = runAll(rows, {}, {}, {});
  assert.equal(r.integrity.origin.channel, 'prepared_demo'); assert.equal(r.integrity.summary.participants, 240); assert.equal(r.integrity.summary.completedSessions, 240); assert.equal(r.integrity.quality.deleted, 0);
  assert.equal(r.scoped.decisions, 7200); assert.equal(r.scoped.threshold.cells.reduce((a, c) => a + c.n, 0), 7200);
  assert.ok(r.scoped.threshold.bootstrap && r.scoped.threshold.bootstrap.cellProbability.length === 5);
  const f = runScoped(rows, { grade: [9] }); assert.ok(f.decisions < 7200 && f.decisions > 0); assert.equal(f.activeFilters, 1);
  const none = runScoped(rows, { grade: [99] }); assert.equal(none.decisions, 0); assert.equal(none.threshold.kind, 'insufficient_data'); assert.equal(none.threshold.bootstrap, null);
  const empty = runScoped([], {}); assert.equal(empty.threshold.kind, 'insufficient_data');
});

test('hat: yapılandırılmış yapı Worker/postMessage için klonlanabilir; analiz tekrarlanabilir (aynı tohum → aynı çıktı)', async () => {
  const rows = await loadFixture(), a = runScoped(rows, {}, { B: 200, seed: 5 }), b = runScoped(rows, {}, { B: 200, seed: 5 });
  assert.deepEqual(structuredClone(a), a); assert.deepEqual(a.threshold.bootstrap, b.threshold.bootstrap);
  const c = runScoped(rows, {}, { B: 200, seed: 6 }); assert.notDeepEqual(a.threshold.bootstrap.cellProbability, c.threshold.bootstrap.cellProbability);
});

test('hat: gerçek_saha doğrulaması yalnızca provenans + etiketle; etiketsiz yüklemede unverified kalır ve uyarı verilir', async () => {
  const rows = (await loadFixture()).map(r => ({ ...r, site_code: 'X1', data_origin: undefined, study_phase: undefined }));
  const unv = runIntegrity(rows, {}); assert.equal(unv.origin.channel, 'unverified');
  const stillUnv = runIntegrity(rows, { provenance: { verified: true } }); assert.equal(stillUnv.origin.channel, 'unverified', 'etiket yok → provenans tek başına saha verisi yapmaz');
  const tagged = rows.map(r => ({ ...r, data_origin: 'real_field' })); assert.equal(runIntegrity(tagged, { provenance: { verified: true } }).origin.channel, 'real_field'); assert.equal(runIntegrity(tagged, {}).origin.channel, 'unverified');
});

test('dışa aktarım: yalnızca hesaplanan değerler; uyarı/yasal metin; CSV 5 satır + başlık; manifest SHA-256 sabit', async () => {
  const rows = await loadFixture(), r = runAll(rows, {}, { B: 100 }), m = await buildManifest(rows, { dataOrigin: 'prepared_demo', analysisCodeVersion: ANALYSIS_VERSION, seed: 12345 });
  const ex = buildResultsExport({ dataset: { name: 't.xlsx', testMode: true, rows, stats: { invalid: 0 } }, integrity: r.integrity, scoped: r.scoped, manifest: m, settings: { B: 100, seed: 12345, permitSiteCodes: [] }, filters: {} });
  assert.equal(ex.dataset.rows_analyzed, 7200); assert.equal(ex.dataset.test_mode, true); assert.ok(ex.field_data_warning); assert.equal(ex.integrity.records_deleted, 0); assert.match(ex.manifest.sha256, /^[0-9a-f]{64}$/); assert.ok(ex.hash_disclaimer);
  assert.doesNotThrow(() => JSON.stringify(ex));
  const csv = conditionTableCsv(r.scoped.table).trim().split('\n'); assert.equal(csv.length, 6); assert.equal(csv[1].split(',')[1], '1440');
  const m2 = await buildManifest(rows, { dataOrigin: 'prepared_demo', analysisCodeVersion: ANALYSIS_VERSION, seed: 12345, now: new Date(0) }); assert.equal(m2.sha256, m.sha256, 'aynı veri → aynı özet');
});

import { fittedCurve, slopeOddsRatio, modelRows, deltaBand, MODEL_ORDER } from '../src/core/threshold/present.js';
test('eşik sunumu: kategorik uyum gözlenen oranlara eşit; lojistik skor denklemi Σ n·p̂ = Σ k (kesim terimli her model)', async () => {
  const rows = await loadFixture(), th = analyzeThreshold(rows, { B: 50, seed: 1 });
  const obs = th.cells.map(c => c.p), cat = fittedCurve(th.models.categorical, 'categorical');
  cat.forEach((v, i) => assert.ok(Math.abs(v - obs[i]) < 1e-6, `kategorik ${i}`));
  for (const name of MODEL_ORDER) { const f = fittedCurve(th.models[name], name); assert.equal(f.length, 5); const lhs = f.reduce((a, p, i) => a + p * th.cells[i].n, 0), rhs = th.cells.reduce((a, c) => a + c.k, 0); assert.ok(Math.abs(lhs - rhs) < 1e-3, `${name}: ${lhs} vs ${rhs}`); }
  assert.ok(fittedCurve(th.models.linear, 'nope') === null);
});
test('eşik sunumu: odds oranı eğimden türer; model satırları tek en düşük AIC/BIC işaretler; ΔAIC bandı', async () => {
  const rows = await loadFixture(), th = analyzeThreshold(rows, { B: 50, seed: 1 }), o = slopeOddsRatio(th.slope);
  assert.ok(Math.abs(Math.log(o.or) - th.slope.est) < 1e-12 && o.lo < o.or && o.or < o.hi); assert.equal(slopeOddsRatio({ est: NaN, se: 1 }), null);
  const r = modelRows(th.models); assert.equal(r.length, 6); assert.equal(r.filter(x => x.bestAic).length >= 1, true); assert.ok(r.find(x => x.bestAic).deltaAic === 0);
  assert.deepEqual([deltaBand(0.5), deltaBand(4), deltaBand(12), deltaBand(NaN)], ['close', 'some', 'little', 'na']); assert.deepEqual(modelRows(null), []);
});
