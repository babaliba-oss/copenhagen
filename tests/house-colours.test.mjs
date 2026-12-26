// Houses in the wall colour they were seen in (house-colours.json, src/main-parts.js seenColours).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {seenColours} from '../src/main-parts.js';
import {estimatedFacade} from '../src/facade-data.js';
const root='public/cities/copenhagen';

test('a part named in the file takes the wall colour seen; the rest, a doubled copy and a bad colour stay',()=>{
 const parts=[{id:'a',color:[1,1,1],roofColor:[.5,.5,.5]},{id:'b',color:[.2,.2,.2]},{id:'c',color:[.3,.3,.3],duplicate:true},{id:'d',color:[.4,.4,.4]}];
 const n=seenColours(parts,{houses:{a:{wall:'#ff8000'},c:{wall:'#000000'},d:{wall:'red'},e:{wall:'#ffffff'}}});
 assert.equal(n,1);assert.deepEqual(parts[0].color,[1,.502,0]);assert.deepEqual(parts[0].roofColor,[.5,.5,.5]);assert.deepEqual(parts[1].color,[.2,.2,.2]);assert.deepEqual(parts[2].color,[.3,.3,.3]);assert.deepEqual(parts[3].color,[.4,.4,.4]);
 assert.equal(seenColours([{id:'a',color:[0,0,0]}],{houses:{a:{wall:'#102030',roof:'#405060'}}}),1);assert.equal(seenColours(parts,null),0);assert.equal(seenColours(null,{houses:{}}),0);
});

test('Copenhagen: every house in the file is a part of the model, says what was seen and where, and the game loads the file',()=>{
 const file=JSON.parse(fs.readFileSync(`${root}/house-colours.json`,'utf8')),index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),parts=index.tiles.flatMap(t=>t.parts),ids=new Set(parts.map(p=>p.id));
 const H=Object.entries(file.houses);assert.ok(H.length>=5);
 for(const [id,h] of H){assert.ok(ids.has(id),id+' is a part');assert.match(h.wall,/^#[0-9a-f]{6}$/);assert.ok(h.what?.length>10&&/street view|photograph|Daniel/.test(h.seen||''),id+' says what was seen and where');}
 const copy=parts.map(p=>({...p})),n=seenColours(copy,file);assert.equal(n,H.length);
 const red=copy.find(p=>p.id==='kk-osm-way-47119796').color;assert.ok(red[0]>red[1]+.2&&red[0]>red[2]+.2,'Nørre Voldgade 92 is red brick');
 const grey=copy.find(p=>p.id==='kk-osm-way-1272169176').color;assert.ok(Math.max(...grey)-Math.min(...grey)<.05,'the office house beside it is grey');
 const main=fs.readFileSync('src/main.js','utf8'),mp=fs.readFileSync('src/main-parts.js','utf8');
 assert.match(main,/'kerb-edges\.json','house-colours\.json','fences\.json','model-sunk\.json'\]\)\];/,'fetched with the city, at the end of the list');
 assert.ok(mp.indexOf("seenColours(roofIndex.tiles.flatMap(t=>t.parts),await json(dataUrl('house-colours.json'))")<mp.indexOf('campusPalette(roofIndex.tiles.flatMap'),'before the steps that copy a house\'s colour');
});

// The gardener's house at the Botanical Garden's Farimagsgade gate stood with shop windows on its ground floor (seen in the check picture of the
// gate, 26 Dec 2026): the fronts are guessed, and two houses of three storeys in three get shops.
test('a house seen to have no shop keeps windows on its ground floor',()=>{
 const file=JSON.parse(fs.readFileSync(`${root}/house-colours.json`,'utf8')),index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8'));
 const id='kk-osm-way-264570195',part={...index.tiles.flatMap(t=>t.parts).find(p=>p.id===id)};assert.equal(file.houses[id].ground,'windows');
 if(!part.color)part.color=[.5,.3,.3];assert.match(estimatedFacade(part).ground.type,/shops|glass/,'the guess for this house is a shop front');
 assert.equal(seenColours([part],file),1);assert.equal(part.noShops,true);assert.equal(estimatedFacade(part).ground.type,'solid','with what was seen: a wall with windows');
 const plain={id:'x',color:[.5,.5,.5]};assert.equal(seenColours([plain],{houses:{x:{ground:'windows'}}}),1,'the ground floor alone counts');assert.equal(plain.noShops,true);
 const other={id:'y',color:[.5,.5,.5]};seenColours([other],{houses:{y:{wall:'#102030'}}});assert.equal(other.noShops,undefined);
 const main=fs.readFileSync('src/main.js','utf8'),a=main.indexOf('await prepareParts('),b=main.indexOf('estimateFacades(roofIndex');assert.ok(a>0&&b>a,'the colours and what was seen are set before the fronts are guessed');
});
