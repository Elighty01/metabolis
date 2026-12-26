// Scenes used only by games: the vessel of Enzyme Run and the tug of war of Acid-Base Duel.
import { T, V, plastic, waxy, glow, ghostly, Beads, buildMolecule, loadModel } from './engine.js';
import { clamp, lerp } from '../lib/dom.js';
import { molecules } from '../lib/content.js';
import { enzymeShape } from './scenes-chem.js';
import { makeBody } from './tissue.js';

export const GAP = 44, LANE = 2.15, LANES = ['#5f9dff', '#4fdc9c', '#ffc23d'];
const PER = 14, LEN = 126, TINT = ['#e0344a', '#8aa4ff', '#a884ff', '#ff9a63', '#ffd45e', '#ff6f8f', '#5fc0ff', '#46d19a'];

/** A blood vessel to race through. The game moves act.D (distance) and act.x (side to side) and places gates on the track. */
async function run(kit) {
  const s = kit.s, M = await molecules(), shape = await enzymeShape(), blood = (await kit.model('blood')).userData.nodes, bend = { value: new T.Vector2() }, W = kit.g;
  // The world curves away with distance, so a straight track looks like a winding vessel.
  const seen = new WeakSet(), bendy = (m) => { if (seen.has(m)) return m; seen.add(m); const f = m.onBeforeCompile, k = m.customProgramCacheKey?.() || ''; m.onBeforeCompile = (sh, r) => { f?.call(m, sh, r); sh.uniforms.uBend = bend; sh.vertexShader = 'uniform vec2 uBend;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.xy += uBend * mvPosition.z * mvPosition.z; gl_Position = projectionMatrix * mvPosition;'); }; m.customProgramCacheKey = () => 'bend' + k; return m; };
  const bent = (v) => { const q = v.clone().applyMatrix4(s.cam.matrixWorldInverse); q.x += bend.value.x * q.z * q.z; q.y += bend.value.y * q.z * q.z; return q.applyMatrix4(s.cam.matrixWorld); };
  // vessel wall: a sheet of endothelial cells, each with the bump of its nucleus
  const nz = 180, na = 72, P = new Float32Array((nz + 1) * (na + 1) * 3), C = new Float32Array(P.length), I = [], lo = new T.Color('#5d0d18'), mid = new T.Color('#b52a38'), hi = new T.Color('#f08a86'), c = new T.Color(), TAU = Math.PI * 2;
  for (let i = 0; i <= nz; i++) for (let j = 0; j <= na; j++) { const z = 12 - (i / nz) * LEN, a = (j / na) * TAU, k = (i * (na + 1) + j) * 3, row = Math.floor(((z / PER) * 5 + 500)), fz = (z / PER) * 5 + 500 - row, fa = ((a / TAU) * 11 + (row % 2) * .5) % 1, dz = fz - .5, da = fa - .5, bump = Math.exp(-(dz * dz * 14 + da * da * 16)), seam = Math.min(1, Math.min(.5 - Math.abs(dz), .5 - Math.abs(da)) * 7), wave = .16 * Math.sin(a * 3 + (z / PER) * TAU) + .12 * Math.cos(a * 5 - (z / PER) * TAU * 2), r = 4.7 + wave - bump * .34 - seam * .09;
    P[k] = Math.cos(a) * r; P[k + 1] = Math.sin(a) * r; P[k + 2] = z; c.copy(lo).lerp(mid, .25 + .75 * seam).lerp(hi, bump * .5 + Math.max(0, wave) * .5); c.toArray(C, k); if (i < nz && j < na) { const q = i * (na + 1) + j; I.push(q, q + na + 1, q + 1, q + 1, q + na + 1, q + na + 2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); { const N = g.attributes.normal, a = V(), b = V(); for (let i = 0; i <= nz; i++) { const p = i * (na + 1), q = p + na; a.fromBufferAttribute(N, p).add(b.fromBufferAttribute(N, q)).normalize(); N.setXYZ(p, a.x, a.y, a.z); N.setXYZ(q, a.x, a.y, a.z); } } const wall = kit.mesh(g, bendy(waxy({ vertexColors: true, side: T.DoubleSide, roughness: .42, clearcoat: .5, rim: .2 }))); wall.frustumCulled = false; wall.userData.nopick = true;
  const NR = 34, rbc = kit.inst(blood.rbc.geometry, bendy(s.own(blood.rbc.material)), NR), MX = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), rnd = (i) => { const x = Math.sin(i * 91.7) * 43758.5; return x - Math.floor(x); }; rbc.userData.nopick = true;
  const gates = [0, 1].map(() => { const G = new T.Group(), e = LANES.map((col, i) => { const m = new T.Mesh(shape, bendy(waxy({ color: col, vertexColors: true, rim: .7 }))); m.position.set((i - 1) * LANE, -.35, 0); m.scale.setScalar(1.18); m.frustumCulled = false; G.add(m); return m; }); kit.add(G); G.visible = false; return { G, e, at: -1, hit: -1, t: 0 }; });
  const coins = new Beads(kit, 15, .2, '#ffe27a', true); bendy(coins.m.material); const spark = new Beads(kit, 60, .09, '#ffffff', true), sp = Array.from({ length: 60 }, () => ({ p: V(), v: V(), l: 0 })); let sn = 0;
  const me = new T.Group(); kit.add(me); let mol = null, shake = 0, tx = 0, ghosts = new Map(), roll = 0;
  const act = { spin: 0, D: 0, x: 0, coin: [], bent, view: null,
    player(id) { const m = M.get(id), old = mol; mol = null; if (m) { const b = buildMolecule(m, { hideH: m.h > 26 }); b.traverse((o) => { if (o.isMesh) { bendy(o.material); o.frustumCulled = false; } }); b.scale.setScalar(Math.min(.5, 1.25 / b.userData.radius)); mol = b; me.add(b); const k = b.scale.x; s.tween(.45, (u) => b.scale.setScalar(Math.max(.001, k * (1 + Math.sin(u * Math.PI) * .5) * u))); } if (old) me.remove(old); },
    /** Put three enzymes across the track at distance `at`. */
    gate(at) { const G = gates.find((x) => x.at === at) || gates.reduce((a, b) => (a.at < b.at ? a : b)); G.at = at; G.hit = -1; G.e.forEach((e) => { e.visible = true; e.scale.setScalar(1.18); }); return G; },
    hit(at, lane, ok) { const G = gates.find((x) => x.at === at); if (!G) return; G.hit = lane; G.ok = ok; G.t = 0; if (!ok) shake = 1; act.burst(ok ? LANES[lane] : '#ff5a6e', ok ? 34 : 14); },
    burst(col, n) { for (let i = 0; i < n; i++) { const q = sp[sn]; spark.color(sn, col); q.p.set(me.position.x, me.position.y, .2); q.v.set(rnd(sn + s.t * 7) - .5, rnd(sn * 3 + s.t) - .3, rnd(sn * 5 + s.t) - .2).multiplyScalar(9); q.l = 1; sn = (sn + 1) % 60; } },
    /** Other racers: [{id, name, av, ahead (units), x}] */
    others(L) { const keep = new Set(); for (const o of L) { keep.add(o.id); let q = ghosts.get(o.id); if (!q) { const b = new T.Mesh(kit.sphere, bendy(plastic(TINT[o.av % 8], { roughness: .2 }))); b.scale.setScalar(.5); b.frustumCulled = false; kit.add(b); q = { b, z: -o.ahead, x: o.x, L: null }; q.L = s.label(() => bent(b.position.clone().add(V(0, 1, 0))), o.name, { pin: 1, dy: -24, cls: 'mini' }); ghosts.set(o.id, q); } q.tz = -o.ahead; q.tx = o.x; } for (const [id, q] of ghosts) if (!keep.has(id)) { W.remove(q.b); q.L.el.remove(); q.L.ln.remove(); s.labels = s.labels.filter((l) => l !== q.L); ghosts.delete(id); } },
    start() { s.ctl.enabled = false; s.cam.fov = 62; s.lastView = null; s.cam.position.set(0, 1.05, 7.4); s.cam.lookAt(0, -.3, -9); s.cam.updateProjectionMatrix(); s.scene.fog = new T.Fog('#43070f', 34, 96); s.scene.background = new T.Color('#43070f'); s.ctl.update = () => {}; },
    end() { s.scene.fog = null; s.cam.fov = 30; s.cam.updateProjectionMatrix(); },
    tick(t, dt) {
      act.game?.(dt); const D = act.D; bend.value.set(Math.sin(D * .012) * .0034, Math.sin(D * .017 + 1) * .0021 - .0004); wall.position.z = ((D % PER) + PER) % PER;
      tx = lerp(tx, act.x, Math.min(1, dt * 9)); roll = lerp(roll, (act.x - tx) * .16, Math.min(1, dt * 8)); me.position.set(tx, -1.05 + Math.sin(t * 2.2) * .08, 0); me.rotation.z = -roll * 2; if (mol) { mol.rotation.y += dt * 1.5; mol.rotation.x = Math.sin(t * .9) * .35; }
      shake = Math.max(0, shake - dt * 2.2); s.cam.position.set(tx * .42 + Math.sin(t * 61) * shake * .16, 1.05 + Math.cos(t * 53) * shake * .12, 7.4); s.cam.lookAt(tx * .3, -.3, -9); s.cam.rotation.z += -roll * .35; s.cam.updateMatrixWorld();
      for (let i = 0; i < NR; i++) { const a = rnd(i) * TAU, r = 3.1 + rnd(i + 50) * .9, z = 9 - ((((i / NR) * 96 - D * (.55 + rnd(i + 9) * .25)) % 96) + 96) % 96; E.set(rnd(i + 3) * 6 + t * .6, rnd(i + 5) * 6 + t * .4, i); rbc.setMatrixAt(i, MX.compose(V(Math.cos(a) * r, Math.sin(a) * r * .95, z), Q.setFromEuler(E), V(.82, .82, .82))); } rbc.instanceMatrix.needsUpdate = true;
      gates.forEach((G) => { const z = D - G.at; G.G.visible = G.at >= 0 && z > -98 && z < 12; G.G.position.z = z; if (!G.G.visible) return; G.t += dt; G.e.forEach((e, i) => { e.rotation.y = t * .5 + i * 2; e.rotation.z = Math.sin(t * .7 + i) * .2; if (G.hit === i) { const k = clamp(G.t * 2.4, 0, 1); e.scale.setScalar(G.ok ? 1.18 * (1 + k * .5) : 1.18 * (1 - k * .15)); if (G.ok) e.visible = k < .9; } else { const app = clamp((z + 96) / 14, 0, 1); e.scale.setScalar(1.18 * app); } }); });
      act.coin.forEach((q, i) => { if (i < 15) { const z = D - q.at; coins.set(i, (q.l - 1) * LANE, -1 + Math.sin(t * 4 + i) * .1, z, q.got || z > 9 || z < -92 ? 0 : 1 + .15 * Math.sin(t * 6 + i)); } }); for (let i = act.coin.length; i < 15; i++) coins.set(i, 0, 0, 0, 0);
      sp.forEach((q, i) => { if (q.l > 0) { q.l -= dt * 1.5; q.v.y -= dt * 6; q.p.addScaledVector(q.v, dt); } spark.set(i, q.p.x, q.p.y, q.p.z, Math.max(0, q.l)); });
      ghosts.forEach((q) => { q.z = lerp(q.z, q.tz, Math.min(1, dt * 4)); q.x = lerp(q.x, q.tx, Math.min(1, dt * 6)); q.b.position.set(q.x, -1.05 + Math.sin(t * 3 + q.x) * .08, q.z); const on = q.z > -70 && q.z < 5; q.b.visible = on; q.L.o.off = !on; });
    } };
  return act;
}

