import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {validateFacades,normaliseFacade,storeyBands,storeyStyle,attachFacades,applyFacadeHeights,facadeFor,unknownHeight} from '../src/facade-data.js';
import {createFacade,bays} from '../src/facade-renderer.js';
import {analyseBuilding,createModelledBuilding} from '../src/building-detail.js';
import {streetLine,alongStreet,frontingBuildings,photosShowing,pickPhotos} from '../src/facade-photos.js';

// A footprint extruded the way scripts/city-build.mjs does it: x east, z south, 5 floats per vertex.
function extrude(ring,h){
 const v=[],top=h+.12;
 for(let i=1;i<ring.length;i++){const [x0,z0]=ring[i-1],[x1,z1]=ring[i];v.push(x0,.12,z0,0,0, x1,.12,z1,1,0, x1,top,z1,1,1, x0,.12,z0,0,0, x1,top,z1,1,1, x0,top,z0,0,1);}
 const [a,b,c,d]=ring;for(const p of [a,c,b,a,d,c])v.push(p[0],top,p[1],0,0);
 return new Float32Array(v);
}
const RING=[[0,0],[0,10],[24,10],[24,0],[0,0]]; // clockwise in x/z: walls face outwards
const part=(extra={})=>({id:'osm-way-1',bbox:[0,0,24,10],height:16,start:0,count:RING.length*6-6+6,ratu:undefined,texture:null,...extra});
const SPEC={schemaVersion:1,buildings:{'osm-way-1':{storeys:5,wall:'#c86432',roof:'#203040',windows:{pitch:2.5},ground:{type:'shops',band:'#101010'},evidence:{photos:[{id:'123',captured:'2020-06-15'}],confidence:.5}}}};

test('the committed façade files are valid and only describe real buildings',()=>{
 const data=JSON.parse(readFileSync(new URL('../cities/tampere/facades.json',import.meta.url)));
 assert.deepEqual(validateFacades(data),[]);
 const ids=new Set(JSON.parse(readFileSync(new URL('../public/cities/tampere/buildings3d-index.json',import.meta.url))).tiles.flatMap(t=>t.parts.map(p=>p.id)));
 for(const id of [...Object.keys(data.buildings),...data.groups.flatMap(g=>g.ids)])assert.ok(ids.has(id),`${id} is not a Tampere building`);
 // Words and numbers only: no embedded images.
 assert.doesNotMatch(JSON.stringify(data),/data:image|base64/);
 for(const v of data.views)assert.ok(Number.isFinite(v.x)&&Number.isFinite(v.z)&&v.heading>=0&&v.heading<360);
});

test('validation catches bad colours, shapes, storeys and missing evidence',()=>{
 assert.deepEqual(validateFacades(SPEC),[]);
 const bad={schemaVersion:1,buildings:{a:{wall:'beige',storeys:2.5,windows:{shape:'round'},ground:{type:'mall'}}},groups:[{ids:[],facade:{wall:'#ffffff',evidence:{photos:[],confidence:2}}}]};
 const errors=validateFacades(bad).join('\n');
 for(const want of ['wall','storeys','shape','ground.type','evidence.photos','groups[0].ids','confidence'])assert.match(errors,new RegExp(want.replace(/[[\]]/g,'\\$&')));
 assert.ok(validateFacades(null).length&&validateFacades({schemaVersion:2,buildings:{}}).length);
});

test('defaults, storey bands and per-storey styles',()=>{
 const s=normaliseFacade({wall:'#ffffff',storeys:4,groundStorey:4,storeyWindows:{'-1':{shape:'ribbon'},2:{shape:'arch'}}},16);
 assert.equal(s.height,16);assert.equal(s.windows.shape,'rect');assert.equal(s.ground.type,'shops');
 const bands=storeyBands(s,16);assert.equal(bands.length,4);assert.deepEqual([bands[0].y0,bands[0].y1],[0,4]);
 assert.ok(bands.at(-1).y1<=16);for(let i=1;i<bands.length;i++)assert.equal(bands[i].y0,bands[i-1].y1);
 assert.equal(storeyStyle(s,2,4).shape,'arch');assert.equal(storeyStyle(s,3,4).shape,'ribbon');assert.equal(storeyStyle(s,1,4).shape,'rect');
 assert.equal(normaliseFacade({wall:'#ffffff'},10).storeys,3);
 assert.equal(bays(0,10,2.5).length,3);assert.deepEqual(bays(0,1,2.5),[]);
});

