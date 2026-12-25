import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildingPieces,planCells,contact,modelOnly,YEARS,CONTACT} from '../scripts/building-pieces.mjs';
import {paintPieces} from '../src/main-parts.js';

// The Black Diamond's middle stood as a cream slab against its black walls (sandbox view at 462,671, 2026-12-25): the model
// holds it as a part of its own (kk-476-687), and a part takes its colours by its id.
// a box seen from above: its roof as two triangles (x, y, z, u, v)
const roof=(v,x0,z0,x1,z1,y=10)=>{for(const [x,z] of [[x0,z0],[x1,z0],[x1,z1],[x0,z0],[x1,z1],[x0,z1]])v.push(x,y,z,0,0);};
function scene(boxes){
 const v=[],parts=[];for(const b of boxes){const start=v.length/5;roof(v,...b.box);parts.push({id:b.id,name:b.name||'',year:b.year,bbox:b.box,height:10,start,count:6,color:b.color,roofColor:b.roof||[.3,.3,.3]});}
 const array=new Float32Array(v);return {index:{tiles:[{file:'t.pack',parts}]},tile:()=>array,parts};
}

test('a model-only part of the same year standing against a named building is a piece of it; one across a yard, one of another year and a named neighbour are not',()=>{
 const black=[.13,.14,.15],cream=[.94,.89,.77],red=[.6,.3,.2];
 const {index,tile,parts}=scene([
  {id:'kk-osm-relation-1',name:'Den Sorte Diamant',year:1999,box:[0,0,40,30],color:black,roof:[.1,.1,.1]},
  {id:'kk-45-10',year:1997,box:[40,5,50,25],color:cream},            // against its east wall, built two years before
  {id:'kk-70-10',year:1999,box:[60,5,80,25],color:cream},            // 10 m off, across a yard
  {id:'kk-20--10',year:1906,box:[10,-20,30,0],color:cream},          // against its north wall: the old library
  {id:'kk-osm-way-2',name:'',year:1999,box:[0,30,40,50],color:red},  // a mapped neighbour of the same year: its own house
  {id:'kk-5-60',year:1999,box:[0,50,3,53],color:cream}]);            // 9 m2: too small to matter
 const r=buildingPieces(index,tile);
 assert.deepEqual(r.list.map(x=>[x.piece,x.of]),[['kk-45-10','Den Sorte Diamant']]);assert.deepEqual(r.paint,{'t.pack:6':'t.pack:0'});
 assert.ok(modelOnly('kk-476-687')&&modelOnly('kk--595--1795')&&!modelOnly('kk-osm-way-1')&&!modelOnly('osm-way-1'));assert.ok(YEARS>=2&&CONTACT>=3);
 const a=planCells(tile(),parts[0]),b=planCells(tile(),parts[1]),c=planCells(tile(),parts[2]);assert.equal(a.size,1200);assert.equal(b.size,200);
 assert.equal(contact(b,a),20,'20 m of wall against it');assert.equal(contact(c,a),0);
 // in the game: wall and roof, and nothing else
 assert.equal(paintPieces(index.tiles,r),1);assert.deepEqual([parts[1].color,parts[1].roofColor],[black,[.1,.1,.1]]);assert.deepEqual(parts[2].color,cream);assert.notEqual(parts[1].color,parts[0].color,'a copy');
 assert.equal(paintPieces(index.tiles,null),0);
 // a second run finds nothing left to paint
 assert.deepEqual(buildingPieces(index,tile).list,[]);
});

test('Copenhagen: the Black Diamond, Rigshospitalet, the Glyptotek, Børsen and Rosenborg are one colour each',{skip:!existsSync('public/cities/copenhagen/pieces.json')},()=>{
 const dir='public/cities/copenhagen/',file=JSON.parse(readFileSync(dir+'pieces.json','utf8')),index=JSON.parse(readFileSync(dir+'buildings3d-index.json','utf8'));
 const at=new Map();for(const t of index.tiles)for(const p of t.parts)at.set(t.file+':'+p.start,p);const pairs=Object.entries(file.paint);
 assert.ok(pairs.length>60&&pairs.length<160,String(pairs.length));
 const owners=new Set();for(const [k,o] of pairs){const p=at.get(k),q=at.get(o);assert.ok(p&&q,k);assert.ok(modelOnly(p.id)&&!p.name&&q.name&&Math.abs(p.year-q.year)<=YEARS,`${p.id} of ${q.name}`);owners.add(q.name);}
 for(const n of ['Den Sorte Diamant','Rigshospitalet','Ny Carlsberg Glyptotek','Børsen','Rosenborg Slot'])assert.ok(owners.has(n),n);
 // the file is what the script makes of the data
 const tiles=new Map(),tile=f=>{if(!tiles.has(f)){let b=readFileSync(dir+f);if(b[0]===31&&b[1]===139)b=gunzipSync(b);tiles.set(f,new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4)));}return tiles.get(f);};
 assert.deepEqual(buildingPieces(index,tile).paint,file.paint);
 const fresh={tiles:index.tiles.map(t=>({...t,parts:t.parts.map(p=>({...p}))}))};assert.equal(paintPieces(fresh.tiles,file),pairs.length);
 const diamond=fresh.tiles.flatMap(t=>t.parts).filter(p=>p.id==='kk-476-687'||p.name==='Den Sorte Diamant');assert.equal(diamond.length,2);assert.deepEqual(diamond[0].color,diamond[1].color);assert.ok(Math.max(...diamond[0].color)<.25);
 const main=readFileSync('src/main.js','utf8'),prep=readFileSync('src/main-parts.js','utf8');assert.match(main,/'cafes\.json','pieces\.json','facades\.json'/);
 assert.ok(prep.indexOf("dataUrl('pieces.json')")>prep.indexOf('campusPalette(roofIndex')&&prep.indexOf("dataUrl('pieces.json')")<prep.indexOf("dataUrl('annexes.json')"),'after the campus colours, before the lean-tos that follow their house');
});
