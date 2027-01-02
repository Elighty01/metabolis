// For the page that checks a phone: does the class server answer, and does a picture come back from the video server? The same file in Metabolis and PhysioQuest.
import { Line, roomName } from './line.js';
import { echo } from './sfu.js';
const nap = ms => new Promise(f => setTimeout(f, ms)), ways = L => L.filter(s => /^turns?:/.test([s?.urls].flat()[0] || ''));
/** Opens a line to the class server. Gives null when it has not answered after a good minute. say(text) tells what is happening. */
export async function reach(server, say) {
  if (!server) return null; const L = new Line(server, await roomName('k', String(Math.random()))), t = Date.now(); let told = false;
  while (!L.up && Date.now() - t < 80000) { if (!told && Date.now() - t > 3000) { told = true; say('Waking the class server. It sleeps when nobody needs it, so this can take a minute.'); } await nap(150); } if (L.up) return L; L.close(); return null;
}
/** Gives { ok, text }: ok is false when something is missing that is no fault of the phone. */
export async function bigClass(L, say) {
  const so = 'the teacher reaches ten people with live video, and the others hear the voice and see still pictures', ask = ' For the person who runs the class server: ', v = L?.video;
  if (!(L?.can >= 2)) return { ok: false, text: `${L ? 'The class server has an older version that cannot help with calls.' : 'The class server does not answer now.'} Calls then go straight from phone to phone, which is good for a small class. In a big one the teacher needs a strong connection.${L ? ask + 'open bodybase-rooms on render.com, tap Manual Deploy, then Deploy latest commit.' : ''}` };
  if (v?.s !== 'on') return { ok: false, text: { keys: `The video server does not accept the keys of the class server.${ask}compare SFU_APP_ID and SFU_APP_SECRET on render.com with those in Cloudflare.`, page: `The class server does not let this web address use the video server.${ask}add the address to ORIGINS on render.com.`, spent: `The video server has sent all it may this month. Until the 1st, ${so}.` }[v?.s] || `Work, but without a video server: ${so}.${ask}the README of Bodybase says how to add one. It is free.` };
  say('Sending a picture to the video server and back'); const t = await echo({ ask: (op, d) => L.ask(op, d), ice: async () => ways(await L.ice()) }).catch(e => { console.warn('video server', e); return 0; });
  return t ? { ok: true, text: `Work. A moving picture reached the video server and came back after ${t.toFixed(1)} seconds. It has sent ${v.gb} of ${v.of} GB this month.` } : { ok: false, text: 'There is a video server, but this network does not let the phone reach it. Voices and small still pictures go through the class server instead.' };
}
