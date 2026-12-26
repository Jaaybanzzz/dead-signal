// Everything kept between runs: robot parts, arms and pets, their endless tiers, gear boxes, power and danger. Pure: takes the save, never touches the page.
import { ARMS, WEAPONS, unlocked } from './weapons.js';
export const TIERS = ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Godly'], TCOL = ['#a9b4dc', '#4f9dff', '#c07bff', '#ffd24a', '#ff5fa8', '#5dffb0'], GMAX = 10;
export const tierName = (t) => TIERS[t] || 'Godly +' + (t - 5), tierColor = (t) => TCOL[Math.min(t, 5)];
// An item is { t: tier, l: level 1-10, n: spare copies }. Tiers never end; a new tier at level 1 always beats the old one at level 10.
export const pw = (it) => it ? 1.6 ** it.t * (1 + 0.06 * (it.l - 1)) : 0;
export const levelCost = (it) => Math.round(1.7 ** it.t * (12 + 5 * (it.l - 1))), mergeNeed = (it) => Math.min(5, 2 + it.t);
export const SLOTS = { head: 'Head', body: 'Body', legs: 'Legs', core: 'Core' };
export const SETS = { titan: { name: 'Titan Plate', text: '+30% health' }, night: { name: 'Night Runner', text: '+12% speed, weapons fire 15% faster' }, volt: { name: 'Volt Rider', text: 'Lightning strikes 5 enemies every 2.5 seconds' }, royal: { name: 'Royal Gold', text: '+40% coins and better cards' } };
export const PETS = { zap: 'Zap Bug', mag: 'Magnet Mite', med: 'Medi Bot', bomb: 'Boom Bug', ice: 'Frost Wisp' };
export const POWERUPS = { over: ['Overdrive', 'Weapons fire twice as fast for 8 seconds'], shield: ['Shield', 'Nothing can hurt you for 6 seconds'], nuke: ['Nuke', 'Wipes out everything on screen'], snow: ['Deep Freeze', 'Freezes every enemy for 4 seconds'], rush: ['Coin Rush', 'Double coins for 12 seconds'] };
export const PARTS = Object.keys(SETS).flatMap((k) => Object.keys(SLOTS).map((s) => s + '_' + k)), PET_IDS = Object.keys(PETS).map((k) => 'pet_' + k), ARM_IDS = Object.keys(ARMS).map((k) => 'arm_' + k);
const cut = (id) => id.split('_'), pct = (v) => Math.round(v * 100) + '%';
export const slotOf = (id) => cut(id)[0], iconOf = (id) => slotOf(id) === 'arm' ? cut(id)[1] : id;
export const itemName = (id) => { const [s, k] = cut(id); return s === 'arm' ? WEAPONS[k].name : s === 'pet' ? PETS[k] : `${SETS[k].name.split(' ')[0]} ${SLOTS[s]}`; };
export function itemText(id, it) {
  const [s, k] = cut(id), p = pw(it);
  return { head: `+${pct(0.1 * p)} damage`, body: `+${Math.round(15 * p)} max health`, legs: `${pct(1 - 1 / (1 + 0.08 * p))} less damage taken`, core: `+${pct(0.1 * p)} coins`, arm: `Your main weapon hits ${pct(0.25 * p)} harder`,
    pet: { zap: `Shoots for ${Math.round(14 * p)} damage`, mag: `Pulls in gems and coins, +${pct(0.06 * p)} coins`, med: `Heals ${(0.8 * p).toFixed(1)} health a second`, bomb: `Throws bombs for ${Math.round(30 * p)} damage`, ice: `Slows enemies and hits for ${Math.round(10 * p)}` }[k] }[s];
}
export const owned = (save, id) => save.gear[id] || (slotOf(id) === 'arm' && unlocked(cut(id)[1], save.stats) ? { t: 0, l: 1, n: 0 } : null);
export const wornIds = (save) => ['arm_' + save.arm, ...Object.values(save.worn)].filter(Boolean);
export const setOf = (save) => { const k = Object.keys(SLOTS).map((s) => save.worn[s] && cut(save.worn[s])[1]); return k[0] && k.every((x) => x === k[0]) ? k[0] : ''; };
export function levelUp(save, id) { const it = owned(save, id); if (!it || it.l >= GMAX || save.coins < levelCost(it)) return false; save.coins -= levelCost(it); save.gear[id] = { ...it, l: it.l + 1 }; return true; }
export function merge(save, id) { const it = owned(save, id); if (!it || it.l < GMAX || it.n < mergeNeed(it)) return false; save.gear[id] = { t: it.t + 1, l: 1, n: it.n - mergeNeed(it) }; return true; }
export const canImprove = (save, id) => { const it = owned(save, id); return !!it && (it.l < GMAX ? save.coins >= levelCost(it) : it.n >= mergeNeed(it)); };
// A box holds two items: the first leans towards something new, the second towards what is being worn. Higher danger packs more copies.
export function openBox(save, danger, rand = Math.random) {
  const pick = (a) => a[Math.floor(rand() * a.length)], all = [...PARTS, ...PET_IDS], fresh = all.filter((id) => !save.gear[id]), have = [...all.filter((id) => save.gear[id]), ...ARM_IDS.filter((id) => owned(save, id))], n = 1 + Math.floor(danger / 2);
  return [fresh.length && rand() < 0.7 ? pick(fresh) : pick(all), rand() < 0.6 ? pick(wornIds(save)) : pick(have)].map((id) => { const it = owned(save, id), isNew = !it; save.gear[id] = it ? { ...it, n: it.n + n } : { t: 0, l: 1, n: n - 1 }; return { id, n, isNew }; });
}
export const boxCost = (save) => Math.round(120 * 1.3 ** save.danger);
export const kit = (save) => { const w = (s) => pw(owned(save, save.worn[s] || '_')), pet = save.worn.pet; return { arm: pw(owned(save, 'arm_' + save.arm)) || 1, head: w('head'), body: w('body'), legs: w('legs'), core: w('core'), set: setOf(save), pet: pet ? { id: cut(pet)[1], pw: w('pet') } : null, danger: save.start, ult: save.ult || null }; };
export function power(save) { const k = kit(save), p = (x) => save.perks[x] || 0; return Math.round(100 * Math.sqrt((1 + 0.06 * p('power')) * (1 + 0.1 * k.head) * (1 + 0.25 * k.arm) / 1.25 * (1 + 0.12 * (k.pet?.pw || 0)) * (1 + 0.12 * p('armor') + 0.15 * k.body) * (1 + 0.08 * k.legs) * (k.set ? 1.2 : 1))); }
export const suggested = (d) => Math.round(100 * 1.5 ** d / 5) * 5;
