// Fences along the edges of parks (scripts/fences.mjs, src/copenhagen/fences.js, cities/copenhagen/fences.json).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import zlib from 'node:zlib';
import {FENCE,FENCES,ringLine,runSpan,cutSpan,crossings,placeFences,inward} from '../scripts/fences.mjs';
import {createFences,FENCE_LOOK} from '../src/copenhagen/fences.js';

const square=[[0,0],[100,0],[100,100],[0,100],[0,0]],park={id:'p',rings:[square]};
const len=pts=>pts.slice(1).reduce((t,p,i)=>t+Math.hypot(p[0]-pts[i][0],p[1]-pts[i][1]),0);

test('an outline by its length: a point along it, the nearest length to a point, its corners between two lengths',()=>{
 const l=ringLine(square);assert.equal(l.L,400);assert.deepEqual(l.at(150),[100,50]);assert.deepEqual(l.at(-10),[0,10]);assert.deepEqual(l.at(410),[10,0]);
 const p=l.project([50,-3]);assert.equal(p.s,50);assert.equal(p.d,3);
 assert.deepEqual(l.between(90,210),[[90,0],[100,0],[100,100],[90,100]]);assert.deepEqual(l.between(390,410),[[0,10],[0,0],[10,0]],'past the outline\'s start');
});

test('a run goes the shorter way round; a point off the outline gives none',()=>{
 const l=ringLine(square);assert.deepEqual(runSpan(l,[10,0],[100,60]),[10,160]);assert.deepEqual(runSpan(l,[100,60],[10,0]),[10,160],'the same stretch from either end');
 assert.deepEqual(runSpan(l,[10,0],[0,60]),[340,410],'backwards over the start');assert.equal(runSpan(l,[10,-30],[100,60]),null);
});

test('openings are cut out of a run, also one that lies over the outline\'s start',()=>{
 assert.deepEqual(cutSpan([10,160],[{s:50,half:2}],400),[[10,48],[52,160]]);assert.deepEqual(cutSpan([10,160],[{s:10,half:3}],400),[[13,160]],'a gate at the run\'s end');
 assert.deepEqual(cutSpan([340,410],[{s:5,half:2}],400),[[340,403],[407,410]]);assert.deepEqual(cutSpan([10,160],[{s:300,half:2}],400),[[10,160]]);
});

test('a footway across the outline is found once; the fence opens there, at a gate and where a house stands on the line',()=>{
 const l=ringLine(square);assert.deepEqual(crossings(l,[[[30,-5],[30,5]],[[200,200],[300,300]]]),[30]);
 const entry={place:'P',park:'p',runs:[{kind:'railing',from:[0,0],to:[100,100]}],gates:[{kind:'pillars',at:[60,0],width:4,side:2}]};
 const r=placeFences(entry,{parks:[park],paths:[[[30,-5],[30,5]],[[30.5,5],[30.5,-5]]],blocked:(x,z)=>x===100&&z>=40&&z<=60});
 assert.deepEqual(r.ways,[[30,0]],'a footway and its twin half a metre on: one opening');
 assert.deepEqual(r.rows.map(q=>[q.pts[0],q.pts.at(-1)]),[[[0,0],[28.8,0]],[[31.2,0],[56,0]],[[64,0],[100,39.5]],[[100,60.5],[100,100]]]);
 assert.ok(r.rows.every(q=>q.kind==='railing'&&q.place==='P'));assert.deepEqual(r.rows[2].pts,[[64,0],[100,0],[100,39.5]],'round the outline\'s corner');
 const gate=r.gates.find(g=>g.kind==='pillars');assert.deepEqual(gate.posts,[[58,0],[62,0]]);assert.deepEqual(gate.piers,[[56,0],[64,0]],'a lower pier 2 m to each side: the fence starts at the piers');
 assert.deepEqual(r.gates.filter(g=>g.kind==='gap').map(g=>g.posts),[[[28.8,0],[31.2,0]]]);
 // a footway through the gate is the gate's own way in, not a second opening; a park the pack does not have is said
 assert.equal(placeFences(entry,{parks:[park],paths:[[[60,-5],[60,5]]]}).ways.length,0);assert.equal(placeFences({...entry,park:'x'},{parks:[park]}).missing,'x');
 // what is left under FENCE.least between two openings is not built
 const tight=placeFences({place:'P',park:'p',runs:[{kind:'hedge',from:[0,0],to:[100,0]}],gates:[{kind:'piers',at:[50,0],width:3}]},{parks:[park],paths:[[[52.5,-5],[52.5,5]]]});
 assert.ok(tight.rows.every(q=>len(q.pts)>=FENCE.least));
});

