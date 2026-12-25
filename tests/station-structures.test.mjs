import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import zlib from 'node:zlib';
import {stationStructures,paveUnder,isRound,roundness,inset,hull,ringArea,inside,KIND,SMALL,TOWER,ROOF,PLACES,GREEN} from '../scripts/station-structures.mjs';
import {createStationStructures,LOOK} from '../src/station.js';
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

test('station footprints become towers, stair heads and pavilions; station buildings stay houses',()=>{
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
 assert.deepEqual(r.stairs.map(o=>o.id).sort(),['boxed','stair'],'a small footprint is a stair head, also where an OpenStreetMap box stands at the default 12 m');
 const pv=Object.fromEntries(r.pavilions.map(o=>[o.id,o]));assert.equal(pv.drum.under,true);assert.equal(pv.drum.h,ROOF.clear,'a pavilion under a roof reaches it');assert.equal(pv.shop.under,true,'whatever is mapped under a roof is a pavilion');assert.ok(pv.lift&&!pv.lift.under);
 for(const id of ['hall','named','modelled','old','house'])assert.ok(!r.skip.includes(id),id+' stays a house');
 assert.ok(r.hide.includes('t.pack:0'),'the model\'s block for the roof is not drawn');assert.ok(!r.hide.includes('t.pack:6'),'a tall part under the outline is');assert.ok(r.off.includes('kk-block'),'and the block is no wall any more');
 assert.ok(r.roofs[0].sign&&r.roofs[0].sign.text==='TEST STATION');{const s=r.roofs[0].sign,mx=(s.a[0]+s.b[0])/2+s.out[0]*7,mz=(s.a[1]+s.b[1])/2+s.out[1]*7;assert.ok(!(mz>14&&mz<26),'the name faces away from the carriageway');}
 {const east=stationStructures({buildings,parks,roads,index,tile:()=>t.array},[{...place,signFaces:[1,0]}]).roofs[0].sign,west=stationStructures({buildings,parks,roads,index,tile:()=>t.array},[{...place,signFaces:[-1,0]}]).roofs[0].sign;assert.ok(east.out[0]>.9&&west.out[0]<-.9,'on the end the place says it faces');}
 // the game's side
 const tiles=[{file:'t.pack',parts:t.parts.map(p=>({...p}))}],bs=buildings.map(b=>({...b})),n=markStations(tiles,r,bs);
 assert.equal(n,r.hide.length);assert.ok(tiles[0].parts[0].duplicate&&!tiles[0].parts[1].duplicate);assert.ok(bs.find(b=>b.id==='stair').station&&!bs.find(b=>b.id==='stair').gone,'a stair head is drawn by station.js and stays solid');assert.ok(bs.find(b=>b.id==='model-kk-block-0').gone,'the block\'s outline is gone');assert.ok(!bs.find(b=>b.id==='house').station);
 const s=createStationStructures(r,bs,()=>2);const names=s.group.children.map(m=>m.name);for(const k of ['concrete','soffit','sedum','steel','glass','stone','tower'])assert.ok(names.includes('Station '+k),k);
 assert.equal(s.obstacles.length,r.roofs[0].posts.length+r.towers.filter(o=>!o.id).length,'columns and the cylinders with no footprint of their own are solid');
 const top=s.group.children.find(m=>m.name==='Station sedum').geometry.attributes.position;assert.ok(Math.abs(top.getY(0)-(2+ROOF.clear+LOOK.deep+.015))<.01,'the planted top lies the roof\'s depth over the clear height');
});

test('the lawn under a roof takes the paving beside it',()=>{
 const tri=(x,z,y,c)=>[x,y,z,...c,x+2,y,z,...c,x,y,z+2,...c],a=new Float32Array([...tri(10,10,.01,[.3,.6,.2]),...tri(30,30,.05,[.7,.7,.7]),...tri(200,200,.01,[.3,.6,.2])]);
 const g=paveUnder([{ring:[[5,5],[20,5],[20,20],[5,20]]}],()=>a,['0_0']);
 assert.equal(g.triangles,1);assert.ok(Math.abs(a[1]-.05)<1e-6&&Math.abs(a[3]-.7)<1e-6,'height and colour of the slab');assert.ok(a[37]<GREEN,'a lawn elsewhere stays');
});

test('Copenhagen: Nørreport\'s six roofs, and the file the game loads is the one the rules give',()=>{
 const root='public/cities/copenhagen',gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;},data=expandCity(JSON.parse(gz(root+'/city.pack'))),index=JSON.parse(fs.readFileSync(root+'/buildings3d-index.json','utf8')),tiles=new Map();
 const tile=f=>{if(!tiles.has(f)){const b=gz(root+'/'+f);tiles.set(f,new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4)));}return tiles.get(f);};
 const r=stationStructures({buildings:data.buildings,parks:data.parks,roads:data.roads,index,tile}),file=JSON.parse(fs.readFileSync(root+'/stations.json','utf8'));
 assert.equal(r.roofs.length,6);assert.ok(r.roofs.every(o=>o.place==='Nørreport'&&o.posts.length>=3));assert.equal(r.roofs.filter(o=>o.sign).length,1);
 {const big=r.roofs.reduce((a,b)=>b.area>a.area?b:a);assert.ok(big.sign&&big.sign.out[0]>.8&&big.sign.out[1]<0,'the name is on the largest roof, on the end that looks north-east down the plaza');}
 assert.deepEqual(file.roofs.map(o=>o.id),r.roofs.map(o=>o.id));assert.deepEqual(file.hide,r.hide);assert.deepEqual(file.off,r.off);assert.deepEqual(file.skip,r.skip);assert.deepEqual(file.towers,r.towers);assert.deepEqual(file.pavilions,r.pavilions);assert.deepEqual(file.stairs,r.stairs);
 const keys=new Set(index.tiles.flatMap(t=>t.parts.map(p=>t.file+':'+p.start)));for(const k of file.hide)assert.ok(keys.has(k),k);
 assert.ok(file.stairs.some(s=>s.id==='osm-way-642816853'),'the brick box of the screenshot is a stair head');
 const ids=new Set(data.buildings.map(b=>b.id));for(const o of [...file.pavilions,...file.stairs])assert.ok(o.ring||ids.has(o.id),o.id);
 for(const b of data.buildings)if(file.skip.includes(b.id)&&b.kind!=='model'&&!KIND.test(b.kind)){const c=b.rings[0][0];assert.ok(r.roofs.some(o=>inside(o.ring,(b.bbox[0]+b.bbox[2])/2,(b.bbox[1]+b.bbox[3])/2)),b.id+' ('+b.kind+') is under a roof');}
 const dir=root+'/surfaces',load=k=>{const f=`${dir}/${k}.bin.pack`;if(!fs.existsSync(f))return null;const b=gz(f);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
 assert.equal(paveUnder(r.roofs,load,['-1_-2','-2_-1','-2_-2','-1_-1']).triangles,0,'no lawn left on the plaza under the roofs');
 assert.ok(SMALL.area<=200&&PLACES.length>=1);
});

test('the game loads the file, leaves the parts out and draws the structures',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),prep=fs.readFileSync('src/main-parts.js','utf8');
 assert.match(prep,/markStations\(roofIndex\.tiles,st,data\.buildings\);data\.stations=st/);assert.match(main,/if\(b\.station\)continue;/);assert.match(main,/createStationStructures\(data\.stations,data\.buildings,groundAt\)/);
 assert.match(main,/\['stations\.json','kerb-joins\.json','lane-ground\.json'/,'fetched ahead with the other era\'s files');assert.match(main,/return b\.gone\|\|/,'a block that is not drawn is no wall');
});
