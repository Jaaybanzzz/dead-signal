// Dead Signal rules. Pure: no DOM, no clock, no Math.random. step() advances 1/60 s; the UI drains s.ev for effects.
import { WEAPONS, FUSES, SKILLS, RARITY, WMAX, SMAX, PATH_AT, MAIN_BONUS, gunOf, mateOf } from './weapons.js';
import { worldOf, relicOf, WSETS } from './worlds.js';
import { DEEP, WILD, ACT, BOSS, FIRE, rule, fell, shielded, warded, timed, rove, help, setPower, guide, struck, ground } from './deep.js'; // worlds 4 to 10
import { MELT, roam, layMines, events, dropEvent, flee, goldHit, spoils, altars, bargain, DEALS, FIRST_EVENT, EVENT_GAP } from './wild.js'; // fusions, events, the altar
export const DT = 1 / 60, CELL = 380, MAX_W = 4, MAX_S = 4, MOB_CAP = 260;
export const MOBS = {
  shambler: { hp: 14, spd: 50, dmg: 8, r: 15, xp: 1, from: 0, w: 10 },
  runner: { hp: 10, spd: 98, dmg: 7, r: 13, xp: 1, from: 40, w: 5 },
  drone: { hp: 22, spd: 74, dmg: 9, r: 15, xp: 2, from: 90, w: 4 },
  spitter: { hp: 34, spd: 46, dmg: 9, r: 18, xp: 3, from: 140, w: 2.5 },
  brute: { hp: 130, spd: 40, dmg: 18, r: 28, xp: 8, from: 190, w: 1.6 },
  crawler: { hp: 26, spd: 112, dmg: 10, r: 15, xp: 2, from: 20, w: 4, world: 1 }, // swims under the water, then jumps and grabs
  shocker: { hp: 44, spd: 52, dmg: 10, r: 17, xp: 3, from: 70, w: 2.2, world: 1 }, // sends current down a line of water
  ooze: { hp: 40, spd: 50, dmg: 9, r: 20, xp: 2, from: 20, w: 3.6, world: 2 }, // falls apart into two smaller ones
  medic: { hp: 40, spd: 60, dmg: 8, r: 16, xp: 4, from: 60, w: 1.5, world: 2 }, // keeps back and drugs the others: full health, faster, tougher
  ...DEEP,
  nest: { hp: 230, spd: 0, dmg: 0, r: 27, xp: 0, from: 1e9, w: 0 }, // the last three only come when something calls them
  hunter: { hp: 520, spd: 96, dmg: 17, r: 21, xp: 0, from: 1e9, w: 0 },
  boss: { hp: 900, spd: 56, dmg: 26, r: 46, xp: 0, from: 1e9, w: 0 },
};
export const PERKS = { // permanent, bought with coins between runs. grow: how much dearer each level is than the one before
  power: { name: 'Power', text: '+6% damage', max: 50, cost: 60, grow: 1.2 }, armor: { name: 'Armor', text: '+12 max health', max: 50, cost: 45, grow: 1.19 },
  crit: { name: 'Weak Spots', text: '+2% chance to hit for double', max: 25, cost: 140, grow: 1.28 }, regen: { name: 'Self Repair', text: '+0.3 health a second', max: 20, cost: 90, grow: 1.3 },
  greed: { name: 'Greed', text: '+8% coins', max: 25, cost: 80, grow: 1.32 }, learn: { name: 'Fast Learner', text: '+4% experience', max: 20, cost: 110, grow: 1.3 },
  boots: { name: 'Boots', text: '+3% speed', max: 10, cost: 120, grow: 1.6 }, magnet: { name: 'Magnet', text: '+10% pickup range', max: 10, cost: 80, grow: 1.5 },
  charge: { name: 'Overcharge', text: 'Super skill charges 5% faster', max: 15, cost: 160, grow: 1.4 }, luck: { name: 'Lucky Cards', text: 'Rare cards show up more', max: 10, cost: 220, grow: 1.6 },
  reroll: { name: 'Reroll', text: '+1 reroll each run', max: 8, cost: 150, grow: 1.9 },
};
export const perkCost = (id, lvl) => Math.round(PERKS[id].cost * PERKS[id].grow ** lvl);
// Extra lives always cost diamonds. Up to three are kept for good; after that, getting back up is paid for on the spot and doubles every time in the same run.
export const LIVES = [60, 200, 500], upCost = (s) => 10 * 2 ** (s.ups2 || 0);
// Finishing a level (five minutes). n is the number of the level just finished; the first time ever pays far more.
export const levelPay = (n, first) => ({ coins: Math.round(120 * 1.24 ** (n - 1) * (first ? 3 : 1)), shard: 4 + Math.min(n, 12) + (first ? 10 : 0), dia: first ? 3 : 1 });
export const BOSS_FIRST = 120, BOSS_EVERY = 150, DANGER_EVERY = 300, UPS = ['over', 'shield', 'nuke', 'snow', 'rush'];
// Past level 13 gear grows by finding higher tiers, about 1.37 a level for damage and the same for staying alive, so enemies follow that instead of the steep start. Without this nobody could ever see level 50.
const KNEE = 12, grow = (a, b, d) => a ** Math.min(d, KNEE) * b ** Math.max(0, d - KNEE); export const foeHp = (d) => grow(1.6, 1.36, d), foeDmg = (d) => grow(1.22, 1.38, d);
const DCOIN = 1.24; // what one level does to enemy health, enemy damage and coins

