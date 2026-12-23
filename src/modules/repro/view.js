// NEXUS ReproLab arayüzü.
// Bu ekran YENİ VERİ ÜRETMEZ: yüklenen veri üzerindeki ana analizin (store.analysis) tekrarlanabilirliğini ve duyarlılığını sınar.
// Veri yoksa hiçbir örnek sonuç gösterilmez. Kararlılık, sonucun doğru olduğunu kanıtlamaz; R ile doğrulama yapılmadıkça "R ile doğrulandı" denmez.
import { h, download, clear } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { stepTile } from '../../ui/track.js';
import { int, pct, num, signed } from '../../ui/format.js';
import { t, getLang } from '../../app/i18n.js';
import './strings.js';
import { lineChart, barChart, forestChart, ticksFor } from '../../ui/charts.js';
import { filterList } from '../../core/io/summary.js';
import { B_GRID } from '../../core/repro/sensitivity.js';
import { buildReproExport } from '../../core/repro/package.js';
import { getRepro, R, STAGES } from './controller.js';

const ids = new WeakMap(); let idSeq = 0; const oid = o => (o && typeof o === 'object' ? (ids.get(o) || (ids.set(o, ++idSeq), idSeq)) : String(o));
const pCell = p => (!Number.isFinite(p) ? '—' : p < 0.001 ? '<' + num(0.001, 3) : num(p, 3));
const sci = v => (v === null || v === undefined || !Number.isFinite(v) ? '—' : v === 0 ? '0' : v.toExponential(1));
const cond = k => k + '/4';
const pp = v => signed(v * 100, 1);            // oran farkı → yüzde puan
const niceCeil = (v, step) => Math.ceil(v / step - 1e-9) * step;
const KINDS = ['insufficient_data', 'reverse_effect', 'monotone_logit_linear', 'no_effect', 'nonlinear_supported'];
const kindName = k => (KINDS.includes(k) ? t('rpl.kind.' + k) : k);
const ST_ICON = { ok: 'check', bad: 'warn', na: 'info', warn: 'info' };
const st = (cls, text, extra = {}) => h('span', { class: ['st', cls], ...extra }, icon(ST_ICON[cls] || 'info', 13), text);
const scLabel = r => (r.id === 'all' ? t('rpl.sc.all') : r.id === 'no_flagged' ? t('rpl.sc.no_flagged', { n: int(r.param) }) : r.id === 'flag' ? t('rpl.sc.flag', { f: t('rpl.pf.' + r.param), n: int(r.n) })
  : r.id === 'rt_trim' ? t('rpl.sc.rt_trim', { q: r.param }) : r.id === 'half' ? t('rpl.sc.half.' + r.param) : t('rpl.sc.out.' + r.group, { v: r.param }));

