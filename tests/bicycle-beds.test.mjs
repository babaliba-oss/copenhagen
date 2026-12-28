// Nørreport's bicycle beds: racks and bicycles stand in them only, and nobody walks through them (Daniel, 26 Dec 2026:
// "people are walking through the bikes, and bikes and bike racks should only be inside the gray circles, not outside").
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {bedRings,inBeds,BED_ROUND} from '../src/station.js';
import {walksRound,expandMobility,attachWalkWide,cutWalksAtKerbs} from '../src/mobility-pack.js';
const root='public/cities/copenhagen';
const edge=(points,o={})=>({points,length:+points.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0).toFixed(2),...o});
const square=[[0,0],[10,0],[10,10],[0,10],[0,0]];
const inside=(r,x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],q=r[j];if((a[1]>z)!==(q[1]>z)&&x<a[0]+(q[0]-a[0])*(z-a[1])/(q[1]-a[1]))c=!c;}return c;};
const along=(P,f,step=.1)=>{for(let k=0;k+1<P.length;k++){const a=P[k],b=P[k+1],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/step));for(let s=0;s<=n;s++)f(a[0]+(b[0]-a[0])*s/n,a[1]+(b[1]-a[1])*s/n);}};

test('a point is in a bed, round it within a reach, or neither',()=>{
 const beds=bedRings({beds:[square],shelters:[[[20,0],[30,0],[30,10],[20,10]]]});assert.equal(beds.length,2);assert.deepEqual(beds[0].box,[0,0,10,10]);
 assert.ok(inBeds(beds,5,5)&&inBeds(beds,25,5)&&!inBeds(beds,15,5)&&!inBeds(beds,-1,5));
 assert.ok(inBeds(beds,-3,5,4)&&inBeds(beds,13,13,5)&&!inBeds(beds,-5,5,4)&&!inBeds(beds,15,25,10));
 assert.equal(bedRings(null).length,0);assert.equal(inBeds(null,0,0,5),false);
});

test('a footway through a bed goes round it the shorter way; a meeting place inside moves out; a crossing and a clipped corner stay',()=>{
 const through=edge([[-5,3],[15,3]],{from:0,to:1}),back=edge([[15,3],[-5,3]],{from:1,to:0}),beside=edge([[-5,12],[15,12]],{from:2,to:3}),zebra=edge([[-5,5],[15,5]],{from:4,to:5,crossing:true}),corner=edge([[-1.2,-.5],[-.5,-1.2]],{from:6,to:7});
 const walks={nodes:[[-5,3],[15,3],[-5,12],[15,12],[-5,5],[15,5],[-1.2,-.5],[-.5,-1.2]],edges:[through,back,beside,zebra,corner]},was=JSON.stringify([beside,zebra,corner]);
 assert.equal(walksRound(walks,[square]),1);
 assert.equal(JSON.stringify([beside,zebra,corner]),was);
 along(through.points,(x,z)=>assert.ok(!inside(square,x,z),`in the bed at ${x},${z}`));
 assert.ok(Math.min(...through.points.map(p=>p[1]))<=-.89,'round the near side, 0.9 m out');assert.ok(Math.max(...through.points.map(p=>p[1]))<=3.01,'not the far side');
 assert.ok(through.length>20&&through.length<30,`20 m became ${through.length}`);assert.deepEqual(through.points[0],[-5,3]);assert.deepEqual(through.points.at(-1),[15,3]);
 assert.deepEqual(back.points,[...through.points].reverse());assert.equal(back.length,through.length);
 // three footways meeting 2 m inside the bed's edge
 const a=edge([[-6,5],[2,5]],{from:0,to:1}),b=edge([[2,5],[5,16]],{from:1,to:2}),c=edge([[2,5],[-6,9]],{from:1,to:3}),w2={nodes:[[-6,5],[2,5],[5,16],[-6,9]],edges:[a,b,c]};
 walksRound(w2,[square]);
 assert.deepEqual(a.points.at(-1),b.points[0]);assert.deepEqual(b.points[0],c.points[0]);assert.deepEqual(w2.nodes[1],a.points.at(-1));
 assert.ok(a.points.at(-1)[0]<-.9&&Math.abs(a.points.at(-1)[1]-5)<.01,'the meeting place just outside the line round the bed');
 for(const e of [a,b,c])along(e.points,(x,z)=>assert.ok(!inside(square,x,z),`in the bed at ${x},${z}`));
 assert.equal(walksRound({edges:[]},[square]),0);assert.equal(walksRound(walks,[]),0);
});

