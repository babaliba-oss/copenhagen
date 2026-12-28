import test from 'node:test';
import assert from 'node:assert/strict';
import {SpatialIndex,setPlayableRadius} from '../src/geo.js';
import {makeCar} from '../src/physics.js';
import {PlayerTravel,travelCollision,TRAVEL_MODES,exitPosition,slopeFactor,JUMP,starterRides,kerbsRound,RIDE_KERB,shoveRide,SHOVE,SQUEEZE} from '../src/player-travel.js';
import {packRow} from '../src/kerb-join.js';
import fs from 'node:fs';
import {setTerrain} from '../src/terrain.js';
import {trafficFootprintsOverlap,sweptContact} from '../src/contact-geometry.js';
import {carBox} from '../src/lane-model.js';
import {busOverlaps} from '../src/bus-simulation.js';
import {createJoints,posePerson,personLook,JOINT} from '../src/person-model.js';

const rect=(x,z,w,d)=>({rings:[[[x,z],[x+w,z],[x+w,z+d],[x,z+d]]]});
function world({walls=[],water=[]}={}){return {buildings:new SpatialIndex(walls),roads:new SpatialIndex([rect(-200,-200,400,400)]),pavement:new SpatialIndex([rect(-200,-200,400,400)]),water};}
const press=(...keys)=>new Set(keys);
const mount=(travel,id)=>{const r=travel.rides.find(r=>r.id===id),side=exitPosition(r,id,travel.world,travel.parked().filter(p=>p!==r));assert.ok(side,'the ride has a clear side to approach');Object.assign(travel.actor,side);assert.equal(travel.interact(id).ok,true);};

test('getting out leaves the car parked and walking never moves or drains it',()=>{
 const car=makeCar(0,0),travel=new PlayerTravel(car,world());car.speed=5;
 assert.equal(travel.interact().ok,false);assert.equal(travel.mode,'car');car.speed=0;
 assert.equal(travel.interact().ok,true);assert.equal(travel.mode,'walk');
 const parked={...car},start={...travel.actor};
 for(let i=0;i<90;i++)travel.step(press('KeyW'),1/60);
 assert.ok(Math.hypot(travel.actor.x-start.x,travel.actor.z-start.z)>2);
 assert.deepEqual(car,parked);assert.ok(travel.parkedBodies().some(b=>b.x===0&&b.z===0));
});

test('rides need proximity; bicycle and scooter remain where dismounted and can be used again',()=>{
 const travel=new PlayerTravel(makeCar(0,0),world());travel.interact();
 Object.assign(travel.actor,{x:100,z:100});assert.equal(travel.interact('car').ok,false);
 for(const id of ['bike','scooter']){
  mount(travel,id);assert.equal(travel.mode,id);
  // Move on a clear stretch with the starter car and other ride behind us.
  Object.assign(travel.actor,{x:id==='bike'?30:36,z:30,heading:0}); // separate lanes: riding into the parked bike at speed would be a crash
  for(let i=0;i<180;i++)travel.step(press('KeyW'),1/60);
  assert.ok(travel.actor.distance>10);assert.ok(travel.actor.speed>5);
  assert.equal(travel.interact().ok,false,'cannot jump off a moving ride');
  for(let i=0;i<90;i++)travel.step(press('Space'),1/60);
  const position={x:travel.actor.x,z:travel.actor.z};
  assert.equal(travel.interact().ok,true);assert.equal(travel.mode,'walk');
  const ride=travel.rides.find(r=>r.id===id);assert.equal(ride.x,position.x);assert.equal(ride.z,position.z);
  assert.equal(travel.interact(id).ok,true);assert.equal(travel.mode,id);assert.equal(travel.interact().ok,true);
 }
});

test('a wall on the door side chooses another exit; boxed-in vehicles keep the player inside',()=>{
 const car=makeCar(0,0),oneSide=world({walls:[rect(-3,-3,1.8,6)]});
 assert.ok(exitPosition(car,'car',oneSide).x>0);
 const blocked=world({walls:[rect(-5,-5,10,10)]});
 assert.equal(exitPosition(car,'car',blocked),null);
});

