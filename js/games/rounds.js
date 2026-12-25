// Grand Rounds: the same question for everyone at once. The leader's device picks the questions and keeps the score.
// The room state only carries a reference to the question, because every device has the same question bank.
//   g = { ph: 'q' | 'a', i, n, d seconds, ref, sc: { shortId: points }, up: { shortId: points just won }, cnt: [votes per option] }
//   P = { i question number, c choice, ms time taken }
import { h, icon, rng, shuffle, esc, toast, fill } from '../lib/dom.js';
import { markdown, inline } from '../lib/md.js';
import { index, moduleQuestions, pathwayQuestions, molecules, molNames } from '../lib/content.js';
import { cap } from '../lib/caps.js';
import { store } from '../lib/store.js';
import { sfx } from '../lib/sfx.js';
import { Stage, webgl } from '../three/engine.js';
import { results, byLead, sid, num, timer, face } from './ui.js';

const COL = ['blue', 'magenta', 'amber', 'green'], SHAPE = ['A', 'B', 'C', 'D', 'E', 'F'];
export const options = async (kind) => [
  { k: 'm', label: 'Questions from', all: [['all', 'The whole course'], ['done', 'Lessons I have finished'], ...index.courses.map((c) => ['c:' + c.id, c.title]), ...index.modules.map((m) => [m.id, 'Module: ' + m.title]), ['own', 'My own questions']], v: 'all' },
  { k: 'q', label: 'How many', all: [['5', '5'], ['10', '10'], ['20', '20']], v: '10' }, { k: 't', label: 'Seconds each', all: [['15', '15'], ['25', '25'], ['40', '40']], v: '25' },
  ...(kind === 'room' ? [{ k: 'lead', label: 'I am', all: [['', 'Playing too'], ['1', 'The tutor']], v: '' }] : [])];

