import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {routeOnWater,CLEAR} from '../scripts/tour-route.mjs';
import {expandCity} from '../src/city-pack.js';
import {inWaterPolygons} from '../src/geo.js';

// A canal tour boat sailed across the quay at 1475,-1150, past a building's roof and over a road (the coverage drive's
// frames, 2026-12-25): the loop's waypoints lay on water, the straight legs between them did not.
const lake=(x,z)=>x>0&&x<400&&z>0&&z<400&&!(x>180&&x<220&&z<300); // a lake with a pier 40 m wide from its north shore
const offLake=(x,z)=>{let d=1e9;for(let a=0;a<16;a++)for(let r=1;r<=12;r++){const px=x+Math.cos(a*Math.PI/8)*r,pz=z+Math.sin(a*Math.PI/8)*r;if(!lake(px,pz)){d=Math.min(d,r);break;}}return d;}; // metres to the land, up to 12
const along=(r,fn)=>{const p=[...r,r[0]];for(let i=0;i+1<p.length;i++){const L=Math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]),n=Math.max(1,Math.ceil(L));for(let k=0;k<=n;k++)fn(p[i][0]+(p[i+1][0]-p[i][0])*k/n,p[i][1]+(p[i+1][1]-p[i][1])*k/n);}};

test('a leg across land is led round it on the water, clear of the shore; the legs on water stay and a second run changes nothing',()=>{
 const loop=[[100,100],[300,100],[300,350],[100,350]],r=routeOnWater(loop,lake,{margin:60});
 assert.equal(r.rerouted,1);assert.equal(r.failed,0);assert.ok(r.before>35&&r.before<45,String(r.before));assert.equal(r.after,0);
 let last=-1;for(const w of loop){const i=r.route.findIndex(p=>p[0]===w[0]&&p[1]===w[1]);assert.ok(i>last,`waypoint ${w} in its place`);last=i;}
 assert.ok(r.route.length>4&&r.route.length<=10,`${r.route.length} points: pulled straight, not a point a cell`);
 assert.ok(r.route.some(p=>p[1]>300+CLEAR-1&&p[0]>150&&p[0]<250),'it rounds the end of the pier');
 let nearest=1e9;along(r.route,(x,z)=>{assert.ok(lake(x,z),`on the water at ${x.toFixed(1)},${z.toFixed(1)}`);nearest=Math.min(nearest,offLake(x,z));});
 assert.ok(nearest>=CLEAR-2.5,`${nearest} m off the land at the least`); // a 2 m raster and a point to 0.1 m
 const again=routeOnWater(r.route,lake,{margin:60});assert.equal(again.rerouted,0);assert.deepEqual(again.route,r.route);
});

test('a short trip into a dead end and straight back is cut; a long way out and back stays',()=>{
 const short=routeOnWater([[100,350],[300,350],[300,310],[302,350],[350,380],[100,380]],lake,{margin:60});
 assert.equal(short.cut,1);assert.ok(!short.route.some(p=>p[0]===300&&p[1]===310),'the 40 m trip is gone');assert.equal(short.after,0);
 const long=routeOnWater([[20,350],[380,350],[380,352],[20,352]],lake,{margin:60}); // out along the south shore and back, 360 m each way
 assert.equal(long.cut,0);assert.equal(long.route.length,4);
});

test('Copenhagen: the tour boats\' loop lies on the water all the way round',()=>{
 const root=new URL('../public/cities/copenhagen/',import.meta.url),water=expandCity(JSON.parse(gunzipSync(readFileSync(new URL('city.pack',root))))).water,wet=(x,z)=>inWaterPolygons(water,x,z);
 const loops=JSON.parse(readFileSync(new URL('boats.json',root),'utf8')).routes;assert.equal(loops.length,1);
 const loop=loops[0];let len=0,dry=0;const p=[...loop,loop[0]];for(let i=0;i+1<p.length;i++)len+=Math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]);
 along(loop,(x,z)=>{if(!wet(x,z))dry++;});assert.equal(dry,0,`${dry} m of the loop off the water`); // 1,497 of 5,593 m before
 assert.ok(len>5000&&len<7000,`${Math.round(len)} m round`);assert.ok(loop.length>=15&&loop.length<=40,String(loop.length)); // 21 points, 5,851 m
 const again=routeOnWater(loop,wet);assert.equal(again.rerouted,0);assert.equal(again.cut,0);assert.deepEqual(again.route,loop); // scripts/tour-route.mjs finds nothing to do
});
