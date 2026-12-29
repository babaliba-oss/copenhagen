import test from 'node:test';
import assert from 'node:assert/strict';
import {makeCar} from '../src/physics.js';
import {breakableSigns} from '../src/breakable-signs.js';
import {createMappedFurniture,plateLayout} from '../src/mapped-furniture.js';

test('runtime: plates stack by facing; posts are breakable, bins and junction boxes knockable, shelters solid',()=>{
 const layout=plateLayout([{face:'no-parking',code:'regulatory--no-parking'},{face:'complementary-text',code:'complementary--texts'},{face:'parking',code:'information--parking'}],[0,0,Math.PI]);
 assert.equal(layout.length,3);assert.ok(layout[1].y<layout[0].y,'second plate below the first');assert.equal(layout[2].y,layout[0].y,'back-to-back plate at the top');
 const layer={source:'test',faces:[{face:'no-parking',code:'regulatory--no-parking'}],items:[{k:'lamp',x:0,z:-6,yaw:0,mly:['l']},{k:'sign',x:20,z:0,yaw:0,faces:['no-parking'],yaws:[0],mly:['s']},{k:'traffic-light',x:40,z:0,yaw:0,mly:['t']},
  {k:'bin',x:60,z:0,yaw:0,mly:['b']},{k:'junction-box',x:80,z:0,yaw:0,mly:['j']},{k:'shelter',x:100,z:0,yaw:0,mly:['h']}]};
 const before=breakableSigns.snapshot().count;
 const m=createMappedFurniture(layer,{canvas:null});
 assert.equal(breakableSigns.snapshot().count-before,3,'lamp, sign and signal posts join the breakable sets');
 assert.equal(m.obstacles.length,1,'the shelter stays solid');for(const f of ['step','update','near','snapshot','resetAll'])assert.equal(typeof m.knockables[f],'function',`knockables.${f}`);m.knockables.update({x:0,z:0});m.knockables.step(1/60,makeCar(0,0,0),null);assert.equal(m.knockables.snapshot().count,2,'the bin and the junction box are knocked over');assert.equal(m.lights.length,1);
 // Drive into the lamp at 10 m/s: it bends or snaps and the hit counts.
 const car=makeCar(0,0,0);car.speed=10;const hits=breakableSigns.snapshot().hits;
 for(let i=0;i<60;i++){car.z-=car.speed/60;breakableSigns.step(1/60,car,null);}
 const lamp=[...m.chunks.values()].flatMap(c=>c.signs.bodies).find(b=>b.id==='mapped-lamp-l');
 assert.ok(lamp.knocked&&lamp.state!=='upright');assert.equal(breakableSigns.snapshot().hits-hits,1);
 for(const c of m.chunks.values())c.signs.dispose();
});

test('furniture placed just inside the mapped water moves ashore past the coping; on a bridge deck it stays',async()=>{
 const {bringAshore}=await import('../src/mapped-furniture.js');
 const wet=(x,z)=>x>0,deck=(x,z)=>z>50&&z<60,blocked=(x,z)=>x<-30;
 const r=bringAshore([{k:'bench',x:1.2,z:0},{k:'lamp',x:-5,z:0},{k:'sign',x:2,z:55},{k:'bin',x:40,z:0}],{wet,deck,blocked});
 assert.equal(r.moved,1);assert.equal(r.dropped,1,'well out on the water: dropped');
 const bench=r.items.find(i=>i.k==='bench');assert.ok(bench.x<=-.5&&bench.x>-1.5&&Math.abs(bench.z)<.01,`bench at ${bench.x},${bench.z}`);
 assert.deepEqual(r.items.find(i=>i.k==='lamp'),{k:'lamp',x:-5,z:0});assert.equal(r.items.find(i=>i.k==='sign').x,2,'on the deck');
});

