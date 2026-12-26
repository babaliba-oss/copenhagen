// Asphalt carriageways that the ground has as paving: paint them.
//
// The survey robot drove 150 m of Lindevej (Frederiksberg) on pale paving, house wall to house wall (26 Dec 2026). The pack
// has the street's carriageway (OpenStreetMap, 6.4 m wide, asphalt); the ground tiles have slab paving there and no
// carriageway at all. So it is for Bülowsvej (366 m of its 492 m of car lane), Allégade, Henrik Steffens Vej, Bianco Lunos
// Allé and Grundtvigsvej beside it, and for a few service ways elsewhere: the surface bake left these polygons out.
//
// The rule looks at what is seen, a car on paving: a carriageway polygon of the pack whose material is asphalt, with
// UNPAINTED.least metres or more of car lane inside it on slab paving, that being UNPAINTED.share or more of the car lane
// inside it, and no pedestrian street (pedestrian-streets.json: paved on purpose). Its slab paving becomes carriageway
// (scripts/ground-paint.mjs paintConvex, triangle by triangle of the polygon); setts, cycle tracks, islands and lawns in
// it are left as they are. A polygon that lies beside its painted street (William Wains Gade's, 8 m off) has no lane
// in it and is left alone, and so is a car park's aisle without a lane.
//
//   node scripts/unpainted-roads.mjs [copenhagen] [--write]
//
// --write repaints the ground tiles (public/cities/<city>/surfaces). A second run finds nothing. Run before
// kerb-pads.mjs and kerb-level.mjs (the ground steps that read the ground as drawn).
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {ShapeUtils,Vector2} from 'three';
import {paintConvex,groundReader,TILE} from './ground-paint.mjs';
import {ROAD,SLABS} from './street-survey.mjs';

