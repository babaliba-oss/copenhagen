import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {groundAt,waterAt} from '../terrain.js';
import {flagInstances} from '../instance-upload.js';
import {carShadowPool,CAR_SHADOWS} from '../car-shadows.js';
import {createParkedCarSource} from '../parked-car-sources.js';
const SHADE_MAX=200; // patches under the parked cars drawn in detail (60 m round a phone, 110 m elsewhere)

// Parked cars along the kerbs (scripts/parked-cars.py → parked.json). Instanced meshes for the painted body
// (per-car colour) and the fixed parts (glass, tyres, lights): the detailed Blender bodies near the player, a
// simple low-poly car (~250 triangles instead of ~3,800) further out, nothing beyond view range. The batches are
// city-wide pools refilled with the cars in range (CHUNK is the lookup grid). Each car is a box the player's car can push (step()); walkers get them as boxes (near()).
// On foot the player can take any of them (sources(): player-travel.js): it leaves the kerb and is driven in its own body and paint.
export const SCRAPE=1.2; // m/s into a parked car's side: under this it is a scrape (no spin)
export const GLANCE=.4; // metres two cars lie beside each other when they meet end on: under this the corner is clipped, not rammed
export const SIDESWIPE=.3; // of the turn a blow gives when it comes across the parked car's side: swiped at speed in a narrow street it is set a little askew, not swung into the lane (the robot's pictures on ship 216: slanted cars in 60 of 355, in streets it squeezes through fast)
export const TIDY={after:60,beyond:120}; // a knocked car stands still this long (s) with the player this far off (m, past where the detailed cars are drawn): it is back at its kerb. It waited for 440 m, so a street the player stayed near kept its slanted cars for good
export const PARKED_REACH={scale:1}; // the draw range times this (main.js: the quality governor's last step)
const CHUNK=150,PHONE=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches,NEAR=PHONE?60:110,RANGE=PHONE?320:420; /* the 3,800-triangle cars only this close: with the kerbs widened to the city's (kk-kerbs.py) there are 4x the cars, and within the old 90/170 m up to 113/277 detailed cars stood round one spot; at 60/110 m it is at most 62/142, about what the old radii drew before (71/144) */
const paint=(g,hex)=>{const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();n.deleteAttribute('uv');const c=new THREE.Color(hex),a=new Float32Array(n.attributes.position.count*3);for(let i=0;i<a.length;i+=3)a.set([c.r,c.g,c.b],i);n.setAttribute('color',new THREE.BufferAttribute(a,3));return n;};
// A box whose top face is pulled in (cabin taper). Forward is -Z.
function taper(w,h,d,x,y,z,inX,inFront,inBack){
 const g=new THREE.BoxGeometry(w,h,d).translate(x,y,z),p=g.attributes.position;
 for(let i=0;i<p.count;i++)if(p.getY(i)>y){p.setX(i,p.getX(i)*(1-inX));p.setZ(i,p.getZ(i)<z?p.getZ(i)+inFront:p.getZ(i)-inBack);}
 g.computeVertexNormals();return g;
}
function bodyGeometry(){
 return mergeGeometries([paint(taper(1.76,.62,4.25,0,.62,0,.02,.12,.08),'#ffffff'),paint(taper(1.6,.1,2.2,0,1.52,.25,.04,.05,.05),'#ffffff'),
  paint(new THREE.BoxGeometry(1.8,.08,.9).translate(0,.95,-1.62),'#ffffff')]);
}
function fixedGeometry(){
 const parts=[paint(taper(1.62,.6,2.5,0,1.22,.22,.1,.42,.28),'#1a2229')];
 for(const [x,z] of [[-.78,-1.32],[.78,-1.32],[-.78,1.32],[.78,1.32]])parts.push(paint(new THREE.CylinderGeometry(.33,.33,.22,10).rotateZ(Math.PI/2).translate(x,.33,z),'#151617'));
 for(const x of [-.6,.6]){parts.push(paint(new THREE.BoxGeometry(.32,.12,.04).translate(x,.78,-2.13),'#f3f1e6'));parts.push(paint(new THREE.BoxGeometry(.34,.12,.04).translate(x,.82,2.13),'#9e1f1a'));}
 parts.push(paint(new THREE.BoxGeometry(.52,.11,.02).translate(0,.55,2.14),'#f2f2f2'),paint(new THREE.BoxGeometry(1.8,.18,4.3).translate(0,.3,0),'#2a2c2e'));
 return mergeGeometries(parts);
}