// ---- a tutor's own questions, kept in this browser --------------------------------------------------------------
const KEY = 'metabolis:own'; export const ownQuestions = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const parseOwn = (t) => t.split(/\n\s*\n/).map((b) => { const L = b.split('\n').map((x) => x.trim()).filter(Boolean), p = L.shift(), o = L.filter((x) => /^[*+-]/.test(x)).map((x) => [x.replace(/^[*+-]\s*/, '').slice(0, 110), /^[*+]/.test(x)]), e = L.filter((x) => /^\?/.test(x)).map((x) => x.slice(1).trim()).join(' ').slice(0, 260); return p && o.length >= 2 && o.length <= 5 && o.filter((x) => x[1]).length === 1 ? [p.slice(0, 260), o, e] : null; }).filter(Boolean);
const showOwn = (Q) => Q.map(([p, o, e]) => [p, ...o.map(([t, r]) => (r ? '* ' : '- ') + t), e && '? ' + e].filter(Boolean).join('\n')).join('\n\n');
/** The editor a tutor uses before starting. Claude can draft, the tutor checks. */
export function ownEditor() {
  const f = h('textarea.field', { rows: 9, 'aria-label': 'Your questions', placeholder: 'Which vitamin does transketolase need?\n* Thiamine\n- Riboflavin\n- Niacin\n- Biotin\n? Wernicke patients need it before glucose.', value: showOwn(ownQuestions()) }), n = h('p.muted.small'), count = () => { const q = parseOwn(f.value); n.textContent = f.value.trim() ? `${q.length} ready to use.` : 'One question per block. Star the right answer, dash the wrong ones, and start the explanation with a question mark.'; try { localStorage.setItem(KEY, JSON.stringify(q)); } catch {} return q; }; f.addEventListener('input', count); count();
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
async function pickRefs(o, n) {
  const seed = () => 1 + ((Math.random() * 2e9) | 0); if (o.m === 'own') { const q = shuffle(ownQuestions()); if (q.length) return q.slice(0, n).map((x) => ['x', x, 0, seed()]); }
  const done = new Set(Object.keys(store.s.lessons).map((k) => k.split('/')[0])); let mods = o.m?.startsWith('c:') ? index.courses.find((c) => 'c:' + c.id === o.m)?.modules.map((m) => m.id) : o.m === 'done' ? [...done] : index.modules.some((m) => m.id === o.m) ? [o.m] : null; if (!mods?.length) mods = index.modules.map((m) => m.id);
  const use = shuffle(mods).slice(0, 8), pool = (await Promise.all(use.map(async (m) => (await moduleQuestions(m)).filter((q) => q.type === 'choice').map((q) => ['q', m, q.id, seed()])))).flat(), M = await molecules(), keys = mods.flatMap((m) => index.modules.find((x) => x.id === m).lessons.map((_, i) => `${m}/${i + 1}`)), paths = [...new Set(keys.flatMap((k) => (index.paths[k] || []).map((p) => p[0])))];
  const pq = paths.length ? shuffle(await pathwayQuestions(Math.random, shuffle(paths).slice(0, 3))).slice(0, Math.ceil(n * .3)).map((q) => ['p', q.id.split(':')[1], q.id, seed()]) : [], mine = [...M.values()].filter((m) => (index.mols[m.id] || []).some((k) => keys.includes(k)) && m.h > 3), mq = shuffle(mine).slice(0, webgl() ? Math.max(1, Math.round(n * .2)) : 0).map((m) => ['m', m.id, shuffle([...M.values()].filter((x) => x.g === m.g && x.id !== m.id)).slice(0, 3).map((x) => x.id), seed()]);
  return shuffle([...mq, ...pq, ...shuffle(pool).slice(0, Math.max(n - mq.length - pq.length, 0))]).slice(0, n);
}

export function mount(host, room, o, api) {
  const el = h('div.game.rounds'), body = h('div.wrap.narrow'); el.append(body); host.append(el); let dead = false, cur = -1, q = null, tm = null, picked = null, refs = null, ended = false, streak = {}, stage = null, t0 = 0, busy = false; const N = +o.q || 10, D = +o.t || 25, tutor = () => !!o.lead && room.isHost;
  const names = () => Object.fromEntries(room.players().map((p) => [sid(p.id), p])), playing = () => room.players().filter((p) => !(o.lead && p.host));

  // ---- the leader's side
  const next = async () => { if (busy) return; busy = true; const g = room.state.g || {}, i = (g.i ?? -1) + 1; refs ??= await pickRefs(o, N); if (dead) return; busy = false; if (i >= Math.min(N, g.n || refs.length) || !refs[i]) return room.setState({ g: { ...g, ph: 'end' } }); t0 = performance.now(); room.setState({ g: { ph: 'q', i, n: g.n || refs.length, d: D, ref: refs[i], sc: g.sc || {} } }); if (room.bots.length) bots(i); };
  const bots = (i) => room.bots.forEach((b, k) => setTimeout(async () => { if (dead || room.state.g?.i !== i) return; const x = await resolve(room.state.g.ref), good = Math.random() < [.78, .62, .5][k % 3], c = good ? x.o.findIndex((y) => y.ok) : (Math.random() * x.o.length) | 0; room.bot(b.id, { i, c, ms: 3000 + Math.random() * D * 450 }); }, 2500 + Math.random() * D * 400));
  const reveal = async () => { const g = room.state.g; if (!room.isHost || g?.ph !== 'q' || busy) return; busy = true; const x = await resolve(g.ref); busy = false; const right = x.o.findIndex((y) => y.ok), sc = { ...g.sc }, up = {}, cnt = x.o.map(() => 0); for (const p of playing()) { const a = p.P; if (a?.i !== g.i || !Number.isInteger(a.c)) { streak[p.id] = 0; continue; } if (cnt[a.c] != null) cnt[a.c]++; if (a.c === right) { const s = (streak[p.id] = (streak[p.id] || 0) + 1), pts = Math.round(600 + 400 * (1 - num(a.ms, 0, g.d * 1000) / (g.d * 1000)) + Math.min(s - 1, 5) * 60); up[sid(p.id)] = pts; sc[sid(p.id)] = (sc[sid(p.id)] || 0) + pts; } else streak[p.id] = 0; } room.setState({ g: { ...g, ph: 'a', sc, up, cnt } }); };
  const loop = setInterval(() => { if (dead) return; tm?.tick(); const g = room.state.g; if (!room.isHost) { t0 = 0; return; } if (!g?.ph) return next(); if (g.ph === 'q') { if (!t0) t0 = performance.now(); const L = playing(); if (performance.now() - t0 > g.d * 1000 + 700 || (L.length && L.every((p) => p.P?.i === g.i && Number.isInteger(p.P.c)))) reveal(); } }, 200);

  // ---- everyone's side
  async function draw() {
    const g = room.state.g; if (!g?.ph || dead) return; if (g.ph === 'end') return end(g); if (g.i !== cur) { cur = g.i; picked = null; q = null; const mine = g.i, x = await resolve(g.ref); if (dead || mine !== cur) return; q = x; tm = timer(g.d); show(room.state.g); sfx.whoosh(); host.scrollTo({ top: 0 }); if (room.state.g.ph === 'a') answer(room.state.g); return; } if (g.ph === 'a' && q) answer(g);
  }
  let B = [], votes, foot;
  function show(g) {
    const pr = q.own ? h('div.p', h('p', q.p)) : h('div.p', { html: markdown(q.p, molNames) }), st = q.mol ? h('div.rstage.sm', { 'data-c': 'magenta' }) : null; votes = h('span.muted'); foot = h('div'); stage?.release(); stage = null;
    B = q.o.map((x, i) => h('button.big-opt', { type: 'button', 'data-c': COL[i % 4], disabled: tutor(), onclick: () => { if (picked != null || room.state.g.ph !== 'q') return; picked = i; B.forEach((b, k) => { b.disabled = true; b.classList.toggle('sel', k === i); }); sfx.tap(); room.setP({ i: g.i, c: i, ms: Math.round(tm.ms) }); fill(foot, h('p.muted', { style: { 'text-align': 'center' } }, playing().length > 1 ? 'Locked in. Waiting for the others.' : 'Locked in.')); } }, h('b', SHAPE[i]), q.own ? h('span', x.t) : h('span', { html: inline(x.t, molNames) })));
    fill(body, h('div.row.rhead', h('b', `Question ${g.i + 1} of ${g.n}`), h('span.grow'), votes), tm.el, st || '', h('div.ask', pr), h('div.big-opts', B), foot); if (st && webgl()) { stage = new Stage(st); stage.show('viewer', q.mol); } tally(); if (tutor()) foot.append(h('button.btn.full', { type: 'button', onclick: reveal }, 'Show the answer now'));
  }
  const tally = () => { const g = room.state.g; if (!votes || g?.ph !== 'q') return; const L = playing(); votes.textContent = L.length > 1 || tutor() ? `${L.filter((p) => p.P?.i === g.i && Number.isInteger(p.P.c)).length} of ${L.length} answered` : ''; };
  function answer(g) {
    if (foot?.dataset.i === String(g.i)) return; foot.dataset.i = g.i; const right = q.o.findIndex((x) => x.ok), ok = picked === right, tot = Math.max(1, ...(g.cnt || [1])), pts = g.up?.[sid(room.me)] || 0; tm?.el.remove(); votes.textContent = '';
    B.forEach((b, i) => { b.disabled = true; b.classList.toggle('right', i === right); b.classList.toggle('wrong', i === picked && i !== right); b.classList.toggle('dim', i !== right && i !== picked); if (g.cnt && playing().length > 1) b.append(h('i.votes', { style: { width: (num(g.cnt[i], 0, 99) / tot) * 100 + '%' } }), h('small', num(g.cnt[i], 0, 999))); });
    if (!tutor()) { ok ? sfx.ok() : sfx.bad(); if (!q.own && !q.mol) store.answer(g.ref[2], ok); } const nm = names(), top = Object.entries(g.sc || {}).sort((a, b) => b[1] - a[1]).filter(([id]) => nm[id]).slice(0, 5);
    fill(foot, h('div.verdict' + (tutor() || ok ? '.good' : '.poor'), h('h4', tutor() ? `Answer: ${SHAPE[right]}` : ok ? [icon('check', 20), `Right. ${pts} points`] : [icon('close', 20), picked == null ? 'Time is up' : 'Not this time']), q.own ? h('p', q.x) : h('div', { html: markdown(q.x || '', molNames) })), playing().length > 1 ? h('ol.table', top.map(([id, s]) => h('li' + (nm[id].me ? '.me' : ''), face(nm[id], 34), h('b', nm[id].me ? 'You' : nm[id].n), g.up?.[id] ? h('small', `+${g.up[id]}`) : null, h('span', s)))) : null, byLead(room, () => h('button.btn.go.big.full', { type: 'button', onclick: next }, g.i + 1 >= g.n ? 'See the result' : 'Next question', icon('next', 20)), () => h('p.muted', { style: { 'text-align': 'center' } }, 'The next question is on its way.'))); foot.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function end(g) { if (ended) return; ended = true; stage?.release(); stage = null; fill(body); const nm = names(), R = playing().map((p) => ({ n: p.n, a: p.a, me: p.me, score: num(g.sc?.[sid(p.id)], 0, 1e6) })).sort((a, b) => b.score - a.score), mine = R.findIndex((r) => r.me), s = R[mine]?.score || 0; results(el, room, api, { id: 'rounds', title: tutor() ? 'Rounds are over' : mine === 0 ? 'Top of the round' : 'Rounds are over', sub: tutor() ? `${R.length} took part.` : `${s} points over ${g.n} questions.`, rows: R, score: s, win: mine === 0 && s > g.n * 350 }); }
  const offs = [room.onState(draw), room.onPeers(tally)]; draw();
  return { destroy() { dead = true; clearInterval(loop); offs.forEach((f) => f()); stage?.release(); el.remove(); } };
}
