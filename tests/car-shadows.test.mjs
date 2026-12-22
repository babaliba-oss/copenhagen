import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {CAR_SHADOWS,CAR_SHADOW_RIM,shadowAlpha,carShadowMesh,carShadowPool} from '../src/car-shadows.js';

// The soft patch on the road under each car (2026-12-22). A phone draws no sun shadows, and a car with nothing under
// it floated: Daniel, of his phone, "shadow looks like a spoiler" (the black lower bumper and a bright skid plate were
// all there was between the car and the road).
const src=f=>readFileSync(new URL(`../src/${f}`,import.meta.url),'utf8');

test('the patch is dark under the car and gone at its edge, with rounded corners',()=>{
 assert.equal(shadowAlpha(0,0),1);assert.equal(shadowAlpha(.5,.3),1,'solid under the body');
 for(const [u,v] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[.9,.9]])assert.equal(shadowAlpha(u,v),0,`nothing at ${u}, ${v}`);
 let last=1;for(let u=0;u<=1.0001;u+=.05){const a=shadowAlpha(u,0);assert.ok(a<=last+1e-9,'fades outward, never back');last=a;}
 assert.ok(shadowAlpha(.8,0)>0&&shadowAlpha(.8,0)<1,'a soft edge, not a cut');
});

test('one material for every patch, off until the game says the sun casts no shadows',()=>{
 const one=carShadowMesh(1.8,4.4),pool=carShadowPool(4);
 assert.equal(one.material,pool.material);assert.equal(CAR_SHADOWS.on,false);assert.equal(one.material.visible,false);
 CAR_SHADOWS.on=true;assert.equal(pool.material.visible,true);CAR_SHADOWS.on=false;assert.equal(one.material.visible,false);
 assert.equal(one.material.depthWrite,false,'never hides what stands on the road');assert.equal(one.castShadow,false);
});

test('a patch reaches a little past the body, and a pooled one lies where its car stands',()=>{
 const one=carShadowMesh(1.8,4.4);one.geometry.computeBoundingBox();const b=one.geometry.boundingBox;
 assert.ok(Math.abs(b.max.x-b.min.x-(1.8+CAR_SHADOW_RIM[0]))<1e-6);assert.ok(Math.abs(b.max.z-b.min.z-(4.4+CAR_SHADOW_RIM[1]))<1e-6);
 assert.ok(b.max.y<.05&&b.min.y>0,'flat, a hair over the road');
 const pool=carShadowPool(3);pool.userData.set(1,120,.4,-60,Math.PI/2,2,5);const m=new THREE.Matrix4();pool.getMatrixAt(1,m);
 const p=new THREE.Vector3(),q=new THREE.Quaternion(),s=new THREE.Vector3();m.decompose(p,q,s);
 assert.deepEqual([p.x,p.y,p.z].map(v=>+v.toFixed(3)),[120,.4,-60]);assert.ok(Math.abs(s.x-(2+CAR_SHADOW_RIM[0]))<1e-5&&Math.abs(s.z-(5+CAR_SHADOW_RIM[1]))<1e-5);
 const ahead=new THREE.Vector3(0,0,-1).applyQuaternion(q);assert.ok(Math.abs(ahead.x+1)<1e-6,'turned with the car (heading: -sin, -cos)');
 assert.equal(pool.count,0,'the caller counts them');
});

test('the traffic, the parked cars and the player\'s car carry one, and main.js switches them with the sun\'s shadows',()=>{
 const traffic=src('traffic-renderer.js'),parked=src('copenhagen/parked-cars.js'),player=src('player-car-renderer.js'),main=src('main.js');
 assert.match(traffic,/const patches=CAR_SHADOWS\.on;/);assert.match(traffic,/if\(patches\)\{[^}]*shadows\.userData\.set\(shade\+\+/,'only when they are on: no work where the sun does it');
 assert.match(traffic,/shadows\.count=shade;/);assert.match(parked,/carShadowPool\(SHADE_MAX\)/);assert.match(parked,/CAR_SHADOWS\.on/);
 assert.match(player,/model\.add\(shade\)/);
 assert.match(main,/const on=city\?\.id==='copenhagen'&&\(!sun\.castShadow\|\|shadowsHeld\|\|!renderer\.shadowMap\.enabled\);if\(CAR_SHADOWS\.on!==on\)CAR_SHADOWS\.on=on;/);
});

test('the modelled car\'s rear bumper is body colour and it has no bright skid plate',()=>{
 const player=src('player-car-renderer.js');
 assert.match(player,/if\(!o\.isMesh\|\|\/\^chrome_skid\/\.test\(o\.name\)\)return;/,'the skid plate is left out');
 assert.match(player,/\/\^rubber_bumper_r\/\.test\(o\.name\)\?'paint':/,'the rear bumper takes the paint');
});
