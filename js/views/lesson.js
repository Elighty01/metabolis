// The lesson: text on one side, a live 3D stage on the other that follows the reader.
import { h, icon, $$, toast, chem, clamp, fill } from '../lib/dom.js';
import { markdown, plain } from '../lib/md.js';
import { lesson, lessonMeta, pathways, molecules, molNames } from '../lib/content.js';
import { store } from '../lib/store.js';
import { sfx } from '../lib/sfx.js';
import { read, stopReading } from '../lib/speak.js';
import { questionCard } from './question.js';
import { Stage, webgl } from '../three/engine.js';
import { widget } from './labs.js';
import { figure, example, realCase, loadSprites } from './figure.js';
import { explainWord } from './words.js';

const BOX = { clinic: ['steth', 'At the bedside'], trap: ['bolt', 'Exam trap'], memory: ['spark', 'Remember it'], key: ['check', 'Take this with you'], plain: ['bulb', 'In plain words'] };
const KNOWN = { blood: ['flow', 'polymer', 'sickle', 'block'], cell: ['whole', 'nucleus', 'rer', 'golgi', 'ser', 'mitochondria', 'lysosomes', 'peroxisomes', 'lipid', 'glycogen'] };
const split = (s) => { const i = s.indexOf(':'); return i < 0 ? [s] : [s.slice(0, i), s.slice(i + 1)]; };

