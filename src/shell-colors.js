import * as THREE from 'three';
import {groundAt} from './terrain.js';
import {uint16} from './compact-attributes.js';
import {creasedNormalsArray} from './shell-normals.js';
export {creasedNormalsArray};

// Per-vertex colours for building shells that have no photo texture (far merged shells and the
// per-part shells shown while detail loads): walls take the part's wall colour, roofs its roof colour.
// Parts without colours (newer buildings kept from OpenStreetMap) get a stable colour from a
// contemporary Copenhagen palette, so nothing is left builder's grey.
const MODERN_WALLS=['#d9d4c7','#b9b2a5','#8f8b84','#c7b79a','#a5634c','#e6e1d6','#7d8790','#c9c2b4','#9b5a46','#d2c5ad'];
const MODERN_ROOFS=['#4a4d50','#5b5f63','#3e4144','#6a6e70'];
// Parts outside the city's 3D model (part.unmodelled: Frederiksberg, main-parts.js markUnmodelled) are the same brick
// and plaster blocks as the model's own across the border, not newer buildings: they take the walls and roofs the
// model's blocks were given (scripts/kk-buildings.py WALLS and ROOFS).
export const BLOCK_WALLS=['#e8d9b0','#f0e2c4','#e5c27a','#d9a45b','#c8664a','#b5523b','#efe9dc','#d8d2c4','#9c4f3a','#e9c9a1','#cfd8c4','#e2b8a4','#f2efe6','#bfb7a6'],BLOCK_ROOFS=['#8a3e2c','#7a3626','#9a4a32','#4b4f55','#3f4348','#5a5f66','#6f8f7a'];
const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h;};
const lin=hex=>{const c=new THREE.Color(hex);return [c.r,c.g,c.b];}; // THREE.Color(hex) is already linear
const linArr=a=>{const c=new THREE.Color(a[0],a[1],a[2]).convertSRGBToLinear();return [c.r,c.g,c.b];};

export function partColours(part){
 if(part.color&&part.roofColor)return {wall:linArr(part.color),roof:linArr(part.roofColor)};
 const h=hash(part.unmodelled&&part.colourOf||part.id); // colourOf: a small piece built onto a house, in the house's colours
 if(part.unmodelled)return {wall:lin(BLOCK_WALLS[h%BLOCK_WALLS.length]),roof:lin(BLOCK_ROOFS[(h>>>8)%BLOCK_ROOFS.length])};
 return {wall:lin(MODERN_WALLS[h%MODERN_WALLS.length]),roof:lin(MODERN_ROOFS[(h>>>8)%MODERN_ROOFS.length])};
}
// Give untextured parts colours their own colour too (so estimated façades can apply to them as well).
// 1760: limewashed ochre, yellow, ox-blood, grey and white town houses under red tile (a few slate) roofs.
const PERIOD_WALLS=['#d8b56a','#e3cf9a','#9b4a36','#c9c1ae','#e8e1cf','#b7703f','#d9c08a','#a8a294'],PERIOD_ROOFS=['#8a3b2a','#93432e','#7c3526','#4a4f52'];
export function ensurePartColours(part,era=null){
 if(part.color&&part.roofColor)return part;
 const h=hash(part.unmodelled&&part.colourOf||part.id),hex=x=>{const o={};new THREE.Color(x).getRGB(o,THREE.SRGBColorSpace);return [o.r,o.g,o.b].map(v=>+v.toFixed(3));};
 if(era===1760){part.color=hex(PERIOD_WALLS[h%PERIOD_WALLS.length]);part.roofColor=hex(PERIOD_ROOFS[(h>>>8)%PERIOD_ROOFS.length]);return part;}
 if(part.unmodelled){part.color=hex(BLOCK_WALLS[h%BLOCK_WALLS.length]);part.roofColor=hex(BLOCK_ROOFS[(h>>>8)%BLOCK_ROOFS.length]);return part;} // not `modern`: windows in the wall, not glazed bands
 part.color=hex(MODERN_WALLS[h%MODERN_WALLS.length]);part.roofColor=hex(MODERN_ROOFS[(h>>>8)%MODERN_ROOFS.length]);part.modern=true;return part;
}

