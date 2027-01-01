// Face-off: two people, one phone flat on the table between them. The same question on both sides, and the first right answer takes the point.
import { h, icon, fill, shuffle, chem, esc } from '../lib/dom.js';
import { index, moduleQuestions, molecules, pathwayQuestions, pathways, words } from '../lib/content.js';
import { draw2d } from '../lib/draw2d.js';
import { inline, markdown, plain } from '../lib/md.js';
import { sfx } from '../lib/sfx.js';
import { store } from '../lib/store.js';

const TO = 5, KINDS = [['all', 'Everything'], ['mol', 'Molecules'], ['enz', 'Enzymes'], ['word', 'Words'], ['q', 'Short questions']]; let kind = 'all';
/** Cards: { q html, pic svg, right html, opts [html], ask a word for the middle bar } */
async function deck() {
  const on = (k) => kind === 'all' || kind === k, many = kind === 'all' ? 14 : 60, out = [];
  if (on('mol')) { const L = [...(await molecules()).values()].filter((m) => m.d && m.h > 3 && m.h < 32 && index.mols[m.id]); for (const m of shuffle(L).slice(0, many)) { const near = shuffle(L.filter((x) => x.g === m.g && x.id !== m.id).sort((a, b) => Math.abs(a.h - m.h) - Math.abs(b.h - m.h)).slice(0, 6)), o = [m, ...near].slice(0, 4); if (o.length === 4) out.push({ pic: draw2d(m, { title: false }), right: chem(esc(m.n)), opts: o.map((x) => chem(esc(x.n))), ask: 'Which molecule is it?' }); } }
  if (on('enz')) { const P = await pathways(); for (const q of shuffle(await pathwayQuestions(Math.random, shuffle(Object.keys(P)).slice(0, kind === 'all' ? 5 : 19))).filter((x) => x.id.endsWith(':e') && x.options.length === 4).slice(0, many)) out.push({ q: inline(q.prompt.replace(/^\*\*.*?\*\* /, '')), right: inline(q.options.find((o) => o.ok).text), opts: q.options.map((o) => inline(o.text)), ask: 'Which enzyme does it?' }); }
  if (on('word')) { const W = Object.values(await words()); for (const w of shuffle(W.filter((x) => x[1].length < 170 && !x[1].toLowerCase().includes(x[0].toLowerCase().slice(0, 6)))).slice(0, many)) out.push({ q: chem(esc(w[1])), right: chem(esc(w[0])), opts: [w, ...shuffle(W.filter((x) => x !== w)).slice(0, 3)].map((x) => chem(esc(x[0]))), ask: 'Which word is it?' }); }
  if (on('q')) for (const L of await Promise.all(shuffle(index.modules).slice(0, 10).map((m) => moduleQuestions(m.id)))) for (const q of L) if (q.type === 'choice' && q.options.length > 2 && plain(q.prompt).length < 130 && q.options.every((o) => plain(o.text).length < 46) && !/\n\n|\$\$/.test(q.prompt)) out.push({ q: markdown(q.prompt), right: inline(q.options.find((o) => o.ok).text), opts: q.options.slice(0, 4).map((o) => inline(o.text)), ask: '' });
  return shuffle(kind === 'all' ? out.filter((c, i) => c.ask || i % 2) : out).filter((c) => new Set(c.opts).size === c.opts.length && c.opts.includes(c.right));
}

export async function faceView() {
  let off = null; const body = h('div.wrap.narrow.gpage'), seg = h('div.seg', { role: 'group', 'aria-label': 'What to play with' }, KINDS.map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(k === kind), onclick: (e) => { kind = k; [...seg.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); sfx.tap(); } }, t)));
  fill(body, h('p.goal', `Put the phone flat on the table and sit across from each other. The same question appears on both sides. The first right answer takes the point, and ${TO} points win.`), h('p.muted', 'A wrong answer locks your side until the next question, so read before you tap.'), h('h2', { style: { margin: '22px 0 0' } }, 'Play with'), seg, h('div.gbtn', h('button.btn.go.big.full', { type: 'button', onclick: () => { off = match(() => { off = null; }); } }, icon('play', 20), 'Put the phone down and start')));
  return { el: h('div', h('header.mhead.ghead', h('a.ib', { href: '#play', 'aria-label': 'All games' }, icon('back')), h('img', { src: 'assets/img/room.webp', alt: '' }), h('div.wrap.narrow.t', h('h1', 'Face-off'))), body), title: 'Face-off', tab: 'play', destroy() { off?.(); } };
}

