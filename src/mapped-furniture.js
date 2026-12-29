import {createNearRideSources} from './ride-sources.js';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBreakableSigns} from './breakable-signs.js';
import {releaseAfterUpload} from './release-cpu.js';
import {createKnockables} from './knockables.js';
import {signalGreen} from './mobility.js';
import {groundAt} from './terrain.js';
import {WEATHER_UNIFORMS} from './weather.js';
import {signFace,drawSignFace,PLATE_SIZE} from './sign-faces.js';
import {flagRange} from './instance-upload.js';
const hypot=(x,y,z=0)=>Math.sqrt(x*x+y*y+z*z); // not Math.hypot: in optimised code it allocated ~80 bytes a call (its arguments boxed), thousands of calls a frame

// Street furniture placed from a city's furniture.json (built by scripts/mapillary-features.mjs from
// detections in street-level photos, merged with official sign, signal and stop registers by
// scripts/digiroad-signs.mjs): lamp posts, traffic lights, sign posts and utility poles bend or snap
// when hit (breakable-signs.js); bins, barriers and cones are knocked over (knockables.js); junction
// boxes, benches, bike racks, hydrants and stop shelters are solid. Works for any city that ships the file.
// Posts are merged per 250 m chunk (two draw calls each: painted parts and sign plates) and chunks beyond
// view range are not drawn; everything else is one InstancedMesh per kind.
export const LAMP_WIRES={on:true}; // the wires the street lamps hang from (a draw call per chunk for a hairline): off at the last quality step
export const SIGNAL_REACH={scale:1}; // the signal lenses' range, and with it the post chunks', times this (main.js: the quality governor's last step)
export const CHUNK=500,VIEW_RANGE=380,SIGNAL_RANGE=350; // 500 m post chunks: posts, sign plates and lamp wires in ~10 draws instead of ~21
export const POSTS={
 lamp:{height:8.4,radius:.09,strength:2.6},
 'traffic-light':{height:3.45,radius:.085,strength:1.8},
 'crossing-light':{height:2.9,radius:.075,strength:1.6},
 sign:{height:3,radius:.04,strength:1},
 pole:{height:8.5,radius:.14,strength:3.2},
 'steel-pole':{height:4.2,radius:.06,strength:2}, // Copenhagen: a plain galvanised post (photo 'poles' there are not timber utility poles)
 'parking-meter':{height:1.55,radius:.1,strength:1.3},
 'mast-lamp':{height:5.6,radius:.075,strength:2.2}, // Copenhagen conical graphite mast with a top lantern (register: 5–6 m)
 'park-lamp':{height:3.2,radius:.06,strength:1.4}, // short park lantern with stacked shades
 lantern:{height:3.1,radius:.07,strength:1.2}, // 1760 oil lantern on a wooden post
};
export const KNOCK_SOLID=new Set(['bollard','bench','bike-rack','hydrant','junction-box','drinking-post']);
export const WIRE_POLE_RADIUS=.12; // a lamp wire's mast as a body: the drawn mast is 9 cm at its foot
export const WIRE_MAST={height:8.2,radius:WIRE_POLE_RADIUS,strength:2.6}; // as a breakable post: as hard to knock over as a street lamp (POSTS.lamp)
export const SOLIDS={bollard:[.22,.22,.95],'junction-box':[.85,.42,1.3],bench:[1.8,.6,.85],'bike-rack':[2.4,.55,.4],hydrant:[.36,.36,.8],shelter:[3.6,1.5,2.5],'hotdog-stand':[2.55,1.45,4.2],'drinking-post':[.36,.36,1.05],toilet:[2.4,1.8,2.7],
 swing:[3.4,1.9,2.3],slide:[3.8,1.2,2.2],'climbing-frame':[2.3,2.3,2.2],'spring-rider':[.9,.5,.85],sandbox:[3,3,.3],goal:[3.1,1.2,1.25]}; // width, depth, height; the playground items: scripts/kk-playgrounds.py
// Furniture whose photo position fell just inside the mapped water (benches and bins along Christianshavn's canal
// quays, posts at the quay edge): no paving is drawn there (surface-tiles.js drops it over the water, bridge decks
// aside), so it hung at quay height over the canal. Each is moved to the nearest dry ground within `reach` and `inland`
// metres further, past the quay's coping; dropped when no dry ground is near. wet(x,z): mapped water; deck(x,z): a bridge
// deck drawn there; blocked(x,z): a house. → {items, moved, dropped}
export function bringAshore(items,{wet,deck=()=>false,blocked=()=>false,reach=3,inland=.8}={}){
 let moved=0,dropped=0;const out=[],dirs=Array.from({length:12},(_,k)=>[Math.cos(k*Math.PI/6),Math.sin(k*Math.PI/6)]);
 for(const it of items){
  if(!wet(it.x,it.z)||deck(it.x,it.z)){out.push(it);continue;}
  let to=null;
  for(let r=.4;r<=reach+1e-9&&!to;r+=.4)for(const [dx,dz] of dirs){const x=it.x+dx*r,z=it.z+dz*r;if(wet(x,z)||blocked(x,z))continue;
   for(const k of [inland,inland/2,0]){const fx=x+dx*k,fz=z+dz*k;if(!wet(fx,fz)&&!blocked(fx,fz)&&!wet(x+dx*k/2,z+dz*k/2)){to=[fx,fz];break;}}if(to)break;}
  if(!to){dropped++;continue;}
  it.x=+to[0].toFixed(2);it.z=+to[1].toFixed(2);it.bare=it.mb;moved++;out.push(it);} // bare (furniture.json) held for the mapped spot, mb for where it is moved (scripts/furniture-ground.mjs)
 return {items:out,moved,dropped};
}
// The nearest point on an outline of `index` (a SpatialIndex of polygons) within r metres (r up to 10): {x,z,d} and the
// piece of outline it lies on (ax,az,bx,bz), else null.
function edgeOf(index,x,z,r){let best=null,d=r;const seen=new Set();for(const [a,b] of [[0,0],[10,0],[-10,0],[0,10],[0,-10]])for(const p of index.near(x+a,z+b)){if(seen.has(p))continue;seen.add(p);if(p.bbox[0]>x+r||p.bbox[2]<x-r||p.bbox[1]>z+r||p.bbox[3]<z-r)continue;
  for(const ring of p.rings)for(let i=0;i<ring.length;i++){const [ax,az]=ring[i],[bx,bz]=ring[(i+1)%ring.length],dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz;if(!l)continue;const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l)),px=ax+dx*t,pz=az+dz*t,q=hypot(x-px,z-pz);if(q<d){d=q;best={x:px,z:pz,d:q,ax,az,bx,bz};}}}
 return best;}
// Junction boxes (signal and telecom cabinets) come from street photos, placed to within a few metres with no heading:
// they stood out in the pavement, on kerbs and against trees, all facing north. A cabinet stands against something:
// a house wall within 8 m (its back 8 cm off the wall, its long side along it), else the kerb within 6 m (0.7 m back
// from it, long side along it, where the signal cabinets stand at a junction). With neither near it goes (the middle
// of a square or a park), and so does one that would land in a house, on a carriageway or cycle track, within a metre
// of a tree's trunk or within 3 m of a cabinet already placed. houses, wheels: SpatialIndex of footprints and of the
// carriageway and cycle tracks; trunk: trunksNear(trees) of geo.js. -> {items, walled, kerbed, dropped}
export function placeBoxes(items,{houses,wheels,trunk=()=>null}){
 const depth=SOLIDS['junction-box'][1],half=SOLIDS['junction-box'][0]/2,kept=[];let walled=0,kerbed=0,dropped=0;
 // the spot `off` metres out from the outline piece e, on the side `clear` holds (a point half a metre out is tested), not hanging past the piece's end
 const beside=(e,off,clear,it)=>{let dx=e.bx-e.ax,dz=e.bz-e.az;const l=hypot(dx,dz);dx/=l;dz/=l;let t=(e.x-e.ax)*dx+(e.z-e.az)*dz;if(l>2*half+.3)t=Math.max(half+.15,Math.min(l-half-.15,t));else t=l/2;
  const x=e.ax+dx*t,z=e.az+dz*t,side=(it.x-x)*-dz+(it.z-z)*dx>=0?1:-1;for(const s of [side,-side]){const nx=-dz*s,nz=dx*s;if(clear(x+nx*.5,z+nz*.5))return {x:x+nx*off,z:z+nz*off,yaw:Math.atan2(nx,nz)};}return null;};
 const out=items.filter(it=>{if(it.k!=='junction-box')return true;
  const wall=edgeOf(houses,it.x,it.z,8);let to=wall&&beside(wall,depth/2+.08,(x,z)=>!houses.at(x,z),it);
  if(wall){if(to)walled++;}else{const kerb=edgeOf(wheels,it.x,it.z,6);to=kerb&&beside(kerb,.7,(x,z)=>!wheels.at(x,z),it);if(to)kerbed++;}
  if(!to||houses.at(to.x,to.z)||wheels.at(to.x,to.z)||trunk(to.x,to.z,1)||kept.some(q=>hypot(q.x-to.x,q.z-to.z)<3)){if(to)wall?walled--:kerbed--;dropped++;return false;}
  it.x=+to.x.toFixed(2);it.z=+to.z.toFixed(2);it.yaw=+to.yaw.toFixed(3);it.bare=it.mb;kept.push(it);return true;});
 return {items:out,walled,kerbed,dropped};
}
// The city's rack register lists several racks at one address on one point (232 pairs on the same spot, 84 within
// 0.35 m): they were drawn through each other. One rack per 0.35 m. -> {items, dropped}
export function dropDoubledRacks(items){const G=1,grid=new Map();let dropped=0;
 const out=items.filter(it=>{if(it.k!=='bike-rack')return true;const gx=Math.floor(it.x/G),gz=Math.floor(it.z/G);
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const q of grid.get((gx+i)+','+(gz+j))||[])if(hypot(q.x-it.x,q.z-it.z)<.35){dropped++;return false;}
  const k=gx+','+gz;let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(it);return true;});
 return {items:out,dropped};}