test('groups and height fixes attach to building parts and survive tile reloads',()=>{
 const index={tiles:[{parts:[part(),{...part(),id:'osm-way-2',height:10}]}]};
 const data={...SPEC,groups:[{ids:['osm-way-2'],facade:{height:3,storeys:1,material:'glass',wall:'#808080',evidence:{photos:[],confidence:.3}}}]};
 assert.equal(facadeFor(data,'osm-way-2').height,3);
 assert.equal(attachFacades(index,data),2);
 const shelter=index.tiles[0].parts[1];shelter.start=0;shelter.count=RING.length*6;
 for(let reload=0;reload<2;reload++){
  const a=extrude(RING,10),foot=Math.min(...a.filter((_,i)=>i%5===1)),top=Math.max(...a.filter((_,i)=>i%5===1));applyFacadeHeights(a,[shelter]);
  assert.ok(Math.abs(Math.max(...a.filter((_,i)=>i%5===1))-(foot+(top-foot)*.3))<.01,'roof lowered to the described height (stretched from its foot)');
  assert.ok(Math.abs(Math.min(...a.filter((_,i)=>i%5===1))-foot)<1e-6,'the foot stays on the ground');
 }
 assert.equal(shelter.height,3);
});

test('an OpenStreetMap shed of unknown height is no 10 m pillar',()=>{
 const R=[[0,0],[0,3],[3,3],[3,0],[0,0]],shed={id:'osm-way-9',bbox:[0,0,3,3],height:10,start:0,count:R.length*6};
 for(let reload=0;reload<2;reload++){const a=extrude(R,10);applyFacadeHeights(a,[shed]);const ys=a.filter((_,i)=>i%5===1);assert.ok(Math.abs(Math.max(...ys)-Math.min(...ys)-3)<.01);}
 assert.equal(shed.height,3);
 assert.equal(unknownHeight({id:'osm-way-9',bbox:[0,0,6,4],height:10}),6);
 for(const p of [{id:'kk-osm-way-9',bbox:[0,0,3,3],height:10},{id:'osm-way-9',bbox:[0,0,3,3],height:12},{id:'osm-way-9',bbox:[0,0,24,3],height:10}])assert.equal(unknownHeight(p),null); // measured, tagged, or long enough for 10 m
});

