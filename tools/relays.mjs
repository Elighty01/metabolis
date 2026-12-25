// Shows which of the public relays in js/config.js still carry room messages. Needs Node 22 or newer:  node tools/relays.mjs
// Add addresses to try others:  node tools/relays.mjs wss://relay.example.org
import { schnorr } from '../vendor/noble/secp256k1.js'; import { RELAYS } from '../js/config.js';
if (!globalThis.WebSocket) { console.error('This needs Node 22 or newer.'); process.exit(1); }
const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(''), pen = schnorr.keygen(), pubkey = hex(pen.publicKey);
async function note(topic) {
  const e = { pubkey, created_at: Math.floor(Date.now() / 1000), kind: 27417, tags: [['x', topic]], content: 'test' };
  const id = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content]))));
  return { ...e, id: hex(id), sig: hex(await schnorr.signAsync(id, pen.secretKey)) };
}
/** Listens on one connection and pins a note from another, as two people in a room would. */
const test = (url) => new Promise((done) => {
  const topic = 'test' + Math.random().toString(36).slice(2), end = (ok, text) => { clearTimeout(t); for (const s of [ear, hand]) s.close(); done([url, ok, text]); }, t = setTimeout(() => end(false, 'no answer'), 9000);
  const ear = new WebSocket(url), hand = new WebSocket(url); let t0 = 0, open = 0;
  const go = async () => { if (++open < 2) return; ear.send(JSON.stringify(['REQ', 'mb', { kinds: [27417], '#x': [topic], limit: 0 }])); await new Promise((r) => { setTimeout(r, 1000); }); const e = await note(topic); t0 = Date.now(); hand.send(JSON.stringify(['EVENT', e])); };
  ear.onopen = hand.onopen = go; ear.onerror = hand.onerror = () => end(false, 'cannot be reached');
  ear.onmessage = ({ data }) => { const m = JSON.parse(data); if (m[0] === 'EVENT') end(true, `works, ${Date.now() - t0} ms`); else if (m[0] === 'CLOSED') end(false, 'refuses: ' + m[2]); };
  hand.onmessage = ({ data }) => { const m = JSON.parse(data); if (m[0] === 'OK' && m[2] === false) end(false, 'refuses: ' + m[3]); };
});
const all = await Promise.all([...RELAYS, ...process.argv.slice(2)].map(test)); for (const [url, ok, text] of all) console.log(ok ? ' ok ' : ' -- ', url.padEnd(34), text);
const n = all.filter((x) => x[1]).length; console.log(`\n${n} of ${all.length} work. A room needs one. Replace the others in RELAYS when fewer than four are left.`); process.exit(n ? 0 : 1);
