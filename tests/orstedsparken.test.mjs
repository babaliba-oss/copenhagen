// Ørstedsparken's lake and footbridge (src/copenhagen/orstedsparken.js, src/terrain.js sinkLakeBed, footAt).
// "fix the bridge in the park / water looks bad there" (Daniel, 27 Dec 2026): the bridge lay on a dam of lawn that cut the
// lake in two, and the water stopped metres short of its shore behind a saw-toothed band of bank.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import zlib from 'node:zlib';
import {encodeTerrain,decodeTerrain,setTerrain,groundAt,waterAt,sinkLakeBed,footAt,setRaisedDecks,addRaisedDecks,raisedDeckAt,isRaisedDeck,rideDeck,deckBlocks,flattenWaterBodies,raiseDryHollows,levelBanks} from '../src/terrain.js';
import {PARK,parkLake,lakeLevel,sinkParkLake,parkBridge,createParkBridge,softShore,lakeLandings,createLakeBushes} from '../src/copenhagen/orstedsparken.js';
import {inWaterPolygons} from '../src/geo.js';
import {extractQuayEdges} from '../src/quay.js';

// a field 3 m to the sample: land at 2 m, a lake's level at -3 with its blurred bank, and a ridge across it at z=0 (the bridge in the elevation model)
const LAKE=[[-30,-45],[30,-45],[30,45],[-30,45]],STRIP={id:PARK.bridge,kind:'Jalkakäytävä (Silta)',rings:[[[-40,-2],[40,-2],[40,2],[-40,2]]]};
function lay(){const size=81,cell=3,extent=120,ground=new Float32Array(size*size),water=new Float32Array(size*size).fill(NaN);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){const x=-extent+i*cell,z=-extent+j*cell,k=j*size+i,d=Math.max(Math.abs(x)-30,Math.abs(z)-45); // d: metres outside the outline
  ground[k]=Math.abs(z)<6?2:Math.max(-3,Math.min(2,-3+(d+9)*5/18));if(d<6)water[k]=-3;}
 const buf=encodeTerrain({size,cell,extent,ground,water});return setTerrain(decodeTerrain(buf));}
const data=()=>({water:[{id:PARK.lake,kind:'lake',rings:[LAKE]}],pavement:[STRIP,{id:'path',kind:'Jalkakäytävä',rings:[[[50,-2],[60,-2],[60,2],[50,2]]]}]});

test('the lake\'s bed: inside the outline the ground goes under the water, deeper away from the shore; nothing outside moves',()=>{
 lay();const before=[];for(let x=-60;x<=60;x+=3)before.push(groundAt(x,20));
 assert.ok(groundAt(-27,20)>-3+.5,'the blurred bank stood over the water inside the outline');assert.ok(groundAt(0,0)>1.5,'and the bridge\'s ridge across the lake');
 const n=sinkLakeBed([LAKE],-3,PARK.bed);assert.ok(n>500,'samples lowered '+n);
 for(let x=-27;x<=27;x+=3)for(const z of [-39,0,20]){const d=Math.min(30-Math.abs(x),45-Math.abs(z)),g=groundAt(x,z);assert.ok(Math.abs(g-(-3-Math.min(PARK.bed.deep,PARK.bed.shallow+PARK.bed.fall*d)))<1e-4,`bed at ${x},${z}: ${g}`);}
 assert.ok(groundAt(-27,20)<=-3-PARK.bed.shallow,'under the water at the first sample inside the shore');assert.ok(Math.abs(groundAt(0,0)-(-3-PARK.bed.deep))<1e-4,'the ridge under the bridge is gone');
 let k=0;for(let x=-60;x<=60;x+=3,k++)if(Math.abs(x)>30)assert.equal(groundAt(x,20),before[k],'outside the outline nothing moves ('+x+')');
 assert.equal(sinkLakeBed([LAKE],-3,PARK.bed),0,'done once: nothing more to lower');assert.equal(sinkLakeBed([LAKE],NaN),0);assert.equal(sinkLakeBed([],-3),0);
 // an island (a second ring) keeps its ground
 lay();sinkLakeBed([LAKE,[[-6,10],[6,10],[6,22],[-6,22]]],-3,PARK.bed);assert.ok(Math.abs(groundAt(0,16)+3)<1e-4,'the island keeps its ground');assert.ok(groundAt(-15,16)<-3-PARK.bed.shallow,'the bed beside it');
 // paving mapped out into the lake (a landing): the ground under it and a cell round it stays, the bed goes on beyond
 lay();const landing=[[-2,-45],[2,-45],[2,-36],[-2,-36]],was=[groundAt(0,-42),groundAt(0,-39),groundAt(3,-39)];sinkLakeBed([LAKE],-3,{...PARK.bed,keep:[landing]});
 assert.deepEqual([groundAt(0,-42),groundAt(0,-39),groundAt(3,-39)],was,'under the landing and beside it');assert.ok(was[0]>-3+.4,'(the bank it lies on)');assert.ok(groundAt(0,-27)<-3-PARK.bed.shallow&&groundAt(12,-39)<-3-PARK.bed.shallow,'the bed 9 m off it');
 setTerrain(null);
});

