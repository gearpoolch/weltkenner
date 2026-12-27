import { defineConfig } from 'vite';
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
// Schreibt nach dem Build einen Service Worker mit der Liste aller Dateien (Offline-Betrieb)
const offline = () => ({ name: 'offline', apply: 'build', closeBundle() {
  const files = [], walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : files.push(path.relative('dist', p)); } };
  walk('dist'); const list = files.filter(f => f !== 'sw.js' && !f.startsWith('fotos/') && !f.startsWith('.')).sort(), h = createHash('sha1');
  for (const f of list) h.update(f).update(fs.readFileSync('dist/' + f));
  const tpl = fs.readFileSync('src/sw.template.js', 'utf8');
  fs.writeFileSync('dist/sw.js', tpl.replace('__VERSION__', h.digest('hex').slice(0, 10)).replace('__FILES__', JSON.stringify(['./', ...list])));
} });
export default defineConfig({ base: './', plugins: [offline()], build: { target: 'safari16' }, server: { port: 5199 } });
