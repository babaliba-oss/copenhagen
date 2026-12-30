// "continue with the areas to make them more nice ... the main areas" (Daniel, 29 Dec 2026). Round 93
// (docs/places/tivoli.md): Tivoli's main entrance stood as the city model has it, the gatehouse a shut block with
// a gable. src/copenhagen/tivoli.js cuts that block away, builds the gatehouse with its arch right through, and
// splits the mapped outline at the arch so the way in is walked.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {TIVOLI_GATE,gateFrame,gateCut,openGate,splitGateOutline,createTivoliGate} from '../src/copenhagen/tivoli.js';
import {cutArcades} from '../src/arcade-cut.js';
import {expandCity} from '../src/city-pack.js';
import {pointInRing} from '../src/geo.js';

const dir='public/cities/copenhagen/',G=TIVOLI_GATE,F=gateFrame();
const area=r=>{let a=0;for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];a+=p[0]*q[1]-q[0]*p[1];}return Math.abs(a)/2;};
let packed=null;const house=()=>{packed??=expandCity(JSON.parse(zlib.gunzipSync(fs.readFileSync(dir+'city.pack')))).buildings.find(b=>b.id===G.house);return JSON.parse(JSON.stringify(packed));};

test('the gate\'s frame lies on the mapped outline: the gate\'s piece is 7.8 m with its middle at the frame\'s',()=>{
 assert.ok(Math.abs(Math.hypot(...G.along)-1)<1e-3,'a unit direction');assert.ok(Math.abs(F.o[0]*G.along[0]+F.o[1]*G.along[1])<1e-9,'square to it');
 const [x,z]=F.at(2,3);assert.ok(Math.abs(F.S(x,z)-2)<1e-3&&Math.abs(F.O(x,z)-3)<1e-3);
 const ring=house().rings[0],near=(x,z)=>ring.some(p=>Math.hypot(p[0]-x,p[1]-z)<.15);
 assert.ok(near(-654.6,594.9)&&near(-648.2,590.4),'the two outer corners of the gate\'s front, as mapped');
 assert.ok(Math.abs(F.S(-654.6,594.9)+3.9)<.15&&Math.abs(F.S(-648.2,590.4)-3.9)<.15);assert.ok(Math.abs(F.O(-654.6,594.9))<.3&&Math.abs(F.O(-648.2,590.4))<.3);
 assert.ok(G.span[0]<-3.9&&G.span[1]>3.9&&G.open[0]>G.span[0]+1.5&&G.open[1]<G.span[1]-1.5,'two piers at least 1.5 m, the opening between them');
 assert.ok(G.open[1]-G.open[0]>=4.4&&G.open[1]-G.open[0]<=4.7,'the arch is as wide as the mapped middle piece (4.6 m)');
});

test('the model\'s own gate block is cut away whole',()=>{
 const index=JSON.parse(fs.readFileSync(dir+'buildings3d-index.json','utf8')),tile=index.tiles.find(t=>t.parts.some(p=>p.id===G.part));assert.ok(tile);
 const before=JSON.stringify(tile.parts.find(p=>p.id===G.part).arcades||[]);assert.equal(openGate([tile]),1);const p=tile.parts.find(q=>q.id===G.part),c=gateCut().cut;
 assert.equal(c.box,true);assert.deepEqual(p.arcades.at(-1),c);assert.ok(JSON.stringify(p.arcades.slice(0,-1))===before,'what the part had stays');
 let b=fs.readFileSync(dir+tile.file);if(b[0]===31&&b[1]===139)b=zlib.gunzipSync(b);const array=new Float32Array(b.buffer,b.byteOffset,Math.floor(b.byteLength/4));
 const cut=cutArcades(array,p,[c]);assert.equal(cut.cuts,1);assert.ok(cut.count<p.count-300,`${p.count/3} -> ${cut.count/3} triangles`);
 // nothing of the part is left in the middle of where the block stood (its walls were at s -4.04 and 2.44, 9.6 m high)
 let inside=0;for(let i=cut.start;i<cut.start+cut.count;i++){const x=cut.array[i*5],y=cut.array[i*5+1],z=cut.array[i*5+2],s=F.S(x,z),o=F.O(x,z);if(s>-3.9&&s<2.4&&o<-.4&&o>-4.6&&y<12)inside++;}
 assert.equal(inside,0);
});

test('the mapped outline is split at the arch: the way through is free, piers and links still hold',()=>{
 const b=house(),whole=area(b.rings[0].slice(0,-1)),list=[{id:'other',rings:[[[0,0],[1,0],[1,1],[0,0]]]},b];
 assert.equal(splitGateOutline(list),1);assert.equal(list.length,3);assert.equal(list[2].id,G.house+'-ne');assert.equal(splitGateOutline(list),0,'once');
 const sw=list[1].rings[0],ne=list[2].rings[0],hit=(x,z)=>pointInRing(x,z,sw)||pointInRing(x,z,ne);
 for(let o=3;o>=-8;o-=.25)for(let s=G.open[0]+.3;s<=G.open[1]-.3;s+=.3){const [x,z]=F.at(s,o);assert.ok(!hit(x,z),`free at s ${s.toFixed(1)}, o ${o}`);}
 for(const [s,o] of [[-3.1,-2.5],[3.1,-2.5],[-7.5,-2.5],[6,-2.6],[-14,2],[13,2]]){const [x,z]=F.at(s,o);assert.ok(hit(x,z),`held at s ${s}, o ${o}`);}
 const way=(G.open[1]-G.open[0])*5.5,left=area(sw.slice(0,-1))+area(ne.slice(0,-1));assert.ok(whole-left>way*.75&&whole-left<way*1.25,`${(whole-left).toFixed(1)} m2 taken for a way of about ${way.toFixed(0)}`);
 for(const r of [list[1],list[2]]){assert.equal(r.bbox.length,4);assert.ok(r.rings[0].every(p=>p[0]>=r.bbox[0]-1e-9&&p[0]<=r.bbox[2]+1e-9));}
 assert.deepEqual(sw[0],sw.at(-1),'closed as the pack has it');
});

