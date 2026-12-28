import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {SCANS,scanMaterial,uvMetres} from '../src/scan-materials.js';
import {createHojbroPlads} from '../src/copenhagen/hojbro-plads.js';

// "this pattern is just killing me, looks so bland ... This looks like roblox shitty texture ... more details, more textures. Ofc without
// compromising on speed and fluidity" (Daniel, 28 Dec 2026, of the lower quay built in flat colours): what a place builds by hand is laid
// with the scanned stone the streets and houses use (src/scan-materials.js).
const has=f=>fs.existsSync(new URL('../public/materials/'+f,import.meta.url));

test('every scan names files the game holds, a size in metres and a gain that brings it to the builder\'s colour',()=>{
 for(const [k,S] of Object.entries(SCANS)){for(const f of [S.color,S.normal,S.rough].filter(Boolean))assert.ok(has(f),k+': '+f);assert.ok(S.color&&S.normal,k+': colour and relief');
  assert.ok(S.size[0]>.5&&S.size[0]<6&&S.size[1]>.5&&S.size[1]<6,k);assert.ok(S.keep>=0&&S.keep<=1);assert.ok(S.gain>1&&S.gain<12);}
 for(const k of ['setts','slab','ashlar','brick'])assert.ok(SCANS[k],k);
 assert.ok(SCANS.ashlar.turn&&Math.abs(SCANS.ashlar.size[0]/3-.62)<.01&&Math.abs(SCANS.ashlar.size[1]/2-.93)<.01,'the six upright slabs turned a quarter: blocks 0.93 m long in courses of 0.62 m');
 const src=fs.readFileSync(new URL('../src/scan-materials.js',import.meta.url),'utf8');assert.ok(/ambientCG/.test(src)&&/CC0/.test(src),'where the scans are from and their licence stand with the code (CC0: no credit owed)');
});

test('one material a kind, shared; without a page it is a plain material in the faces\' own colours',()=>{
 const a=scanMaterial('setts'),b=scanMaterial('setts'),c=scanMaterial('setts',{side:THREE.DoubleSide});assert.equal(a,b);assert.notEqual(a,c);assert.equal(a.vertexColors,true);assert.equal(a.map,null,'no page here: no picture loaded');
 assert.equal(a.name,'Scanned setts');assert.ok(scanMaterial('nothing').isMeshStandardMaterial,'an unknown kind is a plain material too');
});

test('uv in metres: a face lying flat by its place on the ground, a standing face along itself and up',()=>{
 const g=uvMetres(new THREE.BoxGeometry(4,2,6).translate(10,1,20)),p=g.attributes.position,uv=g.attributes.uv,n=g.attributes.normal;assert.equal(uv.count,p.count);
 for(let i=0;i<p.count;i++){const u=uv.getX(i),v=uv.getY(i);
  if(Math.abs(n.getY(i))>.9){assert.ok(Math.abs(u-p.getX(i))<1e-6&&Math.abs(v-p.getZ(i))<1e-6,'flat: x and z');}
  else{assert.ok(Math.abs(v-p.getY(i))<1e-6,'standing: up is up');assert.ok(Math.abs(Math.abs(u)-Math.abs(Math.abs(n.getX(i))>.9?p.getZ(i):p.getX(i)))<1e-6,'and along the face');}}
 // the picture is not stretched: across any triangle, a metre is a metre
 for(let i=0;i<p.count;i+=3){const d=(a,b)=>Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b),p.getZ(a)-p.getZ(b)),e=(a,b)=>Math.hypot(uv.getX(a)-uv.getX(b),uv.getY(a)-uv.getY(b));for(const [a,b] of [[i,i+1],[i+1,i+2],[i,i+2]])assert.ok(Math.abs(d(a,b)-e(a,b))<1e-5);}
});

test('Absalon\'s pedestal and the fountain\'s basin are scanned granite and brick, the water and the bronze are not',()=>{
 const k=createHojbroPlads(()=>-3.4),by=Object.fromEntries(k.group.children.map(c=>[c.name.replace('Højbro Plads: ',''),c]));
 assert.equal(by.stone.material.name,'Scanned ashlar');assert.equal(by.brick.material.name,'Scanned brick');assert.ok(by.stone.geometry.attributes.uv&&by.brick.geometry.attributes.uv);
 assert.ok(!by.water.geometry.attributes.uv&&!by.bronze.geometry.attributes.uv);assert.ok(by.Absalon,'horse and rider a mesh of their own');
 // the shaft is the brick: a box of the fourth course's size
 by.brick.geometry.computeBoundingBox();const b=by.brick.geometry.boundingBox;assert.ok(Math.abs(b.max.y-b.min.y-2.7)<.01);
});
