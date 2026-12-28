import test from 'node:test';import assert from 'node:assert/strict';
import {createParkedCars,SCRAPE,GLANCE} from '../src/copenhagen/parked-cars.js';
const world={buildings:{at:(x,z)=>x>20}}; // a wall at x=20
test('the player car shoves a parked car instead of stopping dead',()=>{
 const p=createParkedCars({cars:[[0,0,Math.PI/2,0],[5,0,Math.PI/2,0]],paints:['#888']}); // two cars nose to tail along x
 const car={x:0,z:6,heading:0,speed:6}; // forward is -z at heading 0
 let hit=0;for(let k=0;k<60;k++){car.z+=-Math.cos(car.heading)*car.speed*(1/60);hit=Math.max(hit,p.step(1/60,car,world));}
 assert.ok(hit>0,'contact registered');assert.ok(p.moved()>=1,'the parked car moved');
 assert.ok(car.z>-3,'the player was slowed by the push, z='+car.z);assert.ok(car.speed<6);
});
test('a parked car against a wall stops the player',()=>{
 const p=createParkedCars({cars:[[18,0,0,0]],paints:['#888']}); // long axis along z, its right side 1.1 m from the wall
 const car={x:13,z:0,heading:Math.PI/2,speed:-8}; // driving toward +x
 for(let k=0;k<120;k++){car.x+=-Math.sin(car.heading)*car.speed*(1/60);p.step(1/60,car,world);}
 assert.ok(car.x<17,'player held off by the pinned car, x='+car.x);
});
test('walkers get parked cars as boxes',()=>{
 const p=createParkedCars({cars:[[0,0,0,0]],paints:['#888']});
 assert.equal(p.near(1,1,10).length,1);
});

test('a parked car\'s corner clipped in passing: it is moved over, not knocked round, and the player is not stopped dead',()=>{
 // The robot's pictures of 27 Dec 2026: parked cars standing at a slant with their tails in the lane at some twenty spots in narrow
 // streets, and the robot "pressed between a teal car and a brick wall". The player's front corner, 18 cm inside a parked car's rear
 // corner, was met end on: full speed into it, a dead stop, and the parked car spun about its middle.
 const open={buildings:{at:()=>false}},run=(speed,steps,h,x0,z0)=>{const p=createParkedCars({cars:[[2.6,0,0,0]],paints:['#888']}),car={x:x0,z:z0,heading:h,speed};let hit=0; // the parked car's long axis along z; the player comes up behind it, driving north
  for(let k=0;k<steps;k++){car.x+=-Math.sin(car.heading)*car.speed/60;car.z+=-Math.cos(car.heading)*car.speed/60;hit=Math.max(hit,p.step(1/60,car,open));}for(let k=0;k<240;k++)p.step(1/60,null,open);return {hit,body:p.movedBodies()[0],car};};
 const slow=run(3,300,-.1,.68,4.6);assert.ok(slow.body,'the clip moved it');assert.ok(slow.hit<SCRAPE,'felt as a scrape: '+slow.hit.toFixed(2)+' m/s');assert.ok(slow.body.x>2.8&&Math.abs(slow.body.z)<.2,'over, away from the lane, not along the street');
 assert.ok(Math.abs(slow.body.heading)<.01,'and it stands as it stood: turned '+slow.body.heading.toFixed(3)+' rad');assert.ok(slow.car.z<-4&&slow.car.speed>1.5,'the player drives on past it');
 const fast=run(14,60,-.14,.68,4.6);assert.ok(fast.hit>SCRAPE&&Math.abs(fast.body.heading)>.04,'clipped at speed it is knocked round a little');assert.ok(fast.car.speed>10);
 const ram=run(8,60,0,1.6,6);assert.ok(Math.abs(ram.hit-8)<.01&&ram.body.z<-2&&ram.car.speed<3,'a metre of it met end on is a ram, as before');
 assert.ok(SCRAPE>.8&&SCRAPE<2&&GLANCE>.25&&GLANCE<.6);
});
