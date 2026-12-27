// What makes one run different from the next: fused guns, events between the bosses, and the cursed altar.
// Rules only, same promises as sim.js: no DOM, no clock, no Math.random.
import { DT, MOBS, MOB_CAP, addMob, hurtMob, hurtHero, nearest, shot, blast, chill, around, rnd, mult, infect, drop, stats, clearOf } from './sim.js';
const TAU = 6.2832, ev = (s, k, o) => s.ev.push({ k, ...o }), wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a)), d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
// ---- the eight fused guns
function chain(s, m, n, reach, each) { const seen = new Set(), pts = []; for (let o = m; o && n-- > 0; o = nearest(s, o.x, o.y, reach, seen)) { seen.add(o.id); pts.push([o.x, o.y - o.r]); each(o); } return pts; }
export const MELT = {
  frostfire(s, p, a0) {
    s.melt = (s.melt || 0) + 1; const cold = s.melt % p.nth === 0; ev(s, 'melt', { id: 'frostfire', a: a0, range: p.range, ang: p.ang, cold }); s.how = cold ? 'ice' : 'burn';
    for (const o of s.mobs) { const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy); if (d > p.range + o.r || Math.abs(wrapA(Math.atan2(dy, dx) - a0)) > p.ang + o.r / Math.max(d, 1)) continue; hurtMob(s, o, p.dmg * (cold ? 2 : 1), 0, 0, rnd(s) < 0.6); o.burn = Math.max(o.burnT > 0 ? o.burn : 0, p.burn); o.burnT = 2.5; chill(s, o, p.slow, cold ? p.ice : 0); } s.how = ''; },
  tesla(s, p, a0) {
    const hit = []; for (let i = 0; i < p.n; i++) { const a = a0 + (i - (p.n - 1) / 2) * p.spread, c = Math.cos(a), n = Math.sin(a); ev(s, 'lance', { id: 'tesla', x: s.x, y: s.y, a, len: p.len, w: p.w }); s.how = 'zap'; for (const m of s.mobs) { const dx = m.x - s.x, dy = m.y - s.y, f = dx * c + dy * n; if (f > -m.r && f < p.len + m.r && Math.abs(dy * c - dx * n) < p.w + m.r) { hurtMob(s, m, p.dmg, c * 60, n * 60); hit.push(m); } } }
    for (const m of hit.slice(0, p.forks)) { const o = nearest(s, m.x, m.y, 150, new Set(hit.map((q) => q.id))); if (o) { hurtMob(s, o, p.dmg * 0.7); ev(s, 'zap', { pts: [[m.x, m.y - m.r], [o.x, o.y - o.r]] }); } } s.how = ''; ev(s, 'shoot', { id: 'tesla', a: a0 }); },
  warhead(s, p, a0) { for (let i = 0; i < p.n; i++) shot(s, 'rocket', s.x, s.y, a0 + (i - (p.n - 1) / 2) * 0.5, 330, { src: 'warhead', r: 12, dmg: p.dmg, splash: p.splash, lay: p.lay, life: 1.4, sup: true }); ev(s, 'shoot', { id: 'warhead', a: a0 }); },
  halo(s, p) { s.haloA = (s.haloA || 0) + DT * 3.4; for (const [x, y] of halos(s, p)) for (const m of s.mobs) if (s.t > (m.halo || 0) && (m.x - x) ** 2 + (m.y - y) ** 2 < (m.r + 22 * p.size) ** 2) { m.halo = s.t + p.again; hurtMob(s, m, p.dmg, (m.x - s.x) * 0.8, (m.y - s.y) * 0.8); } },
  storm(s, p, a0) { s.stormA = (s.stormA || 0) + 0.21; for (let i = 0; i < p.n; i++) { const a = s.stormA + i * TAU / p.n; shot(s, 'bolt', s.x + Math.cos(a) * 18, s.y + Math.sin(a) * 18, a, 540, { dmg: p.dmg, pierce: p.pierce, life: 0.62, gold: true }); } ev(s, 'shoot', { id: 'storm', a: a0 }); },
  virus(s, p, a0, m) { s.how = 'zap'; let last = m; const pts = chain(s, m, p.jumps, 165, (o) => { infect(o, { dmg: p.dmg * 0.4, r: p.burst, gen: p.gen }); hurtMob(s, o, p.dmg); last = o; }); s.how = ''; ev(s, 'zap', { id: 'virus', a: a0, pts: [[s.x, s.y - 30], ...pts], c: 'green' }); ev(s, 'shoot', { id: 'virus', a: a0 }); s.traps.push({ k: 'pool', x: last.x, y: last.y, r: p.pool, life: 2.4, tick: 0.15, dmg: p.dmg * 0.25, sup: true }); },
  grid(s, p) { for (let i = 0; i < p.n; i++) { const a = rnd(s) * TAU; s.traps.push({ k: 'turret', call: true, x: s.x + Math.cos(a) * 66, y: s.y + Math.sin(a) * 60, life: p.life, cd: 0.2 + i * 0.16, rate: p.rate, dmg: p.dmg, splash: p.splash, a, sup: true }); } ev(s, 'grid', {}); },
  star(s, p) { const t = s.traps.find((q) => q.star); if (t) { t.life = t.full = 2; t.dmg = p.dmg; t.r = p.r; } else s.traps.push({ k: 'hole', star: true, x: s.x + 60, y: s.y - 40, life: 2, full: 2, tick: 0, r: p.r, dmg: p.dmg, sup: true }); },
};
export function halos(s, p = stats(s, 'halo')) { const r = p.lo + (p.hi - p.lo) * (0.5 - 0.5 * Math.cos(s.t * 1.9)); return Array.from({ length: p.n }, (_, i) => { const a = (s.haloA || 0) + i * TAU / p.n; return [s.x + Math.cos(a) * r, s.y + Math.sin(a) * r * 0.86, p.size]; }); }
export function roam(s, t) { // the dark star: goes for the nearest enemy but never leaves you
  const m = nearest(s, s.x, s.y, 280), tx = m ? m.x : s.x + 60, ty = m ? m.y : s.y - 40, d = Math.hypot(tx - t.x, ty - t.y) || 1, v = Math.min(d, 150 * DT); t.x += (tx - t.x) / d * v; t.y += (ty - t.y) / d * v; const q = Math.hypot(t.x - s.x, t.y - s.y); if (q > 240) { t.x = s.x + (t.x - s.x) / q * 240; t.y = s.y + (t.y - s.y) / q * 240; }
  for (const b of s.foe) if (d2(b, t) < (t.r * 0.7) ** 2) { b.life = 0; ev(s, 'block', { x: b.x, y: b.y }); }
}
export function layMines(s, b) { for (let i = 0; i < b.lay; i++) { const a = i * TAU / b.lay + rnd(s), q = b.splash * (0.55 + rnd(s) * 0.4); s.traps.push({ k: 'mine', x: b.x + Math.cos(a) * q, y: b.y + Math.sin(a) * q, life: 9, arm: 0.4, dmg: b.dmg * 0.55, splash: b.splash * 0.62, sup: true }); } }

