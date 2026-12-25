// Molecules, water and the 3D pathway track.
import { T, V, plastic, glow, waxy, Beads, buildMolecule, loadModel } from './engine.js';
import { lerp, clamp } from '../lib/dom.js';
import { molecules, pathways } from '../lib/content.js';

const CARB = ['#6c7a80', '#ffb35a', '#7fb4ff', '#8fe3c4'];
async function mols(kit, arg) {
  const s = kit.s, M = await molecules(), act = { spin: 0, groups: [] };
  const lay = (ids, first) => {
    const old = act.groups; act.groups = []; s.clearLabels(); let x = 0; const items = ids.map((id, i) => { const m = M.get(id); if (!m) return null; const g = buildMolecule(m, { carbon: ids.length > 1 ? CARB[(i + 1) % 4] : undefined }), w = new T.Group(); w.add(g); w.name = m.n; const r = g.userData.radius; return { w, g, r, m }; }).filter(Boolean);
    const cols = s.w && s.w < s.hh * 1.15 && items.length > 2 ? 2 : items.length, rows = Math.ceil(items.length / cols), R = Math.max(...items.map((i) => i.r)), gx = R * 2.05, gy = R * 1.9;
    items.forEach((it, i) => { const row = Math.floor(i / cols), n = Math.min(cols, items.length - row * cols), k = i % cols; it.w.position.set((k - (n - 1) / 2) * gx, ((rows - 1) / 2 - row) * gy, 0); it.w.scale.setScalar(first ? 1 : .01); kit.add(it.w); act.groups.push(it); });
    act.start = () => { s.clearLabels(); act.groups.forEach((it) => s.label(() => it.w.localToWorld(V(0, -it.r * .82, 0)), it.m.n, { pin: 1, dy: 6 })); }; if (!first) act.start();
    if (!first) { s.tween(.6, (u) => items.forEach((it) => it.w.scale.setScalar(Math.max(.01, u)))); s.tween(.35, (u) => old.forEach((it) => it.w.scale.setScalar(Math.max(.01, 1 - u))), { done: () => old.forEach((it) => kit.g.remove(it.w)) }); }
    act.view = { r: Math.max((Math.min(cols, items.length) * gx) / 2, rows * gy * .5 + R * .15) * 1.02, dir: [.12, .16, 1] };
  };
  lay((arg || 'glucose').split(','), true); act.cue = () => {}; act.tick = (t, dt) => act.groups.forEach((it, i) => { it.g.rotation.y += dt * .35; it.g.rotation.x = Math.sin(t * .5 + i) * .18; });
  act.pick = (p) => { const n = p.name; const it = act.groups.find((i) => i.m.n === n); if (it) document.dispatchEvent(new CustomEvent('open-molecule', { detail: it.m.id })); };
  return act;
}

