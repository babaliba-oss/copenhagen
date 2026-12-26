import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCity,seeded} from '../scripts/traffic-harness.mjs';
import {Mobility,EXIT_PATIENCE} from '../src/mobility.js';
import {signalGreen} from '../src/lane-model.js';

// The triangle at Dag Hammarskjölds Allé / Øster Farimagsgade (Østerbro): three short one-way links, 30, 17 and 21 m,
// round a traffic island, each ending at a junction of its own (two of them at a signal). With every link full and
// each first car bound for the next link, each waited for room that only its own moving would make: the ring stood
// for good, and so did the streets into it (the survey robot met it; a flow run stuck 60 to 70 cars in four minutes).
const c=loadCity('copenhagen');
function scene(cars,player){
 const m=new Mobility(structuredClone(c.mobility),c.world,{random:seeded(1),cars:cars.length,people:0});
 m.time=10;m.visibilityTest=()=>true; // no spawning (start-up only) and everything in view: nothing is recycled
 const edge=(from,to)=>{const e=m.roads.edges.find(e=>e.from===from&&e.to===to);assert.ok(e,`edge ${from}>${to}`);return e;};
 cars.forEach(([route,s],i)=>{const a=m.cars[i],[first,...rest]=route.map(([f,t])=>edge(f,t));Object.assign(a,{edge:first,s,plan:rest,cruise:8,speed:0});Object.assign(a,m.position(a));});
 return {m,player:{x:player[0],z:player[1],heading:0,speed:0,edge:undefined}};
}
const A=[636,8679],B=[8679,13344],C=[13344,636];
const ring=()=>scene([
 [[A,B,C],24.9],[[A,B,C],18.9],[[A,B,C],12.9],[[A,B,C],6.9],
 [[B,C,A],11.4],[[B,C,A],5.4],
 [[C,A,B],15.7],[[C,A,B],9.7],[[C,A,B],3.7]],[300,-1830]);

test('a ring of short links where every first car waits for room on the next one gets going: one takes another way out',()=>{
 const {m,player}=ring(),from=m.cars.map(a=>({x:a.x,z:a.z})),far=m.cars.map(()=>0);
 for(let t=0;t<75;t+=1/30){m.step(1/30,player);m.cars.forEach((a,i)=>{if(a.edge)far[i]=Math.max(far[i],Math.hypot(a.x-from[i].x,a.z-from[i].z));});}
 for(const [i,d] of far.entries())assert.ok(d>12,`car ${i} moved only ${d.toFixed(1)} m in 75 s (${m.cars[i].hold})`);
 assert.ok(m.rerouted>0,'by another way out');
 assert.ok(EXIT_PATIENCE>=5&&EXIT_PATIENCE<=15,'long enough that a queue moving off at green is waited for, short against the 45 s after which the survey calls a street stuck');
});

test('a full exit that clears in time is waited for: the car keeps its way',()=>{
 // One car at the line of the 21 m link bound for the 30 m one, whose last car stands in the exit and moves off at once.
 const {m,player}=scene([[[C,A,B],15.7],[[A,B,[13344,637]],6.9]],[300,-1830]),a=m.cars[0],way=a.plan[0];
 for(let t=0;t<4;t+=1/30)m.step(1/30,player);
 assert.ok(a.edge===way||a.plan[0]===way,'still bound for the link it chose');
});

test('a car does not drive round a block and back onto its own way while another way leads on',()=>{
 // A square block 0-1-2-3 driven clockwise, with a long street leading away from each corner (300 m and more: no pocket).
 const nodes=[[0,0],[60,0],[60,60],[0,60],[-300,0],[400,0],[60,400],[0,400]],e=(a,b)=>({from:a,to:b,points:[nodes[a],nodes[b]],lane:1.5,signal:-1});
 const world={roads:{at:()=>true},buildings:{at:()=>false}};
 const sim=new Mobility({roads:{nodes,edges:[e(4,0),e(0,1),e(1,2),e(2,3),e(3,0),e(1,5),e(2,6),e(3,7),e(0,4)]},walks:{nodes:[],edges:[]},signals:[]},world,{cars:1,people:0,random:seeded(3)});
 const E=(f,t)=>sim.roads.edges.find(x=>x.from===f&&x.to===t);
 for(let i=0;i<40;i++)assert.equal(sim.pickNext(E(2,3),new Set([0,1,2])),E(3,7),'from the third side it leaves the block, not back to the corner it came by');
 const seenBoth=new Set();for(let i=0;i<60;i++)seenBoth.add(sim.pickNext(E(2,3)));assert.equal(seenBoth.size,2,'with no memory both ways are taken');
 assert.equal(sim.pickNext(E(4,0),new Set([1])),E(0,1),'the only way on is taken though its end was passed before');
 // A car's plan keeps to it: started along the first side, it has left the block by the time it would close the square.
 for(let k=0;k<30;k++){const a=sim.cars[0];Object.assign(a,{edge:E(0,1),s:1,plan:[],cameBy:[],speed:0});const plan=sim.plan(a),route=[a.edge,...plan].map(x=>x.to);
  assert.equal(new Set(route).size,route.length,`the route passes no corner twice: ${route.join(' ')}`);assert.ok(!route.includes(0),'and not its own start');}
});

