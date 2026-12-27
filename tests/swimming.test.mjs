// "And is it difficult to add swimming? so you can just jump out" (Daniel, 27 Dec 2026). Mid-water F answered "No quay within reach".
// A swimmer is a walker in the water (player-travel.js SWIM): in from a boat or by a jump at the water's edge, out at a bank.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SpatialIndex} from '../src/geo.js';
import {makeCar} from '../src/physics.js';
import {PlayerTravel,TRAVEL_MODES,SWIM,BOAT,travelCollision,swimSpot} from '../src/player-travel.js';
import {createBoatRideSources} from '../src/boat-rides.js';
import {swimOffsets,swimSpecFrom,standSpecFrom,SWIM_POSE} from '../src/people-poses.js';
import {posePerson,personLook,advanceGait,createJoints,JOINT} from '../src/person-model.js';

// A basin 100 m by 60 m with a quay along its west side (x < 0) and a bridge across it at x 60..66; `houses` on the quay.
const rect=(x,z,w,d)=>({rings:[[[x,z],[x+w,z],[x+w,z+d],[x,z+d]]]});
const world=(houses=[])=>({buildings:new SpatialIndex(houses),roads:new SpatialIndex([rect(60,0,6,60)]),pavement:new SpatialIndex([rect(-40,-40,40,200)]),water:[rect(0,0,100,60)]});
const fleet=list=>({moored:list,take(){},putBack(){},model:kind=>({sink:.35,kind})});
const start=(boats,w=world())=>{const rides=createBoatRideSources(fleet(boats)),travel=new PlayerTravel(makeCar(-20,30),w,{rides:()=>travel.mode==='walk'?rides.sources(travel.actor.x,travel.actor.z):[],obstacles:()=>rides.bodies(travel.actor.x,travel.actor.z)});
 travel.interact();travel.advanceTransition(1);assert.equal(travel.mode,'walk');return travel;};
// steps until the time is up, or until he lands or goes in; `hit`: what was in the way at any step
const go=(travel,keys,seconds)=>{let r=null;const hit=new Set();for(let i=0;i<Math.round(seconds*60);i++){r=travel.step(new Set(keys),1/60,travel.obstacles());travel.advanceTransition(1/60);if(r.collision)hit.add(r.collision);if(r.landed||r.splash)break;}return {...r,hit};};
const aboard=(travel)=>{Object.assign(travel.actor,{x:-.5,z:32});assert.equal(travel.interact().ok,true);travel.advanceTransition(1);assert.equal(travel.mode,'boat');return travel.actor;};

test('mid-basin F puts the player in the water beside the hull; he swims at a swimmer\'s pace, cannot jump, and the boat lies where he left it',()=>{
 const travel=start([[1.6,30,0,'motor',1]]),boat=aboard(travel);Object.assign(boat,{x:30,z:30,heading:0,speed:0,steer:0});
 const r=travel.interact();assert.deepEqual([r.ok,r.swim,r.message],[true,true,'In the water']);assert.equal(travel.mode,'walk','a walker, in the water');travel.advanceTransition(1);
 const p=travel.actor;assert.equal(p.swim,true);assert.equal(p.afloat,0,'at the water\'s level (no terrain here: 0)');assert.equal(travel.riding,null);assert.ok(travel.rides.includes(boat)&&boat.parked,'the boat stays, to take again');
 assert.ok(Math.abs(Math.abs(p.x-30)-(1.1+SWIM.beside[0]))<1e-9&&p.z===30,'beside the hull, '+SWIM.beside[0]+' m off it: '+p.x);
 assert.equal(travelCollision(p,'walk',travel.world,travel.obstacles()),null,'where he floats he is free');assert.equal(travel.jump(),false,'no jump in the water');
 // away from the boat: north (the way a heading of 0 goes), then with Shift
 let z0=p.z;go(travel,['KeyW'],4);assert.ok(Math.abs(p.speed-SWIM.speed)<1e-6&&z0-p.z>3.5&&z0-p.z<5.3,'1.3 m/s: '+(z0-p.z).toFixed(1)+' m in 4 s');assert.equal(p.swim,true);assert.equal(p.air||0,0,'Space did nothing');
 go(travel,['KeyW','ShiftLeft'],2);assert.ok(Math.abs(p.speed-SWIM.run)<1e-6,'2 m/s with Shift');go(travel,[],2);assert.ok(Math.abs(p.speed)<1e-6,'he stops when the keys are let go');
 go(travel,['KeyS'],2);assert.ok(p.speed<0&&p.speed>=SWIM.back-1e-6,'backwards slowly');
 // F in open water with no boat near
 Object.assign(p,{x:80,z:10,speed:0});const no=travel.interact();assert.equal(no.ok,false);assert.match(no.message,/Swim to the bank/);
});

