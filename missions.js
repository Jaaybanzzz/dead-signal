// The loop outside a run: daily missions, endless goals, diamonds and what they buy. Pure: works on the save, never touches the page or the clock.
// Diamonds are only ever earned by playing. The blue and pink gems in a run are experience, not this currency.
import { earn, MISSION, claimGift, claim } from './season.js';
const nice = (n) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; }, plural = (n, a, b = a + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? a : b}`, mins = (n) => plural(Math.round(n / 60), 'minute');
// stat: a lifetime counter in save.stats. Each goal climbs forever: step i needs base * grow^i (or base + grow * i when add is set).
export const GOALS = {
  kills: { name: 'Zombie Hunter', text: (n) => `Defeat ${plural(n, 'enemy', 'enemies')}`, base: 100, grow: 2.5, icon: 'dmg' }, best: { name: 'Survivor', text: (n) => `Survive ${mins(n)} in one run`, base: 120, grow: 60, add: 1, icon: 'hp' },
  bosses: { name: 'Titan Slayer', text: (n) => `Defeat ${plural(n, 'titan')}`, base: 1, grow: 2, icon: 'rocket' }, chests: { name: 'Treasure Hunter', text: (n) => `Open ${plural(n, 'chest')}`, base: 3, grow: 2.2, icon: 'chest' },
  boxes: { name: 'Collector', text: (n) => `Find ${plural(n, 'gear box', 'gear boxes')}`, base: 2, grow: 2, icon: 'box' }, ups: { name: 'Power Hungry', text: (n) => `Grab ${plural(n, 'power-up')}`, base: 3, grow: 2.2, icon: 'over' },
  supers: { name: 'Mad Scientist', text: (n) => `Make ${plural(n, 'super weapon')}`, base: 1, grow: 2, icon: 'field' }, levels: { name: 'Mechanic', text: (n) => `Level up gear ${plural(n, 'time')}`, base: 3, grow: 2.2, icon: 'rate' },
  merges: { name: 'Fusion Expert', text: (n) => `Merge gear ${plural(n, 'time')}`, base: 1, grow: 2, icon: 'core_volt' }, danger: { name: 'Daredevil', text: (n) => `Reach level ${n + 1}`, base: 1, grow: 1, add: 1, icon: 'nuke' },
  earned: { name: 'Moneybags', text: (n) => `Earn ${plural(n, 'coin')} in runs`, base: 300, grow: 2.5, icon: 'coin' }, found: { name: 'Librarian', text: (n) => `Discover ${n} things for the Book`, base: 10, grow: 10, add: 1, end: 6, icon: 'regen' },
};
export const target = (id, i) => { const g = GOALS[id]; return g.add ? g.base + g.grow * i : nice(g.base * g.grow ** i); };
export const open = (save) => Object.keys(GOALS).filter((id) => !((save.goals[id] || 0) >= GOALS[id].end)); // the Book has 60 things, so that goal does end
export const goalPay = (i) => ({ coins: nice(40 * 1.5 ** Math.min(i, 12)), dia: Math.min(12, 3 + i), shard: 3 + Math.min(i, 7) });
export const goal = (save, id) => { const i = save.goals[id] || 0, need = target(id, i), have = Math.floor(save.stats[id] || 0); return { id, i, need, have: Math.min(have, need), done: have >= need, pay: goalPay(i) }; };
export function claimGoal(save, id) { const g = goal(save, id); if (!g.done || !open(save).includes(id)) return null; save.goals[id] = g.i + 1; save.coins += g.pay.coins; save.dia += g.pay.dia; save.shard += g.pay.shard; earn(save, MISSION); return g.pay; }
// Three missions a day. Missing a day costs nothing: there is no streak to lose.
export const DAILY = [['kills', 300], ['kills', 600], ['chests', 5], ['chests', 8], ['bosses', 1], ['bosses', 2], ['secs', 360], ['secs', 600], ['ups', 4], ['ups', 7], ['earned', 400], ['boxes', 2], ['levels', 2], ['runs', 3]], BONUS = 6, BONUS_SHARDS = 12;
const DTEXT = { secs: (n) => `Play for ${mins(n)} in runs`, runs: (n) => `Finish ${plural(n, 'run')}` };
export const dailyText = (d) => (DTEXT[d.stat] || GOALS[d.stat].text)(d.need).replace(' in one run', ''), dailyIcon = (d) => GOALS[d.stat]?.icon || (d.stat === 'secs' ? 'speed' : 'magnet');
export function today(save, day) { // day is a local date such as 2026-12-25; finished but unclaimed missions are paid before they are replaced
  if (save.daily?.day === day) return save.daily; if (save.daily) { save.daily.list.forEach((d, i) => claimDaily(save, i)); claimBonus(save); } let h = 7; for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const list = [];
  while (list.length < 3) { h = (Math.imul(h ^ (h >>> 15), 2246822519) + 1) >>> 0; const [stat, need] = DAILY[(h >>> 8) % DAILY.length]; if (!list.some((d) => d.stat === stat)) list.push({ stat, need, from: save.stats[stat] || 0, paid: false }); }
  return save.daily = { day, list, bonus: false };
}
export const dailyHave = (save, d) => Math.min(d.need, Math.floor((save.stats[d.stat] || 0) - d.from)), dailyPay = (save) => ({ coins: nice(60 * 1.35 ** save.danger), dia: 3 });
export function claimDaily(save, i) { const d = save.daily.list[i]; if (!d || d.paid || dailyHave(save, d) < d.need) return null; const p = dailyPay(save); d.paid = true; save.coins += p.coins; save.dia += p.dia; earn(save, MISSION); return p; }
export function claimBonus(save) { if (save.daily.bonus || !save.daily.list.every((d) => d.paid)) return null; save.daily.bonus = true; save.dia += BONUS; save.shard += BONUS_SHARDS; earn(save, MISSION); return { coins: 0, dia: BONUS, shard: BONUS_SHARDS }; }
export const claimable = (save) => open(save).some((id) => goal(save, id).done) || !!save.daily && (save.daily.list.some((d) => !d.paid && dailyHave(save, d) >= d.need) || (!save.daily.bonus && save.daily.list.every((d) => d.paid)));
// Everything that is ready, in one go: missions and goals first, because they fill the season track. n counts what was claimed.
export function claimAll(save, day, rand) {
  const out = { n: 0, coins: 0, dia: 0, shard: 0, items: [], looks: [] }, add = (p, n = 1) => { if (!p) return false; for (const k of ['coins', 'dia', 'shard']) out[k] += p[k] || 0; out.items.push(...p.items || []); out.looks.push(...p.looks || []); out.n += n; return true; };
  if (save.daily) { save.daily.list.forEach((d, i) => add(claimDaily(save, i))); add(claimBonus(save)); } for (const id of open(save)) while (add(claimGoal(save, id)));
  add(claimGift(save, day, rand)); add(claim(save, rand)); return out;
}
export const nextGoals = (save, n) => open(save).map((id) => goal(save, id)).filter((g) => !g.done).sort((a, b) => b.have / b.need - a.have / a.need).slice(0, n);
// What diamonds buy. Super skills charge from kills and fire by themselves, because this game is steer-only.
export const ULTS = { barrage: { name: 'Orbital Barrage', text: 'Rains 18 sky beams on the horde', cost: 15 }, stop: { name: 'Time Stop', text: 'Freezes everyone for 5 seconds and heals 20%', cost: 30 }, inferno: { name: 'Firestorm', text: 'A wave of fire that keeps burning', cost: 45 }, rage: { name: 'Berserk', text: 'For 7 seconds nothing hurts you and weapons fire twice as fast', cost: 70 }, drain: { name: 'Soul Drain', text: 'Hits everyone on screen and heals you for each', cost: 100 },
  army: { name: 'Drone Army', text: 'Six gun turrets guard you for 10 seconds', cost: 140 }, blades: { name: 'Blade Storm', text: 'Fourteen giant saws fly out and come back', cost: 190 }, storm: { name: 'Thunder God', text: 'Lightning rips through the horde for 6 seconds', cost: 250 },
  meteor: { name: 'Meteor Shower', text: 'Nine meteors that leave everything burning', cost: 320 }, vortex: { name: 'Singularity', text: 'A giant black hole swallows the horde, then bursts', cost: 400 }, midas: { name: 'Midas Touch', text: 'Hits everyone, shakes coins out of them, and doubles coins for 10 seconds', cost: 500 } };
export const costOf = (id) => ULTS[id].cost, has = (save, id) => !!save.bought['ult_' + id];
export function buy(save, id) { const c = costOf(id); if (has(save, id) || save.dia < c) return false; save.dia -= c; save.bought['ult_' + id] = 1; return true; }
