// A live lecture: voice and pictures between the people already in a room.
//
// There is no server in the middle. Media rides the direct lines that board.js keeps open, which costs nothing and
// needs no account, but it has one hard consequence: a speaker sends a separate copy to every single listener. Five
// listeners is five uploads. Forty is forty, which no phone and few offices can manage. So the call thins itself out
// as the room fills, and says so in plain words instead of quietly breaking:
//
//   up to 6        everyone is seen and heard
//   7 to 12        the teacher and whoever has the floor are seen; everyone is still heard
//   13 to 24       only the teacher is seen; a student is heard once given the floor
//   25 and above   only the teacher is seen and heard; a hand must be raised to speak
//
// The course itself never travels as video. The teacher's page, 3D angle and quiz go as a few bytes and are drawn
// again on each student's own phone: sharper than any screen share, and nearly free on mobile data.

/** How much each person may send, by how many are in the call. seen/heard 'all' means everybody, 'stage' means the teacher and whoever has the floor. */
export const STEPS = [
  { upto: 6, seen: 'all', heard: 'all', wide: 320, rate: 250000, say: 'Everyone is seen and heard' },
  { upto: 12, seen: 'stage', heard: 'all', wide: 256, rate: 180000, say: 'The teacher and whoever is speaking are seen. Everyone can still be heard' },
  { upto: 24, seen: 'stage', heard: 'stage', wide: 256, rate: 150000, say: 'Only the teacher is seen. Raise your hand to speak' },
  { upto: Infinity, seen: 'stage', heard: 'stage', wide: 192, rate: 110000, say: 'A big class. Raise your hand to be seen and heard' },
];
export const stepFor = (n) => STEPS.find((s) => n <= s.upto) || STEPS[STEPS.length - 1];
export const IN = 1, MIC = 2, CAM = 4, SCREEN = 8; // what the one little number in a person's presence means

const WIDE = 640, TALL = 480;
/** Why the camera or microphone could not be opened, in words a student can act on. */
const excuse = (e) => {
  const k = e?.name || '';
  if (k === 'NotAllowedError') return window.self !== window.top ? 'This page cannot ask for your camera here. Open the course in its own tab and try again.' : 'You said no to the camera or microphone. Allow them in the address bar, then try again.';
  if (k === 'NotFoundError' || k === 'OverconstrainedError') return 'No camera or microphone was found on this device.';
  if (k === 'NotReadableError') return 'Another app is using the camera. Close it and try again.';
  return 'The camera and microphone could not be started here.';
};

export function callable() {
  return !!(window.isSecureContext && navigator.mediaDevices?.getUserMedia && window.RTCPeerConnection);
}

/** Showing a screen is for computers: phones do not allow it. */
export const canShare = () => !!navigator.mediaDevices?.getDisplayMedia && !/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

export class Call {
  constructor(room) {
    this.room = room; this.on = false; this.want = { mic: true, cam: true }; this.mine = null; this.trouble = '';
    this.others = new Map(); // id -> { stream, loud, at }
    this.f = new Set(); this.ears = null; this.watch = 0;
    this.screen = null; this.face = null; // the screen being shown, and the camera that waits meanwhile
    this.offPeers = room.onPeers?.(() => this.apply());
    this.offState = room.onState?.(() => { this.quiet(); this.apply(); });
    this.offHush = room.on?.('hush', (id, from) => { if (id === room.me && from === room.hostId && this.on && this.want.mic) { this.mic = false; this.told?.('The teacher turned your microphone off'); } });
  }
  onChange(f) { this.f.add(f); return () => this.f.delete(f); }
  tell() { this.f.forEach((g) => { try { g(this); } catch (e) { console.warn(e); } }); }

  /** Who is allowed to be seen and heard by everybody, whatever the size of the room. */
  onStage(id) { return id === this.room.hostId || id === this.room.state?.floor; }
  get step() { return stepFor(this.room.players().filter((p) => p.v & IN).length || 1); }
  get live() { return this.on && !!this.mine; }
  /** In a big class, or when the teacher wants it so, only the teacher and whoever has the floor are heard. */
  get open() { return this.step.heard === 'all' && !this.room.state?.solo; }
  /** The teacher asked for quiet: everybody's microphone goes off once. Each can switch their own on again. */
  quiet() { const n = this.room.state?.hush || 0; if (n === this.hushed) return; const first = this.hushed === undefined; this.hushed = n; if (first || !n || !this.on || this.room.isHost || !this.want.mic) return; this.want.mic = false; this.told?.('The teacher turned all microphones off'); }

