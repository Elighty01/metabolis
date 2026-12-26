// The meaning of difficult words: a small note beside the word in a lesson, and a page with all of them.
import { h, icon, chem, esc, fill, clamp } from '../lib/dom.js';
import { words } from '../lib/content.js';
let note = null; const shut = () => { note?.remove(); note = null; removeEventListener('scroll', shut); document.removeEventListener('pointerdown', away, true); }, away = (e) => { if (note && !note.contains(e.target)) shut(); };
export async function explainWord(btn) {
  shut(); const W = await words(), w = W[btn.dataset.word]; if (!w || !btn.isConnected) return; const r = btn.getBoundingClientRect(), wd = Math.min(330, innerWidth - 24);
  note = h('div.gloss', { role: 'status', style: { width: wd + 'px', left: clamp(r.left + r.width / 2 - wd / 2, 12, innerWidth - wd - 12) + 'px' } }, h('b', { html: chem(esc(w[0])) }), h('p', { html: chem(esc(w[1])) })); document.body.append(note);
  const up = r.bottom + note.offsetHeight + 14 > innerHeight; note.style.top = (up ? r.top - note.offsetHeight - 8 : r.bottom + 8) + 'px'; setTimeout(() => { addEventListener('scroll', shut, { passive: true }); document.addEventListener('pointerdown', away, true); }, 60);
}
export async function wordsView() {
  const W = Object.values(await words()).sort((a, b) => a[0].localeCompare(b[0])), list = h('dl.words'), inp = h('input.field', { type: 'search', placeholder: `Search ${W.length} words`, 'aria-label': 'Search the words', oninput: () => draw() });
  const draw = () => { const q = inp.value.trim().toLowerCase(), L = W.filter((w) => !q || w[0].toLowerCase().includes(q) || w[1].toLowerCase().includes(q)); fill(list, L.length ? L.map((w) => h('div', h('dt', { html: chem(esc(w[0])) }), h('dd', { html: chem(esc(w[1])) }))) : h('p.muted', 'No word like that here.')); }; draw();
  return { el: h('div', h('header.top', h('a.ib.plain', { href: '#lab', 'aria-label': 'Back' }, icon('back')), h('h1', 'Words')), h('div.wrap.narrow', h('p.muted', { style: { margin: '4px 0 14px' } }, 'The language of biochemistry in everyday words. In a lesson, tap any word with a dotted line.'), inp, list)), title: 'Words', tab: 'lab' };
}
