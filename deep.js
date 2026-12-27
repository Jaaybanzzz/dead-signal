// Worlds 4 to 10 (levels 16-50): who lives there, how they and their bosses fight, what the place itself does, and the guns and set powers won there.
// Rules only, same promises as sim.js: no DOM, no clock, no Math.random. Everything that can hit the player is drawn on the floor first (s.zones, s.rovers, s.walls).
import { DT, MOBS, MOB_CAP, WGAP, TRACK, tank, addMob, hurtMob, hurtHero, nearest, shot, blast, chill, around, rnd, mult } from './sim.js';
const TAU = 6.2832, deg = Math.atan2, wrapA = (a) => deg(Math.sin(a), Math.cos(a));
export const DEEP = { // foes by world: the common one first, then the one that makes the others worse
  trooper: { hp: 50, spd: 46, dmg: 11, r: 19, xp: 3, from: 20, w: 2.8, world: 3 }, // a shield in front: go round it, or blow it up
  mortar: { hp: 34, spd: 48, dmg: 9, r: 17, xp: 3, from: 60, w: 1.5, world: 3 }, // lobs shells from the back
  dire: { hp: 58, spd: 104, dmg: 13, r: 19, xp: 4, from: 45, w: 0.8, world: 3 }, // hunts in threes: they circle you, then go for you one by one
  blinker: { hp: 30, spd: 66, dmg: 10, r: 15, xp: 2, from: 20, w: 3.2, world: 4 }, // vanishes, comes back beside you
  warden: { hp: 64, spd: 46, dmg: 9, r: 18, xp: 4, from: 60, w: 1.2, world: 4 }, // everyone near it is hard to hurt
  jack: { hp: 36, spd: 84, dmg: 12, r: 17, xp: 2, from: 20, w: 3.2, world: 5 }, // creeps in its box, then springs
  juggler: { hp: 36, spd: 64, dmg: 9, r: 16, xp: 3, from: 60, w: 1.6, world: 5 }, // keeps away and throws knives
  cinder: { hp: 24, spd: 102, dmg: 9, r: 14, xp: 2, from: 20, w: 3.4, world: 6 }, // leaves fire behind and goes off when it drops
  slag: { hp: 120, spd: 35, dmg: 16, r: 27, xp: 6, from: 60, w: 1.2, world: 6 }, // pounds the floor and a crack runs at you
  hound: { hp: 66, spd: 100, dmg: 14, r: 20, xp: 5, from: 45, w: 1, world: 6 }, // pounces and leaves fire where it lands
  strangler: { hp: 42, spd: 54, dmg: 9, r: 16, xp: 2, from: 20, w: 2.8, world: 7 }, // a vine along the floor that holds you
  podder: { hp: 60, spd: 24, dmg: 9, r: 20, xp: 5, from: 60, w: 1, world: 7 }, // hatches small ones until it is stopped
  wraith: { hp: 30, spd: 78, dmg: 11, r: 15, xp: 2, from: 20, w: 3.2, world: 8 }, // thin air until it reaches for you
  priest: { hp: 44, spd: 50, dmg: 8, r: 16, xp: 4, from: 60, w: 1.2, world: 8 }, // gets the dead back up
  glitch: { hp: 30, spd: 84, dmg: 10, r: 15, xp: 2, from: 20, w: 3.4, world: 9 }, // skips about, never where you aimed
  screamer: { hp: 48, spd: 48, dmg: 9, r: 17, xp: 4, from: 60, w: 1.3, world: 9 }, // its scream hurts you and speeds up the rest
};
// look: which effect a hit is drawn with. how: what it counts as when it kills. timed: the big hazard. help: the machine you can switch on. guard: who stands by the relic
export const WILD = [null, null, null,
  { boss: 'general', look: 'boom', how: 'boom', timed: 'row', n: 5, help: 'gun', guard: 'trooper' }, { boss: 'queen', look: 'void', how: 'zap', timed: 'rover', help: 'grav', guard: 'blinker' },
  { boss: 'ringmaster', look: 'party', how: 'boom', timed: 'rover', help: 'show', guard: 'jack' }, { boss: 'foreman', look: 'lava', how: 'burn', timed: 'row', n: 7, help: 'cryo', guard: 'cinder' },
  { boss: 'mother', look: 'thorn', how: '', timed: 'wall', help: 'spray', guard: 'strangler' }, { boss: 'reaper', look: 'soul', how: '', timed: 'rover', help: 'bell', guard: 'wraith' }, { boss: 'source', look: 'noise', how: 'zap', timed: 'wall', help: 'jam', guard: 'glitch' }];
