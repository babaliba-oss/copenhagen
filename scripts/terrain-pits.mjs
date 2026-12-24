#!/usr/bin/env node
// Small pits in the ground filled level (today's Copenhagen). The elevation model measures the ramps down to underground
// car parks, light wells and sunken yards, and the height field (terrain.pack, 3 m cells) keeps them as bowls: the game
// has no basement at the bottom, so a road ran 1.4 m down into a hole and up again (the hairpin on Applebys Plads,
// Daniel's "bumpy road", 2026-12-23). city-terrain.mjs clears the mapped carriageways of dips; service roads, yards and
// squares it leaves as measured.
//
// A pit is a closed hollow: ground that would hold water before it ran off to the sea, a mapped water body or the edge
// of the map (priority flood from those, 4 neighbours). A pit up to AREA m2 and from DEEP to DEEPEST m deep is filled
// to the level it would spill at. Larger ones are places (the railway cutting, the moats' dry ends, parks in a hollow)
// and stay; shallower ones are not felt; deeper ones are looked at by hand first. Two more kinds stay as measured: a
// pit with more than half its samples under mapped houses (nobody drives there, and the houses' surveyed feet stand at
// its floor), and a hollow in a park with no road in it (landscape). Ground under mapped water is not touched. Running
// it again changes nothing. Looked at on 2026-12-24 (relief sheets of the 48 deepest on traffic routes and between 600
// and 1,500 m2): dead-end spurs dipping to a house, sunken yards, courtyards; no street underpass among them.
//
//   node scripts/terrain-pits.mjs copenhagen [--write] [--list=<file.json>]     (after city:terrain; then road-walls.mjs)
// --list writes every hollow found ({x, z, area, deep, spill, filled}) for a look before writing.
import fs from 'node:fs';import zlib from 'node:zlib';
import {decodeTerrain,encodeTerrain} from '../src/terrain.js';
import {expandCity} from '../src/city-pack.js';
import {SpatialIndex} from '../src/geo.js';
const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write'),LIST=process.argv.find(a=>a.startsWith('--list='))?.slice(7);
export const AREA=1000,DEEP=.25,DEEPEST=3,HOUSES=.5;
const file=`public/cities/${city}/terrain.pack`;let raw=fs.readFileSync(file);const zipped=raw[0]===0x1f&&raw[1]===0x8b;if(zipped)raw=zlib.gunzipSync(raw);
const t=decodeTerrain(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)),n=t.size,g=t.ground,N=n*n;
const wet=i=>(t.water&&!Number.isNaN(t.water[i]))||(t.lake&&!Number.isNaN(t.lake[i]));

// priority flood: `level` is the lowest height water standing on a cell can drain away over
const level=new Float32Array(N).fill(Infinity),done=new Uint8Array(N),heap=new Int32Array(N+1);let size=0;
const push=i=>{let k=++size;heap[k]=i;while(k>1){const p=k>>1;if(level[heap[p]]<=level[heap[k]])break;const s=heap[p];heap[p]=heap[k];heap[k]=s;k=p;}};
const pop=()=>{const top=heap[1],last=heap[size--];let k=1;if(size){heap[1]=last;for(;;){let c=k*2;if(c>size)break;if(c<size&&level[heap[c+1]]<level[heap[c]])c++;if(level[heap[k]]<=level[heap[c]])break;const s=heap[k];heap[k]=heap[c];heap[c]=s;k=c;}}return top;};
for(let r=0;r<n;r++)for(let c=0;c<n;c++){const i=r*n+c;if(r===0||c===0||r===n-1||c===n-1||wet(i)){level[i]=g[i];done[i]=1;push(i);}}
while(size){const i=pop(),r=(i/n)|0,c=i-r*n;for(const j of [r>0?i-n:-1,r<n-1?i+n:-1,c>0?i-1:-1,c<n-1?i+1:-1]){if(j<0||done[j])continue;done[j]=1;level[j]=Math.max(g[j],level[i]);push(j);}}