function match(back) {
  const H = [h('section.half.far', { 'aria-label': 'First player' }), h('section.half', { 'aria-label': 'Second player' })], mid = h('div.midbar'), root = h('div.facing', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Face-off, two players', tabIndex: -1 }, H[0], mid, H[1]), behind = ['app', 'nav'].map((i) => document.getElementById(i)).filter(Boolean);
  let Q = [], i = -1, sc = [0, 0], lock = [false, false], live = false, ready = [false, false], t = 0, over = false;
  const quit = () => { if (over) return; over = true; clearTimeout(t); removeEventListener('keydown', keys); root.remove(); document.body.classList.remove('locked'); behind.forEach((e) => { e.inert = false; }); back(); };
  const bar = () => fill(mid, h('button.ib.plain', { type: 'button', 'aria-label': 'Leave the game', onclick: quit }, icon('close')), h('span', live ? Q[i].ask : ''), live ? h('button.btn.sm.glass', { type: 'button', onclick: () => point(-1) }, 'Skip') : h('span'));
  const wait = () => { H.forEach((e, p) => { e.className = 'half' + (p ? '' : '.far').replace('.', ' '); fill(e, h('div.hwait', h('h2', ready[p] ? 'Ready' : 'Your side'), ready[p] ? h('p', 'Waiting for the other side.') : h('button.btn.go.big', { type: 'button', onclick: () => { ready[p] = true; sfx.tap(); ready[0] && ready[1] ? begin() : wait(); } }, 'I am ready'))); }); bar(); };
  const begin = async () => { sc = [0, 0]; i = -1; H.forEach((e) => fill(e, h('div.hwait', h('p', 'Shuffling')))); try { Q = await deck(); } catch { Q = []; } if (over) return; if (!Q.length) return H.forEach((e) => fill(e, h('div.hwait', h('p', 'The questions did not load. Check your connection.')))); sfx.go(); next(); };
  const next = () => { if (over) return; i = (i + 1) % Q.length; Q[i].use = shuffle(Q[i].opts); lock = [false, false]; live = true; draw(); };
  /** who: null while the question is open, the side that won it, or -1 for nobody. */
  const draw = (who = null) => { const q = Q[i]; H.forEach((e, p) => { e.classList.toggle('shut', live && lock[p]); e.classList.toggle('won', who === p);
    fill(e, h('div.hsc', h('b', sc[p]), h('span', { role: 'status' }, live ? (lock[p] ? 'Not that one. Wait for the next' : '') : who === p ? 'Your point' : who === -1 ? 'Nobody’s point' : 'Too slow'), h('small', `first to ${TO}`)), q.pic ? h('div.hpic', { html: q.pic }) : h('div.hask', { html: q.q }), h('div.ho', q.use.map((o, k) => h('button' + (!live && o === q.right ? '.ok' : ''), { type: 'button', disabled: !live || lock[p], onpointerdown: (ev) => { ev.preventDefault(); tap(p, k); }, onclick: () => tap(p, k) }, h('span', { html: o }))))); }); bar(); };
  const tap = (p, k) => { if (!live || lock[p] || k >= Q[i].use.length) return; if (Q[i].use[k] === Q[i].right) return point(p); lock[p] = true; sfx.bad(); lock[0] && lock[1] ? point(-1) : draw(); };
  const point = (p) => { if (!live) return; live = false; if (p >= 0) { sc[p]++; sfx.ok(); } draw(p); t = setTimeout(p >= 0 && sc[p] >= TO ? () => win(p) : next, p < 0 ? 2600 : 1700); };
  const win = (p) => { if (over) return; sfx.win(); store.award(15, 'face-off'); ready = [false, false]; H.forEach((e, k) => { e.classList.remove('won', 'shut'); fill(e, h('div.hwait', h('h2', k === p ? 'You win' : 'So close'), h('p', `${sc[k]} to ${sc[1 - k]}`), h('div.row', { style: { 'justify-content': 'center' } }, h('button.btn.go', { type: 'button', onclick: wait }, 'Rematch'), h('button.btn.glass', { type: 'button', onclick: quit }, 'Stop')))); }); };
  // on a computer the two sit side by side: A S D F on the left, H J K L on the right
  const keys = (e) => { const l = 'asdf'.indexOf(e.key.toLowerCase()), r = 'hjkl'.indexOf(e.key.toLowerCase()); if (e.key === 'Escape') quit(); else if (e.repeat) return; else if (l >= 0) tap(0, l); else if (r >= 0) tap(1, r); };
  addEventListener('keydown', keys); document.body.append(root); document.body.classList.add('locked'); behind.forEach((e) => { e.inert = true; }); root.focus({ preventScroll: true }); wait(); return quit;
}
