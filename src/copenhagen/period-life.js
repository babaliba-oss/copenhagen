import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {groundAt} from '../terrain.js';
import {pointInPolygon,SpatialIndex,trunksNear} from '../geo.js';
import {createInstancedPeople} from '../market-life.js';
import {solidBox} from '../world-objects.js';
import {createKnockables} from '../knockables.js';
const hypot=(x,y,z=0)=>Math.sqrt(x*x+y*y+z*z); // not Math.hypot: in optimised code it allocated ~80 bytes a call (its arguments boxed), thousands of calls a frame
const WAGONS=/^(handcart|haywagon|farm-wagon|covered-wagon)$/;

// Copenhagen 1760 street life the traffic simulation does not give: crowds on the squares, sailors and
// dock hands on the quays among barrels, crates and sacks, soldiers at the city gates, handcarts and hay
// wagons, and geese, hens and pigs. Everything is placed from the city's own data (squares = start points,
// quays = edges of navigable water), kept off buildings and water, instanced, and culled by distance.
const paint=(g,hex)=>{const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);const c=new THREE.Color(hex),a=new Float32Array(n.attributes.position.count*3);for(let i=0;i<a.length;i+=3)a.set([c.r,c.g,c.b],i);n.setAttribute('color',new THREE.BufferAttribute(a,3));return n;};
const box=(w,h,d,x,y,z,hex)=>paint(new THREE.BoxGeometry(w,h,d).translate(x,y,z),hex);
const cyl=(r0,r1,h,x,y,z,hex,seg=8)=>paint(new THREE.CylinderGeometry(r0,r1,h,seg).translate(x,y,z),hex);
const WOOD='#6b4a2e',DARKW='#4a3220',IRON='#2a2826',CANVAS='#cbbb98';
const PROPS={
 barrel:()=>mergeGeometries([cyl(.3,.27,.85,0,.43,0,'#7a5634',10),cyl(.31,.31,.05,0,.18,0,IRON,10),cyl(.31,.31,.05,0,.68,0,IRON,10)]),
 crate:()=>mergeGeometries([box(.8,.6,.6,0,.3,0,'#8a6a42'),box(.82,.06,.62,0,.58,0,DARKW),box(.06,.6,.62,-.38,.3,0,DARKW),box(.06,.6,.62,.38,.3,0,DARKW)]),
 sack:()=>mergeGeometries([paint(new THREE.SphereGeometry(.32,8,6).scale(1,.75,.8).translate(0,.24,0),CANVAS),cyl(.08,.12,.14,0,.5,0,CANVAS,6)]),
 handcart:()=>{const p=[box(1.3,.08,.8,0,.62,0,WOOD),box(1.3,.3,.05,0,.78,.4,WOOD),box(1.3,.3,.05,0,.78,-.4,WOOD),box(.05,.3,.8,.65,.78,0,WOOD),box(1.6,.06,.06,-1.1,.6,.3,DARKW),box(1.6,.06,.06,-1.1,.6,-.3,DARKW)];
  for(const z of [-.45,.45])p.push(paint(new THREE.TorusGeometry(.5,.04,4,12).translate(.2,.5,z),DARKW));p.push(box(.9,.35,.6,.1,.85,0,CANVAS));return mergeGeometries(p);},
 haywagon:()=>{const p=[box(3,.1,1.6,0,.9,0,WOOD),box(2.8,1,1.5,0,1.45,0,'#c9b25e'),paint(new THREE.SphereGeometry(.85,8,5).scale(1.6,.6,.95).translate(0,1.95,0),'#d4bf6a'),box(1.4,.06,.06,-2.2,.85,0,DARKW)];
  for(const x of [-1,1])for(const z of [-.85,.85])p.push(paint(new THREE.TorusGeometry(.55,.05,4,12).translate(x,.55,z),DARKW));return mergeGeometries(p);},
 tree_stump:null};
