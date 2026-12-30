// "you need to make the castle in gammel strand look like a castle... now it looks like shit" (Daniel, 28 Dec 2026).
// Round 90 (docs/places/christiansborg.md): the palace chapel's temple front and the palace's gateway stood as the
// city's model has them, boxes with windows. src/copenhagen/christiansborg-fronts.js builds them; the chapel's block is
// cut open the way a covered walk is, its front takes no window, and the porch is walked as a raised deck.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {SQUARE_LAMPS,createSquareLanterns,PORTICO,GATEWAY,SLOT_STATUE,statueSolid,porticoFrame,gatewayFrame,porticoCut,openPortico,porticoColumns,porchRing,porchLevels,porchHeight,porchDecks,porchFurniture,createPalaceFronts} from '../src/copenhagen/christiansborg-fronts.js';
import {cutArcades} from '../src/arcade-cut.js';
import {seenColours,notchArcades,roomNotches,setPlaceNotches} from '../src/main-parts.js';
import {stretchFacade,estimateFacades} from '../src/facade-data.js';
import {stretchOf} from '../src/shell-colors.js';

const ROOT='public/cities/copenhagen/',H=JSON.parse(fs.readFileSync(ROOT+'house-colours.json','utf8')),index=JSON.parse(fs.readFileSync(ROOT+'buildings3d-index.json','utf8'));
const partOf=id=>{for(const t of index.tiles)for(const p of t.parts)if(p.id===id){let b=fs.readFileSync(ROOT+t.file);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return {tile:t,part:{...p},array:new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4))};}};
const walls=(array,start,count)=>{const out=[];for(let i=start;i+2<start+count;i+=3){const v=[0,1,2].map(k=>[array[(i+k)*5],array[(i+k)*5+1],array[(i+k)*5+2]]),e=v[1].map((c,j)=>c-v[0][j]),f=v[2].map((c,j)=>c-v[0][j]),n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],l=Math.hypot(...n);if(l>1e-6)out.push({v,ny:n[1]/l});}return out;};
const inside=(x,z,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [xi,zi]=r[i],[xj,zj]=r[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c;}return c;};
const flat=()=>-2;

test('the chapel\'s temple front is the model\'s own block, and it is cut open under the entablature',()=>{
 const {part,array}=partOf(PORTICO.part),F=porticoFrame(),before=walls(array,part.start,part.count);
 assert.ok(Math.abs(F.len-13.37)<.05,'13.4 m wide');assert.ok(Math.abs(F.o[0]-.844)<.01&&Math.abs(F.o[1]+.536)<.01,'it looks north-east onto the square');
 const onFront=t=>Math.abs(t.ny)<.2&&t.v.every(p=>Math.abs(F.O(p[0],p[2]))<.3&&F.S(p[0],p[2])>-.3&&F.S(p[0],p[2])<F.len+.3);
 const face=before.filter(onFront);assert.ok(face.length>=2,'the model has a wall on the front line');assert.ok(Math.min(...face.flatMap(t=>t.v.map(p=>p[1])))<-2&&Math.max(...face.flatMap(t=>t.v.map(p=>p[1])))>13.5,'from the ground to its gable at 13.7');
 const pc=porticoCut();assert.equal(pc.part,PORTICO.part);assert.deepEqual(pc.cut.ends,[PORTICO.cut.depth,PORTICO.cut.depth],'both ends open: one walks in between the corner column and the wall');
 const tile={parts:[part]};assert.equal(openPortico([tile],pc),1);assert.equal(part.arcades.length,1);assert.equal(openPortico([{parts:[{id:'kk-other'}]}],pc),0);
 const cut=cutArcades(array,part,part.arcades);assert.equal(cut.cuts,1);const after=walls(cut.array,cut.start,cut.count),T=PORTICO.cut.top;
 assert.ok(after.filter(onFront).every(t=>Math.min(...t.v.map(p=>p[1]))>=T-.01),'nothing of the front face is left under the cut');assert.ok(after.filter(onFront).length>=1,'the entablature and the gable stay');
 const ceiling=after.filter(t=>Math.abs(t.ny)>.9&&t.v.every(p=>Math.abs(p[1]-T)<.01));assert.equal(ceiling.length,2,'a ceiling at the cut');
 const back=after.filter(t=>Math.abs(t.ny)<.2&&t.v.every(p=>Math.abs(F.O(p[0],p[2])+PORTICO.cut.depth)<.02));assert.equal(back.length,2,'the wall set back');assert.ok(back.every(t=>Math.max(...t.v.map(p=>p[1]))<=T+.01));
 const sides=after.filter(t=>Math.abs(t.ny)<.2&&t.v.every(p=>{const s=F.S(p[0],p[2]),d=F.O(p[0],p[2]);return (Math.abs(s)<.3||Math.abs(s-F.len)<.3)&&d>-PORTICO.cut.depth+.05&&d<.3;})&&Math.max(...t.v.map(p=>p[1]))<T-.5);assert.equal(sides.length,0,'the block\'s two side walls are open under the cut');
});

