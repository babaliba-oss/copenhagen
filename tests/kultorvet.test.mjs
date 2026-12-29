// Kultorvet (docs/places/kultorvet.md). Daniel, 27 Dec 2026: "work on that market next, before the round tower. In
// reality looks v different now. There's a flower shop, statue, etc".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import zlib from 'node:zlib';
import {KULTORVET,createKultorvet,kultorvetRings,kultorvetFurniture} from '../src/copenhagen/kultorvet.js';
import {expandCity} from '../src/city-pack.js';

const K=KULTORVET,inside=(r,x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z)&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])c=!c;return c;};
const trees=[{p:[-123.56,-293.18]},{p:[-97.87,-284.36]},{p:[-127.17,-258.31]}];

test('the fountain: a ringed floor, small jets, a rim to sit on with people on it looking out, a line in the paving',()=>{
 const k=createKultorvet({trees},()=>2),F=K.fountain,[cx,cz]=F.at;assert.equal(k.group.name,'Kultorvet');
 const mesh=n=>{const m=k.group.children.find(c=>c.name==='Kultorvet '+n);assert.ok(m,n);m.geometry.computeBoundingBox();const b=m.geometry.boundingBox;assert.ok([b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z].every(Number.isFinite),n+' has no broken corner');return {m,b};};
 const rim=mesh('rim'),fa=mesh('floorA'),fb=mesh('floorB'),water=mesh('water'),line=mesh('line');
 assert.ok(Math.abs(rim.b.max.y-(2+F.rim[2]))<1e-6&&Math.abs(rim.b.max.x-(cx+F.rim[1]))<.05&&Math.abs(rim.b.min.x-(cx-F.rim[1]))<.05,'the rim: a seat\'s height, out to '+F.rim[1]+' m');
 assert.ok(fa.b.min.y>2&&fb.b.max.y<2+F.rim[2]&&fb.b.max.x<=cx+F.floor+1e-6,'the floor lies inside the rim, over the paving, under the seat');assert.ok(F.rings>=5&&F.floor<F.rim[0]&&F.rim[0]<F.rim[1]&&F.rim[1]<F.line[0]);
 assert.equal(k.count.jets,F.jets.reduce((n,j)=>n+j[1],0));assert.ok(water.m.material.transparent&&water.m.material.opacity<.8&&water.m.castShadow===false);assert.ok(water.b.max.y-2<1&&water.b.max.y-2>.3,'small jets, not a column');
 assert.ok(line.b.max.y-2<.05&&Math.abs(line.b.max.x-(cx+F.line[1]))<.05,'the line lies in the paving');
 const sit=k.people.filter(p=>p.seated&&Math.hypot(p.x-cx,p.z-cz)<F.rim[1]+.5);assert.equal(sit.length,F.sitters.length);assert.equal(k.count.sitters,sit.length);
 for(const p of sit){const r=Math.hypot(p.x-cx,p.z-cz),ox=(p.x-cx)/r,oz=(p.z-cz)/r;assert.ok(r>F.rim[0]&&r<F.rim[1],'on the rim');assert.ok(Math.abs(-Math.sin(p.heading)-ox)<1e-6&&Math.abs(-Math.cos(p.heading)-oz)<1e-6,'looking out');assert.ok(p.walking===false&&p.bike.seated&&Math.abs(p.bike.hipY-F.rim[2])<.05);}
 for(let i=0;i<sit.length;i++)for(let j=0;j<i;j++)assert.ok(Math.hypot(sit[i].x-sit[j].x,sit[i].z-sit[j].z)>.6,'nobody in another\'s lap');
 const f=k.obstacles.find(o=>o.id==='kultorvet-fountain');assert.ok(f&&f.height===F.rim[2]);for(let t=0;t<6.28;t+=.3)assert.ok(inside(f.rings[0],cx+Math.cos(t)*(F.rim[1]-.1),cz+Math.sin(t)*(F.rim[1]-.1)),'solid out to the rim');
});