test('Copenhagen: 49 register racks round Nørreport\'s beds are left out, and no walkers\' footway runs through a bed',()=>{
 const st=JSON.parse(fs.readFileSync(`${root}/stations.json`,'utf8')),beds=bedRings(st);assert.equal(beds.length,10,'eight beds and two bicycle roofs');
 const racks=JSON.parse(fs.readFileSync(`${root}/furniture.json`,'utf8')).items.filter(it=>it.k==='bike-rack'&&!it.rd).map(it=>it.st||[it.x,it.z]);
 const round=racks.filter(([x,z])=>inBeds(beds,x,z,BED_ROUND)&&!inBeds(beds,x,z));assert.ok(round.length>=45&&round.length<=55,`${round.length} racks round the beds`);
 assert.ok(racks.some(([x,z])=>Math.hypot(x+294.5,z+297.7)<.3),'the rack on the dark paving between two beds (Daniel\'s picture) is one of them');
 assert.ok(!inBeds(beds,-132.7,-446.8,BED_ROUND),'the racks before the office house 23 m away stay');
 for(const [x,z] of st.racks)assert.ok(inBeds(beds,x,z),'the station\'s own racks stand in the beds');
 const m=expandMobility(JSON.parse(fs.readFileSync(`${root}/mobility.json`,'utf8')));attachWalkWide(m.walks,m.walkWide);const W=cutWalksAtKerbs(m.walks,m.walkerCut).walks;
 const inBed=()=>{let n=0;for(const e of W.edges){if(e.crossing)continue;let hit=false;along(e.points,(x,z)=>{if(!hit&&inBeds(beds,x,z))hit=true;},.25);if(hit)n++;}return n;};
 const before=inBed(),km=W.edges.reduce((s,e)=>s+e.length,0),bent=walksRound(W,beds.map(b=>b.ring));
 assert.ok(before>=8,`${before} footways ran through a bed`);assert.ok(bent>=4&&bent<=10,`${bent} bent`);assert.equal(inBed(),0);
 const grown=W.edges.reduce((s,e)=>s+e.length,0)-km;assert.ok(grown>0&&grown<20,`the detours add ${grown.toFixed(1)} m`);
 for(const e of W.edges){assert.deepEqual(e.points[0],W.nodes[e.from]);assert.deepEqual(e.points.at(-1),W.nodes[e.to]);}
});

test('the game leaves those racks out, bends the footways and has no walker\'s place in a bed',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),mob=fs.readFileSync('src/mobility.js','utf8');
 assert.match(main,/mapped\.items=mapped\.items\.filter\(it=>!\(it\.k==='bike-rack'&&inBeds\(round,it\.x,it\.z,BED_ROUND\)\)\)/);
 assert.ok(main.indexOf('inBeds(round,it.x,it.z,BED_ROUND)')<main.indexOf("mapped.items.push(...data.stations.racks.map("),'before the station\'s own racks are added');
 assert.match(main,/walkerWalks=c\.walks;if\(data\.stations\)\{const bent=walksRound\(walkerWalks,\[\.\.\.bedRings\(data\.stations\)\.map\(b=>b\.ring\),/); /* and the stairs and Kultorvet's fountain and stall after them (27 Dec 2026) */
 assert.ok(main.indexOf('walksRound(walkerWalks')<main.indexOf('dropWalksThroughBuildings(walkerWalks,houses)'),'bent before the footways through houses go');
 assert.match(main,/noWalk:data\.stations\?\(\(\)=>\{let rings=null;return \(x,z\)=>inBeds\(rings\|\|=noWalkRings\(data\.stations,\[\.\.\.wellRings\(data\.stationSolids\),\.\.\.\(data\.kultorvetRings\|\|\[\]\)\]\),x,z\);\}\)\(\):null/); /* and the stairs and Kultorvet's fountain and stall (28 Dec 2026) */
 assert.match(mob,/v=w\.buildings\.at\(px,pz\)\|\|w\.noWalk\?\.\(px,pz\)\?0/);
});

// "bikes still sync in the ground" (Daniel, 27 Dec 2026, a third time; close views of the bed at Nørreport's west end: the first rows' wheels
// up to 18 cm in the pale paving). Two causes: a bed's own slab lies 8.5 cm over the terrain and the bicycles stood on the terrain; and the
// paving is drawn in triangles up to 4 m long, which cut the corner of a dish 28 cm deep at its rim.
test('a bed is a shallow dish and its bicycles stand on its paving',async()=>{
 const {BED}=await import('../scripts/station-structures.mjs'),{BED_FLOOR,bedRings,inBeds}=await import('../src/station.js'),fs=await import('node:fs');
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/stations.json','utf8')),main=fs.readFileSync('src/main.js','utf8');
 assert.equal(BED.depth,.12);assert.equal(file.bedDepth,.12);assert.ok(BED.slope>=2&&file.bedSlope===BED.slope,'12 cm over 2.2 m: a slope a 4 m triangle follows within a few centimetres');
 assert.ok(BED_FLOOR>=.07&&BED_FLOOR<=.09,'the beds\' slab is 8.5 cm over the terrain');
 assert.match(main,/\.\.\.\(inBeds\(own,x,z\)\?\{drop:BED_FLOOR\}:\{\}\)/,'a placed rack in a bed is set on the bed\'s paving, and its bicycles with it');
 const own=bedRings({beds:file.beds}),inBed=file.racks.filter(([x,z])=>inBeds(own,x,z)).length;assert.ok(inBed>200&&inBed<=file.racks.length,inBed+' of '+file.racks.length+' racks stand in a bed');
});
