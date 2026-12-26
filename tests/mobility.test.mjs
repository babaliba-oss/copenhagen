import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Mobility,prepareGraph,routePoint,signalGreen,SPAWN_WORK,FIT_WARM,WRECK_IN_THE_WAY,STRAIGHTEN_TURN,STRAIGHTEN_CREEP,STARVED,SQUEEZE,WEDGED,WEDGED_BY_PLAYER,NEAR_PLAYER} from '../src/mobility.js';
import {SpatialIndex} from '../src/geo.js';
import {trafficFootprintsOverlap} from '../src/road-safety.js';
const network=JSON.parse(readFileSync('public/data/mobility.json'));
const city=JSON.parse(gunzipSync(readFileSync('public/data/city.pack')));
const world={buildings:new SpatialIndex(city.buildings),roads:new SpatialIndex(city.roads.filter(r=>!/Koroke/.test(r.kind))),pavement:new SpatialIndex(city.pavement),water:city.water};
function seeded(){let n=75;return ()=>{n=(1664525*n+1013904223)>>>0;return n/4294967296;};}
test('measured route geometry uses the right-hand lane and joins mapped nodes',()=>{
 const graph=prepareGraph(structuredClone(network.roads));assert.ok(graph.edges.length>8000);
 for(const e of graph.edges){assert.ok(e.length>0);assert.ok(Math.hypot(...graph.nodes[e.from].map((x,i)=>x-e.points[0][i]))<.76);assert.ok(Math.hypot(...graph.nodes[e.to].map((x,i)=>x-e.points.at(-1)[i]))<.76);}
 const edge=prepareGraph({nodes:[[0,0],[0,-30]],edges:[{from:0,to:1,points:[[0,0],[0,-30]],lane:1.5}]}).edges[0];
 assert.deepEqual(routePoint(edge,10),{x:1.5,z:-10,heading:-0});
});
test('simulated junction phases never give both crossing directions green',()=>{
 const edges=prepareGraph({nodes:[[0,0],[0,-30],[30,0]],edges:[{from:0,to:1,points:[[0,0],[0,-30]],signal:0},{from:0,to:2,points:[[0,0],[30,0]],signal:0}]}).edges;
 for(let t=0;t<64;t+=.1)assert.ok(!(signalGreen(edges[0],t)&&signalGreen(edges[1],t)));
});
test('cars and pedestrians move on Helsinki routes without entering buildings',()=>{
 const sim=new Mobility(structuredClone(network),world,{random:seeded(),cars:20,people:30}),player={...city.landmarks[0],speed:0};sim.reset(player);
 const before=sim.snapshot();assert.equal(before.cars.length,20);assert.equal(before.people.length,30);
 for(let i=0;i<240;i++)sim.step(1/30,player);
 const after=sim.snapshot();assert.ok(after.cars.some((p,i)=>Math.hypot(p.x-before.cars[i]?.x,p.z-before.cars[i]?.z)>3));assert.ok(after.people.some((p,i)=>Math.hypot(p.x-before.people[i]?.x,p.z-before.people[i]?.z)>1));
 for(const p of [...after.cars,...after.people])assert.equal(world.buildings.at(p.x,p.z),undefined);
 for(const p of after.cars)assert.ok(world.roads.at(p.x,p.z));
});
test('cars, walkers and the edges they use keep one shape while the simulation runs (no fields added mid-game)',()=>{
 const sim=new Mobility(structuredClone(network),world,{random:seeded(),cars:20,people:30}),player={...city.landmarks[0],speed:0};
 const keys=o=>Object.keys(o).join(),agent=keys(sim.cars[0]),road=new Map(sim.roads.edges.map(e=>[e,keys(e)])),walk=new Map(sim.walks.edges.map(e=>[e,keys(e)]));
 const a=sim.people[0];assert.equal(a.x,0);assert.equal(a.offset,undefined);assert.equal(a.edge,null);assert.equal(a.walking,true);assert.ok(Number.isInteger(a.id)); // the shape settling leaves the values as made
 sim.reset(player);for(let i=0;i<240;i++){player.x+=.4;sim.step(1/30,player);}
 for(const b of [...sim.cars,...sim.people])assert.equal(keys(b),agent);
 for(const [e,k] of road)assert.equal(keys(e),k);for(const [e,k] of walk)assert.equal(keys(e),k);
 assert.ok(sim.roads.edges.some(e=>e.fits!==undefined)&&sim.walks.edges.some(e=>e._room!==undefined)); // those fields were worked out meanwhile
});
test('spawning spends at most SPAWN_WORK.trials spots a step, carries the rest over, and fills the streets as fast within a few seconds',()=>{
 const run=limit=>{const saved=SPAWN_WORK.trials;SPAWN_WORK.trials=limit;try{
  const sim=new Mobility(structuredClone(network),world,{random:seeded(),cars:20,people:80}),player={...city.landmarks[0],speed:0};sim.reset(player);
  for(let i=0;i<200;i++)sim.step(1/60,player); // past the first 3 s, when everyone may be placed at once
  const far={x:player.x+900,z:player.z+300,speed:0};sim.visibilityTest=p=>p.x>far.x-300; /* most spots in view: most tried in vain */const spawn=sim.spawn,placed=[];let worst=0,carried=0,tried=0;sim.spawn=function(a,p){const w0=this.spawnWork;spawn.call(this,a,p);tried+=Math.max(0,w0)-Math.max(0,this.spawnWork);if(a.spawnTrials>0)carried++;}; // spots tried
  for(let i=0;i<300;i++){tried=0;sim.step(1/60,far);worst=Math.max(worst,tried);if(i%60===59)placed.push(sim.people.filter(a=>a.edge&&Math.hypot(a.x-far.x,a.z-far.z)<250).length+sim.cars.filter(a=>a.edge).length);}
  return {worst,placed,carried};}finally{SPAWN_WORK.trials=saved;}};
 const free=run(1e9),capped=run(SPAWN_WORK.trials);
 assert.ok(free.worst>SPAWN_WORK.trials,`the jump asks for more than a step's work (${free.worst})`);
 assert.ok(capped.worst<=SPAWN_WORK.trials,`at most ${SPAWN_WORK.trials} spots a step, got ${capped.worst}`);
 assert.ok(capped.carried>0,'some searches went on into the next step');
 assert.ok(capped.placed.at(-1)>=.95*free.placed.at(-1),`as many placed after 5 s: ${capped.placed} vs ${free.placed}`);
});
test('after a jump the lanes\' fit tests are spread over steps (FIT_WARM, SPAWN_WORK.fitSamples) and cars are still placed there',()=>{
 const run=free=>{const saved=[FIT_WARM.samples,SPAWN_WORK.fitSamples];if(free)FIT_WARM.samples=SPAWN_WORK.fitSamples=1e9;try{
  const sim=new Mobility(structuredClone(network),world,{random:seeded(),cars:30,people:0}),player={...city.landmarks[0],speed:0};sim.reset(player);
  for(let i=0;i<200;i++)sim.step(1/60,player);
  const far={x:player.x+1500,z:player.z+500,speed:0},fits=sim.fits;let n=0,worst=0,longest=0;sim.fits=function(e){if(e.fits===undefined){const k=Math.ceil(e.length/2);n+=k;longest=Math.max(longest,k);}return fits.call(this,e);};
  for(let i=0;i<600;i++){n=0;sim.step(1/60,far);worst=Math.max(worst,n);}
  return {worst,longest,placed:sim.cars.filter(a=>a.edge&&Math.hypot(a.x-far.x,a.z-far.z)<500).length};}finally{[FIT_WARM.samples,SPAWN_WORK.fitSamples]=saved;}};
 const free=run(true),capped=run(false);
 assert.ok(free.worst>FIT_WARM.samples+SPAWN_WORK.fitSamples+2*free.longest,`the jump's first step tests ${free.worst} spots`);
 assert.ok(capped.worst<=FIT_WARM.samples+SPAWN_WORK.fitSamples+2*capped.longest,`at most a step's budget (and one edge over each), got ${capped.worst}`);
 assert.ok(capped.placed>=.9*free.placed&&capped.placed>10,`cars placed by the new spot after 10 s: ${capped.placed} vs ${free.placed}`);
});
test('traffic stops for a player ahead and makes solid contact',()=>{
 const graph={nodes:[[0,0],[0,-200]],edges:[{from:0,to:1,points:[[0,0],[0,-200]],length:200,lane:0,signal:-1}]};
 const sim=new Mobility({roads:structuredClone(graph),walks:{nodes:[],edges:[]},signals:[]},{roads:{at:()=>true},buildings:{at:()=>undefined}},{cars:1,people:0});
 Object.assign(sim.cars[0],{edge:sim.roads.edges[0],s:20,x:0,z:-20,heading:0,speed:8});const player={x:0,z:-40,speed:0};
 for(let i=0;i<300;i++)sim.step(1/60,player);
 assert.ok(sim.cars[0].z>-35);assert.ok(sim.cars[0].speed<.5);
 player.z=sim.cars[0].z-3;player.heading=0;player.speed=-12;sim.step(1/60,player);assert.ok(player.speed<0&&player.speed>-6,`reversing into a car shoves it and costs most of the speed, got ${player.speed}`);assert.ok(sim.cars[0].knocked);assert.ok(sim.collisions>0);
});
test('textured buildings have valid meshes, UVs and aligned cathedral geometry',()=>{
 const index=JSON.parse(readFileSync('public/data/buildings3d-index.json'));assert.ok(index.buildings>5000);
 for(const tile of index.tiles){assert.ok(existsSync('public/data/'+tile.file));for(const p of tile.parts)if(p.texture)assert.ok(existsSync('public/data/'+p.texture));}
 const tile=index.tiles.find(t=>t.parts.some(p=>p.ratu===211)),part=tile.parts.find(p=>p.ratu===211),old=JSON.parse(readFileSync('public/data/roof-index.json')).registry.find(p=>p.ratu===211);
 part.bbox.forEach((v,i)=>assert.ok(Math.abs(v-old.bbox[i])<.01));
 const buffer=gunzipSync(readFileSync('public/data/'+tile.file));assert.equal(buffer.length%20,0);
 let uvVariation=false;for(let i=part.start;i<part.start+part.count;i++){const u=buffer.readFloatLE(i*20+12),v=buffer.readFloatLE(i*20+16);assert.ok(Number.isFinite(u)&&Number.isFinite(v));if(u!==0&&v!==0)uvVariation=true;}assert.ok(uvVariation);
});
test('mobility contact pass permits retreat and prevents an NPC driving into the player',()=>{
 const graph={nodes:[[0,0],[0,-200]],edges:[{from:0,to:1,points:[[0,0],[0,-200]],lane:0,signal:-1}]};
 const sim=new Mobility({roads:graph,walks:{nodes:[],edges:[]},signals:[]},{roads:{at:()=>true},buildings:{at:()=>false}},{cars:1,people:0});
 Object.assign(sim.cars[0],{edge:sim.roads.edges[0],s:20,x:0,z:-20,heading:0,speed:0});
 const player={x:0,z:-15.4,heading:0,speed:-2};sim.step(1/60,player);assert.equal(player.speed,-2,'player can reverse out of bumper overlap');
 Object.assign(sim.cars[0],{s:20,x:0,z:-20,speed:20});Object.assign(player,{z:-25,speed:0});
 sim.step(1/30,player);assert.equal(sim.cars[0].z,-20,'NPC cannot advance into player footprint');
});
test('traffic does not drive into a police unit (externalVehicles): one overtaking towards it in its lane, or one across a junction',()=>{
 const graph={nodes:[[0,0],[0,-200]],edges:[{from:0,to:1,points:[[0,0],[0,-200]],lane:0,signal:-1}]};
 const run=(unit,listed)=>{const sim=new Mobility({roads:structuredClone(graph),walks:{nodes:[],edges:[]},signals:[]},{roads:{at:()=>true},buildings:{at:()=>false}},{cars:1,people:0});
  Object.assign(sim.cars[0],{edge:sim.roads.edges[0],s:20,x:0,z:-20,heading:0,speed:8});const player={x:0,z:-190,speed:0},u={id:'police-0',edge:{},speed:0,...unit};let overlap=0;
  for(let i=0;i<120;i++){sim.externalObstacles=[u];sim.externalVehicles=listed?[u]:[];sim.step(1/30,player);if(trafficFootprintsOverlap(sim.cars[0],u))overlap++;}return overlap;};
 const oncoming={x:1.3,z:-45,heading:Math.PI},across={x:-2.6,z:-45,heading:Math.PI/2};
 assert.ok(run(oncoming,false)>0,'as an oncoming body the car passes through it');
 assert.equal(run(oncoming,true),0,'listed: it stops for it');assert.equal(run(across,true),0,'across its way: never inside it');
});
test('a car held behind a police unit standing in its lane (its officer out on foot) goes round it within a few seconds, but not round one waiting in a queue',()=>{
 // A unit whose officer is out skips the police step and stands where it stopped: the cars behind it queued 40 s and more.
 const graph={nodes:[[0,0],[0,-200]],edges:[{from:0,to:1,points:[[0,0],[0,-200]],lane:0,signal:-1}]};
 const run=queued=>{const sim=new Mobility({roads:structuredClone(graph),walks:{nodes:[],edges:[]},signals:[]},{roads:{at:()=>true},buildings:{at:()=>false}},{cars:2,people:0});
  const [a,b]=sim.cars;Object.assign(a,{edge:sim.roads.edges[0],s:20,x:0,z:-20,heading:0,speed:8});
  if(queued)Object.assign(b,{edge:sim.roads.edges[0],s:52,x:0,z:-52,heading:0,speed:0,cruise:0});else b.edge=null;
  const player={x:30,z:-190,speed:0},u={id:'police-0',edge:sim.roads.edges[0],s:45,x:0,z:-45,heading:0,speed:0,officer:{}};let held=0,overlap=0;
  for(let i=0;i<30*16;i++){sim.externalObstacles=[u];sim.externalVehicles=[u];if(!queued)b.edge=null;sim.step(1/30,player);if(a.speed<.1&&a.holdBy===u)held++;if(trafficFootprintsOverlap(a,u))overlap++;}return {a,held:held/30,overlap};};
 const free=run(false);assert.ok(free.a.z<-52,'past the unit: '+free.a.z.toFixed(1));assert.ok(free.held<4,'held '+free.held.toFixed(1)+' s');assert.equal(free.overlap,0,'never inside it');
 const queue=run(true);assert.ok(queue.a.z>-40,'still behind the unit at the back of a queue: '+queue.a.z.toFixed(1));
});
test('a car held by the player\'s car standing across its lane goes round it where the carriageway is wide enough, and backs off where it is not',()=>{
 // Across a lane the player's car is 4.6 m of obstacle and no shift of 3.4 m cleared it: the first car backed off and
 // stayed for as long as the player stood there, on a carriageway 20 m wide too, and the rest queued behind it (2026-12-25).
 const graph={nodes:[[0,0],[0,-200]],edges:[{from:0,to:1,points:[[0,0],[0,-200]],lane:0,signal:-1}]};
 const run=(heading,width)=>{const sim=new Mobility({roads:structuredClone(graph),walks:{nodes:[],edges:[]},signals:[]},{roads:{at:x=>Math.abs(x)<=width/2},buildings:{at:()=>false}},{cars:2,people:0,random:seeded()});
  const [a,b]=sim.cars;Object.assign(a,{edge:sim.roads.edges[0],s:20,x:0,z:-20,heading:0,speed:8});b.edge=null;
  const player={x:0,z:-45,heading,speed:0};let past=null,overlap=0,back=0;
  for(let i=0;i<30*30;i++){b.edge=null;sim.step(1/30,player);if(past===null&&a.z<-52)past=i/30;if(past===null&&a.hold==='back')back++;if(trafficFootprintsOverlap(a,{...player,halfLength:2.3,halfWidth:.95}))overlap++;}return {past,overlap,back:back/30};};
 const wide=run(Math.PI/2,20);assert.ok(wide.past!==null&&wide.past<20,'past the car across a 20 m carriageway after '+wide.past+' s');assert.equal(wide.overlap,0,'never inside it');assert.equal(wide.back,0);
 const narrow=run(Math.PI/2,5);assert.equal(narrow.past,null,'no room on a 5 m street');assert.ok(narrow.back>10,'it backs off and keeps off: '+narrow.back.toFixed(1)+' s');
 const facing=run(Math.PI,20);assert.ok(facing.past!==null&&facing.past<20,'head-on, as before: '+facing.past+' s');
});
test('a car held behind a police unit at the back of a queue that does not move (a car behind the player\'s car left in the lane) goes round the lot',()=>{
 // The unit stood behind a car stopped for good behind the player's car, out of sight of the player so it sent no officer: the cars behind it waited 45 s.
 const graph={nodes:[[0,0],[0,-200]],edges:[{from:0,to:1,points:[[0,0],[0,-200]],lane:0,signal:-1}]};
 const sim=new Mobility({roads:structuredClone(graph),walks:{nodes:[],edges:[]},signals:[]},{roads:{at:()=>true},buildings:{at:()=>false}},{cars:2,people:0});
 const [a,b]=sim.cars,e=sim.roads.edges[0];Object.assign(a,{edge:e,s:20,x:0,z:-20,heading:0,speed:8});Object.assign(b,{edge:e,s:52,x:0,z:-52,heading:0,speed:0});
 const left={id:'player-car',x:0,z:-58.5,heading:0,speed:0,halfLength:2.36,halfWidth:.98},player={x:30,z:-190,speed:0},u={id:'police-0',edge:e,s:45,x:0,z:-45,heading:0,speed:0,officer:{}};let overlap=0;
 for(let i=0;i<30*20;i++){sim.externalObstacles=[u,left];sim.externalVehicles=[u];sim.step(1/30,player);for(const o of [u,b,left])if(trafficFootprintsOverlap(a,o))overlap++;}
 assert.ok(b.z>-57,'the car ahead still stands behind the left car: '+b.z.toFixed(1));assert.ok(a.z<-62,'past the unit, the car and the left car: '+a.z.toFixed(1));assert.equal(overlap,0,'never inside any of them');
});
test('a car waiting on a police unit stuck in its way, with no room round it, backs off a few metres to let it by',()=>{
 // A unit turning out of a junction across the nose of a car waiting at the box stood 40 s: it may not drive through the car, and nothing else moved.
 const graph={nodes:[[0,0],[0,-200]],edges:[{from:0,to:1,points:[[0,0],[0,-200]],lane:0,signal:-1}]};
 const run=stuck=>{const sim=new Mobility({roads:structuredClone(graph),walks:{nodes:[],edges:[]},signals:[]},{roads:{at:x=>Math.abs(x)<1.2},buildings:{at:()=>false}},{cars:1,people:0}); // a lane with no room to pass
  const [a]=sim.cars,e=sim.roads.edges[0];Object.assign(a,{edge:e,s:40,x:0,z:-40,heading:0,speed:0});
  const player={x:30,z:-190,speed:0},u={id:'police-0',edge:e,s:46,x:0,z:-46,heading:Math.PI,speed:0,stuck};let overlap=0;
  for(let i=0;i<30*6;i++){sim.externalObstacles=[u];sim.externalVehicles=[u];sim.step(1/30,player);if(trafficFootprintsOverlap(a,u))overlap++;}return {z:a.z,overlap};};
 const r=run(5);assert.ok(r.z>-38,'backed off: '+r.z.toFixed(1));assert.equal(r.overlap,0);
 assert.ok(run(0).z<-39,'not for a unit that is only waiting');
});
test('a car stranded at a dead end with no way back stays beside the player but is recycled further away',()=>{
 // Visible stranded cars used to stay forever, so every car behind them queued forever too.
 const graph={nodes:[[0,0],[0,-200]],edges:[{from:0,to:1,points:[[0,0],[0,-200]],lane:0,signal:-1}]};
 const make=()=>new Mobility({roads:graph,walks:{nodes:[],edges:[]},signals:[]},{roads:{at:()=>true},buildings:{at:()=>false}},{cars:1,people:0});
 const close=make(),closeCar=close.cars[0];Object.assign(closeCar,{edge:close.roads.edges[0],s:199.99,x:0,z:-199.99,heading:0,speed:6});close.visibilityTest=()=>true;
 for(let i=0;i<360;i++)close.step(1/60,{x:10,z:-190,heading:0,speed:0});
 assert.equal(closeCar.edge,close.roads.edges[0],'no car vanishes right next to the player');
 const far=make(),farCar=far.cars[0];Object.assign(farCar,{edge:far.roads.edges[0],s:199.99,x:0,z:-199.99,heading:0,speed:6});far.visibilityTest=()=>true;
 for(let i=0;i<60;i++)far.step(1/60,{x:100,z:100,heading:0,speed:0});
 assert.ok(farCar.edge===null||farCar.z>-195,'a distant stranded car is recycled instead of blocking the lane');
});

