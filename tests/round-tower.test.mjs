// The Round Tower and its square (docs/places/rundetaarn.md). Daniel, 27 Dec 2026: "in front of the roundtower in that
// building there's a passage, and a hotdog stand should be there"; and his standing order to check area by area against
// the street views. The city model gives the tower as a plain drum; src/copenhagen/round-tower.js draws what is on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {TOWER,createRoundTower,towerDoorCut} from '../src/copenhagen/round-tower.js';
import {cutArcades} from '../src/arcade-cut.js';
import {doorCuts} from '../src/main-parts.js';

const root='public/cities/copenhagen',T=TOWER,[cx,cz,R]=T.drum,G=1.05,here=[{id:T.id}];
const inside=(r,x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z)&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])c=!c;return c;};
const mesh=(k,n)=>{const m=k.group.getObjectByName('Round Tower '+n);assert.ok(m,n);const P=m.geometry.attributes.position;for(let i=0;i<P.count;i++)assert.ok(Number.isFinite(P.getX(i))&&Number.isFinite(P.getY(i))&&Number.isFinite(P.getZ(i)),n+' has no broken corner');m.geometry.computeBoundingBox();return m;};

test('rows of paired windows up the drum, in niches that stand on the model\'s own wall',()=>{
 assert.equal(createRoundTower([{id:'osm-way-1'}],()=>G),null,'only where the tower stands');
 const k=createRoundTower(here,()=>G);assert.equal(k.group.name,'Round Tower');
 assert.equal(T.columns.length,6);assert.ok(T.columns.includes(T.porch.column)&&Math.abs(T.porch.column-T.porch.at)<3,'one row is over the porch');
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
 assert.ok(P.front>P.cut.at+.1&&P.front<P.cut.at+.4,'its front stands a little proud of the model\'s own flat wall');assert.ok(P.back<R-1,'and its sides go back into the drum');assert.ok(P.top>P.eaves+1&&P.eaves>P.arch[1]+1,'a gable over the arch');assert.ok(P.door[0]<P.arch[0]-.8&&P.door[1]<P.arch[1]);
 for(const n of ['render','stone','carved','tablet','dark','rebus','gilt','leaf','fanlight','wash','plinth'])mesh(k,n);assert.ok(mesh(k,'dark').material.isMeshBasicMaterial,'the doorway is dark whatever the light');
 const render=mesh(k,'render').geometry.boundingBox;assert.ok(Math.abs(render.max.y-(G+P.top))<.05&&render.min.y<G);
 const dm=[cx+dir[0]*P.front-dir[1]*P.off,cz+dir[1]*P.front+dir[0]*P.off]; // the doorway's middle: beside the drum's axis
 const o=k.obstacles.find(q=>q.id==='round-tower-porch');assert.ok(o&&inside(o.rings[0],dm[0]-dir[0]*.3,dm[1]-dir[1]*.3)&&!inside(o.rings[0],dm[0]+dir[0]*.4,dm[1]+dir[1]*.4)&&inside(o.rings[0],cx+dir[0]*(P.front-.3),cz+dir[1]*(P.front-.3))&&!inside(o.rings[0],cx+dir[0]*(P.front+.4),cz+dir[1]*(P.front+.4)),'solid, as deep as it is drawn');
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

// Daniel, 28 Dec 2026: "the gates to roundtower should be open and you shouuld see inside, how it goes up"; "can we replicate the
// details of the roundtower entrance?". The porch stands on the model's own flat wall, which is not on the drum's axis.
test('the porch stands on the model\'s flat wall; behind its open doorway that wall is cut out of the tower\'s part',()=>{
 const P=T.porch,a=P.at*Math.PI/180,n=[Math.cos(a),Math.sin(a)],t=[-n[1],n[0]],c=towerDoorCut();assert.equal(c.part,'kk-'+T.id);
 const ix=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8'));let part=null,file=null;for(const q of ix.tiles)for(const p of q.parts)if(p.id===c.part){part=p;file=q.file;}
 let raw=fs.readFileSync(`${root}/${file}`);if(raw[0]===0x1f&&raw[1]===0x8b)raw=zlib.gunzipSync(raw);const arr=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+Math.floor(raw.byteLength/4)*4));
 const SO=p=>[(p[0]-cx)*t[0]+(p[2]-cz)*t[1]-P.off,(p[0]-cx)*n[0]+(p[2]-cz)*n[1]],tris=(A,s0,k)=>{const out=[];for(let i=s0;i+2<s0+k;i+=3)out.push([0,1,2].map(j=>[A[(i+j)*5],A[(i+j)*5+1],A[(i+j)*5+2]]));return out;};
 // the model: one flat wall across the doorway, as wide as the porch, at the cut's own distance from the drum's middle
 const flat=tris(arr,part.start,part.count).filter(v=>v.every(p=>Math.abs(SO(p)[1]-P.cut.at)<.12)&&Math.max(...v.map(p=>p[1]))-Math.min(...v.map(p=>p[1]))>20),ss=flat.flatMap(v=>v.map(p=>SO(p)[0]));
 assert.ok(flat.length>=2&&Math.min(...ss)<-P.cut.w/2&&Math.max(...ss)>P.cut.w/2,'the model has that wall');assert.ok(Math.abs(Math.max(...ss)-Math.min(...ss)-P.w)<.7,'the porch is as wide as it (with the facet beside it that lies in the same plane, 5.55 m): '+(Math.max(...ss)-Math.min(...ss)).toFixed(2));assert.ok(Math.abs((Math.max(...ss)+Math.min(...ss))/2)<.4&&Math.max(...ss)>P.w/2-.15&&Math.max(...ss)<P.w/2+.1,'and ends at its proud corner on the left');
 const r=cutArcades(arr,part,[c.cut]);assert.equal(r.cuts,1);let left=0,over=Infinity;
 for(const v of tris(r.array,r.start,r.count)){const m=v.reduce((q,p)=>q.map((u,j)=>u+p[j]/3),[0,0,0]),[s,o]=SO(m);if(Math.abs(s)<P.door[0]/2+.1&&o>7){if(m[1]<G+P.door[1])left++;over=Math.min(over,...v.map(p=>p[1]));}}
 assert.equal(left,0,'no wall of the model in the doorway');assert.ok(over>G+P.door[1]+.2&&over<G+P.eaves,'cut to above the arch, under the gable');assert.ok(P.cut.w>P.door[0]+.2&&P.cut.w<P.w-1,'wider than the doorway, hidden behind the front');
 assert.equal(c.cut.door,true);{let extra=0;for(const v of tris(r.array,r.start,r.count)){const ys=v.map(p=>p[1]),os=v.map(p=>SO(p)[1]);const mine=v.every(p=>Math.abs(SO(p)[0])<P.cut.w/2+.01)&&Math.max(...ys)<=.38+P.cut.h+.2;if(mine&&Math.max(...ys)-Math.min(...ys)<.01&&Math.max(...os)-Math.min(...os)>2)extra++; /* a ceiling */if(mine&&os.every(o=>o<P.cut.at-2)&&Math.max(...ys)-Math.min(...ys)>2)extra++; /* a wall set back */}assert.equal(extra,0,'a hole and no more: no ceiling and no wall of the cut\'s own in the ramp\'s room');}
 // written onto the part after the shops and walks
 const tiles=[{parts:[{id:c.part,arcades:[{a:[0,0],b:[1,0],out:[0,1],depth:1,h:3}]},{id:'kk-other'}]}];assert.equal(doorCuts(tiles,[c]),1);assert.equal(tiles[0].parts[0].arcades.length,2);assert.equal(doorCuts(tiles,[c]),1);assert.equal(tiles[0].parts[0].arcades.length,2,'once, however often it is written');assert.ok(!tiles[0].parts[1].arcades);
 const parts=fs.readFileSync('src/main-parts.js','utf8'),main=fs.readFileSync('src/main.js','utf8');assert.ok(parts.indexOf('doorCuts(roofIndex.tiles,[towerDoorCut()])')>parts.indexOf('shopParts(roofIndex.tiles,data.shops,{arcades:data.arcades})'),'after shopParts, which sets a part\'s walks afresh');
 assert.match(main,/roundTowerDoor=rt\.door/);assert.match(main,/p\.id===roundTowerDoor\.part\)roundTowerDoor\.state=part\.occlusion/);
});

