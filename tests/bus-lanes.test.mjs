import test from 'node:test';
import assert from 'node:assert/strict';
import {SpatialIndex} from '../src/geo.js';
import {BusSimulation,busPose,busFitsRoad} from '../src/bus-simulation.js';
import {misfits,cutAtMisfits} from '../scripts/bus-lanes.mjs';
import {loadCity} from '../scripts/traffic-harness.mjs';

// A bus that does not fit its street somewhere between its path's start and end stops there for as long as the player
// is near (bus-simulation.js: held by the street), and the traffic behind it stands with it. On 2026-12-24 a 31 stood on
// Børsgade for twenty minutes with a queue behind it: its lane offset was right for the carriageway of November and
// put its side over the kerb that kerb-fit.py had cut since. 178 of the 431 paths had such a place, 20.9 km in all.
const rect=(x0,z0,x1,z1)=>({rings:[[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]]});
test('a path is cut where the bus does not fit, and its clear stretches go on as paths of their own',()=>{
 const world={roads:new SpatialIndex([rect(0,-4,95,4),rect(100,-4,200,4)]),buildings:new SpatialIndex([]),trafficForbidden:new SpatialIndex([])}; // five metres of the street missing
 const path={id:'t',line:'9',kind:'city',points:[[0,0],[200,0]],length:200,start:8,end:192,from:0,to:1,lane:0,offset:0};
 const runs=misfits(path,world);assert.equal(runs.length,1);assert.ok(runs[0][0]>=87&&runs[0][0]<=90&&runs[0][1]>=105&&runs[0][1]<=108,`the bus (12 m) over the gap: ${runs[0]}`);
 const r=cutAtMisfits([path],world,{nodes:[[0,0],[200,0]],edges:[]});
 assert.equal(r.cut,1);assert.equal(r.paths.length,2);assert.equal(r.dropped,0);
 for(const p of r.paths){assert.equal(p.id,'t');assert.match(p.segmentId,/:cut$/);assert.ok(p.end-p.start>=60);assert.deepEqual(misfits(p,world),[],'each piece fits from its start to its end');assert.ok(Array.isArray(p.lanes)&&p.lanes.length>0,'and has lanes of its own');}
 const [a,b]=r.paths.map(p=>[p.points[0][0]+p.start,p.points[0][0]+p.end]);assert.ok(a[1]<89&&b[0]>106,`the pieces end before and begin after the gap (x ${a} and ${b}: the street runs along x)`);
 // a stretch too short to be worth a path is dropped
 const short=cutAtMisfits([{...path,end:140}],world,{nodes:[[0,0],[200,0]],edges:[]});assert.equal(short.paths.length,1,'108 to 140 m is under 60 m');
 // and a path that fits is left as it is
 const whole={roads:new SpatialIndex([rect(0,-4,200,4)]),buildings:new SpatialIndex([]),trafficForbidden:new SpatialIndex([])};const same=cutAtMisfits([path],whole,{nodes:[[0,0],[200,0]],edges:[]});assert.equal(same.cut,0);assert.equal(same.paths[0],path);
});
test("today's Copenhagen: a bus fits its street all along every path (node scripts/bus-lanes.mjs copenhagen)",()=>{
 const c=loadCity('copenhagen'),sim=new BusSimulation(structuredClone(c.buses),c.world),bad=[];let poses=0;
 for(const p of sim.paths){const kind=p.kind||'city';for(let s=p.start;s<=p.end;s+=2){const q=busPose(p,s,kind);q.kind=kind;poses++;if(!busFitsRoad(q,c.world))bad.push(`${p.line} at ${Math.round(q.x)},${Math.round(q.z)}`);}}
 assert.ok(poses>150000,`${poses} poses looked at`);
 assert.deepEqual(bad.slice(0,8),[],`${bad.length} places where a bus does not fit: run node scripts/bus-lanes.mjs copenhagen`);
});
