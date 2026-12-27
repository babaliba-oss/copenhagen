// Fences along the edges of parks (scripts/fences.mjs, src/copenhagen/fences.js, cities/copenhagen/fences.json).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import zlib from 'node:zlib';
import {FENCE,FENCES,ringLine,runSpan,cutSpan,crossings,placeFences,inward} from '../scripts/fences.mjs';
import {createFences,FENCE_LOOK,clearOfFences,FENCE_CLEAR,FENCE_KINDS} from '../src/copenhagen/fences.js';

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
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/fences.json','utf8'));for(const g of file.gates.filter(g=>g.kind!=='gap')){assert.ok(Array.isArray(g.in)&&Math.abs(Math.hypot(...g.in)-1)<.01,'every gate with leaves says which way is in');}assert.equal(file.gates.filter(g=>g.kind!=='gap').length,6,'two at the Botanical Garden, four at Ørstedsparken');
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

// Ørstedsparken lay open to the kerb on every side (the survey robot's pictures of Nørre Farimagsgade, 27 Dec 2026).
test('Ørstedsparken: a low railing on its three street sides, a gate at each corner, none where houses or nothing was seen',()=>{
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/fences.json','utf8')),rows=file.rows.filter(r=>r.place==='Ørstedsparken'),gates=file.gates.filter(g=>g.place==='Ørstedsparken');
 assert.ok(rows.length>=5&&rows.every(r=>r.kind==='low-railing'),'the black iron railing, nothing else');
 const total=rows.reduce((t,r)=>t+len(r.pts),0);assert.ok(total>700&&total<850,Math.round(total)+' m'); // 781 m of an outline of 1,090 m
 // along a side: the share of the straight line between two corner points that has a row within 3 m
 const near=(p,r)=>r.pts.slice(1).some((b,i)=>{const a=r.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l2));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t)<3;});
 const share=(a,b)=>{let hit=0;const n=60;for(let i=0;i<=n;i++){const p=[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n];if(rows.some(r=>near(p,r)))hit++;}return hit/(n+1);};
 assert.ok(share([-734.1,-45],[-614,-321.1])>.95,'Nørre Farimagsgade');assert.ok(share([-445.4,-186.3],[-635.3,74.1])>.95,'Nørre Voldgade');assert.ok(share([-598.5,-325.1],[-558,-296.4])>.9,'Ahlefeldtsgade as far as the way in');
 assert.equal(share([-640,70.2],[-707,38.5]),0,'the south-west end: houses, no fence');assert.equal(share([-503.4,-254.7],[-475.6,-240.4]),0,'the north-east end beyond the way in: not seen, not guessed');
 const piers=gates.filter(g=>g.kind==='piers');assert.equal(piers.length,4);
 for(const c of [[-748.9,3.3],[-606.3,-323.1],[-438.1,-207.2],[-642.6,75.5]]){const g=piers.find(g=>Math.hypot((g.posts[0][0]+g.posts[1][0])/2-c[0],(g.posts[0][1]+g.posts[1][1])/2-c[1])<1.5);assert.ok(g,'a gate at the corner '+c);
  const mid=[(g.posts[0][0]+g.posts[1][0])/2,(g.posts[0][1]+g.posts[1][1])/2],to=[-590-mid[0],-120-mid[1]];assert.ok(g.in[0]*to[0]+g.in[1]*to[1]>0,'its leaves open toward the middle of the park');
  for(const post of g.posts)assert.ok(rows.some(r=>[r.pts[0],r.pts.at(-1)].some(q=>Math.hypot(q[0]-post[0],q[1]-post[1])<.05)),'the railing runs up to each pier');}
 // the footway of the game that goes in at the west corner passes between the piers, a good metre from each
 const mob=JSON.parse(fs.readFileSync('public/cities/copenhagen/mobility.json','utf8')),west=piers.find(g=>Math.hypot(g.posts[0][0]+748.9,g.posts[0][1]-3.3)<2);let through=0;
 for(const e of mob.walks.edges){const P=e.points;if(!P)continue;for(const p of P)if(Math.hypot(p[0]+748.9,p[1]-3.3)<1){through++;for(const post of west.posts)assert.ok(Math.hypot(p[0]-post[0],p[1]-post[1])>1,'clear of the pier');}}
 assert.ok(through>0,'a footway goes in there');
 const entry=FENCES.find(e=>e.place==='Ørstedsparken');assert.equal(entry.park,'osm-way-3098756');assert.match(entry.seen,/street views/);
 // the corner gateways are pale stone, their gate piers a good 2 m high: the file says so and the game draws it
 for(const g of piers){assert.equal(g.stone,'#b9b3a4');assert.equal(g.high,2.2);}assert.ok(file.gates.filter(g=>g.place==='Botanisk Have').every(g=>!('stone' in g)&&!('high' in g)),'the Botanical Garden\'s gates as they were');
 const drawn=createFences({rows:[],gates:[{place:'P',kind:'piers',posts:[[0,0],[2.6,0]],in:[0,1],stone:'#b9b3a4',high:2.2},{place:'P',kind:'piers',posts:[[10,0],[13,0]],in:[0,1]}]},()=>0);
 const pale=drawn.group.children.find(m=>m.name==='Fence stone'&&'#'+m.material.color.getHexString()==='b9b3a4'.replace(/^/,'#')),dark=drawn.group.children.find(m=>m.name==='Fence stone'&&'#'+m.material.color.getHexString()===FENCE_LOOK.piers.stone);
 assert.ok(pale&&dark,'each gate in its own stone');pale.geometry.computeBoundingBox();dark.geometry.computeBoundingBox();
 assert.ok(Math.abs(pale.geometry.boundingBox.max.y-(2.2+FENCE_LOOK.piers.cap))<.02,'2.2 m and its cap');assert.ok(Math.abs(dark.geometry.boundingBox.max.y-(FENCE_LOOK.piers.h+FENCE_LOOK.piers.cap))<.02,'the short piers as before');
 assert.ok(pale.geometry.boundingBox.max.x<4&&dark.geometry.boundingBox.min.x>9);assert.equal(drawn.obstacles.filter(o=>o.kind==='gate'&&Math.abs(o.height-2.2)<.01).length,2,'the tall piers are solid to their own height');
});