// Blender bodies (scripts/blender/vehicles.py) when installed: the painted panels per instance colour, the rest
// (glass, trim, lamps, plates) baked to vertex colours, wheels added. Four types, cycled along the kerb.
const PART_COLOURS={glass:'#121c22',black:'#1b1f22',rubber:'#202326',chrome:'#c9ced0',head:'#e9eee6',tail:'#9e1f1a',plate:'#eff2e8'};
function blenderCar(parts,spec){
 const body=parts.get('paint');if(!body)return null;
 const fixed=[];for(const [name,g] of parts)if(name!=='paint')fixed.push(paint(g.clone(),PART_COLOURS[name]||'#222'));
 for(const sx of [-1,1])for(const sz of [-1,1]){const r=spec.r;fixed.push(paint(new THREE.CylinderGeometry(r,r,.21,14).rotateZ(Math.PI/2).translate(sx*(spec.w/2-.06),r,sz*spec.wb/2),'#151617'));fixed.push(paint(new THREE.CylinderGeometry(r*.62,r*.62,.215,12).rotateZ(Math.PI/2).translate(sx*(spec.w/2-.06),r,sz*spec.wb/2),'#9aa1a4'));}
 return {body:paint(body.clone(),'#ffffff'),fixed:mergeGeometries(fixed)};
}
export function createParkedCars(data,{bodies=[],skip=null}={}){ // skip(x,z): leave a car out (on a bridge, over water)
 const group=new THREE.Group();group.name='Parked cars';
 const cars=(data?.cars||[]).filter(c=>!skip?.(c[0],c[1])),paints=(data?.paints||['#ccc']).map(h=>{const c=new THREE.Color(h),l=c.r*.3+c.g*.55+c.b*.15;return l<.035?c.lerp(new THREE.Color('#4a4e55'),.55):c;}); // black and navy read as holes in shadow
 if(!cars.length)return {group,obstacles:[],update(){},step:()=>0,near:(x,z,r,out=[])=>out,sources:(x,z,out=[])=>out,movedBodies:(out=[])=>out,hideAlong:()=>0,moved:()=>0,lastHit:()=>-1};
 const built=bodies.map(b=>({type:b.type,model:blenderCar(b.parts,b.spec)})).filter(b=>b.model),models=built.map(b=>b.model),types=built.map(b=>b.type||'sedan'),simple={body:bodyGeometry(),fixed:fixedGeometry()};
 const bodyMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.15}),fixedMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.4,metalness:.2});
 // Every car's pose, paint and body style, once; the drawn batches are pools refilled with the cars in range as the
 // player moves: two batches per body style near, two for the low-poly cars further out (it was that many per
 // 150 m chunk, 20-40 draw calls along a street of parked cars).
 const n=cars.length,poses=new Float32Array(n*16),style=new Uint8Array(n),cells=new Map(),obstacles=[];
 const m=new THREE.Matrix4(),q=new THREE.Quaternion(),v=new THREE.Vector3(),one=new THREE.Vector3(1,1,1),UP=new THREE.Vector3(0,1,0);
 cars.forEach((c,i)=>{const [x,z,yaw]=c;m.compose(v.set(x,groundAt(x,z),z),q.setFromAxisAngle(UP,yaw),one).toArray(poses,i*16);
  style[i]=models.length?Math.abs(Math.round(x*7+z*13))%models.length:0;
  const k=Math.floor(x/CHUNK)*100000+Math.floor(z/CHUNK);let l=cells.get(k);if(!l)cells.set(k,l=[]);l.push(i);
  const co=Math.cos(yaw),si=Math.sin(yaw),ring=[[-.9,-2.15],[.9,-2.15],[.9,2.15],[-.9,2.15]].map(([a,d])=>[x+a*co+d*si,z-a*si+d*co]);
  obstacles.push({id:`parked-car-${i}`,name:'parked car',rings:[ring],bbox:[Math.min(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[1]))]});});
 const pool=(geometry,material,name,coloured)=>{const mesh=new THREE.InstancedMesh(geometry,material,n);mesh.name=name;mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  if(coloured)mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage);group.add(mesh);return mesh;};
 const near=(models.length?models:[simple]).map(model=>[pool(model.body,bodyMat,'Parked cars (detailed)',true),pool(model.fixed,fixedMat,'Parked cars (detailed)',false)]);
 const far=[pool(simple.body,bodyMat,'Parked cars (far)',true),pool(simple.fixed,fixedMat,'Parked cars (far)',false)];
 const shade=carShadowPool(SHADE_MAX);group.add(shade); // a soft dark patch under each car drawn in detail, where the sun casts no shadow (car-shadows.js)
 const batches=[...near.flat(),...far];let at=null,dirty=false;const hidden=new Set(),taken=new Set(); // ?cinematic hides the few parked where the trailer car's lane runs (hideAlong); taken: the ones the player drove off in
 function put(mesh,i,colour){const k=mesh.count++;mesh.instanceMatrix.array.set(poses.subarray(i*16,i*16+16),k*16);if(colour)colour.toArray(mesh.instanceColor.array,k*3);}
 // Pushable: each car is a box the player's car shoves (it slides on its tyres and stops against walls and the next car),
 // instead of a fixed obstacle you got wedged against. Back at its kerb spot a minute after it was left out of sight.
 const px=new Float32Array(n),pz=new Float32Array(n),pyaw=new Float32Array(n),vx=new Float32Array(n),vz=new Float32Array(n),vw=new Float32Array(n),idle=new Float32Array(n),moved=new Set();
 cars.forEach(([x,z,yaw],i)=>{px[i]=x;pz[i]=z;pyaw[i]=yaw;});
 const pose=i=>{m.compose(v.set(px[i],groundAt(px[i],pz[i]),pz[i]),q.setFromAxisAngle(UP,pyaw[i]),one).toArray(poses,i*16);};
 const nearby=(x,z,out)=>{out.length=0;const i=Math.floor(x/CHUNK),j=Math.floor(z/CHUNK);for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++)for(const c of cells.get((i+di)*100000+j+dj)||[])if(!hidden.has(c)&&Math.abs(px[c]-x)<8&&Math.abs(pz[c]-z)<8)out.push(c);for(const c of moved)if(!out.includes(c)&&Math.abs(px[c]-x)<8&&Math.abs(pz[c]-z)<8)out.push(c);return out;};
 // Separating axes for two boxes (centre, heading, half width, half length): null or {nx,nz,depth}, n from A to B.
 const sat=(ax,az,ah,aw,al,bx,bz,bh,bw,bl)=>{const dx=bx-ax,dz=bz-az;let best=null,side=null,k=0;
  for(const [ux,uz] of [[Math.sin(ah),Math.cos(ah)],[Math.cos(ah),-Math.sin(ah)],[Math.sin(bh),Math.cos(bh)],[Math.cos(bh),-Math.sin(bh)]]){
   const ra=al*Math.abs(Math.sin(ah)*ux+Math.cos(ah)*uz)+aw*Math.abs(Math.cos(ah)*ux-Math.sin(ah)*uz),rb=bl*Math.abs(Math.sin(bh)*ux+Math.cos(bh)*uz)+bw*Math.abs(Math.cos(bh)*ux-Math.sin(bh)*uz),d=dx*ux+dz*uz,o=ra+rb-Math.abs(d);
   if(o<=0)return null;const c={nx:d<0?-ux:ux,nz:d<0?-uz:uz,depth:o,across:k%2===1};k++;if(!best||o<best.depth)best=c;if(c.across&&(!side||o<side.depth))side=c;}
  // A corner clipped: the boxes meet end on (the least overlap is along a car's length) but lie beside each other by less than GLANCE. The
  // contact is then taken across, as a scrape along the side: met end on, the player's car was stopped dead by 18 cm of a parked car's corner
  // and the parked car was knocked round (the robot "pressed between a teal car and a brick wall", 27 Dec 2026).
  return !best.across&&side&&side.depth<GLANCE?side:best;};
 const HW=.9,HL=2.15,PW=.98,PL=2.3,list=[],others=[];
 const solid=(world,x,z)=>world?.buildings?.at(x,z)||world?.collisionBuildings?.at(x,z)||wet(x,z),wet=(x,z)=>{const w=waterAt(x,z);return w!==null&&groundAt(x,z)<w+.3;},free=(i,x,z,world)=>!solid(world,x,z)&&!solid(world,x+Math.sin(pyaw[i])*HL,z+Math.cos(pyaw[i])*HL)&&!solid(world,x-Math.sin(pyaw[i])*HL,z-Math.cos(pyaw[i])*HL); // houses, the city model's own houses and the water
 const shove=(i,dx,dz,world)=>{if(!free(i,px[i]+dx,pz[i]+dz,world)){vx[i]=vz[i]=vw[i]=0;return false;}px[i]+=dx;pz[i]+=dz;moved.add(i);idle[i]=0;dirty=true;pose(i);return true;}; // posed at once: a slow creep never reaches the sliding pass
 // car: the player's car while driving (null otherwise). Returns the hardest impact speed this step (m/s), 0 for none.
 function step(dt,car,world){let hit=0;
  if(car){const h=car.heading,fx=-Math.sin(h),fz=-Math.cos(h);
   for(const i of nearby(car.x,car.z,list)){const c=sat(car.x,car.z,h,PW,PL,px[i],pz[i],pyaw[i],HW,HL);if(!c)continue;
    const {nx,nz,depth,across}=c,pvx=fx*car.speed,pvz=fz*car.speed,vn=(pvx-vx[i])*nx+(pvz-vz[i])*nz;
    const pushed=shove(i,nx*depth*.7,nz*depth*.7,world),back=pushed?.3:1; // a car pinned against a wall stops you like a wall
    car.x-=nx*depth*back;car.z-=nz*depth*back;
    if(vn>0){const J=pushed?vn*.55:0;vx[i]+=nx*J;vz[i]+=nz*J;
     const rx=car.x-px[i],rz=car.z-pz[i];if(vn>SCRAPE)vw[i]=Math.max(-1.5,Math.min(1.5,vw[i]+(rz*nx-rx*nz)*J*.06*(across?SIDESWIPE:1))); // a scrape in passing moves a parked car over, it does not swing it round: brushed at one end at walking pace it stood askew with its other end in the lane, and the traffic stopped for it (the robot's pictures of 27 Dec 2026, some twenty spots in narrow streets)
     const keep=pushed?.5:1,nvx=pvx-nx*vn*keep,nvz=pvz-nz*vn*keep;car.speed=nvx*fx+nvz*fz;if(vn>hit){hit=vn;lastHit=i;}}}}
  // Sliding cars: tyre friction, then the next car along the kerb takes the push.
  for(const i of moved){const sp=Math.hypot(vx[i],vz[i]);
   if(sp<.05&&Math.abs(vw[i])<.02){vx[i]=vz[i]=vw[i]=0;idle[i]+=dt;
    if(idle[i]>TIDY.after){const fx0=cars[i][0],fz0=cars[i][1],p=car||lastFocus;if(p&&Math.hypot(p.x-px[i],p.z-pz[i])>TIDY.beyond&&Math.hypot(p.x-fx0,p.z-fz0)>TIDY.beyond){px[i]=fx0;pz[i]=fz0;pyaw[i]=cars[i][2];pose(i);moved.delete(i);dirty=true;}}
    continue;}
   const k=Math.max(0,1-6*dt/Math.max(sp,1e-3));vx[i]*=k;vz[i]*=k;vw[i]*=Math.exp(-3*dt);
   if(!shove(i,vx[i]*dt,vz[i]*dt,world))continue;pyaw[i]+=vw[i]*dt;
   for(const j of nearby(px[i],pz[i],others)){if(j===i)continue;const c=sat(px[i],pz[i],pyaw[i],HW,HL,px[j],pz[j],pyaw[j],HW,HL);if(!c)continue;
    const vn=(vx[i]-vx[j])*c.nx+(vz[i]-vz[j])*c.nz;if(shove(j,c.nx*c.depth,c.nz*c.depth,world)){if(vn>0){vx[j]+=c.nx*vn*.5;vz[j]+=c.nz*vn*.5;vx[i]-=c.nx*vn*.5;vz[i]-=c.nz*vn*.5;}}else{px[i]-=c.nx*c.depth;pz[i]-=c.nz*c.depth;vx[i]=vz[i]=0;}}
   pose(i);}
  return hit;}
 let lastFocus=null,lastHit=-1;
 // Boxes for a walker or rider (they don't push cars): {x,z,heading,halfWidth,halfLength}.
 const nearBoxes=(x,z,r,out=[])=>{for(const i of nearby(x,z,list))if(Math.hypot(px[i]-x,pz[i]-z)<r)out.push({x:px[i],z:pz[i],heading:pyaw[i],halfWidth:HW,halfLength:HL,kerb:true});return out;};
 // points: [[x,z],...] along a route; every car within r of one is hidden (and no longer an obstacle). Without points, all come back.
 const hideAlong=(points=[],r=1.7)=>{for(const c of hidden)if(!taken.has(c))obstacles[c].disabled=false;hidden.clear();for(const c of taken)hidden.add(c);
  for(const [x,z] of points){const i=Math.floor(x/CHUNK),j=Math.floor(z/CHUNK);for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++)for(const c of cells.get((i+di)*100000+j+dj)||[])if(!hidden.has(c)&&Math.hypot(poses[c*16+12]-x,poses[c*16+14]-z)<r+1.2){hidden.add(c);obstacles[c].disabled=true;}}
  at=null;return hidden.size;};
 // The cars within reach of a walker at (x,z), each as something to get into (parked-car-sources.js: claim() when the
 // player takes it, release() when it is given back). One object per car, made when first asked for. Taken, the car is
 // gone from the kerb, with its box; given back (left 300 m behind, or a new start) it stands at its kerb spot again.
 const sourceOf=new Map(),reach=[];
 const sourceFor=i=>{let s=sourceOf.get(i);
  if(!s){const actor={id:`parked-car-${i}`,x:px[i],z:pz[i],heading:pyaw[i],speed:0,edge:{},parked:true,halfWidth:HW,halfLength:HL};
   s=createParkedCarSource({id:actor.id,label:'Parked car',actor,obstacle:obstacles[i],visual:{type:types[style[i]]||'sedan',paint:'#'+paints[cars[i][3]%paints.length].getHexString()},
    setHidden:gone=>{if(gone){hidden.add(i);taken.add(i);moved.delete(i);vx[i]=vz[i]=vw[i]=0;}else{hidden.delete(i);taken.delete(i);px[i]=cars[i][0];pz[i]=cars[i][1];pyaw[i]=cars[i][2];pose(i);}at=null;dirty=true;}});
   s.covers=b=>!!b.kerb&&Math.abs(b.x-actor.x)<.05&&Math.abs(b.z-actor.z)<.05; // its own box among a walker's obstacles (near()): not in the way to its door
   sourceOf.set(i,s);}
  else if(!taken.has(i)){s.actor.x=px[i];s.actor.z=pz[i];s.actor.heading=pyaw[i];} // pushed since it was last asked for
  return s;};
 const sources=(x,z,out=[])=>{out.length=0;for(const i of nearby(x,z,reach))out.push(sourceFor(i));return out;};
 // Pushed cars (off their kerb spot, maybe into a lane) for traffic and police: {x,z,heading,hl,hw,speed}. One object per car, reused.
 const bodyOf=[],movedBodies=(out=[])=>{for(const i of moved){const b=bodyOf[i]??={hl:HL,hw:HW,speed:0,pushedCar:true};b.x=px[i];b.z=pz[i];b.heading=pyaw[i];b.speed=Math.hypot(vx[i],vz[i]);out.push(b);}return out;};
 return {group,obstacles,hideAlong,step,near:nearBoxes,sources,movedBodies,moved:()=>moved.size,lastHit:()=>lastHit,update(p){if(!p)return;lastFocus={x:p.x,z:p.z};if(!dirty&&at&&Math.hypot(at[0]-p.x,at[1]-p.z)<12)return;at=[p.x,p.z];dirty=false;
  for(const b of batches)b.count=0;let shaded=0;const patches=CAR_SHADOWS.on;
  const R=RANGE*PARKED_REACH.scale,i0=Math.floor((p.x-R)/CHUNK),i1=Math.floor((p.x+R)/CHUNK),j0=Math.floor((p.z-R)/CHUNK),j1=Math.floor((p.z+R)/CHUNK);
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++)for(const c of cells.get(i*100000+j)||[]){const dx=poses[c*16+12]-p.x,dz=poses[c*16+14]-p.z,d=Math.hypot(dx,dz);if(d>=R)continue;
   if(hidden.has(c))continue;const paint=paints[cars[c][3]%paints.length],[body,fixed]=d<NEAR?near[style[c]]:far;put(body,c,paint);put(fixed,c,null);
   if(patches&&d<NEAR&&shaded<SHADE_MAX)shade.userData.set(shaded++,poses[c*16+12],poses[c*16+13]+.11,poses[c*16+14],pyaw[c],HW*2,HL*2);}
  shade.count=shaded;shade.visible=shaded>0;flagInstances(shade,shaded,false);
  for(const b of batches)flagInstances(b); // an empty batch is not sent at all: its empty range sent the whole 0.84 MB pool
 }};
}
