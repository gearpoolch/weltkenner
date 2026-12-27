// Führt Länderliste, geprüfte Funfacts und Hauptstadt-Aliasse zu src/countries.json zusammen und prüft sie.
import fs from 'fs';
const J=p=>JSON.parse(fs.readFileSync(p)), base=J('data/countries.base.json'), al=J('data/capital-aliases.json'), names=J('data/name-aliases.json');
const facts=new Map(), err=[], photos=J('data/photos.json'), wiki=J('data/wikipedia-de.json');
// Funfacts als Frage und Antwort: data/facts2/*.txt, je Zeile ID|Frage|Antwort|Bildartikel|Belegartikel|Prüfmuster …
const fun=new Map(fs.readdirSync('data/facts2').filter(f=>f.endsWith('.txt')).flatMap(f=>fs.readFileSync('data/facts2/'+f,'utf8').trim().split('\n').map(l=>{const [id,q,fact]=l.split('|');return[id,{q,fact}]})));
for(const f of fs.readdirSync('data/facts').filter(f=>f.endsWith('.json')))for(const x of J('data/facts/'+f)){if(facts.has(x.id))err.push('doppelt '+x.id);facts.set(x.id,x)}
const out=base.map(b=>{const f=facts.get(b.id);if(!f){err.push('fehlt '+b.id);return{...b,capital:b.capitalEn}}
  const n=fun.get(b.id),p=photos[b.id];if(!f.name||!f.capital||!n?.q||!n.fact)err.push('leer '+b.id);if(JSON.stringify([f.name,f.capital,f.capitalNote,n]).includes('ß'))err.push('ß '+b.id);
  if(n.fact.length>290)err.push('lang '+b.id+' '+n.fact.length);if(!p||!fs.existsSync('public/fotos/'+p.file))err.push('Foto '+b.id);if(!wiki[b.id])err.push('Wikipedia '+b.id);
  return{id:b.id,iso2:b.iso2,continent:b.continent,sub:b.sub,name:f.name,capital:f.capital,alias:al[b.id]||[],names:names[b.id]||[],note:f.capitalNote||'',q:n.q,fact:n.fact,photo:p&&{file:p.file,by:p.by,lic:p.lic,page:p.page},wiki:'https://de.wikipedia.org/wiki/'+encodeURIComponent(wiki[b.id].replace(/ /g,'_')),borders:b.borders}});
for(const k in names)if(!base.some(b=>b.id===k))err.push('Namensalias unbekannt '+k);
for(const k in al)if(!base.some(b=>b.id===k))err.push('Alias unbekannt '+k);
for(const c of out)for(const b of c.borders)if(!out.find(o=>o.id===b)?.borders.includes(c.id))err.push(`Grenze einseitig ${c.id}-${b}`);
fs.writeFileSync('src/countries.json',JSON.stringify(out));
console.log(out.length,'Länder,',err.length?'Probleme: '+err.join(' | '):'alles in Ordnung');
if(err.length&&process.argv.includes('--strict'))process.exit(1);