test('the game loads the fences, draws them in today\'s city and makes them solid',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),parts=fs.readFileSync('src/main-parts.js','utf8');
 assert.match(parts,/data\.fences=city\.id==='copenhagen'\?await json\(dataUrl\('fences\.json'\)\)\.catch\(\(\)=>null\):null;/);
 assert.match(main,/if\(data\.fences\?\.rows\?\.length\)\{const f=createFences\(data\.fences,groundAt\);cityModel\.add\(f\.group\);addSolids\(f\.obstacles\);/);
 assert.match(main,/'house-colours\.json','fences\.json'[,\]]/,'fetched early with the other files');
});

// Check pictures of 27 Dec 2026: the bars of Ørstedsparken's new railing went through a mapped bin on Nørre Farimagsgade, and a bench
// stood in the way through the north gate. The mapped benches and bins come from photographs, a metre either way.
test('street furniture in a railing\'s bars is set clear of them on the street\'s side; in a gateway\'s way it is left out',()=>{
 // a park fenced on three sides of a square, a gate in the fourth; the middle of its railings is inside it
 const file={rows:[{place:'p',pts:[[0,0],[100,0],[100,100],[0,100]]}],gates:[{place:'p',posts:[[0,48],[0,52]]}]};
 const items=[{k:'bin',x:50,z:.2},{k:'bench',x:99.9,z:40},{k:'bin',x:50,z:-.3},{k:'bench',x:50,z:1},{k:'lamp',x:50,z:0},{k:'bench',x:1,z:50},{k:'bike-rack',x:30,z:100.1}];
 const c=clearOfFences(items,file);assert.equal(c.moved,4);assert.equal(c.dropped,1);assert.equal(c.items.length,6);
 const at=k=>[c.items[k].x,c.items[k].z];assert.deepEqual(at(0),[50,-.55],'from just inside the bars out to the street');assert.deepEqual(at(1),[100.55,40]);assert.deepEqual(at(2),[50,-.55],'from just outside too');
 assert.deepEqual(at(3),[50,1],'a metre inside the park: a bench in the park');assert.deepEqual(at(4),[50,0],'a lamp is no bench');assert.deepEqual(at(5),[30,100.55]);assert.ok(!c.items.some(it=>it.x===1&&it.z===50),'the bench in the gateway is gone');
 assert.deepEqual(FENCE_CLEAR,{row:.35,stand:.55,gate:1.6});assert.deepEqual(clearOfFences([{k:'bin',x:0,z:0}],null),{items:[{k:'bin',x:0,z:0}],moved:0,dropped:0});
 const real=JSON.parse(fs.readFileSync('public/cities/copenhagen/fences.json','utf8')),all=JSON.parse(fs.readFileSync('public/cities/copenhagen/furniture.json','utf8')).items.map(it=>({...it}));
 const was=all.map(it=>[it.x,it.z]),r=clearOfFences(all,real);assert.ok(r.moved>=8&&r.moved<40,`set clear in Copenhagen: ${r.moved}`);assert.ok(r.dropped>=1&&r.dropped<6,`left out: ${r.dropped}`);
 const bin=r.items.find(it=>it.k==='bin'&&Math.hypot(it.x+646.5,it.z+250.6)<1.2);assert.ok(bin,'the bin on Nørre Farimagsgade stays');
 const seg=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz||1,k=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l2));return Math.hypot(a[0]+dx*k-x,a[1]+dz*k-z);};
 assert.ok(FENCE_KINDS.test('junction-box')&&FENCE_KINDS.test('bench')&&!FENCE_KINDS.test('lamp')&&!FENCE_KINDS.test('sign'),'what has a body; a post may stand at the bars');
 for(const it of r.items){if(!FENCE_KINDS.test(it.k))continue;let d=9;for(const row of real.rows)for(let i=0;i+1<row.pts.length;i++)d=Math.min(d,seg(it.x,it.z,row.pts[i],row.pts[i+1]));assert.ok(d>=FENCE_CLEAR.row-.02,`${it.k} at ${it.x},${it.z} stands ${d.toFixed(2)} m from the bars`);}
 assert.ok(!r.items.some(it=>it.k==='bench'&&Math.hypot(it.x+606.3,it.z+324.6)<.5),'the bench in the way through the north gate is left out');
 // the street's side: Nørre Farimagsgade lies north-west of Ørstedsparken, so the bin moved away from the park's middle
 const before=was[all.indexOf(bin)]??null,mid=[-590,-110];if(before)assert.ok(Math.hypot(bin.x-mid[0],bin.z-mid[1])>Math.hypot(before[0]-mid[0],before[1]-mid[1]));
 const src=fs.readFileSync('src/main-furniture.js','utf8');assert.match(src,/const c=clearOfFences\(mapped\.items,data\.fences\);mapped\.items=c\.items;/);
});
