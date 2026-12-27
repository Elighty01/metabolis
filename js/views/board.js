// Leaderboards: the page (#board, or #board-CODE-Name for the board of a class), the small board on the Play page, and the one after a game.
// Points come from lib/scores.js, the lists from net/scores.js. Nobody is on a board before they have said yes.
import { h, fill, icon, toast, sheet, plural, esc } from '../lib/dom.js';
import { store } from '../lib/store.js';
import { avatar } from '../lib/avatars.js';
import { inClaude } from '../lib/caps.js';
import { sfx } from '../lib/sfx.js';
import * as pts from '../lib/scores.js';
import { EVERYONE, readBoard, publish, leave } from '../net/scores.js';
import { GAMES, game } from '../games/list.js';
import { newCode, cleanCode } from '../net/room.js';
import { profileSheet } from './me.js';
import { SITE } from '../config.js';

const nice = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '), place = (n) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const row = (r) => h('li' + (r.me ? '.me' : '') + (r.place < 4 ? '.p' + r.place : ''), h('em', r.place), avatar(r.a, 36), h('b', r.me ? 'You' : r.n), h('span', nice(r.p)));
/** The first `top` places, and yours with its neighbours when you are further down. */
function rows(L, top) { const k = L.findIndex((r) => r.me), out = L.slice(0, top).map(row); if (k >= top) { const from = Math.max(top, k - 1); if (from > top) out.push(h('li.gap', { 'aria-hidden': 'true' }, '…')); out.push(...L.slice(from, k + 2).map(row)); } return out; }
const plain = (t) => { try { t = decodeURIComponent(t); } catch { /* typed by hand */ } return t.replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, '').slice(0, 28); };
const onBoard = (code) => (code ? (store.s.classes || []).some((c) => c.code === code) : !!store.s.settings.board);

/** Asks once whether name and points may be shown. done runs after the answer. */
function invite(done, { small } = {}) {
  const who = inClaude ? 'Everybody who can open this page' : 'Everybody who uses this course', el = h('div.jbox');
  const draw = () => fill(el, h('h3', small ? 'Show this on the leaderboard?' : 'Join the leaderboard'), h('p', { html: `${who} will see the name <b>${esc(pts.niceName(store.s.name))}</b>, your cell and your points. Use a nickname, not your full name. You can leave at any time.` }), h('div.row', h('button.btn.go', { type: 'button', onclick: () => { store.set('board', true); sfx.coin(); publish(true).then((ok) => { toast(ok === false ? (inClaude ? 'Your points could not be saved' : 'The board cannot be reached now') : 'You are on the board'); done(ok); }); done(); } }, 'Join'), h('button.btn', { type: 'button', onclick: () => profileSheet(draw) }, 'Change my name'), small ? h('button.btn', { type: 'button', onclick: () => { store.set('board', false); done(); } }, 'Not now') : null));
  draw(); return el;
}

/** The board as it stands, three places and yours. For the Play page and the page of a game. */
export function miniBoard({ id = '', view = 'week' } = {}) {
  const el = h('section.mini'), list = h('ol.board'), note = h('p.muted.small'); let dead = false;
  const draw = (L, waiting, failed) => { if (dead) return; const R = pts.ranking(L, view, id), others = R.some((r) => !r.me); list.hidden = !R.length; fill(list, rows(R, 3)); note.textContent = failed ? 'The leaderboard cannot be reached right now. Your points are kept.' : !R.length ? (waiting ? 'Looking at the board' : id ? 'Nobody has played this game this week. Be the first.' : 'Nobody has points this week. Be the first.') : !others && !waiting ? 'You are the first one here this week. Bring your friends.' : ''; note.hidden = !note.textContent; };
  fill(el, h('div.row', h('h2.grow', id ? 'Best this week' : 'Leaderboard'), h('a.more', { href: '#board' + (id ? '--' + id : '') }, id ? 'All places' : 'See everybody', icon('next', 18))), list, note); draw([], true);
  readBoard(EVERYONE, (L) => draw(L, true)).then((r) => draw(r.list, false, r.failed)).catch((e) => { console.warn(e); draw([], false, true); }); return { el, destroy() { dead = true; } };
}

