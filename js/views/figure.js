// Draws the illustrations of a lesson. The pictures in them are photographs of the 3D models, and a tap opens the model itself.
import { h, chem, esc, icon, clamp, lerp } from '../lib/dom.js';
import { inline, markdown } from '../lib/md.js';
import { molNames, spriteList } from '../lib/content.js';

let SPR = null; export const loadSprites = async () => (SPR ??= await spriteList());
const tx = (s) => inline(s || '', molNames), NS = 'http://www.w3.org/2000/svg';
const S = (t, a = {}, ...k) => { const e = document.createElementNS(NS, t); for (const [n, v] of Object.entries(a)) if (v != null) e.setAttribute(n, v); e.append(...k.filter((x) => x != null)); return e; };
/** A round window with one or more pictures in it. */
export function dish(pics, { live = true, cls = '' } = {}) {
  if (!pics?.length) return null; const one = (p) => { const q = SPR?.[p], mol = !q && molNames[p]; if (!q && !mol) return null; const src = `assets/sprites/${mol ? 'm-' : ''}${p}.webp`, alt = mol || q[0], open = live && (mol ? { 'data-mol': p } : q[1] ? { 'data-cue': q[1] } : null); return h(open ? 'button.dish' : 'span.dish', { ...(open || {}), type: open ? 'button' : null, 'aria-label': open ? `${alt}: show in 3D` : null }, h('img', { src, alt: open ? '' : alt, width: 240, height: 240, loading: 'lazy', decoding: 'async' })); };
  const L = pics.map(one).filter(Boolean); return L.length > 1 ? h('span.dishes.n' + L.length + cls, L) : L[0] || null;
}
const words = (x, tag = 'b') => [x.t ? h(tag, { html: tx(x.t) }) : null, x.s ? h('span', { html: tx(x.s) }) : null];
const COL = { blue: 'var(--f-blue)', red: 'var(--f-red)', gold: 'var(--f-gold)', green: 'var(--f-green)', purple: 'var(--f-purple)', grey: 'var(--ink2)', ink: 'var(--ink)' };

