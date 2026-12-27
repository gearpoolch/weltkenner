// Führt Länderliste, geprüfte Funfacts und Hauptstadt-Aliasse zu src/countries.json zusammen und prüft sie.
import fs from 'fs';
const J=p=>JSON.parse(fs.readFileSync(p)), base=J('data/countries.base.json'), al=J('data/capital-aliases.json');
const facts=new Map(), err=[];
for(const f of fs.readdirSync('data/facts').filter(f=>f.endsWith('.json')))for(const x of J('data/facts/'+f)){if(facts.has(x.id))err.push('doppelt '+x.id);facts.set(x.id,x)}
const out=base.map(b=>{const f=facts.get(b.id);if(!f){err.push('fehlt '+b.id);return{...b,fact:'',capital:b.capitalEn}}
  if(!f.name||!f.capital||!f.fact)err.push('leer '+b.id);if(JSON.stringify(f).includes('ß'))err.push('ß '+b.id);if(!/^https?:\/\//.test(f.source))err.push('Quelle '+b.id);
  if(f.fact.length>300)err.push('lang '+b.id+' '+f.fact.length);
  return{id:b.id,iso2:b.iso2,continent:b.continent,sub:b.sub,name:f.name,capital:f.capital,alias:al[b.id]||[],note:f.capitalNote||'',fact:f.fact,source:f.source,borders:b.borders}});
for(const k in al)if(!base.some(b=>b.id===k))err.push('Alias unbekannt '+k);
for(const c of out)for(const b of c.borders)if(!out.find(o=>o.id===b)?.borders.includes(c.id))err.push(`Grenze einseitig ${c.id}-${b}`);
fs.writeFileSync('src/countries.json',JSON.stringify(out));
console.log(out.length,'Länder,',err.length?'Probleme: '+err.join(' | '):'alles in Ordnung');
if(err.length&&process.argv.includes('--strict'))process.exit(1);
