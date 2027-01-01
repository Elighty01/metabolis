// One WebGL canvas for the whole app. A Stage borrows it, shows a scene from js/three/scenes, and gives it back.
import * as T from '../../vendor/three/three.module.min.js';
import { OrbitControls } from '../../vendor/three/OrbitControls.js';
import { GLTFLoader } from '../../vendor/three/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/three/meshopt_decoder.module.js';
import { h, clamp, lerp, reduced, chem, esc } from '../lib/dom.js';
import { store } from '../lib/store.js';
import { molecules } from '../lib/content.js';
export { T };

export const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
let R = null, ENV = null, owner = null, broken = false;

export function webgl() {
  if (R) return R; if (broken) return null;
  try {
    const canvas = h('canvas.gl', { tabIndex: 0, role: 'img', 'aria-label': '3D model. Drag to turn it, pinch or scroll to zoom.' });
    R = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.06; R.outputColorSpace = T.SRGBColorSpace;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); }); // a phone may take the picture away while the page is in the background, and the light with it
    canvas.addEventListener('webglcontextrestored', () => { ENV = studio(R); if (owner) owner.scene.environment = ENV; });
    ENV = studio(R);
  } catch (e) { broken = true; R = null; }
  return R;
}
// Soft boxes round a dark room: the same light as in the Blender renders.
function studio(r) {
  const s = new T.Scene(); s.background = new T.Color(0x0b3a3a);
  const box = (c, i, p, w, hh) => { const m = new T.Mesh(new T.PlaneGeometry(w, hh), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  box('#fff3e6', 9, [-6, 7, 6], 6, 6); box('#ffd3de', 8, [7, 5, -7], 5, 7); box('#9fe3de', 2.6, [9, 0, 5], 7, 7); box('#7fc9ff', 2.4, [-8, -3, -6], 8, 5); box('#ffffff', 1.4, [0, -9, 0], 9, 9);
  const g = new T.PMREMGenerator(r), t = g.fromScene(s, .035).texture; g.dispose(); return t;
}

// ---- materials ------------------------------------------------------------------------------------------------
const RIM = (m, k = .5) => { m.onBeforeCompile = (sh) => { sh.uniforms.uRim = { value: k }; sh.fragmentShader = 'uniform float uRim;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'float rm = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.4); outgoingLight += diffuseColor.rgb * rm * uRim;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'rim' + k; return m; };
const strip = (o) => { const { rim, ...r } = o; return r; };
// Lighter 3D: chosen on the Me page, or noticed here when a phone cannot keep up even with fewer pixels. Then it holds for this visit.
let weak = false, sharp = 1; try { weak = sessionStorage.weak3d === '1'; } catch { /* no storage here */ }
export const lite = () => store.s.settings.lite || weak;
export const waxy = (o = {}) => RIM(new T.MeshPhysicalMaterial({ roughness: .4, metalness: 0, envMapIntensity: .85, clearcoatRoughness: .25, ...strip(o), clearcoat: lite() ? 0 : o.clearcoat ?? .35 }), o.rim ?? .5);
export const plastic = (color, o = {}) => RIM(new T.MeshStandardMaterial({ color, roughness: .34, metalness: 0, envMapIntensity: .9, ...strip(o) }), o.rim ?? .35);
export const glow = (color, i = 1.6) => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(i), toneMapped: false });
export const ghostly = (color = '#ff9db4', k = 1) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.FrontSide, uniforms: { c: { value: new T.Color(color) }, k: { value: k }, y0: { value: -99 }, y1: { value: -98 } },
  vertexShader: 'varying vec3 n; varying vec3 v; varying float y; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); n = normalMatrix*normal; v = -p.xyz; y = (modelMatrix*vec4(position,1.)).y; gl_Position = projectionMatrix*p; }',
  fragmentShader: 'uniform vec3 c; uniform float k,y0,y1; varying vec3 n; varying vec3 v; varying float y; void main(){ float f = 1.-abs(dot(normalize(n),normalize(v))); float a = (.05+pow(f,2.2)*.75)*k*smoothstep(y0,y1,y); gl_FragColor = vec4(c*(.75+f*.6),a); \n#include <colorspace_fragment>\n}' });

