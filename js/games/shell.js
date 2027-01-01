// The frame every game runs in, alone or in a room. It explains the game, counts down, shows points and rivals, and ends with a result that
// teaches something. A game only plays one round for one person: everybody in a room gets the same round, made from one seed.
//
//   arcade(host, room, options, api, {
//     id, how: [[picture, text], ...],        three cards that explain the game
//     load(c)  get content and models        teach(c)  the guided first try (alone only)
//     play(c)  start the round                recap(c)  what to show at the end: { line, notes, tip, lesson }        stop()
//   })
//
// c, the round:  c.area where to draw   c.lv 1 to 3   c.cap most points at this level   c.rnd dice that fall the same for everyone   c.solo
//   c.add(points, element)   c.streak(n)   c.progress(0..1)   c.say(text, 'good' | 'bad')   c.clock(seconds, end)   c.finish()
//   c.put(points) sets the points, for a score that somebody else counts      c.now() milliseconds of play: alone it stands still while the page is hidden
//   c.share(x) something small the others may see   c.rivals() the others: { id, n, a, s points, k progress, x }   c.coach({ text, at, until })
//
// In a room the leader's device keeps the state g = { ph: 'ready' | 'go' | 'end', r: [[who, points]] } and each player publishes
// P = { r ready, s points, k progress, f finished, x }.
import { h, fill, icon, clamp, rng, plural, chem, reduced } from '../lib/dom.js';
import { avatar } from '../lib/avatars.js';
import { sfx } from '../lib/sfx.js';
import { store } from '../lib/store.js';
import * as pts from '../lib/scores.js';
import { challenge, outcome, shareable } from '../lib/duel.js';
import { game } from './list.js';
import { webgl } from '../three/engine.js';

export const CAPS = [600, 800, 1000], STARS = [.45, .65, .82];
/** 3D is there, and the learner has not asked for pictures instead. Every game but Find It First also works without it. */
export const in3d = () => !store.s.settings.flat && !!webgl();
export const sid = (id) => String(id).slice(0, 6); // short names keep the state of a full room small
export const num = (x, a = -1e9, b = 1e9, d = 0) => (Number.isFinite(+x) ? clamp(+x, a, b) : d);
export const face = (p, size = 34) => h('span.face', { title: p.n }, avatar(p.a, size), p.host ? h('i.crown', icon('crown', 14)) : null);
export const stars = (s, cap) => STARS.filter((k) => s >= k * cap).length;
export const starRow = (n, size = 20) => h('span.stars', { role: 'img', 'aria-label': `${n} of 3 stars` }, [1, 2, 3].map((i) => h('i' + (i <= n ? '.on' : ''), icon('star', size))));
export const place = (n) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
/** A picture for a how-to card: the name of a small picture, or a piece of drawing. */
export const pic = (p) => (typeof p === 'string' && /^[\w-]+$/.test(p) ? h('img', { src: `assets/sprites/${p}.webp`, alt: '' }) : typeof p === 'function' ? p() : h('span', { html: p }));
export const howCards = (how) => h('ol.howto', how.map(([p, t]) => h('li', h('div.pic', pic(p)), h('p', { html: chem(t) }))));
/** Something the leader and the others see differently. It changes by itself when the lead passes to someone else. */
export function byLead(room, leader, others) { const el = h('div'); let shown = false; const draw = () => { if (shown && !el.isConnected) return off(); shown = true; fill(el, room.isHost ? leader() : others()); }, off = room.onHost(draw); draw(); return el; }
/** Adds a round to the score of the room. The leader's device calls it. Somebody who came back under a new id keeps their points. */
export function tally(room, rows, wins = true) {
  const t = { ...(room.state.t || {}) }, here = new Set(room.players().map((p) => sid(p.id))); rows.forEach((r) => { const k = sid(r.id), nm = String(r.n).slice(0, 16); if (!t[k]) { const old = Object.keys(t).find((x) => !here.has(x) && t[x][2] === nm && t[x][3] === r.a); if (old) { t[k] = t[old]; delete t[old]; } } const [p = 0, w = 0] = t[k] || []; t[k] = [p + r.s, w + (wins && r.s > 0 && r.s === rows[0].s ? 1 : 0), nm, r.a]; });
  const L = Object.entries(t).sort((a, b) => b[1][0] - a[1][0]).slice(0, 24); // a full room must still fit into one small message
  room.setState({ t: Object.fromEntries(L), k: (room.state.k || 0) + 1 });
}
/** The score of the room as a list. It redraws itself for as long as it is on the page. */
export function standing(room, top = 5, from = 1) {
  const el = h('section.standing'); let shown = false; const draw = () => { if (shown && !el.isConnected) return off(); shown = true; const t = room.state.t || {}, me = sid(room.me), L = Object.entries(t).filter(([, v]) => Array.isArray(v)).map(([id, [p, w, n, a]]) => ({ me: id === me, p: num(p, 0, 1e6), w: num(w, 0, 999), n: String(n || 'Someone').slice(0, 24), a: num(a, 0, 99) })).sort((a, b) => b.p - a.p), k = L.findIndex((r) => r.me), li = (r, i) => h('li' + (r.me ? '.me' : '') + (i < 3 ? '.p' + (i + 1) : ''), h('em', i + 1), avatar(r.a, 34), h('b', r.me ? 'You' : r.n, r.w ? h('small', plural(r.w, 'win')) : null), h('span', r.p)); el.hidden = !L.length || num(room.state.k, 0, 999) < from;
    fill(el, h('h2', 'Score of this room'), h('p.muted', `After ${plural(num(room.state.k, 1, 999, 1), 'round')}`), h('ol.board', L.slice(0, top).map(li), k >= top ? li(L[k], k) : null)); }, off = room.onState(draw); draw(); return el;
}
/** 3, 2, 1, Go over `host`. */
export function countdown(host, n = 3) { return new Promise((r) => { const b = h('b'), el = h('div.count', { 'aria-live': 'assertive' }, b); host.append(el); const step = (k) => { if (!host.isConnected) return; b.textContent = k || 'Go'; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; k ? sfx.beep() : sfx.go(); if (!k) { setTimeout(() => el.remove(), 500); return r(); } setTimeout(() => step(k - 1), 750); }; step(n); }); }

