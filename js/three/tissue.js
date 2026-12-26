// The body as one set of layers (skin, fat, muscles, bones, organs, vessels, nerves), each drawn in a single call.
// Every layer is one mesh whose vertices know which part they belong to. A small texture holds the state of each part
// (solid, ghost, lit, dimmed), so hundreds of muscles and bones can be shown, peeled or picked without extra meshes.
import { T, V, loadRaw, lite as light } from './engine.js';
import { clamp, lerp } from '../lib/dom.js';

// colour, roughness and wetness of every tissue
const LOOK = {
  skin: ['#7d4c33', .5, .12], muscle: ['#9c2f28', .46, .22], tendon: ['#e6dccb', .36, .3], bone: ['#e6d7b8', .58, 0], cartilage: ['#b7cfd2', .3, .4], teeth: ['#f4efe0', .16, .8], gum: ['#cf6f72', .3, .6],
  arteries: ['#cf1f2b', .3, .5], veins: ['#3553a8', .32, .45], nerves: ['#efd068', .4, .2], cord: ['#f2dfa0', .38, .3], subcut: ['#f0bb48', .4, .35], omentum: ['#f2c358', .34, .5],
  brain: ['#dba39b', .36, .5], eyes: ['#f3efe9', .08, 1], heart: ['#a12a28', .32, .6], lungs: ['#dc929a', .46, .3], airway: ['#e4dccb', .4, .3], liver: ['#7c2a1d', .26, .7], gallbladder: ['#5a7d34', .24, .8], stomach: ['#d98f7d', .32, .55],
  spleen: ['#6a2238', .3, .6], pancreas: ['#e2ad66', .4, .4], kidneys: ['#8e3226', .28, .65], adrenals: ['#dfa33a', .4, .35], ureters: ['#dcb49d', .36, .4], bladder: ['#dba08c', .32, .5], duodenum: ['#dc937f', .32, .5], smallbowel: ['#e39c88', .3, .55], colon: ['#c9806c', .32, .5],
  oesophagus: ['#c9857a', .36, .4], thymus: ['#dbaaa2', .42, .3], diaphragm: ['#98382f', .42, .3], thyroid: ['#b8655c', .32, .5], parathyroid: ['#d0913a', .38, .4], bile: ['#6d8f2c', .25, .8], lymph: ['#eef0c4', .3, .6],
};
const KEY = { arteries: 'vessels', veins: 'vessels', airway: 'lungs', subcut: 'fat', omentum: 'fat', tendon: 'muscle', cartilage: 'bone', teeth: 'bone', gum: 'bone', cord: 'nerves', duodenum: 'smallbowel', bile: 'gallbladder' };
const LAYERS = ['skin', 'fat', 'muscles', 'bones', 'organs', 'vessels', 'nerves'];
export { KEY, LAYERS, LOOK };

// A small block of noise that repeats: r and a are smooth grain, g is the distance to the nearest cell centre, b is thin walls between cells.
let NOISE = null;
function noise() {
  if (NOISE) return NOISE; const N = 48, C = 5, d = new Uint8Array(N * N * N * 4), rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), pts = Array.from({ length: C * C * C }, () => [rnd(), rnd(), rnd()]);
  const grain = () => { const a = Float32Array.from({ length: N * N * N }, rnd), b = new Float32Array(a.length), w = (x) => (x + N) % N; for (const st of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) { for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const at = (k) => a[w(x + st[0] * k) + w(y + st[1] * k) * N + w(z + st[2] * k) * N * N]; b[x + y * N + z * N * N] = .25 * at(-1) + .5 * at(0) + .25 * at(1); } a.set(b); } return a; };
  const g1 = grain(), g2 = grain(); let i = 0; const q = (v) => Math.max(0, Math.min(255, 127.5 + (v - .5) * 760));
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const px = (x / N) * C, py = (y / N) * C, pz = (z / N) * C, cx = px | 0, cy = py | 0, cz = pz | 0; let a = 9, b = 9;
    for (let dz = -1; dz < 2; dz++) for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const p = pts[(cx + dx + C) % C + ((cy + dy + C) % C) * C + ((cz + dz + C) % C) * C * C], ex = cx + dx + p[0] - px, ey = cy + dy + p[1] - py, ez = cz + dz + p[2] - pz, r = ex * ex + ey * ey + ez * ez; if (r < a) { b = a; a = r; } else if (r < b) b = r; }
    a = Math.sqrt(a); b = Math.sqrt(b); d[i * 4] = q(g1[i]); d[i * 4 + 1] = Math.min(255, a * 230); d[i * 4 + 2] = Math.min(255, (b - a) * 460); d[i * 4 + 3] = q(g2[i]);
  }
  const t = new T.Data3DTexture(d, N, N, N); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return (NOISE = t);
}

