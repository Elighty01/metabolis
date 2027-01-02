// Read aloud. A Claude voice when the page runs in Claude, otherwise the voice built into the browser.
import { cap } from './caps.js';
import { store } from './store.js';
let cur = null;
export const stopReading = () => { cur?.stop(); cur = null; };
/** blocks: [{el, text}]. Calls onend(finished). */
export async function read(blocks, onend) {
  stopReading();
  let live = true; const mark = (i) => blocks.forEach((b, k) => b.el.classList.toggle('reading', k === i));
  const done = (ok) => { if (!live) return; live = false; mark(-1); cur = null; onend?.(ok); };
  const follow = (i) => { mark(i); blocks[i]?.el.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  const t = await cap('tts');
  if (t) {
    const off = t.onLine?.(({ id, line }) => follow(+(id ?? line)));
    cur = { stop() { t.stop?.(); off?.(); done(false); } };
    try { await t.speak(blocks.map((b, i) => ({ id: String(i), text: b.text.slice(0, 1900), language: 'en' }))); off?.(); done(true); return; }
    catch (e) { off?.(); if (e?.code !== 'not_granted') return done(false); live = true; }
  }
  if (!('speechSynthesis' in window)) return done(false);
  speechSynthesis.cancel(); let i = 0;
  cur = { stop() { speechSynthesis.cancel(); done(false); } };
  const next = () => { if (!live) return; if (i >= blocks.length) return done(true); follow(i); const u = new SpeechSynthesisUtterance(blocks[i++].text); u.lang = 'en-GB'; u.rate = .98 * (store.s.settings.rate || 1); u.onend = next; u.onerror = () => done(false); speechSynthesis.speak(u); };
  next();
}
