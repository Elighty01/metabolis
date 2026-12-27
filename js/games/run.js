// Pathway Builder. One molecule must become the next, and the player picks the enzyme that can do it. Endings of names are the clue:
// a kinase moves a phosphate, a dehydrogenase takes hydrogen off. content/enzymes.json says in plain words what every enzyme does and what
// has to happen at every step, so a wrong pick is always answered with what that enzyme really does.
import { h, fill, icon, chem, shuffle, soft, clamp } from '../lib/dom.js';
import { pathways, molecules, molNames, enzymes } from '../lib/content.js';
import { sfx } from '../lib/sfx.js';
import { Stage } from '../three/engine.js';
import { arcade, in3d } from './shell.js';

const SAME = [['Hexokinase', 'Glucokinase or hexokinase'], ['Aldolase', 'Aldolase B'], ['HMG-CoA synthase', 'HMG-CoA synthase (cytosolic)'], ['Methyltransferases', 'Phenylethanolamine N-methyltransferase', 'Methionine synthase']]; // two names that would both be right
const VAGUE = /^(About|Nine|Two |Kinases|Gut|Spontaneous|Deaminase|MRP2)/; // names that only make sense in their own pathway
const FULL = [0, 5, 3, 2], FADE = [0, 16, 13, 10]; // seconds with the full bonus for speed, and seconds until it is gone
export const how = [
  [() => h('span.mini-step', h('i.a'), h('b', '?'), h('i.b')), 'One molecule must become the next. You read what has to happen, for example “put on a phosphate”.'],
  [() => h('span.mini-names', h('b', 'hexo', h('u', 'kinase')), h('b', 'eno', h('u', 'lase')), h('b', 'aldo', h('u', 'lase'))), 'Pick the enzyme that does it. The end of a name is the clue: a <b>kinase</b> moves a phosphate.'],
  ['glycogen', 'Right at the first try gives the most, and speed adds more. After a mistake you may try once more.'],
];
export const options = async () => { const E = await enzymes(); return [{ k: 'p', label: 'Pathway', all: [['', 'Surprise me'], ...E.tracks.map(([id, t]) => [id, t])], v: '' }]; };
/** The round that contains a pathway, for links that name one. */
export const trackOf = async (id) => (await enzymes()).tracks.find((t) => t[0] === id || t[2].includes(id))?.[0] || '';

/** The questions of one round. Everybody with the same dice gets the same ones. */
export function build(E, P, track, lv, rnd) {
  const steps = track[2].flatMap((p) => P[p].steps.map((s, k) => ({ p, k, a: s[0], e: s[1], b: s[2], d: s[3], clue: E.clue[p][k] }))), uniq = (L) => [...new Set(L)], kind = (e) => E.rules.findIndex(([r]) => new RegExp(r, 'i').test(e)), all = uniq(Object.values(P).flatMap((p) => p.steps.map((s) => s[1]))).filter((e) => !VAGUE.test(e));
  return steps.map((q) => {
    const can = (e) => e !== q.e && !SAME.some((g) => g.includes(e) && g.includes(q.e)), near = shuffle(uniq(P[q.p].steps.map((s) => s[1])).filter(can), rnd), rest = shuffle(uniq(steps.map((s) => s.e)).filter((e) => can(e) && !near.includes(e) && !VAGUE.test(e)), rnd), far = shuffle(all.filter((e) => can(e) && !near.includes(e) && !rest.includes(e)), rnd), mine = kind(q.e), pick = [];
    const take = (L, n, ok) => { for (const e of L) { if (pick.length >= n) return; if (!pick.includes(e) && ok(e)) pick.push(e); } };
    if (lv === 1) { const other = (e) => kind(e) !== mine && !pick.some((x) => kind(x) === kind(e)); for (const L of [near, rest, far]) take(L, 2, other); } else if (lv === 2) for (const L of [near, rest, far]) take(L, 2, () => true); else { const twin = (e) => mine >= 0 && kind(e) === mine; take([...near, ...rest, ...far], 2, twin); for (const L of [near, rest, far]) take(L, 3, () => true); }
    return { ...q, rule: E.rules[mine]?.[1] || '', opt: shuffle([q.e, ...pick], rnd) };
  });
}

