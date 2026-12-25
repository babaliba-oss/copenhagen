import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {kerbPads,ears,partAlong,mend,ISLAND} from '../scripts/kerb-pads.mjs';
import {expandCity} from '../src/city-pack.js';
import {expandMobility} from '../src/mobility-pack.js';
import {prepareGraph,routePoint} from '../src/mobility.js';

// Kerb rings lying in the road with the road's own surface inside (540,-439 and seven more round one junction), and
// wedges of asphalt on the pavement side of a kerb (834,-595, by a church): seen in the coverage drive's frames, 2026-12-25.
const A=[0x48/255,0x56/255,0x50/255],P=[.74,.72,.64],V=[.58,.56,.49],S=[.402,.397,.342]; // asphalt, slabs, pavement, setts
const all=(a,x,z)=>{const l=[];for(let i=0;i+17<a.length;i+=18){const ax=a[i],az=a[i+2],bx=a[i+6],bz=a[i+8],cx=a[i+12],cz=a[i+14],d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-12)continue;const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d;if(u>=0&&v>=0&&u+v<=1)l.push(+a[i+1].toFixed(5));}return l;}; // every height lying at a point
const tees=a=>{let n=0;for(let i=0;i+17<a.length;i+=18)for(const o of [0,6,12]){const x=a[i+o],z=a[i+o+2];for(let j=0;j+17<a.length;j+=18){if(j===i)continue;for(const [p,q] of [[0,6],[6,12],[12,0]]){const px=a[j+p],pz=a[j+p+2],dx=a[j+q]-px,dz=a[j+q+2]-pz,L=Math.hypot(dx,dz);if(L<.01)continue;const t=((x-px)*dx+(z-pz)*dz)/L;if(t>.005&&t<L-.005&&Math.abs((x-px)*dz-(z-pz)*dx)/L<.001)n++;}}}return n;}; // corners lying inside another triangle's edge
const polyArea=P=>{let s=0;for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length];s+=p[0]*q[1]-q[0]*p[1];}return Math.abs(s)/2;};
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
  ...quad(80,111.5,83,113.5,.068,A),          // one whose triangles run on under the kerb into the road: parted along the kerb, the far part becomes paving
  ...quad(120,112,123,113.5,.068,A),          // a bay where the kerb row has a gap: the lanes reach it, it stays
  ...quad(150,112.3,160,117,.068,A),          // 47 m2 behind the kerb: a bay or a yard, stays
  ...quad(100.3,105.3,102.9,107.9,.07005,A),...quad(99.9,105.1,100.3,106.2,.085,V), // carriageway of its own in a kerb ring with a gap, pavement in the gap: an island
  ...quad(230,190,260,210,.045,P),...quad(240,200,243,201.5,.068,A)]); // asphalt by a kerb in a yard, no lane near: stays
 const kerbs=[[[20,112],[100,112]],[[140,112],[200,112]],[[20,100],[200,100]],[[239,199.9],[244,199.9]],
  [[100,105],[103,105],[103,108],[100,108],[100,106.2]], // a ring that ends 1.2 m short of where it began
  [[40,107],[43,107],[43,110],[40,110],[40,107]]]; // a closed row in the road, clear of the lane: a kerbed pad
 const lanes=[];for(let x=20;x<=200;x+=.5)lanes.push([x,103]);
 const r=kerbPads(k=>k==='0_0'?tile:null,['0_0'],kerbs,lanes),out=r.changed.get('0_0');assert.ok(out,'the tile changed');
 assert.ok(Math.abs(r.area-(3.6+4.5+2.6*2.6+9))<.05,String(r.area)); // the wedge, the far part of the next, the ring's own carriageway, and the road's under it out to the kerb row
 assert.ok(r.cut>=4,'the strip under the kerb and the road in the ring were parted');
 const wedge=at(out,61.5,113);assert.ok(Math.abs(wedge[0]-.045)<1e-6&&Math.abs(wedge[1]-P[0])<1e-6,'the wedge is paving now');
 const ringed=at(out,101.5,106.5);assert.ok(Math.abs(ringed[0]-ISLAND[0])<1e-6&&Math.abs(ringed[1]-ISLAND[1])<1e-6,'the carriageway in the ring with a gap is an island, not the pavement at its gap');
 const far=at(out,81.5,113);assert.ok(Math.abs(far[0]-.045)<1e-6&&Math.abs(far[1]-P[0])<1e-6,'beyond the kerb the strip is paving now');
 assert.ok(all(out,81.5,111.75).includes(.068)&&!all(out,81.5,112.5).includes(.068),'and on the road\'s side of the kerb it is as it was');
 assert.ok(Math.abs(at(out,121.5,113)[0]-.068)<1e-6,'the bay the lanes reach is as it was');
 assert.ok(Math.abs(at(out,155,115)[0]-.068)<1e-6,'the large piece is as it was');
 assert.ok(Math.abs(at(out,241.5,200.7)[0]-.068)<1e-6,'asphalt in a yard is as it was');
 assert.ok(Math.abs(at(out,100,103)[0]-.07)<1e-6&&Math.abs(at(out,100,103)[1]-A[0])<1e-6,'the road is the road');
 // the pad: two triangles added at the end, an island cut to the kerb row
 assert.equal(r.added,2);assert.equal(r.pads.filter(p=>p.done).length,1);
 const pad=at(out,41.5,108.5);assert.ok(Math.abs(pad[0]-ISLAND[0])<1e-6&&Math.abs(pad[1]-ISLAND[1])<1e-6,'an island lies in the kerb ring');
 assert.ok(Math.abs(at(out,39.5,108.5)[0]-.07)<1e-6&&Math.abs(at(out,43.5,108.5)[0]-.07)<1e-6,'and nowhere outside it');
 assert.equal((out.length-tile.length)%18,0);
 const turned=(x,z)=>x>=60&&x<=63&&z>=112.3&&z<=113.5||x>=80&&x<=83&&z>=112&&z<=113.5||x>=100&&x<=103&&z>=105&&z<=108||x>=40&&x<=43&&z>=107&&z<=110;
 for(let x=21.013;x<262;x+=1.7)for(let z=94.507;z<212;z+=.9){if(turned(x,z))continue;const b=at(tile,x,z),a=at(out,x,z);assert.deepEqual(a,b,`what lies on top at ${x.toFixed(2)},${z.toFixed(2)}`);} // parting a triangle changes nothing to the eye
 assert.ok(r.mended>0,'triangles that share an edge with a parted one are parted at the new corners');
 const again=kerbPads(k=>k==='0_0'?out:null,['0_0'],kerbs,lanes);assert.equal(again.tris,0);assert.equal(again.cut,0);assert.equal(again.mended,0);assert.equal(again.added,0,'run again: nothing left to do');
});

