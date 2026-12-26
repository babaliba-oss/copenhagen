#!/usr/bin/env node
// Second pass over furniture.json (after scripts/mapillary-features.mjs, and again whenever the street surface tiles are
// rebuilt): flags `bare:1` on the items that stand off the drawn street surfaces (surfaces/*.bin: roads, pavements, park
// paths and lawns). There the game draws the bare terrain ground, which lies under the height field (8 cm plus its 10 m
// triangles' sag; 50 cm in the cells touching a lawn) or a mapped lawn 22 cm down, and an item at groundAt floated over
// it: benches, bins and lamps beside the park lawns half a metre in the air. main.js stands flagged items on that ground.
// The test is the item's own spot: a post at the edge of the pavement whose foot is on the bare side stands on the lower,
// bare ground (kept at the surface's height it floated up to half a metre over it).
// Items the game moves (benches set back from the kerb and out of the trees, cabinets set against a wall or along the
// kerb, what stood in a trunk stepped out of it, posts brought ashore: mapped-furniture.js placeBenches, placeBoxes,
// outOfTrunks and bringAshore, in main-furniture.js's order)
// are tested where they end up: `mb:1` (bare where moved).
//   node scripts/furniture-ground.mjs copenhagen
import {readFileSync,writeFileSync} from 'fs';
import {gunzipSync} from 'zlib';
import {expandCity} from '../src/city-pack.js';
import {SpatialIndex,inWaterPolygons,trunksNear} from '../src/geo.js';
import {placeBenches,placeBoxes,dropDoubledRacks,outOfTrunks,bringAshore} from '../src/mapped-furniture.js';
import {kind} from './ground-paint.mjs';
import {classAt} from './kerb-level.mjs';
import {BIN,RACK,BENCH,binSpot} from './bin-spot.mjs';

