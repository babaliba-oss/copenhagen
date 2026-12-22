#!/usr/bin/env node
// The walker simulation's cut of a city's walk graph to the pavement (src/mobility-pack.js kerbPieces, applied in the game
// by cutWalksAtKerbs; the player's on-foot GPS keeps the full graph): today's walkers keep to the pavement
// polygons and step on the carriageway only on a crossing, but the OSM walk graph also carries every street's centreline
// and the last metres of each footway out to it. Walkers walked up to the kerb there and turned back. Ground as the game
// reads it (Mobility.walkable): a drawn house is left to dropWalksThroughBuildings, a carriageway (traffic islands aside)
// is not walkable, a pavement polygon is. Run after the city's mobility.json is built. Not for 1760 (walkers use the street).
// A footway that runs along a cyclists' riding line (mobility.json bikeLine, scripts/bike-lines.py: run that first) is cut
// there too: OpenStreetMap's cycle tracks are footways in the walk graph, and since the riders keep to the drawn track
// (21 Dec 2026) walkers and riders shared 30 km of line. A footway across a track is kept (the way to a crossing).
// Also writes walkWide: the footways down the middle of a square or a pedestrian street, with the room on their right
// (decimetres, up to 7 m): drawn paving at least 3 m to both sides all the way along, no house, carriageway or cycle track
// in it. The pavement polygons are a strip a few metres wide along each footway, so the walkers crossed a square in single
// file down its middle (Amalienborg Slotsplads). The game spreads them over that room (mobility.js walkSpread).
// Writes it into public/cities/<city>/mobility.json as walkerCut (the graph itself is left as it is).   node scripts/kerb-walks.mjs copenhagen
import fs from 'node:fs';import zlib from 'node:zlib';
import {prepareGraph,routePoint,attachTraffic} from '../src/mobility.js';import {lineOffset} from '../src/copenhagen/city-cyclists.js';
import {drawnGround} from './drawn-ground.mjs';
import {expandCity} from '../src/city-pack.js';import {SpatialIndex} from '../src/geo.js';import {expandMobility,kerbPieces,cutWalksAtKerbs} from '../src/mobility-pack.js';import {crosses} from './shelter-walks.mjs';
const city=process.argv[2]||'copenhagen',dir=`public/cities/${city}`;
let pack=fs.readFileSync(`${dir}/city.pack`);if(pack[0]===31&&pack[1]===139)pack=zlib.gunzipSync(pack);
const data=expandCity(JSON.parse(pack.toString()));
const houses=new SpatialIndex(data.buildings.filter(b=>!/^(roof|construction|carport|bridge)$/.test(b.kind||''))),roads=new SpatialIndex(data.roads.filter(r=>!/Koroke/.test(r.kind||''))),pavement=new SpatialIndex(data.pavement);
const m=expandMobility(JSON.parse(fs.readFileSync(`${dir}/mobility.json`,'utf8')));
// A footway still running through a bus shelter (scripts/shelter-walks.mjs --fix found no ground to take it round) ends 0.6 m short of it.
const shelters=fs.existsSync(`${dir}/furniture.json`)?JSON.parse(fs.readFileSync(`${dir}/furniture.json`,'utf8')).items.filter(i=>i.k==='shelter'):[],inShelter=(x,z)=>shelters.some(s=>Math.abs(x-s.x)<3&&Math.abs(z-s.z)<3&&crosses(s,[x,z],[x+1e-4,z+1e-4],.3));
// The riders' lines, a point a metre with the way the street runs there, in 2 m cells.
const RIDE=.9,ALONG=.7,rides=new Map();let rideKm=0;
if(Array.isArray(m.bikeLine)){const g=prepareGraph(structuredClone(m.roads));attachTraffic(g.edges,m);
 for(const e of g.edges){if(e.bikeLine==null)continue;rideKm+=e.length/1000;for(let s=0;s<=e.length;s+=1){const p=routePoint(e,s,lineOffset(e.bikeLine,e,s)),k=Math.floor(p.x/2)+','+Math.floor(p.z/2);if(!rides.has(k))rides.set(k,[]);rides.get(k).push(p.x,p.z,-Math.sin(p.heading),-Math.cos(p.heading));}}}
const alongRide=(x,z,ux,uz)=>{if(!rides.size||ux===undefined)return false;const gx=Math.floor(x/2),gz=Math.floor(z/2);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const a=rides.get((gx+i)+','+(gz+j));if(!a)continue;for(let k=0;k<a.length;k+=4)if((a[k]-x)**2+(a[k+1]-z)**2<RIDE*RIDE&&Math.abs(a[k+2]*ux+a[k+3]*uz)>ALONG)return true;}return false;};
m.walkerCut=kerbPieces(m.walks,(x,z,ux,uz)=>!!houses.at(x,z)||!roads.at(x,z)&&!!pavement.at(x,z)&&!inShelter(x,z)&&!alongRide(x,z,ux,uz));
// Wide walks, off the drawn ground.
{const WIDE=7,WIDE_MIN=3,ground=drawnGround(dir),free=(x,z)=>ground(x,z)==='paving'&&!houses.at(x,z)&&!roads.at(x,z)&&!inShelter(x,z),wide={n:m.walks.edges.length,e:[],r:[]};let km=0;
 m.walks.edges.forEach((e,i)=>{if(e.crossing)return;const P=e.points,c=[0];for(let k=1;k<P.length;k++)c.push(c[k-1]+Math.hypot(P[k][0]-P[k-1][0],P[k][1]-P[k-1][1]));const L=c.at(-1);if(L<12)return;
  let right=WIDE,left=WIDE;for(let k=1,n=Math.max(3,Math.round(L/4));k<n&&right>=WIDE_MIN&&left>=WIDE_MIN;k++){const s=L*k/n;let j=1;while(j<P.length-1&&c[j]<s)j++;const l=c[j]-c[j-1]||1,t=(s-c[j-1])/l,dx=(P[j][0]-P[j-1][0])/l,dz=(P[j][1]-P[j-1][1])/l,x=P[j-1][0]+(P[j][0]-P[j-1][0])*t,z=P[j-1][1]+(P[j][1]-P[j-1][1])*t;
   if(!free(x,z)){right=0;break;}let r=0,q=0;while(r<right&&free(x-dz*(r+.5),z+dx*(r+.5)))r+=.5;while(q<left&&free(x+dz*(q+.5),z-dx*(q+.5)))q+=.5;right=r;left=q;} /* right of the way it runs: (-dz, dx), as routePoint */
  if(right>=WIDE_MIN&&left>=WIDE_MIN){wide.e.push(i);wide.r.push(Math.round(right*10));km+=L/1000;}});
 m.walkWide=wide;console.log(`${city}: wide walks (squares, pedestrian streets): ${wide.e.length} footway edges, ${km.toFixed(1)} km each way counted`);}
fs.writeFileSync(`${dir}/mobility.json`,JSON.stringify(m));
const r=cutWalksAtKerbs(m.walks,m.walkerCut);
console.log(`${city}: riding lines on ${rideKm.toFixed(0)} km of street kept clear of footways`);
console.log(`${city}: walkers' graph: ${r.cut} footways cut at a kerb, ${r.dropped} on the carriageway dropped, ${r.pruned} spurs pruned; footway ${r.km[0]} km -> ${r.km[1]} km; ${m.walks.edges.length} -> ${r.walks.edges.length} edges`);
