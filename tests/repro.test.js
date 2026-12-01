import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { generate, patterns } from './fixtures.js';
import { analyzeThreshold, compareModels, clusterBootstrap, verdictKind } from '../src/core/threshold/analyze.js';
import { runScoped, runIntegrity } from '../src/core/io/pipeline.js';
import { buildManifest } from '../src/core/integrity/manifest.js';
import { unzip } from '../src/core/io/xlsx.js';
import { zipStore, crc32 } from '../src/core/io/zip.js';
import { thresholdQuantities, bootstrapQuantities, compareQuantities, resultsDigest, canonicalQuantities, isPName, TOLERANCE } from '../src/core/repro/quantities.js';
import { crossCheck, independentQuantities, aggregate } from '../src/core/repro/crosscheck.js';
import { planScenarios, runScenarios, seedSensitivity, bGrid, jackknife, splitHalf } from '../src/core/repro/sensitivity.js';
import { runRepro, reproChecks, inputCsv, parseInputCsv, allQuantities } from '../src/core/repro/run.js';
import { buildPackage, buildRecipe, compareRecipe, parseRecipe, parseReport, evaluateReport } from '../src/core/repro/package.js';

const mk = (pattern = patterns.strongLinear, N = 60, seed = 3) => generate({ N, logitByK: pattern, seed });
const shuffle = (a, seed = 7) => { const o = a.slice(); let s = seed; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
const HAVE_PY = spawnSync('python3', ['-I', '-c', 'import numpy, scipy']).status === 0;
const FILTERS = { grade: [], device: [], site: [], optionGroup: [], half: 'all' };

test('bootstrap: satır sırası değişse de aynı tohumla aynı sonuç (katılımcılar kod sırasına dizilir)', () => {
  const rows = mk(), a = clusterBootstrap(rows, { B: 200, seed: 5 }), b = clusterBootstrap(shuffle(rows), { B: 200, seed: 5 });
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.cellProbability, clusterBootstrap(rows, { B: 200, seed: 6 }).cellProbability); // tohum gerçekten etkiliyor
});
test('verdictKind: analyzeThreshold ile aynı karar türü (tüm desenler)', () => {
  for (const [name, pat] of Object.entries({ null: patterns.null, strong: patterns.strongLinear, step: patterns.step(2), reverse: patterns.reverse, two: patterns.twoJumps })) {
    const rows = mk(pat, 80, 11), th = analyzeThreshold(rows, { B: 50, seed: 1 });
    assert.equal(verdictKind(th.slope, th.nonlinearity, th.alpha), th.kind, name);
  }
});
test('compareModels({only}): eğim ve doğrusallık sınaması tam uydurmayla aynı', () => {
  const rows = mk(patterns.step(2), 80, 5), full = compareModels(rows), part = compareModels(rows, { only: ['linear', 'categorical'] });
  assert.deepEqual(Object.keys(part.models).sort(), ['categorical', 'linear']);
  assert.equal(part.slope.est, full.slope.est); assert.equal(part.nonlinearity.chi2, full.nonlinearity.chi2); assert.equal(part.transitions[2].pHolm, full.transitions[2].pHolm);
});

test('nicelikler: adlar sabit, 9 basamak özet satır sırasından bağımsız, veri değişince özet değişir', async () => {
  const rows = mk(), q1 = allQuantities(runScoped(rows, FILTERS, { B: 100, seed: 2 }).threshold), q2 = allQuantities(runScoped(shuffle(rows), FILTERS, { B: 100, seed: 2 }).threshold);
  assert.ok('slope.est' in q1 && 'nonlin.chi2' in q1 && 'trans_0_1.p_holm' in q1 && 'model.categorical.aic' in q1 && 'cells.4.p' in q1 && 'boot.inc_0_1.lo' in q1);
  assert.equal(await resultsDigest(q1), await resultsDigest(q2));
  const other = mk(patterns.null, 60, 4); assert.notEqual(await resultsDigest(q1), await resultsDigest(allQuantities(runScoped(other, FILTERS, { B: 100, seed: 2 }).threshold)));
  assert.ok(isPName('slope.p') && isPName('trans_1_2.p_holm') && !isPName('cells.2.p') && !isPName('model.linear.aic'));
  assert.equal(canonicalQuantities({ b: 1.23456789012345, a: null }), '{"a":null,"b":1.23456789}');
});
test('compareQuantities: tolerans, eksik ve null davranışı', () => {
  const e = { 'a.est': 1, 'slope.p': 1e-11, x: null }, ok = compareQuantities(e, { 'a.est': 1 + 5e-7, 'slope.p': 1.00005e-11, x: null });
  assert.ok(ok.ok); assert.equal(ok.compared, 3);
  assert.ok(!compareQuantities(e, { 'a.est': 1 + 5e-5, 'slope.p': 1e-11, x: null }).ok);
  const miss = compareQuantities(e, { 'a.est': 1 }); assert.ok(!miss.ok); assert.ok(miss.rows.find(r => r.name === 'slope.p').missing);
  assert.ok(!compareQuantities({ x: null }, { x: 0.3 }).ok);
});

