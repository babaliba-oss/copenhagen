// The bicycles in the racks can be taken (src/ride-sources.js createNearRideSources, src/mapped-furniture.js rideSourcesNear).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createNearRideSources,createKnockableRideSources,knockableRideSource} from '../src/ride-sources.js';
import {createMappedFurniture,RACK_BIKE_COLOURS} from '../src/mapped-furniture.js';

const body=(id,x,z)=>({id,x,z,yaw:0,resting:true}),fake=bodies=>{const set={bodies,updates:0,update(){set.updates++;},resetBody(b){b.reset=true;}};return set;};

test('sources are made only for the rides round the walker, and are the same objects each time',()=>{
 const a=fake([body('a0',0,0),body('a1',3,1),body('a2',100,100)]),b=fake([body('b0',1,2),body('b1',-200,0)]);
 const near=createNearRideSources([{set:a,colour:'#2d4f7a',prefix:'A'},{set:b,colour:'#7a2a20',prefix:'B'}]);
 assert.equal(near.count,5);assert.equal(near.made(),0,'none made before anyone walks by');
 const here=near.near(1,1);assert.deepEqual(here.map(s=>s.id).sort(),['A:a0','A:a1','B:b0']);assert.equal(near.made(),3);
 for(const s of here){assert.equal(s.mode,'bike');assert.equal(s.label,'Bicycle');assert.equal(s.visual.kind,'bicycle');}
 assert.equal(here.find(s=>s.id==='B:b0').visual.color,'#7a2a20','ridden in its own colour');
 const again=near.near(1,1,[]);assert.ok(again.every(s=>here.includes(s)),'the travel system keeps hold of the one it claimed');
 assert.deepEqual(near.near(500,500),[]);assert.deepEqual(near.near(101,99).map(s=>s.id),['A:a2']);
 // taking one: its body leaves the rack, the others stay; put back when released
 const one=here.find(s=>s.id==='A:a1');assert.equal(one.claim(),true);assert.equal(a.bodies[1].disabled,true);assert.equal(a.bodies[0].disabled,undefined);assert.equal(one.claim(),false);assert.equal(one.actor.edge,null);
 assert.equal(one.release(),true);assert.equal(a.bodies[1].disabled,undefined);assert.ok(a.bodies[1].reset);
 // a bicycle knocked over and still moving, or in the air, is not taken
 a.bodies[0].vx=3;assert.equal(here.find(s=>s.id==='A:a0').canClaim(),false);
 assert.equal(createKnockableRideSources(a,[{color:'#fff'}],{kind:'bicycle'}).length,3);assert.equal(knockableRideSource(a,a.bodies[2],{},{kind:'scooter'}).mode,'scooter');
});

test('the racks\' bicycles are offered near a walker, in the frame colours they are drawn in; a cargo bike is not',()=>{
 const racks=Array.from({length:12},(_,i)=>({k:'bike-rack',x:i*6,z:0,yaw:0,src:'kk',ref:[i]})),m=createMappedFurniture({source:'t',items:racks},{canvas:null});
 assert.ok(m.rackBikes>=20,m.rackBikes+' bicycles in 12 racks');const near=m.rideSourcesNear(6,0);assert.ok(near.length>=3&&near.length<m.rackBikes,'those round the walker only: '+near.length);
 for(const s of near){assert.equal(s.mode,'bike');assert.ok(RACK_BIKE_COLOURS.includes(s.visual.color));assert.ok(Math.hypot(s.actor.x-6,s.actor.z)<24);assert.ok(/^Parked bicycles \d+:/.test(s.id),s.id);}
 const s=near[0];assert.equal(s.canClaim(),true);assert.equal(s.claim(),true);assert.equal(s.actor.playerTaken,true);s.release();
 assert.deepEqual(createMappedFurniture({source:'t',items:[]},{canvas:null}).rideSourcesNear(0,0),[]);
});

test('the game offers them to the player on foot',()=>{
 const main=fs.readFileSync('src/main.js','utf8');
 assert.match(main,/\.\.\.\(rackRides&&car&&travel\?\.mode==='walk'\?rackRides\(car\.x,car\.z,RACK_RIDES\):NO_CARS\)\]/);
 assert.match(main,/let mappedFurniture=null;rackRides=null;/,'none left over from the city before');assert.match(main,/rackRides=mappedFurniture\.rideSourcesNear;/);assert.match(main,/let rackRides=null;/,'at the module\'s level: the furniture itself is local to the city\'s load, and the travel system\'s list is made outside it (a ReferenceError at the first frame, caught in the dev page before the ship)');
 assert.match(main,/rackBikes:bikeParts&&RACK_BIKE_COLOURS\.map\(c=>bakeColoured\(bikeParts,\{frame:c\}\)\)/,'baked in the same colours, in the same order');
});
