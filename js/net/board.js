// How the people in a room reach one another when the site is not running inside Claude: on GitHub Pages or any other web address.
//
//   1. Everyone in the room pins short notes to the same few public noticeboards (Nostr relays) and reads what the others pin there.
//      A note is scrambled with a key made from the room code, and is of a kind that relays pass on and do not keep.
//   2. Once two people have heard of each other, their browsers try to open a direct line (WebRTC) and their traffic moves there.
//      Many mobile networks do not allow that. Then nothing is lost: the notes go on over the noticeboards, about three a second.
//
// Each person publishes one small object (see room.js). A note says what changed in it "from version u to version v", so a reader
// notices when something is missing and asks for it again. The fields of a note:
//   u v x   the change                      hi    I am new, or back: send me yours      ask   send me everything since this version
//   r       the boards I can see            bye   I am leaving                          t     for this person only
//   c s y   to open a direct line: its name, the description, and 1 if this is the answer
import { schnorr } from '../../vendor/noble/secp256k1.js';
import { RELAYS, APP_ID } from '../config.js';

const KEYS = ['n', 'a', 'h', 'H', 'S', 'P', 'o']; // all that a person can publish. Nothing else is read
const KIND = 27417, AHEAD = 240; // relays refuse short-lived notes dated a minute ago but accept the near future, so a slow clock does no harm
const START = 6, ENOUGH = 4, COPIES = 2; // boards to open at first, boards to keep open, and boards to use for an ordinary note
const CROWD = 60, LINES = 10; // the most people in a room, and the most others with whom direct lines are tried
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];

const enc = new TextEncoder(), dec = new TextDecoder(), hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const pack = (b) => { let s = ''; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096)); return btoa(s); };
const unpack = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** The room code gives both the name under which notes are pinned and the key that scrambles them. */
async function secrets(code) {
  const raw = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(APP_ID), iterations: 200000 }, raw, 384));
  return { key: await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']), topic: hex(bits.slice(32)) };
}

