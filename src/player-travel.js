// Shared player travel for every city. Distances and speeds are world metres.
import {insidePlayable,pointInPolygon,inWaterPolygons} from './geo.js';
import {makeCar} from './physics.js';
import {sweptContact} from './contact-geometry.js';
import {slopeAt,lakeAt,waterAt,raisedDeckAt,rideDeck,deckBlocks} from './terrain.js';

export const TRAVEL_MODES=Object.freeze({
 walk:{label:'On foot',speed:2,run:4.8,acceleration:8,braking:12,halfWidth:.28,halfLength:.28},
 bike:{label:'Bicycle',speed:7,acceleration:2.4,braking:7,halfWidth:.34,halfLength:.9},
 scooter:{label:'Scooter',speed:25/3.6,acceleration:2.8,braking:8,halfWidth:.3,halfLength:.62},
 boat:{label:'Boat',speed:13,acceleration:1.6,ease:.7,braking:1.6,turn:.8,halfWidth:1.1,halfLength:3.25}, // a moored boat taken from the quay (boat-rides.js): its own size and top speed ride on the actor. ease: it picks up speed, quickly at first and ever less as it nears its top ("boats should also pickup speed", Daniel, 27 Dec 2026: a motor boat topped out at 23 km/h after four seconds)
});
// Boats ("make it so you can steal bikes and busses and boats as well", Daniel, 26 Dec 2026). A boat is where a walker may not be:
// every corner of its hull on mapped water with no road or paving over it (a quay, and a bridge: the game's bridges are ground
// raised to the deck, terrain.js raiseBridgeDecks, so no boat goes under one). It is taken from the quay within `board` metres of
// its hull, and left where a walker can stand within `ashore` of it.
export const BOAT=Object.freeze({board:3.5,ashore:[.7,1.3,1.9,2.5,3.1],nudge:3});
export const CRASH_SPEED=2.2; // m/s: slower bumps just stop the ride
// Swimming ("is it difficult to add swimming? so you can just jump out", Daniel, 27 Dec 2026). A swimmer is a walker in the water
// (actor.swim, with actor.afloat the water's level as a boat has it): F on a boat with no quay in reach puts him in beside the hull
// (`beside` metres off it), and a jump at the water's edge takes him in (up to `dive` metres ahead). He swims where a boat may float,
// at `speed` (Shift: `run`), and climbs out where ground a walker may stand on lies within `climb` metres ahead. F beside a hull
// boards it, as from the quay. `sink`: how far under the water his feet are, for a 1.75 m figure (player-travel-renderer.js).
export const SWIM=Object.freeze({speed:1.3,run:2,back:-.6,acceleration:2.5,braking:3,turn:1.8,sink:1.3,climb:[.5,.9,1.3,1.8],beside:[.6,1,1.5],dive:[.5,.9,1.3,1.7]});
// A jump on foot ("can you make it so the character can jump as well?", Daniel, 26 Dec 2026): Space. Up at JUMP.speed, down by
// JUMP.gravity: 0.74 m high, 0.68 s in the air, at the pace the walker had when the feet left the ground. It is a hop, not a way
// over things: what stops a walker stops a jumping one.
export const JUMP=Object.freeze({speed:4.4,gravity:13});
// Impact kinds (impacts.js HITTER_MASS) of the player's own body, and the speeds below which people simply step aside.
export const HIT_KIND={walk:'walker',bike:'bicycle',scooter:'scooter'},HIT_SPEED={walker:1,bicycle:1.2,scooter:1.2};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// Speed factor for a grade along the direction of travel (rise/run, uphill positive). Walking follows
// Tobler's hiking rule (a gentle descent is easiest, steep either way is slow); bicycles slow hard uphill
// and roll a little faster downhill; the scooter's motor holds better uphill and is limited downhill.
export function slopeFactor(mode,grade){
 const g=clamp(grade,-.4,.4);
 if(mode==='walk')return clamp(Math.exp(-3.5*(Math.abs(g+.05)-.05)),.35,1.1);
 if(mode==='bike')return g>0?Math.max(.3,1/(1+9*g)):Math.min(1.35,1-4*g);
 if(mode==='scooter')return g>0?Math.max(.45,1/(1+4.5*g)):Math.min(1.15,1-2*g);
 return 1;
}
const slope=[0,0];
export function gradeAhead(p,direction=1){if(p.deckY!=null){const s=Math.sin(p.heading),c=Math.cos(p.heading),a=raisedDeckAt(p.x-s*.5,p.z-c*.5),b=raisedDeckAt(p.x+s*.5,p.z+c*.5);if(a!==null&&b!==null)return (a-b)*direction;} /* on a raised deck: its own grade */slopeAt(p.x,p.z,slope);return -(slope[0]*Math.sin(p.heading)+slope[1]*Math.cos(p.heading))*direction;}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const offset=(p,x,z)=>({x:p.x+x*Math.cos(p.heading)+z*Math.sin(p.heading),z:p.z-x*Math.sin(p.heading)+z*Math.cos(p.heading),heading:p.heading});
const bodySize=a=>({hw:a.halfWidth??a.hw??.98,hl:a.halfLength??a.hl??2.36});
const onWater=(world,x,z)=>!world.roads.at(x,z)&&!world.pavement?.at(x,z)&&(inWaterPolygons(world.water,x,z)||lakeAt(x,z)!==null);
const hullSize=p=>({hw:p.halfWidth??TRAVEL_MODES.boat.halfWidth,hl:p.halfLength??TRAVEL_MODES.boat.halfLength});
// the hull's outline: the bow (local -z, the way it goes), shoulders, beam, quarters, stern corners, and the middle
const hullSamples=(hw,hl)=>[[0,-hl],[-hw*.6,-hl*.6],[hw*.6,-hl*.6],[-hw,0],[hw,0],[-hw,hl*.6],[hw,hl*.6],[-hw*.8,hl],[hw*.8,hl],[0,0]];
// The hull's height: the water's level under it (the sea is drawn 10 cm under waterAt, boats.js `level`), kept where the field has none.
export function floatBoat(b){const w=waterAt(b.x,b.z);if(w!==null)b.afloat=w-.1;else if(b.afloat==null)b.afloat=0;return b;}
function boatCollision(p,world,obstacles,ignore){
 const {hw,hl}=hullSize(p),buildings=world.collisionBuildings||world.buildings;
 for(const [sx,sz] of hullSamples(hw,hl)){
  const q=offset(p,sx,sz);
  if(!insidePlayable(q.x,q.z,.2))return 'boundary';
  if(!onWater(world,q.x,q.z))return 'shore';
  if(buildings.at(q.x,q.z))return 'building';
  for(const b of obstacles)if(b!==p&&!b.disabled&&!b.playerTaken&&b.edge!==null&&!ignore.includes(b)&&bodyContains(b,q.x,q.z,.1))return 'vehicle'; // another hull
 }
 if(world.objects?.overlap(p,{halfWidth:hw,halfLength:hl,ignore}))return 'building';
 return null;
}
// From the quay to a boat, and from a boat to the quay: over the water in between, but through no house.
function stepAcross(a,b,world){const n=Math.max(1,Math.ceil(gap(a,b)/.5)),buildings=world.collisionBuildings||world.buildings;for(let i=1;i<n;i++)if(buildings.at(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false;return true;}
// Where a moored boat floats free: where it lies, else up to BOAT.nudge to either side (mooring points sit on the quay's edge).
export function afloatSpot(boat,world,obstacles=[],ignore=[]){
 const here={x:boat.x,z:boat.z,heading:boat.heading,halfWidth:boat.halfWidth,halfLength:boat.halfLength};
 if(!boatCollision(here,world,obstacles,ignore))return {x:here.x,z:here.z,heading:here.heading};
 for(let d=.5;d<=BOAT.nudge;d+=.5)for(const sg of [1,-1]){const q={...here,...offset(here,sg*d,0)};if(!boatCollision(q,world,obstacles,ignore))return {x:q.x,z:q.z,heading:q.heading};}
 return null;
}
function bodyContains(body,x,z,margin=.3){
 const c=Math.cos(body.heading||0),s=Math.sin(body.heading||0),dx=x-body.x,dz=z-body.z,{hw,hl}=bodySize(body);
 return Math.abs(dx*c-dz*s)<hw+margin&&Math.abs(dx*s+dz*c)<hl+margin;
}
// A swimmer: on mapped water with no road or paving over it, as a hull is; a house, a hull or the map's edge in the way.
function swimCollision(p,world,obstacles,ignore){
 const buildings=world.collisionBuildings||world.buildings,w=TRAVEL_MODES.walk.halfWidth;
 for(const [sx,sz] of [[0,0],[0,-.45],[0,.45],[-w,0],[w,0]]){
  const q=offset(p,sx,sz);
  if(!insidePlayable(q.x,q.z,.2))return 'boundary';
  if(buildings.at(q.x,q.z))return 'building';
  if(!onWater(world,q.x,q.z))return 'shore';
 }
 if(obstacles.some(b=>b!==p&&!b.disabled&&!b.playerTaken&&b.edge!==null&&!ignore.includes(b)&&bodyContains(b,p.x,p.z,w)))return 'vehicle'; // a hull
 return null;
}
// Into the water beside a hull: the nearest free spot off either side, then off the stern and the bow.
export function swimSpot(boat,world,obstacles=[]){
 const {hw,hl}=hullSize(boat);
 for(const d of SWIM.beside)for(const [x,z] of [[-(hw+d),0],[hw+d,0],[0,hl+d],[0,-(hl+d)]]){const q={...offset(boat,x,z),swim:true};if(!swimCollision(q,world,[boat,...obstacles],[]))return {x:q.x,z:q.z,heading:q.heading};}
 return null;
}
export function travelCollision(p,mode,world,obstacles=[],ignore=[],from=null){
 if(mode==='boat')return boatCollision(p,world,obstacles,ignore);
 if(mode==='walk'&&p.swim)return swimCollision(p,world,obstacles,ignore);
 const spec=TRAVEL_MODES[mode],w=spec.halfWidth,l=spec.halfLength,self=p;
 // A walker's body does not turn with him: as wide as he is long, it is tried square to the map whichever way he faces. Turned with him, its
 // corners swung into whatever he stood against, so pressed to a wall, a stand or a bench he could hardly turn ("3 s of A turned the heading
 // 0.31 rad", the robot's helper at the arcade's end wall, 28 Dec 2026).
 if(mode==='walk'){p={...p,heading:0};if(from)from={...from,heading:0};}
 const buildings=world.collisionBuildings||world.buildings,level=from||p; // level: the body before the step, on a raised deck or not (terrain.js)
 if(deckBlocks(level,p,mode==='walk'?'walk':'bike'))return 'building'; // a raised deck's railing, or its ramp in the way below
 for(const [sx,sz] of [[0,0],[-w,-l],[w,-l],[-w,l],[w,l],[0,-l],[0,l]]){
  const q=offset(p,sx,sz);
  if(!insidePlayable(q.x,q.z,.2))return 'boundary';
  const building=ignore.length&&buildings.near?buildings.near(q.x,q.z).find(b=>!b.disabled&&!ignore.includes(b)&&pointInPolygon(q.x,q.z,b.rings)):buildings.at(q.x,q.z);
  if(building&&!ignore.includes(building))return 'building';
  if(level.deckY==null&&!world.roads.at(q.x,q.z)&&!world.pavement?.at(q.x,q.z)&&(inWaterPolygons(world.water,q.x,q.z)||lakeAt(q.x,q.z)!==null))return 'water'; // lakes from the elevation model too, as for the car; on a raised deck the water is below
 }
 if(level.deckY!=null)return null; // up on a raised deck: the street furniture, parked cars and traffic are below
 const dimensions={halfWidth:w,halfLength:l,ignore};
 if(from&&world.objects?.blocksStep?world.objects.blocksStep(from,p,dimensions):world.objects?.overlap(p,dimensions))return 'building';
 if(obstacles.some(b=>b!==self&&!b.disabled&&!b.playerTaken&&b.edge!==null&&!ignore.includes(b)&&bodyContains(b,p.x,p.z,spec.halfWidth)))return 'vehicle';
 return null;
}
export function clearTravelPath(from,to,world,obstacles=[],ignore=[]){
 const n=Math.max(1,Math.ceil(gap(from,to)/.25));
 let previous=from;
 for(let i=1;i<=n;i++){const next={...from,x:from.x+(to.x-from.x)*i/n,z:from.z+(to.z-from.z)*i/n};if(travelCollision(next,'walk',world,obstacles,ignore,previous))return false;previous=next;}
 return true;
}
// A dock can surround the front wheel. Roll the ride a short way onto clear
// ground before mounting, without removing the dock or crossing a solid wall.
export function mountPosition(ride,mode,world,obstacles=[],ignore=[]){
 if(!travelCollision(ride,mode,world,obstacles,ignore))return {x:ride.x,z:ride.z,heading:ride.heading};
 for(const [x,z] of [[0,.3],[0,.6],[0,.9],[0,1.2],[-.6,0],[.6,0],[-1.1,0],[1.1,0],[0,-.6],[0,-1.1]]){
  const p=offset(ride,x,z);
  if(!travelCollision(p,mode,world,obstacles,ignore)&&clearTravelPath(ride,p,world,obstacles,ignore))return {...p,heading:p.heading+(z>0?Math.PI:0)};
 }
 return null;
}
export function exitPosition(p,mode,world,obstacles=[]){
 if(mode==='boat'){ // ashore: the nearest spot a walker can stand, beside the hull first, then off its bow and stern
  const {hw,hl}=hullSize(p);
  for(const d of BOAT.ashore)for(const [x,z] of [[-(hw+d),0],[hw+d,0],[-(hw+d),-hl*.5],[hw+d,-hl*.5],[-(hw+d),hl*.5],[hw+d,hl*.5],[-(hw+d),-hl],[hw+d,-hl],[-(hw+d),hl],[hw+d,hl],[0,-(hl+d)],[0,hl+d]]){
   const q={...offset(p,x,z)};rideDeck(q);
   if(!travelCollision(q,'walk',world,[p,...obstacles])&&stepAcross(p,q,world))return q;
  }
  return null;
 }
 const car=mode==='car',side=car?1.7:.9,end=car?3:1.5;
 for(const [x,z] of [[-side,0],[side,0],[-side,1],[side,1],[0,end],[0,-end]]){
  const q={...offset(p,x,z),deckY:p.deckY};rideDeck(q); // off a ride on a raised deck: onto the deck beside it
  if(!travelCollision(q,'walk',world,[p,...obstacles])&&clearTravelPath(p,q,world,obstacles.filter(b=>b!==p)))return q;
 }
 return null;
}
function makeActor(p,mode,distance=0){return {...p,speed:0,steer:0,distance,travelMode:mode,...(mode==='car'?{}:{halfWidth:TRAVEL_MODES[mode].halfWidth,halfLength:TRAVEL_MODES[mode].halfLength,walking:mode==='walk'})};}

// Marked rides are gameplay objects, placed on clear ground near each selected
// start. Their positions do not claim to be real rental stations.
// Per-city look of the starter rides, e.g. {bike:{kind:'ladcykel',color:'#2d3a33'}} (set by main.js before the game starts).
export const STARTER_VISUALS={};
// Walkable in a straight line past buildings and water (street furniture and parked cars ignored).
function reachable(a,b,world){const n=Math.max(1,Math.ceil(gap(a,b)/.5));for(let i=1;i<=n;i++){const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;
 if((world.collisionBuildings||world.buildings).at(x,z))return false;if(!world.roads.at(x,z)&&!world.pavement?.at(x,z)&&inWaterPolygons(world.water,x,z))return false;}return true;}
// The kerbs round a spot (world.kerbs: the rows as the stones are laid, whole centimetres, a first point and the step to each
// next one): -> (x,z,r) => does a kerb pass within r metres. Read once a start, the rows with a point within `reach`.
export function kerbsRound(rows,x,z,reach=45){
 const segs=[];for(const row of rows||[]){let px=row[0]/100,pz=row[1]/100;for(let i=2;i+1<row.length;i+=2){const qx=px+row[i]/100,qz=pz+row[i+1]/100;if(Math.abs((px+qx)/2-x)<reach+Math.abs(qx-px)&&Math.abs((pz+qz)/2-z)<reach+Math.abs(qz-pz))segs.push(px,pz,qx,qz);px=qx;pz=qz;}}
 return (ax,az,r)=>{for(let i=0;i<segs.length;i+=4){const dx=segs[i+2]-segs[i],dz=segs[i+3]-segs[i+1],l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((ax-segs[i])*dx+(az-segs[i+1])*dz)/l)):0;if(Math.hypot(ax-segs[i]-dx*t,az-segs[i+1]-dz*t)<r)return true;}return false;};
}
// The driven car against a bicycle or kick scooter the player left standing: the ride is shoved out of the way, along the car's step and to
// the side it stands on, where `free(place)` says it can stand; a car or a boat is not shoved. The car was put back and stopped dead by its
// own kick scooter ("W for 14 s and S for 8 s moved it 0.17 m", the robot's helper by Nørreport's fourth roof, 27 Dec 2026). -> whether it moved
export const SHOVE={keeps:.985,along:.04,aside:.5,least:.03};
export function shoveRide(ride,from,to,free=()=>true){
 if(ride?.travelMode!=='bike'&&ride?.travelMode!=='scooter')return false;
 const dx=to.x-from.x,dz=to.z-from.z,d=Math.hypot(dx,dz);if(d<1e-4)return false;
 const ux=dx/d,uz=dz/d,right=(ride.x-from.x)*-uz+(ride.z-from.z)*ux>=0?1:-1,sx=-uz*right,sz=ux*right,along=d+SHOVE.along,aside=Math.max(SHOVE.least,d*SHOVE.aside);
 for(const [a,s] of [[along,aside],[along,0],[0,aside*2]]){const q={...ride,x:ride.x+ux*a+sx*s,z:ride.z+uz*a+sz*s};if(free(q)){ride.x=q.x;ride.z=q.z;return true;}}
 return false;
}
// A walker held on every side: how far a clear spot is looked for, and the step that says a way is open.
export const SQUEEZE={try:.35,from:.6,reach:3,step:.3,ways:16};
export const RIDE_KERB=1.2; // a starter ride stands this far from any kerb when the pavement has the room: not astride one, and not on a cycle track (2.2 m between its kerbs)
export function starterRides(car,world){
 const origin=exitPosition(car,'car',world),rides=[],kerb=world.kerbs?.length?kerbsRound(world.kerbs,car.x,car.z):null;
 if(!origin)return rides;
 for(const mode of ['bike','scooter']){
  if(STARTER_VISUALS.none?.includes(mode))continue;
  let best=null;
  // Parked on the pavement (never the carriageway or a cycle track) when there is any within 30 m;
  // only a start with no pavement near falls back to the nearest clear spot.
  // (the robot's helper at the Nørreport start, 26 Dec 2026: the cargo bike stood on the kerb of the cycle track under the
  // roof, 1.8 m right of the car. That track is in the drawn ground and the kerb rows only: the pavement polygons know nothing of it)
  for(const pass of kerb?[0,1,2]:[1,2]){const strict=pass<2;
   for(let radius=3;radius<=(strict?30:22)&&!(best&&radius-3.5>best.score);radius+=1.5){const steps=radius>10?48:24;for(let i=0;i<steps;i++){
    const a=i*2*Math.PI/steps,x=car.x+Math.cos(a)*radius,z=car.z+Math.sin(a)*radius;
    // parked along the car's heading, or across it, whichever keeps both ends (the Copenhagen ladcykel's box reaches ~1.3 m
    // ahead) off the carriageway: at a corner the car's heading pointed the bike out into the road (6 of 40 starts)
    const reach=mode==='bike'?1.3:.7,clearEnds=h=>[-reach,reach].every(t=>!world.roads.at(x+Math.sin(h)*t,z+Math.cos(h)*t));
    const q={x,z,heading:[car.heading,car.heading+Math.PI/2].find(clearEnds)??car.heading};
    const pavement=world.pavement?.at(q.x,q.z),cycle=/pyör|Pyör|cycle/.test(pavement?.kind||''),onWalk=!!pavement&&!cycle&&!world.roads.at(q.x,q.z)&&clearEnds(q.heading);
    // a quay or square mapped as neither road nor pavement (Nyhavn's quayside) is fine too, kept a metre clear of the carriageway
    const offStreet=!onWalk&&!cycle&&!pavement&&clearEnds(q.heading)&&[[0,0],[1.2,0],[-1.2,0],[0,1.2],[0,-1.2]].every(([dx,dz])=>!world.roads.at(q.x+dx,q.z+dz))&&![[0,0],[1.2,0],[-1.2,0],[0,1.2],[0,-1.2]].some(([dx,dz])=>inWaterPolygons(world.water,q.x+dx,q.z+dz));
    if(strict&&!onWalk&&!offStreet)continue;
    if(pass===0&&[-reach,0,reach].some(t=>kerb(x+Math.sin(q.heading)*t,z+Math.cos(q.heading)*t,RIDE_KERB)))continue; // first choice: clear of every kerb, its two ends as well
    // on the pavement only the spot itself must be clear (parked cars or racks along the kerb may stand between)
    if(travelCollision(q,mode,world,[car,...rides])||(strict?!reachable(origin,q,world):!clearTravelPath(origin,q,world,[car,...rides]))||rides.some(r=>gap(r,q)<2.3))continue;
    const score=gap(origin,q)+(onWalk?0:offStreet?3:14);
    if(!best||score<best.score)best={...q,score};
   }}
   if(best)break;
  }
  if(best)rides.push({...makeActor({x:best.x,z:best.z,heading:best.heading},mode),id:mode,mode,parked:true,...(STARTER_VISUALS[mode]?{visual:{...STARTER_VISUALS[mode]}}:{})});
 }
 return rides;
}

