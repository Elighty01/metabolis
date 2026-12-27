// Short sounds made in code, so there is nothing to download. Off when the learner turns sound off.
import { store } from './store.js';
let ac;
const ctx = () => { if (!store.s.settings.sound) return null; try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; } catch { return null; } };
function tone(f, t = 0, d = .14, { type = 'sine', v = .12, to = f } = {}) { const a = ctx(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), s = a.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + d); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .012); g.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(g).connect(a.destination); o.start(s); o.stop(s + d + .02); }
export const sfx = {
  tap: () => tone(520, 0, .05, { v: .05 }), ok: () => { tone(587, 0, .12); tone(880, .09, .2); }, bad: () => { tone(220, 0, .2, { type: 'triangle', to: 150 }); },
  coin: () => { tone(988, 0, .07, { v: .08 }); tone(1319, .06, .16, { v: .08 }); }, whoosh: () => tone(180, 0, .25, { type: 'triangle', to: 620, v: .06 }),
  hit: () => tone(110, 0, .28, { type: 'sawtooth', to: 45, v: .12 }), tick: () => tone(1200, 0, .03, { v: .04 }), beep: () => tone(740, 0, .1, { v: .08 }), go: () => tone(1175, 0, .3, { v: .1 }),
  /** One step up a scale for every right answer in a row. */
  note: (n) => tone(330 * 2 ** (([0, 2, 4, 7, 9][n % 5] + 12 * (Math.floor(n / 5) % 3)) / 12), 0, .11, { v: .07 }),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .1, .28)), lose: () => [392, 330, 262].forEach((f, i) => tone(f, i * .14, .3, { type: 'triangle' })),
  beat: () => { tone(62, 0, .12, { v: .3, to: 48 }); tone(52, .17, .12, { v: .2, to: 40 }); },
};