/** What a finished round did to the board. Fills `el` in the result screen. */
export function afterGame(el, { id, daily, room }) {
  const G = game(id), draw = (L, end, failed) => {
    if (!el.isConnected && end) return; const R = pts.ranking(L, daily ? 'day' : 'week', daily ? '' : id), all = pts.ranking(L, 'week'), me = R.find((r) => r.me), mine = all.find((r) => r.me), asked = store.s.settings.board != null;
    fill(el, h('h2', daily ? 'Today’s round' : `This week in ${G.title}`), R.length ? h('ol.board', rows(R, 3)) : null, failed ? h('p.fline2', 'The board cannot be reached now. Your points are kept, and go out next time.') : R.length > 1 || all.length > 1 ? h('p.fline2', [me && R.length > 1 ? `You are ${place(me.place)} of ${R.length}${daily ? ' today' : ''}.` : '', mine && all.length > 1 ? `All games together: ${nice(mine.p)} points, ${place(mine.place)} of ${all.length}.` : ''].filter(Boolean).join(' ')) : h('p.fline2', end ? (daily ? 'You are the first one today.' : 'You are the first one this week.') : 'Looking at the board'),
      asked ? (store.s.settings.board ? null : h('p.fline2', 'Only you can see your place. ', room ? null : h('a', { href: '#board' }, 'Join the board'))) : invite(() => draw(L, end, failed), { small: true }), room ? null : h('p.fline2', h('a', { href: daily ? '#board--today' : '#board' }, 'See the whole board')));
  };
  readBoard(EVERYONE, (L) => draw(L)).then((r) => draw(r.list, true, r.failed)).catch((e) => { console.warn(e); draw([], true, true); });
}

/** A new class, or one whose code somebody gave you. */
function classSheet(done) {
  const name = h('input.field', { type: 'text', maxLength: 28, placeholder: 'Such as 200 level, group B', 'aria-label': 'Name of the class', autocomplete: 'off' }), code = h('input.field.code', { type: 'text', maxLength: 7, placeholder: 'Code', autocapitalize: 'characters', autocomplete: 'off', spellcheck: false, 'aria-label': 'Code of the class' });
  const s = sheet(h('div.clsheet', h('h2', 'A board for your class'), h('p', 'Only people with the code can see it. Good for a tutor group or a circle of friends.'), h('h3', 'Start one'), h('form', { onsubmit: (e) => { e.preventDefault(); const n = name.value.trim(); if (!n) return name.focus(); const c = newCode() + newCode().slice(0, 2); s.close(); done(c, n, true); } }, name, h('button.btn.go.full', { type: 'submit' }, 'Make the board')), h('h3', 'Join one'), h('form.row.join', { onsubmit: (e) => { e.preventDefault(); const c = cleanCode(code.value); if (c.length < 5) return code.focus(); s.close(); done(c, '', false); } }, code, h('button.btn', { type: 'submit' }, 'Open'))), { label: 'Class board' });
}
const addClass = (code, name) => { const L = (store.s.classes ||= []); if (!L.some((c) => c.code === code)) L.push({ code, name: name || 'Class ' + code }); if (L.length > 6) L.shift(); store.save(); publish(true); };