test('walking and riding cannot tunnel through buildings or enter open water or leave the map',()=>{
 for(const mode of ['walk','bike','scooter']){
  const w=world({walls:[rect(-2,-3,4,.1)]}),travel=new PlayerTravel(makeCar(20,20),w);
  travel.interact();if(mode!=='walk')mount(travel,mode);
  Object.assign(travel.actor,{x:0,z:0,heading:0,speed:TRAVEL_MODES[mode].speed});
  for(let i=0;i<30;i++)travel.step(press('KeyW'),.1);
  assert.ok(travel.actor.z>-3,mode);assert.equal(travel.actor.speed,0);
  const wet={...world(),roads:new SpatialIndex([]),pavement:new SpatialIndex([]),water:[rect(-5,-5,10,10)]};
  assert.equal(travelCollision({x:0,z:0,heading:0},mode,wet),'water');
  setPlayableRadius(100);assert.equal(travelCollision({x:101,z:0,heading:0},mode,world()),'boundary');setPlayableRadius(2000);
 }
});

test('riders have bounded speeds at different frame rates, stop promptly, and can reverse',()=>{
 for(const mode of ['walk','bike','scooter'])for(const fps of [20,60,120]){
  const travel=new PlayerTravel(makeCar(0,0),world());travel.interact();if(mode!=='walk')mount(travel,mode);
  Object.assign(travel.actor,{x:50,z:50,heading:0});
  for(let i=0;i<fps*4;i++)travel.step(press('KeyW'),1/fps);
  assert.ok(travel.actor.speed<=TRAVEL_MODES[mode].speed+1e-9);
  for(let i=0;i<fps*2;i++)travel.step(press('Space'),1/fps);
  assert.equal(travel.actor.speed,0);
  for(let i=0;i<fps;i++)travel.step(press('KeyS'),1/fps);
  assert.ok(travel.actor.speed<-.5);
 }
});

test('a new starting point resets all travel modes, and generation works away from Helsinki coordinates',()=>{
 const travel=new PlayerTravel(makeCar(0,0),world());travel.interact();mount(travel,'bike');
 const fresh=makeCar(85,-90,1.2);travel.reset(fresh,world());
 assert.equal(travel.mode,'car');assert.equal(travel.actor,fresh);assert.equal(travel.rides.length,2);
 for(const r of travel.rides){assert.ok(Math.hypot(r.x-85,r.z+90)<23);assert.equal(travelCollision(r,r.mode,world()),null);}
});

test('traffic uses the player’s small footprint without changing existing car contact',()=>{
 const npc={x:0,z:0,heading:0},person={x:1.6,z:0,heading:0,halfWidth:.28,halfLength:.28};
 assert.equal(trafficFootprintsOverlap(npc,person),false);
 assert.equal(trafficFootprintsOverlap(npc,{...person,halfWidth:.98,halfLength:2.36}),true);
 assert.equal(sweptContact(person,{...person,x:1.5},npc),false);
 assert.equal(sweptContact(person,{...person,x:.5},npc),true);
 assert.equal(carBox(person).hw,.28);
 assert.equal(busOverlaps({x:0,z:0,heading:0,kind:'city'},{...person,x:1.7}),false);
});

test('the scooter rider holds the handlebars with finite attached limbs',()=>{
 const look=personLook(2026,{height:1.75,coat:0,skirt:false}),joints=createJoints();
 posePerson({pose:'scooter',speed:6},look,{gaitWalk:1,gaitRun:1,gaitPhase:2},joints);
 assert.ok(joints.every(Number.isFinite));
 for(const side of [0,3]){assert.ok(Math.abs(joints[JOINT.wristL+side+1]-.95)<.03);assert.ok(Math.abs(joints[JOINT.wristL+side+2]+.455)<.03);}
});