test('the chapel\'s front takes no window: a stretch seen without one builds no front',()=>{
 const e=H.houses[PORTICO.part],S=e.stretches;assert.equal(S.length,1);assert.equal(S[0].windows,false);assert.deepEqual(S[0].from,PORTICO.wall.from);assert.deepEqual(S[0].to,PORTICO.wall.to);assert.match(e.seen,/photograph before its front/);
 const {part,tile}=partOf(PORTICO.part),t2={...tile,parts:[part]};seenColours([part],H);assert.equal(part.stretches[0].blank,true);estimateFacades({tiles:[t2]});assert.equal(part.stretches[0].facade.blank,true);assert.ok(!part.facade.blank,'the rest of the chapel keeps its rows of windows');
 assert.equal(stretchFacade(part,{...part.stretches[0],blank:false},0).blank,undefined);
 const F=porticoFrame(),on=(a,b)=>stretchOf(part,[a,b,[(a[0]+b[0])/2,(a[1]+b[1])/2]]);
 assert.equal(on(F.at(1,0),F.at(F.len-1,0)),part.stretches[0],'the temple front\'s face, 4.1 m before the wall');assert.equal(on(F.at(0,-.5),F.at(0,-3.5)),part.stretches[0],'its side');assert.equal(on(F.at(-5,-PORTICO.deep),F.at(-1,-PORTICO.deep)),part.stretches[0],'the wall beside it');
 assert.equal(on([199.22,319.65],[217.41,307.68]),null,'the side to the canal keeps its windows');
 const src=fs.readFileSync('src/building-detail.js','utf8');assert.match(src,/if\(!F\.length\|\|spec\.blank\)continue;/,'building-detail.js skips a blank stretch');
});