test('the bridge is a raised deck from bank to bank: the walkers\' ground too, no paving at ground level, nobody off its sides',()=>{
 lay();const d=data(),r=sinkParkLake(d,{waterAt,sink:sinkLakeBed});assert.equal(r.level,-3);assert.ok(r.moved>500);assert.equal(lakeLevel(parkLake(d),waterAt),-3);
 const B=parkBridge(d,groundAt);assert.ok(B&&B.id==='orstedsparken-bridge'&&B.walk===true&&B.deck===d.pavement[0]);
 assert.ok(Math.abs(B.length-80)<.01&&Math.abs(B.half-2)<1e-6&&Math.abs(B.a[0]+40)<1e-6&&Math.abs(B.a[1])<1e-6&&Math.abs(B.b[0]-40)<1e-6,'it runs the way of its long sides, its ends the middles of its width');assert.ok(Math.abs(B.shores[0]-10)<.6&&Math.abs(B.shores[1]-70)<.6,'the water begins 10 m along it and ends at 70: '+B.shores);
 assert.ok(Math.abs(B.ends[0]-2)<1e-4&&Math.abs(B.ends[1]-2)<1e-4);assert.ok(Math.abs(B.heightAt(0,0)-(2+PARK.deck.lift))<1e-4,'level between two banks of one height');
 for(let x=-39;x<=39;x+=2)assert.ok(B.heightAt(x,0)>=groundAt(x,0)+PARK.deck.lie-1e-6,'never under the bank it lies on ('+x+')');
 assert.ok(B.heightAt(0,0)-groundAt(0,0)>5,'over the bed in the middle');assert.ok(B.heightAt(-39,0)-groundAt(-39,0)<.45,'and within a step of the ground at its end');
 setRaisedDecks([]);addRaisedDecks([B]);setRaisedDecks([]); // the sea sets its own afterwards (sea.js): a built deck stays
 assert.ok(isRaisedDeck(d.pavement[0])&&!isRaisedDeck(d.pavement[1]),'the strip is no paving at ground level (main.js world.pavement, quay.js)');
 assert.ok(Math.abs(footAt(0,0)-B.heightAt(0,0))<1e-9,'a walker crossing it stands on its planks');assert.equal(footAt(0,10),groundAt(0,10),'beside it: the ground');assert.equal(footAt(55,0),groundAt(55,0));
 assert.ok(Math.abs(raisedDeckAt(0,0)-B.heightAt(0,0))<1e-9);
 // the player: on at the end, across, not off the side over the water, not onto it from the water below
 const p={x:-39,z:0};rideDeck(p);assert.ok(p.deckY!=null,'on at the end');p.x=0;rideDeck(p);assert.ok(Math.abs(p.deckY-B.heightAt(0,0))<1e-9);
 assert.equal(deckBlocks({x:0,z:0,deckY:p.deckY},{x:0,z:3},'walk'),true,'the girder is in the way');assert.equal(deckBlocks({x:0,z:0,deckY:p.deckY},{x:2,z:0},'walk'),false);
 const swimmer={x:0,z:6};rideDeck(swimmer);assert.equal(swimmer.deckY??null,null,'under it one is in the water');assert.equal(deckBlocks(swimmer,{x:0,z:1},'walk'),false,'and passes under');
 setRaisedDecks([]);setTerrain(null);assert.equal(footAt(0,0),0,'no terrain, no decks: the flat ground');
});