// ---- models ---------------------------------------------------------------------------------------------------
const cache = new Map();
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
loader.register((p) => { p.textureLoader = new T.TextureLoader(p.options.manager); return { name: 'plain-textures' }; });
const bytes = (b64) => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b64).buffer; const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; };
const parse = async (name) => { const r = await fetch(`assets/models/${name}.json`); if (!r.ok) throw new Error('model ' + name); const g = await loader.parseAsync(bytes((await r.json()).glb), ''); g.scene.updateMatrixWorld(true); return g; };
/** A model as it is in the file, for scenes that bring their own materials. */
export function loadRaw(name) { const k = 'raw:' + name; if (!cache.has(k)) cache.set(k, parse(name).then((g) => g.scene).catch((e) => { cache.delete(k); throw e; })); return cache.get(k); }
export function loadModel(name) {
  if (!cache.has(name)) cache.set(name, (async () => {
    const g = await parse(name);
    g.scene.traverse((o) => { if (!o.isMesh) return; const m = o.material, c = !!o.geometry.attributes.color && !m.map && m.color.getHex() === 0xffffff;
      o.material = c ? waxy({ vertexColors: true }) : m.map ? waxy({ map: m.map, normalMap: m.normalMap, normalScale: new T.Vector2(.9, .9), roughness: .36, clearcoat: lite() ? 0 : .6, clearcoatRoughness: .18, rim: .35 }) : waxy({ color: m.color, roughness: .34 });
      if (m.map) m.map.anisotropy = 4; });
    return g.scene;
  })().catch((e) => { cache.delete(name); throw e; }));
  return cache.get(name);
}

// ---- molecules ------------------------------------------------------------------------------------------------
const EL = { H: ['#f2f6f5', .24], C: ['#4a555c', .36], N: ['#4a74ff', .35], O: ['#f0414b', .34], P: ['#ff9a2e', .44], S: ['#f2c521', .44], Fe: ['#e8702f', .5], F: ['#6bd66f', .33], I: ['#9a4fe0', .52] };
const VDW = { H: 1.1, C: 1.7, N: 1.55, O: 1.52, P: 1.8, S: 1.8, Fe: 1.9, F: 1.47, I: 1.98 };
export const elColor = (e) => (EL[e] || ['#cccccc'])[0];
const SPH = new T.IcosahedronGeometry(1, 4), BIG = new T.SphereGeometry(1, 56, 36), CYL = new T.CylinderGeometry(1, 1, 1, 10, 1, true);
/** Ball-and-stick (or space-filling) molecule. Returns a Group; group.userData.mol is the record. */
export function buildMolecule(m, { fill = false, hideH = false, carbon, scale = 1, groups } = {}) {
  const g = new T.Group(), n = m.a.length, M = new T.Matrix4(), q = new T.Quaternion(), up = V(0, 1, 0), P = Array.from({ length: n }, (_, i) => V(m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2]));
  const show = (i) => !(hideH && m.a[i] === 'H'), atoms = [...Array(n).keys()].filter(show), mat = plastic('#ffffff'), c = new T.Color();
  const tint = groups ? (i) => { for (const [k, col] of Object.entries(groups)) if (m.gr[k]?.includes(i)) return col; return m.a[i] === 'H' ? '#dfe7e5' : '#5b676d'; } : (i) => (m.a[i] === 'C' && carbon) || elColor(m.a[i]);
  const A = new T.InstancedMesh(SPH, mat, atoms.length); atoms.forEach((i, k) => { const r = fill ? VDW[m.a[i]] || 1.7 : (EL[m.a[i]] || [0, .4])[1]; A.setMatrixAt(k, M.compose(P[i], q.identity(), V(r, r, r))); A.setColorAt(k, c.set(tint(i))); }); g.add(A); A.userData.atoms = atoms;
  if (!fill) { const B = []; for (let k = 0; k < m.b.length; k += 3) { const [i, j, o] = m.b.slice(k, k + 3); if (!show(i) || !show(j)) continue; const d = P[j].clone().sub(P[i]), L = d.length(), s = d.clone().cross(V(.31, .52, .79)).normalize(); for (const off of o === 1 ? [0] : o === 2 ? [-.13, .13] : [-.2, 0, .2]) for (const [a, t] of [[i, .25], [j, .75]]) B.push([P[i].clone().addScaledVector(d, t).addScaledVector(s, off), new T.Quaternion().setFromUnitVectors(up, d.clone().normalize()), L / 2, o === 1 ? .12 : .08, tint(a)]); }
    const C = new T.InstancedMesh(CYL, mat, B.length); B.forEach(([p, r, L, w, col], k) => { C.setMatrixAt(k, M.compose(p, r, V(w, L, w))); C.setColorAt(k, c.set(col)); }); g.add(C); }
  let r = 0; atoms.forEach((i) => { r = Math.max(r, P[i].length() + (fill ? 1.7 : .4)); });
  g.scale.setScalar(scale); g.userData = { mol: m, radius: r * scale }; return g;
}