/** Points, time and the race: a line from 0 to the most this level can give, with three stars on it and everybody's face. */
export function hud(cap, you) {
  const score = h('b.hs', '0'), time = h('span.ht', { hidden: true }), run = h('span.hx', { hidden: true }), line = h('i.hl'), faces = h('div.hf'), el = h('div.hud', h('div.hrow', time, h('span.grow'), run, h('span.hp', score, h('small', 'points'))), h('div.hline', line, STARS.map((k, i) => h('span.hstar', { style: { left: k * 100 + '%' } }, icon('star', 17))), faces)); let shown = 0, goal = 0, raf = 0;
  const roll = () => { raf = 0; if (shown === goal) return; const d = goal - shown; shown = Math.abs(d) < 2 ? goal : shown + d * .22; score.textContent = Math.round(shown); if (shown !== goal) raf = requestAnimationFrame(roll); };
  return { el, set(s) { if (s === goal) return; goal = s; line.style.width = clamp((s / cap) * 100, 0, 100) + '%'; [...el.querySelectorAll('.hstar')].forEach((x, i) => { const on = s >= STARS[i] * cap; if (on && !x.classList.contains('on')) sfx.coin(); x.classList.toggle('on', on); }); raf ||= requestAnimationFrame(roll); score.parentNode.classList.remove('pop'); void score.offsetWidth; score.parentNode.classList.add('pop'); },
    time(left, total) { time.hidden = left == null; if (left == null) return; const s = Math.max(0, Math.ceil(left)); time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; time.classList.toggle('low', left <= 10); },
    label(t) { time.hidden = false; time.textContent = t; },
    streak(n) { run.hidden = n < 2; run.textContent = `${n} in a row`; },
    /** L: { id, n, a, s, me, ghost } */
    faces(L) { const seen = new Set(); for (const p of L) { seen.add(p.id); let f = faces.children.namedItem?.('f' + p.id) || [...faces.children].find((x) => x.dataset.id === p.id); if (!f) { f = h('span' + (p.me ? '.me' : '') + (p.ghost ? '.ghost' : ''), { 'data-id': p.id }, avatar(p.a, p.me ? 32 : 26)); faces.append(f); } f.style.left = clamp((p.s / cap) * 100, 0, 100) + '%'; f.title = p.n; } for (const f of [...faces.children]) if (!seen.has(f.dataset.id)) f.remove(); } };
}

