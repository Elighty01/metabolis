// A deliberately small Markdown: headings, lists, tables, bold, italic, code, links and [[molecule]] chips.
import { esc, chem } from './dom.js';
export function inline(src, names = {}) {
  const keep = [];
  let s = esc(src).replace(/`([^`]+)`/g, (_, c) => { keep.push(`<code>${c}</code>`); return `\u0000${keep.length - 1}\u0000`; });
  s = s.replace(/\[\[([a-z0-9]+)(?:\\?\|([^\]]+))?\]\]/g, (_, id, label, at, all) => { let t = label || lower(names[id]) || id; if (!label && /(^|[.!?]\s+)\*{0,2}$/.test(all.slice(0, at))) t = t[0].toUpperCase() + t.slice(1); keep.push(`<button type="button" class="mol" data-mol="${id}">${chem(t)}</button>`); return `\u0000${keep.length - 1}\u0000`; });
  s = s.replace(/\{\{([^}|]+)(?:\|([^}]+))?\}\}/g, (_, t, k) => { keep.push(`<button type="button" class="word" data-word="${(k || t).toLowerCase()}">${chem(t)}</button>`); return `\u0000${keep.length - 1}\u0000`; });
  s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  s = chem(s).replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*\w])\*([^*\s](?:[^*]*?[^*\s])?)\*(?![*\w])/g, '$1<em>$2</em>');
  // bold that wraps single starred letters (mnemonics)
  return s.replace(/\u0000(\d+)\u0000((?:<\/strong>)?)([,.;:!?)]*)/g, (_, i, b, e) => (e && keep[+i].startsWith('<button') ? `<span class="nb">${keep[+i]}${e}</span>${b}` : keep[+i] + b + e));
}
// Names stay capitalised only when they are initials (ATP, NAD+, UDP-glucose).
const FIRST = /^((?:(?:[\d,']+|[DLNSO]|cis|trans)-)*)([A-Z])(?=[a-z])/; // 11-cis-Retinal, L-Lactate, Glucose
const lower = (n = '') => (FIRST.test(n) ? n.replace(/ \([^)]*\)$/, '').replace(FIRST, (_, a, b) => a + b.toLowerCase()) : n);
const cells = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
export function markdown(src, names) {
  const L = src.split('\n'), out = []; let i = 0;
  const item = /^(\s*)([-*]|\d+\.)\s+(.*)$/;
  while (i < L.length) {
    const l = L[i];
    if (!l.trim()) { i++; continue; }
    let m = /^(#{1,4})\s+(.*)$/.exec(l);
    if (m) { out.push(`<h${m[1].length}>${inline(m[2], names)}</h${m[1].length}>`); i++; continue; }
    if (l.trim().startsWith('|') && /^\s*\|?[\s:|-]+\|?\s*$/.test(L[i + 1] || '')) {
      const head = cells(l); i += 2; const rows = [];
      while (i < L.length && L[i].trim().startsWith('|')) rows.push(cells(L[i++]));
      const wide = head.length > 3;
      out.push(`<div class="tbl${wide ? ' scroll' : ''}"><table><thead><tr>${head.map((c) => `<th>${inline(c, names)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, k) => `<td${k === 0 ? ' class="name"' : ''}>${inline(c, names)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (item.test(l)) {
      const ord = /\d/.test(item.exec(l)[2]), items = [];
      while (i < L.length && (item.test(L[i]) || /^\s{2,}\S/.test(L[i]))) { const k = item.exec(L[i]); if (k) items.push(k[3]); else items[items.length - 1] += ' ' + L[i].trim(); i++; }
      const start = ord ? parseInt(item.exec(l)[2], 10) : 1;
      out.push(`<${ord ? 'ol' : 'ul'}${ord && start > 1 ? ` start="${start}"` : ''}>${items.map((t) => `<li>${inline(t, names)}</li>`).join('')}</${ord ? 'ol' : 'ul'}>`); continue;
    }
    const p = [l]; i++;
    while (i < L.length && L[i].trim() && !item.test(L[i]) && !/^(#{1,4}\s|\s*\|)/.test(L[i])) p.push(L[i++]);
    const t = p.join('\n').trim();
    out.push(/^\*\*[^*]*[=⇌→][^*]*\*\*$/.test(t) ? `<p class="eq">${inline(t, names)}</p>` : `<p>${inline(t, names)}</p>`);
  }
  return out.join('');
}
export const plain = (s) => s.replace(/\{\{([^}|]+)(?:\|[^}]+)?\}\}/g, '$1').replace(/\[\[([a-z0-9]+)(?:\\?\|([^\]]+))?\]\]/g, (_, a, b) => b || a).replace(/[*`#]/g, '').replace(/\|/g, ', ');
