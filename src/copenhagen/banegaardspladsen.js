// Banegårdspladsen, the Central Station's forecourt, and the bus stops' roof on Bernstorffsgade (round 86, 30 Dec 2026;
// docs/places/hovedbanegaarden.md). Seen on the aerial view and two street views of Sep 2024: the forecourt's pavements
// and islands are small granite setts, the middle of the loop is a full car park, bicycles stand in long rows along the
// balustrade and under the wings' windows, a tall bare flagpole stands by the balustrade's east end. On Bernstorffsgade
// the bus stops have one long roof on posts in the middle of the street: the game drew its mapped outline as a solid
// block of brick. Everything here is plain shapes at places read off the game's own data: nothing copied or traced.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// The forecourt's own frame: t along the station's north front from the pavilion's middle (east is plus), s out of the
// station (minus is toward the cutting). The wings' wall stands at s 6.5, the balustrade at s -36.4.
export const FORECOURT={name:'Banegårdspladsen',at:[-733.94,771.21],along:[.853,-.521],
 floor:{t:[-58,57],s:[-37,8]},                                   // setts from the wings' wall to the balustrade
 cars:{t:[-21,23],pitch:2.7,s:[-19.3,-18.85],skip:[3,9,14],paints:12}, // one row across the island inside the loop (5 to 6 m deep); s at the row's two ends
 racks:[{t:[-26,-7.5],s:-35.1},{t:[12.5,28],s:-35.1},{t:[-56,-42],s:5.1},{t:[24,54],s:5.1}], // along the balustrade (either side of the mapped racks), along the two wings
 rack:{pitch:2.5,clear:3.2},                                     // a rack is 2.4 m long; none within this of a mapped one
 pole:{t:27,s:-33.4,h:14,r:[.1,.055]}};
export const forecourtPoint=(t,s,F=FORECOURT)=>[F.at[0]+F.along[0]*t-F.along[1]*s,F.at[1]+F.along[1]*t+F.along[0]*s];
const turn=(F=FORECOURT)=>Math.atan2(-F.along[1],F.along[0]); // a car's length and a bicycle's lie out of the station; a rack's length lies along the front

// The floor: one sett square (surface-tiles.js settPaving: the paving inside the ring, roadway and cycle track left alone).
export const FORECOURT_SQUARES=(()=>{const {t,s}=FORECOURT.floor,ring=[[t[0],s[0]],[t[1],s[0]],[t[1],s[1]],[t[0],s[1]]].map(([a,b])=>forecourtPoint(a,b).map(v=>+v.toFixed(1)));
 return [{name:FORECOURT.name,ring,bbox:[Math.min(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[1]))]}];})();

// The car park: a row of cars across the island, a few bays empty. parked.json's shape: [x, z, yaw, paint]. -> the cars
export function forecourtCars(F=FORECOURT){const C=F.cars,out=[],n=Math.floor((C.t[1]-C.t[0])/C.pitch)+1,yaw=turn(F);
 for(let i=0;i<n;i++){if(C.skip.includes(i))continue;const t=C.t[0]+i*C.pitch,s=C.s[0]+(C.s[1]-C.s[0])*i/(n-1)+((i*37)%7-3)*.04,[x,z]=forecourtPoint(t,s,F);
  out.push([+x.toFixed(2),+z.toFixed(2),+(yaw+(i%3===1?Math.PI:0)+((i*53)%5-2)*.012).toFixed(3),(i*5+2)%C.paints]);} // nose in from either leg
 return out;}

// The bicycles: rows of the game's own racks (mapped-furniture.js stands bicycles in them), none where a mapped rack
// already stands. Run again on the same list it adds nothing. -> how many racks were added
export function forecourtFurniture(items,F=FORECOURT){const R=F.rack,yaw=+turn(F).toFixed(3),old=items.filter(it=>it?.k==='bike-rack');let n=0;
 for(const row of F.racks)for(let t=row.t[0]+R.pitch/2;t<=row.t[1]-R.pitch/2+1e-6;t+=R.pitch){const [x,z]=forecourtPoint(t,row.s,F);
  if(old.some(o=>Math.hypot(o.x-x,o.z-z)<R.clear))continue;items.push({k:'bike-rack',x:+x.toFixed(2),z:+z.toFixed(2),yaw,src:'gtc-forecourt'});n++;}
 return n;}

// The bus stops' roof on Bernstorffsgade: the mapped outline (72 m by 3.3 m, in the middle of the street) and the city
// model's part drawn for it, a block of brick 3.2 m high.
export const BUS_ROOF={name:'The bus stops\' roof on Bernstorffsgade',house:'osm-way-679148877',part:'kk-osm-way-679148877',
 ends:[[-611.7,793.95],[-574.3,855.75]],width:3.5,height:3.05,posts:13,post:.07,over:.8,benches:[1,4,7,10],bench:[1.8,.42,.45],
 colour:{steel:'#3d4348',glass:'#b4c3c6',wood:'#7b5a3c'}};
