import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {groundReader} from '../scripts/ground-paint.mjs';
import {classAt,settLanes} from '../scripts/kerb-level.mjs';
import {EDGE,worthy,edgeSegments,chainSegments,tidyRows,simplify,joinRows,standRows,structureRects,roadTails} from '../scripts/kerb-edges.mjs';
import {unpackRow,laidKerbs,packRow} from '../src/kerb-join.js';

// "kerb is not continuous in norreport", "again, kerbs. Can we find a much smarter system for these? So we avoid this
// fragmented shit?" (Daniel, 26 Dec 2026). The kerbs are read off the ground itself: a row along every edge where the
// drawn ground changes level, and nowhere else.

// A ground of rectangles, as the tiles hold it: 18 floats a triangle (x, y, z, r, g, b for each corner); what lies higher shows.
const KIND={P:[.045,.74,.72,.64],R:[.0701,.283,.337,.314],B:[.068,.283,.337,.314] /* base asphalt */,S:[.07,.402,.397,.342],T:[.052,.578,.479,.376],I:[.0709,.58,.55,.49],G:[.03,.4,.6,.3]};
const rect=(k,x0,z0,x1,z1)=>{const [y,r,g,b]=KIND[k],v=(x,z)=>[x,y,z,r,g,b];return [...v(x0,z0),...v(x1,z0),...v(x1,z1),...v(x0,z0),...v(x1,z1),...v(x0,z1)];};
const ground=(...rects)=>{const a=new Float32Array(rects.flat()),get=k=>k==='0_0'?a:null,at=groundReader(get).at;return {tiles:[a],at,cls:(x,z)=>classAt(at,x,z)};};
const len=r=>{let m=0;for(let i=0;i+1<r.length;i++)m+=Math.hypot(r[i+1][0]-r[i][0],r[i+1][1]-r[i][1]);return m;},total=rows=>rows.reduce((q,r)=>q+len(r),0);
const SEA={none:()=>'W'}; // the models are islands of ground in water: no kerb at their rim
const rowsOf=(g,opts={},tidy={})=>tidyRows(chainSegments(edgeSegments(g.tiles,g.at,{...SEA,...opts})),{inside:g.cls,...tidy}).rows;
const alongX=(rows,x,tol=.03)=>rows.filter(r=>r.every(p=>Math.abs(p[0]-x)<tol)),near=(rows,x,z,d=.1)=>rows.some(r=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],l2=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l2));if(Math.hypot(a[0]+(b[0]-a[0])*t-x,a[1]+(b[1]-a[1])*t-z)<d)return true;}return false;});

test('which ground a kerb belongs between',()=>{
 for(const [a,b] of [['R','P'],['R','T'],['T','P'],['S','P'],['R','I'],['R','G'],['R','N'],['R','S']])assert.ok(worthy(a,b)&&worthy(b,a),`${a}|${b}`);
 for(const [a,b] of [['R','R'],['P','P'],['P','G'],['P','I'],['P','N'],['R','W'],['R','B'],['T','W']])assert.ok(!worthy(a,b)&&!worthy(b,a),`${a}|${b}: none`);
});

test('a street: one unbroken row along each edge of the carriageway, nothing anywhere else',()=>{
 const g=ground(rect('P',100,100,200,200),rect('R',140,100,160,200)),rows=rowsOf(g);
 assert.equal(rows.length,2,JSON.stringify(rows));for(const x of [140,160]){const r=alongX(rows,x);assert.equal(r.length,1,`one row along x = ${x}`);assert.ok(Math.abs(len(r[0])-100)<.01,'as long as the edge');assert.equal(r[0].length,2,'a straight edge is two points, whatever triangles it was read from');}
 // the same street drawn as base asphalt (no carriageway polygon) is kerbed the same; the pavement's own outer edge, against nothing drawn, is not
 assert.equal(rowsOf(ground(rect('P',100,100,200,200),rect('B',140,100,160,200))).length,2);
 // a carriageway on land nothing is drawn on is kerbed along its edge; against water or a house wall it is not
 const bare=ground(rect('R',140,100,160,200));assert.ok(near(rowsOf(bare,{none:()=>'N'}),140,150,.02)&&near(rowsOf(bare,{none:()=>'N'}),160,150,.02));
 assert.equal(rowsOf(bare,{none:(x,z)=>x<150?'W':'B'}).length,0);
 {const q=rowsOf(bare,{none:(x,z)=>x<150?'W':'N'});assert.ok(!near(q,140,150,1)&&near(q,160,150,.02),'the quay side has none, the land side has its row');}
});

test('a cycle track: a kerb to the carriageway and one to the pavement, none across its end; an island is kerbed all round',()=>{
 const g=ground(rect('P',100,100,200,200),rect('R',140,100,160,200),rect('T',160,100,162.2,170),rect('I',148,140,152,150)),rows=rowsOf(g);
 assert.ok(near(rows,160,120)&&near(rows,162.2,120),'both sides of the track');assert.ok(!near(rows,161.1,170,.6),'not across its end');
 assert.ok(near(rows,160,185),'and the carriageway\'s own kerb goes on past the track\'s end');
 const island=rows.filter(r=>r.every(p=>p[0]>147.9&&p[0]<152.1&&p[1]>139.9&&p[1]<150.1));assert.ok(Math.abs(total(island)-28)<.05,`the island's whole outline, ${total(island)} m`);
 // a wide track (a track's width or more along the line) keeps the kerb at its end: that is a side, not an end
 const wide=ground(rect('P',100,100,200,200),rect('R',100,100,200,150),rect('T',120,150,180,160));assert.ok(near(rowsOf(wide),150,150)&&near(rowsOf(wide),150,160));
});

