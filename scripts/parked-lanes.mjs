#!/usr/bin/env node
// Second pass over parked.json (after scripts/parked-cars.py): drops the parked cars that stand in a traffic lane of
// any road edge (parked-cars.py only kept clear of the lane of the edge it was placing along, so on multi-edge and
// one-way streets some sat in the next lane: traffic drove through them and the player got stuck behind rows of them)
// and the second of two parked cars that overlap, and the cars a street tree stands in. Then every car is turned to face the way the lane beside it runs
// (right-hand traffic: nose forward at the right kerb; on a one-way street both kerbs face the way of travel).
//   node scripts/parked-lanes.mjs copenhagen
import {readFileSync,writeFileSync} from 'fs';
import {gunzipSync} from 'zlib';
import {expandMobility} from '../src/mobility-pack.js';
import {prepareGraph,routePoint} from '../src/mobility.js';

const id=process.argv[2]||'copenhagen',dir=`public/cities/${id}`;
const roads=prepareGraph(expandMobility(JSON.parse(readFileSync(`${dir}/mobility.json`,'utf8'))).roads);
const parked=JSON.parse(readFileSync(`${dir}/parked.json`,'utf8'));
// A parked car's box (half 0.9 x 2.15 m) next to a moving car's (half width 0.98 m): any lane centre closer than this to
// its axis touches it. ROOM: the space left between the two. With none (the two boxes side by side to the centimetre)
// 210 parked cars stood within 0.2 m of a passing car's side, one of them at the inside of a bend south of Nyhavn
// (747,87): the survey robot, steering the lane to a few decimetres, struck it and stood wedged in the junction for 35
// minutes with the traffic jammed round it. 0.3 m, as a driver leaves.
const HW=.9,HL=2.15,ROOM=.3,CLEAR=HW+.98+ROOM,C=10,grid=new Map(),cell=(x,z)=>Math.floor(x/C)+','+Math.floor(z/C);
const add=(map,k,v)=>{let l=map.get(k);if(!l)map.set(k,l=[]);l.push(v);};
for(const e of roads.edges){if(e.crossing)continue;for(const off of new Set([e.lane,...(e.laneOffsets||[])]))for(let s=0;s<=e.length;s+=1){const p=routePoint(e,s,off);add(grid,cell(p.x,p.z),[p.x,p.z]);}}
const near=(map,x,z)=>{const gx=Math.floor(x/C),gz=Math.floor(z/C),out=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)out.push(...(map.get((gx+i)+','+(gz+j))||[]));return out;};
// A lane past the car at an angle (a bend, a junction turn) runs a moving car's corner (half 0.98 x 2.36 m) into it with
// its centre line further off the car's axis than CLEAR: each lane point is also tested as that car's box, along the lane
// (with the kerbs out to the city's, 13,200 cars instead of 3,000, 8 stood so on the bends and turns, one across a lane).
const moving=[];for(const e of roads.edges){if(e.crossing)continue;for(const off of new Set([e.lane,...(e.laneOffsets||[])]))for(let s=0;s<=e.length;s+=.5){const p=routePoint(e,s,off);moving.push([p.x,p.z,p.heading]);}}
const movingGrid=new Map();for(const m of moving)add(movingGrid,cell(m[0],m[1]),m);
const boxes=(a,b,[aw,al],[bw,bl])=>{const axes=[a[2],b[2]].flatMap(y=>[[Math.sin(y),Math.cos(y)],[Math.cos(y),-Math.sin(y)]]),dx=b[0]-a[0],dz=b[1]-a[1];
 const r=(c,w,l,[ux,uz])=>l*Math.abs(Math.sin(c[2])*ux+Math.cos(c[2])*uz)+w*Math.abs(Math.cos(c[2])*ux-Math.sin(c[2])*uz);
 return axes.every(ax=>Math.abs(dx*ax[0]+dz*ax[1])<r(a,aw,al,ax)+r(b,bw,bl,ax));};