test('a bike or scooter that hits something at speed falls over and the rider gets up again',async()=>{
 const {PlayerTravel,CRASH_SPEED}=await import('../src/player-travel.js');
 const {makeCar}=await import('../src/physics.js');const {SpatialIndex}=await import('../src/geo.js');
 const big=[[[-500,-500],[500,-500],[500,500],[-500,500],[-500,-500]]],wall=[[[-3,-12],[3,-12],[3,-11],[-3,-11],[-3,-12]]];
 const world={buildings:new SpatialIndex([{rings:wall}]),roads:new SpatialIndex([{rings:big,kind:'Ajorata'}]),pavement:new SpatialIndex([]),water:[]};
 const travel=new PlayerTravel(makeCar(0,10,0),world);travel.interact();assert.equal(travel.mode,'walk');
 const ride=travel.rides[0];Object.assign(travel.actor,{x:ride.x,z:ride.z});const res=travel.interact(ride.id);
 assert.ok(res.ok,res.message);
 Object.assign(travel.actor,{x:0,z:-4,heading:0,speed:CRASH_SPEED+3});Object.assign(travel.riding,travel.actor);
 let crashed=null;for(let i=0;i<120&&!crashed;i++)crashed=travel.step(new Set(['KeyW']),1/60).crashed;
 assert.ok(crashed>=CRASH_SPEED,'hit the wall at speed');assert.equal(travel.mode,'walk');assert.ok(travel.actor.knockdown);assert.ok(ride.fallen,'ride tipped over');
 for(let i=0;i<60*5;i++)travel.step(new Set(['KeyW']),1/60);assert.ok(!travel.actor.knockdown,'rider gets up');
});

test('walking, cycling and scooting feel the slope: slower uphill, a little faster downhill, capped',()=>{
 const size=201,cell=2,extent=200,ground=new Float32Array(size*size);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++)ground[j*size+i]=-.08*(j*cell-extent); // rises towards -z, ahead at heading 0
 const run=(mode,heading,hill)=>{setTerrain(hill?{size,cell,extent,base:0,ground,water:null,lake:null}:null);
  const travel=new PlayerTravel(makeCar(60,60),world());travel.interact();if(mode!=='walk')mount(travel,mode);
  Object.assign(travel.actor,{x:0,z:heading?-40:40,heading,speed:0});for(let i=0;i<240;i++)travel.step(press('KeyW'),1/60);
  setTerrain(null);return travel.actor.speed;};
 for(const mode of ['walk','bike','scooter']){
  const flat=run(mode,0,false),up=run(mode,0,true),down=run(mode,Math.PI,true);
  assert.ok(Math.abs(flat-TRAVEL_MODES[mode].speed)<.05,`${mode} flat ${flat}`);
  assert.ok(up<flat*.85,`${mode} uphill ${up.toFixed(2)} < flat ${flat.toFixed(2)}`);
  if(mode==='walk')assert.ok(down<=flat*1.1+1e-6,`walking downhill stays near walking pace: ${down.toFixed(2)}`);
  else assert.ok(down>flat*1.05&&down<=flat*1.35+1e-6,`${mode} downhill ${down.toFixed(2)} vs ${flat.toFixed(2)}`);
 }
 assert.equal(slopeFactor('walk',0),1);assert.ok(slopeFactor('walk',-.05)>1&&slopeFactor('walk',-.25)<.6,'a gentle descent is easiest, a steep one is careful');assert.ok(slopeFactor('bike',-1)<=1.35&&slopeFactor('scooter',-1)<=1.15&&slopeFactor('bike',1)>=.3,'capped');
 assert.equal(slopeFactor('car',.2),1);
});
test('walking into a wall at an angle slides along it; straight on stops',()=>{
 const w=world({walls:[rect(-50,-3,100,.4)]}),travel=new PlayerTravel(makeCar(20,20),w);travel.interact();
 Object.assign(travel.actor,{x:0,z:0,heading:-.5,speed:2}); // heading 30 degrees off the wall's normal
 for(let i=0;i<40;i++)travel.step(press('KeyW'),.1);
 assert.ok(travel.actor.x>2.5,`slid along the wall (x ${travel.actor.x.toFixed(2)})`);assert.ok(travel.actor.z>-3);
 Object.assign(travel.actor,{x:0,z:0,heading:0,speed:2});for(let i=0;i<40;i++)travel.step(press('KeyW'),.1);
 assert.ok(Math.abs(travel.actor.x)<.3&&travel.actor.speed===0,'head on it stops');
});

