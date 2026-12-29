// "continue with the areas to make them more nice ... work from maps" (Daniel, 29 Dec 2026). docs/places/nyhavn.md: the sunny
// quay is cobbles with a smooth walking band, terraces under awnings from the head to the bridge, planters before them, and
// wooden ships against both quays; the game had pale slabs, tables on the last stretch only and small boats 3.4 m off.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {settPaving,SETT_KEY,COBBLE_KEY} from '../src/surface-tiles.js';
import {NYHAVN,NYHAVN_SQUARES,quay,quayPoint,quayCoords,nyhavnTables,nyhavnShips,terraceColumns,frontBehind,createNyhavn} from '../src/copenhagen/nyhavn.js';
import {SETT_SQUARES} from '../src/copenhagen/kongens-nytorv.js';
import {thinMoorings,floatMoorings} from '../src/copenhagen/boats.js';
import {pointInPolygon,SpatialIndex} from '../src/geo.js';
import {expandCity} from '../src/city-pack.js';

const ROOT='public/cities/copenhagen/';let packed=null;
const pack=()=>packed||=(()=>{const d=expandCity(JSON.parse(zlib.gunzipSync(fs.readFileSync(ROOT+'city.pack')))),houses=new SpatialIndex(d.buildings),roads=new SpatialIndex(d.roads.filter(r=>r.rings?.length));
 return {d,houseAt:(x,z)=>!!houses.at(x,z),roadAt:(x,z)=>!!roads.at(x,z),wet:(x,z)=>d.water.some(w=>pointInPolygon(x,z,w.rings))};})();
const tables=()=>JSON.parse(fs.readFileSync(ROOT+'cafes.json','utf8')).tables;

test('the quays\' lines are the canal\'s own edges, and a square may name its own key colour',()=>{
 const {d}=pack(),canal=d.water.find(w=>w.name==='Nyhavn').rings[0],near=p=>canal.some(c=>Math.hypot(c[0]-p[0],c[1]-p[1])<.06);
 for(const side of ['north','south']){assert.ok(near(NYHAVN[side].a)&&near(NYHAVN[side].b),side+' edge: two corners of the water polygon');}
 for(const p of NYHAVN.south.line)assert.ok(near(p),'the south edge bows: each corner of its line is the polygon\'s');assert.deepEqual(NYHAVN.south.line[0],NYHAVN.south.a);assert.deepEqual(NYHAVN.south.line.at(-1),NYHAVN.south.b);assert.equal(quay('south').seg.length,5);assert.equal(quay('north').seg.length,1);
 const qn=quay('north'),qs=quay('south');assert.ok(Math.abs(qn.len-222.75)<.05);assert.ok(qn.nz<0&&qs.nz>0,'the houses are north of the north edge and south of the south one');
 const {wet,houseAt}=pack();for(const t of [10,60,120,200]){assert.ok(wet(...quayPoint(qn,t,-.3))&&!wet(...quayPoint(qn,t,.3)));assert.ok(wet(...quayPoint(qs,t,-.3))&&!wet(...quayPoint(qs,t,.3)),'the south line is the edge itself to 30 cm at '+t);assert.ok(houseAt(...quayPoint(qn,t,17.5)),'a house 17.5 m behind the north edge');}
 const [t,o]=quayCoords(qn,...quayPoint(qn,33,7));assert.ok(Math.abs(t-33)<1e-9&&Math.abs(o-7)<1e-9);
 assert.deepEqual(COBBLE_KEY,[.35,.33,.3]);for(const k of [0,1,2])assert.ok(Math.abs(COBBLE_KEY[k]-SETT_KEY[k])>.04,'the shader tells the two keys apart (within .012)');
 const tri=(x,z,c)=>[x,.05,z,...c, x+2,.05,z,...c, x,.05,z+2,...c],a=new Float32Array([...tri(10,10,[.7,.7,.72]),...tri(210,10,[.7,.7,.72])]);
 assert.equal(settPaving(a,[{ring:[[0,0],[100,0],[100,100],[0,100]],bbox:[0,0,100,100],key:COBBLE_KEY},{ring:[[200,0],[300,0],[300,100],[200,100]],bbox:[200,0,300,100]}]),2);
 assert.ok(Math.abs(a[3]-.35)<1e-6&&Math.abs(a[4]-.33)<1e-6&&Math.abs(a[5]-.3)<1e-6,'the square\'s own key');assert.ok(Math.abs(a[21]-.402)<1e-6&&Math.abs(a[23]-.342)<1e-6,'no key named: the setts\'');
});

