import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {cutPits,setPits,inPit,MAX_PITS,setCuts,inCut,MAX_CUTS,CUT_EDGES} from '../src/ground-pits.js';

// 25 Dec: Nørreport's ways down were boxes standing on the paving ("that barrier should not be there", "you get the
// entry to metro and train there"). A way down is a well: the ground's materials leave its rectangle out.
test('a ground material leaves the wells out, and only where wells are set',()=>{
 const m=new THREE.MeshStandardMaterial();let before=0;m.onBeforeCompile=s=>{before++;s.fragmentShader=s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n// earlier patch');};
 cutPits(m);const shader={uniforms:{},vertexShader:'#include <common>\nvoid main(){\n#include <begin_vertex>\n}',fragmentShader:'void main(){\n#include <clipping_planes_fragment>\n}'};m.onBeforeCompile(shader);
 assert.equal(before,1,'what the material did before still happens');assert.match(shader.fragmentShader,/\/\/ earlier patch/);
 assert.match(shader.vertexShader,/vPitWorld=\(modelMatrix\*vec4\(position,1\.0\)\)\.xyz;/);assert.match(shader.fragmentShader,/#ifdef GROUND_PITS[\s\S]*discard;[\s\S]*#endif/);assert.match(shader.fragmentShader,new RegExp(`uniform vec4 uPitA\\[${MAX_PITS}\\]`));
 assert.ok(shader.uniforms.uPitA&&shader.uniforms.uPitB&&shader.uniforms.uPitBox&&shader.uniforms.uPitN);assert.match(m.customProgramCacheKey(),/-pits$/);
 assert.ok(!('GROUND_PITS' in (m.defines||{})),'no well: the ground is whole and pays nothing');
 const n=setPits([{at:[10,20],yaw:0,half:[4,1.5]},{at:[-100,50],yaw:Math.PI/4,half:[3,1]}]);assert.equal(n,2);assert.ok('GROUND_PITS' in m.defines);assert.equal(shader.uniforms.uPitN.value,2);
 assert.ok(inPit(10,20)&&inPit(13.9,21.4)&&!inPit(14.1,20)&&!inPit(10,21.6),'the rectangle along its yaw');
 assert.ok(inPit(-100+2,50+2)&&!inPit(-100+2,50-2),'a well turned 45 degrees: along it, not across it');
 const b=shader.uniforms.uPitBox.value;assert.ok(b.x<-100&&b.z>10&&b.y<20&&b.w>50,'the box round all of them, tested first');
 setPits([]);assert.ok(!('GROUND_PITS' in m.defines));assert.ok(!inPit(10,20));
 assert.equal(setPits(Array.from({length:MAX_PITS+5},(_,i)=>({at:[i*50,0],yaw:0,half:[2,1]}))),MAX_PITS,'no more than the shader holds');setPits([]);
});

test('the game cuts both ground materials and the station hands its wells over',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),st=fs.readFileSync('src/station.js','utf8');
 assert.match(main,/cutPits\(ground\.material\);cutPits\(surfaceMaterial\);/);assert.match(main,/setPits\(st\.wells\)/);assert.match(st,/return \{group,obstacles,wells,people,doors,posters,eventPosters,stoneFaces,plates\};/);
 assert.match(st,/solidRing\(`station-well-\$\{n\}`/,'a well is closed to feet and wheels: the ground keeps its height there');
 const lc=fs.readFileSync('src/landcover.js','utf8'),prep=fs.readFileSync('src/main-parts.js','utf8');assert.match(lc,/cutLowerYard\(mat\);cutPits\(mat\);/,'lawns leave the wells out too');
 assert.match(prep,/data\.parks=data\.parks\.filter\(p=>!roofs\.has\(p\.id\)\)/,'a station roof mapped as a lawn is no lawn on the ground: it showed green in the well under the north roof');
});

test('a larger opening: the ground inside a convex outline is left out (a railway cutting), wells and cuts side by side',()=>{
 const m={defines:{}};cutPits(m);const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <clipping_planes_fragment>'};m.onBeforeCompile(shader);
 assert.match(shader.fragmentShader,/#ifdef GROUND_CUTS[\s\S]*if\(inside\)discard;[\s\S]*#endif/);assert.ok(shader.uniforms.uCutE&&shader.uniforms.uCutN&&shader.uniforms.uCutBox);assert.equal(shader.uniforms.uCutE.value.length,MAX_CUTS*CUT_EDGES);
 const square=[[0,0],[10,0],[10,10],[0,10]],tri=[[40,40],[50,40],[45,52]];
 assert.equal(setCuts([square]),1);assert.ok('GROUND_CUTS' in m.defines&&!('GROUND_PITS' in m.defines));assert.ok(inCut(5,5)&&inCut(.1,9.9)&&!inCut(-.1,5)&&!inCut(5,10.1)&&!inCut(45,45));
 assert.equal(setCuts([[...square].reverse(),tri]),2,'either way round');assert.ok(inCut(5,5)&&inCut(45,45)&&!inCut(41,51)&&!inCut(20,20));
 assert.equal(setPits([{at:[100,100],yaw:0,half:[2,1]}]),1);assert.ok('GROUND_CUTS' in m.defines&&'GROUND_PITS' in m.defines&&inPit(100,100)&&inCut(5,5));setPits([]);assert.ok('GROUND_CUTS' in m.defines&&!('GROUND_PITS' in m.defines));
 assert.equal(setCuts([[[0,0],[1,1]],Array.from({length:CUT_EDGES+1},(_,i)=>[Math.cos(i),Math.sin(i)])]),0,'not an outline, or more corners than the shader holds: left alone');assert.ok(!('GROUND_CUTS' in m.defines)&&!inCut(5,5));
 assert.equal(setCuts([square,tri,square]),MAX_CUTS);setCuts([]);assert.ok(!inCut(5,5));
});
