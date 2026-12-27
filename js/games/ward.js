// Ward Round. Three patients. Every test costs points, a wrong diagnosis costs more, and a book says what each disease looks like, so the
// round can be solved by comparing results with the book. In a room everybody has the same patients and works alone.
import { h, fill, icon, chem, shuffle } from '../lib/dom.js';
import { cases } from '../lib/content.js';
import { sfx } from '../lib/sfx.js';
import { Stage } from '../three/engine.js';
import { arcade, in3d } from './shell.js';

const N = 3, UNIT = [0, .05, .06, .09], WRONG = .35, LEAST = .1; // what one unit of test and one wrong diagnosis cost, as a part of what a patient is worth
export const how = [
  [() => h('span.mini-bed', icon('steth', 46)), 'Read what happened to the patient. The first clues are in the story.'],
  [() => h('span.mini-two', h('b', 'Sugar ', h('u', '−10')), h('b', 'Scan ', h('u', '−30'))), 'Order tests. Each one <b>costs points</b>, so ask only for what helps you.'],
  [() => h('span.mini-two', h('b.b', 'Name the disease')), 'Compare the results with the book, then name the disease. A wrong name costs a lot.'],
];
export const options = async () => [];
/** What a patient is still worth. */
export const worth = (V, lv, units, wrong) => Math.max(V * LEAST, V * (1 - units * UNIT[lv] - wrong * WRONG));

