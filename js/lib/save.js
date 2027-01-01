// Hands a file to the reader: an ordinary download on a website, or through Claude when the page runs there.
import { cap, inClaude } from './caps.js';
import { toast } from './dom.js';
export async function saveFile(filename, data, type = 'text/plain') {
  const blob = data instanceof Blob ? data : new Blob([data], { type: type + ';charset=utf-8' });
  if (inClaude) { const d = await cap('downloads'); if (!d) return void toast('This app cannot save files'); try { await d.save({ filename, data: blob }); } catch (e) { if (e?.code !== 'declined') toast('This app cannot save files'); } return; }
  const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
export async function copyText(t, said) { try { await navigator.clipboard.writeText(t); if (said) toast(said); return true; } catch { return false; } }
/** Rows as a file that every spreadsheet opens. A cell that looks like a formula is made harmless. */
export const csv = (rows) => '\ufeff' + rows.map((r) => r.map((x) => { let t = String(x ?? ''); if (typeof x !== 'number' && /^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",;\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(',')).join('\r\n');
