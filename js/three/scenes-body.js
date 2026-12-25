// The anatomical body: home screen, organ close-ups and the traffic of fuels between organs.
import { T, V, plastic, waxy, ghostly, loadModel, Beads } from './engine.js';
import { lerp } from '../lib/dom.js';

export const ORGANS = { brain: 'Brain', lungs: 'Lungs', heart: 'Heart', liver: 'Liver', pancreas: 'Pancreas', spleen: 'Spleen', kidneys: 'Kidneys', smallbowel: 'Small intestine', colon: 'Colon', vessels: 'Blood vessels', muscle: 'Muscle', fat: 'Fat tissue', bone: 'Bone marrow', skin: 'Skin' };
const AT = { brain: [0, 8.25, .75], lungs: [-.75, 5.6, .75], heart: [.25, 4.75, .8], liver: [-.55, 3.75, .8], pancreas: [.3, 3.35, .5], spleen: [.95, 3.65, 0], kidneys: [.75, 3, -.2], smallbowel: [.1, 1.95, .9], colon: [-.8, 2.4, .7], muscle: [2.36, 4.72, .1], fat: [1.62, 1.3, .3], bone: [-1.45, .75, 0], vessels: [0, 4.1, .4], out: [.3, -.4, 1], air: [0, 7.1, 1.6] };

async function body(kit, extras) {
  const g = await kit.model('body'); kit.add(g); const n = g.userData.nodes, skin = ghostly('#ffa9bd', .9); skin.uniforms.y0.value = .05; skin.uniforms.y1.value = 1.7; n.skin.material = skin; n.skin.renderOrder = 5; n.skin.userData.nopick = true;
  for (const k of ['arteries', 'veins']) n[k].name = 'vessels';
  const beat = (o, amp) => { o.geometry.computeBoundingBox(); const c = o.geometry.boundingBox.getCenter(V()).applyMatrix4(new T.Matrix4().compose(V(), o.quaternion, o.scale)); const p0 = o.position.clone(), s0 = o.scale.clone(); return (k) => { o.scale.copy(s0).multiplyScalar(1 + amp * k); o.position.copy(p0).addScaledVector(c, -amp * k); }; };
  const hb = beat(n.heart, .05), lb = beat(n.lungs, .028); let muscle, fat;
  if (extras) {
    muscle = new T.Group(); const mm = waxy({ color: '#a8322e', roughness: .42 }); for (let i = 0; i < 9; i++) { const a = i * .698, r = i ? .17 : 0, m = new T.Mesh(kit.sphere, mm); m.scale.set(.15, .98, .15); m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); muscle.add(m); } muscle.children.forEach((m) => { m.name = 'muscle'; }); muscle.name = 'muscle'; muscle.position.set(2.3, 4.78, 0); muscle.rotation.z = .4; const m2 = muscle.clone(); m2.position.x = -2.3; m2.rotation.z = -.4; kit.add(muscle, m2); n.muscle = muscle; n.muscle2 = m2;
    fat = new T.Group(); fat.name = 'fat'; const fm = waxy({ color: '#ffd25e', roughness: .3 }); for (let i = 0; i < 22; i++) { const m = new T.Mesh(kit.sphere, fm); m.name = 'fat'; m.scale.setScalar(.13 + .07 * ((i * .618) % 1)); m.position.set(Math.cos(i * 2.4) * .2 * Math.sqrt(i / 6), (i / 22 - .5) * 1.1, Math.sin(i * 2.4) * .24 * Math.sqrt(i / 6)); fat.add(m); } fat.position.set(1.62, 1.35, .15); const f2 = fat.clone(); f2.position.x = -1.62; kit.add(fat, f2); n.fat = fat; n.fat2 = f2;
  }
  const tick = (t) => { const u = (t * 1.15) % 1; hb(Math.exp(-((u - .12) ** 2) / .004) + .6 * Math.exp(-((u - .36) ** 2) / .006)); lb(.5 - .5 * Math.cos(t * 1.55)); };
  return { g, n, tick };
}
const main = (o) => o.name === 'skin';