// A wall that leans back is not a roof. The split by slope (a face tilted more than 20 degrees off upright: roof) painted
// the board-clad fronts of the stage school and the film school on Kanonbådsvej in their roofs' near-black: flat dark faces
// of 150 m² along the pavement (the robot helper's pictures, 26 Dec 2026; street views, Apr 2026: boards on walls that lean
// back from the ground). On a house seen to have such walls (house-colours.json `lean`, part.leanWalls) a face up to
// LEAN.slope that rises LEAN.rise metres or more and starts within LEAN.foot of the part's lowest point is a wall. Not for
// every house: the same test takes the low roofs over a yard for walls (the yard at -48,-202, looked at).
export const LEAN={slope:.55,rise:3,foot:2.5};
export const leanWall=(ny,y0,y1,lo)=>Math.abs(ny)<=LEAN.slope&&y1-y0>=LEAN.rise&&y0<=lo+LEAN.foot;
export function partFoot(array,part){let lo=Infinity;for(let v=part.start;v<part.start+part.count;v++){const y=array[v*5+1];if(y<lo)lo=y;}return lo;}
// array: tile Float32Array (stride 5); parts: the parts covering vertices [start, end).
// A part seen in stretches (house-colours.json `stretches`, main-parts.js seenColours): the city model has a whole row of
// houses as one part, or two houses as one, and a part has one wall colour. A stretch is a line along the street front
// [a, b] with the wall colour seen there; a wall within `depth` of that line, between its ends, takes it.
// A colour by the triangle's middle put a slanting edge on a front: where two houses share one wall of the model (two
// big triangles), one triangle took the stretch's colour and the other kept the part's (Østergade's red brick house and
// its pale grey neighbour). So a stretch ends at an upright line, on both builds:
// stretchT: how far along the stretch a point stands (0 at `a`, 1 at `b`, on beyond both ends), level along a wall.
// stretchOf: the stretch a wall triangle stands on: all three corners within its depth of the line, and the triangle
// reaching in between the ends (the longest reach wins). P: its corners on the map [[x,z] x3]; skip: stretches not to give.
export const stretchT=(s,x,z)=>{const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1];return ((x-s.a[0])*dx+(z-s.a[1])*dz)/(dx*dx+dz*dz);};
export function stretchOf(part,P,skip=null){
 const S=part.stretches;if(!S)return null;let best=null,reach=1e-4;
 for(const s of S){if(skip?.has(s))continue;const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],l=Math.hypot(dx,dz);if(!l)continue;let lo=Infinity,hi=-Infinity,off=0;
  for(const [x,z] of P){const t=stretchT(s,x,z);if(t<lo)lo=t;if(t>hi)hi=t;off=Math.max(off,Math.abs((x-s.a[0])*dz-(z-s.a[1])*dx)/l);}
  const r=Math.min(hi,1)-Math.max(lo,0);if(off<=s.depth&&r>reach){best=s;reach=r;}}
 return best;
}
const WALL_NY=.12; // as building-detail.js: steeper than this off upright is roof
const cutAt=(poly,k)=>{const lo=[],hi=[];for(let i=0;i<poly.length;i++){const A=poly[i],B=poly[(i+1)%poly.length];if(A.t<=k)lo.push(A);if(A.t>=k)hi.push(A);
 if((A.t<k&&B.t>k)||(A.t>k&&B.t<k)){const f=(k-A.t)/(B.t-A.t),M={p:A.p.map((x,j)=>x+(B.p[j]-x)*f),t:k};lo.push(M);hi.push(M);}}return [lo,hi];};