test('one bench per spot: a second within a seat length of the first is dropped after the kerb snap',async()=>{
 const {placeBenches,benchesOverlap}=await import('../src/mapped-furniture.js');const {SpatialIndex}=await import('../src/geo.js');
 const box=(x0,z0,x1,z1,kind)=>({kind,rings:[[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]]});
 const wheels=new SpatialIndex([box(-50,-4,50,4,'Ajorata')]),walk=new SpatialIndex([box(-50,4,50,10)]),houses=new SpatialIndex([]);
 const items=[{k:'bench',x:0,z:5.5},{k:'bench',x:1.3,z:6.2},{k:'bench',x:6,z:5.5},{k:'lamp',x:0,z:5}];
 const r=placeBenches(items,{houses,wheels,walk});
 assert.equal(r.doubled,1);assert.deepEqual(r.items.filter(i=>i.k==='bench').map(i=>i.x),[0,6]);assert.equal(r.items.length,3,'other furniture untouched');
 assert.ok(benchesOverlap({x:0,z:0},{x:2.3,z:0}));assert.ok(!benchesOverlap({x:0,z:0},{x:2.5,z:0}));
});

test('a bench in a tree slides along its seat out of it, and goes when it cannot',async()=>{
 const {placeBenches}=await import('../src/mapped-furniture.js');const {SpatialIndex,trunksNear}=await import('../src/geo.js');
 const box=(x0,z0,x1,z1,kind)=>({kind,rings:[[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]]});
 const wheels=new SpatialIndex([box(-50,-4,50,4,'Ajorata')]),walk=new SpatialIndex([box(-50,4,50,10)]),houses=new SpatialIndex([]);
 // the kerb snap puts both at z 4.9 with the seat along x; a trunk 0.3 m beside the first, one right on the second with a house and a tree either side
 const trunk=trunksNear([{p:[.3,4.9]},{p:[20,4.9]},{p:[21.7,4.9]}]),r=placeBenches([{k:'bench',x:0,z:4.5},{k:'bench',x:20,z:4.5},{k:'bench',x:-20,z:4.5}],{houses:new SpatialIndex([box(17.5,4.2,19,6)]),wheels,walk,trunk});
 const b=r.items.filter(i=>i.k==='bench');assert.equal(r.treed,1);assert.equal(b.length,2,'the one hemmed in by a house and a second tree is dropped');
 assert.ok(Math.abs(b[0].x-(.3-1.7))<.02&&Math.abs(b[0].z-4.9)<.02,`moved to 1.7 m from the trunk on its own side: ${b[0].x}, ${b[0].z}`);assert.equal(b[1].x,-20,'no tree near: untouched');
 assert.equal(placeBenches([{k:'bench',x:0,z:4.5}],{houses,wheels,walk}).treed,0,'without trees nothing moves');
});

test('a cabinet stands against a wall or along the kerb, or not at all',async()=>{
 const {placeBoxes,SOLIDS}=await import('../src/mapped-furniture.js');const {SpatialIndex,trunksNear}=await import('../src/geo.js');
 const box=(x0,z0,x1,z1,kind)=>({kind,rings:[[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]]});
 const houses=new SpatialIndex([box(-30,10,30,20)]),wheels=new SpatialIndex([box(-80,-4,80,4,'Ajorata')]),lamp={k:'lamp',x:0,z:5};
 const items=[{k:'junction-box',x:0,z:6},     // 4 m off the wall: to the wall
  {k:'junction-box',x:1.5,z:7},               // the same cabinet seen in a second photo: dropped
  {k:'junction-box',x:29.9,z:8},              // at the house's corner: not hanging past it
  {k:'junction-box',x:60,z:6},                // no wall within 8 m, the kerb 2 m off: along the kerb
  {k:'junction-box',x:60,z:40},               // out on a square: dropped
  {k:'junction-box',x:-20,z:6},lamp];         // a trunk where it would stand: dropped
 const r=placeBoxes(items,{houses,wheels,trunk:trunksNear([{p:[-20,9.6]}])}),b=r.items.filter(i=>i.k==='junction-box');
 assert.equal(r.walled,2);assert.equal(r.kerbed,1);assert.equal(r.dropped,3);assert.equal(r.items.at(-1),lamp,'other furniture untouched');
 const back=SOLIDS['junction-box'][1]/2+.08;
 assert.ok(Math.abs(b[0].x)<.01&&Math.abs(b[0].z-(10-back))<.011,`against the wall: ${b[0].x}, ${b[0].z}`);assert.ok(Math.abs(Math.sin(b[0].yaw))<.01,'its long side along the wall');
 assert.ok(b[1].x<=30-SOLIDS['junction-box'][0]/2&&Math.abs(b[1].z-(10-back))<.011,`whole cabinet on the wall, not past the corner: ${b[1].x}`);
 assert.ok(Math.abs(b[2].x-60)<.01&&Math.abs(b[2].z-4.7)<.011,`0.7 m behind the kerb: ${b[2].z}`);
 for(const q of b)assert.ok(!houses.at(q.x,q.z)&&!wheels.at(q.x,q.z));
});

