// Under every lesson: a tutor to ask, and a question board for the class. Inside Claude the tutor is Claude. Everywhere else the course
// itself answers, and a button takes the question to Claude.
import { h, icon, toast, fill, chem, esc } from '../lib/dom.js';
import { markdown } from '../lib/md.js';
import { molNames } from '../lib/content.js';
import { cap, inClaude } from '../lib/caps.js';
import { SITE } from '../config.js';

const RULES = (title, text) => `You are the tutor inside ${SITE.name}, a medical biochemistry course for medical and health students. The student has just read the lesson below. Help them with it and with the biochemistry and physiology close to it.
Rules: British spelling, plain words, short sentences. At most 130 words unless they ask for more. Say so when something goes beyond the lesson. If you are not sure, say so, and never invent a reference. If they ask about treating a real person, say that this course is for study and that a clinician must decide. Use bold for one key term at most, and a list only for steps. No headings.

LESSON: ${title}

${text}`;
const ASK = [
  ['Explain it more simply', 'Explain the main idea of this lesson again, more simply, with one everyday comparison.'],
  ['Another problem like this', 'Give me one new problem in the style of the worked example in this lesson, with other numbers or another patient. Do not show the solution. Wait for my answer, then check it step by step.'],
  ['Give me a patient', 'Tell me about one patient, in three sentences, whose illness this lesson explains. Then ask me one question about it and wait for my answer.'],
  ['Viva me', 'Give me an oral exam on this lesson. Ask one question at a time and wait. After each answer say what was right, what was missing, and give a mark out of 5. After four questions give the total and tell me what to read again. Start with the first question now.'],
  ['Where do people slip up?', 'What do students most often get wrong about this in exams? Give three traps, each with the right version.'],
];
const PART = {
  md: (n) => n.text, box: (n) => `(${n.title || n.kind}) ${n.text}`, figure: (n) => (n.caption ? `(Illustration) ${n.caption}` : ''),
  example: (n) => `(Worked example: ${n.title}) ${n.text}\n${n.steps.map((s, i) => `${i + 1}. ${s.text}`).join('\n')}`,
  case: (n) => `(True story: ${n.title}) ${n.text}\n${n.steps.map((s) => `${s.h}: ${s.text}`).join('\n')}`,
};
const lessonText = (doc) => doc.nodes.map((n) => PART[n.t]?.(n) || '').filter(Boolean).join('\n\n').replace(/\[\[([a-z0-9]+)(?:\\?\|([^\]]+))?\]\]/g, (_, a, b) => b || a).replace(/\{\{([^}|]+)(?:\|[^}]+)?\}\}/g, '$1').slice(0, 15000);

const LANG = ['Nigerian Pidgin', 'Yoruba', 'Hausa', 'Igbo', 'French', 'Arabic', 'Swahili', 'Spanish', 'Portuguese', 'Hindi'];
const LK = 'metabolis:lang', mine = () => { try { const l = localStorage.getItem(LK); return LANG.includes(l) ? l : ''; } catch { return ''; } }, inLang = (l) => (l ? ` Please answer in ${l}, and keep the scientific names in English.` : '');
/** The language for Claude's answers. The course itself stays in English. */
function langPick(on) { const s = h('select.field', { 'aria-label': 'Language of the answers', onchange: () => { try { localStorage.setItem(LK, s.value); } catch { /* it then counts for this page only */ } on?.(s.value); } }, h('option', { value: '' }, 'Answers in English'), LANG.map((l) => h('option', { value: l, selected: l === mine() }, `Answers in ${l}`))); return s; }