test('described buildings get coloured walls, real window bays, shop glazing and roof colour',()=>{
 const p=part();attachFacades({tiles:[{parts:[p]}]},SPEC);
 const array=extrude(RING,16),result=createModelledBuilding(array,p,null,null);
 // Untextured: shell, glass and relief are one combined mesh (one draw call per building).
 const detail=result.meshes.filter(m=>m.userData.role==='facade');
 assert.equal(detail.length,1,'one combined facade mesh');assert.equal(result.meshes.filter(m=>m.userData.role==='facade-detail').length,0);
 assert.ok(result.meshes.find(m=>m.userData.role==='facade').geometry.attributes.aGlass.array.some(v=>v===1),'glass flagged in the facade mesh');
 assert.ok(result.meshes.every(m=>m.userData.role==='facade-detail'||!m.userData.provisional),'no provisional placeholder bays');
 // 4 upper storeys × bays on two 24 m and two 10 m walls, plus shop bays at street level.
 const upper=4*(2*bays(0,24,2.5).length+2*bays(0,10,2.5).length);
 assert.ok(result.windows>=upper&&result.windows<=upper+40,`windows ${result.windows}`);
 const wall=new THREE.Color('#c86432'),facade=result.meshes.find(m=>m.userData.role==='facade').geometry.attributes.color;
 const hasColour=(c,arr=facade.array)=>{for(let i=0;i<arr.length;i+=3)if(Math.abs(arr[i]-c.r)<1e-6&&Math.abs(arr[i+1]-c.g)<1e-6&&Math.abs(arr[i+2]-c.b)<1e-6)return true;return false;};
 assert.ok(hasColour(wall),'wall colour applied');
 const roof=new THREE.Color('#203040'),cols=facade.array;let roofed=false;for(let i=0;i<cols.length;i+=3)if(Math.abs(cols[i]-roof.r)<1e-6&&Math.abs(cols[i+1]-roof.g)<1e-6&&Math.abs(cols[i+2]-roof.b)<1e-6){roofed=true;break;}
 assert.ok(roofed,'roof colour applied (roof is part of the combined shell)');
 for(const m of detail){const pos=m.geometry.attributes.position.array;assert.ok(pos.every(Number.isFinite));m.geometry.computeBoundingBox();const b=m.geometry.boundingBox;
  assert.ok(b.min.y>=-.01&&b.max.y<=16.6&&b.min.x>-2.5&&b.max.x<26.5,'details stay on the building');
  assert.ok(b.min.x<-.01&&b.max.x>24.01&&b.min.z<-.01&&b.max.z>10.01,'details sit on the outside of the walls');}
 const tris=detail.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0);assert.ok(tris<result.windows*70,`cheap: ${tris} triangles (shell, deep surrounds, sills and hoods included)`);
});

test('missing data keeps the provisional look; glass and ribbon styles render',()=>{
 const plain=createModelledBuilding(extrude(RING,16),part(),null,null);
 assert.ok(!plain.meshes.some(m=>m.userData.role==='facade-detail'));
 assert.ok(plain.meshes.some(m=>m.userData.provisional),'provisional bays as before');
 const faces=analyseBuilding(extrude(RING,16),part(),null).faces;
 const ribbon=createFacade(faces,normaliseFacade({wall:'#ffffff',storeys:5,windows:{shape:'ribbon'}},16));
 const glass=createFacade(faces,normaliseFacade({wall:'#ffffff',storeys:1,material:'glass',windows:{shape:'none'},height:3},3));
 assert.ok(ribbon.glass&&ribbon.windows>0&&glass.glass&&glass.windows>0);
 assert.equal(createFacade([],normaliseFacade({wall:'#ffffff'},10)).glass,null);
});

test('photo matching: street line, views, buildings shown and spacing',()=>{
 const road=(x0,x1)=>({rings:[[[x0,-5],[x1,-5],[x1,5],[x0,5],[x0,-5]]]});
 const line=streetLine([road(0,50),road(100,150),road(50,100)]);
 assert.deepEqual(line.map(p=>p[0]),[25,75,125]);
 const at=alongStreet(line,60,8,90);assert.equal(at.offset,8);assert.equal(at.view,'forward');
 assert.equal(alongStreet(line,60,0,270).view,'backward');assert.equal(alongStreet(line,60,0,0).view,'left');
 // A building south of the street (larger z) with its front wall facing north.
 const fronting=frontingBuildings([{id:'b',rings:[[[40,12],[80,12],[80,30],[40,30],[40,12]]],height:12},{id:'far',rings:[[[40,80],[80,80],[80,90],[40,90],[40,80]]],height:12}],line);
 assert.deepEqual(fronting.map(b=>b.id),['b']);assert.equal(fronting[0].front.facing,0);
 const photos=[{id:'sees',x:60,z:-4,heading:180,captured:'2020-06-01'},{id:'away',x:60,z:-4,heading:0,captured:'2020-06-01'},{id:'behind',x:60,z:40,heading:0,captured:'2020-06-01'}];
 assert.deepEqual(photosShowing(fronting[0],photos).map(p=>p.id),['sees']);
 const many=[0,10,20,40].map((s,i)=>({id:String(i),s,view:'forward',captured:i===1?'2024-07-01':'2015-07-01',hourUtc:10}));
 assert.deepEqual(pickPhotos(many,{spacing:35}).map(p=>p.id),['1','3']);
});

