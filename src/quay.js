import * as THREE from 'three';
import earcut from 'earcut';
import {SpatialIndex,WORLD_EXTENT,clipLinesFor,onClipLine,playableExtent,pointInPolygon,inWaterPolygons} from './geo.js';

// Helsinki's harbour water sits well below street level behind vertical
// granite quay walls (Kauppatori, Pohjoisranta, Eteläranta). The height is a
// photo estimate at the Kolera basin, not a survey.
export const WATER_LEVEL=-1.2;
export const QUAY_FOOT=-1.75;
export const COPING_TOP=.13;
const GROUND_Y=-.5;
const BRIDGE=/silta/i;
const LAND_PROBES=[.6,2];
const SHORE_STEP=6,BARE_GAP=12; // a shore stretch is judged every 6 m; a rock bank under 12 m long between two granite walls is wall too

// Fast "inside any water polygon" test: edges bucketed by 4 m z-rows, then an
// even-odd +x ray. The municipal sea polygon has thousands of vertices, so a
// plain point-in-polygon per quay segment would dominate loading.
export function waterLocator(water){
 // Any water polygon holds the point (overlapping polygons stay wet); the raster in geo.js answers most points at once.
 return (x,z)=>inWaterPolygons(water,x,z);
}

const openRing=ring=>{const r=ring.filter(p=>Number.isFinite(p?.[0])&&Number.isFinite(p?.[1]));if(r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1])r.pop();return r;};
const signedArea=r=>{let s=0;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];s+=a[0]*b[1]-b[0]*a[1];}return s/2;};
const onBoundary=(a,b,extent)=>onClipLine(a,b,clipLinesFor(extent));

// Unit normals of each segment pointing toward land (sign +1 = ring interior).
function ringNormals(r,interiorSign){
 const orient=Math.sign(signedArea(r))||1;
 return r.map((a,i)=>{const b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;return [-dz/l*orient*interiorSign,dx/l*orient*interiorSign];});
}
// Mitred offset direction at each vertex, so neighbouring wall panels share
// exactly the same corner points (no cracks, no overlapping coplanar faces).
function miters(normals){
 return normals.map((n2,i)=>{const n1=normals[(i-1+normals.length)%normals.length];let mx=n1[0]+n2[0],mz=n1[1]+n2[1];const l=Math.hypot(mx,mz);
  if(l<1e-6)return [n2[0],n2[1]];mx/=l;mz/=l;const s=1/Math.max(mx*n2[0]+mz*n2[1],.4);return [mx*s,mz*s];});
}
function subdivide(r,step){const out=[];for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/step));for(let k=0;k<n;k++)out.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}return out;}

