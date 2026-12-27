// Reasons to come back: a gift each day and a prize track each month. Pure: works on the save, is told the date (2027-01-10), never touches the page.
import { openBox } from './gear.js';
const nice = (n) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; }, coins = (save, k) => nice(60 * k * 1.35 ** save.danger); // k: how many daily missions it is worth
// One gift a day, seven in a round. It waits for you: a missed day moves nothing back.
export const GIFTS = [{ c: 2 }, { dia: 5 }, { shard: 15 }, { box: 1 }, { c: 4 }, { dia: 10 }, { c: 6, dia: 20, shard: 40, box: 3 }];
export const giftReady = (save, day) => save.gift?.day !== day, giftAt = (save) => (save.gift?.n || 0) % GIFTS.length;
export function claimGift(save, day, rand) { if (!giftReady(save, day)) return null; const p = give(save, [GIFTS[giftAt(save)]], rand); save.gift = { n: (save.gift?.n || 0) + 1, day }; return p; }
// what a reward is worth right now: coins grow with the level reached
export const worth = (save, r) => ({ coins: r.c ? coins(save, r.c) : 0, dia: r.dia || 0, shard: r.shard || 0, box: r.box || 0, look: r.look });
export function give(save, list, rand) {
  const p = { coins: 0, dia: 0, shard: 0, items: [], looks: [] };
  for (const r of list) { const w = worth(save, r); for (const k of ['coins', 'dia', 'shard']) { save[k] += w[k]; p[k] += w[k]; } for (let i = 0; i < w.box; i++) p.items.push(...openBox(save, save.danger, rand)); if (r.look) { save.bought[r.look.join('_')] = 1; p.looks.push(r.look); } }
  return p;
}
// A theme belongs to one month of one year. A month without one still has its 30 steps, with plain loot. To add one: a line here, and its looks in crew.js with M(that month).
export const THEMES = {
  '2027-01': { name: 'Neon Dragon', color: '#16f59a', looks: [['trail', 'dragonfire'], ['hat', 'maw'], ['back', 'drakewings'], ['shape', 'dragon']] },
  '2027-02': { name: 'Heartbreaker', color: '#ff3b5c', looks: [['trail', 'hearts'], ['hat', 'mohawk'], ['back', 'heartbreak'], ['shape', 'heart']] },
  '2027-03': { name: 'Toxic Luck', color: '#8dff3a', looks: [['trail', 'clovers'], ['hat', 'lucky'], ['back', 'goldpot'], ['shape', 'clover']] },
};
export const STEPS = 30, STEP = 200, AT = [6, 14, 22, 30], MIN = 10, BOSS = 20, MISSION = 40; // a day of missions is 160 points, 20 minutes of play about 250: the whole track is roughly 15 such days
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], monthName = (m) => MONTHS[m.slice(5) - 1];
export function reward(month, i) { // i: 1 to 30
  const at = AT.indexOf(i); if (at >= 0) return THEMES[month] ? { look: THEMES[month].looks[at] } : { c: 4, dia: 10, shard: 20, box: 1 };
  return i % 5 === 0 ? { box: i > 15 ? 2 : 1 } : i % 5 === 1 ? { c: 2 + i / 10 } : i % 5 === 2 ? { shard: 10 } : i % 5 === 3 ? { c: 1.5 + i / 10 } : { dia: 5 };
}
const mine = (save) => save.seasons?.[save.month];
export const stepOf = (save) => Math.min(STEPS, Math.floor(mine(save).pts / STEP)), ready = (save) => mine(save) ? stepOf(save) - mine(save).paid : 0, state = (save) => ({ ...mine(save), step: stepOf(save), theme: THEMES[save.month] });
export function claim(save, rand) { const s = mine(save), n = ready(save); if (n <= 0) return null; const p = give(save, Array.from({ length: n }, (_, i) => reward(save.month, s.paid + i + 1)), rand); s.paid += n; return p; }
// The month turns: what was reached but not taken is paid out. Each month keeps its own count, so a phone clock that jumps and comes back loses nothing.
export function turn(save, day, rand) { const m = day.slice(0, 7); if (save.month === m) return; claim(save, rand); save.month = m; (save.seasons ||= {})[m] ||= { pts: 0, paid: 0 }; }
export const earn = (save, n) => { const s = mine(save); if (s) s.pts += n; return n; };
export const runPoints = (run) => Math.floor(run.t / 60 * MIN) + run.bosses * BOSS;
export const daysLeft = (day) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m, 0).getDate() - d + 1; };
export const nextMonth = (m) => { const [y, n] = m.split('-').map(Number); return n === 12 ? `${y + 1}-01` : `${y}-${String(n + 1).padStart(2, '0')}`; };