export function mount(host, { store }) {
  if (!document.getElementById('res-css')) document.head.append(h('link', { id: 'res-css', rel: 'stylesheet', href: new URL('../research/research.css', import.meta.url).href }));
  if (!document.getElementById('rpl-css')) document.head.append(h('link', { id: 'rpl-css', rel: 'stylesheet', href: new URL('./repro.css', import.meta.url).href }));
  const ctl = getRepro(store), root = h('div', { class: 'view rpl view-enter' }), statusHost = h('div'), body = h('div', { class: 'rpl-body' });
  root.append(h('header', { class: 'res-head' }, h('h1', null, t('rpl.title')), h('p', { class: 'lead' }, t('rpl.lead')), h('p', { class: 'rule' }, icon('repro', 17), h('span', null, t('rpl.rule')))), statusHost, body);
  host.append(root);
  let destroyed = false, cur = { key: null, destroy: null, refresh: null }, sig = '';
  const put = (key, build) => { if (cur.key === key) return; cur.destroy?.(); const r = build(); cur = { key, destroy: r.destroy || null, refresh: r.refresh || null }; body.replaceChildren(r.node || r); };
  const message = (text, cls = '') => h('div', { class: ['banner', cls], role: cls === 'err' ? 'alert' : 'status' }, icon('info', 17), h('div', null, text));

  const emptyState = () => h('section', { class: 'card rpl-empty', 'aria-labelledby': 'rpl-e-h' }, icon('repro', 34), h('h2', { id: 'rpl-e-h' }, t('rpl.empty.title')), h('p', { class: 'note-s' }, t('rpl.empty.body')),
    h('div', { class: 'will' }, h('b', null, t('rpl.empty.will')), h('ul', null, ...[1, 2, 3, 4, 5, 6].map(i => h('li', null, icon('table', 15), t('rpl.empty.w' + i))))), h('a', { class: 'btn primary', href: '#/research' }, icon('research', 16), t('rpl.empty.cta')));

  // ——— Durum şeridi (kapsam + ilerleme) ———
  function renderStatus() {
    const { dataset: ds, analysis: an } = store.get(); clear(statusHost);
    if (!ds) return;
    const sc = an?.scoped, flt = filterList(an?.filters || {});
    const scope = sc ? [h('span', null, t('rpl.scope', { a: int(sc.decisions), b: int(sc.participants) })), h('span', null, flt.length ? t('rpl.scope.filtered', { f: flt.join(' · ') }) : t('rpl.scope.all')), an.settings ? h('span', null, t('rpl.scope.set', { B: int(an.settings.B), seed: an.settings.seed })) : null] : [];
    const line = [...scope];
    let extra = null;
    if (R.status === 'running') {
      const frac = Math.min(1, (Math.max(0, R.stageIdx) + (R.n ? R.i / R.n : 0)) / STAGES.length);
      line.push(h('span', { class: 'busy', 'data-state': 'running' }, h('i', { class: 'spin', 'aria-hidden': 'true' }), t('rpl.run.running', { stage: t('rpl.stage.' + R.stage), k: Math.max(0, R.stageIdx) + 1, m: STAGES.length })));
      line.push(h('span', { class: 'spacer' }), h('button', { class: 'btn', type: 'button', 'data-act': 'cancel', onClick: () => ctl.cancel() }, t('rpl.run.cancel')));
      extra = [h('progress', { max: 1, value: frac, 'aria-label': t('rpl.run.running', { stage: t('rpl.stage.' + R.stage), k: Math.max(0, R.stageIdx) + 1, m: STAGES.length }) }),
        h('ol', { class: 'stages' }, ...STAGES.map((s, i) => h('li', { class: i < R.stageIdx ? 'done' : i === R.stageIdx ? 'active' : '', 'data-stage': s }, h('i', { class: 'dot', 'aria-hidden': 'true' }), t('rpl.stage.' + s))))];
    } else if (R.status === 'done') {
      line.push(h('span', { class: 'okline', 'data-state': 'done' }, icon('check', 15), t('rpl.run.done', { s: num((R.result.totalMs || 0) / 1000, 1) })), h('span', { class: 'spacer' }), h('button', { class: 'btn', type: 'button', 'data-act': 'rerun', onClick: () => ctl.rerun() }, icon('repro', 15), t('rpl.run.again')));
    } else if (R.status === 'idle' && an?.status === 'done') {
      line.push(h('span', { 'data-state': 'idle' }, t('rpl.run.stopped')), h('span', { class: 'spacer' }), h('button', { class: 'btn primary', type: 'button', 'data-act': 'rerun', onClick: () => ctl.rerun() }, t('rpl.run.again')));
    }
    statusHost.append(h('div', { class: 'rpl-status', 'aria-live': 'polite' }, h('div', { class: 'line' }, ...line), ...(extra || [])));
  }

  // ——— Sonuç ekranı ———
  function results(ds, an) {
    let dead = false; const r = R.result, charts = [], ctxKey = R.key;
    const chartHost = build => { const el = h('div', { class: 'chart-host' }); queueMicrotask(() => { if (!dead) charts.push(build(el)); }); return el; };
    const card = (title, children, id, cls = '') => h('section', { class: ['card rc', cls], 'aria-labelledby': id }, h('h2', { id }, title), ...[].concat(children));
    const table = (head, rows, cap, cls = '') => h('div', { class: 'table-wrap' }, h('table', { class: ['data', cls] }, h('caption', { class: 'sr-only' }, cap), h('thead', null, h('tr', null, ...head.map((x, i) => h('th', { scope: 'col', class: i === 0 ? 'left' : '' }, x)))), h('tbody', null, ...rows)));
    const banners = [ds.testMode ? h('div', { class: 'banner test', role: 'note' }, icon('experiment', 17), h('div', null, t('rpl.test'))) : null,
      !ds.testMode && ds.channel !== 'real_field' && ds.channel !== 'unverified' ? h('div', { class: 'banner', role: 'note' }, icon('info', 17), h('div', null, t('rpl.unverified'))) : null,
      r.insufficient ? h('div', { class: 'banner', role: 'note', 'data-banner': 'insufficient' }, icon('info', 17), h('div', null, t('rpl.insufficient'))) : null,
      r.degenerate ? h('div', { class: 'banner', role: 'note', 'data-banner': 'degenerate' }, icon('info', 17), h('div', null, t('rpl.degenerate'))) : null,
      ...Object.entries(r.errors || {}).map(([k, m]) => h('div', { class: 'banner err', role: 'alert', 'data-banner': 'stage-error' }, icon('info', 17), h('div', null, t('rpl.stageError', { stage: t('rpl.stage.' + k), msg: m }))))].filter(Boolean);

    // Dış doğrulama durumları (kullanıcı raporları) — özet kutucuğu ve doğrulama kartı bunları kullanır
    const rep = tool => R.imports.reports.find(x => x.tool === tool);
    const extState = tool => { const x = rep(tool); return x ? x.status : (tool === 'R' ? 'unverified' : 'none'); };

    // Özet kutucukları (yer tutucu: dış doğrulama durumu içe aktarmada yenilenir)
    const chk = r.checks.filter(c => c.ok !== null), chkOk = chk.filter(c => c.ok).length, cc = r.crosscheck, ss = r.scenarios?.summary || null, jk = r.jackknife && !r.jackknife.skipped ? r.jackknife : null;
    // Doğrulama hattı: her adım ilgili bölüme götürür (değerler değişmedi; yalnızca sunum)
    let stepN = 0; const TGT = [ 'rpl-chk', 'rpl-ver', 'rpl-sc', 'rpl-jk', 'rpl-ver' ];
    const tile = (cls, label, value, hint) => { const i = stepN++; return stepTile({ n: i + 1, label, value, hint, state: cls === 'ok' ? 'ok' : cls === 'bad' ? 'fail' : 'none', target: TGT[i] || 'rpl-ver', cls }); };
    const tiles = h('section', { class: 'rpl-tiles track', 'aria-label': t('rpl.track') },
      tile(chkOk === chk.length ? 'ok' : 'bad', t('rpl.t.repro'), t('rpl.t.reproV', { a: chkOk, b: chk.length }), t('rpl.t.reproH')),
      cc.applicable ? tile(cc.ok ? 'ok' : 'bad', t('rpl.t.cross'), t('rpl.t.crossV', { a: cc.compared - cc.mismatches.length, b: cc.compared }), t('rpl.t.crossH', { d: sci(cc.maxRel) })) : tile('', t('rpl.t.cross'), t('rpl.t.crossNA'), t('rpl.ver.l1.' + cc.reason)),
      tile('', t('rpl.t.sens'), ss && ss.usable ? t('rpl.t.sensV', { a: ss.sameKind, b: ss.usable }) : '—', t('rpl.t.sensH')),
      tile(jk && jk.flips.length ? 'bad' : jk ? 'ok' : '', t('rpl.t.jk'), jk ? t('rpl.t.jkV', { a: jk.flips.length }) : '—', t('rpl.t.jkH')), extTileNode());
    function extTileNode() { stepN = 4; const nx = tile(extState('python') === 'pass' ? 'ok' : extState('python') === 'fail' ? 'bad' : '', t('rpl.t.ext'), t('rpl.t.extV', { p: t('rpl.st.' + extState('python')) }), t('rpl.t.extH', { r: t('rpl.st.' + extState('R')) })); nx.dataset.tile = 'ext'; return nx; }
    const paintExt = () => tiles.lastChild.replaceWith(extTileNode());

    // ——— Yeniden üretim kontrolleri ———
    const chkRows = r.checks.map(c => {
      const pill = c.ok === null ? st('na', t('rpl.chk.na')) : c.ok ? st('ok', t('rpl.chk.same')) : st('bad', t('rpl.chk.diff'));
      return h('tr', { 'data-check': c.id, 'data-ok': String(c.ok) }, h('td', { class: 'left' }, h('b', null, t('rpl.chk.' + c.id)), h('span', { class: 'sub' }, t('rpl.chk.' + c.id + '.d')), c.id === 'seed' && c.ok ? h('span', { class: 'sub' }, t(c.bootstrapChanged ? 'rpl.chk.seed.ok' : 'rpl.chk.seed.same')) : null),
        h('td', null, pill), h('td', null, c.ok === null ? '—' : int(c.compared)), h('td', { title: c.maxRel > 0 ? c.worst : '' }, c.ok === null ? '—' : sci(c.maxRel)));
    });
    const chkCard = card(t('rpl.chk.title'), [table([t('rpl.chk.col.check'), t('rpl.chk.col.result'), t('rpl.chk.col.n'), t('rpl.chk.col.diff')], chkRows, t('rpl.chk.title')), h('p', { class: 'note-s' }, t('rpl.chk.note'))], 'rpl-chk', 'wide');

    // ——— Analiz tarifi (künye hazır olunca dolar) ———
    const recSlot = h('div', { 'data-slot': 'recipe' }); let recMat = null;
    const fileInput = (accept, onFile, act) => { const inp = h('input', { type: 'file', accept, class: 'sr-only', 'data-input': act, tabindex: '-1', 'aria-hidden': 'true', onChange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) onFile(f); } }); return inp; };
    const copyBtn = text => { const b = h('button', { class: 'btn ghost copy', type: 'button', 'data-act': 'copy-hash', onClick: async () => { try { await navigator.clipboard.writeText(text); b.textContent = t('rpl.copied'); setTimeout(() => (b.textContent = t('rpl.copy')), 1400); } catch { /* panoya yazılamadı */ } } }, t('rpl.copy')); return b; };
    const errText = code => t('rpl.err.' + code);
    function paintRecipe() {
      const m = recMat, flt = filterList(an.filters || {}), imp = R.imports.recipe;
      const rows = m ? [[t('rpl.rec.dataset'), ds.name + (ds.testMode ? ' (' + t('rpl.rec.test') + ')' : '')], [t('rpl.rec.sha'), h('span', null, h('span', { class: 'mono', 'data-field': 'sha' }, m.recipe.dataset.sha256 || '—'), m.recipe.dataset.sha256 ? copyBtn(m.recipe.dataset.sha256) : null)],
        [t('rpl.rec.scope'), t('rpl.scope', { a: int(r.scope.decisions), b: int(r.scope.participants) }) + (flt.length ? ' · ' + flt.join(' · ') : '')], [t('rpl.rec.settings'), t('rpl.scope.set', { B: int(an.settings.B), seed: an.settings.seed })],
        [t('rpl.rec.version'), m.recipe.analysis_version], [t('rpl.rec.digest'), h('span', null, h('span', { class: 'mono', 'data-field': 'digest' }, m.recipe.results.digest), copyBtn(m.recipe.results.digest))]] : null;
      const cmp = imp ? (() => { const c = imp.cmp, q = c.quantities, yn = (ok, k) => h('li', { 'data-cmp': k, 'data-ok': String(ok) }, st(ok ? 'ok' : 'bad', t(ok ? 'rpl.rec.yes' : 'rpl.rec.no')), t('rpl.rec.' + k));
        const bad = q.mismatches.slice(0, 8);
        return h('div', { class: 'cmp', 'data-result': 'recipe-cmp' }, h('b', null, t('rpl.rec.cmp', { name: imp.name })),
          h('ul', null, yn(c.sameData, 'sameData'), yn(c.sameSettings, 'sameSettings'), yn(c.sameFilters, 'sameFilters'), yn(c.sameCode, 'sameCode'), yn(c.sameDigest, 'sameDigest')),
          h('p', { class: 'note-s', 'data-field': 'qsum' }, q.ok ? t('rpl.rec.qsum0', { n: q.compared }) : t('rpl.rec.qsum', { n: q.compared, m: q.mismatches.length, d: sci(q.maxRel) })),
          !c.sameData ? h('p', { class: 'note-s' }, t('rpl.rec.diffData')) : null,
          bad.length ? table([t('rpl.rec.col.q'), t('rpl.rec.col.imp'), t('rpl.rec.col.cur')], bad.map(x => h('tr', null, h('td', { class: 'left mono' }, x.name), h('td', null, x.expected === null ? '—' : sci(x.expected)), h('td', null, x.actual === null ? '—' : sci(x.actual)))), t('rpl.rec.cmp', { name: imp.name })) : null,
          q.mismatches.length > 8 ? h('p', { class: 'note-s' }, t('rpl.rec.more', { n: q.mismatches.length - 8 })) : null, h('button', { class: 'btn ghost', type: 'button', 'data-act': 'clear-recipe', onClick: () => ctl.clearRecipe() }, t('rpl.rec.clear'))); })() : null;
      clear(recSlot).append(...[m ? h('dl', { class: 'kv' }, ...rows.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])) : h('p', { class: 'note-s', 'data-state': 'manifest-wait' }, t('rpl.rec.shaWait')),
        h('p', { class: 'note-s' }, t('rpl.rec.shaNote')),
        h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', 'data-act': 'dl-recipe', disabled: !m, onClick: () => m && download('dkk-nexus-tarif.json', JSON.stringify(m.recipe, null, 2), 'application/json;charset=utf-8') }, icon('download', 16), t('rpl.rec.dl')),
          h('button', { class: 'btn', type: 'button', 'data-act': 'pick-recipe', disabled: !m, onClick: e => e.currentTarget.nextElementSibling.click() }, icon('upload', 16), t('rpl.rec.up')), fileInput('.json,application/json', f => ctl.importRecipe(f), 'recipe')),
        R.imports.recipeErr ? h('div', { class: 'banner err', role: 'alert', 'data-result': 'recipe-err' }, icon('info', 17), h('div', null, errText(R.imports.recipeErr))) : null, cmp].filter(Boolean));
    }
    const recCard = card(t('rpl.rec.title'), [h('p', { class: 'note-s' }, t('rpl.rec.note')), recSlot], 'rpl-rec', 'wide');

    // ——— Bağımsız doğrulama ———
    const verSlot = h('div', { 'data-slot': 'verification' });
    function layerReport(tool, noneKey) {
      const x = rep(tool); if (!x) return h('p', { class: 'note-s', 'data-result': tool + '-none' }, t(noneKey));
      const cls = x.status === 'pass' ? 'ok' : x.status === 'fail' ? 'bad' : 'warn', env = [x.toolVersion ? tool + ' ' + x.toolVersion : tool, ...Object.entries(x.packages).map(([k, v]) => k + ' ' + v)].join(', ');
      return h('div', { class: 'rc', 'data-result': tool + '-' + x.status }, h('div', { class: 'vh' }, st(cls, x.status === 'pass' ? t('rpl.ver.pass', { a: x.compared - x.mismatches.length, b: x.compared }) : x.status === 'fail' ? t('rpl.ver.fail', { names: x.mismatches.slice(0, 4).join(', ') }) : t('rpl.ver.unbound'))),
        h('p', { class: 'note-s' }, t('rpl.ver.env', { env }) + (x.finishedAt ? ' · ' + t('rpl.ver.when', { d: x.finishedAt.slice(0, 19).replace('T', ' ') + ' UTC' }) : '')), x.missing.length ? h('p', { class: 'note-s' }, t('rpl.ver.missing', { n: x.missing.length })) : null,
        !x.consistent ? h('p', { class: 'note-s' }, t('rpl.ver.inconsistent')) : null, h('button', { class: 'btn ghost', type: 'button', 'data-act': 'remove-report', 'data-tool': tool, onClick: () => ctl.clearReport(tool) }, t('rpl.ver.remove')));
    }
    function paintVer() {
      const l1 = cc.applicable ? (() => { const detail = h('details', null, h('summary', null, t('rpl.ver.l1.detail')), h('div', { class: 'table-wrap scroll-y' }, h('table', { class: 'data q', 'data-table': 'crosscheck' }, h('caption', { class: 'sr-only' }, t('rpl.ver.l1.detail')),
        h('thead', null, h('tr', null, ...[t('rpl.ver.col.q'), t('rpl.ver.col.main'), t('rpl.ver.col.ind'), t('rpl.ver.col.diff'), t('rpl.ver.col.ok')].map((x, i) => h('th', { scope: 'col', class: i === 0 ? 'left' : 'num' }, x)))),
        h('tbody', null, ...(cc.rows || []).map(q => h('tr', { class: q.ok ? '' : 'badrow' }, h('td', { class: 'left mono' }, q.name), h('td', { class: 'num' }, q.expected === null ? '—' : sci(q.expected)), h('td', { class: 'num' }, q.actual === null ? '—' : sci(q.actual)), h('td', { class: 'num' }, sci(q.relDiff)), h('td', { class: 'num' }, q.ok ? '✓' : '✗')))))));
        return [h('div', { class: 'vh' }, st(cc.ok ? 'ok' : 'bad', t(cc.ok ? 'rpl.ver.l1.ok' : 'rpl.ver.l1.bad', { a: cc.compared - cc.mismatches.length, b: cc.compared }), { 'data-status': cc.ok ? 'ok' : 'bad' })), h('p', { class: 'note-s' }, t('rpl.ver.l1.d', { d: sci(cc.maxRel) })), h('p', { class: 'note-s' }, t('rpl.ver.l1.lim')), detail]; })()
        : [h('div', { class: 'vh' }, st('na', t('rpl.ver.l1.na') + ': ' + t('rpl.ver.l1.' + cc.reason), { 'data-status': 'na' }))];
      clear(verSlot).append(...[
        h('div', { class: 'vrow', 'data-layer': 'internal' }, h('div', { class: 'vh' }, h('b', null, t('rpl.ver.l1'))), ...l1),
        h('div', { class: 'vrow', 'data-layer': 'python' }, h('div', { class: 'vh' }, h('b', null, t('rpl.ver.l2'))), layerReport('python', 'rpl.ver.py.none')),
        h('div', { class: 'vrow', 'data-layer': 'r' }, h('div', { class: 'vh' }, h('b', null, t('rpl.ver.l3')), !rep('R') ? st('warn', t('rpl.st.unverified'), { 'data-status': 'unverified' }) : null), layerReport('R', 'rpl.ver.r.none')),
        h('div', { class: 'vrow', 'data-layer': 'glmm' }, h('div', { class: 'vh' }, h('b', null, t('rpl.ver.l4')), st('na', t('rpl.ver.l4.s'), { 'data-status': 'not-implemented' })), h('p', { class: 'note-s' }, t('rpl.ver.l4.d'))),
        h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', 'data-act': 'dl-package', disabled: !an.manifest, onClick: async e => { const b = e.currentTarget; b.disabled = true; try { const p = await ctl.makePackage(); if (p) download('dkk-nexus-dogrulama-paketi.zip', p.zip, 'application/zip'); } finally { b.disabled = !an.manifest; } } }, icon('download', 16), t('rpl.ver.pkg')),
          h('button', { class: 'btn', type: 'button', 'data-act': 'pick-report', disabled: !an.manifest, onClick: e => e.currentTarget.nextElementSibling.click() }, icon('upload', 16), t('rpl.ver.up')), fileInput('.json,application/json', f => ctl.importReport(f), 'report')),
        !an.manifest ? h('p', { class: 'note-s' }, t('rpl.ver.pkgWait')) : null, R.imports.reportErr ? h('div', { class: 'banner err', role: 'alert', 'data-result': 'report-err' }, icon('info', 17), h('div', null, errText(R.imports.reportErr))) : null,
        h('p', { class: 'note-s' }, t('rpl.ver.pkgNote')), h('p', { class: 'note-s' }, t('rpl.ver.byUser'))].filter(Boolean));
      paintExt();
    }
    const verCard = card(t('rpl.ver.title'), [h('p', { class: 'note-s' }, t('rpl.ver.note')), verSlot], 'rpl-ver', 'wide');

    // ——— Tohum duyarlılığı ———
    const seedCard = !(r.seeds) ? null : (() => {
    const sd = r.seeds, topMax = sd.topIncrementCounts.reduce((a, b) => (b.runs > a.runs ? b : a)), maxMove = Math.max(...sd.increments.flatMap(i => [i.lo.max - i.lo.min, i.hi.max - i.hi.min]));
    const rng = (a, f) => (a ? `${f(a.min)} – ${f(a.max)}` : '—');
    const seedRows = sd.increments.map(i => h('tr', { 'data-inc': i.from }, h('td', { class: 'left' }, cond(i.from) + ' → ' + cond(i.to)), h('td', null, `[${pp(i.base.lo)}; ${pp(i.base.hi)}]`), h('td', null, rng(i.lo, pp)), h('td', null, rng(i.hi, pp)), h('td', null, rng(i.freq, v => pct(v, 0)))));
    const mixed = sd.topIncrementCounts.filter(x => x.runs > 0);
    return card(t('rpl.seed.title'), [h('p', { class: 'note-s' }, t('rpl.seed.note', { K: sd.K })), table([t('rpl.seed.col.step'), t('rpl.seed.col.base'), t('rpl.seed.col.lo'), t('rpl.seed.col.hi'), t('rpl.seed.col.freq')], seedRows, t('rpl.seed.title')),
      h('p', { class: 'note-s', 'data-field': 'seed-max' }, t('rpl.seed.max', { pp: num(maxMove * 100, 1) })),
      h('p', { class: 'note-s', 'data-field': 'seed-top' }, mixed.length === 1 ? t('rpl.seed.top', { from: topMax.from, to: topMax.to, runs: topMax.runs, K: sd.K }) : t('rpl.seed.topMixed', { list: mixed.map(x => `${cond(x.from)}→${cond(x.to)}: ${x.runs}/${sd.K}`).join('; ') })),
      chartHost(el => barChart(el, { height: 190, ariaLabel: t('rpl.aria.seedTop'), categories: sd.topIncrementCounts.map(x => cond(x.from) + '→' + cond(x.to)), y: { max: sd.K, format: v => int(v) }, groups: [{ name: t('rpl.seed.topY'), color: 'var(--s1)', values: sd.topIncrementCounts.map(x => x.runs) }] }))], 'rpl-seed');
  })();

    // ——— Bootstrap sayısı ———
    const bCard = !(r.bgrid) ? null : (() => {
    const bg = r.bgrid, bmax = niceCeil(Math.max(...bg.flatMap(x => x.increments.map(i => i.width * 100))) * 1.15, 1);
    return card(t('rpl.b.title'), [h('p', { class: 'note-s' }, t('rpl.b.note', { B: int(an.settings.B) })), chartHost(el => lineChart(el, { height: 270, ariaLabel: t('rpl.b.aria'), endLabels: false,
      series: [0, 1, 2, 3].map(k => ({ name: cond(k) + ' → ' + cond(k + 1), color: `var(--s${k + 1})`, values: bg.map(x => x.increments[k].width * 100), dash: k === 3 ? '6 4' : k === 2 ? '2 3' : undefined })),
      x: { min: 0, max: bg.length - 1, ticks: bg.map((_, i) => i), title: t('rpl.b.x'), format: i => int(B_GRID[i]) }, y: { min: 0, max: bmax, ticks: ticksFor(0, bmax, 5), format: v => num(v, 0), detailFormat: v => num(v, 1), title: t('rpl.b.y') }, tooltipX: i => t('rpl.b.x') + ' ' + int(B_GRID[i]) }))], 'rpl-b');
  })();

    // ——— Senaryolar ———
    const scCard = !(r.scenarios) ? null : (() => {
    const scs = r.scenarios.results, base = scs[0], withSlope = scs.filter(x => x.slope && !x.unchanged || x.id === 'all');
    const vs = x => (x.id === 'all' ? st('na', t('rpl.sc.base')) : x.unchanged ? st('na', t('rpl.sc.unchanged')) : x.kind === 'insufficient_data' ? st('warn', t('rpl.sc.insufficient')) : x.kind === base.kind ? st('ok', t('rpl.sc.same')) : st('bad', t('rpl.sc.differs')));
    const scRows = scs.map(x => h('tr', { 'data-scenario': x.id + ':' + (x.param ?? ''), 'data-kind': x.kind, 'data-vs': x.id === 'all' ? 'base' : x.unchanged ? 'unchanged' : x.kind === base.kind ? 'same' : 'differs' },
      h('td', { class: 'left' }, scLabel(x)), h('td', null, int(x.decisions)), h('td', null, int(x.participants)), h('td', null, x.slope ? `${num(x.slope.est, 3)} [${num(x.slope.lo, 3)}; ${num(x.slope.hi, 3)}]` : '—'), h('td', null, x.slope ? pCell(x.slope.p) : '—'), h('td', null, x.nonlin ? pCell(x.nonlin.p) : '—'), h('td', null, kindName(x.kind)), h('td', null, vs(x))));
    const forestRows = withSlope.map(x => ({ label: scLabel(x), est: x.slope.est, lo: x.slope.lo, hi: x.slope.hi, base: x.id === 'all', note: kindName(x.kind) }));
    const fmin = Math.min(...forestRows.map(x => x.lo)), fmax = Math.max(...forestRows.map(x => x.hi)), padx = (fmax - fmin) * 0.06 || 0.01;
    const sumTxt = ss.usable ? t('rpl.sc.summary', { usable: ss.usable, dir: ss.sameDirection, kind: ss.sameKind }) : t('rpl.sc.summary0');
    return card(t('rpl.sc.title'), [h('p', { class: 'note-s' }, t('rpl.sc.note')), h('p', { class: 'verdict-s', 'data-field': 'sc-summary' }, sumTxt),
      base.slope ? chartHost(el => forestChart(el, { ariaLabel: t('rpl.sc.aria'), labelTitle: t('rpl.sc.labelTitle'), rows: forestRows, ref: { value: base.slope.est, label: '' }, x: { min: fmin - padx, max: fmax + padx, title: t('rpl.sc.x'), format: v => num(v, 2) }, detail: x => `${num(x.est, 3)} [${num(x.lo, 3)}; ${num(x.hi, 3)}]` })) : null,
      table([t('rpl.sc.col.sc'), t('rpl.sc.col.n'), t('rpl.sc.col.p'), t('rpl.sc.col.slope'), t('rpl.sc.col.pv'), t('rpl.sc.col.nl'), t('rpl.sc.col.kind'), t('rpl.sc.col.vs')], scRows, t('rpl.sc.title'))], 'rpl-sc', 'wide');
  })();

    // ——— Tek katılımcı etkisi ———
    const jkCard = !(jk) ? null : (() => {
    const jkTile = (label, value, hint) => h('div', { class: 'stat' }, h('div', { class: 'stat-v sm' }, value), h('div', { class: 'stat-l' }, label), hint ? h('div', { class: 'stat-h' }, hint) : null);
    return card(t('rpl.jk.title'), [h('p', { class: 'note-s' }, t('rpl.jk.note')),
      h('div', { class: 'jk-tiles', 'data-block': 'jackknife' }, jkTile(t('rpl.jk.full'), num(jk.full.est, 3), pCell(jk.full.p) && 'p ' + pCell(jk.full.p)), jkTile(t('rpl.jk.range'), `${num(jk.min, 3)} – ${num(jk.max, 3)}`, null),
        jkTile(t('rpl.jk.se'), num(jk.jackknifeSE, 4), t('rpl.jk.seNote', { se: num(jk.full.se, 4) })), jkTile(t('rpl.jk.flips'), int(jk.flips.length), null)),
      h('p', { class: 'note-s', 'data-field': 'jk-flips' }, jk.flips.length ? t('rpl.jk.flipsSome', { list: jk.flips.slice(0, 10).join(', ') + (jk.flips.length > 10 ? ' …' : '') }) : t('rpl.jk.flipsNone')),
      h('h3', null, t('rpl.jk.top', { n: jk.top.length })), table([t('rpl.jk.col.code'), t('rpl.jk.col.delta'), t('rpl.jk.col.kind')], jk.top.map(x => h('tr', { 'data-code': x.code }, h('td', { class: 'left mono' }, x.code), h('td', null, signed(x.delta, 4)), h('td', null, kindName(x.kind)))), t('rpl.jk.title')),
      h('p', { class: 'note-s' }, t('rpl.jk.codeNote'))], 'rpl-jk');
  })();

    // ——— Bölünmüş-yarı ———
    const spCard = !(r.split) ? null : (() => {
    const sp = r.split, sm = sp.summary, meter = (label, a, b) => h('div', { class: 'meter' }, h('span', null, label), h('div', { class: 'bar', role: 'img', 'aria-label': label + ': ' + t('rpl.sp.of', { a, b }) }, h('i', { style: { width: (b ? 100 * a / b : 0) + '%' } })), h('b', null, t('rpl.sp.of', { a, b })));
    return card(t('rpl.sp.title'), sm ? [h('p', { class: 'note-s' }, t('rpl.sp.note', { M: sp.M, h: sp.half })), h('div', { class: 'rc', 'data-block': 'split' }, meter(t('rpl.sp.sign'), sm.sameSign, sm.valid), meter(t('rpl.sp.kind'), sm.sameKind, sm.valid), meter(t('rpl.sp.both'), sm.bothSignificant, sm.valid), meter(t('rpl.sp.one'), sm.oneSignificant, sm.valid), meter(t('rpl.sp.none'), sm.neitherSignificant, sm.valid)),
      h('p', { class: 'note-s' }, t('rpl.sp.est') + ': ' + (sm.estRange ? `${num(sm.estRange.min, 3)} – ${num(sm.estRange.max, 3)}` : '—')), h('p', { class: 'note-s' }, t('rpl.sp.diff', { m: num(sm.diffMedian, 3), p: num(sm.diffP95, 3) }))] : h('p', { class: 'note-s' }, t('rpl.sp.none2')), 'rpl-sp');
  })();

    // ——— Sınırlılıklar, yöntem, dışa aktarım ———
    const lim = h('section', { class: 'card rc', 'aria-labelledby': 'rpl-l' }, h('h2', { id: 'rpl-l' }, t('rpl.lim.title')), h('ul', { class: 'lim' }, ...[1, 2, 3, 4, 5].map(i => h('li', null, t('rpl.lim.' + i)))));
    const how = h('details', { class: 'card how' }, h('summary', null, h('span', { class: 'sum-l' }, icon('info', 18), h('b', null, t('rpl.how.title')))), h('div', { class: 'how-grid' }, ...[1, 2, 3, 4].map(i => h('div', null, h('h3', null, t('rpl.how.' + i + 'h')), h('p', { class: 'note-s' }, t('rpl.how.' + i + 'p'))))));
    const exp = h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', 'data-act': 'export', onClick: () => { const st0 = store.get(); download('dkk-nexus-repro.json', JSON.stringify(buildReproExport({ dataset: st0.dataset, manifest: st0.analysis.manifest, integrity: st0.analysis.integrity, scoped: st0.analysis.scoped, settings: st0.analysis.settings, filters: st0.analysis.filters, repro: R.result, reports: R.imports.reports }), null, 2), 'application/json;charset=utf-8'); } }, icon('download', 16), t('rpl.ex.json')), h('span', { class: 'note-s' }, t('rpl.ex.note')));

    const node = h('div', { class: 'rpl-stack', 'data-run': ctxKey }, ...banners, tiles, h('div', { class: 'rpl-grid' }, chkCard, recCard, verCard, seedCard, bCard, scCard, jkCard, spCard), lim, how, exp);
    paintVer(); paintRecipe();
    ctl.material().then(m => { if (!dead && m) { recMat = m; paintRecipe(); } });
    let lastSig = '';
    const refresh = () => {
      const s = JSON.stringify([R.imports.reports.map(x => [x.tool, x.status, x.name]), R.imports.recipe && [R.imports.recipe.name, R.imports.recipe.cmp.sameDigest], R.imports.recipeErr, R.imports.reportErr, !!store.get().analysis.manifest]);
      if (s === lastSig) return; lastSig = s;
      if (!recMat && store.get().analysis.manifest) ctl.material().then(m => { if (!dead && m) { recMat = m; paintRecipe(); } });
      Object.assign(an, store.get().analysis); paintVer(); paintRecipe();
    };
    lastSig = JSON.stringify([[], null, '', '', !!an.manifest]);
    return { node, refresh, destroy() { dead = true; charts.forEach(c => c.destroy?.()); } };
  }

  function render() {
    if (destroyed) return;
    renderStatus();
    const { dataset: ds, analysis: an } = store.get();
    if (!ds) { ctl.ensure(); put('empty', () => ({ node: emptyState() })); return; }
    if (an.status === 'error') { put('error:' + an.error, () => ({ node: message(t('rpl.noAnalysis') + ' ' + (an.error || ''), 'err') })); return; }
    if (an.status !== 'done' || !an.scoped?.threshold) { put('busy:' + an.status, () => ({ node: message(t('rpl.waiting')) })); return; }
    ctl.ensure();
    if (R.status === 'done' && R.result) { const key = 'done:' + R.key + ':' + getLang(); if (cur.key === key) { cur.refresh?.(); return; } put(key, () => results(ds, an)); return; }
    if (R.status === 'error') { put('rerr:' + R.error, () => ({ node: message(t('rpl.run.error', { msg: R.error }), 'err') })); return; }
    put('running:' + R.key + ':' + getLang(), () => ({ node: message(t('rpl.run.wait')) })); // ilerleme yalnızca durum şeridinde (çift ve donmuş gösterge olmasın)
  }
  ctl.setListener(render); const un = store.subscribe(render); render();
  return { destroy() { destroyed = true; ctl.setListener(null); un(); cur.destroy?.(); } };
}
