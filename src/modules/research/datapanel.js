// "Veri ve eşleme" paneli: dosya/sayfa bilgisi, otomatik + elle sütun eşleme, karar değeri eşleme, doğrulama özeti,
// ayrı tutulan kayıtlar (silinmez), ham önizleme. Tüm metin textContent ile eklenir.
import { h } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { int } from '../../ui/format.js';
import { t, getLang } from '../../app/i18n.js';
import { FIELDS } from '../../core/io/schema.js';
import { DECISIONS } from '../../core/integrity/quality.js';
import { download } from '../../ui/dom.js';
import { S } from './state.js';

const REASONS_EN = [
  [/^katılımcı kodu boş/, 'participant code is empty'], [/^senaryo kodu boş/, 'scenario code is empty'], [/^defender_count/, 'defender_count is not an integer from 0 to 4'],
  [/^public_defend\/decision türetilemedi.*/, 'public_defend/decision could not be derived (not 0/1)'], [/^bilinmeyen karar değeri: (.*)$/, 'unknown decision value: $1'],
  [/^decision ile public_defend tutarsız/, 'decision and public_defend disagree'], [/^sınıf 9–12 dışında/, 'grade is outside 9–12'], [/^cihaz sınıfı geçersiz/, 'invalid device class'],
  [/^sıra numarası geçersiz/, 'invalid order number'], [/^karar süresi geçersiz/, 'invalid decision time'], [/^peer_total 4 değil/, 'peer_total is not 4'],
  [/^yinelenen katılımcı×senaryo \(ilk: satır (\d+)\)/, 'duplicate participant × scenario (first seen in row $1)'],
];
export const reasonText = r => (getLang() === 'tr' ? r : (REASONS_EN.find(([re]) => re.test(r)) ? r.replace(...REASONS_EN.find(([re]) => re.test(r))) : r));
export const fieldReq = f => (f.key === 'decision' || f.key === 'public_defend' ? 'either' : f.required ? 'required' : 'optional');

// Eşlemede tanınmayan karar değerleri (normalize edilmiş) ve sayıları
export function unknownDecisionValues(res) {
  const m = new Map(); if (!res) return [];
  for (const r of res.rows) if (r.decision !== undefined && !DECISIONS.includes(r.decision)) m.set(r.decision, (m.get(r.decision) || 0) + 1);
  return [...m].map(([value, n]) => ({ value, n })).sort((a, b) => b.n - a.n).slice(0, 12);
}
export function invalidCsv(res) {
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  return ['row,participant_code,scenario_id,reasons', ...res.invalid.map(x => [x.row, q(res.rows[x.index].participant_code), q(res.rows[x.index].scenario_id), q(x.reasons.join(' | '))].join(','))].join('\n') + '\n';
}

