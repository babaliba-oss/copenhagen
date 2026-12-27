import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {produceBatch} from './market-produce.js';

// Kultorvet, the square between the pedestrian Frederiksborggade and Købmagergade (docs/places/kultorvet.md).
// "work on that market next, before the round tower. In reality looks v different now. There's a flower shop, statue,
// etc" (Daniel, 27 Dec 2026). The game had bare pale paving with the city model's round tower on it.
//
// What stands here, each read off GeoDanmark's spring orthophoto of 2026 (looked up in photo spheres of Nov 2023 and
// Aug 2016, nothing copied from them):
//   the fountain    a round floor of ringed stone with small jets, a wide stone rim people sit on, a line in the
//                   paving round it
//   the stall       flowers and fruit under cream parasols at the corner where the pedestrian street comes in
//   the lamp        a tall mast with two tiers of lamps
//   round benches   at the trees that have one
// The old kiosk with the copper roof is a bar drawn by station.js (stations.json `bars`), the statue (Hyldemor: an old
// couple on a bench) a monument (monuments.js kind `bench`), the cafés' tables are in cafes.json.
export const KULTORVET={
 fountain:{at:[-113.9,-274.1],floor:6.2,rim:[6.3,7.3,.45],line:[8.75,8.95],rings:7,rise:.1,sides:48,
  jets:[[2.1,5,.55],[4.2,9,.4]],                                                 // [radius, how many, height]
  sitters:[.2,.55,.9,1.75,2.1,2.5,3.3,3.65,4.4,4.75,5.1,5.75,6.05],seat:{hipY:.47,hipZ:.04,crank:0,crankR:0,crankY:0,crankZ:-.4,barX:.13,barY:.58,barZ:-.2,seated:true,lean:.05}},
 // the stall: blocks of square parasols [x0, z0, across, deep] with a table under each row; the flowers stand on the ground
 stall:{parasol:[3.3,2.25,.62],blocks:[[-144.4,-298.6,2,2],[-136.6,-296.6,1,2]],table:[2.7,.78,.85],crate:[.6,.4],
  fruit:['red apples','oranges','lemons','pears','green apples','clementines','bananas','strawberries','tomatoes','peppers'],
  flowers:{at:[-147.2,-304.4],size:[2.6,3.2],step:.36,colours:['#d94f7a','#e8b53a','#f1ede4','#c8402f','#8a5fb5','#e58a3a','#e06aa0','#f3d36b']}},
 lamp:{at:[-109.9,-293.6],h:9.2,tiers:[[8.6,4,.9],[6.9,4,.7]],pole:5},              // tiers: [height, lamps, arm]; pole: a mapped pole this near is the same mast
 benches:{at:[[-123.6,-293.2],[-97.9,-284.4]],snap:3,r:[.85,1.5],h:.44}, // the city's two Robinias (its tree register)
 colour:{rim:'#bdb7aa',floorA:'#7c675a',floorB:'#a39485',line:'#6b6860',water:'#9fc3d2',canvas:'#efe9da',pole:'#3a3d40',wood:'#8a6a48',bench:'#7a3b2c',mast:'#2f3336',glow:'#f6e7b8'},
};
const facing=(dx,dz)=>Math.atan2(-dx,-dz); // a body's way is (-sin h, -cos h)
const circle=(x,z,r,n)=>{const o=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2;o.push([x+Math.cos(a)*r,z+Math.sin(a)*r]);}return o;};
const rect=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];

// What of the place walkers and mapped furniture keep clear of: the fountain out to its rim, the stall's blocks, the flowers.
export function kultorvetRings(K=KULTORVET){
 const [fx,fz]=K.fountain.at,S=K.stall,[pw]=S.parasol,F=S.flowers;
 return [circle(fx,fz,K.fountain.rim[1]+.35,24),...S.blocks.map(([x,z,nx,nz])=>rect(x-.2,z-.2,x+nx*pw+.2,z+nz*pw+.2)),rect(F.at[0]-.2,F.at[1]-.2,F.at[0]+F.size[0]+.2,F.at[1]+F.size[1]+.2)];
}
const inRing=(r,x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z)&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])c=!c;return c;};
// Mapped street furniture that stands in the fountain or the stall, and the pole the survey has where the mast stands, are not set out.
export function kultorvetFurniture(items,K=KULTORVET){
 const rings=kultorvetRings(K),[lx,lz]=K.lamp.at;let n=0;
 for(let i=items.length-1;i>=0;i--){const it=items[i];if(!Number.isFinite(it?.x)||!Number.isFinite(it?.z))continue;
  if(rings.some(r=>inRing(r,it.x,it.z))||(it.k==='pole'||it.k==='lamp')&&Math.hypot(it.x-lx,it.z-lz)<K.lamp.pole){items.splice(i,1);n++;}}
 return n;
}

