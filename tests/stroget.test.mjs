// "I think stroget also needs to be represented fairly, with accurate shops" (Daniel, 28 Dec 2026); "continue with the areas
// to make them more nice ... work from maps" (29 Dec). docs/places/frederiksberggade.md: the walking street is grey granite
// slabs in rows across the street; the game had the pale concrete slabs of every pavement.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {settPaving,paveKey,PAVE_KEY,SETT_KEY,COBBLE_KEY} from '../src/surface-tiles.js';
import {STROGET,strogetSquares} from '../src/copenhagen/stroget.js';
import {SHOPS} from '../scripts/shops.mjs';
import {pointInPolygon} from '../src/geo.js';
import {expandCity} from '../src/city-pack.js';

const ROOT='public/cities/copenhagen/';let packed=null;const pack=()=>packed||=expandCity(JSON.parse(zlib.gunzipSync(fs.readFileSync(ROOT+'city.pack'))));

test('a walking street\'s key carries the way the street runs, and the shader can read it back',()=>{
 for(const [ux,uz] of [[.78,-.626],[1,0],[0,1],[-.6,.8],[3,4]]){const k=paveKey(ux,uz),l=Math.hypot(ux,uz),dx=k[0]-PAVE_KEY.at,dz=k[1]-PAVE_KEY.at,len=Math.hypot(dx,dz);
  assert.ok(Math.abs(len-PAVE_KEY.swing)<1e-12);assert.ok(Math.abs(dx/len-ux/l)<1e-9&&Math.abs(dz/len-uz/l)<1e-9,'the way, read back from red and green');assert.equal(k[2],PAVE_KEY.blue);
  assert.ok(len>.004&&len<.008,'inside the shader\'s band');for(const other of [SETT_KEY,COBBLE_KEY,[.5,.495,.48],[.738,.716,.638],[.63,.62,.59],[.262,.268,.275],[.352,.262,.156],[.578,.479,.376]])assert.ok(Math.max(...other.map((v,i)=>Math.abs(v-k[i])))>.03,'no other paving colour or key is near it');}
 const src=fs.readFileSync('src/main-ground.js','utf8');
 assert.match(src,/vec2 wkey=diffuseColor\.rg-vec2\(0\.44\);float wlen=length\(wkey\);bool walkGranite=abs\(diffuseColor\.b-0\.43\)<0\.004&&wlen>0\.004&&wlen<0\.008;/);
 assert.match(src,/if\(walkGranite\)\{vec2 wd=wkey\/wlen,wu=vec2\(dot\(vGround\.xz,wd\),vGround\.x\*-wd\.y\+vGround\.z\*wd\.x\)/,'along the street and across it');
 assert.ok(src.indexOf('if(walkGranite){')>src.indexOf('if(plazaStone){'),'in the pavement\'s branch, after the slabs\' own drawing');
 assert.deepEqual(PAVE_KEY,{at:.44,swing:.006,blue:.43});
});

test('Frederiksberggade: the street\'s own paving in the pack becomes squares in the street\'s key, and the real tiles take it',()=>{
 const d=pack(),sq=strogetSquares(d.pavement);assert.equal(STROGET.length,1);assert.equal(STROGET[0].name,'Frederiksberggade');
 assert.equal(sq.length,5,'the walking area and four strips of pavement of that name');const key=paveKey(...STROGET[0].along);for(const s of sq){assert.deepEqual(s.key,key);assert.equal(s.name,'Strøget: Frederiksberggade');assert.ok(s.ring.length>=3);assert.ok(s.bbox[0]>=-430&&s.bbox[2]<=-190&&s.bbox[1]>=210&&s.bbox[3]<=406,'between the City Hall Square and Gammeltorv');}
 // the way the street runs: from the square's end of its walking area to the other
 {const big=sq.reduce((a,b)=>(b.bbox[2]-b.bbox[0])>(a.bbox[2]-a.bbox[0])?b:a),dx=big.bbox[2]-big.bbox[0],dz=big.bbox[1]-big.bbox[3],l=Math.hypot(dx,dz),[ux,uz]=STROGET[0].along;assert.ok(Math.abs(dx/l*ux+dz/l*uz)>.99,'along the walking area\'s own length');}
 assert.deepEqual(strogetSquares(null),[]);assert.deepEqual(strogetSquares([{name:'Nygade',rings:[[[0,0],[1,0],[1,1]]]}]),[]);
 let n=0,m2=0;for(const t of ['-2_0','-2_1','-1_0','-1_1']){const f=`${ROOT}surfaces/${t}.bin.pack`;if(!fs.existsSync(f))continue;let b=fs.readFileSync(f);if(b[0]===31&&b[1]===139)b=zlib.gunzipSync(b);const a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)),was=Float32Array.from(a);n+=settPaving(a,sq);
  for(let i=0;i+17<a.length;i+=18){const on=Math.abs(a[i+3]-key[0])<1e-6&&Math.abs(a[i+4]-key[1])<1e-6&&Math.abs(a[i+5]-key[2])<1e-6;if(on){m2+=Math.abs((a[i+6]-a[i])*(a[i+14]-a[i+2])-(a[i+12]-a[i])*(a[i+8]-a[i+2]))/2;assert.ok(was[i+1]>.04&&was[i+1]<.06,'it was paving');assert.ok(sq.some(s=>pointInPolygon((a[i]+a[i+6]+a[i+12])/3,(a[i+2]+a[i+8]+a[i+14])/3,[s.ring])));}
   else for(const o of [3,4,5])assert.equal(a[i+o],was[i+o],'nothing else changes colour');}}
 assert.ok(n>=80,'triangles: '+n);assert.ok(m2>2200&&m2<2800,`the street's floor, about 2,450 m2 (${m2.toFixed(0)})`);
 const main=fs.readFileSync('src/main.js','utf8');assert.match(main,/setSettSquares\(city\.id==='copenhagen'\?\[\.\.\.SETT_SQUARES,\.\.\.NYHAVN_SQUARES,\.\.\.strogetSquares\(data\.pavement\)\]:null\);/);
});