export function arcade(host, room, o, api, def) {
  const G = game(def.id), lv = clamp(+o.lv || 1, 1, 3), cap = CAPS[lv - 1], solo = room.kind === 'solo', first = !store.s.seen[def.id], area = h('div.garea'), msg = h('div.gmsg', { 'aria-live': 'polite', hidden: true }), H = hud(cap), root = h('div.game.' + def.id, H.el, area, msg); host.append(root);
  let away = 0, held = 0, dead = false, ph = '', score = 0, prog = 0, fin = false, ready = false, extra = null, sent = 0, queued = 0, clock = null, begun = false, loaded = null, mt = 0; const offs = [], g = () => room.state.g || {}, people = () => room.players(), now = () => (away || performance.now()) - held;
  const hide = () => { if (document.hidden) away ||= performance.now(); else if (away) { held += performance.now() - away; away = 0; } }; if (solo) { document.addEventListener('visibilitychange', hide); offs.push(() => document.removeEventListener('visibilitychange', hide)); }
  const share = (hot) => { if (solo || dead) return; const now = Date.now(), gap = hot ? 130 : 450; if (now - sent < gap) { if (hot) { clearTimeout(queued); queued = 0; } queued ||= setTimeout(() => { queued = 0; share(hot); }, gap + 10 - now + sent); return; } sent = now; room.setP({ r: ready ? 1 : 0, s: Math.round(score), k: +prog.toFixed(2), f: fin ? 1 : 0, ...(extra == null ? {} : { x: extra }) }); };
  const ghost = solo && o.vs ? { id: 'ghost', ghost: true, n: o.vs.n, a: o.vs.a, s: o.vs.s } : solo && !o.daily ? target(def.id, cap) : null;
  const drawFaces = () => { const L = solo ? [ghost, { id: 'me', me: true, n: store.s.name, a: store.s.avatar, s: score }].filter(Boolean) : people().map((p) => ({ id: p.id, n: p.n, a: p.a, me: p.me, s: p.me ? score : num(p.P?.s, 0, 1000) })).sort((a, b) => (a.me ? 1 : 0) - (b.me ? 1 : 0) || a.s - b.s).slice(-9); H.faces(L); };
  const c = {
    room, o, lv, cap, solo, area, root, rnd: rng(o.seed || 1), get score() { return score; }, get dead() { return dead; }, hud: H, first, now, skipped: false,
    put(n) { if (!fin && begun && n !== score) { score = clamp(n, 0, cap); H.set(Math.round(score)); drawFaces(); } },
    add(p, at) { if (fin || !begun) return; score = clamp(score + p, 0, cap); H.set(Math.round(score)); drawFaces(); if (at && p) float(at, p); share(); },
    streak: (n) => H.streak(n), progress(k) { prog = clamp(k, 0, 1); share(); }, share(x, hot) { extra = x; share(hot); },
    rivals: () => (solo ? [] : people().filter((p) => !p.me && p.P?.r).map((p) => ({ id: p.id, n: p.n, a: p.a, s: num(p.P.s, 0, 1000), k: num(p.P.k, 0, 1), f: !!p.P.f, x: p.P.x }))),
    say(t, kind = '', ms) { clearTimeout(mt); if (!t) { msg.hidden = true; return; } msg.className = 'gmsg' + (kind ? ' ' + kind : ''); typeof t === 'string' ? (msg.innerHTML = chem(t)) : fill(msg, t); msg.hidden = false; msg.style.animation = 'none'; void msg.offsetWidth; msg.style.animation = ''; if (ms !== 0) mt = setTimeout(() => { msg.hidden = true; }, ms || (kind === 'bad' ? 3000 : 1500)); },
    clock(secs, end) { const t0 = now(); let warn = 0; clock = { get left() { return secs - (now() - t0) / 1000; }, tick() { const l = this.left; H.time(l, secs); const s = Math.ceil(l); if (l > 0 && s <= 5 && s !== warn) { warn = s; sfx.tick(); } if (l <= 0) { clock = null; H.time(0, secs); end?.(); } }, stop() { clock = null; H.time(null); } }; return clock; },
    finish() { if (fin || dead) return; fin = true; clock?.stop(); clock = null; prog = 1; sent = 0; share(); solo ? setTimeout(() => !dead && finale(), 500) : waiting(); }, coach: (x) => coach(c, x), help: () => def.how, on: (f) => offs.push(f),
  };
  function float(at, p) { const b = (at.getBoundingClientRect?.() || { left: at[0], top: at[1], width: 0 }), r = root.getBoundingClientRect(), n = h('span.plus' + (p < 0 ? '.minus' : ''), (p > 0 ? '+' : '−') + Math.abs(Math.round(p))); n.style.left = clamp(b.left - r.left + b.width / 2, 24, r.width - 24) + 'px'; n.style.top = Math.max(70, b.top - r.top) + 'px'; root.append(n); setTimeout(() => n.remove(), 950); }

  async function begin(quick) { if (begun || dead) return; await loaded; if (dead) return; const old = root.querySelector('.gready'); old?.remove(); if (solo && first && def.teach) { try { await def.teach(c); } catch (e) { console.error(e); } if (dead) return; c.say(''); } if (solo) store.see(def.id); if (!quick) await countdown(root, 3); if (dead) return; begun = true; ready = true; score = 0; H.set(0); drawFaces(); share(); def.play(c); }
  // ---- a room: everybody reads how it works, then all start together
  function readyCard() { const n = h('p.muted'), b = h('button.btn.go.big.full', { type: 'button', onclick: () => { ready = true; sent = 0; share(); b.disabled = true; b.textContent = 'Waiting for the others'; sfx.tap(); draw(); } }, 'I am ready'), now = byLead(room, () => h('button.btn.full', { type: 'button', onclick: () => room.setState({ g: { ph: 'go' } }) }, 'Start now'), () => h('span')), draw = () => { const L = people(); n.textContent = `${L.filter((p) => (p.me ? ready : p.P?.r)).length} of ${L.length} ready`; }; const el = h('div.gready', h('div.wrap.narrow', h('h2', G.title), h('p.lead', G.goal), howCards(def.how), b, n, now)); root.append(el); draw(); const off = room.onPeers(() => (el.isConnected ? draw() : off())); }
  function waiting() { const L = h('ol.table'), el = h('div.gready.done', h('div.wrap.narrow', h('h2', `${Math.round(score)} points`), h('p.lead', 'The others are still playing.'), L)); const draw = () => fill(L, people().map((p) => ({ ...p, s: p.me ? score : num(p.P?.s, 0, 1000) })).sort((a, b) => b.s - a.s).map((p) => h('li' + (p.me ? '.me' : ''), face(p, 34), h('b', p.me ? 'You' : p.n), h('small', p.me || p.P?.f ? 'Finished' : `${Math.round(num(p.P?.k, 0, 1) * 100)}%`), h('span', Math.round(p.s))))); draw(); root.append(el); const off = room.onPeers(() => (el.isConnected ? draw() : off())); }
  let since = 0, firstAt = 0; const loop = setInterval(() => {
    if (dead) return; clock?.tick(); if (!solo) drawFaces(); if (solo || !room.isHost) { since = firstAt = 0; return; } const s = g(), now = Date.now(), L = people(), plays = (p) => !(o.lead && p.host);
    if (!s.ph) return room.setState({ g: { ph: o.quick ? 'go' : 'ready' } }); since ||= now; if (s.ph === 'ready') { if (L.length && L.every((p) => (p.me ? ready : p.P?.r))) { since = 0; room.setState({ g: { ph: 'go' } }); } return; }
    if (s.ph !== 'go') return; const done = L.filter((p) => (p.me ? fin : p.P?.f)); if (done.length && !firstAt) firstAt = now; if (now - since > 5000 && done.length && (done.length === L.length || now - firstAt > (def.grace || 60) * 1000)) room.setState({ g: { ph: 'end', r: L.filter(plays).map((p) => [sid(p.id), Math.round(p.me ? score : num(p.P?.s, 0, 1000))]).sort((a, b) => b[1] - a[1]).slice(0, 40) } });
  }, 100);
  const onState = () => { const s = g(); if (dead || solo || s.ph === ph) return; const was = ph; ph = s.ph || ''; if (ph === 'ready') { if (!root.querySelector('.gready')) readyCard(); } if (ph === 'go') begin(false); if (ph === 'end') { if (!was && !begun) c.late = true; finale(s.r); } };

  function finale(r) {
    if (root.querySelector('.finale')) return; const played = begun && !c.watch, team = r && def.team?.(); if (team) { score = num((r.find(([id]) => id === sid(room.hostId)) || r[0])?.[1], 0, 1000); r = null; } fin = true; begun = false; clock = null; c.say(''); const p = Math.round(score), R = played ? def.recap?.(c) || {} : {}, n = stars(p, cap), kept = played && !def.free && !(o.vs && store.s.seen['v' + o.seed]) ? pts.record(def.id, p, { daily: o.daily }) : null; if (o.vs && played) { outcome(o, p); store.see('v' + o.seed); } // a known round counts for the leaderboard only the first time
    let rows = null, mine = 0;
    if (r) { const byId = Object.fromEntries(people().map((x) => [sid(x.id), x])); rows = r.map(([id, s]) => byId[id] && { ...byId[id], s: num(s, 0, 1000) }).filter(Boolean); rows.forEach((x) => { x.at = rows.findIndex((y) => y.s === x.s); }); mine = rows.find((x) => x.me)?.at ?? -1; if (room.isHost && rows.length > 1) tally(room, rows); }
    const win = rows ? rows.length > 1 && mine === 0 && p > 0 : n >= 2; if (played) store.game(def.id, win); n || win ? sfx.win() : sfx.lose();
    root.append(ending(c, { G, def, p, n, R, rows, mine, kept, win, api, played })); root.querySelectorAll('.gready').forEach((x) => x.remove()); if (kept) import('../net/scores.js').then((m) => m.publish());
  }

  loaded = Promise.resolve(def.load?.(c)).catch((e) => { console.error(e); fill(area, h('p.muted', { style: { padding: '30px 18px' } }, 'The game did not load. Check your connection, then close it and open it again.')); return new Promise(() => {}); });
  if (solo) begin(false); else { offs.push(room.onState(onState)); share(); onState(); }
  return { destroy() { dead = true; clearInterval(loop); clearTimeout(queued); clearTimeout(mt); offs.forEach((f) => f()); def.stop?.(); root.remove(); } };
}

