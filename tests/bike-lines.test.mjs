import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {prepareGraph,routePoint,attachTraffic} from '../src/mobility.js';
import {CityCyclists,trackOffset,lineOffset} from '../src/copenhagen/city-cyclists.js';

// Cyclists ride the drawn cycle track where a street has one (scripts/bike-lines.py -> mobility.json bikeLine,
// src/copenhagen/city-cyclists.js). 21 Dec 2026: on Grønningen they rode in the second car lane, the track empty beside it.
const dir=new URL('../public/cities/copenhagen/',import.meta.url),unzip=b=>b[0]===31&&b[1]===139?gunzipSync(b):b;
const mob=JSON.parse(readFileSync(new URL('mobility.json',dir),'utf8')),lines=mob.bikeLine,raw=mob.roads.edges;
const lin=h=>[0,2,4].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;}),TRACK=lin('c8b8a5');
const tiles=new Map(),tile=(kx,kz)=>{const k=`${kx}_${kz}`;if(!tiles.has(k)){let a=null;try{const b=unzip(readFileSync(new URL(`surfaces/${k}.bin.pack`,dir)));a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}catch{}tiles.set(k,a);}return tiles.get(k);};
// What is drawn on top at a point (the paint left out): [height, r, g, b] of the highest triangle over it.
function top(x,z){let best=null;const kx=Math.floor(x/300),kz=Math.floor(z/300);
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const a=tile(kx+i,kz+j);if(!a)continue;
  for(let k=0;k+17<a.length;k+=18){const y=a[k+1];if(Math.abs(y-.095)<1e-4||best&&y<=best[0])continue;
   const ax=a[k],az=a[k+2],bx=a[k+6],bz=a[k+8],cx=a[k+12],cz=a[k+14];if(x<Math.min(ax,bx,cx)||x>Math.max(ax,bx,cx)||z<Math.min(az,bz,cz)||z>Math.max(az,bz,cz))continue;
   const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz),u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d;if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)best=[y,a[k+3],a[k+4],a[k+5]];}}
 return best;}
const onTrack=(x,z)=>{const t=top(x,z);return !!t&&t[0]>.049&&t[0]<.0525&&[0,1,2].every(i=>Math.abs(t[1+i]-TRACK[i])<2e-3);};
const graph=prepareGraph(structuredClone(mob.roads));attachTraffic(graph.edges,mob);
const E=graph.edges,withLine=E.filter(e=>e.bikeLine);

const lengthOf=i=>raw[i].points.reduce((s,p,k,a)=>k?s+Math.hypot(p[0]-a[k-1][0],p[1]-a[k-1][1]):0,0);
// An entry: one number (the same along the whole edge) or a value every 10 m and one at the end; decimetres right of the centreline.
function entry(l,i,least,most){
 if(typeof l==='number'){assert.ok(Number.isInteger(l)&&l>=least&&l<=most,`${l}`);return;}
 assert.equal(l.length,Math.max(1,Math.ceil(lengthOf(i)/10))+1,'one value every 10 m, and one at the end');assert.ok(Math.max(...l)-Math.min(...l)>3,'a line that hardly moves is one number');
 for(let k=0;k<l.length;k++){assert.ok(Number.isInteger(l[k])&&l[k]>=least&&l[k]<=most,`${l[k]}`);if(k)assert.ok(Math.abs(l[k]-l[k-1])<=13,'no swerve: 1.2 m sideways in 10 m at most (and the rounding to decimetres)');}
}
test('every street has an entry: a riding line on its cycle track, one along its carriageway edge, or none',()=>{
 const kerbs=mob.bikeKerb;assert.equal(lines.length,raw.length);assert.equal(kerbs.length,raw.length);assert.equal(E.length,raw.length,'the game attaches them edge by edge');
 const n=lines.filter(l=>l!=null).length,k=kerbs.filter(l=>l!=null).length;assert.ok(n>4000&&n<5500,`${n} edges with a track line`);assert.ok(k>11000&&k<14500,`${k} edges with a kerb line`);
 assert.equal(withLine.length,n);assert.equal(E.filter(e=>e.bikeKerb!=null).length,k);
 let km=0,kkm=0;raw.forEach((e,i)=>{const l=lines[i],c=kerbs[i];if(l==null&&c==null)return;assert.ok(!e.crossing,'none on a crossing link');assert.ok(l==null||c==null,'one or the other');
  if(l!=null){km+=lengthOf(i)/1000;entry(l,i,e.lane*10+1,(e.lane+14.5)*10);}else{kkm+=lengthOf(i)/1000;entry(c,i,Math.floor((e.lane+.6)*10),(e.lane+14.5)*10);}});
 assert.ok(km>170&&km<240,`${km|0} km of street direction with a track`);assert.ok(kkm>450&&kkm<620,`${kkm|0} km with a kerb line`);
});

