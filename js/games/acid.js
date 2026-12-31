// Acid or Base? Blood is a balance: CO2 is the acid on the left, bicarbonate the base on the right. For each patient two taps: which way does
// the balance tip, and which side is to blame. The blood gases come from the same equations as the lab in the course (lib/abg.js).
import { h, fill, icon, chem, clamp } from '../lib/dom.js';
import { makeCase, pH, KINDS } from '../lib/abg.js';
import { sfx } from '../lib/sfx.js';
import { Stage } from '../three/engine.js';
import { arcade, in3d } from './shell.js';

const N = 10, FADE = [0, 14, 12, 9], WELL = ['Blood donor, feels fine', 'Check-up before a small operation', 'Footballer, routine test', 'New nurse, first day at work'];
const WHY = { // in plain words, for each kind of case
  mag: ['HCO3- is too low: an acid has used it up.', 'The lungs help by blowing off CO2.'], man: ['HCO3- is too low: it has been lost or watered down.', 'The lungs help by blowing off CO2.'], mk: ['HCO3- is too high.', 'The lungs help a little by keeping CO2.'], raa: ['CO2 is too high: the breathing is too weak.', ''], rac: ['CO2 has been too high for a long time.', 'The kidneys help by keeping HCO3-.'], rka: ['CO2 is too low: the breathing is too fast.', ''], rkc: ['CO2 has been too low for days.', 'The kidneys help by letting HCO3- go.'],
};
const HELPED = /deep breathing|since childhood/; // stories in which the other side is already answering, so not for level 1
const PURE = { ma: [14, 18, 35, 39], mk: [32, 38, 40, 45], ra: [23, 26, 56, 74], rk: [22, 24, 25, 31] }; // level 1, HCO3- and CO2 from and to: one side stays normal, and the pH stays one that patients have
/** One patient. Level 1: only one side is wrong. Level 2: the other side answers. Level 3: some are healthy. */
export function patient(lv, rnd) {
  const r = (a, b) => a + (b - a) * rnd();
  if (lv === 3 && rnd() < .22) { for (;;) { const h0 = Math.round(r(23, 26)), c = Math.round(r(37, 43)), p = pH(h0, c); if (p > 7.365 && p < 7.435) return { kind: 'ok', type: 'ok', story: WELL[(rnd() * WELL.length) | 0], ph: p, hco3: h0, pco2: c }; } }
  for (;;) { const q = makeCase(rnd); if (lv === 1) { if (q.type === 'rac' || q.type === 'rkc' || HELPED.test(q.story)) continue; const [h0, h1, c0, c1] = PURE[q.kind]; q.hco3 = Math.round(r(h0, h1)); q.pco2 = Math.round(r(c0, c1)); q.ph = pH(q.hco3, q.pco2); } if (q.ph < 7.33 || q.ph > 7.47) return q; }
}
export const how = [
  [() => h('span', { html: '<svg viewBox="0 0 96 84" width="96" height="84"><g stroke-linecap="round"><path d="M48 24v50M34 76h28" stroke="#dfeeea" stroke-width="5"/><path d="M16 34L80 16" stroke="#ffc23d" stroke-width="5"/></g><path d="M4 48a12 10 0 0 0 24 0z" fill="#ff6f8d"/><path d="M68 30a12 10 0 0 0 24 0z" fill="#5f9dff"/></svg>' }), 'Your blood is a balance. CO2 is an <b>acid</b>, HCO3- is a <b>base</b>. The needle shows the pH.'],
  [() => h('span.mini-two', h('b.a', 'Too acid'), h('b.b', 'Too alkaline')), 'First tap: which way does it tip? Normal pH is 7.35 to 7.45.'],
  [() => h('span.mini-two', h('b', 'Lungs'), h('b', 'Metabolism')), 'Second tap: who is to blame? The <b>lungs</b> rule over CO2. The <b>metabolism</b> rules over HCO3-.'],
];
export const options = async () => [];

