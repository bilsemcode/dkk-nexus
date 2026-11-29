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
