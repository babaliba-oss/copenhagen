import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {expandMobility} from '../src/mobility-pack.js';
import {prepareGraph,routePoint} from '../src/mobility.js';

// Copenhagen's parked cars, bus stops and bus shelters from Københavns Kommune's map data (scripts/parked-cars.py,
// scripts/movia-stops.mjs, scripts/kk-shelters.py).
const dir=new URL('../public/cities/copenhagen/',import.meta.url),read=f=>JSON.parse(readFileSync(new URL(f,dir)));
const city=JSON.parse(gunzipSync(readFileSync(new URL('city.pack',dir)))),parked=read('parked.json');
const inside=(ring,x,z)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<ax+(z-az)*(bx-ax)/(bz-az))c=!c;}return c;};
const onStreet=(names,x,z)=>city.roads.some(r=>names.includes(r.name)&&r.bbox[0]<=x&&x<=r.bbox[2]&&r.bbox[1]<=z&&z<=r.bbox[3]&&inside(r.rings[0],x,z));
const near=(x,z,r)=>parked.cars.filter(c=>Math.hypot(c[0]-x,c[1]-z)<r).length;

test('parked cars stand where the city has kerbside parking, and nowhere on the pedestrian streets',()=>{
 assert.match(parked.source,/Københavns Kommune/);
 assert.ok(parked.cars.length>10000&&parked.cars.length<16000,String(parked.cars.length)); // 3,025 before the carriageways reached the kerbs (kk-kerbs.py)
 assert.ok(near(-1699,1113,150)>=40,'Saxogade, Vesterbro: parking both sides'); // 14 within 200 m before the register
 assert.ok(parked.cars.some(c=>onStreet(['Saxogade'],c[0],c[1])));
 const pedestrian=['Købmagergade','Østergade','Amagertorv','Vimmelskaftet','Nygade','Frederiksberggade','Strøget'];
 assert.equal(parked.cars.filter(c=>onStreet(pedestrian,c[0],c[1])).length,0);
 assert.equal(near(189,156,120),0,'none around Amagertorv'); // the nearest kerbside parking: Valkendorfsgade, Nikolaj Plads (140 m)
 assert.equal(near(176,-134,60),0,'none on Købmagergade by Kultorvet');
});

test('bus stops carry Movia\'s names, and the city\'s bus shelters stand off the road',()=>{
 const bus=read('bus-corridors.json');assert.match(bus.stopsSource,/Movia/);
 assert.ok(bus.stops.some(s=>s.name==='Christiansborg'&&s.movia));
 assert.ok(bus.stops.some(s=>s.name==='Østerport st.'));
 assert.ok(bus.stops.filter(s=>s.movia).length>450);
 const shelters=read('furniture.json').items.filter(i=>i.k==='shelter'&&i.src==='kk-afa');
 assert.ok(shelters.length>100,String(shelters.length));
 const roads=city.roads.filter(r=>!/island/.test(r.kind||''));
 for(const s of shelters)assert.ok(!roads.some(r=>r.bbox[0]<=s.x&&s.x<=r.bbox[2]&&r.bbox[1]<=s.z&&s.z<=r.bbox[3]&&inside(r.rings[0],s.x,s.z)),`shelter ${s.ref} on the road`);
});