test('the bridge drawn: planks between two lattice girders, two trestles in the water, a stone pier at each corner',()=>{
 lay();const d=data();sinkParkLake(d,{waterAt,sink:sinkLakeBed});const B=parkBridge(d,groundAt),b=createParkBridge(B,{water:-3,groundAt}),top=2+PARK.deck.lift;
 assert.equal(b.group.name,'Ørstedsparken bridge');assert.ok(b.count.planks>200&&b.count.bars>600&&b.count.posts>=80,JSON.stringify(b.count));assert.equal(b.count.trestles,2);assert.equal(b.count.piers,4);assert.equal(b.obstacles.length,4);
 const box=n=>{const m=b.group.children.find(c=>c.name==='Ørstedsparken bridge '+n);assert.ok(m,n);m.geometry.computeBoundingBox();const q=m.geometry.boundingBox;assert.ok([q.min.x,q.min.y,q.min.z,q.max.x,q.max.y,q.max.z].every(Number.isFinite),n+' has no broken corner');return q;};
 const wood=box('wood'),iron=box('iron'),stone=box('stone'),foot=box('foot');
 assert.ok(Math.abs(wood.max.y-top)<.01&&wood.min.y>top-.1,'the planks\' top is the deck');assert.ok(wood.min.x>-41&&wood.max.x<41&&wood.max.z-wood.min.z>PARK.deck.walk-.01,'from end to end, the walk\'s width');
 assert.ok(Math.abs(iron.max.y-(top+PARK.girder.above+PARK.girder.chord[1]/2))<.03,'the girders\' top chord is the parapet, '+PARK.girder.above+' m over the deck');
 assert.ok(iron.min.y<-3+.5&&iron.min.y>-3,'the trestles\' legs stand on their footings just over the water');assert.ok(foot.max.y>-3&&foot.max.y<-3+.5&&foot.min.y<-3-PARK.bed.deep,'a footing shows over the water and goes down into the bed');
 assert.ok(foot.min.x>-30&&foot.max.x<30,'both trestles in the water');assert.ok(stone.min.y<2&&Math.abs(stone.max.y-(2+PARK.pier[1]+PARK.pier[3]))<.01,'the piers stand on the bank');
 for(const o of b.obstacles){assert.ok(o.rings[0].length===4&&o.height>1.5);const c=o.rings[0].reduce((t,q)=>[t[0]+q[0]/4,t[1]+q[1]/4],[0,0]);assert.ok(Math.abs(Math.abs(c[0])-39.6)<.6&&Math.abs(Math.abs(c[1])-2.2)<.6,'at a corner of an end: '+c.map(v=>v.toFixed(1)));assert.ok(!inWaterPolygons(d.water,c[0],c[1]));}
 // a lake too narrow for trestles gets none; no strip, no bridge
 const few=createParkBridge({...B,shores:[35,45]},{water:-3,groundAt});assert.equal(few.count.trestles,0);assert.equal(parkBridge({water:d.water,pavement:[]},groundAt),null);assert.equal(createParkBridge(null).count.planks,0);
 const soft=softShore(d);assert.equal(soft(0,20),true);assert.equal(soft(40,20),false);assert.equal(softShore({water:[]})(0,0),false);
 // banks of earth: the lake is marked soft, and a soft water body gets no quay wall and no stones at its edge
 assert.equal(parkLake(d).soft,true);assert.equal(extractQuayEdges(d.water,{parks:[{rings:[[[-80,-80],[80,-80],[80,80],[-80,80]]]}]},{extent:2400}).length,0);
 assert.ok(extractQuayEdges([{rings:[LAKE]}],{parks:[{rings:[[[-80,-80],[80,-80],[80,80],[-80,80]]]}]},{extent:2400}).length>3,'any other water has its bank');
 setTerrain(null);
});

