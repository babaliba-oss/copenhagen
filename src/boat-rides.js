// Boats the player can take ("make it so you can steal bikes and busses and boats as well", Daniel, 26 Dec 2026).
// On foot on the quay beside a moored boat, F takes it: the boat leaves its mooring (boats.js hides it there) and is
// the player's ride (player-travel.js mode 'boat'): on the water only, off again where there is a quay to step onto.
// A boat left more than 300 m behind goes back to its mooring (PlayerTravel.forgetFar -> release).
// Hull sizes are the hulls of boats.js (sail, motor, wooden), times the mooring's own scale; top speeds in m/s: a
// motor boat 13 (25 knots, 47 km/h; it was 6.5), a sailing boat under engine 7 (was 4.2), a wooden two-master 5.5 (was 3.6):
// reached in about 14, 8 and 6 seconds (player-travel.js TRAVEL_MODES.boat `ease`). The 1760 harbour's ships
// (26 m and more) are not for taking. `stand`: where the player stands in the hull's own frame, [metres aft of the
// middle, the deck's height, metres to starboard]: the cockpit of the two small ones; on the two-master the stern
// quarter beside the mizzen boom (amidships the furled sails hang at head height, and the deckhouse hides the figure).
export const BOAT_RIDE={reach:18,cell:24,kinds:{motor:{length:6.5,beam:2.2,speed:13,stand:[2.5,.7]},sail:{length:8,beam:2.4,speed:7,stand:[3,.8]},wooden:{length:13,beam:3.6,speed:5.5,stand:[5.7,1.62,.75]}}};
// fleet: {moored:[[x,z,yaw,kind,scale]], take(b), putBack(b), model(kind) -> {geometry,material,sink}, moving() -> bodies}
// -> {sources(x,z): ride sources of the boats moored within reach, bodies(x,z,reach): the hulls a boat can run into}
export function createBoatRideSources(fleet){
 const C=BOAT_RIDE.cell,grid=new Map(),made=new Map();let n=0;
 for(const b of fleet.moored||[]){if(!BOAT_RIDE.kinds[b[3]])continue;const k=Math.floor(b[0]/C)+','+Math.floor(b[1]/C);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(b);}
 const make=b=>{const k=BOAT_RIDE.kinds[b[3]],s=b[4]||1,hl=k.length*s/2,hw=k.beam*s/2;let taken=false;
  const actor={x:b[0],z:b[1],heading:b[2],speed:0,get edge(){return taken?null:0;},halfLength:hl,halfWidth:hw,playerTaken:false,hull:true};
  return {id:`boat-${n++}`,mode:'boat',label:'Boat',boat:b,actor,visual:{type:'boat',kind:b[3],scale:s,stand:k.stand.map(v=>v*s),...fleet.model?.(b[3])},size:{halfLength:hl,halfWidth:hw,topSpeed:k.speed},
   canClaim:()=>!taken,claim(){if(taken)return false;taken=true;actor.playerTaken=true;fleet.take?.(b);return true;},
   release(){if(!taken)return;taken=false;actor.playerTaken=false;fleet.putBack?.(b);}};};
 const near=(x,z,reach)=>{const out=[],r=Math.ceil(reach/C),gx=Math.floor(x/C),gz=Math.floor(z/C);
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)for(const b of grid.get((gx+i)+','+(gz+j))||[])if(Math.hypot(b[0]-x,b[1]-z)<=reach){let s=made.get(b);if(!s){s=make(b);made.set(b,s);}out.push(s);}return out;};
 return {sources:(x,z,reach=BOAT_RIDE.reach)=>near(x,z,reach).filter(s=>s.canClaim()),
  bodies:(x,z,reach=45)=>[...near(x,z,reach).filter(s=>s.canClaim()).map(s=>s.actor),...(fleet.moving?.()||[])]};
}
