import test from 'node:test';
import assert from 'node:assert/strict';
import {WorldObjects,objectBehavior,solidBox} from '../src/world-objects.js';
import {SpatialIndex} from '../src/geo.js';
import {makeCar,driveStep,carSamples} from '../src/physics.js';

const ground={at:()=>({})},worldFor=objects=>({buildings:new SpatialIndex([]),roads:ground,pavement:ground,water:[],objects});
test('thin poles inside a car are caught even when none of the old sample points touches them',()=>{
 const post=solidBox({id:'post',x:.48,z:0,width:.08,depth:.08}),objects=new WorldObjects([post]),car=makeCar(0,0);
 assert.ok(carSamples(car).every(([x,z])=>!new SpatialIndex([post]).at(x,z)));
 assert.equal(objects.overlap(car),post);
 const moving=makeCar(0,6);moving.speed=22;let hit=false;
 for(let i=0;i<60;i++)if(driveStep(moving,new Set(['KeyW']),1/60,worldFor(objects)).collision){hit=true;break;}
 assert.equal(hit,true);assert.ok(moving.z>2.3,'bumper stops before the thin post, not after it passes through the body');assert.equal(moving.speed,0);
});
test('solid boards block frontal, reverse, angled and sideways contact across their full width',()=>{
 const board=solidBox({id:'wide-board',x:0,z:0,width:3.3,depth:.3,yaw:.32}),objects=new WorldObjects([board]);
 for(const heading of [0,.32,Math.PI/2,Math.PI,Math.PI*1.3]){
  const from={x:Math.sin(heading)*8,z:Math.cos(heading)*8,heading},to={x:-from.x,z:-from.z,heading};
  assert.equal(objects.blocksStep(from,to),board,`heading ${heading}`);
 }
 assert.equal(objects.blocksStep({x:1.4,z:5,heading:0},{x:1.4,z:-5,heading:0}),board,'outer board can be struck away from the centre pole');
 assert.equal(objects.blocksStep({x:5,z:5,heading:0},{x:5,z:-5,heading:0}),null,'nearby clear ground stays open');
});
test('the footprint query reaches across index cells and checks turning body corners',()=>{
 const post=solidBox({id:'cell-edge',x:16.03,z:0,width:.06,depth:.06}),objects=new WorldObjects([post]);
 assert.equal(objects.overlap({x:15.1,z:0,heading:0}),post);
 const turnPost=solidBox({id:'corner',x:1.7,z:0,width:.08,depth:.08}),turns=new WorldObjects([turnPost]);
 assert.equal(turns.overlap({x:0,z:0,heading:0}),null);
 assert.equal(turns.blocksStep({x:0,z:0,heading:0},{x:0,z:0,heading:Math.PI/2}),turnPost);
});
test('overhead boards, decorative marks and simulated breakables do not form invisible solid walls',()=>{
 const objects=new WorldObjects(['overhead','decoration','breakable'].map(mode=>objectBehavior({id:mode},mode)));
 assert.equal(objects.blocksStep({x:0,z:8},{x:0,z:-8}),null);
 assert.deepEqual(objects.snapshot(),{count:3,solid:0,breakable:1,overhead:1,decoration:1});
 assert.throws(()=>objectBehavior({},'unknown'),/Unknown world object mode/);
 assert.throws(()=>new WorldObjects([{id:'missing-shape'}]),/no footprint/);
});
test('claimed objects disappear from collision immediately without rebuilding the index',()=>{
 const box=solidBox({id:'ride',x:0,z:0,width:1,depth:2}),objects=new WorldObjects([box]),p={x:0,z:0};
 assert.equal(objects.overlap(p),box);assert.equal(objects.overlap(p,{ignore:[box]}),null);
 box.disabled=true;assert.equal(objects.overlap(p),null);delete box.disabled;
 box.playerTaken=true;assert.equal(objects.overlap(p),null);delete box.playerTaken;
 assert.equal(objects.overlap(p),box);
});
test('contact recovery allows reversing away but blocks movement further into an object',()=>{
 const board=solidBox({id:'board',x:0,z:0,width:6,depth:.4}),objects=new WorldObjects([board]),from={x:0,z:2.4,heading:0};
 assert.equal(objects.blocksStep(from,{...from,z:2.8}),null);
 assert.equal(objects.blocksStep(from,{...from,z:2.1}),board);
});
test('concave footprints and courtyards retain their open spaces',()=>{
 const obstacle={id:'courtyard',rings:[[[-8,-8],[8,-8],[8,8],[-8,8]],[[-5,-5],[-5,5],[5,5],[5,-5]]]},objects=new WorldObjects([obstacle]);
 assert.equal(objects.overlap({x:0,z:0}),null);
 assert.equal(objects.overlap({x:6,z:0}),obstacle);
});
test('a lamp wire\'s mast breaks away as a lamp post does; a solid round post (a tree\'s trunk) still stops the car',async()=>{
 // "you can drive through poles with the car" (Daniel, 25 Dec 2026): the masts were placement only, with no body. Made solid then; and
 // "poles in the middle of the road cannot be driven into, they stop the car" (27 Dec): a quarter of them stand on a track or on asphalt.
 const {WIRE_POLE_RADIUS,WIRE_MAST,POSTS}=await import('../src/mapped-furniture.js');const fs=await import('node:fs');
 const src=fs.readFileSync(new URL('../src/mapped-furniture.js',import.meta.url),'utf8'),main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(src,/chunk\.signs\.post\(\{id:`wire-pole-\$\{n\}`,x,z,y,yaw:0,height:WIRE_MAST\.height,radius:WIRE_MAST\.radius,strength:WIRE_MAST\.strength\}\)/,'the mast is a breakable post of its chunk');
 assert.ok(!/id:`wire-pole-\$\{i\}`,name:'pole'/.test(src)&&!/'Wire poles'/.test(src),'no solid obstacle and no pooled instance of it any more');
 assert.deepEqual([WIRE_MAST.height,WIRE_MAST.radius],[8.2,WIRE_POLE_RADIUS]);assert.equal(WIRE_MAST.strength,POSTS.lamp.strength,'as hard to knock over as a street lamp');
 assert.match(main,/streetObstacles\.filter\(o=>!o\.breakable\)/,'breakable keeps it out of the houses\' footprints (a circle has no ring to test)');
 const r=WIRE_POLE_RADIUS,pole={id:'wire-pole-0',name:'pole',breakable:true,collisionMode:'solid',x:.4,z:-8,radius:r,height:8.2,bbox:[.4-r,-8-r,.4+r,-8+r]};
 const objects=new WorldObjects([pole]),world=worldFor(objects);assert.equal(pole.collisionMode,'solid');
 const car=makeCar(0,0);car.speed=14;for(let i=0;i<120&&car.z>-12;i++)driveStep(car,new Set(['KeyW']),1/60,world);
 assert.ok(car.z>-8+2.3-.2,`the car stops with its nose at the mast (z ${car.z.toFixed(2)})`);assert.equal(objects.overlap(car),null,'not inside it');
 // beside the car's path it is passed
 const by=makeCar(3,0);by.speed=14;for(let i=0;i<90;i++)driveStep(by,new Set(['KeyW']),1/60,world);assert.ok(by.z<-10,`a car a lane over drives by (z ${by.z.toFixed(1)})`);
 assert.ok(WIRE_POLE_RADIUS>=.09&&WIRE_POLE_RADIUS<=.2,'about as thick as it is drawn');
});
