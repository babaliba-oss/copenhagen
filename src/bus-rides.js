// Buses the player can take ("make it so you can steal bikes and busses and boats as well", Daniel, 26 Dec 2026).
// On foot beside a bus that stands (at a stop, at a red light, in a queue), F takes it: the bus leaves the bus
// service (the simulation drops it and sends another along the line later, out of sight) and is the player's car
// from then on, 12 m of it, in its own colours with its line number. A source is made once per bus and kept, as the
// travel system holds on to the one it claimed (player-travel.js `claimedSources`).
import {BUS_DIMENSIONS} from './bus-simulation.js';

export const BUS_RIDE={speed:1.2,label:'Bus'}; // standing: under this speed, as for a car
// simulation: {buses:[{kind,path:{line,destination},x,z,heading,speed,done}]} -> {sources(): car sources for PlayerTravel}
export function createBusRideSources(simulation){
 const made=new WeakMap();let n=0;
 const make=b=>{const d=BUS_DIMENSIONS[b.kind]||BUS_DIMENSIONS.city,hl=d.length/2,hw=d.width/2,live=()=>!b.done&&simulation.buses.includes(b);
  const actor={get x(){return b.x;},get z(){return b.z;},get heading(){return b.heading;},get speed(){return b.speed||0;},get edge(){return live()?0:null;},halfLength:hl,halfWidth:hw,playerTaken:false};
  return {id:`bus-${n++}`,label:BUS_RIDE.label,bus:b,actor,visual:{type:'bus',kind:b.kind,line:b.path?.line||'',destination:b.path?.destination||''},
   size:{front:hl,back:hl,halfLength:hl,halfWidth:hw}, // the player's car is this long from then on (physics.js carSamples, as the 1760 coach)
   get obstacle(){return b._body;},covers:o=>!!o&&(o===b._body||o.ref===b), // its own body is not in the way of getting in
   canClaim:()=>live()&&Math.abs(b.speed||0)<=BUS_RIDE.speed,
   claim(){if(!this.canClaim())return false;b.done=true;b.speed=0;actor.playerTaken=true;return true;}, // done: the simulation takes it out at its next step
   release(){}};};
 return {sources(){const out=[];for(const b of simulation.buses){if(b.done)continue;let s=made.get(b);if(!s){s=make(b);made.set(b,s);}out.push(s);}return out;}};
}
