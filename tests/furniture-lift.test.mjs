// "bikes still sync in the ground" (Daniel, 26 Dec 2026, and twice on 27 Dec: the first fix reached the station's beds only; his third
// picture was at Torvehallerne). Loose furniture stood at the height field's level, and the street is drawn over that: paving 4.5 cm,
// asphalt 7, the pad under a roof 8.5. A rack bicycle's tyres reach another 2.8 cm under its origin: 7 to 11 cm of every wheel was in
// the ground. Now every loose piece is lifted by the height of what is drawn under it (main-furniture.js, mapped-furniture.js GROUND_LIFT).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import zlib from 'node:zlib';
import {GROUND_LIFT,RACK_BIKE_LIFT,LOOSE} from '../src/mapped-furniture.js';
import {groundReader} from '../scripts/ground-paint.mjs';
const dir='public/cities/copenhagen/';

test('the lifts are the heights the ground tiles draw the street at, read under 600 of the city\'s racks',()=>{
 const cache=new Map(),get=k=>{if(!cache.has(k)){const f=dir+'surfaces/'+k+'.bin.pack';cache.set(k,fs.existsSync(f)?(()=>{const b=zlib.gunzipSync(fs.readFileSync(f));return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));})():null);if(cache.size>12)cache.delete(cache.keys().next().value);}return cache.get(k);};
 const G=groundReader(get),racks=JSON.parse(fs.readFileSync(dir+'furniture.json','utf8')).items.filter(i=>i.k==='bike-rack'&&!i.bare);
 racks.sort((a,b)=>Math.floor(a.x/300)-Math.floor(b.x/300)||Math.floor(a.z/300)-Math.floor(b.z/300));
 const seen={paving:[],road:[]};for(let i=0;i<racks.length;i+=Math.ceil(racks.length/600)){const it=racks[i],g=G.at(it.st?it.st[0]:it.x,it.st?it.st[1]:it.z);if(g&&seen[g[0]]&&g[1]<.08)seen[g[0]].push(g[1]);}
 assert.ok(seen.paving.length>300&&seen.road.length>20,`${seen.paving.length} on paving, ${seen.road.length} on asphalt`);
 for(const y of seen.paving)assert.ok(Math.abs(y-GROUND_LIFT.paving)<=.0051,'paving is drawn '+y+' m over the field');
 for(const y of seen.road)assert.ok(Math.abs(y-GROUND_LIFT.road)<=.0031,'asphalt '+y);
 assert.ok(GROUND_LIFT.pad>GROUND_LIFT.paving&&GROUND_LIFT.pad<=.085,'the pad under a roof: between the paving that covers some of them and its own 8.5 cm');
 assert.ok(RACK_BIKE_LIFT>=.025&&RACK_BIKE_LIFT<=.03,'a rack bicycle\'s tyres reach 2.5 to 2.8 cm under its origin (its tyre\'s own thickness)');
});

test('every loose piece without a height of its own is lifted; a rack on ground the pack does not know is taken to be on paving; bicycles by their tyres too',()=>{
 const tidy=fs.readFileSync('src/main-furniture.js','utf8'),built=fs.readFileSync('src/mapped-furniture.js','utf8'),knock=fs.readFileSync('src/knockables.js','utf8');
 assert.match(tidy,/if\(it\.drop!=null\|\|it\.bare\|\|!LOOSE\.includes\(it\.k\)\)continue;const up=it\.rd\|\|onRoad\(it\.x,it\.z\)\?GROUND_LIFT\.road:walk\.at\(it\.x,it\.z\)\?GROUND_LIFT\.paving:pads\.at\(it\.x,it\.z\)\?GROUND_LIFT\.pad:it\.k==='bike-rack'\?GROUND_LIFT\.paving:0;if\(up\)\{it\.drop=up;n\+\+;\}/);
 assert.match(built,/\(it\.drop\|\|0\)\+RACK_BIKE_LIFT\]\);\}\}\);/,'a bicycle stands its rack\'s height and its tyres\' depth over the field');
 assert.match(knock,/groundAt\(b\.x,b\.z\)\+\(b\.home\.drop&&Math\.abs\(b\.x-b\.home\.x\)\+Math\.abs\(b\.z-b\.home\.z\)<1\?b\.home\.drop:0\)/,'where it stands, a knockable is drawn that far over the field');
 assert.ok(LOOSE.includes('bike-rack')&&LOOSE.includes('bin')&&LOOSE.includes('bench'));
 // the station's own racks in the beds keep the bed's height (station.js BED_FLOOR): a height of its own is not overwritten
 const main=fs.readFileSync('src/main.js','utf8');assert.match(main,/inBeds\(own,x,z\)\?\{drop:BED_FLOOR\}:\{\}/);assert.ok(main.indexOf('inBeds(own,x,z)')<main.indexOf('tidyFurniture(mapped,city,data,sea)'),'and they are in the list before the tidy step lifts the rest');
});
