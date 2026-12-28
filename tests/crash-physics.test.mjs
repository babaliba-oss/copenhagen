import test from 'node:test';import assert from 'node:assert/strict';
import {crashImpulse,knockCar,playerSpeedAfter,stepKnocked,FRICTION,LEAN,HALF_LENGTH} from '../src/crash-physics.js';
import {ImpactSystem} from '../src/impacts.js';
const world={roads:{at:()=>true},pavement:{at:()=>true},buildings:{at:()=>false},water:[]};
test('a rear-end shove sends the other car forward and leaves the player some speed',()=>{
 const from={x:0,z:5,heading:0,speed:12},car={...from,z:4.3},npc={id:1,x:0,z:0,heading:0,speed:0,edge:{}};
 const impulse=crashImpulse(from,car,npc);assert.ok(impulse);assert.ok(impulse.nz<-.9,'pushed along -z');assert.ok(impulse.dv>6&&impulse.dv<9);
 assert.ok(Math.abs(impulse.spin)<.3,'square hit barely spins');
 const after=playerSpeedAfter(from,impulse);assert.ok(after>2&&after<6,`player keeps part of the speed, got ${after}`);
 knockCar(npc,impulse,0);assert.ok(npc.knocked);assert.ok(npc.speed>6);
 let moved=0;for(let i=0;i<300;i++){stepKnocked(npc,1/60,world,i/60);}moved=Math.hypot(npc.x,npc.z);
 assert.ok(moved>2&&moved<8,`slides a few metres then stops, got ${moved}`);assert.equal(npc.speed,0);assert.ok(npc.knocked.rest!==null);
});
test('an offset hit spins the other car; cars moving apart are not knocked',()=>{
 const from={x:1.4,z:4,heading:0,speed:12},car={...from,z:3.4},npc={id:1,x:0,z:0,heading:0,speed:0,edge:{}};
 const impulse=crashImpulse(from,car,npc);assert.ok(Math.abs(impulse.spin)>.5);
 assert.equal(crashImpulse({x:0,z:5,heading:0,speed:1},{x:0,z:4.9,heading:0,speed:1},{x:0,z:0,heading:0,speed:10}),null);
});
test('a knocked car stops at a building instead of entering it',()=>{
 const npc={x:0,z:0,heading:0,speed:0,knocked:{vx:0,vz:-8,spin:0,at:0,rest:null}},walls={...world,buildings:{at:(x,z)=>z<-4}};
 for(let i=0;i<120;i++)stepKnocked(npc,1/60,walls,i/60);
 assert.ok(npc.z>-2.5,`held at the wall, got ${npc.z}`);
});
test('impact system hands the hit to the knock callback and keeps the player rolling',()=>{
 const sim=new ImpactSystem(),from={x:0,z:7,speed:12,heading:0},car={...from,z:1},other={id:2,x:0,z:0,heading:0,speed:0,edge:{}};
 let knocked=null;sim.onVehicleHit=(f,c,a)=>{knocked=a;const i=crashImpulse(f,c,a);knockCar(a,i,0);return i;};
 sim.collide(from,car,[],[],[other]);
 assert.equal(knocked,other);assert.equal(car.z,7,'player put back at the contact');assert.ok(car.speed>0&&car.speed<12);assert.ok(other.knocked);assert.ok(car.damage>0);
});
test('a slow nudge rolls the other car along at walking pace instead of pinning the player',()=>{
 const from={x:0,z:5,heading:0,speed:.6},car={...from,z:4.99},npc={id:1,x:0,z:0,heading:0,speed:0,edge:{}};
 const impulse=crashImpulse(from,car,npc);assert.ok(impulse.push);
 knockCar(npc,impulse,10);assert.ok(npc.speed>.5);assert.equal(npc.damage,undefined,'a shove is not a crash');
 assert.ok(stepKnocked(npc,1/60,world,10+1/60),'keeps rolling while being pushed');assert.ok(npc.speed>.5);
 assert.equal(playerSpeedAfter({...from,speed:9},{...impulse,push:true}),3,'pushing is capped at walking pace');
});
test('a shunted car passes its momentum to the next car in line instead of sliding through it',()=>{
 const first={id:1,x:0,z:0,heading:0,speed:0,edge:{}},second={id:2,x:0,z:-5.2,heading:0,speed:0,edge:{}};
 knockCar(first,{nx:0,nz:-1,dv:9,spin:0,closing:9,push:false},0);
 const knocked=[];const opts={cars:[first,second],obstacles:[],knock:(b,pose,impulse)=>{knocked.push(b.id);knockCar(b,impulse,0);}};
 for(let i=0;i<120;i++){stepKnocked(first,1/60,world,i/60,opts);stepKnocked(second,1/60,world,i/60,opts);}
 assert.deepEqual([...new Set(knocked)],[2]);assert.ok(second.z<-6,`second car shoved on, got ${second.z}`);
 assert.ok(first.z>second.z+3.5,'the first car never overlaps the second');
});
test('a shunted car bounces off a tram instead of passing through it',()=>{
 const car={id:1,x:0,z:0,heading:0,speed:0,edge:{}};knockCar(car,{nx:0,nz:-1,dv:9,spin:0,closing:9,push:false},0);
 const tram={x:0,z:-6,heading:0,speed:0,edge:true,tram:true};
 for(let i=0;i<120;i++)stepKnocked(car,1/60,world,i/60,{cars:[car],obstacles:[tram]});
 assert.ok(car.z>-3,`held clear of the tram, got ${car.z}`);
});

