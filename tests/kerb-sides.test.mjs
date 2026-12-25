import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import zlib from 'node:zlib';
import {kerbSides,kind,SIDES} from '../scripts/kerb-sides.mjs';
import {joinKerbPoints,unpackRow} from '../src/kerb-join.js';
import {expandCity} from '../src/city-pack.js';

const ROAD=[.068,.28,.30,.29],PAVE=[.05,.75,.74,.70],SETTS=[.072,.40,.39,.36],TRACK=[.05195,.28,.30,.29];
const quad=(x0,z0,x1,z1,c)=>[x0,c[0],z0,c[1],c[2],c[3],x1,c[0],z0,c[1],c[2],c[3],x1,c[0],z1,c[1],c[2],c[3], x0,c[0],z0,c[1],c[2],c[3],x1,c[0],z1,c[1],c[2],c[3],x0,c[0],z1,c[1],c[2],c[3]];
const world=tris=>{const tiles=new Map([['0_0',new Float32Array(tris.flat())]]);return {get:k=>tiles.get(k)||null,set:(k,a)=>tiles.set(k,a),tiles};};
const top=(a,x,z)=>{let best=null,by=-1;for(let i=0;i<a.length;i+=18){const ax=a[i],az=a[i+2],bx=a[i+6],bz=a[i+8],cx=a[i+12],cz=a[i+14],d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-12)continue;const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d;if(u<-1e-9||v<-1e-9||u+v>1+1e-9||a[i+1]<=by)continue;by=a[i+1];best=kind(a[i+1],a[i+3]);}return best;};

test('what a ground triangle is, by its height and colour',()=>{
 assert.equal(kind(.068,.28),'road');assert.equal(kind(.072,.40),'stone');assert.equal(kind(.068,.40),'stone','setts at the road\'s height');assert.equal(kind(.05195,.28),'track');assert.equal(kind(.05,.75),'paving');assert.equal(kind(.085,.75),'paving');
 assert.equal(kind(.0709,.6),null,'an island');assert.equal(kind(.02,.4),null,'a lawn');assert.equal(kind(.095,1),null,'paint');
});

test('along a piece laid between two kerb rows the ground agrees with it on both sides',()=>{
 // a street along x: road for z under 20, paving above; the rows lie on z = 20 from x 100 to 110 and from 113 to 125.
 // Between them the old edge steps: paving juts 0.8 m into the road, and next to it asphalt 0.6 m into the paving.
 const w=world([quad(90,0,130,19.2,ROAD),quad(90,19.2,110,20,ROAD),quad(111.5,19.2,130,20,ROAD),quad(110,19.2,111.5,20,PAVE),quad(90,20,130,40,PAVE),quad(111.5,20,113,20.6,ROAD),quad(100,5,120,15,PAVE)]); // the last: slabs under the carriageway, out of sight (the ground lies in layers)
 assert.equal(top(w.get('0_0'),110.7,19.6),'paving');assert.equal(top(w.get('0_0'),112.2,20.3),'road');
 const r=kerbSides(w.get,w.set,[[[110,20],[113,20]]]);assert.equal(r.done,1);assert.ok(r.tris>0);
 const a=w.get('0_0');assert.equal(top(a,110.7,19.6),'road','paving on the road\'s side of the line is road');assert.equal(top(a,112.2,20.3),'paving','asphalt behind the line is paving');
 assert.equal(top(a,105,19.6),'road');assert.equal(top(a,105,20.4),'paving');assert.equal(top(a,111,10),'road');assert.equal(top(a,111,30),'paving','no further than the band');
 assert.equal(kerbSides(w.get,w.set,[[[110,20],[113,20]]]).tris,0,'run again: nothing left to do');
 {const b=world([quad(90,0,130,20,ROAD),quad(90,20,130,40,PAVE),quad(108,18.5,115,20,PAVE)]);assert.equal(kerbSides(b.get,b.set,[[[110,20],[113,20]]]).tris,0,'slabs under the carriageway are not seen and not turned');}
});

test('the road\'s side may be a cycle track; setts, islands and lawns are never turned; unclear sides are left alone',()=>{
 const t=world([quad(90,0,130,19.2,TRACK),quad(90,19.2,110,20,TRACK),quad(111.5,19.2,130,20,TRACK),quad(90,20,130,40,PAVE),quad(110,19.2,111.5,20,[.085,.75,.74,.70])]); // pavement lies over a trackkerbSides(t.get,t.set,[[[110,20],[113,20]]]);assert.equal(top(t.get('0_0'),110.7,19.6),'track','the paving that jutted into the track is track');
 const s=world([quad(90,0,130,20,ROAD),quad(90,20,130,40,PAVE),quad(110,19.2,111.5,20,SETTS),quad(111.5,19.2,113,20,[.0709,.58,.55,.49]),quad(110,20,113,20.6,[.09,.3,.5,.2])]);const rs=kerbSides(s.get,s.set,[[[110,20],[113,20]]]);
 assert.equal(rs.tris,0,'a strip of setts, an island and a lawn at the line stay');
 const u=world([quad(90,0,130,40,ROAD)]);const ru=kerbSides(u.get,u.set,[[[110,20],[113,20]]]);assert.equal(ru.done,0);assert.equal(ru.skipped,1,'road on both sides: which is the road\'s side?');
 const short=world([quad(90,0,130,20,ROAD),quad(90,20,130,40,PAVE)]);assert.equal(kerbSides(short.get,short.set,[[[110,20],[110.3,20]]]).done,0,'a piece under '+SIDES.least+' m is not worth it');
});

test('Copenhagen: the ground agrees with the pieces the game lays (run again: nothing to do)',()=>{
 const root='public/cities/copenhagen',gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;},cache=new Map();
 const get=k=>{if(!cache.has(k)){const f=`${root}/surfaces/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);};
 const pieces=(JSON.parse(fs.readFileSync(root+'/kerb-joins.json','utf8')).add||[]).map(unpackRow),r=kerbSides(get,(k,a)=>cache.set(k,a),pieces); // no pieces while the joins are off (tests/kerb-join.test.mjs)
 assert.ok(r.m2<25,`${r.tris} triangles, ${r.m2.toFixed(1)} m2 would still be turned`);
});