// A coarse map of the water for quick "nowhere near water" answers: 8 m cells that hold water or a shore. Every road and
// pavement polygon in the city used to be walked edge by edge, with a water test every 1.8 m, to find the few that
// reach the water: 1.3 s of a start on a fast computer, and more on a phone, in one piece. near(x0,z0,x1,z1): whether a
// box, widened by a cell and 2 m, meets any such cell; false means no water within 2 m of anything in the box.
const GRIDS=new WeakMap();
export function waterGrid(water,cell=8){
 if(GRIDS.has(water))return GRIDS.get(water);
 let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;for(const w of water||[])for(const r of w.rings||[])for(const p of r){if(p[0]<x0)x0=p[0];if(p[0]>x1)x1=p[0];if(p[1]<z0)z0=p[1];if(p[1]>z1)z1=p[1];}
 let near=()=>false;
 if(x1>x0&&z1>z0){const nx=Math.floor((x1-x0)/cell)+1,nz=Math.floor((z1-z0)/cell)+1,g=new Uint8Array(nx*nz),xs=[];
  for(const w of water){const rings=(w.rings||[]).filter(r=>r.length>2);let a0=Infinity,a1=-Infinity;for(const r of rings)for(const p of r){if(p[1]<a0)a0=p[1];if(p[1]>a1)a1=p[1];}
   // inside: even-odd along the middle of each row of cells (island holes stay dry)
   for(let j=Math.max(0,Math.floor((a0-z0)/cell));j<=Math.min(nz-1,Math.floor((a1-z0)/cell));j++){const z=z0+(j+.5)*cell;xs.length=0;
    for(const r of rings)for(let i=0,k=r.length-1;i<r.length;k=i++){const a=r[i],b=r[k];if((a[1]>z)!==(b[1]>z))xs.push(a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]));}
    xs.sort((p,q)=>p-q);for(let i=0;i+1<xs.length;i+=2){const c1=Math.min(nx-1,Math.floor((xs[i+1]-x0)/cell));for(let c=Math.max(0,Math.floor((xs[i]-x0)/cell));c<=c1;c++)g[j*nx+c]=1;}}
   // and every cell a shore passes through
   for(const r of rings)for(let i=0,k=r.length-1;i<r.length;k=i++){const a=r[i],b=r[k],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(cell*.5)));for(let t=0;t<=n;t++)g[Math.min(nz-1,Math.floor((a[1]+(b[1]-a[1])*t/n-z0)/cell))*nx+Math.min(nx-1,Math.floor((a[0]+(b[0]-a[0])*t/n-x0)/cell))]=1;}}
  const pad=cell+2;near=(bx0,bz0,bx1,bz1)=>{const i0=Math.max(0,Math.floor((bx0-pad-x0)/cell)),i1=Math.min(nx-1,Math.floor((bx1+pad-x0)/cell)),j0=Math.max(0,Math.floor((bz0-pad-z0)/cell)),j1=Math.min(nz-1,Math.floor((bz1+pad-z0)/cell));
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)if(g[j*nx+i])return true;return false;};}
 if(water&&typeof water==='object')GRIDS.set(water,near);return near;
}
// Returns quay/shore segments of the water polygons that border land. Edges on
// the map boundary, edges shared with other water, and edges hidden under
// paved quays mapped over the water are skipped. Paved (non-bridge) surfaces
// that extend over the water get their own walls along their water edges.
// Under a bridge deck the shoreline gets a 'deck' wall: its top stays under the deck's paving. Draped on the
// ground like the others, a granite coping or rock edge lay 13 cm proud across the bridge's carriageway (Langebro's
// Islands Brygge end: a 36 m bar across both carriageways and the island between them).
// land.hardShores: where the street's own paving is drawn up to the water although no mapped pavement polygon comes
// within 2 m of it (the map's pavements stop 3 to 6 m short of most of Copenhagen's quays: both sides of Nyhavn, Gammel
// Strand, Christianshavns Kanal). Those banks are quays too. A Set of shoreKey()s written by scripts/quay-shores.mjs
// from the drawn ground, or a function (x, z, nx, nz) of a shore point and the way to land.
export const shoreKey=(x,z)=>Math.round(x*2)+','+Math.round(z*2);
export function extractQuayEdges(water,land={},{extent=WORLD_EXTENT}={}){
 const inWater=waterLocator(water),hs=land.hardShores,hardShore=typeof hs==='function'?hs:hs?.has?(x,z)=>hs.has(shoreKey(x,z)):null;
 const paved=[...(land.roads||[]),...(land.pavement||[])].filter(p=>p.rings?.[0]?.length>2&&!BRIDGE.test(`${p.kind||''} ${p.name||''}`));
 const decks=[...(land.roads||[]),...(land.pavement||[])].filter(p=>p.rings?.[0]?.length>2&&BRIDGE.test(`${p.kind||''} ${p.name||''}`)),deckIndex=new SpatialIndex(decks),bridgeIndex=deckIndex;
 // Shore segments passing under a deck are cut every 2 m, so the part under the deck changes kind where the deck ends.
 const nearDeck=(a,b)=>{const x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),z0=Math.min(a[1],b[1]),z1=Math.max(a[1],b[1]);for(const d of decks){const q=d.bbox;if(q[0]<=x1&&q[2]>=x0&&q[1]<=z1&&q[3]>=z0)return true;}return false;};
 // Every other stretch is cut every 6 m: a stretch is judged at its middle, and one straight 160 m side of Børsgraven
 // was all "under a paved quay" because a road polygon lies over the water's edge at its middle: no wall for the 17 m
 // by the bridge where that polygon does not reach (Daniel, 2026-12-23: "theres a problem with the water there").
 // The pieces of one kind are joined into panels again below.
 const refine=r=>{const out=[];for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];out.push(a);const m=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(decks.length&&nearDeck(a,b)?2:SHORE_STEP));for(let k=1;k<m;k++)out.push([a[0]+(b[0]-a[0])*k/m,a[1]+(b[1]-a[1])*k/m]);}return out;};
 const pavedIndex=new SpatialIndex(paved),buildIndex=new SpatialIndex((land.buildings||[]).filter(p=>p.rings?.[0]?.length>2)),parkIndex=new SpatialIndex((land.parks||[]).filter(p=>p.rings?.[0]?.length>2));
 const classify=(x,z,nx,nz)=>{
  let park=false;
  for(const d of LAND_PROBES){const px=x+nx*d,pz=z+nz*d;if(pavedIndex.at(px,pz)||buildIndex.at(px,pz))return 'quay';if(parkIndex.at(px,pz))park=true;}
  return park?'park':hardShore?.(x,z,nx,nz)?'quay':'bare';
 };
 const edges=[];
 // Panel may span points that deviate at most 6 cm (granite) / 20 cm (rock)
 // from its chord, and at most 40 m.
 const straight=(run,b)=>{const dx=b[0]-run.a[0],dz=b[1]-run.a[1],l=Math.hypot(dx,dz),tol=run.kind==='quay'?.06:.2;if(l>40||l<1e-6)return false;
  for(const p of [...run.inner,run.b]){const t=((p[0]-run.a[0])*dx+(p[1]-run.a[1])*dz)/(l*l);if(t<=0||t>=1||Math.abs((p[0]-run.a[0])*dz-(p[1]-run.a[1])*dx)/l>tol)return false;}return true;};
 // Consecutive, nearly collinear segments of one kind are merged into one
 // panel (fewer vertices); capA/capB mark panel ends that need an end cap.
 const emit=(r,normals,keep,closeGaps=false)=>{
  const m=miters(normals),n=r.length,kinds=r.map((a,i)=>keep(a,r[(i+1)%n],normals[i]));
  // A few metres of bare bank between two quay walls is where no mapped pavement happens to reach the edge (the
  // street's own paving does): one wall, not wall, rocks, wall.
  if(closeGaps&&kinds.includes('bare')&&kinds.includes('quay'))for(let i=0;i<n;i++){if(kinds[i]!=='bare'||kinds[(i-1+n)%n]!=='quay')continue;
   let j=i,len=0;while(kinds[j%n]==='bare'&&j-i<n){const a=r[j%n],b=r[(j+1)%n];len+=Math.hypot(b[0]-a[0],b[1]-a[1]);j++;}
   if(kinds[j%n]==='quay'&&len<BARE_GAP)for(let k=i;k<j;k++)kinds[k%n]='quay';i=j-1;}
  let start=kinds.findIndex((k,i)=>k&&kinds[(i-1+n)%n]!==k);if(start<0)start=kinds.some(Boolean)?0:-1;if(start<0)return;
  let run=null;
  for(let s=0;s<n;s++){const i=(start+s)%n,j=(i+1)%n,kind=kinds[i];
   if(!kind){if(run){edges.push(run);run=null;}continue;}
   const piece={a:r[i],b:r[j],n:normals[i],ma:m[i],mb:m[j],kind,capA:kinds[(i-1+n)%n]!==kind,capB:kinds[j]!==kind};
   if(run&&run.kind===kind&&straight(run,piece.b)){run.inner.push(run.b);run.b=piece.b;run.mb=piece.mb;run.capB=piece.capB;}
   else{if(run)edges.push(run);run=piece;piece.inner=[];}
  }
  if(run)edges.push(run);
 };

 // A shore mapped twice (Copenhagen's canals are polygons of their own inside the harbour's: 42 of 142 km) gets one wall.
 const done=new Set(),twice=(a,b)=>{const f=p=>Math.round(p[0]*10)+','+Math.round(p[1]*10),ka=f(a),kb=f(b),k=ka<kb?ka+'|'+kb:kb+'|'+ka;if(done.has(k))return true;done.add(k);return false;};
 for(const {rings,soft} of water)(soft?[]:rings||[]).forEach((ring,ri)=>{ // soft: a lake with banks of earth has no wall and no stones at its edge: the lawn goes down into the water (copenhagen/orstedsparken.js)
  const r=refine(openRing(ring));if(r.length<3)return;
  // Outer ring: land is outside it; island holes: land is inside them.
  emit(r,ringNormals(r,ri?1:-1),(a,b,n)=>{
   if(Math.hypot(b[0]-a[0],b[1]-a[1])<.02||onBoundary(a,b,extent)||twice(a,b))return null;
   const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;
   if(inWater(mx+n[0]*.6,mz+n[1]*.6))return null;           // other water
   if(pavedIndex.at(mx-n[0]*.3,mz-n[1]*.3))return null;       // under a paved quay
   if(deckIndex.at(mx-n[0]*.3,mz-n[1]*.3))return 'deck';      // under a bridge: the wall stops below the deck
   return classify(mx,mz,n[0],n[1]);
  },true);
 });
 const nearWater=waterGrid(water);
 for(const p of paved){
  const b=p.bbox;if(!nearWater(b[0],b[1],b[2],b[3])||!inWater((b[0]+b[2])/2,(b[1]+b[3])/2)&&!p.rings[0].some(([x,z])=>inWater(x,z)))continue;
  const r=subdivide(openRing(p.rings[0]),2);if(r.length<3)continue;
  emit(r,ringNormals(r,1),(a,c,n)=>{
   const mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2,ox=mx-n[0]*.4,oz=mz-n[1]*.4;
   // Both sides over mapped water: a pier or quay deck, not paving that
   // merely touches the shoreline (which already has its own wall).
   if([[0,0],[-1.5,0],[1.5,0]].some(([d])=>bridgeIndex.at(mx+n[0]*d,mz+n[1]*d)))return null; // the street's end reaching under or beside a bridge deck (1760: today's Højbro Plads and Holmens Kanal over the wider canals): a wall there stood as a block in the water by the bridge
   return inWater(ox,oz)&&inWater(mx+n[0]*.4,mz+n[1]*.4)&&!pavedIndex.at(ox,oz)&&!buildIndex.at(ox,oz)?'quay':null;
  });
 }
 for(const e of edges){delete e.inner;const dx=e.b[0]-e.a[0],dz=e.b[1]-e.a[1],l=Math.hypot(dx,dz)||1,sg=Math.sign(e.n[0]*-dz+e.n[1]*dx)||1;e.n=[-dz/l*sg,dx/l*sg];}
 return edges;
}

// Cross-section profiles as (distance toward land, height) pairs. Consecutive
// pairs become wall strips; the closed polygon becomes an end cap.
const QUAY_PROFILE=[[0,QUAY_FOOT],[0,WATER_LEVEL+.22],[0,-.1],[-.07,-.1],[-.07,COPING_TOP],[.62,COPING_TOP],[.62,-.56]];
const QUAY_COLORS=['#34362e','#67675f','#8f8b80','#aaa698','#a5a193','#8f8b80'];
const rockProfile=top=>[[-.9,QUAY_FOOT],[-.3,WATER_LEVEL+.2],[0,top-.06],[.35,top],[.35,Math.min(top,-.56)]];
const ROCK_COLORS=['#2a2c26','#5d5d55','#6d6c63','#65645b'];
export const PROFILES={
 quay:{points:QUAY_PROFILE,colors:QUAY_COLORS,skirtStart:0},
 park:{points:rockProfile(.06),colors:ROCK_COLORS,skirtStart:-.45},
 bare:{points:rockProfile(GROUND_Y+.06),colors:ROCK_COLORS,skirtStart:-.45},
 deck:{points:[[0,QUAY_FOOT],[0,WATER_LEVEL+.22],[0,-.35],[.3,-.35]],colors:QUAY_COLORS.slice(0,3),skirtStart:0}, // the abutment under a bridge: no coping on the carriageway
};

function linear(hex){const c=new THREE.Color(hex);return [c.r,c.g,c.b];}
function shade(rgb,f){return rgb.map(v=>v*f);}
// Deterministic block-to-block granite variation.
const jitter=(x,z)=>{const s=Math.sin(x*12.9898+z*78.233)*43758.5453;return .9+.2*(s-Math.floor(s));};

