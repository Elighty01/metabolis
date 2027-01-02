// Live Quiz: the same question for everybody at the same moment. The leader's device picks the questions and says when time is up.
// The room state only carries a reference to the question, because every device has the same question bank.
//   g.q = { i, n, ph: 'q' | 'a' | 'over', ref, cnt: [votes per option] }      each player shares x = { i question number, c choice }
import { h, icon, rng, shuffle, toast, fill, chem, clamp, esc } from '../lib/dom.js';
import { markdown, inline, plain } from '../lib/md.js';
import { index, moduleQuestions, pathwayQuestions, molecules, molNames } from '../lib/content.js';
import { cap } from '../lib/caps.js';
import { draw2d } from '../lib/draw2d.js';
import { store } from '../lib/store.js';
import { sfx } from '../lib/sfx.js';
import { Stage } from '../three/engine.js';
import { arcade, in3d, byLead, num } from './shell.js';

const COL = ['blue', 'magenta', 'amber', 'green'], SHAPE = ['A', 'B', 'C', 'D', 'E', 'F'], N = 10, SECS = [0, 40, 25, 15];
export const how = [
  [() => h('span.mini-q', '?'), 'Ten questions. In a room everybody sees the same one at the same moment.'],
  [() => h('span.mini-abcd', ['A', 'B', 'C', 'D'].map((l, i) => h('b', { 'data-c': COL[i] }, l))), 'Tap your answer. A right one gives points, and a quick one gives more.'],
  ['brain', 'Then you read why. Questions you miss come back in your review cards.'],
];
export const options = async (kind) => [
  { k: 'm', label: 'Questions from', all: [['all', 'The whole course'], ['done', 'Lessons I have finished'], ...index.courses.map((c) => ['c:' + c.id, c.title]), ...index.modules.map((m) => [m.id, 'Module: ' + m.title]), ['own', 'My own questions']], v: 'all' },
  ...(kind === 'room' ? [{ k: 'lead', label: 'You are', all: [['', 'Playing too'], ['1', 'The tutor']], v: '' }] : [])];

// ---- a tutor's own questions, kept in this browser --------------------------------------------------------------
const KEY = 'metabolis:own'; export const ownQuestions = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }, saveOwn = (Q) => { try { localStorage.setItem(KEY, JSON.stringify(Q.slice(0, 200))); } catch { /* no storage here */ } };
const parseOwn = (t) => t.split(/\n\s*\n/).map((b) => { const L = b.split('\n').map((x) => x.trim()).filter(Boolean), p = L.shift(), o = L.filter((x) => /^[*+-]/.test(x)).map((x) => [x.replace(/^[*+-]\s*/, '').slice(0, 110), /^[*+]/.test(x)]), e = L.filter((x) => /^\?/.test(x)).map((x) => x.slice(1).trim()).join(' ').slice(0, 260); return p && o.length >= 2 && o.length <= 5 && o.filter((x) => x[1]).length === 1 ? [p.slice(0, 260), o, e] : null; }).filter(Boolean);
const showOwn = (Q) => Q.map(([p, o, e]) => [p, ...o.map(([t, r]) => (r ? '* ' : '- ') + t), e && '? ' + e].filter(Boolean).join('\n')).join('\n\n');
/** The editor a tutor uses before starting. Claude can draft, the tutor checks. */
export function ownEditor() {
  const f = h('textarea.field', { rows: 9, 'aria-label': 'Your questions', placeholder: 'Which vitamin does transketolase need?\n* Thiamine\n- Riboflavin\n- Niacin\n- Biotin\n? Wernicke patients need it before glucose.', value: showOwn(ownQuestions()) }), n = h('p.muted.small'), count = () => { const q = parseOwn(f.value); n.textContent = f.value.trim() ? `${q.length} ready to use.` : 'One question per block. Star the right answer, dash the wrong ones, and start the explanation with a question mark.'; saveOwn(q); return q; }; f.addEventListener('input', count); count();
  const topic = h('input.field', { type: 'text', maxLength: 120, placeholder: 'Topic, such as urea cycle defects', 'aria-label': 'Topic for new questions' }), ask = h('button.btn', { type: 'button', onclick: async () => { const say = await cap('sample'), t = topic.value.trim(); if (!say || !t) return topic.focus(); ask.disabled = true; ask.textContent = 'Writing'; try { const r = await say.json(`Write 5 single-best-answer questions for medical students on: ${t}. Undergraduate medical biochemistry. British spelling. Each stem under 200 characters, at most one short patient story in two of them. Four options each, under 60 characters, similar in length, exactly one right. One-sentence explanation. Reply with JSON only: [{"q":"","right":"","wrong":["","",""],"why":""}]`, { cache: false }); const add = (Array.isArray(r) ? r : []).filter((x) => x && typeof x.q === 'string' && typeof x.right === 'string' && Array.isArray(x.wrong)).map((x) => [x.q, [[x.right, true], ...x.wrong.slice(0, 3).map((w) => [String(w), false])], String(x.why || '')]); f.value = [f.value.trim(), showOwn(add)].filter(Boolean).join('\n\n'); count(); toast(add.length ? 'Check them before you play' : 'Nothing came back. Try again'); } catch (e) { toast(e?.code === 'rate_limited' ? 'Try again in a minute' : 'Claude is not available here'); } ask.disabled = false; ask.textContent = 'Draft with Claude'; } }, 'Draft with Claude'), ai = h('div.row.asks', { hidden: true }, topic, ask); cap('sample').then((s) => { ai.hidden = !s; });
  return h('div.own', f, n, ai);
}

