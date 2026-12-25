import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {estimatedFacade,estimateFacades,storeyBands} from '../src/facade-data.js';
import {createFacade,buildingLevels,faceBands,FaceFrame,LEVELS} from '../src/facade-renderer.js';
import {analyseBuilding} from '../src/building-detail.js';

// A front the game makes up divided each wall's own height into the building's storeys. Measured over every eighth such
// front of Copenhagen (2026-12-25): on two in three, walls making up 15% and more of the front had other storey heights or
// another foot than the widest wall, so the rows of windows stepped where two walls meet; and a wall standing on a lower
// roof began with a ground floor of its own.
const tri=(v,...p)=>{for(const q of p)v.push(q[0],q[1],q[2],0,0);},at=b=>b.map(x=>[x.index,+x.y0.toFixed(2),+x.y1.toFixed(2)]);
// a wall along x at z, or along z at x, from y0 to y1; gable: a triangle on top up to that height
const wallX=(v,z,x0,x1,y0,y1,gable=0)=>{tri(v,[x0,y0,z],[x1,y0,z],[x1,y1,z]);tri(v,[x0,y0,z],[x1,y1,z],[x0,y1,z]);if(gable)tri(v,[x0,y1,z],[x1,y1,z],[(x0+x1)/2,gable,z]);};
const wallZ=(v,x,z0,z1,y0,y1,gable=0)=>{tri(v,[x,y0,z0],[x,y0,z1],[x,y1,z1]);tri(v,[x,y0,z0],[x,y1,z1],[x,y1,z0]);if(gable)tri(v,[x,y1,z0],[x,y1,z1],[x,gable,(z0+z1)/2]);};
function building(walls,more={}){
 const v=[];for(const w of walls)(w.along==='x'?wallX:wallZ)(v,w.at,w.from,w.to,w.y0,w.y1,w.gable||0);
 const p={id:'kk-levels',bbox:[0,0,40,40],height:17,start:0,count:v.length/5,texture:null,color:[.8,.78,.7],roofColor:[.5,.2,.15],...more};p.facade=estimatedFacade(p);
 const faces=analyseBuilding(new Float32Array(v),p,null).faces,frames=faces.map(f=>new FaceFrame(f));
 const of=w=>frames.find(F=>Math.abs((F.s1-F.s0)-Math.abs(w.to-w.from))<.05&&Math.abs(F.y0-w.y0)<.05&&Math.abs(F.y1-(w.gable||w.y1))<.05);
 return {faces,spec:p.facade,of};
}
const main={along:'x',at:0,from:0,to:30,y0:0,y1:17},lower={along:'z',at:30,from:0,to:14,y0:0,y1:16.5},gable={along:'x',at:14,from:20,to:30,y0:0,y1:17,gable:21.5},
 onRoof={along:'z',at:20,from:14,to:24,y0:9,y1:17},wing={along:'x',at:24,from:0,to:20,y0:0,y1:7.2},back={along:'z',at:0,from:0,to:24,y0:0,y1:17};

test('the building has one set of floors: a wall half a metre lower, a gable end and a lower wing carry their windows at the same heights as the wall beside them',()=>{
 const {faces,spec,of}=building([main,lower,gable,onRoof,wing,back]),L=buildingLevels(faces,spec);
 assert.ok(spec.estimated&&spec.storeys>=4,String(spec.storeys));assert.ok(L&&Math.abs(L.foot)<.01&&Math.abs(L.top-17)<.01,JSON.stringify(L&&[L.foot,L.top]));
 const n=L.bands.length,bandsOf=w=>faceBands(L,spec,of(w));
 const m=bandsOf(main);assert.deepEqual(at(m),at(storeyBands(spec,17)),'the widest wall: as it always was');
 // half a metre lower: before, every storey 0.12 m and more lower than next door, 0.5 m at the top
 const old=storeyBands(spec,16.5);assert.ok(Math.abs(old.at(-1).y1-m.at(-1).y1)>.3);
 assert.deepEqual(at(bandsOf(lower)),at(m),'the same floors, the top one ending '+(m.at(-1).y1-16.5).toFixed(2)+' m over the wall (its windows sit below)');
 assert.ok(m.at(-1).y1-16.5<=LEVELS.over);
 // the gable end: the same floors, and one more of the same height up in the gable where a whole one fits
 const g=bandsOf(gable);assert.deepEqual(at(g.slice(0,n)),at(m));assert.equal(g.length,n+1);assert.ok(Math.abs((g[n].y1-g[n].y0)-L.step)<.01&&g[n].index===n&&g[n].y1<=21.5-.3);
 // the lower wing: its ground floor and the floors that end under its top
 const w=bandsOf(wing);assert.deepEqual(at(w),at(m.slice(0,2)),'the first floor ends '+(m[1].y1-7.2).toFixed(2)+' m over the wing\'s wall: its windows stand in the middle of the floor, under the edge');assert.ok(m[2].y1-7.2>3);
});