test('çapraz doğrulama: bağımsız hücre-düzeyi hesap ana motorla aynı (tüm desenler, 62 nicelik)', () => {
  for (const [name, pat] of Object.entries({ null: patterns.null, strong: patterns.strongLinear, step: patterns.step(2), reverse: patterns.reverse, two: patterns.twoJumps, weak: patterns.weakLinear })) {
    const rows = mk(pat, 100, 21), th = analyzeThreshold(rows, { B: 20, seed: 1 }), c = crossCheck(rows, th);
    assert.ok(c.applicable, name); assert.ok(c.ok, name + ' ' + JSON.stringify(c.mismatches.slice(0, 3))); assert.equal(c.compared, 62, name); assert.ok(c.maxRel < 1e-6, name + ' ' + c.maxRel);
  }
});
test('çapraz doğrulama: bozulmuş ana sonuç yakalanır; boş hücre ve tek küme uygulanamaz', () => {
  const rows = mk(), th = analyzeThreshold(rows, { B: 20, seed: 1 }); th.slope = { ...th.slope, se: th.slope.se * 1.01 };
  const c = crossCheck(rows, th); assert.ok(!c.ok); assert.ok(c.mismatches.some(m => m.name === 'slope.se'));
  assert.equal(crossCheck(rows.filter(r => r.defender_count !== 3), analyzeThreshold(rows, { B: 20 })).reason, 'empty_cell');
  const one = rows.filter(r => r.participant_code === 'K001').map(r => ({ ...r })); // 5 hücre dolu ama tek küme
  assert.equal(aggregate(one).G, 1); assert.equal(independentQuantities(one).reason, 'one_cluster');
});

