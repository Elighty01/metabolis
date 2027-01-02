// Rooms: a handful of people sharing one small state, live.
//
// Every person publishes one small object (their "presence"). Nothing else is ever sent:
//   n name, a avatar, h hand raised, H "I am the host" (a time), S the room's state (host only), P this player's game state,
//   o the last few messages, numbered, so that a message is simply a presence change and none is lost between updates,
//   c how this person takes part in the class { t tag of the device, q question, v answer, u how they follow }, d what they draw on the model.
// That one idea runs over four carriers:
//   Claude    window.claude room, when the page is open inside Claude and shared with the others
//   peers     board.js: public relays, and direct lines between browsers where the network allows them, on GitHub Pages and other hosts
//   device    BroadcastChannel between tabs of one browser, when nothing else is there
//   solo      no carrier at all, for a game played alone
import { cap, inClaude } from '../lib/caps.js';
import { store } from '../lib/store.js';

const text = (x, n) => (typeof x === 'string' ? x.replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, ' ').slice(0, n) : '');
const ALPHA = 'ACDEFGHJKLMNPQRTUVWXY3479';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => ALPHA[b % ALPHA.length]).join('');
export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
const own = () => ({ n: store.s.name, a: store.s.avatar }), plain = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
/** A short mark of this device, so that somebody who was shown out does not simply walk in again. It says nothing about the person. */
let tag = ''; const myTag = () => { if (tag) return tag; try { tag = localStorage.getItem('metabolis:tag') || ''; } catch { /* then it lasts as long as the page */ } if (!/^[A-Z0-9]{6}$/.test(tag)) { tag = (newCode() + newCode()).slice(0, 6); try { localStorage.setItem('metabolis:tag', tag); } catch { /* as above */ } } return tag; };

