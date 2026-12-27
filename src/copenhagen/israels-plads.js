// Israels Plads, the square south of Torvehallerne (docs/places/israels-plads.md).
//
// "also work on israel plads, this is not how it looks like irl. It has a football court, some concrete steps, the
// benches go in a circle around the trees, etc. Pls check" (Daniel, 27 Dec 2026). The game had a flat paved square with
// the court as a round lawn, four goals in the grass, the register's benches in ones and twos by the trees' places and
// four white huts. In reality (GeoDanmark's orthophoto for every position here, street views and a visitor's panorama
// for the look, the architects' own description): a granite floor folded up at two opposite corners into sitting
// steps, a ball court in a cage of slim steel bars inside a dark rubber ring, a small skating bowl, twelve trees each in
// a round hole with a round bench on its rim, a creek with stepping stones, four glass stair houses over the car park.
//
// The court and the bowl are the map's own outlines (the pack's two pitches), the trees the map's trees. The ring, the
// cage and the folds are read off the orthophoto. A fold is walked: its top is a raised deck (terrain.js), which the
// player comes onto at its foot and rides, step by step; the elevation model's smoothed mound under it is levelled
// first (main.js levelGround), so the floor's own paving lies flat under the fold.
import * as THREE from 'three';

export const PLADS={
 court:'osm-way-370486632',bowl:'osm-way-370486630',houses:['osm-way-160725801','osm-way-160725802','osm-way-160725803','osm-way-160728394'],
 // the city model's round block 4.5 m high at (-529,-304): the car park's ramp, which lies under the west fold
 buried:{building:'model-kk--529--304-0',part:'kk--529--304'},
 // the dark ring's outer edge and the cage's line, game metres, to about 1.5 m
 ring:[[-466.6,-356.9],[-460.1,-359.3],[-453.7,-360.2],[-446.6,-359.0],[-440.8,-354.7],[-436.8,-347.0],[-435.3,-338.1],[-435.2,-330.9],[-437.2,-323.1],[-440.0,-315.2],[-444.8,-307.5],[-452.8,-299.1],[-459.3,-297.9],[-466.4,-299.4],[-473.3,-303.4],[-479.4,-309.3],[-484.6,-316.7],[-487.7,-325.7],[-487.0,-332.8],[-483.8,-339.8],[-478.3,-346.7],[-472.4,-352.8]],
 cage:[[-485.1,-330.3],[-482.2,-339.7],[-477.5,-345.9],[-471.0,-349.5],[-463.7,-350.7],[-453.4,-349.4],[-445.6,-345.8],[-440.4,-338.4],[-439.2,-331.1],[-440.9,-321.7],[-445.7,-313.9],[-453.9,-309.6],[-463.6,-307.7],[-471.4,-309.7],[-478.3,-314.8],[-482.7,-322.2]],
 gates:[[-475,-312.4],[-446.5,-345.2],[-463.7,-350.7]],gate:2.8, // a way in where the map's footway crosses the cage's line, one across the court from it, one towards the halls
 fence:{h:3.2,bars:.2,post:3.2,step:1,thick:.2},
 hoops:[[-474.8,-319.2],[-447.2,-336.8]], // the register's two goals on the court's long line: a basket over each
 lift:{ring:.085,court:.095,line:.105,gravel:.08,creek:.07},
 colour:{rubber:'#45484b',court:'#cbc4b2',line:'#f4f1e8',concrete:'#d6d1c4',rim:'#b9b4a6',granite:'#c9c6bd',joint:'#aeaba2',riser:'#b0ada4',corten:'#7a4a32',steel:'#2c3033',bar:'#8d9396',gravel:'#8a7862',wood:'#a27d52',base:'#55585a',water:'#7fa3b3',stone:'#dedad0',dark:'#15171a',glass:'#6f8793',board:'#f1efe8',hoop:'#d8622a'},
 // the twelve trees' places (each is a tree of the map's, to half a metre)
 planters:[[-472.6,-391.0],[-486.2,-382.7],[-467.5,-369.3],[-485.1,-364.0],[-501.9,-358.3],[-488.7,-350.0],[-506.0,-342.2],[-502.4,-322.5],[-483.0,-290.8],[-500.1,-284.6],[-441.9,-370.2],[-473.2,-285.2]],
 planter:{r:2.05,seat:.5,h:.45,snap:3,clear:1.9,sides:20},
 // A fold: the floor rises from the street's edge (tip to street) to a crest (tip to crest) and comes down to the floor
 // again in sitting steps (crest to low). height: the crest's end over the floor. datum: a point of level ground beside it.
 // The crests are the elevation model's own ridges (west: from the tip to its top at (-525,-300) and its drop at z -289;
 // east: its top at (-422,-356), its drop at z -369). Real heights are near 2.6 and 1.8 m; none is over 2.25 m here, so
 // that neither a car nor a walker has headroom under one (terrain.js deckBlocks).
 folds:[
  {id:'west',tip:[-512.3,-353.6],low:[-516.6,-289.5],crest:[-526.45,-289.5],street:[[-548,-303]],height:2.2,steps:6,datum:[-505,-330],mouth:[.03,.2]},
  {id:'east',tip:[-426.5,-343],low:[-430.5,-372.5],crest:[-423.5,-368],street:[[-408.5,-359.7]],height:1.8,steps:5,datum:[-404,-350]}],
 foldBase:.05,slab:2.4,rail:{h:1.1,from:.5,every:1.6},level:{margin:9},
 // The creek: the map's own water along the foot of the west steps, from the fold's tip to the park, where it falls
 // to the lake. A sheet of water on the floor here, not a pool: main.js takes it out of the waters (takePladsCreek).
 creek:{water:'osm-way-1075550980',from:[-510.4,-326],to:[-510.3,-272],stones:11,r:[.5,.68],h:[.2,.46],aside:.55},
 house:{h:3,roof:.14,over:.12,post:.1,core:.45}};

