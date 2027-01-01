// Voices and pictures between people who are not connected straight from phone to phone. They go one of two ways:
//   video     by a video server (sfu.js): each phone sends one copy, however many people take it. That is what makes big classes possible. Somebody has to set it up once
//   server    by the class server itself (relay.js): the voice, and small still pictures. That needs nothing, but a free server may only pass on a few gigabytes a month
// The app says what this phone has to send and whom it would like to hear and see. This file finds the way, and plays the voices. It is the same in Metabolis and PhysioQuest.
//
// In the state of the line:  sf: what I have on the video server (the card of sfu.js)   vw: { somebody: 1 I show their camera small, 2 large, + 4 I want their screen }
import { Sfu } from './sfu.js';
import { Relay } from './relay.js';
const now = () => Date.now(), EARS = 16, LATE = 4000, none = () => {};      // EARS: how many open microphones one phone takes at once. LATE: how long the video server gets before the class server helps
/** What somebody says about the video server: { a, v, w, s }, each [connection, proof, name]. Or null. v is their camera, w a small version of it. */
const card = c => { if (!c || c.r !== 1) return null; const e = x => Array.isArray(x) && x.length === 3 && x.every(q => typeof q === 'string' && q.length < 90) ? x : undefined; return { a: e(c.a), v: e(c.v), w: e(c.w), s: e(c.s) }; };
const ways = L => [{ urls: 'stun:stun.cloudflare.com:3478' }, ...L.filter(s => /^turns?:/.test([s?.urls].flat()[0] || ''))];      // the video server itself has a public address. A phone needs only to learn its own, or a TURN server that passes everything on
/** The players for voices. An iPhone lets a sound start only in a tap, or later when that player was started once in a tap. So the button that joins the call calls prime, which starts a few with silence. */
const pool = []; let still = null, from = null;
const player = () => { const a = document.createElement('audio'); a.autoplay = true; a.hidden = true; a.setAttribute('playsinline', ''); document.body.append(a); return a; };
export function prime(sound, n = 8) { try { const c = sound(); if (c !== from) { still = c.createMediaStreamDestination().stream; from = c; for (const a of pool.splice(0)) a.remove(); } } catch { return; } while (pool.length < n) { const a = player(); a.srcObject = still; a.play().catch(none); pool.push(a); } }
export const audioTag = () => pool.pop() || player();
export const giveBack = a => { a.srcObject = still; a.muted = false; if (pool.length < 12) pool.push(a); else a.remove(); };

export class Far {
  /** line: see line.js. sound(): an AudioContext. change(): something to hear or see is different now. play(a): starts an audio element, if the app has its own way to do that */
  constructor({ line, sound, change, play }) {
    Object.assign(this, { line, change, sound, F: null, els: new Map(), slow: new Map(), stills: new Map(), spoke: new Map(), used: 0, over: false, play: play || (a => a.play().catch(none)) });
    this.R = new Relay({ sound, codec: new URL('../../vendor/voice/voice.wasm', import.meta.url), voice: s => { this.hang('relay', s); this.tell(); }, picture: (id, b) => this.still_(id, b), state: () => this.again(), key: () => setTimeout(() => !this.over && this.R.live && this.R.start(line.at), 900) });
    this.off = [line.on('news', w => { if (w === 'in') this.F?.remind(); this.again(); this.tell(); }), line.on('change', () => this.again())]; this.beat = setInterval(() => this.again(), 1000); this.meter = setInterval(() => this.measure(), 4000); this.pcs = new WeakMap();
    this.wake = () => { if (!document.hidden) { this.F?.wake(); this.again(); } }; document.addEventListener('visibilitychange', this.wake); addEventListener('online', this.wake);
  }
  tell() { if (this.telling || this.over) return; this.telling = true; queueMicrotask(() => { this.telling = false; if (!this.over) this.change?.(); }); }
  again() { if (this.q || this.over || !this.last) return; this.q = setTimeout(() => { this.q = 0; if (!this.over) this.round(this.last); }, 30); }