test('no parked car stands where a car driving its lane would touch it, on the bends and junction turns too (parked-lanes.mjs)',()=>{
 const roads=prepareGraph(expandMobility(read('mobility.json')).roads),grid=new Map(),C=10,key=(x,z)=>Math.floor(x/C)+','+Math.floor(z/C);
 for(const c of parked.cars){const k=key(c[0],c[1]);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(c);}
 const box=(a,b,[aw,al],[bw,bl])=>{const axes=[a[2],b[2]].flatMap(y=>[[Math.sin(y),Math.cos(y)],[Math.cos(y),-Math.sin(y)]]),dx=b[0]-a[0],dz=b[1]-a[1],r=(c,w,l,[ux,uz])=>l*Math.abs(Math.sin(c[2])*ux+Math.cos(c[2])*uz)+w*Math.abs(Math.cos(c[2])*ux-Math.sin(c[2])*uz);return axes.every(ax=>Math.abs(dx*ax[0]+dz*ax[1])<r(a,aw,al,ax)+r(b,bw,bl,ax));};
 const hit=new Set();
 for(const e of roads.edges){if(e.crossing)continue;for(let s=0;s<=e.length;s+=.5){const p=routePoint(e,s,e.lane),m=[p.x,p.z,p.heading],gx=Math.floor(p.x/C),gz=Math.floor(p.z/C);
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const c of grid.get((gx+i)+','+(gz+j))||[])if(box(c,m,[.9,2.15],[.98,2.36]))hit.add(c);}}
 assert.equal(hit.size,0,JSON.stringify([...hit].slice(0,5))); // 8 of 13,204 before (one across the lane at -2194,-1363)
});

test('a parked car faces the way the lane beside it runs: nose forward at the right kerb, not at its own side\'s oncoming traffic (parked-lanes.mjs)',()=>{
 // A car's front is its -Z (parked-cars.js), so its yaw is a heading as routePoint gives it. The lane beside it: the nearest one along it within 9 m.
 const roads=prepareGraph(expandMobility(read('mobility.json')).roads),C=10,lanes=new Map();
 for(const e of roads.edges){if(e.crossing)continue;for(const off of new Set([e.lane,...(e.laneOffsets||[])]))for(let s=0;s<=e.length;s+=.5){const p=routePoint(e,s,off),k=Math.floor(p.x/C)+','+Math.floor(p.z/C);if(!lanes.has(k))lanes.set(k,[]);lanes.get(k).push([p.x,p.z,p.heading]);}}
 let against=0,none=0;const bad=[];
 for(const c of parked.cars){let best=null,bd=9;const gx=Math.floor(c[0]/C),gz=Math.floor(c[1]/C);
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const m of lanes.get((gx+i)+','+(gz+j))||[]){const d=Math.hypot(m[0]-c[0],m[1]-c[1]);if(d<bd&&Math.abs(Math.cos(c[2]-m[2]))>.7){bd=d;best=m;}}
  if(!best){none++;continue;}if(Math.cos(c[2]-best[2])<0){against++;if(bad.length<5)bad.push(c);}}
 assert.equal(against,0,JSON.stringify(bad)); // 10,753 of 13,065 before: parked-cars.py wrote atan2(ux,uz) of the way to face, half a turn off the game's heading
 assert.ok(none<20,String(none)); // 0
});

test('no street tree stands in a parked car: the trunk rose through its roof (parked-lanes.mjs)',()=>{
 // The trunk's middle (city.pack trees) inside the car's box (half 0.9 x 2.15 m, long axis (sin yaw, cos yaw)), the trunk's own 0.2 m added.
 const C=10,trees=new Map();for(const t of city.trees){const k=Math.floor(t.p[0]/C)+','+Math.floor(t.p[1]/C);if(!trees.has(k))trees.set(k,[]);trees.get(k).push(t.p);}
 assert.ok(city.trees.length>40000,String(city.trees.length)); // 45,743: the check has trees to check against
 const bad=[];
 for(const c of parked.cars){const [x,z,yaw]=c,ux=Math.sin(yaw),uz=Math.cos(yaw),gx=Math.floor(x/C),gz=Math.floor(z/C);
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const [px,pz] of trees.get((gx+i)+','+(gz+j))||[]){const dx=px-x,dz=pz-z;if(Math.abs(dx*ux+dz*uz)<2.35&&Math.abs(dz*ux-dx*uz)<1.1)bad.push([x,z,px,pz]);}}
 assert.equal(bad.length,0,JSON.stringify(bad.slice(0,5))); // 7 of 11,874 before: (-844,1017) on a sett lane in Vesterbro, the trunk 0.8 m from the car's middle; (1273,343), (482,-1391), (934,-893), (888,-909), (1643,1390), (2154,1601)
 assert.ok(parked.cars.length>11800,String(parked.cars.length)); // 11,867: the trees took seven cars, not a street's worth
});

