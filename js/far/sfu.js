// The video server, as a phone sees it. What a phone sends goes up once, however many people listen, and everybody takes what they want from there.
// The class server stands in between and holds the key to the account (sfu.js there). This file is the same in Bodybase, Metabolis and PhysioQuest.
//
//   F = new Sfu({ ask, ice, change })     ask(op, data): a question to the class server. ice(): servers that help to find a way. change(): something is different now
//   F.send({ a, v, w, s })                what I send: voice, picture, a small version of the picture, screen. Each is { track, kb, fps, scale }, or left out when it ends
//   F.take([[connection, proof, name, 1 for a picture], ...])      what I want to have. These come from the cards of the others
//   F.card                                what the others must know of me: { r: 1 I can use the video server, a: [connection, proof, name], v, w, s }, or null
//   F.got(card entry, begun)              what has arrived of it: a MediaStream, or null. begun: only once there is something to hear or see
//   F.live(card entry)                    is it running at this moment?
//   F.level                               how weak my own connection is: 0 good, 1 small pictures only, 2 no moving pictures, so that the voices get through
const RTC = globalThis.RTCPeerConnection, none = () => {}, now = () => Date.now(), nap = ms => new Promise(f => setTimeout(f, ms)), word = () => Math.random().toString(36).slice(2, 10) || 'x', name = e => e[0] + '/' + e[2];
const ABLE = !!RTC && typeof CompressionStream === 'function', LINK = 9000, WORN = 24;                      // how long a new connection may take, and how many ended sounds and pictures it may carry along before a fresh one takes its place
const flow = async (s, S) => new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new S('deflate'))).arrayBuffer());
const pack = async t => { const b = await flow(t, CompressionStream); let s = ''; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096)); return btoa(s); }, unpack = async t => new TextDecoder().decode(await flow(Uint8Array.from(atob(String(t)), c => c.charCodeAt(0)), DecompressionStream));
/** Small voice parcels, and silence while nobody speaks. */
const thrifty = sdp => { const pt = /a=rtpmap:(\d+) opus/i.exec(sdp)?.[1]; if (!pt) return sdp; const f = `a=fmtp:${pt} minptime=10;useinbandfec=1;usedtx=1;stereo=0;maxaveragebitrate=28000`, r = new RegExp(`a=fmtp:${pt} .*`); sdp = r.test(sdp) ? sdp.replace(r, f) : sdp.replace(new RegExp(`(a=rtpmap:${pt} .*)`), '$1\r\n' + f); return /a=ptime/.test(sdp) ? sdp : sdp.replace(f, f + '\r\na=ptime:40'); };
const gathered = pc => pc.iceGatheringState === 'complete' ? null : new Promise(f => { const t = setTimeout(f, 1200); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); f(); } }); });
const linked = pc => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('no way through')), LINK), see = () => { const s = pc.connectionState; if (s === 'connected') { clearTimeout(t); ok(); } else if (s === 'failed' || s === 'closed') { clearTimeout(t); no(new Error('no way through')); } }; pc.addEventListener('connectionstatechange', see); see(); });
const parcels = async (pc, type) => { const o = new Map(); o.lost = o.rtt = 0; try { (await pc.getStats()).forEach(x => { if (x.type === type) { o.set(x.mid ?? '', (o.get(x.mid ?? '') || 0) + (x.packetsReceived || 0) + (x.packetsSent || 0)); o.lost += x.packetsLost || 0; } else if (x.type === 'candidate-pair' && x.nominated) o.rtt = x.currentRoundTripTime || 0; }); } catch { /* closed meanwhile */ } return o; };

