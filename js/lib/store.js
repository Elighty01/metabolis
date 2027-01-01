// Progress lives in this browser. Inside Claude it is also kept in the learner's own private record, so it follows them to other devices.
import { RANKS, XP } from '../config.js';
import { cap } from './caps.js';
const KEY = 'metabolis:v1', DAY = 864e5;
const fresh = () => ({ v: 1, name: '', avatar: 0, xp: 0, lessons: {}, q: {}, quiz: {}, srs: {}, games: {}, badges: {}, sc: null, seen: {}, classes: [], days: {}, streak: { last: '', n: 0, best: 0 }, last: '', daily: null, notes: {}, miss: {}, duels: 0, z: 0, settings: { theme: '', sound: true, lite: false, big: false, rate: 1 }, t: 0 }); // notes: lesson → text; miss: question → when it was last wrong; z: how often everything was erased
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Progress from before weak spots were kept: a question whose card has not moved on since the mistake is still missed. */
const early = (c = {}) => Object.fromEntries(Object.keys(c).filter((k) => k.startsWith('q:') && !c[k].iv).map((k) => [k.slice(2), c[k].due || 1]));
const stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } }, parse = (t) => { try { const r = JSON.parse(t); return r?.v === 1 ? { ...fresh(), ...r, miss: r.miss || early(r.srs), settings: { ...fresh().settings, ...r.settings } } : null; } catch { return null; } };
let seen = stored(), s = parse(seen) || fresh(); // seen: the stored copy as this tab last read or wrote it
if (!s.name) { const A = ['Quick', 'Bright', 'Calm', 'Bold', 'Clever', 'Lucky', 'Kind', 'Sharp'], B = ['Ribosome', 'Kinase', 'Platelet', 'Neurone', 'Helix', 'Photon', 'Ligase', 'Cristae']; s.name = A[Math.random() * 8 | 0] + ' ' + B[Math.random() * 8 | 0]; s.avatar = Math.random() * 8 | 0; s.autoName = true; }
const subs = new Set(), awards = new Set();
let timer, remote = null, syncing = false;
// Two tabs of one reader: each takes over what the other has saved, and neither writes over the other's points.
globalThis.addEventListener?.('storage', (e) => { if (e.key !== KEY || !e.newValue || e.newValue === seen) return; const r = parse(e.newValue); seen = e.newValue; if (r && r.z >= s.z) { s = r; subs.forEach((f) => f(s)); } });
function save() {
  const now = stored(); if (now && now !== seen) { const r = parse(now); if (r && r.z > s.z) s = r; else if (r && r.z === s.z) merge(r); }
  s.t = Date.now(); seen = JSON.stringify(s);
  try { localStorage.setItem(KEY, seen); } catch {}
  subs.forEach((f) => f(s));
  if (remote) { clearTimeout(timer); timer = setTimeout(push, 4000); }
}
async function push() { if (syncing || !remote) return; syncing = true; try { await remote.set({ json: JSON.stringify(s), t: s.t }); } catch (e) { if (['not_granted', 'revoked', 'permission_denied'].includes(e?.code)) remote = null; } syncing = false; }
export async function connectCloud() {
  const [db, user] = await Promise.all([cap('db'), cap('user')]); if (!db || !user) return false;
  const id = await user.id(); if (!id) return false;
  try {
    const doc = db.doc(`data/users/${id}/progress`), snap = await doc.get();
    if (snap.metadata?.fromCache && !snap.exists) return false;
    if (snap.exists) { const r = parse(snap.data().json); if (r && r.z > s.z) s = r; else if (r && r.z === s.z) merge(r); }
    remote = doc; save(); return true;
  } catch { return false; }
}
function merge(r) {
  const best = (a, b, k) => { for (const i in b) if (!a[i] || (b[i][k] ?? 0) > (a[i][k] ?? 0)) a[i] = b[i]; };
  if (r.xp > s.xp) { s.xp = r.xp; s.streak = r.streak; if (s.autoName && !r.autoName) { s.name = r.name; s.avatar = r.avatar; s.autoName = false; } }
  Object.assign(s.lessons, { ...r.lessons, ...s.lessons }); Object.assign(s.badges, { ...r.badges, ...s.badges }); Object.assign(s.q, { ...r.q, ...s.q });
  best(s.quiz, r.quiz, 'best'); best(s.games, r.games, 'n'); best(s.srs, r.srs, 'due'); Object.assign(s.seen, r.seen);
  if (r.sc) { const top = (a = {}, b = {}) => { for (const i in b) a[i] = Math.max(a[i] || 0, b[i]); return a; }; s.sc ??= { all: {}, wk: r.sc.wk, w: {}, day: null }; top(s.sc.all, r.sc.all); if (r.sc.wk > s.sc.wk) { s.sc.wk = r.sc.wk; s.sc.w = { ...r.sc.w }; } else if (r.sc.wk === s.sc.wk) top(s.sc.w, r.sc.w); if (r.sc.day && (!s.sc.day || r.sc.day.d >= s.sc.day.d)) s.sc.day = r.sc.day; } if (s.settings.board == null && r.settings?.board != null) s.settings.board = r.settings.board;
  for (const d in r.days) s.days[d] = Math.max(s.days[d] || 0, r.days[d]); if (r.daily && (!s.daily || r.daily.d > s.daily.d)) s.daily = r.daily;
  for (const k in r.notes) if (!s.notes[k] || (r.notes[k].length > s.notes[k].length && r.notes[k].startsWith(s.notes[k]))) s.notes[k] = r.notes[k]; for (const k in r.miss) if (!(s.miss[k] >= r.miss[k]) && !(s.srs['q:' + k]?.iv > 0)) s.miss[k] = r.miss[k]; s.duels = Math.max(s.duels, r.duels || 0);
}
export const store = {
  get s() { return s; }, save,
  sub(f) { subs.add(f); return () => subs.delete(f); }, onAward(f) { awards.add(f); return () => awards.delete(f); },
  award(n, why = '') { if (!n) return; const before = rank(s.xp)[1]; s.xp += n; touch(n); save(); awards.forEach((f) => f({ n, why, up: rank(s.xp)[1] !== before ? rank(s.xp)[1] : '' })); },
  lesson(key) { const first = !s.lessons[key]; s.lessons[key] ??= Date.now(); s.last = key; first ? this.award(XP.lesson, 'Lesson finished') : save(); return first; },
  answer(id, ok) { const r = (s.q[id] ??= { n: 0, ok: 0 }), first = !r.ok; r.n++; if (ok) { r.ok++; delete s.miss[id]; } if (!ok) { s.miss[id] = Date.now(); this.card('q:' + id, 0); } ok && first ? this.award(XP.question, 'Right answer') : save(); },
  quiz(id, score, total) { const r = (s.quiz[id] ??= { best: 0, n: 0 }); r.n++; const pct = Math.round((score / total) * 100), was = r.best; if (pct > r.best) r.best = pct; if (pct >= 70 && was < 70) this.award(XP.quizPass, 'Quiz passed'); else save(); if (pct === 100 && was < 100) this.award(XP.quizPerfect, 'Perfect quiz'); return pct; },
  /** How often a game was played and won. The points are kept by lib/scores.js. */
  game(id, win) { const r = (s.games[id] ??= { n: 0, w: 0 }); r.n++; if (win) r.w++; this.award(XP.game + (win ? XP.win : 0), 'Game played'); },
  see(id) { if (!s.seen[id]) { s.seen[id] = 1; save(); } },
  // spaced repetition: grade 0 again, 1 hard, 2 good, 3 easy
  card(id, g) { const c = (s.srs[id] ??= { iv: 0, e: 2.3, due: 0 }); if (g === 0) { c.iv = 0; c.e = Math.max(1.4, c.e - .2); c.due = Date.now() + 6e5; } else { c.iv = c.iv ? c.iv * (g === 1 ? 1.3 : g === 2 ? c.e : c.e * 1.4) : [0, 1, 2, 4][g]; c.e = Math.min(3, c.e + [0, -.1, 0, .12][g]); c.due = Date.now() + c.iv * DAY; if (g > 1 && id.startsWith('q:')) delete s.miss[id.slice(2)]; } save(); return c; },
  due(ids) { const n = Date.now(); return ids.filter((i) => s.srs[i] && s.srs[i].due <= n); },
  badge(id) { if (s.badges[id]) return false; s.badges[id] = Date.now(); save(); return true; },
  set(k, v) { s.settings[k] = v; save(); }, note(k, t) { if (t.trim()) s.notes[k] = t; else delete s.notes[k]; save(); },
  /** All progress as text, and the way back. What is here already stays: the better of the two wins. */
  backup: () => JSON.stringify(s), restore(t) { const r = parse(t); if (!r || !('xp' in JSON.parse(t))) throw new Error('not a backup'); merge(r); if (!r.autoName && r.name) { s.name = r.name; s.avatar = r.avatar; s.autoName = false; } save(); }, profile(p) { Object.assign(s, p, { autoName: false }); save(); },
  visit(key) { s.last = key; save(); },
  reset() { const keep = { name: s.name, avatar: s.avatar, settings: s.settings, autoName: s.autoName }; s = { ...fresh(), ...keep, z: s.z + 1 }; seen = stored(); save(); },
};
function touch(n) { const d = today(); s.days[d] = (s.days[d] || 0) + n; if (s.streak.last !== d) { const y = today(new Date(Date.now() - DAY)); s.streak.n = s.streak.last === y ? s.streak.n + 1 : 1; s.streak.last = d; s.streak.best = Math.max(s.streak.best, s.streak.n); } }
export const streakNow = () => (s.streak.last === today() || s.streak.last === today(new Date(Date.now() - DAY)) ? s.streak.n : 0);
export function rank(xp) { let i = 0; while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++; const a = RANKS[i], b = RANKS[i + 1]; return [i, a[1], b ? (xp - a[0]) / (b[0] - a[0]) : 1, b?.[1], b ? b[0] - xp : 0]; }
export const moduleDone = (m) => m.lessons.filter((_, i) => s.lessons[`${m.id}/${i + 1}`]).length;
