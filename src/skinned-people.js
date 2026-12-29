import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
import {footAt as groundAt} from './terrain.js'; // footAt: the ground, or the top of a footbridge the walkers cross (terrain.js)
import {smoothHeading,PEOPLE_RANGE} from './person-model.js';import {PIVOT} from './impact-pose.js';
import {rigOf,measure,pose,RIDE,SIT,REST,POSE_HEIGHT,standSpecFrom} from './people-poses.js';
import {MeshoptSimplifier} from 'meshoptimizer';
let simplifier=null;MeshoptSimplifier.ready.then(()=>{simplifier=MeshoptSimplifier;}).catch(()=>{});
import {safeFlatShading} from './safe-flat.js';
import {gunzip} from './gunzip.js';
import {flagRange} from './instance-upload.js';
const hypot=(x,y,z=0)=>Math.sqrt(x*x+y*y+z*z); // not Math.hypot: in optimised code it allocated ~80 bytes a call (its arguments boxed), thousands of calls a frame

// Rigged people for the few pedestrians nearest the camera. Low-poly characters by Quaternius (CC0), one skinned mesh each
// with the material colours in its vertex colours (public/models/people/<name>.glb.gz, gzipped GLB, rebuilt in the
// scratch tools so the rest pose is the T-pose and the Root bone stands on the ground between the feet, facing +Z).
// The men (M_*) and the women (W_*) are two rigs: the same 62 bone names, but the women's bones are turned differently, so
// each rig has its own copy of the clips (anims.glb.gz for M_*, anims_w.glb.gz for W_*: Walk, Run, Idle, Wave, Interact,
// Death...). R_* are Daniel's cool-man and the 1760 costumes on the cool-man's own (Mixamo) skeleton, with the same clips
// retargeted onto it (anims_r.glb.gz; scripts/people/rpm_build.py and costume_build.py). Clips play in place (Root is never animated). Everyone further away, and anyone fallen, talking or out of the
// walking set, keeps the instanced procedural figure (person-model.js); the crowd skips whoever is drawn here (the
// returned set), so nobody is drawn twice.
const loader=new GLTFLoader();
async function glb(url){
 const r=await fetch(url);if(!r.ok)throw Error(`${url}: ${r.status}`);let bytes=await r.arrayBuffer();const m=new Uint8Array(bytes,0,2);
 if(m[0]===31&&m[1]===139)bytes=await gunzip(bytes); // served as stored (no Content-Encoding): unzip here
 return loader.parseAsync(bytes,url.replace(/[^/]*$/,''));
}
const HEAD=1.87; // body height of the characters (the King's crown and the Punk's mohawk stand above it)
export async function loadPeopleModels(base,names){
 try{
  const rig=n=>n.startsWith('W_')?'w':n.startsWith('R_')?'r':n.startsWith('X_F')?'xf':n.startsWith('X_M')?'xm':'m',has=r=>names.some(n=>rig(n)===r);
  const [animM,animW,animR,animXF,animXM,...chars]=await Promise.all([has('m')?glb(`${base}anims.glb.gz`):null,has('w')?glb(`${base}anims_w.glb.gz`):null,has('r')?glb(`${base}anims_r.glb.gz`):null,has('xf')?glb(`${base}anims_xf.glb.gz`):null,has('xm')?glb(`${base}anims_xm.glb.gz`):null,...names.map(n=>glb(`${base}${n}.glb.gz`).catch(e=>{console.warn('Rigged person not loaded',n,e?.message||e);return null;}))]);
  const clipSet=g=>{const c={};for(const a of g?.animations||[])c[a.name]=a;return c;},clips={m:clipSet(animM),w:clipSet(animW),r:clipSet(animR),xf:clipSet(animXF),xm:clipSet(animXM)};
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:0});
  const models=[];chars.forEach((g,i)=>{if(!g)return;let skinned=null;g.scene.traverse(o=>{if(o.isSkinnedMesh&&!skinned)skinned=o;});if(!skinned)return;
   const set=clips[rig(names[i])];if(!set.Walk||!set.Idle)return;const clipsOf=set;
   // X_*: people of the Microsoft Rocketbox library (MIT; scripts/people/rocketbox_build.py). They keep the material of
   // their file: one picture for the whole figure (clothes, face, hair), its see-through texels cut out (hair, lashes).
   const pictured=names[i].startsWith('X_')?skinned.material:null;if(pictured){pictured.roughness=.86;pictured.metalness=0;pictured.transparent=false;pictured.alphaTest=.5;pictured.side=THREE.DoubleSide;if(pictured.map)pictured.map.anisotropy=4;}
   g.scene.traverse(o=>{if(o.isMesh){if(!pictured)o.material=material;o.castShadow=true;o.receiveShadow=false;o.frustumCulled=false;}});
   const box=new THREE.Box3().setFromObject(g.scene);models.push({name:names[i],scene:g.scene,clips:clipsOf,pictured,height:Math.min(HEAD,Math.max(.5,box.max.y-box.min.y))});});
  return models.length?{models,material}:null;
 }catch(e){console.warn('Rigged people not loaded, the procedural crowd stays:',e?.message||e);return null;}
}
const RUN=2.6,IDLE=.15,FADE=.25;
// One rigged figure standing in for a single character (H.C. Andersen): its own scene (no clone), Idle when it stands,
// Walk or Run when it moves. update(dt, actor) follows the actor's position, heading and speed.
// stand: when he stands still, a composed stance on top of Idle (feet under the hips, people-poses.js) instead of the
// retargeted Idle's wide, one-foot-back stance, which looked odd on Andersen in his close-up.
export function createRiggedFigure(model,{height=1.8,stand=false}={}){
 const root=model.scene,mixer=new THREE.AnimationMixer(root),actions={},gait={};let state=null,still=null;
 for(const k of ['Walk','Run','Idle'])if(model.clips[k])actions[k]=mixer.clipAction(model.clips[k]);
 if(stand&&actions.Idle){actions.Idle.play();mixer.setTime(0);root.updateMatrixWorld(true);const bones=rigOf(root);if(bones){const m=measure(bones),s=model.height/POSE_HEIGHT;still={bones,s,m,spec:standSpecFrom(m,s)};}mixer.stopAllAction();}
 const k=height/model.height;root.scale.setScalar(k);root.name=`Rigged ${model.name}`;
 return {root,update(dt,a){
  if(!a||!Number.isFinite(a.x)){root.visible=false;return;}root.visible=true;
  root.position.set(a.x,(a.groundY??.13)+groundAt(a.x,a.z),a.z);root.rotation.set(0,smoothHeading(gait,(a.heading||0)+Math.PI,dt),0);
  const speed=Math.abs(a.speed||0),next=a.running||speed>RUN?'Run':speed>IDLE&&a.walking!==false?'Walk':'Idle';
  if(next!==state&&actions[next]){actions[next].reset().setEffectiveWeight(1).play();if(state&&actions[state])actions[state].crossFadeTo(actions[next],FADE,false);state=next;}
  const act=actions[state];if(act)act.timeScale=state==='Walk'?THREE.MathUtils.clamp(speed/(1.25*k),.55,1.7):state==='Run'?THREE.MathUtils.clamp(speed/(3.4*k),.7,1.6):1;
  mixer.update(dt);
  if(still&&state==='Idle'&&actions.Idle.getEffectiveWeight()>.99){ // posed at the origin, then put back where he stands
   const x=root.position.x,y=root.position.y,z=root.position.z,h=root.rotation.y;root.position.set(0,0,0);root.rotation.set(0,0,0);root.scale.setScalar(1);root.updateMatrixWorld(true);
   const off=pose(root,still.bones,still.m,still.spec,still.s),c=Math.cos(h),sn=Math.sin(h);
   root.position.set(x+(off.x*c+off.z*sn)*k,y+off.y*k,z+(-off.x*sn+off.z*c)*k);root.rotation.set(0,h,0);root.scale.setScalar(k);}}};
}
// A figure that reads at a distance (H.C. Andersen at Nyhavn): his near-black coat and trousers came out as one dark
// shape with a white shirt in it. The darkest colours are lifted into a deep warm grey so the coat's folds, lapels and
// tails show; the top hat (the highest few percent) stays nearly black. The figure gets its own copy of the geometry.
export function defineFigure(root,{lift=3,warm=[.007,.005,.003]}={}){
 root.traverse(o=>{if(!o.isMesh||!o.geometry.attributes.color)return;o.geometry=o.geometry.clone();
  const c=o.geometry.attributes.color,p=o.geometry.attributes.position;let top=-Infinity,low=Infinity;for(let i=0;i<p.count;i++){top=Math.max(top,p.getY(i));low=Math.min(low,p.getY(i));}
  const hat=top-(top-low)*.07;
  for(let i=0;i<c.count;i++){const r=c.getX(i),g=c.getY(i),b=c.getZ(i);if(Math.max(r,g,b)>=.035)continue;const k=p.getY(i)>hat?1.3:lift,w=p.getY(i)>hat?0:1;
   c.setXYZ(i,r*k+warm[0]*w,g*k+warm[1]*w,b*k+warm[2]*w);}
  c.needsUpdate=true;});
 return root;
}
// Baked people: the characters without a skeleton, for everyone beyond the rigged few. A model is baked once per set
// (lazily, from a shared queue run a few milliseconds a tick) into morph targets of absolute vertex positions: `walk`, its Walk cycle
// at FRAMES frames plus one Idle frame; `ride`, CRANK frames of pedalling a bike; `sit`, sitting on a café chair (the
// last two posed from Idle in people-poses.js). Each renderer has one InstancedMesh per model, whose per-instance morph
// weights blend two frames (or show one). Flat shading (screen-space normals), so the frames need no normals.
const FRAMES=12,IDLES=3,CRANK=8,SETS={walk:FRAMES+IDLES,ride:CRANK,sit:2}; // sit: at a table, and with the hands on the thighs (people-poses.js SIT, REST)
export const WALK_FRAMES=FRAMES; // the Idle frames follow them
// Whoever stands drifts between three moments of the Idle clip, a third of it apart, and round again: one frame held for good
// made a group look like shop dummies beside the walkers (seen in round 76's pictures of the squares' people). idleBlend gives
// the two frames and how much of each for a moment and a person's own number. The moment is stepped four times a second, a
// step too small to see, so a batch of people who only stand is sent to the graphics card four times a second and not
// every frame (createBakedPeople end: what was written last time is not sent again).
export const IDLE_FRAMES=IDLES,IDLE_HOLD=4.5;
export function idleBlend(time,seed=0,out=[0,1,0,0]){const u=(Math.floor(time*4)/4/IDLE_HOLD+(Math.abs(seed)*.6180339887%1)*IDLES)%IDLES,i=Math.floor(u),t=u-i,w=t*t*(3-2*t);out[0]=FRAMES+i;out[1]=1-w;out[2]=FRAMES+(i+1)%IDLES;out[3]=w;return out;}
const baked=new WeakMap(),queue=[];let ticking=false;
const tick=()=>{const t0=performance.now();while(queue.length&&performance.now()-t0<8){const job=queue.shift();try{job();}catch(e){console.warn('Baked person not made:',e?.message||e);}}if(!queue.length){ticking=false;return;}setTimeout(tick,30);}; // jobs back to back for up to 8 ms a tick (a crowd's renderer only makes meshes from bakes already done)
export const bakesPending=()=>queue.length>0; // the trailer waits for these before a shot (main.js)
let warmer=null; // (object) => promise: compiles its shaders off the frame (main.js; none in tests)
export function setShaderWarmer(f){warmer=f;}
const later=job=>{queue.push(job);if(!ticking){ticking=true;MeshoptSimplifier.ready.catch(()=>{}).finally(()=>setTimeout(tick,0));}}; // after the simplifier, so every bake has its far version
// The far version of a baked model: about a third of its triangles (meshoptimizer keeps the vertices it uses, so the
// frames and colours are shared), for the baked people beyond LOD_NEAR metres, where a 6,000-triangle character is a
// few dozen pixels tall. null until the simplifier is ready, or where it saves little.
const LOD_NEAR=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches?20:32; /* phones: the full model only within 20 m (a crowd at Kongens Nytorv drew 207k triangles) */
function farVersion(g){
 if(!simplifier||!g.index)return null;
 // weld first: the Quaternius characters come with every triangle's corners apart (flat shaded), which leaves the
 // simplifier nothing to collapse; vertices with the same place and colour become one (colour edges stay seams)
 // (and on a compact copy: a vertex with an unused twin at its place would count as a seam and never move)
 const pos=g.morphAttributes.position[0].array,col=g.attributes.color?.array,n=pos.length/3,seen=new Map(),remap=new Uint32Array(n),rep=[];
 const uv=g.attributes.uv?.array; // a pictured figure: where the picture has a seam the vertices stay apart
 for(let i=0;i<n;i++){const k=pos[i*3]+','+pos[i*3+1]+','+pos[i*3+2]+(col?','+col[i*3]+','+col[i*3+1]+','+col[i*3+2]:'')+(uv?','+uv[i*2]+','+uv[i*2+1]:'');let r=seen.get(k);if(r===undefined){seen.set(k,r=rep.length);rep.push(i);}remap[i]=r;}
 // a pictured figure's last triangles are the hollows of its head (the mouth behind the lips; rocketbox_build.py inside()):
 // left out here, or a thinned-out lip lets the dark of the mouth show on the face
 const src=g.index.array,used=src.length-(g.userData.inner|0)*3,idx=new Uint32Array(used);for(let i=0;i<used;i++)idx[i]=remap[src[i]];
 const cpos=new Float32Array(rep.length*3);rep.forEach((v,j)=>{cpos[j*3]=pos[v*3];cpos[j*3+1]=pos[v*3+1];cpos[j*3+2]=pos[v*3+2];});
 let cut;
 if(uv&&simplifier.simplifyWithAttributes){ // and thinned with an eye on the picture: a vertex is not moved to where another part of the picture is drawn
  const at=g.attributes.uv,cuv=new Float32Array(rep.length*2);rep.forEach((v,j)=>{cuv[j*2]=at.getX(v);cuv[j*2+1]=at.getY(v);});simplifier.useExperimentalFeatures=true; /* getX: the file keeps them as 16-bit numbers */
  // The face keeps every triangle. Thinned to a third, lips and eyelids folded in and a walker 35 m off had a dark smear
  // for a mouth ("why is their face diformed on the bottom row?", Daniel, 29 Dec 2026, of the check picture). The face:
  // of the vertices drawn in the head's part of the picture, those in the front half of the head (the model faces +Z),
  // from the chin up to the hairline. The back of the head, the neck, the hair and the body are thinned.
  const lock=new Uint8Array(rep.length),hd=g.userData.head;let locked=0;
  if(hd){const inHead=j=>cuv[j*2]>=hd[0]&&cuv[j*2]<=hd[2]&&cuv[j*2+1]>=hd[1]&&cuv[j*2+1]<=hd[3];let y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;
   for(let j=0;j<rep.length;j++)if(inHead(j)){y0=Math.min(y0,cpos[j*3+1]);y1=Math.max(y1,cpos[j*3+1]);z0=Math.min(z0,cpos[j*3+2]);z1=Math.max(z1,cpos[j*3+2]);}
   const chin=y1-(y1-y0)*.68,brow=y1-(y1-y0)*.14,front=z0+(z1-z0)*.52;
   for(let j=0;j<rep.length;j++)if(inHead(j)&&cpos[j*3+1]>=chin&&cpos[j*3+1]<=brow&&cpos[j*3+2]>=front){lock[j]=1;locked++;}}
  let kept=0;for(let i=0;i<used;i+=3)if(lock[idx[i]]&&lock[idx[i+1]]&&lock[idx[i+2]])kept+=3; // the face's own triangles: on top of the third
  [cut]=simplifier.simplifyWithAttributes(idx,cpos,3,cuv,2,[1.5,1.5],locked?lock:null,Math.floor((kept+(src.length-kept)*.3)/3)*3,.03,[]);
 }else [cut]=simplifier.simplify(idx,cpos,3,Math.floor(idx.length*.3/3)*3,.05,[]);
 const out=cut.map(j=>rep[j]);
 if(out.length>src.length*.75)return null;
 const lod=new THREE.BufferGeometry();for(const [k,a] of Object.entries(g.attributes))lod.setAttribute(k,a);
 lod.setIndex(new THREE.BufferAttribute(g.attributes.position.count<65536?new Uint16Array(out):out,1));lod.morphAttributes.position=g.morphAttributes.position;lod.morphTargetsRelative=false;
 lod.boundingSphere=g.boundingSphere;lod.userData=g.userData;return lod;
}
// Normals for a baked figure from one of its frames: every triangle's own, added up at each place (vertices that the
// picture's seams keep apart share theirs, so no seam shows in the light).
function standingNormals(frame,index){
 const p=frame.array,n=p.length/3,at=new Map(),of=new Uint32Array(n),sum=[];
 for(let i=0;i<n;i++){const k=Math.round(p[i*3]*2e3)+','+Math.round(p[i*3+1]*2e3)+','+Math.round(p[i*3+2]*2e3);let r=at.get(k);if(r===undefined){at.set(k,r=sum.length/3);sum.push(0,0,0);}of[i]=r;}
 const ix=index?index.array:null,m=ix?ix.length:n;
 for(let t=0;t<m;t+=3){const a=ix?ix[t]:t,b=ix?ix[t+1]:t+1,c=ix?ix[t+2]:t+2,ux=p[b*3]-p[a*3],uy=p[b*3+1]-p[a*3+1],uz=p[b*3+2]-p[a*3+2],vx=p[c*3]-p[a*3],vy=p[c*3+1]-p[a*3+1],vz=p[c*3+2]-p[a*3+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  for(const v of [a,b,c]){const r=of[v]*3;sum[r]+=nx;sum[r+1]+=ny;sum[r+2]+=nz;}}
 const out=new Float32Array(n*3);for(let i=0;i<n;i++){const r=of[i]*3,l=hypot(sum[r],sum[r+1],sum[r+2]);if(l){out[i*3]=sum[r]/l;out[i*3+1]=sum[r+1]/l;out[i*3+2]=sum[r+2]/l;}else out[i*3+1]=1;} /* a vertex no triangle uses: up */
 return new THREE.BufferAttribute(out,3);
}
export function bakeModel(model,set){
 let cache=baked.get(model);if(!cache)baked.set(model,cache={});
 if(set in cache)return cache[set];cache[set]=null;
 const root=cloneSkinned(model.scene);let mesh=null;root.traverse(o=>{if(o.isSkinnedMesh&&!mesh)mesh=o;});
 if(!mesh||!model.clips.Walk||!model.clips.Idle)return null;
 const mixer=new THREE.AnimationMixer(root),n=mesh.geometry.attributes.position.count,frames=[],v=new THREE.Vector3();
 const capture=(off=null)=>{root.updateMatrixWorld(true);const a=new Float32Array(n*3);for(let i=0;i<n;i++){mesh.getVertexPosition(i,v);v.applyMatrix4(mesh.matrixWorld);if(off)v.add(off);a[i*3]=v.x;a[i*3+1]=v.y;a[i*3+2]=v.z;}return new THREE.BufferAttribute(a,3);};
 if(set==='walk'){
  const walk=mixer.clipAction(model.clips.Walk).play(),D=model.clips.Walk.duration;
  for(let f=0;f<FRAMES;f++){mixer.setTime(f/FRAMES*D);frames.push(capture());}
  walk.stop();mixer.clipAction(model.clips.Idle).play();for(let f=0;f<IDLES;f++){mixer.setTime(f/IDLES*model.clips.Idle.duration);frames.push(capture());} // three moments of standing, the first as it always was
 }else{
  mixer.clipAction(model.clips.Idle).play();mixer.setTime(0);root.updateMatrixWorld(true);
  const bones=rigOf(root);if(!bones){mixer.stopAllAction();return null;}
  const m=measure(bones),s=model.height/POSE_HEIGHT,saved=[];root.traverse(o=>{if(o.isBone)saved.push([o,o.position.clone(),o.quaternion.clone()]);});
  const specs=set==='ride'?Array.from({length:CRANK},(_,k)=>({...RIDE,crank:{...RIDE.crank,a:k/CRANK*Math.PI*2}})):[SIT,REST];
  for(const spec of specs){for(const [o,p,q] of saved){o.position.copy(p);o.quaternion.copy(q);}root.updateMatrixWorld(true);frames.push(capture(pose(root,bones,m,spec,s)));}
 }
 mixer.stopAllAction();
 const g=new THREE.BufferGeometry();g.setAttribute('position',frames[0].clone());if(mesh.geometry.attributes.color)g.setAttribute('color',mesh.geometry.attributes.color);if(mesh.geometry.index)g.setIndex(mesh.geometry.index);
 if(model.pictured&&mesh.geometry.attributes.uv){g.userData.inner=mesh.geometry.userData?.inner|0;g.userData.head=mesh.geometry.userData?.head||null;g.setAttribute('uv',mesh.geometry.attributes.uv);g.setAttribute('normal',standingNormals(frames[set==='walk'?FRAMES:0],g.index));} // smooth, lit as it stands: a pictured figure is not flat shaded (its frames carry no normals)
 g.morphAttributes.position=frames;g.morphTargetsRelative=false;g.computeBoundingSphere();g.userData.walkDuration=model.clips.Walk.duration;
 g.userData.far=farVersion(g);
 return cache[set]=g;
}
// A renderer for one set: begin(viewer), draw(actor, look, f0, w0, f1, w1) for each person (frames and weights; returns
// false when it cannot: out of range, its model not baked yet or full), end(). `pick` chooses the model for an actor.
export function createBakedPeople(lib,{set='walk',capacity=32,range=140,pick=a=>a.id??0,name=`Baked people (${set})`,shadows=true}={}){
 const group=new THREE.Group();group.name=name;
 const material=safeFlatShading(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:0,flatShading:true}));
 const kinds=lib.models.map(()=>null),len=SETS[set]+1,m=new THREE.Matrix4(),q=new THREE.Quaternion(),v=new THREE.Vector3(),sc=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
 const pictures=[],pictureOf=model=>{const mt=new THREE.MeshStandardMaterial({map:model.pictured.map,roughness:.86,metalness:0,alphaTest:.5,side:THREE.DoubleSide});pictures.push(mt);return mt;}; // a pictured figure (X_*): its own picture, smooth
 const mesh=(g,label,mat=material)=>{const im=new THREE.InstancedMesh(g,mat,capacity);im.name=label;im.count=0;im.visible=false;im.frustumCulled=false;im.castShadow=shadows;im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  im.morphTexture=new THREE.DataTexture(new Float32Array(len*capacity),len,capacity,THREE.RedFormat,THREE.FloatType);group.add(im);return im;};
 lib.models.forEach((model,mi)=>later(()=>{if(disposed)return;const g=bakeModel(model,set);if(!g)return;const label=`Baked ${model.name}${set==='walk'?'':' '+set}`;
  const mat=model.pictured?pictureOf(model):material,im=mesh(g,label,mat),ims=g.userData.far?[im,mesh(g.userData.far,label+' (far)',mat)]:[im];
  // A set takes people once its shader is compiled (each set has its own: the number of frames is in it). Until then they
  // are drawn as before the bake; linked at the first draw instead, the first seated guest or cyclist was a long frame.
  const take=()=>{if(!disposed)kinds[mi]={im,ims,height:model.height,D:g.userData.walkDuration||1};};
  if(warmer)Promise.all(ims.map(o=>warmer(o))).then(take,take);else take();}));
 let viewer=null,disposed=false;
 return {group,set,
  begin(v){viewer=v||null;for(const k of kinds)if(k)for(const im of k.ims){im.count=0;im.userData.sig=0;}},
  kindOf:a=>kinds[Math.abs(pick(a)|0)%Math.min(kinds.length,PEOPLE_RANGE.kinds)],
  draw(a,look,f0,w0=1,f1=0,w1=0,{y=null,heading=a.heading||0}={}){
   const d=viewer?hypot(a.x-viewer.x,a.z-viewer.z):0;
   if(!Number.isFinite(a.x)||!Number.isFinite(a.z)||d>=Math.min(range,PEOPLE_RANGE.modelsTo))return false;
   const k=kinds[Math.abs(pick(a)|0)%Math.min(kinds.length,PEOPLE_RANGE.kinds)];if(!k)return false; /* PEOPLE_RANGE: the last quality step draws six characters, not eleven, and none past 35 m (main.js) */const im=k.ims[d>LOD_NEAR&&k.ims.length>1?1:0];if(im.count>=capacity)return false;
   const idx=im.count++,scale=(look?.height||1.72)/k.height;
   im.setMatrixAt(idx,m.compose(v.set(a.x,y??(a.groundY??.13)+groundAt(a.x,a.z),a.z),q.setFromAxisAngle(UP,heading+Math.PI),sc.setScalar(scale)));
   const row=im.morphTexture.image.data,o=idx*len;row.fill(0,o,o+len);row[o+1+f0]+=w0;if(w1)row[o+1+f1]+=w1;
   im.userData.sig=(im.userData.sig*31+a.x*7+a.z*3+heading*11+scale+(y??0)+f0*17+w0*5+f1*13+w1)%1e9; // what was written: a seated guest writes the same every frame
   return true;},
  // Only what changed goes to the GPU: the instances in use, and nothing at all for a batch that wrote what it wrote last
  // frame (seated guests, people standing: a dozen batches, each a buffer and a texture upload every frame).
  end(){for(const k of kinds)if(k)for(const im of k.ims){im.visible=im.count>0;const u=im.userData,sig=u.sig+im.count*1e9;if(im.count&&sig!==u.sent){u.sent=sig;flagRange(im.instanceMatrix,im.count);im.morphTexture.needsUpdate=true;}}},
  dispose(){disposed=true;for(const k of kinds)if(k)for(const im of k.ims){group.remove(im);im.dispose();}material.dispose();for(const mt of pictures)mt.dispose();}};
}
// The baked crowd of walkers (street-life.js): everyone beyond the rigged few out to `range`, walking (two Walk frames
// either side of each walker's own phase) or standing (Idle). Anyone posed, fallen, talking, running or pushing a pram
// keeps the procedural figure; who is drawn here is returned, so the procedural figure skips them.
export function createBakedCrowd(lib,{range=130,capacity=40,pick=a=>a.id??0,onWalker=null}={}){
 const people=createBakedPeople(lib,{set:'walk',capacity,range,pick,name:'Baked walkers (crowd)'}),phase=new Map(),drawn=new Set(),idle=[0,1,0,0];let clock=0;
 return {group:people.group,drawn,
  // as createSkinnedCrowd.update; near: the walkers drawn rigged (skipped here)
  update(dt,viewer,actors,looks=[],near=null){
   clock+=dt||0;drawn.clear();people.begin(viewer);if(!viewer||!actors?.length){people.end();return drawn;}
   for(let i=0;i<actors.length;i++){const a=actors[i],look=looks[i]||{};
    if(!a.edge||a.knockdown||a.playerTaken||ownPose(a)||a.suitcase||a.running||look.accessory==='stroller'||near?.has(a))continue;
    const k=people.kindOf(a);if(!k)continue;
    const scale=(look.height||1.72)/k.height,speed=Math.abs(a.speed||0);let st=phase.get(a);if(!st){st={p:Math.random(),h:a.heading||0};phase.set(a,st);}
    const walking=speed>IDLE;if(walking)st.p=(st.p+dt*THREE.MathUtils.clamp(speed/(1.25*scale),.55,1.7)/k.D)%1;
    st.h=smoothHeading(st,a.heading||0,dt);
    const y=(a.groundY??.13)+groundAt(a.x,a.z),f=st.p*FRAMES,i0=Math.floor(f)%FRAMES,w=f-Math.floor(f);
    if(!walking)idleBlend(clock,a.id??i,idle);
    if(!(walking?people.draw(a,look,i0,1-w,(i0+1)%FRAMES,w,{y,heading:st.h}):people.draw(a,look,idle[0],idle[1],idle[2],idle[3],{y,heading:st.h})))continue;
    onWalker?.(a,look,{x:a.x,z:a.z,y,heading:st.h,phase:st.p,walking});
    drawn.add(a);}
   people.end();return drawn;
  },
  dispose(){people.dispose();phase.clear();}};
}
// Cyclists as the characters on their bikes (cyclists.js): the pose at the rider's crank angle, two of CRANK frames blended.
export function drawRider(people,a,look,crank,opts){
 const f=((crank/(Math.PI*2))%1+1)%1*CRANK,i0=Math.floor(f)%CRANK,w=f-Math.floor(f);
 return people.draw(a,look,i0,1-w,(i0+1)%CRANK,w,opts);
}
// A pose that is somebody's reaction to what just happened (crowd-reaction.js, impacts.js), not what they were doing.
const REACTING=new Set(['flinch','wave','grabLow']);
// Whether a walker is the procedural figure's to draw for what it does: a pose of its own (phone, chat, bike...). Not one
// a reaction or a knock gave it: who was a character stays that character while they flinch, wave, film or fall ("people
// still switch texture when they wave to you, they turn into this roblox blocky character, can they keep their skin?",
// Daniel, 25 Dec 2026). Someone you talk to stays what they were (people-interaction.js talkAsModel).
export function ownPose(a){
 if(a.conversation)return !a.talkAsModel;
 const p=a.reaction?a.reaction.prevPose:a.knockdown&&a.knockdown.prevPose!==undefined?a.knockdown.prevPose:a.pose;
 return !!p&&!REACTING.has(p);
}
const Y_AXIS=new THREE.Vector3(0,1,0),X_AXIS=new THREE.Vector3(1,0,0),Z_AXIS=new THREE.Vector3(0,0,1),qTurn=new THREE.Quaternion(),hipDown=new THREE.Vector3();
// A knocked walker's character where the knock has put it (impacts.js body: the pelvis at x/y/z, facing heading, pitched
// and rolled), the same transform the procedural figure gets (impact-pose.js applyImpactPose). The model faces +Z.
export function placeKnocked(root,a,scale){
 const b=a.knockdown.body,q=root.quaternion.setFromAxisAngle(Y_AXIS,b.heading).multiply(qTurn.setFromAxisAngle(X_AXIS,b.pitch)).multiply(qTurn.setFromAxisAngle(Z_AXIS,b.roll));
 hipDown.set(0,-PIVOT,0).applyQuaternion(q);root.position.set(b.x+hipDown.x,.13+b.y+(a.deckY??groundAt(b.x,b.z))+hipDown.y,b.z+hipDown.z);
 q.multiply(qTurn.setFromAxisAngle(Y_AXIS,Math.PI));root.scale.setScalar(scale);
}
export function createSkinnedCrowd(lib,{max=10,range=24,pick=a=>a.id??0,onWalker=null}={}){
 const group=new THREE.Group();group.name='Rigged pedestrians (nearest)';
 if(warmer)for(const model of lib.models)warmer(model.scene); // the clones share these materials: compiled now, not when the first walker comes within range
 const pools=lib.models.map(()=>[]),slots=new Map(),drawn=new Set(),order=[];let total=0;
 // A figure for model m: a free one of that model, else a new one; and once `max` are made, a figure standing free for another model
 // gives way to it. The pools are by model, and without that a walker whose model had no free figure got none: he stayed the baked
 // character while he walked and turned into the procedural figure the moment he waved, flinched or was spoken to ("people still
 // switch skins when you talk with them", Daniel, 27 Dec 2026, after a minute's play had made all ten figures).
 function slotFor(m){const pool=pools[m];let s=pool.find(s=>!s.actor);if(s)return s;
  if(total>=max){const from=pools.find(p=>p.some(q=>!q.actor));if(!from)return null;const old=from.splice(from.findIndex(q=>!q.actor),1)[0];old.mixer.stopAllAction();old.mixer.uncacheRoot(old.root);group.remove(old.root);old.root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton?.dispose();});total--;}
  const model=lib.models[m],root=cloneSkinned(model.scene),mixer=new THREE.AnimationMixer(root),actions={};
  for(const k of ['Walk','Run','Idle','Wave','HitRecieve'])if(model.clips[k])actions[k]=mixer.clipAction(model.clips[k]); /* Wave, HitRecieve: a reaction's wave and flinch */
  s={m,root,mixer,actions,actor:null,state:null,height:model.height,gait:{}};root.visible=false;group.add(root);pool.push(s);total++;return s;}
 function play(s,state){if(s.state===state)return;const next=s.actions[state],prev=s.state&&s.actions[s.state];if(!next)return;
  next.reset().setEffectiveWeight(1).play();if(prev){prev.crossFadeTo(next,FADE,false);}s.state=state;}
 function release(a,s){s.root.visible=false;s.actor=null;s.state=null;s.gait={};s.mixer.stopAllAction();slots.delete(a);}
 return {group,drawn,
  // actors: the walkers; looks[i] their look (height); viewer: the camera's ground position. Returns the set drawn here.
  update(dt,viewer,actors,looks=[]){
   drawn.clear();if(!viewer||!actors?.length){for(const [a,s] of slots)release(a,s);return drawn;}
   order.length=0;
   for(let i=0;i<actors.length;i++){const a=actors[i];if(!a.edge||a.knockdown&&!a.knockdown.body||a.playerTaken||ownPose(a)||a.suitcase||looks[i]?.accessory==='stroller')continue; /* a pose of its own (phone, chat, bike...), a suitcase or a pram: the procedural figure draws it; someone you talk to stays the character they were */const d=hypot(a.x-viewer.x,a.z-viewer.z);if(d<range)order.push([a.knockdown||a.reaction?d-range:d,i]);} // the knocked and the reacting first: they are the ones being looked at, and must not change into the figure for want of a free character
   order.sort((p,q)=>p[0]-q[0]);if(order.length>max)order.length=max;
   const keep=new Set(order.map(([,i])=>actors[i]));
   for(const [a,s] of slots)if(!keep.has(a))release(a,s);
   for(const [,i] of order){const a=actors[i];let s=slots.get(a);
    if(!s){s=slotFor(Math.abs(pick(a)|0)%lib.models.length);if(!s)continue;s.actor=a;slots.set(a,s);}
    const look=looks[i]||{},k=(look.height||1.72)/s.height,kd=a.knockdown,speed=Math.abs(kd?kd.walk||0:a.speed||0);
    s.root.visible=true;
    if(kd){placeKnocked(s.root,a,k);s.gait.yaw=undefined;} // staggering, thrown, lying, getting up, walking back: where the knock has it
    else{s.root.position.set(a.x,(a.groundY??.13)+groundAt(a.x,a.z),a.z);s.root.scale.setScalar(k);
     s.root.rotation.set(0,smoothHeading(s.gait,(a.heading||0)+Math.PI,dt),0);} // the model faces +Z; a walker's heading 0 faces -Z
    const has=n=>s.actions[n]?n:null;
    const state=kd?(kd.phase==='gesture'&&has('Wave'))||(kd.phase==='stagger'&&has('HitRecieve'))||(kd.phase==='return'&&speed>IDLE?'Walk':'Idle')
     :(a.pose==='wave'&&has('Wave'))||(a.pose==='flinch'&&!(speed>IDLE)&&has('HitRecieve'))||(a.running||speed>RUN?'Run':speed>IDLE?'Walk':'Idle');play(s,state);
    const act=s.actions[state];if(act)act.timeScale=state==='Walk'?THREE.MathUtils.clamp(speed/(1.25*k),.55,1.7):state==='Run'?THREE.MathUtils.clamp(speed/(3.4*k),.7,1.6):1;
    s.mixer.update(dt);drawn.add(a);if(!kd)onWalker?.(a,look,{x:a.x,z:a.z,y:s.root.position.y,heading:s.root.rotation.y-Math.PI,phase:(act?act.time/(act.getClip().duration||1):0)%1,walking:state==='Walk'||state==='Run'});}
   return drawn;
  },
  dispose(){for(const pool of pools)for(const s of pool){s.mixer.stopAllAction();group.remove(s.root);}pools.forEach(p=>p.length=0);slots.clear();total=0;}};
}
