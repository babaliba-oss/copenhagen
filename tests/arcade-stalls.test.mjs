// Stalls under Regensen's arches (docs/places/rundetaarn.md). Daniel, 28 Dec 2026: "the hotdog stand was ok there. But there
// are other stands as well in the arches". And the café chairs: "chairs are levitating here".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ARCADE_STALLS,STALL,STALL_KINDS,createArcadeStalls} from '../src/copenhagen/arcade-stalls.js';
import {SHOP} from '../src/copenhagen/shops.js';
import {HOTDOG_STANDS} from '../src/copenhagen/street-food.js';
import {createCafes} from '../src/copenhagen/cafes.js';

const root='public/cities/copenhagen',file=JSON.parse(fs.readFileSync(`${root}/shops.json`,'utf8')),a=file.arcades.find(q=>q.look==='brick'),G=1;
const len=Math.hypot(a.b[0]-a.a[0],a.b[1]-a.a[1]),ux=(a.b[0]-a.a[0])/len,uz=(a.b[1]-a.a[1])/len,bays=Math.max(2,Math.round(len/a.every));
const S=(x,z)=>(x-a.a[0])*ux+(z-a.a[1])*uz,O=(x,z)=>(x-a.a[0])*a.out[0]+(z-a.a[1])*a.out[1];

test('four stalls, each in the middle of its own bay between two piers, the bays between left open',()=>{
 const k=createArcadeStalls(file.arcades,()=>G);assert.equal(k.group.name,'Stalls under the arches');assert.equal(k.count.stalls,ARCADE_STALLS.length);assert.equal(bays,9);assert.ok(ARCADE_STALLS.length>=3&&ARCADE_STALLS.length<=5);
 const taken=ARCADE_STALLS.map(s=>s.bay);assert.equal(new Set(taken).size,taken.length);for(const b of taken){assert.ok(b>=0&&b<bays);assert.ok(!taken.includes(b+1),'the next bay is open: one walks in beside a stall');}
 const pier=SHOP.brick.pier[0]/2;
 for(const [i,s] of ARCADE_STALLS.entries()){assert.ok(STALL_KINDS[s.kind],s.kind);const o=k.obstacles.find(q=>q.id==='arcade-stall-'+i);assert.ok(o&&o.kind==='stand'&&o.height>.8);
  const ss=o.rings[0].map(p=>S(...p)),oo=o.rings[0].map(p=>O(...p)),lo=len*s.bay/bays+pier,hi=len*(s.bay+1)/bays-pier;
  assert.ok(Math.min(...ss)>lo-.05&&Math.max(...ss)<hi+.05,s.kind+' stands between its piers');assert.ok(Math.abs((Math.min(...ss)+Math.max(...ss))/2-len*(s.bay+.5)/bays)<.05);
  if(s.out<0){assert.ok(Math.max(...oo)<.1&&Math.min(...oo)<-SHOP.brick.pier[1],s.kind+' stands in the arch and in under the building, not out past the piers');assert.ok(Math.min(...oo)>-a.depth+.9,'with room to pass behind it: '+(a.depth+Math.min(...oo)).toFixed(2)+' m');}
  else assert.ok(Math.min(...oo)>.3&&Math.max(...oo)<2.2,'the cart stands out before its arch, close to the house');}
 assert.ok(ARCADE_STALLS.some(s=>s.out>0&&s.kind==='almonds')&&ARCADE_STALLS.filter(s=>s.out<0).length>=2,'one cart out before an arch, the tables inside');
 // a seller behind each, looking out at the street; somebody at every other one
 const sellers=k.people.filter(p=>Math.abs(Math.sin(p.heading)*-a.out[0]+Math.cos(p.heading)*-a.out[1]-1)<2e-3);assert.equal(sellers.length,ARCADE_STALLS.length);assert.ok(k.people.length>sellers.length&&k.people.every(p=>p.walking===false));
 for(const p of k.people)assert.ok(!k.obstacles.some(o=>{const ss=o.rings[0].map(q=>S(...q)),oo=o.rings[0].map(q=>O(...q));return S(p.x,p.z)>Math.min(...ss)&&S(p.x,p.z)<Math.max(...ss)&&O(p.x,p.z)>Math.min(...oo)&&O(p.x,p.z)<Math.max(...oo);}),'nobody stands in a stall');
 // the meshes: on the ground, under the walk's ceiling where they stand inside, nothing lettered
 const solid=k.group.children.find(m=>/stalls$/.test(m.name)),lights=k.group.children.find(m=>/lights$/.test(m.name));assert.ok(solid&&lights&&lights.material.isMeshBasicMaterial&&k.count.lights>=10);
 solid.geometry.computeBoundingBox();const P=solid.geometry.attributes.position;assert.ok(Math.abs(solid.geometry.boundingBox.min.y-G)<.02);let inside=0;
 for(let i=0;i<P.count;i++){assert.ok(Number.isFinite(P.getX(i)+P.getY(i)+P.getZ(i)));if(O(P.getX(i),P.getZ(i))<-SHOP.brick.pier[1]){inside++;assert.ok(P.getY(i)<a.top-G+G-.9,'under the ceiling');}}assert.ok(inside>500);
 const src=fs.readFileSync('src/copenhagen/arcade-stalls.js','utf8');assert.doesNotMatch(src,/CanvasTexture|fillText|TextGeometry/);
 assert.deepEqual(createArcadeStalls([{a:[0,0],b:[10,0],out:[0,-1],depth:3,h:4,top:4}],()=>0).count,{stalls:0,lights:0},'only under the brick walk');
});