class Line {                                       // a connection with the video server
  constructor(F) { this.F = F; }
  async open() {
    const ice = await this.F.ice().catch(() => []); if (this.over) throw new Error('over'); const pc = this.pc = new RTC({ iceServers: ice, bundlePolicy: 'max-bundle' });
    pc.addEventListener('connectionstatechange', () => { const s = pc.connectionState; clearTimeout(this.wait); if (this.over) return; if (s === 'failed') this.broke(); else if (s === 'disconnected') this.wait = setTimeout(() => pc.connectionState !== 'connected' && this.broke(), 2500); this.F.tell(); }); return pc;
  }
  async ask(op, d) { const r = await this.F.ask(op, { s: this.s, o: this.o, ...d }); if (r.s) { this.s = r.s; this.o = r.o || this.o; this.g = r.g || this.g; } if (this.over) { if (r.s && r.o) this.F.ask('bye', { s: r.s, o: r.o }).catch(none); throw new Error('over'); } return r; }
  broke() { if (this.up && !this.over) this.F.lost(this); }      // it worked and has failed since. What fails while it is being set up throws instead
  close() { if (this.over) return; if (this.s) this.F.ask('bye', { s: this.s, o: this.o }).catch(none); this.over = true; clearTimeout(this.wait); this.pc?.close(); }
}
class Pub extends Line {                           // one thing that I send
  constructor(F, kind, x) { super(F); this.kind = kind; this.x = x; this.n = word(); }
  async start() {
    const pc = await this.open(), x = this.x, tx = this.tx = pc.addTransceiver(x.track, { direction: 'sendonly', sendEncodings: [this.size(x)] }), video = this.kind !== 'a'; this.k = JSON.stringify(this.size(x));
    try { const C = RTCRtpSender.getCapabilities(video ? 'video' : 'audio').codecs.filter(c => (video ? /(VP8|rtx)$/i : /opus$/i).test(c.mimeType)); if (C.length) tx.setCodecPreferences(C); } catch { /* an older browser: any order will do */ }
    await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); const r = await this.ask('pub', { sdp: await pack(pc.localDescription.sdp), tr: [[tx.mid, this.n, Math.round(this.x.kb)]] });
    await pc.setRemoteDescription({ type: 'answer', sdp: thrifty(await unpack(r.sdp)) }); await linked(pc); this.up = this.at = now(); if (this.x !== x) this.set(this.x, x);
  }
  size(x) { return this.kind === 'a' ? { maxBitrate: x.kb * 1000 } : { maxBitrate: x.kb * 1000, maxFramerate: x.fps || 18, scaleResolutionDownBy: Math.max(1, x.scale || 1) }; }
  set(x, was = this.x) {                           // another camera, or another size
    this.x = x; if (!this.up) return; const s = this.tx.sender, k = JSON.stringify(this.size(x)); if (s.track !== x.track) s.replaceTrack(x.track).catch(none); if (k === this.k) return; this.k = k;
    try { const q = s.getParameters(); if (!q.encodings?.length) q.encodings = [{}]; Object.assign(q.encodings[0], this.size(x)); s.setParameters(q).catch(() => { this.k = ''; }); } catch { /* the browser decides */ } if (Math.abs(was.kb - x.kb) > 40) this.ask('size', { tr: [[this.n, Math.round(x.kb)]] }).catch(none);
  }
  async stop() { if (this.up && !this.over) { const mid = this.tx.mid; this.tx.sender.replaceTrack(null).catch(none); await Promise.race([this.ask('end', { mids: [mid] }).catch(none), nap(2500)]); } this.close(); }
}
class Take extends Line {                          // everything that I take
  constructor(F) { super(F); this.has = new Map(); this.worn = 0; }
  async start() { const pc = await this.open(); pc.ontrack = e => { for (const q of this.has.values()) if (q.mid === e.transceiver.mid) { q.stream = new MediaStream([e.track]); q.live = !e.track.muted; e.track.onunmute = () => { q.live = true; this.F.tell(); }; } this.F.tell(); }; return this; }
  /** Brings what I have in line with what I want. */
  async round(want) {
    const bad = this.F.bad, off = [...this.has].filter(([k, q]) => q.dead || !want.has(k)); if (off.length) { for (const [k] of off) this.has.delete(k); this.worn += off.length; this.F.tell(); await this.ask('end', { mids: off.map(([, q]) => q.mid) }); }
    const t = now(), all = [...want].filter(([k]) => !this.has.has(k) && !(bad.get(k)?.until > t)), add = all.slice(0, 20); if (!add.length) return; if (all.length > 20) this.F.more = true; const r = await this.ask('get', { tr: add.map(([, e]) => e) });
    for (const [mid, s, n] of r.tr) { const k = s + '/' + n; if (mid) this.has.set(k, { line: this, mid: String(mid), stream: null, live: false, n: 0, at: now() }); else this.F.later(k); } if (!r.sdp) return;
    const pc = this.pc; await pc.setRemoteDescription({ type: 'offer', sdp: await unpack(r.sdp) }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); if (r.ans) await this.ask('ans', { sdp: await pack(pc.localDescription.sdp) }); await linked(pc); this.up ||= now(); this.F.good('down');
  }
}

