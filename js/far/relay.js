// Voices and small pictures through the class server, for the people a phone cannot reach directly. This file, voiceline.js and voicebox.js are the same in Bodybase, Metabolis and PhysioQuest.
// The work is done elsewhere: voiceline.js (a worker: codec and connection) and voicebox.js (the sound thread). This file starts them and connects them.

export class Relay {
  /** on.sound() gives the page's AudioContext, and on.codec says where voice.wasm is, when it is not in ../vendor. The others are told what comes in: voice, picture, state, key */
  constructor(on) { this.on = on; this.a = []; this.v = []; this.gaps = {}; this.up = this.down = 0; this.ok = null; }      // ok: null while connecting, true, false when the server may not pass on anything more
  get live() { return !!this.w; }
  start(at) {                                      // at: { url, room, id, key }
    this.at = at; if (this.w) return this.w.postMessage({ t: 'open', at }); const w = this.w = new Worker(new URL('./voiceline.js', import.meta.url), { type: 'module' });
    w.onmessage = e => { const m = e.data; if (m.t === 'pic') this.on.picture?.(m.id, new Blob([m.jpg], { type: 'image/jpeg' })); else if (m.t === 'count') { this.up = m.up; this.down = m.down; } else if (m.t === 'on') { this.ok = !!m.ok; this.on.state?.(); } else if (m.t === 'key') this.on.key?.(); else if (m.t === 'off') { this.ok = null; this.on.state?.(); } else if (m.t === 'fail') { console.error('voice line:', m.why); this.ok = false; this.on.state?.(); } }; w.onerror = e => { console.error('voice line', e.message); this.ok = false; this.on.state?.(); };
    w.postMessage({ t: 'open', at, codec: String(this.on.codec || new URL('../vendor/voice.wasm', import.meta.url)) });
  }
  async box() { const c = this.on.sound(); await (this.loaded ||= c.audioWorklet.addModule(new URL('./voicebox.js', import.meta.url))); return c; }
  want(a, v) {                                     // whose voice and whose picture this phone needs from the server
    if (a.join() === this.a.join() && v.join() === this.v.join()) return; this.a = a; this.v = v; this.w?.postMessage({ t: 'want', a, v }); if (a.length && !this.mouth) this.listen();
  }
  async listen() {
    this.mouth = {}; try { const c = await this.box(), n = new AudioWorkletNode(c, 'bb-mouth', { numberOfInputs: 0, outputChannelCount: [1] }), ch = new MessageChannel(), d = c.createMediaStreamDestination(); if (!this.w) return void (this.mouth = null); n.port.postMessage({ port: ch.port1 }, [ch.port1]); this.w.postMessage({ t: 'mouth', port: ch.port2 }, [ch.port2]);
      n.port.onmessage = e => { this.gaps = Object.fromEntries(e.data.map(([id, ms, gaps, need]) => [id, { ms, gaps, need }])); }; n.connect(d); this.mouth = { n, d }; this.on.voice?.(d.stream); } catch (e) { console.error('voice line', e); this.mouth = null; this.ok = false; this.on.state?.(); }
  }
  async speak(track) {                             // the microphone, or null to stop
    if ((track || null) === (this.track || null)) return; this.track = track || null; this.ear?.n.port.postMessage({ end: 1 }); this.ear?.s.disconnect(); this.ear = null; this.w?.postMessage({ t: 'speak', on: !!track }); if (!track || !this.w) return;
    try { const c = await this.box(); if (this.track !== track || !this.w) return; const s = c.createMediaStreamSource(new MediaStream([track])), n = new AudioWorkletNode(c, 'bb-ear', { numberOfOutputs: 0 }), ch = new MessageChannel(); n.port.postMessage({ port: ch.port1 }, [ch.port1]); this.w.postMessage({ t: 'ear', port: ch.port2 }, [ch.port2]); s.connect(n); this.ear = { s, n }; } catch (e) { console.error('voice line', e); }
  }
  async picture(video, box) {                      // one small picture of the camera, about 2 KB
    const W = video.videoWidth, H = video.videoHeight; if (!W || !this.w) return; const k = box / Math.max(W, H), c = this.cv ||= document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k); c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
    const b = await new Promise(f => c.toBlob(f, 'image/jpeg', .45)); if (!b || !this.w) return; const jpg = await b.arrayBuffer(); this.w?.postMessage({ t: 'pic', jpg }, [jpg]);
  }
  end() { this.speak(null); this.mouth?.n?.port.postMessage({ end: 1 }); this.mouth?.n?.disconnect(); this.mouth = null; this.w?.postMessage({ t: 'close' }); const w = this.w; this.w = null; setTimeout(() => w?.terminate(), 300); this.a = []; this.v = []; this.ok = null; }
}