async function hero(kit) {
  const b = await body(kit, false), s = kit.s, act = { spin: 0, view: { r: 4.75, at: [0, 4.75, 0], dir: [.12, .05, 1] }, n: b.n };
  act.tick = (t) => { b.tick(t); b.g.rotation.y = Math.sin(t * .22) * .3; };
  act.start = () => { kit.s.scene.updateMatrixWorld(true); const mk = (k, side) => s.label(() => b.g.localToWorld(V(...AT[k])), ORGANS[k], { onclick: () => s.onorgan?.(k), cls: 'organ', side }); ['brain', 'liver', 'lungs', 'smallbowel'].forEach((k) => mk(k, 0)); ['vessels', 'heart', 'spleen', 'pancreas', 'kidneys'].forEach((k) => mk(k, 1)); };
  act.pick = (p) => { const k = p.name in ORGANS ? p.name : p.name === 'airway' ? 'lungs' : null; if (k) s.onorgan?.(k); };
  act.focus = (k) => { const at = AT[k] || AT.liver; for (const x in b.n) { const m = b.n[x]; if (main(m)) continue; s.fade(m, !k || m.name === k ? 1 : .16); } k ? s.view({ r: k === 'vessels' ? 3.2 : 1.7, at: [at[0] * .7, at[1], 0], dir: [.15, .08, 1] }) : s.view(act.view); };
  return act;
}