const id=process.argv[2]||'copenhagen',dir=`public/cities/${id}`;
const layer=JSON.parse(readFileSync(`${dir}/furniture.json`,'utf8')),index=JSON.parse(readFileSync(`${dir}/surface-index.json`,'utf8'));
const read=path=>{let b=readFileSync(path);if(b[0]===31&&b[1]===139)b=gunzipSync(b);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
// Surface triangles (x,y,z,r,g,b per vertex) on a 4 m grid, read only from tiles that hold an item (or a spot it is moved to).
const G=4,grid=new Map(),cell=(x,z)=>Math.floor(x/G)*100003+Math.floor(z/G);
const wanted=index.filter(t=>layer.items.some(it=>it.x>=t.bbox[0]-5&&it.x<=t.bbox[2]+5&&it.z>=t.bbox[1]-5&&it.z<=t.bbox[3]+5));
for(const t of wanted){const a=read(`${dir}/${t.file}.pack`);
 for(let i=0;i+17<a.length;i+=18){const ax=a[i],az=a[i+2],bx=a[i+6],bz=a[i+8],cx=a[i+12],cz=a[i+14];
  for(let gx=Math.floor(Math.min(ax,bx,cx)/G);gx<=Math.floor(Math.max(ax,bx,cx)/G);gx++)for(let gz=Math.floor(Math.min(az,bz,cz)/G);gz<=Math.floor(Math.max(az,bz,cz)/G);gz++){const k=gx*100003+gz;let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push([ax,az,bx,bz,cx,cz,a[i+1],a[i+3]]);}}}
const covered=(x,z)=>(grid.get(cell(x,z))||[]).some(([ax,az,bx,bz,cx,cz])=>{const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-9)return false;const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d;return u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6;});
// Third: `rd:1` on what stands in the drawn carriageway, a metre and more from its edge all round. The game drops what stands
// on a carriageway polygon of city.pack, but the drawn carriageway is wider: the fill's carriageway holes in the junctions
// (scripts/surface-fill.py) and what OpenStreetMap leaves out. 1,600 traffic lights, signs, posts, lamps and bins stood
// in the asphalt there, most of them placed from street photos a few metres off, or on an island the game cannot draw
// because its own lanes run over it. Only the kinds that never stand in a carriageway: bollards and the trees of the
// parking lanes stay. Bicycle racks went the same way on 2026-12-23: the corrals in old parking bays stand within a
// metre of the kerb and stay, but a rack with asphalt a metre all round stood in the middle of the road (four cargo
// bikes in a lane south of Rådhuspladsen), and one placed from a street photo goes when its own spot is asphalt.
const inside=(t,x,z)=>{const [ax,az,bx,bz,cx,cz]=t,d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-9)return false;const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d;return u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6;};
const asphalt=(x,z)=>{let top=-1,dark=false;for(const t of grid.get(cell(x,z))||[]){const y=t[6];if(y>top&&Math.abs(y-.095)>1e-4&&inside(t,x,z)){top=y;dark=t[7]<.35;}}return top>.065&&top<.0715&&dark;}; // the top layer under the paint, as the ground shader reads it (scripts/ground_raster.py)
const NEVER=new Set(['traffic-light','crossing-light','sign','pole','lamp','mast-lamp','park-lamp','junction-box','bench','bin','hydrant','parking-meter','drinking-post','toilet','shelter','bike-rack']),RING=[[0,0],[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[.7,-.7],[-.7,.7],[-.7,-.7]];
let inRoad=0;const roadKinds={};
for(const it of layer.items){delete it.rd;if(!NEVER.has(it.k)||it.src==='kk-roadworks')continue;if(RING.every(([a,b])=>asphalt(it.x+a,it.z+b))||it.k==='bike-rack'&&it.src==='mapillary'&&asphalt(it.x,it.z)){it.rd=1;inRoad++;roadKinds[it.k]=(roadKinds[it.k]||0)+1;}}
// Fourth: `st:[x,z]`, where a litter bin stands instead of its mapped spot. Bins come from street photographs, a metre or
// two off: 90 stood on driven ground (a cycle track, base asphalt no carriageway polygon covers, setts) and 338 on its
// edge, in the kerb stones with the line of the paving running through them (Daniel at Nørreport, 26 Dec 2026: "bin in the
// middle of the bike path", "bins are going into the texture and the line is going through them"). Such a bin is set on
// the nearest paving or island that has BIN.clear metres to any driven ground all round (0.8: the bin's own 0.3 m, the
// kerb stones' half width, and the half metre a bin stands in from the kerb), within BIN.reach; one on driven
// ground with no such spot is left out (rd). The game takes `st` for the bin's place before anything else (main-furniture.js). The rule is scripts/bin-spot.mjs.
let binsMoved=0,binsGone=0,racksMoved=0,benchesMoved=0,benchesGone=0;{const at=(x,z)=>{let top=-1,r=0;for(const t of grid.get(cell(x,z))||[]){const y=t[6];if(y>top&&y<=.09&&inside(t,x,z)){top=y;r=t[7];}}return top<0?null:[kind(top,r),top,r];},cls=(x,z)=>classAt(at,x,z); // the top layer as scripts/ground-paint.mjs reads it
 // The pad drawn under a house (8.5 cm up) reads as paving: 18 bins and 23 bicycle racks were set on one, inside the house.
 // For a bin or a rack it is a house ('H'): no place to stand, and not driven ground either. (Not null as for the benches
 // below: null is also a wall to keep RACK.wall from, which would move 140 more racks; that is a question of its own.)
 const offPads=(x,z)=>{const g=at(x,z);return g&&g[1]>.08?'H':classAt(at,x,z);};
 for(const it of layer.items){delete it.st;if(it.k!=='bin'||it.rd)continue;const r=binSpot(it.x,it.z,offPads);if(r.to){it.st=r.to;binsMoved++;}else if(r.gone){it.rd=1;binsGone++;}}
 // and the bicycle racks at the kerb (bin-spot.mjs RACK): 1,791 of 9,962 stood on the pavement within a metre of driven ground
 for(const it of layer.items){if(it.k!=='bike-rack'||it.rd)continue;const c=cls(it.x,it.z);if(c!=='P'&&c!=='I')continue;const r=binSpot(it.x,it.z,offPads,RACK);if(r.to){it.st=r.to;racksMoved++;}}
 // and the benches whose own spot is a cycle track or asphalt (bin-spot.mjs BENCH): set on the nearest clear paving; one on a
 // cycle track with none in reach is left out (rd), one on asphalt with none stays where the photograph has it. The pad drawn
 // under a house (8.5 cm up) reads as paving above; for a bench it is not ground (two of the first twelve were set inside a house).
 const street=(x,z)=>{const g=at(x,z);return g&&g[1]>.08?null:classAt(at,x,z);};
 for(const it of layer.items){if(it.k!=='bench'||it.rd)continue;const c=cls(it.x,it.z);if(c!=='T'&&c!=='R')continue;const r=binSpot(it.x,it.z,street,BENCH);if(r.to){it.st=r.to;benchesMoved++;}else if(c==='T'){it.rd=1;benchesGone++;}}}
let bare=0;const kinds={};
for(const it of layer.items){delete it.bare;delete it.mb;if(it.k==='wire-lamp')continue; /* hung over the carriageway */if(covered(...(it.st||[it.x,it.z])))continue;it.bare=1;bare++;kinds[it.k]=(kinds[it.k]||0)+1;}
// Where the game moves items (main.js: lane items dropped, benches set along the kerb, items out on the water dropped, the quay edge brought ashore).
let moved=0,movedBare=0;{let c=readFileSync(`${dir}/city.pack`);if(c[0]===31&&c[1]===139)c=gunzipSync(c);const data=expandCity(JSON.parse(c.toString()));
 const lanes=new SpatialIndex(data.roads.filter(r=>/^Ajorata/.test(r.kind))),islands=new SpatialIndex(data.roads.filter(r=>/Koroke/.test(r.kind)||r.kind==='traffic_island'&&/^kk-helle-/.test(r.id||''))),walk=new SpatialIndex(data.pavement||[]),houses=new SpatialIndex(data.buildings||[]),wet=(x,z)=>inWaterPolygons(data.water||[],x,z);
 let items=layer.items.map(it=>({...it,...(it.st?{x:it.st[0],z:it.st[1]}:{}),src:it}));items=items.filter(it=>it.k==='wire-lamp'||!(lanes.at(it.x,it.z)&&!islands.at(it.x,it.z))&&!it.rd);
 {const wheels=new SpatialIndex(data.roads.filter(r=>!/Koroke/.test(r.kind))),trunk=trunksNear(data.trees);items=placeBenches(items,{houses,wheels,walk,trunk}).items;items=placeBoxes(items,{houses,wheels,trunk}).items;items=dropDoubledRacks(items).items;items=outOfTrunks(items,{trunk,houses,wheels}).items;}
 items=items.filter(it=>!([[0,0],[2.5,0],[-2.5,0],[0,2.5],[0,-2.5]].every(([a,b])=>wet(it.x+a,it.z+b))&&!lanes.at(it.x,it.z)&&!walk.at(it.x,it.z)));
 items=bringAshore(items,{wet,blocked:(x,z)=>!!houses.at(x,z)||lanes.at(x,z)&&!islands.at(x,z)}).items;
 for(const it of items){const [sx,sz]=it.src.st||[it.src.x,it.src.z];if(it.k==='wire-lamp'||it.x===sx&&it.z===sz)continue;moved++;if(!covered(it.x,it.z)){it.src.mb=1;movedBare++;}}}
writeFileSync(`${dir}/furniture.json`,JSON.stringify(layer));
console.log(`${id}: ${inRoad} items a metre and more inside the drawn carriageway`,roadKinds);
console.log(`${id}: ${binsMoved} bins set off driven ground and its edge, ${binsGone} left out (no paving within ${BIN.reach} m); ${racksMoved} bicycle racks set back from the kerb; ${benchesMoved} benches set off a cycle track or asphalt, ${benchesGone} on a cycle track left out (no paving within ${BENCH.reach} m)`);
console.log(`${id}: ${bare} of ${layer.items.length} items off the drawn street surfaces (${wanted.length} surface tiles); ${movedBare} of the ${moved} the game moves end up off them`,kinds);
