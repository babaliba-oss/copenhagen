// Houses in the wall colour they were seen in (house-colours.json, src/main-parts.js seenColours).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import zlib from 'node:zlib';
import {seenColours} from '../src/main-parts.js';
import {estimatedFacade,estimateFacades} from '../src/facade-data.js';
import {LEAN,leanWall,partFoot,shellColourAttribute} from '../src/shell-colors.js';
import {analyseBuilding,createModelledBuilding,LEAN_FRONT} from '../src/building-detail.js';
const root='public/cities/copenhagen';

test('a part named in the file takes the wall colour seen; the rest, a doubled copy and a bad colour stay',()=>{
 const parts=[{id:'a',color:[1,1,1],roofColor:[.5,.5,.5]},{id:'b',color:[.2,.2,.2]},{id:'c',color:[.3,.3,.3],duplicate:true},{id:'d',color:[.4,.4,.4]}];
 const n=seenColours(parts,{houses:{a:{wall:'#ff8000'},c:{wall:'#000000'},d:{wall:'red'},e:{wall:'#ffffff'}}});
 assert.equal(n,1);assert.deepEqual(parts[0].color,[1,.502,0]);assert.deepEqual(parts[0].roofColor,[.5,.5,.5]);assert.deepEqual(parts[1].color,[.2,.2,.2]);assert.deepEqual(parts[2].color,[.3,.3,.3]);assert.deepEqual(parts[3].color,[.4,.4,.4]);
 assert.equal(seenColours([{id:'a',color:[0,0,0]}],{houses:{a:{wall:'#102030',roof:'#405060'}}}),1);assert.equal(seenColours(parts,null),0);assert.equal(seenColours(null,{houses:{}}),0);
});

test('Copenhagen: every house in the file is a part of the model, says what was seen and where, and the game loads the file',()=>{
 const file=JSON.parse(fs.readFileSync(`${root}/house-colours.json`,'utf8')),index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),parts=index.tiles.flatMap(t=>t.parts),ids=new Set(parts.map(p=>p.id));
 const H=Object.entries(file.houses);assert.ok(H.length>=5);
 for(const [id,h] of H){assert.ok(ids.has(id),id+' is a part');assert.match(h.wall,/^#[0-9a-f]{6}$/);assert.ok(h.what?.length>10&&/street view|photograph|Daniel/.test(h.seen||''),id+' says what was seen and where');}
 const copy=parts.map(p=>({...p})),n=seenColours(copy,file);assert.equal(n,H.length);
 const red=copy.find(p=>p.id==='kk-osm-way-47119796').color;assert.ok(red[0]>red[1]+.2&&red[0]>red[2]+.2,'Nørre Voldgade 92 is red brick');
 const grey=copy.find(p=>p.id==='kk-osm-way-1272169176').color;assert.ok(Math.max(...grey)-Math.min(...grey)<.05,'the office house beside it is grey');
 const main=fs.readFileSync('src/main.js','utf8'),mp=fs.readFileSync('src/main-parts.js','utf8');
 assert.match(main,/'kerb-edges\.json','house-colours\.json','fences\.json','model-sunk\.json'\]\)\];/,'fetched with the city, at the end of the list');
 assert.ok(mp.indexOf("seenColours(roofIndex.tiles.flatMap(t=>t.parts),await json(dataUrl('house-colours.json'))")<mp.indexOf('campusPalette(roofIndex.tiles.flatMap'),'before the steps that copy a house\'s colour');
});

// The gardener's house at the Botanical Garden's Farimagsgade gate stood with shop windows on its ground floor (seen in the check picture of the
// gate, 26 Dec 2026): the fronts are guessed, and two houses of three storeys in three get shops.
test('a house seen to have no shop keeps windows on its ground floor',()=>{
 const file=JSON.parse(fs.readFileSync(`${root}/house-colours.json`,'utf8')),index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8'));
 const id='kk-osm-way-264570195',part={...index.tiles.flatMap(t=>t.parts).find(p=>p.id===id)};assert.equal(file.houses[id].ground,'windows');
 if(!part.color)part.color=[.5,.3,.3];assert.match(estimatedFacade(part).ground.type,/shops|glass/,'the guess for this house is a shop front');
 assert.equal(seenColours([part],file),1);assert.equal(part.noShops,true);assert.equal(estimatedFacade(part).ground.type,'solid','with what was seen: a wall with windows');
 const plain={id:'x',color:[.5,.5,.5]};assert.equal(seenColours([plain],{houses:{x:{ground:'windows'}}}),1,'the ground floor alone counts');assert.equal(plain.noShops,true);
 const other={id:'y',color:[.5,.5,.5]};seenColours([other],{houses:{y:{wall:'#102030'}}});assert.equal(other.noShops,undefined);
 const main=fs.readFileSync('src/main.js','utf8'),a=main.indexOf('await prepareParts('),b=main.indexOf('estimateFacades(roofIndex');assert.ok(a>0&&b>a,'the colours and what was seen are set before the fronts are guessed');
});

