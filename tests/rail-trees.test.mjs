import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import zlib from 'node:zlib';
import {onTracks,TRACK_REACH,YARD_REACH} from '../src/copenhagen/rails.js';

test('a point is on a track within reach of its centre line, along the whole of a long segment and round a bend',()=>{
 const on=onTracks({tracks:[{p:[[0,0],[100,0],[100,60]]},{p:[[-40,-40],[-40,-41]]}]});
 for(const [x,z,want] of [[50,0,true],[50,2.4,true],[50,2.6,false],[50,-2.4,true],[3,1,true],[-2,0,true],[-3,0,false],[100,30,true],[102.4,59,true],[103,30,false],[101.5,-1.5,true],[-40,-40.5,true],[-40,-36,false],[400,400,false]])
  assert.equal(on(x,z),want,`${x},${z}`);
 const wide=onTracks({tracks:[{p:[[0,0],[100,0]]}]},YARD_REACH);assert.equal(wide(50,7.9),true);assert.equal(wide(50,8.1),false);assert.equal(wide(107,0),true);
 assert.equal(onTracks(null)(0,0),false);assert.equal(onTracks({tracks:[]})(0,0),false);assert.ok(TRACK_REACH<YARD_REACH);
});

test('Copenhagen: generated trees stand on railway land (so createTrees leaves them out), measured ones do not',()=>{
 const R=new URL('../public/cities/copenhagen/',import.meta.url),rails=JSON.parse(fs.readFileSync(new URL('rails.json',R),'utf8')),trees=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('city.pack',R)))).trees;
 const rail=onTracks(rails),yard=onTracks(rails,YARD_REACH),out=trees.filter(t=>t.fill&&(t.fill===2?yard:rail)(t.p[0],t.p[1]));
 assert.ok(out.length>200&&out.length<400,`left out: ${out.length}`);
 assert.equal(trees.filter(t=>!t.fill&&rail(t.p[0],t.p[1])).length,0,'no register tree stands on the rails: the rule needs no exception for them');
 const kept=trees.filter(t=>!out.includes(t)&&t.fill&&rail(t.p[0],t.p[1]));assert.equal(kept.length,0,'none left on the rails');
 const byBridge=t=>Math.hypot(t.p[0]-1010,t.p[1]+1690)<60;assert.ok(out.filter(byBridge).length>=9,'the yard under Langeliniebroen');
 assert.ok(trees.filter(t=>t.fill===2).length-out.filter(t=>t.fill===2).length>350,'open ground away from the tracks keeps its trees');
});
