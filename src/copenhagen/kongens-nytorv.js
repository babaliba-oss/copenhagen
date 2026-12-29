// Kongens Nytorv (round 81, 29 Dec 2026; docs/places/kongens-nytorv.md). "You are in kongens now, work from maps to make it
// better" (Daniel). The square is granite setts from the roads' kerbs in to Krinsen, the oval lawn round Christian V; the
// game had the pale slabs of every pavement, fifteen made-up trees on the lawn hiding the statue, no railing and no bands.
//
// - SETT_SQUARES: the ring of the roads round the square, through their middles. The ground tiles' slab paving inside it
//   is drawn as setts (surface-tiles.js settPaving and the ground shader); the tiles' own geometry, so kerbs, cycle tracks,
//   gravel and islands stay as they are.
// - noKrinsenTrees: the lawn's made-up trees (no source) are not planted; the register's 80 limes round it stay.
// - createKongensNytorv: three bands of darker setts round the lawn, a low iron railing round it (solid) and benches along
//   the railing, facing out.
// All positions are the pack's own: the lawn "Krinsen" (its centre, half axes and turn), nothing measured off a picture.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {scanMaterial,uvMetres} from '../scan-materials.js';
import {pointInPolygon} from '../geo.js';

export const KRINSEN={x:624.6,z:-57.9,a:29.5,b:22.9,turn:-1.065, // the lawn's ellipse: centre, long and short half axis, the long axis' angle from x (rad)
 bands:[2.5,5,7.5],bandWide:1,bandLift:.058,bandTone:'#4f5054', // metres out from the lawn's edge; over the paving (5 cm), under gravel (6.2)
 rail:{out:.35,post:2.1,high:.6,mid:.32,bar:.035,colour:'#1c211f',solid:.12},
 benches:{n:12,out:1.25,long:1.8,deep:.5,seat:.45,back:.85,wood:'#6f4e33',iron:'#22272a'}};
// A point of the ellipse `out` metres outside the lawn's edge at angle t (round the ellipse), and the way out from the centre there.
export function krinsenPoint(t,out=0,K=KRINSEN){const c=Math.cos(K.turn),s=Math.sin(K.turn),u=(K.a+out)*Math.cos(t),v=(K.b+out)*Math.sin(t),nu=Math.cos(t)/(K.a+out),nv=Math.sin(t)/(K.b+out),nl=Math.hypot(nu,nv)||1;
 return {x:K.x+u*c-v*s,z:K.z+u*s+v*c,nx:(nu*c-nv*s)/nl,nz:(nu*s+nv*c)/nl};}
// The square inside its ring of roads (x east, z south): through the carriageways' middles, so no paving is cut by it.
const RING=[[572,-131],[621,-131],[640,-121],[660,-112],[680,-103],[700,-95],[700,-78],[692,-61],[684,-46],[677,-31],[672,-19],[665,-7],[653,5],[640,12],[625,15.5],[612,20],[601,25],[592,25],[587,14],[584,5],[581,-7],[578,-19],[575,-31],[572,-46],[567.6,-61],[564.6,-79],[561.6,-91],[561.6,-103],[560,-112],[567,-121]];
export const SETT_SQUARES=[{name:'Kongens Nytorv',ring:RING,bbox:[Math.min(...RING.map(p=>p[0])),Math.min(...RING.map(p=>p[1])),Math.max(...RING.map(p=>p[0])),Math.max(...RING.map(p=>p[1]))]}];
// The trees without the lawn's made-up ones: a tree with no source inside the park named Krinsen. -> the list (the same one when nothing goes)
export function noKrinsenTrees(trees,parks){const lawn=(parks||[]).find(p=>p.name==='Krinsen'&&p.rings?.[0]?.length>3);if(!lawn||!trees?.length)return trees;
 const out=trees.filter(t=>t.src||!pointInPolygon(t.p[0],t.p[1],[lawn.rings[0]]));return out.length===trees.length?trees:out;}