// ---- events: one between two bosses, never two at once
export const EVENTS = { moon: ['danger', 28], dark: ['danger', 26], horde: ['danger', 16], gold: ['treasure', 24], supply: ['treasure', 42], coins: ['treasure', 14], hold: ['job', 42], guard: ['job', 30], nests: ['job', 50], hunter: ['hunter', 45] };
export const FIRST_EVENT = 70, EVENT_GAP = 72; // seconds into the run, then after each boss appears
const tier = (s) => 2 + Math.floor(s.t / 90), hpOf = (m, k) => { m.hp = m.max *= k; };
function burstCoins(s, x, y, n, v) { for (let i = 0; i < n; i++) { const a = i * TAU / n, q = 130 + rnd(s) * 180; Object.assign(drop(s, 'coin', x, y, v), { fly: 0.34, vx: Math.cos(a) * q, vy: Math.sin(a) * q * 0.8 }); } }
function nextEvent(s) { // each kind once before any comes round again, and a hunter that got away always comes back first
  if (s.hunt > 0) { s.kinds = (s.kinds || []).filter((k) => k !== 'hunter'); return 'hunter'; }
  if (!s.kinds?.length) { s.kinds = ['danger', 'treasure', 'job', 'hunter']; for (let i = 3; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [s.kinds[i], s.kinds[j]] = [s.kinds[j], s.kinds[i]]; } if (s.t < 120) s.kinds.sort((a, b) => (a === 'hunter') - (b === 'hunter')); } // no hunter in the first two minutes
  const kind = s.kinds.shift(), fresh = Object.keys(EVENTS).filter((k) => EVENTS[k][0] === kind && !s.seen.includes(k)), pool = fresh.length ? fresh : Object.keys(EVENTS).filter((k) => EVENTS[k][0] === kind); return pool[Math.floor(rnd(s) * pool.length)];
}
export function startEvent(s, k = nextEvent(s)) {
  const e = s.event = { k, kind: EVENTS[k][0], left: EVENTS[k][1], full: EVENTS[k][1], p: 0, tick: 0 }; s.seen = s.seen.filter((q) => q !== k); s.seen.push(k); if (s.seen.length > 6) s.seen.shift(); s.eventAt = 1e9;
  const place = (d) => { [e.x, e.y] = around(s, d); clearOf(e, 40, s.world); };
  if (k === 'horde') e.a = rnd(s) * TAU;
  if (k === 'gold') { const m = addMob(s, 'shambler', ...around(s, 190)); m.gold = m.calm = true; hpOf(m, 20); m.spd = 122; m.paid = 1; e.m = m; }
  if (k === 'supply') { place(260); e.warn = 3; s.zones.push({ k: 'blow', look: 'boom', x: e.x, y: e.y, r: 62, warn: 3, full: 3, dmg: 14 }); }
  if (k === 'hold') { place(230); e.r = 98; }
  if (k === 'guard') { place(200); e.hp = 1; e.cd = 0.5; }
  if (k === 'nests') e.nests = [0, 1, 2].map((i) => { const a = rnd(s) + i * 2.0944, o = { x: s.x + Math.cos(a) * 270, y: s.y + Math.sin(a) * 270 }; clearOf(o, 34, s.world); const m = addMob(s, 'nest', o.x, o.y); m.still = m.calm = true; m.act = 1 + i; return m; });
  if (k === 'hunter') { const n = s.hunt, m = e.m = addMob(s, 'hunter', ...around(s, s.view * 0.8)); hpOf(m, 1 + 0.8 * n); m.lv = n; m.size = 1 + 0.12 * Math.min(n, 4); m.spd *= 1 + 0.08 * Math.min(n, 4); m.act = 1.4; }
  ev(s, 'event', { id: k, n: s.hunt, x: e.x, y: e.y }); return e;
}
function finish(s, won) {
  const e = s.event; s.event = null; ev(s, 'eventend', { id: e.k, won, x: e.x ?? s.x, y: e.y ?? s.y }); if (won) { s.jobs++; s.done[e.k] = 1; }
  if (!won) { if (e.k === 'hunter') s.hunt++; if (e.m) e.m.gone2 = true; for (const n of e.nests || []) if (n.hp > 0) { n.gone2 = true; for (let i = 0; i < 6 && s.mobs.length < MOB_CAP; i++) addMob(s, 'runner', n.x + Math.cos(i) * 30, n.y + Math.sin(i) * 30); } s.mobs = s.mobs.filter((m) => !m.gone2); return; }
  const at = (k, n, o = 0) => { const a = rnd(s) * TAU, big = e.x === undefined; return drop(s, k, (big ? s.x : e.x) + Math.cos(a) * (big ? 90 : 46) + o, (big ? s.y : e.y) + Math.sin(a) * (big ? 80 : 46), n); };
  if (e.kind === 'danger') { at('chest', 1); at('shard', 3); } if (e.k === 'dark') at('dia', 1);
  if (e.k === 'hold') { at('box', 1); at('shard', 4); } if (e.k === 'guard') { at('box', 1); at('dia', 2); at('med', 1); } if (e.k === 'nests') { at('crate', 1); at('chest', 1); at('shard', 4); }
}
export const dropEvent = (s) => { if (s.event) finish(s, false); }; // the place changed under it
export function events(s) {
  const e = s.event; if (!e) { if (s.t > s.eventAt && !s.mobs.some((m) => m.type === 'boss' && m.hp > 0) && s.bossAt - s.t > 6) startEvent(s); return; }
  e.left -= DT; e.tick -= DT;
  if (e.k === 'horde' && e.tick <= 0 && e.left > 3) { e.tick = 1.3; const c = Math.cos(e.a), n = Math.sin(e.a), far = s.view + 50; for (let i = -4; i <= 4 && s.mobs.length < MOB_CAP; i++) { const m = addMob(s, i % 3 ? 'shambler' : 'runner', s.x + c * far - n * i * 42, s.y + n * far + c * i * 42); m.spd *= 1.5; } }
  if (e.k === 'coins' && e.tick <= 0) { e.tick = 0.13; const a = rnd(s) * TAU, q = Math.sqrt(rnd(s)) * s.view * 0.72, rare = rnd(s) < 0.012; Object.assign(drop(s, rare ? 'dia' : 'coin', s.x + Math.cos(a) * q, s.y + Math.sin(a) * q, rare ? 1 : tier(s)), { fall: 0.55 }); }
  if (e.k === 'supply') { if (e.warn > 0) { if ((e.warn -= DT) <= 0) ev(s, 'landed', { x: e.x, y: e.y }); } else if ((s.x - e.x) ** 2 + (s.y - e.y) ** 2 < 46 ** 2) { burstCoins(s, e.x, e.y, 12, tier(s) * 2); drop(s, 'med', e.x, e.y + 30); drop(s, 'shard', e.x + 30, e.y, 3); s.queue.push({ kind: 'crate', cards: null }); return finish(s, true); } else if (e.left <= 0) { blast(s, e.x, e.y, 120, 60 * mult(s)); return finish(s, false); } }
  if (e.k === 'hold') { e.in = (s.x - e.x) ** 2 + (s.y - e.y) ** 2 < e.r ** 2; if (e.in) e.p += DT / 12; if (e.p >= 1) { blast(s, e.x, e.y, 230, 160 * mult(s)); return finish(s, true); } }
  if (e.k === 'guard') {
    let n = 0; for (const m of s.mobs) if (m.hp > 0 && !m.sub && (m.x - e.x) ** 2 + (m.y - e.y) ** 2 < (m.r + 20) ** 2) n++; if (n) { e.hp -= Math.min(n, 5) * 0.03 * DT * 1.6; e.hurt = 0.2; if (e.hp <= 0) return finish(s, false); } e.hurt = (e.hurt || 0) - DT; e.p = e.hp;
    if ((e.cd -= DT) <= 0) { const m = nearest(s, e.x, e.y, 300); if (m) { e.cd = 0.55; e.aim = Math.atan2(m.y - e.y, m.x - e.x); shot(s, 'bolt', e.x, e.y, e.aim, 500, { dmg: 16 * mult(s) }); ev(s, 'pew', { x: e.x, y: e.y, a: e.aim }); } } if (e.left <= 0) return finish(s, true); }
  if (e.k === 'nests') { const up = e.nests.filter((m) => m.hp > 0); e.p = 1 - up.length / 3; if (!up.length) { e.x = undefined; return finish(s, true); } for (const m of up) if ((m.act -= DT) < 0) { m.act = 3.2; if (s.mobs.length < MOB_CAP) { const o = addMob(s, 'runner', m.x + 24, m.y + 16); ev(s, 'raise', { x: o.x, y: o.y }); } } }
  if (e.k === 'gold' || e.k === 'hunter') { e.p = 1 - e.m.hp / e.m.max; if (e.m.hp <= 0) return finish(s, true); }
  if (e.left <= 0) finish(s, e.kind === 'danger' || e.k === 'coins');
}
export function flee(s, m, d, ux, uy) { // the gold one keeps running, but never so far that you lose it
  const w = Math.sin(s.t * 2.3 + m.id) * 0.9, k = d > s.view * 0.62 ? -1 : 1, x = -ux * k - uy * w, y = -uy * k + ux * w, l = Math.hypot(x, y) || 1; return [x / l, y / l, d > s.view * 0.45 ? m.spd * 0.75 : m.spd]; }
