// "make it so you can steal bikes and busses and boats as well" (Daniel, 26 Dec 2026): a moored boat can be taken from the quay.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SpatialIndex} from '../src/geo.js';
import {makeCar} from '../src/physics.js';
import {PlayerTravel,TRAVEL_MODES,BOAT,travelCollision,exitPosition,afloatSpot} from '../src/player-travel.js';
import {createBoatRideSources,BOAT_RIDE} from '../src/boat-rides.js';
import {travelCameraPose} from '../src/player-travel-renderer.js';

// A basin 100 m by 60 m with a quay along its west side (x < 0) and a bridge across it at x 60..66; a house on the quay at z 70..80.
const rect=(x,z,w,d)=>({rings:[[[x,z],[x+w,z],[x+w,z+d],[x,z+d]]]});
const world=()=>({buildings:new SpatialIndex([rect(-12,70,8,10)]),roads:new SpatialIndex([rect(60,0,6,60)]),pavement:new SpatialIndex([rect(-40,-40,40,200)]),water:[rect(0,0,100,60)]});
const mooring=(over={})=>[1.6,30,0,'motor',1,...[]].map((v,i)=>over[i]??v); // alongside the quay: its middle 1.6 m out, bow to the north (-z)
const fleet=list=>{const log=[];return {moored:list,log,take:b=>log.push(['take',b]),putBack:b=>log.push(['back',b]),model:kind=>({sink:.35,kind})};};
const onFoot=(rides,at)=>{const travel=new PlayerTravel(makeCar(-20,30),world(),{rides:()=>travel.mode==='walk'?rides.sources(travel.actor.x,travel.actor.z):[],obstacles:()=>rides.bodies(travel.actor.x,travel.actor.z)});
 travel.interact();travel.advanceTransition(1);assert.equal(travel.mode,'walk');Object.assign(travel.actor,at);return travel;};
const sail=(travel,keys,seconds)=>{let r=null;for(let i=0;i<Math.round(seconds*60);i++)r=travel.step(new Set(keys),1/60,travel.obstacles());return r;};

test('a source for each moored boat within reach, with its hull\'s size and its kind\'s speed; the 1760 ships are not for taking',()=>{
 const a=mooring(),far=mooring({0:1.6,1:55}),big=[40,30,0,'ship',1],small=[1.4,10,0,'sail',.8],f=fleet([a,far,big,small]),rides=createBoatRideSources(f);
 const near=rides.sources(-1,30);assert.deepEqual(near.map(s=>s.boat),[a],'18 m reach: '+near.length);assert.equal(rides.sources(-1,30)[0],near[0],'the same source each time');
 const s=near[0];assert.equal(s.mode,'boat');assert.equal(s.label,'Boat');assert.deepEqual(s.size,{halfLength:3.25,halfWidth:1.1,topSpeed:13});assert.deepEqual([s.actor.x,s.actor.z,s.actor.heading],[1.6,30,0]);
 assert.equal(s.visual.type,'boat');assert.equal(s.visual.kind,'motor');assert.equal(s.visual.sink,.35,'the fleet\'s own hull, sunk as it floats at its mooring');
 const t=rides.sources(0,10)[0];assert.equal(t.boat,small);assert.ok(Math.abs(t.size.halfLength-3.2)<1e-9&&Math.abs(t.size.halfWidth-.96)<1e-9,'the mooring\'s scale');assert.equal(t.size.topSpeed,BOAT_RIDE.kinds.sail.speed);
 assert.equal(rides.sources(40,30).length,0,'a 26 m ship');
 assert.equal(s.claim(),true);assert.deepEqual(f.log,[['take',a]]);assert.equal(s.claim(),false,'once');assert.equal(s.actor.edge,null);assert.equal(rides.sources(-1,30).length,0,'a taken boat is not offered');
 assert.equal(rides.bodies(-1,30).includes(s.actor),false,'nor in the way');s.release();assert.deepEqual(f.log[1],['back',a]);assert.equal(rides.sources(-1,30)[0],s,'back at its mooring');
 assert.ok(rides.bodies(-1,30).every(b=>b.hull),'bodies are hulls');
 const moving=createBoatRideSources({moored:[],moving:()=>[{x:5,z:5,heading:0,halfWidth:2.3,halfLength:8.5,edge:0,hull:true}]});assert.equal(moving.bodies(0,0).length,1,'the tour boats too');
});

