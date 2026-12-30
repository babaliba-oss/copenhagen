import * as THREE from 'three';
import {terrain,waterAt,raisedDecks,groundAt} from './terrain.js';
import {drapeGeometry,dropSunkenSurfaces,clipToShore,removeLegacyWater} from './terrain-mesh.js';
import {inWaterPolygons,SpatialIndex,pointInPolygon} from './geo.js';

// Ground surface tiles (roads, pavements, parks: interleaved position+colour, stride 6) are subdivided,
// draped over the terrain and trimmed at the water. That took 20-70 ms per tile on the main thread, a hitch
// whenever a tile streamed in while driving; it now runs in a worker with its own copy of the terrain field and
// water polygons. buildSurfaceTile is the same work in-thread (tests, no Worker).
// Bridge decks (quay.js buildBridgeRailings: the paving mapped across the water with railings) keep their paving: it was
// dropped as paving over the mapped water, and the deck plate drawn in its place met the street's own surface in a
// saw-tooth seam at each end of the bridge (Knippelsbro from above looked patched together).
let bridgeDecks=[];const bridgeIndexes=new WeakMap();
export function setSurfaceBridges(decks){bridgeDecks=(decks||[]).filter(d=>d.rings?.[0]?.length>2).map(d=>({rings:d.rings}));}
// Open water as the street surfaces see it: in a water polygon and on no bridge plate.
export const openWater=(water,x,z)=>inWaterPolygons(water,x,z)&&!onBridge(bridgeDecks,x,z);
function onBridge(decks,x,z){if(!decks?.length)return false;let index=bridgeIndexes.get(decks);if(!index){index=new SpatialIndex(decks);bridgeIndexes.set(decks,index);}return !!index.at(x,z);}
// Under a raised deck (terrain.js, quay.js findRaisedDecks: Cykelslangen) the tiles carry the deck's own paving on the ground,
// cut out of the footway it crosses (the dissolve puts cycle tracks over footways): the ground there takes the paving
// beside it, the nearest outside the deck within 12 m (none: left bare). Over the water it is dropped like other paving.
// Where the deck is lower than LOW_DECK over the ground (its ramps: nobody gets under, nobody sees it) the paving goes: kept
// there, it stood up to 0.26 m through the deck's first 20 m at Havneholmen (pale patches in the red), the deck lying 0.035 m
// over the ground at its vertices and the paving up to 0.085 m, each following the steep quay by its own triangles.
const LOW_DECK=2.4;
export function underRaisedDecks(floats,raised){
 if(!raised?.length)return floats;const R=raised.map(d=>({rings:d.rings,b:d.bbox||d.rings[0].reduce((b,[x,z])=>[Math.min(b[0],x),Math.min(b[1],z),Math.max(b[2],x),Math.max(b[3],z)],[Infinity,Infinity,-Infinity,-Infinity]),caps:d.caps,top:d.top,ramp:d.ramp}));
 const deckOver=(x,z)=>R.find(({rings,b})=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]&&pointInPolygon(x,z,rings)),inside=(x,z)=>!!deckOver(x,z),under=[];
 const low=(x,z)=>{const d=deckOver(x,z);if(!d?.caps?.length||!Number.isFinite(d.top)||!d.ramp)return false;let h=d.top;for(const [px,pz,g] of d.caps)h=Math.min(h,g+d.ramp*Math.hypot(px-x,pz-z));return h-groundAt(x,z)<LOW_DECK;}; // quay.js findRaisedDecks heightAt, less its floor over the ground
 for(let i=0;i<floats.length;i+=18){const x=(floats[i]+floats[i+6]+floats[i+12])/3,z=(floats[i+2]+floats[i+8]+floats[i+14])/3;if(inside(x,z))under.push(i);}
 if(!under.length)return floats;const set=new Set(under),out=[];for(let i=0;i<floats.length;i+=18)if(!set.has(i))out.push(i);
 const keep=[];for(const i of under){const x=(floats[i]+floats[i+6]+floats[i+12])/3,z=(floats[i+2]+floats[i+8]+floats[i+14])/3;let best=144,src=-1;if(low(x,z))continue;
  for(const j of out)for(let k=0;k<18;k+=6){const q=(floats[j+k]-x)**2+(floats[j+k+2]-z)**2;if(q<best){best=q;src=j+k;}}
  if(src<0)continue;keep.push(i);for(let k=0;k<18;k+=6){floats[i+k+3]=floats[src+3];floats[i+k+4]=floats[src+4];floats[i+k+5]=floats[src+5];}}
 if(keep.length===under.length)return floats;const kept=new Set(keep),res=new Float32Array(floats.length-(under.length-keep.length)*18);let o=0;for(let i=0;i<floats.length;i+=18)if(!set.has(i)||kept.has(i)){res.set(floats.subarray(i,i+18),o);o+=18;}return res;
}
// The traffic islands lie 0.9 mm over the carriageway (scripts/kk-islands.py Y: inside the road band, where the ground
// shader draws pale as small setts). Both are draped over the terrain triangle by triangle, each to within 3 cm of it
// (drapeGeometry's tolerance), so the asphalt came up through an island's paving along its own triangles' edges: the
// island at -710,636 had asphalt inside its kerb for 3 m from its nose, cut off on a slant (Daniel, 2026-12-24).
// An island's vertices are set ISLAND_LIFT higher, and their `terrainY` with them: the shader, which reads the layer as
// position.y - terrainY, still finds 7.09 cm. Kerbstones ring an island, so its edge does not show.
export const ISLAND_Y=.0709,ISLAND_LIFT=.04;
export function liftIslands(g){
 const p=g.attributes.position,t=g.attributes.terrainY;if(!t)return g;let n=0;
 for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-t.getX(i)-ISLAND_Y)<3e-5){p.setY(i,p.getY(i)+ISLAND_LIFT);t.setX(i,t.getX(i)+ISLAND_LIFT);n++;}
 if(n){p.needsUpdate=true;t.needsUpdate=true;g.computeBoundingSphere();g.computeBoundingBox();}
 return g;
}
// Scraps of carriageway in the paving. The city's surface map has slivers of the carriageway's class lying inside a
// pavement or a walking street, most of them a hand wide and nearly all under 1 m2: the rule below fills 4,539 in the
// 593 tiles (gtc-tools/scrapcount.mjs). Each showed as a dark sliver of asphalt on pale slabs; by the Round Tower's corner
// one of 1.3 m2 lay in the walking street with two hair lines beside it (seen in a check picture, 29 Dec 2026).
// A group of carriageway triangles joined by their corners (and the groups lying against it), under SCRAP m2 in all, with
// paving (no lawn, no house, nothing undrawn) 20 cm beyond at least nine tenths of its edge and the street's carriageway
// beyond none of it, takes the level and colour of the paving it lies in. SCRAP is the kerbs' own measure (scripts/kerb-edges.mjs EDGE.loop: a ring round less than 3 m2 is a scrap of
// ground and gets no kerb), so no kerb stands round one. A scrap at the tile's edge with its other side in the next file
// stays as it was. The scripts read the files as they are (drawn-ground.mjs, ground_raster.py): to them a scrap is still
// carriageway, as before.
export const SCRAP=3;
const carriageway=(a,k)=>{const y=a[k+1];return y>.065&&y<.075&&(a[k+3]<.55||y>.0715);}; // as scripts/drawn-ground.mjs reads 'road'
export const fillRoadScraps=(a,max=SCRAP)=>fillScraps(a,carriageway,slabs,max,0);
// And the other way round: slivers of paving in the carriageway, a pale wedge beyond a kerb's corner or a hair line down a
// street (915 in the 593 tiles; pictured at (-507,-662), (-305,-438) and (-155,-522), round 78). Only the thin ones: under
// SLIVER m wide on average (twice the area over the edge's length). What is compact stays: of the 66 that are, the ones
// looked at were round slab discs in a square's sett pattern at (-24,-306), a kerbed plinth by a give-way line at (-392,-191)
// and an eight-sided island with a post at (563,-464). A mapped island's class is left alone whatever its shape (the kerbs
// ring those).
export const SLIVER=.3;
const slabs=(a,k)=>{const y=a[k+1];return y>=.04&&y<=.08&&!carriageway(a,k);},island=(a,k)=>Math.abs(a[k+1]-ISLAND_Y)<3e-5;
export const fillPavingSlivers=(a,max=SCRAP,thin=SLIVER)=>fillScraps(a,(a,k)=>slabs(a,k)&&!island(a,k),carriageway,max,thin);
// own(a,k): a triangle of the scraps' class; goal(a,k): of the class they are to become; thin: only groups narrower than this on average (0: any).
function fillScraps(a,own,goal,max,thin){
 const n=Math.floor(a.length/18),road=[];for(let t=0;t<n;t++)if(Math.abs(a[t*18+1]-.095)>1e-4&&own(a,t*18))road.push(t*18);
 if(!road.length)return 0;
 const parent=new Map(),find=x=>{let r=x;while(parent.get(r)!==r)r=parent.get(r);while(parent.get(x)!==r){const nx=parent.get(x);parent.set(x,r);x=nx;}return r;},corner=new Map();
 for(const k of road){parent.set(k,k);for(let j=0;j<18;j+=6){const key=a[k+j]+','+a[k+j+2],o=corner.get(key);if(o===undefined)corner.set(key,k);else{const p=find(o),q=find(k);if(p!==q)parent.set(q,p);}}}
 const groups=new Map();for(const k of road){const r=find(k);let g=groups.get(r);if(!g)groups.set(r,g={tris:[],area:0});g.tris.push(k);g.area+=Math.abs((a[k+6]-a[k])*(a[k+14]-a[k+2])-(a[k+12]-a[k])*(a[k+8]-a[k+2]))/2;}
 const small=[...groups.values()].filter(g=>g.area<max&&g.area>0);if(!small.length)return 0;
 // the triangles near the scraps, by 2 m cell, for the look beyond their edges
 const CELL=2,want=new Set(),cells=new Map();
 for(const g of small)for(const k of g.tris){const x0=Math.floor((Math.min(a[k],a[k+6],a[k+12])-.4)/CELL),x1=Math.floor((Math.max(a[k],a[k+6],a[k+12])+.4)/CELL),z0=Math.floor((Math.min(a[k+2],a[k+8],a[k+14])-.4)/CELL),z1=Math.floor((Math.max(a[k+2],a[k+8],a[k+14])+.4)/CELL);for(let cx=x0;cx<=x1;cx++)for(let cz=z0;cz<=z1;cz++)want.add(cx+','+cz);}
 for(let t=0;t<n;t++){const k=t*18;if(Math.abs(a[k+1]-.095)<1e-4)continue;const x0=Math.floor(Math.min(a[k],a[k+6],a[k+12])/CELL),x1=Math.floor(Math.max(a[k],a[k+6],a[k+12])/CELL),z0=Math.floor(Math.min(a[k+2],a[k+8],a[k+14])/CELL),z1=Math.floor(Math.max(a[k+2],a[k+8],a[k+14])/CELL);
  if(x1-x0>400||z1-z0>400)continue;for(let cx=x0;cx<=x1;cx++)for(let cz=z0;cz<=z1;cz++){const c=cx+','+cz;if(!want.has(c))continue;let l=cells.get(c);if(!l)cells.set(c,l=[]);l.push(k);}}
 const top=(x,z)=>{const l=cells.get(Math.floor(x/CELL)+','+Math.floor(z/CELL));if(!l)return -1;let best=-1;for(const k of l){if(best>=0&&a[k+1]<=a[best+1])continue;const ax=a[k],az=a[k+2],bx=a[k+6],bz=a[k+8],cx=a[k+12],cz=a[k+14],d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(!d)continue;const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d;if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)best=k;}return best;};
 // Scraps lie against each other with no corner in common (the sliver by the Round Tower has hair lines along its two long
 // edges, polygons of their own): those that touch are one scrap, measured and judged together.
 const owner=new Map();for(const g of small){g.head=g;for(const k of g.tris)owner.set(k,g);}
 const head=g=>{while(g.head!==g)g=g.head=g.head.head;return g;};
 for(const g of small){g.len=0;g.pave=0;g.bad=false;g.beside=new Map();
  const edges=new Map();for(const k of g.tris)for(let j=0;j<3;j++){const px=a[k+j*6],pz=a[k+j*6+2],qx=a[k+((j+1)%3)*6],qz=a[k+((j+1)%3)*6+2],key=px<qx||px===qx&&pz<qz?px+','+pz+'|'+qx+','+qz:qx+','+qz+'|'+px+','+pz,e=edges.get(key);if(e)e.n++;else edges.set(key,{n:1,px,pz,qx,qz,k});}
  for(const e of edges.values()){if(e.n!==1)continue;const L=Math.hypot(e.qx-e.px,e.qz-e.pz);if(L<1e-6)continue;const mx=(e.px+e.qx)/2,mz=(e.pz+e.qz)/2,k=e.k,ox=(a[k]+a[k+6]+a[k+12])/3,oz=(a[k+2]+a[k+8]+a[k+14])/3;
   let nx=-(e.qz-e.pz)/L,nz=(e.qx-e.px)/L;if((mx-ox)*nx+(mz-oz)*nz<0){nx=-nx;nz=-nz;}
   const t=top(mx+nx*.2,mz+nz*.2);if(t<0){g.len+=L;continue;}
   if(own(a,t)){const h=owner.get(t);if(!h){g.bad=true;break;}const p=head(g),q=head(h);if(p!==q)q.head=p;continue;} // another scrap beyond this edge: the edge is inside the two; more of its own kind that is no scrap (the street's carriageway, a pavement): no scrap
   g.len+=L;if(!goal(a,t))continue; // a lawn, a house's ground, an island: not what it would become
   g.pave+=L;const key=a[t+1]+','+a[t+3]+','+a[t+4]+','+a[t+5],b=g.beside.get(key);if(b)b.L+=L;else g.beside.set(key,{L,t});}}
 const whole=new Map();for(const g of small){const r=head(g);let w=whole.get(r);if(!w)whole.set(r,w={parts:[],area:0,len:0,pave:0,bad:false,beside:new Map()});w.parts.push(g);w.area+=g.area;w.len+=g.len;w.pave+=g.pave;w.bad||=g.bad;for(const [key,b] of g.beside){const o=w.beside.get(key);if(o)o.L+=b.L;else w.beside.set(key,{L:b.L,t:b.t});}}
 let filled=0;const lays=[];
 // What does not show stays as it is: a piece of paving that lies under a carriageway (the map's polygons overlap; a
 // thousand such pieces pass the other tests) would be raised into the carriageway that covers it, two surfaces in one plane.
 const shows=g=>{const k=g.tris[0],t=top((a[k]+a[k+6]+a[k+12])/3,(a[k+2]+a[k+8]+a[k+14])/3);return t<0||own(a,t);};
 for(const w of whole.values()){if(w.bad||w.area>=max||!w.len||w.pave<w.len*.9||thin&&2*w.area/w.len>=thin||!w.parts.every(shows))continue;
  let src=-1,most=0;for(const b of w.beside.values())if(b.L>most){most=b.L;src=b.t;}if(src<0)continue;
  lays.push([w,a[src+1],a[src+3],a[src+4],a[src+5]]);}
 for(const [w,y,r,gr,b] of lays){for(const g of w.parts)for(const k of g.tris)for(let j=0;j<18;j+=6){a[k+j+1]=y;a[k+j+3]=r;a[k+j+4]=gr;a[k+j+5]=b;}filled+=w.parts.length;} // laid after all are judged: the order in the file decides nothing
 return filled;
}
const raisedRings=()=>raisedDecks().map(d=>({rings:d.rings,bbox:d.bbox,caps:d.caps,top:d.top,ramp:d.ramp}));
// A square laid in setts (Kongens Nytorv: copenhagen/kongens-nytorv.js SETT_SQUARES; round 81). The tiles draw every
// pavement as the city's 62 cm slabs. Inside a square's ring (through the middles of the roads round it) the slab paving
// takes SETT_KEY as its colour, and the ground shader (main-ground.js) lays the scanned granite setts there. Only the
// colour changes: the level stays the paving's, so gravel, islands and kerbs lie as before; cycle tracks (red-beige) and
// the carriageway are not paving. squares: [{ring, bbox, key?}]. -> how many triangles
// A square may name another key: COBBLE_KEY is Nyhavn's quay (copenhagen/nyhavn.js, round 82), rounded grey-brown cobbles
// in the shader. The city's tiles hold six paving colours; neither key is within .08 of one (gtc-tools/pavingcolours.mjs).
export const SETT_KEY=[.402,.397,.342]; // the stone carriageways' own colour (aaa99e), which no pavement has
export const COBBLE_KEY=[.35,.33,.3];
// A walking street laid in granite slabs across its own way (copenhagen/stroget.js, round 84): the key carries the street's
// direction in its red and green (6 thousandths round .44), so one shader branch lays every such street along itself.
export const PAVE_KEY={at:.44,swing:.006,blue:.43};
export const paveKey=(ux,uz)=>{const l=Math.hypot(ux,uz)||1;return [PAVE_KEY.at+PAVE_KEY.swing*ux/l,PAVE_KEY.at+PAVE_KEY.swing*uz/l,PAVE_KEY.blue];};
let settSquares=[];export function setSettSquares(list){settSquares=list?.length?list:[];}
export function addSettSquares(list){if(list?.length)settSquares=[...settSquares,...list];} // one more place's squares beside those set (the Central Station's forecourt, round 86)
export function settPaving(a,squares=settSquares){
 if(!squares?.length)return 0;let n=0;
 for(let k=0;k+17<a.length;k+=18){const y=a[k+1];if(!(y>.04&&y<.06)||a[k+3]-a[k+5]>.15)continue;const x=(a[k]+a[k+6]+a[k+12])/3,z=(a[k+2]+a[k+8]+a[k+14])/3;
  for(const s of squares){const b=s.bbox;if(x<b[0]||x>b[2]||z<b[1]||z>b[3]||!pointInPolygon(x,z,[s.ring]))continue;const key=s.key||SETT_KEY;for(const o of [0,6,12]){a[k+o+3]=key[0];a[k+o+4]=key[1];a[k+o+5]=key[2];}n++;break;}}
 return n;
}
export function buildSurfaceTile(floats,water,bridges=bridgeDecks,raised=raisedRings(),setts=settSquares){
 fillRoadScraps(floats);fillPavingSlivers(floats);settPaving(floats,setts);floats=underRaisedDecks(floats,raised);
 const g=new THREE.BufferGeometry(),buffer=new THREE.InterleavedBuffer(floats,6);
 g.setAttribute('position',new THREE.InterleavedBufferAttribute(buffer,3,0));g.setAttribute('color',new THREE.InterleavedBufferAttribute(buffer,3,3));g.computeVertexNormals();
 const wet=(x,z)=>inWaterPolygons(water,x,z)&&!onBridge(bridges,x,z); // the mapped water, not the level spread onto the banks; a bridge deck is not water
 return dropSunkenSurfaces(clipToShore(liftIslands(drapeGeometry(removeLegacyWater(g),{maxEdge:4,mark:true})),wet),{water:(x,z)=>wet(x,z)?waterAt(x,z):null,mapped:wet});
}
export function serialiseGeometry(g){
 const attrs=[],transfer=[];
 for(const [name,a] of Object.entries(g.attributes)){let array;
  if(a.isInterleavedBufferAttribute){array=new Float32Array(a.count*a.itemSize);for(let i=0;i<a.count;i++)for(let c=0;c<a.itemSize;c++)array[i*a.itemSize+c]=a.getComponent(i,c);}
  else array=a.array;
  attrs.push({name,array,itemSize:a.itemSize,normalized:a.normalized});transfer.push(array.buffer);}
 let index=null;if(g.index){index=g.index.array instanceof Uint32Array||g.index.array instanceof Uint16Array?g.index.array:Uint32Array.from(g.index.array);transfer.push(index.buffer);}
 return {message:{attrs,index,groups:g.groups.map(x=>({...x}))},transfer:[...new Set(transfer)]};
}
export function deserialiseGeometry({attrs,index,groups}){
 const g=new THREE.BufferGeometry();
 for(const a of attrs)g.setAttribute(a.name,new THREE.BufferAttribute(a.array,a.itemSize,a.normalized));
 if(index)g.setIndex(new THREE.BufferAttribute(index,1));for(const x of groups)g.addGroup(x.start,x.count,x.materialIndex);
 g.computeBoundingSphere();g.computeBoundingBox();return g;
}