// Walkers and the bus shelters (scripts/shelter-walks.mjs): footways ran through 18 of the 125 shelters' boxes (within a
// walker's reach, 1.15 m, of 29), and walkers stood against them until they were recycled.
test('no walker\'s footway runs through a bus shelter, and those taken round one keep to the pavement',async()=>{
 const {shelterCrossings,crosses}=await import('../scripts/shelter-walks.mjs'),{cutWalksAtKerbs}=await import('../src/mobility-pack.js'),{SOLIDS}=await import('../src/mapped-furniture.js');
 const m=expandMobility(read('mobility.json')),walks=cutWalksAtKerbs(m.walks,m.walkerCut).walks,items=read('furniture.json').items,shelters=items.filter(i=>i.k==='shelter');
 assert.deepEqual(shelterCrossings(walks,shelters,.3).map(h=>`${h.shelter.ref} ${h.a} -> ${h.b}`),[]); /* two shelters stand across the only paving (-38,-1022 and -2029,1530): the footway ends short of them (kerb-walks.mjs) */
 assert.ok(shelterCrossings(walks,shelters,.9).length<=30,'most pass 0.9 m clear or more'); // 28 segments at 10 shelters on narrow paving
 /* by the shelters: every walker's footway on paving, off the carriageway, out of the houses and the other solid furniture */
 const houses=city.buildings.filter(b=>!/^(roof|construction|carport|bridge)$/.test(b.kind||'')),roads=city.roads.filter(r=>!/island|Koroke/.test(r.kind||'')),solid=items.filter(i=>/^(shelter|toilet|hotdog-stand)$/.test(i.k)); /* what a walker cannot walk through (mapped-furniture.js: the rest is knocked over) */
 const inAny=(list,x,z)=>list.some(r=>r.bbox[0]<=x&&x<=r.bbox[2]&&r.bbox[1]<=z&&z<=r.bbox[3]&&inside(r.rings[0],x,z)&&!r.rings.slice(1).some(h=>inside(h,x,z)));
 const bad=[];let seen=0;
 for(const e of walks.edges){if(e.crossing)continue;for(let i=1;i<e.points.length;i++){const a=e.points[i-1],b=e.points[i],by=shelters.filter(s=>crosses(s,a,b,4));if(!by.length)continue;
  const near=l=>l.filter(r=>by.some(s=>r.bbox[0]<=s.x+12&&s.x-12<=r.bbox[2]&&r.bbox[1]<=s.z+12&&s.z-12<=r.bbox[3])),H=near(houses),R=near(roads),P=near(city.pavement),n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.25));
  for(let k=0;k<=n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n;if(!by.some(s=>Math.hypot(x-s.x,z-s.z)<6))continue;seen++;
   const what=inAny(H,x,z)?'house':inAny(R,x,z)?'carriageway':!inAny(P,x,z)?'no paving':solid.some(it=>{const [w,d]=SOLIDS[it.k],c=Math.cos(it.yaw||0),n=Math.sin(it.yaw||0);return Math.abs((x-it.x)*c-(z-it.z)*n)<w/2&&Math.abs((x-it.x)*n+(z-it.z)*c)<d/2;})?'furniture':'';
   if(what)bad.push(`${what} at ${x.toFixed(1)},${z.toFixed(1)}`);}}}
 assert.ok(seen>1500,String(seen));assert.deepEqual(bad.slice(0,5),[]);
});