test('a tall building gets an estimated front; a mast, a chimney and a church tower stay plain',async()=>{
 // Parts over 60 m had none: Christiansborg (98 m to the top of its tower), the Town Hall and the tall hotels stood as
 // blank walls, close up and from the bridge.
 const {estimateFacades}=await import('../src/facade-data.js');
 const part=(id,height,w,extra={})=>({id,height,bbox:[0,0,w,w*2],color:[.6,.6,.6],roofColor:[.3,.4,.35],count:100,...extra});
 const index={tiles:[{parts:[part('palace',98,250),part('hotel',70,24),part('chimney',80,6),part('tower',90,20,{name:'Nikolaj Kunsthal'}),part('house',18,12),part('church',70,30,{noFacade:true})]}]};
 estimateFacades(index);const [palace,hotel,chimney,tower,house,church]=index.tiles[0].parts;
 assert.ok(palace.facade?.estimated&&hotel.facade?.estimated&&house.facade?.estimated);
 assert.equal(chimney.facade,undefined);assert.equal(tower.facade,undefined);assert.equal(church.facade,undefined);
 assert.equal(palace.facade.ground.type,'solid','no shop fronts guessed onto a palace');assert.ok(!palace.facade.balconies);
 assert.ok(hotel.facade.storeys>=16&&hotel.facade.storeys<=28,`${hotel.facade.storeys} storeys`);
});

test('a building under 4 m gets a quiet front of its own: a door, a roof edge, and windows from 3.2 m',async()=>{
 // sheds, garages, kiosks and small houses of unknown height stood as blank boxes (2,035 inside today's Copenhagen)
 const {estimateFacades,SMALL_FRONT}=await import('../src/facade-data.js');const {createFacade}=await import('../src/facade-renderer.js');const THREE=await import('three');
 const part=(id,height,extra={})=>({id,height,bbox:[0,0,6,4],color:[.9,.85,.7],roofColor:[.35,.37,.4],count:36,...extra});
 const index={tiles:[{parts:[part('shed',2.6),part('lodge',3.4),part('wall',1.2),part('house',9),part('tower',3,{noFacade:true}),part('stall',2.4)]}]};
 assert.equal(estimateFacades(index,{era:1760}),4);const [shed,lodge,wall,house,tower,stall]=index.tiles[0].parts;
 assert.ok(shed.facade.small&&lodge.facade.small&&stall.facade.small&&shed.facade.storeys===1&&shed.facade.height===2.6);assert.equal(wall.facade,undefined,'under 1.6 m: a wall, a bin box');assert.equal(tower.facade,undefined);assert.ok(house.facade.estimated&&!house.facade.small);
 assert.ok(SMALL_FRONT.below===4&&SMALL_FRONT.windowsFrom===3.2,'3.2 m is where the far shell starts its one row of windows (facade-grain.js)');
 assert.match((await import('node:fs')).readFileSync(new URL('../src/facade-grain.js',import.meta.url),'utf8'),/step\(3\.2,vRel\.y\)\*\(1\.-tall\)/);
 // the four walls of a 6 x 4 m box as analyseBuilding gives them: s along the wall, y up, d the wall's distance out
 const face=(w,h,nx,nz,d)=>({normal:{x:nx,y:0,z:nz},d,s0:0,s1:w,y0:0,y1:h,triangles:[{local:[[0,0],[w,0],[w,h]]},{local:[[0,0],[w,h],[0,h]]}]});
 const built=p=>createFacade([face(4,p.height,1,0,3),face(6,p.height,0,1,2),face(4,p.height,-1,0,3),face(6,p.height,0,-1,2)],p.facade);
 const doors=(r,p)=>{const c=new THREE.Color(p.facade.door),pos=r.relief.attributes.position,col=r.relief.attributes.color,at=[];for(let i=0;i<pos.count;i++)if(Math.abs(col.getX(i)-c.r)<1e-4&&Math.abs(col.getY(i)-c.g)<1e-4&&Math.abs(col.getZ(i)-c.b)<1e-4)at.push([pos.getX(i),pos.getY(i),pos.getZ(i)]);return at;};
 const a=built(shed),b=built(lodge);
 assert.equal(a.windows,0);assert.equal(a.glass,null,'no glass under 3.2 m');assert.ok(b.windows>=4&&b.glass,`${b.windows} windows`);
 for(const [r,p] of [[a,shed],[b,lodge]]){const d=doors(r,p);assert.equal(d.length,6,'one door leaf');
  assert.ok(d.every(v=>Math.abs(Math.abs(v[2])-2.07)<.011&&v[0]>.3&&v[0]<5.7&&v[1]>=0&&v[1]<=2.03),'in a 6 m wall, whole, 2 m high at most');
  const pos=r.relief.attributes.position;let top=-Infinity,low=Infinity;for(let i=0;i<pos.count;i++){top=Math.max(top,pos.getY(i));low=Math.min(low,pos.getY(i));}
  assert.ok(top<=p.height+.001&&top>p.height-.05&&low>=0,`the roof edge ends at the wall's top (${top})`);}
 assert.equal(doors(built({...stall,height:1.8,facade:{...stall.facade,height:1.8}}),stall).length,0,'no door in a wall too low for one');
});