test('Frederiksberggade: eight shops under made-up names on their houses, nine houses in the colours seen',()=>{
 const mine=SHOPS.filter(s=>s.place==='Frederiksberggade'),file=JSON.parse(fs.readFileSync(ROOT+'shops.json','utf8')).shops,hc=JSON.parse(fs.readFileSync(ROOT+'house-colours.json','utf8')).houses,d=pack(),byId=new Map(d.buildings.map(b=>[b.id,b]));
 assert.equal(mine.length,8);for(const s of mine){assert.ok(s.real&&s.seen&&/20(18|24|25)/.test(s.seen),s.name+': what is there and when it was seen');assert.ok(byId.has(s.house),s.name+': its house');const f=file.find(q=>q.name===s.name&&Math.hypot(q.a[0]-s.from[0],q.a[1]-s.from[1])<8);assert.ok(f,s.name+' is in shops.json at its house');
  const len=Math.hypot(f.b[0]-f.a[0],f.b[1]-f.a[1]);assert.ok(len>=3.5,s.name+': a front of '+len.toFixed(1)+' m');assert.ok(f.a[0]>-425&&f.b[0]<-280&&f.a[1]<395&&f.b[1]>285,'on the street');}
 const names=mine.map(s=>s.name);assert.equal(new Set(names).size,8);const elsewhere=SHOPS.filter(s=>s.place!=='Frederiksberggade').map(s=>s.name);
 for(const s of mine)if(!s.branch)assert.ok(!elsewhere.includes(s.name),s.name+' is no other shop\'s name');assert.ok(mine.find(s=>s.name==='KVIKKØB').branch,'the convenience chain keeps its made-up name');
 const seen=['kk-osm-relation-1795948','kk-osm-way-133129788','kk-osm-way-133150585','kk-osm-way-1013392339','kk-osm-relation-1795946','kk-osm-way-133141911','kk-osm-way-133141893','kk-osm-relation-1795943','kk-osm-way-133138378'];
 const idx=new Set(JSON.parse(fs.readFileSync(ROOT+'buildings3d-index.json','utf8')).tiles.flatMap(t=>t.parts).map(p=>p.id));
 for(const id of seen){const h=hc[id];assert.ok(h&&/^#[0-9a-f]{6}$/.test(h.wall)&&/Strøget/.test(h.what)&&h.seen,id);assert.ok(idx.has(id),id+' is a part of the model');const b=byId.get(id.slice(3));assert.ok(b,'and a footprint');
  const [cx,cz]=b.rings[0].reduce((s,p)=>[s[0]+p[0]/b.rings[0].length,s[1]+p[1]/b.rings[0].length],[0,0]),t=(cx+422)*.7802+(cz-396)*-.6256,o=Math.abs((cx+422)*-.6256+(cz-396)*-.7802);assert.ok(t>-5&&t<200&&o<45,id+' stands along the street ('+t.toFixed(0)+' m along, '+o.toFixed(0)+' m off)');}
});
