#!/usr/bin/env node
// A car lane beside a red middle band keeps off the band.
// A few streets have a band of red surfacing down the middle of the carriageway, one lane either side of it (Amager
// Fælledvej, Englandsvej, Tagensvej): the city's marking register has it ('Rød belægning (OB)', painted into the surface
// tiles by kk-markings.py). The lane graph comes from OpenStreetMap's street lines, and where that line lies a metre to
// one side of the band, the lane of one direction (2.125 m right of the line) had its cars driving with their left
// wheels on the red, or all of the car on it, and the other direction's cars a hand from their kerb: the coverage drive
// went 350 m up Amager Fælledvej like that (the helper on ship 224, 2026-12-28).
// For every lane whose car lies on the red for LEAST m or more this measures, across the street every STEP m, where the
// red ends and where the carriageway ends, and gives the lane the middle of its own side (no further than half a LANE
// from the band; none where less than ROOM is left for a car); the lane of the way back likewise, on its side.
// A band and the street's line are not always parallel, so the lane taken is the one of a few about that middle (TRY)
// with the fewest metres of car on the red or over the carriageway's edge.
// The edge's points stay: only its `lane` (metres right of its line) changes, as a text edit of mobility.json.
//
//   node scripts/red-band-lanes.mjs copenhagen [--write]     (after kk-markings.py; then bus-lanes.mjs and parked-lanes.mjs)
import fs from 'node:fs';import zlib from 'node:zlib';
export const BAND={half:.98,step:2,least:10,lane:3.75,room:2.4,span:6,cell:.125,far:12,move:.2,paint:.095,try:[0,.25,-.25,.5,-.5,.75,-.75,1,-1]};
// the register's red on a surface tile's paint layer (kk-markings.py PAINT.red, linear colour)
export const isRed=(r,g,b)=>r>.2&&g<.14&&b<.14;
// b: where the red ends, c: where the carriageway ends right of it (metres right of the edge's line, the way the edge
// runs: the band lies left of a lane). -> the lane, or null where a car does not fit between the band and the
// carriageway's end.
export function bandLane(b,c){const room=c-b;return room<BAND.room?null:+(b+Math.min(room,BAND.lane)/2).toFixed(3);}
const median=a=>{const s=[...a].sort((p,q)=>p-q);return s[s.length>>1];};
// load(key) -> a surface tile's floats or null; kind(y,r) -> the ground's class. -> at(x,z): {red, road}
export function groundReader(load,kind,TILE=300,CELL=2){
 const tiles=new Map(),inTri=(x,z,t)=>{const s=(ax,az,bx,bz)=>(bx-ax)*(z-az)-(bz-az)*(x-ax),d=[s(t[0],t[1],t[2],t[3]),s(t[2],t[3],t[4],t[5]),s(t[4],t[5],t[0],t[1])];return d.every(v=>v>=0)||d.every(v=>v<=0);};
 const tile=k=>{if(tiles.has(k))return tiles.get(k);const a=load(k),g=new Map();
  if(a)for(let i=0;i+17<a.length;i+=18){const t=[a[i],a[i+2],a[i+6],a[i+8],a[i+12],a[i+14],a[i+1],a[i+3],a[i+4],a[i+5]],x0=Math.floor(Math.min(t[0],t[2],t[4])/CELL),x1=Math.floor(Math.max(t[0],t[2],t[4])/CELL),z0=Math.floor(Math.min(t[1],t[3],t[5])/CELL),z1=Math.floor(Math.max(t[1],t[3],t[5])/CELL);
   for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const q=x+'_'+z;let l=g.get(q);if(!l)g.set(q,l=[]);l.push(t);}}
  if(tiles.size>5)tiles.delete(tiles.keys().next().value);tiles.set(k,g);return g;};
 return (x,z)=>{const l=tile(Math.floor(x/TILE)+'_'+Math.floor(z/TILE)).get(Math.floor(x/CELL)+'_'+Math.floor(z/CELL))||[];let top=null,red=false;
  for(const t of l){if(!inTri(x,z,t))continue;if(Math.abs(t[6]-BAND.paint)<1e-3){if(isRed(t[7],t[8],t[9]))red=true;}else if(!top||t[6]>top[0])top=[t[6],String(kind(t[6],t[7]))];}
  return {red,road:!!top&&top[1]==='road'};};
}
// The metres of an edge's lane on which a car's body lies on the red.
export function onRed(e,at,routePoint,lane=e.lane){let m=0;for(let s=1;s<e.length;s+=BAND.step){const p=routePoint(e,s,lane),rx=Math.cos(p.heading),rz=-Math.sin(p.heading);if([-1,-.5,0,.5,1].some(k=>at(p.x+rx*k*BAND.half,p.z+rz*k*BAND.half).red))m+=BAND.step;}return m;}
// Across the street along an edge: the medians of where the red begins and ends and where the carriageway ends.
export function acrossBand(e,at,routePoint){
 const A=[],B=[],L=[],C=[];
 for(let s=1;s<e.length;s+=BAND.step){const p=routePoint(e,s,0),rx=Math.cos(p.heading),rz=-Math.sin(p.heading),red=d=>at(p.x+rx*d,p.z+rz*d).red,road=d=>at(p.x+rx*d,p.z+rz*d).road;let a=null,b=null;
  for(let d=-BAND.span;d<=BAND.span;d+=BAND.cell)if(red(d)){if(a===null)a=d;b=d;}
  if(a===null)continue;let c=b+2*BAND.cell;while(c<BAND.far&&road(c))c+=BAND.cell;let l=a-2*BAND.cell;while(l>-BAND.far&&road(l))l-=BAND.cell;A.push(a);B.push(b);C.push(c);L.push(l);}
 return A.length?{a:median(A),b:median(B),l:median(L),c:median(C),samples:A.length}:null;
}
// The metres of an edge's lane on which the car's far side is off the carriageway.
export function offRoad(e,at,routePoint,lane=e.lane){let m=0;for(let s=1;s<e.length;s+=BAND.step){const p=routePoint(e,s,lane),rx=Math.cos(p.heading),rz=-Math.sin(p.heading);if(!at(p.x+rx*BAND.half,p.z+rz*BAND.half).road)m+=BAND.step;}return m;}
// edges: prepared road edges. -> {moves:[{i, lane, was, red}], skipped}: the lanes with a car on the red for LEAST m, and
// the lanes of their ways back.
export function redBandLanes(edges,at,routePoint){
 const back=new Map(edges.map((e,i)=>[e.from+'>'+e.to+':'+e.points.length,i])),todo=new Map(),skipped=[],moves=[];
 edges.forEach((e,i)=>{if(e.crossing||!e.lane)return;const m=onRed(e,at,routePoint);if(m<BAND.least)return;todo.set(i,m);const j=back.get(e.to+'>'+e.from+':'+e.points.length);if(j!==undefined&&!todo.has(j))todo.set(j,onRed(edges[j],at,routePoint));});
 for(const [i,m] of todo){const e=edges[i],x=acrossBand(e,at,routePoint);if(!x)continue;const ideal=bandLane(x.b,x.c);if(ideal===null){if(m>=BAND.least)skipped.push({i,edge:e.from+'>'+e.to,red:m,...x});continue;}
  let best=null;for(const lane of [...BAND.try.map(d=>+(ideal+d).toFixed(3)),e.lane]){const cost=onRed(e,at,routePoint,lane)+offRoad(e,at,routePoint,lane);if(!best||cost<best.cost)best={lane,cost};}
  if(Math.abs(best.lane-e.lane)>=BAND.move)moves.push({i,lane:best.lane,was:e.lane,red:m,after:onRed(e,at,routePoint,best.lane)});}
 return {moves:moves.sort((p,q)=>p.i-q.i),skipped};
}
if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].split('/').pop())){
 const city=process.argv.slice(2).find(a=>!a.startsWith('--'))||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`,file=`${root}/mobility.json`;
 const {expandMobility}=await import('../src/mobility-pack.js'),{prepareGraph,routePoint}=await import('../src/mobility.js'),{kind}=await import('./ground-paint.mjs');
 const load=k=>{const f=`${root}/surfaces/${k}.bin.pack`;if(!fs.existsSync(f))return null;const b=zlib.gunzipSync(fs.readFileSync(f));return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
 let text=fs.readFileSync(file,'utf8');const raw=JSON.parse(text).roads.edges,edges=prepareGraph(expandMobility(JSON.parse(text)).roads).edges,at=groundReader(load,kind);
 const {moves,skipped}=redBandLanes(edges,at,routePoint);
 for(const o of moves){const e=edges[o.i];console.log(`${e.from}>${e.to} ${e.length.toFixed(0)} m at (${e.points[0].map(v=>v.toFixed(0)).join(',')}): lane ${o.was} -> ${o.lane}, ${o.red} m of it on the red, ${o.after} m after`);}
 for(const s of skipped)console.log(`left: ${s.edge}, ${s.red} m on the red, but no room for a car beside it (red ${s.a} to ${s.b}, carriageway ${s.l} to ${s.c})`);
 console.log(`${city}: ${moves.length} lanes to move, ${skipped.length} left`);
 if(WRITE&&moves.length){
  for(const o of moves){const r=raw[o.i],old=`{"from":${r.from},"to":${r.to},"points":${JSON.stringify(r.points)},"length":${r.length},"lane":${r.lane},`,n=text.split(old).length-1;
   if(n!==1)throw new Error(`edge ${r.from}>${r.to}: its text is in the file ${n} times`);text=text.replace(old,old.replace(`"lane":${r.lane},`,`"lane":${o.lane},`));}
  fs.writeFileSync(file,text);console.log('written',file);}
}
