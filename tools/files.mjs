// Lists every file the course needs, for the "save on this device" button. Run after adding files:  node tools/files.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = []; let bytes = 0;
const walk = (d) => { for (const f of fs.readdirSync(path.join(root, d), { withFileTypes: true })) { const p = path.posix.join(d, f.name); if (f.isDirectory()) walk(p); else if (!/LICENSE|\.map$/.test(f.name)) { out.push(p); bytes += fs.statSync(path.join(root, p)).size; } } };
['assets', 'content', 'css', 'fonts', 'icons', 'js', 'vendor'].forEach(walk); out.push('index.html', 'manifest.webmanifest');
fs.writeFileSync(path.join(root, 'offline.json'), JSON.stringify({ bytes, files: out.sort() })); console.log(out.length, 'files,', (bytes / 1048576).toFixed(1), 'MB');