  // ---- what the app can ask
  /** Is there a line to the class server, so that people can be reached this way at all? */
  get on() { return this.line.up || !!this.F?.ok && this.line.can >= 3; }
  card(id) { return card(this.line.who(id)?.sf); }
  /** Can this person and I both use the video server? */
  both(id) { return !!this.F?.ok && !!this.card(id); }
  /** May the class server itself pass on a voice to or from this person? */
  helps(id) { return this.line.can >= 2 && !this.line.spent && this.R.ok !== false && this.line.people.has(id); }
  /** Does this voice arrive now? */
  live(id, w = 'a') { return !!this.F?.live(this.card(id)?.[w]) || w === 'a' && this.R.a.includes(id) && (this.R.gaps[id]?.ms || 0) > 0; }
  /** How a person's voice reaches me: 'video', 'server' or ''. */
  way(id) { return this.both(id) ? 'video' : this.helps(id) ? 'server' : ''; }
  /** The camera (v) or screen (s) of somebody as a stream, or null. And the last still picture, or null. */
  picture(id, w = 'v') { const c = this.card(id), F = this.F; if (!c || !F) return null; if (w === 's') return F.got(c.s, true); const big = (this.wish?.[id] & 3) > 1; return F.got(big ? c.v : c.w, true) || F.got(big ? c.w : c.v, true); }
  /** Is my own connection too weak for moving pictures at the moment? Then the voices come first, and still pictures take their place. */
  get weak() { return (this.F?.level || 0) > 1; }
  still(id) { return this.stills.get(id) || null; }
  /** A voice from the video server as a track, or null, for somebody who passes it on. And all the voices together that the class server brings. */
  track(id) { return this.els.get(id)?.srcObject?.getAudioTracks()[0] || null; }
  get relayed() { return this.R.a.length ? this.track('relay') : null; }
  /** While this is true the voices arrive but make no sound here. */
  set silent(x) { if (x === !!this.dumb) return; this.dumb = x; for (const a of this.els.values()) a.muted = x; }

  // ---- the round: called by the app when something has changed, and every second from here
  /** to: the ids of those who depend on this way to hear me. voice: my microphone while I speak; rest: the same while it is muted, with its track switched off.
   *  camera, screen: tracks or nothing. take: whom I want from here: { id, a: may be heard, mic: the microphone is on, v: 0, 1 small, 2 large, s: the screen, first, talk } */
  round(o) {
    if (this.over) return; this.last = o; const L = this.line, me = L.id, t = now();
    if (L.can >= 3 && !this.F) this.F = new Sfu({ ask: (op, d) => L.ask(op, d), ice: async () => ways(await L.ice()), change: () => { this.say(); this.again(); this.tell(); } }), this.tell(); else if (L.can < 3 && L.up && this.F) { this.F.close(); this.F = null; this.slow.clear(); } const F = this.F, has = id => F?.ok ? this.card(id) : null;
    // what I send. A voice stays there for a while after it was muted, so that the next first word is not lost. A picture goes out only while somebody shows it
    let cam = 0, scr = 0; if (F?.ok) for (const s of L.people.values()) { const b = s.sf && s.vw && typeof s.vw === 'object' ? s.vw[me] | 0 : 0; cam |= b & 3; scr |= b & 4; } if (cam & 1) this.weeAt = t; if (cam & 2) this.bigAt = t; if (scr) this.scrAt = t; if (o.voice) this.voiceAt = t;
    const on = at => t - (at || 0) < 20000, mic = o.voice || (o.rest && F?.mine.a?.track === o.rest && t - (this.voiceAt || 0) < 90000 ? o.rest : null);
    F?.send({ a: mic && o.to.some(has) ? { track: mic, kb: 28 } : null, v: o.camera && on(this.bigAt) ? { track: o.camera, kb: 420, fps: 18, scale: this.scale(o.camera, 360) } : null, w: o.camera && on(this.weeAt) ? { track: o.camera, kb: 110, fps: 12, scale: this.scale(o.camera, 180) } : null, s: o.screen && on(this.scrAt) ? { track: o.screen, kb: 900, fps: 8, scale: this.scale(o.screen, 1080) } : null });
    // what I take
    const T = o.take.filter(p => L.who(p.id)), A = [], V = [], ra = [], rv = [], wish = {}, here = new Set(); for (const p of T) if (p.talk || p.first) this.spoke.set(p.id, t);
    const ears = T.filter(p => p.a).sort((x, y) => !!y.first - !!x.first || (this.spoke.get(y.id) || 0) - (this.spoke.get(x.id) || 0)).slice(0, EARS); for (const p of ears) { const c = has(p.id); if (c?.a) A.push([...c.a, 0]); if (p.mic && this.late(p.id, 'a', c, F?.live(c?.a))) ra.push(p.id); }
    const weak = F?.level || 0; for (const p of T) {
      if (!p.v && !p.s) continue; const c = has(p.id); if (weak > 1 && c) { rv.push(p.id); continue; } const big = p.v > 1 && !weak, want = big ? 'v' : 'w', was = big ? 'w' : 'v'; wish[p.id] = (p.v ? big ? 2 : 1 : 0) | (p.s ? 4 : 0);
      if (p.v && c?.[want]) V.push([...c[want], 1]); if (p.v && c?.[was] && F.live(c[was]) && !F.live(c[want])) V.push([...c[was], 1]); if (p.s && c?.s) V.push([...c.s, 1]);      // the old size stays until the new one is there
      if (p.s ? this.late(p.id, 's', c, F?.live(c?.s)) : this.late(p.id, 'v', c, F?.live(c?.v) || F?.live(c?.w))) rv.push(p.id);
    }
    F?.take([...A, ...V]); this.wish = wish; this.talk = o.talk; this.say();
    for (const p of ears) { const s = F?.got(has(p.id)?.a); if (!s) continue; here.add(p.id); if (this.els.get(p.id)?.srcObject !== s) this.hang(p.id, s); } for (const id of [...this.els.keys()]) if (id !== 'relay' && !here.has(id)) this.unhang(id);
    const R = this.R; if (L.can < 2 || L.spent) { if (R.live) { R.end(); this.unhang('relay'); } } else { const w = L.wanted, pic = o.screen || o.camera; if (!R.live && L.up && (ra.length || rv.length || w.a && o.voice || w.v && pic)) R.start(L.at); R.want(ra, rv.slice(0, 4)); R.speak(w.a ? o.voice : null); this.shots(w.v ? pic : null, w.v, !!o.screen); }
    for (const [id, u] of this.stills) if (!rv.includes(id)) { this.stills.delete(id); setTimeout(() => URL.revokeObjectURL(u), 900); }
  }
  scale(track, side) { const { width: w = 640, height: h = 480 } = track.getSettings?.() || {}; return Math.max(1, Math.round(Math.min(w, h) / side * 100) / 100); }
  say() { const s = this.F?.card || null, w = this.wish || {}, k = JSON.stringify([s, w, this.talk]); if (k === this.said) return; this.said = k; this.line.set({ sf: s, vw: Object.keys(w).length ? w : null, k: this.talk ? 1 : null }); }
  /** Has the video server not brought this, and will it not in a moment? Then the class server has to help. Where it helps already, it goes on until the other way stands. */
  late(id, w, c, live) { const k = id + w, t = now(); if (!c) { this.slow.delete(k); return true; } if (live) { this.slow.delete(k); return false; } if ((w === 'a' ? this.R.a : this.R.v).includes(id)) return true; if (!this.slow.has(k)) this.slow.set(k, t); return t - this.slow.get(k) >= LATE; }

