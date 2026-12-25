import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {postPlace,signalPosts,POST} from '../scripts/signal-posts.mjs';

// One signal post for each way into a signalled junction, on the paving beside its stop (Daniel, 25 Dec 2026, at
// Nørreport's metro island: "they are too many and dont make sense. we should have one for bikes one for cars").
// A straight street running +x: the lane's middle at z=0, carriageway to |z|<3.5, a cycle track to z=5.5 on the
// right (offset>0 is +z here), paving beyond; on the left a median of paving from z=-3.5 to -5.5, then the other way's road.
const point=(e,s,o=0)=>({x:e.x0+s,z:o,heading:1.57});
const street=(x,z)=>{const a=Math.abs(z);return z>=0?(a<3.5?'road':a<5.5?'track':'paving'):(a<3.5?'road':a<5.5?'paving':'road');};
const edge=(signal,x0=0,length=60)=>({signal,x0,length,stopGap:4,lane:0});

test('the post stands on the paving past the cycle track, a little in from its edge, before the stop',()=>{
 const p=postPlace(edge(1),{point,kind:street});assert.ok(p);assert.equal(p.side,1,'on the right');assert.ok(Math.abs(p.z-(5.5+POST.in))<.3,'past the cycle track ('+p.z+')');assert.ok(p.x<=60-4-POST.back[0]+.01&&p.x>60-4-POST.back[2]-.01,'beside the stop');assert.equal(p.heading,1.57);
});
test('no paving on the right: the median on the left; none at all: no post',()=>{
 const noRight=(x,z)=>z>=0?'road':street(x,z),p=postPlace(edge(1),{point,kind:noRight});assert.ok(p&&p.side===-1&&p.z<-3.5&&p.z>-5.5,'on the median');
 assert.equal(postPlace(edge(1),{point,kind:()=>'road'}),null);assert.equal(postPlace(edge(1),{point,kind:()=>null}),null);
 assert.equal(postPlace(edge(1),{point,kind:()=>'paving'}),null,'paving all round: the lane is not in a carriageway here');
 const sliver=(x,z)=>z>=5.5&&z<5.8?'paving':z>=0?(z<3.5?'road':z<5.5?'track':'road'):'road';assert.equal(postPlace(edge(1),{point,kind:sliver}),null,'a sliver of paving is no place for a post');
 const house=(x,z)=>z>5.6;assert.equal(postPlace(edge(1),{point,kind:(x,z)=>z<0?'road':street(x,z),blocked:house}),null,'nor a house wall');
});
test('one post for each way in: two lanes of one street share it, the street across has its own',()=>{
 const across=(e,s,o=0)=>e.turn?{x:o,z:e.x0+s,heading:0}:point(e,s,o),kind=(x,z)=>Math.abs(x)<200&&Math.abs(z)<200?(Math.abs(z)>6&&Math.abs(x)>6?'paving':Math.abs(z)<3.5||Math.abs(x)<3.5?'road':'track'):null;
 const edges=[{...edge(7,-70,60)},{...edge(7,-70,60)},{...edge(7,-70,60),turn:true},{signal:-1,x0:0,length:60,lane:0},{...edge(8,-70,3)}];
 const r=signalPosts(edges,{point:across,kind});assert.equal(r.posts.length,2);assert.equal(r.ways,2);assert.equal(r.none,0);assert.ok(r.posts.every(p=>p[3]===7&&p.length===4));
});
test('Copenhagen: the file, and the game reads it',()=>{
 const f=JSON.parse(fs.readFileSync('public/cities/copenhagen/signal-posts.json','utf8')),m=JSON.parse(fs.readFileSync('public/cities/copenhagen/mobility.json','utf8'));
 assert.ok(m.roads.edges.some(e=>e.signal>=0));assert.ok(f.posts.length>1200&&f.posts.length<3000,f.posts.length+' posts (the photographs gave 2,821 traffic lights and 1,525 walk signals)');
 const served=new Set(f.posts.map(p=>p[3]));assert.ok(served.size>=440,served.size+' signalled junctions have a post (457 in the graph the game drives on)');assert.ok(f.posts.every(p=>p.length===4&&p.every(Number.isFinite)));
 const grid=new Map();let close=0;for(const [x,z] of f.posts){const k=Math.floor(x/2)+','+Math.floor(z/2);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const q of grid.get((Math.floor(x/2)+i)+','+(Math.floor(z/2)+j))||[])if(Math.hypot(q[0]-x,q[1]-z)<1.2)close++;(grid.get(k)||grid.set(k,[]).get(k)).push([x,z]);}
 assert.ok(close<f.posts.length*.02,close+' posts within 1.2 m of another: no forest of posts on one spot');
 {const near=f.posts.filter(([x,z])=>Math.hypot(x+270,z+402)<6);assert.ok(near.length<=2,near.length+' posts on the metro island at Nørreport, where four stood');}
 const main=fs.readFileSync('src/main.js','utf8'),furn=fs.readFileSync('src/main-furniture.js','utf8'),life=fs.readFileSync('src/street-life.js','utf8');
 assert.match(main,/data\.signalPosts=\(await json\(dataUrl\('signal-posts\.json'\)\)\.catch\(\(\)=>null\)\)\?\.posts\|\|null;/);assert.match(main,/bikeSignals:city\.id==='copenhagen',signalPosts:data\.signalPosts,/);assert.match(main,/'annexes\.json','signal-posts\.json'[,\]]/,'fetched ahead with the other era\'s files');
 assert.match(furn,/if\(data\.signalPosts\?\.length\)\{const n=mapped\.items\.length;mapped\.items=mapped\.items\.filter\(it=>it\.k!=='traffic-light'&&it\.k!=='crossing-light'\);/,'the photographs\' signal heads are left out where the rule\'s posts are there');
 assert.match(life,/if\(bikeSignals\)\{signalPosts\.add\(bikeHousing/,'a small head for the cycle track on each post');assert.match(life,/growLamps\(signalObjects\.length\*\(bikeSignals\?6:3\)\)/);assert.match(life,/if\(setPosts\?\.length\)\{if\(initial\)\{/);
});