// How each layer paints itself. H is the height of the surface grain, paint() changes the colour c.
const PAINT = {
  // tissue models carry their own colour; vW says what the surface feels like: 0 smooth, 1 fleshy, 2 fibres
  cells: `
    float H(vec3 q){ float k = tx(q*1.9).r*.007+tx(q*5.).a*.0016; return vW < .5 ? k*.5 : vW < 1.5 ? k : tx(q*vec3(.5,3.,3.)).r*.016; }
    void paint(inout vec3 c, inout float ro){ c = vC.rgb*vC.rgb; c *= .87+.2*tx(vQ*.9).r; c *= .94+.12*tx(vQ*3.).a; }`,
  muscles: `
    float H(vec3 q){ return tx(q*.95).r*.0042 + tx(q*.34).a*.0050; }
    void paint(inout vec3 c, inout float ro){ float a = tx(vQ*.95).r, b = tx(vQ*.34).a, line = smoothstep(.62,.9,tx(vQ*.6+.3).r); c *= .72+.52*a; c = mix(c, c*vec3(1.22,.92,.86), b); c = mix(c, vec3(.75,.42,.34), line*.28);
      c *= .9+.2*vC.g; float t = smoothstep(.25,.85,vC.b); c = mix(c, vec3(.80,.72,.60)*(.8+.28*a), t); ro = mix(ro, .34, t); }`,
  bones: `
    float H(vec3 q){ return tx(q*2.6).r*.0024*step(0., -vG+3.5); }
    void paint(inout vec3 c, inout float ro){ float a = tx(vQ*.5).r, b = tx(vQ*3.1).a; c *= .84+.24*a; c *= .93+.12*b; c = mix(c, c*vec3(.98,.86,.66), smoothstep(.55,.95,tx(vQ*.21).a)*.5); c *= .94+.12*vC.g; }`,
  fat: `
    float H(vec3 q){ return -tx(q*2.3).g*.026 - tx(q*6.).g*.006; }
    void paint(inout vec3 c, inout float ro){ vec4 n = tx(vQ*2.3); c *= .86+.3*(1.-n.g); c = mix(c, vec3(.92,.50,.20), smoothstep(.22,.0,n.b)*.35); c *= .92+.2*tx(vQ*.4).r; }`,
  skin: `
    float H(vec3 q){ return tx(q*7.).r*.0012; }
    void paint(inout vec3 c, inout float ro){ c *= .93+.14*tx(vQ*.35).r; }`,
  vessels: `
    float H(vec3 q){ return 0.; }
    void paint(inout vec3 c, inout float ro){ c *= .9+.2*tx(vQ*1.5).r; if (vG < ART+.5) c += vec3(.5,.10,.06)*pow(max(0., sin(length(vQ-vec3(.2,4.9,.3))*1.7-uTime*7.2)), 6.)*.5; }`,
  nerves: `
    float H(vec3 q){ return 0.; }
    void paint(inout vec3 c, inout float ro){ c *= .9+.2*tx(vQ*2.).r; }`,
  organs: `
    float H(vec3 q){ if (is(LIVER)||is(KIDNEYS)||is(SPLEEN)) return tx(q*5.).g*.0022; if (is(LUNGS)) return tx(q*1.7).b*.007+tx(q*6.).r*.002; if (is(PANCREAS)||is(THYROID)||is(THYMUS)||is(ADRENALS)) return -tx(q*2.8).g*.024; if (is(DIAPHRAGM)) return 0.; return tx(q*2.4).r*.0036+tx(q*7.).a*.0012; }
    void paint(inout vec3 c, inout float ro){ float a = tx(vQ*.8).r, b = tx(vQ*2.6).a;
      if (is(LUNGS)) { vec4 n = tx(vQ*1.7); c *= .88+.2*a; c = mix(c, c*vec3(.60,.55,.62), smoothstep(.30,.02,n.b)*.62); c = mix(c, vec3(.36,.30,.36), smoothstep(.72,.98,tx(vQ*4.5).r)*.22); }
      else if (is(LIVER)) { vec4 n = tx(vQ*8.); c *= .88+.22*a; c *= .86+.3*(1.-n.g); }
      else if (is(KIDNEYS)||is(SPLEEN)) { c *= .84+.3*a; c *= .92+.14*b; }
      else if (is(PANCREAS)||is(THYROID)||is(THYMUS)||is(ADRENALS)) { vec4 n = tx(vQ*2.8); c *= .78+.42*(1.-n.g); c = mix(c, c*vec3(.86,.62,.5), smoothstep(.2,.0,n.b)*.5); }
      else if (is(HEART)) { vec3 k = vec3(dot(vQ,vec3(.62,-.70,.35))*.12, dot(vQ,vec3(.70,.30,-.64)), dot(vQ,vec3(.35,.64,.68))); float g = tx(k*2.1).r; c *= .72+.5*g; c = mix(c, c*vec3(1.25,.85,.8), tx(k*.8).a*.5); float f = smoothstep(.50,.86, vC.b+(a-.5)*.40+(b-.5)*.24); c = mix(c, vec3(.88,.62,.28)*(.74+.4*b), f*.9); ro = mix(ro,.36,f); }
      else if (is(BRAIN)) { c *= .9+.2*a; if (vC.b > .5) { c = vec3(.86,.78,.70)*(.92+.12*a); return; } c = mix(c, vec3(.62,.16,.17), smoothstep(.045,.0,abs(tx(vQ*.9).a-.5))*.42); }
      else if (is(EYES)) { vec3 d = normalize(vQ-vec3(vQ.x < 0. ? -.285 : .272, 7.773, .689)); float e = d.z + .012*tx(vQ*6.).r; c = mix(c, vec3(.75,.30,.26), smoothstep(.45,-.1,d.z)*.5); c = mix(c, vec3(.20,.085,.035)*(.6+1.1*tx(vec3(atan(d.y,d.x)*2.2, 0., d.z*2.)).a), smoothstep(.865,.875,e)); c = mix(c, vec3(.012), smoothstep(.972,.976,e)); }
      else if (is(AIRWAY)) { c *= .86+.2*step(.35, fract(vQ.y*3.3+.12*a)); }
      else { c *= .86+.26*a; float v = abs(tx(vQ*.75+.4).r-.5), w = abs(tx(vQ*1.9).a-.5); c = mix(c, vec3(.60,.10,.10), smoothstep(.05,.0,v)*.5+smoothstep(.05,.0,w)*.16); }
    }`,
};
// The face that a cut leaves: spongy bone with marrow, bundles of muscle fibres, plain flesh for the rest.
const CAP = {
  bones: 'vec3 cap(vec3 c, vec3 f){ if (!is(BONE)) return c*.92; vec4 n = tx(vP*3.4); float w = smoothstep(.10,.30,n.b)*smoothstep(.42,.70,n.g+.25*tx(vP*1.1).r); return mix(vec3(.80,.70,.52), vec3(.46,.07,.06), w*.92); }',
  muscles: 'vec3 cap(vec3 c, vec3 f){ vec4 n = tx(vP*1.6); vec4 m = tx(vP*5.); vec3 k = c*(.80+.35*m.r); k = mix(k, vec3(.80,.52,.42), smoothstep(.14,.02,n.b)*.75); return mix(k, vec3(.82,.76,.64), smoothstep(.3,.8,vC.b)); }',
  cells: 'vec3 cap(vec3 c, vec3 f){ return f*.95; }',
  '': 'vec3 cap(vec3 c, vec3 f){ return mix(c, f, .35)*vec3(.92,.84,.82); }',
};
const VERT = `
attribute vec4 color; attribute vec4 _tag;
#ifdef FIBRE
attribute vec3 _q;
#endif
uniform sampler2D uPart; uniform mat4 uNode; uniform float uBeat, uBreath, uSpread, uBow; uniform vec3 uHeart, uLung;
varying vec4 vC; varying vec3 vP; varying vec3 vQ; flat varying vec4 vS; flat varying float vG; flat varying float vW;`;
const VMOVE = `
  { int id = int(_tag.x + _tag.y*256. + .5); vS = texelFetch(uPart, ivec2(id, 0), 0); vG = _tag.z; vW = _tag.w; vC = color; vP = (uNode*vec4(position, 1.)).xyz;
  #ifdef FIBRE
    vQ = _q/4000.;
  #else
    vQ = vP;
  #endif
  #ifdef HEART
    if (abs(vG-HEART) < .5) transformed += (position-uHeart)*uBeat; else if (abs(vG-LUNGS) < .5) { transformed += (position-uLung)*uBreath*vec3(1.,.6,1.2); transformed.x += sign(vP.x)*uSpread/length(uNode[0].xyz); }
    if (uBow != 0. && vP.y < .7 && abs(vP.x) < 1.75) transformed.x += sign(vP.x)*uBow*sin(clamp((.7-vP.y)/7.9, 0., 1.)*3.14159)/length(uNode[0].xyz);
  #endif
  }`;