const GLU = ['#ffffff', 'glucose'], LAC = ['#ffa04d', 'lactate'], ALA = ['#b48cff', 'alanine'], FFA = ['#ffd24d', 'fatty acids'], KET = ['#ff6fa3', 'ketones'], INS = ['#5fa8ff', 'insulin'], GCG = ['#7ff0c0', 'glucagon'], FE = ['#ff8a4d', 'iron'], CO2 = ['#cfe6ff', 'CO2'], BIC = ['#c3a8ff', 'bicarbonate'], H = ['#ffe25a', 'acid'], FAT = ['#ffe9a3', 'fat (VLDL)'], NH = ['#8fe37a', 'glutamine'];
const FLOWS = {
  bicarb: [['muscle', 'lungs', CO2], ['lungs', 'air', CO2], ['kidneys', 'heart', BIC], ['kidneys', 'out', H]], cori: [['muscle', 'liver', LAC], ['liver', 'muscle', GLU]],
  alanine: [['muscle', 'liver', ALA], ['liver', 'muscle', GLU], ['brain', 'kidneys', NH]], ketones: [['fat', 'liver', FFA], ['liver', 'brain', KET], ['liver', 'heart', KET], ['liver', 'muscle', KET]],
  fed: [['smallbowel', 'liver', GLU], ['smallbowel', 'muscle', GLU], ['liver', 'brain', GLU], ['liver', 'fat', FAT], ['pancreas', 'muscle', INS], ['pancreas', 'fat', INS]],
  fast: [['liver', 'brain', GLU], ['fat', 'liver', FFA], ['fat', 'muscle', FFA], ['muscle', 'liver', ALA], ['pancreas', 'liver', GCG]], starve: [['fat', 'liver', FFA], ['liver', 'brain', KET], ['liver', 'heart', KET], ['kidneys', 'brain', GLU]],
  dka: [['fat', 'liver', FFA], ['liver', 'brain', KET], ['liver', 'heart', GLU], ['kidneys', 'out', GLU], ['liver', 'lungs', KET]], iron: [['spleen', 'bone', FE], ['smallbowel', 'liver', FE], ['liver', 'bone', FE]], insulin: [['pancreas', 'liver', INS], ['pancreas', 'muscle', INS], ['pancreas', 'fat', INS]],
};
async function flowBody(kit) {
  const b = await body(kit, true), s = kit.s, n = b.n, PER = 13, MAX = 6, beads = new Beads(kit, PER * MAX, .1, '#ffffff', true); let flows = [], amt = 0; const act = { spin: 0, view: { r: 4.7, at: [0, 4.75, 0], dir: [.1, .06, 1] }, n };
  const curve = ([a, z]) => { const p = V(...AT[a]), q = V(...AT[z]), m = p.clone().lerp(q, .5); m.z += 1.5 + p.distanceTo(q) * .16; m.x += (q.y - p.y) * .12; return new T.CatmullRomCurve3([p, m, q]); };
  const seen = (keys) => { for (const x in n) { const m = n[x]; if (x === 'skin') continue; const k = x === 'muscle2' ? 'muscle' : x === 'fat2' ? 'fat' : x === 'arteries' || x === 'veins' ? 'vessels' : x === 'airway' ? 'lungs' : x; s.fade(m, !keys || keys.includes(k) ? 1 : k === 'vessels' ? .3 : .1); } };
  const flow = (id) => { const F = FLOWS[id] || []; flows = F.map((f, i) => { for (let k = 0; k < PER; k++) beads.color(i * PER + k, f[2][0]); return { c: curve(f), sp: .16 + (i % 3) * .02 }; }); for (let i = flows.length * PER; i < PER * MAX; i++) beads.set(i, 0, 0, 0, 0); amt = 0; s.tween(1, (u) => { amt = u; }); const keys = [...new Set(F.flatMap((f) => f.slice(0, 2)))].filter((k) => k !== 'out' && k !== 'air'); seen(keys); s.clearLabels();
    const ys = keys.map((k) => AT[k][1]).concat(F.some((f) => f[1] === 'out') ? [.2] : [], F.some((f) => f[1] === 'air') ? [7] : []), lo = Math.min(...ys), hi = Math.max(...ys); s.view({ r: Math.max(2.6, (hi - lo) / 2 + 1.5), at: [.3, (hi + lo) / 2, 0], dir: [.12, .06, 1] });
    keys.forEach((k) => s.label(V(...AT[k]), k === 'bone' ? 'Bone marrow' : ORGANS[k])); const seenName = new Set(); F.forEach((f, i) => { if (seenName.has(f[2][1])) return; seenName.add(f[2][1]); s.label(() => flows[i]?.c.getPoint(.5) || V(), f[2][1], { pin: 1, dy: 8, cls: 'flow' }); }); };
  const focus = (list) => { flows = []; for (let i = 0; i < PER * MAX; i++) beads.set(i, 0, 0, 0, 0); const ks = list.split(','); seen(ks); s.clearLabels(); const P = ks.map((k) => AT[k] || AT.liver), y = P.map((p) => p[1]); ks.forEach((k) => s.label(V(...(AT[k] || AT.liver)), ORGANS[k] || k)); s.view({ r: ks.length > 1 ? (Math.max(...y) - Math.min(...y)) / 2 + 1.7 : 1.75, at: [ks.length > 1 ? 0 : P[0][0] * .6, (Math.max(...y) + Math.min(...y)) / 2, 0], dir: [.14, .08, 1] }); };
  // Game mode: up to six streams whose strength changes all the time. list: [from, to, colour, amount 0..1]
  const lanes = Array.from({ length: MAX }, () => ({ key: '', k: 0, to: 0, ph: 0 })), curves = {}; let live = false; act.live = (list) => { live = true; flows = []; lanes.forEach((l) => { l.to = 0; }); for (const [a, z, col, k] of list) { const key = a + '>' + z + col; let l = lanes.find((x) => x.key === key) || lanes.find((x) => !x.key || (x.k < .03 && !x.to)); if (!l) continue; if (l.key !== key) { l.key = key; l.c = curves[a + z] ??= curve([a, z]); l.sz = Math.min(1, Math.max(.4, l.c.getLength() / 3.4)); const i = lanes.indexOf(l); for (let q = 0; q < PER; q++) beads.color(i * PER + q, col); } l.to = Math.max(0, Math.min(1, k)); } };
  const flowLive = (dt) => lanes.forEach((l, i) => { l.k += (l.to - l.k) * Math.min(1, dt * 3); l.ph += dt * (.1 + .16 * l.k); for (let q = 0; q < PER; q++) { if (l.k < .02 || !l.c) { beads.set(i * PER + q, 0, 0, 0, 0); continue; } const u = (q / PER + l.ph) % 1, p = l.c.getPoint(u); beads.set(i * PER + q, p.x, p.y, p.z, l.sz * (.45 + .75 * l.k) * Math.sqrt(Math.sin(u * Math.PI)) * Math.min(1, l.k * 5)); } });
  act.tick = (t, dt) => { b.tick(t); if (live) return flowLive(dt); flows.forEach((f, i) => { for (let k = 0; k < PER; k++) { const u = (k / PER + t * f.sp) % 1, p = f.c.getPoint(u); beads.set(i * PER + k, p.x, p.y, p.z, amt * (.55 + .6 * Math.sin(u * Math.PI))); } }); };
  act.flow = flow; act.focusOn = focus; act.seen = seen; act.beads = beads; act.cue = (c) => { if (c.startsWith('flow:')) flow(c.slice(5)); else if (c.startsWith('focus:')) focus(c.slice(6)); }; act.cues = {}; act.start = () => { kit.s.scene.updateMatrixWorld(true); ['brain', 'lungs', 'heart', 'liver', 'kidneys', 'muscle', 'fat'].forEach((k) => s.label(V(...AT[k]), ORGANS[k])); };
  act.pick = (p) => { const k = p.name === 'airway' ? 'lungs' : p.name; if (k in ORGANS) s.onorgan?.(k); }; return act;
}

