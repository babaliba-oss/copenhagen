// "continue with the areas to make them more nice ... work from maps ... And the main areas" (Daniel, 29 Dec 2026).
// docs/places/amalienborg.md: the four palaces stood as blocks of flats with shop fronts, the colonnade as a yellow house
// with a wine bar, solid across Amaliegade, the square as pale concrete slabs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {AMALIENBORG,COLONNADE,AMALIENBORG_SQUARES,hideColonnade,colonnadeFrame,colonnadeColumns,statuePosts,createAmalienborg} from '../src/copenhagen/amalienborg.js';
import {settPaving,COBBLE_KEY,SETT_KEY} from '../src/surface-tiles.js';
import {seenColours} from '../src/main-parts.js';
import {estimatedFacade} from '../src/facade-data.js';
import {pointInPolygon,SpatialIndex} from '../src/geo.js';
import {expandCity} from '../src/city-pack.js';

const ROOT='public/cities/copenhagen/';let packed=null;const pack=()=>packed||=expandCity(JSON.parse(zlib.gunzipSync(fs.readFileSync(ROOT+'city.pack'))));
const houses=()=>JSON.parse(fs.readFileSync(ROOT+'house-colours.json','utf8')),parts=()=>JSON.parse(fs.readFileSync(ROOT+'buildings3d-index.json','utf8')).tiles.flatMap(t=>t.parts);
const PALACES=['kk-osm-way-106105298','kk-osm-way-25524645','kk-osm-way-106228713','kk-osm-way-106105466'],WINGS=['kk-osm-way-133109610','kk-osm-way-114370080','kk-osm-way-134172425','kk-osm-way-379330633'];