const ANIMALS={
 goose:()=>mergeGeometries([paint(new THREE.SphereGeometry(.18,8,6).scale(1.4,1,1).translate(0,.25,0),'#efece4'),cyl(.04,.05,.28,.2,.42,0,'#efece4',6),box(.1,.05,.05,.27,.56,0,'#e08a2a')]),
 hen:()=>mergeGeometries([paint(new THREE.SphereGeometry(.14,8,6).scale(1.3,1,1).translate(0,.2,0),'#8a5a32'),paint(new THREE.SphereGeometry(.07,6,5).translate(.15,.34,0),'#8a5a32'),box(.04,.06,.02,.17,.42,0,'#c8202a')]),
 pig:()=>mergeGeometries([paint(new THREE.SphereGeometry(.35,10,8).scale(1.5,.9,.9).translate(0,.45,0),'#e2a99a'),paint(new THREE.SphereGeometry(.18,8,6).translate(.55,.5,0),'#e2a99a'),paint(new THREE.CylinderGeometry(.08,.08,.08,8).rotateZ(Math.PI/2).translate(.72,.5,0),'#c98a80')])};
const rnd=seed=>()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};

export function createPeriodLife({city,world,water=[],squares=[],gates=[],animalModels={},propModels={},bare=null,parks=[],walks=null}){ // animalModels: Blender pig/hen/goose (scripts/blender/animals.py) where loaded; propModels: farm-wagon, covered-wagon (CC BY agt14032013), and Daniel's barrel and crate (CC BY RipeR / SomeKevin) for the cargo on the quays
 const group=new THREE.Group();group.name='1760 street life';const r=rnd(1760);
 const wet=(x,z)=>water.some(w=>{const b=w.bbox;return (!b||x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3])&&pointInPolygon(x,z,w.rings);});
 // off the roads too: wagons, crowds and pigs stood in the coaches' lanes, and nothing there collides with them
 const free=(x,z,rad=.6)=>!world.roads.at(x,z)&&!world.buildings.at(x,z)&&!wet(x,z)&&!world.buildings.at(x+rad,z)&&!world.buildings.at(x-rad,z)&&!world.buildings.at(x,z+rad)&&!world.buildings.at(x,z-rad);
 // bare (the terrain ground's heightAt): off the roads, pavements and parks no surface is drawn and the bare ground lies under the height field (8 cm plus its triangles' sag, 50 cm beside lawns): cargo on the quays stood up to 1.2 m over it
 const parked=bare&&parks.length?new SpatialIndex(parks):null,ground=(x,z)=>{const g=groundAt(x,z);if(!bare||world.roads.at(x,z)||world.pavement?.at(x,z)||parked?.at(x,z))return g;const b=bare(x,z);return b==null?g:Math.min(g,b);};
 const crowds=new Map(),props={},animals=[];
 const cellOf=(x,z)=>`${Math.floor(x/350)},${Math.floor(z/350)}`;
 const person=(x,z,extra={})=>{if(!free(x,z))return false;const k=cellOf(x,z);if(!crowds.has(k))crowds.set(k,[]);const p={x,z,heading:r()*Math.PI*2,pose:r()<.6?'chat':'browse',walking:false,...extra},drop=ground(x,z)-groundAt(x,z);if(drop<-.05)p.groundY=drop+.02;crowds.get(k).push(p);return true;}; // groundY: off the paving (the sailors on the quays) on the bare ground drawn there, not .13 over the field
 const prop=(kind,x,z,yaw=r()*6.28)=>{if(!free(x,z,.5))return;(props[kind]??=[]).push([x,z,yaw]);};
 // squares: market crowd in small groups facing each other, a cart or two, hens about
 for(const sq of squares){
  // a market-day crowd: knots of two to five people across the whole square, denser towards its middle
  const groups=14+Math.floor(r()*8);
  for(let g=0;g<groups;g++){const a=r()*6.28,d=3+Math.sqrt(r())*34,cx=sq.x+Math.cos(a)*d,cz=sq.z+Math.sin(a)*d,n=2+Math.floor(r()*3);
   for(let i=0;i<n;i++){const b=i/n*6.28+r()*.4,px=cx+Math.cos(b)*.8,pz=cz+Math.sin(b)*.8;person(px,pz,{heading:Math.atan2(px-cx,pz-cz)});}}
  for(let i=0;i<5;i++){const a=r()*6.28,d=8+r()*24,k=r();prop(k<.55?'handcart':k<.75||!propModels['farm-wagon']?'haywagon':k<.9||!propModels['covered-wagon']?'farm-wagon':'covered-wagon',sq.x+Math.cos(a)*d,sq.z+Math.sin(a)*d);} // unhitched wagons stand about the market
  if(r()<.7)animals.push({kind:r()<.5?'hen':'goose',x:sq.x+(r()-.5)*20,z:sq.z+(r()-.5)*20,n:5+Math.floor(r()*5)});
 }
 // Daniel's night watchman (a scan: red coat, halberd and lantern; CC BY augustusburg_ger) stands on half the squares, and a
 // woman sits at her distaff (CC BY MSU) on most, facing the square. Picked from each square's position, not from r(): the
 // crowds and carts above keep their places (the trailer shots were checked against them).
 for(const sq of squares){const h=k=>{const s=Math.sin(sq.x*12.9898+sq.z*78.233+k*37.719)*43758.5453;return s-Math.floor(s);};
  for(const [kind,p,d0,d1,k] of [['watchman',.5,10,22,1],['spinner',.7,6,20,5]]){if(!propModels[kind]||h(k)>p)continue;
   const a=h(k+1)*6.28,d=d0+h(k+2)*(d1-d0),x=sq.x+Math.cos(a)*d,z=sq.z+Math.sin(a)*d;prop(kind,x,z,Math.atan2(x-sq.x,z-sq.z));}}
 // quays: along navigable water, a sailor or dock hand every ~25 m, cargo stacked beside them
 const NO=/lake|moat|pond|basin|reflect|fountain/,NONAME=/grav|sø|spring|dam/i;
 let quayN=0;
 for(const w of water){if(NO.test(w.kind||'')||NONAME.test(w.name||''))continue;
  for(const ring of w.rings)for(let i=1;i<ring.length&&quayN<420;i++){const a=ring[i-1],b=ring[i],L=hypot(b[0]-a[0],b[1]-a[1]);if(L<6)continue;
   const ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L;
   for(let s=r()*20;s<L;s+=22+r()*10){const x=a[0]+ux*s,z=a[1]+uz*s;if(hypot(x,z)>2100)continue;
    for(const side of [1,-1]){const px=x-uz*3.2*side,pz=z+ux*3.2*side;if(!free(px,pz))continue;
     if(r()<.55){person(px,pz,{heading:Math.atan2(uz*side,-ux*side),pose:r()<.5?'chat':'browse',shirt:['#2a3a5a','#3a2f25','#5a2a22','#e6dcc4'][Math.floor(r()*4)]});quayN++;}
     const ox=px+ux*1.6,oz=pz+uz*1.6;const k=r();prop(k<.45?'barrel':k<.75?'crate':'sack',ox,oz);if(r()<.5)prop('barrel',ox+ux*.7,oz+uz*.7);if(r()<.3)prop('sack',ox-ux*.6,oz-uz*.6);
     break;}}}}
 // city gates: two to four soldiers in the King's blue
 for(const g of gates)for(let i=0;i<4;i++){const a=i*Math.PI/2+.3;person(g.x+Math.cos(a)*3.5,g.z+Math.sin(a)*3.5,{pose:null,heading:a+Math.PI,shirt:'#23325e',trousers:'#e8e0cc',skirt:false,figure:-1,hat:'#151515',coat:.9,talkable:false});}
 // build crowds (one instanced batch per 350 m cell: far cells are culled whole)
 const batches=[];let seed=1;
 for(const [k,list] of crowds){const cx=list.reduce((s,p)=>s+p.x,0)/list.length,cz=list.reduce((s,p)=>s+p.z,0)/list.length;
  list.forEach((p,i)=>p.id=`crowd1760-${k}-${i}`);
  const b=createInstancedPeople(list,{name:'1760 crowd',center:{x:cx,z:cz},seed:seed++*97,safe:(x,z)=>free(x,z)});group.add(b.group);batches.push(b);} // safe: the ground they may run over (without it nobody could take a step, and a coach drove through them)
 // props (one instanced mesh per kind per 400 m chunk)
 const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85});const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),v=new THREE.Vector3(),one=new THREE.Vector3(1,1,1),UP=new THREE.Vector3(0,1,0);
 const chunks=[];
 const bodies=[]; // the market's carts and wagons are solid (main.js gathers group.worldObjects): you drove through them
 // walks (mobility footways): a wagon standing across one had walkers pass through it (7 of 25 on the squares; dropping the footways instead took 722 m of them)
 const paths=new Map();if(walks?.edges)for(const e of walks.edges){if(e.crossing)continue;const P=e.points;for(let i=1;i<P.length;i++){const a=P[i-1],q=P[i];for(let gx=Math.floor(Math.min(a[0],q[0])/10);gx<=Math.floor(Math.max(a[0],q[0])/10);gx++)for(let gz=Math.floor(Math.min(a[1],q[1])/10);gz<=Math.floor(Math.max(a[1],q[1])/10);gz++){const k=gx*100003+gz;let l=paths.get(k);if(!l)paths.set(k,l=[]);l.push([a,q]);}}}
 const onFootway=(x,z,yaw,hw,hd)=>{const c=Math.cos(yaw),s=Math.sin(yaw),r=hypot(hw,hd),loc=([px,pz])=>{const dx=px-x,dz=pz-z;return [dx*c-dz*s,dx*s+dz*c];}; /* solidBox's frame: width along a, depth along b */
  for(let gx=Math.floor((x-r)/10);gx<=Math.floor((x+r)/10);gx++)for(let gz=Math.floor((z-r)/10);gz<=Math.floor((z+r)/10);gz++)for(const [a,q] of paths.get(gx*100003+gz)||[]){const p=loc(a),e=loc(q),dx=e[0]-p[0],dz=e[1]-p[1];let t0=0,t1=1,hit=true;
   for(const [pp,qq] of [[-dx,p[0]+hw],[dx,hw-p[0]],[-dz,p[1]+hd],[dz,hd-p[1]]]){if(pp===0){if(qq<0){hit=false;break;}continue;}const t=qq/pp;if(pp<0){if(t>t1){hit=false;break;}if(t>t0)t0=t;}else{if(t<t0){hit=false;break;}if(t<t1)t1=t;}}if(hit)return true;}
  return false;};
 const knockables=[]; // the quay cargo tumbles when the coach drives into it (knockables.js; main.js steps them): 1,339 barrels, crates and sacks had no collision and the coach passed through them
 for(const [kind,list] of Object.entries(props)){const geo=propModels[kind]||PROPS[kind]?.();if(!geo)continue;const by=new Map();
  if(/^(barrel|crate|sack)$/.test(kind)){if(!geo.boundingBox)geo.computeBoundingBox();const {min,max}=geo.boundingBox,k=createKnockables(list.map(([x,z,yaw],i)=>({id:`1760-${kind}-${i}`,x,z,yaw,drop:ground(x,z)-groundAt(x,z)})),[{geometry:geo,material:mat}],{radius:Math.max(.2,Math.min(max.x-min.x,max.z-min.z)/2),range:520});k.group.name=`1760 ${kind}`;group.add(k.group);knockables.push(k);continue;}
  if(WAGONS.test(kind)){if(!geo.boundingBox)geo.computeBoundingBox();const {min,max}=geo.boundingBox,cx=(min.x+max.x)/2,cz=(min.z+max.z)/2;
   const kept=list.filter(([x,z,yaw],i)=>{const c=Math.cos(yaw),s=Math.sin(yaw),b=solidBox({id:`1760-${kind}-${i}`,name:kind.replace('-',' '),x:x+cx*c+cz*s,z:z-cx*s+cz*c,width:max.x-min.x,depth:max.z-min.z,yaw});
    if(b.rings[0].some(([px,pz])=>world.roads.at(px,pz)||world.buildings.at(px,pz))||onFootway(x+cx*c+cz*s,z-cx*s+cz*c,yaw,(max.x-min.x)/2+.5,(max.z-min.z)/2+.5))return false;bodies.push(b);return true;}); // only its middle was checked: wagons stood half in a house wall or out in the lane
   list.splice(0,list.length,...kept);}
  for(const it of list){const k=`${Math.floor(it[0]/400)},${Math.floor(it[1]/400)}`;if(!by.has(k))by.set(k,[]);by.get(k).push(it);}
  for(const its of by.values()){const im=new THREE.InstancedMesh(geo,mat,its.length);im.name=`1760 ${kind}`;im.castShadow=true;im.receiveShadow=true;
   its.forEach(([x,z,yaw],i)=>im.setMatrixAt(i,m4.compose(v.set(x,ground(x,z),z),q.setFromAxisAngle(UP,yaw),one)));im.computeBoundingSphere();group.add(im);
   chunks.push({im,x:its.reduce((s,p)=>s+p[0],0)/its.length,z:its.reduce((s,p)=>s+p[1],0)/its.length});}}
 paths.clear(); // the footway grid was only for placing the wagons: update() shares this scope and kept it (~7 MB on a phone)
 // animals: flocks pecking about an anchor
 const flocks=[];
 for(const kind of Object.keys(ANIMALS)){const fl=animals.filter(a=>a.kind===kind);if(kind==='pig')for(const sq of squares.slice(0,6))fl.push({kind:'pig',x:sq.x+(r()-.5)*24,z:sq.z+(r()-.5)*24,n:1+Math.floor(r()*2)});
  const members=[];for(const f of fl)for(let i=0;i<f.n;i++){const x=f.x+(r()-.5)*4,z=f.z+(r()-.5)*4;if(free(x,z,.3))members.push({hx:x,hz:z,x,z,a:r()*6.28,ph:r()*10});}
  if(!members.length)continue;const im=new THREE.InstancedMesh(animalModels[kind]||ANIMALS[kind](),mat,members.length);im.name=`1760 ${kind}`;im.castShadow=true;im.frustumCulled=false;group.add(im);flocks.push({im,members,kind});}
 let t=0,acc=0;const EU=new THREE.Euler();
 function update(dt,player){
  t+=dt;acc+=dt;for(const b of batches)b.update(dt,player);
  if(acc<.05)return;acc=0;
  for(const c of chunks)c.im.visible=!player||hypot(c.x-player.x,c.z-player.z)<520;
  for(const f of flocks){const sp=f.kind==='pig'?.25:.45;let any=false;
   f.members.forEach((m,i)=>{const near=!player||hypot(m.x-player.x,m.z-player.z)<160;if(near){any=true;
     // wander: a slow circle around home, a peck now and then
     m.a+=(Math.sin(t*.3+m.ph)*.6)*.05;const nx=m.x+Math.cos(m.a)*sp*.05,nz=m.z+Math.sin(m.a)*sp*.05;
     if(hypot(nx-m.hx,nz-m.hz)>3.5||world.buildings.at(nx,nz))m.a+=Math.PI*.7;else{m.x=nx;m.z=nz;}}
    const peck=f.kind==='pig'?0:Math.max(0,Math.sin(t*3+m.ph))*.35;
    f.im.setMatrixAt(i,m4.compose(v.set(m.x,groundAt(m.x,m.z),m.z),q.setFromEuler(EU.set(0,-m.a,-peck)),one));});
   f.im.visible=any;if(any)f.im.instanceMatrix.needsUpdate=true;}
 }
 const people=[...crowds.values()].reduce((n,l)=>n+l.length,0);
 group.worldObjects=bodies;
 group.userData={people,props:Object.fromEntries(Object.entries(props).map(([k,l])=>[k,l.length])),animals:flocks.reduce((n,f)=>n+f.members.length,0),batches:batches.length};
 return {group,update,knockables,people:batches.flatMap(b=>b.people)};
}

