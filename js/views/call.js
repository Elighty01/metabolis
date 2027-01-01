// The lecture bar: the faces and the controls of a live call, laid over whatever the room is doing. It is a layer,
// not a screen, so a class can talk while turning the same 3D model or playing the same round.
import { h, icon, fill, toast, sheet } from '../lib/dom.js';
import { avatar } from '../lib/avatars.js';
import { sfx } from '../lib/sfx.js';
import { callFor, callable, canShare, canSpeak, stepFor, wakeServer } from '../net/call.js';

const names = (L) => L.map((p) => p.n).join(', ');
const MANY = 6; // above this many people the wall shows the teacher large, and of the others only as many as fit
// who comes first on a full wall: a shared screen, the teacher, whoever has the floor, me, raised hands, then the rest. The first three are shown large when there is a picture of them
const rank = (p) => (p.me ? 3 : p.screen && p.shown ? 0 : p.host ? 1 : p.floor ? 2 : p.h ? 4 : p.shown ? 5 : 6), large = (p) => rank(p) < 3 && p.shown;

export function lectureBar(room) {
  const call = callFor(room);
  const strip = h('div.callstrip', { hidden: true }), wall = h('div.cwall'), note = h('p.cnote');
  const big = { id: null, auto: null };
  const tiles = new Map(); // id -> { el, video, stream } kept between paints, so no picture ever restarts
  if (room.wire?.media && callable()) wakeServer();
  const btn = h('button.ib.plain.callb', { type: 'button', 'aria-label': 'Lecture call', 'aria-pressed': 'false', onclick: () => (call.live ? hang() : ask()) }, icon('cam', 24));

  const micB = h('button.cb', { type: 'button', onclick: () => { call.mic = !call.mic; sfx.tap(); } });
  const camB = h('button.cb', { type: 'button', onclick: () => { call.cam = !call.cam; sfx.tap(); } });
  const endB = h('button.cb.end', { type: 'button', 'aria-label': 'Leave the call', onclick: () => hang() }, icon('hangup', 22));
  const scrB = h('button.cb', { type: 'button', hidden: true, onclick: async () => { sfx.tap(); if (!call.screen) toast('Choose what to show'); if (!(await call.share())) toast('No screen was chosen'); } }, icon('screen', 22));
  const hearB = h('button.btn.go.chear', { type: 'button', hidden: true, onclick: () => call.unlock() }, icon('sound', 20), 'Tap to hear the class'), moreB = h('button.cseat.cmore', { type: 'button', onclick: () => document.querySelector('.faces')?.click() });
  const bar = h('div.cbar', micB, camB, scrB, endB);
  call.told = (t) => toast(t);
  strip.append(wall, note, hearB, bar);

  /** A seat: one person's picture, or their avatar when there is nothing to show. */
  function seat(p) {
    let t = tiles.get(p.id);
    if (!t) {
      const video = h('video', { autoplay: true, playsInline: true, muted: true }), still = h('img.cstill', { alt: '', hidden: true }); // voices play elsewhere, see call.js
      const face = h('span.cface'), name = h('b'), marks = h('span.cmarks');
      const el = h('button.cseat', { type: 'button', onclick: () => tap(p) }, still, video, face, h('span.cname', name, marks));
      video.muted = true; tiles.set(p.id, (t = { el, video, still, face, name, marks, stream: null, key: '' }));
    }
    if (t.stream !== p.stream) { t.stream = p.stream; t.video.srcObject = p.stream || null; if (p.stream) t.video.play?.().catch(() => {}); }
    const showing = !!(p.stream && p.shown && p.stream.getVideoTracks?.().some((x) => x.readyState === 'live'));
    const pic = !showing && p.shown && p.still; if (pic && t.still.src !== pic) t.still.src = pic; if (t.still.hidden !== !pic) t.still.hidden = !pic;
    t.el.classList.toggle('novid', !showing); t.el.classList.toggle('pic', !!pic); t.el.classList.toggle('loud', !!p.loud); t.el.classList.toggle('lead', !!p.host); t.el.classList.toggle('floor', !!p.floor);
    t.el.classList.toggle('self', !!p.me); t.el.classList.toggle('scr', showing && p.screen); t.el.classList.toggle('away', !p.here); t.el.classList.toggle('big', big.id === p.id);
    if (!showing && !t.face.firstChild) t.face.append(avatar(p.a, 54)); const key = [p.me, p.n, p.here, p.audible, !!p.h, p.host].join('|'); if (key === t.key) return t.el; t.key = key;
    t.name.textContent = p.me ? 'You' : p.n;
    fill(t.marks, p.here && !p.audible ? icon('micoff', 15) : null, p.h ? icon('hand', 15) : null, p.host ? icon('crown', 15) : null);
    t.el.setAttribute('aria-label', `${p.me ? 'You' : p.n}${p.host ? ', leads the class' : ''}${p.h ? ', hand up' : ''}`);
    return t.el;
  }

  /** Tapping a seat makes it fill the wall. The teacher is also offered the floor to give. */
  function tap(p) {
    p = call.seats().find((x) => x.id === p.id) || p; if (p.screen && !p.me && big.id === p.id) { const v = tiles.get(p.id)?.video; (v?.requestFullscreen || v?.webkitEnterFullscreen)?.call(v); return; } // a shared screen fills the phone
    if (!room.isHost || p.me) { big.id = big.id === p.id ? null : p.id; sfx.tap(); return paint(); }
    const has = room.state?.floor === p.id;
    const s = sheet(h('div', h('h2', p.n), h('p.muted', { style: { margin: '6px 0 14px' } }, has ? 'They have the floor, so everyone can see and hear them.' : 'Give them the floor and the whole class will see and hear them, however big it is.'),
      h('button.btn.go.full', { type: 'button', onclick: () => { s.close(); call.floorTo(has ? null : p.id); toast(has ? `${p.n} steps back` : `${p.n} has the floor`); } }, has ? 'Take the floor back' : 'Give them the floor'),
      h('button.btn.full', { type: 'button', style: { 'margin-top': '8px' }, onclick: () => { s.close(); big.id = big.id === p.id ? null : p.id; paint(); } }, big.id === p.id ? 'Show everyone again' : 'Show only them'),
      p.mic ? h('button.btn.full', { type: 'button', style: { 'margin-top': '8px' }, onclick: () => { s.close(); room.send('hush', p.id); toast(`${p.n}’s microphone goes off`); } }, icon('micoff', 20), 'Turn their microphone off') : null,
      h('button.btn.full', { type: 'button', style: { 'margin-top': '8px' }, onclick: () => { s.close(); room.pass(p.id); toast(`${p.n} leads now`); } }, 'Let them lead the room')), { label: p.n });
  }

  function paint() {
    btn.hidden = !room.wire?.media || !callable();
    btn.setAttribute('aria-pressed', String(call.live)); btn.classList.toggle('on', call.live);
    strip.hidden = !call.live; if (!call.live) return;
    const L = call.seats(), here = L.filter((p) => p.here), scr = here.find((p) => p.screen && !p.me); if (scr && big.auto !== scr.id) big.id = big.auto = scr.id; else if (!scr && big.auto) { if (big.id === big.auto) big.id = null; big.auto = null; } // a shared screen is what everybody wants to see
    if (big.id && !here.some((p) => p.id === big.id)) big.id = null;
    const many = !big.id && here.length > MANY, wide = matchMedia('(min-width:700px)').matches, line = many ? here.slice().sort((a, b) => rank(a) - rank(b)) : here, n = line.filter(large).length, room4 = n ? n + (wide ? 11 : 5) : wide ? 22 : 10, show = big.id ? here.filter((p) => p.id === big.id) : line.slice(0, many && line.length > room4 ? room4 - 1 : 99), rest = here.length - show.length;
    const els = show.map(seat); if (many && rest) { moreB.textContent = `+${rest}`; moreB.setAttribute('aria-label', `${rest} more people`); els.push(moreB); } if (els.length !== wall.children.length || els.some((e, i) => e !== wall.children[i])) wall.replaceChildren(...els);
    wall.classList.toggle('one', show.length === 1); wall.classList.toggle('many', many); wall.dataset.n = Math.min(show.length, 9); hearB.hidden = !call.blocked;
    call.look(show.filter((p) => p.shown && !p.me).map((p) => p.id), show.length < 3);
    for (const [id, t] of tiles) if (!here.some((p) => p.id === id)) { t.video.srcObject = null; tiles.delete(id); }
    micB.classList.toggle('off', !call.mic); micB.setAttribute('aria-label', call.mic ? 'Turn the microphone off' : 'Turn the microphone on'); fill(micB, icon(call.mic ? 'mic' : 'micoff', 22));
    camB.classList.toggle('off', !call.cam); camB.setAttribute('aria-label', call.cam ? 'Turn the camera off' : 'Turn the camera on'); fill(camB, icon(call.cam ? 'cam' : 'camoff', 22));
    scrB.hidden = !canShare() || !(room.isHost || room.state?.floor === room.me || call.step.seen === 'all'); scrB.classList.toggle('on', !!call.screen); scrB.setAttribute('aria-label', call.screen ? 'Stop showing your screen' : 'Show your screen');
    const step = call.step, hands = L.filter((p) => p.h && !p.me && !p.floor);
    const mine = L.find((p) => p.me);
    note.textContent = hands.length && room.isHost ? `${names(hands.slice(0, 3))}${hands.length > 3 ? ` and ${hands.length - 3} more` : ''} ${hands.length > 1 ? 'have' : 'has'} a hand up. Tap a face to give the floor.`
      : mine && !mine.stage && !call.open ? 'Only the teacher is heard now. Raise your hand to speak.' : scr && big.id === scr.id ? `${scr.n} shows their screen. Tap it to fill yours.` : call.far?.weak ? 'Your connection is weak just now, so pictures stand still. The voices come first.' : call.screen ? 'The class sees your screen.'
        : here.length > 1 ? call.open !== (step.heard === 'all') ? `${here.length} here. Only you and whoever has the floor are heard.` : `${here.length} here. ${step.say}.` : 'Waiting for the others to join.';
  }

  /** What to switch on before joining. The camera is offered, never forced. */
  function ask() {
    if (!callable()) return toast('This browser cannot make calls. Try Chrome or Safari over https.');
    const n = room.players().length, step = stepFor(n), small = canSpeak() && (room.isHost || n <= MANY); let cam = small, mic = small; // in a big class people come in to listen, and switch on what they need later
    const camBtn = h('button.btn.full' + (cam ? '.go' : ''), { type: 'button', onclick: () => { cam = !cam; camBtn.classList.toggle('go', cam); fill(camBtn, icon(cam ? 'cam' : 'camoff', 20), cam ? 'Camera on' : 'Camera off'); say(); } }, icon(cam ? 'cam' : 'camoff', 20), cam ? 'Camera on' : 'Camera off');
    const micBtn = h('button.btn.full' + (mic ? '.go' : ''), { type: 'button', style: { 'margin-top': '8px' }, onclick: () => { mic = !mic; micBtn.classList.toggle('go', mic); fill(micBtn, icon(mic ? 'mic' : 'micoff', 20), mic ? 'Microphone on' : 'Microphone off'); say(); } }, icon(mic ? 'mic' : 'micoff', 20), mic ? 'Microphone on' : 'Microphone off');
    const word = h('span'), say = () => { word.textContent = cam || mic ? 'Join' : 'Join and listen'; }; say();
    const s = sheet(h('div', h('h2', 'Join the class'), h('p.muted', { style: { margin: '6px 0 14px' } }, `${step.say}. ${!canSpeak() ? 'This browser has no microphone for the page, but you can listen and watch. To speak, open the page in Chrome or Safari.' : small ? 'You can switch both on and off at any time.' : 'You can switch both on later.'} Nothing is recorded.`),
      canSpeak() ? camBtn : null, canSpeak() ? micBtn : null,
      h('button.btn.go.big.full', { type: 'button', style: { 'margin-top': '16px' }, onclick: async () => { s.close(); if (await call.join({ cam, mic })) { sfx.ok(); toast(call.trouble ? `You are in the class and can listen. ${call.trouble}` : 'You are in the class'); } else toast(call.trouble || 'The call could not start'); } }, icon('call', 20), word)), { label: 'Join the class' });
  }
  function hang() { call.leave(); big.id = null; for (const [, t] of tiles) t.video.srcObject = null; tiles.clear(); toast('You left the call'); sfx.tap(); }

  window.__call = call; // for tests, like window.__room beside it
  const off = call.onChange(paint), offPeers = room.onPeers(paint); paint();
  return { btn, strip, destroy() { off(); offPeers(); call.close(); } };
}
