// Volumes the city's 3D model lacks, added as parts of their own (model-parts.json, src/model-parts.js).
// The hotel on Torvegade stood as its tall block 11 to 15 m back from the street, with a dark slope of 1,290 m² from its roof
// down to the pavement (the robot helper's pictures of 26 Dec 2026; a street view of Oct 2024: the wall upright at the pavement).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import zlib from 'node:zlib';
import {ADDED,grownRing,addedCount,addedVertices,markAddedParts,addModelParts,inPiece,pieceCount,gatherPiece} from '../src/model-parts.js';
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
 assert.equal(markAddedParts(index.tiles,file),file.parts.length+file.pieces.length);assert.equal(markAddedParts(index.tiles,file),0,'once');assert.equal(t.parts.length,before+1);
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

// A piece of a part as a part of its own (model-parts.json `pieces`). The old garden wall on Larslejsstræde (red-brown brick
// under a pantile coping, a street view of Oct 2024) stood as a tan block with a door and windows: a piece of kk--355--80, a
// part 26 m high that holds the loose pieces of its block, 230 m of it (the robot helper's picture of 27 Dec 2026).
test('a piece of a part: its triangles go behind the part\'s others, in order; nothing else in the tile moves; twice is once',()=>{
 const tri=(x,z,y)=>[[x,0,z],[x+1,0,z],[x,y,z]].flatMap(p=>[...p,0,0]); // a triangle by its corner and its top
 const a=new Float32Array([...tri(50,50,1),...tri(0,0,2),...tri(5,5,2),...tri(20,0,2),...tri(6,6,9),...tri(7,7,3),...tri(90,90,1)]),was=a.slice(),spec={box:[4,4,10,10],under:4};
 assert.deepEqual([0,3,6,9,12,15,18].map(v=>inPiece(a,v,spec)),[false,false,true,false,false,true,false],'in the box and not over the height: the tall one at (6,6) is another thing');
 assert.equal(pieceCount(a,3,15,spec),6);assert.equal(gatherPiece(a,3,15,spec),6);
 const at=v=>[a[v*5],a[v*5+2],a[(v+2)*5+1]];assert.deepEqual([3,6,9,12,15].map(at),[[0,0,2],[20,0,2],[6,6,9],[5,5,2],[7,7,3]],'the others first, in their order, then the piece in its order');
 assert.deepEqual([...a.subarray(0,15)],[...was.subarray(0,15)]);assert.deepEqual([...a.subarray(90)],[...was.subarray(90)],'outside the part nothing moved');
 const once=a.slice();assert.equal(gatherPiece(a,3,15,spec),6);assert.deepEqual([...a],[...once]);assert.equal(gatherPiece(a,3,15,{box:[200,200,201,201]}),0);
 // the parts' table: the piece is a part at the end of its part, which gets shorter and keeps its start
 const tiles=[{file:'t',parts:[{id:'first',start:0,count:3},{id:'block',abs:1,start:3,count:15,height:26,color:[.7,.7,.6],roofColor:[.6,.3,.2],year:1965,bbox:[0,0,20,10]},{id:'last',start:18,count:3}]}];
 const file={pieces:[{id:'wall',tile:'t',of:'block',start:3,box:[4,4,10,10],under:4,count:6,bbox:[5,5,8,7],height:3,wall:'#8c5642',windows:false}]};
 assert.equal(markAddedParts(tiles,file),1);assert.equal(markAddedParts(tiles,file),0);const [,block,,wall]=tiles[0].parts;
 assert.deepEqual([block.start,block.count,wall.start,wall.count],[3,9,12,6]);assert.deepEqual(wall.color,[.549,.337,.259]);assert.deepEqual(wall.roofColor,[.6,.3,.2]);assert.equal(wall.blank,true);assert.equal(wall.height,3);assert.equal(wall.pieceOf,'block');assert.equal(wall.year,1965);
 const b=was.slice();assert.equal(addModelParts(b,tiles[0]),b,'in place: no vertex is added');assert.deepEqual([...b],[...once]);
 for(const bad of [{count:7},{count:15},{start:4},{of:'none'},{bbox:null}]){const t2=[{file:'t',parts:[{id:'block',start:3,count:15}]}];assert.equal(markAddedParts(t2,{pieces:[{...file.pieces[0],...bad}]}),0,JSON.stringify(bad));assert.equal(t2[0].parts[0].count,15);}
});
test('Copenhagen: every piece in the file is what its tile holds; the garden wall on Larslejsstræde is a brick wall with nothing in it',()=>{
 const file=J('model-parts.json'),index=J('buildings3d-index.json'),sunk=J('model-sunk.json');assert.ok(file.pieces.length>=1);
 const gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4));};
 const ids=new Set(index.tiles.flatMap(t=>t.parts.map(p=>p.id)));
 for(const s of file.pieces){const t=index.tiles.find(t=>t.file===s.tile),of=t.parts.find(p=>p.id===s.of&&p.start===s.start);assert.ok(of,s.id+': its part');assert.ok(!ids.has(s.id),'an id of its own');assert.ok(s.what?.length>20&&/street view|photograph|Daniel/.test(s.seen||''),s.id+' says what was seen and where');
  const a=gz(`${root}/${s.tile}`);assert.equal(pieceCount(a,of.start,of.count,s),s.count,s.id+': the count in the file is the tile\'s');assert.ok(s.count%3===0&&s.count<of.count);
  let bb=[1e9,1e9,-1e9,-1e9];for(let v=of.start;v+2<of.start+of.count;v+=3)if(inPiece(a,v,s))for(let j=0;j<3;j++){const x=a[(v+j)*5],z=a[(v+j)*5+2];bb=[Math.min(bb[0],x),Math.min(bb[1],z),Math.max(bb[2],x),Math.max(bb[3],z)];}
  s.bbox.forEach((v,i)=>assert.ok(Math.abs(v-bb[i])<.02,s.id+': its box'));
  assert.ok(!(sunk.files?.[s.tile]||[]).length,'no sunk vertex runs in a tile whose vertices are moved (model-sunk.json counts them as the tile has them)');
  assert.ok(!file.parts.some(p=>p.tile===s.tile&&p.of===s.of&&p.lower),'nor a `lower` of the same part');}
 markAddedParts(index.tiles,file);const t=index.tiles.find(t=>t.file==='buildings3d/339.pack'),wall=t.parts.find(p=>p.id==='gtc-larslejsstraede-wall'),of=t.parts.find(p=>p.id==='kk--355--80');
 assert.equal(of.start,9348);assert.equal(of.count+wall.count,1548);assert.equal(wall.start,of.start+of.count);assert.ok(wall.color[0]>wall.color[1]+.15&&wall.color[0]>.5,'red-brown brick');assert.equal(wall.blank,true);
 estimateFacades(index,{era:null});assert.equal(wall.facade.blank,true);assert.equal(wall.facade.material,'brick');assert.equal(wall.facade.ground,null);assert.ok(of.facade&&!of.facade.blank,'the rest of the part keeps its guessed front');
 const a=gz(`${root}/${t.file}`),was=a.slice();assert.equal(addModelParts(a,t),a);let low=0;for(let v=wall.start;v<wall.start+wall.count;v++){assert.ok(a[v*5+1]<=7.5&&a[v*5]>=-414.5&&a[v*5]<=-395);low++;}assert.equal(low,57);
 const key=(arr,v)=>[...arr.subarray(v*5,v*5+15)].join(','),A=[],B=[];for(let v=9348;v<9348+1548;v+=3){A.push(key(was,v));B.push(key(a,v));}assert.deepEqual(A.sort(),B.sort(),'the part\'s triangles are all there, each whole');
 for(let i=0;i<9348*5;i++)if(a[i]!==was[i])assert.fail('a vertex before the part moved');for(let i=(9348+1548)*5;i<a.length;i++)if(a[i]!==was[i])assert.fail('a vertex behind the part moved');
});
