import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {fillRoadScraps,fillPavingSlivers,SCRAP,SLIVER,ISLAND_Y} from '../src/surface-tiles.js';

// Seen in a check picture by the Round Tower's corner, 29 Dec 2026: a dark sliver of asphalt 2.5 m long on the walking
// street's slabs and two hair lines beside it. The city's surface map has such scraps of carriageway inside paving all
// over (the rule fills 4,539 in the 593 tiles); the game draws each as the paving it lies in.
const P=[.05,.738,.716,.638],R=[.07,.2,.2,.2],LAWN=[.03,.3,.5,.2];
const tri=(pts,[y,r,g,b])=>pts.flatMap(([x,z])=>[x,y,z,r,g,b]),quad=(x0,z0,x1,z1,c)=>[...tri([[x0,z0],[x1,z0],[x1,z1]],c),...tri([[x0,z0],[x1,z1],[x0,z1]],c)];
const at=(a,x,z)=>{let best=-1;for(let k=0;k<a.length;k+=18){if(best>=0&&a[k+1]<=a[best+1])continue;const ax=a[k],az=a[k+2],bx=a[k+6],bz=a[k+8],cx=a[k+12],cz=a[k+14],d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz),u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d;if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)best=k;}return best<0?null:[a[best+1],a[best+3],a[best+4],a[best+5]].map(v=>+v.toFixed(3));};

test('a scrap of carriageway in the paving is drawn as the paving it lies in',()=>{
 const a=new Float32Array([...quad(0,0,20,20,P),...tri([[5,5],[7,5],[5,5.6]],R),...tri([[10.2,10],[13,10],[10.2,10.05]],R)]); // 0.6 m2, and a hair line 2.8 m long
 assert.deepEqual(at(a,5.3,5.2),R.map(v=>+v.toFixed(3)));
 assert.equal(fillRoadScraps(a),2);
 assert.deepEqual(at(a,5.3,5.2),P.map(v=>+v.toFixed(3)),'the level and the colour of the slabs round it');assert.deepEqual(at(a,11,10.01),P.map(v=>+v.toFixed(3)));
 assert.equal(fillRoadScraps(a),0,'nothing left to do a second time');
 // a hair line along a scrap's edge, a polygon of its own with no corner in common: it has carriageway beside it until the scrap is filled
 const two=new Float32Array([...quad(0,0,20,20,P),...tri([[5.3,5],[7,5],[5.3,5.6]],R),...tri([[5,4.4],[7.4,4.99],[5,4.99]],R)]);
 assert.equal(fillRoadScraps(two),2,'both, whichever comes first in the file');assert.deepEqual(at(two,5.2,4.9),P.map(v=>+v.toFixed(3)));
 const other=new Float32Array([...quad(0,0,20,20,P),...tri([[5,4.4],[7.4,4.99],[5,4.99]],R),...tri([[5.3,5],[7,5],[5.3,5.6]],R)]);assert.equal(fillRoadScraps(other),2);
});

test('what is no scrap stays carriageway',()=>{
 const big=new Float32Array([...quad(0,0,20,20,P),...tri([[5,5],[9,5],[5,7.2]],R)]); // 4.4 m2: an asphalt pad, and the kerbs' own measure of a scrap is 3 m2
 assert.equal(fillRoadScraps(big),0);assert.deepEqual(at(big,6,5.5),R.map(v=>+v.toFixed(3)));
 assert.equal(SCRAP,3);assert.match(readFileSync(new URL('../scripts/kerb-edges.mjs',import.meta.url),'utf8'),/export const EDGE=\{[^}]*\bloop:3,/,'the kerbs lay no ring round less than this either');
 // a corner of a street: a small triangle joined to the carriageway by its corners is part of it
 const street=new Float32Array([...quad(0,0,20,20,P),...quad(0,8,20,12,R),...tri([[4,8],[5,8],[4,7.4]],R)]);
 assert.equal(fillRoadScraps(street),0);assert.deepEqual(at(street,4.2,7.8),R.map(v=>+v.toFixed(3)));
 // lying against the carriageway with no corner in common (two polygons of the map side by side)
 const beside=new Float32Array([...quad(0,0,20,20,P),...quad(0,8,20,12,R),...tri([[4.3,8],[5.1,8],[4.3,7.4]],R)]);
 assert.equal(fillRoadScraps(beside),0);
 // at the edge of the file: what lies beyond is in the next file, not known here
 const edge=new Float32Array([...quad(0,0,20,20,P),...tri([[19,5],[20,5],[20,9]],R)]);
 assert.equal(fillRoadScraps(edge),0);
 // setts in a lawn are a path's end, not a scrap in paving
 const lawn=new Float32Array([...quad(0,0,20,20,LAWN),...tri([[5,5],[7,5],[5,5.6]],R)]);
 assert.equal(fillRoadScraps(lawn),0);
});

