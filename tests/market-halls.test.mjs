// Torvehallerne's two market halls (src/copenhagen/market-halls.js, docs/places/torvehallerne.md).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import zlib from 'node:zlib';
import * as THREE from 'three';
import {createMarketHalls,hallFrame,HALL,MARKET,INSIDE,GOODS,hallDoors,doorAt,MARKET_HALLS,MARKET_HUTS,hideMarketHuts,hallTrees,marketPlan,inMarket} from '../src/copenhagen/market-halls.js';
import {KINDS,fillColour} from '../src/copenhagen/market-produce.js';

test('a hall\'s frame is its outline\'s own: the long axis, the size, the middle',()=>{
 const F=hallFrame([[0,0],[30,40],[14,52],[-16,12],[0,0]]);assert.ok(Math.abs(F.L-50)<1e-9&&Math.abs(F.W-20)<1e-9,F.L+' x '+F.W);
 assert.ok(Math.abs(Math.abs(F.u[0])-.6)<1e-9&&Math.abs(Math.abs(F.u[1])-.8)<1e-9);assert.ok(Math.hypot(F.c[0]-7,F.c[1]-26)<1e-9);
 const corner=F.at(F.L/2,F.W/2);assert.ok([[0,0],[30,40],[14,52],[-16,12]].some(p=>Math.hypot(p[0]-corner[0],p[1]-corner[1])<1e-9),'its corners are the outline\'s');
 const wide=hallFrame([[0,0],[10,0],[10,40],[0,40]]);assert.ok(Math.abs(wide.L-40)<1e-9&&Math.abs(wide.W-10)<1e-9,'the long axis is the longer extent, whichever side comes first');
});

test('a hall: posts, glass with the stalls behind it, a sign band, panels to the eaves, lanterns on the roof; parasols and tables round it',()=>{
 const ring=[[0,0],[50,0],[50,24],[0,24],[0,0]],h=createMarketHalls([{id:'a',rings:[ring]},{id:'b',rings:[ring.map(([x,z])=>[x,z+46])]}],()=>2,{ids:['a','b']});
 assert.deepEqual(h.hidden,['kk-a','kk-b'],'the model\'s plain blocks of the same ids are not drawn');assert.equal(h.halls.length,2);
 const names=h.group.children.map(m=>m.name);for(const n of ['Hall steel','Hall panel','Hall lantern','Hall lanternEnd','Hall cloth','Hall wood','Hall glass','Hall doorGlass','Hall disc'])assert.ok(names.includes(n),n);
 const box=n=>{const a=h.group.children.find(m=>m.name===n).geometry.attributes.position.array;let y0=Infinity,y1=-Infinity,x0=Infinity,x1=-Infinity;for(let i=0;i<a.length;i+=3){x0=Math.min(x0,a[i]);x1=Math.max(x1,a[i]);y0=Math.min(y0,a[i+1]);y1=Math.max(y1,a[i+1]);}return {y0,y1,x0,x1};};
 assert.ok(Math.abs(box('Hall panel').y1-(2+HALL.eaves))<1e-6&&Math.abs(box('Hall panel').y0-(2+HALL.band[1]))<1e-6,'the grey panels from the sign band to the eaves, on the ground where the hall stands');
 assert.ok(Math.abs(box('Hall lantern').y1-(2+HALL.eaves+HALL.roof+HALL.lantern.h))<1e-6,'the lanterns\' ridges');assert.equal(h.count.lanterns,2*HALL.lantern.n);
 assert.equal(h.count.bays,2*(10+10+5+5),'ten bays a long side, five an end');assert.ok(h.count.parasols>=26&&h.count.parasols===h.count.tables,h.count.parasols+' parasols, a table under each');
 assert.ok(box('Hall cloth').y0>=2+HALL.parasol.pole-1e-6,'a parasol\'s cloth is over head height');
 // signs: one a bay but a door's, which says which hall it is, and each stall's name once more on the beam over its counter inside; names made up
 assert.equal(h.signs.length,h.count.bays+h.count.inside);assert.equal(h.signs.filter(s=>/^TORVEHAL \d$/.test(s)).length,12,'two doors in each long wall, one in each end');assert.equal(h.count.doors,12);for(const s of h.signs)assert.ok(/^TORVEHAL \d$/.test(s)||HALL.names.includes(s),s);
 assert.equal(new Set(HALL.names).size,HALL.names.length);
 // solid: every table and the sign column
 assert.equal(h.obstacles.filter(o=>o.kind==='table').length,h.count.tables);assert.equal(h.obstacles.filter(o=>o.kind==='column').length,1);for(const o of h.obstacles)assert.equal(o.rings[0].length,4);
 const col=h.halls.column;assert.ok(col&&col[1]>24&&col[1]<46&&(col[0]<-HALL.column.out+1||col[0]>50+HALL.column.out-1),'the sign column off one end, between the halls\' lines: at '+col);
 assert.deepEqual(createMarketHalls([],()=>0).halls,[]);assert.equal(createMarketHalls([{id:'a',rings:[ring]}],()=>0,{ids:['a']}).obstacles.filter(o=>o.kind==='column').length,0,'one hall alone has no market mouth');
});

