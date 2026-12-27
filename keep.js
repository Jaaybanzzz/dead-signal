// Nothing gets lost: a run in progress as text, and the whole save as a file. Pure: never touches the page or storage.
import { PERKS, newRun } from './sim.js';
import { ARM_IDS, GMAX, PARTS, PET_IDS } from './gear.js';
import { HEROES, KINDS } from './crew.js';
import { DAILY, GOALS, ULTS } from './missions.js';
import { RELICS } from './worlds.js';
// ---- a run. Its parts point at each other (a guard at its relic, a shot at whom it hit), so every object is written once and named by number.
const SKIP = new Set(['fit', 'pic']); // pictures, loaded again when the run goes on
export function freeze(run) {
  const all = [], seen = new Map(), put = (v) => { if (typeof v === 'string') return '$' + v; if (typeof v === 'number' && !Number.isFinite(v)) return '#' + v; if (v === null || typeof v !== 'object') return v; if (!seen.has(v)) { seen.set(v, seen.size); all.push(v); } return '@' + seen.get(v); };
  put(run); const out = []; for (let i = 0; i < all.length; i++) { const o = all[i]; out.push(o instanceof Set ? { s: [...o].map(put) } : Array.isArray(o) ? o.map(put) : { o: Object.fromEntries(Object.entries(o).filter(([k, v]) => !SKIP.has(k) && typeof v !== 'function').map(([k, v]) => [k, put(v)])) }); }
  return JSON.stringify(out);
}
export function thaw(text) {
  const raw = JSON.parse(text), made = raw.map((r) => Array.isArray(r) ? [] : r.s ? new Set() : {}), get = (v) => typeof v !== 'string' ? v : v[0] === '$' ? v.slice(1) : v[0] === '#' ? Number(v.slice(1)) : made[v.slice(1)];
  raw.forEach((r, i) => { const m = made[i]; if (Array.isArray(r)) for (const v of r) m.push(get(v)); else if (r.s) for (const v of r.s) m.add(get(v)); else for (const k in r.o) m[k] = get(r.o[k]); });
  return { ...newRun(1), ...made[0] }; // a run kept by an older version gets the fields it did not have yet
}
// ---- the save file. The leaderboard key stays out: anyone who has the file could post under that name.
export const pack = (save, at) => JSON.stringify({ game: 'dead-signal', at, save: { ...save, me: null } });
// A file can come from anywhere and its words end up on the page, so only plain words, numbers and things this game knows get in.
const WORD = /^[\w #:.-]{0,60}$/, whole = (n, a = 0, b = Infinity) => Number.isInteger(n) && n >= a && n <= b;
function clean(v, deep = 0) {
  if (v === null || typeof v === 'boolean') return v; if (typeof v === 'number' && Number.isFinite(v)) return v; if (typeof v === 'string' && WORD.test(v)) return v; if (typeof v !== 'object' || deep > 6) throw new Error('This save file is damaged.');
  if (Array.isArray(v)) return v.map((x) => clean(x, deep + 1)); return Object.fromEntries(Object.entries(v).map(([k, x]) => { if (!WORD.test(k) || k.startsWith('__')) throw new Error('This save file is damaged.'); return [k, clean(x, deep + 1)]; }));
}
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v), only = (o, keys, ok) => Object.fromEntries(Object.entries(o).filter(([k, v]) => Object.hasOwn(keys, k) && ok(v, k)));
export function unpack(text, blank) { // blank: an empty save, which says what kind of thing each field is
  let f; try { f = JSON.parse(text); } catch { throw new Error('That is not a Dead Signal save file.'); } if (f?.game !== 'dead-signal' || f.save?.v !== 1) throw new Error('That is not a Dead Signal save file.');
  const q = clean(f.save), s = { ...blank }; for (const k in q) if (!(k in blank) || blank[k] === null || (typeof q[k] === typeof blank[k] && Array.isArray(q[k]) === Array.isArray(blank[k]) && q[k] !== null)) s[k] = q[k];
  for (const k in blank) if (typeof blank[k] === 'number' && s[k] < 0) s[k] = 0;
  const IDS = new Set([...ARM_IDS, ...PARTS, ...PET_IDS]); s.items = Array.isArray(s.items) ? s.items.filter((p) => plain(p) && IDS.has(p.id) && whole(p.u, 1) && whole(p.t) && whole(p.l, 1, GMAX)) : []; s.nextU = s.items.reduce((a, p) => Math.max(a, p.u), whole(s.nextU) ? s.nextU : 0);
  s.danger = whole(s.danger, 0, 999) ? s.danger : 0; s.start = whole(s.start, 0, s.danger) ? s.start : 0; s.perks = only(s.perks, PERKS, (v, k) => whole(v, 0, PERKS[k].max)); s.goals = only(s.goals, GOALS, (v) => whole(v)); s.stats = Object.fromEntries(Object.entries(s.stats).filter(([, v]) => typeof v === 'number')); if (plain(s.relics)) s.relics = only(s.relics, RELICS, (v) => !!v); else delete s.relics;
  if (!Object.hasOwn(HEROES, s.hero)) s.hero = 'bot'; if (!Object.hasOwn(ULTS, s.ult ?? '')) s.ult = null; if (!plain(s.gift) || !whole(s.gift.n) || typeof s.gift.day !== 'string') s.gift = null; s.seasons = Object.fromEntries(Object.entries(s.seasons).filter(([, v]) => plain(v) && v.pts >= 0 && whole(v.paid))); if (!/^\d{4}-\d\d$/.test(s.month) || !s.seasons[s.month]) s.month = '';
  const D = s.daily; if (!plain(D) || typeof D.day !== 'string' || !Array.isArray(D.list) || D.list.length !== 3 || !D.list.every((d) => plain(d) && DAILY.some(([k]) => k === d.stat) && d.need > 0 && typeof d.from === 'number')) s.daily = null;
  s.looks = Object.fromEntries(Object.entries(s.looks).filter(([h, L]) => Object.hasOwn(HEROES, h) && plain(L) && Array.isArray(L.c) && L.c.length === 5 && L.c.every((c) => c === null || /^#[\da-f]{6}$/i.test(c)) && ['shape', 'pat', 'hat', 'back', 'trail'].every((k) => Object.hasOwn(KINDS[k], L[k]))));
  delete s.gear; delete s.paint; s.me = null; return { save: s, at: typeof f.at === 'string' && WORD.test(f.at) ? f.at : '' };
}
