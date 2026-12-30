// Split out of main.js: what boot does to the building parts of the model before anything is drawn
// (Copenhagen: duplicates, skyways, recolours, houseboats, default heights; 1760: newer buildings out, period heights).
// Scripts read GONE from this file.
import {dataUrl} from './cities.js';
import {markSunk} from './model-sunk.js';
import {markAddedParts} from './model-parts.js';
import {seenFootprints} from './copenhagen/stand-ins.js';
import {notchRing} from './arcade-cut.js';
import {towerDoorCut} from './copenhagen/round-tower.js';
import {porticoCut,openPortico} from './copenhagen/christiansborg-fronts.js';
import {openGate,splitGateOutline} from './copenhagen/tivoli.js';
import {quayMetro} from './copenhagen/gammel-strand.js';
import polygonClipping from 'polygon-clipping';

import {SpatialIndex,inWaterPolygons} from './geo.js';
// A campus numbers its buildings ("Bygning 25", "Bygning 33"), and the model's wall colours are drawn per building: the 16
// numbered buildings of Kommunehospitalet stood in six different bricks and renders side by side (Daniel, 23 Dec: the red
// block glued to a yellow one). Numbered buildings with under 100 m between them, three and more, take the wall colour
// of the largest of them; roofs stay their own. -> the number of parts repainted
export function campusPalette(parts,reach=100){
 const named=parts.filter(p=>/^Bygning\b/i.test(p.name||'')&&p.color&&p.bbox&&!p.duplicate),group=named.map((_,i)=>i);
 const top=i=>{while(group[i]!==i)i=group[i]=group[group[i]];return i;},gap=(a,b)=>Math.hypot(Math.max(0,a[0]-b[2],b[0]-a[2]),Math.max(0,a[1]-b[3],b[1]-a[3])); // between the two outlines' boxes: a main building 200 m long has its middle far from everything
 for(let i=0;i<named.length;i++)for(let j=0;j<i;j++)if(gap(named[i].bbox,named[j].bbox)<reach)group[top(i)]=top(j);
 const sets=new Map();named.forEach((p,i)=>{const k=top(i);if(!sets.has(k))sets.set(k,[]);sets.get(k).push(p);});let n=0;
 for(const set of sets.values()){if(set.length<3)continue;const area=p=>(p.bbox[2]-p.bbox[0])*(p.bbox[3]-p.bbox[1]),lead=set.reduce((a,b)=>area(b)>area(a)?b:a);
  for(const p of set)if(p!==lead&&p.color.some((v,i)=>v!==lead.color[i])){p.color=[...lead.color];n++;}}
 return n;
}
// The city's 3D model stops at the municipal border: Frederiksberg's houses are OpenStreetMap boxes with no colours,
// most with no height. unmodelled.json (scripts/unmodelled-buildings.mjs) lists them, with the eaves height measured on
// the model's houses of the same kind of footprint where OpenStreetMap gave none. Marked `unmodelled`, a part is not
// taken for a newer building (shell-colors.js: the blocks' walls and roofs; main.js: a pitched roof on its flat top).
// -> [parts marked, of them given a height]
export function markUnmodelled(parts,file){
 const list=file?.parts;if(!list)return [0,0];let n=0,tall=0;const own=new Map();if(file.like)for(const p of parts)if(p.color&&p.roofColor&&!own.has(p.id))own.set(p.id,p);
 for(const p of parts){const h=list[p.id];if(h===undefined||p.color&&p.roofColor||p.duplicate)continue;p.unmodelled=true;n++; // OpenStreetMap's boxes come with the builder's grey for a wall and no roof colour
  const like=file.like?.[p.id],o=like&&own.get(like);if(o){p.color=[...o.color];p.roofColor=[...o.roofColor];}else if(like)p.colourOf=like; // a small piece built onto a house takes the house's colours: the model's own, or what the house's id picks
  if(h>0&&p.height===10&&p.sourceHeight===undefined){p.sourceHeight=10;p.height=p.measuredHeight=h;tall++;}}
 return [n,tall];
}
// stations.json (scripts/station-structures.mjs): the parts of the 3D index that src/station.js draws as what they are (a
// roof on columns, a glass pavilion, a stair head, a tower) are not drawn as houses; the footprints it draws are left
// out of the unmodelled houses but stay solid; the model's own outlines of a roof's block are no walls any more.
// A shop with a front of its own (shops.json) is written onto the parts of the 3D model whose wall it is on: the houses
// are built in a worker, and the part is what reaches it. A part takes a front that lies within its box (grown a little).
// A shop one can walk into (shops.json `room`, scripts/shops.mjs shopRoom). shopRoomCut: the room's box, cut out of the
// model where the houses are built (arcade-cut.js, `box`): the wall behind the shop front, and whatever else of the model
// stands in the room (a second part's wall a hand behind the first, a party wall); a part whose box meets the room
// carries it in `rooms`, apart from its covered walks. roomNotches: the rooms as notches for the houses' outlines
// (notchArcades), so that feet get in and are held by the room's walls.
export const SHOP_ROOM={h:3.05,fore:.06,grow:.05}; // grow: the cut runs 5 cm past the room's side and back walls, so that no wall of the model ends in a room wall's own plane (a thin dark line down the room's corner, KAPPEN, 29 Dec 2026)
// h: copenhagen/shops.js SHOP.walkIn.h; fore: the shop front stands 7 cm before the wall (SHOP.out), the cut stops behind it
const along=s=>{const [ax,az]=s.a,[bx,bz]=s.b,len=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/len,uz=(bz-az)/len;return t=>[+(ax+ux*t).toFixed(2),+(az+uz*t).toFixed(2)];};
export const shopRoomCut=s=>{const P=along(s),g=SHOP_ROOM.grow;return {a:P(s.room.t0-g),b:P(s.room.t1+g),out:s.out,depth:+(s.room.depth+g).toFixed(2),fore:SHOP_ROOM.fore,top:+(s.y+SHOP_ROOM.h).toFixed(2),box:true};};
// inNotch(notches) -> (x,z): in a shop's room or under a covered walk, where a house's outline is cut away (a lamp wire's wall and mast rule, mapped-furniture.js wireEnds)
export const inNotch=notches=>{const N=(notches||[]).map(n=>{const [ax,az]=n.a,[bx,bz]=n.b,len=Math.hypot(bx-ax,bz-az)||1;return {ax,az,ux:(bx-ax)/len,uz:(bz-az)/len,len,ox:n.out[0],oz:n.out[1],depth:n.depth,box:[Math.min(ax,bx,ax-n.out[0]*n.depth,bx-n.out[0]*n.depth),Math.min(az,bz,az-n.out[1]*n.depth,bz-n.out[1]*n.depth),Math.max(ax,bx,ax-n.out[0]*n.depth,bx-n.out[0]*n.depth),Math.max(az,bz,az-n.out[1]*n.depth,bz-n.out[1]*n.depth)]};});return (x,z)=>{for(const n of N){if(x<n.box[0]||x>n.box[2]||z<n.box[1]||z>n.box[3])continue;const dx=x-n.ax,dz=z-n.az,t=dx*n.ux+dz*n.uz,o=-(dx*n.ox+dz*n.oz);if(t>=0&&t<=n.len&&o>=0&&o<=n.depth)return true;}return false;};};
// Notches that are no shop's room: an entrance its place cuts open (the palace chapel's porch, copenhagen/christiansborg-fronts.js).
// They go with the rooms' notches, so that every step that cuts walks and rooms out of the outlines again cuts these too:
// collision-trim.json replaces the outlines after the boot (main.js), and the porch, notched at the boot only, was solid
// again: the walker climbed its six steps and stood held on the top one (the 58th helper, ship 258).
const placeNotches=[];
export const setPlaceNotches=list=>{placeNotches.length=0;placeNotches.push(...(list||[]));return placeNotches.length;};
export const roomNotches=shops=>[...(shops||[]).filter(s=>s.room).map(s=>{const P=along(s);return {a:P(s.room.t0),b:P(s.room.t1),out:s.out,depth:s.room.depth};}),...placeNotches];
export function shopParts(tiles,shops,{grow=2,arcades=null}={}){let n=0;const within=(b,s)=>[s.a,s.b].every(q=>q[0]>=b[0]-grow&&q[0]<=b[2]+grow&&q[1]>=b[1]-grow&&q[1]<=b[3]+grow);
 for(const t of tiles)for(const p of t.parts){const b=p.bbox;if(!b)continue;const own=(shops||[]).filter(s=>within(b,s)).map(s=>({a:s.a,b:s.b,out:s.out,top:s.top})),walks=(arcades||[]).filter(s=>within(b,s)).map(s=>({a:s.a,b:s.b,out:s.out,depth:s.depth,h:s.h,top:s.top,...(s.ends?{ends:s.ends}:{}),...(s.look?{look:s.look}:{}) /* look: a walk in the house's own brick has a plain wall set back (facade-renderer.js plainBacks) */})); /* ends: the walk's open ends (arcade-cut.js) */
  if(own.length){p.shops=own;n++;}else delete p.shops;if(walks.length)p.arcades=walks;else delete p.arcades;const rooms=(shops||[]).filter(s=>s.room).map(shopRoomCut).filter(c=>{const xs=[c.a[0],c.b[0],c.a[0]-c.out[0]*c.depth,c.b[0]-c.out[0]*c.depth],zs=[c.a[1],c.b[1],c.a[1]-c.out[1]*c.depth,c.b[1]-c.out[1]*c.depth];return Math.max(...xs)>b[0]-.2&&Math.min(...xs)<b[2]+.2&&Math.max(...zs)>b[1]-.2&&Math.min(...zs)<b[3]+.2;});if(rooms.length)p.rooms=rooms;else delete p.rooms;}
 return n;}