class Room {
  constructor(code, wire, { create } = {}) {
    Object.assign(this, { code, wire, kind: wire.kind, me: wire.me, all: new Map(), mine: { ...own(), c: { t: myTag() } }, state: { a: 'lobby', n: 0 }, H: 0, seq: (Math.random() * 1e6) | 0, seen: {}, open: true, link: true });
    this.f = { state: new Set(), peers: new Set(), host: new Set(), msg: {} };
    if (wire.kind === 'solo') { this.H = 1; this.ready = Promise.resolve(); return; }
    wire.start((id, p) => this.hear(id, p), (id) => { if (this.all.delete(id)) { this.settle(); this.tell(); } });
    wire.onlink = (up) => { this.link = up; this.tell(); }; wire.onback = (away) => this.rejoin(away);
    wire.push(this.mine); this.ready = new Promise((r) => { this.go = r; }); this.t0 = Date.now(); this.claimAfter = create ? 60 : wire.wait; this.timer = setInterval(() => this.settle(), 300); if (create) setTimeout(() => this.settle(), 70);
    this.offStore = store.sub(() => { if (this.mine.n !== store.s.name || this.mine.a !== store.s.avatar) this.put(own()); });
  }
  hear(id, p) {
    if (!p || typeof p !== 'object') return; const was = this.all.get(id); this.all.set(id, p);
    const o = Array.isArray(p.o) ? p.o : []; if (!was) this.seen[id] = o.length ? o[o.length - 1][0] : 0; else for (const m of o) if (Array.isArray(m) && m[0] > (this.seen[id] || 0)) { this.seen[id] = m[0]; this.fire(m[1], m[2], id); }
    this.settle(); if (!was || was.n !== p.n || was.a !== p.a || was.h !== p.h || was.P !== p.P || was.H !== p.H || was.v !== p.v || was.c !== p.c || was.d !== p.d) this.tell();
  }
  /** Agree on one host: the one who has led the room furthest, then the earliest claim. If the host vanishes the next in line takes over with the last known state. */
  settle() {
    if (!this.open || this.kind === 'solo') return; const now = Date.now(), away = now - (this.tick ?? now); this.tick = now; if (away > 6000) this.rejoin(away);
    const c = [...this.all].filter(([, p]) => p.H > 0).map(([id, p]) => [+p.S?.n || 0, p.H, id]); if (this.H) c.push([this.state.n, this.H, this.me]); c.sort((a, b) => b[0] - a[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : 1));
    const h = c[0]?.[2] || null;
    if (this.H && h !== this.me) { this.plea ??= { claim: this.H, n: 0, at: 0 }; this.H = 0; this.put({ H: null, S: null }); }
    if (!h) { this.gap ??= now; if (now < (this.hold || 0)) return; const order = [this.me, ...this.all.keys()].sort().indexOf(this.me), first = !this.known, pause = first ? this.claimAfter : this.all.has(this.hostId) ? 5000 : 700; if (now - (first ? this.t0 : this.gap) >= pause + order * 500) { this.H = now; this.put({ H: this.H, S: this.state }); this.hostId = this.me; this.known = true; this.go(); this.tell(); this.emitState(); } return; }
    this.gap = null; const changed = this.hostId !== h; this.hostId = h; if (!this.known) { this.known = true; this.go(); }
    if (h !== this.me) { const S = this.all.get(h)?.S; if (S && typeof S === 'object' && S !== this.last) { this.last = S; this.state = S; this.emitState(); } } if (changed) this.tell();
    // Whoever led before the others did gets the lead back: ask the person who stood in, a few times, because the first message can get lost.
    const q = this.plea; if (!q) return; if (h === this.me || q.n > 3 || q.claim >= this.all.get(h)?.H || this.away > 300000) this.plea = null; else if (now - q.at > 2500) { q.n++; q.at = now; this.send('back', q.claim); }
  }
  /** Back after being out of touch, with a locked phone or no signal. Someone else may lead by now, so listen before leading again. */
  rejoin(away) { this.away = away; if (!this.H || !this.all.size) return; this.plea = { claim: this.H, n: 0, at: 0 }; this.H = 0; this.hostId = null; this.gap = null; this.hold = Date.now() + 3500; this.put({ H: null, S: null }); this.tell(); }
  fire(t, d, from) { this.f.msg[t]?.forEach((f) => { try { f(d, from); } catch (e) { console.warn(e); } }); }
  tell() { if (!this.open) return; if (this.isHost !== this.led) { this.led = this.isHost; this.f.host.forEach((f) => f()); } this.f.peers.forEach((f) => f()); }
  emitState() { this.f.state.forEach((f) => f(this.state)); }
  put(patch) { for (const k in patch) patch[k] == null ? delete this.mine[k] : (this.mine[k] = patch[k]); if (this.mine.o && JSON.stringify(this.mine).length > 3800) delete this.mine.o; this.wire.push(this.mine); }
  get isHost() { return this.kind === 'solo' || this.hostId === this.me; }
  /** Everyone here, always in the same order on every device. */
  players() { const L = [{ id: this.me, me: true, n: store.s.name, a: store.s.avatar, h: this.mine.h || 0, v: +this.mine.v || 0, P: this.live(this.mine.P), c: plain(this.mine.c), d: this.mine.d, host: this.isHost }, ...[...this.all].filter(([id]) => !this.bars(id)).map(([id, p]) => ({ id, n: text(p.n, 24) || 'Someone', a: +p.a || 0, h: +p.h || 0, v: +p.v || 0, P: this.live(p.P), c: plain(p.c), d: p.d, host: id === this.hostId }))]; return L.sort((a, b) => (a.id < b.id ? -1 : 1)); }
  /** Is this person shown out, or outside a closed door? The state keeps out (tags shown out) and in (tags let in, only while the door is closed). */
  bars(id) { if (id === this.hostId || this.kind === 'solo') return ''; const t = plain(id === this.me ? this.mine.c : this.all.get(id)?.c).t, { out, in: list } = this.state; return !t ? '' : Array.isArray(out) && out.includes(t) ? 'out' : Array.isArray(list) && !list.includes(t) ? 'shut' : ''; }
  /** Changes how this person takes part in the class. */
  join(patch) { const c = { ...plain(this.mine.c), ...patch }; for (const k in c) if (c[k] == null) delete c[k]; this.put({ c }); this.tell(); }
  live(P) { return P && typeof P === 'object' && P.n === this.state.n ? P : {}; }
  player(id) { return this.players().find((p) => p.id === id); }
  setP(P) { this.put({ P: { ...P, n: this.state.n } }); this.tell(); }
  setState(patch) { if (!this.isHost) return; this.state = { ...this.state, ...patch }; if (this.kind !== 'solo') this.put({ S: this.state }); this.emitState(); }
  send(t, d) { const o = [...(this.mine.o || []), [++this.seq, t, d]]; while (o.length > 1 && (o.length > 8 || JSON.stringify(o).length > 1100)) o.shift(); this.put({ o }); this.fire(t, d, this.me); }
  hand(up) { this.put({ h: up ? Date.now() : null }); this.tell(); }
  /** What this person is doing in the call, as one small number: 1 in the call, 2 microphone on, 4 camera on. */
  setCall(v) { if ((+this.mine.v || 0) === v) return; this.put({ v: v || null }); this.tell(); }
  pass(id) { if (!this.isHost || !this.all.has(id)) return; this.send('lead', id); }
  on(t, f) { (this.f.msg[t] ??= new Set()).add(f); return () => this.f.msg[t]?.delete(f); }
  onState(f) { this.f.state.add(f); return () => this.f.state.delete(f); }
  onPeers(f) { this.f.peers.add(f); return () => this.f.peers.delete(f); }
  /** Called when this person starts or stops leading. */
  onHost(f) { this.f.host.add(f); return () => this.f.host.delete(f); }
  leave() { if (!this.open) return; this.open = false; clearInterval(this.timer); this.offStore?.(); this.f = { state: new Set(), peers: new Set(), host: new Set(), msg: {} }; this.wire.close?.(); }
}

