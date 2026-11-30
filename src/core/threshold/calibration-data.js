// Otomatik üretildi: node verify/calibration.js — elle düzenlemeyin. Kaynak: verify/calibration-results.json (simülasyon; hiçbir araştırma verisi kullanılmadı).
// falseCritical* = bilinen gerçek "etki yok" / "logit-doğrusal" iken karar kuralının YANLIŞLIKLA "doğrusallıktan sapma (kritik geçiş desteklendi)" deme oranı (nominal α = 0,05).
export const CALIBRATION = {
 "meta": {
  "version": "nexus-calibration/1",
  "alpha": 0.05,
  "repeatsPerLevel": 6,
  "personSd": 0.8,
  "seed": 20261130
 },
 "rows": [
  {
   "G": 20,
   "reps": 1000,
   "falseCriticalNull": 0.097,
   "falseCriticalLinear": 0.103,
   "powerJump": 0.651,
   "slopeCoverage95": 0.94
  },
  {
   "G": 30,
   "reps": 1000,
   "falseCriticalNull": 0.094,
   "falseCriticalLinear": 0.077,
   "powerJump": 0.808,
   "slopeCoverage95": 0.922
  },
  {
   "G": 60,
   "reps": 1000,
   "falseCriticalNull": 0.064,
   "falseCriticalLinear": 0.063,
   "powerJump": 0.982,
   "slopeCoverage95": 0.956
  },
  {
   "G": 120,
   "reps": 500,
   "falseCriticalNull": 0.062,
   "falseCriticalLinear": 0.052,
   "powerJump": 1,
   "slopeCoverage95": 0.936
  },
  {
   "G": 240,
   "reps": 400,
   "falseCriticalNull": 0.055,
   "falseCriticalLinear": 0.06,
   "powerJump": 1,
   "slopeCoverage95": 0.955
  }
 ]
};