export function dataPanel(ctl, { open }) {
  const file = S.file, res = S.res; if (!file) return h('div');
  const sh = file.sheets[S.sheet], st = res?.stats;
  const det = h('details', { class: 'card dp', open: open || undefined, onToggle: e => { S.dpOpen = e.currentTarget.open; } });
  const mapSel = f => {
    const sel = h('select', { 'data-fid': 'map-' + f.key, 'aria-label': t('res.field.' + f.key), onChange: e => ctl.setMap(f.key, e.target.value === '' ? null : +e.target.value) },
      h('option', { value: '' }, t('res.dp.none')), ...sh.headers.map((hd, i) => h('option', { value: i, selected: S.mapping[f.key] === i }, String(hd || '(' + (i + 1) + ')'))));
    return sel;
  };
  const mapRows = FIELDS.map(f => {
    const req = fieldReq(f), missing = S.mapping[f.key] === undefined, conf = S.conf[f.key];
    return h('tr', { class: missing && req === 'required' ? 'miss' : '' },
      h('th', { scope: 'row' }, h('span', { class: 'fld' }, t('res.field.' + f.key)), h('code', null, f.key)),
      h('td', null, h('span', { class: ['req', 'req-' + req] }, t('res.req.' + req))),
      h('td', null, mapSel(f)),
      h('td', null, conf ? h('span', { class: 'conf' }, t('res.dp.conf.' + conf)) : null));
  });
  const unknown = unknownDecisionValues(res);
  const miss = res?.missingColumns || [], missOpt = FIELDS.filter(f => !f.required && f.key !== 'decision' && f.key !== 'public_defend' && S.mapping[f.key] === undefined).map(f => f.key);
  const shown = res ? res.invalid.slice(0, 50) : [];
  det.append(
    h('summary', null, h('span', { class: 'sum-l' }, icon('table', 18), h('b', null, t('res.dp.title'))), h('span', { class: 'sum-r' }, file.fileName)),
    h('div', { class: 'dp-body' },
      h('div', { class: 'dp-meta' },
        h('span', { class: 'kvi' }, icon('file', 16), h('b', null, t('res.dp.file') + ': '), file.fileName),
        file.sheets.length > 1 ? h('label', { class: 'kvi' }, h('b', null, t('res.dp.sheet') + ': '), h('select', { 'data-fid': 'sheet', onChange: e => ctl.setSheet(+e.target.value) }, ...file.sheets.map((s, i) => h('option', { value: i, selected: i === S.sheet }, s.name)))) : null,
        h('span', { class: 'kvi' }, t('res.dp.size', { n: int(sh.rows.length), c: sh.headers.length }))),
      res && !miss.length ? h('div', { class: 'dp-valid', role: 'status' }, h('span', { class: 'pill ok' }, icon('check', 14), t('res.dp.valid', { n: int(st.valid) })),
        st.invalid ? h('span', { class: 'pill warn' }, icon('warn', 14), t('res.dp.invalid', { n: int(st.invalid) })) : null, st.duplicates ? h('span', { class: 'pill warn' }, t('res.dp.dups', { n: int(st.duplicates) })) : null) : null,
      miss.length ? h('div', { class: 'banner err', role: 'alert' }, icon('warn', 17), h('div', null, t('res.dp.missingReq', { list: miss.map(k => (k === 'decision|public_defend' ? t('res.dp.needDecision') : k)).join(', ') }))) : null,
      !miss.length && missOpt.length ? h('p', { class: 'note-s' }, t('res.dp.missingOpt', { list: missOpt.join(', ') })) : null,
      h('h3', null, t('res.dp.mapTitle')), h('p', { class: 'note-s' }, t('res.dp.mapHint')),
      h('div', { class: 'table-wrap map' }, h('table', { class: 'data maptab' }, h('caption', { class: 'sr-only' }, t('res.dp.mapTitle')),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, t('res.up.colField')), h('th', { scope: 'col' }, t('res.up.colReq')), h('th', { scope: 'col' }, t('res.dp.colSource')), h('th', { scope: 'col' }))), h('tbody', null, ...mapRows))),
      unknown.length ? h('div', { class: 'dmap' }, h('h3', null, t('res.dp.decisionMapTitle')), h('p', { class: 'note-s' }, t('res.dp.decisionMapHint')),
        ...unknown.map(u => h('label', { class: 'dmap-row' }, h('code', null, u.value), h('span', { class: 'cnt' }, '×' + int(u.n)),
          h('select', { 'data-fid': 'dm-' + u.value, onChange: e => ctl.setDecisionValue(u.value, e.target.value) }, h('option', { value: '' }, t('res.dp.decisionMapPick')), ...DECISIONS.map(d => h('option', { value: d, selected: S.decisionMap[u.value] === d }, t('res.dec.' + d))))))) : null,
      res && !miss.length ? h('div', { class: 'inv' }, h('h3', null, t('res.dp.invalidTitle')), h('p', { class: 'note-s' }, t('res.dp.keep')),
        res.invalid.length ? [h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, t('res.dp.colRow')), h('th', { scope: 'col' }, t('res.dp.colPart')), h('th', { scope: 'col', class: 'left' }, t('res.dp.colReason')))),
          h('tbody', null, ...shown.map(x => h('tr', null, h('td', null, x.row), h('td', null, res.rows[x.index].participant_code || '—'), h('td', { class: 'left' }, x.reasons.map(reasonText).join('; '))))))),
          res.invalid.length > shown.length ? h('p', { class: 'note-s' }, t('res.dp.more', { n: int(res.invalid.length - shown.length) })) : null,
          h('button', { class: 'btn', type: 'button', onClick: () => download('ayri-tutulan-kayitlar.csv', invalidCsv(res), 'text/csv;charset=utf-8') }, icon('download', 16), t('res.dp.invalidCsv'))] : h('p', { class: 'note-s' }, t('res.dp.noInvalid'))) : null,
      h('details', { class: 'prev' }, h('summary', null, t('res.dp.previewTitle', { n: Math.min(8, sh.rows.length) })),
        h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, ...sh.headers.map(x => h('th', { scope: 'col' }, String(x))))),
          h('tbody', null, ...sh.rows.slice(0, 8).map(r => h('tr', null, ...sh.headers.map((_, i) => h('td', null, r[i] === undefined || r[i] === null ? '' : String(r[i])))))))))));
  return det;
}
