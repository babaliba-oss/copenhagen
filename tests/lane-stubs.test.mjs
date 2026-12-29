// Low pieces of the city model lying on a car lane (scripts/lane-stubs.mjs, cities/copenhagen/model-sunk.json).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {STUB,stubTriangles,vertexRuns,sinkModelStubs} from '../scripts/lane-stubs.mjs';import {markSunk} from '../src/model-sunk.js';

// a tile of triangles: [x,y,z] corners -> 5 floats a vertex
const tile=tris=>new Float32Array(tris.flatMap(t=>t.flatMap(([x,y,z])=>[x,y,z,0,0])));
const lane=(x,z)=>Math.abs(x)<1.4; // a lane along z through x=0
const world={ground:(x,z)=>z>14&&x<-4?-1.2:0,onLane:lane}; // level, but for a ramp's low side west of the road from z 14 on

test('a low piece across a lane is a stub; a wall a car cannot pass under, a piece beside the lane and one in the ground are not',()=>{
 const a=tile([
  [[-8,.2,0],[8,.2,0],[8,.2,.3]],          // the flat top of a wall across the road, a hand over the asphalt
  [[-8,-4,0],[8,-4,0],[8,.2,0]],           // its face: from 4 m under the ground to the same top
  [[-8,0,5],[8,0,5],[8,4,5]],              // a wall 4 m high across the lane: an archway drawn shut, road-walls.mjs makes it solid
  [[3,.2,9],[9,.2,9],[9,.2,9.3]],          // a low wall beside the lane
  [[-8,-3,12],[8,-3,12],[8,-1,12]],        // wholly in the ground
  [[-8,.3,15],[8,.3,15],[8,.3,15.3]],      // a flat top 0.3 m over the lane whose west corner stands 1.5 m over the ramp's low side
  [[-8,0,18],[8,0,18],[8,1.2,18]],         // a wall 1.2 m high across the lane: not driven over, another matter
 ]),part={start:0,count:21};
 assert.deepEqual(stubTriangles(a,part,world),[0,3,15]);
 assert.deepEqual(stubTriangles(a,part,{ground:()=>-2,onLane:lane}),[],'over a road 2 m lower every one of them stands higher than a car drives over');assert.deepEqual(stubTriangles(a,part,{ground:()=>-1.2,onLane:lane}),[12],'and over a road 1.2 m lower the piece that lay in the ground is the one a hand over it');
 assert.deepEqual(stubTriangles(a,{start:6,count:6},world),[],'only the part\'s own triangles');
});

test('triangles side by side are one run; sinking moves just those vertices down',()=>{
 assert.deepEqual(vertexRuns([9,0,3,30]),[[0,6],[9,3],[30,3]]);assert.deepEqual(vertexRuns([]),[]);
 const a=tile([[[0,1,0],[1,1,0],[1,1,1]],[[5,2,5],[6,2,5],[6,2,6]]]),before=[...a];sinkModelStubs(a,[[3,3]]);
 for(let v=0;v<6;v++){assert.equal(a[v*5+1],before[v*5+1]-(v>=3?STUB.sink:0));assert.equal(a[v*5],before[v*5]);assert.equal(a[v*5+2],before[v*5+2]);}
 assert.equal(sinkModelStubs(a,undefined),a,'a tile with nothing listed is left as it is');
});

test('the file: runs of whole triangles inside their tiles, Langebro\'s abutment among them; the game sinks them after the parts are set on the ground',()=>{
 const root='public/cities/copenhagen/',file=JSON.parse(fs.readFileSync(root+'model-sunk.json','utf8')),index=JSON.parse(fs.readFileSync(root+'buildings3d-index.json','utf8')),tiles=new Map(index.tiles.map(t=>[t.file,t]));
 assert.equal(file.sink,STUB.sink);let n=0;
 for(const [f,runs] of Object.entries(file.files)){const t=tiles.get(f);assert.ok(t,f);for(const [v,c] of runs){n+=c/3;assert.equal(c%3,0);const p=t.parts.find(q=>v>=q.start&&v+c<=q.start+q.count);assert.ok(p,f+': a run inside one part');assert.equal((v-p.start)%3,0,'on a triangle\'s first vertex');}}
 assert.ok(n>=10&&n<200,n+' triangles: a handful of places, not the city');
 const langebro=tiles.get('buildings3d/424.pack'),ids=new Set((file.files['buildings3d/424.pack']||[]).map(([v])=>langebro.parts.find(q=>v>=q.start&&v<q.start+q.count).id));
 assert.ok(ids.has('kk-269-1196')&&ids.has('kk-osm-way-653218014'),'the wall across Langebro\'s Amager end (the robot\'s picture 246, 26 Dec 2026)');
 const main=fs.readFileSync('src/main.js','utf8');
 assert.match(main,/liftBuildings\(a,t\.parts\);sinkModelStubs\(a,t\.sunk,t\.sink\);/,'after the lift: a sunk piece must not become the part\'s foot');
 assert.match(fs.readFileSync('src/main-parts.js','utf8'),/markSunk\(roofIndex\.tiles,await json\(dataUrl\('model-sunk\.json'\)\)\.catch\(\(\)=>null\)\)/,'the runs are on the tiles before any is loaded');
 const marked=[{file:'a'},{file:'b',sunk:[[0,3]]}];assert.equal(markSunk(marked,{sink:6,files:{a:[[3,6]]}}),1);assert.deepEqual(marked,[{file:'a',sunk:[[3,6]],sink:6},{file:'b'}],'a tile that is no longer listed loses its runs');
 assert.match(main,/'fences\.json','model-sunk\.json','house-slots\.json'\]\)\];/,'fetched early, at the end of the list');
});