/** One organ in high detail, or the leg bones. */
async function organ(kit, name) {
  const s = kit.s, act = { spin: .16, cues: {} }; let cur = null; const PIN = { heart: [['Left ventricle', [.35, -.35, .45]], ['Fat on the surface', [-.25, .2, .5]]], liver: [['Right lobe', [-.6, .1, .4]], ['Left lobe', [.7, .35, .3]], ['Falciform ligament', [.12, .2, .55]]], kidneys: [['Left kidney', [.8, .1, .1]], ['Right kidney', [-.8, -.1, .1]]], pancreas: [['Head', [-.8, -.25, .2]], ['Tail', [.8, .35, .1]]], lungs: [['Right lung', [-.6, .1, .4]], ['Left lung', [.6, .1, .4]]], brain: [['Cortex', [.3, .4, .7]]] };
  const load = async (k, d = .5) => { const src = await loadModel(k), g = new T.Group(), m = src.clone(true), b = new T.Box3().setFromObject(m), c = b.getCenter(V()), r = b.getSize(V()).length() / 2; m.position.sub(c); g.add(m); g.scale.setScalar(1.55 / r); m.traverse((o) => { if (o.isMesh) o.name = ORGANS[k]; }); kit.add(g); const old = cur; cur = { g, k }; if (old) { kit.g.remove(old.g); } s.clearLabels(); (PIN[k] || []).forEach(([t, p]) => s.label(() => g.localToWorld(V(...p).multiplyScalar(r / 1.55)), t)); s.view({ r: 1.62, dir: [.15, .15, 1] }, old ? .6 : 0); };
  await load(name); act.view = { r: 1.62, dir: [.15, .15, 1] }; act.start = () => load(name, 0);
  act.cue = (c) => { const k = c.startsWith('organ:') ? c.slice(6) : name; if (cur?.k !== k) load(k); }; act.tick = (t) => { if (cur?.k === 'heart') { const u = (t * 1.15) % 1, b = Math.exp(-((u - .12) ** 2) / .004) + .5 * Math.exp(-((u - .36) ** 2) / .006); cur.g.children[0].scale.setScalar(1 + b * .035); } }; return act;
}
async function bone(kit) {
  const s = kit.s, src = await loadModel('bone'), m = src.clone(true), b = new T.Box3().setFromObject(m), c = b.getCenter(V()), g = new T.Group(); m.position.sub(c); g.add(m); kit.add(g); const cry = kit.inst(new T.ConeGeometry(.02, .42, 6), plastic('#f4ecff', { roughness: .15 }), 40), CM = new T.Matrix4(), CQ = new T.Quaternion(), knee = [-.35, -.25, .2], red = kit.ball(.3, plastic('#d2323c', { roughness: .5 }), [-.62, 3.9, -.1]); red.visible = false; let J = 0;
  return { spin: .1, view: { r: 4.6, dir: [.3, .1, 1] }, tick(t) { for (let i = 0; i < 40; i++) { const a = i * 2.4, k = Math.max(1e-4, J * (.7 + .5 * ((i * .37) % 1))); cry.setMatrixAt(i, CM.compose(V(knee[0] + Math.cos(a) * (.18 + .13 * (i % 4)), knee[1] + Math.sin(a * 1.7) * .16, knee[2] + .34 + Math.sin(a) * .14), CQ.setFromEuler(new T.Euler(a, i, a * .7 + Math.sin(t + i) * .1)), V(k, k, k))); } cry.instanceMatrix.needsUpdate = true; }, cues: {
    whole: () => { J = 0; red.visible = false; s.clearLabels(); s.label(V(-.5, 1.8, .2), 'Femur'); s.label(V(...knee), 'Knee'); s.label(V(-.1, -2.2, .2), 'Tibia'); s.view({ r: 4.6, dir: [.3, .1, 1], at: [0, 0, 0] }); },
    joint: () => { s.tween(1, (u) => { J = u; }); red.visible = false; s.clearLabels(); s.label(V(knee[0] + .3, knee[1], knee[2] + .5), 'Urate crystals in a joint'); s.view({ r: 1.35, at: knee, dir: [.3, .15, 1] }); },
    marrow: () => { J = 0; red.visible = true; s.clearLabels(); s.label(red, 'Red marrow in the femoral head'); s.view({ r: 1.5, at: [-.5, 3.5, 0], dir: [.3, .15, 1] }); } }, start() { this.cues.whole(); } };
}
export default { hero, body: flowBody, organ, bone };
export { FLOWS, AT };
