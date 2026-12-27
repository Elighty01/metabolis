// Points. Every game gives 0 to 1000 for one round, so that games can be added up and compared.
// Your best round in each game counts: once for this week, once for all time. The week starts on Monday, and days and weeks follow
// world time (UTC), so that everybody everywhere shares them.
import { store } from './store.js';
import { hashOf } from './dom.js';

export const IDS = ['glucose', 'gene', 'run', 'hunt', 'acid', 'ward', 'rounds'];
export const MAX = 1000;
export const dayNow = (d = new Date()) => d.toISOString().slice(0, 10);
export function weekNow(d = new Date()) { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); x.setUTCDate(x.getUTCDate() + 4 - (x.getUTCDay() || 7)); const y = x.getUTCFullYear(); return `${y}-W${String(Math.ceil(((x - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0')}`; }
/** Days until the weekly board starts again from zero. */
export const daysLeft = (d = new Date()) => 8 - (d.getUTCDay() || 7);

const own = () => { const s = store.s; s.sc ??= { all: {}, wk: '', w: {}, day: null }; const wk = weekNow(); if (s.sc.wk !== wk) { s.sc.wk = wk; s.sc.w = {}; } return s.sc; };
export const best = (id) => own().all[id] || 0;
export const bestWeek = (id) => own().w[id] || 0;
export const today = () => { const d = own().day; return d?.d === dayNow() ? d : null; };
export const sum = (o) => IDS.reduce((n, id) => n + (+o?.[id] || 0), 0);

/** Keeps a finished round. Returns what it changed. */
export function record(id, points, { daily } = {}) {
  const c = own(), p = Math.max(0, Math.min(MAX, Math.round(points))), was = c.all[id] || 0, wasWeek = c.w[id] || 0; if (p > was) c.all[id] = p; if (p > wasWeek) c.w[id] = p; if (daily && !today()) c.day = { d: dayNow(), id, s: p };
  store.save(); return { points: p, was, wasWeek, better: p > was, betterWeek: p > wasWeek };
}

/** The game of the day, with the same round for everybody. */
export function daily(d = new Date()) { const k = dayNow(d), n = Math.floor(Date.parse(k) / 864e5); return { d: k, id: ['gene', 'glucose', 'run', 'acid', 'hunt', 'ward'][n % 6], seed: 1 + (hashOf('metabolis' + k) % 2e9), lv: 2 }; }

/** What this player shows on a leaderboard. */
export function myRecord() { const c = own(), s = store.s; return { v: 1, n: s.name, a: s.avatar, all: { ...c.all }, wk: c.wk, w: { ...c.w }, day: today(), x: s.xp, t: Date.now() }; }

/** Reads a record that came from somebody else: nothing in it can be trusted. */
export function clean(r) {
  if (!r || typeof r !== 'object' || r.v !== 1) return null; const num = (x, m = MAX) => (Number.isFinite(+x) ? Math.max(0, Math.min(m, Math.round(+x))) : 0), pts = (o) => Object.fromEntries(IDS.map((id) => [id, num(o?.[id])]).filter((x) => x[1]));
  const day = r.day && /^\d{4}-\d\d-\d\d$/.test(r.day.d) && IDS.includes(r.day.id) ? { d: r.day.d, id: r.day.id, s: num(r.day.s) } : null;
  return { n: niceName(r.n), a: num(r.a, 99), all: pts(r.all), wk: /^\d{4}-W\d\d$/.test(r.wk) ? r.wk : '', w: pts(r.w), day, x: num(r.x, 1e6), t: num(r.t, 9e15), ...(typeof r.c === 'string' ? { c: r.c.replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, '').slice(0, 28) } : {}) };
}
// Names on a board are seen by strangers. Abuse, addresses and phone numbers are replaced. The words are stored turned round. Those in
// ALONE count only as a word of their own, because Shittu, Dickson and Hancock are proper names.
const turn = (t) => t.split(' ').map((w) => [...w].reverse().join('')), ANYWHERE = turn('kcuf tnuc hctib erohw reggin aggin toggaf yssup tutitsorp sinep anigav dratsab reknaw owahsa ohsolo reltih'), ALONE = turn('tihs yttihs kcid kcoc epar tsipar nrop tuls suna izan stit xes yxes');
export function niceName(n) {
  const t = String(typeof n === 'string' ? n : '').normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20), k = t.toLowerCase().replace(/[@4]/g, 'a').replace(/[3€]/g, 'e').replace(/[1!|]/g, 'i').replace(/0/g, 'o').replace(/[$5]/g, 's'), solid = k.replace(/[^a-z]/g, '');
  return !t || ANYWHERE.some((w) => solid.includes(w)) || ALONE.includes(solid) || k.split(/[^a-z]+/).some((w) => ALONE.includes(w)) || /https?:|www\.|\.(com|ng|net|org)\b|\d{7,}/i.test(t) ? 'Player' : t;
}

/** Sorts records. view: 'week', 'all', 'day' or 'xp'. game: one game, or '' for all together. */
export function ranking(list, view = 'week', game = '') {
  const wk = weekNow(), d = dayNow(), of = (r) => (view === 'xp' ? r.x : view === 'day' ? (r.day?.d === d ? r.day.s : 0) : view === 'week' ? (r.wk === wk ? (game ? r.w[game] || 0 : sum(r.w)) : 0) : game ? r.all[game] || 0 : sum(r.all));
  let last = -1, place = 0; return list.map((r) => ({ ...r, p: of(r) })).filter((r) => r.p > 0).sort((a, b) => b.p - a.p || a.t - b.t).map((r, i) => { if (r.p !== last) { place = i + 1; last = r.p; } return { ...r, place }; });
}
