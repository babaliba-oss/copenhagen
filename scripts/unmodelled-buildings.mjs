#!/usr/bin/env node
// Buildings outside the city's 3D model: which they are, and how tall those with no height stand.
//
// Copenhagen's 3D model stops at the municipal border. Frederiksberg, a municipality of its own inside the map,
// comes from OpenStreetMap: flat boxes without colours, four in five without a height or a storey count
// (city-build's default 10 m). The game took every colourless box for a newer building ("kept from
// OpenStreetMap"): contemporary greys, glazed bands, flat roofs, three storeys. The streets there are brick
// blocks of five storeys like the ones across the border.
//
// A part is outside the model when it has no colours, fewer than FEW modelled parts stand in the CELL squares
// round it (within about 150 m), and it is one of a district of such parts (DISTRICT: 20 within 300 m; a lone
// new house is not one). That leaves out a strip of 150 m along the border, where the model's houses stand
// across the street. The strip is taken in house by house (GROW): a colourless part joins when most of its six
// nearest parts are colourless too and one of them is already in. A new house among the model's own stays out.
//
// Its height, where OpenStreetMap gave none: the eaves height measured on the modelled houses of the same kind
// of footprint in the squares round the district. The footprint's area, its distance to a traffic lane and
// whether it shares a wall with a neighbour sort the houses (a block's street house of 200 m2: 16.8 m; a 30 m2
// box in the yard: 2.9 m). A part takes a value between the 35th and the 65th percentile of its class, by its id.
// The game puts a pitched roof on top (period-roofs.js), as the measured houses have one above their eaves.
//
//   node scripts/unmodelled-buildings.mjs copenhagen            what it would write
//   node scripts/unmodelled-buildings.mjs copenhagen --write    public/cities/copenhagen/unmodelled.json
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';

export const CELL=100,FEW=4,DISTRICT=[300,20],GROW={reach:60,nearest:6,most:4},DEFAULT=10,STREET=9,NEAR=16,JOIN=3,TOUCH=.35,AROUND=1000,LEAST=20,SPREAD=[.35,.65];
// small things mapped as buildings stay low whatever their footprint
// A small low piece built onto a house (PIECE: under 200 m2, eaves to 6.5 m, 3 m of wall along a house no smaller
// than it and 2 m taller) is drawn in that house's colours: `like` in the file. Each part takes its colours by its
// id, and a lean-to or a one-storey shop came out as a box of another brick glued to the house.
export const PIECE={area:200,eaves:6.5,larger:1,taller:2};
export const LOW=/^(shed|garages?|carport|roof|kiosk|toilets|service|greenhouse|hut|allotment_house|houseboat|bicycle_parking|container|construction|bunker)$/;
export const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h;};
const mid=p=>[(p.bbox[0]+p.bbox[2])/2,(p.bbox[1]+p.bbox[3])/2],modelled=p=>!!(p.color&&p.roofColor);

// The parts the model leaves out, as a Set.
export function outsideModel(parts){
 const grid=new Map(),key=(x,z)=>Math.floor(x/CELL)+','+Math.floor(z/CELL);
 for(const p of parts)if(modelled(p)){const k=key(...mid(p));grid.set(k,(grid.get(k)||0)+1);}
 const bare=[];for(const p of parts){if(modelled(p)||!p.bbox)continue;const [x,z]=mid(p),kx=Math.floor(x/CELL),kz=Math.floor(z/CELL);let n=0;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)n+=grid.get((kx+i)+','+(kz+j))||0;if(n<FEW)bare.push(p);}
 const [reach,least]=DISTRICT,cells=new Map();for(const p of bare){const [x,z]=mid(p),k=Math.floor(x/reach)+','+Math.floor(z/reach);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p);}
 const out=new Set();for(const p of bare){const [x,z]=mid(p),kx=Math.floor(x/reach),kz=Math.floor(z/reach);let n=0;for(let i=-1;i<=1&&n<least;i++)for(let j=-1;j<=1&&n<least;j++)for(const q of cells.get((kx+i)+','+(kz+j))||[]){const [u,v]=mid(q);if(Math.hypot(u-x,v-z)<=reach&&++n>=least)break;}if(n>=least)out.add(p);}
 if(!out.size)return out;
 // the strip along the border: each colourless part's nearest parts, by the gap between their boxes
 const G=GROW.reach,all=new Map(),gap=(a,b)=>Math.hypot(Math.max(0,a[0]-b[2],b[0]-a[2]),Math.max(0,a[1]-b[3],b[1]-a[3]));
 for(const p of parts){if(!p.bbox)continue;const [x0,z0,x1,z1]=p.bbox;for(let kx=Math.floor(x0/G);kx<=Math.floor(x1/G);kx++)for(let kz=Math.floor(z0/G);kz<=Math.floor(z1/G);kz++){const k=kx+','+kz;if(!all.has(k))all.set(k,[]);all.get(k).push(p);}}
 const next=new Map();for(const p of parts){if(modelled(p)||!p.bbox||out.has(p))continue;const [x0,z0,x1,z1]=p.bbox,seen=new Set(),near=[];
  for(let kx=Math.floor((x0-G)/G);kx<=Math.floor((x1+G)/G);kx++)for(let kz=Math.floor((z0-G)/G);kz<=Math.floor((z1+G)/G);kz++)for(const q of all.get(kx+','+kz)||[]){if(q===p||seen.has(q))continue;seen.add(q);const d=gap(p.bbox,q.bbox);if(d<=G)near.push([d,q]);}
  near.sort((a,b)=>a[0]-b[0]);const ns=near.slice(0,GROW.nearest).map(n=>n[1]);if(ns.filter(q=>!modelled(q)).length>=GROW.most)next.set(p,ns);}
 for(let grown=true;grown;){grown=false;for(const [p,ns] of next)if(ns.some(q=>out.has(q))){out.add(p);next.delete(p);grown=true;}}
 return out;
}

