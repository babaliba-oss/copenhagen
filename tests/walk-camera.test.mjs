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
 // along a wall, 0.4 m off it all the way: the boom keeps its length and the lens steps aside, away from the wall, until
 // nothing is within WALK_LENS.clear of it (SMYKKESKRINET's east end, 29 Dec 2026: the lens 0.2 m off the front, the wall
 // a third of the picture; the drawn walls stand up to 0.5 m before the footprints the camera knows)
 const along=house(-20,.4,20,10),A=new SpatialIndex([along]),beside=travelCameraPose(actor,Math.PI/2,150,0,A);assert.equal(beside.position[0],free.position[0],'the boom\'s length is kept');
 assert.ok(off(beside.position,along)>=WALK_LENS.clear-.01&&off(beside.position,along)<=WALK_LENS.clear+.11,'the lens '+off(beside.position,along).toFixed(2)+' m off the wall');assert.ok(beside.position[2]<0,'on the street\'s side');assert.deepEqual(beside.target,free.target);assert.equal(beside.near,undefined);
 // 1.5 m off the wall it stays behind the walker, as it does in the open
 assert.deepEqual(travelCameraPose({...actor,z:-1.1},Math.PI/2,150,0,A).position,travelCameraPose({...actor,z:-1.1},Math.PI/2,150,0,null).position);
 // in a passage there is no side to step to: behind the walker; the near plane comes in where the walls are within WALK_LENS.tight
 {const P=new SpatialIndex([along,house(-20,-10,20,-.4)]),inPassage=travelCameraPose(actor,Math.PI/2,150,0,P);assert.deepEqual(inPassage.position,free.position);assert.equal(inPassage.near,undefined);
  const N=new SpatialIndex([house(-20,.25,20,10),house(-20,-10,20,-.25)]),narrow=travelCameraPose(actor,Math.PI/2,150,0,N);assert.deepEqual(narrow.position,free.position);assert.equal(narrow.near,WALK_LENS.near);}
 // a wall on the walker's other side: aside the other way; never more than WALK_LENS.side
 {const other=house(-20,-10,20,-.4),o=travelCameraPose(actor,Math.PI/2,150,0,new SpatialIndex([other]));assert.ok(o.position[2]>0&&o.position[2]<=WALK_LENS.side+1e-9);assert.ok(WALK_LENS.clear>=.8&&WALK_LENS.side<=1.2);}
 // with his back on a wall the boom is a hand long and the lens over his head: he looks out over the street, not at the paving before his feet
 {const wall=house(.4,-10,3,10),pressed=travelCameraPose(actor,Math.PI/2,150,0,new SpatialIndex([wall]));assert.ok(pressed.position[0]<WALK_LENS.least);assert.ok(pressed.target[0]<free.target[0]-3,'the look\'s target '+(-pressed.target[0]).toFixed(1)+' m ahead, '+(-free.target[0]).toFixed(1)+' in the open');assert.equal(pressed.target[1],free.target[1]);}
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