const BOLLARD=(()=>{const g=new THREE.CylinderGeometry(.13,.17,.5,8,1,true).toNonIndexed(),top=new THREE.CircleGeometry(.14,8).toNonIndexed();top.rotateX(-Math.PI/2);top.translate(0,.25,0);const a=[...g.attributes.position.array,...top.attributes.position.array];g.dispose();top.dispose();return a;})();
const IRON=linear('#2b2f2e');

// Wall edges cut to follow the ground: an edge longer than `maxLength` whose ground (along the wall and along the
// coping's back, every `step` metres) leaves the straight line between its ends by more than `tolerance` is halved,
// and its halves again. The pieces share their end points, so the wall stays whole, and its mesh then only has to be
// lifted onto the ground. (The drape used to cut the finished mesh triangle by triangle. A vertex it put on a strip's
// diagonal belonged to neither end of the profile: on a quay 3.5 m over the water, Frederiksholms Kanal, the dark
// foot folded up over the face in the same plane and flickered, and where only one of a strip's two triangles had
// been cut, a wedge of the face was missing and the water showed through.)
export function fitEdgesToGround(edges,height,{maxLength=10,tolerance=.1,step=3,back=.62}={}){
 const out=[];
 const bent=(e,d)=>{const ax=e.a[0]+e.n[0]*d,az=e.a[1]+e.n[1]*d,bx=e.b[0]+e.n[0]*d,bz=e.b[1]+e.n[1]*d,k=Math.ceil(Math.hypot(bx-ax,bz-az)/step),h0=height(ax,az),h1=height(bx,bz);
  for(let i=1;i<k;i++){const t=i/k;if(Math.abs(height(ax+(bx-ax)*t,az+(bz-az)*t)-(h0+(h1-h0)*t))>tolerance)return true;}return false;};
 const cut=e=>{
  if(Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1])<=maxLength||!(bent(e,0)||bent(e,back))){out.push(e);return;}
  const m=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2];cut({...e,b:m,mb:e.n,capB:false});cut({...e,a:m,ma:e.n,capA:false});};
 for(const e of edges)cut(e);return out;
}

// One merged, vertex-coloured mesh for walls, coping, caps and bollards, and a
// separate transparent darkening strip on the water along the walls.
export function buildQuayGeometry(edges,{bollardSpacing=16,skipBollards=()=>false,pontoons=[]}={}){
 const pos=[],col=[],skirtPos=[],skirtCol=[];
 const colors=Object.fromEntries(Object.entries(PROFILES).map(([k,p])=>[k,p.colors.map(linear)]));
 const quad=(a,b,c,d,rgb)=>{for(const p of [a,b,c,a,c,d]){pos.push(...p);col.push(...rgb);}};
 const at=(v,m,[d,y])=>[v[0]+m[0]*d,y,v[1]+m[1]*d];
 const cap=(v,m,kind)=>{const pts=PROFILES[kind].points,ids=earcut(pts.flat()),rgb=colors[kind][1];for(const i of ids){pos.push(...at(v,m,pts[i]));col.push(...rgb);}};
 let bollardRun=0;
 for(const e of edges){
  const prof=PROFILES[e.kind],pts=prof.points,f=jitter(e.a[0],e.a[1]);
  for(let i=1;i<pts.length;i++){const rgb=shade(colors[e.kind][i-1],i>=3&&e.kind==='quay'?f:1);quad(at(e.a,e.ma,pts[i-1]),at(e.b,e.mb,pts[i-1]),at(e.b,e.mb,pts[i]),at(e.a,e.ma,pts[i]),rgb);}
  if(e.capA!==false)cap(e.a,e.ma,e.kind);
  if(e.capB!==false)cap(e.b,e.mb,e.kind);
  // Water-side darkening: wall shade and reflected stonework.
  const s0=prof.skirtStart,s1=s0-3.2,y=WATER_LEVEL+.012;
  const A=at(e.a,e.ma,[s0,y]),B=at(e.b,e.mb,[s0,y]),C=at(e.b,e.mb,[s1,y]),D=at(e.a,e.ma,[s1,y]);
  for(const [p,al] of [[A,.55],[B,.55],[C,0],[A,.55],[C,0],[D,0]]){skirtPos.push(...p);skirtCol.push(0,0,0,al);}
  if(e.kind==='quay'&&bollardSpacing>0){
   const len=Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]);
   for(let t=bollardSpacing-bollardRun;t<len;t+=bollardSpacing){const u=t/len,x=e.a[0]+(e.b[0]-e.a[0])*u+e.n[0]*.3,z=e.a[1]+(e.b[1]-e.a[1])*u+e.n[1]*.3;if(!skipBollards(x,z))bollard(x,z);}
   bollardRun=(bollardRun+len)%bollardSpacing;
  }
 }
 function bollard(x,z){const p=BOLLARD,rgb=IRON;for(let i=0;i<p.length;i+=3){pos.push(p[i]+x,p[i+1]+COPING_TOP+.25,p[i+2]+z);col.push(...rgb);}}
 // Floating structures modelled at street level get a dark hull down into the
 // lowered water, so they do not hover (four sides; the top stays theirs).
 for(const {x,z,w,d,yaw=0,top} of pontoons){
  const c=Math.cos(yaw),sn=Math.sin(yaw),rgb=linear('#2c2e2a'),corner=([u,v])=>[x+u*c+v*sn,z-u*sn+v*c];
  const k=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(corner);
  for(let i=0;i<4;i++){const a=k[i],b=k[(i+1)%4];quad([a[0],WATER_LEVEL-.3,a[1]],[b[0],WATER_LEVEL-.3,b[1]],[b[0],top,b[1]],[a[0],top,a[1]],rgb);}
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geometry.computeVertexNormals();geometry.computeBoundingSphere();
 const skirt=new THREE.BufferGeometry();skirt.setAttribute('position',new THREE.Float32BufferAttribute(skirtPos,3));skirt.setAttribute('color',new THREE.Float32BufferAttribute(skirtCol,4));skirt.computeBoundingSphere();
 return {geometry,skirt};
}