test('senaryo planı: bayrak/RT/yarı/grup çıkarma senaryoları ve değişmeyen kapsam', () => {
  const rows = mk(patterns.strongLinear, 60), flags = { K001: ['düşük çeşitlilik'], K002: ['düşük çeşitlilik', 'aşırı uzun RT'], KX99: ['hep aynı seçenek'] };
  const plan = planScenarios(rows, { participantFlags: flags }), ids = plan.map(p => p.id + ':' + p.param);
  assert.ok(ids.includes('all:null') && ids.includes('no_flagged:2') && ids.includes('flag:low_div') && ids.includes('flag:long_rt') && !ids.includes('flag:straight')); // kapsam dışı katılımcı sayılmaz
  assert.ok(ids.includes('rt_trim:1') && ids.includes('rt_trim:5') && ids.includes('half:first') && ids.includes('out:9') && ids.includes('out:G5') && !ids.some(i => i.startsWith('out:TEST'))); // tek siteli: site çıkarma yok
  const nf = plan.find(p => p.id === 'no_flagged'); assert.equal(nf.rows.length, rows.length - rows.filter(r => r.participant_code === 'K001' || r.participant_code === 'K002').length);
  assert.equal(plan.find(p => p.id === 'all').rows.length, rows.length); // hiçbir kayıt silinmedi
  const none = planScenarios(rows, { participantFlags: {} }); assert.ok(!none.some(p => p.id === 'no_flagged'));
});
test('senaryolar: özet, aynı sonuç türü sayımı, kapsam değişmediyse yeniden hesaplama yok', () => {
  const rows = mk(patterns.strongLinear, 80, 9), plan = planScenarios(rows, { participantFlags: { K001: ['düşük çeşitlilik'] } });
  plan.push({ id: 'out', group: 'grade', param: 99, rows }); // kapsamı değişmeyen senaryo
  const { results, summary } = runScenarios(plan, { B: 100, seed: 3 }), base = results[0];
  assert.equal(base.id, 'all'); assert.equal(base.decisions, rows.length);
  assert.ok(results.at(-1).unchanged); assert.deepEqual(results.at(-1).slope, base.slope);
  const direct = analyzeThreshold(plan.find(p => p.id === 'no_flagged').rows, { B: 100, seed: 3 }), nf = results.find(r => r.id === 'no_flagged');
  assert.equal(nf.slope.est, direct.slope.est); assert.equal(nf.kind, direct.kind);
  assert.equal(summary.sameDirection, summary.usable); assert.equal(summary.sameKind + (summary.usable - summary.sameKind), summary.usable);
  assert.ok(Math.abs(nf.slope.hi - nf.slope.lo - 2 * 1.959963984540054 * nf.slope.se) < 1e-12);
});
test('tohum duyarlılığı: K tohum, aralıklar tutarlı, ilk tohum = temel analiz', () => {
  const rows = mk(patterns.strongLinear, 60), s = seedSensitivity(rows, { B: 200, seed: 10, K: 8 });
  assert.equal(s.seeds.length, 8); const b0 = clusterBootstrap(rows, { B: 200, seed: 10 });
  s.increments.forEach((inc, t) => { assert.equal(inc.base.lo, b0.consecutive[t].ci95Diff[0]); assert.ok(inc.lo.min <= inc.base.lo && inc.base.lo <= inc.lo.max); assert.ok(inc.hi.sd >= 0); });
  assert.equal(s.topIncrementCounts.reduce((a, x) => a + x.runs, 0), 8);
});
test('B ızgarası: artan B, aynı tohum; geçerli tekrar sayıları B kadar ya da altı', () => {
  const g = bGrid(mk(), { seed: 4, grid: [50, 100, 200] }); assert.deepEqual(g.map(x => x.B), [50, 100, 200]); g.forEach(x => { assert.ok(x.valid <= x.B); x.increments.forEach(i => assert.ok(i.width >= 0)); });
});
test('jackknife: her katılımcı bir kez dışarıda; doğrudan yeniden hesapla aynı; güçlü etkide karar türü değişmez', () => {
  const rows = mk(patterns.strongLinear, 40, 6), jk = jackknife(rows);
  assert.equal(jk.G, 40); assert.equal(Object.values(jk.kindCounts).reduce((a, b) => a + b, 0), 40); assert.equal(jk.flips.length, 0);
  const sub = rows.filter(r => r.participant_code !== jk.top[0].code), m = compareModels(sub, { only: ['linear', 'categorical'] });
  assert.ok(Math.abs(jk.top[0].delta - (m.slope.est - jk.full.est)) < 1e-12); assert.ok(jk.min <= jk.full.est && jk.full.est <= jk.max); assert.ok(jk.jackknifeSE > 0);
});
test('bölünmüş-yarı: belirleyici, yarılar eşit büyüklükte, tutarlılık sayıları ≤ geçerli', () => {
  const rows = mk(patterns.strongLinear, 40, 8), a = splitHalf(rows, { M: 20, seed: 3 }), b = splitHalf(rows, { M: 20, seed: 3 });
  assert.deepEqual(a, b); assert.equal(a.half, 20); const s = a.summary; assert.equal(s.valid, 20); assert.ok(s.sameSign <= 20 && s.sameKind <= 20);
  assert.equal(s.bothSignificant + s.neitherSignificant + s.oneSignificant, 20); assert.equal(splitHalf(mk(patterns.null, 3), { M: 5 }).summary, null);
});