// Copenhagen's kerbs are lined with parked cars (11,867 of them): on foot, the one the player stands beside can be
// taken ("should we make it so you can steal other cars?", Daniel). Its own box is among the walker's obstacles.
test('on foot the player takes a car parked at the kerb: it leaves the kerb, is driven, and is back when given up',async()=>{
 const {createParkedCars}=await import('../src/copenhagen/parked-cars.js');
 const kerb=createParkedCars({cars:[[30,0,0,3],[30,6,0,1],[80,0,0,0]],paints:['#111111','#336699','#aa3322','#d8d2c4']});
 let travel=null;const car=makeCar(0,0),boxes=()=>kerb.near(travel.actor.x,travel.actor.z,20);
 travel=new PlayerTravel(car,world(),{cars:()=>travel?.mode==='walk'?kerb.sources(travel.actor.x,travel.actor.z):[],obstacles:boxes});
 assert.equal(travel.interact().ok,true);assert.equal(travel.mode,'walk');
 Object.assign(travel.actor,{x:36,z:0});assert.equal(travel.nearest(),null,'five metres off: not in reach');assert.equal(travel.interact().ok,false);
 Object.assign(travel.actor,{x:31.6,z:0});const offer=travel.nearest();
 assert.ok(offer,'beside its door: offered, though its own box is among the obstacles');assert.equal(offer.id,'parked-car-0');assert.equal(offer.mode,'car');assert.equal(offer.label,'Parked car');
 assert.equal(kerb.sources(31.6,0).length,2,'the two within reach');assert.equal(kerb.sources(31.6,0)[0],kerb.sources(31.6,0)[0],'one object a car');
 assert.equal(travel.interact().ok,true);assert.equal(travel.mode,'car');
 assert.ok(Math.hypot(travel.actor.x-30,travel.actor.z)<.01,'the player sits in it where it stood');assert.deepEqual(travel.actor.visual,{type:'sedan',paint:'#d8d2c4'},'in its own paint');
 assert.equal(kerb.near(30,0,10).length,1,'gone from the kerb: only its neighbour is left as a box');assert.equal(kerb.obstacles[0].disabled,true);assert.equal(kerb.sources(31.6,0).length,1);
 assert.equal(kerb.hideAlong([]),1,'still gone after the trailer route is cleared');assert.equal(kerb.near(30,0,10).length,1);
 Object.assign(travel.actor,{x:60,z:20});assert.equal(travel.interact().ok,true,'out again');
 Object.assign(travel.actor,{x:31.6,z:6});assert.equal(travel.nearest()?.id,'parked-car-1');assert.equal(travel.interact().ok,true,'the next one along the kerb');assert.equal(travel.actor.visual.paint,'#336699');
 travel.forgetFar(2000,2000);
 assert.deepEqual(kerb.near(30,3,10).map(b=>b.z),[0],'the first, left far behind, is back at its kerb spot; the one being driven is not');assert.equal(kerb.obstacles[0].disabled,false);
 travel.reset(makeCar(0,0),world());assert.equal(kerb.near(30,3,10).length,2,'a new start: both back');
 travel.interact();Object.assign(travel.actor,{x:31.6,z:0});assert.equal(travel.nearest()?.id,'parked-car-0','and it can be taken again');
});

