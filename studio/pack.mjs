// node pack.mjs in.glb out.glb [--t name=tris,...] [--all tris] [--crease 42] [--tex 1024] [--q 80] [--cw 1.2] [--keepnormals]
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, quantize, textureCompress, meshopt, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp'; import fs from 'fs';
const a = process.argv.slice(2), inp = a[0], out = a[1]; const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : (a[i + 1] ?? true); };
const T = Object.fromEntries(String(opt('t', '')).split(',').filter(Boolean).map(s => { const [k, v] = s.split('='); return [k, +v]; }));
const all = +opt('all', 0), crease = Math.cos(+opt('crease', 42) * Math.PI / 180), tex = +opt('tex', 0), q = +opt('q', 80), cw = +opt('cw', 1.2), keep = a.includes('--keepnormals');
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(inp); const root = doc.getRoot(); let before = 0, after = 0;
const exp = n => keep && T[n]; { const byMesh = new Map(root.listNodes().filter(n => n.getMesh()).map(n => [n.getMesh(), n.getName()])); for (const m of root.listMeshes()) if (!keep || exp(byMesh.get(m))) for (const p of m.listPrimitives()) { const n = p.getAttribute('NORMAL'); if (n) p.setAttribute('NORMAL', null); const t = p.getAttribute('TEXCOORD_0'); if (t && exp(byMesh.get(m))) p.setAttribute('TEXCOORD_0', null); } await doc.transform(weld()); }
for (const node of root.listNodes()) { const mesh = node.getMesh(); if (!mesh) continue;
  for (const p of mesh.listPrimitives()) {
    const pos = p.getAttribute('POSITION').getArray(), n = pos.length / 3; let idx = new Uint32Array(p.getIndices().getArray()); before += idx.length / 3;
    if (keep && !exp(node.getName())) { after += idx.length / 3; continue; }
    const colA = p.getAttribute('COLOR_0'); let col = null; if (colA) { col = new Float32Array(n * 3); const e = []; for (let i = 0; i < n; i++) { colA.getElement(i, e); for (let k = 0; k < 3; k++) col[i * 3 + k] = Math.pow(Math.max(0, e[k]), 1 / 2.2); } }
    let target = T[node.getName()] ?? all; const P = new Float32Array(pos);
    if (target && idx.length / 3 > target) {
      const [r] = col ? MeshoptSimplifier.simplifyWithAttributes(idx, P, 3, col, 3, [cw, cw, cw], null, target * 3, 1, []) : MeshoptSimplifier.simplify(idx, P, 3, target * 3, 1, []);
      idx = new Uint32Array(r);
    }
    after += idx.length / 3;
    // crease-aware normals
    const F = idx.length / 3, fn = new Float32Array(F * 3), vf = new Map();
    for (let f = 0; f < F; f++) { const [i, j, k] = [idx[f * 3], idx[f * 3 + 1], idx[f * 3 + 2]]; const ax = P[j * 3] - P[i * 3], ay = P[j * 3 + 1] - P[i * 3 + 1], az = P[j * 3 + 2] - P[i * 3 + 2], bx = P[k * 3] - P[i * 3], by = P[k * 3 + 1] - P[i * 3 + 1], bz = P[k * 3 + 2] - P[i * 3 + 2]; fn[f * 3] = ay * bz - az * by; fn[f * 3 + 1] = az * bx - ax * bz; fn[f * 3 + 2] = ax * by - ay * bx; for (const v of [i, j, k]) { let l = vf.get(v); if (!l) vf.set(v, l = []); l.push(f); } }
    const un = new Float32Array(F * 3); for (let f = 0; f < F; f++) { const l = Math.hypot(fn[f * 3], fn[f * 3 + 1], fn[f * 3 + 2]) || 1; for (let k = 0; k < 3; k++) un[f * 3 + k] = fn[f * 3 + k] / l; }
    const nP = [], nN = [], nC = [], nI = new Uint32Array(idx.length); const hasC = !!colA; const src = hasC ? colA : null; const e = [];
    for (const [v, fs_] of vf) { const groups = [];
      for (const f of fs_) { let g = null; for (const h of groups) { const l = Math.hypot(...h.s) || 1; if ((h.s[0] * un[f * 3] + h.s[1] * un[f * 3 + 1] + h.s[2] * un[f * 3 + 2]) / l > crease) { g = h; break; } } if (!g) groups.push(g = { s: [0, 0, 0], f: [] }); for (let k = 0; k < 3; k++) g.s[k] += fn[f * 3 + k] + un[f * 3 + k] * 1e-9; g.f.push(f); }
      for (const g of groups) { const id = nP.length / 3, l = Math.hypot(...g.s) || 1; nP.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); nN.push(g.s[0] / l, g.s[1] / l, g.s[2] / l); if (hasC) { src.getElement(v, e); nC.push(e[0], e[1], e[2]); } for (const f of g.f) for (let k = 0; k < 3; k++) if (idx[f * 3 + k] === v) nI[f * 3 + k] = id; } }
    const buf = root.listBuffers()[0]; const acc = (arr, type) => doc.createAccessor().setArray(arr).setType(type).setBuffer(buf);
    p.setAttribute('POSITION', acc(new Float32Array(nP), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(nN), 'VEC3')).setIndices(acc(nI, 'SCALAR'));
    if (hasC) p.setAttribute('COLOR_0', acc(Uint8Array.from(nC, x => Math.round(x * 255)), 'VEC3').setNormalized(true));
    for (const s of p.listSemantics()) if (!['POSITION', 'NORMAL', 'COLOR_0', 'TEXCOORD_0'].includes(s)) p.setAttribute(s, null);
  } }
const tr = [dedup({ propertyTypes: [PropertyType.MATERIAL, PropertyType.TEXTURE] }), prune({ keepLeaves: true })];
if (tex) { tr.push(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [tex, tex], quality: q, effort: 80, slots: /baseColor/ })); tr.push(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [tex, tex], quality: +opt('nq', 62), effort: 80, slots: /normal/ })); }
if (!a.includes('--raw')) tr.push(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8, quantizeTexcoord: 12 }));
await doc.transform(...tr); await io.write(out, doc);
console.log(out.split('/').pop(), 'tris', before | 0, '->', after | 0, (fs.statSync(out).size / 1024 | 0) + ' KB');