export class PlayerTravel{
 constructor(car,world,{cars=()=>[],rides=()=>[],obstacles=()=>[]}={}){this.carSources=cars;this.rideSources=rides;this.obstacles=obstacles;this.reset(car,world);}
 reset(car,world){
  for(const source of this.claimedSources||[])source.release?.();
  this.claimedSources=[];this.taken=new Map();this.world=world;this.car=car;this.homeCar=car;car.travelMode='car';car.id='car';this.cars=[car];this.actor=car;this.mode='car';this.rides=starterRides(car,world);this.riding=null;this.transition=null;this.sprint=false;
 }
 // Cars, bikes and scooters taken from traffic and left over `range` behind go back to it (each one taken was a
 // traffic car gone for good, and a full model kept and updated). The last car driven stays, to walk back to.
 forgetFar(x,z,range=300){
  for(const list of [this.cars,this.rides])for(let i=list.length-1;i>=0;i--){const a=list[i],s=this.taken.get(a);
   if(!s||a===this.actor||a===this.car||a===this.homeCar||a===this.riding||Math.hypot(a.x-x,a.z-z)<=range)continue;
   list.splice(i,1);this.taken.delete(a);s.release?.();this.claimedSources=this.claimedSources.filter(c=>c!==s);}
 }
 parked(){return [...this.cars.filter(c=>c!==this.actor),...this.rides.filter(r=>r!==this.riding)];}
 parkedBodies(){return this.parked().map(p=>({...p,hw:p.halfWidth??.98,hl:p.halfLength??2.36,ref:{...p,parked:true}}));}
 choices(obstacles=this.obstacles()){
  const sources=[...this.carSources().map(s=>({source:s,mode:'car'})),...this.rideSources().filter(s=>s.mode==='bike'||s.mode==='scooter'||s.mode==='boat').map(source=>({source,mode:source.mode}))].filter(({source:s})=>s.actor&&!s.actor.playerTaken&&s.actor.edge!==null&&gap(this.actor,s.actor)<14),parked=this.parked();
  const entries=[...this.cars.map(actor=>({id:actor.id,mode:'car',actor,label:actor.label||'Car'})),...this.rides.map(actor=>({id:actor.id,mode:actor.mode,actor,label:actor.label||TRAVEL_MODES[actor.mode].label})),...sources.map(({source,mode})=>({id:source.id,mode,actor:source.actor,label:source.label||(mode==='car'?'Car':TRAVEL_MODES[mode].label),source}))];
  return entries.map(r=>{
   const boat=r.mode==='boat',distance=gap(this.actor,r.actor),near=r.mode==='car'?bodyContains(r.actor,this.actor.x,this.actor.z,1.4):boat?bodyContains(r.actor,this.actor.x,this.actor.z,BOAT.board):distance<3; // a boat: from the quay beside its hull
   // The target vehicle's own collider is ignored only for reaching it;
   // real buildings and intervening vehicles still prevent entry.
   const ignore=r.source?.obstacle?[r.source.obstacle]:[],bodies=[...parked,...obstacles].filter(b=>b!==r.actor&&!r.source?.covers?.(b)),stopped=Math.abs(r.actor.speed||0)<=1.2;
   const path=this.mode==='walk'&&near&&stopped&&r.source?.canClaim?.()!==false&&(boat?stepAcross(this.actor,r.actor,this.world):clearTravelPath(this.actor,r.actor,this.world,bodies,ignore));
   const mount=path&&r.mode!=='car'?boat?afloatSpot(r.actor,this.world,bodies.filter(b=>b.afloat!=null||b.hull),ignore):mountPosition(r.actor,r.mode,this.world,bodies,ignore):null; // a boat is in the way of a boat only
   return {...r,distance,mount,available:!!path&&(r.mode==='car'||!!mount)};
  });
 }
 nearest(obstacles=this.obstacles()){return this.choices(obstacles).filter(c=>c.available).sort((a,b)=>a.distance-b.distance)[0]||null;}
 interact(id=null,obstacles=this.obstacles()){
  if(this.mode!=='walk'){
   if(Math.abs(this.actor.speed)>1.2)return {ok:false,message:'Stop before getting off.'};
   const position=exitPosition(this.actor,this.mode,this.world,[...this.parked(),...obstacles]);
   if(!position&&this.mode==='boat'){ // no quay in reach: over the side and into the water (SWIM)
    const spot=swimSpot(this.actor,this.world,[...this.parked(),...obstacles]);
    if(spot){this.actor.speed=0;this.actor.steer=0;if(this.riding){Object.assign(this.riding,this.actor);this.riding.parked=true;}
     const from={...this.actor};this.actor=floatBoat({...makeActor(spot,'walk',this.actor.distance),swim:true});this.mode='walk';this.riding=null;this.startTransition(from);
     return {ok:true,message:'In the water',swim:true};}
   }
   if(!position)return {ok:false,message:this.mode==='boat'?'No quay within reach. Bring the boat alongside one.':'There is no room to get off here. Move to a clear spot.'};
   this.actor.speed=0;this.actor.steer=0;if(this.riding){Object.assign(this.riding,this.actor);this.riding.parked=true;}
   const from={...this.actor};this.actor=makeActor(position,'walk',this.actor.distance);this.mode='walk';this.riding=null;this.startTransition(from);
   return {ok:true,message:'On foot'};
  }
  const choice=id?this.choices(obstacles).find(c=>c.id===id&&c.available):this.nearest(obstacles);
  if(!choice)return {ok:false,message:this.actor.swim?'Swim to the bank to climb out, or up to a boat.':'Move beside a stopped car, bicycle or scooter.'};
  let target=choice.actor;
  if(choice.source){
   const taken=choice.source.claim?.();if(taken===false)return {ok:false,message:'Wait for the ride to stop.'};
   target=choice.mode==='car'?{...makeCar(target.x,target.z,target.heading),travelMode:'car'}:{...makeActor(choice.mount,choice.mode),mode:choice.mode,parked:false};
   Object.assign(target,{id:choice.id,label:choice.label,visual:choice.source.visual},choice.mode==='car'||choice.mode==='boat'?choice.source.size:null); // size: a bus is 12 m (front, back, halfLength, halfWidth); a boat has its hull's and its top speed
   (choice.mode==='car'?this.cars:this.rides).push(target);this.claimedSources.push(choice.source);this.taken.set(target,choice.source);
  }else if(choice.mount){
   Object.assign(target,choice.mount);
  }
  const from={...this.actor};target.distance=this.actor.distance;target.speed=0;target.steer=0;this.actor=target;this.mode=choice.mode;if(choice.mode==='car')this.car=target;this.startTransition(from);
  this.riding=choice.mode==='car'?null:target;if(this.riding){this.riding.parked=false;delete this.riding.fallen;}if(choice.mode==='boat')floatBoat(target);
  return {ok:true,message:choice.label};
 }
 // A bike or scooter that hits something at speed falls over; the rider lands beside it and gets up after a moment.
 crash(speed,obstacles=[]){
  const ride=this.riding,from={...this.actor};if(!ride)return;
  const spot=exitPosition(this.actor,this.mode,this.world,[...this.parked(),...obstacles]);
  if(!spot){this.actor.speed=0;ride.speed=0;return false;} // no room to land beside it: the rider stays on (landing on the fallen ride trapped the walker)
  // It tips over to a random side; on a raised deck (Cykelslangen) to a side where its top lands on the deck, not out through the railing.
  // (The renderer turns it about z after the heading, so the top ends at -side along the ride's local x.)
  const lands=s=>raisedDeckAt(ride.x-s*Math.cos(ride.heading||0)*1.1,ride.z+s*Math.sin(ride.heading||0)*1.1)!=null;
  let side=Math.random()<.5?-1:1;if(ride.deckY!=null&&!lands(side)&&lands(-side))side=-side;
  Object.assign(ride,{speed:0,steer:0,parked:true,fallen:{side,elapsed:0}});
  this.actor=makeActor({x:spot.x,z:spot.z,heading:from.heading,deckY:spot.deckY},'walk',from.distance);this.mode='walk';this.riding=null;this.sprint=false;this.transition=null;
  this.actor.knockdown={elapsed:.001,duration:clamp(1.8+speed*.3,2,4.5),prone:speed>4.5,side:ride.fallen.side};
 }
 // The player's body against pedestrians over one step (from: the body before it). A ride hits them by
 // its mass and speed and a hard hit throws the rider off; on foot it is only a bump, a stumble and a
 // grumble. Returns {kind,severity,actor,bumped|fell} for the first person hit, or null.
 hitPeople(from,people,impacts,{police=null,obstacles=[]}={}){
  const p=this.actor,kind=HIT_KIND[this.mode],speed=Math.abs(from.speed||0);
  if(!kind||p.knockdown||this.transition||speed<HIT_SPEED[kind]||p.deckY!=null)return null; // on a raised deck: the people are below
  const walk=kind==='walker',body={...from,halfWidth:p.halfWidth,halfLength:p.halfLength};
  for(const a of people){
   if(a.edge===null||a.knockdown||!Number.isFinite(a.x)||!sweptContact(body,p,a,true))continue;
   const severity=impacts.hit(a,{x:from.x,z:from.z,heading:from.heading,speed:from.speed},{kind,gentle:walk,police:walk?null:police});
   if(!severity)continue;
   if(walk){police?.report('bump',a.id);p.speed=0;return {kind,severity,actor:a,bumped:true};}
   if(severity.riderFalls){if(this.crash(speed,obstacles)===false)return {kind,severity,actor:a};return {kind,severity,actor:a,fell:speed};} // no room to land: still riding
   p.speed=Math.sign(p.speed||from.speed)*Math.min(Math.abs(p.speed),severity.vehicleSpeed);if(this.riding)this.riding.speed=p.speed;
   return {kind,severity,actor:a};
  }
  return null;
 }
 startTransition(from){this.transition={from,elapsed:0,duration:.38};this.sprint=false;}
 // On foot and on the ground: off it. -> true when the jump began. actor.air: metres over the ground; actor.rise: m/s upward.
 jump(){const p=this.actor;if(this.mode!=='walk'||p.knockdown||this.transition||p.air>0||p.swim)return false;p.air=1e-4;p.rise=JUMP.speed;return true;}
 advanceTransition(dt){if(this.transition){this.transition.elapsed+=Math.max(0,dt);if(this.transition.elapsed>=this.transition.duration)this.transition=null;}}
 // On foot and held on every side (between the parked car, a stair's railing and a queue of traffic: 27 s of walking and turning moved
 // nothing, the robot's helper by Nørreport's fourth roof, 27 Dec 2026): to the nearest clear spot within SQUEEZE.reach, ahead first. Past
 // cars and rides only; past street furniture when there is no such spot; never through a house, a railing's well or water. Somebody who
 // can still take a step any way (pressed to a wall, a fence) is not held, and stays. -> whether the walker was moved
 squeeze(obstacles=[]){
  const p=this.actor,S=SQUEEZE;if(this.mode!=='walk'||p.swim||p.air>0||p.knockdown||p.deckY!=null)return false;
  const all=[...this.parked(),...obstacles],place=(a,r)=>({...p,x:p.x-Math.sin(a)*r,z:p.z-Math.cos(a)*r}),way=k=>p.heading+(k%2?-1:1)*Math.ceil(k/2)*2*Math.PI/S.ways;
  for(let k=0;k<8;k++)if(!travelCollision(place(k*Math.PI/4,S.try),'walk',this.world,all,[],p))return false;
  const ground=q=>{const c=travelCollision(q,'walk',this.world,[]);return c==='water'||c==='boundary'||!stepAcross(p,q,this.world);}; // a house or water between or there
  for(const past of ['vehicles','furniture'])for(let r=S.from;r<=S.reach+1e-6;r+=S.step)for(let k=0;k<S.ways;k++){
   const q=place(way(k),r);if(ground(q)||travelCollision(q,'walk',this.world,all))continue;
   if(past==='vehicles'){let clear=true;for(let t=S.step;t<r-1e-6&&clear;t+=S.step)clear=!travelCollision(place(way(k),t),'walk',this.world,[]);if(!clear)continue;}
   Object.assign(p,{x:q.x,z:q.z,speed:0});rideDeck(p);return true;}
  return false;
 }
 viewActor(){
  if(!this.transition)return this.actor;
  const {from,elapsed,duration}=this.transition,t=clamp(elapsed/duration,0,1),s=t*t*(3-2*t);
  return {...this.actor,x:from.x+(this.actor.x-from.x)*s,z:from.z+(this.actor.z-from.z)*s,heading:from.heading+Math.atan2(Math.sin(this.actor.heading-from.heading),Math.cos(this.actor.heading-from.heading))*s};
 }
 step(keys,dt,obstacles=[]){
  if(this.mode==='car')return {collision:null};
  const fall=this.actor.knockdown;if(fall){fall.elapsed+=Math.max(0,dt);this.actor.speed=0;if(fall.elapsed>=fall.duration)delete this.actor.knockdown;return {collision:null};}
  const p=this.actor,walk=this.mode==='walk',boat=this.mode==='boat',swim=walk&&!!p.swim,spec=swim?SWIM:TRAVEL_MODES[this.mode],settle=boat||swim?floatBoat:rideDeck;
  const up=keys.has('KeyW')||keys.has('ArrowUp'),down=keys.has('KeyS')||keys.has('ArrowDown'),space=keys.has('Space'),brake=!walk&&space; // on foot Space is the jump
  if(walk&&space&&!this.spaceHeld)this.jump();this.spaceHeld=space; // once a press, from any of keyboard, pad and touch
  const flying=walk&&p.air>0;if(flying){p.air+=p.rise*dt;p.rise-=JUMP.gravity*dt;if(p.air<=0){p.air=0;p.rise=0;}}
  const steer=(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)-(keys.has('KeyD')||keys.has('ArrowRight')?1:0)||(keys.tilt||0);
  const sprint=walk&&(this.sprint||keys.has('ShiftLeft')||keys.has('ShiftRight'));
  const base=brake?0:up===down?0:up?(sprint?spec.run:p.topSpeed??spec.speed):swim?SWIM.back:walk?-1.4:p.speed>.15?0:-1.3;
  const target=swim?base:base*slopeFactor(this.mode,gradeAhead(p,Math.sign(base))); // the sea bed's slope is nothing to a swimmer
  const acceleration=target===0||target*p.speed<0||Math.abs(target)<Math.abs(p.speed)?spec.braking:spec.acceleration*(spec.ease?1-spec.ease*Math.min(1,Math.abs(p.speed)/Math.abs(target)):1); // a boat: its full pull from rest, 30% of it left at its top speed
  if(!flying)p.speed+=clamp(target-p.speed,-acceleration*dt,acceleration*dt);p.steer+=(steer-p.steer)*(1-Math.exp(-dt*(walk?14:keys.gentle&&steer*p.steer>=0&&Math.abs(steer)>Math.abs(p.steer)?3:8))); /* bike and scooter on a phone: a tapped steering button is a small correction, as in the car (physics.js) */
  const before={...p},turn=p.steer*(swim?SWIM.turn:walk?2.8:boat?spec.turn*clamp(Math.abs(p.speed)/2.5,.12,1):1.6*clamp(Math.abs(p.speed)/2,.15,1))*dt*(p.speed<-.05?-1:1); // a boat comes round slowly, and hardly at all standing
  const travel=p.speed*dt,n=Math.max(1,Math.ceil(Math.abs(travel)/.15),Math.ceil(Math.abs(turn)/.08));let collision=null;
  for(let i=0;i<n;i++){
   const heading=p.heading+turn/n,q={...p,heading,x:p.x-Math.sin(heading)*travel/n,z:p.z-Math.cos(heading)*travel/n};
   collision=travelCollision(q,this.mode,this.world,[...this.parked(),...obstacles],[],p);
   if(collision&&boat){ // a hull turning beside a quay: its stern swings into it (the hull turns about its middle). The quay shoves it off, up to 10 cm a step, to whichever side is clear
    for(const d of [.03,.06,.1]){const c=[1,-1].map(sg=>({...q,...offset(q,sg*d,0)})).find(c=>!travelCollision(c,this.mode,this.world,[...this.parked(),...obstacles],[],p));if(c){Object.assign(q,{x:c.x,z:c.z});collision=null;break;}}
   }
   if(collision==='shore'&&swim&&travel>0){ // a swimmer at the bank: out of the water where a walker can stand within reach ahead
    const out=SWIM.climb.map(d=>({x:p.x-Math.sin(heading)*d,z:p.z-Math.cos(heading)*d,heading})).find(c=>!travelCollision({...p,...c,swim:false,afloat:undefined},'walk',this.world,[...this.parked(),...obstacles]));
    if(out){Object.assign(p,out,{speed:0,swim:false});delete p.afloat;delete p.deckY;rideDeck(p);return {collision:null,moved:gap(before,p),landed:true};}
   }
   if(collision==='water'&&walk&&!swim&&p.air>0&&travel>0){ // a jump at the water's edge: in he goes, where there is water to swim in just ahead
    const into=SWIM.dive.map(d=>({x:p.x-Math.sin(heading)*d,z:p.z-Math.cos(heading)*d,heading})).find(c=>!swimCollision({...p,...c,swim:true},this.world,[...this.parked(),...obstacles],[]));
    if(into){Object.assign(p,into,{swim:true,air:0,rise:0,speed:Math.min(Math.abs(p.speed),SWIM.speed)});delete p.deckY;floatBoat(p);return {collision:null,moved:gap(before,p),splash:true};}
   }
   if(collision){
    // Slide along what was hit (a wall, a bench, a parked bike) rather than stopping dead; a turn alone is always
    // tried, so someone pressed against a wall can still turn away. Head on, stop as before.
    const step=travel/n,turned={...p,heading};
    const blocked=c=>travelCollision(c,this.mode,this.world,[...this.parked(),...obstacles],[],p);
    // the slide backs off a hair (2.5 cm) so a body already touching the wall can move along it; it slides only when
    // one side is free and the other is not (a glancing push), never when both are (pushing straight at it)
    const back=Math.sign(step)*.025,at=(a,k)=>({...p,heading,x:p.x-Math.sin(heading+a)*step*Math.cos(a)*k+Math.sin(heading)*back*k,z:p.z-Math.cos(heading+a)*step*Math.cos(a)*k+Math.cos(heading)*back*k,f:Math.cos(a)});
    const free=a=>!blocked(at(a,.5))&&!blocked(at(a,1));
    let alt=null;for(const [i,a] of (walk?[.25,.5,.75,1,1.2]:boat||Math.abs(p.speed)<CRASH_SPEED?[.3,.6]:[.3]).entries()){const l=free(a),r=free(-a);if(l!==r){alt=at(l?a:-a,1);break;}if(l&&r){if(i===0&&!boat&&(walk||Math.abs(p.speed)<CRASH_SPEED))alt=at(p.steer<-.05?-a:a,1);break;}} /* both sides open at once: something narrow (a post), go round it on the steered side */ // a rider at crash speed slides off only a glancing scrape; anything squarer is a crash
    if(alt){const {f,...c}=alt;p.distance+=gap(p,c);Object.assign(p,{x:c.x,z:c.z,heading:c.heading});settle(p);p.speed*=Math.max(.4,f);collision=null;continue;}
    if(turn&&!travelCollision(turned,this.mode,this.world,[...this.parked(),...obstacles],[],p))p.heading=heading;
    p.speed=0;break;}
   p.distance+=gap(p,q);Object.assign(p,{x:q.x,z:q.z,heading:q.heading});settle(p); // on or off a raised deck (terrain.js); a boat on the water's level
  }
  if(this.riding)Object.assign(this.riding,p);
  if(collision&&!walk&&!boat /* a boat that runs into the quay just stops */&&Math.abs(before.speed)>=CRASH_SPEED){const v=Math.abs(before.speed);if(this.crash(v,obstacles)===false)return {collision,moved:gap(before,p)};return {collision,moved:gap(before,p),crashed:v};}
  return {collision,moved:gap(before,p)};
 }
 snapshot(){const copy=({visual,...actor})=>({...actor});return {mode:this.mode,sprint:this.sprint,actor:copy(this.actor),car:copy(this.car),cars:this.cars.map(copy),rides:this.rides.map(copy),choices:this.choices().map(({id,mode,label,distance,available})=>({id,mode,label,distance,available}))};}
}
