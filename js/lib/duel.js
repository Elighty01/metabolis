// Challenge a friend: a link that holds the same round of a game and the points to beat. Nothing is stored anywhere, it is all in the link.
import { SITE } from '../config.js';
import { game } from '../games/list.js';
import { inClaude } from './caps.js';
import { toast } from './dom.js';
import { copyText } from './save.js';
import { niceName } from './scores.js';
import { store } from './store.js';

const pack = (x) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(x)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), open = (t) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
const EXTRA = ['gene', 'p', 'm']; // settings of a game that change what the round looks like
/** Can this round be played again by somebody else? Not with a tutor's own questions: they live in one browser only. */
export const shareable = (o) => !!o.seed && o.m !== 'own';
export function duelLink(id, o, p) {
  const x = Object.fromEntries(EXTRA.filter((k) => o[k]).map((k) => [k, o[k]])); if (x.m === 'done') x.m = 'l:' + [...new Set(Object.keys(store.s.lessons).map((k) => k.split('/')[0]))].join('.'); // "lessons I have finished" means something else for the friend
  store.see('v' + o.seed); return `${inClaude ? SITE.home : location.origin + location.pathname}#vs-${pack([id, +o.lv || 1, o.seed, Math.round(p), store.s.name, store.s.avatar, x])}`;
}
/** Reads the end of a challenge link: { id, lv, seed, p points, n name, a cell, x other settings }, or null. */
export function readDuel(t) {
  try { const [id, lv, seed, p, n, a, x] = open(t); if (!game(id) || !Number.isInteger(seed) || seed < 1 || seed > 4e9) return null; const more = Object.fromEntries(EXTRA.filter((k) => typeof x?.[k] === 'string' && /^[\w:.-]{1,300}$/.test(x[k])).map((k) => [k, x[k]]));
    return { id, lv: Math.min(3, Math.max(1, +lv | 0)), seed, p: Math.min(1000, Math.max(0, Math.round(+p) || 0)), n: niceName(n) === 'Player' ? 'A friend' : niceName(n), a: Math.max(0, +a | 0) % 99, x: more }; } catch { return null; }
}
export async function challenge(id, o, p) {
  const url = duelLink(id, o, p), text = `I scored ${Math.round(p)} in ${game(id).title} on ${SITE.name}. You get the very same round. Can you beat me?`;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) try { await navigator.share({ title: SITE.name, text, url }); return; } catch (e) { if (e?.name === 'AbortError') return; }
  (await copyText(`${text} ${url}`)) ? toast('Challenge copied. Send it to a friend') : prompt('Copy this link and send it to a friend', url);
}
/** Kept once per round, so that playing it again does not count as another win. */
export function outcome(o, p) { const key = 'w' + o.seed; if (p > o.vs.s && !store.s.seen[key]) { store.s.duels++; store.see(key); } }