// The robot's helper, 26 Dec 2026, on Linnésgade: "a rack full of bicycles stands against a table's bench, wheels at the table".
// The register's racks stand 5.1 m from Hal 2's wall there; a table at 3.4 m has its outer bench at 4.35 m, the bicycles begin at 4.2 m.
test('on a street side the tables stand nearer the wall, clear of the racks along the kerb',()=>{
 const ring=[[0,0],[50,0],[50,24],[0,24],[0,0]],hall=[{id:'a',rings:[ring]}],P=HALL.parasol,mid=o=>[(o.bbox[0]+o.bbox[2])/2,(o.bbox[1]+o.bbox[3])/2],tables=h=>h.obstacles.filter(o=>o.kind==='table').map(mid);
 const plain=createMarketHalls(hall,()=>0,{ids:['a']}),street=createMarketHalls(hall,()=>0,{ids:['a'],road:(x,z)=>z<-6.5}),far=createMarketHalls(hall,()=>0,{ids:['a'],road:(x,z)=>z<-9});
 const south=h=>tables(h).filter(p=>p[1]<0),north=h=>tables(h).filter(p=>p[1]>24);assert.ok(south(plain).length>=4&&north(plain).length>=4);
 for(const p of south(plain))assert.ok(Math.abs(p[1]+P.out)<.01,'3.4 m out where no street is near: '+p[1]);for(const p of south(street))assert.ok(Math.abs(p[1]+P.near)<.01,'nearer the wall with the carriageway 6.5 m from it: '+p[1]);
 for(const p of north(street))assert.ok(Math.abs(p[1]-24-P.out)<.01,'the other sides as they were');assert.equal(street.count.streetSides,1);assert.equal(plain.count.streetSides,undefined);assert.equal(far.count.streetSides,undefined,'a carriageway 9 m off is not this wall\'s street');
 assert.equal(south(street).length,south(plain).length);assert.ok(P.near+T_BENCH<5.1-.9-.3,'the outer bench ends 30 cm and more short of the bicycles in a rack 5.1 m out');
 assert.match(fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),/createMarketHalls\(data\.buildings,groundAt,\{trees:data\.trees,road:\(x,z\)=>!!world\?\.roads\?\.at\(x,z\),coarse:touchScreen\}\)/);
});
const T_BENCH=.95; // from a table's middle to its outer bench's edge

test('the four sales huts are kiosks, not brick houses; the trees round the halls are pollards',()=>{
 const ring=[[0,0],[50,0],[50,24],[0,24],[0,0]],hut=[[60,30],[64,30],[64,34],[60,34],[60,30]],houses=[{id:'a',rings:[ring]},{id:'h',rings:[hut]},{id:'other',rings:[hut]}];
 assert.equal(hideMarketHuts(houses,['h']),1);assert.equal(houses[1].gone,true,'the mapped footprint is neither drawn nor solid as a house');assert.equal(houses[2].gone,undefined);
 const h=createMarketHalls(houses,()=>1,{ids:['a'],huts:['h']});assert.equal(h.count.huts,1);const names=h.group.children.map(m=>m.name);for(const n of ['Hall counter','Hall hutCloth'])assert.ok(names.includes(n),n);
 assert.ok(h.count.buckets>=12,'flower shops: buckets of flowers before the counters');assert.ok(h.signs.includes('BLOMSTER'));const flowers=new Set(h.group.children.filter(m=>m.name==='Hall colour').map(m=>'#'+m.material.color.getHexString()));assert.ok(MARKET.flowers.filter(c=>flowers.has(c)).length>=5,'in many colours');
 const solid=h.obstacles.filter(o=>o.kind==='hut');assert.equal(solid.length,1);assert.deepEqual(solid[0].bbox,[60,30,64,34],'the kiosk is solid where the hut is mapped');assert.equal(solid[0].height,HALL.hut.h);
 const cloth=h.group.children.find(m=>m.name==='Hall hutCloth').geometry.attributes.position.array;let x0=Infinity,x1=-Infinity;for(let i=0;i<cloth.length;i+=3){x0=Math.min(x0,cloth[i]);x1=Math.max(x1,cloth[i]);}assert.ok(x0<60-HALL.hut.awning+.2&&x1>64+HALL.hut.awning-.2,'an awning on every side');
 const trees=[{p:[25,35]},{p:[25,35],species:'Tilia'},{p:[25,35],height:12},{p:[300,300]},{p:[-10,-10]}];assert.equal(hallTrees(trees,houses,{ids:['a']}),2);
 assert.equal(trees[0].height,HALL.tree.height);assert.match(trees[0].species,/Platanus/);assert.equal(trees[1].species,'Tilia','a tree the register names is left as it is');assert.equal(trees[2].height,12);assert.equal(trees[3].height,undefined);assert.equal(trees[4].height,HALL.tree.height,'within reach of the hall\'s corner');
});

