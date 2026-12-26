// What the hero leaves on the road: flames, poison, crystals, gold, sweets. The run and the shop preview use this same code, so a trail always looks like what was bought.
import { G, calm, cell, tint } from './fx.js';
const R = Math.random, TAU = Math.PI * 2, pick = (a) => a[R() * a.length | 0], side = (n) => (R() - 0.5) * n;
export const fresh = () => ({ list: [], left: 0, n: 0, x: null, y: 0 });
const put = (T, k, x, y, d, s, o) => { if (T.list.length < 150) T.list.push({ k, x, y, d, s, t: 0, z: 0, vx: 0, vy: 0, vz: 0, r: R() * TAU, i: R() * 12 | 0, ...o }); };
const toss = (T, k, x, y, s, o) => put(T, k, x + side(8), y + side(8), 0.95 + R() * 0.25, s, { vx: side(46), vy: side(34), vz: 70 + R() * 60, z: 12, ...o });
// one call for every 11 units walked; n counts them
const SHED = {
  jets: (T, x, y) => { put(T, 'glow', x + side(5), y - 12 + side(5), 0.55, 22, { c: 'cyan' }); if (R() < 0.5) put(T, 'glow', x + side(16), y - 8 + side(10), 0.7, 7, { c: 'ice', vz: 16 }); },
  fire: (T, x, y, n) => { put(T, 'flame', x + side(12), y + side(10), 0.8 + R() * 0.5, 11 + R() * 13); put(T, 'glow', x + side(16), y - 4, 0.6 + R() * 0.6, 4 + R() * 4, { c: 'fire', vz: 40 + R() * 50, vx: side(24) }); },
  toxic: (T, x, y, n) => { if (n % 3 === 0) put(T, 'pool', x + side(10), y + side(8), 1.7, 36 + R() * 16); if (n % 2) put(T, 'bubble', x + side(26), y + side(12), 0.5 + R() * 0.7, 4 + R() * 6, { vz: 14 + R() * 20 }); if (n % 3 === 1) put(T, 'gas', x + side(12), y - 4, 1.1, 34, { vz: 16 }); if (n % 7 === 2) put(T, 'spin', x + side(14), y, 1.1, 24, { c: 'skull', vz: 26, float: 1 }); },
  royal: (T, x, y, n) => { if (n % 2) put(T, 'grow', x + side(20), y + 3 + side(12), 1.15, 25 + R() * 13); if (R() < 0.6) put(T, 'glint', x + side(26), y + side(12), 0.5 + R() * 0.4, 9, { c: 'violet', vz: 26 }); },
  gold: (T, x, y, n) => { if (n % 4 === 1) toss(T, 'spin', x, y, 23, { c: 'bar' }); else toss(T, 'spin', x, y, 18, { c: 'coin' }); if (R() < 0.7) put(T, 'glint', x + side(30), y - 4 + side(18), 0.4 + R() * 0.5, 8 + R() * 6, { c: 'gold', vz: 12 }); },
  candy: (T, x, y, n) => { if (n % 4 === 1) toss(T, 'spin', x, y, 26, { c: 'lolli' }); else if (n % 2 === 0) toss(T, 'spin', x, y, 23, { c: 'candy' }); toss(T, 'crumb', x, y, 4, { c: pick(['#ff6fd8', '#6fe9ff', '#ffe14a', '#ffffff', '#9dff8a']) }); },
};
export function shed(T, id, x, y) { // hand over where the hero is; pieces fall by distance, so standing still leaves nothing and any frame rate looks alike
  const dx = x - T.x, dy = y - T.y, d = Math.hypot(dx, dy); if (T.x === null || d > 120) { T.x = x; T.y = y; return; } if (!d) return;
  T.left += d; while (T.left >= 11) { T.left -= 11; const k = T.left / d; (SHED[id] || SHED.jets)(T, x - dx * k, y - dy * k, T.n++); } T.x = x; T.y = y;
}
export function age(T, dt) {
  for (const p of T.list) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.k === 'spin' && !p.float || p.k === 'crumb') { p.vz -= 430 * dt; if (p.z < 0) { p.z = 0; p.vz *= -0.42; p.vx *= 0.6; p.vy *= 0.6; } } }
  T.list = T.list.filter((p) => p.t < p.d);
}
const blob = (g, c, x, y, w, h = w) => g.drawImage(c, x - w / 2, y - h / 2, w, h), FLAT = { pool: 0 };
export function lay(g, T, img, lamp) { // lamp: lights the street, in a run only
  for (const p of [...T.list].sort((a, b) => (FLAT[a.k] ?? 1) - (FLAT[b.k] ?? 1) || a.y - b.y)) {
    const q = p.t / p.d, y = p.y - p.z, out = Math.min(1, (1 - q) * 3);
    if (p.k === 'glow') { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - q; blob(g, G[p.c], p.x, y, p.s * (1 - q * 0.55)); if (p.s > 18) lamp?.(p.x, y, 60, 'cyan', 0.4 * (1 - q)); }
    else if (p.k === 'flame') { const w = p.s * 2.3 * (0.6 + 0.4 * Math.min(1, p.t * 8)) * (1 - q * 0.35), h = w * 1.6; g.globalAlpha = out; cell(g, 'fire', (p.t * 17 + p.i * 2) % 24, p.x - w / 2, p.y - h * 0.81, w, h); g.globalCompositeOperation = 'lighter'; g.globalAlpha = out * 0.3; blob(g, G.fire, p.x, p.y - 2, p.s * 2.6, p.s * 1.3); lamp?.(p.x, p.y - 6, 85, 'warm', 0.6 * out); }
    else if (p.k === 'pool') { const s = p.s * Math.min(1, 0.4 + p.t * 5); g.save(); g.translate(p.x, p.y); g.scale(1, 0.62); g.rotate(p.r); g.globalAlpha = out; cell(g, 'blood', p.i % 6, -s / 2, -s / 2, s, s, tint('blood', '#3f9c12', 'source-atop')); const n = s * 0.8; g.globalCompositeOperation = 'lighter'; g.globalAlpha = out * 0.55; cell(g, 'blood', p.i % 6, -n / 2, -n / 2, n, n, tint('blood', '#4f9a1c', 'source-atop')); g.restore(); lamp?.(p.x, p.y, 75, 'green', 0.5 * out); }
    else if (p.k === 'bubble') { const pop = q > 0.86, s = p.s * (pop ? 1.5 : 0.5 + q * 0.6); g.globalAlpha = pop ? 0.5 : 0.95; g.lineWidth = 1; g.strokeStyle = '#d6ff8a'; g.fillStyle = 'rgba(120,235,50,.45)'; g.beginPath(); g.arc(p.x, y, s / 2, 0, TAU); if (!pop) g.fill(); g.stroke(); if (!pop) { g.fillStyle = '#fbffe6'; g.fillRect(p.x - s * 0.22, y - s * 0.26, s * 0.18, s * 0.18); } }
    else if (p.k === 'gas') { const s = p.s * (0.6 + q * 0.8); g.globalAlpha = Math.min(1, q * 5) * (1 - q) * 0.5; cell(g, 'dust', p.i % 4, p.x - s / 2, y - s / 2, s, s, tint('dust', '#7dff3a')); }
    else if (p.k === 'spin') { const im = img['l_' + p.c], w = im.width / 12, s = p.s * (p.float ? 0.7 + q * 0.4 : Math.min(1, out + 0.35)); g.globalAlpha = p.float ? Math.min(1, q * 6) * out : out; g.drawImage(im, ((p.i + (calm ? 0 : p.t * (p.z > 0.5 ? 20 : 9))) | 0) % 12 * w, 0, w, im.height, p.x - s / 2, y - s * 0.72, s, s); if (p.c === 'bar' || p.c === 'skull') lamp?.(p.x, y, 60, p.c === 'bar' ? 'gold' : 'green', 0.4 * out); }
    else if (p.k === 'grow') { const im = img.l_crys, w = im.width / 12, f = Math.min(11, p.t * 60 | 0); g.globalAlpha = out; blob(g, G.violet, p.x, p.y, p.s * 1.3, p.s * 0.6); g.drawImage(im, f * w, 0, w, im.height, p.x - p.s / 2, p.y - p.s * 0.88, p.s, p.s); lamp?.(p.x, p.y - 6, 70, 'violet', 0.55 * out); }
    else if (p.k === 'glint') { const s = p.s * Math.sin(q * Math.PI) * 1.6; g.globalCompositeOperation = 'lighter'; blob(g, G[p.c], p.x, y, s * 1.7, s * 0.34); blob(g, G[p.c], p.x, y, s * 0.34, s * 1.7); blob(g, G.white, p.x, y, s * 0.5); }
    else if (p.k === 'crumb') { g.globalAlpha = out; g.fillStyle = p.c; g.save(); g.translate(p.x, y); g.rotate(p.r + p.t * 9); g.fillRect(-p.s / 2, -p.s / 5, p.s, p.s / 2.5); g.restore(); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
}
