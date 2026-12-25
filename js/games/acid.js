// Acid-Base Duel: everyone works through their own stream of blood gases. Right answers pull the rope to your side.
//   P = { r right, w wrong }   g = { ph, k rope from -1 (acid) to 1 (base), left seconds, tm: { shortId: 0 | 1 } }
import { h, icon, chem, clamp, fill } from '../lib/dom.js';
import { makeCase, KINDS } from '../lib/abg.js';
import { sfx } from '../lib/sfx.js';
import { Stage, webgl } from '../three/engine.js';
import { countdown, results, sid, num, face } from './ui.js';

const NEED = 7;
export const options = async () => [{ k: 't', label: 'Time', all: [['60', '1 minute'], ['120', '2 minutes'], ['180', '3 minutes']], v: '120' }];
export function mount(host, room, o, api) {
  const T = +o.t || 120, el = h('div.game.acid'), st = h('div.gstage', { 'data-c': 'blue' }), team = h('div.teams'), card = h('div.wrap.narrow.gas'); el.append(st, team, card); host.append(el); let stage, act, dead = false, going = false, ended = false, right = 0, wrong = 0, run = 0, t0 = 0, shown = '';
  const side = (p) => room.state.g?.tm?.[sid(p.id)] ?? 0, meP = () => room.players().find((p) => p.me);
  const next = () => { if (dead || ended) return; const c = makeCase(), B = Object.entries(KINDS).map(([k, t]) => h('button.btn', { type: 'button', onclick: () => pick(k) }, t)), foot = h('div'); let t = performance.now();
    const pick = (k) => { const ok = k === c.kind; B.forEach((b, i) => { b.disabled = true; const id = Object.keys(KINDS)[i]; if (id === c.kind) b.classList.add('ok'); else if (id === k) b.classList.add('no'); }); ok ? right++ : wrong++; run = ok ? run + 1 : 0; ok ? sfx.ok() : sfx.bad(); if (act) act.kick = 1; room.setP({ r: right, w: wrong }); fill(foot, h('p.say', { html: chem(c.why) }), ok ? '' : h('button.btn.go', { type: 'button', style: { 'margin-top': '10px' }, onclick: next }, 'Next patient')); if (ok) setTimeout(next, 1100); };
    const V = [['pH', c.ph.toFixed(2), c.ph < 7.35 || c.ph > 7.45], ['PCO2', c.pco2, c.pco2 < 35 || c.pco2 > 45], ['HCO3-', c.hco3, c.hco3 < 22 || c.hco3 > 26]]; fill(card, h('p.story', c.story), h('div.nums', V.map(([n, v, bad]) => h('div' + (bad ? '.off' : ''), h('b', v), h('span', { html: chem(n) })))), h('div.four', B), foot, right + wrong < 3 ? h('p.muted.small', { html: chem('Normal: pH 7.35 to 7.45, PCO2 35 to 45, HCO3- 22 to 26. Find what is wrong with the pH, then ask which number explains it.') }) : ''); };
  // ---- leader
  const ai = room.bots.map((b, i) => ({ b, r: 0, w: 0, t: 6 + i * 2 }));
  const lead = setInterval(() => { if (dead) return; if (!room.isHost) { t0 = 0; return; } const g = room.state.g || {}, now = performance.now(); if (!g.ph) { const tm = {}; room.players().forEach((p, i) => { tm[sid(p.id)] = i % 2; }); t0 = now + 3300; room.setState({ g: { ph: 'ready', k: 0, left: T, tm } }); return; }
    if (g.ph === 'ready') { t0 ||= now + 3300; if (now >= t0) room.setState({ g: { ...g, ph: 'go' } }); return; } if (g.ph !== 'go') return; t0 ||= now - (T - g.left) * 1000;
    for (const a of ai) { a.t -= .25; if (a.t <= 0) { Math.random() < .7 ? a.r++ : a.w++; a.t = 5 + Math.random() * 6; room.bot(a.b.id, { r: a.r, w: a.w }); } }
    const tm = { ...g.tm }, S = [0, 0], n = [0, 0]; room.players().forEach((p) => { if (tm[sid(p.id)] == null) tm[sid(p.id)] = n[0] > n[1] ? 1 : 0; const s = tm[sid(p.id)]; n[s]++; S[s] += num(p.P.r, 0, 999) - num(p.P.w, 0, 999) * .7; }); const k = clamp((S[1] / Math.max(1, n[1]) - S[0] / Math.max(1, n[0])) / NEED, -1, 1), left = Math.max(0, Math.ceil(T - (performance.now() - t0) / 1000));
    if (Math.abs(k) >= 1 || !left) return room.setState({ g: { ...g, tm, ph: 'end', k, left } }); if (k !== g.k || left !== g.left) room.setState({ g: { ...g, tm, k: +k.toFixed(3), left } }); }, 250);
  // ---- everyone
  const onState = () => { const g = room.state.g || {}; if (act) act.k = num(g.k, -1, 1); draw(); if (g.ph === shown) return; if (g.ph === 'ready') { shown = 'ready'; countdown(el, 3); } if (g.ph === 'go') { shown = 'go'; if (!going) { going = true; next(); } } if (g.ph === 'end' && !ended) { ended = true; shown = 'end'; const mine = side(meP()), k = num(g.k, -1, 1), won = k === 0 ? null : k > 0 ? 1 : 0, R = room.players().map((p) => ({ n: p.n, a: p.a, me: p.me, score: num(p.P.r, 0, 999), detail: `${side(p) ? 'Base' : 'Acid'}, ${num(p.P.w, 0, 999)} wrong` })).sort((a, b) => b.score - a.score); results(el, room, api, { id: 'acid', title: won == null ? 'A buffered draw' : won === mine ? 'Your side wins' : 'The other side wins', sub: won == null ? 'Neither side moved the pH.' : `The patient ends ${Math.abs(k) >= 1 ? 'far' : 'a little'} into ${won ? 'alkalosis' : 'acidosis'}. You solved ${right} of ${right + wrong}.`, rows: R, score: right * 100 - wrong * 40 + (won === mine ? 200 : 0), win: won === mine && right > 2, extra: h('p', h('a', { href: '#l-water-3' }, 'Read the lesson on blood gases')) }); } };
  const draw = () => { const g = room.state.g || {}, L = room.players(), k = num(g.k, -1, 1), col = (s) => h('div.team.t' + s, h('b', s ? 'Base' : 'Acid'), h('div', L.filter((p) => side(p) === s).slice(0, 8).map((p) => h('span', face(p, 30), h('small', num(p.P.r, 0, 999)))))); fill(team, col(0), h('div.clock', h('b', `${Math.floor(num(g.left, 0, 999, T) / 60)}:${String(num(g.left, 0, 999, T) % 60).padStart(2, '0')}`), h('small', `pH ${(7.4 + k * .3).toFixed(2)}`)), col(1)); };
  const offs = [room.onState(onState), room.onPeers(draw)]; if (webgl()) { stage = new Stage(st); stage.show('duel').then((a) => { act = a; onState(); }); } else st.remove(); room.setP({ r: 0, w: 0 }); onState();
  return { destroy() { dead = true; clearInterval(lead); offs.forEach((f) => f()); stage?.release(); el.remove(); } };
}
