// The Lab tab: simulators, the molecule library and the pathway explorer. Also search.
import { h, icon, chem, soft, sheet, esc, shuffle, $$, fill } from '../lib/dom.js';
import { index, molecules, molNames, pathways, pathwayQuestions, cases, lessonMeta } from '../lib/content.js';
import { draw2d, formula } from '../lib/draw2d.js';
import { store } from '../lib/store.js';
import { sfx } from '../lib/sfx.js';
import { Stage, webgl } from '../three/engine.js';
import { LABS, widget } from './labs.js';
import { pathStrip } from './lesson.js';
import { questionCard } from './question.js';

// scene, first cue, one line, colour, picture
const LAB = {
  oxygen: ['hb', 'overview', 'Change pH, heat and 2,3-BPG, and watch haemoglobin let go', 'blue', 'haemoglobin'], etc: ['chain', 'gradient', 'Add poisons to the electron chain and read the oxygen trace', 'magenta', 'mitochondria'],
  kinetics: ['enzyme', 'fit', 'Bend the curve with three kinds of inhibitor', 'blue', 'enzymes'], abg: ['organ:lungs', '', 'Endless practice patients, each with a blood gas to read', 'blue', 'g_acid'], bicarb: ['body', 'flow:bicarb', 'Set the lungs and the kidneys against each other', 'blue', 'water'],
  meal: ['body', 'flow:fed', 'Starve a body for forty days and see what feeds the brain', 'amber', 'fedfast'], ogtt: ['body', 'flow:insulin', 'Give 75 g of glucose to four different people', 'amber', 'signals'], atpcount: ['mols:glucose', '', 'Add up the ATP from sugar, fat and ketones', 'magenta', 'fatfuel'],
  buffer: ['water', 'buffer', 'Find the pH where an acid protects you', 'blue', 'water'], titration: ['mols:histidine', '', 'Watch an amino acid change its charge', 'blue', 'protein'], gel: ['blood', 'sickle', 'Read a family\'s sickle cell test', 'green', 'molmed'], liver: ['organ:liver', '', 'Turn five blood tests into a diagnosis', 'amber', 'labs'],
};
const flat = () => store.s.settings.flat || !webgl();
const split = (s) => { const i = s.indexOf(':'); return i < 0 ? [s] : [s.slice(0, i), s.slice(i + 1)]; };
const bar = (back, title, ...tools) => h('header.top', h('a.ib.plain', { href: back, 'aria-label': 'Back' }, icon('back')), h('h1', title), tools);
/** A page with a 3D stage above (phone) or beside (wide screens) its text. */
function staged({ color, img, back, tools = [] }, ...body) {
  const host = h('div.lstage', { 'data-c': color }), big = h('button.ib', { type: 'button', 'aria-label': 'Enlarge the model', onclick: () => { const on = host.classList.toggle('tall'); fill(big, icon(on ? 'shrink' : 'expand')); if (on) scrollTo({ top: 0 }); } }, icon('expand'));
  host.append(h('div.lbar', h('a.ib', { href: back, 'aria-label': 'Back' }, icon('back')), h('span.grow'), tools, flat() ? null : big)); if (flat()) host.prepend(h('img.flat', { src: `assets/img/${img}.webp`, alt: '' }));
  return { host, el: h('div.lesson', { 'data-c': color }, host, h('div.art', body)) };
}