test('a wall standing on a roof has the building\'s upper floors and no ground floor of its own',()=>{
 const {faces,spec,of}=building([main,lower,gable,onRoof,wing,back]),L=buildingLevels(faces,spec),F=of(onRoof),b=faceBands(L,spec,F),m=faceBands(L,spec,of(main));
 const before=storeyBands(spec,8);assert.equal(before[0].index,0,'before: a ground floor 9 m up, with the shop fronts or the street door of the front');
 assert.ok(b.length>=1&&b.every(x=>x.index>=1),JSON.stringify(b));
 for(const x of b){const same=m.find(y=>y.index===x.index);assert.ok(same&&Math.abs(same.y0-x.y0)<.01&&x.y0>=9-.3&&x.y1<=17+LEVELS.over,JSON.stringify(x));}
 assert.deepEqual(b.map(x=>x.index),m.filter(y=>y.y0>=9-.3).map(y=>y.index));
 // and the front as a whole is drawn: fewer doors, no fewer windows than walls allow
 const drawn=createFacade(faces,spec);assert.ok(drawn.windows>20&&drawn.triangles>0,JSON.stringify([drawn.windows,drawn.triangles]));
});

test('a set-back top floor: the strips of wall above the set-back do not set the building\'s height, and carry an attic floor; a wall in one piece has the same floors and its attic above them',()=>{
 // the brick block at -341,1011: walls to 14.1 m, its top floor set back 0.2 to 5 m as strips of wall from 14.1 to 16.7 m, and a
 // few walls in one piece to 16.3 m. With the strips counted in, the floors came out 3.6 m high and the lower walls had
 // 2.3 m left over with no top row.
 const a={along:'x',at:0,from:0,to:30,y0:0,y1:14},a2={along:'x',at:.25,from:0,to:30,y0:14,y1:16.6},b={along:'z',at:30,from:0,to:24,y0:0,y1:14},b2={along:'z',at:29.7,from:0,to:24,y0:14,y1:16.6},
  c={along:'x',at:24,from:0,to:30,y0:0,y1:14},c2={along:'x',at:23.6,from:0,to:30,y0:14,y1:16.6},whole={along:'z',at:0,from:0,to:24,y0:0,y1:16.4};
 const {faces,spec,of}=building([a,a2,b,b2,c,c2,whole]),L=buildingLevels(faces,spec),n=L.bands.length;
 assert.ok(Math.abs(L.top-14)<.01,'the walls standing on the ground end at 14 m: '+L.top.toFixed(2));
 const low=faceBands(L,spec,of(a));assert.equal(low.length,n);assert.ok(low.at(-1).y1<=14&&low.at(-1).y1>12.9,JSON.stringify(at(low)));
 assert.deepEqual(at(faceBands(L,spec,of(b))),at(low));assert.deepEqual(at(faceBands(L,spec,of(c))),at(low));
 for(const strip of [a2,b2,c2]){const s=faceBands(L,spec,of(strip));assert.equal(s.length,1);assert.ok(s[0].index>=n-1&&Math.abs(s[0].y0-14)<.01&&s[0].y1<=16.6-.49&&s[0].y1-s[0].y0>=LEVELS.attic,JSON.stringify(at(s)));}
 const w=faceBands(L,spec,of(whole));assert.deepEqual(at(w.slice(0,n)),at(low));assert.equal(w.length,n+1);assert.ok(Math.abs(w[n].y0-low.at(-1).y1)<.01&&w[n].y1<16.4-.49&&w[n].y1-w[n].y0>=LEVELS.attic,JSON.stringify(at(w.slice(n))));
 // a wall that ends a metre over its last floor has no attic
 const {faces:f2,spec:s2,of:of2}=building([a,b,c,{...whole,y1:15}]),L2=buildingLevels(f2,s2);assert.equal(faceBands(L2,s2,of2({...whole,y1:15})).length,L2.bands.length);
});

