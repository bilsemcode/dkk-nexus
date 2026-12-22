// NEXUS Eşik Analizi arayüzü.
// Bu ekran YENİ İSTATİSTİK HESAPLAMAZ: Araştırma Merkezi'nin ürettiği store.analysis.scoped.threshold alanını sunar
// (model eğrileri yalnızca o alandaki katsayılardan türetilir). Veri yoksa hiçbir örnek sonuç gösterilmez.
import { h, download } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { int, pct, num, signed } from '../../ui/format.js';
import { t, getLang } from '../../app/i18n.js';
import './strings.js';
import '../research/strings.js';
import { lineChart, barChart, ticksFor } from '../../ui/charts.js';
import { fittedCurve, slopeOddsRatio, modelRows, deltaBand, MODEL_ORDER } from '../../core/threshold/present.js';
import { fewClustersCaution } from '../../core/threshold/caution.js';
import { buildThresholdExport } from '../../core/io/pipeline.js';
import { filterList } from '../../core/io/summary.js';
import { glmmState, onGlmm } from './glmm-client.js';
import { GLMM_VALIDATION } from '../../core/threshold/glmm.js';
import { tabs } from '../../ui/tabs.js';

export const THR_UI = { tab: 'tests' }; // ayrıntı sekmesi (sayfa değişince korunur)

const niceCeil = (v, step) => Math.ceil(v / step - 1e-9) * step;
const CURVES = ['quadratic', 'hinge1', 'hinge2', 'hinge3'];            // kategorik model gözlenen oranlara tam uyduğundan ayrıca çizilmez
const ids = new WeakMap(); let idSeq = 0; const oid = o => (o && typeof o === 'object' ? (ids.get(o) || (ids.set(o, ++idSeq), idSeq)) : String(o));
// p değeri: tablo hücresinde "0,012" / "<0,001"; cümle içinde "= 0,012" / "< 0,001"
const pCell = p => (!Number.isFinite(p) ? '—' : p < 0.001 ? '<' + num(0.001, 3) : num(p, 3));
const pText = p => (!Number.isFinite(p) ? '—' : p < 0.001 ? '< ' + num(0.001, 3) : '= ' + num(p, 3));
const cond = k => t('thr.cond', { k });

