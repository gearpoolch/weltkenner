// Baut public/land.jpg und public/ocean.jpg aus NASA Blue Marble (gemeinfrei).
// Land und Meer werden getrennt und über die Küste hinaus fortgesetzt, damit die scharfe Vektorküste nie Farbsäume zeigt.
import fs from 'fs'; import sharp from 'sharp';
const W=4096,H=2048,g=JSON.parse(fs.readFileSync('public/geo.json'));
// Längen fortlaufend machen und Ringe über der Datumsgrenze auf beiden Seiten zeichnen
const ring=r=>{const p=[];let q=r[0],lo=1e9,hi=-1e9;for(let i=0;i<r.length;i+=3){let x=r[i];while(x-q>180)x-=360;while(q-x>180)x+=360;q=x;lo=Math.min(lo,x);hi=Math.max(hi,x);p.push([x,r[i+1]])}
  const pole=Math.abs(p[0][0]-p.at(-1)[0])>300;if(pole)p.push([p.at(-1)[0],-90],[p[0][0],-90]);
  return [0,...(lo<-180?[360]:[]),...(hi>180?[-360]:[])].map(o=>p.map(([x,y],i)=>(i?'L':'M')+((x+o+180)/360*W).toFixed(1)+' '+((90-y)/180*H).toFixed(1)).join('')+'Z').join('')};
const d=[...g.countries,...g.others].flatMap(c=>c.shape).map(p=>p.map(ring).join('')).join('');
const svg=(sw,c)=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#000"/><path d="${d}" fill="#fff" fill-rule="evenodd" stroke="${c}" stroke-width="${sw}"/></svg>`);
const raw=async s=>(await s.raw().toBuffer());
const mask=async(sw,c)=>raw(sharp(svg(sw,c),{limitInputPixels:false,unlimited:true}).resize(W,H).removeAlpha().extractChannel(0));
const src=await raw(sharp('data/raw/bluemarble.jpg').resize(W,H,{kernel:'lanczos3'}).removeAlpha());
const [inner,outer]=await Promise.all([mask(2.5,'#000'),mask(3,'#fff')]);
// fehlende Stellen aus immer grösserer Umgebung füllen
async function fill(img,ok){
  const n=W*H,out=new Float32Array(n*3),w=new Float32Array(n);
  for(let i=0;i<n;i++)if(ok[i]){w[i]=1;for(let k=0;k<3;k++)out[i*3+k]=img[i*3+k]}
  for(const s of [1.5,5,20,80]){
    const f=s>10?8:s>4?2:1,w2=W/f,h2=H/f,a=new Uint8Array(n*3),m=new Uint8Array(n);
    for(let i=0;i<n;i++)if(w[i]>0){m[i]=255;for(let k=0;k<3;k++)a[i*3+k]=out[i*3+k]}
    const down=(b,c)=>raw(sharp(b,{raw:{width:W,height:H,channels:c}}).resize(w2,h2,{kernel:'linear'}).blur(Math.max(.5,s/f)).resize(W,H,{kernel:'linear'}).toColourspace(c===1?'b-w':'srgb'));
    const [A,M]=await Promise.all([down(a,3),down(m,1)]);
    for(let i=0;i<n;i++)if(!w[i]&&M[i]>6){w[i]=1;for(let k=0;k<3;k++)out[i*3+k]=Math.min(255,A[i*3+k]*255/M[i])}
  }
  return out;
}
const n=W*H,isLand=new Uint8Array(n),isSea=new Uint8Array(n);
for(let i=0;i<n;i++){const r=src[i*3],b=src[i*3+2],blue=b>r*1.7&&r<60;isLand[i]=inner[i]>200&&!blue?1:0;isSea[i]=outer[i]<40?1:0}
const [land,sea]=await Promise.all([fill(src,isLand),fill(src,isSea)]);
for(let i=0;i<n;i++)if(land[i*3]+land[i*3+1]+land[i*3+2]<6){land[i*3]=62;land[i*3+1]=70;land[i*3+2]=40} // Inseln fernab jeder Landfarbe
const L=Buffer.alloc(n*3),S=Buffer.alloc(n*3),cl=v=>Math.max(0,Math.min(255,v));
const mix=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t),deep=[7,28,74],mid=[13,72,140],shelf=[44,150,190];
for(let i=0;i<n;i++){
  let r=land[i*3]/255,gg=land[i*3+1]/255,b=land[i*3+2]/255;
  // aufhellen, damit dunkle Wälder lesbar bleiben, leicht sättigen
  const y=.3*r+.59*gg+.11*b,t=Math.pow(y,.62),s=(t/(y||.01));let c=[r*s,gg*s,b*s];const gr=Math.max(0,c[1]-(c[0]+c[2])/2);c=c.map(v=>t+(v-t)*(.92-Math.min(.42,gr*2.2)));c[2]+=gr*.12;
  L[i*3]=cl(c[0]*250);L[i*3+1]=cl(c[1]*252);L[i*3+2]=cl(c[2]*236);
  const v=(sea[i*3]*.4+sea[i*3+1]*.45+sea[i*3+2]*.15),q=Math.max(0,Math.min(1,(v-8)/62)),e=q<.35?mix(deep,mid,q/.35):mix(mid,shelf,(q-.35)/.65);
  S[i*3]=e[0];S[i*3+1]=e[1];S[i*3+2]=e[2];
}
const out=(b,f,q,w=W)=>sharp(b,{raw:{width:W,height:H,channels:3}}).resize(w).jpeg({quality:q,mozjpeg:true}).toFile(f);
await Promise.all([out(L,'public/land.jpg',78),out(S,'public/ocean.jpg',82,2048)]);
await sharp('public/land.jpg').resize(1200).toFile(process.argv[2]+'/l.png');await sharp('public/ocean.jpg').resize(1200).toFile(process.argv[2]+'/o.png');
