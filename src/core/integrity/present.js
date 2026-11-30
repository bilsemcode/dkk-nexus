// Bütünlük ekranı için sunum türevleri (saf işlevler; arayüzden bağımsız, birim testli).
// Yeni denetim/istatistik üretmez: runQualityChecks / classifyDataset / buildManifest çıktılarını düzenler.
// HİÇBİR KAYIT SİLİNMEZ: burada üretilen listeler yalnızca inceleme içindir.
import { verifyManifest, DEFAULT_COLUMNS } from './manifest.js';
import { CHANNELS } from './origin.js';

export const SEVERITIES = ['hata', 'uyarı', 'inceleme'];                       // çekirdeğin kullandığı düzey adları
export const SEVERITY_KEY = { hata: 'error', 'uyarı': 'warn', inceleme: 'review' };
export const FLAG_ORDER = ['GECERSIZ_KOD', 'GECERSIZ_KARAR', 'GECERSIZ_KOSUL', 'KAYNAK_UYUSMAZLIGI', 'IZIN_KAPSAMI', 'EKSIK_ALAN', 'YINELENEN', 'TAMAMLANMAMIS_OTURUM', 'KOSUL_DENGESI_SAPMASI', 'SECENEK_SIRASI_DENGESIZ', 'SURUM_FARKI',
  'ASIRI_HIZLI_TOPLAM', 'ASIRI_HIZLI_MEDYAN', 'ASIRI_UZUN_RT', 'DUZ_CIZGI', 'DUSUK_CESITLILIK', 'SIRA_ETKISI'];

// Düzey (hata → uyarı → inceleme), sonra tanımlı sıra
export function sortedFlags(flags = []) {
  const sev = f => { const i = SEVERITIES.indexOf(f.severity); return i < 0 ? 99 : i; }, ord = f => { const i = FLAG_ORDER.indexOf(f.code); return i < 0 ? 99 : i; };
  return [...flags].sort((a, b) => sev(a) - sev(b) || ord(a) - ord(b));
}
export const severityCounts = flags => Object.fromEntries(SEVERITIES.map(s => [s, flags.filter(f => f.severity === s).length]));

// Katılımcı bayrağı: çekirdek Türkçe kısa etiket üretir; dil-bağımsız anahtara çevrilir.
export const PFLAG_KEYS = { 'tamamlanmamış': 'incomplete', 'koşul≠6': 'cond6', 'toplam<150sn': 'fast_total', 'medyan<3,5sn': 'fast_median', 'aşırı uzun RT': 'long_rt', 'hep aynı seçenek': 'straight', 'düşük çeşitlilik': 'low_div' };
export const PFLAG_ORDER = ['incomplete', 'cond6', 'fast_total', 'fast_median', 'long_rt', 'straight', 'low_div'];
export const pflagKey = s => PFLAG_KEYS[s] ?? 'other';

// Satır doğrulama nedenleri (schema.applyMapping) → dil-bağımsız anahtar
const REASON_KEYS = [[/^katılımcı kodu boş/, 'empty_participant'], [/^senaryo kodu boş/, 'empty_scenario'], [/^defender_count/, 'bad_condition'], [/^public_defend\/decision türetilemedi/, 'no_outcome'],
  [/^bilinmeyen karar değeri/, 'unknown_decision'], [/^decision ile public_defend tutarsız/, 'inconsistent'], [/^sınıf 9–12 dışında/, 'grade'], [/^cihaz sınıfı geçersiz/, 'device'],
  [/^sıra numarası geçersiz/, 'order'], [/^karar süresi geçersiz/, 'rt'], [/^peer_total 4 değil/, 'peer'], [/^yinelenen katılımcı×senaryo/, 'duplicate']];
export const REASON_ORDER = REASON_KEYS.map(x => x[1]);
export const reasonKey = r => (REASON_KEYS.find(([re]) => re.test(r)) || [null, 'other'])[1];
// Her neden için etkilenen satır sayısı (bir satır birden çok nedene sahip olabilir)
export function reasonCounts(invalid = []) {
  const m = new Map();
  for (const x of invalid) for (const k of new Set((x.reasons || []).map(reasonKey))) m.set(k, (m.get(k) || 0) + 1);
  return [...m.entries()].map(([key, rows]) => ({ key, rows })).sort((a, b) => b.rows - a.rows || REASON_ORDER.indexOf(a.key) - REASON_ORDER.indexOf(b.key));
}