// Ground plane (in PlaneGeometry local XY, rotated -90° about X by main.js)
// with the water cut out, so the lowered sea is visible behind the quays.
// An installing region can request ground before its playable boundary opens.
// Already activated regions still contribute, so loading a nearer one cannot
// shrink the ground under a previously visited place.
export function groundSizeForExtent(extent=0){return Math.max(11000,2*Math.max(playableExtent(),Number.isFinite(extent)?extent:0)+3000);}
export function createGroundGeometry(water,size=groundSizeForExtent()){
 const h=size/2,polys=[[[[-h,-h],[h,-h],[h,h],[-h,h]],...water.map(w=>openRing(w.rings?.[0]||[])).filter(r=>r.length>2)]];
 for(const w of water)for(const r of (w.rings||[]).slice(1)){const o=openRing(r);if(o.length>2)polys.push([o]);}
 const pos=[];
 for(const rings of polys){
  const flat=[],holes=[];rings.forEach((r,i)=>{if(i)holes.push(flat.length/2);for(const p of r)flat.push(p[0],-p[1]);});
  const ids=earcut(flat,holes,2);
  for(let i=0;i<ids.length;i+=3){const [a,b,c]=[ids[i],ids[i+1],ids[i+2]].map(k=>[flat[k*2],flat[k*2+1]]);const cross=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);for(const p of cross>=0?[a,b,c]:[a,c,b])pos.push(p[0],p[1],0);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 const n=new Float32Array(pos.length);for(let i=2;i<n.length;i+=3)n[i]=1;g.setAttribute('normal',new THREE.BufferAttribute(n,3));g.computeBoundingSphere();return g;
}

// Bridge railings: wherever a bridge deck (road or footway kind 'Silta') borders the water, an iron railing
// stands on its edge (posts every 1.8 m, top and middle rails). Without it a deck over a canal read as a
// road edge you could drive off into the water. Geometry at y=0 above the deck; drape it onto the ground.
export function buildBridgeRailings(water,land={},{height=1.05,ground=()=>0}={}){ // ground(x,z): height of the land; a run stands at its higher (quay) end, not on the canal bed
 const tagged=p=>BRIDGE.test(`${p.kind||''} ${p.name||''}`),inWater=waterLocator(water),decks=[...(land.roads||[]),...(land.pavement||[])].filter(p=>p.rings?.[0]?.length>2).sort((a,b)=>tagged(b)-tagged(a)); // 'Silta' decks, and any paving mapped across the water (a bridge without the tag); the tagged ones first, so they keep their railings where an untagged deck runs along them
 const placed=new Map(),cellOf=(x,z)=>Math.floor(x/4)+','+Math.floor(z/4),railedNear=(x,z,self,r=1.2)=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const s of placed.get(cellOf(x+i*4,z+j*4))||[]){if(s[4]===self)continue;const dx=s[2]-s[0],dz=s[3]-s[1],l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-s[0])*dx+(z-s[1])*dz)/l)):0;if(Math.hypot(x-s[0]-dx*t,z-s[1]-dz*t)<r)return true;}return false;}; // railing already standing within r m on another deck (two decks' edges along each other: Højbro and Højbro Plads, Holmens Bro and Holmens Kanal had a railing each, side by side)
 const parts=[],box=(w,h,d,x,y,z,yaw)=>{const g=new THREE.BoxGeometry(w,h,d);g.rotateY(yaw);g.translate(x,y,z);parts.push(g.index?g.toNonIndexed():g);};
 const paved=new SpatialIndex(decks),otherPaving=(x,z,self)=>paved.near(x,z).some(p=>p!==self&&x>=p.bbox[0]&&x<=p.bbox[2]&&z>=p.bbox[1]&&z<=p.bbox[3]&&pointInPolygon(x,z,p.rings)); // where the deck meets the next road or footway: no railing across it
 // Two decks side by side with a strip of water a few metres wide between them (Langebro's carriageways at the
 // Islands Brygge end, mapped apart): each got a railing along the slot and the slot stayed open, a dark trench down
 // to the harbour along the middle of the road. A slot up to SLOT metres wide is decked over instead, without railings
 // (from the first of the two decks only).
 const SLOT=4,deckOf=(x,z,self)=>paved.near(x,z).find(p=>p!==self&&x>=p.bbox[0]&&x<=p.bbox[2]&&z>=p.bbox[1]&&z<=p.bbox[3]&&pointInPolygon(x,z,p.rings)),order=new Map(decks.map((d,i)=>[d,i])),fillers=[];let slotLength=0;
 let runs=0;const railed=new Set(),deckY=new Map(),rails=[],runList=[];
 // A railing stands only where water lies within 1.5 m of a deck's edge: a polygon, and an edge, nowhere near water is
 // passed over (waterGrid: most of the city's 44,000 road and pavement polygons).
 const nearWater=waterGrid(water),boxOf=p=>p.bbox||(p.bbox=p.rings[0].reduce((q,v)=>[Math.min(q[0],v[0]),Math.min(q[1],v[1]),Math.max(q[2],v[0]),Math.max(q[3],v[1])],[Infinity,Infinity,-Infinity,-Infinity]));
 for(const deck of decks){{const q=boxOf(deck);if(!nearWater(q[0],q[1],q[2],q[3]))continue;}for(const ring of deck.rings){const n=ring.length;let ringTop=-Infinity;for(const p of ring){const g=ground(p[0],p[1]);if(Number.isFinite(g))ringTop=Math.max(ringTop,g);}
  for(let i=0;i<n;i++){const a=ring[i],b=ring[(i+1)%n],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<1.5||!nearWater(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])))continue;
   const ux=dx/l,uz=dz/l,nx=-uz,nz=ux,steps=Math.max(1,Math.round(l/1.8));let start=-1;
   // outer side: the one off the deck; a railing where that side is water and no other paving continues
   const inRing=(x,z)=>{let c=false;for(let j=0,m=ring.length,k2=m-1;j<m;k2=j++){const p=ring[j],q=ring[k2];if((p[1]>z)!==(q[1]>z)&&x<(q[0]-p[0])*(z-p[1])/(q[1]-p[1])+p[0])c=!c;}return c;};
   const wet=t=>{const x=a[0]+dx*t,z=a[1]+dz*t,s=inRing(x+nx*.6,z+nz*.6)?-1:1,ox=x+nx*s*1.5,oz=z+nz*s*1.5;
    // The same slot seen from the other side: a cycle track or footway mapped on its own along a tagged bridge (Holmens Bro's
    // tracks, 2 m off the carriageway) is not tagged itself, so it kept a railing along the slot: a railing between the
    // carriageway and the cycle track, down the middle of the bridge, next to the one on its outer edge.
    const isTagged=BRIDGE.test(`${deck.kind||''} ${deck.name||''}`);
    if((isTagged||inWater(x-nx*s*1.5,z-nz*s*1.5))&&inWater(x+nx*s*.3,z+nz*s*.3)&&!otherPaving(x+nx*s*.3,z+nz*s*.3,deck))for(let d=.5;d<=SLOT;d+=.5){const other=deckOf(x+nx*s*d,z+nz*s*d,deck);if(!other)continue;
     if(!isTagged){if(tagged(other))return false;continue;} // untagged paving on both sides of a strip of water: a jetty along a quay, each keeps its edge
     slotLength+=l/steps;if(order.get(deck)<order.get(other)){const h=l/steps/2,w=d+.1,p=[[x-ux*h,z-uz*h],[x+ux*h,z+uz*h]];fillers.push({deck,ring:[p[0],p[1],[p[1][0]+nx*s*w,p[1][1]+nz*s*w],[p[0][0]+nx*s*w,p[0][1]+nz*s*w]]});}return false;}
    if(!inWater(ox,oz)||otherPaving(ox,oz,deck))return false;
    return BRIDGE.test(`${deck.kind||''} ${deck.name||''}`)||inWater(x-nx*s*1.5,z-nz*s*1.5);};
   const shadow=[];for(let k=0;k<=steps;k++){const ok=k<steps&&wet((k+.5)/steps);
    if(ok){const mx=a[0]+dx*(k+.5)/steps,mz=a[1]+dz*(k+.5)/steps,s=inRing(mx+nx*.6,mz+nz*.6)?-1:1;shadow[k]=railedNear(mx,mz,deck)||otherPaving(mx+nx*s*.3,mz+nz*s*.3,deck); /* or paving right outside the edge: the edge lies on the next deck (a carriageway's rounded end cap inside the next span at Langebro), and its railing stood across the road */if(!shadow[k]){const c=cellOf(mx,mz);if(!placed.has(c))placed.set(c,[]);placed.get(c).push([a[0]+dx*k/steps,a[1]+dz*k/steps,a[0]+dx*(k+1)/steps,a[1]+dz*(k+1)/steps,deck]);}} /* shadowed: the deck still counts as railed (its plate and height), the railing is not drawn twice */
    if(ok&&start<0)start=k;
    else if(!ok&&start>=0){const t0=start/steps,t1=k/steps,x0=a[0]+dx*t0,z0=a[1]+dz*t0,x1=a[0]+dx*t1,z1=a[1]+dz*t1,len=Math.hypot(x1-x0,z1-z0),yaw=Math.atan2(ux,uz);
     // set in 25 cm from the deck edge
     const cx=(x0+x1)/2,cz=(z0+z1)/2,y0=Math.max(ground(x0,z0),ground(x1,z1),ground(a[0],a[1]),ground(b[0],b[1])),y1=y0<ringTop-2?ringTop:y0,y=Number.isFinite(y1)?y1:0; /* all over sunk canal bed: the deck's highest corner */deckY.set(deck,Math.max(deckY.get(deck)??-Infinity,y));
     for(let s=start;s<k;){if(shadow[s]){s++;continue;}let e=s;while(e<k&&!shadow[e])e++; /* the stretches no other deck's railing already lines */
      const u0=s/steps,u1=e/steps,sx0=a[0]+dx*u0,sz0=a[1]+dz*u0,sx1=a[0]+dx*u1,sz1=a[1]+dz*u1,sl=Math.hypot(sx1-sx0,sz1-sz0),posts=[];
      for(let p=s;p<=e;p++){const t=p/steps;posts.push(a[0]+dx*t,a[1]+dz*t);}
      rails.push({deck,cx:(sx0+sx1)/2,cz:(sz0+sz1)/2,len:sl,yaw,y,posts}); // drawn once the deck heights are settled (a span is lifted to the decks it joins)
      runs++;runList.push([sx0,sz0,sx1,sz1,deck.id||'']);s=e;}
     railed.add(deck);start=-1;}
   }
  }
 }}
 // A tagged deck with paving along every side (Langebro's carriageway between its cycle tracks) has no railing of its
 // own, so it got no plate either: the paving over the water is dropped, and the road had a hole down to the harbour.
 // It gets a plate at its quay-end height when a fifth of it lies over the water.
 // So does paving without the tag that has other paving along every edge over the water: the traffic island between
 // the two carriageways of Christian IV's Bro was a wedge of open water in the middle of the bridge. (Paving with a
 // free edge over the water has its railing and plate already; what is left here is enclosed.)
 const enclosed=[];
 for(const deck of decks){if(railed.has(deck))continue;const isTagged=BRIDGE.test(`${deck.kind||''} ${deck.name||''}`);{const q=boxOf(deck);if(!isTagged&&!nearWater(q[0],q[1],q[2],q[3]))continue;}const ring=deck.rings[0],[x0,z0,x1,z1]=deck.bbox||[Math.min(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[1]))];
  const step=Math.max(2,Math.sqrt((x1-x0)*(z1-z0)/4000));let n=0,wet=0; /* fine enough for a thin strip lying diagonally */for(let x=x0+step/2;x<x1;x+=step)for(let z=z0+step/2;z<z1;z+=step)if(pointInPolygon(x,z,deck.rings)){n++;if(inWater(x,z))wet++;}
  if(!n||wet<n*.2)continue;let top=-Infinity;for(const p of ring){const g=ground(p[0],p[1]);if(Number.isFinite(g))top=Math.max(top,g);}railed.add(deck);deckY.set(deck,Number.isFinite(top)?top:0);if(!isTagged)enclosed.push(deck);}
 // A span mapped on its own between two approaches (Langebro's middle, the lifting span of a drawbridge) has every corner
 // out over the water, where the 1760 canal bed is sunk: its plate and railings lay on the bed, 8 m under the approaches,
 // a hole in the bridge with the approaches' raised ground standing beyond it as a block. A bridge deck more than a metre
 // below the bridge decks it touches takes their height (the higher of them), passed along a chain of spans.
 const lifted=new Set();{const list=[...railed].filter(d=>BRIDGE.test(`${d.kind||''} ${d.name||''}`)),bb=d=>{let a=[Infinity,Infinity,-Infinity,-Infinity];for(const [x,z] of d.rings[0])a=[Math.min(a[0],x),Math.min(a[1],z),Math.max(a[2],x),Math.max(a[3],z)];return a;},boxes=new Map(list.map(d=>[d,bb(d)]));
  const touch=(d,e)=>{const p=boxes.get(d),q=boxes.get(e);if(p[2]<q[0]-.6||q[2]<p[0]-.6||p[3]<q[1]-.6||q[3]<p[1]-.6)return false;
   const near=(r,s)=>r.some(([x,z])=>{for(let i=0,m=s.length;i<m;i++){const [ax,az]=s[i],[bx,bz]=s[(i+1)%m],dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l)):0;if(Math.hypot(x-ax-dx*t,z-az-dz*t)<.6)return true;}return false;});
   return near(d.rings[0],e.rings[0])||near(e.rings[0],d.rings[0]);};
  // Decks mapped side by side along a bridge (footway, cycle track and carriageway, or two of them with a slot of water decked
  // over between them) each stood at its own highest corner: up to 0.8 m apart (the Papirøen bridge, Bryggebroen, Knippelsbro),
  // a kerb-high wall along the bridge with dark ramps where the lower plate met the slot plate. A deck alongside a higher one
  // (within SLOT metres along at least 40% of the shorter one's length) takes its height too.
  // Only up to 1 m: a deck much higher alongside is a different bridge (Cykelslangen over the Havneholmen footway).
  const half=d=>{const r=d.rings[0];let l=0;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];l+=Math.hypot(b[0]-a[0],b[1]-a[1]);}return l/2;},halves=new Map(list.map(d=>[d,half(d)]));
  const contact=(d,e)=>{const r=d.rings[0],s=e.rings[0];let l=0;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),k=Math.max(1,Math.ceil(len));for(let j=0;j<k;j++){const x=a[0]+(b[0]-a[0])*(j+.5)/k,z=a[1]+(b[1]-a[1])*(j+.5)/k;for(let m=0,n=s.length;m<n;m++){const [ax,az]=s[m],[bx,bz]=s[(m+1)%n],dx=bx-ax,dz=bz-az,q=dx*dx+dz*dz,t=q?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/q)):0;if(Math.hypot(x-ax-dx*t,z-az-dz*t)<SLOT+.1){l+=len/k;break;}}}}return l;};
  const beside=new Map(),alongside=(d,e)=>{const p=boxes.get(d),q=boxes.get(e),g=SLOT+.1;if(p[2]<q[0]-g||q[2]<p[0]-g||p[3]<q[1]-g||q[3]<p[1]-g)return false;let row=beside.get(d);if(!row)beside.set(d,row=new Map());if(!row.has(e)){const m=Math.min(halves.get(d),halves.get(e));row.set(e,contact(d,e)>=.4*m||contact(e,d)>=.4*m);}return row.get(e);};
  for(let pass=0;pass<4;pass++){let moved=false;for(const d of list){let up=-Infinity;for(const e of list)if(e!==d&&(touch(d,e)&&deckY.get(e)>deckY.get(d)+1||deckY.get(e)>deckY.get(d)+.05&&deckY.get(e)<=deckY.get(d)+1&&alongside(d,e)))up=Math.max(up,deckY.get(e));if(up>deckY.get(d)){deckY.set(d,up);lifted.add(d);moved=true;}}if(!moved)break;}}
 for(const {deck,cx,cz,len,yaw,y:y0,posts} of rails){const y=lifted.has(deck)?deckY.get(deck):y0;
  box(.07,.07,len,cx,y+height,cz,yaw);box(.05,.05,len,cx,y+height*.5,cz,yaw);
  for(let p=0;p<posts.length;p+=2)box(.07,height,.07,posts[p],y+height/2,posts[p+1],0);}
 if(!parts.length&&!fillers.length)return null;
 // Decks of tagged bridges as plates of their own: the surface tiles drop paving that lies inside the water
 // polygons (dropSunkenSurfaces), which left railings standing over open water.
 // Untagged paving over the water is mostly a street along a quay that the water reaches into (1760's Børsgraven under
 // today's Børskaj, wider canals under Christians Brygge): a plate level with its highest corner stood up to a metre
 // over the cobbles at its low end, a pale slab on the quay with the canal bed raised under it. Its plate follows the
 // nearest dry ground of its own outline instead (never above the flat height); tagged bridges stay flat.
 const plateHeight=new Map();for(const d of railed){const top=deckY.get(d)+.035;if(BRIDGE.test(`${d.kind||''} ${d.name||''}`))continue;
  const dry=[];for(const ring of d.rings)for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));
   for(let k=0;k<n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n;if(inWater(x,z))continue;const g=ground(x,z);if(Number.isFinite(g))dry.push(x,z,g);}}
  if(dry.length)plateHeight.set(d,(x,z)=>{let best=Infinity,h=top;for(let i=0;i<dry.length;i+=3){const q=(dry[i]-x)**2+(dry[i+1]-z)**2;if(q<best){best=q;h=dry[i+2]+.035;}}return Math.min(top,h);});}
 // A tagged deck's ends: the plate stood level with its highest end all the way, so where the far end's ground is lower
 // (the Papirøen footbridge's east end, 1.6 m) the plate met it in one triangle off the last metres over the water, and the
 // ground raised under it (raiseBridgeDecks) made the same drop a cliff to drive off. The plate now ramps down to every dry
 // point of its outline: at most its height plus RAMP per metre from there (steeper where its own dry ends need it, so a
 // short span still meets the ground at both ends), never above the flat height. Over the water it stays flat.
 const RAMP=.08;for(const d of railed){if(!BRIDGE.test(`${d.kind||''} ${d.name||''}`))continue;const top=deckY.get(d)+.035,dry=[];
  for(const ring of d.rings)for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])));
   for(let k=0;k<n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n;if(inWater(x,z))continue;const g=ground(x,z)+.035;if(Number.isFinite(g)&&g<top-.02)dry.push(x,z,g);else if(Number.isFinite(g))dry.push(x,z,top);}}
  const edge=dry.length;{const [x0,z0,x1,z1]=d.bbox||[Math.min(...d.rings[0].map(p=>p[0])),Math.min(...d.rings[0].map(p=>p[1])),Math.max(...d.rings[0].map(p=>p[0])),Math.max(...d.rings[0].map(p=>p[1]))],S=1.5,nx=Math.ceil((x1-x0)/S)+1,nz=Math.ceil((z1-z0)/S)+1; // and the dry ground inside it along the shore: a wide deck's middle is metres from its outline where it leaves the water
   if(nx*nz<4e4){const cell=new Int8Array(nx*nz);for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=x0+i*S,z=z0+j*S;cell[i*nz+j]=!pointInPolygon(x,z,d.rings)?0:inWater(x,z)?2:1;}
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){if(cell[i*nz+j]!==1)continue;let shore=false;for(let a=-2;a<=2&&!shore;a++)for(let b=-2;b<=2;b++){const u=i+a,v=j+b;if(u>=0&&v>=0&&u<nx&&v<nz&&cell[u*nz+v]===2){shore=true;break;}}
     if(!shore)continue;const x=x0+i*S,z=z0+j*S,g=ground(x,z)+.035;if(Number.isFinite(g))dry.push(x,z,Math.min(g,top));}}}
  if(!dry.some((v,i)=>i%3===2&&v<top-.02))continue;let k=RAMP;for(let i=0;i<edge;i+=3)for(let j=0;j<edge;j+=3){const dh=dry[j+2]-dry[i+2];if(dh>0){const l=Math.hypot(dry[j]-dry[i],dry[j+1]-dry[i+1]);if(l>.5)k=Math.max(k,dh/l);}} // dry ends at their own height: the steepest climb between two points of its outline
  const low=[];for(let i=0;i<dry.length;i+=3)if(dry[i+2]<top-.02)low.push([dry[i],dry[i+1],dry[i+2]]);const memo=new Map(),runs=[]; // in outline order, 16 to a run with its box and lowest point: a run that cannot come under the height so far is skipped
  for(let i=0;i<low.length;i+=16){const pts=low.slice(i,i+16);runs.push({pts,g:Math.min(...pts.map(p=>p[2])),b:[Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1])),Math.max(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[1]))]});}
  plateHeight.set(d,(x,z)=>{const key=x+','+z;let h=memo.get(key);if(h!==undefined)return h;h=top;for(const {pts,g,b} of runs){if(g+k*Math.hypot(Math.max(b[0]-x,0,x-b[2]),Math.max(b[1]-z,0,z-b[3]))>=h)continue;for(const [px,pz,q] of pts)h=Math.min(h,q+k*Math.hypot(px-x,pz-z));}memo.set(key,h);return h;});}
 // plate triangles; a ramped tagged plate is cut to 2 m so it follows its slope (the drape in sea.js interpolates the heights)
 const deck=[],tri=(at,a,b,c)=>{const l=[[a,b],[b,c],[c,a]].map(([p,q])=>Math.hypot(p[0]-q[0],p[1]-q[1])),m=l.indexOf(Math.max(...l));
  const ys=[a,b,c].map(v=>at(v[0],v[1])),bent=()=>[[a,b,0,1],[b,c,1,2],[c,a,2,0],[a,b,0,1,c,2]].some(([p,q,i,j,o,k])=>{const x=o?(p[0]+q[0]+o[0])/3:(p[0]+q[0])/2,z=o?(p[1]+q[1]+o[1])/3:(p[1]+q[1])/2;return Math.abs(at(x,z)-(o?(ys[i]+ys[j]+ys[k])/3:(ys[i]+ys[j])/2))>.03;}); // flat over the water: left whole
  if(l[m]>2&&(l[m]>40||bent())){const [p,q,o]=[[a,b,c],[b,c,a],[c,a,b]][m],h=[(p[0]+q[0])/2,(p[1]+q[1])/2];tri(at,p,h,o);tri(at,h,q,o);return;}for(let i=0;i<3;i++)deck.push([a,b,c][i][0],ys[i],[a,b,c][i][1]);};
 for(const d of railed){const r=d.rings[0];
  const flat=r.flat(),ids=earcut(flat),y=deckY.get(d)+.035,at=plateHeight.get(d);if(at&&BRIDGE.test(`${d.kind||''} ${d.name||''}`)){for(let i=0;i<ids.length;i+=3)tri(at,r[ids[i]],r[ids[i+1]],r[ids[i+2]]);continue;}for(const i of ids)deck.push(r[i][0],at?at(r[i][0],r[i][1]):y,r[i][1]);}
 // the slots' plates, level with their deck's (or its highest ground where it has none)
 const slotPlates=fillers.map(({deck:d,ring})=>{let y=deckY.get(d);if(y===undefined){y=-Infinity;for(const p of d.rings[0]){const g=ground(p[0],p[1]);if(Number.isFinite(g))y=Math.max(y,g);}if(!Number.isFinite(y))y=0;}y+=.035;const at=plateHeight.get(d);if(at){tri(at,ring[0],ring[1],ring[2]);tri(at,ring[0],ring[2],ring[3]);}else for(const i of [0,1,2,0,2,3])deck.push(ring[i][0],y,ring[i][1]);return {rings:[ring],y,...(at?{heightAt:at}:{}),name:d.name||'',kind:d.kind||''};});
 const pos=[];for(const g of parts){pos.push(...g.attributes.position.array);g.dispose();}
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.computeVertexNormals();geometry.userData.runs=runs;geometry.userData.rails=runList; // [x0,z0,x1,z1,deck id] per run
 geometry.userData.bridges=[...[...railed].map(d=>({rings:d.rings,y:deckY.get(d)+.035,...(plateHeight.has(d)?{heightAt:plateHeight.get(d)}:{}),name:d.name||'',kind:d.kind||''})),...slotPlates]; // the plates as drawn: what the ground under them must carry (raiseBridgeDecks); heightAt: a plate that follows its quay
 geometry.userData.slots=slotLength;geometry.userData.enclosed=enclosed.map(d=>[d.kind||'',Math.round((boxOf(d)[0]+boxOf(d)[2])/2),Math.round((boxOf(d)[1]+boxOf(d)[3])/2)]);
 if(deck.length){const g=new THREE.BufferGeometry(),uv=new Float32Array(deck.length/3*2);for(let i=0,j=0;i<deck.length;i+=3,j+=2){uv[j]=deck[i]/2.6;uv[j+1]=deck[i+2]/2.6;}g.setAttribute('position',new THREE.Float32BufferAttribute(deck,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));const base=new Float32Array(deck.length/3);for(let i=0;i<base.length;i++)base[i]=deck[i*3+1];g.setAttribute('deckBase',new THREE.BufferAttribute(base,1));g.computeVertexNormals();geometry.userData.deck=g;}
 return geometry;
}

