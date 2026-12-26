// Writes sw.js, the installed app's offline copy. Run after every change, before publishing: node pack-app.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const dir = import.meta.dirname, files = ['index.html', 'style.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png', 'main.js', 'sim.js', 'fx.js', 'gear.js', 'missions.js', 'weapons.js', ...readdirSync(dir + '/img').sort().map((f) => 'img/' + f)];
for (const f of files.filter((f) => f.endsWith('.js'))) for (const [, m] of readFileSync(`${dir}/${f}`, 'utf8').matchAll(/from '\.\/([^']+)'/g)) if (!files.includes(m)) throw new Error(`${f} needs ${m}, which is not in the offline list`);
const h = createHash('sha256'); for (const f of files) h.update(f).update(readFileSync(`${dir}/${f}`)); const id = h.digest('hex').slice(0, 12);
writeFileSync(dir + '/sw.js', `// Made by pack-app.mjs, do not edit. The whole game is saved under one version, so code and art never mix.
const CACHE = 'dead-signal-${id}', FILES = ${JSON.stringify(['./', ...files])};
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' }))))); });
// Only this game's old copies: other apps on the same address keep theirs.
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('dead-signal-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request))); });
`);
console.log(`sw.js: version ${id}, ${files.length} files`);
