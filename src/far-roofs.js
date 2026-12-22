// Roofs for the far city's stand-in houses (2026-12-22). A stand-in was its footprint pushed up to a flat lid, its
// courtyards covered; seen from above (the start screen) a city of lids reads as cardboard: Daniel, "starting still
// looks cheap, very cheap". Here the footprint is moved inward (a mitre at each corner)
// and lifted: the strip between the two rings is the roof's slopes, each lit by its own angle to the sun, and the inner
// ring its ridge. Where the inward ring does not come out sound (a notch shorter than the inset, a spike of a corner)
// the house keeps its flat lid.
const hypot=(x,z)=>Math.sqrt(x*x+z*z);
function cross(r,a,b,c,d){ // do sides a-b and c-d of ring r (x,z pairs) cross?
 const ax=r[a*2],az=r[a*2+1],bx=r[b*2],bz=r[b*2+1],cx=r[c*2],cz=r[c*2+1],dx=r[d*2],dz=r[d*2+1];
 const o=(px,pz,qx,qz,sx,sz)=>(qx-px)*(sz-pz)-(qz-pz)*(sx-px),o1=o(ax,az,bx,bz,cx,cz),o2=o(ax,az,bx,bz,dx,dz),o3=o(cx,cz,dx,dz,ax,az),o4=o(cx,cz,dx,dz,bx,bz);
 return o1*o2<0&&o3*o4<0;
}
// The ring (x,z pairs, m corners, orientation sign s) moved inward by d, or null where that leaves no sound ring.
export function insetRing(flat,m,s,d){
 if(m<3||m>64)return null;const out=new Array(m*2);
 for(let i=0;i<m;i++){const h=(i+m-1)%m,j=(i+1)%m;
  let ax=flat[i*2]-flat[h*2],az=flat[i*2+1]-flat[h*2+1],bx=flat[j*2]-flat[i*2],bz=flat[j*2+1]-flat[i*2+1];
  const la=hypot(ax,az),lb=hypot(bx,bz);if(la<1e-4||lb<1e-4)return null;ax/=la;az/=la;bx/=lb;bz/=lb;
  const n1x=-s*az,n1z=s*ax,n2x=-s*bz,n2z=s*bx,k=1+n1x*n2x+n1z*n2z;if(k<.35)return null; // a spike of a corner: its mitre would run metres long
  out[i*2]=flat[i*2]+(n1x+n2x)/k*d;out[i*2+1]=flat[i*2+1]+(n1z+n2z)/k*d;}
 for(let i=0;i<m;i++){const j=(i+1)%m;if((out[j*2]-out[i*2])*(flat[j*2]-flat[i*2])+(out[j*2+1]-out[i*2+1])*(flat[j*2+1]-flat[i*2+1])<=1e-6)return null;} // every side still runs the way it did
 for(let i=0;i<m;i++)for(let k=i+2;k<m;k++){if(i===0&&k===m-1)continue;if(cross(out,i,(i+1)%m,k,(k+1)%m))return null;} // and none crosses another
 return out;
}
// How far in the roof's ridge ring lies and how high it rises, for a footprint of this area and outline length under a
// house h tall: 92% of the way to the middle of a house as deep as the footprint's own narrow side (the 12 m deep houses
// round a Copenhagen block get a ridge a metre wide; a department store a mansard round a flat top), at about 32 degrees,
// never more than 40% of the house. The narrow side: that of the rectangle with the same area and outline length (for
// a house round a yard the outline counts the yard's walls, and the answer is the depth of the house).
export function roofShape(area,perimeter,h){
 const half=perimeter/2,deep=(half-Math.sqrt(Math.max(0,half*half-4*area)))/2,inset=Math.max(.8,Math.min(7,deep*.46));
 return {inset,rise:Math.max(.8,Math.min(inset*.62,h*.4))};
}
const inside=(x,z,r,m)=>{let on=false;for(let i=0,j=m-1;i<m;j=i++){const xi=r[i*2],zi=r[i*2+1],xj=r[j*2],zj=r[j*2+1];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)on=!on;}return on;};
// The ridge rings for a footprint: its outline moved inward and each courtyard's ring moved outward, into the house, so a
// house round a yard gets slopes to the street and to the yard. parts: [{flat, m, s, hole}], the outline first. Tries
// the full inset, then a half and a quarter of it: {rings, inset, rise}, or null (a flat lid).
export function roofFor(parts,area,perimeter,h){
 if(area<18||h<4.5)return null; // sheds and kiosks keep a lid
 const shape=roofShape(area,perimeter,h);
 for(const f of [1,.5,.25]){
  const d=shape.inset*f,rings=[];let ok=true;
  for(const p of parts){const r=insetRing(p.flat,p.m,p.s,p.hole?-d:d);if(!r){ok=false;break;}rings.push(r);}
  // the yards' rings must lie inside the outline's ring, clear of each other, or the lid between them folds over
  for(let q=1;ok&&q<rings.length;q++){const r=rings[q],m=parts[q].m;
   for(let i=0;ok&&i<m;i++){if(!inside(r[i*2],r[i*2+1],rings[0],parts[0].m))ok=false;for(let o=1;ok&&o<rings.length;o++)if(o!==q&&inside(r[i*2],r[i*2+1],rings[o],parts[o].m))ok=false;}
   for(let i=0;ok&&i<parts[0].m;i++)if(inside(rings[0][i*2],rings[0][i*2+1],r,m))ok=false;}
  if(ok)return {rings,inset:d,rise:Math.max(.6,shape.rise*f)};
 }
 return null;
}
// A footprint with the corners that stand less than `tol` off the line of their neighbours left out (Douglas-Peucker on
// the closed ring, begun at its two farthest-apart corners): the small steps of a bay or a chimney breast are what the
// inward ring trips over, and no stand-in shows them.
export function simplerRing(flat,m,tol=.6){
 if(m<=4)return {flat,m};
 let a=0,b=1,best=-1;for(let i=1;i<m;i++){const d=(flat[i*2]-flat[0])**2+(flat[i*2+1]-flat[1])**2;if(d>best){best=d;b=i;}}
 const keep=new Uint8Array(m);keep[a]=keep[b]=1;
 const run=(i,j)=>{ // corners strictly between i and j (going round, modulo m)
  const n=(j-i+m)%m;if(n<2)return;const ax=flat[i*2],az=flat[i*2+1],bx=flat[j*2],bz=flat[j*2+1],dx=bx-ax,dz=bz-az,l=hypot(dx,dz)||1;let far=-1,at=-1;
  for(let k=1;k<n;k++){const p=(i+k)%m,e=Math.abs((flat[p*2]-ax)*dz-(flat[p*2+1]-az)*dx)/l;if(e>far){far=e;at=p;}}
  if(far>tol){keep[at]=1;run(i,at);run(at,j);}};
 run(a,b);run(b,a);
 const out=[];for(let i=0;i<m;i++)if(keep[i])out.push(flat[i*2],flat[i*2+1]);
 return out.length>=6?{flat:out,m:out.length/2}:{flat,m};
}
