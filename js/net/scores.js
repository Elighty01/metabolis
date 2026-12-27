// Leaderboards. Each player keeps one small record on a board (see lib/scores.js) and replaces it whenever it changes.
//   Claude    the page's own shared database: one document per person, which only that person can write
//   relays    the same public noticeboards that carry the rooms, on GitHub Pages and other hosts. A record is signed with a key that this
//             browser made, so nobody else can replace it, and scrambled with a key made from the name of the board. The board for everyone
//             has a fixed name, so its records are public. The board of a class is named by its code, and only people with the code can read it.
// Nothing is sent before the player has agreed: store.s.settings.board for the board of everyone, and joining a class for the board of that class.
import { cap, inClaude } from '../lib/caps.js';
import { store } from '../lib/store.js';
import { clean, myRecord, sum } from '../lib/scores.js';
import { APP_ID } from '../config.js';

export const EVERYONE = '';
const KIND = 30078, KEEP = 100 * 86400, MOST = 300, READ = 5, SURE = 2; // a kind that relays keep, one per player and board, for a hundred days. SURE: so many relays must have it
const PEN = 'metabolis:pen', SEEN = 'metabolis:board:';
const enc = new TextEncoder(), dec = new TextDecoder(), hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(''), unhex = (s) => Uint8Array.from(s.match(/../g) || [], (x) => parseInt(x, 16));
const pack = (b) => btoa(String.fromCharCode(...b)), unpack = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// ---- relays ---------------------------------------------------------------------------------------------------
let tools; const load = () => (tools ??= (async () => { const [{ schnorr }, { KEEPERS }] = await Promise.all([import('../../vendor/noble/secp256k1.js'), import('../config.js')]); return { schnorr, list: window.__keepers || KEEPERS }; })());
async function pen() { const { schnorr } = await load(); let k = ''; try { k = localStorage.getItem(PEN) || ''; } catch { /* no storage */ } if (!/^[0-9a-f]{64}$/.test(k)) { k = hex(schnorr.keygen().secretKey); try { localStorage.setItem(PEN, k); } catch { /* no storage */ } } const sk = unhex(k); return { sk, pub: hex(schnorr.getPublicKey(sk)) }; }
const names = new Map();
/** The name of a board gives the address of its records and the key that scrambles them. */
function place(code) {
  if (!names.has(code)) names.set(code, (async () => { const raw = await crypto.subtle.importKey('raw', enc.encode(code || 'everyone'), 'PBKDF2', false, ['deriveBits']), bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(APP_ID + ':board'), iterations: 200000 }, raw, 384)); return { key: await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']), topic: hex(bits.slice(32)) }; })()); return names.get(code);
}
const seal = async (key, o) => { const iv = crypto.getRandomValues(new Uint8Array(12)), box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(o)))), all = new Uint8Array(12 + box.length); all.set(iv); all.set(box, 12); return pack(all); };
const unseal = async (key, s) => { const b = unpack(s); return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, key, b.subarray(12)))); };
const idOf = async (e) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content]))));

/** Opens one relay, says `line`, and gives every answer to `on` until it returns true or time runs out. */
const talk = (url, line, on, ms) => new Promise((done) => { let ws; const end = (ok) => { clearTimeout(t); if (ws) { ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null; try { ws.close(); } catch { /* closed already */ } } done(ok); }, t = setTimeout(() => end(false), ms); try { ws = new WebSocket(url); } catch { return end(false); } ws.onopen = () => ws.send(line); ws.onerror = ws.onclose = () => end(false); ws.onmessage = ({ data }) => { let m; try { m = JSON.parse(data); } catch { return; } const r = on(m); if (r != null) end(r); }; });

let stamp = 0; // the time on the last record. Of two records relays keep the later one, so two in the same second must not carry the same time
const online = () => navigator.onLine && window.isSecureContext && window.WebSocket && crypto.subtle;
function relayBoard(code) {
  return {
    kind: 'relays',
    async read(onSome) {
      if (!online()) throw new Error('offline'); const [{ list, schnorr }, { key, topic }, { pub }] = await Promise.all([load(), place(code), pen()]), found = new Map(); let ok = 0;
      const show = async () => { const out = []; for (const e of [...found.values()].sort((a, b) => b.created_at - a.created_at).slice(0, MOST)) { e.r ??= await unseal(key, e.content).then(clean, () => null); if (e.r && !e.bad) out.push({ ...e.r, id: e.pubkey.slice(0, 20), me: e.pubkey === pub }); } return out; };
      const one = (url) => talk(url, JSON.stringify(['REQ', 'b', { kinds: [KIND], '#x': [topic], limit: MOST }]), (m) => { if (m[0] === 'EOSE') return true; if (m[0] === 'CLOSED') return false; const e = m[2]; if (m[0] !== 'EVENT' || typeof e?.content !== 'string' || e.content.length > 4000 || !/^[0-9a-f]{64}$/.test(e.pubkey) || !Array.isArray(e.tags) || !e.tags.some((t) => t[0] === 'x' && t[1] === topic)) return; const old = found.get(e.pubkey); if (!old || e.created_at > old.created_at) found.set(e.pubkey, e); }, 7000).then(async (r) => { if (r) { ok++; onSome?.(await show()); } return r; });
      const rest = list.slice(READ); await Promise.race([Promise.all(list.slice(0, READ).map(one)), new Promise((r) => { setTimeout(r, 4500); })]); while (ok < 2 && rest.length) await Promise.all(rest.splice(0, 3).map(one)); if (!ok) throw new Error('no board answers');
      // The relays check signatures. Check the highest rows once more here, in case one of them does not.
      const top = (await show()).sort((a, b) => sum(b.all) + sum(b.w) - sum(a.all) - sum(a.w)); for (const r of top.slice(0, 40)) { const e = [...found.values()].find((x) => x.pubkey.startsWith(r.id)); if (e.good) continue; try { const id = await idOf(e); e.good = hex(id) === e.id && await schnorr.verifyAsync(unhex(e.sig), id, unhex(e.pubkey)); } catch { e.good = false; } if (!e.good) e.bad = true; } return show();
    },
    async write(rec) {
      if (!online()) return false; const [{ list, schnorr }, { key, topic }, { sk, pub }] = await Promise.all([load(), place(code), pen()]), now = stamp = Math.max(Math.floor(Date.now() / 1000), stamp + 1);
      const e = { pubkey: pub, created_at: now, kind: KIND, tags: [['d', topic], ['x', topic], ['expiration', String(now + KEEP)]], content: await seal(key, rec || { gone: 1 }) }, id = await idOf(e), line = JSON.stringify(['EVENT', { ...e, id: hex(id), sig: hex(await schnorr.signAsync(id, sk)) }]);
      let left = list.length, got = 0; return new Promise((done) => { for (const u of list) talk(u, line, (m) => (m[0] === 'OK' && m[1] === hex(id) ? !!m[2] : null), 8000).then((ok) => { left--; if (ok) got++; if (got >= SURE || !left) done(got > 0); }); }); // the slow ones go on by themselves
    },
  };
}

