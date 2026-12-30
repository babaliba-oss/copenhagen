// "Central Station front" (Daniel, 27 Dec 2026); "continue with the areas to make them more nice ... work from maps" (29 Dec).
// docs/places/hovedbanegaarden.md round 86: the forecourt was pale concrete slabs with two parked cars and two short groups of
// racks, and the bus stops' roof on Bernstorffsgade was a block of brick 72 m long across the middle of the street.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {settPaving,setSettSquares,addSettSquares,SETT_KEY} from '../src/surface-tiles.js';
import {FORECOURT,FORECOURT_SQUARES,forecourtPoint,forecourtCars,forecourtFurniture,BUS_ROOF,hideBusRoof,busRoofPosts,createForecourt} from '../src/copenhagen/banegaardspladsen.js';
import {pointInPolygon,SpatialIndex} from '../src/geo.js';
import {expandCity} from '../src/city-pack.js';

const ROOT='public/cities/copenhagen/';let packed=null;const pack=()=>packed||=expandCity(JSON.parse(zlib.gunzipSync(fs.readFileSync(ROOT+'city.pack'))));
const TILES=['-3_2']; // the surface tile the forecourt lies in (300 m tiles)
const roadway=()=>new SpatialIndex(pack().roads.filter(r=>/^Ajorata/.test(r.kind||'')));