export function rnd(s) { s.rs = (s.rs + 0x6D2B79F5) >>> 0; let t = s.rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export function newRun(seed, perks = {}, arm = 'pistol', kit = {}) { // kit: gear strengths from gear.js
  const p = (k) => perks[k] || 0, K = { arm: 1, head: 0, body: 0, legs: 0, core: 0, set: '', pet: null, danger: 0, ult: null, best: 0, mod: {}, ...kit }, M = K.mod, hp = Math.round((100 + 12 * p('armor') + 15 * K.body) * (M.hp || 1) * (K.set === 'titan' ? 1.3 : 1) * (WSETS.has(K.set) ? (K.set === 'metro' ? 1.15 : 1) + 0.05 * (K.relicN || 0) : 1) * (K.set === 'echo' ? 1.1 : 1));
  const s = { rs: seed >>> 0, world: worldOf(K.danger), zones: [], trains: [], walls: [], spills: [], rovers: [], graves: [], wards: [], trainAt: 14, relicAt: 1e9, have: K.relics || {}, relics: [], relicN: K.relicN || 0, arms: K.arms || [], held: 0, mend: 0, used: {}, hold: null, t: 0, x: 0, y: 0, hp, maxhp: hp, inv: 0, face: 2, walk: 0, xp: 0, level: 1, need: 5, kills: 0, coins: 0, bosses: 0,
    main: arm, weapons: { [arm]: 1 }, bonus: {}, path: {}, sup: {}, skills: {}, sk: {}, cd: { [arm]: 0.4 }, chests: 0, traps: [], mobs: [], shots: [], foe: [], drops: [], ev: [], queue: [], spawn: 0, swarmAt: 60, crateAt: 35, chestAt: 8, bossAt: BOSS_FIRST,
    orbA: 0, view: 460, over: false, id: 1, power: (1 + 0.06 * p('power')) * (1 + 0.1 * K.head) * (M.dmg || 1) * (WSETS.has(K.set) ? 1.1 + 0.05 * (K.relicN || 0) : 1) * (K.set === 'forge' ? 1.2 : K.set === 'echo' ? 1.1 : 1), boots: (M.spd || 1) * (1 + 0.03 * p('boots')) * (K.set === 'night' ? 1.12 : K.set === 'echo' ? 1.05 : 1), greed: (1 + 0.08 * p('greed')) * (1 + 0.1 * K.core) * (K.set === 'royal' ? 1.4 : 1) * (K.pet?.id === 'mag' ? 1 + 0.06 * K.pet.pw : 1),
    armPw: K.arm, guard: 1 + 0.08 * K.legs, set: K.set, setCd: 2.5, pet: K.pet && { ...K.pet, x: -30, y: -10, cd: 1 }, d0: K.danger, danger: K.danger, fx: {}, upAt: 20, boxAt: 60, boxes: 0, killed: {}, found: {}, ups: 0, dia: 0, ult: K.ult && { id: K.ult, ch: 0, need: 80, n: 0 }, rerolls: p('reroll') + (M.reroll || 0), revives: Math.min(LIVES.length, p('revive')), best: K.best, shard: 0, cleared: [], crit: 0.02 * p('crit') + (K.set === 'circus' ? 0.1 : 0), regen: 0.3 * p('regen') + (K.set === 'bloom' ? hp * 0.008 : 0), learn: (1 + 0.04 * p('learn')) * (M.xp || 1), grab: (1 + 0.1 * p('magnet')) * (M.reach || 1), charge: (1 + 0.05 * p('charge')) * (M.charge || 1), luck: 0.03 * p('luck'), dodge: (M.dodge || 0) + (K.set === 'grave' ? 0.1 : 0), stomp: M.stomp ? 4 : 0, storm: 0,
    event: null, eventAt: FIRST_EVENT, seen: [], hunt: 0, jobs: 0, done: {}, altar: null, altarAt: 1e9, deals: [], haste: 1, tough: 1, swift: 1, pact: 1, fused: [], spent: [] };
  hunt(s); for (let i = 0; i < 5; i++) addMob(s, 'shambler', ...around(s, 230 + i * 40)); return s; // something to shoot at once
}
// Scenery is a pure function of the grid cell, so an endless map needs no storage.
const PROP = [['barrel', 17], ['car', 40], ['block', 32], ['barrier', 34], ['rubble', 0], ['lamp', 9]];
const hash = (cx, cy) => { let h = (Math.imul(cx, 374761393) + Math.imul(cy, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
export function propAt(cx, cy, world = 0) {
  if (Math.abs(cx) + Math.abs(cy) < 1) return null;
  const h = hash(cx, cy);
  if (h % 100 > 55) return null; const [type, r] = PROP[(h >>> 7) % 6];
  const p = { type, r, x: (cx + 0.2 + ((h >>> 10) % 60) / 100) * CELL, y: (cy + 0.2 + ((h >>> 17) % 60) / 100) * CELL };
  if (world) { if (world === 1 && Math.abs(p.y - trackY(p.y)) < BED + 14 + r) return null; const q = stationAt(Math.floor(p.x / TRACK), Math.floor(p.y / TRACK)); if (q && Math.hypot(p.x - q.x, p.y - q.y) < r + 90) return null; } // nothing on the rails or on a helper
  return p;
}
// Subway: a rail line every TRACK units, helpers between the lines, and broken rails that put current in the water beside them. All pure functions of the place.
export const TRACK = 900, BED = 90, TRAIN = 1290, POOL = 64;
export const trackY = (y) => (Math.floor(y / TRACK) + 0.5) * TRACK;
export function stationAt(cx, cy, world = 1) { const h = hash(cx * 3 + 11, cy * 5 + 7); return h % 100 > 64 ? null : { id: cx + ' ' + cy, type: (h >>> 7) % 2 ? (world === 2 ? 'cryo' : WILD[world]?.help || 'gun') : 'heal', x: cx * TRACK + 180 + (h >>> 9) % 540, y: cy * TRACK + ((h >>> 19) % 2 ? 150 : TRACK - 150), r: 16 }; }
export function poolAt(i, row, t) { // live: 0 quiet, 1 flickers as a warning, 2 deadly
  const h = hash(i * 7 + 3, row * 13 + 5); if (h % 100 > 46) return null; const f = (t + (h % 450) / 100) % 4.5; return { x: (i + 0.2 + ((h >>> 8) % 60) / 100) * 460, y: (row + 0.5) * TRACK + ((h >>> 16) % 2 ? 1 : -1) * (BED + 8), live: f < 2.5 ? 0 : f < 3.3 ? 1 : 2 };
}
// Bio lab: vents that breathe poison on the same clock, and laser walls that sweep the room with a gap every WGAP units.
export const WGAP = 250, WOPEN = 104, inGap = (w, x, r = 0) => { const q = ((x - w.gx) % WGAP + WGAP) % WGAP; return q > r && q < WOPEN - r; };
export function ventAt(i, j, t) { const h = hash(i * 11 + 5, j * 7 + 9); if (h % 100 > 30) return null; const f = (t + (h % 450) / 100) % 4.5; return { x: (i + 0.2 + ((h >>> 8) % 60) / 100) * 430, y: (j + 0.2 + ((h >>> 16) % 60) / 100) * 430, live: f < 2.4 ? 0 : f < 3.3 ? 1 : 2, on: f - 3.3 }; }
export function pools(s) { if (!s.world) return []; if (s.world > 1) { const out = [], c = Math.floor(s.x / 430), r = Math.floor(s.y / 430), n = Math.ceil(s.view / 430); for (let i = c - n; i <= c + n; i++) for (let j = r - n; j <= r + n; j++) { const p = ventAt(i, j, s.t); if (p) out.push(p); } return out; } const out = [], c = Math.floor(s.x / 460), n = Math.ceil(s.view / 460) + 1, row = Math.floor(s.y / TRACK); for (let i = c - n; i <= c + n; i++) { const p = poolAt(i, row, s.t); if (p) out.push(p); } return out; }
function bump(o, r, world) {
  let p = propAt(Math.floor(o.x / CELL), Math.floor(o.y / CELL), world); if (world && !p?.r) p = stationAt(Math.floor(o.x / TRACK), Math.floor(o.y / TRACK)); if (!p || !p.r) return;
  const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy) || 1, m = p.r + r; if (d < m) { o.x = p.x + dx / d * m; o.y = p.y + dy / d * m; }
}
const dangerHp = (s) => foeHp(s.danger);
const toughness = (t) => { const m = t / 60; return 1 + 0.7 * m + 0.45 * m * m + 0.12 * m ** 3 + 0.008 * m ** 4; };
const BOSSES = ['boss', 'driver', 'mutant', ...WILD.slice(3).map((w) => w.boss)];
export function addMob(s, type, x, y) {
  const M = MOBS[type], hp = M.hp * dangerHp(s) * (type === 'boss' ? 1 + 1.1 * s.bosses + 0.25 * s.bosses ** 2 : toughness(s.t)) * s.tough * (type === 'boss' ? s.pact : 1); if (type === 'boss') s.pact = 1;
  const m = { id: s.id++, type, w: s.world, kind: type === 'boss' ? BOSSES[s.world] : type, size: 1, sub: type === 'crawler' || type === 'wraith', x, y, hp, max: hp, r: M.r, spd: M.spd * (0.88 + rnd(s) * 0.24) * s.swift, face: 2, walk: rnd(s), flash: 0, slow: 0, ice: 0, burn: 0, burnT: 0, kx: 0, ky: 0, orb: 0, act: 1.5 + rnd(s) * 2, dash: 0 }; if (BOSS[m.kind]) m.spd *= BOSS[m.kind].spd; s.mobs.push(m); return m;
}
export function around(s, d) { const a = rnd(s) * 6.2832; return [s.x + Math.cos(a) * d, s.y + Math.sin(a) * d]; }
export const mult = (s) => s.power * (1 + 0.12 * (s.sk.dmg || 0));
const cool = (s) => 1 / (1 + 0.06 * (s.sk.rate || 0)) / (s.set === 'night' ? 1.15 : s.set === 'xeno' ? 1.1 : 1) / (s.fx.over > 0 ? 2 : 1) / s.haste;
const reach = (s) => 62 * s.grab * (1 + 0.35 * (s.sk.magnet || 0));
export const tank = (m) => m.type === 'boss' || m.type === 'hunter' || m.type === 'nest', clearOf = (o, r, world) => bump(o, r, world); // tank: too big to freeze, shove or wipe out in one go
export const drop = (s, k, x, y, n = 1) => { const d = { k, x, y, n, pull: 0 }; if (!SMALL.has(k)) bump(d, 13, s.world); s.drops.push(d); return d; }; // big pickups must be walked into, so never leave one inside a wreck

const WET = new Set(['boom', 'zap', 'ice']); // what reaches a crawler under the water
export function hurtMob(s, m, dmg, kx = 0, ky = 0, quiet = false) {
  if (m.hp <= 0 || (m.sub && !WET.has(s.how))) return; const crit = !quiet && s.crit > 0 && rnd(s) < s.crit; if (crit) dmg *= 2; if (s.how !== 'boom' && shielded(m, kx, ky)) { dmg *= 0.35; if (!quiet) s.ev.push({ k: 'clank', x: m.x, y: m.y - m.r, a: m.sh }); } if (s.wards.length && warded(s, m)) dmg *= 0.45; m.hp -= dmg; m.flash = 0.1; const heavy = tank(m) ? 0.05 : m.type === 'brute' ? 0.3 : 1; m.kx += kx * heavy; m.ky += ky * heavy;
  if (!quiet) s.ev.push({ k: 'hit', x: m.x, y: m.y - m.r, n: Math.round(dmg), crit, type: m.type, a: kx || ky ? Math.atan2(ky, kx) : Math.atan2(m.y - s.y, m.x - s.x), how: s.how }); if (m.gold) goldHit(s, m); if (m.hp > 0) return;
  s.kills++; if (s.ult) s.ult.ch += (m.type === 'boss' ? 40 : m.type === 'brute' ? 3 : 1) * s.charge; s.killed[m.kind] = (s.killed[m.kind] || 0) + 1; s.ev.push({ k: 'die', x: m.x, y: m.y, type: m.type, kind: m.kind, w: m.w, face: m.face, a: Math.atan2(m.y - s.y, m.x - s.x), how: s.how || (s.t < m.ice ? 'ice' : m.burnT > 0 ? 'burn' : ''), size: m.size }); // how it died only changes what is drawn
  fell(s, m); if (s.set === 'bio') s.hp = Math.min(s.maxhp, s.hp + s.maxhp * (0.0012 + 0.0002 * s.relicN)); if (m.vir) spread(s, m);
  if (m.type === 'ooze' && m.size === 1) for (const k of [-1, 1]) if (s.mobs.length < MOB_CAP) ooze(s, m.x + k * 12, m.y, m.max * 0.4, k * 160);
  if (m.type === 'boss') {
    s.bosses++; drop(s, 'crate', m.x, m.y); drop(s, 'box', m.x + 70, m.y); drop(s, 'dia', m.x - 40, m.y, 1); drop(s, 'shard', m.x, m.y - 50, 3); for (let i = 0; i < 14; i++) { const a = i * 0.449; drop(s, i % 2 ? 'coin' : 'gem2', m.x + Math.cos(a) * 60, m.y + Math.sin(a) * 60, i % 2 ? 3 + s.bosses : 6); }
    return;
  }
  if (spoils(s, m)) return; const xp = MOBS[m.type].xp * (s.event?.k === 'moon' ? 2 : 1); drop(s, xp > 2 ? 'gem2' : 'gem', m.x, m.y, xp);
  const q = rnd(s); if (m.type === 'brute') drop(s, 'coin', m.x + 12, m.y + 6, 5); else if (q < 0.2) drop(s, 'coin', m.x + 12, m.y + 6, xp); else if (q < 0.208) drop(s, 'med', m.x + 12, m.y + 6); else if (q < 0.211) drop(s, 'magnet', m.x + 12, m.y + 6);
}
function ooze(s, x, y, hp, kx = 0) { const o = addMob(s, 'ooze', x, y); o.size = 0.64; o.r *= 0.7; o.spd *= 1.35; if (hp) o.hp = o.max = hp; o.kx = kx; return o; }
// Sickness from the Plague Gun: hurts for three seconds, and whoever dies of anything while sick bursts and passes it on.
export function infect(m, v) { if (!m.vir || m.vir.dmg <= v.dmg) m.vir = { ...v, t: 3, tick: 0.5 }; else m.vir.t = 3; }
function spread(s, m) { const v = m.vir, was = s.how; m.vir = null; if (v.gen < 1) return; s.ev.push({ k: 'burst', x: m.x, y: m.y, r: v.r }); s.how = 'bio'; for (const o of s.mobs) if (o.hp > 0 && (o.x - m.x) ** 2 + (o.y - m.y) ** 2 < (v.r + o.r) ** 2) { infect(o, { ...v, gen: v.gen - 1 }); hurtMob(s, o, v.dmg * 1.5); } s.how = was; }
export function hurtHero(s, dmg, part = 0) { // part: a share of full health, for hazards. True when it landed
  if (s.inv > 0 || s.over || s.fx.shield > 0) return; if (s.dodge && rnd(s) < s.dodge) { s.inv = 0.35; s.ev.push({ k: 'dodge' }); return; } s.hp -= part ? part * s.maxhp : dmg * foeDmg(s.danger) / s.guard * (s.set === 'arctic' ? 0.85 : 1); s.inv = 0.35; s.ev.push({ k: 'hurt' }); if (s.hp > 0) return true;
  if (s.revives > 0) { s.revives--; standUp(s); } else { s.hp = 0; s.over = true; s.ev.push({ k: 'dead' }); }
}
function standUp(s) { s.hp = s.maxhp * 0.6; s.inv = 2.5; s.foe.length = 0; blast(s, s.x, s.y, 240, 200 * mult(s)); s.ev.push({ k: 'revive' }); }
export function getUp(s) { if (!s.over) return; s.over = false; s.ups2 = (s.ups2 || 0) + 1; standUp(s); } // paid for with diamonds by the page
export function chill(s, m, slow = 0, ice = 0) { if (tank(m)) { slow *= 0.5; ice = 0; } if (slow) m.slow = Math.max(m.slow, s.t + slow); if (ice && s.t > m.ice + 1.5) m.ice = s.t + ice; } // a thawed enemy cannot be refrozen at once
export function blast(s, x, y, r, dmg, k = 'boom', ice = 0) { s.ev.push({ k, x, y, r }); s.how = ice ? 'ice' : 'boom'; for (const m of s.mobs) { const dx = m.x - x, dy = m.y - y, d = Math.hypot(dx, dy); if (d < r + m.r) { hurtMob(s, m, dmg, dx / (d || 1) * 150, dy / (d || 1) * 150); if (ice) chill(s, m, ice * 1.5, ice); } } s.how = ''; }
export function nearest(s, x, y, max, skip) { let b = null, bd = max * max; for (const m of s.mobs) { if (m.hp <= 0 || m.sub || skip?.has(m.id)) continue; const d = (m.x - x) ** 2 + (m.y - y) ** 2; if (d < bd) { bd = d; b = m; } } return b; }

export function stats(s, id) { const W = gunOf(id), p = W.base(s.weapons[id]); if (s.path[id] !== undefined) W.paths[s.path[id]].f(p); if (s.sup[id]) W.sup.f(p); const k = mult(s) * (1 + (s.bonus[id] || 0)) * (id === s.main ? 1 + MAIN_BONUS * s.armPw : 1); p.dmg *= k; if (p.burn) p.burn *= k; return p; }
export const shot = (s, k, x, y, a, v, o) => s.shots.push({ k, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 7, life: 0.95, pierce: 0, seen: new Set(), ...o });
function fan(s, k, a0, p, v, o) { for (let i = 0; i < p.n; i++) { const a = a0 + (i - (p.n - 1) / 2) * p.spread; shot(s, k, s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 20, a, v, o); } }
function beam(s, a, p, sup) { const c = Math.cos(a), n = Math.sin(a); s.ev.push({ k: 'beam', id: 'laser', x: s.x, y: s.y, a, len: p.len, w: p.w, sup }); s.how = 'burn'; for (const m of s.mobs) { const dx = m.x - s.x, dy = m.y - s.y, f = dx * c + dy * n; if (f > -m.r && f < p.len + m.r && Math.abs(dy * c - dx * n) < p.w + m.r) hurtMob(s, m, p.dmg, c * 60, n * 60); } s.how = ''; }
function fire(s) {
  const c = cool(s), range = Math.min(s.view, 420);
  for (const id in s.weapons) {
    if ((s.cd[id] = (s.cd[id] ?? 0) - DT) > 0) continue; const p = stats(s, id), sup = !!s.sup[id], reach = p.reach || (id === 'flame' ? p.range + 30 : id === 'thorn' ? p.range + 10 : id === 'pulse' ? p.r : id === 'coil' ? 300 : id === 'scatter' ? 60 + p.life * 520 : range);
    const free = p.free || id === 'orb' || id === 'field' || id === 'mine', m = free ? null : nearest(s, s.x, s.y, reach); if (!free && !m) continue; // nothing to shoot at: stay ready
    s.cd[id] = p.cd * (id === 'field' && !(s.fx.over > 0) ? 1 : c); const a0 = m ? Math.atan2(m.y - s.y, m.x - s.x) : 0; if (id === s.main && m) { s.aim = a0; s.aimT = 0.3; }
    if (MELT[id]) MELT[id](s, p, a0, m);
    else if (id === 'pistol') { fan(s, 'bolt', a0, p, 520, { src: id, dmg: p.dmg, pierce: p.pierce, pop: p.pop, sup }); s.ev.push({ k: 'shoot', id, a: a0 }); }
    else if (id === 'scatter') { for (const b of p.both ? [a0, a0 + Math.PI] : [a0]) fan(s, 'pellet', b, p, 540, { src: id, dmg: p.dmg, pierce: p.pierce, life: p.life, r: 6, push: 0.34, sup }); s.ev.push({ k: 'shoot', id, a: a0 }); }
    else if (id === 'frost') { fan(s, 'shard', a0, p, 430, { src: id, dmg: p.dmg, pierce: p.pierce, slow: p.slow, ice: p.ice, r: 9, life: 1.1, sup }); s.ev.push({ k: 'shoot', id, a: a0 }); if (p.nova) { s.ev.push({ k: 'nova', x: s.x, y: s.y, r: p.nova }); for (const o of s.mobs) if ((o.x - s.x) ** 2 + (o.y - s.y) ** 2 < (p.nova + o.r) ** 2) { hurtMob(s, o, p.dmg * 0.7); chill(s, o, p.slow, p.ice); } } }
    else if (id === 'rail') { fan(s, 'spike', a0, p, 620, { src: id, dmg: p.dmg, pierce: p.pierce, r: 9, life: 0.75, pool: p.pool, arc: p.arc, sup }); s.ev.push({ k: 'shoot', id, a: a0 }); }
    else if (id === 'plague') { fan(s, 'dart', a0, p, 560, { src: id, dmg: p.dmg, pierce: p.pierce, r: 8, life: 0.8, vir: { dmg: p.dmg * 0.45, r: p.burst, gen: p.gen }, sup }); s.ev.push({ k: 'shoot', id, a: a0 }); }
    else if (FIRE[id]) FIRE[id](s, p, a0, m, sup);
    else if (id === 'flame') { s.ev.push({ k: 'flame', id, a: a0, range: p.range, ang: p.ang, sup }); s.how = 'burn'; for (const o of s.mobs) { const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy); if (d > p.range + o.r) continue; const da = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - a0), Math.cos(Math.atan2(dy, dx) - a0))); if (da < p.ang + o.r / Math.max(d, 1)) { hurtMob(s, o, p.dmg, 0, 0, rnd(s) < 0.6); o.burn = Math.max(o.burnT > 0 ? o.burn : 0, p.burn); o.burnT = 2.5; } } s.how = ''; }
    else if (id === 'laser') { for (let i = 0; i < p.n; i++) beam(s, a0 + i * 6.2832 / p.n, p, sup); s.ev.push({ k: 'shoot', id, a: a0 }); }
    else if (id === 'coil') { s.how = 'zap'; const seen = new Set(); let from = m; for (let q = 0; q < p.n && from; q++) { const pts = [[s.x, s.y - 30]]; let o = from; for (let i = 0; o && i < p.jumps; i++) { seen.add(o.id); pts.push([o.x, o.y - o.r]); hurtMob(s, o, p.dmg); o = nearest(s, o.x, o.y, 150, seen); } s.ev.push({ k: 'zap', id, a: a0, pts }); from = nearest(s, s.x, s.y, 300, seen); } s.how = ''; }
    else if (id === 'rocket') { for (let i = 0; i < p.n; i++) shot(s, 'rocket', s.x, s.y, a0 + (i - (p.n - 1) / 2) * 0.4, 310, { src: id, r: 10, dmg: p.dmg, splash: p.splash, cluster: p.cluster, life: 1.5, sup }); s.ev.push({ k: 'launch', id, a: a0 }); }
    else if (id === 'saw') { for (let i = 0; i < p.n; i++) shot(s, 'saw', s.x, s.y, a0 + i * 6.2832 / p.n, 380, { src: id, r: 20 * p.size, size: p.size, dmg: p.dmg, life: 4, out: p.out, pierce: 1e9, sup }); s.ev.push({ k: 'aim', id, a: a0 }); }
    else if (id === 'field') { for (const o of s.mobs) if ((o.x - s.x) ** 2 + (o.y - s.y) ** 2 < (p.r + o.r) ** 2) hurtMob(s, o, p.dmg); }
    else if (id === 'mine') { for (let i = 0; i < p.n; i++) { const a = rnd(s) * 6.2832, d = i ? 46 : 0; s.traps.push({ k: 'mine', x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d, life: 14, arm: 0.35, dmg: p.dmg, splash: p.splash, ice: p.ice, sup }); } }
    else if (id === 'turret') { for (let i = 0; i < p.n; i++) { const a = rnd(s) * 6.2832; s.traps.push({ k: 'turret', x: s.x + Math.cos(a) * 44, y: s.y + Math.sin(a) * 44, life: p.life, cd: 0.4, rate: p.rate * c, dmg: p.dmg, pop: p.pop, a, sup }); } s.ev.push({ k: 'launch' }); }
    else if (id === 'hole') { for (let i = 0; i < p.n; i++) { const o = s.mobs[Math.floor(rnd(s) * s.mobs.length)], t = o && (o.x - s.x) ** 2 + (o.y - s.y) ** 2 < range * range && i ? o : i ? null : m; if (t) s.traps.push({ k: 'hole', x: t.x, y: t.y, life: p.life, full: p.life, tick: 0, r: p.r, dmg: p.dmg, end: p.end, sup }); } s.ev.push({ k: 'hole' }); }
    else if (id === 'strike') { const near = s.mobs.filter((o) => Math.abs(o.x - s.x) < range * 0.7 && Math.abs(o.y - s.y) < range); for (let i = 0; i < p.n && near.length; i++) { const o = near[Math.floor(rnd(s) * near.length)]; s.traps.push({ k: 'strike', x: o.x, y: o.y, life: 0.35 + i * 0.07, dmg: p.dmg, splash: p.splash, sup }); } }
  }
  const O = orbs(s); if (O.length) { const p = stats(s, 'orb'); s.orbA += DT * 2.7; for (const [ox, oy] of O) for (const m of s.mobs) if (s.t > m.orb && (m.x - ox) ** 2 + (m.y - oy) ** 2 < (m.r + 17 * p.size) ** 2) { m.orb = s.t + 0.42; hurtMob(s, m, p.dmg, (m.x - s.x) * 1.2, (m.y - s.y) * 1.2); } }
}
export function orbs(s) { if (!s.weapons.orb) return []; const p = stats(s, 'orb'), out = []; for (let q = 0; q < (p.rings || 1); q++) for (let i = 0; i < p.n; i++) { const a = (q ? -0.8 : 1) * s.orbA + i * 6.2832 / p.n, r = p.r + q * 58; out.push([s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, p.size]); } return out; }
function traps(s) { // things left on the ground: mines, turrets, black holes, incoming sky beams
  for (const t of s.traps) {
    t.life -= DT;
    if (t.k === 'wave' || t.k === 'lava') ground(s, t);
    else if (t.k === 'mine') { t.arm -= DT; if (t.arm < 0 && s.mobs.some((m) => m.hp > 0 && (m.x - t.x) ** 2 + (m.y - t.y) ** 2 < (m.r + 22) ** 2)) { t.life = 0; blast(s, t.x, t.y, t.splash, t.dmg, 'boom', t.ice); } }
    else if (t.k === 'pool') { if ((t.tick -= DT) > 0) continue; t.tick = 0.3; s.how = 'zap'; for (const m of s.mobs) if ((m.x - t.x) ** 2 + (m.y - t.y) ** 2 < (t.r + m.r) ** 2) hurtMob(s, m, t.dmg, 0, 0, rnd(s) < 0.5); s.how = ''; }
    else if (t.k === 'turret') { if ((t.cd -= DT) > 0) continue; const m = nearest(s, t.x, t.y, 330); if (!m) continue; t.cd = t.rate; t.a = Math.atan2(m.y - t.y, m.x - t.x); if (t.call) { s.traps.push({ k: 'strike', x: m.x, y: m.y, life: 0.3, dmg: t.dmg, splash: t.splash, sup: true }); s.ev.push({ k: 'pew', x: t.x, y: t.y, a: t.a }); continue; } shot(s, 'bolt', t.x + Math.cos(t.a) * 18, t.y + Math.sin(t.a) * 18, t.a, 500, { dmg: t.dmg, pop: t.pop, sup: t.sup }); s.ev.push({ k: 'pew', x: t.x, y: t.y, a: t.a }); }
    else if (t.k === 'hole') { if (t.star) { roam(s, t); s.how = 'burn'; } t.tick -= DT; const hit = t.tick <= 0; if (hit) t.tick = 0.25; for (const m of s.mobs) { const dx = t.x - m.x, dy = t.y - m.y, d = Math.hypot(dx, dy) || 1; if (d > t.r + m.r) continue; const f = (tank(m) ? 14 : m.type === 'brute' ? 70 : 150) * DT; if (d > 8) { m.x += dx / d * f; m.y += dy / d * f; } if (hit) hurtMob(s, m, t.dmg); } s.how = ''; if (t.life <= 0 && t.end) blast(s, t.x, t.y, t.r * 0.9, t.dmg * t.end); }
    else if (t.k === 'strike' && t.life <= 0) { s.ev.push({ k: 'sky', x: t.x, y: t.y, r: t.splash, look: t.look }); blast(s, t.x, t.y, t.splash, t.dmg, t.big ? 'boom' : 'thud'); if (t.burn) for (const m of s.mobs) if (m.hp > 0 && (m.x - t.x) ** 2 + (m.y - t.y) ** 2 < t.splash ** 2) { m.burn = t.burn; m.burnT = 3; } }
  }
  s.traps = s.traps.filter((t) => t.life > 0); if (s.traps.length > 60) s.traps.splice(0, s.traps.length - 60);
  if (s.sup.field && s.weapons.field) { const r = stats(s, 'field').r; for (const b of s.foe) if ((b.x - s.x) ** 2 + (b.y - s.y) ** 2 < r * r) { b.life = 0; s.ev.push({ k: 'block', x: b.x, y: b.y }); } }
}