// A doorway that stands open in a wall of the 3D model (the Round Tower's): its cut is written onto the part by its id, after
// the shops and walks (shopParts sets a part's `arcades` afresh). cuts: [{part, cut}] (arcade-cut.js cuts it where the houses are built).
export function doorCuts(tiles,cuts){let n=0;for(const c of cuts||[])for(const t of tiles)for(const p of t.parts)if(p.id===c.part){p.arcades=[...(p.arcades||[]).filter(a=>!a.door),{...c.cut,door:true}];n++;}return n;}
// A covered walk is open to feet: the house's mapped outline gets the walk notched out of it (before the outlines become walls).
// A covered walk open at an end: the outline loses the walk and, past an open end, what stands before the opening (the
// mapped corner lies up to a metre outside the model's: left in, it was an unseen wall across the way out). -> the new
// ring (closed), or null where the walk lies on none of the ring's edges.
export const OPEN_NOTCH={beyond:2.5,front:2};
export function notchOpenRing(ring,a){if(!notchRing(ring,a))return null;
 const [ax,az]=a.a,[bx,bz]=a.b,len=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/len,uz=(bz-az)/len,[ox,oz]=a.out,P=(s,o)=>[ax+ux*s+ox*o,az+uz*s+oz*o],F=OPEN_NOTCH.front;
 const rect=(s0,s1,depth)=>[[P(s0,F),P(s1,F),P(s1,-depth),P(s0,-depth),P(s0,F)]],holes=[rect(0,len,a.depth)],ends=a.ends||[0,0];
 if(ends[0]>0)holes.push(rect(-OPEN_NOTCH.beyond,.01,ends[0]));if(ends[1]>0)holes.push(rect(len-.01,len+OPEN_NOTCH.beyond,ends[1]));
 const closed=ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1]?ring:[...ring,ring[0]],area=r=>{let n=0;for(let i=0;i+1<r.length;i++)n+=r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1];return Math.abs(n)/2;};
 let best=null;for(const poly of polygonClipping.difference([closed],...holes))if(!best||area(poly[0])>area(best))best=poly[0];
 return best?best.map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)]):null;}