test('a polygon is parted along a kerb segment only where the kerb itself crosses it',()=>{
 const T=[[0,0],[10,0],[0,10]];
 const two=partAlong(T,-1,4,3,4);assert.ok(two,'the kerb crosses');assert.ok(Math.abs(polyArea(two[0])+polyArea(two[1])-50)<1e-9);assert.ok(Math.abs(Math.min(polyArea(two[0]),polyArea(two[1]))-18)<1e-9,'the far part is the corner beyond z = 4');
 assert.equal(partAlong(T,20,4,30,4),null,'the line crosses, the kerb lies 14 m off');
 assert.equal(partAlong(T,-5,-1,15,-1),null,'all of it on one side');
 assert.equal(partAlong(T,-1,.01,11,.01),null,'a corner within 2 cm of the line is on it');
 assert.equal(partAlong(T,9.9,-1,9.9,1),null,'nothing is shaved off: under 100 cm2');
});

test('a triangle with a new corner inside one of its edges is parted at it',()=>{
 const tri=new Float32Array([[0,0],[10,0],[0,10]].flatMap(([x,z])=>[x,.07,z,...A])),far=new Float32Array([[20,20],[30,20],[20,30]].flatMap(([x,z])=>[x,.07,z,...A]));
 assert.equal(mend(tri,[[3,3]]),null,'a point inside it is no corner on an edge');assert.equal(mend(tri,[[10,0],[0,0]]),null,'nor its own corners');assert.equal(mend(far,[[5,0]]),null);
 const out=mend(tri,[[5,0],[2.5,0],[0,5],[5,5],[3,3]]);assert.equal(out.length/18,5,'four corners on its edges: five triangles');
 let sum=0;for(let i=0;i<out.length;i+=18){const m2=Math.abs((out[i+6]-out[i])*(out[i+14]-out[i+2])-(out[i+12]-out[i])*(out[i+8]-out[i+2]))/2;assert.ok(m2>.1);sum+=m2;assert.equal(out[i+1],tri[1]);assert.equal(out[i+3],tri[3]);}
 assert.ok(Math.abs(sum-50)<1e-6);assert.equal(tees(out),0,'each is a corner of every triangle whose edge it lies on');
});

