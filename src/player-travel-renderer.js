import * as THREE from 'three';
import {createPersonBatch,personLook,advanceGait,JOINT} from './person-model.js';
import {createRideVehicle,PLAYER_BIKE,PLAYER_SCOOTER} from './player-ride-models.js';
import {groundAt} from './terrain.js';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
import {rigOf,measure,pose as poseRig,rideSpec,standSpec,jumpSpecFrom,swimSpecFrom,POSE_HEIGHT} from './people-poses.js';
import {JUMP,SWIM} from './player-travel.js';

// Footfalls (soundscape.js footsteps): the fractions of a gait cycle at which a foot comes down. footStrikes takes each
// foot's height sampled evenly over one cycle and gives the points where it drops to within `touch` of its lowest;
// strikesCrossed counts those passed going from fraction `from` by `advance` (negative walking backwards).
export function footStrikes(feet,touch=.015){
 const out=[];for(const y of feet){const n=y.length,low=Math.min(...y)+touch;
  for(let i=0;i<n;i++){const a=y[(i+n-1)%n],b=y[i];if(a>low&&b<=low)out.push((((i-1+(a-low)/(a-b))/n)%1+1)%1);}}
 return out.sort((a,b)=>a-b);
}
export function strikesCrossed(from,advance,strikes){
 if(!(Math.abs(advance)>0)||!Number.isFinite(from))return 0;const lo=advance>0?from:from+advance,hi=advance>0?from+advance:from;let n=0;
 for(const s of strikes)for(let k=Math.floor(lo)-1;k<=Math.ceil(hi);k++){const v=s+k;if(advance>0?v>lo&&v<=hi:v>=lo&&v<hi)n++;}
 return n;
}
const TAU=Math.PI*2,PROCEDURAL_STRIKES=[.25,.75]; // person-model.js: a foot's stance starts at gaitPhase pi/2 (left) and 3pi/2 (right)
// How far through a jump the walker is, from its speed upward: 0 as the feet leave the ground, .5 at the top, 1 at the landing.
export const jumpPhase=p=>Math.max(0,Math.min(1,(JUMP.speed-(p.rise||0))/(2*JUMP.speed)));
export function createPlayerTravelRenderer(scene){
 const group=new THREE.Group();group.name='Player and rideable vehicles';scene.add(group);
 const person=createPersonBatch(1,{name:'Player'});group.add(person.group);
 const look=personLook(2026,{height:1.75,coat:0,skirt:false,shirt:'#d65f39',trousers:'#273b4a',age:'adult',accessory:null,phoneWalk:false,stoop:0,outer:'jacket',scarf:null,hairStyle:'short',bagType:'backpack'}),gait={};
 const models=new Map(),ringGeometry=new THREE.RingGeometry(.7,.75,32),ringMaterial=new THREE.MeshBasicMaterial({color:'#eeaa55',transparent:true,opacity:.7,depthWrite:false,side:THREE.DoubleSide});
 const step={key:null,at:0,count:0,running:false}; // footfalls since the soundscape last took them (steps())
 const footfall=(key,at,strikes,running)=>{if(step.key===key)step.count+=strikesCrossed(step.at,((at-step.at+1.5)%1)-.5,strikes);step.key=key;step.at=at;step.running=running;};
 let hand=null; // world position of the right hand, for a carried item (market-shop-renderer.js)
 let stroke=0; // the swimmer's stroke, an angle that turns with time and with the way he makes
 let rig=null; // the player as a rigged character (skinned-people.js library) once it loads: walking, and riding (posed each frame,
 // people-poses.js); the procedural figure falls and carries
 // paint: [{from:'#47375b',to:'#d65f39',above:.2}] recolours the character's own copy, so the player is not one of the
 // walkers (the crowd uses the same characters): vertex colours equal to `from` (sRGB), above/below a height in the rest pose
 function setRigged(lib,name,paint=[]){
  step.key=null;if(rig){rig.mixer.stopAllAction();rig.root.traverse(o=>{if(o.isMesh&&o.userData.ownGeometry)o.geometry.dispose();});group.remove(rig.root);rig=null;}
  const model=lib?.models.find(m=>m.name===name)||lib?.models[0];if(!model)return;
  const root=cloneSkinned(model.scene),mixer=new THREE.AnimationMixer(root),actions={};
  if(paint.length)root.traverse(o=>{if(!o.isMesh||!o.geometry.attributes.color)return;o.geometry=o.geometry.clone();o.userData.ownGeometry=true;
   const c=o.geometry.attributes.color,y=o.geometry.attributes.position,tmp=new THREE.Color(),rules=paint.map(r=>({...r,f:new THREE.Color(r.from),t:new THREE.Color(r.to)}));
   for(let i=0;i<c.count;i++){tmp.setRGB(c.getX(i),c.getY(i),c.getZ(i));const h=y.getY(i);
    for(const r of rules)if(Math.abs(tmp.r-r.f.r)+Math.abs(tmp.g-r.f.g)+Math.abs(tmp.b-r.f.b)<.01&&(r.above===undefined||h>r.above)&&(r.below===undefined||h<r.below)){c.setXYZ(i,r.t.r,r.t.g,r.t.b);break;}}
   c.needsUpdate=true;});
  for(const k of ['Walk','Run','Idle'])if(model.clips[k])actions[k]=mixer.clipAction(model.clips[k]);
  root.name='Player (rigged)';root.visible=false;group.add(root);rig={root,mixer,actions,state:null,height:model.height,name:model.name,strikes:{}};
  // where the Walk and Run clips put a foot down: each ankle's height over one cycle, 48 samples
  {const bones=rigOf(root),v=new THREE.Vector3();if(bones)for(const k of ['Walk','Run'])if(actions[k]){mixer.stopAllAction();actions[k].play();const d=actions[k].getClip().duration,feet=[[],[]];
   for(let i=0;i<48;i++){mixer.setTime(d*i/48);root.updateMatrixWorld(true);feet[0].push(bones.footL.getWorldPosition(v).y);feet[1].push(bones.footR.getWorldPosition(v).y);}
   rig.strikes[k]=footStrikes(feet);}mixer.stopAllAction();}
  // riding: the Idle pose and the rig's measurements, from which each frame's pose is made
  if(actions.Idle){actions.Idle.play();mixer.setTime(0);root.updateMatrixWorld(true);const bones=rigOf(root);
   if(bones){rig.bones=bones;rig.measure=measure(bones);rig.idle=[];root.traverse(o=>{if(o.isBone)rig.idle.push([o,o.position.clone(),o.quaternion.clone()]);});}mixer.stopAllAction();}
 }
 // the rig on the bike or scooter: the Idle pose put back, the riding pose made at the model's origin, then the whole
 // figure placed with the hip offset turned with it
 // ...and in the air of a jump (mode 'jump'; actor.jump is how far through it): the legs thrown ahead, the arms up (people-poses.js jumpSpecFrom)
 function ride(p,actor,mode,bike){
  const r=rig.root;if(rig.state){rig.mixer.stopAllAction();rig.state=null;}
  r.position.set(0,0,0);r.rotation.set(0,0,0);r.scale.setScalar(1);for(const [o,ps,q] of rig.idle){o.position.copy(ps);o.quaternion.copy(q);}r.updateMatrixWorld(true);
  const off=poseRig(r,rig.bones,rig.measure,mode==='jump'?jumpSpecFrom(rig.measure,rig.height/POSE_HEIGHT,actor.jump):mode==='swim'?swimSpecFrom(rig.measure,rig.height/POSE_HEIGHT,actor.swim):mode==='cycle'?rideSpec(bike,actor.bike.crank):standSpec(PLAYER_SCOOTER),rig.height/POSE_HEIGHT);
  const k=(look.height||1.75)/rig.height,h=p.heading+Math.PI,c=Math.cos(h),s=Math.sin(h),ox=off.x*k,oz=off.z*k;
  r.position.set(p.x+ox*c+oz*s,actor.groundY+groundAt(p.x,p.z)+off.y*k,p.z-ox*s+oz*c);r.rotation.set(0,h,0);r.scale.setScalar(k);r.updateMatrixWorld(true);
 }
 function play(state){if(rig.state===state)return;const next=rig.actions[state],prev=rig.state&&rig.actions[rig.state];if(!next)return;next.reset().setEffectiveWeight(1).play();if(prev)prev.crossFadeTo(next,.2,false);rig.state=state;}
 return {group,look,hand:()=>hand,steps(){const n=step.count;step.count=0;return {count:n,running:step.running};},setRigged,rigged:()=>rig?.name||null,update(travel,dt,{visible=true,actorVisible=true,hold=null}={}){
  group.visible=visible;if(!travel)return;
  let p=travel.viewActor();
  const current=new Set(travel.rides);
  for(const [id,m] of models)if(!current.has(m.ride)){m.dispose();models.delete(id);}
  for(const ride of travel.rides)if(!models.has(ride.id)){
   const model=createRideVehicle(ride.visual,ride.mode),ring=new THREE.Mesh(ringGeometry,ringMaterial);ring.rotation.x=-Math.PI/2;ring.position.y=.02;model.root.add(ring);group.add(model.root);models.set(ride.id,{...model,ring,ride});
  }
  for(const {root,ring,motion,ride,lift} of models.values()){
   root.visible=Math.hypot(ride.x-p.x,ride.z-p.z)<220;if(!root.visible)continue;
   const q=travel.riding===ride?p:ride;
   root.position.set(q.x,lift+(q.deckY??q.afloat??groundAt(q.x,q.z)),q.z);root.rotation.y=q.heading; // deckY: on a raised deck (terrain.js rideDeck); afloat: a boat on the water's level (player-travel.js floatBoat)
   const f=ride.fallen;if(f)f.elapsed=Math.min(1,(f.elapsed||0)+dt*3);root.rotation.z=f?f.side*(Math.PI/2-.12)*f.elapsed*f.elapsed:0; // tipped onto its side after a crash
   motion?.update(ride.distance||0);
   ring.visible=actorVisible&&travel.mode==='walk'&&travel.riding!==ride&&ride.mode!=='boat'&&Math.hypot(ride.x-p.x,ride.z-p.z)<3.2;
  }
  person.begin();hand=null;
  if(actorVisible&&travel.mode!=='car'){
   const afloat=travel.mode==='boat',pose=travel.mode==='walk'||afloat?'walk':travel.mode==='bike'?'cycle':'scooter';
   const model=models.get(travel.riding?.id),bike=model?.anchors||PLAYER_BIKE,lift=model?.lift??.12;
   // in a boat: standing at the helm (the model's `stand`: metres aft of the middle, the deck's height and metres to starboard in the hull's own frame), still
   const p0=p,helm=afloat?model?.stand||[2.5,.7]:null;if(afloat){const s=Math.sin(p0.heading),c=Math.cos(p0.heading),r=helm[2]||0;p={...p0,x:p0.x+s*helm[0]+c*r,z:p0.z+c*helm[0]-s*r,speed:0,air:0};}
   const base=afloat?(p0.afloat??0)+lift+helm[1]-.12:groundAt(p.x,p.z); // where the feet are, less the figure's own 12 cm
   const actor={...p,speed:Math.abs(p.speed),pose,gaitDirection:pose==='walk'&&p.speed<0?-1:1,groundY:(pose==='scooter'?PLAYER_SCOOTER.groundY+lift-.12:pose==='cycle'?lift:.12)+(pose==='walk'?p.air||0:0)+(p.deckY!=null?p.deckY-groundAt(p.x,p.z):0) /* riding a raised deck: its height over the ground beneath */+(afloat?base-groundAt(p.x,p.z):0) /* in a boat: the deck over the sea bed (the figure is drawn from the ground up) */,running:Math.abs(p.speed)>2.5,grip:true,
    bike:{...bike,crank:p.distance*bike.crankPerMetre},scooter:PLAYER_SCOOTER};
   if(pose==='walk'&&hold!==null&&!p.knockdown&&!afloat)actor.hold=hold;
   if(pose==='walk'&&p.air>0&&!p.knockdown)actor.jump=jumpPhase(p); // in the air: the pose of a jump, not the walk going on (0 at take-off, 1 at landing)
   // in the water (player-travel.js SWIM): the feet SWIM.sink under the water's level, so it stands at his shoulders, and the stroke turns with the way he makes
   if(pose==='walk'&&p0.swim&&!afloat&&!p.knockdown){stroke=(stroke+dt*(1.6+2.2*Math.abs(p.speed||0)))%TAU;actor.swim=stroke;actor.speed=0;actor.running=false;actor.groundY=(p.afloat??0)-SWIM.sink*(look.height||1.75)/1.75-groundAt(p.x,p.z);}else actor.swim=undefined;
   const rigged=rig&&pose==='walk'&&!p.knockdown&&hold===null,riding=rig?.bones&&pose!=='walk'&&!p.knockdown&&hold===null;if(rig)rig.root.visible=!!(rigged||riding);
   if(riding){ride(p,actor,pose,bike);gait.yaw=undefined;}
   else if(rigged&&actor.jump!=null&&rig.bones){ride(p,actor,'jump',bike);gait.yaw=undefined;step.key=null;}
   else if(rigged&&actor.swim!=null&&rig.bones){ride(p,actor,'swim',bike);gait.yaw=undefined;step.key=null;}
   else if(rigged){const k=(look.height||1.75)/rig.height,speed=Math.abs(p.speed||0),state=speed>2.5?'Run':speed>.15?'Walk':'Idle';
    rig.root.position.set(p.x,actor.groundY+groundAt(p.x,p.z),p.z);rig.root.rotation.set(0,p.heading+Math.PI,0);rig.root.scale.setScalar(k); // the model faces +Z, the player's heading 0 faces -Z
    play(state);const act=rig.actions[state];if(act)act.timeScale=state==='Walk'?(p.speed<0?-1:1)*Math.min(1.7,Math.max(.55,speed/(1.25*k))):state==='Run'?Math.min(1.6,Math.max(.7,speed/(3.4*k))):1;
    rig.mixer.update(dt);gait.yaw=undefined;if(act&&state!=='Idle'&&dt>0)footfall(state,act.time/act.getClip().duration,rig.strikes[state]||[],state==='Run');else step.key=null;}
   else{advanceGait(actor,gait,dt,look),person.draw(actor,look,gait);if(pose==='walk'&&!p.knockdown&&dt>0&&actor.speed>.15)footfall('procedural',((gait.gaitPhase/TAU)%1+1)%1,PROCEDURAL_STRIKES,actor.running);else step.key=null;}
   if(pose==='walk'&&!p.knockdown&&!rigged){const J=person.joints,j=JOINT.handR,c=Math.cos(p.heading),s=Math.sin(p.heading),y=actor.groundY+groundAt(p.x,p.z);
    hand={x:p.x+J[j]*c+J[j+2]*s,y:y+J[j+1],z:p.z-J[j]*s+J[j+2]*c,heading:p.heading};}
  }else if(rig)rig.root.visible=false;
  if(!actorVisible||travel.mode!=='walk')step.key=null;
  person.end();
 }};
}

