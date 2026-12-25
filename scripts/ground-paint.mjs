// Paint a convex shape onto the ground tiles: the triangles it covers are parted along its edges, and the parts inside
// take a new height and colour (a class of ground: asphalt, paving, a cycle track). Used where the drawn ground has to
// agree with something laid over it afterwards: the kerb line where two rows were joined (scripts/kerb-sides.mjs).
// Triangles keep their winding; a part smaller than SLIVER m2 is not cut off (the whole triangle goes with its larger part).
export const SLIVER=4e-4;
const area2=p=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1];}return s;};
// A convex polygon parted by the line a->b: [left of it, right of it] (either may be empty).
export function partBy(P,ax,az,bx,bz){
 const side=p=>(bx-ax)*(p[1]-az)-(bz-az)*(p[0]-ax),L=[],R=[];
 for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],sp=side(p),sq=side(q);if(sp>=0)L.push(p);if(sp<=0)R.push(p);
  if(sp>0&&sq<0||sp<0&&sq>0){const t=sp/(sp-sq),m=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];L.push(m);R.push(m);}}
 return [L.length>2?L:[],R.length>2?R:[]];
}
// a: one tile's floats (18 a triangle: x,y,z,r,g,b three times); shape: a convex ring [[x,z],...];
// pick(a,i,part): null to leave triangle i alone, else [y,r,g,b] for the part of it inside the shape (part: that part's corners).
// -> {array, fresh:[[x,z],...] (new corners, for kerb-pads' mend), painted (triangles made or turned), m2}
export function paintConvex(a,shape,pick){
 const S=area2(shape)>0?shape:[...shape].reverse(),xs=S.map(p=>p[0]),zs=S.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
 let parts=null,more=0,painted=0,m2=0;const fresh=[];
 for(let i=0;i+17<a.length;i+=18){
  if(Math.max(a[i],a[i+6],a[i+12])<x0||Math.min(a[i],a[i+6],a[i+12])>x1||Math.max(a[i+2],a[i+8],a[i+14])<z0||Math.min(a[i+2],a[i+8],a[i+14])>z1)continue;
  const T=[[a[i],a[i+2]],[a[i+6],a[i+8]],[a[i+12],a[i+14]]],flip=area2(T)<0;let rem=flip?[T[0],T[2],T[1]]:T;const out=[];
  for(let k=0;k<S.length&&rem.length;k++){const p=S[k],q=S[(k+1)%S.length],[L,R]=partBy(rem,p[0],p[1],q[0],q[1]),aL=L.length?Math.abs(area2(L))/2:0,aR=R.length?Math.abs(area2(R))/2:0;
   if(aL<=SLIVER){rem=[];break;} // all of it lies outside this edge
   if(aR>SLIVER){out.push(R);rem=L;}} // a real cut; a sliver outside is not cut off
  if(!rem.length)continue;const to=pick(a,i,rem);if(!to)continue;const inside=Math.abs(area2(rem))/2;
  if(!out.length){(parts??=new Map()).set(i,{whole:to});painted++;m2+=inside;continue;} // wholly inside: turned as it is
  const tri=[],emit=(P,y,r,g,b)=>{const Q=flip?[...P].reverse():P;for(let m=1;m+1<Q.length;m++){const A=Q[0],B=Q[m],C=Q[m+1];if(Math.abs((B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]))/2<SLIVER/4)continue;for(const v of [A,B,C])tri.push(v[0],y,v[1],r,g,b);}};
  emit(rem,to[0],to[1],to[2],to[3]);const made=tri.length/18;for(const R of out)emit(R,a[i+1],a[i+3],a[i+4],a[i+5]);
  for(const P of [rem,...out])for(const v of P){const x=Math.fround(v[0]),z=Math.fround(v[1]);if(!(x===a[i]&&z===a[i+2]||x===a[i+6]&&z===a[i+8]||x===a[i+12]&&z===a[i+14]))fresh.push([x,z]);}
  (parts??=new Map()).set(i,{tri});more+=tri.length-18;painted+=made;m2+=inside;}
 if(!parts)return {array:a,fresh,painted:0,m2:0};
 const b=new Float32Array(a.length+more);let w=0;for(let i=0;i+17<a.length;i+=18){const o=parts.get(i);if(!o){b.set(a.subarray(i,i+18),w);w+=18;}else if(o.whole){b.set(a.subarray(i,i+18),w);for(const c of [0,6,12]){b[w+c+1]=o.whole[0];b[w+c+3]=o.whole[1];b[w+c+4]=o.whole[2];b[w+c+5]=o.whole[3];}w+=18;}else{b.set(o.tri,w);w+=o.tri.length;}}
 return {array:b,fresh,painted,m2};
}

