import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {SpatialIndex} from '../src/geo.js';
import {BUS_DIMENSIONS,busSamples,busOverlaps,busFitsRoad,busPose,safeBusSweep,BusSimulation,END_STAND,STREET_HOLD} from '../src/bus-simulation.js';
import {createBusModel,createBusRenderer} from '../src/bus-renderer.js';
import {terminalAnchors} from '../src/bus-terminal.js';
import {HARBOUR_START} from '../src/demo-route.js';
const world={roads:{at:()=>true},buildings:{at:()=>false}};
test('adding one bus retains existing rendered fleet geometry',()=>{
 const bus=id=>({kind:'city',x:0,z:id*20,heading:0,path:{segmentId:String(id),line:'',destination:'RAUTATIENTORI'}});
 const sim={buses:[bus(1)]},renderer=createBusRenderer(sim);renderer.update({x:0,z:0});const model=renderer.group.children[0],geometry=model.children[0].geometry;
 sim.buses.push(bus(2));renderer.update({x:0,z:0});assert.equal(renderer.group.children[0],model);assert.equal(model.children[0].geometry,geometry);assert.equal(renderer.group.children.length,2);
 sim.buses.shift();renderer.update({x:0,z:0});assert.equal(renderer.group.children.length,1);
});
test('bus footprint is long, tests rear overhang and rejects a pavement corner',()=>{
 const p={x:0,z:0,heading:0,kind:'city'};
 assert.equal(BUS_DIMENSIONS.city.length,12);assert.ok(busSamples(p).length>=70);
 assert.ok(busOverlaps(p,{x:0,z:7.5,heading:0}));assert.equal(busOverlaps(p,{x:0,z:9,heading:0}),false);
 assert.equal(busFitsRoad(p,{...world,roads:{at:(x,z)=>z<5}}),false);
 assert.equal(safeBusSweep(p,{...p,x:1,heading:Math.PI/2},world),false,'reject physically impossible sharp turn');
});
test('bus model dimensions remain full-sized and render within modest batch budget',()=>{
 for(const kind of ['city','trunk','tourist','coach']){const m=createBusModel(kind),b=new THREE.Box3().setFromObject(m),size=b.getSize(new THREE.Vector3());assert.ok(size.z>=BUS_DIMENSIONS[kind].length);assert.ok(size.y>3);assert.ok(size.x<3.3);assert.ok(m.children.length<=12);m.traverse(o=>{if(o.isMesh)for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v));});}
});
test('simulation uses only supplied paths, moves, respects full-body obstacles and 30 km/h',()=>{
 const data={paths:[{id:'dated-route',line:'23',kind:'city',points:[[0,0],[0,-100],[0,-300]]},{id:'unverified-tour',kind:'tourist',points:[[10,0],[10,-300]]}]};
 const sim=new BusSimulation(data,world,{cityCount:1});assert.ok(sim.paths.length);assert.ok(sim.paths.every(p=>p.kind==='city'));
 const player={x:25,z:0,heading:0,speed:0};sim.reset(player);assert.equal(sim.buses.length,1);const start=sim.buses[0].z;
 for(let i=0;i<300;i++)sim.step(1/30,player);assert.ok(sim.buses[0].z<start-10);assert.ok(sim.buses[0].speed<=30/3.6);
 const b=sim.buses[0],hit={x:b.x,z:b.z+5.5,heading:0,speed:3};sim.step(0,hit);assert.equal(hit.speed,0,'a touch stops the player (a hard hit shoves the bus: the test at the end of this file)');assert.equal(sim.obstacles.length,5);
 const hard={x:b.x,z:b.z+5.5,heading:0,speed:10};sim.step(0,hard);assert.ok(hard.speed>4&&b.knocked,'at 36 km/h the bus is shoved and the player keeps part of its way');assert.equal(sim.knocks,1);
});
test('a bus waits beside the player\'s car left touching it (nudge-out blocked by a kerb wall) instead of creeping through it',()=>{
 const w={roads:{at:()=>true},buildings:{at:x=>x>2.1}},sim=new BusSimulation({paths:[{id:'straight',kind:'city',points:[[0,0],[0,-300]]}]},w,{cityCount:1});sim.supplyAt=1e9;
 const b={id:0,path:sim.paths[0],s:100,speed:0,edge:true,...busPose(sim.paths[0],100,'city')};sim.buses=[b];const player={x:b.x+2,z:b.z,heading:b.heading,speed:0};
 for(let i=0;i<600;i++){sim.step(1/60,player);player.speed=0;}assert.ok(busOverlaps(b,player),'still touching: the wall stops the nudge');assert.ok(b.s-100<.01,`the bus held (moved ${(b.s-100).toFixed(3)} m)`);
});
test('a bus at the end of its run, or held by the street, does not stand beside the player for good',()=>{
 // It left only once the player was 60 m off (or looked away): with the player in the queue behind it that was never.
 const make=w=>{const sim=new BusSimulation({paths:[{id:'straight',kind:'city',points:[[0,0],[0,-300]]}]},w,{cityCount:1});sim.supplyAt=1e9;sim.visibilityTest=()=>true;return sim;};
 const run=(sim,b,player,seconds)=>{for(let i=0;i<seconds*30;i++)sim.step(1/30,player);};
 const end=make(world),path=end.paths[0],b={id:0,path,s:path.end-.5,speed:0,edge:true,...busPose(path,path.end-.5,'city')};end.buses=[b];
 const behind={x:b.x,z:b.z+14,heading:b.heading,speed:0,edge:true};
 run(end,b,behind,12);assert.ok(end.buses.includes(b)&&b.s>path.end-1.5,'it stands at its end for a while, as at a terminus');
 run(end,b,behind,12);assert.ok(!end.buses.includes(b)||b.s<path.end-50,`after ${END_STAND} s it is gone or back at its start (s ${b.s.toFixed(0)} of ${path.end.toFixed(0)})`);
 // held by the street: the road ends 150 m along and the path, checked at build time against another street, goes on
 const cut={roads:{at:(x,z)=>z>-150},buildings:{at:()=>false}},held=new BusSimulation({clearancePrecomputed:true,paths:[{id:'straight',kind:'city',points:[[0,0],[0,-300]],length:300,start:8,end:292}]},cut,{cityCount:1});held.supplyAt=1e9;held.visibilityTest=()=>true;
 const p2=held.paths[0],c={id:0,path:p2,s:100,speed:0,edge:true,...busPose(p2,100,'city')};held.buses=[c];
 const near={x:c.x+6,z:c.z-30,heading:c.heading,speed:0,edge:true}; // beside the street, not in its way
 run(held,c,near,25);assert.ok(c.s>120&&c.s<150&&c.speed===0&&c.held>5&&p2.end-c.s>100,`it stops where it no longer fits (s ${c.s.toFixed(0)}, held ${c.held?.toFixed(0)} s)`);
 run(held,c,near,12);assert.ok(!held.buses.includes(c)||c.s<100,`and after ${STREET_HOLD} s there it is gone or back at its start (s ${c.s.toFixed(0)}; it then drives up again)`);
});
test('solid traffic obstruction brakes buses before contact',()=>{
 const sim=new BusSimulation({paths:[{id:'straight',kind:'city',points:[[0,0],[0,-300]]}]},world,{cityCount:1});const player={x:30,z:0,speed:0,heading:0};sim.reset(player);const b=sim.buses[0],obstacle={x:b.x,z:b.z-25,heading:0,edge:true};for(let i=0;i<900;i++)sim.step(1/30,player,[obstacle]);assert.equal(busOverlaps(b,obstacle),false);assert.ok(b.speed<.1);
});
test('Rautatientori photo routes use dated mapped bays and do not occupy pavement',()=>{
 const data=JSON.parse(readFileSync('public/data/bus-corridors.json')),city=JSON.parse(gunzipSync(readFileSync('public/data/city.pack'))),w={roads:new SpatialIndex(city.roads.filter(r=>!/Koroke/.test(r.kind))),buildings:new SpatialIndex(city.buildings),trafficForbidden:new SpatialIndex(city.roads.filter(r=>/Koroke/.test(r.kind)))};
 assert.deepEqual(data.stationBays.filter(b=>!b.demoStaging).map(b=>b.line),['78','611','600']);assert.equal(data.stationBays.length,10);
 for(const b of data.stationBays){assert.ok(busFitsRoad(b,w));const stop=data.stationStops.find(s=>s.id===b.stopId);if(b.line)assert.ok(stop.lines.includes(b.line));assert.ok(Math.hypot(b.x-stop.x,b.z-stop.z)<8);assert.ok(data.stationBays.every(q=>q===b||!busOverlaps(b,q,1)));}
 const sim=new BusSimulation(data,w),player={x:-600,z:-15,heading:Math.PI/2,speed:0};sim.reset(player);const bays=sim.buses.filter(b=>b.parked);assert.equal(bays.length,10);const before=bays.map(b=>[b.x,b.z]);for(let i=0;i<30;i++)sim.step(1/30,player);assert.deepEqual(sim.buses.filter(b=>b.parked).map(b=>[b.x,b.z]),before);assert.equal(BUS_DIMENSIONS.trunk.length,15);
});
test('continuous harbour approach populates ten station bays and shows early charter coaches',()=>{
 const data=JSON.parse(readFileSync('public/data/bus-corridors.json')),city=JSON.parse(gunzipSync(readFileSync('public/data/city.pack')));
 const w={roads:new SpatialIndex(city.roads.filter(r=>!/Koroke/.test(r.kind))),buildings:new SpatialIndex(city.buildings),trafficForbidden:new SpatialIndex(city.roads.filter(r=>/Koroke/.test(r.kind)))};
 const sim=new BusSimulation(data,w),player={...HARBOUR_START,speed:0};sim.reset(player);
 assert.equal(sim.buses.filter(b=>b.parked).length,0);
 assert.ok(sim.buses.some(b=>b.kind==='coach'&&Math.hypot(b.x-player.x,b.z-player.z)<400),'coach visible earlier along harbour drive');
 for(const [x,z] of [[54,690],[27,555],[15,320],[69.9,251.1],[260,160],[0,70],[-350,-15],[-470,-49]]){
  const start={...player};for(let i=1;i<=300;i++){player.x=start.x+(x-start.x)*i/300;player.z=start.z+(z-start.z)*i/300;sim.step(1/30,player);}
 }
 assert.equal(sim.snapshot().filter(b=>b.parked).length,10);
 assert.deepEqual(sim.snapshot().filter(b=>b.parked&&b.line).map(b=>b.line).sort(),['600','611','78']);
 assert.ok(sim.buses.every(b=>busFitsRoad(b,w)));
 assert.ok(sim.buses.length<=25,'thirteen moving slots plus ten fixed station bays and two Kauppatori tour-bus bays');
 const before=sim.buses.filter(b=>b.parked);
 for(let i=0;i<300;i++)sim.step(1/30,player);
 assert.ok(before.every(b=>sim.buses.includes(b)),'resupply preserves existing visible bay actors');
});
test('terminal signs and shelter footprints stay off the carriageways',()=>{
 const data=JSON.parse(readFileSync('public/data/bus-corridors.json')),city=JSON.parse(gunzipSync(readFileSync('public/data/city.pack'))),w={roads:new SpatialIndex(city.roads.filter(r=>!/Koroke/.test(r.kind))),buildings:new SpatialIndex(city.buildings),pavement:new SpatialIndex(city.pavement),trafficForbidden:new SpatialIndex(city.roads.filter(r=>/Koroke/.test(r.kind)))};
 const anchors=terminalAnchors(data.stationStops,w);assert.ok(anchors.length>=8);assert.ok(anchors.filter(a=>a.shelter).length>=3);
 for(const a of anchors){assert.ok(!w.roads.at(a.x,a.z));assert.ok(!w.buildings.at(a.x,a.z));if(a.shelter){const c=Math.cos(a.heading),s=Math.sin(a.heading);for(const x of [-.8,0,.8])for(const z of [-2.7,0,2.7]){const px=a.shelter.x+c*x+s*z,pz=a.shelter.z-s*x+c*z;assert.ok(!w.roads.at(px,pz));assert.ok(!w.buildings.at(px,pz));}}}
});