// Modern Copenhagen: tourists and locals gathered at the named places (start points) the way the squares
// and sights actually fill up: knots of two to four chatting, people browsing about, kept off buildings,
// water and the carriageway. One instanced batch for all of them.
// They are solid like the market's people: the car cannot drive through them, and a car coming at speed sends them
// running (crowdPanics, market-life.js) over the same free ground they were placed on.
// Until 2026-12-23 they were scenery: no collision, and no ground they were allowed to step onto, so a car on the
// square drove straight through a group that stood still (Daniel at Kongens Nytorv).
export function createSquareCrowds({world,water=[],places=[],avoid=[],trees=[],seed=2026}){ // avoid: [{x,z}] nobody stands within 2.6 m of (the hot-dog stands); trees: [{p:[x,z]}] nobody stands in (one stood inside a trunk)
 const group=new THREE.Group();group.name='Square crowds';const r=rnd(seed);
 const wet=(x,z)=>water.some(w=>{const b=w.bbox;return (!b||x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3])&&pointInPolygon(x,z,w.rings);}),trunk=trunksNear(trees);
 const free=(x,z)=>!world.buildings.at(x,z)&&!world.roads.at(x,z)&&!wet(x,z)&&!world.buildings.at(x+.6,z)&&!world.buildings.at(x-.6,z)&&!world.buildings.at(x,z+.6)&&!world.buildings.at(x,z-.6)&&!avoid.some(a=>Math.abs(a.x-x)<2.6&&Math.abs(a.z-z)<2.6)&&!trunk(x,z,1.1);
 // No group stands in another: two groups were drawn at the same spot before a shop on Krystalgade (square-119, 120 and
 // square-131 to 133, half a metre apart), five people in each other's arms. The draws of the random numbers are as before, so
 // everyone else stands where they stood.
 const list=[],cells=[],centres=[],taken=(x,z)=>centres.some(c=>Math.hypot(c[0]-x,c[1]-z)<2.6);
 for(const sq of places){
  const groups=18+Math.floor(r()*12),cell={x:sq.x,z:sq.z,r:46,members:[]},add=p=>{cell.members.push(list.length);list.push({id:`square-${list.length}`,walking:false,...p});};
  for(let g=0;g<groups;g++){const a=r()*6.28,d=4+Math.sqrt(r())*40,cx=sq.x+Math.cos(a)*d,cz=sq.z+Math.sin(a)*d;
   const full=taken(cx,cz);
   if(r()<.35){if(free(cx,cz)){const heading=r()*6.28;if(!full){add({x:cx,z:cz,heading,pose:'browse'});centres.push([cx,cz]);}}continue;} // someone alone, looking at the sights
   const n=2+Math.floor(r()*3);let some=false;for(let i=0;i<n;i++){const b=i/n*6.28+r()*.4,px=cx+Math.cos(b)*.75,pz=cz+Math.sin(b)*.75;if(free(px,pz)){const pose=r()<.7?'chat':'browse';if(!full){add({x:px,z:pz,heading:Math.atan2(px-cx,pz-cz),pose});some=true;}}}
   if(some)centres.push([cx,cz]);}
  if(cell.members.length)cells.push(cell);
  }
 // one batch for all of them (about nine draws): the batch picks each person's detail by distance and its
 // meshes are frustum-culled, so one batch beats one per place. Only the places near the player are stepped and drawn.
 const crowd=list.length?createInstancedPeople(list,{name:'Crowds at the squares',center:{x:0,z:0},seed,range:Infinity,safe:free,cells}):null;if(crowd)group.add(crowd.group);
 group.userData={people:list.length,batches:crowd?1:0};
 return {group,people:crowd?.people||[],near:crowd?.near||[],thin:share=>crowd?.thin(share),update(dt,player){crowd?.update(dt,player);}};
}
