// NEXUS Bütünlük arayüzü: kaynak/kanal, şema/doğrulama, SHA-256 künyesi, kalite bayrakları, katılımcı inceleme listesi, izin kapsamı.
// Bu ekran YENİ DENETİM ÜRETMEZ: Araştırma Merkezi'nin ürettiği store.analysis.integrity / manifest alanlarını ve yükleme sırasındaki
// doğrulama sonucunu (S.res) sunar. HİÇBİR KAYIT SİLİNMEZ; listeler yalnızca incelemek içindir.
import { h, download } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { stepTile } from '../../ui/track.js';
import { int, pct, num } from '../../ui/format.js';
import { t, getLang } from '../../app/i18n.js';
import './strings.js';
import { barChart } from '../../ui/charts.js';
import { FIELDS } from '../../core/io/schema.js';
import { verifyManifest } from '../../core/integrity/manifest.js';
import { SEVERITY_KEY, PFLAG_ORDER, sortedFlags, severityCounts, flaggedParticipants, flagTypeCounts, participantFlagsCsv, channelRows, fieldGate, siteTable, reasonCounts, checkReference } from '../../core/integrity/present.js';
import { S } from '../research/state.js';
import { fieldReq } from '../research/datapanel.js';

const ids = new WeakMap(); let idSeq = 0; const oid = o => (o && typeof o === 'object' ? (ids.get(o) || (ids.set(o, ++idSeq), idSeq)) : String(o));
const CH_COLOR = { real_field: 'var(--ok)', prepared_demo: 'var(--s2)', sandbox_sim: 'var(--s4)', unverified: 'var(--text-3)' };
const SEV_CLASS = { hata: 'sev-hata', 'uyarı': 'sev-uyari', inceleme: 'sev-inceleme' };
const LIMIT = 100, MAX_REF_BYTES = 5 * 1024 * 1024;
const L = { q: '', type: 'all' };                 // katılımcı listesi süzgeci (sayfadan dönünce korunur)
const C = { ds: null, cmp: null, recheck: null }; // künye karşılaştırma sonuçları (veri seti değişince sıfırlanır)

