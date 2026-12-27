import {leavingBody,nudgeOut} from './contact-geometry.js';
import {prepareGraph,routePoint} from './mobility.js';
import {signalGreen,untilGreen,oncomingPasses} from './lane-model.js';
const hypot=(x,z)=>Math.sqrt(x*x+z*z); // not Math.hypot: in optimised code it allocated ~80 bytes a call (its arguments boxed)

export const BUS_DIMENSIONS=Object.freeze({city:{length:12,width:2.55,height:3.3,wheelbase:6},coach:{length:12,width:2.55,height:3.3,wheelbase:6},trunk:{length:15,width:2.55,height:3.3,wheelbase:7.6},tourist:{length:11.4,width:2.55,height:4.3,wheelbase:5.6}});
const dims=a=>BUS_DIMENSIONS[a.kind]||{length:(a.halfLength??2.36)*2,width:(a.halfWidth??.98)*2};
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function busSamples(p){const d=dims(p),c=Math.cos(p.heading),s=Math.sin(p.heading),out=[];for(let along=-d.length/2;along<=d.length/2+.01;along+=.5)for(const side of [-d.width/2,0,d.width/2])out.push([p.x+c*side+s*along,p.z-s*side+c*along]);return out;}
// Adjacent municipal road polygons do not always meet exactly: a hair-thin unmapped sliver at a seam is
// still road if there is mapped road on both sides of it. Buses used to stall on those for good.
const SEAM=.4;
function onRoad(world,x,z){if(world.roads.at(x,z))return true;return (world.roads.at(x+SEAM,z)&&world.roads.at(x-SEAM,z))||(world.roads.at(x,z+SEAM)&&world.roads.at(x,z-SEAM));}
// The footprint points of busSamples, tested as they are generated (no list, no closures: every bus, every step).
function freeAt(world,x,z){return onRoad(world,x,z)&&!world.buildings.at(x,z)&&!world.trafficForbidden?.at(x,z);}
export function busFitsRoad(p,world){
 if(!freeAt(world,p.x,p.z))return false;
 const d=dims(p),c=Math.cos(p.heading),s=Math.sin(p.heading),w=d.width/2;
 for(let along=-d.length/2;along<=d.length/2+.01;along+=.5)for(let k=-1;k<=1;k++){const side=k*w;if(!freeAt(world,p.x+c*side+s*along,p.z-s*side+c*along))return false;}
 return true;
}
// A bus that is hit hard is shoved off its route ("you cannot push other busses, I wanted to collide into one and I was stopped", Daniel,
// 27 Dec 2026: the player's speed was set to 0 at the first touch, in a car and in a bus alike). Over BUS_KNOCK.speed the bus takes a share
// of the player's way, by how long the player's vehicle is (a car a fifth, a bus over half), slides with friction and turns by where along
// its side the blow fell; the player keeps most of the rest. Under that speed it is a touch, and the old rule holds (the player stops).
// A knocked bus leaves its route for good: it stands where it came to rest until the player is away, then goes (the supply sends another).
export const BUS_KNOCK={speed:4,share:[.18,.55],over:11,boost:1.5,keep:.7,most:14,friction:5.5,spin:.035,spinMost:1.2,spinFade:2.2,rest:.25,stay:8};
// The way out of a touch: the shorter of sideways and along the bus. It was always sideways: a car that ran into the back of a bus at a
// crawl was set 2.6 m aside as if it had come from the side (seen frame by frame in the sandbox, 27 Dec 2026).
// -> {heading, shift} for contact-geometry.js nudgeOut (which shifts across the heading it is given)
export function busWayOut(b,player){
 const d=dims(b),bs=Math.sin(b.heading),bc=Math.cos(b.heading),side=(player.x-b.x)*bc-(player.z-b.z)*bs,along=(player.x-b.x)*bs+(player.z-b.z)*bc;
 const t=player.heading-b.heading,hl=player.halfLength??2.36,hw=player.halfWidth??.98;
 const outSide=d.width/2+hw+.05-Math.abs(side),outAlong=d.length/2+hl*Math.abs(Math.cos(t))+hw*Math.abs(Math.sin(t))+.05-Math.abs(along);
 return outAlong<outSide?{heading:b.heading-Math.PI/2,shift:outAlong*(along<0?-1:1),along:true}:{heading:b.heading,shift:outSide*(side<0?-1:1),along:false};
}
export function knockBus(b,player,K=BUS_KNOCK){
 const v=player.speed||0;if(!(Math.abs(v)>=K.speed))return false;
 const ps=Math.sin(player.heading),pc=Math.cos(player.heading),wall=b.knocked?.wall;
 if(wall&&(-ps*wall[0]-pc*wall[1])*Math.sign(v)>.3)return false; // wedged against a house or a vehicle that way (slide): to the player it is a wall, and a touch
 const bs=Math.sin(b.heading),bc=Math.cos(b.heading),share=Math.max(K.share[0],Math.min(K.share[1],(player.halfLength??2.36)/K.over));
 // a vehicle's way is (-sin h, -cos h) (contact-geometry.js leavingBody): the blow J is the player's way times its share
 const k=b.knocked??={vx:0,vz:0,spin:0,rest:null},jx=-ps*v*share,jz=-pc*v*share;k.vx+=jx*K.boost;k.vz+=jz*K.boost;const sp=hypot(k.vx,k.vz);if(sp>K.most){k.vx*=K.most/sp;k.vz*=K.most/sp;}
 // the turn: the blow's moment about the bus's middle, r x J with r along the bus's length where the player is (a heading that grows turns the other way round than r x J)
 const half=dims(b).length/2,along=Math.max(-half,Math.min(half,(player.x-b.x)*bs+(player.z-b.z)*bc));
 k.spin=Math.max(-K.spinMost,Math.min(K.spinMost,k.spin-K.spin*along*(bs*jz-bc*jx)));k.rest=null;
 b.speed=0;b.dwell=0;b.doorsOpen=false;player.speed=v*(1-share)*K.keep;return true;
}
// Separating axes of two boxes, without lists or closures (thousands of tests a step: probes ahead x vehicles near).
const halfL=p=>{const d=BUS_DIMENSIONS[p.kind];return d?d.length/2:(p.halfLength??2.36);},halfW=p=>{const d=BUS_DIMENSIONS[p.kind];return d?d.width/2:(p.halfWidth??.98);};
function apart(vx,vz,dx,dz,wa,la,ac,as,wb,lb,bc,bs){return Math.abs(dx*vx+dz*vz)>=wa*Math.abs(vx*ac-vz*as)+la*Math.abs(vx*as+vz*ac)+wb*Math.abs(vx*bc-vz*bs)+lb*Math.abs(vx*bs+vz*bc);}
export function busOverlaps(a,b,margin=0){const la=halfL(a)+margin,wa=halfW(a)+margin,lb=halfL(b),wb=halfW(b),dx=b.x-a.x,dz=b.z-a.z;if(hypot(dx,dz)>la+lb+3)return false;const ac=Math.cos(a.heading),as=Math.sin(a.heading),bc=Math.cos(b.heading),bs=Math.sin(b.heading);
 return !(apart(ac,-as,dx,dz,wa,la,ac,as,wb,lb,bc,bs)||apart(as,ac,dx,dz,wa,la,ac,as,wb,lb,bc,bs)||apart(bc,-bs,dx,dz,wa,la,ac,as,wb,lb,bc,bs)||apart(bs,bc,dx,dz,wa,la,ac,as,wb,lb,bc,bs));}
