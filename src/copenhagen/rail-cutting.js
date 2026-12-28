import * as THREE from 'three';
// A railway cutting (cuttings.json, scripts/rail-cuttings.mjs): the open cutting north of the Central Station, 6.5 m under the
// street. It stood as a pale paved bowl with rails on it, three trees and bicycle racks, open to walk and drive into ("the area
// in front of it looks weird ... we can make it much nicer", Daniel, 27 Dec 2026). In reality (street views at Banegårdspladsen 2,
// Apr 2026, and Vesterbrogade 7, Oct 2024; the city's orthophoto): a pale stone balustrade runs round its rim, the tracks lie on
// ballast and leave under the streets at both ends. docs/places/hovedbanegaarden.md.
//
// Drawn here: the balustrade on the rim (solid: nobody walks or drives in); behind it the top of the retaining wall, a strip of stone
// 4.6 m wide, and the wall's face straight down from the strip's inner edge; the floor as one flat sheet of ballast; a wall across
// each end with a dark mouth where a track meets it, and the street's deck beyond that wall (a lid at the street's level, which hides
// the track's last metres). The height field's own ground is left out inside the rim (`pits`, ground-pits.js setCuts) and the tracks
// lie at the floor's level (`level`): its floor is narrower than the mapped cutting and rises in 3 m cells, which showed on the live
// build as pale pointed peaks along both walls and as two tracks climbing to the end wall's top (the robot's helper, 28 Dec 2026).
export const CUTTING={
 pit:2.6 /* the ground is left out from this far inside the rim (under the wall's top strip) */,end:.1 /* and from this far outside an end wall's face (under the wall's top) */,
 floor:{under:.3 /* the sheet goes out to this near the rim, under the strip and behind the end walls */,sink:.3 /* the walls go this far below it */},
 track:6 /* a mapped track this near outside the rim lies under the strip in reality: not drawn */,apron:.05 /* paving laid this far over the ground */,
 // the wall's top: a flat strip of stone from the rim `w` metres in, and the wall's face under its inner edge
 ledge:{w:4.6,lift:.05,step:2},
 colour:{ballast:'#5d5851',ledge:'#a09c93',wall:'#8d8981',mouth:'#0c0b0a',arch:'#6b675f',lid:'#b7b3a8',balustrade:'#cdc7b8'},
 balustrade:{h:1.08,base:[.36,.22],rail:[.38,.16],baluster:[.14,.27] /* width, spacing */,pier:[.48,1.24],every:3.3,solid:.42},
 mouth:{w:4.6,h:5,arch:.35,proud:.07,over:.7 /* wall left over the mouth */,seg:10},
 wall:{step:2,thick:.5}
};
// A ring moved inward by d (one distance, or one for each side): each side moved along its inward normal, neighbours met.
export function insetRing(ring,d){const n=ring.length,D=i=>Array.isArray(d)?d[i]:d,A=ring.reduce((s,q,i)=>{const r=ring[(i+1)%n];return s+q[0]*r[1]-r[0]*q[1];},0),sg=A>0?1:-1,lines=[];
 for(let i=0;i<n;i++){const a=ring[i],b=ring[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l*sg,nz=(b[0]-a[0])/l*sg;lines.push({p:[a[0]+nx*D(i),a[1]+nz*D(i)],u:[(b[0]-a[0])/l,(b[1]-a[1])/l]});}
 return lines.map((L,i)=>{const K=lines[(i+n-1)%n],den=K.u[0]*L.u[1]-K.u[1]*L.u[0];if(Math.abs(den)<1e-6)return L.p;const t=((L.p[0]-K.p[0])*L.u[1]-(L.p[1]-K.p[1])*L.u[0])/den;return [K.p[0]+K.u[0]*t,K.p[1]+K.u[1]*t];});}
export const inRing=(r,x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z)&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])c=!c;return c;};
// A cutting's decks: where the map stops a track short of the rim, the end wall stands in from it and the street's deck lies beyond.
export const lidsOf=c=>(c.walls||[]).map(w=>w.lid).filter(l=>l?.length>=3);
// Is the point under one of the cuttings' decks.
export const underLid=cuttings=>(x,z)=>(cuttings||[]).some(c=>lidsOf(c).some(l=>inRing(l,x,z)));
// How far inside its side of the rim an end wall stands (walls[].side: the ring's side it stands under).
const wallInset=(ring,w)=>{const a=ring[w.side],b=ring[(w.side+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return Math.abs((w.a[0]-a[0])*(b[1]-a[1])-(w.a[1]-a[1])*(b[0]-a[0]))/l;};
// What lies inside the walls: the rim moved in by the top strip's width along the sides, and to the wall's face at each end.
export const innerRing=(c,C=CUTTING)=>{const d=c.ring.map(()=>C.ledge.w);for(const w of c.walls||[])if(Number.isInteger(w.side))d[w.side]=wallInset(c.ring,w);return insetRing(c.ring,d);};
// The outline the ground is left out in: convex, CUTTING.pit inside the rim along the sides, just outside the wall's face at each end.
export function pitRing(c,C=CUTTING){const hull=convexRing(c.ring),n=hull.length,d=hull.map(()=>C.pit);
 for(const w of c.walls||[]){const wl=Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1])||1,wu=[(w.b[0]-w.a[0])/wl,(w.b[1]-w.a[1])/wl],wm=[(w.a[0]+w.b[0])/2,(w.a[1]+w.b[1])/2];
  for(let i=0;i<n;i++){const a=hull[i],b=hull[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,cross=Math.abs((b[0]-a[0])*wu[1]-(b[1]-a[1])*wu[0])/l,off=Math.abs((wm[0]-a[0])*(b[1]-a[1])-(wm[1]-a[1])*(b[0]-a[0]))/l;
   if(cross<.08&&off<C.pit+10&&l>wl*.6)d[i]=Math.max(.2,off-C.end);}}
 return insetRing(hull,d);}
const nearRing=(r,x,z,d)=>{for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)<d)return true;}return false;};
// Where a track is not drawn (copenhagen/rails.js): beyond an end wall, under the side walls' top strip, and close outside the rim (the
// easternmost mapped track runs along the rim's outer foot: it lay on the pavement outside the balustrade).
export const trackHidden=(cuttings,C=CUTTING)=>{const L=(cuttings||[]).map(c=>({c,inner:innerRing(c,C)}));
 return (x,z)=>L.some(({c,inner})=>inRing(c.ring,x,z)?!inRing(inner,x,z):nearRing(c.ring,x,z,C.track));};
