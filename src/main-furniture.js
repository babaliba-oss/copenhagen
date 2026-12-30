// Split out of main.js: Copenhagen's mapped street furniture tidied before it is built
// (items in traffic lanes or on the water, benches along the kerb, duplicate signs, signal heads and poles).
import {marketPlan,inMarket} from './copenhagen/market-halls.js';
import {pladsFurniture,PLADS} from './copenhagen/israels-plads.js';
import {monumentFurniture} from './copenhagen/monuments.js';
import {kultorvetFurniture} from './copenhagen/kultorvet.js';import {cuttingFurniture} from './copenhagen/rail-cutting.js';import {hallFurniture} from './copenhagen/city-hall.js';import {raadhusFurniture} from './copenhagen/raadhuspladsen.js';import {hojbroFurniture} from './copenhagen/hojbro-plads.js';import {strandFurniture} from './copenhagen/gammel-strand.js';import {gammeltorvFurniture} from './copenhagen/gammeltorv.js';
import {forecourtFurniture} from './copenhagen/banegaardspladsen.js';
import {porchFurniture} from './copenhagen/christiansborg-fronts.js';
import {clearOfFences} from './copenhagen/fences.js';
import {SpatialIndex,inWaterPolygons,trunksNear} from './geo.js';
import {datedNow,placeBenches,placeBoxes,dropDoubledRacks,outOfTrunks,bringAshore,dropClashing,LOOSE,GROUND_LIFT} from './mapped-furniture.js';
export const seenShelters=data=>(data?.seenShelters||[]).map(s=>({k:'shelter',x:s.x,z:s.z,yaw:s.yaw,src:'seen'}));
export function tidyFurniture(mapped,city,data,sea){
   if(mapped?.items?.length&&city.id.startsWith('copenhagen')){ /* furniture placed from photos can land on the carriageway: drop what stands in a traffic lane, off the pavement */
    const lanes=new SpatialIndex(data.roads.filter(r=>/^Ajorata/.test(r.kind))),islands=new SpatialIndex(data.roads.filter(r=>/Koroke/.test(r.kind)||r.kind==='traffic_island'&&/^kk-helle-/.test(r.id||''))) /* and the drawn traffic islands (scripts/kk-islands.py): their lights, signs and bollards stand on paving now */,walk=new SpatialIndex(data.pavement);const before=mapped.items.length;
    // The carriageway is drawn over any footway mapped across it (crossings, squares), so a foot on it stands in the road
    // even where a footway polygon overlaps (a wire pole and a lamp stood mid-junction on Kongens Nytorv). Within 0.6 m
    // of a lane only counts off the pavement (a post at the kerb); traffic islands keep their lights and signs.
    const onRoad=(x,z)=>lanes.at(x,z)&&!islands.at(x,z);
    const inLane=(x,z)=>onRoad(x,z)||[[.6,0],[-.6,0],[0,.6],[0,-.6]].some(([a,b])=>lanes.at(x+a,z+b))&&!walk.at(x,z)&&!islands.at(x,z);mapped.poleAllowed=(x,z)=>!inLane(x,z);
    for(const it of mapped.items)if(it.st){it.x=it.st[0];it.z=it.st[1];} /* st: where a litter bin stands instead of its photographed spot, off the cycle track, the asphalt and the kerb stones (scripts/bin-spot.mjs; "bin in the middle of the bike path", Daniel, 26 Dec 2026) */
    {const now=Date.now();mapped.items=mapped.items.filter(it=>datedNow(it,now));} // dated items (the city's current roadworks, scripts/kk-roadworks.py): only while they run
    mapped.items=mapped.items.filter(it=>it.k==='wire-lamp'||it.src==='kk-roadworks'||!onRoad(it.x,it.z)&&!it.rd /* rd: a metre and more inside the drawn carriageway, where no carriageway polygon lies (scripts/furniture-ground.mjs) */); /* roadworks barriers stand in the parking lane at the kerb, never in a traffic lane *//* wire lamps hang 7 m over the carriageway, where the register places them: dropped with the rest, 8,400 of 10,200 went and the few over the pavements hung from one wire */console.info(`Street furniture: ${before-mapped.items.length} items in traffic lanes dropped`);
    {const houses=new SpatialIndex(data.buildings),wheels=new SpatialIndex(data.roads.filter(r=>!/Koroke/.test(r.kind))),trunk=trunksNear(data.trees),r=placeBenches(mapped.items,{houses,wheels,walk,trunk});mapped.items=r.items; // benches along the kerb, facing the street; one bench per spot, none in a tree (mapped-furniture.js)
     console.info(`Street furniture: benches set along the kerb ${r.turned} (moved off the carriageway ${r.moved}, dropped ${r.dropped}), park benches turned to their footway ${r.parked}, doubles dropped ${r.doubled}, moved out of a tree ${r.treed}`);
     const b=placeBoxes(mapped.items,{houses,wheels,trunk});mapped.items=b.items;console.info(`Street furniture: cabinets set against a wall ${b.walled}, along the kerb ${b.kerbed}, dropped ${b.dropped}`); // the photo-placed cabinets stand against something (mapped-furniture.js)
     const d=dropDoubledRacks(mapped.items);mapped.items=d.items;const o=outOfTrunks(mapped.items,{trunk,houses,wheels});mapped.items=o.items;console.info(`Street furniture: racks on one spot dropped ${d.dropped}; out of a tree's trunk ${o.moved}, dropped ${o.dropped}`);}
    {const b=mapped.items.length;mapped.items=mapped.items.filter(it=>!([[0,0],[2.5,0],[-2.5,0],[0,2.5],[0,-2.5]].every(([a,b])=>inWaterPolygons(data.water,it.x+a,it.z+b))&&!lanes.at(it.x,it.z)&&!walk.at(it.x,it.z))); /* well out on the water, not the quay-edge lamps and bollards */console.info(`Street furniture: ${b-mapped.items.length} items standing in the water dropped`);} // signs and poles mapped on the water (bridge ends, survey drift)
    {const decks=new SpatialIndex((sea?.group?.userData?.bridges||[]).filter(d=>d.rings?.[0]?.length>2)),houses=new SpatialIndex(data.buildings||[]),r=bringAshore(mapped.items,{wet:(x,z)=>inWaterPolygons(data.water,x,z),deck:(x,z)=>!!decks.at(x,z),blocked:(x,z)=>!!houses.at(x,z)||onRoad(x,z)});mapped.items=r.items;console.info(`Street furniture: ${r.moved} items on the quay edge moved ashore, ${r.dropped} dropped`);} /* the rest of the quay-edge items: no paving is drawn over the mapped water, they hung over the canal (benches on Christianshavn's quays) */
    // Sign clutter: photo detections give blank blue 'generic plates' (no readable type) and the same sign seen
    // from several photos. Keep posts with a real face, one per face within 5 m, and at most 3 posts in 8 m.
    {const grid=new Map(),key=(x,z)=>Math.floor(x/8)+','+Math.floor(z/8),near=(x,z)=>{const out=[],gx=Math.floor(x/8),gz=Math.floor(z/8);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const q of grid.get((gx+i)+','+(gz+j))||[])if(Math.hypot(q.x-x,q.z-z)<8)out.push(q);return out;};let dropped=0;
     mapped.items=mapped.items.filter(it=>{if(it.k!=='sign'||it.src==='kk-skilte')return true; /* the city's sign register (scripts/kk-signs.py): real posts, one record each */const keep=(it.faces||[]).map((f,i)=>f!=='generic-plate'?i:-1).filter(i=>i>=0),faces=keep.map(i=>it.faces[i]);if(!faces.length){dropped++;return false;}if(Array.isArray(it.yaws)&&it.yaws.length===it.faces.length)it.yaws=keep.map(i=>it.yaws[i]);
      const ns=near(it.x,it.z);if(ns.length>=3||ns.some(q=>Math.hypot(q.x-it.x,q.z-it.z)<5&&q.faces.some(f=>faces.includes(f)))){dropped++;return false;}
      it.faces=faces;const k=key(it.x,it.z);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(it);return true;});
     console.info(`Street furniture: ${dropped} duplicate or blank signs dropped`);}
    // Copenhagen's signal posts are set by rule (scripts/signal-posts.mjs, signal-posts.json; street-life.js builds them: one post for each way into a
    // signalled junction, a head for cars and a small one for bicycles on it). The heads found in street photographs stood two to four to a spot (one
    // real post seen in several photos, a walk signal beside it) and belonged to no lane: Daniel, 25 Dec 2026, "they are too many and dont make sense.
    // we should have one for bikes one for cars". They are left out where the rule's file is there.
    if(data.signalPosts?.length){const n=mapped.items.length;mapped.items=mapped.items.filter(it=>it.k!=='traffic-light'&&it.k!=='crossing-light');console.info(`Street furniture: ${n-mapped.items.length} signal heads from photographs left out (the posts are set by rule)`);}
    // Signal heads: one head seen from several photos lands as several posts a few metres apart. Keep one per
    // kind and facing (35 degrees) within 5 m.
    {const kept=new Map(),cell=(x,z)=>Math.floor(x/5)+','+Math.floor(z/5);let dropped=0;
     mapped.items=mapped.items.filter(it=>{if(it.k!=='traffic-light'&&it.k!=='crossing-light')return true;const gx=Math.floor(it.x/5),gz=Math.floor(it.z/5);
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const q of kept.get((gx+i)+','+(gz+j))||[])if(q.k===it.k&&Math.hypot(q.x-it.x,q.z-it.z)<5&&Math.abs(Math.atan2(Math.sin((q.yaw||0)-(it.yaw||0)),Math.cos((q.yaw||0)-(it.yaw||0))))<.6){dropped++;return false;}
      {let n=0;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const q of kept.get((gx+i)+','+(gz+j))||[])if(q.k===it.k&&Math.hypot(q.x-it.x,q.z-it.z)<6)n++;if(n>=3){dropped++;return false;}} // a traffic island holds a few heads, not a forest
      const key=cell(it.x,it.z);if(!kept.has(key))kept.set(key,[]);kept.get(key).push(it);return true;});
     console.info(`Street furniture: ${dropped} duplicate signal heads dropped`);}
    // A part of the city model that was seen to be a stop's shelter (house-colours.json `is: "shelter"`; main-parts.js seenColours): one stands there
    for(const s of seenShelters(data))mapped.items.push(s);
    // Photo 'poles': in Copenhagen mostly the post of a lamp or sign already mapped, never a timber utility pole.
    // Drop those within 2.5 m of another post or 6 m of a kept pole; the rest stand as plain galvanised posts.
    {const POSTED=/^(lamp|sign|traffic-light|crossing-light|mast-lamp|park-lamp|parking-meter)$/,grid=new Map(),cell=(x,z)=>Math.floor(x/6)+','+Math.floor(z/6);
     for(const it of mapped.items)if(POSTED.test(it.k)){const k=cell(it.x,it.z);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(it);}
     const close=(x,z,r,test)=>{const gx=Math.floor(x/6),gz=Math.floor(z/6);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const q of grid.get((gx+i)+','+(gz+j))||[])if(test(q)&&Math.hypot(q.x-x,q.z-z)<r)return true;return false;};
     let dropped=0;mapped.items=mapped.items.filter(it=>{if(it.k!=='pole')return true;if(close(it.x,it.z,2.5,q=>q.k!=='steel-pole')||close(it.x,it.z,6,q=>q.k==='steel-pole')){dropped++;return false;}it.k='steel-pole';const k=cell(it.x,it.z);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(it);return true;});
     console.info(`Street furniture: ${dropped} duplicate poles dropped`);}
    {const c=dropClashing(mapped.items,.35,face=>mapped.faces?.find(f=>f.face===face)?.code);mapped.items=c.items;console.info(`Street furniture: ${c.dropped} pieces standing in another dropped, ${c.shared} signal heads set on the post beside them, ${c.merged} sign posts' plates on the post beside them`,c.kinds);} // a bin on a sign's post, a bench through a rack, a bollard listed twice (mapped-furniture.js)
    // Torvehallerne's open market: a mapped bench, bin or rack where the stalls stand is left out (copenhagen/market-halls.js)
    if(city.id==='copenhagen'&&data?.buildings){const plan=marketPlan(data.buildings);if(plan.stalls.length){const n=mapped.items.length;mapped.items=mapped.items.filter(it=>!/^(bench|bin|bike-rack)$/.test(it.k)||!inMarket(plan,it.x,it.z));if(n!==mapped.items.length)console.info('Street furniture:',n-mapped.items.length,'pieces where the market stalls stand left out');}}
    // Israels Plads (copenhagen/israels-plads.js): a mapped bench by a tree's round bench or on the ball court's ring is left out, a loose
    // piece on one of the square's two folds stands on the fold
    if(city.id==='copenhagen'){const p=pladsFurniture(mapped.items,{loose:LOOSE,bowl:data?.parks?.find(q=>q.id===PLADS.bowl)?.rings?.[0],creek:data?.pladsCreek?.rings?.[0]});mapped.items=p.items;if(p.dropped||p.lifted)console.info('Street furniture:',p.dropped,'benches by Israels Plads\' round benches and on its court left out,',p.lifted,'loose pieces set on its folds');}
    if(city.id==='copenhagen'&&data?.monuments?.items){const p=monumentFurniture(mapped.items,data.monuments.items);mapped.items=p.items;if(p.dropped)console.info('Street furniture:',p.dropped,'pieces standing in a monument\'s foot left out');}
    if(city.id==='copenhagen'&&data?.cuttings?.length){const n=cuttingFurniture(mapped.items,data.cuttings);if(n)console.info('Street furniture:',n,'pieces down in a railway cutting left out');} // docs/places/hovedbanegaarden.md
    if(city.id==='copenhagen'){const n=kultorvetFurniture(mapped.items);if(n)console.info('Street furniture:',n,'pieces in Kultorvet\'s fountain or stall, or the pole where its mast stands, left out');} // docs/places/kultorvet.md
    if(city.id==='copenhagen'){const a=hallFurniture(mapped.items),b=raadhusFurniture(mapped.items);if(a||b)console.info('Street furniture:',a,'pieces on the City Hall\'s terrace (its two masts are the lamp columns built there) and',b,'in the Dragon Fountain\'s pool left out');const c=hojbroFurniture(mapped.items)+strandFurniture(mapped.items),e=gammeltorvFurniture(mapped.items);if(e)console.info('Street furniture:',e,'pieces under Gammeltorv\'s fountain left out');if(c)console.info('Street furniture:',c,'pieces at Absalon\'s foot, in the Stork Fountain\'s basin, and the cabin of Amagertorv\'s toilets (they lie under the ground), in Gammel Strand\'s metro stair, lift and steps left out');} // docs/places/raadhuspladsen.md, docs/places/hojbro-plads.md
    if(city.id==='copenhagen'){const n=porchFurniture(mapped.items);if(n)console.info('Street furniture:',n,'pieces on the palace chapel\'s steps left out');} // docs/places/christiansborg.md round 90
    if(city.id==='copenhagen'){const n=forecourtFurniture(mapped.items);if(n)console.info('Street furniture:',n,'bicycle racks in rows on the Central Station\'s forecourt (along the balustrade and the wings)');} // docs/places/hovedbanegaarden.md round 86
    // A park's railing and its gateways (fences.json): a mapped bench, bin or rack standing in the bars is set clear of them on the street's
    // side, one in a gateway's way is left out (copenhagen/fences.js clearOfFences)
    if(city.id==='copenhagen'&&data?.fences?.rows?.length){const c=clearOfFences(mapped.items,data.fences);mapped.items=c.items;if(c.moved||c.dropped)console.info('Street furniture:',c.moved,'pieces set clear of a park\'s railing,',c.dropped,'in a gateway\'s way left out');}
    // Loose furniture stands on what is drawn, not on the height field under it. Paving is drawn 4.5 cm over the field, asphalt 7, the pad
    // under a roof 8.5 (mapped-furniture.js GROUND_LIFT), and every rack, bin and bench stood that deep in it, a bicycle's tyres 7 to 11 cm
    // ("bikes still sync in the ground", Daniel, 26 and 27 Dec 2026: the first fix reached the station's beds only, his picture was at
    // Torvehallerne). Read from the ground tiles under all 9,962 racks: 7,037 on paving, 784 on asphalt, 688 on a roof's pad, 196 on setts,
    // 933 on bare ground (those keep their own rule, main.js `bare`). A piece that has its height already (a bed's, a place's) keeps it.
    // The pack's own paving polygons cover a third of the drawn paving only, so a rack that is on none of the three is taken to be on
    // paving, as 7 in 10 are; other pieces are lifted only where the pack knows the ground. Checked against the tiles for the game's
    // 8,937 racks: 6,662 within 1 cm of the drawn ground, 835 within 2, 139 up to 4 cm deep (setts, asphalt the pack does not know).
    {const pads=new SpatialIndex(data.buildings||[]);let n=0;for(const it of mapped.items){if(it.drop!=null||it.bare||!LOOSE.includes(it.k))continue;const up=it.rd||onRoad(it.x,it.z)?GROUND_LIFT.road:walk.at(it.x,it.z)?GROUND_LIFT.paving:pads.at(it.x,it.z)?GROUND_LIFT.pad:it.k==='bike-rack'?GROUND_LIFT.paving:0;if(up){it.drop=up;n++;}}console.info(`Street furniture: ${n} loose pieces lifted onto the drawn ground`);}}
}
