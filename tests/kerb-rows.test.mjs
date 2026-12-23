import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {drawnGround} from '../scripts/drawn-ground.mjs';

// The kerbstones' rows against the ground the game draws (scripts/kerb-rows.py, city.pack kerbs). A row belongs where the
// ground changes across it. Until 2026-12-22 a registered kerb line that ran through drawn asphalt (the drawn road is wider
// than the register's: 108 km of line) got no stones, so a street's row stopped and started again; now those rows lie on
// the drawn road's own edge (35 km of them: the rest had a row within 0.9 m already, or no edge within 3 m on one side).
const dir=new URL('../public/cities/copenhagen/',import.meta.url),unzip=b=>b[0]===31&&b[1]===139?gunzipSync(b):b;
const rows=JSON.parse(unzip(readFileSync(new URL('city.pack',dir)))).kerbs,ground=drawnGround(dir.pathname);
const pieces=function*(r){let x=r[0]/100,z=r[1]/100;for(let i=2;i<r.length;i+=2){const ax=x,az=z;x+=r[i]/100;z+=r[i+1]/100;yield [ax,az,x,z];}};
const near=(px,pz)=>{let best=Infinity;for(const r of rows)for(const [ax,az,bx,bz] of pieces(r)){const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz||1)));best=Math.min(best,Math.hypot(ax+dx*t-px,az+dz*t-pz));}return best;};

test('the drawn ground changes across the rows: no stones with asphalt on both sides',()=>{
 let n=0,change=0,asphalt=0;
 rows.forEach((r,i)=>{if(i%4)return;for(const [ax,az,bx,bz] of pieces(r)){const dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz);if(l<.5)continue;const nx=-dz/l*.6,nz=dx/l*.6;
  for(let s=.5;s<l;s+=2){const x=ax+dx*s/l,z=az+dz*s/l,a=ground(x+nx,z+nz),b=ground(x-nx,z-nz);n++;if(a!==b)change++;else if(a==='road')asphalt++;}}});
 assert.ok(n>60000,`${n} points looked up`);
 assert.ok(change/n>.96,`${(change/n*100).toFixed(1)}% of the rows have another surface on each side`);
 assert.ok(asphalt/n<.012,`${(asphalt/n*100).toFixed(2)}% lie in the asphalt`);
});

test('where the register\'s kerb line runs through drawn asphalt the row is on the drawn road\'s edge',()=>{
 // four streets near the centre where the row stopped for 44 to 79 m: the middle of each added row
 for(const [x,z] of [[149.5,-113.2],[587.9,-1002.1],[749.2,-846.1],[1048.6,158.8]])assert.ok(near(x,z)<.3,`a row at ${x}, ${z}`);
 let total=0;for(const r of rows)for(const [ax,az,bx,bz] of pieces(r))total+=Math.hypot(bx-ax,bz-az);
 assert.ok(total>1000e3&&total<1180e3,`${Math.round(total/1000)} km of kerb (712 km on the register's own lines, 35 km moved to the drawn edge, 347 km along the drawn edge where the register has no line)`);
 const src=readFileSync(new URL('../scripts/kerb-rows.py',import.meta.url),'utf8');
 assert.match(src,/MOVE, PROBE, FAR, JUMP, NEAR, SMOOTH = 3\.0, \.25, 1\.5, \.6, \.9, \.08/,'moved up to 3 m, only where the asphalt runs on 1.5 m further on the other side, not within 0.9 m of a row');
});

// Daniel, 2026-12-23, of his phone: "some curbs are uneven", with a raised row across a street's mouth in the Potato Rows.
// The register covers Københavns Kommune's public streets: 38% of the drawn road edge (private common roads, yards, all of
// Frederiksberg) had no stones, so a street's kerb stopped part-way. Now the row follows the drawn edge itself there, and
// every row is open where a traffic lane's path crosses it.
test('streets the register does not cover have kerbstones along the drawn road edge',()=>{
 // Frederiksberg (no lines in the city's copy of the register): the middle of a street's side, and a yard road off it
 for(const [x,z] of [[-1619.6,145.9],[-1614.7,112.5],[-1664.3,83.9],[-1584.2,192.2],[-2101.1,-300.9],[-1905.5,598.2]])assert.ok(near(x,z)<.4,`a row at ${x}, ${z} in Frederiksberg`);
 const src=readFileSync(new URL('../scripts/kerb-rows.py',import.meta.url),'utf8');
 assert.match(src,/EDGE_NEAR, EDGE_GAP, EDGE_SMOOTH, EDGE_TOL = 1\.0, 1\.0, 7, \.1/,'not within a metre of a row that is there already');
 assert.match(src,/cv2\.MORPH_OPEN, k5/,'strips under about a metre wide are passed over on both sides');
});

