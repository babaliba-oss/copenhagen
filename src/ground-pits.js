import * as THREE from 'three';

// Wells in the ground: a stair down to a station (src/station.js builds what is below). The ground is one height field
// with the street surfaces laid on it, so a way down had nowhere to go: Nørreport's stairs were boxes on the paving
// ("that barrier should not be there", "you get the entry to metro and train there", Daniel, 25 Dec). The ground's
// materials leave the wells' rectangles out; nothing else about the ground changes (its height stays, so a well is
// closed to feet and wheels by what stands round it).
export const MAX_PITS=12;
const U={uPitA:{value:Array.from({length:MAX_PITS},()=>new THREE.Vector4(0,0,-1,-1))},uPitB:{value:Array.from({length:MAX_PITS},()=>new THREE.Vector2(1,0))},uPitBox:{value:new THREE.Vector4(1,1,0,0)},uPitN:{value:0}};
const cut=new Set();
// A ground material that leaves the wells out (chained after whatever the material already does when it compiles).
export function cutPits(material){
 const original=material.onBeforeCompile?.bind(material),cache=material.customProgramCacheKey?.bind(material);
 material.onBeforeCompile=(shader,renderer)=>{original?.(shader,renderer);Object.assign(shader.uniforms,U);
  shader.vertexShader='varying vec3 vPitWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPitWorld=(modelMatrix*vec4(position,1.0)).xyz;');
  shader.fragmentShader=`varying vec3 vPitWorld;\nuniform vec4 uPitA[${MAX_PITS}];uniform vec2 uPitB[${MAX_PITS}];uniform vec4 uPitBox;uniform int uPitN;\n`+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
#ifdef GROUND_PITS
 if(vPitWorld.x>uPitBox.x&&vPitWorld.x<uPitBox.z&&vPitWorld.z>uPitBox.y&&vPitWorld.z<uPitBox.w){for(int i=0;i<${MAX_PITS};i++){if(i>=uPitN)break;vec2 d=vPitWorld.xz-uPitA[i].xy;vec2 l=vec2(d.x*uPitB[i].x+d.y*uPitB[i].y,d.y*uPitB[i].x-d.x*uPitB[i].y);if(abs(l.x)<uPitA[i].z&&abs(l.y)<uPitA[i].w)discard;}}
#endif
`);};
 material.customProgramCacheKey=()=>(cache?.()||'')+'-pits';cut.add(material);material.needsUpdate=true;
}
// wells: [{at:[x,z], yaw, half:[along, across]}], the first MAX_PITS of them. An empty list closes the ground again.
export function setPits(wells=[]){
 const list=wells.slice(0,MAX_PITS);let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;
 list.forEach((w,i)=>{const r=Math.hypot(w.half[0],w.half[1]);U.uPitA.value[i].set(w.at[0],w.at[1],w.half[0],w.half[1]);U.uPitB.value[i].set(Math.cos(w.yaw),Math.sin(w.yaw));x0=Math.min(x0,w.at[0]-r);z0=Math.min(z0,w.at[1]-r);x1=Math.max(x1,w.at[0]+r);z1=Math.max(z1,w.at[1]+r);});
 U.uPitN.value=list.length;U.uPitBox.value.set(x0,z0,x1,z1);
 for(const m of cut){const on='GROUND_PITS' in (m.defines||{});if(!!list.length===on)continue;const d={...m.defines};if(list.length)d.GROUND_PITS='';else delete d.GROUND_PITS;m.defines=d;m.needsUpdate=true;}
 return list.length;
}
// Is this point in a well as the shader sees it (for tests and for what stands on the ground).
export function inPit(x,z){for(let i=0;i<U.uPitN.value;i++){const a=U.uPitA.value[i],b=U.uPitB.value[i],dx=x-a.x,dz=z-a.y,l=dx*b.x+dz*b.y,t=dz*b.x-dx*b.y;if(Math.abs(l)<a.z&&Math.abs(t)<a.w)return true;}return false;}