export function notchArcades(buildings,arcades){let n=0;for(const a of arcades||[])for(const b of buildings){const r=b.rings?.[0],bb=b.bbox;if(!r||bb&&(a.a[0]<bb[0]-2||a.a[0]>bb[2]+2||a.a[1]<bb[1]-2||a.a[1]>bb[3]+2))continue;const cut=a.ends?.some(w=>w>0)?notchOpenRing(r,a):notchRing(r,a);if(cut){b.rings=[cut,...b.rings.slice(1)];n++;}}return n;} // every footprint with this front, not the first: a house is in the list more than once (its mapped outline, the model's own pieces), and with one of them notched the walk was still inside the other (feet stopped at the columns)
export function markStations(tiles,file,buildings){
 if(!file)return 0;const hide=new Set(file.hide),off=new Set(file.off),skip=new Set(file.skip),gone=new Set(file.gone||[]),open=new Set((file.pavilions||[]).filter(p=>p.kind==='kiosk').map(p=>p.id));let n=0; // gone: a mapped part of a station that lies under the ground (neither drawn nor solid)
 for(const t of tiles)for(const p of t.parts)if(hide.has(t.file+':'+p.start)){p.duplicate=true;p.replaced='station';n++;}
 for(const b of buildings){if(gone.has(b.id))b.station=b.gone=true;else if(skip.has(b.id)){b.station=true;if(open.has(b.id))b.gone=true;} /* a kiosk is walked into: its outline with the way in (station.js) is what is solid, not the mapped footprint ("I cannot enter this store", Daniel, 25 Dec 2026) */else if(b.kind==='model'){const m=/^model-(.+)-\d+$/.exec(b.id);if(m&&off.has(m[1]))b.station=b.gone=true;}}
 return n;
}
// The walls the city model draws on a road are solid (road-walls.json, scripts/road-walls.mjs): not those of a block the
// game does not draw. `hidden`: a place's own blocks; `off`: the station file's (stations.json: the roofs' and stairs'
// blocks, which station.js draws itself). The fourth roof's block left a wall 3.9 m long and 3.5 m high standing unseen
// at the kerb of Nørre Voldgade's cycle track, (-213.1,-440.4) to (-210.5,-443.3): "in norreport I am blocked by
// something invisible there" (Daniel, 27 Dec 2026).
export function drawnRoadWalls(walls,hidden,off){const gone=new Set(off||[]);return (walls||[]).filter(w=>!hidden?.has(w.id)&&!gone.has(w.id));}
// pieces.json: "<tile file>:<start>" of a model-only part -> of the named part it is a piece of. -> parts repainted
export function paintPieces(tiles,file){
 if(!file?.paint)return 0;const at=new Map();for(const t of tiles)for(const p of t.parts)at.set(t.file+':'+p.start,p);let n=0;
 for(const [k,o] of Object.entries(file.paint)){const p=at.get(k),q=at.get(o);if(!p||!q?.color||p.duplicate)continue;p.color=[...q.color];if(q.roofColor)p.roofColor=[...q.roofColor];n++;}
 return n;
}
// The city model's blocks have no colours of their own: each got a wall and a roof from a palette by its id (scripts/kk-buildings.py), so on Nørreport's
// south-east side a red-brick house stood white, the pale grey office house beside it tan and the ochre house next to that red brick (Daniel's
// picture of 26 Dec 2026 against the street views). house-colours.json: {houses:{<part id>:{wall:'#rrggbb', roof?:'#rrggbb', what, seen}}}: a colour
// picked by eye for the brick, render or stone that was seen, never sampled from a photograph. -> the number of parts repainted
// The street's level along a row whose floors are counted from the eaves (a seen front's storeyHeight: Nyboder): for each
// long side of the row's mapped outline, the ground at five places 1.2 m outside it. The fronts are made in a worker,
// which has no ground; with this on the part's front (facade.rowGround) a ground-floor window stands a sill's height over
// the street whatever the model makes of the wall's foot (facade-renderer.js eavesAt). -> the number of rows given one
export function rowGrounds(tiles,buildings,groundAt,{out=1.2,n=5,least=20}={}){const by=new Map((buildings||[]).map(b=>[b.id,b]));let count=0;
 for(const t of tiles||[])for(const p of t.parts){if(!(p.facade?.fromEaves>0)||p.duplicate)continue;const ring=by.get(p.id.replace(/^kk-/,''))?.rings?.[0];if(!ring||ring.length<4)continue;
  const o=ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1]?ring.slice(0,-1):ring,cx=o.reduce((s,q)=>s+q[0],0)/o.length,cz=o.reduce((s,q)=>s+q[1],0)/o.length,rows=[];
  for(let i=0;i<o.length;i++){const a=o[i],b=o[(i+1)%o.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<least)continue;let nx=(b[1]-a[1])/L,nz=-(b[0]-a[0])/L;if(((a[0]+b[0])/2-cx)*nx+((a[1]+b[1])/2-cz)*nz<0){nx=-nx;nz=-nz;}
   rows.push({a:[+a[0].toFixed(2),+a[1].toFixed(2)],b:[+b[0].toFixed(2),+b[1].toFixed(2)],y:Array.from({length:n},(_,k)=>+(groundAt(a[0]+(b[0]-a[0])*k/(n-1)+nx*out,a[1]+(b[1]-a[1])*k/(n-1)+nz*out)||0).toFixed(3))});}
  if(rows.length){p.facade={...p.facade,rowGround:rows};count++;}}
 return count;}
