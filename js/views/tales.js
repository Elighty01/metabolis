// Two lists that lead into the lessons: every true story, and every example that is solved step by step.
import { h, icon, chem, esc, fill } from '../lib/dom.js';
import { index } from '../lib/content.js';
import { store } from '../lib/store.js';

function list({ title, lead, hint, of, part }) {
  const all = index.lessons.flatMap((l) => of(l).map((t) => [t, l])), box = h('div'), f = h('input.field', { type: 'search', placeholder: hint, 'aria-label': hint, oninput: () => draw() });
  const draw = () => { const q = f.value.trim().toLowerCase(), L = all.filter(([t, l]) => !q || `${t} ${l.title} ${l.m.title}`.toLowerCase().includes(q)); fill(box, L.length ? index.courses.map((c) => { const X = L.filter(([, l]) => l.m.course === c); return X.length ? h('section', { 'data-c': c.color }, h('h2', { style: { margin: '28px 0 4px', color: 'var(--ct)' } }, c.title), h('div.talelist', X.map(([t, l]) => h('a' + (store.s.lessons[l.key] ? '.read' : ''), { href: `#l-${l.m.id}-${l.n}-${part}` }, h('b', { html: chem(esc(t)) }), h('span', { html: chem(esc(l.title)) }))))) : null; }) : h('p.muted', { style: { margin: '22px 0' } }, 'Nothing like that here.')); }; draw();
  return { el: h('div', h('header.top', h('a.ib.plain', { href: '#lab', 'aria-label': 'Back' }, icon('back')), h('h1', title)), h('div.wrap', { style: { 'padding-bottom': '30px' } }, h('p.muted', { style: { margin: '4px 0 14px', 'max-width': '62ch' } }, lead(all.length)), f, box)), title, tab: 'lab' };
}
export const storiesView = () => list({ title: 'True stories', part: 'story', hint: 'Search the stories', of: (l) => (l.story ? [l.story] : []), lead: (n) => `${n} stories of real patients, mistakes and discoveries. Each one sits in the lesson that explains it, with a link to where it comes from.` });
export const workedView = () => list({ title: 'Worked examples', part: 'worked', hint: 'Search the examples', of: (l) => l.worked || [], lead: (n) => `${n} problems. Each opens one step at a time, so that you can try the next step before you see it.` });