test('the porch: its outline is notched out of the chapel\'s, and it is walked as a raised deck with six steps',()=>{
 const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(ROOT+'city.pack'))),b={...city.buildings.find(q=>q.id===PORTICO.house)},F=porticoFrame(),mid=F.len/2;assert.ok(b.rings);
 assert.ok(inside(...F.at(mid,-2),b.rings[0]),'the mapped outline has the temple front as part of the house');
 assert.equal(notchArcades([b],[porticoCut().cut]),1);assert.ok(!inside(...F.at(mid,-2),b.rings[0])&&!inside(...F.at(.5,-3.5),b.rings[0])&&!inside(...F.at(F.len-.5,-.5),b.rings[0]),'one can stand anywhere on the porch');assert.ok(inside(...F.at(mid,-PORTICO.cut.depth-1.5),b.rings[0]),'the chapel behind it is solid');
 const D=porchDecks(flat),d=D[0],L=porchLevels(flat);assert.equal(D.length,1);assert.equal(d.id,'slotskirken-porch');assert.equal(L.level,-1);assert.ok(Math.abs(L.rise-1/7)<1e-9,'seven risers of 14 cm');
 const ring=porchRing(),run=PORTICO.steps.n*PORTICO.steps.tread;assert.equal(ring.length,4);for(const [s,o] of [[mid,-2],[1,-3.9],[mid,run-.05]])assert.ok(inside(...F.at(s,o),ring));assert.ok(!inside(...F.at(mid,run+.2),ring)&&!inside(...F.at(-.2,1),ring));
 const hs=[-2,.1,.4,.8,1.1,1.5,1.9].map(o=>d.heightAt(...F.at(mid,o)));assert.equal(hs[0],-1,'the floor');for(let i=1;i<hs.length;i++)assert.ok(Math.abs(hs[i-1]-hs[i]-L.rise)<1e-9,'each step one riser lower');
 assert.ok(hs.at(-1)-flat()<.45,'the lowest step is one a walker steps onto (terrain.js MOUNT)');assert.ok(porchHeight(...F.at(mid,-1),L)-flat()>.45,'and the floor is not, from the side');
 const cols=porticoColumns();assert.equal(cols.length,4);for(const [x,z] of cols)assert.ok(inside(x,z,ring));const [cx,cz]=cols[1],u=F.u;
 assert.equal(d.bars(cx+u[0]*1.2,cz+u[1]*1.2,cx+u[0]*.5,cz+u[1]*.5),true,'a step into a column is refused');assert.equal(d.bars(cx+u[0]*.5,cz+u[1]*.5,cx+u[0]*1.2,cz+u[1]*1.2),false,'a step away from it is not');
 const between=[(cols[1][0]+cols[2][0])/2,(cols[1][1]+cols[2][1])/2];assert.equal(d.bars(between[0]+F.o[0],between[1]+F.o[1],between[0],between[1]),false,'the way in between two columns is free: 2.7 m');
 assert.ok(Math.hypot(cols[1][0]-cols[2][0],cols[1][1]-cols[2][1])-2*PORTICO.columns.r[0]>2.5);
});

test('lamp posts on the steps and beside the lanterns are left out',()=>{
 const F=porticoFrame(),at=(s,o,id)=>{const [x,z]=F.at(s,o);return {id,x,z};},items=[at(3,1,'on the steps'),at(-1.2,2.5,'by the west lantern'),at(F.len+2,2,'by the east lantern'),at(6,8,'out on the pavement'),at(-9,-4,'along the chapel\'s front'),{id:'no place'}];
 assert.equal(porchFurniture(items),3);assert.deepEqual(items.map(i=>i.id),['out on the pavement','along the chapel\'s front','no place']);
});

test('what is built: four Ionic columns, six steps, the gateway\'s four columns, six urns',()=>{
 const r=createPalaceFronts(flat);assert.deepEqual({columns:r.count.columns,steps:r.count.steps,gateColumns:r.count.gateColumns,urns:r.count.urns},{columns:4,steps:6,gateColumns:4,urns:6});
 let tri=0,box=null;r.group.traverse(o=>{if(o.isMesh){tri+=o.geometry.attributes.position.count/3;o.geometry.computeBoundingBox();box=o.geometry.boundingBox;assert.ok(o.geometry.attributes.color,'painted by corner');}});assert.ok(tri>6000&&tri<14000,tri+' triangles');
 assert.ok(box.min.x>222&&box.max.x<312&&box.min.z>292&&box.max.z<420,'between the chapel\'s front and the palace\'s middle');assert.ok(box.max.y>18.9&&box.max.y<19.2,'the chapel\'s top cornice is the highest of it');
 assert.equal(r.obstacles.length,10);assert.equal(r.obstacles.filter(o=>o.kind==='steps').length,1);assert.equal(r.obstacles.filter(o=>o.kind==='column').length,4);assert.equal(r.obstacles.filter(o=>o.kind==='monument').length,1);assert.equal(r.obstacles.filter(o=>o.kind==='lamp').length,2);for(const o of r.obstacles){assert.ok(o.rings[0].length===4&&o.height>.5,o.id);assert.equal(o.bbox.length,4);}
 assert.match(fs.readFileSync('src/main-parts.js','utf8'),/setPlaceNotches\(open\?\[pc\.cut\]:\[\]\)/);
 assert.equal(r.decks.length,1);assert.ok(PORTICO.ridge>13.7&&PORTICO.eaves>=12.1,'the casing clears the model\'s gable (ridge 13.7, eaves 12.1 and 10.2)');assert.ok(PORTICO.cut.top+2<PORTICO.eaves,'an entablature of 2.6 m over the columns');
 const src=fs.readFileSync('src/copenhagen/christiansborg-fronts.js','utf8');assert.ok(!/TextGeometry|CanvasTexture|fillText/.test(src),'no lettering, no pictures: plain shapes');
});

