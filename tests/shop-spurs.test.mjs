import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {shopSpurs} from '../src/mobility-pack.js';

// Walkers go into a shop: a spur from the walk graph to the counter and back (Daniel, 25 Dec 2026: "have people going
// inside and buying stuff").
test('a spur from the nearest node in front of the door, in to the counter and out again',()=>{
 const walks={nodes:[[0,0],[10,0],[5,8],[5,-6]],edges:[{from:0,to:1,points:[[0,0],[10,0]],length:10,lane:0,crossing:false,signal:-1}]};
 const n=shopSpurs(walks,[{out:[5,3],in:[5,0.5]}]);assert.equal(n,1);assert.equal(walks.nodes.length,5);assert.deepEqual(walks.nodes[4],[5,0.5]);
 const [into,out]=walks.edges.slice(-2);assert.equal(into.shop,'in');assert.equal(out.shop,'out');assert.equal(into.from,2,'the node in front of the door, not the nearer one behind the shop');assert.equal(into.to,4);assert.equal(out.from,4);assert.equal(out.to,2);
 assert.deepEqual(into.points,[[5,8],[5,3],[5,0.5]]);assert.deepEqual(out.points,[[5,0.5],[5,3],[5,8]]);assert.ok(Math.abs(into.length-7.5)<.01&&into.length===out.length);
 assert.equal(shopSpurs(walks,[{out:[500,3],in:[500,0]}]),0,'no walk near the door: no spur');assert.equal(shopSpurs(null,[{out:[0,0],in:[1,1]}]),0);assert.equal(shopSpurs(walks,null),0);
});

test('a walker turns into a shop now and then, stands at the counter and comes out',()=>{
 const src=fs.readFileSync('src/mobility.js','utf8');
 assert.match(src,/const SHOP_TURN=\.\d+,SHOP_STAY=\[\d+,\d+\];/);const turn=+/SHOP_TURN=(\.\d+)/.exec(src)[1];assert.ok(turn>.03&&turn<.3,'not one passer-by in three');
 assert.match(src,/if\(options\.length>1&&options\.some\(e=>e\.shop==='in'\)\)\{const into=this\.random\(\)<SHOP_TURN;options=options\.filter\(e=>\(e\.shop==='in'\)===into\);\}/);
 assert.match(src,/a\.edge\.shop==='in'&&a\.s>=a\.edge\.length&&a\.shopped!==a\.edge\)\{a\.shopped=a\.edge;.*a\.holdUntil=this\.time\+SHOP_STAY\[0\]\+this\.random\(\)\*SHOP_STAY\[1\];return;\}/);
 assert.match(src,/if\(a\.shopped&&!a\.edge\.shop\)a\.shopped=null;/,'the next visit is a visit again');
});

test('on a pavement with a shop: the walker goes in, stands at the counter and comes out',async ()=>{
 const {Mobility}=await import('../src/mobility.js');
 const nodes=[[-30,0],[0,0],[30,0]],e=(a,b)=>({from:a,to:b,points:[nodes[a],nodes[b]],length:30,lane:0,signal:-1,crossing:false});
 const walks={nodes:nodes.map(q=>[...q]),edges:[e(0,1),e(1,0),e(1,2),e(2,1)]};assert.equal(shopSpurs(walks,[{out:[0,2.5],in:[0,7]}]),1);
 const sim=new Mobility({roads:{nodes:[[-30,-20],[30,-20]],edges:[]},walks,signals:[]},{roads:{at:()=>false},pavement:{at:()=>true},buildings:{at:()=>false},water:[]},{cars:0,people:1,random:()=>0}); // random 0: the turn into the shop is taken
 const a=sim.people[0];Object.assign(a,{edge:sim.walks.edges[0],s:20,cruise:1.3,side:0});Object.assign(a,sim.position(a),{speed:0});
 const player={x:0,z:-12,heading:0,speed:0,travelMode:'walk'};let atCounter=0,reached=false,left=false;
 for(let i=0;i<60*60;i++){sim.step(1/60,player);const d=Math.hypot(a.x-0,a.z-7);if(d<.8){reached=true;if(a.speed<.05)atCounter++;}else if(reached&&d>4)left=true;}
 assert.ok(reached,'reached the counter');assert.ok(atCounter>=4*60,'stood there '+(atCounter/60).toFixed(1)+' s');assert.ok(left,'and came out again');
});