test('girdi CSV: gidiş-dönüş aynı satırlar; kaçışlı kodlar', () => {
  const rows = [{ participant_code: 'K,1', defender_count: 2, public_defend: 1 }, { participant_code: 'K"2', defender_count: 0, public_defend: 0 }];
  assert.deepEqual(parseInputCsv(inputCsv(rows)), rows); assert.throws(() => parseInputCsv('a,b\n1,2\n'), /missing_columns/);
});
test('tekrarlanabilirlik kontrolleri: hepsi geçer; depolanan sonuç bozulursa "replay" başarısız olur', () => {
  const rows = mk(), set = { B: 100, seed: 5 }, base = allQuantities(runScoped(rows, FILTERS, set).threshold), r = reproChecks(rows, FILTERS, set, { stored: base });
  assert.deepEqual(r.checks.map(c => c.id), ['replay', 'rerun', 'order', 'columns', 'csv', 'seed']);
  r.checks.forEach(c => assert.equal(c.ok, true, c.id)); assert.equal(r.checks.find(c => c.id === 'rerun').maxRel, 0); assert.ok(r.checks.find(c => c.id === 'seed').bootstrapChanged);
  const bad = reproChecks(rows, FILTERS, set, { stored: { ...base, 'slope.est': base['slope.est'] * 1.001 } }); assert.equal(bad.checks[0].ok, false); assert.equal(bad.checks[0].worst, 'slope.est');
  assert.equal(reproChecks(rows, FILTERS, set).checks[0].ok, null); // karşılaştırılacak depolanmış sonuç yok
});
test('runRepro: tüm aşamalar ve ilerleme; kapsam filtreleri uygulanır', () => {
  const rows = mk(patterns.strongLinear, 40, 2), seen = new Set(), out = runRepro({ rows, filters: { ...FILTERS, grade: [9, 10] }, settings: { B: 50, seed: 1 }, participantFlags: {} }, { onStage: n => seen.add(n) });
  assert.deepEqual([...seen], ['checks', 'crosscheck', 'seeds', 'bgrid', 'scenarios', 'jackknife', 'split']);
  assert.equal(out.scope.decisions, rows.filter(r => [9, 10].includes(r.grade)).length); assert.ok(out.crosscheck.ok); assert.ok(out.checks.every(c => c.ok !== false)); assert.equal(out.scenarios.results[0].decisions, out.scope.decisions);
});

test('zip: CRC-32 bilinen vektör; yazılan zip okunur; Python zipfile da kabul eder', async () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const files = [{ name: 'a.txt', data: 'merhaba ğüşiöç' }, { name: 'dir/b.csv', data: new Uint8Array([0, 1, 2, 255]) }, { name: 'boş', data: '' }], z = await unzip(zipStore(files));
  assert.deepEqual(z.names, ['a.txt', 'dir/b.csv', 'boş']); assert.equal(await z.readText('a.txt'), 'merhaba ğüşiöç'); assert.deepEqual([...await z.read('dir/b.csv')], [0, 1, 2, 255]);
  if (HAVE_PY) { const f = path.join(os.tmpdir(), 'nx-zip-' + process.pid + '.zip'); fs.writeFileSync(f, zipStore(files));
    const r = spawnSync('python3', ['-I', '-c', 'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip());print(z.read("a.txt").decode())', f], { encoding: 'utf8' }); fs.unlinkSync(f);
    assert.equal(r.stdout.split('\n')[0], 'None'); assert.equal(r.stdout.split('\n')[1], 'merhaba ğüşiöç'); }
});

