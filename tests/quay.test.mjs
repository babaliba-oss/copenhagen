import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {extractQuayEdges,buildQuayGeometry,createGroundGeometry,waterLocator,WATER_LEVEL,COPING_TOP,QUAY_FOOT} from '../src/quay.js';
import {createSea} from '../src/sea.js';

const sq=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
const poly=(rings,extra={})=>({rings,...extra});
// A 40 m basin: land (pavement) along the west, another water body sharing
// the east edge, the map boundary on the south edge, a park on the north.
const basin=poly([sq(0,-40,40,2400)]);
const neighbour=poly([sq(40,-40,80,2400)]);
const land={pavement:[poly([sq(-20,-40,0,2400)])],parks:[poly([sq(-5,-60,80,-40)])],roads:[],buildings:[]};
const mid=e=>[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2];

test('water locator matches polygons with holes',()=>{
 const inside=waterLocator([poly([sq(0,0,10,10),sq(4,4,6,6)])]);
 assert.equal(inside(1,1),true);assert.equal(inside(5,5),false);assert.equal(inside(11,5),false);
});

test('quay edges only border land: not other water, not the map boundary',()=>{
 const edges=extractQuayEdges([basin,neighbour],land,{extent:2400});
 assert.ok(edges.length>0);
 for(const e of edges){const [x,z]=mid(e);assert.ok(!(Math.abs(x-40)<1e-6),'shared water edge skipped');assert.ok(z<2399,'boundary skipped');}
 const west=edges.filter(e=>Math.abs(mid(e)[0])<1e-6);
 assert.ok(west.length>0&&west.every(e=>e.kind==='quay'),'pavement shore is a granite quay');
 assert.ok(west.every(e=>e.n[0]<-.99),'land normal points away from the water');
 const north=edges.filter(e=>Math.abs(mid(e)[1]+40)<1e-6);
 assert.ok(north.length>0&&north.every(e=>e.kind==='park'&&e.n[1]<-.99));
 assert.ok(!edges.some(e=>Math.abs(mid(e)[0]-80)<1e-6&&e.kind==='quay'));
});

test('island holes get walls facing outward into the water',()=>{
 const edges=extractQuayEdges([poly([sq(0,0,100,100),sq(40,40,60,60)])],{pavement:[poly([sq(40,40,60,60)])]},{extent:2400});
 const island=edges.filter(e=>{const [x,z]=mid(e);return x>=40&&x<=60&&z>=40&&z<=60;});
 assert.equal(island.length,4);
 for(const e of island){const [x,z]=mid(e);assert.ok((x+e.n[0]-50)**2+(z+e.n[1]-50)**2<(x-50)**2+(z-50)**2,'normal points into the island');assert.equal(e.kind,'quay');}
});

test('shoreline under a bridge deck keeps a wall whose top stays under the deck (no coping across the carriageway)',()=>{
 const bridge=poly([sq(-30,995,30,1005)],{kind:'Ajorata (Silta)'}),edges=extractQuayEdges([basin],{...land,roads:[bridge]},{extent:2400});
 const under=edges.filter(e=>{const [x,z]=mid(e);return Math.abs(x)<1e-6&&z>996&&z<1004;}),beside=edges.filter(e=>{const [x,z]=mid(e);return Math.abs(x)<1e-6&&(z<990||z>1010);});
 assert.ok(under.length&&under.every(e=>e.kind==='deck'),'under the deck');assert.ok(beside.every(e=>e.kind==='quay'),'the quay either side keeps its coping');
 const {geometry}=buildQuayGeometry(under),p=geometry.attributes.position.array;for(let i=1;i<p.length;i+=3)assert.ok(p[i]<-.3,'below the paving');
});

test('paving mapped over the water is walled, and shoreline under it is hidden',()=>{
 const pier=poly([sq(20,0,30,50)]);
 const edges=extractQuayEdges([poly([sq(0,0,100,100)])],{pavement:[pier,poly([sq(-10,-10,0,110)])]},{extent:2400});
 const pierEdges=edges.filter(e=>{const [x,z]=mid(e);return x>=20&&x<=30&&z>0&&z<=50;});
 assert.ok(pierEdges.length>=3&&pierEdges.every(e=>e.kind==='quay'));
 assert.ok(!edges.some(e=>{const [x,z]=mid(e);return z<1e-6&&x>20&&x<30;}),'no wall under the pier');
});

