// DKK NEXUS — Eşik analizi karar kuralının simülasyonla kalibrasyonu (bilinen gerçekle).
// Soru: veri üretim süreci BİLİNİYORKEN karar kuralı (küme-sağlam Wald, α=0,05; verdictKind) ne sıklıkla doğru/yanlış karar verir?
//   • "etki yok" ve "logit-doğrusal" gerçeklerde yanlış "kritik geçiş" (doğrusallıktan sapma) oranı  → I. tür hata
//   • gerçek bir sıçrama varken doğrusallıktan sapmayı yakalama oranı → güç
//   • doğrusal eğim için %95 Wald aralığının gerçek (marjinal) eğimi kapsama oranı
// Küme sayısı (katılımcı) G değiştirilir: küme-sağlam Wald testleri az kümede genellikle fazla sık reddeder; bu betik bunu ÖLÇER.
// Bu, YAZILIMIN karar kuralının özelliğidir; hiçbir araştırma verisi kullanılmaz. Çıktı: verify/calibration-results.json
// Kullanım: node verify/calibration.js [--quick] [--out dosya.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mulberry32, normalSampler } from '../src/core/stats/linalg.js';
import { compareModels, verdictKind } from '../src/core/threshold/analyze.js';

export const PROTOCOL = {
  version: 'nexus-calibration/1', alpha: 0.05, repeatsPerLevel: 6, personSd: 0.8, seed: 20261130,
  // Deney yapısı: 30 senaryo / 5 koşul = koşul başına 6 tekrar; person_sd = katılımcılar arası kesişim SD'si (logit)
  scenarios: {
    null: { label: 'Etki yok', logits: [-0.5, -0.5, -0.5, -0.5, -0.5] },
    linear: { label: 'Logit-doğrusal artış (eşik yok)', logits: [-1.0, -0.6, -0.2, 0.2, 0.6] },
    jump: { label: 'Sıçrama (2/4→3/4 arasında +1,0 logit)', logits: [-1.2, -1.0, -0.8, 0.4, 0.6] },
  },
  clusters: [20, 30, 60, 120, 240], repsFull: { 20: 1000, 30: 1000, 60: 1000, 120: 500, 240: 400 }, popClusters: 4000,
};

export function genRows(G, logits, { R = PROTOCOL.repeatsPerLevel, sd = PROTOCOL.personSd, seed }) {
  const rnd = mulberry32(seed), norm = normalSampler(rnd), rows = [];
  for (let i = 0; i < G; i++) { const u = sd * norm(), code = 'P' + i; for (let r = 0; r < R; r++) for (let k = 0; k <= 4; k++) rows.push({ participant_code: code, defender_count: k, public_defend: rnd() < 1 / (1 + Math.exp(-(logits[k] + u))) ? 1 : 0 }); }
  return rows;
}
const decide = rows => { const c = compareModels(rows, { only: ['linear', 'categorical'] }); return { kind: verdictKind(c.slope, c.nonlinearity, PROTOCOL.alpha), slope: c.slope, nonlin: c.nonlinearity }; };
// Gerçek (marjinal) doğrusal eğim: çok büyük örneklemde aynı modelin tahmini (rastgele kesişim eğimi sönümler; hedef bu değerdir)
export function populationSlope(logits) { return decide(genRows(PROTOCOL.popClusters, logits, { seed: 991 })).slope.est; }