/** Turns a "%% cue" name into { scene, arg, cue }. `at` remembers which scene the text is talking about. */
export function resolveCue(c, at, base) {
  if (c.startsWith('mol:')) return { scene: 'mols', arg: c.slice(4), cue: '' }; if (c.startsWith('organ:')) return { scene: 'organ', arg: c.slice(6), cue: '' }; if (/^(focus|flow):/.test(c)) return { scene: 'body', cue: c };
  if (c.startsWith('scene:')) { at.cur = split(c.slice(6)); return { scene: at.cur[0], arg: at.cur[1], cue: '' }; } if (c === 'lysosome') c = 'lysosomes';
  if (at.cur !== base && (c.startsWith('step:') || (KNOWN[at.cur[0]] && !KNOWN[at.cur[0]].includes(c)))) at.cur = base; return { scene: at.cur[0], arg: at.cur[1], cue: c };
}
export async function lessonView([mod, n, part]) {
  const key = `${mod}/${n}`, L = lessonMeta(key); if (!L) throw new Error('No such lesson'); const [doc] = await Promise.all([lesson(key), molecules(), loadSprites()]);
  const flat = store.s.settings.flat || !webgl(), art = h('article.art'), host = h('div.lstage', { 'data-c': L.m.course.color }), bar = h('i'), base = split(doc.meta.stage), marks = [];
  const back3d = h('button.btn.back3d', { type: 'button', hidden: true, onclick: () => { back3d.hidden = true; peek.hidden = true; aside = false; cur = null; follow(true); } }, icon('rotate', 18), 'Back to the lesson'), big = h('button.ib', { type: 'button', 'aria-label': 'Enlarge the model', onclick: () => { const on = host.classList.toggle('tall'); fill(big, icon(on ? 'shrink' : 'expand')); if (on) scrollTo({ top: 0 }); } }, icon('expand'));
  const voice = h('button.ib', { type: 'button', 'aria-label': 'Read aloud', onclick: () => speak() }, icon('sound')), peek = h('div.organ-pop.peek', { hidden: true });
  host.append(h('div.lbar', h('a.ib', { href: `#m-${mod}`, 'aria-label': 'Back to the module' }, icon('back')), h('span.grow'), voice, flat ? null : big), back3d, h('div.lprog', bar));
  if (flat) host.prepend(h('img', { src: `assets/img/${mod}.webp`, alt: '', style: { position: 'absolute', inset: 0, width: '100%', height: '100%', 'object-fit': 'cover' } }));
  const el = h('div.lesson', { 'data-c': L.m.course.color }, host, art, peek);
  let stage = null, cur = null, aside = false, reading = false, dead = false; const at = { cur: base };
  art.append(h('h1', L.title), h('p.sum', { html: chem(L.summary) }));
  for (const x of doc.nodes) {
    if (x.t === 'md') { const d = h('div', { html: markdown(x.text, molNames) }); art.append(...d.childNodes); }
    else if (x.t === 'cue') { const m = h('span.cue', { 'aria-hidden': 'true' }); art.append(m); marks.push({ m, ...resolveCue(x.name, at, base) }); }
    else if (x.t === 'widget') art.append(widget(x.name));
    else if (x.t === 'pathway') art.append(pathStrip(x.name, await pathways(), (id, i) => side(() => stage.show('path', id).then(() => stage?.cue('step:' + i)))));
    else if (x.t === 'box') { const [ic, t] = BOX[x.kind]; art.append(h('aside.box.' + x.kind, h('h4', icon(ic, 21), x.title || t), h('div', { html: markdown(x.text, molNames) }))); }
    else if (x.t === 'figure') art.append(figure(x, { live: !flat })); else if (x.t === 'example') art.append(example(x)); else if (x.t === 'case') art.append(realCase(x));
    else if (x.t === 'question') art.append(questionCard(x, { spot: flat ? null : spot }));
  }
  const end = h('div.row', { style: { margin: '30px 0 10px' } }), finish = h('button.btn.go.big.full', { type: 'button', onclick: () => { const first = store.lesson(key); sfx.win(); if (!first) toast('Already finished. Good revision.'); paintEnd(); } }, icon('check'), 'Finish this lesson');
  const paintEnd = () => { const nx = L.next; fill(end, ...(store.s.lessons[key] ? [nx ? h('a.btn.go.big.full', { href: nx.m === L.m ? `#l-${nx.m.id}-${nx.n}` : `#quiz-${L.m.id}` }, nx.m === L.m ? `Next: ${nx.title}` : 'Take the module quiz', icon('next')) : h('a.btn.go.big.full', { href: '#me' }, 'See your progress'), h('a.btn', { href: `#m-${mod}` }, 'All lessons in this module')] : [finish])); };
  paintEnd(); const notes = notebox(key); art.append(end, notes.el, h('div#after'));
  import('./tutor.js').then((t) => { if (!dead) art.querySelector('#after').append(t.lessonExtras(L, doc)); });

  // ---- stage
  const show = async (k) => { if (!stage || !k) return; await stage.show(k.scene, k.arg); if (k.cue && !dead && k === cur) stage.cue(k.cue); };
  const line = () => { const k = .16 + .3 * clamp(scrollY / 260, 0, 1); return innerWidth >= 980 ? innerHeight * (k + .06) : host.offsetHeight + (innerHeight - host.offsetHeight) * k; };
  function follow(force) {
    const top = scrollY, max = Math.max(1, document.documentElement.scrollHeight - innerHeight); bar.style.width = clamp((top / max) * 100, 0, 100) + '%';
    if (aside || !stage) return; const y = line(); let k = marks[0]; for (const m of marks) if (m.m.getBoundingClientRect().top < y) k = m; else break;
    if (k && (force || k !== cur)) { cur = k; show(k); }
  }
  let tick = 0; const onScroll = () => { if (!tick) tick = requestAnimationFrame(() => { tick = 0; follow(); }); };
  addEventListener('scroll', onScroll, { passive: true });
  function side(f) { if (!stage) return; aside = true; back3d.hidden = false; f(); }
  function spot(targets, cb) { if (!stage) return cb(true); aside = true; const y = host.getBoundingClientRect(); if (y.bottom < 120) host.scrollIntoView({ behavior: 'smooth' }); const run = async () => { const [s, a] = split(doc.meta.stage); await stage.show(s, a); const c = stage.act?.cues?.whole || stage.act?.cues?.overview; if (c) { stage.cueName = ''; stage.cue(stage.act.cues.whole ? 'whole' : 'overview'); } stage.clearLabels(); toast('Tap the model above'); stage.onpick = (p) => { if (!p) return; const nm = p.name || p.object?.name || ''; if (!nm) return; const ok = targets.includes(nm) || targets.some((t) => nm.startsWith(t)); stage.onpick = null; stage.flash(p.object, ok ? '#35e08a' : '#ff2a4d', 1.6); setTimeout(() => { aside = false; cur = null; cb(ok); }, 700); }; }; run(); }
  el.addEventListener('click', (e) => { const b = e.target.closest('.mol,.dish[data-mol]'), d = e.target.closest('.dish[data-cue]'), w = e.target.closest('.word'); if (b) openMol(b.dataset.mol); else if (d) openScene(d.dataset.cue); else if (w) explainWord(w); });
  /** "organ:heart#inside": a scene, its argument and a view. */
  function openScene(q) { const [a, c] = q.split('#'), [s, g] = split(a); sfx.tap(); peek.hidden = true; if (host.getBoundingClientRect().bottom < 120) host.scrollIntoView({ behavior: 'smooth' }); side(async () => { await stage.show(s, g); if (c && !dead) stage.cue(c); }); }
  async function openMol(id) { const m = (await molecules()).get(id); if (!m) return; sfx.tap(); peek.hidden = false; fill(peek, h('h2', m.n, h('button.ib.plain', { type: 'button', 'aria-label': 'Close', onclick: () => back3d.click() }, icon('close'))), h('p.small', { style: { margin: '0 0 8px' }, html: `<b>${m.f.replace(/(\d+)/g, '<sub>$1</sub>')}</b> &nbsp; ${m.mw} g/mol<br>${chem(m.w)}` }), h('a', { href: `#mol-${id}` }, h('i'), 'Open in the molecule library')); side(() => stage.show('mols', id)); }
  const onMol = (e) => openMol(e.detail); document.addEventListener('open-molecule', onMol);
  const onLab = (e) => { const c = e.detail.cue; if (stage?.act && c && (stage.act.cues?.[c] || (stage.act.focusOn && /^(flow|focus):/.test(c)))) stage.cue(c); }; document.addEventListener('lab', onLab);
  function speak() { if (reading) { stopReading(); return; } openAll(art); const B = $$('h1,.sum,h2,h3,p,li,h4,figcaption,.st > button', art).filter((e) => !e.closest('.q,.lab-w,.pw,#after,.notebox,.row,.src,.zone,.art-fig') && !(e.closest('figure') && e.tagName !== 'FIGCAPTION') && e.textContent.trim() && !(e.tagName === 'P' && e.closest('li'))), y = host.getBoundingClientRect().bottom, from = Math.max(0, B.findIndex((e) => e.getBoundingClientRect().bottom > Math.min(y, innerHeight - 80))); reading = true; fill(voice, icon('stop')); voice.setAttribute('aria-label', 'Stop reading'); read(B.slice(from).map((e) => ({ el: e, text: aloud(e) })), () => { reading = false; fill(voice, icon('sound')); voice.setAttribute('aria-label', 'Read aloud'); }); }
  return { el, title: L.title, tab: 'home', full: true, mount() { store.visit(key); if (!flat) { stage = new Stage(host, { padTop: 60, poster: `assets/img/${mod}.webp` }); if (!marks.length) marks.push({ m: art.firstChild, scene: base[0], arg: base[1], cue: '' }); follow(true); } else follow(); const at = { story: '.tale', worked: '.ex' }[part]; if (at) setTimeout(() => art.querySelector(at)?.scrollIntoView(), 120); },
    destroy() { dead = true; notes.keep(); stopReading(); removeEventListener('scroll', onScroll); document.removeEventListener('open-molecule', onMol); document.removeEventListener('lab', onLab); stage?.release(); } };
}