test('racks on one spot are one rack, and nothing stands in a tree\'s trunk',async()=>{
 const {dropDoubledRacks,outOfTrunks}=await import('../src/mapped-furniture.js');const {SpatialIndex,trunksNear}=await import('../src/geo.js');
 const box=(x0,z0,x1,z1)=>({rings:[[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]]});
 const d=dropDoubledRacks([{k:'bike-rack',x:0,z:0},{k:'bike-rack',x:0,z:0},{k:'bike-rack',x:.2,z:.1},{k:'bike-rack',x:2,z:0},{k:'bin',x:0,z:0}]);
 assert.equal(d.dropped,2);assert.deepEqual(d.items.map(i=>i.k+i.x),['bike-rack0','bike-rack2','bin0']);
 const trunk=trunksNear([{p:[10,10]},{p:[30,10]},{p:[50,10]}]),wheels=new SpatialIndex([box(29,8,31,12)]),houses=new SpatialIndex([]);
 const lamp={k:'wire-lamp',x:10,z:10.1},bench={k:'bench',x:10,z:10.2};
 const o=outOfTrunks([{k:'sign',x:10.2,z:10},{k:'bollard',x:30.1,z:10},{k:'bin',x:50,z:10},{k:'pole',x:70,z:10},lamp,bench],{trunk,houses,wheels});
 assert.equal(o.moved,2);assert.equal(o.dropped,1,'the one whose every side is carriageway goes');
 const [sign,bin,pole]=o.items;assert.ok(Math.abs(sign.x-10.9)<.011&&sign.z===10,`out the way it lay: ${sign.x}`);assert.ok(Math.abs(Math.hypot(bin.x-50,bin.z-10)-.9)<.011,'the one on the trunk itself steps out too');
 assert.equal(pole.x,70);assert.ok(o.items.includes(lamp)&&lamp.z===10.1&&o.items.includes(bench)&&bench.z===10.2,'hung lamps and benches are left to their own rules');
});