// Round 16: 2,035 pieces were left whose triangles reach into the driven road: the carriageway's own large triangles run
// on 0.3 to 0.7 m past the kerb row (a dark band behind the kerb stones on a paved square, -1065,-1641).
test('carriageway that runs on past a kerb row is parted along the row and across at its end; the sliver behind it becomes paving, setts stay',()=>{
 const tile=new Float32Array([
  ...quad(20,100,200,112.6,.07,A),             // the road runs 0.6 m past the kerb row at z = 112
  ...quad(20,94,200,100,.045,P),...quad(20,112,200,118,.045,P),
  ...quad(30,112.3,50,112.6,.072,S)]);         // a strip of setts along the kerb on top of it
 const kerbs=[[[20,112],[100,112]],[[20,100],[200,100]]],lanes=[];for(let x=20;x<=200;x+=.5)lanes.push([x,103]); // the row ends at x = 100: beyond it the road is open to its edge
 const r=kerbPads(k=>k==='0_0'?tile:null,['0_0'],kerbs,lanes),out=r.changed.get('0_0');assert.ok(out,'the tile changed');assert.equal(r.cut,1); // one of the road's two triangles reaches behind the row
 const behind=at(out,70,112.4);assert.ok(Math.abs(behind[0]-.045)<1e-6&&Math.abs(behind[1]-P[0])<1e-6,'behind the kerb row: paving');
 assert.ok(Math.abs(at(out,99.5,112.4)[0]-.045)<1e-6,'up to the row\'s end');
 assert.ok(Math.abs(at(out,101,112.4)[0]-.07)<1e-6&&Math.abs(at(out,150,112.4)[0]-.07)<1e-6,'past the row\'s end the road is the road, out to its edge');
 assert.ok(Math.abs(at(out,70,111.9)[0]-.07)<1e-6&&Math.abs(at(out,70,103)[0]-.07)<1e-6,'and on the road\'s side of the row');
 const setts=at(out,40,112.45);assert.ok(Math.abs(setts[0]-.072)<1e-6&&Math.abs(setts[1]-S[0])<1e-6,'the setts along the kerb are as they were');
 assert.ok(Math.abs(r.area-80*.6)<.6,String(r.area)); // 80 m of it, 0.6 m wide
 assert.ok(r.mended>=1,'the road\'s other triangle shares the edge the parts\' new corners lie on: parted there too');
 assert.ok(tees(out)<=tees(tile),`no hairline seam (${tees(out)} corners inside a neighbour's edge, ${tees(tile)} before)`);
 const again=kerbPads(k=>k==='0_0'?out:null,['0_0'],kerbs,lanes);assert.equal(again.tris,0);assert.equal(again.cut,0,'run again: nothing left to do');
});

test('Copenhagen: the kerb ring at 540,-439 holds a paved island, the wedges beyond the kerb at 833,-594 and the band behind the kerb at -1065,-1641 are paving',()=>{
 const root=new URL('../public/cities/copenhagen/',import.meta.url),gz=f=>{let b=readFileSync(f);if(b[0]===0x1f)b=gunzipSync(b);return b;};
 const cache=new Map(),get=k=>{if(!cache.has(k)){const f=new URL(`surfaces/${k}.bin.pack`,root);let a=null;if(existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);};
 const kerbs=expandCity(JSON.parse(gz(new URL('city.pack',root)))).kerbs.map(k=>{const pts=[];let x=0,z=0;for(let i=0;i+1<k.length;i+=2){x+=k[i];z+=k[i+1];pts.push([x/100,z/100]);}return pts;});
 const lanes=[];for(const e of prepareGraph(expandMobility(JSON.parse(readFileSync(new URL('mobility.json',root),'utf8'))).roads).edges){if(e.crossing)continue;for(const off of new Set([e.lane,...(e.laneOffsets||[])]))for(let s=0;s<=e.length;s+=.5){const p=routePoint(e,s,off);lanes.push([p.x,p.z]);}}
 const island=at(get('1_-2'),540.1,-439.3);assert.ok(Math.abs(island[0]-ISLAND[0])<1e-6,`an island on top in the ring (${island[0]})`); // carriageway at 6.8 cm before, like the road round it
 const wedge=at(get('2_-2'),832.2,-593.6);assert.ok(wedge[0]<.06,`paving on top beyond the kerb (${wedge[0]})`); // 6.8 cm asphalt before
 const r=kerbPads(get,['1_-2','2_-2'],kerbs,lanes);assert.equal(r.added,0,'no kerbed pad of asphalt left'); // 8 pads in 1_-2 before
 assert.equal(r.tris,0,'no whole triangle of carriageway left behind a kerb row'); // 13 in 2_-2 before
 assert.equal(r.cut,0,'and none left to part');
 // the carriageway's triangles ran on past the kerb row round the square: 0.5 m of asphalt behind the kerb stones
 const kerb=kerbs.flatMap(row=>row.slice(1).map((b,i)=>[row[i],b])).filter(([a,b])=>Math.hypot((a[0]+b[0])/2+1065,(a[1]+b[1])/2+1641.3)<12&&Math.hypot(b[0]-a[0],b[1]-a[1])>4);assert.ok(kerb.length,'a kerb row runs there');
 let dark=0,n=0;for(const [a,b] of kerb){const L=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/L,nz=(b[0]-a[0])/L;for(let t=.15;t<.9;t+=.1)for(const side of [-.45,.45]){const x=a[0]+(b[0]-a[0])*t+nx*side,z=a[1]+(b[1]-a[1])*t+nz*side,top=at(get(Math.floor(x/300)+'_'+Math.floor(z/300)),x,z);if(!top)continue;n++;if(top[0]>=.0675&&top[0]<=.0755&&top[1]<.35)dark++;}}
 assert.ok(n>20&&dark<=n*.55,`asphalt on one side of the kerb only (${dark} of ${n} points 0.45 m either side)`);
});
