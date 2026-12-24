#!/usr/bin/env node
// Bumps the game's own ground shaping puts into the streets, taken out again (today's Copenhagen).
// terrain.pack is smooth along the traffic lanes: 4 kinks of 5 degrees and more between two 2.5 m steps on 710 km of
// lane. The ground the game drives on had 182 (measured in Daniel's browser on the loaded game, 2026-12-24, and the
// same number from the steps below run in node). They come from two steps main.js runs on the height field at load:
// raiseDryHollows lifts samples that lie under 1.2 m over the water to quay height, sample by sample, so a low street
// came out as a row of steps (39 kinks after it), and levelBanks raises dry ground within 12 m of water to the land
// behind it, so a street that passes through that band climbs a step where it enters it (Langebro's Amager end: the
// bank at -3.9 across a street at -4.6, the car pitched 4 degrees up and 8.5 down) and a causeway got its two ends
// raised 1.4 m and its middle not (Refshaleøen: a pit 24 degrees steep).
//
// This runs the same steps as main.js (flattenWaterBodies, raiseDryHollows, levelBanks), walks every lane at its own
// offset in STEP m steps and, where the ground bends by BEND m and more between three samples, lays a smooth line
// through the lane's heights for REACH m to either side of the bend (a smoothing spline: straight ramps stay as they
// are, steps become ramps of about 30 m, a short pit becomes a shallow dip). Samples over mapped water, at the map's
// edge and farther than REACH m from any bend keep their height. The street is set level on that line over the lane's
// width, fading over FADE m to the sides, and held to BY_HOUSE m beside a house (surveyed walls stand at their own
// heights). PASSES times, each on the result of the one before. Water samples that carry the quay's height
// (levelBanks' shelf) follow the land beside them. Since 2026-12-24 (round 4) every bend counts, also the few the
// height file has itself and those terrain-lanes.mjs leaves where a levelled stretch begins: this is the last word on
// how a street runs along.
// And no lane runs steeper than GRADE degrees where there is room to spread the climb: along the smooth line, heights
// give way to their neighbours for three REACH to either side of a steep step. Beside a house the ground may rise
// BY_HOUSE_UP m (a wall's foot goes into the ground) but drop only BY_HOUSE (daylight under a wall). NEXT is 24
// samples (36 m) so that a ramp shared by two lanes is spread over both.
//
// Writes public/cities/<city>/lane-ground.json: {check, i, d}: grid samples (index steps) and what to add to each in
// cm, and `check`, the height file's checksum (terrain.js groundChecksum). main.js adds them right after levelBanks
// (terrain.js smoothLaneGround) and leaves them out when the checksum is another file's. Run it again after anything
// that changes terrain.pack, the water polygons, the lanes or the two shaping steps (a test fails until then).
//
//   node scripts/lane-ground.mjs copenhagen [--write]     (after terrain-pits, terrain-lanes and bike-lines; last of the ground steps)
import fs from 'node:fs';import zlib from 'node:zlib';
import {decodeTerrain,setTerrain,terrain,flattenWaterBodies,raiseDryHollows,levelBanks,groundChecksum,smoothLaneGround} from '../src/terrain.js';
import {expandCity} from '../src/city-pack.js';
import {inWaterPolygons,SpatialIndex} from '../src/geo.js';
const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write');
export const STEP=1.5,BEND=.06,GRADE=6,REACH=12,NEXT=24,GAP=24,GAP_UP=.5,STIFF=120,FULL=3,FADE=3.5,RAMP=6,MOST=1.5,BY_HOUSE=.25,BY_HOUSE_UP=.7,PASSES=4;
const root=`public/cities/${city}/`;let raw=fs.readFileSync(root+'terrain.pack');if(raw[0]===0x1f&&raw[1]===0x8b)raw=zlib.gunzipSync(raw);
const t=setTerrain(decodeTerrain(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))),n=t.size,g=t.ground,N=n*n,check=groundChecksum(),file=Float32Array.from(g);
let pack=fs.readFileSync(root+'city.pack');if(pack[0]===0x1f)pack=zlib.gunzipSync(pack);const data=expandCity(JSON.parse(pack.toString())),isWet=(x,z)=>inWaterPolygons(data.water,x,z);
if(city==='copenhagen')flattenWaterBodies();raiseDryHollows(isWet);levelBanks(isWet); // the ground as main.js has it when the streets are laid on it
const shaped=Float32Array.from(g),edges=JSON.parse(fs.readFileSync(root+'mobility.json','utf8')).roads.edges,houses=new SpatialIndex(data.buildings);
const sample=a=>(x,z)=>{const m=n-1;let u=(x+t.extent)/t.cell,v=(z+t.extent)/t.cell;u=u<0?0:u>m?m:u;v=v<0?0:v>m?m:v;let i=Math.floor(u),j=Math.floor(v);if(i===m)i--;if(j===m)j--;const p=u-i,q=v-j,k=j*n+i;return (a[k]*(1-p)+a[k+1]*p)*(1-q)+(a[k+n]*(1-p)+a[k+n+1]*p)*q;};
const byHouse=i=>{const r=(i/n)|0,x=-t.extent+(i-r*n)*t.cell,z=-t.extent+r*t.cell;for(const [a,b] of [[0,0],[3,0],[-3,0],[0,3],[0,-3],[2,2],[-2,2],[2,-2],[-2,-2]])if(houses.at(x+a,z+b))return true;return false;};
// The lanes as the cars drive them: [x, z] every STEP m at the lane's offset, with what never moves (water, the map's edge).
const lanes=[];for(const e of edges){const p=e.points,S=[];
 for(let i=0;i+1<p.length;i++){const [ax,az]=p[i],[bx,bz]=p[i+1],l=Math.hypot(bx-ax,bz-az);if(l<.3)continue;const dx=(bx-ax)/l,dz=(bz-az)/l,k=Math.max(1,Math.round(l/STEP));for(let q=0;q<k;q++){const f=(q+.5)/k;S.push([ax+(bx-ax)*f-dz*e.lane,az+(bz-az)*f+dx*e.lane]);}}
 if(S.length<5)continue;const a=p[0],b=p[1],c=p[p.length-2],d=p[p.length-1];lanes.push({S,e,fixed:S.map(([x,z])=>Math.abs(x)>t.extent-9||Math.abs(z)>t.extent-9||isWet(x,z)),h0:Math.atan2(b[0]-a[0],b[1]-a[1]),h1:Math.atan2(d[0]-c[0],d[1]-c[1])});}