// What still stands in something else once everything has its place (the game's own list on 24 Dec, pieces within 0.35 m
// of each other: 16 pairs of bollards, 54 bins on a post or in a bench or cabinet, 19 benches through a rack or a post,
// 18 racks with a post through them, 9 cabinets on a post). Of two such pieces the looser one goes: a bin before a bench
// before a rack before a bollard, a hydrant, a drinking post, a cabinet; of two of a kind the second. Posts, signs, lamps
// and signal heads stay: two of those on one spot read as one post that carries both (a walk signal under a traffic
// light, a sign on a lamp post), except two lamps or two shelters, which are one listed twice. Two signal heads a
// hand's width apart stood as two posts side by side (73 walk signals 15 to 35 cm from a traffic light: one real post
// seen in two photos): the second takes the first one's spot. Two sign posts on one spot are often one sign listed
// twice in the register (43 of 69 pairs carry a plate both have, facing the same way: two no-left-turn discs half over
// each other): the second loses the plates the first already shows, and goes when none is left; plates the first
// does not show move onto its post, stacked under the others, where the lowest still hangs 0.8 m up (LOWEST_PLATE).
// Hung lamps and the roadworks' barriers are not looked at. Last of the tidy-ups (main-furniture.js): nothing moves
// further than 35 cm, so the ground flags (scripts/furniture-ground.mjs) hold.
// -> {items, dropped, kinds, shared, plates, merged}
export const LOWEST_PLATE=.8;
// How far over the height field the street is drawn (the surface chunks' own heights: paving, asphalt and setts, the pad under a roof),
// and how far under its own origin a rack bicycle's tyres reach: what loose furniture is lifted by to stand on the ground it is seen on.
export const GROUND_LIFT=Object.freeze({paving:.045,road:.07,pad:.065}),RACK_BIKE_LIFT=.028; // pad: drawn at 8.5 cm, and paving at 5 over some of them: between the two
export const LOOSE=['bin','bench','bike-rack','bollard','hydrant','drinking-post','junction-box'],ONE_OF=new Set(['lamp','mast-lamp','park-lamp','steel-pole','shelter','toilet']),SIGNALS=new Set(['traffic-light','crossing-light']);
export function dropClashing(items,reach=.35,codeOf=null){ /* codeOf(face): the register's code of a sign face (the layer's `faces`), for the plates' real sizes */const G=1,grid=new Map(),gone=new Set(),kinds={},rank=k=>{const i=LOOSE.indexOf(k);return i<0?99:i;};let shared=0,plates=0,merged=0;
 const facing=(it,i)=>it.yaws?.[i]??it.yaw??0,sameWay=(p,q)=>Math.abs(Math.atan2(Math.sin(p-q),Math.cos(p-q)))<.35;
 const seen=it=>it.k!=='wire-lamp'&&it.k!=='barrier'&&it.k!=='cone';
 items.forEach((it,i)=>{if(!seen(it))return;const k=Math.floor(it.x/G)+','+Math.floor(it.z/G);let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(i);});
 const out=i=>{gone.add(i);kinds[items[i].k]=(kinds[items[i].k]||0)+1;};
 items.forEach((a,i)=>{if(!seen(a)||gone.has(i))return;const gx=Math.floor(a.x/G),gz=Math.floor(a.z/G),ra=rank(a.k);
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const j of grid.get((gx+dx)+','+(gz+dz))||[]){if(j<=i||gone.has(j))continue;const b=items[j];if(hypot(a.x-b.x,a.z-b.z)>=reach)continue;
   const rb=rank(b.k);if(ra===99&&rb===99){if(a.k===b.k&&ONE_OF.has(a.k))out(j);else if(SIGNALS.has(a.k)&&SIGNALS.has(b.k)&&(b.x!==a.x||b.z!==a.z)){b.x=a.x;b.z=a.z;shared++;}
    else if(a.k==='sign'&&b.k==='sign'&&b.faces?.length&&a.faces?.length){const keep=[];b.faces.forEach((f,q)=>{if(!a.faces.some((g,p)=>g===f&&sameWay(facing(a,p),facing(b,q))))keep.push(q);});
     if(!keep.length){out(j);continue;}
     // what is left is another sign, 15 to 35 cm from the first: its plates go onto the first post where they fit under the others (two discs stood half over each other)
     const faces=[...a.faces,...keep.map(q=>b.faces[q])],yaws=[...a.faces.map((_,p)=>facing(a,p)),...keep.map(q=>facing(b,q))];
     if(Math.min(...plateLayout(codeOf?faces.map(face=>({face,code:codeOf(face)})):faces,yaws).map(pl=>pl.y-pl.height/2))>=LOWEST_PLATE){plates+=b.faces.length-keep.length;a.faces=faces;a.yaws=yaws;merged++;out(j);}
     else if(keep.length<b.faces.length){plates+=b.faces.length-keep.length;if(Array.isArray(b.yaws)&&b.yaws.length===b.faces.length)b.yaws=keep.map(q=>b.yaws[q]);b.faces=keep.map(q=>b.faces[q]);}}
    continue;}
   if(ra<rb){out(i);return;}out(j);}});
 return {items:items.filter((_,i)=>!gone.has(i)),dropped:gone.size,kinds,shared,plates,merged};}
// A post, rack, bin or bollard within 0.45 m of a tree's trunk stood in the tree (93 pieces: the registers and the
// tree register each place their own to within half a metre). It steps 0.9 m out from the trunk's middle, the way it
// already lay from it, and goes when that spot is a carriageway, a cycle track, a house or another trunk. Benches have
// their own rule (placeBenches), lamps on wires hang over the street. trunk: trunksNear(trees) of geo.js. -> {items, moved, dropped}
export function outOfTrunks(items,{trunk,houses,wheels}){let moved=0,dropped=0;
 const out=items.filter(it=>{if(it.k==='bench'||it.k==='wire-lamp')return true;const p=trunk(it.x,it.z,.45);if(!p)return true;
  let dx=it.x-p[0],dz=it.z-p[1];const l=hypot(dx,dz);if(l<.02){dx=1;dz=0;}else{dx/=l;dz/=l;}
  for(const [ux,uz] of [[dx,dz],[-dz,dx],[dz,-dx],[-dx,-dz]]){const x=p[0]+ux*.9,z=p[1]+uz*.9;if(trunk(x,z,.45)||wheels.at(x,z)||houses.at(x,z))continue;it.x=+x.toFixed(2);it.z=+z.toFixed(2);it.bare=it.mb;moved++;return true;}
  dropped++;return false;});
 return {items:out,moved,dropped};}