/** What the course says about a question, as part of a talk. */
async function fromCourse(q, here) {
  const { answer } = await import('../lib/answer.js'), A = await answer(q, here), out = []; if (A.word) out.push(h('p', h('b', { html: chem(esc(A.word[0])) }), h('span', { html: '. ' + chem(esc(A.word[1])) })));
  if (A.mol) out.push(h('p', h('b', { html: chem(esc(A.mol.n)) }), h('span', { html: '. ' + chem(esc(A.mol.w)) + ' ' }), h('a', { href: '#mol-' + A.mol.id }, 'See it in 3D')));
  for (const f of A.from) out.push(h('div.quote', h('div', { html: markdown(f.text, molNames) }), h('p.small', f.l.key === here ? 'From this lesson' : ['From ', h('a', { href: `#l-${f.l.m.id}-${f.l.n}` }, f.l.title)])));
  return out.length ? out : [h('p', 'The course has nothing on that. Try one or two exact words, such as lactate or porphyria, or take the question to Claude.')];
}
/** The tutor without Claude: it looks the question up in all 66 lessons, on this device. */
function lookUp(L) {
  const log = h('div.talk', { 'aria-live': 'polite' }), f = h('input.field', { type: 'text', maxLength: 300, autocomplete: 'off', placeholder: 'Such as: why does lactate rise in shock?', 'aria-label': 'Ask the course', oninput: () => links() }), say = langPick(() => links()), go = h('div.seg'), last = () => f.value.trim() || asked; let asked = '', busy = false;
  const to = (p) => `https://claude.ai/new?q=${encodeURIComponent(`I am studying medical biochemistry. My lesson is "${L.title}": ${L.summary} ${p}${inLang(say.value)}`.slice(0, 1700))}`, a = (t, p, own) => h('a.btn.sm' + (own ? '.go' : ''), { href: to(p), target: '_blank', rel: 'noopener' }, t), links = () => fill(go, last() ? a('Ask Claude this question', last(), 1) : null, ASK.map(([t, p]) => a(t, p)));
  const send = async (e) => { e.preventDefault(); const q = f.value.trim(); if (!q || busy) return; busy = true; f.value = ''; asked = q; const out = h('div.msg.them', h('span.muted', 'Looking through the course')); log.append(h('div.msg.me', q), out); try { fill(out, ...(await fromCourse(q, L.key))); } catch { fill(out, h('span.muted', 'The course could not be read. Check your connection, then ask again.')); } busy = false; links(); out.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  links(); return h('div.in', h('p.muted.small', { style: { margin: '0 0 4px' } }, 'Ask in your own words. The answer comes from the lessons of this course.'), log, h('form.row.asks', { onsubmit: send }, f, h('button.btn.go', { type: 'submit', 'aria-label': 'Ask' }, icon('next'))),
    h('div.toclaude', h('h4', 'Talk it through with Claude'), h('p.muted.small', { style: { margin: '3px 0 10px' } }, 'This opens claude.ai, where you sign in with your own account. Claude can be wrong, so check what matters.'), say, go));
}

/** A small chat with Claude. `system` is sent with the first message. */
export function chat(system, prompts, { hint = 'Ask anything about this lesson', here, lang } = {}) {
  const log = h('div.talk', { 'aria-live': 'polite' }), f = h('textarea.field', { rows: 1, 'aria-label': hint, placeholder: hint, maxLength: 1200, onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(f.value); } }, oninput: () => { f.style.height = 'auto'; f.style.height = Math.min(160, f.scrollHeight + 3) + 'px'; } });
  const b = h('button.btn.go', { type: 'button', 'aria-label': 'Send', onclick: () => (stop ? stop.abort() : send(f.value)) }, icon('next')), hist = []; let stop = null;
  const chips = h('div.seg', prompts.map(([t, p]) => h('button', { type: 'button', onclick: () => send(p, t) }, t)));
  async function send(text, shown) {
    text = text.trim(); if (!text || stop) return; const typed = text; const say = await cap('sample');
    if (!say) { f.value = ''; const out = h('div.msg.them', h('span.muted', 'Looking through the course')); log.append(h('div.msg.me', shown || text), out); fill(out, ...(await fromCourse(text, here).catch(() => [h('p', 'The tutor is not available here. Open this page in Claude, signed in, to use it.')]))); return; }
    text += inLang(lang?.value); f.value = ''; f.style.height = ''; hist.push({ role: 'user', content: hist.length ? text : `${system}\n\nSTUDENT: ${text}` }); log.append(h('div.msg.me', shown || typed)); const out = h('div.msg.them', h('span.muted', 'Thinking')); log.append(out); out.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    stop = new AbortController(); fill(b, icon('stop')); b.setAttribute('aria-label', 'Stop');
    try { const r = await say(hist.slice(-14).map((m, i, a) => (i === 0 && a.length < hist.length ? { role: 'user', content: `${system}\n\nSTUDENT: ${m.role === 'user' ? m.content : '(earlier talk left out)'}` } : m)), { signal: stop.signal, cache: false, onText: ({ text: t }) => { if (t && t !== 'Thinking...') out.innerHTML = markdown(t); } }); out.innerHTML = markdown(r.text); hist.push({ role: 'assistant', content: r.text }); }
    catch (e) { hist.pop(); if (e?.text) { out.innerHTML = markdown(e.text); } else fill(out, h('span.muted', stop.signal.aborted ? 'Stopped.' : e?.code === 'rate_limited' ? 'The tutor needs a short break. Try again in a minute.' : e?.code === 'not_granted' ? 'The tutor is switched off for this page. You can allow it when Claude asks.' : 'The answer did not arrive. Try again.')); }
    stop = null; fill(b, icon('next')); b.setAttribute('aria-label', 'Send');
  }
  return { el: h('div', log, chips, h('div.row.asks', f, b)), send };
}

