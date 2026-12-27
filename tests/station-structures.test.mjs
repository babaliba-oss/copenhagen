import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import zlib from 'node:zlib';
import {stationStructures,paveUnder,plazaOf,paintPlaza,rectOf,wellRing,isRound,roundness,inset,hull,ringArea,inside,bedRacks,shelterRacks,SHELTER,KIND,SMALL,TOWER,ROOF,WELL,PLAZA,PLACES,GREEN,BED,PAVILION} from '../scripts/station-structures.mjs';
import {groundReader} from '../scripts/ground-paint.mjs';import {unpackRow} from '../src/kerb-join.js';
import {createStationStructures,LOOK,ADVERTS,EVENTS,EVENT_POSTER,SIGN_PLATES} from '../src/station.js';
import {markStations} from '../src/main-parts.js';
import {expandCity} from '../src/city-pack.js';

const circle=(x,z,r,n=16)=>{const o=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2;o.push([x+Math.cos(a)*r,z+Math.sin(a)*r]);}o.push([...o[0]]);return o;};
const rect=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1],[x0,z0]];
const rounded=(x0,z0,x1,z1,r=3)=>{const o=[];for(const [cx,cz,a0] of [[x1-r,z1-r,0],[x0+r,z1-r,90],[x0+r,z0+r,180],[x1-r,z0+r,270]])for(const d of [0,30,60,90]){const a=(a0+d)*Math.PI/180;o.push([cx+Math.cos(a)*r,cz+Math.sin(a)*r]);}o.push([...o[0]]);return o;}; // 16 corners, long straight sides
const fp=(id,kind,ring,more={})=>{const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);return {id,kind,name:'',rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:12,...more};};
// a tile with flat blocks: [x0,z0,x1,z1,top] each two roof triangles
const tileOf=blocks=>{const a=[],parts=[];for(const [id,x0,z0,x1,z1,h,more] of blocks){const start=a.length/5;for(const [x,z] of [[x0,z0],[x1,z0],[x1,z1],[x0,z0],[x1,z1],[x0,z1]])a.push(x,h,z,0,0);parts.push({id,start,count:6,height:h,bbox:[x0,z0,x1,z1],...more});}return {array:new Float32Array(a),parts};};

test('a round outline is told from a square and from a large drum',()=>{
 assert.equal(isRound(circle(0,0,1.7,5)),true,'a pentagon of 3.4 m: a ventilation tower as mapped');
 assert.equal(isRound(rect(0,0,3,3)),false,'a square has four corners');
 assert.equal(isRound(circle(0,0,5.7,13)),false,'a pavilion of 11 m is no tower');
 assert.ok(roundness(circle(0,0,2)).dev<.01);
 const sq=inset(rect(0,0,10,10),1);assert.ok(Math.abs(ringArea(sq)-64)<.01,'a square moved in by 1 m');assert.ok(Math.abs(ringArea(inset(rect(0,0,10,10),-1))-144)<.01,'and out');
 assert.equal(hull([[0,0],[4,0],[4,4],[0,4],[2,2]]).length,4);
});