/** Acid against base inside a vessel. act.k runs from -1 (all acid) to 1 (all base). */
async function duel(kit) {
  const s = kit.s, N = 130, acid = new Beads(kit, N, .13, '#ffcf33'), base = new Beads(kit, N, .15, '#a98bff'), glass = kit.mesh(new T.CapsuleGeometry(1.06, 5.2, 12, 48), ghostly('#ffd9df', 1)), r = (i) => { const x = Math.sin(i * 57.31) * 43758.5; return x - Math.floor(x); }; glass.rotation.z = Math.PI / 2; glass.userData.nopick = true;
  const org = async (groups, c, x, k) => { const B = await makeBody(kit, ['organs']), g = new T.Group(); B.look((p) => (groups.includes(p.group) ? { solid: 1 } : {}), true); B.root.position.set(-c[0], -c[1], -c[2]); g.add(B.root); g.scale.setScalar(k); g.position.set(x, 0, 0); g.userData.B = B; return kit.add(g); };
  const L = await org(['lungs', 'airway'], [0, 4.95, .15], -4.75, .88), K = await org(['kidneys'], [-.05, 3.09, -.17], 4.75, 1.32), act = { spin: 0, k: 0, kick: 0, view: { box: [6.1, 1.9], dir: [0, .12, 1] }, start() { s.label(L, 'Lungs: CO2, acid', { pin: 1, dy: 46 }); s.label(K, 'Kidneys: HCO3-, base', { pin: 1, dy: 46 }); } }; let k = 0;
  act.tick = (t, dt) => { k = lerp(k, act.k, Math.min(1, dt * 3)); act.kick = Math.max(0, act.kick - dt * 1.6); const edge = -k * 3.1; for (let i = 0; i < N; i++) { const a = r(i) * 6.283 + t * .25, q = Math.sqrt(r(i + 40)) * .84, j = Math.sin(t * 2 + i * 7) * .05 * (1 + act.kick * 5), y = Math.cos(a) * q + j, z = Math.sin(a) * q; const u = (r(i + 80) + t * .012 * (1 + r(i + 3))) % 1; acid.set(i, lerp(-3.4, edge - .1 + act.kick * .3 * Math.sin(i), u), y, z, 1); base.set(i, lerp(3.4, edge + .1 + act.kick * .3 * Math.cos(i), u), y, z, 1); } L.userData.B.tick(t, dt); K.userData.B.tick(t, dt); L.rotation.y = Math.sin(t * .5) * .3; K.rotation.y = Math.sin(t * .5 + 1) * .3; }; act.end = () => { L.userData.B.end(); K.userData.B.end(); };
  return act;
}
export default { run, duel };