test('a sliver of paving between a carriageway and its track is looked over: one kerb there, not two',()=>{
 const g=ground(rect('P',100,100,200,200),rect('R',140,100,160,200),rect('T',160.2,100,162.4,200)),rows=rowsOf(g);
 const at=x=>rows.filter(r=>r.some(p=>Math.abs(p[0]-x)<.03)&&len(r)>50).length;assert.equal(at(160)+at(160.2),1,'one row for the two edges 20 cm apart');assert.equal(at(162.4),1);assert.equal(at(140),1);
 // a strip wide enough to stand on (a separating island, half a metre) has a kerb on each side
 const strip=rowsOf(ground(rect('P',100,100,200,200),rect('R',140,100,160,200),rect('T',160.5,100,162.7,200)));assert.equal(alongX(strip,160).length+alongX(strip,160.5).length,2);
});

test('asphalt against stone that cars drive on is one carriageway; a scrap of paving in the road is not kerbed, a small island is',()=>{
 const g=ground(rect('P',100,100,200,200),rect('S',140,100,150,200),rect('B',150,100,155,200)),lane=[];for(let z=100.5;z<200;z+=1)lane.push([145,z]);
 const plain=rowsOf(g);assert.ok(near(plain,150,150),'nobody asked about lanes: stone against asphalt is an edge');
 const driven=rowsOf(g,{settLane:settLanes(lane,g.at)});assert.ok(!near(driven,150,150,.5),'a lane on the stone: the asphalt beside it is a parking bay, level with it');
 assert.ok(near(driven,140,150)&&near(driven,155,150),'the stone\'s kerb to its pavement and the bay\'s back stay');
 const scraps=ground(rect('P',100,100,200,200),rect('R',120,100,180,200),rect('P',150,150,151.2,151.2),rect('I',160,150,161.2,151.2)),rows=rowsOf(scraps);
 assert.ok(!near(rows,150.6,150,.3),'1.4 m2 of paving alone in the asphalt: a scrap of ground');assert.ok(near(rows,160.6,150,.05)&&near(rows,160,150.6,.05),'a mapped island of the same size keeps its kerb');
 // a point no kerb is wanted at (a station's level plaza)
 const skipped=rowsOf(ground(rect('P',100,100,200,200),rect('R',140,100,160,200)),{skip:(x,z)=>x<150&&z>140&&z<160});assert.ok(!near(skipped,140,150,.5)&&near(skipped,140,120)&&near(skipped,140,180)&&near(skipped,160,150));
});

test('a long edge on a triangle a few millimetres high is read from the side its surface shows on',()=>{
 // a roadway 40 m long with a cycle track along it. The roadway's outline has a corner 4 mm outside the straight edge, 30 m along: the triangulation
 // then holds the 40 m edge as the base of a triangle 4 mm high lying on the track's side of it (Frederiksborggade by the covered walk: 60 m of
 // roadway edge with no kerb to the cycle track, "kerb is not continuous in norreport", Daniel, 26 Dec 2026)
 const tri=(k,...P)=>{const [y,r,gr,b]=KIND[k];return P.flatMap(([x,z])=>[x,y,z,r,gr,b]);},O=[100,100],at0=(x,z)=>[O[0]+x,O[1]+z],B=at0(30,10.004);
 const road=[tri('R',at0(0,0),at0(40,0),at0(40,10)),tri('R',at0(0,0),at0(40,10),B),tri('R',at0(0,0),B,at0(0,10)),tri('R',at0(0,10),at0(40,10),B)];
 const a=new Float32Array([...rect('P',90,90,150,130),...rect('T',100,110,140,112),...road.flat()]),get=k=>k==='0_0'?a:null,at=groundReader(get).at,g={tiles:[a],at,cls:(x,z)=>classAt(at,x,z)};
 assert.equal(g.cls(120,109.9),'R');assert.equal(g.cls(120,110.1),'T');
 const rows=rowsOf(g);assert.ok(near(rows,105,110,.05)&&near(rows,120,110,.05)&&near(rows,138,110,.05),'a kerb between the roadway and the track, end to end');
 assert.ok(near(rows,120,112,.05),'and the track\'s kerb to the paving');assert.ok(near(rows,120,100,.05),'the roadway\'s other side as before');
 const without=tidyRows(chainSegments(edgeSegments(g.tiles,g.at,SEA,{...EDGE,thin:0})),{inside:g.cls}).rows;assert.ok(!near(without,120,110,.05),'without the rule the edge is read as lying on the track: no kerb');
 assert.ok(EDGE.thin>EDGE.in&&EDGE.thin<.2);
});

test('a hook at a row\'s end goes, and the row that goes on from the corner is joined',()=>{
 // a row north along x = 0, then half a metre back to the south-west (the probe's overshoot at an acute corner); the row that goes on starts 0.3 m away
 const rows=[[[0,20],[0,0],[-.33,.35]],[[.2,-.2],[10,-10]],[[30,0],[30,10],[30.4,10.3]],[[50,0],[50,10],[49,10]]];
 const t=tidyRows(rows.map(r=>r.map(p=>[p[0],p[1]])),{},{...EDGE,fair:0});assert.equal(t.stats.hooks,1); // fair 0: this rule alone (the fair-line rule has its own test)
 const joined=t.rows.find(r=>near([r],0,10,.05));assert.ok(joined&&near([joined],5,-5,.05),'one row round the corner');assert.ok(!near(t.rows,-.33,.35,.1),'the hook is gone');
 assert.ok(near(t.rows,30.4,10.3,.05),'an end that bends 37 degrees is no hook');assert.ok(near(t.rows,49.5,10,.05),'nor is a square corner');
 // a ring keeps its last piece however it turns
 const ring=[[100,100],[104,100],[104,104],[100.3,104],[100,100.2],[100,100]],r2=tidyRows([ring.map(p=>[p[0],p[1]])],{inside:()=>'I'});assert.equal(r2.stats.hooks,0);
 assert.ok(EDGE.hook>=100&&EDGE.hook<=130);
});

