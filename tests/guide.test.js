// Kullanım Kılavuzu içerik denetimi: TR/EN eşliği, şema ile veri sözlüğü, ekran görüntüsü işaretleri, yönlendirmeler,
// arama işlevi ve proje kurallarına aykırı ifadelerin bulunmaması.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as TR from '../src/modules/guide/content-tr.js';
import * as EN from '../src/modules/guide/content-en.js';
import { SHOTS } from '../src/modules/guide/shots.js';
import { ROUTES, searchIndex, search, fold, blockText } from '../src/modules/guide/view.js';
import { FIELDS } from '../src/core/io/schema.js';
import { MODULES } from '../src/app/modules.js';

const shape = C => C.SECTIONS.map(s => [s.id, s.group, s.icon, s.blocks.map(b => b.t + (b.id ? '#' + b.id : '') + (b.items ? ':' + b.items.length : '') + (b.marks ? ':m' + b.marks.length : '') + (b.src ? ':' + b.src : '')).join(',')]);

test('TR ve EN kılavuz aynı yapıda (bölüm, sıra, blok türü, madde sayısı, görsel ve işaret sayısı)', () => {
  assert.deepEqual(shape(EN), shape(TR));
  assert.deepEqual(Object.keys(EN.GROUPS), Object.keys(TR.GROUPS));
  assert.deepEqual(EN.PATHS.map(p => [p.id, p.to]), TR.PATHS.map(p => [p.id, p.to]));
});

test('bölüm grupları tanımlı; her bölümde açıklama ve içerik var', () => {
  for (const C of [TR, EN]) for (const s of C.SECTIONS) { assert.ok(C.GROUPS[s.group], s.id); assert.ok(s.desc && s.blocks.length >= 1, s.id); }
  assert.equal(TR.SECTIONS.length, 15);
});

test('veri sözlüğü kaynak şemadaki her sütunu açıklar (TR ve EN)', () => {
  for (const C of [TR, EN]) {
    const dict = C.SECTIONS.flatMap(s => s.blocks).find(b => b.t === 'dict');
    assert.ok(dict); assert.deepEqual(Object.keys(dict.fields).sort(), FIELDS.map(f => f.key).sort());
    for (const [k, v] of Object.entries(dict.fields)) for (const f of ['name', 'type', 'values', 'example', 'used']) assert.ok(String(v[f] ?? '').trim(), k + '.' + f);
  }
});

test('ekran görüntüleri: dosya var, boyut küçük, her numaralı açıklamanın konumu var', () => {
  for (const [lang, C] of [['tr', TR], ['en', EN]]) for (const b of C.SECTIONS.flatMap(s => s.blocks).filter(b => b.t === 'fig')) {
    const m = SHOTS[lang][b.src]; assert.ok(m, lang + '/' + b.src);
    const file = `assets/guide/${m.lang || lang}/${b.src}.webp`; assert.ok(fs.existsSync(file), file);
    assert.ok(fs.statSync(file).size < 120 * 1024, file + ' 120 KB altında olmalı');
    assert.equal(m.marks.length, b.marks.length, lang + '/' + b.src + ' işaret sayısı');
    for (const pt of m.marks) { assert.ok(pt, lang + '/' + b.src + ' konumu eksik'); assert.ok(pt[0] >= 0 && pt[0] <= 100 && pt[1] >= 0 && pt[1] <= 100); }
  }
});

test('modül bağlantıları gerçekten var olan sayfalara gider', () => {
  const routes = new Set(MODULES.map(m => m.href || '#/' + m.route));
  for (const r of Object.values(ROUTES)) assert.ok(routes.has(r) || r === '#/', r);
  const secIds = new Set(TR.SECTIONS.map(s => s.id));
  for (const C of [TR, EN]) for (const b of C.SECTIONS.flatMap(s => s.blocks)) {
    for (const it of b.t === 'steps' ? b.items : []) if (it.go) assert.ok(routes.has(it.go) || it.go === '#/' || (it.go.startsWith('#/guide/') && secIds.has(it.go.split('/')[2])), it.go);
    for (const [href] of b.t === 'go' ? b.items : []) assert.ok(routes.has(href) || (href.startsWith('#/guide/') && secIds.has(href.split('/')[2])), href);
  }
  for (const m of MODULES.filter(m => m.route && m.id !== 'guide')) assert.ok(secIds.has(m.id), 'modülün kılavuz bölümü yok: ' + m.id);
});

test('kabul ölçütleri: en az 29 kavram, en az 25 SSS, 14 adımlık hızlı başlangıç', () => {
  for (const C of [TR, EN]) {
    const blocks = C.SECTIONS.flatMap(s => s.blocks);
    assert.ok(blocks.find(b => b.t === 'glossary').items.length >= 29);
    const faq = C.SECTIONS.find(s => s.id === 'faq').blocks.filter(b => b.t === 'qa').reduce((a, b) => a + b.items.length, 0); assert.ok(faq >= 25, String(faq));
    assert.equal(C.SECTIONS.find(s => s.id === 'start').blocks.find(b => b.t === 'steps').items.length, 14);
  }
});

test('proje kurallarına aykırı ifade yok; sınırlılıklar yazılı', () => {
  const all = C => C.SECTIONS.map(s => s.title + ' ' + s.desc + ' ' + s.blocks.map(blockText).join(' ')).join(' ');
  const tr = all(TR), en = all(EN);
  for (const bad of [/dünyada ilk/i, /türkiye.?de tek/i, /R ile doğrulandı/i]) assert.ok(!bad.test(tr), String(bad));
  for (const bad of [/world.?s first/i, /only one in t[uü]rk/i]) assert.ok(!bad.test(en), String(bad));
  for (const must of ['test modunda', 'yalnızca sentetik test verisinde', 'tek başına doğrulamaz', 'onaylamakla aynı şey değildir', 'bilişsel çatışma', 'psikolojik teşhis', 'gerçek öğrencilerin', 'garanti edilmez']) assert.ok(tr.includes(must), must);
  for (const must of ['test mode', 'only on synthetic test data', 'does **not by itself verify**'.replace(/\*\*/g, ''), 'not the same as approving of bullying', 'cognitive conflict', 'psychological diagnosis', 'not guaranteed']) assert.ok(en.includes(must), must);
});

test('arama: Türkçe harflere duyarsız, çok sözcüklü, en iyi eşleşme başta', () => {
  assert.equal(fold('Çığ ŞÜÖ İı'), 'cig suo ii');
  const idx = searchIndex(TR.SECTIONS);
  const r = search(idx, 'p-degeri'); assert.ok(r.length >= 3); assert.ok(r.every(e => e.f.includes('p-degeri')));
  assert.ok(search(idx, 'watts strogatz').some(e => e.sec.id === 'dynamics'));
  assert.equal(search(idx, 'x').length, 0);
  assert.ok(search(searchIndex(EN.SECTIONS), 'odds ratio')[0]);
});