/** The reader's own words about a lesson. They stay on the device and are collected on the Me page. */
export function notebox(key) {
  let t = 0; const f = h('textarea.field', { rows: 3, maxLength: 4000, placeholder: 'Write it in your own words', 'aria-label': 'My notes on this lesson' }), said = h('small.muted', { role: 'status' }), size = () => { f.style.height = 'auto'; if (f.scrollHeight) f.style.height = Math.min(420, Math.max(96, f.scrollHeight + 4)) + 'px'; };
  const keep = () => { clearTimeout(t); t = 0; if (f.value !== (store.s.notes[key] || '')) { store.note(key, f.value); said.textContent = f.value.trim() ? 'Kept on this device' : ''; } }; f.value = store.s.notes[key] || ''; f.addEventListener('input', () => { size(); said.textContent = ''; clearTimeout(t); t = setTimeout(keep, 700); }); f.addEventListener('blur', keep); requestAnimationFrame(size);
  return { keep, el: h('section.notebox', h('div.row', h('h3.grow', 'My notes'), said), f) };
}

/** Show every step of the examples and every part of the story, for somebody who listens. */
function openAll(art) { $$('.ex', art).forEach((x) => { for (let b, k = 0; k < 12 && (b = x.querySelector('.row .line') || x.querySelector('.row .btn')); k++) b.click(); }); $$('.st > button[aria-expanded=false]', art).forEach((b) => b.click()); }
/** What a voice should say for a piece of the page: powers of ten in words. */
function aloud(e) { const c = e.cloneNode(true); $$('sup', c).forEach((s) => { if (/10$/.test(s.previousSibling?.textContent || '')) s.textContent = ' to the power of ' + s.textContent; }); return plain(c.textContent).replace(/\s+/g, ' ').trim(); }

