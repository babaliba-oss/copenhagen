import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
const {pumpkinPools,PUMPKIN_NEAR,PUMPKIN_FAR,currentSeason}=await import('../src/copenhagen/seasons.js');

const part=()=>new THREE.BoxGeometry(.4,.4,.4);
const models=Object.fromEntries(['A','B','C'].map(k=>[k,{0:{body:part(),glow:part()},1:{body:part(),glow:part()}}]));
const spots=[];for(let i=0;i<600;i++)spots.push([(i%30)*12-180,Math.floor(i/30)*12-120,i*.3]);
const sum=(pools,re)=>Object.entries(pools.counts()).filter(([n])=>re.test(n)).reduce((a,[,c])=>a+c,0);

test('every pumpkin within reach is drawn once: the detailed model near the player, the shrink-wrapped one further out', () => {
 const pools=pumpkinPools(models,spots,()=>1,new THREE.MeshBasicMaterial());
 pools.update(0,{x:0,z:0});
 const near=spots.filter(p=>Math.hypot(p[0],p[1])<PUMPKIN_NEAR).length,far=spots.filter(p=>{const d=Math.hypot(p[0],p[1]);return d>=PUMPKIN_NEAR&&d<PUMPKIN_FAR;}).length;
 assert.equal(sum(pools,/[ABC]0 body/),near);assert.equal(sum(pools,/[ABC]0 glow/),near);
 assert.equal(sum(pools,/[ABC]1 body/),far);assert.equal(sum(pools,/[ABC]1 glow/),far);
 for(const k of 'ABC')assert.ok(sum(pools,new RegExp(k+'[01] body'))>near/10,`model ${k} is used`);
 pools.update(.1,{x:150,z:0});assert.equal(sum(pools,/[ABC]0 body/),near,'refilled four times a second, not every frame');
 pools.update(.2,{x:150,z:0});assert.notEqual(sum(pools,/[ABC]0 body/),near);
 pools.update(.3,{x:5000,z:0});assert.equal(sum(pools,/body/),0,'none beyond reach');
 for(const im of pools.group.children)assert.equal(im.visible,false);
});

