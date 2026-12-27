#!/usr/bin/env node
// What stands on the street at a station: roofs on columns, glass pavilions, stair heads, towers.
//
// The game drew all of them as houses. OpenStreetMap maps a stair down to the platforms, a lift, a ventilation tower and
// a glazed kiosk as building=train_station; with no height they got a station's default 12 m and, where the city's 3D
// model has nothing, the brick box with a window grid every unmodelled house gets (main.js createFallbackBuildings).
// The city's model holds a station roof as a block from the ground up, so a canopy over a bicycle stand was a long
// plastered house with arched windows at the kerb. Daniel's screenshot of 25 Dec at Nørreport (-190,-475): "those
// buildings are sitting on the road".
//
// Rules, for every station in the map:
//   a station footprint (KIND) no larger than SMALL.area whose model, if it has one, is no taller than SMALL.height and
//   not older than SMALL.before is a structure on the street, not a station building:
//     round and no wider than TOWER.side   a glass cylinder (a ventilation tower, a lift, a skylight)
//     up to STAIR.area                     a way down: a well with steps and a rail round it
//     else, and every lift                 a glass pavilion
//   its part in the 3D index, if any, is not drawn (src/station.js draws these from the footprint).
//
// And for the places in PLACES, which were looked up (photographs of the built station; nothing is copied from them):
//   Nørreport's six roofs are mapped in OpenStreetMap as lawns (their tops are planted) and were drawn as lawns on the
//   plaza. A lawn there of ROOF.area with a rounded outline (ROOF.points corners) is a roof: a white slab with a planted
//   top on slim columns, ROOF.clear over the plaza. Under it the ground is the plaza's paving (the lawn's triangles in
//   the ground tiles take the paving beside them: --write), the low parts of the 3D model that stand mostly under it
//   (the model's block for the roof, what it holds of the pavilions) are not drawn, and every mapped footprint under it
//   is a glass pavilion up to the roof. A round hole in a roof is a cylinder through it. The station's name stands in
//   red letters on the edge of the roof the place names (signRoof), on the end that faces signFaces.
//
// A place that was surveyed (PLACES `survey`) is built from the survey and not from guesses. Nørreport, 25 Dec, after
// Daniel walked it: "that barrier should not be there", "people can pass through that wall which in reality is not
// there, you get the entry to metro and train there", "that house is on the bike path", "inspect google images". The
// first version read OpenStreetMap's station footprints as things on the street. Laid over GeoDanmark's orthophoto
// (scripts/ortho-photo.mjs, 10 cm a pixel) they are the station's rooms under the ground: a "stair head" stood in the
// bus lane, a "tower" on open paving, and none of the eleven real ventilation towers was in the map or the 3D model;
// two blocks of the 3D model (site huts, by their size) stand where the photograph shows paving. So, where surveyed:
//   the towers are the survey's (centre and height; the heights from their shadows against the roofs')
//   a station footprint that is not under a roof makes nothing and is not solid (a lift is a glass box)
//   the 3D model's parts the survey names as gone are not drawn and not solid
//   a way down is a well in the ground with steps and a rail round it (WELL): the survey's, and one under a roof that
//     has no pavilion under it, where the roof has room that no bicycle stand or other street furniture takes (seen under
//     the north roof; taken to be the same under the others; a roof over nothing but stands covers a bed)
//   the plaza (PLAZA): the paving joined to the roofs, within the survey's corridor, is the dark paving with its grid of
//     pale lines; the survey's beds are pale concrete (the city's register of bicycle stands has a line or two a bed);
//     a patch of carriageway no lane reaches is paving, and a kerb with the plaza on both sides is not laid (the
//     half-disc of asphalt at Tornebuskegade's end with its arc of kerb: "stop adding random curbs... like what is that?")
// Elsewhere a stair head is a well too (the footprint's own rectangle).
//
//   node scripts/station-structures.mjs copenhagen            what it would write
//   node scripts/station-structures.mjs copenhagen --write    public/cities/copenhagen/stations.json and the ground tiles
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {planCells} from './building-pieces.mjs';import {paintConvex,groundReader} from './ground-paint.mjs';