// İnceleme listesi: bayraklı katılımcılar (bayrak sayısı çok olandan aza). Silme listesi DEĞİLDİR.
export function flaggedParticipants(rows, participantFlags = {}) {
  const n = new Map(); for (const r of rows) n.set(r.participant_code, (n.get(r.participant_code) || 0) + 1);
  return Object.entries(participantFlags).map(([code, f]) => ({ code, decisions: n.get(code) || 0, flags: [...new Set(f.map(pflagKey))].sort((a, b) => PFLAG_ORDER.indexOf(a) - PFLAG_ORDER.indexOf(b)) }))
    .sort((a, b) => b.flags.length - a.flags.length || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
}
export function flagTypeCounts(list) { return PFLAG_ORDER.map(key => ({ key, participants: list.filter(x => x.flags.includes(key)).length })); }
const csvCell = v => { const s = v === null || v === undefined ? '' : String(v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export function participantFlagsCsv(list, labelOf = k => k) {
  return ['participant_code,decisions,flag_count,flags', ...list.map(x => [x.code, x.decisions, x.flags.length, x.flags.map(labelOf).join(' | ')].map(csvCell).join(','))].join('\n') + '\n';
}

// Kanal ayrımı
export function channelRows(origin) {
  const total = CHANNELS.reduce((a, c) => a + (origin?.counts?.[c] || 0), 0);
  return CHANNELS.map(channel => ({ channel, n: origin?.counts?.[channel] || 0, share: total ? (origin.counts[channel] || 0) / total : 0 }));
}
// Saha analizi giriş kapısı (assertFieldAnalysisAllowed ile aynı karar; atmadan döndürür)
export function fieldGate(origin) {
  if (!origin) return { allowed: false, reason: 'unverified' };
  if (origin.mixed) return { allowed: false, reason: 'mixed' };
  if (origin.channel === 'real_field') return { allowed: true, reason: 'ok' };
  return { allowed: false, reason: origin.channel || 'unverified' };
}
// İzin kapsamı tablosu (kurum kodu başına)
export function siteTable(rows, permitCodes = []) {
  const m = new Map();
  for (const r of rows) { const k = r.site_code === undefined || r.site_code === null || r.site_code === '' ? '' : String(r.site_code); if (!m.has(k)) m.set(k, { rows: 0, p: new Set() }); const a = m.get(k); a.rows++; a.p.add(r.participant_code); }
  return [...m.entries()].map(([site, a]) => ({ site, rows: a.rows, participants: a.p.size, status: site === '' ? 'none' : !permitCodes.length ? 'undefined' : permitCodes.includes(site) ? 'inside' : 'outside' }))
    .sort((x, y) => y.rows - x.rows || (x.site < y.site ? -1 : 1));
}

// Yüklenen bir künye / sonuç dışa aktarımı ile mevcut satırların SHA-256 karşılaştırması
export const manifestFromAny = o => (o && typeof o === 'object' ? (o.manifest && typeof o.manifest === 'object' ? o.manifest : (typeof o.sha256 === 'string' ? o : null)) : null);
export async function checkReference(rows, text) {
  let obj; try { obj = JSON.parse(text); } catch { return { ok: false, error: 'parse' }; }
  const m = manifestFromAny(obj); if (!m) return { ok: false, error: 'no_manifest' };
  if (!/^[0-9a-f]{64}$/i.test(m.sha256 || '')) return { ok: false, error: 'bad_hash' };
  const cols = m.columns === undefined ? DEFAULT_COLUMNS : m.columns;
  if (!Array.isArray(cols) || !cols.length || cols.length > 64 || !cols.every(c => typeof c === 'string' && /^[A-Za-z0-9_]{1,40}$/.test(c))) return { ok: false, error: 'bad_columns' };
  const r = await verifyManifest(rows, { ...m, sha256: m.sha256.toLowerCase(), columns: cols });
  return { ok: true, match: r.match, expected: r.expected, actual: r.actual, observationsMatch: r.observationsMatch, manifestObservations: m.observations ?? null, rowCount: rows.length, source: obj.format ?? (obj.manifest ? 'export' : 'manifest') };
}
