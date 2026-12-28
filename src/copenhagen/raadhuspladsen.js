import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
// Rådhuspladsen, the City Hall square (docs/places/raadhuspladsen.md). The City Hall's own front and terrace are in city-hall.js.
//
// The Dragon Fountain. The city's monument register has it (Dragespringvandet, no kind: not drawn) at (-464.7, 433.8);
// GeoDanmark's orthophoto shows its round pool, 6.6 m in radius, about (-465.3, 434.0). Seen in a visitor's photo sphere
// (Oct 2026): a low wide granite rim with small bronze creatures on blocks round it, pale water, in the middle a large
// bronze basin on a granite foot, and on the basin's middle the bull and the dragon. Built as plain shapes in the
// bronze's own green-brown: the pool, the rim and its blocks, the basin, a stem, a body with a head and horns, a neck
// curled over it and two wings. Solid: nobody walks or drives through the pool.
//
// The metro's corner. The map has three roof lights over the station and two lift houses (footprints in the pack, which
// the game stood up as pale huts with doors and windows). Seen in a photo sphere (Jan 2021) and on the orthophoto: the
// roof lights are wedges of glass in dark metal frames, rising from the paving at their pointed end to about 2.3 m at
// the broad end; the lift houses are boxes of glass. Built so on the map's own outlines; the huts are left out.
export const SQUARE={
 fountain:{name:'Dragespringvandet',at:[-465.3,434],pool:6.6,rim:[.85,.42],water:.26,foot:[2.5,.6],basin:{r:[1.5,3.05],y:[.6,1.95],wall:.14},stem:[.8,.55,3.2],
  bull:{y:4.05,size:[1.6,.95,.85],yaw:.5,rear:.3},neck:{r:1.15,tube:.2,y:4.75},wing:[.95,1.8,.75],spouts:6,block:[.7,.3,.6],creature:[.3,1.35,.6,.85],clear:.5,
  colour:{granite:'#a7a39b',water:'#8fc0cb',bronze:'#4a6a5c'}},
 metro:{lights:['osm-way-827602448','osm-way-827602449','osm-way-827602450'],lifts:['osm-way-827602443','osm-relation-21034838'],
  light:{low:.35,high:2.3,kerb:.3,bar:.1},lift:{h:3.1,cap:.16,post:.1,kerb:.15},colour:{glass:'#2f4d59',frame:'#272b2e'}}
};
// main.js, before the houses are built: the metro's five footprints are neither drawn nor solid as houses (they are built here). -> the city model's parts not to draw
export function hideSquareHouses(buildings,S=SQUARE){const ids=new Set([...S.metro.lights,...S.metro.lifts]),out=[];for(const b of buildings||[])if(ids.has(b.id)){b.gone=true;out.push(b.id);}return out;}
// For the city's walkers (main.js): a footway mapped through a roof light, a lift house or the fountain's pool is dropped. -> [{id, rings}]
export function squareWalkRings(buildings,S=SQUARE){const ids=new Set([...S.metro.lights,...S.metro.lifts]),F=S.fountain,pool=[];for(let i=0;i<16;i++){const a=i/16*Math.PI*2;pool.push([F.at[0]+Math.cos(a)*F.pool,F.at[1]+Math.sin(a)*F.pool]);}
 return [...(buildings||[]).filter(b=>ids.has(b.id)&&b.rings?.[0]?.length>2).map(b=>({id:'raadhuspladsen-'+b.id,rings:b.rings})),{id:'raadhuspladsen-fountain',rings:[pool]}];}
const openRing=b=>{const r=b?.rings?.[0]||[];return r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;};
// A roof light's corners with their heights over the ground: the pointed corner low, rising along the line to the outline's middle. -> [[x,z,up]]
export function lightCorners(ring,L=SQUARE.metro.light){const n=ring.length;if(n<3)return [];let tip=0,sharp=Infinity;
 for(let i=0;i<n;i++){const p=ring[i],a=ring[(i+n-1)%n],b=ring[(i+1)%n],ux=a[0]-p[0],uz=a[1]-p[1],vx=b[0]-p[0],vz=b[1]-p[1],ang=Math.acos(Math.max(-1,Math.min(1,(ux*vx+uz*vz)/((Math.hypot(ux,uz)||1)*(Math.hypot(vx,vz)||1)))));if(ang<sharp){sharp=ang;tip=i;}}
 const c=ring.reduce((s,p)=>[s[0]+p[0]/n,s[1]+p[1]/n],[0,0]),[tx,tz]=ring[tip],l=Math.hypot(c[0]-tx,c[1]-tz)||1,ax=(c[0]-tx)/l,az=(c[1]-tz)/l,along=ring.map(p=>(p[0]-tx)*ax+(p[1]-tz)*az),far=Math.max(...along)||1;
 return ring.map((p,i)=>[p[0],p[1],L.low+(L.high-L.low)*Math.max(0,along[i])/far]);}