export const KIND=/^(train_station|station|elevator|stairway)$/;
export const SMALL={area:150,height:7,before:1950};
export const TOWER={side:5.5,round:.4,corners:5,height:4.2,through:1.5,pipe:12,pipeSide:3.5,duct:1.5}; // duct: how far a ventilation duct stands out of the roof it goes through
export const STAIR={area:60};
export const PAVILION={height:3.2,most:4.2,lift:3.6,car:2.8}; // car: a lift's box under a roof
export const ROOF={area:[100,1500],points:14,clear:4.6,deep:.75,under:.5,low:7,block:90,inset:2.2,apart:9,sign:8};
export const SIGNS='M'; // a way down that is no surveyed place's: the metro's (Rådhuspladsen, Aksel Møllers Have)
export const WELL={going:.3,rise:.165,landing:1.2,rest:1.5,deep:5.1,half:[4.2,1.5],fit:1.2,least:4.8,clear:.9}; // a stair down: the steps, the landing at their foot, how deep it is drawn, the well under a roof (its shortest), its room to the roof's edge and to what stands there
export const PLAZA={cell:1,along:30,side:[-22,36],dark:[.262,.268,.275],bed:[.63,.62,.59],lineA:3.4,lineB:4.4,turnB:66,width:.24,least:1.5,orphan:250,flat:1.6,kerbSide:.7,pavement:.084,gap:900,gapShare:.6,under:.0442,street:[-17,-8],mouth:45,trackWide:4.5,track:[.05195,.578,.479,.376]}; // gap: the largest patch with no ground that is paved, and how much of its rim must be plaza; under: the height its paving is laid at (slab paving, just under the slabs beside it)
export const PLACES=[{name:'Nørreport',at:[-250,-390],reach:185,tower:8.5,kiosk:'DØGNEREN', /* the kiosks' name: Danish for a shop open day and night, not the real shop's name */sign:'NØRREPORT STATION',signRoof:'osm-way-288367148',signFaces:[.9,-.4],
 // Read off GeoDanmark's spring orthophoto (Datafordeleren, layer orto_foraar; scripts/ortho-photo.mjs copenhagen -240 -400 200 ortho.jpg 10, fetched 25 Dec 2026)
 // and looked up in photographs of the station, of which nothing is copied. Towers: [x, z, height]; a tower's shadow is 10.0 to 11.3 m long where a roof's rim, 4.4 m up, throws 4.15 m.
 survey:{source:'GeoDanmark Ortofoto (forår), Datafordeleren; fetched 25 Dec 2026',axis:[[-347,-280],[-127,-517]],towerRadius:1.4,
  towers:[[-151.3,-487.2,10.7],[-163,-478.5,10.2],[-169.7,-465.7,12],[-183.7,-453.5,10.7],[-193.3,-437.7,10.5],[-207.7,-426.3,10.7],[-224,-402,10.5],[-237.3,-392.5,10.5],[-255,-373,9.6],[-268,-374,10.7],[-264,-357,10.5]],
  stale:['kk--168--476','kk--161--483'], // blocks of the 3D model on what the photograph shows as open paving (5.4 m squares, 5.6 and 6.3 m high)
  // Under the roofs, looked up roof by roof from the street (Street View of Jul 2022 to May 2026, and photo spheres; nothing copied): the first version set a
  // glass box where the big roof's stair goes down. Seen: under the big roof a long stair with a rail of steel bars along its north-west half, the lift at its
  // west corner, the round toilets and the big round kiosk; under the next roof north-east a round kiosk at its south-west end, three ventilation ducts through
  // the roof and a stair in its north-east half; under the north roof a stair in a rail of steel bars; under the south-west roof and the fifth one only bicycles.
  // The second roof from the south-west was not seen close (its pictures are of 2011): its stair stays where the rule sets it.
  // Where a stair lies under a roof is read off the city model's block there (kk-osm-way-642561053 and kk--226--422), not off a photograph.
  under:{wells:[{roof:'osm-way-288367148',at:[-286.8,-351.1],half:[10,2.2],head:'ne'},{roof:'osm-relation-8904639',at:[-218.7,-427.9],half:[7.5,2.2],head:'ne'}],
   bare:['osm-way-225625921','osm-way-486296251'],kiosks:['osm-way-642561049','osm-way-642561015'],toilets:['osm-way-642561053'],lifts:['osm-way-642818720'],
   notThere:['kk--278--360'],ducts:['kk--220--412','kk--219--413','kk--218--415'],
   walled:['osm-way-225625922']}, // the second roof's stair has a low wall of concrete round it, not bars (street view of Oct 2024)
  // The old telephone kiosk at the Fiolstræde corner: eight-sided, dark green, a copper roof with a lantern, a red awning; a coffee bar today
  // (photo sphere of Feb 2017, street view of Sep 2024). The city model has it as a white box with a pointed roof. Daniel, 25 Dec: "turn that
  // tower into a shop, like a mini bar that serves drinks". The name is made up.
  // Kultorvet's old kiosk (docs/places/kultorvet.md): the same kind of kiosk, with a clock under its spire; a bar with café tables round it
  // today. The city model has it as a round pink tower with a pointed red roof (block kk--138--284, no mapped footprint), so it is given by
  // that block: where it stands (the block's middle), how wide, the way it looks (toward the fountain). The name is made up.
  bars:[{id:'osm-way-819116079',name:'TÅRNBAREN'},{part:'kk--138--284',name:'KLOKKEBAREN',at:[-138.4,-284.4],r:1.5,front:[.937,.349],clock:true}],
  // A low box of concrete beside the south-west roof, along the kerb of Nørre Voldgade (a shaft's cover: street view of Apr 2026 from the junction).
  // Its place and size are read off GeoDanmark's spring orthophoto of 2026: 10.1 m by 2.7 m, its shadow that of something about a metre high.
  // Read again on 25 Dec with the kerb rows drawn over the photograph: it lies along the street, a metre behind the kerb (it stood turned 9 degrees
  // from the street and its end a metre out over the kerb, with kerbstones showing from under it).
  boxes:[{at:[-357.9,-274.6],along:[.541,-.841],half:[5.05,1.35],h:1.1}],
  // The old road stone on Frederiksborggade's north-east pavement, before the door of no. 18 between the coffee bar and the chemist (street view
  // of Oct 2018, Daniel's screenshot of 25 Dec: "that part in norreport also has shops and a statue there ... I meant that one there"): a square
  // pillar of sandstone, taller than a man, two round crests cut in its upper part and the towns the road leads to cut below them (FREDERIKS SUND
  // and FREDERIKS VÆRK are read on it; the distances are not, and are left off). It stands half a metre in from the kerb. face: the way it looks.
  stones:[{at:[-275.3,-417.9],face:[-.57,.822],w:.78,h:2.45,lines:['FREDERIKS','SUND','FREDERIKS','V\u00c6RK']}],
  // Frederiksborggade's middle is the metro's (street views of Oct 2018, Aug and Sep 2024, Apr 2025; Daniel, 25 Dec: "there are 2 buildings
  // from the metro. One elevator and the stairs"). From Nørre Voldgade: a low square box of concrete (the city model's block, which the game
  // drew as a stair), a glass lift, the stair's mouth open to the sky between concrete walls, the same walls carrying a glass roof for 43 m,
  // a second glass lift by Linnésgade. Places read off GeoDanmark's orthophoto along the street's own line (direction .823, .570).
  metro:{along:[.823,.57],box:{at:[-272.83,-404.45],half:[2.05,2.05],h:1,part:'kk--273--404'},stair:{at:[-288.7,-415.7],half:[4.8,2],rail:'wall',sign:'METRO'},
   hall:{at:[-310.2,-430.6],half:[21.35,2.3],h:1.15,roof:.45},lift:{id:'nørreport-metro-lift-nw',at:[-330.9,-444.6],half:[1.7,1.4],h:4.4}},
  // The metro's other way down, in the pedestrian Frederiksborggade south-east of Nørre Voldgade ("you need to make the other entry to the
  // metro, going on stroget", Daniel, 27 Dec 2026): an opening in the paving on the street's north-east half, glass on a low coping round three
  // sides, steel handrails, the steps going down toward Nørre Voldgade from its south-east end (photo spheres of Nov 2023 from the street's
  // mouth and from beside the opening). Read off GeoDanmark's orthophoto in the street's own frame (from (-218,-368) along (.778,.628)): the
  // opening lies 9.0 to 19.0 m along and 0.2 to 3.6 m left of that line, two runs of steps with a landing between; its floor is deepest at the
  // north-west end (the house's shadow falls 2.4 m further into it there than on the paving).
  open:[{at:[-205.9,-360.7],down:[-.778,-.628],half:[5,1.7],rail:'glass',sign:'METRO'}],
  signs:'SM', // at the head of every way down here: the S-trains and the metro (station.js draws a plain letter on a plain plate)
  // the sunken bicycle beds of pale concrete, outlines to about a metre (eight of the nine: the photograph's long shadows hide the rest)
  beds:[[[-165,-470.9],[-160,-476.3],[-155,-478.4],[-147.5,-478.9],[-145,-476.3],[-145,-472.5],[-147.5,-467.5],[-151.3,-462.5],[-154.4,-460],[-157.5,-461.3],[-161.3,-465],[-165,-468.8]],
   [[-200,-447.5],[-196,-451.5],[-190,-452.5],[-187,-450],[-187.5,-445.5],[-190.5,-441.5],[-195,-440.5],[-199,-443]],
   [[-211.3,-419.4],[-207.5,-422.5],[-201.3,-425],[-195.6,-425.9],[-192.2,-424.4],[-191.9,-421.3],[-193.8,-416.3],[-197.5,-411.3],[-201.3,-406.3],[-205,-403.8],[-208.8,-405],[-210.9,-410],[-211.9,-415]],
   [[-232.5,-393.8],[-228.8,-396.3],[-223.8,-399.4],[-218.8,-400],[-215.6,-397.5],[-215,-392.5],[-216.9,-387.5],[-220,-382.5],[-223.8,-380],[-229.4,-380],[-232.5,-383.8],[-233.4,-388.8]],
   [[-259.3,-362],[-255.3,-366.7],[-249.3,-369.3],[-243.3,-370],[-238.7,-368.7],[-238,-362],[-239.3,-355.3],[-243.3,-350],[-248.7,-346],[-255.3,-344.7],[-259.3,-347.3],[-260.7,-354]],
   [[-311,-328],[-307,-330.7],[-299,-331.3],[-289.7,-329.3],[-283.7,-326],[-283,-320.7],[-285.7,-315.3],[-291,-312],[-299,-311.3],[-307,-313.3],[-311,-318],[-312,-323.3]],
   [[-310,-309],[-304.7,-309.3],[-300,-305],[-299.3,-301],[-302,-297.7],[-307.3,-295.7],[-312.7,-297.7],[-314,-300.3],[-313.3,-305]],
   [[-312,-284.3],[-308.7,-288.3],[-302,-290.7],[-294,-291],[-288.7,-289.7],[-286.7,-287],[-290,-283],[-296.7,-279.7],[-304.7,-277],[-310,-277.7],[-312.3,-280.3]]]}}]; // the metro's stair on the island at Frederiksborggade: the 3D model has its well as a 1.5 m block // the name stands on the largest roof's end that looks north-east down the plaza (Daniel's aerial and night photographs, 25 Dec), read with the street on the right
