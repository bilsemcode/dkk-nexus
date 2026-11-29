// Araştırma Merkezi kalıcı durumu (modül düzeyi): dil değişince / sayfadan dönünce korunur. Veri seti kendisi store'dadır.
export const DEFAULT_SETTINGS = { B: 1000, seed: 12345 };
export const emptyFilters = () => ({ grade: [], device: [], site: [], optionGroup: [], half: 'all' });
export const fileState = () => ({ file: null, sheet: 0, mapping: {}, conf: {}, decisionMap: {}, res: null, testMode: false, declared: { verified: false, by: '' }, manifestBusy: false });
export const S = { ...fileState(), status: 'waiting', step: '', err: '', filters: emptyFilters(), settings: { ...DEFAULT_SETTINGS }, permit: '', dpOpen: null };
export const permitCodes = () => S.permit.split(/[,;\s]+/).map(x => x.trim()).filter(Boolean);
export const provenanceOf = () => ({ verified: S.declared.verified === true && !S.testMode, source: S.declared.by || '' });
