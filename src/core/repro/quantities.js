// ReproLab — karşılaştırılabilir nicelikler. Bir eşik analizi sonucu, adı sabit düz bir haritaya (ad → sayı) indirgenir;
// tekrarlama, çapraz doğrulama, tarif karşılaştırması ve Python/R betikleri AYNI adları kullanır.
// Yalnızca verilen sonuçtan türetilir; hiçbir değer sabit/örnek değildir.
import { sha256Hex } from '../integrity/manifest.js';

export const MODEL_NAMES = ['linear', 'quadratic', 'hinge1', 'hinge2', 'hinge3', 'categorical'];
export const TOLERANCE = { rel: 1e-6, abs: 1e-9, p_rel: 1e-4, p_abs: 1e-12 };   // p değerleri için daha gevşek (z büyüdükçe göreli hata büyür)
const fin = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);

// Belirleyici (rastgelelik içermeyen) nicelikler: hücre sayıları, eğim, doğrusallık sınaması, geçişler, model bilgi ölçütleri.
export function thresholdQuantities(th) {
  const q = {};
  if (!th || !th.cells) return q;
  th.cells.forEach(c => { q[`cells.${c.level}.n`] = c.n; q[`cells.${c.level}.k`] = c.k; q[`cells.${c.level}.p`] = fin(c.p); });
  if (th.slope) { q['slope.est'] = fin(th.slope.est); q['slope.se'] = fin(th.slope.se); q['slope.z'] = fin(th.slope.z); q['slope.p'] = fin(th.slope.p); }
  if (th.nonlinearity) { q['nonlin.chi2'] = fin(th.nonlinearity.chi2); q['nonlin.df'] = th.nonlinearity.df; q['nonlin.p'] = fin(th.nonlinearity.p); }
  (th.transitions || []).forEach(tr => { const b = `trans_${tr.from}_${tr.to}`; q[b + '.logit_diff'] = fin(tr.logitDiff); q[b + '.se'] = fin(tr.se); q[b + '.p_raw'] = fin(tr.pRaw); q[b + '.p_holm'] = fin(tr.pHolm); });
  if (th.models) for (const n of MODEL_NAMES) { const m = th.models[n]; if (!m) continue; q[`model.${n}.k`] = m.k; q[`model.${n}.loglik`] = fin(m.loglik); q[`model.${n}.aic`] = fin(m.aic); q[`model.${n}.bic`] = fin(m.bic); }
  return q;
}
// Bootstrap nicelikleri: aynı kod + aynı tohum + aynı veri ⇒ aynı değerler (NEXUS içi tekrarlama için). Başka yazılımın rastgele sayı üreteciyle karşılaştırılamaz.
export function bootstrapQuantities(th) {
  const q = {}, b = th?.bootstrap; if (!b) return q;
  q['boot.B'] = b.B; q['boot.valid'] = b.validReplicates; q['boot.clusters'] = b.clusters;
  b.cellProbability.forEach(c => { q[`boot.cell.${c.level}.mean`] = fin(c.mean); q[`boot.cell.${c.level}.lo`] = fin(c.ci95[0]); q[`boot.cell.${c.level}.hi`] = fin(c.ci95[1]); });
  b.consecutive.forEach(c => { const k = `boot.inc_${c.from}_${c.to}`; q[k + '.mean'] = fin(c.meanDiff); q[k + '.lo'] = fin(c.ci95Diff[0]); q[k + '.hi'] = fin(c.ci95Diff[1]); q[k + '.or_median'] = fin(c.oddsRatioMedian); });
  b.largestIncrementFrequency.forEach(f => { q[`boot.top_${f.from}_${f.to}.freq`] = fin(f.frequency); });
  return q;
}
export const isPName = name => !name.startsWith('cells.') && /(^|\.)p(_raw|_holm)?$/.test(name);

// Karşılaştırma: |a−e| ≤ abs + rel·max(|a|,|e|). İkisi de null (sonlu değil) ise eşit sayılır.
export function compareQuantities(expected, actual, tol = TOLERANCE, names = null) {
  const rows = [], list = names || Object.keys(expected);
  for (const name of list) {
    const e = expected[name], a = actual[name];
    if (a === undefined) { rows.push({ name, expected: e ?? null, actual: null, absDiff: null, relDiff: null, ok: false, missing: true }); continue; }
    if (e === null || e === undefined || a === null) { const ok = (e ?? null) === (a ?? null); rows.push({ name, expected: e ?? null, actual: a, absDiff: ok ? 0 : null, relDiff: ok ? 0 : null, ok }); continue; }
    const d = Math.abs(a - e), m = Math.max(Math.abs(a), Math.abs(e)), p = isPName(name);
    const ok = d <= (p ? tol.p_abs : tol.abs) + (p ? tol.p_rel : tol.rel) * m;
    rows.push({ name, expected: e, actual: a, absDiff: d, relDiff: m > 0 ? d / m : 0, ok });
  }
  const bad = rows.filter(r => !r.ok), num = rows.filter(r => r.absDiff !== null);
  return { rows, compared: rows.length, mismatches: bad, ok: bad.length === 0, maxAbs: num.length ? Math.max(...num.map(r => r.absDiff)) : 0, maxRel: num.length ? Math.max(...num.map(r => r.relDiff)) : 0,
    worst: num.length ? num.reduce((a, b) => (b.relDiff > a.relDiff ? b : a)).name : null };
}

// Kanonik özet: anahtarlar sıralı, sayılar 9 anlamlı basamağa yuvarlı → makineler arası son-bit farkları özeti bozmaz.
export const roundSig = (v, d = 9) => (typeof v === 'number' && Number.isFinite(v) ? Number(v.toPrecision(d)) : v);
export function canonicalQuantities(q) { return JSON.stringify(Object.fromEntries(Object.keys(q).sort().map(k => [k, roundSig(q[k])]))); }
export const resultsDigest = q => sha256Hex(canonicalQuantities(q));