test('walkers keep their own place on the pavement and a step behind the one ahead, not inside each other',()=>{
 const pave={rings:[[[-6,5],[6,5],[6,-125],[-6,-125]]],kind:'Jalkakäytävä'},none=new SpatialIndex([]);
 const sim=new Mobility({roads:{nodes:[],edges:[]},walks:{nodes:[[0,0],[0,-120]],edges:[{from:0,to:1,points:[[0,0],[0,-120]],lane:0}]},signals:[]},{buildings:none,roads:none,pavement:new SpatialIndex([pave])},{cars:0,people:2});
 const edge=sim.walks.edges[0],[a,b]=sim.people;
 // the same line, a slow walker 3 m ahead of a fast one: they used to merge into one body and split again
 Object.assign(a,{edge,s:10,speed:1.4,cruise:1.45,side:.4});Object.assign(b,{edge,s:13,speed:.9,cruise:.9,side:.45});
 for(const p of [a,b])Object.assign(p,sim.position(p));
 const player={x:30,z:-60,speed:0};let closest=Infinity; // near enough that nobody is recycled, off the pavement
 for(let i=0;i<600;i++){sim.step(1/30,player);closest=Math.min(closest,Math.hypot(a.x-b.x,a.z-b.z));}
 assert.ok(closest>.6,`never closer than a step: ${closest.toFixed(2)} m`);assert.ok(b.s>13+.9*15,'the one ahead walks on at its own pace');
 assert.ok(Math.abs(a.x)>.15&&Math.abs(a.x)<.9,`off the line, to the right of the way it walks: x=${a.x.toFixed(2)}`);
});
test('on a square or a pedestrian street walkers spread over the width, on a pavement they keep to the line',()=>{
 // The pavement polygon is a strip 5 m wide along the footway (as in the city data); the square's paving beyond it is open
 // ground to the simulation. A footway with room (mobility.json walkWide -> edge.wideRoom) lets its walkers out onto it.
 const none=new SpatialIndex([]),world=objects=>({buildings:none,roads:none,pavement:new SpatialIndex([{rings:[[[-2.5,5],[2.5,5],[2.5,-125],[-2.5,-125]]],kind:'Jalkakäytävä'}]),objects});
 const walks=room=>({nodes:[[0,0],[0,-120]],edges:[{from:0,to:1,points:[[0,0],[0,-120]],lane:0,...(room?{wideRoom:room}:{})},{from:1,to:0,points:[[0,-120],[0,0]],lane:0,...(room?{wideRoom:room}:{})}]});
 const place=(sim,id,edge,s)=>{const a=sim.people[id];Object.assign(a,{edge,s,speed:1.2,cruise:1.2,ox:undefined,oz:undefined});return sim.position(a);};
 const sq=new Mobility({roads:{nodes:[],edges:[]},walks:walks(7),signals:[]},world(),{cars:0,people:40}),[out,back]=sq.walks.edges;
 const xs=sq.people.map((a,i)=>place(sq,i,out,60).x),far=xs.filter(x=>x>2.5).length;
 assert.ok(Math.min(...xs)>=.2-1e-9&&Math.max(...xs)<=.9+5.5+1e-9,'from its own side out to 1.5 m short of the room');assert.ok(far>=12,`a good share of the 40 walk beyond the strip: ${far}`);
 assert.ok(place(sq,7,back,60).x<-.2,'the other way they take the other half, each to the right of the way it walks');
 assert.ok(Math.abs(place(sq,7,out,0).x-sq.people[7].side)<1e-9&&Math.abs(place(sq,7,out,119.99).x-sq.people[7].side)<.01,'at the footway\'s ends everyone is back by the line');
 assert.ok(place(sq,7,out,5).x<place(sq,7,out,10).x,'and eases out over the first 10 m');
 // and they walk on out there: the ground beside a wide walk does not hold them as the carriageway would
 const w=sq.people[xs.findIndex(x=>x>4)];Object.assign(w,{edge:out,s:40,speed:1.2,cruise:1.2});Object.assign(w,sq.position(w));const from=w.s;for(let i=0;i<150;i++)sq.step(1/30,{x:40,z:-60,speed:0});assert.ok(w.s>from+4&&w.x>2.5,`walked on, off the strip: ${(w.s-from).toFixed(1)} m, x=${w.x.toFixed(1)}`);
 // an ordinary footway (no room recorded): as before, and open ground there is not walkable
 const pv=new Mobility({roads:{nodes:[],edges:[]},walks:walks(0),signals:[]},world(),{cars:0,people:40});
 assert.ok(pv.people.every((a,i)=>Math.abs(place(pv,i,pv.walks.edges[0],60).x-a.side)<1e-9));assert.equal(pv.walkable(4,-60,pv.walks.edges[0]),false);assert.equal(sq.walkable(4,-60,out),true);
 // a tree where the walker would pass: it keeps nearer the line there (solid street objects, world.objects)
 const tree={x:3.25,z:-60},objects={overlap:p=>Math.hypot(p.x-tree.x,p.z-tree.z)<.7?tree:null},tr=new Mobility({roads:{nodes:[],edges:[]},walks:walks(7),signals:[]},world(objects),{cars:0,people:40});
 const id=xs.findIndex(x=>Math.abs(x-tree.x)<.25);assert.ok(id>=0,'someone would walk through the tree');
 const by=place(tr,id,tr.walks.edges[0],60).x,before=place(tr,id,tr.walks.edges[0],58.6).x;assert.ok(Math.abs(by-tree.x)>.7&&Math.abs(before-tree.x)>.7,`round the tree, and already a step and a half before it: ${before.toFixed(2)}, ${by.toFixed(2)}`);
});
test('a walker at the end of its path turns back in view instead of vanishing',()=>{
 const pave={rings:[[[-6,5],[6,5],[6,-45],[-6,-45]]],kind:'Jalkakäytävä'},none=new SpatialIndex([]);
 const sim=new Mobility({roads:{nodes:[],edges:[]},walks:{nodes:[[0,0],[0,-40]],edges:[{from:0,to:1,points:[[0,0],[0,-40]],lane:0},{from:1,to:0,points:[[0,-40],[0,0]],lane:0}]},signals:[]},{buildings:none,roads:none,pavement:new SpatialIndex([pave])},{cars:0,people:1});
 const a=sim.people[0],edge=sim.walks.edges.find(e=>e.from===0);Object.assign(a,{edge,s:38,speed:1.2,cruise:1.2,side:.4});Object.assign(a,sim.position(a));sim.visibilityTest=()=>true;
 const player={x:20,z:-20,speed:0};let gone=0;for(let i=0;i<300;i++){sim.step(1/30,player);if(!a.edge)gone++;}
 assert.equal(gone,0,'never recycled while seen');assert.ok(a.z>-38,`walked back: z=${a.z.toFixed(1)}`);
});
test('a shoved coach (1760) pulls back into its lane once it has come to rest, instead of standing in the street',()=>{
 const graph={nodes:[[0,0],[0,-200]],edges:[{from:0,to:1,points:[[0,0],[0,-200]],length:200,lane:1.5,signal:-1}]};
 const sim=new Mobility({roads:structuredClone(graph),walks:{nodes:[],edges:[]},signals:[]},{roads:{at:()=>true},pavement:{at:()=>false},buildings:{at:()=>undefined},water:[]},{cars:1,people:0});
 sim.recoverKnocked=3;const a=sim.cars[0];
 Object.assign(a,{edge:sim.roads.edges[0],s:40,x:2.6,z:-40,heading:.25,speed:0,cruise:6,knocked:{vx:0,vz:0,spin:0,rest:0,pushedAt:-9}});
 const player={x:40,z:-100,speed:0};
 for(let i=0;i<60;i++)sim.step(1/30,player);assert.ok(a.knocked,'still shaken for a moment');
 for(let i=0;i<240;i++)sim.step(1/30,player);
 assert.equal(a.knocked,undefined);assert.ok(a.z<-45,`drives on along its lane, z=${a.z.toFixed(1)}`);assert.ok(Math.abs(a.x-1.5)<.3,`back in the lane, x=${a.x.toFixed(2)}`);
});
test('a wreck with traffic held behind it drives on after a while; one in nobody\'s way stays',()=>{
 // Nothing goes round a car the player knocked, and it lay there for as long as the player was near and looking: every
 // car behind it stood too (2026-12-24, the coverage drive: six cars behind two wrecks for a quarter of an hour).
 const graph={nodes:[[0,0],[0,-200]],edges:[{from:0,to:1,points:[[0,0],[0,-200]],length:200,lane:1.5,signal:-1}]};
 const make=cars=>{const sim=new Mobility({roads:structuredClone(graph),walks:{nodes:[],edges:[]},signals:[]},{roads:{at:()=>true},pavement:{at:()=>false},buildings:{at:()=>undefined},water:[]},{cars,people:0});sim.visibilityTest=()=>true;sim.time=10;return sim;};
 const wreck=(sim,a)=>Object.assign(a,{edge:sim.roads.edges[0],s:80,x:1.9,z:-80,heading:.2,speed:0,cruise:6,knocked:{vx:0,vz:0,spin:0,rest:sim.time,pushedAt:-9}});
 const player={x:40,z:-80,heading:0,speed:0},run=(sim,seconds)=>{for(let i=0;i<seconds*30;i++)sim.step(1/30,player);};
 const jam=make(2),[w,b]=jam.cars;wreck(jam,w);Object.assign(b,{edge:jam.roads.edges[0],s:50,speed:6,cruise:6,plan:[]});Object.assign(b,jam.position(b));
 run(jam,12);assert.ok(w.knocked,'it lies there at first');assert.ok(b.speed<.3&&b.z>-80,`the car behind stands behind it (z ${b.z.toFixed(1)}, ${b.hold})`);
 run(jam,WRECK_IN_THE_WAY+10);assert.equal(w.knocked,undefined,'then it pulls back into its lane');assert.ok(w.z<-85||!w.edge,`and drives on (z ${w.z.toFixed(1)})`);assert.ok(b.z<-62||!b.edge,`and so does the car behind it (z ${b.z.toFixed(1)})`);
 const alone=make(1),[v]=alone.cars;wreck(alone,v);run(alone,WRECK_IN_THE_WAY+25);assert.ok(v.knocked&&Math.abs(v.z+80)<.5,'a wreck in nobody\'s way stays where it is');
});
test('a wreck across its lane is turned back into it, and cars go round one that cannot be',async()=>{
 // A wreck lying across its lane, or over 4 m off it, cannot pull in as it lies (rejoinLane) and stayed; so did every car
 // behind it (2026-12-24: four of the five jams the coverage drive noted that evening had a wreck in them). It is now
 // turned and edged back by hand (straighten), without a jump; where something stands in its way, the cars behind go round.
 const {boxesOverlap,carBox}=await import('../src/lane-model.js');
 const run=(width,seconds,player={x:40,z:-80,heading:0,speed:0})=>{ // the player near, looking, not in the way
  const graph={nodes:[[0,0],[0,-200]],edges:[{from:0,to:1,points:[[0,0],[0,-200]],length:200,lane:1.6,signal:-1}]};
  const m=new Mobility({roads:graph,walks:{nodes:[],edges:[]},signals:[]},{roads:{at:x=>x>width[0]&&x<width[1]},buildings:{at:()=>undefined},water:[]},{cars:2,people:0});
  m.time=10;m.visibilityTest=()=>true;m.spawn=a=>{a.edge=null;};
  const [w,b]=m.cars;Object.assign(w,{edge:m.roads.edges[0],s:80,x:1.9,z:-80,heading:1.5,speed:0,cruise:6,plan:[],knocked:{vx:0,vz:0,spin:0,rest:m.time,pushedAt:-9}}); // across the lane
  Object.assign(b,{edge:m.roads.edges[0],s:50,plan:[],cruise:6,speed:4});Object.assign(b,m.position(b));
  let touched=false,jump=0,slide=0,was=[w.x,w.z,w.heading];
  for(let t=0;t<seconds;t+=1/30){m.step(1/30,player);touched||=!!b.edge&&!!w.edge&&boxesOverlap(carBox(b),carBox(w));
   if(w.knocked){jump=Math.max(jump,Math.abs(Math.atan2(Math.sin(w.heading-was[2]),Math.cos(w.heading-was[2]))));slide=Math.max(slide,Math.hypot(w.x-was[0],w.z-was[1]));}was=[w.x,w.z,w.heading];}
  return {w,b,touched,jump,slide};};
 const early=run([-6,6],WRECK_IN_THE_WAY-2);assert.ok(early.w.knocked&&early.w.heading===1.5&&early.b.speed<.3&&early.b.z>-78,`it lies there first, the car behind waits (z ${early.b.z.toFixed(1)})`);
 // a one-lane street: no room to go round. The wreck is turned back into its lane and drives on, the car behind after it.
 const narrow=run([-1,4.6],60);assert.equal(narrow.w.knocked,undefined,'it has pulled back into its lane');assert.ok(!narrow.w.edge||narrow.w.z<-85,`and driven on (z ${narrow.w.z.toFixed(1)})`);assert.ok(!narrow.b.edge||narrow.b.z<-62,`and so has the car behind it (z ${narrow.b.z.toFixed(1)})`);
 assert.ok(!narrow.touched,'without the two touching');assert.ok(narrow.jump<=STRAIGHTEN_TURN/30+1e-6&&narrow.jump>0,`turned a little each step, no jump (${narrow.jump.toFixed(3)} rad at most)`);assert.ok(narrow.slide<=STRAIGHTEN_CREEP/30+1e-6,`and no slide (${narrow.slide.toFixed(3)} m)`);
 // the player's car stands against it: it cannot turn, so it stays, and the car behind goes round it where the street is wide enough
 const beside=run([-6,6],60,{x:4.6,z:-82.5,heading:0,speed:0});assert.ok(beside.w.knocked&&Math.abs(beside.w.z+80)<.5&&beside.w.heading===1.5,'with the player\'s car against it the wreck stays as it lies');
 assert.ok(!beside.b.edge||beside.b.z<-88,`the car behind has gone round it (z ${beside.b.z.toFixed(1)}, ${beside.b.hold})`);assert.ok(!beside.touched,'without touching it');
});
test('cars behind a player who stands in their lane go round after a while where the street leaves room',async()=>{
 // Behind the player the same way a car waited as behind one at a red light, for good, and every car behind it too.
 const {boxesOverlap,carBox}=await import('../src/lane-model.js');
 const run=(width,seconds)=>{
  const graph={nodes:[[0,0],[0,-200]],edges:[{from:0,to:1,points:[[0,0],[0,-200]],length:200,lane:1.6,signal:-1},{from:1,to:0,points:[[0,-200],[0,0]],length:200,lane:1.6,signal:-1}]};
  const m=new Mobility({roads:graph,walks:{nodes:[],edges:[]},signals:[]},{roads:{at:x=>x>width[0]&&x<width[1]},buildings:{at:()=>undefined},water:[]},{cars:2,people:0});
  m.time=10;m.visibilityTest=()=>true;m.spawn=a=>{a.edge=null;};
  const [a,b]=m.cars,put=(c,s)=>{Object.assign(c,{edge:m.roads.edges[0],s,plan:[],cruise:6,speed:4});Object.assign(c,m.position(c));};put(a,30);put(b,20);
  const player={x:1.6,z:-60,heading:0,speed:0};let touched=false; // in their lane, facing their way, standing
  for(let t=0;t<seconds;t+=1/30){m.step(1/30,player);touched||=boxesOverlap(carBox(a),carBox(player))||boxesOverlap(carBox(b),carBox(a));}
  return {a,b,touched};};
 {const {a,b,touched}=run([-6,6],15);assert.ok(a.z>-58&&a.speed<.3&&b.z>a.z,`for a red light's length they wait behind (z ${a.z.toFixed(0)}, ${b.z.toFixed(0)})`);assert.ok(!touched);}
 {const {a,b,touched}=run([-6,6],75);assert.ok(a.z<-70&&b.z<-70,`then both go round by the other lane (z ${a.z.toFixed(0)}, ${b.z.toFixed(0)})`);assert.ok(!touched,'without touching');}
 {const {a,b,touched}=run([.3,2.9],75);assert.ok(a.z>-58&&b.z>a.z,`on a street of one lane's width they go on waiting (z ${a.z.toFixed(0)}, ${b.z.toFixed(0)})`);assert.ok(!touched);}
});
test('coaches held by the player standing in their way go round it where the street leaves room, or back off, instead of waiting for good',async()=>{
 // Seen in 1760 (and today): the player stopped head-on in a coach's lane, or across it, held it and the one queued behind
 // it for 70 s and more, and the player pressed between them could move neither way until R.
 const {boxesOverlap,carBox}=await import('../src/lane-model.js');
 const run=(width,heading,seconds=40)=>{
  const graph={nodes:[[0,0],[0,-200]],edges:[{from:0,to:1,points:[[0,0],[0,-200]],length:200,lane:1.6,signal:-1},{from:1,to:0,points:[[0,-200],[0,0]],length:200,lane:1.6,signal:-1}]};
  const m=new Mobility({roads:graph,walks:{nodes:[],edges:[]},signals:[]},{roads:{at:x=>Math.abs(x)<width},buildings:{at:()=>undefined},water:[]},{cars:2,people:0});
  m.time=10;m.visibilityTest=()=>true;m.spawn=a=>{a.edge=null;}; // nothing respawns: a recycled coach would just vanish
  const [a,b]=m.cars,put=(c,s)=>{Object.assign(c,{edge:m.roads.edges[0],s,plan:[],cruise:6,speed:4,halfLength:3.4,halfWidth:.95});Object.assign(c,m.position(c));};put(a,30);put(b,20);
  const player={x:1.6,z:-60,heading,speed:0,halfLength:3.4,halfWidth:.95};let held=0,touched=false;
  for(let t=0;t<seconds;t+=1/30){m.step(1/30,player);if(Math.abs(a.speed)<.3&&Math.hypot(a.x-player.x,a.z-player.z)<10)held+=1/30;touched||=boxesOverlap(carBox(a),carBox(player))||boxesOverlap(carBox(b),carBox(a));}
  return {a,b,held,touched,player};};
 {const {a,b,held,touched}=run(6,Math.PI); // head-on in its lane on a two-lane street: round it by the other lane, then back to its own
  assert.ok(held<8,`held ${held.toFixed(1)} s`);assert.ok(a.z<-100&&b.z<-75,`both went on past (z ${a.z.toFixed(0)}, ${b.z.toFixed(0)})`);assert.ok(Math.abs(a.x-1.6)<.3,'back in its lane');assert.ok(!touched);}
 {const {a,b,touched,player}=run(2.9,Math.PI/2); // across a narrow street: no way round; the two back off and leave the player room
  assert.ok(player.z-a.z<-(3.4+3.4+3),`a gap of ${(a.z-player.z-6.8).toFixed(1)} m in front of the player`);assert.ok(b.z-a.z>6.8&&!touched,'the one behind backed off first');}
 {const {a,player}=run(6,0,20); // the player stopped the same way (at a red light, say): the coach behind waits its turn (for 25 s: the test above)
  assert.ok(a.z>player.z+6&&!a.around&&a.hold==='follow','still queued behind the player');}
});

