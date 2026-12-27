// Fences along the edges of parks: railings, hedges and the gates in them (cities/<id>/fences.json, written by
// scripts/fences.mjs from places that were looked at; docs/COPENHAGEN.md "Fences").
//
// The pack has no fences: a park was open lawn to the kerb on every side ("there's like a fence there in reality, at
// the entrance to botanical garden", Daniel, 26 Dec 2026). A row is a line of points with a kind:
//   railing      upright iron bars between two rails, a taller post every 2.5 m, weathered grey, 1.5 m
//   low-railing  the same, dark, 1.15 m
//   hedge        a clipped hedge, 1.3 m high and 0.8 m through
// and a gate is two posts (pillars: tall stone pillars with an urn each, and a lower pier further out on either
// side; piers: two short piers; gap: an opening, where the row's own end posts stand).
// A gate that knows which way is in (`in`, the unit normal into the park) has its iron leaves, standing open into the
// park as they do by day: two between the pillars or piers, and a wicket between each pillar and its pier. They are
// not solid: they stand along the sides of the way in.
// Everything stands on the ground where it is (groundAt): a railing follows a slope post by post.
// Solid for the car and the player on foot: each stretch and each pillar is an obstacle.
import * as THREE from 'three';

export const FENCE_LOOK={
 railing:{h:1.5,post:2.5,bar:.14,colour:'#6f7577',wide:.24},
 'low-railing':{h:1.15,post:2.2,bar:.14,colour:'#2d3032',wide:.24},
 hedge:{h:1.3,wide:.8,colour:'#3d6a35',top:'#4a7a3f'},
 pillars:{w:.75,h:3.2,cap:.14,stone:'#a9a294',urn:'#8f8a7e',pier:{w:.55,h:1.6}},
 piers:{w:.5,h:1.4,cap:.1,stone:'#5b4a40'},
 thick:{post:.07,rail:.04,bar:.026},
 leaf:{h:2.1,wicket:1.55,low:1.2,bar:.13,open:78,colour:'#27302c'}, // open: degrees swung in from shut
 board:{w:.52,y:[.75,2.25],colour:'#2c4a41',edge:'#c9c4b4'}, // the garden's notice boards on the pillars' street faces
};