// ---- stage ----------------------------------------------------------------------------------------------------
const SCENES = { models: () => import('./scenes-models.js'), proc: () => import('./scenes-proc.js'), body: () => import('./scenes-body.js'), tissue: () => import('./scenes-tissue.js'), props: () => import('./scenes-props.js'), chem: () => import('./scenes-chem.js'), games: () => import('./scenes-games.js') };
const WHERE = { body: 'body', hero: 'body', organ: 'body', bone: 'body', atlas: 'body', nephron: 'tissue', villus: 'tissue', gutcell: 'tissue', lobule: 'tissue', islet: 'tissue', alveolus: 'tissue', synapse: 'tissue', nerve: 'tissue', sarcomere: 'tissue', prop: 'props', mols: 'chem', path: 'chem', water: 'chem', viewer: 'chem', scale: 'games', fold: 'proc', hb: 'proc', blood: 'proc', chain: 'proc', atps: 'proc', membrane: 'proc', glycogen: 'proc', fatdrop: 'proc', beta: 'proc', dna: 'proc' };

export class Stage {
  /** host: element to fill. opts: scrollThrough (vertical swipes scroll the page), padTop (pixels hidden by a bar), poster (picture shown until the first model is ready), centre (function giving where the middle of the scene sits, .5 is the middle of the box), labelTop (function: no label above this height) */
  constructor(host, opts = {}) {
    this.host = host; this.opts = opts; this.r = webgl(); this.t = 0; this.tweens = new Set(); this.labels = []; this.inset = 0; this.padTop = opts.padTop || 0; this.spin = 0; this.id = ''; this.token = 0; this.scale = sharp;
    host.classList.add('stage'); this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.svg.setAttribute('class', 'leaders'); this.svg.setAttribute('aria-hidden', 'true');
    this.layer = h('div.labels'); this.busy = h('div.busy', { hidden: true }, h('i'), h('span', 'Loading model')); host.append(this.svg, this.layer, this.busy); if (opts.poster) { this.poster = h('img.poster', { src: opts.poster, alt: '' }); this.svg.before(this.poster); }
    if (!this.r) { host.classList.add('no-gl'); return; }
    if (owner) owner.release(); owner = this; window.__stage = this;
    this.scene = new T.Scene(); this.scene.environment = ENV; this.scene.environmentIntensity = .75; this.paint();
    this.cam = new T.PerspectiveCamera(30, 1, .05, 200); this.cam.position.set(0, 0, 8); this.world = new T.Group(); this.scene.add(this.world, this.cam);
    const key = new T.DirectionalLight('#fff1e2', 2.1); key.position.set(-3, 4, 5); const rim = new T.DirectionalLight('#ffc9d6', 1.5); rim.position.set(4, 3, -5); this.scene.add(key, rim, new T.HemisphereLight('#d9f4f0', '#1a4a48', .55));
    host.prepend(this.r.domElement); this.ctl = new OrbitControls(this.cam, this.r.domElement); Object.assign(this.ctl, { enablePan: false, enableDamping: true, dampingFactor: .08, rotateSpeed: .8, minDistance: 1, maxDistance: 40 });
    this.r.domElement.style.touchAction = opts.scrollThrough ? 'pan-y' : 'none'; if (opts.scrollThrough) this.ctl.enableZoom = false;
    this.ctl.addEventListener('start', () => { this.held = true; this.camTween = null; this.host.classList.add('touched'); }); this.ctl.addEventListener('end', () => { this.held = false; this.idle = this.t; });
    let dn = null; this.down = (e) => { dn = [e.clientX, e.clientY]; }; this.up = (e) => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 7) this.pick(e); dn = null; };
    this.r.domElement.addEventListener('pointerdown', this.down); this.r.domElement.addEventListener('pointerup', this.up);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host); this.vis = true; this.io = new IntersectionObserver(([e]) => { this.vis = e.isIntersecting; }); this.io.observe(host);
    this.resize(); this.last = performance.now(); this.slow = 0; const loop = (n) => { if (this.dead) return; this.raf = requestAnimationFrame(loop); if (!this.vis || document.hidden || this.paused) { this.last = n; return; } const dt = Math.max(0, Math.min(.05, (n - this.last) / 1000)); this.tune(n - this.last); this.last = n; this.step(dt); }; this.raf = requestAnimationFrame(loop);
  }
  paint() { const css = getComputedStyle(this.host), a = css.getPropertyValue('--stage-a').trim() || '#0e6a66', b = css.getPropertyValue('--stage-b').trim() || '#032224'; const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(32, 50, 4, 32, 64, 92); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 64, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; this.scene.background?.dispose?.(); this.scene.background = t; }
  resize() { const w = this.host.clientWidth, hh = this.host.clientHeight; if (!w || !hh || !this.r) return; this.w = w; this.hh = hh; const max = store.s.settings.lite ? 1 : Math.min(2, devicePixelRatio || 1), px = Math.sqrt(1.7e6 / (w * hh)); this.r.setPixelRatio(Math.max(.6, Math.min(max, px) * this.scale)); this.r.setSize(w, hh, false); this.cam.aspect = w / hh; const off = (this.inset - this.padTop * .8) / 2; this.cx = this.opts.centre?.() ?? .5; const dx = (.5 - this.cx) * w; off || dx ? this.cam.setViewOffset(w, hh, dx, off, w, hh) : this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); if (this.lastView) this.view(this.lastView, 0); if (this.act && !this.paused) { this.ctl.update(); this.r.render(this.scene, this.cam); } }
  /** Watches the time between two frames. Slow for a while: fewer pixels, and in the end lighter materials for the next scenes. Fast for a while: some pixels back. */
  tune(ms) {
    if (ms > 1000) return; const crawl = ms > 60; this.slow += ((ms > 27 ? 1 : 0) - this.slow) * (crawl ? .12 : .05); this.calm = ms < 20 ? (this.calm || 0) + 1 : 0;
    if (this.calm > 240 && this.scale < 1 && (this.ups = this.ups || 0) < 2) { this.ups++; this.calm = 0; this.scale = sharp = Math.min(1, this.scale / .82); this.resize(); }
    if (this.slow < .8) return; if (this.scale > .55) { sharp = this.scale *= crawl ? .7 : .82; this.slow = crawl ? .3 : 0; this.resize(); } else if (crawl && !weak) { weak = true; try { sessionStorage.weak3d = '1'; } catch { /* no storage here */ } }
  }
  /** Advance and draw one frame. Tests call it directly with the loop paused. */
  step(dt) {
    this.t += dt;
    for (const w of [...this.tweens]) { w.t += dt; const k = clamp(w.t / w.d, 0, 1); w.f(w.e(k)); if (k >= 1) { this.tweens.delete(w); w.done?.(); } }
    if (this.spin && !this.held && !reduced() && this.t - (this.idle ?? -9) > 1.2) { const o = this.cam.position.clone().sub(this.ctl.target); o.applyAxisAngle(V(0, 1, 0), dt * this.spin); this.cam.position.copy(this.ctl.target).add(o); }
    this.act?.tick?.(this.t, dt); this.ctl.update(); this.place(); this.r.render(this.scene, this.cam); this.after?.();
  }
  tween(d, f, { e = ease, done } = {}) { if (d <= 0) { f(1); done?.(); return null; } const w = { t: 0, d, f, e, done }; this.tweens.add(w); f(0); return w; }
  stop(w) { this.tweens.delete(w); }
  /** Frame a sphere {at, r} or a flat box {at, box: [half width, half height]} seen from direction dir, whatever the shape of the screen. */
  view({ at = [0, 0, 0], r = 2, box, dir }, d = 1.1) {
    if (!this.r) return; this.lastView = { at, r, box, dir }; const tgt = V(...at), usable = this.hh > 0 ? Math.max(.45, 1 - (this.inset + this.padTop * .8) / this.hh) : 1, fv = T.MathUtils.degToRad(this.cam.fov) * usable, fh = 2 * Math.atan(Math.tan(T.MathUtils.degToRad(this.cam.fov) / 2) * this.cam.aspect), dist = box ? Math.max(box[0] / Math.tan(fh / 2), box[1] / Math.tan(fv / 2)) : r / Math.sin(Math.min(fv, fh) / 2) * 1.02;
    const from = this.cam.position.clone().sub(this.ctl.target), dd = dir ? V(...dir).normalize() : from.clone().normalize(); this.ctl.minDistance = dist * .25; this.ctl.maxDistance = dist * 2.6;
    const t0 = this.ctl.target.clone(), s0 = new T.Spherical().setFromVector3(from), s1 = new T.Spherical().setFromVector3(dd.multiplyScalar(dist)); let dth = s1.theta - s0.theta; dth = Math.atan2(Math.sin(dth), Math.cos(dth)); if (this.camTween) this.tweens.delete(this.camTween);
    this.camTween = this.tween(d, (k) => { this.ctl.target.lerpVectors(t0, tgt, k); this.cam.position.setFromSpherical(new T.Spherical(lerp(s0.radius, s1.radius, k), clamp(lerp(s0.phi, s1.phi, k), .05, Math.PI - .05), s0.theta + dth * k)).add(this.ctl.target); });
  }
  setInset(px) { this.inset = px; this.resize(); }

  // labels are laid out like an anatomical plate: two columns with leader lines
  label(at, text, o = {}) { const el = h((o.onclick ? 'button' : 'div') + '.lab' + (o.cls ? '.' + o.cls : ''), { onclick: o.onclick, type: o.onclick ? 'button' : null, html: chem(esc(text)) }); if (text.length < 23) { el.style.whiteSpace = 'nowrap'; el.style.maxWidth = 'none'; } const N = 'http://www.w3.org/2000/svg', ln = document.createElementNS(N, 'g'), pa = document.createElementNS(N, 'path'), ci = document.createElementNS(N, 'circle'); ci.setAttribute('r', '2.6'); ln.append(pa, ci); this.layer.append(el); this.svg.append(ln); const L = { at, el, ln, pa, ci, o, side: 0 }; this.labels.push(L); return L; }
  clearLabels() { for (const l of this.labels) { l.el.remove(); l.ln.remove(); } this.labels = []; }
  anchor(at) { if (at.isVector3) return at.clone(); if (Array.isArray(at)) return V(...at); if (typeof at === 'function') return at(); if (at.isObject3D) { at.updateWorldMatrix(true, false); if (at.geometry) { at.geometry.boundingSphere || at.geometry.computeBoundingSphere(); return at.localToWorld(at.geometry.boundingSphere.center.clone()); } return at.getWorldPosition(V()); } return V(); }
  place() {
    if (!this.labels.length) return; const w = this.w, H = this.hh - this.inset, mid = w * (this.cx ?? .5), half = Math.min(w / 2 - 10, 305), cols = [[], []], pins = [];
    for (const l of this.labels) { const p = this.anchor(l.at), q = p.project(this.cam); l.x = (q.x + 1) / 2 * w; l.y = (1 - q.y) / 2 * this.hh; l.off = l.o.off || q.z > 1 || l.x < -40 || l.x > w + 40 || l.y < -30 || l.y > this.hh + 30; l.el.hidden = l.off; l.ln.style.display = l.off ? 'none' : ''; if (l.off) continue; if (l.o.pin) { l.ln.style.display = 'none'; pins.push(l); continue; } const s = l.o.side ?? (l.x < mid - (l.side === 1 ? 24 : -24) ? 0 : 1); l.side = s ? 1 : -1; cols[s].push(l); }
    if (pins.length) { const box = pins.map((l) => { const bw = l.el.offsetWidth, bh = l.el.offsetHeight; return { l, bw, bh, x: clamp(l.x - bw / 2, 6, Math.max(6, w - bw - 6)), y: clamp(l.y + (l.o.dy ?? 14), this.padTop || 4, this.hh - bh - 4) }; }).sort((a, b) => a.y - b.y); for (let i = 1; i < box.length; i++) for (let j = 0; j < i; j++) { const a = box[j], b = box[i]; if (b.x < a.x + a.bw + 4 && a.x < b.x + b.bw + 4 && b.y < a.y + a.bh + 3 && a.y < b.y + b.bh + 3) b.y = a.y + a.bh + 4; } for (const b of box) { const l = b.l; l.sy = l.sy == null || Math.abs(l.sy - b.y) > 120 ? b.y : lerp(l.sy, b.y, .3); l.el.style.transform = `translate(${Math.round(b.x)}px,${l.sy.toFixed(1)}px)`; } }
    cols.forEach((c, s) => { c.sort((a, b) => a.y - b.y); let y = this.opts.labelTop?.() ?? (this.padTop || 10); const total = c.reduce((a, l) => a + l.el.offsetHeight + 7, 0); c.forEach((l, i) => { const hh = l.el.offsetHeight, rest = c.slice(i).reduce((a, k) => a + k.el.offsetHeight + 7, 0); l.ty = clamp(l.y - hh / 2, y, Math.max(y, H - 8 - rest)); y = l.ty + hh + 7; l.sy = l.sy == null || Math.abs(l.sy - l.ty) > 200 ? l.ty : lerp(l.sy, l.ty, .25); const bw = l.el.offsetWidth, x = s ? Math.min(w - 10, mid + half) - bw : Math.max(10, mid - half); l.el.style.transform = `translate(${x}px,${l.sy.toFixed(1)}px)`; const x0 = s ? x : x + bw, yy = l.sy + hh / 2, xm = lerp(x0, l.x, .35); l.pa.setAttribute('d', `M${x0} ${yy.toFixed(1)}L${xm.toFixed(1)} ${yy.toFixed(1)}L${l.x.toFixed(1)} ${l.y.toFixed(1)}`); l.ci.setAttribute('cx', l.x.toFixed(1)); l.ci.setAttribute('cy', l.y.toFixed(1)); }); });
  }

  pick(e) {
    if (!this.r) return null; const b = this.r.domElement.getBoundingClientRect(), p = new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), rc = new T.Raycaster(); rc.setFromCamera(p, this.cam);
    const hit = rc.intersectObjects(this.world.children, true).find((x) => { let o = x.object; while (o) { if (!o.visible || o.userData.nopick) return false; o = o.parent; } if (x.object.userData.part) return !!(x.part = x.object.userData.part(x)); return (x.object.material?.opacity ?? 1) > .3; });
    if (!hit) { this.onpick?.(null); return null; } let o = hit.object; while (o && !o.name && o.parent !== this.world) o = o.parent; const info = { name: hit.part?.key || o?.name || '', part: hit.part, object: hit.object, point: hit.point, id: hit.instanceId }; this.act?.pick?.(info); this.onpick?.(info); return info;
  }
  /** Flash a node, used for right and wrong taps. */
  flash(obj, color, d = .9) { if (obj?.userData?.flash) return obj.userData.flash(color, d, this); obj?.traverse?.((o) => { if (!o.isMesh || !o.material.emissive) return; if (!o.userData.own) { o.material = this.own(o.material); o.userData.own = true; } o.material.emissive.set(color); this.tween(d, (k) => { o.material.emissiveIntensity = (1 - k) * .9; }); }); }
  own(m) { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; return c; }
  /** Fade a node to an opacity (1 solid, 0 hidden). */
  fade(obj, a, d = .7) { obj.traverse((o) => { if (!o.isMesh || !('opacity' in o.material) || o.material.isShaderMaterial) return; if (!o.userData.own) { o.material = this.own(o.material); o.userData.own = true; } const m = o.material, a0 = o.visible ? m.opacity : 0; if (Math.abs(a0 - a) < .01) return; o.visible = true; m.transparent = true; this.tween(d, (k) => { m.opacity = lerp(a0, a, k); m.depthWrite = m.opacity > .55; if (k === 1) { o.visible = a > .01; m.transparent = a < .99; m.needsUpdate = true; } }); }); }

  async show(id, arg) {
    const key = id + (arg ? ':' + arg : ''); if (key === this.id) return this.act; const me = ++this.token; this.id = key; if (!this.r) return null;
    this.busy.hidden = false; let make;
    try { const f = await SCENES[WHERE[id] || 'models'](); make = f.default[id] || f.fallback; if (me !== this.token || this.dead) return null;
      const g = new T.Group(), old = [...this.world.children], oldAct = this.act; g.visible = false; this.world.add(g); const kit = new Kit(this, g); const act = await make(kit, arg, id);
      if (me !== this.token || this.dead) { this.world.remove(g); return null; }
      this.tweens.clear(); this.camTween = null; this.clearLabels(); oldAct?.end?.(); old.forEach((o) => { this.world.remove(o); dispose(o); }); g.visible = true; this.act = act || {}; this.spin = this.act.spin ?? 0; this.cueName = ''; this.lastView = null; if (this.act.view) this.view({ ...this.act.view }, 0); this.busy.hidden = true; this.act.start?.(); if (this.poster) { const p = this.poster; this.poster = null; p.classList.add('gone'); setTimeout(() => p.remove(), 600); } return this.act;
    } catch (e) { console.warn('scene', key, e); if (me === this.token) { this.busy.hidden = false; this.busy.classList.add('fail'); this.busy.lastChild.textContent = 'This model could not load. Check your connection.'; this.id = ''; } return null; }
  }
  cue(name) { if (!this.act?.cues?.[name] && !this.act?.cue) return false; if (this.cueName === name) return true; this.cueName = name; const c = this.act.cues?.[name]; if (c) typeof c === 'function' ? c() : this.act.apply(c); else this.act.cue(name); return true; }
  release() { if (this.dead) return; this.dead = true; cancelAnimationFrame(this.raf); this.ro?.disconnect(); this.io?.disconnect(); this.act?.end?.(); if (this.r) { this.ctl.dispose(); this.r.domElement.removeEventListener('pointerdown', this.down); this.r.domElement.removeEventListener('pointerup', this.up); this.r.domElement.remove(); this.world.children.forEach(dispose); } this.svg.remove(); this.layer.remove(); this.busy.remove(); this.poster?.remove(); this.host.classList.remove('stage', 'touched'); if (owner === this) owner = null; }
}
function dispose(o) { o.traverse?.((c) => { if (c.isMesh && c.userData.temp) { c.geometry.dispose(); } if (c.isInstancedMesh) c.dispose(); }); }