// Bicycle racks to fill a bed: rows along its long side, the racks end to end in a row (the bicycles then stand across the rows, as in the
// real beds, which are full from edge to edge). The city's rack register has 185 racks in the eight beds, in single lines and as rungs:
// Daniel, 25 Dec: "all bikes are in 1 straight line. They should cover all that gray area, evenly". -> [[x, z, yaw]]
export const BED={row:2.4,gap:2.5,inside:.7,half:1.1,depth:.12,slope:2.2}; // .28 until 27 Dec 2026: the paving is drawn in triangles up to 4 m long and cuts the dish's corner at the rim, so the first rows' wheels stood up to 18 cm in it ("bikes still sync in the ground", Daniel, a third time) // .4 deep over 3 m at first: from across the plaza the rim hid the wheels ("the bikes sync into the ground", Daniel, 25 Dec 2026) // rows apart, racks apart in a row, room to the bed's edge, half a rack; how deep a bed lies and over what width it sinks
// Under a roof that only shelters bicycles (Nørreport's south-west roof and the fifth one: street views of Apr 2026 and Sep 2024, full of bicycles in
// rows on a pale floor at the level of the plaza): the same rows, clear of the roof's columns. Not sunk: these are no beds.
export const SHELTER={in:1,post:.9};
export function shelterRacks(roof){return bedRacks(inset(roof.ring,SHELTER.in)).filter(([x,z])=>!(roof.posts||[]).some(p=>Math.hypot(p[0]-x,p[1]-z)<SHELTER.post+BED.half));}
export function bedRacks(ring){const o=open(ring),rc=rectOf(o);if(!rc)return [];const ux=Math.cos(rc.yaw),uz=Math.sin(rc.yaw),vx=-uz,vz=ux,out=[];
 const edge=(x,z)=>{let d=Infinity;for(let i=0;i<o.length;i++){const a=o[i],b=o[(i+1)%o.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));d=Math.min(d,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t));}return d;};
 for(let t=-rc.half[1]+BED.row/2;t<rc.half[1];t+=BED.row)for(let l=-rc.half[0]+BED.gap/2;l<rc.half[0];l+=BED.gap){const x=rc.at[0]+ux*l+vx*t,z=rc.at[1]+uz*l+vz*t;
  if(inside(o,x,z)&&edge(x,z)>=BED.inside&&[-BED.half,BED.half].every(e=>inside(o,x+ux*e,z+uz*e)))out.push([+x.toFixed(2),+z.toFixed(2),+Math.atan2(-uz,ux).toFixed(3)]);}
 return out;}
export const GREEN=.04,PAVED=[.044,.051]; // ground tiles: a lawn lies under 4 cm, slab paving at 4.5 and 5 cm (kk-surfaces.py)
const TILE=300;

export const ringArea=r=>{let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return Math.abs(s)/2;};
export const inside=(r,x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],q=r[j];if((a[1]>z)!==(q[1]>z)&&x<a[0]+(q[0]-a[0])*(z-a[1])/(q[1]-a[1]))c=!c;}return c;};
export const open=r=>{const o=r.map(p=>[p[0],p[1]]);if(o.length>1&&Math.hypot(o[0][0]-o[o.length-1][0],o[0][1]-o[o.length-1][1])<.01)o.pop();return o;}; // without the closing point
export const centre=r=>{const o=open(r);return [o.reduce((s,p)=>s+p[0],0)/o.length,o.reduce((s,p)=>s+p[1],0)/o.length];};
const box=r=>{const xs=r.map(p=>p[0]),zs=r.map(p=>p[1]);return [Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];};
// How round an outline is: its corners, its widest side, and how far the corners' distances from the middle differ (0: a circle or a regular polygon).
export function roundness(ring){const o=open(ring),[cx,cz]=centre(ring),rad=o.map(p=>Math.hypot(p[0]-cx,p[1]-cz)),mean=rad.reduce((s,v)=>s+v,0)/rad.length,b=box(o);return {corners:o.length,side:Math.max(b[2]-b[0],b[3]-b[1]),dev:Math.max(...rad.map(v=>Math.abs(v-mean)))/mean,radius:mean};}
export const isRound=ring=>{const r=roundness(ring);return r.corners>=TOWER.corners&&r.side<=TOWER.side&&r.dev<=TOWER.round;};
// A ring moved inward by d (counter-clockwise or clockwise, convex or nearly): each corner along the mean of its two edge normals.
export function inset(ring,d){const o=open(ring),n=o.length;let s=0;for(let i=0;i<n;i++){const a=o[i],b=o[(i+1)%n];s+=a[0]*b[1]-b[0]*a[1];}const sign=s>0?1:-1,out=[];
 for(let i=0;i<n;i++){const p=o[(i+n-1)%n],c=o[i],q=o[(i+1)%n],e1=[c[0]-p[0],c[1]-p[1]],e2=[q[0]-c[0],q[1]-c[1]],l1=Math.hypot(...e1)||1,l2=Math.hypot(...e2)||1,n1=[-e1[1]/l1*sign,e1[0]/l1*sign],n2=[-e2[1]/l2*sign,e2[0]/l2*sign];
  let mx=n1[0]+n2[0],mz=n1[1]+n2[1];const ml=Math.hypot(mx,mz)||1;mx/=ml;mz/=ml;const k=Math.min(2,1/Math.max(.5,mx*n1[0]+mz*n1[1]));out.push([c[0]+mx*d*k,c[1]+mz*d*k]);}
 return out;}
export function hull(pts){pts=[...pts].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),lo=[],up=[];for(const p of pts){while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],p)<=1e-9)lo.pop();lo.push(p);}for(const p of pts.reverse()){while(up.length>1&&cr(up[up.length-2],up[up.length-1],p)<=1e-9)up.pop();up.push(p);}return lo.slice(0,-1).concat(up.slice(0,-1));}
// The narrowest rectangle round an outline: {at, yaw of its long side (x toward z), half: [along it, across it]}.
export function rectOf(ring){const h=hull(open(ring));let best=null;
 for(let i=0;i<h.length;i++){const a=h[i],b=h[(i+1)%h.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-6)continue;const ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l;let s0=1e9,s1=-1e9,t0=1e9,t1=-1e9;
  for(const p of h){const sv=p[0]*ux+p[1]*uz,tv=-p[0]*uz+p[1]*ux;s0=Math.min(s0,sv);s1=Math.max(s1,sv);t0=Math.min(t0,tv);t1=Math.max(t1,tv);}
  const A=(s1-s0)*(t1-t0);if(!best||A<best.A){const cs=(s0+s1)/2,ct=(t0+t1)/2;best={A,at:[cs*ux-ct*uz,cs*uz+ct*ux],u:[ux,uz],half:[(s1-s0)/2,(t1-t0)/2]};}}
 if(!best)return null;let {at,u,half}=best;if(half[1]>half[0]){u=[-u[1],u[0]];half=[half[1],half[0]];}return {at:at.map(v=>+v.toFixed(2)),yaw:+Math.atan2(u[1],u[0]).toFixed(4),half:half.map(v=>+v.toFixed(2))};}
// A well's four corners, grown by d.
export const wellRing=(w,d=0)=>{const c=Math.cos(w.yaw),sn=Math.sin(w.yaw),a=w.half[0]+d,b=w.half[1]+d;return [[-a,-b],[a,-b],[a,b],[-a,b]].map(([l,t])=>[w.at[0]+l*c-t*sn,w.at[1]+l*sn+t*c]);};
const wellSteps=w=>w.on==='hall'?Math.min(Math.floor(WELL.deep/WELL.rise),Math.floor(2*w.half[0]/WELL.going)):Math.max(4,Math.min(Math.floor(WELL.deep/WELL.rise),Math.floor((2*w.half[0]-WELL.landing-WELL.rest)/WELL.going))); // two flights with a landing between (station.js); under a hall the flight runs on to the well's end
const along=(ring,step)=>{const o=open(ring),n=o.length;let per=0;for(let i=0;i<n;i++)per+=Math.hypot(o[(i+1)%n][0]-o[i][0],o[(i+1)%n][1]-o[i][1]);const count=Math.max(3,Math.round(per/step)),gap=per/count,pts=[];let want=gap/2,run=0;
 for(let i=0;i<n&&pts.length<count;i++){const a=o[i],b=o[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]);while(want<=run+l&&pts.length<count){const t=(want-run)/l;pts.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);want+=gap;}run+=l;}return pts;};