export function mount(host, room, o, api) {
  let c, Q = [], q, i = -1, stage, act = null, ph1 = '', open = '', t0 = 0, next = 0, raf = 0, right = 0, half = 0, run = 0, missed = []; const st = h('div.gstage', { 'data-c': 'blue' }), card = h('div.acard', { 'aria-live': 'polite' }), pad = h('div.apad'), bar = h('i'), fuse = h('div.pbar', bar);
  const speed = () => 1 - clamp(((c.now() - t0) / 1000 - 2.5) / FADE[c.lv], 0, 1);
  // a number with its healthy range in green
  const gauge = (name, v, lo, hi, a, b, digits = 0) => { const X = (n) => clamp(((n - a) / (b - a)) * 100, 1, 99), off = v < lo ? 'too low' : v > hi ? 'too high' : 'normal'; return h('div.ag' + (off === 'normal' ? '' : '.off'), h('span', { html: chem(name) }), h('b', v.toFixed(digits)), c.lv < 3 ? h('div', { role: 'img', 'aria-label': off }, h('i', { style: { left: X(lo) + '%', width: X(hi) - X(lo) + '%' } }), h('em', { style: { left: X(v) + '%' } })) : h('small', `normal ${lo} to ${hi}`), c.lv === 1 ? h('small', off) : null); };
  const nums = (x) => h('div.ags' + (c.lv === 3 ? '.bare' : ''), gauge('pH', x.ph, 7.35, 7.45, 6.95, 7.75, 2), gauge('CO2', x.pco2, 35, 45, 10, 86), gauge('HCO3-', x.hco3, 22, 26, 2, 46));
  const btn = (cls, t, s, f) => h('button.abtn' + cls, { type: 'button', onclick: (e) => f(e.currentTarget) }, h('b', t), s ? h('small', { html: chem(s) }) : null);
  function first() { open = 'tilt'; t0 = c.now(); fuse.hidden = false; fill(card, h('p.story', q.story), nums(q), h('p.aq', 'Is this blood…')); fill(pad, btn('.a', 'Too acid', 'pH under 7.35', (b) => tilt('a', b)), c.lv === 3 ? btn('.n', 'Normal', '', (b) => tilt('n', b)) : null, btn('.b', 'Too alkaline', 'pH over 7.45', (b) => tilt('k', b))); pad.className = 'apad' + (c.lv === 3 ? ' three' : ''); }
  async function step() { clearTimeout(next); i++; if (i >= Q.length) return c.finish(); q = Q[i]; ph1 = ''; c.hud.label(`${i + 1} of ${Q.length}`); c.lv === 3 ? act?.set() : act?.set(q.ph, q.pco2, q.hco3); first(); }
  const truth = () => (q.kind === 'ok' ? 'n' : q.kind[1]), gain = (part, b) => { c.add((c.cap / Q.length) * part * (.7 + .3 * speed()), b); };
  function tilt(k, b) {
    if (open !== 'tilt') return; const ok = k === truth(); ph1 = ok ? 'ok' : 'no'; if (c.lv === 3) act?.set(q.ph, q.pco2, q.hco3); if (ok) { sfx.note(run); gain(q.kind === 'ok' ? 1 : .4, b); } else { sfx.bad(); navigator.vibrate?.(60); }
    if (q.kind === 'ok') return done(ok, ok ? '' : `The pH is ${q.ph.toFixed(2)}.`); open = 'who'; t0 = c.now(); const acid = truth() === 'a'; fill(card, h('p.story', q.story), nums(q), h('p.aq' + (ok ? '.yes' : '.not'), ok ? `Yes, too ${acid ? 'acid' : 'alkaline'}. Who is to blame?` : `No: a pH of ${q.ph.toFixed(2)} is too ${acid ? 'acid' : 'alkaline'}. Who is to blame?`)); fill(pad, btn('.l', 'The lungs', 'the CO2 side is wrong', (x) => who('r', x)), btn('.m', 'The metabolism', 'the HCO3- side is wrong', (x) => who('m', x))); pad.className = 'apad';
  }
  function who(k, b) { if (open !== 'who') return; const ok = k === q.kind[0]; if (ok) { sfx.note(run + 1); gain(.6, b); } else { sfx.bad(); navigator.vibrate?.(60); } done(ok, ''); }
  function done(ok, lead) {
    open = ''; fuse.hidden = true; const all = ok && ph1 === 'ok'; if (all) { right++; run++; } else { run = 0; missed.push(q); if (ok || ph1 === 'ok') half++; } c.streak(run); c.progress((i + 1) / Q.length); const W = WHY[q.type], both = q.kind !== 'ok' && (q.pco2 < 35 || q.pco2 > 45) && (q.hco3 < 22 || q.hco3 > 26), acid = truth() === 'a', hint = both ? (q.kind[0] === 'm' ? `The CO2 cannot be guilty: ${q.pco2 < 35 ? 'low CO2 makes blood alkaline' : 'high CO2 makes blood acid'}, not ${acid ? 'acid' : 'alkaline'}.` : `The HCO3- cannot be guilty: ${q.hco3 > 26 ? 'more base makes blood alkaline' : 'less base makes blood acid'}, not ${acid ? 'acid' : 'alkaline'}.`) : '';
    const text = q.kind === 'ok' ? `${lead} All three numbers are normal.` : `${W[0]}${both && ok ? ' ' + W[1] : ''}${!ok && hint ? ' ' + hint : ''}`; fill(card, h('p.story', q.story), nums(q), h('p.adx' + (all ? '.yes' : ''), icon(ok ? 'check' : 'bulb', 22), h('b', q.kind === 'ok' ? 'Healthy blood' : KINDS[q.kind])), h('p.awhy', { html: chem(text.trim()) }));
    const n = h('button.btn.go.full.pnext', { type: 'button', onclick: () => { n.disabled = true; step(); } }, i + 1 < Q.length ? 'Next patient' : 'See the result'); fill(pad, n); pad.className = 'apad one'; if (ok) { const ms = clamp(1900 + text.length * 40, 2800, 8000); n.style.setProperty('--t', ms / 1000 + 's'); n.classList.add('auto'); next = setTimeout(step, ms); }
  }
  const tick = () => { raf = requestAnimationFrame(tick); if (open) bar.style.transform = `scaleX(${speed()})`; };

  return arcade(host, room, o, api, {
    id: 'acid', how, grace: 45,
    async load(x) { c = x; Q = []; for (const seen = new Set(); Q.length < N;) { const p = patient(c.lv, c.rnd); if (seen.has(p.story) && seen.size < 14) continue; seen.add(p.story); Q.push(p); } fill(c.area, st, fuse, card, pad); fuse.hidden = true; fill(card, h('p.story', ['', 'Caught early: only one side of the balance has changed', 'The healthy side now tries to help', 'Emergency room: be quick'][c.lv])); if (in3d()) { stage = new Stage(st); await Promise.race([stage.show('scale').then((a) => { act = a; }), new Promise((r) => { setTimeout(r, 9000); })]); if (c.dead) return; } else st.remove(); raf = requestAnimationFrame(tick); },
    async teach() {
      q = { story: 'Ada holds her breath', kind: 'ra', type: 'raa', ph: 7.2, pco2: 66, hco3: 25 }; act?.set(); fill(card, h('p.story', 'Healthy blood'), nums({ ph: 7.4, pco2: 40, hco3: 24 })); fill(pad); await c.coach({ text: 'This is healthy blood. <b>CO2</b>, an acid, and <b>HCO3-</b>, a base, keep the balance. All three numbers are normal.', at: () => card, top: true });
      act?.set(7.2, 66, 25); let ok = false; const wait = (k) => () => { if (k) ok = true; else c.say('Look at the needle', '', 1500); }; fill(card, h('p.story', q.story), nums(q), h('p.aq', 'Is this blood…')); fill(pad, btn('.a', 'Too acid', 'pH under 7.35', wait(true)), btn('.b', 'Too alkaline', 'pH over 7.45', wait(false))); await c.coach({ text: 'Ada holds her breath. CO2 cannot leave, and the acid side gets heavy. Which way does the balance tip?', at: () => pad.firstChild, until: () => ok, top: true });
      ok = false; fill(card, h('p.story', q.story), nums(q), h('p.aq.yes', 'Yes, too acid. Who is to blame?')); fill(pad, btn('.l', 'The lungs', 'the CO2 side is wrong', wait(true)), btn('.m', 'The metabolism', 'the HCO3- side is wrong', () => c.say('HCO3- is normal. Look at the other number', '', 1900))); await c.coach({ text: 'CO2 is too high, HCO3- is normal. CO2 belongs to the <b>lungs</b>.', at: () => pad.firstChild, until: () => ok, top: true });
      await c.coach({ text: 'That is a <b>respiratory acidosis</b>. Respiratory means the lungs, metabolic means everything else. Ten patients are waiting.', label: 'Start', top: true }); act?.set();
    },
    play() { i = -1; right = half = run = 0; missed = []; step(); },
    recap() { clearTimeout(next); const kinds = [...new Set(missed.map((m) => m.type))].slice(0, 4), notes = kinds.map((k) => { const m = missed.find((x) => x.type === k); return k === 'ok' ? 'If all three numbers are normal, leave the patient in peace.' : `<b>${KINDS[m.kind]}.</b> ${m.story}: ${WHY[k].join(' ').trim()}`; }); if (!notes.length) notes.push('The trick for every blood gas: look at the pH first. Then ask which number pushes in the same direction. That one is to blame, the other only helps.'); else if (c.lv > 1) notes.push('When both numbers are wrong: the one that pushes the same way as the pH is to blame. The other is only helping.'); return { line: `${right} of ${N} patients solved${half ? `, ${half} half right` : ''}.`, title: missed.length ? 'Look at these again' : 'Worth remembering', notes, lesson: ['#l-water-3', 'Read the lesson: blood gases'] }; },
    stop() { clearTimeout(next); cancelAnimationFrame(raf); stage?.release(); },
  });
}
