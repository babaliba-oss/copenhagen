import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {kerbPads,ears,ISLAND} from '../scripts/kerb-pads.mjs';
import {expandCity} from '../src/city-pack.js';
import {expandMobility} from '../src/mobility-pack.js';
import {prepareGraph,routePoint} from '../src/mobility.js';

// Kerb rings lying in the road with the road's own surface inside (540,-439 and seven more round one junction), and
// wedges of asphalt on the pavement side of a kerb (834,-595, by a church): seen in the coverage drive's frames, 2026-12-25.
const A=[0x48/255,0x56/255,0x50/255],P=[.74,.72,.64],V=[.58,.56,.49];
const quad=(x0,z0,x1,z1,y,c)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z0],[x1,z1],[x0,z1]].flatMap(([x,z])=>[x,y,z,...c]);
const at=(a,x,z)=>{let best=null;for(let i=0;i+17<a.length;i+=18){const ax=a[i],az=a[i+2],bx=a[i+6],bz=a[i+8],cx=a[i+12],cz=a[i+14],d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-12)continue;const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d;if(u>=0&&v>=0&&u+v<=1&&(!best||a[i+1]>best[0]))best=[a[i+1],a[i+3]];}return best;}; // [height, red] of what lies on top
const areaOf=t=>t.reduce((s,[a,b,c])=>s+Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2,0);

test('a simple polygon is cut into triangles of the same area, whichever way round it is given',()=>{
 const square=[[0,0],[2,0],[2,2],[0,2],[0,0]],ell=[[0,0],[2,0],[2,1],[1,1],[1,2],[0,2]];
 assert.equal(ears(square).length,2);assert.ok(Math.abs(areaOf(ears(square))-4)<1e-9);
 assert.equal(ears(ell).length,4);assert.ok(Math.abs(areaOf(ears(ell))-3)<1e-9);
 assert.ok(Math.abs(areaOf(ears([...ell].reverse()))-3)<1e-9);
 assert.equal(ears([[0,0],[1,0],[2,0]]),null);
});

