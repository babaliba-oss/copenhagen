// Houses in the wall colour they were seen in (house-colours.json, src/main-parts.js seenColours).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import zlib from 'node:zlib';
import {seenColours} from '../src/main-parts.js';
import {estimatedFacade,estimateFacades,blankFacade,applyFacadeHeights} from '../src/facade-data.js';
import {shellHeightAttribute} from '../src/shell-colors.js';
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
 for(const [id,h] of H){assert.ok(ids.has(id),id+' is a part');if(h.is)assert.ok(h.is==='none'||h.is==='shelter'&&Number.isFinite(h.yaw),id+': what it is (a shelter, and which way it is open; or nothing at all)');else assert.match(h.wall,/^#[0-9a-f]{6}$/);assert.ok(h.what?.length>10&&/street view|photograph|Daniel/.test(h.seen||''),id+' says what was seen and where');}
 const copy=parts.map(p=>({...p})),n=seenColours(copy,file);assert.equal(n,H.length);
 const red=copy.find(p=>p.id==='kk-osm-way-47119796').color;assert.ok(red[0]>red[1]+.2&&red[0]>red[2]+.2,'Nørre Voldgade 92 is red brick');
 const grey=copy.find(p=>p.id==='kk-osm-way-1272169176').color;assert.ok(Math.max(...grey)-Math.min(...grey)<.05,'the office house beside it is grey');
 const main=fs.readFileSync('src/main.js','utf8'),mp=fs.readFileSync('src/main-parts.js','utf8');
 assert.match(main,/'kerb-edges\.json','house-colours\.json','fences\.json','model-sunk\.json','house-slots\.json'\]\)\];/,'fetched with the city, at the end of the list');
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
 assert.equal(copy.filter(p=>p.leanWalls&&!p.leanPlain).length,2,'only houses that were looked at');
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

// Round 41 (27 Dec 2026), what the robot helper saw and street views confirmed: Jarmers Tårn, the stump of a medieval tower, stood as a
// pale house with five windows and a door; the 1907 brick house at Langebro's Amager end stood in yellow brick with ribbon windows and
// balconies (the register says 1999); the set-back at Nørre Voldgade 62 had a near-black back face.
test('seen: a wall with nothing in it, the year a house is of, its height, a leaning piece of wall left plain',()=>{
 const p={id:'a',color:[.8,.8,.7],height:10,bbox:[0,0,10,10],start:0,count:6},q={id:'b',color:[.9,.8,.5],roofColor:[.3,.3,.3],height:27,year:1999,bbox:[0,0,40,40]},r={id:'c',color:[.5,.5,.5],height:20},s={id:'d',color:[.5,.5,.5],height:20};
 assert.equal(seenColours([p,q,r,s],{houses:{a:{wall:'#8a503e',roof:'#4a6a3a',windows:false,height:4.5},b:{built:1907},c:{lean:'plain'},d:{lean:true}}}),4);
 assert.equal(p.blank,true);assert.equal(p.height,4.5);assert.equal(p.measuredHeight,4.5);assert.equal(p.sourceHeight,10);assert.equal(q.year,1907);assert.ok(r.leanWalls&&r.leanPlain);assert.ok(s.leanWalls&&!s.leanPlain);
 const f=blankFacade(p);assert.equal(f.blank,true);assert.equal(f.ground,null);assert.equal(f.balconies,false);assert.equal(f.material,'brick');assert.equal(f.wall,'#8a503e');assert.equal(f.height,4.5);
 const index={tiles:[{parts:[p,q]}]};estimateFacades(index,{era:null});assert.equal(p.facade.blank,true);assert.ok(!q.facade.blank);assert.notEqual(q.facade.windows.shape,'ribbon','a house of 1907 has windows in its wall');
 assert.equal(estimatedFacade({...q,year:1999,noBalconies:true}).windows.shape==='ribbon'||estimatedFacade({...q,year:1999}).balconies,true,'as the register\'s 1999 it was a block of our time');
 // the box is brought down to what was seen, from its own foot, and the far shell gets no storey to paint a window on
 const tri=(...c)=>c.flatMap(([x,y,z])=>[x,y,z,0,0]),a=new Float32Array([...tri([0,2,0],[10,2,0],[10,12,0]),...tri([0,2,0],[10,12,0],[0,12,0])]);applyFacadeHeights(a,[p]);
 assert.ok(Math.abs(a[2*5+1]-6.5)<1e-5&&a[1]===2,'10 m became 4.5 m over the same foot');
 const rel=shellHeightAttribute(a,[p],0,6,()=>2),open=shellHeightAttribute(a,[{...p,blank:false}],0,6,()=>2);assert.equal(rel.getY(2),0);assert.ok(open.getY(2)>4,'any other part of that height gets its row of windows');
 const bd=fs.readFileSync('src/building-detail.js','utf8');assert.match(bd,/const r=described\.blank\?\{windows:0\}/);assert.match(bd,/if\(part\.leanWalls&&!part\.leanPlain\)for\(const f of analysis\.faces\)/);
});
test('Copenhagen: Jarmers Tårn is a brick stump; the house at Langebro\'s Amager end is one brick house of 1907; Nørre Voldgade 62 has no shops',()=>{
 const file=JSON.parse(fs.readFileSync(`${root}/house-colours.json`,'utf8')),index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),parts=index.tiles.flatMap(t=>t.parts.map(p=>({...p,file:t.file})));
 const before=Object.fromEntries(['kk-osm-relation-8779547','kk-osm-relation-1328234'].map(id=>[id,estimatedFacade({...parts.find(p=>p.id===id)})]));
 seenColours(parts,file);estimateFacades({tiles:[{parts}]},{era:null});const by=id=>parts.find(p=>p.id===id),brick=c=>c[0]>.5&&c[1]<.42&&c[2]<.36;
 const tower=by('osm-way-26435422');assert.equal(tower.name,'Jarmers Tårn');assert.ok(tower.blank&&tower.facade.blank);assert.ok(tower.height>=3.5&&tower.height<=6);assert.ok(brick(tower.color));assert.ok(tower.roofColor[1]>tower.roofColor[0],'grown over');
 const body=by('kk-osm-relation-8779547'),corner=by('kk-osm-way-653218014'),towers=by('kk-269-1196');
 assert.equal(before['kk-osm-relation-8779547'].windows.shape==='ribbon'||before['kk-osm-relation-8779547'].balconies,true,'it stood as a block of 1999');
 for(const p of [body,corner,towers]){assert.ok(brick(p.color),p.id);assert.deepEqual(p.color,body.color,'one house, one brick');assert.notEqual(p.facade.windows.shape,'ribbon');assert.equal(p.facade.balconies,false);}
 assert.equal(body.year,1907);assert.ok(towers.roofColor[1]>towers.roofColor[0]+.1,'copper gone green on the spires');
 const nv=by('kk-osm-relation-1328234');assert.ok(brick(nv.color));assert.equal(nv.facade.ground.type,'solid');assert.ok(nv.leanWalls&&nv.leanPlain);
 // the set-back's back face: a triangle of the model leaning from the ground to 16.8 m, which the split by slope painted as roof
 const gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4));};
 const a=gz(`${root}/${nv.file}`),now=shellColourAttribute(a,[nv],nv.start,nv.start+nv.count),was=shellColourAttribute(a,[{...nv,leanWalls:false}],nv.start,nv.start+nv.count);let turned=0,inSlot=0;
 for(let v=nv.start;v+2<nv.start+nv.count;v+=3){const k=v-nv.start;if(was.getX(k)===now.getX(k)&&was.getY(k)===now.getY(k))continue;const i=v*5,P=[0,1,2].map(j=>[a[i+j*5],a[i+j*5+1],a[i+j*5+2]]),u=P[1].map((q,j)=>q-P[0][j]),w=P[2].map((q,j)=>q-P[0][j]),m2=Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])/2;turned+=m2;
  const cx=(P[0][0]+P[1][0]+P[2][0])/3,cz=(P[0][2]+P[1][2]+P[2][2])/3;if(cx>-383&&cx<-369&&cz>-293&&cz<-277)inSlot+=m2;}
 assert.ok(inSlot>40,`the set-back's leaning face is wall now: ${inSlot.toFixed(0)} m2`);assert.ok(turned<inSlot+400,`and little else on the house changes colour: ${turned.toFixed(0)} m2`);
});