async function water(kit) {
  const s = kit.s, M = await molecules(), N = 40, O = kit.inst(kit.sphere, plastic('#f0414b', { roughness: .22 }), N), H = kit.inst(kit.sphere, plastic('#f4f8f7', { roughness: .22 }), N * 2), r = (i) => { const x = Math.sin(i * 127.1) * 43758.5; return x - Math.floor(x); };
  const PT = [], P = Array.from({ length: N }, (_, i) => ({ p: (() => { let best = null, bd = -1; for (let k = 0; k < 12; k++) { const c = V((r(i * 13 + k) - .5) * 9.6, (r(i * 17 + k + 300) - .5) * 7.2, .6 - r(i * 19 + k + 600) * 4.6), d = PT.length ? Math.min(...PT.map((q) => q.distanceTo(c))) : 9; if (d > bd) { bd = d; best = c; } } PT.push(best); return best; })(), q: new T.Quaternion().setFromEuler(new T.Euler(r(i + 7) * 6, r(i + 17) * 6, r(i + 27) * 6)), f: r(i + 50) * 6 })), M4 = new T.Matrix4(), hb = kit.inst(new T.CylinderGeometry(1, 1, 1, 6), glow('#8fe3ff', 1), 60), S = { hb: 0, acid: 0, buf: 0 };
  hb.userData.nopick = O.userData.nopick = H.userData.nopick = true;
  const h1 = V(.76, .59, 0), h2 = V(-.76, .59, 0), up = V(0, 1, 0), prot = new Beads(kit, 14, .3, '#ffd25a', true), ace = buildMolecule(M.get('lactate'), { carbon: '#8fe3c4' }), bic = buildMolecule(M.get('hco3'), { carbon: '#c3a8ff' }); ace.position.set(-1.6, .1, 1.9); bic.position.set(1.9, -.3, 1.9); ace.scale.setScalar(.001); bic.scale.setScalar(.001); kit.add(ace, bic);
  const to = (o) => { const a = { ...S }; s.tween(1, (u) => { for (const k in S) S[k] = lerp(a[k], o[k] || 0, u); ace.scale.setScalar(Math.max(.001, S.acid * .85)); bic.scale.setScalar(Math.max(.001, S.buf * .85)); }); };
  return { spin: .06, view: { r: 3.6, dir: [.2, .15, 1] }, tick(t, dt) {
    const pos = P.map((a, i) => a.p.clone().add(V(Math.sin(t * .6 + a.f) * .25, Math.cos(t * .5 + a.f * 2) * .25, Math.sin(t * .4 + a.f) * .2)));
    P.forEach((a, i) => { a.q.multiply(new T.Quaternion().setFromAxisAngle(V(Math.sin(a.f), 1, 0).normalize(), dt * .35)); O.setMatrixAt(i, M4.compose(pos[i], a.q, V(.36, .36, .36))); [h1, h2].forEach((hh, j) => H.setMatrixAt(i * 2 + j, M4.compose(pos[i].clone().add(hh.clone().applyQuaternion(a.q).multiplyScalar(.5)), a.q, V(.22, .22, .22)))); }); O.instanceMatrix.needsUpdate = H.instanceMatrix.needsUpdate = true;
    let k = 0; if (S.hb > .02) for (let i = 0; i < N && k < 60; i++) for (let j = i + 1; j < N && k < 60; j++) { const d = pos[j].clone().sub(pos[i]), L = d.length(); if (L > .8 && L < 2.5) hb.setMatrixAt(k++, M4.compose(pos[i].clone().addScaledVector(d, .5), new T.Quaternion().setFromUnitVectors(up, d.normalize()), V(.03 * S.hb, L * .55, .03 * S.hb))); } for (; k < 60; k++) hb.setMatrixAt(k, M4.makeScale(0, 0, 0)); hb.instanceMatrix.needsUpdate = true;
    ace.rotation.y += dt * .4; bic.rotation.y -= dt * .4; for (let i = 0; i < 14; i++) { const u = (i / 14 + t * .16) % 1, a = i * 2.4; if (S.buf > .5) { prot.set(i, lerp(-1.6 + Math.cos(a) * 2.4, 1.9, u), lerp(Math.sin(a) * 2.2, -.3, u), 1.8, S.buf * Math.sin(u * Math.PI) * .7); } else prot.set(i, -1.6 + Math.cos(a) * u * 3.2, Math.sin(a) * u * 2.6, 1.8 + Math.sin(a * 2) * u, S.acid * Math.sin(u * Math.PI) * .8); }
  }, cues: { overview: () => { to({}); s.clearLabels(); s.label(() => P[0].p.clone(), 'Water molecule'); s.view({ r: 3.6, dir: [.2, .15, 1] }); }, hbond: () => { to({ hb: 1 }); s.clearLabels(); s.label(() => P[3].p.clone().lerp(P[7].p, .1), 'Hydrogen bonds'); s.view({ r: 2.4, dir: [.3, .1, 1] }); }, acid: () => { to({ acid: 1 }); s.clearLabels(); s.label(ace, 'An acid lets go'); s.label(V(-3.4, 1.4, 1.8), 'H+', { cls: 'hot' }); s.view({ r: 2.9, at: [-1.2, 0, .8], dir: [.1, .1, 1] }); }, buffer: () => { to({ acid: 1, buf: 1 }); s.clearLabels(); s.label(ace, 'Acid added'); s.label(bic, 'Bicarbonate catches H+'); s.view({ r: 3, at: [.1, 0, .8], dir: [0, .1, 1] }); } }, start() { this.cues.overview(); } };
}