test('a window\'s surround carries no faces that cannot be seen',async()=>{
 // jambs without their top and bottom ends, the head without its top: 10 of a window's 58 triangles
 const {createFacade,FaceFrame}=await import('../src/facade-renderer.js');const src=(await import('node:fs')).readFileSync(new URL('../src/facade-renderer.js',import.meta.url),'utf8');
 assert.match(src,/const jamb=.*i\.slice\(0,12\),\.\.\.i\.slice\(24,30\)/);assert.match(src,/const head=.*i\.slice\(0,12\),\.\.\.i\.slice\(18,30\)/);
 assert.match(src,/for\(const dx of \[-1,1\]\)jamb\(F,B,s\+dx\*\(w\/2\+\.07\),sideY,0,\.14,sideH\+\.14,\.16,c\.surround\);\n   if\(!arch\)head\(/);
 assert.ok(typeof createFacade==='function'&&typeof FaceFrame==='function');
});

test('a wall whose triangles fall either side of a face bin\'s edge is one face on an estimated front; a stepped front and a measured part keep their faces',()=>{
 // a gable end 4.5 m wide: the wall up to the eaves at z = 0.09, the gable's triangle 4 cm off it at z = 0.13 (d*5 rounds to 0 and to 1).
 // Two faces, neither whole under a window in the middle: the pavilions at 439,-611 stood with a blank gable (2026-12-25).
 const wall=[0,0,.09,0,0, 4.5,0,.09,1,0, 4.5,4,.09,1,1, 0,0,.09,0,0, 4.5,4,.09,1,1, 0,4,.09,0,1],gable=[0,4,.13,0,0, 4.5,4,.13,1,0, 2.25,5.5,.13,.5,1];
 const array=new Float32Array([...wall,...gable]),p=extra=>({id:'kk-gable',bbox:[0,0,4.5,.2],height:5.5,start:0,count:9,texture:null,...extra});
 assert.equal(analyseBuilding(array,p(),null).faces.length,2,'a measured part: the faces as the bins have them');
 const joined=analyseBuilding(array,p({facade:{estimated:true}}),null).faces;assert.equal(joined.length,1,'an estimated front: one wall');
 assert.equal(joined[0].triangles.length,3);assert.ok(Math.abs(joined[0].s1-joined[0].s0-4.5)<1e-6&&Math.abs(joined[0].y1-5.5)<1e-6);
 const stepped=new Float32Array([...wall,...gable.map((v,i)=>i%5===2?.29:v)]);assert.equal(analyseBuilding(stepped,p({facade:{estimated:true}}),null).faces.length,2,'20 cm apart is two walls');
});

test('a one-storey front of 4 m and more gets one street door for the whole part and a window on each other wall',async()=>{
 const {estimatedFacade}=await import('../src/facade-data.js');
 const ring=[[0,0],[0,4.6],[4.6,4.6],[4.6,0],[0,0]],array=extrude(ring,4.6),p={id:'kk-pavilion',bbox:[0,0,4.6,4.6],height:4.6,start:0,count:30,texture:null,color:[.8,.78,.7],roofColor:[.5,.2,.15]};
 p.facade=estimatedFacade(p);assert.equal(p.facade.storeys,1);assert.equal(p.facade.ground.type,'solid');
 const faces=analyseBuilding(array,p,null).faces,walls=faces.filter(f=>Math.abs(f.normal.y)<=.12&&f.s1-f.s0>4);assert.equal(walls.length,4);
 const r=createFacade(faces,p.facade);assert.equal(r.windows,3,'three walls with a window, the fourth with the door'); // 4 and no door before
 const door=new THREE.Color(p.facade.door),col=r.relief.attributes.color;let leaves=0;for(let i=0;i<col.count;i++)if(Math.abs(col.getX(i)-door.r)<1e-4&&Math.abs(col.getY(i)-door.g)<1e-4&&Math.abs(col.getZ(i)-door.b)<1e-4)leaves++;
 assert.ok(leaves>0,'a door leaf in the door\'s colour');
});

test('a curved wall of narrow facets gets windows laid along the curve; a short rounded corner and pilasters do not',async()=>{
 const {estimatedFacade}=await import('../src/facade-data.js'),{curvedWalls,CURVE}=await import('../src/facade-renderer.js');
 // walls only, 11 m high (three storeys), along a line in x/z
 const H=11,facesOf=line=>{const v=[];for(let i=1;i<line.length;i++){const [x0,z0]=line[i-1],[x1,z1]=line[i];v.push(x0,0,z0,0,0, x1,0,z1,1,0, x1,H,z1,1,1, x0,0,z0,0,0, x1,H,z1,1,1, x0,H,z0,0,1);}
  const xs=line.map(q=>q[0]),zs=line.map(q=>q[1]),p={id:'kk-curve',bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:H,start:0,count:(line.length-1)*6,texture:null,color:[.8,.78,.7],roofColor:[.5,.2,.15]};
  p.facade=estimatedFacade(p);return {faces:analyseBuilding(new Float32Array(v),p,null).faces,spec:p.facade};};
 // a straight wall of 12 m, a quarter round of 20 facets of 0.8 m (16 m: the round end of the block at -204,1128 stood blank, 2026-12-25), a straight wall of 12 m
 const R=16/(Math.PI/2),line=[[R,-12]];for(let i=0;i<=20;i++){const a=i*Math.PI/40;line.push([R*Math.cos(a),R*Math.sin(a)]);}line.push([-12,R]);
 const {faces,spec}=facesOf(line),narrow=faces.filter(f=>f.s1-f.s0<CURVE.facet);assert.equal(spec.storeys,3);assert.equal(faces.length,22);assert.equal(narrow.length,20);
 const bent=curvedWalls(faces,spec.windows.pitch,spec.windows.width),bays=[...bent.values()].filter(b=>b.bay);
 assert.equal(bent.size,20,'every facet of the curve is in the chain');assert.equal(bays.length,Math.round(16/spec.windows.pitch),'a bay every window pitch along it');
 for(const b of bays)assert.ok(b.width<=.8-.12+1e-6&&b.width>=.5,`as wide as its facet lets it be (${b.width})`);
 const straight=createFacade(faces.filter(f=>f.s1-f.s0>=CURVE.facet),spec).windows,all=createFacade(faces,spec).windows;
 const floors=spec.storeys-(spec.ground.type==='solid'?0:1); // the ground floor too where the front has windows there, not across shop fronts
 assert.equal(all,straight+bays.length*floors,`${all} windows with the curve, ${straight} on the two straight walls: one a bay on each of ${floors} floors`);
 assert.equal(createFacade(faces,{...spec,ground:{type:'shops',band:'#2e3134'}}).windows-createFacade(faces.filter(f=>f.s1-f.s0>=CURVE.facet),{...spec,ground:{type:'shops',band:'#2e3134'}}).windows,bays.length*2,'two upper floors over shop fronts');
 // five facets, 4 m in all: a rounded street corner stays plain
 const corner=[];for(let i=0;i<=5;i++){const a=i*Math.PI/10,r=4/(Math.PI/2);corner.push([r*Math.cos(a),r*Math.sin(a)]);}
 assert.equal(curvedWalls(facesOf(corner).faces,2.6,1.1).size,0,'under 6 m');
 // pilasters: narrow faces square on to the wall between them are no curve
 const pil=[[0,0]];for(let i=0;i<8;i++){const x=i*1.2;pil.push([x+.6,0],[x+.6,.4],[x+1.2,.4],[x+1.2,0]);}
 assert.equal(curvedWalls(facesOf(pil).faces,2.6,1.1).size,0,'faces that meet at a right angle');
 // a measured front is laid out as it is described: no bays of the game's own on its curve
 const measured=createFacade(faces,{...spec,estimated:false}).windows;assert.equal(measured,createFacade(faces.filter(f=>f.s1-f.s0>=CURVE.facet),{...spec,estimated:false}).windows);
});
test('a lit shop window shows what the shop sells: pieces inside the pane, just before the glass; a dark one shows nothing',async()=>{
 // "in norreport avoid blank bases, make shops" (Daniel, 25 Dec 2026); the test car's pictures showed dark empty windows on most streets
 const {display,DISPLAY}=await import('../src/facade-renderer.js');
 const run=(s,base,w,h)=>{const list=[],F={place:(g,ss,y,e)=>{g.userData={s:ss,y,e};return g;}},G={add:(g,col)=>list.push({w:g.parameters.width,h:g.parameters.height,...g.userData,col})};return {n:display(F,G,s,base,w,h),list};};
 let lit=0,dark=0,pieces=0;const kinds=new Set();
 for(let i=0;i<400;i++){const s=3+i*2.37,base=.45+(i%5)*.3,w=1.2+(i%7)*.35,h=2.2+(i%3)*.3,{n,list}=run(s,base,w,h);assert.equal(n,list.length);
  if(!n){dark++;continue;}lit++;pieces+=n;kinds.add(n);
  for(const q of list){assert.ok(q.s-q.w/2>=s-w/2+DISPLAY.inset-1e-6&&q.s+q.w/2<=s+w/2-DISPLAY.inset+1e-6,`inside the pane across (${q.s},${q.w} in ${s},${w})`);assert.ok(q.y-q.h/2>=base-1e-6&&q.y+q.h/2<=base+h*.75,'in the lower part of the glass: the top keeps the sky\'s reflection');assert.ok(q.e>.08&&q.e<.1,'a few millimetres before the glass (the pane stands 8 cm proud)');assert.ok(q.col&&q.col.isColor);}}
 assert.ok(lit>280&&dark>30,`most windows are lit, some are not (${lit} lit, ${dark} dark)`);assert.ok(pieces/lit<11,`cheap: ${(pieces/lit).toFixed(1)} flat pieces a window`);assert.ok(kinds.size>=3,'not every window alike');
 assert.equal(run(5,.45,.7,2.4).n,0,'a slit of a pane shows nothing');
 const src=(await import('node:fs')).readFileSync(new URL('../src/facade-renderer.js',import.meta.url),'utf8');
 assert.match(src,/pane\(F,G,s,y,w,h,c\.shop,g\.type==='arcade',shopTone\);display\(F,G,s,base,w,/,'every guessed shop window gets one');
 assert.match(src,/if\(!\(hash\(s,y\*1\.7\)<DISPLAY\.lit\)\)return 0;/,'the same draw as the glass\'s own light (shopTone, from the pane\'s middle): nothing on show behind dark glass');assert.match(src,/function shopTone\(s,y,h\)\{const r=hash\(s,y\*1\.7\),/);
});