test('quay geometry is finite, closed at the corners, and has the photographed wall height',()=>{
 const edges=extractQuayEdges([basin,neighbour],land,{extent:2400}),{geometry,skirt}=buildQuayGeometry(edges);
 const p=geometry.attributes.position.array;assert.ok(p.length>0&&p.every(Number.isFinite));
 assert.ok(skirt.attributes.position.array.every(Number.isFinite));
 let minY=Infinity,maxY=-Infinity;for(let i=1;i<p.length;i+=3){minY=Math.min(minY,p[i]);maxY=Math.max(maxY,p[i]);}
 assert.equal(minY,QUAY_FOOT);assert.ok(minY<WATER_LEVEL,'wall foot is under the water line');
 assert.ok(Math.abs(maxY-(COPING_TOP+.5))<1e-6,'bollards on the coping');
 const wallAboveWater=COPING_TOP-WATER_LEVEL;assert.ok(wallAboveWater>1&&wallAboveWater<1.6);
 // Coping top faces exist at street level with upward normals.
 const n=geometry.attributes.normal.array;let coping=0;for(let i=0;i<p.length;i+=3)if(Math.abs(p[i+1]-COPING_TOP)<1e-6&&Math.abs(n[i+1])>.99)coping++;
 assert.ok(coping>0);
 // Wall face vertices lie exactly on the shoreline (no gap between water and wall).
 const west=[];for(let i=0;i<p.length;i+=3)if(p[i+1]===QUAY_FOOT&&Math.abs(p[i])<1e-6)west.push(p[i+2]);
 assert.ok(west.length>0);
});

test('ground plane is cut where the sea is, keeping islands',()=>{
 const g=createGroundGeometry([poly([sq(0,0,100,100),sq(40,40,60,60)])],1000),p=g.attributes.position;
 let area=0;const cut=[];
 for(let i=0;i<p.count;i+=3){const a=new THREE.Vector3().fromBufferAttribute(p,i),b=new THREE.Vector3().fromBufferAttribute(p,i+1),c=new THREE.Vector3().fromBufferAttribute(p,i+2);
  const cr=b.clone().sub(a).cross(c.clone().sub(a));assert.ok(cr.z>=0,'faces +Z in plane space');area+=cr.length()/2;
  const x=(a.x+b.x+c.x)/3,z=-(a.y+b.y+c.y)/3;if(x>0&&x<100&&z>0&&z<100&&!(x>40&&x<60&&z>40&&z<60))cut.push([x,z]);}
 assert.equal(cut.length,0);assert.ok(Math.abs(area-(1000*1000-100*100+400))<1e-3);
});

test('createSea wires water, quays and shade into at most three meshes',()=>{
 const sea=createSea([basin,neighbour],land);
 assert.ok(sea.group.children.filter(m=>m.name!=='Granite quay walls').length<=3,'water and shade in at most three meshes (quays are split into culling cells)');assert.ok(sea.group.getObjectByName('Granite quay walls'));
 assert.ok(sea.group.userData.quayEdges>0);assert.ok(sea.groundGeometry.attributes.position.count>0);
 const shade=sea.group.getObjectByName('Quay shade on water');assert.ok(shade.material.transparent&&!shade.material.depthWrite);
});

// Daniel, 2026-12-23, on the bridge east of Christiansborg: "theres a problem with the water there". The south bank of
// Børsgraven is one straight 160 m side of the water polygon. A road polygon lies over the water's edge at its middle,
// so the whole side was "under a paved quay": no wall for the 17 m by the bridge where that polygon does not reach, the
// pavement ending in the water.
test('a long straight shore is judged every 6 m, not once at its middle',()=>{
 const water=[poly([sq(0,0,160,40)])];
 // paving along the north bank; over the water's edge only from x=60 to 100 (a jetty reaching 3 m out)
 const bank={pavement:[poly([sq(0,-10,160,0)]),poly([sq(60,-2,100,3)])],roads:[],buildings:[],parks:[]};
 const edges=extractQuayEdges(water,bank,{extent:2400}),north=edges.filter(e=>e.kind==='quay'&&Math.abs(e.a[1])<.01&&Math.abs(e.b[1])<.01);
 const covered=x=>north.some(e=>Math.min(e.a[0],e.b[0])<=x&&Math.max(e.a[0],e.b[0])>=x);
 for(const x of [5,30,55,105,130,155])assert.ok(covered(x),`a wall along the bank at x=${x}`);
 assert.ok(!covered(80),'not under the jetty: its own edge has the wall');
 assert.ok(edges.some(e=>e.kind==='quay'&&Math.abs(e.a[1]-3)<.01&&Math.abs(e.b[1]-3)<.01),'the jetty\'s end is walled');
 assert.ok(north.length<=4,`the pieces are joined into panels again (${north.length})`);
});