export function mount(host, room, o, api) {
  let c, Q = [], q, i = -1, stage, act = null, done = [], units = 0, wrong = [], view = 'tests', open = false, solved = 0, log = [], cheap = 0, hook = null; const st = h('div.gstage'), body = h('div.wbody'), foot = h('div.wfoot');
  const V = () => c.cap / N, now = () => worth(V(), c.lv, units, wrong.length), low = (n) => (/^[A-Z][a-z]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n), cost = (t) => Math.round(V() * t[1] * UNIT[c.lv]);
  const results = (fresh) => (done.length ? h('ul.wres', done.map((k, n) => h('li' + (q.tests[k][3] ? '.tell' : '') + (fresh && n === done.length - 1 ? '.new' : ''), h('b', q.tests[k][0]), h('span', { html: chem(q.tests[k][2]) })))) : null);
  const worthTag = () => h('span.wtag', { 'aria-live': 'polite' }, h('b', Math.round(now())), ' points');
  const about = () => [h('div.whead', h('h2', q.title), worthTag()), h('p.wwho', q.who), h('p', { html: chem(q.story) })];
  function tests(fresh) {
    view = 'tests'; const left = q.tests.map((t, k) => [t, k]).filter(([, k]) => !done.includes(k));
    fill(body, about(), results(fresh), h('h3', done.length ? 'Another test?' : 'Which test first?'), h('div.wtests', left.map(([t, k]) => h('button', { type: 'button', 'data-k': k, onclick: (e) => order(k, e.currentTarget) }, h('span', t[0]), h('small', '−' + cost(t))))));
    fill(foot, h('button.btn.go.big.full', { type: 'button', disabled: !done.length, onclick: () => { sfx.tap(); name(); } }, done.length ? 'Name the disease' : 'Order at least one test')); if (fresh) body.querySelector('.wres')?.lastChild?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function order(k, b) { if (!open || done.includes(k)) return; const was = now(); done.push(k); units += q.tests[k][1]; const t = q.tests[k]; t[3] ? sfx.coin() : sfx.tick(); if (t[3]) act?.focusOn?.(q.organs.join(',')); float(b, now() - was); tests(true); hook?.('test', k); }
  const float = (b, d) => { const r = b.getBoundingClientRect(), g = c.root.getBoundingClientRect(), n = h('span.plus.minus', '−' + Math.round(-d)); n.style.left = r.left - g.left + r.width / 2 + 'px'; n.style.top = r.top - g.top + 'px'; c.root.append(n); setTimeout(() => n.remove(), 950); };
  function name() {
    view = 'name'; fill(body, h('div.whead', h('h2', 'What does the patient have?'), worthTag()), h('p.wwho', q.who), h('p', { html: chem(q.story) }), results(), h('div.wdx', q.opt.map((d) => h('button' + (wrong.includes(d.i) ? '.bad' : ''), { type: 'button', disabled: wrong.includes(d.i), 'data-i': d.i, onclick: () => pick(d) }, h('b', d.t), c.lv < 3 || hook || wrong.includes(d.i) ? h('span', { html: chem(d.book) }) : null))));
    fill(foot, h('button.btn.big.full', { type: 'button', onclick: () => { sfx.tap(); tests(); } }, icon('back', 20), 'Order another test')); body.scrollTo({ top: 0 }); body.querySelector('.wdx').scrollIntoView({ block: 'nearest' });
  }
  function pick(d) {
    if (!open || wrong.includes(d.i)) return; if (d.i === 0) { const p = now(); solved++; c.add(p, [innerWidth / 2, innerHeight / 2]); if (units <= 2 && !wrong.length) cheap++; hook?.('dx', 0); if (!hook) over(true, p); return; }
    wrong.push(d.i); sfx.bad(); navigator.vibrate?.(80); hook?.('dx', d.i); if (wrong.length >= 2) return over(false, 0); c.say(`Not ${low(d.t)}. Compare again`, 'bad', 2400); name();
  }
  function over(ok, p) {
    open = false; c.say(''); log.push({ q, ok }); c.progress((i + 1) / N); ok ? sfx.win() : sfx.lose(); act?.focusOn?.(q.organs.join(',')); const key = q.tests.filter((t) => t[3]).map((t) => low(t[0]));
    fill(body, h('p.wok' + (ok ? '' : '.no'), icon(ok ? 'check' : 'bulb', 24), ok ? `Right. ${Math.round(p)} points` : 'It was this one'), h('h2', q.dx[0]), h('p', { html: chem(q.why) }), h('p', h('b', 'What to do: '), h('span', { html: chem(q.act) })), h('p.wwho', `The ${key.length > 1 ? 'tests that decide' : 'test that decides'}: ${key.length > 1 ? key.slice(0, -1).join(', ') + ' and ' + key[key.length - 1] : key[0]}.`)); fill(foot, h('button.btn.go.big.full', { type: 'button', onclick: (e) => { e.currentTarget.disabled = true; step(); } }, i + 1 < N ? 'Next patient' : 'See the result')); body.scrollTo({ top: 0 });
  }
  function put(x) { q = x; done = []; units = 0; wrong = []; open = true; act?.seen?.(); if (act) { stage.clearLabels(); act.B?.show?.(null); stage.view({ box: [2.1, 2.7], at: [0, 5.6, 0], dir: [.1, .06, 1] }, i > 0 ? .8 : 0); } tests(); body.scrollTo({ top: 0 }); }
  const step = () => { i++; if (i >= N) return c.finish(); c.hud.label(`Patient ${i + 1} of ${N}`); put(Q[i]); };
  /** The names to choose from: three for students, else five, in an order that is the same for everyone. */
  const opts = (k, n, rnd) => shuffle([0, ...shuffle([1, 2, 3, 4], rnd).slice(0, n - 1)], rnd).map((x) => ({ i: x, t: k.dx[x], book: k.book[x] }));

  return arcade(host, room, o, api, {
    id: 'ward', how, grace: 90,
    async load(x) {
      c = x; fill(c.area, st, body, foot); const C = await cases(); if (c.dead) return; const n = c.lv === 1 ? 3 : 5, all = C.filter((k) => !k.nogame), L = shuffle(all.filter((k) => k.id !== 'dka' || !(o.daily || (c.first && c.solo))), c.rnd); Q = L.slice(0, N).map((k) => ({ ...k, opt: opts(k, n, c.rnd) })); hook = null; c.demo = all.find((k) => k.id === 'dka'); fill(body, h('h2', 'The ward is waiting'), h('p', 'Three patients came in this morning.'));
      if (in3d()) { stage = new Stage(st); await Promise.race([stage.show('body').then((a) => { act = a; if (a) { a.start = () => {}; a.pick = () => {}; stage.clearLabels(); stage.view({ box: [2.1, 2.7], at: [0, 5.6, 0], dir: [.1, .06, 1] }, 0); } }), new Promise((r) => { setTimeout(r, 9000); })]); } else st.remove();
    },
    async teach() {
      let got = -1, dx = -1; hook = (k, v) => { if (k === 'test') got = v; else dx = v; }; const D = c.demo; put({ ...D, opt: [2, 0, 4].map((x) => ({ i: x, t: D.dx[x], book: D.book[x] })) }); const T = (n) => body.querySelector(`[data-k="${D.tests.findIndex((t) => t[0] === n)}"]`), up = (e) => { e?.scrollIntoView({ block: 'center' }); return e; };
      await c.coach({ text: 'A girl of 16: thirst, weight loss, sweet breath. Every test costs points, so begin with the one that tells most. Order <b>blood glucose</b>.', at: () => T('Blood glucose'), until: () => got >= 0, top: true }); await c.coach({ text: 'The answer is above, with the normal range. She is worth fewer points now, but you know more. Order <b>blood ketones</b> too.', at: () => T('Blood ketones'), until: () => done.length > 1, top: true });
      await c.coach({ text: 'High sugar and high ketones. That is enough. <b>Name the disease</b>.', at: () => foot.firstChild, until: () => view === 'name', top: true }); await c.coach({ text: 'Under each name the book says what it looks like. Which one fits both results?', at: () => up(body.querySelector('[data-i="0"]')) && null, until: () => dx === 0, top: true });
      await c.coach({ text: `Yes, <b>ketoacidosis</b>. No insulin, so the liver turns fat into acid ketones. ${c.lv === 3 ? 'At this level you get the names only, without the book. ' : ''}Three patients are waiting for you.`, label: 'Start', top: true }); hook = null; open = false; solved = 0; cheap = 0; fill(body); fill(foot);
    },
    play() { hook = null; i = -1; solved = cheap = 0; log = []; step(); },
    recap() { const miss = log.filter((x) => !x.ok), notes = (miss.length ? miss : log).map(({ q: k }) => `<b>${k.dx[0]}.</b> ${k.why}`); return { line: `${solved} of ${N} patients solved${cheap ? `, ${cheap} of them with hardly any tests` : ''}.`, title: miss.length ? 'Read these again' : 'Your patients', notes, lesson: log.length ? ['#l-' + (miss[0] || log[0]).q.lesson.replace('/', '-'), `Read the lesson on ${low((miss[0] || log[0]).q.dx[0]).replace(/ \(.*\)/, '')}`] : ['#play', 'All games'] }; },
    stop() { stage?.release(); },
  });
}
