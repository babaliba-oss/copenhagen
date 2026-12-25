import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareGraph} from '../src/mobility.js';
import {CityCyclists,PASS,STOP} from '../src/copenhagen/city-cyclists.js';
import {CAR_HALF_LENGTH} from '../src/lane-model.js';

// A square block of two-way streets, 100 m a side: every route runs out at a junction sooner or later.
const nodes=[[0,0],[100,0],[100,100],[0,100]],edges=[];
for(let i=0;i<4;i++){const j=(i+1)%4;edges.push({from:i,to:j,points:[nodes[i],nodes[j]],lane:1.7},{from:j,to:i,points:[nodes[j],nodes[i]],lane:1.7});}
const open={at:()=>null},road={at:()=>({})},world={buildings:open,roads:road,pavement:road};
test('a cyclist in sight rides on through the junction at the end of its route instead of vanishing',()=>{
 let seed=3;const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const sim=new CityCyclists(prepareGraph({nodes,edges}),world,6,random),player={x:50,z:-150,heading:Math.PI};
 sim.visibilityTest=r=>Math.hypot(r.x-50,r.z-50)<200; // the whole block is in view
 for(const r of sim.riders)sim.spawn(r,{x:2000,z:2000}); // spawned while the player was elsewhere
 let jumps=0;
 for(let i=0;i<30*240;i++){const before=sim.riders.map(r=>[r.x,r.z]);sim.step(1/30,player);sim.riders.forEach((r,k)=>{if(before[k][0]<1e5&&Math.hypot(r.x-before[k][0],r.z-before[k][1])>12)jumps++; /* a 90° corner with the 5.6 m kerb offset steps ~8 m */});}
 assert.equal(jumps,0);
 assert.ok(sim.riders.every(r=>r.route&&r.route.length<=12),'routes are trimmed as they grow');
});
test('a rider rides on over a stub of a street inside a junction, it does not stand at the end of its own for good',()=>{
 // a street, a 1.6 m stub between two nodes of the junction, the street beyond: the stub is the only way on
 const n=[[0,0],[100,0],[101.6,0],[200,0]],e=[[0,1],[1,2],[2,3]].map(([a,b])=>({from:a,to:b,points:[n[a],n[b]],lane:1.7}));
 const sim=new CityCyclists(prepareGraph({nodes:n,edges:e}),world,2,()=>.5),player={x:100,z:-40,heading:Math.PI};sim.visibilityTest=()=>true;
 const G=sim.roads.edges;sim.riders.forEach((r,k)=>{Object.assign(r,{route:[G[0]],leg:0,s:60-k*12,speed:r.cruise,link:null,wait:0,x:60-k*12,z:0});});
 for(let i=0;i<30*40;i++)sim.step(1/30,player);
 for(const r of sim.riders)assert.ok(r.x>150,`the rider is on the street beyond the junction (x ${r.x.toFixed(1)}, it stood at 100)`);
});
test('out of sight, a finished rider is re-spawned',()=>{
 const sim=new CityCyclists(prepareGraph({nodes,edges}),world,1,()=>.5),player={x:50,z:-150,heading:Math.PI};
 sim.visibilityTest=()=>false;assert.ok(sim.spawn(sim.riders[0],{x:50,z:-60}));const r=sim.riders[0];r.route=[r.route[0]];r.s=r.route[0].length-.01;r.x=r.z=50;
 sim.step(.1,player);assert.equal(r.route,null);
});
// A raised deck (Cykelslangen) between two street corners: a cycle-only link along the footways and the deck, never in the car graph.
test('riders cross a raised deck at its height by a cycle-only link the cars do not have',()=>{
 const nodes=[[0,0],[200,0],[200,-100],[0,-100]],edges=[];for(const [i,j] of [[0,3],[3,2],[2,1]])edges.push({from:i,to:j,points:[nodes[i],nodes[j]],lane:1.7},{from:j,to:i,points:[nodes[j],nodes[i]],lane:1.7});
 const roads=prepareGraph({nodes,edges}),heightAt=x=>Math.max(0,Math.min(5,(x-20)*.085,(180-x)*.085));
 const deck={rings:[[[20,-2.5],[180,-2.5],[180,2.5],[20,2.5]]],bbox:[20,-2.5,180,2.5],centre:Array.from({length:81},(_,i)=>[20+i*2,0]),heightAt};
 const wn=[[18,0],[4,0],[182,0],[196,0]],we=[];for(const [i,j] of [[0,1],[2,3],[0,2]])we.push({from:i,to:j,points:[wn[i],wn[j]]},{from:j,to:i,points:[wn[j],wn[i]]});
 let seed=11;const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const sim=new CityCyclists(roads,world,8,random,{walks:prepareGraph({nodes:wn,edges:we}),decks:[deck]}),player={x:100,z:-400,heading:0};
 assert.equal(sim.linkList.length,2);assert.equal(roads.edges.length,6);assert.ok(roads.outgoing.flat().every(e=>!e.cycleOnly),'no car can take it');
 sim.visibilityTest=()=>true;let crossed=0,on=0,err=0;const seen=new Map();
 for(let i=0;i<30*600;i++){sim.step(1/30,player);for(const r of sim.riders){const e=r.route?.[r.leg];if(!e?.cycleOnly){assert.equal(r.deckY,null);continue;}
  if(r.s<e.deckFrom+2)seen.set(r.id,e);if(r.s>e.deckTo-1&&seen.get(r.id)===e){crossed++;seen.delete(r.id);}
  if(r.s>e.deckFrom+1&&r.s<e.deckTo-1){on++;err=Math.max(err,Math.abs(r.deckY-heightAt(r.x)));assert.ok(Math.abs(r.z)<2.5,'on the deck');}}}
 assert.ok(crossed>=3,`crossed ${crossed}`);assert.ok(on>100);assert.ok(err<.06,`height error ${err}`);
});