/** Somebody to beat: the next one above your best on the board you saw last, or else your own best. */
function target(id, cap) {
  const mine = pts.bestWeek(id); let up = null; try { up = pts.ranking(JSON.parse(localStorage.getItem('metabolis:board:')).L.filter((r) => r && !r.me).map((r) => pts.clean({ ...r, v: 1 })), 'week', id).filter((r) => r.p > mine && r.p <= cap).pop(); } catch { /* none yet */ }
  if (up) return { id: 'ghost', ghost: true, n: up.n, a: up.a, s: up.p }; const b = pts.best(id); return b && b <= cap ? { id: 'ghost', ghost: true, n: 'Your best', a: store.s.avatar, s: b } : null;
}

/** The end of a round. */
function ending(c, { G, def, p, n, R, rows, mine, kept, win, api, played }) {
  const { room, solo, cap, o, lv } = c, vs = o.vs, by = vs ? Math.abs(p - vs.s) : 0, head = vs && played ? (p > vs.s ? `You beat ${vs.n}` : p === vs.s ? `Level with ${vs.n}` : `${vs.n} stays ahead`) : rows && rows.length > 1 ? (mine === 0 && p > 0 ? (rows.filter((r) => !r.at).length > 1 ? 'You share first place' : 'You win') : mine > 0 ? `${place(mine + 1)} of ${rows.length}` : 'The round is over') : ['Good try', 'Well done', 'Very good', 'Outstanding'][n], big = h('b.fscore', '0');
  if (played) { const t0 = performance.now(), roll = (t) => { const k = clamp((t - t0) / 900, 0, 1); big.textContent = Math.round(p * (1 - (1 - k) ** 3)); if (k < 1 && big.isConnected) requestAnimationFrame(roll); }; requestAnimationFrame(roll); } const board = h('div.fboard');
  if (kept) import('../views/board.js').then((m) => m.afterGame(board, { id: def.id, daily: !!o.daily, room: !solo }), () => {});
  const el = h('div.finale', h('div.wrap.narrow', h('p.fgame', G.title), h('h1', head), played ? [starRow(n, 46), h('p.fbig', big, h('small', `of ${cap} points`))] : null, vs && played ? h('div.vsbar', [[store.s.avatar, 'You', p], [vs.a, vs.n, vs.s]].map(([a, n, s]) => h('div' + (s >= Math.max(p, vs.s) ? '.up' : ''), avatar(a, 38), h('b', n), h('span', s), h('i', { style: { width: clamp((s / cap) * 100, 2, 100) + '%' } }))), h('p', by ? `${plural(by, 'point')} between you` : 'Not a point between you')) : null, played && kept?.better && kept.was ? h('p.fnew', `New best. It was ${kept.was}.`) : null, R.line ? h('p.fline', { html: chem(R.line) }) : null,
    rows && rows.length > 1 ? h('ol.table', rows.slice(0, 30).map((r) => h('li' + (r.me ? '.me' : ''), h('em', r.at + 1), avatar(r.a, 34), h('b', r.me ? 'You' : r.n), h('span', r.s)))) : null, !solo && rows?.length > 1 ? standing(room, 3, 2) : null, R.extra || null, R.notes?.length ? h('div.fnotes', h('h2', R.title || 'Worth remembering'), h('ul', R.notes.map((t) => h('li', typeof t === 'string' ? { html: chem(t) } : t)))) : null, board,
    byLead(room, () => h('div.fbtn', vs && played ? h('button.btn.go.big', { type: 'button', onclick: () => challenge(def.id, o, p) }, icon('duel', 20), 'Send yours back') : null, o.daily ? null : h('button.btn.big' + (vs ? '' : '.go'), { type: 'button', onclick: () => api.again() }, icon('rotate', 20), vs ? 'A new round' : 'Play again'), solo && !o.daily && !vs && n >= 2 && lv < 3 ? h('button.btn.big', { type: 'button', onclick: () => api.again({ lv: String(lv + 1) }) }, icon('bolt', 20), `Harder: ${G.levels[lv][0].toLowerCase()}`) : null, h('button.btn.big', { type: 'button', onclick: () => api.exit() }, solo ? 'Other games' : 'Back to the room')), () => h('p.muted', `${room.player(room.hostId)?.n || 'The leader'} chooses what comes next.`)),
    solo && played && !vs && !o.daily && p > 0 && shareable(o) ? h('button.btn.full.fchal', { type: 'button', onclick: () => challenge(def.id, o, p) }, icon('duel', 20), 'Challenge a friend to this round') : null,
    solo && R.lesson ? h('p.flesson', h('a', { href: R.lesson[0] }, icon('book', 20), R.lesson[1])) : null)); return el; // in a room this link would lead out of it
}

