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
 const slivers=['buildings3d/284.pack:12426','buildings3d/388.pack:3516','buildings3d/501.pack:1248']; // and last the pieces made of thin slabs (scripts/building-slivers.mjs, tests/building-slivers.test.mjs)
 const added=dups.slice(before).filter(k=>!hanging.has(k)&&!slivers.includes(k));assert.deepEqual(added,[...added].sort(),'the added ones after the old list');assert.deepEqual(dups.slice(before+added.length),[...[...hanging].sort(),...slivers],'and the hanging pieces after those, then the thin slabs');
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
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(main,/'rails\.json','annexes\.json'[,\]]/,'fetched ahead with the other era\'s files');
});

test('the numbered buildings of one campus stand in one wall colour',async()=>{
 // Kommunehospitalet's "Bygning 25" and "Bygning 33": the model's colours are drawn per building, so one hospital stood in six bricks
 const {campusPalette}=await import('../src/main-parts.js');
 const part=(name,x,z,w,color,extra={})=>({name,bbox:[x,z,x+w,z+w],color:[...color],roofColor:[.3,.3,.3],...extra}),red=[.6,.3,.2],cream=[.95,.94,.9],grey=[.75,.72,.65];
 const parts=[part('Bygning 1, 2, 4',0,0,200,cream),part('Bygning 25',260,0,40,red),part('Bygning 33',100,250,30,grey),part('Bygning 9',0,-60,20,cream), // one campus: 60 and 50 m between them
  part('Bygning A',900,0,50,red),part('Bygning B',960,0,40,grey), // two only
  part('Rådhuset',230,40,30,red),part('',240,80,10,grey),part('Bygning 7',210,100,30,red,{duplicate:true}),part('Bygning 40',0,600,30,grey)]; // not numbered, unnamed, not drawn, 400 m off
 assert.equal(campusPalette(parts),2,'two repainted: the two that differed from the largest');
 assert.deepEqual(parts.slice(0,4).map(p=>p.color),[cream,cream,cream,cream]);assert.deepEqual(parts.slice(0,4).map(p=>p.roofColor),Array(4).fill([.3,.3,.3]),'roofs stay their own');
 assert.deepEqual(parts.slice(4).map(p=>p.color),[red,grey,red,grey,red,grey],'nothing else changes');assert.equal(campusPalette(parts),0,'and nothing the second time');
 const index=read('buildings3d-index.json'),all=index.tiles.flatMap(t=>t.parts).map(p=>({...p})),n=campusPalette(all);
 assert.ok(n>=10&&n<=24,`${n} parts repainted in today's Copenhagen`);const kh=all.filter(p=>/^Bygning\b/.test(p.name||'')&&Math.hypot((p.bbox[0]+p.bbox[2])/2+422,(p.bbox[1]+p.bbox[3])/2+838)<260);
 assert.equal(kh.length,16);assert.equal(new Set(kh.map(p=>p.color.join())).size,1,'Kommunehospitalet in one colour');
 const src=readFileSync(new URL('../src/main-parts.js',import.meta.url),'utf8');assert.ok(src.indexOf('campusPalette(roofIndex')<src.indexOf("dataUrl('annexes.json')")&&src.indexOf('campusPalette(roofIndex')>0,'before the annexes take their houses\' colours');
});