// Round 42: the Gymnasium on Bådsmandsstræde stood grey; red brick with a stone band (street view, Aug 2021).
test('Copenhagen: Christianshavns Gymnasium is red brick and has no shop',()=>{
 const file=JSON.parse(fs.readFileSync(`${root}/house-colours.json`,'utf8')),index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),parts=index.tiles.flatMap(t=>t.parts.map(p=>({...p})));
 seenColours(parts,file);const p=parts.find(q=>q.id==='kk-osm-way-104495409');assert.match(p.name,/Christianshavns Gymnasium/);assert.ok(p.color[0]>.5&&p.color[1]<.42&&p.color[2]<.36,'brick');assert.equal(p.noShops,true);
});

// The robot helper's picture of Blegdamsvej (27 Dec 2026): a red brick box 4 m long on the bus stop's island at Rigshospitalet. The city model
// holds the stop's glass shelter as a solid block.
test('seen to be a stop\'s shelter: the model\'s block is left out and a shelter stands there, its open side to the road',async()=>{
 const parts=[{id:'a',bbox:[10,20,14,22],color:[.7,.3,.2]},{id:'b',bbox:[0,0,5,5],color:[.5,.5,.5]}],n=seenColours(parts,{houses:{a:{is:'shelter',yaw:.75},b:{wall:'#808080'}}});
 assert.equal(n,2);assert.equal(parts[0].duplicate,true,'not drawn as a house');assert.deepEqual(parts[0].shelter,{x:12,z:21,yaw:.75});assert.deepEqual(parts[0].color,[.7,.3,.2]);assert.ok(!parts[1].duplicate&&!parts[1].shelter);
 const {seenShelters}=await import('../src/main-furniture.js');assert.deepEqual(seenShelters({seenShelters:[{x:12,z:21,yaw:.75}]}),[{k:'shelter',x:12,z:21,yaw:.75,src:'seen'}]);assert.deepEqual(seenShelters({}),[]);
 const file=JSON.parse(fs.readFileSync(`${root}/house-colours.json`,'utf8')),h=file.houses['kk-osm-way-653271491'];assert.equal(h.is,'shelter');assert.match(h.seen,/Blegdamsvej/);
 // open toward Blegdamsvej's carriageway: 3 m out on that side of the block is asphalt of the lane the stop is on
 const index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),p=index.tiles.flatMap(t=>t.parts).find(q=>q.id==='kk-osm-way-653271491'),[a,b,c,d]=p.bbox,open=[(a+c)/2+Math.sin(h.yaw)*3,(b+d)/2+Math.cos(h.yaw)*3];
 assert.ok(Math.hypot(open[0]+417.2,open[1]+1710.05)<.6,'the side the street view has it open to: '+open.map(v=>v.toFixed(1)));
 const mp=fs.readFileSync('src/main-parts.js','utf8'),mf=fs.readFileSync('src/main-furniture.js','utf8');assert.match(mp,/data\.seenShelters=roofIndex\.tiles\.flatMap\(t=>t\.parts\)\.filter\(p=>p\.shelter\)\.map\(p=>p\.shelter\);/);
 assert.ok(mf.indexOf('for(const s of seenShelters(data))mapped.items.push(s);')<mf.indexOf('dropClashing(mapped.items,.35'),'before pieces standing in one another are sorted out');
 assert.equal(file.houses['kk-osm-way-133137606'].ground,'windows','St. Petri Skole has no shop');
});

