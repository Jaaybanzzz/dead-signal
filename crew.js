// Who you play and how they look: heroes with their own strengths, style shards, paint, patterns and things to wear. Pure: works on the save, never touches the page.
// Every body shares five recolourable parts. Colours are free to mix without limit once a part's paint is unlocked, and each hero keeps their own look.
export const HEROES = { // mod is read by newRun in sim.js
  bot: { name: 'Unit 7', role: 'Battle robot', text: 'Built for anything. Wears the look of a full part set.', bonus: 'No weakness', cost: {}, mod: {}, parts: ['Shell', 'Trim', 'Frame', 'Lights', 'Face'], base: ['#9ba1b0', '#d9601a', '#23262f', '#1fd2ff', '#3ce6ff'] },
  rook: { name: 'Rook', role: 'Human survivor', text: 'Learns fast and always has another plan.', bonus: '+20% experience, +2 rerolls', cost: { shard: 150 }, mod: { xp: 1.2, reroll: 2 }, parts: ['Jacket', 'Straps', 'Trousers', 'Goggles', 'Hair'], base: ['#8a6a42', '#c2452e', '#2b3040', '#ffb63a', '#6b2c1a'] },
  kage: { name: 'Kage', role: 'Cyborg ninja', text: 'Hard to catch, harder to hit.', bonus: '+15% speed, dodges 15% of hits', cost: { shard: 350, dia: 40 }, mod: { spd: 1.15, dodge: 0.15 }, parts: ['Plates', 'Cloth', 'Body', 'Lights', 'Visor'], base: ['#3a3f55', '#b3202e', '#15161d', '#ff3b4e', '#ff3b4e'] },
  vexx: { name: 'Vexx', role: 'Stranded alien', text: 'Its mind bends the battlefield.', bonus: 'Super skill charges 50% faster, +40% pickup range', cost: { shard: 600, dia: 90 }, mod: { charge: 1.5, reach: 1.4 }, parts: ['Armor', 'Gold', 'Suit', 'Lights', 'Skin'], base: ['#5b3fa0', '#d6a53a', '#1d1a33', '#b6ff4a', '#5fae8a'] },
  goliath: { name: 'Goliath', role: 'Siege mech', text: 'Slow, huge, and the ground shakes when it walks.', bonus: '+60% health, +15% damage, stomps the ground, 8% slower', cost: { shard: 1000, dia: 180 }, mod: { hp: 1.6, dmg: 1.15, spd: 0.92, stomp: 1 }, parts: ['Hull', 'Markings', 'Frame', 'Lights', 'Window'], base: ['#6a7a45', '#d08a1e', '#22252b', '#ffcf3a', '#ffcf3a'] },
};
const S = (shard, dia = 0) => ({ ...(shard && { shard }), ...(dia && { dia }) });
export const SHAPES = { auto: ['Match my parts', S(0)], classic: ['Classic', S(0)], titan: ['Titan Plate', S(80)], night: ['Night Runner', S(80)], volt: ['Volt Rider', S(80)], royal: ['Royal Gold', S(120)] }; // the robot only
export const SUITC = { titan: ['#4d7350', '#c98f22', '#20282a', '#b4ff3b'], night: ['#2c2f45', '#c42a86', '#14151f', '#ff5fd0'], volt: ['#d3a81c', '#2350ae', '#1b2238', '#5ff0ff'], royal: ['#b9b0c6', '#c08a2a', '#43256e', '#c98bff'] };
export const PAINT = [40, 30, 25, 35, 20]; // unlocks any colour for that part, on every hero, for good
export const PATTERNS = { none: ['Plain', S(0)], fade: ['Two-tone fade', S(40)], stripes: ['Stripes', S(50)], camo: ['Camo', S(70)], tiger: ['Tiger', S(90)], hex: ['Hex plates', S(110)], circuit: ['Circuit', S(140)], galaxy: ['Galaxy', S(200)], chrome: ['Chrome', S(260)] };
export const HATS = { none: ['None', S(0)], crown: ['Crown', S(220)], cowboy: ['Outlaw hat', S(60)], halo: ['Halo', S(130)], horns: ['Horns', S(90)], topper: ['Top hat', S(80)], phones: ['Cat phones', S(150)] };
export const BACKS = { none: ['None', S(0)], angel: ['Angel wings', S(320)], demon: ['Demon wings', S(280)], cape: ['Red cape', S(100)], rockets: ['Rocket pack', S(180)] };
export const TRAILS = { jets: ['Jets', S(0), 'cyan'], fire: ['Fire', S(40), 'fire'], toxic: ['Toxic', S(40), 'green'], royal: ['Violet', S(40), 'violet'], gold: ['Gold Dust', S(70), 'gold'], candy: ['Candy', S(70), 'pink'] };
export const KINDS = { hero: HEROES, shape: SHAPES, pat: PATTERNS, hat: HATS, back: BACKS, trail: TRAILS };
export const costOf = (kind, id) => kind === 'paint' ? S(PAINT[id]) : kind === 'hero' ? HEROES[id].cost : KINDS[kind][id][1];
const free = (c) => !c.shard && !c.dia;
export const has = (save, kind, id) => free(costOf(kind, id)) || !!save.bought[kind + '_' + id];
export const canPay = (save, c) => save.shard >= (c.shard || 0) && save.dia >= (c.dia || 0);
export function buy(save, kind, id) { const c = costOf(kind, id); if (has(save, kind, id) || !canPay(save, c)) return false; save.shard -= c.shard || 0; save.dia -= c.dia || 0; save.bought[kind + '_' + id] = 1; return true; }
export const blankLook = () => ({ shape: 'auto', c: [null, null, null, null, null], pat: 'none', hat: 'none', back: 'none', trail: 'jets' });
export const lookOf = (save, hero = save.hero) => save.looks[hero] ||= blankLook();
export function tidy(save) { // older saves: suits were called paint, and the face and trail colours were bought with diamonds. Everything owned stays owned.
  save.looks ||= {}; if (!HEROES[save.hero] || !has(save, 'hero', save.hero)) save.hero = 'bot'; const L = lookOf(save); if (save.paint === undefined) return;
  if (SHAPES[save.paint]) L.shape = save.paint; if (TRAILS[save.trail]) L.trail = save.trail; const F = { lime: '#9dff3b', pink: '#ff6fd8', gold: '#ffd24a', white: '#ffffff', violet: '#b98bff' };
  for (const k of ['titan', 'night', 'volt', 'royal']) if (save.bought['paint_' + k]) save.bought['shape_' + k] = 1; if (Object.keys(F).some((k) => save.bought['face_' + k])) save.bought.paint_4 = 1; if (F[save.face]) L.c[4] = F[save.face];
  delete save.paint; delete save.face; delete save.trail;
}
export const spendable = (save) => Object.keys(HEROES).some((k) => !has(save, 'hero', k) && canPay(save, HEROES[k].cost));
