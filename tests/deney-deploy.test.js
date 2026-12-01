// Deney yayın kopyası: önizleme (kayıt gönderilmez) ve gerçek kayıt (yalnızca araştırma ekibinin Google Sheets adresi).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { liveExperiment, previewExperiment, SHEETS_URL_RE } from '../tools/build-site.mjs';
const src = fs.readFileSync(new URL('../deney/index.html', import.meta.url), 'utf8');
const URL_OK = 'https://script.google.com/macros/s/TESTONLY_notarealdeployment_1234567890/exec';
test('gerçek kayıt kopyası: yalnızca uç noktalar değişir, mock ve Supabase kalmaz', () => {
  const out = liveExperiment(src, URL_OK);
  assert.ok(out.includes(`const SHEETS_ENDPOINT="${URL_OK}"`));
  assert.ok(out.includes('const SUPABASE_URL="";') && !out.includes('127.0.0.1') && !out.includes('data-preview="test"'));
  assert.ok(out.includes('<meta name="dkk-deney-mode" content="live">'));
  const strip = h => h.replace(/const (SHEETS_ENDPOINT|SUPABASE_URL|SUPABASE_KEY)=[^\n]*/g, '').replace('<meta name="dkk-deney-mode" content="live">\n', '');
  assert.equal(strip(out), strip(src), 'senaryolar, akış ve test modu kodu değişmemeli');
});
test('gerçek kayıt kopyası: Apps Script /exec dışındaki adresler reddedilir', () => {
  for (const bad of ['http://script.google.com/macros/s/TESTONLY_notarealdeployment_12/exec', 'https://evil.example/exec', 'https://script.google.com/macros/s/x/exec', URL_OK.replace('/exec', '/dev')]) {
    assert.equal(SHEETS_URL_RE.test(bad), false, bad); assert.throws(() => liveExperiment(src, bad));
  }
});
test('önizleme kopyası değişmedi: test bandı var, sunucu adresi yok', () => {
  const out = previewExperiment(src);
  assert.ok(out.includes('data-preview="test"') && out.includes('const SHEETS_ENDPOINT="";') && !out.includes('dkk-deney-mode'));
});
