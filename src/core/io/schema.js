// Şema: otomatik/manuel sütun eşleştirme, doğrulama, yinelenen/hatalı kayıt tespiti, boş şablon.
// KURAL: hiçbir kayıt silinmez; hatalı kayıtlar analizden ayrı tutulur ve nedenleriyle listelenir.
import { DECISIONS } from '../integrity/quality.js';

export const FIELDS = [
  { key: 'participant_code', required: true, aliases: ['participant_code', 'participant', 'katilimci_kodu', 'katilimci', 'kod', 'id', 'subject', 'participant_id'] },
  { key: 'scenario_id', required: true, aliases: ['scenario_id', 'scenario', 'senaryo', 'senaryo_kodu', 'senaryo_id', 'item'] },
  { key: 'defender_count', required: true, aliases: ['defender_count', 'defenders', 'savunucu_sayisi', 'karsi_cikan', 'condition', 'kosul', 'deney_kosulu'] },
  { key: 'decision', required: false, aliases: ['decision', 'karar', 'davranis', 'response', 'choice', 'secim'] },
  { key: 'public_defend', required: false, aliases: ['public_defend', 'kamusal', 'kamusal_karsi_cikma', 'outcome'] },
  { key: 'grade', required: false, aliases: ['grade', 'sinif', 'sinif_duzeyi'] },
  { key: 'site_code', required: false, aliases: ['site_code', 'site', 'kurum', 'kurum_kodu', 'okul', 'okul_kodu'] },
  { key: 'device_class', required: false, aliases: ['device_class', 'device', 'cihaz', 'cihaz_turu'] },
  { key: 'order_no', required: false, aliases: ['order_no', 'order', 'sira', 'sunum_sirasi', 'trial'] },
  { key: 'option_order_group', required: false, aliases: ['option_order_group', 'option_order', 'secenek_sirasi', 'order_group'] },
  { key: 'rt_ms', required: false, aliases: ['rt_ms', 'rt', 'karar_suresi', 'karar_suresi_ms', 'response_time', 'reaction_time'] },
  { key: 'peer_total', required: false, aliases: ['peer_total', 'akran_sayisi', 'toplam_akran'] },
  { key: 'data_origin', required: false, aliases: ['data_origin', 'veri_kaynagi', 'origin', 'kaynak'] },
  { key: 'study_phase', required: false, aliases: ['study_phase', 'asama', 'phase'] },
  { key: 'session_id', required: false, aliases: ['session_id', 'oturum', 'oturum_id', 'session'] },
];
export const GRADES = [9, 10, 11, 12];
export const DEVICES = ['mobile', 'tablet', 'desktop'];

export const normHeader = s => String(s ?? '').toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

// headers → { mapping: {field: headerIndex}, confidence:{field:'exact'|'alias'}, unmatchedHeaders:[idx], missingRequired:[field] }
export function autoMap(headers) {
  const norm = headers.map(normHeader), mapping = {}, confidence = {}, used = new Set();
  for (const f of FIELDS) {
    let i = norm.findIndex((h, ix) => !used.has(ix) && h === f.key);
    if (i >= 0) confidence[f.key] = 'exact';
    else { i = norm.findIndex((h, ix) => !used.has(ix) && f.aliases.includes(h)); if (i >= 0) confidence[f.key] = 'alias'; }
    if (i >= 0) { mapping[f.key] = i; used.add(i); }
  }
  return { mapping, confidence, unmatchedHeaders: headers.map((_, i) => i).filter(i => !used.has(i)), missingRequired: FIELDS.filter(f => f.required && mapping[f.key] === undefined).map(f => f.key) };
}

const normDecision = v => { const s = normHeader(v); return s === 'public_defend' || DECISIONS.includes(s) ? s : s; };
const toInt = v => { if (typeof v === 'number') return Number.isFinite(v) ? v : NaN; const s = String(v ?? '').trim(); if (s === '') return NaN; const m = /^(\d+)\s*\/\s*\d+$/.exec(s); return m ? +m[1] : Number(s.replace(',', '.')); };