test('a railing: posts, two rails and bars on the ground where they stand; a hedge is a block; a gate\'s pillars; all of it solid',()=>{
 const ground=(x,z)=>x*.1,f=createFences({rows:[{place:'P',kind:'railing',pts:[[0,0],[10,0],[10,5]]},{place:'P',kind:'hedge',pts:[[20,0],[30,0]]}],gates:[{place:'P',kind:'pillars',posts:[[40,0],[44,0]],piers:[[38,0],[46,0]]},{place:'P',kind:'piers',posts:[[50,0],[53,0]]},{place:'P',kind:'gap',posts:[[60,0],[62,0]]}]},ground);
 const names=f.group.children.map(m=>m.name);for(const n of ['Fence iron','Fence hedge','Fence stone'])assert.ok(names.includes(n),n);
 const L=FENCE_LOOK.railing;assert.equal(f.count.posts,7,'four panels and their five posts along 10 m, two panels and two more posts round the corner');assert.ok(Math.abs(f.count.bars-(4*(Math.round(2.5/L.bar)-1)+2*(Math.round(2.5/L.bar)-1)))<=2,f.count.bars+' bars');
 assert.equal(f.count.pillars,6,'two pillars and two piers at the big gate, two piers at the small one, nothing at a gap');
 const iron=f.group.children.find(m=>m.name==='Fence iron').geometry.attributes.position.array;let top0=-Infinity,top10=-Infinity;for(let i=0;i<iron.length;i+=3){if(Math.abs(iron[i])<.2)top0=Math.max(top0,iron[i+1]);if(Math.abs(iron[i]-10)<.2&&iron[i+2]<.2)top10=Math.max(top10,iron[i+1]);}
 assert.ok(Math.abs(top0-(L.h+.12))<.02,'the first post from the ground at 0');assert.ok(Math.abs(top10-(1+L.h+.12))<.02,'the post at 10 m from the ground a metre higher');
 const solids=f.obstacles;assert.equal(solids.filter(o=>o.kind==='fence').length,3);assert.equal(solids.filter(o=>o.kind==='gate').length,6);
 for(const o of solids){assert.equal(o.rings[0].length,4);assert.ok(o.height>1&&o.bbox[2]>=o.bbox[0]);}
 const hedge=solids.find(o=>o.bbox[0]>=19&&o.bbox[2]<=31);assert.ok(Math.abs((hedge.bbox[3]-hedge.bbox[1])-FENCE_LOOK.hedge.wide)<.01,'a hedge is as deep as it is');
 assert.equal(createFences(null,()=>0).group.children.length,0);assert.equal(createFences({rows:[{kind:'moat',pts:[[0,0],[5,0]]}]},()=>0).obstacles.length,0,'a kind the game does not know is not drawn');
});

// "you didnt add the gates to the botanical garden" (Daniel, 26 Dec 2026): the pillars stood there with nothing between them.
test('a gate has its iron leaves, standing open into the park: two between the pillars, a wicket by each pier, boards on the pillars',()=>{
 const square=[[0,0],[100,0],[100,100],[0,100],[0,0]];assert.deepEqual(inward([[58,0],[62,0]],square),[0,1],'in is toward the park');assert.deepEqual(inward([[62,0],[58,0]],square),[-0,1].map(v=>v+0),'whichever way the posts are listed');assert.deepEqual(inward([[100,40],[100,44]],square),[-1,0]);
 const placed=placeFences({place:'P',park:'p',runs:[],gates:[{kind:'pillars',at:[60,0],width:4,side:2}]},{parks:[{id:'p',rings:[square]}]});assert.deepEqual(placed.gates[0].in,[0,1],'the script writes it into the file');
 const gate={place:'P',kind:'pillars',posts:[[40,0],[44,0]],piers:[[38,0],[46,0]],in:[0,1]},small={place:'P',kind:'piers',posts:[[50,0],[53,0]],in:[0,1]};
 const f=createFences({rows:[],gates:[gate,small,{place:'P',kind:'gap',posts:[[60,0],[62,0]],in:[0,1]}]},()=>0),L=FENCE_LOOK.leaf;
 assert.equal(f.count.leaves,6,'two leaves and two wickets at the pillars, two leaves at the piers, none in a plain opening');assert.ok(f.count.bars>40);
 const iron=f.group.children.find(m=>m.name==='Fence iron'&&'#'+m.material.color.getHexString()===L.colour);assert.ok(iron,'drawn in dark iron');iron.geometry.computeBoundingBox();const b=iron.geometry.boundingBox;
 assert.ok(b.min.z>-.2,'nothing of a leaf stands out over the pavement: '+b.min.z.toFixed(2));assert.ok(b.max.z>1.2&&b.max.z<2,'they reach '+b.max.z.toFixed(2)+' m into the park');assert.ok(Math.abs(b.max.y-(L.h+.05))<.02,'the tall leaves are '+L.h+' m');
 assert.ok(b.min.x>38&&b.max.x<53.3);assert.ok(L.h<FENCE_LOOK.pillars.h&&L.wicket<L.h&&L.open>60&&L.open<90,'lower than the pillars, open but not flat against the path');
 // between the pillars the way stays open: no bar within 0.9 m of the middle of the gateway at the line itself
 const pos=iron.geometry.getAttribute('position');for(let i=0;i<pos.count;i++)assert.ok(!(Math.abs(pos.getX(i)-42)<.9&&pos.getZ(i)<.3),'the middle of the gateway is clear');
 assert.equal(f.obstacles.filter(o=>o.kind==='gate').length,6,'the pillars and piers are solid, the open leaves are not');
 const board=f.group.children.find(m=>m.name==='Fence stone'&&'#'+m.material.color.getHexString()===FENCE_LOOK.board.colour);assert.ok(board,'a dark green board on each pillar');board.geometry.computeBoundingBox();assert.ok(board.geometry.boundingBox.max.z<0,'on the street face');assert.ok(board.geometry.boundingBox.min.y>=FENCE_LOOK.board.y[0]-1e-6);
 // a gate whose inward side is not known (an old file) is drawn as before, without leaves
 assert.equal(createFences({rows:[],gates:[{place:'P',kind:'pillars',posts:[[40,0],[44,0]],piers:[[38,0],[46,0]]}]},()=>0).count.leaves,0);
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/fences.json','utf8'));for(const g of file.gates.filter(g=>g.kind!=='gap')){assert.ok(Array.isArray(g.in)&&Math.abs(Math.hypot(...g.in)-1)<.01,'every gate with leaves says which way is in');}assert.equal(file.gates.filter(g=>g.kind!=='gap').length,2);
 const corner=file.gates.find(g=>g.kind==='pillars');assert.ok(corner.in[1]<-.9,'at the corner gate the garden lies to the north');
});

