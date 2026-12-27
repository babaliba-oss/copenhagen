// Israels Plads (src/copenhagen/israels-plads.js, docs/places/israels-plads.md).
// "also work on israel plads, this is not how it looks like irl. It has a football court, some concrete steps, the benches go
// in a circle around the trees, etc. Pls check" (Daniel, 27 Dec 2026).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import zlib from 'node:zlib';
import {PLADS,createIsraelsPlads,pladsFolds,foldFrame,foldHeightAt,pladsDecks,pladsFurniture,hidePladsHouses,takePladsCreek,inRing} from '../src/copenhagen/israels-plads.js';
import {encodeTerrain,decodeTerrain,setTerrain,groundAt,levelGround,setRaisedDecks,addRaisedDecks,raisedDeckAt,rideDeck,deckBlocks,raisedDecks} from '../src/terrain.js';

const circle=(cx,cz,rx,rz,n)=>Array.from({length:n+1},(_,i)=>[cx+Math.cos(i/n*Math.PI*2)*rx,cz+Math.sin(i/n*Math.PI*2)*rz]);
const sq=(x,z,h)=>[[x-h,z-h*1.4],[x+h,z-h*1.4],[x+h,z+h*1.4],[x-h,z+h*1.4],[x-h,z-h*1.4]];
const DATA={parks:[{id:PLADS.court,rings:[circle(-461,-328,20,19.9,76)]},{id:PLADS.bowl,rings:[circle(-498.5,-306.7,9.3,10.7,21)]}],trees:PLADS.planters.map(p=>({p:[p[0]+.2,p[1]-.1]})),
 buildings:[[-428.7,-338.8],[-523.7,-318.6],[-483,-376.6],[-468.5,-281]].map((c,i)=>({id:PLADS.houses[i],rings:[sq(c[0],c[1],1.6)]}))};
const box=m=>{const a=m.geometry.attributes.position.array;let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;for(let i=0;i<a.length;i+=3){x0=Math.min(x0,a[i]);x1=Math.max(x1,a[i]);y0=Math.min(y0,a[i+1]);y1=Math.max(y1,a[i+1]);z0=Math.min(z0,a[i+2]);z1=Math.max(z1,a[i+2]);}return {x0,x1,y0,y1,z0,z1};};

test('a fold: level with the floor at its tip and along the street, highest at the crest\'s end, and down to the floor in sitting steps',()=>{
 for(const F of pladsFolds()){const mid=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],n=F.steps,riser=F.height/n;
  assert.equal(F.heightAt(...F.tip),0);for(const s of F.street)assert.ok(Math.abs(F.heightAt(...s))<1e-9,'level at the street\'s edge');
  assert.ok(Math.abs(F.heightAt(...mid(F.crest,F.tip,1e-6))-F.height)<1e-3,'the crest\'s end is the top');
  assert.ok(riser<=.45,F.id+': a step of '+riser.toFixed(2)+' m can be stepped onto');assert.ok(riser>=.3,'and is a step to sit on');
  // across the steps near their far end: n levels, each one riser over the last, the first one riser over the floor
  const a=mid(F.tip,F.low,.999),b=mid(F.tip,F.crest,.999),seen=[];for(let i=0;i<400;i++){const p=mid(a,b,(i+.5)/400),h=F.heightAt(p[0],p[1]);if(!seen.length||Math.abs(h-seen.at(-1))>1e-6)seen.push(h);}
  assert.equal(seen.length,n);for(let k=0;k<n;k++)assert.ok(Math.abs(seen[k]-riser*(k+1)*.999)<.01,'step '+(k+1)+' at '+seen[k].toFixed(2));
  // half way out from the tip every step is half as high: the steps fan out from the tip
  const half=F.heightAt(...mid(mid(F.tip,F.low,.5),mid(F.tip,F.crest,.5),.999));assert.ok(Math.abs(half-F.height/2)<.02);
  // the other side of the crest is one plane from the street up
  const p=mid(mid(F.tip,F.crest,.6),F.street[0],.5);assert.ok(Math.abs(F.heightAt(p[0],p[1])-F.height*.6*.5)<.02,'half way down the plane, half the crest\'s height there');
  assert.ok(inRing(p[0],p[1],F.outline));assert.equal(foldHeightAt(-480,-330),0,'the floor between the folds');}
 assert.deepEqual(pladsFolds().map(F=>F.id),['west','east']);for(const F of PLADS.folds)assert.ok(F.height+PLADS.foldBase<2.3,'nothing passes under a fold: a car\'s headroom is 2.3 m');
 const F=foldFrame({tip:[0,0],low:[0,10],crest:[4,10],street:[[10,5]],height:2,steps:4});assert.equal(F.heightAt(.5,9.9),.5*.99);assert.equal(F.heightAt(3.9,9.99),2*.999);assert.deepEqual(F.base(2),[2,10]);
});

