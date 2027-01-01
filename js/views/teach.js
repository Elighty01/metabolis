// What a teacher needs in a room, laid under and over whatever the class is doing: a question for everybody, how they are following,
// quiet, a link to a meeting, the podium, the door, and the list of who was there.
//   in the state of the room:   ask = { i number, r reference (see games/rounds.js), o 1 while open, c [answers per option] }
//                               solo 1 only the teacher is heard   hush counts up: microphones off   mt a meeting link   pod counts up: the podium
//                               out [tags shown out]   in [tags let in, only while the door is closed]
//   each person adds to c:      q the question, v their answer, u how they follow: 1 fine, 2 slower please, 3 lost
import { h, icon, fill, toast, sheet, plural, chem } from '../lib/dom.js';
import { avatar } from '../lib/avatars.js';
import { index, lesson, module, moduleQuestions, molecules, molNames } from '../lib/content.js';
import { draw2d } from '../lib/draw2d.js';
import { inline, markdown, plain } from '../lib/md.js';
import { saveFile, csv } from '../lib/save.js';
import { sfx } from '../lib/sfx.js';
import { store, today } from '../lib/store.js';
import { ownQuestions, resolve, saveOwn } from '../games/rounds.js';
import { num, sid, tally } from '../games/shell.js';
import { callable } from '../net/call.js';

const COL = ['blue', 'magenta', 'amber', 'green'], LET = 'ABCDEF', HOW = [[1, 'I follow', 'following'], [2, 'Slower', 'slower, please'], [3, 'I am lost', 'lost']], FRESH = 180000;
const line = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, ' ').trim().slice(0, n), seed = () => 1 + ((Math.random() * 2e9) | 0);
const PLACES = [['zoom.us', 'Zoom'], ['meet.google.com', 'Google Meet'], ['teams.microsoft.com', 'Teams'], ['teams.live.com', 'Teams'], ['whatsapp.com', 'WhatsApp'], ['meet.jit.si', 'Jitsi']];
/** Reads a link to a meeting. Only https, and nothing that hides a name or a password. */
export function meeting(x) { x = String(x || '').trim(); try { const u = new URL(/^[a-z]+:/i.test(x) ? x : 'https://' + x); if (u.protocol !== 'https:' || !/\.[a-z]{2,}$/i.test(u.hostname) || u.username || u.href.length > 400) return null; return { href: u.href, name: PLACES.find(([d]) => u.hostname === d || u.hostname.endsWith('.' + d))?.[1] || u.hostname }; } catch { return null; } }