test('standing against a car, driving at it rolls it off: forwards, and in reverse into the car behind',()=>{
 // nose to tail at rest: the step before has no speed, the step now has the first of the throttle
 const npc=()=>({id:1,x:0,z:0,heading:0,speed:0,edge:{}}),ahead={x:0,z:2*HALF_LENGTH+.02,heading:0,speed:0},behind={x:0,z:-2*HALF_LENGTH-.02,heading:0,speed:0};
 const fwd=crashImpulse(ahead,{...ahead,speed:.07},npc());assert.ok(fwd&&fwd.push,'a shove, not a crash');assert.ok(Math.abs(fwd.dv-LEAN.speed)<1e-6&&fwd.nz<-.99,'the car ahead is rolled on, away from the player');
 const back=crashImpulse(behind,{...behind,speed:-.05},npc());assert.ok(back&&back.push&&back.nz>.99,'in reverse: the car behind is rolled back');
 assert.equal(crashImpulse(ahead,{...ahead,speed:0},npc()),null,'standing still against it pushes nothing');
 assert.equal(crashImpulse(ahead,{...ahead,speed:-.07},npc()),null,'nor does driving away from it');
 assert.equal(crashImpulse(ahead,{...ahead,speed:.07},{...npc(),knocked:{vx:0,vz:-LEAN.speed}, vx:0,vz:-LEAN.speed}),null,'one that already rolls at that pace is not pushed harder');
 assert.ok(LEAN.speed<1&&LEAN.speed>.3&&LEAN.from<.6,'a slow walking pace, from a standstill only');
 // the whole of it: pinned nose to a wall, a car stopped behind; held in reverse the player comes free
 const sim=new ImpactSystem(),other={id:2,x:0,z:2*HALF_LENGTH+.02,heading:0,speed:0,edge:{}}; /* heading 0 looks along -z: behind is +z */sim.onVehicleHit=(f,c,a)=>{const i=crashImpulse(f,c,a);if(i)knockCar(a,i,t);return i;};
 let t=0,car={x:0,z:0,heading:0,speed:0};const dt=1/60;
 for(let i=0;i<240;i++){t=i*dt;const from={...car};car.speed=Math.max(-3,car.speed-3*dt);car.z-=car.speed*dt;sim.collide(from,car,[],[],[other]);stepKnocked(other,dt,world,t+dt);}
 assert.ok(car.z>1.5,'four seconds of reverse: the player is '+car.z.toFixed(2)+' m back');assert.ok(other.z>car.z+2*HALF_LENGTH-.3,'the other car before it all the way');
});