// "can you make it so the character can jump as well?" (Daniel, 26 Dec 2026)
test('on foot Space is a jump: up and down again in under a second, at the pace the walker had; in a car and on a ride it is the brake',()=>{
 const travel=new PlayerTravel(makeCar(0,0),world());assert.equal(travel.jump(),false,'not from the driver\'s seat');
 travel.interact();assert.equal(travel.mode,'walk');assert.equal(travel.jump(),false,'nor in the moment of stepping out');travel.advanceTransition(1);Object.assign(travel.actor,{x:50,z:50,heading:0});
 for(let i=0;i<60;i++)travel.step(press('KeyW'),1/60);const pace=travel.actor.speed;assert.ok(Math.abs(pace-TRAVEL_MODES.walk.speed)<1e-9);assert.ok(!(travel.actor.air>0));
 // one press: the feet leave the ground, the walker keeps going, and lands
 let top=0,frames=0,z0=travel.actor.z;travel.step(press('KeyW','Space'),1/60);assert.ok(travel.actor.air>0,'off the ground on the press');assert.equal(travel.jump(),false,'no second jump in the air');
 while(travel.actor.air>0&&frames<200){travel.step(press('KeyW','Space'),1/60);top=Math.max(top,travel.actor.air);frames++;assert.ok(Math.abs(travel.actor.speed-pace)<1e-9,'the pace holds in the air');}
 const high=JUMP.speed**2/(2*JUMP.gravity),long=2*JUMP.speed/JUMP.gravity;assert.ok(high>.5&&high<1.1,`${high.toFixed(2)} m high`);assert.ok(long>.5&&long<.9,`${long.toFixed(2)} s in the air`);
 assert.ok(Math.abs(top-high)<.05,`rose ${top.toFixed(2)} m`);assert.ok(Math.abs(frames/60-long)<.06,`${(frames/60).toFixed(2)} s`);assert.equal(travel.actor.air,0);assert.equal(travel.actor.rise,0);assert.ok(z0-travel.actor.z>pace*long*.9,'carried forward while in the air');
 // the key held does not jump again; let go and pressed again it does
 for(let i=0;i<30;i++)travel.step(press('KeyW','Space'),1/60);assert.equal(travel.actor.air,0,'held: one jump');assert.ok(Math.abs(travel.actor.speed-pace)<1e-9,'Space does not stop a walker');
 travel.step(press('KeyW'),1/60);travel.step(press('Space'),1/60);assert.ok(travel.actor.air>0,'pressed again: a second jump');for(let i=0;i<90;i++)travel.step(press(),1/60);assert.equal(travel.actor.air,0);assert.equal(travel.actor.speed,0);
 // at any frame rate it comes down, and a wall stops a jumping walker as it stops a walking one
 for(const fps of [20,30,144]){const t=new PlayerTravel(makeCar(0,0),world());t.interact();t.advanceTransition(1);Object.assign(t.actor,{x:50,z:50,heading:0});assert.equal(t.jump(),true);let n=0,m=0;while(t.actor.air>0&&n<1000){t.step(press(),1/fps);m=Math.max(m,t.actor.air);n++;}assert.ok(Math.abs(n/fps-long)<2.5/fps+.02,`${fps} fps: ${(n/fps).toFixed(2)} s`);assert.ok(Math.abs(m-high)<.12,`${fps} fps: ${m.toFixed(2)} m`);}
 const walled=new PlayerTravel(makeCar(0,0),world({walls:[rect(-20,40,40,2)]}));walled.interact();walled.advanceTransition(1);Object.assign(walled.actor,{x:0,z:45,heading:0});walled.jump();for(let i=0;i<240;i++){if(i%50===0)walled.jump();walled.step(press('KeyW','ShiftLeft'),1/60);}assert.ok(walled.actor.z>42.2,'no jumping through or over a house');
 // on a bicycle Space brakes as before and nothing leaves the ground
 const rider=new PlayerTravel(makeCar(0,0),world());rider.interact();rider.advanceTransition(1);mount(rider,'bike');rider.advanceTransition(1);Object.assign(rider.actor,{x:30,z:30,heading:0});for(let i=0;i<120;i++)rider.step(press('KeyW'),1/60);assert.ok(rider.actor.speed>3);assert.equal(rider.jump(),false);
 for(let i=0;i<120;i++)rider.step(press('KeyW','Space'),1/60);assert.equal(rider.actor.speed,0,'Space overrides the pedals');assert.ok(!(rider.actor.air>0));
 // a walker knocked down does not jump
 const down=new PlayerTravel(makeCar(0,0),world());down.interact();down.advanceTransition(1);down.actor.knockdown={elapsed:0,duration:1};assert.equal(down.jump(),false);
 // drawn: the figure is lifted by the height in the air; the key, the pad and the phone reach it
 const src=f=>fs.readFileSync(new URL('../src/'+f,import.meta.url),'utf8');
 assert.match(src('player-travel-renderer.js'),/\+\(pose==='walk'\?p\.air\|\|0:0\)/,'the walker is drawn that high over the ground');
 assert.match(src('gamepad.js'),/walk&&pressed\.includes\('L3'\)\)held\.push\('Space'\)/);assert.match(src('player-travel-ui.js'),/hop\.id='travel-jump'/);assert.match(src('main.js'),/jump:\(\)=>\{if\(started&&!paused&&!mapOpen&&!police\?\.busted\)travel\?\.jump\(\);\}/);
 assert.match(fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'),/<span>Jump on foot<\/span><kbd data-pad="L3">SPACE<\/kbd>/,'in the help');
});