export const UNPAINTED={step:2,least:10,share:.6};
const inRing=(x,z,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
export const inPolygon=(x,z,rings)=>inRing(x,z,rings[0])&&!rings.slice(1).some(h=>inRing(x,z,h));
// polygons: [{id, rings, bbox:[x0,z0,x1,z1], material}] (the pack's carriageways); lanePoints: [[x,z],...] every UNPAINTED.step
// along the car lanes; at: the ground reader's at(x,z) -> [kind, ...]; pedestrian: [[x,z],...] spots on lanes in pedestrian
// streets. -> [{polygon, lane (m of lane in it), paving (m of it on slab paving)}], the most paving first
export function unpaintedRoads(polygons,lanePoints,at,{pedestrian=[]}={},U=UNPAINTED){
 const C=40,grid=new Map();polygons.forEach((r,i)=>{const b=r.bbox;for(let a=Math.floor(b[0]/C);a<=Math.floor(b[2]/C);a++)for(let c=Math.floor(b[1]/C);c<=Math.floor(b[3]/C);c++){const k=a+','+c;(grid.get(k)||grid.set(k,[]).get(k)).push(i);}});
 const polyAt=(x,z)=>{for(const i of grid.get(Math.floor(x/C)+','+Math.floor(z/C))||[]){const r=polygons[i];if(x>=r.bbox[0]&&x<=r.bbox[2]&&z>=r.bbox[1]&&z<=r.bbox[3]&&inPolygon(x,z,r.rings))return i;}return -1;};
 const slab=g=>!!g&&g[0]==='paving'&&g[1]>=SLABS[0]&&g[1]<=SLABS[1]; // slab paving; the ground of a block of houses (a yard a lane crosses) is another height and is not turned
 const tally=new Map();for(const [x,z] of lanePoints){const i=polyAt(x,z);if(i<0)continue;const t=tally.get(i)||tally.set(i,[0,0]).get(i);t[0]++;if(slab(at(x,z)))t[1]++;}
 const out=[];for(const [i,[n,p]] of tally){const r=polygons[i];if(p*U.step<U.least||p/n<U.share||!/^asfaltti$/i.test(r.material||'')||pedestrian.some(q=>inPolygon(q[0],q[1],r.rings)))continue;out.push({polygon:r,lane:n*U.step,paving:p*U.step});}
 return out.sort((a,b)=>b.paving-a.paving||(a.polygon.id<b.polygon.id?-1:1));
}
// A polygon's triangles: [[[x,z],[x,z],[x,z]],...] (its holes left out)
export function trianglesOf(rings){
 const open=r=>{const o=r.slice();while(o.length>3&&Math.hypot(o[0][0]-o[o.length-1][0],o[0][1]-o[o.length-1][1])<1e-6)o.pop();return o;},outer=open(rings[0]),holes=rings.slice(1).map(open).filter(h=>h.length>2);
 const V=r=>r.map(p=>new Vector2(p[0],p[1])),all=[...outer,...holes.flat()];return ShapeUtils.triangulateShape(V(outer),holes.map(V)).map(t=>t.map(i=>all[i]));
}
// One polygon painted onto the tiles: its slab paving becomes carriageway. get/set: key => tile (Float32Array). -> m2 turned
export function paintRoad(rings,get,set){
 const isSlab=y=>y>=SLABS[0]&&y<=SLABS[1];let m2=0;
 for(const tri of trianglesOf(rings)){const keys=new Set();for(const [x,z] of tri)for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)keys.add((Math.floor(x/TILE)+dx)+'_'+(Math.floor(z/TILE)+dz)); // a tile's triangles reach out of it
  for(const k of [...keys].sort()){const a=get(k);if(!a)continue;const r=paintConvex(a,tri,(t,i)=>isSlab(t[i+1])?ROAD:null);if(r.painted){set(k,r.array);m2+=r.m2;}}}
 return m2;
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`,dir=`${root}/surfaces`;
 const gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
 const {expandCity}=await import('../src/city-pack.js'),{expandMobility}=await import('../src/mobility-pack.js'),{prepareGraph,routePoint}=await import('../src/mobility.js');
 const polygons=(expandCity(JSON.parse(gz(`${root}/city.pack`))).roads||[]).filter(r=>/Ajorata/.test(r.kind||'')&&r.rings?.[0]?.length>2&&r.bbox);
 const lanes=[];for(const e of prepareGraph(expandMobility(JSON.parse(fs.readFileSync(`${root}/mobility.json`,'utf8'))).roads).edges){if(e.crossing)continue;for(const off of new Set([e.lane,...(e.laneOffsets||[])]))for(let s=1;s<e.length;s+=UNPAINTED.step){const p=routePoint(e,s,off);lanes.push([p.x,p.z]);}}
 const cache=new Map(),dirty=new Set(),load=k=>{if(!cache.has(k)){const f=`${dir}/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);},store=(k,a)=>{cache.set(k,a);dirty.add(k);};
 const pedestrian=fs.existsSync(`${root}/pedestrian-streets.json`)?JSON.parse(fs.readFileSync(`${root}/pedestrian-streets.json`,'utf8')).spots||[]:[];
 const list=unpaintedRoads(polygons,lanes,groundReader(load).at,{pedestrian});let m2=0;
 for(const o of list){const a=paintRoad(o.polygon.rings,load,store);m2+=a;console.log(`${o.polygon.id} ${o.polygon.name||'-'}: ${o.paving} m of ${o.lane} m of car lane on paving, ${a.toFixed(0)} m2 ${WRITE?'turned':'to turn'} to carriageway`);}
 console.log(`${city}: ${list.length} carriageways, ${m2.toFixed(0)} m2 of paving ${WRITE?'turned':'to turn'} to carriageway in ${dirty.size} tiles`);
 if(WRITE)for(const k of dirty){const a=cache.get(k);fs.writeFileSync(`${dir}/${k}.bin.pack`,zlib.gzipSync(Buffer.from(a.buffer,a.byteOffset,a.byteLength),{level:9}));}
}
