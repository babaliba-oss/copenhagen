// Where a litter bin stands (scripts/furniture-ground.mjs writes it into furniture.json as `st`).
// cls(x,z) -> the ground's class there, as scripts/kerb-level.mjs classAt gives it: R asphalt, S setts, T cycle track
// (driven ground), P paving, I island, G grass, null none.
// -> {stay} the mapped spot is clear of driven ground, or nothing better is near; {to:[x,z]} the nearest paving or island
//    with BIN.clear metres to driven ground all round; {gone} on driven ground with no such spot within BIN.reach.
export const BIN={clear:.8,reach:2.5,step:.25};
// A bicycle rack: its bicycles stand across it, 0.9 m to each side, so the rack itself wants 1.1 m to driven ground (the
// bicycles' back wheels stood in the kerb stones, a third of each wheel hidden: "bikes still sync in the pavement",
// Daniel at Torvehallerne, 26 Dec 2026) and 0.9 m to anything not drawn (a house wall). Only racks that stand on the
// pavement are moved: one on the carriageway is a corral in an old parking bay and stays.
export const RACK={clear:1.1,reach:2.5,step:.25,wall:.9};
// A bench on a cycle track or on asphalt (a bench on the cycle track of Øster Farimagsgade by the Botanical Garden's gate,
// the coverage drive's picture 139 of 26 Dec 2026; 7 of 2,184 benches stood on a cycle track and 12 on asphalt that
// furniture-ground.mjs had not left out): the nearest paving with 0.9 m to driven ground all round (where the game's
// placeBenches sets a bench from a kerb) and 0.6 m to anything not drawn, within 4 m: a cycle track 3 m wide and the
// clear ground beyond it. On a cycle track with no such spot the bench is left out (the cyclists ride there); on asphalt
// with none it stays (a yard or a quay may be asphalt). furniture-ground.mjs gives this rule the ground without the pads
// drawn under houses, which read as paving: a bench is not set inside a house.
export const BENCH={clear:.9,reach:4,step:.25,wall:.6};
export function binSpot(x,z,cls,B=BIN){const driven=c=>c==='R'||c==='S'||c==='T',clearOf=(px,pz,r)=>{for(let a=0;a<12;a++)if(driven(cls(px+Math.cos(a*Math.PI/6)*r,pz+Math.sin(a*Math.PI/6)*r)))return false;return true;};
 const here=cls(x,z);if(!driven(here)&&clearOf(x,z,B.clear-.1)&&clearOf(x,z,(B.clear-.1)/2))return {stay:true};
 const open=(px,pz)=>{if(!B.wall)return true;for(let a=0;a<8;a++)if(cls(px+Math.cos(a*Math.PI/4)*B.wall,pz+Math.sin(a*Math.PI/4)*B.wall)==null)return false;return true;};
 const stands=(px,pz)=>{const c=cls(px,pz);return (c==='P'||c==='I')&&clearOf(px,pz,B.clear)&&clearOf(px,pz,B.clear/2)&&open(px,pz);};
 for(let r=B.step;r<=B.reach+1e-9;r+=B.step)for(let a=0;a<16;a++){const px=x+Math.cos(a*Math.PI/8)*r,pz=z+Math.sin(a*Math.PI/8)*r;if(stands(px,pz))return {to:[+px.toFixed(2),+pz.toFixed(2)]};}
 return driven(here)?{gone:true}:{stay:true};}
