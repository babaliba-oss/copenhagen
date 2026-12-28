// The Round Tower and its square (docs/places/rundetaarn.md). Daniel, 27 Dec 2026: "in front of the roundtower in that
// building there's a passage, and a hotdog stand should be there"; and his standing order to check area by area against
// the street views. The city model gives the tower as a plain drum; src/copenhagen/round-tower.js draws what is on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {TOWER,createRoundTower} from '../src/copenhagen/round-tower.js';

const root='public/cities/copenhagen',T=TOWER,[cx,cz,R]=T.drum,G=1.05,here=[{id:T.id}];
const inside=(r,x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z)&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])c=!c;return c;};
const mesh=(k,n)=>{const m=k.group.children.find(c=>c.name==='Round Tower '+n);assert.ok(m,n);const P=m.geometry.attributes.position;for(let i=0;i<P.count;i++)assert.ok(Number.isFinite(P.getX(i))&&Number.isFinite(P.getY(i))&&Number.isFinite(P.getZ(i)),n+' has no broken corner');m.geometry.computeBoundingBox();return m;};

test('rows of paired windows up the drum, in niches that stand on the model\'s own wall',()=>{
 assert.equal(createRoundTower([{id:'osm-way-1'}],()=>G),null,'only where the tower stands');
 const k=createRoundTower(here,()=>G);assert.equal(k.group.name,'Round Tower');
 assert.equal(T.columns.length,6);assert.ok(T.columns.includes(T.porch.at),'one row is over the porch');
 assert.equal(k.count.windows,(T.columns.length*T.levels-2)*2,'a pair in every niche; none behind the porch, one place taken by the rebus');
 // the drum is the model's (measured from its walls), not the mapped outline's: niches set by that floated on one side and were buried on the other
 const ix=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),part=ix.tiles.flatMap(t=>t.parts).find(p=>p.id==='kk-'+T.id);assert.ok(part&&part.name==='Rundetårn');
 const [x0,z0,x1,z1]=part.bbox;assert.ok(Math.abs((x0+x1)/2-cx)<.6&&Math.abs((z0+z1)/2-cz)<.6,'the drum\'s middle is the model\'s');assert.ok(Math.abs((x1-x0)/2-R)<.35&&Math.abs((z1-z0)/2-R)<.35,'and so is its radius');
 const niche=mesh(k,'niche'),glass=mesh(k,'glass'),NP=niche.geometry.attributes.position,GP=glass.geometry.attributes.position,far=Math.hypot(R+T.niche[2],T.niche[0]/2)+.01;
 for(let i=0;i<NP.count;i++){const r=Math.hypot(NP.getX(i)-cx,NP.getZ(i)-cz);assert.ok(r>R-.3&&r<far,'on the wall, with an edge back into it: '+r.toFixed(2));}
 for(let i=0;i<GP.count;i++)assert.ok(Math.hypot(GP.getX(i)-cx,GP.getZ(i)-cz)>=R+T.niche[2],'the glass before its niche');
 assert.ok(niche.geometry.boundingBox.min.y>=G+T.first-.01&&niche.geometry.boundingBox.max.y<G+T.first+(T.levels-1)*T.pitch+T.niche[1]+.01);assert.ok(G+T.first+(T.levels-1)*T.pitch+T.niche[1]<part.height-6,'under the deck');
 assert.ok(T.pitch>T.niche[1]+.8,'wall between one niche and the next');
 // the lesenes on the model's wall are left clear (they stand up to 0.22 m proud at about 60, 200 and 250 degrees)
 for(const c of T.columns)for(const l of [60,200,250]){const half=Math.atan(T.niche[0]/2/R)*180/Math.PI;assert.ok(Math.abs(c-l)>half+2,`the row at ${c} clears the lesene at ${l}`);}
});

test('the porch faces Købmagergade and Regensen\'s arches; the rebus is over it; nothing is lettered',()=>{
 const k=createRoundTower(here,()=>G),P=T.porch,a=P.at*Math.PI/180,dir=[Math.cos(a),Math.sin(a)];
 const arc=JSON.parse(fs.readFileSync(`${root}/shops.json`,'utf8')).arcades.find(q=>q.look==='brick');assert.ok(arc);assert.ok(dir[0]*arc.out[0]+dir[1]*arc.out[1]<-.97,'it looks straight across the street at the covered walk');
 const mid=[(arc.a[0]+arc.b[0])/2,(arc.a[1]+arc.b[1])/2],front=[cx+dir[0]*P.front,cz+dir[1]*P.front],gap=(mid[0]-front[0])*-arc.out[0]+(mid[1]-front[1])*-arc.out[1];assert.ok(gap>4&&gap<12,'the street between them: '+gap.toFixed(1)+' m');
 assert.ok(P.front>R+.4&&P.front<R+1.4,'it stands out from the drum');assert.ok(P.top>P.eaves+1&&P.eaves>P.arch[1]+1,'a gable over the arch');assert.ok(P.door[0]<P.arch[0]-.8&&P.door[1]<P.arch[1]);
 for(const n of ['render','stone','carved','tablet','dark','rebus','gilt'])mesh(k,n);assert.ok(mesh(k,'dark').material.isMeshBasicMaterial,'the doorway is dark whatever the light');
 const render=mesh(k,'render').geometry.boundingBox;assert.ok(Math.abs(render.max.y-(G+P.top))<.05&&render.min.y<G);
 const o=k.obstacles.find(q=>q.id==='round-tower-porch');assert.ok(o&&inside(o.rings[0],cx+dir[0]*(P.front-.3),cz+dir[1]*(P.front-.3))&&!inside(o.rings[0],cx+dir[0]*(P.front+.4),cz+dir[1]*(P.front+.4)),'solid, as deep as it is drawn');
 const reb=mesh(k,'rebus').geometry.boundingBox,first=G+T.first+T.rebus.level*T.pitch;assert.ok(Math.abs(reb.min.y-first)<.01&&T.rebus.level===T.levels-1,'the top place of the porch\'s row');
 const src=fs.readFileSync('src/copenhagen/round-tower.js','utf8');assert.doesNotMatch(src,/CanvasTexture|fillText|TextGeometry/,'plain bars and plain tablets: no inscription is copied');
 assert.equal(k.count.porches,1);
});

