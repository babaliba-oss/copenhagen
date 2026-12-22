#!/usr/bin/env node
// Street furniture standing in a drawn cycle track is moved to the nearest clear ground beside it. The posts were placed
// against the ground of the time (road signs: kk-signs.py), and the tracks were redrawn from the city's own lines on
// 16 Dec 2026 (cycle-tidy.py): 3,200 items stood in a track, 500 road signs, 460 lamps and 400 traffic lights among
// them, and since 21 Dec the cyclists ride there. Clear ground: paving or grass under the item and 0.3 m to each side,
// the nearest such point within 3 m (rings of 0.25 m); an item with none stays where it is. Hanging lamps (over the
// street on wires), bus shelters and roadworks cones are left alone. Run after anything that redraws the tracks, before
// furniture-ground.mjs; rerunning moves nothing more.
//   node scripts/furniture-off-tracks.mjs copenhagen [--dry]
import fs from 'node:fs';import {drawnGround} from './drawn-ground.mjs';
const city=process.argv[2]||'copenhagen',dry=process.argv.includes('--dry'),dir=`public/cities/${city}`,path=`${dir}/furniture.json`;
const layer=JSON.parse(fs.readFileSync(path,'utf8')),ground=drawnGround(dir),LEAVE=new Set(['wire-lamp','shelter','cone']),REACH=3,ROUND=.3;
const clear=(x,z)=>[[0,0],[ROUND,0],[-ROUND,0],[0,ROUND],[0,-ROUND]].every(([a,b])=>{const k=ground(x+a,z+b);return k==='paving'||k==='green';});
const moved={},stuck={};let far=0;
for(const it of layer.items){if(LEAVE.has(it.k)||ground(it.x,it.z)!=='track')continue;let to=null;
 for(let r=.5;r<=REACH&&!to;r+=.25)for(let a=0;a<16;a++){const x=it.x+Math.cos(a*Math.PI/8)*r,z=it.z+Math.sin(a*Math.PI/8)*r;if(clear(x,z)){to=[x,z,r];break;}}
 if(!to){stuck[it.k]=(stuck[it.k]||0)+1;continue;}
 it.x=+to[0].toFixed(2);it.z=+to[1].toFixed(2);moved[it.k]=(moved[it.k]||0)+1;if(to[2]>2)far++;}
const sum=o=>Object.values(o).reduce((a,b)=>a+b,0),list=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`${k} ${n}`).join(', ');
console.log(`${city}: ${sum(moved)} items moved out of a cycle track (${far} of them more than 2 m): ${list(moved)}`);
console.log(`${city}: ${sum(stuck)} left in one, no clear ground within ${REACH} m: ${list(stuck)}`);
if(!dry)fs.writeFileSync(path,JSON.stringify(layer));
