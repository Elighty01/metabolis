// Loads the course map, lessons, pathways, cases and molecules, each once.
import { parseLesson } from './doc.js'; import { inClaude } from './caps.js';
const memo = {}; const get = (k, f) => (memo[k] ??= f().catch((e) => { delete memo[k]; throw e; }));
const json = (u) => get(u, async () => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); });
const text = (u) => get(u, async () => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.text(); });
export let index = null, molNames = {};
export async function boot() {
  index = await json('content/index.json');
  index.modules = index.courses.flatMap((c) => c.modules.map((m) => Object.assign(m, { course: c })));
  index.lessons = index.modules.flatMap((m) => m.lessons.map((l, i) => Object.assign(l, { key: `${m.id}/${i + 1}`, n: i + 1, m })));
  index.lessons.forEach((l, i) => { l.prev = index.lessons[i - 1]; l.next = index.lessons[i + 1]; });
  return index;
}
export const module = (id) => index.modules.find((m) => m.id === id);
export const lessonMeta = (key) => index.lessons.find((l) => l.key === key);
export const lesson = (key) => get('L' + key, async () => parseLesson(await text(`content/${key}.md`)));
export const quizBank = (id) => get('Q' + id, async () => parseLesson(await text(`content/${id}/quiz.md`)).nodes.filter((n) => n.t === 'question'));
export const pathways = () => json('content/pathways.json');
/** What each enzyme does, what has to happen at each step, and the pathways that make one round of Pathway Builder. */
export const enzymes = () => json('content/enzymes.json');
export const spriteList = () => json('content/sprites.json');
export const words = () => json('content/words.json');
export const anatomy = () => json('content/body.json');
export const cases = () => json('content/cases.json');
// A saved copy from before the course grew must not be used: the question mark makes the address a new one.
const held = !inClaude && !!navigator.serviceWorker?.controller;
export const molecules = () => get('mols', async () => { const L = await json('assets/data/molecules.json' + (held ? '?2' : '')), M = new Map(L.map((m) => [m.id, m])); for (const m of L) molNames[m.id] = m.n; return M; });
export const motion = () => json('assets/data/protein-motion.json');
/** Every question of a module: the quiz bank plus the ones inside its lessons that need no 3D model. */
export async function moduleQuestions(id) {
  const m = module(id), own = await quizBank(id), rest = await Promise.all(m.lessons.map((l) => lesson(l.key)));
  return [...own, ...rest.flatMap((d) => d.nodes.filter((n) => n.t === 'question' && n.type !== 'spot'))].map((q) => Object.assign(q, { mod: id }));
}
/** Questions made on the fly from the pathway table: enzyme, disease and control. */
export async function pathwayQuestions(rnd = Math.random, only) {
  const P = await pathways(), M = await molecules(), nm = (x) => M.get(x)?.n || x, out = [], ids = only || Object.keys(P);
  const pick = (a, n) => { a = [...new Set(a)]; const r = []; while (a.length && r.length < n) r.push(a.splice(rnd() * a.length | 0, 1)[0]); return r; };
  const allE = Object.values(P).flatMap((p) => p.steps.map((s) => s[1])), allD = Object.values(P).flatMap((p) => p.steps.map((s) => s[3].dis)).filter(Boolean), allT = Object.values(P).map((p) => p.title);
  const mk = (id, prompt, right, wrong, explain) => { const o = [{ text: right, ok: true }, ...pick(wrong.filter((w) => w !== right), 3).map((text) => ({ text, ok: false }))]; for (let i = o.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [o[i], o[j]] = [o[j], o[i]]; } out.push({ t: 'question', id, type: 'choice', prompt, options: o, explain, auto: true }); };
  for (const id of ids) { const p = P[id], near = p.steps.map((s) => s[1]);
    p.steps.forEach(([a, e, b, d], i) => {
      mk(`p:${id}:${i}:e`, `**${p.title}.** Which enzyme turns ${nm(a)} into ${nm(b)}?`, e, near.length > 3 ? near : allE, `${e}. ${d.note || ''}`);
      if (d.dis) mk(`p:${id}:${i}:d`, `Which problem comes from a fault at **${e}**?`, d.dis, allD, `${p.title}, step ${i + 1}. ${d.note || ''}`);
      if (d.key === 2) mk(`p:${id}:${i}:k`, `Which enzyme sets the pace of **${p.title.toLowerCase()}**?`, e, near.length > 3 ? near : allE, `${e} is rate-limiting.${d.up ? ' Up: ' + d.up + '.' : ''}${d.down ? ' Down: ' + d.down + '.' : ''}`);
    }); }
  return out;
}
