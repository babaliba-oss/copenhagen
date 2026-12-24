import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sliver,SLABS} from '../scripts/building-slivers.mjs';

// The model's stair along the west end of Sølvgades Kaserne was drawn as a paper-thin yellow brick house with a door
// and windows (Daniel, 2026-12-24).
const wall=(w,h,deg,x=0,z=0)=>({w,h,dir:deg*Math.PI/180,x,z});
test('a piece made of thin tall slabs one behind the other is no building; a house, a tower and a barrel-roofed shed are',()=>{
 const steps=Array.from({length:24},(_,i)=>wall(.2,8.7,i%2?0:180,i*.3,0)),stair=[...steps,wall(10.6,7.5,90),wall(10.6,7.5,270),wall(2,6,0),wall(2.4,7,180)];
 const s=sliver(stair);assert.ok(s,'the stair');assert.equal(s.slabs,24);assert.ok(s.planes>=SLABS);
 assert.equal(sliver([wall(10,8,0),wall(10,8,180),wall(12,8,90),wall(12,8,270)]),null,'a house: no thin walls');
 assert.equal(sliver(Array.from({length:36},(_,i)=>wall(.25,20,i*10,Math.cos(i*Math.PI/18),Math.sin(i*Math.PI/18)))),null,'a round chimney: its facets turn all the way round');
 const shed=[...Array.from({length:8},(_,i)=>wall(.25,3.1,i<4?0:180,i<4?0:7,i*.3)),wall(7,3,90),wall(7,3,270)];
 assert.equal(sliver(shed),null,'a shed with a curved roof: its end walls are cut into strips, each end in one plane');
 assert.equal(sliver([...steps.slice(0,5),wall(8,8,90)]),null,'five slabs are not enough');
 assert.equal(sliver([...steps.slice(0,8),...Array.from({length:30},(_,i)=>wall(6,9,i*12))]),null,'a big house with a few pilasters');
});
test('the three such pieces in Copenhagen are not drawn and leave no wall of air',()=>{
 const R=new URL('../public/cities/copenhagen/',import.meta.url),dup=new Set(JSON.parse(readFileSync(new URL('duplicates.json',R),'utf8'))),trim=JSON.parse(readFileSync(new URL('collision-trim.json',R),'utf8')),feet=readFileSync(new URL('kk-footprints.json',R),'utf8');
 for(const k of ['buildings3d/388.pack:3516','buildings3d/284.pack:12426','buildings3d/501.pack:1248'])assert.ok(dup.has(k),`${k} is not drawn`);
 for(const n of ['model-kk-190--834-0','model-kk--603--1197-0','model-kk--603--1197-1'])assert.equal(trim[n],null,`${n}: its fitted footprint is switched off`);
 for(const id of ['kk-190--834','kk--603--1197','kk-941-566'])assert.ok(!feet.includes(`{"id":"${id}",`),`${id}: no camera wall left`);
 assert.ok(feet.startsWith('[{"id":"')&&!feet.includes('\n'),'kk-footprints.json is still one line');
});
