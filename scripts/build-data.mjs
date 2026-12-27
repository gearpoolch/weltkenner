// Baut public/geo.json (Geometrie, Fokus, Gewässer, Hauptstadt-Koordinaten) aus Natural Earth / world-atlas.
import fs from 'fs';
import {mergeArcs,feature} from 'topojson-client';
import {presimplify} from 'topojson-simplify';
import {geoArea,geoCentroid,geoDistance,geoContains} from 'd3-geo';
const J=p=>JSON.parse(fs.readFileSync(p));
const base=J('data/countries.base.json');
const topo=J('node_modules/world-atlas/countries-50m.json'), t10=J('node_modules/world-atlas/countries-10m.json');
const D=180/Math.PI, deg=(a,b)=>geoDistance(a,b)*D;
const T=topo.objects.countries.geometries;
const byName=n=>T.find(g=>g.properties.name===n), byId=i=>T.find(g=>g.id===i);
const polys=g=>g.type==='Polygon'?[g.arcs]:g.arcs;

// Völkerrechtliche Zuordnung (UNO): Krim zur Ukraine, Somaliland zu Somalia, Nordzypern zu Zypern
const rus=byId('643'), ukr=byId('804');
const inBox=f=>{const c=geoCentroid(f);return c[0]>32.4&&c[0]<36.7&&c[1]>44.3&&c[1]<46.3};
const rp=polys(rus), crim=rp.filter(a=>inBox(feature(topo,{type:'Polygon',arcs:a})));
console.log('Krim-Polygone verschoben:',crim.length);
const join=(...gs)=>{const m=mergeArcs(topo,gs);return m};
rus.type='MultiPolygon';rus.arcs=rp.filter(a=>!crim.includes(a));
if(crim.length)Object.assign(ukr,join(ukr,{type:'MultiPolygon',arcs:crim}));
Object.assign(byId('706'),join(byId('706'),byName('Somaliland')));
Object.assign(byId('196'),join(byId('196'),byName('N. Cyprus')));
topo.objects.countries.geometries=T.filter(g=>!['Somaliland','N. Cyprus'].includes(g.properties.name));

const weighted=presimplify(topo), G=topo.objects.countries.geometries;
const r3=x=>Math.round(x*1000)/1000;
// Gewicht -> Detailstufe 0 (immer), 1 (mittel), 2 (nah)
const lv=w=>w>4e-2?0:w>2.5e-3?1:2;
function rings(topology,geom){
  const f=feature(topology,geom).geometry;
  return (f.type==='Polygon'?[f.coordinates]:f.coordinates);
}
function weightedRings(geom){
  const arcs=weighted.arcs;
  return polys(geom).map(poly=>poly.map(ring=>{
    const pts=[];
    for(const i of ring){let a=arcs[i<0?~i:i]; if(i<0)a=a.slice().reverse(); a.forEach((p,k)=>{if(k&&true||!pts.length)pts.push(p)})}
    return pts;
  }));
}
// geschlossene Inselringe haben nur einen Ankerpunkt: genügt, der Rest entscheidet das Gewicht
const flat=polysW=>polysW.map(poly=>poly.map(ring=>{const o=[];for(const p of ring)o.push(r3(p[0]),r3(p[1]),lv(p[2]??1));return o}));

const pp=J('data/raw/ne_10m_populated_places_simple.geojson').features.map(f=>f.properties);
const caps=pp.filter(p=>p.adm0cap==1||/capital/i.test(p.featurecla));
const A3={XKX:'KOS',PSE:'PSX',SSD:'SDS'};
const capOverride={COL:'Bogota',DNK:'København',MNG:'Ulaanbaatar',USA:'Washington, D.C.',YEM:'Sanaa'};
const capManual={COL:[-74.08,4.6],DNK:[12.57,55.68],MNG:[106.91,47.92],USA:[-77.04,38.9],YEM:[44.21,15.35],TZA:[35.75,-6.18],CIV:[-5.28,6.82],BEN:[2.62,6.48],KIR:[173.0,1.35],VAT:[12.4534,41.9034],NRU:[166.921,-0.547],PSE:[35.2034,31.9038],BDI:[29.9246,-3.4264],ISR:[35.2137,31.7683],LKA:[79.888,6.889],SMR:[12.4467,43.9361],PLW:[134.624,7.5],MMR:[96.115,19.745],GNQ:[10.82,1.59],SWZ:[31.1367,-26.3167]};
const capital=b=>{
  if(capManual[b.id])return capManual[b.id];
  const a=A3[b.id]||b.id, c=caps.filter(p=>p.adm0_a3===a||p.iso_a2?.toLowerCase()===b.iso2);
  let p=c.find(p=>p.name===(capOverride[b.id]||b.capitalEn)||p.nameascii===b.capitalEn)||(capOverride[b.id]&&pp.find(p=>p.adm0_a3===a&&p.name===capOverride[b.id]));
  if(!p){p=c[0];console.log('Hauptstadt geraten',b.id,b.capitalEn,'->',p?.name,c.length)}
  return p?[r3(p.longitude),r3(p.latitude)]:null;
};