test('a car turning in a junction is not queued behind a car waiting at another way in',()=>{
 // Seen in a flow run at the same junction (node 636): a car at the end of the 21 m link, turning north, with its nose
 // for a moment at a car standing behind its line on the way in from the north (the lanes lie side by side there), stood
 // in the junction for that car's whole red, and the west way in waited for the junction to clear.
 const {m,player}=scene([[[C,[636,637],[637,8680]],20.5],[[[16870,636],A],9.1]],[300,-1830]),[a,b]=m.cars,way=m.roads.edges.find(e=>e.from===16870&&e.to===636);
 m.time=6.4;assert.equal(signalGreen(way.signal,way.signalGroup,m.time),false,'the way in from the north has just turned red');
 const from={x:a.x,z:a.z};for(let t=0;t<8;t+=1/30)m.step(1/30,player);
 assert.ok(Math.hypot(b.x-m.position({...b,s:9.1}).x,b.z-m.position({...b,s:9.1}).z)<1.5&&b.hold==='signal',`the waiting car still stands at red (${b.hold})`);
 assert.ok(Math.hypot(a.x-from.x,a.z-from.z)>8,`the turning car has gone on: ${Math.hypot(a.x-from.x,a.z-from.z).toFixed(1)} m (${a.hold})`);
});

test('a few lanes with no way on are a pocket: no car is put there and none turns in',async()=>{
 // A block of four 100 m streets and, off its first corner, a stub of three links (12, 15 and 15 m). The lane out of the
 // stub runs through a wall, the lane into it does not: a car could drive in and never leave.
 const {POCKET}=await import('../src/mobility.js');
 const nodes=[[0,0],[100,0],[100,100],[0,100],[0,-12],[0,-27],[0,-42]],both=(a,b)=>[{from:a,to:b,points:[nodes[a],nodes[b]],lane:1.5,signal:-1},{from:b,to:a,points:[nodes[b],nodes[a]],lane:1.5,signal:-1}];
 const make=(wall,seed=2)=>{const world={roads:{at:()=>true},buildings:{at:()=>false},laneWalls:[wall]};
  const sim=new Mobility({roads:{nodes,edges:[...both(0,1),...both(1,2),...both(2,3),...both(3,0),...both(0,4),...both(4,5),...both(5,6)]},walks:{nodes:[],edges:[]},signals:[]},world,{cars:14,people:0,random:seeded(seed)});
  return {sim,E:(f,t)=>sim.roads.edges.find(x=>x.from===f&&x.to===t)};};
 const {sim,E}=make({rings:[[[-4,-6.3],[-.4,-6.3],[-.4,-5.7],[-4,-5.7]]]}),stub=[E(0,4),E(4,5),E(5,4),E(5,6),E(6,5)];
 assert.equal(E(4,0).fits,false,'the lane out runs through the wall');assert.notEqual(E(0,4).fits,false,'the lane in does not');
 assert.equal(sim.trap(E(0,4),3),false,'by the older test the way in is no trap: a car turns at the end of the stub');
 for(const e of stub)assert.equal(sim.pocket(e),true,`${e.from}>${e.to}: 72 m of lanes in reach, under ${POCKET}`);
 for(const [f,t] of [[0,1],[1,0],[3,0],[2,3]])assert.equal(sim.pocket(E(f,t)),false,`${f}>${t}: the block's 800 m of lanes`);
 for(let i=0;i<60;i++){assert.equal(sim.pickNext(E(3,0)),E(0,1),'coming round the block, a car does not turn into the stub');assert.notEqual(sim.pickNext(E(1,0)),E(0,4));}
 assert.equal(sim.pickNext(E(4,5)),E(5,6),'a car inside it still drives on');
 // Far enough from the player for cars to be put out there: none is, and they are on the block.
 const player={x:50,z:150,heading:0,speed:0};sim.visibilityTest=()=>false;for(let i=0;i<60;i++)sim.step(1/20,player);
 const placed=sim.cars.filter(a=>a.edge);assert.ok(placed.length>=6,`cars were put out (${placed.length})`);
 assert.deepEqual(placed.filter(a=>stub.includes(a.edge)).map(a=>a.edge.from+'>'+a.edge.to),[],'none in the stub');
});
