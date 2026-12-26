// The body explorer: switch layers, peel them away, slice, search, and tap any part to learn what it does.
import { h, icon, fill, sheet, chem, toast } from '../lib/dom.js';
import { anatomy, lessonMeta } from '../lib/content.js';
import { store } from '../lib/store.js';
import { sfx } from '../lib/sfx.js';
import { Stage, webgl } from '../three/engine.js';

/** What the course knows about a part: its tissue's job, anything special about the part, and lessons to go on with. */
export function about(K, p) {
  const [group, job, L] = K.groups[p.group] || ['', '', []], own = K.parts.filter(([r]) => new RegExp(r, 'i').test(p.name)), list = [...new Set([...own.flatMap((x) => x[2] || []), ...L])].slice(0, 4);
  return { group, job, own: own.map((x) => x[1]), lessons: list.map(lessonMeta).filter(Boolean) };
}
export const lessonLinks = (list) => h('div.golinks', list.map((l) => h('a', { href: `#l-${l.m.id}-${l.n}`, 'data-c': l.m.course.color }, h('i'), h('span.grow', { html: chem(l.title) }), icon('next', 17))));

export async function bodyView([start]) {
  const flat = store.s.settings.flat || !webgl(), K = await anatomy(), host = h('div.atlas-stage'), panel = h('div.atlas-panel'), el = h('div.atlas', host, h('div.atlas-top', h('a.ib', { href: '#home', 'aria-label': 'Back to the courses' }, icon('back')), h('h1', 'The body'), flat ? null : h('button.ib', { type: 'button', 'aria-label': 'Find a part', onclick: () => find() }, icon('search')), flat ? null : h('button.ib', { type: 'button', 'aria-label': 'Start again', onclick: () => { act?.reset(); tools(); } }, icon('rotate'))), panel);
  let stage = null, act = null, V = {}, nice = (x) => x, tool = 'peel', dir = 'front', view = 'organs', dead = false, D = null;
  if (flat) { fill(panel, h('h2', 'This page needs 3D'), h('p', 'Turn 3D on under Me, or open the course on a device that can show it. Every organ is also explained in the lessons.')); host.append(h('img.flat', { src: 'assets/img/home.webp', alt: 'A human figure with its organs' })); return { el, title: 'The body', tab: 'home', full: true }; }
  const chips = () => h('div.railbar', { role: 'group', 'aria-label': 'Layers' }, Object.entries(V).map(([k, v]) => h('button.chipb', { type: 'button', 'aria-pressed': String(k === view), onclick: () => { view = k; sfx.tap(); act.slice(); act.set({ view: k }); tools(); } }, v.label)));
  function tools() {
    const range = h('input', { type: 'range', min: 0, max: 100, value: tool === 'peel' ? Math.round((act?.state().peel || 0) * 100) : 0, 'aria-label': tool === 'peel' ? 'Peel layers away' : 'Move the cut', oninput: () => { const x = range.value / 100; tool === 'peel' ? act.set({ peel: x }) : act.slice(dir, x); } });
    const set = (t) => { tool = t; sfx.tap(); act.slice(); act.set({ peel: 0 }); tools(); if (t === 'slice') { range.value = 45; act.slice(dir, .45); panel.querySelector('input[type=range]').value = 45; } };
    fill(panel, chips(), h('div.atlas-tool', h('div.seg', { role: 'group', 'aria-label': 'Tool' }, [['peel', 'Peel'], ['slice', 'Slice']].map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(k === tool), onclick: () => set(k) }, t))), tool === 'slice' ? h('div.seg', { role: 'group', 'aria-label': 'Direction of the cut' }, [['front', 'Front'], ['side', 'Side'], ['top', 'Top']].map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(k === dir), onclick: () => { dir = k; sfx.tap(); act.slice(dir, .45); tools(); panel.querySelector('input[type=range]').value = 45; } }, t))) : null), range, h('p.small', tool === 'peel' ? 'Slide to take the outside away. Tap any part to learn about it.' : 'Slide to move the cut through the body. Tap any part to learn about it.'));
    inset();
  }
  const inset = () => { if (stage && innerWidth < 900) stage.setInset(panel.offsetHeight - 14); };
  function card(p, far) {
    if (!p) { act.select(null); return tools(); } sfx.tap(); act.select(p, far); const A = about(K, p), name = nice(p.name), same = name.toLowerCase().startsWith(A.group.toLowerCase());
    fill(panel, h('div.atlas-card', h('div.row', h('div.grow', h('h2', name), same ? null : h('p.kind', A.group)), h('button.ib.plain', { type: 'button', 'aria-label': 'Close', onclick: () => card(null) }, icon('close'))), h('div.atlas-text', A.own.map((t) => h('p', { html: chem(t) })), h('p', { html: chem(A.job) }), lessonLinks(A.lessons)), h('div.row.acts', h('button.btn.sm', { type: 'button', onclick: () => { act.alone(); } }, 'Only this'), h('button.btn.sm', { type: 'button', onclick: () => { const undo = act.hide(); tools(); if (undo) { const b = h('button.btn.sm', { type: 'button', onclick: () => { undo(); b.remove(); } }, `Bring back: ${name}`); panel.append(b); inset(); } } }, 'Hide it'))));
    inset();
  }
  async function find() {
    const list = Object.entries(D.layers).flatMap(([layer, L]) => L.map(([n, g], i) => ({ layer, i, n: nice(n), k: D.groups[g] }))), box = h('div.found'), inp = h('input.field', { type: 'search', placeholder: 'For example liver, biceps, portal vein', 'aria-label': 'Find a part', oninput: () => draw() });
    const draw = () => { const q = inp.value.trim().toLowerCase(), hit = q.length < 2 ? [] : list.filter((x) => q.split(/\s+/).every((w) => (x.n + ' ' + (K.groups[x.k]?.[0] || '')).toLowerCase().includes(w))).sort((a, b) => a.n.toLowerCase().indexOf(q[0]) * 0 + a.n.length - b.n.length).slice(0, 40); fill(box, q.length < 2 ? h('p.muted', `${list.length} parts, from the brain to the little toe.`) : hit.length ? hit.map((x) => h('button', { type: 'button', onclick: async () => { S.close(); if (stage?.act !== act) return; stage.busy.hidden = false; try { const L = await act.B.need(x.layer), want = Object.keys(V).find((k) => k === x.layer) || view; stage.busy.hidden = true; if (!V[view].solid.includes(x.layer)) { view = V[x.layer] ? x.layer : 'all'; await act.set({ view }); } card(L.parts[x.i], true); } catch { stage.busy.hidden = true; toast('That part did not load. Check your connection.'); } } }, h('span.grow', x.n), h('small', K.groups[x.k]?.[0]))) : h('p.muted', 'Nothing by that name. Try a shorter word.')); };
    draw(); const S = sheet(h('div', h('h2', 'Find a part'), inp, box), { label: 'Find a part' }); setTimeout(() => inp.focus(), 60);
  }
  return { el, title: 'The body', tab: 'home', full: true, mount() {
    stage = new Stage(host, { padTop: 56, poster: 'assets/img/home.webp', centre: () => (innerWidth >= 900 ? .36 : .5) }); (async () => { const m = await import('../three/scenes-body.js'); V = m.VIEWS; nice = m.nice; const a = await stage.show('atlas'); if (dead || !a) return; act = a; D = a.B.D; act.onpart = (p) => card(p); tools(); if (start && V[start]) { view = start; act.set({ view }); tools(); } })();
    addEventListener('resize', inset);
  }, destroy() { dead = true; removeEventListener('resize', inset); stage?.release(); } };
}