test('the riding line is on the drawn cycle track',()=>{
 let on=0,all=0;const step=Math.floor(withLine.length/260);
 for(let i=0;i<withLine.length;i+=step){const e=withLine[i];if(e.length<30)continue;for(const f of [.35,.5,.65]){const s=e.length*f,p=routePoint(e,s,trackOffset(e,s));all++;if(onTrack(p.x,p.z))on++;}}
 assert.ok(all>350,`${all} points looked at`);assert.ok(on/all>.92,`${on} of ${all} riding points are on track`);
});

test('Grønningen towards Østerport: on the track 11 to 13 m right of the centreline, not in the second car lane at 6.9 m',()=>{
 const north=withLine.filter(e=>{const m=e.points[Math.floor(e.points.length/2)],a=e.points[0],b=e.points.at(-1);return m[0]>820&&m[0]<1010&&m[1]>-1200&&m[1]<-930&&e.lane===3&&b[0]<a[0]&&b[1]<a[1];});
 assert.ok(north.length>=3,`${north.length} edges of the north-west carriageway`);
 for(const e of north)for(const f of [.3,.5,.7]){const s=e.length*f,o=trackOffset(e,s),p=routePoint(e,s,o),old=routePoint(e,s,e.lane+3.9);
  assert.ok(o>10.5&&o<14,`${o.toFixed(1)} m`);assert.ok(onTrack(p.x,p.z),'on the track');assert.ok(!onTrack(old.x,old.z),'where they rode before is not track');}
});

test('a street with no track is ridden on its carriageway, not on the pavement',()=>{
 const withKerb=E.filter(e=>e.bikeKerb!=null&&e.length>=30),step=Math.floor(withKerb.length/300);let on=0,all=0,oldOn=0;
 const drive=(x,z)=>{const t=top(x,z);return !!t&&t[0]>.065&&t[0]<.075&&(t[1]<.55||t[0]>.0715);}; // asphalt or setts (the ground shader: the road band, red under .55; above 7.15 cm the setts layer)
 for(let i=0;i<withKerb.length;i+=step){const e=withKerb[i],s=e.length/2,p=routePoint(e,s,lineOffset(e.bikeKerb,e,s)),old=routePoint(e,s,e.lane+3.9);all++;if(drive(p.x,p.z))on++;if(drive(old.x,old.z))oldOn++;}
 assert.ok(all>280,`${all} streets looked at`);assert.ok(on/all>.95,`${on} of ${all} riding points are on the carriageway`);assert.ok(oldOn/all<.5,`the old guess: ${oldOn} of ${all}`);
});

// A piece of street under 25 m inside a junction: the look to the right for the carriageway's edge ran along the crossing
// street and found it up to 12 m off, and a rider swung out that far for those few metres (321 pieces until 2026-12-22).
test('a short piece in a junction has no kerb line far off its lane',()=>{
 const far=raw.filter((e,i)=>{const l=mob.bikeKerb[i];if(l==null)return false;let len=0;for(let k=1;k<e.points.length;k++)len+=Math.hypot(e.points[k][0]-e.points[k-1][0],e.points[k][1]-e.points[k-1][1]);
  return len<25&&(typeof l==='number'?l:Math.min(...l))/10-e.lane>5;});
 assert.equal(far.length,0,`${far.length} short pieces with the line over 5 m right of the car lane's line`);
 assert.ok(mob.bikeKerb.filter(l=>l!=null).length>13000,'the streets keep theirs');
});

