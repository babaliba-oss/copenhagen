import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {outsideModel,ringArea,laneDistance,sharedWall,wallNeighbours,footprintClass,eavesHeight,measuredTable,estimate,unmodelledBuildings,quantile,CELL,FEW,DISTRICT,GROW,DEFAULT,STREET,JOIN,LEAST,SPREAD,PIECE} from '../scripts/unmodelled-buildings.mjs';
import {markUnmodelled} from '../src/main-parts.js';
import {ensurePartColours,partColours,BLOCK_WALLS,BLOCK_ROOFS} from '../src/shell-colors.js';
import {estimateFacades} from '../src/facade-data.js';

// The coverage drive's frames from Frederiksberg (2026-12-25, frames 329 to 520): brick blocks of three storeys with dark
// glazed bands under flat grey roofs. The city's 3D model stops at the municipal border; Frederiksberg's houses are
// OpenStreetMap boxes with no colours, and the game took every colourless box for a newer building.
const box=(id,x,z,w=12,d=12,more={})=>({id,bbox:[x,z,x+w,z+d],height:DEFAULT,color:[.78,.76,.71],...more}),own={color:[.8,.4,.3],roofColor:[.5,.2,.15]}; // an OpenStreetMap box has the builder's grey and no roof colour

test('a district of colourless boxes far from the model is outside it; a lone new house is not, nor a new house among the model\'s own',()=>{
 const parts=[];
 for(let i=0;i<8;i++)for(let j=0;j<8;j++)parts.push(box('m'+i+'-'+j,i*20,j*20,14,14,own));          // the model: 0..160
 for(let i=0;i<8;i++)for(let j=0;j<8;j++)parts.push(box('f'+i+'-'+j,400+i*20,j*20,14,14));          // a district 240 m off
 parts.push(box('new',63,63,5,5));                                                                  // a new house in the model's streets
 for(let k=0;k<3;k++)parts.push(box('lone'+k,1500+k*20,1500));                                       // three boxes on their own
 const out=outsideModel(parts),ids=new Set([...out].map(p=>p.id));
 assert.equal([...ids].filter(i=>i[0]==='f').length,64);assert.ok(!ids.has('new')&&!ids.has('lone0')&&![...ids].some(i=>i[0]==='m'),[...ids].filter(i=>i[0]!=='f').join(' '));
 assert.ok(DISTRICT[1]>3&&FEW>1&&CELL>=50);
});

test('the strip along the border is taken in house by house, and stops at the model\'s houses across the street',()=>{
 // the model east of x 0, a colourless district west of x -20: a street of 20 m between them. With the 150 m rule alone
 // the district's first 150 m stay out.
 const parts=[];
 for(let i=0;i<12;i++)for(let j=0;j<12;j++)parts.push(box('m'+i+'-'+j,i*16,j*16,14,14,own));
 for(let i=0;i<30;i++)for(let j=0;j<12;j++)parts.push(box('f'+i+'-'+j,-34-i*16,j*16,14,14));
 parts.push(box('new',16*5+3,16*5+3,6,6));                                                          // a new house deep in the model
 const ids=new Set([...outsideModel(parts)].map(p=>p.id));
 for(let j=0;j<12;j++)assert.ok(ids.has('f0-'+j),'the row at the border street, house '+j);
 assert.equal([...ids].filter(i=>i[0]==='f').length,360);assert.ok(!ids.has('new'));assert.ok(![...ids].some(i=>i[0]==='m'));
 assert.ok(GROW.most>GROW.nearest/2,'most of its nearest parts');
});