// the pits: joined cells standing more than 5 cm under their spill level
const label=new Int32Array(N).fill(-1),pits=[],stack=[];
for(let s=0;s<N;s++){if(label[s]>=0||!(level[s]-g[s]>.05))continue;const id=pits.length,cells=[];let deep=0,sx=0,sz=0;label[s]=id;stack.push(s);
 while(stack.length){const i=stack.pop(),r=(i/n)|0,c=i-r*n;cells.push(i);const d=level[i]-g[i];if(d>deep)deep=d;sx+=c;sz+=r;
  for(const j of [r>0?i-n:-1,r<n-1?i+n:-1,c>0?i-1:-1,c<n-1?i+1:-1])if(j>=0&&label[j]<0&&level[j]-g[j]>.05){label[j]=id;stack.push(j);}}
 pits.push({cells,area:cells.length*t.cell*t.cell,deep,x:-t.extent+sx/cells.length*t.cell,z:-t.extent+sz/cells.length*t.cell,spill:level[s]});}
let pack=fs.readFileSync(`public/cities/${city}/city.pack`);if(pack[0]===0x1f)pack=zlib.gunzipSync(pack);
const data=expandCity(JSON.parse(pack.toString())),houses=new SpatialIndex(data.buildings),parks=new SpatialIndex(data.parks||[]),roads=new SpatialIndex(data.roads);
const at=i=>{const r=(i/n)|0;return [-t.extent+(i-r*n)*t.cell,-t.extent+r*t.cell];};
const sized=pits.filter(p=>p.area<=AREA&&p.deep>=DEEP&&p.deep<=DEEPEST);let underHouses=0,inParks=0;
const fill=sized.filter(p=>{let h=0,road=false;for(const i of p.cells){const [x,z]=at(i);if(houses.at(x,z))h++;else if(!road&&roads.at(x,z))road=true;}
 if(h>HOUSES*p.cells.length){underHouses++;return false;}if(!road&&parks.at(p.x,p.z)){inParks++;return false;}return true;});let raised=0,volume=0;
for(const p of fill)for(const i of p.cells){volume+=(level[i]-g[i])*t.cell*t.cell;g[i]=level[i];raised++;}
const by=(a,b)=>pits.filter(p=>p.deep>=a&&p.deep<b).length;
console.log(`${city}: ${pits.length} closed hollows; ${by(0,DEEP)} under ${DEEP} m deep, ${pits.filter(p=>p.deep>=DEEP&&p.area>AREA).length} over ${AREA} m2, ${pits.filter(p=>p.deep>DEEPEST&&p.area<=AREA).length} over ${DEEPEST} m deep and small`);
console.log(`of ${sized.length} in size: ${underHouses} under houses and ${inParks} park hollows stay`);
console.log(`filled: ${fill.length} pits, ${raised} samples (${raised*t.cell*t.cell} m2), ${Math.round(volume)} m3; deepest ${Math.max(0,...fill.map(p=>p.deep)).toFixed(2)} m, median ${(fill.map(p=>p.deep).sort((a,b)=>a-b)[fill.length>>1]||0).toFixed(2)} m`);
if(LIST)fs.writeFileSync(LIST,JSON.stringify(pits.map(p=>({x:+p.x.toFixed(1),z:+p.z.toFixed(1),area:p.area,deep:+p.deep.toFixed(2),spill:+p.spill.toFixed(2),filled:fill.includes(p)?1:0}))));
// decodeTerrain hands the layers out relative to the header's base; encodeTerrain takes them as stored
const stored=a=>a&&a.map(v=>v+t.base);
if(process.argv.includes('--roundtrip')){const first=decodeTerrain(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)),out=encodeTerrain({size:t.size,cell:t.cell,extent:t.extent,base:t.base,scale:t.scale,ground:stored(first.ground),water:stored(t.water),lake:stored(t.lake),source:t.source}),again=decodeTerrain(out);
 let worst=0,holes=0;for(const k of ['ground','water','lake'])for(let i=0;i<N;i++){const u=first[k][i],v=again[k][i];if(Number.isNaN(u)!==Number.isNaN(v))holes++;else if(!Number.isNaN(u))worst=Math.max(worst,Math.abs(u-v));}
 console.log('round trip of the unchanged field: same bytes',Buffer.compare(Buffer.from(out),raw)===0,'| worst difference',worst.toFixed(4),'m | water samples gained or lost',holes,'| layers',JSON.stringify(first.layers),'->',JSON.stringify(again.layers));}
if(WRITE&&raised){const out=Buffer.from(encodeTerrain({size:t.size,cell:t.cell,extent:t.extent,base:t.base,scale:t.scale,ground:stored(g),water:stored(t.water),lake:stored(t.lake),source:t.source}));fs.writeFileSync(file,zipped?zlib.gzipSync(out,{level:9}):out);console.log('written',file);}
