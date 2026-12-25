#!/usr/bin/env node
// Shops in house fronts (public/cities/<city>/shops.json; src/copenhagen/shops.js draws them): where a real shop
// is, under a made-up name. Daniel, 25 Dec 2026, at Nørreport: "also the shops there, like in real life...
// mcdonalds, 365. Just change the names. And we can have people going inside, eating, doing groceries".
//
// Which shop is in which house front is looked up (street views and the map's labels; docs/places/<place>.md) and
// written here as two points along the front. The wall itself is the game's: the points are set on the named
// house's outline, and `out` is worked out from it. Names and colours are made up: no real shop's name, sign or
// colours.
//
//   node scripts/shops.mjs copenhagen            # dry run
//   node scripts/shops.mjs copenhagen --write
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';

// kind: grocer (stands of fruit outside under an awning), tea (a small counter shop with two tables), burger (tables
// outside and seen inside), gadgets (tables of devices seen inside), juice (a counter; a bench outside), cafe (an
// awning over each bay, tables outside), market (a supermarket: shelves seen inside, baskets by the door). door: where
// along the front the door is (0 to 1).
export const SHOPS=[
 {place:'Nørreport',name:'BOBLE TE',kind:'tea',real:'a bubble tea shop beside the gate of no. 80',house:'osm-relation-11231696',from:[-259.9,-327.3],to:[-257.3,-330.4],door:.72,seen:'street view, Sep 2024'},
 {place:'Nørreport',name:'HVERDAG',kind:'grocer',real:'a discount grocer, fruit stands outside under an awning',house:'osm-relation-11231696',from:[-257.3,-330.4],to:[-249.7,-339.4],door:.28,seen:'street view, Sep 2024'},
 {place:'Nørreport',name:'BØFHUSET',kind:'burger',real:'a burger chain in the next house, its sign on a bracket',house:'osm-relation-11231696',from:[-248.8,-340.4],to:[-241.8,-348.8],door:.5,seen:'street view, Sep 2024 (the sign); the map\'s label'},
 {place:'Nørreport',name:'SKÆRM & LYD',kind:'gadgets',real:'a computer and phone shop in the red-brick corner house, Frederiksborggade 11: a tall shop window, a door with steps',house:'osm-relation-11231696',from:[-225.8,-362.7],to:[-218.4,-356.7],door:.72,seen:'street view, Aug 2024'},
 {place:'Nørreport',name:'SAFT & KRAFT',kind:'juice',real:'a juice bar with a pink patterned front, Frederiksborggade 9',house:'osm-relation-11231696',from:[-217.8,-356.3],to:[-211.6,-351.2],door:.5,seen:'street view, Aug 2024; the map\'s label'},
 {place:'Nørreport',name:'VOLDENS KAFFE',kind:'cafe',real:'a café in the corner house across Frederiksborggade, a pale awning over each arched window',house:'osm-way-47119800',from:[-214.8,-372.7],to:[-200.3,-361.0],door:.5,seen:'street view, Aug 2024'},
];
// Not here: the discount supermarket across Nørre Voldgade (no. 15). Its house stood behind scaffolding and a hoarding
// in the street view of Oct 2024, so its front has not been seen.
export const SNAP=1.2; // a point is at most this far from the house's outline, or the shop is left out

const inside=(r,x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],q=r[j];if((a[1]>z)!==(q[1]>z)&&x<(q[0]-a[0])*(z-a[1])/(q[1]-a[1])+a[0])c=!c;}return c;};
const onRing=(r,x,z)=>{let best=null;for(let i=0;i+1<r.length;i++){const a=r[i],q=r[i+1],dx=q[0]-a[0],dz=q[1]-a[1],L=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/L)),px=a[0]+dx*t,pz=a[1]+dz*t,d=Math.hypot(x-px,z-pz);if(!best||d<best.d)best={d,p:[px,pz],i};}return best;};
// A shop's place on its house: both points moved onto the outline, `out` the way the front looks. -> {name,kind,a,b,out,door} | null
export function shopFront(shop,ring){const A=onRing(ring,...shop.from),B=onRing(ring,...shop.to);if(!A||!B||A.d>SNAP||B.d>SNAP)return null;
 const dx=B.p[0]-A.p[0],dz=B.p[1]-A.p[1],len=Math.hypot(dx,dz);if(len<2)return null;let ox=-dz/len,oz=dx/len;const mx=(A.p[0]+B.p[0])/2,mz=(A.p[1]+B.p[1])/2;
 if(inside(ring,mx+ox*.6,mz+oz*.6)){ox=-ox;oz=-oz;}if(inside(ring,mx+ox*.6,mz+oz*.6))return null; // not a front: a house on both sides
 return {name:shop.name,kind:shop.kind,a:A.p.map(v=>+v.toFixed(2)),b:B.p.map(v=>+v.toFixed(2)),out:[+ox.toFixed(3),+oz.toFixed(3)],door:shop.door};}