let blobGeo; const blob = () => blobGeo;
/** Enzymes on the track borrow the surface of a real enzyme (dihydrofolate reductase), in grey so that it can be tinted. */
async function realBlob() { if (blobGeo) return; const g = (await loadModel('dhfr')).getObjectByName('surface').geometry.clone(), c = g.attributes.color, a = new Float32Array(c.count * 3); for (let i = 0; i < c.count; i++) { const l = Math.min(1, Math.pow(c.getY(i), .8) * 1.75); a[i * 3] = a[i * 3 + 1] = a[i * 3 + 2] = l; } g.setAttribute('color', new T.BufferAttribute(a, 3)); g.computeBoundingSphere(); const q = g.boundingSphere, P = g.attributes.position, N = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { N[i * 3] = (P.getX(i) - q.center.x) / q.radius * 1.12; N[i * 3 + 1] = (P.getY(i) - q.center.y) / q.radius * 1.12; N[i * 3 + 2] = (P.getZ(i) - q.center.z) / q.radius * 1.12; } g.setAttribute('position', new T.BufferAttribute(N, 3)); g.computeBoundingSphere(); g.computeBoundingBox(); blobGeo = g; }
export const enzymeShape = async () => { await realBlob(); return blobGeo; };
const short = (s) => s.replace(/ \(.*\)/, '');
/** The track: molecules on stations, an enzyme between each pair. cue "step:n" walks along it, step:0 is the map.
 *  A line breaks where a step starts from an earlier molecule. A ring may list its members (ring), side molecules (out: position in ring radii)
 *  and a member that joins a step as its second substrate (join). */