/** Turns a reference into a question every device builds the same way. */
export async function resolve(ref) {
  const [k, a, b, seed] = ref, r = rng(num(seed, 1, 4e9, 1)), M = await molecules();
  if (k === 'm') { const ids = [a, ...(Array.isArray(b) ? b : [])].filter((i) => M.has(i)); if (!M.has(a)) return null; return { mol: a, p: 'Which molecule is this?', o: shuffle(ids.map((i, j) => ({ t: molNames[i], ok: !j })), r), x: `**${molNames[a]}.** ${M.get(a).w}` }; }
  if (k === 'x') return { own: true, p: String(a?.[0] || ''), o: shuffle((a?.[1] || []).slice(0, 5).map((o) => ({ t: String(o[0]), ok: !!o[1] })), r), x: String(a?.[2] || '') };
  const list = k === 'p' ? await pathwayQuestions(rng(num(seed, 1, 4e9, 1)), [a]) : await moduleQuestions(a), q = list.find((x) => x.id === b); if (!q) return null; return { p: q.prompt, o: k === 'p' ? q.options.map((o) => ({ t: o.text, ok: o.ok })) : shuffle(q.options.map((o) => ({ t: o.text, ok: o.ok })), r), x: q.explain };
}
/** The questions of a round. The same seed gives the same ones, so that a friend can be challenged to this very round. */
async function pickRefs(o, n) {
  const r = o.seed ? rng(o.seed) : Math.random, seed = () => 1 + ((r() * 2e9) | 0); if (o.m === 'own') { const q = shuffle(ownQuestions(), r); if (q.length) return q.slice(0, n).map((x) => ['x', x, 0, seed()]); }
  const done = new Set(Object.keys(store.s.lessons).map((k) => k.split('/')[0])); let mods = o.m?.startsWith('c:') ? index.courses.find((c) => 'c:' + c.id === o.m)?.modules.map((m) => m.id) : o.m === 'done' ? [...done] : o.m?.startsWith('l:') ? o.m.slice(2).split('.').filter((id) => index.modules.some((m) => m.id === id)) : index.modules.some((m) => m.id === o.m) ? [o.m] : null; if (!mods?.length) mods = index.modules.map((m) => m.id);
  const use = shuffle(mods, r).slice(0, 8), banks = await Promise.all(use.map(moduleQuestions)), pool = banks.flatMap((L, i) => L.filter((q) => q.type === 'choice').map((q) => ['q', use[i], q.id, seed()])), M = await molecules(), keys = mods.flatMap((m) => index.modules.find((x) => x.id === m).lessons.map((_, i) => `${m}/${i + 1}`)), paths = [...new Set(keys.flatMap((k) => (index.paths[k] || []).map((p) => p[0])))];
  const pq = paths.length ? shuffle(await pathwayQuestions(r, shuffle(paths, r).slice(0, 3)), r).slice(0, Math.ceil(n * .3)).map((q) => ['p', q.id.split(':')[1], q.id, seed()]) : [], mine = [...M.values()].filter((m) => (index.mols[m.id] || []).some((k) => keys.includes(k)) && m.h > 3), mq = shuffle(mine, r).slice(0, Math.max(1, Math.round(n * .2))).map((m) => ['m', m.id, shuffle([...M.values()].filter((x) => x.g === m.g && x.id !== m.id), r).slice(0, 3).map((x) => x.id), seed()]);
  return shuffle([...mq, ...pq, ...shuffle(pool, r).slice(0, Math.max(n - mq.length - pq.length, 0))], r).slice(0, n);
}