const paint=(g,hex)=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);const c=new THREE.Color(hex),a=new Float32Array(n.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}n.setAttribute('color',new THREE.BufferAttribute(a,3));return n;};
const krinsenLawn=parks=>(parks||[]).find(p=>p.name==='Krinsen'&&p.rings?.[0]?.length>3)?.rings[0]||null;
// A closed line `out` metres outside a convex ring, as points about `step` apart, each with the way out there: [{x,z,nx,nz}].
// The lawn's outline is no true ellipse (it runs from 0.87 to 1.02 of KRINSEN's): the railing follows the outline itself.
export function ringOutside(ring,out,step){
 const P=ring.slice(0,Math.hypot(ring[0][0]-ring.at(-1)[0],ring[0][1]-ring.at(-1)[1])<1e-6?-1:undefined),n=P.length;let A=0;for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n];A+=a[0]*b[1]-b[0]*a[1];}
 const sg=A>0?1:-1,nrm=i=>{const a=P[i],b=P[(i+1)%n],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;return [dz/l*sg,-dx/l*sg];}; // the way out of edge i
 const Q=P.map((p,i)=>{const a=nrm((i+n-1)%n),b=nrm(i),bx=a[0]+b[0],bz=a[1]+b[1],l=Math.hypot(bx,bz)||1,k=out/Math.max(.3,(bx*a[0]+bz*a[1])/l);return [p[0]+bx/l*k,p[1]+bz/l*k];});
 const len=Q.map((q,i)=>Math.hypot(Q[(i+1)%n][0]-q[0],Q[(i+1)%n][1]-q[1])),L=len.reduce((a,b)=>a+b,0),m=Math.max(3,Math.round(L/step)),pts=[];
 for(let j=0;j<m;j++){let s=j/m*L,i=0;while(i<n-1&&s>len[i]){s-=len[i];i++;}const a=Q[i],b=Q[(i+1)%n],t=len[i]?s/len[i]:0,w=nrm(i);pts.push({x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t,nx:w[0],nz:w[1]});}
 return pts;
}
// groundAt(x,z); parks: the pack's, for the lawn's own outline (without it the railing and the benches follow the ellipse). -> {group, obstacles, count}
export function createKongensNytorv(groundAt,{parks=null}={},K=KRINSEN){
 const group=new THREE.Group();group.name='Kongens Nytorv';const g=(x,z)=>groundAt(x,z)||0,obstacles=[],count={bands:K.bands.length,posts:0,benches:0};
 // the bands: rings of darker setts on the ground, in pieces of about 1.5 m
 {const pos=[],col=[],c=new THREE.Color(K.bandTone),N=160;for(const d of K.bands)for(let i=0;i<N;i++){const t0=i/N*Math.PI*2,t1=(i+1)/N*Math.PI*2,A=krinsenPoint(t0,d-K.bandWide/2,K),B=krinsenPoint(t1,d-K.bandWide/2,K),C=krinsenPoint(t1,d+K.bandWide/2,K),D=krinsenPoint(t0,d+K.bandWide/2,K);
   for(const [P,Q,S] of [[A,C,B],[A,D,C]]){const up=(Q.z-P.z)*(S.x-P.x)-(Q.x-P.x)*(S.z-P.z)>0;for(const p of up?[P,Q,S]:[P,S,Q]){pos.push(p.x,g(p.x,p.z)+K.bandLift,p.z);col.push(c.r,c.g,c.b);}}} // face up, whichever way the ellipse runs
  let geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.computeVertexNormals();geo=uvMetres(geo);
  const m=scanMaterial('setts',{roughness:.9});const mesh=new THREE.Mesh(geo,m);mesh.name='Kongens Nytorv: the bands round Krinsen';mesh.receiveShadow=true;mesh.renderOrder=-1;group.add(mesh);}
 // the railing: posts round the lawn, a top rail and one below it, in iron; solid from post to post
 const lawn=krinsenLawn(parks);
 {const R=K.rail,parts=[],L=2*Math.PI*Math.sqrt(((K.a+R.out)**2+(K.b+R.out)**2)/2),n=Math.round(L/R.post),P=[];for(let i=0;i<n;i++)P.push(krinsenPoint(i/n*Math.PI*2,R.out,K));
  if(lawn){P.length=0;P.push(...ringOutside(lawn,R.out,R.post));}const n2=P.length;
  P.forEach((p,i)=>{const q=P[(i+1)%n2],y=g(p.x,p.z),yq=g(q.x,q.z),len=Math.hypot(q.x-p.x,q.z-p.z),h=Math.atan2(q.x-p.x,q.z-p.z);
   parts.push(new THREE.BoxGeometry(.06,R.high+.08,.06).translate(p.x,y+(R.high+.08)/2,p.z));count.posts++;
   for(const up of [R.high,R.mid]){const b=new THREE.BoxGeometry(R.bar,R.bar,len);b.rotateX(-Math.atan2(yq-y,len));b.rotateY(h);b.translate((p.x+q.x)/2,(y+yq)/2+up,(p.z+q.z)/2);parts.push(b);}
   const hw=R.solid/2,ring=[[p.x+p.nx*hw,p.z+p.nz*hw],[q.x+q.nx*hw,q.z+q.nz*hw],[q.x-q.nx*hw,q.z-q.nz*hw],[p.x-p.nx*hw,p.z-p.nz*hw]],xs=ring.map(v=>v[0]),zs=ring.map(v=>v[1]);
   obstacles.push({id:`krinsen-rail-${i}`,kind:'fence',name:'the railing round Krinsen',rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:R.high});});
  const mesh=new THREE.Mesh(paint(mergeGeometries(parts.map(p=>p.toNonIndexed())),R.colour),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.4}));mesh.name='Kongens Nytorv: the railing round Krinsen';mesh.castShadow=true;group.add(mesh);}
 // the benches along the railing, backs to the lawn
 {const B=K.benches,parts=[],spots=lawn?ringOutside(lawn,B.out,1):null;for(let i=0;i<B.n;i++){const p=spots?spots[Math.floor((i+.5)/B.n*spots.length)]:krinsenPoint((i+.5)/B.n*Math.PI*2,B.out,K),y=g(p.x,p.z),h=Math.atan2(p.nx,p.nz),put=(geo,hex)=>{geo.rotateY(h);geo.translate(p.x,y,p.z);parts.push(paint(geo,hex));};
   put(new THREE.BoxGeometry(B.long,.05,B.deep).translate(0,B.seat,0),B.wood);put(new THREE.BoxGeometry(B.long,.36,.05).translate(0,B.back-.18,-B.deep/2+.02),B.wood); // the seat, and the back on the lawn's side
   for(const sx of [-1,1])put(new THREE.BoxGeometry(.06,B.back,B.deep-.06).translate(sx*(B.long/2-.12),B.back/2,0),B.iron);
   const c=Math.cos(h),s=Math.sin(h),hl=B.long/2,hd=B.deep/2,ring=[[-hl,-hd],[hl,-hd],[hl,hd],[-hl,hd]].map(([u,v])=>[p.x+u*c+v*s,p.z-u*s+v*c]),xs=ring.map(v=>v[0]),zs=ring.map(v=>v[1]);
   obstacles.push({id:`krinsen-bench-${i}`,kind:'bench',name:'a bench',rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height:B.back});count.benches++;}
  const mesh=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85}));mesh.name='Kongens Nytorv: the benches round Krinsen';mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);}
 return {group,obstacles,count};
}
