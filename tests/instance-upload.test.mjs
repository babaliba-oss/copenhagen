import test from 'node:test';import assert from 'node:assert/strict';
import * as THREE from 'three';
import {flagRange,flagInstances} from '../src/instance-upload.js';
const pool=(n,colors=true)=>{const m=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),n);if(colors)m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3);return m;};
test('only the instances in use are flagged for upload',()=>{
 const m=pool(1000);m.count=7;const v=m.instanceMatrix.version,c=m.instanceColor.version;flagInstances(m);
 assert.deepEqual(m.instanceMatrix.updateRanges,[{start:0,count:7*16}]);assert.deepEqual(m.instanceColor.updateRanges,[{start:0,count:21}]);
 assert.equal(m.instanceMatrix.version,v+1);assert.equal(m.instanceColor.version,c+1);
 flagInstances(m,3,false);assert.deepEqual(m.instanceMatrix.updateRanges,[{start:0,count:48}],'the range is replaced, not added to');assert.equal(m.instanceColor.version,c+1,'colours left alone');
});
test('an empty batch is not flagged, and gets no empty range',()=>{
 // three sends an attribute flagged without ranges whole, and WebGL2 reads a range of length 0 as "to the end"
 const m=pool(1000);m.count=0;const v=m.instanceMatrix.version;flagInstances(m);
 assert.equal(m.instanceMatrix.version,v);assert.equal(m.instanceMatrix.updateRanges.length,0);assert.equal(m.instanceColor.updateRanges.length,0);
 flagRange(null,5);flagInstances(pool(4,false)); // a mesh without colours
});
test('other per-instance attributes use their own item size',()=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(400),4);flagRange(a,9);assert.deepEqual(a.updateRanges,[{start:0,count:36}]);});
