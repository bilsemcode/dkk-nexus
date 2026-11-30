// SchoolLab etkinlik durumu: yalnızca bu tarayıcı oturumunun belleğinde (modül düzeyi) tutulur; depoya yazılmaz, hiçbir yere gönderilmez.
// Sayfa yenilenince silinir. Araştırma deposu (store) ile HİÇ bağlantısı yoktur.
export const STEP_IDS = ['story', 'pulse', 'steps', 'model', 'plan'];
const fresh = () => ({
  step: 0, scenario: 'groupchat_photo', size: 0,
  tallies: {}, hidden: false, revealed: {}, predictions: {}, plans: {},
  model: { seeds: 2, threshold: 'mid', visibility: 'close', seed: 7 },
});
export const SL = fresh();
export function resetActivity() { const f = fresh(); const keep = { size: SL.size, step: 0 }; Object.assign(SL, f, keep); }