function ultimate(s, id, near) {
  const k = mult(s) * s.armPw; s.ev.push({ k: 'ult', id, x: s.x, y: s.y, r: s.view });
  if (id === 'barrage') for (let i = 0; i < 18; i++) { const m = near[Math.floor(rnd(s) * near.length)]; s.traps.push({ k: 'strike', x: m.x + rnd(s) * 60 - 30, y: m.y + rnd(s) * 60 - 30, life: 0.25 + i * 0.09, dmg: 60 * k, splash: 74 }); }
  if (id === 'stop') { s.foe.length = 0; s.hp = Math.min(s.maxhp, s.hp + s.maxhp * 0.2); for (const m of s.mobs) if (tank(m)) m.slow = s.t + 5; else m.ice = s.t + 5; }
  if (id === 'inferno') for (const m of near) if ((m.x - s.x) ** 2 + (m.y - s.y) ** 2 < 340 ** 2) { m.burn = 45 * k; m.burnT = 4; hurtMob(s, m, 45 * k, (m.x - s.x), (m.y - s.y)); }
  if (id === 'rage') s.fx.over = s.fx.shield = 7;
  if (id === 'drain') { for (const m of near) hurtMob(s, m, 70 * k); s.hp = Math.min(s.maxhp, s.hp + s.maxhp * Math.min(0.4, near.length * 0.012)); }
  if (id === 'army') for (let i = 0; i < 6; i++) { const a = i * 1.0472; s.traps.push({ k: 'turret', x: s.x + Math.cos(a) * 90, y: s.y + Math.sin(a) * 80, life: 10, cd: 0.1 + i * 0.05, rate: 0.28, dmg: 26 * k, pop: 0, a, sup: true }); }
  if (id === 'blades') for (let i = 0; i < 14; i++) shot(s, 'saw', s.x, s.y, i * 0.4488, 300, { src: '', r: 30, size: 1.5, dmg: 85 * k, life: 4, out: 0.95, pierce: 1e9, sup: true });
  if (id === 'storm') s.storm = 6;
  if (id === 'meteor') for (let i = 0; i < 9; i++) { const m = near[Math.floor(rnd(s) * near.length)]; s.traps.push({ k: 'strike', big: true, x: m.x, y: m.y, life: 0.5 + i * 0.22, dmg: 170 * k, splash: 135, burn: 40 * k }); }
  if (id === 'vortex') s.traps.push({ k: 'hole', x: near[0].x * 0.5 + s.x * 0.5, y: near[0].y * 0.5 + s.y * 0.5, life: 3.6, full: 3.6, tick: 0, r: 300, dmg: 16 * k, end: 14, sup: true });
  if (id === 'midas') { s.fx.rush = Math.max(s.fx.rush || 0, 10); near.slice(0, 40).forEach((m) => drop(s, 'coin', m.x, m.y, 3)); for (const m of near) hurtMob(s, m, 80 * k); for (const d of s.drops) if (SMALL.has(d.k)) d.pull = 300; }
}
function helpers(s) { // the pet, the Volt set, and timed power-ups
  for (const k in s.fx) if (s.fx[k] > 0) s.fx[k] -= DT;
  if (s.set === 'volt' && (s.setCd -= DT) <= 0) { const seen = new Set(), pts = [[s.x, s.y - 40]]; let o = nearest(s, s.x, s.y, 280); if (o) { s.setCd = 2.5; s.how = 'zap'; for (let i = 0; o && i < 5; i++) { seen.add(o.id); pts.push([o.x, o.y - o.r]); hurtMob(s, o, 22 * mult(s) * s.armPw); o = nearest(s, o.x, o.y, 160, seen); } s.how = ''; s.ev.push({ k: 'zap', pts }); } }
  if (s.set === 'metro' && s.relicN > 4 && (s.setCd -= DT) <= 0) { const m = nearest(s, s.x, s.y, s.view); if (m) { s.setCd = 16; train(s, m.y, 0.5, { ghost: true, dmg: 170 * mult(s) * s.armPw }); } }
  if (s.set === 'bio' && s.relicN > 4 && (s.setCd -= DT) <= 0 && nearest(s, s.x, s.y, s.view)) { s.setCd = 14; s.ev.push({ k: 'outbreak', x: s.x, y: s.y, r: s.view }); for (const m of s.mobs) if ((m.x - s.x) ** 2 + (m.y - s.y) ** 2 < s.view ** 2) infect(m, { dmg: 26 * mult(s) * s.armPw, r: 70, gen: 1 }); }
  setPower(s); if (s.storm > 0) { s.storm -= DT; if (Math.floor((s.storm + DT) * 5) !== Math.floor(s.storm * 5)) { const seen = new Set(), pts = []; let o = s.mobs[Math.floor(rnd(s) * s.mobs.length)]; if (o && (o.x - s.x) ** 2 + (o.y - s.y) ** 2 > s.view ** 2) o = nearest(s, s.x, s.y, s.view); if (o) { pts.push([o.x + 40, o.y - 340]); s.how = 'zap'; for (let i = 0; o && i < 6; i++) { seen.add(o.id); pts.push([o.x, o.y - o.r]); hurtMob(s, o, 55 * mult(s) * s.armPw); o = nearest(s, o.x, o.y, 170, seen); } s.how = ''; s.ev.push({ k: 'zap', pts }); } } }
  if (s.stomp && (s.stomp -= DT) <= 0.001) { s.stomp = 0.001; if (nearest(s, s.x, s.y, 120)) { s.stomp = 5; s.ev.push({ k: 'stomp' }); blast(s, s.x, s.y, 135, 45 * mult(s) * s.armPw); } }
  const u = s.ult; if (u && u.ch >= u.need) { const near = s.mobs.filter((m) => m.hp > 0 && (m.x - s.x) ** 2 + (m.y - s.y) ** 2 < s.view ** 2); if (near.length > 5 || near.some((m) => m.type === 'boss')) { u.ch = 0; u.n++; u.need = Math.round(u.need * 1.25); ultimate(s, u.id, near); } }
  const p = s.pet; if (!p) return; const a = s.t * 0.9; p.x += (s.x + Math.cos(a) * 46 - p.x) * 0.08; p.y += (s.y - 14 + Math.sin(a) * 30 - p.y) * 0.08;
  if (p.id === 'med') s.hp = Math.min(s.maxhp, s.hp + 0.8 * p.pw * DT); if (p.id === 'mag') for (const d of s.drops) if ((d.k === 'gem' || d.k === 'gem2' || d.k === 'coin') && (d.x - s.x) ** 2 + (d.y - s.y) ** 2 < 210 ** 2) d.pull = Math.max(d.pull, 200);
  if ((p.cd -= DT) > 0) return; const k = mult(s) * p.pw;
  if (p.id === 'zap') { const m = nearest(s, p.x, p.y, 320); if (m) { p.cd = 0.7; const b = Math.atan2(m.y - p.y, m.x - p.x); shot(s, 'bolt', p.x, p.y, b, 520, { dmg: 14 * k }); s.ev.push({ k: 'pew', x: p.x, y: p.y, a: b }); } }
  if (p.id === 'bomb') { const m = nearest(s, p.x, p.y, 300); if (m) { p.cd = 3; const d = Math.hypot(m.x - p.x, m.y - p.y); shot(s, 'bomb', p.x, p.y, Math.atan2(m.y - p.y, m.x - p.x), 300, { r: 1, dmg: 30 * k, splash: 74, life: Math.max(0.1, d / 300), pierce: 1e9 }); } }
  if (p.id === 'ice') { p.cd = 2.2; s.ev.push({ k: 'nova', x: p.x, y: p.y, r: 115 }); for (const m of s.mobs) if ((m.x - p.x) ** 2 + (m.y - p.y) ** 2 < (115 + m.r) ** 2) { hurtMob(s, m, 10 * k); chill(s, m, 1.6); } }
}
function enter(s, w) { // the next place: everything but a living boss and the loot stays behind
  dropEvent(s); s.altar = null; s.world = w; s.mobs = s.mobs.filter((m) => m.type === 'boss'); s.traps = []; s.foe = []; s.zones = []; s.trains = []; s.walls = []; s.spills = []; s.rovers = []; s.graves = []; s.hold = null; s.trainAt = s.t + 14; s.drops = s.drops.filter((d) => d.k !== 'relic'); for (const d of s.drops) if (!SMALL.has(d.k)) bump(d, 13, w); bump(s, 13, w);
  for (let i = 0; i < 8; i++) addMob(s, 'shambler', ...around(s, 260 + i * 25)); s.inv = Math.max(s.inv, 1.5); s.ev.push({ k: 'world', w });
}
function hunt(s) { s.altar = null; s.altarAt = s.t + 92; const id = relicOf(s.danger); s.relicAt = id && !s.have[id] && !s.relics.includes(id) ? s.t + 50 : 1e9; } // this level's relic turns up a little later
function relic(s) {
  s.relicAt = 1e9; const id = relicOf(s.danger); let [x, y] = around(s, s.view + 240); const t = trackY(y); if (s.world === 1 && Math.abs(y - t) < BED + 60) y = t + (y < t ? -1 : 1) * (BED + 60);
  const d = drop(s, 'relic', x, y); d.id = id; d.lock = true; for (let i = 0; i < 5; i++) { const a = i * 1.2566, m = addMob(s, i ? ['', 'shocker', 'ooze'][s.world] || WILD[s.world].guard : 'brute', d.x + Math.cos(a) * 70, d.y + Math.sin(a) * 60); m.guard = d; m.hp = m.max *= i ? 1.6 : 3; } s.ev.push({ k: 'relic', id });
}
function train(s, y, warn, o = {}) { const dir = rnd(s) < 0.5 ? 1 : -1; s.trains.push({ y, dir, x: s.x - dir * (s.view + 200), warn, full: warn, hit: new Set(), ...o }); if (!o.ghost) s.ev.push({ k: 'horn' }); } // x is its nose
const inside = (z, o, r) => { if (z.r) { const q = (o.x - z.x) ** 2 + (o.y - z.y) ** 2; return q < (z.r + r) ** 2 && !(z.in && q < (z.in - r) ** 2); } const dx = o.x - z.x, dy = o.y - z.y, c = Math.cos(z.a), n = Math.sin(z.a), f = dx * c + dy * n; return f > -r && f < z.len + r && Math.abs(dy * c - dx * n) < z.w + r; };
function hazards(s) { // everything here is shown before it lands, and hurts zombies as much as the player
  for (const z of s.zones) { if (z.by && z.by.hp <= 0) { z.warn = -1; continue; } if ((z.warn -= DT) > 0 || z.k === 'mark') continue; s.ev.push({ k: z.k, x: z.x, y: z.y, r: z.r, a: z.a, len: z.len, w: z.w, in: z.in, look: z.look }); if (z.k === 'acid') s.spills.push({ x: z.x, y: z.y, r: z.r * 0.85, life: 4.5, full: 4.5, tick: 0.4 }); if (inside(z, s, z.in ? -6 : 10) && hurtHero(s, z.dmg * (1 + s.t / 480), z.part) && z.hold) { s.held = z.hold; s.ev.push({ k: 'grab' }); }
    if (z.look === 'lava' && z.spill || z.look === 'thorn' && z.spill) s.spills.push({ x: z.x, y: z.y, r: z.r * 0.8, life: 4, full: 4, tick: 0.4, look: z.look }); for (let i = 1; i <= (z.trail || 0); i++) { const q = z.len * i / (z.trail + 0.5); s.spills.push({ x: z.x + Math.cos(z.a) * q, y: z.y + Math.sin(z.a) * q, r: z.w * 1.15, life: 3, full: 3, tick: 0.4, look: 'lava' }); }
    if (z.hype) for (const m of s.mobs) if (!m.hyped && m !== z.by && m.type !== 'boss' && (m.x - z.x) ** 2 + (m.y - z.y) ** 2 < z.hype ** 2) { m.hyped = true; m.spd *= 1.25; }
    s.how = z.k === 'jolt' ? 'zap' : z.k === 'blow' ? WILD[s.world]?.how || '' : 'burn'; for (const m of s.mobs) if (m !== z.by && !tank(m) && !z.hype && inside(z, m, m.r * 0.5)) hurtMob(s, m, m.max * (z.part ? 0.6 : 0.35)); s.how = ''; }
  s.zones = s.zones.filter((z) => z.warn > 0);
  for (const t of s.trains) {
    if (t.warn > 0) { if ((t.warn -= DT) <= 0) s.ev.push({ k: 'train', ghost: t.ghost }); continue; } t.x += t.dir * 1150 * DT; const on = (o, r) => Math.abs(o.y - t.y) < 44 + r && (t.x - o.x) * t.dir > -r && (t.x - o.x) * t.dir < TRAIN + r;
    if (!t.ghost && on(s, 8)) { if (!t.hit.has(0)) { t.hit.add(0); hurtHero(s, 0, t.call ? 0.25 : 0.3); } s.y = t.y + (s.y < t.y ? -1 : 1) * 53; }
    s.how = 'boom'; for (const m of s.mobs) if (!t.hit.has(m.id) && on(m, m.r * 0.6)) { t.hit.add(m.id); hurtMob(s, m, t.ghost ? t.dmg : m.max * (tank(m) ? 0.04 : m.guard ? 0.35 : 1.01), t.dir * 420, (m.y < t.y ? -1 : 1) * 260); } s.how = '';
  }
  s.trains = s.trains.filter((t) => t.warn > 0 || (t.x - s.x) * t.dir < s.view + TRAIN + 300);
  for (const w of s.walls) {
    if ((w.warn -= DT) > 0) continue; w.y += w.dir * 185 * DT; if (Math.abs(s.y - w.y) < 9 && !inGap(w, s.x, 4) && !w.hit.has(0)) { w.hit.add(0); hurtHero(s, 0, 0.2); s.ev.push({ k: 'cut', x: s.x, y: s.y }); }
    s.how = 'burn'; for (const m of s.mobs) if (!tank(m) && Math.abs(m.y - w.y) < 9 && !w.hit.has(m.id) && !inGap(w, m.x)) { w.hit.add(m.id); s.ev.push({ k: 'cut', x: m.x, y: m.y }); hurtMob(s, m, m.max * (m.guard ? 0.3 : 0.6)); } s.how = '';
  }
  s.walls = s.walls.filter((w) => (w.y - s.y) * w.dir < s.view + 60);
  for (const p of s.spills) { p.life -= DT; if ((p.tick -= DT) > 0) continue; p.tick = 0.4; const on = (o) => ((o.x - p.x) ** 2 + (o.y - p.y) ** 2) < p.r ** 2; if (on(s)) hurtHero(s, 0, p.look === 'fire' ? 0.04 : 0.07); if (!p.soft) for (const m of s.mobs) if (!tank(m) && m.type !== 'drone' && m.type !== 'ooze' && m.type !== 'cinder' && m.type !== 'slag' && m.type !== 'hound' && on(m)) hurtMob(s, m, m.max * 0.12, 0, 0, true); } s.spills = s.spills.filter((p) => p.life > 0);
  if (s.held > 0) s.held -= DT; if (s.mend > 0) { s.mend -= DT; s.hp = Math.min(s.maxhp, s.hp + s.maxhp * 0.05 * DT); } if (!s.world) return;
  rove(s); if (s.world > 2 && s.t > s.trainAt) timed(s);
  if (s.world === 2 && s.t > s.trainAt) { s.trainAt = s.t + 19 + rnd(s) * 8; const dir = rnd(s) < 0.5 ? 1 : -1; s.walls.push({ y: s.y - dir * s.view * 0.92, dir, gx: s.x + rnd(s) * WGAP, warn: 1.4, full: 1.4, hit: new Set() }); s.ev.push({ k: 'wall' }); }
  if (s.world === 1 && s.t > s.trainAt) { s.trainAt = s.t + 15 + rnd(s) * 6; const y = trackY(s.y); if (Math.abs(y - s.y) < s.view) train(s, y, 1.7); }
  if (s.t > s.relicAt) relic(s);
  for (const d of s.drops) if (d.lock && !s.mobs.some((m) => m.guard === d && m.hp > 0)) { d.lock = false; s.ev.push({ k: 'unlock', x: d.x, y: d.y }); }
  if (Math.floor(s.t / 0.4) !== Math.floor((s.t - DT) / 0.4)) for (const p of pools(s)) if (p.live === 2) { if ((s.x - p.x) ** 2 + (s.y - p.y) ** 2 < POOL ** 2) hurtHero(s, 0, 0.1); s.how = s.world === 1 ? 'zap' : s.world === 2 ? 'bio' : WILD[s.world].how; for (const m of s.mobs) if (m.type !== 'drone' && !tank(m) && (m.x - p.x) ** 2 + (m.y - p.y) ** 2 < POOL ** 2) hurtMob(s, m, m.max * 0.25); s.how = ''; }
  const q = stationAt(Math.floor(s.x / TRACK), Math.floor(s.y / TRACK), s.world); // stand by a helper for a second to switch it on
  if (!q || (q.x - s.x) ** 2 + (q.y - s.y) ** 2 > 62 ** 2 || s.t < (s.used[q.id] || 0)) s.hold = null; else { if (s.hold?.id !== q.id) s.hold = { id: q.id, t: 0 }; if ((s.hold.t += DT) >= 1) { s.hold = null; s.used[q.id] = s.t + 40; s.ev.push({ k: 'helper', type: q.type, x: q.x, y: q.y }); if (q.type === 'heal') s.mend = 5; else if (help(s, q)) ; else if (q.type === 'cryo') { s.ev.push({ k: 'nova', x: q.x, y: q.y, r: 380 }); s.how = 'ice'; for (const m of s.mobs) if ((m.x - q.x) ** 2 + (m.y - q.y) ** 2 < 380 ** 2) { chill(s, m, 5, 5); hurtMob(s, m, 30 * mult(s) * s.armPw); } s.how = ''; } else s.traps.push({ k: 'turret', sta: true, x: q.x, y: q.y, life: 10, cd: 0.1, rate: 0.15, dmg: 15 * mult(s) * s.armPw, a: 0 }); } }
}
// The driver at the wheel: charges like a train, throws sparks, vents steam, and once he is mad he calls real trains across your row.
function drive(s, m, ux, uy) {
  if (!m.mad && m.hp < m.max / 2) { m.mad = true; m.spd *= 1.25; m.call = 1; s.ev.push({ k: 'mad' }); } if (m.mad && !m.wind && !(m.dash > 0) && (m.call -= DT) < 0) { m.call = 6.5; train(s, s.y, 1.35, { call: true }); }
  if (m.dash > 0) { m.dash -= DT; return [m.ux, m.uy, 440]; } if (m.wind > 0) { m.wind -= DT; if (m.wind <= 0) m.dash = 0.75; return [ux, uy, 0]; } if (m.act >= 0) return [ux, uy, m.spd]; m.act = m.mad ? 2.6 : 3.2; const q = rnd(s);
  if (q < 0.42) { m.wind = 0.8; m.ux = ux; m.uy = uy; s.zones.push({ k: 'mark', by: m, x: m.x, y: m.y, a: Math.atan2(uy, ux), len: 400, w: 46, warn: 0.8, full: 0.8 }); s.ev.push({ k: 'wind' }); }
  else if (q < 0.7) { const n = 12 + 2 * s.bosses; for (let i = 0; i < n; i++) { const a = i * 6.2832 / n; s.foe.push({ x: m.x, y: m.y - 20, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, life: 4, dmg: 12 }); } s.ev.push({ k: 'spit' }); }
  else { const a0 = rnd(s) * 6.2832; for (let i = 0; i < 4; i++) { const a = a0 + i * 2.0944, d = i ? 105 : 0; s.zones.push({ k: 'steam', x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d, r: 58, warn: 0.9 + i * 0.12, full: 0.9 + i * 0.12, dmg: 14 }); } }
  return [ux, uy, m.spd];
}
// Subject Zero: jumps on you, whips three lanes at once, throws acid that stays on the floor. Once it is mad it sheds oozes too.
function thrash(s, m, d, ux, uy) {
  if (!m.mad && m.hp < m.max / 2) { m.mad = true; m.spd *= 1.25; m.call = 1; s.ev.push({ k: 'mad', kind: 'mutant' }); }
  if (m.mad && (m.call -= DT) < 0) { m.call = 6; for (let i = 0; i < 3 && s.mobs.length < MOB_CAP; i++) { const a = i * 2.0944 + s.t; ooze(s, m.x + Math.cos(a) * 60, m.y + Math.sin(a) * 50, 0, Math.cos(a) * 200); } s.ev.push({ k: 'shed', x: m.x, y: m.y }); }
  if (m.leap > 0) { const dx = m.lx - m.x, dy = m.ly - m.y, q = Math.hypot(dx, dy) || 1, v = q / Math.max(m.leap, DT); m.leap -= DT; if (m.leap <= 0) { m.x = m.lx; m.y = m.ly; m.leap = 0; m.act = 1.6; return [ux, uy, 0]; } return [dx / q, dy / q, v]; }
  if (m.wind > 0) { m.wind -= DT; return [ux, uy, 0]; } if (m.act >= 0) return [ux, uy, m.spd]; m.act = m.mad ? 2.3 : 3; const q = rnd(s);
  if (q < 0.34) { m.leap = 1; m.lx = s.x; m.ly = s.y; s.zones.push({ k: 'slam', by: m, x: s.x, y: s.y, r: 88, warn: 1, full: 1, dmg: 24 }); s.ev.push({ k: 'wind' }); }
  else if (q < 0.7) { m.wind = 0.9; const a0 = Math.atan2(uy, ux); for (const k of [-1, 0, 1]) s.zones.push({ k: 'lash', by: m, x: m.x, y: m.y, a: a0 + k * 0.5, len: 330, w: 22, warn: 0.85, full: 0.85, dmg: 17 }); s.ev.push({ k: 'wind' }); }
  else { const n = m.mad ? 6 : 4; for (let i = 0; i < n; i++) { const a = i * 2.4 + rnd(s), r = i ? 70 + i * 18 : 0; s.zones.push({ k: 'acid', x: s.x + Math.cos(a) * r, y: s.y + Math.sin(a) * r, r: 50, warn: 0.95 + i * 0.1, full: 0.95 + i * 0.1, dmg: 12 }); } s.ev.push({ k: 'spit' }); }
  return [ux, uy, m.spd];
}
function crawl(s, m, d, ux, uy) { // under water, wind up, jump, then a few seconds on the floor where it can be shot
  if (m.wind > 0) { m.wind -= DT; if (m.wind <= 0) m.dash = 0.36; return [m.ux, m.uy, 0]; }
  if (m.dash > 0) { m.dash -= DT; if (d < m.r + 16) { m.dash = 0; if (hurtHero(s, MOBS.crawler.dmg * (1 + s.t / 480))) { s.held = 0.9; s.ev.push({ k: 'grab' }); } } if (m.dash <= 0) m.up = 4; return [m.ux, m.uy, 300]; }
  if (m.sub) { m.burnT = 0; if (d < 95) { m.sub = false; m.wind = 0.5; m.ux = ux; m.uy = uy; const q = Math.min(d, 100); s.zones.push({ k: 'mark', by: m, x: m.x + ux * q, y: m.y + uy * q, r: 30, warn: 0.5, full: 0.5 }); s.ev.push({ k: 'splash', x: m.x, y: m.y }); return [ux, uy, 0]; } return [ux, uy, m.spd]; }
  if ((m.up -= DT) < 0 && d > 60) { m.sub = true; s.ev.push({ k: 'splash', x: m.x, y: m.y }); } return [ux, uy, m.spd * 0.55];
}
function spawns(s) {
  const lvl = s.d0 + Math.floor(s.t / DANGER_EVERY); if (lvl > s.danger) { // a level is finished: pay for it, patch the hero up and sweep in everything lying around
    const first = lvl > s.best, pay = levelPay(lvl, first); s.danger = lvl; if (first) s.best = lvl; s.coins += pay.coins = Math.round(pay.coins * s.greed); s.shard += pay.shard; s.dia += pay.dia; s.boxes++; s.cleared.push({ n: lvl, first }); s.hp = Math.min(s.maxhp, s.hp + s.maxhp * 0.35); for (const d of s.drops) if (SMALL.has(d.k)) d.pull = 300; s.ev.push({ k: 'danger', n: lvl, first, pay }); if (worldOf(lvl) !== s.world) enter(s, worldOf(lvl)); hunt(s); }
  if (s.t > s.boxAt) { s.boxAt += 270; drop(s, 'box', ...around(s, 330)); s.ev.push({ k: 'box' }); }
  if (s.t > s.upAt) { s.upAt += 26; s.drops = s.drops.filter((d) => !UPS.includes(d.k) || Math.hypot(d.x - s.x, d.y - s.y) < s.view + 260); if (s.drops.filter((d) => UPS.includes(d.k)).length < 2) drop(s, UPS[Math.floor(rnd(s) * 5)], ...around(s, 220 + rnd(s) * 80)); }
  const far = s.view + 60, min = s.t / 60;
  const E = s.event?.k; s.spawn += DT * (E === 'moon' ? 1.7 : E === 'hold' || E === 'guard' ? 1.25 : 1) * Math.min(16, 1.1 + 1.25 * min + 0.12 * min * min);
  const pool = Object.keys(MOBS).filter((k) => MOBS[k].from <= s.t && (MOBS[k].world ?? s.world) === s.world), sum = pool.reduce((a, k) => a + MOBS[k].w, 0);
  while (s.spawn >= 1) { s.spawn--; if (s.mobs.length >= MOB_CAP) continue; let q = rnd(s) * sum, k = pool[0]; for (const p of pool) { if ((q -= MOBS[p].w) < 0) { k = p; break; } } const at = around(s, far + rnd(s) * 60); addMob(s, k, ...at); if (k === 'dire') for (const o of [-46, 46]) addMob(s, k, at[0] + o, at[1] + 30); }
  if (s.t > s.swarmAt && !s.event) { s.swarmAt += 55; const n = Math.min(44, 14 + Math.floor(min * 4)); s.ev.push({ k: 'swarm' }); for (let i = 0; i < n && s.mobs.length < MOB_CAP; i++) { const a = i * 6.2832 / n; addMob(s, min > 3 && i % 3 === 0 ? 'runner' : 'shambler', s.x + Math.cos(a) * far, s.y + Math.sin(a) * far); } }
  if (s.t > s.bossAt && !s.event) { s.bossAt += BOSS_EVERY; s.eventAt = s.t + EVENT_GAP; s.ev.push({ k: 'boss', kind: addMob(s, 'boss', ...around(s, far)).kind }); }
  if (s.t > s.chestAt) { s.chestAt += 28; if (s.drops.filter((d) => d.k === 'chest').length < 3) drop(s, 'chest', ...around(s, 250 + rnd(s) * 120)); }
  if (s.t > s.crateAt) { s.crateAt += 65; if (s.drops.filter((d) => d.k === 'crate').length < 2) { drop(s, 'crate', ...around(s, 420)); s.ev.push({ k: 'crate' }); } }
}
const facing = (vx, vy) => (Math.round(Math.atan2(vy, vx) / 0.7854) + 8) % 8;