export class Sfu {
  constructor({ ask, ice, change }) { Object.assign(this, { ask, ice, change, mine: {}, pubs: new Map(), want: new Map(), bad: new Map(), down: null, old: null, trust: ABLE, fails: { up: 0, down: 0 }, pauses: 0, rest: 0, level: 0, hold: 0, step: 20000, over: false }); this.beat = setInterval(() => this.care(), 3000); }
  tell() { if (this.telling || this.over) return; this.telling = true; queueMicrotask(() => { this.telling = false; if (!this.over) this.change?.(); }); }
  /** While this is true I can use the video server. After two failures in a row it is not, until a small test succeeds. */
  get ok() { return this.trust && !this.over; }
  get card() { if (!this.ok) return null; const c = { r: 1 }; for (const [k, p] of this.pubs) if (p.up && !p.over) c[k] = [p.s, p.g, p.n]; return c; }
  send(m) { for (const k of ['a', 'v', 'w', 's']) { const x = m[k]?.track?.readyState === 'live' ? m[k] : null, was = this.mine[k]; if (!x) delete this.mine[k]; else if (!was || was.track !== x.track || was.kb !== x.kb || was.scale !== x.scale || was.fps !== x.fps) this.mine[k] = x; else continue; this.sync(); } }
  take(L) { const w = new Map(); for (const e of L) if (Array.isArray(e) && typeof e[0] === 'string' && typeof e[2] === 'string') w.set(name(e), [e[0], e[1], e[2], e[3] ? 1 : 0]); if ([...w.keys()].join() === [...this.want.keys()].join()) return; this.want = w; this.sync(); }
  find(e) { if (!Array.isArray(e)) return null; const k = name(e); return this.down?.has.get(k) || this.old?.has.get(k) || null; }
  got(e, begun) { const q = this.find(e); return q && (q.live || !begun) ? q.stream : null; }
  live(e) { const q = this.find(e); return !!(q?.stream && q.live) && q.line.pc.connectionState === 'connected'; }
  /** The connections, for whoever counts the data. */
  get pcs() { return [...[...this.pubs.values()].map(p => p.pc), this.down?.pc, this.old?.pc].filter(Boolean); }
  sync(ms = 40) { if (this.over) return; const at = now() + ms; if (this.q && this.qa <= at) return; clearTimeout(this.q); this.qa = at; this.q = setTimeout(() => { this.q = 0; this.sending(); this.taking(); }, ms); }
  /** This one did not come, or has stopped. Ask again, but less and less often. */
  later(k) { const b = this.bad.get(k) || { n: 0 }, ms = Math.min(60000, 400 * 2 ** b.n++); b.until = now() + ms; this.bad.set(k, b); setTimeout(() => { if (this.want.has(k)) this.sync(0); else this.bad.delete(k); }, ms + 20); }

