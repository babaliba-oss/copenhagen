// A covered walk under a building's front (an arcade): the city's 3D model has the wall standing to the ground, so its
// ground storey is cut out along that front and a ceiling, a wall set back and two ends are put in (Frederiksborggade
// 15 at Nørreport; Daniel, 25 Dec 2026: "there's a passageway at the edge of a building and a store there").
// Done where the houses are built (building-worker.js), on the part's own triangles: stride 5 (x, y, z, u, v).
//
// arcade: {a:[x,z], b:[x,z], out:[x,z] (the way the front looks), depth, h, top (the ceiling, absolute), ends:[at a, at b]
// (an open end: how far back from the front the house's side wall is cut out there, metres; none or 0: the end is a wall),
// door (true: only the hole in the front, no ceiling, no wall set back, no ends),
// box (true: a shop's room, main-parts.js shopRoomCut: everything of the part inside the box from `fore` in front of the
// line to `depth` behind it, under `top`, goes; nothing is put in)}.
// -> {array, start, count} for the part alone.
export const ARCADE={reach:.8,turn:.94};
const sub=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]],normal=t=>{const e=sub(t[1],t[0]),f=sub(t[2],t[0]);return [e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];};
// the part of a convex polygon where f >= 0 (vertices interpolated in all five numbers)
export function clip(poly,f){const out=[];for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],a=f(p),b=f(q);if(a>=0)out.push(p);if(a>=0!==b>=0){const t=a/(a-b);out.push(p.map((v,k)=>v+(q[k]-v)*t));}}return out.length>=3?out:[];}
export function cutArcades(array,part,arcades){
 let tris=[];for(let i=part.start;i+2<part.start+part.count;i+=3)tris.push([0,1,2].map(k=>Array.from(array.subarray((i+k)*5,(i+k)*5+5))));
 let cuts=0;
 for(const a of arcades||[]){const [ax,az]=a.a,[bx,bz]=a.b,len=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/len,uz=(bz-az)/len,[ox,oz]=a.out,d=a.depth;
  const S=v=>(v[0]-ax)*ux+(v[2]-az)*uz,O=v=>(v[0]-ax)*ox+(v[2]-az)*oz,front=[],rest=[];let base=Infinity,turn=0;
  // A shop's room (Amagertorv's black house, 29 Dec 2026: two parts' walls stand a hand apart there and the second one
  // stood inside the room, in front of its wall): every triangle is cut to what lies outside the room's box. The shop
  // front outside and the room inside are drawn by copenhagen/shops.js.
  if(a.box){const fore=a.fore??0,F=[v=>S(v),v=>len-S(v),v=>fore-O(v),v=>O(v)+d,v=>a.top-v[1]],out=[];let gone=0;
   for(const t of tris){if(F.some(f=>t.every(v=>f(v)<=0))){out.push(t);continue;}
    let inside=[t];for(const f of F){const next=[];for(const p of inside){const keep=clip(p,v=>-f(v));for(let k=1;k+1<keep.length;k++)out.push([keep[0],keep[k],keep[k+1]]);const r=clip(p,f);if(r.length)next.push(r);}inside=next;if(!inside.length)break;}
    if(inside.length)gone++;}
   if(gone){tris=out;cuts++;}continue;}
  for(const t of tris){const n=normal(t),l=Math.hypot(...n);const dot=l?(n[0]*ox+n[2]*oz)/l:0,s=t.map(S);
   if(l&&Math.abs(n[1])/l<.2&&Math.abs(dot)>ARCADE.turn&&t.every(v=>Math.abs(O(v))<ARCADE.reach)&&Math.max(...s)>0&&Math.min(...s)<len){front.push(t);turn+=dot*l;base=Math.min(base,...t.map(v=>v[1]));}else rest.push(t);}
  const y0=base,y1=a.top??base+a.h; // top: the ceiling's height as the data step has it from the ground (the model's wall can stand a metre into the ground: 2.4 m against 3.5 m at Frederiksborggade 15)
  if(!front.length||y1>=Math.max(...front.flat().map(v=>v[1]))-.5||y1<=base+1){continue;} // no wall of the model along this front, or none higher than the walk: left as it is
  // An open end ("the back of the passageway is empty in real life, so you could walk out", Daniel, 25 Dec 2026): the
  // house's own wall across the walk there is cut out under the ceiling, as far back as the end is open.
  const ends=a.ends||[0,0],out=[];
  for(const t of rest){const n=normal(t),l=Math.hypot(...n),s=t.map(S),e=ends[0]>0&&s.every(v=>Math.abs(v)<ARCADE.reach)?0:ends[1]>0&&s.every(v=>Math.abs(v-len)<ARCADE.reach)?1:-1;
   if(e<0||!l||Math.abs(n[1])/l>=.2||Math.abs(n[0]*ux+n[2]*uz)/l<=ARCADE.turn||Math.max(...t.map(O))<=-ends[e]||Math.min(...t.map(O))>=ARCADE.reach||Math.min(...t.map(v=>v[1]))>=y1){out.push(t);continue;}
   for(const poly of [clip(t,v=>v[1]-y1),clip(clip(t,v=>y1-v[1]),v=>-ends[e]-O(v))])for(let k=1;k+1<poly.length;k++)out.push([poly[0],poly[k],poly[k+1]]);}
  for(const t of front)for(const poly of [clip(t,v=>v[1]-y1),clip(clip(t,v=>y1-v[1]),v=>-S(v)),clip(clip(t,v=>y1-v[1]),v=>S(v)-len)])for(let k=1;k+1<poly.length;k++)out.push([poly[0],poly[k],poly[k+1]]);
  const sg=turn>0?1:-1,P=(s,o,y)=>[ax+ux*s+ox*o,y,az+uz*s+oz*o,0,0],quad=(p,q,r,w,N)=>{for(const t of [[p,q,r],[p,r,w]]){const n=normal(t);out.push((n[0]*N[0]+n[1]*N[1]+n[2]*N[2])*sg>0?t:[t[0],t[2],t[1]]);}};
  if(!a.door){ // a doorway (the Round Tower's, main-parts.js doorCuts) is a hole and no more: what stands behind it is drawn by its own place
  quad(P(0,0,y1),P(len,0,y1),P(len,-d,y1),P(0,-d,y1),[0,-1,0]); // the ceiling
  quad(P(0,-d,y0),P(len,-d,y0),P(len,-d,y1),P(0,-d,y1),[ox,0,oz]); // the wall set back
  for(const [e,s,N] of [[0,0,[ux,0,uz]],[1,len,[-ux,0,-uz]]]){const w=ends[e]||0;if(w<d-.05)quad(P(s,-w,y0),P(s,-d,y0),P(s,-d,y1),P(s,-w,y1),N);} // the two ends: a wall, or what is left of one behind an open end
  }
  tris=out;cuts++;}
 if(!cuts)return {array,start:part.start,count:part.count,cuts:0};
 const res=new Float32Array(tris.length*15);tris.forEach((t,i)=>t.forEach((v,k)=>res.set(v,i*15+k*5)));return {array:res,start:0,count:tris.length*3,cuts};
}
// The mapped outline of the house, with the walk notched out of it: feet and walkers pass under the building there.
// ring: [[x,z]...] (closed or open). -> the new ring, or null where the arcade lies on none of its edges.
export function notchRing(ring,a,{snap=1.5}={}){const closed=ring.length>1&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1],o=closed?ring.slice(0,-1):ring.slice(),n=o.length,[ox,oz]=a.out;
 const off=(p,q,r)=>{const dx=q[0]-p[0],dz=q[1]-p[1],L=Math.hypot(dx,dz)||1;return {d:Math.abs((r[0]-p[0])*dz-(r[1]-p[1])*dx)/L,t:((r[0]-p[0])*dx+(r[1]-p[1])*dz)/L,L};};
 for(let i=0;i<n;i++){const p=o[i],q=o[(i+1)%n],A=off(p,q,a.a),B=off(p,q,a.b);if(A.d>snap||B.d>snap||Math.min(A.t,B.t)<-snap||Math.max(A.t,B.t)>A.L+snap)continue;
  const [first,second]=A.t<=B.t?[a.a,a.b]:[a.b,a.a],inn=q2=>[+(q2[0]-ox*a.depth).toFixed(2),+(q2[1]-oz*a.depth).toFixed(2)],out=[...o.slice(0,i+1),first,inn(first),inn(second),second,...o.slice(i+1)];
  return closed?[...out,out[0]]:out;}
 return null;}