test('a swimmer climbs out where a walker can stand ahead of him, not into a house, and a hull is in his way',()=>{
 const travel=start([[1.6,30,0,'motor',1],[40,30,0,'motor',1]]),boat=aboard(travel);Object.assign(boat,{x:12,z:30,heading:0,speed:0,steer:0});assert.equal(travel.interact().swim,true);travel.advanceTransition(1);
 const p=travel.actor;Object.assign(p,{x:6,z:30,heading:Math.PI/2,speed:0,steer:0}); // facing west, the quay 6 m ahead (a heading of pi/2 goes toward -x)
 const r=go(travel,['KeyW'],8);assert.equal(r.landed,true,'out at the quay');assert.equal(p.swim,false);assert.equal(p.afloat,undefined,'no water level left on him (the camera would stay down there)');assert.ok(p.x<0&&p.x>-2.2,'standing on the quay: '+p.x.toFixed(2));
 assert.equal(travelCollision(p,'walk',travel.world,[]),null);assert.equal(travel.jump(),true,'and on foot again: he can jump');
 // the moored boat in his way: from south of it, swimming north
 const t2=start([[40,30,0,'motor',1]]);Object.assign(t2.actor,{x:40,z:38,heading:0,speed:0,swim:true,afloat:0});go(t2,['KeyW'],6);
 assert.ok(t2.actor.z>30+3.25&&t2.actor.z<30+3.25+.6&&t2.actor.swim,'stopped at its stern: z '+t2.actor.z.toFixed(2));
 // and F there boards it from the water, as from the quay
 assert.equal(t2.nearest()?.mode,'boat');assert.equal(t2.interact().ok,true);t2.advanceTransition(1);assert.equal(t2.mode,'boat');assert.equal(t2.actor.swim,undefined);
 // a house on the quay's edge: no way out there
 const t3=start([],world([rect(-3,20,3,20)]));Object.assign(t3.actor,{x:4,z:30,heading:Math.PI/2,speed:0,swim:true,afloat:0});const r3=go(t3,['KeyW'],6);
 assert.ok(!r3.landed&&t3.actor.swim&&t3.actor.x>0&&t3.actor.x<1,'still in the water at the house: x '+t3.actor.x.toFixed(2));
 // a car or a bicycle on the quay cannot be taken from the water (the way to it is over land)
 assert.equal(travelCollision({x:-1,z:30,heading:0,swim:true},'walk',t2.world,[]),'shore');
});

test('a jump at the water\'s edge takes a walker in; walking at it does not',()=>{
 const travel=start([]),p=travel.actor;Object.assign(p,{x:-3,z:30,heading:-Math.PI/2,speed:0}); // facing east, the water 3 m ahead
 const walked=go(travel,['KeyW'],4);assert.ok(walked.hit.has('water'),'the water is in his way');assert.ok(!p.swim&&p.x<0,'stopped at the edge: '+p.x.toFixed(2));
 Object.assign(p,{x:-3,z:30,speed:0});go(travel,['KeyW','ShiftLeft'],.45);const r=go(travel,['KeyW','ShiftLeft','Space'],1);
 assert.equal(r.splash,true,'in with a splash');assert.equal(p.swim,true);assert.ok(p.x>0&&p.x<3.5,'in the basin: '+p.x.toFixed(2));assert.deepEqual([p.air,p.rise],[0,0]);assert.ok(Math.abs(p.speed)<=SWIM.run+1e-6);
 {const q=swimSpot({x:30,z:30,heading:0,halfWidth:1.1,halfLength:3.25},travel.world);assert.ok(Math.abs(q.x-(30-1.1-SWIM.beside[0]))<1e-9&&q.z===30&&q.heading===0,'off its side');}
 assert.ok(Math.abs(swimSpot({x:1.3,z:30,heading:0,halfWidth:1.1,halfLength:3.25},travel.world).x-(1.3+1.1+SWIM.beside[0]))<1e-9,'a boat alongside the quay: off its other side');
});

