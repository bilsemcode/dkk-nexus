// NEXUS Integrity — veri kalite denetimi. HİÇBİR KAYIT SİLİNMEZ; yalnızca inceleme bayrağı üretilir.
// Göstergeler katılımcının geçersiz/dürüst olmadığını KANITLAMAZ (protokol §12).
import { fitLogistic, clusterRobustCov, waldZ } from '../stats/logistic.js';
import { chi2sf } from '../stats/linalg.js';

export const DECISIONS = ['support_aggressor', 'silent', 'private_support', 'public_defend', 'report'];
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const entropy = counts => { const n = counts.reduce((a, b) => a + b, 0); return n ? -counts.filter(c => c).reduce((a, c) => a + (c / n) * Math.log2(c / n), 0) : 0; };

export function runQualityChecks(rows, { permitSiteCodes = [], expectedVersions = null } = {}) {
  const flags = [], info = {};
  const add = (code, severity, message, detail = {}) => flags.push({ code, severity, message, ...detail });
  // Eksik / geçersiz alanlar
  const req = ['participant_code', 'grade', 'scenario_id', 'order_no', 'defender_count', 'decision', 'rt_ms'];
  const missing = rows.filter(r => req.some(c => r[c] === undefined || r[c] === null || r[c] === ''));
  if (missing.length) add('EKSIK_ALAN', 'uyarı', `${missing.length} kayıtta zorunlu alan eksik`, { n: missing.length });
  const badCode = rows.filter(r => !/^K\d{3,}$/.test(String(r.participant_code)));
  if (badCode.length) add('GECERSIZ_KOD', 'hata', `${badCode.length} kayıtta geçersiz katılımcı kodu`, { n: badCode.length });
  const badDec = rows.filter(r => !DECISIONS.includes(r.decision));
  if (badDec.length) add('GECERSIZ_KARAR', 'hata', `${badDec.length} kayıtta geçersiz karar kodu`, { n: badDec.length });
  const badCond = rows.filter(r => ![0, 1, 2, 3, 4].includes(+r.defender_count));
  if (badCond.length) add('GECERSIZ_KOSUL', 'hata', `${badCond.length} kayıtta geçersiz deney koşulu`, { n: badCond.length });
  // Yinelenen kayıtlar
  const seen = new Map(); let dup = 0;
  for (const r of rows) { const k = r.participant_code + '|' + r.scenario_id; if (seen.has(k)) dup++; else seen.set(k, 1); }
  if (dup) add('YINELENEN', 'uyarı', `${dup} yinelenen katılımcı×senaryo kaydı`, { n: dup });
  // Katılımcı bazlı
  const byP = new Map();
  for (const r of rows) { if (!byP.has(r.participant_code)) byP.set(r.participant_code, []); byP.get(r.participant_code).push(r); }
  info.participants = byP.size;
  let incomplete = 0, condDev = 0, fast = 0, fastMedian = 0, straight = 0, lowDiv = 0, longRt = 0;
  const participantFlags = {};
  for (const [pc, rs] of byP) {
    const f = [];
    const uniqueScen = new Set(rs.map(r => r.scenario_id)).size;
    if (uniqueScen < 30) { incomplete++; f.push('tamamlanmamış'); }
    const cc = [0, 1, 2, 3, 4].map(l => rs.filter(r => +r.defender_count === l).length);
    if (uniqueScen === 30 && cc.some(c => c !== 6)) { condDev++; f.push('koşul≠6'); }
    const rts = rs.map(r => +r.rt_ms).filter(Number.isFinite);
    if (uniqueScen === 30 && rts.reduce((a, b) => a + b, 0) < 150000) { fast++; f.push('toplam<150sn'); }
    if (uniqueScen === 30 && rts.length && median(rts) < 3500) { fastMedian++; f.push('medyan<3,5sn'); }
    if (rts.some(v => v > 120000)) { longRt++; f.push('aşırı uzun RT'); }
    if (rs.length >= 10 && new Set(rs.map(r => r.decision)).size === 1) { straight++; f.push('hep aynı seçenek'); }
    const ent = entropy(DECISIONS.map(d => rs.filter(r => r.decision === d).length));
    if (rs.length >= 10 && ent < 0.8 && new Set(rs.map(r => r.decision)).size > 1) { lowDiv++; f.push('düşük çeşitlilik'); }
    if (f.length) participantFlags[pc] = f;
  }
  if (incomplete) add('TAMAMLANMAMIS_OTURUM', 'uyarı', `${incomplete} katılımcıda 30 benzersiz senaryo yok`, { n: incomplete });
  if (condDev) add('KOSUL_DENGESI_SAPMASI', 'uyarı', `${condDev} katılımcıda koşul başına 6 senaryo kuralından sapma`, { n: condDev });
  if (fast) add('ASIRI_HIZLI_TOPLAM', 'inceleme', `${fast} oturumda toplam karar süresi <150 sn`, { n: fast });
  if (fastMedian) add('ASIRI_HIZLI_MEDYAN', 'inceleme', `${fastMedian} oturumda medyan karar süresi <3,5 sn`, { n: fastMedian });
  if (longRt) add('ASIRI_UZUN_RT', 'inceleme', `${longRt} katılımcıda >120 sn karar süresi`, { n: longRt });
  if (straight) add('DUZ_CIZGI', 'inceleme', `${straight} katılımcı tüm kararlarda aynı seçeneği işaretlemiş`, { n: straight });
  if (lowDiv) add('DUSUK_CESITLILIK', 'inceleme', `${lowDiv} katılımcıda düşük yanıt çeşitliliği (Shannon<0,8 bit)`, { n: lowDiv });
  // Seçenek sırası dengesi: option_order_group × koşul ki-kare (betimsel)
  const groups = [...new Set(rows.map(r => r.option_order_group).filter(Boolean))].sort();
  if (groups.length > 1) {
    const tab = [0, 1, 2, 3, 4].map(l => groups.map(g => rows.filter(r => +r.defender_count === l && r.option_order_group === g).length));
    const N = tab.flat().reduce((a, b) => a + b, 0), rt = tab.map(r => r.reduce((a, b) => a + b, 0)), ct = groups.map((_, j) => tab.reduce((a, r) => a + r[j], 0));
    let chi = 0; tab.forEach((r, i) => r.forEach((o, j) => { const e = rt[i] * ct[j] / N; if (e > 0) chi += (o - e) ** 2 / e; }));
    const df = 4 * (groups.length - 1); info.optionOrderBalance = { chi2: chi, df, p: chi2sf(chi, df) };
    if (info.optionOrderBalance.p < 0.01) add('SECENEK_SIRASI_DENGESIZ', 'uyarı', 'Seçenek sırası grupları koşullar arasında dengesiz görünüyor', info.optionOrderBalance);
  }
  // Sıra (order_no) ve yorgunluk etkisi — küme-sağlam; betimsel
  const ord = rows.filter(r => Number.isFinite(+r.order_no) && (r.public_defend === 0 || r.public_defend === 1));
  if (ord.length > 100) {
    const X = ord.map(r => [1, (+r.order_no - 15.5) / 8.66]), y = ord.map(r => r.public_defend), fit = fitLogistic(X, y), V = clusterRobustCov(fit, X, y, ord.map(r => r.participant_code));
    if (V) { info.orderEffect = waldZ(fit.beta, V, [0, 1]); if (info.orderEffect.p < 0.01) add('SIRA_ETKISI', 'inceleme', `Sıra numarası ile kamusal karşı çıkma arasında ilişki (küme-sağlam p=${info.orderEffect.p.toExponential(1)})`, info.orderEffect); }
  }
  // Veri kaynağı / sürüm uyuşmazlığı
  const origins = new Set(rows.map(r => r.data_origin ?? r.study_phase).filter(Boolean));
  if (origins.size > 1) add('KAYNAK_UYUSMAZLIGI', 'hata', 'Birden fazla veri kaynağı etiketi: ' + [...origins].join(', '));
  const versions = new Set(rows.map(r => r.app_version).filter(Boolean));
  if (versions.size > 1) add('SURUM_FARKI', 'uyarı', 'Birden fazla uygulama sürümü: ' + [...versions].join(', '));
  // İzin kapsamı
  const sites = [...new Set(rows.map(r => r.site_code).filter(Boolean))];
  const outside = sites.filter(s => !permitSiteCodes.includes(s));
  info.sites = sites;
  if (outside.length) add('IZIN_KAPSAMI', 'hata', permitSiteCodes.length ? `İzin kapsamı dışında kurum kodu: ${outside.join(', ')}` : `İzin kapsamı eşlemesi tanımlı değil; doğrulanamayan kurum kodları: ${outside.join(', ')}`, { outside });
  return { flags, participantFlags, info, rowsTotal: rows.length, deleted: 0 };
}
