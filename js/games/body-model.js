// The body behind Glucose Keeper, with no drawing in it, so that it can be tested on its own (tools/validate.mjs does).
// Time is in minutes, fuel moves in grams per minute, and 2.7 g of glucose changes the blood by about 1 mmol/L.
import { clamp } from '../lib/dom.js';
const G2 = 2.7, bell = (x, tau) => (x <= 0 ? 0 : (x / tau) * Math.exp(1 - x / tau));

export const EVENTS = {
  breakfast: { t: 60, name: 'Breakfast: akara and pap', kind: 'meal', g: 55, tau: 34 }, football: { t: 210, name: 'Football match', kind: 'sport', len: 70 }, lunch: { t: 420, name: 'Lunch: eba and egusi', kind: 'meal', g: 85, tau: 40 },
  exam: { t: 570, name: 'Surprise exam', kind: 'stress', len: 60 }, soda: { t: 690, name: 'A bottle of soft drink', kind: 'meal', g: 38, tau: 13 }, dinner: { t: 810, name: 'Dinner: jollof rice', kind: 'meal', g: 80, tau: 38 },
  night: { t: 990, name: 'Sleep. No food until morning', kind: 'night', len: 420 }, fever: { t: 1140, name: 'Fever in the night', kind: 'stress', len: 90 },
};
export const ORGANS = {
  pancreas: { name: 'Pancreas', set: [[-1, 'Glucagon'], [0, 'Rest'], [1, 'Insulin']], tip: 'You send orders. Insulin tells everyone to store. Glucagon tells the liver to give.' },
  liver: { name: 'Liver', set: [[1, 'Release'], [0, 'Rest'], [-1, 'Store']], tip: 'You bank glucose as glycogen and pay it back. You need glucagon to release and insulin to store.' },
  muscle: { name: 'Muscle', set: [[0, 'Shut'], [1, 'Open the doors']], tip: 'Open your GLUT4 doors when there is insulin, or when you are working hard.' },
  fat: { name: 'Fat tissue', set: [[1, 'Burn fat'], [0, 'Rest'], [-1, 'Store']], tip: 'Between meals release fatty acids, so that glucose is left for the brain. After meals, store.' },
};
export const START = 360; // the day starts at 06:00
export function fresh() { return { t: 0, G: 4.9, I: .06, C: .16, L: 55, M: 60, F: .3, K: .1, B: 100, W: 100, in: 0, n: 0, out: {} }; }
/** What is happening at minute t. */
export function now(t) { let meal = 0, sport = 0, stress = 0, night = 0, fast = 1; for (const e of Object.values(EVENTS)) { const x = t - e.t; if (e.kind === 'meal') { meal += (e.g / (e.tau * Math.E)) * bell(x, e.tau); if (x > 0 && x < 150) fast = 0; } else if (x >= 0 && x < e.len) { if (e.kind === 'sport') sport = 1; if (e.kind === 'stress') stress = 1; if (e.kind === 'night') night = 1; } } return { meal, sport, stress, night, fast }; }
/** Moves the body on by dt minutes. u holds what each organ was told to do, each from -1 to 1. */
export function step(s, u, dt) {
  const e = now(s.t), pan = clamp(u.pancreas || 0, -1, 1), liv = clamp(u.liver || 0, -1, 1), mus = clamp(u.muscle || 0, 0, 1), fat = clamp(u.fat || 0, -1, 1);
  s.I += ((Math.max(0, pan) * (e.stress ? .7 : 1) + .04) - s.I) * Math.min(1, dt / 9); s.C += ((Math.max(0, -pan) + (pan > 0 ? .04 : .13) + e.stress * .15) - s.C) * Math.min(1, dt / 7); s.F += ((fat > 0 ? fat * (1 - .8 * s.I) : fat < 0 ? 0 : .22 * (1 - s.I)) - s.F) * Math.min(1, dt / 14);
  const f = {}; f.gut = e.meal; f.brain = .083 * clamp(s.G / 4, .25, 1) * (1 - .45 * clamp(s.K / 3, 0, 1)); f.rest = .045 + e.stress * .012;
  f.give = liv > 0 ? liv * (.03 + .62 * s.C) * (s.L > 1 ? 1 : .3 + .3 * s.F) : e.stress * .1; f.bank = liv < 0 ? -liv * (.04 + .72 * s.I) * clamp((110 - s.L) / 25, 0, 1) * clamp((s.G - 3.5) / 2, 0, 1) : 0; if (s.L <= 0 && f.give > .2) f.give = .2;
  const need = e.sport ? .55 : .02; f.muscle = mus * (.015 + .5 * s.I * clamp((150 - s.M) / 40, .15, 1) + (e.sport ? .16 : 0)) * clamp((s.G - 2.6) / 2.4, 0, 1.6); f.fat = fat < 0 ? -fat * .22 * s.I * clamp((s.G - 4) / 2, 0, 1) : 0; f.urine = Math.max(0, s.G - 10) * .035; f.burn = s.F;
  s.L = clamp(s.L + (f.bank - (s.L > 1 ? f.give : 0)) * dt, 0, 110); const fatHelp = s.F * (e.sport ? .2 : .02), pay = Math.min(need - Math.min(need, fatHelp), f.muscle + (s.M > 0 ? .5 : 0)); s.M = clamp(s.M + (f.muscle - pay) * dt, 0, 150); s.K = clamp(s.K + (.012 * s.F * s.C * (1.2 - s.I) - .004 * s.K) * dt * 3, .05, 5);
  s.G = clamp(s.G + ((f.gut + f.give - f.brain - f.rest - f.bank - f.muscle - f.fat - f.urine) / G2) * dt, 1.2, 25);
  const starve = s.G < 3 ? (3 - s.G) * 1.1 : 0; s.B = clamp(s.B + (starve ? -starve * dt : .12 * dt), 0, 100); s.W = clamp(s.W + (need > pay + fatHelp + .02 ? -.5 : .1) * dt, 0, 100); s.n += dt; if (s.G >= 4 && s.G <= 7.8) s.in += dt; s.t += dt; s.out = f; s.e = e; return s;
}
/** A trainee who runs an organ nobody has taken: sensible, but slow and a little clumsy. */
export function trainee(organ, s, mem, slow = 1) {
  mem.t = (mem.t || 0) - 1; if (mem.t > 0) return mem.u ?? 0; mem.t = 3 + slow * (2 + Math.random() * 5); const G = s.G + (Math.random() - .5) * .7 * slow, e = s.e || now(s.t); let u = 0;
  if (organ === 'pancreas') u = G > 6.3 ? 1 : G < 4.7 ? -1 : 0; if (organ === 'liver') u = s.C > .4 && G < 6 ? 1 : s.I > .3 && G > 5 ? -1 : 0; if (organ === 'muscle') u = (s.I > .3 && G > 5) || (e.sport && G > 4.4) ? 1 : 0; if (organ === 'fat') u = s.I > .3 ? -1 : e.fast || e.sport ? 1 : 0; return (mem.u = u);
}
export const stars = (p) => (p >= 85 ? 3 : p >= 70 ? 2 : p >= 50 ? 1 : 0);
