import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {BAND,bandLane,isRed,groundReader,onRed,offRoad,acrossBand,redBandLanes} from '../scripts/red-band-lanes.mjs';
import {kind} from '../scripts/ground-paint.mjs';
import {expandMobility} from '../src/mobility-pack.js';
import {prepareGraph,routePoint} from '../src/mobility.js';

// A band of red surfacing down the middle of a carriageway (the city's marking register): the coverage drive went 350 m
// up Amager Fælledvej with the car's left wheels on it, or all of the car (the helper on ship 224): the lane graph's
// line, from OpenStreetMap, lies a metre to one side of the band there.
test('a lane beside a red middle band takes the middle of its own side',()=>{
 // the band ends 1.5 m right of the line, the carriageway 5.25 m: a 3.75 m lane, the car in its middle
 assert.equal(bandLane(1.5,5.25),3.375);
 // the way back sees the band on its left too: it ends 0.5 m left of its line, its carriageway 3.4 m right
 assert.equal(bandLane(-.5,3.4),1.375);
 // a wide side (two lanes, a bay): the lane next to the band, half a lane's width from it
 assert.equal(bandLane(-.4,8.6),+(-.4+BAND.lane/2).toFixed(3));
 // a narrow side: its middle
 assert.equal(bandLane(1,3.5),2.25);assert.ok(2.25-BAND.half>1&&2.25+BAND.half<3.5,'and a car fits there');
 // no room for a car between the band and the kerb: left alone
 assert.equal(bandLane(1.4,1.6),null);
 assert.ok(isRed(.32,.07,.05));assert.ok(!isRed(.73,.71,.62),'a white line is not the band');assert.ok(!isRed(.28,.34,.31),'nor is asphalt');
});

test('the lanes that lay on a band are moved, and the way back with them',()=>{
 // a street along x, the band 0.5 to 1.5 m south of its line (right of the eastbound lane), carriageway 5.25 m south and 3.4 m north
 const E=(from,to,x0,x1)=>({from,to,points:[[x0,0],[x1,0]],length:Math.abs(x1-x0),lane:2.125,crossing:false}),edges=prepareGraph({nodes:[[0,0],[60,0],[120,0]],edges:[E(0,1,0,60),E(1,0,60,0),E(1,2,60,120),E(2,1,120,60)]}).edges;
 const at=(x,z)=>({red:x<60&&z>=.5&&z<=1.5,road:z>-3.4&&z<5.25});
 assert.equal(onRed(edges[0],at,routePoint),30*BAND.step,'the eastbound car has its left side on the red all along');assert.equal(onRed(edges[1],at,routePoint),0);
 const {moves,skipped}=redBandLanes(edges,at,routePoint);assert.equal(skipped.length,0);
 assert.deepEqual(moves.map(m=>[m.i,m.lane]),[[0,3.375],[1,1.375]],'both ways of the stretch with the band; the stretch without one stays');
 assert.equal(onRed(edges[0],at,routePoint,3.375),0);
 const x=acrossBand(edges[0],at,routePoint);assert.ok(Math.abs(x.a-.5)<.13&&Math.abs(x.b-1.5)<.13&&Math.abs(x.c-5.25)<.26&&Math.abs(x.l+3.4)<.26,JSON.stringify(x));
});

test('Copenhagen: no car lane lies on a red middle band where a car fits beside it',{skip:!existsSync(new URL('../public/cities/copenhagen/surfaces/4_4.bin.pack',import.meta.url))},()=>{
 const root=new URL('../public/cities/copenhagen/',import.meta.url),load=k=>{const f=new URL(`surfaces/${k}.bin.pack`,root);if(!existsSync(f))return null;const b=gunzipSync(readFileSync(f));return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
 const edges=prepareGraph(expandMobility(JSON.parse(readFileSync(new URL('mobility.json',root),'utf8'))).roads).edges,at=groundReader(load,kind);
 // Amager Fælledvej between Sundholmsvej and Amagerbrogade, and its two ways
 const here=edges.filter(e=>!e.crossing&&e.length>40&&e.points.every(p=>p[0]>1100&&p[0]<1260&&p[1]>1330&&p[1]<1900));assert.ok(here.length>=6,'the street is in the graph');
 let banded=0;for(const e of here){const x=acrossBand(e,at,routePoint);if(!x||x.samples<10)continue;banded++;const red=onRed(e,at,routePoint),off=offRoad(e,at,routePoint);
  assert.ok(red<=12,`${e.from}>${e.to}: ${red} m of its lane on the red`);assert.ok(off<=offRoad(e,at,routePoint,2.125),`${e.from}>${e.to}: ${off} m of its lane with the car over the carriageway's edge, more than where the lane lay`);}
 assert.ok(banded>=4,'the band is in the ground there: '+banded);
});
