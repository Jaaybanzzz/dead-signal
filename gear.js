// Everything kept between runs: robot parts, arms and pets, their endless tiers, gear boxes, power and danger. Pure: takes the save, never touches the page.
import { ARMS, WEAPONS, unlocked } from './weapons.js';
import { HEROES } from './crew.js';
import { relicsFor } from './worlds.js';
export const TIERS = ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Godly'], TCOL = ['#a9b4dc', '#4f9dff', '#c07bff', '#ffd24a', '#ff5fa8', '#5dffb0'], GMAX = 10;
export const tierName = (t) => TIERS[t] || 'Godly +' + (t - 5), tierColor = (t) => TCOL[Math.min(t, 5)];
// Every piece is its own thing: save.items = [{ u: number that names it, id, t: tier, l: level 1-10, n: 1 while unseen }], and save.worn = { slot: u }.
// Tiers never end; a new tier at level 1 always beats the old one at level 10. Three alike merge into the next tier; from Legendary on, the two used up only need to be the same type.
export const CROSS = 3, NEED = 2; // the tier where mixed merging opens, and how many pieces a merge uses up
export const pw = (it) => it ? 1.6 ** it.t * (1 + 0.06 * (it.l - 1)) : 0;
export const levelCost = (it) => Math.round(1.9 ** it.t * (40 + 20 * (it.l - 1))), spent = (it) => it.c || 0; // c: coins put into this piece, given back when it merges
export const SLOTS = { head: 'Head', body: 'Body', legs: 'Legs', core: 'Core' };
export const SETS = { titan: { name: 'Titan Plate', text: '+30% health' }, night: { name: 'Night Runner', text: '+12% speed, weapons fire 15% faster' }, volt: { name: 'Volt Rider', text: 'Lightning strikes 5 enemies every 2.5 seconds' }, royal: { name: 'Royal Gold', text: '+40% coins and better cards' }, metro: { name: 'Metro Plate', text: '+15% health, +10% damage, more with subway relics', world: 1 }, bio: { name: 'Hazmat Plate', text: '+10% damage, every kill heals you, more with lab relics', world: 2 },
  arctic: { name: 'Arctic Plate', text: '+10% damage, 15% less damage taken, more with base relics', world: 3 }, xeno: { name: 'Xeno Shell', text: '+10% damage, weapons fire 10% faster, more with ship relics', world: 4 }, circus: { name: 'Circus Plate', text: '+10% damage, +10% chance to hit double, more with carnival relics', world: 5 }, forge: { name: 'Forge Plate', text: '+32% damage, more with foundry relics', world: 6 },
  bloom: { name: 'Bloom Shell', text: '+10% damage, always healing, more with mall relics', world: 7 }, grave: { name: 'Grave Plate', text: '+10% damage, dodges 10% of hits, more with graveyard relics', world: 8 }, echo: { name: 'Echo Plate', text: '+21% damage, +10% health, faster, more with core relics', world: 9 } }; // world: only from that world's boss
