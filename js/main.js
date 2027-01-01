// Starts the app: reads the address (#l-glycolysis-2), loads the view for it, and puts it on the page.
import { h, $, $$, toast, sheet, fill } from './lib/dom.js';
import { boot } from './lib/content.js';
import { store, connectCloud } from './lib/store.js';
import { sfx } from './lib/sfx.js';
import { inClaude } from './lib/caps.js';
import { newBadges } from './lib/badges.js';
import { SITE, RANKS } from './config.js';

const learn = () => import('./views/learn.js'), lib = () => import('./views/library.js'), play = () => import('./views/play.js'), me = () => import('./views/me.js');
const ROUTES = {
  home: [learn, 'homeView'], m: [learn, 'moduleView'], quiz: [learn, 'quizView'], sheet: [learn, 'sheetView'], daily: [learn, 'dailyView'], l: [() => import('./views/lesson.js'), 'lessonView'],
  lab: [lib, 'labView'], mol: [lib, 'molView'], path: [lib, 'pathView'], play: [play, 'playView'], game: [play, 'gameView'], room: [play, 'roomView'], board: [() => import('./views/board.js'), 'boardView'],
  review: [() => import('./views/review.js'), 'reviewView'], me: [me, 'meView'], about: [me, 'aboutView'], body: [() => import('./views/body.js'), 'bodyView'], words: [() => import('./views/words.js'), 'wordsView'],
  stories: [() => import('./views/tales.js'), 'storiesView'], worked: [() => import('./views/tales.js'), 'workedView'],
  vs: [play, 'vsView'], face: [() => import('./views/face.js'), 'faceView'], know: [() => import('./views/know.js'), 'knowView'], weak: [() => import('./views/know.js'), 'weakView'],
};
const app = $('#app'), scrolls = new Map(), trail = [];
let view = null, token = 0, cur = null;
export const go = (hash) => { location.hash = hash; };

async function route() {
  const hash = location.hash.slice(1) || 'home', [name, ...args] = hash.split('-'), mine = ++token, back = trail.length > 1 && trail[trail.length - 2] === hash;
  if (cur) scrolls.set(cur, scrollY);
  const slow = setTimeout(() => app.classList.add('waiting'), 250); let v;
  try { const [load, fn] = ROUTES[name] || ROUTES.home; v = await (await load())[fn](args); }
  catch (e) { console.error(e); v = { title: 'Not found', el: h('div.wrap.narrow', { style: { padding: '60px 18px' } }, h('h1', 'This page did not open'), h('p.muted', { style: { margin: '12px 0 20px' } }, 'The link may be old, or the connection dropped. Go back to the courses, or try again.'), h('div.row', h('a.btn.go', { href: '#home' }, 'All courses'), h('button.btn', { type: 'button', onclick: route }, 'Try again'))) }; }
  clearTimeout(slow); app.classList.remove('waiting');
  if (mine !== token) { v.destroy?.(); return; }
  view?.destroy?.(); $$('dialog.sheet').forEach((d) => d.remove()); view = v; cur = hash;
  if (back) trail.pop(); else { if (trail[trail.length - 1] !== hash) trail.push(hash); if (trail.length > 60) trail.shift(); }
  document.body.classList.toggle('full', !!v.full); fill(app, v.el); document.title = v.title === SITE.name ? SITE.name : `${v.title}, ${SITE.name}`;
  $$('#nav a[data-tab]').forEach((a) => (a.dataset.tab === v.tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  scrollTo(0, back ? scrolls.get(hash) || 0 : 0); v.mount?.(); if (trail.length > 1) app.focus({ preventScroll: true });
}
const settings = () => { const r = document.documentElement, s = store.s.settings; s.big ? (r.dataset.big = 'true') : delete r.dataset.big; if (!inClaude) s.theme ? (r.dataset.theme = s.theme) : delete r.dataset.theme; };
const dot = () => { const n = store.due(Object.keys(store.s.srs)).length, d = $('#nav .dot'); d.hidden = !n; d.textContent = n > 99 ? '99' : n; };

let checking = 0;
store.sub(() => { settings(); dot(); clearTimeout(checking); checking = setTimeout(() => { const b = newBadges(); if (b.length) { store.save(); b.forEach((t, i) => setTimeout(() => { toast(`Badge: ${t}`); sfx.coin(); }, 700 * i)); } }, 600); });
store.onAward(({ n, why, up }) => {
  toast(`+${n} ${why ? why.toLowerCase() : 'points'}`, 'xp'); if (!up) return;
  sfx.win(); const i = RANKS.findIndex((r) => r[1] === up);
  setTimeout(() => { if (document.querySelector('dialog[open], .arena')) return toast(`New rank: ${up}`); sheet(h('div.rankup', h('img', { src: 'assets/img/room.webp', alt: '' }), h('h2', `You are now: ${up}`), h('p', RANKS[i + 1] ? `Next comes ${RANKS[i + 1][1].toLowerCase()}, ${RANKS[i + 1][0] - store.s.xp} points away.` : 'There is nothing bigger. You have built the whole human.'), h('button.btn.go.full', { type: 'button', onclick: (e) => e.currentTarget.closest('dialog').querySelector('.sheet-x').click() }, 'Carry on')), { label: 'New rank' }); }, 900);
});
settings();
try {
  await boot(); addEventListener('hashchange', route); await route(); dot(); connectCloud().then((ok) => { if (ok && view && ['home', 'me'].includes(cur)) route(); });
} catch (e) { console.error(e); fill(app, h('div.wrap.narrow', { style: { padding: '70px 18px' } }, h('h1', `${SITE.name} could not start`), h('p', 'The course files did not load. Check your connection, then try again.'), h('button.btn.go', { type: 'button', onclick: () => location.reload() }, 'Try again'))); }
// On an ordinary web host the whole course can be kept for offline use. Inside Claude the host does its own caching.
if (!inClaude) document.head.append(h('link', { rel: 'manifest', href: 'manifest.webmanifest' }), h('link', { rel: 'apple-touch-icon', href: 'icons/apple-touch-icon.png' }));
if (!inClaude && 'serviceWorker' in navigator && (location.protocol === 'https:' || window.__sw) && !window.__noSW) {
  const sw = navigator.serviceWorker; let busy = false; addEventListener('pointerdown', () => { busy = true; }, { once: true, capture: true });
  sw.addEventListener('message', ({ data: d }) => { if (!d?.renewed) return; if (busy) toast('The course has been renewed. Open it again to see everything new'); else location.reload(); });
  const ask = () => sw.controller?.postMessage('check'); sw.addEventListener('controllerchange', ask);
  sw.register('sw.js').then((r) => { ask(); return r.update(); }).catch(() => {}); // update(): browsers may otherwise look for a new version much later
}
