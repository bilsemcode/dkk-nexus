// Bağımlılıksız .xlsx okuyucu (zip + XML). Tarayıcıda ve Node 22'de çalışır (DecompressionStream).
// Yalnızca YEREL okuma yapar; hiçbir ağ çağrısı yoktur. Formüller değil, kayıtlı değerler okunur.
const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const dec = new TextDecoder('utf-8');

async function inflateRaw(bytes) {
  const ds = new DecompressionStream('deflate-raw');
  const stream = new Blob([bytes]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function unzip(buffer) {
  const b = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (u32(b, i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Geçerli bir .xlsx (zip) dosyası değil');
  const count = u16(b, eocd + 10); let p = u32(b, eocd + 16); const files = {};
  for (let k = 0; k < count; k++) {
    if (u32(b, p) !== 0x02014b50) throw new Error('Bozuk zip dizini');
    const method = u16(b, p + 10), csize = u32(b, p + 20), nlen = u16(b, p + 28), elen = u16(b, p + 30), clen = u16(b, p + 32), off = u32(b, p + 42);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nlen));
    files[name] = { method, csize, off }; p += 46 + nlen + elen + clen;
  }
  const read = async name => {
    const f = files[name]; if (!f) return null;
    const o = f.off, n = u16(b, o + 26), e = u16(b, o + 28), start = o + 30 + n + e, data = b.subarray(start, start + f.csize);
    if (f.method === 0) return data;
    if (f.method === 8) return inflateRaw(data);
    throw new Error('Desteklenmeyen sıkıştırma yöntemi: ' + f.method);
  };
  return { names: Object.keys(files), read, readText: async n => { const d = await read(n); return d ? dec.decode(d) : null; } };
}

const ent = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&amp;/g, '&');
const colIndex = ref => { let n = 0; for (const ch of ref.replace(/[0-9]/g, '')) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };

// Ad alanı önekine (x:, öneksiz vb.) duyarsız etiket kalıpları: OpenXML SDK/ClosedXML/openpyxl çıktılarının hepsi okunur.
const P = '(?:[A-Za-z0-9_]+:)?';
const re = (src, flags = 'g') => new RegExp(src.replace(/<P/g, '<' + P).replace(/<\/P/g, '</' + P), flags);

function parseShared(xml) {
  if (!xml) return [];
  const si = re('<Psi\\b[^>]*?(?:/>|>([\\s\\S]*?)</Psi>)'), t = re('<Pt\\b[^>]*?(?:/>|>([\\s\\S]*?)</Pt>)');
  return [...xml.matchAll(si)].map(m => ent([...(m[1] || '').replace(re('<PrPh\\b[\\s\\S]*?</PrPh>'), '').matchAll(t)].map(x => x[1] ?? '').join('')));
}
function parseSheet(xml, shared) {
  const rows = [], rowRe = re('<Prow\\b[^>]*?(?:/>|>([\\s\\S]*?)</Prow>)'), cellRe = re('<Pc\\b([^>]*?)(?:/>|>([\\s\\S]*?)</Pc>)');
  const vRe = re('<Pv>([\\s\\S]*?)</Pv>', ''), tRe = re('<Pt\\b[^>]*?>([\\s\\S]*?)</Pt>');
  for (const rm of xml.matchAll(rowRe)) {
    const row = [], body = rm[1] || '';
    for (const cm of body.matchAll(cellRe)) {
      const attrs = cm[1], inner = cm[2] || '', ref = /\sr="([A-Z]+\d+)"/.exec(' ' + attrs), t = /\st="([^"]+)"/.exec(' ' + attrs)?.[1];
      const idx = ref ? colIndex(ref[1]) : row.length; let val = null;
      const v = vRe.exec(inner);
      if (t === 's' && v) val = shared[+v[1]] ?? null;
      else if (t === 'inlineStr') val = ent([...inner.matchAll(tRe)].map(x => x[1]).join(''));
      else if (t === 'b' && v) val = v[1] === '1';
      else if (t === 'str' || t === 'e') val = v ? ent(v[1]) : null;
      else if (v) val = v[1] === '' ? null : Number(v[1]);
      row[idx] = val;
    }
    rows.push(Array.from(row, x => (x === undefined ? null : x)));
  }
  return rows;
}

// Dönüş: { sheets: [{ name, rows: any[][] }] }
export async function readXlsx(buffer) {
  const zip = await unzip(buffer);
  const wb = await zip.readText('xl/workbook.xml'); if (!wb) throw new Error('xl/workbook.xml bulunamadı: Excel dosyası değil');
  const rels = await zip.readText('xl/_rels/workbook.xml.rels'), shared = parseShared(await zip.readText('xl/sharedStrings.xml'));
  const relMap = {}; for (const m of (rels || '').matchAll(/<Relationship\b[^>]*>/g)) { const id = /\sId="([^"]+)"/.exec(m[0])?.[1], tg = /\sTarget="([^"]+)"/.exec(m[0])?.[1]; if (id && tg) relMap[id] = tg; }
  const sheets = [];
  for (const m of wb.matchAll(re('<Psheet\\b[^>]*>'))) {
    const name = ent(/\sname="([^"]*)"/.exec(m[0])?.[1] ?? ''), rid = /\s(?:[A-Za-z0-9_]+:)id="([^"]+)"/.exec(m[0])?.[1];
    let target = relMap[rid] || ''; target = target.startsWith('/') ? target.slice(1) : 'xl/' + target;
    const xml = await zip.readText(target); if (!xml) continue;
    sheets.push({ name, rows: parseSheet(xml, shared) });
  }
  return { sheets };
}
