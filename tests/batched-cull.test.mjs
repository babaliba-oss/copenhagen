import test from 'node:test';import assert from 'node:assert/strict';
import * as THREE from 'three';
import {cullShownOnly} from '../src/batched-cull.js';

// The culling reads three's BatchedMesh internals (instance list, draw lists, indirect texture): held against three's own result.
const build=()=>{const g=new THREE.BoxGeometry(1,1,1).toNonIndexed(),bm=new THREE.BatchedMesh(200,g.attributes.position.count,0,new THREE.MeshBasicMaterial());
 const id=bm.addGeometry(g),m=new THREE.Matrix4();for(let i=0;i<200;i++){const k=bm.addInstance(id);bm.setMatrixAt(k,m.makeTranslation((i%20)*12-110,0,-Math.floor(i/20)*15));bm.setVisibleAt(k,false);}
 bm.perObjectFrustumCulled=true;bm.sortObjects=false;return bm;};
const drawn=bm=>[...bm._indirectTexture.image.data.slice(0,bm._multiDrawCount)].sort((a,b)=>a-b);
test('the shown-only culling of a tree batch draws what three\'s own culling draws',()=>{
 const ours=cullShownOnly(build()),theirs=build(),camera=new THREE.PerspectiveCamera(58,16/9,.25,90);
 assert.equal(typeof ours.userData.shownCount,'function','three\'s internals are where this expects them');
 const show=(i,on)=>{ours.setVisibleAt(i,on);theirs.setVisibleAt(i,on);};
 for(let i=0;i<200;i+=3)show(i,true);for(let i=0;i<200;i+=9)show(i,false);for(let i=0;i<200;i+=18)show(i,true);
 for(const [x,z,h] of [[0,20,0],[-80,-40,.9],[60,-100,2.4],[0,-60,3.14]]){
  camera.position.set(x,2,z);camera.rotation.set(0,h,0);camera.updateMatrixWorld(true);
  for(const bm of [ours,theirs])bm.onBeforeRender(null,null,camera,bm.geometry,bm.material);
  assert.ok(theirs._multiDrawCount>0&&theirs._multiDrawCount<ours.userData.shownCount(),'the view holds some of the shown ones, not all');
  assert.deepEqual(drawn(ours),drawn(theirs));
  assert.deepEqual([...ours._multiDrawCounts.slice(0,ours._multiDrawCount)],[...theirs._multiDrawCounts.slice(0,theirs._multiDrawCount)]);
 }
 for(let i=0;i<200;i++)show(i,false);ours.onBeforeRender(null,null,camera,ours.geometry,ours.material);assert.equal(ours._multiDrawCount,0);
});
