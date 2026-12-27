// The riders' lane through junction mouths (scripts/bike-lines.py, cities/copenhagen/cycle-lanes.json, src/copenhagen/cycle-lanes.js).
// "bike path is not respected here in norreport.. can't you do some smart shit to make these all make sense?" (Daniel, 27 Dec 2026):
// a rider on Nørre Voldgade along the station plaza's corner, his wheels at the kerb stones, nothing on the asphalt to say the strip
// is the riders'. A street view there (Oct 2024) has a wide white line along their lane up to where the track begins.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createCycleLanes,CYCLE_LANE} from '../src/copenhagen/cycle-lanes.js';
const root='public/cities/copenhagen';

test('a lane line is a white strip on the ground along its points; a dashed one is paint for half its length',()=>{
 const ground=(x,z)=>x*.01,f=createCycleLanes({lines:[{p:[0,0,1000,0,1000,500]},{p:[2000,0,4000,0],d:1},{p:[0,0]}]},ground),L=CYCLE_LANE;
 assert.equal(f.mesh.name,'Cycle lanes');assert.deepEqual([f.count.lines,f.count.dashed],[2,1]);assert.ok(Math.abs(f.count.metres-35)<1e-6);
 const pos=f.mesh.geometry.getAttribute('position');let solid=0,dashed=0;
 for(let i=0;i<pos.count;i+=3){const P=[0,1,2].map(k=>[pos.getX(i+k),pos.getY(i+k),pos.getZ(i+k)]),area=Math.abs((P[1][0]-P[0][0])*(P[2][2]-P[0][2])-(P[2][0]-P[0][0])*(P[1][2]-P[0][2]))/2;
  const n=[(P[1][1]-P[0][1])*(P[2][2]-P[0][2])-(P[1][2]-P[0][2])*(P[2][1]-P[0][1]),(P[1][2]-P[0][2])*(P[2][0]-P[0][0])-(P[1][0]-P[0][0])*(P[2][2]-P[0][2])];assert.ok(n[1]>0,'every triangle faces up');
  for(const p of P)assert.ok(Math.abs(p[1]-(p[0]*.01+L.lift))<.004,'on the ground where it is, '+L.lift+' m over the terrain');
  if(P[0][0]<15)solid+=area;else dashed+=area;}
 assert.ok(Math.abs(solid-15*L.wide)<.05,'15 m of line '+L.wide+' m wide: '+solid.toFixed(2)+' m2');assert.ok(Math.abs(dashed-10*L.wide)<.3,'a dash and a gap of '+L.dash+' m: 10 of 20 m painted');
 assert.equal(createCycleLanes(null,ground).mesh.geometry.getAttribute('position').count,0);
});

