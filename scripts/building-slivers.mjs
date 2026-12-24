#!/usr/bin/env node
// Pieces of the municipal building model that are no building are not drawn: a part with no mapped footprint whose
// walls are mostly thin tall slabs standing in a row. The model has a stair modelled step by step along the west end of
// Sølvgades Kaserne (kk-190--834: 66 slabs 20 cm wide and 8.7 m tall among 98 wall faces); the game drew it as a yellow
// brick house with a door and windows, paper thin and jagged (Daniel, 2026-12-24). Two more are loose needles up to
// 20 m tall scattered over a block (kk--603--1197, kk-941-566).
// A part is such a piece when it is the model's own (id kk-<x>-<z>, no mapped building), has SLABS or more wall faces at
// most THIN m wide and TALL m or more high, they are SHARE of its wall faces or more, and PARALLEL of them or more stand
// within 20 degrees of one direction (the facets of a round tower or a chimney turn all the way round: about a fifth),
// in SLABS planes or more (one behind the other: the end wall of a barrel-roofed shed is cut into strips, all in one plane).
// A mapped building with pilasters or a stair tower has as many thin faces and is left alone (the scan lists 230 of them).
// The part joins duplicates.json (not drawn), its fitted footprints in city.pack (model-<id>-<k>) are switched off in
// collision-trim.json (null: no wall), and its entries are cut out of kk-footprints.json (the camera's walls).
//
//   node scripts/building-slivers.mjs copenhagen [--write]     (after building-floaters)
import fs from 'node:fs';import zlib from 'node:zlib';
import {analyseBuilding} from '../src/building-detail.js';
import {FaceFrame} from '../src/facade-renderer.js';
export const THIN=.3,TALL=3,SLABS=6,SHARE=.4,PARALLEL=.7;
// walls: [{w,h,dir,x,z}] (metres; the wall's normal as an angle in the ground plane; a point of the wall)
export function sliver(walls){
 const thin=walls.filter(f=>f.w<=THIN&&f.h>=TALL);if(thin.length<SLABS||thin.length<SHARE*walls.length)return null;
 let best=null;for(const a of thin){const set=thin.filter(b=>{let q=Math.abs(a.dir-b.dir)%Math.PI;if(q>Math.PI/2)q=Math.PI-q;return q<.35;});if(!best||set.length>best.set.length)best={a,set};}
 if(best.set.length<PARALLEL*thin.length)return null;
 // standing one behind the other, 15 cm and more apart: the strips of one end wall under a curved roof (a barrel-roofed shed) are one plane
 const nx=Math.cos(best.a.dir),nz=Math.sin(best.a.dir),planes=new Set(best.set.map(b=>Math.round(((b.x-best.a.x)*nx+(b.z-best.a.z)*nz)/.15))).size;
 return planes>=SLABS?{slabs:thin.length,walls:walls.length,parallel:+(best.set.length/thin.length).toFixed(2),planes}:null;
}
if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].split('/').pop())){
 const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write'),R=`public/cities/${city}/`;
 const gz=f=>{let b=fs.readFileSync(R+f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
 const idx=JSON.parse(fs.readFileSync(R+'buildings3d-index.json','utf8')),list=JSON.parse(fs.readFileSync(R+'duplicates.json','utf8')),hidden=new Set(list),found=[];let looked=0;
 for(const t of idx.tiles){let array=null;for(const p of t.parts){const key=t.file+':'+p.start;if(/^kk-osm-/.test(p.id)||hidden.has(key))continue;
   if(!array){const b=gz(t.file);array=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4));}
   looked++;let a;try{a=analyseBuilding(array,p,null);}catch{continue;}
   const s=sliver(a.faces.map(f=>{const F=new FaceFrame(f);const v=f.triangles[0].v[0];return {w:F.s1-F.s0,h:F.y1-F.y0,dir:Math.atan2(f.normal.z,f.normal.x),x:v[0],z:v[2]};}));
   if(s)found.push({key,id:p.id,at:[Math.round((p.bbox[0]+p.bbox[2])/2),Math.round((p.bbox[1]+p.bbox[3])/2)],height:p.height,...s});}}
 console.log(`${city}: ${looked} of the model's own parts looked at; ${found.length} are thin slabs in a row, no building`);for(const r of found)console.log(' hide',JSON.stringify(r));
 if(WRITE&&found.length){
  fs.writeFileSync(R+'duplicates.json',JSON.stringify([...list,...found.map(r=>r.key).sort()]));console.log(`written duplicates.json: ${list.length} -> ${list.length+found.length} parts not drawn`);
  // the footprints fitted to the drawn model (scripts/fit-colliders.py: model-<id>-<k> in city.pack): switched off, the file's text is only added to
  const names=new Set();(function walk(o){if(Array.isArray(o))o.forEach(walk);else if(o&&typeof o==='object')Object.values(o).forEach(walk);else if(typeof o==='string'&&o.startsWith('model-'))names.add(o);})(JSON.parse(gz('city.pack').toString()));
  let trim=fs.readFileSync(R+'collision-trim.json','utf8'),off=0;const has=JSON.parse(trim);
  for(const r of found)for(const n of [...names].sort())if(n.replace(/-\d+$/,'')==='model-'+r.id&&!(n in has)){trim=trim.replace(/\}\s*$/,`,"${n}":null}`);off++;}
  JSON.parse(trim);fs.writeFileSync(R+'collision-trim.json',trim);console.log(`written collision-trim.json: ${off} fitted footprints switched off`);
  // kk-footprints.json is one line written by kk-collision.py: the entries are cut out of its text, nothing else is touched
  let raw=fs.readFileSync(R+'kk-footprints.json','utf8'),cut=0;for(const r of found)for(;;){let a=raw.indexOf(`{"id":"${r.id}",`);if(a<0)break;let b=raw.indexOf('}',a)+1;if(raw[b]===',')b++;else if(raw[a-1]===',')a--;raw=raw.slice(0,a)+raw.slice(b);cut++;}
  JSON.parse(raw);fs.writeFileSync(R+'kk-footprints.json',raw);console.log(`written kk-footprints.json: ${cut} footprints cut out`);
 }
}
