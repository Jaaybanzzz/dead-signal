// How the events, the hunter, the altar and the fused guns look. The rules are in wild.js.
import * as FX from './fx.js';
import { G, canvas } from './fx.js';
import { halos } from './wild.js';
// what each event says when it starts: [how loud, two big words or one line, small line, picture]
export const TELL = {
  moon: ['alarm', ['BLOOD', 'MOON'], 'The dead run faster and give double XP'], dark: ['alarm', ['BLACK', 'OUT'], 'Watch for the eyes'], horde: ['alarm', ['STAM', 'PEDE'], 'They all come from one side'],
  gold: ['pop', 'GOLD ZOMBIE!', 'Catch it before it gets away', 'coin', 'gold'], supply: ['pop', 'SUPPLY DROP!', 'Get to the crate before it blows', 'crate', 'mint'], coins: ['pop', 'COIN STORM!', 'Grab all you can', 'coin', 'gold'],
  hold: ['pop', 'HOLD THE CIRCLE!', 'Stay inside until it is full', 'orb', 'ice'], guard: ['pop', 'PROTECT THE SURVIVOR!', 'Keep the dead away', 'shield', 'ice'], nests: ['pop', 'BREAK THE NESTS!', 'Three of them. Follow the arrows', 'mine', 'fire'], hunter: ['alarm', ['THE', 'HUNTER'], 'Kill it, or it comes back stronger'],
};
const GOAL = { moon: 'Survive the blood moon', dark: 'Survive the blackout', horde: 'Survive the stampede', gold: 'Catch the gold zombie', supply: 'Reach the supply drop', coins: 'Coin storm', hold: 'Hold the circle', guard: 'Protect the survivor', nests: 'Break the nests', hunter: 'Kill the Hunter' };
export const goal = (e) => `${GOAL[e.k]}${e.k === 'nests' ? ': ' + e.nests.filter((m) => m.hp > 0).length + ' left' : ''} · ${Math.max(0, Math.ceil(e.left))}s`, fill = (e) => e.k === 'gold' || e.k === 'hunter' ? 1 - e.p : e.kind === 'job' ? e.p : e.left / e.full;
const TINT = { gold: '#ffd24a', supply: '#5dffb0', hold: '#5fd8ff', guard: '#5fd8ff', nests: '#ff7a3a', hunter: '#ff2452' }, GLOW = { gold: 'gold', supply: 'green', hold: 'cyan', guard: 'cyan', nests: 'fire', hunter: 'fire' };
export function spots(s) { // what the arrows on the edge of the screen point at: x, y, picture, colour, glow
  const e = s.event, out = [], add = (x, y, pic) => out.push([x, y, pic, TINT[e.k], GLOW[e.k]]); if (s.altar) out.push([s.altar.x, s.altar.y, 'p_altar', '#c98bff', 'violet']); if (!e) return out;
  if (e.k === 'gold') add(e.m.x, e.m.y, 'i_coin'); else if (e.k === 'hunter') add(e.m.x, e.m.y, 'i_dmg'); else if (e.k === 'nests') for (const m of e.nests) m.hp > 0 && add(m.x, m.y, 'p_nest'); else if (e.x !== undefined) add(e.x, e.y, { supply: 'i_crate', hold: 'i_orb', guard: 'i_shield' }[e.k]); return out;
}
const ring = (g, x, y, r, c, w, a = 0, b = 6.2832) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, a, b); g.stroke(); };
export function floor(g, s) { // under everybody
  const e = s.event, A = s.altar; for (const t of s.traps) if (t.star) FX.light(t.x, t.y, 260, 'violet', 0.9);
  if (A) { FX.light(A.x, A.y - 20, 260, 'violet', 0.9 + 0.1 * Math.sin(s.t * 5)); g.fillStyle = 'rgba(176,75,255,.13)'; g.beginPath(); g.ellipse(A.x, A.y, 68, 54, 0, 0, 7); g.fill(); ring(g, A.x, A.y, 68, 'rgba(201,139,255,.7)', 3); if (A.hold > 0) ring(g, A.x, A.y, 68, '#fff', 7, -1.5708, -1.5708 + A.hold / 0.9 * 6.2832); }
  if (!e) return;
  if (e.k === 'hold') { g.fillStyle = e.in ? 'rgba(95,216,255,.2)' : 'rgba(95,216,255,.09)'; g.beginPath(); g.ellipse(e.x, e.y, e.r, e.r * 0.8, 0, 0, 7); g.fill(); ring(g, e.x, e.y, e.r, 'rgba(95,216,255,.75)', 3); ring(g, e.x, e.y, e.r, '#fff', 8, -1.5708, -1.5708 + e.p * 6.2832); FX.light(e.x, e.y, 300, 'cyan', 0.9); }
  if (e.k === 'guard') { ring(g, e.x, e.y, 46, e.hurt > 0 ? '#ff5a76' : 'rgba(95,216,255,.8)', 3); FX.light(e.x, e.y - 10, 230, 'cyan', 0.8); }
  if (e.k === 'supply') { const c = e.left < 8 && e.left % 0.5 < 0.25 ? '#ff5a76' : '#5dffb0'; ring(g, e.x, e.y, 50, c, 3); if (e.warn <= 0) ring(g, e.x, e.y, 58, c, 6, -1.5708, -1.5708 + e.left / e.full * 6.2832); FX.light(e.x, e.y, 240, 'green', 0.9); }
}
export function stand(s) { // tall things that sort with the crowd: { y, wild: draw(g, img) }
  const out = [], e = s.event, A = s.altar, box = (g, k, x, y, z) => g.drawImage(k, x - z / 2, y - z * 0.67, z, z);
  if (A) out.push({ y: A.y, wild: (g, img) => { box(g, img.p_altar, A.x, A.y + 8, 132); g.globalCompositeOperation = 'lighter'; const w = 46 + 6 * Math.sin(s.t * 9); g.drawImage(G.violet, A.x - w, A.y - 46 - w, w * 2, w * 2); g.globalCompositeOperation = 'source-over'; } });
  if (e?.k === 'supply') out.push({ y: e.y, wild: (g, img) => { const h = Math.max(0, e.warn) * 190; if (h > 0) { g.fillStyle = '#e9e2d0'; g.beginPath(); g.ellipse(e.x, e.y - h - 78, 42, 26, 0, Math.PI, 0); g.fill(); g.strokeStyle = 'rgba(240,235,220,.8)'; g.lineWidth = 1.5; g.beginPath(); for (const x of [-40, -14, 14, 40]) { g.moveTo(e.x + x, e.y - h - 78); g.lineTo(e.x + x * 0.4, e.y - h - 34); } g.stroke(); } g.drawImage(img.i_crate, e.x - 38, e.y - 50 - h, 76, 76); } });
  if (e?.k === 'guard' && e.pic) out.push({ y: e.y, wild: (g) => { const q = e.pic.width / 8, z = 114, a = (Math.round((e.aim ?? 1.57) / 0.7854) + 8) % 8; g.drawImage(e.pic, 0, a * q, q, q, e.x - z / 2, e.y - z * 0.727, z, z); g.fillStyle = '#120e34'; g.fillRect(e.x - 30, e.y - 92, 60, 9); g.fillStyle = e.hp > 0.35 ? '#5fd8ff' : '#ff2452'; g.fillRect(e.x - 28, e.y - 90, 56 * Math.max(0, e.hp), 5); } });
  if (s.weapons.halo) for (const [x, y, k] of halos(s)) out.push({ y, wild: (g, img) => { const w = 60 * k; g.save(); g.translate(x, y - 12); g.scale(1, 0.82); g.drawImage(G.violet, -w * 0.8, -w * 0.8, w * 1.6, w * 1.6); g.rotate(s.t * 20); g.drawImage(img.i_saw, -w / 2, -w / 2, w, w); g.restore(); FX.light(x, y, 90, 'violet', 0.6); } });
  return out;
}
export function nest(g, img, m, t) { const z = 118 * (1 + 0.03 * Math.sin(t * 5 + m.id)) * (m.flash > 0 ? 1.06 : 1); g.drawImage(img.p_nest, m.x - z / 2, m.y - z * 0.62, z, z); FX.light(m.x, m.y - 14, 170, 'warm', 0.7 + 0.2 * Math.sin(t * 5 + m.id)); g.fillStyle = '#120e34'; g.fillRect(m.x - 30, m.y - 66, 60, 8); g.fillStyle = '#ff7a3a'; g.fillRect(m.x - 28, m.y - 64, 56 * Math.max(0, m.hp / m.max), 4); }
const gilt = {}; export const golden = (n, im) => (gilt.n === n ? gilt : Object.assign(gilt, { n, im: canvas(im.width, im.height, (x) => { x.drawImage(im, 0, 0); x.globalCompositeOperation = 'color'; x.fillStyle = '#ffb300'; x.fillRect(0, 0, im.width, im.height); x.globalCompositeOperation = 'overlay'; x.fillStyle = '#ffd76a'; x.fillRect(0, 0, im.width, im.height); x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0); }) })).im; // one gold sheet at a time
export function sky(g, s, W, H, at) { // over the finished picture, in screen pixels. at: world place to screen place
  const e = s.event; if (!e || (e.k !== 'moon' && e.k !== 'dark')) return; const k = Math.min(1, (e.full - e.left) / 1.2, e.left / 1.2), [x, y, Z] = at(s.x, s.y); if (k <= 0) return;
  if (e.k === 'moon') { const q = g.createRadialGradient(W / 2, H / 2, H * 0.15, W / 2, H / 2, H * 0.62); q.addColorStop(0, 'rgba(190,0,24,.13)'); q.addColorStop(1, 'rgba(150,0,20,.52)'); g.globalAlpha = k; g.fillStyle = q; g.fillRect(0, 0, W, H); g.globalAlpha = 1; return; }
  const q = g.createRadialGradient(x, y - 14, 95 * Z, x, y - 14, 215 * Z); q.addColorStop(0, 'rgba(2,2,8,0)'); q.addColorStop(1, 'rgba(2,2,8,.95)'); g.globalAlpha = k; g.fillStyle = q; g.fillRect(0, 0, W, H);
  g.fillStyle = '#ff3348'; for (const m of s.mobs) { const d = Math.hypot(m.x - s.x, m.y - s.y); if (d < 150 || m.sub || m.gone > 0 || m.type === 'nest') continue; const [a, b] = at(m.x, m.y - m.r * 2.4); if (a < 0 || a > W || b < 0 || b > H) continue; g.globalAlpha = k * Math.min(1, (d - 150) / 60) * (Math.sin(s.t * 1.7 + m.id * 2) > -0.94 ? 1 : 0); g.fillRect(a - 4, b, 2.6, 2.6); g.fillRect(a + 2, b, 2.6, 2.6); } g.globalAlpha = 1; // only the eyes show
}