test('the file: every stretch is a place of the table, off the houses, and no footway of the game runs through one',()=>{
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/fences.json','utf8')),mob=JSON.parse(fs.readFileSync('public/cities/copenhagen/mobility.json','utf8'));
 assert.ok(file.rows.length>=10);const places=new Set(FENCES.map(e=>e.place));for(const r of file.rows){assert.ok(places.has(r.place),r.place);assert.ok(FENCE_LOOK[r.kind],r.kind);assert.ok(r.pts.length>=2&&len(r.pts)>=FENCE.least-.01);}
 for(const e of FENCES){assert.ok(e.seen&&e.runs.every(r=>r.what),e.place+': each run says what was seen');assert.ok(fs.existsSync('docs/places/'+e.place.toLowerCase().replace(/ /g,'-')+'.md'),e.place+' has its page of what is there in reality');}
 const side=(o,p,q)=>(p[0]-o[0])*(q[1]-o[1])-(p[1]-o[1])*(q[0]-o[0]),cross=(a,b,c,d)=>(side(c,d,a)>0)!==(side(c,d,b)>0)&&(side(a,b,c)>0)!==(side(a,b,d)>0);
 const box=r=>{const xs=r.pts.map(p=>p[0]),zs=r.pts.map(p=>p[1]);return [Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];},boxes=file.rows.map(box);let through=0;
 for(const e of mob.walks.edges){const P=e.points;if(!P)continue;for(let k=0;k<file.rows.length;k++){const b=boxes[k];if(!P.some(p=>p[0]>=b[0]-30&&p[0]<=b[2]+30&&p[1]>=b[1]-30&&p[1]<=b[3]+30))continue;const R=file.rows[k].pts;for(let i=0;i+1<P.length;i++)for(let j=0;j+1<R.length;j++)if(cross(P[i],P[i+1],R[j],R[j+1]))through++;}}
 assert.equal(through,0,'a walker does not go through bars or a hedge');
 // the Botanical Garden's corner gate: the pillars either side of the outline's corner point, railings running off from the piers
 const gate=file.gates.find(g=>g.place==='Botanisk Have'&&g.kind==='pillars');assert.ok(gate,'the corner gate');for(const p of [...gate.posts,...gate.piers])assert.ok(Math.hypot(p[0]+160.9,p[1]+527.2)<5,'by the corner of Gothersgade and Øster Voldgade');
 assert.ok(Math.abs(Math.hypot(gate.posts[0][0]-gate.posts[1][0],gate.posts[0][1]-gate.posts[1][1])-4.2)<.3,'the gateway about 4 m');
 const rail=file.rows.filter(r=>r.place==='Botanisk Have'&&r.kind==='railing');assert.ok(rail.reduce((t,r)=>t+len(r.pts),0)>450,'railing along Gothersgade and Øster Voldgade');
 for(const pier of gate.piers)assert.ok(rail.some(r=>[r.pts[0],r.pts.at(-1)].some(q=>Math.hypot(q[0]-pier[0],q[1]-pier[1])<.05)),'a railing starts at each pier');
 assert.ok(file.rows.some(r=>r.place==='Botanisk Have'&&r.kind==='hedge'),'the hedge on Sølvgade');
});

test('the game loads the fences, draws them in today\'s city and makes them solid',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),parts=fs.readFileSync('src/main-parts.js','utf8');
 assert.match(parts,/data\.fences=city\.id==='copenhagen'\?await json\(dataUrl\('fences\.json'\)\)\.catch\(\(\)=>null\):null;/);
 assert.match(main,/if\(data\.fences\?\.rows\?\.length\)\{const f=createFences\(data\.fences,groundAt\);cityModel\.add\(f\.group\);addSolids\(f\.obstacles\);/);
 assert.match(main,/'house-colours\.json','fences\.json'[,\]]/,'fetched early with the other files');
});
