// Pieces that every game uses.
import { h, fill, icon, clamp } from '../lib/dom.js';
import { avatar } from '../lib/avatars.js';
import { sfx } from '../lib/sfx.js';
import { store } from '../lib/store.js';

/** Short id for score tables, so that a full room still fits in one small message. */
export const sid = (id) => String(id).slice(0, 6);
export const num = (x, a = -1e9, b = 1e9, d = 0) => (Number.isFinite(+x) ? clamp(+x, a, b) : d);
/** 3, 2, 1, Go over `host`. */
export function countdown(host, n = 3) {
  return new Promise((r) => { const b = h('b'), el = h('div.count', { 'aria-live': 'assertive' }, b); host.append(el); const step = (k) => { if (!host.isConnected) return; b.textContent = k || 'Go'; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; k ? sfx.beep() : sfx.go(); if (!k) { setTimeout(() => el.remove(), 550); return r(); } setTimeout(() => step(k - 1), 800); }; step(n); });
}
export const face = (p, size = 34) => h('span.face', { title: p.n }, avatar(p.a, size), p.host ? h('i.crown', icon('crown', 14)) : null);
/** Something the leader and the others see differently. It changes by itself when the lead passes to someone else. */
export function byLead(room, leader, others) { const el = h('div'); let shown = false; const draw = () => { if (shown && !el.isConnected) return off(); shown = true; fill(el, room.isHost ? leader() : others()); }, off = room.onHost(draw); draw(); return el; }
/** Final table. rows are sorted, best first: { n, a, me, score, detail }. Records the result once. */
export function results(host, room, api, { id, title, sub, rows, extra, score = 0, win = false, team = false }) {
  if (host.querySelector('.results')) return; store.game(id, score, win); win ? sfx.win() : sfx.lose(); const top = rows.slice(0, 3), order = team ? [] : [top[1], top[0], top[2]].filter(Boolean);
  const el = h('div.results', h('div.wrap.narrow', h('h1', title), sub ? h('p.sub', sub) : null, order.length > 1 ? h('div.podium', { style: { 'grid-template-columns': order.length < 3 ? '1fr 1.15fr' : null } }, order.map((r) => { const k = rows.indexOf(r); return h('div.p' + k, avatar(r.a, k ? 58 : 76), h('b', r.me ? 'You' : r.n), h('div', h('span', k + 1), h('small', String(r.score)))); })) : null,
    rows.length > (order.length > 1 ? 3 : 0) ? h('ol.table', { start: order.length > 1 ? 4 : 1 }, rows.slice(order.length > 1 ? 3 : 0, 30).map((r) => h('li' + (r.me ? '.me' : '') + (team ? '.crew' : ''), avatar(r.a, 36), h('b', r.me ? 'You' : r.n), team ? h('small', String(r.score)) : [r.detail ? h('small', r.detail) : null, h('span', String(r.score))]))) : null, extra || null,
    byLead(room, () => h('div.row.end', h('button.btn.go.big', { type: 'button', onclick: () => api.again() }, icon('rotate', 20), 'Play again'), h('button.btn.big', { type: 'button', onclick: () => api.exit() }, room.kind === 'solo' ? 'Other games' : 'Back to the room')), () => h('div.row.end', h('p.muted', `${room.player(room.hostId)?.n || 'The leader'} chooses what comes next.`)))));
  host.append(el); return el;
}
/** A countdown ring or bar that only needs a start time and a length. */
export function timer(secs) { const i = h('i', { style: { width: '100%' } }), el = h('div.timer', { role: 'timer' }, i), t0 = performance.now(); let warn = 0; return { el, get ms() { return performance.now() - t0; }, tick() { const l = 1 - (performance.now() - t0) / (secs * 1000); i.style.width = clamp(l * 100, 0, 100) + '%'; i.classList.toggle('low', l < .3); const s = Math.ceil(l * secs); if (l > 0 && s <= 3 && s !== warn) { warn = s; sfx.tick(); } return l > 0; } }; }
export const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${Math.floor(ms / 100) % 10}`;