// The robot's helper at the Nørreport start, 26 Dec 2026: "the start's cargo bike on the track's kerb", 1.8 m right of the car.
// The cycle track under the station roof is in the drawn ground and the kerb rows; the pavement polygons do not know it.
test('a starter ride stands clear of every kerb when the pavement has the room: not astride one, not on a track between two',()=>{
 // a street along z: carriageway x -4..4, pavement beyond on both sides; in the east pavement a cycle track x 5..7.2 between two kerbs
 const street=()=>({buildings:new SpatialIndex([]),roads:new SpatialIndex([rect(-4,-200,8,400)]),pavement:new SpatialIndex([rect(-40,-200,36,400),rect(4,-200,36,400)]),water:[]});
 const kerbs=[[[4,-100],[4,100]],[[5,-100],[5,100]],[[7.2,-100],[7.2,100]],[[-4,-100],[-4,100]]].map(packRow),near=kerbsRound(kerbs,0,0);
 assert.equal(near(4.5,0,.6),true);assert.equal(near(9,0,RIDE_KERB),false);assert.equal(near(6.1,0,RIDE_KERB),true,'the middle of a 2.2 m track is within reach of both its kerbs');assert.equal(kerbsRound(kerbs,500,500)(4,0,5),false,'only the rows round the start are kept');
 const car=makeCar(2.6,0,0),plain=starterRides(car,street()),w=street();w.kerbs=kerbs;const clear=starterRides(car,w);
 assert.equal(plain.length,2);assert.equal(clear.length,2);
 const ends=r=>[-1.3,0,1.3].map(t=>[r.x+Math.sin(r.heading)*t,r.z+Math.cos(r.heading)*t]);
 assert.ok(plain.some(r=>ends(r).some(([x,z])=>near(x,z,RIDE_KERB))),'without the rows a ride stands by a kerb or on the track: '+JSON.stringify(plain.map(r=>[r.x,r.z])));
 for(const r of clear)for(const [x,z] of r.mode==='bike'?ends(r):[[r.x,r.z]])assert.ok(!near(x,z,RIDE_KERB),`${r.mode} at ${r.x.toFixed(1)},${r.z.toFixed(1)} is clear of the kerbs`);
 for(const r of clear)assert.ok(Math.abs(r.x)>4,'on a pavement');
 // a pavement too narrow to stand clear of its kerb: the ride stands on it all the same, as before
 const narrow=()=>({buildings:new SpatialIndex([rect(5.6,-200,30,400),rect(-35.6,-200,30,400)]),roads:new SpatialIndex([rect(-4,-200,8,400)]),pavement:new SpatialIndex([rect(-5.6,-200,1.6,400),rect(4,-200,1.6,400)]),water:[]}),n=narrow();n.kerbs=[[[4,-100],[4,100]],[[-4,-100],[-4,100]]].map(packRow);
 const tight=starterRides(makeCar(2.6,0,0),n),same=starterRides(makeCar(2.6,0,0),narrow());assert.equal(tight.length,same.length);assert.deepEqual(tight.map(r=>[r.x,r.z]),same.map(r=>[r.x,r.z]),'no room: where it stood before');
 assert.match(fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),/kerbs:laidKerbs\(/,'the game\'s world carries the rows');
});

