// "continue with the areas to make them more nice ... the main areas" (Daniel, 29 Dec 2026). Round 94
// (docs/places/marmorkirken.md): the city's model has the Marble Church measured, but the game painted the dome's steep
// lower third as wall, its drum had no glass and its front towards Amalienborg was a flat wall with three narrow
// windows. src/copenhagen/marmorkirken.js lays a copper skin with ribs and round windows over the dome, sets glass in the
// drum's bays and builds the temple front with steps one walks.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {MARBLE_CHURCH,churchFront,churchBays,churchDeckRing,churchDeckHeight,churchColumns,churchDecks,createMarbleChurch} from '../src/copenhagen/marmorkirken.js';
import {pointInRing} from '../src/geo.js';

const dir='public/cities/copenhagen/',M=MARBLE_CHURCH,F=churchFront();
let corners=null;const model=()=>{if(corners)return corners;const index=JSON.parse(fs.readFileSync(dir+'buildings3d-index.json','utf8')),tile=index.tiles.find(t=>t.parts.some(p=>p.id===M.part)),p=tile.parts.find(q=>q.id===M.part);
 let b=fs.readFileSync(dir+tile.file);if(b[0]===31&&b[1]===139)b=zlib.gunzipSync(b);const a=new Float32Array(b.buffer,b.byteOffset,Math.floor(b.byteLength/4));corners=[];for(let i=p.start;i<p.start+p.count;i++)corners.push([a[i*5],a[i*5+1],a[i*5+2]]);return corners;};

test('the dome\'s skin follows the model\'s own rings, a hand outside them',()=>{
 const V=model(),[cx,cz]=M.centre;
 for(const [r,y] of M.dome){const ring=V.filter(v=>Math.abs(v[1]-y)<.06).map(v=>Math.hypot(v[0]-cx,v[2]-cz)).filter(d=>Math.abs(d-r)<.25);assert.ok(ring.length>=300,`the model has a ring of ${r} m at ${y} m (${ring.length} corners)`);}
 assert.ok(M.skin>.1&&M.skin<.4);for(let i=1;i<M.dome.length;i++)assert.ok(M.dome[i][1]>M.dome[i-1][1]&&M.dome[i][0]<=M.dome[i-1][0],'up and in');
 assert.equal(M.ribs,12);const bays=churchBays();assert.equal(bays.length,12);assert.ok(Math.abs(bays[0]-M.axis*Math.PI/180)<1e-9,'a round window on the church\'s axis');
 const o=F.o,axis=[Math.cos(bays[0]),Math.sin(bays[0])];assert.ok(o[0]*axis[0]+o[1]*axis[1]>.999,'the axis is the way the temple front looks');
});

test('the drum\'s glass stands on the model\'s recessed bays, not inside the wall',()=>{
 // corners of the model's drum between 18 and 28 m lie on two rings: the bays at 18.4 m and the piers at 18.9 m
 const V=model(),[cx,cz]=M.centre,near=(deg,lo,hi,wide=5)=>V.filter(v=>v[1]>17&&v[1]<29.5).filter(v=>{const d=Math.hypot(v[0]-cx,v[2]-cz),a=Math.atan2(v[2]-cz,v[0]-cx)*180/Math.PI;return d>lo&&d<hi&&Math.abs(((a-deg+540)%360)-180)<wide;}).length;
 assert.ok(near(M.axis,18.2,18.6,9)>0,'a bay on the axis (its wall\'s corners are at its two edges)');assert.equal(near(M.axis,18.7,19.2),0,'no pier there');assert.ok(near(M.axis+15,18.7,19.2)>0,'a pier between two bays');
 assert.ok(M.drum.r>18.39&&M.drum.r<18.6,'a hand before the bay\'s wall (18.38 m)');assert.ok(M.drum.sill>17.3&&M.drum.spring+M.drum.half<29,'inside the bay\'s height');
});