test('a rider follows the line as it moves out, and a street with none keeps the strip by the kerb',()=>{
 const nodes=[[0,0],[0,-95],[100,-95]],edges=[{from:0,to:1,points:[nodes[0],nodes[1]],lane:3,bikeLine:[80,80,80,90,100,110,120,120,120,120,120]},{from:1,to:2,points:[nodes[1],nodes[2]],lane:1.7}];
 const g=prepareGraph({nodes,edges}),[a,b]=g.edges,open={at:()=>null},road={at:()=>({})},world={buildings:open,roads:road,pavement:road};
 assert.equal(trackOffset(a,0),8);assert.equal(trackOffset(a,35),9.5);assert.equal(trackOffset(a,92.5),12);assert.equal(trackOffset(a,95),12);assert.equal(trackOffset(a,-5),8);assert.equal(trackOffset(a,500),12);
 const short=prepareGraph({nodes:[[0,0],[0,-7]],edges:[{from:0,to:1,points:[[0,0],[0,-7]],lane:1.6,bikeLine:[40,50]}]}).edges[0];assert.equal(trackOffset(short,3.5),4.5); // an edge under 10 m: its start and its end
 const sim=new CityCyclists(g,world,1,()=>.5);assert.equal(sim.offset(a),'track');assert.equal(sim.offset(b),b.lane+3.9);
 assert.equal(sim.across(a,45),10.5);assert.equal(sim.across(b,45),b.lane+3.9);
 const r=sim.riders[0];r.route=[a,b];r.leg=0;r.s=0;r.x=r.z=0;r.speed=5;sim.visibilityTest=()=>true;
 const seen=[];for(let i=0;i<30*17&&r.leg===0;i++){sim.step(1/30,{x:0,z:300,heading:0});if(r.leg===0)seen.push([r.s,r.x]);} // heading north along x=0: right is east (+x)
 assert.ok(seen.length>100);for(const [s,x] of seen)assert.ok(Math.abs(x-trackOffset(a,s))<1e-6,`at ${s.toFixed(1)} m the rider is ${x.toFixed(2)} m out`);
 assert.ok(seen[0][1]<8.2&&seen.at(-1)[1]>11.9,'moved out with the track');
 // one number for a whole edge
 assert.equal(lineOffset(47,a,0),4.7);assert.equal(lineOffset(47,a,80),4.7);
 // no track: the carriageway's edge (bikeKerb), or beside the cars parked along it, or not ridden at all; never a guess past the kerb
 const kerbEdges=(k0=56,k1=31)=>prepareGraph({nodes,edges:[{from:0,to:1,points:[nodes[0],nodes[1]],lane:1.6,bikeKerb:k0},{from:1,to:2,points:[nodes[1],nodes[2]],lane:1.6,bikeKerb:k1}]});
 const free=new CityCyclists(kerbEdges(),world,1,()=>.5);assert.equal(free.offset(free.roads.edges[0]),'kerb');assert.equal(free.across(free.roads.edges[0],40),5.6);assert.equal(free.offset(free.roads.edges[1]),'kerb','1.5 m right of the car lane line: a rider fits beside a car');
 const row=(x0,z0)=>(x,z)=>[{x:x0??x,z:z0??z,heading:x0===undefined?Math.PI/2:0,halfWidth:.95,halfLength:2.2}]; // a row of cars parked along the street
 const parkedN=new CityCyclists(kerbEdges(),world,1,()=>.5,{parked:(x,z)=>x<20?row(5.8)(x,z):[]}),en=parkedN.roads.edges;
 assert.equal(parkedN.offset(en[0]),'kerb-in');assert.ok(Math.abs(parkedN.across(en[0],40)-3.3)<1e-9,'2.3 m in from the kerb line: beside the parked row, still clear of the car lane');
 const parkedE=new CityCyclists(kerbEdges(),world,1,()=>.5,{parked:(x,z)=>x>=20?row(undefined,-95+3.3)(x,z):[]}),ee=parkedE.roads.edges;
 assert.equal(parkedE.offset(ee[1]),null,'3.1 m of carriageway with cars parked on it: no room beside them, so the street is not ridden');
 // too narrow for a rider beside a car: not ridden; a rider who has to pass it keeps to its carriageway, not the old guess on the pavement
 const narrow=new CityCyclists(kerbEdges(24,29),world,1,()=>.5),ne=narrow.roads.edges;
 assert.equal(narrow.offset(ne[0]),null);assert.equal(narrow.offset(ne[1]),null,'1.3 m: not quite');assert.equal(narrow.across(ne[0],40),2.4);assert.ok(narrow.across(ne[0],40)<ne[0].lane+1.7);
 // parked cars standing in the track: the line is not used, and the guesses are tried instead
 const blocked=new CityCyclists(prepareGraph({nodes,edges}),world,1,()=>.5,{parked:(x,z)=>Math.abs(x-10)<1.5?[{x:10,z,heading:0,halfWidth:.9,halfLength:2.2}]:[]});
 assert.equal(blocked.offset(blocked.roads.edges[0]),3+3.9);
});

