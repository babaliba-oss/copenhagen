import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import zlib from 'node:zlib';
import {UNPAINTED,unpaintedRoads,trianglesOf,paintRoad,inPolygon} from '../scripts/unpainted-roads.mjs';
import {groundReader} from '../scripts/ground-paint.mjs';
import {ROAD} from '../scripts/street-survey.mjs';

// a model tile: slab paving over x 20..60, z 20..160 (two triangles), nothing else
const paved=()=>{const v=(x,z)=>[x,.045,z,.738,.716,.638],q=[[20,20],[60,20],[60,160],[20,160]];return new Float32Array([...v(...q[0]),...v(...q[1]),...v(...q[2]),...v(...q[0]),...v(...q[2]),...v(...q[3])]);};
const world=()=>{const tiles=new Map([['0_0',paved()]]);return {tiles,get:k=>tiles.get(k)||null,set:(k,a)=>tiles.set(k,a)};};
const street=(id,x0,x1,z0,z1,material='Asfaltti')=>({id,kind:'Ajorata',material,rings:[[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]],bbox:[x0,z0,x1,z1]});
const laneAlong=(x,z0,z1)=>{const o=[];for(let z=z0+1;z<z1;z+=UNPAINTED.step)o.push([x,z]);return o;};

test('an asphalt carriageway with its car lane on paving is found and painted; its pavements stay',()=>{
 const w=world(),poly=street('lindevej',37,43,30,130),lane=laneAlong(41.6,30,130);
 const found=unpaintedRoads([poly],lane,groundReader(w.get).at);assert.equal(found.length,1);assert.equal(found[0].polygon,poly);assert.equal(found[0].paving,100);assert.equal(found[0].lane,100);
 const m2=paintRoad(poly.rings,w.get,w.set);assert.ok(Math.abs(m2-600)<1,`${m2.toFixed(0)} m2 painted of the 600`);
 const at=groundReader(w.get).at;assert.equal(at(40,80)[0],'road');assert.ok(Math.abs(at(40,80)[1]-ROAD[0])<1e-6);assert.equal(at(41.6,31)[0],'road');
 assert.equal(at(30,80)[0],'paving','the pavement beside it');assert.equal(at(50,80)[0],'paving');assert.equal(at(40,25)[0],'paving','beyond its end');
 assert.equal(unpaintedRoads([poly],lane,at).length,0,'a second run finds nothing');assert.equal(paintRoad(poly.rings,w.get,w.set),0,'and paints nothing');
});

test('left alone: setts and pavers, a polygon with no lane in it, a short piece, a pedestrian street, a street that is mostly painted',()=>{
 const w=world(),at=groundReader(w.get).at,lane=laneAlong(41.6,30,130);
 assert.equal(unpaintedRoads([street('setts',37,43,30,130,'Nupukivi')],lane,at).length,0);assert.equal(unpaintedRoads([street('pavers',37,43,30,130,'Betonikivi')],lane,at).length,0);
 assert.equal(unpaintedRoads([street('beside',47,53,30,130)],lane,at).length,0,'the polygon lies 8 m beside the lane');
 assert.equal(unpaintedRoads([street('short',37,43,30,38)],lane,at).length,0,'8 m of lane');
 assert.equal(unpaintedRoads([street('walk',37,43,30,130)],lane,at,{pedestrian:[[41.6,80]]}).length,0);
 paintRoad(street('part',37,43,30,90).rings,w.get,w.set);assert.equal(unpaintedRoads([street('mostly',37,43,30,130)],lane,groundReader(w.get).at).length,0,'40 m of 100 on paving');
});

test('a polygon is painted triangle by triangle, a bend and a hole included',()=>{
 const area=t=>Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2,sum=rings=>trianglesOf(rings).reduce((s,t)=>s+area(t),0);
 const bend=[[30,30],[36,30],[36,90],[56,90],[56,96],[30,96],[30,30]]; // an L, closed with its first point again
 assert.ok(Math.abs(sum([bend])-(6*60+26*6))<1e-6);assert.ok(Math.abs(sum([[[30,30],[50,30],[50,50],[30,50]],[[38,38],[42,38],[42,42],[38,42]]])-(400-16))<1e-6,'the hole is left out');
 const w=world();paintRoad([bend],w.get,w.set);const at=groundReader(w.get).at;assert.equal(at(33,60)[0],'road');assert.equal(at(50,93)[0],'road');assert.equal(at(45,60)[0],'paving','inside the bend');
 assert.ok(inPolygon(33,60,[bend])&&!inPolygon(45,60,[bend]));
});

test('Copenhagen: no asphalt carriageway is left with its car lane on paving; Lindevej is asphalt between its pavements',async()=>{
 const root='public/cities/copenhagen',gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
 const {expandCity}=await import('../src/city-pack.js'),{expandMobility}=await import('../src/mobility-pack.js'),{prepareGraph,routePoint}=await import('../src/mobility.js');
 const polygons=expandCity(JSON.parse(gz(`${root}/city.pack`))).roads.filter(r=>/Ajorata/.test(r.kind||'')&&r.rings?.[0]?.length>2&&r.bbox);
 const lanes=[];for(const e of prepareGraph(expandMobility(JSON.parse(fs.readFileSync(`${root}/mobility.json`,'utf8'))).roads).edges){if(e.crossing)continue;for(const off of new Set([e.lane,...(e.laneOffsets||[])]))for(let s=1;s<e.length;s+=UNPAINTED.step){const p=routePoint(e,s,off);lanes.push([p.x,p.z]);}}
 const cache=new Map(),load=k=>{if(!cache.has(k)){const f=`${root}/surfaces/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);},at=groundReader(load).at;
 const pedestrian=JSON.parse(fs.readFileSync(`${root}/pedestrian-streets.json`,'utf8')).spots;
 const left=unpaintedRoads(polygons,lanes,at,{pedestrian});assert.deepEqual(left.map(o=>o.polygon.id+' '+(o.polygon.name||'')),[],'run node scripts/unpainted-roads.mjs copenhagen --write (before kerb-pads and kerb-level)');
 // Lindevej, where the robot drove on paving: the lane is on asphalt now, and there is paving to both sides of the 6.4 m carriageway
 const lv=polygons.find(r=>r.id==='osm-way-783671657');assert.ok(lv,'the pack has Lindevej');const on=lanes.filter(p=>inPolygon(p[0],p[1],lv.rings));assert.ok(on.length>80);assert.ok(on.every(p=>at(p[0],p[1])?.[0]==='road'),'every lane point in it is on carriageway');
 const across=[];for(let d=-9;d<=9;d+=.5)across.push(at(-2040+d*.927,276+d*.376)?.[0]);const first=across.indexOf('road'),last=across.lastIndexOf('road');assert.ok(first>0&&across[first-1]==='paving'&&across[last+1]==='paving',across.join(' '));assert.ok((last-first+1)*.5>5&&(last-first+1)*.5<8,`${(last-first+1)*.5} m of carriageway across`);
 for(const [name,min] of [['Bülowsvej',300],['Allégade',150],['Henrik Steffens Vej',150]]){const ps=polygons.filter(r=>r.name===name),pts=lanes.filter(p=>ps.some(r=>inPolygon(p[0],p[1],r.rings))),road=pts.filter(p=>at(p[0],p[1])?.[0]==='road').length*UNPAINTED.step;assert.ok(road>=min,`${name}: ${road} m of car lane on carriageway`);}
});
