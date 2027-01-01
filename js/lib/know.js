// What the learner knows, module by module: finished lessons, how far their cards have come, and the questions still missed.
import { index } from './content.js';
import { store } from './store.js';

export const LEVELS = ['Not started', 'Shaky', 'Getting there', 'Strong'];
/** The cards that a lesson unlocks: the steps of its pathways, and the molecules that appear in it for the first time. */
function cardsOf(l) { const out = []; for (const p of index.paths?.[l.key] || []) for (let i = 1; i <= p[1]; i++) out.push(`k:${p[0]}:${i}`); for (const id in index.mols) if (index.mols[id][0] === l.key) out.push('m:' + id); return out; }
const firm = (c) => (c ? Math.min(1, Math.log2(1 + (c.iv || 0)) / Math.log2(22)) : 0); // a card that stays three weeks counts in full
export const missed = () => Object.keys(store.s.miss).filter((q) => index.qs?.[q]), missedIn = (id) => missed().filter((q) => index.qs[q] === id);

/** A finished lesson counts for half. The rest comes from its cards, or from the module quiz where a lesson has none. Missed questions take some away. */
export function know(m) {
  const s = store.s, quiz = (s.quiz[m.id]?.best || 0) / 100, miss = missedIn(m.id).length; let sum = 0, begun = miss > 0 || quiz > 0;
  for (const l of m.lessons) { if (!s.lessons[l.key]) continue; begun = true; const c = cardsOf(l); sum += .5 + .5 * (c.length ? Math.max(c.reduce((a, k) => a + firm(s.srs[k]), 0) / c.length, quiz * .6) : quiz); }
  const v = Math.max(begun ? .06 : 0, sum / m.lessons.length - Math.min(.3, miss * .05)); return { m, v, miss, level: !begun ? 0 : v < .4 ? 1 : v < .75 ? 2 : 3 };
}
export const knowAll = () => index.modules.map(know);

/** Ten questions where they are needed most: missed ones first, then the ones never answered right, in the weakest modules first. only: one module. */
export async function weakest(load, { only, n = 10, shuffle }) {
  const K = knowAll().filter((k) => k.level && (!only || k.m.id === only)).sort((a, b) => a.v - b.v), miss = Object.entries(store.s.miss).sort((a, b) => b[1] - a[1]).map(([q]) => q), mods = [...new Set([...miss.map((q) => index.qs?.[q]).filter((m) => m && (!only || m === only)), ...K.map((k) => k.m.id)])].slice(0, 6);
  const all = (await Promise.all(mods.map(load))).map((L) => L.filter((q) => q.type !== 'spot')), by = new Map(all.flat().map((q) => [q.id, q])), first = miss.map((q) => by.get(q)).filter(Boolean), rest = all.flatMap((L) => { const fresh = shuffle(L.filter((q) => !store.s.q[q.id]?.ok)), old = shuffle(L.filter((q) => store.s.q[q.id]?.ok)); return [...fresh, ...old].slice(0, Math.max(3, Math.ceil(n / Math.max(1, all.length)) + 1)); });
  return [...new Set([...first, ...rest])].slice(0, n);
}