// Across a junction: each lane is smoothed together with the last NEXT samples of the lane that runs into it most nearly
// straight and the first NEXT of the one it runs on into, so two lanes that meet on a ramp agree on the bend between
// them (Knippelsbro's Christianshavn end kept three kinks while every lane was smoothed alone).
{const from=new Map(),to=new Map();for(const L of lanes){(from.get(L.e.from)||from.set(L.e.from,[]).get(L.e.from)).push(L);(to.get(L.e.to)||to.set(L.e.to,[]).get(L.e.to)).push(L);}
 const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b))),best=(list,angle,of)=>{let pick=null,bt=.6;for(const L of list||[]){const v=turn(of(L),angle);if(v<bt){bt=v;pick=L;}}return pick;}; // within 35 degrees of straight on
 for(const L of lanes){L.before=best((to.get(L.e.from)||[]).filter(M=>M.e.from!==L.e.to),L.h0,M=>M.h1);L.after=best((from.get(L.e.to)||[]).filter(M=>M.e.to!==L.e.from),L.h1,M=>M.h0);}}
// A smoothing spline through heights y with weights w: the T that makes sum w (T - y)^2 + STIFF sum (T[k-1] - 2 T[k] + T[k+1])^2
// smallest. Five-diagonal equations, solved in place.
function spline(y,w){const m=y.length,d0=new Float64Array(m),d1=new Float64Array(m),d2=new Float64Array(m),b=Float64Array.from(y,(v,k)=>v*w[k]);
 for(let k=0;k<m;k++)d0[k]=w[k];
 for(let k=1;k+1<m;k++){d0[k-1]+=STIFF;d0[k]+=4*STIFF;d0[k+1]+=STIFF;d1[k-1]-=2*STIFF;d1[k]-=2*STIFF;d2[k-1]+=STIFF;} // d1[k]: (k, k+1), d2[k]: (k, k+2)
 for(let k=0;k<m;k++){ // LDL' of a symmetric band matrix, half-width 2
  if(k>=1){const l=d1[k-1]/d0[k-1];d0[k]-=l*d1[k-1];if(k+1<m)d1[k]-=l*d2[k-1];b[k]-=l*b[k-1];}
  if(k>=2){const l=d2[k-2]/d0[k-2];d0[k]-=l*d2[k-2];b[k]-=l*b[k-2];}}
 // the factors L sit in d1/d0 and d2/d0 of the reduced rows: back substitution
 const T=new Float64Array(m);for(let k=m-1;k>=0;k--){let v=b[k];if(k+1<m)v-=d1[k]*T[k+1];if(k+2<m)v-=d2[k]*T[k+2];T[k]=v/d0[k];}return T;}