// The walkers' graph (cutWalksAtKerbs, as the game builds it) keeps off the riders' lines: OpenStreetMap's cycle tracks are
// footways in the walk graph, and with the riders on the drawn track walkers and riders shared 30 km of line
// (scripts/kerb-walks.mjs, run after bike-lines.py). Footways across a track stay: they are the way to a crossing.
test('walkers do not walk along a cyclists\' riding line',async()=>{
 const {expandMobility,cutWalksAtKerbs}=await import('../src/mobility-pack.js');
 const m=expandMobility(JSON.parse(readFileSync(new URL('mobility.json',dir),'utf8'))),g=prepareGraph(structuredClone(m.roads));attachTraffic(g.edges,m);
 const rides=new Map();for(const e of g.edges){if(e.bikeLine==null)continue;for(let s=0;s<=e.length;s+=1){const p=routePoint(e,s,lineOffset(e.bikeLine,e,s)),k=Math.floor(p.x/2)+','+Math.floor(p.z/2);if(!rides.has(k))rides.set(k,[]);rides.get(k).push(p.x,p.z,-Math.sin(p.heading),-Math.cos(p.heading));}}
 const along=(x,z,ux,uz)=>{const gx=Math.floor(x/2),gz=Math.floor(z/2);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const a=rides.get((gx+i)+','+(gz+j));if(!a)continue;for(let k=0;k<a.length;k+=4)if((a[k]-x)**2+(a[k+1]-z)**2<.81&&Math.abs(a[k+2]*ux+a[k+3]*uz)>.7)return true;}return false;};
 const E=cutWalksAtKerbs(m.walks,m.walkerCut).walks.edges;let km=0,on=0;
 for(const e of E){if(e.crossing)continue;const P=e.points;let c=0,n=0;for(let j=1;j<P.length;j++){const L=Math.hypot(P[j][0]-P[j-1][0],P[j][1]-P[j-1][1])||1,s=Math.max(1,Math.round(L)),ux=(P[j][0]-P[j-1][0])/L,uz=(P[j][1]-P[j-1][1])/L;for(let k=0;k<s;k++){const t=(k+.5)/s;n++;if(along(P[j-1][0]+(P[j][0]-P[j-1][0])*t,P[j-1][1]+(P[j][1]-P[j-1][1])*t,ux,uz))c++;}}km+=e.length/1000;on+=e.length*c/n/1000;}
 assert.ok(km>600,`the walkers still have their pavements: ${km.toFixed(0)} km of footway, each way counted`);
 assert.ok(on/km<.005,`${on.toFixed(1)} of ${km.toFixed(0)} km of footway run along a riding line (60 km before the cut)`);
});
