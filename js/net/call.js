// A live lecture: voice and pictures between the people already in a room. There are three ways from phone to phone:
//
//   straight      over the lines that board.js keeps open. It costs nothing and needs nobody, but it has one hard consequence: a speaker sends a
//                 separate copy to every single listener. Five listeners is five uploads. Thirty is thirty, which no phone can manage
//   video server  everybody sends one copy, and the others take it from there. It carries a class of thirty and more with live pictures, and it also
//                 works on networks that refuse calls from phone to phone. It needs a free account at Cloudflare (README, "Voice and video")
//   class server  passes on the voice and small still pictures, for whoever cannot be reached in any other way. See js/far/
//
// Up to four people are connected straight. A bigger class uses the video server when there is one. Without it the teacher reaches ten people straight
// and the others through the class server. And when the class server does not answer either, everything goes straight, as far as it will.
//
// Whatever the way, the call thins itself out as the room fills, because thirty open microphones are no lesson. It says so in plain words:
//
//   up to 6        everyone is seen and heard
//   7 to 12        the teacher and whoever has the floor are seen; everyone is still heard
//   13 to 24       only the teacher is seen; a student is heard once given the floor
//   25 and above   only the teacher is seen and heard; a hand must be raised to speak
//
// The course itself never travels as video. The teacher's page, 3D angle and quiz go as a few bytes and are drawn
// again on each student's own phone: sharper than any screen share, and nearly free on mobile data.
import { SITE } from '../config.js';
import { Far, prime, audioTag, giveBack } from '../far/far.js';
import { Line, roomName, wake } from '../far/line.js';

/** What a person sends, by how many are in the call. seen/heard 'all' means everybody, 'stage' means the teacher and whoever has the floor. wide and rate are for the straight way, where each listener costs one more copy. */
export const STEPS = [
  { upto: 6, seen: 'all', heard: 'all', wide: 320, rate: 250000, say: 'Everyone is seen and heard' },
  { upto: 12, seen: 'stage', heard: 'all', wide: 256, rate: 180000, say: 'The teacher and whoever is speaking are seen. Everyone can still be heard' },
  { upto: 24, seen: 'stage', heard: 'stage', wide: 256, rate: 150000, say: 'Only the teacher is seen. Raise your hand to speak' },
  { upto: Infinity, seen: 'stage', heard: 'stage', wide: 192, rate: 110000, say: 'A big class. Raise your hand to be seen and heard' },
];
export const stepFor = (n) => STEPS.find((s) => n <= s.upto) || STEPS[STEPS.length - 1];
export const IN = 1, MIC = 2, CAM = 4, SCREEN = 8; // what the one little number in a person's presence means
const FEW = 4, MOST = 10; // up to FEW people are connected straight. Without a video server somebody who speaks sends MOST copies, and the class server brings the voice to the others
const SLOW = 5000, REST = 180000; // how long the straight way may take before another is tried, and how long a microphone that is off stays ready
const server = () => window.__rooms ?? SITE.rooms;
/** The class server sleeps when nobody needs it. Waking it as soon as somebody opens a room spares them the wait later. */
export const wakeServer = () => wake(server());

const WIDE = 640, TALL = 480;
/** Why the camera or microphone could not be opened, in words a student can act on. */
const excuse = (e, mic, cam) => {
  const k = e?.name || '', what = mic && cam ? 'camera or microphone' : cam ? 'camera' : 'microphone';
  if (k === 'NotAllowedError') return window.self !== window.top ? `This page cannot ask for your ${what} here. Open the course in its own tab and try again.` : `You said no to the ${what}. Allow ${mic && cam ? 'them' : 'it'} in the address bar, then try again.`;
  if (k === 'NotFoundError' || k === 'OverconstrainedError') return `No ${what} was found on this device.`;
  if (k === 'NotReadableError' || k === 'AbortError') return `Another app is using the ${what}. Close it and try again.`;
  return `The ${what} could not be started here.`;
};

export function callable() {
  return !!(window.isSecureContext && window.RTCPeerConnection);
}
/** Some apps open links in a small browser of their own that has no microphone. There one can still listen. */
export const canSpeak = () => !!navigator.mediaDevices?.getUserMedia;

/** Showing a screen is for computers: phones do not allow it. */
export const canShare = () => !!navigator.mediaDevices?.getDisplayMedia && !/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