  sending() {
    for (const [k, p] of this.pubs) { const x = this.mine[k]; if (!x || p.over) { this.pubs.delete(k); p.stop(); this.tell(); } else if (x !== p.x) p.set(x); } if (now() < this.rest) return;
    for (const k in this.mine) if (!this.pubs.has(k)) { const p = new Pub(this, k, this.mine[k]); this.pubs.set(k, p); p.start().then(() => this.good('up'), e => { const mine = this.pubs.get(k) === p; if (mine) this.pubs.delete(k); p.close(); if (mine) this.failed(e, 'up'); }); }
  }
  async taking() {
    if (this.busy) { this.more = true; return; } if (now() < this.rest || !this.want.size && !this.down) return; this.busy = true; let d; try {
      do { this.more = false; d = this.down; if (!d || d.over) { d = this.down = new Take(this); await d.start(); } else if (d.worn > WORN) { d = await new Take(this).start(); this.fresh = d; await d.round(this.want); const o = this.old = this.down; this.down = d; this.fresh = null; this.tell(); setTimeout(() => { o?.close(); if (this.old === o) this.old = null; this.tell(); }, 700); } await d.round(this.want); } while (this.more && !this.over);
    } catch (e) { const ours = d === this.down || d === this.fresh; d?.close(); this.fresh = null; if (this.down === d) this.down = null; if (ours) this.failed(e, 'down'); } this.busy = false; if (this.more) this.sync();
  }
  good(way) { this.fails[way] = 0; this.calm ||= setTimeout(() => { this.pauses = 0; }, 60000); this.tell(); }
  /** Something did not work. The first time I try again at once. The second time the others are told to reach me another way, and after a while I look whether it works again. */
  failed(e, way) {
    if (this.over) return; console.warn('video server:', e?.message || e); this.why = e; const soft = e?.no === 'busy' || e?.no === 'line', end = e?.no === 'off' || e?.no === 'spent'; if (!soft) this.fails[way]++; if (end || this.fails[way] > 1) return this.pause(end);
    this.rest = now() + (soft ? 2500 : 700); setTimeout(() => this.sync(0), this.rest - now() + 30); this.tell();
  }
  pause(long) { clearTimeout(this.calm); this.calm = 0; this.trust = false; const ms = long ? 9e5 : Math.min(45000, 7000 * 2 ** this.pauses++); this.rest = now() + ms; clearTimeout(this.later_); this.later_ = setTimeout(() => this.probe(), ms); this.tell(); }
  /** Can I reach the video server now? Nobody else is troubled with this question: the others hear of it only when the answer is yes. */
  async probe() {
    if (this.over || this.trust || this.probing || !ABLE) return; this.probing = true; clearTimeout(this.later_); const l = new Line(this); try { const pc = await l.open(), tx = pc.addTransceiver('audio', { direction: 'sendonly' }); await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); const r = await l.ask('pub', { sdp: await pack(pc.localDescription.sdp), tr: [[tx.mid, word(), 1]] }); await pc.setRemoteDescription({ type: 'answer', sdp: await unpack(r.sdp) }); await linked(pc); this.trust = true; this.rest = 0; this.fails = { up: 1, down: 1 }; this.tell(); this.sync(0); }
    catch (e) { this.why = e; if (!this.over) this.pause(e?.no === 'off' || e?.no === 'spent'); } l.close(); this.probing = false;
  }
  /** A connection that worked has broken, for instance after a change from wifi to mobile data. A new one is made at once. */
  lost(line) { line.close(); if (line === this.down) this.down = null; if (line === this.old) this.old = null; for (const [k, p] of this.pubs) if (p === line) this.pubs.delete(k); this.tell(); this.sync(); }
  async care() {                                   // is everything still running? The video server forgets what has been silent for half a minute
    if (this.over || this.caring || document.hidden) return; this.caring = true; const t = now(), d = this.down;
    for (const p of [...this.pubs.values()]) if (p.up && !p.over) { const n = [...(await parcels(p.pc, 'outbound-rtp')).values()].reduce((a, b) => a + b, 0); if (n !== p.seen) { p.seen = n; p.at = t; } else if (t - p.at > 14000) this.lost(p); }
    if (d?.up && !d.over) { const c = await parcels(d.pc, 'inbound-rtp'); this.feel(d, c, t); for (const [k, q] of d.has) { const n = c.get(q.mid) || 0; if (n !== q.n) { q.n = n; q.at = t; this.bad.delete(k); if (!q.live) { q.live = true; this.tell(); } } else if (t - q.at > 12000 && !q.dead) { q.dead = true; this.later(k); this.sync(0); } } } this.caring = false;
  }
  /** Is too much coming in for my connection? The video server sends everybody the same and does not notice. So I take less: first small pictures, then none. After a while I try again, later each time when that was too early. */
  feel(d, c, t) {
    const all = [...c.values()].reduce((a, b) => a + b, 0), got = all - (d.all ?? all), lost = c.lost - (d.lost ?? c.lost); d.all = all; d.lost = c.lost; if (t < (this.deaf || 0)) return; const part = got + lost > 40 ? lost / (got + lost) : 0, bad = part > .07 || c.rtt > 1.6; this.sore = bad ? (this.sore || 0) + (part > .2 ? 2 : 1) : 0;
    if (this.sore > 1 && this.level < 2) { this.step = t - (this.better || 0) < 25000 ? Math.min(3e5, this.step * 2) : 20000; this.level++; this.sore = 0; this.hold = t + this.step; this.deaf = t + 6500; this.tell(); }      // what was on its way already must not count against the new size
    else if (bad) this.hold = Math.max(this.hold, t + 15000); else if (this.level && t > this.hold) { this.level--; this.better = t; this.hold = t + 20000; this.tell(); }
  }
  /** The page comes back to the front, or the network has changed: do not wait for the clock. */
  wake() { if (this.over) return; if (!this.trust && this.why?.no !== 'off' && this.why?.no !== 'spent') this.probe(); else this.sync(0); for (const l of [this.down, ...this.pubs.values()]) if (l?.up && /disconnected|failed/.test(l.pc.connectionState)) this.lost(l); }
  /** The line to the class server is new. If the server has been started again, it has forgotten what I take and needs to know, for the count. And if it no longer knows its own proofs, I need new ones. */
  remind() {
    const d = this.down, see = l => e => { if (e?.no === 'gone') this.lost(l); }; if (d?.up) d.ask('have', { tr: [...d.has].map(([k, q]) => { const [s, n] = k.split('/'); return [q.mid, s, n, this.want.get(k)?.[3] || 0]; }) }).catch(see(d));
    for (const p of this.pubs.values()) if (p.up) p.ask('size', { tr: [[p.n, Math.round(p.x.kb)]] }).catch(see(p));
  }
  close() { if (this.over) return; for (const p of this.pubs.values()) p.close(); this.pubs.clear(); this.down?.close(); this.old?.close(); this.fresh?.close(); this.over = true; clearInterval(this.beat); clearTimeout(this.q); clearTimeout(this.later_); clearTimeout(this.calm); }
}