export const ringArea=r=>{let a=0;for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];a+=p[0]*q[1]-q[0]*p[1];}return Math.abs(a)/2;};
const segDist=(px,pz,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((px-a[0])*dx+(pz-a[1])*dz)/l));return Math.hypot(px-a[0]-dx*t,pz-a[1]-dz*t);};
// -> ring => metres from the footprint's corners to the nearest traffic lane (Infinity past 3 cells)
export function laneDistance(edges,cell=40){
 const grid=new Map();for(const e of edges)for(let i=0;i+1<e.points.length;i++){const a=e.points[i],b=e.points[i+1],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4));for(let k=0;k<=n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n,key=Math.floor(x/cell)+','+Math.floor(z/cell);let l=grid.get(key);if(!l)grid.set(key,l=[]);l.push(x,z);}}
 return ring=>{let best=Infinity;for(const p of ring){const kx=Math.floor(p[0]/cell),kz=Math.floor(p[1]/cell);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=grid.get((kx+i)+','+(kz+j));if(!l)continue;for(let q=0;q<l.length;q+=2){const d=Math.hypot(l[q]-p[0],l[q+1]-p[1]);if(d<best)best=d;}}}return best;};
}
// -> building => Map(neighbour -> metres of its outline that lie along that neighbour's outline)
export function wallNeighbours(buildings,cell=30){
 const grid=new Map();for(const b of buildings){const [x0,z0,x1,z1]=b.bbox;for(let kx=Math.floor(x0/cell);kx<=Math.floor(x1/cell);kx++)for(let kz=Math.floor(z0/cell);kz<=Math.floor(z1/cell);kz++){const k=kx+','+kz;let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(b);}}
 return b=>{const r=b.rings[0],[x0,z0,x1,z1]=b.bbox,near=new Set(),by=new Map();
  for(let kx=Math.floor((x0-1)/cell);kx<=Math.floor((x1+1)/cell);kx++)for(let kz=Math.floor((z0-1)/cell);kz<=Math.floor((z1+1)/cell);kz++)for(const o of grid.get(kx+','+kz)||[])if(o!==b&&o.bbox[0]<x1+1&&o.bbox[2]>x0-1&&o.bbox[1]<z1+1&&o.bbox[3]>z0-1)near.add(o);
  for(let i=0;i+1<r.length;i++){const a=r[i],c=r[i+1],L=Math.hypot(c[0]-a[0],c[1]-a[1]),n=Math.max(1,Math.round(L));
   for(let k=0;k<n;k++){const px=a[0]+(c[0]-a[0])*(k+.5)/n,pz=a[1]+(c[1]-a[1])*(k+.5)/n;let hit=null;for(const o of near){const q=o.rings[0];for(let j=0;j+1<q.length&&!hit;j++)if(segDist(px,pz,q[j],q[j+1])<TOUCH)hit=o;if(hit)break;}if(hit)by.set(hit,(by.get(hit)||0)+L/n);}}
  return by;};
}
// -> building => metres of its outline that lie along another building's outline
export function sharedWall(buildings,cell=30){const next=wallNeighbours(buildings,cell);return b=>{let len=0;for(const l of next(b).values())len+=l;return len;};}
// The class a footprint is measured and estimated in.
export const footprintClass=({area,lane,shared,kind})=>LOW.test(kind||'')?'low':(area<40?'under 40 m2':area<100?'40 to 100 m2':area<200?'100 to 200 m2':area<400?'200 to 400 m2':'400 m2 and more')+(lane<STREET?', at the street':lane<NEAR?', near the street':', behind')+(shared>=JOIN?', joined':', free');
// Eaves of a modelled part: the middle wall top above its foot, each wall triangle weighed by its area.
export function eavesHeight(array,part){
 let lo=Infinity;for(let i=part.start;i<part.start+part.count;i++)lo=Math.min(lo,array[i*5+1]);const w=[];let total=0;
 for(let v=part.start;v+2<part.start+part.count;v+=3){const i=v*5,ax=array[i],ay=array[i+1],az=array[i+2],bx=array[i+5],by=array[i+6],bz=array[i+7],cx=array[i+10],cy=array[i+11],cz=array[i+12];
  const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz);if(l<1e-9||Math.abs(ny/l)>.35)continue;
  const top=Math.max(ay,by,cy);if(top-Math.min(ay,by,cy)<.5)continue;w.push([top-lo,l/2]);total+=l/2;}
 if(!w.length)return null;w.sort((a,b)=>a[0]-b[0]);let acc=0;for(const x of w){acc+=x[1];if(acc>=total/2)return x[0];}return w[w.length-1][0];
}
// rows [{class, eaves}] -> Map(class -> sorted eaves)
export function measuredTable(rows){const t=new Map();for(const r of rows){if(!t.has(r.class))t.set(r.class,[]);t.get(r.class).push(r.eaves);}for(const v of t.values())v.sort((a,b)=>a-b);return t;}
export const quantile=(v,q)=>v[Math.min(v.length-1,Math.max(0,Math.floor(v.length*q)))];
// The height a part of this class takes: between the 35th and 65th percentile of the measured ones, by its id.
// A class measured on fewer than LEAST houses falls back on the same footprint without the shared wall, then
// without the street.
export function estimate(table,cls,id){
 const pick=keys=>{const v=[];for(const [k,list] of table)if(keys(k))v.push(...list);return v.sort((a,b)=>a-b);};
 let v=table.get(cls)||[];
 if(v.length<LEAST){const base=cls.replace(/, (joined|free)$/,'');v=pick(k=>k.startsWith(base+','));}
 if(v.length<LEAST){const size=cls.split(',')[0];v=pick(k=>k.split(',')[0]===size);}
 if(!v.length)return null;
 const q=SPREAD[0]+(SPREAD[1]-SPREAD[0])*((hash(id)>>>4)%1000)/999;return +quantile(v,q).toFixed(1);
}