const inLane=c=>{const [x,z,yaw]=c,ux=Math.sin(yaw),uz=Math.cos(yaw);return near(grid,x,z).some(([px,pz])=>{const dx=px-x,dz=pz-z;return Math.abs(dx*ux+dz*uz)<HL+.3&&Math.abs(dz*ux-dx*uz)<CLEAR;})||near(movingGrid,x,z).some(m=>Math.abs(m[0]-x)<5&&Math.abs(m[1]-z)<5&&boxes(c,m,[HW,HL],[.98+ROOM,2.36]));};
// Two boxes overlap (separating axes on both cars' axes).
const overlap=(a,b)=>{const axes=[a[2],b[2]].flatMap(y=>[[Math.sin(y),Math.cos(y)],[Math.cos(y),-Math.sin(y)]]),dx=b[0]-a[0],dz=b[1]-a[1];
 const r=(c,[ux,uz])=>HL*Math.abs(Math.sin(c[2])*ux+Math.cos(c[2])*uz)+HW*Math.abs(Math.cos(c[2])*ux-Math.sin(c[2])*uz);
 return axes.every(ax=>Math.abs(dx*ax[0]+dz*ax[1])<r(a,ax)+r(b,ax)+.1);};
// A street tree of the pack (city.pack trees: the trunk's middle) inside the car's box, the trunk's own 0.2 m added: the
// trunk rose through the roof or the bonnet. parked-cars.py keeps the cars off furniture.json, and the trees are not in
// it: 7 of 11,874 cars stood so, one on the sett lane at (-844,1017) in the survey robot's picture, its centre 0.8 m
// from the trunk. The car goes, the tree stays (the tree is the city's, the car is ours).
const TRUNK=.2,trees=new Map();for(const t of JSON.parse(gunzipSync(readFileSync(`${dir}/city.pack`)).toString('utf8')).trees||[])if(t.p)add(trees,cell(t.p[0],t.p[1]),t.p);
const inTree=([x,z,yaw])=>{const ux=Math.sin(yaw),uz=Math.cos(yaw);return near(trees,x,z).some(([px,pz])=>{const dx=px-x,dz=pz-z;return Math.abs(dx*ux+dz*uz)<HL+TRUNK&&Math.abs(dz*ux-dx*uz)<HW+TRUNK;});};
const before=parked.cars.length,kept=[],placed=new Map();let lanes=0,pairs=0,treed=0;
for(const c of parked.cars){
 if(inLane(c)){lanes++;continue;}
 if(inTree(c)){treed++;continue;}
 if(near(placed,c[0],c[1]).some(o=>overlap(o,c))){pairs++;continue;}
 kept.push(c);add(placed,cell(c[0],c[1]),c);
}
// A car's front is its -Z, as the moving cars': forward is (-sin yaw, -cos yaw), the heading routePoint gives. parked-cars.py
// wrote atan2(ux, uz) of the way the car should face, half a turn off, so 10,752 of 13,065 cars stood nose to the oncoming
// traffic of their own side. The lane beside a car is the nearest one that runs along it, either way, within 9 m.
const REACH=9,ALONG=.7;let turned=0,noLane=0;
for(const c of kept){let best=null,bd=REACH;for(const m of near(movingGrid,c[0],c[1])){const d=Math.hypot(m[0]-c[0],m[1]-c[1]);if(d<bd&&Math.abs(Math.cos(c[2]-m[2]))>ALONG){bd=d;best=m;}}
 if(!best){noLane++;continue;}
 if(Math.cos(c[2]-best[2])<0){const y=c[2]+Math.PI;c[2]=+(y>Math.PI?y-2*Math.PI:y).toFixed(3);turned++;}}
parked.cars=kept;writeFileSync(`${dir}/parked.json`,JSON.stringify(parked));
console.log(`parked cars: ${before} -> ${kept.length} (${lanes} in a traffic lane, ${treed} with a tree standing in them, ${pairs} overlapping another); ${turned} turned to face the way of their lane, ${noLane} with no lane along them within ${REACH} m`);