test('no kerbstones lie across a traffic lane',()=>{
 const mob=JSON.parse(readFileSync(new URL('mobility.json',dir)));let crossed=0,checked=0;
 // every 9th lane: its path at the lane offset against the rows near it (rows by 40 m cell)
 const C=40,cells=new Map();rows.forEach((r,i)=>{for(const [ax,az,bx,bz] of pieces(r))for(let cx=Math.floor(Math.min(ax,bx)/C);cx<=Math.floor(Math.max(ax,bx)/C);cx++)for(let cz=Math.floor(Math.min(az,bz)/C);cz<=Math.floor(Math.max(az,bz)/C);cz++){const k=cx+','+cz;let l=cells.get(k);if(!l)cells.set(k,l=[]);l.push([ax,az,bx,bz]);}});
 const hit=(p,q,a,b,c,d)=>{const o=(ax,az,bx,bz,cx,cz)=>(bx-ax)*(cz-az)-(bz-az)*(cx-ax);const d1=o(a,b,c,d,p[0],p[1]),d2=o(a,b,c,d,q[0],q[1]),d3=o(p[0],p[1],q[0],q[1],a,b),d4=o(p[0],p[1],q[0],q[1],c,d);return d1*d2<0&&d3*d4<0;};
 mob.roads.edges.forEach((e,i)=>{if(i%9||e.crossing||e.points.length<2)return;const off=e.lane||0,P=e.points;
  for(let k=0;k+1<P.length;k++){const dx=P[k+1][0]-P[k][0],dz=P[k+1][1]-P[k][1],l=Math.hypot(dx,dz);if(l<.3)continue;const nx=-dz/l*off,nz=dx/l*off,p=[P[k][0]+nx,P[k][1]+nz],q=[P[k+1][0]+nx,P[k+1][1]+nz];checked++;
   const seen=new Set();for(let cx=Math.floor(Math.min(p[0],q[0])/C);cx<=Math.floor(Math.max(p[0],q[0])/C);cx++)for(let cz=Math.floor(Math.min(p[1],q[1])/C);cz<=Math.floor(Math.max(p[1],q[1])/C);cz++)for(const s of cells.get(cx+','+cz)||[]){if(seen.has(s))continue;seen.add(s);if(hit(p,q,...s))crossed++;}}});
 assert.ok(checked>4000,`${checked} pieces of lane checked`);
 assert.ok(crossed<=checked*.0015,`${crossed} places where a row lies across a lane's path (721 rows did before the cut; what is left is a lane's own corner cut short by its offset)`);
 assert.match(readFileSync(new URL('../scripts/kerb-rows.py',import.meta.url),'utf8'),/LANE_CUT = 1\.7/);
});

// "that circulation sign is sitting on a concrete square" (Daniel, 2026-12-23, of the junction by Søtorvet): a 3 m2 gap between
// road polygons in the middle of the junction stayed pale because a no-left-turn sign stood on it, and the sign stood there
// because kk-signs.py had moved it 1.5 m to the nearest paving. What a script put on a piece no longer keeps it (surface-fill.py).
test('a gap in the asphalt is not kept pale by a sign that was moved onto it',()=>{
 for(const [x,z] of [[-674.3,-683.3],[391,402],[1010,888.4]])assert.equal(ground(x,z),'road',`asphalt at ${x}, ${z}`);
 const items=JSON.parse(readFileSync(new URL('furniture.json',dir))).items,sign=items.find(i=>i.k==='sign'&&Math.abs(i.x+674.06)<.1&&Math.abs(i.z+682.45)<.1);
 assert.ok(sign&&sign.rd===1,'the sign in the middle of the junction is flagged as standing in the road, and the game leaves it out');
 const src=readFileSync(new URL('../scripts/surface-fill.py',import.meta.url),'utf8');
 assert.match(src,/if i\.get\('src'\) != 'kk-roadworks' and not i\.get\('moved'\)/,'roadworks barriers and moved items do not count as standing on a piece');
});