const R=FULL+FADE,reach=Math.ceil(REACH/STEP),held=new Set();let report=[];
for(let pass=0;pass<PASSES;pass++){const now=Float32Array.from(g),at=sample(now),was=sample(file),num=new Float32Array(N),den=new Float32Array(N),most=new Float32Array(N);let bent=0,done=0,filled=0,steepN=0;
 for(const L of lanes){const pre=L.before?L.before.S.slice(-NEXT):[],post=L.after?L.after.S.slice(0,NEXT):[],S=[...pre,...L.S,...post],fixed=[...(L.before?L.before.fixed.slice(-NEXT):[]),...L.fixed,...(L.after?L.after.fixed.slice(0,NEXT):[])],own0=pre.length,own1=pre.length+L.S.length; // own0..own1: the lane's own samples
  const m=S.length,y=new Float64Array(m),now0=new Float64Array(m);
  for(let k=0;k<m;k++){const [x,z]=S[k];y[k]=now0[k]=at(x,z);}
  // A short stretch the bank levelling left where it was, between two it raised: a causeway's middle (levelBanks finds
  // no land "behind" it) lay GAP_UP m and more under both its ends, a pit in the road. It takes the line between them.
  {const up=k=>!fixed[k]&&y[k]-was(S[k][0],S[k][1])>=GAP_UP;let k=1;while(k<m-1){if(up(k)||fixed[k]||!up(k-1)){k++;continue;}let j=k;while(j<m&&!up(j)&&!fixed[j]&&(j-k)*STEP<=GAP)j++;
    if(j<m&&up(j)&&(j-k)*STEP<=GAP&&Math.min(y[k-1],y[j])-Math.min(...y.subarray(k,j))>=GAP_UP/2){for(let q=k;q<j;q++)y[q]=y[k-1]+(y[j]-y[k-1])*(q-k+1)/(j-k+1);filled+=j-k;}k=j+1;}}
  let rough=false;const near=new Uint8Array(m); // near: within REACH m of a bend, the stretch the line may move
  for(let k=1;k+1<m;k++)if(!fixed[k]&&Math.abs(y[k-1]-2*y[k]+y[k+1])>=BEND){if(k>=own0-1&&k<=own1){rough=true;bent++;}for(let j=Math.max(0,k-reach);j<=Math.min(m-1,k+reach);j++)near[j]=1;}
  {const rise=Math.tan(GRADE*Math.PI/180);for(let k=own0;k+1<own1;k++)if(!fixed[k]&&!fixed[k+1]&&Math.abs(y[k+1]-y[k])>rise*Math.max(.5,Math.hypot(S[k+1][0]-S[k][0],S[k+1][1]-S[k][1]))){rough=true;for(let j=Math.max(0,k-reach*3);j<=Math.min(m-1,k+1+reach*3);j++)near[j]=1;}}
  if(!rough)continue;done++;
  const w=new Float64Array(m);for(let k=0;k<m;k++)w[k]=fixed[k]||!near[k]?1e4:1;const T=spline(y,w);
  // no steeper than GRADE along the lane: heights give way to their neighbours within REACH*2 of a steep step
  {const rise=Math.tan(GRADE*Math.PI/180),gap=new Float64Array(m);for(let k=0;k+1<m;k++)gap[k]=Math.max(.5,Math.hypot(S[k+1][0]-S[k][0],S[k+1][1]-S[k][1]));
   const free=new Uint8Array(m);let any=false;for(let k=0;k+1<m;k++)if(Math.abs(T[k+1]-T[k])>rise*gap[k]&&!fixed[k]&&!fixed[k+1]){any=true;steepN++;for(let j=Math.max(0,k-reach*3);j<=Math.min(m-1,k+1+reach*3);j++)if(!fixed[j])free[j]=1;}
   if(any){for(let it=0;it<4000;it++){const d=new Float64Array(m);let moved=false;for(let k=0;k+1<m;k++){const diff=T[k+1]-T[k],over=Math.abs(diff)-rise*gap[k];if(over<=1e-3||!free[k]&&!free[k+1])continue;const s=Math.sign(diff)*over*.5;moved=true;if(!free[k])d[k+1]-=s;else if(!free[k+1])d[k]+=s;else{d[k]+=s*.5;d[k+1]-=s*.5;}}if(!moved)break;for(let k=0;k<m;k++)T[k]+=d[k];}}}
  // the street is laid on that line where the line left the ground by 2 cm and more, with RAMP m to either side along the lane
  const off=new Uint8Array(m);for(let k=0;k<m;k++)if(!fixed[k]&&Math.abs(T[k]-now0[k])>=.02)off[k]=1;
  const ramp=Math.ceil(RAMP/STEP),along=new Float32Array(m);for(let k=0;k<m;k++){if(fixed[k])continue;for(let j=Math.max(0,k-ramp);j<=Math.min(m-1,k+ramp);j++)if(off[j])along[k]=Math.max(along[k],1-Math.abs(k-j)*STEP/RAMP);}
  for(let k=own0;k<own1;k++){if(!along[k])continue;const [x,z]=S[k];
   const c0=Math.max(0,Math.floor((x-R+t.extent)/t.cell)),c1=Math.min(n-1,Math.ceil((x+R+t.extent)/t.cell)),r0=Math.max(0,Math.floor((z-R+t.extent)/t.cell)),r1=Math.min(n-1,Math.ceil((z+R+t.extent)/t.cell));
   for(let r=r0;r<=r1;r++)for(let q=c0;q<=c1;q++){const d=Math.hypot(-t.extent+q*t.cell-x,-t.extent+r*t.cell-z);if(d>=R)continue;let v=along[k];if(d>FULL){const f=1-(d-FULL)/FADE;v*=f*f*(3-2*f);}const i=r*n+q;num[i]+=v*T[k];den[i]+=v;if(v>most[i])most[i]=v;}}}
 let changed=0;for(let i=0;i<N;i++){if(!den[i])continue;const r=(i/n)|0;if(isWet(-t.extent+(i-r*n)*t.cell,-t.extent+r*t.cell))continue;const d=most[i]*(num[i]/den[i]-now[i]);if(Math.abs(d)<.005)continue;
  let all=now[i]+d-shaped[i];all=Math.max(-MOST,Math.min(MOST,all));if((all>BY_HOUSE_UP||all<-BY_HOUSE)&&byHouse(i)){all=all>0?BY_HOUSE_UP:-BY_HOUSE;held.add(i);}g[i]=shaped[i]+all;changed++;}
 report.push(`pass ${pass+1}: ${done} lanes with a bend of ${BEND} m and more (${bent} samples), ${filled} samples of causeway filled, ${steepN} steep steps, ${changed} grid samples moved`);}
