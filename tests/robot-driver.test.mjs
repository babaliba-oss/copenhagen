import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SpatialIndex} from '../src/geo.js';
import {WorldObjects,solidBox} from '../src/world-objects.js';
import {ROBOT,laneLine,driveLine,joinStops,driveLanes,trafficDrives} from '../src/robot-driver.js';
import {markShutLanes} from '../src/road-safety.js';
import {insidePlayable} from '../src/geo.js';

// The robot driver (2026-12-22): drives the lanes with the game's own driving step and reports where a car does not
// get through. Daniel, after bikenyc's robot cyclist: "how do we mimic this?".
const everywhere={at:()=>({})};
const box=(x0,z0,x1,z1,extra={})=>({id:'house',kind:'yes',bbox:[x0,z0,x1,z1],rings:[[[x0,z0],[x1,z0],[x1,z1],[x0,z1],[x0,z0]]],...extra});
const world=(houses=[],objects=null)=>({roads:everywhere,pavement:everywhere,water:[],buildings:new SpatialIndex(houses),objects});
const edge=(points,lane=0)=>{const cumulative=[0];for(let i=1;i<points.length;i++)cumulative.push(cumulative[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));return {points,cumulative,length:cumulative.at(-1),lane};};
const north=[[1000,1000],[1000,920]]; // 80 m up the map

test('a clear lane is driven from end to end with nothing to report',()=>{
 const r=driveLine(laneLine(edge(north)),world());
 assert.equal(r.done,true);assert.deepEqual(r.stops,[]);assert.equal(r.strays,0);
 assert.ok(r.seconds>80/ROBOT.speed&&r.seconds<80/ROBOT.speed*2,`about the time the distance takes at ${ROBOT.speed} m/s: ${r.seconds.toFixed(1)} s`);
});

test('the line is the lane\'s own offset from the middle of the street',()=>{
 const line=laneLine(edge(north,1.6));
 assert.ok(line.length>=41,'a point every 2 m');assert.ok(line.every(p=>Math.abs(p[0]-1001.6)<1e-6),'1.6 m to the right of the way it runs (east, going north)');
 assert.ok(Math.abs(line[0][1]-1000)<1e-6&&Math.abs(line.at(-1)[1]-920)<1e-6);
});

test('a house across the lane stops it: one finding, on the line, named, and the drive goes on behind it',()=>{
 const r=driveLine(laneLine(edge(north)),world([box(996,955,1004,960)]));
 assert.equal(r.stops.length,1);const s=r.stops[0];
 assert.equal(s.kind,'building');assert.deepEqual(s.what,{type:'building',name:'yes',id:'house'});
 assert.ok(s.z>960&&s.z<966,`stopped at its south wall: z ${s.z}`);assert.ok(s.off<=ROBOT.onLine,'on the line: the lane itself is shut');
 assert.equal(r.done,true,'set down past it and driven to the end');
});

test('a solid thing of the street (a tree, a kiosk) stops it as well',()=>{
 const objects=new WorldObjects([solidBox({id:'kiosk-1',name:'kiosk',x:1000,z:950,width:2,depth:2})]);
 const r=driveLine(laneLine(edge(north)),world([],objects));
 assert.equal(r.stops.length,1);assert.deepEqual(r.stops[0].what,{type:'object',name:'kiosk',id:'kiosk-1'});assert.equal(r.done,true);
});

test('a lane walled in for good ends there, with the length left undriven',()=>{
 const r=driveLine(laneLine(edge(north)),world([box(990,900,1010,960)]));
 assert.equal(r.done,false);assert.equal(r.stops.length,1);assert.ok(r.stops[0].rest>30,`${r.stops[0].rest} m not driven`);
});

