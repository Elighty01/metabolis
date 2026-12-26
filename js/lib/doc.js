// Lesson parser. Pure functions, no DOM, so the browser and tools/validate.mjs read lessons the same way.
//
// A lesson is Markdown plus "%%" lines, in the same spirit as CodeQuest:
//   %% cue <name>                     moves the 3D stage when this point scrolls into view
//   %% widget <name>                  an interactive lab
//   %% pathway <id>                   a tappable pathway strip (data: content/pathways.json)
//   %% clinic | Title ... %% end      boxes: clinic, trap, memory, key, plain (the idea in everyday words)
//   %% figure <kind> | Caption ... %% end   an illustration, see js/lib/figure.js
//   %% example | Title ... %% end     a worked example: the problem, then one line per step, each starting with "> "
//   %% case | Title ... %% end        a true story: text, "> Heading | what came next" (opens on tap), "source: Name, year | https://..."
//   %% question <id> | <type> ... %% end
//        choice, multi   "- wrong"  "+ right"
//        number          "= answer" and "~ tolerance"
//        order           "1 first"  "2 second"
//        match           "left = right"
//        spot            "@ node,node"  (tap the 3D model)
//        every type      "? explanation"
import { parseFigure } from './figure.js';
const LINE = new Set(['cue', 'widget', 'pathway']);
const BOX = new Set(['clinic', 'trap', 'memory', 'key', 'question', 'table', 'plain', 'figure', 'example', 'case']);
const DIR = /^%%\s*([a-z]+)(?:\s+(.*?))?\s*$/;

export function parseLesson(src) {
  const lines = String(src).replace(/\r\n?/g, '\n').split('\n');
  const meta = {}, nodes = [], errors = [];
  let i = 0;
  if (lines[0]?.trim() === '---') {
    for (i = 1; i < lines.length && lines[i].trim() !== '---'; i++) {
      const m = /^([a-z]+):\s*(.*)$/.exec(lines[i]);
      if (m) meta[m[1]] = m[2];
    }
    i++;
  }
  let md = [], box = null;
  const flush = () => { const t = md.join('\n').trim(); if (t) nodes.push({ t: 'md', text: t }); md = []; };
  for (; i < lines.length; i++) {
    const m = DIR.exec(lines[i]);
    if (!m) { (box ? box.body : md).push(lines[i]); continue; }
    const [, name, rest = ''] = m;
    if (name === 'end') {
      if (!box) { errors.push(`line ${i + 1}: "%% end" without a block`); continue; }
      nodes.push(finish(box, errors)); box = null; continue;
    }
    if (box) { errors.push(`line ${i + 1}: "%% ${name}" inside "%% ${box.name}"`); continue; }
    flush();
    if (LINE.has(name)) nodes.push({ t: name, name: rest });
    else if (BOX.has(name)) { const [a, ...b] = rest.split('|').map((s) => s.trim()); box = { name, a, b: b[0] || '', body: [], line: i + 1 }; }
    else errors.push(`line ${i + 1}: unknown "%% ${name}"`);
  }
  if (box) errors.push(`"%% ${box.name}" from line ${box.line} is never closed`);
  flush();
  return { meta, nodes, errors };
}

function finish(box, errors) {
  if (box.name === 'question') return parseQuestion(box, errors);
  if (box.name === 'figure') return { t: 'figure', caption: box.b, fig: parseFigure(box.a, box.body.join('\n'), (m) => errors.push(`figure "${box.b || box.a}" from line ${box.line}: ${m}`)) };
  if (box.name === 'example' || box.name === 'case') return parseSteps(box, errors);
  if (box.name === 'table') return { t: 'md', text: box.body.join('\n').trim() };
  return { t: 'box', kind: box.name, title: box.b || (box.name === 'clinic' || box.name === 'plain' ? box.a : ''), text: box.body.join('\n').trim() };
}

function parseSteps(box, errors) {
  const n = { t: box.name, title: box.a || box.b, text: '', steps: [], source: [] }, intro = []; let cur = null;
  for (const raw of box.body) { const s = raw.trim(), m = /^source:\s*(.*?)(?:\s\|\s(https?:\S+))?$/.exec(s); if (m) { n.source.push([m[1], m[2] || '']); continue; } if (s.startsWith('> ')) { const t = s.slice(2), i = box.name === 'case' ? t.indexOf(' | ') : -1; cur = { h: i < 0 ? '' : t.slice(0, i).trim(), text: [i < 0 ? t : t.slice(i + 3)] }; n.steps.push(cur); } else (cur ? cur.text : intro).push(raw); }
  n.text = intro.join('\n').trim(); n.steps.forEach((x) => { x.text = x.text.join('\n').trim(); }); if (!n.text) errors.push(`${box.name} "${n.title}": no opening text`); if (box.name === 'example' && n.steps.length < 2) errors.push(`example "${n.title}": needs at least two steps`); if (box.name === 'case' && !n.source.length) errors.push(`case "${n.title}": needs a source`); if (box.name === 'case' && n.steps.some((x) => !x.h)) errors.push(`case "${n.title}": every part that opens needs "Heading | text"`);
  return n;
}
function parseQuestion(box, errors) {
  const q = { t: 'question', id: box.a, type: box.b || 'choice', prompt: '', options: [], explain: '' };
  const prompt = [], ex = [];
  let mode = 'prompt';
  for (const raw of box.body) {
    const s = raw.trim();
    if (mode === 'explain') { ex.push(raw); continue; }
    if (s.startsWith('? ')) { mode = 'explain'; ex.push(s.slice(2)); continue; }
    if ((q.type === 'choice' || q.type === 'multi') && /^[-+] /.test(s)) q.options.push({ text: s.slice(2).trim(), ok: s[0] === '+' });
    else if (q.type === 'number' && /^= /.test(s)) q.answer = parseFloat(s.slice(2));
    else if (q.type === 'number' && /^~ /.test(s)) q.tol = parseFloat(s.slice(2));
    else if (q.type === 'order' && /^\d+ /.test(s)) q.options.push({ text: s.replace(/^\d+ /, '') });
    else if (q.type === 'match' && / = /.test(s)) { const [l, ...r] = s.split(' = '); q.options.push({ text: l.trim(), pair: r.join(' = ').trim() }); }
    else if (q.type === 'spot' && s.startsWith('@ ')) q.targets = s.slice(2).split(',').map((x) => x.trim());
    else if (s || prompt.length) prompt.push(raw);
  }
  q.prompt = prompt.join('\n').trim();
  q.explain = ex.join('\n').trim();
  const bad = (m) => errors.push(`question ${q.id}: ${m}`);
  if (!q.prompt) bad('no prompt');
  if (!q.explain) bad('no explanation');
  if (q.type === 'choice' && q.options.filter((o) => o.ok).length !== 1) bad('needs exactly one right answer');
  if (q.type === 'multi' && (q.options.filter((o) => o.ok).length < 1 || !q.options.some((o) => !o.ok))) bad('multi needs right and wrong options');
  if (q.type === 'number' && !Number.isFinite(q.answer)) bad('no numeric answer');
  if (['order', 'match'].includes(q.type) && q.options.length < 3) bad('needs at least three rows');
  if (q.type === 'spot' && !q.targets?.length) bad('no target');
  if (!['choice', 'multi', 'number', 'order', 'match', 'spot'].includes(q.type)) bad(`unknown type ${q.type}`);
  return q;
}
