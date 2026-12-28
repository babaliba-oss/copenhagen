import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {litWindows,linkGlassSky,GLASS_SKY,GLASS_MIRROR} from '../src/night-windows.js';
import {DRESS,dressOf,createFacade} from '../src/facade-renderer.js';
import {normaliseFacade} from '../src/facade-data.js';

// Built fronts, first step (Daniel, 28 Dec 2026, of a page with one street of Zürich: "how did they make it so qualitative?"; and
// "more realistic, more convincing ... Ofc without compromising on speed and fluidity"): the fronts' glass mirrors the sky and the
// street, and flats have curtains and blinds behind their panes. No texture, no pass and no draw call more.
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8');

test('the fronts\' glass mirrors the sky: its colours and the sun are the sky\'s own, by reference',()=>{
 const sky={uZenith:{value:new THREE.Color(.1,.2,.6)},uHorizon:{value:new THREE.Color(.7,.8,.9)},uSunDir:{value:new THREE.Vector3(0,1,0)}};
 linkGlassSky(sky);assert.equal(GLASS_SKY.uGlassZenith.value,sky.uZenith.value,'the same colour object: it changes with the weather and the hour');assert.equal(GLASS_SKY.uGlassHorizon.value,sky.uHorizon.value);assert.equal(GLASS_SKY.uGlassSun.value,sky.uSunDir.value);
 sky.uZenith.value.setRGB(.02,.03,.08);assert.ok(GLASS_SKY.uGlassZenith.value.b<.1,'night falls on the glass too');
 assert.equal(linkGlassSky(null),GLASS_SKY,'no sky: the glass keeps what it had');
 assert.ok(GLASS_MIRROR.least>=.2&&GLASS_MIRROR.least<=.35,'square on, a pane is mostly what is behind it');assert.ok(GLASS_MIRROR.most>.85,'along the glass it is a mirror');assert.ok(GLASS_MIRROR.night<.5,'after dark the lit rooms are what one sees');
 assert.ok(GLASS_MIRROR.through>.4&&GLASS_MIRROR.through<.9,'a bright room or a display shows through');
});

test('the mirror is a few lines in the fronts\' own shader: before the fragment is written out, on glass only',()=>{
 const m=litWindows(new THREE.MeshStandardMaterial({vertexColors:true}),{attribute:'aGlass'}),shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
 m.onBeforeCompile(shader,null);const f=shader.fragmentShader;
 for(const u of ['uGlassZenith','uGlassHorizon','uGlassSun','uGlassMirror','uNight'])assert.ok(shader.uniforms[u],u);assert.equal(shader.uniforms.uGlassZenith,GLASS_SKY.uGlassZenith,'shared: one sky for every front');
 const at=f.indexOf('outgoingLight=mix(outgoingLight,gRefl,gK)'),out=f.indexOf('#include <opaque_fragment>');assert.ok(at>0&&out>at,'mixed in before the colour is written out');
 assert.ok(f.includes('if(vGlassW>.5&&uGlassMirror>0.)'),'on glass only: walls, frames and church glass (flagged under a half) are left alone');
 assert.ok(!/texture2D\([^)]*uGlass|sampler2D uGlass/.test(f),'no picture is read for it');assert.ok(f.includes('reflect(-gV,gN)')&&f.includes('viewMatrix'),'the mirror image\'s way, turned into the world');
 assert.ok(f.includes('vec3 gN=nonPerturbedNormal')&&!f.includes('reflect(-gV,normal)')&&f.includes('dot(gV,gN)'),'off the pane\'s own normal: the wall\'s grain turns the shaded one, and the mirror was frosted glass (the helper on ship 223, from 8 m)');
 assert.ok(/gFine=1\.-smoothstep\([^;]*fwidth\(gR\.y\)\*38\./.test(f)&&f.includes('mix(.82,.74+.26*step(.5,fract(gR.y*38.))'),'the far fronts\' window rows fade to their mean where they are finer than the screen');
 assert.match(m.customProgramCacheKey(),/lit-windows-mirror/,'its own program, shared by every front');
 assert.ok(read('../src/main.js').includes('linkGlassSky(sky.uniforms)'),'the game hands its sky over');
});

test('flats have something behind their panes: curtains, a blind, nets, or nothing',()=>{
 const n={curtains:0,blind:0,nets:0,none:0};for(let i=0;i<4000;i++){const k=dressOf(i*1.37,3+(i%7)*2.9);n[k||'none']++;}
 assert.ok(n.curtains>1300&&n.curtains<2000,'about four in ten with curtains: '+n.curtains);assert.ok(n.blind>300&&n.blind<700);assert.ok(n.nets>200&&n.nets<600);assert.ok(n.none>1100,'and many bare');
 assert.equal(dressOf(12.5,7.3),dressOf(12.5,7.3),'a window keeps what it has');assert.ok(DRESS.cloth.length>=5);
 // a front with dressed windows: more glass pieces than windows (a pane with curtains is three pieces in one plane), all in the pane's own plane
 const face={normal:{x:0,y:0,z:1},d:0,s0:0,s1:30,y0:0,y1:16,triangles:[{local:[[0,0],[30,0],[30,16]]},{local:[[0,0],[30,16],[0,16]]}]};
 const spec=normaliseFacade({wall:'#d9cfc0',storeys:5},16);
 const r=createFacade([face],spec);assert.ok(r.windows>=30,'windows: '+r.windows);const p=r.glass.attributes.position;let zmin=9,zmax=-9;for(let i=0;i<p.count;i++){zmin=Math.min(zmin,p.getZ(i));zmax=Math.max(zmax,p.getZ(i));}
 assert.ok(zmax-zmin<.02,'curtains and blinds lie in the panes\' plane: no layer before the glass to flicker ('+(zmax-zmin).toFixed(3)+')');assert.ok(p.count/6>r.windows*1.3,'panes in pieces: '+p.count/6+' quads for '+r.windows+' windows');
 const c=r.glass.attributes.color;let pale=0;for(let i=0;i<c.count;i++)if(c.getX(i)>.45&&c.getY(i)>.45)pale++;assert.ok(pale>p.count*.1,'cloth among the glass');
});