// Round 55 (28 Dec 2026): the Central Station's fronts. From its height to the spire's top (50 m) it was guessed at thirteen floors of
// small square windows over shop fronts with signs. Seen (street view from the forecourt, Apr 2025): two floors, a tall ground floor
// of large round-headed windows in white frames, small windows over it, no shops.
test('a house that was looked at carries what was seen of its floors and windows over the guess',async()=>{
 const {estimatedFacade,seenOver,SEEN_FRONT,storeyStyle,storeyBands}=await import('../src/facade-data.js');
 const file=JSON.parse(fs.readFileSync(`${root}/house-colours.json`,'utf8')),index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),parts=index.tiles.flatMap(t=>t.parts).map(p=>({...p}));
 const fronts=Object.entries(file.houses).filter(([,h])=>h.front);assert.ok(fronts.length>=2);
 for(const [id,h] of fronts){for(const k of Object.keys(h.front))assert.ok(SEEN_FRONT.includes(k),id+': '+k);assert.ok(Number.isInteger(h.front.storeys)&&h.front.storeys>=1&&h.front.storeys<=30);
  for(const own of [h.front.windows,...Object.values(h.front.storeyWindows||{})].filter(Boolean)){const w={...h.front.windows,...own};assert.ok(['rect','arch','square','ribbon','none'].includes(w.shape),id+': a window shape the fronts draw');assert.ok(w.width>.4&&w.width<5&&w.height>.5&&w.height<8&&w.pitch>w.width,id+': a floor\'s windows, its own fields over the house\'s');}
  for(const k of Object.keys(h.front.storeyWindows||{}))assert.match(k,/^-?\d+$/);}
 seenColours(parts,file);const station=parts.find(p=>p.id==='kk-osm-way-91260821'),wings=parts.find(p=>p.id==='kk--649-839');assert.ok(station.seenFront&&wings.seenFront&&station.noShops&&wings.noShops);assert.equal(station.name,'Københavns Hovedbanegård');
 const guess=estimatedFacade({...station,seenFront:undefined,noShops:false}),f=estimatedFacade(station);assert.ok(guess.storeys>=12,'the guess from its height: '+guess.storeys+' floors');
 assert.equal(f.storeys,2);assert.equal(f.ground.type,'solid','no shop fronts');assert.equal(f.balconies,false);assert.ok(f.estimated,'still a guessed front in every other way (a street door, a plinth, a cornice)');
 const ground=storeyStyle(f,0,2),upper=storeyStyle(f,1,2);assert.equal(ground.shape,'arch');assert.ok(ground.height>=4.5&&ground.width>=2.2,'large round-headed windows on the ground floor');assert.equal(upper.shape,'rect');assert.ok(upper.height<2&&upper.width<1.4,'small windows over them');
 assert.match(ground.frame,/^#[0-9a-f]{6}$/);assert.ok(guess.windows.glass===ground.glass,'what was not seen stays as guessed');
 assert.ok(f.storeyWindows[0],'the ground floor\'s own windows are given');assert.match(fs.readFileSync('src/facade-renderer.js','utf8'),/storeyStyle\(spec,spec\.storeys>1&&!spec\.storeyWindows\?\.\[0\]\?1:0,spec\.storeys\)/,'and a guessed front draws them (it took the first floor\'s for the ground floor)');
 const bands=storeyBands(f,13);assert.equal(bands.length,2);assert.ok(bands[0].y1>=7&&bands[1].y1<=13,'on a wall 13 m high: a ground floor of 7 m and one floor over it');
 // only what the list names is laid over; a house without `front` and the city of 1760 keep the guess
 const b={storeys:5,groundStorey:3.5,windows:{shape:'rect',pitch:2.4,width:1,height:1.6,frame:'#fff',glass:'#000'},balconies:true,wall:'#111111'};assert.equal(seenOver(b,null),b);
 const o=seenOver(b,{storeys:6,windows:{shape:'arch'},wall:'#222222',balconies:false});assert.equal(o.storeys,6);assert.equal(o.windows.shape,'arch');assert.equal(o.windows.width,1);assert.equal(o.wall,'#111111');assert.equal(o.balconies,true,'six floors: the guessed balconies stay');assert.equal(seenOver(b,{storeys:3}).balconies,false);
 assert.ok(estimatedFacade(station,{era:1760}).storeys>2,'1760 has its own houses');
 const mp=fs.readFileSync('src/main-parts.js','utf8');assert.match(mp,/if\(h\.front&&typeof h\.front==='object'\)p\.seenFront=h\.front;/);
});