// The level a track lies at inside a rim: the floor's (null elsewhere: the ground's own).
export const trackLevel=cuttings=>(x,z)=>{for(const c of cuttings||[])if(inRing(c.ring,x,z))return c.floor;return null;};
// The smallest convex outline round a ring (the ground's shader cuts convex outlines).
export function convexRing(ring){const P=[...ring].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),half=list=>{const h=[];for(const p of list){while(h.length>1&&cr(h.at(-2),h.at(-1),p)<=0)h.pop();h.push(p);}h.pop();return h;};
 return [...half(P),...half([...P].reverse())];}
// The height field inside a rim, made the floor's: every sample that has the rim in none of its four cells (the cutting's own; the
// script levels the others to the street). The floor is drawn flat, but the field under it kept the elevation model's bumps and the
// game's own shaping (4.96 m under the street where the floor is 5.79): the signal buildings settled on that ground, 0.7 m over the
// drawn floor with a dark gap under their walls, and the roof added to one of them stayed behind, 0.7 m under its walls' tops (an
// open brick box from the balustrade: the helper, ship 216). f: the decoded terrain, changed in place. -> samples changed
export function levelCuttings(f,cuttings){if(!f?.ground)return 0;let n=0;const X=i=>-f.extent+i*f.cell,e=.004;
 for(const c of cuttings||[]){const r=c.ring,xs=r.map(p=>p[0]),zs=r.map(p=>p[1]),at=v=>(v+f.extent)/f.cell,i0=Math.max(1,Math.ceil(at(Math.min(...xs)))),i1=Math.min(f.size-2,Math.floor(at(Math.max(...xs)))),j0=Math.max(1,Math.ceil(at(Math.min(...zs)))),j1=Math.min(f.size-2,Math.floor(at(Math.max(...zs))));
  const cellIn=(i,j)=>[[-e,-e],[1+e,-e],[-e,1+e],[1+e,1+e],[.5,.5]].every(([a,b])=>inRing(r,X(i+a),X(j+b)));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){if(!(cellIn(i-1,j-1)&&cellIn(i,j-1)&&cellIn(i-1,j)&&cellIn(i,j)))continue;const k=j*f.size+i;if(f.ground[k]!==Math.fround(c.floor)){f.ground[k]=c.floor;n++;}}}
 return n;}
