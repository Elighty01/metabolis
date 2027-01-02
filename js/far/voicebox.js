// The sound thread of a call, for voices that travel through the class server.
// "ear" cuts the microphone into parcels of 60 ms at 16 000 samples a second. "mouth" plays everybody's voice, each with a small buffer against gaps.
const RATE = 16000, PARCEL = 960, STEPS = 64;

// changes the number of samples a second without hiss: every new sample is a weighted sum of its neighbours
class Resampler {
  constructor(from, to) {
    this.step = from / to; const wide = Math.max(1, from / to), cut = Math.min(1, to / from) * .95, half = this.half = Math.ceil(9 * wide), n = this.n = half * 2; this.k = new Float32Array((STEPS + 1) * n);
    for (let s = 0; s <= STEPS; s++) { let sum = 0; for (let j = 0; j < n; j++) { const x = j - half + 1 - s / STEPS, w = Math.abs(x) >= half ? 0 : .5 + .5 * Math.cos(Math.PI * x / half), y = x === 0 ? cut : Math.sin(Math.PI * cut * x) / (Math.PI * x); sum += this.k[s * n + j] = y * w; } for (let j = 0; j < n; j++) this.k[s * n + j] /= sum; }
  }
  at(ring, mask, t) { const i = Math.floor(t), s = Math.round((t - i) * STEPS) * this.n, first = i - this.half + 1; let y = 0; for (let j = 0; j < this.n; j++) y += ring[first + j & mask] * this.k[s + j]; return y; }
}

class Ear extends AudioWorkletProcessor {
  constructor() { super(); this.r = new Resampler(sampleRate, RATE); this.ring = new Float32Array(8192); this.w = 0; this.t = 64; this.out = new Float32Array(PARCEL); this.n = 0; this.on = true; this.port.onmessage = e => { if (e.data.port) this.to = e.data.port; if (e.data.end) this.on = false; }; }
  process(inputs) {
    const I = inputs[0]; if (!I.length) return this.on; const len = I[0].length; for (let i = 0; i < len; i++) { let v = 0; for (const c of I) v += c[i]; this.ring[this.w++ & 8191] = v / I.length; }
    while (this.t + this.r.half < this.w) { this.out[this.n++] = this.r.at(this.ring, 8191, this.t); this.t += this.r.step; if (this.n === PARCEL) { this.to?.postMessage(this.out, [this.out.buffer]); this.out = new Float32Array(PARCEL); this.n = 0; } }
    return this.on;
  }
}

const SIZE = 65536, ms = x => x * RATE / 1000;     // up to four seconds of each voice
class Mouth extends AudioWorkletProcessor {
  constructor() { super(); this.r = new Resampler(RATE, sampleRate); this.V = new Map(); this.on = true; this.count = 0; this.port.onmessage = e => { const m = e.data; if (m.port) (this.from = m.port).onmessage = x => this.hear(x.data); if (m.end) this.on = false; }; }
  hear([id, pcm, last]) {                          // last: the speaker has paused, so running dry now is not a gap
    let v = this.V.get(id); if (!v) this.V.set(id, v = { ring: new Float32Array(SIZE), w: 64, t: 64, play: false, need: ms(110), gain: 0, gaps: 0, last: false, calm: 0 }); if (pcm) { for (let i = 0; i < pcm.length; i++) v.ring[v.w++ & SIZE - 1] = pcm[i]; } v.last = !!last; v.seen = currentTime;
    const have = v.w - v.t; if (have > ms(2600)) v.t = v.w - v.need;      // far behind after a long stop: go on from now
  }
  process(_, outputs) {
    const O = outputs[0][0], n = O.length, half = this.r.half;
    for (const [id, v] of this.V) {
      let have = v.w - v.t - half; if (!v.play) { if (have >= v.need || v.last && have > 0) v.play = true; else { if (currentTime - v.seen > 30) this.V.delete(id); continue; } }
      const late = have - v.need, step = this.r.step * (late > ms(600) ? 1.2 : late > ms(170) ? 1.07 : 1), end = v.t + n * step;      // a voice that has fallen behind talks a little faster until it has caught up
      for (let i = 0; i < n; i++) { const dry = v.t + half >= v.w; v.gain += ((dry ? 0 : 1) - v.gain) * .04; if (v.gain > .0005) O[i] += this.r.at(v.ring, SIZE - 1, Math.min(v.t, v.w - half - 1)) * v.gain; if (!dry) v.t += step; }
      if (v.t + half >= v.w) { if (v.gain < .01 || end > v.w + n * 2) { v.play = false; v.gain = 0; if (!v.last) { v.gaps++; v.need = Math.min(ms(420), v.need * 1.4); v.calm = 0; } } } else if (++v.calm > 4000) { v.calm = 0; v.need = Math.max(ms(90), v.need * .85); }      // no gap for ten seconds or so: a shorter buffer will do
    }
    for (let i = 0; i < n; i++) O[i] = O[i] > 1 ? 1 : O[i] < -1 ? -1 : O[i]; for (let c = 1; c < outputs[0].length; c++) outputs[0][c].set(O);
    if (++this.count > 340) { this.count = 0; this.port.postMessage([...this.V].map(([id, v]) => [id, Math.round((v.w - v.t) / RATE * 1000), v.gaps, Math.round(v.need / RATE * 1000)])); } return this.on;
  }
}
registerProcessor('bb-ear', Ear); registerProcessor('bb-mouth', Mouth);