/** Shared by the solid and the ghost pass. */
const defs = (groups, layer) => (layer === 'cells' ? { CELLS: '' } : Object.fromEntries([...groups.map((g, i) => [g.toUpperCase().replace(/[^A-Z]/g, '_'), i.toFixed(1)]), ['ART', groups.indexOf('arteries').toFixed(1)]]));
function material(layer, U, groups) {
  const lite = light(), m = new T[lite ? 'MeshStandardMaterial' : 'MeshPhysicalMaterial']({ roughness: .4, metalness: 0, envMapIntensity: .8, ...(lite ? {} : { clearcoat: 1, clearcoatRoughness: .22 }) });
  m.defines = { ...(m.defines || {}), ...defs(groups, layer), ...(layer === 'muscles' ? { FIBRE: '' } : {}), ...(lite ? { LITE: '' } : {}) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <begin_vertex>', '#include <begin_vertex>' + VMOVE).replace('#include <project_vertex>', '#include <project_vertex>\n if (vS.r < .004) gl_Position = vec4(2., 2., 2., 1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision mediump sampler3D; uniform sampler3D uNoise; uniform vec4 uPal[${groups.length}]; uniform float uWet[${groups.length}]; uniform vec4 uCut; uniform vec4 uWin; uniform float uTop; uniform vec3 uGlow; uniform float uTime;
varying vec4 vC; varying vec3 vP; varying vec3 vQ; flat varying vec4 vS; flat varying float vG; flat varying float vW;
#ifdef CELLS
#define SHADE vC.a
#else
#define SHADE vC.r
#endif
vec4 tx(vec3 p){ return texture(uNoise, p); } bool is(float g){ return abs(vG-g) < .5; }
${PAINT[layer]}
${CAP[layer] || CAP['']}`)
      .replace('#include <clipping_planes_fragment>', `
  if (dot(vP, uCut.xyz) > uCut.w) discard; if (uWin.z > 0. && vP.z > .15 && length((vP.xy-uWin.xy)/uWin.zw) + (tx(vP*.9).r-.5)*.10 < 1.) discard;
  if (vP.y > uTop + (tx(vP*.7).a-.5)*.16 || (uTop < 50. && abs(vP.x) > 1.72)) discard;
  if (vS.r < .992 && vS.r <= fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))) discard;`)
      .replace('#include <color_fragment>', 'vec4 look = uPal[int(vG+.5)]; float rough_ = look.a; diffuseColor.rgb = look.rgb; paint(diffuseColor.rgb, rough_); vec3 flesh = diffuseColor.rgb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough_;')
      .replace('#include <normal_fragment_maps>', `
  #ifndef LITE
  { float h0 = H(vQ); vec3 qx = dFdx(vQ), qy = dFdy(vQ); vec2 dh = vec2(H(vQ+qx), H(vQ+qy))-h0; vec3 sp = -vViewPosition, sx = dFdx(sp), sy = dFdy(sp), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1)*faceDirection; vec3 gr = sign(det)*(dh.x*r1+dh.y*r2); normal = normalize(abs(det)*normal-gr*uBump); }
  #endif`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n #ifdef USE_CLEARCOAT\n material.clearcoat *= uWet[int(vG+.5)];\n #endif')
      .replace('#include <aomap_fragment>', 'float ao = mix(1., SHADE, .82); reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao*ao; reflectedLight.directDiffuse *= mix(1., ao, .45); reflectedLight.directSpecular *= ao;')
      .replace('#include <opaque_fragment>', `float fr = pow(1.-saturate(dot(normalize(vViewPosition), normal)), 2.6);
  outgoingLight += flesh*fr*.42*SHADE; outgoingLight *= 1.-.72*vS.a; outgoingLight = mix(outgoingLight, outgoingLight*1.18+uGlow*(.10+.9*fr)*(.8+.2*sin(uTime*3.2)), vS.g);
  if (!gl_FrontFacing) outgoingLight = cap(look.rgb, flesh)*(1.-.6*vS.a);
  #include <opaque_fragment>`)
      .replace('uniform float uTime;', 'uniform float uTime; uniform float uBump;');
  };
  m.customProgramCacheKey = () => 'tissue-' + layer + (lite ? '-lite' : ''); return m;
}
function ghost(layer, U, groups) {
  return new T.ShaderMaterial({ transparent: true, depthWrite: false, defines: { ...defs(groups, layer), ...(layer === 'muscles' ? { FIBRE: '' } : {}) }, uniforms: { ...U, uGhost: { value: layer === 'skin' ? new T.Vector2(.045, .72) : new T.Vector2(.05, .62) } },
    vertexShader: VERT + `varying vec3 vN; varying vec3 vV; void main(){ vec3 transformed = position; ${VMOVE} vec4 p = modelViewMatrix*vec4(transformed, 1.); vN = normalMatrix*normal; vV = -p.xyz; gl_Position = vS.b < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix*p; }`,
    fragmentShader: `uniform vec4 uPal[${groups.length}]; uniform vec4 uCut; uniform vec2 uGhost; varying vec4 vC; varying vec3 vP; varying vec3 vN; varying vec3 vV; flat varying vec4 vS; flat varying float vG;
      void main(){ if (dot(vP, uCut.xyz) > uCut.w) discard; float f = 1.-abs(dot(normalize(vN), normalize(vV))); 
      #ifdef CELLS
        vec3 c = mix(vC.rgb*vC.rgb, vec3(1.), .30);
      #else
        vec3 c = mix(uPal[int(vG+.5)].rgb, vec3(1.,.80,.80), .35);
      #endif
        gl_FragColor = vec4(c*(.8+f*.7), (uGhost.x+pow(f, 2.2)*uGhost.y)*vS.b);
      #include <colorspace_fragment>
      }` });
}

