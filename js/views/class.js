// The lecture: the teacher picks a lesson and everybody's page shows it, scrolled to the same place.
//
// The page itself never travels. Only the lesson's name and how far down it the teacher has scrolled are sent, a few
// bytes at a time, and each student's own phone draws the lesson and its 3D models at full quality. That is sharper
// than a shared screen, and costs almost nothing on mobile data.
//   g = { k lesson key, y how far down, at when the teacher last moved }
import { h, icon, fill, toast, sheet } from '../lib/dom.js';
import { index } from '../lib/content.js';
import { sfx } from '../lib/sfx.js';
import { lessonView } from './lesson.js';

export function mount(host, room, o, api) {
  const stage = h('div.lecbody'), head = h('div.lechead'), el = h('div.lecture', head, stage);
  const backB = h('button.btn.sm.follow', { type: 'button', hidden: true, onclick: () => { chase = true; backB.hidden = true; apply(true); sfx.tap(); } }, icon('next', 16), 'Back to the teacher');
  let view = null, key = '', dead = false, chase = true, want = null, settle = 0, sent = 0, timer = 0;
  const g = () => room.state.g || {};
  const put = (x) => room.setState({ g: { ...g(), ...x } });
  host.append(el);

  /** The teacher's chooser. Everyone else is simply shown what was chosen. */
  function choose() {
    const list = h('div.leclist');
    for (const m of index.modules) {
      list.append(h('h3.lecmod', m.title));
      list.append(h('div.lecrow', ...m.lessons.map((l) => h('button.btn.sm', { type: 'button', onclick: () => { s.close(); put({ k: l.key, y: 0, at: Date.now() }); sfx.tap(); } }, `${l.n}. ${l.title}`))));
    }
    const s = sheet(h('div', h('h2', 'What shall we read?'), h('p.muted', { style: { margin: '6px 0 12px' } }, 'Everyone sees the same page, drawn on their own phone. Scroll and they follow you.'), list), { label: 'Choose a lesson' });
  }

  /** Put the chosen lesson on screen. */
  async function draw() {
    const k = g().k; if (dead || k === key) return; key = k;
    view?.destroy?.(); view = null; fill(stage);
    if (!k) { fill(stage, h('div.wrap.narrow.lecwait', h('h1', room.isHost ? 'Choose a lesson' : 'Waiting for the teacher'), h('p.muted', room.isHost ? 'Pick one and the whole class turns to that page.' : 'The lesson will appear here when the teacher picks one.'), room.isHost ? h('button.btn.go.big', { type: 'button', onclick: choose }, icon('book', 20), 'Choose a lesson') : null)); return; }
    const parts = String(k).split('/'); const meta = index.lessons.find((l) => l.key === k); if (!meta) return;
    try { view = await lessonView([parts[0], +parts[1]]); } catch { fill(stage, h('p.wrap', 'That lesson did not load.')); return; }
    if (dead || key !== k) { view?.destroy?.(); view = null; return; }
    view.el.querySelector('.lbar a.ib')?.remove(); stage.append(view.el); view.mount?.(); apply(true); // the arrow back to the module would lead out of the room
  }
  /** Links inside the lesson must not lead out of the class: the teacher turns to the next lesson for everybody, anything else opens beside the room. */
  const onLink = (e) => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); const to = a.getAttribute('href').slice(1).split('-'); if (to[0] === 'l' && room.isHost) return put({ k: `${to[1]}/${to[2]}`, y: 0, at: Date.now() }); if (to[0] === 'l') return toast('The teacher turns the pages here'); window.open(a.href, '_blank', 'noopener'); };
  stage.addEventListener('click', onLink);

  /** Follow the teacher's place on the page, unless this person has scrolled away on their own. */
  function apply(jump) {
    if (room.isHost || !chase) return; const y = +g().y || 0, to = Math.max(0, y * (host.scrollHeight - host.clientHeight));
    if (Math.abs(host.scrollTop - to) < 24) { want = null; return; }
    want = to; clearTimeout(settle); settle = setTimeout(() => { want = null; }, 2600); // a page that never arrives must not freeze the student out
    host.scrollTo({ top: to, behavior: jump || Math.abs(host.scrollTop - to) > host.clientHeight * 2.5 ? 'auto' : 'smooth' });
  }
  /** A student who scrolls by hand stops following, and is offered the way back. */
  const onScroll = () => {
    if (room.isHost) { const y = host.scrollHeight > host.clientHeight ? host.scrollTop / (host.scrollHeight - host.clientHeight) : 0; if (Math.abs(y - sent) > .006) { sent = y; clearTimeout(timer); timer = setTimeout(() => put({ y: +y.toFixed(4), at: Date.now() }), 220); } return; }
    if (want != null) { if (Math.abs(host.scrollTop - want) < 14) { want = null; clearTimeout(settle); } return; } // still our own doing
    if (chase) { chase = false; backB.hidden = false; }
  };
  host.addEventListener('scroll', onScroll, { passive: true });

  const paint = () => {
    fill(head, room.isHost ? h('button.btn.sm', { type: 'button', onclick: choose }, icon('book', 16), g().k ? 'Change the lesson' : 'Choose a lesson') : h('span.lecwho', icon('crown', 15), `${room.player(room.hostId)?.n || 'The teacher'} is leading`), h('span.grow'), backB);
  };
  const offState = room.onState(() => { draw(); apply(false); paint(); }), offPeers = room.onPeers(paint);
  paint(); draw();
  return { destroy() { dead = true; clearTimeout(timer); clearTimeout(settle); host.removeEventListener('scroll', onScroll); offState(); offPeers(); view?.destroy?.(); } };
}
