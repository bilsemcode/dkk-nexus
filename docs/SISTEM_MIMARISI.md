# Sistem Mimarisi (hedef + mevcut durum)

```
 Katılımcı deneyi (/ — KORUNAN, değiştirilmez)      NEXUS laboratuvarları (salt-okunur)
 ───────────────────────────────┐                   ┌──────────────────────────────────────┐
  yalnızca üretimde yazar        │                   │ lab/integrity  lab/threshold  lab/…  │
  (BU DEPODA mock'a bağlı)       │                   │ Web Worker (istatistik/ABM)          │
                                 ▼                   └──────────▲───────────────────────────┘
                      Google Sheets (üretim, depo dışı)         │ yalnızca anlık görüntü
                                 │  manuel/yetkili dışa aktarım  │ (manifest + SHA-256, kanal etiketi)
                                 └──────────► data/snapshots/*.json  ◄─ real_field | prepared_demo | sandbox_sim
```

## Katmanlar
1. **Toplama (dokunulmaz):** eski deney sayfası + Apps Script. Bu depoda uç noktalar `127.0.0.1:8787` mock'a çevrildi (DECISIONS D-03). Üretime bağlantı ayrı onay ister.
2. **Anlık görüntü:** analiz girdisi yalnızca manifestli dosya. `real_field` kanalı ancak provenans doğrulaması (`provenance.verified`) ile atanır.
3. **Hesaplama:** saf ES modülleri (`src/core`), bağımlılıksız; tarayıcıda Web Worker, Node'da test. Bu modüller `fetch`/ağ API'si kullanmaz (test edilecek).

## Uygulanan modüller (`src/core`)
- `stats/linalg.js, logistic.js` — IRLS lojistik, CR1 küme-sağlam kovaryans, Wald, Holm, χ² / normal dağılım.
- `threshold/analyze.js` — modeller (doğrusal, ikinci derece, hinge 1/2/3, kategorik), doğrusal olmama Wald testi, ardışık geçişler, küme-bootstrap, karar kuralı, sınırlılık metinleri.
- `integrity/origin.js, quality.js, manifest.js` — kanal eşleme + saha kapısı, kalite bayrakları (silme yok), SHA-256 manifest.
- `tools/mock-server.js` — yalnızca-bellek mock.

## Kararlar
- **Çerçeve yok:** mevcut sistem framework'süz; yeniden yazılmadı. Arayüz için gerektiğinde D3/ECharts yerel (vendored) kopya ile.
- **GLMM:** tarayıcıda güvenilir sağlanamıyor → yerel R `lme4` hattı (referans + önbellek), arayüzde "önceden hesaplanmış / canlı / önbellek" ayrımı (Aşama 2 devam).
- **Route'lar:** mevcut route'lar korunur; `/deney/` ve `/lab/*` eklenirken `/` geriye uyumlu kalır; GitHub Pages `base path` (`/dkk-nexus/`) için göreli yollar kullanılacak (henüz uygulanmadı).
- **Private repo + Pages:** private repo'daki Pages sitesinin gizli olduğu varsayılmaz; hassas veri hiç yayımlanmaz, yalnızca toplulaştırılmış anlık görüntü.