test('going round the player: on a bend the car goes on once it is across, and it waits for a car coming the other way',async()=>{
 const {boxesOverlap,carBox}=await import('../src/lane-model.js');
 // 1. A left bend, the player head-on in the lane 6 m past it. The car stopped before the bend moves 2.8 m to the left and
 // then has the player 0.3 m off its own axis (the lane turns left too): "sideways first, on once clear" measured the gap
 // across the car's heading, never found it, and the car stood the 12 s out, eased back and began again. The survey robot,
 // standing at (-1737,-29) on 26 Dec, had the car behind it stand in the junction's mouth like that and three streets queue.
 {const pts=[[0,0],[0,-30],[-30,-82]],len=30+Math.hypot(30,52),graph={nodes:[[0,0],[-30,-82]],edges:[{from:0,to:1,points:pts,length:len,lane:1.6,signal:-1},{from:1,to:0,points:pts.slice().reverse(),length:len,lane:1.6,signal:-1}]};
  const m=new Mobility({roads:graph,walks:{nodes:[],edges:[]},signals:[]},{roads:{at:()=>true},buildings:{at:()=>undefined},water:[]},{cars:1,people:0});
  m.time=10;m.visibilityTest=()=>true;m.spawn=a=>{a.edge=null;};const [a]=m.cars,there=m.roads.edges[0];Object.assign(a,{edge:there,s:5,plan:[],cruise:6,speed:4});Object.assign(a,m.position(a));
  const player={x:-.5*6+1.6*.866,z:-30-.866*6-1.6*.5,heading:Math.PI/6+Math.PI,speed:0};let sideways=0,stood=0,went=null,touched=false;
  for(let t=0;t<30;t+=1/30){m.step(1/30,player);if(a.edge!==there)break;if(a.hold==='round')sideways+=1/30;if(Math.abs(a.speed)<.3)stood+=1/30;if(a.around)went=a.around.k;touched||=boxesOverlap(carBox(a),carBox(player));}
  assert.ok(went<0,'round it on the left');assert.ok(sideways<4,`held moving across for ${sideways.toFixed(1)} s`);assert.ok(stood<12,`stood ${stood.toFixed(1)} s in all (6 s before it pulls out)`);
  assert.ok(a.edge!==there||a.s>45,'past the player and on');assert.ok(!touched);}
 // 2. A straight street with room on the left only, the player head-on in the lane, and a car coming the other way that
 // reaches the spot as the first is about to pull out. It pulled out regardless, the two met nose to nose (bodies in one
 // another), and the oncoming car stood until the pass was given up. Now it looks ROUND_AHEAD down the other lane and waits.
 const run=start=>{const graph={nodes:[[0,0],[0,-200]],edges:[{from:0,to:1,points:[[0,0],[0,-200]],length:200,lane:1.6,signal:-1},{from:1,to:0,points:[[0,-200],[0,0]],length:200,lane:1.6,signal:-1}]};
  const m=new Mobility({roads:graph,walks:{nodes:[],edges:[]},signals:[]},{roads:{at:x=>Math.abs(x)<3.9},buildings:{at:()=>undefined},water:[]},{cars:2,people:0});
  m.time=10;m.visibilityTest=()=>true;m.spawn=a=>{a.edge=null;};const [a,c]=m.cars,there=m.roads.edges[0],back=m.roads.edges[1];Object.assign(a,{edge:there,s:30,plan:[],cruise:6,speed:4});Object.assign(a,m.position(a));Object.assign(c,{edge:back,s:start,plan:[],cruise:6,speed:6});Object.assign(c,m.position(c));
  const player={x:1.6,z:-60,heading:Math.PI,speed:0},r={stood:0,touched:false,near:99,out:null,other:null,past:null};
  for(let t=0;t<45;t+=1/30){m.step(1/30,player);const coming=c.edge===back;if(coming&&Math.abs(c.speed)<.3)r.stood+=1/30;if(a.edge&&coming){r.touched||=boxesOverlap(carBox(a),carBox(c));r.near=Math.min(r.near,Math.hypot(a.x-c.x,a.z-c.z));}
   if(a.around&&r.out===null){r.out=t;r.other=coming?c.z:null;r.k=a.around.k;}if(r.past===null&&a.edge===there&&a.z<-70)r.past=t;}
  return r;};
 for(const start of [34,48]){const r=run(start);assert.ok(r.k<0,'the left is the only way round');assert.ok(r.other===null||r.other>-56,`it pulled out once the other car was by (at z ${r.other?.toFixed(0)}), not at ${start}`);
  assert.ok(r.stood<.5,`the oncoming car stood ${r.stood.toFixed(1)} s`);assert.ok(!r.touched&&r.near>2.8,`never nearer than ${r.near.toFixed(1)} m`);assert.ok(r.past!==null&&r.past<32,`and was past the player after ${r.past?.toFixed(0)} s`);}
 {const r=run(0);assert.ok(r.out<13&&r.other<-110,'a car far down the street is no reason to wait');assert.ok(r.stood<.5&&!r.touched&&r.past<21);} // 70 m off: past and back in lane before it arrives
});