test('the forecourt\'s frame: along the front, and out of the station toward the cutting',()=>{
 assert.deepEqual(forecourtPoint(0,0).map(v=>+v.toFixed(2)),FORECOURT.at);
 const [x,z]=forecourtPoint(0,-10);assert.ok(z<FORECOURT.at[1]&&x<FORECOURT.at[0],'minus s lies north-west of the pavilion, where the cutting is');
 const cut=JSON.parse(fs.readFileSync(ROOT+'cuttings.json','utf8')),rims=(cut.cuttings||cut).map(c=>c.rim||c.ring).filter(Boolean);
 assert.ok(rims.some(r=>pointInPolygon(...forecourtPoint(0,-42),[r])),'s -42 is down in the cutting');
 assert.ok(!rims.some(r=>pointInPolygon(...forecourtPoint(0,-34),[r])),'s -34 is the pavement along the balustrade');
});
test('the floor is one sett square from the wings\' wall to the balustrade',()=>{
 assert.equal(FORECOURT_SQUARES.length,1);const s=FORECOURT_SQUARES[0];assert.equal(s.ring.length,4);assert.equal(s.key,undefined,'the pale granite setts Kongens Nytorv has');
 for(const [t,q] of [[0,-20],[-40,0],[40,0],[0,-34],[-50,-30]])assert.ok(pointInPolygon(...forecourtPoint(t,q),[s.ring]),`${t},${q} is in it`);
 for(const [t,q] of [[0,-45],[0,12],[70,-10],[-70,-10]])assert.ok(!pointInPolygon(...forecourtPoint(t,q),[s.ring]),`${t},${q} is not`);
 const d=pack(),houses=new SpatialIndex(d.buildings);let wall=0;for(let t=-50;t<=50;t+=10)if(Math.abs(t)>24&&houses.at(...forecourtPoint(t,FORECOURT.floor.s[1])))wall++;
 assert.ok(wall>=5,'the ring\'s south edge lies inside the wings: no strip of slabs is left along their wall');
});
test('the real tiles: the forecourt\'s paving becomes setts, the roadway of the loop does not',()=>{
 let n=0,m2=0;for(const t of TILES){let b=fs.readFileSync(`${ROOT}surfaces/${t}.bin.pack`);if(b[0]===31&&b[1]===139)b=zlib.gunzipSync(b);const a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)),was=Float32Array.from(a);n+=settPaving(a,FORECOURT_SQUARES);
  for(let k=0;k+17<a.length;k+=18){if(a[k+3]===was[k+3]&&a[k+4]===was[k+4])continue;assert.ok(was[k+1]>.04&&was[k+1]<.06,'it was paving');assert.deepEqual([a[k+3],a[k+4],a[k+5]].map(v=>+v.toFixed(3)),SETT_KEY.map(v=>+v.toFixed(3)));m2+=Math.abs((a[k+6]-a[k])*(a[k+14]-a[k+2])-(a[k+8]-a[k+2])*(a[k+12]-a[k]))/2;}}
 assert.ok(n>60,`${n} triangles`);assert.ok(m2>2200&&m2<4600,`${Math.round(m2)} m2 of a square 115 m by 45 m: the rest is roadway and the station's porch`);
});
test('addSettSquares puts a place\'s squares beside those set; setting again starts over',()=>{
 const tri=(x,z)=>{const a=new Float32Array(18);[[x,z],[x+1,z],[x,z+1]].forEach(([px,pz],i)=>a.set([px,.05,pz,.738,.716,.638],i*6));return a;},[x,z]=forecourtPoint(0,-20);
 setSettSquares([{name:'elsewhere',ring:[[0,0],[10,0],[10,10],[0,10]],bbox:[0,0,10,10]}]);assert.equal(settPaving(tri(x,z)),0);
 addSettSquares(FORECOURT_SQUARES);assert.equal(settPaving(tri(x,z)),1);assert.equal(settPaving(tri(2,2)),1,'the squares set before are still there');
 addSettSquares(null);assert.equal(settPaving(tri(x,z)),1);setSettSquares(null);assert.equal(settPaving(tri(x,z)),0);
});
test('fourteen cars stand in a row across the island inside the loop, none on the roadway, none in another',()=>{
 const cars=forecourtCars(),roads=roadway();assert.equal(cars.length,14);const paints=JSON.parse(fs.readFileSync(ROOT+'parked.json','utf8')).paints.length;
 for(const [x,z,yaw,paint] of cars){assert.ok(Number.isInteger(paint)&&paint>=0&&paint<paints,'a paint parked.json has');
  const co=Math.cos(yaw),si=Math.sin(yaw);for(const [a,d] of [[-.9,-2.15],[.9,-2.15],[.9,2.15],[-.9,2.15],[0,0]]){const px=x+a*co+d*si,pz=z-a*si+d*co;assert.ok(!roads.at(px,pz),`a corner of the car at ${x},${z} is on the roadway`);}}
 for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++)assert.ok(Math.hypot(cars[i][0]-cars[j][0],cars[i][1]-cars[j][1])>2.4,'two cars in one bay');
 const mapped=JSON.parse(fs.readFileSync(ROOT+'parked.json','utf8')).cars;for(const c of cars)assert.ok(!mapped.some(m=>Math.hypot(m[0]-c[0],m[1]-c[1])<3),'a register car stands there');
 assert.ok(new Set(cars.map(c=>c[3])).size>=6,'in several paints');assert.ok(cars.some(c=>Math.abs(c[2])>2)&&cars.some(c=>Math.abs(c[2])<1),'nose in from both legs');
});
test('twenty-five racks in rows along the balustrade and the wings: on the paving, clear of the houses and of the mapped racks',()=>{
 const items=JSON.parse(fs.readFileSync(ROOT+'furniture.json','utf8')).items,was=items.length,old=items.filter(i=>i.k==='bike-rack');
 const n=forecourtFurniture(items);assert.equal(n,25,'thirty places in the four rows; five lie where a mapped row crosses the east wing\'s');assert.equal(items.length,was+25);assert.equal(forecourtFurniture([]),30);assert.equal(forecourtFurniture(items),0,'run again it adds nothing');
 const d=pack(),houses=new SpatialIndex(d.buildings),roads=roadway(),mine=items.slice(was),co=Math.cos(mine[0].yaw),si=Math.sin(mine[0].yaw);
 assert.ok(Math.abs(co-FORECOURT.along[0])<.01&&Math.abs(-si-FORECOURT.along[1])<.01,'a rack lies along the front (its bicycles stand across it)');
 for(const r of mine){assert.equal(r.k,'bike-rack');assert.equal(r.src,'gtc-forecourt');
  for(const off of [-1.2,0,1.2])for(const out of [-.95,0,.95]){const x=r.x+co*off+si*out,z=r.z-si*off+co*out;assert.ok(!houses.at(x,z),`a bicycle at ${r.x},${r.z} stands in a house`);assert.ok(!roads.at(x,z),`a bicycle at ${r.x},${r.z} stands on the roadway`);}
  assert.ok(!old.some(o=>Math.hypot(o.x-r.x,o.z-r.z)<FORECOURT.rack.clear),'a mapped rack stands there');}
 const cut=JSON.parse(fs.readFileSync(ROOT+'cuttings.json','utf8')),rims=(cut.cuttings||cut).map(c=>c.rim||c.ring).filter(Boolean);
 for(const r of mine)assert.ok(!rims.some(q=>pointInPolygon(r.x+si*.95,r.z+co*.95,[q])||pointInPolygon(r.x-si*.95,r.z-co*.95,[q])),'a bicycle hangs over the cutting');
});
test('the bus stops\' roof: the block of brick is left out, a roof on posts stands on its outline',()=>{
 const d=pack(),b=d.buildings.find(x=>x.id===BUS_ROOF.house);assert.ok(b,'the mapped outline');const ring=b.rings[0];
 const parts=JSON.parse(fs.readFileSync(ROOT+'buildings3d-index.json','utf8')).tiles.flatMap(t=>t.parts);assert.ok(parts.some(p=>p.id===BUS_ROOF.part),'the model\'s part');
 const list=[{id:'other'},{id:BUS_ROOF.house}];assert.deepEqual(hideBusRoof(list),[BUS_ROOF.part]);assert.equal(list[1].gone,true);assert.equal(list[0].gone,undefined);assert.deepEqual(hideBusRoof(null),[]);
 const posts=busRoofPosts();assert.equal(posts.length,BUS_ROOF.posts);for(const [x,z] of posts.slice(1,-1))assert.ok(pointInPolygon(x,z,[ring]),'a post stands on the mapped outline');
 const roads=roadway();for(const [x,z] of posts)assert.ok(!roads.at(x,z),'a post stands in a lane');
 const gap=Math.hypot(posts[1][0]-posts[0][0],posts[1][1]-posts[0][1]);assert.ok(gap>5&&gap<7,`${gap.toFixed(1)} m between posts`);
 assert.ok(BUS_ROOF.height>2.8&&BUS_ROOF.height<3.4,'a bus shelter\'s height, not a house\'s');
 const main=fs.readFileSync('src/main.js','utf8');assert.match(main,/\n\s*if\(city\.id==='copenhagen'\)\{for\(const id of hideBusRoof\(data\.buildings\)\)placeHidden\.add\(id\);\}/,'a statement of its own, where the other houses are hidden');
});
test('what is built: a flagpole and the roof, each post and bench solid, on the ground it is given',()=>{
 const f=createForecourt((x,z)=>1+x*.001),m=f.group.children[0];assert.equal(f.group.name,'Banegårdspladsen');assert.ok(m.geometry.attributes.color&&m.geometry.attributes.normal);
 assert.equal(f.obstacles.length,1+BUS_ROOF.posts+BUS_ROOF.benches.length);assert.equal(new Set(f.obstacles.map(o=>o.id)).size,f.obstacles.length);
 for(const o of f.obstacles){assert.equal(o.rings[0].length,4);assert.ok(o.bbox[2]-o.bbox[0]<2.2&&o.bbox[3]-o.bbox[1]<2.2,'small: nobody is kept out of the open space under the roof');}
 m.geometry.computeBoundingBox();const bb=m.geometry.boundingBox,[px,pz]=forecourtPoint(FORECOURT.pole.t,FORECOURT.pole.s),g=1+px*.001;
 assert.ok(Math.abs(bb.max.y-(g+FORECOURT.pole.h+.19))<.05,'the pole\'s knob is the highest thing');assert.ok(bb.min.y>.2&&bb.min.y<.5,'nothing under the ground it was given');
 const pos=m.geometry.attributes.position;let roofTop=-Infinity;for(let i=0;i<pos.count;i++)if(pos.getX(i)>-640)roofTop=Math.max(roofTop,pos.getY(i));
 assert.ok(roofTop>3.3&&roofTop<3.7,`the roof's top at ${roofTop.toFixed(2)} over ground at 0.4`);
});
test('main.js and the furniture: hooks of their own beside the old lines',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),furn=fs.readFileSync('src/main-furniture.js','utf8');
 assert.match(main,/\n\s*if\(city\.id==='copenhagen'\)addSettSquares\(FORECOURT_SQUARES\);/);
 assert.match(main,/\n\s*if\(city\.id==='copenhagen'\)\{const fc=createForecourt\(groundAt\);cityModel\.add\(fc\.group\);addSolids\(fc\.obstacles\);\}/);
 assert.match(main,/\n\s*if\(parkedData\)parkedData\.then\(pd=>\{if\(pd\?\.cars&&!pd\.forecourt\)\{pd\.forecourt=true;pd\.cars\.push\(\.\.\.forecourtCars\(\)\);\}\}\);/,'once, before the parked cars are built');
 assert.ok(main.indexOf('parkedData.then(pd=>')<main.indexOf('parkedCars=createParkedCars(pd'),'the cars are added before the parked cars are made');
 assert.match(furn,/\n\s*if\(city\.id==='copenhagen'\)\{const n=forecourtFurniture\(mapped\.items\);/);
 assert.match(furn,/import \{forecourtFurniture\} from '\.\/copenhagen\/banegaardspladsen\.js';/);
});
