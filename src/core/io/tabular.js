// CSV / JSON / XLSX → ortak tablo {headers, rows(any[][]) , sheetName?}. Tamamen yerel.
import { readXlsx } from './xlsx.js';

export function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] || '';
  const delim = [',', ';', '\t'].map(d => [d, firstLine.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(v => String(v).trim() !== ''));
}

export function parseJson(text) {
  const j = JSON.parse(text);
  const arr = Array.isArray(j) ? j : Array.isArray(j.rows) ? j.rows : Array.isArray(j.data) ? j.data : null;
  if (!arr) throw new Error('JSON: kayıt dizisi (veya {rows:[…]}) bekleniyor');
  if (!arr.length) return { headers: [], rows: [] };
  if (Array.isArray(arr[0])) return { headers: arr[0].map(String), rows: arr.slice(1) };
  const headers = [...arr.reduce((s, o) => { Object.keys(o).forEach(k => s.add(k)); return s; }, new Set())];
  return { headers, rows: arr.map(o => headers.map(h => o[h] ?? null)) };
}

// file: File | {name, arrayBuffer()}. Dönüş: { kind, sheets:[{name, headers, rows}], fileName }
export async function readTabularFile(file) {
  const name = file.name || 'veri', ext = name.split('.').pop().toLowerCase();
  if (ext === 'xlsx') {
    const { sheets } = await readXlsx(await file.arrayBuffer());
    return { kind: 'xlsx', fileName: name, sheets: sheets.filter(s => s.rows.length).map(s => ({ name: s.name, headers: (s.rows[0] || []).map(v => (v === null ? '' : String(v))), rows: s.rows.slice(1) })) };
  }
  if (ext === 'xls') throw new Error('Eski .xls biçimi desteklenmiyor; lütfen .xlsx, CSV veya JSON olarak kaydedin');
  const text = new TextDecoder('utf-8').decode(await file.arrayBuffer());
  if (ext === 'json') { const t = parseJson(text); return { kind: 'json', fileName: name, sheets: [{ name: 'JSON', ...t }] }; }
  if (ext === 'csv' || ext === 'txt' || ext === 'tsv') { const r = parseCsv(text); return { kind: 'csv', fileName: name, sheets: [{ name: 'CSV', headers: (r[0] || []).map(String), rows: r.slice(1) }] }; }
  throw new Error('Desteklenmeyen dosya türü: .' + ext + ' (xlsx, csv, json)');
}