test('the stall, the mast and the round benches',()=>{
 const k=createKultorvet({trees},()=>0),S=K.stall,[pw]=S.parasol;
 assert.equal(k.count.parasols,S.blocks.reduce((n,b)=>n+b[2]*b[3],0));assert.equal(k.count.parasols,6);assert.ok(k.count.crates>=20&&k.count.buckets>=40,JSON.stringify(k.count));
 const canvas=k.group.children.find(c=>c.name==='Kultorvet canvas');canvas.geometry.computeBoundingBox();assert.ok(canvas.geometry.boundingBox.min.y>2.1,'parasols over the heads');
 const produce=k.group.children.filter(c=>c.name.startsWith('Kultorvet stall'));assert.ok(produce.length>=3&&produce.every(m=>m.isInstancedMesh),'fruit and flowers as instanced pieces');assert.ok(produce.reduce((n,m)=>n+m.count,0)>500,'pieces of fruit and flower heads: '+produce.reduce((n,m)=>n+m.count,0));
 const tables=k.obstacles.filter(o=>/^kultorvet-stall-\d/.test(o.id));assert.equal(tables.length,S.blocks.reduce((n,b)=>n+b[3],0),'a table under each row of parasols, solid');
 for(const o of tables){const b=S.blocks[+o.id.split('-')[2]];assert.ok(o.bbox[0]>=b[0]&&o.bbox[2]<=b[0]+b[2]*pw&&o.bbox[1]>=b[1]&&o.bbox[3]<=b[1]+b[3]*pw,'under its parasols');}
 assert.ok(k.obstacles.find(o=>o.id==='kultorvet-flowers'));const staff=k.people.filter(p=>p.staff);assert.equal(staff.length,1);
 for(const p of k.people.filter(q=>!q.seated))assert.ok(!k.obstacles.some(o=>inside(o.rings[0],p.x,p.z)),'nobody stands in a table or in the flowers');
 // every other bucket and larger pieces on a phone
 const c=createKultorvet({trees},()=>0,{coarse:true});assert.ok(c.count.buckets<k.count.buckets*.6);
 assert.equal(k.count.lamps,K.lamp.tiers.reduce((n,t)=>n+t[1],0));const mast=k.group.children.find(c=>c.name==='Kultorvet mast');mast.geometry.computeBoundingBox();assert.ok(Math.abs(mast.geometry.boundingBox.max.y-K.lamp.h)<.3);assert.ok(k.obstacles.find(o=>o.id==='kultorvet-lamp'));
 // a round bench at the mapped tree nearest each place, none where no tree is near
 assert.equal(k.count.benches,2);const bs=k.obstacles.filter(o=>o.kind==='bench');for(const [i,o] of bs.entries()){const c=[(o.bbox[0]+o.bbox[2])/2,(o.bbox[1]+o.bbox[3])/2];assert.ok(Math.hypot(c[0]-trees[i].p[0],c[1]-trees[i].p[1])<1e-6,'round the tree itself');}
 assert.equal(createKultorvet({trees:[{p:[0,0]}]},()=>0).count.benches,0);assert.equal(createKultorvet(null).count.benches,0);
 assert.equal(new Set(k.obstacles.map(o=>o.id)).size,k.obstacles.length);
});

test('what stands in the fountain or the stall on the map is left out, and the pole where the mast stands',()=>{
 const [fx,fz]=K.fountain.at,[lx,lz]=K.lamp.at,items=[{k:'bench',x:fx+3,z:fz},{k:'bin',x:-141,z:-296},{k:'pole',x:lx+2,z:lz-3.4},{k:'bench',x:lx+2,z:lz-3.4},{k:'bench',x:-101.5,z:-283.9},{k:'sign',x:-137,z:-294.6},{k:'toilet',x:-132,z:-257.7}];
 assert.equal(kultorvetFurniture(items),3);assert.deepEqual(items.map(i=>i.k),['bench','bench','sign','toilet'],'a bench beside the mast, the bench by the big tree, the sign post between the parasols and the toilet stay');
 const rings=kultorvetRings();assert.equal(rings.length,2+K.stall.blocks.length);for(const r of rings)assert.ok(r.length>=4&&r.every(q=>q.every(Number.isFinite)));
});