const ev = (s, k, o) => s.ev.push({ k, ...o }), lookOf = (s, m) => WILD.find((q) => q?.boss === m.kind)?.look || WILD[s.world]?.look || 'boom';
// ---- shapes on the floor
const mark = (s, m, o) => { s.zones.push({ k: 'blow', look: lookOf(s, m), by: m, full: o.warn, ...o }); };
const circle = (s, m, x, y, r, warn, dmg, o) => mark(s, m, { x, y, r, warn, dmg, ...o }), lane = (s, m, a, len, w, warn, dmg, o) => mark(s, m, { x: m.x, y: m.y, a, len, w, warn, dmg, ...o });
const volley = (s, m, n, v, a0 = 0, arc = TAU, look) => { for (let i = 0; i < n; i++) { const a = a0 + (arc >= TAU ? i / n : n > 1 ? i / (n - 1) - 0.5 : 0) * arc; s.foe.push({ x: m.x, y: m.y - 16, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: Math.min(5, 560 / v), dmg: 12, look }); } ev(s, 'spit', {}); };
const dashAt = (s, m, ux, uy, len, w, t = 0.8) => { m.wind = t; m.ux = ux; m.uy = uy; m.run = len / 460; s.zones.push({ k: 'mark', by: m, x: m.x, y: m.y, a: deg(uy, ux), len, w, warn: t, full: t }); ev(s, 'wind', {}); };
const leapTo = (s, m, x, y, r, t, dmg) => { m.leap = m.lt = t; m.lx = x; m.ly = y; circle(s, m, x, y, r, t, dmg); ev(s, 'wind', {}); };
const blinkTo = (s, m, x, y, r, t, dmg) => { ev(s, 'blink', { x: m.x, y: m.y, r: m.r }); m.gone = t; m.sub = true; m.lx = x; m.ly = y; circle(s, m, x, y, r, t, dmg); };
const brood = (s, m, type, n, o) => { for (let i = 0; i < n && s.mobs.length < MOB_CAP; i++) { const a = rnd(s) * TAU, q = addMob(s, type, m.x + Math.cos(a) * (m.r + 24), m.y + Math.sin(a) * (m.r + 16)); q.kx = Math.cos(a) * 160; q.ky = Math.sin(a) * 120; if (o) { q.size = o; q.r *= o + 0.1; q.hp = q.max *= 0.6; q.kid = m.id; } ev(s, 'raise', { x: q.x, y: q.y }); } };
// ---- foes: each returns which way to go and how fast. Only called while the enemy is not frozen
const back = (m, d, near, far, v) => d < near ? -m.spd * 0.75 : d < far ? 0 : v; // keep a distance
export const ACT = {
  trooper(s, m, d, ux, uy) { const a = deg(uy, ux); m.sh ??= a; const t = wrapA(a - m.sh); m.sh += Math.sign(t) * Math.min(Math.abs(t), 1.25 * DT); return [ux, uy, Math.abs(t) > 1 ? m.spd * 0.3 : m.spd]; },
  mortar(s, m, d, ux, uy) { if (m.act < 0 && d < 400) { m.act = 3.4; const a = rnd(s) * TAU, q = rnd(s) * 46, x = s.x + Math.cos(a) * q, y = s.y + Math.sin(a) * q; circle(s, m, x, y, 50, 1.15, 13, { by: null }); ev(s, 'lob', { x: m.x, y: m.y - 40, x2: x, y2: y, t: 1.15 }); } return [ux, uy, back(m, d, 180, 270, m.spd)]; },
  dire(s, m, d, ux, uy) { // runs a ring round you, drops back in when you move off, then one straight bite
    if (m.wind > 0) { m.wind -= DT; if (m.wind <= 0) m.dash = 0.5; return [m.ux, m.uy, 0]; } if (m.dash > 0) { m.dash -= DT; return [m.ux, m.uy, 400]; }
    if (m.act < 0 && d < 190) { m.act = 3 + rnd(s) * 1.6; m.wind = 0.65; m.ux = ux; m.uy = uy; s.zones.push({ k: 'mark', by: m, x: m.x, y: m.y, a: deg(uy, ux), len: 215, w: 18, warn: 0.65, full: 0.65 }); ev(s, 'wind', {}); return [ux, uy, 0]; }
    if (d > 185) return [ux, uy, m.spd]; const k = m.id % 2 ? 1 : -1, q = (d - 145) / 60, x = -uy * k + ux * q, y = ux * k + uy * q, l = Math.hypot(x, y) || 1; return [x / l, y / l, m.spd]; },
  hound(s, m, d, ux, uy) { if (leaping(m)) { if (!m.leap) for (const a of [0, 2.1, 4.2]) s.spills.push({ x: m.x + Math.cos(a) * 24, y: m.y + Math.sin(a) * 20, r: 19, life: 2.4, full: 2.4, tick: 0.4, look: 'fire', soft: true }); return m.go; } if (m.act < 0 && d < 220 && d > 60) { m.act = 3.4; leapTo(s, m, s.x, s.y, 46, 0.75, 15); return [ux, uy, 0]; } return [ux, uy, m.spd]; },
  blinker(s, m, d, ux, uy) { if (gone(s, m)) return [ux, uy, 0]; if (m.act < 0 && d < 340 && d > 80) { m.act = 3.2; const a = rnd(s) * TAU; blinkTo(s, m, s.x + Math.cos(a) * 44, s.y + Math.sin(a) * 40, 36, 0.75, 11); } return [ux, uy, m.spd]; },
  warden: (s, m, d, ux, uy) => [ux, uy, back(m, d, 120, 170, m.spd)],
  jack(s, m, d, ux, uy) { if (leaping(m)) return m.go; if (!m.out) { if (d < 175 || m.hp < m.max) { m.out = true; leapTo(s, m, s.x, s.y, 44, 0.7, 14); return [ux, uy, 0]; } return [ux, uy, 42]; } if (m.act < 0 && d < 200) { m.act = 3; leapTo(s, m, s.x, s.y, 40, 0.7, 12); return [ux, uy, 0]; } return [ux, uy, m.spd]; },
  juggler(s, m, d, ux, uy) { if (m.act < 0 && d < 330) { m.act = 2.7; const a = deg(uy, ux); for (const k of [-0.24, 0, 0.24]) s.foe.push({ x: m.x, y: m.y - 14, vx: Math.cos(a + k) * 175, vy: Math.sin(a + k) * 175, life: 2.4, dmg: 9 * (1 + s.t / 600), look: 'knife' }); ev(s, 'spit', {}); } return [ux, uy, back(m, d, 160, 230, m.spd)]; },
  cinder(s, m, d, ux, uy) { if ((m.drip = (m.drip || 0) - DT) < 0 && d < s.view) { m.drip = 0.75; s.spills.push({ x: m.x, y: m.y, r: 17, life: 1.7, full: 1.7, tick: 0.4, look: 'fire', soft: true }); } return [ux, uy, m.spd]; },
  slag(s, m, d, ux, uy) { if (m.wind > 0) { m.wind -= DT; return [ux, uy, 0]; } if (m.act < 0 && d < 250) { m.act = 3.8; m.wind = 1; lane(s, m, deg(uy, ux), 300, 24, 0.95, 17, { trail: 3 }); ev(s, 'hum', { x: m.x, y: m.y }); } return [ux, uy, m.spd]; },
  strangler(s, m, d, ux, uy) { if (m.wind > 0) { m.wind -= DT; return [ux, uy, 0]; } if (m.act < 0 && d < 230) { m.act = 3.2; m.wind = 0.85; lane(s, m, deg(uy, ux), 260, 17, 0.8, 9, { hold: 1 }); } return [ux, uy, m.spd]; },
  podder(s, m, d, ux, uy) { if (m.act < 0 && d < s.view + 60) { m.act = 4.2; let n = 0; for (const o of s.mobs) if (o.kid === m.id) n++; if (n < 5) brood(s, m, 'runner', 2, 0.62); } return [ux, uy, m.spd]; },
  wraith(s, m, d, ux, uy) { // solid only while it attacks and for a few seconds after
    if (m.wind > 0) { m.wind -= DT; if (m.wind <= 0) m.dash = 0.38; return [m.ux, m.uy, 0]; } if (m.dash > 0) { m.dash -= DT; if (m.dash <= 0) m.up = 3; return [m.ux, m.uy, 300]; }
    if (m.sub) { m.burnT = 0; if (d < 105) { m.sub = false; ev(s, 'fade', { x: m.x, y: m.y }); m.wind = 0.5; m.ux = ux; m.uy = uy; s.zones.push({ k: 'mark', by: m, x: m.x, y: m.y, a: deg(uy, ux), len: 130, w: 15, warn: 0.5, full: 0.5 }); } return [ux, uy, m.spd]; }
    if ((m.up = (m.up ?? 3) - DT) < 0 && d > 60) { m.sub = true; ev(s, 'fade', { x: m.x, y: m.y }); } return [ux, uy, m.spd * 0.6]; },
  priest(s, m, d, ux, uy) { if (m.act < 0) { m.act = 4.6; const g = s.graves.filter((q) => (q[0] - m.x) ** 2 + (q[1] - m.y) ** 2 < 280 ** 2).slice(-3); s.graves = s.graves.filter((q) => !g.includes(q)); for (const [x, y] of g) if (s.mobs.length < MOB_CAP) { addMob(s, 'shambler', x, y).kid = m.id; ev(s, 'raise', { x, y, x2: m.x, y2: m.y - 40 }); } } return [ux, uy, back(m, d, 170, 240, m.spd)]; },
  glitch(s, m, d, ux, uy) { if (m.act < 0 && d < s.view) { m.act = 0.65 + rnd(s) * 0.7; const k = rnd(s) < 0.5 ? 1 : -1, q = 46 + rnd(s) * 40, f = d > 120 ? 30 : 0, x = m.x, y = m.y; m.x += -uy * k * q + ux * f; m.y += ux * k * q + uy * f; ev(s, 'skip', { x, y, x2: m.x, y2: m.y, r: m.r }); } return [ux, uy, m.spd]; },
  hunter(s, m, d, ux, uy) { // the one that keeps coming back: dash, blades, and from its second visit a blink and a ring
    if (gone(s, m)) return [ux, uy, 0]; if (m.dash > 0) { m.dash -= DT; return [m.ux, m.uy, 460]; } if (m.wind > 0) { m.wind -= DT; if (m.wind <= 0 && m.run) { m.dash = m.run; m.run = 0; } return [ux, uy, 0]; }
    if (m.act >= 0 || d > s.view) return [ux, uy, d < 60 ? m.spd * 0.4 : m.spd]; m.act = Math.max(1.3, 2.3 - 0.25 * m.lv); let q = Math.floor(rnd(s) * (m.lv ? 4 : 2)); if (q === m.last) q = (q + 1) % (m.lv ? 4 : 2); m.last = q;
    if (q === 0) dashAt(s, m, ux, uy, Math.min(400, d + 120), 26, 0.62); else if (q === 1) volley(s, m, 5 + 2 * Math.min(m.lv, 3), 190, deg(uy, ux), 0.9, 'knife'); else if (q === 2) blinkTo(s, m, s.x, s.y, 74, 0.85, 20); else { m.wind = 0.8; circle(s, m, m.x, m.y, 120, 0.8, 20); volley(s, m, 12, 130); }
    return [ux, uy, 0]; },
  screamer(s, m, d, ux, uy) { if (m.wind > 0) { m.wind -= DT; return [ux, uy, 0]; } if (m.act < 0 && d < 200) { m.act = 4; m.wind = 1; circle(s, m, m.x, m.y, 118, 0.95, 12, { hype: 230 }); ev(s, 'hum', { x: m.x, y: m.y }); } return [ux, uy, m.spd]; },
};
function gone(s, m) { if (!(m.gone > 0)) return false; if ((m.gone -= DT) <= 0) { m.x = m.lx; m.y = m.ly; m.sub = false; m.act = Math.max(m.act, 1.3); ev(s, 'blink', { x: m.x, y: m.y, r: m.r }); } return true; }
function leaping(m) { if (!(m.leap > 0)) return false; const dx = m.lx - m.x, dy = m.ly - m.y, q = Math.hypot(dx, dy) || 1, v = q / Math.max(m.leap, DT); m.leap -= DT; if (m.leap <= 0) { m.x = m.lx; m.y = m.ly; m.leap = 0; m.act = Math.max(m.act, 1.4); m.go = [dx / q, dy / q, 0]; } else m.go = [dx / q, dy / q, v]; return true; }
export function fell(s, m) { // when one of them drops
  if (m.type === 'cinder') s.zones.push({ k: 'blow', look: 'lava', x: m.x, y: m.y, r: 48, warn: 0.6, full: 0.6, dmg: 12 });
  if (s.world === 8 && m.type !== 'boss' && m.type !== 'drone') { s.graves.push([m.x, m.y]); if (s.graves.length > 14) s.graves.shift(); }
}
export const shielded = (m, kx, ky) => m.type === 'trooper' && m.sh !== undefined && (kx || ky) && Math.abs(wrapA(deg(-ky, -kx) - m.sh)) < 1.05;
export const warded = (s, m) => m.type !== 'warden' && m.type !== 'boss' && s.wards.some((w) => w.hp > 0 && (w.x - m.x) ** 2 + (w.y - m.y) ** 2 < 135 ** 2);
// ---- bosses: three moves each, picked at random but never the same twice running. Below half health they speed up and gain `mad`, which runs on its own clock
const around6 = (s, m, n, r0, dr, r, warn, step, dmg, o) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + rnd(s), q = i ? r0 + i * dr : 0; circle(s, m, s.x + Math.cos(a) * q, s.y + Math.sin(a) * q, r, warn + i * step, dmg, { by: null, ...o }); } };
const fanLanes = (s, m, a0, ks, len, w, warn, dmg, o) => { m.wind = warn + 0.05; for (const k of ks) lane(s, m, a0 + k, len, w, warn, dmg, o); ev(s, 'wind', {}); };
export const BOSS = {
  general: { spd: 0.9, every: 7, moves: [(s, m) => { around6(s, m, 6, 60, 16, 52, 1, 0.12, 15); ev(s, 'lob', { x: m.x, y: m.y - 70, x2: s.x, y2: s.y, t: 1 }); }, (s, m, ux, uy) => fanLanes(s, m, deg(uy, ux), [-0.32, 0, 0.32], 430, 19, 0.85, 16), (s, m) => { m.wind = 0.9; circle(s, m, m.x, m.y, 118, 0.9, 22); volley(s, m, 12 + 2 * s.bosses, 125); }],
    mad: (s, m) => { const a = rnd(s) * TAU; for (let i = -4; i <= 4; i++) circle(s, m, s.x + Math.cos(a) * i * 82, s.y + Math.sin(a) * i * 82, 46, 1.1 + (i + 4) * 0.09, 17, { by: null }); ev(s, 'jet', { a }); } },
  queen: { spd: 1, every: 7.5, moves: [(s, m) => fanLanes(s, m, rnd(s) * TAU, [0, 1.5708, 3.1416, 4.7124], 390, 21, 1, 17), (s, m) => blinkTo(s, m, s.x, s.y, 94, 1, 24), (s, m) => { m.wind = 0.6; brood(s, m, 'blinker', m.mad ? 4 : 3); volley(s, m, 9, 120, rnd(s)); }],
    mad: (s, m) => { const a0 = rnd(s) * TAU; m.wind = 1.9; for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) lane(s, m, a0 + j * 0.5 + i * 1.5708, 400, 18, 0.9 + j * 0.45, 15); ev(s, 'wind', {}); } },
  ringmaster: { spd: 1.05, every: 7, moves: [(s, m, ux, uy) => { volley(s, m, 9, 170, deg(uy, ux), 1.5, 'knife'); }, (s, m) => circle(s, m, s.x, s.y, 185, 1.15, 20, { in: 58, by: null }), (s, m) => around6(s, m, 8, 50, 20, 46, 0.9, 0.09, 14)],
    mad: (s, m, ux, uy) => { dashAt(s, m, ux, uy, 420, 46, 0.9); around6(s, m, 4, 90, 26, 44, 1.2, 0.12, 14); } },
  foreman: { spd: 0.92, every: 7.5, moves: [(s, m, ux, uy) => dashAt(s, m, ux, uy, 440, 50), (s, m, ux, uy) => { m.wind = 0.95; lane(s, m, deg(uy, ux), 380, 30, 0.9, 18, { trail: 4 }); ev(s, 'wind', {}); }, (s, m) => { m.wind = 1; circle(s, m, m.x, m.y, 125, 0.95, 24); const a = rnd(s); for (let i = 0; i < 5; i++) lane(s, m, a + i * TAU / 5, 330, 15, 1.35, 14); ev(s, 'wind', {}); }],
    mad: (s, m) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 7 + j * 4; i++) { const a = i * TAU / (7 + j * 4) + j, q = 118 + j * 105; circle(s, m, s.x + Math.cos(a) * q, s.y + Math.sin(a) * q, 40, 1 + j * 0.45, 16, { by: null, spill: i % 3 === 0 }); } } },
  mother: { spd: 0.62, every: 8, moves: [(s, m, ux, uy) => fanLanes(s, m, deg(uy, ux), [-0.7, -0.35, 0, 0.35, 0.7], 430, 17, 1, 13, { hold: 0.8 }), (s, m) => around6(s, m, m.mad ? 7 : 5, 70, 18, 50, 1, 0.1, 12, { spill: true }), (s, m) => { m.wind = 0.6; brood(s, m, 'runner', 4, 0.62); volley(s, m, 14, 105, rnd(s)); }],
    mad: (s, m) => { const x = s.x, y = s.y; [[250, 170, 1.1], [170, 105, 1.75], [105, 52, 2.4]].forEach(([r, i, w]) => circle(s, m, x, y, r, w, 16, { in: i, by: null })); } },
  reaper: { spd: 1.1, every: 7.5, moves: [(s, m, ux, uy) => { m.wind = 0.85; circle(s, m, m.x + ux * 105, m.y + uy * 105, 122, 0.8, 24); ev(s, 'wind', {}); }, (s, m) => { volley(s, m, 14, 110, rnd(s), TAU, 'soul'); volley(s, m, 14, 165, rnd(s), TAU, 'soul'); }, (s, m, ux, uy) => dashAt(s, m, ux, uy, 460, 44, 0.75)],
    mad: (s, m) => { const o = rnd(s) * 60 - 30; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if ((i + j) % 2 === 0) circle(s, m, s.x + i * 92 + o, s.y + j * 92, 47, 1.05 + Math.hypot(i, j) * 0.14, 16, { by: null }); } },
  source: { spd: 0.95, every: 8, echo: true, moves: [(s, m) => fanLanes(s, m, rnd(s) * TAU, [0, 1, 2, 3, 4, 5].map((i) => i * TAU / 6), 420, 17, 1, 16), (s, m) => circle(s, m, s.x, s.y, 190, 1.1, 20, { in: 60, by: null }), (s, m) => around6(s, m, 7, 56, 18, 48, 0.95, 0.1, 15), (s, m) => blinkTo(s, m, s.x + rnd(s) * 60 - 30, s.y - 30, 92, 0.95, 22), (s, m) => { const a = rnd(s) * TAU; for (let i = 0; i < 22; i++) { const b = a + i * 0.57, v = 75 + i * 5; s.foe.push({ x: m.x, y: m.y - 16, vx: Math.cos(b) * v, vy: Math.sin(b) * v, life: 5, dmg: 12, look: 'noise' }); } ev(s, 'spit', {}); }],
    mad: (s, m) => { circle(s, m, m.x, m.y, 150, 0.95, 18, { hype: 260 }); m.wind = 1; brood(s, m, 'glitch', 2); } },
};
export function rule(s, m, d, ux, uy) {
  const B = BOSS[m.kind]; if (!m.mad && m.hp < m.max / 2) { m.mad = true; m.spd *= 1.25; m.call = 1; ev(s, 'mad', { kind: m.kind }); }
  if (gone(s, m)) return [ux, uy, 0]; if (leaping(m)) return m.go; if (m.dash > 0) { m.dash -= DT; return [m.ux, m.uy, 460]; } if (m.wind > 0) { m.wind -= DT; if (m.wind <= 0 && m.run) { m.dash = m.run; m.run = 0; } return [ux, uy, 0]; }
  if (m.mad && (m.call -= DT) < 0) { m.call = B.every; B.mad(s, m, ux, uy); return [ux, uy, m.spd]; } if (m.act >= 0 || d > s.view + 40) return [ux, uy, m.spd];
  m.act = m.mad ? 2.4 : 3.1; let q = Math.floor(rnd(s) * (B.moves.length - 1)); if (q >= (m.last ?? 99)) q++; m.last = q; const n = s.zones.length; B.moves[q](s, m, ux, uy, d);
  if (B.echo && m.mad) for (const z of s.zones.slice(n)) if (z.k === 'blow') s.zones.push({ ...z, by: null, warn: z.warn + 0.7, full: z.full + 0.7, dmg: z.dmg * 0.8 }); // every hit comes twice
  return [ux, uy, m.gone > 0 || m.leap > 0 ? 0 : m.spd];
}
// ---- the place itself
export function timed(s) {
  const W = WILD[s.world]; s.trainAt = s.t + 18 + rnd(s) * 8;
  if (W.timed === 'wall') { const dir = rnd(s) < 0.5 ? 1 : -1; s.walls.push({ y: s.y - dir * s.view * 0.92, dir, gx: s.x + rnd(s) * WGAP, warn: 1.4, full: 1.4, hit: new Set(), look: W.look }); ev(s, 'wall', { w: s.world }); }
  else if (W.timed === 'row') { const a = rnd(s) * Math.PI, c = Math.cos(a), n = Math.sin(a), k = (W.n - 1) / 2; for (let i = -k; i <= k; i++) s.zones.push({ k: 'blow', look: W.look, x: s.x + c * i * 128, y: s.y + n * i * 128, r: 60, warn: 1.5 + (i + k) * 0.13, full: 1.5 + (i + k) * 0.13, dmg: 0, part: 0.2, spill: W.look === 'lava' && i % 2 === 0 }); ev(s, 'row', { w: s.world }); }
  else { const a = rnd(s) * TAU, c = Math.cos(a), n = Math.sin(a), q = s.view + 90; s.rovers.push({ x: s.x - c * q, y: s.y - n * q, ux: c, uy: n, r: 46, len: q * 2, warn: 1.5, full: 1.5, gone: 0, hit: new Set(), look: W.look }); ev(s, 'rover', { w: s.world }); }
}
export function rove(s) { // one big thing crossing the screen in a straight line
  for (const o of s.rovers) {
    if ((o.warn -= DT) > 0) continue; const v = 330 * DT; o.x += o.ux * v; o.y += o.uy * v; o.gone += v; if (!o.hit.has(0) && (s.x - o.x) ** 2 + (s.y - o.y) ** 2 < (o.r + 8) ** 2) { o.hit.add(0); hurtHero(s, 0, 0.24); }
    s.how = WILD[s.world]?.how || ''; for (const m of s.mobs) if (!o.hit.has(m.id) && (m.x - o.x) ** 2 + (m.y - o.y) ** 2 < (o.r + m.r * 0.6) ** 2) { o.hit.add(m.id); hurtMob(s, m, m.max * (tank(m) ? 0.04 : m.guard ? 0.3 : 0.8), (m.x - o.x) * 5, (m.y - o.y) * 5); } s.how = '';
  }
  s.rovers = s.rovers.filter((o) => o.gone < o.len);
}
export function help(s, q) { // true when this machine is one of ours
  const k = mult(s) * s.armPw, within = (r) => s.mobs.filter((m) => m.hp > 0 && (m.x - q.x) ** 2 + (m.y - q.y) ** 2 < r * r);
  if (q.type === 'grav') s.traps.push({ k: 'hole', x: q.x, y: q.y - 60, life: 4.5, full: 4.5, tick: 0, r: 330, dmg: 9 * k, end: 8, sup: true });
  else if (q.type === 'show') { const near = within(480); for (let i = 0; i < 16 && near.length; i++) { const m = near[Math.floor(rnd(s) * near.length)]; s.traps.push({ k: 'strike', x: m.x + rnd(s) * 40 - 20, y: m.y + rnd(s) * 40 - 20, life: 0.2 + i * 0.16, dmg: 55 * k, splash: 78, look: 'party' }); } }
  else if (q.type === 'spray') { s.how = 'burn'; for (const m of within(400)) { m.burn = 40 * k; m.burnT = 4; hurtMob(s, m, 40 * k); } s.how = ''; ev(s, 'ult', { id: 'inferno', x: q.x, y: q.y, r: 400 }); }
  else if (q.type === 'bell') { ev(s, 'toll', { x: q.x, y: q.y, r: 440 }); for (const m of within(440)) { const d = Math.hypot(m.x - q.x, m.y - q.y) || 1; m.sub = false; m.up = 5; hurtMob(s, m, 75 * k, (m.x - q.x) / d * 900, (m.y - q.y) / d * 900); } }
  else if (q.type === 'jam') { s.foe.length = 0; ev(s, 'jam', { x: q.x, y: q.y, r: s.view }); for (const m of s.mobs) if (tank(m)) m.slow = s.t + 5; else m.ice = s.t + 4.5; } else return false; return true;
}
// ---- what a full set with all five relics does by itself, again and again
export const POWER = {
  arctic: [15, (s, k, near) => { const a = rnd(s) * TAU, m = near[0]; for (let i = -4; i <= 4; i++) s.traps.push({ k: 'strike', x: m.x + Math.cos(a) * i * 64, y: m.y + Math.sin(a) * i * 64, life: 0.4 + (i + 4) * 0.08, dmg: 95 * k, splash: 80, big: true }); ev(s, 'jet', { a, ally: true }); }],
  xeno: [15, (s, k, near) => { const m = near[Math.floor(near.length / 2)]; s.traps.push({ k: 'hole', x: m.x, y: m.y, life: 3, full: 3, tick: 0, r: 220, dmg: 11 * k, end: 10, sup: true }); }],
  circus: [14, (s, k, near) => { for (let i = 0; i < 14; i++) { const m = near[Math.floor(rnd(s) * near.length)]; s.traps.push({ k: 'strike', x: m.x, y: m.y, life: 0.2 + i * 0.09, dmg: 62 * k, splash: 66, look: 'party' }); } }],
  forge: [14, (s, k) => { s.traps.push({ k: 'wave', look: 'lava', x: s.x, y: s.y, r: 20, max: 270, v: 330, life: 3, dmg: 80 * k, burn: 26 * k, seen: new Set() }); }],
  bloom: [15, (s, k, near) => { s.hp = Math.min(s.maxhp, s.hp + s.maxhp * 0.12); s.how = ''; for (const m of near) if (!tank(m)) m.ice = Math.max(m.ice, s.t + 2.6); else m.slow = s.t + 3; for (const m of near) hurtMob(s, m, 45 * k); ev(s, 'roots', { x: s.x, y: s.y, r: s.view }); }],
  grave: [14, (s, k) => { for (let i = 0; i < 16; i++) shot(s, 'soul', s.x, s.y, i * TAU / 16, 300, { r: 10, dmg: 62 * k, life: 3, home: 7, pierce: 1 }); ev(s, 'toll', { x: s.x, y: s.y, r: 150 }); }],
  echo: [16, (s, k, near) => { for (const m of near) { hurtMob(s, m, 85 * k); if (tank(m)) m.slow = s.t + 3; else m.ice = Math.max(m.ice, s.t + 2); } ev(s, 'jam', { x: s.x, y: s.y, r: s.view }); }],
};
export function setPower(s) { const P = POWER[s.set]; if (!P || s.relicN < 5 || (s.setCd -= DT) > 0) return; const near = s.mobs.filter((m) => m.hp > 0 && !m.sub && (m.x - s.x) ** 2 + (m.y - s.y) ** 2 < (s.view * 0.85) ** 2); if (near.length < 3 && !near.some((m) => m.type === 'boss')) return; s.setCd = P[0]; ev(s, 'power', { id: s.set }); P[1](s, mult(s) * s.armPw, near); }
// ---- the seven guns
const fanOut = (s, k, a0, p, v, o) => { for (let i = 0; i < p.n; i++) { const a = a0 + (i - (p.n - 1) / 2) * p.spread; shot(s, k, s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 20, a, v, { src: o.id, dmg: p.dmg, pierce: p.pierce || 0, ...o }); } ev(s, 'shoot', { id: o.id, a: a0 }); };
export const FIRE = {
  hail(s, p, a0, m, sup) { s.hail = (s.hail || 0) + 1; const cold = s.hail % p.nth === 0; fanOut(s, 'hail', a0 + (rnd(s) - 0.5) * 0.12, p, 640, { id: 'hail', r: 7, life: 0.72, slow: cold ? 1.6 : 0, ice: cold ? 0.9 : 0, cold, sup }); },
  void(s, p, a0, m, sup) { fanOut(s, 'void', a0, p, 150, { id: 'void', r: p.r, life: p.life, pierce: 1e9, tug: p.tug, again: 0.34, endr: p.end ? p.r * 3 : 0, enddmg: p.dmg * (p.end || 0), push: 0, sup }); },
  trick(s, p, a0, m, sup) { fanOut(s, 'ball', a0, p, 440, { id: 'trick', r: 11, life: 2.2, bounce: p.bounce, pop: p.pop, sup }); },
  magma(s, p, a0, m, sup) { const d = Math.max(60, Math.hypot(m.x - s.x, m.y - s.y)); for (let i = 0; i < p.n; i++) { const a = a0 + (i - (p.n - 1) / 2) * 0.42, t = 0.42 + d / 900; shot(s, 'blob', s.x, s.y, a, d / t, { src: 'magma', r: 1, dmg: p.dmg, splash: p.splash, life: t, t0: t, pierce: 1e9, lava: p.pool, lavat: p.hold, sup }); } ev(s, 'launch', { id: 'magma', a: a0 }); },
  thorn(s, p, a0, m, sup) { ev(s, 'whip', { id: 'thorn', a: a0, r: p.range, ang: p.ang, sup }); let n = 0; for (const o of s.mobs) { if (o.hp <= 0) continue; const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy); if (d > p.range + o.r || (p.ang < 3 && Math.abs(wrapA(deg(dy, dx) - a0)) > p.ang + o.r / Math.max(d, 1))) continue; hurtMob(s, o, p.dmg, dx / (d || 1) * 90, dy / (d || 1) * 90); chill(s, o, p.slow, p.root); n++; } s.hp = Math.min(s.maxhp, s.hp + s.maxhp * p.heal * Math.min(n, 8)); },
  soul(s, p, a0, m, sup) { fanOut(s, 'soul', a0, p, 300, { id: 'soul', r: 11, life: 2, home: 6, kids: p.kids, sup }); },
  pulse(s, p, a0, m, sup) { for (let i = 0; i < p.n; i++) s.traps.push({ k: 'wave', look: 'noise', x: s.x, y: s.y, on: true, r: 12, max: p.r, v: 380, wait: i * 0.32, life: 4, dmg: p.dmg * (i ? 0.7 : 1), push: 170, stun: p.stun, seen: new Set(), sup }); ev(s, 'shoot', { id: 'pulse', a: a0 }); },
};
export function guide(s, b) { // shots that steer, or drag things along with them
  if (b.home) { const m = nearest(s, b.x, b.y, 300, b.seen); if (m) { const a = deg(b.vy, b.vx), t = wrapA(deg(m.y - m.r * 0.5 - b.y, m.x - b.x) - a), n = a + Math.sign(t) * Math.min(Math.abs(t), b.home * DT), v = Math.hypot(b.vx, b.vy); b.vx = Math.cos(n) * v; b.vy = Math.sin(n) * v; } }
  if (b.again && (b.tk = (b.tk || 0) + DT) > b.again) { b.tk = 0; b.seen.clear(); } if (b.tug) for (const m of s.mobs) { const dx = b.x - m.x, dy = b.y - m.y, d = Math.hypot(dx, dy) || 1; if (d < b.tug && d > 10 && !tank(m)) { const f = (m.type === 'brute' || m.type === 'slag' ? 45 : 105) * DT; m.x += dx / d * f; m.y += dy / d * f; } }
  if (b.life - DT <= 0 && b.endr) blast(s, b.x, b.y, b.endr, b.enddmg);
}
export function struck(s, b, m) { // after a shot has hit someone
  if (b.bounce > 0) { b.bounce--; const o = nearest(s, b.x, b.y, 260, b.seen); if (o) { const a = deg(o.y - o.r * 0.5 - b.y, o.x - b.x), v = Math.hypot(b.vx, b.vy); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.life = Math.max(b.life, 0.7); b.pierce++; ev(s, 'boing', { x: b.x, y: b.y }); } }
  if (b.kids && m.hp <= 0 && s.shots.length < 90) for (let i = 0; i < b.kids; i++) shot(s, 'soul', m.x, m.y - 10, rnd(s) * TAU, 300, { src: 'soul', r: 9, dmg: b.dmg * 0.7, life: 1.4, home: 7, sup: b.sup });
}
export function ground(s, t) { // our own things on the floor: waves that run outwards and lava that stays
  if (t.k === 'wave') { if (t.wait > 0) { t.wait -= DT; if (t.on) { t.x = s.x; t.y = s.y; } return; } t.r += t.v * DT; if (t.r > t.max) t.life = 0; s.how = t.look === 'lava' ? 'burn' : 'zap'; for (const m of s.mobs) { if (m.hp <= 0 || t.seen.has(m.id)) continue; const dx = m.x - t.x, dy = m.y - t.y, d = Math.hypot(dx, dy) || 1; if (d > t.r + m.r) continue; t.seen.add(m.id); hurtMob(s, m, t.dmg, dx / d * (t.push || 60), dy / d * (t.push || 60)); if (t.burn) { m.burn = t.burn; m.burnT = 3; } if (t.stun) chill(s, m, 1, t.stun); } s.how = ''; }
  else if (t.k === 'lava' && (t.tick -= DT) <= 0) { t.tick = 0.3; s.how = 'burn'; for (const m of s.mobs) if (m.type !== 'drone' && (m.x - t.x) ** 2 + (m.y - t.y) ** 2 < (t.r + m.r * 0.6) ** 2) hurtMob(s, m, t.dmg, 0, 0, rnd(s) < 0.6); s.how = ''; }
}