test('the sliver by the Round Tower is slabs, and the tile is built from the filled data',()=>{
 let b=readFileSync(new URL('../public/cities/copenhagen/surfaces/-1_-1.bin.pack',import.meta.url));if(b[0]===31&&b[1]===139)b=gunzipSync(b);
 const a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)),near=[];
 for(let k=0;k<a.length;k+=18)if(Math.hypot((a[k]+a[k+6]+a[k+12])/3+52.4,(a[k+2]+a[k+8]+a[k+14])/3+152.8)<6)near.push(...a.subarray(k,k+18));
 const before=at(near,-52.4,-152.8);assert.ok(before[0]>.065&&before[1]<.55,`carriageway in the file (${before})`);
 const t0=performance.now(),n=fillRoadScraps(a),ms=performance.now()-t0;
 assert.ok(n>=5&&n<200,`${n} scraps filled in this tile`);assert.ok(ms<400,`${ms.toFixed(0)} ms`);
 const after=[];for(let k=0;k<a.length;k+=18)if(Math.hypot((a[k]+a[k+6]+a[k+12])/3+52.4,(a[k+2]+a[k+8]+a[k+14])/3+152.8)<6)after.push(...a.subarray(k,k+18));
 assert.deepEqual(at(after,-52.4,-152.8),[.05,.738,.716,.638],'the slabs\' level and colour');
 for(let x=-53.8;x<=-50.6;x+=.05)for(let z=-153.6;z<=-152;z+=.05){const c=at(after,x,z);assert.ok(c&&!(c[0]>.065&&c[1]<.55),`no outline left round it at ${x.toFixed(2)},${z.toFixed(2)}`);} // the hair lines along its edges went in the second pass
 for(const [x,z] of [[-54.5,-153.2],[-57.9,-154.7]]){const c=at(after,x,z);assert.ok(c&&!(c[0]>.065&&c[1]<.55),`no hair line at ${x},${z} (${c})`);}
 assert.match(readFileSync(new URL('../src/surface-tiles.js',import.meta.url),'utf8'),/export function buildSurfaceTile\(floats,water,bridges=bridgeDecks,raised=raisedRings\(\),setts=settSquares\)\{\n fillRoadScraps\(floats\);fillPavingSlivers\(floats\);settPaving\(floats,setts\);floats=underRaisedDecks\(floats,raised\);/);
});

// Round 78, the other way round: a pale wedge of paving beyond a kerb's corner at (-507,-662), a hair line down a street, a
// sliver across a cycle crossing's squares. Looked at from above before the rule was written: what is compact is real.
test('a thin sliver of paving in the carriageway is drawn as the carriageway; what is compact, an island or hidden stays',()=>{
 const ISL=[ISLAND_Y,.578,.552,.491],isR=c=>c[0]===+R[0].toFixed(3)&&c[1]===+R[1].toFixed(3);assert.equal(SLIVER,.3);
 // a carriageway with holes: four strips round each piece
 const frame=(x0,z0,x1,z1,hx0,hz0,hx1,hz1)=>[...quad(x0,z0,x1,hz0,R),...quad(x0,hz1,x1,z1,R),...quad(x0,hz0,hx0,hz1,R),...quad(hx1,hz0,x1,hz1,R)];
 const thin=new Float32Array([...frame(0,0,20,20,5,5,9,5.25),...quad(5,5,9,5.25,P)]); // 4 m by 25 cm
 assert.equal(fillPavingSlivers(thin),1);assert.ok(isR(at(thin,7,5.1)),'asphalt now');assert.equal(fillPavingSlivers(thin),0);
 const disc=new Float32Array([...frame(0,0,20,20,5,5,6.3,6.3),...quad(5,5,6.3,6.3,P)]); // 1.7 m2, 1.3 m across: a slab disc in a square's setts, a plinth
 assert.equal(fillPavingSlivers(disc),0);assert.deepEqual(at(disc,5.6,5.6),P.map(v=>+v.toFixed(3)));
 const isl=new Float32Array([...frame(0,0,20,20,5,5,9,5.25),...quad(5,5,9,5.25,ISL)]); // a mapped island's class: the kerbs ring it
 assert.equal(fillPavingSlivers(isl),0);
 const hidden=new Float32Array([...quad(0,0,20,20,R),...quad(5,5,9,5.25,P)]); // under the carriageway: not seen, not touched
 assert.equal(fillPavingSlivers(hidden),0);assert.equal(hidden[18*2+1],Math.fround(P[0]));
 const tongue=new Float32Array([...frame(0,0,9,20,5,5,9,5.25).slice(0,108),...quad(5,5,9,5.25,P),...quad(9,0,20,20,P)]); // its end lies against a pavement (no corner in common): the pavement's own tip, not a sliver in the carriageway
 assert.equal(fillPavingSlivers(tongue),0);
 // the real one: the wedge beyond the kerb's corner
 let f=readFileSync(new URL('../public/cities/copenhagen/surfaces/-2_-3.bin.pack',import.meta.url));if(f[0]===31&&f[1]===139)f=gunzipSync(f);
 const t=new Float32Array(f.buffer.slice(f.byteOffset,f.byteOffset+f.byteLength));fillRoadScraps(t);
 const cut=()=>{const o=[];for(let k=0;k<t.length;k+=18)if(Math.hypot((t[k]+t[k+6]+t[k+12])/3+507,(t[k+2]+t[k+8]+t[k+14])/3+662.4)<8)o.push(...t.subarray(k,k+18));return o;};
 const was=cut();let pale=0,dark=0;for(let x=-510;x<=-504;x+=.1)for(let z=-665.5;z<=-659.5;z+=.1){const c=at(was,x,z);if(c&&c[0]>.065&&c[0]<.075&&c[1]<.55)dark++;else if(c)pale++;}
 const n=fillPavingSlivers(t);assert.ok(n>=1&&n<60,`${n} slivers in this tile`);
 const now=cut();let pale2=0,dark2=0;for(let x=-510;x<=-504;x+=.1)for(let z=-665.5;z<=-659.5;z+=.1){const c=at(now,x,z);if(c&&c[0]>.065&&c[0]<.075&&c[1]<.55)dark2++;else if(c)pale2++;}
 assert.ok(dark2>dark+40,`the wedge is asphalt: ${dark2-dark} more of 3,721 points`);assert.ok(pale2>pale*.9,'and the pavement beside it is whole');
});