test('the swimmer\'s pose: a breast stroke at the shoulders\' height, leaning in; the figure sunk to the water\'s level',()=>{
 const a0=swimOffsets(0),a1=swimOffsets(Math.PI),S=SWIM_POSE;
 assert.ok(Math.abs(a0.hand[0]-S.apart[0])<1e-9&&Math.abs(a0.hand[2]-S.ahead[0])<1e-9,'hands together, out ahead');assert.ok(Math.abs(a1.hand[0]-S.apart[1])<1e-9&&Math.abs(a1.hand[2]-S.ahead[1])<1e-9,'swept apart and back');
 assert.ok(a0.lean>.3&&a0.feet.every(f=>f[1]<0),'leaning in, the feet trailing');
 const V=(x,y,z)=>({x,y,z}),m={hip:V(0,.93,.01),ankleL:V(.1,.09,0),ankleR:V(-.1,.09,0),wristL:V(.3,.85,.02),wristR:V(-.3,.85,.02),shoulderL:V(.19,1.42,0),shoulderR:V(-.19,1.42,0)};
 const spec=swimSpecFrom(m,1,0),stand=standSpecFrom(m,1);assert.equal(spec.grip,false);assert.ok(Math.abs(spec.hands[0][1]-(1.42+S.up))<1e-9&&spec.hands[0][2]>.4,'the wrists at the shoulders\' height, ahead');assert.equal(spec.hipY,stand.hipY);
 // the procedural figure
 const look=personLook(5),p={...look,x:0,z:0,heading:0,speed:0,pose:'walk'},g={};advanceGait(p,g,0);const J=createJoints(),N=createJoints();posePerson(p,look,g,N);posePerson({...p,swim:0},look,g,J);
 assert.ok(J[JOINT.wristL+1]>N[JOINT.wristL+1]+.25&&J[JOINT.wristL+2]<N[JOINT.wristL+2]-.25,'the wrists up to the surface and ahead');assert.ok(-J[JOINT.spineY+2]>-N[JOINT.spineY+2]+.3,'the trunk leans in');
 const src=fs.readFileSync(new URL('../src/player-travel-renderer.js',import.meta.url),'utf8'),ui=fs.readFileSync(new URL('../src/player-travel-ui.js',import.meta.url),'utf8'),main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),da=fs.readFileSync(new URL('../src/i18n-da.js',import.meta.url),'utf8');
 assert.match(src,/actor\.groundY=\(p\.afloat\?\?0\)-SWIM\.sink\*\(look\.height\|\|1\.75\)\/1\.75-groundAt\(p\.x,p\.z\);/,'his feet SWIM.sink under the water\'s level');
 assert.match(src,/else if\(rigged&&actor\.swim!=null&&rig\.bones\)\{ride\(p,actor,'swim',bike\);gait\.yaw=undefined;step\.key=null;\}/,'the rig posed, no footfalls');
 assert.ok(SWIM.sink>1.2&&SWIM.sink<1.45,'to the shoulders of a 1.75 m figure');assert.ok(SWIM.speed<TRAVEL_MODES.walk.speed&&BOAT.board>1);
 assert.match(ui,/hop\.hidden=!coarse\|\|travel\.mode!=='walk'\|\|!jump\|\|swim;/,'no Jump button in the water');assert.match(ui,/W to swim/);
 assert.match(main,/else if\(result\.swim\)toast\('In the water\. Swim to the bank to climb out, or up to a boat\.'\)/);assert.match(main,/if\(r\.splash&&now-lastToast>1500\)/);
 for(const s of ['Jump to go in for a swim.','In the water. Swim to the bank to climb out, or up to a boat.','Swim to the bank to climb out, or up to a boat.'])assert.ok(da.includes(`'${s}':`),'Danish for: '+s);
});
