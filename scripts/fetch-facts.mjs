// Prüft die Funfacts aus data/facts2 gegen Wikipedia-Artikel und holt freie Bilder von Wikimedia Commons.
// Aufruf: node scripts/fetch-facts.mjs <Ordner für Zwischendateien>
import fs from 'fs';
const dir = process.argv[2]; fs.mkdirSync(dir, { recursive: true });
const UA = { 'user-agent': 'country-quiz-build/1.0 (educational, low volume)' }, wait = ms => new Promise(r => setTimeout(r, ms));
async function api(host, params) {
  const u = `https://${host}/w/api.php?` + new URLSearchParams({ format: 'json', formatversion: 2, maxlag: 5, ...params });
  for (let i = 0; i < 9; i++) { const r = await fetch(u, { headers: UA }); if (r.ok) { const j = await r.json(); if (!j.error) return j; } await wait(1000 * Math.max(+r.headers.get('retry-after') || 0, 2 + i * 2)); }
  throw new Error('API ' + u);
}
const rows = fs.readdirSync('data/facts2').filter(f => f.endsWith('.txt')).flatMap(f => fs.readFileSync('data/facts2/' + f, 'utf8').trim().split('\n').map(l => { const [id, q, fact, img, src, ...re] = l.split('|'); return { id, q, fact, img, src: src === '=' ? img : src, re }; }));
const titles = [...new Set(rows.flatMap(r => [r.img, r.src]))], meta = {};
for (let i = 0; i < titles.length; i += 40) {
  const j = await api('en.wikipedia.org', { action: 'query', prop: 'pageimages|pageprops', piprop: 'name', pilimit: 50, pilicense: 'free', redirects: 1, titles: titles.slice(i, i + 40).join('|') });
  const map = {}; for (const x of [...(j.query.normalized || []), ...(j.query.redirects || [])]) map[x.from] = x.to;
  for (const t of titles.slice(i, i + 40)) { let k = t; for (let n = 0; n < 4 && map[k]; n++) k = map[k]; const p = j.query.pages.find(p => p.title === k); meta[t] = { title: k, missing: !p || p.missing, dis: p?.pageprops?.disambiguation !== undefined, file: p?.pageimage }; }
}
let log = '';
const file = t => `${dir}/${t.replace(/\W/g, '_')}.txt`, need = [...new Set(rows.map(r => meta[r.src]).filter(m => !m.missing && !fs.existsSync(file(m.title))).map(m => m.title))];
const plain = w => w.replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>|<!--[\s\S]*?-->/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\{\{(?:convert|cvt)\|([^|}]*)\|([^|}]*)[^}]*\}\}/gi, '$1 $2').replace(/'''?/g, '').replace(/&nbsp;/g, ' ');
for (let i = 0; i < need.length; i += 20) { // mehrere Artikel pro Anfrage, schont die Schnittstelle
  const j = await api('en.wikipedia.org', { action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: need.slice(i, i + 20).join('|') });
  for (const p of j.query.pages) if (p.revisions) fs.writeFileSync(file(p.title), plain(p.revisions[0].slots.main.content));
}
for (const r of rows) r.text = meta[r.src].missing || !fs.existsSync(file(meta[r.src].title)) ? '' : fs.readFileSync(file(meta[r.src].title), 'utf8');
for (const r of rows) {
  const m = meta[r.img]; log += `\n${r.id} [${r.src}${meta[r.src].missing ? ' FEHLT' : ''}${meta[r.src].dis ? ' MEHRDEUTIG' : ''}] Bild: ${m.missing ? 'ARTIKEL FEHLT' : m.file || 'KEIN BILD'}\n  ${r.fact}\n`;
  for (const p of r.re) { const x = r.text.match(new RegExp(`[^\\n]{0,90}${/^\w/.test(p) ? '\\b' : ''}(?:${p})[^\\n]{0,110}`, 'i')); log += `  ${p}: ${x ? x[0].trim() : '—'}\n`; }
}
fs.writeFileSync(dir + '/pruefung.txt', log); fs.writeFileSync(dir + '/meta.json', JSON.stringify(meta));
console.log(rows.length, 'Fakten,', rows.filter(r => meta[r.img].missing || !meta[r.img].file).map(r => r.id + ':' + r.img), 'ohne Bild;', rows.filter(r => meta[r.src].missing).map(r => r.id + ':' + r.src), 'ohne Beleg; lang:', rows.filter(r => r.fact.length > 270).map(r => r.id + r.fact.length).join(' '), 'ß:', rows.filter(r => /ß/.test(r.q + r.fact)).map(r => r.id));