test('the hot dog wagon stays before the church; the stalls are clear of it and of the tower',()=>{
 const k=createArcadeStalls(file.arcades,()=>G),wagon=HOTDOG_STANDS.at(-1);assert.ok(Math.hypot(wagon[0]-7,wagon[1]+136.5)<.01,'where it stood');
 for(const o of k.obstacles)for(const [x,z] of o.rings[0]){assert.ok(Math.hypot(x-wagon[0],z-wagon[1])>8);assert.ok(Math.hypot(x+12.87,z+152.13)>7.82+3,'clear of the tower and its porch');}
 const main=fs.readFileSync('src/main.js','utf8');assert.match(main,/createArcadeStalls\(data\.arcades,groundAt\);cityModel\.add\(as\.group\);addSolids\(as\.obstacles\);marketPeople\.push\(\.\.\.as\.people\)/);
 assert.ok(main.indexOf('createArcadeStalls(data.arcades')<main.indexOf('const sh=createShops('),'before the shops: their people are drawn with the shops\' people');
});

test('a café chair stands on four legs',()=>{
 const k=createCafes({tables:[[0,0,0,0]]}),mesh=k.group.children[0],g=mesh.geometry;g.computeBoundingBox();assert.ok(g.boundingBox.min.y<.01,'down to the ground');
 const P=g.attributes.position;let low=0;const feet=new Set();for(let i=0;i<P.count;i++)if(P.getY(i)<.01){low++;const r=Math.hypot(P.getX(i),P.getZ(i));if(r>.3)feet.add(Math.round(P.getX(i)*8)+','+Math.round(P.getZ(i)*8));}
 assert.ok(feet.size>=16,'sixteen chair feet on the ground about the table: '+feet.size);
 // each seat has a leg under each of its corners
 const seats=[];for(let k2=0;k2<4;k2++){const a2=k2*Math.PI/2+.4;seats.push([Math.cos(a2)*.75,Math.sin(a2)*.75]);}
 for(const [sx,sz] of seats){let n=0;for(const f of feet){const [x,z]=f.split(',').map(v=>+v/8);if(Math.hypot(x-sx,z-sz)<.34)n++;}assert.ok(n>=4,'four feet under the seat at '+sx.toFixed(2)+','+sz.toFixed(2)+': '+n);}
});
