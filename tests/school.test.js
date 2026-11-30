import test from 'node:test';
import assert from 'node:assert/strict';
import { STRATEGIES, NOTHING, TALLY_IDS, SUPPORTIVE_IDS, SCENARIOS, RED_LINES, AVOID, HELPLINES, HELPLINES_CHECKED, emptyTally, tallyTotal, bump, tallyShares, supportiveShare, predictionGap, orderedSteps, defaultPlan, planText, buildSchoolExport, scenarioById, strategyById } from '../src/core/school/content.js';
import { classConfig, normalizeParams, runClass, repeatRuns, sweepSeeds, describeRun, THRESHOLDS, CLASS_N, MAX_SEEDS } from '../src/core/school/model.js';

const LANGS = ['tr', 'en'];
const allText = () => JSON.stringify([STRATEGIES, SCENARIOS, RED_LINES, AVOID, HELPLINES]);

test('içerik: her strateji ve senaryo TR ve EN alanlarını doldurur; kimlikler benzersiz', () => {
  assert.equal(new Set(STRATEGIES.map(s => s.id)).size, STRATEGIES.length);
  assert.equal(new Set(SCENARIOS.map(s => s.id)).size, SCENARIOS.length);
  for (const s of STRATEGIES) for (const L of LANGS) for (const k of ['short', 'name', 'what', 'when', 'care']) assert.ok(String(s[L][k]).trim().length > (['name', 'short'].includes(k) ? 3 : 8), `${s.id}.${L}.${k}`);
  for (const s of SCENARIOS) for (const L of LANGS) { for (const k of ['title', 'story', 'twist']) assert.ok(s[L][k].trim().length > (k === 'title' ? 4 : 8), `${s.id}.${L}.${k}`); assert.ok(s[L].watch.length >= 2); assert.equal(s[L].watch.length, s.tr.watch.length, 'TR/EN dikkat sayısı eşit'); }
  for (const r of [...RED_LINES, ...AVOID]) for (const L of LANGS) assert.ok(r[L].trim().length > 8);
  assert.ok(SCENARIOS.length >= 6);
});

test('içerik: senaryo odak adımları var olan stratejilerdir ve tekrar etmez; kırmızı çizgi senaryosu bayraklıdır', () => {
  const ids = new Set(STRATEGIES.map(s => s.id));
  for (const s of SCENARIOS) { assert.ok(s.focus.length >= 3 && s.focus.every(f => ids.has(f)), s.id); assert.equal(new Set(s.focus).size, s.focus.length); }
  assert.ok(SCENARIOS.some(s => s.redline), 'en az bir kırmızı çizgi senaryosu');
  assert.ok(SCENARIOS.filter(s => s.redline).every(s => s.focus[0] === 'report_adult'), 'kırmızı çizgide ilk öneri yetişkin');
});

test('içerik: kurgusaldır — gerçek kişi/kimlik izi yok (yalnızca "Kişi A–F"), bağlantı/kullanıcı adı/telefon yok', () => {
  for (const s of SCENARIOS) {
    for (const L of LANGS) {
      const txt = [s[L].title, s[L].story, ...s[L].watch, s[L].twist].join(' ');
      assert.ok(!/https?:|www\.|@\w|\d{3,}/.test(txt), `${s.id}.${L} bağlantı/kullanıcı adı/sayı`);
      const labels = txt.match(/(Person|Kişi) [A-Z]\b/g) || []; assert.ok(labels.every(x => /[A-F]$/.test(x)), `${s.id}.${L} etiketler A–F`);
    }
    assert.ok(/Kişi [A-F]/.test(s.tr.story) && /Person [A-F]/.test(s.en.story), s.id + ' kurgusal etiket');
  }
});

test('içerik: bireysel etiketleme/risk puanı alanı yok; "zorba/kurban" gibi kişi etiketleri kullanılmaz', () => {
  const keys = new Set(); (function walk(o) { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { keys.add(k); walk(v); } })([STRATEGIES, SCENARIOS, RED_LINES, AVOID, HELPLINES]);
  for (const bad of ['risk', 'score', 'puan', 'label', 'etiket', 'student', 'ogrenci', 'name_of', 'participant']) assert.ok(![...keys].some(k => k.toLowerCase().includes(bad)), 'alan adı: ' + bad);
  const txt = allText().toLowerCase();
  for (const w of ['zorba ', 'kurban', 'mağdur', 'bully ', 'victim', 'perpetrator', 'risk puan', 'risk score']) assert.ok(!txt.includes(w), 'yasak etiket: ' + w);
});

