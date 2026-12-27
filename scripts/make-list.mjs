// Erzeugt data/countries.base.json: die 197 Länder mit Kontinent, Nachbarn und Vorschlagsnamen
import fs from 'fs';
const c=JSON.parse(fs.readFileSync('node_modules/world-countries/countries.json'));
const cont=x=>x.region==='Americas'?(x.subregion==='South America'?'suedamerika':'nordamerika'):{Europe:'europa',Africa:'afrika',Asia:'asien',Oceania:'ozeanien'}[x.region];
const fix=i=>i==='UNK'?'XKX':i;
const sel=c.filter(x=>x.unMember||['VAT','PSE','UNK','TWN'].includes(x.cca3));
const ok=new Set(sel.map(x=>x.cca3));
const out=sel.map(x=>({id:fix(x.cca3),iso2:x.cca2.toLowerCase(),num:x.ccn3||'XKX',continent:cont(x),sub:x.subregion,name:x.translations.deu.common,capitalEn:x.capital[0],lat:x.latlng[0],lon:x.latlng[1],landlocked:x.landlocked,borders:x.borders.filter(b=>ok.has(b)&&!(x.cca3==='LKA'||(x.cca3==='IND'&&b==='LKA'))).map(fix)}));
fs.writeFileSync('data/countries.base.json',JSON.stringify(out,null,1));
const g={};for(const o of out)(g[o.continent]??=[]).push(o.id);
for(const k in g)console.log(k,g[k].length);