test('a lamp wire that ends on a shop one can walk into ends on the house: no mast in the doorway',async()=>{
 // GULDSMEDEN on ship 237: the house's outline is notched for the room, so the wire found no wall within reach and no
 // footprint at its end, and an 8 m mast stood in the wall's own line, seen through the door (the helper, 29 Dec 2026)
 const {wireLines,wireEnds}=await import('../src/mapped-furniture.js'),{SpatialIndex}=await import('../src/geo.js'),{notchArcades,roomNotches,inNotch}=await import('../src/main-parts.js');
 const shop={name:'A',kind:'gadgets',a:[-6,6],b:[6,6],out:[0,-1],door:.5,y:0,room:{t0:2,t1:10,depth:4,door:6}},notches=roomNotches([shop]),house=()=>({id:'h',height:14,rings:[[[-20,6],[20,6],[20,20],[-20,20],[-20,6]]],bbox:[-20,6,20,20]}),far={id:'f',height:14,rings:[[[-20,-20],[20,-20],[20,-6],[-20,-6],[-20,-20]]],bbox:[-20,-20,20,-6]};
 const lamp={x:0,z:0,yaw:0,a:6.1,b:6.1},whole=house(),cut=house();assert.equal(notchArcades([cut],notches),1);
 let out=[],poles=[];assert.equal(wireLines(lamp,out,poles,wireEnds(new SpatialIndex([whole,far]))),2);assert.equal(poles.length,0,'on the whole house: both ends on walls');
 out=[];poles=[];assert.equal(wireLines(lamp,out,poles,wireEnds(new SpatialIndex([cut,far]))),2);assert.equal(poles.length,1,'the fault: with the outline notched and the room unknown to the rule, a mast');assert.ok(poles[0][1]>=6&&poles[0][1]<10,'in the room: z '+poles[0][1]);
 const indoors=inNotch(notches);out=[];poles=[];assert.equal(wireLines(lamp,out,poles,wireEnds(new SpatialIndex([cut,far]),()=>true,indoors)),2);assert.equal(poles.length,0,'with the room named: no mast');
 const end=out.slice(21,24);assert.ok(Math.abs(end[0])<1e-9&&end[2]>=6&&end[2]<=6.6,'the wire ends on the front, z '+end[2]);
 assert.equal(wireEnds(new SpatialIndex([cut,far]),()=>true,indoors).poleAllowed(0,7),false,'and no pole is allowed in a room');assert.equal(wireEnds(new SpatialIndex([cut,far]),()=>true,indoors).poleAllowed(0,5.7),false,'nor a hand before its door');assert.equal(wireEnds(new SpatialIndex([cut,far]),()=>true,indoors).poleAllowed(0,0),true);
 // the room's box: from the front's line `depth` in, between the room's ends; a covered walk the same
 assert.equal(indoors(0,6.1),true);assert.equal(indoors(0,9.9),true);assert.equal(indoors(0,10.1),false);assert.equal(indoors(0,5.9),false,'the street is not indoors');assert.equal(indoors(-4.1,7),false,'nor the pier beside the room');assert.equal(indoors(3.9,7),true);
 const walk=inNotch([{a:[0,0],b:[10,10],out:[Math.SQRT1_2,-Math.SQRT1_2],depth:3}]);assert.equal(walk(4,6),true);assert.equal(walk(6,4),false,'on the street side of a slanting front');assert.equal(walk(1,7),false,'further in than the walk is deep');assert.equal(inNotch(null)(0,0),false);
});
test('a lamp wire ends on a wall that is there and as high as the wire, not over a station roof',async()=>{
 const {wireLines,wireWall,wireEnds}=await import('../src/mapped-furniture.js');const {SpatialIndex}=await import('../src/geo.js');
 const sq=(id,x0,x1,more={})=>({id,rings:[[[x0,-20],[x1,-20],[x1,20],[x0,20],[x0,-20]]],...more});
 const house=sq('house',8,20,{height:16}),roof=sq('roof',-20,-8,{height:4.2}),kiosk=sq('kiosk',-20,-8,{height:12,station:true,gone:true}),unknown=sq('old',-20,-8);
 const wall=list=>wireWall(new SpatialIndex(list));
 assert.equal(wall([house])(10,0),true);assert.equal(wall([roof])(-10,0),false,'a roof 4 m high carries no wire 9 m up');assert.equal(wall([kiosk])(-10,0),false,'a station part that is not drawn carries none');assert.equal(wall([unknown])(-10,0),true,'a house of unknown height is a house');assert.equal(wall([house])(0,0),false);
 let out=[],poles=[];assert.equal(wireLines({x:0,z:0,yaw:Math.PI/2,a:9,b:9},out,poles,wireEnds(new SpatialIndex([house,roof]))),2);assert.equal(poles.length,1,'the end over the low roof stands on a pole');
 assert.ok(poles[0][0]<0&&poles[0][0]>-8&&poles[0][0]<=-7,'on open ground in front of the roof, not under it: '+poles[0][0]);
 const ends=wireEnds(new SpatialIndex([house,roof]),(x,z)=>z<5);assert.equal(ends.poleAllowed(-10,0),false,'no pole inside a footprint');assert.equal(ends.poleAllowed(0,0),true);assert.equal(ends.poleAllowed(0,6),false,'nor where the street rule forbids one');
 const main=(await import('node:fs')).readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(main,/\.\.\.wireEnds\(new SpatialIndex\(data\.buildings\|\|\[\]\),mapped\.poleAllowed,inNotch\(\[\.\.\.\(data\.arcades\|\|\[\]\),\.\.\.roomNotches\(data\.shops\)\]\),mapped\.poleAllowed\)/,'the game asks the rule, not "any footprint", names the shops\' rooms and the covered walks, and says where no lane lies');
});
test('over paving a lamp is strung from house to house: no mast in the middle of a square',async()=>{
 // Amagertorv, 29 Dec 2026: a lamp's mapped side ended on a house 16 m off along the length of the square, its other
 // side had no anchor mapped, and the mast for it stood 7 m along the same line, in the middle of the paving.
 const {wireLines,wireEnds}=await import('../src/mapped-furniture.js');const {SpatialIndex}=await import('../src/geo.js');
 const box=(id,x0,x1,z0,z1)=>({id,rings:[[[x0,z0],[x1,z0],[x1,z1],[x0,z1],[x0,z0]]],height:16});
 const north=box('north',-40,40,-30,-11),south=box('south',-40,40,12,30),index=new SpatialIndex([north,south]); // a street 23 m wide running east and west
 const lamp={x:0,z:0,yaw:Math.PI/2,a:7,b:7,pa:true,pb:false},paving=()=>true; // its line runs down the street: no house either way
 let out=[],poles=[];wireLines(lamp,out,poles,wireEnds(index));const before=poles.length;assert.equal(before,2,'without the paving rule: a mast each way down the street, as before');
 out=[];poles=[];assert.equal(wireLines(lamp,out,poles,wireEnds(index,()=>true,()=>false,paving)),2);
 assert.equal(poles.length,0,'neither side needs a mast now');
 const sides=[0,24].map(i=>{const end=[out[i+21],out[i+23]];assert.ok(Math.abs(end[1])>=10.5&&Math.abs(end[1])<=13&&Math.abs(end[0])<8,'a wire ends on a house across the street: '+end.map(v=>v.toFixed(1)));return Math.sign(end[1]);});
 assert.equal(sides[0],-sides[1],'one wire to each side of the street: the two pull against each other');
 // a lane between the lamp and the houses: the mast stays (a kerb-side mast by a road is as it was)
 out=[];poles=[];wireLines(lamp,out,poles,wireEnds(index,()=>true,()=>false,(x,z)=>Math.abs(z)<3&&Math.abs(x)<12));assert.equal(poles.length,before,'lanes lie between the lamp and the houses: its masts stand');
 // and a lamp over a lane is not touched at all
 out=[];poles=[];wireLines(lamp,out,poles,wireEnds(index,()=>true,()=>false,()=>false));assert.equal(poles.length,before);
 const src=(await import('node:fs')).readFileSync(new URL('../src/mapped-furniture.js',import.meta.url),'utf8');assert.match(src,/WALL_REACH=3,WALK_REACH=14/);
});