// buildings, parks, roads: the city pack's; index: buildings3d-index.json; tile: file => Float32Array (5 floats a vertex).
export function stationStructures({buildings,parks,roads,index,tile,furniture=[]},places=PLACES){ // furniture: [[x,z],...] what stands on the street (bicycle stands, bins, lamps): a way down is not where any of it stands
 const near=(p,q,d)=>Math.hypot(p[0]-q[0],p[1]-q[1])<=d,placeAt=c=>places.find(pl=>near(c,pl.at,pl.reach));
 const lanes=roads.filter(r=>/^Ajorata/.test(r.kind||'')&&r.rings?.[0]),onRoad=(x,z)=>lanes.some(r=>{const b=r.bbox||box(r.rings[0]);return x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]&&inside(r.rings[0],x,z);});
 // 1. the roofs
 const roofs=[];for(const pl of places)for(const p of parks){const r=p.rings?.[0];if(!r||!/^Nurmikko/.test(p.kind||''))continue;const a=ringArea(r),c=centre(r);if(a<ROOF.area[0]||a>ROOF.area[1]||open(r).length<ROOF.points||!near(c,pl.at,pl.reach))continue;
  roofs.push({id:p.id,place:pl.name,ring:open(r).map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)]),holes:p.rings.slice(1).map(h=>open(h).map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)])),clear:ROOF.clear,area:Math.round(a)});}
 const roofOver=(x,z)=>roofs.find(r=>inside(r.ring,x,z)),holeAt=(x,z)=>roofs.some(r=>r.holes.some(h=>inside(h,x,z)));
 // 2. the parts of the 3D index, by footprint id, and those standing under a roof
 const byId=new Map();for(const t of index.tiles)for(const p of t.parts){const k=p.id.replace(/^kk-/,'');(byId.get(k)||byId.set(k,[]).get(k)).push({t,p,key:t.file+':'+p.start});}
 const hide=new Set(),off=new Set(),under=[];
 if(roofs.length)for(const t of index.tiles)for(const p of t.parts){if(!(p.height<=ROOF.low)||!p.bbox)continue;const rf=roofs.filter(r=>{const b=box(r.ring);return p.bbox[2]>=b[0]&&p.bbox[0]<=b[2]&&p.bbox[3]>=b[1]&&p.bbox[1]<=b[3];});if(!rf.length)continue;
  const cells=planCells(tile(t.file),p,1);let n=0;for(const k of cells){const [x,z]=k.split(',').map(Number);if(rf.some(r=>inside(r.ring,x+.5,z+.5)))n++;}if(!cells.size||n/cells.size<ROOF.under)continue;
  hide.add(t.file+':'+p.start);under.push({id:p.id,plan:cells.size,block:cells.size>=ROOF.block,bbox:p.bbox,t,p});if(cells.size>=ROOF.block)off.add(p.id);}
 // 3. the station footprints, and every mapped footprint under a roof
 const towers=[],pavilions=[],stairs=[],wells=[],bars=[],boxes=[],halls=[],skip=new Set(),gone=new Set();
 for(const b of buildings){const r=b.rings?.[0];if(!r||b.kind==='model')continue;const c=centre(r),a=ringArea(r),roof=roofOver(c[0],c[1]),station=KIND.test(b.kind||'');
  if(!station&&!roof||a>SMALL.area||b.name)continue;const own=byId.get(b.id)||[];
  if(!roof&&own.some(({p})=>p.year<SMALL.before||p.name||p.height>SMALL.height&&(/^kk-/.test(p.id)||![10,12].includes(p.height))))continue; // a station building (an OpenStreetMap box at the default 10 or 12 m says nothing of its height)
  for(const o of own)hide.add(o.key);skip.add(b.id);const pl=placeAt(c),at=[+c[0].toFixed(2),+c[1].toFixed(2)];
  if(pl?.survey&&!roof){if(b.kind==='elevator'){const h=own.map(o=>o.p.height).filter(v=>v>2&&v<=SMALL.height&&v!==10&&v!==12)[0];pavilions.push({id:b.id,h:+(h||PAVILION.lift).toFixed(2),lift:true});}else gone.add(b.id);continue;} // surveyed: what is mapped of the station away from its roofs lies under the ground
  if(isRound(r)&&!roof)towers.push({id:b.id,at,r:+roundness(r).radius.toFixed(2),h:pl?.tower||TOWER.height});
  else if(roof)pavilions.push({id:b.id,h:roof.clear,under:true});
  else if(b.kind==='elevator')pavilions.push({id:b.id,h:PAVILION.lift});
  else if(a<=STAIR.area){const w=rectOf(inset(r,.25));if(w&&w.half[0]>=1.5&&w.half[1]>=.7)wells.push({...w,id:b.id,rail:'glass'});else stairs.push({id:b.id});}
  else pavilions.push({id:b.id,h:b.height>2&&b.height!==10&&b.height!==12?Math.min(b.height,PAVILION.most):PAVILION.height});}
 // what the model holds under a roof with no mapped footprint: its own outline is the pavilion (a hole in the roof: the cylinder through it)
 for(const u of under){if(u.block||skip.has(u.id.replace(/^kk-/,'')))continue;if(u.plan<=TOWER.pipe&&Math.max(u.bbox[2]-u.bbox[0],u.bbox[3]-u.bbox[1])<=TOWER.pipeSide){const c=[(u.bbox[0]+u.bbox[2])/2,(u.bbox[1]+u.bbox[3])/2],roof=roofOver(c[0],c[1]);if(roof&&placeAt(c)?.survey){off.add(u.id);continue;} /* surveyed: nothing stands through this roof (the model's pipes are small hoods on top of it, if anything) */if(roof){towers.push({at:c.map(v=>+v.toFixed(2)),r:+((u.bbox[2]-u.bbox[0]+u.bbox[3]-u.bbox[1])/4).toFixed(2),h:Math.max(+(roof.clear+ROOF.deep+TOWER.through).toFixed(2),placeAt(c)?.tower||0),pipe:true});off.add(u.id);continue;}} // a pipe through the roof
  let own=0;for(const b of buildings){if(b.kind!=='model'||!b.id.startsWith('model-'+u.id+'-')||!b.rings?.[0])continue;const c=centre(b.rings[0]);if(holeAt(c[0],c[1])){off.add(u.id);continue;}const roof=roofOver(c[0],c[1]);if(roof){pavilions.push({id:b.id,h:roof.clear,under:true});skip.add(b.id);own++;}}
  if(!own){const a=tile(u.t.file),pts=[];for(let i=u.p.start;i<u.p.start+u.p.count;i++)pts.push([a[i*5],a[i*5+2]]);const ring=hull(pts).map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)]),c=centre(ring),roof=roofOver(c[0],c[1]);if(roof&&ring.length>2){pavilions.push({ring,h:roof.clear,under:true,from:u.id});off.add(u.id);}}} // the model's own outline where no footprint is mapped
 for(const [k,list] of byId)for(const o of list)if(hide.has(o.key)&&/^kk-/.test(o.p.id)&&!pavilions.some(q=>q.id?.startsWith('model-'+o.p.id+'-')))off.add(o.p.id); // a part that is not drawn leaves no wall of its own (the mapped footprint stays solid)
 for(const r of roofs)for(const h of r.holes)if(isRound(h)&&!placeAt(centre(h))?.survey){const c=centre(h);towers.push({at:[+c[0].toFixed(2),+c[1].toFixed(2)],r:+roundness(h).radius.toFixed(2),h:+(r.clear+ROOF.deep+TOWER.through).toFixed(2)});}
 // 3b. the surveyed places
 for(const pl of places){const sv=pl.survey;if(!sv)continue;
  for(const [x,z,h] of sv.towers||[])towers.push({at:[x,z],r:sv.towerRadius,h,bench:true});
  for(const id of sv.stale||[]){const k=id.replace(/^kk-/,'');for(const o of byId.get(k)||[])hide.add(o.key);off.add(id);}
  const un=sv.under||{};
  for(const q of sv.bars||[]){if(q.part){const own=byId.get(q.part.replace(/^kk-/,''))||[];for(const o of own)hide.add(o.key);off.add(q.part);const l=Math.hypot(...q.front);bars.push({id:q.part,name:q.name,at:q.at,r:q.r,front:[+(q.front[0]/l).toFixed(3),+(q.front[1]/l).toFixed(3)],...(q.clock?{clock:true}:{})});continue;}
   const b=buildings.find(o=>o.id===q.id),ring=b?.rings?.[0];if(!ring)continue;const c=centre(ring),[A0,B0]=sv.axis,ax=B0[0]-A0[0],az=B0[1]-A0[1],tt=((c[0]-A0[0])*ax+(c[1]-A0[1])*az)/(ax*ax+az*az),d=[A0[0]+ax*tt-c[0],A0[1]+az*tt-c[1]],l=Math.hypot(...d)||1,rc=rectOf(ring); /* it looks straight out on the plaza: toward the station's axis */
   for(const o of byId.get(q.id)||[]){hide.add(o.key);off.add(o.p.id);}skip.add(q.id);gone.delete(q.id);bars.push({id:q.id,name:q.name,at:c.map(v=>+v.toFixed(2)),r:+Math.max(1.3,Math.min(1.6,rc?(rc.half[0]+rc.half[1])/2:1.4)).toFixed(2),front:[+(d[0]/l).toFixed(3),+(d[1]/l).toFixed(3)]});}
  if(sv.metro){const mt=sv.metro,[ax,az]=mt.along,yaw=Math.atan2(az,ax),rect=(c,[hl,ht])=>[[-hl,-ht],[hl,-ht],[hl,ht],[-hl,ht]].map(([l,t])=>[+(c[0]+ax*l-az*t).toFixed(2),+(c[1]+az*l+ax*t).toFixed(2)]);
   for(const o of byId.get(mt.box.part.replace(/^kk-/,''))||[])hide.add(o.key);off.add(mt.box.part);boxes.push({at:mt.box.at,yaw:+yaw.toFixed(4),half:mt.box.half,h:mt.box.h});
   wells.push({at:mt.stair.at,yaw:+(yaw>0?yaw-Math.PI:yaw+Math.PI).toFixed(4),half:mt.stair.half,rail:mt.stair.rail,sign:mt.stair.sign,on:'hall'}); // down toward the north-west, under the hall
   halls.push({at:mt.hall.at,yaw:+yaw.toFixed(4),half:mt.hall.half,h:mt.hall.h,roof:mt.hall.roof});pavilions.push({id:mt.lift.id,ring:rect(mt.lift.at,mt.lift.half),h:mt.lift.h,lift:true});}
  for(const w of sv.open||[])wells.push({at:w.at,yaw:+Math.atan2(w.down[1],w.down[0]).toFixed(4),half:w.half,rail:w.rail||'glass',sign:w.sign,open:true}); // a way down in the open street: no roof, no block of the model
  for(const id of un.notThere||[]){for(let i=pavilions.length-1;i>=0;i--)if(pavilions[i].from===id)pavilions.splice(i,1);for(const o of byId.get(id.replace(/^kk-/,''))||[])hide.add(o.key);off.add(id);}
  for(const q of pavilions){if(un.kiosks?.includes(q.id))q.kind='kiosk';else if(un.toilets?.includes(q.id))q.kind='toilets';else if(un.lifts?.includes(q.id)){q.lift=true;q.dark=true;q.h=PAVILION.car;delete q.under;}delete q.from;}
  for(const id of un.ducts||[]){const own=byId.get(id.replace(/^kk-/,''))||[];if(!own.length||!own[0].p.bbox)continue;const b=own[0].p.bbox,c=[(b[0]+b[2])/2,(b[1]+b[3])/2],roof=roofOver(c[0],c[1]);
   towers.push({at:c.map(v=>+v.toFixed(2)),r:+Math.min(1.2,Math.max(.8,(b[2]-b[0]+b[3]-b[1])/4)).toFixed(2),h:+((roof?roof.clear+ROOF.deep:PAVILION.most)+TOWER.duct).toFixed(2),duct:true});for(const o of own)hide.add(o.key);off.add(id);}
  for(const w of sv.wells||[]){const own=byId.get(w.part.replace(/^kk-/,''))||[];if(!own.length)continue;const a=tile(own[0].t.file),pts=[];for(const {p} of own)for(let i=p.start;i<p.start+p.count;i++)pts.push([a[i*5],a[i*5+2]]);const q=rectOf(inset(hull(pts),.35));if(!q)continue;for(const o of own)hide.add(o.key);off.add(w.part);wells.push({...q,rail:w.rail||'glass',part:w.part});}
  const [A,B]=sv.axis,yaw=Math.atan2(B[1]-A[1],B[0]-A[0]);
  for(const r of roofs){if(r.place!==pl.name)continue;if(un.bare?.includes(r.id))continue;
   const set=(un.wells||[]).filter(w=>w.roof===r.id);if(set.length){for(const w of set)wells.push({at:w.at,yaw:+(w.head==='ne'?(yaw>0?yaw-Math.PI:yaw+Math.PI):yaw).toFixed(4),half:w.half,rail:'steel',roof:r.id});continue;}
   if(pavilions.some(p=>{const ring=p.ring||buildings.find(b=>b.id===p.id)?.rings?.[0];return ring&&inside(r.ring,...centre(ring));}))continue;
   const c=centre(r.ring),room=inset(r.ring,WELL.fit),ux=Math.cos(yaw),uz=Math.sin(yaw),near=furniture.filter(f=>Math.hypot(f[0]-c[0],f[1]-c[1])<40);let w=null;
   const spots=[];for(const ds of [0,2,-2,4,-4,6,-6,8,-8])for(const dt of [0,1.5,-1.5,3,-3,4.5,-4.5])spots.push([ds,dt]);spots.sort((p,q)=>Math.hypot(...p)-Math.hypot(...q)); // the middle first, then round it
   search:for(let a=WELL.half[0];a>=WELL.least/2;a-=.6)for(const [ds,dt] of spots){const t={at:[+(c[0]+ds*ux-dt*uz).toFixed(2),+(c[1]+ds*uz+dt*ux).toFixed(2)],yaw:+yaw.toFixed(4),half:[+a.toFixed(2),WELL.half[1]]},clear=wellRing(t,WELL.clear);
    if(wellRing(t).every(q=>inside(room,q[0],q[1]))&&!near.some(f=>inside(clear,f[0],f[1]))){w=t;break search;}}
   if(w)wells.push({...w,rail:un.walled?.includes(r.id)?'wall':'steel',roof:r.id});}} // a roof whose ground is all bicycle stands covers a bed and no way down
 for(const w of wells){w.steps=wellSteps(w);w.signs=placeAt(w.at)?.survey?.signs||SIGNS;} // signs: which lines the way down leads to, a letter each
 // 4. the columns: along the outline moved in, not in the carriageway, a pavilion, a stair or a hole
 const solid=[...pavilions,...stairs].map(o=>buildings.find(b=>b.id===o.id)).filter(Boolean);
 for(const r of roofs){r.posts=along(inset(r.ring,ROOF.inset),ROOF.apart).filter(([x,z])=>inside(r.ring,x,z)&&!onRoad(x,z)&&!r.holes.some(h=>inside(h,x,z))&&!solid.some(b=>inside(inset(b.rings[0],-.6),x,z))&&!wells.some(w=>inside(wellRing(w,.7),x,z))&&!towers.some(t=>Math.hypot(t.at[0]-x,t.at[1]-z)<t.r+.6)).map(p=>[+p[0].toFixed(2),+p[1].toFixed(2)]);
  const pl=places.find(p=>p.signRoof===r.id);if(pl){let best=null;const o=r.ring,n=o.length;let s=0;for(let i=0;i<n;i++)s+=o[i][0]*o[(i+1)%n][1]-o[(i+1)%n][0]*o[i][1];const sg=s>0?1:-1;
   for(let i=0;i<n;i++){const a=o[i],b=o[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<ROOF.sign)continue;const nx=(b[1]-a[1])/l*sg,nz=-(b[0]-a[0])/l*sg,mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;if([3,7,11].some(d=>onRoad(mx+nx*d,mz+nz*d)))continue;const f=pl.signFaces,score=f?(nx*f[0]+nz*f[1])/Math.hypot(f[0],f[1]):l/1000;if(f&&score<.5)continue;if(!best||score>best.score)best={score,l,a,b,n:[+nx.toFixed(3),+nz.toFixed(3)]};} // the edge that faces the way the place says, else the longest one not over the carriageway
   if(best)r.sign={text:pl.sign,a:best.a,b:best.b,out:best.n};}}
 for(const q of pavilions)delete q.from;
 boxes.push(...places.flatMap(pl=>(pl.survey?.boxes||[]).map(b=>({at:b.at,yaw:+Math.atan2(b.along[1],b.along[0]).toFixed(4),half:b.half,h:b.h}))));const shelters=places.flatMap(pl=>pl.survey?.under?.bare||[]).filter(id=>roofs.some(r=>r.id===id));const stones=places.flatMap(pl=>pl.survey?.stones||[]);
 return {roofs,towers,pavilions,stairs,wells,bars,boxes,stones,halls,shelters,hide:[...hide].sort(),off:[...off].sort(),skip:[...skip].filter(id=>!gone.has(id)).sort(),gone:[...gone].sort(),under:under.map(({t,p,...u})=>u)};
}