test('a footprint\'s class: its area, the lane it stands at, the wall it shares; small things mapped as buildings stay low',()=>{
 const sq=(x,z,s)=>[[x,z],[x+s,z],[x+s,z+s],[x,z+s],[x,z]];
 assert.equal(ringArea(sq(0,0,10)),100);assert.equal(ringArea(sq(0,0,10).slice(0,4)),100,'closed or not');
 const lane=laneDistance([{points:[[-50,-6],[200,-6]]}]);assert.ok(Math.abs(lane(sq(0,0,10))-6)<.5);assert.equal(lane(sq(0,5000,10)),Infinity);
 const a={id:'a',rings:[sq(0,0,10)],bbox:[0,0,10,10]},b={id:'b',rings:[sq(10,0,10)],bbox:[10,0,20,10]},c={id:'c',rings:[sq(40,0,10)],bbox:[40,0,50,10]},shared=sharedWall([a,b,c]);
 assert.ok(Math.abs(shared(a)-10)<1.6,String(shared(a)));assert.equal(shared(c),0);
 const by=wallNeighbours([a,b,c])(a);assert.deepEqual([...by.keys()].map(o=>o.id),['b']);assert.equal(by.get(b),shared(a));
 assert.equal(footprintClass({area:250,lane:6,shared:12}),'200 to 400 m2, at the street, joined');
 assert.equal(footprintClass({area:30,lane:40,shared:0}),'under 40 m2, behind, free');
 assert.equal(footprintClass({area:120,lane:12,shared:1}),'100 to 200 m2, near the street, free');
 assert.equal(footprintClass({area:250,lane:6,shared:12,kind:'garages'}),'low');
 assert.ok(STREET<16&&JOIN>=2);
});

test('the eaves of a modelled house are its walls\' top, not its ridge',()=>{
 // a house 10 x 8 m, walls to 15 m, a ridge at 19 m along x; triangles x,y,z,u,v
 const v=[],tri=(...p)=>{for(const q of p)v.push(q[0],q[1],q[2],0,0);},quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
 const P=(x,y,z)=>[x,y,z];
 quad(P(0,2,0),P(10,2,0),P(10,17,0),P(0,17,0));quad(P(0,2,8),P(10,2,8),P(10,17,8),P(0,17,8));                 // the long walls, foot at 2 m
 quad(P(0,2,0),P(0,2,8),P(0,17,8),P(0,17,0));quad(P(10,2,0),P(10,2,8),P(10,17,8),P(10,17,0));               // the ends
 tri(P(0,17,0),P(0,17,8),P(0,21,4));tri(P(10,17,0),P(10,17,8),P(10,21,4));                                   // the gables
 quad(P(0,17,0),P(10,17,0),P(10,21,4),P(0,21,4));quad(P(0,17,8),P(10,17,8),P(10,21,4),P(0,21,4));           // the roof
 const array=new Float32Array(v),part={start:0,count:v.length/5};
 assert.equal(eavesHeight(array,part),15);
 assert.equal(eavesHeight(new Float32Array(0),{start:0,count:0}),null);
});

test('a part takes a height from the middle of its class; a thinly measured class falls back on the footprint without the shared wall',()=>{
 const rows=[];for(let i=0;i<100;i++)rows.push({class:'200 to 400 m2, at the street, joined',eaves:10+i*.1});
 for(let i=0;i<5;i++)rows.push({class:'200 to 400 m2, at the street, free',eaves:4});
 for(let i=0;i<40;i++)rows.push({class:'under 40 m2, behind, free',eaves:2.5+i*.02});
 const t=measuredTable(rows),tall=t.get('200 to 400 m2, at the street, joined');
 assert.equal(quantile(tall,.5),15);
 const hs=new Set();for(let i=0;i<200;i++){const h=estimate(t,'200 to 400 m2, at the street, joined','osm-way-'+i);assert.ok(h>=quantile(tall,SPREAD[0])&&h<=quantile(tall,SPREAD[1]),String(h));hs.add(h);}
 assert.ok(hs.size>10,'not one height for the whole street');
 assert.equal(estimate(t,'200 to 400 m2, at the street, joined','osm-way-7'),estimate(t,'200 to 400 m2, at the street, joined','osm-way-7'),'the same part, the same height');
 const few=estimate(t,'200 to 400 m2, at the street, free','x');assert.ok(few>9,`5 houses measured (under ${LEAST}): all of that footprint at the street, ${few}`);
 assert.equal(estimate(t,'400 m2 and more, behind, free','x'),null,'nothing measured for that size');
 assert.ok(estimate(t,'under 40 m2, behind, free','x')<3.4);
});