  // ---- hearing
  hang(id, s) { let a = this.els.get(id); if (!a) this.els.set(id, a = audioTag()); a.srcObject = s; a.muted = !!this.dumb; this.play(a); this.tell(); }
  unhang(id) { const a = this.els.get(id); if (!a) return; this.els.delete(id); giveBack(a); this.tell(); }
  /** After a tap: starts what the browser has held back. */
  unlock() { for (const a of this.els.values()) if (a.srcObject) this.play(a); }
  /** How loud a voice from the video server is at this moment, 0 to 1. */
  loud(id) { const e = this.F?.find(this.card(id)?.a); if (!e) return 0; for (const r of e.line.pc.getReceivers()) if (r.track === e.stream?.getTracks()[0]) return r.getSynchronizationSources?.()[0]?.audioLevel || 0; return 0; }

  // ---- still pictures
  still_(id, b) { const old = this.stills.get(id); this.stills.set(id, URL.createObjectURL(b)); if (old) setTimeout(() => URL.revokeObjectURL(old), 900); this.tell(); }
  shots(track, n, screen) {                        // about one a second, fewer when many look, because the class server may only send a few gigabytes a month
    const ms = !track ? 0 : screen ? 3000 : n < 4 ? 1200 : n < 12 ? 2500 : 5000; if (ms === this.shot && track === this.shown) return; this.shot = ms; this.shown = track; clearInterval(this.shotT); if (!ms) { this.eye = null; return; } const v = this.eye = document.createElement('video'); v.muted = true; v.setAttribute('playsinline', ''); v.srcObject = new MediaStream([track]);
    const go = async () => { if (v.paused) await v.play().catch(none); if (this.eye === v) this.R.picture(v, screen ? 640 : 160); }; this.shotT = setInterval(go, ms); go();
  }
  async measure() {                                // how many bytes have gone this way
    for (const pc of this.F?.pcs || []) try { let n = 0, pair = 0; (await pc.getStats()).forEach(x => { if (x.type === 'transport') n += (x.bytesSent || 0) + (x.bytesReceived || 0); else if (x.type === 'candidate-pair' && (x.nominated || x.selected)) pair += (x.bytesSent || 0) + (x.bytesReceived || 0); }); n ||= pair; this.used += Math.max(0, n - (this.pcs.get(pc) || 0)); this.pcs.set(pc, n); } catch { /* closed meanwhile */ }
    const r = this.R.up + this.R.down; this.used += Math.max(0, r - (this.ru || 0)); this.ru = r;
  }
  end() {
    if (this.over) return; this.over = true; clearInterval(this.beat); clearInterval(this.meter); clearInterval(this.shotT); clearTimeout(this.q); this.eye = null; this.off.forEach(f => f()); document.removeEventListener('visibilitychange', this.wake); removeEventListener('online', this.wake); this.F?.close(); this.R.end();
    for (const id of [...this.els.keys()]) this.unhang(id); for (const u of this.stills.values()) URL.revokeObjectURL(u); this.stills.clear(); this.line.set({ sf: null, vw: null, k: null });
  }
}
