// Fences along the edges of parks (scripts/fences.mjs, src/copenhagen/fences.js, cities/copenhagen/fences.json).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import zlib from 'node:zlib';
import {FENCE,FENCES,ringLine,openLine,runSpan,cutSpan,crossings,placeFences,inward,inwardTo} from '../scripts/fences.mjs';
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
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/fences.json','utf8'));for(const g of file.gates.filter(g=>g.kind!=='gap')){assert.ok(Array.isArray(g.in)&&Math.abs(Math.hypot(...g.in)-1)<.01,'every gate with leaves says which way is in');}assert.equal(file.gates.filter(g=>g.kind!=='gap').length,12,'two at the Botanical Garden, four at Ørstedsparken, three at Kongens Have, three at Sankt Petri');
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
test('Ørstedsparken: a low railing on its street sides and along Israels Plads, a gate at each corner, none where houses stand',()=>{
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/fences.json','utf8')),rows=file.rows.filter(r=>r.place==='Ørstedsparken'),gates=file.gates.filter(g=>g.place==='Ørstedsparken');
 assert.ok(rows.length>=5&&rows.every(r=>r.kind==='low-railing'),'the black iron railing, nothing else');
 const total=rows.reduce((t,r)=>t+len(r.pts),0);assert.ok(total>900&&total<990,Math.round(total)+' m'); // 944 m of an outline of 1,090 m (781 m before the north-east end had its railing)
 // along a side: the share of the straight line between two corner points that has a row within 3 m
 const near=(p,r)=>r.pts.slice(1).some((b,i)=>{const a=r.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l2));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t)<3;});
 const share=(a,b)=>{let hit=0;const n=60;for(let i=0;i<=n;i++){const p=[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n];if(rows.some(r=>near(p,r)))hit++;}return hit/(n+1);};
 assert.ok(share([-734.1,-45],[-614,-321.1])>.95,'Nørre Farimagsgade');assert.ok(share([-445.4,-186.3],[-635.3,74.1])>.95,'Nørre Voldgade');assert.ok(share([-598.5,-325.1],[-558,-296.4])>.9,'Ahlefeldtsgade as far as the way in');
 assert.equal(share([-640,70.2],[-707,38.5]),0,'the south-west end: houses, no fence');// the north-east end along the street Israels Plads ("for the park next to isral plads there are fences there too", Daniel, 27 Dec 2026): straight along the square, on to the east corner by Linnésgade, round the bays between; open where the game's footway goes in
 assert.ok(share([-526.4,-270.5],[-503.4,-254.7])>.95,'straight along the square');assert.ok(share([-475.6,-240.4],[-439.5,-215.3])>.9,'the Linnésgade end, up to the east corner gate');
 for(const q of [[-549.8,-292.7],[-538.1,-287.1],[-529.3,-282.9],[-496.9,-257.3]])assert.ok(rows.some(r=>near(q,r)),'round the bay at '+q);
 for(const way of [[-557.09,-295.76],[-492.87,-255.69]])assert.ok(!rows.some(r=>r.pts.some(q=>Math.hypot(q[0]-way[0],q[1]-way[1])<1)),'open at the footway '+way);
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

