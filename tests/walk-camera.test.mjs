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

// In a shop's room, a covered walk or a passage the walker stands inside the model's own footprint of the house. Every
// place on the boom was then "in a building" and the lens sat on his neck.
test('a footprint the walker stands in does not stop the boom; a wall inside it does',()=>{
 const whole=house(-10,-10,10,10),strip=house(-5,2.5,5,2.8),actor={x:0,z:0,heading:0,travelMode:'walk'}; // the house's footprint all round him, a room's wall 2.5 m behind him
 const free=travelCameraPose(actor,0,150,0,null),inHouse=travelCameraPose(actor,0,150,0,new SpatialIndex([whole]));
 assert.deepEqual(inHouse.position,free.position,'inside a footprint alone the boom keeps its length');
 const room=travelCameraPose(actor,0,150,0,new SpatialIndex([whole,strip]));assert.ok(room.position[2]<2.5&&room.position[2]>=WALK_LENS.least-.01,'the room\'s wall holds the lens: '+room.position[2].toFixed(2));
 assert.match(fs.readFileSync('src/main.js','utf8'),/world\.travelCameraBuildings=\{at:\(x,z,skip\)=>world\.cameraBuildings\.at\(x,z,skip\)\|\|marketCameraObstacles\.at\(x,z,skip\)\|\|walkPiers\.at\(x,z,skip\)\}/);
});

// The helper on ship 235: backed against SMYKKESKRINET's window the walker was not in the picture, the camera stood behind
// the shop front; at Østergade's south corner block (378,63) the left half of the picture was the front's inside. The
// camera keeps out of the mapped outlines, and the model's wall with the shop front on it stands up to a metre before the
// outline. Every shop front is a solid to the walking camera (copenhagen/shops.js `lens`).
test('a shop front is a wall to the walking camera, though the mapped outline lies a metre behind it',async()=>{
 const {createShops,SHOP}=await import('../src/copenhagen/shops.js');
 const front={name:'A',kind:'clothes',a:[0,0],b:[10,0],out:[0,-1],door:.5,y:0,top:3.38},sh=createShops({shops:[front],arcades:[]},()=>0),outline=house(0,1,10,12); // the street at z < 0, the glass at z = -0.07, the outline from z = 1
 const index=list=>{const I=new SpatialIndex(list);return {at:(x,z,skip)=>I.at(x,z,skip)};};
 const backed={x:5,z:-.4,heading:0,travelMode:'walk'},before=travelCameraPose(backed,0,150,0,index([outline])),now=travelCameraPose(backed,0,150,0,index([outline,...sh.cameraSolids]));
 assert.ok(before.position[2]>0,'the outline alone let the lens in behind the glass: z '+before.position[2].toFixed(2));assert.ok(now.position[2]<=-SHOP.out-.2,'now it stays a hand before the glass: z '+now.position[2].toFixed(2));
 assert.equal(now.near,WALK_LENS.near,'and the near plane comes in while the boom is that short');assert.equal(travelCameraPose({x:5,z:-6,heading:0,travelMode:'walk'},0,150,0,index([outline,...sh.cameraSolids])).near,undefined,'not in the open');
 assert.match(fs.readFileSync('src/main.js','utf8'),/const n=pose\.near\|\|CAMERA_NEAR;if\(camera\.near!==n\)\{camera\.near=n;camera\.updateProjectionMatrix\(\);\}/);
 // walking along the front 0.4 m off it: the boom runs beside the solid and keeps its length
 const along={x:2,z:-.4,heading:-Math.PI/2,travelMode:'walk'},free=travelCameraPose(along,-Math.PI/2,150,0,null),held=travelCameraPose(along,-Math.PI/2,150,0,index([outline,...sh.cameraSolids]));
 assert.deepEqual(held.position,free.position);
 // a front that bends toward the boom: the lens stops a lens's clearance before the glass, not on it
 const bend={name:'B',kind:'clothes',a:[10,0],b:[20,-2.5],out:[-.2425,-.9701],door:.5,y:0,top:3.38},two=createShops({shops:[front,bend],arcades:[]},()=>0),cut=travelCameraPose({x:9,z:-.4,heading:Math.PI/2,travelMode:'walk'},Math.PI/2,150,0,index([outline,...two.cameraSolids])),[px,,pz]=cut.position;
 const off=-((px-10)*-.2425+(pz-0)*-.9701);assert.ok(px>10?off<=-SHOP.lensOut+.05:pz<-.2,'the lens is '+(px>10?(-off).toFixed(2)+' m before the bent front\'s wall':'still beside the first front'));
});

// From 1 m beside LINJE's door on Østergade (29 Dec 2026) the boom went in through the open doorway: the picture was the
// shop's room with the walker outside in the door. A room is a solid to the camera of a walker outside it, and his own
// place to one inside it.
test('a shop\'s room is shut to the camera of a walker outside it, and open to one inside',async()=>{
 const {createShops,SHOP}=await import('../src/copenhagen/shops.js');
 const s={name:'A',kind:'clothes',a:[0,0],b:[10,0],out:[0,-1],door:.5,y:0,top:3.38,room:{t0:2.4,t1:7.6,depth:4,door:5}},sh=createShops({shops:[s],arcades:[]},()=>0),outline={rings:[[[0,1],[2.4,1],[2.4,4],[7.6,4],[7.6,1],[10,1],[10,12],[0,12]]],bbox:[0,1,10,12]};
 const I=new SpatialIndex([outline,...sh.cameraSolids]),index={at:(x,z,skip)=>I.at(x,z,skip)};
 const outside=travelCameraPose({x:5,z:-.5,heading:0,travelMode:'walk'},0,150,0,index);assert.ok(outside.position[2]<0,'his back to the open door: the lens stays in the street, z '+outside.position[2].toFixed(2));
 const inside=travelCameraPose({x:5,z:2,heading:Math.PI,travelMode:'walk'},Math.PI,150,0,index);assert.ok(inside.position[2]<-1,'in the room, facing the counter: the boom runs out through the door, z '+inside.position[2].toFixed(2));
 const facingOut=travelCameraPose({x:5,z:1.5,heading:0,travelMode:'walk'},0,150,0,index);assert.ok(facingOut.position[2]>1.5&&facingOut.position[2]<4,'in the room, facing the door: the lens is in the room, z '+facingOut.position[2].toFixed(2));
});
