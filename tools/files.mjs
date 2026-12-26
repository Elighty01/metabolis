// Lists every file the course needs, with a checksum, for the "keep on this device" button and for returning visitors.
// Run after any change:  node tools/files.mjs
import fs from 'node:fs'; import { createHash } from 'node:crypto'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = []; let bytes = 0;
const walk = (d) => { for (const f of fs.readdirSync(path.join(root, d), { withFileTypes: true })) { const p = path.posix.join(d, f.name); if (f.isDirectory()) walk(p); else if (!/LICENSE|\.map$/.test(f.name)) { out.push(p); bytes += fs.statSync(path.join(root, p)).size; } } };
['assets', 'content', 'css', 'fonts', 'icons', 'js', 'vendor'].forEach(walk); out.push('index.html', 'manifest.webmanifest');
const sum = (b) => createHash('sha256').update(b).digest('hex').slice(0, 10), files = Object.fromEntries(out.sort().map((p) => [p, sum(fs.readFileSync(path.join(root, p)))])), sw = path.join(root, 'sw.js');
fs.writeFileSync(path.join(root, 'offline.json'), JSON.stringify({ bytes, files })); fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/STAMP = '[^']*'/, `STAMP = '${sum(JSON.stringify(files))}'`));
 console.log(out.length, 'files,', (bytes / 1048576).toFixed(1), 'MB');
