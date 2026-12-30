// Amalienborg, the palace square (round 88, 30 Dec 2026; docs/places/amalienborg.md). The four palaces' walls, floors
// and roofs are data (house-colours.json). Here: the square's floor, the colonnade across Amaliegade, and the low stone
// posts with chains round the statue. Seen on the aerial view and four visitors' photographs: the whole square is
// setts crossed by bands of other stone; the colonnade is eight tall columns in two rows under a closed beam, the
// street running through; the game drew its mapped outline as a yellow house with a shop, solid across the street.
// Plain shapes at places read off the game's own data: nothing copied or traced.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {COBBLE_KEY} from '../surface-tiles.js';

export const AMALIENBORG={name:'Amalienborg Slotsplads',at:[1069.3,-445.5],axis:[.94,-.34],
 floor:{r:66,sides:16},                                             // the slabs within this of the middle become cobbles (the register's sett bands lie at another height and stay)
 statue:{at:[1076.2,-438.8],ring:8.6,posts:16,post:[.24,.82],sag:.22,colour:{stone:'#b9b3a6',chain:'#2b2d2f'}}}; // landmarks.js stands the statue here inside its railing; the posts stand round that
// The colonnade: the mapped outline's four corners (its long sides lie across Amaliegade), and what stands on it.
export const COLONNADE={name:'Kolonnaden',house:'osm-way-382352037',part:'kk-osm-way-382352037',
 corners:[[1043.01,-384.07],[1047.04,-392.66],[1065.68,-383.99],[1061.65,-375.39]], // west end's two corners, then the east end's two
 columns:{across:[-7.3,-2.7,2.7,7.3],inset:1.15,r:[.55,.46],foot:.4,head:.35},  // metres from the middle along the long axis: a wide opening in the middle for the street; from each long side
 top:9.2,beam:2.3,lip:.35,colour:{stone:'#d9d1bd',shade:'#c4bba6'}};
export const AMALIENBORG_SQUARES=(()=>{const F=AMALIENBORG.floor,[cx,cz]=AMALIENBORG.at,ring=[];for(let i=0;i<F.sides;i++){const a=(i+.5)/F.sides*Math.PI*2;ring.push([+(cx+Math.cos(a)*F.r).toFixed(1),+(cz+Math.sin(a)*F.r).toFixed(1)]);}
 return [{name:AMALIENBORG.name,ring,bbox:[cx-F.r,cz-F.r,cx+F.r,cz+F.r],key:COBBLE_KEY}];})();
// The yellow house is not drawn and not solid. -> the model parts to leave out (main.js placeHidden)
export function hideColonnade(buildings,C=COLONNADE){const out=[];for(const b of buildings||[])if(b.id===C.house){b.gone=true;out.push(C.part);}return out;}
// The colonnade's frame: its middle, the long axis (across the street), the short one (along the street), half sizes.
export function colonnadeFrame(C=COLONNADE){const [a,b,c,d]=C.corners,w=[(a[0]+b[0])/2,(a[1]+b[1])/2],e=[(c[0]+d[0])/2,(c[1]+d[1])/2],L=Math.hypot(e[0]-w[0],e[1]-w[1]),u=[(e[0]-w[0])/L,(e[1]-w[1])/L],v=[-u[1],u[0]];
 return {mid:[(w[0]+e[0])/2,(w[1]+e[1])/2],u,v,half:L/2,deep:Math.hypot(b[0]-a[0],b[1]-a[1])/2};}
// The eight columns: two rows of four. -> [[x, z], ...]
export function colonnadeColumns(C=COLONNADE){const F=colonnadeFrame(C),out=[];for(const side of [-1,1])for(const t of C.columns.across){const s=side*(F.deep-C.columns.inset);out.push([F.mid[0]+F.u[0]*t+F.v[0]*s,F.mid[1]+F.u[1]*t+F.v[1]*s]);}return out;}
// The posts round the statue. -> [[x, z], ...]
export function statuePosts(A=AMALIENBORG){const S=A.statue,out=[];for(let i=0;i<S.posts;i++){const a=(i+.5)/S.posts*Math.PI*2;out.push([S.at[0]+Math.cos(a)*S.ring,S.at[1]+Math.sin(a)*S.ring]);}return out;}