// The lawn triangles of the ground tiles under the roofs take the slab paving nearest to them. load: key => Float32Array|null. -> {tiles:Map(key,array), triangles, m2}
export function paveUnder(roofs,load,keys){
 const changed=new Map();let n=0,m2=0;
 for(const k of keys){const [kx,kz]=k.split('_').map(Number),x0=kx*TILE,z0=kz*TILE,rs=roofs.filter(r=>{const b=box(r.ring);return b[2]>=x0-TILE&&b[0]<=x0+2*TILE&&b[3]>=z0-TILE&&b[1]<=z0+2*TILE;});if(!rs.length)continue;const a=load(k);if(!a)continue;
  const mid=i=>[(a[i]+a[i+6]+a[i+12])/3,(a[i+2]+a[i+8]+a[i+14])/3],paved=[];for(let i=0;i<a.length;i+=18)if(a[i+1]>=PAVED[0]&&a[i+1]<=PAVED[1]){const m=mid(i);if(rs.some(r=>{const b=box(r.ring);return m[0]>b[0]-15&&m[0]<b[2]+15&&m[1]>b[1]-15&&m[1]<b[3]+15;}))paved.push([m[0],m[1],i]);}
  let touched=false;for(let i=0;i<a.length;i+=18){if(!(a[i+1]<GREEN))continue;const m=mid(i);if(!rs.some(r=>inside(r.ring,m[0],m[1])))continue;let best=-1,bd=1e9;for(const p of paved){const d=(p[0]-m[0])**2+(p[1]-m[1])**2;if(d<bd){bd=d;best=p[2];}}if(best<0)continue;
   const area=Math.abs((a[i+6]-a[i])*(a[i+14]-a[i+2])-(a[i+12]-a[i])*(a[i+8]-a[i+2]))/2;for(const c of [0,6,12]){a[i+c+1]=a[best+1];a[i+c+3]=a[best+3];a[i+c+4]=a[best+4];a[i+c+5]=a[best+5];}n++;m2+=area;touched=true;}
  if(touched)changed.set(k,a);}
 return {tiles:changed,triangles:n,m2};
}

