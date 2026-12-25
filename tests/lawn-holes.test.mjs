import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {lawnHole,outline,simplify,HOLES,GROW} from '../scripts/lawn-holes.mjs';

const inside=(r,x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],q=r[j];if((a[1]>z)!==(q[1]>z)&&x<a[0]+(q[0]-a[0])*(z-a[1])/(q[1]-a[1]))c=!c;}return c;};
const area=r=>{let s=0;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];s+=a[0]*b[1]-b[0]*a[1];}return Math.abs(s)/2;};

test('the outline of a block of cells, and of one with an island in it',()=>{
 const W=12,H=10,mask=new Uint8Array(W*H);for(let j=2;j<8;j++)for(let i=3;i<9;i++)mask[j*W+i]=1;mask[4*W+5]=2; // 6 by 6 with one cell of mapped ground inside
 const o=outline(mask,W,H);assert.equal(o.length,24,'the outer loop: 24 unit edges, not the island\'s four');assert.ok(Math.abs(area(o)-36)<1e-9);
 const s=simplify(o,.3);assert.equal(s.length,4,'a square has four corners');assert.ok(Math.abs(area(s)-36)<1e-9);
 const stair=[];for(let i=0;i<20;i++)stair.push([i,i],[i+1,i]);stair.push([20,20],[30,10],[20,-10]);assert.ok(simplify(stair,.9).length<=6,'a diagonal drawn in steps is one edge');
});

test('a hole in the mapped ground is a lawn; a seed in the open is refused',()=>{
 // mapped ground everywhere but a 60 by 50 m field, with a house in the field's corner and water beside it
 const field=(x,z)=>x>-30&&x<30&&z>-25&&z<25,at=(x,z)=>field(x,z)?null:['paving',.085,.58,.56,.49];
 const house=[[20,15],[30,15],[30,25],[20,25]],h={name:'t',at:[0,0],most:5000,least:1000};
 const r=lawnHole(h,{at,houses:[house]});assert.ok(!r.error,r.error);assert.ok(Math.abs(r.cells-(3000-100))<=40,r.cells+' cells');
 assert.ok(inside(r.ring,0,0)&&inside(r.ring,-29,-24),'the field');assert.ok(inside(r.ring,-30-GROW+.3,0),'grown a little under the paving round it');assert.ok(!inside(r.ring,-34,0));assert.ok(r.ring.length<=10,'straight edges: '+r.ring.length+' corners');
 assert.match(lawnHole({...h,at:[100,100]},{at}).error,/mapped ground/);assert.match(lawnHole({...h,most:500},{at}).error,/larger than/);assert.match(lawnHole({...h,least:4000},{at}).error,/only/);
 assert.match(lawnHole(h,{at:()=>null}).error,/out of reach|larger than/,'no ground mapped at all: not a hole');
});

// Daniel, 25 Dec, on the drill ground by Rosenborg: "in reality there are military barracks there and it's a park not concrete".
test('Copenhagen: the drill ground by Rosenborg is a lawn inside its service road',()=>{
 const f=JSON.parse(fs.readFileSync('public/cities/copenhagen/landcover.json','utf8'));assert.equal(f.polygons.length,HOLES.length);assert.equal(f.notes[0].name,'Rosenborg Eksercerplads');
 const ring=f.polygons[0][0];assert.ok(f.notes[0].m2>8000&&f.notes[0].m2<11000,f.notes[0].m2+' m2');assert.ok(Math.abs(area(ring)-f.notes[0].m2)<2);
 assert.ok(inside(ring,12,-534)&&inside(ring,-20,-540)&&inside(ring,30,-520),'the field');assert.ok(!inside(ring,82,-646),'not the castle');assert.ok(!inside(ring,100,-500),'not Kongens Have');assert.ok(!inside(ring,-60,-600),'not the barracks');
 const main=fs.readFileSync('src/main.js','utf8');assert.match(main,/createLandcover\(landcoverData\)/);
});
