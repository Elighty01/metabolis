// Scenes that show one model, with cues that fade parts, move the camera and place labels.
import { T, V, plastic, glow, ghostly } from './engine.js';
import { Beads } from './engine.js';
import { lerp } from '../lib/dom.js';

const D = {
  mito: { view: { r: 1.75, dir: [.18, .42, 1] }, spin: 0, cues: {
    whole: { view: { r: 1.75, dir: [.18, .42, 1] }, labels: [[[-1.15, .5, -.05], 'Outer membrane'], [[.62, -.1, 0], 'Matrix'], [[1.28, .1, -.05], 'Crista'], [[-.69, -.08, 0], 'Mitochondrial DNA']] },
    matrix: { view: { r: .85, dir: [.1, .2, 1], at: [.35, 0, 0] }, labels: [[[.36, -.12, 0], 'Matrix: TCA cycle, beta-oxidation'], [[.34, .1, 0], 'Mitochondrial DNA']] },
    cristae: { view: { r: .62, dir: [.35, .25, 1], at: [-.55, 0, 0] }, labels: [[[-.78, .1, -.05], 'Crista: electron chain'], [[-.36, .16, -.1], 'ATP synthase']] },
    shuttle: { view: { r: .7, dir: [-.2, .35, 1], at: [-1.15, .15, 0] }, labels: [[[-1.62, .16, 0], 'Cytosol: NADH waits here'], [[-1.38, .32, -.02], 'Outer membrane'], [[-1.1, .05, 0], 'Inner membrane: electrons cross by shuttle']] } } },
  cell: { view: { r: 1.62, dir: [.3, 1.15, 1.25], at: [0, -.05, 0] }, spin: 0, cues: (() => {
    const at = { nucleus: [-.18, .3, 0], rer: [.62, .16, -.05], golgi: [.52, .16, -.72], ser: [.72, .06, .62], mitochondria: [1.07, .06, .05], lysosomes: [-.57, .06, .6], peroxisomes: [.95, .02, .47], lipid: [-1.02, .08, .31], glycogen: [-.02, .04, .59] };
    const nm = { nucleus: 'Nucleus', rer: 'Rough ER', golgi: 'Golgi', ser: 'Smooth ER', mitochondria: 'Mitochondrion', lysosomes: 'Lysosome', peroxisomes: 'Peroxisome', lipid: 'Fat droplet', glycogen: 'Glycogen' };
    const all = { labels: Object.keys(at).map((k) => [at[k], nm[k]]) }, c = { whole: all };
    for (const k in at) c[k] = { only: [k, ...(k === 'rer' ? ['ribosomes'] : k === 'golgi' ? ['vesicles'] : []), 'membrane', 'cytosol'], dim: .22, view: { r: .95, at: [at[k][0] * .75, 0, at[k][2] * .75], dir: [.2, 1.1, 1.2] }, labels: [[at[k], nm[k]]] };
    return c; })() },
  artery: { view: { r: 1.3, dir: [.25, .3, 1] }, spin: 0, extra: async (k, n) => {
    const b = await k.model('blood'), geo = b.userData.nodes.rbc.geometry, m = k.inst(geo, b.userData.nodes.rbc.material, 12), M = new T.Matrix4(), q = new T.Quaternion(), s = .16, ph = Array.from({ length: 12 }, (_, i) => [i / 12, Math.sin(i * 7) * .22, Math.cos(i * 5) * .12, i]); m.userData.nopick = true;
    const ldl = new Beads(k, 26, .035, '#ffcf4a'), foam = new Beads(k, 14, .06, '#fff0bd'), clot = new Beads(k, 90, .075, '#8a1420'); for (let i = 0; i < 90; i++) clot.color(i, ['#8a1420', '#a51d2a', '#c9364a', '#f0c27a'][i % 9 === 8 ? 3 : i % 3]); const S = { flow: 1, ldl: 0, foam: 0, clot: 0 };
    return { S, tick(t) { ph.forEach(([o, y, z, i], j) => { const w = (o + t * .09 * S.flow) % 1, x = w * 2 - 1, fd = Math.min(1, w * 12, (1 - w) * 12), near = Math.exp(-((x - .05) ** 2) / .3), yy = y + .1 + near * .1; M.compose(V(x, yy, z - .1), q.setFromEuler(new T.Euler(t * .5 + i, i, t * .3)), V(s, s, s).multiplyScalar(Math.max(.001, fd))); m.setMatrixAt(j, M); }); m.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 26; i++) { const u = (i / 26 + t * .05) % 1, a = i * 2.4; ldl.set(i, -.9 + ((i * .37) % 1) * 1.8, lerp(.1, -.5, u) - .02 * (i % 5), -.05 - .3 * ((i * .61) % 1), S.ldl * Math.sin(u * Math.PI)); } for (let i = 0; i < 14; i++) foam.set(i, -.5 + (i * .618 % 1) * 1.1, -.47 + .05 * Math.sin(i * 3), -.04 - .22 * (i * .37 % 1), S.foam * (.85 + .15 * Math.sin(t * 2 + i))); for (let i = 0; i < 90; i++) { const z = 1 - 2 * (i + .5) / 90, a = i * 2.39996, rr = Math.sqrt(1 - z * z), q = .55 + .45 * ((i * .618) % 1), c = S.clot; clot.set(i, .05 + Math.cos(a) * rr * q * .46 * c, -.1 + z * q * .3 * c, -.14 + Math.sin(a) * rr * q * .32 * c, Math.min(1, c * 1.4) * (.8 + .5 * ((i * .37) % 1))); } },
      to(k2, o) { const a = { ...S }; k.s.tween(1.6, (u) => { for (const x in S) S[x] = lerp(a[x], o[x] ?? 0, u); }); } }; }, cues: {
    healthy: { view: { r: .8, at: [-.55, .1, 0], dir: [-.2, .2, 1] }, labels: [[[-.95, .52, 0], 'Smooth muscle (media)'], [[-.6, .66, 0], 'Outer coat'], [[-.8, .42, -.02], 'Endothelium']], run: (x) => x.to(0, { flow: 1.3 }) },
    streak: { view: { r: .75, at: [0, -.3, 0], dir: [.2, .3, 1] }, labels: [[[-.35, -.28, -.1], 'LDL slips in'], [[.35, -.46, -.03], 'Foam cells']], run: (x) => x.to(0, { flow: 1, ldl: 1, foam: 1 }) },
    plaque: { view: { r: .8, at: [.05, -.2, 0], dir: [.15, .25, 1] }, labels: [[[.05, -.13, .01], 'Fibrous cap'], [[.1, -.3, .01], 'Lipid core'], [[-.6, -.56, .01], 'Muscle layer']], run: (x) => x.to(0, { flow: .7, foam: .6 }) },
    rupture: { view: { r: .85, at: [.05, -.1, 0], dir: [.3, .35, 1] }, labels: [[[.05, .05, .05], 'Clot'], [[.3, -.25, .01], 'Broken cap'], [[-.8, .1, 0], 'Flow stops']], run: (x) => x.to(0, { flow: .02, clot: 1 }) } } },
  ldl: { view: { r: 1.25, dir: [1, .75, 1.15] }, spin: .1, extra: async (k, n, g) => {
    const mk = (r, col, p) => { const o = new T.Mesh(k.big, plastic(col, { roughness: .45 })); o.scale.setScalar(r); o.position.set(...p); o.visible = false; k.add(o); return o; };
    const o = { chylo: mk(2.6, '#ffe08a', [-4.6, .3, -1.5]), vldl: mk(1.55, '#ffc25a', [-.2, .15, -1]), hdl: mk(.42, '#6fb8ff', [3.35, -.1, 0]) }; o.chylo.userData.r = 2.6; o.vldl.userData.r = 1.55; o.hdl.userData.r = .42;
    return { sizes(on) { for (const m of Object.values(o)) { m.visible = true; const r = m.userData.r; k.s.tween(.9, (u) => { m.scale.setScalar(Math.max(.001, r * (on ? u : 1 - u))); if (u === 1) m.visible = on; }); } const x0 = g.position.x, s0 = g.scale.x; k.s.tween(.9, (u) => { g.position.x = lerp(x0, on ? 2.1 : 0, u); g.scale.setScalar(lerp(s0, on ? .72 : 1, u)); }); } }; }, cues: {
    layers: { view: { r: 1.25, dir: [1, .75, 1.15] }, labels: [[[-.55, .55, .72], 'Phospholipid coat'], [[.32, .3, .32], 'Core: cholesteryl ester'], [[-.05, -.72, .72], 'Free cholesterol']], run: (x) => x.sizes(false) },
    apob: { only: ['apob'], dim: .16, view: { r: 1.2, dir: [.2, .5, 1.2] }, labels: [[[-.1, .1, 1.08], 'ApoB-100, the address label']], run: (x) => x.sizes(false) },
    sizes: { view: { r: 5.75, at: [-1.7, 0, 0], dir: [0, .12, 1] }, labels: [[[-4.6, -2.2, 0], 'Chylomicron', { pin: 1 }], [[-.2, -1.4, 0], 'VLDL', { pin: 1 }], [[2.1, -.75, 0], 'LDL', { pin: 1 }], [[3.35, -.55, 0], 'HDL', { pin: 1, dy: 34 }]], run: (x) => x.sizes(true) } } },
  ribosome: { view: { r: 1.62, dir: [.4, .15, 1] }, spin: .12, extra: async (k, n, g) => {
    const L = [n.lsu_rna, n.lsu_protein], S = [n.ssu_rna, n.ssu_protein], rna = k.tube([[-2.6, -.42, .35], [-1.4, -.34, .3], [-.5, -.3, .15], [.3, -.3, .12], [1.3, -.36, .3], [2.6, -.3, .45]], .045, '#46d19a', 120), pep = new Beads(k, 26, .085, '#ffb0c4'), tr = new Beads(k, 3, .16, '#ffd25a'); rna.visible = false; const Z = { gap: 0, on: 0 }, hot = k.ball(.17, glow('#ff4f7a', 1.4), [.05, -.42, .55]); hot.visible = false; hot.userData.nopick = true;
    ['#ffb0c4', '#8fc0ff', '#ffd25a', '#8fe3c4', '#c3a8ff'].forEach((c, j) => { for (let i = j; i < 26; i += 5) pep.color(i, c); });
    return { set(o) { const a = { ...Z }; rna.visible = true; k.s.tween(1.1, (u) => { Z.gap = lerp(a.gap, o.gap || 0, u); Z.on = lerp(a.on, o.on || 0, u); L.forEach((m) => { m.position.y = m.userData.y0 + Z.gap; }); S.forEach((m) => { m.position.y = m.userData.y0 - Z.gap; }); rna.visible = Z.on > .02; rna.material.transparent = true; rna.material.opacity = Z.on; }); hot.visible = !!o.hot; }, begin() { [...L, ...S].forEach((m) => { m.userData.y0 = m.position.y; }); },
      tick(t) { const f = (t * .7) % 1, len = 6 + ((t * .7 | 0) % 20); for (let i = 0; i < 26; i++) { const on = Z.on * (i < len ? 1 : 0), u = (len - i - 1 + f) / 26; pep.set(i, .1 + Math.sin(u * 14) * .16 * Math.min(1, u * 4), .1 + u * 2.6, .2 + u * .9 + Math.cos(u * 11) * .12, on); } for (let i = 0; i < 3; i++) tr.set(i, .62 - (i + f) * .42, -.12 + (i === 0 ? (1 - f) * .5 : i === 2 ? f * .5 : 0), .35 + (i === 0 ? (1 - f) * .7 : i === 2 ? f * .7 : 0), Z.on); if (hot.visible) hot.scale.setScalar(.15 + .03 * Math.sin(t * 6)); } }; }, cues: {
    whole: { view: { r: 1.62, dir: [.4, .15, 1] }, labels: [['lsu_protein', 'Large subunit (60S)'], ['ssu_protein', 'Small subunit (40S)']], run: (x) => x.set({}) },
    small: { only: ['ssu_rna', 'ssu_protein'], dim: .1, view: { r: 1.5, dir: [.3, .5, 1], at: [0, -.4, 0] }, labels: [['ssu_rna', 'Small subunit reads the codons']], run: (x) => x.set({ gap: .35 }) },
    large: { only: ['lsu_rna', 'lsu_protein'], dim: .1, view: { r: 1.5, dir: [.3, -.2, 1], at: [0, .5, 0] }, labels: [['lsu_rna', 'RNA here makes the peptide bond']], run: (x) => x.set({ gap: .35 }) },
    translate: { dim: .3, only: [], view: { r: 1.75, dir: [.15, .2, 1], at: [0, .25, 0] }, labels: [[[-1.8, -.36, .33], 'mRNA'], [[.6, 0, .6], 'tRNA arrives (A site)'], [[.1, 1.2, .6], 'Growing protein']], run: (x) => x.set({ gap: .12, on: 1 }) },
    antibiotic: { dim: .3, only: [], view: { r: 1.2, dir: [.15, .1, 1], at: [0, -.2, 0] }, labels: [[[.05, -.42, .55], 'Many antibiotics jam this region in bacteria']], run: (x) => x.set({ gap: .12, on: 0, hot: 1 }) } } },
  gpcr: { view: { r: 2.5, at: [.2, -1.1, 0], dir: [.3, .1, 1] }, spin: .1, extra: async (k, n) => {
    const mem = k.mesh(new T.CylinderGeometry(2.9, 2.9, 1.25, 64, 1, true), ghostly('#ffd9b8', .55), [0, 0, 0]); mem.userData.nopick = true; const cam = new Beads(k, 60, .05, '#ffd25a', true), S = { away: 0, amp: 0 }, ga = n.galpha, p0 = ga.position.clone();
    return { S, set(o) { const a = { ...S }; k.s.tween(1.4, (u) => { S.away = lerp(a.away, o.away || 0, u); S.amp = lerp(a.amp, o.amp || 0, u); ga.position.set(p0.x - S.away * 1.1, p0.y - S.away * .25, p0.z); }); }, tick(t) { for (let i = 0; i < 60; i++) { const u = (i * .618 + t * .16) % 1, a = i * 2.4, w = .35 + .65 * ((i * .377) % 1), y = ((i * .729) % 1) * 1.7 - .5; cam.set(i, -1.5 + Math.cos(a) * u * 2.3 * w, -1.75 - u * y * 1.3 - u * .4, Math.sin(a) * u * 2 * w, S.amp * Math.sin(Math.min(1, u * 5) * Math.PI / 2) * (1 - u * .8)); } } }; }, cues: {
    whole: { view: { r: 2.5, at: [.2, -1.1, 0], dir: [.3, .1, 1] }, hide: ['r_receptor'], labels: [['ligand', 'Hormone site'], ['receptor', 'Receptor'], ['galpha', 'G alpha'], ['gbeta', 'G beta'], ['ggamma', 'G gamma']], run: (x) => x.set({}) },
    receptor: { hide: ['receptor'], only: ['r_receptor', 'ligand'], dim: .1, view: { r: 1.45, at: [0, .1, 0], dir: [.2, .12, 1] }, labels: [['ligand', 'Hormone sits here'], [[0, -.1, .6], 'Seven helices cross the membrane']], run: (x) => x.set({}) },
    gprotein: { hide: ['r_receptor'], only: ['galpha', 'gbeta', 'ggamma'], dim: .25, view: { r: 2.1, at: [.1, -1.7, 0], dir: [.3, 0, 1] }, labels: [['galpha', 'G alpha takes GTP and leaves'], ['gbeta', 'G beta-gamma']], run: (x) => x.set({ away: 1 }) },
    camp: { hide: ['r_receptor'], dim: .25, only: ['galpha'], view: { r: 2.5, at: [-.6, -1.7, 0], dir: [.2, 0, 1] }, labels: [['galpha', 'G alpha switches on adenylate cyclase'], [[-1.8, -2.4, .3], 'cAMP floods the cell']], run: (x) => x.set({ away: 1.2, amp: 1 }) } } },
  insulin: { view: { r: .95, dir: [.2, .25, 1] }, spin: .2, cues: { chains: { ghost: { s_mono: .16 }, view: { r: .95, dir: [.2, .25, 1] }, labels: [['r_A', 'A chain'], ['r_B', 'B chain'], ['disulphides', 'Disulphide bonds']] } } },
  rhodopsin: { view: { r: 1.95, dir: [.2, .1, 1] }, spin: .1, extra: async (k, n) => { const ph = k.tube([[2.6, 2.2, 1], [1.3, 1.1, .5], [0, .1, 0]], .02, glow('#ffe27a', 2), 30); ph.userData.nopick = true; const S = { on: 0 }; return { set(o) { S.on = o; }, tick(t) { const u = (t * .45) % 1; ph.visible = S.on && u < .35; const e = n.retinal; if (e?.material.emissive) { if (!e.userData.own) { e.material = k.s.own(e.material); e.userData.own = true; } e.material.emissive.set('#ff8a3d'); e.material.emissiveIntensity = S.on && u > .3 ? Math.max(0, 1 - (u - .3) * 2.2) * 1.4 : 0; } } }; }, cues: { flip: { ghost: { surface: .1 }, view: { r: 1.95, dir: [.2, .1, 1] }, labels: [['retinal', '11-cis-retinal, straightened by light'], [[.2, -1, .3], 'Opsin, the protein']], run: (x) => x.set(1) } } },
  kinase: { model: 'src', view: { r: 1.75, dir: [.2, .2, 1] }, spin: .12, cues: { whole: { ghost: { surface: .14 }, view: { r: 1.75, dir: [.2, .2, 1] }, labels: [['ligand', 'ATP pocket'], ['ribbon', 'Kinase domain of Src']] }, pocket: { ghost: { surface: .3 }, view: { r: .7, at: 'ligand', dir: [.2, .2, 1] }, labels: [['ligand', 'ATP look-alike in its pocket']] }, inhibitor: { ghost: { surface: .3 }, tint: { ligand: '#ff4f7a' }, view: { r: .9, at: 'ligand', dir: [-.4, .2, 1] }, labels: [['ligand', 'A drug takes the seat of ATP']] } } },
  dhfr: { view: { r: 1.3, dir: [.3, .2, 1] }, spin: .15, cues: { whole: { ghost: { surface: .14 }, view: { r: 1.3, dir: [.3, .2, 1] }, labels: [['nadp', 'NADPH site'], ['ribbon', 'Dihydrofolate reductase']] } } },
  pdc: { view: { r: 2, dir: [.3, .3, 1] }, spin: .16, cues: { whole: { view: { r: 2, dir: [.3, .3, 1] }, labels: [[[0, .3, 1.8], '60 copies of the E2 core enzyme']] } } },
  igg: { view: { r: 2.7, dir: [.1, .1, 1] }, spin: .12, cues: { whole: { view: { r: 2.7, dir: [.1, .1, 1] }, labels: [['heavy1', 'Heavy chain'], ['light1', 'Light chain'], ['sugar', 'Sugar']] }, sugar: { only: ['sugar'], dim: .3, view: { r: 2.1, dir: [.1, .1, 1] }, labels: [['sugar', 'N-linked sugar chains'], ['light1', 'Light chain'], ['heavy1', 'Heavy chain']] } } },
  collagen: { view: { r: 1.6, dir: [.15, .35, 1] }, spin: 0, extra: async (k, n, g) => {
    const copies = [], amy = new T.Group(), arrow = new T.BoxGeometry(1.5, .07, .2), cols = ['#8fb4ff', '#6d9bff']; for (let i = 0; i < 26; i++) for (const s of [-1, 1]) { const m = new T.Mesh(arrow, plastic(cols[i % 2])); m.position.set(0, (i - 13) * .16, 0); m.rotation.y = i * .09; m.translateZ(s * .24); amy.add(m); } amy.rotation.z = .5; amy.visible = false; k.add(amy);
    for (const [y, z, r, x] of [[.52, -.2, 1, .7], [-.5, -.12, 2, -.5], [.3, -.72, 3, -.9], [-.28, -.75, 4, .9], [.95, -.6, 5, 0]]) for (const o of [-1, 0, 1]) { const c = g.clone(true); c.traverse((m) => { if (m.name?.startsWith('r_')) m.visible = false; }); c.position.set(x + o * 4.3, y, z); c.rotation.x = r; c.visible = false; k.add(c); copies.push(c); }
    for (const o of [-1, 1]) { const c = g.clone(true); c.traverse((m) => { if (m.name?.startsWith('r_')) m.visible = false; }); c.position.x = o * 4.3; c.visible = false; k.add(c); copies.push(c); }
    return { set(m) { copies.forEach((c) => { c.visible = m === 'fibre'; }); amy.visible = m === 'amyloid'; g.visible = m !== 'amyloid'; }, tick(t, dt) { g.rotation.x += dt * .35; amy.rotation.y += dt * .3; } }; }, cues: {
    triple: { view: { r: 1.6, dir: [.15, .35, 1] }, hide: ['r_A', 'r_B', 'r_C'], labels: [['s_A', 'Chain 1'], ['s_B', 'Chain 2'], ['s_C', 'Chain 3']], run: (x) => x.set('') },
    glycine: { view: { r: .95, dir: [1, .25, .55], at: [.6, 0, 0] }, ghost: { s_A: .2, s_B: .2, s_C: .2 }, labels: [[[.9, 0, 0], 'Centre: room for glycine only']], run: (x) => x.set('') },
    fibre: { view: { r: 2.3, dir: [.3, .4, 1] }, hide: ['r_A', 'r_B', 'r_C'], labels: [[[.8, .52, -.1], 'Cross-links join neighbours']], run: (x) => x.set('fibre') },
    amyloid: { view: { r: 2.2, dir: [.2, .1, 1] }, labels: [[[0, .5, .2], 'Beta strands stacked like plates']], run: (x) => x.set('amyloid') } } },
  enzyme: { model: 'amylase', view: { r: 2, dir: [.1, .15, 1] }, spin: 0, extra: async (k, n) => {
    const L = n.ligand, p0 = L.position.clone(), s0 = n.surface.scale.clone(), S = { d: 0, sq: 0, al: 0, loop: 0 }, allo = k.ball(.001, '#7fe0b0', [1.0, -.8, .55]); allo.name = 'allosteric site';
    return { set(o) { const a = { ...S }; S.loop = o.loop || 0; k.s.tween(1.2, (u) => { for (const x of ['d', 'sq', 'al']) S[x] = lerp(a[x], o[x] || 0, u); }); }, tick(t) { let d = S.d, q = S.sq; if (S.loop) { const u = (t * .28) % 1; d = u < .3 ? 1 - u / .3 : u < .7 ? 0 : (u - .7) / .3; d = d * d * 1.7; q = u > .3 && u < .7 ? Math.sin((u - .3) / .4 * Math.PI) : 0; } L.position.set(p0.x, p0.y + d * .25, p0.z + d); n.surface.scale.set(s0.x * (1 - q * .022), s0.y * (1 - q * .035), s0.z); allo.scale.setScalar(Math.max(.001, S.al * .36)); } }; }, cues: {
    surface: { hide: ['ribbon'], view: { r: 2.05, dir: [.1, .15, 1] }, labels: [['surface', 'Human pancreatic amylase'], ['ligand', 'Active site']], run: (x) => x.set({}) },
    cleft: { hide: ['ribbon'], view: { r: .95, at: 'ligand', dir: [.15, .35, 1] }, labels: [['ligand', 'A starch look-alike in the cleft']], run: (x) => x.set({}) },
    fit: { hide: ['ribbon'], view: { r: 1.5, dir: [.45, .3, 1], at: [0, .1, .5] }, labels: [['ligand', 'Substrate']], run: (x) => x.set({ loop: 1 }) },
    competitive: { hide: ['ribbon'], tint: { ligand: '#ff4f7a' }, view: { r: 1.2, at: 'ligand', dir: [.2, .3, 1] }, labels: [['ligand', 'Competitor in the active site']], run: (x) => x.set({}) },
    allosteric: { hide: ['ribbon'], view: { r: 2, dir: [.35, .1, 1] }, labels: [[[1.02, -.78, .7], 'Inhibitor binds elsewhere'], ['ligand', 'Active site changes shape']], run: (x) => x.set({ d: .9, sq: 1, al: 1 }) } } },
};