// Benches are photo detections placed to within a few metres, and 920 came with no heading (all faced north). One
// beside a street now stands 0.9 m back from the kerb with its seat along it, facing the street; one placed in
// the carriageway is moved off it (dropped when that puts it in a house or another lane). houses, wheels (carriageway
// and cycle tracks: a bench stood on the cycle track), walk: SpatialIndex of footprints, road and footway polygons.
// trunk (optional): trunksNear(trees) of geo.js. -> {items, moved, turned, dropped, parked, doubled, treed}
export function placeBenches(items,{houses,wheels,walk,trunk=null}){
 const kerb=(x,z)=>{let best=null,d=Infinity;const seen=new Set(); // wheels: carriageway and cycle tracks (a bench stood on the cycle track)
  for(const [a,b] of [[0,0],[10,0],[-10,0],[0,10],[0,-10]])for(const p of wheels.near(x+a,z+b)){if(seen.has(p))continue;seen.add(p);if(p.bbox[0]>x+8||p.bbox[2]<x-8||p.bbox[1]>z+8||p.bbox[3]<z-8)continue;
   for(const r of p.rings)for(let i=0;i<r.length;i++){const [ax,az]=r[i],[bx,bz]=r[(i+1)%r.length],dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz;if(!l)continue;const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l)),px=ax+dx*t,pz=az+dz*t,q=hypot(x-px,z-pz);if(q<d){d=q;best={x:px,z:pz,d:q};}}}
  return best;};
 // away from the streets (parks, squares) a bench with no heading faces the footway it stands on or beside
 let moved=0,turned=0,dropped=0,parked=0;items=items.filter(it=>{if(it.k!=='bench')return true;const e=kerb(it.x,it.z);
  if(!e||e.d>7){if(it.yaw)return true;const w=edgeOf(walk,it.x,it.z,6);if(w&&w.d>.05){const on=!!walk.at(it.x,it.z),sx=(it.x-w.x)/w.d,sz=(it.z-w.z)/w.d;it.yaw=on?Math.atan2(sx,sz):Math.atan2(-sx,-sz);parked++;}return true;}
  const inside=!!wheels.at(it.x,it.z);let ux=it.x-e.x,uz=it.z-e.z;const l=hypot(ux,uz);if(l<.01)return false;ux/=l;uz/=l;if(inside){ux=-ux;uz=-uz;} // (ux,uz): from the kerb into the pavement
  if(inside||e.d<.9){const x=e.x+ux*.9,z=e.z+uz*.9;if(wheels.at(x,z)||houses.at(x,z)){dropped++;return false;}it.x=x;it.z=z;it.bare=it.mb;moved++;} /* mb: off the drawn surfaces where moved (scripts/furniture-ground.mjs) */
  it.yaw=Math.atan2(-ux,-uz);turned++;return true;}); // the seat faces +Z in the bench model: towards the street
 // A bench within 1.1 m of a tree's trunk stood in the tree (the seat is 1.8 m long): it slides along its own seat to
 // 1.7 m from the trunk, on its own side of it first, and goes when both spots are taken by a tree, a house or a road.
 let treed=0;if(trunk)items=items.filter(it=>{if(it.k!=='bench')return true;const p=trunk(it.x,it.z,1.1);if(!p)return true;
  const sx=Math.cos(it.yaw||0),sz=-Math.sin(it.yaw||0),a=(it.x-p[0])*sx+(it.z-p[1])*sz,bx=it.x-sx*a,bz=it.z-sz*a; // (bx,bz): beside the trunk, on the bench's line
  for(const s of a>=0?[1,-1]:[-1,1]){const x=bx+sx*s*1.7,z=bz+sz*s*1.7;if(trunk(x,z,1.1)||wheels.at(x,z)||houses.at(x,z))continue;it.x=+x.toFixed(2);it.z=+z.toFixed(2);it.bare=it.mb;treed++;return true;}
  dropped++;return false;});
 // One bench seen from several photos lands as two or three a metre or two apart, and the kerb snap above lines them
 // up on the same spot (end to end and through each other on Langebro): the first stays, one overlapping it is dropped.
 let doubled=0;{const grid=new Map(),G=4;items=items.filter(it=>{if(it.k!=='bench')return true;const gx=Math.floor(it.x/G),gz=Math.floor(it.z/G);
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const q of grid.get((gx+i)+','+(gz+j))||[])if(benchesOverlap(q,it)){doubled++;return false;}
  const k=gx+','+gz;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(it);return true;});}
 return {items,moved,turned,dropped,parked,doubled,treed};
}
// Two benches closer than a seat's length and BENCH_GAP (SOLIDS.bench: 1.8 m) are one bench seen twice: end to end they
// touch, side by side they stand one behind the other.
export const BENCH_GAP=.6;
export const benchesOverlap=(a,b,w=SOLIDS.bench[0])=>hypot(a.x-b.x,a.z-b.z)<w+BENCH_GAP;
// Dated furniture (the city's current roadworks, scripts/kk-roadworks.py: since/until as YYYY-MM-DD) stands from a day
// before its first day to the end of the day after its last; undated furniture always. now: ms since the epoch.
export function datedNow(it,now=Date.now()){const day=864e5;return !(it.until&&now>Date.parse(it.until)+2*day)&&!(it.since&&now<Date.parse(it.since)-day);}
// A stable id per object: Mapillary feature id, else its source and place in the file.
const itemId=(it,i)=>`mapped-${it.k}-${it.mly?.[0]??`${it.src||'item'}-${i}`}`;
export const KNOCKABLE={bin:{radius:.26},barrier:{radius:.35},cone:{radius:.2}};

// Plates on one sign post: grouped by facing, each group stacked down from the top, complementary plates last.
export function plateLayout(faces,yaws,top=2.95,gap=.07){
 const groups=[],out=[];
 faces.forEach((face,i)=>{const yaw=yaws?.[i]??0,g=groups.find(g=>Math.abs(Math.atan2(Math.sin(g.yaw-yaw),Math.cos(g.yaw-yaw)))<1.05);if(g)g.faces.push(face);else groups.push({yaw,faces:[face]});});
 for(const g of groups){let y=top;for(const face of g.faces){const [w,h]=PLATE_SIZE[signFace(face.code??face).shape]||[.64,.64];out.push({face:face.face??face,yaw:g.yaw,y:y-h/2,width:w,height:h});y-=h+gap;}}
 return out;
}

// Vertex-coloured, non-indexed geometry so every painted part merges into one mesh.
function paint(g,hex){
 if(g.index){const o=g;g=o.toNonIndexed();o.dispose();}g.deleteAttribute('uv');
 const c=new THREE.Color(hex),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);
 g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;
}
const cyl=(r0,r1,h,y,hex,seg=7)=>paint(new THREE.CylinderGeometry(r0,r1,h,seg).translate(0,y,0),hex);
const box=(w,h,d,x,y,z,hex)=>paint(new THREE.BoxGeometry(w,h,d).translate(x,y,z),hex);
const METAL='#7d8689',DARK='#1d2629',WOOD='#5c4a3a';
// A bar from a to b ([x,y,z]) of half width r (a 4-sided prism), and a flat plank of width w (across, along z) from a to b.
function leg(a,b,r,hex){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),g=new THREE.CylinderGeometry(r,r,d.length(),4);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize()));g.translate((A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2);return paint(g,hex);}
function slope(a,b,w,hex,t=.05){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),g=new THREE.BoxGeometry(d.length(),t,w);const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1,0,0),d.clone().normalize());g.applyQuaternion(q);g.translate((A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2);return paint(g,hex);}

// Post templates in local space: base at the origin, facing +Z (lamp arms reach towards +Z, over the road).
function postParts(kind){
 if(kind==='lamp')return [cyl(.055,.1,8.4,4.2,METAL),box(.07,.07,1.5,0,8.3,.72,METAL),box(.26,.1,.6,0,8.27,1.5,'#3a4245'),box(.2,.02,.5,0,8.21,1.5,'#f2efe0')];
 if(kind==='traffic-light')return [cyl(.065,.085,3.4,1.7,'#566166',6),box(.27,.8,.23,0,3.1,.05,DARK)];
 if(kind==='crossing-light')return [cyl(.06,.075,2.85,1.42,'#566166',6),box(.25,.56,.2,0,2.5,.05,DARK)];
 if(kind==='steel-pole')return [cyl(.05,.06,4.2,2.1,'#8b9496',7),cyl(.06,.06,.05,4.22,'#5d6567',7)];
 if(kind==='pole')return [cyl(.11,.14,8.5,4.25,WOOD),box(1.4,.08,.08,0,7.9,0,WOOD)];
 if(kind==='mast-lamp')return [cyl(.04,.075,5.4,2.7,'#3b3f42',8),cyl(.05,.05,.12,5.42,'#2c3033',8),cyl(.12,.24,.34,5.62,'#2c3033',10),cyl(.2,.2,.04,5.44,'#fff3d6',10)];
 if(kind==='park-lamp')return [cyl(.045,.06,2.8,1.4,'#3b3f42',8),cyl(.08,.22,.12,2.9,'#e9e6dc',12),cyl(.1,.28,.12,3.02,'#e9e6dc',12),cyl(.04,.12,.1,3.14,'#e9e6dc',12),cyl(.16,.16,.03,2.86,'#fff3d6',10)];
 if(kind==='lantern')return [cyl(.06,.08,2.6,1.3,'#3b2e22',6),box(.08,.08,.5,0,2.5,.22,'#2a221a'),box(.32,.42,.32,0,2.62,.42,'#1d1a17'),box(.26,.32,.26,0,2.62,.42,'#f6dca0'),cyl(.02,.22,.16,0,2.91,.42,'#1d1a17',4)];
 if(kind==='parking-meter')return [cyl(.04,.045,1.1,.55,'#4a5255'),box(.24,.38,.2,0,1.3,0,'#2b5d8f')];
 return [];
}
// One wire lamp: wire points (pairs for LineSegments) rising from the shade to anchors a and b metres either
// side, plus pole positions where no wall was in reach. The shade itself is instanced. A lamp hangs from two wires
// or not at all: with one anchor missing it hung from a single wire to one facade, in the air over the street.
// crowded(it): new poles are not wanted here (the caller's forest rule); then the lamp is left out. → wires drawn (0 or 2)
const WIRE_LOW=7.1,WALL_REACH=3,WALK_REACH=14,WIRE_TOP=8.9;
// A wall a lamp's wire can end on: a house that is drawn and stands as high as the wire's end. The mapped footprint of a
// station's roof or kiosk (4 m high, or not drawn at all) took the end of a wire, which then stopped in the air over it
// ("one of the wires ends in mid air", Daniel at Nørreport, 25 Dec 2026); so did any shed or garage under 9 m.
export const wireWall=index=>(x,z)=>{const b=index.at(x,z);return !!b&&!b.gone&&!b.station&&!(b.height<WIRE_TOP);};
// ...and where it ends on no wall, its pole stands on open ground: not in a kiosk or through a station's roof (the
// search in wireLines brings it back toward the lamp).
export const wireEnds=(index,poleAllowed=()=>true,indoors=()=>false,afoot=null)=>{const wall=wireWall(index);return {...(afoot?{afoot}:{}),wallAt:(x,z)=>wall(x,z)||indoors(x,z),poleAllowed:(x,z)=>poleAllowed(x,z)&&![[0,0],[.4,0],[-.4,0],[0,.4],[0,-.4]].some(([i,j])=>index.at(x+i,z+j)||indoors(x+i,z+j))};}; /* indoors(x,z): in a shop's room or under a covered walk (main-parts.js inNotch). The houses' outlines are notched there for feet, so a wire that ended on such a front found no wall and no footprint: its mast stood in GULDSMEDEN's doorway, in the wall's own line (the helper on ship 237, 29 Dec 2026). There the wire ends on the house as before and no mast stands */ // 0.4 m clear of any footprint
// A lamp with no wall mapped at either end got two poles, 7 m to each side along a line taken from the nearest street's
// direction. In a walking street that direction is the next street's, the line ran down the middle of the street and its
// two poles stood in everybody's way (seven lamps in a row down Frederiksborggade from Nørreport: "you dont have those 2
// poles in reality", Daniel, 26 Dec 2026). 2,375 of the 10,192 wire lamps are mapped so. Such a lamp is turned to where
// houses do stand on both sides, the shortest way across (AIM.turns directions, walls from AIM.from to AIM.reach metres,
// the whole wire no longer than AIM.span), and hangs between them; with no such pair of walls (a square) it keeps its poles.
export const AIM={turns:12,from:2,reach:24,span:40,step:.5};
export function wireAim(it,wallAt,A=AIM){let best=null;for(let k=0;k<A.turns;k++){const yaw=(it.yaw||0)+k*Math.PI/A.turns,s=Math.sin(yaw),c=Math.cos(yaw),hit=dir=>{for(let d=A.from;d<=A.reach+1e-9;d+=A.step)if(wallAt(it.x+s*dir*d,it.z+c*dir*d))return d;return 0;},a=hit(1),b=a&&hit(-1);
  if(a&&b&&a+b<=A.span&&(!best||a+b<best.a+best.b-1e-9))best={yaw,a,b};}return best;}