// Raised decks: a cycle or foot bridge (tagged, not a carriageway) that runs a long way over the land as well as the water,
// standing clear of both: Cykelslangen, the orange cycle deck snaking on piers over the Havneholmen quay and the harbour edge
// between Dybbølsbro and Bryggebroen. The plates above are decks at their quay's height (the ground raised under them over
// the water, the street's own paving on land): over the land this one lay on the ground with steps up to 2.1 m where it came
// off the water, and the ground raised under its water part pulled the footway beneath it about. A raised deck stands up to
// CLEAR metres over the quay (the highest dry ground under it), ramping down at RAMP per metre to the ground at its two ends
// (the farthest-apart points of its outline), with railings and slim piers (buildRaisedDecks), and is a level of its own for
// what rides it (terrain.js rideDeck). Not one running alongside another bridge deck (a footway or cycle track beside a
// carriageway: Langebro, Dybbølsbro), which stays with that bridge.
export const RAISED={CLEAR:5.8,RAMP:.085,LENGTH:150,DRY:.3,WET:.1,CAP:6};
export function findRaisedDecks(water,land={},{ground=()=>0}={}){
 const inWater=waterLocator(water),tagged=[...(land.roads||[]),...(land.pavement||[])].filter(p=>p.rings?.[0]?.length>3&&BRIDGE.test(`${p.kind||''} ${p.name||''}`)),out=[];
 const seg=(x,z,r)=>{let best=Infinity;for(let i=0,m=r.length;i<m;i++){const [ax,az]=r[i],[bx,bz]=r[(i+1)%m],dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l)):0;best=Math.min(best,Math.hypot(x-ax-dx*t,z-az-dz*t));}return best;};
 for(const d of tagged){if(/Ajorata/.test(d.kind||''))continue;const r=openRing(d.rings[0]);let A=0,B=0,far=0;
  for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){const q=(r[i][0]-r[j][0])**2+(r[i][1]-r[j][1])**2;if(q>far){far=q;A=i;B=j;}}
  if(Math.sqrt(far)<RAISED.LENGTH)continue;
  const [x0,z0,x1,z1]=d.bbox||r.reduce((b,[x,z])=>[Math.min(b[0],x),Math.min(b[1],z),Math.max(b[2],x),Math.max(b[3],z)],[Infinity,Infinity,-Infinity,-Infinity]);
  const dry=[];let n=0;for(let x=x0+1;x<x1;x+=2)for(let z=z0+1;z<z1;z+=2)if(pointInPolygon(x,z,d.rings)){n++;if(!inWater(x,z)){const g=ground(x,z);if(Number.isFinite(g))dry.push(g);}}
  if(!n||dry.length<RAISED.DRY*n||dry.length>(1-RAISED.WET)*n)continue; // over the land and the water both: a deck only over dry ground (a footbridge over a railway cutting) is left as it was
  let half=0;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];half+=Math.hypot(b[0]-a[0],b[1]-a[1])/2;}
  const beside=tagged.some(e=>{if(e===d||!e.rings?.[0])return false;const q=e.bbox;if(q&&(q[0]>x1+5||q[2]<x0-5||q[1]>z1+5||q[3]<z0-5))return false;const s=openRing(e.rings[0]);let l=0;
   for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),k=Math.max(1,Math.ceil(len/2));for(let j=0;j<k;j++)if(seg(a[0]+(b[0]-a[0])*(j+.5)/k,a[1]+(b[1]-a[1])*(j+.5)/k,s)<4.1)l+=len/k;}
   return l>=.4*half;});
  if(beside)continue;
  dry.sort((a,b)=>a-b);const caps=[],fine=subdivide(r,1);for(const e of [A,B])for(const p of fine)if(Math.hypot(p[0]-r[e][0],p[1]-r[e][1])<=RAISED.CAP){const g=ground(p[0],p[1]);caps.push([p[0],p[1],Number.isFinite(g)?g:0,e===A?0:1]);}
  const top=Math.max(dry[Math.floor(dry.length*.9)]+RAISED.CLEAR,...caps.map(c=>c[2])),memo=new Map();
  const heightAt=(x,z)=>{const key=x+','+z;let h=memo.get(key);if(h!==undefined)return h;h=top;for(const [px,pz,g] of caps)h=Math.min(h,g+RAISED.RAMP*Math.hypot(px-x,pz-z));const g=ground(x,z);h=Math.max(h,(Number.isFinite(g)?g:-Infinity)+.035)+0;if(memo.size>2e5)memo.clear();memo.set(key,h);return h;};
  // centreline: the two sides of the outline from end to end, each resampled by length, averaged
  const chain=(i,j)=>{const c=[];for(let k=i;;k=(k+1)%r.length){c.push(r[k]);if(k===j)break;}return c;},s1=chain(A,B),s2=chain(B,A).reverse(),len=c=>{let l=0;for(let i=1;i<c.length;i++)l+=Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]);return l;};
  const at=(c,f)=>{let t=f*len(c);for(let i=1;i<c.length;i++){const l=Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]);if(t<=l||i===c.length-1){const u=l?Math.min(1,t/l):0;return [c[i-1][0]+(c[i][0]-c[i-1][0])*u,c[i-1][1]+(c[i][1]-c[i-1][1])*u];}t-=l;}return c[0];};
  const m=Math.max(2,Math.ceil(Math.max(len(s1),len(s2))/2)),centre=[];for(let k=0;k<=m;k++){const a=at(s1,k/m),b=at(s2,k/m);centre.push([(a[0]+b[0])/2,(a[1]+b[1])/2]);}
  out.push({deck:d,rings:d.rings,bbox:[x0,z0,x1,z1],heightAt,top,caps,ramp:RAISED.RAMP,centre,name:d.name||'',kind:d.kind||''});}
 return out;
}
// The raised decks drawn: an orange-red riding surface on a pale slab half a metre deep, steel railings along both sides
// where the deck stands clear of the ground, and slim piers every PIER metres along its centreline down to the ground (the
// harbour bed over the water). Absolute heights: nothing is draped.
// Dry decks: a foot or cycle bridge mapped over dry ground only, which the elevation model itself holds as a ridge:
// Langeliniebroen, 204 m over the rail yard north-east of Østerport (docs/places/langeliniebroen.md). findRaisedDecks
// leaves those out, and the game drew the ridge: 5.5 m of paving draped over a bank 20 m wide across the tracks, with the
// houses at its foot standing crumpled on the slope ("a pale crumpled lump", the survey robot). A dry deck is a raised
// deck too (the same object: heightAt, rings, centre), level between the ground at its two ends, and the ridge under it
// is cut out of the ground (terrain.js cutDeckRidges, from `line`, `base` and `span`). Found by the ground alone: at
// least LENGTH long, under WET of it over water, and for SHARE of its length RIDGE metres over the ground SIDE metres to
// both sides, with those heights within FIT of the straight line between its ends. The mapped strip is a centre line a
// couple of metres wide: the deck is WIDTH wide (a shared foot and cycle bridge). Its look (`look`, read by
// buildRaisedDecks) is Langeliniebroen's, the one bridge this finds: a red deck, red-brown steel sides a metre deep, broad
// concrete piers.
export const DRY_DECK={LENGTH:60,WET:.1,SHARE:.45,RIDGE:3,SIDE:18,FIT:.8,WIDTH:6,REACH:14,ABUT:9,LIE:.1,UNDER:1,look:{color:'#9c4a3c',side:'#7c4034',under:'#9a9c9b',depth:1.1,pier:{every:26,w:3.4,t:1.2,color:'#b9b6ad'}}};
export function findDryDecks(land={},{ground=()=>0,wet=()=>false}={}){
 const out=[];
 for(const d of land.pavement||[]){if(!(d.rings?.[0]?.length>3)||!BRIDGE.test(`${d.kind||''} ${d.name||''}`)||/Ajorata/.test(d.kind||''))continue;
  const r=openRing(d.rings[0]);let A=0,B=0,far=0;
  for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){const q=(r[i][0]-r[j][0])**2+(r[i][1]-r[j][1])**2;if(q>far){far=q;A=i;B=j;}}
  if(Math.sqrt(far)<DRY_DECK.LENGTH)continue;
  // centre line: the two sides of the outline from end to end, each resampled by length, averaged (as findRaisedDecks)
  const chain=(i,j)=>{const c=[];for(let k=i;;k=(k+1)%r.length){c.push(r[k]);if(k===j)break;}return c;},s1=chain(A,B),s2=chain(B,A).reverse(),len=c=>{let l=0;for(let i=1;i<c.length;i++)l+=Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]);return l;};
  const at=(c,f)=>{let t=f*len(c);for(let i=1;i<c.length;i++){const l=Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]);if(t<=l||i===c.length-1){const u=l?Math.min(1,t/l):0;return [c[i-1][0]+(c[i][0]-c[i-1][0])*u,c[i-1][1]+(c[i][1]-c[i-1][1])*u];}t-=l;}return c[0];};
  const m=Math.max(2,Math.ceil(Math.max(len(s1),len(s2))/2)),line=[];for(let k=0;k<=m;k++){const a=at(s1,k/m),b=at(s2,k/m);line.push([(a[0]+b[0])/2,(a[1]+b[1])/2]);}
  const cum=[0];for(let i=1;i<line.length;i++)cum.push(cum[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));const L=cum.at(-1);if(!(L>=DRY_DECK.LENGTH))continue;
  const normal=i=>{const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [-(b[1]-a[1])/l,(b[0]-a[0])/l];};
  // the ground as the elevation model has it: on the line, and SIDE metres to both sides (what the ridge is cut down to)
  const g0=[],base=[];let wetN=0;for(let i=0;i<line.length;i++){const [x,z]=line[i],[nx,nz]=normal(i);if(wet(x,z))wetN++;g0.push(ground(x,z));base.push([ground(x+nx*DRY_DECK.SIDE,z+nz*DRY_DECK.SIDE),ground(x-nx*DRY_DECK.SIDE,z-nz*DRY_DECK.SIDE)]);}
  if(wetN>DRY_DECK.WET*line.length||!g0.every(Number.isFinite)||!base.every(b=>b.every(Number.isFinite)))continue;
  const hA=g0[0],hB=g0.at(-1),on=t=>hA+(hB-hA)*t/L,high=[];for(let i=0;i<line.length;i++)if(g0[i]-Math.max(...base[i])>=DRY_DECK.RIDGE)high.push(i);
  if(high.length<DRY_DECK.SHARE*line.length)continue;
  const off=high.map(i=>Math.abs(g0[i]-on(cum[i]))).sort((a,b)=>a-b);if(off[Math.floor(off.length/2)]>DRY_DECK.FIT)continue; // not a level deck between its ends (an arch, a ramp): left as it was
  // where it stands over the ground: from the first to the last place the line between its ends is RIDGE over the ground beside it
  let s0=-1,s1e=-1;for(let i=0;i<line.length;i++)if(on(cum[i])-Math.max(...base[i])>=DRY_DECK.RIDGE){if(s0<0)s0=cum[i];s1e=cum[i];}
  // along the line: the distance from its start and the signed distance to its left, of the point nearest (x,z)
  const along=(x,z)=>{let best=Infinity,sb=0,lat=0;for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l2)),px=a[0]+dx*t,pz=a[1]+dz*t,q=(x-px)**2+(z-pz)**2;if(q<best){best=q;sb=cum[i-1]+(cum[i]-cum[i-1])*t;lat=(-(dz)*(x-px)+dx*(z-pz))/Math.sqrt(l2);}}return [sb,lat];};
  const heightAt=(x,z)=>{const h=on(along(x,z)[0]),g=ground(x,z);return Math.max(h,(Number.isFinite(g)?g:-Infinity)+DRY_DECK.LIE);}; /* on its banks it lies on the ground, over the paving beside it (drawn up to .085 over the ground) */
  const w=DRY_DECK.WIDTH/2,left=line.map((p,i)=>{const [nx,nz]=normal(i);return [p[0]+nx*w,p[1]+nz*w];}),right=line.map((p,i)=>{const [nx,nz]=normal(i);return [p[0]-nx*w,p[1]-nz*w];}).reverse(),ring=[...left,...right];
  const bbox=ring.reduce((b,[x,z])=>[Math.min(b[0],x),Math.min(b[1],z),Math.max(b[2],x),Math.max(b[3],z)],[Infinity,Infinity,-Infinity,-Infinity]);
  out.push({deck:d,dry:true,rings:[ring],bbox,heightAt,top:Math.max(hA,hB),caps:[[line[0][0],line[0][1],hA,0],[line.at(-1)[0],line.at(-1)[1],hB,1]],ramp:1e-3,centre:line,name:d.name||'',kind:d.kind||'',
   line,cum,base,side:DRY_DECK.SIDE,span:[s0,s1e],level:[hA,hB],along,look:DRY_DECK.look});}
 return out;
}
// City-model parts under a dry deck that reach its underside: [part, ceiling]. A part whose centre is within UNDER
// metres of the deck's edge, where the deck stands 3 m or more over the ground, is under the bridge, and nothing under a
// bridge is higher than its underside (ceiling: the underside less 0.3 m). A part that is (`height` over the ground at its
// centre) has the bridge scanned in with it: under Langeliniebroen a white shed stood 6.6 m tall, a fin of it up through
// the railing, its south side a wedge. main.js hides such a part and draws its footprints as plain sheds.
export function partsUnderDecks(decks,parts,ground=()=>0){const out=[];
 for(const d of decks||[]){if(!d.along||!d.span)continue;const reach=DRY_DECK.WIDTH/2+DRY_DECK.UNDER,depth=d.look?.depth??1;
  for(const p of parts||[]){const bb=p.bbox;if(!bb||bb[2]<d.bbox[0]-reach||bb[0]>d.bbox[2]+reach||bb[3]<d.bbox[1]-reach||bb[1]>d.bbox[3]+reach)continue;
   const x=(bb[0]+bb[2])/2,z=(bb[1]+bb[3])/2,[s,lat]=d.along(x,z);if(Math.abs(lat)>reach||s<d.span[0]||s>d.span[1])continue;
   const g=ground(x,z),top=d.heightAt(x,z)-depth-.3;if(top-g<2.7||g+(p.height||0)<=top)continue;out.push([p,top]);}}
 return out;}