test('a few metres of bare bank between two quay walls is wall too; a long bare bank stays',()=>{
 const water=[poly([sq(0,0,200,40)])];
 // paving behind the north bank except for 8 m (x 40 to 48) and for 60 m (x 100 to 160)
 const bank={pavement:[poly([sq(0,-10,40,0)]),poly([sq(48,-10,100,0)]),poly([sq(160,-10,200,0)])],roads:[],buildings:[],parks:[]};
 const edges=extractQuayEdges(water,bank,{extent:2400}),at=x=>edges.find(e=>Math.abs(e.a[1])<.01&&Math.abs(e.b[1])<.01&&Math.min(e.a[0],e.b[0])<=x&&Math.max(e.a[0],e.b[0])>=x)?.kind;
 assert.equal(at(44),'quay','the 8 m gap');assert.equal(at(130),'bare','the 60 m one is a bank');assert.equal(at(20),'quay');assert.equal(at(180),'quay');
});

test('a shore mapped twice gets one wall (a canal drawn as its own polygon inside the harbour\'s)',()=>{
 const once=extractQuayEdges([basin],land,{extent:2400}),twice=extractQuayEdges([basin,poly([sq(0,-40,40,2400)])],land,{extent:2400});
 const west=l=>l.filter(e=>e.a[0]===0&&e.b[0]===0).reduce((s,e)=>s+Math.abs(e.b[1]-e.a[1]),0);
 assert.ok(west(once)>2000);assert.equal(west(twice),west(once));
});

test('the coarse water map says "nowhere near" only when that is true, and the railings are the same with it',async()=>{
 const {waterGrid,buildBridgeRailings}=await import('../src/quay.js');
 const water=[poly([sq(0,0,100,60),sq(40,20,60,40)])],near=waterGrid(water);
 assert.equal(near(200,200,220,220),false);assert.equal(near(-30,10,-20,20),false,'20 m off the shore');
 assert.equal(near(-9,10,-8,20),true,'8 m off: within a cell and 2 m');assert.equal(near(10,10,12,12),true);assert.equal(near(99,59,130,90),true,'a corner');
 assert.equal(waterGrid(water),near,'made once for a city');
 // every point in or within 2 m of the water answers true
 for(let x=-2;x<=102;x+=3.7)for(let z=-2;z<=62;z+=3.3){const wet=x>=-2&&x<=102&&z>=-2&&z<=62&&!(x>42&&x<58&&z>22&&z<38);if(wet)assert.equal(near(x,z,x,z),true,`${x},${z}`);}
 // a bridge over a canal, with streets all round that never reach the water
 const canal=[poly([sq(-200,0,200,12)])],streets=[];for(let i=0;i<40;i++)streets.push(poly([sq(-195+i*10,40,-188+i*10,90)],{kind:'Ajorata'}));
 const deck=poly([sq(-4,-6,4,18)],{kind:'Ajorata (Silta)'}),g=buildBridgeRailings(canal,{roads:[deck,...streets],pavement:[]},{});
 assert.ok(g.attributes.position.count>0);assert.equal(g.userData.bridges.length,1);assert.equal(g.userData.runs,2,'a railing on each side of the bridge, none on the streets');
});