export async function boardView(args) {
  // #board, #board--gene (one game), #board--today, #board-CODE-Name
  let code = inClaude ? '' : cleanCode(args[0]), name = args[0] ? plain(args.slice(1).join('-')) : '', gid = !args[0] && game(args[1]) ? args[1] : '', view = !args[0] && args[1] === 'today' ? 'day' : 'week', L = [], state = 'wait', dead = false, all = false, sent = true; const known = () => (store.s.classes || []).find((c) => c.code === code);
  const el = h('div'), body = h('div.wrap.narrow.bpage'); let turn = 0;
  const load = async () => { const mine = ++turn; state = 'wait'; draw(); publish(true).then((ok) => { if (!dead && ok != null && ok !== sent) { sent = ok; draw(); } }); let r; try { r = await readBoard(code, (x) => { if (mine === turn && !dead) { L = x; draw(); } }); } catch (e) { console.warn(e); r = { list: [], failed: true }; } if (mine !== turn || dead) return; L = r.list; state = r.failed ? 'failed' : r.alone ? 'alone' : 'ok'; if (code && !name) { const c = {}; L.forEach((x) => { if (x.c && !x.me) c[x.c] = (c[x.c] || 0) + 1; }); name = Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || ''; const k = known(); if (k && name && k.name.startsWith('Class ')) { k.name = name; store.save(); } } draw(); };
  const seg = (opts, cur, set) => h('div.seg', { role: 'group' }, opts.map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(k === cur), onclick: () => { sfx.tap(); set(k); } }, t)));
  const open = (c, n) => { code = c; name = n || ''; all = false; history.replaceState(null, '', '#board' + (c ? `-${c}${n ? '-' + encodeURIComponent(n) : ''}` : '')); load(); };
  const link = () => `${location.origin}${location.pathname}#board-${code}-${encodeURIComponent(known()?.name || name)}`;
  const share = async () => { const text = `Join our class board in ${SITE.name}`; if (navigator.share) return navigator.share({ title: text, text, url: link() }).catch(() => {}); try { await navigator.clipboard.writeText(link()); toast('Link copied'); } catch { toast(`The code is ${code}`); } };
  function draw() {
    if (dead) return; const D = pts.daily(), G = view === 'day' ? game(D.id) : game(gid), R = pts.ranking(L, view, view === 'week' || view === 'all' ? gid : ''), me = R.find((r) => r.me), K = known(), scopes = [['', 'Everyone'], ...(store.s.classes || []).map((c) => [c.code, c.name]), ...(code && !K ? [[code, name || 'Class ' + code]] : [])], left = pts.daysLeft();
    const what = { week: `${gid ? `Your best round of ${G.title} this week counts.` : 'Your best round in each game counts, so play all seven.'} ${left === 1 ? 'The week ends tonight.' : `The week ends in ${left} days.`}`, all: gid ? `The best rounds of ${G.title} ever played.` : 'The best round ever in each game, added up.', day: `Today’s round is ${G?.title}. It is the same for everybody, and only the first try counts.`, xp: 'Points for lessons, questions, cards and games together.' }[view];
    fill(body, inClaude ? null : h('div.row.bscope', seg(scopes, code, (k) => open(k, (store.s.classes || []).find((c) => c.code === k)?.name)), h('button.btn.sm', { type: 'button', onclick: () => classSheet((c, n, own) => { if (own) { addClass(c, n); open(c, n); setTimeout(share, 300); } else open(c, ''); }) }, icon('plus', 18), 'Class')),
      code && !K ? h('div.jbox', h('h3', name || 'A class board'), h('p', 'People with the code see your name, your cell and your points here. Use a nickname if you like.'), h('div.row', h('button.btn.go', { type: 'button', onclick: () => { addClass(code, name); sfx.coin(); toast('You have joined the class'); draw(); } }, 'Join this class'), h('button.btn', { type: 'button', onclick: () => profileSheet(() => draw()) }, 'Change my name'))) : null,
      seg([['week', 'This week'], ['all', 'All time'], ['day', 'Today'], ['xp', 'Study']], view, (k) => { view = k; all = false; draw(); }), view === 'week' || view === 'all' ? h('select.field.bgame', { 'aria-label': 'Which game', onchange: (e) => { gid = e.currentTarget.value; all = false; draw(); } }, h('option', { value: '', selected: !gid }, 'All games together'), GAMES.map((g) => h('option', { value: g.id, selected: g.id === gid }, g.title))) : null, h('p.muted.bwhat', what), view === 'day' && !pts.today() ? h('p', h('a.btn.go', { href: `#game-${D.id}-today` }, icon('play', 20), 'Play today’s round')) : null,
      R.length ? h('ol.board.big', all ? R.slice(0, 300).map(row) : rows(R, 25)) : h('div.bnone', state === 'wait' ? 'Looking at the board' : view === 'day' ? 'Nobody has played today’s round yet. Be the first.' : 'Nobody is here yet. Play a round and be the first.'), !all && R.length > 27 ? h('button.btn.full', { type: 'button', onclick: () => { all = true; draw(); } }, `Show all ${R.length}`) : null,
      h('p.muted.small.bstate', { role: 'status' }, { wait: R.length ? 'Fetching the newest points' : '', ok: `${plural(R.length, 'player')}. Places change as soon as somebody plays.`, failed: 'The board cannot be reached now. These are the last points this device has seen.', alone: inClaude ? 'You are not signed in, so only your own points are here.' : '' }[state], state === 'wait' ? null : h('button.x', { type: 'button', onclick: load }, 'Refresh')),
      !code && !store.s.settings.board ? invite((ok) => { if (ok != null) sent = ok; draw(); }) : null, me && !onBoard(code) ? h('p.muted.small', 'The others cannot see your row yet.') : null,
      code && K ? h('div.jbox', h('h3', K.name), h('p', 'Code ', h('b.bcode', code), '. Everybody who opens the link can join.'), h('div.row', h('button.btn.go', { type: 'button', onclick: share }, icon('share', 20), 'Invite people'), h('button.btn', { type: 'button', onclick: async () => { store.s.classes = store.s.classes.filter((c) => c.code !== code); store.save(); leave(code); toast('You have left the class'); open('', ''); } }, 'Leave the class'))) : null,
      !code && store.s.settings.board ? h('p.muted.small', sent ? `You are on the board as ${pts.niceName(store.s.name)}. ` : `You have joined as ${pts.niceName(store.s.name)}, but your points have not reached the board. ${inClaude ? 'Sign in, or ask the owner of this page to let you contribute.' : 'They go out the next time you play or open this page.'} `, h('button.x', { type: 'button', onclick: () => { store.set('board', false); leave(EVERYONE); toast('You are off the board'); load(); } }, 'Leave the board')) : null,
      h('p.muted.small', 'Everybody plays on their own device, so the board trusts what it is told. It is for fun, not for marks.'));
  }
  fill(el, h('header.top', h('a.ib.plain', { href: '#play', 'aria-label': 'Back to the games' }, icon('back')), h('h1', 'Leaderboard')), body); draw(); load();
  return { el, title: 'Leaderboard', tab: 'play', destroy() { dead = true; } };
}
