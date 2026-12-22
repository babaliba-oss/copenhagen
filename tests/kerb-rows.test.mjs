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
 assert.ok(total>735e3&&total<800e3,`${Math.round(total/1000)} km of kerb (712 km on the register's own lines)`);
 const src=readFileSync(new URL('../scripts/kerb-rows.py',import.meta.url),'utf8');
 assert.match(src,/MOVE, PROBE, FAR, JUMP, NEAR, SMOOTH = 3\.0, \.25, 1\.5, \.6, \.9, \.08/,'moved up to 3 m, only where the asphalt runs on 1.5 m further on the other side, not within 0.9 m of a row');
});