// Enclosures that are not a park's outline, and walls (27 Dec 2026: Sankt Petri's churchyard lay open to Larslejsstræde, where a brick
// wall 3.5 m high stands between the house at number 2 and the burial chapel; the lawn's own outline does not reach the house).
test('a line that is not closed: no way round it; a wall on it from house to house, an arched doorway where the footway goes in',()=>{
 const l=openLine([[0,0],[10,0],[10,20]]);assert.equal(l.L,30);assert.ok(l.open);assert.deepEqual(l.at(15),[10,5]);assert.deepEqual(l.at(-4),[0,0],'held at its start');assert.deepEqual(l.at(99),[10,20],'and at its end');
 assert.deepEqual(l.project([12,5]),{s:15,d:2});assert.deepEqual(l.between(5,25),[[5,0],[10,0],[10,15]]);
 assert.deepEqual(runSpan(l,[10,18],[1,0]),[1,28],'a run is the stretch between its two points, whichever is named first');
 assert.deepEqual(cutSpan([0,30],[{s:1,half:2}],Infinity),[[3,30]],'an opening at the start takes nothing off the far end');assert.deepEqual(cutSpan([0,30],[{s:29,half:2}],Infinity),[[0,27]]);
 assert.deepEqual(crossings(l,[[[5,-3],[5,3]],[[5,10],[-5,10]]]),[5],'the line from its last point back to its first is not part of it');
 assert.deepEqual(inwardTo([[0,0],[4,0]],[2,9]),[0,1]);assert.deepEqual(inwardTo([[4,0],[0,0]],[2,9]),[-0,1].map(v=>v+0));assert.deepEqual(inwardTo([[0,0],[0,4]],[-7,2]),[-1,0]);
 // houses at both ends (blocked within 6 cm of x<0 and x>40): the wall meets them; a footway at x=20 goes in under an arch
 const entry={place:'Y',line:[[0,0],[40,0]],inside:[20,30],runs:[{kind:'wall',from:[0,0],to:[40,0],high:3.5,colour:'#7f4b3b',coping:'#9a4a32',abut:true,what:'w'}],gates:[{kind:'arch',at:[20,.2],width:1.5,high:3.5,colour:'#7f4b3b',what:'a'}]};
 const r=placeFences(entry,{parks:[],paths:[[[20,-5],[20,5]]],blocked:(x,z,reach)=>x-reach<0||x+reach>40});
 assert.equal(r.missing,undefined,'no park is asked for');assert.equal(r.rows.length,2);assert.deepEqual(r.ways,[],'the footway is the doorway\'s own');
 assert.ok(r.rows[0].pts[0][0]<=.2&&Math.abs(r.rows[0].pts.at(-1)[0]-19.25)<.01,'from the first house to the doorway: '+JSON.stringify(r.rows[0].pts));assert.ok(Math.abs(r.rows[1].pts[0][0]-20.75)<.01&&r.rows[1].pts.at(-1)[0]>=39.8,'and on to the second house');
 for(const q of r.rows){assert.equal(q.high,3.5);assert.equal(q.colour,'#7f4b3b');assert.equal(q.coping,'#9a4a32');assert.ok(!('abut' in q)&&!('what' in q),'only how it looks goes into the file');}
 const g=r.gates[0];assert.equal(g.kind,'arch');assert.deepEqual(g.posts,[[19.25,0],[20.75,0]]);assert.deepEqual(g.in,[0,1],'its leaves open toward the churchyard');assert.equal(g.high,3.5);assert.equal(g.colour,'#7f4b3b');
 // without `abut` a run keeps a metre off a house as before
 const off=placeFences({...entry,runs:[{...entry.runs[0],abut:undefined}],gates:[]},{parks:[],blocked:(x,z,reach)=>x-reach<0||x+reach>40});assert.ok(off.rows[0].pts[0][0]>=1&&off.rows[0].pts.at(-1)[0]<=39);
});

