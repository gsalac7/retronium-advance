// Collects everything the website needs into ./site, ready to upload to any static host.
//   npm run build
// There is nothing to compile: this only copies the files the browser loads
// (and leaves out tests, tools and notes). You can also host the repo folder as it is.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'site');
const include = ['index.html', 'play.html', 'docs.html', 'css', 'src', 'vendor', 'fonts', 'docs', 'games'];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
let files = 0, bytes = 0;
for (const name of include) {
  const from = path.join(root, name);
  if (!fs.existsSync(from)) continue;
  fs.cpSync(from, path.join(out, name), { recursive: true, filter: (p) => !p.endsWith('.DS_Store') });
}
(function count(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) count(p); else { files++; bytes += fs.statSync(p).size; }
  }
})(out);
// GitHub Pages runs sites through Jekyll unless this file exists; we don't need that.
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log(`site/ is ready: ${files} files, ${(bytes / 1048576).toFixed(1)} MB. Upload the folder's contents to any static host.`);