test('the doorway: open leaves under a fanlight; the inside is drawn only while the tower\'s detailed build is; otherwise it is dark before the wall',()=>{
 const k=createRoundTower(here,()=>G),P=T.porch,I=P.inside,a=P.at*Math.PI/180,n=[Math.cos(a),Math.sin(a)],t=[-n[1],n[0]],SO=(x,z)=>[(x-cx)*t[0]+(z-cz)*t[1]-P.off,(x-cx)*n[0]+(z-cz)*n[1]];
 const lod=k.group.getObjectByName('Round Tower doorway'),inner=k.group.getObjectByName('Round Tower inside'),far=k.group.getObjectByName('Round Tower doorway from afar');assert.ok(lod?.isLOD&&inner&&far);assert.equal(k.door.part,'kk-'+T.id);
 const near={position:lod.position.clone().add({x:n[0]*6,y:0,z:n[1]*6})},off={position:lod.position.clone().add({x:n[0]*(I.near+5),y:0,z:n[1]*(I.near+5)})};
 lod.update(near);assert.ok(!inner.visible&&far.visible,'nothing known of the part: dark');k.door.state={detailed:false};lod.update(near);assert.ok(!inner.visible&&far.visible,'the plain shell is drawn: dark');
 k.door.state.detailed=true;lod.update(near);assert.ok(inner.visible&&!far.visible,'the detailed build: the inside');lod.update(off);assert.ok(!inner.visible&&far.visible,'not from far off');
 // what is seen whether or not the wall is cut stands before the model's wall; the dark doorway too
 const before=(name,by)=>{const m=mesh(k,name),Q=m.geometry.attributes.position;let lo=Infinity;for(let i=0;i<Q.count;i++){const [s,o]=SO(Q.getX(i)+by[0],Q.getZ(i)+by[1]);if(Math.abs(s)<P.door[0]/2+.01)lo=Math.min(lo,o);}return lo;};
 assert.ok(before('fanlight',[0,0])>P.cut.at+.05&&before('fanlight',[0,0])<P.front);const dark=before('dark',[0,0]);assert.ok(dark>P.cut.at+.02&&dark<before('fanlight',[0,0]),'the dark doorway: before the wall, behind the fanlight');
 // the inside: everything within the drum, behind the front; the ramp rises to the left of one who looks in (toward larger angles)
 for(const name of ['in-wash','in-wash2','in-setts','in-glow','in-iron','in-dim']){const m=mesh(k,name),Q=m.geometry.attributes.position;for(let i=0;i<Q.count;i++){const x=Q.getX(i),z=Q.getZ(i),r=Math.hypot(x-cx,z-cz),[s,o]=SO(x,z);assert.ok(r<=I.r[1]+.02||(Math.abs(s)<=P.door[0]/2+.01&&o<=P.front+.46),name+': in the drum or in the passage');assert.ok(r>=I.r[0]-.02,'outside the core');}}
 const floor=mesh(k,'in-setts').geometry.attributes.position;let lo=[Infinity,0],hi=[-Infinity,0];for(let i=0;i<floor.count;i++){const y=floor.getY(i),ang=(Math.atan2(floor.getZ(i)-cz,floor.getX(i)-cx)*180/Math.PI+360)%360;if(y<lo[0])lo=[y,ang];if(y>hi[0])hi=[y,ang];}
 assert.ok(lo[0]>G+.01&&lo[0]<G+.06,'a threshold from the paving');{let level=0,n=0;for(let i=0;i<floor.count;i++){const y=floor.getY(i);if(Math.abs(y-(G+.12))<.001)level++;n++;}assert.ok(level>n*.2,'then a level floor 0.12 m over the highest ground under the tower');}assert.ok(hi[0]-lo[0]>1.2&&hi[1]>P.at+120,'and rises to the left: '+(hi[0]-lo[0]).toFixed(2)+' m by '+hi[1].toFixed(0)+' degrees');assert.ok(I.rise>.6&&I.rise<.9,'about 4.6 m a turn');
 assert.ok(mesh(k,'in-glow').material.isMeshBasicMaterial&&mesh(k,'in-wash').material.emissiveIntensity>.1,'lit from within: the tower shades it all day');
});

test('the drum\'s foot is a pale plinth, clear of the porch and of the church, proud of the model\'s lesenes',()=>{
 const k=createRoundTower(here,()=>G),L=T.plinth,P=T.porch,m=mesh(k,'plinth'),Q=m.geometry.attributes.position;assert.ok(Math.abs(m.geometry.boundingBox.max.y-(G+L.h+.2))<.01&&L.h>2&&L.h<2.6);
 for(let i=0;i<Q.count;i++){const r=Math.hypot(Q.getX(i)-cx,Q.getZ(i)-cz);assert.ok(r>R-.31&&r<R+L.proud[1]+.01);}
 const half=Math.atan2(P.w/2,P.front)*180/Math.PI,mid=P.at+Math.atan2(P.off,P.front)*180/Math.PI;for(const [u,v,w] of L.arcs){assert.ok(v>u&&(v<=mid-half+.5||u>=mid+half-.5),'not across the porch');assert.ok(u>=25&&v<=247,'not where the church stands against the tower');assert.ok(L.proud[w]>(w?.22:.1));}
 for(const l of [60,200,250]){const arc=L.arcs.find(([u,v])=>l>=u&&l<=v);assert.ok(!arc||arc[2]===1,'a wider foot under the lesene at '+l);}
});