export function classLayer(room) {
  const ask = h('section.askp', { hidden: true, 'aria-label': 'Question for the class', 'aria-live': 'polite' }), bar = h('div.classbar', { hidden: true }), met = new Map(), felt = new Map();
  let q = null, shown = 0, ended = 0, dead = false, B = [], count = null, pods = num(room.state.pod, 0, 1e6), busy = false;
  const S = () => room.state, study = () => ['class', 'table'].includes(S().a), calm = () => study() || S().a === 'lobby', voters = () => room.players().filter((p) => !p.host), vote = (p, i) => (p.c.q === i && Number.isInteger(p.c.v) ? p.c.v : null);

  // ---- who was here. Kept by every device, so that the list survives when somebody else takes the lead
  const note = (p) => { if (!p.c.t && p.n === 'Someone') return {}; const k = p.c.t || p.id, m = met.get(k) || { at: Date.now(), an: 0, ok: 0 }; m.n = p.n; m.a = p.a; m.last = Date.now(); m.id = sid(p.id); m.host ||= p.host; met.set(k, m); return m; };

  // ---- the question --------------------------------------------------------------------------------------------
  async function build(ref) { if (ref?.[0] === 'a') return { p: '', o: [...LET.slice(0, num(ref[1], 2, 6, 4))].map(() => ({ t: '' })), poll: true }; return resolve(ref); }
  async function drawAsk() {
    const A = S().ask; if (dead) return; if (!A || !calm()) { q = null; shown = 0; ask.hidden = true; fill(ask); return; }
    if (A.i !== shown) { shown = A.i; ended = 0; q = null; const mine = A.i; const k = await build(A.r).catch(() => null); if (dead || mine !== S().ask?.i) return; if (k?.mol) await molecules(); q = k; if (!q) { ask.hidden = true; return; } paintAsk(); ask.hidden = false; if (!room.isHost) { sfx.beep(); navigator.vibrate?.(60); } }
    if (!q) return; if (!S().ask.o && ended !== shown) { ended = shown; result(); } else if (S().ask.o) progress();
  }
  function paintAsk() {
    const A = S().ask, lead = room.isHost, mine = room.mine.c?.q === A.i ? room.mine.c.v : null, M = q.mol && h('div.sk', { html: '' }); if (M) molecules().then((L) => { M.innerHTML = draw2d(L.get(q.mol), { title: false }); }); count = h('span.muted.small');
    B = q.o.map((o, i) => h('button.big-opt' + (i === mine ? '.sel' : ''), { type: 'button', 'data-c': COL[i % 4], disabled: lead, 'aria-label': q.poll ? LET[i] : null, onclick: () => { if (!S().ask?.o) return; room.join({ q: A.i, v: i }); B.forEach((b, k) => b.classList.toggle('sel', k === i)); sfx.tap(); progress(); } }, h('b', LET[i]), q.poll ? null : q.own ? h('span', o.t) : h('span', { html: inline(o.t, molNames) })));
    fill(ask, h('div.askh', h('b', lead ? 'Your question to the class' : 'A question for you'), count, lead ? h('button.ib.plain', { type: 'button', 'aria-label': 'Close the question', onclick: close }, icon('close', 20)) : null), M, q.poll ? h('p.askq', 'Listen to the question, then choose.') : q.own ? h('p.askq', q.p) : h('div.askq', { html: markdown(q.p, molNames) }), h('div.big-opts' + (q.poll ? '.abcd' : ''), B), h('div.askf', lead ? h('button.btn.go.full', { type: 'button', onclick: reveal }, 'Show the answer') : null));
    if (lead && !q.o.some((o) => o.ok)) ask.querySelector('.askf .btn').textContent = 'Show what they think'; progress();
  }
  const progress = () => { const A = S().ask; if (!A || !q || !count) return; const L = voters(); count.textContent = `${L.filter((p) => vote(p, A.i) != null).length} of ${L.length} answered`; };
  function reveal() {
    const A = S().ask; if (!A?.o || !q) return; const c = q.o.map(() => 0), right = q.o.findIndex((o) => o.ok), rows = []; for (const p of voters()) { const v = vote(p, A.i); if (v == null || c[v] == null) continue; c[v]++; if (right >= 0) rows.push({ id: p.id, n: p.n, a: p.a, s: v === right ? 100 : 0 }); }
    room.setState({ ask: { ...A, o: 0, c } }); if (rows.length) tally(room, rows.sort((a, b) => b.s - a.s), false);
  }
  function result() {
    const A = S().ask, right = q.o.findIndex((o) => o.ok), C = q.o.map((_, i) => num(A.c?.[i], 0, 999)), all = C.reduce((a, b) => a + b, 0), me = room.mine.c?.q === A.i ? room.mine.c.v : null, lead = room.isHost; if (count) count.textContent = `${plural(all, 'answer')}`;
    for (const p of voters()) { const v = vote(p, A.i); if (v != null && right >= 0) { const m = note(p); if (m.q !== A.i) { m.q = A.i; m.an++; if (v === right) m.ok++; } } }
    B.forEach((b, i) => { b.disabled = true; b.classList.toggle('right', i === right); b.classList.toggle('wrong', i === me && right >= 0 && i !== right); b.classList.toggle('dim', right >= 0 && i !== right && i !== me); b.append(h('i.votes', { style: { width: (C[i] / Math.max(1, all)) * 100 + '%' } }), h('small', C[i])); });
    if (!lead && right >= 0 && me != null) { me === right ? sfx.ok() : sfx.bad(); if (A.r[0] === 'q' || A.r[0] === 'p') store.answer(A.r[2], me === right); } else sfx.whoosh();
    fill(ask.querySelector('.askf'), q.x ? h('div.verdict' + (right < 0 || lead || me === right ? '.good' : '.poor'), right >= 0 ? h('h4', lead ? `Answer: ${LET[right]}` : me == null ? `The answer is ${LET[right]}` : me === right ? [icon('check', 20), 'Right'] : [icon('close', 20), 'Not this time']) : null, q.own ? h('p', q.x) : h('div', { html: markdown(q.x, molNames) })) : null, lead ? h('div.row', h('button.btn.go.grow', { type: 'button', onclick: close }, 'Carry on'), h('button.btn', { type: 'button', onclick: () => openAsk() }, 'Ask another')) : h('button.btn.sm', { type: 'button', onclick: () => { ask.hidden = true; } }, 'Hide this'));
  }
  const close = () => room.setState({ ask: null }), put = (r) => { const i = num(S().askn, 0, 1e6) + 1; room.setState({ ask: { i, r, o: 1 }, askn: i }); toast('Everybody sees your question'); };

  /** The teacher writes a question, takes one they kept, or lets the course ask. */
  async function openAsk() {
    const box = h('div'), here = S().a === 'class' && S().g?.k ? String(S().g.k).split('/')[0] : '', s = sheet(box, { label: 'Ask the class' }), go = (r) => { s.close(); put(r); }, own = (x) => go(['x', x, 0, seed()]);
    const main = () => {
      const t = h('textarea.field', { rows: 2, maxLength: 220, placeholder: 'Your question', 'aria-label': 'Your question' }), names = ['The right answer', 'A wrong answer', 'Another one', 'And another'], O = names.map((n) => h('input.field', { type: 'text', maxLength: 90, placeholder: n, 'aria-label': n, autocomplete: 'off' })); let none = false;
      const flip = h('button.tog', { type: 'button', role: 'switch', 'aria-checked': 'false', onclick: () => { none = !none; flip.setAttribute('aria-checked', String(none)); O.forEach((f, i) => { f.placeholder = none ? `Answer ${i + 1}` : names[i]; }); sfx.tap(); } }, h('span', h('b', 'No right answer'), h('small', 'You only want to know what they think')), h('i'));
      const read = () => { const p = line(t.value, 220), L = O.map((f) => line(f.value, 90)).filter(Boolean); if (!p || L.length < 2 || (!none && !O[0].value.trim())) { toast('Write the question and at least two answers'); return null; } if (new Set(L).size < L.length) { toast('Two answers are the same'); return null; } return [p, L.map((x, i) => [x, !none && !i]), '']; }, mine = ownQuestions();
      fill(box, h('h2', 'Ask the class'), h('p.muted.small', { style: { margin: '5px 0 14px' } }, 'Everybody answers on their own phone.'), h('button.btn.full', { type: 'button', onclick: () => go(['a', 4]) }, icon('hand', 20), 'I ask aloud, they choose A to D'), here ? h('button.btn.full', { type: 'button', style: { 'margin-top': '9px' }, onclick: () => bank(here) }, icon('book', 20), `From this module: ${module(here)?.title || ''}`) : null, h('select.field', { 'aria-label': 'Questions from a module', style: { 'margin-top': '9px' }, onchange: (e) => e.target.value && bank(e.target.value) }, h('option', { value: '' }, here ? 'From another module' : 'From a module of the course'), index.modules.map((m) => h('option', { value: m.id }, m.title))),
        h('h3', { style: { margin: '20px 0 9px' } }, 'Write one'), h('div.gform', { style: { gap: '9px' } }, t, O, flip, h('div.row', h('button.btn.go.grow', { type: 'button', onclick: () => { const x = read(); if (x) own(x); } }, 'Ask it now'), h('button.btn', { type: 'button', onclick: () => { const x = read(); if (!x) return; if (none) return toast('Only questions with a right answer can be kept'); saveOwn([x, ...ownQuestions().filter((y) => y[0] !== x[0])]); toast('Kept. Live Quiz can use it too'); main(); } }, 'Keep it'))),
        mine.length ? [h('h3', { style: { margin: '20px 0 4px' } }, 'Your own questions'), h('div.found', mine.map((x) => h('button', { type: 'button', onclick: () => own(x) }, h('span', x[0]))))] : null);
    };
    const bank = async (id) => { fill(box, h('h2', module(id).title), h('p.muted', 'Getting the questions')); let L = []; try { L = (await moduleQuestions(id)).filter((x) => x.type === 'choice'); } catch { /* said below */ } const k = S().g?.k, first = k ? new Set(((await lesson(String(k)).catch(() => null))?.nodes || []).filter((n) => n.t === 'question').map((n) => n.id)) : new Set(); L.sort((a, b) => first.has(b.id) - first.has(a.id)); fill(box, h('div.row', h('button.ib.plain', { type: 'button', 'aria-label': 'Back', onclick: main }, icon('back')), h('h2.grow', module(id).title)), L.length ? h('div.found', L.map((x) => h('button', { type: 'button', onclick: () => go(['q', id, x.id, seed()]) }, h('span', { html: chem(plain(x.prompt).replace(/</g, '&lt;').replace(/\s+/g, ' ').slice(0, 190)) })))) : h('p.muted', 'The questions did not load. Check your connection.')); };
    main();
  }

  // ---- the bar at the bottom -----------------------------------------------------------------------------------
  const mood = () => { const n = [0, 0, 0, 0], now = Date.now(); for (const p of voters()) { const u = num(p.c.u, 0, 3), f = felt.get(p.id); if (!f || f.u !== u) { felt.set(p.id, { u, at: now }); if (f && u > 1 && room.isHost && study()) { sfx.tick(); } } if (u && now - felt.get(p.id).at < FRESH) n[u]++; } return n; };
  function drawBar() {
    if (dead) return; const lead = room.isHost, n = mood(), m = meeting(S().mt), link = m && h('a.btn.sm.go', { href: m.href, target: '_blank', rel: 'noopener noreferrer' }, icon('cam', 18), m.name); bar.hidden = !calm() || (!lead && !study() && !link);
    const k = JSON.stringify([bar.hidden, lead, study(), n, m?.href, room.mine.c?.u, lead && HOW.map(([u]) => n[u])]); if (k === bar.dataset.k) return; bar.dataset.k = k; if (bar.hidden) return;
    if (lead) return void fill(bar, study() ? h('span.mood', { role: 'status' }, n[1] + n[2] + n[3] ? HOW.filter(([u]) => n[u]).map(([u, , t]) => h('span.m' + u, h('b', n[u]), ' ', t)) : h('span.muted', 'No word yet')) : h('span.grow'), link, h('button.btn.sm', { type: 'button', onclick: () => openAsk() }, icon('chat', 18), 'Ask'), h('button.btn.sm', { type: 'button', onclick: tools }, icon('gear', 18), 'Class'));
    fill(bar, study() ? h('div.howgo', { role: 'group', 'aria-label': 'How is it going?' }, HOW.map(([u, t]) => h('button.m' + u, { type: 'button', 'aria-pressed': String(room.mine.c?.u === u), onclick: () => { const on = room.mine.c?.u !== u; room.join({ u: on ? u : null }); sfx.tap(); clearTimeout(bar.t); if (on) bar.t = setTimeout(() => !dead && room.join({ u: null }), FRESH); } }, t))) : h('span.grow'), link);
  }

  // ---- the teacher's tools --------------------------------------------------------------------------------------
  function tools() {
    const talk = !!room.wire?.media && callable(), row = (ic, t, sub, on, now) => h('button.tog', { type: 'button', ...(now == null ? {} : { role: 'switch', 'aria-checked': String(now) }), onclick: () => { sfx.tap(); on(); } }, icon(ic, 24), h('span.grow', h('b', t), h('small', sub)), now == null ? null : h('i')), box = h('div'), s = sheet(h('div', h('h2', { style: { 'margin-bottom': '8px' } }, 'Your class'), box), { label: 'Your class', onclose: () => off() });
    const draw = () => fill(box, talk ? [row('mic', 'Only I speak', 'The class hears you, and whoever you give the floor', () => room.setState({ solo: S().solo ? null : 1 }), !!S().solo), row('micoff', 'Everybody quiet', 'Turns all microphones off once', () => { room.setState({ hush: num(S().hush, 0, 1e6) + 1 }); toast('All microphones go off'); })] : null,
      row('link', 'Zoom or Google Meet', S().mt ? `Everybody has a button for ${meeting(S().mt)?.name || 'it'}` : 'For a very big class, or a network that blocks calls', () => { s.close(); askLink(); }), row('home', 'Close the door', 'Nobody new can come in', () => { room.setState({ in: S().in ? null : room.players().map((p) => p.c.t).filter(Boolean) }); }, !!S().in),
      row('trophy', 'Show the podium', 'The best three, on every phone at once', () => { if (!Object.keys(S().t || {}).length) return toast('Nobody has points yet. Ask a question or play a round first'); s.close(); room.setState({ pod: num(S().pod, 0, 1e6) + 1 }); }), row('save', 'Save the class list', 'Names, times, points and answers, for a spreadsheet', list)); const off = room.onState(draw); draw();
  }
  function askLink() { const f = h('input.field', { type: 'url', inputMode: 'url', placeholder: 'https://meet.google.com/', 'aria-label': 'Link to the meeting', value: S().mt || '' }), s = sheet(h('div.gform', h('h2', 'Zoom or Google Meet'), h('p.muted', { style: { margin: 0 } }, 'Start the meeting there and copy its link. Everybody in the room then gets a button that opens it.'), f, h('button.btn.go.full', { type: 'button', onclick: () => { const m = meeting(f.value); if (!m) return toast('That is not a link to a meeting'); room.setState({ mt: m.href }); s.close(); toast(`Everybody can open ${m.name} now`); } }, 'Show it to everybody'), S().mt ? h('button.btn.full', { type: 'button', onclick: () => { room.setState({ mt: null }); s.close(); } }, 'Take it away') : null), { label: 'Meeting link' }); }
  function list() {
    const t = (x) => new Date(x).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), pts = (m) => num(S().t?.[m.id]?.[0], 0, 1e6), L = [...met.values()].sort((a, b) => a.n.localeCompare(b.n)); saveFile(`Metabolis class ${today()}.csv`, csv([['Name', 'Came at', 'Last seen', 'Points', 'Right answers', 'Questions answered', 'Role'], ...L.map((m) => [m.n, t(m.at), t(m.last), pts(m), m.ok, m.an, m.host ? 'Led the room' : ''])]), 'text/csv'); toast(`${plural(L.length, 'person', 'people')} on the list`);
  }
  /** Shows somebody out. They cannot come back into this room with the same device. */
  function showOut(p) { const s = sheet(h('div', h('h2', `Show ${p.n} out?`), h('p', { style: { margin: '10px 0 18px' } }, 'They leave at once and cannot come back into this room.'), h('div.row', h('button.btn', { type: 'button', onclick: () => s.close() }, 'Let them stay'), h('button.btn', { type: 'button', style: { background: 'var(--bad)', color: 'var(--paper)' }, onclick: () => { s.close(); if (p.c.t) room.setState({ out: [...(S().out || []).slice(-20), p.c.t] }); toast(`${p.n} is out`); } }, 'Show them out'))), { label: 'Show out' }); }

  // ---- the podium, on every phone at the same moment ------------------------------------------------------------
  function podium() {
    const me = sid(room.me), L = Object.entries(S().t || {}).filter(([, v]) => Array.isArray(v)).map(([id, [p, , n, a]]) => ({ me: id === me, p: num(p, 0, 1e6), n: line(n, 24) || 'Someone', a: num(a, 0, 99) })).filter((x) => x.p).sort((a, b) => b.p - a.p); if (!L.length) return; const top = L.slice(0, 3), my = L.findIndex((x) => x.me); sfx.win(); navigator.vibrate?.([30, 40, 30, 40, 60]);
    const rain = h('div.confetti', { 'aria-hidden': 'true' }, Array.from({ length: 36 }, (_, i) => h('i', { style: { left: (i * 37) % 100 + '%', background: ['#ff7f9c', '#ffc23d', '#8dffc4', '#78b0ff', '#c3a8ff'][i % 5], 'animation-delay': ((i * 53) % 160) / 100 + 's' } }))); setTimeout(() => rain.remove(), 5200);
    sheet(h('div.podwrap', rain, h('h2', 'The podium'), h('div.podium', [1, 0, 2].map((i) => (top[i] ? h('div.p' + (i + 1), avatar(top[i].a, i ? 58 : 76), h('b', top[i].me ? 'You' : top[i].n), h('span', top[i].p), h('em', i + 1)) : h('div')))), my > 2 ? h('p', `You are number ${my + 1} of ${L.length}, with ${L[my].p} points.`) : null, h('p.muted', 'Well played, everybody.')), { label: 'The podium' });
  }

  const look = () => { if (dead) return; room.players().forEach(note); drawAsk(); drawBar(); progress(); }, onState = () => { const p = num(S().pod, 0, 1e6); if (p !== pods) { const up = p > pods; pods = p; if (up) podium(); } look(); };
  const offs = [room.onState(onState), room.onPeers(look), room.onHost(() => { bar.dataset.k = ''; if (q) { shown = 0; } look(); })], clock = setInterval(drawBar, 15000); look();
  return { ask, bar, showOut, openAsk, met, destroy() { dead = true; clearInterval(clock); clearTimeout(bar.t); offs.forEach((f) => f()); } };
}