// From one street's line to the next a rider rides a curve. They jumped from the one line to the other at every junction:
// more than a metre every 16 seconds of riding in today's map, 17 m at the worst (a track 11 m out to a kerb line 3 m out).
test('a rider turning at a junction rides a curve onto the next street\'s line, it does not jump there',()=>{
 let seed=5;const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const g=prepareGraph({nodes,edges:edges.map(e=>({...e}))});g.edges.forEach((e,i)=>{e.bikeLine=i%4<2?110:null;e.bikeKerb=i%4<2?null:30;}); // a track 11 m out on two sides of the block, a kerb line 3 m out on the others
 const sim=new CityCyclists(g,world,6,random),player={x:50,z:-150,heading:Math.PI};sim.visibilityTest=()=>true;
 for(const r of sim.riders)sim.spawn(r,{x:2000,z:2000});
 let worst=0,turn=0,curves=0,steps=0;const last=new Map();
 for(let i=0;i<6000;i++){sim.step(1/30,player);for(const r of sim.riders){if(!r.route)continue;const p=last.get(r.id);if(p&&p.route===r.route){worst=Math.max(worst,Math.hypot(r.x-p.x,r.z-p.z));let d=Math.abs(r.heading-p.h)%(2*Math.PI);if(d>Math.PI)d=2*Math.PI-d;turn=Math.max(turn,d);steps++;}if(r.link)curves++;last.set(r.id,{x:r.x,z:r.z,h:r.heading,route:r.route});}}
 assert.ok(steps>20000&&curves>500,`riders rode and took curves: ${steps} steps, ${curves} on a curve`);
 assert.ok(worst<.35,`never more than a rider's own step at a time: ${worst.toFixed(2)} m in 1/30 s`);assert.ok(turn<.5,`and no snap of the heading: ${turn.toFixed(2)} rad in a step`);
});
test('riders do not turn left across a junction where there is another way on',()=>{
 // a crossroads: from the south, the ways on are left (west), straight (north) and right (east)
 const N=[[0,0],[0,100],[0,-100],[-100,0],[100,0]],E=[[1,0],[0,2],[0,3],[0,4]].flatMap(([a,b])=>[{from:a,to:b,points:[N[a],N[b]],lane:1.7},{from:b,to:a,points:[N[b],N[a]],lane:1.7}]);
 const g=prepareGraph({nodes:N,edges:E}),sim=new CityCyclists(g,world,1,()=>.5),inn=g.edges.find(e=>e.from===1&&e.to===0),out=g.edges.filter(e=>e.from===0&&e.to!==1);
 const kept=sim.keepRight(inn,out).map(e=>e.to).sort();assert.deepEqual(kept,[2,4],'straight on (north, node 2) and right (east, node 4); not left (west, node 3)');
 assert.deepEqual(sim.keepRight(inn,out.filter(e=>e.to===3)).map(e=>e.to),[3],'left is taken when it is the only way on');
});
test('a rider waits for a car across its way, for a while, and rides by a car beside it',()=>{
 const g=prepareGraph({nodes:[[0,0],[0,-300]],edges:[{from:0,to:1,points:[[0,0],[0,-300]],lane:1.7,bikeKerb:40}]}),cars=[];
 const sim=new CityCyclists(g,world,1,()=>.5,{cars:()=>cars}),r=sim.riders[0],player={x:60,z:-100,heading:0};sim.visibilityTest=()=>true;
 const ride=(s,n)=>{Object.assign(r,{route:[g.edges[0]],leg:0,s,speed:r.cruise,link:null,wait:0,x:4,z:-s});let v=Infinity;for(let i=0;i<n;i++){sim.step(1/30,player);v=Math.min(v,r.speed);}return v;};
 assert.ok(ride(50,60)>r.cruise-.01,'nothing in the way');
 cars.push({x:4,z:-58,heading:Math.PI/2,edge:{},halfLength:2.2,halfWidth:1}); // a car across the line 8 m ahead (it came out of a side street)
 assert.equal(ride(50,90),0,'stops short of it');assert.ok(r.s<56,`before the car: s=${r.s.toFixed(1)}`);
 for(let i=0;i<150;i++)sim.step(1/30,player);assert.ok(r.speed>1&&r.s>57,`after five seconds it goes on: a car left standing there would hold it for good (s=${r.s.toFixed(1)})`);
 cars[0]={x:1.7,z:-58,heading:0,edge:{},halfLength:2.2,halfWidth:1}; // a car in its lane, the rider's line 2.3 m to its right
 assert.ok(ride(50,90)>r.cruise-.01,'a queue beside its line does not hold it');
 cars[0]={x:4,z:-58,heading:Math.PI/2,edge:null,halfLength:2.2,halfWidth:1};assert.ok(ride(50,90)>r.cruise-.01,'a car that is not in the traffic (recycled) is nobody');
});