test('the driven car shoves the player\'s own bicycle or kick scooter aside; a parked car still stops it',()=>{
 // the robot's helper by Nørreport's fourth roof, 27 Dec 2026: "W for 14 s and S for 8 s moved it 0.17 m" against its own kick scooter
 const ride={travelMode:'scooter',x:.6,z:-3,heading:0},from={x:0,z:0},to={x:0,z:-.1};
 assert.equal(shoveRide(ride,from,to),true);assert.ok(ride.z<-3.1&&ride.x>.6,'along the car\'s step and to the side it stood on: '+JSON.stringify(ride));
 const left={travelMode:'bike',x:-.6,z:-3};shoveRide(left,from,to);assert.ok(left.x<-.6&&left.z<-3.1);
 let x=.6,z=-3;const r={travelMode:'scooter',x,z};for(let i=0;i<40;i++)shoveRide(r,{x:0,z:-i*.1},{x:0,z:-(i+1)*.1});assert.ok(r.x-x>1,'forty steps of the car and it is out of its way: '+r.x.toFixed(2));
 assert.equal(shoveRide({travelMode:'car',x:.6,z:-3},from,to),false,'a car left standing is not shoved');assert.equal(shoveRide({travelMode:'boat',x:.6,z:-3},from,to),false);
 assert.equal(shoveRide({travelMode:'scooter',x:.6,z:-3},from,from),false,'a car that did not move shoves nothing');
 const held={travelMode:'scooter',x:.6,z:-3};assert.equal(shoveRide(held,from,to,()=>false),false,'against a wall it stays, and the car is stopped as before');assert.deepEqual([held.x,held.z],[.6,-3]);
 const slide={travelMode:'scooter',x:.6,z:-3},wall=q=>q.z>-3.05;assert.equal(shoveRide(slide,from,to,wall),true,'a wall ahead: it goes aside alone');assert.ok(slide.z===-3&&slide.x>.6);
 assert.ok(SHOVE.keeps<1&&SHOVE.keeps>.95,'the car loses a little speed on it');
 const main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/if\(parkedHit&&shoveRide\(parkedHit,previous,car,q=>!travelCollision\(q,parkedHit\.travelMode,world,parked,\[parkedHit\]\)\)\)\{car\.speed\*=SHOVE\.keeps;\}/);
 assert.match(main,/else if\(parkedHit\)\{Object\.assign\(car,\{x:previous\.x,z:previous\.z,heading:previous\.heading,speed:0\}\);/);
});