test('the square is built: court, cage with its ways in, bowl, a round bench at every tree, two folds, a creek, four stair houses',()=>{
 const h=createIsraelsPlads(structuredClone(DATA),()=>3),C=PLADS.colour,by=c=>h.group.children.find(m=>m.name==='Plads '+c);
 assert.deepEqual({court:h.count.court,bowl:h.count.bowl,planters:h.count.planters,folds:h.count.folds,houses:h.count.houses,hoops:h.count.hoops,gates:h.count.gates},{court:1,bowl:1,planters:12,folds:2,houses:4,hoops:2,gates:3});
 assert.equal(h.count.steps,PLADS.folds.reduce((t,F)=>t+F.steps,0));assert.ok(h.count.bars>500,h.count.bars+' bars in the cage');assert.equal(h.count.stones,PLADS.creek.stones);
 for(const c of [C.rubber,C.court,C.line,C.concrete,C.gravel,C.wood,C.granite,C.riser,C.corten,C.steel,C.stone,C.bar,C.board,C.hoop])assert.ok(by(c),'drawn in '+c);
 // the court lies on the ground a little over the paving, inside the dark ring; the lines over the court
 const rubber=box(by(C.rubber)),court=box(by(C.court)),line=box(by(C.line));assert.ok(Math.abs(rubber.y0-3-PLADS.lift.ring)<1e-6&&Math.abs(court.y0-3-PLADS.lift.court)<1e-6);assert.ok(line.y0>court.y1&&rubber.y1<court.y0);
 // a rail along a fold's street edge where the street lies well under the square's floor (Rømersgade lies 0.8 to 1.2 m lower: the rust edge stood there with no rail, ship 208)
 {const steel=g=>createIsraelsPlads(structuredClone(DATA),g).group.children.find(m=>m.name==='Plads '+C.steel).geometry.attributes.position.count,flat=steel(()=>3),low=steel((x,z)=>x<-530?2:3),shallow=steel((x,z)=>x<-530?2.7:3);
  assert.ok(low>flat+200,'the west fold\'s edge along the lower street has its rail: '+flat+' -> '+low+' steel corners');assert.ok(shallow<low&&shallow-flat<80,'none along a street 30 cm lower, a kerb\'s height (only the high end\'s rail reaches a little further): '+shallow);}
 // the ring is not laid under the court: a centimetre apart and each cut into its own triangles, the dark sheet came through the pale one in black patches (ship 208, a real graphics chip)
 {const p=by(C.rubber).geometry.attributes.position,ring=DATA.parks.find(q=>q.id===PLADS.court).rings[0];let under=0,n=0;for(let i=0;i<p.count;i+=3){const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;n++;if(inRing(x,z,ring))under++;}assert.ok(n>50,'the ring is there: '+n+' triangles');assert.equal(under,0,'none of them under the court');}
 assert.ok(rubber.x0<court.x0&&rubber.x1>court.x1&&rubber.z0<court.z0&&rubber.z1>court.z1,'the ring reaches beyond the court on every side');
 // the cage: bars to 3.2 m, solid but for the ways in
 const cage=h.group.children.find(m=>m.name==='Plads cage');assert.ok(cage.material.transparent);assert.ok(Math.abs(box(cage).y1-3-PLADS.fence.h)<1e-6);
 const fence=h.obstacles.filter(o=>o.kind==='fence');assert.ok(fence.length>=30);const at=(x,z)=>fence.some(o=>inRing(x,z,o.rings[0]));
 for(const g of PLADS.gates)assert.equal(at(g[0],g[1]),false,'a way in at '+g);let shut=0;for(const q of PLADS.cage)if(!PLADS.gates.some(g=>Math.hypot(g[0]-q[0],g[1]-q[1])<PLADS.gate))shut+=at(q[0],q[1])?1:0;assert.ok(shut>=8,shut+' of the cage\'s read points lie in the fence');
 // a round bench at each of the twelve trees, at the tree's own place, solid, a seat's height
 const bench=h.obstacles.filter(o=>o.kind==='bench');assert.equal(bench.length,12);for(const [i,p] of PLADS.planters.entries()){const o=bench[i],cx=(o.bbox[0]+o.bbox[2])/2,cz=(o.bbox[1]+o.bbox[3])/2;assert.ok(Math.hypot(cx-p[0]-.2,cz-p[1]+.1)<.15,'round the tree');assert.equal(o.height,PLADS.planter.h);assert.ok(o.bbox[2]-o.bbox[0]>4.8);}
 const wood=box(by(C.wood));assert.ok(Math.abs(wood.y1-3-PLADS.planter.h)<1e-6);
 // the folds: granite up to the crest, a rust wall and a railing at the far end; no fold is an obstacle (it is walked: a raised deck)
 const g=box(by(C.granite));assert.ok(Math.abs(g.y1-(3+PLADS.foldBase+Math.max(...PLADS.folds.map(F=>F.height))))<1e-6);assert.ok(!h.obstacles.some(o=>/fold/.test(o.kind)));
 assert.ok(box(by(C.steel)).y1>3+2.2+PLADS.rail.h-.2,'a railing on the high end');
 // the stair houses: glass boxes, the one on the west fold stands on the fold
 assert.deepEqual(h.hidden,PLADS.houses.map(id=>'kk-'+id));const houses=h.obstacles.filter(o=>o.kind==='house');assert.equal(houses.length,4);
 const glass=h.group.children.find(m=>m.name==='Plads glass');assert.ok(glass.material.transparent);assert.ok(box(glass).y1>3+foldHeightAt(-523.7,-318.6)+PLADS.house.h-.1,'the west stair house on the fold, '+foldHeightAt(-523.7,-318.6).toFixed(2)+' m up');
 // the creek is the map's own water, taken out of the waters (no pool to swim in, no ground sunk for it) and drawn as a sheet on the floor
 assert.equal(h.count.creek,0);const wet={...structuredClone(DATA),water:[{id:'lake',rings:[[[0,0],[5,0],[5,5],[0,0]]]},{id:PLADS.creek.water,rings:[[[-512.4,-352.5],[-511.5,-261.3],[-518,-266],[-517,-283.7],[-512.4,-352.5]]]}]},waters=wet.water;
 assert.equal(takePladsCreek(wet).id,PLADS.creek.water);assert.equal(wet.water,waters,'the same list, one water fewer');assert.deepEqual(waters.map(w=>w.id),['lake']);assert.equal(takePladsCreek(wet).id,PLADS.creek.water,'kept on the data');
 const w=createIsraelsPlads(wet,()=>3),creek=w.group.children.find(m=>m.name==='Plads creek');assert.equal(w.count.creek,1);assert.ok(creek&&Math.abs(box(creek).y0-3-PLADS.lift.creek)<1e-6&&box(creek).z1>-262&&box(creek).z0<-352);assert.equal(creek.castShadow,false);
 // without the map's outlines nothing of the court or the bowl is guessed
 const bare=createIsraelsPlads({parks:[],trees:[],buildings:[]},()=>0);assert.equal(bare.count.court,0);assert.equal(bare.count.bowl,0);assert.equal(bare.count.planters,12,'the trees\' places are the square\'s own');
});

