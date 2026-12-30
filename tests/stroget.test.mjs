// "I think stroget also needs to be represented fairly, with accurate shops" (Daniel, 28 Dec 2026); "continue with the areas
// to make them more nice ... work from maps" (29 Dec). docs/places/frederiksberggade.md: the walking street is grey granite
// slabs in rows across the street; the game had the pale concrete slabs of every pavement.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {settPaving,paveKey,PAVE_KEY,SETT_KEY,COBBLE_KEY} from '../src/surface-tiles.js';
import {STROGET,SETT_PLACES,strogetSquares} from '../src/copenhagen/stroget.js';
import {CARITAS,caritasRing,createGammeltorv,gammeltorvFurniture} from '../src/copenhagen/gammeltorv.js';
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
 const d=pack(),sq=strogetSquares(d.pavement,[STROGET[0]],[]);assert.equal(STROGET[0].name,'Frederiksberggade');
 assert.equal(sq.length,5,'the walking area and four strips of pavement of that name');const key=paveKey(...STROGET[0].along);for(const s of sq){assert.deepEqual(s.key,key);assert.equal(s.name,'Strøget: Frederiksberggade');assert.ok(s.ring.length>=3);assert.ok(s.bbox[0]>=-430&&s.bbox[2]<=-190&&s.bbox[1]>=210&&s.bbox[3]<=406,'between the City Hall Square and Gammeltorv');}
 // the way the street runs: from the square's end of its walking area to the other
 {const big=sq.reduce((a,b)=>(b.bbox[2]-b.bbox[0])>(a.bbox[2]-a.bbox[0])?b:a),dx=big.bbox[2]-big.bbox[0],dz=big.bbox[1]-big.bbox[3],l=Math.hypot(dx,dz),[ux,uz]=STROGET[0].along;assert.ok(Math.abs(dx/l*ux+dz/l*uz)>.99,'along the walking area\'s own length');}
 assert.deepEqual(strogetSquares(null),[]);assert.deepEqual(strogetSquares([{name:'Nygade',rings:[[[0,0],[1,0],[1,1]]]}],[STROGET[0]],[]),[]);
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

// Round 85: the two squares Strøget crosses, Nygade and Vimmelskaftet's west end (docs/places/gammeltorv-nytorv.md).
test('Gammeltorv and Nytorv are setts, Nygade and Vimmelskaftet granite slabs along their own ways',()=>{
 const d=pack(),all=strogetSquares(d.pavement),by=n=>all.filter(s=>s.name==='Strøget: '+n);
 assert.deepEqual(STROGET.map(s=>s.name),['Frederiksberggade','Nygade','Vimmelskaftet']);assert.deepEqual(SETT_PLACES,['Gammeltorv','Nytorv']);
 for(const n of SETT_PLACES){assert.ok(by(n).length>=2,n+': its walking area and its pavement');for(const s of by(n))assert.equal(s.key,undefined,'no key of its own: the setts\'');}
 assert.ok(!all.some(s=>/Kongens/.test(s.name)),'Kongens Nytorv has its own ring, and its name is not Nytorv');
 for(const st of STROGET.slice(1)){const k=paveKey(...st.along);assert.ok(by(st.name).length>=2);for(const s of by(st.name))assert.deepEqual(s.key,k);}
 // the ways: Nygade's middle line from the squares to its east end; Vimmelskaftet's long middle part (gtc-tools/streetmid.mjs)
 const dir=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [(b[0]-a[0])/l,(b[1]-a[1])/l];},dot=(u,v)=>(u[0]*v[0]+u[1]*v[1])/Math.hypot(...v);
 assert.ok(dot(dir([-200,216.7],[-140,180.7]),STROGET[1].along)>.999);assert.ok(dot(dir([-90,151.7],[30,149.8]),STROGET[2].along)>.99);assert.ok(dot(dir([-120,163],[-90,151.7]),STROGET[2].along)>.95,'its bent west end is within 18 degrees');
 // the real tiles: each place's paving takes its colour, the fountain's point lies on setts
 let setts=0,slabs=0;const keys=STROGET.slice(1).map(st=>paveKey(...st.along));for(const t of ['-1_0','-1_1','0_0']){const f=`${ROOT}surfaces/${t}.bin.pack`;if(!fs.existsSync(f))continue;let b=fs.readFileSync(f);if(b[0]===31&&b[1]===139)b=zlib.gunzipSync(b);const a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));settPaving(a,all);
  for(let i=0;i+17<a.length;i+=18){const A=Math.abs((a[i+6]-a[i])*(a[i+14]-a[i+2])-(a[i+12]-a[i])*(a[i+8]-a[i+2]))/2;if(Math.abs(a[i+3]-.402)<1e-6&&Math.abs(a[i+5]-.342)<1e-6)setts+=A;else if(keys.some(k=>Math.abs(a[i+3]-k[0])<1e-6&&Math.abs(a[i+4]-k[1])<1e-6))slabs+=A;}}
 assert.ok(setts>6000&&setts<9500,`the two squares: about 8,000 m2 of setts (${setts.toFixed(0)})`);assert.ok(slabs>2500&&slabs<5200,`the two streets: about 4,000 m2 of granite slabs (${slabs.toFixed(0)})`);
 assert.ok(by('Gammeltorv').some(s=>pointInPolygon(...CARITAS.at,[s.ring])),'the fountain stands on the square');
});

