// The places a run moves through, five levels each, and what each one gives. Pure: works on the save, never touches the page.
import { gain, boxTier, PARTS } from './gear.js';
export const WNAME = ['Neon Street', 'Flooded Subway', 'Bio Lab', 'Frozen Base', 'Crashed Ship', 'Dead Carnival', 'Molten Foundry', 'Overgrown Mall', 'Haunted Graveyard', 'Signal Core'], WORLDS = WNAME, LEVELS = 5; // after level 50 the worlds come round again, harder
export const worldOf = (danger) => Math.floor(danger / LEVELS) % WORLDS.length, firstLevel = (w) => w * LEVELS + 1;
// Prizes are spread out on purpose: a look for each of the first four levels, a relic on every level, a weapon for the first boss win, then one set piece for each win after that.
export const PRIZES = { 1: { boss: 'driver', arm: 'rail', set: 'metro', power: 'bring the ghost train, which runs over the horde for you', looks: [['trail', 'spark'], ['hat', 'driver'], ['back', 'lamps'], ['pat', 'tiles']], relics: ['s0', 's1', 's2', 's3', 's4'] },
  2: { boss: 'mutant', arm: 'plague', set: 'bio', power: 'start an outbreak that makes everything on screen sick', looks: [['trail', 'helix'], ['hat', 'jar'], ['back', 'tubes'], ['pat', 'cells']], relics: ['l0', 'l1', 'l2', 'l3', 'l4'] },
  ...Object.fromEntries([ // world, relic letter, boss, gun, set, trail, hat, back, pattern, what five relics do
    [3, 'f', 'general', 'hail', 'arctic', 'snow', 'cap', 'launcher', 'arctic', 'call an air strike across the horde'], [4, 'x', 'queen', 'void', 'xeno', 'stars', 'crest', 'tendrils', 'scales', 'tear open a black hole'],
    [5, 'c', 'ringmaster', 'trick', 'circus', 'confetti', 'jester', 'balloons', 'harlequin', 'set off a fireworks show'], [6, 'm', 'foreman', 'magma', 'forge', 'lava', 'hard', 'stacks', 'magma', 'send out a ring of fire'],
    [7, 'j', 'mother', 'thorn', 'bloom', 'petals', 'wreath', 'petalwings', 'leaves', 'root everything in place and heal you'], [8, 'g', 'reaper', 'soul', 'grave', 'souls', 'hood', 'scythes', 'bones', 'release an army of souls'],
    [9, 'z', 'source', 'pulse', 'echo', 'static', 'antenna', 'dish', 'glitch', 'stun and hurt everything on screen'],
  ].map(([w, l, boss, arm, set, trail, hat, back, pat, power]) => [w, { boss, arm, set, power, looks: [['trail', trail], ['hat', hat], ['back', back], ['pat', pat]], relics: [0, 1, 2, 3, 4].map((i) => l + i) }])) };
export const WSETS = new Set(Object.values(PRIZES).map((p) => p.set));
export const RELICS = { s0: 'Golden Token', s1: 'Signal Lantern', s2: 'Brass Whistle', s3: "Dead Man's Key", s4: 'Station Clock', l0: 'First Vial', l1: 'Golden Syringe', l2: 'Pure Strand', l3: 'Black Keycard', l4: 'Watching Eye',
  f0: 'Frozen Dog Tags', f1: 'Field Radio', f2: 'General\'s Star', f3: 'Last Grenade', f4: 'Heart in Ice', x0: 'Star Map', x1: 'Royal Egg', x2: 'Glass Dagger', x3: 'Captured Galaxy', x4: 'Hive Crown',
  c0: 'Golden Ticket', c1: 'Laughing Mask', c2: 'Tiny Carousel', c3: 'Magic Wand', c4: 'Star Topper', m0: 'Golden Hammer', m1: 'Burning Heart', m2: 'Master Gear', m3: 'Furnace Goggles', m4: 'Pocket Furnace',
  j0: 'Golden Bloom', j1: 'First Seed', j2: 'Black Rose', j3: 'Amber Wasp', j4: 'Flower Under Glass', g0: 'Skeleton Key', g1: 'Candle Skull', g2: 'Soul Ankh', g3: 'Book of Names', g4: 'Last Hourglass',
  z0: 'First Radio', z1: 'Golden Microphone', z2: 'Lost Record', z3: 'Humming Tube', z4: 'Core of the Signal' };
export const relicOf = (danger) => PRIZES[worldOf(danger)]?.relics[danger % LEVELS];
export const setWorld = (set) => Object.keys(PRIZES).find((w) => PRIZES[w].set === set), relicsFor = (save, set) => { const w = setWorld(set); return w ? PRIZES[w].relics.filter((r) => save.relics?.[r]).length : 0; };
export function collect(save, run, rand = Math.random) { // after a run, before its kills are added to the save: returns what is new
  const out = []; save.relics ||= {};
  for (const r of run.relics) if (!save.relics[r]) { save.relics[r] = 1; out.push({ kind: 'relic', id: r }); }
  for (const c of run.cleared) { const look = PRIZES[worldOf(c.n - 1)]?.looks[(c.n - 1) % LEVELS], key = look?.join('_'); if (look && !save.bought[key]) { save.bought[key] = 1; out.push({ kind: look[0], id: look[1] }); } }
  for (const w in PRIZES) { const P = PRIZES[w]; if (!run.killed[P.boss] || !save.stats['k_' + P.boss]) continue; // the first win gives the weapon (gear.tidy)
    const set = PARTS.filter((id) => id.endsWith('_' + P.set)), left = set.filter((id) => !save.found[id]), id = left[0] || set[Math.floor(rand() * set.length)]; out.push({ kind: 'part', id, p: gain(save, id, boxTier(run.danger, rand)), isNew: !!left.length }); if (left.length < 2) save.bought['shape_' + P.set] = 1; }
  return out;
}