// Only the triangles of parts that can be seen are sent to the graphics chip. For that the triangles of a layer are sorted by part once,
// and each pass (solid, ghost) has its own short list of them, written again when a part appears or disappears.
function byPart(geo, n) {
  if (geo.userData.byPart) return geo.userData.byPart; const ix = geo.index.array, tag = geo.attributes._tag, m = ix.length / 3, own = new Uint16Array(m), start = new Uint32Array(n + 1);
  for (let t = 0; t < m; t++) { const v = ix[t * 3]; start[(own[t] = tag.getX(v) + tag.getY(v) * 256) + 1]++; } for (let i = 0; i < n; i++) start[i + 1] += start[i];
  const sorted = new ix.constructor(ix.length), at = start.slice(0, n); for (let t = 0; t < m; t++) { const k = at[own[t]]++ * 3; sorted[k] = ix[t * 3]; sorted[k + 1] = ix[t * 3 + 1]; sorted[k + 2] = ix[t * 3 + 2]; }
  if (!geo.boundingSphere) geo.computeBoundingSphere(); return (geo.userData.byPart = { sorted, start });
}
function slice(geo) { const g = new T.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(new T.BufferAttribute(new geo.index.array.constructor(geo.index.count), 1).setUsage(T.DynamicDrawUsage)); g.boundingSphere = geo.boundingSphere; g.setDrawRange(0, 0); return g; }
function fill(g, { sorted, start }, on, bit) { const a = g.index.array; let k = 0; for (let i = 0; i < on.length; i++) if (on[i] & bit) { a.set(sorted.subarray(start[i] * 3, start[i + 1] * 3), k); k += (start[i + 1] - start[i]) * 3; } g.setDrawRange(0, k); g.index.clearUpdateRanges(); g.index.addUpdateRange(0, k); g.index.needsUpdate = true; }

