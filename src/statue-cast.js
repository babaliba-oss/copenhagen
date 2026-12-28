import * as THREE from 'three';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
import {mergeVertices,toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
import {rigOf,measure,pose,POSE_HEIGHT,standSpecFrom} from './people-poses.js';

// Statues cast from the game's own models ("the statues is good, but make them more realistic pls... not like this playdough
// stuff", Daniel, 28 Dec 2026: the fishwife on Gammel Strand stood as a cone under a ball). A character of the crowd (the
// Quaternius figures, CC0: skinned-people.js) is put in a pose, its skin taken as it then stands and given one colour, so a
// statue has a body, a face, hands and the folds of its clothes; the coach horse of 1760 ("Armored Horse" by naminoff, CC BY
// 4.0: copenhagen/gait.js) is stood the same way, its legs turned about the pivots its model carries. Nothing here draws:
// the geometries are positions, an index and normals, for whoever builds the monument.

const CREASE=.9; // radians: edges sharper than this stay edges (a hem, a brim), the rest is rounded as a cast is
const finish=g=>{const w=mergeVertices(g,1e-4);g.dispose();const c=toCreasedNormals(w,CREASE);w.dispose();return c;};

// model: {scene, clips, height} (loadPeopleModels). spec: a pose (people-poses.js: hipY, hipZ, lean, feet, hands; in a 1.74 m
// person's metres, facing +Z, the origin on the ground under the hips), or a function (stand, m, s) => pose from the model's
// own standing pose and measures, or nothing for the model as it stands idle. keep(x,y,z,r,g,b): which of the idle figure's
// vertices are cast, by where they are and the model's colour there (a crown left off). -> {geometry, marks:{wristL,wristR,shoulderL,shoulderR,head,hip}, height} or null
export function castFigure(model,{spec=null,keep=null}={}){
 if(!model?.scene||!model.clips?.Idle)return null;
 const root=cloneSkinned(model.scene);let mesh=null;root.traverse(o=>{if(o.isSkinnedMesh&&!mesh)mesh=o;});if(!mesh)return null;
 root.position.set(0,0,0);root.rotation.set(0,0,0);root.scale.setScalar(1);
 const mixer=new THREE.AnimationMixer(root);mixer.clipAction(model.clips.Idle).play();mixer.setTime(0);root.updateMatrixWorld(true);
 const bones=rigOf(root);if(!bones)return null;
 const src=mesh.geometry,n=src.attributes.position.count,v=new THREE.Vector3(),grab=(off=null)=>{const a=new Float32Array(n*3);for(let i=0;i<n;i++){mesh.getVertexPosition(i,v);v.applyMatrix4(mesh.matrixWorld);if(off)v.add(off);a[i*3]=v.x;a[i*3+1]=v.y;a[i*3+2]=v.z;}return a;};
 const idle=keep?grab():null,m=measure(bones),s=model.height/POSE_HEIGHT,sp=typeof spec==='function'?spec(standSpecFrom(m,s),m,s):spec;
 const off=sp?pose(root,bones,m,sp,s):new THREE.Vector3();root.updateMatrixWorld(true);
 const P=grab(off);let index=src.index?Array.from(src.index.array):Array.from({length:n},(_,i)=>i);
 if(keep){const col=src.attributes.color,ok=i=>keep(idle[i*3],idle[i*3+1],idle[i*3+2],col?col.getX(i):1,col?col.getY(i):1,col?col.getZ(i):1),out=[];for(let t=0;t<index.length;t+=3)if(ok(index[t])&&ok(index[t+1])&&ok(index[t+2]))out.push(index[t],index[t+1],index[t+2]);index=out;}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setIndex(index);
 const at=k=>bones[k]?bones[k].getWorldPosition(new THREE.Vector3()).add(off):null;
 const marks={wristL:at('handL'),wristR:at('handR'),elbowL:at('foreL'),elbowR:at('foreR'),shoulderL:at('armL'),shoulderR:at('armR'),head:at('head'),hip:m.hip.clone().add(off)};
 mixer.stopAllAction();mixer.uncacheRoot(root);
 return {geometry:finish(g),marks,height:model.height,s};
}

// horse: {geometry (with `_leg`: leg 0..3 or -1, swing weight, knee weight), pivots:{front:{hip:[y,z],knee:[y,z]},hind:{...}}}
// (loadArmouredHorse; the model looks along -Z). swing[leg]: radians its leg is turned forward about the shoulder or hip;
// knee[leg]: radians its knee or hock is bent (a fore hoof folds back, a hind hoof comes forward). Legs 0 and 1 are the fore legs.
// -> a geometry looking along +Z, its hooves on y 0, or null
export function castHorse(horse,{swing=[0,0,0,0],knee=[0,0,0,0]}={}){
 const src=horse?.geometry,piv=horse?.pivots,leg=src?.attributes?._leg;if(!src||!piv?.front||!piv.hind||!leg)return null;
 const p=src.attributes.position,n=p.count,P=new Float32Array(n*3);
 const turn=(y,z,py,pz,a)=>{const c=Math.cos(a),s=Math.sin(a),dy=y-py,dz=z-pz;return [py+c*dy-s*dz,pz+s*dy+c*dz];};
 for(let i=0;i<n;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const l=Math.round(leg.getX(i));
  if(l>=0&&l<4){const pv=l<2?piv.front:piv.hind;[y,z]=turn(y,z,pv.knee[0],pv.knee[1],(knee[l]||0)*leg.getZ(i)*(l<2?-1:1));[y,z]=turn(y,z,pv.hip[0],pv.hip[1],(swing[l]||0)*leg.getY(i));}
  P[i*3]=-x;P[i*3+1]=y;P[i*3+2]=-z;} // turned to look along +Z
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setIndex(src.index?Array.from(src.index.array):Array.from({length:n},(_,i)=>i));
 return finish(g);
}
// Where a rider sits: the top of the saddle, from the horse's own back (a cast horse, looking along +Z). -> {y, z}
export function saddleOf(horse,{from=-.62,to=-.18,half=.1}={}){const p=horse.attributes.position;let y=-Infinity;for(let i=0;i<p.count;i++){const z=p.getZ(i);if(z>from&&z<to&&Math.abs(p.getX(i))<half)y=Math.max(y,p.getY(i));}return {y,z:(from+to)/2};}

// A cast's colours: one metal or stone, lighter where the weather reaches (faces that look up), darker under, with a little
// change from place to place so a large even face is not one flat colour. Sets the geometry's `color`.
export function patina(g,{base='#5a8f79',light='#7fb39b',dark='#34584a',grain=.06}={}){
 const p=g.attributes.position,nrm=g.attributes.normal,n=p.count,a=new Float32Array(n*3),B=new THREE.Color(base),L=new THREE.Color(light),D=new THREE.Color(dark),c=new THREE.Color();
 for(let i=0;i<n;i++){const up=nrm?nrm.getY(i):0,h=Math.sin(p.getX(i)*37.1+p.getY(i)*19.7+p.getZ(i)*29.3)*43758.5453,r=(h-Math.floor(h)-.5)*2*grain;
  c.copy(B);if(up>0)c.lerp(L,up*.7);else c.lerp(D,-up*.8);a[i*3]=Math.max(0,c.r*(1+r));a[i*3+1]=Math.max(0,c.g*(1+r));a[i*3+2]=Math.max(0,c.b*(1+r));}
 g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;}
