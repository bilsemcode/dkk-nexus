// Yüklenen veri setinden özet/filtre/koşul tabloları. HER DEĞER yüklenen satırlardan hesaplanır; sabit/örnek değer yoktur.
import { percentile } from '../stats/linalg.js';
import { DECISIONS } from '../integrity/quality.js';

export const EXPECTED_SCENARIOS = 30; // DKK protokolü: katılımcı başına 30 senaryo (5 koşul × 6)
export const DECISION_ORDER = ['support_aggressor', 'silent', 'private_support', 'report', 'public_defend'];

const uniq = (rows, k) => [...new Set(rows.map(r => r[k]).filter(v => v !== undefined && v !== null && v !== ''))];
const sortMixed = a => a.sort((x, y) => (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))));

export function filterOptions(rows) {
  return { grade: sortMixed(uniq(rows, 'grade')), device: sortMixed(uniq(rows, 'device_class')), site: sortMixed(uniq(rows, 'site_code')), optionGroup: sortMixed(uniq(rows, 'option_order_group')) };
}
// f: {grade:[], device:[], site:[], optionGroup:[], half:'all'|'first'|'second'}; boş dizi = o alanda filtre yok
export function applyFilters(rows, f = {}) {
  const has = (a, v) => !a || !a.length || a.includes(v), mid = EXPECTED_SCENARIOS / 2;
  return rows.filter(r => has(f.grade, r.grade) && has(f.device, r.device_class) && has(f.site, r.site_code) && has(f.optionGroup, r.option_order_group)
    && (!f.half || f.half === 'all' || r.order_no === undefined || (f.half === 'first' ? r.order_no <= mid : r.order_no > mid)));
}
export const activeFilterCount = f => ['grade', 'device', 'site', 'optionGroup'].filter(k => f[k]?.length).length + (f.half && f.half !== 'all' ? 1 : 0);
// Etkin filtrelerin makine okunur listesi (künye ve ekranlar ortak kullanır)
export const filterList = f => [f.grade?.length && `grade in [${f.grade.join(',')}]`, f.device?.length && `device_class in [${f.device.join(',')}]`, f.site?.length && `site_code in [${f.site.join(',')}]`, f.optionGroup?.length && `option_order_group in [${f.optionGroup.join(',')}]`, f.half && f.half !== 'all' && `session_half = ${f.half}`].filter(Boolean);

// Tam veri setine göre tamamlanmış katılımcılar (≥30 farklı senaryo)
export function completedParticipants(rows) {
  const m = new Map(); for (const r of rows) { if (!m.has(r.participant_code)) m.set(r.participant_code, new Set()); m.get(r.participant_code).add(r.scenario_id); }
  return new Set([...m].filter(([, s]) => s.size >= EXPECTED_SCENARIOS).map(([p]) => p));
}
export function datasetSummary(rows, complete = null) {
  const parts = new Set(rows.map(r => r.participant_code)), sessions = new Set(rows.map(r => r.session_id ?? r.participant_code));
  const comp = complete ? [...parts].filter(p => complete.has(p)).length : null;
  const by = k => sortMixed(uniq(rows, k)).map(v => ({ value: v, participants: new Set(rows.filter(r => r[k] === v).map(r => r.participant_code)).size, decisions: rows.filter(r => r[k] === v).length }));
  return { decisions: rows.length, participants: parts.size, sessions: sessions.size, completedSessions: comp, byGrade: by('grade'), byDevice: by('device_class'), bySite: by('site_code') };
}
// Koşul (görünür savunucu sayısı 0–4) bazlı tablo: oran, karar payları, karar süresi dörtlükleri
export function conditionTable(rows) {
  return [0, 1, 2, 3, 4].map(level => {
    const rs = rows.filter(r => r.defender_count === level), n = rs.length, k = rs.reduce((a, r) => a + r.public_defend, 0);
    const withDec = rs.filter(r => DECISIONS.includes(r.decision)), shares = Object.fromEntries(DECISION_ORDER.map(d => [d, withDec.length ? withDec.filter(r => r.decision === d).length / withDec.length : null]));
    const rt = rs.map(r => r.rt_ms).filter(v => Number.isFinite(v)).sort((a, b) => a - b);
    return { level, n, k, p: n ? k / n : null, decisionN: withDec.length, shares, rt: { n: rt.length, q1: rt.length ? percentile(rt, 0.25) : null, median: rt.length ? percentile(rt, 0.5) : null, q3: rt.length ? percentile(rt, 0.75) : null } };
  });
}
