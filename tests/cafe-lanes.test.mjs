import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';
import {clearOfLanes,CAFE_LANE} from '../src/copenhagen/cafes.js';
import {LaneIndex} from '../src/tree-trunks.js';
import {expandMobility} from '../src/mobility-pack.js';
import {prepareGraph} from '../src/mobility.js';

test('a café table in a lane\'s path is not set out; the others are',()=>{
 const lanes=new LaneIndex([{points:[[0,0],[0,100]],lane:1.6}]),d=(x,z)=>lanes.distance(x,z),line=lanes.distance(0,50); // the lane line lies 1.6 m to one side of the street's middle
 const side=Math.abs(lanes.distance(1.6,50))<.01?1:-1,at=off=>[side*1.6+side*off,50,0,0];
 const kept=clearOfLanes([at(1.5),at(CAFE_LANE-.05),at(CAFE_LANE+.05),at(6)],d);assert.equal(kept.length,2);assert.ok(kept.every(t=>d(t[0],t[1])>=CAFE_LANE));
 assert.equal(clearOfLanes([at(1.5)],null).length,1,'no lanes known: as given');assert.deepEqual(clearOfLanes(undefined,d),[]);assert.ok(line>0);
 assert.ok(CAFE_LANE>=.9*Math.SQRT2+.98,'the table\'s corner and a car\'s side do not meet');
});

test('Copenhagen: one table of Nyhavn\'s row stood in Toldbodgade\'s southbound lane; the rest of the row stays',()=>{
 const R=new URL('../public/cities/copenhagen/',import.meta.url),tables=JSON.parse(fs.readFileSync(new URL('cafes.json',R),'utf8')).tables;
 const roads=prepareGraph(expandMobility(JSON.parse(fs.readFileSync(new URL('mobility.json',R),'utf8'))).roads),lanes=new LaneIndex(roads.edges.filter(e=>!e.crossing));
 const kept=clearOfLanes(tables,(x,z)=>lanes.distance(x,z)),gone=tables.filter(t=>!kept.includes(t));
 assert.equal(gone.length,1,`left out: ${JSON.stringify(gone)}`);assert.ok(Math.hypot(gone[0][0]-975.5,gone[0][1]-4.9)<1,'the corner of Toldbodgade');
 assert.equal(kept.length,tables.length-1);
});