test('asphalt behind a kerb row takes the paving beside it, a kerbed pad in the road gets an island, and the driven road stays',()=>{
 const tile=new Float32Array([
  ...quad(20,100,200,112,.07,A),              // the road, a lane along z = 103
  ...quad(20,94,200,100,.045,P),...quad(20,112,200,118,.045,P), // its pavements
  ...quad(60,112.3,63,113.5,.068,A),          // a wedge of carriageway on the pavement side of the kerb: becomes paving
  ...quad(80,111.5,83,113.5,.068,A),          // one whose triangles run on under the kerb into the road: left
  ...quad(120,112,123,113.5,.068,A),          // a bay where the kerb row has a gap: the lanes reach it, it stays
  ...quad(150,112.3,160,117,.068,A),          // 47 m2 behind the kerb: a bay or a yard, stays
  ...quad(100.3,105.3,102.9,107.9,.07005,A),...quad(99.9,105.1,100.3,106.2,.085,V), // carriageway of its own in a kerb ring with a gap, pavement in the gap: an island
  ...quad(230,190,260,210,.045,P),...quad(240,200,243,201.5,.068,A)]); // asphalt by a kerb in a yard, no lane near: stays
 const kerbs=[[[20,112],[100,112]],[[140,112],[200,112]],[[20,100],[200,100]],[[239,199.9],[244,199.9]],
  [[100,105],[103,105],[103,108],[100,108],[100,106.2]], // a ring that ends 1.2 m short of where it began
  [[40,107],[43,107],[43,110],[40,110],[40,107]]]; // a closed row in the road, clear of the lane: a kerbed pad
 const lanes=[];for(let x=20;x<=200;x+=.5)lanes.push([x,103]);
 const r=kerbPads(k=>k==='0_0'?tile:null,['0_0'],kerbs,lanes),out=r.changed.get('0_0');assert.ok(out,'the tile changed');
 assert.equal(r.tris,4);assert.ok(Math.abs(r.area-3.6-2.6*2.6)<.01,String(r.area));
 const wedge=at(out,61.5,113);assert.ok(Math.abs(wedge[0]-.045)<1e-6&&Math.abs(wedge[1]-P[0])<1e-6,'the wedge is paving now');
 const ringed=at(out,101.5,106.5);assert.ok(Math.abs(ringed[0]-ISLAND[0])<1e-6&&Math.abs(ringed[1]-ISLAND[1])<1e-6,'the carriageway in the ring with a gap is an island, not the pavement at its gap');
 assert.ok(Math.abs(at(out,81.5,113)[0]-.068)<1e-6,'the piece that runs on under the kerb is as it was');
 assert.ok(Math.abs(at(out,121.5,113)[0]-.068)<1e-6,'the bay the lanes reach is as it was');
 assert.ok(Math.abs(at(out,155,115)[0]-.068)<1e-6,'the large piece is as it was');
 assert.ok(Math.abs(at(out,241.5,200.7)[0]-.068)<1e-6,'asphalt in a yard is as it was');
 assert.ok(Math.abs(at(out,100,103)[0]-.07)<1e-6&&Math.abs(at(out,100,103)[1]-A[0])<1e-6,'the road is the road');
 // the pad: two triangles added at the end, an island cut to the kerb row
 assert.equal(r.added,2);assert.equal(out.length,tile.length+36);assert.equal(r.pads.filter(p=>p.done).length,1);
 const pad=at(out,41.5,108.5);assert.ok(Math.abs(pad[0]-ISLAND[0])<1e-6&&Math.abs(pad[1]-ISLAND[1])<1e-6,'an island lies in the kerb ring');
 assert.ok(Math.abs(at(out,39.5,108.5)[0]-.07)<1e-6&&Math.abs(at(out,43.5,108.5)[0]-.07)<1e-6,'and nowhere outside it');
 for(let i=0;i<tile.length;i++)if(i%6!==1&&i%6<3)assert.equal(out[i],tile[i]); // no corner moved sideways, nothing dropped
 const again=kerbPads(k=>k==='0_0'?out:null,['0_0'],kerbs,lanes);assert.equal(again.tris,0);assert.equal(again.added,0,'run again: nothing left to do');
});

test('Copenhagen: the kerb ring at 540,-439 holds a paved island and the wedges beyond the kerb at 833,-594 are paving',()=>{
 const root=new URL('../public/cities/copenhagen/',import.meta.url),gz=f=>{let b=readFileSync(f);if(b[0]===0x1f)b=gunzipSync(b);return b;};
 const cache=new Map(),get=k=>{if(!cache.has(k)){const f=new URL(`surfaces/${k}.bin.pack`,root);let a=null;if(existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);};
 const kerbs=expandCity(JSON.parse(gz(new URL('city.pack',root)))).kerbs.map(k=>{const pts=[];let x=0,z=0;for(let i=0;i+1<k.length;i+=2){x+=k[i];z+=k[i+1];pts.push([x/100,z/100]);}return pts;});
 const lanes=[];for(const e of prepareGraph(expandMobility(JSON.parse(readFileSync(new URL('mobility.json',root),'utf8'))).roads).edges){if(e.crossing)continue;for(const off of new Set([e.lane,...(e.laneOffsets||[])]))for(let s=0;s<=e.length;s+=.5){const p=routePoint(e,s,off);lanes.push([p.x,p.z]);}}
 const island=at(get('1_-2'),540.1,-439.3);assert.ok(Math.abs(island[0]-ISLAND[0])<1e-6,`an island on top in the ring (${island[0]})`); // carriageway at 6.8 cm before, like the road round it
 const wedge=at(get('2_-2'),832.2,-593.6);assert.ok(wedge[0]<.06,`paving on top beyond the kerb (${wedge[0]})`); // 6.8 cm asphalt before
 const r=kerbPads(get,['1_-2','2_-2'],kerbs,lanes);assert.equal(r.added,0,'no kerbed pad of asphalt left'); // 8 pads in 1_-2 before
 assert.equal(r.tris,0,'no whole triangle of carriageway left behind a kerb row'); // 13 in 2_-2 before
});