test('bushes along the shore: a little back from the water, none on a path, none at the bridge\'s ends',()=>{
 lay();const d=data();d.pavement.push({id:'shore-path',kind:'Jalkakäytävä',rings:[[[31,10],[34,10],[34,30],[31,30]]]});sinkParkLake(d,{waterAt,sink:sinkLakeBed});
 const b=createLakeBushes(d,groundAt),K=PARK.bushes;assert.ok(b.count>70&&b.count<160,'round a shore of 300 m: '+b.count);const mesh=b.group.children[0];assert.ok(mesh.isInstancedMesh&&mesh.count===b.count&&mesh.castShadow===false);
 for(const q of b.spots){assert.ok(!inWaterPolygons(d.water,q.x,q.z),'on the bank');const out=Math.max(Math.abs(q.x)-30,Math.abs(q.z)-45);assert.ok(out>0&&out<K.out[1]+K.r[1]*.3+.01,'within '+K.out[1]+' m of the water: '+out.toFixed(2));
  assert.ok(Math.abs(q.z)>2+K.clearBridge-.01||Math.abs(q.x)>40+K.clearBridge-.01,'none at the bridge');assert.ok(!(q.x>31-K.clearPath&&q.x<34+K.clearPath&&q.z>10-K.clearPath&&q.z<30+K.clearPath),'none on or beside the path');}
 assert.ok(b.spots.some(q=>q.x>30&&q.z>32)&&b.spots.some(q=>q.x<-30),'on every side');assert.equal(createLakeBushes({water:[]},groundAt).count,0);setTerrain(null);
});

test('wired in: the bed before the ground is drawn, the deck before the sea, the walkers on footAt',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),sp=fs.readFileSync('src/skinned-people.js','utf8'),pm=fs.readFileSync('src/person-model.js','utf8');
 const bed=main.indexOf('sinkParkLake(data,{waterAt,sink:sinkLakeBed})'),banks=main.indexOf('levelBanks((x,z)=>inWaterPolygons(data.water,x,z))'),bare=main.indexOf('cityModel.add(createTerrainGround('),deck=main.indexOf('cphParkBridge=city.id===\'copenhagen\'&&hasTerrain()?parkBridge(data,groundAt):null;if(cphParkBridge)addRaisedDecks([cphParkBridge]);'),sea=main.indexOf('sea=createSea(data.water,data,{helsinkiHarbour:helsinki');
 assert.ok(banks>0&&bed>banks&&bare>bed,'after the banks are levelled for the quays, before the bare ground is made');assert.ok(deck>bare&&sea>deck,'the deck is known before the sea builds its bridges');
 assert.match(main,/wet:\(soft=>\(x,z\)=>inWaterPolygons\(data\.water,x,z\)&&!soft\?\.\(x,z\)\)\(city\.id==='copenhagen'\?softShore\(data\):null\)/,'the bare ground beside the lake follows the bank');
 assert.match(main,/const b=createLakeBushes\(data,groundAt\);if\(b\.count\)\{cityModel\.add\(b\.group\);/);
 assert.match(main,/createParkBridge\(cphParkBridge,\{water:lakeLevel\(parkLake\(data\),waterAt\),groundAt\}\);cityModel\.add\(b\.group\);addSolids\(b\.obstacles\);/);
 for(const s of [sp,pm])assert.match(s,/import \{footAt as groundAt\} from '\.\/terrain\.js';/,'the people are drawn on footAt');
 assert.match(fs.readFileSync('docs/COPENHAGEN.md','utf8'),/### Ørstedsparken: the lake, the bridge and the monuments/);assert.match(fs.readFileSync('docs/places/ørstedsparken.md','utf8'),/## The lake and the bridge/);
});

