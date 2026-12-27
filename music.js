// Dark synthwave, made in code. score() is pure: what sounds on one sixteenth note. band() plays it on an audio context.
const A = [[33, 57, 60, 64], [41, 57, 60, 65], [38, 57, 62, 65], [40, 55, 59, 64]], B = [[41, 57, 60, 65], [43, 55, 59, 62], [33, 57, 60, 64], [40, 56, 59, 64]], BOSS = [[33, 57, 60, 64], [34, 58, 62, 65], [33, 57, 60, 64], [32, 56, 59, 62]]; // bass, then the chord
const RUNS = [[1, 2, 3, 4, 3, 2, 3, 2], [1, 3, 2, 4, 1, 3, 2, 4], [4, 3, 2, 1, 2, 3, 4, 3]], TUNE = [[0, 3, 8], [10, 2, 6], [0, 4, 6], [8, 3, 4], [0, 2, 12], [], [0, 1, 6], [8, 2, 8]]; // lead: when, which chord note, how long
export const BOSSY = 4, tempo = (lvl) => lvl === BOSSY ? 122 : 100;
// lvl: 0 menu, 1 quiet street, 2 a crowd, 3 a horde, 4 a boss
export function score(i, lvl) {
  const bar = Math.floor(i / 16), s = i % 16, boss = lvl === BOSSY, song = boss ? BOSS : bar % 16 < 8 ? A : B, c = song[(boss ? bar : bar >> 1) % 4], out = [], add = (k, n, len, v) => out.push({ k, n, len, v }), note = (q) => q === 4 ? c[1] + 12 : c[q];
  if (s === 0 && (boss || bar % 2 === 0)) for (const n of c.slice(1)) add('pad', n, boss ? 16 : 32, lvl ? 1 : 1.6);
  if (lvl || s % 2 === 0) add('arp', note(RUNS[(bar >> 2) % 3][(lvl ? s : s / 2) % 8]) + 12, 1, (s % 4 ? 0.6 : 1) * (lvl ? 1 : 1.6));
  if (!lvl) return out;
  if (lvl > 2 || s % 2 === 0) add(boss ? 'growl' : 'bass', c[0] + (s % 4 === 2 ? 12 : 0), 1, s % 4 ? 1 : 0.7);
  if (s % (lvl > 1 ? 4 : 8) === 0) add('kick', 0, 1, 1);
  if (lvl > 1) { if (s === 4 || s === 12) add('snare', 0, 1, 1); if (lvl > 2 || s % 4 === 2) add('hat', 0, 1, s % 4 === 2 ? 1 : 0.45); if (bar % 8 === 7 && s > 11) add('tom', 50 - (s - 12) * 4, 1, 1); }
  if (boss && (s === 3 || s === 6 || s === 11)) add('tom', 38, 1, 0.8);
  if (lvl === 3) { const [at, q, len] = TUNE[bar % 8]; if (at === s) add('lead', note(q) + 12, len, 1); }
  return out;
}
export function band(ac) {
  const node = (k, set, to) => { const n = ac['create' + k](); for (const p in set) typeof n[p] === 'object' ? n[p].value = set[p] : n[p] = set[p]; if (to) n.connect(to); return n; };
  const out = node('Gain', { gain: 0 }, ac.destination), press = node('DynamicsCompressor', { threshold: -16, ratio: 4 }, out), tone = node('BiquadFilter', { frequency: 16000 }, press), pump = node('Gain', {}, tone); // pump: everything but the drums ducks under the kick
  const echo = node('Delay', { delayTime: 0.45 }, node('Gain', { gain: 0.35 }, pump)); echo.connect(node('Gain', { gain: 0.35 }, echo));
  const pad = node('BiquadFilter', { frequency: 850, Q: 1 }, pump), bass = node('BiquadFilter', { frequency: 620, Q: 5 }, pump), growl = node('BiquadFilter', { frequency: 1300, Q: 4 }, pump), pluck = node('BiquadFilter', { frequency: 2300, Q: 2 }, pump), sing = node('BiquadFilter', { frequency: 2600 }, pump), snap = node('BiquadFilter', { type: 'highpass', frequency: 1400 }, tone), tick = node('BiquadFilter', { type: 'highpass', frequency: 7500 }, tone); pluck.connect(echo); sing.connect(echo);
  const rush = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate), d = rush.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const env = (t, len, v, to, rise = 0.004) => { const q = ac.createGain(); q.gain.setValueAtTime(0.0001, t); q.gain.linearRampToValueAtTime(v, t + rise); q.gain.setValueAtTime(v, t + Math.max(rise, len * 0.4)); q.gain.exponentialRampToValueAtTime(0.0001, t + len); q.connect(to); return q; };
  const osc = (t, len, type, n, to, bend = 0, off = 0) => { const o = ac.createOscillator(), f = 440 * 2 ** ((n - 69) / 12); o.type = type; o.detune.value = off; o.frequency.setValueAtTime(f, t); if (bend) o.frequency.exponentialRampToValueAtTime(f * bend, t + len * 0.5); o.connect(to); o.start(t); o.stop(t + len + 0.02); }, burst = (t, len, v, to) => { const n = ac.createBufferSource(); n.buffer = rush; n.connect(env(t, len, v, to)); n.start(t, Math.random() * 0.2, len + 0.02); };
  const PLAY = {
    pad: (t, n, len, v) => { const q = env(t, len * 1.15, 0.07 * v, pad, len * 0.25); osc(t, len * 1.15, 'sawtooth', n, q, 0, -8); osc(t, len * 1.15, 'sawtooth', n, q, 0, 8); }, arp: (t, n, len, v) => osc(t, 0.2, 'sawtooth', n, env(t, 0.2, 0.07 * v, pluck)), lead: (t, n, len, v) => { const q = env(t, len, 0.055 * v, sing, 0.05); osc(t, len, 'sawtooth', n, q, 0, -9); osc(t, len, 'square', n, q, 0, 9); },
    bass: (t, n, len, v) => osc(t, len * 0.95, 'sawtooth', n, env(t, len * 0.95, 0.17 * v, bass)), growl: (t, n, len, v) => { const q = env(t, len * 0.95, 0.12 * v, growl); osc(t, len, 'sawtooth', n, q, 0, -14); osc(t, len, 'square', n, q, 0, 14); },
    kick: (t) => { osc(t, 0.3, 'sine', 55, env(t, 0.3, 0.38, tone), 0.22); pump.gain.cancelScheduledValues(t); pump.gain.setValueAtTime(0.4, t); pump.gain.linearRampToValueAtTime(1, t + 0.24); }, snare: (t) => { burst(t, 0.2, 0.2, snap); osc(t, 0.12, 'triangle', 55, env(t, 0.12, 0.16, tone), 0.7); }, hat: (t, n, len, v) => burst(t, 0.05, 0.07 * v, tick), tom: (t, n, len, v) => osc(t, 0.26, 'sine', n + 5, env(t, 0.26, 0.28 * v, tone), 0.55),
  };
  let i = 0, at = 0, lvl = 0;
  return { out,
    // Called every frame: writes the next moment ahead of time. It stops by itself when the page is hidden, because frames stop. want: the level asked for. far: behind a wall, for pauses and cards
    run(want, far, until = ac.currentTime + 0.3) {
      tone.frequency.setTargetAtTime(far ? 480 : 16000, ac.currentTime, 0.12); if (at < ac.currentTime) at = ac.currentTime + 0.05;
      while (at < until) { if (want !== lvl && i % (want === BOSSY || !want || !lvl ? 4 : 16) === 0) { if (want === BOSSY || lvl === BOSSY) i = 0; lvl = want; echo.delayTime.setValueAtTime(45 / tempo(lvl), at); } const six = 15 / tempo(lvl); for (const e of score(i, lvl)) PLAY[e.k](at, e.n, e.len * six, e.v); i++; at += six; }
    } };
}
