// Højbro Plads' own floor (round 64, 28 Dec 2026). The square is granite setts from wall to wall: the carriageway down its
// east side, the ground under the trees, the north end up to the Stork Fountain and Østergade's mouth (street view at 5
// and 11 Højbro Plads, Oct 2024: setts all over, flush, low kerbs along the carriageway). In the game it was the same pale
// slabs as every pavement, with a hole in the ground east of the fountain. "more details, more textures", "in everything
// we do, can we make it more realistic" (Daniel, 28 Dec).
//
// One mesh in the setts scan (scan-materials.js), a few centimetres over the ground it follows, from front to front: its
// two sides are the rows' own fronts from the pack's outlines, half a metre inside the walls, and straight across the
// mouths of the streets that open on the square (Østergade, Store Kirkestræde, Læderstræde, the lane by the bank). North
// of the square proper it takes the wedge east of Amagertorv's patterned granite (amagertorv.js: its east edge at x 233).
// Kerbs, trees, Absalon's steps and the bollards stand through it.
import * as THREE from 'three';
import {scanMaterial,uvMetres} from '../scan-materials.js';

// west, east: each side as pieces [z0, x0, z1, x1] going south (x east, z south, the game's metres); a jump in x at one z is
// a corner. lift: over the ground tiles' own setts, which lie 7 cm over the terrain (slab paving 5 cm).
export const HOJBRO_FLOOR={lift:.085,cell:2,tone:'#6f7074', // tone: the scan is a warm sandstone grey; at #8d8a83 the square stood sandy and a quarter brighter than the tiles' own setts in the street beside it (measured in two pictures)

 west:[[106.9,240.5,109,232.9],[109,232.9,146.3,232.9], // Østergade's mouth, then the granite's east edge (x 233), 10 cm onto it: at 233.2 a strip of the pale slabs showed between the two floors (the helper on ship 228)
  [146.3,213.4,147.8,214.4],[147.8,214.4,155.8,215.7],[155.8,215.7,158.7,213.8], // the pink corner house
  [158.7,214.3,165.1,215.2], // Læderstræde's mouth
  [165.1,214.7,167.3,217.8],[167.3,217.8,189.4,220.9],[189.4,220.9,201.4,222.7],[201.4,222.7,235,228.4]], // the ochre house, the white one, the house of 1904
 east:[[106.9,240.5,117.6,242.2], // Østergade's mouth
  [117.6,242.2,119.6,241.4],[119.6,241.4,132.9,247.8],[132.9,247.8,134,249.4], // the corner house of 1896
  [134,249.4,141,254.1], // Store Kirkestræde's mouth
  [141,254.1,142.8,253.4],[142.8,253.4,147.2,255.1],[147.2,255.1,156.2,258.3],[156.2,258.3,163.6,261.3],[163.6,261.3,175.3,264.8], // the east row down to the bank
  [175.3,267.4,186.4,267.8], // the lane by the bank, 2.5 m into its mouth: straight from corner to corner the two houses' pavement corners stayed pale slabs
  [186.4,265.7,200.1,268.6],[200.1,268.6,208.2,269.9],[208.2,269.9,218.6,271.9],[218.6,271.9,229.2,273.7],[229.2,273.7,235,274.6]]}; // to no. 21's cut corner

const sideAt=(side,z,zm)=>{const s=side.find(p=>zm>=p[0]&&zm<=p[2]);return s?s[1]+(s[3]-s[1])*(z-s[0])/(s[2]-s[0]):null;};
// The floor's rows going south: [z, x of its west edge, x of its east edge]; two rows at one z where a side turns a corner.
export function floorRows(F=HOJBRO_FLOOR){
 const zs=[...new Set([...F.west,...F.east].flatMap(p=>[p[0],p[2]]))].sort((a,b)=>a-b),rows=[];
 for(let i=0;i+1<zs.length;i++){const za=zs[i],zb=zs[i+1],zm=(za+zb)/2,n=Math.max(1,Math.ceil((zb-za)/F.cell));if(sideAt(F.west,zm,zm)===null||sideAt(F.east,zm,zm)===null)continue;
  for(let k=0;k<=n;k++){const z=za+(zb-za)*k/n;rows.push({z,w:sideAt(F.west,z,zm),e:sideAt(F.east,z,zm),strip:i});}}
 return rows;
}
// A row's points: its two ends, and every whole cell line between them (shared by the rows above and below: no seam).
const across=(row,cell)=>{const xs=[row.w];for(let x=Math.ceil((row.w+1e-6)/cell)*cell;x<row.e-1e-6;x+=cell)xs.push(x);if(row.e-row.w>1e-6)xs.push(row.e);return xs;};
// The floor's triangles as [[x,z],[x,z],[x,z]], between each two rows of one strip.
export function floorTriangles(F=HOJBRO_FLOOR){
 const rows=floorRows(F),out=[];
 for(let r=0;r+1<rows.length;r++){const A=rows[r],B=rows[r+1];if(A.strip!==B.strip)continue;const T=across(A,F.cell).map(x=>[x,A.z]),U=across(B,F.cell).map(x=>[x,B.z]);let i=0,j=0;
  while(i<T.length-1||j<U.length-1){const top=j>=U.length-1||i<T.length-1&&T[i+1][0]<=U[j+1][0];if(top){out.push([T[i],T[i+1],U[j]]);i++;}else{out.push([T[i],U[j+1],U[j]]);j++;}}}
 return out.filter(([a,b,c])=>Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))>1e-4);
}
export function createHojbroFloor(groundAt,F=HOJBRO_FLOOR){
 const tris=floorTriangles(F),pos=[],col=[],c=new THREE.Color(F.tone),y=(x,z)=>(groundAt(x,z)||0)+F.lift;
 for(const [a,b,d] of tris){const up=(b[1]-a[1])*(d[0]-a[0])-(b[0]-a[0])*(d[1]-a[1])>0;for(const p of up?[a,b,d]:[a,d,b]){pos.push(p[0],y(p[0],p[1]),p[1]);col.push(c.r,c.g,c.b);}} // face up, whichever way round the corners came
 let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();g=uvMetres(g);g.computeBoundingSphere();
 const m=scanMaterial('setts',{roughness:.9});m.polygonOffset=true;m.polygonOffsetFactor=-2;m.polygonOffsetUnits=-2; // a centimetre or two over the tiles: from far off the two would flicker (the material is this mesh's alone)
 const mesh=new THREE.Mesh(g,m);mesh.name='Højbro Plads: the setts';mesh.receiveShadow=true;mesh.castShadow=false;mesh.renderOrder=-1;
 const group=new THREE.Group();group.name='Højbro Plads floor';group.add(mesh);
 return {group,count:{triangles:tris.length,m2:Math.round(tris.reduce((s,[a,b,d])=>s+Math.abs((b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]))/2,0))}};
}