// What shows at a point of the ground: the topmost triangle there, paint excepted. get: key => Float32Array|null (a tile,
// 300 m). The tiles are read once, through a 4 m grid, as they are when first asked for.
export const TILE=300,STONE=.35; // a carriageway redder than STONE is setts or stone flags (main-ground.js), not asphalt
// by height (kk-surfaces.py) and colour: 'road' (asphalt carriageway), 'stone' (setts, flags), 'track', 'paving', or null (lawn, island, gravel, paint)
export const kind=(y,r)=>y>=.0675&&y<=.0755&&!(y>.0705&&y<.0712)?(r<STONE&&y<.0715?'road':'stone'):y>=.0515&&y<=.0525?'track':y>=.044&&y<=.051||y>=.084&&y<=.086?'paving':null;
export function groundReader(get){
 // A tile's triangles reach out of it (99,193 of Copenhagen's 1,961,298 do, by up to 161 m: large pavements and squares
 // are few, long triangles), so a tile's grid holds every triangle of the tile and its eight neighbours that reaches into it.
 const G=4,N=Math.ceil(TILE/G)+2,SHIFT=67108864,grids=new Map(),key=(x,z)=>Math.floor(x/TILE)+'_'+Math.floor(z/TILE);
 const grid=k=>{if(grids.has(k))return grids.get(k);const [kx,kz]=k.split('_').map(Number),x0=kx*TILE-G,z0=kz*TILE-G,x1=x0+N*G,z1=z0+N*G,cells=new Map(),arrs=[];let any=false;
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const a=get((kx+dx)+'_'+(kz+dz));if(!a)continue;const t=arrs.push(a)-1;
   for(let i=0;i+17<a.length;i+=18){if(a[i+1]>.09)continue;const ax=Math.min(a[i],a[i+6],a[i+12]),bx=Math.max(a[i],a[i+6],a[i+12]),az=Math.min(a[i+2],a[i+8],a[i+14]),bz=Math.max(a[i+2],a[i+8],a[i+14]);if(bx<x0||ax>x1||bz<z0||az>z1)continue;any=true;
    const c0=Math.max(0,Math.floor((ax-x0)/G)),c1=Math.min(N-1,Math.floor((bx-x0)/G)),r0=Math.max(0,Math.floor((az-z0)/G)),r1=Math.min(N-1,Math.floor((bz-z0)/G));
    for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){const q=r*N+c;let l=cells.get(q);if(!l)cells.set(q,l=[]);l.push(t*SHIFT+i);}}}
  const g=any?{arrs,x0,z0,cells}:null;grids.set(k,g);return g;};
 // -> [kind, y, r, g, b] or null
 const at=(x,z)=>{const g=grid(key(x,z));if(!g)return null;const l=g.cells.get(Math.floor((z-g.z0)/G)*N+Math.floor((x-g.x0)/G));if(!l)return null;let best=null,by=-1;for(const code of l){const a=g.arrs[Math.floor(code/SHIFT)],i=code%SHIFT,y=a[i+1];if(y<=by)continue;const ax=a[i],az=a[i+2],bx=a[i+6],bz=a[i+8],cx=a[i+12],cz=a[i+14];
   const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-12)continue;const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d;if(u<0||v<0||u+v>1)continue;by=y;best=[kind(y,a[i+3]),y,a[i+3],a[i+4],a[i+5]];}return best;};
 return {at,key};
}
