#!/usr/bin/env node
// The kerb rows made whole (src/kerb-join.js): what the game needs to lay them as one line, worked out once.
//
// The search is made here because it needs the ground: no piece is laid where something passes through its line. A
// pavement that reaches across a carriageway to an island, a raised crossing and a path's mouth are paved on both sides
// of the line; a cycle track's mouth and a drive are road on both sides. THROUGH: the ground is read every THROUGH.step
// along a piece, THROUGH.near and THROUGH.far to either side; where both sides show the same kind (paving, or road) at
// both distances for THROUGH.run and more, something passes through. (At THROUGH.near alone a jutting corner of paving
// reads as a way through; at THROUGH.far alone a narrow island does.)
//
// Run after scripts/kerb-rows.py (it writes city.pack `kerbs`) and before scripts/kerb-sides.mjs, scripts/kerb-pads.mjs
// and scripts/stone-strips.mjs, which change the ground: run again afterwards, this script reads the changed ground and
// may answer differently, so public/cities/<city>/kerb-joins.json is written once per rebuild of the ground.
//
//   node scripts/kerb-join.mjs copenhagen            what it would write
//   node scripts/kerb-join.mjs copenhagen --write
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {joinKerbPoints,unpackRow} from '../src/kerb-join.js';import {groundReader} from './ground-paint.mjs';

export const THROUGH={step:.4,near:.5,far:1.3,run:1.2};
// at: groundReader(...).at. -> (piece: [[x,z],...]) => true where a paved or driven way passes through the piece's line
export function throughTest(at,T=THROUGH){
 const group=g=>!g?null:g[0]==='paving'?'p':g[0]==='road'||g[0]==='track'||g[0]==='stone'?'r':null;
 return P=>{let run=0;for(let i=0;i+1<P.length;i++){const a=P[i],b=P[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-6)continue;const nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l,n=Math.max(1,Math.round(l/T.step));
   for(let k=0;k<n;k++){const t=(k+.5)/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;let same=null;for(const d of [T.near,T.far]){const L=group(at(x+nx*d,z+nz*d)),R=group(at(x-nx*d,z-nz*d));if(!L||L!==R||same&&same!==L){same=false;break;}same=L;}
    if(same){run+=l/n;if(run>=T.run)return true;}else run=0;}}return false;};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`;
 const {expandCity}=await import('../src/city-pack.js');const gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
 const cache=new Map(),get=k=>{if(!cache.has(k)){const f=`${root}/surfaces/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);};
 const kerbs=expandCity(JSON.parse(gz(`${root}/city.pack`))).kerbs||[],r=joinKerbPoints(kerbs.map(unpackRow),undefined,{through:throughTest(groundReader(get).at)}),m=rows=>rows.reduce((s,p)=>{for(let i=1;i<p.length;i++)s+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);return s;},0);
 console.log(`${city}: ${kerbs.length} kerb rows are ${r.rows.length}: ${r.joined} pairs of ends joined, ${r.closed} rings closed, ${r.reached} ends run on to the row they point at, ${r.trimmed} stubs and hooks dropped; ${r.passed} pieces not laid, something passes through there; ${(m(kerbs.map(unpackRow))/1000).toFixed(1)} km of stones are ${(m(r.rows)/1000).toFixed(1)} km`);
 if(WRITE){const f=`${root}/kerb-joins.json`;fs.writeFileSync(f,JSON.stringify(r.patch));console.log('written',f,fs.statSync(f).size,'bytes');}
}
