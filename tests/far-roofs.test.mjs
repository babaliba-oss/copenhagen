import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {insetRing,roofShape,roofFor,simplerRing} from '../src/far-roofs.js';

// Roofs for the far city's stand-in houses (2026-12-22). Daniel, of the start screen on a computer: "Starting still
// looks cheap, very cheap". A stand-in was its footprint with a flat lid, its courtyards covered.
const rect=(x0,z0,x1,z1,cw=false)=>{const r=[x0,z0,x1,z0,x1,z1,x0,z1];if(!cw)return r;const o=[];for(let i=3;i>=0;i--)o.push(r[i*2],r[i*2+1]);return o;};
const twice=(f,m)=>{let a=0;for(let i=0,j=m-1;i<m;j=i++)a+=f[j*2]*f[i*2+1]-f[i*2]*f[j*2+1];return a;};
const part=(flat,hole=false)=>({flat,m:flat.length/2,s:twice(flat,flat.length/2)>0?1:-1,hole});

test('a ring moved inward is the same shape, smaller, whichever way it is wound',()=>{
 for(const cw of [false,true]){const f=rect(0,0,10,30,cw),s=twice(f,4)>0?1:-1,r=insetRing(f,4,s,2);
  const xs=[0,2,4,6].map(i=>r[i]),zs=[1,3,5,7].map(i=>r[i]);assert.deepEqual([Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)].map(v=>+v.toFixed(6)),[2,8,2,28]);
  const out=insetRing(f,4,s,-2),ox=[0,2,4,6].map(i=>out[i]);assert.deepEqual([Math.min(...ox),Math.max(...ox)].map(v=>+v.toFixed(6)),[-2,12],'a negative inset moves it outward: a yard\'s ring, into the house');}
});

test('no ring where the inset would turn the shape over: too deep, a cut corner shorter than the inset eats, a spike',()=>{
 assert.equal(insetRing(rect(0,0,10,30),4,1,5.5),null,'deeper than half the house');
 const cut=[0,0,9,0,10,1,10,30,0,30],s=twice(cut,5)>0?1:-1;assert.equal(insetRing(cut,5,s,3),null,'a corner cut off over 1.4 m, a 3 m inset: that side would turn round');
 assert.ok(insetRing(cut,5,s,.4),'a small inset passes it');
 const step=[0,0,10,0,10,10,11,10,11,30,0,30];assert.ok(insetRing(step,6,twice(step,6)>0?1:-1,3),'a step in a wall is no trouble: it moves in whole');
 const spike=[0,0,20,0,20,20,10,1,0,20];assert.equal(insetRing(spike,5,twice(spike,5)>0?1:-1,1),null);
 assert.equal(insetRing(new Array(130).fill(0),65,1,1),null,'more corners than are worth checking');
});

test('the ridge lies nearly at the middle of the house, at about 32 degrees, never more than 40% of its height',()=>{
 const a=roofShape(300,80,14);assert.ok(Math.abs(a.inset-4.6)<1e-9,'a house 10 m deep: 4.6 m in, a ridge 0.8 m wide');assert.ok(Math.abs(a.rise-4.6*.62)<1e-9);
 assert.ok(Math.abs(roofShape(300,80,5).rise-2)<1e-9,'a low house: 40% of it');
 assert.equal(roofShape(3000,220,30).inset,7,'a department store: 7 m of slope round a flat top');
 const yard=roofShape(60*60-36*36,240+144,18);assert.ok(yard.inset>5&&yard.inset<6.5,`a house 12 m deep round a yard: ${yard.inset.toFixed(2)} m`);
});