// "random curbs again, the bike path is closed by curbs" (Daniel, 26 Dec 2026): 15,400 steps of 15 to 80 cm sideways inside the rows and
// 17,400 row ends with a last piece turned off the line, where one polygon of ground stops and the next begins a little beside it.
test('fair lines: a small step sideways goes, a bigger one is eased, a turned last piece goes; a real corner stays',()=>{
 const rows=[[[0,0],[0,10],[.3,10.2],[.3,20]], // 30 cm sideways in the middle of a straight kerb
  [[30,0],[30,10],[30.4,10.3]], // half a metre turned 53 degrees at the end
  [[50,0],[50,10],[48,10]], // a square corner two metres long
  [[60,0],[60,10],[60.6,10],[60.6,20]], // 60 cm sideways
  [[80,0],[80,10],[90,10]]]; // a street corner
 const t=tidyRows(rows.map(r=>r.map(p=>[p[0],p[1]])),{}),at=x=>t.rows.find(r=>Math.abs(r[0][0]-x)<1||Math.abs(r.at(-1)[0]-x)<1),turns=r=>{let m=0;for(let i=1;i+1<r.length;i++){const a=r[i-1],b=r[i],c=r[i+1],u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]];m=Math.max(m,Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1])/(Math.hypot(...u)*Math.hypot(...v)))))*180/Math.PI);}return m;};
 assert.equal(at(0).length,2,'the 30 cm step is gone: one straight piece');assert.ok(Math.abs(len(at(0))-20)<.05);assert.ok(t.stats.faired>=2);
 assert.equal(at(30).length,2);assert.ok(!near(t.rows,30.4,10.3,.1),'the turned last piece is gone');assert.ok(near(t.rows,30,9.9,.05));assert.ok(t.stats.tips>=1);
 assert.ok(near(t.rows,48.5,10,.05),'a square corner two metres long is no tip');
 const eased=at(60);assert.equal(t.stats.eased,1);assert.ok(turns(eased)<15,'no square turn left: '+turns(eased).toFixed(0)+' degrees');assert.ok(near([eased],60,5,.01)&&near([eased],60.6,15,.01),'on both lines away from the step');
 assert.ok(Math.abs(eased[1][1]-(10-EDGE.ease))<.01&&Math.abs(eased[2][1]-(10+EDGE.ease))<.01,'eased over '+EDGE.ease+' m to either side');
 const corner=at(80);assert.ok(corner.some(p=>Math.abs(p[0]-80)<.01&&Math.abs(p[1]-10)<.01),'a corner between two long pieces stays where it is');assert.ok(Math.abs(turns(corner)-90)<.5);
 // two steps close together both fit: each takes a third of the piece between them at most
 const two=tidyRows([[[0,0],[0,10],[.5,10],[.5,11.5],[0,11.5],[0,20]]],{}).rows[0];assert.ok(turns(two)<50);for(let i=0;i+1<two.length;i++)assert.ok(two[i+1][1]>=two[i][1]-1e-9,'the row never runs back');
 // a ring keeps its pieces
 const ring=[[100,100],[104,100],[104,104],[100.3,104],[100,103.6],[100,100]],r2=tidyRows([ring.map(p=>[p[0],p[1]])],{inside:()=>'I'});assert.equal(r2.stats.tips,0);assert.equal(r2.stats.eased,0);
 assert.ok(EDGE.fair>=.15&&EDGE.fair<=.25&&EDGE.tip<=.8&&EDGE.jog<=1&&EDGE.ease>=1);
});

// Two polygons of carriageway, one over the other: the upper one's edge is no kerb, even with a pavement within the probe's reach.
test('a kerb is where the ground changes at the edge itself: an edge between two layers of asphalt has none',()=>{
 // asphalt to x = 160, the base asphalt under it shows 20 cm further, then the pavement
 const g=ground(rect('P',100,100,200,200),rect('B',140,100,160.2,200),rect('R',140,100,160,200)),rows=rowsOf(g).filter(r=>len(r)>50);
 assert.equal(alongX(rows,160.2).length,1,'the kerb is on the pavement\'s edge');assert.equal(alongX(rows,160).length,0,'none on the upper asphalt\'s edge 20 cm before it');assert.equal(alongX(rows,140).length,1);
 // a hair of the lower one (under EDGE.hair) is the same edge: one kerb there
 const hair=rowsOf(ground(rect('P',100,100,200,200),rect('B',140,100,160.05,200),rect('R',140,100,160,200))).filter(r=>len(r)>50);
 assert.equal(hair.filter(r=>r.every(p=>p[0]>159.9&&p[0]<160.1)).length,1,'one row for a strip 5 cm wide');
 const hairline=rowsOf(ground(rect('P',100,100,200,200),rect('B',140,100,160.01,200),rect('R',140,100,160,200))).filter(r=>len(r)>50);
 assert.equal(hairline.filter(r=>r.every(p=>p[0]>159.9&&p[0]<160.1)).length,1,'and for one a centimetre wide (the 33 m of kerb at (1318,-1782))');
 assert.ok(EDGE.hair>EDGE.in&&EDGE.hair<EDGE.look);
});