async function path(kit, id) {
  await realBlob(); const s = kit.s, M = await molecules(), P = (await pathways())[id], S = P.steps, n = S.length, ring = P.shape === 'ring', act = { cur: 0, spin: 0 }, asp = s.w / s.hh, small = s.hh < 520 || s.w < 420, cols = asp < .95 ? 3 : asp < 1.7 ? 4 : 5;
  const names = [], pos = [], A = [], B = [], E = [], J = [], add = (name, p) => { names.push(name); pos.push(p); return names.length - 1; };
  if (ring) {
    const R0 = P.ring || S.map((x) => x[0]), N = R0.length, R = Math.max(5, N * 1.12), fx = asp > 1.05 ? 1.2 : 1, fy = asp < .9 ? 1.25 : 1, on = (k) => { const a = Math.PI / 2 - (k / N) * Math.PI * 2; return V(Math.cos(a) * R * fx, Math.sin(a) * R * fy, 0); }; R0.forEach((m, k) => add(m, on(k)));
    S.forEach((x, i) => { const find = (m) => { const k = names.indexOf(m); return k >= 0 ? k : add(m, V((P.out?.[m]?.[0] ?? 1.6) * R, (P.out?.[m]?.[1] ?? 0) * R, 0)); }; A[i] = find(x[0]); B[i] = find(x[2]); J[i] = x[3].join ? names.indexOf(x[3].join) : -1; const from = J[i] >= 0 ? J[i] : A[i], arc = from < N && B[i] < N; E[i] = arc ? on(from + (((B[i] - from) % N) + N) % N / 2) : pos[A[i]].clone().lerp(pos[B[i]], .5); });
  } else {
    S.forEach((x, i) => { if (!i || S[i - 1][2] !== x[0]) add(x[0]); A[i] = names.length - 1; B[i] = add(x[2]); J[i] = -1; });
    names.forEach((_, i) => { const row = Math.floor(i / cols), c = i % cols; pos[i] = V(((row % 2 ? cols - 1 - c : c) - (cols - 1) / 2) * 6.4, -row * 6.2, Math.sin(i * 1.3) * .8); }); const mid = Math.min(...pos.map((p) => p.y)) / 2, xs = pos.map((p) => p.x), mx = (Math.max(...xs) + Math.min(...xs)) / 2; pos.forEach((p) => { p.y -= mid; p.x -= mx; }); S.forEach((_, i) => { E[i] = pos[A[i]].clone().lerp(pos[B[i]], .5); });
  }
  const nodes = names.map((name, i) => { const m = M.get(name), g = new T.Group(); if (m) { const b = buildMolecule(m, { hideH: m.h > 26 }); b.scale.setScalar(Math.min(.62, 2.15 / b.userData.radius)); g.add(b); g.userData.spin = b; } else { const t = new T.Mesh(blob(), waxy({ color: '#f3d9c4', roughness: .5, vertexColors: true })); t.scale.setScalar(.85); g.add(t); g.userData.spin = t; } g.position.copy(pos[i]); g.name = m ? m.n : name; g.userData.mol = m?.id; kit.add(g); return g; });
  const size = (st) => (st[3].key === 2 ? 1.5 : 1.25), line = plastic('#e9f6f3', { roughness: .6 }), dots = (a, b) => { const d = b.clone().sub(a), L = d.length(); if (L < 2.6) return; for (const f of L > 5 ? [.42, .55, .68] : [.52, .72]) { const k = kit.ball(.075, line, a.clone().addScaledVector(d, f).toArray()); k.userData.nopick = true; } };
  const enz = S.map((st, i) => { const e = new T.Mesh(blob(), waxy({ color: st[3].key === 2 ? '#ffc23d' : st[3].irr ? '#ff7d95' : '#6fa6ff', vertexColors: true })); e.scale.setScalar(size(st)); e.position.copy(E[i]).add(V(0, 0, .3)); e.name = st[1]; kit.add(e); dots(pos[A[i]], E[i]); dots(pos[B[i]], E[i]); if (J[i] >= 0) dots(pos[J[i]], E[i]); return e; });
  const under = (k, up) => () => pos[k].clone().add(V(0, up ? 2.3 : -1.9, 0));
  const lab = (i) => { s.clearLabels(); if (!i) { nodes.forEach((g, k) => { if (small && (ring ? nodes.length > 6 && k % 2 : k && k !== nodes.length - 1)) return; s.label(under(k), short(g.name), { pin: 1, dy: 0, cls: 'mini' }); }); S.forEach((st, k) => { if (st[3].key === 2) s.label(enz[k], st[1], { pin: 1, dy: 10, cls: 'key' }); }); return; }
    const st = S[i - 1], a = A[i - 1], b = B[i - 1], j = J[i - 1], hi = (k) => pos[k].y > E[i - 1].y + 2; for (const k of j >= 0 ? [a, b, j] : [a, b]) s.label(under(k, hi(k)), short(nodes[k].name), { pin: 1, dy: 0 }); s.label(enz[i - 1], st[1], { cls: st[3].key === 2 ? 'key' : 'enz', side: 0 }); if (st[3].out) s.label(enz[i - 1].position.clone().add(V(.5, .9, 0)), '+ ' + st[3].out, { side: 1, cls: 'hot' }); if (st[3].in) s.label(enz[i - 1].position.clone().add(V(.5, -.7, 0)), 'uses ' + st[3].in, { side: 1 }); };
  let ghost = null; const mover = new T.Group(); kit.add(mover);
  const go = (i) => { i = clamp(+i || 0, 0, n); act.cur = i; lab(i); mover.clear(); ghost = null; enz.forEach((e, k) => { e.material.emissive?.set(k === i - 1 ? e.material.color : '#000000'); e.material.emissiveIntensity = k === i - 1 ? .25 : 0; });
    if (!i) { const xs = pos.map((p) => p.x), ys = pos.map((p) => p.y), hx = (Math.max(...xs) + Math.min(...xs)) / 2, hy = (Math.max(...ys) + Math.min(...ys)) / 2; s.view({ box: [(Math.max(...xs) - Math.min(...xs)) / 2 + 2.1, (Math.max(...ys) - Math.min(...ys)) / 2 + 2.6], at: [hx, hy, 0], dir: [0, .14, 1] }); }
    else { const a = pos[A[i - 1]], b = pos[B[i - 1]], pts = [a, b, E[i - 1], ...(J[i - 1] >= 0 ? [pos[J[i - 1]]] : [])], c = pts.reduce((q, p) => q.add(p), V()).divideScalar(pts.length), r = Math.max(...pts.map((p) => p.distanceTo(c))); s.view({ r: r + 2.35, at: [c.x, c.y - .1, c.z], dir: [.1, .14, 1] }); const mm = M.get(S[i - 1][0]); if (mm) { const g = buildMolecule(mm, { hideH: mm.h > 26 }), k = Math.min(.4, 1.3 / g.userData.radius); mover.add(g); ghost = { a, e: E[i - 1], b, g, k }; } }
    document.dispatchEvent(new CustomEvent('path-step', { detail: { id, step: i } })); };
  act.go = go; act.cues = {}; act.cue = (c) => { if (c.startsWith('step:')) go(c.slice(5)); }; act.start = () => go(0); act.view = { r: 9, dir: [0, .18, 1] };
  act.tick = (t, dt) => { nodes.forEach((g, i) => { g.userData.spin.rotation.y += dt * .3; g.userData.spin.rotation.x = Math.sin(t * .4 + i) * .2; }); enz.forEach((e, i) => { const u = (t * .38) % 1, sq = i === act.cur - 1 ? 1 + Math.sin(clamp((u - .35) / .3, 0, 1) * Math.PI) * -.12 : 1; e.scale.setScalar(size(S[i]) * sq); e.rotation.z = Math.sin(t * .3 + i) * .15; }); if (ghost) { const u = (t * .38) % 1; u < .5 ? mover.position.lerpVectors(ghost.a, ghost.e, u * 2) : mover.position.lerpVectors(ghost.e, ghost.b, u * 2 - 1); mover.position.z += 1.1; mover.position.y += Math.sin(u * Math.PI) * .5; ghost.g.scale.setScalar(ghost.k * Math.min(1, u * 8, (1 - u) * 8)); ghost.g.rotation.y += dt * 1.4; } };
  act.pick = (p) => { let i = enz.findIndex((e) => e === p.object); if (i >= 0) return go(i + 1); i = nodes.findIndex((g) => g.name === p.name); if (i >= 0 && nodes[i].userData.mol) document.dispatchEvent(new CustomEvent('open-molecule', { detail: nodes[i].userData.mol })); };
  return act;
}