// A surveyed place's plaza, read off the ground tiles. at: groundReader(get).at.
// -> {in(x,z): is this the plaza's paving, corridor (ring), beds: [ring], lines: [[x1,z1,x2,z2]], orphans: [{cells, ring, m2}], noKerb: [[x,z]] (kerb points not laid), m2}
export function plazaOf(pl,{at,roofs=[],houses=[],wells=[],kerbs=[]}){ // kerbs: the kerb rows as lists of [x,z] // houses: the footprints that stand (the paving stops at a house; what lies in its yard is not the plaza)
 const sv=pl.survey,[A,B]=sv.axis,L=Math.hypot(B[0]-A[0],B[1]-A[1]),ux=(B[0]-A[0])/L,uz=(B[1]-A[1])/L,nx=-uz,nz=ux,C=PLAZA.cell; // s along the axis, t to its right (the plaza's side)
 const st=(x,z)=>[(x-A[0])*ux+(z-A[1])*uz,(x-A[0])*nx+(z-A[1])*nz],xz=(sv2,tv)=>[A[0]+sv2*ux+tv*nx,A[1]+sv2*uz+tv*nz];
 const s0=-PLAZA.along,s1=L+PLAZA.along,[t0,t1]=PLAZA.side,corridor=[xz(s0,t0),xz(s1,t0),xz(s1,t1),xz(s0,t1)],W=Math.ceil((s1-s0)/C),H=Math.ceil((t1-t0)/C);
 // the ground in cells of the corridor's own grid: 1 pavement, 2 carriageway or cycle track, 0 anything else
 const cb=box(corridor),hs=houses.map(r=>({r,b:box(r)})).filter(h=>h.b[2]>=cb[0]&&h.b[0]<=cb[2]&&h.b[3]>=cb[1]&&h.b[1]<=cb[3]),house=(x,z)=>hs.some(h=>x>=h.b[0]&&x<=h.b[2]&&z>=h.b[1]&&z<=h.b[3]&&inside(h.r,x,z));
 const cls=new Uint8Array(W*H),bare=new Uint8Array(W*H),trk=new Uint8Array(W*H);for(let j=0;j<H;j++)for(let i=0;i<W;i++){const [x,z]=xz(s0+(i+.5)*C,t0+(j+.5)*C),g=at(x,z);if(!g&&!house(x,z))bare[j*W+i]=1;if(g&&g[0]==='track')trk[j*W+i]=1;cls[j*W+i]=!g||house(x,z)?0:g[0]==='paving'?1:g[0]==='road'||g[0]==='track'||g[0]==='stone'?2:0;} // the plaza is laid in large slabs (4.5 and 5 cm in the tiles) with pavement (8.5 cm) along the houses and under the roofs
 const cell=(x,z)=>{const [sv2,tv]=st(x,z),i=Math.floor((sv2-s0)/C),j=Math.floor((tv-t0)/C);return i<0||j<0||i>=W||j>=H?-1:j*W+i;};
 const flood=(seeds,ok)=>{const seen=new Uint8Array(W*H),q=[];for(const k of seeds)if(k>=0&&ok(k)&&!seen[k]){seen[k]=1;q.push(k);}while(q.length){const k=q.pop(),i=k%W,j=(k-i)/W;for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,b=j+dj;if(a<0||b<0||a>=W||b>=H)continue;const m=b*W+a;if(!seen[m]&&ok(m)){seen[m]=1;q.push(m);}}}return seen;};
 const seeds=[];for(const r of roofs)if(r.place===pl.name){for(const p of r.ring)seeds.push(cell(p[0],p[1]));const c=centre(r.ring);seeds.push(cell(c[0],c[1]));}for(const [x,z] of sv.towers||[])for(const d of [[2.2,0],[-2.2,0],[0,2.2],[0,-2.2]])seeds.push(cell(x+d[0],z+d[1]));
 const mask=flood(seeds,k=>cls[k]===1);
 // carriageway no lane reaches: a patch of it that touches neither the corridor's edge nor any other carriageway, small, with the plaza round it
 const orphans=[],done=new Uint8Array(W*H);for(let k=0;k<W*H;k++){if(cls[k]!==2||done[k])continue;const comp=flood([k],m=>cls[m]===2&&!done[m]);const cells=[];let edge=false,plaza=0;for(let m=0;m<W*H;m++)if(comp[m]){done[m]=1;cells.push(m);const i=m%W,j=(m-i)/W;if(i===0||j===0||i===W-1||j===H-1)edge=true;for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,b=j+dj;if(a>=0&&b>=0&&a<W&&b<H&&mask[b*W+a])plaza++;}}
  if(edge||cells.length*C*C>PLAZA.orphan||!plaza)continue;if(cells.some(m=>trk[m]))continue; // a piece with cycle track in it is street: the track along Nørre Voldgade where it crosses Frederiksborggade's mouth has no lane of the graph on it and was turned to plaza, pale lines and all ("you extended the checkered patters on the street", Daniel, 25 Dec 2026)