test('a model without its parts is left out, and no models leaves the procedural pumpkin', () => {
 assert.equal(pumpkinPools({},spots,()=>1,new THREE.MeshBasicMaterial()),null);
 const pools=pumpkinPools({A:models.A,B:{0:{body:part()}}},spots,()=>1,new THREE.MeshBasicMaterial());
 assert.ok(pools.group.children.every(im=>/\(A[01] /.test(im.name)));
});

test('Halloween runs from 10 October to 2 November', () => {
 assert.equal(currentSeason(new Date(2026,9,19),''),'halloween');
 assert.equal(currentSeason(new Date(2026,10,3),''),null);
 assert.equal(currentSeason(new Date(2026,9,19),'?season=none'),null);
});

test('no pumpkin within half a metre of a drawn wall, whether the tile came before the decorations or after', async () => {
 const {createSeasonalDecor,noteDrawnWalls,clearDrawnWalls,nearDrawnWall}=await import('../src/copenhagen/seasons.js');const {SpatialIndex}=await import('../src/geo.js');
 clearDrawnWalls();
 const house={rings:[[[0,0],[40,0],[40,10],[0,10]]],bbox:[0,0,40,10]},world={buildings:new SpatialIndex([house]),roads:new SpatialIndex([]),pavement:new SpatialIndex([]),water:[]};
 // the city model's walls stand 0.6 m out from the map's footprint: each an upright quad from (x0,z0) to (x1,z1), 5 m high
 const wall=(x0,z0,x1,z1)=>new Float32Array([x0,0,z0,0,0, x1,0,z1,0,0, x1,5,z1,0,0, x0,0,z0,0,0, x1,5,z1,0,0, x0,5,z0,0,0]),one=[{start:0,count:6}];
 noteDrawnWalls(wall(-.6,-.6,20,-.6),one);assert.ok(nearDrawnWall(10,-.9));assert.ok(!nearDrawnWall(10,-1.2));
 const decor=createSeasonalDecor('halloween',{buildings:[house],world,places:[{name:'Nyhavn',x:20,z:5}],pumpkins:models});
 const shown=()=>{decor.update(1,{x:20,z:5});let n=0;decor.group.traverse(m=>{if(m.isInstancedMesh&&/body/.test(m.name))n+=m.count;});return n;};
 const before=shown();assert.ok(before>0,'pumpkins along the house');
 noteDrawnWalls(wall(20,-.6,40.6,-.6),one);noteDrawnWalls(wall(40.6,-.6,40.6,10.6),one);noteDrawnWalls(wall(40.6,10.6,-.6,10.6),one);noteDrawnWalls(wall(-.6,10.6,-.6,-.6),one);
 assert.ok(shown()<before,'a tile arriving later hides the pumpkins its walls stand on');assert.equal(shown(),0);
 noteDrawnWalls(wall(500,0,520,0),one);assert.ok(!nearDrawnWall(510,-.3),'walls far from any pumpkin are not kept (the grid grew with every tile visited)');
 decor.dispose();clearDrawnWalls();
});
test('without Halloween no street walls are kept', async () => {
 const {noteDrawnWalls,clearDrawnWalls,nearDrawnWall,wantDrawnWalls}=await import('../src/copenhagen/seasons.js');
 const wall=(x0,z0,x1,z1)=>new Float32Array([x0,0,z0,0,0, x1,0,z1,0,0, x1,5,z1,0,0, x0,0,z0,0,0, x1,5,z1,0,0, x0,5,z0,0,0]),one=[{start:0,count:6}];
 clearDrawnWalls();noteDrawnWalls(wall(0,0,20,0),one);assert.ok(nearDrawnWall(10,-.3));
 wantDrawnWalls(null);assert.ok(!nearDrawnWall(10,-.3));noteDrawnWalls(wall(0,5,20,5),one);assert.ok(!nearDrawnWall(10,4.7));
 clearDrawnWalls();
});

// A snowflake close to the camera was a flat pale square 45 px wide in the sky (the robot's picture #267 at (1734,618),
// 26 Dec 2026): the points are scaled by distance with no upper bound and drawn square. The shader cannot run here: the
// two lines that bound and round a flake are checked in the source, and that the chunks they hang on exist in three.
test('snow: a flake close to the camera stays a small round dot',async()=>{
 const fs=await import('node:fs'),src=fs.readFileSync('src/copenhagen/seasons.js','utf8');
 assert.match(src,/replace\('#include <logdepthbuf_vertex>','gl_PointSize=min\(gl_PointSize,10\.\);\\n#include <logdepthbuf_vertex>'\)/,'no flake wider than 10 px');
 assert.match(src,/replace\('#include <premultiplied_alpha_fragment>','gl_FragColor\.a\*=1\.-smoothstep\(\.3,\.5,length\(gl_PointCoord-\.5\)\);/,'round, with a soft edge');
 const {ShaderLib}=THREE;assert.ok(ShaderLib.points.vertexShader.includes('#include <logdepthbuf_vertex>')&&ShaderLib.points.vertexShader.indexOf('gl_PointSize')<ShaderLib.points.vertexShader.indexOf('#include <logdepthbuf_vertex>'),'the size is set before the chunk the bound hangs on');
 assert.ok(ShaderLib.points.fragmentShader.includes('#include <premultiplied_alpha_fragment>'));
});

// The fifty-third helper, 29 Dec 2026, Kongens Nytorv's corner at (605.4,26.8): the walking camera stood inside the Christmas
// tree, the cone green over 60 % of the picture and baubles a hand from the lens. The tree was air.
test('a Christmas tree is solid out to its lowest branches, for the walker, the car and the walking camera, until the season ends', async () => {
 const {createSeasonalDecor,TREE_SOLID}=await import('../src/copenhagen/seasons.js');const {SpatialIndex}=await import('../src/geo.js');const {WorldObjects}=await import('../src/world-objects.js');
 const world={buildings:new SpatialIndex([]),roads:new SpatialIndex([]),pavement:new SpatialIndex([]),water:[]};
 const decor=createSeasonalDecor('christmas',{buildings:[],world,places:[{name:'Kongens Nytorv',x:600,z:20},{name:'Nyhavn',x:900,z:0}]});
 assert.equal(TREE_SOLID,4.3);assert.equal(decor.obstacles.length,2,'one for each square\'s tree');
 const o=decor.obstacles[0],c=[(o.bbox[0]+o.bbox[2])/2,(o.bbox[1]+o.bbox[3])/2];assert.deepEqual(c.map(v=>+v.toFixed(2)),decor.anchors['Kongens Nytorv'].map(v=>+v.toFixed(2)),'round the tree\'s own spot');
 assert.ok(o.rings[0].every(([x,z])=>Math.abs(Math.hypot(x-c[0],z-c[1])-4.3)<1e-6));
 const solids=new WorldObjects(decor.obstacles),camera=new SpatialIndex(decor.obstacles);
 assert.ok(solids.overlap({x:c[0]+3,z:c[1],heading:0},{halfWidth:.25,halfLength:.25}),'a walker 3 m from the trunk is in the branches');
 assert.ok(!solids.overlap({x:c[0]+5.2,z:c[1],heading:0},{halfWidth:.25,halfLength:.25}),'5 m off: free');
 assert.ok(camera.at(c[0]+2,c[1]+2),'the walking camera is kept out as out of a house');assert.ok(!camera.at(c[0]+4,c[1]+4));
 decor.dispose();assert.ok(!solids.overlap({x:c[0]+3,z:c[1],heading:0},{halfWidth:.25,halfLength:.25}),'the season over: no ring left standing');assert.ok(!camera.at(c[0]+2,c[1]+2));
 // its whole round stands on open ground: no branch over a carriageway, none in a house (Kongens Nytorv's hung over the
 // junction), not in the water (Nyhavn's stood in the canal for one check picture), in no street tree, on no terrace, by no stand
 const road={rings:[[[590,-60],[603,-60],[603,80],[590,80]]]},house={rings:[[[612,-60],[640,-60],[640,14],[612,14]]]},canal={rings:[[[603,30],[660,30],[660,44],[603,44]]],bbox:[603,30,660,44]},tight={buildings:new SpatialIndex([house]),roads:new SpatialIndex([road]),pavement:new SpatialIndex([]),water:[canal]};
 const lime=[{p:[625,60]},{p:[631,60]}],table=[[640,22,0,0],[641,24,0,0]],stand=[{x:650,z:70}];
 const d2=createSeasonalDecor('christmas',{buildings:[house],world:tight,places:[{name:'Kongens Nytorv',x:604,z:20}],trees:lime,cafes:table,avoid:stand});
 assert.equal(d2.obstacles.length,1,'a spot is found');const t=d2.obstacles[0],tc=[(t.bbox[0]+t.bbox[2])/2,(t.bbox[1]+t.bbox[3])/2];
 const {inWaterPolygons}=await import('../src/geo.js');
 for(const [x,z] of [...t.rings[0],tc]){assert.ok(!tight.roads.at(x,z),`no branch over the road (${x.toFixed(1)},${z.toFixed(1)})`);assert.ok(!tight.buildings.at(x,z),'none in the house');assert.ok(!inWaterPolygons([canal],x,z),'none over the water');}
 assert.ok(lime.every(l=>Math.hypot(l.p[0]-tc[0],l.p[1]-tc[1])>=4.6+2.5),'clear of the street trees\' crowns');assert.ok(table.every(q=>Math.hypot(q[0]-tc[0],q[1]-tc[1])>=4.6+1),'and of the café tables');assert.ok(Math.hypot(650-tc[0],70-tc[1])>=7.5);
 assert.ok(Math.hypot(tc[0]-604,tc[1]-20)<=44,'within 44 m of the square\'s landmark');
 // the same spot every time (no chance in it), and no tree where there is no room for one
 const d3=createSeasonalDecor('christmas',{buildings:[house],world:tight,places:[{name:'Kongens Nytorv',x:604,z:20}],trees:lime,cafes:table,avoid:stand,seed:7});assert.deepEqual(d3.anchors['Kongens Nytorv'],d2.anchors['Kongens Nytorv']);
 const full={buildings:new SpatialIndex([]),roads:new SpatialIndex([{rings:[[[-200,-200],[200,-200],[200,200],[-200,200]]]}]),pavement:new SpatialIndex([]),water:[]};
 assert.equal(createSeasonalDecor('christmas',{buildings:[],world:full,places:[{name:'Nyhavn',x:0,z:0}]}).obstacles.length,0,'a square that is all road gets none');
 d2.dispose();d3.dispose();
 // not behind a house from the landmark (Nyhavn's stood in a closed yard for one check picture), and under no lamp or bench
 const wall={rings:[[[20,-60],[24,-60],[24,60],[20,60]]]},yard={buildings:new SpatialIndex([wall]),roads:new SpatialIndex([{rings:[[[-60,-60],[19,-60],[19,60],[-60,60]]]},{rings:[[[60,-60],[100,-60],[100,60],[60,60]]]}]),pavement:new SpatialIndex([]),water:[]};
 assert.equal(createSeasonalDecor('christmas',{buildings:[wall],world:yard,places:[{name:'Nyhavn',x:10,z:0}]}).obstacles.length,0,'open ground only behind the wall: no tree');
 const lamp=[{k:'lamp',x:604,z:20},{k:'bench',x:608,z:24}],d4=createSeasonalDecor('christmas',{buildings:[],world,places:[{name:'Kongens Nytorv',x:604,z:20}],things:lamp}),q=d4.anchors['Kongens Nytorv'];
 assert.ok(lamp.every(l=>Math.hypot(l.x-q[0],l.z-q[1])>=4.6+.5),'the street\'s furniture is not under the branches');d4.dispose();
 const src=(await import('node:fs')).readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(src,/,trees:data\.trees\|\|\[\]\}\);cityModel\.add\(seasonal\.group\);seasonSolids\(\);\}/);assert.match(src,/,trees:data\.trees\|\|\[\],things:mapped\?\.items\|\|\[\]\}\);cityModel\.add\(seasonal\.group\);seasonSolids\(\);/,'the game gives the street trees both times, the furniture at the start');
 const main=(await import('node:fs')).readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.equal(main.split('cityModel.add(seasonal.group);seasonSolids();').length-1,2,'at the start and when the season is changed');
 assert.match(main,/function seasonSolids\(\)\{const o=seasonal\?\.obstacles;if\(!o\?\.length\)return;addSolids\(o\);walkPiers\.add\(o\);/);
 assert.match(main,/p\.edge=null;p\.hidden=true;p\.speed=0;n\+\+;\}if\(n\)\{periodLife\.thin\?\.\(1\);/,'and nobody of the squares\' crowds stands in one');
});