test('the gateway stands on the model\'s own middle block, and the palace\'s ground floor is as high as it',()=>{
 const {part,array}=partOf(GATEWAY.part),F=gatewayFrame(),W=walls(array,part.start,part.count).filter(t=>Math.abs(t.ny)<.2&&Math.max(...t.v.map(p=>p[1]))<GATEWAY.top+.05&&t.v.every(p=>F.S(p[0],p[2])>-.5&&F.S(p[0],p[2])<19&&F.O(p[0],p[2])>-.2&&F.O(p[0],p[2])<3));
 assert.ok(W.length>20,'the block\'s walls end at its flat top, 6.0');
 const plane=(s0,s1,out)=>W.some(t=>t.v.every(p=>Math.abs(F.O(p[0],p[2])-out)<.08)&&Math.min(...t.v.map(p=>F.S(p[0],p[2])))<s0+.1&&Math.max(...t.v.map(p=>F.S(p[0],p[2])))>s1-.1);
 assert.ok(plane(...GATEWAY.bay.s,GATEWAY.bay.out),'the bay between the piers');for(const p of GATEWAY.piers)assert.ok(plane(...p.s,p.out),'a pier');for(const b of GATEWAY.sides)assert.ok(plane(...b.s,b.out),'a side bay');
 const mid=(GATEWAY.bay.s[0]+GATEWAY.bay.s[1])/2;assert.ok(Math.abs(mid-F.len/2)<.05,'the gateway is in the middle of the block');assert.ok(GATEWAY.arch.w<GATEWAY.bay.s[1]-GATEWAY.bay.s[0]-2*GATEWAY.arch.ring+.01,'the arch and its stones fit the bay');
 const e=H.houses[GATEWAY.part],ground=-1.56;assert.ok(Math.abs(e.front.groundStorey-(GATEWAY.top-ground))<.1,'7.6 m: the rough ground floor reaches the balcony');assert.match(e.seen,/photograph on the square, Aug 2016/);
 const S=e.stretches.find(s=>s.windows===false);assert.ok(S,'the block\'s own walls take no window');const d0=F.O(...S.from),d1=F.O(...S.to);assert.ok(Math.abs(d0-d1)<.05&&S.depth<d0-.3,'the palace\'s wall behind keeps its windows: '+d0);for(const p of [...GATEWAY.piers,GATEWAY.bay,...GATEWAY.sides])assert.ok(Math.abs(p.out-d0)<S.depth-.05);
 const p2={...part};seenColours([p2],H);const blank=p2.stretches.find(s=>s.blank),on=(a,b)=>stretchOf(p2,[a,b,[(a[0]+b[0])/2,(a[1]+b[1])/2]]);assert.equal(on(F.at(GATEWAY.bay.s[0],GATEWAY.bay.out),F.at(GATEWAY.bay.s[1],GATEWAY.bay.out)),blank);assert.notEqual(on(F.at(2,0),F.at(16,0)),blank,'the wall over the balcony');
 assert.equal(GATEWAY.first.n,5);assert.ok((GATEWAY.first.n-1)*GATEWAY.first.pitch+GATEWAY.first.w<F.len,'five first-floor windows fit over the block');
});