export function mount(host, room, o, api) {
  let c, q = null, cur = -1, shown = '', picked = null, ms = 0, refs = null, stage = null, t0 = 0, busy = false, over = false, going = false, lead = 0, raf = 0, B = [], votes, foot, right = 0, run = 0, missed = [], M; const body = h('div.wrap.narrow'), bar = h('i'), fuse = h('div.pbar', { hidden: true }, bar), box = h('div.qbox', body);
  const D = () => SECS[c.lv], G = () => room.state.g || {}, Q = () => G().q, setQ = (x) => room.setState({ g: { ...G(), q: x } }), tutor = () => !!o.lead && room.isHost && !c.solo, crew = () => room.players().filter((p) => !(o.lead && p.host)), pickOf = (p, i) => { const x = p.me ? { i: cur, c: picked } : p.P?.x; return x?.i === i && Number.isInteger(x.c) ? x.c : null; };
  // ---- the leader's side
  const next = async () => { if (busy || over) return; busy = true; const x = Q(), i = (x?.i ?? -1) + 1; refs ??= await pickRefs(o, N); busy = false; if (c.dead) return; const n = x?.n || refs.length; if (i >= n || !refs[i]) return setQ({ ...x, ph: 'over' }); t0 = c.now(); setQ({ i, n, ph: 'q', ref: refs[i] }); };
  const reveal = async () => { const x = Q(); if (!room.isHost || x?.ph !== 'q' || busy) return; busy = true; const k = await resolve(x.ref); busy = false; if (c.dead) return; const cnt = (k?.o || []).map(() => 0); for (const p of crew()) { const v = pickOf(p, x.i); if (v != null && cnt[v] != null) cnt[v]++; } setQ({ ...x, ph: 'a', cnt }); };
  const beat = () => { if (c.dead || !going) return; if (!room.isHost) { t0 = 0; return; } const x = Q(); if (!x) return next(); if (x.ph !== 'q') return; t0 ||= c.now(); const L = crew(); if (c.now() - t0 > D() * 1000 + 700 || (L.length && L.every((p) => pickOf(p, x.i) != null))) reveal(); };
  // ---- everybody's side
  async function draw() {
    const x = Q(); if (!x || c.dead || !going) return; if (x.ph === 'over') { if (!over) { over = true; fuse.hidden = true; c.finish(); } return; }
    if (x.i !== cur) { cur = x.i; picked = null; q = null; const mine = x.i, k = await resolve(x.ref); if (c.dead || mine !== cur) return; q = k || { p: 'This question could not be loaded.', o: [{ t: 'Go on', ok: true }], x: '' }; ms = c.now(); show(Q()); sfx.whoosh(); box.scrollTo({ top: 0 }); }
    if (Q().ph === 'a' && q && shown !== 'a' + cur) answer(Q()); else tally();
  }
  function show(x) {
    shown = 'q' + x.i; c.hud.label(`${x.i + 1} of ${x.n}`); fuse.hidden = false; const pr = q.own ? h('div.p', h('p', q.p)) : h('div.p', { html: markdown(q.p, molNames) }), st = q.mol ? (in3d() ? h('div.rstage.sm', { 'data-c': 'magenta' }) : h('div.sk', { html: draw2d(M.get(q.mol), { title: false }) })) : null; votes = h('p.muted.qvotes'); foot = h('div'); stage?.release(); stage = null;
    B = q.o.map((a, i) => h('button.big-opt', { type: 'button', 'data-c': COL[i % 4], disabled: tutor(), onclick: () => { if (picked != null || Q().ph !== 'q') return; picked = i; ms = c.now() - ms; B.forEach((b, k) => { b.disabled = true; b.classList.toggle('sel', k === i); }); sfx.tap(); if (c.solo) reveal(); else { c.share({ i: x.i, c: i }, true); tally(); } } }, h('b', SHAPE[i]), q.own ? h('span', a.t) : h('span', { html: inline(a.t, molNames) })));
    fill(body, st || '', h('div.ask', pr), h('div.big-opts', B), votes, foot); if (st && in3d()) { stage = new Stage(st); stage.show('viewer', q.mol); } tally(); if (tutor()) foot.append(h('button.btn.full', { type: 'button', onclick: reveal }, 'Show the answer now'));
  }
  const tally = () => { const x = Q(); if (!votes || c.solo || x?.ph !== 'q') return; const L = crew(); votes.textContent = `${picked != null ? 'Locked in. ' : ''}${L.filter((p) => pickOf(p, x.i) != null).length} of ${L.length} have answered`; };
  function answer(x) {
    shown = 'a' + x.i; fuse.hidden = true; const k = q.o.findIndex((a) => a.ok), ok = picked === k, all = (x.cnt || []).reduce((a, b) => a + num(b, 0, 999), 0), many = !c.solo && crew().length > 1; votes.textContent = many && all ? `${num(x.cnt?.[k], 0, 999)} of ${crew().length} got it right` : ''; c.progress((x.i + 1) / x.n);
    B.forEach((b, i) => { b.disabled = true; b.classList.toggle('right', i === k); b.classList.toggle('wrong', i === picked && i !== k); b.classList.toggle('dim', i !== k && i !== picked); if (many) b.append(h('i.votes', { style: { width: (num(x.cnt?.[i], 0, 99) / Math.max(1, all)) * 100 + '%' } }), h('small', num(x.cnt?.[i], 0, 999))); });
    if (!tutor()) { if (ok) { right++; run++; sfx.note(run); c.add((c.cap / x.n) * (.7 + .3 * clamp(1 - (ms / 1000 - 3) / (D() - 5), 0, 1)), B[k]); } else { run = 0; sfx.bad(); missed.push(q); } c.streak(run); if (!q.own && !q.mol) store.answer(x.ref[2], ok); }
    fill(foot, h('div.verdict' + (tutor() || ok ? '.good' : '.poor'), h('h4', tutor() ? `Answer: ${SHAPE[k]}` : ok ? [icon('check', 20), 'Right'] : [icon('close', 20), picked == null ? 'Time is up' : 'Not this time']), q.own ? h('p', q.x) : h('div', { html: markdown(q.x || '', molNames) })), byLead(room, () => h('button.btn.go.big.full', { type: 'button', onclick: next }, x.i + 1 >= x.n ? 'See the result' : 'Next question', icon('next', 20)), () => h('p.muted', { style: { 'text-align': 'center' } }, 'The next question is on its way.'))); foot.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  const tick = () => { raf = requestAnimationFrame(tick); if (fuse.hidden || picked != null) return; const left = 1 - (c.now() - ms) / (D() * 1000); bar.style.transform = `scaleX(${clamp(left, 0, 1)})`; fuse.classList.toggle('low', left < .3); };

  return arcade(host, room, o, api, {
    id: 'rounds', how, grace: 25, free: o.m === 'own',
    async load(x) { c = x; c.watch = tutor(); fill(c.area, fuse, box); fill(body, h('div.ask', h('p', 'Ten questions are being picked.'))); M = await molecules(); if (room.isHost) refs = await pickRefs(o, N); if (c.dead) return; c.on(room.onState(draw)); c.on(room.onPeers(tally)); lead = setInterval(beat, 200); raf = requestAnimationFrame(tick); },
    play() { going = true; right = run = 0; missed = []; draw(); beat(); },
    recap() { stage?.release(); stage = null; const notes = missed.slice(0, 5).map((m) => { const say = (s) => ({ html: chem(esc((m.own ? String(s || '') : plain(String(s || ''))).split('\n')[0])) }); return h('div', h('span', say(m.p)), ' ', h('b', say(m.o.find((a) => a.ok)?.t))); }); return { line: tutor() ? `${crew().length} took part.` : `${right} of ${Q()?.n || N} right.`, title: 'You missed these', notes, lesson: ['#review', 'Review your cards'] }; },
    stop() { clearInterval(lead); cancelAnimationFrame(raf); stage?.release(); },
  });
}