test('a hull is on the water with all of it: not on the quay, not under the bridge, not in another hull',()=>{
 const w=world(),hull=(x,z,heading=0)=>({x,z,heading,halfWidth:1.1,halfLength:3.25});
 assert.equal(travelCollision(hull(20,30),'boat',w),null);assert.equal(travelCollision(hull(1.0,30),'boat',w),'shore','its side over the quay\'s edge');
 assert.equal(travelCollision(hull(20,3,0),'boat',w),'shore','its bow past the basin\'s end');assert.equal(travelCollision(hull(20,3,Math.PI/2),'boat',w),null,'lying along that end it fits');
 assert.equal(travelCollision(hull(58,30),'boat',w),null);assert.equal(travelCollision(hull(59.5,30),'boat',w),'shore','the bridge: a road over the water');assert.equal(travelCollision(hull(63,30),'boat',w),'shore');
 const other={x:24,z:30,heading:0,halfWidth:1.1,halfLength:3.25,edge:0,hull:true};assert.equal(travelCollision(hull(22.5,30),'boat',w,[other]),'vehicle');assert.equal(travelCollision(hull(20,30),'boat',w,[other]),null);
 assert.deepEqual(afloatSpot(hull(1.6,30),w),{x:1.6,z:30,heading:0});const nudged=afloatSpot(hull(.4,30),w);assert.ok(nudged&&nudged.x>1.1&&nudged.x<=.4+BOAT.nudge,'a mooring on the quay\'s edge floats free a little out: '+JSON.stringify(nudged));
 assert.equal(afloatSpot(hull(-20,30),w),null,'none on land');
});

test('on the quay beside a moored boat F takes it; it sails on the water, stops at the quay and the bridge, and is left where there is a quay to step onto',()=>{
 const a=mooring(),f=fleet([a]),rides=createBoatRideSources(f),travel=onFoot(rides,{x:-6,z:30});
 assert.equal(travel.nearest(),null,'6 m from the edge: not beside it');
 Object.assign(travel.actor,{x:-.5,z:32});const near=travel.nearest();assert.equal(near?.mode,'boat','on the edge beside its hull');assert.equal(near.label,'Boat');
 assert.equal(travel.interact().ok,true);assert.equal(travel.mode,'boat');const boat=travel.actor;assert.equal(travel.riding,boat);assert.deepEqual(f.log,[['take',a]],'gone from its mooring');
 assert.deepEqual([boat.x,boat.z,boat.heading],[1.6,30,0]);assert.deepEqual([boat.halfLength,boat.halfWidth,boat.topSpeed],[3.25,1.1,13]);assert.equal(boat.afloat,0,'on the water\'s level (no terrain here: 0)');
 assert.equal(travel.interact().ok,true,'and off again onto the quay');assert.equal(travel.mode,'walk');assert.ok(travel.actor.x<0&&travel.actor.x>-BOAT.ashore.at(-1)-.01,'ashore beside it: '+travel.actor.x);assert.ok(travel.rides.includes(boat)&&boat.parked);
 assert.equal(travel.nearest()?.id,boat.id,'the boat lies where it was left, to take again');assert.equal(travel.interact().ok,true);travel.advanceTransition(1);assert.equal(travel.mode,'boat');assert.equal(travel.actor,boat);
 // out into the basin: bow north, turn east
 sail(travel,['KeyW','KeyD'],6);assert.ok(boat.x>6,'it came round to the east and away from the quay (a wider turn at its new speed): '+JSON.stringify([boat.x,boat.z,boat.heading]));assert.ok(Math.abs(boat.speed)<=13+1e-6&&Math.abs(boat.speed)>5,'at a motor boat\'s pace: '+boat.speed);
 assert.equal(travel.interact().ok,false,'not while it moves');sail(travel,['Space'],6);assert.ok(Math.abs(boat.speed)<.05,'Space: it loses its way');
 Object.assign(boat,{x:30,z:30,heading:-Math.PI/2,speed:0,steer:0});const r=travel.interact();assert.equal(r.ok,true);assert.equal(r.swim,true,'mid-basin there is no quay: into the water (it answered "No quay within reach" until swimming, tests/swimming.test.mjs)');assert.equal(travel.mode,'walk');travel.advanceTransition(1);
 assert.equal(travel.interact().ok,true,'and back aboard from the water');travel.advanceTransition(1);assert.equal(travel.mode,'boat');assert.equal(travel.actor,boat);
 const stop=sail(travel,['KeyW'],12);assert.ok(boat.x+boat.halfLength<=60+.2&&boat.x>50,'the bridge stops it: '+boat.x);assert.equal(stop.crashed,undefined,'no fall: a boat just stops');assert.equal(travel.mode,'boat');
 Object.assign(boat,{x:20,z:30,heading:Math.PI/2,speed:0,steer:0});sail(travel,['KeyW'],10);assert.ok(boat.x-boat.halfLength>=-.01&&boat.x<5,'and the quay: '+boat.x);assert.equal(boat.speed,0);
 assert.equal(travel.interact().ok,true,'bow on to the quay: ashore over the bow');assert.ok(travel.actor.x<0);
 travel.forgetFar(400,400);assert.equal(travel.rides.includes(boat),false,'left 300 m behind, it goes back');assert.deepEqual(f.log.at(-1),['back',a]);assert.equal(rides.sources(-1,30).length,1);
});

test('no stepping across through a house, and the walker cannot follow onto the water',()=>{
 const a=mooring({1:75}),f=fleet([a]),rides=createBoatRideSources(f),travel=onFoot(rides,{x:-13,z:75});
 assert.equal(travel.nearest(),null,'the house stands between');Object.assign(travel.actor,{x:-.5,z:83});assert.equal(travel.nearest(),null,'this mooring is outside the basin: no water under the hull');
 const w=world();assert.equal(travelCollision({x:5,z:30,heading:0},'walk',w),'water');assert.equal(exitPosition({x:30,z:30,heading:0,halfWidth:1.1,halfLength:3.25},'boat',w),null);
});

