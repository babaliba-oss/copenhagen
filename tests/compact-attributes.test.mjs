import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {compactArray,compactGeometry,int8,uint16} from '../src/compact-attributes.js';
import {batchKey} from '../src/building-batches.js';

// Normals and colours as small integers (22 Dec 2026): every attribute was 32-bit floats, 44 bytes a vertex of a detailed
// house front, and a phone holds the tiles round it once in the page and once on the graphics chip.
test('a normal becomes a signed byte a component, a colour 16 bits a channel, a 0-1 mask a byte: the shader reads the same values',()=>{
 const n=compactArray('normal',new Float32Array([0,1,0, .6,0,-.8, -1,0,0]),3);
 assert.ok(n.array instanceof Int8Array&&n.normalized);assert.deepEqual([...n.array],[0,127,0,76,0,-102,-127,0,0]);
 for(let i=0;i<9;i++)assert.ok(Math.abs(Math.max(n.array[i]/127,-1)-[0,1,0,.6,0,-.8,-1,0,0][i])<.005,'under half a percent off');
 const c=compactArray('color',new Float32Array([0,.0123,1, .5,.25,.02]),3);
 assert.ok(c.array instanceof Uint16Array&&c.normalized);for(let i=0;i<6;i++)assert.ok(Math.abs(c.array[i]/65535-[0,.0123,1,.5,.25,.02][i])<1e-5,'a dark stone keeps its shade (8 bits would be 2% off at 0.02)');
 const g=compactArray('aGlass',new Float32Array([0,1,1,0]),1);assert.ok(g.array instanceof Uint8Array&&g.normalized);assert.deepEqual([...g.array],[0,255,255,0]);
});
test('what would not survive is left as floats: a colour over 1, a normal that is not a unit vector, a mask between its steps, anything else',()=>{
 const same=(name,values,size)=>{const a=new Float32Array(values),r=compactArray(name,a,size);assert.equal(r.array,a,name);assert.equal(r.normalized,false);};
 same('color',[0,.5,1.2],3);same('color',[-.1,.5,1],3);same('normal',[0,2,0],3);same('aGlass',[0,.37,1],1);same('position',[0,.5,1],3);same('uv',[0,.5],2);same('aBid',[0,1,1,0],1);
 const done=new Int8Array([0,127,0]);assert.equal(compactArray('normal',done,3,true).array,done,'already compact');
 assert.equal(compactArray('normal',new Float32Array([0,NaN,0]),3).array instanceof Float32Array,true,'a NaN is not hidden');
});
test('a geometry is compacted in place and keeps positions, uvs and its index',()=>{
 const g=new THREE.BoxGeometry(2,3,4);g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(.4),3));const index=g.index,pos=g.attributes.position,before=[...g.attributes.normal.array];
 assert.equal(compactGeometry(g,THREE),g);assert.equal(g.attributes.position,pos);assert.equal(g.index,index);assert.ok(g.attributes.uv.array instanceof Float32Array);
 assert.ok(g.attributes.normal.array instanceof Int8Array&&g.attributes.normal.normalized&&g.attributes.normal.itemSize===3);assert.deepEqual([...g.attributes.normal.array].map(v=>v/127),before);
 assert.ok(g.attributes.color.array instanceof Uint16Array&&g.attributes.color.normalized);
 const bytes=o=>Object.values(o.attributes).reduce((s,a)=>s+a.array.byteLength,0);assert.equal(bytes(g),24*(12+8+3+6),'29 bytes a vertex, were 44');
 assert.deepEqual([...int8(new Float32Array([1.00001,-1.00001]))],[127,-127]);assert.deepEqual([...uint16(new Float32Array([1,0]))],[65535,0]);
});
test('detailed fronts only share a batch with fronts of the same array types',()=>{
 // a batch is allocated from its first mesh's arrays: floats (a colour over 1) copied into 16-bit integers would come out black
 const part={texture:null},mesh=color=>({role:'walls',shell:false,material:{color:0xffffff,roughness:.8,metalness:0,side:0,vertexColors:true,textured:false},attributes:{position:{array:new Float32Array(9),itemSize:3},color:{...compactArray('color',new Float32Array(color),3),itemSize:3}}});
 assert.equal(batchKey(part,mesh([.1,.2,.3,.1,.2,.3,.1,.2,.3])),batchKey(part,mesh([.5,.5,.5,.5,.5,.5,.5,.5,.5])));
 assert.notEqual(batchKey(part,mesh([.1,.2,.3,.1,.2,.3,.1,.2,.3])),batchKey(part,mesh([1.5,.2,.3,.1,.2,.3,.1,.2,.3])));
});
test('a batch of detailed fronts keeps the compact arrays it is filled from, 24 bytes a vertex where it was 44',async()=>{
 const {createBuildingBatches}=await import('../src/building-batches.js');
 const tri=k=>{const pos=new Float32Array([k,0,0, k+1,0,0, k,3,0]),att=(name,values,size)=>({...compactArray(name,new Float32Array(values),size),itemSize:size});
  return {role:'walls',shell:false,material:{color:0xffffff,roughness:.8,metalness:0,side:0,vertexColors:true,textured:false,combined:true},attributes:{position:{array:pos,itemSize:3,normalized:false},normal:att('normal',[0,0,1,0,0,1,0,0,1],3),color:att('color',[.2,.3,.4,.2,.3,.4,.2,.3,.4],3),aGlass:att('aGlass',[0,1,0],1)}};};
 const buildings=[0,5].map((k,i)=>({part:{bbox:[k,0,k+1,1],height:3,start:i,texture:null},meshes:[tri(k)]})),b=createBuildingBatches(buildings,new Map(),x=>buildings.indexOf(x));
 assert.equal(b.meshes.length,1,'one batch: same look, same array types');const g=b.meshes[0].geometry.attributes;
 assert.ok(g.position.array instanceof Float32Array&&g.normal.array instanceof Int8Array&&g.normal.normalized&&g.color.array instanceof Uint16Array&&g.color.normalized&&g.aGlass.array instanceof Uint8Array&&g.aBid.array instanceof Uint16Array);
 assert.equal(Object.values(g).reduce((s,a)=>s+a.array.byteLength,0),6*(12+3+6+1+2));
 for(const x of buildings)b.land(x);
 assert.deepEqual([...g.normal.array.slice(0,3)],[0,0,127]);assert.equal(g.color.array[3*3],Math.round(.2*65535),'the second front\'s colours landed as they are');assert.deepEqual([...g.aBid.array],[0,0,0,1,1,1]);assert.deepEqual([...g.aGlass.array],[0,255,0,0,255,0]);
});
