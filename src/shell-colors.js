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
// [a, b] with the wall colour seen there; a wall triangle whose middle stands within `depth` of that line, between its
// ends, takes it. -> the stretch's colour [r, g, b] (0 to 1, as part.color), or null. x, z: the triangle's middle on the map.
export function stretchTint(part,x,z){
 const S=part.stretches;if(!S)return null;
 for(const s of S){const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],l2=dx*dx+dz*dz;if(!l2)continue;const t=((x-s.a[0])*dx+(z-s.a[1])*dz)/l2;if(t<0||t>1)continue;if(Math.abs((x-s.a[0])*dz-(z-s.a[1])*dx)/Math.sqrt(l2)<=s.depth)return s.rgb;}
 return null;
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
   const tint=pitched?null:p.recolour?.get((v-p.start)/3)||stretchTint(p,(ax+bx+cx)/3,(az+bz+cz)/3); // block wall completing a named building (recolour.json); a stretch of a row seen in its own colour
   const c=pitched?roof:tint?linArr(tint):wall; // same split as the shader's wall grain and window grid (facade-grain.js): a slightly twisted wall quad stays one colour
   for(let k=0;k<3;k++)out.set(c,(v-start+k)*3);
  }
 }
 return new THREE.BufferAttribute(uint16(out),3,true); // 16 bits a channel (compact-attributes.js)
}

// Height above the street and the part's height from there, per vertex (the far-shell window grid only paints
// storeys that exist: nothing on low walls or kerbs). The street, not the part's lowest point: the city model's
// walls run on below the ground, 4 to 5 m at Christiansborg, so storeys counted from the lowest point put a row of
// windows half in the pavement and every row above it at a height of its own. The ground is the mean under the part
// (every fourth point), so the rows stay level on a slope; a part that starts above it (a bridge wing) keeps its own base.
export function shellHeightAttribute(array,parts,start,end,ground=groundAt){
 const out=new Float32Array((end-start)*2);
 for(const p of parts){
  const a=Math.max(start,p.start),b=Math.min(end,p.start+p.count);if(b<=a)continue;
  let lo=Infinity,hi=-Infinity,g=0,n=0;for(let v=p.start;v<p.start+p.count;v++){const y=array[v*5+1];if(y<lo)lo=y;if(y>hi)hi=y;if((v-p.start)%4===0){g+=ground(array[v*5],array[v*5+2]);n++;}}
  const base=Math.max(lo,Math.min(n?g/n:lo,hi-3)),total=p.blank?0 /* a wall seen with nothing in it: no storey, no window */:p.noFacade?-(hi-base):hi-base; // churches, towers, domes: negative = tall church windows instead of the storey grid
  for(let v=a;v<b;v++){out[(v-start)*2]=array[v*5+1]-base;out[(v-start)*2+1]=total;}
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
