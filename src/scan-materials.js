import * as THREE from 'three';

// Scanned surfaces for what the places build by hand ("this pattern is just killing me, looks so bland. Can we find better more
// realistic patterns? ... This looks like roblox shitty texture ... more details, more textures. Ofc without compromising on
// speed and fluidity", Daniel, 28 Dec 2026, of the lower quay on Gammel Strand in flat colours). The photographs the streets and
// the houses already use (public/materials: ambientCG PavingStones150 setts, a granite in slabs, Bricks104, PaintedPlaster017;
// CC0; main-ground.js, facade-grain.js) on a plain material: the scan's light and dark, its joints and its relief, under the
// colour the builder gives each face (vertex colours), so a wall keeps its own grey and gets real stone in it. One colour
// lookup, one for the relief and one for the gloss a pixel: no more than a street's.
//   SCANS[kind]: the files, how many metres one picture covers [along, up], how much of the scan's own colour is kept (0: its
//   light and dark only), and the gain that brings its mean to 1 (so the builder's colour is the colour seen: one over the
//   scan's mean in linear light, 0.109 for the granite, 0.164 for the setts, 0.286 for the brick, 0.511 for the plaster).
export const SCANS={
 setts:{color:'setts-color.jpg',normal:'setts-normal.jpg',rough:'setts-rough.jpg',size:[2.4,1.2],keep:.6,gain:6.1,relief:1.2},
 // the granite scan is six upright slabs, three across and two up: laid as paving slabs 1.03 by 1.55 m...
 slab:{color:'granite-color.jpg',normal:'granite-normal.jpg',rough:'granite-roughness.jpg',size:[3.1,3.1],keep:.3,gain:9,relief:.8},
 // ...and, turned a quarter, as a wall's blocks 0.93 m long in courses of 0.62 m
 ashlar:{color:'granite-color.jpg',normal:'granite-normal.jpg',rough:'granite-roughness.jpg',size:[1.86,1.86],turn:true,keep:.3,gain:9,relief:1},
 // ...and twice as large for a floor of cut stones of its own pattern (copenhagen/amagertorv.js): the scan's joints, 2 by 3 m apart then, are few under the pattern's own
 granite:{color:'granite-color.jpg',normal:'granite-normal.jpg',rough:'granite-roughness.jpg',size:[5.8,5.8],keep:.3,gain:9,relief:.6},
 brick:{color:'brick-color.jpg',normal:'brick-normal.jpg',size:[2.04,1.02],keep:.3,gain:3.5,relief:1},
 plaster:{color:'slab-color.jpg',normal:'slab-normal.jpg',size:[2.3,2.3],keep:.5,gain:1.95,relief:.7},
};
const made=new Map();let loader=null;
const load=(file,srgb,S)=>{loader??=new THREE.TextureLoader();const t=loader.load(`/materials/${file}`);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.repeat.set(1/S.size[0],1/S.size[1]);if(S.turn)t.rotation=Math.PI/2;return t;};
// A material for faces whose `uv` is in metres (uvMetres below) and whose `color` is the stone's own colour. Shared by kind.
export function scanMaterial(kind,{side=THREE.FrontSide,roughness=.92,metalness=0}={}){
 const S=SCANS[kind],key=kind+'|'+side+'|'+roughness+'|'+metalness;if(made.has(key))return made.get(key);
 const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness,metalness,side});m.name='Scanned '+kind;
 if(S&&typeof document!=='undefined'){
  m.map=load(S.color,true,S);
  if(S.normal){m.normalMap=load(S.normal,false,S);m.normalScale.set(S.relief,S.relief);}
  if(S.rough){m.roughnessMap=load(S.rough,false,S);m.roughness=1;}
  // the scan under the face's own colour: its hue mostly taken out, its mean brought to one
  m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>\n#ifdef USE_MAP\n{float l=dot(diffuseColor.rgb,vec3(.3333));diffuseColor.rgb=mix(vec3(l),diffuseColor.rgb,${S.keep.toFixed(3)})*${S.gain.toFixed(3)};}\n#endif`);};
  m.customProgramCacheKey=()=>'scan-'+kind;}
 made.set(key,m);return m;}
// uv in metres for a geometry of flat faces: a face that lies flat takes its place on the ground (x, z); one that stands takes
// the way along it and its height. Works on a non-indexed geometry (every triangle its own corners). Returns the geometry.
export function uvMetres(g){
 const n=g.index?g.toNonIndexed():g,p=n.attributes.position,uv=new Float32Array(p.count*2),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),e=new THREE.Vector3(),f=new THREE.Vector3();
 for(let i=0;i<p.count;i+=3){a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2);e.subVectors(b,a);f.subVectors(c,a);const nx=e.y*f.z-e.z*f.y,ny=e.z*f.x-e.x*f.z,nz=e.x*f.y-e.y*f.x,l=Math.hypot(nx,ny,nz)||1;
  if(Math.abs(ny)/l>.7){for(let k=0;k<3;k++){uv[(i+k)*2]=p.getX(i+k);uv[(i+k)*2+1]=p.getZ(i+k);}}
  else{const h=Math.hypot(nx,nz)||1,tx=-nz/h,tz=nx/h;for(let k=0;k<3;k++){uv[(i+k)*2]=p.getX(i+k)*tx+p.getZ(i+k)*tz;uv[(i+k)*2+1]=p.getY(i+k);}}} // along the face (square to its normal, level), and up
 n.setAttribute('uv',new THREE.BufferAttribute(uv,2));return n;}
