// Fruit and vegetables piece by piece (src/copenhagen/market-produce.js, docs/places/torvehallerne.md).
// "add vegetables and fruits for real.. not this roblox shit" (Daniel, 27 Dec 2026).
import test from 'node:test';import assert from 'node:assert/strict';
import * as THREE from 'three';
import {KINDS,PRODUCE,fillColour,produceShapes,produceBatch} from '../src/copenhagen/market-produce.js';

const tris=g=>(g.index?g.index.count:g.attributes.position.count)/3;
test('the shapes are few and light: a round piece 80 triangles, a small or lying one 32',()=>{
 const G=produceShapes();assert.deepEqual(Object.keys(G).sort(),['ball','banana','bead','big','bottle','box','cone','head','lamp','nub','wheel']);
 assert.equal(tris(G.ball),80);assert.equal(tris(G.bead),32);assert.equal(tris(G.nub),8);assert.ok(tris(G.big)<=180);assert.ok(tris(G.banana)<=60&&tris(G.wheel)<=32&&tris(G.bottle)<=48);
 assert.equal(produceShapes(),G,'made once');
 // a banana: bent, about one unit long, its faces outward
 const p=G.banana.attributes.position,ix=G.banana.index,a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();G.banana.computeBoundingBox();const bb=G.banana.boundingBox;assert.ok(bb.max.z-bb.min.z>.95&&bb.max.x-bb.min.x>.2,'long and bent');
 for(let i=0;i<ix.count;i+=3){a.fromBufferAttribute(p,ix.getX(i));b.fromBufferAttribute(p,ix.getX(i+1));c.fromBufferAttribute(p,ix.getX(i+2));const n=b.clone().sub(a).cross(c.clone().sub(a)),m=a.clone().add(b).add(c).divideScalar(3),u=m.z+.5,cx=.17*(1-(2*u-1)**2);assert.ok(n.x*(m.x-cx)+n.y*m.y>0,'a face looks away from the banana\'s middle line');}
 // a leafy head is not a smooth ball
 const h=G.head.attributes.position;let lo=9,hi=0;for(let i=0;i<h.count;i++){const r=Math.hypot(h.getX(i),h.getY(i),h.getZ(i));lo=Math.min(lo,r);hi=Math.max(hi,r);}assert.ok(hi-lo>.15,'crumpled');
});

test('a heap: every kind fills a crate with pieces that lie in it, on its floor, the same every time',()=>{
 const crate={a0:0,a1:.61,o0:0,o1:.42},K=(a,o,dy)=>[10+a,1+dy,20+o];
 for(const [name,k] of Object.entries(KINDS)){const B=produceBatch(),n=B.heap(name,{K,...crate,seed:7});assert.ok(n>=1,name+': '+n);assert.equal(B.count,n);
  const M=new THREE.Matrix4(),v=new THREE.Vector3();let seen=0;
  for(const m of B.meshes()){assert.ok(m.isInstancedMesh&&m.instanceColor);for(let i=0;i<m.count;i++){m.getMatrixAt(i,M);v.setFromMatrixPosition(M);seen++;
   assert.ok(v.x>10-.02&&v.x<10.63&&v.z>20-.02&&v.z<20.44,name+' in the crate: '+v.x.toFixed(2)+','+v.z.toFixed(2));assert.ok(v.y>1&&v.y<1.3,name+' on its floor, not under it: '+v.y.toFixed(3));}}
  assert.equal(seen,n);const again=produceBatch();assert.equal(again.heap(name,{K,...crate,seed:7}),n,name+': the same heap from the same seed');
  assert.ok(new THREE.Color(fillColour(name)).getHSL({}).l<new THREE.Color(k.colours[0]).getHSL({}).l,'the crate\'s floor is in the shade of the '+name);}
 // round fruit is heaped: a second layer on the first; none when told so; fewer and larger pieces on a phone
 const two=produceBatch(),one=produceBatch(),big=produceBatch();const n2=two.heap('oranges',{K,...crate,seed:3}),n1=one.heap('oranges',{K,...crate,seed:3,top:0}),nb=big.heap('oranges',{K,...crate,seed:3,size:1.35});
 assert.ok(n2>n1&&n1>=12,n1+' in the first layer, '+n2+' heaped');assert.ok(nb<n2*.75,nb+' larger ones');
 assert.deepEqual(two.shapes(),['ball']);const behind=produceBatch();behind.heap('oranges',{K,...crate,round:1});assert.deepEqual(behind.shapes(),['bead'],'behind glass the lighter shape');
 assert.equal(produceBatch().heap('no such thing',{K,...crate}),0);assert.ok(PRODUCE.top>0&&PRODUCE.top<1);
 // carrots have tops, a cauliflower its leaves, a leek two colours, a punnet its berries
 const c=produceBatch();c.heap('carrots',{K,...crate});assert.deepEqual(c.shapes().sort(),['cone','nub']);const p=produceBatch();p.heap('strawberries',{K,...crate});assert.deepEqual(p.shapes().sort(),['bead','box']);
});