test('the furniture on the square: no single bench by a round one or on the court\'s ring, loose pieces on a fold stand on it',()=>{
 const items=[{k:'bench',x:-465.9,z:-355.5},{k:'bench',x:-470,z:-391.5},{k:'bench',x:-516.5,z:-320},{k:'bin',x:-531.3,z:-300},{k:'park-lamp',x:-522,z:-310},{k:'bench',x:-400,z:-300},{k:'goal',x:-461.2,z:-344},{k:'bench',x:-498,z:-306}],r=pladsFurniture(items,{bowl:DATA.parks[1].rings[0]});
 assert.equal(r.dropped,3,'by a round bench, on the ring, in the bowl');assert.equal(pladsFurniture([{k:'bench',x:-498,z:-306}]).dropped,0,'the bowl is the map\'s: not guessed without it');assert.equal(r.lifted,2);assert.deepEqual(r.items.map(i=>i.k),['bench','bin','park-lamp','bench','goal']);
 assert.ok(Math.abs(r.items[0].drop-PLADS.foldBase-foldHeightAt(-516.5,-320))<1e-9&&r.items[0].drop>.6,'the bench on the west fold stands '+r.items[0].drop.toFixed(2)+' m up');assert.equal(r.items[2].drop,undefined,'a lamp post is left as it stands');assert.equal(r.items[3].drop,undefined);
 const houses=[{id:PLADS.houses[0]},{id:'other'},{id:PLADS.buried.building}];assert.deepEqual(hidePladsHouses(houses),['kk-'+PLADS.houses[0],PLADS.buried.part],'the city model\'s parts not to draw');assert.equal(houses[0].gone,true);assert.equal(houses[1].gone,undefined);assert.equal(houses[2].gone,true,'the ramp\'s round block under the west fold');
 const creek=[[-512.4,-352.5],[-511.5,-261.3],[-518,-266],[-517,-283.7],[-512.4,-352.5]];assert.equal(pladsFurniture([{k:'bench',x:-513.5,z:-300},{k:'bench',x:-511.2,z:-300},{k:'bench',x:-505,z:-300},{k:'bin',x:-513.5,z:-300}],{creek}).dropped,2,'a bench in the creek or within a metre of it');
});

