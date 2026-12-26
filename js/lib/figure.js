// Reads the illustrations inside lessons. Pure functions, no DOM, so the browser and tools/validate.mjs read them the same way.
//
//   %% figure flow | Caption          things and arrows from top to bottom
//   @glucose Glucose | free to leave       a picture, its name, a remark
//   -> Hexokinase | ATP in, ADP out        an arrow (=> one way, <-> both ways, -x blocked)
//   # Cytosol                              what follows happens in this place
//   || Inner membrane | text               a wall that has to be crossed
//   %% end
//   compare   "@pic Title | remark", then "- fact" lines; two to four columns
//   strip     "@pic Title | sentence"; a story in numbered pictures
//   cycle     nodes and arrows as in flow, drawn in a ring; "center: text"
//   scale     "0 14 pH" (from, to, unit), "7.4 Blood", "zone 7.35 7.45 Normal", "log"
//   bars      "unit: g", "Label = 12 | remark"
//   plot      "x: Label 0 14", "y: Label 0 100", "line blue Name: 0,0 5,40", "dash red Name: ..", "mark 3.6,50 P50", "band x 4 5 Tissues"
//   balance   "left: @pic Name | remark", "right: ..", "tilt: left|right|level"
//   tree      a question per line, answers indented by two spaces: "Yes: next question"
const PIC = /^@([\w+-]+)\s*(.*)$/, two = (s) => { const i = s.indexOf(' | '); return i < 0 ? [s.trim(), ''] : [s.slice(0, i).trim(), s.slice(i + 3).trim()]; };
export const KINDS = ['flow', 'compare', 'strip', 'cycle', 'scale', 'bars', 'plot', 'balance', 'tree'];
const node = (l) => { const m = PIC.exec(l), [t, s] = two(m ? m[2] : l); return { pics: m ? m[1].split('+') : [], t, s }; };