// After ship188 the robot's helper counted 6,612 places where a kerb stops and goes on within 2.5 m, and 6,465 row ends with a last piece under
// 1.5 m turned more than 50 degrees.
test('a kerb that stops and goes on is one kerb; a turned last piece of a metre that meets nothing goes',()=>{
 const rows=()=>[[[0,0],[0,10]],[[0,11.5],[0,20]], // 1.5 m apart on one line
  [[30,0],[30,10]],[[30.6,11.4],[30.6,20]], // 1.4 m on and 0.6 m to the side
  [[60,0],[60,10]],[[61.5,10],[70,10]], // round a corner: a straight piece would cut it
  [[90,0],[90,10]],[[90,13.5],[90,20]], // 3.5 m: a dropped kerb
  [[120,0],[120,10]],[[120,11.5],[120,20]],[[118,10.75],[122,10.75]], // another kerb runs through the break
  [[150,0],[150,10],[151,10]], // a metre turned square at the end, meeting nothing
  [[180,0],[180,10],[181,10]],[[181.2,5],[181.2,15]]].map(r=>r.map(p=>p.slice())); // the same, but it meets another kerb
 const t=tidyRows(rows(),{}),at=(x,z)=>t.rows.filter(r=>near([r],x,z,.05));
 assert.equal(t.stats.bridged,2);assert.equal(at(0,5)[0],at(0,15)[0],'one row');assert.ok(near(t.rows,0,10.75,.05),'the break is closed');assert.equal(at(30,5)[0],at(30.6,15)[0]);
 assert.notEqual(at(60,5)[0],at(65,10)[0],'not round a corner');assert.ok(!near(t.rows,60.75,10,.3));assert.notEqual(at(90,5)[0],at(90,15)[0],'3.5 m stays open');assert.ok(!near(t.rows,90,11.75,.5));
 assert.notEqual(at(120,5)[0],at(120,15)[0],'not across another kerb');
 assert.equal(t.stats.longTips,1);assert.ok(!near(t.rows,150.6,10,.2),'the turned metre is gone');assert.ok(near(t.rows,150,9.9,.05));assert.ok(near(t.rows,180.6,10,.05),'a piece that meets another kerb stays');
 // where a station or a surveyed street wants no kerb, the break left for it stays
 const kept=tidyRows(rows(),{skip:(x,z)=>x<5&&z>10&&z<11.5});assert.equal(kept.stats.bridged,1);assert.notEqual(kept.rows.find(r=>near([r],0,5,.05)),kept.rows.find(r=>near([r],0,15,.05)));
 assert.ok(EDGE.bridge>EDGE.join&&EDGE.bridge<3,'under a dropped kerb\'s width');assert.ok(EDGE.tipLong>EDGE.tip&&EDGE.tipLong<=1.5);
 assert.match(fs.readFileSync('scripts/kerb-edges.mjs','utf8'),/tidyRows\(chained,\{seed:[^}]*,lanes,inside:cls,skip,fresh:/,'the script passes its own no-kerb places');
});

test('a small ring with a car lane through it gets no kerb; the same island with its lane beside it keeps its ring',()=>{
 // a sett street 20 m wide with an island-coloured patch 2.4 m by 2 m in it (Israels Plads, the robot's picture on ship183)
 const g=ground(rect('P',100,100,200,200),rect('S',140,100,160,200),rect('I',149,149,151.4,151)),segs=()=>chainSegments(edgeSegments(g.tiles,g.at,SEA));
 const beside=tidyRows(segs(),{lanes:[[[146,100],[146,200]]],inside:g.cls});assert.equal(beside.stats.driven,0);assert.ok(near(beside.rows,149,150,.05)&&near(beside.rows,151.4,150,.05)&&near(beside.rows,150.2,149,.05)&&near(beside.rows,150.2,151,.05),'a refuge beside the lane: kerbed all round');
 const through=tidyRows(segs(),{lanes:[[[150.2,100],[150.2,200]]],inside:g.cls});assert.equal(through.stats.driven,1);
 for(const [x,z] of [[149,150],[151.4,150],[150.2,149],[150.2,151]])assert.ok(!near(through.rows,x,z,.3),`no kerb at ${x},${z}`);
 assert.ok(near(through.rows,140,150,.05)&&near(through.rows,160,150,.05),'the street\'s own kerbs stay');
 // a block with a lane through it is no scrap: its kerb stays and is lowered at the lane
 const b=ground(rect('R',100,100,200,200),rect('I',140,140,160,160)),big=tidyRows(chainSegments(edgeSegments(b.tiles,b.at,SEA)),{lanes:[[[150,120],[150,180]]],inside:b.cls});
 assert.equal(big.stats.driven,0);assert.ok(near(big.rows,140,150,.05)&&near(big.rows,160,150,.05)&&!near(big.rows,150,140,1)&&!near(big.rows,150,160,1));
 assert.ok(EDGE.through>12&&EDGE.through<60);
});

test('the kerb is lowered where a car lane crosses it; of two rows side by side the one laid already stays',()=>{
 const g=ground(rect('P',100,100,200,200),rect('R',140,100,160,200)),segs=chainSegments(edgeSegments(g.tiles,g.at,SEA));
 const {rows,stats}=tidyRows(segs,{lanes:[[[130,150],[150,150]]],inside:g.cls});assert.equal(stats.lowered,1);
 assert.ok(!near(rows,140,150,EDGE.lane-.1),'open where the lane runs');assert.ok(near(rows,140,150-EDGE.lane-.2)&&near(rows,140,150+EDGE.lane+.2),'and for no more than the lane\'s width and a little');
 assert.ok(Math.abs(total(rows)-(200-2*EDGE.lane))<.05);assert.equal(alongX(rows,160).length,1,'the far kerb is whole');
 // two lanes side by side make one opening; a lane along the kerb makes none
 const two=tidyRows(segs,{lanes:[[[130,150],[150,150]],[[130,152.5],[150,152.5]]],inside:g.cls});assert.equal(two.stats.lowered,1);assert.ok(Math.abs(total(two.rows)-(200-2*EDGE.lane-2.5))<.05);
 assert.equal(tidyRows(segs,{lanes:[[[141,100],[141,200]]],inside:g.cls}).stats.lowered,0);
 // a surveyed street's own kerb lies 20 cm beside the edge: the game lays that one, so the edge's row is left out along it
 const seeded=tidyRows(segs,{seed:[[[140.2,120],[140.2,180]]],inside:g.cls}).rows;assert.ok(!near(seeded,140,150,.15));assert.ok(near(seeded,140,110,.05)&&near(seeded,140,190,.05));
 // wiggles of a few centimetres are taken out; a real corner stays
 assert.deepEqual(simplify([[0,0],[1,.03],[2,-.02],[3,0],[3,4]],.1),[[0,0],[3,0],[3,4]]);
});

test('a kerb only along a street or where the city has one: a sett path in a park and an asphalt yard get none',()=>{
 // a street with its lane, and 40 m away a sett path across a lawn and an asphalt yard: nobody drives there
 const g=ground(rect('G',100,100,300,200),rect('P',130,100,170,200),rect('R',140,100,160,200),rect('S',220,100,223,200),rect('B',250,120,280,180));
 const lanePts=[];for(let z=100.5;z<200;z+=1)lanePts.push([146,z],[154,z]);const grid=pts=>(x,z,r)=>pts.some(p=>Math.hypot(p[0]-x,p[1]-z)<r);
 const all=rowsOf(g);assert.ok(near(all,220,150)&&near(all,250,150),'with no lanes and no register given, every edge of driven ground is taken');
 const rows=rowsOf(g,{lane:grid(lanePts),surveyed:()=>false});assert.ok(near(rows,140,150,.05)&&near(rows,160,150,.05),'the street keeps its kerbs');
 assert.ok(!near(rows,220,150,1)&&!near(rows,223,150,1),'the path in the lawn has none');assert.ok(!near(rows,250,150,1)&&!near(rows,265,120,1),'nor the yard');
 // the city has a kerb round the yard (its register's row lies within a metre of the edge): then it is laid, on the ground's edge
 const yardRow=[];for(let z=120;z<=180;z+=.5)yardRow.push([250.4,z]);const withRow=rowsOf(g,{lane:grid(lanePts),surveyed:grid(yardRow)});
 assert.ok(near(withRow,250,150,.05),'laid on the edge itself, not 40 cm off it');assert.ok(!near(withRow,280,150,1),'the yard\'s other sides, where the register has nothing, stay bare');
 // a cycle track behind a strip of paving is still the street's: the strip is stepped over
 const tr=ground(rect('P',100,100,200,200),rect('R',140,100,160,200),rect('T',161,100,163.2,200));const trRows=rowsOf(tr,{lane:grid(lanePts),surveyed:()=>false});
 assert.ok(near(trRows,163.2,150,.05)&&near(trRows,161,150,.05)&&near(trRows,160,150,.05));
});

test('rows whose ends face each other a step apart are one row; rows that stop side by side are not joined',()=>{
 // two pavement polygons meet with a step of 30 cm between their edges: the kerb goes on over it
 const one=joinRows([[[0,0],[10,0]],[[10.05,.3],[20,.3]],[[30,.3],[20.2,.3]]]);assert.equal(one.length,1);assert.deepEqual(one[0],[[0,0],[10,0],[10.05,.3],[20,.3],[20.2,.3],[30,.3]]);
 assert.equal(joinRows([[[0,0],[10,0]],[[10.9,0],[20,0]]]).length,2,'90 cm is a gap, not a step');
 assert.equal(joinRows([[[0,0],[10,0]],[[0,.5],[10,.5]]]).length,2,'the two sides of a strip half a metre wide stay two rows');
 assert.equal(joinRows([[[0,0],[10,0]],[[10,0],[10,8]]]).length,1,'round a corner');
 const ring=joinRows([[[0,0],[4,0],[4,4],[0,4],[0,.2]]]);assert.equal(ring.length,1);assert.deepEqual(ring[0][ring[0].length-1],ring[0][0],'a row whose own ends meet is closed');
});

test('no kerb inside a station\'s hall or stair well (grown by the wall\'s reach); along a box only what is inside it',()=>{
 const st={halls:[{at:[0,0],yaw:0,half:[20,2.3]}],wells:[{at:[100,0],yaw:Math.PI/2,half:[5,2]},{id:'no-rectangle'}],boxes:[{at:[200,0],yaw:0,half:[2,2]}]},inside=structureRects(st);
 assert.ok(inside(0,0)&&inside(19,2.2)&&inside(0,2.3+EDGE.wall-.01)&&!inside(0,2.3+EDGE.wall+.05)&&!inside(21,0),'the hall');
 assert.ok(inside(100,4.9)&&inside(101.9+EDGE.wall,0)&&!inside(100,5.5)&&!inside(103,0),'the well, turned a quarter');
 assert.ok(inside(200,1.9)&&!inside(200,2.1),'the box is not grown: the kerb runs along its wall');assert.equal(structureRects(null)(0,0),false);assert.equal(structureRects({})(0,0),false);
 const src=fs.readFileSync(new URL('../scripts/kerb-edges.mjs',import.meta.url),'utf8');assert.match(src,/const walled=structureRects\(stations\),skip=\(x,z\)=>\{if\(walled\(x,z\)\)return true;/);
});

// 26 Dec 2026, the robot's helper at (-394,-365) by Torvehallerne: "both corners bare for 2.7 m and 7 m", the rows in the file.
// The game told a run of kerb by points shared to the decimetre and left runs under 5 m out; rows read off the ground meet
// 0.1 to 0.3 m apart, so 4,024 rows (11.9 km) of the file were never laid. The file now holds what is laid (rule 9).
test('which rows stand: a short row that meets its neighbours does, a short row alone does not; a spur, a bump and a plinth go',()=>{
 const long=[[0,0],[40,0]],st={where:[]};
 const rows=[long,
  [[40.2,.15],[40.2,3]], // 1: the short side of the corner, 25 cm off the long row's end
  [[60,0],[63,0]], // 2: three metres alone
  [[20,.3],[20,2.2]], // 3: a spur: one end against the long row's side, square to it, the other free
  [[10,.2],[10.6,1],[11.2,.2]], // 4: a bump: both ends on the long row
  [[70,0],[70.6,0],[70.6,.6],[70,.6],[70,0]], // 5: a plinth, 2.4 m round
  [[80,0],[81.4,0],[81.4,1.4],[80,1.4],[80,0]], // 6: an island 5.6 m round: a closed row, kept by the rule for rings
  [[100,0],[103,0]],[[103.3,.1],[106,.1]], // 7, 8: two rows of 3 m that go on from each other: one run of 5.7 m
  [[120,0],[150,0]],[[150.4,0],[150.4,-4]],[[150.4,-4.3],[153,-4.3]]], // 9, 10, 11: a long row, its corner piece, and a piece that meets the corner piece only
  kept=standRows(rows,[],EDGE,st),has=(x,z,d=.05)=>near(kept,x,z,d);
 assert.equal(st.lone,1);assert.equal(st.spurs,1);assert.equal(st.bumps,1);assert.equal(st.loops,1);assert.deepEqual(st.where.filter(w=>!['set','corner'].includes(w[0])).map(w=>w[3]).sort((a,b)=>a-b),[2,3,4,5]);
 assert.ok(has(40.2,2)&&!has(61.5,0)&&!has(20,1.5)&&!has(10.6,1)&&!has(70.6,.3)&&has(81.4,.7)&&has(101,0)&&has(105,.1)&&has(150.4,-2)&&has(152,-4.3));
 // the corner: both ends on the point where the two lines cross, each along its own line
 const corner=kept.find(r=>near([r],40.2,2)),first=kept.find(r=>near([r],5,0));assert.deepEqual(corner[0].map(v=>+v.toFixed(3)),[40.2,0]);assert.deepEqual(first.at(-1).map(v=>+v.toFixed(3)),[40.2,0]);assert.equal(first.length,2,'the long row is still one straight piece');
 assert.ok(st.corners>=2,'and the other corner: '+st.corners);
 // end on end in one line: the end stays, a last short piece goes to the neighbour's end (moving the end would turn the whole last piece)
 const a=kept.find(r=>near([r],101,0));assert.deepEqual(a.slice(0,2),[[100,0],[103,0]]);assert.deepEqual(a.at(-1),[103.3,.1]);assert.ok(st.set>=1);
 // two kerbs side by side, half a metre apart (a strip's two edges), are not tied at their ends; a surveyed row counts as a neighbour and is not returned or moved
 const strip=standRows([[[0,0],[0,50]],[[.5,0],[.5,50]]]);assert.deepEqual(strip,[[[0,0],[0,50]],[[.5,0],[.5,50]]]);
 const seed=[[[0,0],[30,0]]],beside=standRows([[[30.2,.1],[30.2,3]]],seed);assert.equal(beside.length,1,'3 m of row at a surveyed row\'s end stands');assert.deepEqual(seed,[[[0,0],[30,0]]]);assert.deepEqual(beside[0].at(-1),[30.2,3]);assert.deepEqual(beside[0][0],[30,0],'tied to it');
 assert.equal(standRows([[[30.2,.1],[30.2,3]]]).length,0,'and without it does not');
 // the input is not changed, and tidyRows applies the rule last
 assert.deepEqual(rows[1],[[40.2,.15],[40.2,3]]);const src=fs.readFileSync(new URL('../scripts/kerb-edges.mjs',import.meta.url),'utf8');assert.match(src,/const tailed=E\.tail&&inside\?roadTails\(kept,\{cls:inside,seed,fresh\},E,stats\):kept;\n return \{rows:E\.run\?standRows\(tailed,seed,E,stats\):tailed,stats\};/,'after the tails in the roadway are off (rule 8b)');
 // the game lays every row of the file: no second opinion on runs there
 const life=fs.readFileSync(new URL('../src/street-life.js',import.meta.url),'utf8');assert.match(life,/const longKerbs=rows\?kerbs:keepLongKerbs\(kerbs,5\),/);
});

// The robot helper's pictures of 26 Dec 2026 at (32,387) and (-38,466): where a sett street meets an asphalt one, the pavement corner's
// kerb ran on 1.5 to 5 m past the paving's tip along the border of the two grounds and stopped in the street's mouth.
test('a tail out in the roadway goes: a kerb\'s last stretch between asphalt and setts with a free end; a track, a met end and a sett square\'s edge stay',()=>{
 // paving north of z=0 up to x=0, setts north of it beyond; asphalt south. In `track` the stone is a cycle track instead.
 const ground=(stone='S')=>(x,z)=>z>0?'R':x<0?'P':stone,row=[[-12,0],[4,0]],len=r=>{let m=0;for(let i=0;i+1<r.length;i++)m+=Math.hypot(r[i+1][0]-r[i][0],r[i+1][1]-r[i][1]);return m;};
 const st={},out=roadTails([row],{cls:ground()},EDGE,st);assert.equal(st.tails,1);assert.ok(Math.abs(out[0].at(-1)[0])<=.26&&out[0].at(-1)[1]===0,'cut at the paving\'s tip, to the reading: '+out[0].at(-1));assert.deepEqual(out[0][0],[-12,0]);assert.ok(Math.abs(st.tailM-4)<=.26);
 assert.deepEqual(roadTails([[[4,0],[-12,0]]],{cls:ground()})[0][0].map(Math.round).map(v=>v+0),[0,0],'the same from the row\'s first end');
 assert.equal(len(roadTails([row],{cls:ground('T')})[0]),16,'a cycle track\'s kerb to the roadway is a kerb');
 assert.equal(len(roadTails([row,[[4.5,0],[4.5,8]]],{cls:ground()})[0]),16,'its end meets another row: no tail');assert.equal(len(roadTails([row],{cls:ground(),seed:[[[4.4,-3],[4.4,3]]]})[0]),16,'or a surveyed street\'s row');
 assert.equal(len(roadTails([[[-12,0],[8,0]]],{cls:ground()})[0]),20,`more than ${EDGE.tailMax} m of it is no tail`);assert.equal(len(roadTails([[[-12,0],[.6,0]]],{cls:ground()})[0]),12.6,`nor is less than ${EDGE.tail} m`);
 assert.equal(len(roadTails([[[-4,0],[4,0]]],{cls:ground()})[0]),8,`what would be left is under ${EDGE.run} m, a run that would not stand: the row stays whole`);
 assert.equal(len(roadTails([[[1,0],[30,0]]],{cls:ground()})[0]),29,'asphalt against setts all along: a sett square\'s edge, left alone');
 let fresh=0;roadTails([row,[[400,0],[420,0]],[[-12,50],[4,50]]],{cls:ground(),fresh:()=>fresh++});assert.ok(fresh>=1&&fresh<=3,'the caller is told between ground tiles');
 assert.deepEqual([EDGE.tail,EDGE.tailMax],[1,6]);
});

test('the game lays the ground\'s rows in place of the pack\'s, and a surveyed street\'s rows as before',()=>{
 const pack=[packRow([[0,0],[10,0]])],edges={rows:[packRow([[0,5],[10,5]]),packRow([[0,9],[4,9]])]},survey={noKerb:[],kerbs:[packRow([[20,0],[30,0]])]};
 const rows=laidKerbs(pack,{edges,joins:{drop:[],add:[packRow([[50,50],[60,50]])]},level:{rows:[[0]]},survey}).map(unpackRow);
 assert.deepEqual(rows,[[[0,5],[10,5]],[[0,9],[4,9]],[[20,0],[30,0]]],'the pack\'s row, its joins and its cuts are not used');
 assert.deepEqual(laidKerbs(pack,{joins:null,level:null}).map(unpackRow),[[[0,0],[10,0]]],'without the file, the pack\'s rows as before');
 const main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(main,/kerb-edges\.json/);assert.match(main,/edges:kerbEdgeData&&await kerbEdgeData/);
});

test('Copenhagen: kerb-edges.json is what the script reads off the ground; Meldahlsgade, Nørreport, the lane crossings',async()=>{
 const zlib=await import('node:zlib'),root='public/cities/copenhagen',gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
 const file=JSON.parse(fs.readFileSync(`${root}/kerb-edges.json`,'utf8')),rows=file.rows.map(unpackRow),km=total(rows)/1000;
 assert.ok(rows.length>20000&&rows.length<50000,`${rows.length} rows`);assert.ok(km>1100&&km<1400,`${km.toFixed(0)} km`);
 for(const r of file.rows)assert.ok(r.length>=4&&r.length%2===0&&r.every(Number.isInteger));assert.ok(rows.every(r=>len(r)>=EDGE.least-.03),'no piece under the least length');
 // rule 9 on the city: every row is in a run of 5 m and more (rows whose ends meet, a surveyed street's rows with them), or is a closed island
 {const seeds=JSON.parse(fs.readFileSync(`${root}/street-survey.json`,'utf8')).kerbs.map(unpackRow),all=rows.concat(seeds),S=4,seg=new Map(),parent=all.map((_,i)=>i),find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  all.forEach((r,ri)=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1];for(let gx=Math.floor(Math.min(a[0],b[0])/S);gx<=Math.floor(Math.max(a[0],b[0])/S);gx++)for(let gz=Math.floor(Math.min(a[1],b[1])/S);gz<=Math.floor(Math.max(a[1],b[1])/S);gz++){const k=gx+','+gz;let l=seg.get(k);if(!l)seg.set(k,l=[]);l.push(ri,i);}}});
  rows.forEach((r,ri)=>{for(const p of [r[0],r.at(-1)]){const gx=Math.floor(p[0]/S),gz=Math.floor(p[1]/S);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=seg.get((gx+i)+','+(gz+j))||[];for(let q=0;q<l.length;q+=2){const k=l[q];if(k===ri)continue;const o=all[k],a=o[l[q+1]],b=o[l[q+1]+1],L=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/L));
     if(Math.hypot(a[0]+(b[0]-a[0])*t-p[0],a[1]+(b[1]-a[1])*t-p[1])<=EDGE.meet+.03||Math.min(Math.hypot(o[0][0]-p[0],o[0][1]-p[1]),Math.hypot(o.at(-1)[0]-p[0],o.at(-1)[1]-p[1]))<=EDGE.meetEnd+.03){const x=find(ri),y=find(k);if(x!==y)parent[x]=y;}}}}}); // 3 cm: the file is in whole centimetres
  const sum=new Map();all.forEach((r,i)=>{const f=find(i);sum.set(f,(sum.get(f)||0)+len(r));});
  const short=rows.filter((r,i)=>sum.get(find(i))<EDGE.run-.05&&Math.hypot(r[0][0]-r.at(-1)[0],r[0][1]-r.at(-1)[1])>.05);assert.equal(short.length,0,`rows in runs under ${EDGE.run} m: ${short.length}, the first at ${short[0]?.[0]}`);}
 // a 16 m grid of the rows' pieces, for the place checks
 const C=16,grid=new Map();rows.forEach(r=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1];for(let gx=Math.floor((Math.min(a[0],b[0])-1)/C);gx<=Math.floor((Math.max(a[0],b[0])+1)/C);gx++)for(let gz=Math.floor((Math.min(a[1],b[1])-1)/C);gz<=Math.floor((Math.max(a[1],b[1])+1)/C);gz++){const k=gx+','+gz;let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push([a,b]);}}});
 const kerb=(x,z,d)=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const [a,b] of grid.get((Math.floor(x/C)+i)+','+(Math.floor(z/C)+j))||[]){const l2=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l2));if(Math.hypot(a[0]+(b[0]-a[0])*t-x,a[1]+(b[1]-a[1])*t-z)<d)return true;}return false;};
 // Meldahlsgade: no surveyed row lay along its pavements; now a kerb on each side of the carriageway, and none between the lanes and the parking down its middle
 assert.ok(kerb(-897.6,601.5,.3)&&kerb(-912.9,605.1,.3),'Meldahlsgade\'s pavements are kerbed');assert.ok(!kerb(-903.9,603,1.2),'no kerb round its parking strip');
 // Nørreport: the island in Frederiksborggade is kerbed; so are both sides of Nørre Voldgade's roadway beside the station
 assert.ok(kerb(-282,-408,.45),'the metro\'s island past the stairs, its south-west side');assert.ok(!kerb(-305,-428,.3),'and no row inside the metro\'s hall, where the ground\'s island edge runs under the glass roof');
 // rule 9: the corners by Torvehallerne are closed (rows that were in the file and never laid), and the painted side of the track before the bus bays on Nørre Voldgade has no stones (seven lone pieces between the buses' lanes)
 assert.ok(kerb(-397.7,-362.6,.3)&&kerb(-397.1,-363.5,.3)&&kerb(-393.2,-360.3,.3),'Torvehallerne\'s corners');assert.ok(!kerb(-379.3,-254,1.5)&&!kerb(-371.5,-265,1.5),'no kerb along the painted track before the bus bays');
 // the read is the script's: one tile and its neighbours read again give the file's rows there
 const cache=new Map(),get=k=>{if(!cache.has(k)){const f=`${root}/surfaces/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);},at=groundReader(get).at;
 const {expandCity}=await import('../src/city-pack.js'),{SpatialIndex,inWaterPolygons}=await import('../src/geo.js'),{expandMobility}=await import('../src/mobility-pack.js'),{prepareGraph,routePoint}=await import('../src/mobility.js');
 const data=expandCity(JSON.parse(gz(`${root}/city.pack`))),houses=new SpatialIndex(data.buildings),none=(x,z)=>inWaterPolygons(data.water||[],x,z)?'W':houses.at(x,z)?'B':'N';
 const box=[-600,-600,-300,-300],inBox=(x,z,m)=>x>box[0]+m&&x<box[2]-m&&z>box[1]+m&&z<box[3]-m,lanePoints=[],lanes=[];
 for(const e of prepareGraph(expandMobility(JSON.parse(fs.readFileSync(`${root}/mobility.json`,'utf8'))).roads).edges){if(e.crossing||!e.points.some(p=>inBox(p[0],p[1],-80)))continue;for(const off of new Set([e.lane,...(e.laneOffsets||[])])){const l=[];for(let d=0;d<e.length;d+=1){const p=routePoint(e,d,off);l.push([p.x,p.z]);}const p=routePoint(e,e.length,off);l.push([p.x,p.z]);lanes.push(l);for(let d=.5;d<e.length;d+=1){const q=routePoint(e,d,off);lanePoints.push([q.x,q.z]);}}}
 const tiles=[];for(let i=-3;i<=-1;i++)for(let j=-3;j<=-1;j++)tiles.push(get(i+'_'+j));
 const pointGrid=(pts,C=4)=>{const g=new Map();for(const [x,z] of pts){const k=Math.floor(x/C)+','+Math.floor(z/C);let l=g.get(k);if(!l)g.set(k,l=[]);l.push(x,z);}return (x,z,r)=>{const n=Math.ceil(r/C);for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++){const l=g.get((Math.floor(x/C)+a)+','+(Math.floor(z/C)+b));if(l)for(let i=0;i<l.length;i+=2)if(Math.hypot(l[i]-x,l[i+1]-z)<r)return true;}return false;};};
 const rowPoints=[];for(const row of data.kerbs.map(unpackRow)){if(!row.some(p=>inBox(p[0],p[1],-80)))continue;for(let i=0;i+1<row.length;i++){const a=row[i],b=row[i+1],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.6));for(let k=0;k<=n;k++)rowPoints.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}}
 const again=tidyRows(chainSegments(edgeSegments(tiles,at,{none,settLane:settLanes(lanePoints,at),lane:pointGrid(lanePoints),surveyed:pointGrid(rowPoints,2)})),{lanes,inside:(x,z)=>classAt(at,x,z)}).rows;
 let seen=0,missed=0;for(const r of again)for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));for(let k=0;k<=n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n;if(!inBox(x,z,25))continue;seen++;if(!kerb(x,z,.4))missed++;}}
 assert.ok(seen>2000,`${seen} points of the tile read again`);assert.ok(missed<seen*.01,`${missed} of ${seen} points read again are not in the file: run scripts/kerb-edges.mjs --write after the ground steps`);
 // lowered where lanes cross: of the lanes' points in the box, next to none lies on a kerb
 let on=0,all=0;for(const l of lanes)for(const p of l){if(!inBox(p[0],p[1],25))continue;all++;if(kerb(p[0],p[1],.25))on++;}assert.ok(all>1000&&on<all*.004,`${on} of ${all} lane points on a kerb`);
 // nothing in the water, nothing through a house
 let wet=0;for(const r of rows)for(const p of r)if(inBox(p[0],p[1],0)&&(inWaterPolygons(data.water||[],p[0],p[1])))wet++;assert.equal(wet,0);
 // the game: these rows and the surveyed street's own
 const survey=JSON.parse(fs.readFileSync(`${root}/street-survey.json`,'utf8')),laid=laidKerbs(data.kerbs,{edges:file,survey});assert.equal(laid.length,file.rows.length+survey.kerbs.length);
});