test('marked parts lose the newer-building look: block walls and roofs, windows in the wall, the given height; the rest stay as they were',()=>{
 const parts=[box('osm-way-1',0,0),box('osm-way-2',20,0),box('osm-way-3',40,0,12,12,{height:19.5}),box('osm-way-4',60,0),box('kk-osm-way-5',80,0,12,12,own),box('osm-way-6',100,0,12,12,{sourceHeight:10,height:3.4,measuredHeight:3.4})];
 assert.deepEqual(markUnmodelled(parts,{parts:{'osm-way-1':16.8,'osm-way-2':0,'osm-way-3':15,'osm-way-6':17,'kk-osm-way-5':12,'osm-way-9':3}}),[4,1]);
 assert.deepEqual([parts[0].unmodelled,parts[0].height,parts[0].measuredHeight,parts[0].sourceHeight],[true,16.8,16.8,10]);
 assert.deepEqual([parts[1].unmodelled,parts[1].height,parts[1].measuredHeight],[true,10,undefined],'0 keeps the part\'s height');
 assert.deepEqual([parts[2].unmodelled,parts[2].height],[true,19.5],'OpenStreetMap\'s own height stands');
 assert.equal(parts[3].unmodelled,undefined);assert.equal(parts[4].unmodelled,undefined,'a modelled part is never one');
 assert.deepEqual([parts[5].unmodelled,parts[5].height],[true,3.4],'a houseboat brought down before stays down');
 assert.deepEqual(markUnmodelled(parts,null),[0,0]);
 // a small piece built onto a house: the house's colours, whether the house is another box or one of the model's
 const row=[box('osm-way-21',0,0),box('osm-way-22',12,0,4,4),box('osm-way-23',30,0,4,4),box('kk-osm-way-24',34,0,12,12,own),box('osm-way-25',60,0,4,4)];
 markUnmodelled(row,{parts:{'osm-way-21':16.8,'osm-way-22':3,'osm-way-23':3,'osm-way-25':3},like:{'osm-way-22':'osm-way-21','osm-way-23':'kk-osm-way-24'}});
 const [house,lean,onModel,,alone]=row.map(p=>ensurePartColours(p));
 assert.deepEqual([lean.color,lean.roofColor],[house.color,house.roofColor]);assert.deepEqual(partColours(row[1]),partColours(row[0]));
 assert.deepEqual([onModel.color,onModel.roofColor],[own.color,own.roofColor]);assert.equal(onModel.unmodelled,true);assert.equal(onModel.modern,undefined);
 assert.equal(alone.colourOf,undefined);
 const hex=c=>'#'+c.map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');
 const a=ensurePartColours({...parts[0]}),b=ensurePartColours({...parts[3]});
 assert.ok(BLOCK_WALLS.includes(hex(a.color))&&BLOCK_ROOFS.includes(hex(a.roofColor)),hex(a.color)+' '+hex(a.roofColor));assert.equal(a.modern,undefined);
 assert.equal(b.modern,true);assert.ok(!BLOCK_WALLS.includes(hex(b.color)));
 assert.notDeepEqual(partColours({id:'osm-way-1',unmodelled:true}),partColours({id:'osm-way-1'}),'the far shell before the front is made up, too');
 // no glazed bands among them: sixty marked parts, sixty unmarked
 const index={tiles:[{parts:[]}]};for(let i=0;i<120;i++)index.tiles[0].parts.push({...box('osm-way-'+(1000+i),i*20,0,14,14),height:17,start:0,count:0,...(i<60?{unmodelled:true}:{})});
 estimateFacades(index);const shapes=k=>index.tiles[0].parts.filter((p,i)=>(i<60)===k&&p.facade?.windows.shape==='ribbon').length;
 assert.equal(shapes(true),0);assert.ok(shapes(false)>10,String(shapes(false)));
});