test('the game cuts the temple front, builds both entrances and takes the porch as a deck',()=>{
 const parts=fs.readFileSync('src/main-parts.js','utf8'),main=fs.readFileSync('src/main.js','utf8'),furn=fs.readFileSync('src/main-furniture.js','utf8');
 const cut=parts.indexOf("const pc=city.id==='copenhagen'?porticoCut():null,open=!!pc&&openPortico(roofIndex.tiles,pc)>0;"),shops=parts.indexOf('shopParts(roofIndex.tiles,data.shops');assert.ok(shops>0&&cut>shops,'after the shops\' step, which sets every part\'s covered walks anew');assert.match(parts,/notchArcades\(data\.buildings,\[pc\.cut\]\)/);
 assert.match(parts,/\.\.\.\(t\.windows===false\?\{blank:true\}:\{\}\)/,'a stretch\'s `windows: false`');
 assert.match(main,/const pf=createPalaceFronts\(groundAt\);cityModel\.add\(pf\.group\);addSolids\(pf\.obstacles\);addRaisedDecks\(pf\.decks\);/);assert.match(furn,/const n=porchFurniture\(mapped\.items\);/);
});

test('the statue on Slotspladsen is solid: fence and plinth held nobody (the 57th helper walked through it)',()=>{
 const s=statueSolid(),lm=fs.readFileSync('src/copenhagen/landmarks.js','utf8');assert.ok(lm.includes(`add(s.frederikV,${SLOT_STATUE.at[0]},${SLOT_STATUE.at[1]},{rot:${SLOT_STATUE.rot}})`),'where and how landmarks.js stands the scan');
 const glb=fs.readFileSync('public/models/statues/frederik-v.glb'),json=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString('utf8')),foot=json.accessors.filter(a=>a.type==='VEC3'&&a.min&&a.max[0]-a.min[0]>3).reduce((b,a)=>[Math.max(b[0],a.max[0],-a.min[0]),Math.max(b[1],a.max[2],-a.min[2])],[0,0]);
 assert.ok(Math.abs(foot[0]-SLOT_STATUE.half[0])<.05&&Math.abs(foot[1]-SLOT_STATUE.half[1])<.05,'the scan\'s own foot with its railing: '+foot);
 assert.equal(s.rings[0].length,4);assert.ok(inside(...SLOT_STATUE.at,s.rings[0])&&inside(331.98,383.54,s.rings[0]),'where the helper\'s walker stood, half a metre from its middle');
 const side=(i)=>Math.hypot(s.rings[0][i][0]-s.rings[0][(i+1)%4][0],s.rings[0][i][1]-s.rings[0][(i+1)%4][1]);assert.ok(Math.abs(side(0)-7.28)<.01&&Math.abs(side(1)-8.32)<.01);
 assert.ok(!inside(330.45,369.54,s.rings[0])&&!inside(329.45,362.01,s.rings[0]),'the square round it stays free');
});

