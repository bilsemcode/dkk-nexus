// NEXUS Dynamics — kalibrasyon MİMARİSİ.
// Varsayılan: parametreler "varsayımsal"dır. Araştırmacı, DOĞRULANMIŞ kendi verisinden grup-düzeyi koşullu olasılıkları
// (5 koşul: 0/4…4/4 için P(kamusal karşı çıkma)) hesaplatıp buraya verirse, eşik dağılımı ampirik CDF'den türetilebilir.
// Bu modül hiçbir veri içermez; yalnızca bir dönüşüm ve belgelenmiş varsayımlar sağlar.

export const CALIBRATION_ASSUMPTIONS = [
  '4 kişilik statik senaryo deneyindeki yanıt olasılıkları, zamansal geçiş olasılıkları DEĞİLDİR; yalnızca "maruziyet oranı r → karar olasılığı" ilişkisi olarak yorumlanır.',
  'Ölçekleme kuralı: ajanın komşuluğundaki görünür savunucu oranı r, deneydeki k/4 oranına eşlenir (k ve k/N ayrışmadığından sayı–oran farkı yoktur sayılır).',
  'Granovetter eşik yorumu: P(karar | r) = P(θ ≤ r); yani ajan eşikleri bu CDF’ye göre dağılır. Bireysel heterojenlik grup düzeyinde çıkarılamaz.',
  'Koşullar arası olasılıklar tek yönlü monoton hâle getirilir (izotonik düzeltme); düzeltme miktarı raporlanır.',
  'Ara değerler (0, ¼, ½, ¾, 1 arası) doğrusal enterpolasyonla doldurulur; bu bir yöntem varsayımıdır, ampirik gözlem değildir.',
  'p(0/4) > 0 ise bazı ajanların eşiği 0 kabul edilir; p(4/4) < 1 ise bazı ajanlar hiçbir maruziyette savunmaz (θ = ∞).',
  'Ağ yapısı, güncelleme sırası ve heterojenlik deneyden tahmin edilemez; kullanıcı varsayımıdır.',
];
export const KNOTS = [0, 0.25, 0.5, 0.75, 1];

// Havuz-komşu-ihlalci algoritması (PAVA) — artan izotonik regresyon
export function isotonicIncreasing(y, w = y.map(() => 1)) {
  const blocks = y.map((v, i) => ({ v, w: w[i], n: 1 }));
  const out = [];
  for (const b of blocks) {
    out.push({ ...b });
    while (out.length > 1 && out[out.length - 2].v > out[out.length - 1].v) {
      const b2 = out.pop(), b1 = out.pop();
      out.push({ v: (b1.v * b1.w + b2.v * b2.w) / (b1.w + b2.w), w: b1.w + b2.w, n: b1.n + b2.n });
    }
  }
  return out.flatMap(b => Array(b.n).fill(b.v));
}

export function empiricalThresholdCdf(p, weights) {
  if (!Array.isArray(p) || p.length !== 5 || p.some(v => !(v >= 0 && v <= 1))) throw new Error('Kalibrasyon: 5 koşul için [0,1] aralığında olasılık gerekir');
  const F = isotonicIncreasing(p, weights);
  const adjustment = Math.max(...p.map((v, i) => Math.abs(v - F[i])));
  return { knots: KNOTS.slice(), F, input: p.slice(), maxIsotonicAdjustment: adjustment, assumptions: CALIBRATION_ASSUMPTIONS };
}

// u ~ U(0,1) → eşik θ. u > F(1) ⇒ θ = Infinity (hiçbir maruziyette savunmaz); u ≤ F(0) ⇒ θ = 0.
export function sampleThreshold(cdf, u) {
  const { knots, F } = cdf;
  if (u <= F[0]) return 0;
  if (u > F[4]) return Infinity;
  for (let i = 1; i < 5; i++) if (u <= F[i]) { const span = F[i] - F[i - 1]; return span <= 0 ? knots[i] : knots[i - 1] + (knots[i] - knots[i - 1]) * (u - F[i - 1]) / span; }
  return Infinity;
}

export function parameterSource(kind, extra = {}) {
  if (kind === 'assumed') return { kind: 'assumed', label: 'Varsayımsal parametreler (ampirik kalibrasyon yok)', ...extra };
  if (kind === 'calibrated') return { kind: 'calibrated', label: 'Kullanıcının yüklediği veriden kalibre edildi', requires: ['datasetSha256', 'dataOrigin'], ...extra };
  throw new Error('parameterSource: assumed | calibrated');
}