test('what is built: a gatehouse with eight columns and a dome, three ticket posts a car does not pass, two poster columns',()=>{
 const r=createTivoliGate(()=>-.3);assert.deepEqual(r.count,{columns:8,bulbs:54,posts:3,kiosks:2,pieces:r.count.pieces});
 let tri=0;r.group.traverse(o=>{if(o.isMesh){const p=o.geometry.attributes.position;tri+=p.count/3;assert.ok(o.geometry.attributes.color,'painted by corner');for(let i=0;i<p.array.length;i++)assert.ok(Number.isFinite(p.array[i]));}});
 assert.ok(tri>4000&&tri<7000,tri+' triangles');assert.ok(r.domeTop>12&&r.domeTop<14,'the dome over the wings\' eaves (9.2 m)');assert.ok(r.height>18&&r.height<21,'the flagpole');
 assert.equal(r.obstacles.length,7);assert.equal(r.obstacles.filter(o=>o.kind==='post').length,3);assert.equal(r.obstacles.filter(o=>o.kind==='plinth').length,2);assert.equal(r.obstacles.filter(o=>o.kind==='kiosk').length,2);
 // the gaps across the way: wide enough for feet (a walker is 0.56 m), too narrow for a car (1.96 m)
 const edges=[G.open[0],...G.posts.at.flatMap(s=>[s-.12,s+.12]),G.open[1]];for(let i=0;i<edges.length;i+=2){const gap=edges[i+1]-edges[i];assert.ok(gap>.8&&gap<1.5,`a gap of ${gap.toFixed(2)} m`);}
 for(const k of G.kiosks){const [x,z]=F.at(...k);assert.ok(F.O(x,z)>8.5,'before the wings\' front line, off the forecourt\'s middle');assert.ok(Math.abs(k[0])>3);}
 const src=fs.readFileSync('src/copenhagen/tivoli.js','utf8');assert.ok(!/TextGeometry|CanvasTexture|fillText/.test(src),'no lettering, no pictures: plain shapes');
});

test('the game cuts the block, splits the outline, builds the gate; the houses are in the colours seen; the job starts at the gate',()=>{
 assert.match(fs.readFileSync('src/main-parts.js','utf8'),/if\(city\.id==='copenhagen'\)\{const cut=openGate\(roofIndex\.tiles\),split=cut\?splitGateOutline\(data\.buildings\):0;/);
 assert.match(fs.readFileSync('src/main.js','utf8'),/const tv=createTivoliGate\(groundAt\);cityModel\.add\(tv\.group\);addSolids\(tv\.obstacles\);/);
 const hc=JSON.parse(fs.readFileSync(dir+'house-colours.json','utf8')).houses,e=hc[G.part],ih=hc['osm-way-25658852'];
 assert.equal(e.wall,'#a8553d');assert.equal(e.front.material,'brick');assert.equal(e.front.windows.shape,'arch');assert.equal(e.ground,'windows');assert.equal(e.front.storeys,2);
 assert.equal(ih.ground,'glass');assert.equal(ih.front.windows.shape,'ribbon');assert.equal(hc['kk--650-608'].stretches[0].wall,'#cda472','the three piers before the north-east wing in the entrance\'s stone');
 const m=/a: \[([\d.]+), ([\d.]+), 'Tivoli main gate'\]/.exec(fs.readFileSync('src/copenhagen/data.js','utf8'));assert.ok(m);
 const x=(+m[2]-12.576)*Math.cos(+m[1]*Math.PI/180)*111320,z=(55.68-+m[1])*111350,[gx,gz]=F.at(0,6);assert.ok(Math.hypot(x-gx,z-gz)<12,`the job's point is ${Math.hypot(x-gx,z-gz).toFixed(0)} m from the forecourt (it was 95 m off, inside the garden)`);
});

test('a second start while paused does not leave the pause card over the running game',()=>{
 const main=fs.readFileSync('src/main.js','utf8');
 assert.match(main,/\$\('start-btn'\)\.addEventListener\('click',start\);/);
 assert.match(main,/\n\$\('start-btn'\)\.addEventListener\('click',\(\)=>\{if\(!paused\)\$\('pause-overlay'\)\.hidden=true;\}\);/);
 assert.ok(main.indexOf("$('start-btn').addEventListener('click',start);")<main.indexOf("$('start-btn').addEventListener('click',()=>{if(!paused)"),'after start itself');
});