// The mapped furniture (main-furniture.js): a piece the photo detections put in the pool is left out. -> how many
export function raadhusFurniture(items,S=SQUARE){const F=S.fountain,[cx,cz]=F.at;let n=0;for(let i=items.length-1;i>=0;i--){const it=items[i];if(Number.isFinite(it?.x)&&Number.isFinite(it?.z)&&Math.hypot(it.x-cx,it.z-cz)<F.pool+F.clear){items.splice(i,1);n++;}}return n;}

// groundAt(x,z); buildings: the pack's (the metro's footprints). -> {group, obstacles, count}
export function createRaadhuspladsen(groundAt,buildings=[],S=SQUARE){
 const group=new THREE.Group();group.name='Rådhuspladsen';const F=S.fountain,[cx,cz]=F.at,g=(groundAt(cx,cz)||0)-.05,parts={granite:[],water:[],bronze:[],glass:[],frame:[]},count={fountains:1,spouts:0,lights:0,lifts:0},obstacles=[];
 const put=(k,geo,x=0,y=0,z=0)=>{geo.translate(cx+x,g+y,cz+z);parts[k].push(geo.index?geo.toNonIndexed():geo);};
 const [rw,rh]=F.rim,inner=F.pool-rw,pt=(r,y)=>new THREE.Vector2(r,y);
 put('granite',new THREE.LatheGeometry([pt(inner,-.3),pt(inner,rh),pt(F.pool,rh),pt(F.pool,-.4)],40)); // the rim
 {const w=new THREE.CircleGeometry(inner+.02,40);w.rotateX(-Math.PI/2);put('water',w,0,F.water,0);}
 {const [fr,fh]=F.foot;put('granite',new THREE.CylinderGeometry(fr,fr+.25,fh+.3,28),0,(fh+.3)/2-.3,0);}
 {const B=F.basin,[r0,r1]=B.r,[y0,y1]=B.y;put('bronze',new THREE.LatheGeometry([pt(r0*.7,y0-.05),pt(r0,y0),pt(r1*.82,y0+(y1-y0)*.55),pt(r1,y1),pt(r1-B.wall,y1),pt(r1*.8-B.wall,y0+(y1-y0)*.6),pt(.3,y0+.25)],36));
  const w=new THREE.CircleGeometry(r1-B.wall-.02,36);w.rotateX(-Math.PI/2);put('water',w,0,y1-.22,0);}
 {const [r0,r1,top]=F.stem,y0=F.basin.y[0]+.2;put('bronze',new THREE.CylinderGeometry(r1,r0,top-y0,14),0,(top+y0)/2,0);}
 // the bull and the dragon on the stem: a body, a head with two horns, a neck curled over, two wings
 {const U=F.bull,c=Math.cos(U.yaw),s=Math.sin(U.yaw),at=(a,y,b=0)=>[c*a-s*b,y,s*a+c*b];
  {const b=new THREE.SphereGeometry(1,14,10);b.scale(...U.size);b.rotateZ(U.rear);b.rotateY(-U.yaw);put('bronze',b,0,U.y,0);} // rearing
  {const h=new THREE.SphereGeometry(.42,10,8);h.scale(1.25,.9,.85);h.rotateY(-U.yaw);put('bronze',h,...at(U.size[0]+.15,U.y-.25));}
  for(const side of [-1,1]){const k=new THREE.ConeGeometry(.09,.55,6);k.rotateX(side*.5);put('bronze',k,...at(U.size[0]+.1,U.y+.3,side*.3));}
  for(const [a,b] of [[.8,.45],[.8,-.45],[-.8,.45],[-.8,-.45]]){const l=new THREE.CylinderGeometry(.16,.13,.85,6);put('bronze',l,...at(a,U.y-.85,b));}
  {const N=F.neck,t=new THREE.TorusGeometry(N.r,N.tube,8,18,Math.PI*1.25);t.rotateZ(-.3);t.rotateY(-U.yaw);put('bronze',t,...at(-.35,N.y));}
  for(const side of [-1,1]){const [wr,wh,spread]=F.wing,w=new THREE.ConeGeometry(wr,wh,3);w.scale(1,1,.1);w.translate(0,wh/2,0);w.rotateY(Math.atan2(c,s));w.applyMatrix4(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(c,0,s),side*spread));put('bronze',w,...at(-.6,U.y+.55,side*.35));}} // the wings spread to the sides
 // the small creatures on blocks round the rim
 for(let i=0;i<F.spouts;i++){const a=(i+.5)/F.spouts*Math.PI*2,r=F.pool-rw/2,x=Math.cos(a)*r,z=Math.sin(a)*r,[bw,bh,bd]=F.block;
  {const b=new THREE.BoxGeometry(bw,bh,bd);b.rotateY(-a+Math.PI/2);put('granite',b,x,rh+bh/2,z);}
  {const [kr,kl,kh,kw]=F.creature,k=new THREE.SphereGeometry(kr,10,8);k.scale(kw,kh,kl);k.rotateY(-a+Math.PI/2);put('bronze',k,x,rh+bh+kr*kh*.8,z);}count.spouts++;} // low, lying along the rim's radius
 // ---- the metro's roof lights and lift houses, on the map's outlines
 {const M=S.metro,raw={granite:[],glass:[],frame:[]},tri=(k,a,b,c)=>raw[k].push(...a,...b,...c),quad=(k,a,b,c,d)=>{tri(k,a,b,c);tri(k,a,c,d);};
  const beam=(a,b,t)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),len=A.distanceTo(B);if(len<.05)return;const geo=new THREE.BoxGeometry(t,t,len+t),m=new THREE.Matrix4().lookAt(A,B,Math.abs(B.y-A.y)>len*.95?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0));m.setPosition(A.clone().add(B).multiplyScalar(.5));geo.applyMatrix4(m);parts.frame.push(geo.toNonIndexed());};
  const solid=(id,name,ring,height)=>{const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);obstacles.push({id,kind:'monument',name,rings:[ring.map(p=>[p[0],p[1]])],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height});};
  for(const id of M.lights){const ring=openRing((buildings||[]).find(b=>b.id===id));if(ring.length<3)continue;const L=M.light,y0=Math.min(...ring.map(p=>groundAt(p[0],p[1])||0)),c=lightCorners(ring,L),n=c.length,top=c.map(p=>[p[0],y0+p[2],p[1]]),foot=c.map(p=>[p[0],y0+Math.min(L.kerb,p[2]),p[1]]),base=c.map(p=>[p[0],y0-.25,p[1]]);
   for(let i=1;i+1<n;i++)tri('glass',top[0],top[i],top[i+1]);
   for(let i=0;i<n;i++){const j=(i+1)%n;quad('glass',foot[i],foot[j],top[j],top[i]);quad('granite',base[i],base[j],foot[j],foot[i]);beam(top[i],top[j],L.bar);if(top[i][1]-foot[i][1]>.3)beam(foot[i],top[i],L.bar);}
   solid('raadhuspladsen-light-'+id,'the metro\'s roof light',ring,L.high);count.lights++;}
  for(const id of M.lifts){const ring=openRing((buildings||[]).find(b=>b.id===id));if(ring.length<3)continue;const L=M.lift,y0=Math.min(...ring.map(p=>groundAt(p[0],p[1])||0)),n=ring.length,at=(i,y)=>[ring[i][0],y0+y,ring[i][1]];
   for(let i=0;i<n;i++){const j=(i+1)%n;quad('granite',at(i,-.25),at(j,-.25),at(j,L.kerb),at(i,L.kerb));quad('glass',at(i,L.kerb),at(j,L.kerb),at(j,L.h-L.cap),at(i,L.h-L.cap));quad('frame',at(i,L.h-L.cap),at(j,L.h-L.cap),at(j,L.h),at(i,L.h));beam(at(i,L.kerb),at(i,L.h-L.cap),L.post);}
   for(let i=1;i+1<n;i++)tri('frame',at(0,L.h),at(i,L.h),at(i+1,L.h));
   solid('raadhuspladsen-lift-'+id,'the metro\'s lift',ring,L.h);count.lifts++;}
  for(const k of Object.keys(raw))if(raw[k].length){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(raw[k],3));geo.computeVertexNormals();parts[k].push(geo);}}
 const mats={granite:new THREE.MeshStandardMaterial({color:F.colour.granite,roughness:.9,side:THREE.DoubleSide}),water:new THREE.MeshStandardMaterial({color:F.colour.water,roughness:.12,metalness:.1}),bronze:new THREE.MeshStandardMaterial({color:F.colour.bronze,roughness:.6,metalness:.15,side:THREE.DoubleSide}),glass:new THREE.MeshStandardMaterial({color:S.metro.colour.glass,roughness:.2,metalness:.25,side:THREE.DoubleSide}),frame:new THREE.MeshStandardMaterial({color:S.metro.colour.frame,roughness:.6,metalness:.3,side:THREE.DoubleSide})};
 for(const k of Object.keys(parts)){if(!parts[k].length)continue;const list=parts[k].map(q=>{for(const n of Object.keys(q.attributes))if(n!=='position'&&n!=='normal')q.deleteAttribute(n);return q;}),geo=mergeGeometries(list);list.forEach(q=>q.dispose());const mesh=new THREE.Mesh(geo,mats[k]);mesh.name='Rådhuspladsen '+k;mesh.receiveShadow=true;mesh.castShadow=k!=='water';group.add(mesh);}
 const ring=[];for(let i=0;i<24;i++){const a=i/24*Math.PI*2;ring.push([cx+Math.cos(a)*F.pool,cz+Math.sin(a)*F.pool]);}
 obstacles.push({id:'raadhuspladsen-fountain',kind:'monument',name:F.name,rings:[ring],bbox:[cx-F.pool,cz-F.pool,cx+F.pool,cz+F.pool],height:F.rim[1]});
 return {group,obstacles,count};
}