test('in the city: on the square\'s paving, in no house, on no carriageway; the kiosk, the statue and the cafés\' tables with it',()=>{
 const root='public/cities/copenhagen/',gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;},pack=expandCity(JSON.parse(gz(root+'city.pack')));
 const houses=pack.buildings.filter(b=>b.rings?.[0]&&b.bbox&&b.bbox[2]>-180&&b.bbox[0]<-60&&b.bbox[3]>-340&&b.bbox[1]<-230),roads=pack.roads.filter(r=>r.rings?.[0]&&!/Koroke/.test(r.kind||''));
 const free=(x,z,what)=>{assert.ok(!houses.some(b=>inside(b.rings[0],x,z)),what+' in a house at '+x.toFixed(1)+','+z.toFixed(1));assert.ok(!roads.some(r=>inside(r.rings[0],x,z)),what+' on a carriageway');};
 const k=createKultorvet(pack,()=>0);assert.equal(k.count.benches,2,'the city\'s two Robinias are in the pack');
 for(const o of k.obstacles)for(const q of o.rings[0])free(q[0],q[1],o.id);for(const p of k.people)free(p.x,p.z,'somebody');for(const r of k.rings)for(const q of r)free(q[0],q[1],'a ring');
 // the old kiosk is a bar (stations.json), the city model's tower gone
 const st=JSON.parse(fs.readFileSync(root+'stations.json','utf8')),bar=st.bars.find(b=>b.name==='KLOKKEBAREN');assert.ok(bar&&bar.clock&&st.off.includes('kk--138--284'));free(bar.at[0],bar.at[1],'the kiosk');
 const fp=JSON.parse(fs.readFileSync(root+'kk-footprints.json','utf8')).find(f=>f.id==='kk--138--284');assert.ok(fp&&inside(fp.rings[0],bar.at[0],bar.at[1]),'where the model\'s tower stood');
 // the statue
 const h=JSON.parse(fs.readFileSync(root+'monuments.json','utf8')).items.find(i=>i.name==='Hyldemor');assert.equal(h.kind,'bench');free(h.x,h.z+.6,'the statue');
 // the cafés' tables: 18 on the square, each a 1.8 m square clear of the others, of the kiosk and its own two tables, of the fountain, the stall, the statue and the mast
 const tables=JSON.parse(fs.readFileSync(root+'cafes.json','utf8')).tables,mine=tables.filter(t=>t[0]>-150&&t[0]<-125&&t[1]>-292&&t[1]<-262);assert.equal(mine.length,18);assert.equal(tables.length,110); /* 46 on Nyhavn's quay, Kultorvet's 18, 46 more on Nyhavn's quay towards the head (round 82: copenhagen/nyhavn.js nyhavnTables, appended) */
 for(const [i,t] of mine.entries()){free(t[0],t[1],'a table');for(const d of [[-.9,-.9],[.9,-.9],[.9,.9],[-.9,.9]])free(t[0]+d[0],t[1]+d[1],'a table\'s corner');
  for(let j=0;j<i;j++)assert.ok(Math.max(Math.abs(t[0]-mine[j][0]),Math.abs(t[1]-mine[j][1]))>=2.4||Math.hypot(t[0]-mine[j][0],t[1]-mine[j][1])>=2.9,'room to pass between two tables');
  assert.ok(Math.hypot(t[0]-bar.at[0],t[1]-bar.at[1])>bar.r+2.6,'clear of the kiosk and the people at its hatch');assert.ok(!k.rings.some(r=>inside(r,t[0],t[1])));assert.ok(Math.hypot(t[0]-K.fountain.at[0],t[1]-K.fountain.at[1])>K.fountain.line[1]+3);}
 {const f=bar.front,s=[-f[1],f[0]];for(const sd of [1,-1])for(const k2 of [0,1]){const tx=bar.at[0]+s[0]*sd*(bar.r+1.7)+f[0]*(.4+k2*.5),tz=bar.at[1]+s[1]*sd*(bar.r+1.7)+f[1]*(.4+k2*.5);for(const t of mine)assert.ok(Math.max(Math.abs(t[0]-tx),Math.abs(t[1]-tz))>1.3,'clear of the bar\'s own table');}}
});

