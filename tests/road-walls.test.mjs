import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareGraph} from '../src/mobility.js';
import {markWalledLanes} from '../src/road-safety.js';

// A 0.6 m strip along a wall from (x0,z0) to (x1,z1), as scripts/road-walls.mjs writes them.
const strip=(x0,z0,x1,z1)=>{const l=Math.hypot(x1-x0,z1-z0),px=-(z1-z0)/l*.3,pz=(x1-x0)/l*.3;return {rings:[[[x0+px,z0+pz],[x1+px,z1+pz],[x1-px,z1-pz],[x0-px,z0-pz]]]};};
const road=()=>prepareGraph({nodes:[[0,0],[40,0]],edges:[{from:0,to:1,points:[[0,0],[40,0]],lane:1.5,signal:-1},{from:1,to:0,points:[[40,0],[0,0]],lane:1.5,signal:-1}]});

test('road walls: a lane through a drawn wall is not driven, one beside it is',()=>{
 const g=road();assert.equal(markWalledLanes(g.edges,[strip(20,-.2,20,.2)]),0,'a post between the lanes reaches neither (1.5 m off each)');
 const across=road();assert.equal(markWalledLanes(across.edges,[strip(20,-4,20,-1)]),1);assert.equal(across.edges.find(e=>e.from===1).fits,false,'the lane at z=-1.5 (heading -x) runs through it');assert.equal(across.edges.find(e=>e.from===0).fits,undefined);
 const along=road();assert.equal(markWalledLanes(along.edges,[strip(5,-2.5,35,-2.5)]),1,'a wall 1 m beside a lane: the car body scrapes it');
 const clear=road();assert.equal(markWalledLanes(clear.edges,[strip(5,-3.2,35,-3.2)]),0,'1.7 m off the lane: clear');
});
// 1760: a short street ending at a house front, the way back along it walled: a coach sent down it turned at the end
// into the wall (a dead end used to be no trap, whatever its U-turn ran into).
test('road walls: a dead end whose way back is walled is not driven into',async()=>{
 const {Mobility}=await import('../src/mobility.js');
 const nodes=[[0,0],[40,0],[80,0],[40,40]],e=(a,b)=>({from:a,to:b,points:[nodes[a],nodes[b]],lane:1.5,signal:-1});
 const world={roads:{at:()=>true},buildings:{at:()=>false},laneWalls:[strip(60,-4,60,-1)]};
 const sim=new Mobility({roads:{nodes,edges:[e(0,1),e(1,0),e(1,2),e(2,1),e(1,3),e(3,1)]},walks:{nodes:[],edges:[]},signals:[]},world,{cars:0,people:0});
 const out=sim.roads.edges.find(x=>x.from===1&&x.to===2),back=sim.roads.edges.find(x=>x.from===2&&x.to===1);
 assert.equal(back.fits,false,'the way back runs through the wall');assert.equal(sim.trap(out,3),true,'so the street is a trap');
 const into=sim.roads.edges.find(x=>x.from===0&&x.to===1);for(let i=0;i<20;i++)assert.notEqual(sim.pickNext(into),out);
});

// Nørreport: a block the station file switches off (station.js draws the roofs and stairs itself) left its wall on the
// road solid and unseen: the car stopped at nothing at the kerb of Nørre Voldgade's cycle track (Daniel, 27 Dec 2026).
test('road walls: none of a block the game does not draw',async()=>{
 const fs=await import('node:fs'),{drawnRoadWalls}=await import('../src/main-parts.js');
 const walls=[{id:'a'},{id:'b'},{id:'c'}];assert.deepEqual(drawnRoadWalls(walls,new Set(['b']),['c']).map(w=>w.id),['a']);assert.deepEqual(drawnRoadWalls(walls,new Set(),undefined).map(w=>w.id),['a','b','c']);assert.deepEqual(drawnRoadWalls(null,null,null),[]);
 const dir=new URL('../public/cities/copenhagen/',import.meta.url),file=JSON.parse(fs.readFileSync(new URL('road-walls.json',dir),'utf8')),off=JSON.parse(fs.readFileSync(new URL('stations.json',dir),'utf8')).off;
 const unseen=file.filter(w=>off.includes(w.id));assert.ok(unseen.some(w=>w.id==='kk--226--422'&&w.rings[0].every(p=>p[0]>-214&&p[0]<-210&&p[1]>-444&&p[1]<-440)),'the file still holds the fourth roof\'s wall at the cycle track');
 const left=drawnRoadWalls(file,new Set(),off);assert.equal(left.length,file.length-unseen.length);assert.ok(!left.some(w=>off.includes(w.id)));assert.ok(left.length>3000,'the rest stay solid');
 const main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(main,/drawnRoadWalls\(w,placeHidden,data\.stations\?\.off\)/);
});