test('Copenhagen: lane lines through the mouths and along the pieces that lead into a track; Nørre Voldgade along the station plaza\'s corner',()=>{
 const file=JSON.parse(fs.readFileSync(`${root}/cycle-lanes.json`,'utf8')),mob=JSON.parse(fs.readFileSync(`${root}/mobility.json`,'utf8')),L=file.lines;
 assert.ok(L.length>50&&L.length<200,L.length+' stretches');const len=l=>{let t=0;for(let i=0;i+3<l.p.length;i+=2)t+=Math.hypot(l.p[i+2]-l.p[i],l.p[i+3]-l.p[i+1]);return t/100;};
 const total=L.reduce((t,l)=>t+len(l),0);assert.ok(total>800&&total<2500,Math.round(total)+' m');assert.ok(L.every(l=>l.p.length>=4&&l.p.length%2===0&&l.p.every(Number.isInteger)&&len(l)>=5.9),'whole centimetres, none a scrap (6 m at least)');
 assert.ok(L.every(l=>!l.d),'none dashed: nothing is painted out in the open junction');
 // the piece of Nørre Voldgade along the plaza's corner (edge 26762, 18 m, ridden along the kerb, leading into the track's edge 26764)
 const E=mob.roads.edges,e=E[26762];assert.ok(Math.hypot(e.points[0][0]+336.6,e.points[0][1]+316.3)<.2&&mob.bikeLine[26762]==null&&mob.bikeLine[26764]!=null,'the piece and the track it leads into');
 assert.deepEqual(mob.bikeKerb[26762],[49,37,33],'the rider 0.3 m further off the kerb than on a street without a track: 1.2 m');
 const here=L.find(l=>{for(let i=0;i<l.p.length;i+=2)if(Math.hypot(l.p[i]/100+331.3,l.p[i+1]/100+317.5)<1.5)return true;return false;});assert.ok(here&&!here.d,'a solid line along it');
 // the line is left of the riders' line and not in the car's own width: between 0.9 m right of the car lane's middle and 0.7 m left of the rider
 const u=[(e.points[1][0]-e.points[0][0])/e.length,(e.points[1][1]-e.points[0][1])/e.length],off=(x,z)=>(x-e.points[0][0])*-u[1]+(z-e.points[0][1])*u[0];
 for(let i=0;i<here.p.length;i+=2){const o=off(here.p[i]/100,here.p[i+1]/100);assert.ok(o>=e.lane+.85&&o<=4.9-.65,'right of the centreline by '+o.toFixed(2));}
 // no line swerves more than the riders' line may: 1.3 m in 10 m
 const lines=mob.bikeLine.filter(Array.isArray);assert.ok(lines.every(l=>l.every((v,k)=>!k||Math.abs(v-l[k-1])<=13)));
 const py=fs.readFileSync('scripts/bike-lines.py','utf8'),main=fs.readFileSync('src/main.js','utf8'),parts=fs.readFileSync('src/main-parts.js','utf8');
 assert.match(py,/MOUTH_IN = 1\.2/);assert.match(py,/LINK, LINK_TURN = 60\.0, 30\.0/);assert.match(py,/cycle-lanes\.json/);
 assert.match(parts,/data\.cycleLanes=city\.id==='copenhagen'\?await json\(dataUrl\('cycle-lanes\.json'\)\)\.catch\(\(\)=>null\):null;/);
 assert.match(main,/if\(data\.cycleLanes\?\.lines\?\.length\)\{const c=createCycleLanes\(data\.cycleLanes,groundAt\);cityModel\.add\(c\.mesh\);/);
});

// ship201 drew the lines solid right across Nørreport's junction and across each other (the robot's helper, pictures #6 and #13 on that
// build; its count on the drawn ground: 34 pairs of crossing lines, 133 lines with no carriageway edge near). A line is kept only where
// the carriageway ends 1.75 to 5.25 m to its right (and within 3 m somewhere), on carriageway, beside no drawn track, along no car's line
// and with none of the city's own white paint within 2 m: its register had paint there already along 5 km of ours.
test('no lane line out in the open junction, and no two cross',()=>{
 const L=JSON.parse(fs.readFileSync(`${root}/cycle-lanes.json`,'utf8')).lines,seg=l=>{const o=[];for(let i=0;i+3<l.p.length;i+=2)o.push([l.p[i],l.p[i+1],l.p[i+2],l.p[i+3]]);return o;};
 const S=L.map(seg),box=L.map(l=>{const x=l.p.filter((_,i)=>i%2===0),z=l.p.filter((_,i)=>i%2);return [Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)];});
 const hit=([ax,az,bx,bz],[cx,cz,dx,dz])=>{const d=(bx-ax)*(dz-cz)-(bz-az)*(dx-cx);if(!d)return false;const t=((cx-ax)*(dz-cz)-(cz-az)*(dx-cx))/d,u=((cx-ax)*(bz-az)-(cz-az)*(bx-ax))/d;return t>=0&&t<=1&&u>=0&&u<=1;};
 let crossings=0;for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){if(box[i][0]>box[j][2]||box[j][0]>box[i][2]||box[i][1]>box[j][3]||box[j][1]>box[i][3])continue;if(S[i].some(a=>S[j].some(b=>hit(a,b))))crossings++;}
 assert.equal(crossings,0,'pairs of lines that cross');
 // the two places in Nørreport's junction where the helper saw solid lines cross, and the open middle of Frederiksborggade's mouth
 const near=(x,z,r)=>L.some(l=>{for(let i=0;i+3<l.p.length;i+=2){const ax=l.p[i]/100,az=l.p[i+1]/100,bx=l.p[i+2]/100,bz=l.p[i+3]/100,vx=bx-ax,vz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/(vx*vx+vz*vz||1)));if(Math.hypot(x-ax-vx*t,z-az-vz*t)<r)return true;}return false;});
 for(const [x,z] of [[-338.4,-307.4],[-339.9,-317.7]])assert.ok(!near(x,z,2.5),`no line through (${x}, ${z})`);
 // a point every 2.5 m at most: the trim is done every half metre and the file keeps the ends and the 2.5 m marks
 for(const l of L)for(const [ax,az,bx,bz] of seg(l))assert.ok(Math.hypot(bx-ax,bz-az)<=255,'a point every 2.5 m');
 const py=fs.readFileSync('scripts/bike-lines.py','utf8');
 assert.match(py,/LANE_EDGE, LANE_GAP, LANE_CARS, LANE_STEP, LANE_POINT, LANE_SHORT = \(1\.75, 5\.25\), 3\.0, \.8, \.5, 2\.5, 6\.0/);
 assert.match(py,/LANE_PAINT, LANE_KINK, LANE_CLOSE = 2\.0, 20\.0, 3\.0/);assert.match(py,/hard = onroad\[li\] & ~car & ~painted\[li\]/,'not where the city\'s register has paint');
 assert.match(py,/keep = hard & room & \(edge_is\[li\] != gr\.TRACK\)/,'on carriageway, in no car\'s line, the edge near, and that edge no drawn track');
 assert.ok(!/'d': 1/.test(py),'the script writes no dashed line');
});