export function mount(host, { store }) {
  if (!document.getElementById('res-css')) document.head.append(h('link', { id: 'res-css', rel: 'stylesheet', href: new URL('../research/research.css', import.meta.url).href }));
  if (!document.getElementById('thr-css')) document.head.append(h('link', { id: 'thr-css', rel: 'stylesheet', href: new URL('./threshold.css', import.meta.url).href }));
  const root = h('div', { class: 'view thr view-enter' }), body = h('div', { class: 'thr-body' });
  root.append(h('header', { class: 'res-head' }, h('h1', null, t('thr.title')), h('p', { class: 'lead' }, t('thr.lead')), h('p', { class: 'rule' }, icon('threshold', 17), h('span', null, t('thr.rule')))), body);
  host.append(root);
  let destroyed = false, cur = { key: null, destroy: null }, curve = 'none';

  const put = (key, build) => { if (cur.key === key) return; cur.destroy?.(); const r = build(); cur = { key, destroy: r.destroy || null }; body.replaceChildren(r.node || r); };

  // ——— Veri yok / bekleme ———
  const emptyState = () => h('section', { class: 'card thr-empty', 'aria-labelledby': 'thr-e-h' },
    icon('threshold', 34), h('h2', { id: 'thr-e-h' }, t('thr.empty.title')), h('p', { class: 'note-s' }, t('thr.empty.body')),
    h('div', { class: 'will' }, h('b', null, t('thr.empty.will')), h('ul', null, ...[1, 2, 3, 4, 5, 6].map(i => h('li', null, icon('table', 15), t('thr.empty.w' + i))))),
    h('a', { class: 'btn primary', href: '#/research' }, icon('research', 16), t('thr.empty.cta')));
  const message = (key, cls = '') => h('div', { class: ['banner', cls], role: cls === 'err' ? 'alert' : 'status' }, icon('info', 17), h('div', null, key));

  // Az katılımcı uyarısı: ölçülmüş kalibrasyon tablosundan (core/threshold/caution.js); motor sonucunu değiştirmez
  function fewBanner(th) {
    const f = fewClustersCaution(th.clusters); if (!f) return null;
    const P = { G: int(f.G), R: f.design.repeatsPerLevel, sd: num(f.design.personSd, 1), refG: int(f.ref.G), fc: pct(f.ref.falseCritical, 1), nom: pct(f.nominal, 0), cov: pct(f.ref.coverage95, 1) };
    const text = t('thr.few', P) + (f.belowRange ? t('thr.few.below', P) : '') + (th.kind === 'nonlinear_supported' ? t('thr.few.verdict') : '') + t('thr.few.src');
    return h('div', { class: 'banner', role: 'note', 'data-field': 'few-clusters', 'data-level': f.level, 'data-g': String(f.G) }, icon('info', 17), h('div', null, h('b', null, t('thr.few.title') + '. '), text));
  }

  // ——— Sonuç ekranı ———
  function results(ds, an) {
    let dead = false; const sc = an.scoped, th = sc.threshold, charts = [];
    const chartHost = build => { const el = h('div', { class: 'chart-host' }); queueMicrotask(() => { if (!dead) charts.push(build(el)); }); return el; };
    const card = (title, children, id, cls = '') => h('section', { class: ['card rc', cls], 'aria-labelledby': id }, h('h2', { id }, title), ...[].concat(children));
    const table = (head, rows, cap, cls = '') => h('div', { class: 'table-wrap' }, h('table', { class: ['data', cls] }, h('caption', { class: 'sr-only' }, cap),
      h('thead', null, h('tr', null, ...head.map((x, i) => h('th', { scope: 'col', class: i === 0 ? 'left' : '' }, x)))), h('tbody', null, ...rows)));
    const enough = th.cells.every(c => c.n >= 30) && th.models;

    // Banner'lar
    const banners = [ds.testMode ? h('div', { class: 'banner test', role: 'note' }, icon('experiment', 17), h('div', null, t('thr.test'))) : null,
      !ds.testMode && ds.channel !== 'real_field' && ds.channel !== 'unverified' ? h('div', { class: 'banner', role: 'note' }, icon('info', 17), h('div', null, t('thr.unverified'))) : null,
      fewBanner(th)].filter(Boolean);

    // Kapsam şeridi
    const flt = filterList(an.filters || sc.filters || {}), running = an.status === 'running';
    const scope = h('div', { class: 'scope', 'aria-live': 'polite' },
      !ds.testMode && ds.channel === 'unverified' ? h('span', null, t('res.ch.unverified')) : null,
      h('span', null, t('thr.scope', { a: int(sc.decisions), b: int(sc.participants) })),
      h('span', null, flt.length ? t('thr.scope.filtered', { f: flt.join(' · ') }) : t('thr.scope.all')),
      an.settings ? h('span', null, t('thr.scope.set', { B: int(an.settings.B), seed: an.settings.seed })) : null,
      running ? h('span', { class: 'busy' }, h('i', { class: 'spin', 'aria-hidden': 'true' }), t('thr.status.run')) : null);

    // Sonuç + sınamalar
    const or = slopeOddsRatio(th.slope), nl = th.nonlinearity, big = th.observedIncrements?.length ? th.observedIncrements.reduce((a, b) => (b.diff > a.diff ? b : a)) : null;
    const topBoot = th.bootstrap ? [...th.bootstrap.largestIncrementFrequency].sort((a, b) => b.frequency - a.frequency)[0] : null;
    const verdictBlock = [h('p', { class: ['verdict', 'v-' + th.kind], 'data-kind': th.kind }, icon('info', 18), h('span', null, t('thr.v.' + th.kind, { p: pText(nl?.p) }))),
      th.kind === 'nonlinear_supported' && big ? h('p', { class: 'note-s' }, t('thr.largest', { from: cond(big.from), to: cond(big.to), pp: signed(big.diff * 100, 1) }) + (topBoot && topBoot.from === big.from ? ' ' + t('thr.largest.boot', { pct: pct(topBoot.frequency) }) : '')) : null];
    const testsBlock = enough ? [h('h3', null, t('thr.tests')), table([t('thr.col.test'), t('thr.est'), t('thr.se'), t('thr.chi') + ' / ' + t('thr.z'), t('thr.p')], [
      h('tr', { 'data-row': 'nonlin' }, h('td', { class: 'left' }, t('thr.nl')), h('td', null, '—'), h('td', null, '—'), h('td', null, Number.isFinite(nl?.chi2) ? t('thr.chi') + ' = ' + num(nl.chi2, 2) : '—'), h('td', null, pCell(nl?.p))),
      h('tr', { 'data-row': 'slope' }, h('td', { class: 'left' }, t('thr.slope')), h('td', null, num(th.slope.est, 3)), h('td', null, num(th.slope.se, 3)), h('td', null, Number.isFinite(th.slope.z) ? t('thr.z') + ' = ' + num(th.slope.z, 2) : '—'), h('td', null, pCell(th.slope.p))),
      or ? h('tr', { 'data-row': 'or' }, h('td', { class: 'left' }, t('thr.or')), h('td', null, num(or.or, 2)), h('td', null, '[' + num(or.lo, 2) + '; ' + num(or.hi, 2) + ']'), h('td', null, '—'), h('td', null, '—')) : null].filter(Boolean), t('thr.tests')),
      h('p', { class: 'note-s' }, t('thr.or.note'))] : [];
    // İlk ekran: sonuç cümlesi + üç özet gösterge (ayrıntılı tablo "Sınamalar" sekmesinde) + karar kuralı
    const kpi = (l, v, sub) => h('div', { class: 'thr-kpi' }, h('span', { class: 'k-l' }, l), h('b', { class: 'k-v' }, v), sub ? h('span', { class: 'k-s' }, sub) : null);
    const kpis = enough ? h('div', { class: 'thr-kpis' },
      kpi(t('thr.k.nl'), 'p ' + pText(nl?.p), Number.isFinite(nl?.chi2) ? t('thr.chi') + ' = ' + num(nl.chi2, 2) + ' · 3 sd' : null),
      or ? kpi(t('thr.k.or'), num(or.or, 2), '[' + num(or.lo, 2) + '; ' + num(or.hi, 2) + ']') : null,
      kpi(t('thr.k.n'), int(sc.participants), t('thr.k.dec', { n: int(sc.decisions) }))) : null;
    const verdictCard = card(t('thr.verdict'), [...verdictBlock, kpis, h('p', { class: 'rule in-card' }, icon('threshold', 16), h('span', null, t('thr.rule')))], 'thr-v', 'lead-card');
    const testsCard = testsBlock.length ? card(t('thr.tests'), testsBlock.slice(1), 'thr-tests', 'wide') : null;

    // Dozdan yanıta + model eğrileri
    let doseChart = null;
    const doseSpec = () => {
      const p = th.cells.map(c => c.p), boot = th.bootstrap, lo = boot ? boot.cellProbability.map(c => c.ci95[0]) : [], hi = boot ? boot.cellProbability.map(c => c.ci95[1]) : [];
      const lin = th.models?.linear ? fittedCurve(th.models.linear, 'linear') : null, sel = curve !== 'none' && th.models?.[curve] ? fittedCurve(th.models[curve], curve) : null;
      const ymax = Math.min(1, niceCeil(Math.max(...p, ...hi, ...(lin || []), ...(sel || [])) * 1.1, 0.05));
      const series = [{ name: t('thr.obs'), color: 'var(--s1)', values: p }];
      if (lin) series.push({ name: t('thr.fit.linear'), color: 'var(--s2)', values: lin, dash: '7 5', endDot: false });
      if (sel) series.push({ name: t('thr.fit', { m: t('thr.model.' + curve) }), color: 'var(--s4)', values: sel, dash: '2 4', endDot: false });
      return { height: 270, ariaLabel: t('thr.aria'), series, bands: boot ? [{ name: t('thr.band'), color: 'var(--s1)', lo, hi }] : [], endLabels: false,
        x: { min: 0, max: 4, ticks: [0, 1, 2, 3, 4], title: t('thr.x'), format: v => cond(v) }, y: { min: 0, max: ymax, ticks: ticksFor(0, ymax, 5), format: v => pct(v), detailFormat: v => pct(v, 1), title: t('thr.y') },
        tooltipX: i => t('thr.x') + ' ' + cond(i) + ' · n = ' + int(th.cells[i].n) };
    };
    const curvePick = enough ? h('div', { class: 'fgroup', role: 'group', 'aria-label': t('thr.curve') }, h('span', { class: 'flabel' }, t('thr.curve')),
      h('div', { class: 'chips' }, ...['none', ...CURVES].map(k => h('button', { class: 'fchip', type: 'button', 'data-curve': k, 'aria-pressed': String(curve === k), onClick: e => {
        curve = k; e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.curve === k))); doseChart?.update(doseSpec()); } }, k === 'none' ? t('thr.curve.none') : t('thr.model.' + k))))) : null;
    const doseCard = enough ? card(t('thr.dose'), [curvePick, chartHost(el => (doseChart = lineChart(el, doseSpec()))), h('p', { class: 'note-s' }, t('thr.dose.note'))], 'thr-d', 'lead-card') : null;

    // Model karşılaştırması
    const mrows = modelRows(th.models);
    const mcCard = enough && mrows.length ? card(t('thr.mc.title'), [table([t('thr.mc.model'), t('thr.mc.k'), t('thr.mc.ll'), t('thr.mc.aic'), t('thr.mc.dAic'), t('thr.mc.bic'), t('thr.mc.dBic'), t('thr.mc.conv')],
      mrows.map(r => h('tr', { 'data-model': r.name }, h('td', { class: 'left' }, t('thr.model.' + r.name)), h('td', null, int(r.k)), h('td', null, num(r.loglik, 1)),
        h('td', null, num(r.aic, 1), r.bestAic ? h('span', { class: 'best' }, t('thr.mc.best')) : null), h('td', null, num(r.deltaAic, 1), h('span', { class: ['band-t', 'bt-' + deltaBand(r.deltaAic)] }, t('thr.mc.band.' + deltaBand(r.deltaAic)))),
        h('td', null, num(r.bic, 1), r.bestBic ? h('span', { class: 'best' }, t('thr.mc.best')) : null), h('td', null, num(r.deltaBic, 1)),
        h('td', null, h('span', { class: ['conv', r.separation ? 'bad' : r.converged ? 'ok' : 'bad'] }, icon(r.separation || !r.converged ? 'warn' : 'check', 13), t(r.separation ? 'thr.mc.sep' : r.converged ? 'thr.mc.ok' : 'thr.mc.bad'))))),
      t('thr.mc.title')), h('p', { class: 'note-s' }, t('thr.mc.note'))], 'thr-m', 'wide') : null;

    // Ardışık geçişler
    const trCard = th.transitions?.length && enough ? card(t('thr.inf.title'), [table([t('thr.inf.step'), t('thr.inf.logit'), t('thr.se'), t('thr.inf.pRaw'), t('thr.inf.pHolm'), t('thr.inf.res'), t('thr.inf.diff'), t('thr.inf.ci'), t('thr.inf.h')],
      th.transitions.map((x, i) => { const o = th.observedIncrements[i], b = th.bootstrap?.consecutive?.[i], sig = Number.isFinite(x.pHolm) && x.pHolm < th.alpha;
        return h('tr', { 'data-step': i }, h('td', { class: 'left' }, cond(x.from) + ' → ' + cond(x.to)), h('td', null, signed(x.logitDiff, 2)), h('td', null, num(x.se, 2)), h('td', null, pCell(x.pRaw)), h('td', null, pCell(x.pHolm)),
          h('td', null, h('span', { class: ['sig', sig ? 'yes' : 'no'] }, icon(sig ? 'check' : 'close', 13), t(sig ? 'thr.inf.sig' : 'thr.inf.ns'))), h('td', null, signed(o.diff * 100, 1)),
          h('td', null, b ? '[' + signed(b.ci95Diff[0] * 100, 1) + '; ' + signed(b.ci95Diff[1] * 100, 1) + ']' : '—'), h('td', null, signed(o.cohensH, 2))); }), t('thr.inf.title')), h('p', { class: 'note-s' }, t('thr.inf.note'))], 'thr-t', 'wide') : null;

    // Bootstrap kararlılığı
    const bs = th.bootstrap;
    const bsCard = enough ? card(t('thr.bs.title'), bs ? [chartHost(el => barChart(el, { height: 230, ariaLabel: t('thr.bs.aria'), categories: bs.largestIncrementFrequency.map(x => cond(x.from) + '→' + cond(x.to)), x: { title: t('thr.bs.x') },
        y: { max: Math.min(1, niceCeil(Math.max(...bs.largestIncrementFrequency.map(x => x.frequency)) * 1.15, 0.1)), format: v => pct(v), detailFormat: v => pct(v, 1) }, groups: [{ name: t('thr.bs.y'), color: 'var(--s3)', values: bs.largestIncrementFrequency.map(x => x.frequency) }] })),
      h('p', { class: 'note-s' }, t('thr.bs.meta', { B: int(bs.B), g: int(bs.clusters), v: int(bs.validReplicates) })), h('p', { class: 'note-s' }, t('thr.bs.note'))] : h('p', { class: 'note-s' }, t('thr.bs.none')), 'thr-b') : null;

    // Koşul hücreleri
    const cellCard = card(t('thr.cells.title'), table([t('thr.cells.cond'), t('thr.cells.n'), t('thr.cells.k'), t('thr.cells.p'), t('thr.cells.ci')], th.cells.map((c, i) => { const b = th.bootstrap?.cellProbability?.[i];
      return h('tr', { 'data-cell': i }, h('td', { class: 'left' }, cond(c.level)), h('td', null, int(c.n)), h('td', null, int(c.k)), h('td', null, Number.isFinite(c.p) ? pct(c.p, 1) : '—'), h('td', null, b ? '[' + pct(b.ci95[0], 1) + '; ' + pct(b.ci95[1], 1) + ']' : '—')); }), t('thr.cells.title')), 'thr-c');

    // Karma etkili model (GLMM) — duyarlılık analizi; karar kuralı buna dayanmaz. Ayrı Worker'da hesaplanır, kart kendi içeriğini günceller.
    const glmmBody = h('div', { class: 'glmm-body', 'aria-live': 'polite' });
    const glmmCard = enough ? card(t('thr.glmm.title'), [h('p', { class: 'note-s' }, t('thr.glmm.lead')), glmmBody, h('p', { class: 'note-s glmm-val' }, icon('info', 14), t('thr.glmm.val.' + GLMM_VALIDATION))], 'thr-g', 'wide') : null;
    const drawGlmm = () => {
      if (dead || !glmmCard) return; const G = glmmState(oid(an.scoped), ds, an.filters);
      if (G.busy) return glmmBody.replaceChildren(h('p', { class: 'busy', 'data-state': 'running' }, h('i', { class: 'spin', 'aria-hidden': 'true' }), t('thr.glmm.busy')));
      if (G.error || !G.result) return glmmBody.replaceChildren(h('p', { class: 'banner err' }, t('thr.glmm.err', { msg: G.error || '—' })));
      const g = G.result; if (!g.ok) return glmmBody.replaceChildren(h('p', { class: 'note-s' }, t('thr.glmm.na.' + g.reason)));
      const mainNonlin = th.nonlinearity?.p, agree = Number.isFinite(mainNonlin) && ((g.nonlinLRT.p < 0.05) === (mainNonlin < 0.05));
      glmmBody.replaceChildren(
        table([t('thr.glmm.q'), t('thr.glmm.est'), t('thr.se'), t('thr.glmm.stat'), 'p'], [
          h('tr', { 'data-g': 'slope' }, h('td', { class: 'left' }, t('thr.glmm.slope')), h('td', null, num(g.slope.est, 3)), h('td', null, num(g.slope.se, 3)), h('td', null, 'z = ' + num(g.slope.z, 2)), h('td', null, pCell(g.slope.p))),
          h('tr', { 'data-g': 'or' }, h('td', { class: 'left' }, t('thr.glmm.or')), h('td', null, num(g.slope.or, 2)), h('td', null, '[' + num(g.slope.orCi95[0], 2) + '; ' + num(g.slope.orCi95[1], 2) + ']'), h('td', null, '—'), h('td', null, '—')),
          h('tr', { 'data-g': 'lrt' }, h('td', { class: 'left' }, t('thr.glmm.lrt')), h('td', null, '—'), h('td', null, '—'), h('td', null, 'χ² = ' + num(g.nonlinLRT.chi2, 2)), h('td', null, pCell(g.nonlinLRT.p))),
          h('tr', { 'data-g': 'sigma' }, h('td', { class: 'left' }, t('thr.glmm.sigma')), h('td', null, num(g.sigma, 2)), h('td', null, '—'), h('td', null, 'ICC = ' + num(g.icc, 2)), h('td', null, '—')),
        ], t('thr.glmm.title')),
        h('p', { class: ['banner', agree ? 'agree' : 'warn'], 'data-g': 'agree' }, icon(agree ? 'check' : 'info', 16), h('span', null, t(agree ? 'thr.glmm.agree' : 'thr.glmm.disagree'))),
        h('p', { class: 'note-s' }, t('thr.glmm.meta', { G: int(g.clusters), n: int(g.nobs), nq: g.nq }) + (g.converged ? '' : ' ' + t('thr.glmm.noconv'))));
    };
    const unG = onGlmm(drawGlmm); if (glmmCard) queueMicrotask(drawGlmm);

    // Yöntem + sınırlılıklar + dışa aktarma
    const how = h('details', { class: 'card how' }, h('summary', null, h('span', { class: 'sum-l' }, icon('info', 18), h('b', null, t('thr.how.title')))),
      h('div', { class: 'how-grid' }, ...[1, 2, 3, 4, 5].map(i => h('div', null, h('h3', null, t('thr.how.' + i + 'h')), h('p', { class: 'note-s' }, t('thr.how.' + i + 'p'))))));
    const lim = h('section', { class: 'card rc', 'aria-labelledby': 'thr-l' }, h('h2', { id: 'thr-l' }, t('thr.lim.title')), h('p', { class: 'note-s' }, t('thr.lim.note')), h('ul', { class: 'lim' }, ...(th.limitations || []).map((_, i) => h('li', null, t('thr.lim.' + i)))));
    const exp = h('div', { class: 'thr-export' }, h('button', { class: 'btn', type: 'button', 'data-act': 'export', onClick: () => {
      const st = store.get(), out = buildThresholdExport({ dataset: st.dataset, integrity: st.analysis.integrity, scoped: st.analysis.scoped, manifest: st.analysis.manifest, settings: st.analysis.settings, filters: st.analysis.filters });
      if (out) download('dkk-nexus-esik-analizi.json', JSON.stringify(out, null, 2), 'application/json;charset=utf-8'); } }, icon('download', 16), t('thr.ex.json')), h('span', { class: 'note-s' }, t('thr.ex.note')));

    // Yetersiz veri: model/çıkarım kartları yerine hücre tablosu ve açıklama
    // İlk sıra: sonuç + grafik birlikte; ayrıntılar sekmelerde ("Tümü" hepsini gösterir; hiçbir tablo kaldırılmadı)
    const items = [{ id: 'tests', label: t('thr.tab.tests'), icon: 'table', panels: [testsCard] }, { id: 'models', label: t('thr.tab.models'), icon: 'chart', panels: [mcCard] },
      { id: 'steps', label: t('thr.tab.steps'), icon: 'threshold', panels: [trCard, cellCard] }, { id: 'boot', label: t('thr.tab.boot'), icon: 'repro', panels: [bsCard] },
      { id: 'glmm', label: t('thr.tab.glmm'), icon: 'experiment', panels: [glmmCard] }, { id: 'method', label: t('thr.tab.method'), icon: 'info', panels: [lim, how] }, { id: 'all', label: t('thr.tab.all'), panels: [] }]
      .filter(it => it.id === 'all' || it.panels.some(Boolean));
    const tb = tabs({ state: THR_UI, key: 'tab', label: t('thr.tabs'), items });
    const lead = h('div', { class: 'thr-lead' }, verdictCard, doseCard);
    const grid = h('div', { class: 'thr-grid' }, lead, h('div', { class: 'thr-details' }, h('h2', { class: 'thr-dh' }, t('thr.details')), tb.bar), testsCard, mcCard, trCard, bsCard, cellCard, glmmCard, lim, how);
    const node = h('div', { class: 'thr-stack', 'aria-busy': String(running) }, ...banners, scope, grid, exp);
    return { node, destroy() { dead = true; unG(); charts.forEach(c => c.destroy?.()); } };
  }

  function render() {
    if (destroyed) return;
    const { dataset: ds, analysis: an } = store.get();
    if (ds && an.scoped?.threshold) { put('res:' + oid(an.scoped) + ':' + getLang() + ':' + (an.status === 'running'), () => results(ds, an)); return; }
    if (!ds) { put('empty', () => ({ node: emptyState() })); return; }
    if (an.status === 'error') { put('error:' + an.error, () => ({ node: message(t('thr.noAnalysis') + ' ' + (an.error || ''), 'err') })); return; }
    if (['running', 'reading', 'mapping', 'ready'].includes(an.status)) { put('busy:' + an.status, () => ({ node: message(t('thr.busy')) })); return; }
    put('none', () => ({ node: message(t('thr.noAnalysis')) }));
  }
  const un = store.subscribe(render); render();
  return { destroy() { destroyed = true; un(); cur.destroy?.(); } };
}