test('riders held up behind the player queue a bicycle\'s length apart, they do not stop on one spot; they ride on when the way is clear',()=>{
 const g=prepareGraph({nodes:[[0,0],[0,-300]],edges:[{from:0,to:1,points:[[0,0],[0,-300]],lane:1.7,bikeKerb:40}]});
 const sim=new CityCyclists(g,world,4,()=>.5),player={x:4,z:-80,heading:0,speed:2};sim.visibilityTest=()=>true; // the player's car on the riders' line, creeping (held where it is here)
 sim.riders.forEach((r,i)=>Object.assign(r,{route:[g.edges[0]],leg:0,s:10+i*9,speed:r.cruise,link:null,wait:0,x:4,z:-(10+i*9)})); // four riders coming up the street, 9 m apart
 for(let i=0;i<30*40;i++)sim.step(1/30,player);
 const at=sim.riders.map(r=>r.s).sort((a,b)=>a-b),gaps=at.slice(1).map((s,i)=>s-at[i]);
 assert.ok(sim.riders.every(r=>r.speed<.05),'all four stand');assert.ok(at[3]<80,`short of the car (${at[3].toFixed(1)})`);
 assert.ok(gaps.every(d=>d>1.6&&d<2.6),`in a row, ${gaps.map(d=>d.toFixed(2))} m apart`); // 0, 0, 0 before: one spot
 assert.ok(sim.riders.every(r=>!r.side),'on their line: a car that moves is waited for, not passed');
 player.x=60;for(let i=0;i<30*12;i++)sim.step(1/30,player);
 assert.ok(sim.riders.every(r=>r.speed>2),'the car gone, all four ride on');
});
test('riders go round the player\'s car once it has stood three seconds: clear of its side, slower, and back onto their line',()=>{
 // 25 Dec 2026: the test car stood on a pavement beside a cycle track for 47 minutes and the riders stood at its nose for as long
 const g=prepareGraph({nodes:[[0,0],[0,-300]],edges:[{from:0,to:1,points:[[0,0],[0,-300]],lane:1.7,bikeKerb:40}]});
 const run=(player,seconds,sim=new CityCyclists(g,world,4,()=>.5))=>{sim.visibilityTest=()=>true;
  sim.riders.forEach((r,i)=>Object.assign(r,{route:[g.edges[0]],leg:0,s:10+i*9,speed:r.cruise,link:null,wait:0,side:0,x:4,z:-(10+i*9)}));
  let nearest=9,widest=0,slow=9,way=0;const inBox=r=>{const dx=r.x-player.x,dz=r.z-player.z,c=Math.cos(player.heading),sn=Math.sin(player.heading),f=-dx*sn-dz*c,l=dx*c-dz*sn;return Math.max(Math.abs(f)-2.3,Math.abs(l)-1);}; // metres outside the car's box (negative: in it)
  for(let i=0;i<30*seconds;i++){sim.step(1/30,player);for(const r of sim.riders){nearest=Math.min(nearest,inBox(r));if(Math.abs(r.side||0)>widest){widest=Math.abs(r.side);way=Math.sign(r.side);}if(Math.abs(r.side||0)>.5)slow=Math.min(slow,r.cruise>0?r.speed/r.cruise:1);}}
  return {sim,nearest,widest,slow,way};};
 // standing along the riders' line
 {const {sim,nearest,widest,slow}=run({x:4,z:-80,heading:0,speed:0},45);assert.ok(slow<=PASS.pace+.01,'slower beside the car');
  assert.ok(sim.riders.every(r=>r.s>95),`all four past it (${sim.riders.map(r=>r.s.toFixed(0))})`);assert.ok(nearest>.3,`never in the car, ${nearest.toFixed(2)} m from its side at the nearest`);
  assert.ok(widest>1.4&&widest<=PASS.most,`${widest.toFixed(2)} m off their line at the most`);assert.ok(sim.riders.every(r=>Math.abs(r.side)<.01&&r.speed>2&&Math.abs(r.x-4)<.01),'back on their line, riding');}
 // standing across it (a car half out of a gateway): round its nearer end
 {const {sim,nearest,widest,way}=run({x:5,z:-80,heading:Math.PI/2,speed:0},45);
  assert.ok(sim.riders.every(r=>r.s>95),'past the car across the track');assert.ok(nearest>.3,`${nearest.toFixed(2)} m clear`);assert.ok(widest>1.5&&widest<=PASS.most);assert.equal(way,-1,'on the left, the shorter way: the car\'s middle is a metre to the right of their line');}
 // a car with no speed given stands (the game's car always has one); one that has only just stopped is waited for
 {const {sim}=run({x:4,z:-80,heading:0},45);assert.ok(sim.riders.every(r=>r.s>95));}
 {const sim=new CityCyclists(g,world,1,()=>.5),player={x:4,z:-30,heading:0,speed:0};sim.visibilityTest=()=>true;Object.assign(sim.riders[0],{route:[g.edges[0]],leg:0,s:20,speed:4,link:null,wait:0,side:0,x:4,z:-20});
  for(let i=0;i<30*2;i++)sim.step(1/30,player);assert.ok(sim.riders[0].speed<.5&&!sim.riders[0].side,'two seconds: it waits behind the car');
  for(let i=0;i<30*10;i++)sim.step(1/30,player);assert.ok(sim.riders[0].s>40,'then round it');}
 // too far across to pass (a lorry's length over the whole track and more): they wait, as before
 {const {sim,widest}=run({x:4,z:-80,heading:Math.PI/2,speed:0,halfLength:6},30);assert.ok(sim.riders.every(r=>r.s<80&&r.speed<.05),'they stand');assert.equal(widest,0);}
 assert.ok(PASS.wait>=2&&PASS.wait<=5&&PASS.clear>=.5&&PASS.pace<1);
});
test('riders stop for a red light at the cars\' stop line, queue behind each other, and ride on at green',()=>{
 // "can we make them follow the red/green light? like respect that like in real life?" (Daniel, 25 Dec 2026)
 const g=prepareGraph({nodes:[[0,0],[0,-100],[0,-200]],edges:[{from:0,to:1,points:[[0,0],[0,-100]],lane:1.7,bikeKerb:40},{from:1,to:2,points:[[0,-100],[0,-200]],lane:1.7,bikeKerb:40}]});
 const e=g.edges[0];e.signal=0;e.stopGap=CAR_HALF_LENGTH+8; // the stop line 8 m before the junction's node, as lane-model.js sets it
 let red=true;const sim=new CityCyclists(g,world,3,()=>.5,{red:edge=>edge===e&&red}),player={x:150,z:-50,heading:0,speed:5};sim.visibilityTest=()=>true;
 const stop=sim.stopAt(e);assert.ok(Math.abs(stop-(100-8-STOP.front))<1e-9,`the front wheel at the line (${stop})`);assert.equal(sim.stopAt(g.edges[1]),null,'no light, no stop');
 sim.riders.forEach((r,i)=>Object.assign(r,{route:[e,g.edges[1]],leg:0,s:40-i*12,speed:r.cruise,link:null,wait:0,side:0,x:4,z:-(40-i*12)}));
 for(let i=0;i<30*40;i++)sim.step(1/30,player);
 const at=sim.riders.map(r=>r.s).sort((p,q)=>q-p);
 assert.ok(sim.riders.every(r=>r.leg===0&&r.speed<.05),'all three stand on the street before the light');
 assert.ok(at[0]<=stop+1e-6&&at[0]>stop-1,`the first at the line (${at[0].toFixed(2)} of ${stop.toFixed(2)})`);
 assert.ok(at[0]-at[1]>1.6&&at[1]-at[2]>1.6,`the others a bicycle's length behind (${at.map(v=>v.toFixed(1))})`);
 red=false;for(let i=0;i<30*12;i++)sim.step(1/30,player);
 assert.ok(sim.riders.every(r=>r.leg===1&&r.speed>2),'green: all three ride on into the next street');
 // a rider already over the stop when the light turns rides on (it would otherwise stand in the junction)
 {const one=new CityCyclists(g,world,1,()=>.5,{red:()=>true}),r=one.riders[0];one.visibilityTest=()=>true;Object.assign(r,{route:[e,g.edges[1]],leg:0,s:stop+STOP.past+.2,speed:r.cruise,link:null,wait:0,side:0,x:4,z:-(stop+1)});
  for(let i=0;i<30*10;i++)one.step(1/30,player);assert.equal(r.leg,1,'over the line: it rides on');}
 // no red() given (the tests above, a city without lights): nobody stops
 {const free=new CityCyclists(g,world,1,()=>.5),r=free.riders[0];free.visibilityTest=()=>true;Object.assign(r,{route:[e,g.edges[1]],leg:0,s:40,speed:r.cruise,link:null,wait:0,side:0,x:4,z:-40});
  for(let i=0;i<30*25;i++)free.step(1/30,player);assert.equal(r.leg,1);}
 // on a short street the stop is before the curve into the next street, never behind the street's start
 {const short=prepareGraph({nodes:[[0,0],[0,-6],[0,-60]],edges:[{from:0,to:1,points:[[0,0],[0,-6]],lane:1.7,signal:0,stopGap:CAR_HALF_LENGTH+2.2},{from:1,to:2,points:[[0,-6],[0,-60]],lane:1.7}]});
  const s=new CityCyclists(short,world,1,()=>.5,{red:()=>true}).stopAt(short.edges[0]);assert.ok(s>1&&s<3,`on the 6 m street the stop is at ${s}`);}
});
