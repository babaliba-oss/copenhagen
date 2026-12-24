#!/usr/bin/env node
// Streets that lean sideways, set level across (today's Copenhagen). The height field (terrain.pack, 3 m cells) comes
// from the elevation model, and a street at the foot of a bank or a rampart lies on the slope's flank in it: the car
// leaned 10.7 degrees along the foot of Christianshavns Vold (measured on a drive in Daniel's browser, 2026-12-24;
// his "bumpy road" and the car sitting tilted). city-terrain.mjs lays each mapped carriageway's profile along it but
// leaves what is across it as measured.
//
// Every traffic lane (mobility.json roads, at its lane offset as the cars drive it) is walked in 1.5 m steps, and
// where the ground across the car's track (1.7 m), or from the lane's line to either edge of the lane (WIDE m),
// leans TILT degrees or more, the street is benched into the slope: within the lane's width and 0.6 m of kerb of the
// street's middle line the ground takes the middle line's own height (smoothed over 9 m along it), fading out over
// FADE m to the sides and RAMP m along the lane before and after. Both directions of a street share the middle
// line, so the whole street comes out level. Not where the lane is over mapped water (a bridge: the game lays the
// deck), and no sample under mapped water is touched. Run it twice, and terrain-pits.mjs after it (a cut can close a
// hollow), then lane-ground.mjs (the height file's checksum changes, and it smooths the bends a levelled stretch
// leaves where it begins).
// The lane's edges count since 2026-12-24, round 4: the first version looked at the wheel track only and benched 2.9 m
// to each side, and a car a metre off the lane's line still sat 4 to 5 degrees tilted along the rampart (its outer
// wheels on the bank, measured on a drive of the live game). By the wider measure 8.45 km of lane leaned, 4.13 km
// after two passes (what is left lies beside water, where the game levels the banks at load, or between houses).
// RAMP went from 6 to 15 m with it: a short run-in bent the lane where the bench began (13 kinks of 5 degrees in the
// height file with 6 m, 10 with 15; lane-ground.mjs takes the rest).
//
//   node scripts/terrain-lanes.mjs copenhagen [--write]     (after terrain-pits.mjs; then terrain-pits.mjs again, road-walls.mjs)
import fs from 'node:fs';import zlib from 'node:zlib';
import {decodeTerrain,encodeTerrain} from '../src/terrain.js';
import {expandCity} from '../src/city-pack.js';
import {inWaterPolygons,SpatialIndex} from '../src/geo.js';
const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write');
export const TILT=3,TRACK=.85,WIDE=1.6,STEP=1.5,FADE=3.5,RAMP=15,MOST=1.5,BY_HOUSE=.25;
const root=`public/cities/${city}/`;let raw=fs.readFileSync(root+'terrain.pack');const zipped=raw[0]===0x1f&&raw[1]===0x8b;if(zipped)raw=zlib.gunzipSync(raw);
const t=decodeTerrain(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)),n=t.size,g=t.ground,N=n*n,first=Float32Array.from(g);
const wet=i=>(t.water&&!Number.isNaN(t.water[i]))||(t.lake&&!Number.isNaN(t.lake[i]));
const at=(x,z)=>{const m=n-1;let u=(x+t.extent)/t.cell,v=(z+t.extent)/t.cell;u=u<0?0:u>m?m:u;v=v<0?0:v>m?m:v;let i=Math.floor(u),j=Math.floor(v);if(i===m)i--;if(j===m)j--;const a=u-i,b=v-j,k=j*n+i;return (first[k]*(1-a)+first[k+1]*a)*(1-b)+(first[k+n]*(1-a)+first[k+n+1]*a)*b;};
let pack=fs.readFileSync(root+'city.pack');if(pack[0]===0x1f)pack=zlib.gunzipSync(pack);const data=expandCity(JSON.parse(pack.toString()));
const edges=JSON.parse(fs.readFileSync(root+'mobility.json','utf8')).roads.edges,tan=Math.tan(TILT*Math.PI/180);
const num=new Float32Array(N),den=new Float32Array(N),most=new Float32Array(N);let leaning=0,walked=0,runs=0;
for(const e of edges){const p=e.points,S=[]; // samples along the street's middle line: [x, z, dx, dz]
 for(let i=0;i+1<p.length;i++){const [ax,az]=p[i],[bx,bz]=p[i+1],l=Math.hypot(bx-ax,bz-az);if(l<.3)continue;const dx=(bx-ax)/l,dz=(bz-az)/l,k=Math.max(1,Math.round(l/STEP));for(let q=0;q<k;q++){const f=(q+.5)/k;S.push([ax+(bx-ax)*f,az+(bz-az)*f,dx,dz]);}}
 if(S.length<3)continue;walked+=S.length;
 const lean=S.map(([x,z,dx,dz])=>{const lx=x-dz*e.lane,lz=z+dx*e.lane;if(Math.abs(lx)>t.extent-9||Math.abs(lz)>t.extent-9||inWaterPolygons(data.water,lx,lz)||inWaterPolygons(data.water,x,z))return 0;const mid=at(lx,lz);return Math.abs(at(lx+dz*TRACK,lz-dx*TRACK)-at(lx-dz*TRACK,lz+dx*TRACK))/(2*TRACK)>=tan||Math.abs(at(lx+dz*WIDE,lz-dx*WIDE)-mid)/WIDE>=tan||Math.abs(at(lx-dz*WIDE,lz+dx*WIDE)-mid)/WIDE>=tan?1:0;});
 if(!lean.some(Boolean))continue;runs++;leaning+=lean.reduce((s,v)=>s+v,0);
 const reach=Math.ceil(RAMP/STEP),along=S.map((_,k)=>{let w=0;for(let j=Math.max(0,k-reach);j<=Math.min(S.length-1,k+reach);j++)if(lean[j])w=Math.max(w,1-Math.abs(k-j)*STEP/RAMP);return w;});
 const mid=S.map(([x,z])=>at(x,z)),level=mid.map((_,k)=>{let s=0,c=0;for(let j=Math.max(0,k-3);j<=Math.min(S.length-1,k+3);j++){s+=mid[j];c++;}return s/c;});
 const full=Math.max(2.6,Math.abs(e.lane)+WIDE+.6),R=full+FADE; // 2.6 m: every sample of the cell the line runs through; the lane's own width and 0.6 m of kerb
 for(let k=0;k<S.length;k++){if(!along[k])continue;const [x,z]=S[k];if(inWaterPolygons(data.water,x,z))continue;
  const c0=Math.max(0,Math.floor((x-R+t.extent)/t.cell)),c1=Math.min(n-1,Math.ceil((x+R+t.extent)/t.cell)),r0=Math.max(0,Math.floor((z-R+t.extent)/t.cell)),r1=Math.min(n-1,Math.ceil((z+R+t.extent)/t.cell));
  for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){const d=Math.hypot(-t.extent+c*t.cell-x,-t.extent+r*t.cell-z);if(d>=R)continue;const i=r*n+c;if(wet(i))continue;
   let w=along[k];if(d>full){const f=1-(d-full)/FADE;w*=f*f*(3-2*f);}num[i]+=w*level[k];den[i]+=w;if(w>most[i])most[i]=w;}}}
