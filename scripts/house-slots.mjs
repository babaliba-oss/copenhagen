// node scripts/house-slots.mjs copenhagen [--write]
// Slots between two houses that are no way through. The collision footprints of two neighbours (the mapped ones in
// city.pack as collision-trim.json leaves them, and the model's own pieces in kk-footprints.json) often stand a hand
// apart where the drawn houses meet or nearly do. Someone on foot is 0.56 m wide: at Nyhavn's head, between the house
// with the kiosk and a piece of the next house, the walker got into such a slot and the camera showed the inside of a
// wall (the 54th helper, ship 244). Every slot of MINW to MAXW metres over MINL metres or more gets a plug, a footprint
// of its own for the collisions and the camera (main.js adds them to the houses' index). Narrower, nobody gets in; a
// slot a mapped footpath or lane runs through is a way and stays open. Read-only without --write.
import fs from 'node:fs';import zlib from 'node:zlib';
import {expandCity} from '../src/city-pack.js';import {expandMobility} from '../src/mobility-pack.js';import {pointInPolygon} from '../src/geo.js';
export const SLOT={MINW:.5,MAXW:1,MINL:1.5,STEP:.25};
// footprints: [{id,rings}], ways: [[[x,z],...]] (footpaths and lanes). Returns [{a,b,len,ring}].
export function houseSlots(footprints,ways=[],S=SLOT){
 const F=footprints.map((f,n)=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const p of f.rings[0]){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1]);}return {id:f.id,rings:f.rings,x0,x1,z0,z1,n};});
 const C=30,grid=new Map(),cell=(x,z)=>Math.floor(x/C)+','+Math.floor(z/C);
 for(const b of F)for(let i=Math.floor((b.x0-S.MAXW-.2)/C);i<=Math.floor((b.x1+S.MAXW+.2)/C);i++)for(let j=Math.floor((b.z0-S.MAXW-.2)/C);j<=Math.floor((b.z1+S.MAXW+.2)/C);j++){const k=i+','+j;(grid.get(k)||grid.set(k,[]).get(k)).push(b);}
 const hit=(x,z,not)=>{for(const b of grid.get(cell(x,z))||[])if(b!==not&&x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1&&pointInPolygon(x,z,b.rings))return b;return null;};
 const out=[];
 for(const A of F)for(const ring of A.rings)for(let i=0;i<ring.length;i++){const p=ring[i],q=ring[(i+1)%ring.length],L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<S.MINL)continue;
  const ux=(q[0]-p[0])/L,uz=(q[1]-p[1])/L;let nx=-uz,nz=ux;if(pointInPolygon((p[0]+q[0])/2+nx*.05,(p[1]+q[1])/2+nz*.05,A.rings)){nx=-nx;nz=-nz;} // the edge's outward side
  let run=null;const close=()=>{if(run&&run.s1-run.s0>=S.MINL&&A.n<run.B.n)out.push({a:A.id,b:run.B.id,len:+(run.s1-run.s0).toFixed(2),ring:[run.a0,run.a1,[run.a1[0]+nx*run.t1,run.a1[1]+nz*run.t1],[run.a0[0]+nx*run.t0,run.a0[1]+nz*run.t0]].map(v=>[+v[0].toFixed(2),+v[1].toFixed(2)])});run=null;};
  for(let s=0;s<=L+1e-9;s+=S.STEP){const x=p[0]+ux*s,z=p[1]+uz*s;let t=0,B=null;
   if(!hit(x+nx*.06,z+nz*.06,null))for(t=.1;t<=S.MAXW+.05;t+=.05){B=hit(x+nx*t,z+nz*t,A);if(B)break;} // the first other house straight across, if the edge is free here
   const slot=B&&t>=S.MINW&&t<=S.MAXW;if(slot&&run&&run.B===B){run.s1=s;run.a1=[x,z];run.t1=t;}else{close();if(slot)run={B,s0:s,s1:s,a0:[x,z],a1:[x,z],t0:t,t1:t};}}
  close();}
 // a mapped way through a slot: it stays open
 const cross=(a,b,c,d)=>{const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0;};
 const W=new Map();for(const w of ways)for(let i=0;i+1<w.length;i++){const a=w[i],b=w[i+1];for(let x=Math.floor(Math.min(a[0],b[0])/C);x<=Math.floor(Math.max(a[0],b[0])/C);x++)for(let z=Math.floor(Math.min(a[1],b[1])/C);z<=Math.floor(Math.max(a[1],b[1])/C);z++){const k=x+','+z;(W.get(k)||W.set(k,[]).get(k)).push([a,b]);}}
 return out.filter(s=>{const r=s.ring;for(const [a,b] of W.get(cell(r[0][0],r[0][1]))||[]){if(pointInPolygon(a[0],a[1],[r])||pointInPolygon(b[0],b[1],[r]))return false;for(let i=0;i<4;i++)if(cross(a,b,r[i],r[(i+1)%4]))return false;}return true;});
}
if(import.meta.url===`file://${process.argv[1]}`){
 const city=process.argv[2]||'copenhagen',dir=`public/cities/${city}/`,gz=f=>{let b=fs.readFileSync(f);if(b[0]===31&&b[1]===139)b=zlib.gunzipSync(b);return b;};
 const d=expandCity(JSON.parse(gz(dir+'city.pack'))),kk=JSON.parse(fs.readFileSync(dir+'kk-footprints.json','utf8')),trim=JSON.parse(fs.readFileSync(dir+'collision-trim.json','utf8')),off=new Set(JSON.parse(fs.readFileSync(dir+'stations.json','utf8')).off||[]);
 const F=[],seen=new Map();for(const b of d.buildings){const k=seen.get(b.id)||0;seen.set(b.id,k+1);const r=trim[k?`${b.id}#${k}`:b.id];if(r===null)continue;F.push({id:b.id,rings:r?[r]:b.rings});} // as main.js trims them
 for(const f of kk)if(!off.has(f.id))F.push({id:f.id,rings:f.rings});
 const m=expandMobility(JSON.parse(fs.readFileSync(dir+'mobility.json','utf8'))),ways=[...m.walks.edges,...m.roads.edges].map(e=>e.points);
 const all=houseSlots(F),slots=houseSlots(F,ways);
 console.log(`${F.length} footprints: ${all.length} slots of ${SLOT.MINW} to ${SLOT.MAXW} m over ${SLOT.MINL} m or more, ${all.length-slots.length} of them with a mapped way through (left open), ${slots.length} plugged, ${slots.reduce((n,s)=>n+s.len,0).toFixed(0)} m in all`);
 if(process.argv.includes('--write')){fs.writeFileSync(dir+'house-slots.json',JSON.stringify({source:'scripts/house-slots.mjs: the gaps between the collision footprints of city.pack (OpenStreetMap contributors, ODbL; as collision-trim.json leaves them) and kk-footprints.json (Københavns Kommune, 3D bymodel, CC BY 4.0)',note:`slots of ${SLOT.MINW} to ${SLOT.MAXW} m between two houses over ${SLOT.MINL} m or more, each a ring x0,z0,...,x3,z3 for the collisions and the camera`,slots:slots.map(s=>s.ring.flat())}));console.log('written',dir+'house-slots.json',fs.statSync(dir+'house-slots.json').size,'bytes');}
}
