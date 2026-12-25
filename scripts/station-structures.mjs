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
export const TOWER={side:5.5,round:.4,corners:5,height:4.2,through:1.5,pipe:12,pipeSide:3.5};
export const STAIR={area:60};
export const PAVILION={height:3.2,most:4.2,lift:3.6};
export const ROOF={area:[100,1500],points:14,clear:4.6,deep:.75,under:.5,low:7,block:90,inset:2.2,apart:9,sign:8};
export const WELL={going:.3,rise:.165,landing:1.2,deep:3.6,half:[4.2,1.5],fit:1.2,least:4.8,clear:.9}; // a stair down: the steps, the landing at their foot, how deep it is drawn, the well under a roof (its shortest), its room to the roof's edge and to what stands there
export const PLAZA={cell:1,along:30,side:[-22,36],dark:[.262,.268,.275],bed:[.63,.62,.59],lineA:3.4,lineB:4.4,turnB:66,width:.24,least:1.5,orphan:250,flat:1.6,kerbSide:.7,pavement:.084};
export const PLACES=[{name:'Nørreport',at:[-250,-390],reach:185,tower:8.5,sign:'NØRREPORT STATION',signRoof:'osm-way-288367148',signFaces:[.9,-.4],
 // Read off GeoDanmark's spring orthophoto (Datafordeleren, layer orto_foraar; scripts/ortho-photo.mjs copenhagen -240 -400 200 ortho.jpg 10, fetched 25 Dec 2026)
 // and looked up in photographs of the station, of which nothing is copied. Towers: [x, z, height]; a tower's shadow is 10.0 to 11.3 m long where a roof's rim, 4.4 m up, throws 4.15 m.
 survey:{source:'GeoDanmark Ortofoto (forår), Datafordeleren; fetched 25 Dec 2026',axis:[[-347,-280],[-127,-517]],towerRadius:1.4,
  towers:[[-151.3,-487.2,10.7],[-163,-478.5,10.2],[-169.7,-465.7,12],[-183.7,-453.5,10.7],[-193.3,-437.7,10.5],[-207.7,-426.3,10.7],[-224,-402,10.5],[-237.3,-392.5,10.5],[-255,-373,9.6],[-268,-374,10.7],[-264,-357,10.5]],
  stale:['kk--168--476','kk--161--483'], // blocks of the 3D model on what the photograph shows as open paving (5.4 m squares, 5.6 and 6.3 m high)
  wells:[{part:'kk--273--404',rail:'glass'}],
  // the sunken bicycle beds of pale concrete, outlines to about a metre (eight of the nine: the photograph's long shadows hide the rest)
  beds:[[[-165,-470.9],[-160,-476.3],[-155,-478.4],[-147.5,-478.9],[-145,-476.3],[-145,-472.5],[-147.5,-467.5],[-151.3,-462.5],[-154.4,-460],[-157.5,-461.3],[-161.3,-465],[-165,-468.8]],
   [[-200,-447.5],[-196,-451.5],[-190,-452.5],[-187,-450],[-187.5,-445.5],[-190.5,-441.5],[-195,-440.5],[-199,-443]],
   [[-211.3,-419.4],[-207.5,-422.5],[-201.3,-425],[-195.6,-425.9],[-192.2,-424.4],[-191.9,-421.3],[-193.8,-416.3],[-197.5,-411.3],[-201.3,-406.3],[-205,-403.8],[-208.8,-405],[-210.9,-410],[-211.9,-415]],
   [[-232.5,-393.8],[-228.8,-396.3],[-223.8,-399.4],[-218.8,-400],[-215.6,-397.5],[-215,-392.5],[-216.9,-387.5],[-220,-382.5],[-223.8,-380],[-229.4,-380],[-232.5,-383.8],[-233.4,-388.8]],
   [[-259.3,-362],[-255.3,-366.7],[-249.3,-369.3],[-243.3,-370],[-238.7,-368.7],[-238,-362],[-239.3,-355.3],[-243.3,-350],[-248.7,-346],[-255.3,-344.7],[-259.3,-347.3],[-260.7,-354]],
   [[-311,-328],[-307,-330.7],[-299,-331.3],[-289.7,-329.3],[-283.7,-326],[-283,-320.7],[-285.7,-315.3],[-291,-312],[-299,-311.3],[-307,-313.3],[-311,-318],[-312,-323.3]],
   [[-310,-309],[-304.7,-309.3],[-300,-305],[-299.3,-301],[-302,-297.7],[-307.3,-295.7],[-312.7,-297.7],[-314,-300.3],[-313.3,-305]],
   [[-312,-284.3],[-308.7,-288.3],[-302,-290.7],[-294,-291],[-288.7,-289.7],[-286.7,-287],[-290,-283],[-296.7,-279.7],[-304.7,-277],[-310,-277.7],[-312.3,-280.3]]]}}]; // the metro's stair on the island at Frederiksborggade: the 3D model has its well as a 1.5 m block // the name stands on the largest roof's end that looks north-east down the plaza (Daniel's aerial and night photographs, 25 Dec), read with the street on the right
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
const wellSteps=w=>Math.max(4,Math.min(Math.floor(WELL.deep/WELL.rise),Math.floor((2*w.half[0]-WELL.landing)/WELL.going)));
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
 const towers=[],pavilions=[],stairs=[],wells=[],skip=new Set(),gone=new Set();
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
  if(!own){const a=tile(u.t.file),pts=[];for(let i=u.p.start;i<u.p.start+u.p.count;i++)pts.push([a[i*5],a[i*5+2]]);const ring=hull(pts).map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)]),c=centre(ring),roof=roofOver(c[0],c[1]);if(roof&&ring.length>2){pavilions.push({ring,h:roof.clear,under:true});off.add(u.id);}}} // the model's own outline where no footprint is mapped
 for(const [k,list] of byId)for(const o of list)if(hide.has(o.key)&&/^kk-/.test(o.p.id)&&!pavilions.some(q=>q.id?.startsWith('model-'+o.p.id+'-')))off.add(o.p.id); // a part that is not drawn leaves no wall of its own (the mapped footprint stays solid)
 for(const r of roofs)for(const h of r.holes)if(isRound(h)&&!placeAt(centre(h))?.survey){const c=centre(h);towers.push({at:[+c[0].toFixed(2),+c[1].toFixed(2)],r:+roundness(h).radius.toFixed(2),h:+(r.clear+ROOF.deep+TOWER.through).toFixed(2)});}
 // 3b. the surveyed places
 for(const pl of places){const sv=pl.survey;if(!sv)continue;
  for(const [x,z,h] of sv.towers||[])towers.push({at:[x,z],r:sv.towerRadius,h,bench:true});
  for(const id of sv.stale||[]){const k=id.replace(/^kk-/,'');for(const o of byId.get(k)||[])hide.add(o.key);off.add(id);}
  for(const w of sv.wells||[]){const own=byId.get(w.part.replace(/^kk-/,''))||[];if(!own.length)continue;const a=tile(own[0].t.file),pts=[];for(const {p} of own)for(let i=p.start;i<p.start+p.count;i++)pts.push([a[i*5],a[i*5+2]]);const q=rectOf(inset(hull(pts),.35));if(!q)continue;for(const o of own)hide.add(o.key);off.add(w.part);wells.push({...q,rail:w.rail||'glass',part:w.part});}
  const [A,B]=sv.axis,yaw=Math.atan2(B[1]-A[1],B[0]-A[0]);
  for(const r of roofs){if(r.place!==pl.name)continue;if(pavilions.some(p=>{const ring=p.ring||buildings.find(b=>b.id===p.id)?.rings?.[0];return ring&&inside(r.ring,...centre(ring));}))continue;
   const c=centre(r.ring),room=inset(r.ring,WELL.fit),ux=Math.cos(yaw),uz=Math.sin(yaw),near=furniture.filter(f=>Math.hypot(f[0]-c[0],f[1]-c[1])<40);let w=null;
   const spots=[];for(const ds of [0,2,-2,4,-4,6,-6,8,-8])for(const dt of [0,1.5,-1.5,3,-3,4.5,-4.5])spots.push([ds,dt]);spots.sort((p,q)=>Math.hypot(...p)-Math.hypot(...q)); // the middle first, then round it
   search:for(let a=WELL.half[0];a>=WELL.least/2;a-=.6)for(const [ds,dt] of spots){const t={at:[+(c[0]+ds*ux-dt*uz).toFixed(2),+(c[1]+ds*uz+dt*ux).toFixed(2)],yaw:+yaw.toFixed(4),half:[+a.toFixed(2),WELL.half[1]]},clear=wellRing(t,WELL.clear);
    if(wellRing(t).every(q=>inside(room,q[0],q[1]))&&!near.some(f=>inside(clear,f[0],f[1]))){w=t;break search;}}
   if(w)wells.push({...w,rail:'steel',roof:r.id});}} // a roof whose ground is all bicycle stands covers a bed and no way down
 for(const w of wells)w.steps=wellSteps(w);
 // 4. the columns: along the outline moved in, not in the carriageway, a pavilion, a stair or a hole
 const solid=[...pavilions,...stairs].map(o=>buildings.find(b=>b.id===o.id)).filter(Boolean);
 for(const r of roofs){r.posts=along(inset(r.ring,ROOF.inset),ROOF.apart).filter(([x,z])=>inside(r.ring,x,z)&&!onRoad(x,z)&&!r.holes.some(h=>inside(h,x,z))&&!solid.some(b=>inside(inset(b.rings[0],-.6),x,z))&&!wells.some(w=>inside(wellRing(w,.7),x,z))&&!towers.some(t=>Math.hypot(t.at[0]-x,t.at[1]-z)<t.r+.6)).map(p=>[+p[0].toFixed(2),+p[1].toFixed(2)]);
  const pl=places.find(p=>p.signRoof===r.id);if(pl){let best=null;const o=r.ring,n=o.length;let s=0;for(let i=0;i<n;i++)s+=o[i][0]*o[(i+1)%n][1]-o[(i+1)%n][0]*o[i][1];const sg=s>0?1:-1;
   for(let i=0;i<n;i++){const a=o[i],b=o[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<ROOF.sign)continue;const nx=(b[1]-a[1])/l*sg,nz=-(b[0]-a[0])/l*sg,mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;if([3,7,11].some(d=>onRoad(mx+nx*d,mz+nz*d)))continue;const f=pl.signFaces,score=f?(nx*f[0]+nz*f[1])/Math.hypot(f[0],f[1]):l/1000;if(f&&score<.5)continue;if(!best||score>best.score)best={score,l,a,b,n:[+nx.toFixed(3),+nz.toFixed(3)]};} // the edge that faces the way the place says, else the longest one not over the carriageway
   if(best)r.sign={text:pl.sign,a:best.a,b:best.b,out:best.n};}}
 return {roofs,towers,pavilions,stairs,wells,hide:[...hide].sort(),off:[...off].sort(),skip:[...skip].filter(id=>!gone.has(id)).sort(),gone:[...gone].sort(),under:under.map(({t,p,...u})=>u)};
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
 const cls=new Uint8Array(W*H);for(let j=0;j<H;j++)for(let i=0;i<W;i++){const [x,z]=xz(s0+(i+.5)*C,t0+(j+.5)*C),g=at(x,z);cls[j*W+i]=!g||house(x,z)?0:g[0]==='paving'?1:g[0]==='road'||g[0]==='track'||g[0]==='stone'?2:0;} // the plaza is laid in large slabs (4.5 and 5 cm in the tiles) with pavement (8.5 cm) along the houses and under the roofs
 const cell=(x,z)=>{const [sv2,tv]=st(x,z),i=Math.floor((sv2-s0)/C),j=Math.floor((tv-t0)/C);return i<0||j<0||i>=W||j>=H?-1:j*W+i;};
 const flood=(seeds,ok)=>{const seen=new Uint8Array(W*H),q=[];for(const k of seeds)if(k>=0&&ok(k)&&!seen[k]){seen[k]=1;q.push(k);}while(q.length){const k=q.pop(),i=k%W,j=(k-i)/W;for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,b=j+dj;if(a<0||b<0||a>=W||b>=H)continue;const m=b*W+a;if(!seen[m]&&ok(m)){seen[m]=1;q.push(m);}}}return seen;};
 const seeds=[];for(const r of roofs)if(r.place===pl.name){for(const p of r.ring)seeds.push(cell(p[0],p[1]));const c=centre(r.ring);seeds.push(cell(c[0],c[1]));}for(const [x,z] of sv.towers||[])for(const d of [[2.2,0],[-2.2,0],[0,2.2],[0,-2.2]])seeds.push(cell(x+d[0],z+d[1]));
 const mask=flood(seeds,k=>cls[k]===1);
 // carriageway no lane reaches: a patch of it that touches neither the corridor's edge nor any other carriageway, small, with the plaza round it
 const orphans=[],done=new Uint8Array(W*H);for(let k=0;k<W*H;k++){if(cls[k]!==2||done[k])continue;const comp=flood([k],m=>cls[m]===2&&!done[m]);const cells=[];let edge=false,plaza=0;for(let m=0;m<W*H;m++)if(comp[m]){done[m]=1;cells.push(m);const i=m%W,j=(m-i)/W;if(i===0||j===0||i===W-1||j===H-1)edge=true;for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,b=j+dj;if(a>=0&&b>=0&&a<W&&b<H&&mask[b*W+a])plaza++;}}
  if(edge||cells.length*C*C>PLAZA.orphan||!plaza)continue;const pts=cells.flatMap(m=>{const i=m%W,j=(m-i)/W;return [xz(s0+i*C,t0+j*C),xz(s0+(i+1)*C,t0+j*C),xz(s0+(i+1)*C,t0+(j+1)*C),xz(s0+i*C,t0+(j+1)*C)];});orphans.push({cells,m2:cells.length*C*C,ring:inset(hull(pts),-PLAZA.flat).map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)])});for(const m of cells)mask[m]=1;}
 const isIn=(x,z)=>{const k=cell(x,z);return k>=0&&mask[k]===1;};let m2=0;for(let k=0;k<W*H;k++)if(mask[k])m2+=C*C;
 // a kerb with the plaza on both sides of it is not laid: the plaza is level (the arc and chord of kerb round the half-disc
 // of asphalt at Tornebuskegade's end). A row's point goes when every piece of the row that meets it has the plaza on both sides.
 const noKerb=[],seen=new Set();for(const row of kerbs){if(!row.some(q=>cell(q[0],q[1])>=0))continue;const both=[];for(let i=0;i+1<row.length;i++){const a=row[i],b=row[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,px=-(b[1]-a[1])/l*PLAZA.kerbSide,pz=(b[0]-a[0])/l*PLAZA.kerbSide,mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;both.push(isIn(mx+px,mz+pz)&&isIn(mx-px,mz-pz));}
  row.forEach((q,i)=>{const before=i>0?both[i-1]:null,after=i<both.length?both[i]:null;if((before??after)&&(after??before)){const k=Math.round(q[0]*100)+','+Math.round(q[1]*100);if(!seen.has(k)){seen.add(k);noKerb.push([Math.round(q[0]*100)/100,Math.round(q[1]*100)/100]);}}});}
 // the bicycle beds: the survey's outlines with their corners cut once (the beds are rounded)
 const beds=(sv.beds||[]).map(b=>{const h=hull(b),n=h.length,round=[];for(let i=0;i<n;i++){const a=h[i],c=h[(i+1)%n];round.push([a[0]*.78+c[0]*.22,a[1]*.78+c[1]*.22],[a[0]*.22+c[0]*.78,a[1]*.22+c[1]*.78]);}return {ring:hull(round).map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)])};});
 const inBed=(x,z)=>beds.some(b=>inside(b.ring,x,z)),holes=wells.map(w=>wellRing(w,.3)),inWell=(x,z)=>holes.some(h=>inside(h,x,z));
 // the pale lines: one family along the axis every lineA, one turned turnB from it every lineB; laid where the plaza's paving is, not across a bed
 const lines=[],lay=(ox,oz,dx,dz,from,to)=>{let run=null;const step=.5,flush=()=>{if(run&&run[1]-run[0]>=PLAZA.least)lines.push([ox+dx*run[0],oz+dz*run[0],ox+dx*run[1],oz+dz*run[1]].map(v=>+v.toFixed(2)));run=null;};
  for(let d=from;d<=to;d+=step){const x=ox+dx*(d+step/2),z=oz+dz*(d+step/2);if(isIn(x,z)&&!inBed(x,z)&&!inWell(x,z)){if(run)run[1]=d+step;else run=[d,d+step];}else flush();}flush();};
 for(let tv=Math.ceil(t0/PLAZA.lineA)*PLAZA.lineA;tv<=t1;tv+=PLAZA.lineA){const o=xz(0,tv+.5);lay(o[0],o[1],ux,uz,s0,s1);}
 {const a=PLAZA.turnB*Math.PI/180,dx=ux*Math.cos(a)-uz*Math.sin(a),dz=ux*Math.sin(a)+uz*Math.cos(a),gap=PLAZA.lineB/Math.sin(a),reach=(t1-t0)/Math.sin(a)+4;for(let sv2=s0-(t1-t0);sv2<=s1+(t1-t0);sv2+=gap){const o=xz(sv2,0);lay(o[0],o[1],dx,dz,-reach,reach);}}
 return {in:isIn,inBed,corridor,beds,lines,orphans,noKerb,m2};
}
// The plaza painted onto the ground tiles: its paving dark, the beds pale, the orphan carriageway paving. get/set: key => tile.
export function paintPlaza(pz,get,set,keys){
 let tris=0,m2=0,turned=0;const isPave=y=>y>=PAVED[0]&&y<=PAVED[1]||y>=PLAZA.pavement&&y<=.086,isRoad=y=>y>=.0515&&y<=.0755;
 const orphanAt=(x,z)=>pz.orphans.some(o=>inside(o.ring,x,z))&&pz.in(x,z);
 for(const k of keys){let a=get(k);if(!a)continue;let changed=false;
  const run=(shape,pick)=>{const r=paintConvex(a,shape,pick);if(r.painted){a=r.array;changed=true;tris+=r.painted;m2+=r.m2;}};
  const mid=P=>[P.reduce((s2,p)=>s2+p[0],0)/P.length,P.reduce((s2,p)=>s2+p[1],0)/P.length];
  for(const o of pz.orphans)run(o.ring,(t,i,part)=>{const [x,z]=mid(part);if(!isRoad(t[i+1])||!orphanAt(x,z))return null;turned++;return [.085,...PLAZA.dark];}); // the patch of asphalt is plaza
  for(const b of pz.beds)run(b.ring,(t,i)=>isPave(t[i+1])&&Math.abs(t[i+3]-PLAZA.bed[0])>.004?[t[i+1],...PLAZA.bed]:null);
  run(pz.corridor,(t,i,part)=>{if(!isPave(t[i+1])||Math.abs(t[i+3]-PLAZA.dark[0])<.004||Math.abs(t[i+3]-PLAZA.bed[0])<.004)return null;const [x,z]=mid(part);return pz.in(x,z)&&!pz.inBed(x,z)?[t[i+1],...PLAZA.dark]:null;});
  if(changed)set(k,a);}
 return {tris,m2,turned};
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
  console.log(`${pl.name}: a plaza of ${Math.round(pz.m2)} m2 of paving; ${pz.beds.length} bicycle beds; ${pz.lines.length} pale lines, ${Math.round(pz.lines.reduce((s2,l)=>s2+Math.hypot(l[2]-l[0],l[3]-l[1]),0))} m; ${pz.orphans.length} patches of carriageway no lane reaches (${pz.orphans.map(o=>o.m2+' m2').join(', ')||'none'}), ${p.turned} of their triangles ${WRITE?'turned':'to turn'} to paving; ${pz.noKerb.length} kerb points with the plaza on both sides not laid; ${p.tris} ground triangles ${WRITE?'painted':'to paint'} (${Math.round(p.m2)} m2) in ${dirty.size} tiles`);}
 if(WRITE){const out={roofs:r.roofs.map(({area,place,...o})=>o),towers:r.towers,pavilions:r.pavilions,stairs:r.stairs,wells:r.wells,lines,lineWidth:PLAZA.width,noKerb,hide:r.hide,off:r.off,skip:r.skip,gone:r.gone};fs.writeFileSync(`${root}/stations.json`,JSON.stringify(out));
  for(const k of dirty){const a=cache.get(k);fs.writeFileSync(`${dir}/${k}.bin.pack`,zlib.gzipSync(Buffer.from(a.buffer,a.byteOffset,a.byteLength),{level:9}));}console.log('written',`${root}/stations.json`,fs.statSync(`${root}/stations.json`).size,'bytes;',dirty.size,'ground tiles');}
}