// By a house the ground moves BY_HOUSE m at most: the walls' feet were built 0.3 m into the ground as it was
// (kk-buildings.py), and ground cut lower than that would show daylight under a wall.
const houses=new SpatialIndex(data.buildings),byHouse=i=>{const r=(i/n)|0,x=-t.extent+(i-r*n)*t.cell,z=-t.extent+r*t.cell;for(const [a,b] of [[0,0],[3,0],[-3,0],[0,3],[0,-3],[2,2],[-2,2],[2,-2],[-2,-2]])if(houses.at(x+a,z+b))return true;return false;};
let changed=0,worst=0,sum=0,held=0;
for(let i=0;i<N;i++){if(!den[i])continue;let d=most[i]*(num[i]/den[i]-first[i]);d=Math.max(-MOST,Math.min(MOST,d));if(Math.abs(d)<.02)continue;if(Math.abs(d)>BY_HOUSE&&byHouse(i)){d=Math.sign(d)*BY_HOUSE;held++;}g[i]=first[i]+d;changed++;sum+=Math.abs(d);if(Math.abs(d)>worst)worst=Math.abs(d);}
console.log(`${city}: ${edges.length} lanes walked (${(walked*STEP/1000).toFixed(0)} km); leaning ${TILT} degrees or more: ${(leaning*STEP/1000).toFixed(2)} km on ${runs} lanes`);
console.log(`levelled: ${changed} samples (${changed*t.cell*t.cell} m2), mean ${changed?(sum/changed).toFixed(2):0} m, most ${worst.toFixed(2)} m (capped at ${MOST}); held to ${BY_HOUSE} m by a house: ${held}`);
const stored=a=>a&&a.map(v=>v+t.base);
if(WRITE&&changed){const out=Buffer.from(encodeTerrain({size:t.size,cell:t.cell,extent:t.extent,base:t.base,scale:t.scale,ground:stored(g),water:stored(t.water),lake:stored(t.lake),source:t.source}));fs.writeFileSync(root+'terrain.pack',zipped?zlib.gzipSync(out,{level:9}):out);console.log('written',root+'terrain.pack');}
