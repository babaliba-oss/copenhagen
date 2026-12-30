// Østergade (docs/places/ostergade.md round 91, 30 Dec 2026). The houses' colours and shops are data; here stands what
// the data cannot say. The dark modern house at Østergade's east end: its mapped outline runs straight, the city's
// model has its front as facets that stand back from that line by up to 0.76 m, and the paving ends at the line. The
// ground between line and wall showed bare: a pale ragged strip along the foot of a dark wall (the 57th helper on ship
// 257, pics/h57-42). A low plinth in the wall's own colour stands on the line, either side of the shop's front.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const MODERN_PLINTH={name:'The dark modern house on Østergade',house:'osm-way-349576535',
 line:[[511.6,-22.5],[520.4,-25.8]],     // the mapped outline's front edge, west to east: the paving ends on it
 shop:[[515.47,-24.09],[518.57,-25.23]], // SILKEVEJEN's front on that line (shops.json): left free, with `clear` either side
 to:8.65,                                // metres along the line where the house's own wall ends in the model ((519.51, -26.11)): the watchmaker's house and shop begin there
 back:.95,fore:.04,high:.24,sunk:.25,clear:.12,colour:'#2b3440'}; // how far behind the line (the deepest facet is 0.76 m back) and before it; its height over the paving

// The plinth's pieces along the line. -> [[s0, s1], ...] in metres from the line's west end
export function plinthPieces(P=MODERN_PLINTH){const [a,b]=P.line,len=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/len,(b[1]-a[1])/len],S=p=>(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1],t=P.shop.map(S).sort((p,q)=>p-q);
 return [[0,t[0]-P.clear],[t[1]+P.clear,Math.min(len,P.to??len)]].filter(([s0,s1])=>s1-s0>.2);}
// A piece's four corners on the map: from `fore` before the line to `back` behind it (into the house).
export function plinthRing(s0,s1,P=MODERN_PLINTH){const [a,b]=P.line,len=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/len,(b[1]-a[1])/len],n=[u[1],-u[0]],at=(s,d)=>[a[0]+u[0]*s+n[0]*d,a[1]+u[1]*s+n[1]*d]; // n: into the house (north of the street)
 return [at(s0,-P.fore),at(s1,-P.fore),at(s1,P.back),at(s0,P.back)];}
// groundAt(x,z) -> {group, count}
export function createOstergade(groundAt,P=MODERN_PLINTH){
 const group=new THREE.Group();group.name='Østergade';const parts=[],[a,b]=P.line,yaw=Math.atan2(-(b[1]-a[1]),b[0]-a[0]),col=new THREE.Color(P.colour);
 for(const [s0,s1] of plinthPieces(P)){const r=plinthRing(s0,s1,P),cx=(r[0][0]+r[2][0])/2,cz=(r[0][1]+r[2][1])/2,g=Math.max(...r.map(([x,z])=>groundAt(x,z)||0)),h=P.high+P.sunk;
  const geo=new THREE.BoxGeometry(s1-s0,h,P.back+P.fore).rotateY(yaw).translate(cx,g+P.high-h/2,cz).toNonIndexed();geo.deleteAttribute('uv');const c=new Float32Array(geo.attributes.position.count*3);for(let i=0;i<c.length;i+=3){c[i]=col.r;c[i+1]=col.g;c[i+2]=col.b;}geo.setAttribute('color',new THREE.BufferAttribute(c,3));parts.push(geo);}
 if(parts.length){const mesh=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}));mesh.name='Østergade: the modern house\'s plinth';mesh.receiveShadow=true;group.add(mesh);}
 return {group,count:{pieces:parts.length}};}