test('behind the player standing at a junction\'s mouth a car takes another way out when its own turn leaves no room',()=>{
 // The player's car 1.5 m before the junction, in the lane. The car behind means to turn right: the way round the player and
 // on into the turn crosses the player's nose, so there was no room, and it stood for as long as the player did with the
 // street queued behind it (the robot's jams at (-1284,856) and (-1660,800): 15 and 12 cars standing over 20 s in two runs).
 // Straight on there is room: it takes that way instead. With no other way out it stands as before.
 const run=straightOn=>{const nodes=[[0,0],[0,-60],[40,-60],[0,-120]],two=(f,t)=>[{from:f,to:t,points:[nodes[f],nodes[t]],length:Math.hypot(nodes[t][0]-nodes[f][0],nodes[t][1]-nodes[f][1]),lane:1.6,signal:-1},{from:t,to:f,points:[nodes[t],nodes[f]],length:Math.hypot(nodes[t][0]-nodes[f][0],nodes[t][1]-nodes[f][1]),lane:1.6,signal:-1}];
  const graph={nodes:straightOn?nodes:nodes.slice(0,3),edges:[...two(0,1),...two(1,2),...(straightOn?two(1,3):[])]};
  const m=new Mobility({roads:graph,walks:{nodes:[],edges:[]},signals:[]},{roads:{at:()=>true},buildings:{at:()=>undefined},water:[]},{cars:1,people:0});
  m.time=10;m.visibilityTest=()=>true;m.spawn=a=>{a.edge=null;};const [a]=m.cars,E=m.roads.edges,up=E.find(e=>e.from===0&&e.to===1),right=E.find(e=>e.from===1&&e.to===2),on=E.find(e=>e.from===1&&e.to===3);
  Object.assign(a,{edge:up,s:25,plan:[right],cruise:6,speed:4});Object.assign(a,m.position(a));
  const player={x:1.6,z:-58.5,heading:0,speed:0};let went=null,touched=false;
  let via=null;for(let t=0;t<50&&!via;t+=1/30){m.step(1/30,player);if(!a.edge)break;if(a.around&&went===null)went={t,k:a.around.k,next:m.plan(a)[0]};touched||=a.edge===up&&Math.abs(a.x-player.x)<1.9&&Math.abs(a.z-player.z)<4.6;if(a.edge!==up)via=a.edge;}
  return {a,up,right,on,went,touched,via};};
 {const {on,went,touched,via}=run(true);assert.ok(went,'it went round');assert.ok(went.t>24&&went.t<36,`after waiting its turn (${went.t.toFixed(0)} s)`);assert.ok(went.k<0,'on the left');assert.equal(went.next,on,'by the way straight on');
  assert.equal(via,on,'and drove on that way');assert.ok(!touched);}
 {const {a,up,went,via}=run(false);assert.equal(went,null,'no other way out: no room');assert.equal(via,null);assert.equal(a.edge,up);assert.ok(Math.abs(a.speed)<.1&&a.s<56,'still behind the player');}
});