test('uneven ground: a wall a little higher keeps the building\'s floors above its own ground floor; where that would squeeze the ground floor it keeps floors of its own; a measured front is laid out as before',()=>{
 const high={along:'z',at:30,from:0,to:14,y0:.5,y1:17},higher={along:'z',at:30,from:0,to:14,y0:1.6,y1:17};
 {const {faces,spec,of}=building([main,high,back]),L=buildingLevels(faces,spec),b=faceBands(L,spec,of(high)),m=faceBands(L,spec,of(main));
  assert.deepEqual(at(b.slice(0,1)),[[0,.5,+m[0].y1.toFixed(2)]]);assert.deepEqual(at(b.slice(1)),at(m.slice(1)));}
 {const {faces,spec,of}=building([main,higher,back]),L=buildingLevels(faces,spec),F=of(higher),b=faceBands(L,spec,F),first=L.foot+L.bands[0].y1;
  assert.ok(first-1.6<LEVELS.least,'the building\'s first floor would leave '+(first-1.6).toFixed(2)+' m for this wall\'s ground floor');
  assert.deepEqual(at(b),at(storeyBands(spec,17-1.6).map(x=>({...x,y0:x.y0+1.6,y1:x.y1+1.6}))),'floors of its own');}
 {const {faces,spec}=building([main,lower,back]);assert.equal(buildingLevels(faces,{...spec,estimated:false}),null);assert.equal(buildingLevels(faces,{...spec,storeys:1}),null);
  assert.equal(buildingLevels(faces.slice(0,1),spec),null,'one wall: its height is the building\'s');
  const F=new FaceFrame(faces[0]);assert.deepEqual(at(faceBands(null,spec,F)),at(storeyBands(spec,F.y1-F.y0).map(x=>({...x,y0:x.y0+F.y0,y1:x.y1+F.y0}))));}
});

test('Copenhagen: on the fronts the game makes up, the rows line up from wall to wall',()=>{
 const dir='public/cities/copenhagen/',index=JSON.parse(readFileSync(dir+'buildings3d-index.json','utf8'));estimateFacades(index,{era:null});
 let k=0,fronts=0,walls=0,same=0,own=0,roof=0,stepped=0;
 for(const t of index.tiles){let array=null;for(const p of t.parts){if(!p.facade?.estimated||p.facade.small||p.facade.storeys<2||k++%40)continue;
  if(!array){let b=readFileSync(dir+t.file);if(b[0]===31&&b[1]===139)b=gunzipSync(b);array=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4));}
  const faces=analyseBuilding(array,p,null).faces,L=buildingLevels(faces,p.facade);if(!L)continue;fronts++;
  for(const f of faces){if(Math.abs(f.normal.y)>.12)continue;const F=new FaceFrame(f);if(F.s1-F.s0<2.5||F.y1-F.y0<2.4)continue;walls++;const b=faceBands(L,p.facade,F);
   const before=storeyBands(p.facade,F.y1-F.y0);if(before.length>1&&Math.abs((before[1].y1-before[1].y0)-L.step)>.25)stepped++;
   if(F.y0-L.foot>=LEVELS.roof){roof++;assert.ok(b.every(x=>x.index>=1),p.id);continue;}
   const up=b.filter(x=>x.index>=1);if(up.every(x=>Math.abs(((x.y0-L.foot-L.bands[0].y1)/L.step)%1)<.02||Math.abs(((x.y0-L.foot-L.bands[0].y1)/L.step)%1)>.98))same++;else own++;}}}
 assert.ok(fronts>250,String(fronts));assert.ok(stepped/walls>.15,`before: ${stepped} of ${walls} walls with storeys 0.25 m and more off the building's`);
 assert.ok(own/walls<.06,`${own} of ${walls} walls keep floors of their own (uneven ground)`);assert.ok(roof>0&&same/walls>.8,`${same} on the building's floors, ${roof} standing on a roof`);
});

test('a black building of our own time is stone and glass: bands of glazing, a glazed ground floor, nothing pale set on it',()=>{
 const part=(more)=>({id:'kk-osm-relation-1',bbox:[0,0,60,40],height:27,start:0,count:0,texture:null,color:[.133,.141,.149],roofColor:[.18,.19,.2],...more});
 const d=estimatedFacade(part({year:1999}));
 assert.deepEqual([d.material,d.windows.shape,d.ground.type,d.balconies,d.trim,d.estimated],['glass','ribbon','glass',false,null,true]);
 assert.ok(parseInt(d.windows.frame.slice(1,3),16)<60,'no pale frames: '+d.windows.frame);
 const old=estimatedFacade(part({year:1890})),grey=estimatedFacade(part({year:1999,color:[.5,.5,.5]})),then=estimatedFacade(part({year:1999}),{era:1760});
 assert.notEqual(old.material,'glass','a tarred warehouse of 1890 is not one');assert.notEqual(grey.material,'glass');assert.notEqual(then.material,'glass');
 const index=JSON.parse(readFileSync('public/cities/copenhagen/buildings3d-index.json','utf8'));estimateFacades(index,{era:null});
 const black=index.tiles.flatMap(t=>t.parts).filter(p=>p.facade?.estimated&&p.facade.material==='glass'&&Math.max(...p.color)<.25);
 assert.deepEqual(black.map(p=>p.name),['Den Sorte Diamant']);
});
