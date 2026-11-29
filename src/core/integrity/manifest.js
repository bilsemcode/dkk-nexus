// SHA-256 parmak izi ve analiz manifesti. Web Crypto (tarayıcı + Node 22) kullanır.
// UYARI: SHA-256 yalnızca DOSYA BÜTÜNLÜĞÜNÜ gösterir; verinin gerçek kişilerden toplandığını kanıtlamaz.
export const HASH_DISCLAIMER = 'SHA-256 yalnızca dosya bütünlüğünü doğrular; verinin gerçek katılımcılardan toplandığını tek başına kanıtlamaz.';
export const DEFAULT_COLUMNS = ['participant_code', 'grade', 'site_code', 'device_class', 'scenario_id', 'order_no', 'defender_count', 'option_order_group', 'decision', 'public_defend', 'rt_ms'];

export function canonicalize(rows, columns = DEFAULT_COLUMNS) {
  return columns.join(',') + '\n' + rows.map(r => columns.map(c => String(r[c] ?? '')).join(',')).join('\n') + '\n';
}
export async function sha256Hex(text) {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export async function buildManifest(rows, { dataVersion, dataOrigin, analysisCodeVersion, algorithm = {}, seed = null, filters = [], columns = DEFAULT_COLUMNS, now = new Date() } = {}) {
  return {
    manifest_version: '1',
    data_version: dataVersion ?? null,
    data_origin: dataOrigin ?? 'unverified',
    created_at: now.toISOString(),
    observations: rows.length,
    participants: new Set(rows.map(r => r.participant_code)).size,
    columns,
    sha256: await sha256Hex(canonicalize(rows, columns)),
    analysis_code_version: analysisCodeVersion ?? null,
    algorithm_parameters: algorithm,
    random_seed: seed,
    filters,
    disclaimer: HASH_DISCLAIMER,
  };
}
export async function verifyManifest(rows, manifest) {
  const sha = await sha256Hex(canonicalize(rows, manifest.columns ?? DEFAULT_COLUMNS));
  return { match: sha === manifest.sha256, expected: manifest.sha256, actual: sha, observationsMatch: rows.length === manifest.observations };
}