export function mount(host, { store }) {
  if (!document.getElementById('res-css')) document.head.append(h('link', { id: 'res-css', rel: 'stylesheet', href: new URL('../research/research.css', import.meta.url).href }));
  if (!document.getElementById('thr-css')) document.head.append(h('link', { id: 'thr-css', rel: 'stylesheet', href: new URL('../threshold/threshold.css', import.meta.url).href }));
  if (!document.getElementById('igr-css')) document.head.append(h('link', { id: 'igr-css', rel: 'stylesheet', href: new URL('./integrity.css', import.meta.url).href }));
  const root = h('div', { class: 'view thr igr view-enter' }), body = h('div', { class: 'thr-body' });
  root.append(h('header', { class: 'res-head' }, h('h1', null, t('igr.title')), h('p', { class: 'lead' }, t('igr.lead')), h('p', { class: 'rule' }, icon('integrity', 17), h('span', null, t('igr.rule')))), body);
  host.append(root);
  let destroyed = false, cur = { key: null, destroy: null };
  const put = (key, build) => { if (cur.key === key) return; cur.destroy?.(); const r = build(); cur = { key, destroy: r.destroy || null }; body.replaceChildren(r.node || r); };

  const emptyState = () => h('section', { class: 'card thr-empty', 'aria-labelledby': 'igr-e-h' },
    icon('integrity', 34), h('h2', { id: 'igr-e-h' }, t('igr.empty.title')), h('p', { class: 'note-s' }, t('igr.empty.body')),
    h('div', { class: 'will' }, h('b', null, t('igr.empty.will')), h('ul', null, ...[1, 2, 3, 4, 5, 6].map(i => h('li', null, icon('table', 15), t('igr.empty.w' + i))))),
    h('a', { class: 'btn primary', href: '#/research' }, icon('research', 16), t('igr.empty.cta')));
  const message = (text, cls = '') => h('div', { class: ['banner', cls], role: cls === 'err' ? 'alert' : 'status' }, icon('info', 17), h('div', null, text));

  function results(ds, an) {
    let dead = false; const ig = an.integrity, q = ig.quality, origin = ig.origin, charts = [], manifest = an.manifest;
    const chartHost = build => { const el = h('div', { class: 'chart-host' }); queueMicrotask(() => { if (!dead) charts.push(build(el)); }); return el; };
    const card = (title, children, id, cls = '') => h('section', { class: ['card rc', cls], 'aria-labelledby': id }, h('h2', { id }, title), ...[].concat(children));
    const table = (head, rows, cap, cls = '') => h('div', { class: 'table-wrap' }, h('table', { class: ['data', cls] }, h('caption', { class: 'sr-only' }, cap),
      h('thead', null, h('tr', null, ...head.map((x, i) => h('th', { scope: 'col', class: (i === 0 || !rows[0] || rows[0].children[i]?.classList.contains('left')) ? 'left' : null }, x)))), h('tbody', null, ...rows))); // başlık, sütunun ilk hücresiyle aynı hizada (sayılar sağda)
    const chName = c => t('res.ch.' + c), gate = fieldGate(origin), flags = sortedFlags(q.flags), sevC = severityCounts(q.flags);
    const channelKey = origin.mixed ? 'mixed' : (origin.channel || 'unverified');
    const sres = S.res, stats = sres?.stats || ds.stats || {}, aside = stats.invalid ?? 0;

    // Banner'lar + özet şeridi
    const banners = ds.testMode ? [h('div', { class: 'banner test', role: 'note' }, icon('experiment', 17), h('div', null, t('igr.test')))] : [];
    // Denetim hattı: okuma → şema → kanal → kalite → silinen → künye (değerler aynı; adıma tıklayınca ilgili bölüm açılır)
    const chState = channelKey === 'real_field' ? 'ok' : channelKey === 'prepared_demo' || channelKey === 'sandbox_sim' ? 'info' : channelKey === 'mixed' ? 'fail' : 'warn';
    const qState = sevC.hata ? 'fail' : sevC['uyarı'] ? 'warn' : sevC.inceleme ? 'info' : 'ok';
    const tiles = h('section', { class: 'igr-tiles track', 'aria-label': t('igr.track') },
      stepTile({ n: 1, label: t('igr.t.rows'), value: int(ds.rows.length), hint: t('igr.st.read'), state: 'ok', target: 'igr-s' }),
      stepTile({ n: 2, label: t('igr.t.aside'), value: int(aside), hint: t('igr.t.asideHint'), state: aside ? 'warn' : 'ok', target: 'igr-s' }),
      stepTile({ n: 3, label: t('igr.t.channel'), value: chName(channelKey), hint: gate.allowed ? t('igr.st.gateOk') : t('igr.st.gateNo'), state: chState, target: 'igr-c' }),
      stepTile({ n: 4, label: t('igr.t.flags'), value: int(q.flags.length), hint: t('igr.t.flagsHint', { a: sevC.hata, b: sevC['uyarı'], c: sevC.inceleme }), state: qState, target: 'igr-q' }),
      stepTile({ n: 5, label: t('igr.t.deleted'), value: int(q.deleted), hint: t('igr.t.deletedHint'), state: q.deleted ? 'fail' : 'ok', target: 'igr-q' }),
      stepTile({ n: 6, label: t('igr.st.sha'), value: manifest?.sha256 ? manifest.sha256.slice(0, 8) + '…' : '—', hint: t('igr.st.shaHint'), state: manifest?.sha256 ? 'ok' : 'none', target: 'igr-h' }));

    // 1) Kaynak ve kanal
    const rowsCh = channelRows(origin);
    const bar = h('div', { class: 'chbar', role: 'img', 'aria-label': rowsCh.filter(x => x.n).map(x => chName(x.channel) + ' ' + pct(x.share, 1)).join(', ') }, ...rowsCh.filter(x => x.n).map(x => h('span', { class: 'seg-ch', style: { flexGrow: String(x.n), background: CH_COLOR[x.channel] } }, x.share >= 0.14 ? chName(x.channel) : '')));
    const gateKey = gate.allowed ? 'ok' : gate.reason;
    const decl = S.declared || {}, provText = ds.testMode ? t('igr.prov.locked') : decl.verified ? t('igr.prov.declared') : t('igr.prov.notDeclared');
    const chCard = card(t('igr.ch.title'), [bar,
      table([t('igr.ch.channel'), t('igr.ch.n'), t('igr.ch.share')], rowsCh.map(x => h('tr', { 'data-channel': x.channel, class: x.n ? '' : 'zero' }, h('td', { class: 'left' }, h('span', { class: 'chdot', style: { background: CH_COLOR[x.channel] }, 'aria-hidden': 'true' }), chName(x.channel)), h('td', null, int(x.n)), h('td', null, x.n ? pct(x.share, 1) : '—'))), t('igr.ch.title')),
      h('p', { class: 'note-s' }, t('igr.ch.note')),
      origin.mixed ? h('div', { class: 'banner', role: 'alert' }, icon('warn', 17), h('div', null, t('res.ch.mixedD'))) : null,
      h('div', { class: ['gate', gate.allowed ? 'open' : 'closed'], 'data-gate': gateKey, role: 'status' }, icon(gate.allowed ? 'check' : 'warn', 18), h('div', null, h('b', null, t('igr.gate.title') + ': '), t('igr.gate.' + gateKey), gateKey === 'unverified' ? null : h('div', { class: 'note-s' }, t('igr.gate.note')), gate.allowed || gateKey === 'unverified' ? null : h('div', { class: 'note-s' }, t('igr.noField')))),
      h('div', { class: 'prov' }, h('b', null, t('igr.prov.title') + ': '), provText, decl.by && !ds.testMode ? h('span', null, ' ' + t('igr.prov.by', { by: decl.by })) : null, ' ', h('a', { href: '#/research' }, t('igr.prov.edit')))], 'igr-c', 'wide');

    // 2) Şema ve doğrulama
    const headers = S.file?.sheets?.[S.sheet]?.headers || [], map = ds.mapping || {};
    const mapRows = FIELDS.map(f => { const idx = map[f.key], mapped = idx !== undefined; return h('tr', { 'data-field': f.key, class: mapped ? '' : 'unmapped' }, h('td', { class: 'left' }, h('span', { class: 'fld' }, t('res.field.' + f.key)), h('code', null, f.key)),
      h('td', { class: 'left' }, h('span', { class: ['req', 'req-' + fieldReq(f)] }, t('res.req.' + fieldReq(f)))), h('td', { class: 'left' }, mapped ? (headers[idx] ?? '#' + (idx + 1)) : h('span', { class: 'muted' }, t('igr.sc.none'))),
      h('td', { class: 'left' }, mapped && S.conf?.[f.key] ? h('span', { class: 'conf' }, t('res.dp.conf.' + S.conf[f.key])) : null)); });
    const rc = reasonCounts(sres?.invalid || []);
    const schemaCard = card(t('igr.sc.title'), [h('p', { class: 'note-s' }, t('igr.sc.file', { f: ds.fileName || ds.name, s: ds.sheet || '—' })),
      h('div', { class: 'pills', role: 'group', 'aria-label': t('igr.sc.title') }, ...[['read', stats.total], ['valid', stats.valid], ['aside', stats.invalid], ['dup', stats.duplicates]].map(([k, v]) => h('span', { class: ['pill', k === 'aside' && v ? 'warn' : k === 'valid' ? 'ok' : ''], 'data-pill': k }, t('igr.sc.' + k) + ': ', h('b', null, int(v ?? 0))))),
      table([t('igr.sc.field'), t('igr.sc.req'), t('igr.sc.col'), t('igr.sc.how')], mapRows, t('igr.sc.title'), 'map'), h('p', { class: 'note-s' }, t('igr.sc.missing')),
      h('h3', null, t('igr.sc.reasons')),
      rc.length ? table([t('igr.sc.reasons'), t('igr.sc.reasonRows')], rc.map(x => h('tr', { 'data-reason': x.key }, h('td', { class: 'left' }, t('igr.reason.' + x.key)), h('td', null, int(x.rows)))), t('igr.sc.reasons')) : h('p', { class: 'note-s', 'data-empty': 'aside' }, t('igr.sc.noAside')),
      h('p', { class: 'note-s' }, t('igr.sc.more'))], 'igr-s', 'wide');

    // 3) SHA-256 künyesi
    const cmpBox = h('div', { class: 'cmp-box', 'aria-live': 'polite' }), recheckBox = h('div', { class: 'cmp-box', 'aria-live': 'polite' });
    const fp = x => h('code', { class: 'hash' }, x);
    const showRecheck = r => { C.recheck = r; recheckBox.replaceChildren(r ? h('div', { class: ['result', r.match ? 'ok' : 'bad'], 'data-result': 'recheck-' + (r.match ? 'match' : 'differ') }, icon(r.match ? 'check' : 'warn', 17), h('span', null, t(r.match ? 'igr.sha.recheckOk' : 'igr.sha.recheckBad'))) : ''); };
    const showCmp = r => {
      C.cmp = r; if (!r) { cmpBox.replaceChildren(); return; }
      if (!r.ok) { cmpBox.replaceChildren(h('div', { class: 'result bad', 'data-result': 'cmp-error', 'data-error': r.error }, icon('warn', 17), h('span', null, t('igr.sha.err.' + r.error)))); return; }
      cmpBox.replaceChildren(h('div', { class: ['result', r.match ? 'ok' : 'bad'], 'data-result': r.match ? 'cmp-match' : 'cmp-differ' }, icon(r.match ? 'check' : 'warn', 17), h('div', null,
        h('b', null, t(r.match ? 'igr.sha.cmp.match' : 'igr.sha.cmp.noMatch')), r.file ? h('div', { class: 'note-s' }, t('igr.sha.cmp.file', { f: r.file })) : null,
        h('div', { class: 'hashrow' }, h('span', null, t('igr.sha.cmp.expected') + ':'), fp(r.expected)), h('div', { class: 'hashrow' }, h('span', null, t('igr.sha.cmp.actual') + ':'), fp(r.actual)),
        !r.observationsMatch && r.manifestObservations !== null ? h('div', { class: 'note-s' }, t('igr.sha.cmp.obs', { a: int(r.manifestObservations), b: int(r.rowCount) })) : null, r.match ? null : h('div', { class: 'note-s' }, t('igr.sha.cmp.why')))));
    };
    const refInput = h('input', { type: 'file', class: 'sr-only', accept: '.json,application/json', tabindex: '-1', 'aria-hidden': 'true', 'data-input': 'ref', onChange: async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      if (f.size > MAX_REF_BYTES) return showCmp({ ok: false, error: 'too_big' });
      let text; try { text = await f.text(); } catch { return showCmp({ ok: false, error: 'read' }); }
      const r = await checkReference(ds.rows, text); if (!dead) showCmp({ ...r, file: f.name }); } });
    const copyBtn = h('button', { class: 'btn ghost', type: 'button', 'data-act': 'copy-hash', onClick: async e => { try { await navigator.clipboard.writeText(manifest.sha256); const b = e.currentTarget; b.replaceChildren(icon('check', 15), t('igr.sha.copied')); setTimeout(() => { if (b.isConnected) b.replaceChildren(icon('copy', 15), t('igr.sha.copy')); }, 1600); } catch { /* panoya yazılamadı */ } } }, icon('copy', 15), t('igr.sha.copy'));
    const kv = (k, v) => h('tr', null, h('th', { scope: 'row', class: 'left' }, k), h('td', { class: 'left' }, v));
    const shaBody = manifest ? [h('div', { class: 'hashrow big' }, fp(manifest.sha256), copyBtn),
      h('div', { class: 'table-wrap' }, h('table', { class: 'data kv', 'data-table': 'manifest' }, h('caption', { class: 'sr-only' }, t('igr.sha.title')), h('tbody', null,
        kv(t('igr.sha.algo'), t('igr.sha.algoV')), kv(t('igr.sha.cols'), manifest.columns.join(', ')), kv(t('igr.sha.obs'), int(manifest.observations)), kv(t('igr.sha.part'), int(manifest.participants)), kv(t('igr.sha.origin'), t('res.ch.' + manifest.data_origin)),
        kv(t('igr.sha.created'), manifest.created_at), kv(t('igr.sha.ver'), manifest.analysis_code_version ?? '—')))),
      h('p', { class: 'note-s' }, t('igr.sha.explain')), h('p', { class: 'note-s' }, t('res.r.disclaimer')),
      h('div', { class: 'btns' }, h('button', { class: 'btn', type: 'button', 'data-act': 'recheck', onClick: async () => { const r = await verifyManifest(ds.rows, manifest); if (!dead) showRecheck(r); } }, icon('reset', 16), t('igr.sha.recheck')),
        h('button', { class: 'btn', type: 'button', 'data-act': 'dl-manifest', onClick: () => download('dkk-nexus-kunye.json', JSON.stringify({ format: 'dkk-nexus-manifest/1', manifest }, null, 2), 'application/json;charset=utf-8') }, icon('download', 16), t('igr.sha.dl'))), recheckBox,
      h('h3', null, t('igr.sha.cmp.title')), h('p', { class: 'note-s' }, t('igr.sha.cmp.lead')),
      h('div', { class: 'btns' }, h('button', { class: 'btn', type: 'button', 'data-act': 'pick-ref', onClick: () => refInput.click() }, icon('file', 16), t('igr.sha.cmp.pick')), refInput), cmpBox]
      : [h('p', { class: 'note-s', role: 'status' }, h('i', { class: 'spin', 'aria-hidden': 'true' }), ' ', t('igr.sha.pending'))];
    if (C.ds === ds) { if (C.recheck) showRecheck(C.recheck); if (C.cmp) showCmp(C.cmp); } else { C.ds = ds; C.cmp = null; C.recheck = null; }
    const shaCard = card(t('igr.sha.title'), shaBody, 'igr-h', 'wide');

    const list = flaggedParticipants(ds.rows, q.participantFlags), typeC = flagTypeCounts(list), pfName = k => t('igr.pf.' + k);
    const QCHART = list.length ? h('div', { class: 'qchart' }, h('h3', null, t('igr.q.chart')), chartHost(el => barChart(el, { height: 250, ariaLabel: t('igr.q.chartAria'), categories: PFLAG_ORDER.map(pfName), x: { title: t('igr.q.chartX') }, y: { format: v => int(Math.round(v)), detailFormat: v => int(v) }, groups: [{ name: t('igr.q.chartY'), color: 'var(--s4)', values: typeC.map(x => x.participants) }] }))) : null;
    // 4) Kalite bayrakları
    const flagLine = f => {
      const detail = f.code === 'IZIN_KAPSAMI' && f.outside?.length ? t('igr.q.outside', { c: f.outside.join(', ') }) : (f.code === 'KAYNAK_UYUSMAZLIGI' || f.code === 'SURUM_FARKI') && f.message.includes(': ') ? f.message.split(': ').slice(1).join(': ') : null;
      return h('li', { class: 'flag', 'data-flag': f.code }, h('span', { class: ['sev', SEV_CLASS[f.severity]] }, t('igr.sev.' + SEVERITY_KEY[f.severity])), h('span', { class: 'flag-t' }, t('res.flag.' + f.code, { n: int(f.n ?? 0) }), detail ? h('span', { class: 'muted' }, ' — ' + detail) : null));
    };
    const info = q.info || {}, checks = [];
    if (info.optionOrderBalance) checks.push(h('tr', { 'data-check': 'order' }, h('td', { class: 'left' }, t('igr.q.order')), h('td', null, num(info.optionOrderBalance.chi2, 2) + ' · ' + int(info.optionOrderBalance.df) + ' · ' + num(info.optionOrderBalance.p, 3))));
    if (info.orderEffect && Number.isFinite(info.orderEffect.z)) checks.push(h('tr', { 'data-check': 'orderEffect' }, h('td', { class: 'left' }, t('igr.q.orderEffect')), h('td', null, num(info.orderEffect.z, 2) + ' · ' + num(info.orderEffect.p, 3))));
    const qCard = card(t('igr.q.title'), [flags.length ? h('ul', { class: 'flags' }, ...flags.map(flagLine)) : h('p', { class: 'note-s', 'data-empty': 'flags' }, t('igr.q.none')),
      checks.length ? [h('h3', null, t('igr.q.checks')), table([t('igr.q.checks'), t('igr.q.value')], checks, t('igr.q.checks'))] : null, h('p', { class: 'note-s' }, t('igr.q.note')), QCHART], 'igr-q', 'wide');

    // 5) Katılımcı inceleme listesi (silme listesi DEĞİL)
    const cntEl = h('p', { class: 'note-s', 'aria-live': 'polite', 'data-count': '' }), tbody = h('tbody'), moreEl = h('p', { class: 'note-s' }), emptyEl = h('p', { class: 'note-s', 'data-empty': 'list' });
    const draw = () => {
      const f = list.filter(x => (L.type === 'all' || x.flags.includes(L.type)) && (!L.q || x.code.toLowerCase().includes(L.q.toLowerCase())));
      cntEl.textContent = t('igr.pl.count', { a: int(f.length), b: int(list.length) });
      tbody.replaceChildren(...f.slice(0, LIMIT).map(x => h('tr', { 'data-participant': x.code }, h('td', { class: 'left' }, x.code), h('td', null, int(x.decisions)), h('td', { class: 'left' }, h('span', { class: 'pfs' }, ...x.flags.map(k => h('span', { class: 'pf', 'data-pf': k }, pfName(k))))))));
      moreEl.textContent = f.length > LIMIT ? t('igr.pl.shown', { n: LIMIT }) : ''; emptyEl.textContent = !list.length ? t('igr.pl.none') : !f.length ? t('igr.pl.noMatch') : '';
    };
    const typeChips = h('div', { class: 'chips' }, ...['all', ...PFLAG_ORDER].map(k => h('button', { class: 'fchip', type: 'button', 'data-type': k, 'aria-pressed': String(L.type === k), onClick: e => { L.type = k; e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.type === k))); draw(); } },
      k === 'all' ? t('igr.pl.all') : pfName(k) + ' (' + typeC.find(x => x.key === k).participants + ')')));
    const search = h('input', { type: 'search', class: 'igr-search', 'data-input': 'search', placeholder: t('igr.pl.search'), 'aria-label': t('igr.pl.search'), value: L.q, onInput: e => { L.q = e.target.value; draw(); } });
    const defs = h('details', { class: 'prev' }, h('summary', null, t('igr.pl.filter')), h('ul', { class: 'lim' }, ...PFLAG_ORDER.map(k => h('li', null, h('b', null, pfName(k) + ': '), t('igr.pfd.' + k)))));
    const plCard = card(t('igr.pl.title'), [h('p', { class: 'note-s' }, t('igr.pl.note')),
      list.length ? [h('div', { class: 'pl-tools' }, search, h('button', { class: 'btn', type: 'button', 'data-act': 'dl-list', onClick: () => download('dkk-nexus-inceleme-listesi.csv', participantFlagsCsv(list, pfName), 'text/csv;charset=utf-8') }, icon('download', 16), t('igr.pl.csv'))),
        h('div', { class: 'fgroup', role: 'group', 'aria-label': t('igr.pl.filter') }, h('span', { class: 'flabel' }, t('igr.pl.filter')), typeChips), cntEl,
        h('div', { class: 'table-wrap tall' }, h('table', { class: 'data', 'data-table': 'participants' }, h('caption', { class: 'sr-only' }, t('igr.pl.title')), h('thead', null, h('tr', null, h('th', { scope: 'col', class: 'left' }, t('igr.pl.code')), h('th', { scope: 'col' }, t('igr.pl.dec')), h('th', { scope: 'col', class: 'left' }, t('igr.pl.flags')))), tbody)), moreEl, defs] : null, emptyEl], 'igr-p', 'wide');
    draw();

    // 6) İzin kapsamı
    const permit = an.settings?.permitSiteCodes || [], sites = siteTable(ds.rows, permit);
    const pmCard = card(t('igr.pm.title'), [h('p', { class: 'note-s' }, t('igr.pm.lead')), h('p', { class: 'note-s', 'data-permit': permit.length ? 'set' : 'unset' }, permit.length ? t('igr.pm.list', { c: permit.join(', ') }) : t('igr.pm.undef')),
      table([t('igr.pm.site'), t('igr.pm.rows'), t('igr.pm.part'), t('igr.pm.status')], sites.map(x => h('tr', { 'data-site': x.site }, h('td', { class: 'left' }, x.site || t('igr.pm.noCode')), h('td', null, int(x.rows)), h('td', null, int(x.participants)),
        h('td', { class: 'left' }, h('span', { class: ['pst', 'pst-' + x.status] }, icon(x.status === 'inside' ? 'check' : 'warn', 13), t('igr.pm.' + x.status))))), t('igr.pm.title')),
      h('a', { class: 'btn', href: '#/research' }, icon('settings', 16), t('igr.pm.edit'))], 'igr-m', 'wide');

    const lim = h('details', { class: 'card how' }, h('summary', null, h('span', { class: 'sum-l' }, icon('info', 18), h('b', null, t('igr.lim.title')))), h('ul', { class: 'lim', style: { marginTop: '12px' } }, ...[0, 1, 2, 3, 4].map(i => h('li', null, t('igr.lim.' + i)))));
    const grid = h('div', { class: 'thr-grid' }, chCard, schemaCard, shaCard, qCard, plCard, pmCard);
    return { node: h('div', { class: 'thr-stack' }, ...banners, tiles, grid, lim), destroy() { dead = true; charts.forEach(c => c.destroy?.()); } };
  }

  function render() {
    if (destroyed) return;
    const { dataset: ds, analysis: an } = store.get();
    if (ds && an.integrity) { put('res:' + oid(an.integrity) + ':' + oid(ds) + ':' + (an.manifest ? 'm' : '-') + ':' + getLang(), () => results(ds, an)); return; }
    if (!ds) { put('empty', () => ({ node: emptyState() })); return; }
    if (an.status === 'error') { put('error:' + an.error, () => ({ node: message(t('igr.noAnalysis') + ' ' + (an.error || ''), 'err') })); return; }
    if (['running', 'reading', 'mapping', 'ready'].includes(an.status)) { put('busy:' + an.status, () => ({ node: message(t('igr.busy')) })); return; }
    put('none', () => ({ node: message(t('igr.noAnalysis')) }));
  }
  const un = store.subscribe(render); render();
  return { destroy() { destroyed = true; un(); cur.destroy?.(); } };
}