test('a wire lamp mapped with a pole at both ends is turned to hang between the houses of its street; on a square it keeps its poles',async()=>{
 const {wireLines,wireAim,AIM}=await import('../src/mapped-furniture.js');
 // a walking street 16 m wide along x; the lamp's mapped line runs down the street (yaw 90 degrees: along x), a pole 7 m to each side
 const street=(x,z)=>Math.abs(z)>=8,lamp={x:0,z:0,yaw:Math.PI/2,a:7,b:7,pa:true,pb:true};
 const aim=wireAim(lamp,street);assert.ok(aim,'houses on both sides');assert.ok(Math.abs(Math.cos(aim.yaw))>.99,'turned square to the street');assert.equal(aim.a,8);assert.equal(aim.b,8);
 let out=[],poles=[];assert.equal(wireLines(lamp,out,poles,{wallAt:street}),2);assert.equal(poles.length,0,'no pole stands in the street');assert.equal(out.length,48);
 for(let i=0;i<out.length;i+=3)assert.ok(Math.abs(out[i])<1e-6&&Math.abs(out[i+2])<=8+1e-6,'both wires run across the street to its walls');
 assert.deepEqual(lamp,{x:0,z:0,yaw:Math.PI/2,a:7,b:7,pa:true,pb:true},'the mapped record is left as it was');
 // the nearer pair of walls wins; a lamp off the middle hangs on wires of two lengths
 const off=wireAim({x:0,z:3,yaw:Math.PI/2,pa:true,pb:true},street);assert.equal(off.a+off.b,16);assert.ok(Math.abs(off.a-off.b)===6);
 // a square: no wall within reach on one side, or the walls further apart than a wire spans: the poles stay
 assert.equal(wireAim(lamp,(x,z)=>z<=-8),null);assert.equal(wireAim(lamp,(x,z)=>Math.abs(z)>=AIM.span/2+1&&Math.abs(x)>=AIM.span/2+1),null);
 out=[];poles=[];assert.equal(wireLines(lamp,out,poles,{wallAt:()=>false}),2);assert.equal(poles.length,2,'two poles on open ground, as before');
 // a lamp mapped with a wall at one end is not turned
 out=[];poles=[];assert.equal(wireLines({x:0,z:0,yaw:Math.PI/2,a:8,b:7,pb:true},out,poles,{wallAt:(x,z)=>x>=8||Math.abs(z)>=8}),2);assert.equal(poles.length,1);
});