const cross=(ax,az,bx,bz)=>ax*bz-az*bx;
// p's weights in the triangle a, b, c
function bary(p,a,b,c){const d=cross(b[0]-a[0],b[1]-a[1],c[0]-a[0],c[1]-a[1]);if(!d)return null;const wb=cross(p[0]-a[0],p[1]-a[1],c[0]-a[0],c[1]-a[1])/d,wc=cross(b[0]-a[0],b[1]-a[1],p[0]-a[0],p[1]-a[1])/d;return [1-wb-wc,wb,wc];}
const within=w=>!!w&&w[0]>=-1e-9&&w[1]>=-1e-9&&w[2]>=-1e-9;
export function inRing(x,z,ring){let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xa,za]=ring[i],[xb,zb]=ring[j];if((za>z)!==(zb>z)&&x<(xb-xa)*(z-za)/(zb-za)+xa)c=!c;}return c;}

// A fold's outline and its height over the floor at a point of it: on the steps the step's own top (step k of n, every
// step rising along the crest with it, so the steps fan out from the tip), on the other side the plane up to the crest.
export function foldFrame(F){
 const T=F.tip,L=F.low,C=F.crest,S=F.street,n=F.steps,outline=[T,L,C,...S];
 const heightAt=(x,z)=>{const p=[x,z],w=bary(p,T,L,C);
  if(within(w)){const s=w[1]+w[2],f=s>1e-9?w[2]/s:0,k=Math.min(n,Math.floor(f*n+1e-9)+1);return F.height*s*k/n;}
  let prev=C;for(const q of S){const v=bary(p,T,prev,q);if(within(v))return prev===C?F.height*v[1]:0;prev=q;}
  return 0;};
 return {...F,outline,heightAt,base:i=>[L[0]+(C[0]-L[0])*i/n,L[1]+(C[1]-L[1])*i/n]}; // base(i): the steps' far ends, 0 at the floor's side, n at the crest
}
export const pladsFolds=(P=PLADS)=>P.folds.map(foldFrame);
// Height of a fold over the floor at a point (0 off the folds).
export function foldHeightAt(x,z,folds=pladsFolds()){for(const F of folds)if(inRing(x,z,F.outline))return F.heightAt(x,z);return 0;}
// The folds as raised decks for terrain.js (addRaisedDecks): the outline, and the deck's height at a point of it.
export function pladsDecks(groundAt,P=PLADS){return pladsFolds(P).map(F=>{const y=(groundAt(F.datum[0],F.datum[1])||0)+P.foldBase;return {id:'israels-plads-'+F.id,rings:[F.outline],heightAt:(x,z)=>y+F.heightAt(x,z),floor:true};});}