test('a bend in the lane is followed without leaving it',()=>{
 const bend=[[1000,1000],[1000,960]];for(let a=0;a<=90;a+=10){const r=a*Math.PI/180;bend.push([1000+14*(1-Math.cos(r)),960-14*Math.sin(r)]);}bend.push([1054,946]);
 const r=driveLine(laneLine(edge(bend)),world());
 assert.equal(r.done,true);assert.deepEqual(r.stops,[]);assert.equal(r.strays,0,'a 14 m bend is within what the car turns');
});

test('lanes that meet the same thing are one finding; shut lanes come before bends run wide',()=>{
 const what={type:'object',name:'tree',id:7},found=joinStops([{x:10,z:10,kind:'building',off:.2,what},{x:12,z:11,kind:'building',off:.4,what},{x:300,z:0,kind:'building',off:2.5,what:null},{x:10,z:10,kind:'water',off:.1,what:null}]);
 assert.equal(found.length,3);assert.equal(found[0].kind,'water');assert.equal(found[1].lanes,2);assert.equal(found[1].off,.2);assert.equal(found[2].off,2.5);
});

test('every lane of a small town: the count, the distance and the findings',async()=>{
 const edges=[edge(north),edge([[1010,1000],[1010,920]]),edge([[0,0],[0,2]]),{points:north,length:80,lane:0}],w=world([box(1006,955,1014,960)]);
 const r=await driveLanes({world:w,edges});
 assert.equal(r.lanes,2,'not the 2 m stub, not the lane with no measured length');assert.equal(r.km,.2);
 assert.equal(r.shut.length,1);assert.equal(r.shut[0].lanes,1);assert.deepEqual(r.wide,[]);assert.equal(r.undone,0);
});

test('the game hands it its own world and lanes, and loads it only when asked',()=>{
 const src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(src,/robotDrive:async\(options=\{\}\)=>\(await import\('\.\/robot-driver\.js'\)\)\.driveLanes\(\{world,edges:mobility\.roads\.edges,\.\.\.options\}\)/);
 assert.doesNotMatch(src,/^import .*robot-driver/m,'no player downloads it');
});

test('a lane past one of the robot\'s spots is shut to traffic; the lane beside it is not',()=>{
 const a=edge(north,1.6),b=edge([[1000,920],[1000,1000]],1.6),c=edge([[1040,1000],[1040,920]],1.6),d={...edge(north,1.6),fits:false};
 assert.equal(markShutLanes([a,b,c,d],[[1001.6,957]]),1,'one lane marked: the opposite lane runs 3.2 m away, the third 40 m, the fourth was shut already');
 assert.equal(a.fits,false);assert.equal(a.walled,true,'the police route round it too');assert.equal(b.fits,undefined);assert.equal(c.walled,undefined);
 assert.equal(trafficDrives(a,world()),false,'and the robot no longer counts it as a lane the traffic drives');
});

test('the list for today\'s map: a few spots inside the map, loaded unless the robot is writing it',()=>{
 const spots=JSON.parse(readFileSync(new URL('../public/cities/copenhagen/shut-lanes.json',import.meta.url),'utf8'));
 assert.ok(Array.isArray(spots)&&spots.length>0&&spots.length<60,`${spots.length} spots`);
 for(const s of spots){assert.equal(s.length,2);assert.ok(Number.isFinite(s[0])&&Number.isFinite(s[1])&&Math.abs(s[0])<2750&&Math.abs(s[1])<2750);}
 const src=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),mob=readFileSync(new URL('../src/mobility.js',import.meta.url),'utf8');
 assert.match(src,/city\.id==='copenhagen'&&!\/\[\?&\]noshut\\b\/\.test\(location\.search\)\?json\(dataUrl\('shut-lanes\.json'\)\)\.catch\(\(\)=>null\):null/);
 assert.match(src,/world\.shutLanes=\(shutLaneData&&await shutLaneData\)\|\|null;/);
 assert.match(mob,/if\(world\?\.shutLanes\?\.length\)this\.shutLanes=markShutLanes\(this\.roads\.edges,world\.shutLanes\);/);
});