test('a wire lamp hangs from two wires or not at all, and wires share the poles they end at',async()=>{
 const {wireLines}=await import('../src/mapped-furniture.js');
 const wall=(x,z)=>Math.abs(x)>=8; // facades 8 m either side of the lamp
 let out=[],poles=[];assert.equal(wireLines({x:0,z:0,yaw:Math.PI/2,a:8,b:8},out,poles,{wallAt:wall}),2);assert.equal(out.length,48);assert.equal(poles.length,0);
 out=[];assert.equal(wireLines({x:0,z:0,yaw:Math.PI/2,a:8,b:8,pb:true},out,poles,{wallAt:wall,poleAllowed:()=>false}),0,'no pole allowed on one side: no lamp');assert.equal(out.length,0);assert.equal(poles.length,0,'nothing left behind');
 out=[];assert.equal(wireLines({x:0,z:0,yaw:Math.PI/2,a:8,b:15},out,poles,{wallAt:(x,z)=>x>=8||x<=-20}),2,'no facade within 3 m of the far anchor: a pole there');assert.equal(poles.length,1);
 out=[];assert.equal(wireLines({x:0,z:2,yaw:Math.PI/2,a:8,b:15},out,poles,{wallAt:(x,z)=>x>=8||x<=-20}),2);assert.equal(poles.length,1,'the next lamp shares that pole');
 out=[];assert.equal(wireLines({x:0,z:40,yaw:Math.PI/2,a:8,b:15},out,poles,{wallAt:(x,z)=>x>=8||x<=-20,crowded:()=>true}),0,'crowded: no new pole, no lamp');assert.equal(poles.length,1);
});

