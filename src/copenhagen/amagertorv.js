// Amagertorv's paving (round 62, 28 Dec 2026). The square is granite laid in a pattern, in several greys and a red-grey; in
// the game it was the same plain pale paving as every other square ("in general walking around here feel empty ... now
// it's kinda just roblox", "more details, more textures", Daniel). Seen in street view at 8 Strøget, Sep 2024: a pattern
// of triangles and lozenges across the whole square, round the Stork Fountain too.
//
// What is laid here is a pattern of our own, not the artist's: the old "tumbling blocks" of three lozenges to a hexagon
// (pale, mid, dark), every fourth hexagon's pale one in red-grey. Stone by stone as triangles with the stone's colour, the
// granite scan for its grain (scan-materials.js), a few centimetres over the ground it follows. One mesh, one draw call.
import * as THREE from 'three';
import {scanMaterial,uvMetres} from '../scan-materials.js';

// quad: the square between its two rows of fronts, from where Vimmelskaftet widens (west) to past the fountain (east), its
// long sides half a metre inside the houses' fronts (their lines from the pack's outlines: north (224.5,112.1) to
// (144.7,130.8), south (136.9,146.8) to (212.7,145.4)), so the paving's edge is under the walls. Clockwise from the north-west.
export const AMAGERTORV={quad:[[136,131.9],[233,109.2],[233,146.1],[136,147.4]],cell:1.6,lift:.08,turn:.12, // lift: over the ground tiles' own paving, which lies 5 cm over the terrain (7 cm for setts): at 4 cm the pattern lay under it and showed in three patches where the tiles have none

 tones:{pale:'#b9b4aa',mid:'#99958f',dark:'#77746f',red:'#a99388'}};

// The triangle lattice's corner (i,j), turned a little off the houses' line so no row of stones runs along a front.
const frame=A=>{const c=A.cell,h=c*Math.sqrt(3)/2,co=Math.cos(A.turn),si=Math.sin(A.turn),[ox,oz]=A.quad[0];
 return {c,h,P:(i,j)=>{const u=(i+j/2)*c,v=j*h;return [ox+u*co-v*si,oz+u*si+v*co];},inv:(x,z)=>{const dx=x-ox,dz=z-oz,u=dx*co+dz*si,v=-dx*si+dz*co,j=v/h;return [u/c-j/2,j];}};};
// Which of a hexagon's three lozenges a stone belongs to (0 pale, 1 mid, 2 dark), and the hexagon's middle corner. Every
// corner with (i-j) a multiple of three is the middle of a hexagon of six stones; each stone has exactly one such corner.
export function stoneOf(i,j,up){const m=((i-j)%3+3)%3;
 if(up)return m===0?{tone:0,centre:[i,j]}:m===2?{tone:1,centre:[i+1,j]}:{tone:2,centre:[i,j+1]};
 return m===2?{tone:0,centre:[i+1,j]}:m===0?{tone:1,centre:[i+1,j+1]}:{tone:2,centre:[i,j+1]};}
// what of a stone lies right of the edge k of the outline (inside, the outline going clockwise on the map: x east, z south)
const cut=(poly,q,k)=>{const out=[],[ax,az]=q[k],[bx,bz]=q[(k+1)%q.length],side=p=>(bx-ax)*(p[1]-az)-(bz-az)*(p[0]-ax);
 for(let n=0;n<poly.length;n++){const a=poly[n],b=poly[(n+1)%poly.length],sa=side(a),sb=side(b);if(sa>=0)out.push(a);if(sa>=0!==sb>=0){const t=sa/(sa-sb);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}return out;};
// The stones: [[x,z] corners (three, or more where the square's edge cuts one), tone 0-3].
export function amagertorvStones(A=AMAGERTORV){const {P,inv}=frame(A),q=A.quad,ij=q.map(([x,z])=>inv(x,z)),i0=Math.floor(Math.min(...ij.map(p=>p[0])))-1,i1=Math.ceil(Math.max(...ij.map(p=>p[0])))+1,j0=Math.floor(Math.min(...ij.map(p=>p[1])))-1,j1=Math.ceil(Math.max(...ij.map(p=>p[1])))+1,out=[];
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)for(const up of [true,false]){
  let poly=up?[P(i,j),P(i+1,j),P(i,j+1)]:[P(i+1,j),P(i+1,j+1),P(i,j+1)];
  for(let k=0;k<q.length&&poly.length>2;k++)poly=cut(poly,q,k);if(poly.length<3)continue;
  const s=stoneOf(i,j,up),[ci,cj]=s.centre,hex=(ci-cj)/3;out.push([poly,s.tone===0&&(((hex+cj)%4)+4)%4===0?3:s.tone]);}
 return out;}

export function createAmagertorv(groundAt,A=AMAGERTORV){
 const stones=amagertorvStones(A),T=[A.tones.pale,A.tones.mid,A.tones.dark,A.tones.red].map(h=>new THREE.Color(h)),pos=[],col=[],y=(x,z)=>(groundAt(x,z)||0)+A.lift;let tris=0;
 // a stone's own shade, a little off its tone: no two slabs of one quarry are alike
 const shade=(x,z)=>{const r=Math.sin(x*12.9898+z*78.233)*43758.5453;return .93+.14*(r-Math.floor(r));};
 for(const [poly,tone] of stones){const cx=poly.reduce((s,p)=>s+p[0],0)/poly.length,cz=poly.reduce((s,p)=>s+p[1],0)/poly.length,k=shade(Math.round(cx*10),Math.round(cz*10)),c=T[tone];
  for(let n=1;n+1<poly.length;n++){const a=poly[0],b=poly[n],d=poly[n+1],w=(b[1]-a[1])*(d[0]-a[0])-(b[0]-a[0])*(d[1]-a[1]),up=w>0;if(Math.abs(w)<1e-3)continue; // its face up, whichever way round the corners came; a sliver the edge left is no stone
   for(const p of up?[a,b,d]:[a,d,b]){pos.push(p[0],y(p[0],p[1]),p[1]);col.push(c.r*k,c.g*k,c.b*k);}tris++;}}
 let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
 g=uvMetres(g);g.computeBoundingSphere();
 const m=scanMaterial('granite',{roughness:.86});m.polygonOffset=true;m.polygonOffsetFactor=-2;m.polygonOffsetUnits=-2; // 3 cm over the tiles' paving: from far off the two would flicker (the material is this mesh's alone)
 const mesh=new THREE.Mesh(g,m);mesh.name='Amagertorv: the patterned granite';mesh.receiveShadow=true;mesh.castShadow=false;mesh.renderOrder=-1;
 const group=new THREE.Group();group.name='Amagertorv';group.add(mesh);
 return {group,count:{stones:stones.length,triangles:tris}};
}