export class Call {
  constructor(room) {
    this.room = room; this.on = false; this.want = { mic: false, cam: false }; this.mine = null; this.trouble = ''; this.blocked = false; // blocked: the browser wants a tap before it lets voices play
    this.others = new Map(); // id -> the stream that comes straight from them
    this.players = new Map(); this.loud = new Map(); this.met = new Map(); this.rx = new Map(); // by id: what plays their voice, when they were last heard talking, when they came into the call, and when something last came straight from them
    this.straight = new Set(); this.sentTo = new Map(); this.sentFrom = new Map(); this.due = new Map(); this.view = { ids: new Set(), big: false }; // who is connected straight, until when I send to each of them, and since when
    this.f = new Set(); this.ears = null; this.watch = 0; this.line = this.far = null;
    this.screen = null; this.face = null; // the screen being shown, and the camera that waits meanwhile
    this.offPeers = room.onPeers?.(() => this.soon());
    this.offState = room.onState?.(() => { this.quiet(); this.apply(); });
    this.offHush = room.on?.('hush', (id, from) => { if (id === room.me && from === room.hostId && this.on && this.want.mic) { this.mic = false; this.told?.('The teacher turned your microphone off'); } });
  }
  onChange(f) { this.f.add(f); return () => this.f.delete(f); }
  tell() { this.f.forEach((g) => { try { g(this); } catch (e) { console.warn(e); } }); }
  soon() { if (!this.on || this.q) return; this.q = setTimeout(() => { this.q = 0; this.apply(); }, 50); }

  /** Who is allowed to be seen and heard by everybody, whatever the size of the room. */
  onStage(id) { return id === this.room.hostId || id === this.room.state?.floor; }
  get step() { return stepFor(this.room.players().filter((p) => p.v & IN).length || 1); }
  get live() { return this.on; }
  /** In a big class, or when the teacher wants it so, only the teacher and whoever has the floor are heard. */
  get open() { return this.step.heard === 'all' && !this.room.state?.solo; }
  /** The teacher asked for quiet: everybody's microphone goes off once. Each can switch their own on again. */
  quiet() { const n = this.room.state?.hush || 0; if (n === this.hushed) return; const first = this.hushed === undefined; this.hushed = n; if (first || !n || !this.on || this.room.isHost || !this.want.mic) return; this.want.mic = false; this.offAt = Date.now(); this.told?.('The teacher turned all microphones off'); }

  sends(kind) {
    if (!this.on) return false; const s = this.step, me = this.onStage(this.room.me);
    return kind === 'audio' ? this.want.mic && (me || this.open) : (this.want.cam || !!this.screen) && (me || s.seen === 'all');
  }
  track(kind) { return this.mine?.[kind === 'audio' ? 'getAudioTracks' : 'getVideoTracks']()[0] || null; }

