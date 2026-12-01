// CI/R doğrulaması için girdi üretir: bağımsız SENTETİK test Excel'i (test-data/…xlsx) uygulamanın kendi okuma/eşleme hattından geçirilir;
// ReproLab doğrulama paketi (analysis_input.csv, expected_*.csv, verify_threshold.R/.py) ve GLMM beklenen değerleri (expected_glmm.json) yazılır.
// Kullanım: node verify/r/export.mjs <çıkış_klasörü>   (varsayılan: verify/r/out). Araştırma verisi kullanılmaz; çıktı depoya eklenmez.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readTabularFile } from '../../src/core/io/tabular.js';
import { autoMap, applyMapping } from '../../src/core/io/schema.js';
import { runScoped, runIntegrity } from '../../src/core/io/pipeline.js';
import { buildManifest } from '../../src/core/integrity/manifest.js';
import { buildPackage } from '../../src/core/repro/package.js';
import { analyzeGlmm, GLMM_NQ } from '../../src/core/threshold/glmm.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'verify/r/out'));
const XLSX = path.join(ROOT, 'test-data/DKK_NEXUS_Panel_Test_Verisi.xlsx');
const FILTERS = { grade: [], device: [], site: [], optionGroup: [], half: 'all' }, SET = { B: 1000, seed: 12345 };

const buf = fs.readFileSync(XLSX);
const file = { name: path.basename(XLSX), arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
const tab = await readTabularFile(file), sheet = tab.sheets.find(s => s.name === 'Kararlar') || tab.sheets[0];
const res = applyMapping(sheet, autoMap(sheet.headers).mapping);
if (res.missingColumns.length) throw new Error('eşleme eksik: ' + res.missingColumns);
const rows = res.valid;
if (!rows.every(r => r.data_origin === 'test_fixture')) throw new Error('beklenmeyen veri kaynağı: yalnızca test_fixture kabul edilir');
const scoped = runScoped(rows, FILTERS, SET), integrity = runIntegrity(rows, {});
const manifest = await buildManifest(rows, { dataVersion: 'test-xlsx', dataOrigin: 'prepared_demo', analysisCodeVersion: 'ci' });
const pkg = await buildPackage({ dataset: { name: file.name, rows, testMode: true, channel: 'prepared_demo' }, manifest, integrity, scoped, settings: SET, filters: FILTERS, scopedRows: rows });
fs.mkdirSync(OUT, { recursive: true });
for (const f of pkg.files) fs.writeFileSync(path.join(OUT, f.name), f.text);
const g = analyzeGlmm(rows, { nq: GLMM_NQ });
fs.writeFileSync(path.join(OUT, 'expected_glmm.json'), JSON.stringify({ format: 'dkk-nexus-glmm-expected/1', source: 'test_fixture (sentetik)', nAGQ: GLMM_NQ, n: rows.length, clusters: g.clusters,
  linear: { beta0: g.intercept.est, beta1: g.slope.est, se0: g.intercept.se, se1: g.slope.se, sigma: g.sigma, loglik: g.loglik.linear },
  categorical: { loglik: g.loglik.categorical, sigma: g.sigmaCategorical, cellLogit: g.cellLogit }, lrt: g.nonlinLRT }, null, 2));
console.log(`yazıldı: ${OUT} (${rows.length} satır, ${g.clusters} katılımcı; GLMM β1=${g.slope.est.toFixed(5)} σ=${g.sigma.toFixed(5)})`);