// The stage school's board-clad front on Kanonbådsvej leans back 22 degrees from the ground. The split by slope painted it as roof: a flat
// near-black face of 300 m² along the pavement (the robot helper's pictures of 26 Dec 2026; street views of Apr 2026).
test('a house seen to have leaning walls: a steep face standing on its foot is wall, a roof of the same tilt higher up and other houses stay',()=>{
 assert.ok(leanWall(.38,-2.8,4.3,-4.6)&&leanWall(-.5,0,3,0),'the school\'s face; either winding');assert.ok(!leanWall(.6,-2.8,4.3,-4.6),'too flat: a roof');assert.ok(!leanWall(.38,0,2.5,0),'too low a rise');assert.ok(!leanWall(.38,3,9,0),'starts above the foot: a roof on walls');assert.deepEqual(LEAN,{slope:.55,rise:3,foot:2.5});
 // a leaning face from the foot up (two triangles), a roof of the same tilt from 6 m up, an upright wall
 const tri=(...p)=>p.flatMap(([x,y,z])=>[x,y,z,0,0]),array=new Float32Array([...tri([0,0,0],[10,0,0],[10,6,2.5]),...tri([0,0,0],[10,6,2.5],[0,6,2.5]),...tri([0,6,2.5],[10,6,2.5],[10,12,5]),...tri([0,0,10],[10,0,10],[10,8,10])]);
 const part=more=>({id:'a',bbox:[0,0,10,10],height:12,start:0,count:12,texture:null,color:[1,0,0],roofColor:[0,0,1],...more}),cols=p=>{const a=shellColourAttribute(array,[p],0,12);return [0,3,6,9].map(v=>a.getX(v)>.5?'wall':'roof');};
 assert.equal(partFoot(array,part()),0);assert.deepEqual(cols(part()),['roof','roof','roof','wall'],'as before on any other house');assert.deepEqual(cols(part({leanWalls:true})),['wall','wall','roof','wall']);
});
test('Kanonbådsvej: the two schools\' walls lean and are weathered boards, the gunboat sheds opposite are black under red roofs',()=>{
 const file=JSON.parse(fs.readFileSync(`${root}/house-colours.json`,'utf8')),index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),parts=index.tiles.flatMap(t=>t.parts.map(p=>({...p,file:t.file})));
 const copy=parts.map(p=>({...p}));seenColours(copy,file);const by=id=>copy.find(p=>p.id===id);
 for(const id of ['kk-osm-way-29416139','kk-osm-way-104484751']){const p=by(id);assert.equal(file.houses[id].lean,true);assert.equal(p.leanWalls,true,id);assert.ok(Math.min(...p.color)>.35&&Math.max(...p.color)<.6,'grey-brown boards, not black');}
 assert.equal(copy.filter(p=>p.leanWalls).length,2,'only houses that were looked at');
 for(const id of ['kk-osm-way-28476594','kk-osm-way-28476579','kk-osm-way-28476565']){const p=by(id);assert.ok(Math.max(...p.color)<.2,id+' black boards');assert.ok(p.roofColor[0]>p.roofColor[1]+.15&&p.roofColor[0]>p.roofColor[2]+.15,id+' red tiles');assert.equal(p.noShops,true);const f=estimatedFacade(p);assert.notEqual(f.material,'glass','sheds of 1827, not a black glass house');assert.equal(f.ground.type,'solid');}
 // the stage school's street face: 300 m² that were roof-coloured are wall now
 const gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4));};
 const p=by('kk-osm-way-29416139'),a=gz(`${root}/${p.file}`),col=shellColourAttribute(a,[p],p.start,p.start+p.count);let turned=0;const foot=partFoot(a,p);
 const before=shellColourAttribute(a,[{...p,leanWalls:false}],p.start,p.start+p.count);
 for(let v=p.start;v+2<p.start+p.count;v+=3){const k=v-p.start;if(before.getX(k)===col.getX(k)&&before.getY(k)===col.getY(k)&&before.getZ(k)===col.getZ(k))continue;const i=v*5,P=[0,1,2].map(j=>[a[i+j*5],a[i+j*5+1],a[i+j*5+2]]),u=P[1].map((q,j)=>q-P[0][j]),w=P[2].map((q,j)=>q-P[0][j]);turned+=Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])/2;assert.ok(Math.min(...P.map(q=>q[1]))<=foot+LEAN.foot);}
 assert.ok(turned>280&&turned<340,`the leaning front, ${turned.toFixed(0)} m2`);
 // the detailed house: the leaning front is a face like any other wall's (not roof), with the boards' joints and a row of boxed-out windows over the street
 const plain={...p,leanWalls:false},an=analyseBuilding(a,p,null),was=analyseBuilding(a,plain,null),leaning=f=>f.lean>.2,m2=fs2=>fs2.filter(leaning).flatMap(f=>f.triangles).reduce((s,t)=>s+t.area,0);
 assert.equal(was.faces.filter(leaning).length,0);assert.ok(Math.abs(m2(an.faces)-turned)<5,`as a face: ${m2(an.faces).toFixed(0)} m2`);assert.equal(was.roof.length-an.roof.length,an.faces.filter(leaning).flatMap(f=>f.triangles).length,'taken from the roof\'s triangles');
 estimateFacades(index,{era:null});const count=q=>{const d=createModelledBuilding(a,{...q,facade:by(q.id)?.facade||index.tiles.flatMap(t=>t.parts).find(x=>x.id===q.id).facade},null,null,true),n=d.windows;d.meshes.forEach(mm=>{mm.geometry.dispose();});return n;};
 const withStreet={...p,street:-3.9},more=count(withStreet)-count({...withStreet,leanWalls:false});assert.ok(more>=5&&more<=12,`windows boxed out of the leaning front: ${more}`);
 assert.deepEqual(LEAN_FRONT,{board:.42,sill:.85,height:1.35,width:1.2,pitch:4.4,frame:.1});
});