test('Gammeltorv has its fountain at the register\'s point: a stepped base, a basin, a bowl on a pedestal, figures, water; solid',()=>{
 const reg=JSON.parse(fs.readFileSync(ROOT+'monuments.json','utf8')),items=reg.items||reg,it=items.find(i=>i.name==='Caritasspringvandet');assert.ok(it&&!it.kind,'the register has it, with nothing drawn for it');assert.deepEqual(CARITAS.at,[it.x,it.z]);
 let asked=0;const k=createGammeltorv((x,z)=>{asked++;return 1.6+(x+230)*.01;}),[body,water]=k.group.children;assert.equal(k.group.name,'Gammeltorv');assert.deepEqual(k.group.children.map(c=>c.name),['Gammeltorv: the fountain','Gammeltorv: the fountain\'s water']);assert.ok(asked>=9);
 assert.ok(Math.abs(k.ground-(1.6-5.6*.01*Math.cos(Math.PI/8)))<.02,'it stands on the lowest ground under its base');assert.equal(body.position.y,k.ground);assert.deepEqual([body.position.x,body.position.z],CARITAS.at);
 body.geometry.computeBoundingBox();const b=body.geometry.boundingBox;assert.ok(b.min.y<=-.25,'the lowest step goes into the ground');assert.ok(b.max.y>CARITAS.column.top+1.5&&b.max.y<8,'figures on the column: '+b.max.y.toFixed(2));assert.ok(Math.abs(b.max.x-CARITAS.steps[0][0])<.5);
 water.geometry.computeBoundingBox();assert.ok(water.geometry.boundingBox.max.y<=CARITAS.bowl.y[1]+.01&&water.geometry.boundingBox.min.y>=CARITAS.basin.water-.01,'water in the bowl, in the basin and between them');
 for(let i=1;i<CARITAS.steps.length;i++)assert.ok(CARITAS.steps[i][0]<CARITAS.steps[i-1][0]&&CARITAS.steps[i][1]>CARITAS.steps[i-1][1],'steps go in and up');assert.ok(CARITAS.basin.r<CARITAS.steps.at(-1)[0]&&CARITAS.bowl.r[1]<CARITAS.basin.r-CARITAS.basin.wall,'the bowl\'s water falls inside the basin');
 const o=k.obstacles[0];assert.equal(k.obstacles.length,1);assert.equal(o.id,'gammeltorv-fountain');assert.equal(o.rings[0].length,8);assert.deepEqual(o.rings[0],caritasRing());for(const [x,z] of o.rings[0])assert.ok(Math.abs(Math.hypot(x-CARITAS.at[0],z-CARITAS.at[1])-CARITAS.steps[0][0])<1e-9);
 const items2=[{x:-229,z:214},{x:-224.5,z:214.4},{x:-223.5,z:214.4},{x:-200,z:214},{name:'no place'}];assert.equal(gammeltorvFurniture(items2),2);assert.equal(items2.length,3,'what stands under the base goes, the rest stays');
 const main=fs.readFileSync('src/main.js','utf8'),fur=fs.readFileSync('src/main-furniture.js','utf8'),src=fs.readFileSync('src/copenhagen/gammeltorv.js','utf8');
 assert.match(main,/const gt=createGammeltorv\(groundAt\);cityModel\.add\(gt\.group\);addSolids\(gt\.obstacles\);/);assert.match(main,/\{id:'gammeltorv-fountain',rings:\[caritasRing\(\)\]\}/,'the city\'s walkers go round it');assert.match(fur,/e=gammeltorvFurniture\(mapped\.items\)/);
 assert.doesNotMatch(src,/CanvasTexture|fillText|TextGeometry|TextureLoader/,'plain shapes, nothing copied');
});

test('Nygade and Vimmelskaftet\'s west end: six shops under made-up names, eight houses in the colours seen',()=>{
 const mine=SHOPS.filter(s=>(s.place==='Nygade'||s.place==='Vimmelskaftet')&&/2025/.test(s.seen||'')&&['NUDELHUSET','HUD & HELSE','SKJORTEN','DANSKE MINDER','GARDEROBEN','LEGEKASSEN'].includes(s.name)),file=JSON.parse(fs.readFileSync(ROOT+'shops.json','utf8')).shops,hc=JSON.parse(fs.readFileSync(ROOT+'house-colours.json','utf8')).houses;
 assert.equal(mine.length,6);for(const s of mine){assert.ok(s.real&&s.seen);const f=file.find(q=>q.name===s.name&&Math.hypot(q.a[0]-s.from[0],q.a[1]-s.from[1])<8);assert.ok(f,s.name+' is in shops.json at its house');assert.ok(Math.hypot(f.b[0]-f.a[0],f.b[1]-f.a[1])>=3.5,s.name);}
 const others=SHOPS.filter(s=>!mine.includes(s)).map(s=>s.name);for(const s of mine)assert.equal(!!s.branch,others.includes(s.name),s.name+': a name of its own, or a chain\'s other shop marked as a branch');
 const idx=new Set(JSON.parse(fs.readFileSync(ROOT+'buildings3d-index.json','utf8')).tiles.flatMap(t=>t.parts).map(p=>p.id));
 for(const id of ['kk-osm-way-661704351','kk-osm-relation-1795952','kk-osm-relation-2169552','kk-osm-way-133257619','kk-osm-way-133130323','kk-osm-way-133130309','kk-osm-way-133130325','kk-osm-way-133256538']){const h=hc[id];assert.ok(h&&/^#[0-9a-f]{6}$/.test(h.wall)&&/Strøget \((Nygade|Vimmelskaftet)/.test(h.what)&&/2025/.test(h.seen),id);assert.ok(idx.has(id));}
});
