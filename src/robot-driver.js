// The robot driver (2026-12-22). It drives the traffic lanes with the game's own driving step (physics.js driveStep, the
// same colliders the player's car meets) and says where a car does not get through: a house, a wall, a tree or a
// piece of street furniture standing in a lane, or water under it. Traffic follows its lanes without asking the
// colliders, so such a spot is one where the game's cars drive through something and the player is stopped by it.
// After bikenyc.netlify.app's "robot cyclist that rode around looking for places to get stuck" (Daniel: "how do we
// mimic this?").
//
// In the game: `await openCityDrive.robotDrive()` in the console (main.js hands over its world and lanes); it takes a
// minute or two and the game stands still meanwhile. It sees the solid world only: no traffic, parked cars or people.
import {driveStep,makeCar,carSamples} from './physics.js';
import {routePoint} from './mobility.js';
import {vehicleFitsRoad} from './road-safety.js';
import {insidePlayable} from './geo.js';

export const ROBOT=Object.freeze({speed:7,dt:1/30,ahead:4.5,stall:2,skip:6,probe:30,sample:2,onLine:1.2,join:6});
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(v,a,b)=>v<a?a:v>b?b:v;

// The line a car keeps on a lane: the lane's own offset from the middle of the street, a point every 2 m.
export function laneLine(edge,step=ROBOT.sample){
 const n=Math.max(1,Math.ceil(edge.length/step)),pts=[];
 for(let i=0;i<=n;i++){const p=routePoint(edge,edge.length*i/n,edge.lane);pts.push([p.x,p.z]);}
 return pts;
}
// Whether the game's traffic drives this lane: its own test (Mobility.fits: a car's outline every 2 m on the road and
// clear of the houses traffic knows). A lane that fails it is routed round, so a stop there is no car through a wall.
export function trafficDrives(edge,world){
 if(edge.fits!==undefined)return edge.fits;
 for(let s=Math.min(1,edge.length/2);s<edge.length;s+=2)if(!vehicleFitsRoad(routePoint(edge,s),world))return false;
 return true;
}
const measure=points=>{const cum=[0];for(let i=1;i<points.length;i++)cum.push(cum[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));return cum;};
// The point of the line at arc length s and the line's direction there; past the end it runs straight on.
function at(points,cum,s){
 const n=points.length,L=cum[n-1];
 if(s>=L){const a=points[n-2]||points[0],b=points[n-1],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l;return [b[0]+ux*(s-L),b[1]+uz*(s-L),ux,uz];}
 let i=1;while(i<n-1&&cum[i]<s)i++;
 const a=points[i-1],b=points[i],l=cum[i]-cum[i-1]||1,t=(Math.max(0,s)-cum[i-1])/l;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,(b[0]-a[0])/l,(b[1]-a[1])/l];
}
// The arc length between `from` and `to` nearest to (x, z), and how far off the line that is.
function nearest(points,cum,x,z,from,to){
 let best=from,d=Infinity;
 for(let i=1;i<points.length;i++){
  if(cum[i]<from||cum[i-1]>to)continue;
  const a=points[i-1],b=points[i],ex=b[0]-a[0],ez=b[1]-a[1],l2=ex*ex+ez*ez||1,t=clamp(((x-a[0])*ex+(z-a[1])*ez)/l2,0,1);
  const s=clamp(cum[i-1]+t*Math.sqrt(l2),from,to),q=at(points,cum,s),e=Math.hypot(q[0]-x,q[1]-z);if(e<d){d=e;best=s;}
 }
 return [best,d];
}
const houses=world=>world.collisionBuildings||world.buildings;
const free=(world,p)=>!world.objects?.overlap?.(p)&&!carSamples(p).some(([x,z])=>houses(world).at(x,z));
// What stands in the way: the first solid thing under the car's outline, from where it stands to 2.4 m ahead.
function blocker(world,car){
 for(const d of [0,.6,1.2,1.8,2.4]){
  const p={...car,x:car.x-Math.sin(car.heading)*d,z:car.z-Math.cos(car.heading)*d},item=world.objects?.overlap?.(p);
  if(item)return {type:'object',name:String(item.name||item.kind||item.type||item.id||'object'),id:item.id??null};
  for(const [x,z] of carSamples(p)){const h=houses(world).at(x,z);if(h)return {type:'building',name:String(h.name||h.kind||'building'),id:h.id??null};}
 }
 return null;
}