/** A pathway as a list of tappable steps. */
export function pathStrip(id, P, onStep) {
  const p = P[id], nm = (x) => molNames[x] || x, box = h('div.pw', h('header', h('h3', p.title), h('p', { html: chem(`${p.place}. ${p.gain}.`) })));
  const rows = []; let open = null; p.steps.forEach(([a, e, b, d], i) => {
    const det = h('div.det', { hidden: true }, [d.note, d.in && `<b>Uses</b> ${chem(d.in)}`, d.out && `<b>Gives</b> ${chem(d.out)}`, d.up && `<b>Faster with</b> ${chem(d.up)}`, d.down && `<b>Slower with</b> ${chem(d.down)}`, d.dis && `<b>When it fails</b> ${chem(d.dis)}`].filter(Boolean).map((t, k) => h('p', { html: k ? t : chem(t) })));
    const btn = rows[i] = h('button' + (d.key === 2 ? '.rate' : d.irr ? '.irr' : ''), { type: 'button', 'aria-expanded': 'false', onclick: () => { const on = det.hidden; if (open && open !== det) { open.hidden = true; open.previousSibling.setAttribute('aria-expanded', 'false'); } det.hidden = !on; btn.setAttribute('aria-expanded', on); open = on ? det : null; if (on) { sfx.tap(); onStep?.(id, i + 1); } } }, h('span.k', i + 1), h('span', h('b', e), h('small', { html: `${chem(nm(a))} to ${chem(nm(b).replace(/^([A-Z])(?=[a-z])/, (c) => c.toLowerCase()))}${d.key === 2 ? '. <b style="display:inline;font-size:inherit">Rate-limiting</b>' : d.irr ? '. One way' : ''}` })), icon('plus', 18));
    box.append(btn, det);
  });
  /** Open step i (from 1) without moving the 3D track; 0 closes all. */
  box.step = (i) => { if (open) { open.hidden = true; open.previousSibling.setAttribute('aria-expanded', 'false'); open = null; } const b = rows[i - 1]; if (!b) return; open = b.nextSibling; open.hidden = false; b.setAttribute('aria-expanded', 'true'); };
  return box;
}