  /** Comes into the call. Only what is switched on is asked for, so somebody who wants to listen is never asked for a microphone. And nobody is kept out because a microphone does not start: trouble says why, and they listen. */
  async join({ mic = true, cam = true } = {}) {
    if (this.on) return true; this.trouble = '';
    if (!this.room.wire?.media) { this.trouble = 'This room has no direct lines, so a call cannot be made here.'; this.tell(); return false; }
    if (!callable()) { this.trouble = 'This browser cannot make calls. Try Chrome, Safari or Firefox over https.'; this.tell(); return false; }
    prime(() => this.sound()); this.mine = new MediaStream(); this.want = { mic: false, cam: false }; if (mic || cam) await this.start(mic, cam); if (!this.room.open) { this.drop(); return false; }
    this.on = true; this.since = Date.now(); this.hushed = this.room.state?.hush || 0;
    this.room.wire.media.on((id, stream) => this.arrived(id, stream), (id) => this.departed(id));
    this.listen(); this.apply(); this.watch = setInterval(() => this.meter(), 250); this.reachOut(); this.awake(); document.addEventListener('visibilitychange', (this.see = () => { this.awake(); this.soon(); if (!document.hidden) this.unlock(); }));
    return true;
  }
  /** A phone that goes dark in the middle of a lecture would fall silent. */
  async awake() { try { if (this.on && !document.hidden && (!this.lamp || this.lamp.released)) this.lamp = await navigator.wakeLock?.request('screen'); if (!this.on) this.lamp?.release(); } catch { /* the battery is low: then the phone decides */ } }
  /** Opens the microphone, the camera, or both with one question. What does not start stays off. */
  async start(mic, cam) {
    const A = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, V = { width: { ideal: WIDE }, height: { ideal: TALL }, frameRate: { ideal: 24, max: 30 }, facingMode: 'user' }, M = navigator.mediaDevices; this.trouble = ''; let got = null;
    try { got = await M.getUserMedia({ audio: mic && A, video: cam && V }); } catch (e) { this.trouble = excuse(e, mic, cam); if (mic && cam) { try { got = await M.getUserMedia({ audio: A }); this.trouble = excuse(e, false, true); } catch { /* then neither */ } } }
    for (const t of got?.getTracks() || []) {
      if (!this.mine) { t.stop(); continue; } const audio = t.kind === 'audio'; this.want[audio ? 'mic' : 'cam'] = true; t.addEventListener('ended', () => { if (this.track(t.kind) === t || this.face === t) { this[audio ? 'mic' : 'cam'] = false; this.told?.(audio ? 'Your microphone was taken by another app. Tap it to switch it on again' : 'Your camera stopped'); } });
      if (!audio && this.screen) this.face = t; else this.mine.addTrack(t);
    }
    if (got && this.ears) this.listen(true);
  }
  turn(what, on) {
    const audio = what === 'mic', t = audio ? this.track('audio') : this.face || (this.screen ? null : this.track('video'));
    if (!on) { this.want[what] = false; if (!audio && t) { t.stop(); this.mine?.removeTrack(t); this.face = null; } this.offAt = Date.now(); return this.apply(); } // a camera that is off is really off, and its light goes out
    if (t?.readyState === 'live') { this.want[what] = true; return this.apply(); } if (t) this.mine.removeTrack(t); if (this.asking || !this.on) return;
    this.asking = true; this.start(audio, !audio).then(() => { this.asking = false; if (!this.want[what] && this.on) this.told?.(this.trouble); this.apply(); setTimeout(() => this.on && this.unlock(), 300); }); // an iPhone stops all players when a microphone starts
  }
  set mic(on) { this.turn('mic', !!on); }
  get mic() { return this.want.mic; }
  set cam(on) { this.turn('cam', !!on); }
  get cam() { return this.want.cam; }

  /** Tell the lines what to carry, and tell the room what this person is doing. */
  apply() {
    if (!this.on) { this.room.setCall?.(0); return; }
    const s = this.step, scale = Math.max(1, WIDE / s.wide), big = this.screen && { rate: s.upto <= 6 ? 1200000 : s.upto <= 12 ? 700000 : 350000, scale: Math.max(1, (this.screen.getSettings?.().width || 1280) / (s.upto <= 12 ? 1280 : 960)) };
    for (const t of this.mine.getAudioTracks()) t.enabled = this.want.mic;
    this.plan(); const now = Date.now();
    this.room.wire.media.send({
      stream: this.mine, to: (id) => this.sentTo.get(id) > now,
      hold: (kind) => !this.sends(kind),
      size: (kind) => (kind === 'video' ? big || { rate: s.rate, scale } : { rate: 24000 }),
    });
    this.room.wire.media.keep((id) => this.straight.has(id) && (this.onStage(id) || this.onStage(this.room.me))); // of two people only one may ring, so both must want the line
    this.reach(); this.play();
    this.room.setCall?.(IN | (this.want.mic ? MIC : 0) | (this.want.cam ? CAM : 0) | (this.screen ? SCREEN : 0));
    this.tell();
  }

