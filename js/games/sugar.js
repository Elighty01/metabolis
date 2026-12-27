// The blood sugar behind Glucose Keeper, with no drawing in it, so that it can be tested on its own (tools/validate.mjs does).
// Time runs in seconds of play. A whole day takes DAY seconds. Sugar is in mmol/L.
import { clamp, rng } from '../lib/dom.js';

export const DAY = 84, GREEN = [4, 7.8], FAINT = 2.8, SPILL = 10; // below FAINT the brain gives up. Above SPILL the kidneys cannot hold the sugar
/** ins: how strongly insulin works. lag: how slowly it comes and goes. inject: doses in place of a button to hold. */
export const PATIENTS = [null, { ins: 1, lag: 1 }, { ins: .52, lag: 1.9, base: .16 }, { ins: 1, lag: 1, inject: true, base: .12 }];
const FOOD = {
  bread: ['Bread and tea', 'bread', 4.6, 5.5], pap: ['Pap and akara', 'cup', 5.2, 6], eba: ['Eba and egusi', 'cassava', 6.4, 7.5], rice: ['Jollof rice', 'plate', 6.8, 7], beans: ['Beans', 'plate', 3.6, 11], soda: ['Bottle of soft drink', 'cup', 5.6, 2.6], cake: ['Birthday cake', 'sugar', 5.8, 4],
};
/** One day, the same for everyone who has the same seed. */
export function day(seed) {
  const r = rng(seed), pick = (...a) => a[Math.floor(r() * a.length)], E = [], at = (t, x) => E.push({ t: t + (r() - .5) * 2, ...x }), eat = (t, k) => { const [name, pic, rise, len] = FOOD[k]; at(t, { kind: 'meal', name, pic, rise, len, food: k }); };
  eat(5, pick('bread', 'pap')); at(17, pick({ kind: 'sport', name: 'Football', pic: 'muscle', len: 7 }, { kind: 'sport', name: 'Dancing', pic: 'muscle', len: 7 })); eat(28, pick('eba', 'rice', 'beans')); at(40, pick({ kind: 'stress', name: 'Surprise exam', pic: 'brain', len: 7 }, { kind: 'stress', name: 'Fever', pic: 'flame', len: 7 })); eat(50, pick('soda', 'cake')); eat(60, pick('rice', 'beans', 'eba')); at(71, { kind: 'night', name: 'Sleep', pic: 'moon', len: 30 });
  return E;
}
export const fresh = () => ({ t: 0, G: 5.4, I: 0, C: 0, doses: [], eats: [], good: 0, pts: 0, faints: 0, hold: 0, low: 5.4, high: 5.4, lost: {} });
const bell = (x, len) => (x <= 0 || x >= len ? 0 : (Math.sin((x / len) * Math.PI) ** 1.3 * 1.62) / len); // one unit, spread over len seconds
/** How sugar moves at time t without anybody doing anything. */
export function flow(E, t) { let meal = 0, sport = 0, stress = 0, night = 0; for (const e of E) { const x = t - e.t; if (e.kind === 'meal') meal += e.rise * bell(x, e.len); else if (x >= 0 && x < e.len) { if (e.kind === 'sport') sport = 1; if (e.kind === 'stress') stress = 1; if (e.kind === 'night') night = 1; } } return { meal, sport, stress, night }; }
/** How close to the middle of the green: 1 in the middle, 0 outside. */
export const calm = (G) => (G < GREEN[0] || G > GREEN[1] ? 0 : 1 - Math.abs(G - 5.7) / 2.1);
/** Moves on by dt seconds. u: { ins, glu } are 1 while a button is held. When several people share one body they are the part of the crew that holds. */
export function step(s, E, P, u, dt) {
  const f = flow(E, s.t); s.f = f; if (s.hold > 0) { s.hold -= dt; return s; } // after a faint the world stands still for a moment
  if (P.inject) { let a = 0; for (const d of s.doses) { const x = s.t - d; a += x < 0 ? 0 : (x / 2.4) * Math.exp(1 - x / 2.4) * .62; } s.I = Math.min(1.6, a); s.doses = s.doses.filter((d) => s.t - d < 16); let g = 0; for (const d of s.eats) g += bell(s.t - d, 2.6); s.snack = g * 2.1; s.eats = s.eats.filter((d) => s.t - d < 3); s.C = 0; }
  else { s.I += (+(u.ins || 0) - s.I) * Math.min(1, dt / ((u.ins ? .38 : .75) * P.lag)); s.C += (+(u.glu || 0) - s.C) * Math.min(1, dt / (u.glu ? .35 : .7)); s.snack = 0; }
  const use = .13 + (f.night ? .03 : 0) - (P.base || 0), d = f.meal + s.snack + (f.stress ? .3 : 0) - use - (f.sport ? .62 : 0) * clamp((s.G - 2) / 2, 0, 1) - s.I * P.ins * (f.stress ? .75 : 1) * 1.55 * clamp((s.G - 1.8) / 3.4, .12, 1.45) + s.C * .95 - Math.max(0, s.G - SPILL) * .09;
  s.v = d; s.G = clamp(s.G + d * dt, 1.5, 22); s.t += dt; s.low = Math.min(s.low, s.G); s.high = Math.max(s.high, s.G); const c = calm(s.G); if (c > 0) { s.good += dt; s.pts += (.62 + .38 * c) * dt; } else { const e = blame(E, s.t, s.G); if (e) s.lost[e.name] = (s.lost[e.name] || 0) + dt; }
  if (s.G <= FAINT) { s.faints++; s.G = 4.6; s.hold = 1.6; s.I = 0; s.C = 0; s.doses = []; s.fell = true; } return s;
}
/** Which event has to do with a loss at time t: the last one that began. */
export function blame(E, t, G) { let b = null; for (const e of E) if (e.t <= t && t - e.t < e.len + 9 && (!b || e.t > b.t) && (G > 7.8 ? e.kind !== 'sport' : true)) b = e; return b; }
export const hour = (t) => { const m = Math.floor((360 + (t / DAY) * 1440) % 1440); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m / 10) % 6)}0`; };