// The quay shelf follows: levelBanks gave every water sample beside land the land's height (level ground up to the
// quay's edge); where the passes moved that land, the water sample that had its height takes the new one.
let shelf=0;{const water=t.water,wetAt=i=>{const r=(i/n)|0;return !!water&&!Number.isNaN(water[i])&&isWet(-t.extent+(i-r*n)*t.cell,-t.extent+r*t.cell);},beside=new Set(),
  round=(i,fn)=>{const r=(i/n)|0,c=i-r*n;for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const rr=r+dr,cc=c+dc;if((dr||dc)&&rr>=0&&cc>=0&&rr<n&&cc<n)fn(rr*n+cc);}};
 for(let i=0;i<N;i++)if(g[i]!==shaped[i])round(i,q=>beside.add(q));
 const set=[];for(const k of beside){if(!wetAt(k))continue;let was=-Infinity,now=-Infinity;round(k,q=>{if(wetAt(q))return;if(shaped[q]>was)was=shaped[q];if(g[q]>now)now=g[q];});
  if(was>-Infinity&&Math.abs(shaped[k]-was)<1e-3&&Math.abs(now-was)>=.005)set.push(k,now);}
 for(let x=0;x<set.length;x+=2)g[set[x]]=set[x+1];shelf=set.length/2;}
