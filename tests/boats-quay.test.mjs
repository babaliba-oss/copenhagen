// Moored boats lie along a quay (scripts/boats.py at_a_quay; cities/<id>/boats.json).
// "there's a lot of boats aligned there" (Daniel, 27 Dec 2026, from a boat off Langelinie): the harbour is several water polygons in
// the pack, and boats were moored along the edges two of them share: straight rows across the open water, one of them 480 m long
// from Langelinie to Refshaleøen.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import zlib from 'node:zlib';
import {expandCity} from '../src/city-pack.js';import {inWaterPolygons} from '../src/geo.js';

for(const [city,least] of [['copenhagen',900],['copenhagen-1760',600]])test(city+': every moored boat has dry ground within 7 m on one side',()=>{
 const root=`public/cities/${city}`,data=expandCity(JSON.parse(zlib.gunzipSync(fs.readFileSync(`${root}/city.pack`)))),boats=JSON.parse(fs.readFileSync(`${root}/boats.json`,'utf8')).boats;
 assert.ok(boats.length>=least,boats.length+' boats');let afloat=0;
 for(const [x,z,yaw] of boats){const ux=Math.sin(yaw),uz=Math.cos(yaw);if(![1,-1].some(s=>[4,5.5,7.5].some(t=>!inWaterPolygons(data.water,x-uz*s*t,z+ux*s*t))))afloat++;}
 assert.ok(afloat<=boats.length*.01,afloat+' boats with open water on both sides');
 if(city==='copenhagen'){ // the row from Langelinie to Refshaleøen
  const a=[1561,-1228],b=[2022,-1077],L=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/L,(b[1]-a[1])/L];
  const on=boats.filter(([x,z])=>{const s=(x-a[0])*u[0]+(z-a[1])*u[1];return s>30&&s<340&&Math.abs((x-a[0])*u[1]-(z-a[1])*u[0])<3;});assert.equal(on.length,0,'no boat out on that line (its last 110 m run along Refshaleøen\'s quay, where six lie as before)');}
 const py=fs.readFileSync('scripts/boats.py','utf8');assert.match(py,/boats = \[b for b in boats if at_a_quay\(b\)\]/,'the script keeps the rule when it is run again');
});
