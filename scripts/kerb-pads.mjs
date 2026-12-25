#!/usr/bin/env node
// Asphalt left behind a kerb row becomes paving.
// A kerb row (city.pack kerbs) parts some carriageway from every lane: corner pads ringed by a kerb and filled with
// asphalt in the stone-paved streets (9 m2 at 540,-439), wedges of asphalt on the pavement side of a kerb (834,-595),
// and bands of 0.3 to 0.7 m where the carriageway's own triangles run on past the row (-1065,-1641: dark behind the
// kerb stones round a paved square). On a 0.25 m raster of what lies on top, the carriageway is filled from the lanes
// without crossing a kerb row and only through openings of three cells (0.75 m): a car does not get into a sliver, so a
// sliver is not driven road because the row ends and leaves its end open. What the fill does not reach, touching a kerb
// row and within NEAR m of the driven road, is a piece when it holds MIN m2 of asphalt and is either a sliver (nowhere
// three cells wide, of any length, with paving along SIDE of its edge: kerb on both sides is the tip of a taper) or
// at most MAX m2 and wholly in sight (a larger one is a bay or a yard and stays). A piece takes the paving it lies
// against (its height and colour: slabs, a cycle track, gravel), and where kerb runs along most of its edge or no
// paving is near, the island's (7.09 cm: paved and lifted, surface-tiles.js liftIslands).
// Only asphalt changes (red under STONE): a strip of setts along the kerb belongs to a Copenhagen pavement, and a
// kerbed pad of setts is an island already.
// Whole triangles change: those that show in a piece and besides it only in other pieces and in crumbs under MIN m2.
// A triangle that also shows in driven road or under the kerb row is first parted (partAlong) along the kerb segments
// that touch its pieces, their neighbours in the row (round the corner a sliver ends at), and across at the end of a
// row that ends there; its parts take its place in the tile with its height and colour, so the ground looks the same
// until the parts behind the row are turned. A closed kerb row of up to RING_MAX m2 with such carriageway over RING_ROAD
// of its inside is a kerbed pad and gets an island of its own, cut to the row and added at the end of the tile.
// A rerun finds what is left (2026-12-25: 338 pieces, 289 m2, mostly where no kerb segment lies between the piece and
// the road its triangle runs into).
//
//   node scripts/kerb-pads.mjs copenhagen [--write] [--list]     (after kerb-fit.py and stone-strips.mjs)
import fs from 'node:fs';import zlib from 'node:zlib';
const lin=v=>((v/255+.055)/1.055)**2.4; // the tiles' colours are linear
export const TILE=300,CELL=.25,MARGIN=8,MIN=.3,MAX=12,NEAR=6,RING=3,RINGED=.7,RING_MAX=40,RING_ROAD=.6,REACH=.4,THIN=.02,CAP=1.5,SIDE=.3,STONE=.35,ISLAND=[.0709,lin(0xc8),lin(0xc4),lin(0xba)]; // an island's height and paving colour (kk-surfaces.py)
const isIsland=y=>Math.abs(y-.0709)<=5e-5,road=y=>y>=.0675&&y<=.0755&&!isIsland(y); // 6.795 to 7.2 cm: asphalt, setts, the strips out to the kerb
const closedRow=r=>r.length>3&&Math.hypot(r[0][0]-r[r.length-1][0],r[0][1]-r[r.length-1][1])<.05;
const within=(r,x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
// A simple polygon cut into triangles (ear clipping); null when it is not simple.
export function ears(ring){
 const p=ring.filter((q,i)=>!i||Math.hypot(q[0]-ring[i-1][0],q[1]-ring[i-1][1])>1e-4);if(p.length>2&&Math.hypot(p[0][0]-p[p.length-1][0],p[0][1]-p[p.length-1][1])<=1e-4)p.pop();if(p.length<3)return null;
 let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1];}if(Math.abs(s)<1e-6)return null;if(s<0)p.reverse();
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),same=(q,a)=>Math.hypot(q[0]-a[0],q[1]-a[1])<1e-6,inTri=(q,a,b,c)=>cross(a,b,q)>=-1e-9&&cross(b,c,q)>=-1e-9&&cross(c,a,q)>=-1e-9,out=[],v=p.slice(); // a corner lying on the cut counts as in the way (the inner corner of an L)
 while(v.length>3){let cut=-1;for(let i=0;i<v.length;i++){const a=v[(i+v.length-1)%v.length],b=v[i],c=v[(i+1)%v.length];if(cross(a,b,c)<=1e-9)continue;if(v.some(q=>q!==a&&q!==b&&q!==c&&!same(q,a)&&!same(q,b)&&!same(q,c)&&inTri(q,a,b,c)))continue;cut=i;out.push([a,b,c]);break;}
  if(cut<0){const flat=v.findIndex((b,i)=>Math.abs(cross(v[(i+v.length-1)%v.length],b,v[(i+1)%v.length]))<=1e-9);if(flat<0)return null;cut=flat;} /* a point on a straight run goes without a triangle */v.splice(cut,1);}
 if(cross(v[0],v[1],v[2])>1e-9)out.push([v[0],v[1],v[2]]);return out.length?out:null;
}
// A convex polygon parted along the line through a kerb segment, where the segment (REACH m longer at either end) crosses
// it: [one side, the other], or null when it does not cross or would only shave a sliver off.
export function partAlong(P,ax,az,bx,bz){
 const L=Math.hypot(bx-ax,bz-az);if(L<1e-6)return null;const ux=(bx-ax)/L,uz=(bz-az)/L,d=P.map(p=>ux*(p[1]-az)-uz*(p[0]-ax));
 if(d.every(v=>v>=-THIN)||d.every(v=>v<=THIN))return null;
 const one=[],two=[];let lo=Infinity,hi=-Infinity;
 for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],dp=d[i],dq=d[(i+1)%P.length],on=Math.abs(dp)<=THIN;
  if(on){one.push(p);two.push(p);const t=ux*(p[0]-ax)+uz*(p[1]-az);lo=Math.min(lo,t);hi=Math.max(hi,t);}else(dp>0?one:two).push(p);
  if(Math.abs(dp)>THIN&&Math.abs(dq)>THIN&&dp>0!==dq>0){const f=dp/(dp-dq),x=[p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f];one.push(x);two.push(x);const t=ux*(x[0]-ax)+uz*(x[1]-az);lo=Math.min(lo,t);hi=Math.max(hi,t);}}
 if(hi<-REACH||lo>L+REACH||one.length<3||two.length<3)return null; // the line crosses, the kerb itself does not
 const area=Q=>{let s=0;for(let i=0;i<Q.length;i++){const p=Q[i],q=Q[(i+1)%Q.length];s+=p[0]*q[1]-q[0]*p[1];}return Math.abs(s)/2;};
 return area(one)<.01||area(two)<.01?null:[one,two];
}
// Corners made by parting lie on edges that other triangles share. A triangle with such a corner inside one of its edges
// (within EPS m of it) is parted at it too, from the corner to its far corner: otherwise the seam between the two shows as
// a hairline of what lies below (a T-junction; seen along the road's middle line at -1065,-1641). pts: [x,z] as the tiles
// hold them. Returns the tile with those triangles parted, or null when none is.
export function mend(a,pts,EPS=2e-3){
 if(!pts.length)return null;const G=4,grid=new Map();let x1=Infinity,x2=-Infinity,z1=Infinity,z2=-Infinity;
 for(const p of pts){const k=Math.floor(p[0]/G)+','+Math.floor(p[1]/G);let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(p);if(p[0]<x1)x1=p[0];if(p[0]>x2)x2=p[0];if(p[1]<z1)z1=p[1];if(p[1]>z2)z2=p[1];}
 const inside=(v,p,q)=>{const dx=q[0]-p[0],dz=q[1]-p[1],L=Math.hypot(dx,dz);if(L<4*EPS)return false;const t=((v[0]-p[0])*dx+(v[1]-p[1])*dz)/L;return t>2*EPS&&t<L-2*EPS&&Math.abs((v[0]-p[0])*dz-(v[1]-p[1])*dx)/L<EPS;};
 let parts=null,more18=0;
 for(let i=0;i+17<a.length;i+=18){const A=[a[i],a[i+2]],B=[a[i+6],a[i+8]],C=[a[i+12],a[i+14]],bx1=Math.min(A[0],B[0],C[0])-EPS,bx2=Math.max(A[0],B[0],C[0])+EPS,bz1=Math.min(A[1],B[1],C[1])-EPS,bz2=Math.max(A[1],B[1],C[1])+EPS;
  if(bx1>x2||bx2<x1||bz1>z2||bz2<z1)continue;let tris=null;
  const take=v=>{if(v[0]<bx1||v[0]>bx2||v[1]<bz1||v[1]>bz2)return;const list=tris||[[A,B,C]];let next=null;
   for(let n=0;n<list.length;n++){const [P,Q,R]=list[n],two=inside(v,P,Q)?[[P,v,R],[v,Q,R]]:inside(v,Q,R)?[[Q,v,P],[v,R,P]]:inside(v,R,P)?[[R,v,Q],[v,P,Q]]:null;if(two){next??=list.slice(0,n);next.push(...two);}else if(next)next.push(list[n]);}
   if(next)tris=next;};
  const gx1=Math.floor(bx1/G),gx2=Math.floor(bx2/G),gz1=Math.floor(bz1/G),gz2=Math.floor(bz2/G);
  if((gx2-gx1+1)*(gz2-gz1+1)>pts.length)for(const v of pts)take(v);else for(let gx=gx1;gx<=gx2;gx++)for(let gz=gz1;gz<=gz2;gz++){const l=grid.get(gx+','+gz);if(l)for(const v of l)take(v);}
  if(!tris)continue;const out=[];for(const t of tris)for(const v of t)out.push(v[0],a[i+1],v[1],a[i+3],a[i+4],a[i+5]);(parts??=new Map()).set(i,out);more18+=out.length-18;}
 if(!parts)return null;const b=new Float32Array(a.length+more18);let w=0;for(let i=0;i+17<a.length;i+=18){const o=parts.get(i);if(o){b.set(o,w);w+=o.length;}else{b.set(a.subarray(i,i+18),w);w+=18;}}
 return b;
}
// load(key) -> Float32Array (18 floats a triangle: x,y,z,r,g,b three times) or null; kerbs: rows of [x,z]; lanes: [x,z] points
// along every lane. Returns the tiles that changed and what was found.
export function kerbPads(load,keys,kerbs,lanes){
 const fresh=[],N=Math.round((TILE+2*MARGIN)/CELL),changed=new Map(),get=k=>changed.get(k)||load(k),key=(x,z)=>Math.floor(x/TILE)+'_'+Math.floor(z/TILE);
 const laneIn=new Map(),kerbIn=new Map(),add=(m,k,v)=>{let l=m.get(k);if(!l)m.set(k,l=[]);l.push(v);};
 for(const p of lanes)add(laneIn,key(p[0],p[1]),p);
 kerbs.forEach((row,ri)=>{const open=!closedRow(row);for(let i=0;i+1<row.length;i++){const a=row[i],b=row[i+1],x1=Math.floor((Math.min(a[0],b[0])-MARGIN)/TILE),x2=Math.floor((Math.max(a[0],b[0])+MARGIN)/TILE),z1=Math.floor((Math.min(a[1],b[1])-MARGIN)/TILE),z2=Math.floor((Math.max(a[1],b[1])+MARGIN)/TILE);
  for(let kx=x1;kx<=x2;kx++)for(let kz=z1;kz<=z2;kz++)add(kerbIn,kx+'_'+kz,[a[0],a[1],b[0],b[1],open&&!i,open&&i===row.length-2,ri]);}}); // ..., the row begins here, the row ends here, which row
 const ringIn=new Map();for(const row of kerbs){if(!closedRow(row))continue;let x=0,z=0;for(const q of row){x+=q[0];z+=q[1];}add(ringIn,key(x/row.length,z/row.length),row);}
 const pieces=[],pads=[];let tris=0,area=0,added=0,cut=0,mended=0;
 for(const k0 of keys){const [kx,kz]=k0.split('_').map(Number),x0=kx*TILE-MARGIN,z0=kz*TILE-MARGIN;if(!kerbIn.has(k0))continue;fresh.length=0;
  const around=[];for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const k=(kx+dx)+'_'+(kz+dz),a=get(k);if(a)around.push([k,a]);}
  const top=new Float32Array(N*N).fill(-1),cls=new Uint8Array(N*N),tar=new Uint8Array(N*N),from=new Int8Array(N*N),at=new Int32Array(N*N); // cls: 1 carriageway, 2 island, 3 green, 4 paving; tar: carriageway of asphalt (red under STONE, as main-ground.js tells it from setts and stone flags)
  const cells=(a,i,fn)=>{const ax=a[i],az=a[i+2],bx=a[i+6],bz=a[i+8],cx=a[i+12],cz=a[i+14],d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-12)return;
   const x1=Math.max(0,Math.floor((Math.min(ax,bx,cx)-x0)/CELL)),x2=Math.min(N-1,Math.ceil((Math.max(ax,bx,cx)-x0)/CELL)),z1=Math.max(0,Math.floor((Math.min(az,bz,cz)-z0)/CELL)),z2=Math.min(N-1,Math.ceil((Math.max(az,bz,cz)-z0)/CELL));
   for(let gz=z1;gz<=z2;gz++)for(let gx=x1;gx<=x2;gx++){const px=x0+(gx+.5)*CELL,pz=z0+(gz+.5)*CELL,u=((bz-cz)*(px-cx)+(cx-bx)*(pz-cz))/d,v=((cz-az)*(px-cx)+(ax-cx)*(pz-cz))/d;if(u>=0&&v>=0&&u+v<=1)fn(gz*N+gx);}};
  around.forEach(([,a],t)=>{for(let i=0;i+17<a.length;i+=18){const y=a[i+1];if(y>.09)continue; /* paint lies on the road */const c=road(y)?1:isIsland(y)?2:y<.04?3:4,d=c===1&&a[i+3]<STONE?1:0;cells(a,i,q=>{if(y>top[q]){top[q]=y;cls[q]=c;tar[q]=d;from[q]=t;at[q]=i;}});}});
  const kerb=new Uint8Array(N*N),rows=kerbIn.get(k0),along=(r,fn)=>{const [ax,az,bx,bz]=rows[r],n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/(CELL*.5)));for(let i=0;i<=n;i++){const gx=Math.floor((ax+(bx-ax)*i/n-x0)/CELL),gz=Math.floor((az+(bz-az)*i/n-z0)/CELL);if(gx>=0&&gz>=0&&gx<N&&gz<N)fn(gx,gz);}};
  for(let r=0;r<rows.length;r++)along(r,(gx,gz)=>{kerb[gz*N+gx]=1;});
  // the carriageway the lanes reach without crossing a kerb row, through openings of three cells (0.75 m) and wider: a
  // sliver behind a row is not driven road because the row ends and leaves its end open (a car does not fit into it)
  const free=new Uint8Array(N*N),wide=new Uint8Array(N*N),seen=new Uint8Array(N*N),got=new Uint8Array(N*N),queue=new Int32Array(N*N);let qh=0,qt=0;
  for(let q=0;q<N*N;q++)free[q]=cls[q]===1&&!kerb[q]?1:0;
  for(let gz=1;gz<N-1;gz++)for(let gx=1;gx<N-1;gx++){const q=gz*N+gx;if(free[q]&&free[q-1]&&free[q+1]&&free[q-N]&&free[q+N]&&free[q-N-1]&&free[q-N+1]&&free[q+N-1]&&free[q+N+1])wide[q]=1;}
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const [x,z] of laneIn.get((kx+dx)+'_'+(kz+dz))||[]){const gx=Math.floor((x-x0)/CELL),gz=Math.floor((z-z0)/CELL);if(gx<1||gz<1||gx>=N-1||gz>=N-1)continue;const q=gz*N+gx;if(free[q])seen[q]=1;
   for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const p=q+j*N+i;if(wide[p]&&!got[p]){got[p]=1;queue[qt++]=p;}}}
  const step=[1,-1,N,-N],inside=(q,d)=>d===1?q%N<N-1:d===-1?q%N>0:d===N?q<N*(N-1):q>=N;
  while(qh<qt){const q=queue[qh++];for(const d of step){const p=q+d;if(got[p]||!wide[p])continue;got[p]=1;queue[qt++]=p;}} // wide cells are never on the raster's rim
  for(let i=0;i<qt;i++){const q=queue[i];for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)seen[q+j*N+k]=1;} // and the cell round each: all carriageway clear of a kerb, or it were not wide
  // what they do not reach, piece by piece
  const comp=new Int32Array(N*N),want=[null],soft=[false],beside=[null]; // soft: a piece, a piece of the next tile, or a crumb under MIN m2 at a kerb row: what a triangle of a piece may also show in
  for(let q0=0;q0<N*N;q0++){if(cls[q0]!==1||seen[q0]||kerb[q0]||comp[q0])continue;const id=want.length,list=[q0],direct=[];comp[q0]=id;let edge=false,fat=false,byKerb=0,open=0,dark=0,sx=0,sz=0;
   for(let h=0;h<list.length;h++){const q=list[h],gx=q%N,gz=(q-gx)/N;sx+=gx;sz+=gz;dark+=tar[q];if(wide[q])fat=true;if(gx<2||gz<2||gx>N-3||gz>N-3)edge=true;for(const d of step){if(!inside(q,d))continue;const p=q+d;if(kerb[p]){byKerb++;continue;}if(cls[p]!==1){open++;if(cls[p]===4)direct.push(p);continue;}if(comp[p]||seen[p])continue;comp[p]=id;list.push(p);}}
   const m2=list.length*CELL*CELL,cx=x0+(sx/list.length+.5)*CELL,cz=z0+(sz/list.length+.5)*CELL;
   if(!byKerb||(fat?edge||m2>MAX:open<SIDE*(byKerb+open))){want.push(null);soft.push(false);beside.push(null);continue;} // a sliver (nowhere three cells wide) of any length, with paving along it: kerb on both sides is the tip of a taper or a kerbed strip; the rest up to MAX m2 and wholly in sight
   if(dark*CELL*CELL<MIN){want.push(null);soft.push(true);beside.push(new Set());continue;} // a crumb, or setts: a strip of setts along the kerb belongs to a Copenhagen pavement and stays
   // beside the driven road, within NEAR m of it: asphalt in a yard or on a square with no lane is not this fault
   {let x1=N,x2=0,z1=N,z2=0;for(const q of list){const gx=q%N,gz=(q-gx)/N;if(gx<x1)x1=gx;if(gx>x2)x2=gx;if(gz<z1)z1=gz;if(gz>z2)z2=gz;}const W=Math.round(NEAR/CELL);let by=false;
    for(let gz=Math.max(0,z1-W);gz<=Math.min(N-1,z2+W)&&!by;gz++)for(let gx=Math.max(0,x1-W);gx<=Math.min(N-1,x2+W);gx++)if(seen[gz*N+gx]){by=true;break;}
    if(!by){want.push(null);soft.push(false);beside.push(null);continue;}}
   soft.push(true);beside.push(new Set());if(Math.floor(cx/TILE)!==kx||Math.floor(cz/TILE)!==kz){want.push(null);continue;} // each piece once, in the tile its middle lies in
   // what it becomes: kerb along RINGED and more of its edge, an island (a kerb ring with a gap in it, 987,-1498); else the
   // paving it lies against, the commonest; else the commonest within RING cells; with none, an island
   const votes=new Map(),vote=p=>{const a=around[from[p]][1],o=at[p],v=a[o+1]+'|'+a[o+3]+'|'+a[o+4]+'|'+a[o+5];votes.set(v,(votes.get(v)||0)+1);};
   if(byKerb<RINGED*(byKerb+open)){direct.forEach(vote);if(!votes.size)for(const q of list){const gx=q%N,gz=(q-gx)/N;for(let j=-RING;j<=RING;j++)for(let i=-RING;i<=RING;i++){const x=gx+i,z=gz+j;if(x<0||z<0||x>=N||z>=N)continue;const p=z*N+x;if(cls[p]===4)vote(p);}}}
   let as=ISLAND,best=0;for(const [v,n] of votes)if(n>best){best=n;as=v.split('|').map(Number);}
   want.push({as,m2,x:cx,z:cz,done:0,left:0});}
  // a closed kerb row with carriageway inside that no lane reaches: a kerbed pad. It gets an island of its own, cut to the row
  // (its asphalt is part of triangles that run on under the kerb into the road, so nothing whole can be turned)
  const more=new Map();
  for(const row of ringIn.get(k0)||[]){let x1=1e9,x2=-1e9,z1=1e9,z2=-1e9,m2=0;for(let i=0;i<row.length;i++){const a=row[i],b=row[(i+1)%row.length],o=row[0];m2+=(a[0]-o[0])*(b[1]-o[1])-(b[0]-o[0])*(a[1]-o[1]);x1=Math.min(x1,a[0]);x2=Math.max(x2,a[0]);z1=Math.min(z1,a[1]);z2=Math.max(z2,a[1]);}m2=Math.abs(m2)/2; // from its first corner, and round to it again: a row may end a few cm short of where it began
   if(m2<MIN||m2>RING_MAX)continue;let n=0,r=0,reached=0;const inside=[],tiles=new Map();
   for(let gz=Math.max(0,Math.floor((z1-z0)/CELL));gz<=Math.min(N-1,Math.ceil((z2-z0)/CELL));gz++)for(let gx=Math.max(0,Math.floor((x1-x0)/CELL));gx<=Math.min(N-1,Math.ceil((x2-x0)/CELL));gx++){const q=gz*N+gx;if(kerb[q]||!within(row,x0+(gx+.5)*CELL,z0+(gz+.5)*CELL))continue;n++;inside.push(q);if(cls[q]===1){if(seen[q])reached++;else if(tar[q]){r++;tiles.set(from[q],(tiles.get(from[q])||0)+1);}}}
   const pad={x:(x1+x2)/2,z:(z1+z2)/2,m2,cells:n,road:n?r/n:0,reached,done:false};pads.push(pad);
   if(n<4||reached||r/n<RING_ROAD)continue;const t=ears(row);if(!t)continue;
   for(const q of inside)if(comp[q]){want[comp[q]]=null;soft[comp[q]]=false;} // not also as a piece below
   let home=0,most=0;for(const [f,c] of tiles)if(c>most){most=c;home=f;} // into the tile whose carriageway lies there now
   const k=around[home][0];let l=more.get(k);if(!l)more.set(k,l=[]);for(const tri of t){for(const v of tri)l.push(v[0],ISLAND[0],v[1],ISLAND[1],ISLAND[2],ISLAND[3]);added++;}pad.done=true;}
  // A triangle that shows in a piece and also in carriageway that is none of it or under a kerb row (a row laid across
  // large carriageway triangles, a sliver that runs on past the row's end, a strip the row runs down the middle of) is
  // parted along the kerb segments beside the pieces and crumbs it shows in, and across at the end of a row that ends
  // there (CAP m either way); its parts take its place in the tile. Then the parts that lie in the piece are whole
  // triangles of it, and what lies on the road's side of the row stays road.
  if(want.some(Boolean)){for(let r=0;r<rows.length;r++)along(r,(gx,gz)=>{for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const x=gx+i,z=gz+j;if(x<0||z<0||x>=N||z>=N)continue;const b=beside[comp[z*N+x]];if(b)b.add(r);}}); // the kerb segments that touch each
  const ids=[];
  for(let pass=0,again=true;again&&pass<4;pass++){again=false;for(const entry of around){const a=entry[1];let parts=null,more18=0;
   for(let i=0;i+17<a.length;i+=18){if(!road(a[i+1])||a[i+3]>=STONE)continue;let piece=false,hard=false;ids.length=0;
    cells(a,i,q=>{if(kerb[q]){hard=true;return;}if(cls[q]!==1)return;const c=comp[q];if(!c||!soft[c]){hard=true;return;}if(want[c])piece=true;if(!ids.includes(c))ids.push(c);});
    if(!piece||!hard)continue;
    let polys=[[[a[i],a[i+2]],[a[i+6],a[i+8]],[a[i+12],a[i+14]]]],did=false;const lines=new Set(),part=(ax,az,bx,bz)=>{const next=[];for(const P of polys){const two=partAlong(P,ax,az,bx,bz);if(two){next.push(...two);did=true;}else next.push(P);}polys=next;};
    for(const c of ids)for(const r of beside[c]){lines.add(r);if(r&&rows[r-1][6]===rows[r][6])lines.add(r-1);if(r+1<rows.length&&rows[r+1][6]===rows[r][6])lines.add(r+1);} // and the row's next segment either way: round the corner the sliver ends at
    for(const r of lines){const [ax,az,bx,bz,begins,ends]=rows[r],L=Math.hypot(bx-ax,bz-az)||1,nx=-(bz-az)/L*CAP,nz=(bx-ax)/L*CAP;part(ax,az,bx,bz);if(begins)part(ax-nx,az-nz,ax+nx,az+nz);if(ends)part(bx-nx,bz-nz,bx+nx,bz+nz);}
    if(!did)continue;
    const out=[];for(const P of polys){for(let m=1;m+1<P.length;m++){const A=P[0],B=P[m],C=P[m+1];if(Math.abs((B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]))<2e-4)continue;for(const v of [A,B,C])out.push(v[0],a[i+1],v[1],a[i+3],a[i+4],a[i+5]);}
     for(const v of P){const x=Math.fround(v[0]),z=Math.fround(v[1]);if(!(x===a[i]&&z===a[i+2]||x===a[i+6]&&z===a[i+8]||x===a[i+12]&&z===a[i+14]))fresh.push([x,z]);}}
    (parts??=new Map()).set(i,out);more18+=out.length-18;cut++;}
   if(parts){const b=new Float32Array(a.length+more18);let w=0;for(let i=0;i+17<a.length;i+=18){const o=parts.get(i);if(o){b.set(o,w);w+=o.length;}else{b.set(a.subarray(i,i+18),w);w+=18;}}changed.set(entry[0],b);entry[1]=b;again=true;}}}}
  // whole triangles of those pieces: a triangle that shows in a piece, and besides it only in other pieces and crumbs,
  // takes what the piece it shows most in becomes
  if(want.some(Boolean)){const ids=[],cnt=[];for(const [k,a0] of around){let a=a0,out=changed.get(k)||null;
   for(let i=0;i+17<a.length;i+=18){if(!road(a[i+1])||a[i+3]>=STONE)continue;let ok=true,n=0;ids.length=0;cnt.length=0;
    const see=q=>{n++;if(kerb[q]||cls[q]!==1)return;const c=comp[q];if(!c||!soft[c]){ok=false;return;}if(!want[c])return;const j=ids.indexOf(c);if(j<0){ids.push(c);cnt.push(1);}else cnt[j]++;};
    cells(a,i,see);if(!n){const gx=Math.floor(((a[i]+a[i+6]+a[i+12])/3-x0)/CELL),gz=Math.floor(((a[i+2]+a[i+8]+a[i+14])/3-z0)/CELL);if(gx>=0&&gz>=0&&gx<N&&gz<N)see(gz*N+gx);}
    if(!ids.length)continue;let j=0;for(let m=1;m<ids.length;m++)if(cnt[m]>cnt[j])j=m;
    const w=want[ids[j]],m2=Math.abs((a[i+6]-a[i])*(a[i+14]-a[i+2])-(a[i+12]-a[i])*(a[i+8]-a[i+2]))/2;if(!ok){w.left+=m2;continue;}
    if(!out){out=new Float32Array(a);changed.set(k,out);a=out;}
    for(const o of [0,6,12]){out[i+o+1]=w.as[0];out[i+o+3]=w.as[1];out[i+o+4]=w.as[2];out[i+o+5]=w.as[3];}tris++;area+=m2;w.done+=m2;}}}
  for(const [k,l] of more){const a=get(k),out=new Float32Array(a.length+l.length);out.set(a);out.set(l,a.length);changed.set(k,out);}
  if(fresh.length)for(const [k] of around){const a=get(k),b=mend(a,fresh);if(b){mended+=(b.length-a.length)/18;changed.set(k,b);}} // the triangles that share an edge with a parted one
  for(const w of want)if(w)pieces.push(w);}
 return {changed,pieces,pads,tris,area,added,cut,mended};
}
if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].split('/').pop())){
 const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`,dir=`${root}/surfaces`,cache=new Map();
 const {expandCity}=await import('../src/city-pack.js'),{expandMobility}=await import('../src/mobility-pack.js'),{prepareGraph,routePoint}=await import('../src/mobility.js');
 const gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
 const load=k=>{if(!cache.has(k)){const f=`${dir}/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);if(cache.size>80)cache.delete(cache.keys().next().value);}return cache.get(k);};
 const {laidKerbs,chainRows,unpackRow}=await import('../src/kerb-join.js'),file=n=>fs.existsSync(`${root}/${n}`)?JSON.parse(fs.readFileSync(`${root}/${n}`,'utf8')):null /* the rows with a surveyed street's in place of the register's (the turn lane beside Nørre Voldgade's island is no paving behind a kerb). Not cut by kerb-level.json: that file says which stones are laid on the ground as it is, and cut rows had this step part the ground at every new end (331 triangles in 94 tiles) */,kerbs=chainRows(laidKerbs(expandCity(JSON.parse(gz(`${root}/city.pack`))).kerbs||[],{joins:file('kerb-joins.json'),survey:file('street-survey.json')}).map(unpackRow)); // the rows as the game lays them (kerb-joins.json), strung together: one line where the data stops and starts, and a ring closed by a piece holds an island too
 const lanes=[];for(const e of prepareGraph(expandMobility(JSON.parse(fs.readFileSync(`${root}/mobility.json`,'utf8'))).roads).edges){if(e.crossing)continue;for(const off of new Set([e.lane,...(e.laneOffsets||[])]))for(let s=0;s<=e.length;s+=.5){const p=routePoint(e,s,off);lanes.push([p.x,p.z]);}}
 const keys=fs.readdirSync(dir).filter(f=>f.endsWith('.bin.pack')).map(f=>f.replace('.bin.pack','')).sort(),r=kerbPads(load,keys,kerbs,lanes);
 const sum=f=>r.pieces.reduce((s,p)=>s+f(p),0),isl=r.pieces.filter(p=>p.as[0]===ISLAND[0]).length,whole=r.pieces.filter(p=>p.done>0&&!p.left).length,none=r.pieces.filter(p=>!p.done).length;
 const pd=r.pads.filter(p=>p.done);console.log(`${city}: ${pd.length} kerbed pads of asphalt (closed kerb rows), ${Math.round(pd.reduce((s,p)=>s+p.m2,0))} m2, ${WRITE?'given':'to get'} ${r.added} island triangles`);
 console.log(`${city}: ${r.pieces.length} pieces of carriageway behind a kerb row, ${Math.round(sum(p=>p.m2))} m2; ${r.tris} triangles, ${Math.round(r.area)} m2, in ${r.changed.size} tiles${WRITE?' turned to paving':' to turn'}, ${r.cut} parted and ${r.mended} more made beside them (${isl} pieces as islands, ${r.pieces.length-isl} as the paving beside them; ${whole} whole, ${none} not at all: their triangles reach into the driven road)`);
 if(process.argv.includes('--list'))console.log(r.pieces.sort((a,b)=>b.m2-a.m2).slice(0,40).map(p=>`${p.x.toFixed(0)},${p.z.toFixed(0)}: ${p.m2.toFixed(1)} m2, ${p.done.toFixed(1)} turned, ${p.left.toFixed(1)} left, as ${p.as[0]}`).join('\n'));
 if(WRITE)for(const [k,a] of r.changed)fs.writeFileSync(`${dir}/${k}.bin.pack`,zlib.gzipSync(Buffer.from(a.buffer,a.byteOffset,a.byteLength),{level:9}));
}