test('of two pieces standing in each other the looser one goes, and posts share a spot',async()=>{
 // the game's own list, 24 Dec: bollards listed twice, bins on sign posts, benches through racks
 const {dropClashing}=await import('../src/mapped-furniture.js');
 const items=[{k:'bollard',x:0,z:0},{k:'bollard',x:.2,z:.1},{k:'bollard',x:.5,z:0}, // the second of a pair goes, the third is clear of the first
  {k:'sign',x:10,z:0},{k:'bin',x:10.1,z:.1},{k:'bench',x:20,z:0},{k:'bike-rack',x:20.2,z:0},{k:'bin',x:20.1,z:.2}, // a bin on a post; a bench and a bin in a rack
  {k:'traffic-light',x:30,z:0},{k:'crossing-light',x:30.1,z:0},{k:'sign',x:30,z:.1},{k:'lamp',x:40,z:0},{k:'lamp',x:40.1,z:0}, // two signal heads share a post, the sign stays beside it; a lamp listed twice
  {k:'wire-lamp',x:50,z:0},{k:'bench',x:50,z:.1},{k:'barrier',x:60,z:0},{k:'barrier',x:60.2,z:0},{k:'junction-box',x:70,z:0},{k:'steel-pole',x:70.2,z:0},{k:'bin',x:80,z:0},{k:'bin',x:80.4,z:0},
  {k:'sign',x:90,z:0,faces:['dk-c11','dk-u-text'],yaws:[1,1]},{k:'sign',x:90.2,z:0,faces:['dk-c11','dk-u-text'],yaws:[1.1,1.1]}, // one sign listed twice
  {k:'sign',x:95,z:0,faces:['dk-e33'],yaws:[0]},{k:'sign',x:95.2,z:0,faces:['dk-e33','dk-e17','dk-e33'],yaws:[3.1,0,.1]}, // the same plate facing the other way and another plate move onto the first post; a second copy facing the same way goes
  {k:'sign',x:99,z:0,faces:['dk-c11','dk-c22','dk-c31'],yaws:[0,0,0]},{k:'sign',x:99.2,z:0,faces:['dk-c55','dk-c61'],yaws:[0,0]}]; // five discs do not fit one post: two posts stay
 const r=dropClashing(items),left=r.items.map(i=>i.k+':'+i.x);
 assert.deepEqual(left,['bollard:0','bollard:0.5','sign:10','bike-rack:20.2','traffic-light:30','crossing-light:30','sign:30','lamp:40','wire-lamp:50','bench:50','barrier:60','barrier:60.2','steel-pole:70.2','bin:80','bin:80.4','sign:90','sign:95','sign:99','sign:99.2']);
 assert.equal(r.dropped,8);assert.deepEqual(r.kinds,{bollard:1,bin:2,bench:1,lamp:1,'junction-box':1,sign:2});
 const one=r.items.at(-3);assert.deepEqual([one.faces,one.yaws],[['dk-e33','dk-e33','dk-e17'],[0,3.1,0]]);assert.equal(r.plates,1,'one plate the post beside it already shows');assert.equal(r.merged,1);
 assert.deepEqual(r.items.slice(-2).map(i=>i.faces.length),[3,2],'the two posts with five discs between them are as they were');
 assert.equal(r.shared,1,'the walk signal 10 cm from the traffic light stands on its post');assert.equal(r.items.find(i=>i.k==='sign'&&i.z===.1).x,30,'a sign beside a signal stays where it is');
 // with the register's codes the plates have their real sizes: two small under-plates leave room for a second disc on one post
 const codes={'dk-c11-2':'DK:C11,2','dk-u-text':'DK:U:text','dk-u-bike':'DK:U:bike','dk-c22-1':'DK:C22,1'},pair=()=>[{k:'sign',x:0,z:0,faces:['dk-c11-2','dk-u-text','dk-u-bike'],yaws:[1.9,1.9,1.9]},{k:'sign',x:.15,z:.08,faces:['dk-c22-1'],yaws:[1.9]}];
 assert.equal(dropClashing(pair()).merged,0,'four full-size plates would hang too low');const real=dropClashing(pair(),.35,f=>codes[f]);assert.equal(real.merged,1);assert.deepEqual(real.items.map(i=>i.faces),[['dk-c11-2','dk-u-text','dk-u-bike','dk-c22-1']]);
 const again=dropClashing(r.items);assert.equal(again.dropped,0,'nothing more the second time');assert.equal(again.shared,0);assert.equal(again.plates,0);assert.equal(again.merged,0);
 assert.match((await import('node:fs')).readFileSync(new URL('../src/main-furniture.js',import.meta.url),'utf8'),/duplicate poles dropped`\);\}\n\s+\{const c=dropClashing\(mapped\.items,\.35,face=>mapped\.faces\?\.find\(f=>f\.face===face\)\?\.code\)/,'the last of the tidy-ups');
});

test('bicycles in racks cast no shadow of their own (hundreds of thin tubes crawled in the shadow map)',async()=>{
 const {createKnockables}=await import('../src/knockables.js');const THREE=await import('three');const part=[{geometry:new THREE.BoxGeometry(.1,1,.1),material:new THREE.MeshBasicMaterial()}];
 const meshOf=k=>{let m=null;k.group.traverse(o=>{if(o.isInstancedMesh)m=o;});return m;};
 assert.equal(meshOf(createKnockables([{id:'a',x:0,z:0,yaw:0}],part,{})).castShadow,true,'a bin, a bench: as before');
 const bike=meshOf(createKnockables([{id:'b',x:0,z:0,yaw:0}],part,{shadow:false}));assert.equal(bike.castShadow,false);assert.equal(bike.receiveShadow,true,'they still stand in the roofs\' shadow');
 const src=(await import('node:fs')).readFileSync(new URL('../src/mapped-furniture.js',import.meta.url),'utf8');assert.match(src,/footprint:\[\.2,\.85\],shadow:false/,'the parked bicycles are made that way');
});