// The wall the game draws is the city's 3D model, and it stands off the mapped outline (10 to 20 cm out at Nørreport: the
// first shop fronts were laid 7 cm off the outline and lay inside the wall). The front is moved onto the model's wall: of the
// model's wall triangles that look the front's way, along the front and in the ground storey, the plane that holds the
// most wall. tris: [[x,y,z]*3]. -> metres out from the front's line (negative: in), or null
export const WALL={reach:3.5,turn:.94,high:4.2,bin:.05,least:2};
export function wallOffset(front,tris,W=WALL){const [ax,az]=front.a,[bx,bz]=front.b,len=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/len,uz=(bz-az)/len,[ox,oz]=front.out,bins=new Map();let low=Infinity;
 const near=[];for(const t of tris){const e1=[t[1][0]-t[0][0],t[1][1]-t[0][1],t[1][2]-t[0][2]],e2=[t[2][0]-t[0][0],t[2][1]-t[0][1],t[2][2]-t[0][2]],n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],l=Math.hypot(...n);if(l<1e-6)continue;
  if(Math.abs(n[1])/l>.2||Math.abs(n[0]*ox+n[2]*oz)/l<W.turn)continue;const c=[(t[0][0]+t[1][0]+t[2][0])/3,(t[0][2]+t[1][2]+t[2][2])/3],along=(c[0]-ax)*ux+(c[1]-az)*uz,off=(c[0]-ax)*ox+(c[1]-az)*oz;
  if(Math.abs(off)>W.reach)continue;const s=t.map(v=>(v[0]-ax)*ux+(v[2]-az)*uz),s0=Math.max(0,Math.min(...s)),s1=Math.min(len,Math.max(...s));if(s1-s0<.2)continue;const y=Math.min(t[0][1],t[1][1],t[2][1]);low=Math.min(low,y);near.push({off,y,width:s1-s0,along});}
 for(const q of near){if(q.y>low+W.high)continue;const k=Math.round(q.off/W.bin);bins.set(k,(bins.get(k)||0)+q.width);}
 let best=null;for(const [k,w] of bins){const sum=w+(bins.get(k-1)||0)+(bins.get(k+1)||0);if(!best||sum>best.sum+1e-6||Math.abs(sum-best.sum)<=1e-6&&k>best.k)best={k,sum};}
 return best&&best.sum>=W.least?+(best.k*W.bin).toFixed(2):null;}
export function onWall(front,tris){const off=wallOffset(front,tris);if(off===null)return null;const [ox,oz]=front.out,mv=p=>[+(p[0]+ox*off).toFixed(2),+(p[1]+oz*off).toFixed(2)];return {...front,a:mv(front.a),b:mv(front.b),moved:off};}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const city=process.argv.slice(2).find(a=>!a.startsWith('--'))||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`;
 const {expandCity}=await import('../src/city-pack.js');let b=fs.readFileSync(`${root}/city.pack`);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const data=expandCity(JSON.parse(b)),byId=new Map(data.buildings.map(h=>[h.id,h]));
 const index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),tiles=new Map(),tile=f=>{if(!tiles.has(f)){let t=fs.readFileSync(`${root}/${f}`);if(t[0]===0x1f&&t[1]===0x8b)t=zlib.gunzipSync(t);tiles.set(f,new Float32Array(t.buffer.slice(t.byteOffset,t.byteOffset+Math.floor(t.byteLength/4)*4)));}return tiles.get(f);};
 const wallsNear=f=>{const x0=Math.min(f.a[0],f.b[0])-WALL.reach,x1=Math.max(f.a[0],f.b[0])+WALL.reach,z0=Math.min(f.a[1],f.b[1])-WALL.reach,z1=Math.max(f.a[1],f.b[1])+WALL.reach,out=[];
  for(const t of index.tiles)for(const p of t.parts){const q=p.bbox;if(!q||q[2]<x0||q[0]>x1||q[3]<z0||q[1]>z1)continue;const a=tile(t.file);for(let i=p.start;i+2<p.start+p.count;i+=3){const v=[0,1,2].map(k=>[a[(i+k)*5],a[(i+k)*5+1],a[(i+k)*5+2]]);if(v.some(w=>w[0]>=x0&&w[0]<=x1&&w[2]>=z0&&w[2]<=z1))out.push(v);}}return out;};
 const shops=[];for(const s of SHOPS){const ring=byId.get(s.house)?.rings?.[0],f0=ring&&shopFront(s,ring);if(!f0){console.log(s.name+': no front found on '+s.house);continue;}const f=onWall(f0,wallsNear(f0));if(!f){console.log(s.name+': the 3D model has no wall along its front');continue;}const {moved,...rest}=f;shops.push(rest);console.log(`${s.place}: ${s.name} (${s.kind}; in reality ${s.real}), ${Math.hypot(f.b[0]-f.a[0],f.b[1]-f.a[1]).toFixed(1)} m of front, the model's wall ${moved} m out from the mapped outline`);}
 if(WRITE){fs.writeFileSync(`${root}/shops.json`,JSON.stringify({source:'scripts/shops.mjs: real shops\' places, made-up names',shops}));console.log('written',`${root}/shops.json`);}
}