// file: fences.json; groundAt(x,z). -> {group, obstacles, count:{bars, posts, pillars}}
// Street furniture and the railings (main-furniture.js). The mapped benches and bins along a park's edge stand where a photograph
// put them, a metre either way: 11 of them stood in the bars of the Botanical Garden's and Ørstedsparken's railings, and a bench in the
// way through Ørstedsparken's north gate (check pictures of 27 Dec 2026). A bench, bin or rack within FENCE_CLEAR.row of a railing's
// line is set FENCE_CLEAR.stand out from it on the street's side, which is the side away from the middle of the place's railings (a park
// is fenced round its edge); one within FENCE_CLEAR.gate of the line between a gate's posts is left out. The same for a cabinet, a
// parking meter, a hydrant and a drinking post (a grey cabinet stood astride the bars on Nørre Farimagsgade). -> {items, moved, dropped}
export const FENCE_CLEAR={row:.35,stand:.55,gate:1.6},FENCE_KINDS=/^(bench|bin|bike-rack|junction-box|parking-meter|hydrant|drinking-post)$/; // what has a body: a lamp's or a sign's post may stand at the bars
const toSegment=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz||1,k=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l2)),px=a[0]+dx*k,pz=a[1]+dz*k;return {d:Math.hypot(px-x,pz-z),x:px,z:pz};};
export function clearOfFences(items,file,C=FENCE_CLEAR){
 const mid=new Map();for(const r of file?.rows||[]){const m=mid.get(r.place)||[0,0,0];for(const p of r.pts){m[0]+=p[0];m[1]+=p[1];m[2]++;}mid.set(r.place,m);}
 let moved=0,dropped=0;const out=[];
 for(const it of items||[]){
  if(!FENCE_KINDS.test(it.k)){out.push(it);continue;}
  if((file?.gates||[]).some(g=>g.posts?.length===2&&toSegment(it.x,it.z,g.posts[0],g.posts[1]).d<C.gate)){dropped++;continue;}
  let best=null;for(const r of file?.rows||[])for(let i=0;i+1<r.pts.length;i++){const n=toSegment(it.x,it.z,r.pts[i],r.pts[i+1]);if(n.d<C.row&&(!best||n.d<best.d))best={...n,a:r.pts[i],b:r.pts[i+1],place:r.place};}
  if(best){const m=mid.get(best.place),dx=best.b[0]-best.a[0],dz=best.b[1]-best.a[1],l=Math.hypot(dx,dz)||1;let nx=-dz/l,nz=dx/l;if((best.x-m[0]/m[2])*nx+(best.z-m[1]/m[2])*nz<0){nx=-nx;nz=-nz;}
   it.x=+(best.x+nx*C.stand).toFixed(2);it.z=+(best.z+nz*C.stand).toFixed(2);moved++;}
  out.push(it);}
 return {items:out,moved,dropped};
}
export function createFences(file,groundAt){
 const group=new THREE.Group();group.name='Fences';const lists=new Map(),get=k=>lists.get(k)||lists.set(k,[]).get(k),obstacles=[],count={bars:0,posts:0,pillars:0,leaves:0},K=FENCE_LOOK,g=(x,z)=>groundAt(x,z)||0;
 const quad=(k,a,b,c,d)=>get(k).push(...a,...b,...c,...a,...c,...d);
 // a box between two points of the line: w across, from y0 to y1 over the ground at each end
 const beam=(k,[ax,az],[bx,bz],w,y0,y1,ga=g(ax,az),gb=g(bx,bz))=>{const l=Math.hypot(bx-ax,bz-az)||1,nx=-(bz-az)/l*w/2,nz=(bx-ax)/l*w/2,
   A0=[ax+nx,ga+y0,az+nz],A1=[ax-nx,ga+y0,az-nz],B0=[bx+nx,gb+y0,bz+nz],B1=[bx-nx,gb+y0,bz-nz],C0=[ax+nx,ga+y1,az+nz],C1=[ax-nx,ga+y1,az-nz],D0=[bx+nx,gb+y1,bz+nz],D1=[bx-nx,gb+y1,bz-nz];
  quad(k,A0,B0,D0,C0);quad(k,B1,A1,C1,D1);quad(k,C0,D0,D1,C1);quad(k,A1,B1,B0,A0);quad(k,A1,A0,C0,C1);quad(k,B0,B1,D1,D0);};
 // an upright block on the ground at a point, w square, turned along (ux,uz)
 const block=(k,[x,z],ux,uz,w,y0,y1,gy=g(x,z))=>beam(k,[x-ux*w/2,z-uz*w/2],[x+ux*w/2,z+uz*w/2],w,y0,y1,gy,gy);
 const solid=(kind,ring,height)=>{const xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);obstacles.push({id:`fence-${obstacles.length}`,kind,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height});};
 const strip=([ax,az],[bx,bz],w)=>{const l=Math.hypot(bx-ax,bz-az)||1,nx=-(bz-az)/l*w/2,nz=(bx-ax)/l*w/2;return [[ax+nx,az+nz],[bx+nx,bz+nz],[bx-nx,bz-nz],[ax-nx,az-nz]];};
 for(const row of file?.rows||[]){const L=K[row.kind];if(!L||!(row.pts?.length>1))continue;
  for(let i=0;i+1<row.pts.length;i++){const a=row.pts[i],b=row.pts[i+1],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.05)continue;const ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len,at=t=>[a[0]+ux*t,a[1]+uz*t];
   solid('fence',strip(a,b,L.wide),L.h);
   if(row.kind==='hedge'){beam('hedge:'+L.colour,a,b,L.wide,-.1,L.h-.02);const ga=g(...a),gb=g(...b),[p0,p1,p2,p3]=strip(a,b,L.wide);quad('hedge:'+L.top,[p0[0],ga+L.h,p0[1]],[p1[0],gb+L.h,p1[1]],[p2[0],gb+L.h,p2[1]],[p3[0],ga+L.h,p3[1]]);continue;}
   // posts at both ends and every L.post or so between; two rails from post to post; bars between the rails
   const T=K.thick,k='iron:'+L.colour,n=Math.max(1,Math.round(len/L.post));
   for(let j=0;j<=n;j++){if(j===0&&i>0)continue;block(k,at(len*j/n),ux,uz,T.post,-.05,L.h+.12);count.posts++;}
   for(let j=0;j<n;j++){const p=at(len*j/n),q=at(len*(j+1)/n),gp=g(...p),gq=g(...q),span=len/n;
    for(const y of [.16,L.h-.14])beam(k,p,q,T.rail,y,y+.05,gp,gq);
    const m=Math.max(1,Math.round(span/L.bar));for(let b2=1;b2<m;b2++){const f=b2/m,c=at(len*j/n+span*f),gy=gp+(gq-gp)*f,h=T.bar/2;
     quad(k,[c[0]-ux*h,gy+.08,c[1]-uz*h],[c[0]+ux*h,gy+.08,c[1]+uz*h],[c[0]+ux*h,gy+L.h,c[1]+uz*h],[c[0]-ux*h,gy+L.h,c[1]-uz*h]);count.bars++;}}}}
 // a gate's leaf from its hinge to its free edge: a frame of two stiles and three rails, bars in it
 const leaf=(k,p,q,h)=>{const T=K.thick,len=Math.hypot(q[0]-p[0],q[1]-p[1])||1,ux=(q[0]-p[0])/len,uz=(q[1]-p[1])/len,gp=g(...p),gq=g(...q);
  block(k,p,ux,uz,T.post*.8,.06,h+.05,gp);block(k,q,ux,uz,T.post*.8,.06,h+.05,gq);for(const y of [.1,h*.42,h-.1])beam(k,p,q,T.rail,y,y+.05,gp,gq);
  const m=Math.max(2,Math.round(len/K.leaf.bar));for(let i=1;i<m;i++){const f=i/m,c=[p[0]+ux*len*f,p[1]+uz*len*f],gy=gp+(gq-gp)*f,w=T.bar/2;quad(k,[c[0]-ux*w,gy+.1,c[1]-uz*w],[c[0]+ux*w,gy+.1,c[1]+uz*w],[c[0]+ux*w,gy+h,c[1]+uz*w],[c[0]-ux*w,gy+h,c[1]-uz*w]);count.bars++;}count.leaves++;};
 // the leaf hinged at `hinge`, shut along (sx,sz), `len` long, swung in toward (nx,nz)
 const swung=(hinge,sx,sz,nx,nz,len,h)=>{const o=K.leaf.open*Math.PI/180,dx=sx*Math.cos(o)+nx*Math.sin(o),dz=sz*Math.cos(o)+nz*Math.sin(o);leaf('iron:'+K.leaf.colour,hinge,[hinge[0]+dx*len,hinge[1]+dz*len],h);};
 for(const gate of file?.gates||[]){const [a,b]=gate.posts||[];if(!a||!b||gate.kind==='gap')continue;const len=Math.hypot(b[0]-a[0],b[1]-a[1])||1,ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len,[nx,nz]=gate.in||[0,0],inKnown=Math.hypot(nx,nz)>.5;
  if(inKnown){const P=gate.kind==='pillars'?K.pillars:K.piers,w=P.w/2,half=(len-P.w)/2-.04,h=gate.kind==='pillars'?K.leaf.h:K.leaf.low; // the two leaves, each from its own pillar
   if(half>.3){swung([a[0]+ux*w,a[1]+uz*w],ux,uz,nx,nz,half,h);swung([b[0]-ux*w,b[1]-uz*w],-ux,-uz,nx,nz,half,h);}
   if(gate.kind==='pillars'){const [pa,pb]=gate.piers||[],pw=P.pier.w/2; // the wickets: hinged on the piers
    for(const [pier,post,d] of [[pa,a,1],[pb,b,-1]]){if(!pier)continue;const gap=Math.hypot(post[0]-pier[0],post[1]-pier[1])-w-pw-.06;if(gap>.4)swung([pier[0]+ux*d*pw,pier[1]+uz*d*pw],ux*d,uz*d,nx,nz,gap,K.leaf.wicket);}
    const B=K.board;for(const q of [a,b]){const f=[q[0]-nx*(P.w/2+.02),q[1]-nz*(P.w/2+.02)],gy=g(...q); // a board on each pillar's street face
     const pl=(k,hw,y0,y1,out)=>{const c=[f[0]-nx*out,f[1]-nz*out];quad(k,[c[0]-ux*hw,gy+y0,c[1]-uz*hw],[c[0]+ux*hw,gy+y0,c[1]+uz*hw],[c[0]+ux*hw,gy+y1,c[1]+uz*hw],[c[0]-ux*hw,gy+y1,c[1]-uz*hw]);};
     pl('stone:'+B.edge,B.w/2+.03,B.y[0]-.03,B.y[1]+.03,0);pl('stone:'+B.colour,B.w/2,B.y[0],B.y[1],.012);}}}
  if(gate.kind==='pillars'){const P=K.pillars;
   for(const p of [a,b]){block('stone:'+P.stone,p,ux,uz,P.w,-.1,P.h);block('stone:'+P.stone,p,ux,uz,P.w+.2,P.h,P.h+P.cap); // the pillar and its cap
    block('stone:'+P.urn,p,ux,uz,.26,P.h+P.cap,P.h+P.cap+.16);block('stone:'+P.urn,p,ux,uz,.5,P.h+P.cap+.16,P.h+P.cap+.5);block('stone:'+P.urn,p,ux,uz,.3,P.h+P.cap+.5,P.h+P.cap+.62); // the urn: a foot, a bowl, a lid
    solid('gate',strip([p[0]-ux*P.w/2,p[1]-uz*P.w/2],[p[0]+ux*P.w/2,p[1]+uz*P.w/2],P.w),P.h);count.pillars++;}
   for(const p of gate.piers||[]){block('stone:'+P.stone,p,ux,uz,P.pier.w,-.1,P.pier.h);block('stone:'+P.stone,p,ux,uz,P.pier.w+.14,P.pier.h,P.pier.h+.1);solid('gate',strip([p[0]-ux*P.pier.w/2,p[1]-uz*P.pier.w/2],[p[0]+ux*P.pier.w/2,p[1]+uz*P.pier.w/2],P.pier.w),P.pier.h);count.pillars++;}}
  else if(gate.kind==='piers'){const P={...K.piers,...(/^#[0-9a-f]{6}$/i.test(gate.stone||'')?{stone:gate.stone}:{}),...(gate.high>0?{h:gate.high}:{})}; /* a gate seen with piers of its own stone and height (fences.json stone, high) */for(const p of [a,b]){block('stone:'+P.stone,p,ux,uz,P.w,-.1,P.h);block('stone:'+P.stone,p,ux,uz,P.w+.12,P.h,P.h+P.cap);solid('gate',strip([p[0]-ux*P.w/2,p[1]-uz*P.w/2],[p[0]+ux*P.w/2,p[1]+uz*P.w/2],P.w),P.h);count.pillars++;}}}
 for(const [k,list] of lists){if(!list.length)continue;const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(list,3));geometry.computeVertexNormals();
  const colon=k.indexOf(':'),kind=k.slice(0,colon),m=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:k.slice(colon+1),roughness:kind==='iron'?.6:.9,side:THREE.DoubleSide}) /* no metalness: with it the grey bars came out near black under the sky */);
  m.name='Fence '+kind;m.castShadow=true;m.receiveShadow=true;group.add(m);}
 return {group,obstacles,count};
}