export function buildRaisedDecks(list,{ground=()=>0,color='#c9522c',slab='#cfcac0',steel='#8e969b',depth=.5,pier=14,clear=null}={}){ // clear(x,z): a pier may stand there (not on a carriageway)
 const pos=[],col=[],push=(c,...v)=>{for(const p of v){pos.push(p[0],p[1],p[2]);col.push(...c);}},rail=linear(steel),UP=new THREE.Vector3(0,1,0),top0=linear(color),under0=linear(slab),side0=shade(linear(slab),.85),depth0=depth;
 const solid=(g,c)=>{const p=g.toNonIndexed().attributes.position;for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));col.push(...c);}g.dispose();};
 const beam=(a,b,w,h,c)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),l=A.distanceTo(B);if(l<.01)return;const g=new THREE.BoxGeometry(w,h,l),m=new THREE.Matrix4().lookAt(B,A,Math.abs(B.x-A.x)+Math.abs(B.z-A.z)<1e-3?new THREE.Vector3(1,0,0):UP);m.setPosition(A.add(B).multiplyScalar(.5));g.applyMatrix4(m);solid(g,c);};
 for(const d of list){const h=(x,z)=>d.heightAt(x,z);const r=openRing(d.rings[0]),flat=r.flat(),ids=earcut(flat);
  const L=d.look||{},top=L.color?linear(L.color):top0,under=L.under?linear(L.under):under0,side=L.side?linear(L.side):side0,depth=L.depth??depth0; // a deck's own look (findDryDecks), else the cycle deck's
  const tri=(a,b,c)=>{const l=[[a,b],[b,c],[c,a]].map(([p,q])=>Math.hypot(p[0]-q[0],p[1]-q[1])),k=l.indexOf(Math.max(...l));
   if(l[k]>2.5){const [p,q,o]=[[a,b,c],[b,c,a],[c,a,b]][k],m=[(p[0]+q[0])/2,(p[1]+q[1])/2];tri(p,m,o);tri(m,q,o);return;}
   push(top,...[a,b,c].map(v=>[v[0],h(v[0],v[1]),v[1]]));push(under,...[a,c,b].map(v=>[v[0],h(v[0],v[1])-depth,v[1]]));};
  for(let i=0;i<ids.length;i+=3)tri(r[ids[i]],r[ids[i+1]],r[ids[i+2]]);
  for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/1.8));
   for(let k=0;k<n;k++){const p=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n],q=[a[0]+(b[0]-a[0])*(k+1)/n,a[1]+(b[1]-a[1])*(k+1)/n],hp=h(...p),hq=h(...q);
    push(side,[p[0],hp,p[1]],[q[0],hq,q[1]],[q[0],hq-depth,q[1]],[p[0],hp,p[1]],[q[0],hq-depth,q[1]],[p[0],hp-depth,p[1]]); // the slab's edge
    if(hp-ground(...p)<.6||hq-ground(...q)<.6)continue; // its ends, where it comes down to the ground: open
    beam([p[0],hp+1.1,p[1]],[q[0],hq+1.1,q[1]],.06,.06,rail);beam([p[0],hp+.55,p[1]],[q[0],hq+.55,q[1]],.04,.04,rail);beam([p[0],hp,p[1]],[p[0],hp+1.1,p[1]],.05,.05,rail);}}
  const P=L.pier,every=P?.every??pier;let run=every/2;for(let i=1;i<d.centre.length;i++){const a=d.centre[i-1],b=d.centre[i];run+=Math.hypot(b[0]-a[0],b[1]-a[1]);if(run<every)continue;const hh=h(...b)-depth,g=ground(...b);if(hh-g<1.6||clear&&!clear(b[0],b[1]))continue;run=0;
   const p=new THREE.BoxGeometry(P?.w??.6,hh-g+.3,P?.t??.6);if(P)p.rotateY(Math.atan2(-(b[1]-a[1]),b[0]-a[0])+Math.PI/2); /* a broad pier stands across the deck */p.translate(b[0],(hh+g-.3)/2,b[1]);solid(p,P?.color?linear(P.color):side);}}
 if(!pos.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return g;
}