test('station footprints become towers, ways down and pavilions; station buildings stay houses',()=>{
 const place={name:'Test',at:[0,0],reach:120,tower:8.5,sign:'TEST STATION',signRoof:'lawn-roof'};
 const roofRing=rounded(24,-12,56,12),buildings=[
  fp('tower','train_station',circle(-20,0,1.7,5)),fp('stair','train_station',rect(-40,-1.5,-32,1.5)),fp('drum','train_station',circle(40,0,5,12)),fp('shop','retail',rect(44,6,48,9)),
  fp('lift','elevator',rect(-60,0,-57.2,2.8),{height:10}),fp('hall','train_station',rect(100,100,160,140)),fp('named','train_station',rect(-80,0,-74,6),{name:'Nørrebro station'}),
  fp('modelled','train_station',rect(-100,0,-94,6)),fp('boxed','train_station',rect(-120,0,-114,4)),fp('old','train_station',rect(-140,0,-134,6)),fp('house','apartments',rect(200,0,220,12)),
  fp('far','train_station',circle(900,900,1.7,5)),fp('model-kk-block-0','model',rect(30,-10,50,10))];
 const parks=[{id:'lawn-roof',kind:'Nurmikko',rings:[roofRing,circle(40,-4,.8,12)]},{id:'park',kind:'Nurmikko',rings:[circle(0,60,40,30)]},{id:'verge',kind:'Nurmikko',rings:[rect(-10,30,10,45)]},{id:'elsewhere',kind:'Nurmikko',rings:[circle(900,0,14,18)]}];
 const roads=[{id:'r',kind:'Ajorata',rings:[rect(-200,14,200,26)],bbox:[-200,14,200,26]}];
 const t=tileOf([['kk-block',30,-10,50,10,5.5],['kk-tall',36,-4,44,4,22],['kk-modelled',-100,0,-94,6,15],['osm-boxed',-120,0,-114,4,12],['kk-old',-140,0,-134,6,5,{year:1911}],['kk-pipe',45,-3,47,-1,5]]),index={tiles:[{file:'t.pack',parts:t.parts}]};
 const r=stationStructures({buildings,parks,roads,index,tile:()=>t.array},[place]);
 assert.deepEqual(r.roofs.map(o=>o.id),['lawn-roof'],'a rounded lawn of roof size on the station: not the park, not a verge with four corners, not a lawn elsewhere');
 assert.equal(r.roofs[0].clear,ROOF.clear);assert.ok(r.roofs[0].posts.length>=3);for(const [x,z] of r.roofs[0].posts){assert.ok(inside(roofRing,x,z),'columns under the roof');assert.ok(!(z>14&&z<26),'none in the carriageway');}
 const tw=Object.fromEntries(r.towers.map(o=>[o.id||o.at.join(','),o]));assert.equal(tw.tower.h,8.5,'a tower at a looked-up place takes its height');assert.equal(tw.far.h,TOWER.height,'elsewhere the plain one');
 assert.ok(r.towers.some(o=>!o.id&&Math.hypot(o.at[0]-40,o.at[1]+4)<.1&&Math.abs(o.h-(ROOF.clear+ROOF.deep+TOWER.through))<.01),'a round hole in the roof is a cylinder through it');
 assert.ok(r.towers.some(o=>o.pipe&&Math.hypot(o.at[0]-46,o.at[1]+2)<.1),'and so is a thin part of the model under the roof');
 assert.deepEqual(r.wells.map(o=>o.id).sort(),['boxed','stair'],'a small footprint is a way down, also where an OpenStreetMap box stands at the default 12 m');assert.equal(r.stairs.length,0);
 {const w=r.wells.find(o=>o.id==='stair');assert.ok(Math.abs(w.half[0]-3.75)<.01&&Math.abs(w.half[1]-1.25)<.01&&Math.hypot(w.at[0]+36,w.at[1])<.01,'the footprint\'s own rectangle, a little inside it');assert.ok(Math.abs(Math.sin(w.yaw))<.01,'along its long side');assert.equal(w.steps,Math.floor((7.5-WELL.landing-WELL.rest)/WELL.going),'two flights with a landing between, and one at the foot');assert.equal(w.rail,'glass');}
 assert.deepEqual(r.gone,[],'nothing is taken to lie under the ground where the place was not surveyed');
 const pv=Object.fromEntries(r.pavilions.map(o=>[o.id,o]));assert.equal(pv.drum.under,true);assert.equal(pv.drum.h,ROOF.clear,'a pavilion under a roof reaches it');assert.equal(pv.shop.under,true,'whatever is mapped under a roof is a pavilion');assert.ok(pv.lift&&!pv.lift.under);
 for(const id of ['hall','named','modelled','old','house'])assert.ok(!r.skip.includes(id),id+' stays a house');
 assert.ok(r.hide.includes('t.pack:0'),'the model\'s block for the roof is not drawn');assert.ok(!r.hide.includes('t.pack:6'),'a tall part under the outline is');assert.ok(r.off.includes('kk-block'),'and the block is no wall any more');
 assert.ok(r.roofs[0].sign&&r.roofs[0].sign.text==='TEST STATION');{const s=r.roofs[0].sign,mx=(s.a[0]+s.b[0])/2+s.out[0]*7,mz=(s.a[1]+s.b[1])/2+s.out[1]*7;assert.ok(!(mz>14&&mz<26),'the name faces away from the carriageway');}
 {const east=stationStructures({buildings,parks,roads,index,tile:()=>t.array},[{...place,signFaces:[1,0]}]).roofs[0].sign,west=stationStructures({buildings,parks,roads,index,tile:()=>t.array},[{...place,signFaces:[-1,0]}]).roofs[0].sign;assert.ok(east.out[0]>.9&&west.out[0]<-.9,'on the end the place says it faces');}
 // the game's side
 const tiles=[{file:'t.pack',parts:t.parts.map(p=>({...p}))}],bs=buildings.map(b=>({...b})),n=markStations(tiles,r,bs);
 assert.equal(n,r.hide.length);assert.ok(tiles[0].parts[0].duplicate&&!tiles[0].parts[1].duplicate);assert.ok(bs.find(b=>b.id==='stair').station&&!bs.find(b=>b.id==='stair').gone,'a way down is drawn by station.js and its footprint stays solid');assert.ok(bs.find(b=>b.id==='model-kk-block-0').gone,'the block\'s outline is gone');assert.ok(!bs.find(b=>b.id==='house').station);
 const s=createStationStructures(r,bs,()=>2);const names=s.group.children.map(m=>m.name);for(const k of ['concrete','soffit','sedum','steel','glass','tower','tread','riser','wellWall','passage','passFloor','lampWarm','hallWall','dark'])assert.ok(names.includes('Station '+k),k); // a way down has steps with darker risers, lit walls with lamps and lamps, and a way on with a floor running into the dim, not a dark slab (after Daniel's photograph of the stair: "this goes down lower btw")
 assert.ok(WELL.deep>=4.8&&WELL.deep<=5.6,'some five metres down');{const deep=r.wells.map(w=>w.steps*WELL.rise);assert.ok(Math.max(...deep)<=WELL.deep+.01);}
 {const src=fs.readFileSync('src/station.js','utf8');assert.match(src,/const q=at\(end-\.03,0,lintel\+\.3\);wayOn\.push\(\{text:w\.sign\?/,'the board that points both ways hangs on the wall over the way on');assert.ok(!/const T=L\.passage/.test(src),'no passage straight on to a wall ("I dont want to see that wall at the end")');
  // at the foot a hall across, open left and right; on the wall faced, poster boards low enough to be seen from the street
  assert.ok(s.posters.length>=r.wells.length&&s.posters.length<=r.wells.length*4,s.posters.length+' poster boards at '+r.wells.length+' stairs');for(const q of s.posters){assert.ok(q.y-q.h/2>q.floor+.1&&q.y+q.h/2<q.floor+1.55,'a board within the metre and a half of wall that is seen from above');assert.ok(q.k>=0&&q.k<ADVERTS.length);}
  assert.ok(ADVERTS.length>=5&&new Set(ADVERTS.map(a=>a[2])).size===ADVERTS.length,'made-up adverts, each its own');
  // over the way on a wall from the ground down to the opening, at every stair (one comment too many once took it away: the sea showed over the board)
  for(const w of r.wells){const [cx,cz]=w.at,ux=Math.cos(w.yaw),uz=Math.sin(w.yaw),b=w.half[1];let low=Infinity,high=-Infinity;for(const m of s.group.children.filter(c=>c.name==='Station concrete')){const p=m.geometry.attributes.position;for(let i=0;i<p.count;i+=3){const v=[0,1,2].map(k=>[(p.getX(i+k)-cx)*ux+(p.getZ(i+k)-cz)*uz,-(p.getX(i+k)-cx)*uz+(p.getZ(i+k)-cz)*ux,p.getY(i+k)]);
     if(v.every(q=>Math.abs(q[1])<=b+.01&&Math.abs(q[0]-v[0][0])<.01&&q[0]>0)&&Math.max(...v.map(q=>q[1]))-Math.min(...v.map(q=>q[1]))>b){low=Math.min(low,...v.map(q=>q[2]));high=Math.max(high,...v.map(q=>q[2]));}}}
   if(w.steps*WELL.rise>3)assert.ok(high>=2-.01&&low<2-1.5,'the wall over the way on at '+w.at+': from '+high.toFixed(2)+' down to '+low.toFixed(2));}assert.ok(LOOK.cross>=5&&LOOK.landing>=2.4&&LOOK.landing<=3.4);assert.ok(!/P\.quad\('dark',at\(a-\.02/.test(src),'no dark slab at the foot of the stair');}
 assert.equal(s.obstacles.filter(o=>o.part==='pavilion').length,r.pavilions.length,'a pavilion is closed to feet: walkers went through the glass ("people go through the building there")');
 assert.equal(s.obstacles.length,r.roofs[0].posts.length+r.towers.filter(o=>!o.id).length+r.wells.length+r.pavilions.length,'columns, the cylinders with no footprint of their own, the wells and the pavilions are solid');
 assert.equal(s.wells.length,2,'the wells go to the ground\'s materials');assert.equal(s.obstacles.filter(o=>o.part==='column').length,r.roofs[0].posts.length);
 {const w=r.wells.find(o=>o.id==='stair'),tread=s.group.children.find(m=>m.name==='Station tread').geometry.attributes.position;let low=1e9;for(let i=0;i<tread.count;i++)low=Math.min(low,tread.getY(i));assert.ok(low<2-1.5,'the steps go down below the ground ('+(2-low).toFixed(2)+' m)');
  const o=s.obstacles.find(q=>q.part==='well');assert.ok(o.height>=1&&o.rings[0].length===4);}
 const top=s.group.children.find(m=>m.name==='Station sedum').geometry.attributes.position;assert.ok(Math.abs(top.getY(0)-(2+ROOF.clear+LOOK.deep+.015))<.01,'the planted top lies the roof\'s depth over the clear height');
});

test('a surveyed place is built from the survey: its towers, nothing from the rooms under the ground, a well under a bare roof',()=>{
 const place={name:'Test',at:[0,0],reach:150,tower:8.5,survey:{axis:[[-100,0],[100,0]],towerRadius:1.4,towers:[[-20,8,10.5],[70,9,12]],stale:['kk-huts'],wells:[{part:'kk-metro',rail:'glass'}]}};
 const bare=rounded(-70,-9,-46,9),shop=rounded(24,-12,56,12),buildings=[
  fp('room','train_station',rect(-10,-20,-2,-17)),fp('shaft','train_station',circle(10,-18,1.7,5)),fp('lift','elevator',rect(80,-20,82.8,-17.2)),fp('kiosk','retail',circle(40,0,5,12)),fp('house','apartments',rect(-30,30,10,50)),
  fp('model-kk-huts-0','model',rect(-5,5,0,10)),fp('model-kk-metro-0','model',rect(90,5,96,11))];
 const parks=[{id:'bare-roof',kind:'Nurmikko',rings:[bare]},{id:'shop-roof',kind:'Nurmikko',rings:[shop,circle(30,-4,.8,12)]}],roads=[{id:'r',kind:'Ajorata',rings:[rect(-200,-40,200,-28)],bbox:[-200,-40,200,-28]}];
 const t=tileOf([['kk-huts',-5,5,0,10,5.6],['kk-metro',90,5,96,11,1.5],['kk-osm-way-lift',80,-20,82.8,-17.2,5.4],['kk-pipe',45,-3,47,-1,5]]);t.parts[2].id='kk-lift';const index={tiles:[{file:'t.pack',parts:t.parts}]};
 const r=stationStructures({buildings,parks,roads,index,tile:()=>t.array},[place]);
 assert.deepEqual(r.towers.map(o=>[...o.at,o.h,o.r,o.bench]),[[-20,8,10.5,1.4,true],[70,9,12,1.4,true]],'the surveyed towers and no others: not the mapped shaft, not the hole in the roof, not the model\'s pipe');
 assert.deepEqual(r.gone,['room','shaft'],'what is mapped of the station away from its roofs lies under the ground');assert.ok(!r.skip.includes('room')&&!r.skip.includes('shaft'));
 const lift=r.pavilions.find(p=>p.id==='lift');assert.ok(lift&&lift.lift&&Math.abs(lift.h-5.4)<.01,'a lift is a glass box as high as the model has it');assert.ok(r.pavilions.find(p=>p.id==='kiosk').under);
 assert.ok(r.off.includes('kk-huts')&&r.hide.includes('t.pack:0'),'a block the survey says is gone is neither drawn nor a wall');
 const metro=r.wells.find(w=>w.part==='kk-metro');assert.ok(metro&&Math.hypot(metro.at[0]-93,metro.at[1]-8)<.05&&Math.abs(metro.half[0]-2.65)<.05,'the model\'s low block is the well it stands for');assert.ok(r.off.includes('kk-metro'));
 const under=r.wells.filter(w=>w.roof);assert.deepEqual(under.map(w=>w.roof),['bare-roof'],'a roof with nothing mapped under it covers a way down; a roof over a pavilion does not');
 {const stands=[];for(let x=-68;x<=-48;x+=2)for(let z=-7;z<=7;z+=2)stands.push([x,z]);assert.equal(stationStructures({buildings,parks,roads,index,tile:()=>t.array,furniture:stands},[place]).wells.filter(w=>w.roof).length,0,'a roof over nothing but bicycle stands covers a bed and no way down');
  const some=stationStructures({buildings,parks,roads,index,tile:()=>t.array,furniture:[[-58,0],[-58,1],[-57,-1]]},[place]).wells.find(w=>w.roof);assert.ok(some&&!inside(wellRing(some,WELL.clear),-58,0),'with a few stands in the middle the well stands beside them');}
 {const w=under[0];assert.equal(w.rail,'steel');assert.ok(Math.abs(w.yaw)<1e-6,'along the station');for(const q of wellRing(w))assert.ok(inside(inset(bare,WELL.fit),q[0],q[1]),'inside the roof with room to walk round');for(const [x,z] of r.roofs.find(o=>o.id==='bare-roof').posts)assert.ok(!inside(wellRing(w,.6),x,z),'no column in the well');}
 const bs=buildings.map(b=>({...b}));markStations([{file:'t.pack',parts:t.parts.map(p=>({...p}))}],r,bs);assert.ok(bs.find(b=>b.id==='room').gone&&bs.find(b=>b.id==='model-kk-huts-0').gone&&!bs.find(b=>b.id==='house').gone);
 const s=createStationStructures(r,bs,()=>0),names=s.group.children.map(m=>m.name);assert.ok(names.includes('Station slat')&&names.includes('Station slatB')&&names.includes('Station benchFoot'),'a surveyed tower has its round bench: timber slats in two tones on a dark foot ("benches at their base, going in a circle", Daniel, 25 Dec 2026)');
 assert.ok(LOOK.bench.out>=.5&&LOOK.bench.out<=.7&&LOOK.bench.seat>.4&&LOOK.bench.seat<.5&&LOOK.bench.under>.1,'a little wider than the glass, a seat\'s height, its edge over a shadow');
 {const sit=s.people.filter(q=>q.bench);assert.ok(sit.length>=1&&sit.every(q=>q.seated),'somebody sits on one');const tw=r.towers.filter(t=>t.bench);for(const q of sit){const t=tw.find(t=>Math.hypot(q.x-t.at[0],q.z-t.at[1])<t.r+LOOK.bench.out);assert.ok(t,'on the ring');const out=[q.x-t.at[0],q.z-t.at[1]],f=[-Math.sin(q.heading),-Math.cos(q.heading)];assert.ok(out[0]*f[0]+out[1]*f[1]>0,'facing away from the glass');}}
 assert.equal(s.eventPosters.filter(q=>q.r>1).length,EVENT_POSTER.n*r.towers.filter(t=>t.bench).length,'and carries posters of what is on in town round its glass ("irl the glass tubes have advertising on them", Daniel, 25 Dec 2026)');
 for(const q of s.eventPosters){assert.ok(q.k>=0&&q.k<EVENTS.length&&q.y1>q.y0);if(q.r>1)assert.ok(q.y0>=.9&&q.y1<3,'at eye height');}
 assert.ok(EVENT_POSTER.n*EVENT_POSTER.w<Math.PI*1.4,'a few posters: most of the glass stays clean, as on his photograph');assert.ok(new Set(EVENTS.map(e=>e[2])).size===EVENTS.length&&EVENTS.length>=6,'made-up events, each its own');assert.equal(s.obstacles.filter(o=>o.part==='tower').length,2);assert.equal(s.wells.length,2);
 const q=rectOf([[0,0],[6,0],[6,2],[0,2]]);assert.deepEqual(q.half,[3,1]);assert.ok(Math.abs(Math.sin(q.yaw))<1e-9);
});

test('the plaza: dark paving joined to the roofs, pale beds, lines that stop at a well, asphalt no lane reaches',()=>{
 // a strip of ground along the axis: paving from z=-10 to 30 (large slabs), a road beyond z=-10, a house at z>30, and a small patch of asphalt in the paving
 const tri=(x0,z0,x1,z1,y,c)=>[x0,y,z0,...c,x1,y,z0,...c,x1,y,z1,...c,x0,y,z0,...c,x1,y,z1,...c,x0,y,z1,...c],slab=[.74,.72,.64],tar=[.28,.34,.31];
 const a0=new Float32Array([...tri(-60,-10,60,30,.045,slab),...tri(-60,-20,60,-10,.07,tar),...tri(20,5,24,9,.07,tar),...tri(-60,-40,60,-20,.085,[.58,.56,.49])]);
 const tiles=new Map([['0_0',a0]]),get=k=>tiles.get(k)||null,set=(k,a)=>tiles.set(k,a);
 const place={name:'T',survey:{axis:[[-30,0],[30,0]],towers:[[0,10,10]],beds:[[[-20,12],[-10,12],[-10,22],[-20,22]]]}},roofs=[{place:'T',ring:[[-5,-4],[5,-4],[5,4],[-5,4]]}],wells=[{at:[0,0],yaw:0,half:[3,1.2]}];
 const kerbs=[[[20,5],[24,5],[24,9]],[[-60,-10],[0,-10],[60,-10]],[[24,9],[24,12],[40,12],[40,29.6],[40,40]]]; // round the patch; along the road; on from the patch across the plaza and out under the house
 const pz=plazaOf(place,{at:groundReader(get).at,roofs,houses:[[[-60,30.5],[60,30.5],[60,60],[-60,60]]],wells,kerbs});
 assert.ok(pz.in(10,20)&&pz.in(-25,-5),'the slabs joined to the roof');assert.ok(!pz.in(0,-15),'not the road');assert.ok(!pz.in(0,-30),'nor the pavement across it');assert.ok(pz.in(22,7),'the patch no lane reaches is plaza now');
 assert.equal(pz.orphans.length,1);assert.ok(Math.abs(pz.orphans[0].m2-16)<=8);
 assert.deepEqual(pz.noKerb,[[20,5],[24,5],[24,9],[24,12],[40,12]],'a kerb with the plaza on both sides is not laid: round the patch and on across the plaza; the row along the road keeps its points, and so does the point where the third row leaves the plaza');
 assert.equal(pz.beds.length,1);assert.ok(pz.inBed(-15,17)&&!pz.inBed(-20.2,12.2),'the bed with its corners cut');
 assert.ok(pz.lines.length>10);for(const [x1,z1,x2,z2] of pz.lines){assert.ok(Math.hypot(x2-x1,z2-z1)>=PLAZA.least-.02);for(const u of [.1,.5,.9]){const x=x1+(x2-x1)*u,z=z1+(z2-z1)*u;assert.ok(z>-10.6&&z<30.6,'on the plaza');assert.ok(!(Math.abs(x)<2.9&&Math.abs(z)<1.1),'not across the well');assert.ok(!pz.inBed(x,z)||!pz.inBed(x1,z1)||!pz.inBed(x2,z2),'not across a bed');}}
 const flat=pz.lines.filter(l=>Math.abs(l[1]-l[3])<.01),gaps=[...new Set(flat.map(l=>l[1]))].sort((p,q)=>p-q);assert.ok(Math.abs(gaps[1]-gaps[0]-PLAZA.lineA)<.01,'one family along the axis, '+PLAZA.lineA+' m apart');
 const p=paintPlaza(pz,get,set,['0_0']),at=groundReader(get).at;assert.ok(p.tris>0&&p.turned>0);
 const near=(c,d)=>Math.abs(c[2]-d[0])<.005&&Math.abs(c[3]-d[1])<.005;assert.ok(near(at(10,20),PLAZA.dark),'dark paving');assert.ok(near(at(-15,17),PLAZA.bed),'a pale bed');assert.ok(near(at(22,7),PLAZA.dark)&&at(22,7)[1]>=.044&&at(22,7)[1]<.052,'the patch is paving, slabs like the plaza round it');assert.ok(Math.abs(at(0,-15)[2]-tar[0])<.005,'the road is as it was');assert.ok(Math.abs(at(0,-30)[2]-.58)<.005,'and the pavement across it');
 {const again=plazaOf(place,{at,roofs,houses:[[[-60,30.5],[60,30.5],[60,60],[-60,60]]],wells,kerbs});assert.equal(paintPlaza(again,get,set,['0_0']).tris,0,'run again: nothing to do');assert.deepEqual(again.noKerb,pz.noKerb,'and the same kerb points, though the patch is paving now');assert.deepEqual(again.lines,pz.lines);}
});

test('the lawn under a roof takes the paving beside it',()=>{
 const tri=(x,z,y,c)=>[x,y,z,...c,x+2,y,z,...c,x,y,z+2,...c],a=new Float32Array([...tri(10,10,.01,[.3,.6,.2]),...tri(30,30,.05,[.7,.7,.7]),...tri(200,200,.01,[.3,.6,.2])]);
 const g=paveUnder([{ring:[[5,5],[20,5],[20,20],[5,20]]}],()=>a,['0_0']);
 assert.equal(g.triangles,1);assert.ok(Math.abs(a[1]-.05)<1e-6&&Math.abs(a[3]-.7)<1e-6,'height and colour of the slab');assert.ok(a[37]<GREEN,'a lawn elsewhere stays');
});

test('Copenhagen: Nørreport\'s six roofs, and the file the game loads is the one the rules give',()=>{
 const root='public/cities/copenhagen',gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;},data=expandCity(JSON.parse(gz(root+'/city.pack'))),index=JSON.parse(fs.readFileSync(root+'/buildings3d-index.json','utf8')),tiles=new Map();
 const tile=f=>{if(!tiles.has(f)){const b=gz(root+'/'+f);tiles.set(f,new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4)));}return tiles.get(f);};
 const furniture=JSON.parse(fs.readFileSync(root+'/furniture.json','utf8')).items.map(it=>[it.x,it.z]);
 const r=stationStructures({buildings:data.buildings,parks:data.parks,roads:data.roads,index,tile,furniture}),file=JSON.parse(fs.readFileSync(root+'/stations.json','utf8'));
 assert.equal(r.roofs.length,6);assert.ok(r.roofs.every(o=>o.place==='Nørreport'&&o.posts.length>=3));assert.equal(r.roofs.filter(o=>o.sign).length,1);
 {const big=r.roofs.reduce((a,b)=>b.area>a.area?b:a);assert.ok(big.sign&&big.sign.out[0]>.8&&big.sign.out[1]<0,'the name is on the largest roof, on the end that looks north-east down the plaza');}
 assert.deepEqual(file.roofs.map(o=>o.id),r.roofs.map(o=>o.id));assert.deepEqual(file.hide,r.hide);assert.deepEqual(file.off,r.off);assert.deepEqual(file.skip,r.skip);assert.deepEqual(file.towers,r.towers);assert.deepEqual(file.pavilions,r.pavilions);assert.deepEqual(file.stairs,r.stairs);assert.deepEqual(file.wells,r.wells);assert.deepEqual(file.gone,r.gone);
 // the survey (25 Dec): eleven towers read off the orthophoto, the mapped rooms under the ground make nothing, the site huts are gone
 const sv=PLACES[0].survey;assert.equal(sv.towers.length,11);assert.equal(r.towers.filter(t=>t.bench).length,11);assert.ok(r.towers.every(t=>!t.pipe));assert.ok(sv.towers.every(([x,z,h])=>h>=9&&h<=12.5&&Math.hypot(x+250,z+390)<PLACES[0].reach));
 for(const id of ['osm-way-642816853','osm-way-642816847','osm-way-642816859','osm-way-642816830','osm-way-642816846'])assert.ok(file.gone.includes(id),id+' is a room under the ground (the first is the "barrier" in the bus lane)');
 for(const id of ['kk--168--476','kk--161--483'])assert.ok(file.off.includes(id),id+': the "house on the bike path" and its neighbour are not in the photograph');
  // under the roofs, as looked up from the street (docs/places/norreport.md): the first version had a glass box where the big roof's stair goes down
 assert.deepEqual(r.wells.filter(w=>w.roof).map(w=>w.roof).sort(),['osm-relation-8904639','osm-way-225625922','osm-way-288367148','osm-way-501114636'],'a way down under the big roof, the fourth roof, the north roof and (by rule, unchecked) the second; none under the two that cover bicycles');
 {const big=r.wells.find(w=>w.roof==='osm-way-288367148'),roof=r.roofs.find(o=>o.id===big.roof);assert.ok(big.half[0]>=8&&big.rail==='steel','a long stair with a rail of steel bars');for(const q of wellRing(big))assert.ok(inside(roof.ring,q[0],q[1]),'under the roof');
  const ax=Math.atan2(-517+280,-127+347);assert.ok(Math.abs(Math.abs(big.yaw-ax)-Math.PI)<.01,'it starts at its north-east end');}
 assert.equal(r.wells.find(w=>w.roof==='osm-way-225625922').rail,'wall','the second roof\'s stair has a low wall of concrete round it (street view of Oct 2024)');
 assert.deepEqual(r.pavilions.filter(p=>p.ring).map(p=>p.id),['nørreport-metro-lift-nw'],'the city model\'s block at the head of that stair is no pavilion ("metro entrance should be there"); the one pavilion given by an outline is the metro\'s second lift');assert.ok(file.off.includes('kk--278--360'));
 assert.equal(r.pavilions.find(p=>p.id==='osm-way-642561049').kind,'kiosk');assert.equal(r.pavilions.find(p=>p.id==='osm-way-642561015').kind,'kiosk');assert.equal(r.pavilions.find(p=>p.id==='osm-way-642561053').kind,'toilets');
 {const lift=r.pavilions.find(p=>p.id==='osm-way-642818720');assert.ok(lift.lift&&lift.h===PAVILION.car&&!lift.under,'the lift under the big roof is a box of its own');}
 {const ducts=r.towers.filter(t=>t.duct),roof=r.roofs.find(o=>o.id==='osm-relation-8904639');assert.equal(ducts.length,3,'three ventilation ducts through the fourth roof');for(const d of ducts){assert.ok(inside(roof.ring,d.at[0],d.at[1]));assert.ok(d.h>roof.clear+ROOF.deep+1,'they stand out of it');}}
 assert.equal(r.bars.length,2);{const k=r.bars[1];assert.equal(k.name,'KLOKKEBAREN');assert.equal(k.id,'kk--138--284');assert.equal(k.clock,true);assert.ok(file.off.includes(k.id)&&!file.skip.includes(k.id),'Kultorvet\'s kiosk: the city model\'s round tower is not drawn and no longer solid (it has no mapped footprint to skip)');assert.ok(Math.abs(Math.hypot(...k.front)-1)<.01&&k.front[0]>.8,'it looks toward the fountain');assert.ok(Math.hypot(k.at[0]+138.4,k.at[1]+284.4)<.01&&k.r===1.5);}
 {const b=r.bars[0];assert.equal(b.name,'TÅRNBAREN');assert.ok(file.skip.includes(b.id)&&file.off.includes('kk-'+b.id),'the old telephone kiosk is no white tower');const [A,B]=sv.axis,l=Math.hypot(B[0]-A[0],B[1]-A[1]),nx=-(B[1]-A[1])/l,nz=(B[0]-A[0])/l,side=(b.at[0]-A[0])*nx+(b.at[1]-A[1])*nz;assert.ok((b.front[0]*nx+b.front[1]*nz)*side<-.9,'it looks out on the plaza');}
 assert.deepEqual(file.bars,r.bars);assert.equal(file.kiosk,PLACES[0].kiosk);assert.ok(!/7|eleven/i.test(file.kiosk),'a made-up name');
 for(const w of r.wells.filter(q=>q.roof))assert.ok(!furniture.some(f=>inside(wellRing(w,WELL.clear),f[0],f[1])),'no stand, bin or lamp in a well');assert.ok(r.wells.some(w=>w.sign==='METRO'&&w.rail==='wall'),'and the metro\'s stair, in the middle of Frederiksborggade');assert.ok(r.pavilions.some(p=>p.id==='osm-way-599459261'&&p.lift&&p.h>5),'with its lift');
 for(const w of r.wells)for(const t of r.towers)assert.ok(!inside(wellRing(w,1.5),t.at[0],t.at[1]),'no tower in a well');
 const keys=new Set(index.tiles.flatMap(t=>t.parts.map(p=>t.file+':'+p.start)));for(const k of file.hide)assert.ok(keys.has(k),k);
 const ids=new Set(data.buildings.map(b=>b.id));for(const o of [...file.pavilions,...file.stairs])assert.ok(o.ring||ids.has(o.id),o.id);
 for(const b of data.buildings)if(file.skip.includes(b.id)&&b.kind!=='model'&&!KIND.test(b.kind)&&!file.bars.some(q=>q.id===b.id)){const c=b.rings[0][0];assert.ok(r.roofs.some(o=>inside(o.ring,(b.bbox[0]+b.bbox[2])/2,(b.bbox[1]+b.bbox[3])/2)),b.id+' ('+b.kind+') is under a roof');}
 const dir=root+'/surfaces',load=k=>{const f=`${dir}/${k}.bin.pack`;if(!fs.existsSync(f))return null;const b=gz(f);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
 assert.equal(paveUnder(r.roofs,load,['-1_-2','-2_-1','-2_-2','-1_-1']).triangles,0,'no lawn left on the plaza under the roofs');
 assert.ok(SMALL.area<=200&&PLACES.length>=1);
 // the plaza in the ground tiles and the file
 const cache=new Map(),get=k=>{if(!cache.has(k))cache.set(k,load(k));return cache.get(k);},at=groundReader(get).at,near=(c,d)=>c&&Math.abs(c[2]-d[0])<.006&&Math.abs(c[3]-d[1])<.006;
 assert.ok(near(at(-176.6,-456),PLAZA.dark),'dark paving under the north-east roof');assert.ok(near(at(-155,-470),PLAZA.bed)&&near(at(-250,-358),PLAZA.bed),'pale beds');assert.ok(near(at(-156,-457.5),PLAZA.dark)&&at(-156,-457.5)[1]<.052,'the half-disc of asphalt at Tornebuskegade\'s end is paving');assert.ok(near(at(-278,-360),PLAZA.dark)&&at(-278,-360)[1]<.052,'kerbside paving in the plaza is slab paving too (a pale patch lay round the stair)');
 assert.equal(at(-188,-478)[0],'road','Nørre Voldgade is as it was');assert.ok(file.lines.length>200&&file.lineWidth===PLAZA.width);assert.ok(file.noKerb.length>=4&&file.noKerb.length<60&&file.noKerb.some(q=>Math.hypot(q[0]+156,q[1]+457.5)<3.2));
 const not=new Set([...r.skip,...r.gone]),offs=new Set(r.off),houses=data.buildings.filter(b=>b.rings?.[0]&&!not.has(b.id)&&!(b.kind==='model'&&offs.has((/^model-(.+)-\d+$/.exec(b.id)||[])[1]))).map(b=>b.rings[0]);
 const pz=plazaOf(PLACES[0],{at,roofs:r.roofs,houses,wells:r.wells,kerbs:data.kerbs.map(unpackRow)});assert.ok(pz.m2>9000&&pz.m2<16000,pz.m2+' m2 of plaza');assert.equal(pz.beds.length,8);assert.deepEqual(pz.lines,file.lines,'the lines in the file are the rules\'');assert.deepEqual(pz.noKerb,file.noKerb.slice(0,pz.noKerb.length));
 assert.deepEqual(file.noKerb,pz.noKerb,'only the plaza\'s own kerb points: the kerbs by the metro\'s hall, stair and box are read off the ground, and what lies inside those is left out there (scripts/kerb-edges.mjs structureRects)');
 assert.equal(paintPlaza(pz,get,(k,a)=>cache.set(k,a),['-1_-2','-2_-1','-2_-2','-1_-1','0_-2','-1_-3','-2_-3','0_-1','-3_-2']).tris,0,'the tiles are painted: run again, nothing to do');
 // the bicycle beds: sunk, and full of racks in rows ("all bikes are in 1 straight line. They should cover all that gray area, evently")
 assert.deepEqual(file.beds,pz.beds.map(b=>b.ring));assert.equal(file.bedDepth,BED.depth);const sheltered=file.shelters.map(ring=>file.roofs.find(q=>JSON.stringify(q.ring)===JSON.stringify(ring)));assert.deepEqual(file.racks,[...file.beds.flatMap(bedRacks),...sheltered.flatMap(shelterRacks)]);
 // the two roofs that only shelter bicycles (the south-west one and the fifth: street views of Apr 2026 and Sep 2024): racks in rows under them, clear of the columns, on the level
 {assert.deepEqual(sheltered.map(q=>q.id),['osm-way-225625921','osm-way-486296251']);for(const q of sheltered){const under=shelterRacks(q);assert.ok(under.length>=12&&under.length<60,q.id+': '+under.length+' racks');for(const [x,z] of under){assert.ok(inside(q.ring,x,z),'under the roof');assert.ok(!file.beds.some(b=>inside(b,x,z)),'not in a sunk bed');assert.ok(q.posts.every(c=>Math.hypot(c[0]-x,c[1]-z)>=SHELTER.post+BED.half-.01),'clear of a column');assert.ok(!file.wells.some(w=>inside(wellRing(w,.3),x,z)),'no stair there');}}}
 // the plaza's pale lines stop at the kerb line between plaza and cycle track, carried across Frederiksborggade's mouth ("you extended the checkered patters on the street", Daniel, 25 Dec: they ran 14 m out from the axis there, over the cycle track)
 {const A=[-347,-280],u=[.681,-.734],n=[.734,.681];let min=9;for(const l of file.lines)for(let k=0;k<=20;k++){const x=l[0]+(l[2]-l[0])*k/20,z=l[1]+(l[3]-l[1])*k/20,sv=(x-A[0])*u[0]+(z-A[1])*u[1],t=(x-A[0])*n[0]+(z-A[1])*n[1];if(sv>100&&sv<160)min=Math.min(min,t);}
  assert.ok(min>-12.6,'the lines reach '+(-min).toFixed(1)+' m toward the street at the mouth');assert.ok(file.lines.length>200&&file.lines.length<260);}
 // a kiosk is walked into: its mapped footprint is not what is solid ("I cannot enter this store", Daniel, 25 Dec)
 {const kiosks=file.pavilions.filter(q=>q.kind==='kiosk').map(q=>q.id),bs=[...kiosks,'osm-way-642561053'].map(id=>({id,kind:'retail'}));markStations([],file,bs);for(const b of bs){assert.equal(b.station,true);assert.equal(!!b.gone,kiosks.includes(b.id),b.id);}assert.equal(kiosks.length,2);}
 // Frederiksborggade's middle (Daniel, 25 Dec: "there are 2 buildings from the metro. One elevator and the stairs"): a box, a lift, the stair's mouth, the hall, a second lift, in a line
 {const u=[.823,.57],along=q=>q[0]*u[0]+q[1]*u[1],across=q=>-q[0]*u[1]+q[1]*u[0];const box=file.boxes.find(b=>b.h===1),stair=file.wells.find(w=>w.sign==='METRO'),[hall]=file.halls,lifts=file.pavilions.filter(p=>p.lift&&!p.dark),nw=lifts.find(p=>p.ring),se=lifts.find(p=>!p.ring);
  assert.equal(file.halls.length,1);assert.ok(box&&stair&&nw&&se);assert.equal(stair.rail,'wall');assert.ok(!file.wells.some(w=>w.part==='kk--273--404'),'no stair where the box stands');assert.ok(file.off.includes('kk--273--404'));
  const nwAt=nw.ring.reduce((t,q)=>[t[0]+q[0]/4,t[1]+q[1]/4],[0,0]),order=[nwAt,hall.at,stair.at,box.at].map(along);assert.deepEqual([...order].sort((p,q)=>p-q),order,'from Linnésgade to Nørre Voldgade: lift, hall, stair, box');
  for(const q of [nwAt,hall.at,stair.at,box.at])assert.ok(Math.abs(across(q)-across(hall.at))<1.2,'on one line down the middle of the street');
  assert.ok(Math.abs((along(hall.at)+hall.half[0])-(along(stair.at)-stair.half[0]))<.6,'the hall ends where the open stair begins');assert.ok(hall.half[0]>18&&hall.half[0]<24&&hall.h>1&&hall.h<1.4);
  const down=[Math.cos(stair.yaw),Math.sin(stair.yaw)];assert.ok(down[0]*u[0]+down[1]*u[1]<-.99,'the steps go down toward the north-west, under the hall');
  const src=fs.readFileSync('src/station.js','utf8');assert.match(src,/solidRing\(`station-hall-\$\{i\}`,ring,h\.h\+h\.roof,'hall'\)/);}
 // the low box of concrete beside the south-west roof (GeoDanmark's orthophoto; street view of Apr 2026)
 {assert.equal(file.boxes.length,2);const b=file.boxes.find(q=>q.h>1);assert.ok(b.h>=.8&&b.h<=1.4&&b.half[0]>4&&b.half[0]<7&&b.half[1]>1&&b.half[1]<2.2);const r1=file.roofs.find(q=>q.id==='osm-way-225625921');assert.ok(!inside(r1.ring,...b.at),'beside the roof, not under it');const c=r1.ring.reduce((t,q)=>[t[0]+q[0]/r1.ring.length,t[1]+q[1]/r1.ring.length],[0,0]);assert.ok(Math.hypot(c[0]-b.at[0],c[1]-b.at[1])<22);assert.ok(!file.racks.some(([x,z])=>Math.hypot(x-b.at[0],z-b.at[1])<1.5),'no rack in it');}
 {const mainSrc=fs.readFileSync('src/main.js','utf8'),stationSrc=fs.readFileSync('src/station.js','utf8');assert.match(mainSrc,/const beds=\[\.\.\.\(data\.stations\.beds\|\|\[\]\),\.\.\.\(data\.stations\.shelters\|\|\[\]\)\]\.map\(r=>\[r\]\);/,'the register\'s own racks under those roofs go, as in the beds');assert.match(stationSrc,/solidRing\(`station-box-\$\{i\}`,ring,b\.h,'box'\)/,'the box is solid');}
 {const items=JSON.parse(fs.readFileSync(root+'/furniture.json','utf8')).items,was=items.filter(it=>it.k==='bike-rack'&&file.beds.some(b=>inside(b,it.x,it.z))).length;assert.ok(file.racks.length>was*1.4&&file.racks.length<500,file.racks.length+' racks where the register has '+was);
  for(const [x,z] of file.racks)assert.ok(file.beds.some(b=>inside(b,x,z))||file.shelters.some(b=>inside(b,x,z)),'a rack in a bed or under a bicycle roof');const one=bedRacks(file.beds[0]),rows=new Set(one.map(([x,z])=>{const rc=rectOf(file.beds[0]);return Math.round((-(x-rc.at[0])*Math.sin(rc.yaw)+(z-rc.at[1])*Math.cos(rc.yaw))*10);}));assert.ok(rows.size>=4,rows.size+' rows across the first bed');}
});

test('the game loads the file, leaves the parts out and draws the structures',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),prep=fs.readFileSync('src/main-parts.js','utf8');
 assert.match(prep,/markStations\(roofIndex\.tiles,st,data\.buildings\);data\.stations=st/);assert.match(main,/if\(b\.station\)continue;/);assert.match(main,/createStationStructures\(data\.stations,data\.buildings,groundAt\)/);
 assert.match(main,/\['stations\.json','kerb-joins\.json','lane-ground\.json'/,'fetched ahead with the other era\'s files');assert.match(main,/return b\.gone\|\|/,'a block that is not drawn is no wall');
 assert.match(main,/cutPits\(ground\.material\);cutPits\(surfaceMaterial\);/,'the ground\'s two materials leave the wells out');assert.match(main,/setPits\(st\.wells\);data\.stationSolids=st\.obstacles\.filter\(o=>o\.part!=='column'\);/);assert.match(main,/\}else setPits\(\[\]\);/);
 assert.match(main,/stationPeople=createInstancedPeople\(sp,\{name:'Station kiosk staff and customers'/,'staff and customers in the kiosks');assert.match(main,/stationPeople\?\.update\(dt,car\);/);
 assert.match(main,/data\.stationDoors=st\.doors;/);assert.match(main,/shopSpurs\(walkerWalks\|\|mobilityData\.walks,data\.stationDoors\)/,'walkers go in at the kiosks\' doors');
 assert.match(main,/sinkBeds\(sj\.beds,\{depth:sj\.bedDepth,slope:sj\.bedSlope\}\)/,'the beds are sunk before anything is laid on the ground');assert.match(main,/mapped\.items\.push\(\.\.\.data\.stations\.racks\.map\(/,'and filled with racks in rows');
 assert.match(main,/houses=\[\.\.\.data\.buildings\.filter\(b=>!undrawnFootprint\(b\)\),\.\.\.\(data\.stationSolids\|\|\[\]\)\]/,'walkers\' paths through a well, a tower or the lift are dropped');
 assert.match(main,/laidKerbs\(data\.kerbs,\{[^}]*noKerb:data\.stations\?\.noKerb/,'no kerb where the plaza is laid level');assert.match(prep,/if\(gone\.has\(b\.id\)\)b\.station=b\.gone=true;/);
});

test('a kiosk is fitted out: a way in, a counter with staff, shelves, fridges, its name; the old telephone kiosk is a small bar',()=>{
 const root='public/cities/copenhagen',gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;},data=expandCity(JSON.parse(gz(root+'/city.pack'))),file=JSON.parse(fs.readFileSync(root+'/stations.json','utf8'));
 const s=createStationStructures(file,data.buildings,()=>0),names=s.group.children.map(m=>m.name);
 for(const k of ['poster','floor','counter','shelf','fridge','goodsA','frost','duct','barBody','copper','awning'])assert.ok(names.includes('Station '+k),k);
 assert.equal(s.doors.length,2,'a door for each kiosk');const kiosks=s.obstacles.filter(o=>o.part==='pavilion'&&s.doors.some(d=>Math.hypot(d.in[0]-(o.bbox[0]+o.bbox[2])/2,d.in[1]-(o.bbox[1]+o.bbox[3])/2)<6));assert.equal(kiosks.length,2);
 for(const d of s.doors){const k=kiosks.find(o=>inside(o.rings[0],(o.bbox[0]+o.bbox[2])/2-(d.in[0]-d.out[0])*.9,(o.bbox[1]+o.bbox[3])/2-(d.in[1]-d.out[1])*.9)||true);assert.ok(!kiosks.some(o=>inside(o.rings[0],d.in[0],d.in[1])),'the way to the counter is open');assert.ok(!kiosks.some(o=>inside(o.rings[0],d.out[0],d.out[1])),'and the door\'s outside');
  const mid=[(d.in[0]+d.out[0])/2,(d.in[1]+d.out[1])/2];assert.ok(!kiosks.some(o=>inside(o.rings[0],mid[0],mid[1])),'through the door');assert.ok(k);}
 const staff=s.people.filter(p=>p.staff),guests=s.people.filter(p=>!p.staff);assert.ok(staff.length>=3&&guests.length>=6,staff.length+' staff, '+guests.length+' customers');assert.ok(s.people.every(p=>p.walking===false&&Number.isFinite(p.heading)));
 for(const p of s.people.filter(q=>q.staff))assert.ok(s.obstacles.some(o=>(o.part==='pavilion'||o.part==='bar')&&inside(o.rings[0],p.x,p.z)),'staff stand inside, behind the counter');
 const bar=s.obstacles.find(o=>o.part==='bar');assert.ok(bar&&bar.height>2.5);assert.equal(s.obstacles.filter(o=>o.part==='table').length,4,'two café tables beside each bar');assert.equal(s.obstacles.filter(o=>o.part==='bar').length,2);
 const signs=s.group.children.filter(m=>m.name==='Kiosk name');assert.ok(signs.length===0||signs.length===12,'the names (none without a page to draw them on)');assert.match(fs.readFileSync('src/station.js','utf8'),/for\(const text of new Set\(signs\.filter\(q=>!!q\.bar===bar\)\.map\(q=>q\.text\)\)\)/,'a board for each name: the second bar carried the first one\'s');
});

// Daniel at Nørreport, 27 Dec 2026: "you need to make the other entry to the metro, going on stroget. And you also forgot to add the S train
// symbol and the M from metro in all the entries".
test('the metro\'s way down in the pedestrian street, and a plain S and a plain M on a post at the head of every way down',()=>{
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/stations.json','utf8')),pl=PLACES.find(q=>q.name==='Nørreport'),sv=pl.survey;
 assert.equal(sv.open.length,1);assert.equal(sv.signs,'SM');const o=sv.open[0],w=file.wells.find(q=>q.open);assert.ok(w,'in the file the game loads');
 assert.deepEqual(w.at,o.at);assert.deepEqual(w.half,[5,1.7]);assert.equal(w.rail,'glass');assert.equal(w.sign,'METRO');assert.ok(!w.roof&&!w.on&&!w.id,'in the open street: no roof, no hall, no mapped footprint');
 assert.ok(Math.abs(Math.cos(w.yaw)-o.down[0])<.01&&Math.abs(Math.sin(w.yaw)-o.down[1])<.01&&o.down[0]<0&&o.down[1]<0,'the steps go down toward Nørre Voldgade (north-west)');assert.equal(w.steps,24,'two runs with a landing, four metres down');
 // it lies in the pedestrian street's north-east half: between the two fronts (shops.json), nearer VOLDENS KAFFE's, with room to pass on both sides
 const shops=JSON.parse(fs.readFileSync('public/cities/copenhagen/shops.json','utf8')).shops,ne=shops.find(q=>q.name==='VOLDENS KAFFE'&&q.out[1]>0),sw=shops.find(q=>q.name==='SAFT & KRAFT'),off=(q,p)=>(p[0]-q.a[0])*q.out[0]+(p[1]-q.a[1])*q.out[1];
 for(const p of wellRing(w)){assert.ok(off(ne,p)>1.5,'clear of the north-east fronts: '+off(ne,p).toFixed(2));assert.ok(off(sw,p)>4.5,'and the wider way past on the south-west side: '+off(sw,p).toFixed(2));}
 assert.ok(Math.abs(off(ne,w.at)+off(sw,w.at)-14.6)<.5,'the street is 14.6 m from front to front there');
 const pack=expandCity(JSON.parse((b=>b[0]===0x1f?zlib.gunzipSync(b):b)(fs.readFileSync('public/cities/copenhagen/city.pack'))));
 for(const p of [...wellRing(w,.3),w.at]){assert.ok(!pack.roads.some(r=>!/Koroke/.test(r.kind||'')&&inside(r.rings[0],p[0],p[1])),'on no carriageway');assert.ok(!pack.buildings.some(b=>b.rings?.[0]&&inside(b.rings[0],p[0],p[1])),'in no house');}
 // the letters: Nørreport's ways down lead to both, a way down that is no surveyed place's is the metro's
 for(const q of file.wells){const here=Math.hypot(q.at[0]-pl.at[0],q.at[1]-pl.at[1])<=pl.reach;assert.equal(q.signs,here?'SM':'M',JSON.stringify(q.at));}assert.equal(file.wells.filter(q=>q.signs==='SM').length,6);
 const st=createStationStructures(file,pack.buildings,()=>0),S=LOOK.sign;assert.equal(st.plates.length,file.wells.reduce((n,q)=>n+q.signs.length,0));assert.deepEqual(Object.keys(SIGN_PLATES).sort(),['M','S']);
 for(const [n,q] of file.wells.entries()){const mine=st.plates.filter(p=>p.well===n);assert.deepEqual(mine.map(p=>p.letter).join(''),q.signs);const ux=Math.cos(q.yaw),uz=Math.sin(q.yaw);
  for(const p of mine){const l=(p.x-q.at[0])*ux+(p.z-q.at[1])*uz,t=-(p.x-q.at[0])*uz+(p.z-q.at[1])*ux;assert.ok(Math.abs(l+q.half[0])<.01,'at the head of the stair');assert.ok(Math.abs(t)>q.half[1]&&Math.abs(t)<q.half[1]+S.plate,'beside the opening, not over the steps');
   assert.ok(p.y-S.plate/2>2.3&&p.y+S.plate/2<=S.post+.01,'over the heads, on the post');assert.ok(Math.abs(p.out[0]-ux)<1e-9&&Math.abs(p.out[1]-uz)<1e-9,'read from both ways along the stair');}
  if(mine.length>1)assert.ok(mine[0].y-mine[1].y>=S.plate,'one over the other');}
 const src=fs.readFileSync('src/station.js','utf8');assert.match(src,/for\(const turn of \[0,Math\.PI\]\)\{const m=new THREE\.Mesh\(new THREE\.PlaneGeometry\(q\.size,q\.size\),material\)/,'a face to each side');assert.match(src,/g\.fillText\(letter,64,70\)/,'a plain letter, nothing else on the plate');
});

test('the stairs\' outlines: footways are led round them',async()=>{
 // Daniel's helper, 27 Dec 2026: walkers crossed the head of the metro's stair in the pedestrian Frederiksborggade, half a metre inside its opening
 const {wellRings}=await import('../src/station.js'),{walksRound}=await import('../src/mobility-pack.js');
 assert.deepEqual(wellRings([{part:'well',rings:[[[0,0],[1,0],[1,1],[0,1]]]},{part:'pavilion',rings:[[[5,5],[6,5],[6,6]]]},{part:'well'}]),[[[0,0],[1,0],[1,1],[0,1]]]);assert.deepEqual(wellRings(null),[]);
 const ring=[[-5.2,-1.9],[5.2,-1.9],[5.2,1.9],[-5.2,1.9]],edge=(from,to,points)=>({from,to,points,length:Math.hypot(points.at(-1)[0]-points[0][0],points.at(-1)[1]-points[0][1])});
 const walks={edges:[edge(0,1,[[-4.7,-9],[-4.7,9]]),edge(1,0,[[-4.7,9],[-4.7,-9]])]};assert.ok(walksRound(walks,[ring])>=1,'the footway that clipped the stair\'s head is bent');
 const inside=(x,z)=>x>-5.2&&x<5.2&&z>-1.9&&z<1.9;for(const e of walks.edges)for(let i=1;i<e.points.length;i++){const [a,b]=[e.points[i-1],e.points[i]];for(let t=0;t<=1;t+=.05)assert.ok(!inside(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t),'no part of it inside the stair');}
 const main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(main,/walksRound\(walkerWalks,\[\.\.\.bedRings\(data\.stations\)\.map\(b=>b\.ring\),\.\.\.wellRings\(data\.stationSolids\)/);
});
