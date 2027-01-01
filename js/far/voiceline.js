// A worker with a line of its own to the class server, for voices and small pictures that cannot go straight from phone to phone.
// It speaks Opus, the usual codec for calls, from voice.wasm. Nothing is stored.
const PARCEL = 960, VOICE = 1, PICTURE = 2, MOST = 12; let ws = null, at = null, X = null, enc = 0, inp = 0, box = 0, pcm = 0, ear = null, mouth = null, want = { a: [], v: [] }, speaking = false, seq = 0, quiet = true, tries = 0, again = 0, beat = 0, heard = 0, shut = false; const D = new Map(), count = { up: 0, down: 0 };
let codec = null; const load = url => codec ||= (async () => { const r = await fetch(url); if (!r.ok) throw new Error('codec ' + r.status); const { instance } = await WebAssembly.instantiate(await r.arrayBuffer(), { env: { emscripten_notify_memory_growth() {} } }); X = instance.exports; X._initialize(); inp = X.malloc(PARCEL * 4); box = X.malloc(1500); pcm = X.malloc(5760 * 4); })().catch(e => postMessage({ t: 'fail', why: String(e.message) }));
const text = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); }, tell = t => postMessage({ t });

function dial() {
  clearTimeout(again); if (shut || !at || ws && ws.readyState < 2) return; const w = ws = new WebSocket(at.url); w.binaryType = 'arraybuffer';
  w.onopen = () => w.send(JSON.stringify({ t: 'in', room: at.room, id: at.id, key: at.key }));
  w.onmessage = e => { if (w !== ws) return; heard = Date.now(); if (typeof e.data === 'string') { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'in') { tries = 0; text({ t: 'sub', ...want }); postMessage({ t: 'on', ok: m.ok }); } return; } count.down += e.data.byteLength + 70; take(new Uint8Array(e.data)); };
  w.onclose = e => { if (w !== ws) return; ws = null; if (shut) return; tell(e.code === 4003 ? 'key' : 'off'); if (e.code !== 4003) again = setTimeout(dial, Math.min(8000, 500 * 2 ** tries++)); };      // a refused key: the page brings a new one
}
async function take(b) {
  const l = b[1], id = String.fromCharCode(...b.subarray(2, 2 + l)), body = b.subarray(2 + l); if (b[0] === PICTURE) { const c = body.slice().buffer; return postMessage({ t: 'pic', id, jpg: c }, [c]); } if (b[0] !== VOICE || !mouth) return; if (!X) await codec;
  if (!X) return; if (body[2] & 1) return mouth.postMessage([id, null, 1]); let d = D.get(id); if (!d) { if (D.size >= MOST) { const [k, o] = D.entries().next().value; X.dec_end(o); D.delete(k); } D.set(id, d = X.dec_new()); } const n = body.length - 3; if (n < 1 || n > 1500) return; new Uint8Array(X.memory.buffer, box, n).set(body.subarray(3)); const m = X.dec_run(d, box, n, pcm, 5760); if (m > 0) { const out = new Float32Array(X.memory.buffer, pcm, m).slice(); mouth.postMessage([id, out, 0], [out.buffer]); }
}
function parcel(p) {                               // 60 ms from the microphone. While nobody speaks, nothing is sent
  if (!speaking || !X || ws?.readyState !== 1) return; enc ||= X.enc_new(16000); new Float32Array(X.memory.buffer, inp, PARCEL).set(p); const n = X.enc_run(enc, inp, PARCEL, box, 1400), end = n <= 2; seq = seq + 1 & 65535; if (end && quiet || ws.bufferedAmount > 5000) return; quiet = end;
  const o = new Uint8Array(end ? 4 : n + 4); o[0] = VOICE; o[1] = seq >> 8; o[2] = seq & 255; o[3] = end ? 1 : 0; if (!end) o.set(new Uint8Array(X.memory.buffer, box, n), 4); ws.send(o); count.up += o.length + 70;
}
onmessage = e => {
  const m = e.data;
  if (m.t === 'open') { if (m.codec) load(m.codec); const fresh = at?.key !== m.at.key; at = m.at; shut = false; if (fresh && ws) { const w = ws; ws = null; w.close(); } dial(); beat ||= setInterval(() => { if (ws?.readyState !== 1) return; if (heard && Date.now() - heard > 24000) { const w = ws; ws = null; w.close(); return dial(); } text({ t: 'hi' }); postMessage({ t: 'count', ...count }); }, 8000); }
  else if (m.t === 'ear') { ear?.close(); ear = m.port; ear.onmessage = x => parcel(x.data); } else if (m.t === 'mouth') { mouth = m.port; }
  else if (m.t === 'want') { want = { a: m.a, v: m.v }; text({ t: 'sub', ...want }); for (const [k, d] of D) if (!m.a.includes(k)) { X.dec_end(d); D.delete(k); mouth?.postMessage([k, null, 1]); } }
  else if (m.t === 'speak') { speaking = m.on; if (!m.on && !quiet && ws?.readyState === 1) { quiet = true; ws.send(new Uint8Array([VOICE, 0, 0, 1])); } }
  else if (m.t === 'pic') { if (ws?.readyState === 1 && ws.bufferedAmount < 1500) { const o = new Uint8Array(m.jpg.byteLength + 1); o[0] = PICTURE; o.set(new Uint8Array(m.jpg), 1); ws.send(o); count.up += o.length + 70; } }
  else if (m.t === 'close') { shut = true; clearTimeout(again); clearInterval(beat); beat = 0; const w = ws; ws = null; w?.close(); for (const d of D.values()) X.dec_end(d); D.clear(); }
};