test('the camera stands back by the hull\'s length and at the water\'s level; the game wires the fleet in',()=>{
 const walker=travelCameraPose({x:0,z:0,heading:0,travelMode:'walk'},0),boat=travelCameraPose({x:0,z:0,heading:0,travelMode:'boat',halfLength:3.25,afloat:-2},0);
 assert.ok(Math.abs((boat.position[2]-walker.position[2])-3.25*2.4)<1e-6,'back');assert.ok(Math.abs(boat.position[1]-(walker.position[1]+3.25*.75))<1e-6,'up (the sea bed here is the ground, 0)');assert.equal(boat.target[1],-2+1.2,'aimed at the hull on the water');
 const main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),boats=fs.readFileSync(new URL('../src/copenhagen/boats.js',import.meta.url),'utf8'),ui=fs.readFileSync(new URL('../src/player-travel-ui.js',import.meta.url),'utf8'),da=fs.readFileSync(new URL('../src/i18n-da.js',import.meta.url),'utf8');
 assert.match(main,/boatRides=createBoatRideSources\(boats\)/);assert.match(main,/boatRides\.sources\(car\.x,car\.z\)/);assert.match(main,/boatRides\.bodies\(car\.x,car\.z/);assert.ok(main.indexOf('{boatRides=null;')>0&&main.indexOf('{boatRides=null;')<main.indexOf('boatRides=createBoatRideSources(boats)'),'none left over from the city before, cleared before this city\'s are made');assert.equal(main.split('boatRides=null').length,3,'declared, cleared at a load, and nowhere else (the furniture\'s reset runs after the boats are made)');
 assert.match(boats,/sc=gone\.has\(b\)\?0:b\[4\]/,'a taken boat is not drawn at its mooring');assert.match(boats,/take\(b\)\{gone\.add\(b\)/);assert.match(boats,/putBack\(b\)\{gone\.delete\(b\)/);
 assert.match(ui,/'Take the boat'/);assert.match(da,/'Take the boat':'Tag båden'/);assert.match(da,/'No quay within reach\. Bring the boat alongside one\.'/);assert.equal(TRAVEL_MODES.boat.label,'Boat');
});

// "boats should also pickup speed" (Daniel, 27 Dec 2026): a motor boat was at its 23 km/h after four seconds and stayed there.
test('a boat picks up speed: quickly from rest, ever less as it nears its top; a motor boat to 47 km/h, a sailing boat to 25',()=>{
 const wide=()=>({buildings:new SpatialIndex([]),roads:new SpatialIndex([]),pavement:new SpatialIndex([rect(-40,-40,40,200)]),water:[rect(0,-900,400,1000)]});
 const run=kind=>{const a=[1.6,30,0,kind,1],f=fleet([a]),rides=createBoatRideSources(f),travel=new PlayerTravel(makeCar(-20,30),wide(),{rides:()=>travel.mode==='walk'?rides.sources(travel.actor.x,travel.actor.z):[],obstacles:()=>rides.bodies(travel.actor.x,travel.actor.z)});
  travel.interact();travel.advanceTransition(1);Object.assign(travel.actor,{x:-.5,z:32});assert.equal(travel.interact().ok,true,kind);travel.advanceTransition(1);assert.equal(travel.mode,'boat');
  const v=[];for(let s=1;s<=20;s++){sail(travel,['KeyW'],1);v.push(Math.abs(travel.actor.speed));}return v;};
 const m=run('motor'),top=BOAT_RIDE.kinds.motor.speed;assert.equal(top,13);
 assert.ok(m[0]>1.3&&m[0]<1.7,'a second from rest: '+m[0].toFixed(2)+' m/s');assert.ok(m[3]>5&&m[3]<6.5,'after four seconds '+m[3].toFixed(1)+' m/s (it stopped at 6.5 there)');
 assert.ok(m[7]>9&&m[7]<top,'after eight '+m[7].toFixed(1));assert.ok(m[15]>top-.05,'at its top by sixteen seconds: '+m[15].toFixed(2));assert.ok(m.every(x=>x<=top+1e-6),'never over it');
 for(let i=1;i<14;i++)assert.ok(m[i]-m[i-1]<m[Math.max(1,i-1)]-m[Math.max(0,i-2)]+1e-9||i===1,'each second adds less than the one before (second '+(i+1)+')');
 const s=run('sail');assert.equal(BOAT_RIDE.kinds.sail.speed,7);assert.ok(s[9]>6.9&&s.every(x=>x<=7+1e-6),'a sailing boat under engine: 25 km/h after ten seconds');
 assert.equal(BOAT_RIDE.kinds.wooden.speed,5.5);assert.ok(TRAVEL_MODES.boat.ease>0&&TRAVEL_MODES.boat.ease<1&&TRAVEL_MODES.bike.ease===undefined,'only boats ease off');
});