// index: buildings3d-index.json; buildings: city.pack buildings; edges: mobility.json roads.edges; tile: file => Float32Array
export function unmodelledBuildings(index,buildings,edges,tile){
 const parts=index.tiles.flatMap(t=>t.parts),out=outsideModel(parts),byId=new Map(buildings.map(b=>[b.id,b])),lane=laneDistance(edges),shared=sharedWall(buildings);
 const classOf=b=>footprintClass({area:ringArea(b.rings[0]),lane:lane(b.rings[0]),shared:shared(b),kind:b.kind});
 // the squares of AROUND metres with such parts in them, and the modelled whole buildings in and next to those
 const near=new Set();for(const p of out){const [x,z]=mid(p);near.add(Math.floor(x/AROUND)+','+Math.floor(z/AROUND));}
 const by=p=>{const [x,z]=mid(p),kx=Math.floor(x/AROUND),kz=Math.floor(z/AROUND);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(near.has((kx+i)+','+(kz+j)))return true;return false;};
 const rows=[];for(const t of index.tiles){let array=null;for(const p of t.parts){if(!modelled(p)||!by(p))continue;const m=/^kk-(osm-(?:way|relation)-\d+)$/.exec(p.id),b=m&&byId.get(m[1]);if(!b)continue;
  array??=tile(t.file);const eaves=eavesHeight(array,p);if(eaves!=null)rows.push({class:classOf(b),eaves});}}
 const table=measuredTable(rows),heights={};let estimated=0,kept=0,unknown=0;
 for(const p of [...out].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)){const b=byId.get(p.id);
  if(p.height!==DEFAULT){heights[p.id]??=0;kept++;continue;} // OpenStreetMap gave a height or a storey count (a building may come as several parts under one id)
  const h=b?estimate(table,classOf(b),p.id):null;if(h==null){heights[p.id]??=0;unknown++;continue;}heights[p.id]=h;estimated++;}
 const measured={};for(const [k,v] of [...table].sort())measured[k]=[v.length,+quantile(v,.25).toFixed(1),+quantile(v,.5).toFixed(1),+quantile(v,.75).toFixed(1)];
 // small pieces built onto a house
 // (the house may be one of the model's own, or one OpenStreetMap box with colours of its own: `like` names its part)
 const tall=new Map(),partOf=new Map();for(const p of parts){const f=p.id.replace(/^kk-/,'');partOf.set(f,p.id);tall.set(f,Math.max(tall.get(f)||0,out.has(p)&&heights[p.id]||p.height));}
 const next=wallNeighbours(buildings),owner={};
 for(const id of Object.keys(heights)){const b=byId.get(id),h=tall.get(id);if(!b||h>PIECE.eaves)continue;const area=ringArea(b.rings[0]);if(area>=PIECE.area)continue;let best=null,most=JOIN;
  for(const [o,len] of next(b)){if(len<most||!tall.has(o.id)||tall.get(o.id)<h+PIECE.taller||ringArea(o.rings[0])<area*PIECE.larger)continue;best=o;most=len;}if(best)owner[id]=best.id;}
 const like={};for(const id of Object.keys(owner)){let o=owner[id];for(let k=0;k<4&&owner[o];k++)o=owner[o];like[id]=partOf.get(o);}
 return {parts:heights,like,measured,counts:{outside:out.size,estimated,kept,unknown,measured:rows.length,pieces:Object.keys(like).length}};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [cid,...flags]=process.argv.slice(2);if(!cid){console.error('usage: node scripts/unmodelled-buildings.mjs <city> [--write]');process.exit(1);}
 const dir=new URL(`../public/cities/${cid}/`,import.meta.url),gz=u=>{let b=fs.readFileSync(u);if(b[0]===31&&b[1]===139)b=zlib.gunzipSync(b);return b;};
 const {expandCity}=await import('../src/city-pack.js');
 const index=JSON.parse(fs.readFileSync(new URL('buildings3d-index.json',dir),'utf8')),data=expandCity(JSON.parse(gz(new URL('city.pack',dir)))),mob=JSON.parse(fs.readFileSync(new URL('mobility.json',dir),'utf8'));
 const tile=file=>{const b=gz(new URL(file,dir));return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4));};
 const r=unmodelledBuildings(index,data.buildings,mob.roads.edges,tile),c=r.counts;
 console.log(`${c.outside} parts outside the 3D model: ${c.estimated} at the default ${DEFAULT} m get a height, ${c.kept} keep OpenStreetMap's, ${c.unknown} have no footprint to go by. ${c.pieces} small pieces built onto a house take its colours.`);
 console.log(`Measured on ${c.measured} modelled buildings round them (class: houses, 25th, middle, 75th percentile of the eaves):`);for(const [k,v] of Object.entries(r.measured))console.log(' ',k.padEnd(44),String(v[0]).padStart(5),v.slice(1).map(x=>x.toFixed(1).padStart(5)).join(' '));
 const hs=Object.values(r.parts).filter(Boolean).sort((a,b)=>a-b);console.log(`Heights given: ${hs.filter(h=>h<6).length} under 6 m, ${hs.filter(h=>h>=6&&h<13).length} from 6 to 13 m, ${hs.filter(h=>h>=13).length} of 13 m and more (middle ${quantile(hs,.5)} m).`);
 if(flags.includes('--write')){const out={source:'scripts/unmodelled-buildings.mjs',note:"Building parts outside the city's 3D model (OpenStreetMap boxes with no modelled part round them, in a district of such). A height in metres where OpenStreetMap gave none: the eaves height measured on modelled houses with the same kind of footprint (measured: class -> houses, 25th, 50th, 75th percentile); 0 keeps the part's own height. like: a small low piece built onto a house -> the house whose colours it takes.",measured:r.measured,parts:r.parts,like:r.like};
  fs.writeFileSync(new URL('unmodelled.json',dir),JSON.stringify(out));console.log('written',new URL('unmodelled.json',dir).pathname,fs.statSync(new URL('unmodelled.json',dir)).size,'bytes');}
}