export function runCell(name, G, reps, { seedBase = PROTOCOL.seed } = {}) {
  const logits = PROTOCOL.scenarios[name].logits, pop = populationSlope(logits);
  const k = { reverse_effect: 0, monotone_logit_linear: 0, no_effect: 0, nonlinear_supported: 0 }; let trendRej = 0, nonlinRej = 0, cover = 0, bad = 0;
  for (let i = 0; i < reps; i++) {
    const d = decide(genRows(G, logits, { seed: seedBase + 1000 * G + 7 * i + name.length }));
    if (!Number.isFinite(d.slope.se) || !Number.isFinite(d.nonlin.p)) { bad++; continue; }
    k[d.kind]++; if (d.slope.p < PROTOCOL.alpha) trendRej++; if (d.nonlin.p < PROTOCOL.alpha) nonlinRej++; if (Math.abs(d.slope.est - pop) < 1.959964 * d.slope.se) cover++;
  }
  const n = reps - bad, rate = x => x / n, se = p => Math.sqrt(p * (1 - p) / n);
  const out = { scenario: name, G, reps: n, failed: bad, populationSlope: +pop.toFixed(4), verdicts: k,
    trendReject: rate(trendRej), nonlinReject: rate(nonlinRej), criticalVerdict: rate(k.nonlinear_supported), slopeCoverage95: rate(cover) };
  out.mcse = { trendReject: se(out.trendReject), nonlinReject: se(out.nonlinReject), criticalVerdict: se(out.criticalVerdict), slopeCoverage95: se(out.slopeCoverage95) };
  return out;
}

export function runAll({ quick = false, onCell = () => {} } = {}) {
  const cells = [];
  for (const name of Object.keys(PROTOCOL.scenarios)) for (const G of PROTOCOL.clusters) {
    const reps = quick ? Math.min(150, PROTOCOL.repsFull[G]) : PROTOCOL.repsFull[G]; const c = runCell(name, G, reps); cells.push(c); onCell(c);
  }
  return { protocol: { ...PROTOCOL, quick }, cells };
}

// Uygulamanın (tarayıcı) kullandığı özet tablo: sonuç dosyasından ÜRETİLİR, elle yazılmaz (testle güncelliği denetlenir).
export const MODULE_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'core', 'threshold', 'calibration-data.js');
export function moduleSource(res) {
  const r4 = x => Math.round(x * 10000) / 10000, by = (sc, G) => res.cells.find(c => c.scenario === sc && c.G === G);
  const rows = res.protocol.clusters.map(G => ({ G, reps: by('linear', G).reps, falseCriticalNull: r4(by('null', G).criticalVerdict), falseCriticalLinear: r4(by('linear', G).criticalVerdict), powerJump: r4(by('jump', G).criticalVerdict), slopeCoverage95: r4(by('linear', G).slopeCoverage95) }));
  const meta = { version: res.protocol.version, alpha: res.protocol.alpha, repeatsPerLevel: res.protocol.repeatsPerLevel, personSd: res.protocol.personSd, seed: res.protocol.seed };
  return `// Otomatik üretildi: node verify/calibration.js — elle düzenlemeyin. Kaynak: verify/calibration-results.json (simülasyon; hiçbir araştırma verisi kullanılmadı).\n// falseCritical* = bilinen gerçek "etki yok" / "logit-doğrusal" iken karar kuralının YANLIŞLIKLA "doğrusallıktan sapma (kritik geçiş desteklendi)" deme oranı (nominal α = 0,05).\nexport const CALIBRATION = ${JSON.stringify({ meta, rows }, null, 1)};\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const quick = process.argv.includes('--quick'), oi = process.argv.indexOf('--out');
  const out = oi > 0 ? process.argv[oi + 1] : path.join(path.dirname(fileURLToPath(import.meta.url)), 'calibration-results.json');
  const t0 = Date.now(), res = runAll({ quick, onCell: c => console.log(`${c.scenario.padEnd(7)} G=${String(c.G).padStart(3)} n=${String(c.reps).padStart(4)}  trend=${(100 * c.trendReject).toFixed(1)}%  nonlin=${(100 * c.nonlinReject).toFixed(1)}%  critical=${(100 * c.criticalVerdict).toFixed(1)}%  cover95=${(100 * c.slopeCoverage95).toFixed(1)}%`) });
  res.elapsedSec = Math.round((Date.now() - t0) / 1000); fs.writeFileSync(out, JSON.stringify(res, null, 1) + '\n'); console.log('yazıldı:', out, res.elapsedSec + ' sn');
  if (!quick && oi < 0) { fs.writeFileSync(MODULE_PATH, moduleSource(res)); console.log('yazıldı:', MODULE_PATH); }
}
