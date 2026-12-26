#!/usr/bin/env node
// What the city model lays across a car lane, low enough to drive over: public/cities/<city>/model-sunk.json.
//
// The 3D model has more than houses: quay walls, the walls of a bridge's ramp, the top of an abutment. Where such a
// piece crosses a carriageway its top stood a hand above the asphalt, a red-brick line over every lane that the car
// drove through (Langebro's Amager end, the robot's picture 246 of 26 Dec 2026: the abutment's face and the long
// thin triangles of its top, parts kk-269-1196 and kk-osm-way-653218014, both of which also hold real houses, so
// neither part can be hidden whole). scripts/road-walls.mjs makes the model's walls on a road solid from 1.5 m up;
// this is the other half: a triangle of the model with a point of it
//   - within STUB.lane (0.5 m) of a car lane's middle: it lies across the lane, not beside it (at 1.4 m the door
//     steps of a warehouse on a narrow quay street were taken, 24 triangles of kk-osm-way-104557260), on a mapped
//     carriageway that is no bridge, and not over water (a quay wall under a bridge stays),
//   - where the triangle's highest corner is under STUB.top (0.5 m) over the road there and over it at all
//     (STUB.under): measured at the lane, not at the triangle's own corners, which may stand on a ramp's low side.
//     Half a metre: what a car visibly drives over. At 1.5 m the list held podiums and garage roofs a lane is mapped
//     across (south of the Central Station), which are another matter,
//   - inside the city's own radius (the pack's `radius`: beyond it nothing can be looked at),
// is sunk STUB.sink metres when its tile is loaded, after the parts are set on the ground (src/model-sunk.js, main.js after
// liftBuildings; the heights here are measured the same way): neither drawn nor in the way.
// The file: {note, sink, files:{<tile file>:[[first vertex, vertex count], ...]}}.
//
//   node scripts/lane-stubs.mjs copenhagen            what would be written, and where
//   node scripts/lane-stubs.mjs copenhagen --write
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {SINK,sinkModelStubs} from '../src/model-sunk.js';export {sinkModelStubs};

export const STUB={top:.5,under:.05,lane:.5,step:.4,sink:SINK};