export const PETS = { zap: 'Zap Bug', mag: 'Magnet Mite', med: 'Medi Bot', bomb: 'Boom Bug', ice: 'Frost Wisp' };
export const POWERUPS = { over: ['Overdrive', 'Weapons fire twice as fast for 8 seconds'], shield: ['Shield', 'Nothing can hurt you for 6 seconds'], nuke: ['Nuke', 'Wipes out everything on screen'], snow: ['Deep Freeze', 'Freezes every enemy for 4 seconds'], rush: ['Coin Rush', 'Double coins for 12 seconds'] };
export const PARTS = Object.keys(SETS).flatMap((k) => Object.keys(SLOTS).map((s) => s + '_' + k)), PET_IDS = Object.keys(PETS).map((k) => 'pet_' + k), ARM_IDS = Object.keys(ARMS).map((k) => 'arm_' + k);
export const num = (n) => n < 1e4 ? String(Math.floor(n)) : n < 1e6 ? (n / 1e3).toFixed(n < 1e5 ? 1 : 0) + 'K' : n < 1e9 ? (n / 1e6).toFixed(1) + 'M' : n < 1e12 ? (n / 1e9).toFixed(1) + 'B' : n < 1e15 ? (n / 1e12).toFixed(1) + 'T' : n.toExponential(1).replace('e+', 'e'); // 12345 is 12.3K, late-game numbers run to billions
const cut = (id) => id.split('_'), pct = (v) => num(Math.round(v * 100)) + '%';
export const slotOf = (id) => cut(id)[0], iconOf = (id) => slotOf(id) === 'arm' ? cut(id)[1] : id;
export const itemName = (id) => { const [s, k] = cut(id); return s === 'arm' ? WEAPONS[k].name : s === 'pet' ? PETS[k] : `${SETS[k].name.split(' ')[0]} ${SLOTS[s]}`; };
export function itemText(id, it) {
  const [s, k] = cut(id), p = pw(it);
  return { head: `+${pct(0.1 * p)} damage`, body: `+${num(Math.round(15 * p))} max health`, legs: `${pct(1 - 1 / (1 + 0.08 * p))} less damage taken`, core: `+${pct(0.1 * p)} coins`, arm: `Your main weapon hits ${pct(0.25 * p)} harder`,
    pet: { zap: `Shoots for ${num(Math.round(14 * p))} damage`, mag: `Pulls in gems and coins, +${pct(0.06 * p)} coins`, med: `Heals ${0.8 * p < 100 ? (0.8 * p).toFixed(1) : num(0.8 * p)} health a second`, bomb: `Throws bombs for ${num(Math.round(30 * p))} damage`, ice: `Slows enemies and hits for ${num(Math.round(10 * p))}` }[k] }[s];
}
export const piece = (save, u) => save.items.find((p) => p.u === u), isWorn = (save, p) => save.worn[slotOf(p.id)] === p.u, wornAt = (save, slot) => piece(save, save.worn[slot]);
export const order = (a, b) => b.t - a.t || b.l - a.l || (a.id < b.id ? -1 : a.id > b.id ? 1 : a.u - b.u), ofType = (save, slots) => save.items.filter((p) => slots.includes(slotOf(p.id))).sort(order);
export function gain(save, id, t = 0, l = 1) { const p = { u: save.nextU = (save.nextU || 0) + 1, id, t, l, n: 1 }; save.items.push(p); save.found[id] = 1; return p; }
export const wear = (save, p) => { const s = slotOf(p.id); if (s !== 'arm' && isWorn(save, p)) delete save.worn[s]; else save.worn[s] = p.u; if (s === 'arm') save.arm = cut(p.id)[1]; };
export function tidy(save) { // run after loading and after every run: upgrades old saves, hands out newly unlocked arms once, makes sure an arm is worn
  save.found ||= {}; save.granted ||= {};
  if (!save.items) { // before 2026-12-26 a save held one entry per item with a count of spare copies: every spare becomes its own piece
    const old = save.gear || {}, was = save.worn || {}; save.items = []; save.worn = {};
    for (const id in old) { const p = gain(save, id, old[id].t, old[id].l), s = slotOf(id); if (was[s] === id || id === 'arm_' + save.arm) save.worn[s] = p.u; for (let i = 0; i < (old[id].n || 0); i++) gain(save, id); if (s === 'arm') save.granted[cut(id)[1]] = 1; }
    delete save.gear; for (const p of save.items) delete p.n;
  }
  for (const p of save.items) if (p.c === undefined && p.l > 1) { p.c = 0; for (let l = 1; l < p.l; l++) p.c += Math.round(1.7 ** p.t * (12 + 5 * (l - 1))); } // levels bought before prices went up are worth what was paid for them
  const won = []; for (const k in ARMS) if (unlocked(k, save.stats) && !save.granted[k]) { save.granted[k] = 1; const p = gain(save, 'arm_' + k); won.push(k); if (k === save.arm && !wornAt(save, 'arm')) save.worn.arm = p.u; }
  for (const s in save.worn) if (!wornAt(save, s)) delete save.worn[s];
  if (!save.worn.arm) save.worn.arm = (ofType(save, ['arm'])[0] || gain(save, 'arm_pistol')).u; save.arm = cut(wornAt(save, 'arm').id)[1]; return won;
}
export const setOf = (save) => { const k = Object.keys(SLOTS).map((s) => cut(wornAt(save, s)?.id || '_')[1]); return k[0] && k.every((x) => x === k[0]) ? k[0] : ''; };
export function levelUp(save, u) { const it = piece(save, u); if (!it || it.l >= GMAX || save.coins < levelCost(it)) return false; const c = levelCost(it); save.coins -= c; it.c = (it.c || 0) + c; it.l++; return true; }
// ---- merging: a worn piece can be the one that grows, never one that is used up; the coins spent on all three levels come back
export const fits = (base, p) => p.u !== base.u && p.t === base.t && (p.id === base.id || (base.t >= CROSS && slotOf(p.id) === slotOf(base.id)));
export const fuel = (save, base) => save.items.filter((p) => fits(base, p) && !isWorn(save, p)).sort((a, b) => (b.id === base.id) - (a.id === base.id) || a.l - b.l), canMerge = (save, base) => fuel(save, base).length >= NEED;
export const refund = (list) => list.reduce((a, p) => a + spent(p), 0);
export function merge(save, u, used) {
  const base = piece(save, u), f = [...new Set(used)].map((x) => piece(save, x)); if (!base || f.length !== NEED || !f.every((p) => p && fits(base, p) && !isWorn(save, p))) return null;
  save.coins += refund([base, ...f]); save.items = save.items.filter((p) => !f.includes(p)); base.t++; base.l = 1; base.c = 0; return base;
}
const triples = (save) => { const by = {}; for (const p of save.items) (by[p.id + ' ' + p.t] ||= []).push(p); return Object.values(by).filter((a) => a.length > NEED); };
export const canMergeSame = (save) => triples(save).length > 0;
export function mergeAll(save) { // only exact matches: mixing different pieces is always the player's own choice
  const made = new Map(); let n = 0; for (let t; (t = triples(save)[0]); n++) { t.sort((a, b) => isWorn(save, b) - isWorn(save, a) || b.l - a.l); made.delete(t[2].u); made.delete(t[1].u); made.set(t[0].u, merge(save, t[0].u, [t[1].u, t[2].u])); } return { n, made: [...made.values()] };
}
export const canLevel = (save, p) => !!p && p.l < GMAX && save.coins >= levelCost(p);
// A box holds three pieces: one leaning towards something new, one towards what is worn, one towards what is already owned. Higher levels find higher tiers.
export const boxTier = (danger, rand) => { let t = Math.floor(Math.min(danger, 12) * 0.34 + Math.max(0, danger - 12) * 0.4), i = 0; while (i++ < 3 && rand() < 0.18) t++; return t; };
export function openBox(save, danger, rand = Math.random) {
  const pick = (a) => a[Math.floor(rand() * a.length)], all = [...PARTS.filter((id) => !SETS[cut(id)[1]].world || save.found[id]), ...PET_IDS], fresh = all.filter((id) => !save.found[id]), have = save.items.map((p) => p.id), worn = Object.keys(save.worn).map((s) => wornAt(save, s).id);
  return [fresh.length && rand() < 0.7 ? pick(fresh) : pick(all), rand() < 0.6 ? pick(worn) : pick(have), pick(have)].map((id) => { const isNew = !save.found[id]; return { ...gain(save, id, boxTier(danger, rand)), isNew }; });
}
export const boxCost = (save) => Math.round(300 * 1.3 ** save.danger);
export const kit = (save) => { const w = (s) => pw(wornAt(save, s)), pet = wornAt(save, 'pet'); return { arm: w('arm') || 1, head: w('head'), body: w('body'), legs: w('legs'), core: w('core'), set: setOf(save), relics: save.relics || {}, relicN: relicsFor(save, setOf(save)), arms: Object.keys(save.granted || {}), pet: pet ? { id: cut(pet.id)[1], pw: pw(pet) } : null, danger: save.start, best: save.danger, ult: save.ult || null, mod: HEROES[save.hero || 'bot'].mod }; };
export function power(save) { const k = kit(save), p = (x) => save.perks[x] || 0; return Math.round(100 * Math.sqrt((1 + 0.06 * p('power')) * (1 + 0.1 * k.head) * (1 + 0.25 * k.arm) / 1.25 * (1 + 0.12 * (k.pet?.pw || 0)) * (1 + 0.12 * p('armor') + 0.15 * k.body) * (1 + 0.08 * k.legs) * (k.set ? 1.2 + 0.08 * k.relicN : 1) * (1 + 0.02 * p('crit')) * (k.mod.hp || 1) * (k.mod.dmg || 1))); }
// The strongest thing in every slot, by the same Power number the menu shows. A whole set can beat stronger loose parts, so each full set is tried too. What is worn wins a tie.
export function bestWorn(save) {
  const now = (s) => wornAt(save, s)?.id, top = (s, id) => ofType(save, [s]).filter((p) => !id || p.id === id).sort((a, b) => pw(b) - pw(a) || isWorn(save, b) - isWorn(save, a) || (b.id === now(s)) - (a.id === now(s)))[0]?.u, parts = Object.keys(SLOTS), pack = (o) => Object.fromEntries(Object.entries(o).filter(([, u]) => u));
  const loose = pack(Object.fromEntries(['arm', ...parts, 'pet'].map((s) => [s, top(s)]))), sets = Object.keys(SETS).map((k) => parts.map((s) => [s, top(s, s + '_' + k)])).filter((l) => l.every(([, u]) => u)).map((l) => ({ ...loose, ...Object.fromEntries(l) }));
  return [loose, ...sets].map((worn) => [power({ ...save, worn }), worn]).reduce((a, b) => b[0] > a[0] ? b : a)[1];
}
export const isBest = (save) => { const b = bestWorn(save); return Object.keys(b).every((s) => b[s] === save.worn[s]); };
export function wearBest(save) { save.worn = bestWorn(save); save.arm = cut(wornAt(save, 'arm').id)[1]; }
export const suggested = (d) => Math.round(100 * 1.6 ** Math.min(d, 12) * 1.52 ** Math.max(0, d - 12) / 5) * 5; // same bend as foeHp in sim.js
