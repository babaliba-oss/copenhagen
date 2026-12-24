// npm run bus:lanes -- <city>: gives every bus route a lane (see busLaneOffsets in src/bus-simulation.js):
// the car lane of its own direction where there is one, else as far right as the bus fits. Stored in the
// city's bus-corridors.json; run again whenever the corridors, the road graph or the drawn carriageways change
// (--check: change nothing, only say where a bus does not fit; exit code 1 if anywhere)
// (kk-kerbs.py, kerb-fit.py, the islands: a bus that no longer fits its street stops there, see `misfits` below).
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {SpatialIndex} from '../src/geo.js';
import {prepareGraph,routePoint} from '../src/mobility.js';
import {busLaneOffsets,busPose,busFitsRoad,safeBusSweep} from '../src/bus-simulation.js';
import {correctHarbourLanes} from '../src/road-safety.js';
// Car lane lines as short directed segments, for "which lane of my direction is beside me".
export function laneIndex(roads){
 const graph=prepareGraph(structuredClone(roads)),parts=[];
 for(const e of graph.edges){let p=routePoint(e,0);for(let s=2;s<e.length+2;s+=2){const q=routePoint(e,Math.min(s,e.length));const l=Math.hypot(q.x-p.x,q.z-p.z);if(l>.1)parts.push({a:[p.x,p.z],dx:(q.x-p.x)/l,dz:(q.z-p.z)/l,l,bbox:[Math.min(p.x,q.x)-6,Math.min(p.z,q.z)-6,Math.max(p.x,q.x)+6,Math.max(p.z,q.z)+6]});p=q;}}
 return new SpatialIndex(parts,32);
}
// Signed sideways offset (positive to the right of travel) from the route line to the nearest same-direction car lane.
export function laneTarget(path,index){
 return s=>{const p=routePoint(path,s,0),ux=-Math.sin(p.heading),uz=-Math.cos(p.heading);let best=null,bestD=4.5;
  for(const g of index.near(p.x,p.z)){if(ux*g.dx+uz*g.dz<.85)continue;const along=Math.max(0,Math.min(g.l,(p.x-g.a[0])*g.dx+(p.z-g.a[1])*g.dz)),ox=g.a[0]+g.dx*along-p.x,oz=g.a[1]+g.dz*along-p.z,d=Math.hypot(ox,oz);if(d<bestD){bestD=d;best=-ox*uz+oz*ux;}}
  return best===null?null:Math.max(-2.5,Math.min(3,best));};
}
export function addBusLanes(paths,world,roads){const index=laneIndex(roads);let lanes=0;
 for(const p of paths){const {lanes:old,...source}=p,path=prepareGraph({nodes:[0,1],edges:[{...source,from:0,to:1,lane:0}]}).edges[0];p.lanes=busLaneOffsets(path,world,p.kind,laneTarget(path,index));if(p.lanes.some(v=>v!==0))lanes++;}
 return lanes;}
const prepared=p=>{const {lanes,...source}=p,path=prepareGraph({nodes:[0,1],edges:[{...source,from:0,to:1,lane:0}]}).edges[0];path.lanes=lanes;return path;};
// The stretches [from, to] (metres along the path) where a bus does not fit the street between the path's start and
// end, tested as the game tests it (bus-simulation.js step: the whole body every metre and the sweep between). A bus
// reaching one stops for good while the player is near, with the traffic queued behind it: on 2026-12-24 a 31 stood on
// Børsgade for twenty minutes (its lane offset, right for the carriageway of November, put its side over the kerb
// kerb-fit.py had since cut), as did 178 of the 431 paths somewhere: 20.9 km of them.
export function misfits(p,world){const path=prepared(p),kind=p.kind||'city',runs=[];let previous=null,run=null;
 for(let s=p.start;s<=p.end;s+=1){const q=busPose(path,s,kind);q.kind=kind;if(!busFitsRoad(q,world)||previous&&!safeBusSweep(previous,q,world)){if(run&&s-run[1]<=3)run[1]=s;else runs.push(run=[s,s]);}previous=q;}
 return runs;}