  // ---- which way ------------------------------------------------------------------------------------------------
  /** Everybody else who is in the call. */
  get here() { return this.room.players().filter((p) => p.v & IN && !p.me); }
  /** Opens the line to the class server, which also leads to the video server. The call does not wait for it. */
  async reachOut() {
    if (!server()) return; const name = await roomName('m', this.room.code).catch(() => ''); if (!name || !this.on || this.far) return;
    this.line = new Line(server(), name); this.far = new Far({ line: this.line, sound: () => this.sound(), change: () => this.soon(), play: (a) => this.hear(a) }); this.room.join({ l: this.line.id }); this.apply();
  }
  /** Who is connected straight from phone to phone? Two people who can both use the video server are not, unless the class is very small. Both sides come to the same answer. */
  plan() {
    const now = Date.now(), P = this.here, ids = new Set(P.map((p) => p.id)), far = this.far, few = P.length < FEW, lines = new Set(this.room.wire.media.lines), wait = P.length > MOST && server() && now - this.since < 6000; // in a big class it is worth a moment to see whether the class server answers, before thirty phones call each other
    for (const m of [this.met, this.sentTo, this.sentFrom, this.rx, this.loud]) for (const id of m.keys()) if (!ids.has(id)) m.delete(id);
    this.straight = new Set(); const mine = [], rest = [], send = (id) => { this.sentTo.set(id, now + 12000); if (!this.sentFrom.has(id)) this.sentFrom.set(id, now); }; // for some seconds after a change both ways stand, so that nobody misses a word
    for (const p of P) {
      if (!this.met.has(p.id)) this.met.set(p.id, now); const young = now - this.met.get(p.id); if (!few && (wait || far?.F?.ok && (far.both(p.c.l) || young < 6000))) continue; // somebody who has just come in gets a moment to say whether they can use it
      this.straight.add(p.id); if (!far?.helps(p.c.l)) { send(p.id); mine.push(p.c.l); } else if (lines.has(p.id) || young < 20000) rest.push(p);
    }
    rest.sort((a, b) => (this.sentFrom.get(a.id) ?? Infinity) - (this.sentFrom.get(b.id) ?? Infinity)); for (const p of rest) if (mine.length < MOST) { send(p.id); mine.push(p.c.l); } else if (this.sentTo.get(p.id) < now) this.sentFrom.delete(p.id);
    far?.line.set({ d: rest.length && this.straight.size > MOST ? mine.filter((l) => typeof l === 'string') : null }); // the others read here that they have to take my voice from the class server
  }
  /** Should something have come straight from this person, and has it not for a while? */
  missing(key, should, came) { const now = Date.now(); if (!should || now - (came || 0) < 4000) { this.due.delete(key); return false; } if (!this.due.has(key)) this.due.set(key, now); return now - this.due.get(key) > SLOW || now - came < 60000; }
  /** Tells js/far whom I want to hear and see from there, and who needs it to hear me. */
  reach() {
    const far = this.far; if (!far) return; const now = Date.now(), all = this.step.seen === 'all', open = this.open, lines = new Set(this.room.wire.media.lines), to = [], take = [], dark = document.hidden;
    for (const p of this.here) {
      const id = p.c.l, its = typeof id === 'string' && far.line.who(id); if (!its) continue; const stage = this.onStage(p.id), d = its.d, here = this.straight.has(p.id) && !(Array.isArray(d) && !d.includes(far.line.id)), r = this.rx.get(p.id) || {}, may = stage || open, pic = !!(p.v & (CAM | SCREEN)) && (stage || all) && this.view.ids.has(p.id) && !dark;
      if (!here || !lines.has(p.id) && now - this.met.get(p.id) > SLOW) to.push(id);
      const a = may && (!here || this.missing(p.id + 'a', !!(p.v & MIC), r.a)), v = pic && (!here || this.missing(p.id + 'v', true, r.v)); if (!a && !v) continue;
      take.push({ id, a, mic: !!(p.v & MIC), v: v && !(p.v & SCREEN) ? (this.view.big || stage ? 2 : 1) : 0, s: v && !!(p.v & SCREEN), first: p.id === this.room.hostId, talk: !!its.k });
    }
    const voice = this.sends('audio') ? this.track('audio') : null, pic = this.sends('video');
    far.round({ to, take, voice, rest: this.want.mic ? null : this.track('audio'), camera: pic && !this.screen && this.want.cam ? this.track('video') : null, screen: pic ? this.screen : null, talk: !!this.loud.get(this.room.me) });
    if (this.room.isHost) { const out = [...this.room.all].filter(([id, p]) => p.c?.l && this.room.bars(id) === 'out' && far.line.people.has(p.c.l)).map(([, p]) => p.c.l); if (out.length) this.line.rule({ own: (this.own ||= crypto.randomUUID()), out }); } // whoever was shown out also loses the way through the servers
  }
  /** What the page shows of the others, so that no picture comes in for nothing. big: there is room for a good one. */
  look(ids, big) { if (big === this.view.big && ids.length === this.view.ids.size && ids.every((x) => this.view.ids.has(x))) return; this.view = { ids: new Set(ids), big }; this.soon(); }

