#!/usr/bin/env node
// Small pieces of the municipal building model that hang in the air with nothing under them are not drawn.
// The model carries loose pieces: a single roof triangle 16 m up inside a block (kk--1378--588), a 6.5 m box 4 m
// over the railway cutting south of the Central Station (kk--511-1058), a 3 m beacon over open sea, a box on a wall.
// The game sets every part on the ground as it finds it (terrain.js liftBuildings); a part whose lowest points are
// GAP m and more above the ground and above every other drawn part, small enough to be a piece and not a house
// (TRIS triangles, AREA m2 of bounding box at most), joins duplicates.json, the list of parts the game does not draw.
// Bigger parts that test the same way are roofs over yards and stay (kk-osm-way-131945027: 576 m2).
// Only the model's own loose pieces go (ids kk-<x>-<z>), and their collision footprint in kk-footprints.json with them,
// so no wall of air is left. A hanging piece that is a mapped building (kk-osm-...: a footbridge between two houses, a
// canopy) is how it was built: listed, and left.
//
//   node scripts/building-floaters.mjs copenhagen [--write]     (after building-duplicates, building-annexes and any terrain step)
import fs from 'node:fs';import zlib from 'node:zlib';
import {decodeTerrain,setTerrain,groundAt,liftBuildings} from '../src/terrain.js';
const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write'),R=`public/cities/${city}/`;
export const GAP=2.5,TRIS=60,AREA=250;
const gz=f=>{let b=fs.readFileSync(R+f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
{const b=gz('terrain.pack');setTerrain(decodeTerrain(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)));}
const idx=JSON.parse(fs.readFileSync(R+'buildings3d-index.json','utf8')),list=JSON.parse(fs.readFileSync(R+'duplicates.json','utf8')),hidden=new Set(list);
let prints=[];try{prints=JSON.parse(fs.readFileSync(R+'kk-footprints.json','utf8'));}catch{}
const mapped=id=>/^kk-osm-/.test(id);
const tiles=idx.tiles.map(t=>{const b=zlib.gunzipSync(fs.readFileSync(R+t.file)),a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));liftBuildings(a,t.parts);return {t,a};});
const parts=[];for(const {t,a} of tiles)for(const p of t.parts){const key=`${t.file}:${p.start}`;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,y0=1e9,y1=-1e9;for(let i=p.start;i<p.start+p.count;i++){const x=a[i*5],y=a[i*5+1],z=a[i*5+2];if(x<x0)x0=x;if(x>x1)x1=x;if(z<z0)z0=z;if(z>z1)z1=z;if(y<y0)y0=y;if(y>y1)y1=y;}parts.push({t,a,p,key,x0,x1,z0,z1,y0,y1});}
const G=40,grid=new Map();for(const q of parts){if(hidden.has(q.key))continue;for(let i=Math.floor(q.x0/G);i<=Math.floor(q.x1/G);i++)for(let j=Math.floor(q.z0/G);j<=Math.floor(q.z1/G);j++){const k=i+','+j;(grid.get(k)||grid.set(k,[]).get(k)).push(q);}}
// the highest thing under (x, z) at or below `top`: the ground, or another drawn part's surface
function below(q,x,z,top){let best=groundAt(x,z);for(const o of grid.get(Math.floor(x/G)+','+Math.floor(z/G))||[]){if(o===q||x<o.x0||x>o.x1||z<o.z0||z>o.z1||o.y0>top)continue;const a=o.a;
  for(let v=o.p.start;v+2<o.p.start+o.p.count;v+=3){const i=v*5,ax=a[i],ay=a[i+1],az=a[i+2],bx=a[i+5],by=a[i+6],bz=a[i+7],cx=a[i+10],cy=a[i+11],cz=a[i+12];
   const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-9)continue;const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,w=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d;if(u<-1e-4||w<-1e-4||u+w>1+1e-4)continue;
   const y=u*ay+w*by+(1-u-w)*cy;if(y<=top+.3&&y>best)best=y;}}return best;}
const floating=q=>{if(q.p.count/3>TRIS||(q.x1-q.x0)*(q.z1-q.z0)>AREA)return 0;const cx=(q.x0+q.x1)/2,cz=(q.z0+q.z1)/2;if(q.y0-groundAt(cx,cz)<GAP)return 0;
 const a=q.a,pts=[];for(let i=q.p.start;i<q.p.start+q.p.count;i++)if(a[i*5+1]<q.y0+.3)pts.push([a[i*5],a[i*5+2]]);pts.push([cx,cz]);
 let gap=Infinity;const step=Math.max(1,Math.floor(pts.length/12));for(let n=0;n<pts.length;n+=step){const [x,z]=pts[n];gap=Math.min(gap,q.y0-below(q,cx+(x-cx)*.9,cz+(z-cz)*.9,q.y0));if(gap<GAP)return 0;}return gap;};
const found=[],kept=[],already=[];for(const q of parts){const was=hidden.has(q.key);if(was){hidden.delete(q.key);}const gap=floating(q);if(was)hidden.add(q.key);if(!gap)continue;
 const row={key:q.key,id:q.p.id,x:Math.round((q.x0+q.x1)/2),z:Math.round((q.z0+q.z1)/2),from:+q.y0.toFixed(1),to:+q.y1.toFixed(1),gap:+gap.toFixed(1),triangles:q.p.count/3};
 if(was)already.push(row);else if(mapped(q.p.id))kept.push(row);else found.push(row);}
const ids=new Set([...found,...already].map(r=>r.id)),gone=prints.filter(f=>ids.has(f.id)&&!mapped(f.id));
// a hidden piece needs no colours from its house either (annexes.json, building-annexes.py)
let annex=null;try{annex=JSON.parse(fs.readFileSync(R+'annexes.json','utf8'));}catch{}
const painted=annex?.paint?[...found,...already].map(r=>r.key).filter(k=>k in annex.paint):[];
console.log(`${city}: ${parts.length} parts; small pieces in the air: ${found.length} to hide, ${already.length} hidden already, ${kept.length} mapped buildings left as built; collision footprints to drop: ${gone.length}; painted pieces to unlist: ${painted.length}`);
for(const r of found)console.log(' hide',JSON.stringify(r));for(const r of kept)console.log(' kept',JSON.stringify(r));
if(WRITE&&found.length){fs.writeFileSync(R+'duplicates.json',JSON.stringify([...list,...found.map(r=>r.key).sort()]));console.log(`written duplicates.json: ${list.length} -> ${list.length+found.length} parts not drawn`);}
// kk-footprints.json is one line written by kk-collision.py: the entries are cut out of its text, nothing else is touched
if(WRITE&&gone.length){let raw=fs.readFileSync(R+'kk-footprints.json','utf8'),cut=0;for(const f of gone){let a=raw.indexOf(`{"id":"${f.id}",`);if(a<0)continue;let b=raw.indexOf('}',a)+1;if(raw[b]===',')b++;else if(raw[a-1]===',')a--;raw=raw.slice(0,a)+raw.slice(b);cut++;}
 JSON.parse(raw);fs.writeFileSync(R+'kk-footprints.json',raw);console.log(`written kk-footprints.json: ${prints.length} -> ${prints.length-cut} footprints`);}
if(WRITE&&painted.length){for(const k of painted)delete annex.paint[k];fs.writeFileSync(R+'annexes.json',JSON.stringify(annex));console.log(`written annexes.json: ${painted.length} hidden pieces unlisted`);}