test('the real tiles: both quays\' paving turns to cobbles, Kongens Nytorv keeps its setts, nothing else changes',()=>{
 assert.equal(NYHAVN_SQUARES.length,2);assert.equal(NYHAVN_SQUARES[0].ring.length,4);assert.equal(NYHAVN_SQUARES[1].ring.length,12,'the south strip\'s ring follows the edge\'s corners');for(const s of NYHAVN_SQUARES){assert.deepEqual(s.key,COBBLE_KEY);assert.ok(s.ring.length>=4);for(const k of SETT_SQUARES)assert.ok(s.bbox[0]>k.bbox[2],'east of Kongens Nytorv\'s ring: the two never meet');}
 let n=0,m2=0;for(const t of ['2_-1','3_-1','2_0','3_0']){let b=fs.readFileSync(`${ROOT}surfaces/${t}.bin.pack`);if(b[0]===31&&b[1]===139)b=zlib.gunzipSync(b);const a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)),was=Float32Array.from(a);n+=settPaving(a,[...SETT_SQUARES,...NYHAVN_SQUARES]);
  for(let i=0;i+17<a.length;i+=18){const cob=Math.abs(a[i+3]-.35)<1e-6&&Math.abs(a[i+4]-.33)<1e-6&&Math.abs(a[i+5]-.3)<1e-6,x=(a[i]+a[i+6]+a[i+12])/3,z=(a[i+2]+a[i+8]+a[i+14])/3;
   if(cob){m2+=Math.abs((a[i+6]-a[i])*(a[i+14]-a[i+2])-(a[i+12]-a[i])*(a[i+8]-a[i+2]))/2;assert.ok(NYHAVN_SQUARES.some(s=>pointInPolygon(x,z,[s.ring])));assert.ok(was[i+1]>.04&&was[i+1]<.06&&was[i+3]-was[i+5]<=.15,'it was slab paving');}
   for(const o of [0,1,2,6,7,8,12,13,14])assert.equal(a[i+o],was[i+o],'no corner moves');}}
 assert.ok(m2>3500&&m2<4200,`about 3,800 m2 of cobbles (${m2.toFixed(0)})`);assert.ok(n>=190,'with Kongens Nytorv\'s east end in tile 2_-1');
});

test('46 more tables carry cafes.json\'s two rows from its first column back to the head, clear of the street\'s mouth',()=>{
 const all=tables(),mine=nyhavnTables(),{wet,houseAt,roadAt}=pack(),q=quay('north');
 assert.equal(mine.length,46);assert.deepEqual(all.slice(64),mine,'the file holds exactly these, appended: the 64 before keep their places');assert.equal(all.length,110);
 const first=quayCoords(q,all[0][0],all[0][1]),next=quayCoords(q,mine[0][0],mine[0][1]);assert.ok(Math.abs(first[0]-NYHAVN.tables.first[0])<.1&&Math.abs(first[1]-NYHAVN.tables.rows[0])<.1,'the file\'s first table is where the rows are counted from');
 assert.ok(Math.abs(first[0]-next[0]-NYHAVN.tables.step)<.02&&Math.abs(first[1]-next[1])<.1,'the next column, one step towards the head, in the same row');
 for(const [i,t] of mine.entries()){const [tt,o]=quayCoords(q,t[0],t[1]);assert.ok(tt>=4&&tt<125&&(tt<=NYHAVN.mouth.clear[0]||tt>=NYHAVN.mouth.clear[1]-1),'between the head and the first column, not in the mouth: '+tt.toFixed(1));assert.ok(o>9&&o<12.6);
  assert.ok(t[3]>=0&&t[3]<=3,'a parasol colour of cafes.js');
  for(const [dx,dz] of [[0,0],[-.9,-.9],[.9,-.9],[.9,.9],[-.9,.9]]){assert.ok(!wet(t[0]+dx,t[1]+dz)&&!houseAt(t[0]+dx,t[1]+dz)&&!roadAt(t[0]+dx,t[1]+dz),'on the quay: no water, house or road under the table '+i);}
  for(const [j,u] of all.entries())if(u!==all[64+i]&&j!==64+i)assert.ok(Math.max(Math.abs(t[0]-u[0]),Math.abs(t[1]-u[1]))>=1.8||Math.hypot(t[0]-u[0],t[1]-u[1])>=2.5,'no two tables\' squares overlap');}
 const {street,clear}=NYHAVN.mouth;for(let t=70;t<=75;t+=1)assert.ok(roadAt(...quayPoint(q,t,10)),'the street\'s asphalt lies in the mouth at '+t);for(let t=40;t<=110;t+=.5)if(t<street[0]||t>street[1])for(const o of [4,6.2,8,10,12])assert.ok(!roadAt(...quayPoint(q,t,o)),'and nowhere else on the quay: '+t);assert.ok(clear[0]<street[0]&&clear[1]>street[1]);
});