test('wired in: built with the city, its people with the market\'s, its furniture and the footways kept off it',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),furn=fs.readFileSync('src/main-furniture.js','utf8');
 assert.match(main,/const k=createKultorvet\(data,groundAt,\{coarse:touchScreen\}\);cityModel\.add\(k\.group\);addSolids\(k\.obstacles\);marketPeople\.push\(\.\.\.k\.people\);data\.kultorvetRings=k\.rings;/);
 assert.ok(main.indexOf('createKultorvet(data,groundAt')<main.indexOf('const sp=[...sh.people,...marketPeople]'),'before the shop people are made: its sitters and sellers are among them');
 assert.match(main,/walksRound\(walkerWalks,\[\.\.\.bedRings\(data\.stations\)\.map\(b=>b\.ring\),[^\n]*?\.\.\.\(data\.kultorvetRings\|\|\[\]\)\]\)/,'the walkers go round the fountain and the stall');
 assert.match(furn,/const n=kultorvetFurniture\(mapped\.items\);/);
 const doc=fs.readFileSync('docs/places/kultorvet.md','utf8');for(const w of ['fountain','kiosk','Hyldemor','stall','mast','Not done'])assert.ok(doc.includes(w),w);
});

test('the stall leaves the two sign posts of the city\'s register standing in the gap between its blocks',()=>{
 const S=K.stall,[pw]=S.parasol,posts=[[-136.9,-298.2],[-137,-294.6]];
 for(const [x,z] of posts)for(const [x0,z0,nx,nz] of S.blocks)assert.ok(x<x0-.25||x>x0+nx*pw+.25||z<z0-.25||z>z0+nz*pw+.25,'a post under a parasol: '+x+' '+z);
 const [a,b]=S.blocks;assert.ok(b[0]-(a[0]+a[2]*pw)>1,'a gap to walk through between the blocks');
 const items=posts.map(([x,z])=>({k:'sign',x,z}));kultorvetFurniture(items);assert.equal(items.length,2,'and neither post is taken away');
});

test('people on the rim and on the round benches sit with their hands on their thighs, and walkers have no place in the fountain or the stall',async()=>{
 // the robot's helper, 28 Dec 2026: "the sitters on the rim hold both arms straight out in front"; "one walker crossed the north row" of the flowers
 const {SIT,REST}=await import('../src/people-poses.js'),{noWalkRings,inBeds}=await import('../src/station.js');
 assert.ok(REST.hands[0][1]<SIT.hands[0][1]-.1&&REST.hands[0][2]<SIT.hands[0][2],'lower and nearer than a table top');assert.ok(REST.hands[0][1]>REST.hipY,'on the thighs, not hanging');assert.deepEqual(REST.feet,SIT.feet);
 const sp=fs.readFileSync(new URL('../src/skinned-people.js',import.meta.url),'utf8'),ml=fs.readFileSync(new URL('../src/market-life.js',import.meta.url),'utf8');
 assert.match(sp,/SETS=\{walk:FRAMES\+IDLES,ride:CRANK,sit:2\}/);assert.match(sp,/:\[SIT,REST\];/);assert.match(ml,/m\.sit\.draw\(p,p,p\.bench\?1:0,1,0,0,/);
 const k=createKultorvet({trees},()=>0);assert.ok(k.people.filter(p=>p.seated).every(p=>p.bench),'every sitter of the square is on a rim or a bench');
 const rings=noWalkRings({beds:[[[0,0],[4,0],[4,4],[0,4]]]},kultorvetRings());assert.equal(rings.length,1+kultorvetRings().length);for(const r of rings)assert.ok(r.ring.length>2&&r.box.length===4);
 const F=K.stall.flowers;assert.ok(inBeds(rings,F.at[0]+.7,F.at[1]+.3),'the flowers\' north row');assert.ok(inBeds(rings,K.fountain.at[0],K.fountain.at[1])&&inBeds(rings,2,2)&&!inBeds(rings,K.fountain.at[0]+12,K.fountain.at[1]));
});