export function safeBusSweep(a,b,world){const distance=hypot(b.x-a.x,b.z-a.z),angle=turn(a.heading,b.heading);if(distance>.02&&Math.abs(angle)/distance>1/8)return false;const n=Math.max(1,Math.ceil(distance/.35),Math.ceil(Math.abs(angle)*dims(a).length/.35));const q=SWEEP;q.kind=a.kind;q.halfLength=a.halfLength;q.halfWidth=a.halfWidth;for(let i=0;i<=n;i++){const t=i/n;q.x=a.x+(b.x-a.x)*t;q.z=a.z+(b.z-a.z)*t;q.heading=a.heading+angle*t;if(!busFitsRoad(q,world))return false;}return true;}
const SWEEP={x:0,z:0,heading:0,kind:'city',halfLength:undefined,halfWidth:undefined}; // one pose reused along the sweep (a copy of the whole bus per 35 cm was the step's biggest garbage)
// Lane assignment: a route line from GTFS or OpenStreetMap usually follows the middle of the street, so
// both directions would share it head-on. `lanes` (from scripts/bus-lanes.mjs) holds a right-hand offset
// every LANE_STEP metres, as far right as the bus fits; buses then keep to their own side like cars.
export const LANE_STEP=3,BUS_LANE_OFFSETS=[1.6,1.2,.8,.4];
export const END_STAND=20,STREET_HOLD=20; // seconds a bus may stand at the end of its run, or held by the street, with the player beside it (step, below)
export function laneOffset(path,s){const l=path.lanes;if(!l?.length)return 0;const i=Math.max(0,Math.min(l.length-1,s/LANE_STEP)),k=Math.floor(i),t=i-k;return k+1<l.length?l[k]+(l[k+1]-l[k])*t:l[k];}
// `pull(s)` is an extra offset to the right: the bus pulling in to a stop and out again (busStopPull).
export function busPose(path,s,kind='city',pull=null){
 const at=s=>routePoint(path,s,laneOffset(path,s)+(pull?pull(s):0)),centre=at(s),front=at(s+3),rear=at(s-3);
 centre.kind=kind;centre.heading=Math.atan2(rear.x-front.x,rear.z-front.z);return centre; /* routePoint's point is fresh: no copy of it */
}
// Bus stops (dated stop poles from the data, `data.stops`). A path takes the stops beside its right-hand kerb
// (doors side) within reach of its line, or exactly its own stops when the data lists them (`stopIds`).
// `s` is where the bus centre halts: the front door level with the pole.
export const BUS_STOP_REACH=12,BUS_PULL_IN=22,BUS_PULL_OUT=16;
export function assignBusStops(path,stops=[]){
 if(path.kind==='tourist'||path.kind==='coach')return []; // sightseeing and charter coaches keep off HSL stops
 const own=path.stopIds&&new Set(path.stopIds),half=dims(path).length/2,out=[];let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
 for(const [x,z] of path.points){x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);}
 for(const stop of stops){if(own?!own.has(stop.id):stop.x<x0-BUS_STOP_REACH||stop.x>x1+BUS_STOP_REACH||stop.z<z0-BUS_STOP_REACH||stop.z>z1+BUS_STOP_REACH)continue;let best=own?25:BUS_STOP_REACH,at=null;
  for(let i=1;i<path.points.length;i++){const a=path.points[i-1],b=path.points[i],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((stop.x-a[0])*dx+(stop.z-a[1])*dz)/l2)),ox=stop.x-a[0]-dx*t,oz=stop.z-a[1]-dz*t,d=hypot(ox,oz);
   if(d<best&&(own||ox*-dz+oz*dx>0||d<1)){best=d;at=path.cumulative[i-1]+Math.sqrt(l2)*t;}}
  const s=at-half+1.5;if(at!==null&&s>path.start+BUS_PULL_IN&&s<path.end-BUS_PULL_OUT&&!out.some(o=>Math.abs(o.s-s)<30))out.push({id:stop.id,name:stop.name,s,x:stop.x,z:stop.z});}
 return out.sort((a,b)=>a.s-b.s);
}
// Sideways ease towards the kerb over BUS_PULL_IN metres, back out over BUS_PULL_OUT after the stop.
export function busStopPull(stop,amount){const e=t=>t<=0?0:t>=1?1:t*t*(3-2*t);return s=>amount*(s<=stop.s?e((s-stop.s+BUS_PULL_IN)/(BUS_PULL_IN-6)):1-e((s-stop.s)/BUS_PULL_OUT));}
// How far the bus may pull in at a stop: the most of 1.6 m whose whole swept approach and departure stays on
// mapped road; a kerb-side lane or a narrow street keeps the bus in its lane (0).
export function stopPullFor(path,stop,kind,world){
 for(const amount of [1.6,1.2,.8,.4]){const pull=busStopPull(stop,amount);let ok=true,previous=null;
  for(let s=stop.s-BUS_PULL_IN;s<=stop.s+BUS_PULL_OUT&&ok;s+=1){const p=busPose(path,s,kind,pull);ok=busFitsRoad(p,world)&&(!previous||safeBusSweep(previous,p,world));previous=p;}
  if(ok)return amount;}
 return 0;
}
// Doors stay open for a few seconds; deterministic per bus and stop so replays match.
export const busDwell=(bus,stopIndex)=>4+((bus.id*3+stopIndex*7)%5);
// Dated GTFS stop and departure-shape evidence, not a guessed parking grid.
// A stop coordinate is often on the kerb: only accept a nearby, fully road-clear
// body pose on the departure shape. No pavement permission is introduced.
export function stationBayPoses(data,world){const result=[];
 for(const line of ['78','611','600']){const stop=data.stationStops?.find(s=>s.lines?.includes(line));if(!stop)continue;
  const source=data.paths.find(p=>p.line===line&&p.destination!=='Rautatientori'&&hypot(p.points[0][0]-stop.x,p.points[0][1]-stop.z)<12);if(!source)continue;
  const a=source.points[0],b=source.points[1],length=hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length,heading=Math.atan2(-dx,-dz);let found;
  for(const along of [-3,0,3])for(const offset of [0,1,-1,2,-2]){const p={kind:source.kind,x:a[0]+dx*along-dz*offset,z:a[1]+dz*along+dx*offset,heading};if(!found&&busFitsRoad(p,world)&&!result.some(q=>busOverlaps(p,q,1))){found={...p,stopId:stop.id,platform:stop.platform,line,destination:source.destination,reference:'HSL 2026-09-16 station stop and departure shape; approximate standing position, not photo-surveyed bus pose'};}}
  if(found)result.push(found);
 }return result;
}
// Dense footprints/sweeps are checked once at load, not for every bus each frame.
// The GTFS line may lie between lanes. Try a consistent right offset per section;
// never snap a bus sideways frame-by-frame or send it onto random car roads.
export function usableBusPaths(data,world){const good=[];for(const source of data.paths||[]){if(source.kind==='tourist'&&!source.verified)continue;const graph=prepareGraph({nodes:[0,1],edges:[{...source,from:0,to:1,lane:0}]}),base=graph.edges[0];if(base.length<40)continue;
 for(const offset of [0,1.5,3]){const points=[];for(let s=0;s<base.length;s+=3){const p=routePoint(base,s,offset);points.push([p.x,p.z]);}const end=routePoint(base,base.length,offset);points.push([end.x,end.z]);const path=prepareGraph({nodes:[0,1],edges:[{...source,points,from:0,to:1,lane:0,offset}]}).edges[0];path.id=source.id;let start=null,previous=null;
  const finish=s=>{if(start!==null&&s-start>=60)good.push({...path,start:start+1,end:s-1,kind:source.kind||'city',segmentId:source.id+':'+offset+':'+start});start=null;};
  for(let s=8;s<=path.length-8;s+=3){const p=busPose(path,s,source.kind||'city'),valid=busFitsRoad(p,world)&&(!previous||safeBusSweep(previous,p,world));if(valid){if(start===null)start=s;}else finish(s-3);previous=p;}finish(path.length-8);
  // Prefer real GTFS lane location whenever it fits; do not double the fleet.
  if(good.some(p=>p.id===source.id))break;
 }}return good;}

