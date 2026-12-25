#!/usr/bin/env node
// The kerb rows made whole (src/kerb-join.js): what the game needs to lay them as one line, worked out once.
//
// Run after scripts/kerb-rows.py (it writes city.pack `kerbs`) and before scripts/kerb-pads.mjs (it paves what a closed
// row holds). Writes public/cities/<city>/kerb-joins.json: the stubs to drop and the pieces to lay between rows' ends.
//
//   node scripts/kerb-join.mjs copenhagen            what it would write
//   node scripts/kerb-join.mjs copenhagen --write
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {joinKerbPoints,unpackRow} from '../src/kerb-join.js';

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`;
 const {expandCity}=await import('../src/city-pack.js');let b=fs.readFileSync(`${root}/city.pack`);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);
 const kerbs=expandCity(JSON.parse(b)).kerbs||[],r=joinKerbPoints(kerbs.map(unpackRow)),m=rows=>rows.reduce((s,p)=>{for(let i=1;i<p.length;i++)s+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);return s;},0);
 console.log(`${city}: ${kerbs.length} kerb rows are ${r.rows.length}: ${r.joined} pairs of ends joined, ${r.closed} rings closed, ${r.reached} ends run on to the row they point at, ${r.trimmed} stubs dropped; ${(m(kerbs.map(unpackRow))/1000).toFixed(1)} km of stones are ${(m(r.rows)/1000).toFixed(1)} km`);
 if(WRITE){const f=`${root}/kerb-joins.json`;fs.writeFileSync(f,JSON.stringify(r.patch));console.log('written',f,fs.statSync(f).size,'bytes');}
}
