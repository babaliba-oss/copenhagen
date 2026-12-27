// Volumes the city's 3D model lacks, added as parts of their own (model-parts.json, src/model-parts.js).
// The hotel on Torvegade stood as its tall block 11 to 15 m back from the street, with a dark slope of 1,290 m² from its roof
// down to the pavement (the robot helper's pictures of 26 Dec 2026; a street view of Oct 2024: the wall upright at the pavement).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import zlib from 'node:zlib';
import {ADDED,grownRing,addedCount,addedVertices,markAddedParts,addModelParts} from '../src/model-parts.js';
import {seenColours} from '../src/main-parts.js';
import {estimatedFacade,estimateFacades} from '../src/facade-data.js';
import {analyseBuilding} from '../src/building-detail.js';
const root='public/cities/copenhagen',J=f=>JSON.parse(fs.readFileSync(`${root}/${f}`,'utf8'));
const tris=v=>{const out=[];for(let i=0;i+14<v.length;i+=15)out.push([0,1,2].map(k=>[v[i+k*5],v[i+k*5+1],v[i+k*5+2]]));return out;};
const normal=([a,b,c])=>{const u=b.map((q,k)=>q-a[k]),w=c.map((q,k)=>q-a[k]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],L=Math.hypot(...n),l=L||1;return [n[0]/l,n[1]/l,n[2]/l,L/2];}; // -> the unit normal and the area

test('a box on a ring: walls from the highest ground, a base under them down to the ground, a flat roof, all wound outward',()=>{
 const spec={ring:[[0,0],[20,0],[20,10],[0,10]],top:12,open:[2]},ground=(x,z)=>-x/10; // the street falls 2 m along the house
 const g=grownRing(spec.ring,.5);assert.deepEqual(g.map(p=>p.map(v=>+v.toFixed(2))),[[-.5,-.5],[20.5,-.5],[20.5,10.5],[-.5,10.5]]);assert.deepEqual(grownRing(spec.ring.slice().reverse(),.5).map(p=>p.map(v=>+v.toFixed(2))),g.slice().reverse(),'either way round');
 const v=addedVertices(spec,ground),T=tris(v);assert.equal(v.length,addedCount(spec)*5);assert.equal(addedCount(spec),(3*4+2)*3,'three walls of two triangles with a base of two each, the roof a fan; the open edge has none');
 const level=Math.max(...grownRing(spec.ring).map(p=>ground(p[0],p[1])-ADDED.foot)),walls=T.filter(t=>Math.abs(normal(t)[1])<.01&&normal(t)[3]>.01),roof=T.filter(t=>normal(t)[1]>.99);
 assert.equal(roof.length,2);assert.ok(roof.every(t=>t.every(p=>p[1]===12)));
 const main=walls.filter(t=>Math.max(...t.map(p=>p[1]))===12),base=walls.filter(t=>Math.max(...t.map(p=>p[1]))<12);
 assert.equal(main.length,6);assert.ok(main.every(t=>Math.abs(Math.min(...t.map(p=>p[1]))-level)<1e-6),'the walls stand level, from the ground at the highest corner');
 assert.ok(base.length>=3&&base.every(t=>Math.max(...t.map(p=>p[1]))<=level+1e-6),'the base ends where the wall begins');assert.ok(Math.abs(Math.min(...base.flat().map(p=>p[1]))-(ground(20+ADDED.grow+ADDED.base,0)-ADDED.foot))<.05,'and reaches under the ground at the low end');
 assert.ok(ADDED.base>.15,'proud of the wall by more than the 15 cm within which the fronts take two wall pieces for one face');
 for(const t of walls){const n=normal(t),c=[(t[0][0]+t[1][0]+t[2][0])/3-10,(t[0][2]+t[1][2]+t[2][2])/3-5];assert.ok(n[0]*c[0]+n[2]*c[1]>0,'a wall faces out');}
 assert.ok(!walls.some(t=>t.every(p=>p[2]>10)),'no wall on the open edge, where the box stands against its house');
});