const paint=(g,hex)=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);const c=new THREE.Color(hex),a=new Float32Array(n.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}n.setAttribute('color',new THREE.BufferAttribute(a,3));return n;};
const square=(id,kind,name,x,z,h,height)=>({id,kind,name,rings:[[[x-h,z-h],[x+h,z-h],[x+h,z+h],[x-h,z+h]]],bbox:[x-h,z-h,x+h,z+h],height});
const Y=new THREE.Vector3(0,1,0);
export const CHAIN_SOLID=.12; // how thick a chain is to feet and wheels
const bar=(a,b,r,hex)=>{const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),g=new THREE.CylinderGeometry(r,r,d.length(),5);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y,d.clone().normalize()));g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);return paint(g,hex);};

// groundAt(x,z) -> {group, obstacles, count}
export function createAmalienborg(groundAt,A=AMALIENBORG,C=COLONNADE){
 const group=new THREE.Group();group.name='Amalienborg';const parts=[],obstacles=[];
 {const F=colonnadeFrame(C),cols=colonnadeColumns(C),K=C.columns,col=C.colour,yaw=Math.atan2(-F.u[1],F.u[0]);let g=Infinity;for(const [x,z] of cols)g=Math.min(g,groundAt(x,z)||0); // one level for the whole colonnade: the lowest ground under a column
  cols.forEach(([x,z],i)=>{const y0=groundAt(x,z)||0,foot=g+K.foot,shaft=C.top-K.foot-K.head;
   parts.push(paint(new THREE.BoxGeometry(K.r[0]*2.5,foot-y0+.6,K.r[0]*2.5).rotateY(yaw).translate(x,(foot+y0-.6)/2,z),col.shade), // a square foot, down into the ground under it
    paint(new THREE.CylinderGeometry(K.r[1],K.r[0],shaft,14).translate(x,foot+shaft/2,z),col.stone),
    paint(new THREE.BoxGeometry(K.r[0]*2.4,K.head,K.r[0]*2.4).rotateY(yaw).translate(x,g+C.top-K.head/2,z),col.shade)); // its head under the beam
   obstacles.push(square('colonnade-column-'+i,'column',C.name,x,z,K.r[0]*1.25,C.top));});
  const box=(w,h,d,y,hex)=>paint(new THREE.BoxGeometry(w,h,d).rotateY(yaw).translate(F.mid[0],g+y,F.mid[1]),hex);
  parts.push(box(F.half*2,C.beam,F.deep*2-.5,C.top+C.beam/2,col.stone),box(F.half*2,.3,F.deep*2+C.lip*2-.5,C.top+C.beam+.15,col.shade),box(F.half*2,.22,F.deep*2-.3,C.top+.11,col.shade)); // the closed beam, its top lip and the band along its foot
 }
 {const S=A.statue,posts=statuePosts(A),col=S.colour,[r,h]=S.post,tops=posts.map(([x,z])=>[x,(groundAt(x,z)||0)+h-.12,z]);
  posts.forEach(([x,z],i)=>{const y=groundAt(x,z)||0;parts.push(paint(new THREE.CylinderGeometry(r*.8,r,h,10).translate(x,y+h/2-.05,z),col.stone),paint(new THREE.SphereGeometry(r*.82,10,6).scale(1,.7,1).translate(x,y+h-.05,z),col.stone));obstacles.push(square('amalienborg-post-'+i,'bollard','A post round the statue',x,z,r,h));
   const a=tops[i],b=tops[(i+1)%tops.length],m=[(a[0]+b[0])/2,(a[1]+b[1])/2-S.sag,(a[2]+b[2])/2];parts.push(bar(a,m,.025,col.chain),bar(m,b,.025,col.chain));}); // a chain to the next post, hanging in two straight halves
  posts.forEach(([x,z],i)=>{const [bx,bz]=posts[(i+1)%posts.length],l=Math.hypot(bx-x,bz-z),nx=-(bz-z)/l*CHAIN_SOLID/2,nz=(bx-x)/l*CHAIN_SOLID/2,ring=[[x+nx,z+nz],[bx+nx,bz+nz],[bx-nx,bz-nz],[x-nx,z-nz]],xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);obstacles.push({id:'amalienborg-chain-'+i,kind:'chain',name:'A chain round the statue',rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:h-.12});}); // and solid: a walker went through the chains to the statue's fence and out again (the 57th helper, ship 257); the posts alone are 3.4 m apart
 }
 const mesh=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85}));mesh.name='Amalienborg: the colonnade and the posts round the statue';mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
 return {group,obstacles,count:{columns:C.columns.across.length*2,posts:A.statue.posts}};}