export function step(s, ix = 0, iy = 0) {
  if (s.over || s.queue.length) return; s.t += DT; const mag = Math.hypot(ix, iy);
  if (mag > 0.12) { const v = 138 * s.boots * (1 + 0.07 * (s.sk.speed || 0)) * Math.min(1, mag) / mag * (s.held > 0 ? 0.35 : 1); s.x += ix * v * DT; s.y += iy * v * DT; s.walk += DT * 2.1; s.face = facing(ix, iy); s.moving = true; bump(s, 13, s.world); } else s.moving = false;
  s.aimT = Math.max(0, (s.aimT || 0) - DT); s.inv = Math.max(0, s.inv - DT); s.hp = Math.min(s.maxhp, s.hp + (0.6 * (s.sk.regen || 0) + s.regen) * DT);
  spawns(s); events(s); altars(s); s.wards = s.world === 4 ? s.mobs.filter((m) => m.type === 'warden') : []; fire(s); traps(s); helpers(s); hazards(s);
  // mobs: chase, push apart through a coarse grid, touch damage
  const G = new Map(), key = (x, y) => Math.floor(x / 44) * 73856093 ^ Math.floor(y / 44) * 19349663;
  for (const m of s.mobs) { const k = key(m.x, m.y), g = G.get(k); if (g) g.push(m); else G.set(k, [m]); }
  const wrap = s.view + 260;
  for (const m of s.mobs) {
    if (m.hp <= 0) continue; if (m.vir) { const v = m.vir; v.t -= DT; if ((v.tick -= DT) <= 0) { v.tick = 0.5; s.how = 'bio'; hurtMob(s, m, v.dmg, 0, 0, true); s.how = ''; if (m.hp <= 0) continue; } if (v.t <= 0) m.vir = null; } if (m.burnT > 0) { m.burnT -= DT; m.burnK = (m.burnK || 0) + DT; if (m.burnK > 0.5) { m.burnK = 0; hurtMob(s, m, m.burn * 0.5, 0, 0, true); if (m.hp <= 0) continue; } }
    if (m.still) { m.flash -= DT; continue; }
    let dx = s.x - m.x, dy = s.y - m.y, d = Math.hypot(dx, dy) || 1; const near = d;
    if (m.guard && d > 300) { dx = m.guard.x + (m.id % 5 - 2) * 34 - m.x; dy = m.guard.y + (m.id % 3 - 1) * 44 - m.y; d = Math.hypot(dx, dy) || 1; if (d < 12) { m.act = 1; continue; } } // guards stand by their relic until someone comes
    else if (d > wrap) { m.wind = m.dash = 0; [m.x, m.y] = around(s, s.view + 60); continue; }
    if (s.event?.k === 'guard' && HUNGRY.has(m.type) && !m.guard) { const x = s.event.x - m.x, y = s.event.y - m.y, q = Math.hypot(x, y) || 1; if (q < d && q < 330) { dx = x; dy = y; d = q; if (q < m.r + 14) continue; } }
    let ux = dx / d, uy = dy / d, v = m.spd; const cold = s.t < m.ice ? 0 : s.t < m.slow ? 0.45 : 1; if (cold) m.act -= DT;
    if (m.gold) [ux, uy, v] = flee(s, m, d, ux, uy);
    else if (m.type === 'spitter') { if (d < 190) v = d < 130 ? -m.spd * 0.7 : 0; if (m.act < 0 && d < 330) { m.act = 2.6; s.foe.push({ x: m.x, y: m.y - 10, vx: ux * 150, vy: uy * 150, life: 3, dmg: 9 * (1 + s.t / 600) }); s.ev.push({ k: 'spit' }); } }
    else if (m.type === 'drone') { const w = Math.sin(s.t * 3 + m.id) * 0.7; [ux, uy] = [ux - uy * w, uy + ux * w]; }
    else if (m.type === 'crawler') { if (cold) [ux, uy, v] = crawl(s, m, d, ux, uy); }
    else if (m.type === 'shocker') { if (m.wind > 0) { m.wind -= DT; v = 0; } else if (m.act < 0 && d < 220 && cold) { m.act = 3.4; m.wind = 0.85; s.zones.push({ k: 'jolt', by: m, x: m.x, y: m.y, a: Math.atan2(uy, ux), len: 270, w: 20, warn: 0.8, full: 0.8, dmg: 13 }); s.ev.push({ k: 'hum', x: m.x, y: m.y }); } }
    else if (m.type === 'medic') { if (d < 240) v = d < 170 ? -m.spd * 0.8 : 0; if (m.act < 0) { let b = null, bd = 230 ** 2; for (const o of s.mobs) { const q = (o.x - m.x) ** 2 + (o.y - m.y) ** 2; if (o !== m && o.hp > 0 && !o.drug && o.type !== 'boss' && o.type !== 'medic' && q < bd) { bd = q; b = o; } } m.act = b ? 2.8 : 0.5; if (b) { b.drug = true; b.max *= 1.7; b.hp = b.max; b.spd *= 1.4; s.ev.push({ k: 'inject', x: m.x, y: m.y, x2: b.x, y2: b.y, r: b.r }); } } }
    else if (BOSS[m.kind]) { [ux, uy, v] = rule(s, m, d, ux, uy); }
    else if (ACT[m.type]) { if (cold) [ux, uy, v] = ACT[m.type](s, m, d, ux, uy); }
    else if (m.kind === 'mutant') { [ux, uy, v] = thrash(s, m, d, ux, uy); }
    else if (m.kind === 'driver') { [ux, uy, v] = drive(s, m, ux, uy); }
    else if (m.type === 'boss') {
      if (m.dash > 0) { m.dash -= DT; ux = m.ux; uy = m.uy; v = 330; } else if (m.wind > 0) { m.wind -= DT; v = 0; if (m.wind <= 0) m.dash = 0.6; }
      else if (m.act < 0) { m.act = 3.4; if (rnd(s) < 0.5) { m.wind = 0.6; m.ux = ux; m.uy = uy; s.ev.push({ k: 'wind' }); } else { const n = 12 + 2 * s.bosses; for (let i = 0; i < n; i++) { const a = i * 6.2832 / n; s.foe.push({ x: m.x, y: m.y - 20, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, life: 4, dmg: 12 }); } s.ev.push({ k: 'spit' }); } }
    }
    v *= cold * (s.event?.k === 'moon' && !tank(m) ? 1.25 : 1); let px = 0, py = 0; const gx = Math.floor(m.x / 44), gy = Math.floor(m.y / 44);
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const g = G.get((gx + i) * 73856093 ^ (gy + j) * 19349663); if (g) for (let q = 0; q < g.length && q < 8; q++) { const o = g[q]; if (o === m) continue; const ox = m.x - o.x, oy = m.y - o.y, w = (m.r + o.r) * 1.4, dd = ox * ox + oy * oy; if (dd < w * w && dd > 0) { const e = Math.sqrt(dd), f = (w - e) / e * (o.r / (m.r + o.r)); px += ox * f; py += oy * f; } } }
    m.x += (ux * v + m.kx) * DT + px * 0.3; m.y += (uy * v + m.ky) * DT + py * 0.3; m.kx *= 0.86; m.ky *= 0.86; if (m.type !== 'drone') bump(m, m.r * 0.6, s.world);
    m.face = m.sh === undefined ? facing(dx, dy) : facing(Math.cos(m.sh), Math.sin(m.sh)); m.walk += DT * m.spd * cold / 34; m.flash -= DT; if (near < m.r + 13 && !m.sub && !m.calm) hurtHero(s, MOBS[m.type].dmg * (1 + s.t / 480));
  }
  for (const b of [...s.shots]) {
    b.life -= DT; if (b.k === 'saw') { b.out -= DT; if (b.out < 0) { if (!b.back) { b.back = true; b.seen.clear(); } const dx = s.x - b.x, dy = s.y - b.y, d = Math.hypot(dx, dy) || 1; b.vx = dx / d * 440; b.vy = dy / d * 440; if (d < 22) b.life = 0; } }
    if (b.home || b.again) guide(s, b); b.x += b.vx * DT; b.y += b.vy * DT; if (b.life <= 0 && b.splash) { explode(s, b); if (b.lava) s.traps.push({ k: 'lava', x: b.x, y: b.y, r: b.lava, life: b.lavat, full: b.lavat, tick: 0.1, dmg: b.dmg * 0.24, sup: b.sup }); continue; } if (b.k === 'blob') continue;
    const gx = Math.floor(b.x / 44), gy = Math.floor(b.y / 44), n = b.r > 24 ? 3 : 2;
    scan: for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const g = G.get((gx + i) * 73856093 ^ (gy + j) * 19349663); if (g) for (const m of g) {
      if (m.hp <= 0 || m.sub || b.seen.has(m.id) || (m.x - b.x) ** 2 + (m.y - m.r * 0.5 - b.y) ** 2 > (m.r + b.r) ** 2) continue; b.seen.add(m.id);
      if (b.splash) { explode(s, b); break scan; } if (b.vir) infect(m, b.vir); hurtMob(s, m, b.dmg, b.vx * (b.push ?? 0.22), b.vy * (b.push ?? 0.22)); if (b.bounce || b.kids) struck(s, b, m); if (b.slow) chill(s, m, b.slow, b.ice); if (b.pop) blast(s, b.x, b.y, b.pop, b.dmg * 0.5, 'pop'); if (b.pool) { s.traps.push({ k: 'pool', x: m.x, y: m.y, r: b.pool, life: 2.4, tick: 0.15, dmg: b.dmg * 0.22, sup: b.sup }); b.pool = 0; if (b.arc) arc(s, m, b.arc, b.dmg * 0.5); } if (b.pierce-- <= 0) { b.life = 0; break scan; } } }
  }
  for (const b of s.foe) { b.life -= DT; b.x += b.vx * DT; b.y += b.vy * DT; if ((b.x - s.x) ** 2 + (b.y - s.y + 14) ** 2 < 361) { b.life = 0; hurtHero(s, b.dmg); } }
  const rr = reach(s);
  for (const d of [...s.drops]) {
    if (d.fall > 0) { d.fall -= DT; continue; }
    if (d.fly > 0) { d.fly -= DT; d.x += d.vx * DT; d.y += d.vy * DT; d.pull = 200; continue; } // coins burst out of a chest, then fly to the player
    const big = !SMALL.has(d.k), dx = s.x - d.x, dy = s.y - d.y, q = Math.hypot(dx, dy) || 1; if (q < rr && !big) d.pull = Math.max(d.pull, 200); if (d.pull) { d.pull += 900 * DT; const v = Math.min(d.pull * DT, q); d.x += dx / q * v; d.y += dy / q * v; }
    if (q < (big ? 34 : 18) && !d.lock) { d.got = true; take(s, d); }
  }
  s.mobs = s.mobs.filter((m) => m.hp > 0); s.shots = s.shots.filter((b) => b.life > 0); s.foe = s.foe.filter((b) => b.life > 0); s.drops = s.drops.filter((d) => !d.got);
  if (s.drops.length > 260) { const i = s.drops.findIndex((d) => d.k === 'gem' || d.k === 'gem2' || d.k === 'coin'), d = i < 0 ? 0 : s.drops.splice(i, 1)[0], o = d && s.drops.find((e) => e.k === d.k); if (o) o.n += d.n; } // fold old pickups together instead of losing them
}
const HUNGRY = new Set(['shambler', 'runner', 'brute']); // these go for a survivor when one is closer than you
const SMALL = new Set(['gem', 'gem2', 'coin', 'med', 'magnet', 'dia', 'shard']); // only these fly to the player; the rest must be walked into
function arc(s, m, n, dmg) { const seen = new Set([m.id]), pts = [[m.x, m.y - m.r]]; s.how = 'zap'; for (let o = nearest(s, m.x, m.y, 170, seen); o && n--; o = nearest(s, o.x, o.y, 170, seen)) { seen.add(o.id); pts.push([o.x, o.y - o.r]); hurtMob(s, o, dmg); } s.how = ''; if (pts.length > 1) s.ev.push({ k: 'zap', pts }); }
function explode(s, b) { b.life = 0; blast(s, b.x, b.y, b.splash, b.dmg); if (b.lay) layMines(s, b); for (let i = 0; i < (b.cluster || 0); i++) { const a = rnd(s) * 6.2832; shot(s, 'bomb', b.x, b.y, a, 150, { r: 1, dmg: b.dmg * 0.45, splash: b.splash * 0.6, life: 0.32 + i * 0.05, pierce: 1e9 }); } }
function take(s, d) {
  s.ev.push({ k: 'pick', what: d.k, x: d.x, y: d.y });
  if (d.k === 'coin') s.coins += d.n * s.greed * DCOIN ** s.danger * (s.fx.rush > 0 ? 2 : 1); else if (d.k === 'med') s.hp = Math.min(s.maxhp, s.hp + Math.max(35, s.maxhp * 0.1));
  else if (d.k === 'magnet') { for (const o of s.drops) if (SMALL.has(o.k)) o.pull = 300; }
  else if (d.k === 'relic') s.relics.push(d.id);
  else if (d.k === 'box') s.boxes++; else if (d.k === 'dia') s.dia += d.n; else if (d.k === 'shard') s.shard += d.n;
  else if (UPS.includes(d.k)) {
    s.found[d.k] = 1; s.ups++; if (d.k === 'over') s.fx.over = 8; if (d.k === 'shield') s.fx.shield = 6; if (d.k === 'rush') s.fx.rush = 12;
    if (d.k === 'snow') { for (const m of s.mobs) if (tank(m)) m.slow = s.t + 4; else m.ice = s.t + 4; s.ev.push({ k: 'nova', x: s.x, y: s.y, r: s.view }); }
    if (d.k === 'nuke') { s.foe.length = 0; s.ev.push({ k: 'nuke', x: s.x, y: s.y, r: s.view }); s.how = 'boom'; for (const m of s.mobs) if ((m.x - s.x) ** 2 + (m.y - s.y) ** 2 < s.view ** 2) hurtMob(s, m, tank(m) ? m.max * 0.15 : m.hp + 1, 0, 0, true); s.how = ''; }
  }
  else if (d.k === 'chest') { const n = 8 + Math.floor(rnd(s) * 5), v = 2 + Math.floor(s.t / 90); s.chests++; s.ev.push({ k: 'chest', x: d.x, y: d.y }); if (rnd(s) < 0.3) drop(s, 'shard', d.x, d.y, 1); for (let i = 0; i < n; i++) { const a = i * 6.2832 / n, q = 130 + rnd(s) * 170; drop(s, 'coin', d.x, d.y, v); Object.assign(s.drops.at(-1), { fly: 0.32, vx: Math.cos(a) * q, vy: Math.sin(a) * q * 0.8 }); } }
  else if (d.k === 'crate') s.queue.push({ kind: 'crate', cards: offer(s, true) });
  else { s.xp += d.n * s.learn; while (s.xp >= s.need) { s.xp -= s.need; s.level++; s.need = Math.round(5 + s.level * 3.4 + s.level ** 1.62); s.queue.push({ kind: 'level', cards: null }); s.ev.push({ k: 'level' }); } }
}
// A super is ready when its weapon is maxed and the matching skill is owned. Ready supers always take the first card.
export const superReady = (s) => Object.keys(s.weapons).filter((id) => WEAPONS[id] && s.weapons[id] >= WMAX && !s.sup[id] && s.skills[WEAPONS[id].match]);
// A fusion is ready when both of its weapons are maxed. It beats everything else to the first card.
export const fuseReady = (s) => Object.keys(FUSES).filter((k) => FUSES[k].of.every((id) => s.weapons[id] >= WMAX));
const roll = (s, luck) => { const q = rnd(s); return q < 0.03 + 0.05 * luck ? 3 : q < 0.13 + 0.13 * luck ? 2 : q < 0.42 + 0.2 * luck ? 1 : 0; };
// Three different cards; crates offer weapons first and roll better rarities. Cards for queued level-ups are dealt when shown, so they know the last pick.
export function offer(s, crate = false, fate = false) { // fate: the altar's crate, Legendary cards only
  const nw = Object.keys(s.weapons).length, ns = Object.keys(s.skills).length, luck = (crate ? 1 : Math.min(0.6, s.t / 1200)) + (s.set === 'royal' ? 0.4 : 0) + s.luck, out = [...fuseReady(s).slice(0, 1).map((id) => ({ t: 'f', id, rar: 4 })), ...superReady(s).slice(0, 2).map((id) => ({ t: 'u', id, rar: 4 }))];
  const w = Object.keys(WEAPONS).filter((k) => s.spent.includes(k) || WEAPONS[k].won && !s.arms.includes(k) && !s.weapons[k] ? false : s.weapons[k] ? s.weapons[k] < WMAX : nw < MAX_W), k = Object.keys(SKILLS).filter((q) => s.skills[q] ? s.skills[q] < SMAX : ns < MAX_S), needs = new Set(Object.keys(s.weapons).filter((id) => WEAPONS[id] && s.weapons[id] > 2).map((id) => WEAPONS[id].match));
  const pool = [...w.map((id) => ({ t: 'w', id, q: s.weapons[id] ? 2.4 : s.weapons[mateOf(id)?.[1]] ? 1.4 : 0.7 })), ...(crate && w.length >= 3 ? [] : k.map((id) => ({ t: 's', id, q: needs.has(id) && !s.skills[id] ? 2.4 : 1 })))];
  while (out.length < 3 && pool.length) { let r = rnd(s) * pool.reduce((a, c) => a + c.q, 0), i = 0; while (i < pool.length - 1 && (r -= pool[i].q) > 0) i++; const [c] = pool.splice(i, 1); out.push({ t: c.t, id: c.id, rar: fate ? 3 : roll(s, luck), lvl: ((c.t === 'w' ? s.weapons : s.skills)[c.id] || 0) + 1 }); }
  if (!out.length) out.push({ t: 'x', id: 'coin', rar: 0 }, { t: 'x', id: 'med', rar: 0 }); return out;
}
export const deal = (s) => { const q = s.queue[0]; if (q && !q.cards) q.cards = q.kind === 'altar' ? bargain(s) : offer(s, q.kind === 'crate', q.fate); return q; };
export function reroll(s) { const q = s.queue[0]; if (!q || q.kind === 'path' || q.kind === 'altar' || s.rerolls < 1) return; s.rerolls--; q.cards = offer(s, q.kind === 'crate', q.fate); }
export function choose(s, i) {
  const c = deal(s)?.cards[i]; if (!c) return; s.queue.shift(); s.queue.forEach((q) => { q.cards = null; });
  if (c.t === 'w') { s.weapons[c.id] = (s.weapons[c.id] || 0) + 1; s.bonus[c.id] = (s.bonus[c.id] || 0) + RARITY[c.rar].w; if (s.weapons[c.id] === PATH_AT) s.queue.unshift({ kind: 'path', id: c.id, cards: [0, 1].map((n) => ({ t: 'p', id: c.id, n })) }); }
  else if (c.t === 'f') fuse(s, c.id); else if (c.t === 'd') { if (c.id !== 'none') { s.deals.push(c.id); DEALS[c.id].f(s); s.ev.push({ k: 'dealt', id: c.id }); } }
  else if (c.t === 'p') s.path[c.id] = c.n; else if (c.t === 'u') { s.sup[c.id] = true; s.cd[c.id] = 0; s.ev.push({ k: 'super', id: c.id }); }
  else if (c.t === 's') { const m = RARITY[c.rar].s; s.skills[c.id] = (s.skills[c.id] || 0) + 1; s.sk[c.id] = (s.sk[c.id] || 0) + m; if (c.id === 'hp') { s.maxhp += 25 * m; s.hp = Math.min(s.maxhp, s.hp + 25 * m); } }
  else if (c.id === 'coin') s.coins += 25; else s.hp = Math.min(s.maxhp, s.hp + 50);
  s.inv = Math.max(s.inv, 0.6);
}
export function fuse(s, id) { // both guns go, one stands in their place; a super that went into it makes it 20% stronger
  const of = FUSES[id].of; s.bonus[id] = Math.max(...of.map((w) => s.bonus[w] || 0)) + 0.2 * of.filter((w) => s.sup[w]).length; if (of.includes(s.main)) s.main = id;
  for (const w of of) { delete s.weapons[w]; delete s.cd[w]; } s.spent.push(...of); s.weapons[id] = WMAX; s.cd[id] = 0; s.fused.push(id); s.ev.push({ k: 'fuse', id });
}
