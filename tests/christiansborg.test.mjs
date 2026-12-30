// "you need to make the castle in gammel strand look like a castle... now it looks like shit" (Daniel, 28 Dec 2026).
// docs/places/christiansborg.md: the palace stood as an office block (ten floors of small windows in pale render under
// bright green roofs), the chapel seen from Gammel Strand as a blank wall with slits, the riding ground as lawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {SLOTSPLADS,RIDEBANE,TOWER,slotspladsSquares,boulderPlaces,ridingGround,spireShell,createChristiansborg} from '../src/copenhagen/christiansborg.js';
import {seenColours} from '../src/main-parts.js';
import {stretchOf,shellHeightAttribute,FAR_STOREY} from '../src/shell-colors.js';
import {estimatedFacade} from '../src/facade-data.js';
import {pointInPolygon,SpatialIndex} from '../src/geo.js';
import {expandCity} from '../src/city-pack.js';

const ROOT='public/cities/copenhagen/';let packed=null;const pack=()=>packed||=expandCity(JSON.parse(zlib.gunzipSync(fs.readFileSync(ROOT+'city.pack'))));
const houses=()=>JSON.parse(fs.readFileSync(ROOT+'house-colours.json','utf8')),PALACE='kk-osm-way-25992657',CHAPEL='kk-osm-way-25521086';
const parts=()=>JSON.parse(fs.readFileSync(ROOT+'buildings3d-index.json','utf8')).tiles.flatMap(t=>t.parts);

