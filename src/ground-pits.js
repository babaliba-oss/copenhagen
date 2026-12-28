import * as THREE from 'three';

// Wells in the ground: a stair down to a station (src/station.js builds what is below). The ground is one height field
// with the street surfaces laid on it, so a way down had nowhere to go: Nørreport's stairs were boxes on the paving
// ("that barrier should not be there", "you get the entry to metro and train there", Daniel, 25 Dec). The ground's
// materials leave the wells' rectangles out; nothing else about the ground changes (its height stays, so a well is
// closed to feet and wheels by what stands round it).
export const MAX_PITS=12,MAX_CUTS=2,CUT_EDGES=8;
const U={uCutE:{value:Array.from({length:MAX_CUTS*CUT_EDGES},()=>new THREE.Vector3(0,0,1))},uCutN:{value:Array(MAX_CUTS).fill(0)},uCutBox:{value:new THREE.Vector4(1,1,0,0)},uPitA:{value:Array.from({length:MAX_PITS},()=>new THREE.Vector4(0,0,-1,-1))},uPitB:{value:Array.from({length:MAX_PITS},()=>new THREE.Vector2(1,0))},uPitBox:{value:new THREE.Vector4(1,1,0,0)},uPitN:{value:0}};
const cut=new Set();
// A ground material that leaves the wells out (chained after whatever the material already does when it compiles).
export function cutPits(material){
 const original=material.onBeforeCompile?.bind(material),cache=material.customProgramCacheKey?.bind(material);
 material.onBeforeCompile=(shader,renderer)=>{original?.(shader,renderer);Object.assign(shader.uniforms,U);
  shader.vertexShader='varying vec3 vPitWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPitWorld=(modelMatrix*vec4(position,1.0)).xyz;');
  shader.fragmentShader=`varying vec3 vPitWorld;\nuniform vec4 uPitA[${MAX_PITS}];uniform vec2 uPitB[${MAX_PITS}];uniform vec4 uPitBox;uniform int uPitN;uniform vec3 uCutE[${MAX_CUTS*CUT_EDGES}];uniform int uCutN[${MAX_CUTS}];uniform vec4 uCutBox;\n`+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
#ifdef GROUND_PITS
 if(vPitWorld.x>uPitBox.x&&vPitWorld.x<uPitBox.z&&vPitWorld.z>uPitBox.y&&vPitWorld.z<uPitBox.w){for(int i=0;i<${MAX_PITS};i++){if(i>=uPitN)break;vec2 d=vPitWorld.xz-uPitA[i].xy;vec2 l=vec2(d.x*uPitB[i].x+d.y*uPitB[i].y,d.y*uPitB[i].x-d.x*uPitB[i].y);if(abs(l.x)<uPitA[i].z&&abs(l.y)<uPitA[i].w)discard;}}
#endif
#ifdef GROUND_CUTS
 if(vPitWorld.x>uCutBox.x&&vPitWorld.x<uCutBox.z&&vPitWorld.z>uCutBox.y&&vPitWorld.z<uCutBox.w){for(int c=0;c<${MAX_CUTS};c++){int n=uCutN[c];if(n<3)continue;bool inside=true;for(int e=0;e<${CUT_EDGES};e++){if(e>=n)break;vec3 E=uCutE[c*${CUT_EDGES}+e];if(E.x*vPitWorld.x+E.y*vPitWorld.z+E.z>0.)inside=false;}if(inside)discard;}}
#endif
`);};
 material.customProgramCacheKey=()=>(cache?.()||'')+'-pits';cut.add(material);material.needsUpdate=true;
}
const define=(name,on)=>{for(const m of cut){if(name in (m.defines||{})===on)continue;const d={...m.defines};if(on)d[name]='';else delete d[name];m.defines=d;m.needsUpdate=true;}};
// wells: [{at:[x,z], yaw, half:[along, across]}], the first MAX_PITS of them. An empty list closes the ground again.
export function setPits(wells=[]){
 const list=wells.slice(0,MAX_PITS);let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;
 list.forEach((w,i)=>{const r=Math.hypot(w.half[0],w.half[1]);U.uPitA.value[i].set(w.at[0],w.at[1],w.half[0],w.half[1]);U.uPitB.value[i].set(Math.cos(w.yaw),Math.sin(w.yaw));x0=Math.min(x0,w.at[0]-r);z0=Math.min(z0,w.at[1]-r);x1=Math.max(x1,w.at[0]+r);z1=Math.max(z1,w.at[1]+r);});
 U.uPitN.value=list.length;U.uPitBox.value.set(x0,z0,x1,z1);
 define('GROUND_PITS',!!list.length);
 return list.length;
}
// Larger openings: the ground inside a convex outline is left out (a railway cutting, whose floor and walls are drawn by
// copenhagen/rail-cutting.js: the height field's own slopes showed as pale peaks along its walls). outlines: [[[x,z],...]],
// each convex with 3 to CUT_EDGES corners, either way round; the first MAX_CUTS of them. -> how many are cut
export function setCuts(outlines=[]){
 const list=outlines.filter(r=>r?.length>=3&&r.length<=CUT_EDGES).slice(0,MAX_CUTS);let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;U.uCutN.value.fill(0);
 list.forEach((r,c)=>{const mx=r.reduce((s,p)=>s+p[0],0)/r.length,mz=r.reduce((s,p)=>s+p[1],0)/r.length;U.uCutN.value[c]=r.length;
  r.forEach((a,e)=>{const b=r[(e+1)%r.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;let nx=(b[1]-a[1])/l,nz=-(b[0]-a[0])/l,d=-(nx*a[0]+nz*a[1]);if(nx*mx+nz*mz+d>0){nx=-nx;nz=-nz;d=-d;}U.uCutE.value[c*CUT_EDGES+e].set(nx,nz,d);x0=Math.min(x0,a[0]);z0=Math.min(z0,a[1]);x1=Math.max(x1,a[0]);z1=Math.max(z1,a[1]);});});
 U.uCutBox.value.set(x0,z0,x1,z1);define('GROUND_CUTS',!!list.length);
 return list.length;
}
// Is this point in a cut as the shader sees it.
export function inCut(x,z){for(let c=0;c<MAX_CUTS;c++){const n=U.uCutN.value[c];if(n<3)continue;let inside=true;for(let e=0;e<n;e++){const E=U.uCutE.value[c*CUT_EDGES+e];if(E.x*x+E.y*z+E.z>0)inside=false;}if(inside)return true;}return false;}
// Is this point in a well as the shader sees it (for tests and for what stands on the ground).
export function inPit(x,z){for(let i=0;i<U.uPitN.value;i++){const a=U.uPitA.value[i],b=U.uPitB.value[i],dx=x-a.x,dz=z-a.y,l=dx*b.x+dz*b.y,t=dz*b.x-dx*b.y;if(Math.abs(l)<a.z&&Math.abs(t)<a.w)return true;}return false;}