export function wireLines(it,out,poles,{poleAllowed=()=>true,wallAt=null,crowded=()=>false,afoot=null}={}){
 if(it.pa&&it.pb&&wallAt){const aim=wireAim(it,wallAt);if(aim)it={...it,yaw:aim.yaw,a:aim.a,b:aim.b,pa:false,pb:false};}
 const yaw=it.yaw||0,gy=groundAt(it.x,it.z),c=Math.cos(yaw),s=Math.sin(yaw),g=poles.grid??=new Map(),ends=[];
 const standing=(ex,ez)=>{const gx=Math.floor(ex/3),gz=Math.floor(ez/3);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const p=(g.get((gx+i)+','+(gz+j))||[]).find(p=>hypot(p[0]-ex,p[1]-ez)<3);if(p)return p;}return null;};
 for(let [len,dir,pole] of [[it.a||7,1,it.pa],[it.b||7,-1,it.pb]]){
  // Every wire must end on something: a wall (searched a few metres either side of the mapped anchor) or a
  // pole that is allowed where it stands (moved back toward the lamp if the mapped spot is in a lane).
  // Wires that ended in mid-air, where a pole was dropped from a lane or no wall stood, read as cut lines.
  const at=d=>[it.x+s*dir*d,it.z+c*dir*d];
  // afoot(x,z): no traffic lane there. A lamp that hangs over paving (a walking street, a square) is strung on to the
  // house while only paving lies between, up to WALK_REACH past its anchor: on Amagertorv a mast stood in the middle of
  // the square, 7 m off BOLIG & FORM's front, where in the street the lamps hang from house to house (seen in a check
  // picture of the new walkers, 29 Dec 2026). Where a lane lies under the lamp or in the wire's way, as before.
  if(!pole&&wallAt){let hit=0;for(let d=Math.max(1.5,len-3);d<=len+WALL_REACH;d+=.5)if(wallAt(...at(d))){hit=d;break;}
   if(!hit&&afoot&&afoot(it.x,it.z)){let clear=true;for(let d=1;d<=len+WALL_REACH&&clear;d+=1)clear=afoot(...at(d));for(let d=len+WALL_REACH+.5;clear&&d<=len+WALK_REACH;d+=.5){if(!afoot(...at(d)))break;if(wallAt(...at(d))){hit=d;break;}}}
   if(hit)len=hit;else pole=true;} // reach: a facade 6 m past the anchor strung the wire across the whole pavement
  // ...and a wire with no anchor mapped on its side (a mast 7 m along the line) is strung to the nearest house on that
  // side instead, where the lamp hangs over paving and only paving lies between: the line of the mapped side ran
  // down the length of the square there, and the mast stood in the middle of it (Amagertorv, wire-pole at 158,135).
  // The two wires of a lamp pull against each other: the second is not strung to the house the first ends on.
  if(pole&&afoot&&wallAt&&afoot(it.x,it.z)){let best=null;const first=ends[0]&&[ends[0][0]-it.x,ends[0][1]-it.z],fl=first&&hypot(first[0],first[1]);
   for(let k=-8;k<=8;k++){const t=k*Math.PI/18,ct=Math.cos(t),st=Math.sin(t),dx=(s*ct+c*st)*dir,dz=(c*ct-s*st)*dir;if(fl&&(dx*first[0]+dz*first[1])/fl>-.2)continue;
    for(let d=1.5;d<=WALK_REACH+6;d+=.5){const x=it.x+dx*d,z=it.z+dz*d;if(!afoot(x,z))break;if(wallAt(x,z)){if(!best||d<best.d)best={d,x,z};break;}}}
   if(best){ends.push([best.x,best.z,false,false]);continue;}}
  if(pole&&!poleAllowed(...at(len))){let ok=0;for(let d=len-.5;d>=2;d-=.5)if(poleAllowed(...at(d))){ok=d;break;}if(!ok)return 0;len=ok;}
  // several wires ending together share one pole: snap to a pole already standing within 3 m
  let [ex,ez]=at(len),fresh=false;if(pole){const near=standing(ex,ez);if(near)[ex,ez]=near;else fresh=true;}
  ends.push([ex,ez,pole,fresh]);
 }
 if(ends.some(e=>e[3])&&crowded(it))return 0;
 for(const [ex,ez,pole,fresh] of ends){
  if(fresh&&!standing(ex,ez)){const p=[ex,ez],k=Math.floor(ex/3)+','+Math.floor(ez/3);poles.push(p);if(!g.has(k))g.set(k,[]);g.get(k).push(p);}
  const top=pole?8.2:WIRE_TOP,steps=4;let px=it.x,pz=it.z,py=gy+WIRE_LOW+.55;
  for(let k=1;k<=steps;k++){const t=k/steps,x=it.x+(ex-it.x)*t,z=it.z+(ez-it.z)*t,y=gy+WIRE_LOW+.55+(top-WIRE_LOW-.55)*Math.pow(t,1.6);out.push(px,py,pz,x,y,z);px=x;py=y;pz=z;}
 }
 return ends.length;
}
const LENSES={'traffic-light':[[3.35,'red'],[3.1,'amber'],[2.85,'green']],'crossing-light':[[2.62,'red'],[2.38,'green']]};
const lensColours=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,new THREE.Color(v)])); // as colours, not strings: every update parsed a colour string per lens (1.7 MB of garbage a second)
const LENS_ON=lensColours({red:'#ff392b',amber:'#ffb43a',green:'#47ec9b'}),LENS_OFF=lensColours({red:'#382927',amber:'#3a3322',green:'#233a32'});

// Sign atlas: every face used by the city, front and a grey back silhouette, drawn once on a canvas.
function signAtlas(faces,cell=128){
 const cols=16,rows=Math.max(1,Math.ceil(faces.length*2/cols)),canvas=document.createElement('canvas');canvas.width=cols*cell;canvas.height=rows*cell;
 const c=canvas.getContext('2d'),uv=new Map();
 faces.forEach(({face,code},i)=>{
  const spec=signFace(code||face);
  for(const back of [0,1]){const k=i*2+back,x=(k%cols)*cell,y=Math.floor(k/cols)*cell;
   c.save();c.beginPath();c.rect(x,y,cell,cell);c.clip();drawSignFace(c,spec,x+2,y+2,cell-4,cell-4);
   if(back){c.globalCompositeOperation='source-atop';c.fillStyle='#8f989b';c.fillRect(x,y,cell,cell);}c.restore();
   uv.set(`${face}:${back}`,[x/canvas.width,1-(y+cell)/canvas.height,cell/canvas.width,cell/canvas.height]);}
 });
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
 return {texture,uv};
}
function plateGeometry(size,rect){
 const g=new THREE.PlaneGeometry(size,size),uv=g.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,rect[0]+uv.getX(i)*rect[2],rect[1]+uv.getY(i)*rect[3]);
 g.deleteAttribute('normal');g.computeVertexNormals();return g.toNonIndexed();
}

