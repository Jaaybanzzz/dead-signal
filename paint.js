// Recolours the rendered heroes at run time. Every sheet has a small map (id_*.webp) that says which part each pixel belongs to: main red, second green, lights blue, frame yellow, fifth cyan.
// Light and shade come from the render, colour from the player, so any mix of colours works on any body.
import { canvas } from './fx.js';
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hash = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32; };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
// u, v: place on the figure, 0 to 1. A main colour, B second colour, L lights
const PAT = {
  fade: (u, v, A, B) => lerp(A, B, Math.min(1, Math.max(0, (v - 0.3) / 0.34))),
  stripes: (u, v, A, B) => ((u + v * 0.6) * 15 % 1) < 0.38 ? B : A,
  camo: (u, v, A, B) => { const n = noise(u * 17, v * 17) * 0.7 + noise(u * 36 + 9, v * 36) * 0.3; return n > 0.6 ? lerp(A, [12, 14, 16], 0.62) : n > 0.47 ? lerp(A, B, 0.6) : n < 0.3 ? lerp(A, [255, 255, 240], 0.35) : A; },
  tiger: (u, v, A) => Math.sin(v * 95 + noise(u * 13, v * 13) * 9 + Math.abs(u - 0.5) * 30) > 0.45 ? lerp(A, [8, 6, 12], 0.88) : A,
  hex: (u, v, A, B, L) => { const s = 22, x = u * s, y = v * s / 0.866, r = Math.floor(y), o = r & 1 ? 0.5 : 0, c = Math.floor(x - o); const d = Math.max(Math.abs(x - o - c - 0.5), Math.abs(y - r - 0.5) * 0.86); return d > 0.4 ? lerp(A, L, 0.75) : lerp(A, B, hash(c, r) > 0.8 ? 0.8 : hash(c, r) * 0.2); },
  circuit: (u, v, A, B, L) => { const s = 30, x = u * s, y = v * s, c = Math.floor(x), r = Math.floor(y), h = hash(c, r), fx = x - c, fy = y - r; const on = h < 0.34 ? Math.abs(fx - 0.5) < 0.14 : h < 0.66 ? Math.abs(fy - 0.5) < 0.14 : h < 0.78 ? Math.hypot(fx - 0.5, fy - 0.5) < 0.3 : false; return on ? lerp(L, [255, 255, 255], 0.2) : lerp(A, [6, 10, 20], 0.35); },
  galaxy: (u, v, A) => { const n = noise(u * 9, v * 9) * 0.6 + noise(u * 22 + 5, v * 22) * 0.4, st = hash(Math.floor(u * 110), Math.floor(v * 110)); return st > 0.965 ? [255, 250, 255] : lerp(lerp([18, 10, 48], A, 0.25), n > 0.5 ? [225, 60, 190] : [40, 120, 235], Math.abs(n - 0.5) * 3); },
};
// colours: five '#rrggbb' or null to leave a part as rendered. base: what the parts were rendered in. solid: the fifth part is hair or skin, not a light
export function recolour(src, map, base, colours, pattern, cell, solid) {
  const w = src.width, h = src.height, out = canvas(w, h, (x) => x.drawImage(src, 0, 0)), g = out.getContext('2d'), D = g.getImageData(0, 0, w, h), p = D.data;
  const q = canvas(w, h, (x) => x.drawImage(map, 0, 0, w, h)).getContext('2d').getImageData(0, 0, w, h).data, B = base.map(hex), BL = B.map(lum), C = colours.map((c, i) => c ? hex(c) : i ? null : pattern !== 'none' ? B[0] : null);
  let tab = null; const f = PAT[pattern]; if (f) { tab = new Uint8Array(cell * cell * 3); const b = C[1] || B[1], l = C[2] || B[2]; for (let y = 0, i = 0; y < cell; y++) for (let x = 0; x < cell; x++) for (const v of f(x / cell, y / cell, C[0], b, l)) tab[i++] = v; }
  const W = [0, 0, 0, 0, 0], T = [0, 0, 0];
  for (let i = 0, n = w * h; i < n; i++) {
    const o = i * 4; if (!p[o + 3]) continue; const r = q[o], e = q[o + 1], b = q[o + 2]; if (r + e + b < 24) continue;
    W[4] = Math.min(e, b); W[3] = Math.min(r, e); W[0] = r - W[3]; W[1] = Math.max(0, e - W[3] - W[4]); W[2] = b - W[4]; const R = p[o], E = p[o + 1], A = p[o + 2], L = 0.3 * R + 0.59 * E + 0.11 * A; let a0 = 0, a1 = 0, a2 = 0, sum = 0;
    for (let k = 0; k < 5; k++) {
      const c = C[k], m = W[k] / 255; if (!c || m < 0.04) continue; let c0 = c[0], c1 = c[1], c2 = c[2]; sum += m;
      if (k === 2 || (k === 4 && !solid)) { const s = Math.min(1, L / 190), wh = L > 150 ? 0.32 : 0.1; a0 += (c0 + (255 - c0) * wh) * s * m; a1 += (c1 + (255 - c1) * wh) * s * m; a2 += (c2 + (255 - c2) * wh) * s * m; continue; }
      if (k === 0 && tab) { const j = ((i / w | 0) % cell * cell + i % w % cell) * 3; c0 = tab[j]; c1 = tab[j + 1]; c2 = tab[j + 2]; }
      const l = BL[k], s = Math.min(1, L / l), hi = Math.max(0, L - l) * 0.8, z = B[k];
      if (k === 0 && pattern === 'chrome') { const t = Math.min(1.35, L / l), y = 0.5 + 0.5 * Math.sin(t * 7.5 - 1.2), v = 40 + 215 * y * Math.min(1, t * 1.1); a0 += (v * 0.55 + c0 * v / 255 * 0.6) * m; a1 += (v * 0.55 + c1 * v / 255 * 0.6) * m; a2 += (v * 0.58 + c2 * v / 255 * 0.6) * m; continue; }
      a0 += (c0 * s + hi + ((R - L) - (z[0] - l) * s) * 0.55) * m; a1 += (c1 * s + hi + ((E - L) - (z[1] - l) * s) * 0.55) * m; a2 += (c2 * s + hi + ((A - L) - (z[2] - l) * s) * 0.55) * m; // the last term keeps the neon light from the street
    }
    if (sum) { const k = Math.min(1, sum), d = k / sum; p[o] = R * (1 - k) + a0 * d; p[o + 1] = E * (1 - k) + a1 * d; p[o + 2] = A * (1 - k) + a2 * d; }
  }
  g.putImageData(D, 0, 0); return out;
}
