// A scene used only by a game: the balance behind "Acid or Base?".
// Blood is a balance. CO2 is the acid on the left, bicarbonate the base on the right, and the needle shows the pH. Too much on the left or
// too little on the right tips it to the acid side.
import { T, V, plastic, ghostly } from './engine.js';
import { clamp } from '../lib/dom.js';
import { molecules } from '../lib/content.js';

const LAYERS = [[5, .3, .17], [8, .62, .33], [7, .46, .58], [4, .27, .8], [2, .12, 1]], SLOT = LAYERS.flatMap(([n, r, y], k) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + k * 1.1, q = n === 5 && !i ? 0 : r; return [Math.cos(a) * q, y, Math.sin(a) * q]; })), MOST = SLOT.length, NORMAL = 12;
const count = (v, normal) => clamp(Math.round((v / normal) * NORMAL), 2, MOST);

async function scale(kit) {
  const s = kit.s, M = await molecules(), steel = plastic('#e4efec', { metalness: .85, roughness: .24 }), brass = plastic('#ffc961', { metalness: .8, roughness: .28 }), lathe = (pts, mat, p) => { const m = kit.mesh(new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), 56), mat, p); m.userData.nopick = true; return m; };
  const PIVOT = 1.35, ARM = 2.35, ROPE = 1.5; lathe([[0, -2.05], [1.05, -2.05], [1.1, -1.97], [1, -1.88], [.55, -1.78], [.24, -1.55], [.13, -1.2], [.1, .2], [.12, PIVOT - .25], [.2, PIVOT - .12], [0, PIVOT - .1]], steel);
  // the beam, thick in the middle, and the needle on top of it
  const beam = new T.Group(); beam.position.set(0, PIVOT, 0); kit.add(beam); const L = []; for (let i = 0; i <= 24; i++) { const u = i / 24 - .5; L.push(new T.Vector2(i === 0 || i === 24 ? 0 : .045 + .085 * (1 - (u * 2) ** 2), u * ARM * 2)); } const bar = new T.Mesh(new T.LatheGeometry(L, 24), brass); bar.rotation.z = Math.PI / 2; bar.scale.z = .7; beam.add(bar); const hub = new T.Mesh(kit.big, brass); hub.scale.setScalar(.2); beam.add(hub);
  const needle = new T.Group(); needle.position.set(0, PIVOT, .16); kit.add(needle); const nm = new T.Mesh(new T.ConeGeometry(.06, 1.16, 14), plastic('#ffffff')); nm.position.y = .58; needle.add(nm);
  // the dial: acid, just right, alkaline
  const dial = (from, to, col) => { const m = kit.mesh(new T.RingGeometry(1.02, 1.34, 40, 1, Math.PI / 2 - to, to - from), plastic(col, { side: T.DoubleSide, rim: 0 }), [0, PIVOT, .02]); m.userData.nopick = true; return m; }; dial(-1.02, -.1, '#ff6f8d'); dial(-.1, .1, '#35d08a'); dial(.1, 1.02, '#5f9dff');
  const glass = [], pans = [-1, 1].map((side) => {
    const g = new T.Group(); kit.add(g); const bowl = new T.Mesh(new T.LatheGeometry([[0, -.02], [.35, 0], [.7, .13], [.92, .36], [1, .62]].map(([x, y]) => new T.Vector2(x, y)), 48), ghostly('#dff7f1', 1.15)); g.add(bowl); glass.push(bowl); const rim = new T.Mesh(new T.TorusGeometry(1, .035, 10, 56), brass); rim.rotation.x = Math.PI / 2; rim.position.y = .62; g.add(rim);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + .5, p = V(Math.cos(a), .62, Math.sin(a)), top = V(0, .62 + ROPE, 0), d = top.clone().sub(p), r = new T.Mesh(new T.CylinderGeometry(.013, .013, d.length(), 6), steel); r.position.copy(p).addScaledVector(d, .5); r.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(r); } return { g, side };
  });
  // molecules, as one mesh for each pan
  const pile = (id, colors, H) => { const m = M.get(id), at = m.a.map((e, i) => [m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2], e === 'C' ? .125 : .15, colors[e]]); if (H) at.push([1.25, 1.55, .9, .085, colors.H]); const I = kit.inst(kit.sphere, plastic('#ffffff', { roughness: .3 }), MOST * at.length), c = new T.Color(); I.userData.nopick = true; for (let i = 0; i < MOST; i++) at.forEach((x, k) => I.setColorAt(i * at.length + k, c.set(x[4]))); return { I, at, u: new Float32Array(MOST), n: NORMAL }; };
  const P = [pile('co2', { C: '#6b1f33', O: '#ff6f8d' }), pile('hco3', { C: '#1e3f78', O: '#5f9dff', H: '#ffffff' }, true)]; P.forEach((p) => p.u.fill(1, 0, NORMAL));
  const Q = SLOT.map((_, i) => new T.Quaternion().setFromEuler(new T.Euler(i * 2.1, i * 1.3, i * .7))), X = new T.Matrix4(), v = V(), one = new T.Quaternion(), act = { spin: 0, view: { box: [3.72, 2.5], at: [0, .32, 0], dir: [.05, .13, 1] } }; let a = 0, w = 0, goal = 0;
  act.start = () => { s.label(V(-1.5, PIVOT + .82, 0), 'too acid', { pin: 1, dy: -9, cls: 'mini' }); s.label(V(1.62, PIVOT + .82, 0), 'too alkaline', { pin: 1, dy: -9, cls: 'mini' }); for (const [k, t] of [[0, 'CO2, an acid'], [1, 'HCO3-, a base']]) s.label(() => pans[k].g.position.clone().add(V(0, -.05, .9)), t, { pin: 1, dy: 6, cls: k ? 'base' : 'acid' }); };
  /** What the blood holds. Without numbers the balance goes back to healthy blood. */
  act.set = (ph = 7.4, co2 = 40, hco3 = 24) => { goal = clamp((7.4 - ph) * 1.05, -.4, .4); P[0].n = count(co2, 40); P[1].n = count(hco3, 24); };
  act.tick = (t, dt) => {
    for (let k = 0; k < 2; k++) { w += ((goal - a) * 26 - w * 4.2) * (dt / 2); a += w * (dt / 2); } const tilt = a + Math.sin(t * 1.3) * .006; beam.rotation.z = tilt; needle.rotation.z = tilt * 1.95;
    pans.forEach(({ g, side }, k) => { g.position.set(side * ARM * Math.cos(tilt), PIVOT + side * ARM * Math.sin(tilt) - ROPE - .62, 0); const p = P[k]; for (let i = 0; i < MOST; i++) { p.u[i] = clamp(p.u[i] + (i < p.n ? dt * 2.2 : -dt * 3), i < p.n ? 0 : 0, 1); const u = p.u[i], e = u * u * (3 - 2 * u), z = SLOT[i], drop = (1 - e) * (i < p.n ? 1.5 : .5); p.at.forEach((x, j) => { v.set(x[0], x[1], x[2]).multiplyScalar(.125).applyQuaternion(Q[i]); p.I.setMatrixAt(i * p.at.length + j, X.compose(v.set(g.position.x + z[0] + v.x, g.position.y + z[1] + drop + v.y, z[2] + v.z), one, V(1, 1, 1).multiplyScalar(Math.max(1e-4, x[3] * Math.min(1, u * 3))))); }); } p.I.instanceMatrix.needsUpdate = true; });
  };
  return act;
}
export default { scale };
