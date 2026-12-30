// What was seen of a house's front, beyond its floors and windows (round 60, 28 Dec 2026): the colour of its lower floors, its
// material, its pilasters. The houses of Højbro Plads' east side and Gammel Strand's north side, one by one from street view.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';

const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const {seenOver,SEEN_FRONT,normaliseFacade,estimatedFacade}=await import('../src/facade-data.js');
const PILASTERS=await import('../src/facade-renderer.js'),{createFacade,PILASTER,PLASTER_FLAG}=PILASTERS;
const wall=(s0,s1,h,nx=0,nz=1,d=0)=>({normal:{x:nx,y:0,z:nz},d,s0,s1,y0:0,y1:h,triangles:[{local:[[s0,0],[s1,0],[s1,h]]},{local:[[s0,0],[s1,h],[s0,h]]}]});
const GUESS={wall:'#dcd9d2',storeys:5,groundStorey:3.5,estimated:true,material:'render',balconies:false,windows:{shape:'rect',pitch:2.5,width:1.2,height:1.9},ground:{type:'solid'}};

test('the lower floors\' colour, the material and the pilasters go over the guess; junk does not',()=>{
 for(const k of ['wallLower','lowerStoreys','surround','cornice','plinth','material','pilasters'])assert.ok(SEEN_FRONT.includes(k),k);
 const out=seenOver(GUESS,{storeys:4,groundStorey:4.4,wallLower:'#dfc5b5',lowerStoreys:1,surround:'#eeeeee',cornice:'#ecebe6',plinth:'#555555',material:'render',pilasters:{colour:'#b98b74',from:1,width:.55}});
 assert.equal(out.storeys,4);assert.equal(out.wallLower,'#dfc5b5');assert.equal(out.lowerStoreys,1);assert.equal(out.surround,'#eeeeee');assert.equal(out.cornice,'#ecebe6');assert.equal(out.plinth,'#555555');
 assert.equal(out.material,'render');assert.equal(out.plaster,true,'seen to be rendered: plaster whatever its colour');assert.deepEqual(out.pilasters,{colour:'#b98b74',from:1,width:.55});
 const brick=seenOver(GUESS,{material:'brick'});assert.equal(brick.material,'brick');assert.ok(!brick.plaster);
 const junk=seenOver(GUESS,{wallLower:'salmon',cornice:'#12',material:'marble',pilasters:{colour:'red'},lowerStoreys:-2});
 assert.ok(!junk.wallLower&&!junk.cornice&&!junk.pilasters&&!junk.plaster&&!junk.lowerStoreys);assert.equal(junk.material,'render');
 assert.deepEqual(seenOver(GUESS,{pilasters:{colour:'#b98b74'}}).pilasters,{colour:'#b98b74',from:1,width:.5},'from the first floor, half a metre wide, unless seen otherwise');
 assert.ok(!estimatedFacade({id:'x',height:16,color:[.86,.85,.82],bbox:[0,0,10,10]}).plaster,'a house nobody looked at is not marked');
});

// the shafts of a front: where the pilaster's own colour stands in the relief, grouped along the wall
function shafts(r,hex){const c=new THREE.Color(hex),col=r.relief.attributes.color,pos=r.relief.attributes.position,xs=[];let lo=1e9,hi=-1e9;
 for(let i=0;i<pos.count;i++){if(Math.abs(col.getX(i)-c.r)>1e-4||Math.abs(col.getY(i)-c.g)>1e-4||Math.abs(col.getZ(i)-c.b)>1e-4)continue;xs.push(pos.getX(i));lo=Math.min(lo,pos.getY(i));hi=Math.max(hi,pos.getY(i));}
 xs.sort((a,b)=>a-b);const groups=[];for(const x of xs){const g=groups.at(-1);if(g&&x-g[1]<1)g[1]=x;else groups.push([x,x]);}return {groups,lo,hi};}