test('between the head and the bridge the moorings are two rows of wooden ships against the quays, and boats.js keeps them all',()=>{
 const {wet}=pack(),boats=JSON.parse(fs.readFileSync(ROOT+'boats.json','utf8')).boats,out=nyhavnShips(boats),S=NYHAVN.ships,qn=quay('north'),qs=quay('south');
 const inside=b=>{const [t,o]=quayCoords(qn,b[0],b[1]);return t>-3&&t<S.to&&o<0&&quayCoords(qs,b[0],b[1])[1]<0;},was=boats.filter(inside),rows=out.slice(0,19);
 assert.equal(was.length,43);assert.ok(was.some(b=>b[3]!=='wooden'),'small sail and motor boats lay among them');assert.equal(out.length,boats.length-43+19);
 assert.ok(rows.every(b=>b[3]==='wooden'&&b[4]>=1.1&&b[4]<=1.25));assert.deepEqual(out.filter(inside),rows,'nothing else is moored there');assert.deepEqual(out.slice(19),boats.filter(b=>!inside(b)),'every other mooring as it was, in its order');
 let north=0,south=0;for(const b of rows){const [t,o]=quayCoords(qn,b[0],b[1]),so=quayCoords(qs,b[0],b[1])[1],side=-o<-so?'n':'s',off=side==='n'?-o:-so,half=S.beam*b[4]/2;side==='n'?north++:south++;
  assert.ok(Math.abs(off-half-S.gap)<.02,'the hull\'s side '+S.gap+' m off the quay wall (was 3.4 m to its middle)');
  const c=Math.cos(b[2]),s=Math.sin(b[2]),L=11*b[4]/2;for(const [u,v] of [[0,-L],[0,L],[-half,-L/2],[half,-L/2],[-half,L/2],[half,L/2],[-half,0],[half,0]])assert.ok(wet(b[0]+u*c+v*s,b[1]-u*s+v*c),'the hull floats');
  assert.ok(Math.abs(Math.abs(Math.sin(b[2]-Math.atan2(qn.ux,qn.uz)))) <.02,'along the quay, bow either way');assert.ok(t>5&&t<S.to-8);}
 assert.equal(north,11);assert.equal(south,8);
 const tourTurn=[917.6,27.8];for(const b of rows)assert.ok(Math.hypot(b[0]-tourTurn[0],b[1]-tourTurn[1])>12,'clear of where the canal tours turn');
 const thin=thinMoorings(out),fl=floatMoorings(thin,wet);for(const b of rows)assert.ok(thin.includes(b)&&fl.includes(b),'kept where it lies by the thinning and the floating rule');
 assert.equal(nyhavnShips(null),null);const far=[[1500,0,0,'sail',1]];assert.deepEqual(nyhavnShips(far).slice(19),far);
});