export async function labView([id]) {
  if (id && LAB[id]) {
    const [scene, first, line, color, img] = LAB[id], [s, a] = split(scene), title = LABS.find((l) => l.id === id).title, where = index.labs?.[id] && lessonMeta(index.labs[id]); let stage;
    const p = staged({ color, img, back: '#lab' }, h('h1', title), h('p.sum', { html: chem(line) + '.' }), widget(id), where ? h('p', 'The idea behind it: ', h('a', { href: `#l-${where.m.id}-${where.n}` }, where.title), '.') : null, h('h2', 'More simulators'), h('div.labs', LABS.filter((l) => l.id !== id).slice(0, 5).map(card)));
    const on = async (e) => { if (e.detail.id !== id || !stage) return; const { scene: sc, arg, cue } = e.detail; if (sc) await stage.show(sc, arg); if (cue) stage.cue(cue); }; document.addEventListener('lab', on);
    return { el: p.el, title, tab: 'lab', full: true, mount() { if (flat()) return; stage = new Stage(p.host, { padTop: 60 }); stage.show(s, a).then(() => first && stage.cue(first)); }, destroy() { document.removeEventListener('lab', on); stage?.release(); } };
  }
  const el = h('div', h('div.band.teal', h('div.wrap', h('div.row', h('h1.grow', 'Lab'), h('button.ib', { type: 'button', 'aria-label': 'Search', onclick: search }, icon('search'))), h('p.lead.muted', 'Turn the dials yourself. Everything here runs on real equations and real structures.'), h('div.tiles.two', [['#body', 'g_body', 'Explore the body', 'Peel it, slice it, tap any part'], ['#mol', 'glycolysis', 'Molecule library', '186 molecules, each at its true shape'], ['#path', 'tca', 'Pathway explorer', 'Walk 19 pathways, enzyme by enzyme'], ['#words', 'expression', 'Words', '73 hard words in plain language'], ['#stories', 'room', 'True stories', `${index.lessons.filter((l) => l.story).length} real people and discoveries, each with its source`], ['#worked', 'enzymes', 'Worked examples', `${index.lessons.reduce((n, l) => n + (l.worked?.length || 0), 0)} problems, solved one step at a time`]].map(([u, im, t, s]) => h('a.tile', { href: u }, h('img', { src: `assets/img/${im}.webp`, alt: '' }), h('div', h('h3', t), h('p', s))))))),
    h('div.wrap', { style: { padding: '28px 18px' } }, h('h2', { style: { 'margin-bottom': '14px' } }, 'Simulators'), h('div.labs', Object.keys(LAB).map((k) => card(LABS.find((l) => l.id === k))))));
  return { el, title: 'Lab', tab: 'lab' };
}
const card = (l) => h('a.labc', { href: '#lab-' + l.id, 'data-c': LAB[l.id][3] }, h('img', { src: `assets/img/${LAB[l.id][4]}.webp`, alt: '', loading: 'lazy' }), h('div', h('h3', l.title), h('p', { html: chem(LAB[l.id][2]) })));

// ---- molecules ------------------------------------------------------------------------------------------------
const KIND = { sugar: ['Sugars and their phosphates', 'magenta'], energy: ['Energy and the TCA cycle', 'magenta'], amino: ['Amino acids', 'purple'], lipid: ['Lipids and ketones', 'orange'], nitrogen: ['Nitrogen and methyl groups', 'purple'], nucleotide: ['Bases and nucleotides', 'green'], haem: ['Haem and bile pigments', 'blue'], signal: ['Hormones and messengers', 'amber'], vitamin: ['Vitamins and cofactors', 'amber'], drug: ['Drugs and toxins', 'blue'], small: ['Small but vital', 'blue'] };
const PAIRS = [['glucose', 'galactose', 'Same atoms. One OH, on carbon 4, points the other way, and the body needs a whole pathway to turn it round.'], ['pyruvate', 'lactate', 'Two hydrogens apart. Lactate dehydrogenase moves them back and forth to recycle NAD+.'], ['nad', 'nadh', 'One hydride on the nicotinamide ring. That is what every dehydrogenase is about.'], ['acac', 'bhb', 'Two ketone bodies, two hydrogens apart. Their ratio reports how reduced the mitochondria are.'], ['folate', 'methotrexate', 'So alike that dihydrofolate reductase grips the drug a thousand times harder.'], ['phe', 'tyrosine', 'One OH. Without phenylalanine hydroxylase it is never added, and the result is phenylketonuria.'], ['cholesterol', 'cortisol', 'Every steroid hormone is a trimmed cholesterol.'], ['atp', 'amp', 'Two phosphates apart. The cell reads this ratio as its fuel gauge.'], ['hypoxanthine', 'allopurinol', 'One nitrogen changes place, and xanthine oxidase is fooled.'], ['vitk', 'warfarin', 'Warfarin blocks the enzyme that recycles vitamin K.'], ['glutamate', 'gaba', 'Lose one CO2, and the main exciting messenger becomes the main calming one.'], ['uracil', 'fu', 'Hydrogen swapped for fluorine. Thymidylate synthase takes the bait and is stuck.'], ['t4', 't3', 'One iodine fewer, and several times as active.'], ['palmitate', 'oleate', 'One double bond puts a kink in the chain. That is the difference between lard and olive oil.']];

