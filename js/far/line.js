// The line to the class server: server.js of Bodybase, which these three apps share. Calls need it, and phones that cannot reach each other.
// Everybody who uses it for the same class is together in a room there. Each has a small state that the others see, and they can send each other messages.
// The server sleeps when nobody needs it and then takes up to a minute to answer. Nothing waits for it: what it adds simply comes a little later.
//
//   L = new Line(server, room)            server: for instance bodybase-rooms.onrender.com. room: see roomName
//   L.on('change' | 'news' | 'hear' | 'out', f)      somebody's state changed; the server can do more or less than before, or needs something from me; a message (from, data); not welcome here
//   L.id, L.people (id -> state), L.who(id), L.set(patch), L.tell(to, data), L.close()
import { diff, patch } from './patch.js';
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => (b % 36).toString(36)).join(''), local = a => /^(localhost|127\.|\[::1\])/.test(a), HI = '{"t":"hi"}', STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const SLIP = 'bodybase.relay', kept = () => { try { return localStorage.getItem(SLIP) || ''; } catch { return ''; } }, keep = v => { try { localStorage.setItem(SLIP, v); } catch { /* private mode */ } };      // what the server has passed on this month, signed by it. A free server forgets this when it sleeps, so phones keep it
/** One small request wakes a server that sleeps. Ask when somebody opens a room, and it is ready when the call starts. */
export const wake = server => { if (server && navigator.onLine) fetch(`http${local(server) ? '' : 's'}://${server}/healthz`, { cache: 'no-store', mode: 'no-cors' }).catch(() => {}); };
/** The name of a class on the class server. It does not give the code of the room away. app: one letter */
export async function roomName(app, code) { const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${app} ${code}`))); return app + [...b.slice(0, 11)].map(x => (x % 36).toString(36)).join(''); }

export class Line {
  constructor(server, room) {
    Object.assign(this, { server, room, id: rnd(12), people: new Map(), ghosts: new Map(), mine: {}, sent: {}, up: false, can: 0, video: null, wanted: { a: 0, v: 0 }, spent: false, key: '', f: {}, asks: new Map(), n: 0, tries: 0, over: false, law: null, pass: rnd(16), heard: 0 });
    this.url = `ws${local(server) ? '' : 's'}://${server}/ws`; this.beat = setInterval(() => this.text(HI, true), 24e4);      // somebody who only listens still counts, so the server stays awake
    this.back = () => { if (document.hidden || this.over) return; this.tries = 0; if (!this.ws || this.ws.readyState > 1) return this.dial(); if (!this.up) return; const w = this.ws, t = Date.now(); w.send(HI); setTimeout(() => { if (w === this.ws && !this.over && this.heard < t) this.dial(); }, 5000); };      // the phone was put away or has changed network: look at once whether the line still stands
    addEventListener('online', this.back); document.addEventListener('visibilitychange', this.back); this.dial();
  }
  on(t, f) { (this.f[t] ||= new Set()).add(f); return () => this.f[t].delete(f); }
  fire(t, ...x) { for (const f of [...(this.f[t] || [])]) try { f(...x); } catch (e) { console.warn(e); } }
  text(m, raw) { if (this.ws?.readyState !== 1 || !this.up) return false; this.ws.send(raw ? m : JSON.stringify(m)); return true; }
  deny(n, no, why) { const a = this.asks.get(n); if (!a) return; this.asks.delete(n); clearTimeout(a.t); a.no(Object.assign(new Error(why || no), { no })); }
  down() { const was = this.up; this.up = false; for (const n of [...this.asks.keys()]) this.deny(n, 'line', 'the line to the class server broke'); if (was) this.fire('news'); }

  dial() {
    clearTimeout(this.again); if (this.over) return; const old = this.ws; if (old) { old.onclose = old.onmessage = old.onopen = null; old.close(); } this.down(); let w; try { w = this.ws = new WebSocket(this.url); } catch { return; } const late = setTimeout(() => w === this.ws && !this.up && this.dial(), 9e4);
    w.onopen = () => { w.send(JSON.stringify({ t: 'join', room: this.room, id: this.id, s: this.mine, k: this.pass, u: kept() })); this.sent = JSON.parse(JSON.stringify(this.mine)); };
    w.onclose = () => { clearTimeout(late); if (w !== this.ws || this.over) return; this.down(); this.again = setTimeout(() => this.dial(), Math.min(20000, 600 * 2 ** this.tries++) * (.8 + .4 * Math.random())); };
    w.onmessage = e => {
      this.heard = Date.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (m.u) keep(m.u); const { t } = m;
      if (t === 'up') { for (const x of m.p || []) this.people.set(x.id, x.s || patch(this.people.get(x.id) || {}, x.d)); for (const x of m.gone || []) { this.ghosts.set(x, { s: this.people.get(x), at: Date.now() }); this.people.delete(x); } for (const [id, g] of this.ghosts) if (Date.now() - g.at > 10000) this.ghosts.delete(id); this.fire('change'); }
      else if (t === 'to') this.fire('hear', m.from, m.d); else if (t === 'sfu') { if (m.no) return this.deny(m.n, m.no, m.why); const a = this.asks.get(m.n); if (a) { this.asks.delete(m.n); clearTimeout(a.t); a.ok(m); } }
      else if (t === 'ice') this.iced?.(m.s); else if (t === 'want') { this.wanted = { a: +m.a || 0, v: +m.v || 0 }; this.fire('news'); } else if (t === 'spent') { this.spent = true; this.fire('news'); } else if (t === 'u') { if (m.can) { this.can = +m.can; this.fire('news'); } }
      else if (t === 'peers') { clearTimeout(late); Object.assign(this, { up: true, tries: 0, can: +m.can || 0, many: !!m.many, video: m.video || null, spent: !!m.spent, key: m.key || '', wanted: { a: 0, v: 0 } }); for (const [id, s] of this.people) this.ghosts.set(id, { s, at: Date.now() }); this.people = new Map((m.peers || []).filter(x => x.id !== this.id).map(x => [x.id, x.s])); if (this.law) this.text({ t: 'rule', ...this.law }); this.push(); this.fire('news', 'in'); this.fire('change'); }
      else if (t === 'full' || t === 'locked' || t === 'out') { this.close(); this.fire('out', t); }
    };
  }
  /** Somebody's state, also for a few seconds after they have vanished: most of them are back in a moment, and what they send by the video server has never stopped. */
  who(id) { const s = this.people.get(id), g = s ? null : this.ghosts.get(id); return s || (g && Date.now() - g.at < 10000 ? g.s : undefined); }
  /** My state, as the others see it. null takes a field away. */
  set(p) { for (const k in p) if (p[k] === null || p[k] === undefined) delete this.mine[k]; else this.mine[k] = p[k]; this.q ||= setTimeout(() => { this.q = 0; this.push(); }, 40); }
  push() { if (!this.up) return; const d = diff(this.sent, this.mine); if (d && this.text({ t: 'set', d })) this.sent = JSON.parse(JSON.stringify(this.mine)); }
  /** A message to one person, or to a list of them. At most about 13 KB. False when there is no line just now. */
  tell(to, d) { if (!Array.isArray(to) || this.many) return this.text({ t: 'to', to, d }); let ok = true; for (const x of to) ok = this.text({ t: 'to', to: x, d }) && ok; return ok; }
  /** A question about the video server, see sfu.js. */
  ask(op, d) { return new Promise((ok, no) => { const n = ++this.n; this.asks.set(n, { ok, no, t: setTimeout(() => this.deny(n, 'line', 'the class server did not answer'), 12000) }); if (!this.text({ t: 'sfu', n, op, ...d })) this.deny(n, 'line', 'no line to the class server'); }); }
  /** Servers that help two phones to find each other. */
  ice() {
    if (this.known && Date.now() - this.knownAt < 36e5) return Promise.resolve(this.known); if (!this.up) return Promise.resolve(STUN);
    return this.icing ||= new Promise(f => { const t = setTimeout(() => f(STUN), 3000); this.iced = s => { clearTimeout(t); if (Array.isArray(s) && s.length) { this.known = s; this.knownAt = Date.now(); } f(this.known || STUN); }; this.text({ t: 'ice' }); }).finally(() => { this.icing = null; });
  }
  /** What relay.js needs for its own line. */
  get at() { return { url: this.url.replace(/ws$/, 'av'), room: this.room, id: this.id, key: this.key }; }
  /** For the one who leads the class: lock (1 or 0, with in: the ids that may stay) or out: ids to show out. own is a secret of theirs that proves the room is theirs. */
  rule(r) { this.law = { ...this.law, ...r, out: undefined }; this.text({ t: 'rule', ...this.law, out: r.out }); }
  close() { if (this.over) return; this.over = true; this.down(); clearInterval(this.beat); clearTimeout(this.q); clearTimeout(this.again); removeEventListener('online', this.back); document.removeEventListener('visibilitychange', this.back); const w = this.ws; this.ws = null; if (w) { w.onclose = w.onmessage = w.onopen = null; w.close(); } }
}
