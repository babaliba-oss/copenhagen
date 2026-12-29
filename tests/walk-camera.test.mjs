import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SpatialIndex} from '../src/geo.js';
import {travelCameraPose,WALK_LENS} from '../src/player-travel-renderer.js';
import {overviewCameraPose,CAMERA_CLEARANCE,FOLLOW_CLEAR} from '../src/driving-camera.js';

const house=(x0,z0,x1,z1)=>({rings:[[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]],bbox:[x0,z0,x1,z1]});
const off=(p,h)=>{const [x0,z0,x1,z1]=h.bbox,dx=Math.max(x0-p[0],0,p[0]-x1),dz=Math.max(z0-p[2],0,p[2]-z1);return Math.hypot(dx,dz);}; // metres from a pose's lens to a box, 0 inside

// The helpers on ships 230 and 233: walking 1.5 m off Østergade's south corner block, the picture's left half was the
// inside of its wall. The front bends toward the line behind the walker; the boom was tested on that line only and
// stopped 0.3 m short of the footprint, the lens a hand from the wall.
test('the walking camera keeps its lens off a wall beside it',()=>{
 // a walker heading west (heading PI/2: the lens stands east of him), a house whose corner comes to 0.25 m beside the boom 3 m behind him
 const h=house(3,.25,20,10),B=new SpatialIndex([h]),actor={x:0,z:0,heading:Math.PI/2,travelMode:'walk'};
 const free=travelCameraPose(actor,Math.PI/2,150,0,null),pose=travelCameraPose(actor,Math.PI/2,150,0,B);
 assert.ok(free.position[0]>4,'with nothing there the lens stands 4.4 m behind');assert.ok(off(free.position,h)<.3,'which is a hand from this wall: '+off(free.position,h).toFixed(2));
 assert.ok(off(pose.position,h)>=WALK_LENS.r*.9,'the lens comes in until it is clear all round (eight points on a ring: nine tenths of its radius at the least): '+off(pose.position,h).toFixed(2));assert.ok(pose.position[0]>=WALK_LENS.least-.01&&pose.position[0]<free.position[0]);
 assert.deepEqual(pose.target,free.target,'it still looks where the walker looks');
 // along a shop window, 0.4 m off the wall all the way: nothing to gain, the boom keeps its length
 const along=house(-20,.4,20,10),A=new SpatialIndex([along]);assert.deepEqual(travelCameraPose(actor,Math.PI/2,150,0,A).position,free.position);
 // a wall across the boom still stops it, as before
 const across=house(2,-5,3,5),X=new SpatialIndex([across]);assert.ok(travelCameraPose(actor,Math.PI/2,150,0,X).position[0]<2);
});

// The 9 m camera at (351.7,74.2) on Østergade was wholly inside the house across the street (the helper on ship 233),
// and on Amagertorv from (169,141) and (145,143) (ship 232): 13 to 22 m behind in a street 12 m wide.
test('on foot the Follow camera is not inside the house behind the walker',()=>{
 const h=house(-10,6,10,30),B=new SpatialIndex([h]),walker={x:0,z:0};
 const free=overviewCameraPose(walker,0,150),pose=overviewCameraPose(walker,0,150,false,B);
 assert.ok(free.position[2]>13&&off(free.position,h)===0,'left alone it stands inside the house');
 assert.ok(off(pose.position,h)>=CAMERA_CLEARANCE.r-FOLLOW_CLEAR.step,'now before it: '+off(pose.position,h).toFixed(2));assert.ok(pose.position[2]>=FOLLOW_CLEAR.least&&pose.position[2]<6);
 assert.equal(pose.position[1],free.position[1],'at its own height');assert.deepEqual(pose.target,free.target);
 assert.deepEqual(overviewCameraPose(walker,0,150,true,B),overviewCameraPose(walker,0,150,true),'the bird view is over the roofs and is left alone');
 // a footprint the walker stands in (a passage, a covered walk) does not pull the lens onto his head
 const over=new SpatialIndex([house(-3,-3,3,3)]);assert.deepEqual(overviewCameraPose(walker,0,150,false,over).position,free.position);
 // nearer than the least: it stays the least behind
 const tight=new SpatialIndex([house(-10,2,10,30)]);assert.equal(overviewCameraPose(walker,0,150,false,tight).position[2],FOLLOW_CLEAR.least);
 const main=fs.readFileSync('src/main.js','utf8');assert.match(main,/overviewCameraPose\(car,heading,viewSpan,highCamera,travel\?\.mode==='walk'\?world\.travelCameraBuildings:null\)/,'on foot only: in the car the houses between are faded instead');
});