test('the pack: the real lake comes out to its shore and the real bridge crosses it on the ground of its two banks',()=>{
 const d=JSON.parse(zlib.gunzipSync(fs.readFileSync('public/cities/copenhagen/city.pack')));let tb=fs.readFileSync('public/cities/copenhagen/terrain.pack');if(tb[0]===31)tb=zlib.gunzipSync(tb);
 setTerrain(decodeTerrain(tb.buffer.slice(tb.byteOffset,tb.byteOffset+tb.byteLength)));const wet=(x,z)=>inWaterPolygons(d.water,x,z);flattenWaterBodies();raiseDryHollows(wet);levelBanks(wet);
 const lake=parkLake(d);assert.ok(lake&&lake.rings[0].length>60,'the lake is in the pack');assert.ok(d.pavement.some(p=>p.id===PARK.bridge&&/Silta/.test(p.kind)),'and the bridge\'s strip');
 const midBefore=groundAt(-637,-74.5),r=sinkParkLake(d,{waterAt,sink:sinkLakeBed});assert.ok(midBefore>r.level+2.5,'the ridge under the bridge stood '+(midBefore-r.level).toFixed(1)+' m over the water');
 assert.ok(r.moved>1500,'samples '+r.moved);assert.ok(Math.abs(groundAt(-637,-74.5)-(r.level-PARK.bed.deep))<.01,'water under the bridge now');
 // the landing at the lake's north end (two strips of paving mapped out into the water) keeps its ground
 const landings=lakeLandings(d);assert.equal(landings.length,2);assert.ok(landings.every(p=>p.id!==PARK.bridge&&p.rings[0].every(q=>q[1]<-228&&q[1]>-244&&q[0]<-528&&q[0]>-535)),'at (-531,-236)');
 assert.ok(groundAt(-531.9,-232)>r.level+.2,'dry under the landing: '+(groundAt(-531.9,-232)-r.level).toFixed(2)+' m over the water');
 // round the rest of the shore: stepping in from the outline, the ground is under the water within a cell
 const ring=lake.rings[0];let worst=0,sum=0,n=0;for(let i=0;i<ring.length;i++){const a=ring[i],c=ring[(i+1)%ring.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<.5)continue;const k=Math.ceil(L/2),nx=-(c[1]-a[1])/L,nz=(c[0]-a[0])/L;
  for(let j=0;j<k;j++){const x=a[0]+(c[0]-a[0])*(j+.5)/k,z=a[1]+(c[1]-a[1])*(j+.5)/k,s=wet(x+nx*.5,z+nz*.5)?1:-1;if(landings.some(p=>p.rings[0].some(q=>Math.hypot(q[0]-x,q[1]-z)<10)))continue;let dd=0;while(dd<12&&groundAt(x+nx*s*dd,z+nz*s*dd)>r.level-.1)dd+=.25;worst=Math.max(worst,dd);sum+=dd;n++;}}
 assert.ok(sum/n<1.5&&worst<=3.2,`dry ground inside the outline: ${(sum/n).toFixed(2)} m on average, ${worst} m at worst (9 m and a dam before)`);
 const B=parkBridge(d,groundAt);assert.ok(B.length>38&&B.length<41&&B.shores[1]-B.shores[0]>20,'39 m long, some 24 m of it over the water');
 for(const e of [B.a,B.b])assert.ok(!wet(e[0],e[1])&&B.heightAt(e[0],e[1])-groundAt(e[0],e[1])<.45,'an end lies on its bank');
 const over=B.heightAt(-637,-74.5)-r.level;assert.ok(over>3&&over<5.5,'the deck '+over.toFixed(1)+' m over the water');
 const b=createParkBridge(B,{water:r.level,groundAt});assert.equal(b.count.trestles,2);assert.equal(b.count.piers,4);let tris=0;b.group.traverse(m=>{if(m.isMesh)tris+=m.geometry.attributes.position.count/3;});assert.ok(tris<12000,'triangles '+tris);
 // bushes round the real shore: none in the water, none on a path
 {const bu=createLakeBushes(d,groundAt);assert.ok(bu.count>220&&bu.count<360,'bushes '+bu.count);for(const q of bu.spots)assert.ok(!wet(q.x,q.z)&&groundAt(q.x,q.z)>r.level+.2,'on dry ground');
  const paths=d.pavement.filter(p=>p.rings?.[0]?.length>2&&p.rings[0].some(([x,z])=>x>-700&&x<-520&&z>-250&&z<60)),on=bu.spots.filter(q=>paths.some(p=>{let c=false;const o=p.rings[0];for(let i=0,j=o.length-1;i<o.length;j=i++){const [xa,za]=o[i],[xb,zb]=o[j];if((za>q.z)!==(zb>q.z)&&q.x<(xb-xa)*(q.z-za)/(zb-za)+xa)c=!c;}return c;}));assert.equal(on.length,0,'none on a path');}
 // the walks of the game cross it: the walkers are drawn on the deck there
 const mob=JSON.parse(fs.readFileSync('public/cities/copenhagen/mobility.json','utf8'));let on=0;for(const e of mob.walks.edges){const P=e.points||[];for(let i=0;i+1<P.length;i++){const [x0,z0]=P[i],[x1,z1]=P[i+1];if((x0+637)*(x1+637)<0&&Math.abs(z0+(z1-z0)*(-637-x0)/(x1-x0)+74.5)<1.5)on++;}}assert.ok(on>0,'a walk goes over the bridge');
 setRaisedDecks([]);addRaisedDecks([B]);assert.ok(footAt(-637,-74.5)-groundAt(-637,-74.5)>5);setRaisedDecks([]);setTerrain(null);
});
