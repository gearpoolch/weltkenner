// Lädt die Fotos zu den Funfacts von Wikimedia Commons, schneidet sie auf 640×360 zu und merkt sich Urheber und Lizenz.
// Aufruf: node scripts/fetch-photos.mjs <Zwischenordner>. Schon Geladenes wird übersprungen. Eigene Bildwahl: data/photo-choice.json
import fs from 'fs'; import crypto from 'crypto'; import sharp from 'sharp';
const dir = process.argv[2], J = p => JSON.parse(fs.readFileSync(p)), H = { headers: { 'user-agent': 'country-quiz-build/1.0 (educational, low volume)' } }, wait = ms => new Promise(r => setTimeout(r, ms));
const get = async u => { for (let i = 0; i < 8; i++) { const r = await fetch(u, H); if (r.ok) return r; await wait(1000 * Math.max(+r.headers.get('retry-after') || 0, 2 + i)); } throw new Error(u); };
const choice = J('data/photo-choice.json'), meta = J(dir + '/meta.json'), want = {};
for (const f of fs.readdirSync('data/facts2')) for (const l of fs.readFileSync('data/facts2/' + f, 'utf8').trim().split('\n')) { const [id, , , img] = l.split('|'); const c = choice[id]; if (c?.skip) continue; want[id] = 'File:' + (c?.file || meta[img].file || '').replace(/^File:/, '').replace(/_/g, ' '); }
const photos = fs.existsSync('data/photos.json') ? J('data/photos.json') : {}, clean = s => (s || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
const todo = Object.keys(want).filter(id => want[id] !== 'File:' && (photos[id]?.src !== want[id] || photos[id]?.pos !== choice[id]?.pos || !fs.existsSync('public/fotos/' + photos[id].file)));
fs.mkdirSync('public/fotos', { recursive: true }); fs.mkdirSync(dir + '/orig', { recursive: true });
for (let i = 0; i < todo.length; i += 40) {
  const part = todo.slice(i, i + 40), j = await (await get('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, titles: [...new Set(part.map(id => want[id]))].join('|'), prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: 960, iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|Credit' }))).json();
  const norm = Object.fromEntries((j.query.normalized || []).map(n => [n.from, n.to])), q = [...part];
  await Promise.all([0, 1, 2].map(async () => { while (q.length) {
    const id = q.shift(), t = want[id], p = j.query.pages.find(p => p.title === (norm[t] || t)), i = p?.imageinfo?.[0]; if (!i) { console.log('fehlt', id, t); continue; }
    try {
      const m = i.extmetadata, raw = `${dir}/orig/${crypto.createHash('sha1').update(t).digest('hex').slice(0, 12)}`;
      if (!fs.existsSync(raw)) fs.writeFileSync(raw, Buffer.from(await (await get(i.thumburl)).arrayBuffer()));
      const pos = choice[id]?.pos, buf = await sharp(raw).rotate().resize(640, 360, { fit: 'cover', position: pos || 'attention' }).webp({ quality: 66, effort: 6 }).toBuffer();
      const file = `${id}-${crypto.createHash('sha1').update(buf).digest('hex').slice(0, 6)}.webp`;
      if (photos[id]?.file && photos[id].file !== file) fs.rmSync('public/fotos/' + photos[id].file, { force: true });
      fs.writeFileSync('public/fotos/' + file, buf);
      let by = clean(m.Artist?.value) || 'Wikimedia Commons'; if (by.length > 60) by = by.slice(0, 58).replace(/\s\S*$/, '') + ' …';
      photos[id] = { src: t, pos, file, by, lic: clean(m.LicenseShortName?.value) || '?', page: i.descriptionurl };
      fs.writeFileSync('data/photos.json', JSON.stringify(photos, null, 1));
    } catch (e) { console.log('Fehler', id, e.message.slice(0, 120)); }
  } }));
}
console.log(Object.keys(photos).length, 'Fotos; Lizenzen:', JSON.stringify(Object.values(photos).reduce((a, p) => (a[p.lic] = (a[p.lic] || 0) + 1, a), {})));