test('a jam near the player does not stay for good: a starved car squeezes through, a wedged one is taken off the street',()=>{
 const sim=new Mobility(structuredClone(network),world,{random:seeded(),cars:120,people:0}),player={...city.landmarks[0],speed:0,heading:0};
 sim.reset(player);for(let i=0;i<300;i++)sim.step(1/30,player);
 // the three cars nearest one another, and the player standing 25 m from them
 const on=sim.cars.filter(c=>c.edge);let best=null;for(const p of on){const d=on.filter(q=>q!==p).map(q=>[Math.hypot(q.x-p.x,q.z-p.z),q]).sort((u,v)=>u[0]-v[0]);if(!best||d[1][0]<best[0])best=[d[1][0],p,d[0][1],d[1][1]];}
 assert.ok(best[0]<30,'three cars within '+best[0].toFixed(0)+' m of each other');const [,a,b,c]=best;Object.assign(player,{x:a.x+18,z:a.z+18});
 // wedged: the predicate
 const set=(car,o)=>Object.assign(car,{waiting:0,hold:null,holdBy:null,squeezeUntil:0},o);
 assert.equal(sim.wedged(set(a,{waiting:WEDGED+1,hold:'contact',holdBy:b}),player),true,'two minutes in the box in contact with another car');
 assert.equal(sim.wedged(set(a,{waiting:WEDGED+1,hold:'follow',holdBy:b}),player),false,'queued behind another car: that one first');
 assert.equal(sim.wedged(set(a,{waiting:WEDGED-1,hold:'give way',holdBy:b}),player),false);
 assert.equal(sim.wedged(set(a,{waiting:WEDGED_BY_PLAYER+1,hold:'contact',holdBy:player}),player),true,'held by the player\'s standing car for half a minute');
 assert.equal(sim.wedged(set(a,{waiting:WEDGED_BY_PLAYER+1,hold:'contact',holdBy:player}),{...player,speed:5}),false,'the player is driving');
 assert.equal(sim.wedged(set(a,{waiting:WEDGED+100,hold:'follow',holdBy:player}),player),false,'waiting its turn behind the player: as before');
 assert.equal(sim.wedged(set(a,{waiting:WEDGED+1,hold:'contact',holdBy:b}),{...player,x:player.x+500}),false,'far from the player the stalled rule applies');
 // ...and what happens: a wedged car is somewhere else after the next step, with its count at nought
 {const was=[a.x,a.z];set(a,{waiting:WEDGED+1,hold:'contact',holdBy:b});sim.step(1/30,player);assert.ok(a.waiting<1&&(!a.edge||Math.hypot(a.x-was[0],a.z-was[1])>1),'taken off the street where it stood');}
 // starved: after STARVED s held by a give-way it goes through what is in its way, for SQUEEZE s, one car at a time
 set(b,{waiting:STARVED+1,hold:'give way',holdBy:c});set(c,{waiting:STARVED+1,hold:'contact',holdBy:b});sim._squeezeNext=0;assert.equal(sim.squeezing(b),false);assert.equal(sim.passes(b,c),false);
 const t0=sim.time;sim.step(1/30,player);const first=[b,c].filter(x=>sim.squeezing(x));assert.equal(first.length,1,'one of the two starved cars squeezes, the other waits its turn');const [q]=first,other=q===b?c:b;
 assert.equal(sim.passes(q,other),true,'it is not stopped by the other car');assert.ok(q.squeezeUntil>t0+SQUEEZE-.1&&q.squeezeUntil<=t0+SQUEEZE+.1);
 q.squeezeUntil=sim.time-.01;assert.equal(sim.squeezing(q),false,'and after SQUEEZE s it is a car like any other');
 const src=readFileSync('src/mobility.js','utf8');assert.match(src,/this\.squeezing\(a\)&&this\.zoneWhy==='give way'/,'squeezing ignores the box\'s occupants, not a red light, a tram or a full exit');
 assert.match(src,/a\.hold==='give way'\|\|a\.hold==='contact'\)&&a\.holdBy!==player/,'never through the player');
});