export async function molView([id, other]) {
  const M = await molecules(); if (!id) return shelf(M); const m = M.get(id); if (!m) throw new Error('No such molecule');
  const P = await pathways(), two = other && M.get(other), pair = PAIRS.find((p) => p.includes(id) && (!other || p.includes(other))), color = KIND[m.g]?.[1] || 'blue'; let stage;
  const at = Object.entries(P).flatMap(([k, p]) => p.steps.map((s, i) => [k, p.title, i + 1, s]).filter(([, , , s]) => s[0] === id || s[2] === id)), set = (o) => stage?.act?.set?.(o);
  const tools = h('div.seg', [['stick', 'Sticks'], ['fill', 'True size'], ['groups', 'Groups']].map(([k, t], i) => h('button', { type: 'button', 'aria-pressed': String(!i), onclick: (e) => { sfx.tap(); [...tools.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); set({ style: k, only: null }); } }, t))), drawing = h('div.sk', { html: draw2d(m) });
  const { GROUPS } = await import('../three/scenes-chem.js'), groups = Object.keys(GROUPS).filter((k) => m.gr[k]);
  const body = two ? [h('h1', { html: chem(`${m.n} and ${low(two.n)}`) }), pair ? h('p.sum', { html: chem(pair[2]) }) : null, h('div.duo', [m, two].map((x) => h('a', { href: '#mol-' + x.id }, h('div.sk', { html: draw2d(x) }), h('b', { html: chem(x.n) }), h('span', { html: `${formula(x.f)}, ${x.mw} g/mol` })))), h('p', { html: chem(m.w) }), h('p', { html: chem(two.w) })]
    : [h('h1', { html: chem(m.n) }), h('p.sum', { html: `${formula(m.f)}, ${m.mw} g/mol` }), h('p', { html: chem(m.w) }), h('h2', 'How it is drawn'), drawing, groups.length ? [h('h3', 'What it can do'), h('p.muted.small', 'Tap a group to light it up. These are the parts that enzymes hold and change.'), h('div.seg.gr', groups.map((k) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: (e) => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; $$('.gr button', e.currentTarget.closest('.art')).forEach((b) => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', String(on)); drawing.innerHTML = draw2d(m, on ? { mark: m.gr[k] } : {}); set(on ? { style: 'groups', only: k } : { style: 'stick', only: null }); } }, h('i', { style: { background: GROUPS[k][1] } }), GROUPS[k][0])))] : null,
      at.length ? [h('h2', 'Where it is made and used'), h('div.steps', at.slice(0, 10).map(([k, t, n, s]) => h('a', { href: `#path-${k}-${n}` }, h('span.n', n), h('div', h('h3', s[1]), h('p', { html: `${t}: ${s[0] === id ? 'turns it into ' + chem(low(molNames[s[2]] || s[2])) : 'makes it from ' + chem(low(molNames[s[0]] || s[0]))}` })), icon('next', 20))))] : null,
      index.mols?.[id]?.length ? [h('h2', 'In the lessons'), h('div.row', index.mols[id].slice(0, 6).map((k) => { const l = lessonMeta(k); return h('a.btn.sm', { href: `#l-${l.m.id}-${l.n}` }, l.title); }))] : null, pair ? [h('h2', 'Look-alikes'), h('a.btn', { href: `#mol-${pair[0]}-${pair[1]}` }, `Compare ${low(M.get(pair[0]).n)} with ${low(M.get(pair[1]).n)}`)] : null];
  const p = staged({ color, img: 'glycolysis', back: '#mol' }, flat() ? null : tools, body);
  return { el: p.el, title: m.n, tab: 'lab', full: true, mount() { if (flat()) return; stage = new Stage(p.host, { padTop: 60 }); stage.show('viewer', two ? `${id},${other}` : id); }, destroy() { stage?.release(); } };
}
const low = (n) => (/^[A-Z][a-z]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n);
function shelf(M) {
  const box = h('div'), f = h('input.field', { type: 'search', placeholder: 'Find a molecule', 'aria-label': 'Find a molecule', oninput: () => draw() }), all = [...M.values()];
  const cardM = (m) => h('a.molc', { href: '#mol-' + m.id }, h('div.sk', { html: draw2d(m, { title: false }) }), h('span', { html: chem(soft(m.n)) }));
  const draw = () => { const q = f.value.trim().toLowerCase(); if (q) { const L = all.filter((m) => (m.n + ' ' + m.f + ' ' + m.w).toLowerCase().includes(q)).sort((a, b) => b.n.toLowerCase().includes(q) - a.n.toLowerCase().includes(q)); fill(box, L.length ? h('div.shelf', L.slice(0, 60).map(cardM)) : h('p.muted', 'Nothing by that name. Try a formula such as C6H12O6, or a word such as sleep.')); return; }
    fill(box, h('h2', 'Spot the difference'), h('div.rail.flush', PAIRS.map(([a, b]) => h('a.molc.pair', { href: `#mol-${a}-${b}` }, h('div', h('div.sk', { html: draw2d(M.get(a), { title: false }) }), h('div.sk', { html: draw2d(M.get(b), { title: false }) })), h('span', `${M.get(a).n} and ${low(M.get(b).n)}`)))), Object.entries(KIND).map(([k, [t, c]]) => h('section', { 'data-c': c }, h('h2', t), h('div.shelf', all.filter((m) => m.g === k).map(cardM))))); };
  draw(); return { el: h('div', bar('#lab', 'Molecule library'), h('div.wrap.shelves', f, box)), title: 'Molecule library', tab: 'lab' };
}

// ---- pathways -------------------------------------------------------------------------------------------------
export async function pathView([id, step]) {
  const [P] = await Promise.all([pathways(), molecules()]), course = (p) => index.courses.find((c) => c.id === p.course) || index.courses[1];
  if (!id || !P[id]) return { el: h('div', bar('#lab', 'Pathway explorer'), h('div.wrap', { style: { padding: '14px 18px 30px' } }, h('p.muted', 'Tap a pathway, then walk along it in 3D. Gold enzymes set the pace. Pink ones only go one way.'), h('div.paths', Object.entries(P).map(([k, p]) => h('a', { href: '#path-' + k, 'data-c': course(p).color }, h('h3', p.title), h('p', { html: chem(p.gain) }), h('div.beads', p.steps.map((s) => h('i' + (s[3].key === 2 ? '.rate' : s[3].irr ? '.irr' : '')))))))), h('p.muted.small', 'Beads show the steps.')), title: 'Pathway explorer', tab: 'lab' };
  const p = P[id], c = course(p); let stage, walk = 0, cur = 0;
  const strip = pathStrip(id, P, (_, i) => { halt(); cur = i; stage?.cue('step:' + i); }), go = (i) => { cur = i; stage?.cue('step:' + i); strip.step(i); };
  const halt = () => { clearInterval(walk); walk = 0; fill(b, icon('play', 20), 'Walk it'); }, b = h('button.btn.go', { type: 'button', onclick: () => { if (walk) return halt(); fill(b, icon('pause', 20), 'Pause'); go(cur >= p.steps.length ? 1 : cur + 1); walk = setInterval(() => { if (cur >= p.steps.length) { halt(); go(0); return; } sfx.tick(); go(cur + 1); }, 4200); } }, icon('play', 20), 'Walk it');
  const test = h('div'), quiz = async () => { const Q = shuffle(await pathwayQuestions(Math.random, [id])).slice(0, 6); let i = 0; const next = () => { fill(test, h('h2', i < Q.length ? `Question ${i + 1} of ${Q.length}` : 'Done'), i < Q.length ? questionCard(Q[i++], { instantNext: () => h('button.btn.go', { type: 'button', style: { margin: '2px 0 14px' }, onclick: next }, i < Q.length ? 'Next' : 'Finish') }) : h('p', 'The ones you missed are waiting in your review deck.')); test.scrollIntoView({ behavior: 'smooth', block: 'center' }); }; next(); };
  const pg = staged({ color: c.color, img: id === 'tca' ? 'tca' : 'glycolysis', back: '#path' }, h('h1', p.title), h('p.sum', { html: chem(`${p.place}. ${p.gain}.`) }), h('p', { html: chem(p.about || '') }), h('div.row', flat() ? null : b, h('a.btn', { href: '#game-run-' + id }, icon('play', 20), 'Play it as a game'), h('button.btn', { type: 'button', onclick: quiz }, 'Test me')), strip, test, h('h2', 'Next to it'), h('div.row', Object.entries(P).filter(([k, x]) => k !== id && x.course === p.course).slice(0, 6).map(([k, x]) => h('a.btn.sm', { href: '#path-' + k }, x.title))));
  const on3d = (e) => { if (e.detail.id !== id) return; if (e.detail.step !== cur) { halt(); cur = e.detail.step; strip.step(cur); } }, onMol = (e) => { location.hash = 'mol-' + e.detail; }, click = (e) => { const m = e.target.closest('.mol'); if (m) location.hash = 'mol-' + m.dataset.mol; };
  document.addEventListener('path-step', on3d); document.addEventListener('open-molecule', onMol); pg.el.addEventListener('click', click);
  return { el: pg.el, title: p.title, tab: 'lab', full: true, mount() { if (flat()) { if (step) strip.step(+step); return; } stage = new Stage(pg.host, { padTop: 60 }); stage.show('path', id).then(() => { if (step) go(Math.min(p.steps.length, +step || 0)); }); }, destroy() { clearInterval(walk); document.removeEventListener('path-step', on3d); document.removeEventListener('open-molecule', onMol); stage?.release(); } };
}

// ---- search ---------------------------------------------------------------------------------------------------
let bank;
async function searchBank() {
  if (bank) return bank; const [M, P, C] = await Promise.all([molecules(), pathways(), cases()]), B = [];
  index.lessons.forEach((l) => { const at = `l-${l.m.id}-${l.n}`; B.push(['Lesson', l.title, l.summary, at]); if (l.story) B.push(['True story', l.story, l.title, at + '-story']); for (const w of l.worked || []) B.push(['Example', w, l.title, at + '-worked']); }); index.modules.forEach((m) => B.push(['Module', m.title, m.summary, 'm-' + m.id])); M.forEach((m) => B.push(['Molecule', m.n, m.w, 'mol-' + m.id])); LABS.forEach((l) => B.push(['Simulator', l.title, LAB[l.id][2], 'lab-' + l.id]));
  for (const [k, p] of Object.entries(P)) { B.push(['Pathway', p.title, p.gain, 'path-' + k]); p.steps.forEach((s, i) => { B.push(['Enzyme', s[1], p.title, `path-${k}-${i + 1}`]); if (s[3].dis) B.push(['Illness', s[3].dis, `${s[1]}, ${p.title}`, `path-${k}-${i + 1}`]); }); }
  return (bank = B.map((b) => [...b, (b[1] + ' ' + b[2]).toLowerCase()]));
}
export async function search() {
  const list = h('div.found'), f = h('input.field', { type: 'search', placeholder: 'Lesson, molecule, enzyme or illness', 'aria-label': 'Search the course' }), sh = sheet(h('div', h('h2', { style: { 'margin-bottom': '12px' } }, 'Search'), f, list), { label: 'Search', wide: true }); f.focus(); const B = await searchBank();
  const run = () => { const q = f.value.trim().toLowerCase(), w = q.split(/\s+/).filter(Boolean); if (!q) return fill(list, h('p.muted', { style: { margin: '14px 0' } }, 'Try insulin, G6PD, jaundice or glycine.')); const R = B.map((b) => [b, w.every((x) => b[4].includes(x)) ? (b[1].toLowerCase().startsWith(q) ? 3 : b[1].toLowerCase().includes(q) ? 2 : 1) : 0]).filter((r) => r[1]).sort((a, b) => b[1] - a[1]).slice(0, 40); fill(list, ...(R.length ? R.map(([b]) => h('a', { href: '#' + b[3], onclick: () => sh.close() }, h('small', b[0]), h('b', { html: chem(esc(b[1])) }), h('span', { html: chem(esc(b[2])) }))) : [h('p.muted', { style: { margin: '14px 0' } }, 'No match. Check the spelling or try a shorter word.')])); };
  f.addEventListener('input', run); run();
}