test('pilasters: a shaft either side of every window, from the first floor up to under the frieze',()=>{
 const spec=p=>normaliseFacade(seenOver(GUESS,{storeys:4,groundStorey:4.4,...p}),16),P={pilasters:{colour:'#b98b74',from:1,width:.55}};
 const plain=createFacade([wall(0,10.8,16)],spec({})),one=createFacade([wall(0,10.8,16)],spec(P));
 assert.equal(one.windows,plain.windows,'the windows are the same');assert.ok(one.triangles>plain.triangles&&one.triangles-plain.triangles<400,`cheap: ${one.triangles-plain.triangles} triangles for a front's pilasters`);
 const s=shafts(one,'#b98b74');assert.equal(s.groups.length,5,'four windows, five shafts: '+JSON.stringify(s.groups));
 assert.ok(s.lo>4.4&&s.lo<5,'they rise from the first floor: '+s.lo);assert.ok(Math.abs(s.hi-(16-PILASTER.under))<.01,'and stop under the frieze: '+s.hi);
 for(const [a,b] of s.groups)assert.ok(a>=0&&b<=10.8&&b-a<.6,'each on the wall, as wide as it was seen');
 assert.equal(shafts(plain,'#b98b74').groups.length,0);
 // the front of Højbro Plads 21: two faces in one line (10.8 m and 5.7 m), six windows, seven shafts. Each face's ends got a
 // shaft of their own: two stood side by side at the joint.
 const two=createFacade([wall(0,10.8,16),wall(10.8,16.5,16)],spec(P)),t=shafts(two,'#b98b74');
 assert.ok(two.windows>one.windows,'more windows on the longer front');assert.equal(t.groups.length,7,'seven shafts: '+JSON.stringify(t.groups));
 // round a corner each wall keeps its own end shaft
 const turn=[wall(0,10.8,16),wall(0,10.8,16,1,0,10.8)],corner=createFacade(turn,spec(P)),bare=createFacade(turn,spec({}));assert.equal(corner.triangles-bare.triangles,2*(one.triangles-plain.triangles),'round a corner each wall keeps all its shafts');
 assert.ok(PILASTER.proud>=.06&&PILASTER.proud<.16,'out of the wall, behind the window surrounds\' 16 cm');
});

test('a wall in pieces: a stretch with no window gets its own, and a narrow strip wears the lower floors\' cladding',()=>{
 const {LOWER_LAP}=PILASTERS;const rect=(a,b,h)=>[{local:[[a,0],[b,0],[b,h]]},{local:[[a,0],[b,h],[a,h]]}];
 const broken={normal:{x:0,y:0,z:1},d:0,s0:0,s1:12,y0:0,y1:16,triangles:[...rect(0,2.6,16),...rect(3.6,12,16)]},whole=wall(0,12,16);
 const spec=normaliseFacade(seenOver(GUESS,{storeys:4,groundStorey:4.4,windows:{shape:'rect',pitch:3,width:1.2,height:1.9}}),16);
 const perFloor=f=>{const r=createFacade([f],{...spec,ground:{type:'solid'},estimated:false});return r.windows;};
 // laid over the whole 12 m the bays stand at 3, 6 and 9 m: the first falls on the gap. The 2.6 m stretch left of it stood bare.
 assert.equal(perFloor(whole)%3,0);assert.equal(perFloor(broken),perFloor(whole),'as many windows as the whole wall: the short stretch has one of its own on every floor');
 // a whole wall is laid out as before: nothing is looked for where no bay was dropped
 assert.match(read('../src/facade-renderer.js'),/if\(!only&&set\.length<centres\.length\)/);
 // lower cladding on a strip 1.5 m wide beside a wide wall
 const low=normaliseFacade(seenOver(GUESS,{storeys:4,groundStorey:4.4,wallLower:'#a19d95',lowerStoreys:1}),16),strip=wall(0,1.5,16,1,0,12);
 const has=(r,hex,test)=>{const c=new THREE.Color(hex),col=r.relief.attributes.color,pos=r.relief.attributes.position;for(let i=0;i<pos.count;i++)if(Math.abs(col.getX(i)-c.r)<1e-4&&Math.abs(col.getY(i)-c.g)<1e-4&&Math.abs(col.getZ(i)-c.b)<1e-4&&test(pos.getX(i),pos.getY(i),pos.getZ(i)))return true;return false;};
 const both=createFacade([whole,strip],low);assert.ok(has(both,'#a19d95',(x,y,z)=>x>11.9&&z<-.1&&y<4.5),'the strip is clad');assert.ok(!has(both,'#a19d95',(x,y)=>y>4.6),'only its lower floor');
 assert.ok(LOWER_LAP>0&&LOWER_LAP/2<.02*Math.tan(Math.PI/8)+.001,'the cladding laps a corner by no more than closes a cut corner\'s notch (the slab is 2 cm thick): further, its end stands out of the next wall as a sliver');
});