export function parseFigure(kind, body, fail = () => {}) {
  const L = body.split('\n').filter((l) => l.trim()), f = { kind }, n = (x) => { const v = parseFloat(x); if (!Number.isFinite(v)) fail(`not a number: ${x}`); return v; };
  if (!KINDS.includes(kind)) { fail(`no figure called ${kind}`); return f; }
  if (kind === 'flow' || kind === 'cycle') {
    f.items = []; for (const raw of L) { const l = raw.trim(); let m;
      if ((m = /^center:\s*(.*)$/.exec(l))) f.center = m[1]; else if ((m = /^(->|=>|<->|-x)\s*(.*)$/.exec(l))) { const [t, s] = two(m[2]); f.items.push({ k: 'arrow', way: m[1], t, s }); }
      else if ((m = /^#\s+(.*)$/.exec(l))) f.items.push({ k: 'zone', t: m[1] }); else if ((m = /^\|\|\s*(.*)$/.exec(l))) { const [t, s] = two(m[1]); f.items.push({ k: 'wall', t, s }); } else f.items.push({ k: 'node', ...node(l) }); }
    const q = f.items.filter((x) => x.k === 'node').length; if (q < 2) fail('needs at least two things'); if (kind === 'cycle' && (q > 6 || f.items.filter((x) => x.k === 'arrow').length !== q)) fail('a cycle takes up to six things, with an arrow after each');
  } else if (kind === 'compare' || kind === 'strip') { f.cards = []; for (const raw of L) { const l = raw.trim(); if (/^- /.test(l) && f.cards.length) f.cards[f.cards.length - 1].list.push(l.slice(2)); else f.cards.push({ ...node(l), list: [] }); } if (f.cards.length < 2) fail('needs at least two pictures'); }
  else if (kind === 'scale') { f.marks = []; f.zones = []; for (const raw of L) { const l = raw.trim(); let m; if (l === 'log') f.log = true; else if ((m = /^zone\s+(\S+)\s+(\S+)\s+(.*)$/.exec(l))) f.zones.push({ a: n(m[1]), b: n(m[2]), t: m[3] }); else if (f.lo == null && (m = /^(\S+)\s+(\S+)\s*(.*)$/.exec(l))) { f.lo = n(m[1]); f.hi = n(m[2]); f.unit = m[3]; } else if ((m = /^(\S+)\s+(.*)$/.exec(l))) { const [t, s] = two(m[2]); f.marks.push({ v: n(m[1]), t, s }); } } for (const m of f.marks) if (m.v < Math.min(f.lo, f.hi) || m.v > Math.max(f.lo, f.hi)) fail(`${m.v} is off the scale`); if (f.log && f.lo <= 0) fail('a log scale cannot start at 0'); }
  else if (kind === 'bars') { f.rows = []; f.unit = ''; for (const raw of L) { const l = raw.trim(); let m; if ((m = /^unit:\s*(.*)$/.exec(l))) f.unit = m[1]; else if ((m = /^(.*?)\s=\s(.*)$/.exec(l))) { const [v, s] = two(m[2]); f.rows.push({ t: m[1], v: n(v), s }); } else fail(`cannot read "${l}"`); } if (f.rows.length < 2) fail('needs at least two bars'); }
  else if (kind === 'plot') { f.lines = []; f.marks = []; f.bands = []; for (const raw of L) { const l = raw.trim(); let m; if ((m = /^([xy]):\s*(.*?)\s+(\S+)\s+(\S+)$/.exec(l))) f[m[1]] = { t: m[2], lo: n(m[3]), hi: n(m[4]) }; else if ((m = /^(line|dash)\s+(\w+)\s+(.*?):\s*((?:-?[\d.]+,-?[\d.]+\s*)+)$/.exec(l))) f.lines.push({ dash: m[1] === 'dash', c: m[2], t: m[3].trim(), p: m[4].trim().split(/\s+/).map((q) => q.split(',').map(n)) }); else if ((m = /^mark\s+(\S+?),(\S+)\s+(.*)$/.exec(l))) f.marks.push({ x: n(m[1]), y: n(m[2]), t: m[3] }); else if ((m = /^band\s+([xy])\s+(\S+)\s+(\S+)\s+(.*)$/.exec(l))) f.bands.push({ ax: m[1], a: n(m[2]), b: n(m[3]), t: m[4] }); else fail(`cannot read "${l}"`); } if (!f.x || !f.y || !f.lines.length) fail('a plot needs x, y and a line'); else for (const q of f.lines) for (const [x, y] of q.p) if (x < f.x.lo - 1e-9 || x > f.x.hi + 1e-9 || y < f.y.lo - 1e-9 || y > f.y.hi + 1e-9) fail(`point ${x},${y} is outside the plot`); }
  else if (kind === 'balance') { f.left = []; f.right = []; f.tilt = 'level'; for (const raw of L) { const m = /^(left|right|tilt):\s*(.*)$/.exec(raw.trim()); if (!m) { fail(`cannot read "${raw.trim()}"`); continue; } if (m[1] === 'tilt') f.tilt = m[2]; else f[m[1]].push(node(m[2])); } if (!f.left.length || !f.right.length) fail('a balance needs something on both sides'); }
  else if (kind === 'tree') { const root = { kids: [] }, stack = [[-1, root]]; for (const raw of L) { const d = raw.search(/\S/), l = raw.trim(), m = d ? /^([^:]{1,34}):\s+(.*)$/.exec(l) : null, it = { edge: m ? m[1] : '', ...node(m ? m[2] : l), kids: [] }; while (stack.length > 1 && stack[stack.length - 1][0] >= d) stack.pop(); stack[stack.length - 1][1].kids.push(it); stack.push([d, it]); } f.root = root.kids; if (!f.root.length) fail('an empty tree'); }
  return f;
}
/** Every picture a figure asks for. */
export const figurePics = (f) => [...(f.items || []), ...(f.cards || []), ...(f.left || []), ...(f.right || []), ...(function walk(k) { return (k || []).flatMap((x) => [x, ...walk(x.kids)]); })(f.root)].flatMap((x) => x.pics || []);
