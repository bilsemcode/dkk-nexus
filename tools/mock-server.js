// Yerel MOCK servis: Sheets/Apps Script/Supabase yerine geliştirme uç noktası. Hiçbir şeyi diske yazmaz,
// hiçbir dış sisteme bağlanmaz. Yalnızca 127.0.0.1'e bağlanır.
import http from 'node:http';
const received = [];
const server = http.createServer((req, res) => {
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    if (req.method === 'POST') received.push({ url: req.url, bytes: Buffer.concat(chunks).length });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, mock: true, code: 'K900', token: 'mock', count: received.length }));
  });
});
export function start(port = 8787) { return new Promise(r => server.listen(port, '127.0.0.1', () => r(server))); }
export const log = received;
if (import.meta.url === `file://${process.argv[1]}`) start().then(() => console.log('DKK NEXUS mock servisi: http://127.0.0.1:8787 (yalnızca yerel)'));