test('a column of tables has an awning on the house front behind it and a planter before it; bands and timber follow the quays',()=>{
 const {houseAt,wet,roadAt}=pack(),all=tables(),q=quay('north'),qs=quay('south'),cols=terraceColumns(all);
 assert.equal(cols.length,43,'23 new columns and the file\'s 20 between head and bridge');for(let i=1;i<cols.length;i++)assert.ok(cols[i].t-cols[i-1].t>3.5,'one column per pair of tables');
 assert.equal(terraceColumns(all.slice(1)).length,43,'a column whose table by the water was taken out (a lane) is still a column');assert.deepEqual(terraceColumns([]),[]);assert.deepEqual(terraceColumns(null),[]);
 assert.equal(frontBehind(q,72,houseAt),null,'no front in the street\'s mouth');const f=frontBehind(q,30,houseAt);assert.ok(f>13&&f<16.5);assert.ok(!houseAt(...quayPoint(q,30,f-.15))&&houseAt(...quayPoint(q,30,f+.15)));
 let ground=0;const ny=createNyhavn((x,z)=>{ground++;return -3.3;},{tables:all,houseAt}),names=ny.group.children.map(c=>c.name);
 assert.equal(ny.group.name,'Nyhavn');assert.deepEqual(names,['Nyhavn: the smooth granite bands','Nyhavn: the timber along the edges','Nyhavn: the awnings','Nyhavn: the awnings\' arms','Nyhavn: the planters']);
 assert.deepEqual(ny.count,{slabs:725,awnings:43,planters:43,beams:81});assert.equal(ny.obstacles.length,43);assert.ok(ground>500);
 const box=m=>{m.geometry.computeBoundingBox();return m.geometry.boundingBox;},[bands,timber,awn,arms,plant]=ny.group.children;
 assert.ok(Math.abs(box(bands).min.y-(-3.3+NYHAVN.band.lift))<1e-4&&Math.abs(box(bands).max.y-(-3.3+NYHAVN.band.lift))<1e-4,'the bands lie on the ground');
 assert.ok(Math.abs(box(awn).max.y-(-3.3+NYHAVN.awning.high))<1e-4&&Math.abs(box(awn).min.y-(-3.3+NYHAVN.awning.low-NYHAVN.awning.drop))<1e-4,'head room under the awnings\' edge: '+(NYHAVN.awning.low-NYHAVN.awning.drop)+' m');
 assert.ok(NYHAVN.awning.low-NYHAVN.awning.drop>2.2);assert.ok(Math.abs(box(timber).max.y-(-3.3+NYHAVN.beam.high))<1e-4);assert.ok(box(plant).max.y<-3.3+1.3);
 // the bands: on the quay, never over water, a house or the street's asphalt; the north one between the edge and the planters
 {const p=bands.geometry.attributes.position;let north=0;for(let i=0;i<p.count;i+=3){const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;assert.ok(!wet(x,z)&&!houseAt(x,z),'a slab on the quay');
   const [t,o]=quayCoords(q,x,z);if(o>0&&o<10){north++;assert.ok(Math.abs(o-NYHAVN.band.out)<NYHAVN.band.wide/2);assert.ok(!roadAt(x,z),'not on the asphalt at '+t.toFixed(1));}}assert.ok(north>400);
  assert.ok(NYHAVN.band.out+NYHAVN.band.wide/2<NYHAVN.planter.out-NYHAVN.planter.deep/2,'the band is clear of the planters');for(const o of NYHAVN.southBands.out)assert.ok(o+NYHAVN.southBands.wide/2<3.25,'the south bands on the strip, short of its kerb');}
 // the planters: solid, between the band and the tables, clear of every table's square
 for(const o of ny.obstacles){assert.equal(o.kind,'planter');assert.equal(o.rings[0].length,4);const cx=(o.rings[0][0][0]+o.rings[0][2][0])/2,cz=(o.rings[0][0][1]+o.rings[0][2][1])/2,[t,out]=quayCoords(q,cx,cz);assert.ok(Math.abs(out-NYHAVN.planter.out)<.01);assert.ok(!wet(cx,cz)&&!houseAt(cx,cz)&&!roadAt(cx,cz));
  for(const p of o.rings[0]){assert.ok(p[0]>=o.bbox[0]-1e-9&&p[0]<=o.bbox[2]+1e-9&&p[1]>=o.bbox[1]-1e-9&&p[1]<=o.bbox[3]+1e-9);for(const tb of all)assert.ok(Math.max(Math.abs(p[0]-tb[0]),Math.abs(p[1]-tb[1]))>.9,'outside every table\'s square');}}
 // the awnings: each hangs on a front (a house within 0.3 m behind its wall edge), none inside a house, none over the walking band
 {const p=awn.geometry.attributes.position;let deep=0;for(let i=0;i<p.count;i++){const [t,o]=quayCoords(q,p.getX(i),p.getZ(i));assert.ok(!houseAt(p.getX(i),p.getZ(i)),'the cloth is outside the house');assert.ok(o>NYHAVN.band.out+NYHAVN.band.wide/2+3,'well behind the walking band');deep=Math.max(deep,o);}
  for(const c of cols){const tc=c.t-.45,fr=frontBehind(q,tc,houseAt);assert.ok(fr!==null);assert.ok(houseAt(...quayPoint(q,tc,fr+.6))||houseAt(...quayPoint(q,tc+1.5,fr+.6))||houseAt(...quayPoint(q,tc-1.5,fr+.6)));}}
 // the timber: along both edges and the head, on land
 {const p=timber.geometry.attributes.position;for(let i=0;i<p.count;i+=36){let x=0,z=0;for(let k=0;k<36;k++){x+=p.getX(i+k)/36;z+=p.getZ(i+k)/36;}assert.ok(!wet(x,z),'a piece of timber on the quay, not over the water: '+x.toFixed(1)+','+z.toFixed(1));
   const on=Math.min(Math.abs(quayCoords(q,x,z)[1]-NYHAVN.beam.in),Math.abs(quayCoords(qs,x,z)[1]-NYHAVN.beam.in)),head=x<762;assert.ok(on<.02||head);}}
 const bare=createNyhavn(()=>0,{});assert.deepEqual(bare.count,{slabs:725,awnings:0,planters:0,beams:81});assert.equal(bare.obstacles.length,0);assert.equal(bare.group.children.length,2,'no tables: the bands and the timber only');
});