// Where the route line itself no longer fits (a carriageway narrowed to less than a bus, a kerb drawn across it) the path
// is cut there: its clear stretches of 60 m and more become paths of their own (as usableBusPaths cuts them at build
// time), each with its own lanes; shorter ones are dropped.
export function cutAtMisfits(paths,world,roads,{min=60,margin=2,depth=3}={}){const index=laneIndex(roads),out=[];let cut=0,dropped=0,lost=0;
 const lanesFor=p=>{const path=prepared({...p,lanes:undefined});p.lanes=busLaneOffsets(path,world,p.kind,laneTarget(path,index));return p;};
 const section=(p,a,b)=>{const path=prepared(p),from=Math.max(0,a-8),to=Math.min(path.length,b+8),A=routePoint(path,from,0),B=routePoint(path,to,0),points=[[A.x,A.z],...path.points.filter((_,i)=>path.cumulative[i]>from&&path.cumulative[i]<to),[B.x,B.z]].map(q=>q.map(v=>+v.toFixed(3)));
  const {lanes,cumulative,...rest}=p;return lanesFor({...rest,points,start:a-from,end:b-from,length:to-from,segmentId:`${p.id}:${p.offset||0}:${Math.round(a)}:cut`});};
 const take=(p,level)=>{const runs=p.loopTo!=null?[]:misfits(p,world);if(!runs.length){out.push(p);return;}
  if(level>=depth){dropped++;lost+=p.end-p.start;return;}
  cut++;let a=p.start;const parts=[];for(const [from,to] of runs){if(from-margin-a>=min)parts.push([a,from-margin]);else lost+=Math.max(0,from-a);a=to+margin;lost+=to-from;}if(p.end-a>=min)parts.push([a,p.end]);else lost+=Math.max(0,p.end-a);
  for(const [from,to] of parts)take(section(p,from,to),level+1);};
 for(const p of paths)take(p,0);
 return {paths:out,cut,dropped,lost:Math.round(lost)};}
if(import.meta.url===`file://${process.argv[1]}`){
 const id=process.argv[2]||'helsinki',root=id==='helsinki'?'public/data':`public/cities/${id}`;
 const city=JSON.parse(gunzipSync(readFileSync(`${root}/city.pack`))),file=`${root}/bus-corridors.json`,data=JSON.parse(readFileSync(file)),mobility=JSON.parse(readFileSync(`${root}/mobility.json`));
 const world={buildings:new SpatialIndex(city.buildings),roads:new SpatialIndex(city.roads.filter(r=>!/Koroke/.test(r.kind))),trafficForbidden:new SpatialIndex(city.roads.filter(r=>/Koroke/.test(r.kind)))};
 if(existsSync(`${root}/road-walls.json`))world.buildings.add(JSON.parse(readFileSync(`${root}/road-walls.json`))); // the game stops a bus at the model's walls on the roads too (main.js)
 const roads=(id==='helsinki'?correctHarbourLanes(mobility):mobility).roads,before=data.paths.length;
 if(!process.argv.includes('--check')){if(!process.argv.includes('--cut-only')){const shifted=addBusLanes(data.paths,world,roads);console.log(`${id}: ${shifted} of ${data.paths.length} bus routes follow a lane off their route line`);} /* --cut-only: the lanes as they are in the file, only the cut */
  const r=cutAtMisfits(data.paths,world,roads);data.paths=r.paths;console.log(`${id}: ${r.cut} paths cut where a bus does not fit its street, ${before} paths are now ${data.paths.length}; ${r.lost} m of path left out${r.dropped?`, ${r.dropped} pieces dropped that fit nowhere`:''}`);
  writeFileSync(file,JSON.stringify(data));}
 let places=0,metres=0;const first=[];for(const p of data.paths){const runs=misfits(p,world);places+=runs.length;for(const [a,b] of runs){metres+=b-a+1;if(first.length<8){const q=busPose(prepared(p),a,p.kind||'city');first.push(`${p.line} at ${Math.round(q.x)},${Math.round(q.z)}`);}}}
 console.log(`${id}: places where a bus does not fit its street between a path's start and end: ${places} (${metres} m)${first.length?': '+first.join('; '):''}`);
 if(places)process.exitCode=1;
}
