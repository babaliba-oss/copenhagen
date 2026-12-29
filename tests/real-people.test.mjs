// The pictured people (X_*): ten avatars of the Microsoft Rocketbox library (MIT) as the street's walkers behind
// ?people=real. Daniel, 29 Dec 2026, of another city game: "Why does their looks os good?"; of the first check picture
// of the far version: "why is their face diformed on the bottom row?"
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const {bakeModel}=await import('../src/skinned-people.js');
await (await import('meshoptimizer')).MeshoptSimplifier.ready;
const {MODEL_LOOKS,REAL_PEOPLE,lookLike}=await import('../src/copenhagen/people-looks.js');
const DIR='public/models/people/',read=f=>readFileSync(f,'utf8');
const glb=f=>{const b=gunzipSync(readFileSync(DIR+f)),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString()),bin=b.subarray(20+n+8);
 const acc=(i,T,k)=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView];return new T(bin.buffer.slice(bin.byteOffset+v.byteOffset,bin.byteOffset+v.byteOffset+v.byteLength)).subarray(0,a.count*k);};return {j,acc,bytes:b};};

// Thirty since round 80 ("Twenty more people from the same Microsoft library: yes", Daniel, 29 Dec 2026): ten was few enough
// to meet the same walker twice in one view.
test('thirty pictured people, fifteen women and fifteen men, each one small file with one mesh and one picture', () => {
 assert.equal(REAL_PEOPLE.length,30);assert.equal(new Set(REAL_PEOPLE).size,30);assert.equal(REAL_PEOPLE.filter(n=>n.startsWith('X_F')).length,15);assert.equal(REAL_PEOPLE.filter(n=>n.startsWith('X_M')).length,15);
 assert.deepEqual(REAL_PEOPLE.slice(0,10),['X_F01','X_M03','X_F04','X_M04','X_F07','X_M07','X_F09','X_M12','X_F14','X_M17'],'the first ten as they were');assert.ok(REAL_PEOPLE.every((n,i)=>n[2]===(i%2?'M':'F')),'a woman, a man, by turns all the way');
 for(const n of REAL_PEOPLE)assert.ok(MODEL_LOOKS[n]&&/^#[0-9a-f]{6}$/.test(MODEL_LOOKS[n].skin)&&MODEL_LOOKS[n].figure===(n[2]==='F'?1:0),`${n}: a stand-in's look of its own`);
 let total=0;
 for(const n of REAL_PEOPLE){
  assert.ok(existsSync(DIR+n+'.glb.gz'),n);const size=statSync(DIR+n+'.glb.gz').size;total+=size;assert.ok(size>150e3&&size<420e3,`${n}: ${size} bytes`);
  const {j}=glb(n+'.glb.gz');
  assert.equal(j.meshes.length,1);assert.equal(j.meshes[0].primitives.length,1,`${n}: body, head and hair are one mesh, one draw`);
  assert.equal(j.images.length,1);assert.equal(j.images[0].mimeType,'image/webp');assert.deepEqual(j.extensionsUsed,['EXT_texture_webp']);
  assert.equal(j.materials[0].alphaMode,'MASK',`${n}: hair cards and lashes are cut out, not blended`);
  assert.equal(j.skins.length,1);assert.ok(j.skins[0].joints.length>=80&&j.skins[0].joints.length<=81,`${n}: the library's own skeleton`);
  const p=j.meshes[0].primitives[0],tris=j.accessors[p.indices].count/3;assert.ok(tris>6000&&tris<9900,`${n}: ${tris} triangles`);
  assert.ok(p.extras.inner>200&&p.extras.inner<500,`${n}: the hollows of the head are counted (${p.extras.inner})`);
  assert.deepEqual(p.extras.head,[704/1024,0,1,.5]);
  assert.match(j.asset.copyright,/Microsoft Rocketbox.*Copyright \(c\) 2020 Microsoft.*MIT License/);
 }
 for(const f of ['anims_xf.glb.gz','anims_xm.glb.gz'])total+=statSync(DIR+f).size;
 assert.ok(total<9.6e6,`all thirty and their clips: ${(total/1e6).toFixed(2)} MB`);
 assert.ok(existsSync(DIR+'rocketbox-LICENSE.txt'));assert.match(read(DIR+'rocketbox-LICENSE.txt'),/MIT License[\s\S]*Copyright \(c\) 2020 Microsoft[\s\S]*Permission is hereby granted/);
});

test('their clips play in place and last as long as the game\'s speed for them takes', () => {
 for(const [f,sex] of [['anims_xf.glb.gz','women'],['anims_xm.glb.gz','men']]){
  const {j,acc}=glb(f),by=Object.fromEntries(j.animations.map(a=>[a.name,a]));
  assert.deepEqual(Object.keys(by),['Walk','Run','Idle','Wave'],sex);
  const root=j.nodes.findIndex(n=>n.name==='Bip01');
  for(const [name,lo,hi] of [['Walk',1.05,1.35],['Run',.6,.85]]){
   const a=by[name],ch=a.channels.find(c=>c.target.node===root&&c.target.path==='translation');assert.ok(ch,`${sex} ${name}: the hips rise and fall`);
   const s=a.samplers[ch.sampler],t=acc(s.input,Float32Array,1),v=acc(s.output,Float32Array,3),n=t.length;
   assert.ok(t[n-1]>lo&&t[n-1]<hi,`${sex} ${name}: ${t[n-1].toFixed(2)} s`);
   assert.ok(Math.abs(v[(n-1)*3]-v[0])<.005&&Math.abs(v[(n-1)*3+2]-v[2])<.005,`${sex} ${name}: ends where it began (the library's file walks ${name==='Walk'?'1.5':'2.3'} m forward)`);
   let up=0;for(let i=0;i<n;i++)up=Math.max(up,Math.abs(v[i*3+1]-v[1]));assert.ok(up>.01&&up<.12,`${sex} ${name}: a bounce of ${(up*100).toFixed(1)} cm`);
   let drift=0;for(let i=0;i<n;i++)drift=Math.max(drift,Math.hypot(v[i*3]-v[0],v[i*3+2]-v[2]));assert.ok(drift<.12,`${sex} ${name}: stays over its feet (${drift.toFixed(2)} m)`);
  }
  assert.ok(by.Idle.channels.length>50&&by.Wave.channels.length>50);
 }
});

test('the plain figure that stands in for one of them is dressed as it', () => {
 for(const n of REAL_PEOPLE){const look=lookLike(n,4242);assert.equal(look.figure,n.startsWith('X_F')?1:0,n);assert.equal(look.shirt,MODEL_LOOKS[n].shirt);assert.equal(look.skin,MODEL_LOOKS[n].skin);}
 assert.notEqual(MODEL_LOOKS.X_F01.shirt,MODEL_LOOKS.X_M17.shirt);
});

test('baked for the crowd: smooth, with its picture; the far version keeps the whole face and leaves the mouth\'s inside out', async () => {
 const quiet=console.error;console.error=()=>{};globalThis.self??=globalThis; // no picture can be decoded here: the loader says so and goes on
 const load=f=>new Promise((res,rej)=>{const b=gunzipSync(readFileSync(DIR+f));new GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',res,rej);});
 for(const [name,anims] of [['X_F01','anims_xf.glb.gz'],['X_M03','anims_xm.glb.gz']]){
  const [g,a]=await Promise.all([load(name+'.glb.gz'),load(anims)]);let skinned=null;g.scene.traverse(o=>{if(o.isSkinnedMesh)skinned=o;});
  const box=new THREE.Box3().setFromObject(g.scene),model={name,scene:g.scene,clips:Object.fromEntries(a.animations.map(c=>[c.name,c])),pictured:skinned.material,height:box.max.y-box.min.y};
  assert.ok(model.height>1.7&&model.height<1.9,`${name} stands ${model.height.toFixed(2)} m, feet on the ground`);assert.ok(Math.abs(box.min.y)<.03);
  const geo=bakeModel(model,'walk');assert.ok(geo&&geo.attributes.uv&&geo.attributes.normal,'the baked figure has its picture and normals');
  assert.equal(geo.morphAttributes.position.length,15);
  // standing: three moments of it, a little apart (a shift of weight, a turn of the head), the feet where they were
  {const I=[12,13,14].map(f=>geo.morphAttributes.position[f].array);let most=0,feet=0;for(const [p,q] of [[I[0],I[1]],[I[1],I[2]],[I[2],I[0]]])for(let i=0;i<p.length;i+=3){const d=Math.hypot(p[i]-q[i],p[i+1]-q[i+1],p[i+2]-q[i+2]);most=Math.max(most,d);if(p[i+1]<.08)feet=Math.max(feet,d);}
   assert.ok(most>.01&&most<.45,`${name}: standing moves, a little (${most.toFixed(3)} m at most between two moments)`);assert.ok(feet<.12,`${name}: the feet stay (${feet.toFixed(3)} m)`);}
  const nrm=geo.attributes.normal.array;for(let i=0;i<nrm.length;i+=3)assert.ok(Math.abs(Math.hypot(nrm[i],nrm[i+1],nrm[i+2])-1)<1e-3);
  // walking: the feet pass each other (one forward, one back), the head stays over the hips
  const f0=geo.morphAttributes.position[0].array;let moved=0;for(let f=1;f<12;f++){const fk=geo.morphAttributes.position[f].array;for(let i=0;i<f0.length;i+=3)moved=Math.max(moved,Math.hypot(f0[i]-fk[i],f0[i+1]-fk[i+1],f0[i+2]-fk[i+2]));}assert.ok(moved>.4&&moved<1.2,`${name}: a stride (a foot goes ${moved.toFixed(2)} m)`);
  let low=Infinity;for(let f=0;f<12;f++){const fk=geo.morphAttributes.position[f].array;for(let i=1;i<fk.length;i+=3)low=Math.min(low,fk[i]);}assert.ok(low>-.04&&low<.03,`${name}: the feet stay on the ground (lowest ${low.toFixed(3)} m)`);
  const far=geo.userData.far;assert.ok(far,'a far version');
  const full=geo.index.count/3,thin=far.index.count/3,inner=geo.userData.inner;assert.ok(inner>200);
  assert.ok(thin<full*.52&&thin>full*.3,`${name}: ${thin} of ${full} triangles far off`);
  // the face: every triangle of the front of the head between chin and hairline is still there
  const uv=geo.attributes.uv,pos=geo.morphAttributes.position[0].array,hd=geo.userData.head,inHead=v=>uv.getX(v)>=hd[0]&&uv.getX(v)<=hd[2]&&uv.getY(v)>=hd[1]&&uv.getY(v)<=hd[3];
  let y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;for(let v=0;v<uv.count;v++)if(inHead(v)){y0=Math.min(y0,pos[v*3+1]);y1=Math.max(y1,pos[v*3+1]);z0=Math.min(z0,pos[v*3+2]);z1=Math.max(z1,pos[v*3+2]);}
  const face=v=>inHead(v)&&pos[v*3+1]>=y1-(y1-y0)*.68&&pos[v*3+1]<=y1-(y1-y0)*.14&&pos[v*3+2]>=z0+(z1-z0)*.52;
  const key=(a,b,c)=>[a,b,c].map(v=>`${pos[v*3].toFixed(4)},${pos[v*3+1].toFixed(4)},${pos[v*3+2].toFixed(4)},${uv.getX(v).toFixed(5)},${uv.getY(v).toFixed(5)}`).sort().join('|');
  const src=geo.index.array,out=far.index.array,have=new Set();for(let i=0;i<out.length;i+=3)have.add(key(out[i],out[i+1],out[i+2]));
  let faceTris=0,lost=0;for(let i=0;i<src.length-inner*3;i+=3)if(face(src[i])&&face(src[i+1])&&face(src[i+2])){faceTris++;if(!have.has(key(src[i],src[i+1],src[i+2])))lost++;}
  assert.ok(faceTris>700,`${name}: the face is ${faceTris} triangles`);assert.equal(lost,0,`${name}: none of the face's triangles is thinned away`);
  // and none of the head's hollows (the last `inner` triangles of the full version) is in it
  let hollow=0;for(let i=src.length-inner*3;i<src.length;i+=3)if(have.has(key(src[i],src[i+1],src[i+2])))hollow++;assert.equal(hollow,0,`${name}: the inside of the mouth is left out`);
 }
 console.error=quiet;
});

test('the street\'s walkers are the pictured people on a computer (?people=old: the others), on a touch screen only behind ?people=real; the code that draws them', () => {
 const main=read('src/main.js'),sp=read('src/skinned-people.js');
 // Daniel, 29 Dec 2026, to "Want the new people on by default?": "yes". Phones are not measured: there the switch still decides.
 assert.match(main,/here\.era!==1760&&\(\/\[\?&\]people=real\/\.test\(location\.search\)\|\|!touchScreen&&!\/\[\?&\]people=old\/\.test\(location\.search\)\)\?loadPeopleModels\('\/models\/people\/',REAL_PEOPLE\):null/);
 assert.deepEqual(REAL_PEOPLE.slice(0,6).map(n=>n[2]),['F','M','F','M','F','M'],'a woman, a man, by turns: the last quality step draws the first six only');
 assert.match(main,/createSkinnedCrowd\(walkLib,\{[^}]*pick:walkPick/);assert.match(main,/createBakedCrowd\(walkLib,\{[^}]*pick:walkPick/);
 assert.match(main,/lookLike\(walkLib\.models\[walkPick\(a\)\]\?\.name/,'who runs or falls is dressed as the person they were');
 // round 76: people-poses.js knows the Biped's bones, so the same people sit at the cafés, serve in the shops, stand on the squares and ride
 assert.match(main,/createBakedPeople\(walkLib,\{set:'ride'[^}]*pick:rideAs/);assert.match(main,/setBakedPeople\(walkLib,\{range:/);assert.match(main,/lookLike\(walkLib\.models\[rideAs\(a\)\]\?\.name/,'a rider thrown from the bike is dressed as the person it was');
 const poses=read('src/people-poses.js');assert.match(poses,/thighL:\['UpperLeg\.L','LeftUpLeg','Bip01 L Thigh'\]/);assert.match(poses,/spine1:\['Abdomen','Spine','Bip01 Spine1'\]/,'the lean starts above the bone the Biped\'s legs hang from');assert.match(poses,/key=n=>n\.replace\(\/\[\.\\s_\]\/g,''\)/);
 assert.match(sp,/n\.startsWith\('X_F'\)\?'xf':n\.startsWith\('X_M'\)\?'xm':'m'/);
 assert.match(sp,/has\('xf'\)\?glb\(`\$\{base\}anims_xf\.glb\.gz`\):null,has\('xm'\)\?glb\(`\$\{base\}anims_xm\.glb\.gz`\):null/);
 assert.match(sp,/if\(!pictured\)o\.material=material;/,'a pictured person keeps the material of its file');
 assert.match(sp,/const mat=model\.pictured\?pictureOf\(model\):material/);
 assert.match(sp,/used=src\.length-\(g\.userData\.inner\|0\)\*3/);assert.match(sp,/simplifyWithAttributes\(idx,cpos,3,cuv,2,\[1\.5,1\.5\],locked\?lock:null/);
 const doc=read('docs/COPENHAGEN.md');assert.match(doc,/### Pictured people: a test behind `\?people=real`/);
 const build=read('scripts/people/rocketbox_build.py');assert.match(build,/def inside\(P, N, I, reach=\.05\)/);assert.match(build,/RECT = \{'body': \(0, 0, 704, 1024\), 'head': \(704, 0, 320, 512\), 'opacity': \(704, 512, 320, 512\)\}/);
});

test('whoever stands drifts between the three moments of standing, each in their own time, in steps too small to see',async()=>{
 const {idleBlend,IDLE_FRAMES,IDLE_HOLD,WALK_FRAMES}=await import('../src/skinned-people.js');assert.equal(IDLE_FRAMES,3);assert.equal(WALK_FRAMES,12);
 let last=null,seen=new Set(),big=0,changes=0;
 for(let t=0;t<IDLE_HOLD*3;t+=1/60){const [f0,w0,f1,w1]=idleBlend(t,7);assert.ok(f0>=12&&f0<=14&&f1>=12&&f1<=14&&f0!==f1);assert.ok(Math.abs(w0+w1-1)<1e-9&&w0>=0&&w1>=0);seen.add(f0);
  if(last&&(last[0]!==f0||last[1]!==w0)){changes++;if(last[0]===f0)big=Math.max(big,Math.abs(last[1]-w0));}last=[f0,w0];}
 assert.equal(seen.size,3,'round all three');assert.ok(changes>=50&&changes<=56,`four steps a second, not sixty (${changes} in 13.5 s)`);assert.ok(big<.09,`no step to be seen (${big.toFixed(3)} of a pose)`);
 const a=idleBlend(3,1).slice(),b=idleBlend(3,2).slice();assert.ok(a[0]!==b[0]||Math.abs(a[1]-b[1])>.05,'two people side by side are not in step');
 assert.deepEqual(idleBlend(0,0),[12,1,13,0],'the first moment is the pose they always had');
 const sp=readFileSync(new URL('../src/skinned-people.js',import.meta.url),'utf8'),ml=readFileSync(new URL('../src/market-life.js',import.meta.url),'utf8');
 assert.match(sp,/for\(let f=0;f<IDLES;f\+\+\)\{mixer\.setTime\(f\/IDLES\*model\.clips\.Idle\.duration\);frames\.push\(capture\(\)\);\}/);
 assert.match(sp,/if\(!walking\)idleBlend\(clock,a\.id\?\?i,idle\);/,'the street\'s walkers who stand');
 assert.match(ml,/if\(speed<\.15\)\{idleBlend\(time,\(p\.crowdIndex\?\?0\)\+\(options\.seed\?\?0\),idle\);return m\.walk\.draw\(p,p,idle\[0\],idle\[1\],idle\[2\],idle\[3\],/,'the squares\' people, shop assistants');
});