const pts=cells.flatMap(m=>{const i=m%W,j=(m-i)/W;return [xz(s0+i*C,t0+j*C),xz(s0+(i+1)*C,t0+j*C),xz(s0+(i+1)*C,t0+(j+1)*C),xz(s0+i*C,t0+(j+1)*C)];});orphans.push({cells,m2:cells.length*C*C,ring:inset(hull(pts),-PLAZA.flat).map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)])});for(const m of cells)mask[m]=1;}
 // ground the map leaves out inside the plaza (under the city model's blocks at the stairs, which are not drawn): cells with no ground at all, in
 // patches the plaza's paving surrounds. They are paved (paintPlaza), with a rim one cell wide under the paving beside them.
 const gaps=[],gapCell=new Uint8Array(W*H);{const doneG=new Uint8Array(W*H);for(let k=0;k<W*H;k++){if(!bare[k]||doneG[k])continue;const comp=flood([k],m=>bare[m]===1&&!doneG[m]);const cells=[];let edge=false,round=0,plaza=0;
   for(let m=0;m<W*H;m++)if(comp[m]){doneG[m]=1;cells.push(m);const i=m%W,j=(m-i)/W;if(i===0||j===0||i===W-1||j===H-1)edge=true;for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,b=j+dj;if(a<0||b<0||a>=W||b>=H||bare[b*W+a])continue;round++;if(mask[b*W+a])plaza++;}}
   if(edge||cells.length*C*C>PLAZA.gap||!round||plaza/round<PLAZA.gapShare)continue;for(const m of cells){gapCell[m]=1;const i=m%W,j=(m-i)/W;for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const a=i+di,b=j+dj;if(a>=0&&b>=0&&a<W&&b<H&&(bare[b*W+a]||mask[b*W+a]))gapCell[b*W+a]=1;}}for(const m of cells)mask[m]=1;}
  for(let m=0;m<W*H;m++)if(gapCell[m]){const i=m%W,j=(m-i)/W;gaps.push({bare:!!bare[m],quad:[xz(s0+i*C,t0+j*C),xz(s0+(i+1)*C,t0+j*C),xz(s0+(i+1)*C,t0+(j+1)*C),xz(s0+i*C,t0+(j+1)*C)]});}}
 // The plaza stops at the kerb between it and the cycle track along the street (PLAZA.street: where that kerb lies across the axis).
 // Where the kerb stops for a mouth (Frederiksborggade's), the city's ground has the track itself as paving, level with the plaza, and
 // the plaza's dark slabs and pale lines ran out over it to the carriageway ("you extended the checkered patters on the street",
 // Daniel, 25 Dec 2026). The kerb's line is carried straight across a mouth; the paving beyond it is street (`onStreet`: cycle track).
 const lim=new Float32Array(W).fill(NaN);
 for(const row of kerbs)for(let k=0;k+1<row.length;k++){const [sa,ta]=st(...row[k]),[sb,tb]=st(...row[k+1]);if(Math.abs(tb-ta)>Math.abs(sb-sa)*.6||Math.max(ta,tb)>PLAZA.street[1]||Math.min(ta,tb)<PLAZA.street[0])continue;
  const n=Math.max(1,Math.ceil(Math.abs(sb-sa)/(C/2)));for(let q=0;q<=n;q++){const sv=sa+(sb-sa)*q/n,i=Math.floor((sv-s0)/C);if(i<0||i>=W)continue;const t=ta+(tb-ta)*q/n;if(isNaN(lim[i])||t>lim[i])lim[i]=t;}}
 for(let i=0;i<W;){if(!isNaN(lim[i])){i++;continue;}let j=i;while(j<W&&isNaN(lim[j]))j++;if(i>0&&j<W&&(j-i)*C<=PLAZA.mouth)for(let k=i;k<j;k++)lim[k]=lim[i-1]+(lim[j]-lim[i-1])*(k-i+1)/(j-i+1);i=j;}
 const street=new Uint8Array(W*H);let cut=0;for(let j=0;j<H;j++)for(let i=0;i<W;i++){if(isNaN(lim[i]))continue;const t=t0+(j+.5)*C;if(t<lim[i]&&mask[j*W+i]){mask[j*W+i]=0;cut++;if(t>lim[i]-PLAZA.trackWide)street[j*W+i]=1;}}
 const onStreet=(x,z)=>{const k=cell(x,z);return k>=0&&street[k]===1;};
 const isIn=(x,z)=>{const k=cell(x,z);return k>=0&&mask[k]===1;};let m2=0;for(let k=0;k<W*H;k++)if(mask[k])m2+=C*C;
 // a kerb with the plaza on both sides of it is not laid: the plaza is level (the arc and chord of kerb round the half-disc
 // of asphalt at Tornebuskegade's end). A row's point goes when every piece of the row that meets it has the plaza on both sides.
 const noKerb=[],seen=new Set();for(const row of kerbs){if(!row.some(q=>cell(q[0],q[1])>=0))continue;const both=[];for(let i=0;i+1<row.length;i++){const a=row[i],b=row[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,px=-(b[1]-a[1])/l*PLAZA.kerbSide,pz=(b[0]-a[0])/l*PLAZA.kerbSide,mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;both.push(isIn(mx+px,mz+pz)&&isIn(mx-px,mz-pz));}
  row.forEach((q,i)=>{const before=i>0?both[i-1]:null,after=i<both.length?both[i]:null;if((before??after)&&(after??before)){const k=Math.round(q[0]*100)+','+Math.round(q[1]*100);if(!seen.has(k)){seen.add(k);noKerb.push([Math.round(q[0]*100)/100,Math.round(q[1]*100)/100]);}}});}
 // the bicycle beds: the survey's outlines with their corners cut once (the beds are rounded)
 const beds=(sv.beds||[]).map(b=>{const h=hull(b),n=h.length,round=[];for(let i=0;i<n;i++){const a=h[i],c=h[(i+1)%n];round.push([a[0]*.78+c[0]*.22,a[1]*.78+c[1]*.22],[a[0]*.22+c[0]*.78,a[1]*.22+c[1]*.78]);}return {ring:hull(round).map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)])};});
 const inBed=(x,z)=>beds.some(b=>inside(b.ring,x,z)),holes=wells.map(w=>wellRing(w,.3)),inWell=(x,z)=>holes.some(h=>inside(h,x,z));
 // the pale lines: one family along the axis every lineA, one turned turnB from it every lineB; laid where the plaza's paving is, not across a bed
 // A line stops where the paving does, to a quarter of a metre: the plaza is known in cells of PLAZA.cell, and a line laid by the cells ran up to
 // half a metre out over the kerb onto the asphalt (the square's corner at Nørregade's mouth, 26 Dec 2026). Ground the map leaves out counts (it is paved).
 const turned=new Uint8Array(W*H);for(const o of orphans)for(const m of o.cells)turned[m]=1; // asphalt no lane reaches is paving once the plaza is painted: a line runs over it on the first run as on the second
 const onPaving=(x,z)=>{const g=at(x,z);if(!g||g[0]==='paving')return true;const k=cell(x,z);return k>=0&&turned[k]===1;};
 const lines=[],lay=(ox,oz,dx,dz,from,to)=>{let run=null;const step=.25,flush=()=>{if(run&&run[1]-run[0]>=PLAZA.least)lines.push([ox+dx*run[0],oz+dz*run[0],ox+dx*run[1],oz+dz*run[1]].map(v=>+v.toFixed(2)));run=null;};
  for(let d=from;d<=to;d+=step){const x=ox+dx*(d+step/2),z=oz+dz*(d+step/2);if(isIn(x,z)&&!inBed(x,z)&&!inWell(x,z)&&onPaving(x,z)){if(run)run[1]=d+step;else run=[d,d+step];}else flush();}flush();};
 for(let tv=Math.ceil(t0/PLAZA.lineA)*PLAZA.lineA;tv<=t1;tv+=PLAZA.lineA){const o=xz(0,tv+.5);lay(o[0],o[1],ux,uz,s0,s1);}
 {const a=PLAZA.turnB*Math.PI/180,dx=ux*Math.cos(a)-uz*Math.sin(a),dz=ux*Math.sin(a)+uz*Math.cos(a),gap=PLAZA.lineB/Math.sin(a),reach=(t1-t0)/Math.sin(a)+4;for(let sv2=s0-(t1-t0);sv2<=s1+(t1-t0);sv2+=gap){const o=xz(sv2,0);lay(o[0],o[1],dx,dz,-reach,reach);}}
 return {in:isIn,inBed,inWell,onStreet,streetCut:cut,corridor,beds,lines,orphans,noKerb,gaps,m2};
}
// The plaza painted onto the ground tiles: its paving dark, the beds pale, the orphan carriageway paving. get/set: key => tile.
export function paintPlaza(pz,get,set,keys){
 let tris=0,m2=0,turned=0;const isPave=y=>y>=PAVED[0]&&y<=PAVED[1]||y>=PLAZA.pavement&&y<=.086,isRoad=y=>y>=.0515&&y<=.0755;
 const orphanAt=(x,z)=>pz.orphans.some(o=>inside(o.ring,x,z))&&pz.in(x,z);
 for(const k of keys){let a=get(k);if(!a)continue;let changed=false;
  const run=(shape,pick)=>{const r=paintConvex(a,shape,pick);if(r.painted){a=r.array;changed=true;tris+=r.painted;m2+=r.m2;}};
  const mid=P=>[P.reduce((s2,p)=>s2+p[0],0)/P.length,P.reduce((s2,p)=>s2+p[1],0)/P.length];
  for(const o of pz.orphans)run(o.ring,(t,i,part)=>{const [x,z]=mid(part);if(!isRoad(t[i+1])||!orphanAt(x,z))return null;turned++;return [PAVED[1]-.001,...PLAZA.dark];}); // the patch of asphalt is plaza: slab paving like the rest of it
  for(const b of pz.beds)run(b.ring,(t,i)=>isPave(t[i+1])&&Math.abs(t[i+3]-PLAZA.bed[0])>.004?[t[i+1],...PLAZA.bed]:null);
  run(pz.corridor,(t,i,part)=>{const kerbside=t[i+1]>=PLAZA.pavement; /* the game draws kerbside pavement (8.5 cm) paler than slab paving of the same colour: the plaza is slabs all over, or a pale patch lies round the stairs */if(!isPave(t[i+1]))return null;const [x,z]=mid(part);if(pz.onStreet?.(x,z))return [PLAZA.track[0],PLAZA.track[1],PLAZA.track[2],PLAZA.track[3]]; /* the cycle track across a mouth */if(Math.abs(t[i+3]-PLAZA.bed[0])<.004||Math.abs(t[i+3]-PLAZA.dark[0])<.004&&!kerbside)return null;return pz.in(x,z)&&!pz.inBed(x,z)?[kerbside?PAVED[1]-.001:t[i+1],...PLAZA.dark]:null;});
  if(changed)set(k,a);}
 // the gaps: new paving, two triangles a cell, into the tile its middle lies in
 let laid=0;const add=new Map();for(const q of pz.gaps||[]){if(!q.bare)continue;const cx=(q.quad[0][0]+q.quad[2][0])/2,cz=(q.quad[0][1]+q.quad[2][1])/2;if(pz.inWell(cx,cz))continue;const k=Math.floor(cx/TILE)+'_'+Math.floor(cz/TILE);(add.get(k)||add.set(k,[]).get(k)).push(q.quad);}
 for(const [k,quads] of add){const a=get(k);if(!a)continue;const out=new Float32Array(a.length+quads.length*36);out.set(a);let o=a.length;const put=p=>{out[o++]=p[0];out[o++]=PLAZA.under;out[o++]=p[1];out[o++]=PLAZA.dark[0];out[o++]=PLAZA.dark[1];out[o++]=PLAZA.dark[2];};
  for(const [p0,p1,p2,p3] of quads){const grow=(p,c)=>[c[0]+(p[0]-c[0])*1.9,c[1]+(p[1]-c[1])*1.9],c=[(p0[0]+p2[0])/2,(p0[1]+p2[1])/2],[a0,a1,a2,a3]=[p0,p1,p2,p3].map(p=>grow(p,c));put(a0);put(a2);put(a1);put(a0);put(a3);put(a2);laid+=2;}set(k,out);}
 return {tris,m2,turned,laid};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`;
 const {expandCity}=await import('../src/city-pack.js');const gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
 const data=expandCity(JSON.parse(gz(`${root}/city.pack`))),index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),tiles=new Map();
 const tile=f=>{if(!tiles.has(f)){const b=gz(`${root}/${f}`);tiles.set(f,new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4)));}return tiles.get(f);};
 const furnitureFile=fs.existsSync(`${root}/furniture.json`)?JSON.parse(fs.readFileSync(`${root}/furniture.json`,'utf8')):null,furniture=(furnitureFile?.items||[]).map(it=>[it.x,it.z]);
 const r=stationStructures({buildings:data.buildings,parks:data.parks,roads:data.roads,index,tile,furniture});
 console.log(`${city}: ${r.roofs.length} roofs (${r.roofs.map(o=>o.area+' m2, '+o.posts.length+' columns').join('; ')}), ${r.towers.length} towers, ${r.pavilions.length} pavilions (${r.pavilions.filter(p=>p.under).length} under a roof), ${r.wells.length} ways down (${r.wells.filter(w=>w.roof).length} under a roof), ${r.stairs.length} stair heads, ${r.gone.length} mapped parts under the ground; ${r.hide.length} parts of the 3D index not drawn, ${r.off.length} of them blocks that are no longer solid`);
 if(process.argv.includes('--list'))console.log(JSON.stringify({towers:r.towers,pavilions:r.pavilions,stairs:r.stairs,wells:r.wells,gone:r.gone,hide:r.hide,off:r.off,under:r.under,signs:r.roofs.map(o=>o.sign)},null,1));
 const dir=`${root}/surfaces`,cache=new Map(),load=k=>{if(!cache.has(k)){const f=`${dir}/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);},dirty=new Set(),store=(k,a)=>{cache.set(k,a);dirty.add(k);};
 const keys=fs.readdirSync(dir).filter(f=>f.endsWith('.bin.pack')).map(f=>f.replace('.bin.pack','')).sort(),g=paveUnder(r.roofs,load,keys);for(const [k,a] of g.tiles)store(k,a);
 console.log(`${city}: ${g.triangles} lawn triangles under the roofs (${Math.round(g.m2)} m2) in ${g.tiles.size} ground tiles ${WRITE?'turned to':'to turn to'} the paving beside them`);
 // the surveyed plazas
 const {unpackRow}=await import('../src/kerb-join.js'),kerbRows=(data.kerbs||[]).map(unpackRow),beds=[],lines=[],noKerb=[];
 for(const pl of PLACES){if(!pl.survey)continue;const not=new Set([...r.skip,...r.gone]),offs=new Set(r.off),houses=data.buildings.filter(b=>b.rings?.[0]&&!not.has(b.id)&&!(b.kind==='model'&&offs.has((/^model-(.+)-\d+$/.exec(b.id)||[])[1]))).map(b=>b.rings[0]),pz=plazaOf(pl,{at:groundReader(load).at,roofs:r.roofs,houses,wells:r.wells,kerbs:kerbRows}),near=keys.filter(k=>{const [kx,kz]=k.split('_').map(Number),b=box(pz.corridor);return (kx+2)*TILE>=b[0]&&(kx-1)*TILE<=b[2]&&(kz+2)*TILE>=b[1]&&(kz-1)*TILE<=b[3];}),p=paintPlaza(pz,load,store,near);
  beds.push(...pz.beds.map(b=>b.ring));lines.push(...pz.lines);noKerb.push(...pz.noKerb);
  // (The metro's structures stand where the island's kerbs run: until 26 Dec 2026 every register kerb point within 2.8 m of
  // the hall's line from the lift to the box was listed as not laid, 23 of them. The rows are read off the ground now and
  // every one of those points broke them for a metre to each side, the open stretch between the stairs and the box too,
  // which left the island there with no kerb. scripts/kerb-edges.mjs leaves out what lies inside a hall, a stair or a box.)
  console.log(`${pl.name}: a plaza of ${Math.round(pz.m2)} m2 of paving; ${pz.beds.length} bicycle beds; ${pz.lines.length} pale lines, ${Math.round(pz.lines.reduce((s2,l)=>s2+Math.hypot(l[2]-l[0],l[3]-l[1]),0))} m; ${pz.orphans.length} patches of carriageway no lane reaches (${pz.orphans.map(o=>o.m2+' m2').join(', ')||'none'}), ${p.turned} of their triangles ${WRITE?'turned':'to turn'} to paving; ${pz.noKerb.length} kerb points with the plaza on both sides not laid; ${p.tris} ground triangles ${WRITE?'painted':'to paint'} (${Math.round(p.m2)} m2), ${p.laid} laid where the map has no ground, in ${dirty.size} tiles`);}
 if(WRITE){const racks=beds.flatMap(bedRacks);console.log(`${beds.length} bicycle beds, ${BED.depth} m deep, filled with ${racks.length} racks in rows`);
  const shelters=r.shelters.map(id=>r.roofs.find(q=>q.id===id)),under=shelters.flatMap(shelterRacks);racks.push(...under);console.log(`${shelters.length} roofs over bicycles only: ${under.length} racks in rows under them`);
  const out={kiosk:PLACES.find(q=>q.kiosk)?.kiosk,beds,bedDepth:BED.depth,bedSlope:BED.slope,racks,roofs:r.roofs.map(({area,place,...o})=>o),towers:r.towers,pavilions:r.pavilions,stairs:r.stairs,wells:r.wells,bars:r.bars,boxes:r.boxes,stones:r.stones,halls:r.halls,shelters:shelters.map(q=>q.ring),lines,lineWidth:PLAZA.width,noKerb,hide:r.hide,off:r.off,skip:r.skip,gone:r.gone};fs.writeFileSync(`${root}/stations.json`,JSON.stringify(out));
  for(const k of dirty){const a=cache.get(k);fs.writeFileSync(`${dir}/${k}.bin.pack`,zlib.gzipSync(Buffer.from(a.buffer,a.byteOffset,a.byteLength),{level:9}));}console.log('written',`${root}/stations.json`,fs.statSync(`${root}/stations.json`).size,'bytes;',dirty.size,'ground tiles');}
}