// rangeScale: phones draw the knockable sets nearer (0.55: bins, racks, benches, bikes cost ~150k triangles at full range)
// The frame colours of the bicycles in the racks: main.js bakes the scanned bicycle in each, and one taken from a rack is ridden in its own.
export const RACK_BIKE_COLOURS=['#1d1f22','#2d4f7a','#7a2a20','#3f5d45','#c9c4b8','#e8e4da','#5b6d3a'];
export function createMappedFurniture(layer,{rangeScale=1,player=()=>null,mobility=()=>null,canvas=globalThis.document,poleAllowed=()=>true,wallAt=null,afoot=null,rackBikes=null,models={}}={}){
 const group=new THREE.Group();group.name='Mapped street furniture';group.visible=false; // until the first update: the pooled batches (bins, seven kinds of parked bicycle, ...) are created at full count, and every frame drawn while the game loaded drew all of them, 14.7 million triangles ("worst 208 ms" in a phone's ?fps line on the loading card)
 const items=layer?.items||[],obstacles=[],chunks=new Map(),lights=[];
 const baseY=it=>groundAt(it.x,it.z)+(it.drop||0); // drop (main.js, from furniture.json's bare flag): off the paving the ground is drawn under the height field, and an item at groundAt floated
 const painted=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.2});
 const atlas=canvas&&layer.faces?.length?signAtlas(layer.faces):null;layer.faces??=[];
 const plates=new THREE.MeshStandardMaterial({map:atlas?.texture||null,alphaTest:.5,roughness:.55,side:THREE.FrontSide});
 const templates=new Map(),m4=new THREE.Matrix4(),q=new THREE.Quaternion(),UP=new THREE.Vector3(0,1,0),one=new THREE.Vector3(1,1,1),zero=new THREE.Vector3(),v=new THREE.Vector3();
 const C=rangeScale<1?125:CHUNK; /* phones: 125 m post chunks shown to the shorter range (posts were drawn ~560 m out, 170k triangles; with 250 m chunks 47k of a 720k frame were still posts, most of them in the far half of a chunk) */
 const chunkOf=(x,z)=>{const key=`${Math.floor(x/C)},${Math.floor(z/C)}`;
  if(!chunks.has(key)){const signs=createBreakableSigns(`Mapped furniture posts ${key}`),g=new THREE.Group();g.name='Mapped furniture chunk';group.add(g);
   chunks.set(key,{key,group:g,signs,recipes:[],meshes:[],centre:[(Math.floor(x/C)+.5)*C,(Math.floor(z/C)+.5)*C]});}
  return chunks.get(key);};
 const place=(geometry,x,z,yaw,chunk,i,list,y=groundAt(x,z))=>{geometry.applyMatrix4(m4.compose(v.set(x,y,z),q.setFromAxisAngle(UP,yaw),one));chunk.signs.tag(geometry,i);list.push(geometry);};

 // Instanced items: one batch per kind for the whole city, holding only the instances near the player and
 // refilled as the player moves (pools, refillPools below). They used to be one batch per kind per 250 m chunk:
 // ~13 kinds x ~16 visible chunks, about 200 draw calls for benches, racks, bollards and bikes alone.
 const pooled=new THREE.Group();pooled.name='Mapped furniture (pooled near the player)';group.add(pooled);
 const pools=[],POOL_CELL=100;
 function chunkedInstances(list,geometry,material,name,pose,{shadow=true,range=VIEW_RANGE+70}={}){
  if(!list.length)return;
  const n=list.length,mats=new Float32Array(n*16),cells=new Map();
  list.forEach((it,i)=>{const [x,z,yaw]=pose(it);m4.compose(v.set(x,groundAt(x,z)+(it.drop||0),z),q.setFromAxisAngle(UP,yaw||0),one).toArray(mats,i*16);
   const k=Math.floor(x/POOL_CELL)*100000+Math.floor(z/POOL_CELL);let l=cells.get(k);if(!l)cells.set(k,l=[]);l.push(i);});
  const mesh=new THREE.InstancedMesh(geometry,material,n);mesh.name=name;mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.count=0;mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);pooled.add(mesh);pools.push({mesh,mats,cells,range,at:null});
 }
 function refillPools(p,force=false){
  for(const pool of pools){
   if(!force&&pool.at&&hypot(pool.at[0]-p.x,pool.at[1]-p.z)<Math.min(60,pool.range*.2))continue;pool.at=[p.x,p.z];
   const {mesh,mats,cells,range}=pool,arr=mesh.instanceMatrix.array,r2=range*range;let c=0;
   const i0=Math.floor((p.x-range)/POOL_CELL),i1=Math.floor((p.x+range)/POOL_CELL),j0=Math.floor((p.z-range)/POOL_CELL),j1=Math.floor((p.z+range)/POOL_CELL);
   for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const l=cells.get(i*100000+j);if(!l)continue;
    for(const k of l){const dx=mats[k*16+12]-p.x,dz=mats[k*16+14]-p.z;if(dx*dx+dz*dz>r2)continue;arr.set(mats.subarray(k*16,k*16+16),c*16);c++;}}
   mesh.count=c;flagRange(mesh.instanceMatrix,c);}
 }
 // Breakable posts.
 items.forEach((it,index)=>{const spec=POSTS[it.k];if(!spec)return;
  const chunk=chunkOf(it.x,it.z),yaw=it.yaw||0;let height=spec.height;
  const layout=it.k==='sign'?plateLayout((it.faces||[]).map(face=>({face,code:layer.faces.find(f=>f.face===face)?.code})),it.yaws):[];
  if(layout.length)height=Math.max(...layout.map(p=>p.y+p.height/2))+.05;
  const i=chunk.signs.post({id:itemId(it,index),x:it.x,z:it.z,y:baseY(it),yaw,height,radius:spec.radius,strength:spec.strength});
  // Geometry is placed only when the chunk is built near the player (buildChunk): a clone of every post city-wide held ~300 MB.
  if(it.k!=='sign'&&!templates.has(it.k))templates.set(it.k,models[it.k]||mergeGeometries(postParts(it.k))); /* Blender model (scripts/blender/furniture.py) where loaded */
  chunk.recipes.push(out=>{
  if(it.k==='sign')place(cyl(.031,.031,height,height/2,'#929b9d',6),it.x,it.z,0,chunk,i,out.painted,baseY(it));
  else place(templates.get(it.k).clone(),it.x,it.z,yaw,chunk,i,out.painted,baseY(it));
  for(const p of layout){const rect=atlas?.uv.get(`${p.face}:0`),back=atlas?.uv.get(`${p.face}:1`);if(!rect)continue;const size=Math.max(p.width,p.height);
   const front=plateGeometry(size,rect);front.translate(0,p.y,.045);place(front,it.x,it.z,p.yaw,chunk,i,out.plates,baseY(it));
   const rear=plateGeometry(size,back);rear.rotateY(Math.PI);rear.translate(0,p.y,.035);place(rear,it.x,it.z,p.yaw,chunk,i,out.plates,baseY(it));}
  });
  if(LENSES[it.k])lights.push({x:it.x,z:it.z,gy:baseY(it),yaw,kind:it.k,post:chunk.signs.bodies[i],edge:undefined});
 });
 // Wire-hung lamps: the Copenhagen street light, a dark shade on a steel wire strung between facades
 // (register span to the nearest wall on each side; a slim pole where no wall is in reach).
 const wireLamps=items.filter(it=>it.k==='wire-lamp'),wirePoles=[];
 if(wireLamps.length){
  {const hung=[],poled=[],crowded=it=>poled.some(q=>hypot(q.x-it.x,q.z-it.z)<24);for(const it of wireLamps){const chunk=chunkOf(it.x,it.z),w=chunk.wires??=[],p0=wirePoles.length;if(!wireLines(it,w,wirePoles,{poleAllowed,wallAt,crowded,afoot}))continue;
   // Open squares (Nørreport, Rådhuspladsen): the register lists a wire lamp every few metres, and with no facade
   // in reach each one stood on its own new poles, a forest of masts. Keep one pole-hung lamp per 24 m there (crowded).
   if(wirePoles.length>p0)poled.push(it);
   hung.push(it);}wireLamps.length=0;wireLamps.push(...hung);} // a shade with no wire is left out
  const shade=models['wire-shade']?models['wire-shade'].clone().translate(0,WIRE_LOW+.18,0):mergeGeometries([cyl(.012,.012,.5,WIRE_LOW+.3,'#24282a',4),cyl(.06,.06,.1,WIRE_LOW+.5,'#2c3033',8),cyl(.09,.42,.24,WIRE_LOW+.32,'#2c3033',8),cyl(.3,.3,.03,WIRE_LOW+.19,'#fff3d6',8)]);
  chunkedInstances(wireLamps,shade,painted,'Wire lamp shades',it=>[it.x,it.z,it.yaw],{shadow:false,range:rangeScale<1?VIEW_RANGE*rangeScale+40:VIEW_RANGE+70}); /* phones: 250 m (224 triangles a shade, unculled: ~70k at Kongens Nytorv to 450 m once the 8,400 lamps over the streets came back) */
  // Poles are already allowed where they stand and shared by wires ending within 3 m (wireLines snaps them).
  // A mast breaks away when the car hits it, as a lamp post does (breakable-signs.js). Its story: placement only at first, with no body
  // ("you can drive through poles with the car", Daniel, 25 Dec 2026); then a solid round post like a tree's trunk, and a quarter of the
  // 3,110 masts stand on a cycle track or on asphalt the pack does not know as carriageway (773, counted on the ground tiles, 27 Dec):
  // "poles in the middle of the road cannot be driven into, they stop the car". Now the car knocks it over and drives on, slowed.
  if(wirePoles.length){const mast=cyl(.06,.09,WIRE_MAST.height,WIRE_MAST.height/2,'#3b3f42',7);
   wirePoles.forEach(([x,z],n)=>{const chunk=chunkOf(x,z),y=groundAt(x,z),i=chunk.signs.post({id:`wire-pole-${n}`,x,z,y,yaw:0,height:WIRE_MAST.height,radius:WIRE_MAST.radius,strength:WIRE_MAST.strength});
    chunk.recipes.push(out=>place(mast.clone(),x,z,0,chunk,i,out.painted,y));});}
 }
 const wireMaterial=new THREE.LineBasicMaterial({color:'#1f2325'});
 for(const chunk of chunks.values()){
  if(chunk.wires?.length&&LAMP_WIRES.on){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(chunk.wires,3));const m=new THREE.LineSegments(g,wireMaterial);m.name='Lamp wires';chunk.group.add(m);chunk.wires=null;}
  chunk.group.add(chunk.signs.finish());
 }
 // Placed a few milliseconds a frame (the chunk starts 150 m before it shows), then merged in one go.
 function buildChunk(chunk,budget=Infinity){
  const t0=performance.now(),out=chunk.out??={painted:[],plates:[],next:0};
  // The pieces are merged in batches as they come, inside the same few milliseconds a frame: merging a whole chunk's
  // thousands of small geometries at the end was one frame of 50-150 ms each time a new 250 m of street came into range.
  const tidy=k=>{if(out[k].length<64)return;const m=mergeGeometries(out[k]);out[k].forEach(g=>g.dispose());out[k]=[];if(m)(out.merged[k]??=[]).push(m);};
  out.merged??={};
  while(out.next<chunk.recipes.length){chunk.recipes[out.next++](out);tidy('painted');tidy('plates');if(performance.now()-t0>budget)return false;}
  for(const k of ['painted','plates'])if(out.merged[k]){out[k]=[...out.merged[k],...out[k]];}
  const t1=performance.now();
  if(out.painted.length){const m=chunk.signs.mesh(mergeGeometries(out.painted),painted,{castShadow:false});m.name='Mapped furniture posts';chunk.meshes.push(m);}
  if(out.plates.length){const m=chunk.signs.mesh(mergeGeometries(out.plates),plates,{castShadow:false});m.name='Mapped sign plates';chunk.meshes.push(m);}
  [...out.painted,...out.plates].forEach(g=>g.dispose());chunk.out=null;chunk.mergeMs=performance.now()-t1;
  for(const m of chunk.meshes){releaseAfterUpload(m);chunk.group.add(m);}chunk.built=true;return true;
 }
 function dropChunk(chunk){for(const m of chunk.meshes){chunk.group.remove(m);m.geometry.dispose();}chunk.meshes=[];chunk.built=false;chunk.out=null;}

 // Signal lenses: one instanced disc per lens, lit from the nearest signalled approach the head faces.
 const lensCount=lights.reduce((n,l)=>n+LENSES[l.kind].length,0);let lenses=null;
 if(lensCount){
  const g=new THREE.CircleGeometry(.08,10);lenses=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial(),lensCount);lenses.name='Mapped signal lenses';lenses.frustumCulled=false;group.add(lenses);
  let k=0;for(const l of lights){l.lens=k;l.shown=false;k+=LENSES[l.kind].length;}
  lenses.count=0;
 }
 let signalGrid=null;
 function signalEdge(l,roads){
  // The head faces oncoming traffic: the approach that ends near it and travels towards its face.
  const fx=Math.sin(l.yaw),fz=Math.cos(l.yaw);let best=null,score=Infinity;
  // approaches indexed by their end point (40 m cells), rebuilt when streaming adds edges: scanning every
  // edge in the city per light made a long frame whenever a district's lights came into range together
  if(!signalGrid||signalGrid.count!==roads.edges.length){const g=new Map();roads.edges.forEach((e,i)=>{if(e.signal<0||e.points.length<2)return;const b=e.points.at(-1),k=Math.floor(b[0]/40)+','+Math.floor(b[1]/40);let list=g.get(k);if(!list)g.set(k,list=[]);list.push([i,e]);});signalGrid={count:roads.edges.length,g};}
  const near=[],gx=Math.floor(l.x/40),gz=Math.floor(l.z/40);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const item of signalGrid.g.get((gx+i)+','+(gz+j))||[])near.push(item);
  near.sort((a,b)=>a[0]-b[0]); // edge order, so ties resolve as in a full scan
  for(const [,e] of near){if(e.signal<0||e.points.length<2)continue;const a=e.points.at(-2),b=e.points.at(-1),d=hypot(b[0]-l.x,b[1]-l.z);if(d>35)continue;
   const len=hypot(b[0]-a[0],b[1]-a[1])||1,facing=((b[0]-a[0])*fx+(b[1]-a[1])*fz)/len,s=d+12*(1+facing);if(s<score){score=s;best=e;}}
  return best;
 }
 const colour=new THREE.Color();
 // Shown lenses are packed at the front of the instance buffer (count = shown): hidden ones were scaled to zero but still
 // drawn, every lens in the city (~100k triangles a frame on a phone for the handful near the player).
 let lensesAt=0;
 function updateLenses(p){
  if(!lenses)return;const sim=mobility();let moved=false,coloured=false;
  for(const l of lights){const show=!!p&&l.post.state==='upright'&&Math.abs(l.x-p.x)<SIGNAL_RANGE*SIGNAL_REACH.scale&&Math.abs(l.z-p.z)<SIGNAL_RANGE*SIGNAL_REACH.scale;if(show!==l.shown){l.shown=show;moved=true;}}
  if(moved){let n=0;for(const l of lights){if(!l.shown)continue;l.slot=n;
    LENSES[l.kind].forEach(([y],j)=>{m4.compose(v.set(l.x+Math.sin(l.yaw)*.18,y+l.gy,l.z+Math.cos(l.yaw)*.18),q.setFromAxisAngle(UP,l.yaw),one);lenses.setMatrixAt(n+j,m4);});n+=LENSES[l.kind].length;}
   lenses.count=n;flagRange(lenses.instanceMatrix,n);}
  for(const l of lights){
   if(!l.shown)continue;
   if(l.edge===undefined&&sim?.roads)l.edge=signalEdge(l,sim.roads);
   // Vehicle heads show the approach's phase; pedestrian heads show the opposite.
   const green=l.edge&&sim?signalGreen(l.edge,sim.time):null,go=l.kind==='crossing-light'&&green!==null?!green:green;
   const kind=LENSES[l.kind];for(let j=0;j<kind.length;j++){const c=kind[j][1];lenses.setColorAt(l.slot+j,(c==='red'&&go===false)||(c==='green'&&go===true)||(c==='amber'&&go===null)?LENS_ON[c]:LENS_OFF[c]);}coloured=true;
  }
  if(coloured)flagRange(lenses.instanceColor,lenses.count);
 }

 // Knockable light items and solid boxes.
 const knock=[],bikeSets=[]; // bikeSets: the bicycles in the racks, by colour, for the walker to take one (rideSourcesNear)
 const binParts=()=>[cyl(.028,.028,.55,.275,'#5b615f',6),cyl(.215,.2,.68,.86,'#3a4541',10),cyl(.23,.215,.06,1.22,'#2f3836',10)];
 const barrierParts=()=>[box(1.2,.05,.4,0,.03,0,'#2b2f30'),box(.05,1,.05,-.55,.5,0,'#c9ccc8'),box(.05,1,.05,.55,.5,0,'#c9ccc8'),box(1.2,.2,.03,0,.85,0,'#df4732'),box(1.2,.2,.03,0,.55,0,'#f5f5ef')];
 const coneParts=()=>[box(.34,.04,.34,0,.02,0,'#1d2022'),cyl(.03,.15,.68,.36,'#f06a2a',10),cyl(.075,.105,.12,.42,'#f5f5ef',10)];
 for(const [kind,parts] of [['bin',binParts],['barrier',barrierParts],['cone',coneParts]]){
  const list=items.filter(i=>i.k===kind);if(!list.length)continue;
  const g=models[kind]?models[kind].clone():mergeGeometries(parts());if(!models[kind])g.computeVertexNormals();
  const k=createKnockables(list.map((it,i)=>({id:itemId(it,i),x:it.x,z:it.z,yaw:it.yaw||0,drop:it.drop})),[{geometry:g,material:painted}],{...KNOCKABLE[kind],range:VIEW_RANGE*rangeScale});
  k.group.name=`Mapped ${kind}s`;group.add(k.group);knock.push(k);
 }
 const solidParts={bollard:([w,,h])=>[cyl(w*.45,w*.5,h,h/2,'#2f3436',8),cyl(w*.5,w*.5,.08,h*.82,'#c9a64a',8),cyl(w*.38,w*.45,.06,h+.03,'#2f3436',8)],'junction-box':([w,d,h])=>[box(w,h,d,0,h/2,0,'#8a9086'),box(w+.04,.05,d+.04,0,h+.02,0,'#6d736a')],
  bench:([w,d,h])=>[box(w,.06,.42,0,.45,.05,'#7a5a3e'),box(w,.4,.05,0,.75,-.18,'#7a5a3e'),box(.06,.45,.45,-w/2+.12,.22,0,'#2d3133'),box(.06,.45,.45,w/2-.12,.22,0,'#2d3133')],
  'bike-rack':([w,d,h])=>[box(w,.025,.025,0,.07,-.12,'#4c5356'),box(w,.025,.025,0,.07,.12,'#4c5356'),box(w-.3,.022,.022,0,.33,0,'#4c5356'),...[-.9,-.3,.3,.9].map(x=>box(.025,.3,.26,x,.2,0,'#4c5356'))], // Copenhagen ground rack: low wheel-slot rail (it reads as a fence when tall and empty)
  hydrant:([w,,h])=>[cyl(w*.4,w*.45,h,h/2,'#b8322a',8),cyl(w*.5,w*.5,.08,h,'#b8322a',8)],
  // Copenhagen's green drinking post (Københavns Kommune's register, scripts/kk-water-toilets.py): a cast-iron column on a
  // plinth, a collar and a domed cap, the bowl and its brass spout on the +Z side (a lighter green than the paint, which read black in the shade).
  'drinking-post':([w,,h])=>[cyl(w*.45,w*.5,.08,.04,'#3c7a4c',10),cyl(w*.24,w*.3,h-.22,.08+(h-.22)/2,'#46895a',10),cyl(w*.3,w*.3,.05,h-.12,'#3c7a4c',10),cyl(w*.06,w*.3,.1,h-.05,'#3c7a4c',10),
   cyl(w*.36,w*.2,.08,h-.3,'#3c7a4c',10).translate(0,0,w*.36),cyl(w*.28,w*.28,.012,h-.255,'#6f8a8c',10).translate(0,0,w*.36),box(.03,.05,.09,0,h-.17,w*.2,'#b8964a'),box(.04,.04,.03,0,h-.2,-w*.27,'#b8964a')],
  // Public toilet cabin (the register's Danfo, Københavner, Zenzo and pissoir kinds alike), door and WC sign on +Z.
  toilet:([w,d,h])=>[box(w+.06,.1,d+.06,0,.05,0,'#a3a69f'),box(w,h-.25,d,0,.1+(h-.25)/2,0,'#97a49c'),box(w+.2,.15,d+.2,0,h-.075,0,'#56625d'),box(w-.1,.05,d-.1,0,h-.17,0,'#f4efd8'),
   box(.9,2.05,.04,w*.15,1.12,d/2+.01,'#5a6862'),box(.04,.04,.06,w*.15-.36,1.1,d/2+.04,'#c9ccc8'),box(.36,.36,.02,-w*.3,1.95,d/2+.01,'#e9ece8'),box(.26,.26,.02,-w*.3,1.95,d/2+.025,'#2b62a8')],
  // Stop shelter, open towards the road (+Z): steel frame, roof, back and side glass, a bench and an advert panel at one end.
  shelter:([w,d,h])=>[...[-w/2+.05,w/2-.05].flatMap(x=>[box(.08,h,.08,x,h/2,-d/2+.06,'#3e4a4f'),box(.08,h,.08,x,h/2,d/2-.12,'#3e4a4f')]),box(w+.2,.12,d+.25,0,h+.06,0,'#4a565b'),
   box(w-.1,h-.35,.03,0,h/2+.1,-d/2+.06,'#a9c4cb'),box(.03,h-.35,d*.55,-w/2+.05,h/2+.1,-d*.2,'#a9c4cb'),box(.05,1.75,d*.62,w/2-.05,1.15,-d*.18,'#d8d3c4'),box(1.5,.06,.38,-.3,.47,-d/2+.3,'#5c4a3a'),box(.06,.45,.3,-.95,.23,-d/2+.3,'#2d3133'),box(.06,.45,.3,.35,.23,-d/2+.3,'#2d3133')],
  // Play equipment on the city's playgrounds (scripts/kk-playgrounds.py), our own low-poly shapes: a swing's A-frame with
  // two seats, a slide (platform on posts, ladder, chute down along +X), a climbing frame of bars, a spring rider, a timber
  // sandbox edge round the sand, a small football goal (open towards +Z).
  swing:([w,d,h])=>[...[-1,1].flatMap(sx=>[-1,1].map(sz=>leg([sx*(w/2-.1),0,sz*d*.42],[sx*(w/2-.1),h,0],.05,'#3f6f5a'))),box(w,.09,.09,0,h,0,'#3f6f5a'),
   ...[-.6,.6].flatMap(x=>[box(.45,.04,.18,x,.45,0,'#c8463a'),box(.015,h-.5,.015,x-.2,(h+.45)/2,0,'#8a9296'),box(.015,h-.5,.015,x+.2,(h+.45)/2,0,'#8a9296')])],
  slide:([w,d,h])=>{const px=-w/2+.55,top=1.35;return [...[-1,1].flatMap(sx=>[-1,1].map(sz=>box(.08,top+.6,.08,px+sx*.45,(top+.6)/2,sz*.45,'#8a6a46'))),box(1,.07,1,px,top,0,'#8a6a46'),
   box(.94,.5,.04,px,top+.3,-.47,'#e2b53a'),...[.3,.6,.9,1.2].map(y=>box(.06,.04,.6,px-.62,y,0,'#8a6a46')),leg([px-.62,0,-.3],[px-.5,top,-.3],.03,'#8a6a46'),leg([px-.62,0,.3],[px-.5,top,.3],.03,'#8a6a46'),
   slope([px+.5,top,0],[w/2,.25,0],.55,'#c8463a'),slope([px+.5,top+.12,-.29],[w/2,.37,-.29],.05,'#c8463a'),slope([px+.5,top+.12,.29],[w/2,.37,.29],.05,'#c8463a')];},
  'climbing-frame':([w,d,h])=>{const b=(x0,y0,z0,x1,y1,z1)=>leg([x0,y0,z0],[x1,y1,z1],.035,'#4f7fa8'),e=w/2-.05,out=[];
   for(const [x,z] of [[-e,-e],[e,-e],[e,e],[-e,e]])out.push(b(x,0,z,x,h,z));
   for(const y of [h*.33,h*.66,h])out.push(b(-e,y,-e,e,y,-e),b(-e,y,e,e,y,e),b(-e,y,-e,-e,y,e),b(e,y,-e,e,y,e));
   out.push(box(w*.9,.05,w*.9,0,h*.66,0,'#e2b53a'),box(.04,.6,w*.9,-e,h*.33+.3,0,'#c8463a'));return out;},
  'spring-rider':([w,d,h])=>[cyl(.12,.12,.06,.03,'#5a5f62',8),cyl(.07,.07,.35,.22,'#d9a21f',6),box(.6,.24,.22,0,.52,0,'#c8463a'),box(.16,.22,.2,.26,.72,0,'#c8463a'),box(.04,.04,.34,.2,.78,0,'#3a3f42')],
  sandbox:([w,d,h])=>[box(w,h,.14,0,h/2,-d/2+.07,'#8a6a46'),box(w,h,.14,0,h/2,d/2-.07,'#8a6a46'),box(.14,h,d-.28,-w/2+.07,h/2,0,'#8a6a46'),box(.14,h,d-.28,w/2-.07,h/2,0,'#8a6a46'),box(w-.28,.04,d-.28,0,h*.55,0,'#d8c48e')],
  goal:([w,d,h])=>[box(.08,h,.08,-w/2+.04,h/2,d/2-.04,'#f2f2ee'),box(.08,h,.08,w/2-.04,h/2,d/2-.04,'#f2f2ee'),box(w,.08,.08,0,h-.04,d/2-.04,'#f2f2ee'),box(w,.05,.05,0,.03,-d/2+.03,'#c9ccc8'),
   slope([-w/2+.04,h,d/2-.04],[-w/2+.04,.03,-d/2+.03],.04,'#c9ccc8'),slope([w/2-.04,h,d/2-.04],[w/2-.04,.03,-d/2+.03],.04,'#c9ccc8'),paint(new THREE.BoxGeometry(w-.12,.01,hypot(h-.03,d-.2)).rotateX(Math.atan2(-(h-.03),d-.2)).translate(0,(h+.03)/2,0),'#d9dbd6')],
  // Hot-dog stand (street-food.js) where its model did not load: a white cart under a striped awning.
  'hotdog-stand':([w,d,h])=>[box(w,1,d,0,.5,0,'#e8e4da'),box(w+.2,.08,d+.3,0,2.3,0,'#b8322a'),...[-w/2+.05,w/2-.05].map(x=>box(.05,1.3,.05,x,1.65,-d/2+.1,'#8a8f92'))]};
 // Bicycles standing in the racks (Copenhagen racks are rarely empty): a low-poly bike, two per occupied rack.
 {const racks=items.filter(i=>i.k==='bike-rack');if(racks.length){
  const T=(r,x,z,c)=>{const g=new THREE.TorusGeometry(r,.025,3,8);g.rotateY(Math.PI/2);g.translate(x,r,z);return paint(g,c);};
  const bar=(a,b,c,r=.02)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),g=new THREE.CylinderGeometry(r,r,d.length(),4);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));g.translate((A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2);return paint(g,c);};
  const bikes=rackBikes?.length?rackBikes:RACK_BIKE_COLOURS.slice(0,5).map(c=>mergeGeometries([T(.33,0,-.55,'#1a1a1a'),T(.33,0,.55,'#1a1a1a'),bar([0,.36,.55],[0,.82,.22],c),bar([0,.36,.55],[0,.38,.05],c),bar([0,.82,.22],[0,.38,.05],c),bar([0,.38,.05],[0,.92,-.42],c),bar([0,.82,.22],[0,.92,-.42],c),bar([0,.92,-.42],[0,.36,-.55],c),bar([-.26,1.05,-.45],[.26,1.05,-.45],'#2a2a2a'),bar([0,.92,-.42],[0,1.05,-.45],'#555'),paint(new THREE.BoxGeometry(.12,.05,.26).translate(0,.92,.24),'#222')]));
  const lists=bikes.map(()=>[]),cargo=[];let n=0;
  // A rack left without bikes has a cargo bike beside it one time in three (Daniel's Babboe scan, CC BY alban).
  racks.forEach((it,i)=>{if((i*7919)%10<1){if(models['cargo-bike']&&i%3===0)cargo.push([it.x,it.z,(it.yaw||0)+(i%2?Math.PI:0),it.drop]);return;}const c=Math.cos(it.yaw||0),sn=Math.sin(it.yaw||0);const slots=[-.9,-.3,.3,.9].filter((_,j)=>((i*13+j*7)%9)>2||j===1);for(const off of slots){const k=(i*31+n++)%bikes.length;lists[k].push([it.x+c*off,it.z-sn*off,(it.yaw||0)+(off>0?Math.PI:0)+((i%3)-1)*.06,(it.drop||0)+RACK_BIKE_LIFT]);}}); // the bicycle's tyres reach 2.8 cm under its origin: on the ground, not in it
  // Knockable too: with the racks knocked flying, bikes left standing in the air looked broken. Drawn to 230 m (small, many).
  const bikeSet=(l,g,name,colour=null)=>{const k=createKnockables(l.map(([x,z,yaw,drop],i)=>({id:`${name}-${i}`,x,z,yaw,drop})),[{geometry:g,material:painted}],{radius:.35,height:1,range:230*rangeScale,footprint:[.2,.85],shadow:false /* hundreds of bicycles in a bed, every tube thinner than a texel of the shadow map: their shadows crawled and flashed as the view moved ("bikes shadows are glitching", Daniel at Nørreport, 25 Dec 2026). They stand in the racks' and the roofs' shadow as before */});k.group.name=name;group.add(k.group);knock.push(k);if(colour)bikeSets.push({set:k,colour,kind:'bicycle',prefix:name});};
  lists.forEach((l,k)=>{if(l.length)bikeSet(l,bikes[k],`Parked bicycles ${k}`,RACK_BIKE_COLOURS[k%RACK_BIKE_COLOURS.length]);}); // a cargo bike is not taken: the player's own is one
  if(cargo.length)bikeSet(cargo,models['cargo-bike'],'Parked cargo bikes');
 }}
 for(const [kind,size] of Object.entries(SOLIDS)){
  const list=items.filter(i=>i.k===kind);if(!list.length)continue;
  const g=models[kind]?models[kind].clone():mergeGeometries(solidParts[kind](size));if(!models[kind])g.computeVertexNormals();
  // Street furniture is knocked flying, not a wall (Daniel: the car kept getting stuck on Copenhagen's 10k bike racks,
  // benches and bollards; open-world driving games make roadside props break away and keep buildings, trees and
  // landmarks solid). Shelters and hot-dog stands stay solid.
  if(KNOCK_SOLID.has(kind)){const [w,d,h]=size;
   const k=createKnockables(list.map((it,i)=>({id:itemId(it,i),x:it.x,z:it.z,yaw:it.yaw||0,drop:it.drop})),[{geometry:g,material:painted}],{radius:Math.min(.7,Math.max(.2,Math.max(w,d)*.3)),height:h,range:VIEW_RANGE*rangeScale,footprint:[w/2,d/2]});
   k.group.name=`Mapped ${kind}s (knockable)`;group.add(k.group);knock.push(k);continue;}
  chunkedInstances(list,g,painted,`Mapped ${kind}`,it=>[it.x,it.z,it.yaw]);
  list.forEach((it,i)=>{const yaw=it.yaw||0;
   const [w,d]=size,c=Math.cos(yaw),s=Math.sin(yaw),ring=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([a,b])=>[it.x+a*c+b*s,it.z-a*s+b*c]);
   obstacles.push({id:itemId(it,i),name:kind,rings:[ring],bbox:[Math.min(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[1]))]});});
 }

 // Lamp light after dark (weather.js night look): a bright head that blooms and a warm pool on the ground.
 const HEAD={lantern:[0,2.62,.42],lamp:[0,8.2,1.5],'mast-lamp':[0,5.42,0],'park-lamp':[0,2.85,0],'wire-lamp':[0,7.28,0]};
 const hungLamps=new Set(wireLamps),heads=items.filter(it=>HEAD[it.k]&&(it.k!=='wire-lamp'||hungLamps.has(it))).map(it=>{const [hx,hy,hz]=HEAD[it.k],yaw=it.yaw||0,x=it.x+Math.sin(yaw)*hz,z=it.z+Math.cos(yaw)*hz;return {x,z,y:baseY(it)+hy,g:baseY(it),k:it.k};});
 // Chunked (300 m) so only lights near the player are drawn after dark.
 const lightChunks=[];let glowMat=null,poolMat=null;
 if(heads.length){
  glowMat=new THREE.MeshBasicMaterial({color:'#ffd9a3',toneMapped:false,fog:false});
  const c=typeof document!=='undefined'?document.createElement('canvas'):null,g=c?.getContext('2d');if(c){c.width=c.height=64;}const grad=g&&g.createRadialGradient(32,32,0,32,32,32);
  if(grad){grad.addColorStop(0,'rgb(255,255,255)');grad.addColorStop(.25,'rgb(150,150,150)');grad.addColorStop(.6,'rgb(42,42,42)');grad.addColorStop(1,'rgb(0,0,0)');g.fillStyle='#000';g.fillRect(0,0,64,64);g.fillStyle=grad;g.fillRect(0,0,64,64);} // greyscale on black: alphaMap reads the green channel, and white-with-alpha came out as a hard-edged disc
  poolMat=new THREE.MeshBasicMaterial({color:'#ffc98a',fog:true,alphaMap:c?new THREE.CanvasTexture(c):null,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-4,opacity:0});
  const sphere=new THREE.SphereGeometry(.2,8,6),plane=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const R={lantern:4,lamp:12,'mast-lamp':9,'park-lamp':5.5,'wire-lamp':10},sc=new THREE.Vector3(),by=new Map();
  for(const h of heads){const k=`${Math.floor(h.x/300)},${Math.floor(h.z/300)}`;if(!by.has(k))by.set(k,[]);by.get(k).push(h);}
  for(const list of by.values()){
   const glow=new THREE.InstancedMesh(sphere,glowMat,list.length),pools=new THREE.InstancedMesh(plane,poolMat,list.length);glow.name='Lamp heads lit';pools.name='Lamp light pools';pools.renderOrder=2;
   let cx=0,cz=0;list.forEach((h,i)=>{glow.setMatrixAt(i,m4.compose(v.set(h.x,h.y,h.z),q.identity(),h.k==='park-lamp'?sc.set(.8,.8,.8):one));const r=R[h.k];pools.setMatrixAt(i,m4.compose(v.set(h.x,h.g+.32,h.z),q.identity(),sc.set(r,1,r)));cx+=h.x;cz+=h.z;});
   glow.computeBoundingSphere();pools.computeBoundingSphere();glow.visible=pools.visible=false;group.add(glow,pools);lightChunks.push({glow,pools,x:cx/list.length,z:cz/list.length});
  }
 }
 let litShown=-1,litOn=false;
 function updateLights(p){
  const n=WEATHER_UNIFORMS.night.value;if(!glowMat)return;
  if(Math.abs(n-litShown)>=.01){litShown=n;litOn=n>.03;glowMat.color.setRGB(2.6*n+.2,2.0*n+.17,1.25*n+.12);poolMat.opacity=.32*n; /* .2 until 2026-12-21: the pools under the lamps were hard to see on the dark road */}
  for(const c of lightChunks){const on=litOn&&(!p||hypot(c.x-p.x,c.z-p.z)<650);c.glow.visible=c.pools.visible=on;}
 }
 // Distance culling for post chunks; lenses follow the player.
 function update(){
  const p=player();updateLights(p);if(!p)return;group.visible=true;
  // Built a little before they show, freed well after they hide (a hysteresis band, so the edge does not rebuild).
  const show=Math.max(VIEW_RANGE*rangeScale,SIGNAL_RANGE*SIGNAL_REACH.scale)+C*.71; /* never short of the signal lenses' range: no lit lens without its post */let next=null,nd=Infinity;
  for(const c of chunks.values()){const d=hypot(c.centre[0]-p.x,c.centre[1]-p.z);c.group.visible=d<show;
   if(!c.built&&d<show+150&&d<nd){next=c;nd=d;}else if((c.built||c.out)&&d>show+450)dropChunk(c);}
  // The nearest chunk only: sliced while it is still out of sight, at once if it is about to show (start, teleport).
  if(next)buildChunk(next,nd<show+20?Infinity:4);
  refillPools(p);
  {const t=performance.now();if(t-lensesAt>150){lensesAt=t;updateLenses(p);}} // signals change by the second: every frame walked every light in the city and uploaded the lens colours again
 }
 const counts={};for(const it of items)counts[it.k]=(counts[it.k]||0)+1;
 group.userData={source:layer?.source,licence:layer?.licence,counts,chunks:chunks.size,lights:lights.length};
 // Knockables-compatible: main.js steps and updates it with the rest (posts step through breakableSigns).
 const knockables={near(x,z,r){const out=[];for(const k of knock)k.near?.(x,z,r,out);return out;},get bodies(){return knock.flatMap(k=>k.knocked?k.knocked():k.bodies);}, /* only knocked ones: the finale looks for new knock-downs, and the sets total ~70k */step(dt,car,world){for(const k of knock)k.step(dt,car,world);},update(focus){for(const k of knock)k.update(focus);update(focus);},
  resetAll(){for(const k of knock)k.resetAll();}, // posts reset with every other breakable sign set
  snapshot(){const s=knock.map(k=>k.snapshot()),posts=[...chunks.values()].map(c=>c.signs.snapshot()),sum=(l,k)=>l.reduce((n,x)=>n+x[k],0);
   return {count:sum(s,'count'),knocked:sum(s,'knocked'),hits:sum(s,'hits'),posts:{count:sum(posts,'count'),knocked:sum(posts,'knocked'),bent:sum(posts,'bent'),broken:sum(posts,'broken')}};}};
 const rackRides=createNearRideSources(bikeSets);
 return {group,obstacles,knockables,update,lights,chunks,wireLamps,rideSourcesNear:rackRides.near,rackBikes:rackRides.count};
}
