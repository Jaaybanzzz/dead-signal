// node tune.mjs D : how long bots last at danger D as gear grows. Use it to set DHP, DDMG and suggested().
import assert from 'node:assert/strict';
import { newRun, step, choose, deal, MOB_CAP, PERKS, perkCost } from './sim.js'; import * as G from './gear.js';
import { power, suggested, SLOTS, tidy, wear, isWorn } from './gear.js';
function dodge(s) { // steers away from nearby danger, otherwise toward the closest pickup
  let x = 0, y = 0; for (const m of s.mobs) { const dx = s.x - m.x, dy = s.y - m.y, d = Math.hypot(dx, dy) - m.r; if (d < 130) { const w = (130 - d) ** 2 / 2600; x += dx / (d + m.r) * w; y += dy / (d + m.r) * w; } }
  for (const b of s.foe) { const dx = s.x - b.x, dy = s.y - b.y, d = Math.hypot(dx, dy); if (d < 80) { x += dx / d * 2; y += dy / d * 2; } }
  let best = null, bd = 1e9; for (const g of s.drops) { const d = Math.hypot(g.x - s.x, g.y - s.y) * (g.k.startsWith('gem') || g.k === 'coin' ? 1 : 0.4); if (d < bd) { bd = d; best = g; } }
  if (best) { const d = Math.hypot(best.x - s.x, best.y - s.y) || 1; x += (best.x - s.x) / d * 0.9; y += (best.y - s.y) / d * 0.9; } const n = Math.hypot(x, y) || 1; return [x / n, y / n];
}
function play(seed, bot, max = 1200, perks, arm, kit, s = newRun(seed, perks, arm, kit)) {
  let inp = [0, 0], n = 0, worst = 0;
  while (!s.over && s.t < max) { if (s.queue.length) { const q = deal(s); choose(s, q.cards[0].t === 'u' ? 0 : s.id % q.cards.length); continue; } if (n++ % 6 === 0) inp = bot(s); step(s, ...inp); worst = Math.max(worst, s.mobs.length); s.ev.length = 0; }
  assert.ok([s.x, s.y, s.hp, s.xp, s.coins].every(Number.isFinite)); assert.ok(worst <= MOB_CAP + 2); s.worst = worst; return s;
}
if (process.argv[2] === 'pace') { // node tune.mjs pace 40 : one save played for many runs, spending everything after each, to see how fast a player climbs
  const save = { coins: 0, dia: 0, shard: 0, perks: {}, stats: {}, arm: 'pistol', worn: {}, danger: 0, start: 0, bought: {}, hero: 'bot' }; G.tidy(save); let mins = 0;
  for (let n = 1; n <= +(process.argv[3] || 30); n++) {
    let at = save.danger, s = null; for (;;) { s = newRun(n * 77 + at, save.perks, save.arm, { ...G.kit(save), danger: at }); s = play(0, dodge, 720, 0, 0, 0, s); if (s.t > 150 || at === 0) break; mins += s.t / 60; at--; } // a player who dies at once picks an easier level
    mins += s.t / 60; const got = Math.round(s.coins); save.coins += got; save.dia += s.dia; save.shard += s.shard; save.danger = Math.max(save.danger, s.danger); for (let i = 0; i < s.boxes; i++) G.openBox(save, s.danger); G.mergeAll(save);
    for (const slot of [...Object.keys(SLOTS), 'arm', 'pet']) { const best = save.items.filter((p) => (G.slotOf(p.id) === slot)).sort((a, b) => b.t - a.t || b.l - a.l)[0]; if (best && !isWorn(save, best)) wear(save, best); }
    for (let k = 0; k < 400; k++) { const opts = [...Object.keys(PERKS).filter((p) => (save.perks[p] || 0) < PERKS[p].max).map((p) => [perkCost(p, save.perks[p] || 0) * (['power', 'armor'].includes(p) ? 0.5 : 1.4), perkCost(p, save.perks[p] || 0), () => { save.perks[p] = (save.perks[p] || 0) + 1; save.coins -= perkCost(p, save.perks[p] - 1); }]), ...save.items.filter((p) => isWorn(save, p) && p.l < G.GMAX).map((p) => [G.levelCost(p) * 0.6, G.levelCost(p), () => G.levelUp(save, p.u)])].filter((o) => o[1] <= save.coins).sort((a, b) => a[0] - b[0]); if (!opts.length) break; opts[0][2](); }
    console.log(`run ${n} level ${at + 1}->${s.danger + 1} ${(s.t / 60).toFixed(1)} min | total ${(mins / 60).toFixed(1)} h | +${got} coins, dia ${save.dia}, shards ${save.shard} | power ${power(save)} | boosts ${Object.values(save.perks).join(' ')} | worn ${save.items.filter((p) => isWorn(save, p)).map((p) => p.t + '.' + p.l).join(' ')}`);
  }
  process.exit();
}
const D = +process.argv[2], perks = { power: 5, armor: 5, boots: 3 };
for (const [t, l] of [[0, 1], [0, 10], [1, 10], [2, 10], [3, 10], [5, 1]]) {
  const it = { t, l }, pw = 1.6 ** t * (1 + 0.06 * (l - 1)), save = { coins: 0, perks, stats: {}, arm: 'pistol', start: D, danger: D, worn: {}, gear: { arm_pistol: it, pet_zap: it } }; for (const k of Object.keys(SLOTS)) save.gear[k + '_titan'] = it; tidy(save); for (const p of save.items) if (!isWorn(save, p)) wear(save, p);
  const r = Array.from({ length: 7 }, (_, i) => play(500 + i, dodge, 600, perks, 'pistol', { arm: pw, head: pw, body: pw, legs: pw, core: pw, set: 'titan', pet: { id: 'zap', pw }, danger: D })).sort((a, b) => a.t - b.t), m = r[3];
  console.log(`danger ${D} (suggested ${suggested(D)})  tier ${t} level ${l}  power ${power(save)}  lasts ${(m.t / 60).toFixed(1)} min [${r.map((s) => (s.t / 60).toFixed(0))}]  coins ${Math.round(m.coins)} boxes ${m.boxes}`);
}