test('the four palaces are alike: pale stone in courses, three floors with a tall main floor, a dark roof, no shops',()=>{
 const H=houses().houses,index=parts(),first=JSON.stringify({...H[PALACES[0]],what:0});
 for(const id of PALACES){const h=H[id],p=index.find(q=>q.id===id);assert.ok(h&&p,id);assert.equal(JSON.stringify({...h,what:0}),first,'the same walls, floors and roof on all four');assert.equal(h.stone,true);assert.equal(h.ground,'windows');assert.equal(h.front.storeys,3);assert.equal(h.front.material,'render');
  assert.ok(h.front.windows.height>h.front.storeyWindows[0].height&&h.front.windows.height>h.front.storeyWindows[2].height,'the main floor\'s windows are the tallest');assert.ok(h.farStorey>4&&h.farStorey<6.5);
  const c={...p};seenColours([c],houses());assert.equal(c.noShops,true);assert.equal(c.stone,true);assert.ok(c.color.every(v=>v>.68),'pale');assert.ok(c.roofColor.every(v=>v<.3),'a dark roof');const f=estimatedFacade(c);assert.equal(f.storeys,3);assert.equal(f.ground.type,'solid','windows in a wall, no shop');
  assert.ok(Math.hypot((p.bbox[0]+p.bbox[2])/2-AMALIENBORG.at[0],(p.bbox[1]+p.bbox[3])/2-AMALIENBORG.at[1])<85,'it stands at the square');}
 for(const id of WINGS){const h=H[id],p=index.find(q=>q.id===id);assert.ok(h&&p,id);assert.equal(h.ground,'windows','no shop in a palace\'s wing');const c={...p};seenColours([c],houses());assert.equal(c.noShops,true);}
});
test('the colonnade: the yellow house across Amaliegade is left out and not solid; eight columns stand on its outline with the street open between',()=>{
 const d=pack(),b=d.buildings.find(x=>x.id===COLONNADE.house);assert.ok(b);const ring=b.rings[0];assert.ok(parts().some(p=>p.id===COLONNADE.part&&p.name==='Kolonnaden'));
 for(const c of COLONNADE.corners)assert.ok(ring.some(q=>Math.hypot(q[0]-c[0],q[1]-c[1])<.02),'a corner of the mapped outline');
 const list=[{id:'x'},{id:COLONNADE.house}];assert.deepEqual(hideColonnade(list),[COLONNADE.part]);assert.equal(list[1].gone,true);assert.equal(list[0].gone,undefined);assert.deepEqual(hideColonnade(null),[]);
 const F=colonnadeFrame(),cols=colonnadeColumns();assert.equal(cols.length,8);assert.ok(F.half>9.5&&F.half<11&&F.deep>4&&F.deep<5.5);
 for(const [x,z] of cols)assert.ok(pointInPolygon(x,z,[ring]),'a column stands on the outline');
 const gap=COLONNADE.columns.across[2]-COLONNADE.columns.across[1]-2*COLONNADE.columns.r[0];assert.ok(gap>=4,`${gap.toFixed(1)} m clear in the middle: a car is 1.8 m wide`);
 // Amaliegade's roadway runs through the middle opening: on the long axis' middle, from one long side to the other, no column within 2 m
 for(let s=-F.deep-3;s<=F.deep+3;s+=.5){const x=F.mid[0]+F.v[0]*s,z=F.mid[1]+F.v[1]*s;assert.ok(cols.every(c=>Math.hypot(c[0]-x,c[1]-z)>2),'the way through is clear');}
 const hs=new SpatialIndex(d.buildings.filter(x=>x.id!==COLONNADE.house));for(const s of [-F.deep-8,-F.deep-3,F.deep+3,F.deep+8])assert.ok(!hs.at(F.mid[0]+F.v[0]*s,F.mid[1]+F.v[1]*s),'no house stands in the way on either side of the middle opening: Amaliegade on one, the square on the other');
 assert.ok(Math.hypot(F.mid[0]+F.v[0]*60-AMALIENBORG.at[0],F.mid[1]+F.v[1]*60-AMALIENBORG.at[1])<25||Math.hypot(F.mid[0]-F.v[0]*60-AMALIENBORG.at[0],F.mid[1]-F.v[1]*60-AMALIENBORG.at[1])<25,'the way through points at the square\'s middle');
 assert.ok(COLONNADE.top>8&&COLONNADE.top<11,'tall columns: a bus passes under the beam');
 const main=fs.readFileSync('src/main.js','utf8');assert.match(main,/\n\s*if\(city\.id==='copenhagen'\)\{for\(const id of hideColonnade\(data\.buildings\)\)placeHidden\.add\(id\);\}/);
});
test('the square\'s floor: the slabs become cobbles, the register\'s sett bands stay',()=>{
 assert.equal(AMALIENBORG_SQUARES.length,1);const s=AMALIENBORG_SQUARES[0];assert.deepEqual(s.key,COBBLE_KEY);assert.equal(s.ring.length,16);assert.ok(pointInPolygon(...AMALIENBORG.at,[s.ring]));assert.ok(!pointInPolygon(AMALIENBORG.at[0]+80,AMALIENBORG.at[1],[s.ring]));
 let b=fs.readFileSync(`${ROOT}surfaces/3_-2.bin.pack`);if(b[0]===31&&b[1]===139)b=zlib.gunzipSync(b);const a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)),was=Float32Array.from(a),n=settPaving(a,AMALIENBORG_SQUARES);
 let m2=0,bands=0;for(let k=0;k+17<a.length;k+=18){const x=(a[k]+a[k+6]+a[k+12])/3,z=(a[k+2]+a[k+8]+a[k+14])/3,ar=Math.abs((a[k+6]-a[k])*(a[k+14]-a[k+2])-(a[k+8]-a[k+2])*(a[k+12]-a[k]))/2;
  if(a[k+3]!==was[k+3]){assert.ok(was[k+1]>.04&&was[k+1]<.06&&was[k+3]>.7,'it was pale slab paving');assert.ok(Math.abs(a[k+3]-COBBLE_KEY[0])<1e-6);m2+=ar;}
  else if(Math.abs(was[k+1]-.07)<.004&&Math.abs(was[k+3]-SETT_KEY[0])<.002&&pointInPolygon(x,z,[s.ring])){bands+=ar;assert.equal(a[k+4],was[k+4]);}}
 assert.ok(n>200,`${n} triangles`);assert.ok(m2>7000&&m2<13000,`${Math.round(m2)} m2 of cobbles`);assert.ok(bands>700&&bands<1300,`${Math.round(bands)} m2 of the register's setts left as they are: the bands across the square`);
 assert.match(fs.readFileSync('src/main.js','utf8'),/\n\s*if\(city\.id==='copenhagen'\)addSettSquares\(AMALIENBORG_SQUARES\);/);
});
test('the posts round the statue stand clear of its railing and of each other; what is built is solid piece by piece',()=>{
 const posts=statuePosts(),S=AMALIENBORG.statue;assert.equal(posts.length,16);for(const [x,z] of posts)assert.ok(Math.abs(Math.hypot(x-S.at[0],z-S.at[1])-S.ring)<1e-6);
 const gap=Math.hypot(posts[1][0]-posts[0][0],posts[1][1]-posts[0][1]);assert.ok(gap>2.6&&gap<4,`${gap.toFixed(2)} m between posts: a car does not pass; a chain hangs between each two (round 91: it holds a walker too)`);
 assert.match(fs.readFileSync('src/copenhagen/landmarks.js','utf8'),/add\(s\.frederikV,1076\.2,-438\.8,/,'the statue landmarks.js stands there');assert.deepEqual(S.at,[1076.2,-438.8]);
 const d=pack(),hs=new SpatialIndex(d.buildings.filter(b=>b.id!==COLONNADE.house));for(const [x,z] of posts)assert.ok(!hs.at(x,z));
 const c=createAmalienborg((x,z)=>-3+x*.0005),m=c.group.children[0];assert.equal(c.obstacles.length,8+16+16,'eight columns, sixteen posts, sixteen chains');assert.equal(new Set(c.obstacles.map(o=>o.id)).size,40);assert.ok(m.geometry.attributes.color);
 for(const o of c.obstacles.filter(o=>o.kind!=='chain'))assert.ok(o.bbox[2]-o.bbox[0]<1.6,'small: the colonnade is open between its columns');
 m.geometry.computeBoundingBox();const top=m.geometry.boundingBox.max.y,low=Math.min(...colonnadeColumns().map(([x])=>-3+x*.0005));assert.ok(Math.abs(top-(low+COLONNADE.top+COLONNADE.beam+.3))<.02,'the beam\'s lip is the highest thing');
 const main=fs.readFileSync('src/main.js','utf8');assert.match(main,/\n\s*if\(city\.id==='copenhagen'\)\{const am=createAmalienborg\(groundAt\);cityModel\.add\(am\.group\);addSolids\(am\.obstacles\);\}/);
});

test('the chains round the statue hold a walker and a car: nobody goes through them (the 57th helper did, on ship 257)',async()=>{
 const {WorldObjects}=await import('../src/world-objects.js'),{CHAIN_SOLID}=await import('../src/copenhagen/amalienborg.js'),c=createAmalienborg(()=>-3),chains=c.obstacles.filter(o=>o.kind==='chain'),posts=statuePosts(),S=AMALIENBORG.statue,[sx,sz]=S.at;
 assert.equal(chains.length,16);chains.forEach((o,i)=>{const [a,b]=[posts[i],posts[(i+1)%16]],r=o.rings[0];assert.equal(r.length,4);assert.ok(Math.hypot(r[0][0]-a[0],r[0][1]-a[1])<CHAIN_SOLID&&Math.hypot(r[1][0]-b[0],r[1][1]-b[1])<CHAIN_SOLID,'from one post to the next');assert.ok(Math.abs(Math.hypot(r[0][0]-r[3][0],r[0][1]-r[3][1])-CHAIN_SOLID)<1e-9,'a hand thick');assert.ok(o.height>.5&&o.height<.9);});
 const W=new WorldObjects(c.obstacles),walker={halfWidth:.3,halfLength:.3},at=(a,r)=>({x:sx+Math.cos(a)*r,z:sz+Math.sin(a)*r,heading:0});
 for(let k=0;k<32;k++){const a=k/32*Math.PI*2+.07;assert.ok(W.blocksStep(at(a,S.ring+1.2),at(a,S.ring-1.2),walker),'a step in across the ring is refused, between two posts as at one: '+k);assert.ok(W.blocksStep(at(a,S.ring-1.2),at(a,S.ring+1.2),walker),'and a step out');}
 assert.equal(W.blocksStep(at(1,S.ring+3),at(1.3,S.ring+3),walker),null,'the square round the ring stays free');assert.equal(W.blocksStep(at(2,S.ring-2),at(2.4,S.ring-2),walker),null,'and the ground inside it');
 assert.ok(W.blocksStep({x:1068.8,z:-445.6,heading:0},{x:1081.45,z:-441.23,heading:0},walker),'the helper\'s own walk, from outside the ring to a metre from the fence');
 assert.ok(W.blocksStep(at(.4,S.ring+3.5),at(.4,S.ring-1),{}),'the car as before');
});
