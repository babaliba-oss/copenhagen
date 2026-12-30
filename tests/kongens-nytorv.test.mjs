// "You are in kongens now, work from maps to make it better" (Daniel, 29 Dec 2026). docs/places/kongens-nytorv.md: the
// square is granite setts from the kerbs in to Krinsen, no tree stands on the lawn, a railing and benches go round it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {settPaving,SETT_KEY,setSettSquares,buildSurfaceTile} from '../src/surface-tiles.js';
import {SETT_SQUARES,KRINSEN,krinsenPoint,noKrinsenTrees,createKongensNytorv,ringOutside} from '../src/copenhagen/kongens-nytorv.js';
import {pointInPolygon} from '../src/geo.js';
import {expandCity} from '../src/city-pack.js';

const tri=(x,z,y,c)=>[x,y,z,...c, x+2,y,z,...c, x,y,z+2,...c],SLAB=[.7,.7,.72],TRACK=[.58,.48,.38],ASPHALT=[.2,.2,.21];
const sq=[{ring:[[0,0],[100,0],[100,100],[0,100]],bbox:[0,0,100,100]}];
test('slab paving inside a square\'s ring takes the setts\' colour; tracks, carriageway, gravel, lawn and everything outside keep theirs',()=>{
 assert.deepEqual(SETT_KEY,[.402,.397,.342]);
 const a=new Float32Array([...tri(10,10,.05,SLAB),...tri(20,10,.0505,TRACK),...tri(30,10,.07,ASPHALT),...tri(40,10,.062,SLAB),...tri(50,10,.03,[.4,.6,.3]),...tri(150,10,.05,SLAB),...tri(60,10,.045,SLAB)]),before=Array.from(a);
 assert.equal(settPaving(a,sq),2);
 for(const k of [0,6*18])for(const o of [0,6,12]){assert.ok(Math.abs(a[k+o+3]-.402)<1e-6&&Math.abs(a[k+o+4]-.397)<1e-6&&Math.abs(a[k+o+5]-.342)<1e-6);assert.equal(a[k+o+1],before[k+o+1],'the level stays the paving\'s');}
 for(const k of [1,2,3,4,5].map(i=>i*18))assert.deepEqual(Array.from(a.slice(k,k+18)),before.slice(k,k+18));
 const b=Float32Array.from(before);assert.equal(settPaving(b,[]),0);assert.equal(settPaving(b,null),0);assert.deepEqual(Array.from(b),before,'no square: nothing changes (every other city)');
});
test('the ring of Kongens Nytorv: the square inside its roads',()=>{
 assert.equal(SETT_SQUARES.length,1);const s=SETT_SQUARES[0],inR=(x,z)=>pointInPolygon(x,z,[s.ring]);assert.equal(s.name,'Kongens Nytorv');
 for(const [x,z,what] of [[624.6,-57.9,'Krinsen'],[599.3,-3.4,'the Christmas tree\'s spot'],[612,12,'the group by the south corner'],[660,-80,'the side toward Nyhavn'],[590,-100,'the north-west part']])assert.ok(inR(x,z),what);
 for(const [x,z,what] of [[599.38,46.28,'the car\'s start, in its lane'],[552,-60,'the hotel\'s pavement across the road'],[720,-70,'Nyhavn\'s head'],[600,-145,'north of the road']])assert.ok(!inR(x,z),what);
 assert.deepEqual(s.bbox,[560,-131,700,25]);
});
test('the real tiles: twelve thousand square metres of the square become setts, and nothing but slab paving',()=>{
 let n=0,m2=0;for(const t of ['1_-1','2_-1','1_0','2_0']){let b=fs.readFileSync(`public/cities/copenhagen/surfaces/${t}.bin.pack`);if(b[0]===31&&b[1]===139)b=zlib.gunzipSync(b);const a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)),was=Float32Array.from(a);n+=settPaving(a,SETT_SQUARES);
  for(let k=0;k+17<a.length;k+=18){if(a[k+3]===was[k+3]&&a[k+4]===was[k+4])continue;assert.ok(was[k+1]>.04&&was[k+1]<.06&&was[k+3]-was[k+5]<=.15,'it was slab paving');assert.ok(was[k+3]>.55,'and pale');m2+=Math.abs((a[k+6]-a[k])*(a[k+14]-a[k+2])-(a[k+8]-a[k+2])*(a[k+12]-a[k]))/2;}}
 assert.ok(n>600&&n<950,`${n} triangles`);assert.ok(m2>10500&&m2<13500,`${Math.round(m2)} m2`);
});
test('no made-up tree stands on Krinsen\'s lawn; the register\'s limes round it stay',()=>{
 const d=expandCity(JSON.parse(zlib.gunzipSync(fs.readFileSync('public/cities/copenhagen/city.pack')))),out=noKrinsenTrees(d.trees,d.parks);
 assert.equal(d.trees.length-out.length,15);const near=l=>l.filter(t=>Math.hypot(t.p[0]-KRINSEN.x,t.p[1]-KRINSEN.z)<62);
 assert.equal(near(out).filter(t=>t.src==='kk'&&/^Tilia/.test(t.species)).length,80,'the double oval of limes');assert.ok(near(out).every(t=>Math.hypot(t.p[0]-KRINSEN.x,t.p[1]-KRINSEN.z)>25),'nothing within 25 m of the statue');
 assert.equal(noKrinsenTrees(d.trees,[]),d.trees);assert.equal(noKrinsenTrees(out,d.parks),out,'nothing more to take: the same list');
 const lawn=d.parks.find(p=>p.name==='Krinsen').rings[0];let cx=0,cz=0;for(const p of lawn){cx+=p[0];cz+=p[1];}assert.ok(Math.hypot(cx/lawn.length-KRINSEN.x,cz/lawn.length-KRINSEN.z)<.6,'KRINSEN is the pack\'s lawn');
 for(const p of lawn){const dx=p[0]-KRINSEN.x,dz=p[1]-KRINSEN.z,c=Math.cos(KRINSEN.turn),s=Math.sin(KRINSEN.turn),e=Math.hypot((dx*c+dz*s)/KRINSEN.a,(-dx*s+dz*c)/KRINSEN.b);assert.ok(e>.85&&e<1.03,`the lawn's outline is near the ellipse (${e.toFixed(2)})`);}
});
test('round Krinsen: three bands of darker setts, a railing one cannot walk through, twelve benches with their backs to the lawn',()=>{
 const d=expandCity(JSON.parse(zlib.gunzipSync(fs.readFileSync('public/cities/copenhagen/city.pack')))),lawn=d.parks.find(p=>p.name==='Krinsen').rings[0];
 const {group,obstacles,count}=createKongensNytorv((x,z)=>5+x*.001,{parks:d.parks});assert.deepEqual(group.children.map(m=>m.name),['Kongens Nytorv: the bands round Krinsen','Kongens Nytorv: the railing round Krinsen','Kongens Nytorv: the benches round Krinsen']);
 const e=(x,z,out=0)=>{const dx=x-KRINSEN.x,dz=z-KRINSEN.z,c=Math.cos(KRINSEN.turn),s=Math.sin(KRINSEN.turn);return Math.hypot((dx*c+dz*s)/(KRINSEN.a+out),(-dx*s+dz*c)/(KRINSEN.b+out));};
 const toLawn=(x,z)=>{let best=1e9;for(let i=0;i<lawn.length;i++){const a=lawn[i],b=lawn[(i+1)%lawn.length],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l));best=Math.min(best,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t));}return best;};
 const bands=group.children[0].geometry,p=bands.attributes.position;assert.equal(p.count,3*160*2*3);assert.ok(bands.attributes.uv,'in the scan\'s metres');assert.deepEqual(KRINSEN.bands,[2.5,5,7.5]);
 for(let i=0;i<p.count;i+=97){assert.ok(Math.abs(p.getY(i)-(5+p.getX(i)*.001)-.058)<1e-4,'on the ground, over the paving');const k=Math.floor(i/(160*6)),b=KRINSEN.bands[k];assert.ok(e(p.getX(i),p.getZ(i),b-.5)>=1-1e-3&&e(p.getX(i),p.getZ(i),b+.5)<=1+1e-3,'a metre wide round its ellipse');}
 for(let i=0;i<p.count;i+=3)assert.ok(bands.attributes.normal.getY(i)>.99,'every piece faces up');
 assert.ok(Math.max(...KRINSEN.bands)+.5<.4*KRINSEN.b,'inside the inner row of limes (1.4 times the lawn, 9.2 m out at the sides)');
 const rails=obstacles.filter(o=>o.kind==='fence'),benches=obstacles.filter(o=>o.kind==='bench');assert.equal(rails.length,count.posts);assert.ok(count.posts>65&&count.posts<95,`${count.posts} posts about 2.1 m apart`);assert.equal(benches.length,12);assert.equal(count.benches,12);
 // the railing follows the lawn's own outline, a step outside it, and is shut all the way round: each piece begins where the last one ended
 const mid=o=>[(o.rings[0][0][0]+o.rings[0][3][0])/2,(o.rings[0][0][1]+o.rings[0][3][1])/2],end=o=>[(o.rings[0][1][0]+o.rings[0][2][0])/2,(o.rings[0][1][1]+o.rings[0][2][1])/2];
 rails.forEach((o,i)=>{const a=mid(o),b=end(o),nx=mid(rails[(i+1)%rails.length]);assert.ok(Math.hypot(b[0]-nx[0],b[1]-nx[1])<.02,`piece ${i} joins the next`);assert.ok(Math.hypot(b[0]-a[0],b[1]-a[1])<2.6);assert.ok(!pointInPolygon(a[0],a[1],[lawn]),'outside the lawn');const off=toLawn(a[0],a[1]);assert.ok(off>.2&&off<.6,`${off.toFixed(2)} m off its edge`);});
 for(const b of benches){const cx=(b.bbox[0]+b.bbox[2])/2,cz=(b.bbox[1]+b.bbox[3])/2,off=toLawn(cx,cz);assert.ok(!pointInPolygon(cx,cz,[lawn])&&off>.9&&off<1.7,`a bench ${off.toFixed(2)} m outside the lawn`);assert.ok(!rails.some(o=>b.rings[0].some(c=>pointInPolygon(c[0],c[1],o.rings))),'clear of the railing');}
 const sq=ringOutside([[0,0],[10,0],[10,10],[0,10]],1,2);assert.equal(sq.length,24);assert.ok(sq.every(q=>(q.x<-.99||q.x>10.99||q.z<-.99||q.z>10.99)),'a metre outside a square, all round');assert.ok(sq.every(q=>Math.abs(Math.hypot(q.nx,q.nz)-1)<1e-9&&(q.x+q.nx*.5-5)**2+(q.z+q.nz*.5-5)**2>(q.x-5)**2+(q.z-5)**2),'each with the way out');
 // without the pack's lawn: the ellipse
 const plain=createKongensNytorv(()=>0);assert.equal(plain.obstacles.filter(o=>o.kind==='bench').length,12);const q=krinsenPoint(1,0);assert.ok(Math.abs(e(q.x,q.z)-1)<1e-9&&Math.abs(Math.hypot(q.nx,q.nz)-1)<1e-9);const o=krinsenPoint(1,2);assert.ok((o.x-q.x)*q.nx+(o.z-q.z)*q.nz>1.5,'the normal points out');
});
test('the game: the square is set before a tile is built, the worker is told, the shader knows the colour',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),ground=fs.readFileSync('src/main-ground.js','utf8'),worker=fs.readFileSync('src/surface-worker.js','utf8'),tiles=fs.readFileSync('src/surface-tiles.js','utf8');
 assert.match(main,/setSettSquares\(city\.id==='copenhagen'\?\[\.\.\.SETT_SQUARES,\.\.\.NYHAVN_SQUARES,\.\.\.strogetSquares\(data\.pavement\)\]:null\);if\(city\.id==='copenhagen'\)data\.trees=noKrinsenTrees\(data\.trees,data\.parks\);/,'today\'s Copenhagen only (1760 has its own ground), and another city clears it');
 assert.match(main,/if\(city\.id==='copenhagen'\)\{const kn=createKongensNytorv\(groundAt,\{parks:data\.parks\}\);cityModel\.add\(kn\.group\);addSolids\(kn\.obstacles\);\}/);
 assert.match(tiles,/fillRoadScraps\(floats\);fillPavingSlivers\(floats\);settPaving\(floats,setts\);floats=underRaisedDecks\(floats,raised\);/,'after the scraps and slivers have their class');
 assert.match(tiles,/if\(settSquares!==sentSetts\)\{sentSetts=settSquares;worker\.postMessage\(\{setts:settSquares\.map\(s=>\(\{ring:s\.ring,bbox:s\.bbox,key:s\.key\}\)\)\}\);\}/);
 assert.match(worker,/if\(data\.setts\)\{setts=data\.setts;return;\}/);assert.match(worker,/buildSurfaceTile\(data\.floats,water,bridges,raised,setts\)/);
 assert.match(ground,/bool settSquare=abs\(diffuseColor\.r-0\.402\)<0\.012&&abs\(diffuseColor\.g-0\.397\)<0\.012&&abs\(diffuseColor\.b-0\.342\)<0\.012;/);assert.match(ground,/if\(settSquare\)\{vec2 su=vGround\.xz\/vec2\(2\.2,1\.1\);vec3 st=textureGrad\(tSettsC,su,/);
 setSettSquares(null);
});