export const STRETCH_DEPTH=1.5; // metres either side of a stretch's line within which a wall is the front's: bays, piers, a wall the model has half a metre off the outline
export function seenColours(parts,file){const H=file?.houses;if(!H)return 0;const rgb=h=>/^#[0-9a-f]{6}$/i.test(h||'')?[1,3,5].map(i=>+(parseInt(h.slice(i,i+2),16)/255).toFixed(3)):null;let n=0;
 for(const p of parts||[]){const h=H[p.id];if(!h||p.duplicate)continue;if(h.is==='none'){p.duplicate=true;n++;continue;} /* seen: nothing stands there (the model's part is a broken scrap: a leaning slab on the pavement at the railway cutting's north corner) */if(h.is==='shelter'){const [a,b,c,d]=p.bbox;p.duplicate=true;p.shelter={x:+((a+c)/2).toFixed(2),z:+((b+d)/2).toFixed(2),yaw:+h.yaw||0};n++;continue;} /* seen: no house but a stop's glass shelter, which the city model holds as a solid block: the part is left out and a shelter stands there (main-furniture.js seenShelters; `yaw`: its open side) */const w=rgb(h.wall),r=rgb(h.roof);if(w)p.color=w;if(r)p.roofColor=r;if(Array.isArray(h.stretches)){const S=h.stretches.map(t=>({a:t.from,b:t.to,depth:t.depth??STRETCH_DEPTH,rgb:rgb(t.wall),...(t.front?{front:t.front}:{}),...(t.ground?{ground:t.ground}:{}),...(t.windows===false?{blank:true}:{}) /* seen: no window in that stretch (the palace chapel's front) */})).filter(t=>t.rgb&&t.a?.length===2&&t.b?.length===2);if(S.length)p.stretches=S;} /* a row of houses the model has as one part: each stretch of its front in the colour seen there (shell-colors.js stretchOf) */if(h.ground==='windows')p.noShops=true; /* seen: no shop on its ground floor (facade-data.js guesses one onto two houses in three) */if(h.lean===true||h.lean==='plain')p.leanWalls=true; /* seen: walls that lean back, not roofs (shell-colors.js leanWall) */if(h.lean==='plain')p.leanPlain=true; /* a leaning piece of wall in the wall's colour, no boards or windows on it */if(h.windows===false)p.blank=true;if(h.dormers===false)p.noDormers=true; /* seen: no dormers on its roof (Nyboder's rows have roof lights; building-detail.js puts a row of dormers on every old pitched roof) */if(h.insideOut===true)p.insideOut=true; /* seen: its walls are turned inward in the model (building-detail.js analyseBuilding) */ /* seen: a wall with nothing in it (a ruin's stump): facade-data.js blankFacade */if(h.built>0)p.year=h.built; /* seen: a house of that time (the register's year is a rebuilding's): its windows (facade-data.js periodWindows) */if(h.height>0){p.sourceHeight??=p.height;p.height=p.measuredHeight=h.height;} /* seen: that high over the street (facade-data.js applyFacadeHeights stretches the part) */if(h.ground==='glass')p.groundGlass=true; /* seen: a glazed ground floor, no shops with signs */if(h.balconies===false)p.noBalconies=true; /* seen: none */if(h.front&&typeof h.front==='object')p.seenFront=h.front; /* seen: its floors and windows, where the guess from its height is far off (facade-data.js estimatedFacade; a station whose spire makes it thirteen storeys) */if(h.front&&typeof h.front==='object'&&p.noFacade)p.noFacade=false; /* seen: a church with a house's floors of windows (the palace chapel): it takes the front seen, not a church's blank walls and tall slits */if(h.farStorey>0)p.farStorey=+h.farStorey; /* seen: floors this high (m): the far shell's painted window rows keep to them (shell-colors.js shellHeightAttribute) */if(h.stone===true)p.stone=true; /* seen: walls of dressed stone in courses (facade-grain.js GRAIN_STONE, until now only on churches and towers without fronts); with `front.material` render, so the wall shader lays no bricks by its colour */if(w||r||h.front||h.ground==='windows'||h.ground==='glass'||h.lean===true||h.lean==='plain'||h.balconies===false||h.windows===false||h.built>0||h.height>0)n++;}return n;}