test('a bank with the street\'s own paving behind it is a quay, although no mapped pavement reaches it',async()=>{
 const {shoreKey}=await import('../src/quay.js');
 // a pond with a park along its north shore and nothing mapped anywhere else
 const pond=[poly([sq(0,0,60,60)])],parks=[poly([sq(-10,-12,70,0)])],kinds=l=>{const k={};for(const e of l)k[e.kind]=(k[e.kind]||0)+Math.round(Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]));return k;};
 const plain=extractQuayEdges(pond,{parks},{extent:500});assert.deepEqual(kinds(plain),{park:60,bare:180},'as the map has it: a park bank and three bare ones');
 // the drawn ground is paved west of the pond (and north of it, where the park is)
 const keys=new Set(),paved=(x,z,nx,nz)=>{if(!(x+nx*2<0||z+nz*2<0))return false;keys.add(shoreKey(x,z));return true;};
 const told=extractQuayEdges(pond,{parks,hardShores:paved},{extent:500});
 assert.deepEqual(kinds(told),{park:60,quay:60,bare:120},'the west bank is a quay; the park keeps its bank');
 for(const e of told)if(e.kind==='quay')assert.ok(e.a[0]===0&&e.b[0]===0);
 // the list the script writes (the keys of the pieces that answered yes) gives the same walls
 assert.ok(keys.size>=10,'a key per 6 m piece');const listed=extractQuayEdges(pond,{parks,hardShores:keys},{extent:500});
 assert.deepEqual(listed.map(e=>[e.kind,...e.a,...e.b]),told.map(e=>[e.kind,...e.a,...e.b]));
 assert.equal(shoreKey(12.24,-3.26),'24,-7','half-metre keys');
});

test('Copenhagen\'s list: Nyhavn, Gammel Strand and Christianshavns Kanal have quay walls',async()=>{
 const {readFileSync}=await import('node:fs'),{gunzipSync}=await import('node:zlib');
 const dir=new URL('../public/cities/copenhagen/',import.meta.url),raw=readFileSync(new URL('city.pack',dir)),city=JSON.parse(raw[0]===31&&raw[1]===139?gunzipSync(raw):raw);
 const q=JSON.parse(readFileSync(new URL('quay-shores.json',dir),'utf8'));assert.ok(q.half.length%2===0&&q.half.length>10000&&q.half.every(Number.isInteger));
 const hardShores=new Set();for(let i=0;i<q.half.length;i+=2)hardShores.add(q.half[i]+','+q.half[i+1]);
 const edges=extractQuayEdges(city.water,{roads:city.roads,pavement:city.pavement,buildings:city.buildings,parks:city.parks,hardShores},{extent:city.extent});
 const near=(x,z)=>{let best=null,bd=1e9;for(const e of edges){const dx=e.b[0]-e.a[0],dz=e.b[1]-e.a[1],t=Math.max(0,Math.min(1,((x-e.a[0])*dx+(z-e.a[1])*dz)/(dx*dx+dz*dz||1))),d=Math.hypot(e.a[0]+dx*t-x,e.a[1]+dz*t-z);if(d<bd){bd=d;best=e;}}return bd<3?best.kind:'none within 3 m';};
 for(const [name,x,z] of [['Nyhavn, north quay',850.9,-25.9],['Nyhavn, south quay',844,1.8],['Gammel Strand',345.3,343.5],['Christianshavns Kanal',924.6,862],['Frederiksholms Kanal',44.4,538.1]])assert.equal(near(x,z),'quay',name);
 const m=k=>edges.filter(e=>e.kind===k).reduce((s,e)=>s+Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]),0)/1000;
 assert.ok(m('quay')>50&&m('quay')<64,`quay walls ${m('quay').toFixed(1)} km`);assert.ok(m('bare')>10&&m('bare')<22,`bare banks ${m('bare').toFixed(1)} km`);assert.ok(m('park')>24&&m('park')<30,'the parks keep their banks');
});

