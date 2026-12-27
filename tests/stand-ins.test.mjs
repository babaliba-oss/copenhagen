// Footprints outside the 3D model that are no house: a column and the sheds (src/copenhagen/stand-ins.js, main.js "Unmodelled houses").
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import zlib from 'node:zlib';
import {SHED,PAVILION,COLUMN,isShed,isColumn,columnGeometry,seenFootprints} from '../src/copenhagen/stand-ins.js';
import {expandCity} from '../src/city-pack.js';
const fp=(kind,height,w,more={})=>({kind,height,bbox:[0,0,w,w],...more});

// The Liberty Column on Vesterbrogade stood as a grey house 9 m square and 10 m high with windows (the robot helper's picture, 27 Dec 2026).
test('a footprint named a column is a column: steps, a pedestal, a tapering shaft with a point, 20 m unless it has a height',()=>{
 for(const n of ['Frihedsstøtten','Obelisken','Reformationsstøtte','Søjlen'])assert.ok(isColumn({name:n}),n);for(const n of ['','Støttens Bageri','Codanhus',undefined])assert.ok(!isColumn({name:n}),String(n));
 const b={name:'Frihedsstøtten',kind:'yes',height:10,bbox:[-803.6,640.4,-794.4,649.6]},g=columnGeometry(b,1.2);g.computeBoundingBox();const {min,max}=g.boundingBox;
 assert.ok(Math.abs(min.y-1.2)<1e-6&&Math.abs(max.y-(1.2+COLUMN.height))<1e-6,'from the ground to 20 m');assert.ok(min.x>=-803.61&&max.x<=-794.39&&min.z>=640.39&&max.z<=649.61,'inside its footprint');
 assert.ok(g.attributes.color&&g.attributes.normal&&!g.attributes.uv);const pos=g.attributes.position;let lowW=0,highW=0;for(let i=0;i<pos.count;i++){const y=pos.getY(i)-1.2,d=Math.abs(pos.getX(i)+799);if(y<.5)lowW=Math.max(lowW,d);if(y>10)highW=Math.max(highW,d);}
 assert.ok(lowW>4.5,'the steps fill the footprint');assert.ok(highW<1.2,'the shaft is slim: '+highW.toFixed(2));
 const tall=columnGeometry({...b,height:31},0);tall.computeBoundingBox();assert.ok(Math.abs(tall.boundingBox.max.y-31)<1e-6,'a height of its own is kept');
});