test('a walker held on every side is put on the nearest clear spot; one who can still step away stays',()=>{
 // the robot's helper, 27 Dec 2026: on foot between his own car, a stair's railing and queued traffic, "27 s of W with turning moved 0.0 m"
 const box=(x,z)=>({x,z,heading:0,halfWidth:1,halfLength:2.3,edge:{}}),ring=[box(-1.4,0),box(1.4,0),{x:0,z:-1.4,heading:Math.PI/2,halfWidth:1,halfLength:2.3,edge:{}},{x:0,z:1.4,heading:Math.PI/2,halfWidth:1,halfLength:2.3,edge:{}}];
 const travel=new PlayerTravel(makeCar(60,60),world());travel.interact();assert.equal(travel.mode,'walk');travel.rides=[];Object.assign(travel.actor,{x:0,z:0,heading:0,speed:0});
 assert.equal(travel.squeeze([]),false,'nothing round him: not held');assert.deepEqual([travel.actor.x,travel.actor.z],[0,0]);
 assert.equal(travel.squeeze(ring.slice(0,3)),false,'three sides shut and one open: he can walk out himself');
 assert.equal(travel.squeeze(ring),true);const p=travel.actor,d=Math.hypot(p.x,p.z);assert.ok(d>.5&&d<=SQUEEZE.reach+1e-6,'within reach: '+d.toFixed(2));
 assert.equal(travelCollision(p,'walk',travel.world,ring),null,'on a clear spot');assert.equal(p.speed,0);
 // never through a house: walled in with cars round, and the only clear ground is beyond the wall
 const w=world({walls:[rect(-6,-6,12,3.4),rect(-6,2.6,12,3.4),rect(-6,-6,3.4,12),rect(2.6,-6,3.4,12)]}),inside=new PlayerTravel(makeCar(60,60),w);inside.interact();inside.rides=[];Object.assign(inside.actor,{x:0,z:0,heading:0,speed:0});
 assert.equal(inside.squeeze(ring),false,'no way but through a house: he stays');assert.deepEqual([inside.actor.x,inside.actor.z],[0,0]);
 const main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/footWatch\.update\(travel\.mode==='walk'&&\['KeyW','ArrowUp','KeyS','ArrowDown'\]\.some\(k=>keys\.has\(k\)\),car\.x,car\.z,step\)\)\{if\(travel\.squeeze\(travelObstacles\(\)\)\)/);
});

test('a walker pressed against a wall can still turn round: his body does not turn with him',()=>{
 // the robot's helper at the arcade's end wall, 28 Dec 2026: "3 s of A turned the heading 0.31 rad; one metre back it turned 1.1 rad in 0.5 s"
 const w=world({walls:[rect(-6,-3,12,2)]}),travel=new PlayerTravel(makeCar(40,40),w);travel.interact();travel.rides=[];Object.assign(travel.actor,{x:0,z:1,heading:0,speed:0,steer:0});
 for(let i=0;i<120;i++)travel.step(press('KeyW'),1/60);const p=travel.actor;assert.ok(p.z<-.5&&p.z>-.75,'walked up to the wall and stands against it: '+p.z.toFixed(2));
 const h0=p.heading;for(let i=0;i<30;i++)travel.step(press('KeyA'),1/60);assert.ok(Math.abs(p.heading-h0)>.9,'half a second of A turns him as it does in the open: '+(p.heading-h0).toFixed(2)+' rad');
 for(let i=0;i<90;i++)travel.step(press('KeyA'),1/60);assert.ok(Math.abs(p.heading-h0)>3,'and he comes right round');assert.ok(p.z<-.4,'without leaving the wall');
 // the same answer whichever way he faces
 for(const [x,z] of [[0,-.7],[0,-.62],[3,-.75],[0,0]]){const first=travelCollision({x,z,heading:0},'walk',w);for(let h=.3;h<6.3;h+=.3)assert.equal(travelCollision({x,z,heading:h},'walk',w),first,`at ${x}, ${z} facing ${h.toFixed(1)}`);}
 assert.equal(TRAVEL_MODES.walk.halfWidth,TRAVEL_MODES.walk.halfLength,'as wide as he is long');
 // a bicycle's body still turns with it
 assert.notEqual(travelCollision({x:0,z:-.35,heading:0},'bike',w),travelCollision({x:0,z:-.35,heading:Math.PI/2},'bike',w));
});