test('a hair-thin unmapped seam between two road polygons does not stop a bus, but a real road edge does',()=>{
 // Kaisaniemenkatu → Rautatientori had a 0.1 m sliver between adjacent road polygons; a bus stalled on it for good.
 const rect=(x0,z0,x1,z1)=>({rings:[[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]]});
 const seam=new SpatialIndex([rect(-20,-5,0,5),rect(.1,-5,20,5)]),world={roads:seam,buildings:new SpatialIndex([]),trafficForbidden:new SpatialIndex([])};
 assert.ok(busFitsRoad({x:0,z:0,heading:Math.PI/2,kind:'city'},world),'bus straddling the seam fits');
 assert.ok(!busFitsRoad({x:18,z:0,heading:Math.PI/2,kind:'city'},world),'bus hanging over the end of the road does not fit');
 assert.ok(!busFitsRoad({x:0,z:4,heading:Math.PI/2,kind:'city'},world),'bus over the kerb line does not fit');
});

test('tourist model is a genuine double-decker: two deck floors, open rear top, plain red, no brand text',()=>{
 const m=createBusModel('tourist',{destination:'CITY TOUR'}),b=new THREE.Box3().setFromObject(m),size=b.getSize(new THREE.Vector3());
 assert.ok(size.y>=4.2&&size.y<4.6,'double-deck height');assert.ok(size.z>=11.4&&size.z<12.2,'~11.4 m body');
 const paint=m.children.find(o=>o.isMesh&&o.material.color.getHexString()==='b5242b');assert.ok(paint,'red livery');
 // Upper-deck seat rows and the deck floor slab sit above the lower-deck roofline (y > 3.5).
 const pos=paint.geometry.attributes.position;let upper=0;for(let i=0;i<pos.count;i++)if(pos.getY(i)>3.6)upper++;assert.ok(upper>200,'upper deck geometry present');
 assert.equal(m.userData.dimensions.length,11.4);assert.match(m.name,/double decker/);
});
test('Kauppatori: sightseeing circuits close on themselves and three or more double-deckers stand or circle near the market',()=>{
 const data=JSON.parse(readFileSync('public/data/bus-corridors.json')),city=JSON.parse(gunzipSync(readFileSync('public/data/city.pack')));
 const w={roads:new SpatialIndex(city.roads.filter(r=>!/Koroke/.test(r.kind))),buildings:new SpatialIndex(city.buildings),trafficForbidden:new SpatialIndex(city.roads.filter(r=>/Koroke/.test(r.kind)))};
 const loops=data.paths.filter(p=>p.loopTo!=null);assert.ok(loops.length>=2);assert.ok(loops.every(p=>p.kind==='tourist'&&p.verified));
 assert.equal(data.sightseeingBays.length,2);for(const b of data.sightseeingBays){assert.equal(b.kind,'tourist');assert.ok(busFitsRoad(b,w));assert.ok(Math.hypot(b.x-14,b.z-330)<30,'tour-bus stop on Eteläranta at Kauppatori');}
 const sim=new BusSimulation(data,w),player={x:14,z:380,heading:0,speed:0};sim.reset(player);
 const near=()=>sim.buses.filter(b=>b.kind==='tourist'&&Math.hypot(b.x-190,b.z-245)<320);
 assert.ok(near().length>=3,`only ${near().length} double-deckers near Kauppatori`);
 assert.equal(sim.buses.filter(b=>b.parked&&b.kind==='tourist').length,2);
 for(const loop of sim.paths.filter(p=>p.loopTo!=null)){const a=busPose(loop,loop.loopTo,'tourist'),b=busPose(loop,loop.end,'tourist');assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.4,'loop end lies on loopTo');}
 // A circling bus crosses the closing stretch without stopping or jumping.
 const bus=sim.buses.find(b=>!b.parked&&b.path.loopTo!=null);assert.ok(bus);bus.s=bus.path.end-6;Object.assign(bus,busPose(bus.path,bus.s,'tourist'));bus.speed=6;
 let jump=0,stopped=0;for(let i=0;i<120;i++){const {x,z}=bus;sim.step(1/30,{x:-400,z:380,heading:0,speed:0});jump=Math.max(jump,Math.hypot(bus.x-x,bus.z-z));if(bus.speed<.5)stopped++;}
 assert.ok(bus.s<bus.path.end-20,'wrapped to loopTo');assert.ok(jump<.6,`teleported ${jump.toFixed(2)} m`);assert.equal(stopped,0);
 assert.ok(sim.buses.every(b=>busFitsRoad(b,w)));
});
test('no bus appears where the camera looks: a moving one, or one at rest in its bay',async()=>{
 // "a bus spawned out of thin air there" (Daniel at Nørreport, 25 Dec 2026)
 const {BUS_VIEW}=await import('../src/bus-simulation.js');
 const w={roads:{at:()=>true},buildings:{at:()=>false},pavement:{at:()=>false}},bay={x:0,z:-60,heading:0,kind:'city',line:'5',destination:'X'},player={x:0,z:0,heading:0,speed:0};
 const sim=new BusSimulation({paths:[],stationBays:[bay]},w,{cityCount:1});let seen=true;const asked=[];sim.visibilityTest=(p,r)=>{asked.push(r);return seen;};
 sim.buses=[];sim.time=1;sim.supplyAt=0;sim.step(.1,player,[]);
 assert.equal(sim.buses.length,0,'the bay is looked at from 60 m: it stays empty');assert.ok(asked.includes(BUS_VIEW.reach),'asked with a bus\'s reach, not a car\'s');
 seen=false;sim.supplyAt=0;sim.step(.1,player,[]);assert.equal(sim.buses.filter(b=>b.parked).length,1,'the camera has turned away: the bus is there');
 seen=true;sim.supplyAt=0;sim.step(.1,player,[]);assert.equal(sim.buses.filter(b=>b.parked).length,1,'and it stays when looked at again');
 const far=new BusSimulation({paths:[],stationBays:[{...bay,z:-(BUS_VIEW.near+60)}]},w,{cityCount:1});far.visibilityTest=()=>true;far.buses=[];far.time=1;far.supplyAt=0;far.step(.1,player,[]);
 assert.equal(far.buses.length,1,'far off it may come into being in view: nobody sees a bus appear there');
 const start=new BusSimulation({paths:[],stationBays:[bay]},w,{cityCount:1});start.visibilityTest=()=>true;start.reset(player);assert.equal(start.buses.length,1,'at the start of a game the bays are filled wherever the camera looks');
 assert.ok(BUS_VIEW.reach>=7,'a bus is 12 m long: the view test reaches its ends');
 const main=(await import('node:fs')).readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(main,/const trafficInView=\(a,r=4\)=>\{trafficSphere\.radius=r;/);
});

// "you cannot push other busses, I wanted to collide into one and I was stopped" (Daniel, 27 Dec 2026).
// A vehicle's way is (-sin h, -cos h): at heading 0 it goes toward -z. The bus stands at z=20 facing -z, its rear at z=26.
test('a bus hit hard is shoved: it takes a share of the player\'s way, slides to rest and stops at a house; a touch still stops the player',async()=>{
 const {knockBus,BUS_KNOCK:K}=await import('../src/bus-simulation.js');
 const bus=()=>({kind:'city',x:0,z:20,heading:0,speed:3,dwell:2,doorsOpen:true}),car=(o={})=>({x:0,z:28.5,heading:0,speed:12,halfLength:2.36,halfWidth:.98,...o});
 const slow=car({speed:K.speed-.5}),untouched=bus();assert.equal(knockBus(untouched,slow),false,'under '+K.speed+' m/s it is a touch');assert.equal(slow.speed,K.speed-.5);assert.equal(untouched.knocked,undefined);
 // a car into its rear at 43 km/h, in line: the bus goes on ahead with a fifth of the car's way and a half more, the car keeps over half
 const b=bus(),c=car();assert.equal(knockBus(b,c),true);const share=2.36/K.over;
 assert.ok(Math.abs(b.knocked.vz+12*share*K.boost)<1e-9&&Math.abs(b.knocked.vx)<1e-9,'along the car\'s way, toward -z');assert.ok(Math.abs(b.knocked.spin)<1e-9,'a blow in line does not turn it');
 assert.ok(Math.abs(c.speed-12*(1-share)*K.keep)<1e-9&&c.speed>5,'the car is not stopped dead: '+c.speed.toFixed(1)+' m/s left');assert.deepEqual([b.speed,b.dwell,b.doorsOpen],[0,0,false],'no longer a bus at a stop');
 // a bus hits harder than a car
 const b2=bus(),big=car({halfLength:6});knockBus(b2,big);assert.ok(b2.knocked.vz<b.knocked.vz*2&&big.speed<c.speed);
 // a blow from the east side going west (heading pi/2 goes toward -x): the bus goes west; hit at its front (z=15) its front swings west, which
 // is a growing heading (its way (-sin h, -cos h) turns toward -x); hit at its rear the other way
 const front=bus(),back=bus();knockBus(front,car({x:2.4,z:15,heading:Math.PI/2}));knockBus(back,car({x:2.4,z:25,heading:Math.PI/2}));
 assert.ok(front.knocked.vx<-2&&Math.abs(front.knocked.vz)<1e-9);assert.ok(front.knocked.spin>0&&back.knocked.spin<0&&Math.abs(front.knocked.spin+back.knocked.spin)<1e-9);assert.ok(Math.abs(front.knocked.spin)<=K.spinMost);
 const turned=bus();knockBus(turned,car({x:2.4,z:15,heading:Math.PI/2}));const sim=Object.assign(Object.create(BusSimulation.prototype),{world,buses:[]});for(let i=0;i<30;i++)sim.slide(turned,1/60,c);
 const way=[-Math.sin(turned.heading),-Math.cos(turned.heading)];assert.ok(way[0]<-.01&&turned.x<-.5,'its front has swung west and it has gone west: way '+way.map(v=>v.toFixed(2)));
 // blows add up, to a most
 const again=bus();for(let i=0;i<9;i++)knockBus(again,car({halfLength:6,speed:20}));assert.ok(Math.hypot(again.knocked.vx,again.knocked.vz)<=K.most+1e-9);
 // sliding: friction brings it to rest after v2/2a, it stands, and goes once the player is away
 const z0=b.z,v0=Math.abs(b.knocked.vz);let t=0;while(b.knocked.rest===null&&t<10){sim.slide(b,1/60,c);t+=1/60;}
 assert.ok(b.knocked.rest!==null&&t<3,'at rest after '+t.toFixed(1)+' s');assert.ok(Math.abs((z0-b.z)-v0*v0/(2*K.friction))<.25,'slid '+(z0-b.z).toFixed(2)+' m ahead');
 for(let i=0;i<60*(K.stay+1);i++)sim.slide(b,1/60,{x:0,z:30});assert.ok(!b.done,'a wreck stays while the player is near');
 for(let i=0;i<60;i++)sim.slide(b,1/60,{x:0,z:400});assert.equal(b.done,true,'and leaves the street when the player is far');
 // a house in its way stops it dead
 const walled=Object.assign(Object.create(BusSimulation.prototype),{buses:[],world:{roads:{at:()=>true},buildings:{at:(x,z)=>z<12.5}}});t=0;while(b2.knocked.rest===null&&t<10){walled.slide(b2,1/60,big);t+=1/60;}
 assert.ok(b2.z-6>=12.5-.2&&b2.z<19.5,'its front at the wall: '+(b2.z-6).toFixed(2));
 const src=readFileSync(new URL('../src/bus-simulation.js',import.meta.url),'utf8');assert.match(src,/if\(b\.knocked\)\{this\.slide\(b,dt,player,traffic\);continue;\}if\(b\.parked\)continue;/,'a knocked bus is off its route, also one that stood parked');
 assert.match(src,/\{const hit=Math\.abs\(player\.speed\|\|0\);if\(knockBus\(b,player\)\)\{this\.knocks=\(this\.knocks\|\|0\)\+1;this\.knockSpeed=Math\.max\(this\.knockSpeed\|\|0,hit\);continue;\}\}[^\n]*if\(!leavingBody\(player,dt,b\)\)player\.speed=0;/,'tried before the player is stopped, and the speed of the hit is kept for the crash count');
 assert.match(src,/if\(b\.knocked&&b\.knocked\.rest===null&&hypot\(b\.knocked\.vx,b\.knocked\.vz\)>Math\.abs\(player\.speed\|\|0\)\)continue;/,'a bus just shoved and still going away faster is not touched again');
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(main,/const sim=buses\?\.simulation,hit=sim\?\.knockSpeed\|\|0;if\(hit\)\{sim\.knockSpeed=0;if\(started&&driving&&car\.speed!==0\)\{impacts\.damage\(car,hit,'transit'\);/,'the game counts the shove as a crash');
});
// The same hit followed frame by frame at 60 a second, the throttle held (the sandbox showed what the unit pieces did not: after the shove
// the touch rule stopped the player dead and set it 2.6 m aside, and the bus slid on through the cars ahead).
test('after the shove the player is not set aside or stopped dead; a crawl into the rear is set back, not 2.6 m aside; the slide ends at a car in its way',async()=>{
 const {busWayOut,BUS_KNOCK:K}=await import('../src/bus-simulation.js');
 const make=()=>{const sim=Object.assign(Object.create(BusSimulation.prototype),{world,buses:[{kind:'city',x:0,z:20,heading:0,speed:0,parked:true,path:{points:[[0,20],[0,-200]]}}],time:0,supplyAt:1e9,obstacles:[],bodies:[]});return sim;};
 const drive=(sim,player,traffic,frames)=>{let low=99,aside=0,hitAt=-1;const b=sim.buses[0];for(let i=0;i<frames;i++){const dt=1/60;player.speed=Math.min(14,player.speed+3*dt);player.x-=Math.sin(player.heading)*player.speed*dt;player.z-=Math.cos(player.heading)*player.speed*dt;
   for(const o of sim.buses){if(o.knocked)sim.slide(o,dt,player,traffic);}for(const o of sim.buses)if(busOverlaps(o,player)){if(o.knocked&&o.knocked.rest===null&&Math.hypot(o.knocked.vx,o.knocked.vz)>Math.abs(player.speed))continue;const hit=Math.abs(player.speed);if(knock(o,player)){sim.knocks=(sim.knocks||0)+1;if(hitAt<0)hitAt=i;continue;}player.speed=0;const out=busWayOut(o,player);player.x+=Math.cos(out.heading)*out.shift;player.z-=Math.sin(out.heading)*out.shift;}
   if(hitAt>=0&&i<hitAt+20)low=Math.min(low,player.speed);aside=Math.max(aside,Math.abs(player.x));}return {low,aside,hitAt,b};};
 const {knockBus:knock}=await import('../src/bus-simulation.js');
 // a car at 36 km/h into the rear, throttle held, nothing ahead
 {const sim=make(),player={x:0,z:20+6+2.36+3,heading:0,speed:10,halfLength:2.36,halfWidth:.98},r=drive(sim,player,[],240);
  assert.ok(r.hitAt>=0&&sim.knocks>=1,'it hits');assert.ok(r.low>3,'in the third of a second after the hit the car keeps moving: lowest '+r.low.toFixed(1)+' m/s');assert.ok(r.aside<.01,'and is never set aside: '+r.aside.toFixed(2)+' m');
  assert.ok(r.b.z<20-1.5,'the bus was moved ahead: '+(20-r.b.z).toFixed(1)+' m');assert.ok(player.z-r.b.z>=6+2.36-.2,'the car is behind it, not in it');}
 // a bus-sized player moves it further
 {const sim=make(),player={x:0,z:20+6+6+3,heading:0,speed:10,halfLength:6,halfWidth:1.275},r=drive(sim,player,[],240);assert.ok(r.b.z<20-6,'a bus shoves it further: '+(20-r.b.z).toFixed(1)+' m');assert.ok(r.aside<.01&&player.z-r.b.z>=12-.2);}
 // a car stands 4 m ahead of the bus: the slide ends at it
 {const sim=make(),ahead={x:0,z:20-6-4-2.36,heading:0,speed:0,edge:7,halfLength:2.36,halfWidth:.98},player={x:0,z:20+6+6+3,heading:0,speed:12,halfLength:6,halfWidth:1.275},r=drive(sim,player,[ahead],300);
  assert.ok(r.b.z<20-2&&r.b.z-6>=ahead.z+2.36-.05,'the bus stops with its front at the car ahead: front at z '+(r.b.z-6).toFixed(2)+', the car\'s rear at '+(ahead.z+2.36).toFixed(2));}
 // wedged against that car, the bus is a wall to a second ram from behind (no shove, no crash count each frame), and can still be shoved back off it
 {const sim=make(),ahead={x:0,z:20-6-.3-2.36,heading:0,speed:0,edge:7,halfLength:2.36,halfWidth:.98},b=sim.buses[0];assert.equal(knock(b,{x:0,z:28.5,heading:0,speed:12,halfLength:2.36}),true);for(let i=0;i<30;i++)sim.slide(b,1/60,{x:0,z:40},[ahead]);
  assert.ok(b.knocked.wall&&b.knocked.wall[1]<-.99&&b.z>20-.31,'stopped at the car, the way it was going kept');const again={x:0,z:b.z+8.3,heading:0,speed:12,halfLength:2.36};assert.equal(knock(b,again),false);assert.equal(again.speed,12,'left to the touch rule');
  const back={x:0,z:b.z-8.3,heading:Math.PI,speed:12,halfLength:2.36};assert.equal(knock(b,back),true,'from the other end it goes');for(let i=0;i<5;i++)sim.slide(b,1/60,{x:0,z:-40},[ahead]);assert.equal(b.knocked.wall,null);}
 // the way out of a touch
 const b={kind:'city',x:0,z:20,heading:0},rear=busWayOut(b,{x:.2,z:20+6+2.36-.1,heading:0,halfLength:2.36,halfWidth:.98});
 assert.equal(rear.along,true);assert.ok(Math.abs(rear.shift-.15)<1e-9,'a crawl into the rear is set back by its 10 cm in the bus and 5 cm of air, not aside');
 {const p={x:.2,z:20+6+2.36-.1};p.x+=Math.cos(rear.heading)*rear.shift;p.z-=Math.sin(rear.heading)*rear.shift;assert.ok(Math.abs(p.x-.2)<1e-9&&Math.abs(p.z-(20+6+2.36+.05))<1e-9,'straight back along the bus');}
 const beside=busWayOut(b,{x:2.1,z:21,heading:0,halfLength:2.36,halfWidth:.98});assert.equal(beside.along,false);assert.ok(Math.abs(beside.shift-(1.275+.98+.05-2.1))<1e-9&&beside.heading===0,'beside it the old sideways rule holds');
 const front=busWayOut(b,{x:0,z:20-6-2.36+.3,heading:Math.PI,halfLength:2.36,halfWidth:.98});assert.ok(front.along&&front.shift<0,'head-on at its front: set back the other way');
 const src=readFileSync(new URL('../src/bus-simulation.js',import.meta.url),'utf8');assert.match(src,/const out=busWayOut\(b,player\);nudgeOut\(player,out\.heading,out\.shift,this\.world\);/);
 assert.match(src,/this\.inHouse\(to\)\|\|this\.buses\.some\(o=>o!==b&&!o\.done&&busOverlaps\(to,o\)\)\|\|traffic\.some\(o=>o\.edge!==null&&o!==player&&busOverlaps\(to,o\)\)\)\{if\(sp>1e-6\)k\.wall=\[k\.vx\/sp,k\.vz\/sp\];/);
});