test('the palace: stone in courses, a dark roof, four floors with the windows seen, no shops',()=>{
 const h=houses().houses[PALACE];assert.ok(h,'seen');assert.equal(h.stone,true);assert.equal(h.ground,'windows');assert.equal(h.front.storeys,4);assert.equal(h.front.material,'render','so the wall shader lays no bricks by its colour');
 assert.equal(h.front.storeyWindows[0].shape,'arch');assert.equal(h.front.storeyWindows[1].shape,'arch');assert.ok(h.front.storeyWindows[1].height>h.front.windows.height,'the tall floor');assert.ok(h.front.storeyWindows[3].height<2,'the low top floor');
 const lum=x=>[1,3,5].reduce((s,i)=>s+parseInt(x.slice(i,i+2),16),0)/3;assert.ok(lum(h.front.wallLower)<lum(h.wall),'a darker ground floor');assert.ok(lum(h.roof)<95,'dark copper, not bright green');
 const p=parts().find(q=>q.id===PALACE),copy={...p};assert.equal(seenColours([copy],houses()),1);assert.equal(copy.stone,true);assert.equal(copy.noShops,true);assert.equal(copy.stretches.length,8,'seven low wings and pavilions, and since round 90 the block under the balcony (no window of the game\'s own)');assert.equal(copy.stretches.filter(s=>s.blank).length,1);
 const f=estimatedFacade(copy);assert.equal(f.storeys,4);assert.equal(f.plaster,true);
});
test('a house seen to be dressed stone keeps its fronts and takes the wall shader\'s courses',()=>{
 for(const f of ['src/building-batches.js','src/building-loader.js'])assert.match(fs.readFileSync(f,'utf8'),/facadeGrain\(material,\{stone:!!\(([a-z]+)\.noFacade\|\|\1\.stone\),plaster:!!combined\}\)/,f);
 assert.match(fs.readFileSync('src/building-batches.js','utf8'),/part\.noFacade\|\|part\.stone\?'stone':'grain'/,'its own batch');
 const a={id:'a',color:[.5,.5,.5]},b={id:'b',color:[.5,.5,.5]};seenColours([a,b],{houses:{a:{wall:'#808080',stone:true},b:{wall:'#808080',stone:'yes'}}});assert.equal(a.stone,true);assert.equal(b.stone,undefined,'true only');
});
test('the low wings and the pavilions are pale: every long wall of theirs lies in a stretch, the palace\'s own walls in none',()=>{
 const p={...parts().find(q=>q.id===PALACE)};seenColours([p],houses());const tri=(a,b)=>[a,b,[(a[0]+b[0])/2,(a[1]+b[1])/2]],at=(a,b)=>stretchOf(p,tri(a,b));
 for(const [a,b,what] of [[[57.8,459.5],[113.1,424.2],'the north wing\'s outer wall'],[[131.1,446.6],[70,485.6],'its inner wall'],[[205.8,567.5],[149.8,603.8],'the south wing\'s outer wall'],[[132.1,581.8],[193.3,542.4],'its inner wall'],
  [[56.3,518.4],[68.8,538.5],'the north pavilion\'s east wall'],[[55.7,545],[40.9,522.1],'its west wall'],[[66.7,550.9],[61.6,554.1],'its nose to the bridge'],[[86.9,593],[72.4,570.5],'the south pavilion\'s west wall'],[[84.2,561.1],[96.8,580.4],'its east wall'],[[66.6,561.5],[71.8,558.1],'its nose to the bridge']]){
  const s=at(a,b);assert.ok(s,what+' is in a stretch');assert.ok(s.rgb,what);assert.ok(s.rgb.every(v=>v>.7),what+' is pale');}
 for(const [a,b,what] of [[[298.7,406.6],[317.3,435.6],'the main front'],[[220.2,388.5],[251.6,368.1],'the north wing to the chapel'],[[314.2,465.2],[286.7,482.9],'the south wing'],[[244.8,482.2],[294.4,450],'the court\'s south side']])assert.equal(at(a,b),null,what+' keeps the palace\'s stone');
});
test('the chapel seen from Gammel Strand: a pale house with floors of windows, no longer a church\'s blank wall',()=>{
 const h=houses().houses[CHAPEL];assert.ok(h);assert.equal(h.front.storeys,3);assert.match(h.seen,/Gammel Strand/);
 const p={...parts().find(q=>q.id===CHAPEL)};assert.equal(p.noFacade,true,'the model\'s index has it as a church');seenColours([p],houses());assert.equal(p.noFacade,false);assert.equal(p.noShops,true);assert.ok(p.color.every(v=>v>.75),'pale');
 const church={id:'c',noFacade:true,color:[.5,.5,.5]};seenColours([church],{houses:{c:{wall:'#808080'}}});assert.equal(church.noFacade,true,'a church seen only in its colour stays a church');
 const index=parts(),noFront=new Set(index.filter(q=>q.noFacade).map(q=>q.id)),withFront=Object.entries(houses().houses).filter(([id,v])=>v.front&&noFront.has(id)).map(([id])=>id);assert.deepEqual(withFront,[CHAPEL],'the only church given floors');
});
test('from afar: the shell\'s painted window rows keep to the tall floors seen, one row to a floor',()=>{
 const H=houses().houses;assert.equal(H[PALACE].farStorey,6);assert.equal(H[CHAPEL].farStorey,7);assert.equal(H['kk-osm-way-91260821'].farStorey,7.2,'the Central Station too: thirteen rows from afar');
 const arr=ys=>{const a=new Float32Array(ys.length*5);ys.forEach((y,i)=>{a[i*5]=i;a[i*5+1]=y;});return a;},a=arr([0,0,24,24]);
 const plain=shellHeightAttribute(a,[{start:0,count:4}],0,4,()=>0),far=shellHeightAttribute(a,[{start:0,count:4,farStorey:6}],0,4,()=>0);
 assert.equal(plain.getX(2),24);assert.equal(plain.getY(2),24);assert.ok(Math.abs(far.getX(2)-24*FAR_STOREY/6)<1e-4&&Math.abs(far.getY(2)-24*FAR_STOREY/6)<1e-4,'both heights shrunk by 3.1/6');
 assert.equal(Math.floor((far.getY(2)-.25)/FAR_STOREY),3,'the top row is the fourth: four rows in 24 m, not seven');assert.equal(far.getX(0),0,'the street stays the street');
 const church=shellHeightAttribute(a,[{start:0,count:4,farStorey:6,noFacade:true}],0,4,()=>0),blank=shellHeightAttribute(a,[{start:0,count:4,farStorey:6,blank:true}],0,4,()=>0),low=shellHeightAttribute(a,[{start:0,count:4,farStorey:2.5}],0,4,()=>0);
 assert.equal(church.getY(2),-24,'a church keeps its own windows');assert.equal(blank.getY(2),0);assert.equal(low.getY(2),24,'never more rows than the grid has');
 const x={id:'x',color:[.5,.5,.5]};seenColours([x],{houses:{x:{wall:'#808080',farStorey:6}}});assert.equal(x.farStorey,6);
 assert.match(fs.readFileSync('src/facade-grain.js','utf8'),/vec2 w=vec2\(along\/2\.7,\(vRel\.x-\.25\)\/3\.1\);/,'the grid\'s floor height is FAR_STOREY');assert.equal(FAR_STOREY,3.1);
});
test('Slotspladsen: its own polygon in setts, and a row of boulders along its edge to the street',()=>{
 const d=pack(),sq=slotspladsSquares(d.pavement);assert.equal(sq.length,1);assert.equal(sq[0].key,undefined,'the pale granite setts');assert.ok(pointInPolygon(330,420,[sq[0].ring]));assert.deepEqual(slotspladsSquares(null),[]);
 const b=boulderPlaces(d.pavement,SLOTSPLADS,d.roads),all=boulderPlaces(d.pavement),roads=new SpatialIndex(d.roads.filter(r=>/^Ajorata/.test(r.kind||''))),hs=new SpatialIndex(d.buildings);assert.ok(b.length>=44&&b.length<=56,`${b.length} boulders`);assert.ok(all.length>b.length&&all.length-b.length<=4,'none where the way in for cars crosses the edge');
 for(const [x,z] of b){assert.ok(pointInPolygon(x,z,[sq[0].ring]),'on the square');assert.ok(!roads.at(x,z),'not on the roadway');assert.ok(!hs.at(x,z),'not in a house');}
 let gaps=0;for(let i=1;i<b.length;i++){const g=Math.hypot(b[i][0]-b[i-1][0],b[i][1]-b[i-1][1]);assert.ok(g>2.2,`${g.toFixed(2)} m between two boulders`);if(g>4.2)gaps++;}assert.equal(gaps,1,'one gap in the row: the way in');
 assert.ok(b.every(([x,z])=>x-z>-70),'along the north-east edge, not before the palace\'s front');assert.deepEqual(boulderPlaces([]),[]);
 const statue=JSON.parse(fs.readFileSync(ROOT+'monuments.json','utf8')),king=(statue.items||statue).find(m=>m.name==='Frederik VII');assert.ok(king&&pointInPolygon(king.x,king.z,[sq[0].ring]),'the register\'s point for the equestrian statue is on the square');assert.equal(king.kind,undefined,'the register\'s monument has no kind: monuments.js draws nothing there');
 assert.match(fs.readFileSync('src/copenhagen/landmarks.js','utf8'),new RegExp(`add\\(s\\.frederikV,${king.x},${king.z},\\{rot:2\\.142\\}\\);else add\\(rider\\(4\\.2\\),${king.x},${king.z},`),'landmarks.js stands a statue at that point (round 88): the scan when it has loaded, else the hand-built rider');
 for(const [x,z] of b)assert.ok(Math.hypot(x-king.x,z-king.z)>4,'no boulder at the statue');
});
test('the riding ground: the three fields the map has, each under a sheet of gravel',()=>{
 const d=pack(),g=ridingGround(d.parks);assert.equal(g.length,3);assert.ok(d.parks.filter(p=>RIDEBANE.parks.includes(p.id)).every(p=>p.kind==='Kenttä'),'mapped as fields: drawn as lawn');
 const c=createChristiansborg(()=>-2,{pavement:d.pavement,parks:d.parks,roads:d.roads,settle:false}),sheet=c.group.getObjectByName('Christiansborg: the riding ground\'s gravel');assert.ok(sheet);
 sheet.geometry.computeBoundingBox();const bb=sheet.geometry.boundingBox;assert.ok(Math.abs(bb.min.y-RIDEBANE.lift)<1e-6&&Math.abs(bb.max.y-RIDEBANE.lift)<1e-6,'flat until it is settled');assert.ok(RIDEBANE.lift>.062,'over the surface tiles\' gravel and paving (6.2 and 5 cm)');
 let area=0;const p=sheet.geometry.attributes.position;for(let i=0;i<p.count;i+=3)area+=Math.abs((p.getX(i+1)-p.getX(i))*(p.getZ(i+2)-p.getZ(i))-(p.getX(i+2)-p.getX(i))*(p.getZ(i+1)-p.getZ(i)))/2;assert.ok(area>6500&&area<7200,`${Math.round(area)} m2`);
 assert.equal(c.count.boulders,c.obstacles.length);assert.equal(new Set(c.obstacles.map(o=>o.id)).size,c.obstacles.length);
});
test('the spire: a copper shell just outside the model\'s own levels, on the palace\'s axes',()=>{
 const T=TOWER,p=parts().find(q=>q.id===PALACE);assert.ok(Math.abs(T.levels.at(-1)[0]-(p.height-3.56))<.1||T.levels.at(-1)[0]<p.height,'its point under the part\'s height');
 for(let i=1;i<T.levels.length;i++){assert.ok(T.levels[i][0]>T.levels[i-1][0],'upward');assert.ok(T.levels[i][1]<=T.levels[i-1][1],'never wider');}
 const geo=spireShell(),u=T.axis,L=Math.hypot(...u),a=[u[0]/L,u[1]/L],half=y=>{for(let i=1;i<T.levels.length;i++){const [y0,h0]=T.levels[i-1],[y1,h1]=T.levels[i];if(y>=y0&&y<=y1)return h0+(h1-h0)*(y-y0)/(y1-y0);}return 0;};
 let low=Infinity,high=-Infinity,n=0;for(const g of geo.slice(0,T.levels.length-1)){const q=g.attributes.position;for(let i=0;i<q.count;i++){const dx=q.getX(i)-T.at[0],dz=q.getZ(i)-T.at[1],y=q.getY(i),along=Math.abs(dx*a[0]+dz*a[1]),across=Math.abs(-dx*a[1]+dz*a[0]);
   low=Math.min(low,y);high=Math.max(high,+y.toFixed(3));n++;assert.ok(Math.abs(along-across)<1e-3,'a square on the palace\'s axes');if(half(y)>0)assert.ok(along>=half(y)+T.out*.29&&along<=half(y)+T.out+.01,`at ${y}: ${along.toFixed(2)} round the model's ${half(y).toFixed(2)}`);}}
 assert.equal(low,T.levels[0][0]);assert.equal(high,T.levels.at(-1)[0]);assert.ok(n>=9*24);assert.ok(T.levels[0][0]>50,'the stone shaft below stays stone');
 const idx=parts().find(q=>q.id===PALACE).bbox;assert.ok(T.at[0]>idx[0]&&T.at[0]<idx[2]&&T.at[1]>idx[1]&&T.at[1]<idx[3]);
 const hs=new SpatialIndex(pack().buildings);assert.equal(hs.at(...T.at)?.id,'osm-way-25992657','the tower stands in the palace');
});
test('main.js: statements of their own beside the old lines',()=>{
 const main=fs.readFileSync('src/main.js','utf8');
 assert.match(main,/\n\s*if\(city\.id==='copenhagen'\)addSettSquares\(slotspladsSquares\(data\.pavement\)\);/);
 assert.match(main,/\n\s*if\(city\.id==='copenhagen'\)\{const cb=createChristiansborg\(groundAt,\{pavement:data\.pavement,parks:data\.parks,roads:data\.roads\}\);cityModel\.add\(cb\.group\);addSolids\(cb\.obstacles\);\}/);
 assert.match(main,/import \{createChristiansborg,slotspladsSquares\} from '\.\/copenhagen\/christiansborg\.js';/);
});