// What main.js adds: whole centimetres, samples in index order.
const idx=[],cm=[];let last=0,sum=0,worst=0,up=0;for(let i=0;i<N;i++){const d=Math.round((g[i]-shaped[i])*100);if(!d)continue;idx.push(i-last);last=i;cm.push(d);sum+=Math.abs(d);if(d>0)up++;if(Math.abs(d)>worst)worst=Math.abs(d);}
console.log(`${city}: ${lanes.length} lanes walked`);for(const r of report)console.log(r);
console.log(`lane-ground: ${idx.length} samples (${idx.length*t.cell*t.cell} m2), ${up} up and ${idx.length-up} down, mean ${idx.length?(sum/idx.length).toFixed(1):0} cm, most ${worst} cm (capped at ${MOST*100}); held by a house (${BY_HOUSE_UP*100} cm up, ${BY_HOUSE*100} down): ${held.size}; quay shelf samples that follow: ${shelf}; checksum ${check}`);
// How rough the lanes are on the ground as given: the count the 182 comes from (2.5 m steps along each lane at its offset).
function kinks(a){const at=sample(a);let n5=0,steep=0;for(const e of edges){const p=e.points,P=[];for(let i=0;i+1<p.length;i++){const [ax,az]=p[i],[bx,bz]=p[i+1],l=Math.hypot(bx-ax,bz-az);if(l<.5)continue;const dx=(bx-ax)/l,dz=(bz-az)/l;for(let q=0;q<l;q+=2.5)P.push([ax+dx*q-dz*e.lane,az+dz*q+dx*e.lane]);}
 let prev=null;for(let k=0;k+1<P.length;k++){const [x,z]=P[k],[x2,z2]=P[k+1],d=Math.hypot(x2-x,z2-z);if(d<1||Math.abs(x)>2600||Math.abs(z)>2600){prev=null;continue;}const s=Math.atan2(at(x2,z2)-at(x,z),d)*57.2958,bend=prev===null?0:Math.abs(s-prev);prev=s;if(isWet(x,z))continue;if(bend>=5)n5++;if(Math.abs(s)>=6)steep+=d;}}return [n5,steep/1000];}
const before=kinks(shaped);g.set(shaped);smoothLaneGround({check,i:idx,d:cm},check);const after=kinks(g);
console.log(`kinks of 5 degrees and more along the lanes: ${before[0]} as the game shaped the ground, ${after[0]} with lane-ground.json; 6 degrees and steeper: ${before[1].toFixed(2)} km, ${after[1].toFixed(2)} km`);
if(process.env.DEBUG){const [px,pz]=process.env.DEBUG.split(',').map(Number),a=sample(shaped),b=sample(g);for(const {S} of lanes){if(!S.some(([x,z])=>Math.hypot(x-px,z-pz)<6))continue;console.log('lane',S[0].map(Math.round).join(','),'->',S[S.length-1].map(Math.round).join(','));console.log(' shaped',S.map(([x,z])=>a(x,z).toFixed(2)).join(' '));console.log(' fixed ',S.map(([x,z])=>b(x,z).toFixed(2)).join(' '));}}
{let same=false;try{const c=JSON.parse(fs.readFileSync(root+'lane-ground.json','utf8'));same=c.check===check&&c.i.length===idx.length&&c.i.every((v,k)=>v===idx[k])&&c.d.every((v,k)=>v===cm[k]);}catch{}console.log(same?'the committed list is this one':'the committed list is another one (or missing): run with --write');}
if(WRITE){fs.writeFileSync(root+'lane-ground.json',JSON.stringify({note:'Added to the ground after the banks are levelled (scripts/lane-ground.mjs): i = steps between grid samples, d = centimetres. check = the height file it was made for.',check,i:idx,d:cm}));console.log('written',root+'lane-ground.json');}