const DATA = {}; const parts = (u) => (DATA[u] ??= fetch(`assets/data/${u}.json`).then((r) => { if (!r.ok) throw new Error(u); return r.json(); }).catch((e) => { delete DATA[u]; throw e; }));
export const bodyData = () => parts('body-parts'), BODY = { data: 'body-parts', prefix: 'b_' }, CELLS = { data: 'tissue-parts', prefix: 't_', kind: 'cells' };
/** Load the body into a scene. want: the layers needed at once; others load when body.need(name) is called. */
export async function makeBody(kit, want = ['skin', 'organs', 'vessels'], from_ = BODY) {
  const D = await parts(from_.data), G = D.groups, root = new T.Group(), L = {}, wait = {}; root.name = 'body'; kit.add(root);
  const pal = G.map((g) => { const [c, r] = from_.kind ? ['#ffffff', .4] : LOOK[g] || LOOK.muscle, k = new T.Color(c); return new T.Vector4(k.r, k.g, k.b, r); }), wet = G.map((g) => (from_.kind ? .45 : (LOOK[g] || LOOK.muscle)[2]));
  const shared = { uNoise: { value: noise() }, uPal: { value: pal }, uWet: { value: wet }, uTime: { value: 0 }, uBeat: { value: 0 }, uBreath: { value: 0 }, uSpread: { value: 0 }, uBow: { value: 0 }, uCut: { value: new T.Vector4(0, 0, 0, 1) }, uGlow: { value: new T.Color('#4ff0dd') }, uBump: { value: 1 } };
  const B = { root, L, D, U: shared, speed: 3.2 };
  B.need = (ly) => (wait[ly] ??= (async () => {
    const kind = from_.kind || ly, src = await loadRaw(from_.prefix + ly); let from; src.traverse((o) => { if (o.isMesh) from = o; }); const n = D.layers[ly].length, w = Math.max(1, n), data = new Uint8Array(w * 4), tex = new T.DataTexture(data, w, 1, T.RGBAFormat, T.UnsignedByteType); tex.needsUpdate = true;
    const inv = from.matrixWorld.clone().invert(), U = { ...shared, uPart: { value: tex }, uNode: { value: from.matrixWorld.clone() }, uHeart: { value: V(.2, 4.75, .35).applyMatrix4(inv) }, uLung: { value: V(0, 5, 0).applyMatrix4(inv) }, uWin: { value: new T.Vector4(0, 0, 0, 0) }, uTop: { value: 99 } };
    const tri = byPart(from.geometry, n), solid = new T.Mesh(slice(from.geometry), material(kind, U, G)), shell = new T.Mesh(slice(from.geometry), ghost(kind, U, G)), node = new T.Group(); from.matrixWorld.decompose(node.position, node.quaternion, node.scale); node.name = ly; solid.name = shell.name = ''; shell.renderOrder = ly === 'skin' ? 9 : 6; shell.userData.nopick = true; node.add(solid, shell); root.add(node);
    const parts = D.layers[ly].map(([name, g, x, y, z, size], id) => ({ id, layer: ly, name, group: G[g], key: (!from_.kind && KEY[G[g]]) || G[g], at: [x, y, z], size, cur: [0, 0, 0, 0], to: [0, 0, 0, 0] })), it = { name: ly, solid, shell, parts, tex, data, U, live: true, tri, on: new Uint8Array(n) };
    solid.userData.part = (hit) => { const a = from.geometry.attributes._tag, p = parts[a.getX(hit.face.a) + a.getY(hit.face.a) * 256]; if (!p || p.cur[0] < .5) return null; it.hit = p; const q = root.worldToLocal(hit.point.clone()), c = shared.uCut.value; if (q.x * c.x + q.y * c.y + q.z * c.z > c.w) return null; if (q.y > U.uTop.value || (U.uTop.value < 50 && Math.abs(q.x) > 1.72)) return null; const wn = U.uWin.value; if (wn.z > 0 && q.z > .15 && Math.hypot((q.x - wn.x) / wn.z, (q.y - wn.y) / wn.w) < 1) return null; return p; };
    solid.userData.flash = (color, d, stage) => { const p = it.hit; if (!p) return; shared.uGlow.value.set(color); const mine = B.parts((q) => q.key === p.key); mine.forEach((q) => { q.cur[1] = 1; q.to[1] = 0; }); const sp = B.speed; B.speed = 1 / d; Object.values(L).forEach((x) => { x.live = true; }); stage.tween(d, () => {}, { done: () => { B.speed = sp; shared.uGlow.value.set('#4ff0dd'); } }); };
    { const a = from.geometry.attributes._tag; for (let i = 0; i < a.count; i++) { const q = parts[a.getX(i) + a.getY(i) * 256]; if (q) q.deep = a.getW(i) / 255; } }
    L[ly] = it; if (B.rule) apply(it, B.rule, 0); return it;
  })().catch((e) => { delete wait[ly]; throw e; }));
  const apply = (it, rule, now) => { it.live = true; for (const p of it.parts) { const r = rule(p) || {}; p.to[0] = r.solid ?? 0; p.to[1] = r.lit ?? 0; p.to[2] = r.ghost ?? 0; p.to[3] = r.dim ?? 0; if (now) p.cur = [...p.to]; } };
  /** Decide how every part looks. rule(part) gives {solid, ghost, lit, dim}, each from 0 to 1. now: no fading. */
  B.look = (rule, now = false) => { B.rule = rule; for (const k in L) apply(L[k], rule, now); if (now) B.sync(1e3); };
  B.sync = (dt) => { for (const k in L) { const it = L[k]; if (!it.live) continue; let moving = false, any = 0, gh = 0, ch = 0; const st = dt * B.speed; for (const p of it.parts) { for (let i = 0; i < 4; i++) { const a = p.cur[i], b = p.to[i]; if (a !== b) { const d = b - a; p.cur[i] = Math.abs(d) <= st ? b : a + Math.sign(d) * st; if (p.cur[i] !== b) moving = true; } it.data[p.id * 4 + i] = Math.round(clamp(p.cur[i], 0, 1) * 255); } any = Math.max(any, p.cur[0]); gh = Math.max(gh, p.cur[2]); const v = (p.cur[0] > 0 || p.to[0] > 0 ? 1 : 0) | (p.cur[2] > 0 || p.to[2] > 0 ? 2 : 0); ch |= it.on[p.id] ^ v; it.on[p.id] = v; } if (ch & 1) fill(it.solid.geometry, it.tri, it.on, 1); if (ch & 2) fill(it.shell.geometry, it.tri, it.on, 2); it.tex.needsUpdate = true; it.live = moving; it.solid.visible = any > .003; it.shell.visible = gh > .003; } };
  /** Cut the body with a plane and look inside. n: direction that is cut away; d: where. No arguments: whole again. */
  B.cut = (n, d) => { const c = shared.uCut.value; n ? c.set(n[0], n[1], n[2], d) : c.set(0, 0, 0, 1); for (const k in L) { const s = n ? T.DoubleSide : T.FrontSide; if (L[k].solid.material.side !== s) { L[k].solid.material.side = s; L[k].solid.material.needsUpdate = true; } } };
  B.window = (x, y, w, h) => { L.fat?.U.uWin.value.set(x, y, w, h); };
  B.tick = (t, dt = .016) => { const u = (t * 1.15) % 1; shared.uTime.value = t; shared.uBeat.value = .05 * (Math.exp(-((u - .12) ** 2) / .004) + .6 * Math.exp(-((u - .36) ** 2) / .006)); shared.uBreath.value = .014 * (1 - Math.cos(t * 1.55)); B.sync(dt); };
  B.parts = (f) => Object.values(L).flatMap((it) => it.parts.filter(f)); B.find = (name) => B.parts((p) => p.name === name)[0];
  B.end = () => { for (const k in L) { L[k].tex.dispose(); for (const m of [L[k].solid, L[k].shell]) { m.material.dispose(); m.geometry.attributes = {}; m.geometry.dispose(); } } }; // the vertices stay, other scenes share them
  await Promise.all(want.map(B.need)); return B;
}
/** A part's name the way people say it: "Left biceps brachii, long head". */
export const nice = (s) => { let t = s.replace(/^(Right|Left) (.*)$/, '$2 ($1)'); t = t[0].toUpperCase() + t.slice(1); return t.replace('(Right)', '(right)').replace('(Left)', '(left)'); };
