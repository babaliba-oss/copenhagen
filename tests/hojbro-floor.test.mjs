import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {HOJBRO_FLOOR,floorRows,floorTriangles,createHojbroFloor} from '../src/copenhagen/hojbro-floor.js';
import {AMAGERTORV} from '../src/copenhagen/amagertorv.js';
import {SCANS} from '../src/scan-materials.js';

// Højbro Plads is granite setts from wall to wall (street view at 5 and 11 Højbro Plads, Oct 2024); it stood in the same
// pale slabs as every pavement. "more details, more textures" (Daniel, 28 Dec 2026).
const area=([a,b,c])=>Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;

test('the floor runs from front to front, with no hole and no overlap',()=>{
 const F=HOJBRO_FLOOR,rows=floorRows(),tris=floorTriangles();
 for(const side of [F.west,F.east])for(let i=0;i<side.length;i++){const p=side[i];assert.ok(p[2]>p[0],'a side goes south');if(i)assert.equal(p[0],side[i-1][2],'its pieces follow one another');}
 assert.equal(F.west[0][0],F.east[0][0]);assert.equal(F.west.at(-1)[2],F.east.at(-1)[2]);assert.equal(F.west.at(-1)[2],235,'down to the quay street\'s kerb');
 let byRows=0;for(let r=0;r+1<rows.length;r++){const A=rows[r],B=rows[r+1];assert.ok(A.e-A.w>-1e-9,'east of its west edge at z '+A.z);if(A.strip===B.strip)byRows+=((A.e-A.w)+(B.e-B.w))/2*(B.z-A.z);}
 const byTris=tris.reduce((s,t)=>s+area(t),0);assert.ok(Math.abs(byTris-byRows)<.5,`${byTris.toFixed(1)} m2 in triangles, ${byRows.toFixed(1)} m2 between the sides`);assert.ok(byRows>4200&&byRows<5200,'the square and the wedge east of the fountain: '+byRows.toFixed(0)+' m2');
 // every triangle between its strip's own sides
 const at=(side,z)=>{const s=side.filter(p=>z>=p[0]-1e-9&&z<=p[2]+1e-9);return s.map(p=>p[1]+(p[3]-p[1])*(z-p[0])/(p[2]-p[0]));};
 for(const t of tris)for(const [x,z] of t){assert.ok(x>=Math.min(...at(F.west,z))-1e-6&&x<=Math.max(...at(F.east,z))+1e-6,`inside at ${x},${z}`);}
 // the patterned granite keeps its square: nothing of the setts west of its east edge north of its south edge
 const east=AMAGERTORV.quad[1][0];for(const t of tris)for(const [x,z] of t)assert.ok(!(x<east-.11&&z<146.3-1e-6),'on the granite at '+x.toFixed(1)+','+z.toFixed(1));
 assert.ok(F.west[1][1]<east&&east-F.west[1][1]<=.15,'the wedge begins a hand onto the granite\'s east edge: with a gap of 20 cm between them a strip of pale slabs showed (the helper on ship 228)');
 const lane=F.east.find(p=>p[0]===175.3);assert.ok(lane[1]>267&&lane[3]>267,'into the lane\'s mouth by the bank, past the two houses\' pavement corners');
 // under the fronts (the pack's outlines): the west row at z 180 stands at x 220.1, the east row at z 195 at x 267.0
 const w=rows.find(r=>Math.abs(r.z-180)<1.1),e=rows.find(r=>Math.abs(r.z-195)<1.1);assert.ok(w.w<220.1-.3*1&&w.w>218.5);assert.ok(e.e>267.0&&e.e<268.6);
});

test('one mesh in the setts scan, face up, over the tiles\' own setts',()=>{
 const ground=(x,z)=>1.2-z*.004,k=createHojbroFloor(ground),m=k.group.children[0];assert.equal(k.group.children.length,1);assert.equal(m.name,'Højbro Plads: the setts');
 const p=m.geometry.attributes.position,n=m.geometry.attributes.normal;assert.ok(m.geometry.attributes.uv&&m.geometry.attributes.color);assert.equal(p.count,k.count.triangles*3);assert.ok(k.count.triangles>1500&&k.count.triangles<4500,'cheap: '+k.count.triangles);
 for(let i=0;i<p.count;i++){assert.ok(Math.abs(p.getY(i)-(ground(p.getX(i),p.getZ(i))+HOJBRO_FLOOR.lift))<1e-4);assert.ok(n.getY(i)>.99,'face up');}
 assert.ok(HOJBRO_FLOOR.lift>.07&&HOJBRO_FLOOR.lift<=.1,'over the ground tiles\' setts (7 cm over the terrain), by no more than a walker\'s sole');
 assert.equal(m.material.name,'Scanned setts');assert.ok(SCANS.setts);assert.ok(m.material.polygonOffset&&m.material.polygonOffsetFactor<0);assert.equal(m.castShadow,false);assert.equal(m.receiveShadow,true);
 const main=fs.readFileSync('src/main.js','utf8');assert.match(main,/const hf=createHojbroFloor\(groundAt\);cityModel\.add\(hf\.group\)/);
});

test('a start without shadows: the sun casts none from the first frame',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),on=main.indexOf('renderer.shadowMap.enabled=!('),sun=main.indexOf('sun.castShadow=renderer.shadowMap.enabled;');
 assert.ok(on>0&&sun>on,'set after the renderer knows whether shadows are drawn');assert.ok(!/sun\.castShadow=true;/.test(main));
 assert.match(main,/\(\)=>\{if\(!sun\.shadow\.map\)\{sun\.castShadow=false;return;\}shadowsHeld=true;/,'the governor\'s step finds nothing to switch off there');
});

// "The Stork Fountain's water reads as a glass box round the stem" (the helper on ship 226): the water off the bowl's rim
// was one even veil. Now a picture of broken streaks lies on it and runs down.
test('the Stork Fountain\'s falling water is strands that run, where there is a page to draw them',async()=>{
 const {HOJBRO,fallStrands,createHojbroPlads}=await import('../src/copenhagen/hojbro-plads.js');
 assert.equal(fallStrands(),null,'no canvas here: the veil stays as it was');assert.ok(HOJBRO.fountain.strands>.5&&HOJBRO.fountain.strands<=1&&HOJBRO.fountain.fallSpeed>.4&&HOJBRO.fountain.fallSpeed<2);
 const veil=createHojbroPlads(()=>0).group.getObjectByName('Højbro Plads: the fountain\'s falling water');assert.ok(veil&&veil.material.transparent&&veil.material.depthWrite===false);assert.equal(veil.material.opacity,HOJBRO.fountain.veil);
 const src=fs.readFileSync('src/copenhagen/hojbro-plads.js','utf8');assert.match(src,/veil\.material\.map=strands;veil\.material\.opacity=F\.strands;/);assert.match(src,/veil\.onBeforeRender=\(\)=>\{strands\.offset\.y=/);
});
