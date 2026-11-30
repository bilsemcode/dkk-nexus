// Az katılımcı (küme) uyarısı: ölçülmüş kalibrasyon tablosuna dayanır (verify/calibration.js; src/core/threshold/calibration-data.js).
// Küme-sağlam Wald sınaması az kümede fazla sık reddeder: bilinen gerçek logit-doğrusal iken yanlış "kritik geçiş" oranı nominal %5'in üstüne çıkar.
// Motor sonuçlarını DEĞİŞTİRMEZ; yalnızca yorum için bağlam verir. Tablo belirli bir tasarım içindir (koşul başına 6 tekrar, katılımcı SD 0,8) — başka tasarımlarda değişebilir.
import { CALIBRATION } from './calibration-data.js';

export const CAUTION_BELOW = 100;   // bu kümeden azında uyarı gösterilir (G=120'de ölçülen oran nominale yakındır)
export const CAUTION_HIGH_BELOW = 40;

export function countClusters(rows) { return new Set(rows.map(r => r.participant_code)).size; }

/** G: katılımcı (küme) sayısı. Uyarı gerekmiyorsa null; aksi halde {G, level, ref:{G,falseCritical,falseCriticalNull,coverage95}, belowRange}. */
export function fewClustersCaution(G) {
  if (!Number.isFinite(G) || G < 2 || G >= CAUTION_BELOW) return null;
  const rows = CALIBRATION.rows, below = G < rows[0].G;
  // En yakın simüle edilmiş küme sayısı AŞAĞIDAN seçilir (daha muhafazakâr); simüle edilenden azında en küçük satır kullanılır.
  const ref = below ? rows[0] : [...rows].reverse().find(r => r.G <= G);
  return { G, level: G < CAUTION_HIGH_BELOW ? 'high' : 'moderate', belowRange: below, nominal: CALIBRATION.meta.alpha, design: { repeatsPerLevel: CALIBRATION.meta.repeatsPerLevel, personSd: CALIBRATION.meta.personSd },
    ref: { G: ref.G, falseCritical: Math.max(ref.falseCriticalLinear, ref.falseCriticalNull), falseCriticalLinear: ref.falseCriticalLinear, falseCriticalNull: ref.falseCriticalNull, coverage95: ref.slopeCoverage95, reps: ref.reps } };
}