const used=new Set(), countries=[];
for(const b of base){
  let g=b.id==='XKX'?byName('Kosovo'):G.find(g=>g.id===b.num), shape;
  if(g){used.add(g);shape=flat(weightedRings(g))}
  else{const x=t10.objects.countries.geometries.find(g=>g.id===b.num);shape=rings(t10,x).map(p=>p.map(r=>r.flatMap(q=>[r3(q[0]),r3(q[1]),0])))}
  const pl=shape.map(p=>{const ring=[];for(let i=0;i<p[0].length;i+=3)ring.push([p[0][i],p[0][i+1]]);
    const gj={type:'Polygon',coordinates:[ring]};let a=geoArea(gj);if(a>2*Math.PI)a=4*Math.PI-a;return{ring,a,c:geoCentroid(gj)}}).sort((x,y)=>y.a-x.a);
  const cap=capital(b), main=pl[0], area=pl.reduce((s,p)=>s+p.a,0)*6371**2;
  let l=main.c, set=pl.filter(p=>p===main||(p.a>main.a*.04&&deg(p.c,main.c)<35));
  if(area<1500){const near=pl.filter(p=>deg(p.c,cap)<4);set=near.length?near:[main];l=set[0].c}
  // Mittelpunkt: flächengewichtet auf der Kugel
  const v=[0,0,0];for(const p of set){const l=p.c[0]/D,f=p.c[1]/D;v[0]+=p.a*Math.cos(f)*Math.cos(l);v[1]+=p.a*Math.cos(f)*Math.sin(l);v[2]+=p.a*Math.sin(f)}
  const c=[Math.atan2(v[1],v[0])*D,Math.atan2(v[2],Math.hypot(v[0],v[1]))*D];
  const r=Math.max(.05,...set.flatMap(p=>p.ring.map(q=>deg(q,c))));
  countries.push({id:b.id,c:c.map(r3),l:l.map(r3),r:r3(r),area:Math.round(area),cap,shape,_pts:pl.flatMap(p=>p.ring.filter((_,i)=>i%Math.max(1,Math.floor(p.ring.length/400))==0))});
}
const others=G.filter(g=>!used.has(g)).map(g=>({name:g.properties.name,shape:flat(weightedRings(g))}));
console.log('Gebiete ohne Quiz:',others.map(o=>o.name).join(', '));