export function lessonExtras(L, doc) {
  const box = h('div'), text = lessonText(doc), lang = inClaude ? langPick() : null;
  box.append(h('section.lab-w.tutor', h('header', icon('spark', 22), h('h3', 'Ask the tutor')), inClaude ? h('div.in', h('p.muted.small', { style: { margin: '0 0 4px' } }, 'Claude has read this lesson with you. It can be wrong, so check what matters.'), lang, chat(RULES(L.title, text), ASK, { here: L.key, lang }).el)
    : lookUp(L)));
  if (inClaude) box.append(board(L)); else if (SITE.repo) box.append(h('p', h('a', { href: `${SITE.repo}/issues/new?title=${encodeURIComponent('Question: ' + L.title)}`, target: '_blank', rel: 'noopener' }, 'Ask a question on GitHub')));
  return box;
}

function board(L) {
  const key = L.key.replace('/', '-'), list = h('div.board', h('p.muted', 'Loading questions')), f = h('textarea.field', { rows: 2, maxLength: 600, placeholder: 'What is still unclear?', 'aria-label': 'Your question for the class' }), form = h('div', f, h('div.row', { style: { 'margin-top': '10px' } }, h('button.btn', { type: 'button', onclick: () => post(f, '') }, 'Ask the class'))), el = h('section.lab-w', { style: { '--c': 'var(--deep2)' } }, h('header', icon('people', 22), h('h3', 'Questions from the class')), h('div.in', list, form));
  let db, user, meId, admin = false, off, docs = [], names = {}; const open = new Set();
  const io = new IntersectionObserver(async ([e]) => { if (!e.isIntersecting) return; io.disconnect();
    [db, user] = await Promise.all([cap('db'), cap('user')]); if (!db || !user) { fill(list, h('p.muted', 'Sign in to Claude to read and ask questions here.')); form.hidden = true; return; }
    meId = await user.id(); admin = await user.canEdit(); if ((await user.can('data.write')) === false) { fill(form, h('p.muted.small', 'You can read this board. The owner can let you write by sharing the page with you as a contributor.')); }
    const late = setTimeout(() => fill(list, h('p.muted', 'The board cannot be reached yet. It will appear when the connection is back.')), 10000);
    off = db.collection('qa').where('l', '==', key).limit(400).onSnapshot((s) => { if (!el.isConnected) return off?.(); clearTimeout(late); docs = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => typeof d.x === 'string').sort((a, b) => a.t - b.t); draw(); }, () => { clearTimeout(late); fill(list, h('p.muted', 'The board is closed for this visit.')); });
  }, { rootMargin: '200px' }); io.observe(el);
  async function post(field, parent) { const x = field.value.trim(); if (!x || !db) return; field.disabled = true; try { await db.collection('qa').add({ l: key, x: x.slice(0, 600), b: meId || '', t: Date.now(), p: parent }); field.value = ''; } catch (e) { toast(e?.code === 'quota_exceeded' ? 'The board is full' : e?.code === 'invalid_argument' ? 'You can read this board but not write on it' : 'Not sent. Try again'); } field.disabled = false; }
  const ago = (t) => { const m = Math.max(0, (Date.now() - t) / 6e4); return m < 1 ? 'now' : m < 60 ? `${m | 0} min ago` : m < 1440 ? `${(m / 60) | 0} h ago` : `${(m / 1440) | 0} days ago`; };
  async function draw() {
    const ids = [...new Set(docs.map((d) => d.b).filter(Boolean))]; if (ids.some((i) => !(i in names))) { const p = await user.profiles(ids); ids.forEach((i) => { names[i] = p[i]?.name || 'Someone'; }); }
    if (list.contains(document.activeElement) && document.activeElement.value) return; const row = (d) => h('div.qa', h('p.small.muted', `${d.b === meId ? 'You' : names[d.b] || 'Someone'}, ${ago(d.t)}`, d.b === meId || admin ? h('button.x', { type: 'button', onclick: () => db.doc('qa/' + d.id).delete().catch(() => toast('Not deleted')) }, 'Delete') : null), h('p', d.x));
    const top = docs.filter((d) => !d.p).reverse(); fill(list, ...(top.length ? top.slice(0, 40).map((d) => { const r = docs.filter((x) => x.p === d.id), re = h('textarea.field', { rows: 1, maxLength: 600, placeholder: 'Write an answer', 'aria-label': 'Your answer' }), box = h('div.reply', { hidden: !open.has(d.id) }, r.map(row), re, h('button.btn.sm', { type: 'button', style: { 'margin-top': '8px' }, onclick: () => post(re, d.id) }, 'Answer')); return h('div.thread', row(d), h('button.x', { type: 'button', onclick: () => { box.hidden = !box.hidden; box.hidden ? open.delete(d.id) : open.add(d.id); } }, r.length ? `${r.length} ${r.length === 1 ? 'answer' : 'answers'}` : 'Answer this'), box); }) : [h('p.muted', 'No questions yet. Ask the first one.')]));
  }
  return el;
}