// table: {headers, rows}. Dönüş: {rows (normalize, TÜMÜ), valid, invalid:[{index,reasons}], issues, stats}
export function applyMapping(table, mapping, { decisionMap = {} } = {}) {
  const get = (r, k) => (mapping[k] === undefined ? undefined : r[mapping[k]]);
  const out = [], invalid = [], issues = [], seen = new Map(); let dupCount = 0;
  table.rows.forEach((r, idx) => {
    const reasons = [], o = { _row: idx + 2 };
    o.participant_code = String(get(r, 'participant_code') ?? '').trim();
    o.scenario_id = String(get(r, 'scenario_id') ?? '').trim();
    o.defender_count = toInt(get(r, 'defender_count'));
    let dec = get(r, 'decision'); dec = dec === undefined || dec === null || dec === '' ? undefined : normDecision(dec);
    if (dec !== undefined && decisionMap[dec]) dec = decisionMap[dec];
    o.decision = dec;
    let pd = get(r, 'public_defend'); pd = pd === undefined || pd === null || pd === '' ? undefined : (typeof pd === 'boolean' ? +pd : Number(pd));
    if (pd === undefined && dec !== undefined && DECISIONS.includes(dec)) pd = dec === 'public_defend' ? 1 : 0;
    o.public_defend = pd;
    for (const k of ['grade', 'order_no', 'rt_ms', 'peer_total']) { const v = get(r, k); o[k] = v === undefined || v === null || v === '' ? undefined : toInt(v); }
    for (const k of ['site_code', 'device_class', 'option_order_group', 'data_origin', 'study_phase', 'session_id']) { const v = get(r, k); o[k] = v === undefined || v === null || v === '' ? undefined : String(v).trim(); }
    if (o.device_class) o.device_class = o.device_class.toLowerCase();
    if (!o.participant_code) reasons.push('katılımcı kodu boş');
    if (!o.scenario_id) reasons.push('senaryo kodu boş');
    if (![0, 1, 2, 3, 4].includes(o.defender_count)) reasons.push('defender_count 0–4 tam sayı değil');
    if (o.public_defend !== 0 && o.public_defend !== 1) reasons.push('public_defend/decision türetilemedi (0/1 değil)');
    if (o.decision !== undefined && !DECISIONS.includes(o.decision)) reasons.push('bilinmeyen karar değeri: ' + o.decision);
    if (o.decision !== undefined && DECISIONS.includes(o.decision) && (o.decision === 'public_defend') !== (o.public_defend === 1) && (o.public_defend === 0 || o.public_defend === 1)) reasons.push('decision ile public_defend tutarsız');
    if (o.grade !== undefined && !GRADES.includes(o.grade)) reasons.push('sınıf 9–12 dışında');
    if (o.device_class !== undefined && !DEVICES.includes(o.device_class)) reasons.push('cihaz sınıfı geçersiz');
    if (o.order_no !== undefined && !(o.order_no >= 1 && o.order_no <= 300)) reasons.push('sıra numarası geçersiz');
    if (o.rt_ms !== undefined && !(o.rt_ms >= 0)) reasons.push('karar süresi geçersiz');
    if (o.peer_total !== undefined && o.peer_total !== 4) reasons.push('peer_total 4 değil');
    const key = o.participant_code + '|' + o.scenario_id;
    if (o.participant_code && o.scenario_id) { if (seen.has(key)) { dupCount++; reasons.push('yinelenen katılımcı×senaryo (ilk: satır ' + seen.get(key) + ')'); o._duplicate = true; } else seen.set(key, o._row); }
    o._reasons = reasons; out.push(o); if (reasons.length) invalid.push({ index: idx, row: o._row, reasons });
  });
  const missingCols = FIELDS.filter(f => f.required && mapping[f.key] === undefined).map(f => f.key);
  if (mapping.decision === undefined && mapping.public_defend === undefined) missingCols.push('decision|public_defend');
  if (missingCols.length) issues.push({ level: 'hata', code: 'EKSIK_SUTUN', message: 'Eksik zorunlu sütun(lar): ' + missingCols.join(', ') });
  for (const k of ['grade', 'rt_ms', 'order_no', 'device_class', 'site_code']) if (mapping[k] === undefined) issues.push({ level: 'uyarı', code: 'ISTEGE_BAGLI_SUTUN', message: `İsteğe bağlı sütun yok: ${k} (ilgili filtre/analizler kısıtlanır)` });
  if (dupCount) issues.push({ level: 'uyarı', code: 'YINELENEN', message: dupCount + ' yinelenen kayıt (analiz dışı tutulur, silinmez)' });
  const bad = new Set(invalid.map(x => x.index));
  const valid = missingCols.length ? [] : out.filter((_, i) => !bad.has(i));
  return { rows: out, valid, invalid, issues, missingColumns: missingCols, stats: { total: out.length, valid: valid.length, invalid: invalid.length, duplicates: dupCount, participants: new Set(valid.map(r => r.participant_code)).size } };
}

export function templateCsv() { return FIELDS.map(f => f.key).join(',') + '\n'; }
export function templateJson() { return JSON.stringify({ rows: [Object.fromEntries(FIELDS.map(f => [f.key, null]))], note: 'Satırı doldurun; boş alanları null bırakabilirsiniz.' }, null, 2); }
