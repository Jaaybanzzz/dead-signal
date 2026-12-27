// Writes sw.js, the installed app's offline copy. Run after every change, before publishing: node pack-app.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const dir = import.meta.dirname, files = ['index.html', 'style.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png', 'main.js', 'sim.js', 'fx.js', 'gear.js', 'missions.js', 'season.js', 'weapons.js', 'wild.js', 'wildview.js', 'worlds.js', 'deep.js', 'places.js', 'crew.js', 'trail.js', 'paint.js', 'juice.js', 'board.js', 'keep.js', 'music.js', ...readdirSync(dir + '/fonts').filter((f) => f.endsWith('.ttf')).map((f) => 'fonts/' + f), ...readdirSync(dir + '/img').sort().map((f) => 'img/' + f)];
for (const f of files.filter((f) => f.endsWith('.js'))) for (const [, m] of readFileSync(`${dir}/${f}`, 'utf8').matchAll(/from '\.\/([^']+)'/g)) if (!files.includes(m)) throw new Error(`${f} needs ${m}, which is not in the offline list`);
// Worlds 4 to 10 (20 MB) and the season outfits are not needed on day one: each is saved the first time it is played. shortcut: going into one of them for the first time needs a connection
const { WILD, DEEP } = (await import('./sim.js'), await import('./deep.js')), who = [...Object.keys(DEEP), ...WILD.slice(3).map((w) => w.boss)], later = files.filter((f) => /^img\/(k_|p_|d_|ground_)?s[3-9][_.]/.test(f) || /^img\/(a?w(ear)?1[0-2]_|(id_)?(a_)?(dragon|heart|clover)_bare)/.test(f) || who.some((n) => f === `img/${n}.webp` || f === `img/k_${n}.webp`));
const h = createHash('sha256'); for (const f of files) h.update(f).update(readFileSync(`${dir}/${f}`)); const id = h.digest('hex').slice(0, 12);
writeFileSync(dir + '/sw.js', `// Made by pack-app.mjs, do not edit. The whole game is saved under one version, so code and art never mix.
const CACHE = 'dead-signal-${id}', FILES = ${JSON.stringify(['./', ...files.filter((f) => !later.includes(f))])};
// A few files at a time, three tries each, skipping what an earlier try already saved: one dropped request must not cost the whole download.
async function save(c, f) { if (await c.match(f)) return; for (let n = 1; ; n++) { try { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f + ' ' + r.status); return await c.put(f, r); } catch (err) { if (n === 3) throw err; await new Promise((ok) => setTimeout(ok, n * 1000)); } } }
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => { const left = [...FILES]; return Promise.all(Array.from({ length: 6 }, async () => { while (left.length) await save(c, left.shift()); })); })); });
// Only this game's old copies: other apps on the same address keep theirs.
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('dead-signal-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request).then((n) => { if (n.ok && e.request.url.endsWith('.webp')) { const keep = n.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, keep))); } return n; }))); });
`);
console.log(`sw.js: version ${id}, ${files.length - later.length} files up front, ${later.length} when first played`);
