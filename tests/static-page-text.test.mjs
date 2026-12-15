// Helsinki's scenery modules stay out of the main bundle; Helsinki puts its own page text back when it loads (src/helsinki-scenery.js).
import {mainSource} from './helpers/main-source.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const html=read('../index.html'),main=mainSource,scenery=read('../src/helsinki-scenery.js');
const city=JSON.parse(read('../public/cities/index.json')).cities.find(c=>c.id==='copenhagen');
test('Helsinki\'s own scenery modules load with Helsinki only, and it restores its page text',()=>{
 const mods=[...scenery.matchAll(/from '\.\/([\w-]+)\.js'/g)].map(m=>m[1]);assert.ok(mods.length>=20);
 for(const m of mods)assert.ok(!main.includes(`from './${m}.js'`),`${m} is imported by main.js again: it would ship to every city`);
 assert.match(main,/await import\('\.\/helsinki-scenery\.js'\);helsinkiPage\(\);/);
 assert.match(scenery,/set\('#pause-title','Helsinki can wait\.'\)/);assert.match(scenery,/set\('#sources-dialog \.attribution','Geometry, photographic textures and maps © City of Helsinki/);});