test('içerik: yardım hatları kaynaklıdır, tarih biçimi geçerlidir; yalnızca doğrulanmış numaralar', () => {
  assert.match(HELPLINES_CHECKED, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(HELPLINES.map(h => h.number).sort(), ['112', '141', '155', '156', '183']);
  for (const h of HELPLINES) { assert.ok(h.source.length > 5, h.id + ' kaynak'); for (const L of LANGS) assert.ok(h[L].length > 8); }
});

test('sınıf nabzı: boş sayım, artırma/azaltma, alt/üst sınır, bilinmeyen seçenek hatası, girdiyi değiştirmez', () => {
  const c0 = emptyTally(); assert.equal(tallyTotal(c0), 0); assert.equal(tallyShares(c0), null); assert.equal(supportiveShare(c0), null);
  assert.deepEqual(Object.keys(c0), TALLY_IDS); assert.equal(TALLY_IDS.at(-1), NOTHING.id);
  const c1 = bump(c0, 'private'); assert.equal(c0.private, 0, 'girdi değişmez'); assert.equal(c1.private, 1);
  assert.equal(bump(c0, 'private', -1).private, 0, 'negatif olmaz'); assert.equal(bump(c1, 'private', 5).private, 6);
  assert.throws(() => bump(c0, 'zorba'), /Bilinmeyen/); assert.throws(() => bump(c0, 'private', 0.5), /tam sayı/);
  assert.equal(bump({ private: 10000 }, 'private', 1).private, 10000, 'üst sınır');
});

test('sınıf nabzı: payların toplamı 1; destekleyici pay elle hesapla aynı; tahmin farkı yalnızca iki sayıdan türer', () => {
  let c = emptyTally(); c = bump(c, 'no_amplify', 6); c = bump(c, 'private', 4); c = bump(c, 'report_adult', 3); c = bump(c, 'public_support', 2); c = bump(c, 'nothing', 5);
  assert.equal(tallyTotal(c), 20); const sh = tallyShares(c); assert.ok(Math.abs(Object.values(sh).reduce((a, v) => a + v, 0) - 1) < 1e-12);
  assert.equal(supportiveShare(c), (4 + 3 + 2) / 20, 'no_amplify ve nothing dışarıda');
  const g = predictionGap(70, c); assert.equal(g.actual, 45); assert.equal(g.gap, 25); assert.equal(g.n, 20);
  assert.equal(predictionGap(null, c), null); assert.equal(predictionGap(50, emptyTally()), null); assert.equal(predictionGap(NaN, c), null);
  assert.ok(!SUPPORTIVE_IDS.includes('no_amplify') && !SUPPORTIVE_IDS.includes('nothing') && SUPPORTIVE_IDS.includes('report_adult'));
});

test('plan: adımlar her zaman strateji sırasındadır; tekrar/bilinmeyenler elenir; varsayılan plan büyütmeme + ilk 3 odak', () => {
  assert.deepEqual(orderedSteps(['public_support', 'report_adult', 'no_amplify', 'xx', 'report_adult']), ['no_amplify', 'report_adult', 'public_support']);
  for (const s of SCENARIOS) { const p = defaultPlan(s.id); assert.ok(p.includes('no_amplify')); assert.ok(s.focus.slice(0, 3).every(f => p.includes(f))); assert.deepEqual(p, orderedSteps(p)); }
  assert.deepEqual(defaultPlan('yok'), []);
});

test('plan metni: güvenlik önce, kırmızı çizgiler ve hatlar var; kişisel alan boş çizgi; TR/EN; kişi verisi yok', () => {
  for (const L of LANGS) {
    const txt = planText('blackmail_secret', defaultPlan('blackmail_secret'), L);
    assert.ok(txt.indexOf(L === 'tr' ? 'Önce güvenlik' : 'Safety first') < txt.indexOf(L === 'tr' ? 'Planım' : 'My plan'), 'güvenlik plandan önce');
    for (const r of RED_LINES) assert.ok(txt.includes(r[L])); for (const h of HELPLINES) assert.ok(txt.includes(h.number + ':'));
    assert.ok(txt.includes('______'), 'elle doldurulacak boşluk'); assert.ok(!/https?:/.test(txt));
    assert.ok(txt.includes(strategyById('report_adult')[L].name));
  }
  assert.throws(() => planText('yok', [], 'tr'), /Bilinmeyen/);
});

test('dışa aktarma: yalnızca toplamlar; araştırma verisi değil; kod/ham satır alanı yok; bilinmeyen/boş senaryolar çıkmaz', () => {
  const tallies = { rumor_story: bump(bump(emptyTally(), 'private', 3), 'nothing', 1), fake_account: emptyTally() };
  const ex = buildSchoolExport({ tallies, predictions: { rumor_story: 80 }, plans: { leaked_chat: ['report_adult', 'no_amplify'] }, lang: 'tr', now: new Date('2026-11-30T10:00:00Z') });
  assert.equal(ex.format, 'dkk-nexus-school/1'); assert.equal(ex.not_research_data, true); assert.match(ex.notice, /araştırma verisi değildir/i);
  assert.deepEqual(ex.activity.map(a => a.scenario_id).sort(), ['leaked_chat', 'rumor_story']);
  const r = ex.activity.find(a => a.scenario_id === 'rumor_story'); assert.equal(r.n, 4); assert.equal(r.supportive_share, 0.75); assert.equal(r.prediction_gap.gap, 5);
  const l = ex.activity.find(a => a.scenario_id === 'leaked_chat'); assert.deepEqual(l.plan_steps, ['no_amplify', 'report_adult']); assert.equal(l.n, 0);
  const txt = JSON.stringify(ex); assert.ok(!/"(rows|participant_code|decision|dataset|sha256)"/.test(txt));
  assert.equal(ex.generated_at, '2026-11-30T10:00:00.000Z');
  // araştırma veri yükleyicisinin "satır" biçimi (rows/participants) yok → veri seti olarak okunamaz
  assert.ok(!('rows' in ex) && !('participants' in ex) && !('data' in ex));
});

test('model: parametre doğrulama (sınır, bilinmeyen değerler varsayılana düşer) ve yapılandırma motorla uyumlu', () => {
  assert.deepEqual(normalizeParams({}), { seeds: 2, threshold: 'mid', visibility: 'close', seed: 7 });
  assert.equal(normalizeParams({ seeds: -3 }).seeds, 0); assert.equal(normalizeParams({ seeds: 99 }).seeds, MAX_SEEDS); assert.equal(normalizeParams({ threshold: 'x', visibility: 'y' }).threshold, 'mid');
  const cfg = classConfig({ seeds: 3, threshold: 'high', visibility: 'groups' }); assert.equal(cfg.n, CLASS_N); assert.equal(cfg.seeds.count, 3); assert.equal(cfg.agents.thresholdMean, THRESHOLDS.high.mean); assert.equal(cfg.network.type, 'clustered');
  assert.equal(cfg.parameterSource.kind, 'assumed', 'ampirik kalibrasyon yok');
});

test('model: eşik yayılımı dardır (ort − 3,5·sd > 0) ⇒ başlangıç destekçisi olmadan kendiliğinden yayılma olmaz', () => {
  for (const [k, v] of Object.entries(THRESHOLDS)) assert.ok(v.mean - 3.5 * v.sd > 0, k);
  for (const vis of ['wide', 'close', 'groups']) for (const th of ['high', 'mid', 'low']) {
    const r = repeatRuns({ seeds: 0, threshold: th, visibility: vis }, 40); assert.equal(r.reached, 0, `${vis}/${th}`);
    const one = runClass({ seeds: 0, threshold: th, visibility: vis }); assert.equal(describeRun(one).final, 0);
  }
});

test('model: belirlenimci; başlangıç destekçisi sayısı arttıkça (aynı ağ ve eşikler) ulaşma oranı azalmaz; eşik düştükçe artar', () => {
  const a = describeRun(runClass({ seeds: 2, threshold: 'mid', visibility: 'close' })), b = describeRun(runClass({ seeds: 2, threshold: 'mid', visibility: 'close' })); assert.deepEqual(a, b);
  assert.equal(a.initial, 2); assert.equal(a.counts.length, a.steps + 1); assert.ok(a.counts.every((v, i, arr) => i === 0 || v >= arr[i - 1]), 'geri dönüş yok (reversion 0)');
  for (const vis of ['wide', 'close', 'groups']) {
    const rates = sweepSeeds({ threshold: 'mid', visibility: vis }, { reps: 80 }).map(x => x.rate);
    for (let i = 1; i < rates.length; i++) assert.ok(rates[i] >= rates[i - 1] - 0.12, `${vis}: ${rates.join(',')} (monotonluğa MC gürültüsü payı)`);
    assert.ok(rates.at(-1) > rates[0] + 0.5, `${vis}: 8 destekçi 0'dan belirgin fazla`);
  }
  const r = th => repeatRuns({ seeds: 3, threshold: th, visibility: 'close' }, 100).rate; assert.ok(r('low') >= r('mid') && r('mid') >= r('high') && r('low') > r('high'));
});

test('model: sweep ve tekrarlı çalıştırma aynı tohumda aynı; sonuçlar sayı ve oran olarak tutarlı', () => {
  const s1 = sweepSeeds({ threshold: 'mid', visibility: 'close' }, { reps: 50 }), s2 = sweepSeeds({ threshold: 'mid', visibility: 'close' }, { reps: 50 }); assert.deepEqual(s1, s2);
  assert.equal(s1.length, MAX_SEEDS + 1); for (const x of s1) { assert.equal(x.reps, 50); assert.equal(x.rate, x.reached / 50); }
});
