// The 54th helper on ship 244, at Nyhavn's head (756.9,-86.5): "a walker can get into a slot between two shop fronts
// at the house corner with the KIOSK sign, and the walking camera then looks at the inside of a wall". The slot is half
// a metre between the kiosk's house and a piece of the next house (the model's own, kk-800--88). scripts/house-slots.mjs
// finds every such slot between two collision footprints and house-slots.json plugs them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {houseSlots,SLOT} from '../scripts/house-slots.mjs';
import {pointInPolygon,SpatialIndex} from '../src/geo.js';

const box=(id,x0,z0,x1,z1)=>({id,rings:[[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]]});
test('two houses a walker\'s width apart: one plug, as long and as wide as the slot',()=>{
 assert.deepEqual(SLOT,{MINW:.5,MAXW:1,MINL:1.5,STEP:.25},'someone on foot is 0.56 m wide');
 const s=houseSlots([box('a',0,0,10,6),box('b',0,6.7,10,12)]);assert.equal(s.length,1);
 const r=s[0].ring,xs=r.map(p=>p[0]),zs=r.map(p=>p[1]);assert.ok(Math.min(...xs)<=.01&&Math.max(...xs)>=9.7,'the slot\'s length (the last sample at a corner falls on the other house\'s edge)');assert.ok(Math.abs(Math.min(...zs)-6)<.01&&Math.abs(Math.max(...zs)-6.7)<.06,'from wall to wall');
 assert.ok(pointInPolygon(5,6.35,[r]),'its middle is shut');assert.ok(!pointInPolygon(5,5.9,[r])&&!pointInPolygon(5,6.9,[r]),'the houses are not');
});
test('what is no such slot stays open: too narrow to get into, wide enough to walk through, too short, a mapped way through',()=>{
 assert.equal(houseSlots([box('a',0,0,10,6),box('b',0,6.3,10,12)]).length,0,'0.3 m: nobody gets in');
 assert.equal(houseSlots([box('a',0,0,10,6),box('b',0,7.3,10,12)]).length,0,'1.3 m: a passage');
 assert.equal(houseSlots([box('a',0,0,10,6),box('b',9,6.7,19,12)]).length,0,'1 m of overlap: a corner, not a slot');
 const pair=[box('a',0,0,10,6),box('b',0,6.7,10,12)];
 assert.equal(houseSlots(pair,[[[-5,6.35],[15,6.35]]]).length,0,'a footpath along it');assert.equal(houseSlots(pair,[[[5,-3],[5,15]]]).length,0,'a way across it (a gateway through both houses): a way leads there, it stays open too');assert.equal(houseSlots(pair,[[[-5,20],[15,20]]]).length,1,'a way elsewhere changes nothing');
});
test('a wedge that narrows: plugged from where it is a metre wide to where it is half a metre',()=>{
 const a={id:'a',rings:[[[0,0],[12,0],[12,-5],[0,-5]]]},b={id:'b',rings:[[[0,1.2],[12,.3],[12,6],[0,6]]]},s=houseSlots([a,b]);assert.equal(s.length,1);
 const xs=s[0].ring.map(p=>p[0]);assert.ok(Math.min(...xs)>2&&Math.min(...xs)<3.6,'from about x 2.7 (1 m wide)');assert.ok(Math.max(...xs)>8.6&&Math.max(...xs)<10,'to about x 9.3 (0.5 m)');
});
test('Copenhagen: the slot at Nyhavn\'s head is shut, with every other, and the game adds them to the houses',()=>{
 const d=JSON.parse(fs.readFileSync('public/cities/copenhagen/house-slots.json','utf8'));
 assert.match(d.source,/OpenStreetMap contributors, ODbL/);assert.match(d.source,/Københavns Kommune, 3D bymodel, CC BY 4\.0/);
 assert.ok(d.slots.length>1800&&d.slots.length<2200,`about two thousand in the city (${d.slots.length})`);assert.ok(d.slots.every(r=>r.length===8&&r.every(Number.isFinite)));
 const rings=d.slots.map((r,i)=>({id:'house-slot-'+i,rings:[[[r[0],r[1]],[r[2],r[3]],[r[4],r[5]],[r[6],r[7]]]]})),index=new SpatialIndex(rings);
 assert.ok(index.at(757.3,-87.05),'between the kiosk\'s house and the piece of the next one');assert.ok(index.at(758.7,-91.6),'and the slot on that piece\'s other side');
 assert.ok(!index.at(753,-84),'the quay before them is open');
 const wide=rings.filter(o=>{const r=o.rings[0];return Math.hypot(r[3][0]-r[0][0],r[3][1]-r[0][1])>1.06||Math.hypot(r[2][0]-r[1][0],r[2][1]-r[1][1])>1.06;});assert.equal(wide.length,0,'none wider than a metre');
 const main=fs.readFileSync('src/main.js','utf8');
 assert.match(main,/json\(dataUrl\('house-slots\.json'\)\)\.then\(s=>\{if\(city===here&&s\?\.slots\?\.length\)world\.cameraBuildings\.add\(s\.slots\.map\(\(r,i\)=>\(\{id:'house-slot-'\+i,slot:true,height:6,rings:\[\[\[r\[0\],r\[1\]\],\[r\[2\],r\[3\]\],\[r\[4\],r\[5\]\],\[r\[6\],r\[7\]\]\]\]\}\)\)\);\}\)/);
 assert.match(main,/world\.collisionBuildings=world\.cameraBuildings;/,'the camera\'s houses are the collisions\' houses: feet and cars stop at a plug');
 assert.match(main,/'model-sunk\.json','house-slots\.json'\]\)\];/,'and it is fetched ahead with today\'s files');
});