// The helper on ship 236: backed against SMYKKESKRINET's window the walker stood 0.26 m off the wall's line, inside the
// front's camera solid (it reached 0.3 m out), which was then his own place and was passed: the lens went in behind the
// glass as before. Walking along the window at that distance the boom kept its length and the near plane cut the front.
test('pressed on a shop window, 0.26 m off the wall: the lens stays before the glass, and the near plane comes in beside it',async()=>{
 const {createShops,SHOP}=await import('../src/copenhagen/shops.js');
 const front={name:'A',kind:'clothes',a:[0,0],b:[10,0],out:[0,-1],door:.5,y:0,top:3.38},sh=createShops({shops:[front],arcades:[]},()=>0),outline=house(0,1,10,12),I=new SpatialIndex([outline,...sh.cameraSolids]),index={at:(x,z,skip)=>I.at(x,z,skip)};
 const backed=travelCameraPose({x:5,z:-.26,heading:0,travelMode:'walk'},0,150,0,index);assert.ok(backed.position[2]<-SHOP.out-.05,'before the glass: z '+backed.position[2].toFixed(2));assert.equal(backed.near,WALK_LENS.near);
 const along=travelCameraPose({x:8,z:-.26,heading:-Math.PI/2,travelMode:'walk'},-Math.PI/2,150,0,index),free=travelCameraPose({x:8,z:-.26,heading:-Math.PI/2,travelMode:'walk'},-Math.PI/2,150,0,null);
 assert.equal(along.position[0],free.position[0],'along the window the boom keeps its length');assert.ok(along.position[2]<=-WALK_LENS.clear+.01&&along.position[2]>=-.26-WALK_LENS.side-.01,'and the lens stands aside, '+(-along.position[2]).toFixed(2)+' m off the wall\'s line');assert.equal(along.near,undefined,'the near plane as usual there');
 // beside the door of a shop with a room, and past the room's end: the boom keeps its length all along the front (the strip before the wall is one piece)
 {const s={...front,room:{t0:2.4,t1:7.6,depth:4,door:5}},shop=createShops({shops:[s],arcades:[]},()=>0),K=new SpatialIndex([outline,...shop.cameraSolids]),ix={at:(x,z,skip)=>K.at(x,z,skip)};
  for(const x of [1,2.2,4,5.9,7.4,8.5]){const w={x,z:-.26,heading:Math.PI/2,travelMode:'walk'},p=travelCameraPose(w,Math.PI/2,150,0,ix),f=travelCameraPose(w,Math.PI/2,150,0,null);assert.ok(Math.abs(p.position[0]-f.position[0])<1e-9,'the boom is whole with the walker at '+x+': lens at x '+p.position[0].toFixed(2));if(p.position[0]<9.5)assert.ok(p.position[2]<-.5,'and stands aside while it is beside the front: '+p.position[2].toFixed(2));}
  const inRoom=travelCameraPose({x:5,z:2,heading:Math.PI,travelMode:'walk'},Math.PI,150,0,ix);assert.ok(inRoom.position[2]<-1,'in the room, facing the counter: the boom runs out through the door and the strip before it, z '+inRoom.position[2].toFixed(2));
  const backToDoor=travelCameraPose({x:5,z:-2,heading:0,travelMode:'walk'},0,150,0,ix);assert.ok(backToDoor.position[2]<0,'from the street, his back to the open door: the strip holds the lens out, z '+backToDoor.position[2].toFixed(2));}
 {const src=fs.readFileSync('src/player-travel-renderer.js','utf8');assert.match(src,/WALK_RING\.some\(\(\[dx,dz\]\)=>hit\(px\+dx\*WALK_LENS\.tight,pz\+dz\*WALK_LENS\.tight\)\)/,'the near plane still comes in with a wall within '+WALK_LENS.tight+' m of the lens (a passage)');}
 assert.equal(travelCameraPose({x:8,z:-1.2,heading:-Math.PI/2,travelMode:'walk'},-Math.PI/2,150,0,index).near,undefined,'a metre off the wall the near plane is the usual one');
 // the room's walls hold the lens where no mapped outline lies round the room (KONDITORIET), and the shelves hold it out of the goods
 const s={...front,room:{t0:2.4,t1:7.6,depth:4,door:5}},shop=createShops({shops:[s],arcades:[]},()=>0),J=new SpatialIndex([...shop.cameraSolids]),bare={at:(x,z,skip)=>J.at(x,z,skip)};
 const atShelves=travelCameraPose({x:6.6,z:1.3,heading:Math.PI/2,travelMode:'walk'},Math.PI/2,150,0,bare);assert.ok(atShelves.position[0]<7.6-SHOP.walkIn.shelves+.01,'facing the middle of the room with his back to the east wall\'s shelves: the lens is not in them, x '+atShelves.position[0].toFixed(2));
 const toWall=travelCameraPose({x:5,z:3.2,heading:-Math.PI/2,travelMode:'walk'},-Math.PI/2,150,0,bare);assert.ok(toWall.position[0]>2.4&&toWall.position[0]<7.6,'the lens stays in the room: x '+toWall.position[0].toFixed(2));
 assert.match(fs.readFileSync('src/main.js','utf8'),/if\(\(chaseCamera\|\|travel\?\.mode==='walk'&&!!shopRooms\.at\(travel\.actor\.x,travel\.actor\.z\)\)&&started\)\{/,'in a room the Follow and High cameras are the walking camera');
 assert.match(fs.readFileSync('src/main.js','utf8'),/range:Math\.max\(650,\.\.\.sp\.map\(q=>Math\.hypot\(q\.x-cx,q\.z-cz\)\)\)\+300,cells:crowdCells\(sp\)\}\)/,'the shops\' people are drawn wherever a shop is: at 650 m from the middle of them all nobody stood at Østergade\'s east end');
});