test('the open market between the halls: two rows of fruit and vegetable stalls back to back, a way across in the middle, sellers and buyers',()=>{
 const ring=[[0,0],[50,0],[50,24],[0,24],[0,0]],houses=[{id:'a',rings:[ring]},{id:'b',rings:[ring.map(([x,z])=>[x,z+46])]}],plan=marketPlan(houses,{ids:['a','b']});
 assert.equal(plan.length,50-2*MARKET.in);assert.equal(plan.stalls.length,20,'twelve places a row, the two in the middle left open as the way across, two rows');assert.ok(MARKET.pitch-MARKET.wide<.3,'the stalls stand side by side');
 const odd=marketPlan([{id:'a',rings:[[[0,0],[51,0],[51,24],[0,24],[0,0]]]},{id:'b',rings:[[[0,46],[51,46],[51,70],[0,70],[0,46]]]}],{ids:['a','b']});assert.equal(odd.stalls.length,24,'thirteen places a row: one left open, the way across');assert.ok(odd.stalls.every(st=>Math.abs(st.s)>MARKET.pitch/2));
 assert.ok(plan.stalls.every(st=>Math.abs(st.s)>MARKET.pitch/2),'nothing on the way across');assert.deepEqual([...new Set(plan.stalls.map(st=>st.side))].sort(),[-1,1]);
 for(const st of plan.stalls)for(const [x,z] of st.ring){assert.ok(z>24+5&&z<46-5,'in the middle of the 22 m, an aisle of 5 m and more to either hall');assert.ok(x>5-.01&&x<45+.01);}
 const one=plan.stalls.find(st=>st.side===1),front=one.at(0,MARKET.depth),back=one.at(0,0);assert.ok(Math.abs(front[1]-35)>Math.abs(back[1]-35),'a stall faces the hall on its own side: its back to the spine');
 assert.equal(inMarket(plan,25,35),true);assert.equal(inMarket(plan,25,28),false);assert.equal(inMarket(plan,2,35),false,'off the island\'s end');assert.equal(inMarket({stalls:[]},25,35),false);
 // a mapped tree in a stall's place: that stall is left out
 const tree=plan.stalls[3].ring.reduce((t,q)=>[t[0]+q[0]/4,t[1]+q[1]/4],[0,0]);assert.equal(marketPlan(houses,{ids:['a','b'],trees:[{p:tree}]}).stalls.length,19);
 assert.deepEqual(marketPlan([houses[0]],{ids:['a','b']}).stalls,[],'one hall alone has no market between');
 const h=createMarketHalls(houses,()=>0,{ids:['a','b'],huts:[]});assert.equal(h.count.stalls,20);assert.equal(h.count.crates,20*(MARKET.crates[0]*MARKET.crates[1]+MARKET.front[2]),'twelve crates on each table, three more on the ground before it');
 assert.equal(h.obstacles.filter(o=>o.kind==='stall').length,20,'a stall is solid');const outside=h.people.filter(q=>q.z>24&&q.z<46);assert.equal(outside.length,30,'a seller at every stall, a buyer at every other one');
 for(const q of h.people){assert.equal(q.walking,false);assert.ok(Number.isFinite(q.heading));}
 const sellers=outside.filter(q=>Math.abs(q.z-35)<MARKET.spine);assert.equal(sellers.length,20,'the sellers stand in the spine between the two rows');
 const colours=new Set(h.group.children.filter(m=>m.name==='Hall colour').map(m=>'#'+m.material.color.getHexString()));for(const c of [...MARKET.cloths,MARKET.skirt,MARKET.wood])assert.ok(colours.has(c),'drawn in '+c);assert.ok(new Set(MARKET.kinds.map(fillColour).filter(c=>colours.has(c))).size>=8,'crates of many kinds, each floor in the shade of its own');
});

