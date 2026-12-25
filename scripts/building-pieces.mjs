#!/usr/bin/env node
// Pieces of a named building that the city's 3D model holds as parts of their own.
//
// A building in the model is cut by OpenStreetMap's footprints: the part under a named footprint carries the name
// (kk-osm-way-N, "Den Sorte Diamant") and, for the landmarks, the building's own colours. What the footprint does not
// cover (a wing, a tower, the block over the street, a hall behind) is a model-only part (kk-<x>-<z>) with colours
// picked by its own id: the Black Diamond's middle stood as a cream slab against its black walls, Rigshospitalet's
// tower in another stone than its base, the Glyptotek half red brick and half yellow.
//
// A model-only part is a piece of a named part when the register gives both the same construction year (YEARS) and
// they stand against each other: seen from above on a 1 m raster, CONTACT cells of the piece lie on or next to the
// named part's. It takes that part's wall and roof colours (main-parts.js). Where it touches two such, the longer
// contact wins. Pieces that already have the colours are left out.
//
//   node scripts/building-pieces.mjs copenhagen            what it would write
//   node scripts/building-pieces.mjs copenhagen --write    public/cities/copenhagen/pieces.json
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';

export const YEARS=5,CONTACT=4,CELL=1,LEAST=30;
export const modelOnly=id=>/^kk--?\d+--?\d+$/.test(id);
// The cells a part covers seen from above: Set of "x,z" (cell indices). array: tile floats, 5 per vertex.
export function planCells(array,part,cell=CELL){
 const out=new Set();
 for(let v=part.start;v+2<part.start+part.count;v+=3){const i=v*5,ax=array[i],az=array[i+2],bx=array[i+5],bz=array[i+7],cx=array[i+10],cz=array[i+12];
  const x0=Math.floor(Math.min(ax,bx,cx)/cell),x1=Math.floor(Math.max(ax,bx,cx)/cell),z0=Math.floor(Math.min(az,bz,cz)/cell),z1=Math.floor(Math.max(az,bz,cz)/cell),d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
  if(Math.abs(d)<1e-9){for(const [x,z] of [[ax,az],[bx,bz],[cx,cz]])out.add(Math.floor(x/cell)+','+Math.floor(z/cell));continue;} // a wall: its corners (its length comes with the roof above it)
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const px=(x+.5)*cell,pz=(z+.5)*cell,u=((bz-cz)*(px-cx)+(cx-bx)*(pz-cz))/d,w=((cz-az)*(px-cx)+(ax-cx)*(pz-cz))/d;if(u>=-1e-6&&w>=-1e-6&&u+w<=1+1e-6)out.add(x+','+z);}}
 return out;
}
// How many cells of a lie on or next to a cell of b.
export function contact(a,b){let n=0;for(const k of a){const [x,z]=k.split(',').map(Number);let hit=false;for(let i=-1;i<=1&&!hit;i++)for(let j=-1;j<=1&&!hit;j++)if(b.has((x+i)+','+(z+j)))hit=true;if(hit)n++;}return n;}
const gap=(a,b)=>Math.hypot(Math.max(0,a[0]-b[2],b[0]-a[2]),Math.max(0,a[1]-b[3],b[1]-a[3]));

// index: buildings3d-index.json; tile: file => Float32Array. -> {paint:{"<tile file>:<start>":"<owner's tile file>:<start>"},list:[...]}
export function buildingPieces(index,tile){
 const all=[];for(const t of index.tiles)for(const p of t.parts)all.push({t,p,key:t.file+':'+p.start});
 const named=all.filter(({p})=>p.name&&p.year&&p.color&&p.roofColor&&!modelOnly(p.id)),cells=new Map(),cellsOf=e=>{if(!cells.has(e.key))cells.set(e.key,planCells(tile(e.t.file),e.p));return cells.get(e.key);};
 const paint={},list=[];
 for(const e of all){const p=e.p;if(!modelOnly(p.id)||!p.year||!p.color||p.name)continue;const [a,b,c,d]=p.bbox;if((c-a)*(d-b)<LEAST)continue;
  let best=null,most=CONTACT-1;for(const q of named){if(Math.abs(q.p.year-p.year)>YEARS||gap(p.bbox,q.p.bbox)>1.5)continue;const n=contact(cellsOf(e),cellsOf(q));if(n>most){most=n;best=q;}}
  if(!best)continue;const same=p.color.every((v,i)=>v===best.p.color[i])&&(p.roofColor||[]).every((v,i)=>v===best.p.roofColor[i]);if(same)continue;
  paint[e.key]=best.key;list.push({piece:p.id,of:best.p.name,year:p.year,contact:most,height:Math.round(p.height)});}
 return {paint,list};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [cid,...flags]=process.argv.slice(2);if(!cid){console.error('usage: node scripts/building-pieces.mjs <city> [--write]');process.exit(1);}
 const dir=new URL(`../public/cities/${cid}/`,import.meta.url),gz=u=>{let b=fs.readFileSync(u);if(b[0]===31&&b[1]===139)b=zlib.gunzipSync(b);return b;},tiles=new Map();
 const tile=file=>{if(!tiles.has(file)){const b=gz(new URL(file,dir));tiles.set(file,new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4)));}return tiles.get(file);};
 const index=JSON.parse(fs.readFileSync(new URL('buildings3d-index.json',dir),'utf8')),r=buildingPieces(index,tile);
 const by=new Map();for(const x of r.list)by.set(x.of,(by.get(x.of)||0)+1);
 console.log(`${r.list.length} model-only parts are pieces of ${by.size} named buildings and take their colours:`);console.log(' ',[...by].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([n,k])=>k>1?`${n} (${k})`:n).join(', '));
 if(flags.includes('--write')){const out={source:'scripts/building-pieces.mjs',note:'Model-only parts (kk-<x>-<z>) that are a piece of a named building: same construction year in the register, standing against it. "<tile file>:<start>" of the piece -> of the named part whose wall and roof colours it takes.',paint:r.paint};
  fs.writeFileSync(new URL('pieces.json',dir),JSON.stringify(out));console.log('written',new URL('pieces.json',dir).pathname,fs.statSync(new URL('pieces.json',dir)).size,'bytes');}
}