test('the ground under a fold is levelled, and the fold is walked as a raised deck: on at its foot, up step by step, not off its high side',()=>{
 const size=121,cell=3,extent=180,ground=new Float32Array(size*size),hump=(x,z)=>3+2.4*Math.exp(-((x+30)**2+(z-20)**2)/400);for(let j=0;j<size;j++)for(let i=0;i<size;i++)ground[j*size+i]=hump(-extent+i*cell,-extent+j*cell);
 setTerrain(decodeTerrain(encodeTerrain({size,cell,extent,ground})));assert.ok(groundAt(-30,20)>5.3);
 const F=foldFrame({id:'t',tip:[-10,-10],low:[-10,40],crest:[-22,40],street:[[-50,30]],height:2.4,steps:6,datum:[20,20]}),level=groundAt(20,20);
 const moved=levelGround([F.outline],level,{margin:9});assert.ok(moved>100,moved+' samples');
 for(const [x,z] of [[-30,20],[-15,30],[-40,28],[-11,-5]])assert.ok(Math.abs(groundAt(x,z)-level)<.02,'level under the fold at '+x+','+z+': '+groundAt(x,z).toFixed(2));
 assert.ok(groundAt(-16,52)>level+.05&&Math.abs(groundAt(-16,52)-hump(-16,52))<.02,'12 m off the fold the ground is its own');assert.ok(groundAt(-16,45)<hump(-16,45)-.08&&groundAt(-16,45)>level,'eased down round the fold');assert.equal(levelGround([F.outline],level+9),0,'never raised');
 // the deck
 setRaisedDecks([]);const y=level+PLADS.foldBase;assert.equal(addRaisedDecks([{id:'t',rings:[F.outline],heightAt:(x,z)=>y+F.heightAt(x,z)}]),1);assert.equal(addRaisedDecks([{id:'t',rings:[F.outline],heightAt:(x,z)=>y+F.heightAt(x,z)}]),1,'the same id replaces');
 setRaisedDecks([]);assert.equal(raisedDecks().length,1,'kept when the sea sets its own decks');assert.equal(raisedDeckAt(30,30),null);
 const body={x:-9,z:39,deckY:null};rideDeck(body);assert.equal(body.deckY,null,'on the floor before the steps');
 let last=null;for(let x=-10.2;x>-21.9;x-=.25){const next={x,z:39};assert.equal(deckBlocks(body,next,'walk'),false,'walking up the steps at x '+x.toFixed(2));body.x=x;rideDeck(body);assert.ok(body.deckY!=null,'on the fold at x '+x.toFixed(2));if(last!=null)assert.ok(body.deckY-last<.45&&body.deckY>=last-1e-9);last=body.deckY;}
 assert.ok(Math.abs(last-(y+2.4*.98))<.06,'at the crest: '+(last-y).toFixed(2)+' m up');
 assert.equal(deckBlocks(body,{x:-22,z:41},'walk'),true,'not off the far end, 2.3 m down');body.x=-30;body.z=33;rideDeck(body);assert.ok(body.deckY>y+1,'over the crest onto the plane');
 assert.equal(deckBlocks({x:-30,z:45,deckY:null},{x:-30,z:35},'walk'),true,'nobody walks into the fold\'s high side from the ground');assert.equal(deckBlocks({x:-60,z:30,deckY:null},{x:-45,z:28},'car'),true,'no car drives onto a fold');
 setTerrain(null);assert.equal(raisedDecks().length,0,'gone with the ground field');
});

