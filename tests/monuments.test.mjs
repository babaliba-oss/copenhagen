// The city's monuments (scripts/kk-monuments.py, public/cities/copenhagen/monuments.json, src/copenhagen/monuments.js).
// "in the park there's some statues and stuff, pls make accurate" (Daniel, 27 Dec 2026): Ørstedsparken had none.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MONUMENT,ARMS,POSES,KINDS,createMonuments,bakeFigure,bustOf,monumentFurniture} from '../src/copenhagen/monuments.js';
import {standSpecFrom} from '../src/people-poses.js';
await (await import('meshoptimizer')).MeshoptSimplifier.ready;await new Promise(r=>setTimeout(r,20)); // the module's own simplifier is taken on the same promise

const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/monuments.json','utf8')),drawn=file.items.filter(i=>i.kind);
const load=f=>new Promise((res,rej)=>{const b=gunzipSync(fs.readFileSync('public/models/people/'+f));new GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',res,rej);});
async function model(name){const rig=name.startsWith('W_')?'_w':name.startsWith('R_')?'_r':'',[g,a]=await Promise.all([load(name+'.glb.gz'),load(`anims${rig}.glb.gz`)]);
 const box=new THREE.Box3().setFromObject(g.scene);return {name,scene:g.scene,clips:Object.fromEntries(a.animations.map(c=>[c.name,c])),height:Math.min(1.87,box.max.y-box.min.y)};}
const lib={models:await Promise.all(Object.values(MONUMENT.who).map(model))};

test('the file: the register\'s monuments by name and place; those in Ørstedsparken that were looked at have a kind and face a path',()=>{
 assert.match(file.source,/Københavns Kommune, monumenter \(k101\), CC BY 4\.0/);assert.ok(file.items.length>300,'the whole register inside the map: '+file.items.length);
 for(const it of file.items){assert.ok(Number.isFinite(it.x)&&Number.isFinite(it.z)&&Math.abs(it.x)<=2750&&Math.abs(it.z)<=2750);for(const k of Object.keys(it))assert.ok(['x','z','id','name','kind','pose','yaw'].includes(k),'no other field: '+k);}
 assert.equal(drawn.length,19);const park=fs.readFileSync('docs/places/ørstedsparken.md','utf8'),square=fs.readFileSync('docs/places/kultorvet.md','utf8');
 {const h=drawn.find(i=>i.name==='Hyldemor');assert.ok(h&&h.kind==='bench'&&!h.pose,'Kultorvet\'s old couple on their bench');assert.ok(Math.abs(h.x+126.2)<.01&&Math.abs(h.z+305.3)<.01&&Math.abs(h.yaw-.167)<1e-9,'at the foot of the north wall, looking out over the square');assert.ok(square.includes('Hyldemor'));}
 {const t=drawn.find(i=>i.name==='Tycho Brahe'),tower=[-12.87,-152.13];assert.ok(t&&t.kind==='bust'&&t.id===61629,'his bust at the Round Tower\'s foot');const d=Math.hypot(t.x-tower[0],t.z-tower[1]);assert.ok(d>7.8&&d<12);
  assert.ok((Math.sin(t.yaw)*(t.x-tower[0])+Math.cos(t.yaw)*(t.z-tower[1]))/d>.98,'his back to the tower\'s wall');assert.ok(fs.readFileSync('docs/places/rundetaarn.md','utf8').includes('Tycho Brahe'));}
 for(const it of drawn.filter(i=>i.kind!=='bench'&&i.name!=='Tycho Brahe')){assert.ok(KINDS[it.kind],'a kind the game draws: '+it.kind);assert.ok(Number.isFinite(it.yaw)&&Math.abs(it.yaw)<=Math.PI+.01,it.name+' faces a path');if(it.pose)assert.ok(ARMS[it.pose]||it.pose==='high',it.pose);
  assert.ok(it.x>-760&&it.x<-430&&it.z>-330&&it.z<90,it.name+' stands in Ørstedsparken');assert.ok(park.includes(it.name),it.name+' is written up in the park\'s page');}
 const by=n=>drawn.find(i=>i.name===n);
 assert.equal(by('H.C. Ørsted').kind,'monument');assert.equal(by('Den døende galler').kind,'lying');assert.equal(by('Bryderne').kind,'group');assert.equal(by('Sliberen').kind,'crouching');assert.equal(by('Jeanne d\'Arc').kind,'ground');assert.equal(by('Natalie Zahle').kind,'bust-group');
 assert.equal(by('L.N. Hvidt').kind,'bust');assert.equal(by('Anders Sandøe Ørsted').pose,'high');assert.equal(by('Den belvederiske Apollon').pose,'out');assert.equal(by('Vinsugende satyrdreng').kind,'boy');
 assert.equal(file.items.find(i=>i.name==='Bertel Thorvaldsen'&&i.id===61680).kind,undefined,'not looked at: named and placed, not drawn');
 // the map's own projection, not a straight scale: H.C. Ørsted stands 542 m west of the map's middle (a straight scale put him 1.1 m off)
 assert.ok(Math.abs(by('H.C. Ørsted').x+541.9)<.15&&Math.abs(by('H.C. Ørsted').z+89.4)<.15);
 // none of them in the lake, none on top of another
 const lake=JSON.parse(gunzipSync(fs.readFileSync('public/cities/copenhagen/city.pack'))).water.find(w=>w.id==='osm-way-4215466').rings[0],inside=(x,z)=>{let c=false;for(let i=0,j=lake.length-1;i<lake.length;j=i++){const [xa,za]=lake[i],[xb,zb]=lake[j];if((za>z)!==(zb>z)&&x<(xb-xa)*(z-za)/(zb-za)+xa)c=!c;}return c;};
 for(const a of drawn){assert.ok(!inside(a.x,a.z),a.name+' is not in the water');for(const b of drawn)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>8);}
 const index=fs.readFileSync('public/cities/index.json','utf8');assert.ok(index.includes('Monuments (their names and where they stand): Københavns Kommune, monumenter (WFS k101:monumenter, December 2026), CC BY 4.0. '),'credited');
 const py=fs.readFileSync('scripts/kk-monuments.py','utf8');assert.match(py,/Transformer\.from_crs\('EPSG:4326', city\['projection'\], always_xy=True\)/);for(const it of drawn)assert.ok(py.includes(String(it.id)+':'),'the script names '+it.name);
});

test('plinths: one of stone under every drawn monument, solid, on the ground; nothing for a monument without a kind',()=>{
 const g=(x,z)=>3+x*.001,M=createMonuments(file.items,g);assert.equal(M.count.monuments,19);assert.equal(M.count.figures,0);assert.equal(M.obstacles.length,19);assert.equal(M.items.length,19);
 // a bench with people on it has no plinth: a thin slab, and its own outline is what is solid (2.3 m by 0.95 m, a seat's height), not a square of its length
 {const b=M.obstacles.find(o=>o.name==='Hyldemor'),r=b.rings[0],side=(i,j)=>Math.hypot(r[i][0]-r[j][0],r[i][1]-r[j][1]);assert.ok(Math.abs(side(0,1)-2.3)<1e-6&&Math.abs(side(1,2)-.95)<1e-6,'the bench\'s outline');assert.ok(b.height<1.2);const spec=KINDS.bench({});assert.ok(spec.flat&&spec.plinth[2]<.1&&spec.figures.length===2&&spec.figures.every(f=>f.pose==='seated'&&f.at[0]<0),'two seated at one end');assert.ok(spec.props.some(p=>p.block[0]>=2&&p.block[3]===0),'a seat that runs on past them');}
 const stone=M.group.getObjectByName('Monument stone');assert.ok(stone&&stone.geometry.attributes.position.count/3>=17*36,'three boxes at least to a plinth');assert.equal(M.group.getObjectByName('Monument figures').children.length,0,'no figures before the models are there');
 for(const o of M.obstacles){const it=drawn.find(i=>'monument-'+i.id===o.id);assert.ok(it,o.id);assert.equal(o.kind,'monument');assert.equal(o.name,it.name);const spec=KINDS[it.kind](it);assert.equal(o.height,spec.flat?.95:spec.plinth[2]);
  const c=o.rings[0].reduce((t,q)=>[t[0]+q[0]/4,t[1]+q[1]/4],[0,0]);assert.ok(Math.hypot(c[0]-it.x,c[1]-it.z)<.8,'round its place');assert.ok(o.bbox[2]-o.bbox[0]<5&&o.bbox[3]-o.bbox[1]<5);}
 stone.geometry.computeBoundingBox();const b=stone.geometry.boundingBox;assert.ok(b.min.y<3-.7&&b.min.y>3-1.3,'sunk a little into the ground, wherever it stands');assert.ok(b.max.y>3-.75+4,'the tall plinth of H.C. Ørsted');
 assert.equal(createMonuments([{x:0,z:0,name:'no kind'},{x:1,z:1,kind:'not a kind'},{kind:'figure'}],()=>0).count.monuments,0);assert.equal(createMonuments(null).count.monuments,0);
 assert.equal(M.setModels(null),0);assert.equal(M.setModels({models:[]}),0);
});

test('figures: cast from the character models in their poses, each on its plinth, thinned, shown near only',()=>{
 const M=createMonuments(file.items.map(i=>({...i,x:i.kind?0:i.x,z:i.kind?0:i.z,yaw:0})),()=>0),n=M.setModels(lib);assert.equal(n,19,'a figure mesh for each');assert.equal(M.count.figures,29,'29 figures: 26 on Ørstedsparken\'s 17 plinths, two on Kultorvet\'s bench, Tycho Brahe\'s bust by the Round Tower');assert.equal(M.setModels(lib),0,'cast once');
 const lods=M.group.getObjectByName('Monument figures').children,box={};let tris=0;
 for(const lod of lods){assert.ok(lod.isLOD&&lod.levels.length===2&&lod.levels[1].distance===MONUMENT.reach,'gone beyond '+MONUMENT.reach+' m');const m=lod.levels[0].object,g=m.geometry;assert.ok(m.isMesh&&!m.isSkinnedMesh&&m.castShadow,'plain geometry, no skeleton to work every frame');
  const p=g.attributes.position;for(let i=0;i<p.count;i++)assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)),lod.name+': no broken vertex');g.computeBoundingBox();box[lod.name.replace('Monument: ','')]=g.boundingBox;tris+=p.count/3;}
 assert.ok(tris<80000,'triangles for all seventeen: '+tris+' (150,000 unthinned)');
 const h=n=>KINDS[drawn.find(i=>i.name===n).kind](drawn.find(i=>i.name===n)).plinth[2],tall=n=>box[n].max.y-h(n),foot=n=>box[n].min.y-h(n);
 for(const n of ['Den belvederiske Apollon','Hvilende satyr','Silen med bacchusbarn','Fløjtespillende satyr','Satyr med klangbækkener']){assert.ok(Math.abs(foot(n))<.06,n+' stands on his plinth');assert.ok(tall(n)>1.8&&tall(n)<2.2,n+' is '+tall(n).toFixed(2)+' m');}
 assert.ok(box['Den belvederiske Apollon'].max.x>.6,'an arm stretched out');assert.ok(tall('Firbensdræberen')>tall('Hvilende satyr')+.05,'an arm raised');assert.ok(box['Satyr med klangbækkener'].max.x<.5,'the cymbals before him, not out to the sides');
 assert.ok(tall('Hvilende Hermes')>1.2&&tall('Hvilende Hermes')<1.75,'seated');assert.ok(tall('Den døende galler')<1.25&&box['Den døende galler'].max.z-box['Den døende galler'].min.z>1.3,'lying: low and long');
 assert.ok(tall('Sliberen')<1.45,'crouching');assert.ok(tall('Jeanne d\'Arc')<1.25,'on the ground');assert.ok(tall('Bryderne')<1.7&&box['Bryderne'].max.z-box['Bryderne'].min.z>1.2,'two, one bent over the other');
 assert.ok(tall('L.N. Hvidt')>.35&&tall('L.N. Hvidt')<.8&&Math.abs(foot('L.N. Hvidt'))<.02,'a bust: head and shoulders on the pillar');assert.ok(tall('Vinsugende satyrdreng')<1.2,'a small boy');
 assert.ok(tall('H.C. Ørsted')>2.2&&box['H.C. Ørsted'].min.y<1,'he stands on the plinth, the three women sit on the step at its foot');assert.ok(box['Natalie Zahle'].min.y<.45&&box['Natalie Zahle'].max.y>2.6,'her bust on the pillar, the teacher and the girl at its foot');
 assert.ok(foot('Anders Sandøe Ørsted')>-.02&&h('Anders Sandøe Ørsted')>2.2,'seated on a high plinth');
 // one baking per model and pose; a bust is the top of the standing figure
 const man=lib.models.find(m=>m.name===MONUMENT.who.man),a=bakeFigure(man,'stand:down',b=>POSES.stand(b,'down')),again=bakeFigure(man,'stand:down',()=>{throw Error('not baked twice');});assert.equal(a,again);
 a.computeBoundingBox();assert.ok(a.boundingBox.max.y>1.6&&a.boundingBox.max.y<1.95&&Math.abs(a.boundingBox.min.y)<.05,'a 1.74 m person\'s metres');const bust=bustOf(a);bust.computeBoundingBox();assert.ok(bust.boundingBox.min.y>-.01&&bust.boundingBox.max.y<.7&&bust.index.count<a.index.count*.5);
 assert.equal(bakeFigure({scene:new THREE.Group(),clips:{}},'x',b=>b),null,'a model without a rig: none');
});