// ---- Claude ---------------------------------------------------------------------------------------------------
async function claudeBoard() {
  const [db, user] = await Promise.all([cap('db'), cap('user')]); if (!db || !user) return null; const id = await user.id().catch(() => null); if (!id) return null;
  return { kind: 'claude', async read() { const s = await db.collection('board').limit(MOST).get(); return s.docs.map((d) => { const r = clean(d.data()); return r && { ...r, id: d.id, me: d.id === id }; }).filter(Boolean); }, async write(rec) { try { rec ? await db.doc('board/' + id).set(rec) : await db.doc('board/' + id).delete(); return true; } catch (e) { console.warn('board', e?.code); return false; } } };
}

const carrier = async (code) => (window.__board ? window.__board(code) : inClaude ? claudeBoard() : relayBoard(code));
const me = () => ({ ...clean(myRecord()), n: store.s.name, id: 'me', me: true });
/** Puts the newest numbers of this player into a list, which may be older than the last game. */
const withMe = (L) => { const mine = L.find((r) => r.me); return [...L.filter((r) => !r.me), { ...me(), id: mine?.id || 'me' }]; };

/** The players on a board. Gives a kept copy at once through onSome when there is one, and then the fresh list. */
export async function readBoard(code = EVERYONE, onSome) {
  let kept = null, over = false; try { kept = JSON.parse(localStorage.getItem(SEEN + code)); } catch { /* none */ }
  const old = (Array.isArray(kept?.L) ? kept.L : []).filter(Boolean).map((r) => ({ ...clean({ ...r, v: 1 }), id: String(r.id), me: !!r.me })), some = (L) => { if (!over) onSome?.(withMe(L)); }; if (old.length) some(old); // a slow relay may still answer when all is said
  try {
    const c = await carrier(code); if (!c) return { list: [me()], alone: true }; const L = await c.read(some);
    try { localStorage.setItem(SEEN + code, JSON.stringify({ t: Date.now(), L: L.slice(0, 120) })); } catch { /* full */ } return { list: withMe(L), t: Date.now() };
  } catch (e) { console.warn('board', e?.message || e); return { list: withMe(old), t: kept?.t, failed: true }; } finally { over = true; }
}
let due = 0, said = '', drop = null, turn = 0;
const still = (code) => boards().some((b) => b.code === code), hush = () => { clearTimeout(due); drop?.(null); drop = null; return ++turn; };
/** Sends this player's record to every board they belong to. Waits a moment, so that quick changes go out once. Answers true when at least
 *  one board took it, false when none did, and null when there was nothing to do or a later call took over. */
export function publish(now) {
  const mine = hush(); if (!boards().length) return Promise.resolve(null);
  return new Promise((done) => { drop = done; due = setTimeout(async () => {
    drop = null; const r = myRecord(), all = boards(), k = JSON.stringify([r.n, r.a, r.all, r.w, r.wk, r.day, r.x, all.map((c) => c.code)]); if (k === said) return done(true); let ok = false;
    for (const c of all) try { const b = await carrier(c.code); if (b && still(c.code) && await b.write(c.name ? { ...r, c: c.name } : r)) ok = true; } catch (e) { console.warn('board', e?.message || e); }
    if (ok && mine === turn) said = k; done(ok);
  }, now ? 0 : 1500); });
}
/** Takes this player off a board, or off all of them. */
export async function leave(code) {
  hush(); said = ''; const all = code == null ? [{ code: EVERYONE }, ...(store.s.classes || [])] : [{ code }];
  for (const c of all) { try { const b = await carrier(c.code); await b?.write(null); } catch (e) { console.warn('board', e?.message || e); } try { localStorage.removeItem(SEEN + c.code); } catch { /* no storage */ } } said = '';
}
/** The boards this player has agreed to be on. */
export const boards = () => [...(store.s.settings.board ? [{ code: EVERYONE, name: '' }] : []), ...(inClaude ? [] : store.s.classes || [])];
