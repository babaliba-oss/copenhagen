// The riders' lane through junction mouths: white lines on the carriageway (cities/<id>/cycle-lanes.json, written by
// scripts/bike-lines.py; docs/COPENHAGEN.md "Cycle lanes through junction mouths").
//
// A cycle track is not drawn across the mouth of a junction: the ground there is carriageway from kerb to kerb. A rider
// crossing it was a rider on the road with nothing to say the strip is his ("bike path is not respected here in
// norreport", Daniel, 27 Dec 2026; street view at Nørre Voldgade 72, Oct 2024: a wide white line along the riders' lane
// from the station plaza's corner to where the track begins). The file holds one line per stretch, 1.25 m left of the
// riders' own line: solid where the kerb is near, dashed (d) out in the open junction. Paint only: nothing solid.
import * as THREE from 'three';

export const CYCLE_LANE={wide:.25,lift:.097,dash:[1,1],piece:2.5,colour:'#dedbcf'}; // lift: over the terrain; the carriageway is at 7 cm, the city's own paint at 9.5

// file: cycle-lanes.json; groundAt(x,z). -> {mesh, count:{lines, dashed, metres}}
export function createCycleLanes(file,groundAt){
 const pos=[],L=CYCLE_LANE,count={lines:0,dashed:0,metres:0},y=(x,z)=>(groundAt(x,z)||0)+L.lift;
 const strip=(a,b,nx,nz)=>{const h=L.wide/2,A=[a[0]+nx*h,y(a[0],a[1]),a[1]+nz*h],B=[a[0]-nx*h,y(a[0],a[1]),a[1]-nz*h],C=[b[0]-nx*h,y(b[0],b[1]),b[1]-nz*h],D=[b[0]+nx*h,y(b[0],b[1]),b[1]+nz*h];pos.push(...A,...C,...B,...A,...D,...C);};
 for(const l of file?.lines||[]){const p=l.p;if(!(p?.length>=4))continue;count.lines++;if(l.d)count.dashed++;let along=0;const period=L.dash[0]+L.dash[1];
  for(let i=0;i+3<p.length;i+=2){const a=[p[i]/100,p[i+1]/100],b=[p[i+2]/100,p[i+3]/100],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.05)continue;
   const ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len,nx=-uz,nz=ux,at=t=>[a[0]+ux*t,a[1]+uz*t];count.metres+=len;
   // in pieces, so the paint lies on the ground along a slope; a dashed line's dashes are counted along the whole line
   for(let s=0;s<len-1e-6;){let e=Math.min(len,s+L.piece);
    if(l.d){const ph=(along+s)%period;if(ph>=L.dash[0]){s=Math.min(len,s+period-ph);continue;}e=Math.min(e,s+L.dash[0]-ph);}
    strip(at(s),at(e),nx,nz);s=e;}
   along+=len;}}
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.computeVertexNormals();
 const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:L.colour,roughness:.9}));mesh.name='Cycle lanes';mesh.receiveShadow=true;
 return {mesh,count};
}