/** Sends a moving picture to the video server and takes it back. For the page that checks a phone. Gives the seconds it took, or throws. */
export async function echo({ ask, ice }) {
  const t = performance.now(), c = Object.assign(document.createElement('canvas'), { width: 320, height: 240 }), x = c.getContext('2d'); let n = 0; const draw = setInterval(() => { x.fillStyle = `hsl(${n * 7},70%,45%)`; x.fillRect(0, 0, 320, 240); x.fillStyle = '#fff'; x.fillRect(n++ * 5 % 300, 90, 24, 60); }, 60), track = c.captureStream(15).getVideoTracks()[0], v = document.createElement('video'); v.muted = true; v.setAttribute('playsinline', '');
  const F = new Sfu({ ask, ice, change: () => { const e = F.card?.v; if (!e) return; F.take([[...e, 1]]); const s = F.got(e); if (s && v.srcObject !== s) { v.srcObject = s; v.play().catch(none); } } }); F.send({ v: { track, kb: 200, fps: 15 } });
  try { while (!(v.videoWidth && v.currentTime > .1)) { if (!F.trust || performance.now() - t > 25000) throw F.why || new Error('no way through'); await nap(100); } return (performance.now() - t) / 1000; } finally { clearInterval(draw); track.stop(); v.srcObject = null; F.close(); }
}
