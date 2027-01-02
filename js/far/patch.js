// The difference between two small JSON states, and how to put it back. Rooms send only what changed, which matters on mobile data.
const GONE = '\u0001', obj = x => x !== null && typeof x === 'object' && !Array.isArray(x), same = (a, b) => a === b || (typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b));
export function diff(a, b) {                       // null when nothing changed; lists are always sent whole
  let out = null; const put = (k, v) => { (out ||= {})[k] = v; }; for (const k in b) if (b[k] !== undefined) { if (obj(a[k]) && obj(b[k])) { const d = diff(a[k], b[k]); if (d) put(k, d); } else if (a[k] === undefined || !same(a[k], b[k])) put(k, b[k]); }
  for (const k in a) if (b[k] === undefined && a[k] !== undefined) put(k, GONE); return out;
}
export function patch(a, d) { const out = { ...a }; for (const k in d) if (k !== '__proto__') { const v = d[k]; if (v === GONE) delete out[k]; else out[k] = obj(v) ? patch(obj(out[k]) ? out[k] : {}, v) : v; } return out; }
