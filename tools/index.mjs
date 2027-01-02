// Refreshes content/index.json from the lessons themselves: title, summary, opening scene and reading time of each lesson, and the look-up tables
// simulator -> lesson, molecule -> lessons, lesson -> pathways, question -> module. Also the names of the true stories and worked examples.
// Run it after editing lessons:  node tools/index.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'content'), file = path.join(root, 'index.json'), ix = JSON.parse(fs.readFileSync(file, 'utf8'));
const P = JSON.parse(fs.readFileSync(path.join(root, 'pathways.json'), 'utf8'));
ix.labs = {}; ix.mols = {}; ix.paths = {}; ix.qs = {};
for (const c of ix.courses) for (const m of c.modules) m.lessons.forEach((_, i) => { const key = `${m.id}/${i + 1}`, t = fs.readFileSync(path.join(root, key + '.md'), 'utf8'), meta = (k) => new RegExp(`^${k}:\\s*(.*)$`, 'm').exec(t.split(/^---$/m)[1] || '')?.[1], L = m.lessons[i];
  for (const k of ['title', 'summary', 'stage']) if (meta(k)) L[k] = meta(k);
  L.story = /^%% case \|\s*(.+)$/m.exec(t)?.[1]; L.worked = [...t.matchAll(/^%% example \|\s*(.+)$/gm)].map((x) => x[1]); // for the pages that list them
  // 190 words a minute, half a minute for a question, one for a step by step example, a pathway or a simulator
  const n = (re) => (t.match(re) || []).length, prose = t.replace(/%% question[\s\S]*?%% end/g, '').split(/\s+/).length; L.minutes = Math.round(prose / 190 + n(/^%% question/gm) * .5 + n(/^%% (example|widget|pathway)/gm));
  for (const [, w] of t.matchAll(/^%% widget (\w+)/gm)) ix.labs[w] ??= key;
  for (const [, p] of t.matchAll(/^%% pathway (\w+)/gm)) (ix.paths[key] ??= []).push([p, P[p].steps.length]);
  for (const [, q] of t.matchAll(/^%% question ([\w-]+)/gm)) ix.qs[q] = m.id;
  for (const [, id] of t.matchAll(/\[\[([a-z0-9]+)(?:\\?\|[^\]]+)?\]\]/g)) { (ix.mols[id] ??= []).includes(key) || ix.mols[id].push(key); } });
for (const c of ix.courses) for (const m of c.modules) for (const [, q] of fs.readFileSync(path.join(root, m.id, 'quiz.md'), 'utf8').matchAll(/^%% question ([\w-]+)/gm)) ix.qs[q] = m.id;
fs.writeFileSync(file, JSON.stringify(ix)); console.log(Object.keys(ix.labs).length, 'simulators,', Object.keys(ix.mols).length, 'molecules linked');