test('Torvehallerne in the pack: two halls of about 50 by 24 m side by side, 22 m of market between them; the game draws them and hides the model\'s blocks',()=>{
 const root='public/cities/copenhagen/';let b=fs.readFileSync(root+'city.pack');if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const pack=JSON.parse(b);
 const frames=MARKET_HALLS.map(id=>{const h=pack.buildings.find(q=>q.id===id);assert.ok(h,id+' is in the pack');return hallFrame(h.rings[0]);});
 for(const F of frames){assert.ok(F.L>48&&F.L<54,'length '+F.L.toFixed(1));assert.ok(F.W>22&&F.W<26,'width '+F.W.toFixed(1));}
 const [A,B]=frames,across=Math.abs((B.c[0]-A.c[0])*A.v[0]+(B.c[1]-A.c[1])*A.v[1]);assert.ok(Math.abs(Math.abs(A.u[0]*B.u[0]+A.u[1]*B.u[1])-1)<.01,'parallel');assert.ok(across-A.W/2-B.W/2>18&&across-A.W/2-B.W/2<26,'the open market between them: '+(across-A.W/2-B.W/2).toFixed(1)+' m');
 const index=JSON.parse(fs.readFileSync(root+'buildings3d-index.json','utf8')),ids=new Set(index.tiles.flatMap(t=>t.parts.map(p=>p.id)));for(const id of MARKET_HALLS)assert.ok(ids.has('kk-'+id),'the model has a part kk-'+id+' to hide');
 const main=fs.readFileSync('src/main.js','utf8');
 assert.match(main,/if\(city\.id==='copenhagen'\)\{for\(const id of MARKET_HALLS\)placeHidden\.add\('kk-'\+id\);hideMarketHuts\(data\.buildings\);hallTrees\(data\.trees,data\.buildings\);\}/,'hidden before any tile is loaded, in today\'s city only');
 for(const id of MARKET_HUTS){const hut=pack.buildings.find(q=>q.id===id);assert.ok(hut,id);const F=hallFrame(hut.rings[0]);assert.ok(F.L<5&&F.W>2.5,'a hut of about 3.4 by 2.9 m');assert.ok(frames.some(H2=>Math.hypot(H2.c[0]-F.c[0],H2.c[1]-F.c[1])<45),'by the halls');}
 assert.ok(hallTrees(structuredClone(pack.trees),pack.buildings)>=12,'the unnamed trees round the halls');
 assert.match(main,/const h=createMarketHalls\(data\.buildings,groundAt,\{trees:data\.trees,road:\(x,z\)=>!!world\?\.roads\?\.at\(x,z\),coarse:touchScreen\}\);if\(h\.halls\.length\)\{cityModel\.add\(h\.group\);addSolids\(h\.obstacles\);marketPeople\.push\(\.\.\.h\.people\);/);assert.match(main,/const sp=\[\.\.\.sh\.people,\.\.\.marketPeople\]/,'the sellers and buyers stand with the shops\' people');
 assert.match(fs.readFileSync('src/main-furniture.js','utf8'),/mapped\.items=mapped\.items\.filter\(it=>!\/\^\(bench\|bin\|bike-rack\)\$\/\.test\(it\.k\)\|\|!inMarket\(plan,it\.x,it\.z\)\);/,'no mapped bench or bin in a stall');
 const real=marketPlan(pack.buildings,{trees:pack.trees});assert.ok(real.stalls.length>=16,real.stalls.length+' stalls at Torvehallerne');const fur=JSON.parse(fs.readFileSync(root+'furniture.json','utf8'));assert.ok((fur.items||fur).some(it=>/^(bench|bin)$/.test(it.k)&&inMarket(real,it.x,it.z)),'the register has a bench or a bin where the stalls stand: the reason for the filter');
 assert.ok(fs.existsSync('docs/places/torvehallerne.md'));
});

// "add vegetables and fruits for real.. not this roblox shit / doors should be open to the halls and you should be able to see
// inside, but not enter. See the stalls" (Daniel, 27 Dec 2026).
const RING=[[0,0],[50,0],[50,24],[0,24],[0,0]],TWO=[{id:'a',rings:[RING]},{id:'b',rings:[RING.map(([x,z])=>[x,z+46])]}];
const pieces=o=>{const out=[];o.traverse(m=>{if(!m.isInstancedMesh)return;const M=new THREE.Matrix4(),v=new THREE.Vector3();for(let i=0;i<m.count;i++){m.getMatrixAt(i,M);v.setFromMatrixPosition(M).add(m.position).add(m.parent.position).add(m.parent.parent.position);out.push({x:v.x,y:v.y,z:v.z,shape:m.name.split(': ')[1],name:m.name});}});return out;};

test('a crate holds a heap of single pieces of fruit and vegetables, not a coloured square; drawn only from near',()=>{
 const h=createMarketHalls(TWO,()=>0,{ids:['a','b'],huts:[]}),plan=marketPlan(TWO,{ids:['a','b']});
 assert.ok(h.count.pieces>h.count.crates*8,h.count.pieces+' pieces in '+h.count.crates+' crates');
 const lods=h.group.children.filter(c=>c.isLOD&&c.name==='Market produce');assert.equal(lods.length,4,'the market in four parts, each drawn by itself');
 for(const l of lods){assert.equal(l.levels.length,2);assert.equal(l.levels[0].distance,0);assert.equal(l.levels[1].distance,MARKET.range);assert.equal(l.levels[1].object.children.length,0,'nothing drawn from beyond its range');}
 const all=lods.flatMap(pieces);assert.equal(all.length,h.count.pieces);
 for(const q of all){assert.ok(inMarket(plan,q.x,q.z,1.1),'on a stall: '+q.x.toFixed(1)+','+q.z.toFixed(1));assert.ok(q.y>.2&&q.y<1.6,'in a crate on the ground or on the table: '+q.y.toFixed(2));}
 assert.ok(new Set(all.map(q=>q.shape)).size>=6,'round ones, lying ones, leafy heads, carrots, bananas, punnets: '+[...new Set(all.map(q=>q.shape))]);
 for(const k of [...MARKET.kinds,...MARKET.big])assert.ok(KINDS[k],k);assert.ok(MARKET.kinds.length>=20,'many kinds');
 lods[0].traverse(m=>{if(m.isInstancedMesh){assert.equal(m.castShadow,false);assert.ok(m.instanceColor,'a colour a piece');assert.ok(m.boundingSphere,'culled when out of sight');}});
 // a phone: fewer, larger pieces
 const phone=createMarketHalls(TWO,()=>0,{ids:['a','b'],huts:[],coarse:true});assert.ok(phone.count.pieces<h.count.pieces*.65&&phone.count.pieces>h.count.crates*4,phone.count.pieces+' on a phone');assert.ok(phone.count.goods<h.count.goods*.65);
 const again=createMarketHalls(TWO,()=>0,{ids:['a','b'],huts:[]});assert.equal(again.count.pieces,h.count.pieces,'the same heaps every time');
});

test('a hall\'s doors stand open where the map\'s footways end at its walls; the glass is clear and the stalls behind it are built',()=>{
 assert.deepEqual(hallDoors(10,true),[2,7]);assert.deepEqual(hallDoors(5,false),[2]);assert.deepEqual(hallDoors(1,true),[0]);
 const h=createMarketHalls(TWO,()=>2,{ids:['a','b'],huts:[]}),by=n=>h.group.children.filter(m=>m.name===n);
 const glass=by('Hall glass')[0];assert.ok(glass.material.transparent&&glass.material.opacity<=.3&&glass.material.depthWrite===false,'clear glass');assert.equal(glass.castShadow,false);
 assert.equal(by('Hall stall').length,0,'no room painted on a pane');
 // an open door: no glass across the way in. The glass of a long wall lies in the wall's plane but for the leaves, which fold back into the hall
 const leaves=by('Hall doorGlass')[0].geometry.attributes.position.array;let inside=0;for(let i=0;i<leaves.length;i+=3){const z=leaves[i+2];if((z>.01&&z<23.99)||(z>46.01&&z<69.99))inside++;}assert.ok(inside>leaves.length/3*.4,'the leaves stand in the hall, square to the wall');
 const g=glass.geometry.attributes.position.array,doorMid=doorAt(2,10,5,true);assert.equal(doorMid,12.5-HALL.door.out,'a long wall\'s door stands towards the wall\'s nearer end');assert.equal(doorAt(7,10,5,true),37.5+HALL.door.out);assert.equal(doorAt(2,5,4.8,false),12);for(let i=0;i<g.length;i+=9){const xs=[g[i],g[i+3],g[i+6]],zs=[g[i+2],g[i+5],g[i+8]];if(zs.every(z=>Math.abs(z+.01)<.02))assert.ok(!(Math.min(...xs)<doorMid-.3&&Math.max(...xs)>doorMid+.3),'no pane across the door at x '+doorMid);}
 // inside: a stall behind every bay of the long walls that is not a door
 assert.equal(h.count.inside,2*2*8);const ins=by('Hall inside');assert.ok(ins.length>=6,'floor, counters, tops, walls, shelves');
 for(const m of ins){assert.equal(m.receiveShadow,false,'lit as by its lamps, not in the roof\'s shadow');assert.equal(m.castShadow,false);const a=m.geometry.attributes.position.array;
  for(let i=0;i<a.length;i+=3){assert.ok(a[i]>0&&a[i]<50&&((a[i+2]>0&&a[i+2]<24)||(a[i+2]>46&&a[i+2]<70)),'within the walls');assert.ok(a[i+1]>=2+INSIDE.floor-1e-6&&a[i+1]<2+HALL.eaves,'between the floor and the eaves');}}
 const goods=h.group.children.filter(c=>c.isLOD&&c.name==='Hall goods');assert.equal(goods.length,8,'each hall in four parts');for(const l of goods)assert.equal(l.levels[1].distance,INSIDE.range);
 const all=goods.flatMap(pieces);assert.ok(all.length>3000,all.length+' pieces of goods and lamps');for(const q of all)assert.ok(q.x>0&&q.x<50&&((q.z>0&&q.z<24)||(q.z>46&&q.z<70))&&q.y>2&&q.y<2+HALL.eaves,'in a hall: '+[q.x,q.y,q.z].map(v=>v.toFixed(1)));
 assert.equal(all.filter(q=>q.shape==='lamp').length,h.count.inside*6,'six lamps a stall');
 // every stall's name is on its beam, and every name has its goods
 for(const n of HALL.names)assert.ok(GOODS[n]?.length===3,n);for(const g3 of Object.values(GOODS))for(const [type,x] of g3)if(type==='heap')assert.ok(KINDS[x],x);
 const within=h.people.filter(q=>(q.z>0&&q.z<24)||(q.z>46&&q.z<70));assert.ok(within.length>=h.count.inside*1.4,'a seller in every stall, buyers in the aisle: '+within.length);
 const aisle=within.filter(q=>Math.abs(q.z-12)<INSIDE.aisle/2||Math.abs(q.z-58)<INSIDE.aisle/2);assert.ok(aisle.length>=12,'buyers in the middle aisle');
 // not walked into: nothing in a hall is an obstacle of its own, the footprint is the wall
 assert.deepEqual([...new Set(h.obstacles.map(o=>o.kind))].sort(),['column','stall','table']);
});

test('at Torvehallerne the doors are where the walkers\' paths end at the halls',()=>{
 const root='public/cities/copenhagen/';let b=fs.readFileSync(root+'city.pack');if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const pack=JSON.parse(b),walks=JSON.parse(fs.readFileSync(root+'mobility.json','utf8')).walks.nodes;let ends=0;
 for(const id of MARKET_HALLS){const F=hallFrame(pack.buildings.find(q=>q.id===id).rings[0]),bays=Math.round(F.L/HALL.bay),bw=F.L/bays,eb=Math.round(F.W/HALL.bay),ew=F.W/eb;
  for(const [x,z] of walks){const s=(x-F.c[0])*F.u[0]+(z-F.c[1])*F.u[1],t=(x-F.c[0])*F.v[0]+(z-F.c[1])*F.v[1];if(Math.abs(s)>F.L/2+.4||Math.abs(t)>F.W/2+.4||(Math.abs(s)<F.L/2-.6&&Math.abs(t)<F.W/2-.6))continue; // a node on the wall
   ends++;const long=Math.abs(Math.abs(t)-F.W/2)<Math.abs(Math.abs(s)-F.L/2),q=long?s+F.L/2:t+F.W/2,doors=hallDoors(long?bays:eb,long).map(i=>doorAt(i,long?bays:eb,long?bw:ew,long));
   assert.ok(doors.some(d=>Math.abs(d-q)<HALL.door.w/2+.15),id+': a path ends '+q.toFixed(1)+' m along a '+(long?'long':'end')+' wall, doors at '+doors.map(d=>d.toFixed(1)));}}
 assert.ok(ends>=10,ends+' path ends at the two halls');
});