// A row of houses, or two houses, that the city model has as one part: each stretch of the front in the colour seen there.
// The black house on Amagertorv stood pale (its front is a wall of the block behind, part kk-157-69), and the greyish
// white corner house by the Church of the Holy Ghost stood yellow with its neighbour (the helper on ship 228).
test('a part seen in stretches: a wall within reach of a stretch\'s line takes the colour seen there',async()=>{
 const {stretchOf,stretchT,stretchPieces,shellColourAttribute,shellStretchAttributes,stretchShader}=await import('../src/shell-colors.js'),{seenColours,STRETCH_DEPTH}=await import('../src/main-parts.js'),{SEEN_FRONT,stretchFacade,estimatedFacade}=await import('../src/facade-data.js');
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/house-colours.json','utf8')),withS=Object.entries(file.houses).filter(([,h])=>h.stretches);assert.ok(withS.length>=6,'the black house, the corner house by the church, four parts on Østergade');
 for(const [id,h] of withS)for(const s of h.stretches){assert.match(s.wall,/^#[0-9a-f]{6}$/,id);assert.ok(s.from.length===2&&s.to.length===2&&Math.hypot(s.to[0]-s.from[0],s.to[1]-s.from[1])>2,id+': a stretch is a line along the front (a cut corner of 2.8 m is one)');assert.ok(s.what?.length>10,id+' says what stands in the stretch');if(s.ground)assert.match(s.ground,/^(windows|glass)$/,id);if(s.front)for(const k of Object.keys(s.front))assert.ok(SEEN_FRONT.includes(k),id+': '+k);}
 const parts=[{id:'kk-157-69',start:0,count:9,color:[.5,.5,.5],roofColor:[.3,.3,.3]},{id:'kk-osm-way-28719500',start:9,count:3}];assert.equal(seenColours(parts,file),2);
 const S=parts[0].stretches;assert.equal(S.length,1);assert.equal(parts[1].stretches.length,2,'the corner house: its front and its side wall on the side street');assert.equal(S[0].depth,STRETCH_DEPTH);assert.ok(S[0].rgb[0]<.25,'the black house');assert.ok(parts[1].stretches[0].rgb[0]>.8,'the greyish white corner house');
 // a wall triangle on the black house's front, one 3 m behind it (another house's), one past its east end, a part with none
 const wall=(x,z,dx,dz,h=6)=>[[x,z],[x+dx,z+dz],[x,z]],mid=[(157.34+144.47)/2,(128.07+130.79)/2],along=[-12.87/13.155,2.72/13.155];
 assert.equal(stretchOf(parts[0],wall(mid[0],mid[1]+.5,along[0]*2,along[1]*2)),S[0]);assert.equal(stretchOf(parts[0],wall(mid[0],mid[1]-3,along[0]*2,along[1]*2)),null,'a wall 3 m behind the front is another house\'s');assert.equal(stretchOf(parts[0],wall(160,127.2,1,-.23)),null,'past the east end');assert.equal(stretchOf({},wall(1,1,1,0)),null);
 assert.equal(stretchOf(parts[0],[[mid[0],mid[1]],[mid[0]+along[1]*4,mid[1]-along[0]*4],[mid[0],mid[1]]]),null,'a wall running 4 m back from the front is a side wall');
 assert.ok(Math.abs(stretchT(S[0],157.34,128.07))<1e-9&&Math.abs(stretchT(S[0],144.47,130.79)-1)<1e-9&&Math.abs(stretchT(S[0],mid[0],mid[1])-.5)<1e-9,'a stretch runs from corner to corner of the model\'s own wall: 27 cm short of it left a strip of the part\'s colour up the front');
 // Østergade, ship 232's flaw: two houses on one wall of the model, two big triangles. By the triangle's middle one took the
 // stretch's colour and the other kept the part's: a slanting edge up the front. Both builds now end the stretch upright.
 const P={start:0,count:9,color:[.8,.2,.1],roofColor:[.3,.3,.3],stretches:[{a:[10,0],b:[30,0],depth:1.5,rgb:[.5,.6,.7]}]},quad=[[0,0,0,0,0],[40,0,0,1,0],[40,12,0,1,1]],upper=[[0,0,0,0,0],[40,12,0,1,1],[0,12,0,0,1]];
 for(const t of [quad,upper]){const pieces=stretchPieces(P,t),area=q=>{const [a,b,c]=q;return Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/2;};
  assert.ok(Math.abs(pieces.reduce((s,[q])=>s+area(q),0)-240)<1e-6,'the pieces cover the triangle, no more');
  for(const [q,tint] of pieces){const xs=q.map(p=>p[0]);if(area(q)<1e-9)continue;if(tint){assert.deepEqual(tint,[.5,.6,.7]);assert.ok(Math.min(...xs)>=10-1e-9&&Math.max(...xs)<=30+1e-9,'a coloured piece stands between the ends: '+xs);}else assert.ok(Math.max(...xs)<=10+1e-9||Math.min(...xs)>=30-1e-9,'a piece of the part\'s own colour stands beyond an end: '+xs);
   for(const p of q)assert.ok(Math.abs(p[3]-p[0]/40)<1e-9&&Math.abs(p[4]-p[1]/12)<1e-9,'a cut corner carries its place in the picture');}
  assert.ok(pieces.some(([,t])=>t)&&pieces.some(([,t])=>!t));}
 assert.deepEqual(stretchPieces(P,[[0,12,0,0,0],[40,12,0,0,0],[0,12,8,0,0]]),[[[[0,12,0,0,0],[40,12,0,0,0],[0,12,8,0,0]],null,null]],'a roof is left whole');assert.ok(stretchPieces(P,quad).every(([,t,s])=>t?s===P.stretches[0]:s===null),'a coloured piece names its stretch');assert.equal(stretchPieces({},quad)[0][0],quad);
 // two stretches on one wall: each piece its own
 const two={stretches:[{a:[0,0],b:[10,0],depth:1.5,rgb:[1,0,0]},{a:[10,0],b:[30,0],depth:1.5,rgb:[0,1,0]}]},got=stretchPieces(two,quad).filter(([q])=>Math.abs((q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[2][0]-q[0][0])*(q[1][1]-q[0][1]))>1e-9);
 assert.ok(got.some(([q,t])=>t?.[0]===1&&Math.max(...q.map(p=>p[0]))<=10+1e-9)&&got.some(([q,t])=>t?.[1]===1&&Math.min(...q.map(p=>p[0]))>=10-1e-9)&&got.some(([q,t])=>!t&&Math.min(...q.map(p=>p[0]))>=30-1e-9));
 // the far shell cannot be cut: its base colour is the part's all over, and every corner of a wall on the stretch carries how far along it stands
 const flat=t=>t.flat(),array=new Float32Array([...flat(quad),...flat([[0,0,9,0,0],[40,0,9,1,0],[40,12,9,1,1]]),0,12,0,0,0, 40,12,0,0,0, 0,12,8,0,0]);
 const col=shellColourAttribute(array,[P],0,9);assert.ok(Math.abs(col.getX(0)-col.getX(3))<1e-6&&col.getX(0)>.5,'the base colour is the part\'s on and off the stretch');
 const at=shellStretchAttributes(array,[P],0,9);assert.deepEqual([0,1,2].map(i=>+at.t.getX(i).toFixed(3)),[-.5,1.5,1.5],'0 at the stretch\'s start, 1 at its end, on beyond both: the edge falls at 10 m and 30 m along the wall, upright');
 assert.ok(Math.abs(at.colour.getX(0)-.214)<.01&&Math.abs(at.colour.getZ(2)-.448)<.01,'the stretch\'s colour, linear as the base colour');assert.deepEqual([3,4,5,6,7,8].map(i=>at.t.getX(i)),[-1,-1,-1,-1,-1,-1],'a wall 9 m behind and the roof are not the stretch\'s');
 assert.equal(shellStretchAttributes(array,[{start:0,count:9}],0,9),null,'a range with no part in stretches gets nothing');
 const m={};stretchShader(m);const sh={vertexShader:'#include <common>\n#include <project_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>'};m.onBeforeCompile(sh);assert.match(sh.fragmentShader,/#include <color_fragment>\nif\(vStT>=0\.&&vStT<=1\.\)diffuseColor\.rgb=vStC;/);assert.match(sh.vertexShader,/vStT=aStT;vStC=aStC;/);assert.match(m.customProgramCacheKey(),/\|stretch$/);
 // every stretch is a house with a front of its own: a pale rendered house in a brick row has no brick sills or brick cornice
 const row={id:'row',height:16,bbox:[0,0,40,10],color:[.78,.4,.29],roofColor:[.3,.3,.3],year:1899,stretches:[{a:[10,0],b:[30,0],depth:1.5,rgb:[.89,.886,.867]},{a:[30,0],b:[40,0],depth:1.5,rgb:[.29,.3,.31],ground:'glass'}]};
 const own=estimatedFacade(row,{}),f0=stretchFacade(row,row.stretches[0],0,{}),f1=stretchFacade(row,row.stretches[1],1,{});assert.equal(own.material,'brick');assert.equal(f0.material,'render');assert.equal(f0.wall,'#e3e2dd');assert.notEqual(f0.cornice,own.cornice);assert.equal(f1.ground.type,'glass','what was seen of a stretch\'s ground floor');assert.equal(stretchFacade(row,{...row.stretches[0],front:{material:'render'}},0,{}).plaster,true,'a stretch seen to be rendered says so');assert.match(fs.readFileSync('src/building-detail.js','utf8'),/if\(f\.stretch\?\.facade\?\.plaster\)stretchPlaster\.push\(\[walls\.length\/3,f\.triangles\.length\*3\]\);/);assert.equal(f1.wall,'#4a4d4f');
 const detail=fs.readFileSync('src/building-detail.js','utf8');assert.match(detail,/for\(const \[v,tint,stretch\] of own\|\|!part\.stretches\?\[\[whole,own,null\]\]:stretchPieces\(part,whole\)\)\{/);assert.match(detail,/\[analysis\.faces\.filter\(f=>!S\.includes\(f\.stretch\)\),described\],\.\.\.S\.map\(s=>\[analysis\.faces\.filter\(f=>f\.stretch===s\),s\.facade\]\)/);assert.match(fs.readFileSync('src/facade-data.js','utf8'),/for\(const \[i,s\] of p\.stretches\.entries\(\)\)s\.facade=stretchFacade\(p,s,i,\{era\}\);/);assert.match(detail,/if\(f\.tint&&part\.stretches&&!pixels&&!corridor&&!clean\)f\.color=f\.tint;/);
 for(const f of ['src/tile-lod.js','src/building-loader.js'])assert.match(fs.readFileSync(f,'utf8'),/if\(!texture\)shellStretches\(geometry,material,array,/,f);
});

// The glove shop's house on Østergade (kk-osm-way-133096644) stood blank above its shop: the part's mesh is not closed, the
// sign of its volume said "wound outward", and its street wall was taken to look into the house, so the windows were laid
// on the wall's inside.
test('a house seen to be inside out: its walls are turned and the front gets its windows',async()=>{
 const {analyseBuilding}=await import('../src/building-detail.js'),{seenColours}=await import('../src/main-parts.js');
 // an open box (four walls, no roof or floor) wound inward: the volume's sign calls it outward
 const q=(a,b)=>[[a[0],0,a[1]],[b[0],0,b[1]],[b[0],9,b[1]],[a[0],0,a[1]],[b[0],9,b[1]],[a[0],9,a[1]]],ring=[[0,0],[0,6],[10,6],[10,0]],v=[];for(let i=0;i<4;i++)v.push(...q(ring[i],ring[(i+1)%4]));
 const lid=[[0,9,0],[10,9,0],[10,9,6],[0,9,0],[10,9,6],[0,9,6]]; // a roof wound the other way: the volume's sign is then the roof's, not the walls'
 const array=new Float32Array([...v,...lid,...lid].flatMap(p=>[...p,0,0])),part={id:'x',start:0,count:array.length/5,color:[.7,.7,.7],roofColor:[.3,.3,.3],bbox:[0,0,10,6],height:9};
 const south=a=>a.faces.find(f=>Math.abs(f.normal.z)>.9&&f.triangles.some(t=>t.v.every(c=>c[2]===6))),plain=south(analyseBuilding(array,part,null)),turned=south(analyseBuilding(array,{...part,insideOut:true},null));
 assert.ok(plain&&turned);assert.equal(Math.sign(plain.normal.z),-Math.sign(turned.normal.z),'the same wall, looking the other way');
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/house-colours.json','utf8')),parts=[{id:'kk-osm-way-133096644',start:0,count:3},{id:'kk-osm-way-133096638',start:3,count:3}];seenColours(parts,file);
 assert.equal(parts[0].insideOut,true);assert.equal(parts[1].insideOut,undefined);
});


// Nyboder (the helper on ship 234, 29 Dec 2026): "the long yellow rows are drawn in yellow brick". Seen from five streets
// (docs/places/nyboder.md): eight rows of two floors in orange ochre limewashed render, grey-green frames, dark red
// shutters on the ground floor only, grey-green doors, roof lights and no dormers. They stood with one floor of windows
// in stone surrounds under a tall blank brick wall and a row of dormers.
test('Nyboder\'s rows: render, two floors, shutters on the ground floor only, their doors\' colour, no dormers',async()=>{
 const {estimatedFacade,storeyStyle,SEEN_FRONT}=await import('../src/facade-data.js');assert.ok(SEEN_FRONT.includes('door'));
 const file=JSON.parse(fs.readFileSync(`${root}/house-colours.json`,'utf8')),index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),parts=index.tiles.flatMap(t=>t.parts).map(p=>({...p}));
 const ids=['45447668','45447667','45447664','45447662','45447661','45447659','45447657','45447126'].map(k=>'kk-osm-way-'+k);seenColours(parts,file);
 for(const id of ids){const h=file.houses[id],p=parts.find(q=>q.id===id);assert.ok(h&&p,id);assert.match(h.seen,/street view at \d+ [A-Z][a-z]+gade, \w+ 20\d\d/);assert.equal(h.dormers,false);assert.equal(p.noDormers,true);assert.equal(p.noShops,true);
  const f=estimatedFacade(p);assert.equal(f.storeys,2);assert.equal(f.plaster,true,'render, whatever the wall shader makes of an ochre');assert.equal(f.door,h.front.door);assert.equal(f.surround,h.wall,'windows flush in the wall: no stone surround shows');
  assert.equal(storeyStyle(f,0,2).shutters,h.front.windows.shutters,'shutters on the ground floor');assert.equal(storeyStyle(f,1,2).shutters,false,'none on the floor over it');assert.equal(f.fromEaves,2,'floors counted down from the eaves');assert.equal(f.doorEvery,4,'a door to every house: one bay in four');assert.equal(f.windows.surround,false,'windows flush in the wall');}
 // floors from the eaves: on a wall whose foot is 1.2 m in the ground and on one that stands on it, the windows are the same height under the eaves
 {const {faceBands,FaceFrame,EAVES}=await import('../src/facade-renderer.js'),wall=(y0,y1)=>new FaceFrame({normal:{x:0,y:0,z:1},d:0,s0:0,s1:20,y0,y1,triangles:[]}),spec={storeys:2,fromEaves:2.2,groundStorey:2.4,storeyWindows:{}};
  for(const [y0,y1] of [[-2.78,3.1],[-1.64,3.2],[-1.58,2.8]]){const b=faceBands(null,spec,wall(y0,y1));assert.deepEqual(b.map(q=>q.index),[0,1],'two floors on a wall from '+y0+' to '+y1);assert.ok(Math.abs(b[1].y1-(y1-EAVES.gap))<1e-6&&Math.abs(b[0].y0-(y1-EAVES.gap-4.4))<1e-6);}
  assert.deepEqual(faceBands({foot:-2.3,top:2.5,bands:[]},spec,wall(-2.3,6.6)).map(q=>+q.y1.toFixed(2)),[0.2,2.4],'a gable takes the house\'s eaves, not its own peak');assert.deepEqual(faceBands({foot:-2.3,top:2.5,bands:[]},spec,wall(-1.3,6.6)).map(q=>q.index),[1],'and where the ground stands higher at it, no ground floor window half in the ground');assert.deepEqual(faceBands(null,spec,wall(0,3)).map(q=>q.index),[1],'a wall too low for the ground floor has the upper one');
  assert.ok(faceBands(null,spec,wall(-2.78,3.1)).every(b=>b.eaves.n===2&&b.eaves.h===2.2)&&faceBands({foot:-2.3,top:2.5,bands:[]},spec,wall(-2.3,6.6)).every(b=>!b.eaves),'the bands of a wall under its own eaves say so; a gable\'s are level');
  // a wall along a sloping street (Suensonsgade's north side: the top falls 1.5 m in 126 m, the foot 0.55 m): each window by the wall's own top and foot where it stands
  const {eavesAt}=await import('../src/facade-renderer.js'),slope=new FaceFrame({normal:{x:0,y:0,z:1},d:0,s0:0,s1:126,y0:-2.28,y1:2.49,triangles:[{local:[[0,-1.73],[126,-2.28],[126,.99]]},{local:[[0,-1.73],[126,.99],[0,2.49]]}]}),e={n:2,h:2};
  assert.ok(Math.abs(slope.topAt(1)-2.48)<.06&&Math.abs(slope.topAt(125)-1.0)<.06&&Math.abs(slope.footAt(1)+1.73)<.06&&Math.abs(slope.footAt(125)+2.28)<.06);
  for(const s of [2,40,80,124]){const top=slope.topAt(s),foot=slope.footAt(s),up=eavesAt(slope,s,e,1,1.15).y,down=eavesAt(slope,s,e,0,1.15).y;assert.ok(up+1.15/2+.2<=top+.01,'the upper window under the wall\'s top at '+s);assert.ok(down-1.15/2-.25>=foot-.01,'the lower one over its foot');assert.ok(up-down>=1.15+.07,'and clear of each other');assert.ok(top-up<=1.1+.001&&top-up>1.03,'1.1 m under the eaves (a few cm less where the wall is under 3.3 m): '+(top-up).toFixed(3));}
  assert.ok(Math.abs(eavesAt(slope,2,e,0,1.15).y-(slope.topAt(2)-3.1))<.01,'where the wall is 4.2 m high the lower window is 3.1 m under the eaves');assert.ok(Math.abs(eavesAt(slope,124,e,0,1.15).y-(slope.footAt(124)+.4+1.15/2))<.01,'where it is 3.3 m, a sill\'s height over the foot');
  const sunk=new FaceFrame({normal:{x:0,y:0,z:1},d:0,s0:0,s1:20,y0:-3,y1:2.3,triangles:[{local:[[0,-3],[20,-3],[20,2.3]]},{local:[[0,-3],[20,2.3],[0,2.3]]}]});assert.ok(Math.abs(eavesAt(sunk,10,e).base-(2.3-.1-4))<.06,'a wall with its foot a metre in the ground: the floor is counted from the eaves, the door does not stand in the ground');}
 assert.equal(parts.filter(p=>p.noDormers).length,ids.length,'no other house lost its dormers');
 assert.match(fs.readFileSync('src/facade-renderer.js','utf8'),/if\(c\.shutter&&!arch&&st\.shutters!==false\)/,'a floor can leave the shutters off');
 assert.match(fs.readFileSync('src/building-detail.js','utf8'),/&&!earthwork&&!part\.noDormers\)\{/);
});

// Round 71: Nyboder's rows had one street door to a wall piece (a tall town-house door with a stone surround and a
// fanlight, 2.9 m, on a floor 2 m high). The rows have a plain board door to every house: a seen front's `doorEvery`.
test('a row of houses: a door in every fourth bay in place of its window, no level plinth',async()=>{
 const {createFacade,ROW_DOOR,bays}=await import('../src/facade-renderer.js'),{estimatedFacade}=await import('../src/facade-data.js');
 const file=JSON.parse(fs.readFileSync(`${root}/house-colours.json`,'utf8')),index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),parts=index.tiles.flatMap(t=>t.parts).map(p=>({...p}));seenColours(parts,file);
 const spec=estimatedFacade(parts.find(p=>p.id==='kk-osm-way-45447667')),face=(s1,y1)=>({normal:{x:0,y:0,z:1},d:0,s0:0,s1,y0:0,y1,triangles:[{local:[[0,0],[s1,0],[s1,y1]]},{local:[[0,0],[s1,y1],[0,y1]]}]});
 const n=bays(0,46,spec.windows.pitch).length,doors=Array.from({length:n},(_,i)=>i).filter(i=>i%4===2).length;assert.equal(n,19);assert.equal(doors,5);
 const row=createFacade([face(46,4.3)],spec),plain=createFacade([face(46,4.3)],{...spec,doorEvery:0});
 assert.equal(row.windows,2*n-doors,'two floors of windows, a door in place of five on the ground floor');assert.equal(plain.windows,2*n,'without it: no street door on a front counted from the eaves (the town-house door stood on a ledge over the pavement at a row\'s gable end)');
 // a wall only 3.6 m high (the rows' low ends in the model): the door keeps its height and the window over it gives way
 const low=createFacade([face(46,3.6)],spec);assert.equal(low.windows,2*n-2*doors,'no window in a door\'s head');assert.equal(createFacade([face(46,3.3)],spec).windows,n,'under 3.4 m the wall has the upper floor alone');assert.ok(ROW_DOOR.h>=1.9&&ROW_DOOR.h<2.1);
 assert.match(fs.readFileSync('src/facade-renderer.js','utf8'),/height>4&&!spec\.fromEaves/,'no level plinth on a front counted from the eaves');
});

// The helper on ship 236: "Nyboder rows are drawn at three heights": the north row's ground-floor windows came down to the
// pavement, the south row's sills were a window's height up, Haregade's stood over the parked cars' roofs. The model's walls
// are 3.3 to 5.2 m high over the street from row to row; the floors were counted from the eaves alone.
test('a row\'s ground-floor windows stand a sill\'s height over the street, the upper ones under the eaves, whatever the wall\'s height',async()=>{
 const {eavesAt,rowGroundAt,faceBands,FaceFrame,EAVES}=await import('../src/facade-renderer.js'),{rowGrounds}=await import('../src/main-parts.js');
 const rows=[{a:[0,-1.2],b:[100,-1.2],y:[0,-.25,-.5,-.75,-1]}];assert.equal(rowGroundAt(rows,0,0),0);assert.ok(Math.abs(rowGroundAt(rows,50,3)+.5)<1e-9);assert.ok(Math.abs(rowGroundAt(rows,90,0)+.9)<1e-9);assert.equal(rowGroundAt(rows,130,0),-1,'past the end: the end\'s level');assert.equal(rowGroundAt(null,0,0),null);
 // walls along z = 0 looking -z (s = -x): the street falls 1 m in 100 m; three walls of different heights over it, one with its foot 1.2 m in the ground
 const wall=(over,sunk=0)=>new FaceFrame({normal:{x:0,y:0,z:-1},d:0,s0:-100,s1:0,y0:-1-sunk,y1:over,triangles:[{local:[[-100,-1-sunk],[0,-sunk],[0,over]]},{local:[[-100,-1-sunk],[0,over],[-100,over-1]]}]}),e={n:2,h:2,ground:rows};
 for(const [over,sunk] of [[3.8,0],[4.4,0],[5.2,0],[4.4,1.2]])for(const x of [10,50,90]){const F=wall(over,sunk),G=rowGroundAt(rows,x,0),top=F.topAt(-x),lo=eavesAt(F,-x,e,0,1.15),up=eavesAt(F,-x,e,1,1.15),at=over+' m wall'+(sunk?' sunk '+sunk:'')+' at '+x;
  assert.ok(Math.abs(lo.base-G)<.06,'the floor is the street: '+at);assert.ok(Math.abs(lo.y-lo.h/2-(G+EAVES.street))<.06,'the sill '+EAVES.street+' m over the street: '+at);assert.ok(Math.abs(top-(up.y+up.h/2)-EAVES.head)<.01,'the upper window '+EAVES.head+' m under the eaves: '+at);
  assert.ok(up.y-up.h/2-(lo.y+lo.h/2)>=EAVES.apart-.06,'wall between the two: '+at);assert.equal(lo.h,up.h);assert.ok(over<3.9?lo.h<1.1&&lo.h>=EAVES.least:lo.h===1.15,'the windows are lower only on the low wall: '+lo.h.toFixed(2));}
 // a wall under 3.7 m over the street: the ground floor's windows alone, full height, all along it (two floors in 3.3 m stood 12 cm apart on some bays and one alone on the next)
 {const {rowFloors}=await import('../src/facade-renderer.js'),F=wall(3.3);assert.equal(rowFloors(F,e),1);assert.equal(rowFloors(wall(3.8),e),2);assert.equal(rowFloors(wall(5.2,1.2),e),2);assert.equal(rowFloors(F,{n:2,h:2}),2,'no street level known: as counted');
  for(const x of [10,50,90]){const lo=eavesAt(F,-x,e,0,1.15),up=eavesAt(F,-x,e,1,1.15),G=rowGroundAt(rows,x,0);assert.equal(lo.one,true);assert.equal(lo.h,1.15);assert.ok(Math.abs(lo.y-lo.h/2-(G+EAVES.street))<.06);assert.equal(up.one,true);assert.equal(up.h,0);}
  assert.ok(EAVES.head>=.26&&EAVES.apart>=.4&&EAVES.two>=EAVES.street+2*EAVES.least+EAVES.apart+EAVES.head);assert.match(fs.readFileSync('src/facade-renderer.js','utf8'),/band\.index>0&&\(E\.one\|\|/);}
 assert.deepEqual(faceBands(null,{storeys:2,fromEaves:2,rowGround:rows,storeyWindows:{}},wall(3.3)).map(b=>b.index),[0,1],'both floors on the low wall too');
 // the game gives the street's level to the eight rows' fronts once the ground is known
 const file=JSON.parse(fs.readFileSync(`${root}/house-colours.json`,'utf8')),index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),parts=index.tiles.flatMap(t=>t.parts).map(p=>({...p}));seenColours(parts,file);estimateFacades({tiles:[{parts}]},{era:null});
 const outline=id=>({id,rings:[[[0,0],[190,0],[190,6.7],[0,6.7],[0,0]]]}),ids=['45447668','45447667','45447664','45447662','45447661','45447659','45447657','45447126'],n=rowGrounds([{parts}],ids.map(k=>outline('osm-way-'+k)),(x,z)=>-x/100);
 assert.equal(n,8);const g=parts.find(p=>p.id==='kk-osm-way-45447664').facade.rowGround;assert.equal(g.length,2,'the two long sides');assert.deepEqual(g[0].y,[0,-.475,-.95,-1.425,-1.9]);assert.ok(Math.abs(g[0].a[1]-g[1].a[1])===6.7);
 assert.match(fs.readFileSync('src/main.js','utf8'),/if\(setTerrain\(await terrainData\)\)\{\{const n=city\.id==='copenhagen'\?rowGrounds\(roofIndex\.tiles,data\.buildings,groundAt\):0;/);
 assert.match(fs.readFileSync('src/facade-renderer.js','utf8'),/if\(spec\.fromEaves\)door=null;/);
});