// data: the city's (trees: a round bench goes to the mapped tree nearest each place in `benches`); groundAt(x,z).
// -> {group, obstacles, people (records for createInstancedPeople), rings (kultorvetRings), count}
export function createKultorvet(data,groundAt=()=>0,{coarse=false}={},K=KULTORVET){
 const group=new THREE.Group();group.name='Kultorvet';const parts=new Map(),put=(k,g)=>{(parts.get(k)||parts.set(k,[]).get(k)).push(g.index?g.toNonIndexed():g);},obstacles=[],people=[],C=K.colour,count={jets:0,sitters:0,parasols:0,crates:0,buckets:0,benches:0,lamps:0};
 const solid=(id,kind,ring,height)=>{const xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);obstacles.push({id:`kultorvet-${id}`,kind,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height});};
 const gy=(x,z)=>groundAt(x,z)||0;
 // ---- the fountain
 {const F=K.fountain,[cx,cz]=F.at,g=gy(cx,cz),[r0,r1,h]=F.rim,n=F.sides;
  // the floor: rings of two stones, rising a little toward the rim
  for(let i=0;i<F.rings;i++){const a=F.floor*i/F.rings,b=F.floor*(i+1)/F.rings,ya=g+.03+F.rise*i/F.rings,yb=g+.03+F.rise*(i+1)/F.rings,pos=[];
   for(let k=0;k<n;k++){const t0=k/n*Math.PI*2,t1=(k+1)/n*Math.PI*2,p=(r,t,y)=>[cx+Math.cos(t)*r,y,cz+Math.sin(t)*r];pos.push(...p(a,t0,ya),...p(b,t1,yb),...p(b,t0,yb));if(a>0)pos.push(...p(a,t0,ya),...p(a,t1,ya),...p(b,t1,yb));}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();put(i%2?'floorB':'floorA',geo);}
  // a strip between the floor and the rim, the rim itself (a seat), and the line in the paving round it
  const band=(k,ra,rb,ya,yb)=>{const pos=[];for(let i=0;i<n;i++){const t0=i/n*Math.PI*2,t1=(i+1)/n*Math.PI*2,p=(r,t,y)=>[cx+Math.cos(t)*r,y,cz+Math.sin(t)*r];pos.push(...p(ra,t0,ya),...p(rb,t1,yb),...p(rb,t0,yb),...p(ra,t0,ya),...p(ra,t1,ya),...p(rb,t1,yb));}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();put(k,geo);};
  band('floorA',F.floor,r0,g+.03+F.rise,g+.03+F.rise);band('rim',r0,r0,g+.03+F.rise,g+h);band('rim',r0,r1,g+h,g+h);band('rim',r1,r1,g+h,g-.2);band('line',F.line[0],F.line[1],g+.012,g+.012);
  // small jets in two rings, and the wet floor
  for(const [r,m,jh] of F.jets)for(let i=0;i<m;i++){const t=(i+.37*r)/m*Math.PI*2,x=cx+Math.cos(t)*r,z=cz+Math.sin(t)*r,y=g+.05+F.rise*r/F.floor,j=new THREE.CylinderGeometry(.018,.045,jh,6,1,true);j.translate(x,y+jh/2,z);put('water',j);const s=new THREE.CircleGeometry(.3,10);s.rotateX(-Math.PI/2);s.translate(x,y+.012,z);put('water',s);count.jets++;}
  solid('fountain','fountain',circle(cx,cz,r1+.05,24),h);
  // people on the rim, looking out over the square
  for(const t of F.sitters){const ox=Math.cos(t),oz=Math.sin(t),rr=(r0+r1)/2+.08;people.push({x:cx+ox*rr,z:cz+oz*rr,heading:facing(ox,oz),pose:'cycle',bike:F.seat,seated:true,walking:false,talkable:true,bench:true});count.sitters++;}}
 // ---- the stall: parasols, tables of fruit in crates, flowers in buckets on the ground
 const B=produceBatch();
 {const S=K.stall,[pw,ph,pr]=S.parasol,[tw,th,td]=S.table,[cw,cd]=S.crate;let seed=41;
  for(const [bn,[x0,z0,nx,nz]] of S.blocks.entries()){
   for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=x0+(i+.5)*pw,z=z0+(j+.5)*pw,g=gy(x,z);
    const canopy=new THREE.ConeGeometry(pw*.7071,pr,4,1,true);canopy.rotateY(Math.PI/4);canopy.translate(x,g+ph+pr/2,z);put('canvas',canopy);
    const pole=new THREE.CylinderGeometry(.03,.03,ph+pr*.6,6);pole.translate(x,g+(ph+pr*.6)/2,z);put('pole',pole);const foot=new THREE.BoxGeometry(.55,.07,.55);foot.translate(x,g+.035,z);put('pole',foot);count.parasols++;}
   // a table along each row of parasols (the long way across), its crates tilted toward the buyer's side
   for(let j=0;j<nz;j++){const len=nx*pw-.9,xm=x0+nx*pw/2,zm=z0+(j+.5)*pw+(j%2?-.55:.55),g=gy(xm,zm),top=new THREE.BoxGeometry(len,.05,td);top.translate(xm,g+th-.025,zm);put('wood',top);
    for(const sx of [-1,1])for(const sz of [-1,1]){const leg=new THREE.BoxGeometry(.06,th-.05,.06);leg.translate(xm+sx*(len/2-.1),g+(th-.05)/2,zm+sz*(td/2-.08));put('wood',leg);}
    const m=Math.max(1,Math.floor(len/(cw+.06))),step=len/m;for(let k=0;k<m;k++){const xc=xm-len/2+(k+.5)*step,name=S.fruit[(k+j*3+bn*5)%S.fruit.length];
     B.piece('box',[xc,g+th+.04,zm],0,[cw,.08,cd],C.wood);B.heap(name,{K:(a,o,dy)=>[xc+a,g+th+.085+dy,zm+o],a0:-cw/2+.03,a1:cw/2-.03,o0:-cd/2+.03,o1:cd/2-.03,yaw:0,seed:seed++,size:coarse?1.5:1,top:.4});count.crates++;}
    solid(`stall-${bn}-${j}`,'stall',rect(xm-len/2,zm-td/2,xm+len/2,zm+td/2),th);
    // the seller behind the first table of the first block, a buyer before every other table
    if(bn===0&&j===0)people.push({x:xm+.4,z:zm+td/2+.55,heading:facing(0,-1),walking:false,pose:'chat',talkable:true,staff:true});
    if((j+bn)%2===0)people.push({x:xm-.7+bn*.9,z:zm+(j%2?1:-1)*(td/2+.6),heading:facing(0,j%2?-1:1),walking:false,pose:j?'phone':'chat'});}}
  // flowers: rows of buckets, each row a step higher toward the back
  const F=S.flowers,[fx,fz]=F.at,[fw,fd]=F.size,cols=Math.floor(fw/F.step),rows=Math.floor(fd/F.step);let R=7;const rnd=()=>{R=(R*16807)%2147483647;return R/2147483647;};
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){if(coarse&&(i+j)%2)continue;const x=fx+(i+.5)*fw/cols,z=fz+(j+.5)*fd/rows,g=gy(x,z),lift=Math.floor((cols-1-i)/3)*.22,col=F.colours[(i*3+j*5+Math.floor(rnd()*3))%F.colours.length];
   if(lift>0&&j===0&&i%3===0){const st=new THREE.BoxGeometry(3*fw/cols,lift,fd);st.translate(fx+(i+1.5)*fw/cols,g+lift/2,fz+fd/2);put('wood',st);}
   B.piece('wheel',[x,g+lift+.15,z],0,[.11,.3,.11],'#4a4f52');B.piece('bead',[x,g+lift+.36,z],rnd()*6,[.13,.1,.13],'#3f7d4a');B.piece('head',[x,g+lift+.5,z],rnd()*6,[.16,.09,.16],col);count.buckets++;}
  solid('flowers','stall',rect(fx,fz,fx+fw,fz+fd),.9);people.push({x:fx+fw+.7,z:fz+fd*.4,heading:facing(-1,0),walking:false,pose:'chat'});}
 // ---- the lamp: a tall mast, two tiers of lamps on short arms
 {const L=K.lamp,[x,z]=L.at,g=gy(x,z),mast=new THREE.CylinderGeometry(.07,.13,L.h,8);mast.translate(x,g+L.h/2,z);put('mast',mast);const base=new THREE.CylinderGeometry(.22,.26,.5,8);base.translate(x,g+.25,z);put('mast',base);
  for(const [h,n,arm] of L.tiers)for(let i=0;i<n;i++){const t=(i+.5)/n*Math.PI*2,ax=Math.cos(t),az=Math.sin(t),a=new THREE.CylinderGeometry(.025,.025,arm,5);a.rotateZ(Math.PI/2);a.rotateY(-t);a.translate(x+ax*arm/2,g+h,z+az*arm/2);put('mast',a);
   const globe=new THREE.SphereGeometry(.2,8,6);globe.translate(x+ax*arm,g+h-.18,z+az*arm);put('glow',globe);const cap=new THREE.CylinderGeometry(.06,.16,.1,8);cap.translate(x+ax*arm,g+h+.02,z+az*arm);put('mast',cap);count.lamps++;}
  solid('lamp','post',circle(x,z,.28,8),L.h);}
 // ---- a round bench at the trees that have one: at the mapped tree nearest each place
 {const N=K.benches,[ra,rb]=N.r,used=new Set();
  for(const [bx,bz] of N.at){let best=null,bd=N.snap;for(const t of data?.trees||[]){const q=t.p||[t.x,t.z],d=Math.hypot(q[0]-bx,q[1]-bz);if(d<bd&&!used.has(t)){bd=d;best=t;}}if(!best)continue;used.add(best);const [x,z]=best.p||[best.x,best.z],g=gy(x,z),n=20,pos=[];
   const p=(r,t,y)=>[x+Math.cos(t)*r,y,z+Math.sin(t)*r];for(let i=0;i<n;i++){const t0=i/n*Math.PI*2,t1=(i+1)/n*Math.PI*2,y=g+N.h;
    pos.push(...p(ra,t0,y),...p(rb,t1,y),...p(rb,t0,y),...p(ra,t0,y),...p(ra,t1,y),...p(rb,t1,y), ...p(rb,t0,y),...p(rb,t1,y),...p(rb,t1,y-.09),...p(rb,t0,y),...p(rb,t1,y-.09),...p(rb,t0,y-.09), ...p(ra,t1,y),...p(ra,t0,y),...p(ra,t0,g),...p(ra,t1,y),...p(ra,t0,g),...p(ra,t1,g));}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();put('bench',geo);solid(`bench-${count.benches}`,'bench',circle(x,z,rb,12),N.h);
   people.push({x:x+rb-.3,z,heading:facing(1,0),pose:'cycle',bike:{...K.fountain.seat,hipY:N.h+.02},seated:true,walking:false,talkable:true,bench:true});count.benches++;}}
 // ---- meshes
 const look={rim:{roughness:.9},floorA:{roughness:.75},floorB:{roughness:.75},line:{roughness:1,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2},canvas:{roughness:.85,side:THREE.DoubleSide},pole:{roughness:.6,metalness:.3},wood:{roughness:.85},bench:{roughness:.8,side:THREE.DoubleSide},mast:{roughness:.55,metalness:.4}};
 for(const [k,list] of parts){if(!list.length)continue;const geo=mergeGeometries(list.map(g=>{for(const a of Object.keys(g.attributes))if(a!=='position'&&a!=='normal')g.deleteAttribute(a);return g;}));list.forEach(g=>g.dispose());
  const material=k==='water'?new THREE.MeshBasicMaterial({color:C.water,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false}):k==='glow'?new THREE.MeshBasicMaterial({color:C.glow}):new THREE.MeshStandardMaterial({color:C[k]||'#888888',...(look[k]||{})});
  const m=new THREE.Mesh(geo,material);m.name='Kultorvet '+k;m.castShadow=k!=='water'&&k!=='line'&&k!=='glow';m.receiveShadow=k!=='water'&&k!=='glow';if(k==='water')m.renderOrder=2;group.add(m);}
 for(const m of B.meshes({name:'Kultorvet stall',receive:true}))group.add(m);
 return {group,obstacles,people,rings:kultorvetRings(K),count};
}