// Mapped street furniture and trees inside a rim are left out (bicycle racks and three trees stood down on the tracks). -> how many
export function cuttingFurniture(items,cuttings){if(!cuttings?.length)return 0;let n=0;for(let i=items.length-1;i>=0;i--)if(cuttings.some(c=>inRing(c.ring,items[i].x,items[i].z))){items.splice(i,1);n++;}return n;}

export function createRailCuttings(file,groundAt,C=CUTTING){
 const group=new THREE.Group();group.name='Railway cuttings';const obstacles=[],lists=new Map(),get=k=>lists.get(k)||lists.set(k,{p:[],c:[]}).get(k),count={floor:0,balusters:0,piers:0,mouths:0,lids:0},pits=[];
 const col=Object.fromEntries(Object.entries(C.colour).map(([k,v])=>[k,new THREE.Color(v)]));
 const tri=(k,a,b,c,colour)=>{const L=get(k);L.p.push(...a,...b,...c);if(colour)for(let i=0;i<3;i++)L.c.push(colour.r,colour.g,colour.b);},quad=(k,a,b,c,d,colour)=>{tri(k,a,b,c,colour);tri(k,a,c,d,colour);};
 // a beam between two points: w wide, from `low` to `high` over each end's own level (its ends are upright, so it follows a slope)
 const beam=(k,[x0,y0,z0],[x1,y1,z1],w,low,high)=>{const dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz)||1,nx=-dz/l*w/2,nz=dx/l*w/2,P=(e,s,h)=>e?[x1+nx*s,y1+h,z1+nz*s]:[x0+nx*s,y0+h,z0+nz*s];
  quad(k,P(0,1,low),P(1,1,low),P(1,1,high),P(0,1,high));quad(k,P(1,-1,low),P(0,-1,low),P(0,-1,high),P(1,-1,high));quad(k,P(0,1,high),P(1,1,high),P(1,-1,high),P(0,-1,high));
  quad(k,P(0,-1,low),P(0,1,low),P(0,1,high),P(0,-1,high));quad(k,P(1,1,low),P(1,-1,low),P(1,-1,high),P(1,1,high));};
 const balusters=[],piers=[];
 for(const [n,c] of (file?.cuttings||[]).entries()){const ring=c.ring,ends=new Set((c.walls||[]).map(w=>w.side)),g=(x,z)=>groundAt(x,z)||0;
  const rim=ring.map(p=>g(p[0],p[1])).sort((a,b)=>a-b)[ring.length>>1],inner=innerRing(c,C);
  // the floor: one flat sheet of ballast out to under the wall's top strip
  {const f=insetRing(ring,C.floor.under),t=THREE.ShapeUtils.triangulateShape(f.map(([x,z])=>new THREE.Vector2(x,z)),[]);for(const [i,j,m] of t)tri('floor',[f[i][0],c.floor,f[i][1]],[f[j][0],c.floor,f[j][1]],[f[m][0],c.floor,f[m][1]]);count.floor+=t.length;pits.push(pitRing(c,C));}
  // the wall's top and face along each side of the rim, from end wall to end wall
  {const E=C.ledge;for(let i=0;i<ring.length;i++){if(ends.has(i))continue; /* an end: the end wall stands under the balustrade there */const a=ring[i],b=ring[(i+1)%ring.length],ia=inner[i],ib=inner[(i+1)%ring.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.max(1,Math.ceil(L/E.step));
    for(let k=0;k<m;k++){const t0=k/m,t1=(k+1)/m,o0=[a[0]+(b[0]-a[0])*t0,a[1]+(b[1]-a[1])*t0],o1=[a[0]+(b[0]-a[0])*t1,a[1]+(b[1]-a[1])*t1],n0=[ia[0]+(ib[0]-ia[0])*t0,ia[1]+(ib[1]-ia[1])*t0],n1=[ia[0]+(ib[0]-ia[0])*t1,ia[1]+(ib[1]-ia[1])*t1];
     const y0=g(o0[0],o0[1])+E.lift,y1=g(o1[0],o1[1])+E.lift; // right up to the end wall, also beside a deck: left out there, an opening 1.5 m wide stood between the side wall and the end wall at both south-east corners (the helper, ship 216)
     quad('ledge',[o0[0],y0,o0[1]],[o1[0],y1,o1[1]],[n1[0],y1,n1[1]],[n0[0],y0,n0[1]]);quad('wall',[n0[0],c.floor-C.floor.sink,n0[1]],[n1[0],c.floor-C.floor.sink,n1[1]],[n1[0],y1,n1[1]],[n0[0],y0,n0[1]]);count.ledge=(count.ledge||0)+1;}}}
  // the balustrade on the rim: piers, a base course and a top rail between them, balusters under the rail
  {const B=C.balustrade;for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.5)continue;const m=Math.max(1,Math.round(L/B.every)),ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L,yaw=Math.atan2(ux,uz);
    const at=s=>{const x=a[0]+ux*s,z=a[1]+uz*s;return [x,g(x,z),z];};
    for(let k=0;k<m;k++){const p=at(L*k/m),q=at(L*(k+1)/m);piers.push([p[0],p[1],p[2],yaw]);beam('balustrade',p,q,B.base[0],-.05,B.base[1]);beam('balustrade',p,q,B.rail[0],B.h-B.rail[1],B.h);
     const span=L/m,nb=Math.max(1,Math.floor((span-B.pier[0])/B.baluster[1]));for(let j=0;j<nb;j++){const s=L*k/m+B.pier[0]/2+(span-B.pier[0])*(j+.5)/nb,o=at(s);balusters.push([o[0],p[1]+(q[1]-p[1])*((s-L*k/m)/span)+B.base[1],o[2],yaw]);}}
    const nx=-uz*B.solid/2,nz=ux*B.solid/2,r=[[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]],X=r.map(p=>p[0]),Z=r.map(p=>p[1]);
    obstacles.push({id:`cutting-${n}-rim-${i}`,kind:'cutting',name:'balustrade',rings:[r],bbox:[Math.min(...X),Math.min(...Z),Math.max(...X),Math.max(...Z)],height:B.h});}}
  // the end walls, their tunnel mouths, the street's deck beyond
  for(const w of c.walls||[]){const [ax,az]=w.a,[bx,bz]=w.b,L=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/L,uz=(bz-az)/L,[ox,oz]=w.out,W=C.wall,M=C.mouth,top=w.top+.02,steps=Math.max(1,Math.ceil(L/W.step));
   const P=(s,o,y)=>[ax+ux*s+ox*o,y,az+uz*s+oz*o],foot=()=>c.floor-C.floor.sink;
   for(let i=0;i<steps;i++){const s0=L*i/steps,s1=L*(i+1)/steps;quad('wall',P(s0,0,foot(s0)),P(s1,0,foot(s1)),P(s1,0,top),P(s0,0,top));quad('wall',P(s0,0,top),P(s1,0,top),P(s1,-W.thick,top),P(s0,-W.thick,top));}
   for(const m of w.mouths||[]){const s=(m[0]-ax)*ux+(m[1]-az)*uz,y0=c.floor-.02,H=Math.min(M.h,top-M.over-y0);if(H<2.2)continue;count.mouths++;
    const fan=(k,half,h,proud)=>{const r=Math.min(half,h*.45),pts=[[-half,0],[half,0],[half,h-r]];for(let j=1;j<M.seg;j++){const t=j/M.seg*Math.PI;pts.push([half*Math.cos(t),h-r+r*Math.sin(t)]);}pts.push([-half,h-r]);
     const c0=P(s,proud,y0+h/2);for(let j=0;j<pts.length;j++){const p=pts[j],q=pts[(j+1)%pts.length];tri(k,c0,P(s+p[0],proud,y0+p[1]),P(s+q[0],proud,y0+q[1]));}};
    fan('arch',M.w/2+M.arch,H+M.arch,M.proud/2);fan('mouth',M.w/2,H,M.proud);}}
  // outside the balustrade where the rim was cut back to the deck's real edge (cuttings.json `aprons`): the bare ground there is the forecourt's paving
  for(const ap of c.aprons||[]){if(ap.length<3)continue;const t=THREE.ShapeUtils.triangulateShape(ap.map(([x,z])=>new THREE.Vector2(x,z)),[]);for(const tr of t)tri('apron',...tr.map(k=>[ap[k][0],g(ap[k][0],ap[k][1])+C.apron,ap[k][1]]));count.aprons=(count.aprons||0)+1;}
  for(const wall of c.walls||[]){const l=wall.lid;if(!(l?.length>=3))continue;const y=(wall.top??rim)+.03,sh=new THREE.Shape(l.map(([x,z])=>new THREE.Vector2(x,z))),t=THREE.ShapeUtils.triangulateShape(sh.getPoints(),[]);
   for(const [i,j,k] of t)tri('lid',[l[i][0],y,l[i][1]],[l[j][0],y,l[j][1]],[l[k][0],y,l[k][1]]);count.lids++;}
 }
 const flat=(color,rough=.95)=>new THREE.MeshStandardMaterial({color,roughness:rough,side:THREE.DoubleSide});
 const mats={apron:new THREE.MeshStandardMaterial({color:C.colour.lid,roughness:.95,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),floor:flat(C.colour.ballast,1),balustrade:flat(C.colour.balustrade,.85),ledge:flat(C.colour.ledge),wall:flat(C.colour.wall),arch:flat(C.colour.arch),mouth:new THREE.MeshBasicMaterial({color:C.colour.mouth,side:THREE.DoubleSide}),lid:flat(C.colour.lid)};
 for(const [k,L] of lists){if(!L.p.length)continue;const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(L.p,3));if(L.c.length)geo.setAttribute('color',new THREE.Float32BufferAttribute(L.c,3));if(L.n)geo.setAttribute('normal',new THREE.Float32BufferAttribute(L.n,3));else geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,mats[k]);m.name='Railway cutting '+k;m.receiveShadow=true;m.castShadow=k==='balustrade'||k==='wall';group.add(m);}
 const B=C.balustrade,instanced=(name,list,geo)=>{if(!list.length)return;const im=new THREE.InstancedMesh(geo,mats.balustrade,list.length),m4=new THREE.Matrix4(),q=new THREE.Quaternion(),UP=new THREE.Vector3(0,1,0),one=new THREE.Vector3(1,1,1),v=new THREE.Vector3();
  list.forEach(([x,y,z,yaw],i)=>im.setMatrixAt(i,m4.compose(v.set(x,y,z),q.setFromAxisAngle(UP,yaw),one)));im.instanceMatrix.needsUpdate=true;im.computeBoundingSphere();im.name='Railway cutting '+name;im.castShadow=true;im.receiveShadow=true;group.add(im);};
 {const h=B.h-B.rail[1]-B.base[1];instanced('balusters',balusters,new THREE.BoxGeometry(B.baluster[0],h,B.baluster[0]).translate(0,h/2,0));instanced('piers',piers,new THREE.BoxGeometry(B.pier[0],B.pier[1]+.05,B.pier[0]).translate(0,(B.pier[1]-.05)/2,0));}
 count.balusters=balusters.length;count.piers=piers.length;
 return {group,obstacles,rings:(file?.cuttings||[]).map(c=>c.ring),hidden:trackHidden(file?.cuttings,C),level:trackLevel(file?.cuttings),pits,count};
}
