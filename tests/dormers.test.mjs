import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createModelledBuilding} from '../src/building-detail.js';

// A gabled wing (eaves 10 m, ridge 14 m along x) as loose triangles, every one wound to face away from the wing's middle.
function wing(x0,x1,out){
 const z0=0,z1=10,zr=5,e=10,r=14,mid=[(x0+x1)/2,6,zr];
 const tri=(a,b,c)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
  const away=n[0]*(a[0]-mid[0])+n[1]*(a[1]-mid[1])+n[2]*(a[2]-mid[2])>0;for(const p of away?[a,b,c]:[a,c,b])out.push(p[0],p[1],p[2],0,0);};
 const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
 quad([x0,0,z0],[x1,0,z0],[x1,e,z0],[x0,e,z0]);quad([x0,0,z1],[x1,0,z1],[x1,e,z1],[x0,e,z1]); // long walls
 for(const x of [x0,x1]){quad([x,0,z0],[x,0,z1],[x,e,z1],[x,e,z0]);tri([x,e,z0],[x,e,z1],[x,r,zr]);} // gable ends
 quad([x0,e,z0],[x1,e,z0],[x1,r,zr],[x0,r,zr]);quad([x0,e,z1],[x1,e,z1],[x1,r,zr],[x0,r,zr]); // the two pitches
}

test('dormers stand on the roof, not in the air between two wings of one part',()=>{
 const v=[];wing(0,20,v);wing(50,70,v); // one part, two wings in line: their pitches lie on the same two planes
 const array=new Float32Array(v),part={id:'kk-osm-way-1',bbox:[0,0,70,10],height:14,start:0,count:array.length/5,texture:null,color:[.61,.31,.23],roofColor:[.54,.24,.17]};
 const {meshes}=createModelledBuilding(array,part,null,null);
 let overYard=0,onWings=0;
 for(const m of meshes){const p=m.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);if(y<10.3)continue;if(x>21&&x<49)overYard++;else onWings++;}}
 assert.equal(overYard,0,'nothing is built over the yard');
 // and the wings still get their dormers: the pitches alone are 24 vertices, a dormer adds well over a hundred
 assert.ok(onWings>400,`dormers on the wings (${onWings} vertices over the eaves)`);
});

// The house that showed it: the 195 m block by Langebro (one part of the city model). Its roofs lie metres apart behind
// one another under one plane key, and a dormer set on the first triangle's plane hung in the sky over the shed in its
// yard, 8 m from any roof (Daniel's "floating building", 2026-12-23).
test('no dormer of the block by Langebro hangs over its yard',()=>{
 const dir=new URL('../public/cities/copenhagen/',import.meta.url),index=JSON.parse(readFileSync(new URL('buildings3d-index.json',dir)));
 const tile=index.tiles.find(t=>t.parts.some(p=>p.id==='kk-osm-way-40523382')),part=tile.parts.find(p=>p.id==='kk-osm-way-40523382');
 const b=gunzipSync(readFileSync(new URL(tile.file,dir))),array=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 const {meshes}=createModelledBuilding(array,part,null,null);let inAir=0,all=0;
 for(const m of meshes){const p=m.geometry.attributes.position;all+=p.count;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(x>490&&x<502&&y>9&&z>941&&z<950)inAir++;}}
 assert.ok(all>100000,'the block is built');assert.equal(inAir,0,'nothing in the air over the shed at 497, 945');
});