test('street furniture standing in a monument\'s foot is left out: the lamp in the base of H.C. Ørsted\'s',()=>{
 const fur=JSON.parse(fs.readFileSync('public/cities/copenhagen/furniture.json','utf8')),items=fur.items||fur,r=monumentFurniture(items,file.items);
 assert.equal(r.dropped,1);assert.equal(r.items.length,items.length-1);const gone=items.find(i=>!r.items.includes(i)),hc=drawn.find(i=>i.name==='H.C. Ørsted');assert.equal(gone.k,'lamp');assert.ok(Math.hypot(gone.x-hc.x,gone.z-hc.z)<1.6,'1.3 m from the monument\'s middle, in its 3.2 m base');
 // the foot turns with the monument; a piece beside it stays
 const m=[{x:0,z:0,kind:'lying',yaw:Math.PI/2}],[w,d]=KINDS.lying({}).plinth; // its long side lies along x when turned a quarter
 assert.equal(monumentFurniture([{k:'bin',x:d/2-.1,z:0}],m).dropped,1);assert.equal(monumentFurniture([{k:'bin',x:0,z:w/2+.6}],m).dropped,0,'beside its long side');assert.equal(monumentFurniture([{k:'bin',x:d/2+.6,z:0}],m).dropped,0);
 assert.equal(monumentFurniture([{k:'bin',x:0,z:0}],[{x:0,z:0,name:'no kind'}]).dropped,0,'a monument that is not drawn takes nothing away');assert.deepEqual(monumentFurniture(null,m),{items:[],dropped:0});
 assert.match(fs.readFileSync('src/main-furniture.js','utf8'),/const p=monumentFurniture\(mapped\.items,data\.monuments\.items\);mapped\.items=p\.items;/);
});

test('wired in: the file with the city, the plinths with the places, the figures when the walkers\' models have come',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),parts=fs.readFileSync('src/main-parts.js','utf8');
 assert.match(parts,/data\.monuments=city\.id==='copenhagen'\?await json\(dataUrl\('monuments\.json'\)\)\.catch\(\(\)=>null\):null;/);
 assert.match(main,/cphMonuments=createMonuments\(data\.monuments\.items,groundAt\);cityModel\.add\(cphMonuments\.group\);addSolids\(cphMonuments\.obstacles\);if\(cphCastFrom\)cphMonuments\.setModels\(cphCastFrom\);/);
 assert.match(main,/if\(city===here\)\{cphCastFrom=here\.id==='copenhagen'\?lib:null;const n=cphCastFrom&&cphMonuments\?cphMonuments\.setModels\(lib\):0;/,'whichever comes first, the plinths or the models');
 assert.match(main,/setBakedPeople\(null\);cphCastFrom=null;/,'not kept from the city before');
 for(const n of Object.values(MONUMENT.who))assert.ok(main.includes(`'${n}'`),n+' is one of the walkers\' models the city loads anyway');
});
