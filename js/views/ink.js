// Drawing on the shared 3D model. A line lies on a flat sheet that faces the eye at the moment of drawing, at the depth of the spot that was
// touched first. So it turns and grows with the model, and every phone shows it in the same place.
//   d = { k the scene it belongs to, s [[colour, x, y, z, turn, tilt, size, 'points'], ...] }   each point is four signs: two for across, two for up
import { h, icon, fill, clamp, toast } from '../lib/dom.js';
import { sfx } from '../lib/sfx.js';
import { num } from '../games/shell.js';
import { T, V } from '../three/engine.js';

const COL = ['#ffc23d', '#ff7f9c', '#8dffc4', '#ffffff'], NAME = ['Yellow', 'Pink', 'Green', 'White'], HALF = 648, ROOM = 1750; // ROOM: how many signs all lines together may take
const pack = (P) => P.map(([x, y]) => [x, y].map((v) => (Math.round(clamp(v, -1, 1) * (HALF - 1)) + HALF).toString(36).padStart(2, '0')).join('')).join(''), unpack = (s) => (String(s).match(/[0-9a-z]{4}/g) || []).slice(0, 400).map((q) => [parseInt(q.slice(0, 2), 36) - HALF, parseInt(q.slice(2), 36) - HALF].map((v) => v / (HALF - 1)));
/** Leaves out the points that a straight line would pass anyway. */
function thin(P, e) { if (P.length < 3) return P; const [a, b] = [P[0], P[P.length - 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let far = 0, at = 0; for (let i = 1; i < P.length - 1; i++) { const p = P[i], d = L < 1e-6 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / L; if (d > far) { far = d; at = i; } } return far > e ? [...thin(P.slice(0, at + 1), e).slice(0, -1), ...thin(P.slice(at), e)] : [a, b]; }

export function inkOn(stage, room, scene) {
  const cv = h('canvas.ink', { 'aria-hidden': 'true' }), x = cv.getContext('2d'), tools = h('div.inktools'), memo = new Map(); let on = false, colour = 0, cur = null, sheetOf = null, sent = 0, seen = '', dirty = true; stage.host.append(cv, tools);
  const may = () => room.isHost || room.state.floor === room.me, mine = () => (room.mine.d?.k === scene() ? room.mine.d.s : []), put = (s) => room.put({ d: s.length ? { k: scene(), s } : null });
  const all = () => room.players().filter((p) => (p.host || p.id === room.state.floor) && p.d && typeof p.d === 'object' && p.d.k === scene() && Array.isArray(p.d.s)).flatMap((p) => p.d.s.slice(0, 40));
  /** The sheet a line lies on: its middle, and how far one unit reaches across and up. */
  const plane = ([, a, b, c, turn, tilt, size]) => { const at = V(...[a, b, c].map((v) => num(v, -99, 99))), t = num(turn, -7, 7), p = num(tilt, 0, 4), s = num(size, .001, 99, 1), n = V(Math.sin(p) * Math.sin(t), Math.cos(p), Math.sin(p) * Math.cos(t)), u = V(Math.cos(t), 0, -Math.sin(t)); return { at, n, u: u.clone().multiplyScalar(s), v: n.clone().cross(u).multiplyScalar(s) }; };
  const points = (s) => { const k = JSON.stringify(s); let L = memo.get(k); if (!L) { const q = plane(s); L = unpack(s[7]).map(([a, b]) => q.at.clone().addScaledVector(q.u, a).addScaledVector(q.v, b)); if (memo.size > 90) memo.clear(); memo.set(k, L); } return L; };
  function paint() {
    const L = [...all(), ...(cur ? [cur] : [])], w = stage.w, H = stage.hh; if (!w) return; if (!L.length) { if (dirty) { x.clearRect(0, 0, cv.width, cv.height); dirty = false; } return; }
    const d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(w * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(w * d); cv.height = Math.round(H * d); } x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, H); dirty = true; x.lineCap = x.lineJoin = 'round';
    for (const s of L) { const P = points(s).map((p) => { const q = p.clone().project(stage.cam); return [(q.x + 1) / 2 * w, (1 - q.y) / 2 * H]; }); if (!P.length) continue; const line = () => { x.beginPath(); x.moveTo(...P[0]); if (P.length < 3) x.lineTo(...P[P.length - 1]); else { for (let i = 1; i < P.length - 1; i++) x.quadraticCurveTo(...P[i], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); x.lineTo(...P[P.length - 1]); } x.stroke(); }; x.strokeStyle = '#02191a99'; x.lineWidth = 7; line(); x.strokeStyle = COL[num(s[0], 0, 3)]; x.lineWidth = 4; line(); }
  }
  // ---- the pen
  const ray = (e) => { const b = cv.getBoundingClientRect(), r = new T.Raycaster(); r.setFromCamera(new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), stage.cam); return r; };
  const spot = (e) => { const r = ray(e), p = V(); return r.ray.intersectPlane(sheetOf.flat, p) ? [p.clone().sub(sheetOf.q.at).dot(sheetOf.q.u) / sheetOf.uu, p.sub(sheetOf.q.at).dot(sheetOf.q.v) / sheetOf.uu] : null; };
  const used = (s) => JSON.stringify(s).length, live = (done) => { if (!cur) return; const raw = sheetOf.raw; let e = .004, P = thin(raw, e); while (P.length > 60 && e < .05) P = thin(raw, e *= 1.5); cur[7] = pack(P); if (done || Date.now() - sent > 400) { sent = Date.now(); const s = [...mine().filter((q) => q !== sheetOf.was), [...cur]]; if (used(s) > ROOM) { if (!sheetOf.full) toast('The sheet is full. Take some lines away first'); sheetOf.full = true; return; } sheetOf.was = s[s.length - 1]; put(s); } };
  cv.addEventListener('pointerdown', (e) => { if (!on || cur || e.button) return; e.preventDefault(); cv.setPointerCapture?.(e.pointerId); const hit = ray(e).intersectObjects(stage.world.children, true).find((o) => { let q = o.object; while (q) { if (!q.visible || q.userData.nopick) return false; q = q.parent; } return (o.object.material?.opacity ?? 1) > .3; }), at = (hit?.point || stage.ctl.target).clone(), n = stage.cam.position.clone().sub(stage.ctl.target).normalize(), sp = new T.Spherical().setFromVector3(n), far = stage.cam.position.clone().sub(at).dot(n), size = Math.max(.01, Math.tan(T.MathUtils.degToRad(stage.cam.fov) / 2) * far * Math.max(1, stage.cam.aspect) * 1.9);
    cur = [colour, ...at.toArray().map((v) => +v.toFixed(2)), +sp.theta.toFixed(3), +sp.phi.toFixed(3), +size.toFixed(3), '']; const q = plane(cur); sheetOf = { q, uu: size * size, flat: new T.Plane().setFromNormalAndCoplanarPoint(q.n, q.at), raw: [], was: null, full: false }; const p = spot(e); if (p) sheetOf.raw.push(p); });
  cv.addEventListener('pointermove', (e) => { if (!cur) return; for (const c of e.getCoalescedEvents?.() || [e]) { const p = spot(c), l = sheetOf.raw[sheetOf.raw.length - 1]; if (p && (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > .004)) sheetOf.raw.push(p); } live(); });
  const end = () => { if (!cur) return; const L = sheetOf.raw; if (L.length === 1) L.push([L[0][0] + .006, L[0][1] + .006]); if (L.length) live(true); cur = null; sheetOf = null; draw(); }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  function draw() {
    if (on && !may()) on = false; cv.classList.toggle('on', on); stage.host.classList.toggle('drawing', on); const n = mine().length, k = [on, colour, n, may()].join(); if (k === seen) return; seen = k; tools.hidden = !may(); if (tools.hidden) return;
    const b = (ic, t, f, o = {}) => h('button.ib', { type: 'button', 'aria-label': t, title: t, onclick: () => { sfx.tap(); f(); draw(); }, ...o }, icon(ic));
    fill(tools, on ? [COL.map((c, i) => h('button.inkc', { type: 'button', 'aria-label': NAME[i], 'aria-pressed': String(i === colour), style: { '--ink-c': c }, onclick: () => { colour = i; sfx.tap(); draw(); } })), n ? b('undo', 'Take the last line away', () => put(mine().slice(0, -1))) : null, n ? b('wipe', 'Wipe everything away', () => put([])) : null] : null, b(on ? 'check' : 'pen', on ? 'Put the pen down' : 'Draw on the model', () => { on = !on; if (on) stage.spin = 0; }, { 'aria-pressed': String(on) }));
  }
  stage.after = paint; const offs = [room.onPeers(draw), room.onState(draw), room.onHost(draw)]; draw();
  return { /** A new model: the lines belonged to the old one. */ clear() { if (room.mine.d) room.put({ d: null }); cur = null; draw(); }, destroy() { offs.forEach((f) => f()); stage.after = null; if (room.mine.d) room.put({ d: null }); cv.remove(); tools.remove(); } };
}
