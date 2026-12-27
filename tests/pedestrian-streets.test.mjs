import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {pedestrianEdges,deadEndsInPaving,laneSpot,pavedShare,POST,LINK,TAIL} from '../scripts/pedestrian-streets.mjs';
import {markShutLanes} from '../src/road-safety.js';
import {expandMobility} from '../src/mobility-pack.js';
import {prepareGraph} from '../src/mobility.js';

// The coverage drive went 350 m down Blågårdsgade on its stone flags (2026-12-25): the lane graph, from OpenStreetMap's
// car streets, has lanes there, and the game's traffic drove them. The city's sign register has pedestrian-street posts
// (E49, E50) at its mouths.
const E=(from,to,x0,x1)=>({from,to,points:[[x0,0],[x1,0]],length:Math.abs(x1-x0),lane:1.45,crossing:false}),both=(a,b,x0,x1)=>[E(a,b,x0,x1),E(b,a,x1,x0)];

test('a paved street with a pedestrian-street post at it is one; asphalt by the same post is not; it runs on through a short paved link and between two stretches',()=>{
 const edges=[...both(0,1,0,100),...both(1,2,100,200),...both(2,3,200,215),...both(3,4,215,300),...both(4,5,300,400),...both(5,6,400,500),...both(6,7,500,600)];
 const posts=[{x:100,z:6},{x:400,z:-5}],asphalt=e=>Math.max(e.points[0][0],e.points[1][0])<=100||Math.min(e.points[0][0],e.points[1][0])>=400&&Math.max(e.points[0][0],e.points[1][0])<=500;
 const picked=pedestrianEdges(edges,posts,e=>asphalt(e)?.03:.97).map(i=>edges[i].from+'>'+edges[i].to);
 assert.deepEqual(picked,['1>2','2>1','2>3','3>2','3>4','4>3','4>5','5>4']);
 // 1-2: paved, the post 6 m off its end. 2-3: a paved link of 15 m. 4-5: paved, the second post. 3-4: 85 m with no post within 30 m, between the two.
 // 0-1 and 5-6: asphalt by a post (the car streets the pedestrian street opens on). 6-7: paved, no post near and nothing either side of it.
 assert.ok(LINK<85&&POST<100);
 assert.deepEqual(pedestrianEdges(edges,[],()=>.97),[],'paving alone does not make one: car streets are paved with flags too');
 assert.deepEqual(pedestrianEdges(edges,posts,()=>.2),[],'nor a post alone: it stands at the mouth, on the car street too');
});

test('the spot written for a lane lies on that lane\'s own line: it shuts the lane and not the one the other way',()=>{
 const [a,b]=both(0,1,0,100),sa=laneSpot(a),sb=laneSpot(b);assert.ok(Math.abs(sa[0]-50)<.01&&Math.abs(Math.abs(sa[1])-1.45)<.06&&Math.abs(sa[1]+sb[1])<.01,JSON.stringify([sa,sb]));
 const fresh=()=>both(0,1,0,100),one=fresh();assert.equal(markShutLanes(one,[sa]),1);assert.equal(one[0].fits,false);assert.equal(one[1].fits,undefined);
 const two=fresh();assert.equal(markShutLanes(two,[sa,sb]),2);
 const bend={from:0,to:1,points:[[0,0],[40,0],[40,60]],length:100,lane:1.45,crossing:false},s=laneSpot(bend);assert.ok(Math.abs(s[1]-10)<.01&&Math.abs(Math.abs(s[0]-40)-1.45)<.06,JSON.stringify(s)); // half way along, on the second leg
});

test('the share of a lane on paving is read from the surface tiles: stone flags and slabs count, asphalt and setts do not',()=>{
 const quad=(x0,z0,x1,z1,y,c)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z0],[x1,z1],[x0,z1]].flatMap(([x,z])=>[x,y,z,...c]);
 const tile=new Float32Array([...quad(0,0,100,10,.07,[.283,.34,.31]),...quad(100,0,200,10,.07,[.578,.55,.49]),...quad(200,0,250,10,.07,[.402,.4,.34]),...quad(250,0,300,10,.045,[.74,.72,.64]),...quad(120,4,140,6,.095,[1,1,1])]); // asphalt, flags, setts, slabs; paint on the flags
 const share=pavedShare(k=>k==='0_0'?tile:null),at=(x0,x1)=>share({points:[[x0,5],[x1,5]]});
 assert.ok(at(0,100)<.02);assert.ok(at(100,200)>.98,'paint lies on the flags');assert.ok(at(200,250)<.02);assert.ok(at(250,300)>.98);assert.ok(Math.abs(at(50,150)-.5)<.03);assert.equal(share({points:[[400,5],[500,5]]}),0,'no tile, no paving');
});