test('Copenhagen: Frederiksberg is outside the model, to the border street; its street houses stand as tall as the ones across it',{skip:!existsSync('public/cities/copenhagen/unmodelled.json')},()=>{
 const file=JSON.parse(readFileSync('public/cities/copenhagen/unmodelled.json','utf8')),index=JSON.parse(readFileSync('public/cities/copenhagen/buildings3d-index.json','utf8'));
 const parts=index.tiles.flatMap(t=>t.parts),byId=new Map(),ids=Object.keys(file.parts);for(const p of parts){if(!byId.has(p.id))byId.set(p.id,[]);byId.get(p.id).push(p);} // a building may come as several parts under one id
 assert.ok(ids.length>3200&&ids.length<3700,String(ids.length));
 for(const id of ids){const ps=byId.get(id);assert.ok(ps&&ps.every(p=>!(p.color&&p.roofColor)),id);assert.ok(ps.every(p=>(p.bbox[0]+p.bbox[2])/2<-1000),`${id} lies in the west of the map`);
  const h=file.parts[id];assert.ok(h===0||h>=2&&h<=22,`${id} ${h}`);if(h)assert.ok(ps.some(p=>p.height===DEFAULT),id);else assert.ok(ps.every(p=>p.height!==DEFAULT),id);}
 // the same parts by the rule
 assert.deepEqual([...new Set([...outsideModel(parts)].map(p=>p.id))].sort(),ids.slice().sort());
 // Svanholmsvej and Forhåbningsholms Allé (frames 344 to 355), all at the default 10 m before:
 const at=(id,lo,hi,what)=>assert.ok(file.parts[id]>=lo&&file.parts[id]<=hi,`${id} ${file.parts[id]}: ${what}`);
 at('osm-way-133759787',15,19,'594 m2 in a row at the street: a block');
 at('osm-way-133759826',8,15,'66 m2 built onto its neighbour at the street');
 at('osm-way-134382219',4,9,'158 m2 standing free, 3 m from the next house: a villa, lower than it was');
 at('osm-way-653207805',2.5,4,'34 m2 standing free');at('osm-way-653207818',2.5,4,'kind service');
 assert.equal(file.parts['osm-way-134382178'],0,'OpenStreetMap has six storeys for it');
 // the classes it was measured in: a block's street house, a box in the yard
 const street=file.measured['200 to 400 m2, at the street, joined'],yard=file.measured['under 40 m2, behind, free'];
 assert.ok(street[0]>400&&street[2]>15.5&&street[2]<18.5,JSON.stringify(street));assert.ok(yard[0]>400&&yard[2]<3.5,JSON.stringify(yard));
 // what the game does with it
 const fresh=parts.map(p=>({...p})),[n,tall]=markUnmodelled(fresh,file);assert.equal(n,ids.reduce((s,i)=>s+byId.get(i).length,0));assert.ok(tall>=ids.filter(i=>file.parts[i]>0).length);
 const big=fresh.filter(p=>p.unmodelled&&p.height>=13).length;assert.ok(big>900,`${big} parts of 13 m and more (665 given, the rest OpenStreetMap's)`);
 // small pieces built onto a house: low, and the house taller
 const likes=Object.entries(file.like);assert.ok(likes.length>120&&likes.length<400,String(likes.length));
 for(const [id,o] of likes){const p=fresh.find(q=>q.id===id),h=fresh.filter(q=>q.id===o);assert.ok(p&&p.unmodelled&&p.height<=PIECE.eaves,id);assert.ok(h.length&&Math.max(...h.map(q=>q.height))>=p.height+PIECE.taller,`${id} on ${o}`);}
 // the game loads it, and fetches it ahead with the other era's files
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),prep=readFileSync(new URL('../src/main-parts.js',import.meta.url),'utf8');
 assert.match(prep,/markUnmodelled\(roofIndex\.tiles\.flatMap\(t=>t\.parts\),await json\(dataUrl\('unmodelled\.json'\)\)\.catch\(\(\)=>null\)\)/);
 assert.ok(prep.indexOf("dataUrl('unmodelled.json')")<prep.indexOf('Small houses at the default height brought down'),'before the kiosk rule: a street house with a small outline is not a kiosk');
 assert.match(main,/'parked\.json','unmodelled\.json','cafes\.json'/);assert.match(main,/p\.unmodelled&&!p\.noFacade&&!p\.texture/,'their flat tops get a pitched roof');
 // nothing east of the lakes, nothing among Vesterbro's new blocks south of the border
 assert.ok(!fresh.some(p=>p.unmodelled&&(p.bbox[0]+p.bbox[2])/2>-1200&&(p.bbox[1]+p.bbox[3])/2>900));
});
