// node tune.mjs D : how long bots last at danger D as gear grows. Use it to set DHP, DDMG and suggested().
import assert from 'node:assert/strict';
import { newRun, step, choose, deal, MOB_CAP } from './sim.js';
import { power, suggested, SLOTS, tidy, wear, isWorn } from './gear.js';
function dodge(s) { // steers away from nearby danger, otherwise toward the closest pickup
  let x = 0, y = 0; for (const m of s.mobs) { const dx = s.x - m.x, dy = s.y - m.y, d = Math.hypot(dx, dy) - m.r; if (d < 130) { const w = (130 - d) ** 2 / 2600; x += dx / (d + m.r) * w; y += dy / (d + m.r) * w; } }
  for (const b of s.foe) { const dx = s.x - b.x, dy = s.y - b.y, d = Math.hypot(dx, dy); if (d < 80) { x += dx / d * 2; y += dy / d * 2; } }
  let best = null, bd = 1e9; for (const g of s.drops) { const d = Math.hypot(g.x - s.x, g.y - s.y) * (g.k.startsWith('gem') || g.k === 'coin' ? 1 : 0.4); if (d < bd) { bd = d; best = g; } }
  if (best) { const d = Math.hypot(best.x - s.x, best.y - s.y) || 1; x += (best.x - s.x) / d * 0.9; y += (best.y - s.y) / d * 0.9; } const n = Math.hypot(x, y) || 1; return [x / n, y / n];
}
function play(seed, bot, max = 1200, perks, arm, kit) {
  const s = newRun(seed, perks, arm, kit); let inp = [0, 0], n = 0, worst = 0;
  while (!s.over && s.t < max) { if (s.queue.length) { const q = deal(s); choose(s, q.cards[0].t === 'u' ? 0 : s.id % q.cards.length); continue; } if (n++ % 6 === 0) inp = bot(s); step(s, ...inp); worst = Math.max(worst, s.mobs.length); s.ev.length = 0; }
  assert.ok([s.x, s.y, s.hp, s.xp, s.coins].every(Number.isFinite)); assert.ok(worst <= MOB_CAP + 2); s.worst = worst; return s;
}
const D = +process.argv[2], perks = { power: 5, armor: 5, boots: 3 };
for (const [t, l] of [[0, 1], [0, 10], [1, 10], [2, 10], [3, 10], [5, 1]]) {
  const it = { t, l }, pw = 1.6 ** t * (1 + 0.06 * (l - 1)), save = { coins: 0, perks, stats: {}, arm: 'pistol', start: D, danger: D, worn: {}, gear: { arm_pistol: it, pet_zap: it } }; for (const k of Object.keys(SLOTS)) save.gear[k + '_titan'] = it; tidy(save); for (const p of save.items) if (!isWorn(save, p)) wear(save, p);
  const r = Array.from({ length: 7 }, (_, i) => play(500 + i, dodge, 600, perks, 'pistol', { arm: pw, head: pw, body: pw, legs: pw, core: pw, set: 'titan', pet: { id: 'zap', pw }, danger: D })).sort((a, b) => a.t - b.t), m = r[3];
  console.log(`danger ${D} (suggested ${suggested(D)})  tier ${t} level ${l}  power ${power(save)}  lasts ${(m.t / 60).toFixed(1)} min [${r.map((s) => (s.t / 60).toFixed(0))}]  coins ${Math.round(m.coins)} boxes ${m.boxes}`);
}