/** Points at something, says one thing, and waits until it has been done. until: a test, or 'tap' for a button. */
function coach(c, { text, at, until = 'tap', label = 'Next', top }) {
  if (c.dead) return new Promise(() => {}); if (c.skipped) return Promise.resolve(); // a game that was closed waits here for ever, so that nothing goes on behind the page
  return new Promise((done) => {
    const el = h('div.guide' + (top ? '.high' : ''), h('p', { html: chem(text) })), ring = h('i.guide-ring', { hidden: true }); let t = 0, over = false; const end = () => { if (over) return; over = true; clearInterval(t); el.remove(); ring.remove(); if (!c.dead) done(); }, skip = h('button.x', { type: 'button', onclick: () => { sfx.tap(); c.skipped = true; end(); } }, 'Skip');
    el.append(h('div.gnav', until === 'tap' ? h('button.btn.go', { type: 'button', onclick: () => { sfx.tap(); end(); } }, label) : null, label === 'Next' ? skip : null)); c.root.append(el, ring);
    const place = () => { const e = typeof at === 'function' ? at() : at; if (!e?.isConnected) { ring.hidden = true; return; } const b = e.getBoundingClientRect(), r = c.root.getBoundingClientRect(); ring.hidden = false; Object.assign(ring.style, { left: b.left - r.left - 5 + 'px', top: b.top - r.top - 5 + 'px', width: b.width + 10 + 'px', height: b.height + 10 + 'px' }); }; place();
    t = setInterval(() => { if (c.dead) return end(); place(); if (typeof until === 'function' && until()) { sfx.ok(); end(); } }, 80);
  });
}
export { reduced, plural };
