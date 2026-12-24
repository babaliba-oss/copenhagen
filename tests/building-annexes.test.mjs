import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

// Daniel, 2026-12-23, of three small pieces on Øster Søgade: "we have to work on the buildings again, some are weird or
// dont make sense. Like that one glued to a house". The city model gives every part its own brick, so a shed or a stair
// tower standing against a house was a box of another colour glued to it; and 542 low boxes had no collision at all (the
// car drove through them). scripts/building-annexes.py: a small piece takes the colours of the house it stands against
// (annexes.json), and the low model-only boxes nothing can bump into are not drawn (duplicates.json).
const dir=new URL('../public/cities/copenhagen/',import.meta.url),read=f=>JSON.parse(readFileSync(new URL(f,dir)));
const index=read('buildings3d-index.json'),ax=read('annexes.json'),dups=read('duplicates.json');
const byKey=new Map();for(const t of index.tiles)for(const p of t.parts)byKey.set(t.file+':'+p.start,p);
const keyOf=id=>[...byKey].find(([,p])=>p.id===id)?.[0],area=p=>(p.bbox[2]-p.bbox[0])*(p.bbox[3]-p.bbox[1]);

test('a small piece built onto a house is listed with the house whose colours it takes',()=>{
 const pairs=Object.entries(ax.paint);assert.ok(pairs.length>900&&pairs.length<2200,`${pairs.length} pieces`);
 let differ=0;for(const [k,o] of pairs){const p=byKey.get(k),q=byKey.get(o);assert.ok(p&&q,`${k} and ${o} are parts of the model`);assert.ok(q.color,'the house has a colour to give');
  assert.ok(!p.name&&!p.texture,'named and photographed parts keep their own');assert.ok(!dups.includes(k),'a piece that is not drawn needs no colour');
  if(JSON.stringify(p.color)!==JSON.stringify(q.color)||JSON.stringify(p.roofColor)!==JSON.stringify(q.roofColor))differ++;}
 assert.equal(differ,pairs.length,'only pieces in other colours than their house are listed');
 const src=readFileSync(new URL('../scripts/building-annexes.py',import.meta.url),'utf8');
 assert.match(src,/SMALL, LOW, LOW_AREA, TOUCH, OWNER, HIDE = 80\.0, 3\.5, 200\.0, \.4, 3\.0, 40\.0/,'under 80 m2 (or 200 m2 under 3.5 m), within 0.4 m of a house three times its plan');
});

test('the low boxes with no collision are not drawn, and the list the game had is kept as it was',()=>{
 const before=190;assert.ok(dups.length>before+400&&dups.length<before+800,`${dups.length} parts not drawn`);
 assert.equal(new Set(dups).size,dups.length,'each once');
 const hanging=new Set(['buildings3d/205.pack:474','buildings3d/320.pack:129','buildings3d/684.pack:0','buildings3d/85.pack:3183']); // after them: the loose pieces in the air (scripts/building-floaters.mjs, tests/building-floaters.test.mjs)
 const added=dups.slice(before).filter(k=>!hanging.has(k));assert.deepEqual(added,[...added].sort(),'the added ones after the old list');assert.deepEqual(dups.slice(before+added.length),[...hanging].sort(),'and the hanging pieces after those');
 const box=keyOf('kk--141--1328');assert.ok(box&&dups.includes(box),'the red box on the end house of the Potato Rows, by Øster Søgade');
 const feet=new Set(read('kk-footprints.json').map(f=>f.id)),city=JSON.parse(gunzipSync(readFileSync(new URL('city.pack',dir))));
 for(const b of city.buildings)if(String(b.id).startsWith('model-'))feet.add(String(b.id).replace(/^model-(.*)-\d+$/,'$1'));
 for(const k of added){const p=byKey.get(k);assert.ok(p,`${k} is a part`);assert.match(p.id,/^kk--?\d+--?\d+$/,'model-only');assert.ok(p.height<3.5,`${p.id} is ${p.height} m`);assert.ok(!feet.has(p.id),`${p.id} has no collision footprint`);assert.ok(!p.name);}
});

test('the game paints the pieces at boot',()=>{
 const src=readFileSync(new URL('../src/main-parts.js',import.meta.url),'utf8');
 assert.match(src,/if\(city\.id==='copenhagen'\)\{const ax=await json\(dataUrl\('annexes\.json'\)\)\.catch\(\(\)=>null\)/,'today\'s map only, and a missing file changes nothing');
 assert.match(src,/const from=new Map\(\);for\(const \[k,o\] of Object\.entries\(ax\.paint\)\)\{const q=at\.get\(o\);if\(q\?\.color\)from\.set\(k,\[q\.color,q\.roofColor\]\);\}/,'the houses\' colours are read before any piece is painted');
 assert.match(src,/if\(!p\|\|p\.duplicate\)continue;p\.color=c;if\(r\)p\.roofColor=r;/);
 assert.ok(src.indexOf("dataUrl('annexes.json')")>src.indexOf("dataUrl('duplicates.json')"),'after the parts that are not drawn are marked');
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(main,/'rails\.json','annexes\.json'\]/,'fetched ahead with the other era\'s files');
});
