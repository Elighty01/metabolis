// Copy the Gene. The player is RNA polymerase: tap the partner of each letter of DNA. Every three letters the ribosome adds an amino acid,
// so a slip shows at once in the protein. At the end each slip is explained as the mutation it is.
import { h, fill, wait, clamp } from '../lib/dom.js';
import { sfx } from '../lib/sfx.js';
import { Stage } from '../three/engine.js';
import { arcade, in3d } from './shell.js';

// The first letters of real human genes (coding strand). CFTR starts at codon 501, just before the place where most patients lose a codon.
export const GENES = [
  { id: 'hbb', name: 'beta-globin', job: 'half of haemoglobin, the protein that carries oxygen', cds: 'ATGGTGCATCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGG', famous: [19, 'U', 'This very change causes sickle cell disease.'] },
  { id: 'ins', name: 'insulin', job: 'the hormone that lowers blood sugar', cds: 'ATGGCCCTGTGGATGCGCCTCCTGCCCCTGCTGGCGCTGCTGGCCCTC' },
  { id: 'tp53', name: 'p53', job: 'the guardian that stops cells with broken DNA', cds: 'ATGGAGGAGCCGCAGTCAGATCCTAGCGTCGAGCCCCCTCTGAGTCAG' },
  { id: 'rho', name: 'rhodopsin', job: 'the protein in your eye that catches light', cds: 'ATGAATGGCACAGAAGGCCCTAACTTCTACGTGCCCTTCTCCAATGCG' },
  { id: 'actb', name: 'beta-actin', job: 'the skeleton inside every cell', cds: 'ATGGATGATGATATCGCCGCGCTCGTCGTCGACAACGGCTCCGGCATG' },
  { id: 'cftr', name: 'CFTR', job: 'the salt channel that fails in cystic fibrosis', cds: 'ACCATTAAAGAAAATATCATCTTTGGTGTTTCCTATGATGAATATAGA' },
];
const PAIR = { A: 'U', T: 'A', G: 'C', C: 'G' }, OTHER = { A: 'T', T: 'A', G: 'C', C: 'G' }, OF = { U: 'A', A: 'T', C: 'G', G: 'C' }, KEYS = ['A', 'U', 'G', 'C'];
const AA = { F: ['Phe', 'phenylalanine'], L: ['Leu', 'leucine'], I: ['Ile', 'isoleucine'], M: ['Met', 'methionine'], V: ['Val', 'valine'], S: ['Ser', 'serine'], P: ['Pro', 'proline'], T: ['Thr', 'threonine'], A: ['Ala', 'alanine'], Y: ['Tyr', 'tyrosine'], H: ['His', 'histidine'], Q: ['Gln', 'glutamine'], N: ['Asn', 'asparagine'], K: ['Lys', 'lysine'], D: ['Asp', 'aspartate'], E: ['Glu', 'glutamate'], C: ['Cys', 'cysteine'], W: ['Trp', 'tryptophan'], R: ['Arg', 'arginine'], G: ['Gly', 'glycine'], '*': ['Stop', 'stop'] };
const CODE = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG'; // UUU, UUC, UUA, UUG, UCU ... GGG
export const amino = (codon) => CODE['UCAG'.indexOf(codon[0]) * 16 + 'UCAG'.indexOf(codon[1]) * 4 + 'UCAG'.indexOf(codon[2])];
const KIND = (a) => ('DE'.includes(a) ? 'neg' : 'KRH'.includes(a) ? 'pos' : 'STNQYC'.includes(a) ? 'wet' : a === '*' ? 'stop' : 'oil');
const tile = (l, cls = '') => h('span.nt.' + l + cls, l);

export const how = [
  [() => h('span.mini-pair', tile('G'), h('i'), tile('C')), 'Each letter of DNA has one partner. G pairs with C, and T pairs with A.'],
  [() => h('span.mini-pair', tile('A'), h('i'), tile('U')), 'Only one is new: A pairs with **U**, because RNA has U where DNA has T.'.replace(/\*\*(.)\*\*/, '<b>$1</b>')],
  ['translate', 'Every three letters call one amino acid. A slip can change the protein, and at the end you see what yours did.'],
];
export const options = async () => [{ k: 'gene', label: 'Gene', all: [['', 'Surprise me'], ...GENES.map((g) => [g.id, g.name[0].toUpperCase() + g.name.slice(1)])], v: '' }];

