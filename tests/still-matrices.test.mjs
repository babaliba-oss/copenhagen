import test from 'node:test';import assert from 'node:assert/strict';
import * as THREE from 'three';
import {still} from '../src/still-matrices.js';

const wx=o=>+o.matrixWorld.elements[12].toFixed(6);
test('the matrix walk keeps what has not moved and still follows everything that does',()=>{
 const scene=new THREE.Scene(),a=new THREE.Group(),b=new THREE.Mesh(),c=new THREE.Mesh();
 a.position.x=10;b.position.x=1;c.position.x=2;scene.add(a);a.add(b);b.add(c);scene.updateMatrixWorld();
 assert.deepEqual([wx(a),wx(b),wx(c)],[10,11,13],'first walk places everything');
 let composed=0;const um=b.updateMatrix.bind(b);b.updateMatrix=()=>{composed++;um();};
 scene.updateMatrixWorld();scene.updateMatrixWorld();assert.equal(composed,0,'an object that did not move is not recomposed');
 b.position.x=5;scene.updateMatrixWorld();assert.deepEqual([wx(b),wx(c),composed],[15,17,1],'a moved object and its children follow');
 a.rotation.y=Math.PI;scene.updateMatrixWorld();assert.equal(wx(b),5,'a rotated parent carries its children');a.rotation.y=0;
 b.scale.setScalar(2);scene.updateMatrixWorld();assert.equal(wx(c),19,'scale counts');b.scale.setScalar(1);
 const other=new THREE.Group();other.position.x=100;scene.add(other);other.add(b);scene.updateMatrixWorld();assert.deepEqual([wx(b),wx(c)],[105,107],'a new parent is seen, with the same local position');
 const fixed=new THREE.Mesh();fixed.matrixAutoUpdate=false;other.add(fixed);scene.updateMatrixWorld();assert.equal(wx(fixed),100,'a child with matrixAutoUpdate off gets its world matrix when it joins');
 const v=new THREE.Vector3();c.position.x=3;assert.equal(c.getWorldPosition(v).x,108,'getWorldPosition sees a move made since the last walk');
 let walked=0;const far=new THREE.Mesh(),uw=far.updateMatrixWorld.bind(far);far.updateMatrixWorld=f=>{walked+=f?1:0;uw(f);};scene.add(far);scene.updateMatrixWorld();walked=0;
 c.getWorldPosition(v);scene.updateMatrixWorld();assert.equal(walked,0,'a world-position lookup no longer forces the whole scene through the next walk');
});

test('a still family is passed by until something joins it',()=>{
 const scene=new THREE.Scene(),family=still(new THREE.Group()),m=new THREE.Mesh();m.position.x=4;family.add(m);scene.add(family);scene.updateMatrixWorld();
 assert.equal(wx(m),4);
 let visits=0;const uw=m.updateMatrixWorld.bind(m);m.updateMatrixWorld=f=>{visits++;uw(f);};
 for(let i=0;i<20;i++)scene.updateMatrixWorld();assert.ok(visits<=1,'not walked while nothing changes (but for the rare look-over)');
 const late=new THREE.Mesh();late.position.x=7;const sub=new THREE.Group();family.add(sub);sub.add(late);scene.updateMatrixWorld();
 assert.equal(wx(late),7,'a child added below, at any depth, is placed on the next walk');
 scene.position.x=1;scene.updateMatrixWorld();assert.deepEqual([wx(m),wx(late)],[5,8],'and the family follows if its parent moves');
});