// main.js, before the sea and the ground are made: the creek is no water to sail, swim or sink the ground for.
// -> the creek's outline, kept on the data for createIsraelsPlads
export function takePladsCreek(data,P=PLADS){const i=(data?.water||[]).findIndex(w=>w.id===P.creek.water);if(i>=0)data.pladsCreek=data.water.splice(i,1)[0];return data?.pladsCreek||null;}
// main.js, before the houses are built: the four stair houses' mapped footprints are neither drawn nor solid as houses
// (they are drawn here, on the fold where one stands on a fold), nor is the ramp's round block under the west fold.
// -> the city model's parts not to draw
export function hidePladsHouses(buildings,P=PLADS){const out=[];for(const b of buildings||[]){if(P.houses.includes(b.id)){b.gone=true;out.push('kk-'+b.id);}else if(b.id===P.buried.building){b.gone=true;out.push(P.buried.part);}}return out;}

// The mapped furniture on the square (main-furniture.js): a bench by a tree's hole, on the court's ring or in the
// skating bowl or in the creek is left out (the round benches are built here, people sit on the ring itself, and the
// photo detections put benches in the bowl and in the water); a loose piece on a fold stands on the fold.
export function pladsFurniture(items,{loose=['bench','bin','bike-rack'],bowl=null,creek=null}={},P=PLADS){ // bowl, creek: the skating bowl's and the creek's outlines (the map's)
 const folds=pladsFolds(P),reach=P.planter.r+P.planter.seat+P.planter.clear,wet=(x,z)=>!!creek&&[[0,0],[1,0],[-1,0],[0,1],[0,-1]].some(([i,j])=>inRing(x+i,z+j,creek));let dropped=0,lifted=0;
 const out=items.filter(it=>{if(it.k==='bench'&&(P.planters.some(q=>Math.hypot(q[0]-it.x,q[1]-it.z)<reach)||inRing(it.x,it.z,P.ring)||bowl&&inRing(it.x,it.z,bowl)||wet(it.x,it.z))){dropped++;return false;}
  if(loose.includes(it.k)){const h=foldHeightAt(it.x,it.z,folds);if(h>.02){it.drop=P.foldBase+h;lifted++;}}return true;});
 return {items:out,dropped,lifted};
}

// A closed smooth line through points, every `step` metres: [[x,z,arc length]]
function smooth(points,step){const curve=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)),true,'centripetal'),len=curve.getLength(),n=Math.max(8,Math.round(len/step)),out=[];for(let i=0;i<n;i++){const p=curve.getPointAt(i/n);out.push([p.x,p.z,len*i/n]);}return {pts:out,len};}