// The block is not drawn and not solid. -> the model parts to leave out (main.js placeHidden)
export function hideBusRoof(buildings,B=BUS_ROOF){const out=[];for(const b of buildings||[])if(b.id===B.house){b.gone=true;out.push(B.part);}return out;}

const paint=(g,hex)=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);const c=new THREE.Color(hex),a=new Float32Array(n.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}n.setAttribute('color',new THREE.BufferAttribute(a,3));return n;};
const Z=new THREE.Vector3(0,0,1);
// A bar from one point to another: [x, y, z] each, w wide and h deep.
const beam=(a,b,w,h,hex)=>{const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),g=new THREE.BoxGeometry(w,h,d.length());g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Z,d.clone().normalize()));g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);return paint(g,hex);};
const solid=(id,kind,name,ring,height)=>({id,kind,name,rings:[ring],bbox:[Math.min(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[1]))],height});
// The roof's posts along its middle line, end to end. -> [[x, z], ...]
export function busRoofPosts(B=BUS_ROOF){const [a,b]=B.ends,out=[];for(let i=0;i<B.posts;i++){const k=i/(B.posts-1);out.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]);}return out;}

// groundAt(x,z) -> {group, obstacles, count}
export function createForecourt(groundAt,F=FORECOURT,B=BUS_ROOF){
 const group=new THREE.Group();group.name='Banegårdspladsen';const parts=[],obstacles=[];
 {const P=F.pole,[x,z]=forecourtPoint(P.t,P.s,F),g=groundAt(x,z)||0; // the flagpole: a foot, a white pole, a gilt knob
  parts.push(paint(new THREE.CylinderGeometry(.2,.26,.5,10).translate(x,g+.25,z),'#8d8a84'),paint(new THREE.CylinderGeometry(P.r[1],P.r[0],P.h,10).translate(x,g+P.h/2,z),'#e8e6df'),paint(new THREE.SphereGeometry(.11,8,6).translate(x,g+P.h+.08,z),'#c9a43a'));
  obstacles.push(solid('forecourt-flagpole','pole','The forecourt\'s flagpole',[[x-.28,z-.28],[x+.28,z-.28],[x+.28,z+.28],[x-.28,z+.28]],P.h));}
 {const [a,b]=B.ends,L=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L,px=-uz,pz=ux,C=B.colour,H=B.height,w=B.width/2;
  const posts=busRoofPosts(B).map(([x,z])=>[x,groundAt(x,z)||0,z]),top=(i,along=0,side=0,up=0)=>{const p=posts[i];return [p[0]+ux*along+px*side,p[1]+H+up,p[2]+uz*along+pz*side];};
  posts.forEach(([x,y,z],i)=>{parts.push(paint(new THREE.CylinderGeometry(B.post,B.post,H,8).translate(x,y+H/2,z),C.steel),beam(top(i,0,-w,-.07),top(i,0,w,-.07),.08,.14,C.steel)); // a post and its cross bar
   obstacles.push(solid('bus-roof-post-'+i,'pole',B.name,[[x-.16,z-.16],[x+.16,z-.16],[x+.16,z+.16],[x-.16,z+.16]],H));});
  for(let i=0;i<posts.length-1;i++){const o0=i?0:-B.over,o1=i===posts.length-2?B.over:0; // the roof bay by bay, level with the ground under its posts; it reaches past the end posts
   for(const side of [-w,w])parts.push(beam(top(i,o0,side,-.07),top(i+1,o1,side,-.07),.08,.14,C.steel));
   parts.push(beam(top(i,o0,0,.02),top(i+1,o1,0,.02),B.width-.06,.04,C.glass));}
  for(const i of B.benches){const p=posts[i],q=posts[i+1],[bl,bw,bh]=B.bench,m=[(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2]; // a bench in the middle of some bays, along the roof
   parts.push(beam([m[0]-ux*bl/2,m[1]+bh,m[2]-uz*bl/2],[m[0]+ux*bl/2,m[1]+bh,m[2]+uz*bl/2],bw,.06,C.wood));
   for(const e of [-1,1])parts.push(paint(new THREE.BoxGeometry(.06,bh,.06).translate(m[0]+ux*e*(bl/2-.15),m[1]+bh/2,m[2]+uz*e*(bl/2-.15)),C.steel));
   const c=(al,sd)=>[m[0]+ux*al+px*sd,m[2]+uz*al+pz*sd];obstacles.push(solid('bus-roof-bench-'+i,'bench',B.name,[c(-bl/2,-bw/2),c(bl/2,-bw/2),c(bl/2,bw/2),c(-bl/2,bw/2)],bh));}}
 const mesh=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.15}));mesh.name='Banegårdspladsen: the flagpole and the bus roof';mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
 return {group,obstacles,count:{posts:B.posts,benches:B.benches.length,cars:forecourtCars(F).length}};}