  /** Show this computer's screen in place of the camera, or go back. Gives false when nothing was chosen. */
  async share() {
    if (!this.live) return false; if (this.screen) { this.unshare(); return true; } let t; try { t = (await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 6, max: 12 }, width: { max: 1600 } }, audio: false })).getVideoTracks()[0]; } catch { return false; } if (!t || !this.live) { t?.stop(); return false; }
    try { t.contentHint = 'detail'; } catch { /* only a hint */ } this.face = this.track('video'); this.screen = t; if (this.face) this.mine.removeTrack(this.face); this.mine.addTrack(t); t.addEventListener('ended', () => this.unshare()); this.apply(); return true;
  }
  unshare() { const t = this.screen; if (!t) return; this.screen = null; t.stop(); this.mine?.removeTrack(t); if (this.face && this.mine) this.mine.addTrack(this.face); this.face = null; if (this.on) this.apply(); }

  arrived(id, stream) { this.others.set(id, stream); this.soon(); this.tell(); }
  departed(id) { if (this.others.delete(id)) { this.ears?.cut(id); this.play(); this.tell(); } }

  // ---- hearing --------------------------------------------------------------------------------------------------
  /** Voices play here, apart from the pictures. So nobody falls silent when their picture is not on the page, and nobody is heard twice while two ways stand. */
  play() {
    for (const [id, s] of this.others) {
      const t = s.getAudioTracks()[0]; if (!t) continue; let a = this.players.get(id); if (!a) this.players.set(id, (a = audioTag())); if (a.voice !== t.id) { a.voice = t.id; a.srcObject = new MediaStream([t]); this.hear(a); }
      const p = this.room.player(id); a.muted = !p || !!this.far?.live(p.c.l) || !(this.onStage(id) || this.open);
    }
    for (const [id, a] of this.players) if (!this.others.has(id)) { this.players.delete(id); a.voice = ''; giveBack(a); }
  }
  hear(a) { a.play().then(() => { if (this.blocked) { this.blocked = false; this.tell(); } }, (e) => { if (e.name === 'NotAllowedError' && !this.blocked) { this.blocked = true; this.tell(); } }); }
  /** After a tap: starts the voices that the browser has held back. */
  unlock() { this.blocked = false; this.sound(); for (const a of this.players.values()) this.hear(a); this.far?.unlock(); this.tell(); }
  sound() { const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return null; this.ctx ||= new Ctx(); if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return this.ctx; }
  /** How loud each person is, so the room can show who is talking without anybody pressing anything. */
  listen(again) {
    const ctx = this.sound(); if (!ctx) return;
    if (!this.ears) {
      const taps = new Map();
      this.ears = {
        add(id, stream) {
          if (taps.has(id) || !stream.getAudioTracks().length) return;
          try { const src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser(); an.fftSize = 512; an.smoothingTimeConstant = .7; src.connect(an); taps.set(id, { an, buf: new Uint8Array(an.fftSize), src }); } catch { /* a stream with no sound */ }
        },
        cut(id) { const t = taps.get(id); if (!t) return; try { t.src.disconnect(); } catch { /* already gone */ } taps.delete(id); },
        read(id) { const t = taps.get(id); if (!t) return 0; t.an.getByteTimeDomainData(t.buf); let sum = 0; for (const v of t.buf) { const d = (v - 128) / 128; sum += d * d; } return Math.sqrt(sum / t.buf.length); },
        stop() { for (const id of [...taps.keys()]) this.cut(id); },
      };
    }
    if (again) this.ears.cut(this.room.me); if (this.mine) this.ears.add(this.room.me, this.mine);
  }
  meter() {
    let moved = false; const now = Date.now(), me = this.room.me, far = this.far, lv = this.room.wire?.media?.levels || {};
    // A voice counts as talking while it is above the line, and for a moment after, so a seat does not flicker between words.
    const mark = (id, loud) => { if (loud) { if (!this.loud.get(id)) moved = true; this.loud.set(id, now); } else if (this.loud.get(id) && now - this.loud.get(id) > 900) { this.loud.set(id, 0); moved = true; } };
    mark(me, this.want.mic && this.ears ? this.ears.read(me) > .045 : false);
    for (const p of this.here) {
      const l = p.c.l, v = lv[p.id], s = this.others.get(p.id); // a browser that does not tell how loud a line is: listen to the stream itself
      if (far && far.line.people.has(l) && (far.live(l) || !this.straight.has(p.id))) mark(p.id, far.loud(l) > .02 || !!far.line.people.get(l)?.k); else if (v > 0) mark(p.id, v > .02); else if (s) { this.ears?.add(p.id, s); mark(p.id, (this.ears?.read(p.id) || 0) > .045); }
    }
    this.n = (this.n || 0) + 1; if (this.n % 8 === 0) this.flow(); if (this.n % 4 === 0) this.apply(); else if (moved) this.tell();
    const t = this.track('audio'); if (t && !this.want.mic && !this.asking && now - (this.offAt || 0) > REST) { t.stop(); this.mine.removeTrack(t); this.ears?.cut(me); }
  }
  /** When did something last come straight from each person? */
  async flow() { const now = Date.now(), f = await this.room.wire.media.flow?.().catch(() => null); for (const id in f || {}) { const x = f[id], r = this.rx.get(id) || {}; if (!x) continue; if (x.heard > (r.heard || 0)) r.a = now; if (x.seen > (r.seen || 0)) r.v = now; r.heard = x.heard; r.seen = x.seen; this.rx.set(id, r); } }

  /** Everyone in the room, with what the call knows about them.
   *  cam and mic are what that person has switched on; shown and audible are whether the room is big enough to carry it. */
  seats() {
    const floor = this.room.state?.floor, s = this.step, far = this.far, now = Date.now();
    return this.room.players().map((p) => {
      const me = p.id === this.room.me, stage = this.onStage(p.id), l = p.c.l, cam = me ? this.want.cam : !!(p.v & CAM), mic = me ? this.want.mic : !!(p.v & MIC), here = me ? this.live : !!(p.v & IN), screen = me ? !!this.screen : !!(p.v & SCREEN);
      const other = me ? null : far?.picture(l, screen ? 's' : 'v'), mine = this.others.get(p.id), seen = this.rx.get(p.id)?.v, fresh = now - (seen || 0) < 6000 || !seen && !other && this.straight.has(p.id) && mine?.getVideoTracks()[0]?.muted === false, still = me || other || fresh ? null : far?.still(l) || null;
      return {
        ...p, me, floor: p.id === floor, stage, here, cam, mic, screen,
        shown: (cam || screen) && here && (me || stage || s.seen === 'all'),
        audible: mic && here && (me || stage || this.open),
        stream: me ? this.mine : other && !(fresh && this.straight.has(p.id)) ? other : (fresh && mine) || null, still, loud: !!this.loud.get(p.id),
      };
    });
  }

  /** The teacher gives one student the floor, or takes it back with null. */
  floorTo(id) { if (this.room.isHost) this.room.setState({ floor: id || null }); }

  drop() { this.face?.stop(); this.face = this.screen = null; this.mine?.getTracks().forEach((t) => t.stop()); this.mine = null; this.want = { mic: false, cam: false }; }
  leave() {
    if (!this.on) return; this.on = false; clearInterval(this.watch); clearTimeout(this.q); this.q = 0; document.removeEventListener('visibilitychange', this.see); this.lamp?.release?.().catch(() => {}); this.lamp = null;
    try { this.room.wire.media.send(null); this.room.wire.media.on(null, null); this.room.wire.media.keep(null); } catch { /* the room may already be shut */ }
    this.far?.end(); this.line?.close(); this.far = this.line = null; if (this.room.open) this.room.join({ l: null });
    this.drop(); this.others.clear(); this.play(); for (const m of [this.loud, this.met, this.rx, this.sentTo, this.sentFrom, this.due]) m.clear(); this.straight.clear(); this.blocked = false;
    this.ears?.stop(); this.ears = null; this.room.setCall?.(0); this.tell();
  }
  close() { this.leave(); this.offPeers?.(); this.offState?.(); this.offHush?.(); this.f.clear(); this.ctx?.close().catch(() => {}); this.ctx = null; }
}

/** One call per room, so that two parts of the page never open the camera twice. */
const held = new WeakMap();
export function callFor(room) { let c = held.get(room); if (!c) held.set(room, (c = new Call(room))); return c; }