test('the wiring: houses hidden, ground levelled, folds as decks, furniture and footways kept off them',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),fur=fs.readFileSync('src/main-furniture.js','utf8');
 assert.match(main,/for\(const id of hidePladsHouses\(data\.buildings\)\)placeHidden\.add\(id\);takePladsCreek\(data\);/);
 assert.match(main,/for\(const F of pladsFolds\(\)\)n\+=levelGround\(\[F\.outline\],groundAt\(F\.datum\[0\],F\.datum\[1\]\),PLADS\.level\);/);
 assert.match(main,/const p=createIsraelsPlads\(data,groundAt\);cityModel\.add\(p\.group\);addSolids\(p\.obstacles\);addRaisedDecks\(pladsDecks\(groundAt\)\);/);
 assert.match(main,/if\(city\.id==='copenhagen'\)houses\.push\(\.\.\.pladsFolds\(\)\.map\(F=>\(\{id:'israels-plads-'\+F\.id,rings:\[F\.outline\]\}\)\)\);/,'a footway across a fold is dropped from the walkers\' graph');
 assert.match(fur,/const p=pladsFurniture\(mapped\.items,\{loose:LOOSE,bowl:data\?\.parks\?\.find\(q=>q\.id===PLADS\.bowl\)\?\.rings\?\.\[0\],creek:data\?\.pladsCreek\?\.rings\?\.\[0\]\}\);mapped\.items=p\.items;/);assert.ok(fur.indexOf('pladsFurniture(mapped.items')<fur.indexOf('GROUND_LIFT.ro'),'before the loose pieces are set on the drawn ground');
 assert.ok(fs.existsSync('docs/places/israels-plads.md'));
 assert.match(fs.readFileSync('public/cities/index.json','utf8'),/Israels Plads' ball court ring, its cage, its two folds and the stepping stones by its creek \(where they lie, read off the photograph\): contains data from Klimadatastyrelsen, GeoDanmark Ortofoto/,'the orthophoto is credited for what was read off it');
});

test('Israels Plads in the pack: the court and the bowl are mapped pitches, a tree stands at each of the twelve places, the four stair houses are there',()=>{
 const root='public/cities/copenhagen/';let b=fs.readFileSync(root+'city.pack');if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const pack=JSON.parse(b);
 const court=pack.parks.find(p=>p.id===PLADS.court),bowl=pack.parks.find(p=>p.id===PLADS.bowl);assert.ok(court?.rings?.[0]?.length>20&&bowl?.rings?.[0]?.length>10);
 for(const q of court.rings[0])assert.ok(inRing(q[0],q[1],PLADS.ring),'the court lies inside the dark ring read off the orthophoto: '+q);
 for(const p of PLADS.planters)assert.ok(pack.trees.some(t=>t.p&&Math.hypot(t.p[0]-p[0],t.p[1]-p[1])<1),'a mapped tree at '+p);
 for(const id of PLADS.houses)assert.ok(pack.buildings.some(q=>q.id===id),id);
 const index=JSON.parse(fs.readFileSync(root+'buildings3d-index.json','utf8')),ids=new Set(index.tiles.flatMap(t=>t.parts.map(p=>p.id)));for(const id of PLADS.houses)assert.ok(ids.has('kk-'+id),'the model has a part kk-'+id+' to hide');assert.ok(ids.has(PLADS.buried.part)&&pack.buildings.some(q=>q.id===PLADS.buried.building),'the ramp\'s round block');
 {const r=pack.buildings.find(q=>q.id===PLADS.buried.building).rings[0],c=r.reduce((t,q)=>[t[0]+q[0]/r.length,t[1]+q[1]/r.length],[0,0]);assert.ok(foldHeightAt(c[0],c[1])>1,'it lies under the west fold');}
 assert.ok(pack.water.some(w=>w.id===PLADS.creek.water),'the creek is mapped as water');
 // the west stair house stands on the west fold, the east one beside the east fold's tip; no tree of the square on a fold
 const folds=pladsFolds(),mid=id=>{const r=pack.buildings.find(q=>q.id===id).rings[0];return r.reduce((t,q)=>[t[0]+q[0]/r.length,t[1]+q[1]/r.length],[0,0]);};
 assert.ok(foldHeightAt(...mid('osm-way-160725802'),folds)>.8);assert.equal(foldHeightAt(...mid('osm-way-160725801'),folds),0);for(const p of PLADS.planters)assert.equal(foldHeightAt(p[0],p[1],folds),0);
 // the walkers' graph: no footway but the spur to the west stair house lies in a fold
 const walks=JSON.parse(fs.readFileSync(root+'mobility.json','utf8')).walks;let inside=0;for(const e of walks.edges){if(e.from>e.to)continue;const p=e.points[0];if(p[0]<-560||p[0]>-395||p[1]<-410||p[1]>-255)continue;if(e.points.some(q=>folds.some(F=>inRing(q[0],q[1],F.outline))))inside++;}
 assert.ok(inside<=2,inside+' footways with a point in a fold');
});