// The near build cuts: a wall triangle on a stretch is cut at the stretch's two ends, the piece between them takes the
// stretch's colour, and the pieces beyond are looked at again for the part's other stretches. A roof is left whole.
// v: three corners [x,y,z,u,v] -> [[corners, colour or null, the stretch or null], ...], wound as v.
export function stretchPieces(part,v,skip=null){
 if(!part.stretches)return [[v,null,null]];
 const ux=v[1][0]-v[0][0],uy=v[1][1]-v[0][1],uz=v[1][2]-v[0][2],wx=v[2][0]-v[0][0],wy=v[2][1]-v[0][1],wz=v[2][2]-v[0][2],nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx,l=Math.hypot(nx,ny,nz);
 if(!l||Math.abs(ny/l)>WALL_NY)return [[v,null,null]];
 const s=stretchOf(part,v.map(p=>[p[0],p[2]]),skip);if(!s)return [[v,null,null]];
 const [before,rest]=cutAt(v.map(p=>({p,t:stretchT(s,p[0],p[2])})),0),[inside,after]=cutAt(rest,1),fan=q=>{const o=[];for(let k=1;k+1<q.length;k++)o.push([q[0].p,q[k].p,q[k+1].p]);return o;},out=fan(inside).map(t=>[t,s.rgb,s]),others=new Set(skip||[]).add(s);
 for(const q of [before,after])for(const t of fan(q))out.push(...stretchPieces(part,t,others));
 return out;
}
export function shellColourAttribute(array,parts,start,end){
 const n=end-start,out=new Float32Array(n*3);
 for(const p of parts){
  const a=Math.max(start,p.start),b=Math.min(end,p.start+p.count);if(b<=a)continue;
  const {wall,roof}=partColours(p),lo=p.leanWalls?partFoot(array,p):null;
  for(let v=a;v+2<b;v+=3){
   const i=v*5,ax=array[i],ay=array[i+1],az=array[i+2],bx=array[i+5],by=array[i+6],bz=array[i+7],cx=array[i+10],cy=array[i+11],cz=array[i+12];
   const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;
   const pitched=Math.abs(ny/l)>.35&&!(lo!==null&&leanWall(ny/l,Math.min(ay,by,cy),Math.max(ay,by,cy),lo)); // a leaning wall of a house seen to have them is no roof
   const tint=pitched?null:p.recolour?.get((v-p.start)/3); // block wall completing a named building (recolour.json); a stretch of a row seen in its own colour is the shader's (shellStretches)
   const c=pitched?roof:tint?linArr(tint):wall; // same split as the shader's wall grain and window grid (facade-grain.js): a slightly twisted wall quad stays one colour
   for(let k=0;k<3;k++)out.set(c,(v-start+k)*3);
  }
 }
 return new THREE.BufferAttribute(uint16(out),3,true); // 16 bits a channel (compact-attributes.js)
}
// The far shell cannot be cut (its triangles are the tile's own), so there the shader ends a stretch at an upright line:
// every corner of a wall triangle on a stretch carries how far along the stretch it stands (aStT, which the triangle
// then holds true at every point of it) and the stretch's colour (aStC), and a point is the stretch's where
// 0 <= aStT <= 1. One stretch a triangle (stretchOf); -1 everywhere else. -> {t, colour}, or null when no part of the
// range is seen in stretches (then the range gets neither attribute nor the shader's lines).
export function shellStretchAttributes(array,parts,start,end){
 if(!parts.some(p=>p.stretches&&p.start<end&&p.start+p.count>start))return null;
 const n=end-start,t=new Float32Array(n).fill(-1),col=new Float32Array(n*3);
 for(const p of parts){
  if(!p.stretches)continue;const a=Math.max(start,p.start),b=Math.min(end,p.start+p.count),lo=p.leanWalls?partFoot(array,p):null;
  for(let v=a;v+2<b;v+=3){
   const i=v*5,ax=array[i],ay=array[i+1],az=array[i+2],bx=array[i+5],by=array[i+6],bz=array[i+7],cx=array[i+10],cy=array[i+11],cz=array[i+12];
   const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;
   if(Math.abs(ny/l)>.35&&!(lo!==null&&leanWall(ny/l,Math.min(ay,by,cy),Math.max(ay,by,cy),lo)))continue; // a roof, as shellColourAttribute has it
   if(p.recolour?.get((v-p.start)/3))continue;
   const P=[[ax,az],[bx,bz],[cx,cz]],s=stretchOf(p,P);if(!s)continue;const c=linArr(s.rgb);
   for(let k=0;k<3;k++){t[v-start+k]=stretchT(s,P[k][0],P[k][1]);col.set(c,(v-start+k)*3);}
  }
 }
 return {t:new THREE.BufferAttribute(t,1),colour:new THREE.BufferAttribute(uint16(col),3,true)};
}
export function stretchShader(material){
 const prev=material.onBeforeCompile,key=material.customProgramCacheKey?.bind(material);
 material.onBeforeCompile=(shader,renderer)=>{prev?.call(material,shader,renderer);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float aStT;attribute vec3 aStC;varying float vStT;varying vec3 vStC;').replace('#include <project_vertex>','#include <project_vertex>\nvStT=aStT;vStC=aStC;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vStT;varying vec3 vStC;').replace('#include <color_fragment>','#include <color_fragment>\nif(vStT>=0.&&vStT<=1.)diffuseColor.rgb=vStC;');};
 material.customProgramCacheKey=()=>(key?key():'')+'|stretch';return material;
}
// A shell's geometry and material, given the stretches of its parts (nothing added when there are none).
export function shellStretches(geometry,material,array,parts,start,end){const s=shellStretchAttributes(array,parts,start,end);if(!s)return material;geometry.setAttribute('aStT',s.t);geometry.setAttribute('aStC',s.colour);return stretchShader(material);}

// Height above the street and the part's height from there, per vertex (the far-shell window grid only paints
// storeys that exist: nothing on low walls or kerbs). The street, not the part's lowest point: the city model's
// walls run on below the ground, 4 to 5 m at Christiansborg, so storeys counted from the lowest point put a row of
// windows half in the pavement and every row above it at a height of its own. The ground is the mean under the part
// (every fourth point), so the rows stay level on a slope; a part that starts above it (a bridge wing) keeps its own base.
export const FAR_STOREY=3.1; // the floor height the far shell's window grid paints (facade-grain.js GRAIN_WINDOWS)
export function shellHeightAttribute(array,parts,start,end,ground=groundAt){
 const out=new Float32Array((end-start)*2);
 for(const p of parts){
  const a=Math.max(start,p.start),b=Math.min(end,p.start+p.count);if(b<=a)continue;
  let lo=Infinity,hi=-Infinity,g=0,n=0;for(let v=p.start;v<p.start+p.count;v++){const y=array[v*5+1];if(y<lo)lo=y;if(y>hi)hi=y;if((v-p.start)%4===0){g+=ground(array[v*5],array[v*5+2]);n++;}}
  const base=Math.max(lo,Math.min(n?g/n:lo,hi-3)),total=p.blank?0 /* a wall seen with nothing in it: no storey, no window */:p.noFacade?-(hi-base):hi-base; // churches, towers, domes: negative = tall church windows instead of the storey grid
  for(let v=a;v<b;v++){out[(v-start)*2]=array[v*5+1]-base;out[(v-start)*2+1]=total;}
  if(p.farStorey>FAR_STOREY&&total>0){const k=FAR_STOREY/p.farStorey;for(let v=a;v<b;v++){out[(v-start)*2]*=k;out[(v-start)*2+1]*=k;}} // a house seen to have tall floors (house-colours.json `farStorey`, metres): both heights shrunk, so the far shell's painted rows (one every 3.1 m of what it is told) stand one to a floor. Christiansborg stood as nine rows of small windows from afar
 }
 return new THREE.BufferAttribute(out,2);
}
// The part's centre (x, z, whole metres) per vertex: the window grid measures its bays from there (facade-grain.js
// aOrg). Measured from the city's origin, a wall 600 m out and a normal 5° off made a 50 m error: the grid ran diagonally.
export function shellOriginAttribute(array,parts,start,end){
 const out=new Int16Array((end-start)*2);
 for(const p of parts){
  const a=Math.max(start,p.start),b=Math.min(end,p.start+p.count);if(b<=a)continue;
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;if(p.bbox)[x0,z0,x1,z1]=p.bbox;else for(let v=p.start;v<p.start+p.count;v++){const x=array[v*5],z=array[v*5+2];x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}
  const ox=Math.round((x0+x1)/2),oz=Math.round((z0+z1)/2);for(let v=a;v<b;v++){out[(v-start)*2]=ox;out[(v-start)*2+1]=oz;}
 }
 return new THREE.BufferAttribute(out,2);
}

// Normals for a non-indexed shell: each corner averages the face normals of the triangles meeting at that
// point whose faces are within `crease` radians of its own. The city model's walls are often slightly twisted
// quads; flat per-triangle normals light their two halves differently (light and dark triangles on one
// wall). Real corners (90°) and eaves stay sharp.
export function creasedShellNormals(geometry,crease=.6){
 const p=geometry.attributes.position;
 const normals=p.isInterleavedBufferAttribute?creasedNormalsArray(p.data.array,p.data.stride,p.offset,0,p.count,crease):creasedNormalsArray(p.array,p.itemSize,0,0,p.count,crease);
 geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));return geometry;
}
