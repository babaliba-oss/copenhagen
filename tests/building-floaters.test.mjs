import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

// Loose pieces of the municipal model hung in the air: a roof triangle 16 m up inside a block, a box 4 m over the
// railway cutting south of the Central Station (found by gtc-tools/floaters.mjs, 2026-12-23; "floating building" was one
// of Daniel's thirteen that evening). scripts/building-floaters.mjs takes them out of what is drawn and out of the
// collision footprints.
const dir=new URL('../public/cities/copenhagen/',import.meta.url),json=f=>JSON.parse(readFileSync(new URL(f,dir),'utf8'));
test('no small piece of the model hangs in the air',()=>{
 const out=execFileSync('node',['scripts/building-floaters.mjs','copenhagen'],{cwd:new URL('..',import.meta.url),encoding:'utf8'});
 const m=out.match(/small pieces in the air: (\d+) to hide, (\d+) hidden already, (\d+) mapped buildings left as built; collision footprints to drop: (\d+); painted pieces to unlist: (\d+)/);
 assert.ok(m,out);assert.equal(+m[1],0,'a piece hangs in the air and is drawn: node scripts/building-floaters.mjs copenhagen --write');assert.equal(+m[4],0,'a hidden piece still has its collision footprint');assert.equal(+m[5],0,'a hidden piece is still listed for its house\'s colours');
 assert.ok(+m[2]>=4,'the four found on 2026-12-24 are among the hidden');assert.ok(+m[3]<=4,`${m[3]} mapped buildings hang (two when written: a footbridge between houses and a canopy, both outside the playable circle)`);
 const hidden=new Set(json('duplicates.json')),prints=new Set(json('kk-footprints.json').map(f=>f.id));
 for(const [key,id] of [['buildings3d/205.pack:474','kk--1378--588'],['buildings3d/320.pack:129','kk--511-1058'],['buildings3d/684.pack:0','kk-2517--2063'],['buildings3d/85.pack:3183','kk--2154--2201']]){
  assert.ok(hidden.has(key),`${id} is not drawn`);assert.ok(!prints.has(id),`${id} left no wall of air`);}
});