// Lateral offsets for one usable path (prepared edge with start/end). `target(s)` gives the car lane of the
// same direction nearby (signed offset), so buses share lanes with cars; without one the bus keeps as far
// right as it fits. The offset changes by at most 0.15 m per metre, and every pose and sweep between start
// and end is checked like the route line was; where a shifted pose does not fit, that stretch falls back
// towards the verified line.
export function busLaneOffsets(path,world,kind=path.kind||'city',target=()=>null){
 const n=Math.ceil(path.length/LANE_STEP)+1,lanes=new Array(n).fill(0);
 const fits=(s,o)=>{const c=routePoint(path,s,o),f=routePoint(path,s+3,o),r=routePoint(path,s-3,o);return busFitsRoad({...c,kind,heading:Math.atan2(r.x-f.x,r.z-f.z)},world);};
 for(let i=0;i<n;i++){const s=i*LANE_STEP;if(s<path.start-6||s>path.end+6)continue;const t=target(s);
  if(t!==null&&fits(s,t)){lanes[i]=t;continue;}for(const o of BUS_LANE_OFFSETS)if(fits(s,o)){lanes[i]=o;break;}}
 // A circuit closes on itself (end == loopTo), so both ends of the closing stretch share one offset.
 const close=()=>{if(path.loopTo==null)return;const at=s=>Math.round(s/LANE_STEP),ends=[...Array(9).keys()].flatMap(k=>[at(path.loopTo)+k-4,at(path.end)+k-4]).filter(i=>i>=0&&i<n),v=Math.min(...ends.map(i=>lanes[i]));for(const i of ends)lanes[i]=v;};
 const smooth=()=>{close();for(let k=0;k<2;k++){for(let i=1;i<n;i++)lanes[i]=Math.max(lanes[i-1]-.45,Math.min(lanes[i-1]+.45,lanes[i]));for(let i=n-2;i>=0;i--)lanes[i]=Math.max(lanes[i+1]-.45,Math.min(lanes[i+1]+.45,lanes[i]));}close();};
 const probe={...path,lanes};
 for(let pass=0;pass<10;pass++){smooth();let bad=false,previous=null;
  for(let s=path.start;s<=path.end;s+=1){const p=busPose(probe,s,kind);if(!busFitsRoad(p,world)||previous&&!safeBusSweep(previous,p,world)){bad=true;const i=Math.round(s/LANE_STEP);for(let j=Math.max(0,i-2);j<=Math.min(n-1,i+2);j++)lanes[j]=Math.sign(lanes[j])*Math.max(0,Math.abs(lanes[j])-.4);}previous=p;}
  if(!bad)return lanes.map(v=>+v.toFixed(2));}
 return new Array(n).fill(0);
}
// A path's poses every 15 m ([s, x, z, ...]), sampled once: the supply (every 4 s) looked for the nearest point of all 431
// paths by posing a bus every 15 m along each, a 30-60 ms frame.
function routeSamples(path){if(path._samples)return path._samples;const a=[];for(let s=path.start;s<=path.end;s+=15){const p=busPose(path,s,path.kind);a.push(s,p.x,p.z);}return path._samples=Float64Array.from(a);}
// No bus appears in view: within `near` metres of the player, a place the camera sees (the view test's sphere `reach` wide: a bus is 12 m long) gets none.
export const BUS_VIEW={near:300,reach:9};
export class BusSimulation{
 constructor(data,world,{cityCount=6,trunkCount=2,touristCount=3,coachCount=2}={}){this.world=world;this.paths=data.clearancePrecomputed?data.paths.filter(p=>p.kind!=='tourist'||p.verified).map(p=>({...prepareGraph({nodes:[0,1],edges:[{...p,from:0,to:1,lane:0}]}).edges[0],id:p.id})):usableBusPaths(data,world);this.stationBays=[...(data.stationBays||[]),...(data.sightseeingBays||[])];this.cityCount=Math.min(6,cityCount);this.trunkCount=Math.min(2,trunkCount);this.touristCount=Math.min(3,touristCount);this.coachCount=Math.min(2,coachCount);this.buses=[];this.obstacles=[];this.bodies=[];this.time=0;this.supplyAt=4;
  this.signalPoints=data.signals||[];this.stops=[];this.addStops(data.stops);
 }
 // Paths and stops arriving later (a map extension's transit.json), prepared like the city's own.
 addPaths(data){const paths=(data.paths||[]).map(p=>({...prepareGraph({nodes:[0,1],edges:[{...p,from:0,to:1,lane:0}]}).edges[0],id:p.id}));this.paths.push(...paths);this.addStops(data.stops,paths);this.signalPoints.push(...(data.signals||[]));return paths;}
 addStops(stops=[],paths=this.paths){this.stops.push(...stops);for(const p of paths)p.busStops=assignBusStops(p,this.stops);}
 // Standing buses (station and tour bays) belong at the kerb, not in a car lane: nothing behind them could
 // ever pass. `laneTaken(box)` (from mobility.js) says whether a body would cover a car lane; a bay that does
 // moves sideways in 25 cm steps until it is clear and still fits; otherwise cars steer around it.
 keepBaysClear(laneTaken){
  for(const bay of this.stationBays){const box=b=>({x:b.x,z:b.z,heading:b.heading,hl:dims(b).length/2,hw:dims(b).width/2});if(!laneTaken(box(bay)))continue;
   const c=Math.cos(bay.heading),s=Math.sin(bay.heading);let moved=null;
   for(let k=.25;k<=3&&!moved;k+=.25)for(const side of [1,-1]){const p={...bay,x:bay.x+c*k*side,z:bay.z-s*k*side};if(busFitsRoad(p,this.world)&&!laneTaken(box(p))){moved=p;break;}}
   if(moved)Object.assign(bay,{x:moved.x,z:moved.z});}
 }
 // Fallback for paths no road graph has annotated (mobility.attachBuses gives signalStops): mapped signal
 // points near the route, found once per path when first needed.
 legacySignals(path){if(path.signals)return path.signals;path.signals=[];for(const [id,signal]of this.signalPoints.entries()){let best=12,at=null;for(let i=1;i<path.points.length;i++){const a=path.points[i-1],b=path.points[i],dx=b[0]-a[0],dz=b[1]-a[1],l=hypot(dx,dz),t=Math.max(0,Math.min(1,((signal.p[0]-a[0])*dx+(signal.p[1]-a[1])*dz)/(l*l||1))),distance=hypot(signal.p[0]-a[0]-dx*t,signal.p[1]-a[1]-dz*t);if(distance<best){best=distance;at=path.cumulative[i-1]+t*l;}}if(at!==null&&at>path.start&&at<path.end+10)path.signals.push({id,s:at});}return path.signals;}
 cap(kind){return kind==='city'?this.cityCount:kind==='trunk'?this.trunkCount:kind==='coach'?this.coachCount:this.touristCount;}
 reset(player,traffic=[]){this.buses=[];const clear=p=>!traffic.some(o=>o.edge!==null&&busOverlaps(p,o,1));for(const bay of this.stationBays){if(!clear(bay)||hypot(bay.x-player.x,bay.z-player.z)>(bay.radius||650)||!busFitsRoad(bay,this.world)||busOverlaps(bay,player,2)||this.buses.some(b=>busOverlaps(b,bay,1)))continue;const id='station-bay-'+(bay.stopId||bay.line)+(bay.radius?'-'+Math.round(bay.z):'');this.buses.push({...bay,id:this.buses.length,parked:true,speed:0,edge:true,path:{id,segmentId:id,line:bay.line,destination:bay.destination}});}const used=new Set();for(const kind of ['city','trunk','tourist','coach']){const count=this.cap(kind);const candidates=this.paths.filter(p=>p.kind===kind).map(path=>{const a=routeSamples(path);let best=Infinity,at=path.start;for(let i=0;i<a.length;i+=3){const d=hypot(a[i+1]-player.x,a[i+2]-player.z);if(d<best){best=d;at=a[i];}}return {path,best,at};}).filter(p=>p.best<650).sort((a,b)=>a.best-b.best);let added=0;for(const {path,at}of candidates){if(added>=count)break;if(used.has(path.id))continue;let s=path.end-at<90?path.start+5:Math.min(path.end-25,Math.max(path.start,at+65+added*45)),p=busPose(path,s,kind);const distance=hypot(p.x-player.x,p.z-player.z);if(!busFitsRoad(p,this.world)||!clear(p)||distance<30||distance>650||this.supplying&&distance<BUS_VIEW.near&&this.visibilityTest?.(p,BUS_VIEW.reach)||/* no bus appearing in view */this.buses.some(b=>hypot(b.x-p.x,b.z-p.z)<55))continue;this.buses.push({id:this.buses.length,path,s,speed:0,edge:true,...p});used.add(path.id);added++;}}this.refreshObstacles();}
 // Every step: five sample boxes along each bus and one body per bus, written into objects kept on the bus (a fresh
 // {...bus} copy for each, five a bus a step, was a steady source of garbage).
 refreshObstacles(){const obs=this.obstacles=[],bodies=this.bodies=[];
  for(const b of this.buses){const d=dims(b),reach=d.length/2-2,sin=Math.sin(b.heading),cos=Math.cos(b.heading),cache=b._obstacles??=[{},{},{},{},{}];
   for(let i=0;i<5;i++){const o=cache[i],along=(i/2-1)*reach;for(const k in b)if(k!=='_obstacles'&&k!=='_body')o[k]=b[k];o.x=b.x+sin*along;o.z=b.z+cos*along;o.busId=b.id;o.bus=true;o.ref=b;obs.push(o);}
   const body=b._body??={};body.x=b.x;body.z=b.z;body.heading=b.heading;body.hl=d.length/2;body.hw=d.width/2;body.speed=b.speed;body.ref=b;bodies.push(body);}}
 step(dt,player,traffic=[]){this.time+=dt;if(this.time>this.supplyAt){this.supplyAt=this.time+4;const previous=this.buses.filter(b=>hypot(b.x-player.x,b.z-player.z)<550);this.supplying=true;try{this.reset(player);}finally{this.supplying=false;}const candidates=this.buses;this.buses=previous;for(const c of candidates){
   // Fixed, mapped bay occupants have their own bounded slots. Moving buses
   // must not consume them before a continuous drive reaches the station.
   const count=this.buses.filter(b=>!b.parked&&b.kind===c.kind).length;
   const blocked=this.buses.some(b=>b.path.id===c.path.id||(c.parked?busOverlaps(c,b,1):hypot(b.x-c.x,b.z-c.z)<55))
    ||c.parked&&hypot(c.x-player.x,c.z-player.z)<BUS_VIEW.near&&!!this.visibilityTest?.(c,BUS_VIEW.reach); // a bus at rest in its bay does not appear while the bay is looked at either ("a bus spawned out of thin air there", Daniel at Nørreport, 25 Dec 2026): it is there once the camera has turned away
   if((c.parked||count<this.cap(c.kind))&&!blocked&&!traffic.some(o=>o.edge!==null&&busOverlaps(c,o,1)))this.buses.push(c);
  }this.buses.forEach((b,i)=>b.id=i);}
  const all=this._all??=[];all.length=0;all.push(player);for(let i=0;i<traffic.length;i++)all.push(traffic[i]);for(let i=0;i<this.buses.length;i++)all.push(this.buses[i]); /* one list a step, not two fresh copies of all traffic per bus */
  for(const b of this.buses){if(b.knocked){this.slide(b,dt,player,traffic);continue;}if(b.parked)continue;b.redFor=0;
   // At a stop: doors open, then close a moment before it pulls out.
   if(b.dwell>0){b.dwell=Math.max(0,b.dwell-dt);b.speed=0;b.held=0;b.doorsOpen=b.dwell>.8;continue;}
   let desired=Math.min(30/3.6,b.path.speedLimitKmh?b.path.speedLimitKmh/3.6:30/3.6),remaining=b.path.end-b.s;if(b.path.loopTo==null)desired=Math.min(desired,Math.sqrt(Math.max(0,remaining-.4)*2));
   const stops=b.path.busStops||[];if(b.stop&&b.s>b.stop.s+BUS_PULL_OUT){b.stop=null;b.pull=null;}
   if(b.nextStop==null){const i=stops.findIndex(st=>st.s-b.s>BUS_PULL_IN);b.nextStop=i<0?stops.length:i;}
   if(!b.stop&&b.nextStop<stops.length&&stops[b.nextStop].s-b.s<=80){const st=stops[b.nextStop++];
    if(st.s-b.s>BUS_PULL_IN-1){st.pull??={};st.pull[b.kind]??=stopPullFor(b.path,st,b.kind,this.world);b.stop=st;b.served=false;b.pull=st.pull[b.kind]?busStopPull(st,st.pull[b.kind]):null;}}
   if(b.stop&&!b.served){const gap=b.stop.s-b.s;if(gap<.5){b.served=true;b.dwell=busDwell(b,stops.indexOf(b.stop));b.doorsOpen=true;b.speed=0;continue;}desired=Math.min(desired,Math.sqrt(Math.max(0,gap-.3)*1.6));}
   if(b.path.signalStops){for(const g of b.path.signalStops){const gap=g.s-b.s-dims(b).length/2;if(gap<0)continue;if(gap>45)break;if(!signalGreen(g.signal,g.group,this.time)&&gap>b.speed*b.speed/6-.5){b.redFor=untilGreen(g.signal,g.group,this.time);desired=Math.min(desired,Math.sqrt(Math.max(0,gap-1)*2));}break;}}
   else for(const light of this.legacySignals(b.path)){const dist=light.s-b.s;if(dist<8||dist>45)continue;const phase=(this.time+light.id*2.13)%32,northSouth=Math.abs(Math.cos(b.heading))>.707,green=northSouth?phase<13:phase>=16&&phase<29;if(!green)desired=Math.min(desired,Math.sqrt(Math.max(0,dist-BUS_DIMENSIONS[b.kind].length/2-3)*2));}
   // Full long footprint probes, including lateral cross traffic; conservative
   // early braking prevents a long body from clipping cars on a shallow turn.
   // Only what lies ahead of the front counts: a car waiting in the next lane beside the bus is not in its way.
   // Last resort for two vehicles that wait on each other head-on (mismatched mapped lanes): after 2 s the
   // bus squeezes past that one vehicle; everything else is still respected.
   if(b.unjam&&this.time>b.unjamUntil&&!(b.unjam.edge!==null&&busOverlaps(b,b.unjam)))b.unjam=null; // keeps going until clear of it
   const other=b.holdBy;b.gridlock=other&&other.holdBy===b&&b.speed<.1&&(!this.buses.includes(other)||b.id<other.id)?(b.gridlock||0)+dt:0;
   if(b.gridlock>2){b.unjam=other;b.unjamUntil=this.time+5;b.gridlock=0;}
   const others=this._others??=[],fx=-Math.sin(b.heading),fz=-Math.cos(b.heading),reach=dims(b).length/2-2.5;others.length=0;for(let i=0;i<all.length;i++){const o=all[i];if(o!==b&&o.edge!==null&&(!b.unjam||o!==b.unjam&&o.ref!==b.unjam)&&Math.abs(o.x-b.x)<40&&Math.abs(o.z-b.z)<40&&(o.x-b.x)*fx+(o.z-b.z)*fz>reach&&!oncomingPasses(b,o))others.push(o);}b.holdBy=null;
   for(let ahead=2;ahead<28;ahead+=2){const p=busPose(b.path,Math.min(b.path.end,b.s+ahead),b.kind,b.pull),o=others.find(o=>busOverlaps(p,o,.25));if(o){desired=Math.min(desired,Math.sqrt(Math.max(0,ahead-3)*2));b.holdBy=o.ref||o;break;}}
   b.speed+=Math.max(-3.2*dt,Math.min(1.1*dt,desired-b.speed));const nextS=Math.min(b.path.end,b.s+b.speed*dt),next=busPose(b.path,nextS,b.kind,b.pull);
   // Authored street furniture can change after offline road validation. Check a
   // metre ahead periodically against the live world before entering it.
   if(!b.clearUntil||nextS>b.clearUntil){const checkS=Math.min(b.path.end,nextS+1),check=busPose(b.path,checkS,b.kind,b.pull);b.clearUntil=safeBusSweep(b,check,this.world)?checkS:0;}
   let hit=null;for(let i=0;i<all.length;i++){const o=all[i];if(o!==b&&o.edge!==null&&(!b.unjam||o!==b.unjam&&o.ref!==b.unjam)&&busOverlaps(next,o)&&(o===player||!busOverlaps(b,o))){hit=o;break;}} /* the player's car blocks even when already touching (a nudge-out that failed against a kerb left it overlapping, and the bus crept on through it); a traffic car it already overlaps does not, so two can still part */
   if(!b.clearUntil||hit){b.speed=0;b.held=(b.held||0)+dt;if(hit)b.holdBy=hit.ref||hit;}else{b.s=nextS;Object.assign(b,next);b.held=0;}
   // A bus that has finished its route, or is held by live furniture for a long time, restarts its route once the
   // player is well away. It used to wait at a route end until the player was 450 m off, standing in a live lane.
   // Sightseeing circuits close on themselves: the usable end lies on the same spot as `loopTo`, so the bus carries straight on.
   if(b.path.loopTo!=null&&remaining<1.5){b.s=b.path.loopTo-remaining;b.clearUntil=0;b.stop=b.pull=b.nextStop=null;Object.assign(b,busPose(b.path,b.s,b.kind));continue;}
   // Out of the camera's view counts as away too (main.js sets visibilityTest), so a bus at the end of its
   // mapped run does not stand in a live lane for as long as the player stays nearby.
   // At the end of its mapped run a bus stands like a parked one: cars steer round it (mobility.js).
   b.standing=remaining<1;b.standFor=b.standing?(b.standFor||0)+dt:0;
   // Near the player and in view it stood for as long as the player stayed, and at a junction that was thirty cars standing
   // round it for as long (2026-12-24: a 14 and a 23 at the ends of their runs by Sortedams Sø; a 26 at Peter Bangs Vej).
   // So after END_STAND s at the end of its run, or STREET_HOLD s held by the street itself (it does not fit ahead: no
   // vehicle will ever let it on), it goes whatever the distance.
   const distance=hypot(b.x-player.x,b.z-player.z),away=distance>150||distance>40&&this.visibilityTest&&!this.visibilityTest(b)||b.standFor>20&&distance>60||b.standFor>END_STAND||!b.clearUntil&&(b.held||0)>STREET_HOLD;
   // The route start must be clear: restarting on top of queued cars used to wedge them inside the bus.
   if((remaining<1||(b.held||0)>12)&&away){const start=busPose(b.path,b.path.start,b.kind);if(![player,...traffic,...this.buses].some(o=>o!==b&&o.edge!==null&&busOverlaps(start,o,1))){b.s=b.path.start;b.held=0;b.clearUntil=0;b.stop=b.pull=b.nextStop=null;Object.assign(b,start);}else b.done=true;}
  }
  // A bus that cannot restart leaves the street; the supply brings a new one in later.
  if(this.buses.some(b=>b.done)){this.buses=this.buses.filter(b=>!b.done);this.buses.forEach((b,i)=>b.id=i);}
  // Stop player contact against the actual 12/13 m body, never a tiny car box.
  for(const b of this.buses)if(!player.cinematic&&busOverlaps(b,player)){ /* the trailer's car is placed, not pushed: it keeps behind the bus instead (cine-drive.js) */if(b.knocked&&b.knocked.rest===null&&hypot(b.knocked.vx,b.knocked.vz)>Math.abs(player.speed||0))continue; /* just shoved and still going away faster than the player comes: no second rule in the frames they still overlap (the touch rule stopped the player dead and set it 2.4 m aside, seen in the sandbox) */{const hit=Math.abs(player.speed||0);if(knockBus(b,player)){this.knocks=(this.knocks||0)+1;this.knockSpeed=Math.max(this.knockSpeed||0,hit);continue;}} /* hit hard: the bus goes, the player keeps part of its way (BUS_KNOCK) */if(!leavingBody(player,dt,b))player.speed=0;b.speed=0;const out=busWayOut(b,player);nudgeOut(player,out.heading,out.shift,this.world);}
  this.refreshObstacles();
 }
 // A knocked bus: it slides and turns, slower by friction, and stops dead at a house, at another bus and at any vehicle in its way (it
 // slid through the queue ahead: 200 m down Nørre Voldgade with the throttle held, in the sandbox). At rest it is a wreck where it stands,
 // and is taken off the street once the player is far or cannot see it.
 slide(b,dt,player,traffic=[]){const k=b.knocked,K=BUS_KNOCK;b.speed=0;
  if(k.rest===null){const sp=hypot(k.vx,k.vz),to={kind:b.kind,x:b.x+k.vx*dt,z:b.z+k.vz*dt,heading:b.heading+k.spin*dt};
   if(this.inHouse(to)||this.buses.some(o=>o!==b&&!o.done&&busOverlaps(to,o))||traffic.some(o=>o.edge!==null&&o!==player&&busOverlaps(to,o))){if(sp>1e-6)k.wall=[k.vx/sp,k.vz/sp];k.vx=k.vz=k.spin=0;}else{b.x=to.x;b.z=to.z;b.heading=to.heading;if(sp>.5)k.wall=null;}
   const left=Math.max(0,sp-K.friction*dt),f=sp>1e-6?left/sp:0;k.vx*=f;k.vz*=f;k.spin*=Math.exp(-K.spinFade*dt);
   if(left<K.rest&&Math.abs(k.spin)<.05){k.rest=0;k.vx=k.vz=k.spin=0;}return;}
  k.rest+=dt;const d=hypot(b.x-player.x,b.z-player.z);if(k.rest>K.stay&&(d>150||d>40&&this.visibilityTest&&!this.visibilityTest(b)))b.done=true;
 }
 inHouse(p){const d=dims(p),c=Math.cos(p.heading),s=Math.sin(p.heading),w=d.width/2;for(const along of [-d.length/2,0,d.length/2])for(const side of [-w,w])if(this.world.buildings.at(p.x+c*side+s*along,p.z-s*side+c*along))return true;return false;}
 snapshot(){return this.buses.map(({id,kind,path,x,z,heading,speed,parked,stopId,platform,dwell,doorsOpen,stop,held,clearUntil,redFor,holdBy})=>({id,kind,line:path.line,destination:path.destination,x,z,heading,speed,parked:!!parked,stopId,platform,dwelling:dwell>0,doorsOpen:!!doorsOpen,busStop:dwell>0?stop?.name||null:null,held:Math.round(held||0),why:parked||dwell>0?'':held>0&&!clearUntil?'street':redFor>0?'signal':holdBy?'traffic':''}));} /* held (s) and why: a bus that stands, read off the live game ('street': it does not fit ahead) */
}