// The 58th helper on ship 258: "The chapel's porch cannot be walked on": the walker climbed the six steps and was held on
// the top one; and the car drove up onto the steps.
test('the porch stays open when the trimmed outlines replace the mapped ones after the boot',async()=>{
 const trim=JSON.parse(fs.readFileSync(ROOT+'collision-trim.json','utf8'))[PORTICO.house],F=porticoFrame(),mid=F.len/2;assert.ok(Array.isArray(trim)&&trim.length>=1,'collision-trim.json has an outline for the chapel: main.js puts it in the mapped one\'s place');
 const ring=Array.isArray(trim[0][0])?trim:[trim],xs=ring[0].map(p=>p[0]),zs=ring[0].map(p=>p[1]),house=()=>({id:PORTICO.house,rings:ring.map(r=>r.map(p=>[...p])),bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]});
 const before=house();assert.ok(inside(...F.at(mid,-2),before.rings[0])&&inside(...F.at(mid,-.5),before.rings[0]),'trimmed, the temple front is still part of the house: where the walker was held');
 assert.equal(roomNotches([]).length,0);assert.equal(setPlaceNotches([porticoCut().cut]),1);try{
  const N=roomNotches([]);assert.equal(N.length,1,'the porch goes with the rooms\' notches');assert.deepEqual(N[0].a,PORTICO.front[0]);
  const b=house();assert.equal(notchArcades([b],[...N]),1);for(const [s,o] of [[mid,-.2],[mid,-2],[2.9,-3.5],[10.5,-1],[.6,-.6],[F.len-.6,-3.6]])assert.ok(!inside(...F.at(s,o),b.rings[0]),'free on the porch at '+s+', '+o);
  assert.ok(inside(...F.at(mid,-PORTICO.cut.depth-1.5),b.rings[0]),'the chapel behind the porch is solid');
 }finally{setPlaceNotches([]);}assert.equal(roomNotches([]).length,0);
 const main=fs.readFileSync('src/main.js','utf8');assert.match(main,/else b\.disabled=true;\}notchArcades\(data\.buildings,\[\.\.\.\(data\.arcades\|\|\[\]\),\.\.\.roomNotches\(data\.shops\)\]\);/,'the step that notches again after the trim takes the rooms\' notches, the porch with them');
});
test('a car\'s nose stops at the steps\' second tread; a walker steps onto the lowest tread clear of the solid',async()=>{
 const {WorldObjects}=await import('../src/world-objects.js'),{TRAVEL_MODES}=await import('../src/player-travel.js'),r=createPalaceFronts(flat),W=new WorldObjects(r.obstacles),F=porticoFrame(),mid=F.len/2,run=PORTICO.steps.n*PORTICO.steps.tread,h=Math.atan2(F.o[0],F.o[1]);
 const steps=r.obstacles.find(o=>o.kind==='steps');assert.ok(steps);assert.ok(PORTICO.steps.car<run-PORTICO.steps.tread-TRAVEL_MODES.walk.halfLength+1e-9,'clear of a walker who stands on the lowest tread');
 const walker={halfWidth:TRAVEL_MODES.walk.halfWidth,halfLength:TRAVEL_MODES.walk.halfLength},P=(s,o)=>{const [x,z]=F.at(s,o);return {x,z,heading:0};};
 assert.equal(W.blocksStep(P(mid,run+.6),P(mid,run-PORTICO.steps.tread/2),walker),null,'from the pavement onto the lowest tread');assert.ok(W.blocksStep(P(mid,run+.6),P(mid,.5),walker),'not in one stride to the top (he is on the deck by then: the game skips the street\'s solids for one who is)');
 const car=o=>{const [x,z]=F.at(mid,o);return {x,z,heading:h};};assert.equal(W.blocksStep(car(8),car(PORTICO.steps.car+2.3+.3)),null,'the car comes up to the steps');assert.ok(W.blocksStep(car(8),car(PORTICO.steps.car+2.3-.3)),'and its nose stops two treads in, not at the top step');
});

test('the lanterns on Slotspladsen: the lighting register\'s sixteen masts on the square each get a stone foot that holds and a copper-roofed head',()=>{
 const L=SQUARE_LAMPS,items=JSON.parse(fs.readFileSync('public/cities/copenhagen/furniture.json','utf8')).items;
 assert.equal(L.at.length,16);
 for(const [x,z] of L.at)assert.ok(items.some(it=>it.k===L.kind&&it.src===L.src&&it.x===x&&it.z===z),`the register's mast at ${x},${z}: the game's own lamp stands there and lights at night`);
 const front=([x,z])=>.8406*x-.5417*z-31,row=L.at.filter(p=>front(p)>6&&front(p)<9);assert.equal(row.length,12,'twelve in a row 7 to 8.4 m before the line of the palace\'s front');
 const r=createSquareLanterns(()=>0);assert.equal(r.count.lanterns,16);assert.equal(r.obstacles.length,16);
 const feet=r.obstacles.filter(o=>o.kind==='lamp-foot');assert.equal(feet.length,16);
 for(const f of feet){assert.ok(f.height>=1.2&&f.height<1.4);const w=f.bbox[2]-f.bbox[0];assert.ok(w>.5&&w<.7,'a foot 60 cm across');}
 assert.ok(L.frame.y<5.42&&L.frame.y+L.frame.h>5.62,'the frame is round the mast\'s own lit head (5.42 m: mapped-furniture.js HEAD)');
 let tri=0;r.group.traverse(o=>{if(o.isMesh)tri+=o.geometry.attributes.position.count/3;});assert.ok(tri>4000&&tri<8000,`${tri} triangles for sixteen lanterns`);
 assert.match(fs.readFileSync('src/main.js','utf8'),/const sl=createSquareLanterns\(groundAt\);cityModel\.add\(sl\.group\);addSolids\(sl\.obstacles\);/);
});