test('Copenhagen: Blågårdsgade\'s lanes are in the list, the street that crosses it is not, and the game loads the list',()=>{
 const root=new URL('../public/cities/copenhagen/',import.meta.url),file=JSON.parse(readFileSync(new URL('pedestrian-streets.json',root),'utf8'));
 assert.ok(Array.isArray(file.spots)&&file.spots.length>=10&&file.spots.length<60,`${file.spots.length} spots`);assert.match(file.source,/Københavns Kommune/);assert.ok(file.streets.some(s=>/^Blågårdsgade \d+ m$/.test(s)),file.streets.join(', '));
 const edges=prepareGraph(expandMobility(JSON.parse(readFileSync(new URL('mobility.json',root),'utf8'))).roads).edges;
 const n=markShutLanes(edges,file.spots);assert.ok(n>=file.spots.length-2&&n<=file.spots.length,`${n} lanes for ${file.spots.length} spots`);
 const near=(p,x,z)=>Math.hypot(p[0]-x,p[1]-z)<4,run=(x0,z0,x1,z1)=>edges.filter(e=>!e.crossing&&(near(e.points[0],x0,z0)&&near(e.points.at(-1),x1,z1)||near(e.points[0],x1,z1)&&near(e.points.at(-1),x0,z0)));
 const flags=run(-1063,-800,-998,-900),cross=run(-1148,-857,-1063,-800);assert.equal(flags.length,2);assert.equal(cross.length,2);
 for(const e of flags){assert.equal(e.fits,false,'on the stone flags: traffic keeps off');assert.equal(e.walled,true,'the police too');}
 for(const e of cross)assert.equal(e.fits,undefined,'the asphalt street across it is driven');
 // the list is what the script makes of the data now
 const gz=f=>{let b=readFileSync(f);if(b[0]===0x1f)b=gunzipSync(b);return b;},load=k=>{const f=new URL(`surfaces/${k}.bin.pack`,root);if(!existsSync(f))return null;const b=gz(f);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
 const posts=JSON.parse(readFileSync(new URL('furniture.json',root),'utf8')).items.filter(i=>i.k==='sign'&&(i.faces||[]).some(f=>f==='dk-e49'||f==='dk-e50'));
 const fresh=prepareGraph(expandMobility(JSON.parse(readFileSync(new URL('mobility.json',root),'utf8'))).roads).edges,share=pavedShare(load),again=pedestrianEdges(fresh,posts,share),ends=deadEndsInPaving(fresh,posts,share).filter(i=>!again.includes(i));
 assert.equal(again.length+ends.length,file.spots.length,'a rerun of scripts/pedestrian-streets.mjs writes the same list');
 // Rosenborggade ends in the pedestrian Frederiksborggade: its turning place lies in the walk's paving (the tongue of asphalt across the walk is gone: scripts/street-survey.mjs), so its two lanes are not driven
 assert.equal(ends.length,2,'one street in the map ends so');assert.ok(file.streets.some(s=>/^Rosenborggade \d+ m$/.test(s)),file.streets.join(', '));
 const rosen=run(-120,-387,-169.6,-326.2);assert.equal(rosen.length,2);for(const e of rosen)assert.equal(e.fits,false,'traffic keeps off Rosenborggade: it would turn among the walkers');
 const src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),mob=readFileSync(new URL('../src/mobility.js',import.meta.url),'utf8');
 assert.match(src,/const pedestrianLaneData=city\.id==='copenhagen'\?json\(dataUrl\('pedestrian-streets\.json'\)\)\.catch\(\(\)=>null\):null;/);
 assert.match(src,/world\.pedestrianLanes=\(pedestrianLaneData&&\(await pedestrianLaneData\)\?\.spots\)\|\|null;/);
 assert.match(mob,/if\(world\?\.pedestrianLanes\?\.length\)this\.pedestrianLanes=markShutLanes\(this\.roads\.edges,world\.pedestrianLanes\);/);
 assert.match(src,/'lane-ground\.json','pedestrian-streets\.json','parked\.json'/,'fetched ahead with the other era\'s files');
});

test('a street that ends in a pedestrian street: a dead end whose last metres lie on paving with a post there; not one that ends on asphalt, runs on, or has no post',()=>{
 const edges=[...both(0,1,0,60),...both(1,2,60,100),...both(2,3,100,160),...both(1,4,60,61)];edges[6].points=[[60,0],[60,40]];edges[7].points=[[60,40],[60,0]];edges[6].length=edges[7].length=40; // a side street from node 1 to a dead end at (60,40)
 const tailOn=x=>e=>e.points.every(p=>p[0]>=x)?1:0,posts=[{x:150,z:5}];
 assert.deepEqual(deadEndsInPaving(edges,posts,tailOn(150)),[4,5],'the lane to the dead end at x 160, and its way back');
 assert.deepEqual(deadEndsInPaving(edges,posts,()=>0),[],'the end on asphalt: a turning place of its own');
 assert.deepEqual(deadEndsInPaving(edges,[{x:150,z:POST+40}],tailOn(150)),[],'no pedestrian-street post at the end');
 assert.deepEqual(deadEndsInPaving(edges,[{x:60,z:40}],e=>1),[6,7],'only a dead end: the street through nodes 1 and 2 runs on');
 // the tail is the last TAIL metres of the lane's line, not the whole lane
 let seen=null;deadEndsInPaving(edges,posts,e=>{if(e.points[0][0]===160)seen=e;return 1;});assert.ok(seen&&Math.abs(Math.abs(seen.points.at(-1)[0]-160)-TAIL)<1e-9,'the last '+TAIL+' m');
});