test('wall edges are cut where the ground bends, and the wall mesh only has the profile\'s own heights',async()=>{
 const {fitEdgesToGround,PROFILES}=await import('../src/quay.js');
 const edge={a:[0,0],b:[48,0],n:[0,1],ma:[0,1],mb:[0,1],kind:'quay',capA:true,capB:true},short={...edge,b:[9,0]};
 const slope=(x,z)=>x*.02+z*.01,step=(x,z)=>x>20&&x<27?.5:0;
 assert.deepEqual(fitEdgesToGround([edge],slope),[edge],'a straight slope: one piece');
 assert.deepEqual(fitEdgesToGround([short],step),[short],'10 m and under are left alone');
 const cut=fitEdgesToGround([edge],step);assert.ok(cut.length>=4&&cut.length<=8,`${cut.length} pieces`);
 assert.deepEqual(cut[0].a,[0,0]);assert.deepEqual(cut.at(-1).b,[48,0]);
 cut.forEach((e,i)=>{if(i)assert.deepEqual(e.a,cut[i-1].b,'pieces share their ends');assert.equal(e.capA,i===0);assert.equal(e.capB,i===cut.length-1);assert.equal(e.kind,'quay');
  const l=e.b[0]-e.a[0];if(l>10)for(let x=e.a[0];x<=e.b[0];x+=1)assert.ok(Math.abs(step(x,0)-(step(e.a[0],0)+(step(e.b[0],0)-step(e.a[0],0))*(x-e.a[0])/l))<=.1,'a long piece lies on straight ground');});
 // the ground behind the coping counts too
 assert.ok(fitEdgesToGround([edge],(x,z)=>z>.3&&x>20&&x<27?.5:0).length>1);
 const {geometry}=buildQuayGeometry(cut),p=geometry.attributes.position.array,ys=new Set(PROFILES.quay.points.map(q=>+q[1].toFixed(3)));
 for(let i=1;i<p.length;i+=3)if(p[i]<COPING_TOP+.01)assert.ok(ys.has(+p[i].toFixed(3)),`a wall vertex at ${p[i]}`);
 const whole=buildQuayGeometry([edge]).geometry.attributes.position.array;let top=0,topCut=0;for(let i=1;i<whole.length;i+=3)top=Math.max(top,whole[i]);for(let i=1;i<p.length;i+=3)topCut=Math.max(topCut,p[i]);assert.equal(topCut,top,'same bollards');
});

test('the game builds its walls that way: the list is loaded, the edges fitted, the mesh lifted and not cut',async()=>{
 const {readFileSync}=await import('node:fs'),sea=readFileSync(new URL('../src/sea.js',import.meta.url),'utf8'),main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(sea,/const wallEdges=hasTerrain\(\)\?fitEdgesToGround\(edges\.map\(e=>e\.kind==='bare'\?\{\.\.\.e,kind:'park'\}:e\),groundAt\):edges;/,'and a bare bank\'s rim stands at street level there');assert.match(sea,/buildQuayGeometry\(wallEdges,/);assert.match(sea,/const draped=drapeGeometry\(geometry,\{maxEdge:0\}\)/);
 assert.match(main,/'facades\.json','quay-shores\.json','rails\.json'/,'fetched ahead with the other city files');
 assert.ok(main.indexOf('data.hardShores=keys')>0&&main.indexOf('data.hardShores=keys')<main.indexOf('sea=createSea(data.water,data,'),'known before the waterfront is built');
});

test('paving enclosed by decks over the water gets a deck plate (the island between a bridge\'s carriageways)',async()=>{
 const {buildBridgeRailings}=await import('../src/quay.js');
 // a canal (z 0..20) crossed by two carriageways tagged as bridge, 6 m apart, with an untagged island between them
 const canal=[poly([sq(-100,0,100,20)])],west=poly([sq(-10,-5,-3,25)],{kind:'Ajorata (Silta)'}),east=poly([sq(3,-5,10,25)],{kind:'Ajorata (Silta)'}),island=poly([sq(-3,-5,3,25)],{kind:'Jalkakäytävä'});
 const plates=g=>g.userData.bridges.filter(b=>b.rings===west.rings||b.rings===east.rings||b.rings===island.rings).length;
 const g=buildBridgeRailings(canal,{roads:[west,east],pavement:[island]},{});
 assert.equal(plates(g),3,'both carriageways and the island');assert.deepEqual(g.userData.enclosed,[['Jalkakäytävä',0,10]]);assert.equal(g.userData.runs,2,'railings on the two outer sides only');
 // paving along the quay that only laps over the water's edge is no deck, and neither is paving away from the water
 const quay=poly([sq(-100,-6,-12,1)],{kind:'Jalkakäytävä'}),inland=poly([sq(-60,-40,-20,-30)],{kind:'Jalkakäytävä'}),h=buildBridgeRailings(canal,{roads:[west,east],pavement:[quay,inland]},{});
 assert.deepEqual(h.userData.enclosed,[]);assert.ok(!h.userData.bridges.some(b=>b.rings===quay.rings||b.rings===inland.rings));
});