test('a wall is brick to its height under a ridge of tiles, in pieces that follow the ground; a railing between stone pillars on a base',()=>{
 const f=createFences({rows:[{place:'Y',kind:'wall',pts:[[0,0],[12,0],[12,6]],high:3.5,colour:'#7f4b3b',coping:'#9a4a32'},{place:'Y',kind:'wall',pts:[[30,0],[34,0]]},{place:'K',kind:'pillar-railing',pts:[[50,0],[64,0]],every:7,stone:'#9a6a52'},{place:'K',kind:'pillar-railing',pts:[[70,0],[77.2,0]]}],gates:[]},(x,z)=>x<20?x*.05:0);
 const mesh=(name,colour)=>f.group.children.find(m=>m.name===name&&'#'+m.material.color.getHexString()===colour),box=m=>{m.geometry.computeBoundingBox();return m.geometry.boundingBox;},W=FENCE_LOOK.wall,R=FENCE_LOOK['pillar-railing'];
 const brick=mesh('Fence brick','#7f4b3b'),tile=mesh('Fence tile','#9a4a32');assert.ok(brick&&tile,'the wall in its own brick and tiles');
 assert.ok(Math.abs(box(brick).max.y-(12*.05+3.5))<.02,'3.5 m over the ground at its high end');assert.ok(Math.abs(box(tile).max.y-(12*.05+3.5+W.cope.rise))<.02,'the tiles\' ridge over it');assert.ok(box(tile).max.z-box(tile).min.z>6,'along both stretches');
 // the foot follows the ground: no brick lower than 15 cm under the ground at its place, the top 3.5 m over it all along
 const pos=brick.geometry.getAttribute('position');let high=-Infinity,low=Infinity;for(let i=0;i<pos.count;i++){const x=pos.getX(i);if(pos.getZ(i)>.5)continue;const y=pos.getY(i)-x*.05;high=Math.max(high,y);low=Math.min(low,y);}assert.ok(Math.abs(high-3.5)<.03&&low>-.15&&low<0,low.toFixed(2)+' to '+high.toFixed(2));
 const plain=mesh('Fence brick',W.colour);assert.ok(plain&&Math.abs(box(plain).max.y-W.h)<.02,'a wall that says nothing is '+W.h+' m of the kind\'s brick');
 assert.equal(f.count.walls,3);const walls=f.obstacles.filter(o=>o.kind==='fence'&&o.bbox[2]<40);assert.equal(walls.length,3);assert.deepEqual(walls.map(o=>o.height),[3.5,3.5,W.h],'solid to its own height');
 const red=mesh('Fence stone','#9a6a52'),pale=mesh('Fence stone',R.pillar.stone);assert.ok(red&&pale,'pillars in the stone that was seen');
 assert.ok(Math.abs(box(red).max.y-(R.pillar.h+R.pillar.cap))<.02);assert.ok(box(red).min.x<50&&box(red).max.x>64,'a pillar at each end');
 const iron=mesh('Fence iron',R.colour);assert.ok(iron);assert.ok(Math.abs(box(iron).max.y-R.h)<.02&&box(iron).min.y>=R.base-.01,'bars from the stone base up to '+R.h+' m');
 assert.equal(f.count.posts,3+3,'pillars 7 m apart along 14 m, and 3.6 m apart along 7.2 m');assert.equal(f.count.pillars,0,'none of them a gate\'s');
});