  sends(kind) {
    if (!this.mine) return false; const s = this.step, me = this.onStage(this.room.me);
    return kind === 'audio' ? this.want.mic && (me || this.open) : (this.want.cam || !!this.screen) && (me || s.seen === 'all');
  }

  async join({ mic = true, cam = true } = {}) {
    if (this.on) return true; this.want = { mic, cam }; this.trouble = '';
    if (!this.room.wire?.media) { this.trouble = 'This room has no direct lines, so a call cannot be made here.'; this.tell(); return false; }
    if (!callable()) { this.trouble = 'This browser cannot make calls. Try Chrome, Safari or Firefox over https.'; this.tell(); return false; }
    try {
      this.mine = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: cam ? { width: { ideal: WIDE }, height: { ideal: TALL }, frameRate: { ideal: 24, max: 30 }, facingMode: 'user' } : false,
      });
    } catch (e) {
      if (cam) { try { this.mine = await navigator.mediaDevices.getUserMedia({ audio: true }); this.want.cam = false; } catch (e2) { this.trouble = excuse(e2); } }
      else this.trouble = excuse(e);
      if (!this.mine) { this.tell(); return false; }
    }
    this.on = true; this.hushed = this.room.state?.hush || 0;
    this.room.wire.media.on((id, stream) => this.arrived(id, stream), (id) => this.departed(id));
    this.listen(); this.apply(); this.watch = setInterval(() => this.meter(), 250);
    return true;
  }

  /** Tell the lines what to carry, and tell the room what this person is doing. */
  apply() {
    if (!this.live) { this.room.setCall?.(0); return; }
    const s = this.step, scale = Math.max(1, WIDE / s.wide), big = this.screen && { rate: s.upto <= 6 ? 1200000 : s.upto <= 12 ? 700000 : 350000, scale: Math.max(1, (this.screen.getSettings?.().width || 1280) / (s.upto <= 12 ? 1280 : 960)) };
    for (const t of this.mine.getAudioTracks()) t.enabled = this.want.mic;
    for (const t of this.mine.getVideoTracks()) t.enabled = t === this.screen || this.want.cam;
    this.room.wire.media.send({
      stream: this.mine, to: (id) => !this.room.bars?.(id),
      hold: (kind) => !this.sends(kind),
      size: (kind) => (kind === 'video' ? big || { rate: s.rate, scale } : { rate: 24000 }),
    });
    this.room.wire.media.keep((id) => this.onStage(id));
    this.room.setCall?.(IN | (this.want.mic ? MIC : 0) | (this.want.cam ? CAM : 0) | (this.screen ? SCREEN : 0));
    this.tell();
  }

  set mic(on) { this.want.mic = !!on; this.apply(); }
  get mic() { return this.want.mic; }
  set cam(on) { this.want.cam = !!on; this.apply(); }
  get cam() { return this.want.cam; }

  /** Show this computer's screen in place of the camera, or go back. Gives false when nothing was chosen. */
  async share() {
    if (!this.live) return false; if (this.screen) { this.unshare(); return true; } let t; try { t = (await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 6, max: 12 }, width: { max: 1600 } }, audio: false })).getVideoTracks()[0]; } catch { return false; } if (!t || !this.live) { t?.stop(); return false; }
    try { t.contentHint = 'detail'; } catch { /* only a hint */ } this.screen = t; this.face = this.mine.getVideoTracks()[0] || null; if (this.face) this.mine.removeTrack(this.face); this.mine.addTrack(t); t.addEventListener('ended', () => this.unshare()); this.apply(); return true;
  }
  unshare() { const t = this.screen; if (!t) return; this.screen = null; t.stop(); this.mine?.removeTrack(t); if (this.face && this.mine) this.mine.addTrack(this.face); this.face = null; if (this.on) this.apply(); }

  arrived(id, stream) { const was = this.others.get(id); if (was) was.stream = stream; else this.others.set(id, { stream, loud: 0, at: Date.now() }); this.listen(); this.tell(); }
  departed(id) { if (this.others.delete(id)) { this.ears?.cut(id); this.tell(); } }

  /** How loud each person is, so the room can show who is talking without anybody pressing anything. */
  listen() {
    if (!this.ears) {
      const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
      const ctx = new Ctx(), taps = new Map();
      this.ears = {
        ctx, taps,
        add(id, stream) {
          if (taps.has(id) || !stream.getAudioTracks().length) return;
          try { const src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser(); an.fftSize = 512; an.smoothingTimeConstant = .7; src.connect(an); taps.set(id, { an, buf: new Uint8Array(an.fftSize), src }); } catch { /* a stream with no sound */ }
        },
        cut(id) { const t = taps.get(id); if (!t) return; try { t.src.disconnect(); } catch { /* already gone */ } taps.delete(id); },
        read(id) { const t = taps.get(id); if (!t) return 0; t.an.getByteTimeDomainData(t.buf); let sum = 0; for (const v of t.buf) { const d = (v - 128) / 128; sum += d * d; } return Math.sqrt(sum / t.buf.length); },
        stop() { for (const id of [...taps.keys()]) this.cut(id); try { ctx.close(); } catch { /* already closed */ } },
      };
    }
    this.ears.ctx.resume?.().catch(() => {});
    if (this.mine) this.ears.add(this.room.me, this.mine);
  }
  meter() {
    let moved = false, now = Date.now();
    // A voice counts as talking while it is above the line, and for a moment after, so a seat does not flicker between words.
    const mark = (keep, loud) => { if (loud) { if (!keep.loud) moved = true; keep.loud = now; } else if (keep.loud && now - keep.loud > 900) { keep.loud = 0; moved = true; } };
    this.self ??= { loud: 0 };
    mark(this.self, this.want.mic && this.ears ? this.ears.read(this.room.me) > .045 : false);
    const lv = this.room.wire?.media?.levels || {};
    for (const [id, o] of this.others) {
      const v = lv[id]; // nothing to read here, so fall back to listening to the stream itself
      if (v > 0) mark(o, v > .02);
      else { this.ears?.add(id, o.stream); mark(o, (this.ears?.read(id) || 0) > .045); }
    }
    if (moved) this.tell();
  }

  /** Everyone in the room, with what the call knows about them.
   *  cam and mic are what that person has switched on; shown and audible are whether the room is big enough to carry it. */
  seats() {
    const floor = this.room.state?.floor, s = this.step;
    return this.room.players().map((p) => {
      const o = this.others.get(p.id), me = p.id === this.room.me, stage = this.onStage(p.id);
      const cam = me ? this.want.cam : !!(p.v & CAM), mic = me ? this.want.mic : !!(p.v & MIC), here = me ? this.live : !!(p.v & IN), screen = me ? !!this.screen : !!(p.v & SCREEN);
      return {
        ...p, me, floor: p.id === floor, stage, here, cam, mic, screen,
        shown: (cam || screen) && here && (me || stage || s.seen === 'all'),
        audible: mic && here && (me || stage || this.open),
        stream: me ? this.mine : o?.stream || null, loud: !!(me ? this.self?.loud : o?.loud),
      };
    });
  }

  /** The teacher gives one student the floor, or takes it back with null. */
  floorTo(id) { if (this.room.isHost) this.room.setState({ floor: id || null }); }

  leave() {
    if (!this.on) return; this.on = false; clearInterval(this.watch);
    try { this.room.wire.media.send(null); this.room.wire.media.on(null, null); this.room.wire.media.keep(null); } catch { /* the room may already be shut */ }
    this.face?.stop(); this.face = this.screen = null; this.mine?.getTracks().forEach((t) => t.stop()); this.mine = null; this.others.clear();
    this.ears?.stop(); this.ears = null; this.self = null; this.room.setCall?.(0); this.tell();
  }
  close() { this.leave(); this.offPeers?.(); this.offState?.(); this.offHush?.(); this.f.clear(); }
}

/** One call per room, so that two parts of the page never open the camera twice. */
const held = new WeakMap();
export function callFor(room) { let c = held.get(room); if (!c) held.set(room, (c = new Call(room))); return c; }
