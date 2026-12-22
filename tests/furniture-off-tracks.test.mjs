import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {drawnGround} from '../scripts/drawn-ground.mjs';

// Posts, lamps, signals and signs used to stand in the cycle tracks (3,200 items after the tracks were redrawn on 16 Dec
// 2026), and the cyclists ride there since 21 Dec. scripts/furniture-off-tracks.mjs moves them to clear ground beside.
test('street furniture does not stand in the drawn cycle tracks',()=>{
 const dir=new URL('../public/cities/copenhagen',import.meta.url).pathname,items=JSON.parse(readFileSync(dir+'/furniture.json','utf8')).items,ground=drawnGround(dir);
 const by={};let n=0;for(const it of items){if(it.k==='wire-lamp'||it.k==='shelter'||it.k==='cone')continue;n++;if(ground(it.x,it.z)==='track')by[it.k]=(by[it.k]||0)+1;}
 const left=Object.values(by).reduce((a,b)=>a+b,0);
 assert.ok(n>50000,`${n} items looked at`);assert.ok(left<400,`${left} left in a track (no clear ground within 3 m): ${JSON.stringify(by)}; 3,217 before`);
 assert.ok((by.sign||0)<60,`road signs in a track: ${by.sign||0} (501 before)`);
});
test('the ground lookup tells a carriageway, a cycle track, paving and nothing apart',()=>{
 const ground=drawnGround(new URL('../public/cities/copenhagen',import.meta.url).pathname);
 assert.equal(ground(1e6,1e6),'none');const seen=new Set();
 for(let i=0;i<3000&&seen.size<4;i++)seen.add(ground(-1500+(i*37)%3000+.3,-1500+(i*91)%3000+.7));
 for(const k of ['road','track','paving'])assert.ok(seen.has(k),`${k} found in the centre: ${[...seen]}`);
});