test('a house seen to be rendered is plaster whatever its colour: its walls say so to the wall shader',()=>{
 assert.ok(PLASTER_FLAG>.1&&PLASTER_FLAG<.4,'under the half from which a vertex is glass');assert.ok(Math.abs(PLASTER_FLAG*255-Math.round(PLASTER_FLAG*255))<1e-4,'whole in the byte the attribute is packed into');
 const detail=read('../src/building-detail.js');assert.match(detail,/const wallFlag=described\.plaster\?PLASTER_FLAG:0;/);assert.match(detail,/flag\(relief,wallFlag\)/);assert.match(detail,/flag\(sg,wallFlag\)/,'the shell too: one mesh');
 const grain=read('../src/facade-grain.js');assert.match(grain,/#if GRAIN_PLASTER\n\s*brick\*=1\.-step\(\.1,vGlassW\);/,'plaster (0.2) and glass (1): no bricks; the goods behind a shop\'s pane are in the glass\'s batch and stood in brick by their colour');assert.match(grain,/\+\(plaster\?'-p':''\)/,'its own program');
 for(const f of ['../src/building-batches.js','../src/building-loader.js'])assert.match(read(f),/facadeGrain\(material,\{stone:!!\(([a-z]+)\.noFacade\|\|\1\.stone\),plaster:!!combined\}\)/,f); // round 87: a house seen to be dressed stone takes the courses too (house-colours.json `stone`)
 // the salmon and terracotta these houses were seen in are brick to the shader's eye: that is what the flag is for
 const lin=v=>{const c=parseInt(v,16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;},bricky=h=>{const [r,g,b]=[1,3,5].map(i=>lin(h.slice(i,i+2)));return r-Math.max(g,b)*1.1;};
 assert.ok(bricky('#dfc5b5')>.04&&bricky('#b98b74')>.16);
});

test('the wall shader with the flag compiles in the right order: the glass varying is declared before the wall reads it',async()=>{
 const {facadeGrain}=await import('../src/facade-grain.js'),{litWindows}=await import('../src/night-windows.js');
 const make=plaster=>{const m=new THREE.MeshStandardMaterial({vertexColors:true});facadeGrain(m,{plaster});if(plaster)litWindows(m,{attribute:'aGlass'});const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};m.onBeforeCompile(shader,null);return [m,shader.fragmentShader];};
 const [m1,f1]=make(true),[m0,f0]=make(false);
 assert.ok(f1.includes('#define GRAIN_PLASTER 1')&&f0.includes('#define GRAIN_PLASTER 0'));
 const decl=f1.indexOf('varying float vGlassW;'),use=f1.indexOf('step(.1,vGlassW)');assert.ok(decl>0&&use>decl,'declared, then read');
 assert.ok(!f0.includes('varying float vGlassW;'),'a plain shell has no such varying: the lines stay behind #if');
 assert.notEqual(m1.customProgramCacheKey(),m0.customProgramCacheKey());
});

test('the houses of Højbro Plads\' east side and Gammel Strand\'s north side were looked at one by one',()=>{
 const H=JSON.parse(read('../public/cities/copenhagen/house-colours.json')).houses;
 const row=['132681573','132681577','132681574','132681578','132681344','132681341','132681345','132681350','132889907','132889939','132889944','132889911','132889953','132889935','132889936','132889956','132889925','132889947','132889919','36918351','132889958','132889963','132889931','132889961','132889946','132889915','133104519','133104501','133104545','133104510','132889951','132889933','132889909','132889937','132889913','132889954','132889940','132889952','132889942','132889934','132889965','133256542','28719500','133104538','133104506'].map(n=>'kk-osm-way-'+n); // six in round 61: the square's west side, the quay's west end, the corner of Amagertorv; the last ten in round 62: Amagertorv's two sides
 // the black house (133104501): the front that is seen is the block's wall, part kk-157-69, standing before the house's own. Its floors
 // and windows are on that part's stretch; the house's own part is left plain, or two sets of window frames stand through one another.
 const black='kk-osm-way-133104501',blackFront=H['kk-157-69'].stretches[0].front;assert.equal(H[black].windows,false);assert.equal(H[black].front,undefined);assert.equal(H[black].wall,H['kk-157-69'].stretches[0].wall,'the hidden wall in the front\'s black');
 for(const id of row){const h=H[id];assert.ok(h&&/street view|photo sphere/.test(h.seen),id);const front=id===black?blackFront:h.front;assert.ok(front&&Number.isInteger(front.storeys),id+': its floors were counted');for(const k of Object.keys(front))assert.ok(SEEN_FRONT.includes(k),id+': '+k);}
 const ploug=H['kk-osm-way-132681350'].front;assert.ok(ploug.pilasters&&ploug.material==='render'&&ploug.wallLower,'no. 21: pilasters over a salmon ground floor');
 const old=H['kk-osm-way-132889936'].front;assert.ok(old.material==='brick'&&old.pilasters&&old.wallLower,'the house of 1904: red brick between sandstone piers over a granite ground floor');
 assert.equal(H['kk-osm-way-132681577'].front.material,'brick');assert.equal(H['kk-osm-way-132889939'].front.material,'brick','the 1937 house on the quay is red brick; it stood pale yellow');
});
