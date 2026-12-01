import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { generate, patterns } from './fixtures.js';
import { classifyRow, classifyDataset, assertFieldAnalysisAllowed, permitScopeCheck, NO_FIELD_DATA_WARNING } from '../src/core/integrity/origin.js';
import { buildManifest, verifyManifest, sha256Hex } from '../src/core/integrity/manifest.js';
import { runQualityChecks } from '../src/core/integrity/quality.js';
import * as mock from '../tools/mock-server.js';

const fx = () => generate({ N: 30, logitByK: patterns.strongLinear, seed: 2 });
const ROOT = new URL('..', import.meta.url).pathname;

test('SHA-256 bilinen test vektörü ("abc")', async () => {
  assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('manifest: veri değişirse parmak izi uyuşmaz; gözlem sayısı ve tohum kayıtlıdır', async () => {
  const rows = fx(), m = await buildManifest(rows, { dataVersion: 'fx-1', dataOrigin: 'prepared_demo', analysisCodeVersion: '0.1.0', seed: 42, filters: [] });
  assert.equal(m.observations, rows.length); assert.equal(m.random_seed, 42); assert.ok(m.disclaimer.includes('gerçek'));
  assert.equal((await verifyManifest(rows, m)).match, true);
  const tampered = rows.map((r, i) => (i === 5 ? { ...r, decision: 'silent' } : r));
  assert.equal((await verifyManifest(tampered, m)).match, false);
});

// ---- 19.4 Veri izolasyon testleri ----
test('İZOLASYON: hazırlık/test verisi saha analizine KARIŞAMAZ (provenans "verified" olsa bile)', () => {
  const rows = fx();
  assert.equal(classifyDataset(rows, { verified: true }).channel, 'prepared_demo');
  assert.throws(() => assertFieldAnalysisAllowed(rows, { verified: true }), /SAHA_VERISI_DOGRULANMADI/);
});

test('İZOLASYON: içe aktarılmış (imported_final) ve etiketsiz veri real_field SAYILMAZ', () => {
  assert.equal(classifyRow({ study_phase: 'imported_final' }, { verified: true }), 'unverified');
  assert.equal(classifyRow({}, { verified: true }), 'unverified');
  assert.equal(classifyRow({ data_origin: 'prepared' }), 'prepared_demo');
  assert.equal(classifyRow({ data_origin: 'illustrative_preparation' }), 'prepared_demo');
  assert.equal(classifyRow({ data_origin: 'sandbox_sim' }), 'sandbox_sim');
});

test('İZOLASYON: kanıtsız "main" etiketi doğrulanmış saha değildir; yalnızca provenans doğrulanınca real_field olur', () => {
  assert.equal(classifyRow({ study_phase: 'main' }), 'unverified');
  assert.equal(classifyRow({ study_phase: 'main' }, { verified: true }), 'real_field');
});

test('İZOLASYON: karışık kanal reddedilir; simülasyon kayıtları saha verisine dönüşemez', () => {
  const rows = [...fx(), { participant_code: 'K900', study_phase: 'main', decision: 'silent' }, { data_origin: 'sandbox_sim' }];
  assert.throws(() => assertFieldAnalysisAllowed(rows, { verified: true }), /VERI_KANALI_KARISIK/);
  assert.equal(classifyRow({ data_origin: 'sandbox_sim', study_phase: 'main' }, { verified: true }), 'sandbox_sim');
});

test('İZOLASYON: gerçek veri olmadan saha bulgusu gösterilmez — uyarı metni sabit', () => {
  assert.equal(NO_FIELD_DATA_WARNING, 'Henüz doğrulanmış saha verisi bulunmamaktadır.');
  assert.throws(() => assertFieldAnalysisAllowed([], {}), /Henüz doğrulanmış saha verisi bulunmamaktadır/);
});

test('İZOLASYON: hatalı kaynak etiketli veri seti kalite denetiminde hata bayrağı alır', () => {
  const rows = fx().map((r, i) => (i % 2 ? { ...r, data_origin: 'real_field' } : r));
  const q = runQualityChecks(rows);
  assert.ok(q.flags.some(f => f.code === 'KAYNAK_UYUSMAZLIGI' && f.severity === 'hata'));
});

test('İZOLASYON: izin kapsamı dışı kurum kodu işaretlenir (eşleme tanımsızsa doğrulanamaz)', () => {
  const rows = fx().map((r, i) => ({ ...r, site_code: i % 2 ? 'BILSEM' : 'TED-KOLEJI' }));
  assert.equal(permitScopeCheck(rows, ['BILSEM']).ok, false);
  assert.deepEqual(permitScopeCheck(rows, ['BILSEM']).outsideScope, ['TED-KOLEJI']);
  assert.equal(permitScopeCheck(rows, []).ok, false);
  assert.ok(runQualityChecks(rows, { permitSiteCodes: ['BILSEM'] }).flags.some(f => f.code === 'IZIN_KAPSAMI'));
});

test('KALİTE: kayıt SİLİNMEZ; düz-çizgi, hızlı ve eksik oturum yalnızca bayraklanır', () => {
  const rows = fx();
  const before = rows.length;
  const bad = rows.map(r => (r.participant_code === 'K001' ? { ...r, decision: 'silent', public_defend: 0, rt_ms: 800 } : r));
  const q = runQualityChecks(bad);
  assert.equal(q.deleted, 0); assert.equal(bad.length, before);
  const codes = q.flags.map(f => f.code);
  for (const c of ['DUZ_CIZGI', 'ASIRI_HIZLI_TOPLAM', 'ASIRI_HIZLI_MEDYAN']) assert.ok(codes.includes(c), c);
  assert.ok(q.participantFlags.K001.length >= 3);
});

test('KALİTE: yinelenen ve geçersiz kayıtlar yakalanır', () => {
  const rows = fx(); rows.push({ ...rows[0] }); rows.push({ ...rows[1], participant_code: 'X1', decision: 'foo', defender_count: 9 });
  const codes = runQualityChecks(rows).flags.map(f => f.code);
  for (const c of ['YINELENEN', 'GECERSIZ_KOD', 'GECERSIZ_KARAR', 'GECERSIZ_KOSUL']) assert.ok(codes.includes(c), c);
});

test('KALİTE: dengeli fixture koşul dengesi ve seçenek sırası bayrağı üretmez', () => {
  const codes = runQualityChecks(fx(), { permitSiteCodes: ['TEST'] }).flags.map(f => f.code);
  assert.ok(!codes.includes('KOSUL_DENGESI_SAPMASI')); assert.ok(!codes.includes('SECENEK_SIRASI_DENGESIZ'));
});

// ---- Eski sistem / üretim izolasyonu ----
function walk(dir, out = []) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules'].includes(f.name)) continue;
    const p = path.join(dir, f.name);
    f.isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
}
test('ÜRETİM İZOLASYONU: depoda üretim Apps Script / Supabase uç noktası veya anahtarı bulunmaz', () => {
  const forbidden = [/script\.google\.com\/macros\/s\/AKfy/, /\.supabase\.co/, /sb_publishable_/, /sb_secret_/, /service_role/, /1exjToctwhMLuXe_/];
  const self = path.join(ROOT, 'tests', 'integrity.test.js');
  const hits = [];
  for (const f of walk(ROOT)) {
    if (f === self) continue;
    let t; try { t = fs.readFileSync(f, 'utf8'); } catch { continue; }
    // Tek istisna (kullanıcı onayı 02.12.2026): deploy/deney-sheets-endpoint.txt yalnızca deneyin Apps Script /exec adresini taşıyabilir
    const approved = path.relative(ROOT, f) === path.join('deploy', 'deney-sheets-endpoint.txt') && /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec\s*$/.test(t);
    for (const re of forbidden) if (re.test(t) && !(approved && String(re) === String(forbidden[0]))) hits.push(path.relative(ROOT, f) + ' ~ ' + re);
  }
  assert.deepEqual(hits, []);
});

test('ÜRETİM İZOLASYONU: katılımcı/panel sayfaları yalnızca yerel mock uç noktasına işaret eder', () => {
  for (const f of ['deney/index.html', 'arastirmaci/index.html', 'arastirmaci-hazirlik/index.html', 'sergi/index.html']) {
    const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const urls = [...t.matchAll(/https?:\/\/[a-z0-9.-]+/gi)].map(m => m[0]).filter(u => /supabase|script\.google/.test(u));
    assert.deepEqual(urls, [], f);
    assert.ok(/127\.0\.0\.1:8787/.test(t), f + ' mock uç noktasını kullanmalı');
  }
});

test('MOCK servis: POST kabul eder, yalnızca bellekte tutar', async () => {
  const s = await mock.start(0); const port = s.address().port;
  const r = await fetch(`http://127.0.0.1:${port}/mock`, { method: 'POST', body: '{"a":1}' });
  assert.equal((await r.json()).mock, true); assert.equal(mock.log.length, 1);
  await new Promise(res => s.close(res));
});
