import * as THREE from 'three';
import {splitByCell} from './sea.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createTrafficRenderer} from './traffic-renderer.js';
import {routePoint,signalGreen} from './mobility.js';
import {signalAnchor,authoredOlympiaMarkings} from './road-safety.js';
import {crossingPolygons,kerbSegments,registerCoverage} from './crossing-markings.js';
import {createGraniteKerbs,keepLongKerbs} from './street-furniture.js';
import earcut,{flatten} from 'earcut';
import {createPersonBatch,advanceGait,personLook,smoothHeading} from './person-model.js';
import {createBreakableSigns} from './breakable-signs.js';
import {groundAt} from './terrain.js';
import {drapeGeometry,settleObject} from './terrain-mesh.js';
import {flagInstances} from './instance-upload.js';
const hypot=(x,y,z=0)=>Math.sqrt(x*x+y*y+z*z); // not Math.hypot: in optimised code it allocated ~80 bytes a call (its arguments boxed), thousands of calls a frame

export const BIKE_HEAD={y:2.08,step:.15,lamp:.55}; // the cyclists' signal head on a signal post: its middle above the ground, its lamps apart, their size beside the cars' lamps
export function createStreetLife(scene,mobility,{paintedMarkings=true,mappedSignalNear=null,registerMarkings=null,kerbRange=undefined,bikeSignals=false,signalPosts:setPosts=null}={}){ // signalPosts: [[x,z,heading,signal]] from signal-posts.json (scripts/signal-posts.mjs): where each way into a signalled junction has its post, read off the ground tiles; without it the footway-polygon rule below places them // bikeSignals: a small head for the cycle track under the cars' head on each signal post (Copenhagen) // paintedMarkings:false for 1760 (no zebra stripes or centre lines)
 const painted=registerCoverage(registerMarkings); // Copenhagen: where the city's own paint is drawn in the surface chunks (scripts/kk-markings.py), no generated dashes or stripes
 const group=new THREE.Group();scene.add(group);
 const traffic=createTrafficRenderer(mobility.cars);group.add(traffic.group);
 // Walking pedestrians share the articulated person model used by every crowd.
 // Appearance and gait state live beside (not on) the mobility actors.
 const count=mobility.people.length,looks=mobility.people.map((a,i)=>personLook(5003+(a.id??i)*11)),gaits=mobility.people.map(()=>({}));
 const people=createPersonBatch(count,{name:'Mobility pedestrians'});group.add(people.group);
 // Render proxies: the drawn heading turns smoothly; the walkers themselves are untouched.
 const views=mobility.people.map(()=>({x:0,z:0,heading:0,speed:0}));
 const kerbGroups=[],signalObjects=[],used=new Set(),seenRoads=new WeakSet(),seenWalks=new WeakSet(),seenPavements=new WeakSet();
 const counts={roads:0,walks:0,pavement:0};
 let initial=true;
 const poleGeometry=new THREE.CylinderGeometry(.065,.085,3.4,6),poleMaterial=new THREE.MeshStandardMaterial({color:'#566166',metalness:.6,roughness:.5}),housingGeometry=new THREE.BoxGeometry(.27,.8,.23),housingMaterial=new THREE.MeshStandardMaterial({color:'#18232a'});
 // Signal heads in three batches for the whole street set, not five draws per post: poles and housings are merged
 // into the breakable-post meshes (they fold with the post), the lamps are one instanced batch coloured per phase.
 const lampGeometry=new THREE.SphereGeometry(.083,8,6),lampMaterial=new THREE.MeshBasicMaterial({color:'#ffffff'}),lampLocal=[0,1,2].map(i=>new THREE.Matrix4().makeTranslation(0,3.35-i*.25,.18)),bikeLocal=[0,1,2].map(i=>new THREE.Matrix4().makeTranslation(0,BIKE_HEAD.y+BIKE_HEAD.step-i*BIKE_HEAD.step,.15).multiply(new THREE.Matrix4().makeScale(BIKE_HEAD.lamp,BIKE_HEAD.lamp,BIKE_HEAD.lamp)));
 const bikeHousing=new THREE.BoxGeometry(.19,.5,.17),bikePlate=new THREE.BoxGeometry(.2,.2,.025),plateMaterial=new THREE.MeshStandardMaterial({color:'#1f5fae',roughness:.6});
 const LAMP={redOn:new THREE.Color('#ff392b'),redOff:new THREE.Color('#382927'),amberOff:new THREE.Color('#263633'),greenOn:new THREE.Color('#47ec9b'),greenOff:new THREE.Color('#233a32')};
 const lamps=new THREE.InstancedMesh(lampGeometry,lampMaterial,3);lamps.name='Traffic signal lamps';lamps.frustumCulled=false;lamps.count=0;lamps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
 lamps.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(9),3).setUsage(THREE.DynamicDrawUsage);group.add(lamps);
 const growLamps=n=>{if(lamps.instanceMatrix.count>=n)return;const cap=Math.max(n,lamps.instanceMatrix.count*2); // capacity grows in place: the batch object stays the same
  lamps.instanceMatrix=new THREE.InstancedBufferAttribute(new Float32Array(cap*16),16).setUsage(THREE.DynamicDrawUsage);lamps.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3),3).setUsage(THREE.DynamicDrawUsage);};
 const m4=new THREE.Matrix4(),place=new THREE.Matrix4();
 // Append only static detail; traffic and person renderers retain their actors.
 // References make a retry safe without duplicating markings, kerbs or posts.
 function append({roads=mobility.roads.edges,walks=mobility.walks.edges,pavement=[...new Set([...mobility.world.pavement?.cells.values()||[]].flat())]}={}){
  const fresh=(items,seen,key)=>items.filter(item=>{if(seen.has(item))return false;seen.add(item);counts[key]++;return true;});
  roads=fresh(roads,seenRoads,'roads');walks=fresh(walks,seenWalks,'walks');const pavements=fresh(pavement,seenPavements,'pavement');
  if(!roads.length&&!walks.length&&!pavements.length)return;
 const markings=[];
 const crossingData=crossingPolygons(walks,mobility.world,{excluded:(x,z)=>authoredOlympiaMarkings(x,z)||painted(x,z),...(initial?{}:{reviewed:[]})});
 for(const polygon of crossingData.polygons){
  const flat=flatten(polygon),indices=earcut(flat.vertices,flat.holes,2),positions=[];
  // Earcut is counterclockwise in XY. Mapping its second axis to world Z
  // reverses the face normal: reverse winding so the road's top is front-facing.
  // Merely overriding normals leaves DoubleSide shading flipped underneath.
  for(let j=0;j<indices.length;j+=3)for(const i of [indices[j],indices[j+2],indices[j+1]])positions.push(flat.vertices[i*2],.115,flat.vertices[i*2+1]);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();
  // Match plane attribute layout for the shared markings batch.
  g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(indices.length*2),2));
  markings.push(g);
 }
 // Road centrelines only where the municipal graph indicates a two-way carriageway.
 for(const edge of roads){if(edge.separateCarriageway||edge.lane<1||edge.from>edge.to||edge.length<18)continue;
  // dashes run the whole edge (short blocks too), stopping 7 m short of each junction box
  for(let s=7+((edge.length-14)%6)/2;s<=edge.length-7;s+=6){const p=routePoint(edge,s,0);if(painted(p.x,p.z)||!mobility.world.roads.at(p.x,p.z)||mobility.world.buildings.at(p.x,p.z))continue;const g=new THREE.PlaneGeometry(.10,2.7);g.rotateX(-Math.PI/2);g.rotateY(p.heading);g.translate(p.x,.092,p.z);markings.push(g);}
 }
 if(!paintedMarkings){markings.forEach(g=>g.dispose());markings.length=0;}
 if(markings.length){const geometries=markings.map(g=>g.index?g.toNonIndexed():g);const material=new THREE.MeshStandardMaterial({color:'#e7e3d4',roughness:1,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1}),merged=drapeGeometry(mergeGeometries(geometries)); /* 500 m cells: one city-wide mesh (78k triangles) was never frustum-culled */for(const g of splitByCell(merged,500)){const m=new THREE.Mesh(g,material);m.name='Centre-line dashes';m.receiveShadow=true;group.add(m);}merged.dispose();new Set([...geometries,...markings]).forEach(g=>g.dispose());}
 const kerbs=[];
 // Raised granite kerbstones (not in 1760: they are 19th-century), dropped across crossings; geometry and shader live in
 // street-furniture.js (createGraniteKerbs).
 // Where the city file carries the rows (city.pack kerbs, whole centimetres, scripts/kerb-rows.py: the city's registered
 // kerb lines where the drawn ground changes across them) the stones follow those, laid once. Otherwise they follow the
 // pavement polygons' edges that have a carriageway on one side
 // (not round a small piece of paving that the surface chunks draw as carriageway: inRoad, scripts/surface-fill.py).
 const rows=mobility.world.kerbs;
 if(paintedMarkings&&rows){if(initial){
  // crossings by 60 m cell: a row has thousands of straight pieces and each looks only at the crossings beside it
  const cells=new Map(),C=60;for(const c of crossingData.chains)for(let i=Math.floor((c.bbox[0]-2)/C);i<=Math.floor((c.bbox[2]+2)/C);i++)for(let j=Math.floor((c.bbox[1]-2)/C);j<=Math.floor((c.bbox[3]+2)/C);j++){const k=i+','+j;let l=cells.get(k);if(!l)cells.set(k,l=[]);l.push(c);}
  const none=[],beside=(a,b)=>{const i0=Math.floor(Math.min(a[0],b[0])/C),i1=Math.floor(Math.max(a[0],b[0])/C),j0=Math.floor(Math.min(a[1],b[1])/C),j1=Math.floor(Math.max(a[1],b[1])/C);if(i0===i1&&j0===j1)return cells.get(i0+','+j0)||none;const out=new Set();for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++)for(const c of cells.get(i+','+j)||none)out.add(c);return [...out];};
  for(const row of rows){let x=row[0],z=row[1];for(let i=2;i+1<row.length;i+=2){const a=[x/100,z/100];x+=row[i];z+=row[i+1];const b=[x/100,z/100];kerbs.push(...kerbSegments(a,b,beside(a,b)));}} // a row: its first point, then the step to each next one
 }}
 else if(paintedMarkings)for(const pavement of pavements)if(!pavement.inRoad)for(const ring of pavement.rings)for(let i=1;i<ring.length;i++){
  const a=ring[i-1],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1],length=hypot(dx,dz);if(length<.4||length>30)continue;
  // Road on exactly one side, tested every ~1.5 m (a midpoint test let pavement edges that cut across a
  // carriageway lay a kerb right over the road); each qualifying run becomes kerbstones.
  const nx=-dz/length*.38,nz=dx/length*.38,n=Math.max(1,Math.round(length/1.5)),roads=mobility.world.roads;let run=-1;
  for(let k=0;k<=n;k++){
   let ok=false;if(k<n){const x=a[0]+dx*(k+.5)/n,z=a[1]+dz*(k+.5)/n;ok=!roads.at(x+nx,z+nz)!==!roads.at(x-nx,z-nz);}
   if(ok&&run<0)run=k;
   else if(!ok&&run>=0){const p=t=>[a[0]+dx*t/n,a[1]+dz*t/n];if(k-run>=1)kerbs.push(...kerbSegments(p(run),p(k),crossingData.chains));run=-1;}
  }
 }
 // Runs under 5 m in all are left out (3 m before): of the 3,300 runs of 3-5 m nearly all were the end of a footway polygon
 // lying across a carriageway or a stray piece at a crossing, a bar of stones on its own in the road (12 km of them).
 // The city file's rows are all laid: which of them stand is settled where they are made (scripts/kerb-edges.mjs rule 9, with
 // the ground and the lanes at hand). Told by points shared to the decimetre, 4,024 of its 22,569 rows (11.9 km) were runs
 // of their own under 5 m and went here: the short side of a corner, a row closed late. Corners stood bare.
 const longKerbs=rows?kerbs:keepLongKerbs(kerbs,5),kerbGroup=longKerbs.length&&paintedMarkings?(rows?createGraniteKerbs(longKerbs,{chunk:150,range:kerbRange,lazy:true,settle:settleObject}):settleObject(createGraniteKerbs(longKerbs,{range:kerbRange}))):null;if(kerbGroup){group.add(kerbGroup);kerbGroups.push(kerbGroup);} // stray stubs (bricks in the road) left out; the add was swallowed by this comment, so no kerbs were drawn
 const signalPosts=createBreakableSigns('Traffic signal posts');
 // One post per approach that stops at the signal (lane-model.js), showing that approach's own phase.
 const ways=[];
 if(setPosts?.length){if(initial){const by=new Map();for(const e of mobility.roads.edges)if(e.signal>=0&&e.length>=4)(by.get(e.signal)||by.set(e.signal,[]).get(e.signal)).push(e);
   for(const [x,z,heading,signal] of setPosts){let best=null,bd=Infinity; // the way in this post belongs to: the edge of its signal that comes in most nearly its way, and nearest
    for(const e of by.get(signal)||[]){const end=e.points.at(-1),h=routePoint(e,e.length-3).heading,d=Math.abs(Math.atan2(Math.sin(h-heading),Math.cos(h-heading)))*20+hypot(end[0]-x,end[1]-z);if(d<bd){bd=d;best=e;}}
    if(best)ways.push([best,{x,z,heading}]);}}}
 else for(const e of mobility.roads.edges){if(e.signal<0||e.length<4)continue;const key=`${e.signal}:${Math.round(routePoint(e,e.length-3).heading/1.6)}`;if(used.has(key))continue;
  const p=signalAnchor(e,mobility.world);if(!p)continue;used.add(key);
  if(mappedSignalNear?.(p.x,p.z))continue; // a surveyed signal head (photo-mapped) already stands here: no second post
  ways.push([e,p]);}
 for(const [e,p] of ways){
  const root=new THREE.Group(),y=groundAt(p.x,p.z);root.position.set(p.x,y,p.z);root.rotation.y=p.heading;root.updateMatrix();
  // Signal posts are sturdier than plain signs (strength 1.8): they fold over and only snap off in a fast hit.
  const post=signalPosts.post({id:`signal-${e.signal}-${signalObjects.length}`,x:p.x,z:p.z,y,yaw:p.heading,height:3.45,radius:.085,strength:1.8});
  signalPosts.add(poleGeometry.clone().applyMatrix4(m4.multiplyMatrices(root.matrix,place.makeTranslation(0,1.7,0))),poleMaterial,post);
  signalPosts.add(housingGeometry.clone().applyMatrix4(m4.multiplyMatrices(root.matrix,place.makeTranslation(0,3.1,.05))),housingMaterial,post);
  if(bikeSignals){signalPosts.add(bikeHousing.clone().applyMatrix4(m4.multiplyMatrices(root.matrix,place.makeTranslation(0,BIKE_HEAD.y,.05))),housingMaterial,post);signalPosts.add(bikePlate.clone().applyMatrix4(m4.multiplyMatrices(root.matrix,place.makeTranslation(0,BIKE_HEAD.y-.42,.08))),plateMaterial,post);} // the cyclists' head, lower on the same post, a blue plate under it
  group.add(root);signalPosts.attach(root,post);signalObjects.push({root,edge:e}); // the (empty) root carries the post's fold for the lamps
 }
 group.add(signalPosts.finish());growLamps(signalObjects.length*(bikeSignals?6:3));
 initial=false;
 }
 append();
 let skinned=null,baked=null; // the nearest walkers as rigged characters, the rest out to ~130 m baked (skinned-people.js), once their models load
 return {group,traffic,append,staticCounts:()=>({...counts,signals:signalObjects.length}),
  dress(lookOf){for(let i=0;i<count;i++){const l=lookOf(mobility.people[i],i);if(l)looks[i]=l;}},figureOf(a){const i=mobility.people.indexOf(a);return i<0?undefined:looks[i]?.figure;}, // a walker's figure, for the voice that speaks for them (conversation-voice.js) // each walker's plain figure as its character model (copenhagen/people-looks.js)
  setSkinned(crowd){if(skinned){group.remove(skinned.group);skinned.dispose();}skinned=crowd;if(crowd)group.add(crowd.group);},setBaked(crowd){if(baked){group.remove(baked.group);baked.dispose();}baked=crowd;if(crowd)group.add(crowd.group);},update(dt,player){
  traffic.update(dt,player);for(const kerbs of kerbGroups)kerbs.userData.update(player);
  const near=skinned?skinned.update(dt,player,mobility.people,looks):null;
  const crowd=baked?baked.update(dt,player,mobility.people,looks,near):null;
  people.begin(player); // distance levels: full body near the player, simplified beyond, none past the batch's hide range
  for(let i=0;i<count;i++){const a=mobility.people[i],v=views[i];advanceGait(a,gaits[i],dt,looks[i]);if(near?.has(a)||crowd?.has(a))continue; // drawn rigged or baked
   if(!a.edge||hypot(a.x-player.x,a.z-player.z)>=300){gaits[i].yaw=undefined;continue;}
   v.x=a.x;v.z=a.z;v.speed=a.speed;v.running=a.running;v.knockdown=a.knockdown;v.groundY=a.groundY;v.pose=a.pose;v.suitcase=a.suitcase;
   v.expression=a.expression;v.speaking=a.speaking;v.mouthOpen=a.mouthOpen;
   v.heading=a.knockdown?(gaits[i].yaw=a.heading):smoothHeading(gaits[i],a.heading,dt);people.draw(v,looks[i],gaits[i]);}
  people.end();
  let lit=0;
  for(const s of signalObjects){if(s.edge.signal<0||hypot(s.root.position.x-player.x,s.root.position.z-player.z)>=350)continue;const green=signalGreen(s.edge,mobility.time);
   for(let q=0;q<3;q++){lamps.setMatrixAt(lit,m4.multiplyMatrices(s.root.matrix,lampLocal[q]));lamps.setColorAt(lit++,q===0?(green?LAMP.redOff:LAMP.redOn):q===2?(green?LAMP.greenOn:LAMP.greenOff):LAMP.amberOff);}
   if(bikeSignals)for(let q=0;q<3;q++){lamps.setMatrixAt(lit,m4.multiplyMatrices(s.root.matrix,bikeLocal[q]));lamps.setColorAt(lit++,q===0?(green?LAMP.redOff:LAMP.redOn):q===2?(green?LAMP.greenOn:LAMP.greenOff):LAMP.amberOff);}}
  lamps.count=lit;flagInstances(lamps,lit); // with none lit the whole pool was sent every frame
 }};
}