async function build(kit, arg, id) {
  const d = D[id], g = await kit.model(d.model || id); kit.add(g); const n = g.userData.nodes, x = d.extra ? await d.extra(kit, n, g) : null; x?.begin?.();
  if (id !== 'collagen') for (const k in n) if (k.startsWith('r_') && d.cues.whole?.hide?.includes(k)) n[k].visible = false;
  const at = (t) => (typeof t === 'string' ? n[t] : t), act = {
    spin: d.spin, view: { ...d.view }, nodes: n, tick: x?.tick?.bind(x), cues: d.cues,
    apply(c) { const s = kit.s;
      for (const k in n) { let a = 1; if (c.only) a = c.only.includes(k) ? 1 : c.dim ?? .15; if (c.ghost && k in c.ghost) a = c.ghost[k]; if (c.hide?.includes(k)) a = 0; s.fade(n[k], a); }
      for (const k in n) { const m = n[k]; if (!m.userData.own || !m.material.color) continue; m.material.color.set('#ffffff'); }
      if (c.tint) for (const k in c.tint) { const m = n[k]; if (!m.userData.own) { m.material = s.own(m.material); m.userData.own = true; } m.material.color.set(c.tint[k]); }
      s.clearLabels(); for (const [t, text, o] of c.labels || []) { const a = at(t); if (a) s.label(a, text, o); }
      if (c.view) { const v = { ...c.view }; if (typeof v.at === 'string') v.at = s.anchor(n[v.at]).toArray(); s.view(v); } c.run?.(x, act); },
    start() { const f = d.cues.whole || Object.values(d.cues)[0]; if (f) { kit.s.cueName = ''; act.apply(f); } },
  };
  return act;
}
export const fallback = build;
export default Object.fromEntries(Object.keys(D).map((k) => [k, build]));
