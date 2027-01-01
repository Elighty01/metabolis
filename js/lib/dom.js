// Small DOM helpers. h('div.card#id', {onclick}, child, ...) builds an element.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const shuffle = (a, rnd = Math.random) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** A steady number from a text, for seeds. */
export const hashOf = (t) => { let k = 2166136261; for (const c of String(t)) k = Math.imul(k ^ c.codePointAt(0), 16777619); return k >>> 0; };
export const plural = (n, w, p) => `${n} ${n === 1 ? w : p || w + 's'}`;
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function h(sel, ...rest) {
  const m = /^([a-z0-9-]*)((?:[.#][\w-]+)*)$/i.exec(sel), el = document.createElement(m[1] || 'div');
  for (const p of m[2].match(/[.#][\w-]+/g) || []) p[0] === '.' ? el.classList.add(p.slice(1)) : (el.id = p.slice(1));
  for (const r of rest) {
    if (r == null || r === false) continue;
    if (r && typeof r === 'object' && !(r instanceof Node) && !Array.isArray(r)) {
      for (const [k, v] of Object.entries(r)) {
        if (v == null || v === false) continue;
        if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
        else if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) { if (b != null) el.style.setProperty(a, b); }
        else if (k === 'html') el.innerHTML = v;
        else if (k in el && !['list', 'form', 'role'].includes(k) && !k.startsWith('aria')) el[k] = v;
        else el.setAttribute(k, v === true ? '' : v);
      }
    } else for (const c of Array.isArray(r) ? r.flat(9) : [r]) if (c != null && c !== false) el.append(c);
  }
  return el;
}

/** Replaces what is inside an element. Lists are flattened, and null or false is left out. */
export function fill(el, ...kids) { el.replaceChildren(...kids.flat(9).filter((k) => k != null && k !== false)); return el; }

// Chemistry typography: CO2 -> CO₂, HCO3- -> HCO₃⁻, NAD+ -> NAD⁺ … on already escaped text.
const SUB = { '₀': 0, '₁': 1, '₂': 2, '₃': 3, '₄': 4, '₅': 5, '₆': 6, '₇': 7, '₈': 8, '₉': 9 };
const sub = (d) => `<sub>${d}</sub>`, sup = (d) => `<sup>${d}</sup>`;
export function chem(s) {
  return s
    .replace(/\b10\^(-?\d+(?:\.\d+)?)/g, (m, e) => '10' + sup(e.replace('-', '−')))
    .replace(/\bHCO3-/g, 'HCO' + sub(3) + sup('−'))
    .replace(/\bNH4\+/g, 'NH' + sub(4) + sup('+'))
    .replace(/\b(P?CO|PO|SaO|H2O|H|FADH|O|CH|NH|N)(2|3)\b(?![\w+-])/g, (m, a, d) => (a === 'N' || a === 'H') && d === '3' ? m : (a === 'H2O' ? 'H' + sub(2) + 'O' : a) + sub(d))
    .replace(/\bH2CO3\b/g, 'H' + sub(2) + 'CO' + sub(3))
    .replace(/\bH2O\b/g, 'H' + sub(2) + 'O')
    .replace(/\b(Ca|Mg|Zn|Cu|Fe)(2|3)\+/g, (_, a, d) => a + sup(d + '+'))
    .replace(/\b(NADP?|Na|K|H)\+(?!\w)/g, (_, a) => a + sup('+'))
    .replace(/\bCl-(?!\w)/g, 'Cl' + sup('−'))
    .replace(/(\d) e-(?!\w)/g, '$1 e' + sup('−'))
    .replace(/[₀-₉]+/g, (d) => sub([...d].map((c) => SUB[c]).join('')));
}

// Icons are drawn for this app on a 24 px grid.
const I = {
  mic: 'M12 3.2a2.8 2.8 0 0 1 2.8 2.8v5.6a2.8 2.8 0 0 1-5.6 0V6A2.8 2.8 0 0 1 12 3.2zM5.4 11a6.6 6.6 0 0 0 13.2 0M12 17.8V21M8.6 21h6.8',
  micoff: 'M12 3.2a2.8 2.8 0 0 1 2.8 2.8v4M9.2 9.4v2.2a2.8 2.8 0 0 0 4.3 2.4M5.4 11a6.6 6.6 0 0 0 10 5.7M12 17.8V21M8.6 21h6.8M3.6 3.6l16.8 16.8',
  cam: 'M4 7h9.2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM15.2 12l6.3-3.4v6.8L15.2 12z',
  camoff: 'M9.6 7h3.6a2 2 0 0 1 2 2v3.4M15.2 12l6.3-3.4v6.8l-3-1.6M13.6 17H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2M3.6 3.6l16.8 16.8',
  call: 'M6.6 3.6h2.2l1.7 4.3-2.1 1.4a12.4 12.4 0 0 0 6.3 6.3l1.4-2.1 4.3 1.7v2.2a2.7 2.7 0 0 1-3 2.7C10.2 19.6 4.4 13.8 3.9 6.6a2.7 2.7 0 0 1 2.7-3z',
  hangup: 'M2.6 14.3c0-3.9 4.2-6.3 9.4-6.3s9.4 2.4 9.4 6.3c0 1.6-.6 2.4-1.6 2.4-1.3 0-2.5-.4-2.8-1.4l-.5-1.6c-.2-.7-.8-1-1.5-1.1a21 21 0 0 0-6 0c-.7.1-1.3.4-1.5 1.1l-.5 1.6c-.3 1-1.5 1.4-2.8 1.4-1 0-1.6-.8-1.6-2.4z',
  board: 'M3 4.5h18v12H3zM12 16.5V21M8 21h8M8 12.5l3-3 2.5 2 2.5-3.5',
  learn: 'M4 6.5C6.5 5 9.5 5 12 6.5v13C9.5 18 6.5 18 4 19.5zM20 6.5C17.5 5 14.5 5 12 6.5v13c2.5-1.5 5.5-1.5 8 0z',
  lab: 'M9 3h6M10 3v6.2L4.8 18a2 2 0 0 0 1.7 3h11a2 2 0 0 0 1.7-3L14 9.2V3M7.3 14h9.4',
  play: 'M7 5.5v13l11-6.5z', game: 'M7 8h10a4.5 4.5 0 0 1 4.4 5.4l-.6 3a2.4 2.4 0 0 1-4.3.9L15 15H9l-1.5 2.3a2.4 2.4 0 0 1-4.3-.9l-.6-3A4.5 4.5 0 0 1 7 8zM8 10.5v3M6.5 12h3M15.5 11h.01M17.5 13h.01',
  review: 'M8 7h11a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19H8a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 8 7zM3.5 16V6A2 2 0 0 1 5.5 4H17',
  me: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.8-3.6 3.8-5.5 7.5-5.500s6.7 1.9 7.5 5.5',
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18', check: 'M5 12.500l4.5 4.500L19 7.5', plus: 'M12 5v14M5 12h14',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', shrink: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  sound: 'M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM15.5 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11', mute: 'M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM16 10l4.5 4.500M20.5 10L16 14.5',
  chat: 'M4 5.500h16v11H11l-4.5 3.500v-3.500H4z', people: 'M9 11.500a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 19.500c.6-3 3-4.7 6.5-4.700s5.9 1.7 6.5 4.700M16 5a3.3 3.3 0 0 1 0 6.200M18 15.200c1.9.6 3.1 2 3.5 4.3',
  hand: 'M8 12V5.500a1.3 1.3 0 0 1 2.6 0V11M10.6 10.500V4a1.3 1.3 0 0 1 2.6 0v6.500M13.2 10.500V5a1.3 1.3 0 0 1 2.6 0v7M15.8 8.500a1.3 1.3 0 0 1 2.6 0V15a6 6 0 0 1-6 6c-2.7 0-4-1.2-5.2-3.300L4.7 13.600a1.3 1.3 0 0 1 2.2-1.400L8 13.5',
  flame: 'M12 3c.5 3-3.5 5-3.5 9a3.5 3.5 0 0 0 1.3 2.700C9.5 12.5 11 11.5 11.8 10c2 1.7 4.2 3.6 4.2 6.200A4.7 4.7 0 0 1 11.3 21 5.8 5.8 0 0 1 5.5 15C5.5 9.5 10.5 8 12 3z',
  star: 'M12 3.500l2.6 5.5 6 .8-4.4 4.2 1.1 6L12 17l-5.3 3 1.1-6L3.4 9.800l6-.8z', bolt: 'M13 3L5 13.500h6L10 21l9-11.500h-6z', heart: 'M12 20S4 15 4 9.200A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.200C20 15 12 20 12 20z',
  spark: 'M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3', search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.500L20.5 20.5', share: 'M12 14.500V3.500M8 7l4-4 4 4M5 12.500v7h14v-7', link: 'M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.300L12 6.300M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.700l1-1',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1.2-1.5-3.2-2.3.6-1.5-1.5.4-2.300L13 3.5 12 5.500l-1 0L9.9 3.5 6.9 4.400l.4 2.3-1.5 1.5-2.3-.6L2 10.8 4 12l0 .1-2 1.3 1.5 3.2 2.3-.6 1.5 1.5-.4 2.3 3 .9 1.1-2h1l1.1 2 3-.9-.4-2.3 1.5-1.5 2.3.6L22 13.400z',
  rotate: 'M19.5 12a7.5 7.5 0 1 1-2.4-5.500M17.5 3v4h-4', eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', crown: 'M4 17.500h16M4 7l4 4 4-6 4 6 4-4-1.5 8h-13z', trophy: 'M7.5 4h9v5a4.5 4.5 0 0 1-9 0zM7.5 5.500H4.500c0 3 1 4.5 3.3 4.700M16.5 5.500h3c0 3-1 4.5-3.3 4.700M12 13.500V17M8.5 20h7M10 17h4',
  stop: 'M7 7h10v10H7z', pause: 'M8.5 6v12M15.5 6v12', molecule: 'M8 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM17 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM13 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM9.2 7.700l2.6 6.500M15.7 9.500l-1.6 4.800M10.4 6l4.7 1.5', map: 'M5 5a2 2 0 1 0 0 .1M19 12a2 2 0 1 0 0 .1M5 19a2 2 0 1 0 0 .1M7 5h7a3.5 3.5 0 0 1 0 7H17M17 12H9.500a3.5 3.5 0 0 0 0 7H12', dice: 'M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01',
  pen: 'M4 20l1-4.500L16.500 4a2 2 0 0 1 3 0l.5.500a2 2 0 0 1 0 3L8.500 19zM14.500 6l3.500 3.500', bulb: 'M9 17.500h6M10 20.500h4M8.500 14.500a6 6 0 1 1 7 0c-.7.5-1 1.200-1 2h-5c0-.8-.3-1.500-1-2z', book: 'M12 6.500C10 5 7 4.500 4 5v13.500c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500V20',
  offline: 'M12 4v11M8 11.500l4 4 4-4M5 19.500h14', steth: 'M6 3.500H4.500v5a4.5 4.5 0 0 0 9 0v-5H12M9 13v2.500a4.5 4.5 0 0 0 9 0V13M18 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', home: 'M4 11.500L12 4l8 7.500V20h-5.500v-5h-5v5H4z',
  hex: 'M12 2.800l8 4.600v9.200l-8 4.600-8-4.600V7.400zM4.300 14.500h15.400', undo: 'M8.500 5L4 9.500 8.500 14M4.500 9.500H14a5 5 0 0 1 0 10h-4', wipe: 'M5 19.500h14M7 16l8.500-11 4 3-8.500 11M10.500 11.500l4 3', screen: 'M3.500 5h17v11.500h-17zM8 20h8M12 13.500V8M9.500 10L12 7.500l2.500 2.500', save: 'M5 4h11l3 3v13H5zM8.500 4v5h6V4M8 20v-6h8v6', duel: 'M4 4l10.500 10.500M4 4v3.500M4 4h3.500M20 4L9.500 14.500M20 4v3.500M20 4h-3.500M13 16l3.500-3.500M16 15l4 4M11 16l-3.500-3.500M8 15l-4 4',
};
export function icon(name, size = 22) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<path d="${I[name] || I.spark}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
  return s;
}

/** Lets long enzyme names break where a chemist would break them. */
export const soft = (s) => s.replace(/(phospho|phosphoenol|fructo|glycero|glycer(?=ate|al)|dehydro|carboxy|amino|trans(?=ferase|ketolase|aldolase)|hydroxy|methyl(?=malo|ene|trans)|gluco(?=mutase|kinase|syl|cere)|galacto|uridyl|porpho|bilino|copro|argino|ornithine|succinyl|succino|acetyl|malonyl|crotonyl|proto|sphingo|hydro(?=lase)|synthe|isome|reduc|decarb|oxygen|pyro)(?=[a-z]{3})/gi, '$1\u00ad');

let toastBox;
export function toast(msg, kind = '') {
  toastBox ??= document.body.appendChild(h('div#toasts', { role: 'status', 'aria-live': 'polite' }));
  const t = h('div.toast' + (kind ? '.' + kind : ''), msg); toastBox.append(t);
  setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3000);
}

/** Bottom sheet on phones, centred dialog on wide screens. Returns { el, close }. */
export function sheet(content, { label = 'Dialog', onclose, wide } = {}) {
  const prev = document.activeElement;
  const box = h('dialog.sheet' + (wide ? '.wide' : ''), { 'aria-label': label }, h('button.sheet-x', { type: 'button', 'aria-label': 'Close', onclick: () => close() }, icon('close')), content);
  const close = () => { if (!box.isConnected) return; box.close(); box.remove(); onclose?.(); prev?.focus?.({ preventScroll: true }); };
  box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
  document.body.append(box); box.showModal();
  return { el: box, close };
}
