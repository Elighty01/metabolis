// Draws a skeletal formula as SVG from the 2D coordinates in molecules.json.
const EC = { O: '#e0303c', N: '#3566f0', S: '#b98a00', P: '#d9720a', Fe: '#c2541a', F: '#2f9a4a', I: '#8a3fd0', Cl: '#2f9a4a' };
const SUB = (n) => `<tspan dy=".13" font-size=".29">${n}</tspan>`;
const flat = {};
/** Molecules taken from crystal structures have no flat drawing, so lay their heavy atoms on the plane they already lie in. */
function project(m) { if (flat[m.id]) return flat[m.id]; const idx = m.a.map((e, i) => (e === 'H' ? -1 : i)).filter((i) => i >= 0), at = new Map(idx.map((i, k) => [i, k])); return (flat[m.id] = { ...m, a: idx.map((i) => m.a[i]), d: idx.flatMap((i) => [m.p[i * 3] / 1.42, m.p[i * 3 + 1] / 1.42]), b2: m.b.reduce((o, _, k) => (k % 3 ? o : (at.has(m.b[k]) && at.has(m.b[k + 1]) && o.push([at.get(m.b[k]), at.get(m.b[k + 1]), m.b[k + 2]]), o)), []), l: idx.flatMap(() => [0, 0]), r: [] }); }
export function draw2d(m, { pad = .62, title = true, mark } = {}) {
  if (!m.d) { m = project(m); mark = null; }
  const P = [], n = m.d.length / 2, deg = Array(n).fill(0), nb = Array.from({ length: n }, () => []); for (let i = 0; i < n; i++) P.push([m.d[i * 2], -m.d[i * 2 + 1]]);
  for (const [i, j] of m.b2) { deg[i]++; deg[j]++; nb[i].push(j); nb[j].push(i); }
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, w = Math.max(Math.max(...xs) + pad - x0, 2.6), hh = Math.max(Math.max(...ys) + pad - y0, 2), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const el = (i) => m.a[i], shown = (i) => el(i) !== 'C' || deg[i] === 0 || (m.l[i * 2 + 1] || 0) !== 0, O = [], col = (i) => (mark?.includes(i) ? 'var(--eosin-tx)' : el(i) === 'C' || el(i) === 'H' ? 'currentColor' : `color-mix(in srgb, ${EC[el(i)] || '#777'} 78%, currentColor)`);
  const line = (a, b, c = '', k = .058) => O.push(`<line x1="${a[0].toFixed(2)}" y1="${a[1].toFixed(2)}" x2="${b[0].toFixed(2)}" y2="${b[1].toFixed(2)}" stroke-width="${k}"${c}/>`), ring = (i, j) => m.r?.find((r) => r.includes(i) && r.includes(j));
  for (const [i, j, o, wg] of m.b2) {
    let a = P[i], b = P[j]; const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, u = [dx / L, dy / L], nn = [-u[1], u[0]]; const ga = shown(i) ? .27 : 0, gb = shown(j) ? .27 : 0; a = [a[0] + u[0] * ga, a[1] + u[1] * ga]; b = [b[0] - u[0] * gb, b[1] - u[1] * gb];
    const st = mark?.includes(i) && mark?.includes(j) ? ' stroke="var(--eosin-tx)"' : '';
    if (wg === 1) { O.push(`<polygon points="${a.map((v) => v.toFixed(2))} ${(b[0] + nn[0] * .1).toFixed(2)},${(b[1] + nn[1] * .1).toFixed(2)} ${(b[0] - nn[0] * .1).toFixed(2)},${(b[1] - nn[1] * .1).toFixed(2)}" fill="currentColor" stroke="none"/>`); continue; }
    if (wg === 2) { for (let k = 1; k <= 6; k++) { const t = k / 6, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], z = .1 * t; line([q[0] + nn[0] * z, q[1] + nn[1] * z], [q[0] - nn[0] * z, q[1] - nn[1] * z], st, .045); } continue; }
    const off = (d, s = 0) => line([a[0] + nn[0] * d + u[0] * s, a[1] + nn[1] * d + u[1] * s], [b[0] + nn[0] * d - u[0] * s, b[1] + nn[1] * d - u[1] * s], st);
    if (o === 1) off(0); else if (o === 3) { off(0); off(.12); off(-.12); } else { const r = ring(i, j); if (r) { const c = r.reduce((q, k) => [q[0] + P[k][0] / r.length, q[1] + P[k][1] / r.length], [0, 0]), side = (c[0] - a[0]) * nn[0] + (c[1] - a[1]) * nn[1] > 0 ? 1 : -1; off(0); off(.14 * side, .12); } else if (deg[i] === 1 || deg[j] === 1) { off(.07); off(-.07); } else { let side = 0; for (const k of [...nb[i], ...nb[j]]) if (k !== i && k !== j) side += Math.sign((P[k][0] - a[0]) * nn[0] + (P[k][1] - a[1]) * nn[1]); off(0); off(.14 * (side >= 0 ? 1 : -1), .1); } }
  }
  for (let i = 0; i < n; i++) {
    if (!shown(i)) continue; const [x, y] = P[i], H = m.l[i * 2] || 0, q = m.l[i * 2 + 1] || 0, left = nb[i].length > 0 && nb[i].reduce((s, k) => s + P[k][0] - x, 0) > .05, lw = el(i).length > 1 ? .22 : .15, c = col(i), ch = q ? `<tspan dy="${H > 1 ? -.33 : -.2}" font-size=".32">${q > 0 ? '+' : '\u2212'}</tspan>` : '';
    O.push(`<text x="${x.toFixed(2)}" y="${(y + .15).toFixed(2)}" text-anchor="middle" fill="${c}">${el(i)}</text>`);
    if (H || q) O.push(left ? `<text x="${(x - lw).toFixed(2)}" y="${(y + .15).toFixed(2)}" text-anchor="end" fill="${c}">${H ? 'H' + (H > 1 ? SUB(H) : '') : ''}${ch}</text>` : `<text x="${(x + lw).toFixed(2)}" y="${(y + .15).toFixed(2)}" text-anchor="start" fill="${c}">${H ? 'H' + (H > 1 ? SUB(H) : '') : ''}${ch}</text>`);
  }
  return `<svg class="skel" viewBox="${(cx - w / 2).toFixed(2)} ${(cy - hh / 2).toFixed(2)} ${w.toFixed(2)} ${hh.toFixed(2)}" role="img"${title ? ` aria-label="Structure of ${m.n.replace(/"/g, '')}"` : ' aria-hidden="true"'} fill="none" stroke="currentColor" stroke-linecap="round"><g>${O.join('')}</g></svg>`;
}
export const formula = (f) => f.replace(/(\d+)/g, '<sub>$1</sub>');