test('on top: a pale deck inside an iron railing, on the model\'s own heights',()=>{
 const k=createRoundTower(here,()=>G),deck=mesh(k,'deck').geometry.boundingBox,iron=mesh(k,'iron').geometry.boundingBox;
 const ix=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),part=ix.tiles.flatMap(t=>t.parts).find(p=>p.id==='kk-'+T.id);assert.equal(part.abs,1,'the model\'s heights are the world\'s');
 assert.ok(deck.min.y===deck.max.y&&Math.abs(deck.min.y-T.deck.y)<1e-3&&T.deck.y>36.8&&T.deck.y<part.height-3,'flat, above the model\'s deck (36.83 to 37.66) and under the observatory\'s top');
 assert.ok(T.deck.r[1]<7.15&&T.deck.r[0]>3.2,'between the observatory\'s wall and the parapet\'s inner face');
 assert.ok(Math.abs(iron.min.y-T.rail.y)<.01&&T.rail.y>T.deck.y+.8&&iron.max.y<T.rail.y+T.rail.h+.05,'the railing stands on the parapet');assert.ok(T.rail.r>T.deck.r[1]&&T.rail.r<R+.5);
});

test('the square: the bronze where the register has it, on a slab, with granite blocks round it, all solid and clear of the walls',()=>{
 const k=createRoundTower(here,()=>G),U=T.sculpture,mon=JSON.parse(fs.readFileSync(`${root}/monuments.json`,'utf8')).items;
 const reg=mon.find(m=>Math.hypot(m.x-U.at[0],m.z-U.at[1])<.3);assert.ok(reg,'the city\'s register has a work at that spot');assert.ok(!reg.kind,'and no figure stands in for it: the bronze is drawn here');
 const b=mesh(k,'bronze').geometry.boundingBox;assert.ok(b.min.y>G+U.slab[2]-.05&&b.max.y<G+2.2,'lying on its slab, no taller than a person');assert.ok(Math.max(b.max.x-b.min.x,b.max.z-b.min.z)>1.6,'a long form');
 assert.equal(k.count.blocks,T.blocks.length);assert.equal(k.obstacles.filter(o=>o.kind==='bench').length,T.blocks.length);const s=k.obstacles.find(o=>o.id==='round-tower-sculpture');assert.ok(s&&inside(s.rings[0],...U.at));
 const arc=JSON.parse(fs.readFileSync(`${root}/shops.json`,'utf8')).arcades.find(q=>q.look==='brick');
 for(const o of k.obstacles){if(o.id==='round-tower-porch')continue;for(const [x,z] of o.rings[0]){assert.ok(Math.hypot(x-cx,z-cz)>R+2,'clear of the tower');assert.ok((x-arc.a[0])*arc.out[0]+(z-arc.a[1])*arc.out[1]>3,'on the square side of the street, not in the covered walk');}
  assert.ok(o.bbox[0]<o.bbox[2]&&o.bbox[1]<o.bbox[3]&&o.height>.3);}
 for(const [x,z] of T.blocks)assert.ok(Math.hypot(x-U.at[0],z-U.at[1])<8&&Math.hypot(x-U.at[0],z-U.at[1])>1.8,'round the bronze, not in it');
});

test('wired in: drawn with the city, the tower in its brick and with no church windows painted across it, Tycho Brahe at its foot',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),detail=fs.readFileSync('src/building-detail.js','utf8');
 assert.match(main,/const rt=createRoundTower\(data\.buildings,groundAt\);if\(rt\)\{cityModel\.add\(rt\.group\);addSolids\(rt\.obstacles\);/);
 const H=JSON.parse(fs.readFileSync(`${root}/house-colours.json`,'utf8')).houses,tower=H['kk-'+T.id],church=H['kk-osm-way-45902028'];
 assert.ok(tower&&tower.windows===false&&/^#[0-9a-f]{6}$/.test(tower.wall));assert.equal(tower.wall,church.wall,'one brick for the tower and the church it stands against');assert.ok(church.windows!==false,'the church keeps its tall windows');
 const [r,g,b]=[1,3,5].map(i=>parseInt(tower.wall.slice(i,i+2),16));assert.ok(r>g&&g>b&&g>r*.72,'yellow-brown, not the dark red it stood in');
 assert.match(detail,/part\.noFacade&&!part\.blank&&\/kirke\|kapel\|tårn\/i\.test\(part\.name\|\|''\)\)f\.windows=churchWindows\(f\)/,'a tower seen to have none gets no church windows');
 const mon=JSON.parse(fs.readFileSync(`${root}/monuments.json`,'utf8')).items,tycho=mon.find(m=>m.id===61629);assert.ok(tycho&&tycho.kind==='bust'&&Math.hypot(tycho.x-cx,tycho.z-cz)<R+4&&Math.hypot(tycho.x-cx,tycho.z-cz)>R,'his bust by the tower\'s wall');
});