// ---------- Gewässer ----------
const ss=s=>s?.replace(/ß/g,'ss');
const nameFix=J('data/water-names.json');
const waters=[];
const add=(file,kind)=>{for(const f of J(file).features){const p=f.properties;let n=nameFix[ss(p.name_de)]??ss(p.name_de);if(!n||n==='-')continue;
  const ps=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
  for(const q of ps){let x0=999,x1=-999,y0=999,y1=-999;for(const[x,y]of q[0]){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
    const dx=x1-x0,dy=y1-y0;let s=0;const r=q[0];for(let i=0,j=r.length-1;i<r.length;j=i++)s+=(r[j][0]-r[i][0])*(r[j][1]+r[i][1])/2*Math.cos((y0+y1)/2/D);
    waters.push({n,kind,q,b:[x0,x1,y0,y1],dx,dy,km2:Math.abs(s)*12364})}}};
add('data/raw/ne_50m_geography_marine_polys.geojson','sea');add('data/raw/ne_50m_lakes.geojson','lake');
const pip=(x,y,w)=>{const b=w.b;if(x<b[0]||x>b[1]||y<b[2]||y>b[3])return false;let c=false;for(const r of w.q)for(let i=0,j=r.length-1;i<r.length;j=i++){const[a,e]=r[i],[f,h]=r[j];if((e>y)!==(h>y)&&x<(f-a)*(y-e)/(h-e)+a)c=!c}return c};
const wrap=x=>x>180?x-360:x<-180?x+360:x;
const landPts=countries.flatMap(c=>c._pts).concat(others.flatMap(o=>o.shape.flatMap(p=>{const a=[];for(let i=0;i<p[0].length;i+=9)a.push([p[0][i],p[0][i+1]]);return a})));
const report=new Map(), KEY=new Set(['Tschadsee','Tanasee','Totes Meer','See Genezareth','Aralsee','Genfersee','Bodensee','Grosser Salzsee','Kiwusee']);
const landU=landPts.map(([x,y])=>[x,y,Math.cos(y/D)*Math.cos(x/D),Math.cos(y/D)*Math.sin(x/D),Math.sin(y/D)]);
for(const c of countries){
  const pts=c._pts, step=Math.max(1,Math.floor(pts.length/350)), hits=new Map();let nS=0;
  for(let i=0;i<pts.length;i+=step){const[x,y]=pts[i];if(deg([x,y],c.c)>Math.max(c.r*1.15,3))continue;nS++;
    const seen=new Set();
    for(const d of [.25,.7])for(let k=0;k<8;k++){const a=k*Math.PI/4,X=wrap(x+d*Math.cos(a)/Math.max(.2,Math.cos(y/D))),Y=y+d*Math.sin(a);
      for(const w of waters)if(!seen.has(w.n)&&pip(X,Y,w))seen.add(w.n)}
    for(const n of seen)hits.set(n,(hits.get(n)||0)+1)}
  // Seen vollständig im Landesinnern
  const inside=new Set();const gj={type:'MultiPolygon',coordinates:c.shape.map(p=>p.map(r=>{const o=[];for(let i=0;i<r.length;i+=3)o.push([r[i],r[i+1]]);return o}))};
  for(const w of waters)if(w.kind==='lake'){const m=[(w.b[0]+w.b[1])/2,(w.b[2]+w.b[3])/2];if(deg(m,c.c)<c.r*1.2&&geoContains(gj,m))inside.add(w.n)}
  const R=Math.min(40,Math.max(c.r*1.7,base.find(b=>b.id===c.id).continent==='ozeanien'?14:5.5)), minLake=Math.min(4000,Math.max(80,c.area*.0035));
  const memo=new Map(),cand=[],[cx,cy]=c.c,u=[Math.cos(cy/D)*Math.cos(cx/D),Math.cos(cy/D)*Math.sin(cx/D),Math.sin(cy/D)],lim=Math.cos(R*1.3/D),near=landU.filter(p=>p[2]*u[0]+p[3]*u[1]+p[4]*u[2]>lim);
  const inView=waters.filter(w=>w.kind==='sea').map(w=>w.n);
  for(const n of new Set([...hits.keys(),...inside,...(c.r<9?inView:[])])){
    const ws=waters.filter(w=>w.n===n), kind=ws[0].kind, km2=ws.reduce((s,w)=>s+w.km2,0), h=(hits.get(n)||0)/Math.max(1,nS);
    if(kind==='lake'&&km2<minLake&&!KEY.has(n))continue; const far=kind==='sea'&&h<.02;
    // beste Beschriftungsstelle im sichtbaren Ausschnitt: weit weg von Land, aber nah genug
    let best=null;const st=R/14;
    for(let i=-13;i<=13;i++)for(let j=-13;j<=13;j++){const y=c.c[1]+i*st,x=wrap(c.c[0]+j*st/Math.max(.2,Math.cos(c.c[1]/D)));if(Math.abs(y)>88)continue;const d=deg([x,y],c.c);if(d>R*.92||!ws.some(w=>pip(x,y,w)))continue;
      const key=i*100+j;let m=memo.get(key);if(m===undefined){m=1e9;const k=Math.cos(y/D),stop=(st*.3)**2;for(const p of near){const a=(p[0]-x)*k,b=p[1]-y,e=a*a+b*b;if(e<m){m=e;if(m<stop)break}}m=Math.min(99,Math.sqrt(m));memo.set(key,m)}
      const s=Math.min(m,R*.35)-d*.18;if(!best||s>best.s)best={s,x,y,m}}
    if(!best&&kind==='lake'){const w=ws.sort((a,b)=>b.km2-a.km2)[0];const x=(w.b[0]+w.b[1])/2,y=(w.b[2]+w.b[3])/2;if(deg([x,y],c.c)<R*1.1)best={x,y}}
    if(far&&(/Ozean/.test(n)||!(best?.m>st*1.1)))best=null;
    if(best)cand.push({n,k:kind,p:[r3(best.x),r3(best.y)],s:kind==='sea'?h*10:km2/c.area})}
  const seas=cand.filter(x=>x.k==='sea').sort((a,b)=>b.s-a.s).slice(0,5), lakes=cand.filter(x=>x.k==='lake').sort((a,b)=>b.s-a.s).slice(0,3);
  c.water=[...seas,...lakes].map(({n,k,p})=>[n,k==='sea'?0:1,...p]);
  c.water.forEach(w=>report.set(w[0],(report.get(w[0])||0)+1));
  console.log(c.id,'r='+c.r,c.water.map(w=>w[0]).join(', '));
}
const lakeShapes=waters.filter(w=>w.kind==='lake'&&w.km2>250).map(w=>w.q.map(r=>r.flatMap(p=>[r3(p[0]),r3(p[1])])));
for(const c of countries)delete c._pts;
fs.writeFileSync('public/geo.json',JSON.stringify({countries,others,lakes:lakeShapes}));
console.log('Verwendete Gewässer:',[...report].map(x=>x.join(':')).join(' | '));
console.log('KB',fs.statSync('public/geo.json').size/1024|0, 'Punkte je Stufe',[0,1,2].map(l=>[...countries,...others].reduce((s,c)=>s+c.shape.flat().reduce((t,r)=>{let n=0;for(let i=2;i<r.length;i+=3)if(r[i]===l)n++;return t+n},0),0)));
