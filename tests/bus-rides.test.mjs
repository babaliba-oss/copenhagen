// "make it so you can steal bikes and busses and boats as well" (Daniel, 26 Dec 2026): a standing bus can be taken on foot.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SpatialIndex} from '../src/geo.js';
import {makeCar,carSamples,driveStep} from '../src/physics.js';
import {PlayerTravel} from '../src/player-travel.js';
import {BUS_DIMENSIONS} from '../src/bus-simulation.js';
import {createBusRideSources,BUS_RIDE} from '../src/bus-rides.js';
import {drivingCameraPose,DRIVE_RIG,BUS_RIG} from '../src/driving-camera.js';

const rect=(x,z,w,d)=>({rings:[[[x,z],[x+w,z],[x+w,z+d],[x,z+d]]]});
const world=()=>({buildings:new SpatialIndex([]),roads:new SpatialIndex([rect(-200,-200,400,400)]),pavement:new SpatialIndex([rect(-200,-200,400,400)]),water:[]});
const bus=(over={})=>({kind:'city',path:{line:'5C',destination:'Husum Torv'},x:40,z:40,heading:0,speed:0,...over});

test('a source for every bus in service, the same one each time; a bus that moves or has left the service cannot be taken',()=>{
 const a=bus(),b=bus({x:80,speed:6}),sim={buses:[a,b]},rides=createBusRideSources(sim),[sa,sb]=rides.sources();
 assert.equal(rides.sources()[0],sa,'kept: the travel system holds on to the one it claimed');assert.notEqual(sa.id,sb.id);assert.equal(sa.label,'Bus');
 assert.deepEqual(sa.visual,{type:'bus',kind:'city',line:'5C',destination:'Husum Torv'});assert.deepEqual(sa.size,{front:6,back:6,halfLength:6,halfWidth:BUS_DIMENSIONS.city.width/2});
 assert.equal(sa.actor.x,40);a.x=41;assert.equal(sa.actor.x,41,'the actor is the bus where it is now');assert.equal(sa.actor.edge,0);assert.equal(sa.actor.halfLength,6);
 assert.equal(sa.canClaim(),true);assert.equal(sb.canClaim(),false,'a bus under way');assert.equal(sb.claim(),false);assert.equal(b.done,undefined);b.speed=BUS_RIDE.speed;assert.equal(sb.canClaim(),true,'rolling to a stop');
 a._body={ref:a};assert.equal(sa.covers(a._body),true);assert.equal(sa.covers({ref:b}),false);assert.equal(sa.obstacle,a._body);
 assert.equal(sa.claim(),true);assert.equal(a.done,true,'the simulation drops it at its next step');assert.equal(sa.actor.edge,null);assert.equal(sa.actor.playerTaken,true);assert.equal(sa.claim(),false,'once');
 assert.deepEqual(rides.sources().map(s=>s.bus),[b],'a taken bus is no longer offered');sim.buses=[];assert.equal(sb.canClaim(),false,'nor one the service has withdrawn');
 const long=createBusRideSources({buses:[bus({kind:'trunk'})]}).sources()[0];assert.equal(long.size.front,7.5,'an articulated bus is 15 m');
});

test('on foot beside a standing bus F takes it: the player drives 12 m of bus, and it has left the service',()=>{
 const b=bus(),sim={buses:[b]},rides=createBusRideSources(sim),travel=new PlayerTravel(makeCar(0,0),world(),{cars:()=>travel.mode==='walk'?rides.sources():[]});
 travel.interact();travel.advanceTransition(1);assert.equal(travel.mode,'walk');
 Object.assign(travel.actor,{x:b.x+12,z:b.z});assert.equal(travel.nearest(),null,'12 m off: not beside it');
 Object.assign(travel.actor,{x:b.x+2.2,z:b.z+3});const near=travel.nearest();assert.equal(near?.label,'Bus','beside its flank, anywhere along it');
 b.speed=5;assert.equal(travel.nearest(),null,'not while it drives');b.speed=0;
 assert.equal(travel.interact().ok,true);assert.equal(travel.mode,'car');const car=travel.car;assert.equal(car.visual.type,'bus');assert.equal(car.label,'Bus');assert.equal(b.done,true);
 assert.deepEqual([car.x,car.z,car.heading],[40,40,0],'where the bus stood');assert.deepEqual([car.front,car.back,car.halfLength],[6,6,6]);
 const s=carSamples(car),reach=Math.max(...s.map(p=>Math.abs(p[1]-car.z)));assert.ok(Math.abs(reach-6)<.01,'its nose and tail are felt 6 m from its middle: '+reach);
 const w=world();for(let i=0;i<120;i++)driveStep(car,new Set(['KeyW']),1/60,w);assert.ok(Math.hypot(car.x-40,car.z-40)>3,'it drives (the car\'s own physics)');
 for(let i=0;i<200;i++)driveStep(car,new Set(['Space']),1/60,w);assert.equal(travel.interact().ok,true,'and the player can get out again');assert.equal(travel.mode,'walk');assert.ok(travel.cars.includes(car),'the bus stays where it was left');
 assert.equal(rides.sources().length,0);
});

test('the camera stands behind and above a bus, not inside it; the game offers buses, draws a taken one with the service\'s model and says "Take the bus"',()=>{
 const car={x:0,z:0},std=drivingCameraPose(car,0,150,0,null,0,DRIVE_RIG),big=drivingCameraPose(car,0,150,0,null,0,BUS_RIG),back=p=>Math.hypot(p.position[0],p.position[2]);
 assert.ok(back(big)>=13&&back(big)>back(std)+4,`the lens is ${back(big).toFixed(1)} m behind the bus's middle (its tail is at 6)`);assert.ok(big.position[1]>=5&&big.position[1]>BUS_DIMENSIONS.city.height+1.5,`and ${big.position[1].toFixed(1)} m up`);
 const src=f=>fs.readFileSync(new URL('../src/'+f,import.meta.url),'utf8');
 assert.match(src('bus-system.js'),/rideSources:\(\)=>rides\.sources\(\)/);
 assert.match(src('main.js'),/\.\.\.\(buses\?\.rideSources&&travel\?\.mode==='walk'\?buses\.rideSources\(\):NO_CARS\)/,'offered while on foot');
 assert.match(src('main.js'),/travel\.mode==='car'&&travel\.car\?\.visual\?\.type==='bus'\?BUS_RIG/);
 assert.match(src('player-car-renderer.js'),/if\(visual\.type==='bus'\)\{entries\.set\(car,plain\(createBusModel\(visual\.kind,\{line:visual\.line,destination:visual\.destination\}\)\)\);continue;\}/);
 assert.match(src('player-car-renderer.js'),/model\.userData\.wheels\?\?=\[\]/,'the car animation finds no wheels to turn, not nothing at all');
 assert.match(src('player-travel-ui.js'),/nearest\.label==='Bus'\?'Take the bus':'Enter car'/);assert.match(src('i18n-da.js'),/'Take the bus':'Tag bussen'/);
 assert.match(src('player-travel.js'),/choice\.mode==='car'\|\|choice\.mode==='boat'\?choice\.source\.size:null/);
});