test('the temple front stands before the model\'s flat wall: its line, eaves and width are the model\'s',()=>{
 assert.ok(Math.abs(F.len-18.7)<.05);const V=model().filter(v=>Math.abs(F.O(v[0],v[2]))<.6&&F.S(v[0],v[2])>-.5&&F.S(v[0],v[2])<F.len+.5);
 assert.ok(V.length>20,'the model has a wall on the line');const top=Math.max(...V.map(v=>v[1]));assert.ok(Math.abs(top-17.5)<.3,'its gable');assert.ok(V.some(v=>Math.abs(v[1]-M.eaves)<.1),'its eaves at 13.8');assert.ok(M.apex>=top&&M.apex<top+.8,'the pediment covers the model\'s gable');
 const K=M.columns;assert.equal(K.at.length,4);for(let i=1;i<4;i++)assert.ok(Math.abs(K.at[i]-K.at[i-1]-2.94)<.01);assert.ok(K.at[0]-K.r[0]-M.pier[1]>1.5&&M.pier[2]-K.at[3]-K.r[0]>1.5,'a way between pier and column');assert.ok(K.at[1]-K.at[0]-2*K.r[0]>1.5,'a way between two columns');
 assert.ok(Math.abs((K.at[0]+K.at[3])/2-F.len/2)<.02,'the columns stand about the front\'s middle');
});

test('the steps are a raised deck one can step onto from the street; columns, piers and the wall hold the walker',()=>{
 const g=()=>-3,d=churchDecks(g)[0],ring=churchDeckRing();assert.equal(d.id,'marmorkirken-steps');assert.equal(d.floor,true);
 assert.ok(pointInRing(...F.at(9,4),ring)&&!pointInRing(...F.at(9,4.4),ring)&&pointInRing(...F.at(9,.2),ring));
 const h=o=>+(churchDeckHeight(...F.at(9,o),-3)+3).toFixed(2);assert.deepEqual([h(4.1),h(3.7),h(3.3),h(1)],[.14,.28,.42,.42]);assert.ok(M.steps.rise<.45,'each step under the height a walker mounts (terrain.js MOUNT 0.45)');
 assert.ok(Math.abs(d.heightAt(...F.at(9,1))+2.58)<1e-9);
 const [c]=churchColumns();assert.ok(d.bars(c[0]+1.2,c[1],c[0]+.5,c[1]),'into a column');assert.ok(!d.bars(...F.at(6.4,3),...F.at(6.4,2)),'between two columns');assert.ok(d.bars(...F.at(9,.5),...F.at(9,.2)),'into the wall with the doors');assert.ok(d.bars(...F.at(2.5,2),...F.at(2.1,2)),'into a pier');assert.ok(!d.bars(...F.at(2.1,2),...F.at(2.5,2)),'out of it again');
});

test('what is built: skin, twelve ribs, twelve round windows, glass in twelve bays, four columns, two piers, three doors',()=>{
 const r=createMarbleChurch(()=>-3);assert.deepEqual({...r.count,pieces:0},{eyes:12,ribs:12,panes:12,columns:4,piers:2,doors:3,pieces:0});
 let tri=0,box=null;r.group.traverse(o=>{if(o.isMesh){const p=o.geometry.attributes.position;tri+=p.count/3;assert.ok(o.geometry.attributes.color);for(let i=0;i<p.array.length;i++)assert.ok(Number.isFinite(p.array[i]));o.geometry.computeBoundingBox();box=o.geometry.boundingBox;}});
 assert.ok(tri>5000&&tri<9000,tri+' triangles');assert.ok(box.max.y>69&&box.max.y<70.5,'the cross on the spire (67.7 m in the model)');
 assert.equal(r.obstacles.length,1);assert.equal(r.obstacles[0].kind,'steps');const run=M.steps.floor+(M.steps.n-1)*M.steps.tread;
 assert.ok(!pointInRing(...F.at(9,run-.2),r.obstacles[0].rings[0])&&pointInRing(...F.at(9,run-.6),r.obstacles[0].rings[0]),'the lowest tread is free of the solid: feet step onto it; a car\'s nose stops at the second');
 const src=fs.readFileSync('src/copenhagen/marmorkirken.js','utf8');assert.ok(!/TextGeometry|CanvasTexture|fillText/.test(src),'no lettering, no pictures: plain shapes');
});

test('the game builds it, and the church takes none of the game\'s ordinary windows',()=>{
 assert.match(fs.readFileSync('src/main.js','utf8'),/const mk=createMarbleChurch\(groundAt\);cityModel\.add\(mk\.group\);addSolids\(mk\.obstacles\);addRaisedDecks\(mk\.decks\);/);
 const e=JSON.parse(fs.readFileSync(dir+'house-colours.json','utf8')).houses[M.part];assert.equal(e.windows,false);assert.equal(e.roof,'#5f9480');assert.equal(e.roof,M.colour.copper,'the skin is the roof\'s copper');
});