export const GROUPS = { hydroxyl: ['Hydroxyl', '#ff6b6b'], carboxylate: ['Carboxylate', '#ff3f56'], phosphate: ['Phosphate', '#ff9a2e'], amine: ['Amine', '#5a82ff'], amide: ['Amide', '#35b6ff'], aromatic: ['Aromatic ring', '#a884ff'], ketone: ['Ketone', '#ff5fb0'], aldehyde: ['Aldehyde', '#ffc23d'], alkene: ['Double bond', '#46d19a'], ester: ['Ester', '#ff9e70'], thioester: ['Thioester', '#d6e04a'], thiol: ['Thiol', '#f2d021'], disulphide: ['Disulphide', '#e0b000'] };
const ENAME = { H: 'Hydrogen', C: 'Carbon', N: 'Nitrogen', O: 'Oxygen', P: 'Phosphorus', S: 'Sulphur', Fe: 'Iron', F: 'Fluorine', I: 'Iodine', Cl: 'Chlorine' };
/** The molecule library: one molecule or two side by side, as sticks, as filled spheres, or coloured by functional group. */
async function viewer(kit, arg) {
  const s = kit.s, M = await molecules(), ids = arg.split(',').filter((i) => M.has(i)), act = { spin: 0 }; let items = [], tag = null, o = { style: 'stick' };
  const build = () => { items.forEach((i) => kit.g.remove(i.w)); s.clearLabels(); tag = null; const cl = Object.fromEntries(Object.entries(GROUPS).map(([k, v]) => [k, v[1]]));
    items = ids.map((id) => { const m = M.get(id), g = buildMolecule(m, { fill: o.style === 'fill', groups: o.style === 'groups' ? (o.only ? { [o.only]: cl[o.only] } : cl) : null, carbon: ids.length > 1 ? CARB[ids.indexOf(id) + 1] : undefined }), w = new T.Group(); w.add(g); w.name = m.n; kit.add(w); return { m, g, w, r: g.userData.radius }; });
    const R = Math.max(...items.map((i) => i.r)), tall = s.w < s.hh * 1.05 && items.length > 1; items.forEach((it, i) => { const d = (i - (items.length - 1) / 2) * R * 2.05; it.w.position.set(tall ? 0 : d, tall ? -d : 0, 0); if (items.length > 1) s.label(() => it.w.localToWorld(V(0, -it.r * .85, 0)), it.m.n, { pin: 1, dy: 4 }); });
    if (o.style === 'groups') items.forEach((it) => { for (const k in GROUPS) { const L = it.m.gr[k]; if (!L || (o.only && o.only !== k)) continue; const c = L.slice(0, k === 'aromatic' ? 6 : k === 'phosphate' ? 4 : 2), p = c.reduce((a, i) => a.add(V(it.m.p[i * 3], it.m.p[i * 3 + 1], it.m.p[i * 3 + 2]).divideScalar(c.length)), V()); s.label(() => it.g.localToWorld(p.clone()), GROUPS[k][0], { cls: 'mini' }); } });
    act.view = { r: (items.length > 1 ? R * 2.05 : R * 1.04), dir: [.12, .16, 1] }; };
  build(); act.start = () => { build(); s.view(act.view, 0); }; act.set = (n) => { o = { ...o, ...n }; build(); }; act.mols = ids.map((i) => M.get(i)); act.cue = () => {};
  act.tick = (t, dt) => items.forEach((it, i) => { it.g.rotation.y += dt * .3; it.g.rotation.x = Math.sin(t * .5 + i) * .16; });
  act.pick = (p) => { const it = items.find((i) => i.m.n === p.name), k = p.object.userData.atoms?.[p.id]; if (!it || k == null) return; if (tag) { tag.el.remove(); tag.ln.remove(); s.labels = s.labels.filter((l) => l !== tag); } tag = s.label(() => it.g.localToWorld(V(it.m.p[k * 3], it.m.p[k * 3 + 1], it.m.p[k * 3 + 2])), ENAME[it.m.a[k]] || it.m.a[k], { pin: 1, dy: 12, cls: 'key' }); };
  return act;
}
export default { mols, water, path, viewer };
