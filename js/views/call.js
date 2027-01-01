// The lecture bar: the faces and the controls of a live call, laid over whatever the room is doing. It is a layer,
// not a screen, so a class can talk while turning the same 3D model or playing the same round.
import { h, icon, fill, toast, sheet } from '../lib/dom.js';
import { avatar } from '../lib/avatars.js';
import { sfx } from '../lib/sfx.js';
import { callFor, callable, canShare, STEPS } from '../net/call.js';

const names = (L) => L.map((p) => p.n).join(', ');

export function lectureBar(room) {
  const call = callFor(room);
  const strip = h('div.callstrip', { hidden: true }), wall = h('div.cwall'), note = h('p.cnote');
  const big = { id: null, auto: null };
  const tiles = new Map(); // id -> { el, video, stream } kept between paints, so no picture ever restarts
  const btn = h('button.ib.plain.callb', { type: 'button', 'aria-label': 'Lecture call', 'aria-pressed': 'false', onclick: () => (call.live ? hang() : ask()) }, icon('cam', 24));

  const micB = h('button.cb', { type: 'button', onclick: () => { call.mic = !call.mic; sfx.tap(); } });
  const camB = h('button.cb', { type: 'button', onclick: () => { call.cam = !call.cam; sfx.tap(); } });
  const endB = h('button.cb.end', { type: 'button', 'aria-label': 'Leave the call', onclick: () => hang() }, icon('hangup', 22));
  const scrB = h('button.cb', { type: 'button', hidden: true, onclick: async () => { sfx.tap(); if (!call.screen) toast('Choose what to show'); if (!(await call.share())) toast('No screen was chosen'); } }, icon('screen', 22));
  const bar = h('div.cbar', micB, camB, scrB, endB);
  call.told = (t) => toast(t);
  strip.append(wall, note, bar);

  /** A seat: one person's picture, or their avatar when there is nothing to show. */
  function seat(p) {
    let t = tiles.get(p.id);
    if (!t) {
      const video = h('video', { autoplay: true, playsInline: true, muted: p.me });
      const face = h('span.cface'), name = h('b'), marks = h('span.cmarks');
      const el = h('button.cseat', { type: 'button', onclick: () => tap(p) }, video, face, h('span.cname', name, marks));
      tiles.set(p.id, (t = { el, video, face, name, marks, stream: null }));
    }
    if (t.stream !== p.stream) { t.stream = p.stream; t.video.srcObject = p.stream || null; if (p.stream) t.video.play?.().catch(() => {}); }
    const showing = !!(p.stream && p.shown && p.stream.getVideoTracks?.().some((x) => x.readyState === 'live'));
    t.el.classList.toggle('novid', !showing); t.el.classList.toggle('loud', !!p.loud); t.el.classList.toggle('lead', !!p.host); t.el.classList.toggle('floor', !!p.floor);
    t.el.classList.toggle('self', !!p.me); t.el.classList.toggle('scr', showing && p.screen); t.el.classList.toggle('away', !p.here); t.el.classList.toggle('big', big.id === p.id);
    if (!showing && !t.face.firstChild) t.face.append(avatar(p.a, 54));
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
    const show = big.id ? here.filter((p) => p.id === big.id) : here;
    fill(wall, ...show.map(seat)); wall.classList.toggle('one', show.length === 1); wall.dataset.n = Math.min(show.length, 9);
    for (const [id, t] of tiles) if (!here.some((p) => p.id === id)) { t.video.srcObject = null; tiles.delete(id); }
    micB.classList.toggle('off', !call.mic); micB.setAttribute('aria-label', call.mic ? 'Turn the microphone off' : 'Turn the microphone on'); fill(micB, icon(call.mic ? 'mic' : 'micoff', 22));
    camB.classList.toggle('off', !call.cam); camB.setAttribute('aria-label', call.cam ? 'Turn the camera off' : 'Turn the camera on'); fill(camB, icon(call.cam ? 'cam' : 'camoff', 22));
    scrB.hidden = !canShare() || !(room.isHost || room.state?.floor === room.me || call.step.seen === 'all'); scrB.classList.toggle('on', !!call.screen); scrB.setAttribute('aria-label', call.screen ? 'Stop showing your screen' : 'Show your screen');
    const step = call.step, hands = L.filter((p) => p.h && !p.me);
    const mine = L.find((p) => p.me);
    note.textContent = hands.length && room.isHost ? `${names(hands.slice(0, 3))}${hands.length > 3 ? ` and ${hands.length - 3} more` : ''} ${hands.length > 1 ? 'have' : 'has'} a hand up. Tap a face to give the floor.`
      : mine && !mine.stage && !call.open ? 'Only the teacher is heard now. Raise your hand to speak.' : scr && big.id === scr.id ? `${scr.n} shows their screen. Tap it to fill yours.` : call.screen ? 'The class sees your screen.'
        : here.length > 1 ? call.open !== (step.heard === 'all') ? `${here.length} here. Only you and whoever has the floor are heard.` : `${here.length} here. ${step.say}.` : 'Waiting for the others to join.';
  }

  /** What to switch on before joining. The camera is offered, never forced. */
  function ask() {
    if (!callable()) return toast('This browser cannot make calls. Try Chrome or Safari over https.');
    let cam = true, mic = true;
    const camBtn = h('button.btn.go.full', { type: 'button', onclick: () => { cam = !cam; camBtn.classList.toggle('go', cam); fill(camBtn, icon(cam ? 'cam' : 'camoff', 20), cam ? 'Camera on' : 'Camera off'); } }, icon('cam', 20), 'Camera on');
    const micBtn = h('button.btn.go.full', { type: 'button', style: { 'margin-top': '8px' }, onclick: () => { mic = !mic; micBtn.classList.toggle('go', mic); fill(micBtn, icon(mic ? 'mic' : 'micoff', 20), mic ? 'Microphone on' : 'Microphone off'); } }, icon('mic', 20), 'Microphone on');
    const n = room.players().length, step = STEPS.find((s) => n <= s.upto) || STEPS[STEPS.length - 1];
    const s = sheet(h('div', h('h2', 'Join the class'), h('p.muted', { style: { margin: '6px 0 14px' } }, `${step.say}. Your phone sends a copy to each person, so the class gets lighter the fewer cameras are on.`),
      camBtn, micBtn,
      h('button.btn.go.big.full', { type: 'button', style: { 'margin-top': '16px' }, onclick: async () => { s.close(); if (await call.join({ cam, mic })) { sfx.ok(); toast('You are in the class'); } else toast(call.trouble || 'The call could not start'); } }, icon('call', 20), 'Join')), { label: 'Join the class' });
  }
  function hang() { call.leave(); big.id = null; for (const [, t] of tiles) t.video.srcObject = null; tiles.clear(); toast('You left the call'); sfx.tap(); }

  window.__call = call; // for tests, like window.__room beside it
  const off = call.onChange(paint), offPeers = room.onPeers(paint); paint();
  return { btn, strip, destroy() { off(); offPeers(); call.close(); } };
}