test('a house gets its ridge ring; a house round a yard slopes to the street and to the yard; a shed keeps its lid',()=>{
 const house=roofFor([part(rect(0,0,10,30))],300,80,14);assert.equal(house.rings.length,1);assert.ok(house.rise>2.5);
 const block=roofFor([part(rect(0,0,60,60)),part(rect(12,12,48,48,true),true)],60*60-36*36,384,18);
 assert.equal(block.rings.length,2);const o=block.rings[0],y=block.rings[1],d=block.inset;
 assert.ok(Math.abs(Math.min(o[0],o[2],o[4],o[6])-d)<1e-6,'the outline moved in');assert.ok(Math.abs(Math.min(y[0],y[2],y[4],y[6])-(12-d))<1e-6,'the yard\'s ring moved out, into the house');
 assert.ok(12-d>d,'and the two do not meet: a ridge strip between them');
 assert.equal(roofFor([part(rect(0,0,3,5))],15,16,6),null,'a shed');assert.equal(roofFor([part(rect(0,0,10,30))],300,80,4),null,'a low wing');
 const thin=roofFor([part(rect(0,0,30,30)),part(rect(1,1,29,29,true),true)],30*30-28*28,232,12);assert.ok(thin.inset<.5,'walls 1 m deep round a yard: the full inset would push the yard\'s ring through the outline\'s, so half of it');
});

test('the small steps of a footprint are left out before the roof is made, the real corners kept',()=>{
 const f=[0,0,10,0,10,10,10.3,10,10.3,30,0,30],r=simplerRing(f,6);assert.equal(r.m,4,'a 0.3 m step goes');
 const g=[0,0,10,0,10,10,12,10,12,30,0,30];assert.equal(simplerRing(g,6).m,6,'a 2 m step stays');
 assert.equal(simplerRing(rect(0,0,5,5),4).m,4);
});

test('nine in ten of the city\'s houses that are big enough take a roof',()=>{
 const c=JSON.parse(gunzipSync(readFileSync(new URL('../public/cities/copenhagen/city.pack',import.meta.url))));let big=0,ok=0,yards=0;
 for(const b of c.buildings){if(!b.rings[0]||b.rings[0].length<4)continue;const parts=[];let area=0,outline=0;
  for(let q=0;q<b.rings.length;q++){const ring=b.rings[q];let m=ring.length;if(m>1&&ring[0][0]===ring[m-1][0]&&ring[0][1]===ring[m-1][1])m--;if(m<3){if(!q)break;continue;}
   let flat=[];for(let i=0;i<m;i++)flat.push(ring[i][0],ring[i][1]);({flat,m}=simplerRing(flat,m));const tw=twice(flat,m);let len=0;for(let i=0,j=m-1;i<m;j=i++)len+=Math.hypot(flat[i*2]-flat[j*2],flat[i*2+1]-flat[j*2+1]);
   if(Math.abs(tw)<1e-6){if(!q)break;continue;}if(q&&Math.abs(tw)<24)continue;parts.push({flat,m,s:tw>0?1:-1,hole:q>0});area+=(q?-1:1)*Math.abs(tw)/2;outline+=len;}
  if(!parts.length||area<18)continue;const h=Math.max(3,(b.height>2?Math.min(60,b.height):12)-.6);if(h<4.5)continue;big++;const r=roofFor(parts,area,outline,h);if(r){ok++;if(parts.length>1)yards++;}}
 assert.ok(big>15000,`${big} houses big enough`);assert.ok(ok/big>.85,`${(ok/big*100).toFixed(0)}% roofed`);assert.ok(yards>150,`${yards} of them round a yard`);
});

test('the far city is built with them: shared corners, courtyards open, windows on the walls',()=>{
 const src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),far=src.slice(src.indexOf('function createFarCity('),src.indexOf('// Building materials: keep one already-compiled material'));
 assert.match(far,/const roof=roofFor\(parts,area,outline,h\),eave=roof\?top-roof\.rise:top,/);assert.match(far,/\(\{flat,m\}=simplerRing\(flat,m\)\);/);
 assert.match(far,/g\.setIndex\(new THREE\.BufferAttribute\(I\.slice\(0,n\),1\)\);/,'indexed');assert.match(far,/g\.setAttribute\('aWall',new THREE\.BufferAttribute\(W\.slice\(0,v\*2\),2\)\);/);
 assert.match(far,/const tri=earcut\(lid,yards\.length\?yards:undefined\);/,'the lid has its yards cut out');
 assert.match(far,/\.replace\('#include <color_fragment>',FAR_WINDOWS\)/);assert.match(src,/const FAR_WINDOWS=`#include <color_fragment>\nif\(vWall\.y>55\.\)\{/,'on walls 5.5 m and taller');
 assert.match(far,/customProgramCacheKey=\(\)=>'far-city2'/);
});
