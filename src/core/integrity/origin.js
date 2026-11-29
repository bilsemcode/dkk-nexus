// NEXUS Integrity — veri kanalı ayrımı. Ham kaynak etiketleri DEĞİŞTİRİLMEZ; yalnızca geriye uyumlu bir eşleme üretilir.
// real_field yalnızca sağlanmış provenans kanıtıyla atanır. Doğrulanamayan veri 'unverified' kalır ve saha bulgusu sayılmaz.
export const CHANNELS = ['real_field', 'prepared_demo', 'sandbox_sim', 'unverified'];
export const NO_FIELD_DATA_WARNING = 'Henüz doğrulanmış saha verisi bulunmamaktadır.';

const PREPARED = new Set(['prepared', 'prepared_demo', 'illustrative', 'illustrative_preparation', 'temsili', 'hazirlik', 'test', 'pilot', 'test_fixture']);
const SANDBOX = new Set(['sandbox', 'sandbox_sim', 'simulation', 'sim', 'showcase']);

// provenance: { verified:boolean, source:string, verifiedBy:string, permitSiteCodes:string[] } — araştırmacı tarafından, kanıtla birlikte verilir.
export function classifyRow(row, provenance = {}) {
  const tag = String(row.data_origin ?? row.study_phase ?? '').toLowerCase();
  if (row.site_code === 'DKK-TEST') return 'prepared_demo';
  if (PREPARED.has(tag)) return 'prepared_demo';
  if (SANDBOX.has(tag)) return 'sandbox_sim';
  if (tag === 'real_field' || tag === 'main') {
    // 'main' uygulamadan gelen ham kayıt etiketidir; yine de dış provenans doğrulaması gerekir.
    return provenance.verified === true ? 'real_field' : 'unverified';
  }
  return 'unverified'; // 'imported_final' dahil: içe aktarılmış veri kaynağı kanıtlanmadıkça saha verisi değildir
}

export function classifyDataset(rows, provenance = {}) {
  const counts = Object.fromEntries(CHANNELS.map(c => [c, 0]));
  for (const r of rows) counts[classifyRow(r, provenance)]++;
  const present = CHANNELS.filter(c => counts[c] > 0);
  return { counts, mixed: present.length > 1, channels: present, channel: present.length === 1 ? present[0] : null };
}

// Saha analizi giriş kapısı: karışık ya da doğrulanmamış kanal REDDEDİLİR.
export function assertFieldAnalysisAllowed(rows, provenance = {}) {
  const d = classifyDataset(rows, provenance);
  if (d.mixed) throw new Error('VERI_KANALI_KARISIK: ' + JSON.stringify(d.counts));
  if (d.channel !== 'real_field') throw new Error('SAHA_VERISI_DOGRULANMADI: kanal=' + d.channel + '. ' + NO_FIELD_DATA_WARNING);
  return d;
}

// Kurum kodu / izin kapsamı uyumu (MEB izni yalnızca belirli kurumları kapsar).
export function permitScopeCheck(rows, permitSiteCodes = []) {
  const sites = [...new Set(rows.map(r => r.site_code))];
  const outside = sites.filter(s => !permitSiteCodes.includes(s));
  return { sites, permitSiteCodes, outsideScope: outside, ok: outside.length === 0 && permitSiteCodes.length > 0 };
}