test('the game uses them: only today\'s Copenhagen, the worker is told the key, the shader knows the cobbles',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),tiles=fs.readFileSync('src/surface-tiles.js','utf8'),ground=fs.readFileSync('src/main-ground.js','utf8');
 assert.match(main,/setSettSquares\(city\.id==='copenhagen'\?\[\.\.\.SETT_SQUARES,\.\.\.NYHAVN_SQUARES\]:null\);/);
 assert.match(main,/if\(city\.id==='copenhagen'&&Array\.isArray\(bd\.boats\)\)bd\.boats=nyhavnShips\(bd\.boats\.filter\(b=>!inBerth\(b\[0\],b\[1\]\)&&!onQuaySteps\(b\[0\],b\[1\],2\.5\)\)\);/,'1760\'s harbour keeps its own moorings');
 const made=main.indexOf('world.objects=new WorldObjects('),hook=main.indexOf("if(city.id==='copenhagen'){const cd=cafeData&&await cafeData;if(cd){const ny=createNyhavn(groundAt,{tables:cd.tables,houseAt:(x,z)=>!!world.buildings.at(x,z)});cityModel.add(ny.group);world.objects.add(ny.obstacles);}}");
 assert.ok(made>0&&hook>made,'built once the world\'s houses and solids exist, from the tables the lanes\' check left');
 assert.match(tiles,/const key=s\.key\|\|SETT_KEY;for\(const o of \[0,6,12\]\)\{a\[k\+o\+3\]=key\[0\];a\[k\+o\+4\]=key\[1\];a\[k\+o\+5\]=key\[2\];\}/);
 assert.match(tiles,/worker\.postMessage\(\{setts:settSquares\.map\(s=>\(\{ring:s\.ring,bbox:s\.bbox,key:s\.key\}\)\)\}\);/,'the tile worker lays the same squares in the same keys');
 assert.match(ground,/bool cobbleQuay=abs\(diffuseColor\.r-0\.35\)<0\.012&&abs\(diffuseColor\.g-0\.33\)<0\.012&&abs\(diffuseColor\.b-0\.3\)<0\.012;/);assert.match(ground,/if\(cobbleQuay\)\{vec2 cu=/);
 assert.ok(ground.indexOf('if(cobbleQuay){')>ground.indexOf('if(settSquare){'),'inside the pavement\'s branch, after the slabs\' own drawing');
});