// The folds' granite: slabs 2.4 m square with a joint between, as the floor round them is drawn
function slabTexture(colour,joint){if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle=colour;g.fillRect(0,0,128,128);g.fillStyle=joint;g.fillRect(0,0,128,2);g.fillRect(0,0,2,128);
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
function barsTexture(colour){if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=64;c.height=8;const g=c.getContext('2d');g.clearRect(0,0,64,8);g.fillStyle=colour;g.fillRect(25,0,14,8);
 const t=new THREE.CanvasTexture(c);t.wrapS=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}

// data: the pack (parks for the court and the bowl, trees, buildings for the stair houses); groundAt(x,z).
// -> {group, obstacles, count, hidden (the city model's parts not to draw)}
export function createIsraelsPlads(data,groundAt,P=PLADS){
 const group=new THREE.Group();group.name='Israels Plads';const lists=new Map(),get=k=>lists.get(k)||lists.set(k,[]).get(k),obstacles=[],C=P.colour,count={court:0,bowl:0,planters:0,bars:0,gates:0,folds:0,steps:0,creek:0,stones:0,houses:0,hoops:0};
 const tri=(k,a,b,c)=>get(k).push(...a,...b,...c),quad=(k,a,b,c,d)=>get(k).push(...a,...b,...c,...a,...c,...d),gy=(x,z)=>groundAt(x,z)||0;
 const solid=(kind,ring,height)=>{const xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);obstacles.push({id:`plads-${kind}-${obstacles.length}`,kind,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height});};
 const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r.slice();
 // a flat shape laid on the ground: its triangles split until no side is longer than `max`, every point at the ground's own height
 const surface=(k,ring,lift,max=3,holes=[])=>{const v2=([x,z])=>new THREE.Vector2(x,z),hs=holes.map(open),faces=THREE.ShapeUtils.triangulateShape(open(ring).map(v2),hs.map(h=>h.map(v2))),pts=[...open(ring),...hs.flat()],out=get(k); // holes: what another sheet covers is left out of this one
  const put=(a,b,c,depth)=>{const ab=Math.hypot(a[0]-b[0],a[1]-b[1]),bc=Math.hypot(b[0]-c[0],b[1]-c[1]),ca=Math.hypot(c[0]-a[0],c[1]-a[1]),m=Math.max(ab,bc,ca);
   if(depth<6&&m>max){const mid=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2];if(m===ab){const d=mid(a,b);put(a,d,c,depth+1);put(d,b,c,depth+1);}else if(m===bc){const d=mid(b,c);put(a,b,d,depth+1);put(a,d,c,depth+1);}else{const d=mid(c,a);put(a,b,d,depth+1);put(d,b,c,depth+1);}return;}
   for(const p of [a,b,c])out.push(p[0],gy(p[0],p[1])+lift,p[1]);};
  for(const [i,j,l] of faces)put(pts[i],pts[j],pts[l],0);};
 // a painted or laid band along a line, `w` wide
 const stripe=(k,line,w,lift,closed=false,max=2.5)=>{const n=line.length;for(let i=0;i<(closed?n:n-1);i++){const a=line[i],b=line[(i+1)%n],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<1e-6)continue;const nx=-(b[1]-a[1])/len*w/2,nz=(b[0]-a[0])/len*w/2,m=Math.max(1,Math.ceil(len/max));
   for(let s=0;s<m;s++){const p=[a[0]+(b[0]-a[0])*s/m,a[1]+(b[1]-a[1])*s/m],q=[a[0]+(b[0]-a[0])*(s+1)/m,a[1]+(b[1]-a[1])*(s+1)/m],V=(x,z)=>[x,gy(x,z)+lift,z];quad(k,V(p[0]-nx,p[1]-nz),V(q[0]-nx,q[1]-nz),V(q[0]+nx,q[1]+nz),V(p[0]+nx,p[1]+nz));}}};
 const arc=(cx,cz,r,a0,a1,n=24)=>Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return [cx+Math.cos(a)*r,cz+Math.sin(a)*r];});
 // an upright box on the ground or at a height: k, middle, half sizes along two level axes u and v, from y0 to y1
 const box=(k,c,u,v,hu,hv,y0,y1,top=true)=>{const K=(i,j,y)=>[c[0]+u[0]*i*hu+v[0]*j*hv,y,c[1]+u[1]*i*hu+v[1]*j*hv];for(const [[i0,j0],[i1,j1]] of [[[-1,-1],[1,-1]],[[1,-1],[1,1]],[[1,1],[-1,1]],[[-1,1],[-1,-1]]])quad(k,K(i0,j0,y0),K(i1,j1,y0),K(i1,j1,y1),K(i0,j0,y1));if(top)quad(k,K(-1,-1,y1),K(1,-1,y1),K(1,1,y1),K(-1,1,y1));};

 const parks=data?.parks||[],courtRing=parks.find(p=>p.id===P.court)?.rings?.[0],bowlRing=parks.find(p=>p.id===P.bowl)?.rings?.[0];
 // the ball court: the dark rubber ring, the pale court on it, its lines, the cage, a basket over each of the two goals on its long line
 if(courtRing?.length>5){const ring=open(courtRing),c=ring.reduce((t,q)=>[t[0]+q[0]/ring.length,t[1]+q[1]/ring.length],[0,0]);count.court++;
  surface('colour:'+C.rubber,P.ring,P.lift.ring,3,ring.every(q=>inRing(q[0],q[1],P.ring))?[ring]:[]);surface('colour:'+C.court,ring,P.lift.court); // the ring is not laid under the court: a centimetre apart and each cut into its own triangles, the dark sheet came through the pale one in black patches (seen on ship 208, from every side in another pattern)
  const e1=(()=>{const [a,b]=P.hoops,l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [(b[0]-a[0])/l,(b[1]-a[1])/l];})(),e2=[-e1[1],e1[0]],at=(s,t)=>[c[0]+e1[0]*s+e2[0]*t,c[1]+e1[1]*s+e2[1]*t],reach=(dx,dz)=>Math.max(...ring.map(q=>(q[0]-c[0])*dx+(q[1]-c[1])*dz));
  const L=C.line,lw=.08,ll=P.lift.line,a=Math.min(reach(e1[0],e1[1]),reach(-e1[0],-e1[1])),b=Math.min(reach(e2[0],e2[1]),reach(-e2[0],-e2[1]));
  stripe('colour:'+L,ring.map(q=>{const d=Math.hypot(q[0]-c[0],q[1]-c[1]);return [c[0]+(q[0]-c[0])*(1-.6/d),c[1]+(q[1]-c[1])*(1-.6/d)];}),lw,ll,true); // the line round the court
  stripe('colour:'+L,[at(0,-(b-.7)),at(0,b-.7)],lw,ll);stripe('colour:'+L,arc(c[0],c[1],1.8,0,Math.PI*2,28),lw,ll,true); // the halfway line and the middle circle
  for(const [n,h] of P.hoops.entries()){const side=((h[0]-c[0])*e1[0]+(h[1]-c[1])*e1[1])<0?-1:1,s0=((h[0]-c[0])*e1[0]+(h[1]-c[1])*e1[1]),K=(s,t)=>at(s0-side*s,t),ang=Math.atan2(-side*e1[1],-side*e1[0]);count.hoops++;
   stripe('colour:'+L,[K(0,-1.8),K(5.8,-1.8),K(5.8,1.8),K(0,1.8)],lw,ll);const ft=K(5.8,0);stripe('colour:'+L,arc(ft[0],ft[1],1.8,ang-Math.PI/2,ang+Math.PI/2,14),lw,ll); // the lane and its half circle
   const hp=K(1.2,0);stripe('colour:'+L,arc(hp[0],hp[1],6.75,ang-1.25,ang+1.25,26).filter(q=>inRing(q[0],q[1],ring)),lw,ll); // the three-point line
   // the basket: a post behind the goal, an arm, a board, a ring
   const post=K(-.9,0),g0=gy(post[0],post[1]),u=[-side*e1[0],-side*e1[1]],v=e2,S='colour:'+C.steel;box(S,post,u,v,.07,.07,g0,g0+3.6);box(S,[post[0]+u[0]*.75,post[1]+u[1]*.75],u,v,.75,.05,g0+3.3,g0+3.4);
   const bd=[post[0]+u[0]*1.5,post[1]+u[1]*1.5];box('colour:'+C.board,bd,u,v,.025,.9,g0+2.9,g0+3.95);
   const rc=[bd[0]+u[0]*.3,bd[1]+u[1]*.3],R=.23;for(let i=0;i<10;i++){const a0=i/10*Math.PI*2,a1=(i+1)/10*Math.PI*2,W=(aa,r,y)=>[rc[0]+Math.cos(aa)*r,g0+y,rc[1]+Math.sin(aa)*r];quad('colour:'+C.hoop,W(a0,R,3.05),W(a1,R,3.05),W(a1,R+.03,3.05),W(a0,R+.03,3.05));quad('colour:'+C.hoop,W(a0,R,3.02),W(a1,R,3.02),W(a1,R,3.05),W(a0,R,3.05));}}
  // the cage: slim bars close together on a smooth line through the read points, open at the gates
  {const F=P.fence,{pts,len}=smooth(P.cage,F.step),n=pts.length,shut=i=>!P.gates.some(g=>Math.hypot(g[0]-(pts[i][0]+pts[(i+1)%n][0])/2,g[1]-(pts[i][1]+pts[(i+1)%n][1])/2)<P.gate/2+F.step/2),pos=[],uv=[];let run=[];
   const close=()=>{if(run.length>1){for(let s=0;s+1<run.length;s+=3){const part=run.slice(s,Math.min(run.length,s+4)),ring=[];for(const [x,z,nx,nz] of part)ring.push([x+nx*F.thick/2,z+nz*F.thick/2]);for(const [x,z,nx,nz] of [...part].reverse())ring.push([x-nx*F.thick/2,z-nz*F.thick/2]);solid('fence',ring,F.h);}}run=[];};
   for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];if(!shut(i)){close();continue;}const l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l,ya=gy(a[0],a[1]),yb=gy(b[0],b[1]),u0=a[2]/F.bars,u1=(a[2]+l)/F.bars;
    pos.push(a[0],ya+.04,a[1],b[0],yb+.04,b[1],b[0],yb+F.h,b[1],a[0],ya+.04,a[1],b[0],yb+F.h,b[1],a[0],ya+F.h,a[1]);uv.push(u0,0,u1,0,u1,1,u0,0,u1,1,u0,1);count.bars+=Math.round(l/F.bars);
    quad('colour:'+C.bar,[a[0],ya+F.h-.03,a[1]],[b[0],yb+F.h-.03,b[1]],[b[0],yb+F.h+.03,b[1]],[a[0],ya+F.h+.03,a[1]]);quad('colour:'+C.bar,[a[0],ya+.04,a[1]],[b[0],yb+.04,b[1]],[b[0],yb+.1,b[1]],[a[0],ya+.1,a[1]]); // a rail at the top and one at the foot
    if(!run.length)run.push([a[0],a[1],nx,nz]);run.push([b[0],b[1],nx,nz]);
    if(Math.floor(a[2]/F.post)!==Math.floor((a[2]+l)/F.post)||run.length===2)box('colour:'+C.bar,[a[0],a[1]],[b[0]-a[0],b[1]-a[1]].map(q=>q/l),[nx,nz],.035,.035,ya,ya+F.h+.05,false);} // a stouter post every few metres and at a gate
   close();count.gates=P.gates.length;
   if(pos.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();const map=barsTexture(C.bar);
    const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial(map?{map,transparent:true,depthWrite:false,side:THREE.DoubleSide,roughness:.6,metalness:.3}:{color:C.bar,transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide}));m.name='Plads cage';m.renderOrder=1;group.add(m);}}}
 // the skating bowl: a pale concrete dish, its rim, a ring and a round island in the middle
 if(bowlRing?.length>5){const ring=open(bowlRing),c=ring.reduce((t,q)=>[t[0]+q[0]/ring.length,t[1]+q[1]/ring.length],[0,0]),scaled=f=>ring.map(q=>[c[0]+(q[0]-c[0])*f,c[1]+(q[1]-c[1])*f]);count.bowl++;
  surface('colour:'+C.concrete,ring,P.lift.court);stripe('colour:'+C.rim,ring,.3,P.lift.line,true);stripe('colour:'+C.rim,scaled(.5),.18,P.lift.line,true);surface('colour:'+C.rim,scaled(.14),P.lift.line);}
 // a tree's hole: brown gravel, and a round bench on its rim
 {const Q=P.planter,trees=data?.trees||[];for(const spot of P.planters){let c=spot,best=Q.snap;for(const t of trees){if(!t.p)continue;const d=Math.hypot(t.p[0]-spot[0],t.p[1]-spot[1]);if(d<best){best=d;c=t.p;}}
   const g0=gy(c[0],c[1]),n=Q.sides,W=(a,r,y)=>[c[0]+Math.cos(a)*r,g0+y,c[1]+Math.sin(a)*r],r0=Q.r,r1=Q.r+Q.seat,ring=[];count.planters++;
   for(let i=0;i<n;i++){const a0=i/n*Math.PI*2,a1=(i+1)/n*Math.PI*2;tri('colour:'+C.gravel,[c[0],g0+P.lift.gravel,c[1]],W(a0,r0,P.lift.gravel),W(a1,r0,P.lift.gravel));
    quad('colour:'+C.wood,W(a0,r0,Q.h),W(a1,r0,Q.h),W(a1,r1,Q.h),W(a0,r1,Q.h));quad('colour:'+C.wood,W(a0,r1,Q.h-.06),W(a1,r1,Q.h-.06),W(a1,r1,Q.h),W(a0,r1,Q.h));quad('colour:'+C.wood,W(a0,r0,Q.h-.06),W(a1,r0,Q.h-.06),W(a1,r0,Q.h),W(a0,r0,Q.h)); // the slats' top and edges
    quad('colour:'+C.base,W(a0,r1-.08,0),W(a1,r1-.08,0),W(a1,r1-.08,Q.h-.06),W(a0,r1-.08,Q.h-.06));quad('colour:'+C.base,W(a0,r0+.06,0),W(a1,r0+.06,0),W(a1,r0+.06,Q.h-.06),W(a0,r0+.06,Q.h-.06));ring.push([c[0]+Math.cos(a0)*r1,c[1]+Math.sin(a0)*r1]);}
   solid('bench',ring.filter((_,i)=>i%2===0),Q.h);}}
 // the two folds
 const folds=pladsFolds(P);
 for(const F of folds){const y0=gy(F.datum[0],F.datum[1])+P.foldBase,T=F.tip,Cr=F.crest,S=F.street,n=F.steps,H=F.height,V=(p,h)=>[p[0],y0+h,p[1]],G=p=>[p[0],Math.min(gy(p[0],p[1]),y0)-.02,p[1]],g='colour:'+C.granite;count.folds++;
  // the plane from the street's edge up to the crest
  let prev=Cr;for(const q of S){tri(g,V(T,0),V(prev,prev===Cr?H:0),V(q,0));prev=q;}
  // the steps: each a wedge from the tip, its top rising with the crest
  for(let k=1;k<=n;k++){const a=F.base(k-1),b=F.base(k),h=H*k/n,h0=H*(k-1)/n;count.steps++;tri(g,V(T,0),V(a,h),V(b,h));tri('colour:'+C.riser,V(T,0),V(a,h0),V(a,h));quad('colour:'+C.riser,G(a),G(b),V(b,h),V(a,h));} // top, riser, and the step's far end
  // the far end of the plane: a rust-coloured wall from the ground to the fold, a railing on it where it stands half a metre or more over the ground beside it; and the edge along the street
  const over=p=>Math.max(0,y0-G(p)[1]-.02-P.foldBase); // how far the street's own ground lies under the square's floor there
  const wall=(a,b,ha,hb,rail)=>{const m=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));for(let i=0;i<m;i++){const p=[a[0]+(b[0]-a[0])*i/m,a[1]+(b[1]-a[1])*i/m],q=[a[0]+(b[0]-a[0])*(i+1)/m,a[1]+(b[1]-a[1])*(i+1)/m],hp=ha+(hb-ha)*i/m,hq=ha+(hb-ha)*(i+1)/m;
    quad('colour:'+C.corten,G(p),G(q),V(q,hq+.03),V(p,hp+.03));
    if(rail&&Math.min(hp+over(p),hq+over(q))>=P.rail.from){const R=P.rail,S2='colour:'+C.steel,l=Math.hypot(q[0]-p[0],q[1]-p[1]),u=[(q[0]-p[0])/l,(q[1]-p[1])/l];quad(S2,V(p,hp+R.h-.05),V(q,hq+R.h-.05),V(q,hq+R.h),V(p,hp+R.h));quad(S2,V(p,hp+R.h*.5-.02),V(q,hq+R.h*.5-.02),V(q,hq+R.h*.5+.02),V(p,hp+R.h*.5+.02));box(S2,p,u,[-u[1],u[0]],.025,.025,y0+hp,y0+hp+R.h,false);}}};
  wall(Cr,S[0],H,0,true);wall(S.at(-1),T,0,0,true);for(let i=0;i+1<S.length;i++)wall(S[i],S[i+1],0,0,true); // along the street too, where the pavement lies half a metre or more under the fold's edge (Rømersgade: 0.8 to 1.2 m, and no rail: seen on ship 208)
  if(F.mouth){const [f0,f1]=F.mouth,a=Cr,b=S[0],p=[a[0]+(b[0]-a[0])*f0,a[1]+(b[1]-a[1])*f0],q=[a[0]+(b[0]-a[0])*f1,a[1]+(b[1]-a[1])*f1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=(b[1]-a[1])/l*.03,nz=-(b[0]-a[0])/l*.03,top=Math.max(.6,H*(1-f1)-.35),O=(r,y)=>[r[0]+nx,y,r[1]+nz],O2=(r,y)=>[r[0]-nx,y,r[1]-nz];
   for(const K of [O,O2])quad('colour:'+C.dark,K(p,G(p)[1]),K(q,G(q)[1]),K(q,y0+top),K(p,y0+top));} // the way down to the car park, in under the fold
 }
 // the creek along the foot of the west steps, and the stepping stones beside it
 {const K=P.creek,a=K.from,b=K.to,l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/l,(b[1]-a[1])/l],v=[-u[1],u[0]],water=(data?.pladsCreek||(data?.water||[]).find(w=>w.id===K.water))?.rings?.[0];
  if(water?.length>3){surface('water',water,P.lift.creek,2.5);count.creek=1;}
  for(let i=0;i<K.stones;i++){const s=l*(i+.5)/K.stones,side=i%2?1:-1,f=(Math.sin(i*12.9898)*43758.5453)%1,rnd=f<0?f+1:f,r=K.r[0]+(K.r[1]-K.r[0])*rnd,h=K.h[0]+(K.h[1]-K.h[0])*(1-rnd),c=[a[0]+u[0]*s+v[0]*side*K.aside,a[1]+u[1]*s+v[1]*side*K.aside],g0=gy(c[0],c[1]),W=(aa,rr,y)=>[c[0]+Math.cos(aa)*rr,g0+y,c[1]+Math.sin(aa)*rr];count.stones++;
   for(let j=0;j<14;j++){const a0=j/14*Math.PI*2,a1=(j+1)/14*Math.PI*2;quad('colour:'+C.stone,W(a0,r,0),W(a1,r,0),W(a1,r,h),W(a0,r,h));tri('colour:'+C.stone,[c[0],g0+h,c[1]],W(a0,r,h),W(a1,r,h));}}}
 // the four stair houses: dark steel and glass, a core inside, a flat roof
 const hidden=[];
 for(const b of (data?.buildings||[]).filter(q=>P.houses.includes(q.id)&&q.rings?.[0]?.length>3)){const ring=open(b.rings[0]),c=ring.reduce((t,q)=>[t[0]+q[0]/ring.length,t[1]+q[1]/ring.length],[0,0]),U=P.house,S2='colour:'+C.steel;hidden.push('kk-'+b.id);count.houses++;
  let best=0,u=[1,0];for(let i=0;i<ring.length;i++){const p=ring[i],q=ring[(i+1)%ring.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l>best){best=l;u=[(q[0]-p[0])/l,(q[1]-p[1])/l];}}
  const v=[-u[1],u[0]],ext=(d)=>Math.max(...ring.map(q=>Math.abs((q[0]-c[0])*d[0]+(q[1]-c[1])*d[1]))),hu=ext(u),hv=ext(v),fold=foldHeightAt(c[0],c[1],folds),F=folds.find(f=>inRing(c[0],c[1],f.outline)),g0=F?gy(F.datum[0],F.datum[1])+P.foldBase+fold:gy(c[0],c[1])+.05;
  box('glass',c,u,v,hu,hv,g0+.12,g0+U.h,false);box(S2,c,u,v,hu,hv,g0,g0+.12,false);box(S2,c,u,v,hu+U.over,hv+U.over,g0+U.h,g0+U.h+U.roof);box('colour:'+C.base,c,u,v,hu*U.core,hv*U.core,g0,g0+U.h-.02,false);
  for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1],[0,-1],[0,1]])box(S2,[c[0]+u[0]*i*(hu-.01)+v[0]*j*(hv-.01),c[1]+u[1]*i*(hu-.01)+v[1]*j*(hv-.01)],u,v,U.post/2,U.post/2,g0,g0+U.h,false);
  solid('house',[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[c[0]+u[0]*i*hu+v[0]*j*hv,c[1]+u[1]*i*hu+v[1]*j*hv]),U.h);}
 const flat=(color,roughness=.85)=>new THREE.MeshStandardMaterial({color,roughness,side:THREE.DoubleSide});
 for(const [k,list] of lists){if(!list.length)continue;const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(list,3));geometry.computeVertexNormals();const colon=k.indexOf(':'),glass=k==='glass',water=k==='water',slabs=k==='colour:'+C.granite?slabTexture(C.granite,C.joint):null;
  if(slabs){const uv=new Float32Array(list.length/3*2);for(let i=0,j=0;i<list.length;i+=3,j+=2){uv[j]=list[i]/P.slab;uv[j+1]=list[i+2]/P.slab;}geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));}
  const m=new THREE.Mesh(geometry,glass?new THREE.MeshStandardMaterial({color:C.glass,roughness:.1,metalness:.2,transparent:true,opacity:.45,depthWrite:false,side:THREE.DoubleSide}):water?new THREE.MeshStandardMaterial({color:C.water,roughness:.12,metalness:.15,side:THREE.DoubleSide}):slabs?new THREE.MeshStandardMaterial({map:slabs,roughness:.85,side:THREE.DoubleSide}):flat(k.slice(colon+1)));m.name=glass?'Plads glass':water?'Plads creek':'Plads '+k.slice(colon+1);m.castShadow=!glass&&!water;m.receiveShadow=true;if(glass)m.renderOrder=2;group.add(m);}
 return {group,obstacles,count,hidden,folds};
}
