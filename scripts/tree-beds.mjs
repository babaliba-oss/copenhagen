// node scripts/tree-beds.mjs copenhagen [--write]
// Beds for the trees that stand on bare asphalt. The city's tree register has 1,000 trees in parking strips, medians and
// kerb build-outs whose beds the ground data does not have: the game drew them growing out of the carriageway (the 54th
// helper at (775,-1606): "three trees stand on the asphalt at the lane's left"). Every tree the game draws (after
// tree-trunks.js has moved or dropped the ones in a lane) whose trunk stands on drawn carriageway gets a kerbed bed,
// its long side along the street, as wide as the nearest lane's line leaves room for (a car's half width and GAP clear
// of it) and as long as the parked cars beside it leave. No room: no bed (counted). Trees on a cycle track get none.
// Writes tree-beds.json: x, z (cm), heading (rad/100), half width, half length (cm) per bed. Read-only without --write.
import fs from 'node:fs';import zlib from 'node:zlib';import {pathToFileURL} from 'node:url';
import {expandCity} from '../src/city-pack.js';import {expandMobility} from '../src/mobility-pack.js';import {prepareGraph,routePoint,attachTraffic} from '../src/mobility.js';
import {SpatialIndex} from '../src/geo.js';import {createTreeTrunks} from '../src/tree-trunks.js';import {drawnGround} from './drawn-ground.mjs';
export const BED={half:.8,long:1.2,min:.45,minLong:.6,car:.98,gap:.15,reach:30,parked:[2.45,1.05]}; // metres; parked: a parked car's half length and width with a hand of air
const corners=(x,z,h,hl,hw)=>{const s=Math.sin(h),c=Math.cos(h);return [[1,1],[1,-1],[-1,-1],[-1,1]].map(([f,r])=>[x-s*hl*f+c*hw*r,z-c*hl*f-s*hw*r]);};
const apart=(A,B)=>{for(const P of [A,B])for(let i=0;i<4;i++){const [x1,z1]=P[i],[x2,z2]=P[(i+1)%4],nx=z2-z1,nz=x1-x2;let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;for(const [x,z] of A){const d=x*nx+z*nz;a0=Math.min(a0,d);a1=Math.max(a1,d);}for(const [x,z] of B){const d=x*nx+z*nz;b0=Math.min(b0,d);b1=Math.max(b1,d);}if(a1<=b0||b1<=a0)return true;}return false;};
// trees: [{p:[x,z]}] as drawn; ground(x,z) -> 'road'|'track'|...; lanes: [{x,z,heading}] points of the lanes' lines, a metre apart;
// parked: [[x,z,heading]]. -> {beds:[[x,z,heading,halfWide,halfLong]], count}
export function treeBeds(trees,{ground,lanes=[],parked=[]},B=BED){
 const C=16,L=new Map(),P=new Map(),key=(x,z)=>Math.floor(x/C)+','+Math.floor(z/C),put=(m,x,z,v)=>{const k=key(x,z);(m.get(k)||m.set(k,[]).get(k)).push(v);};
 for(const l of lanes)put(L,l.x,l.z,l);for(const c of parked)put(P,c[0],c[1],c);
 const near=(m,x,z,r)=>{const out=[];for(let i=Math.floor((x-r)/C);i<=Math.floor((x+r)/C);i++)for(let j=Math.floor((z-r)/C);j<=Math.floor((z+r)/C);j++)for(const v of m.get(i+','+j)||[])out.push(v);return out;};
 const beds=[],count={trees:trees.length,road:0,track:0,beds:0,inLane:0,underCar:0,narrow:0,shared:0},made=new Map();
 for(const t of trees){const [x,z]=t.p,g=ground(x,z);if(g==='track'){count.track++;continue;}if(g!=='road')continue;count.road++;
  if(near(made,x,z,1).some(m=>Math.hypot(m[0]-x,m[1]-z)<B.min+.15)){count.shared++;continue;} // a second trunk in a bed already made (the register lists some trees twice)
  let best=null,d=Infinity;for(const l of near(L,x,z,B.reach)){const q=Math.hypot(l.x-x,l.z-z);if(q<d){d=q;best=l;}}
  const cars=near(P,x,z,8);let h=best?best.heading:0;{let pc=null,pd=6;for(const c of cars){const q=Math.hypot(c[0]-x,c[1]-z);if(q<pd){pd=q;pc=c;}}if(pc&&(!best||d>6))h=pc[2];} // far from any lane (a car park): along the cars parked there
  // across the street: how far the lane's line is from the trunk, measured square to the bed's long side
  let side=Infinity;if(best)for(const l of near(L,x,z,8)){const dx=l.x-x,dz=l.z-z,along=-dx*Math.sin(h)-dz*Math.cos(h),across=Math.abs(dx*Math.cos(h)-dz*Math.sin(h));if(Math.abs(along)<=B.long+.5)side=Math.min(side,across);}
  let hw=Math.min(B.half,side-B.car-B.gap);if(hw<B.min){count.inLane++;continue;}
  let hl=B.long;const boxes=cars.map(c=>corners(c[0],c[1],c[2],B.parked[0],B.parked[1])),clear=(hl,hw)=>{const b=corners(x,z,h,hl,hw);return boxes.every(c=>apart(b,c));};
  if(!clear(.2,.2)){count.underCar++;continue;} // a parked car over the trunk itself: nothing to frame
  while(!clear(hl,hw)&&hl>B.minLong)hl=Math.max(B.minLong,hl-.2);while(!clear(hl,hw)&&hw>B.min)hw=Math.max(B.min,hw-.1);
  if(!clear(hl,hw)){count.narrow++;continue;}
  beds.push([x,z,+h.toFixed(2),+hw.toFixed(2),+hl.toFixed(2)]);put(made,x,z,[x,z]);count.beds++;}
 return {beds,count};
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const city=process.argv[2]||'copenhagen',dir=`public/cities/${city}/`,gz=f=>{let b=fs.readFileSync(f);if(b[0]===31&&b[1]===139)b=zlib.gunzipSync(b);return b;};
 const d=expandCity(JSON.parse(gz(dir+'city.pack'))),roads=prepareGraph(expandMobility(JSON.parse(fs.readFileSync(dir+'mobility.json','utf8'))).roads);
 // the trees as the game draws them: main.js's own filters (a house; all five points on a carriageway and no footway), then tree-trunks.js
 const world={buildings:new SpatialIndex(d.buildings),roads:new SpatialIndex(d.roads),pavement:new SpatialIndex(d.pavement)};
 let indoor=new Set();try{indoor=new Set(JSON.parse(fs.readFileSync(dir+'indoor-trees.json','utf8')).map(p=>p.join()));}catch{}
 const kept=d.trees.filter(t=>{const [x,z]=t.p;if(world.buildings.at(x,z)||indoor.has(t.p.map(v=>+v.toFixed(2)).join()))return false;if(world.pavement.at(x,z))return true;return ![[0,0],[1.5,0],[-1.5,0],[0,1.5],[0,-1.5]].every(([a,b])=>world.roads.at(x+a,z+b));});
 attachTraffic(roads.edges,expandMobility(JSON.parse(fs.readFileSync(dir+'mobility.json','utf8')))); // the cycle tracks' lines (bikeLine): a trunk is not moved onto one
 const drawn=createTreeTrunks({lanes:roads.edges}).setRoom().build(kept,world).draw; // as the game draws them: with room for a passing car
 const lanes=[];for(const e of roads.edges){if(e.crossing)continue;for(let s=0;s<=e.length;s+=1){const p=routePoint(e,s,e.lane);lanes.push({x:p.x,z:p.z,heading:p.heading});}}
 let parked=[];try{parked=JSON.parse(fs.readFileSync(dir+'parked.json','utf8')).cars;}catch{}
 const {beds,count}=treeBeds(drawn,{ground:drawnGround(dir.replace(/\/$/,'')),lanes,parked});
 console.log(`${d.trees.length} trees in the pack, ${drawn.length} drawn: ${count.road} on drawn carriageway, ${count.track} on a cycle track (no bed). Beds: ${count.beds}; no room beside a lane: ${count.inLane}; a parked car over the trunk: ${count.underCar}; no room between parked cars: ${count.narrow}; a second trunk in one bed: ${count.shared}`);
 if(process.argv.includes('--write')){fs.writeFileSync(dir+'tree-beds.json',JSON.stringify({source:'scripts/tree-beds.mjs: the trees of city.pack (Københavns Kommune, Træer (trae_basis), CC BY 4.0; OpenStreetMap contributors, ODbL) that stand on the carriageway the surface tiles draw',note:'x, z (cm), heading (rad/100), half width, half length (cm) per bed, the long side along the street',beds:beds.map(b=>[Math.round(b[0]*100),Math.round(b[1]*100),Math.round(b[2]*100),Math.round(b[3]*100),Math.round(b[4]*100)]).flat()}));console.log('written',dir+'tree-beds.json',fs.statSync(dir+'tree-beds.json').size,'bytes');}
}