// ---- carriers -------------------------------------------------------------------------------------------------
async function claudeWire(code) {
  const r = await cap('room'); if (!r) return null; let g; try { g = await r.join('mb-' + code.toLowerCase()); } catch (e) { console.warn('room', e?.code); return null; }
  let hear, gone, sent = {}; const known = new Map(); const me = await new Promise((ok) => { const t = setTimeout(() => ok(null), 9000), off = g.onPeers(({ peers }) => { const m = peers.find((p) => p.sameTab); if (m) { clearTimeout(t); setTimeout(() => off(), 0); ok(m.peer); } }, () => ok(null)); }); if (!me) { g.leave(); return null; }
  return { kind: 'claude', me, wait: 1500, start(a, b) { hear = a; gone = b; this.off = g.onPeers(({ joined, updated, left }) => { for (const p of [...joined, ...updated]) if (!p.sameTab && p.kind === 'viewer' && p.presence.n) { known.set(p.peer, 1); hear(p.peer, p.presence); } for (const p of left) gone(p.peer); }); },
    push(o) { const patch = {}; for (const k in o) if (o[k] !== sent[k]) patch[k] = o[k]; for (const k in sent) if (!(k in o)) patch[k] = null; sent = { ...o }; if (Object.keys(patch).length) g.presence(patch).catch((e) => console.warn('room', e?.code)); }, close() { this.off?.(); g.leave(); } };
}
/** Sends only what changed, at most `rate` times a second, and everything to newcomers. */
function patcher(sendAll, rate = 12) { let sent = {}, cur = {}, t = 0, last = 0; const flush = () => { t = 0; last = Date.now(); const patch = {}; let any = 0; for (const k in cur) if (cur[k] !== sent[k]) { patch[k] = cur[k]; any = 1; } for (const k in sent) if (!(k in cur)) { patch[k] = null; any = 1; } sent = { ...cur }; if (any) sendAll(patch); }; return { push(o) { cur = { ...o }; if (!t) t = setTimeout(flush, Math.max(0, 1000 / rate - (Date.now() - last))); }, get full() { return cur; } }; }
const merge = (map, id, patch) => { const o = { ...(map.get(id) || {}) }; for (const k in patch) patch[k] == null ? delete o[k] : (o[k] = patch[k]); map.set(id, o); return o; };

async function peerWire(code) { try { return await (await import('./board.js')).boardWire(code); } catch (e) { console.warn('room', e); return null; } }
function deviceWire(code) {
  if (!('BroadcastChannel' in window)) return null; const me = Math.random().toString(36).slice(2, 12), ch = new BroadcastChannel('metabolis-' + code), all = new Map(), beat = new Map(), p = patcher((x) => ch.postMessage({ f: me, x }), 15); let iv; const bye = () => ch.postMessage({ f: me, bye: 1 });
  return { kind: 'device', me, wait: 700, start(hear, gone) { ch.onmessage = ({ data: d }) => { if (!d || d.f === me || (d.to && d.to !== me)) return; if (d.bye) { all.delete(d.f); beat.delete(d.f); return gone(d.f); } beat.set(d.f, Date.now()); if (d.hi) ch.postMessage({ f: me, to: d.f, x: p.full }); if (d.x) hear(d.f, merge(all, d.f, d.x)); }; ch.postMessage({ f: me, hi: 1, x: p.full }); iv = setInterval(() => { ch.postMessage({ f: me }); for (const [id, t] of beat) if (Date.now() - t > 9000) { beat.delete(id); all.delete(id); gone(id); } }, 2500); addEventListener('pagehide', bye); }, push: p.push, close() { clearInterval(iv); removeEventListener('pagehide', bye); bye(); setTimeout(() => ch.close(), 60); } };
}

/** Joins (or, with create, opens) a room. Resolves once the room knows who leads it, or rejects if there is no way to connect. */
export async function joinRoom(code, opts = {}) {
  const wire = window.__wire === 'device' ? deviceWire(code) : inClaude ? (await claudeWire(code)) || deviceWire(code) : (await peerWire(code)) || deviceWire(code); if (!wire) throw new Error('no carrier'); const r = new Room(code, wire, opts);
  r.on('lead', (id, from) => { if (from !== r.hostId) return; if (id === r.me) { r.H = Math.max(1, (r.all.get(from)?.H || Date.now()) - 1); r.put({ H: r.H, S: r.state }); } r.settle(); });
  r.on('back', (claim, from) => { if (r.isHost && Number.isFinite(claim) && claim < r.H) r.pass(from); }); await r.ready; return r;
}
/** A room for one. */
export function soloRoom() { const r = new Room('SOLO', { kind: 'solo', me: '0me', push() {} }); r.hostId = r.me; return r; }

/** The lobby everyone with the page shares: who has a room open right now. Only inside Claude, where everyone here was invited by the owner. */
export async function openRooms(onList) {
  const r = await cap('room'); if (!r) return null; const read = () => onList(r.peers().filter((p) => !p.sameTab && p.presence.r && typeof p.presence.r === 'object').map((p) => ({ code: cleanCode(p.presence.r.c), n: text(p.presence.r.n, 24), k: Math.max(1, Math.min(99, +p.presence.r.k || 1)) })).filter((x) => x.code)); const off = r.onPeers(read, () => {}); read(); return off;
}
let said = ''; export async function announce(info) { const j = JSON.stringify(info); if (j === said) return; said = j; const r = await cap('room'); r?.presence({ r: info }).catch(() => {}); }
