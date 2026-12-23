import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('Panel yedeği: yetki, sürüm, uzun kayıt, onay ve deney sekmelerinin korunması', () => {
  const rows = [];
  const sheet = {
    getLastRow: () => rows.length,
    getRange(at, col, n) {
      if (at === 'A1' || at === 'A2') return {getValue: () => rows[Number(at[1])-1][0]};
      return {
        setValues: values => rows.splice(at-1,n,...values),
        getValues: () => rows.slice(at-1,at-1+n),
        clearContent: () => rows.splice(at-1,n)
      };
    }
  };
  const ss = {
    getSheetByName(name) { assert.equal(name,'PanelYedekV1'); return rows.length ? sheet : null; },
    insertSheet(name) { assert.equal(name,'PanelYedekV1'); return sheet; }
  };
  const ctx = {SpreadsheetApp:{flush(){}},Utilities:{getUuid:()=> 'v1'}};
  vm.runInNewContext(readFileSync('apps-script/Code.gs','utf8'),ctx);
  const call = params => ctx.panelSnapshot({key:'test',version:'', ...params},{getProperty:()=> 'test'},ss);
  const data = '=1+1'.repeat(20000);
  assert.equal(call({action:'panel_save',data,key:'wrong'}).ok,false);
  assert.equal(rows.length,0);
  assert.equal(call({action:'panel_save',data}).version,'v1');
  assert.ok(rows.slice(2).every(([v])=>v.startsWith(':')));
  assert.equal(call({action:'panel_read'}).data,data);
  assert.equal(call({action:'panel_read',key:''}).ok,false);
  assert.equal(call({action:'panel_clear',confirm:true}).ok,false);
  assert.equal(call({action:'panel_clear',version:'v1'}).ok,false);
  assert.equal(call({action:'panel_read'}).data,data);
  assert.equal(call({action:'panel_clear',version:'v1',confirm:true}).ok,true);
  assert.equal(call({action:'panel_read'}).data,'');
});