// On a portrait phone (aspect under 1) the view is about 28 degrees across, and at 4.4 m behind the walker their body
// filled the lower middle of the screen over the street ahead (Pixel 7 upright: a quarter of the width, from just under
// the horizon to three quarters down). There the camera stands further back and higher and looks further ahead, up to
// 40% further, 0.6 m higher and 4 m ahead at aspect 0.5 and below; landscape and desktop are unchanged.
export const WALK_LENS={r:.55,least:1.2,near:.08,back:.1,tight:.3,clear:.9,side:1,flat:4};const WALK_RING=[0,1,2,3,4,5,6,7].map(k=>[Math.cos(k*Math.PI/4),Math.sin(k*Math.PI/4)]);
export function travelCameraPose(actor,heading,zoom=150,look=0,buildings=null,aspect=0){
 const tall=aspect>0&&aspect<1?Math.min(1,(1-aspect)/.5):0;
 const hull=actor.travelMode==='boat'?actor.halfLength||3.25:0; // behind a boat: back and up by its length, to see the whole hull and the water ahead
 let distance=(2.7+Math.max(36,Math.min(240,zoom))/90)*(1+.4*tall)+hull*2.4;
 // A footprint the walker stands in does not stop the boom: in a shop's room, a covered walk or a passage he stands inside
 // the model's own footprint of the house (they are whole), and every place on the boom was "in a building": the lens sat
 // on his neck. The house's notched outline and the room's own walls (copenhagen/shops.js cameraSolids) still hold it.
 const own=new Set();if(buildings)for(let p;(p=buildings.at(actor.x,actor.z,own))&&!own.has(p);)own.add(p);
 // A shop front's strip before its wall (copenhagen/shops.js `strip`) is passed by the boom of a walker in that shop's room
 // (`opens`): his boom runs out through the open door. To everyone else it is the front's wall.
 let pass=null;for(const q of own)if(q.opens!=null)(pass||(pass=new Set())).add(q.opens);
 const hit=pass?(x,z)=>{let seen=null;for(let p;(p=buildings.at(x,z,seen||own));){if(own.has(p)||seen?.has(p))return false;if(p.strip!=null&&pass.has(p.strip)){(seen||(seen=new Set(own))).add(p);continue;}return true;}return false;}:(x,z)=>{const p=buildings.at(x,z,own);return p&&!own.has(p);};
 for(let d=.4;buildings&&d<=distance;d+=.2){if(hit(actor.x+Math.sin(heading)*d,actor.z+Math.cos(heading)*d)){distance=Math.max(WALK_LENS.back,d-.3);break;}} // back: with his back on a shop window (0.4 m off the wall) a boom of .35 m at the least put the lens 5 cm from the wall, behind the glass that stands 7 cm before it (SMYKKESKRINET, 29 Dec 2026); the lens is .7 m over his head, it need not stand behind him
 // The boom was only tested along its own line: walking 1.5 m off a front that bends toward the line behind the walker
 // (Østergade's south corner block, the helpers on ships 230 and 233) left the lens a hand from the wall, the near half of
 // the picture the wall's inside. The lens keeps WALK_LENS.r off the footprints all round and comes in until it does. Not
 // when the walker's own place is that close to a wall (along a shop window): every place on the boom is, and it would only
 // put the lens on the walker's head.
 if(buildings){const near=(x,z)=>WALK_RING.some(([dx,dz])=>hit(x+dx*WALK_LENS.r,z+dz*WALK_LENS.r));
  if(!near(actor.x,actor.z))while(distance>WALK_LENS.least&&near(actor.x+Math.sin(heading)*distance,actor.z+Math.cos(heading)*distance))distance=Math.max(WALK_LENS.least,distance-.2);}
 const y=actor.deckY??actor.afloat??groundAt(actor.x,actor.z);let px=actor.x+Math.sin(heading)*distance,pz=actor.z+Math.cos(heading)*distance;
 // Walking along a wall the boom runs beside it, as near to it as the walker is: 0.2 m off a front at SMYKKESKRINET's
 // east end (29 Dec 2026), the wall a third of the picture. The drawn walls also stand up to 0.5 m before the footprints
 // the camera knows (measured there: 0.37 to 0.48 m), so a lens that near a footprint may be in the wall. The lens steps
 // aside, across the boom and away from what is near, until nothing is within `clear` of it (two rings), a metre at the
 // most; where both sides are that close (a passage, a room's corner) it stays behind the walker. Not on a short boom.
 if(buildings&&distance>=WALK_LENS.least){const C=WALK_LENS.clear,close=(x,z)=>{let sx=0,sz=0,n=0;for(const r of [C,C/2])for(const [dx,dz] of WALK_RING)if(hit(x+dx*r,z+dz*r)){sx+=dx;sz+=dz;n++;}return n?[sx,sz]:null;},c=close(px,pz);
  if(c){const ux=Math.cos(heading),uz=-Math.sin(heading),first=c[0]*ux+c[1]*uz>0?-1:1;aside:for(const side of [first,-first])for(let o=.1;o<=WALK_LENS.side+1e-9;o+=.1){const x=px+ux*side*o,z=pz+uz*side*o;if(hit(x,z))break;if(!close(x,z)){px=x;pz=z;break aside;}}}}
 // Pressed on a wall the lens is a hand from it (the boom is at most .35 m then), and the camera's near plane, .25 m out and
 // as wide again, cut the wall open along the picture's edge: a nearer near plane for as long as the boom is that short.
 const ahead=2+2*tall+hull+(buildings&&distance<WALK_LENS.least?WALK_LENS.flat*(1-distance/WALK_LENS.least):0);return {position:[px,Math.max(y,groundAt(px,pz))+2.5+.6*tall+hull*.75,pz],target:[actor.x-Math.sin(heading+look)*ahead,y+1.2,actor.z-Math.cos(heading+look)*ahead],...(buildings&&(distance<WALK_LENS.least||WALK_RING.some(([dx,dz])=>hit(px+dx*WALK_LENS.tight,pz+dz*WALK_LENS.tight)))?{near:WALK_LENS.near}:{})}; // or with a wall within 0.3 m of the lens: walking along a shop window 0.26 m off it the boom keeps its length beside the wall, and the near plane cut the front open (the helper on ship 236)
}