test('Copenhagen: the hotel on Torvegade has its street wing; the model\'s slope is flat again; the wing takes its house\'s colours and front',()=>{
 const file=J('model-parts.json'),index=J('buildings3d-index.json'),spec=file.parts.find(p=>p.id==='gtc-torvegade-wing');assert.ok(spec&&/street view/.test(spec.seen)&&spec.what.length>20);
 for(const p of file.parts){assert.ok(p.ring.length>=3&&p.top>p.street&&/street view|photograph|Daniel/.test(p.seen||''),p.id+' says what was seen and where');}
 const parts=index.tiles.flatMap(t=>t.parts);seenColours(parts,J('house-colours.json'));
 const t=index.tiles.find(t=>t.file===spec.tile),hotel=t.parts.find(p=>p.id===spec.of),before=t.parts.length,end=t.parts.reduce((m,p)=>Math.max(m,p.start+p.count),0);
 assert.equal(markAddedParts(index.tiles,file),file.parts.length);assert.equal(markAddedParts(index.tiles,file),0,'once');assert.equal(t.parts.length,before+1);
 const wing=t.parts.at(-1);assert.equal(wing.id,spec.id);assert.equal(wing.start,end,'behind the tile\'s own vertices');assert.equal(wing.count,addedCount(spec));assert.equal(wing.frontOf,hotel.id);assert.deepEqual(wing.color,hotel.color);assert.equal(wing.abs,1);
 assert.ok(Math.max(...hotel.color)-Math.min(...hotel.color)<.06&&hotel.color[0]>.6,'the hotel is pale grey stone, as seen');assert.ok(hotel.groundGlass&&hotel.noBalconies&&wing.groundGlass&&wing.noBalconies);
 estimateFacades(index,{era:null});assert.equal(wing.facade.ground.type,'glass');assert.equal(hotel.facade.ground.type,'glass');assert.equal(wing.facade.balconies,false);
 assert.deepEqual([wing.facade.windows,wing.facade.door],[hotel.facade.windows,hotel.facade.door],'the front its house got');
 assert.notEqual(estimatedFacade({...wing,frontOf:undefined,facade:undefined}).door+JSON.stringify(estimatedFacade({...wing,frontOf:undefined}).windows),'','(a part of another name would be guessed apart)');
 let b=fs.readFileSync(`${root}/${t.file}`);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const a0=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4));
 assert.equal(a0.length,end*5,'the tile ends with its last part');const ground=(x,z)=>-1.43-(x-743.7)/62.5*2.14,a=addModelParts(a0,t,ground);assert.equal(a.length,(end+wing.count)*5);assert.equal(addModelParts(a0,{parts:[]},ground),a0,'a tile with nothing added is handed back as it is');
 for(let i=0;i<hotel.start*5;i++)if(a[i]!==a0[i])assert.fail('the tile\'s other parts are untouched');
 // the two triangles of the slope: their corner at the roof is down at the footprint's level
 const slope=arr=>{let m=0;for(let v=hotel.start;v+2<hotel.start+hotel.count;v+=3){const tr=[0,1,2].map(k=>[arr[(v+k)*5],arr[(v+k)*5+1],arr[(v+k)*5+2]]),n=normal(tr);if(Math.abs(n[1])>.2&&Math.abs(n[1])<.9&&n[3]>100)m+=n[3];}return m;};
 assert.ok(slope(a0)>1250,'the model: a face of 1,290 m2 sloping from the roof to the street');assert.equal(slope(a),0,'flat again');
 for(const [k] of spec.lower)for(let j=0;j<3;j++)assert.ok(a[(hotel.start+k*3+j)*5+1]<.3,'the corner of triangle '+k+' is down at the footprint');
 // the wing as the fronts see it: a street wall 90 m long, level, floor to roof, and a base under it
 const an=analyseBuilding(a,wing,null),long=an.faces.filter(f=>f.s1-f.s0>80).sort((p,q)=>q.y1-p.y1);assert.equal(long.length,2);
 assert.ok(Math.abs(long[0].y1-23.9)<.01&&long[0].y1-long[0].y0>24,'the wall');assert.ok(long[1].y1<=long[0].y0+.01&&long[1].y1-long[1].y0>1.5,'the base under it, where the street has fallen 2 m');
 assert.ok(!an.roof.some(t=>Math.abs(t.n.y)<.9),'a flat roof');
});

test('the game adds the volumes before the fronts are guessed and when the tile loads',()=>{
 const mp=fs.readFileSync('src/main-parts.js','utf8'),main=fs.readFileSync('src/main.js','utf8'),fd=fs.readFileSync('src/facade-data.js','utf8');
 assert.ok(mp.indexOf("seenColours(roofIndex.tiles.flatMap(t=>t.parts),await json(dataUrl('house-colours.json'))")<mp.indexOf("markAddedParts(roofIndex.tiles,await json(dataUrl('model-parts.json'))"),'after the seen colours: the volume takes its house\'s');
 assert.ok(mp.indexOf("markAddedParts(roofIndex.tiles")<mp.indexOf('campusPalette(roofIndex.tiles.flatMap'));
 assert.match(main,/const a=addModelParts\(sources\[0\]\.value,t,groundAt\);/);assert.ok(main.indexOf('prepareParts(city,roofIndex')<main.indexOf('estimateFacades(roofIndex'));
 assert.match(fd,/String\(p\.frontOf\|\|p\.id\)/);
});