test('an arched doorway: the wall goes on over it, the way under it is clear; a gateway of its own has thicker wall to either side; a ball on a pier',()=>{
 const door={place:'Y',kind:'arch',posts:[[10,0],[11.5,0]],in:[0,1],high:3.5,colour:'#7f4b3b',coping:'#9a4a32'},gateway={place:'Y',kind:'arch',posts:[[30,0],[32.2,0]],piers:[[28.2,0],[34,0]],in:[0,1],high:4.6,clear:3.3,colour:'#8a5341',coping:'#7a4636'};
 const f=createFences({rows:[],gates:[door,gateway,{place:'Y',kind:'piers',posts:[[50,0],[53,0]],in:[0,1],stone:'#8a5341',high:3.3,top:'ball'},{place:'Y',kind:'piers',posts:[[60,0],[63,0]],in:[0,1],stone:'#b0a28e',high:3.3,top:'urn'}]},()=>0);
 const mesh=(name,colour)=>f.group.children.find(m=>m.name===name&&'#'+m.material.color.getHexString()===colour),A=FENCE_LOOK.arch;
 const brick=mesh('Fence brick','#7f4b3b');assert.ok(brick);const pos=brick.geometry.getAttribute('position');let lowMid=Infinity,lowSide=Infinity,top=-Infinity;
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i);top=Math.max(top,y);if(Math.abs(x-10.75)<.1)lowMid=Math.min(lowMid,y);if(Math.abs(x-10)<.01)lowSide=Math.min(lowSide,y);}
 assert.ok(Math.abs(top-3.5)<.01,'up to the wall\'s top');assert.ok(Math.abs(lowMid-A.crown)<.02,'the crown '+A.crown+' m over the threshold');assert.ok(Math.abs(lowSide-(A.crown-.75))<.02,'half a circle: it springs 0.75 m lower at the sides');
 const big=mesh('Fence brick','#8a5341');big.geometry.computeBoundingBox();const b=big.geometry.boundingBox;assert.ok(b.min.x<28.3&&b.max.x>33.9&&Math.abs(b.max.y-4.6)<.01,'the gateway\'s own wall, 4.6 m');
 assert.ok(b.max.z-b.min.z>FENCE_LOOK.wall.wide+.1,'thicker than the wall beside it');const bp=big.geometry.getAttribute('position');for(let i=0;i<bp.count;i++)assert.ok(!(bp.getX(i)>30.05&&bp.getX(i)<32.15&&bp.getY(i)<2.15),'nothing in the way through below where the arch springs');
 assert.equal(f.obstacles.filter(o=>o.kind==='gate'&&Math.abs(o.height-4.6)<.01).length,2,'its two sides are solid, the way through is not');assert.equal(f.obstacles.filter(o=>o.bbox[0]<12&&o.bbox[2]>9).length,0,'a doorway in a wall adds nothing solid: the wall\'s rows end at it');
 assert.equal(f.count.leaves,8,'two leaves each');const tiles=mesh('Fence tile','#7a4636');assert.ok(tiles,'tiles over the gateway');
 const ball=mesh('Fence stone',FENCE_LOOK.pillars.urn);assert.ok(ball,'the ball and the urn in the urn\'s stone');ball.geometry.computeBoundingBox();assert.ok(ball.geometry.boundingBox.min.y>=3.3+FENCE_LOOK.piers.cap-.01,'on top of the piers');
 assert.ok(ball.geometry.boundingBox.min.x>49&&ball.geometry.boundingBox.max.x<64);
});

