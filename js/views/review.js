// Spaced repetition. Cards come from missed questions, from the pathways and from the molecules of finished lessons.
import { h, icon, chem, shuffle, plural, fill } from '../lib/dom.js';
import { index, molecules, pathways, moduleQuestions, pathwayQuestions, molNames } from '../lib/content.js';
import { draw2d, formula } from '../lib/draw2d.js';
import { store } from '../lib/store.js';
import { sfx } from '../lib/sfx.js';
import { XP } from '../config.js';
import { questionCard } from './question.js';
import { Stage, webgl } from '../three/engine.js';

const NEW = 8, MAX = 20;
/** Cards that finished lessons have unlocked but that were never shown. */
export function fresh() {
  const out = []; for (const l of index.lessons) { if (!store.s.lessons[l.key]) continue; for (const p of index.paths?.[l.key] || []) for (let i = 1; i <= p[1]; i++) out.push(`k:${p[0]}:${i}`); for (const id in index.mols) if (index.mols[id][0] === l.key) out.push('m:' + id); }
  return [...new Set(out)].filter((i) => !store.s.srs[i]);
}
export async function reviewView() {
  const [M, P] = await Promise.all([molecules(), pathways()]), due = store.due(Object.keys(store.s.srs)).sort((a, b) => store.s.srs[a].due - store.s.srs[b].due).slice(0, MAX), add = shuffle(fresh()).slice(0, NEW), Q = [...due, ...add], total = Q.length;
  const el = h('div'), box = h('div.wrap.narrow'); let stage, done = 0, good = 0; const host = h('div.rstage', { 'data-c': 'magenta', hidden: true });
  if (!Q.length) { const next = Math.min(...Object.values(store.s.srs).map((c) => c.due)), any = Object.keys(store.s.lessons).length; el.append(h('div.wrap.narrow', { style: { padding: '40px 18px' } }, h('h1', any ? 'All caught up' : 'Nothing to review yet'), h('p.muted', { style: { margin: '12px 0 20px' } }, any ? `Your next card is due ${when(next)}. Spacing is the point: reviewing early does not help much.` : 'Finish a lesson and its pathways and molecules turn into cards. They come back just before you would forget them.'), h('a.btn.go.big', { href: any ? '#home' : '#l-water-1' }, any ? 'Learn something new' : 'Start the first lesson'), any ? h('a.btn.big', { href: '#weak', style: { 'margin-left': '10px' } }, icon('bolt', 20), 'Weak spots') : null)); return { el, title: 'Review', tab: 'review' }; }
  const bar = h('i', { style: { width: '0%' } }); el.append(h('div.wrap.narrow', { style: { 'padding-top': '18px' } }, h('div.row', h('h1.grow', 'Review'), h('span.muted', `${plural(due.length, 'card')} due${add.length ? `, ${add.length} new` : ''}`)), h('div.meter', { style: { margin: '12px 0' } }, bar)), host, box);
  const findQ = async (id) => { if (id.startsWith('p:')) return (await pathwayQuestions(Math.random, [id.split(':')[1]])).find((q) => q.id === id); const mod = index.qs?.[id]; return mod && (await moduleQuestions(mod)).find((q) => q.id === id); };
  const grade = (id, g) => { const first = !store.s.srs[id]; store.card(id, g); g > 1 && good++; g ? sfx.ok() : sfx.tap(); if (g === 0 && Q.filter((x) => x === id).length < 2) Q.push(id); else done++; if (g || first) store.award(XP.card, 'card'); next(); };
  const gain = (id, g) => { const c = store.s.srs[id] || { iv: 0, e: 2.3 }, d = g === 0 ? 0 : c.iv ? c.iv * (g === 1 ? 1.3 : g === 2 ? c.e : c.e * 1.4) : [0, 1, 2, 4][g]; return !d ? '10 min' : d < 30 ? plural(Math.round(d), 'day') : plural(Math.round(d / 30), 'month'); };
  const marks = (id, from = 0) => h('div.grades', [['Again', 0], ['Hard', 1], ['Good', 2], ['Easy', 3]].slice(from).map(([t, g]) => h('button.btn' + (g === 2 ? '.go' : ''), { type: 'button', onclick: () => grade(id, g) }, t, h('small', gain(id, g)))));
  const flip = (id, front, back) => { const b = h('button.btn.go.big.full', { type: 'button', onclick: () => { b.replaceWith(h('div', back, h('p.muted.small', { style: { margin: '16px 0 8px' } }, 'How well did you know it?'), marks(id))); sfx.tap(); } }, 'Show the answer'); fill(box, h('div.flip', front, b)); };
  async function next() {
    bar.style.width = (done / total) * 100 + '%'; const id = Q.shift(); if (!id) return end(); scrollTo({ top: 0 }); const [t, ...r] = id.split(':'); host.hidden = t !== 'm' || !stage;
    if (t === 'm') { const m = M.get(r[0]); if (!m) return next(); if (stage) stage.show('viewer', m.id); return flip(id, [h('h2', 'What is this?'), stage ? h('p.muted', 'Turn it. Red is oxygen, blue nitrogen, orange phosphorus, yellow sulphur.') : h('div.sk', { html: draw2d(m, { title: false }) })], [h('h2', m.n), h('p.muted', { html: formula(m.f) }), h('p', { html: chem(m.w) }), stage ? h('div.sk', { html: draw2d(m) }) : null, h('a', { href: '#mol-' + m.id }, 'Open in the library')]); }
    if (t === 'k') { const p = P[r[0]], s = p?.steps[+r[1] - 1]; if (!s) return next(); const side = (x) => h('div', M.get(x) ? h('div.sk', { html: draw2d(M.get(x), { title: false }) }) : null, h('b', { html: chem(molNames[x] || x) })), d = s[3]; return flip(id, [h('p.muted', p.title), h('h2', 'Which enzyme does this?'), h('div.step2', side(s[0]), icon('next', 30), side(s[2]))], [h('h2', s[1]), h('div', [d.note, d.in && `**Uses** ${d.in}`, d.up && `**Faster with** ${d.up}`, d.down && `**Slower with** ${d.down}`, d.dis && `**When it fails** ${d.dis}`].filter(Boolean).map((x) => h('p', { html: chem(x).replace(/\*\*(.+?)\*\*/, '<b>$1</b>') }))), h('a', { href: `#path-${r[0]}-${r[1]}` }, 'See it in 3D')]); }
    const q = await findQ(id.slice(2)); if (!q) { delete store.s.srs[id]; done++; return next(); }
    fill(box, h('div.flip', h('p.muted', { style: { margin: '0 0 -10px' } }, 'You missed this one before'), questionCard(q, { record: false, onDone: (ok) => setTimeout(() => box.firstChild.append(ok ? h('div', h('p.muted.small', { style: { margin: '6px 0 8px' } }, 'How sure were you?'), marks(id, 1)) : h('button.btn.go.full', { type: 'button', onclick: () => grade(id, 0) }, 'Next card')), 50) })));
  }
  function end() { bar.style.width = '100%'; host.hidden = true; sfx.win(); const n = Math.min(...Object.values(store.s.srs).map((c) => c.due)); fill(box, h('div', { style: { padding: '30px 0' } }, h('h2', 'Done for now'), h('p', { style: { margin: '10px 0 20px' } }, `${plural(total, 'card')} reviewed, ${good} of them well. The next one is due ${when(n)}.`), h('div.row', h('a.btn.go', { href: '#home' }, 'Carry on learning'), h('a.btn', { href: '#know' }, 'What you know'), fresh().length ? h('button.btn', { type: 'button', onclick: () => { location.hash = 'home'; setTimeout(() => { location.hash = 'review'; }, 60); } }, 'More new cards') : null))); }
  return { el, title: 'Review', tab: 'review', mount() { if (webgl() && !store.s.settings.flat && Q.some((i) => i.startsWith('m:'))) { host.hidden = false; stage = new Stage(host); } next(); }, destroy() { stage?.release(); } };
}
const when = (t) => { const d = (t - Date.now()) / 36e5; return !Number.isFinite(d) || d <= 0 ? 'now' : d < 1 ? `in ${Math.max(1, Math.round(d * 60))} minutes` : d < 24 ? `in ${Math.round(d)} hours` : `in ${plural(Math.round(d / 24), 'day')}`; };
