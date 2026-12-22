import * as THREE from 'three';

// Soft dark patches on the road under the cars, where the sun casts no shadow (2026-12-22). Phones run without the
// sun's shadow pass, and a car with nothing under it floats: from the low chase camera the black lower bumper and the
// tyres read as a slab hung behind the car ("the shadow looks like a spoiler"). One flat patch a car, a little larger
// than its body, dark under it and fading out over the last half metre: the look of the sky's light shut out by the
// car, which a real shadow map never gave either. One shared material: main.js switches it off where the sun does
// cast shadows (CAR_SHADOWS.on).
// Used by the player's car (a child of its model: player-car-renderer.js), the traffic (traffic-renderer.js) and the
// parked cars near the player (copenhagen/parked-cars.js), each as one more instanced draw at most.
export const CAR_SHADOW_RIM=[.75,.85]; // metres the patch reaches past the body's width and length
let shared=null;
// The patch's alpha over the unit square: 1 in the middle, 0 at the edge, the corners rounded (a superellipse).
export function shadowAlpha(u,v){const d=(Math.abs(u)**3.2+Math.abs(v)**3.2)**(1/3.2),k=Math.min(1,Math.max(0,(1-d)/.42));return k*k*(3-2*k);}
function material(){
 if(shared)return shared;
 let map=null;
 if(typeof document!=='undefined'){const S=64,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d'),img=g.createImageData(S,S);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const a=Math.round(255*shadowAlpha((x+.5)/S*2-1,(y+.5)/S*2-1)),k=(y*S+x)*4;img.data[k]=img.data[k+1]=img.data[k+2]=a;img.data[k+3]=255;}
  g.putImageData(img,0,0);map=new THREE.CanvasTexture(c);}
 shared=new THREE.MeshBasicMaterial({color:'#06080b',alphaMap:map,transparent:true,opacity:.62,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
 shared.name='Car ground shadow';shared.visible=false;return shared;
}
export const CAR_SHADOWS={get on(){return !!shared?.visible;},set on(v){material().visible=!!v;}};
const quad=()=>new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
// For one car, as a child of its model (origin at the wheels' foot): `width` by `length` are the body's.
export function carShadowMesh(width,length,y=.012){
 const m=new THREE.Mesh(quad().scale(width+CAR_SHADOW_RIM[0],1,length+CAR_SHADOW_RIM[1]).translate(0,y,0),material());
 m.name='Car ground shadow';m.castShadow=m.receiveShadow=false;m.renderOrder=3;m.userData.noOcclusion=true;return m;
}
// For many: an instanced pool of `max` patches. set(i, x, y, z, heading, width, length) places one; count is the caller's.
export function carShadowPool(max){
 const mesh=new THREE.InstancedMesh(quad(),material(),max);mesh.name='Car ground shadows';mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;mesh.renderOrder=3;
 mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
 const m=new THREE.Matrix4(),q=new THREE.Quaternion(),p=new THREE.Vector3(),s=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
 mesh.userData.set=(i,x,y,z,heading,width,length)=>{m.compose(p.set(x,y,z),q.setFromAxisAngle(UP,heading),s.set(width+CAR_SHADOW_RIM[0],1,length+CAR_SHADOW_RIM[1]));mesh.setMatrixAt(i,m);};
 return mesh;
}
