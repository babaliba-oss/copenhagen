// node scripts/quay-shores.mjs copenhagen
// Which banks are quays although the map has no pavement along them: the shore pieces (as src/quay.js cuts them) with
// drawn paving, carriageway or cycle track within 2 m on the land side. The map's own pavement polygons stop 3 to 6 m
// short of most of Copenhagen's quay edges (the street's paving there is the fill, scripts/surface-fill.py), so the
// game took both sides of Nyhavn for a bare bank: the paving ended in a wavy line over a slope, with no granite wall.
// Writes public/cities/<city>/quay-shores.json: {half:[x*2,z*2,...]} (shoreKey of each such piece's middle).
// Run it last in the ground pipeline (after anything that redraws the ground near water) and after the water changes.
import {readFileSync,writeFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {drawnGround} from './drawn-ground.mjs';
import {extractQuayEdges,shoreKey} from '../src/quay.js';
const cid=process.argv[2]||'copenhagen',dir=new URL(`../public/cities/${cid}/`,import.meta.url).pathname,ground=drawnGround(dir);
const unzip=b=>b[0]===31&&b[1]===139?gunzipSync(b):b,city=JSON.parse(unzip(readFileSync(dir+'city.pack')));
export const HARD=new Set(['paving','road','track']),REACH=[.6,1.2,2];
const keys=new Set(),hardShores=(x,z,nx,nz)=>{if(!REACH.some(d=>HARD.has(ground(x+nx*d,z+nz*d))))return false;keys.add(shoreKey(x,z));return true;};
const land={roads:city.roads,pavement:city.pavement,buildings:city.buildings,parks:city.parks},len=l=>Math.round(l.reduce((s,e)=>s+Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]),0));
const before=extractQuayEdges(city.water,land,{extent:city.extent}),after=extractQuayEdges(city.water,{...land,hardShores},{extent:city.extent});
const half=[...keys].map(k=>k.split(',').map(Number)).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).flat();
writeFileSync(dir+'quay-shores.json',JSON.stringify({note:'Shore pieces with drawn paving, road or cycle track behind them and no mapped pavement: quays (scripts/quay-shores.mjs; src/quay.js shoreKey: x*2, z*2 of each piece\'s middle)',half}));
const by=l=>Object.fromEntries(['quay','bare','park','deck'].map(k=>[k,len(l.filter(e=>e.kind===k))]));
console.log(`${cid}: ${keys.size} shore pieces are quays by their drawn ground. Metres by kind before`,by(before),'after',by(after));