// Two 5 m footprints at the school yard's corner on Bådsmandsstræde stood as a yellow and a grey little house with windows.
test('a small footprint with no name and no house\'s height is a shed: low, no windows, a shed\'s colours',()=>{
 assert.ok(isShed(fp('yes',10,5))&&isShed(fp('shed',3,3))&&isShed(fp('yes',4.2,5))&&isShed(fp(undefined,10,6))&&isShed(fp('garages',10,6)));
 assert.ok(!isShed(fp('yes',10,7)),'49 m2: a small house');assert.ok(!isShed(fp('yes',7.3,5)),'a height of its own over 4.5 m');assert.ok(!isShed(fp('kiosk',3,4))&&!isShed(fp('toilets',10,4)),'pavilions keep their look');
 assert.ok(!isShed(fp('apartments',10,6))&&!isShed(fp('retail',10,5)),'a kind that says house');assert.ok(!isShed(fp('yes',10,5,{name:'Vagten'})),'a named one');
 assert.ok(SHED.height<3.2,'under the height from which the wall shader paints a row of windows');assert.match(fs.readFileSync('src/facade-grain.js','utf8'),/exists=max\(exists,step\(3\.2,vRel\.y\)/);
 assert.ok(PAVILION.test('kiosk')&&!PAVILION.test('yes'));
});

test('Copenhagen: the Liberty Column is the one column; 700 and more sheds; the game draws both',()=>{
 let b=fs.readFileSync('public/cities/copenhagen/city.pack');if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const data=expandCity(JSON.parse(b));
 const out=data.buildings.filter(x=>!x.station&&!(x.cover>=.5)&&!/^(roof|construction|carport|bridge)$/.test(x.kind||''));
 const cols=out.filter(isColumn);assert.deepEqual(cols.map(c=>c.id),['osm-way-27226058']);assert.equal(cols[0].name,'Frihedsstøtten');
 const sheds=out.filter(isShed);assert.ok(sheds.length>=700&&sheds.length<=820,'sheds: '+sheds.length);for(const id of ['osm-way-653464604','osm-way-653464605'])assert.ok(sheds.some(s=>s.id===id),'the two at the school yard\'s corner');
 const main=fs.readFileSync('src/main.js','utf8');
 assert.match(main,/if\(city\.era!==1760&&isColumn\(b\)\)\{columns\.push\(columnGeometry\(b,footprintBase\(b\.rings\)\)\);continue;\}/);
 assert.match(main,/shed=city\.era!==1760&&isShed\(b\);/);assert.match(main,/const h=shed\?SHED\.height:pavilion\|\|area<30\?/);assert.match(main,/mesh\.name='Columns'/);
});

// Round 42 (27 Dec 2026): Sankt Petri's churchyard wall on Sankt Peders Stræde (old red brick under red pantiles, street view Oct 2024)
// stood as a pale grey box on a shed's footprint; the Gymnasium's red brick yard wall as two dark sheds (street view Aug 2021).
test('a footprint that was looked at is what was seen: its colours and its height, nothing in it',()=>{
 const b=[{id:'a'},{id:'b'},{id:'c'}];
 assert.equal(seenFootprints(b,{footprints:{a:{wall:'#8C5642',roof:'#9a4a32',height:3},b:{wall:'red'},c:{wall:'#102030'},d:{wall:'#ffffff'}}}),2);
 assert.deepEqual(b[0].seen,{wall:'#8c5642',roof:'#9a4a32',height:3});assert.equal(b[1].seen,undefined,'a bad colour sets nothing');assert.deepEqual(b[2].seen,{wall:'#102030',roof:'#102030'},'no top colour: the wall\'s');
 assert.equal(seenFootprints(b,null),0);assert.equal(seenFootprints(null,{footprints:{}}),0);
 let pack=fs.readFileSync('public/cities/copenhagen/city.pack');if(pack[0]===0x1f&&pack[1]===0x8b)pack=zlib.gunzipSync(pack);const data=expandCity(JSON.parse(pack)),file=JSON.parse(fs.readFileSync('public/cities/copenhagen/house-colours.json','utf8'));
 const F=Object.entries(file.footprints);assert.ok(F.length>=3);const drawn=x=>!x.station&&!(x.cover>=.5)&&!/^(roof|construction|carport|bridge)$/.test(x.kind||'');
 for(const [id,f] of F){const fp=data.buildings.find(x=>x.id===id);assert.ok(fp,id+' is a footprint of the pack');assert.ok(drawn(fp),id+' is one the game draws itself (outside the model)');assert.match(f.wall,/^#[0-9a-f]{6}$/);assert.ok(f.height>1&&f.height<6,'a wall or a shed');assert.ok(f.what?.length>10&&/street view|photograph|Daniel/.test(f.seen||''),id+' says what was seen and where');}
 assert.equal(seenFootprints(data.buildings,file),F.length);const wall=data.buildings.find(x=>x.id==='osm-way-653420530').seen,rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
 assert.ok(rgb(wall.wall)[0]>rgb(wall.wall)[1]+.15,'Sankt Petri\'s wall is red brick');assert.equal(wall.height,3);
 const main=fs.readFileSync('src/main.js','utf8'),mp=fs.readFileSync('src/main-parts.js','utf8');
 assert.match(main,/const seen=city\.era!==1760&&b\.seen\|\|null,H=seen\?\.height\?\?\(seen\?SHED\.height:h\);/);assert.match(main,/depth:H,bevelEnabled:false/);assert.match(main,/rel\[i\*2\+1\]=seen\?0:h;/,'no storey for the shader\'s windows');assert.match(main,/new THREE\.Color\(seen\?\.wall\|\|b\.wall\|\|/);
 assert.match(mp,/seenFootprints\(data\.buildings,await json\(dataUrl\('house-colours\.json'\)\)/);
});