export function mount(host, room, o, api) {
  const N = [36, 45, 48][Math.max(1, Math.min(3, +o.lv || 1)) - 1]; let stage, gene, dna = [], rna = [], at = 0, hits = 0, run = 0, best = 0, last = 0, busy = true, pace = 0, due = 0, tick = 0, skipped = [], t0 = 0, t1 = 0, practice = false;
  const strip = h('div.g-dna'), copy = h('div.g-rna'), chain = h('div.g-chain'), scroll = h('div.g-scroll', copy, strip), pol = h('div.g-pol', h('i')), track = h('div.g-track', scroll, pol, h('div.g-ends', h('span.r', 'Your copy grows here'))), st = h('div.gstage', { 'data-c': 'green' }), keys = h('div.g-keys'), name = h('p.g-name'); let c;
  const key = (e) => { const k = e.key?.toUpperCase(); if (KEYS.includes(k) && !e.repeat) { e.preventDefault(); put(k); } };
  const lay = () => { scroll.style.transform = `translateX(${-at * 48}px)`; };
  const setup = (seq) => { dna = seq; rna = []; at = 0; skipped = []; fill(strip, dna.map((l) => tile(l))); fill(copy); fill(chain); lay(); mark(); };
  const mark = () => { [...strip.children].forEach((e, i) => e.classList.toggle('now', i === at)); };
  const beads = () => { const n = Math.floor(rna.length / 3); if (n * 3 !== rna.length || !n) return; const cod = rna.slice(-3).map((r) => r.l).join(''), a = amino(cod), i = n - 1, ok = practice || amino(gene.m.slice(i * 3, i * 3 + 3)) === a, b = h('span.aa.' + KIND(a) + (ok ? '' : '.bad'), { title: AA[a][1] }, AA[a][0]); chain.append(b); chain.scrollTo({ left: 1e5, behavior: 'smooth' }); if (!practice) sfx.coin(); if (!ok && !practice) c.say(a === '*' ? `<b>${cod}</b> means stop. The protein ends too early` : `<b>${cod}</b>: ${AA[a][1]} instead of ${AA[amino(gene.m.slice(i * 3, i * 3 + 3))][1]}`, 'bad', 2200); };
  function put(l) {
    if (busy || at >= dna.length) return; const want = PAIR[dna[at]], ok = l === want, now = c.now(), b = keys.querySelector(`[data-l=${l}]`); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); if (practice && practice !== l) { sfx.bad(); return; }
    const e = tile(l, ok ? '' : '.bad'); e.style.left = at * 48 + 'px'; copy.append(e); rna.push({ l, ok, i: at });
    if (!practice) { const dt = (now - last) / 1000, sp = pace ? clamp((due - now) / pace / 1000 + .15, 0, 1) : clamp(1 - (dt - .7) / 2.1, 0, 1); last = now; if (ok) { hits++; run++; best = Math.max(best, run); c.add((c.cap / N) * (.68 + .32 * sp)); sfx.note(run); } else { run = 0; sfx.bad(); c.say(`${dna[at]} pairs with <b>${want}</b>`, 'bad', 1100); } c.streak(run >= 5 ? run : 0); c.progress((at + 1) / N); } else sfx.ok();
    step(); beads();
  }
  const step = () => { at++; lay(); mark(); if (pace) { due = c.now() + pace * 1000; pol.style.setProperty('--t', pace + 's'); pol.classList.remove('go'); void pol.offsetWidth; pol.classList.add('go'); } if (at >= dna.length && !practice) { busy = true; t1 = c.now(); pol.classList.remove('go'); setTimeout(() => c.finish(), 700); } };
  const miss = () => { if (busy || !pace || c.now() < due) return; skipped.push(at); run = 0; c.streak(0); const e = h('span.nt.gap', ''); e.style.left = at * 48 + 'px'; copy.append(e); sfx.hit(); c.say('Skipped a letter. From here on everything is read wrongly', 'bad', 1500); pace = Math.min(2.2, pace + .12); c.progress((at + 1) / N); step(); };

  return arcade(host, room, o, api, {
    id: 'gene', how, grace: 45,
    load(x) {
      c = x; gene = { ...(GENES.find((g) => g.id === o.gene) || GENES[Math.floor(c.rnd() * GENES.length)]) }; const cds = gene.cds.slice(0, N); gene.m = cds.replace(/T/g, 'U'); gene.t = [...cds].map((l) => OTHER[l]);
      fill(keys, KEYS.map((l) => h('button.gkey.' + l, { type: 'button', 'data-l': l, onpointerdown: (e) => { e.preventDefault(); put(l); }, onclick: (e) => { if (!e.detail) put(l); } }, h('b', l), c.lv === 1 ? h('small', `pairs with ${OF[l]}`) : null))); fill(c.area, st, h('div.g-lab', name, chain, track), keys); name.textContent = 'The protein appears here'; addEventListener('keydown', key);
      if (in3d()) { stage = new Stage(st); stage.show('dna').then((a) => { if (a) { a.start = () => {}; stage.clearLabels(); stage.cue('transcribe'); stage.clearLabels(); stage.view({ box: [2.9, 1.5], dir: [.12, .2, 1] }, 0); } }); } else st.remove(); setup(gene.t);
    },
    async teach() {
      const at0 = (l) => () => keys.querySelector(`[data-l=${l}]`), press = (l, text) => { practice = l; const n = rna.length; busy = false; return c.coach({ text, at: at0(l), until: () => rna.length > n, top: true }).then(() => { busy = true; return c.skipped ? null : wait(350); }); }; setup([...'GCTAAT']); busy = true; practice = 'x';
      await c.coach({ text: 'You are the enzyme that copies genes. Below is a strand of <b>DNA</b>. Build its copy in <b>RNA</b>, one letter at a time.', at: () => strip.children[0], top: true });
      await press('C', 'The first letter is <b>G</b>. Its partner is <b>C</b>. Tap C.'); await press('G', 'And the other way round: <b>C</b> pairs with <b>G</b>.'); await press('A', '<b>T</b> pairs with <b>A</b>.'); await c.coach({ text: `Three letters are one word. <b>CGA</b> calls the amino acid arginine. So the protein grows as you copy.`, at: () => chain, top: true });
      await press('U', 'Careful now. <b>A</b> pairs with <b>U</b>, because RNA has no T.'); await press('U', 'Once more: <b>A</b> with <b>U</b>.'); await press('A', 'And <b>T</b> with <b>A</b>.'); await c.coach({ text: `Now a real gene: <b>${gene.name}</b>, ${gene.job}. ${N} letters. Be quick, but a mistake costs more than a second.`, label: 'Start', top: true }); practice = false; setup(gene.t);
    },
    play() { practice = false; setup(gene.t); busy = false; t1 = 0; last = t0 = c.now(); name.textContent = `Gene: ${gene.name}`; if (c.lv === 3) { pace = 1.9; due = c.now() + 2600; pol.classList.add('go'); pol.style.setProperty('--t', '2.6s'); const f = setInterval(() => { miss(); pace = Math.max(1.05, pace - .0011); }, 50); tick = f; } c.clock(c.lv === 3 ? 110 : 90, () => c.finish()); },
    recap() {
      clearInterval(tick); busy = true; const secs = Math.round(((t1 || c.now()) - t0) / 1000), wrong = rna.filter((r) => !r.ok), my = rna.map((r) => r.l).join(''), pairs = []; for (let i = 0; i < N / 3; i++) { const a = amino(gene.m.slice(i * 3, i * 3 + 3)), cod = my.slice(i * 3, i * 3 + 3), b = cod.length === 3 ? amino(cod) : ''; pairs.push([a, b]); if (b === '*') break; }
      const notes = []; if (skipped.length) notes.push(`You skipped ${skipped.length === 1 ? 'a letter' : skipped.length + ' letters'}. The ribosome reads in threes, so after a gap every word is wrong. This is a <b>frameshift</b>, the worst small mistake a cell can make.`);
      if (!skipped.length) for (const k of [...new Set(wrong.map((r) => Math.floor(r.i / 3) * 3))].slice(0, 4)) { const was = gene.m.slice(k, k + 3), is = my.slice(k, k + 3); if (is.length < 3) continue; const A = amino(was), B = amino(is), fam = gene.famous?.[0] - k === 1 && is === was[0] + gene.famous[1] + was[2]; notes.push(!k && was === 'AUG' ? `<b>AUG</b> became <b>${is}</b>. AUG is the start signal. Without it the ribosome does not begin, and there is no protein at all.` : A === B ? `<b>${was}</b> became <b>${is}</b>. Both mean ${AA[A][1]}, so nothing happens. That is a <b>silent</b> mutation.` : B === '*' ? `<b>${was}</b> became <b>${is}</b>, which means stop. The protein is cut off here. That is a <b>nonsense</b> mutation.` : `<b>${was}</b> became <b>${is}</b>: ${AA[A][1]} turned into ${AA[B][1]}, a <b>missense</b> mutation.${fam ? ' ' + gene.famous[2] : ''}`); }
      if (gene.id === 'hbb' && !wrong.some((r) => r.i === 19) && at > 20) notes.push('Letter 20 of this gene is the famous one. If its <b>A</b> becomes <b>U</b> (GAG to GUG), the result is sickle cell disease.'); if (gene.id === 'cftr' && at > 26) notes.push('Most people with cystic fibrosis have lost letters 21 to 23 of this stretch. The frame stays intact, because three letters are one word, but one phenylalanine is missing.'); if (!wrong.length && !skipped.length && at >= N) notes.unshift('A perfect copy. The real enzyme makes about one slip in 10,000 to 100,000 letters, and copies some 30 letters a second.');
      return { line: `${hits} of ${N} letters right${at >= N ? ` in ${secs} seconds` : ', then the time was up'}. ${best > 5 ? `Longest run without a slip: ${best}.` : ''}`, title: wrong.length || skipped.length ? 'What your mistakes did' : 'Worth remembering', notes, lesson: ['#l-expression-1', 'Read how genes are copied'],
        extra: h('div.g-end', h('h2', `Your ${gene.name}`), h('p.muted', `${gene.name[0].toUpperCase() + gene.name.slice(1)} is ${gene.job}. This is the start of it.`), h('div.g-both', pairs.map(([a, b]) => h('div' + (a === b ? '' : '.diff'), h('span.aa.' + KIND(a), AA[a][0]), h('span.aa.' + (b ? KIND(b) : 'none') + (a === b ? '' : '.bad'), b ? AA[b][0] : ''))), h('small', 'Top: normal. Below: yours.'))) };
    },
    stop() { clearInterval(tick); removeEventListener('keydown', key); stage?.release(); },
  });
}
