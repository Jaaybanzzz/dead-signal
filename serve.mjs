// Local dev server: node serve.mjs → http://localhost:8095 (also reachable from a phone on the same Wi-Fi at this PC's address).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const root = import.meta.dirname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json' };
let board; // the leaderboard server, run here against a local file while developing
createServer(async (req, res) => {
  try {
    if (req.url.startsWith('/api/')) { board ||= (await import('../server/local.mjs')).local(join(root, '../server/local.db')); let body = ''; for await (const c of req) body += c; const r = await board(req.url.slice(4), { method: req.method, ...(body && { body }) }); res.writeHead(r.status, Object.fromEntries(r.headers)).end(await r.text()); return; }
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([\\/])+/, '') || 'index.html';
    if (path.startsWith('..')) { res.writeHead(403).end(); return; }
    const body = await readFile(join(root, path)); res.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(body); // read first: a missing file after the 200 header used to stop the server
  }
  catch { res.writeHead(404).end('not found'); }
}).listen(process.env.PORT ?? 8095, () => console.log('http://localhost:' + (process.env.PORT ?? 8095)));