/** What a scene gets to build with. */
export class Kit {
  constructor(stage, root) { this.s = stage; this.g = root; }
  add(...o) { this.g.add(...o); return o[0]; }
  async model(name) { const src = await loadModel(name), g = src.clone(true), n = {}; g.traverse((o) => { if (o.isMesh) { n[o.name] = o; o.userData = {}; } }); g.userData.nodes = n; return g; }
  async mol(id, o) { return buildMolecule((await molecules()).get(id), o); }
  mesh(geo, mat, p) { const m = new T.Mesh(geo, mat); if (p) m.position.set(...p); m.userData.temp = true; return this.add(m); }
  ball(r, mat, p) { const m = new T.Mesh(r > .35 ? BIG : SPH, typeof mat === 'string' ? plastic(mat) : mat); m.scale.setScalar(r); if (p) m.position.set(...p); return this.add(m); }
  inst(geo, mat, n) { const m = new T.InstancedMesh(geo, mat, n); m.frustumCulled = false; return this.add(m); }
  tube(pts, r, mat, seg = 80, closed = false) { const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V(...p))), closed), seg, r, 10, closed), typeof mat === 'string' ? plastic(mat) : mat); m.userData.temp = true; return this.add(m); }
  sphere = SPH; big = BIG;
}
/** A swarm of small beads that you move by writing positions. */
export class Beads {
  constructor(kit, n, r, color, basic) { this.n = n; this.r = r; this.m = kit.inst(SPH, basic ? glow('#ffffff', 1.25) : plastic('#ffffff'), n); this.m.userData.nopick = true; this.M = new T.Matrix4(); this.c = new T.Color(); for (let i = 0; i < n; i++) { this.set(i, 0, 0, 0, 0); this.color(i, color); } }
  set(i, x, y, z, s = 1) { const k = Math.max(1e-4, this.r * s); this.m.setMatrixAt(i, this.M.makeScale(k, k, k).setPosition(x, y, z)); this.m.instanceMatrix.needsUpdate = true; }
  color(i, c) { this.m.setColorAt(i, this.c.set(c)); if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true; }
}