// The triangles of one part that are stubs: their first vertices. array: 5 floats a vertex (x, y, z, u, v).
// ground(x,z): the road's height there; onLane(x,z).
export function stubTriangles(array,part,{ground,onLane},S=STUB){
 const out=[];
 for(let v=part.start;v+2<part.start+part.count;v+=3){const o=v*5,P=[[array[o],array[o+1],array[o+2]],[array[o+5],array[o+6],array[o+7]],[array[o+10],array[o+11],array[o+12]]],top=Math.max(P[0][1],P[1][1],P[2][1]);
  const low=(x,z)=>{const h=top-ground(x,z);return h<S.top&&h>-S.under&&onLane(x,z);}; // at this point of a lane the whole triangle is under a car's height, and over the road
  let hit=low((P[0][0]+P[1][0]+P[2][0])/3,(P[0][2]+P[1][2]+P[2][2])/3);
  for(let e=0;e<3&&!hit;e++){const a=P[e],b=P[(e+1)%3],L=Math.hypot(b[0]-a[0],b[2]-a[2]),n=Math.max(1,Math.ceil(L/S.step));for(let i=0;i<=n&&!hit;i++)hit=low(a[0]+(b[0]-a[0])*i/n,a[2]+(b[2]-a[2])*i/n);}
  if(hit)out.push(v);}
 return out;
}
// first vertices of triangles -> [[first vertex, vertex count]], neighbours joined
export const vertexRuns=list=>{const out=[];for(const v of [...list].sort((a,b)=>a-b)){const last=out.at(-1);if(last&&last[0]+last[1]===v)last[1]+=3;else out.push([v,3]);}return out;};

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const city=process.argv.slice(2).find(a=>!a.startsWith('--'))||'copenhagen',WRITE=process.argv.includes('--write'),dir=`public/cities/${city}/`;
 const unzip=b=>b[0]===31&&b[1]===139?zlib.gunzipSync(b):b,floats=b=>{b=unzip(b);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4));};
 const {decodeTerrain,setTerrain,groundAt,liftBuildings}=await import('../src/terrain.js'),{SpatialIndex,inWaterPolygons}=await import('../src/geo.js');
 const H=await import('./traffic-harness.mjs'),{Mobility,routePoint}=await import('../src/mobility.js');
 setTerrain(decodeTerrain(new Uint8Array(unzip(fs.readFileSync(dir+'terrain.pack')))));
 const c=H.loadCity(city),m=new Mobility(structuredClone(c.mobility),c.world,{cars:0,people:0});
 const pack=JSON.parse(unzip(fs.readFileSync(dir+'city.pack')).toString()),reach=pack.radius||Infinity,streets=new SpatialIndex(pack.roads.filter(r=>/^Ajorata/.test(r.kind||'')&&!/Silta/.test(r.kind||''))),kinds=new Map(pack.buildings.map(b=>[b.id,b.kind]));
 // the lanes' middles, a point every 0.7 m, in 2 m cells
 const cells=new Map(),key=(x,z)=>Math.floor(x/2)+','+Math.floor(z/2);let lanePoints=0;
 for(const e of m.roads.edges){if(!(e.length>0))continue;for(let s=0;s<=e.length;s+=.7){const p=routePoint(e,s,e.lane||0),k=key(p.x,p.z);(cells.get(k)||cells.set(k,[]).get(k)).push(p.x,p.z);lanePoints++;}}
 const onLane=(x,z)=>{const cx=Math.floor(x/2),cz=Math.floor(z/2);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=cells.get((cx+i)+','+(cz+j));if(!l)continue;for(let k=0;k<l.length;k+=2)if(Math.hypot(l[k]-x,l[k+1]-z)<STUB.lane)return Math.hypot(x,z)<reach&&!!streets.at(x,z)&&!inWaterPolygons(pack.water,x,z);}return false;};
 const index=JSON.parse(fs.readFileSync(dir+'buildings3d-index.json')),dup=new Set(JSON.parse(fs.readFileSync(dir+'duplicates.json'))),UNDRAWN=/^(roof|construction|carport|bridge)$/;
 const files={},places=[];let tris=0;
 for(const t of index.tiles){let a=null;const list=[];
  for(const p of t.parts){if(dup.has(t.file+':'+p.start)||p.duplicate||UNDRAWN.test(kinds.get(p.id.replace(/^kk-/,''))||''))continue;
   if(!a){a=floats(fs.readFileSync(dir+t.file));liftBuildings(a,t.parts.map(q=>({...q})));} // as main.js sets the parts on the ground
   const got=stubTriangles(a,p,{ground:groundAt,onLane});
   if(got.length){list.push(...got);tris+=got.length;let x=0,z=0,top=-Infinity;for(const v of got){const cx=(a[v*5]+a[v*5+5]+a[v*5+10])/3,cz=(a[v*5+2]+a[v*5+7]+a[v*5+12])/3;x+=cx;z+=cz;top=Math.max(top,Math.max(a[v*5+1],a[v*5+6],a[v*5+11])-groundAt(cx,cz));}places.push({id:p.id,n:got.length,at:[+(x/got.length).toFixed(0),+(z/got.length).toFixed(0)],top:+top.toFixed(2)});}}
  if(list.length)files[t.file]=vertexRuns(list);}
 console.log(`${city}: ${lanePoints} lane points; ${tris} triangles of ${places.length} model parts lie low on a car lane, in ${Object.keys(files).length} tiles`);
 for(const p of places.sort((u,v)=>v.n-u.n).slice(0,90))console.log(`  ${p.id}: ${p.n} triangles round (${p.at[0]},${p.at[1]}), up to ${p.top} m over the ground at its middle`);
 if(WRITE){const file={note:'Low pieces of the city model that lie on a car lane (a ramp\'s wall, an abutment\'s top): vertex runs of each model tile, sunk under the ground when the tile is loaded. Written by scripts/lane-stubs.mjs.',sink:STUB.sink,files};fs.writeFileSync(dir+'model-sunk.json',JSON.stringify(file));console.log('written',dir+'model-sunk.json',fs.statSync(dir+'model-sunk.json').size,'bytes');}
}