export async function prepareParts(city,roofIndex,data,eraData,placeHidden,SKYWAY_CLEAR,json){
   if(city.id.startsWith('copenhagen')){const dup=new Set(await json(dataUrl('duplicates.json')).catch(()=>[]));const ins=new Set(await json(dataUrl('insets.json')).catch(()=>[]));const late=new Set((eraData&&(await eraData)?.anachronisms)||[]);let n=0;for(const t of roofIndex.tiles)for(const p of t.parts){const k=t.file+':'+p.start;if(dup.has(k)||late.has(p.id)){p.duplicate=true;n++;if(late.has(p.id))placeHidden.add(p.id);}else if(ins.has(k))p.inset=true;} /* anachronisms (era.json): models from today left in 1760, Knippelsbro's 1937 tower */
  {const kk=new Map();for(const t of roofIndex.tiles)for(const p of t.parts)if(p.id.startsWith('kk-osm-'))kk.set(p.id.slice(3),p.bbox);let n=0; // the OpenStreetMap box of a building the municipal model also has (kk-<same id>) stood inside it, two houses built into each other (10 m box through a 16 m model): the box goes when the model covers most of it
   if(city.era!==1760){const kind=new Map(data.buildings.map(b=>[b.id,b.kind])),lanes=new SpatialIndex(data.roads.filter(r=>/^Ajorata/.test(r.kind||'')));let n=0;for(const t of roofIndex.tiles)for(const p of t.parts){if(p.duplicate||kind.get(p.id.replace(/^kk-/,''))!=='bridge'||!(p.height>SKYWAY_CLEAR+3))continue;const [a,b,c,d]=p.bbox,st=Math.max(.5,Math.min(c-a,d-b)/6);let s=0,r=0;for(let x=a+st/2;x<c;x+=st)for(let z=b+st/2;z<d;z+=st){s++;if(lanes.at(x,z))r++;}if(s&&r/s>=.85){p.skyway=true;n++;}}if(n)console.info('Skyways over the street lifted off the carriageway',n);} /* today's skyways (Gutenberghus over Vognmagergade, the Black Diamond's two over Christians Brygge) are modelled as solid blocks from the ground up: cars drove through them (their footprints are kind bridge, no collision). 1760 removes them (below) */
   for(const t of roofIndex.tiles)for(const p of t.parts){const b=kk.get(p.id),a=p.bbox;if(!b||p.duplicate)continue;const share=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]))/Math.max(1e-6,(a[2]-a[0])*(a[3]-a[1]));if(share>=.5){p.duplicate=true;n++;}}
   if(n)console.info('OpenStreetMap boxes standing inside the model\'s own building, dropped',n);}
  // Houses whose walls were looked at (house-colours.json, by part id, each with where it was seen). Before the campus and the annex steps: what takes a
  // house's colour takes the one it was seen in.
  if(city.id==='copenhagen'){const n=seenColours(roofIndex.tiles.flatMap(t=>t.parts),await json(dataUrl('house-colours.json')).catch(()=>null));if(n)console.info('Houses in the wall colour they were seen in',n);data.seenShelters=roofIndex.tiles.flatMap(t=>t.parts).filter(p=>p.shelter).map(p=>p.shelter);}
  if(city.id==='copenhagen'){const n=seenFootprints(data.buildings,await json(dataUrl('house-colours.json')).catch(()=>null));if(n)console.info('Footprints outside the model in what they were seen to be',n);} // the same file's `footprints` (copenhagen/stand-ins.js; main.js draws them)
  // Volumes the model lacks, as parts of their own (model-parts.json, src/model-parts.js): after the seen colours, which they take from their house.
  if(city.id==='copenhagen'){const n=markAddedParts(roofIndex.tiles,await json(dataUrl('model-parts.json')).catch(()=>null));if(n)console.info('Volumes the 3D model lacks, added as parts',n);}
  if(city.id==='copenhagen'){const n=campusPalette(roofIndex.tiles.flatMap(t=>t.parts));if(n)console.info('Numbered buildings of one campus, in its main building\'s wall colour',n);} // before the annexes: a piece built onto one of them follows it
  // A piece of a named building that the model holds as a part of its own (a wing, a tower, the block over the street)
  // had colours picked by its own id: the Black Diamond's middle a cream slab against its black walls, Rigshospitalet's
  // tower in another stone than its base (pieces.json, scripts/building-pieces.mjs). Before the annexes: a lean-to follows.
  if(city.id==='copenhagen'){const st=quayMetro(await json(dataUrl('stations.json')).catch(()=>null)) /* and Gammel Strand's metro stair and lift, where the map has two outlines the game drew as houses (copenhagen/gammel-strand.js) */,n=markStations(roofIndex.tiles,st,data.buildings);data.stations=st;if(st?.roofs?.length&&data.parks){const roofs=new Set(st.roofs.map(r=>r.id));data.parks=data.parks.filter(p=>!roofs.has(p.id));} /* a station roof is mapped as a lawn (its top is planted): it is no lawn on the ground (it was drawn under the paving and showed in the stair wells; steps under the roof sounded of grass) */if(n)console.info('Station roofs, pavilions, stair heads and towers drawn as such: parts of the 3D model left out',n);}
  if(city.id==='copenhagen'){const n=markSunk(roofIndex.tiles,await json(dataUrl('model-sunk.json')).catch(()=>null));if(n)console.info('Model tiles with low pieces on a car lane sunk',n);} // model-sunk.js: before any tile is loaded
  data.fences=city.id==='copenhagen'?await json(dataUrl('fences.json')).catch(()=>null):null; // railings, hedges and gates along the edges of parks (scripts/fences.mjs; copenhagen/fences.js draws them, main.js)
  data.cuttings=city.id==='copenhagen'?(await json(dataUrl('cuttings.json')).catch(()=>null))?.cuttings||null:null; // the railway cutting by the Central Station (scripts/rail-cuttings.mjs; copenhagen/rail-cutting.js draws it, main.js)
  data.monuments=city.id==='copenhagen'?await json(dataUrl('monuments.json')).catch(()=>null):null; // the city's register of monuments (scripts/kk-monuments.py; copenhagen/monuments.js draws those that were looked at, main.js)
  data.cycleLanes=city.id==='copenhagen'?await json(dataUrl('cycle-lanes.json')).catch(()=>null):null; // the riders' lane through junction mouths, as white lines (scripts/bike-lines.py; copenhagen/cycle-lanes.js draws them, main.js)
  data.treeBeds=city.id==='copenhagen'?await json(dataUrl('tree-beds.json')).catch(()=>null):null; // beds for the trees that stand on drawn carriageway (scripts/tree-beds.mjs; copenhagen/tree-beds.js draws them where the game has drawn the tree, main.js)
  const shopFile=city.id==='copenhagen'?await json(dataUrl('shops.json')).catch(()=>null):null;data.shops=shopFile?.shops||null;data.arcades=city.id==='copenhagen'?shopFile?.arcades||null:null;if(data.shops){const n=shopParts(roofIndex.tiles,data.shops,{arcades:data.arcades});console.info('Shops in house fronts',data.shops.length,'on',n,'parts of the 3D model; covered walks and shop rooms',notchArcades(data.buildings,[...(data.arcades||[]),...roomNotches(data.shops)]));}if(city.id==='copenhagen')doorCuts(roofIndex.tiles,[towerDoorCut()]); /* the Round Tower's wall behind its open doorway (copenhagen/round-tower.js) */ // copenhagen/shops.js draws them; the house's guessed shop bays give way (facade-renderer.js)
  {const pc=city.id==='copenhagen'?porticoCut():null,open=!!pc&&openPortico(roofIndex.tiles,pc)>0;setPlaceNotches(open?[pc.cut]:[]);if(open)console.info('The palace chapel\'s temple front cut open under its entablature; outlines notched',notchArcades(data.buildings,[pc.cut]));} // after the shops' step above, which sets every part's covered walks anew (copenhagen/christiansborg-fronts.js, docs/places/christiansborg.md round 90)
  if(city.id==='copenhagen'){const cut=openGate(roofIndex.tiles),split=cut?splitGateOutline(data.buildings):0;if(cut)console.info('Tivoli\'s gatehouse: the model\'s block cut away; the mapped outline split at the arch',split);} // copenhagen/tivoli.js, docs/places/tivoli.md round 93
  if(city.id==='copenhagen'){const n=paintPieces(roofIndex.tiles,await json(dataUrl('pieces.json')).catch(()=>null));if(n)console.info('Pieces of a named building the model holds apart, in its colours',n);}
  // A small piece built onto a house (a shed, a stair tower, a lean-to) is drawn in the house's colours, not as a box of
  // another brick glued to it (annexes.json, scripts/building-annexes.py; the low boxes nothing can bump into are in duplicates.json).
  if(city.id==='copenhagen'){const ax=await json(dataUrl('annexes.json')).catch(()=>null);if(ax?.paint){const at=new Map();for(const t of roofIndex.tiles)for(const p of t.parts)at.set(t.file+':'+p.start,p);let n=0;
    const from=new Map();for(const [k,o] of Object.entries(ax.paint)){const q=at.get(o);if(q?.color)from.set(k,[q.color,q.roofColor]);} // the owners' colours first: an owner can be a small piece itself
    {const seen=(await json(dataUrl('house-colours.json')).catch(()=>null))?.houses;if(seen)for(const [k,[c,r]] of [...from]){const p=at.get(k),h=p&&seen[p.id];if(h&&(h.wall||h.roof))from.set(k,[h.wall?p.color:c,h.roof?p.roofColor:r]);}} // a piece that was looked at itself keeps what was seen of it (house-colours.json): the narrow dark house on Østergade is listed as a piece of the white hotel beside it and stood white, whatever its own entry said (round 89); so did three older entries
    for(const [k,[c,r]] of from){const p=at.get(k);if(!p||p.duplicate)continue;p.color=c;if(r)p.roofColor=r;n++;}console.info('Small pieces built onto a house, in its colours',n);}}
  // Block walls that complete a named building take its colours (recolour.json, scripts/building-duplicates.mjs).
  const rec=await json(dataUrl('recolour.json')).catch(()=>({})),byKey=new Map();for(const t of roofIndex.tiles)for(const p of t.parts)byKey.set(t.file+':'+p.start,p);
  for(const [k,[owners,flat]] of Object.entries(rec)){const p=byKey.get(k);if(!p)continue;const cs=owners.map(o=>byKey.get(o)?.color);p.recolour=new Map();for(let i=0;i<flat.length;i+=2)if(cs[flat[i+1]])p.recolour.set(flat[i],cs[flat[i+1]]);}console.info('Duplicate building copies dropped',n);} // the city model's double copies, found by comparing triangles (scripts/building-duplicates.mjs)
   if(city.era===1760){
    // The 1760 model is today's building stock filtered by age, and some newer buildings slipped through.
    // Built on what was then water, rampart or open ground: removed. Built on old town plots: they become
    // anonymous period houses (no name, no photo front, period height and colours below).
    const GONE=/^(Tietgens Ærgrelse|BLOX|Den Sorte Diamant|Vandkulturhuset Papirøen|Det Arktiske Hus|Langelinie Pavillonen|Den Grå Hal|Pyramiden|Karlsvognen|Stjerneskibet|Tinghuset|Alrunes Have|Den Grønne Genbrugshal|Mikkel Vibe Spejdergruppe|Rainmaking Loft|Masteskurene|Bohlendachhuset|Basecamp|Netto|Hal C|Bålhytte|Tolvkanten|Sølyst|Løvehuset|Multihuset|Suvannabhumi|T-Huset|Fabrikken|Nissehuset|M-huset|Torpedohallen|Restaurant Aure|Grønsagen|Børnebyen|Røde Sols Plads|Wonderland|Snedkeriet Optimisten|Rosenhuset|Fredens Ark|Marmorkirken|Turbinehallerne|Adelgade (koblingsstation|transformerstation)|Jeudan Parking.*|Nationalbanken|Bevar Christiania Boden|Kajak Foreningen Nyhed)$/i;
    const NEWER=/^(1 Hotel Copenhagen|Motel One.*|NH Collection.*|Wakeup.*|Soho House.*|Hotel Danmark|Hotel d.Angleterre|Illum|Magasin Du Nord|Danske Bank Finanscenter|Metropol-bygningen|Gutenberghus|Socialdemokratiet|Rosenborgcentret|Bycenter Rysensteen|Geocenter|Elektricitetshuset|Hovedbiblioteket|Danish Institute for Study Abroad|Knud Højgaards Hus|Kvindernes Bygning|Copenhagen Institute of Interaction Design|Finanstilsynet|House of Amber|Tjæreborg|Lagkagehuset|Restaurant Kanalen|Svenska Kyrkan|Den Engelske Kirke|Sankt Ansgars Kirke|Jerusalemskirken|Sankt Pauls Kirke|Sankt Aleksander Nevskij Kirke|Kong Haakons Kirke|Synagogen|Domhuset|Københavns Universitet|Københavns Universitetsbibliotek.*|Thorvaldsens Museum|Det Kongelige Teater|Frihedsmuseet|C\.F\. Tietgens Hus|The Rock|Fvi|Botanisk Haves Butik|Bådteatret)$/i;
    let gone=0,anon=0;for(const t of roofIndex.tiles)for(const p of t.parts){if(!p.name)continue;
     if(GONE.test(p.name)){placeHidden.add(p.id);gone++;}
     else if(NEWER.test(p.name)){p.period=p.name;p.name='';p.noFacade=false;p.texture=null;delete p.color;delete p.roofColor;delete p.facade;anon++;}}
    console.info('1760: newer buildings removed',gone,'turned into period houses',anon);
    {const kind=new Map(data.buildings.map(b=>[b.id,b.kind])),lanes=new SpatialIndex(data.roads.filter(r=>/^Ajorata/.test(r.kind||'')));let n=0;for(const t of roofIndex.tiles)for(const p of t.parts){if(p.name||placeHidden.has(p.id))continue;const [a,b,c,d]=p.bbox,st=Math.max(.5,Math.min(c-a,d-b)/6);let s=0,r=0;for(let x=a+st/2;x<c;x+=st)for(let z=b+st/2;z<d;z+=st){s++;if(lanes.at(x,z))r++;}if(/^(bridge|elevator)$/.test(kind.get(p.id.replace(/^kk-/,''))||'')||s&&r/s>=.85){placeHidden.add(p.id);n++;}}console.info('1760: skyways, lifts and boxes standing on the carriageway removed',n);}} /* today's skyways (Gutenberghus over Vognmagergade, the Black Diamond's over Christians Brygge, Knippelsbro's tower) are modelled as solid blocks from the ground up, standing in the street with no collision */
   if(city.era===1760){let n=0;for(const t of roofIndex.tiles)for(const p of t.parts){if(p.name||p.noFacade||p.duplicate||p.height<=13.5)continue;let h=0;for(const ch of p.id)h=(h*31+ch.charCodeAt(0))>>>0;
     p.sourceHeight??=p.height;p.height=p.measuredHeight=9.5+(h%9)*.5;n++;}console.info('1760: houses brought down to period height',n);} // the municipal model is today's city: 5-7 storey blocks. In 1760 houses had 2-4 storeys under steep roofs
   if(city.id.startsWith('copenhagen')){const afloat=[];for(const t of roofIndex.tiles)for(const p of t.parts){const [a,b,c,d]=p.bbox,ix=(c-a)*.25,iz=(d-b)*.25,wet=[[(a+c)/2,(b+d)/2],[a+ix,b+iz],[c-ix,b+iz],[a+ix,d-iz],[c-ix,d-iz]].filter(([x,z])=>inWaterPolygons(data.water,x,z)).length;if(wet>=4){if(city.era===1760)p.duplicate=true;else if(!p.id.startsWith('kk-')&&p.height===10){p.sourceHeight=10;p.height=p.measuredHeight=3.4;}afloat.push(p);}}console.info('Buildings standing in the water (houseboats: low, none in 1760)',afloat.length);if(import.meta.env.DEV)window.__afloat=afloat.map(p=>[p.id,p.name||'',p.height,p.bbox.map(Math.round).join(',')]);} // houseboats and ships mapped as buildings: OpenStreetMap's default 10 m made them tall boxes in the canals
   if(city.id==='copenhagen'){const [n,tall]=markUnmodelled(roofIndex.tiles.flatMap(t=>t.parts),await json(dataUrl('unmodelled.json')).catch(()=>null));if(n)console.info('Buildings outside the 3D model (Frederiksberg): block colours and pitched roofs',n,'of them given a height',tall);} // before the small-houses rule below: a street house with a small outline is not a kiosk
   if(city.id==='copenhagen'){let n=0;for(const t of roofIndex.tiles)for(const p of t.parts){const [a,b,c,d]=p.bbox;if(p.id.startsWith('kk-')||p.height!==10||p.sourceHeight!==undefined||(c-a)*(d-b)>=150)continue;p.sourceHeight=10;p.height=p.measuredHeight=3.4;n++;}console.info('Small houses at the default height brought down (kiosks, sheds, rides)',n);} /* the city model's own houses are surveyed; newer ones from OpenStreetMap without a height got 10 m, and every kiosk, shed and Tivoli carousel stood as a blank 10 m tower */
}
