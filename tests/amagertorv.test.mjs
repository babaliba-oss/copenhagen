// Amagertorv's patterned granite (round 62, 28 Dec 2026): a pattern of our own over the whole square, cut clean at its edges.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {AMAGERTORV,amagertorvStones,stoneOf,createAmagertorv} from '../src/copenhagen/amagertorv.js';
import {SCANS} from '../src/scan-materials.js';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');

test('every stone belongs to one hexagon of three lozenges: two stones of each tone round its middle',()=>{
 const hex=new Map();for(let j=-6;j<=6;j++)for(let i=-6;i<=6;i++)for(const up of [true,false]){const s=stoneOf(i,j,up),[ci,cj]=s.centre;assert.equal(((ci-cj)%3+3)%3,0,'a hexagon\'s middle');const k=ci+','+cj;if(!hex.has(k))hex.set(k,[0,0,0]);hex.get(k)[s.tone]++;}
 const whole=[...hex.values()].filter(v=>v[0]+v[1]+v[2]===6);assert.ok(whole.length>20);for(const v of whole)assert.deepEqual(v,[2,2,2]);
});

test('the square is covered from front to front and cut clean at its four edges',()=>{
 const A=AMAGERTORV,q=A.quad,stones=amagertorvStones();assert.ok(stones.length>1500&&stones.length<6000,String(stones.length));
 const side=(k,x,z)=>{const [ax,az]=q[k],[bx,bz]=q[(k+1)%4];return ((bx-ax)*(z-az)-(bz-az)*(x-ax))/Math.hypot(bx-ax,bz-az);};
 let area=0;const tones=[0,0,0,0];for(const [poly,tone] of stones){tones[tone]++;for(const [x,z] of poly)for(let k=0;k<4;k++)assert.ok(side(k,x,z)>-1e-6,'inside the square');
  for(let n=1;n+1<poly.length;n++)area+=Math.abs((poly[n][0]-poly[0][0])*(poly[n+1][1]-poly[0][1])-(poly[n][1]-poly[0][1])*(poly[n+1][0]-poly[0][0]))/2;}
 const quadArea=Math.abs(q.reduce((s,[x,z],i)=>{const [u,v]=q[(i+1)%4];return s+x*v-u*z;},0))/2;assert.ok(Math.abs(area-quadArea)<.5,`no hole and no overlap: ${area.toFixed(1)} of ${quadArea.toFixed(1)} m2`);
 assert.ok(tones[0]>300&&tones[1]>300&&tones[2]>300&&tones[3]>60&&tones[3]<tones[0],'three greys, and a red-grey among the pale: '+tones);
 // its long sides lie inside the houses' fronts (the pack's outlines: the north row from (224.5,112.1) to (144.7,130.8), the south row at z 145.4 to 146.8)
 const north=x=>112.09+(130.76-112.09)*(224.48-x)/(224.48-144.74);for(const x of [150,180,220])assert.ok(q[0][1]+(q[1][1]-q[0][1])*(x-q[0][0])/(q[1][0]-q[0][0])<north(x)-.2,'under the north fronts at '+x);
 assert.ok(q[2][1]>145.9&&q[3][1]>147.2,'under the south fronts');
});

test('built as one mesh in scanned granite, face up, a few centimetres over the ground it follows',()=>{
 const ground=(x,z)=>.5+x*.001,k=createAmagertorv(ground),m=k.group.children[0];assert.equal(k.group.children.length,1);assert.equal(m.name,'Amagertorv: the patterned granite');
 const p=m.geometry.attributes.position,n=m.geometry.attributes.normal;assert.ok(m.geometry.attributes.uv&&m.geometry.attributes.color);assert.equal(p.count,k.count.triangles*3);assert.ok(k.count.triangles<8000,'cheap: '+k.count.triangles);
 for(let i=0;i<p.count;i++){assert.ok(Math.abs(p.getY(i)-(ground(p.getX(i),p.getZ(i))+AMAGERTORV.lift))<1e-4);assert.ok(n.getY(i)>.99,'face up');}
 assert.equal(m.material.name,'Scanned granite');assert.ok(SCANS.granite&&SCANS.granite.size[0]>SCANS.slab.size[0],'the granite scan, laid larger than for slabs: its joints are few under the pattern');
 assert.ok(AMAGERTORV.lift>.07&&AMAGERTORV.lift<=.1,'over the ground tiles\' own paving (5 cm over the terrain, 7 cm where setts lie), by no more than a walker\'s sole');assert.ok(m.material.polygonOffset);assert.ok(!m.castShadow&&m.receiveShadow);
 const main=read('../src/main.js');assert.match(main,/const am=createAmagertorv\(groundAt\);cityModel\.add\(am\.group\);/);assert.ok(main.indexOf('createAmagertorv(groundAt)')>main.indexOf("if(city.id==='copenhagen'){const hp=createHojbroPlads"),'today\'s Copenhagen only');
});