export function mount(host, room, o, api) {
  let c, E, P, track, Q = [], q, i = -1, stage, act = null, where = '', tries = 0, t0 = 0, open = false, first = 0, run = 0, top = 0, next = 0, missed = [], raf = 0; const st = h('div.gstage'), card = h('div.pq', { 'aria-live': 'polite' }), opt = h('div.popt'), bar = h('i'), fuse = h('div.pbar', bar);
  const nm = (id) => (molNames[id] || id).replace(/ \(.*\)/, ''), low = (n) => (/^[A-Z][a-z]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n), cap1 = (t) => t[0].toUpperCase() + t.slice(1), does = (e) => `<b>${chem(e)}</b> ${chem(E.does[e])}`;
  const show = async (p) => { if (!stage || where === p) return; where = p; act = await stage.show('path', p); if (!act) where = ''; else if (!c.dead) act.start = () => {}; };
  const head = (x) => h('div.pmol', h('b', { html: chem(nm(x.a)) }), icon('next', 20), h('b', { html: chem(low(nm(x.b))) }));
  function ask(x, clue) { q = x; tries = 0; open = true; fill(card, head(x), h('p', clue ? { html: chem(x.clue) } : 'Which enzyme does this?')); fill(opt, x.opt.map((e) => h('button.pen', { type: 'button', 'data-e': e, onclick: (ev) => pick(e, ev.currentTarget) }, h('span', { html: chem(soft(e)) })))); }
  async function step() { clearTimeout(next); i++; if (i >= Q.length) return c.finish(); const x = Q[i]; c.hud.label(`${i + 1} of ${Q.length}`); if (where !== x.p) { fill(opt); fill(card, h('div.pmol', h('b', P[x.p].title)), h('p', P[x.p].place)); await show(x.p); if (c.dead) return; } act?.quiz(x.k, false, c.lv === 1); ask(x, c.lv === 1); fuse.hidden = false; t0 = c.now(); }
  const speed = () => 1 - clamp(((c.now() - t0) / 1000 - FULL[c.lv]) / FADE[c.lv], 0, 1);
  function done(ok, text) {
    open = false; fuse.hidden = true; act?.quiz(q.k, true); c.progress((i + 1) / Q.length); for (const b of opt.children) { b.disabled = true; b.classList.toggle('ok', b.dataset.e === q.e); } const note = (q.d.note || '').split('. ').slice(0, 2).join('. ').replace(/([^.])$/, '$1.'); fill(card, head(q), h('p', { html: text || `${does(q.e)}.` }), note ? h('p.pnote', { html: chem(note) }) : null);
    const b = h('button.btn.go.full.pnext', { type: 'button', onclick: () => { b.disabled = true; step(); } }, i + 1 < Q.length ? 'Next step' : 'See the result'); fill(opt, h('div.pen.ok.solo', h('span', { html: chem(soft(q.e)) })), b); if (ok) { const ms = clamp(2600 + note.length * 40, 3200, 9000); b.style.setProperty('--t', ms / 1000 + 's'); b.classList.add('auto'); next = setTimeout(step, ms); }
  }
  function pick(e, b) {
    if (!open || b.disabled) return; if (e === q.e) { sfx.note(run); const k = tries ? .3 : .7 + .3 * speed(); if (!tries) { first++; run++; top = Math.max(top, run); } c.streak(run); c.add((c.cap / Q.length) * k, b); return done(true); }
    tries++; run = 0; c.streak(0); sfx.bad(); navigator.vibrate?.(60); b.disabled = true; b.classList.add('bad'); if (tries === 1) missed.push(q); if (tries >= 2) return done(false, `It was <b>${chem(q.e)}</b>. It ${chem(E.does[q.e])}.`);
    fill(card, head(q), h('p', { html: `${does(e)}. That is not what we need.` }), h('p.pnote', { html: q.rule && c.lv < 3 ? `Hint: ${chem(q.rule)}` : 'One more try.' }));
  }
  const tick = () => { raf = requestAnimationFrame(tick); if (!open || fuse.hidden) return; const k = tries ? 0 : speed(); bar.style.transform = `scaleX(${k})`; if (c.lv === 3 && !tries && k <= 0) { tries = 2; run = 0; c.streak(0); sfx.bad(); missed.push(q); done(false, `Time is up. It was <b>${chem(q.e)}</b>. It ${chem(E.does[q.e])}.`); } };

  return arcade(host, room, o, api, {
    id: 'run', how, grace: 45,
    async load(x) {
      c = x; fill(c.area, st, fuse, card, opt); [E, P] = await Promise.all([enzymes(), pathways(), molecules()]); if (c.dead) return; const T = E.tracks, easy = ['glycolysis', 'tca', 'gluconeogenesis', 'betaox', 'urea', 'cholesterol'].map((id) => T.find((t) => t[0] === id)), pool = c.lv === 1 ? easy : T, dice = Math.floor(c.rnd() * pool.length); track = T.find((t) => t[0] === o.p) || (c.solo && c.first && !o.daily ? T[0] : pool[dice]); Q = build(E, P, track, c.lv, c.rnd);
      fill(card, h('div.pmol', h('b', track[1])), h('p', P[track[2][0]].about)); fuse.hidden = true; if (in3d()) { stage = new Stage(st); await Promise.race([show(track[2][0]), new Promise((r) => { setTimeout(r, 9000); })]); if (c.dead) return; act?.go?.(0); } else st.remove(); raf = requestAnimationFrame(tick);
    },
    async teach() {
      await show('glycolysis'); const x = { p: 'glycolysis', k: 0, a: 'glucose', b: 'g6p', e: 'Hexokinase', d: P.glycolysis.steps[0][3], clue: E.clue.glycolysis[0], rule: E.rules[0][1], opt: ['Enolase', 'Hexokinase', 'Aldolase'] }; act?.quiz(0, false, true); ask(x, true); open = false; const B = () => [...opt.children].find((b) => b.dataset.e === 'Hexokinase');
      await c.coach({ text: '<b>Glucose</b> comes into the cell and must become <b>glucose 6-phosphate</b>. Here you read what has to happen.', at: () => card, top: true }); let ok = false; const wrong = (e) => c.say(`${does(e)}`, '', 2600); for (const b of opt.children) b.addEventListener('click', () => { if (b.dataset.e === 'Hexokinase') ok = true; else wrong(b.dataset.e); });
      await c.coach({ text: 'Enzymes have telling names. A <b>kinase</b> moves a phosphate. Tap the kinase.', at: B, until: () => ok, top: true }); act?.quiz(0, true); fill(opt, h('div.pen.ok.solo', h('span', 'Hexokinase'))); await c.coach({ text: 'Right. The phosphate is on, and the sugar cannot leave the cell again. Now build the whole pathway.', label: 'Start', top: true }); fill(opt);
    },
    play() { i = -1; missed = []; first = run = top = 0; step(); },
    recap() {
      clearTimeout(next); const n = i < 0 ? 0 : Math.min(i + (open ? 0 : 1), Q.length), notes = missed.slice(0, 6).map((m) => `${cap1(nm(m.a))} to ${low(nm(m.b))}: ${does(m.e)}.${m.rule ? ' ' + m.rule : ''}`); const p = track[2][0]; if (!notes.length) notes.push(P[p].about, `What you get: ${low(P[p].gain)}.`);
      return { line: `${track[1]}: ${first} of ${n} steps right at the first try.`, title: missed.length ? 'Learn these' : 'Worth remembering', notes, lesson: ['#path-' + (missed[0]?.p || p), 'Walk this pathway in 3D'] };
    },
    stop() { clearTimeout(next); cancelAnimationFrame(raf); stage?.release(); },
  });
}