async function pkgFor(rows, set = { B: 100, seed: 5 }, filters = FILTERS) {
  const scoped = runScoped(rows, filters, set), integrity = runIntegrity(rows, {}), manifest = await buildManifest(rows, { dataVersion: 't', dataOrigin: 'prepared_demo', analysisCodeVersion: 'x' });
  return { pkg: await buildPackage({ dataset: { name: 't.csv', rows, testMode: true, channel: 'prepared_demo' }, manifest, integrity, scoped, settings: set, filters, scopedRows: rows }), scoped, manifest, integrity };
}
test('paket: dosyalar, beklenen sonuçlar, tarif; tarif karşılaştırma (aynı veri/ayar ve farklı tohum)', async () => {
  const rows = mk(), { pkg, scoped, manifest, integrity } = await pkgFor(rows);
  assert.deepEqual(pkg.files.map(f => f.name), ['README.md', 'analysis_input.csv', 'expected_results.json', 'expected_quantities.csv', 'expected_meta.csv', 'recipe.json', 'verify_threshold.py', 'verify_threshold.R', 'expected_glmm.json', 'glmm_lme4.R']);
  assert.equal(pkg.expected.quantities['slope.est'], scoped.threshold.slope.est); assert.equal(pkg.recipe.dataset.sha256, manifest.sha256); assert.equal(pkg.recipe.verification.input_csv_sha256, pkg.expected.input_csv_sha256);
  assert.match(pkg.files.find(f => f.name === 'verify_threshold.R').text, /SENTETİK test verisiyle/); assert.match(pkg.files.find(f => f.name === 'README.md').text, /Neither run verifies YOUR data/);
  const cur = pkg.recipe, same = compareRecipe(parseRecipe(JSON.stringify(cur)), cur); assert.ok(same.sameData && same.sameSettings && same.sameFilters && same.sameCode && same.sameDigest && same.quantities.ok);
  const other = await buildRecipe({ dataset: { name: 't', rows, testMode: true }, manifest, integrity, scoped: runScoped(rows, FILTERS, { B: 100, seed: 6 }), settings: { B: 100, seed: 6 }, filters: FILTERS });
  const d = compareRecipe(cur, other); assert.ok(d.sameData && !d.sameSettings && !d.sameDigest && !d.quantities.ok); assert.ok(d.quantities.mismatches.every(m => m.name.startsWith('boot.')));
  assert.throws(() => parseRecipe('{'), /parse/); assert.throws(() => parseRecipe('{"format":"x"}'), /format/); assert.throws(() => parseRecipe(JSON.stringify({ format: 'dkk-nexus-recipe/1' })), /no_results/);
});
test('Python doğrulama betiği: paketle birlikte gerçekten çalışır (62/62), rapor değerlendirilir; bozulmuş girdi/rapor yakalanır', { skip: !HAVE_PY && 'python3+numpy+scipy yok' }, async () => {
  const { pkg } = await pkgFor(mk(patterns.step(2), 60, 13)), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-pkg-'));
  for (const f of pkg.files) fs.writeFileSync(path.join(dir, f.name), f.text);
  const run = () => spawnSync('python3', ['-I', path.join(dir, 'verify_threshold.py')], { encoding: 'utf8', cwd: dir }), r = run();
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /GEÇTİ: 62\/62/);
  const report = JSON.parse(fs.readFileSync(path.join(dir, 'verification_report.json'), 'utf8')), ev = evaluateReport(parseReport(JSON.stringify(report)), pkg.expected);
  assert.equal(ev.status, 'pass'); assert.ok(ev.bound && ev.inputBound && ev.consistent); assert.equal(ev.compared, 62); assert.equal(ev.tool, 'python'); assert.equal(ev.missing.length, 0);
  // raporu kurcala: bir gerçek değeri değiştir, "pass" beyanı aynı kalsın → uygulama kendi hesabıyla yakalar
  const forged = structuredClone(report); forged.results.find(x => x.name === 'slope.est').actual *= 1.01; const ev2 = evaluateReport(forged, pkg.expected);
  assert.equal(ev2.status, 'fail'); assert.ok(ev2.claimedPass && !ev2.recomputedPass && !ev2.consistent); assert.deepEqual(ev2.mismatches, ['slope.est']);
  const other = structuredClone(report); other.results_digest = 'x'.repeat(64); assert.equal(evaluateReport(other, pkg.expected).status, 'unbound');
  assert.throws(() => parseReport('{"format":"x"}'), /format/); assert.throws(() => parseReport('x'), /parse/);
  // girdi dosyası bozulursa betik başarısız olur (SHA-256 + değerler)
  const csv = path.join(dir, 'analysis_input.csv'); fs.writeFileSync(csv, fs.readFileSync(csv, 'utf8').replace(/,1\n/, ',0\n'));
  const bad = run(); assert.equal(bad.status, 1); assert.match(bad.stdout, /BAŞARISIZ/); assert.match(bad.stdout, /FAIL input_csv_sha256/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('runRepro uç durumlar: boş hücre, tek katılımcı, ayrışma, ek sütunsuz veri — hata fırlatmaz ve durumu açıkça bildirir', () => {
  const set = { B: 30, seed: 1 }, go = rows => runRepro({ rows, filters: FILTERS, settings: set, participantFlags: {} });
  const empty = go(mk(patterns.strongLinear, 40, 2).filter(r => r.defender_count !== 3));
  assert.ok(empty.insufficient); assert.equal(empty.seeds, null); assert.equal(empty.scenarios, null); assert.equal(empty.jackknife, null); assert.equal(empty.crosscheck.applicable, false); assert.ok(empty.checks.length === 6 && empty.checks.every(c => c.ok !== false));
  const one = go(mk(patterns.strongLinear, 1, 2)); assert.equal(one.jackknife.skipped, true); assert.equal(one.crosscheck.reason, 'one_cluster'); assert.deepEqual(one.errors, {});
  const sep = go(mk(patterns.strongLinear, 40, 2).map(r => ({ ...r, public_defend: 1 }))); assert.ok(sep.degenerate); assert.deepEqual(sep.errors, {});
  const bare = go(mk(patterns.strongLinear, 40, 2).map(r => ({ participant_code: r.participant_code, defender_count: r.defender_count, public_defend: r.public_defend })));
  assert.equal(bare.scenarios.results.length, 1); assert.equal(bare.scenarios.summary.usable, 0); assert.deepEqual(bare.errors, {});
});