export function goldHit(s, m) { while (m.paid > 0 && m.hp / m.max < m.paid - 0.08) { m.paid -= 0.08; const a = rnd(s) * TAU; Object.assign(drop(s, 'coin', m.x, m.y, tier(s)), { fly: 0.3, vx: Math.cos(a) * 170, vy: Math.sin(a) * 140 }); } }
export function spoils(s, m) { // the three special ones pay in their own way. True when it was one of them
  if (m.gold) { burstCoins(s, m.x, m.y, 18, tier(s) * 3); drop(s, 'dia', m.x, m.y, 2); drop(s, 'shard', m.x + 24, m.y, 4); return true; }
  if (m.type === 'nest') { burstCoins(s, m.x, m.y, 5, tier(s)); return true; }
  if (m.type === 'hunter') { s.hunt = 0; drop(s, 'box', m.x, m.y); drop(s, 'crate', m.x + 70, m.y); drop(s, 'dia', m.x - 40, m.y, 2 + m.lv); drop(s, 'shard', m.x, m.y - 40, 6 + 4 * m.lv); burstCoins(s, m.x, m.y, 12, tier(s) * 2); return true; }
}

// ---- the cursed altar: one on every level. Step in for a deal, walk past to leave it
export const DEALS = {
  blood: { name: 'Blood Price', gift: '+35% damage', cost: '30% less max health', icon: 'dmg', f: (s) => { s.power *= 1.35; s.maxhp = Math.round(s.maxhp * 0.7); s.hp = Math.min(s.hp, s.maxhp); } },
  glass: { name: 'Glass Skin', gift: 'Weapons fire 25% faster', cost: 'Hits hurt 30% more', icon: 'rate', f: (s) => { s.haste *= 1.25; s.guard /= 1.3; } },
  greed: { name: 'Fool\'s Gold', gift: 'Double coins', cost: 'New enemies have 30% more health', icon: 'coin', f: (s) => { s.greed *= 2; s.tough *= 1.3; } },
  life: { name: 'Second Heart', gift: '+1 extra life', cost: 'You move 12% slower', icon: 'hp', f: (s) => { s.revives++; s.boots *= 0.88; } },
  hunger: { name: 'Hungry Mind', gift: '+60% experience', cost: 'New enemies are 12% faster', icon: 'gem2', f: (s) => { s.learn *= 1.6; s.swift *= 1.12; } },
  pact: { name: 'Titan Pact', gift: '2 gear boxes now', cost: 'The next boss has double health', icon: 'box', f: (s) => { s.pact *= 2; for (const x of [-60, 60]) drop(s, 'box', s.x + x, s.y + 60); } },
  toll: { name: 'Dead Man\'s Toll', gift: 'A crate with only Legendary cards', cost: 'Half of this run\'s coins', icon: 'crate', f: (s) => { s.coins /= 2; s.queue.push({ kind: 'crate', cards: null, fate: true }); } },
};
export function altars(s) {
  if (s.t > s.altarAt) { s.altarAt = 1e9; const a = s.altar = { hold: 0 }; [a.x, a.y] = around(s, s.view * 0.9 + 60); clearOf(a, 60, s.world); ev(s, 'altar', {}); }
  const a = s.altar; if (!a) return; if ((s.x - a.x) ** 2 + (s.y - a.y) ** 2 > 54 ** 2) { a.hold = 0; return; } if ((a.hold += DT) >= 0.9) { s.altar = null; ev(s, 'deal', { x: a.x, y: a.y }); s.queue.push({ kind: 'altar', cards: null }); }
}
export function bargain(s) { let pool = Object.keys(DEALS).filter((k) => !s.deals.includes(k)); if (pool.length < 2) pool = Object.keys(DEALS); const out = []; while (out.length < 2) out.push({ t: 'd', id: pool.splice(Math.floor(rnd(s) * pool.length), 1)[0], rar: 3 }); return [...out, { t: 'd', id: 'none', rar: 0 }]; }