test('a footway through a shelter is taken round it, behind where there is room, its ends and its way back kept',async()=>{
 const {moveWalksOffShelters,shelterCrossings}=await import('../scripts/shelter-walks.mjs');
 const make=()=>{const n=[[-20,0],[20,0]];return {nodes:n.map(p=>[...p]),edges:[{from:0,to:1,points:[[-20,0],[20,0]],length:40,crossing:false},{from:1,to:0,points:[[20,0],[-20,0]],length:40,crossing:false}]};};
 const s={k:'shelter',x:0,z:.2,yaw:0,ref:['t']}; /* open side to +z: the road is that way */
 let w=make(),r=moveWalksOffShelters(w,[s],()=>true);
 assert.equal(r.moved,1);assert.equal(r.left.length,0);assert.equal(shelterCrossings(w,[s],1.15).length,0);
 const [e,back]=w.edges;assert.deepEqual(e.points[0],[-20,0]);assert.deepEqual(e.points.at(-1),[20,0]);assert.deepEqual(back.points,[...e.points].reverse());
 assert.ok(e.points.length>2&&e.points.slice(1,-1).every(p=>p[1]<=0),'behind the shelter');assert.ok(e.length>40&&e.length<43&&back.length===e.length,String(e.length));
 assert.equal(moveWalksOffShelters(w,[s],()=>true).moved,0,'a second run changes nothing');
 /* paving only 1 m deep behind it: round it closer; none at all: left as it is and said so */
 w=make();r=moveWalksOffShelters(w,[s],(x,z)=>z>-1.6&&z<.01);assert.equal(r.moved,1);assert.ok(r.left[0].clear<1.15&&r.left[0].clear>=.3);assert.equal(shelterCrossings(w,[s],.3).length,0);
 w=make();r=moveWalksOffShelters(w,[s],(x,z,c,own,bare)=>!!bare);assert.equal(r.moved,0);assert.equal(r.left.length,1);assert.deepEqual(w.edges[0].points,[[-20,0],[20,0]]);
});

test('buses rest in the layover\'s bays south-west of Nørreport station, between the islands, noses to the street',async()=>{
 // Daniel, 25 Dec 2026, of Nørre Voldgade there: "in reality there's a bus stop there, I mean make a few busses that are resting".
 // Where they stand is read off GeoDanmark's orthophoto (spring 2026): in the saw-tooth bays between the city's mapped islands.
 const {expandCity}=await import('../src/city-pack.js');const {SpatialIndex}=await import('../src/geo.js');const {busFitsRoad,BusSimulation,BUS_DIMENSIONS}=await import('../src/bus-simulation.js');
 const bus=read('bus-corridors.json'),bays=bus.stationBays;assert.equal(bays.length,4);const full=expandCity(structuredClone(city)),isle=r=>r.kind==='traffic_island'||/Koroke/.test(r.kind||'');
 const w={roads:new SpatialIndex(full.roads.filter(r=>!isle(r))),buildings:new SpatialIndex(full.buildings),trafficForbidden:new SpatialIndex(full.roads.filter(isle))};
 for(const b of bays){assert.equal(b.kind,'city');assert.equal(b.destination,'IKKE I DRIFT','not in service');assert.match(b.stopId,/^norreport-hvil-\d$/);assert.ok(b.radius>=3000,'there whatever street the game is started in');
  assert.ok(Math.hypot(b.x+371,b.z+241)<16,'in the layover');assert.ok(busFitsRoad(b,w),'bay '+b.platform+' stands on the road, on no island');
  const fx=-Math.sin(b.heading),fz=-Math.cos(b.heading);assert.ok(fx*-.8+fz*-.6>.93,'its nose to the north-west, the way the bays are left');}
 for(const a of bays)for(const b of bays)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>BUS_DIMENSIONS.city.width+2.5,'a finger island between two buses');
 // from Nyhavn too: all four are standing when the game begins
 const sim=new BusSimulation(bus,w);sim.reset({x:900,z:40,heading:0,speed:0});const resting=sim.buses.filter(b=>b.parked);assert.equal(resting.length,4);assert.ok(resting.every(b=>b.speed===0&&b.path.destination==='IKKE I DRIFT'));
});
