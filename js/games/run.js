// Enzyme Run. Every racer runs the same track of enzyme gates, made from one seed. Each device moves its own molecule and
// publishes only how far it has got: P = { s step, d part of the way to the next gate, x lane position, f finish time, w wrong gates }.
import { h, icon, rng, shuffle, chem, clamp, soft, fill } from '../lib/dom.js';
import { pathways, molecules, molNames } from '../lib/content.js';
import { sfx } from '../lib/sfx.js';
import { Stage, webgl } from '../three/engine.js';
import { countdown, results, sid, num, clock } from './ui.js';

const G = 44, L = 2.15, WAIT = 22000;
export const options = async () => { const P = await pathways(); return [{ k: 'p', label: 'Pathway', all: [['mix', 'A mix of everything'], ...Object.entries(P).map(([k, p]) => [k, p.title])], v: 'glycolysis' }, { k: 'pace', label: 'Pace', all: [['slow', 'Learning'], ['fast', 'Racing']], v: 'slow' }]; };

export function mount(host, room, o, api) {
  const el = h('div.game.run'), stageHost = h('div.gstage', { 'data-c': 'magenta' }), you = h('div.you'), track = h('div.track'), lanes = h('div.lanes'), msg = h('div.rmsg', { 'aria-live': 'polite', hidden: true }); el.append(stageHost, h('div.rhud', you, track), msg, lanes); host.append(el);
  let stage, act, S = [], dead = false, going = false, step = 0, lane = 1, v = 0, gate = null, gates = 0, streak = 0, wrong = 0, t0 = 0, done = 0, slow = 0, boost = 0, pub = 0, ended = false, points = 0; const me = room.me, base = o.pace === 'fast' ? 12.5 : 8.4;
  const low = (n) => (/^[A-Z][a-z]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n), nm = (id) => molNames[id] || id;
  const steer = (n) => { lane = clamp(n, 0, 2); if (act) act.x = (lane - 1) * L; [...lanes.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === lane))); };
  const key = (e) => { if (e.key === 'ArrowLeft' || e.key === 'a') steer(lane - 1); else if (e.key === 'ArrowRight' || e.key === 'd') steer(lane + 1); else return; sfx.tick(); e.preventDefault(); }; let x0 = null; const dn = (e) => { x0 = e.clientX; }, mv = (e) => { if (x0 == null) return; const d = e.clientX - x0; if (Math.abs(d) > 34) { steer(lane + Math.sign(d)); sfx.tick(); x0 = e.clientX; } }, up = (e) => { if (x0 != null && Math.abs(e.clientX - x0) < 8) { const b = stageHost.getBoundingClientRect(); steer(Math.floor(((e.clientX - b.left) / b.width) * 3)); } x0 = null; };
  addEventListener('keydown', key); stageHost.addEventListener('pointerdown', dn); stageHost.addEventListener('pointermove', mv); stageHost.addEventListener('pointerup', up);

  function newGate() {
    const s = S[step], r = rng((o.seed || 1) * 7919 + gates * 131 + step), pool = [...new Set(S.map((x) => x[1]).concat(s.near))].filter((e) => e !== s[1]), opt = shuffle([s[1], ...shuffle(pool, r).slice(0, 2)], r), at = act.D + G + (gates ? 0 : 14); gate = { at, opt, right: opt.indexOf(s[1]) }; gates++; act.gate(at);
    const cl = Math.floor(r() * 3); for (let k = 0; k < 3; k++) act.coin.push({ at: at - G * (.62 - k * .075), l: cl }); act.coin = act.coin.filter((c) => c.at > act.D - 9).slice(-15);
    fill(lanes, ...opt.map((e, i) => h('button.lane.l' + i, { type: 'button', 'aria-pressed': String(i === lane), onclick: () => { steer(i); sfx.tick(); } }, soft(e)))); fill(you, h('div', h('small', `Step ${step + 1} of ${S.length}`), h('b', { html: chem(nm(s[0])) })), icon('next', 20), h('div', h('small', 'must become'), h('b', { html: chem(low(nm(s[2]))) })));
  }
  const say = (t, bad) => { msg.hidden = false; msg.className = 'rmsg' + (bad ? ' bad' : ''); msg.innerHTML = t; clearTimeout(say.t); say.t = setTimeout(() => { msg.hidden = true; }, bad ? 2600 : 1100); };
  function frame(dt) {
    if (dead) return; if (!going) { act.D += dt * 3; return; } const now = performance.now(); if (done) { v += (base * .5 - v) * dt; act.D += v * dt; return publish(now); }
    slow = Math.max(0, slow - dt); boost = Math.max(0, boost - dt); const goal = slow ? base * .32 : base * (1 + Math.min(6, streak) * .075) * (boost ? 1.16 : 1); v += (goal - v) * Math.min(1, dt * (slow ? 9 : 2.2)); act.D += v * dt;
    for (const c of act.coin) if (!c.got && act.D > c.at - .6 && act.D < c.at + .8 && c.l === lane) { c.got = 1; boost = 1; points += 5; sfx.coin(); }
    if (gate && act.D >= gate.at - .4) { const ok = lane === gate.right, s = S[step]; act.hit(gate.at, lane, ok);
      if (ok) { step++; streak++; points += 50 + Math.min(6, streak) * 10; sfx.ok(); if (step >= S.length) { done = now - t0; act.player(s[2]); say(`Finished in ${clock(done)}`); sfx.win(); gate = null; fill(lanes, h('p', 'Finished. Waiting for the others.')); publish(now, true); return; } act.player(s[2]); say(streak > 2 ? `${streak} in a row` : pick(['Yes', 'Right', 'Good'])); }
      else { wrong++; streak = 0; slow = 1.25; sfx.hit(); say(`${chem(nm(s[0]))} needs <b>${s[1]}</b>${s[3].note ? '. ' + chem(s[3].note.split('. ')[0]) + '.' : ''}`, true); }
      newGate(); }
    publish(now);
  }
  const pick = (a) => a[(Math.random() * a.length) | 0];
  function publish(now, force) { if (!force && now - pub < 140) return; pub = now; room.setP({ s: step, d: gate ? +clamp(1 - (gate.at - act.D) / G, 0, 1).toFixed(3) : 0, x: +act.x.toFixed(2), f: Math.round(done), w: wrong, r: 1 }); }
  const prog = (P) => (P.f ? S.length : clamp(num(P.s, 0, 99) + num(P.d, 0, 1), 0, S.length)), rank = () => room.players().filter((p) => p.me || p.P.r).sort((a, b) => (a.P.f && b.P.f ? a.P.f - b.P.f : a.P.f ? -1 : b.P.f ? 1 : prog(b.P) - prog(a.P)));
  function others() { if (!act || !going) return; const mine = done ? S.length : step + (gate ? clamp(1 - (gate.at - act.D) / G, 0, 1) : 0), R = rank(); act.others(R.filter((p) => !p.me && !p.P.f).slice(0, 7).map((p) => ({ id: p.id, name: p.n, av: p.a, ahead: (prog(p.P) - mine) * G, x: num(p.P.x, -L, L) }))); fill(track, h('b', ord(R.findIndex((p) => p.me) + 1)), h('div', R.slice(0, 8).reverse().map((p) => h('i' + (p.me ? '.me' : '.c' + (p.a % 8)), { style: { left: (prog(p.P) / S.length) * 100 + '%' } })))); }
  const ord = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');

  // ---- the leader starts the race and calls the end; bots run on the leader's device
  let first = 0; const skill = [.86, .72, .6]; const ai = room.bots.map((b, i) => ({ b, s: 0, d: -.3, f: 0, w: 0, x: 0, sl: 0, k: skill[i] ?? .7 }));
  const lead = setInterval(() => { if (!room.isHost || dead) return; const g = room.state.g || {}; if (!g.ph) { room.setState({ g: { ph: 'ready' } }); return; } if (g.ph === 'ready' && !g.t && S.length && act) { room.setState({ g: { ph: 'ready', t: 1 } }); setTimeout(() => !dead && room.setState({ g: { ph: 'go' } }), 3300); }
    if (g.ph !== 'go') return; const now = performance.now(); if (going) for (const a of ai) { if (a.f) continue; a.sl = Math.max(0, a.sl - .2); a.d += (.2 * (a.sl ? base * .32 : base * (1.02 + a.k * .12))) / G; if (a.d >= 1) { a.d = 0; if (Math.random() < a.k) { a.s++; if (a.s >= S.length) a.f = now - t0; } else { a.w++; a.sl = 1.2; } a.x = (((Math.random() * 3) | 0) - 1) * L; } room.bot(a.b.id, { s: a.s, d: +Math.max(0, a.d).toFixed(3), x: a.x, f: Math.round(a.f), w: a.w, r: 1 }); }
    const R = rank(), fin = R.filter((p) => p.P.f); if (fin.length && !first) first = now; const people = R.filter((p) => !p.bot); if (fin.length && (people.every((p) => p.P.f) || now - first > WAIT)) room.setState({ g: { ph: 'end', r: R.slice(0, 24).map((p) => [sid(p.id), p.P.f || 0, num(p.P.w, 0, 99), num(p.P.s, 0, 99)]) } });
  }, 200);
  let shown = ''; const onState = async () => { const g = room.state.g || {}; if (!act || g.ph === shown) return; if (g.ph === 'ready') { shown = 'ready'; return countdown(el, 3); } if (g.ph === 'go') { shown = 'go'; going = true; t0 = performance.now(); if (!gate) newGate(); } if (g.ph === 'end' && !ended) { ended = true; shown = 'end'; const R = (g.r || []).map(([id, f, w, s]) => { const p = room.players().find((x) => sid(x.id) === id); return p && { n: p.n, a: p.a, me: p.me, score: f ? clock(f) : `${s} steps`, detail: w ? `${w} wrong` : 'No mistakes' }; }).filter(Boolean), mine = R.findIndex((r) => r.me); setTimeout(() => !dead && results(el, room, api, { id: 'run', title: mine === 0 ? 'First across the line' : 'Race over', sub: done ? `${S.length} steps in ${clock(done)}, ${wrong ? wrong + ' wrong' : 'without a mistake'}.` : 'Time ran out. Learn the order, then try again.', rows: R, score: done ? Math.max(50, Math.round(points + 1500 - done / 60 - wrong * 60)) : points, win: mine === 0 && !!done, extra: h('p', h('a', { href: o.p && o.p !== 'mix' ? '#path-' + o.p : '#path' }, 'Walk this pathway slowly in 3D')) }), done ? 900 : 200); } };
  const offs = [room.onState(onState), room.onPeers(() => {})], gi = setInterval(others, 180);
  (async () => {
    const [P] = await Promise.all([pathways(), molecules()]), one = P[o.p]; if (one) { S = one.steps.map((s) => [...s]); while (S.length < 9) S = S.concat(one.steps.map((s) => [...s])); S = S.slice(0, 12); S.forEach((s) => { s.near = one.steps.length < 4 ? Object.values(P).filter((p) => p.course === one.course).flatMap((p) => p.steps.map((x) => x[1])) : []; }); } else { const r = rng(o.seed || 1), all = Object.values(P).flatMap((p) => p.steps.map((s) => Object.assign([...s], { near: p.steps.map((x) => x[1]) }))); S = shuffle(all, r).slice(0, 10); }
    if (dead) return; if (!webgl()) { stageHost.append(h('p.muted', 'This game needs 3D, which this device cannot show.')); return; } stage = new Stage(stageHost); act = await stage.show('run'); if (dead || !act) return; act.game = frame; act.player(S[0][0]); steer(1); onState();
  })();
  return { destroy() { dead = true; clearInterval(lead); clearInterval(gi); offs.forEach((f) => f()); removeEventListener('keydown', key); stage?.release(); el.remove(); } };
}
