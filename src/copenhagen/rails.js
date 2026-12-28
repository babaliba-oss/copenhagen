import * as THREE from 'three';
import {compactGeometry} from '../compact-attributes.js';
import {releaseAfterUpload} from '../release-cpu.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {groundAt} from '../terrain.js';

// Railway tracks (scripts/rails.py → rails.json): a ballast bed with sleepers (one tiling canvas texture),
// two steel rails, and catenary masts every 55 m on electrified lines. One merged mesh per part.
function sleeperTexture(){
 const c=document.createElement('canvas');c.width=64;c.height=64;const g=c.getContext('2d');
 g.fillStyle='#6f6a62';g.fillRect(0,0,64,64);
 for(let i=0;i<900;i++){const v=90+Math.random()*70|0;g.fillStyle=`rgb(${v},${v-6},${v-14})`;g.fillRect(Math.random()*64,Math.random()*64,2,2);}
 g.fillStyle='#4a3c30';g.fillRect(6,20,52,22);g.fillStyle='#3b3027';g.fillRect(6,38,52,4);
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
// Whether a point stands on a track: within `reach` metres of a drawn track's centre line (sleepers are 2.6 m wide, the
// ballast a little more). The pack's generated trees are not planted on railway land (main.js createTrees): none of them
// within TRACK_REACH of a track (on the rails), and none of the open-ground ones (fill 2: scripts/fill-greenery.py plants
// "large open ground that is not a park", and the largest such ground is the rail yards) within YARD_REACH, between the
// tracks: 265 trees, ten of them in the yard under Langeliniebroen. Register trees are measured: none is within 2.5 m.
export const TRACK_REACH=2.5,YARD_REACH=8;
export function onTracks(data,reach=TRACK_REACH){const C=12,grid=new Map(),key=(x,z)=>Math.floor(x/C)+','+Math.floor(z/C);
 for(const t of data?.tracks||[]){const p=t.p||[];for(let i=1;i<p.length;i++){const kx0=Math.floor((Math.min(p[i][0],p[i-1][0])-reach)/C),kx1=Math.floor((Math.max(p[i][0],p[i-1][0])+reach)/C),kz0=Math.floor((Math.min(p[i][1],p[i-1][1])-reach)/C),kz1=Math.floor((Math.max(p[i][1],p[i-1][1])+reach)/C);
   for(let a=kx0;a<=kx1;a++)for(let b=kz0;b<=kz1;b++){const q=a+','+b;let l=grid.get(q);if(!l)grid.set(q,l=[]);l.push(p[i-1],p[i]);}}}
 return (x,z)=>{const l=grid.get(key(x,z));if(!l)return false;for(let i=0;i<l.length;i+=2){const a=l[i],b=l[i+1],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)<reach)return true;}return false;};}
// hidden(x,z): where a track is not drawn (under the street's deck at a cutting's end, copenhagen/rail-cutting.js): a stretch is
// drawn up to where that begins.
export function shownStretch(a,b,hidden){if(!hidden)return [a,b];const ha=hidden(a[0],a[1]),hb=hidden(b[0],b[1]);if(ha&&hb)return null;if(!ha&&!hb)return [a,b];
 let lo=ha?b:a,hi=ha?a:b;for(let k=0;k<14;k++){const m=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2];if(hidden(m[0],m[1]))hi=m;else lo=m;}return ha?[lo,b]:[a,lo];}