let worker=null,failed=false,next=0,sentTerrain=null,sentWater=null,sentWaterCount=-1,sentBridges=null,sentRaised=null,sentSetts=null;const jobs=new Map();
export function surfaceTile(floats,water){
 if(typeof Worker==='undefined'||failed)return Promise.resolve(buildSurfaceTile(floats,water));
 if(!worker){
  try{worker=new Worker(new URL('./surface-worker.js',import.meta.url),{type:'module'});}catch{failed=true;return Promise.resolve(buildSurfaceTile(floats,water));}
  worker.onmessage=({data})=>{const j=jobs.get(data.id);if(!j)return;jobs.delete(data.id);if(data.error)j.reject(Error(data.error));else j.resolve(deserialiseGeometry(data));};
  worker.onerror=e=>{failed=true;const pending=[...jobs.values()];jobs.clear();for(const j of pending)j.fallback();e.preventDefault?.();};
 }
 const f=terrain();if(f!==sentTerrain){worker.postMessage({terrain:f});sentTerrain=f;}
 if(water!==sentWater||water.length!==sentWaterCount){worker.postMessage({water:water.map(w=>({rings:w.rings,bbox:w.bbox}))});sentWater=water;sentWaterCount=water.length;}
 if(bridgeDecks!==sentBridges){worker.postMessage({bridges:bridgeDecks});sentBridges=bridgeDecks;}
 if(raisedDecks()!==sentRaised){sentRaised=raisedDecks();worker.postMessage({raised:raisedRings()});}
 if(settSquares!==sentSetts){sentSetts=settSquares;worker.postMessage({setts:settSquares.map(s=>({ring:s.ring,bbox:s.bbox,key:s.key}))});}
 const id=next++,copy=floats.slice();
 return new Promise((resolve,reject)=>{jobs.set(id,{resolve,reject,fallback:()=>resolve(buildSurfaceTile(floats,water))});worker.postMessage({id,floats:copy},[copy.buffer]);});
}