// Drives one line from its first point to its last. A stop is a place where the car made no way for `stall` seconds
// (2 s: set down on a 15 degree bridge ramp the car first rolls back while its pedal goes down; at 1.2 s that was a stop):
// {x, z, line (the lane line's own point there), h (the car's heading there), s, kind (what the driving step called it: building, water, boundary; or stalled), off (metres from the line:
// under ROBOT.onLine the lane itself is shut, further out the robot ran wide in a bend), what (the thing in the way),
// traffic (the game's cars drive this lane: they go through what stopped the robot; added by driveLanes),
// through (the line itself runs into a house 3 m on: a gateway or a house on the lane; false: only the car's side
// touches), gap (metres along the line to the next place a car can stand)}.
// After a stop the car is set down on the line past it and drives on, so one lane can report several.
export function driveLine(points,world,options={}){
 const {speed,dt,ahead,stall,skip,probe}={...ROBOT,...options},cum=measure(points),L=cum[cum.length-1],stops=[],keys=new Set(),trace=options.trace?[]:null; // trace: the car five times a second, for looking into one lane
 const pose=s=>{const q=at(points,cum,s);return {x:q[0],z:q[1],heading:Math.atan2(-q[2],-q[3])};},place=s=>{const q=pose(s);return makeCar(q.x,q.z,q.heading);};
 let s=0,car=place(0),t=0,mark=0,markT=0,strays=0,last=null,off=0;const budget=L/speed*5+30;
 while(s<L-1&&t<budget){
  const q=at(points,cum,s+ahead),err=wrap(Math.atan2(-(q[0]-car.x),-(q[1]-car.z))-car.heading),limit=Math.abs(err)>.6?2.5:speed;
  keys.clear();keys.tilt=clamp(err*2.2,-1,1);if(car.speed<limit)keys.add('KeyW');else if(car.speed>limit+1.5)keys.add('Space');
  const r=driveStep(car,keys,dt,world);t+=dt;if(r.collision)last=r.collision;
  if(trace&&trace.length<400&&Math.floor(t*5)!==Math.floor((t-dt)*5))trace.push({t:+t.toFixed(1),s:+s.toFixed(1),x:+car.x.toFixed(1),z:+car.z.toFixed(1),speed:+car.speed.toFixed(2),y:+(car.y||0).toFixed(2),pitch:+(car.pitch||0).toFixed(3),hit:r.collision||'',road:!!r.onRoad});
  const near=nearest(points,cum,car.x,car.z,Math.max(0,s-1),s+12);if(near[0]>s)s=near[0];off=near[1];
  if(off>4&&!r.collision){strays++;car=place(s);mark=s;markT=t;last=null;continue;} // the bend was tighter than the car turns: back on the line, no finding
  if(s-mark>.3){mark=s;markT=t;last=null;continue;}
  if(t-markT<stall)continue;
  const front=at(points,cum,s+3),here=at(points,cum,s),stop={x:+car.x.toFixed(1),z:+car.z.toFixed(1),line:[+here[0].toFixed(1),+here[1].toFixed(1)],h:+car.heading.toFixed(2),s:+s.toFixed(1),kind:last||'stalled',off:+off.toFixed(1),what:blocker(world,car),through:!!houses(world).at(front[0],front[1])};stops.push(stop);
  let on=false;for(let d=skip;d<=probe&&!on;d+=skip/2){if(s+d>=L-1){stop.gap=+(L-s).toFixed(1);s=L;on=true;}else if(free(world,pose(s+d))){stop.gap=d;s+=d;car=place(s);on=true;}}
  if(!on){stop.rest=+(L-s).toFixed(1);break;} // nowhere to stand for 30 m: the rest of this lane is not driven
  mark=s;markT=t;last=null;
 }
 return {length:L,stops,strays,seconds:t,done:s>=L-1,...(trace?{trace}:{})};
}

// Stops within 6 m of each other at the same thing are one finding, with the number of lanes that met it.
export function joinStops(stops,join=ROBOT.join){
 const out=[];
 for(const s of stops){
  const key=s.what?`${s.what.type}:${s.what.id??s.what.name}`:s.kind,f=out.find(o=>o.key===key&&Math.hypot(o.x-s.x,o.z-s.z)<join);
  if(f){f.lanes++;f.off=Math.min(f.off,s.off);f.through||=!!s.through;f.traffic||=!!s.traffic;f.gap=Math.max(f.gap||0,s.gap||0);}else out.push({key,x:s.x,z:s.z,h:s.h,kind:s.kind,off:s.off,what:s.what,through:!!s.through,traffic:!!s.traffic,gap:s.gap||0,lanes:1,edge:s.edge,...(s.rest?{rest:s.rest}:{})});
 }
 return out.sort((a,b)=>b.traffic-a.traffic||a.off-b.off||b.lanes-a.lanes); // first where the game's own cars drive
}

// Every lane inside the map. Works in slices of `slice` ms with a pause between, so the page stays alive.
// only: the indices of the lanes to drive (with trace: true the car's trace comes back with them), for looking into a finding.
export async function driveLanes({world,edges,slice=60,onProgress=null,limit=Infinity,only=null,...options}){
 const now=()=>globalThis.performance?.now?.()??Date.now(),started=now(),stops=[],traces=[];let lanes=0,km=0,strays=0,undone=0,seconds=0,tick=now();
 for(let i=0;i<edges.length&&lanes<limit;i++){
  const e=edges[i];if(only&&!only.includes(i)||!(e.length>3)||!e.cumulative||e.points.some(p=>!insidePlayable(p[0],p[1],8)))continue;
  const r=driveLine(laneLine(e),world,options);if(r.trace)traces.push({edge:i,length:+r.length.toFixed(1),trace:r.trace});lanes++;km+=r.length/1000;strays+=r.strays;seconds+=r.seconds;if(!r.done)undone++;
  if(r.stops.length){const traffic=trafficDrives(e,world);for(const s of r.stops)stops.push({...s,edge:i,traffic});}
  if(now()-tick>slice){onProgress?.({lanes,km,stops:stops.length,of:edges.length,at:i});await new Promise(done=>setTimeout(done,0));tick=now();}
 }
 const found=joinStops(stops),spots=stops.filter(s=>s.traffic&&s.off<=ROBOT.onLine).map(s=>s.line); // what shut-lanes.json holds: every place a lane the traffic drives is shut
 return {...(traces.length?{traces}:{}),spots,lanes,km:+km.toFixed(1),drivenSeconds:Math.round(seconds),tookMs:Math.round(now()-started),strays,undone,shut:found.filter(f=>f.off<=ROBOT.onLine),wide:found.filter(f=>f.off>ROBOT.onLine)};
}
