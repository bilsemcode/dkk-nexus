// Bilimsel algoritma testleri için SENTETİK test fixture üreticisi.
// KURAL (CLAUDE.md): Bu veriler yalnızca testlerde kullanılır; hiçbir zaman gerçek araştırma sonuçlarıyla birleştirilmez.
// Tüm satırlar data_origin='test_fixture' taşır ve 'prepared_demo' kanalına eşlenir.
import { mulberry32, normalSampler } from '../src/core/stats/linalg.js';
import { DECISIONS } from '../src/core/integrity/quality.js';

const others = DECISIONS.filter(d => d !== 'public_defend');
export const patterns = {
  null: () => -0.5,
  strongLinear: k => -1.6 + 0.8 * k,
  weakLinear: k => -0.7 + 0.12 * k,
  step: j => k => (k >= j ? 0.6 : -1.4),            // belirgin ayrık sıçrama, j. koşulda
  reverse: k => 0.5 - 0.6 * k,
  // Eşit OLASILIK sıçramalı iki geçiş (p≈.15→.40 ve .40→.65): logit değerleri ln(p/(1-p))
  twoJumps: k => (k < 1 ? -1.735 : k < 3 ? -0.405 : 0.619),
};

export function generate({ N = 240, logitByK, participantSD = 1.0, scenarioSD = 0.4, seed = 1, rtMean = 10000, missingRate = 0, unbalanced = false } = {}) {
  const rand = mulberry32(seed), norm = normalSampler(rand);
  const scenEff = Array.from({ length: 30 }, () => scenarioSD * norm());
  const rows = [];
  for (let n = 0; n < N; n++) {
    const code = 'K' + String(n + 1).padStart(3, '0'), u = participantSD * norm(), offset = n % 5, grade = 9 + (n % 4);
    const order = [...Array(30).keys()].sort(() => rand() - 0.5);
    for (let o = 0; o < 30; o++) {
      const i = order[o], k = (i + offset) % 5;
      if (unbalanced && k === 4 && rand() < 0.6) continue;
      if (missingRate && rand() < missingRate) continue;
      const p = 1 / (1 + Math.exp(-(logitByK(k) + u + scenEff[i]))), y = rand() < p ? 1 : 0;
      rows.push({
        participant_code: code, grade, site_code: 'TEST', device_class: 'desktop', scenario_id: 'S' + String(i + 1).padStart(2, '0'),
        order_no: o + 1, defender_count: k, option_order_group: 'G' + (1 + (n % 5)),
        decision: y ? 'public_defend' : others[Math.floor(rand() * 4)], public_defend: y,
        rt_ms: Math.round(rtMean * Math.exp(0.35 * norm())), data_origin: 'test_fixture',
      });
    }
  }
  return rows;
}