test('Kongens Have: a railing between pillars on Gothersgade and Kronprinsessegade, a brick wall on Sølvgade; Sankt Petri\'s churchyard walled on three streets',()=>{
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/fences.json','utf8')),of=p=>file.rows.filter(r=>r.place===p),gates=p=>file.gates.filter(g=>g.place===p&&g.kind!=='gap');
 const near=(rows,p)=>rows.some(r=>r.pts.slice(1).some((b,i)=>{const a=r.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l2));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t)<3;}));
 const share=(rows,a,b)=>{let hit=0;const n=80;for(let i=0;i<=n;i++)if(near(rows,[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]))hit++;return hit/(n+1);};
 const k=of('Kongens Have'),rail=k.filter(r=>r.kind==='pillar-railing'),wall=k.filter(r=>r.kind==='wall');assert.equal(rail.length+wall.length,k.length);
 assert.ok(share(rail,[280,-323.5],[36,-436.9])>.9,'Gothersgade');assert.ok(share(rail,[306,-330],[466,-661])>.75,'Kronprinsessegade, less its pavilions');assert.ok(share(wall,[180,-810.7],[462,-675.7])>.97,'Sølvgade');
 assert.equal(share(k,[30,-655],[140,-800]),0,'Øster Voldgade\'s side: the barracks, nothing guessed');assert.equal(share(rail,[180,-810.7],[462,-675.7]),0);
 assert.equal(wall.length,1);assert.equal(wall[0].high,3);assert.match(wall[0].colour,/^#c/,'yellow brick');assert.ok(rail.filter(r=>r.every===7).length>=3&&rail.filter(r=>!r.every).length>=10,'pillars further apart on Gothersgade');
 const kg=gates('Kongens Have');assert.equal(kg.length,3);assert.ok(kg.every(g=>g.kind==='piers'&&g.stone&&g.high>2));assert.equal(kg.filter(g=>g.top==='urn').length,1,'urns on the tall gate pillars on Kronprinsessegade');
 for(const g of kg){const mid=[(g.posts[0][0]+g.posts[1][0])/2,(g.posts[0][1]+g.posts[1][1])/2];assert.ok(g.in[0]*(240-mid[0])+g.in[1]*(-560-mid[1])>0,'opens into the garden');}
 // Sankt Petri
 const s=of('Sankt Petri');assert.ok(s.length>=4&&s.every(r=>r.kind==='wall'&&r.high>=2.3&&r.high<=3.5&&/^#[78]/.test(r.colour)),'red brick, as high as it was seen on each street');
 assert.ok(share(s,[-387.6,31.5],[-398,1])>.9,'Larslejsstræde, from the house at number 2 to the chapel');assert.ok(share(s,[-335,34.8],[-295,12.1])>.95,'Sankt Peders Stræde');assert.ok(share(s,[-293,6.7],[-307,-28.3])>.9,'Nørregade');
 assert.equal(share(s,[-315,-34],[-348,-27]),0,'the yards to the north: no wall');
 const west=s.filter(r=>r.pts.every(p=>p[0]<-380));assert.equal(west.length,2);assert.ok(west.every(r=>r.high===3.5));
 for(const [end,what] of [[[-386.9,33.5],'the house at number 2'],[[-398.5,-.4],'the chapel']])assert.ok(west.some(r=>[r.pts[0],r.pts.at(-1)].some(q=>Math.hypot(q[0]-end[0],q[1]-end[1])<.4)),'the wall meets '+what);
 const sg=gates('Sankt Petri');assert.equal(sg.length,3);const door=sg.find(g=>g.kind==='arch'&&!g.piers),portal=sg.find(g=>g.kind==='arch'&&g.piers),corner=sg.find(g=>g.kind==='piers');assert.ok(door&&portal&&corner);
 assert.ok(Math.hypot((door.posts[0][0]+door.posts[1][0])/2+392.9,(door.posts[0][1]+door.posts[1][1])/2-18.6)<1.2,'the doorway on Larslejsstræde, on the wall\'s line beside the footway\'s point');assert.ok(door.in[0]>.9,'the churchyard is to the east of it');assert.equal(door.high,3.5);
 assert.equal(corner.top,'ball');assert.ok(Math.hypot((corner.posts[0][0]+corner.posts[1][0])/2+291.6,(corner.posts[0][1]+corner.posts[1][1])/2-10.2)<2,'across the corner of Nørregade');assert.ok(portal.high>4&&portal.clear>3);
 // each of the three is where a footway of the game goes in
 const mob=JSON.parse(fs.readFileSync('public/cities/copenhagen/mobility.json','utf8')),side=(o,p,q)=>(p[0]-o[0])*(q[1]-o[1])-(p[1]-o[1])*(q[0]-o[0]),cross=(a,b,c,d)=>(side(c,d,a)>0)!==(side(c,d,b)>0)&&(side(a,b,c)>0)!==(side(a,b,d)>0);
 for(const g of sg){let n=0;for(const e of mob.walks.edges){const P=e.points;if(!P||!P.some(p=>Math.hypot(p[0]-g.posts[0][0],p[1]-g.posts[0][1])<30))continue;for(let i=0;i+1<P.length;i++)if(cross(P[i],P[i+1],g.posts[0],g.posts[1]))n++;}assert.ok(n>0,'a footway through the '+g.kind);}
 const entries=FENCES.filter(e=>e.place==='Sankt Petri');assert.equal(entries.length,2);assert.ok(entries.some(e=>e.line&&e.inside&&!e.park)&&entries.some(e=>e.park==='osm-way-1556774805'));assert.equal(FENCES.find(e=>e.place==='Kongens Have').park,'osm-way-118353598');
});
