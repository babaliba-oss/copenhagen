import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {fadeOccluders} from '../src/main-occlusion.js';

// The City Hall stood as a net of dots with the sky showing through, a small plain hall whole inside it (the helper on
// ship 226, 28 Dec 2026): it had looked at the street from the High camera, the hall's detailed model faded as it should
// (it stood between that camera and the car), and back on the Drive camera, which fades nothing in Copenhagen, the
// faded parts were never looked at again: they kept their 28 % for as long as the tile stayed loaded.
function scene(){
 // a wall 10 m wide and 20 m high across the line from the camera (0,12,-40) to the car at (0,0,0), at z -20
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-5,0,-20, 5,0,-20, 5,20,-20, -5,0,-20, 5,20,-20, -5,20,-20],3));
 const shell=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));shell.userData={range:[0,6],batch:true};shell.updateMatrixWorld(true);
 const part={i:0,w:{start:0,count:6},box:new THREE.Box3(new THREE.Vector3(-5,0,-21),new THREE.Vector3(5,20,-19)),occlusion:{detailed:true,opacity:1}},calls={set:[],dither:[]};
 const tile={visible:true,children:[shell],userData:{batches:{parts:[part],set:(i,v)=>calls.set.push([i,v]),dither:on=>calls.dither.push(on)}}};
 const camera=new THREE.PerspectiveCamera();camera.position.set(0,12,-40);
 return {part,calls,tiles:new Map([['0_0',tile]]),camera,ray:new THREE.Raycaster(),car:{x:0,z:0}};
}
const run=(s,chase,frames)=>{for(let i=0;i<frames;i++)fadeOccluders(.1,s.car,true,chase,{id:'copenhagen'},s.camera,s.ray,s.tiles);};

test('a house faded for the High camera comes back whole on the Drive camera',()=>{
 const s=scene();run(s,false,40);
 assert.ok(s.part.occlusion.opacity<.3,'between the High camera and the car: faded to '+s.part.occlusion.opacity.toFixed(2));assert.equal(s.calls.dither.at(-1),true);assert.ok(s.calls.set.at(-1)[1]<.3);
 run(s,true,40);
 assert.equal(s.part.occlusion.opacity,1,'the Drive camera fades nothing, and what was faded is whole again');assert.deepEqual(s.calls.set.at(-1),[0,1]);assert.equal(s.calls.dither.at(-1),false,'the tile is back on its plain shader');
});

test('the Drive camera fades nothing in Copenhagen',()=>{
 const s=scene();run(s,true,20);assert.equal(s.part.occlusion.opacity,1);assert.equal(s.calls.set.length,0,'a whole part is not written again every frame');
});