// level(x,z): the height a track lies at where the ground's own is not it (a cutting's floor), or null.
export function createRails(data,{hidden=null,level=null}={}){
 const group=new THREE.Group(),H=(x,z)=>level?.(x,z)??groundAt(x,z);group.name='Railway tracks';
 const tracks=data?.tracks||[];if(!tracks.length)return {group};
 const bed=[],uv=[],steel=[],masts=[];
 for(const t of tracks){
  let run=0,since=40;
  for(let i=1;i<t.p.length;i++){
   const shown=shownStretch(t.p[i-1],t.p[i],hidden);if(!shown)continue;const [[ax,az],[bx,bz]]=shown,dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz);if(L<.05)continue;
   const nx=-dz/L,nz=dx/L,ya=H(ax,az)+.07,yb=H(bx,bz)+.07,W=1.7;
   bed.push(ax+nx*W,ya,az+nz*W, bx+nx*W,yb,bz+nz*W, bx-nx*W,yb,bz-nz*W, ax+nx*W,ya,az+nz*W, bx-nx*W,yb,bz-nz*W, ax-nx*W,ya,az-nz*W);
   const v0=run/.65,v1=(run+L)/.65;uv.push(1,v0,1,v1,0,v1,1,v0,0,v1,0,v0);
   for(const o of [-.72,.72]){const g=new THREE.BoxGeometry(.08,.14,L+.02);g.rotateY(Math.atan2(dx,dz));g.translate((ax+bx)/2+nx*o,(ya+yb)/2+.1,(az+bz)/2+nz*o);steel.push(g);}
   if(t.electrified){since+=L;if(since>55){since=0;masts.push([ax+nx*2.6,az+nz*2.6,Math.atan2(dx,dz)]);}}
   run+=L;
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(bed,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 const bedMesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:sleeperTexture(),roughness:.95,polygonOffset:true,polygonOffsetFactor:-2}));bedMesh.receiveShadow=true;bedMesh.name='Track bed';group.add(bedMesh);
 // Rails merged per 250 m cell: batches of 4000 boxes in track order each spanned the city, so none was ever frustum-culled
 // and every rail in Copenhagen was drawn every frame (~130k triangles on a phone).
 const railMaterial=new THREE.MeshStandardMaterial({color:'#8d9294',metalness:.7,roughness:.35}),cells=new Map();
 for(const b of steel){b.computeBoundingBox();const c=b.boundingBox.getCenter(new THREE.Vector3()),k=Math.floor(c.x/250)+','+Math.floor(c.z/250);let l=cells.get(k);if(!l)cells.set(k,l=[]);l.push(b);}
 for(const l of cells.values()){const m=new THREE.Mesh(compactGeometry(mergeGeometries(l.map(b=>b.toNonIndexed())),THREE),railMaterial);m.name='Rails';group.add(releaseAfterUpload(m));}
 steel.forEach(b=>b.dispose());
 if(masts.length){
  const mg=mergeGeometries([new THREE.CylinderGeometry(.09,.12,7,6).translate(0,3.5,0),new THREE.BoxGeometry(.08,.08,2.8).translate(0,6.6,1.3).rotateY(Math.PI/2)].map(x=>x.toNonIndexed()));
  // In 300 m cells, each gone beyond 450 m (THREE.LOD with an empty far level): one mesh for the whole railway was drawn
  // with its shadow from anywhere in town, 86,000 triangles a frame at Nyhavn for masts a kilometre off.
  const mat=new THREE.MeshStandardMaterial({color:'#6d7477',metalness:.5,roughness:.5}),m4=new THREE.Matrix4(),q=new THREE.Quaternion(),UP=new THREE.Vector3(0,1,0),one=new THREE.Vector3(1,1,1),v=new THREE.Vector3(),byCell=new Map();
  for(const mast of masts){const k=Math.floor(mast[0]/300)+','+Math.floor(mast[1]/300);if(!byCell.has(k))byCell.set(k,[]);byCell.get(k).push(mast);}
  for(const list of byCell.values()){
   const cx=list.reduce((a,b)=>a+b[0],0)/list.length,cz=list.reduce((a,b)=>a+b[1],0)/list.length,im=new THREE.InstancedMesh(mg,mat,list.length);
   list.forEach(([x,z,yaw],i)=>im.setMatrixAt(i,m4.compose(v.set(x-cx,H(x,z),z-cz),q.setFromAxisAngle(UP,yaw),one)));im.computeBoundingSphere();im.castShadow=true;im.name='Catenary masts';
   const lod=new THREE.LOD();lod.position.set(cx,0,cz);lod.addLevel(im,0);lod.addLevel(new THREE.Object3D(),450);lod.name='Catenary masts';group.add(lod);
  }
 }
 return {group};
}