/** Rings of two to six things, 100 wide: height, the places of the things, for every arrow its start, bend, end, the place of its words and the side they hang on, and the height of the middle. */
const RING = {
  2: [108, [[50, 12], [50, 76]], [[[62, 13], [86, 44], [63, 76], [76, 44], 'l'], [[37, 76], [14, 44], [38, 13], [24, 44], 'r']], 50],
  3: [112, [[50, 12], [80, 78], [20, 78]], [[[61, 13], [80, 22], [81, 65], [80, 34], 'l'], [[68, 79], [50, 82], [32, 79], [50, 71], 'c'], [[19, 65], [20, 22], [39, 13], [20, 34], 'r']], 50],
  4: [128, [[50, 12], [82, 56], [50, 100], [18, 56]], [[[61, 13], [77, 16], [81, 43], [83, 20], 'l'], [[80, 79], [76, 98], [62, 101], [81, 97], 'l'], [[38, 101], [24, 98], [20, 79], [19, 97], 'r'], [[19, 43], [23, 16], [39, 13], [17, 20], 'r']], 56],
  5: [130, [[50, 12], [82, 44], [73, 98], [27, 98], [18, 44]], [[[61, 13], [78, 15], [81, 31], [80, 16], 'l'], [[82, 66], [82, 77], [77, 86], [83, 76], 'l'], [[61, 99], [50, 101], [39, 99], [50, 90], 'c'], [[23, 86], [18, 77], [18, 66], [17, 76], 'r'], [[19, 31], [22, 15], [39, 13], [20, 16], 'r']], 60],
  6: [150, [[50, 12], [82, 44], [82, 94], [50, 126], [18, 94], [18, 44]], [[[61, 13], [78, 15], [81, 31], [80, 16], 'l'], [[83, 65], [84, 73], [83, 81], [79, 73], 'r'], [[80, 115], [76, 125], [62, 127], [77, 130], 'l'], [[38, 127], [24, 125], [20, 115], [23, 130], 'r'], [[17, 81], [16, 73], [17, 65], [21, 73], 'l'], [[19, 31], [22, 15], [39, 13], [20, 16], 'r']], 69],
};
/** Does a curve run through the line of text that starts at height a, between two shares of the width? */
/** How many sample points of the curves lie inside a box, to keep names away from them. */
const spots = (f, X, Y, [x0, y0, x1, y1]) => f.lines.reduce((n, l) => { for (let i = 1; i < l.p.length; i++) for (let k = 0; k < 12; k++) { const x = X(lerp(l.p[i - 1][0], l.p[i][0], k / 12)), y = Y(lerp(l.p[i - 1][1], l.p[i][1], k / 12)); if (x > x0 && x < x1 && y > y0 && y < y1) n++; } return n; }, 0);
const crossed = (f, X, Y, from, to, a) => f.lines.some((l) => { for (let k = 0; k <= 12; k++) { const x = lerp(f.x.lo, f.x.hi, lerp(from, to, k / 12)), i = l.p.findIndex((p) => p[0] >= x); if (i < 1) continue; const [p, q] = [l.p[i - 1], l.p[i]], y = Y(lerp(p[1], q[1], (x - p[0]) / (q[0] - p[0] || 1))); if (y > a - 4 && y < a + 19) return true; } return false; });
const DRAW = {
  flow(f, o) {
    const root = h('div.flow'); let box = root;
    for (const x of f.items) {
      if (x.k === 'zone') { box = h('div.zone', h('p.zone-t', { html: tx(x.t) })); root.append(box); }
      else if (x.k === 'wall') { box = root; root.append(h('div.wall', h('i', { 'aria-hidden': 'true' }), h('p', words(x)))); }
      else if (x.k === 'arrow') box.append(h('div.arr' + ({ '=>': '.irr', '<->': '.rev', '-x': '.stop' }[x.way] || ''), h('i', { 'aria-hidden': 'true' }), h('p', words(x))));
      else box.append(h('div.thing', dish(x.pics, o) || h('span.dot'), h('p', words(x))));
    }
    return root;
  },
  compare(f, o) { const n = f.cards.length; return h('div.cmp.n' + n, f.cards.map((c) => h('div.card', dish(c.pics, o), h('div', h('p.ct', words(c)), c.list.length ? h('ul', c.list.map((t) => h('li', { html: tx(t) }))) : null)))); },
  strip(f, o) { return h('ol.strip', f.cards.map((c) => h('li', dish(c.pics, o), h('p', words(c), c.list.length ? h('span', c.list.map((t) => h('span', { html: tx(t) }))) : null)))); },
  cycle(f, o) {
    const N = f.items.filter((x) => x.k === 'node'), A = f.items.filter((x) => x.k === 'arrow'), [H, at, way, mid] = RING[N.length], g = S('svg', { viewBox: `0 0 100 ${H}`, 'aria-hidden': 'true' }), id = 'ah' + Math.random().toString(36).slice(2, 7), el = h('div.ring', { style: { 'aspect-ratio': `100 / ${H}` } }, g), y = (v) => (v / H) * 100 + '%';
    g.append(S('defs', {}, S('marker', { id, viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto' }, S('path', { d: 'M0 0L10 5L0 10z', fill: 'context-stroke' }))));
    A.forEach((x, i) => { const [p, c, q, [lx, ly], side] = way[i], bad = x.way === '-x'; g.append(S('path', { d: `M${p.join(' ')}Q${c.join(' ')} ${q.join(' ')}`, fill: 'none', stroke: bad ? 'var(--bad)' : 'var(--ct)', 'stroke-width': x.way === '=>' ? 1.7 : 1.1, 'stroke-dasharray': bad ? '2 2' : null, 'marker-end': `url(#${id})` })); if (x.t || x.s) el.append(h('p.ring-a.' + side, { style: { top: y(ly), ...(side === 'r' ? { right: 100 - lx + '%', 'max-width': lx + '%' } : side === 'l' ? { left: lx + '%', 'max-width': 100 - lx + '%' } : { left: lx + '%' }) } }, words(x))); });
    N.forEach((x, i) => el.append(h('div.ring-n', { style: { left: at[i][0] + '%', top: y(at[i][1]) } }, dish(x.pics, o), h('p', words(x))))); if (f.center) el.append(h('p.ring-c', { style: { top: y(mid) }, html: tx(f.center) })); return el;
  },
  scale(f) {
    const pos = (v) => { const a = f.log ? Math.log10(f.lo) : f.lo, b = f.log ? Math.log10(f.hi) : f.hi; return ((f.log ? Math.log10(v) : v) - a) / (b - a); }, M = [...f.marks].sort((a, b) => pos(a.v) - pos(b.v)), svg = S('svg', { 'aria-hidden': 'true' }), bar = h('div.sc-bar', f.zones.map((z, i) => h('i.z' + (i % 3), { style: { top: Math.min(pos(z.a), pos(z.b)) * 100 + '%', height: Math.abs(pos(z.b) - pos(z.a)) * 100 + '%' } }))), lab = M.map((m) => h('p', h('strong', String(m.v).replace(/\B(?=(\d{3})+(?!\d))/g, ',')), ' ', words(m, 'b'))), el = h('div.sc', bar, svg, lab);
    const place = () => { const H = el.clientHeight, W = el.clientWidth; if (!H) return; const hs = lab.map((e) => e.offsetHeight + 5), need = hs.reduce((a, b) => a + b, 0); if (need > H - 4) { el.style.height = need + 14 + 'px'; } const T = Math.max(H, need + 14), y = M.map((m, i) => clamp(pos(m.v) * T - hs[i] / 2, 0, T - hs[i])); for (let i = 1; i < y.length; i++) y[i] = Math.max(y[i], y[i - 1] + hs[i - 1]); let over = y.length ? y[y.length - 1] + hs[hs.length - 1] - T : 0; for (let i = y.length - 1; i >= 0 && over > 0; i--) { y[i] = Math.min(y[i], (i === y.length - 1 ? T : y[i + 1]) - hs[i]); } svg.setAttribute('viewBox', `0 0 ${W} ${T}`); svg.replaceChildren(); M.forEach((m, i) => { lab[i].style.transform = `translateY(${y[i]}px)`; const a = pos(m.v) * T, b = y[i] + (hs[i] - 5) / 2; svg.append(S('path', { d: `M20 ${a}L34 ${a}L50 ${b}L58 ${b}`, fill: 'none', stroke: 'var(--ct)', 'stroke-width': 1.5 }), S('circle', { cx: 20, cy: a, r: 4.5, fill: 'var(--ct)' })); }); };
    el.style.height = Math.max(200, M.length * 44) + 'px'; new ResizeObserver(place).observe(el); const Z = f.zones.length ? h('div.legend', f.zones.map((z, i) => h('span', h('i.z' + (i % 3)), h('span', { html: tx(`${z.t} (${z.a} to ${z.b})`) })))) : null; return h('div', f.unit ? h('p.sc-u', { html: tx(f.unit) }) : null, el, Z);
  },
  bars(f) { const hi = Math.max(...f.rows.map((r) => r.v)); return h('div.bars', f.rows.map((r) => h('div', h('p', h('span', { html: tx(r.t) }), h('b', { html: tx(`${r.v.toLocaleString('en-GB')}${f.unit ? ' ' + f.unit : ''}`) })), h('i', h('i', { style: { width: Math.max(1.2, (r.v / hi) * 100) + '%' } })), r.s ? h('small', { html: tx(r.s) }) : null))); },
  plot(f) {
    const W = 360, H = 236, L = 44, B = 40, T = 12, R = 12, X = (v) => lerp(L, W - R, (v - f.x.lo) / (f.x.hi - f.x.lo)), Y = (v) => lerp(H - B, T, (v - f.y.lo) / (f.y.hi - f.y.lo)), ticks = ({ lo, hi }) => { const d = (hi - lo) / 5, p = 10 ** Math.floor(Math.log10(d)), s = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= d), out = []; for (let v = Math.ceil(lo / s) * s; v <= hi + 1e-9; v += s) out.push(+v.toFixed(6)); return out; };
    const g = S('svg', { viewBox: `0 0 ${W} ${H}`, class: 'pl', role: 'img', 'aria-label': `${f.y.t} against ${f.x.t}` });
    f.bands.forEach((b) => { const [a, c] = b.ax === 'x' ? [X(b.a), X(b.b)] : [Y(b.b), Y(b.a)]; g.append(S('rect', b.ax === 'x' ? { x: a, y: T, width: c - a, height: H - B - T, class: 'bd' } : { x: L, y: a, width: W - R - L, height: c - a, class: 'bd' })); const t = S('text', b.ax === 'x' ? { x: clamp((a + c) / 2, L + 20, W - R - 18), y: crossed(f, X, Y, (a - L - 14) / (W - R - L), (c - L + 14) / (W - R - L), T) ? H - B - 6 : T + 12, 'text-anchor': 'middle', class: 'bt' } : crossed(f, X, Y, .62, 1, a) && !crossed(f, X, Y, 0, .38, a) ? { x: L + 6, y: a + 13, class: 'bt' } : { x: W - R - 4, y: a + 13, 'text-anchor': 'end', class: 'bt' }); t.textContent = b.t; g.append(t); });
    ticks(f.x).forEach((v) => { const t = S('text', { x: X(v), y: H - B + 16, 'text-anchor': 'middle' }); t.textContent = v.toLocaleString('en-GB'); g.append(S('path', { d: `M${X(v)} ${T}V${H - B}`, class: 'gr' }), t); }); ticks(f.y).forEach((v) => { const t = S('text', { x: L - 6, y: Y(v) + 4.5, 'text-anchor': 'end' }); t.textContent = v.toLocaleString('en-GB'); g.append(S('path', { d: `M${L} ${Y(v)}H${W - R}`, class: 'gr' }), t); });
    const xt = S('text', { x: (L + W - R) / 2, y: H - 5, 'text-anchor': 'middle', class: 'ax' }); xt.innerHTML = svgChem(f.x.t); g.append(xt);
    f.lines.forEach((q) => g.append(S('path', { d: smooth(q.p.map(([x, y]) => [X(x), Y(y)])), fill: 'none', stroke: COL[q.c] || q.c, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-dasharray': q.dash ? '2 7' : null })));
    const taken = f.marks.map((m) => [X(m.x) - 6, Y(m.y) - 6, X(m.x) + 6, Y(m.y) + 6]);
    f.marks.forEach((m) => { const x = X(m.x), y = Y(m.y), w = m.t.length * 7.4, side = x > W * .62 ? [-9, 9] : [9, -9], [, dx, dy, box] = side.flatMap((dx, i) => [-7, 16].map((dy, j) => { const l = dx > 0 ? x + dx : x + dx - w, box = [l, y + dy - 11, l + w, y + dy + 3]; return [spots(f, X, Y, box) + 9 * taken.filter((t) => t[0] < box[2] && t[2] > box[0] && t[1] < box[3] && t[3] > box[1]).length + (l < L + 2 || l + w > W - 2 ? 40 : 0) + (box[1] < T - 4 || box[3] > H - B ? 12 : 0) + i * .6 + j * .3, dx, dy, box]; })).sort((p, q) => p[0] - q[0])[0];
      taken.push(box); const t = S('text', { x: x + dx, y: y + dy, 'text-anchor': dx < 0 ? 'end' : 'start', class: 'mk' }); t.innerHTML = svgChem(m.t); g.append(S('circle', { cx: x, cy: y, r: 5, fill: 'var(--ink)', stroke: 'var(--fig)', 'stroke-width': 2 }), t); });
    const named = f.lines.filter((q) => q.t); return h('div', h('p.sc-u', { html: tx(f.y.t) }), g, named.length ? h('div.legend', named.map((q) => h('span', h('i.ln' + (q.dash ? '.ds' : ''), { style: { '--k': COL[q.c] || q.c } }), h('span', { html: tx(q.t) })))) : null);
  },
  balance(f, o) { const t = { left: 1, right: -1, level: 0 }[f.tilt] ?? 0, a = 26 + t * 13, b = 26 - t * 13, side = (L) => h('div.pan', L.map((x) => h('div', dish(x.pics, o), h('p', words(x))))); return h('div.bal', S('svg', { viewBox: '0 0 360 62', 'aria-hidden': 'true' }, S('path', { d: `M90 ${a}L270 ${b}`, stroke: 'var(--ct)', 'stroke-width': 5, 'stroke-linecap': 'round' }), S('path', { d: 'M180 26L162 60H198Z', fill: 'var(--ct)' }), S('path', { d: `M90 ${a}V62M270 ${b}V62`, stroke: 'var(--ct)', 'stroke-width': 2 })), h('div.pans', { style: { '--l': (t > 0 ? 20 : 0) + 'px', '--r': (t < 0 ? 20 : 0) + 'px' } }, side(f.left), side(f.right))); },
  tree(f, o) { const ul = (K) => h('ul', K.map((k) => h('li', k.edge ? h('em', { html: tx(k.edge) }) : null, h('div' + (k.kids.length ? '.ask' : '.end'), dish(k.pics, o), h('p', words(k))), k.kids.length ? ul(k.kids) : null))); return h('div.tree', ul(f.root)); },
};
const svgChem = (s) => chem(esc(s)).replace(/<sub>(.*?)<\/sub>/g, '<tspan dy="3" font-size="10">$1</tspan><tspan dy="-3">\u200b</tspan>').replace(/<sup>(.*?)<\/sup>/g, '<tspan dy="-5" font-size="10">$1</tspan><tspan dy="5">\u200b</tspan>').replace(/<\/?(?!tspan)[a-z]+[^>]*>/g, '');
/** A curve through points that never overshoots them. */
function smooth(P) {
  const n = P.length; if (n < 3) return 'M' + P.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L'); const d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0] || 1e-6)); m.push(d[0]); for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])); m.push(d[n - 2]);
  let s = `M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`; for (let i = 0; i < n - 1; i++) { const k = (P[i + 1][0] - P[i][0]) / 3; s += `C${(P[i][0] + k).toFixed(1)} ${(P[i][1] + m[i] * k).toFixed(1)} ${(P[i + 1][0] - k).toFixed(1)} ${(P[i + 1][1] - m[i + 1] * k).toFixed(1)} ${P[i + 1][0].toFixed(1)} ${P[i + 1][1].toFixed(1)}`; } return s;
}
export function figure(node, o = {}) { const f = node.fig; return h('figure.fig.f-' + f.kind, DRAW[f.kind](f, o), node.caption ? h('figcaption', { html: tx(node.caption) }) : null); }

/** A worked example. The steps come one at a time, so that the reader can try each first. */
export function example(n) {
  let i = 0; const list = h('ol.ex-steps'), more = h('button.btn.sm.go', { type: 'button', onclick: () => next() }), all = h('button.btn.sm.line', { type: 'button', onclick: () => { while (i < n.steps.length) next(true); } }, 'Show all'), bar = h('div.row', more, n.steps.length > 2 ? all : null);
  const label = () => { more.textContent = i === 0 ? 'Show the first step' : i === n.steps.length - 1 ? 'Show the answer' : 'Next step'; };
  const next = (quiet) => { const s = n.steps[i++]; if (!s) return; const last = i === n.steps.length, li = h('li' + (last ? '.last' : ''), { html: markdown(s.text, molNames), tabIndex: -1 }); list.append(li); if (last) bar.remove(); else label(); if (!quiet) li.focus({ preventScroll: true }); };
  label(); return h('section.ex', { 'aria-label': 'Worked example' }, h('h4', icon('pen', 21), h('span', { html: tx(n.title || 'Work it out') })), h('div', { html: markdown(n.text, molNames) }), list, bar);
}
/** A true story, told in parts that open one after another. */
export function realCase(n) {
  const parts = n.steps.map((s, i) => { const body = h('div.st-b', { hidden: true, html: markdown(s.text, molNames) }), b = h('button', { type: 'button', 'aria-expanded': 'false', onclick: () => { const on = body.hidden; body.hidden = !on; b.setAttribute('aria-expanded', String(on)); } }, h('span', { html: tx(s.h) }), icon('plus', 20)); return h('div.st', b, body); });
  return h('section.tale', { 'aria-label': 'A true story' }, h('p.tale-k', 'True story'), h('h3', { html: tx(n.title) }), h('div', { html: markdown(n.text, molNames) }), parts, n.source.length ? h('p.src', 'Source: ', n.source.map(([t, u], i) => [i ? '; ' : '', u ? h('a', { href: u, target: '_blank', rel: 'noopener' }, t) : t])) : null);
}
