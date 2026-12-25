// Models are stored as JSON with base64 inside, because some hosts (Claude artifacts among them) refuse .glb files.
//   node tools/models.mjs pack   path/to/*.glb     writes assets/models/<name>.json
//   node tools/models.mjs unpack liver             writes liver.glb, ready for Blender
import fs from 'fs'; import path from 'path';
const [cmd, ...files] = process.argv.slice(2); const dir = path.join(import.meta.dirname, '../assets/models');
if (cmd === 'pack') for (const f of files) { const n = path.basename(f, '.glb'); fs.writeFileSync(path.join(dir, n + '.json'), JSON.stringify({ glb: fs.readFileSync(f).toString('base64') })); }
else if (cmd === 'unpack') for (const n of files) fs.writeFileSync(n + '.glb', Buffer.from(JSON.parse(fs.readFileSync(path.join(dir, n + '.json'))).glb, 'base64'));
else console.log('usage: models.mjs pack|unpack <files>');