/** Joins the room's noticeboards. Gives null when none of them can be reached. */
export async function boardWire(code) {
  if (!navigator.onLine || !window.isSecureContext || !window.WebSocket || !crypto.subtle) return null;
  const { key, topic } = await secrets(code), pen = schnorr.keygen(), pub = hex(pen.publicKey), me = pub.slice(0, 20), list = window.__relays || RELAYS;
  const boards = [], people = new Map(), left = new Map(), read = new Set(), log = {};
  let hear, gone, cur = null, ver = 0, shown = 0, up = false, downAt = 0, closed = false, opened; const first = new Promise((r) => { opened = r; });
  const isOpen = (b) => b.ws?.readyState === 1, live = (p) => p.dc?.readyState === 'open', beat = () => 2500 + 200 * people.size;

  // ---- notes ----------------------------------------------------------------------------------------------------
  async function seal(note) {
    const iv = crypto.getRandomValues(new Uint8Array(12)), box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(note)))), all = new Uint8Array(12 + box.length); all.set(iv); all.set(box, 12);
    const e = { pubkey: pub, created_at: Math.floor(Date.now() / 1000) + AHEAD, kind: KIND, tags: [['x', topic]], content: pack(all) };
    const id = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content]))));
    return { ...e, id: hex(id), sig: hex(await schnorr.signAsync(id, pen.secretKey)) };
  }
  async function unseal(s) { const b = unpack(s); return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, key, b.subarray(12)))); }

  /** Which boards to use: the quickest few, and at least one that each person without a direct line can see. A wide note goes to all. */
  function pick(wide) {
    const now = Date.now(), cost = (b) => b.lag + (b.rest > now ? 1e6 : 0), L = boards.filter(isOpen).sort((a, b) => cost(a) - cost(b)), awake = L.filter((b) => b.rest <= now);
    if (wide) return awake.length ? awake : L; const use = L.slice(0, COPIES);
    for (const p of people.values()) if (!live(p) && p.r && !use.some((b) => p.r & b.bit)) { const b = L.find((x) => p.r & x.bit); if (b) use.push(b); }
    return use;
  }
  async function post(note, wide) {
    if (closed || !boards.some(isOpen)) return; const e = await seal({ ...note, r: boards.reduce((r, b) => r | (isOpen(b) ? b.bit : 0), 0) }), line = JSON.stringify(['EVENT', e]);
    if (!closed) for (const b of pick(wide)) { b.ws.send(line); b.owed.set(e.id, Date.now()); }
  }
  const tell = (p, note) => { try { p.dc.send(JSON.stringify(note)); } catch { /* the line has just closed */ } };

  // ---- the noticeboards -----------------------------------------------------------------------------------------
  let next = 0, widen = 0; const more = (n) => { while (n-- > 0 && next < list.length) board(list[next], next++); };
  function board(url, i) {
    const b = { bit: 1 << i, lag: 400 + i, rest: 0, tries: 0, heard: 0, owed: new Map() }; boards.push(b);
    b.go = () => {
      clearTimeout(b.again); if (closed || b.ws) return; let ws; try { ws = new WebSocket(url); } catch { return; } b.ws = ws; b.since = Date.now();
      ws.onopen = () => { b.tries = 0; b.heard = Date.now(); ws.send(JSON.stringify(['REQ', 'mb', { kinds: [KIND], '#x': [topic], limit: 0 }])); opened(true); status(); greet(); };
      ws.onmessage = ({ data }) => { b.heard = Date.now(); incoming(b, data); }; ws.onclose = () => b.off();
    };
    /** Drop this connection, even one that looks open but is dead, and try again a little later. */
    b.off = () => { const ws = b.ws; if (!ws) return; b.ws = null; b.owed.clear(); ws.onopen = ws.onmessage = ws.onclose = null; try { ws.close(); } catch { /* it was already closed */ } status(); if (!closed) b.again = setTimeout(b.go, Math.min(up ? 30000 : 5000, 1200 * 2 ** b.tries++) * (0.8 + 0.4 * Math.random())); };
    b.go();
  }
  /** A board that turns us away is left alone for a while, and another one is opened in its place. */
  const refused = (b, why) => { const busy = /rate|slow|many|often|noting/i.test(why); b.rest = Date.now() + (busy ? 45000 : 600000); if (!busy) more(1); };
  function incoming(b, data) {
    let m; try { m = JSON.parse(data); } catch { return; } if (!Array.isArray(m)) return;
    if (m[0] === 'OK') { if (m[2] === false) { b.owed.delete(m[1]); refused(b, m[3]); } return; } if (m[0] === 'CLOSED') { b.tries = 6; b.off(); return more(1); }
    if (m[0] !== 'EVENT' || typeof m[2]?.content !== 'string') return; const { id, pubkey, content } = m[2], t = b.owed.get(id);
    if (t) { b.owed.delete(id); b.lag += (Date.now() - t - b.lag) * 0.3; } // our own note came back, so this board works, and this is how quick it is
    if (pubkey === pub || read.has(id) || content.length > 30000) return; read.add(id); if (read.size > 3000) for (const x of read) { read.delete(x); if (read.size < 2000) break; }
    unseal(content).then((n) => take(String(pubkey).slice(0, 20), n), () => {});
  }
  function status() { const s = boards.some(isOpen) || [...people.values()].some(live); if (s === up) return; up = s; if (!s) downAt = Date.now(); else if (downAt && Date.now() - downAt > 6000) wire.onback?.(Date.now() - downAt); wire.onlink?.(s); }

  // ---- what we say ----------------------------------------------------------------------------------------------
  /** Everything of ours that changed after version u. From 0 it is the whole object. */
  const since = (u) => { const x = {}; for (const k of KEYS) if ((log[k] || 0) > u) x[k] = cur[k] ?? null; return { u, v: ver, x }; };
  let gt = 0, greeted = false; function greet() { if (!cur || gt || closed) return; gt = setTimeout(() => { gt = 0; post({ hi: 1, ...since(0) }, true); shown = ver; }, greeted ? 600 : 0); greeted = true; }
  let low = Infinity, rt = 0; function resend(u) { low = Math.min(low, u); rt ||= setTimeout(() => { const from = low; rt = 0; low = Infinity; post(since(from), true); if (from <= shown) shown = ver; }, 40 + Math.random() * Math.min(900, 100 + 30 * people.size)); }
  let bt = 0, dueAt = 0, boardAt = 0, lt = 0, lineAt = 0;
  function plan(hot) {
    const now = Date.now(); lt ||= setTimeout(lines, Math.max(0, lineAt + 80 - now));
    const at = Math.max(now, boardAt + (hot ? 350 : Math.min(3000, Math.max(350, 150 * people.size)))); if (!bt || at < dueAt) { clearTimeout(bt); dueAt = at; bt = setTimeout(pin, at - now); }
  }
  function pin() { bt = 0; if (ver === shown || ![...people.values()].some((p) => !live(p))) return; post(since(shown)); shown = ver; boardAt = Date.now(); }
  function lines() { lt = 0; lineAt = Date.now(); let late = false; for (const p of people.values()) if (live(p) && p.sent < ver) { if (p.dc.bufferedAmount > 60000) { late = true; continue; } tell(p, since(p.sent)); p.sent = ver; } if (late) plan(); }

  // ---- what we hear ---------------------------------------------------------------------------------------------
  function drop(p) { if (people.get(p.id) !== p) return; people.delete(p.id); hang(p); if (p.whole) gone?.(p.id); }
  function take(from, m) {
    if (closed || !m || typeof m !== 'object' || (m.t && m.t !== me)) return; const now = Date.now(); let p = people.get(from);
    if (m.bye) { left.set(from, now); if (p) drop(p); return; } if (m.hi) left.delete(from); else if (now - (left.get(from) || 0) < 20000) return; // a late copy from someone who has left
    if (!p) { if (people.size >= CROWD) return; people.set(from, (p = { id: from, o: {}, at: {}, base: 0, top: 0, gaps: [], sent: 0, tries: 0, late: 0, asks: 0 })); }
    p.seen = now; if (Number.isInteger(m.r)) p.r = m.r; if (Number.isInteger(m.v) && m.v > 0) { p.top = Math.max(p.top, m.v); if (m.x && typeof m.x === 'object') apply(p, m); }
    if (p.top > p.base) p.late ||= now; else p.late = p.asks = 0;
    if (m.hi) resend(0); if (Number.isInteger(m.ask)) { if (live(p)) { p.sent = Math.min(p.sent, m.ask); plan(true); } else resend(Math.max(0, m.ask)); }
    if (typeof m.s === 'string') signal(p, m);
  }
  function apply(p, { u, v, x }) {
    let o = p.o; for (const k of KEYS) if (k in x && v >= (p.at[k] || 0)) { p.at[k] = v; if (same(x[k], o[k])) continue; if (o === p.o) o = { ...o }; if (x[k] == null) delete o[k]; else o[k] = x[k]; }
    p.gaps.push([Number.isInteger(u) ? u : 0, v]); for (let go = true; go;) { go = false; p.gaps = p.gaps.filter(([a, b]) => { if (b <= p.base) return false; if (a > p.base) return true; p.base = b; go = true; return false; }); } if (p.gaps.length > 60) p.gaps.length = 0;
    const news = o !== p.o; p.o = o; if (p.whole ? news : p.base > 0) { const fresh = !p.whole; p.whole = true; hear?.(p.id, o); if (fresh) setTimeout(ring, 300 + 500 * Math.random(), p); }
  }

  // ---- direct lines ---------------------------------------------------------------------------------------------
  // Of two people the one whose name comes first rings, so they never ring each other at the same moment.
  function hang(p) { clearTimeout(p.ringing); const pc = p.pc; p.pc = p.dc = null; if (!pc) return; pc.onconnectionstatechange = pc.ondatachannel = null; try { pc.close(); } catch { /* it was already closed */ } status(); }
  function lost(p) { hang(p); if (people.get(p.id) !== p) return; plan(true); setTimeout(ring, 4000, p); }
  function line(p, name) {
    hang(p); const pc = p.pc = new RTCPeerConnection({ iceServers: ICE }); p.name = name;
    pc.onconnectionstatechange = () => { const s = pc.connectionState; if (p.pc !== pc) return; if (s === 'failed' || s === 'closed') lost(p); else if (s === 'disconnected') setTimeout(() => { if (p.pc === pc && pc.connectionState !== 'connected') lost(p); }, 5000); }; return pc;
  }
  function hook(p, pc, dc) {
    const open = () => { if (p.pc !== pc || p.dc === dc) return; p.dc = dc; p.tries = 0; p.sent = 0; clearTimeout(p.ringing); status(); plan(true); }; dc.onopen = open; dc.onclose = () => { if (p.dc === dc) lost(p); };
    dc.onmessage = ({ data }) => { if (typeof data !== 'string' || data.length > 60000 || people.get(p.id) !== p) return; let m; try { m = JSON.parse(data); } catch { return; } take(p.id, m); }; if (dc.readyState === 'open') open();
  }
  const found = (pc) => new Promise((ok) => { const t = setTimeout(ok, 2500), see = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }; pc.addEventListener('icegatheringstatechange', see); see(); });
  async function ring(p) {
    if (closed || !window.RTCPeerConnection || me > p.id || p.pc || people.get(p.id) !== p || people.size > LINES || p.tries >= 3) return; p.tries++;
    try {
      const name = Math.random().toString(36).slice(2, 10), pc = line(p, name); hook(p, pc, pc.createDataChannel('m'));
      p.ringing = setTimeout(() => { if (p.pc !== pc || live(p)) return; hang(p); setTimeout(ring, 12000 * p.tries, p); }, 14000);
      await pc.setLocalDescription(); await found(pc); if (p.pc !== pc) return; const s = pc.localDescription.sdp; if (!/^a=candidate/m.test(s)) { hang(p); p.tries = 9; return; } post({ t: p.id, c: name, s }, true);
    } catch { hang(p); p.tries = 9; }
  }
  async function signal(p, { s, c, y }) {
    if (!window.RTCPeerConnection || s.length > 20000) return;
    try {
      if (y) { if (c === p.name && p.pc?.signalingState === 'have-local-offer') await p.pc.setRemoteDescription({ type: 'answer', sdp: s }); return; } if (me < p.id) return;
      const pc = line(p, c); pc.ondatachannel = (e) => hook(p, pc, e.channel); await pc.setRemoteDescription({ type: 'offer', sdp: s }); await pc.setLocalDescription(); await found(pc); if (p.pc === pc) post({ t: p.id, c, y: 1, s: pc.localDescription.sdp }, true);
    } catch { hang(p); }
  }

  // ---- keeping it alive -----------------------------------------------------------------------------------------
  // A goodbye is written in advance, because a page that is being closed has no time left to scramble and sign one.
  let bye = '', byeAt = 0; const farewell = () => { for (const b of boards) if (bye && isOpen(b)) b.ws.send(bye); for (const p of people.values()) if (live(p)) tell(p, { bye: 1 }); };
  let last = Date.now(), beaten = last, beats = 0, hidAt = 0;
  const clock = setInterval(() => {
    const now = Date.now(), gap = now - last, slept = gap > 6000; last = now;
    if (slept || !up) for (const p of people.values()) p.seen = now; // we could hear nobody, which does not mean that they left
    if (slept) { wire.onback?.(gap); greet(); }
    if (now - byeAt > 60000) { byeAt = now; seal({ bye: 1 }).then((e) => { bye = JSON.stringify(['EVENT', e]); }); }
    for (const b of boards) { if (b.ws && !isOpen(b) && now - b.since > 12000) b.off(); for (const [id, t] of b.owed) if (now - t > 5000) { b.owed.delete(id); b.lag = Math.min(8000, b.lag + 600); if (b.heard < t) { b.off(); break; } } }
    if (now > widen && boards.filter((b) => isOpen(b) && b.rest <= now).length < ENOUGH) { widen = now + 3500; more(2); }
    for (const p of [...people.values()]) { if (now - p.seen > Math.max(8000, 3.2 * beat())) drop(p); else if (p.late && now - p.late > 900 + 900 * p.asks) { p.late = now; if (++p.asks > 6) { p.top = p.base; p.late = p.asks = 0; } else if (live(p)) tell(p, { ask: p.base }); else post({ t: p.id, ask: p.base }, true); } }
    if (cur && now - beaten >= beat()) { beaten = now; const wide = ++beats % 4 === 0; for (const p of people.values()) if (live(p)) tell(p, { v: ver }); if (wide || [...people.values()].some((p) => !live(p))) post({ v: ver }, wide); }
  }, 1000);
  const wake = () => { if (document.hidden) { hidAt = Date.now(); return; } for (const b of boards) if (!b.ws) { b.tries = 0; b.go(); } if (Date.now() - hidAt > 5000) { byeAt = 0; greet(); } };
  const events = [[window, 'online', wake], [window, 'pageshow', wake], [document, 'visibilitychange', wake], [window, 'pagehide', farewell]]; events.forEach(([t, n, f]) => t.addEventListener(n, f));
  function shut() { closed = true; clearInterval(clock); [gt, rt, bt, lt].forEach(clearTimeout); events.forEach(([t, n, f]) => t.removeEventListener(n, f)); for (const p of people.values()) hang(p); for (const b of boards) { clearTimeout(b.again); b.off(); } }

  const wire = {
    kind: 'peers', me, wait: 6000,
    start(a, b) { hear = a; gone = b; for (const p of people.values()) if (p.whole) hear(p.id, p.o); },
    push(o) { let any = false, hot = false; for (const k of KEYS) if (o[k] !== cur?.[k]) { if (!any) { any = true; ver++; } log[k] = ver; if (k !== 'P') hot = true; } if (!any) return; cur = { ...o }; if (greeted) plan(hot); else greet(); },
    close() { if (closed) return; farewell(); closed = true; setTimeout(shut, 250); },
    /** For the curious, and for tests: how each person is reached. */
    get paths() { return Object.fromEntries([...people].map(([id, p]) => [id, live(p) ? 'direct' : 'boards'])); }, get boards() { return boards.filter(isOpen).length; },
  };
  more(START); widen = Date.now() + 3000; if (await Promise.race([first, new Promise((r) => { setTimeout(r, 12000, false); })])) return wire; shut(); return null;
}
