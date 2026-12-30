import test from 'node:test';
import * as THREE from 'three';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SHOPS,ARCADES,SNAP,shopFront,wallOffset,onWall,WALL,behindWall} from '../scripts/shops.mjs';
import {cutArcades,notchRing,clip} from '../src/arcade-cut.js';
import {notchArcades} from '../src/main-parts.js';
import {createShops,SHOP,baseOf} from '../src/copenhagen/shops.js';
import {shopSpurs} from '../src/mobility-pack.js';
import zlib from 'node:zlib';
import {shopParts} from '../src/main-parts.js';
import {analyseBuilding} from '../src/building-detail.js';
import {createFacade,shopSpans,cutRuns,overShops,buildingLevels,SHOP_CLEAR,FaceFrame,onFace,shopRise,SHOP_RISE} from '../src/facade-renderer.js';
import {estimatedFacade} from '../src/facade-data.js';

// Shops in house fronts. Daniel, 25 Dec 2026, at Nørreport: "also the shops there, like in real life... mcdonalds,
// 365. Just change the names. And we can have people going inside, eating, doing groceries".
const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/shops.json','utf8'));

test('every shop is a looked-up place under a made-up name',()=>{
 const real=/mcdonald|7.?eleven|365|netto|joe|juice|burger king|starbucks|humac|apple|emmerys|normal|matas/i;
 for(const s of SHOPS){assert.ok(!real.test(s.name),s.name+' is no real shop\'s name');assert.ok(s.real&&s.seen&&s.place&&s.house,s.name+': what is there in reality, where it was seen, which house');assert.ok(SHOP.looks[s.kind],s.name+': a kind the game draws');}
 const inWalks=ARCADES.flatMap(a=>a.shops);for(const s of inWalks){assert.ok(!real.test(s.name),s.name);assert.ok(s.real&&SHOP.looks[s.kind]&&s.span[1]-s.span[0]>=4);}for(const a of ARCADES)assert.ok(a.real&&a.seen&&a.house);
 {const firsts=[...SHOPS,...inWalks].filter(s=>!s.second&&!s.branch),seconds=SHOPS.filter(s=>s.second);for(const s of SHOPS.filter(q=>q.branch))assert.ok(firsts.some(q=>q.name===s.name)&&!s.second,s.name+': a branch is another shop of a chain that has one here already');assert.equal(new Set(firsts.map(s=>s.name)).size,firsts.length,'every shop its own name');
  for(const s of seconds)assert.ok(SHOPS.some(q=>!q.second&&q.name===s.name&&q.house===s.house&&q.kind===s.kind),s.name+': a second front is the same shop round the corner of its house');assert.ok(seconds.length>=1);}
 {const hud=file.shops.filter(s=>s.name==='HUD & HELSE');assert.equal(hud.length,3,'the chemist has a front on each street of its corner at Nørreport, and the chain a branch on Nygade (round 85)');assert.ok(hud.some(s=>s.awning==='#2f5fa8'),'the long blue awning on Frederiksborggade (Daniel\'s screenshot, 25 Dec 2026)');
  const krumme=file.shops.find(s=>s.name==='KRUMME'),stuen=file.shops.find(s=>s.name==='STUEN');assert.ok(krumme&&krumme.kind==='coffee');assert.ok(Math.hypot(krumme.b[0]-stuen.a[0],krumme.b[1]-stuen.a[1])<1.5,'the coffee bar stands next to the interior shop');
  assert.ok(Math.abs(krumme.out[0]-stuen.out[0])<.02&&Math.abs(krumme.out[1]-stuen.out[1])<.02,'on the same front');}
 assert.equal(file.shops.length,SHOPS.length+inWalks.length,'every shop found its house front');assert.equal(file.arcades.length,ARCADES.length);
 for(const s of file.shops){const len=Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1]);assert.ok(len>=3&&len<30,s.name+' '+len.toFixed(1)+' m');assert.ok(Math.abs(Math.hypot(...s.out)-1)<.01);assert.ok(Math.abs((s.b[0]-s.a[0])*s.out[0]+(s.b[1]-s.a[1])*s.out[1])<.05*len,'out is square to the front');assert.ok(s.door>0&&s.door<1);}
});

test('a front is set on the house\'s outline and looks out of it',()=>{
 const ring=[[0,0],[20,0],[20,10],[0,10],[0,0]];
 const f=shopFront({name:'A',kind:'grocer',from:[4,-.4],to:[14,.3],door:.5},ring);assert.deepEqual(f.a,[4,0]);assert.deepEqual(f.b,[14,0]);assert.deepEqual(f.out,[0,-1]);
 assert.equal(shopFront({name:'A',kind:'grocer',from:[4,-SNAP-1],to:[14,0],door:.5},ring),null,'a point off the house: left out');
 assert.equal(shopFront({name:'A',kind:'grocer',from:[4,0],to:[5,0],door:.5},ring),null,'a metre of front is no shop');
});

test('a shop\'s own awning colour is the cloth over a grocer\'s stands, a café\'s bays and any other shop\'s front',()=>{
 const cloth=shops=>createShops({shops},()=>0).group.children.filter(m=>m.name==='Shop awning').map(m=>'#'+m.material.color.getHexString());
 const base={a:[0,0],b:[12,0],out:[0,-1],door:.5};
 assert.deepEqual(cloth([{...base,name:'A',kind:'grocer',awning:'#3f8f58'}]),['#3f8f58']);assert.deepEqual(cloth([{...base,name:'B',kind:'cafe',awning:'#2b2d31'}]),['#2b2d31']);
 assert.deepEqual(cloth([{...base,name:'C',kind:'gadgets',awning:'#7a1f26'}]),['#7a1f26']);assert.deepEqual(cloth([{...base,name:'D',kind:'gadgets'}]),[]);
 assert.deepEqual(cloth([{...base,name:'E',kind:'grocer'}]),['#'+new THREE.Color(SHOP.looks.grocer.awning).getHexString()],'the kind\'s own cloth when the shop names none');
 assert.match(fs.readFileSync('src/facade-renderer.js','utf8'),/if\(taken\.length&&g\.type!=='solid'&&!bays\(a,b,g\.pitch,\.4\)\.some\(fits\)\)continue;/,'no sign band of the house\'s own where none of its bays is on the wall');
 {const src=fs.readFileSync('src/facade-renderer.js','utf8');assert.match(src,/const inRun=\(s,w\)=>!taken\.length\|\|s-w\/2>=a-\.02&&s\+w\/2<=b\+\.02;/,'beside a shop front a bay stays inside what the front leaves of the wall');assert.match(src,/return inRun\(s,w\)&&shopRise\(F,s,w,low,base,glassTop\)!==null;/);assert.match(src,/up=inRun\(s,w\)\?shopRise\(F,s,w,low,base,glassTop\):null;\n   if\(up===null\)continue;/,'and the window itself: a third of one stood behind no. 92\'s gate');}
});

test('a gate and a house door are fronts with no shop in them: bars or timber, the number over them, no band, no way in',()=>{
 const gate=createShops({shops:[{name:'Port 1',kind:'gate',plate:'80',a:[0,0],b:[3,0],out:[0,-1],door:.5}]},()=>0),names=gate.group.children.map(m=>m.name);
 for(const part of ['Shop bars','Shop dark','Shop frame'])assert.ok(names.includes(part),part); // the number's board is drawn on a canvas: in the browser onlyfor(const part of ['Shop band','Shop window','Shop awning'])assert.ok(!names.includes(part),'no '+part);
 assert.equal(gate.doors.length,0,'nobody goes in');assert.equal(gate.people.length,0);assert.equal(gate.obstacles.length,0);
 const bars=gate.group.children.find(m=>m.name==='Shop bars').geometry.attributes.position.array;let top=-Infinity,x0=Infinity,x1=-Infinity;for(let i=0;i<bars.length;i+=3){top=Math.max(top,bars[i+1]);x0=Math.min(x0,bars[i]);x1=Math.max(x1,bars[i]);}
 assert.ok(top>2.4&&top<SHOP.gate.h,'bars to just under the lintel');assert.ok(x0>=SHOP.gate.post-.02&&x1<=3-SHOP.gate.post+.02,'between the posts');
 const door=createShops({shops:[{name:'Dør 1',kind:'door',a:[0,0],b:[4,0],out:[0,-1],door:.5}]},()=>0),dn=door.group.children.map(m=>m.name);
 for(const part of ['Shop timber','Shop stone','Shop dark'])assert.ok(dn.includes(part),part);assert.ok(!dn.includes('Shop name')&&!dn.includes('Shop band'),'no number given, none shown');assert.equal(door.doors.length,0);
 const leaf=door.group.children.filter(m=>m.name==='Shop timber').flatMap(m=>[...m.geometry.attributes.position.array]),xs=leaf.filter((v,i)=>i%3===0);assert.ok(Math.min(...xs)>=2-SHOP.housedoor.w/2-.01&&Math.max(...xs)<=2+SHOP.housedoor.w/2+.01,'the door in the front\'s middle');
 for(const s of SHOPS.filter(q=>q.kind==='gate'||q.kind==='door')){assert.ok(!s.band&&!s.awning,s.name+': no shop\'s colours');assert.ok(file.shops.some(q=>q.name===s.name&&q.kind===s.kind&&(q.plate||null)===(s.plate||null)),s.name+' is in the file with its number');}
 assert.ok(SHOPS.filter(q=>q.kind==='gate'||q.kind==='door').length>=4);
});

test('a shop front: band, door, windows, what stands outside, people, a way in',()=>{
 const sh=createShops({shops:[{name:'HVERDAG',kind:'grocer',a:[0,0],b:[12,0],out:[0,-1],door:.25},{name:'BØFHUSET',kind:'burger',a:[12,0],b:[22,0],out:[0,-1],door:.5}]},()=>2);
 const names=sh.group.children.map(m=>m.name);for(const part of ['Shop band','Shop frame','Shop dark','Shop awning','Shop crate','Shop wood'])assert.ok(names.includes(part),part);
 assert.equal(sh.doors.length,2);const [d]=sh.doors;assert.ok(d.wall,'the way in passes the house wall');assert.ok(d.out[1]<0&&d.in[1]>0,'from the pavement to inside the house');assert.ok(Math.abs(d.out[0]-3)<.01&&Math.abs(d.in[0]-3)<.01);
 const y=sh.group.children.flatMap(m=>[...m.geometry.attributes.position.array].filter((v,i)=>i%3===1));assert.ok(Math.min(...y)>=2-.15-1e-6&&Math.min(...y)<2,'on the ground it was given, its plinth and doorway 15 cm into it');assert.ok(Math.max(...y)<2+4.5);
 const out=sh.group.children.flatMap(m=>{const p=m.geometry.attributes.position.array,r=[];for(let i=0;i<p.length;i+=3)r.push(p[i+2]);return r;});assert.ok(Math.max(...out)<=1e-6,'nothing drawn inside the house');assert.ok(Math.min(...out)>-2.2,'and nothing far out on the pavement');
 assert.ok(sh.people.some(p=>p.pose==='browse')&&sh.people.some(p=>p.staff),'customers at the stands and someone working there');assert.ok(sh.people.some(p=>p.seated),'guests at the burger bar\'s tables');
 for(const p of sh.people){assert.ok(p.z<-.5&&p.z>-2.6,'people stand on the pavement');assert.equal(p.walking,false);}
 assert.ok(sh.obstacles.length>=3&&sh.obstacles.every(o=>o.kind==='shop'&&o.rings[0].length===4&&o.height<1));
 // a walker's way in: through the wall
 const walks={nodes:[[0,-4],[20,-4]],edges:[{from:0,to:1,points:[[0,-4],[20,-4]],length:20,lane:0,crossing:false,signal:-1}]};assert.equal(shopSpurs(walks,sh.doors),2);
 assert.ok(walks.edges.filter(e=>e.shop).every(e=>e.through),'marked to pass the wall');
 const kiosk={nodes:[[0,-4]],edges:[]};shopSpurs(kiosk,[{out:[0,-1],in:[0,2]}]);assert.ok(kiosk.edges.every(e=>!e.through),'a kiosk\'s door is an open door: no wall to pass');
});

test('a walker goes through the house wall on a shop\'s way, and nowhere else',async ()=>{
 const src=fs.readFileSync('src/mobility.js','utf8');assert.match(src,/v===0&&!!edge\?\.through/);assert.match(src,/this\.world\.buildings\.at\(p\.x,p\.z\)&&!a\.edge\.through/);
 const {Mobility}=await import('../src/mobility.js');
 const nodes=[[-30,0],[0,0],[30,0]],e=(a,b)=>({from:a,to:b,points:[nodes[a],nodes[b]],length:30,lane:0,signal:-1,crossing:false});
 const walks={nodes:nodes.map(q=>[...q]),edges:[e(0,1),e(1,0),e(1,2),e(2,1)]};assert.equal(shopSpurs(walks,[{out:[0,2.5],in:[0,6],wall:true}]),1);
 const house={at:(x,z)=>z>4}; // the house: everything past z = 4
 const sim=new Mobility({roads:{nodes:[[-30,-20],[30,-20]],edges:[]},walks,signals:[]},{roads:{at:()=>false},pavement:{at:(x,z)=>z<=4},buildings:house,water:[]},{cars:0,people:1,random:()=>0});
 const a=sim.people[0];Object.assign(a,{edge:sim.walks.edges[0],s:20,cruise:1.3,side:0});Object.assign(a,sim.position(a),{speed:0});
 const player={x:0,z:-12,heading:0,speed:0,travelMode:'walk'};let inside=0,left=false,deep=0;
 for(let i=0;i<60*60;i++){sim.step(1/60,player);if(a.z>4.2){inside++;deep=Math.max(deep,a.z);}else if(inside&&a.z<1)left=true;}
 assert.ok(inside>=4*60,'in the shop '+(inside/60).toFixed(1)+' s');assert.ok(deep<6.6,'no further than the way goes');assert.ok(left,'and out again');
 assert.equal(sim.walkable(0,5,{}),false,'a house is still a house for every other way');
});

test('the house\'s guessed shop bays give way to a shop with a front of its own',()=>{
 // along a wall: a front looking the wall's way, on its plane
 const F={nx:0,nz:-1,d:0};assert.deepEqual(shopSpans(F,[{a:[4,0],b:[14,0],out:[0,-1]},{a:[4,0],b:[14,0],out:[0,1]},{a:[30,5],b:[40,5],out:[0,-1]}]),[[-14.25,-3.75]],'not the front looking the other way, nor the one five metres behind');
 assert.deepEqual(cutRuns([[0,30]],[[3.75,14.25]]),[[0,3.75],[14.25,30]]);assert.deepEqual(cutRuns([[0,4.2],[5,9]],[[3.75,14.25]]),[[0,3.75]],'what is left of a run under 0.8 m goes');assert.deepEqual(cutRuns([[0,30]],[]),[[0,30]]);
 // the parts of the 3D model carry their shops: the houses are built in a worker, and the part is what reaches it
 const index=JSON.parse(fs.readFileSync('public/cities/copenhagen/buildings3d-index.json','utf8')),n=shopParts(index.tiles,file.shops),with_=index.tiles.flatMap(t=>t.parts.filter(p=>p.shops).map(p=>({t,p})));
 assert.equal(n,with_.length);assert.ok(n>=6&&n<=95,n+' parts'); /* more with Strøget's fourteen fronts from the City Hall Square to Vimmelskaftet (rounds 84 and 85) */ /* 24 with Amagertorv's seven shops (round 62); with Vimmelskaftet's ten (round 63); 54 with Østergade's 27 fronts (rounds 68 and 69) */ // 11 with the bookshop's and the students' house's by the Round Tower (28 Dec 2026); 15 with the souvenir shop in Højbro Plads 17: the row slants, so its front lies in three neighbours' boxes as wellfor(const sp of file.shops)assert.ok(with_.some(({p})=>p.shops.some(q=>q.a[0]===sp.a[0]&&q.a[1]===sp.a[1])),sp.name+' is on a part (a part takes every front within its box; only a wall on the front\'s plane is cut)');for(const {p} of with_)for(const q of p.shops)assert.deepEqual(Object.keys(q),['a','b','out','top']);
 assert.equal(shopParts(index.tiles,null),0);assert.ok(!index.tiles.some(t=>t.parts.some(p=>p.shops)),'and off again');shopParts(index.tiles,file.shops);
 const detail=fs.readFileSync('src/building-detail.js','utf8');assert.match(detail,/createFacade\(analysis\.faces,described,part\.shops,part\.arcades\)/);
 const parts=fs.readFileSync('src/main-parts.js','utf8');assert.match(parts,/const shopFile=city\.id==='copenhagen'\?await json\(dataUrl\('shops\.json'\)\)\.catch\(\(\)=>null\):null;data\.shops=shopFile\?\.shops\|\|null;/,'before the houses are drawn');
 // the café's house: fewer guessed bays with its shop than without, the rest of the house as it was
 const {t,p}=with_.find(({p})=>p.id==='kk-osm-way-47119800');let b=fs.readFileSync('public/cities/copenhagen/'+t.file);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const array=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4));
 const an=analyseBuilding(array,p,null),spec=estimatedFacade(p,{});assert.equal(spec.ground.type,'shops','a house whose ground storey the game guesses as shops');
 const bare=createFacade(an.faces,spec).windows,own=createFacade(an.faces,spec,p.shops).windows,again=createFacade(an.faces,spec).windows;assert.ok(own<bare&&bare-own>=3&&bare-own<=7,bare+' windows and bays without, '+own+' with');assert.equal(again,bare,'a house built after it is not cut by the last one\'s shops');
 // the red-brick house on Frederiksborggade's north-east side has windows on its ground floor (no guessed shops): they give way too
 {const {t,p}=with_.find(({p})=>p.id==='kk-osm-relation-13732243');let b=fs.readFileSync('public/cities/copenhagen/'+t.file);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const array=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4));
  const an=analyseBuilding(array,p,null),spec=estimatedFacade(p,{});assert.equal(spec.ground.type,'solid','a house with windows on its ground floor');assert.ok(p.shops.length>=5,p.shops.length+' shops on it');
  const bare=createFacade(an.faces,spec).windows,own=createFacade(an.faces,spec,p.shops).windows;assert.ok(bare-own>=8&&bare-own<=30,bare+' windows without its shops, '+own+' with');}
 assert.match(fs.readFileSync('src/facade-renderer.js','utf8'),/if\(ph\)for\(const \[a0,b0\] of cutRuns\(runs\(F,F\.y0\+\.4,\[F\.s0,F\.s1\]\),shopSpans\(F\)\)/,'the house\'s own plinth stops at a shop front (it stood 8 cm proud, across the shop\'s door)');
 // ...and a house's first floor begins over its shops' sign bands: a front is as high as a shop is, the ground floor was counted from the foot of the model's wall in the ground
 for(const id of ['kk-osm-relation-13732243','kk-osm-relation-165391']){const {t,p}=with_.find(({p})=>p.id===id);let b=fs.readFileSync('public/cities/copenhagen/'+t.file);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const array=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4));
  const an=analyseBuilding(array,p,null),spec=estimatedFacade(p,{}),tops=p.shops.map(s=>s.top);assert.ok(tops.every(Number.isFinite),'every shop on the part says how high its band ends');
  const raised=overShops(an.faces,spec,p.shops,p.arcades),foot=buildingLevels(an.faces,spec).foot,own=file.shops.filter(s=>s.top&&an.faces.some(f=>Math.abs(f.normal.y)<.12&&onFace(new FaceFrame(f),s))),top=Math.max(...own.map(s=>s.top));
  assert.ok(own.length>=3,id+': '+own.length+' shops on its own walls');assert.ok(foot+spec.groundStorey<top+.05,id+': as the game guessed it, the first floor began at '+(foot+spec.groundStorey).toFixed(2)+' m, in or right on the band that ends at '+top+' (its string course through the sign)');
  assert.ok(Math.abs(foot+raised.groundStorey-(top+SHOP_CLEAR))<.01,id+': now at '+(foot+raised.groundStorey).toFixed(2));assert.equal(overShops(an.faces,spec,null).groundStorey,spec.groundStorey,'a house without shops keeps its floors');
  assert.equal(overShops(an.faces,spec,[{a:[0,0],b:[5,0],out:[0,1],top:99}]).groundStorey,spec.groundStorey,'a neighbour\'s shop, on none of its walls, does not lift them');}
 for(const s of file.shops)assert.ok(Number.isFinite(s.top)&&s.top>s.y+3&&s.top<s.y+4.6&&s.top<9,s.name+' top '+s.top); // over its own ground: 3.4 m and a little (by the Round Tower the ground lies at 0.6 m, and a top of 5 would be a storey too high)
});

test('a covered walk: the model\'s ground storey cut out along the front, the outline notched, columns and a floor',()=>{
 // a box 20 x 12 x 10 with its front on z = 0, looking -z
 const q=(a,b,c,d)=>[a,b,c,a,c,d],v=[];for(const p of [...q([0,0,0],[20,0,0],[20,12,0],[0,12,0]),...q([0,0,10],[0,12,10],[20,12,10],[20,0,10])])v.push(...p,0,0);
 const walk={a:[2,0],b:[18,0],out:[0,-1],depth:3,h:4},r=cutArcades(new Float32Array(v),{start:0,count:12},[walk]);assert.equal(r.cuts,1);
 const tris=[];for(let i=0;i<r.count;i+=3)tris.push([0,1,2].map(k=>Array.from(r.array.subarray((i+k)*5,(i+k)*5+3))));const area=t=>{const e=[1,2].map(k=>t[k].map((c,j)=>c-t[0][j]));return Math.hypot(e[0][1]*e[1][2]-e[0][2]*e[1][1],e[0][2]*e[1][0]-e[0][0]*e[1][2],e[0][0]*e[1][1]-e[0][1]*e[1][0])/2;};
 const sum=f=>tris.filter(f).reduce((s,t)=>s+area(t),0),on=(k,val)=>t=>t.every(p=>Math.abs(p[k]-val)<1e-6);
 assert.ok(Math.abs(sum(on(2,0))-(240-16*4))<1e-6,'the front wall less the opening');assert.ok(Math.abs(sum(on(2,3))-16*4)<1e-6,'a wall set back 3 m');assert.ok(Math.abs(sum(on(1,4))-16*3)<1e-6,'a ceiling');assert.ok(Math.abs(sum(on(0,2))-12)<1e-6&&Math.abs(sum(on(0,18))-12)<1e-6,'two ends');assert.ok(Math.abs(sum(on(2,10))-240)<1e-6,'the back as it was');
 const nz=t=>{const e=[1,2].map(k=>t[k].map((c,j)=>c-t[0][j]));return e[0][0]*e[1][1]-e[0][1]*e[1][0];};assert.ok(tris.filter(on(2,3)).every(t=>Math.sign(nz(t))===Math.sign(nz(tris.find(on(2,0))))),'the wall set back is wound as the front is');
 assert.equal(cutArcades(new Float32Array(v),{start:0,count:12},[{...walk,a:[2,30],b:[18,30]}]).cuts,0,'no wall along the walk: nothing cut');assert.equal(cutArcades(new Float32Array(v),{start:0,count:12},[{...walk,h:12}]).cuts,0,'a walk as high as the house is no walk');
 assert.deepEqual(clip([[0,0,0,0,0],[4,0,0,0,0],[0,4,0,0,0]],p=>p[0]-2).map(p=>p.slice(0,2)),[[2,0],[4,0],[2,2]]);
 assert.deepEqual(notchRing([[0,0],[20,0],[20,10],[0,10],[0,0]],walk),[[0,0],[2,0],[2,3],[18,3],[18,0],[20,0],[20,10],[0,10],[0,0]]);assert.equal(notchRing([[0,0],[20,0],[20,10],[0,10],[0,0]],{...walk,a:[2,5],b:[18,5]}),null);
 const house={id:'h',rings:[[[0,0],[20,0],[20,10],[0,10],[0,0]]],bbox:[0,0,20,10]};assert.equal(notchArcades([house],[walk]),1);assert.equal(house.rings[0].length,9);
 assert.match(fs.readFileSync('src/main.js','utf8'),/else b\.disabled=true;\}notchArcades\(data\.buildings,\[\.\.\.\(data\.arcades\|\|\[\]\),\.\.\.roomNotches\(data\.shops\)\]\);/,'collision-trim.json replaces outlines after the houses are prepared: the walk is notched out of the trimmed one too');
 {const twice=()=>({id:'h',rings:[[[0,0],[20,0],[20,10],[0,10],[0,0]]],bbox:[0,0,20,10]}),outline=twice(),piece=twice();assert.equal(notchArcades([outline,piece],[walk]),2,'a house is in the list as its outline and as the model\'s piece: both are notched');assert.equal(outline.rings[0].length,9);assert.equal(piece.rings[0].length,9);}
 // Frederiksborggade 15: the walk lies on the model's part, which loses its ground storey there; its three shops stand on the wall set back
 const [a]=file.arcades;assert.ok(a.depth>=3&&a.depth<=4&&a.h>=3.5&&a.h<=4.5);const len=Math.hypot(a.b[0]-a.a[0],a.b[1]-a.a[1]);assert.ok(len>40&&len<55,len.toFixed(1)+' m');
 const index=JSON.parse(fs.readFileSync('public/cities/copenhagen/buildings3d-index.json','utf8'));shopParts(index.tiles,file.shops,{arcades:file.arcades});const hit=index.tiles.flatMap(t=>t.parts.filter(p=>p.arcades).map(p=>({t,p})));assert.deepEqual(hit.map(h=>h.p.id),['kk-osm-relation-165391','kk-osm-relation-240545']); /* and Regensen's (27 Dec 2026) */
 let b=fs.readFileSync('public/cities/copenhagen/'+hit[0].t.file);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const array=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4)),cut=cutArcades(array,hit[0].p,hit[0].p.arcades);assert.equal(cut.cuts,1);
 const S=p=>(p[0]-a.a[0])*(a.b[0]-a.a[0])/len+(p[2]-a.a[1])*(a.b[1]-a.a[1])/len,O=p=>(p[0]-a.a[0])*a.out[0]+(p[2]-a.a[1])*a.out[1];let base=Infinity,low=0;const T=[];for(let i=0;i<cut.count;i+=3)T.push([0,1,2].map(k=>Array.from(cut.array.subarray((i+k)*5,(i+k)*5+3))));
 for(let i=hit[0].p.start;i+2<hit[0].p.start+hit[0].p.count;i+=3){const t=[0,1,2].map(k=>Array.from(array.subarray((i+k)*5,(i+k)*5+3)));if(t.every(p=>Math.abs(O(p))<.8&&S(p)>-1&&S(p)<len+1))base=Math.min(base,...t.map(p=>p[1]));} /* the model's own front wall, before the cut: open from corner to corner, none of it is left under the ceiling */for(const t of T)if(t.every(p=>Math.abs(O(p))<.5&&S(p)>.2&&S(p)<len-.2&&p[1]<a.top-.2))low+=area(t);assert.ok(a.top-base>a.h&&a.top-base<a.h+2,'the ceiling is measured from the ground, not from the model\'s foot, which stands '+(a.top-a.h-base).toFixed(1)+' m in the ground');assert.ok(low<.5,'no wall left in the opening ('+low.toFixed(1)+' m2)');
 assert.ok(T.some(t=>t.every(p=>Math.abs(O(p)+a.depth)<.05)),'the wall set back is there');
 // open at both ends ("the back of the passageway is empty in real life, so you could walk out", Daniel, 25 Dec 2026)
 assert.deepEqual(a.ends,[3.4,2.09],'the whole depth at the north-west end; at the south-east end as far back as the front steps back there');assert.equal(ARCADES[0].open,true);
 {const across=t=>{const e=[1,2].map(k=>t[k].map((c,j)=>c-t[0][j])),n=[e[0][1]*e[1][2]-e[0][2]*e[1][1],e[0][2]*e[1][0]-e[0][0]*e[1][2],e[0][0]*e[1][1]-e[0][1]*e[1][0]],l=Math.hypot(...n);return l>1e-9&&Math.abs(n[1])/l<.2&&Math.abs(n[0]*(a.b[0]-a.a[0])/len+n[2]*(a.b[1]-a.a[1])/len)/l>.94;};
  const inEnd=(s,w)=>T.filter(t=>across(t)&&t.every(p=>Math.abs(S(p)-s)<.3)).reduce((sum,t)=>{const m=[0,1,2].map(j=>(t[0][j]+t[1][j]+t[2][j])/3);return sum+(m[1]<a.top-.05&&O(m)>-w+.05&&O(m)<.3?area(t):0);},0);
  assert.ok(inEnd(0,a.ends[0])<.05,`no wall across the north-west end (${inEnd(0,a.ends[0]).toFixed(2)} m2)`);assert.ok(inEnd(len,a.ends[1])<.05,`none across the south-east end as far as it is open (${inEnd(len,a.ends[1]).toFixed(2)} m2)`);
  const behind=T.filter(t=>across(t)&&t.every(p=>Math.abs(S(p)-len)<.05&&O(p)<-a.ends[1]+.01&&O(p)>-a.depth-.01&&p[1]<a.top+.01)).reduce((s2,t)=>s2+area(t),0);assert.ok(behind>3,`behind the opening the end is a wall still (${behind.toFixed(1)} m2)`);}
 // the box again, the walk from corner to corner and open at both: the side walls lose their ground storey as far back as the walk
 {const side=[...q([0,0,0],[0,12,0],[0,12,10],[0,0,10]),...q([20,0,0],[20,0,10],[20,12,10],[20,12,0])],w=[...v];for(const p of side)w.push(...p,0,0);
  const o=cutArcades(new Float32Array(w),{start:0,count:24},[{a:[0,0],b:[20,0],out:[0,-1],depth:3,h:4,ends:[3,2]}]),tr=[];for(let i=0;i<o.count;i+=3)tr.push([0,1,2].map(k=>Array.from(o.array.subarray((i+k)*5,(i+k)*5+3))));
  const sm=f=>tr.filter(f).reduce((s2,t)=>s2+area(t),0);assert.ok(Math.abs(sm(on(0,0))-(120-3*4))<1e-6,`the near side wall less 3 m of its ground storey (${sm(on(0,0))})`);assert.ok(Math.abs(sm(on(0,20))-(120-2*4+1*4))<1e-6,`the far side wall less 2 m, and the end wall behind the opening on the same plane (${sm(on(0,20))})`);
  assert.ok(Math.abs(sm(on(2,0))-(240-20*4))<1e-6,'the front open from corner to corner');}
 {const house={id:'h',rings:[[[0,0],[20,0],[20,10],[0,10],[0,0]]],bbox:[0,0,20,10]};assert.equal(notchArcades([house],[{a:[0,0],b:[20,0],out:[0,-1],depth:3,h:4,ends:[3,2]}]),1);const r=house.rings[0],inside=(x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const p=r[i],k=r[j];if((p[1]>z)!==(k[1]>z)&&x<(k[0]-p[0])*(z-p[1])/(k[1]-p[1])+p[0])c=!c;}return c;};
  assert.equal(inside(.5,1.5),false,'out through the near end');assert.equal(inside(19.5,1),false,'out through the far end');assert.equal(inside(10,1.5),false,'the walk');assert.equal(inside(10,5),true,'the house behind it');assert.equal(inside(.5,5),true);
  const corner={id:'c',rings:[[[-1,-.3],[20.5,-.3],[20.5,10],[-1,10],[-1,-.3]]],bbox:[-1,-.3,20.5,10]};assert.equal(notchArcades([corner],[{a:[0,0],b:[20,0],out:[0,-1],depth:3,h:4,ends:[3,2]}]),1);const rc=corner.rings[0],inC=(x,z)=>{let c=false;for(let i=0,j=rc.length-1;i<rc.length;j=i++){const p=rc[i],k=rc[j];if((p[1]>z)!==(k[1]>z)&&x<(k[0]-p[0])*(z-p[1])/(k[1]-p[1])+p[0])c=!c;}return c;};
  assert.equal(inC(-.5,1),false,'a mapped corner a metre outside the model\'s is no wall across the way out');assert.equal(inC(20.3,1),false);assert.equal(inC(20.3,2.5),true,'behind the far opening the house stands');}
 const inWalk=file.shops.filter(s=>Math.abs(O([s.a[0],0,s.a[1]])+a.depth)<.08&&S([s.a[0],0,s.a[1]])>0&&S([s.a[0],0,s.a[1]])<len);assert.deepEqual(inWalk.map(s=>s.name),ARCADES[0].shops.map(s=>s.name));
 const sh=createShops({shops:inWalk,arcades:file.arcades},()=>2.4);assert.ok(sh.obstacles.filter(o=>o.part==='column').length>=8,'columns at the building line, solid');for(const k of ['Shop floor','Shop column','Shop lamp'])assert.ok(sh.group.children.some(m=>m.name===k),k);
 assert.ok(sh.people.some(p=>p.seated),'guests at the coffee shop\'s tables in the walk');
 const worker=fs.readFileSync('src/building-worker.js','utf8');assert.match(worker,/const cut=cuts\?\.length\?cutArcades\(array,part,cuts\):null;/); /* cuts: the part's covered walks and its shops' doorways */
 const parts=fs.readFileSync('src/main-parts.js','utf8');assert.match(parts,/shopParts\(roofIndex\.tiles,data\.shops,\{arcades:data\.arcades\}\)/);assert.match(parts,/notchArcades\(data\.buildings,\[\.\.\.\(data\.arcades\|\|\[\]\),\.\.\.roomNotches\(data\.shops\)\]\)/);
});

test('a front lies on the outermost wall plane, and stops where the wall steps forward',()=>{
 // a wall along x at z=0 looking toward -z (out [0,-1]); two triangles per panel, from the ground to 4 m
 const panel=(x0,x1,z)=>[[[x0,0,z],[x1,0,z],[x1,4,z]],[[x0,0,z],[x1,4,z],[x0,4,z]]],front={name:'S',kind:'cafe',a:[0,.1],b:[12,.1],out:[0,-1],door:.5};
 const flat=onWall(front,panel(0,12,0));assert.equal(flat.moved,.1);assert.deepEqual([flat.a,flat.b],[[0,0],[12,0]]);assert.equal(flat.cut,undefined);
 // 4 m of it stands 8 cm further out: the front keeps to the 8 m behind, 10 cm short of the step
 const stepped=onWall(front,[...panel(0,8,0),...panel(8,12,-.08)]);assert.equal(stepped.moved,.1);assert.deepEqual([stepped.a,stepped.b],[[0,0],[7.9,0]]);assert.equal(stepped.cut,4.1);
 // 2 cm of unevenness is one wall, and the front goes on the part furthest out (a band 7 cm proud of the wall is seen on both)
 const uneven=onWall(front,[...panel(0,6,0),...panel(6,12,-.05)]);assert.equal(uneven.moved,.15);assert.equal(uneven.cut,undefined);
 // nothing left that is 3 m long: no shop
 assert.equal(onWall(front,[...panel(0,2.5,0),...panel(2.5,5,-.3),...panel(5,7.5,0),...panel(7.5,10,-.3),...panel(10,12,0)]),null);
 // a wall that leaves the front at an angle (25 degrees: not counted as the front's own plane) runs in front of its last 5 m
 const skew=[[[7,0,0],[12,0,-2.3],[12,4,-2.3]],[[7,0,0],[12,4,-2.3],[7,4,0]]],cut=onWall(front,[...panel(0,12,0),...skew]);assert.ok(cut.b[0]>6.5&&cut.b[0]<7.2,'the front stops where the other wall comes out in front of it: '+cut.b[0]);assert.ok(cut.cut>4.8&&cut.cut<5.5);
 assert.equal(behindWall([9,1.5,-.17],[0,0,-1],skew),true);assert.equal(behindWall([3,1.5,-.17],[0,0,-1],skew),false);assert.equal(behindWall([9,1.5,-3],[0,0,-1],skew),false,'in front of it');
 assert.equal(typeof wallOffset(front,panel(0,12,0)),'number');assert.ok(WALL.step<=.03&&WALL.front>=3);
});

test('a front stands level at the highest ground along it, its plinth down to the lowest',()=>{
 // ground rising 4 cm a metre along the front: 10 m of front, 40 cm
 const [base,skirt]=baseOf(10,(t,o)=>3+t*.04);assert.ok(Math.abs(base-3.4)<1e-9,'the highest');assert.ok(Math.abs(skirt-.55)<1e-9,'40 cm down to the lowest, and 15 cm into the ground');
 assert.deepEqual(baseOf(10,()=>3),[3,.15]);assert.deepEqual(baseOf(10,(t,o)=>3+t*.04,3.5).map(v=>+v.toFixed(2)),[3.5,.65],'the height shops.json gives is the base');
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/shops.json','utf8'));for(const s of file.shops){assert.ok(Number.isFinite(s.y)&&s.y>-4.5&&s.y<6,s.name+' y '+s.y); /* the ground by the Round Tower lies at 0.6 to 1.1 m, Nørreport's at 2 to 4, Højbro Plads by the canal at -3.8 (round 58: the bound was 0.3, from the first two places) */assert.ok(s.top>=s.y+SHOP.band[1]-.005,s.name+': its band ends under its top');}
 // drawn: the plinth of a shop on a slope reaches below its base, and a table outside stands on the ground where it is
 const ground=(x,z)=>3+x*.04,sh=createShops({shops:[{name:'SKRÅ',kind:'cafe',a:[0,0],b:[10,0],out:[0,1],door:.5,y:3.4,top:6.78}]},ground);let lo=Infinity;
 sh.group.traverse(o=>{const p=o.geometry?.attributes?.position;if(p)for(let i=0;i<p.count;i++)lo=Math.min(lo,p.getY(i));});assert.ok(lo<3-.1&&lo>3-.25,'down to '+lo.toFixed(2)+' (the lowest ground is 3.0)');
 const src=fs.readFileSync('src/copenhagen/shops.js','utf8');assert.match(src,/o>=L\.stands&&y<L\.low\?here\(t,o\):g/,'what stands outside stands on the ground where it is');
 // the doorway is open to the ground: no plinth across it (frame quads between sill and ground lie either side of the door)
 {const flatG=()=>3,one=createShops({shops:[{name:'DØR',kind:'gadgets',a:[0,0],b:[10,0],out:[0,1],door:.5,y:3,top:6.38}]},flatG),fr=one.group.children.find(m=>m.name==='frame'||m.material?.name==='frame')||null;let across=0,n=0;
  one.group.traverse(o=>{const p=o.geometry?.attributes?.position;if(!p)return;for(let i=0;i<p.count;i+=3){const ys=[p.getY(i),p.getY(i+1),p.getY(i+2)],xs=[p.getX(i),p.getX(i+1),p.getX(i+2)],zs=[p.getZ(i),p.getZ(i+1),p.getZ(i+2)];
    if(Math.max(...ys)<=3+SHOP.sill+1e-6&&Math.min(...ys)<3+.2&&Math.max(...zs)<=SHOP.out+1e-6&&Math.min(...zs)>=SHOP.out-1e-6){n++;if(Math.min(...xs)<5-.6&&Math.max(...xs)>5+.6)across++;}}});
  assert.ok(n>=4,'plinth faces found: '+n);assert.equal(across,0,'none of them spans the doorway');}
});

// The survey robot's pictures of 27 Dec 2026 (the fifteenth helper's finding and patch): a blank wall under a shop band along Halmtorvet
// and by Det Ny Teater. A bay's front began 0.25 m over the wall's lowest point; over the higher part of a rising foot its lower corners
// hung under the wall's bottom edge, it failed the test and was left out (4 bays of 15 on kk-osm-way-115134088's long face).
test('a shop bay on a wall whose foot rises begins at the wall\'s own foot under it',()=>{
 // a wall 40 m long whose foot rises 1 cm a metre: on the wall is what lies over the foot line
 const F={rect:(s0,s1,y0,y1)=>y0>=Math.max(s0,s1)*.01-1e-9&&y1<=6};
 assert.deepEqual(SHOP_RISE,{step:.1,max:1.5,glass:1.2});
 assert.equal(shopRise(F,2,3.3,.25,.45,3.2),0,'at the low end the bay begins where it always did');
 assert.equal(shopRise(F,38,3.3,.25,.45,3.2),.2,'at the high end 20 cm further up: the first step at which its lower corners are on the wall');
 assert.equal(shopRise({rect:(s0,s1,y0)=>y0>=1.9},5,3.3,.25,.45,3.2),null,'not where under 1.2 m of glass would be left');assert.equal(shopRise({rect:()=>false},5,3.3,.25,.45,6),null,'nor higher than 1.5 m, nor on no wall at all');
 // the real house on Halmtorvet: the bays the rising foot had left out are there
 const index=JSON.parse(fs.readFileSync('public/cities/copenhagen/buildings3d-index.json','utf8'));let p=null,file=null;for(const t of index.tiles)for(const q of t.parts)if(q.id==='kk-osm-way-115134088'){p=q;file=t.file;}
 let buf=fs.readFileSync('public/cities/copenhagen/'+file);if(buf[0]===0x1f&&buf[1]===0x8b)buf=zlib.gunzipSync(buf);const a=new Float32Array(buf.buffer.slice(buf.byteOffset,buf.byteOffset+Math.floor(buf.byteLength/4)*4));
 const an=analyseBuilding(a,p,null),spec=estimatedFacade(p,{});assert.equal(spec.ground.type,'shops');const made=createFacade(an.faces,spec,null,null).windows,keep=SHOP_RISE.max;SHOP_RISE.max=0;const before=createFacade(an.faces,spec,null,null).windows;SHOP_RISE.max=keep;
 assert.ok(made-before>=10,`bays the rising foot had left out: ${made-before}`); // 12 on the model's own heights (20 with the terrain's lift, gtc-tools/shopcount.mjs)
});

test('a café\'s tables keep off a station\'s stair in the pavement before it',async()=>{
 // Daniel's helper, 27 Dec 2026: trapped between the metro stair's glass and the corner café's chairs in the pedestrian Frederiksborggade.
 const {nearRing,SHOP:L}=await import('../src/copenhagen/shops.js');
 const cafe={name:'KAFFE',kind:'cafe',a:[0,0],b:[18,0],out:[0,-1],door:.5},tables=sh=>sh.obstacles.filter(o=>o.part==='table');
 const open=createShops({shops:[cafe]},()=>0),stair=[[14.6,-5.8],[19,-5.8],[19,-1.85],[14.6,-1.85]],shut=createShops({shops:[cafe]},()=>0,{clear:[stair]});
 assert.ok(tables(open).length>=3);assert.ok(tables(shut).length<tables(open).length&&tables(shut).length>=1,'the tables beside the stair are left out, the others stay');
 for(const t of tables(shut)){const [x0,z0,x1,z1]=t.bbox;assert.ok(!nearRing(stair,(x0+x1)/2,(z0+z1)/2,L.clear));assert.ok(x1<14.6-.6,'room to walk between a table and the stair');}
 assert.ok(shut.people.filter(p=>p.seated).length<open.people.filter(p=>p.seated).length,'and nobody sits on a chair that is not there');
 assert.ok(L.clear>=1.5);assert.ok(nearRing(stair,16,-3,0)&&nearRing(stair,14.1,-3,.6)&&!nearRing(stair,13,-3,.6));
 const file=JSON.parse(fs.readFileSync(new URL('../public/cities/copenhagen/shops.json',import.meta.url),'utf8')),st=JSON.parse(fs.readFileSync(new URL('../public/cities/copenhagen/stations.json',import.meta.url),'utf8'));
 const {createStationStructures,wellRings}=await import('../src/station.js'),rings=wellRings(createStationStructures(st,[],()=>0).obstacles);assert.equal(rings.length,st.wells.length,'every stair has an outline');
 const w=st.wells.find(q=>q.open),ring=rings.find(r=>nearRing(r,w.at[0],w.at[1],0));assert.ok(ring,'the metro stair in the pedestrian street');
 const real=createShops(file,()=>0,{clear:[ring]}),free=createShops(file,()=>0);
 assert.ok(tables(free).some(t=>nearRing(ring,(t.bbox[0]+t.bbox[2])/2,(t.bbox[1]+t.bbox[3])/2,1)),'the corner café\'s tables did stand at the stair');
 assert.ok(!tables(real).some(t=>nearRing(ring,(t.bbox[0]+t.bbox[2])/2,(t.bbox[1]+t.bbox[3])/2,L.clear)));
 const main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(main,/createShops\(\{shops:data\.shops,arcades:data\.arcades\},groundAt,\{clear:wellRings\(data\.stationSolids\)\}\)/);
});

test('Regensen opposite the Round Tower: a covered walk of brick arches along Købmagergade',async()=>{
 // Daniel, 27 Dec 2026: "in front of the roundtower in that building there's a passage"
 const {modelOut}=await import('../scripts/shops.mjs'),{plainBacks,shopSpans,FaceFrame:FF}=await import('../src/facade-renderer.js'),B=SHOP.brick;
 const row=ARCADES.find(a=>a.house==='osm-relation-240545');assert.ok(row&&row.look==='brick'&&row.model&&row.real&&row.seen&&!row.open&&row.shops.length===0);
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/shops.json','utf8')),a=file.arcades.find(q=>q.look==='brick');assert.ok(a);assert.equal(file.arcades.length,2);
 const len=Math.hypot(a.b[0]-a.a[0],a.b[1]-a.a[1]),ux=(a.b[0]-a.a[0])/len,uz=(a.b[1]-a.a[1])/len;assert.ok(len>36&&len<40,len.toFixed(1)+' m, the whole front');assert.ok(Math.abs(a.out[0]*ux+a.out[1]*uz)<.01,'out is square to the wall');
 assert.ok(a.out[0]*(-13-a.a[0])+a.out[1]*(-152-a.a[1])>5,'it looks toward the tower');assert.match(a.wall,/^#[0-9a-f]{6}$/);assert.equal(a.ends,undefined,'both ends are walls');assert.ok(a.depth>=3&&a.depth<=3.5&&a.h>=4.3&&a.h<=4.8,'tall arches: at 3.8 m they were squat and the walk read as bricked up (Daniel\'s screenshot, 28 Dec 2026; the panorama of Oct 2023)');
 assert.deepEqual(modelOut([[0,0],[10,0]],[0,-1]),[0,-1]);assert.deepEqual(modelOut([[0,0],[10,0]],[.1,.9]),[0,1]);
 // the model's wall is cut along it: the line lies on the model's own wall (the mapped outline is up to 0.9 m off it)
 const index=JSON.parse(fs.readFileSync('public/cities/copenhagen/buildings3d-index.json','utf8'));shopParts(index.tiles,file.shops,{arcades:file.arcades});const hit=index.tiles.flatMap(t=>t.parts.filter(p=>p.id==='kk-osm-relation-240545').map(p=>({t,p})))[0];
 assert.equal(hit.p.arcades.length,1);assert.equal(hit.p.arcades[0].look,'brick','the look reaches the part');assert.equal(a.wall,'#'+hit.p.color.map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join(''),'piers in the house\'s own colour');
 let b=fs.readFileSync('public/cities/copenhagen/'+hit.t.file);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const array=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4)),cut=cutArcades(array,hit.p,hit.p.arcades);assert.equal(cut.cuts,1);
 const S=v=>(v[0]-a.a[0])*ux+(v[2]-a.a[1])*uz,O=v=>(v[0]-a.a[0])*a.out[0]+(v[2]-a.a[1])*a.out[1];let low=0;
 for(let i=0;i+2<cut.count;i+=3){const t=[0,1,2].map(k=>Array.from(cut.array.subarray((i+k)*5,(i+k)*5+3))),e=[1,2].map(k=>t[k].map((v,j)=>v-t[0][j])),n=[e[0][1]*e[1][2]-e[0][2]*e[1][1],e[0][2]*e[1][0]-e[0][0]*e[1][2],e[0][0]*e[1][1]-e[0][1]*e[1][0]],l=Math.hypot(...n);
  if(!l||Math.abs(n[1])/l>.2||Math.abs(n[0]*a.out[0]+n[2]*a.out[1])/l<.94||!t.every(v=>Math.abs(O(v))<.3))continue;const c=t.reduce((q,v)=>q+S(v)/3,0);if(c>1&&c<len-1&&Math.max(...t.map(v=>v[1]))<a.top-.2)low++;}
 assert.equal(low,0,'no wall of the model left in the front under the ceiling');
 // drawn: piers of brick on granite feet, round arches between them, a white ceiling, no lamps; the piers are solid
 const sh=createShops({shops:[],arcades:[a]},()=>1.3),names=sh.group.children.map(m=>m.name);for(const k of ['Shop brick','Shop granite','Shop soffit','Shop vault','Shop floorBrick'])assert.ok(names.includes(k),k);for(const k of ['Shop lamp','Shop column','Shop ceiling','Shop floor'])assert.ok(!names.includes(k),'no '+k);
 const bays=Math.round(len/a.every),piers=sh.obstacles.filter(o=>o.part==='column');assert.equal(bays,9,'nine arches, as on the house');assert.equal(piers.length,bays+1);
 // the walking camera: the arches spring 1.7 m up and it rides at 2.5 m, so the whole line of piers and arches is closed to it (not to feet)
 {const {travelCameraPose}=await import('../src/player-travel-renderer.js'),{SpatialIndex}=await import('../src/geo.js');assert.equal(sh.cameraSolids.length,3,'the line of arches and the two closed ends');const front=sh.cameraSolids.find(q=>/-front$/.test(q.id)),index=new SpatialIndex([...piers,...sh.cameraSolids]);
  assert.ok(!sh.obstacles.includes(front),'no wall to walk into: the arches stay open');const mid=s=>[a.a[0]+ux*s,a.a[1]+uz*s];assert.ok(index.at(...mid(len/2+2.17).map((v,i)=>v-a.out[i]*.4))&&!index.at(...mid(len/2).map((v,i)=>v-a.out[i]*1.6))&&!index.at(...mid(len/2).map((v,i)=>v+a.out[i]*.5)),'the line itself, under an arch too; not the walk, not the street');
  const inWalk={x:mid(len/2)[0]-a.out[0]*2,z:mid(len/2)[1]-a.out[1]*2},out=Math.atan2(a.out[0],a.out[1]),free=travelCameraPose(inWalk,out,150,0,null),held=travelCameraPose(inWalk,out,150,0,index),side=p=>(p.position[0]-a.a[0])*a.out[0]+(p.position[2]-a.a[1])*a.out[1];
  assert.ok(side(free)>.5,'unheld, the camera of a walker in the walk who looks at the back wall stands out in the street');assert.ok(side(held)<-B.pier[1],'held: it stays inside the walk, behind the piers\' line');
  // at a closed end: a walker 0.4 m from the end wall who looks back along the walk keeps his camera in the walk (it backed out into the side street)
  for(const e of [0,1]){const at=mid(e?len-.4:.4),w={x:at[0]-a.out[0]*1.6,z:at[1]-a.out[1]*1.6},away=Math.atan2(e?ux:-ux,e?uz:-uz),along=q=>(q.position[0]-a.a[0])*ux+(q.position[2]-a.a[1])*uz,un=along(travelCameraPose(w,away,150,0,null)),held=along(travelCameraPose(w,away,150,0,index));
   assert.ok(e?un>len+1:un<-1,'unheld it stands beyond the end');assert.ok(held>-.05&&held<len+.05,'held: inside the walk ('+held.toFixed(2)+' of '+len.toFixed(1)+' m)');}
  const onStreet={x:mid(len/2)[0]+a.out[0]*3,z:mid(len/2)[1]+a.out[1]*3},inward=Math.atan2(-a.out[0],-a.out[1]);assert.ok(side(travelCameraPose(onStreet,inward,150,0,index))>.2,'and a walker in the street who looks away from the house keeps his camera in the street');}
 const brick=sh.group.children.find(m=>m.name==='Shop brick'),soffit=sh.group.children.find(m=>m.name==='Shop soffit');assert.ok(typeof brick.material.onBeforeCompile==='function'&&brick.material.color.getHexString()===a.wall.slice(1),'the house\'s brick: the walls\' grain on its colour');
 brick.geometry.computeBoundingBox();soffit.geometry.computeBoundingBox();const top=a.top+.05,sb=soffit.geometry.boundingBox;
 assert.ok(Math.abs(brick.geometry.boundingBox.max.y-top)<1e-6&&brick.geometry.boundingBox.min.y<1.31,'piers from the ground to the ceiling');
 assert.ok(Math.abs(sb.max.y-(top-B.crown))<.02,'the arch\'s crown leaves brick under the ceiling');assert.ok(sb.min.y>=1.3+B.spring-1e-6&&sb.min.y<top-B.crown-1,'it springs over head height and rises at least a metre: '+(sb.min.y-1.3).toFixed(2));
 const P=soffit.geometry.attributes.position;for(let i=0;i<P.count;i++){const v=[P.getX(i),P.getY(i),P.getZ(i)],s=S(v),o=O(v);assert.ok(s>B.pier[0]-.01&&s<len-B.pier[0]+.01&&o<.05&&o>-B.pier[1]-.01,'the arches stand between the piers, in the wall\'s thickness');}
 for(const p of piers){const [x0,z0,x1,z1]=p.bbox,c=[(x0+x1)/2,0,(z0+z1)/2];assert.ok(O(c)<.1&&O(c)>-B.pier[1]-.1&&S(c)>0&&S(c)<len);}
 // the wall set back is plain: the house's guessed ground-floor windows and doors give way there, and only there
 const [back]=plainBacks(hit.p.arcades);assert.ok(back);assert.ok(Math.abs((back.a[0]-a.a[0])*a.out[0]+(back.a[1]-a.a[1])*a.out[1]+a.depth)<.01);assert.deepEqual(plainBacks([{look:undefined,a:[0,0],b:[1,0],out:[0,1],depth:3}]),[]);assert.deepEqual(plainBacks(null),[]);
 const wall=(d)=>({nx:a.out[0],nz:a.out[1],d:a.out[0]*a.a[0]+a.out[1]*a.a[1]+d});assert.equal(shopSpans(wall(-a.depth),[back]).length,1,'the wall set back');assert.equal(shopSpans(wall(0),[back]).length,0,'not the front above the arches');
 const fr=fs.readFileSync('src/facade-renderer.js','utf8');assert.match(fr,/setShopFronts\(\[\.\.\.\(shops\|\|\[\]\),\.\.\.plainBacks\(walks\)\]\);/);
});

// Daniel, 28 Dec 2026: "in there there's a library, not a bike shop"; "in here there's a student bar, not nothing".
test('by the Round Tower: a bookshop along the corner house\'s whole front, and the students\' bar on the square',()=>{
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/shops.json','utf8')),books=file.shops.find(s=>s.kind==='books'),bar=file.shops.find(s=>s.kind==='bar');assert.ok(books&&bar);
 const rowB=SHOPS.find(s=>s.name===books.name),rowS=SHOPS.find(s=>s.name===bar.name);assert.equal(rowB.house,'osm-relation-163335');assert.equal(rowS.house,'osm-way-45902034');assert.equal(rowB.place,'Rundetårn');
 const len=s=>Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1]);assert.ok(len(books)>26,'the whole Købmagergade front: beside half of it the house\'s guessed bays kept the sign CYKLER ('+len(books).toFixed(1)+' m)');assert.ok(len(bar)>10&&len(bar)<20);
 // both look at the tower's square from their own sides of it
 const tower=[-12.87,-152.13],toward=s=>s.out[0]*(tower[0]-(s.a[0]+s.b[0])/2)+s.out[1]*(tower[1]-(s.a[1]+s.b[1])/2);assert.ok(toward(books)>10&&toward(bar)>10);
 assert.ok(SHOP.looks.books&&SHOP.looks.bar&&bar.awning,'a dark awning over the bar\'s door');
 // drawn: tables of books on the pavement, benches before the bar, people at both
 const k=createShops({shops:[{...books},{...bar}]},()=>1),names=k.group.children.map(m=>m.name).join('|');assert.match(names,/wood/);assert.match(names,/paper/);assert.match(names,/cushion/);
 assert.ok(k.obstacles.some(o=>o.part==='stand')&&k.obstacles.some(o=>o.part==='bench'));assert.ok(k.people.filter(q=>q.seated).length>=2&&k.people.some(q=>q.pose==='browse'));
 // the houses as seen: the students' house pale, the corner house beside it brick
 const seen=JSON.parse(fs.readFileSync('public/cities/copenhagen/house-colours.json','utf8')).houses,lum=h=>{const n=parseInt(h.slice(1),16);return ((n>>16)*.3+((n>>8)&255)*.59+(n&255)*.11)/255;};
 assert.ok(lum(seen['kk-osm-way-45902034'].wall)>.8&&seen['kk-osm-way-45902034'].seen&&seen['kk-osm-way-45902034'].what);assert.ok(lum(seen['kk-osm-way-45902029'].wall)<.5&&seen['kk-osm-way-45902029'].front.windows.shape==='arch');
});


// "ROSA's and TRØJEN's names are in thin small letters, hard to read across the street" (the helper on ship 228): every
// name was drawn on an 8-to-1 picture and squeezed or stretched to its plate; a four-letter name to two thirds its width.
test('a shop\'s name plate has a picture in its own shape',()=>{
 const src=fs.readFileSync('src/copenhagen/shops.js','utf8');
 assert.match(src,/const name=\{text:s\.name,[^}]*w:nameW,h:nameH,wide:Math\.round\(nameW\/nameH\*10\)\/10,/);
 assert.match(src,/const nameW=Math\.min\(len\*\.8,s\.name\.length\*\.42\+\.6\),nameH=\(L\.band\[1\]-L\.band\[0\]\)\*\.72;/);
 assert.match(src,/if\(tw>c\.width-10\)g\.font=/,'a name too long for its plate is drawn smaller, not cut');
 const h=(SHOP.band[1]-SHOP.band[0])*.72,short=4*.42+.6;assert.ok(short/h>4&&short/h<6,'ROSA: a plate about five to one, not eight to one: '+(short/h).toFixed(1));
});

// Amagertorv, 29 Dec 2026: two fronts the script refused ("the 3D model has no wall along its front"). The black house's
// front is two walls of the model a few centimetres apart, crossing (the block's and the house's own): the front was laid
// on the one behind and found the other before it all the way. The brick house's west arch is a wing set back 0.4 to
// 0.9 m and turned 6 degrees off the mapped outline: half of a front laid along the outline stood behind the wall.
// `onModel`: the front is given on the model's own wall.
test('a front given on the model\'s own wall: the street on its left, the wall found where the line is',async()=>{
 const {modelFront}=await import('../scripts/shops.mjs');
 const f=modelFront({name:'A',kind:'clothes',from:[10,0],to:[0,0],door:.5});assert.deepEqual(f.a,[10,0]);assert.deepEqual(f.b,[0,0]);assert.deepEqual(f.out,[0,1],'heading west, the street on the left is south');
 assert.deepEqual(modelFront({name:'A',kind:'clothes',from:[0,5],to:[10,5],door:.5}).out,[0,-1],'heading east, north');assert.equal(modelFront({name:'A',kind:'clothes',from:[0,0],to:[1,0],door:.5}),null,'a metre of front is no shop');
 // a wall turned 6 degrees off the outline: the front on the wall's own line stands on it from end to end
 const wall=[[0,0,.9],[4,0,.5],[4,5,.5]],wall2=[[0,0,.9],[4,5,.5],[0,5,.9]],on=modelFront({name:'A',kind:'gadgets',from:[0,.9],to:[4,.5],door:.5});
 const got=onWall(on,[wall,wall2]);assert.ok(got,'found');assert.ok(Math.abs(got.moved)<.06,'the wall is where the line is: '+got.moved);
 const given=SHOPS.filter(s=>s.onModel);for(const n of ['KAPPEN','Passagen','SMÅ MINDER'])assert.ok(given.some(s=>s.name===n),n);assert.ok(given.filter(s=>s.place==='Østergade').length>=15,'Østergade\'s shops stand on the model\'s own wall pieces');for(const s of given)assert.ok(s.real&&s.seen&&s.house,s.name);
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/shops.json','utf8')),by=n=>file.shops.find(s=>s.name===n),k=by('KAPPEN'),g=by('Passagen'),m=by('SMÅ MINDER');assert.ok(k&&g&&m,'all three found their wall');
 assert.equal(k.kind,'clothes');assert.equal(g.kind,'gate');assert.equal(g.open,true,'a passage that stands open: glass doors in a dark opening, no bars');assert.match(fs.readFileSync('src/copenhagen/shops.js','utf8'),/if\(s\.open\)\{/);assert.ok(g.a[0]<k.b[0]&&g.b[0]<g.a[0],'the passage at the black house\'s west end, the shop east of it');assert.ok(k.out[1]>.9&&m.out[1]<-.9,'the black house looks south onto the square, the brick house north');
 assert.ok(Math.hypot(m.b[0]-m.a[0],m.b[1]-m.a[1])>=WALL.front&&m.b[0]<142.9,'the west arch, clear of the shoe shop in the other two');assert.equal(m.awning,'#1d1d1f');
});

// "I cannot enter this store" (Daniel, 25 Dec 2026). The helpers on ships 233 and 234 stopped at every threshold: a shop
// front's door was a dark panel on the house's wall. A shop with a `room` (scripts/shops.mjs shopRoom) is walked into: the
// model's wall is cut at the door, the room is notched out of the house's outline, and it is fitted out.
test('a shop one can walk into: a room behind the door, the wall cut, the outline notched, the front shut either side',async()=>{
 const {shopRoom,ROOM}=await import('../scripts/shops.mjs'),{shopRoomCut,roomNotches,SHOP_ROOM,notchArcades}=await import('../src/main-parts.js'),{cutArcades}=await import('../src/arcade-cut.js');
 assert.equal(SHOP_ROOM.h,SHOP.walkIn.h,'the cut is as high as the room the shop draws');assert.ok(SHOP_ROOM.fore<SHOP.out,'and stops behind the shop front');
 // a house 20 m by 12 m, its front along z = 0 looking north (out 0,-1), a shop on 3 to 13 m of it, the door in the middle
 const ring=[[0,0],[20,0],[20,12],[0,12]],front={name:'A',kind:'clothes',a:[3,0],b:[13,0],out:[0,-1],door:.5,y:1,top:4.38},room=shopRoom(front,ring);
 assert.deepEqual(room,{t0:2.4,t1:7.6,depth:4,door:5},'2.6 m either side of the door, 4 m deep');
 assert.equal(shopRoom({...front,windows:true},ring),null,'a front with no doorway has none');assert.equal(shopRoom({...front,kind:'gate'},ring),null);
 assert.equal(shopRoom(front,[[0,0],[20,0],[20,3.5],[0,3.5]]).depth,3,'a shallow house: a shallower room');assert.equal(shopRoom(front,[[0,0],[20,0],[20,2],[0,2]]),null,'too shallow: none');
 const taken=[];shopRoom(front,ring,ROOM,taken);assert.equal(shopRoom({...front,a:[20,2],b:[20,10],out:[1,0]},ring,ROOM,taken)?.depth,4,'a room round the corner that keeps clear of the first');assert.equal(shopRoom({...front,a:[5,0],b:[15,0]},ring,ROOM,taken),null,'one that would stand in the first: none');
 const s={...front,room},cut=shopRoomCut(s);assert.deepEqual([cut.a,cut.b,cut.depth,cut.box],[[5.35,0],[10.65,0],4.05,true],'5 cm past the room\'s walls: no wall of the model ends in a room wall\'s plane');assert.equal(cut.top,4.05,'the room\'s ceiling over the front\'s own level');
 const [n]=roomNotches([s,{...front}]);assert.deepEqual([n.a,n.b,n.depth],[[5.4,0],[10.6,0],4]);assert.equal(roomNotches([{...front}]).length,0);
 const house=[{id:'h',rings:[[...ring]],bbox:[0,0,20,12]}];assert.equal(notchArcades(house,roomNotches([s])),1);const cutRing=house[0].rings[0],inside=(r,x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],q=r[j];if((a[1]>z)!==(q[1]>z)&&x<(q[0]-a[0])*(z-a[1])/(q[1]-a[1])+a[0])c=!c;}return c;};
 assert.equal(inside(cutRing,8,2),false,'the room is no longer house to feet');assert.equal(inside(cutRing,8,5),true,'behind its back wall it is');assert.equal(inside(cutRing,4,2),true,'and beside it');
 // the parts of the model: a part with the front in its box carries the door's cut, apart from its covered walks
 const tiles=[{parts:[{id:'p',bbox:[0,0,20,12]},{id:'far',bbox:[100,100,120,112]}]}];tiles[0].parts.push({id:'next door',bbox:[9,0,30,12]});shopParts(tiles,[s]);assert.deepEqual(tiles[0].parts[0].rooms,[cut]);assert.equal(tiles[0].parts[0].arcades,undefined);assert.equal(tiles[0].parts[1].rooms,undefined);assert.deepEqual(tiles[0].parts[2].rooms,[cut],'a part the room reaches into, though the front is not in its box');assert.equal(tiles[0].parts[2].shops,undefined);
 assert.match(fs.readFileSync('src/building-worker.js','utf8'),/const cuts=part\.rooms\?\.length\?\[\.\.\.\(part\.arcades\|\|\[\]\),\.\.\.part\.rooms\]:part\.arcades;/);
 // the cut: the front wall behind the shop front, a second wall a hand behind it (Amagertorv's black house: it stood in the room, black, in front of the room's wall) and a party wall across the room all go inside the box; outside it they stay
 {const V=(x,y,z)=>[x,y,z,0,0],wall=(x0,z0,x1,z1,y0,y1)=>[[V(x0,y0,z0),V(x1,y0,z1),V(x1,y1,z1)],[V(x0,y0,z0),V(x1,y1,z1),V(x0,y1,z0)]],T=[...wall(0,0,20,0,0,12),...wall(0,.2,20,.25,0,12),...wall(8,0,8,12,0,12)],arr=new Float32Array(T.flat(2)),res=cutArcades(arr,{start:0,count:T.length*3},[cut]);
  assert.equal(res.cuts,1);let inBox=0,area=0;for(let i=0;i<res.count;i+=3){const t=[0,1,2].map(k=>Array.from(res.array.subarray((i+k)*5,(i+k)*5+3))),c=[0,1,2].map(k=>(t[0][k]+t[1][k]+t[2][k])/3),e=[0,1,2].map(k=>t[1][k]-t[0][k]),f=[0,1,2].map(k=>t[2][k]-t[0][k]);area+=Math.hypot(e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0])/2;if(c[0]>5.41&&c[0]<10.59&&c[2]>-.05&&c[2]<3.99&&c[1]<4.04)inBox++;}
  assert.equal(inBox,0,'nothing of the model is left in the room');assert.ok(Math.abs(area-(240*2+144-5.3*4.05*2-4.05*4.05))<.2,'and only the room is gone: '+area.toFixed(2));
  const far=cutArcades(arr,{start:0,count:T.length*3},[{...cut,a:[40,0],b:[45,0]}]);assert.equal(far.cuts,0,'a room elsewhere leaves the part as it was');assert.equal(far.array,arr);}
 // the room as the game fits it out: the front shut either side of the door, a counter, someone behind it; no dark panel in the doorway
 const sh=createShops({shops:[s],arcades:[]},()=>1),parts=sh.obstacles.map(o=>o.part);assert.equal(parts.filter(p=>p==='front').length,2,'the front wall either side of the door, to feet and cars');assert.ok(parts.includes('counter'));
 assert.equal(sh.cameraSolids.length,11,'and to the camera: the front either side of the room and of the door behind the wall\'s line, one strip before it, the room itself (to a walker outside it), its three walls, its two rows of shelves or rails');{const strips=sh.cameraSolids.filter(q=>q.strip!=null),b=strips[0].bbox;assert.equal(strips.length,1,'before the wall: one piece along the whole front (in four the boom of a walker along the window was cut wherever the next began)');assert.ok(Math.abs(b[0]-3)<.01&&Math.abs(b[2]-13)<.01&&Math.abs(b[1]+SHOP.lensOut)<.01&&Math.abs(b[3])<.01,'the whole front, the doorway too: '+b);}
 {const rooms=sh.cameraSolids.filter(q=>q.room);assert.equal(rooms.length,1);assert.equal(rooms[0].opens,sh.cameraSolids.find(q=>q.strip!=null).strip,'a walker in the room passes his own shop\'s strip: the boom runs out through the door');const room=rooms[0].bbox;assert.ok(Math.abs(room[0]-5.4)<.01&&Math.abs(room[2]-10.6)<.01&&Math.abs(room[1])<.01&&Math.abs(room[3]-4)<.01,'the room, from the wall\'s line in: '+room);}
 assert.equal(parts.filter(p=>p==='shelf').length,2,'the rails along the side walls stop feet too');assert.ok(sh.people.some(p=>p.staff&&p.z>2&&p.z<4),'staff behind the counter, in the room');
 assert.ok(SHOP.walkIn.side!==SHOP.walkIn.wall&&SHOP.walkIn.side!==SHOP.walkIn.ceiling&&/^#[0-9a-f]{6}$/.test(SHOP.walkIn.skirt),'the side walls in a tone of their own and a skirting board: the room is unlit, in one tone its corners could not be seen');assert.match(fs.readFileSync('src/copenhagen/shops.js','utf8'),/tquad\('plaster:'\+W\.side,at\(t,0,0\)/);
 const names=sh.group.children.map(m=>m.name);assert.ok(names.includes('Shop room'),'floor, walls and ceiling');assert.ok(!names.includes('Shop dark'),'the doorway stands open');
 const shut=createShops({shops:[{...front}],arcades:[]},()=>1);assert.ok(shut.group.children.some(m=>m.name==='Shop dark'),'a shop with no room keeps its dark door');assert.equal(shut.cameraSolids.length,2,'its whole front is a wall to the camera, in two pieces');{const [body,skin]=shut.cameraSolids.map(q=>q.bbox);assert.ok(Math.abs(body[0]-3)<.01&&Math.abs(body[2]-13)<.01&&Math.abs(body[1])<.01&&Math.abs(body[3]-SHOP.lens)<.01,'from the wall\'s line to '+SHOP.lens+' m behind it: '+body);assert.ok(Math.abs(skin[1]+SHOP.lensOut)<.01&&Math.abs(skin[3])<.01,'and '+SHOP.lensOut+' m before it: '+skin);}
 // the room's surfaces take no ambient occlusion: the mark is the pixel's alpha, read by the last pass
 {const {roomMaterial,NO_OCCLUSION,ROOM_MARK}=await import('../src/copenhagen/shops.js'),m=roomMaterial('#b9a583'),sd={uniforms:{},fragmentShader:'void main(){\n#include <dithering_fragment>\n}'};m.onBeforeCompile(sd);assert.ok(sd.fragmentShader.includes('#include <dithering_fragment>\n'+NO_OCCLUSION)&&sd.fragmentShader.startsWith('uniform float uRoomMark;'));assert.equal(sd.uniforms.uRoomMark,ROOM_MARK);assert.equal(ROOM_MARK.value,1,'1 like everything else until a frame goes through the last pass: straight to the page an alpha of 0 is a hole in the canvas');assert.equal((fs.readFileSync('src/main.js','utf8').match(/ROOM_MARK\.value=post\?0:1;/g)||[]).length,2,'set before each of the two draws');assert.equal(m.customProgramCacheKey(),'room-no-occlusion');
  const post=fs.readFileSync('src/post.js','utf8');assert.match(post,/float ao=mix\(1\.0,occ\.x,step\(0\.5,scene\.a\)\);/);assert.match(post,/c\+=uWetSky\*occ\.y\*ao\*step\(0\.5,scene\.a\);/);assert.ok(sh.group.children.filter(q=>q.name==='Shop room').every(q=>q.material.customProgramCacheKey()==='room-no-occlusion'));}
 // the file: most shops have a room, and every room is clear of the others
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/shops.json','utf8')),rooms=file.shops.filter(q=>q.room);assert.ok(rooms.length>=60,rooms.length+' rooms');
 const kappen=file.shops.find(q=>q.name==='KAPPEN');assert.ok(kappen.room&&kappen.room.depth>=3);for(const q of rooms)assert.ok(q.room.t1-q.room.t0>=ROOM.least&&q.room.door>=q.room.t0+SHOP.door.w/2+.05&&q.room.door<=q.room.t1-SHOP.door.w/2-.05,q.name+': the doorway opens into its room');
 assert.ok(!file.shops.some(q=>q.room&&(q.windows||q.kind==='gate')));
});

// The helper on ship 235: SKRÆDDEREN's name does not show, "the fascia is two white bands". The mint green house is a part
// whose walls mostly begin on its lower roofs; the house's middle foot is 8 m over the street, so nothing raised its
// ground floor over the shop, and on the street wall (which counts its floors from its own foot) the string course at
// 3.4 m lay across the sign band.
test('a house\'s first floor begins over its shop on the shop\'s own wall, wherever the house\'s other walls begin',async()=>{
 const {overShops,faceBands,buildingLevels,FaceFrame,SHOP_CLEAR}=await import('../src/facade-renderer.js');
 const wall=(nx,nz,d,s0,s1,y0,y1)=>({normal:{x:nx,y:0,z:nz},d,s0,s1,y0,y1,triangles:[]}),street=wall(0,-1,0,-12,0,-2.1,13) /* along a wall s = nz*x - nx*z */,faces=[street,wall(1,0,12,0,10,6.1,16),wall(-1,0,0,0,10,6.1,16),wall(0,1,10,0,12,6.1,16),wall(0,1,14,0,6,11,16)];
 const spec={estimated:true,storeys:5,groundStorey:3.38,windows:{height:1.5},storeyWindows:{}},shop={a:[12,0],b:[0,0],out:[0,-1],top:1.31};
 const F=new FaceFrame(street);assert.ok(buildingLevels(faces,spec).foot>5,'the house\'s middle foot is on its roofs');assert.ok(faceBands(buildingLevels(faces,spec),spec,F)[0].y1<shop.top,'as it was: the ground floor ended inside the sign band');
 const over=overShops(faces,spec,[shop]);assert.ok(over.groundStorey>spec.groundStorey);assert.ok(faceBands(buildingLevels(faces,over),over,F)[0].y1>=shop.top+SHOP_CLEAR-.011,'now over it: '+faceBands(buildingLevels(faces,over),over,F)[0].y1.toFixed(2));
 // a house whose walls all stand on the street is raised as before, once
 const plain=[street,wall(1,0,12,0,10,-2.1,13),wall(-1,0,0,0,10,-2.1,13),wall(0,1,10,0,12,-2.1,13)],p2=overShops(plain,spec,[shop]);assert.ok(Math.abs(p2.groundStorey-(shop.top+SHOP_CLEAR+2.1))<.011,String(p2.groundStorey));
 // a wall no higher than its shop raises nothing
 const low=[wall(0,-1,0,-12,0,-2.1,1.6),wall(1,0,12,0,10,-2.1,13),wall(-1,0,0,0,10,-2.1,13),wall(0,1,10,0,12,-2.1,13)];assert.ok(overShops(low,{...spec,groundStorey:5},[shop]).groundStorey===5);
});

// 29 Dec 2026: 29 clothes shops showed one rail and three figures (ten of fifteen fronts on Østergade alike, the helper on
// ship 234), and the jewellers, the homeware shops and the bicycle shop showed the electronics shop's tables of screens.
// A shop's `show` (scripts/shops.mjs SHOW) says what stands in its windows where the kind's own picture does not fit.
test('a shop shows what its name sells: its own window picture, by `show`',async()=>{
 const {SHOW,SHOPS}=await import('../scripts/shops.mjs'),file=JSON.parse(fs.readFileSync('public/cities/copenhagen/shops.json','utf8')),src=fs.readFileSync('src/copenhagen/shops.js','utf8');
 const names=new Set([...SHOPS.map(s=>s.name),...file.shops.map(s=>s.name)]),all=Object.values(SHOW).flat();assert.equal(new Set(all).size,all.length,'a shop shows one thing');for(const n of all)assert.ok(names.has(n),n+' is a shop');
 const KIND={men:['clothes'],dresses:['clothes'],shoes:['clothes'],folded:['clothes'],bakery:['cafe'],chemist:['market'],kebab:['tea'],counter:['gadgets','tea']},{PAINTED}=await import('../src/copenhagen/shop-pictures.js');
 for(const [show,list] of Object.entries(SHOW)){const kinds=KIND[show]||['gadgets'];for(const n of list)for(const s of file.shops.filter(q=>q.name===n)){assert.equal(s.show,show,n);assert.ok(kinds.includes(s.kind),n+' is a '+s.kind+' shop');assert.ok(PAINTED.includes(s.kind+':'+show),n+': '+s.kind+':'+show+' is painted');}
  if(['men','dresses','shoes','folded','jewels','home','bikes'].includes(show))assert.ok(src.includes(`kind==='${kinds[0]}'&&show==='${show}'`),'room() draws '+show);}
 for(const [n,show] of [['KLARSYN','glasses'],['LÆDERHUSET','leather'],['SÆBE & DUFT','soap'],['KONDITORIET','bakery'],['HUD & HELSE','chemist'],['SPYD & DEJ','kebab'],['VEKSEL','counter']])assert.ok(SHOW[show].includes(n),n+' shows '+show+': an optician showed vases, a leather shop bowls (round 73)');
 assert.ok(src.includes("else if(kind==='gadgets'&&show!=='counter')"),'a counter shop (the exchange office) falls through to the counter and its board');
 const clothes=file.shops.filter(s=>s.kind==='clothes'),by=new Map();for(const s of clothes)by.set(s.show||'',(by.get(s.show||'')||0)+1);assert.ok(by.size>=5&&Math.max(...by.values())<=clothes.length*.4,'no one picture in more than two clothes windows in five: '+JSON.stringify([...by]));
 // the pictures are keyed kind:show, a pane and the room's back wall alike
 const sh=createShops({shops:[{name:'A',kind:'clothes',show:'shoes',a:[3,0],b:[13,0],out:[0,-1],door:.5,y:1,top:4.38,room:{t0:2.4,t1:7.6,depth:4,door:5}}],arcades:[]},()=>1);
 assert.match(src,/shown=s\.show\?s\.kind\+':'\+s\.show:s\.kind/);assert.ok(!sh.group.children.some(m=>m.name==='Shop room'&&false));
});

// The helper on ship 236: nobody stood behind five counters of six, and KAPPEN's could not be talked to ("Walk a little
// closer to a passer-by"). The shops' people were drawn within 650 m of the middle of them all (Østergade's east end is
// 700 m from it), and only the walking crowd, the characters and the market's sellers were in the list of people to talk to.
test('the people behind the counters are drawn wherever a shop is, and can be talked to',async()=>{
 const main=fs.readFileSync('src/main.js','utf8'),{nearestTalker,TALK_DISTANCE}=await import('../src/people-interaction.js');
 assert.match(main,/for\(const l of \[mobility\?\.people,detailPeople,marketShopRenderer\?\.vendors,shopStaff\]\)/);assert.match(main,/shopStaff=shopPeople\.people\.filter\(q=>q\.staff\);/);
 assert.match(main,/range:Math\.max\(650,\.\.\.sp\.map\(q=>Math\.hypot\(q\.x-cx,q\.z-cz\)\)\)\+300,cells:crowdCells\(sp\)\}\)/,'drawn wherever a shop is, and moved only near the player');
 // the record a shop makes for its counter is one the conversation takes: standing still, talkable, across the counter
 const s={name:'A',kind:'clothes',a:[3,0],b:[13,0],out:[0,-1],door:.5,y:1,top:4.38,room:{t0:2.4,t1:7.6,depth:4,door:5}},sh=createShops({shops:[s],arcades:[]},()=>1),staff=sh.people.filter(p=>p.staff);
 assert.equal(staff.length,1);const p={id:'crowd-0',...staff[0]},player={x:p.x,z:p.z-1.3,travelMode:'walk'},world={buildings:{at:()=>null},roads:{at:()=>true},pavement:{at:()=>true},water:[]};
 assert.ok(1.3<TALK_DISTANCE);assert.equal(nearestTalker(player,[p],world),p,'from before the counter, 1.3 m off');assert.equal(nearestTalker({...player,travelMode:'car'},[p],world),null);
 // and is called what they are: on ship 236's tree the counter's person was a "Passerby" who "Notices the little things"
 {const {characterFor}=await import('../src/conversation-dialogue.js'),c=characterFor(p),walker=characterFor({id:'crowd-0',x:1,z:1});assert.equal(c.label,'Shop assistant');assert.equal(c.description,'Works in the shop');assert.equal(walker.label,'Passerby');assert.ok(c.name&&c.profile.about);}
 // every shop's people are within the crowd's range of their middle
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/shops.json','utf8')),all=createShops(file,()=>0).people,cx=all.reduce((t,q)=>t+q.x,0)/all.length,cz=all.reduce((t,q)=>t+q.z,0)/all.length,far=Math.max(...all.map(q=>Math.hypot(q.x-cx,q.z-cz)));
 assert.ok(far>650,'the farthest of them is '+Math.round(far)+' m from the middle: further than the crowd\'s default range');assert.ok(all.filter(q=>q.staff).length>=60,all.filter(q=>q.staff).length+' behind counters');
 // the crowd by cells: everyone in one cell and one only, no one further from its middle than its reach, the cells small against the whole
 {const {crowdCells}=await import('../src/market-life.js'),cells=crowdCells(all),seen=new Set();for(const c of cells)for(const i of c.members){assert.ok(!seen.has(i));seen.add(i);assert.ok(Math.hypot(all[i].x-c.x,all[i].z-c.z)<=c.r+1e-9);}
  assert.equal(seen.size,all.length);assert.ok(cells.length>=8,cells.length+' cells');assert.ok(Math.max(...cells.map(c=>c.r))<=120*Math.SQRT2/2+1e-9,'a cell reaches no further than half its diagonal');
  const two=crowdCells([{x:1,z:1},{x:3,z:1},{x:500,z:1}]);assert.equal(two.length,2);assert.deepEqual(two[0].members,[0,1]);assert.equal(two[0].x,2);assert.equal(two[0].r,1);assert.equal(two[1].r,0);}
});
test('under a cloth over the door the walking camera stays in the room',()=>{
 // KONDITORIET on ship 237: facing the counter, the lens went out through the door and stood above the canopy, the picture its white cloth
 const base={a:[3,0],b:[13,0],out:[0,-1],door:.5,y:1,top:4.38,room:{t0:2.4,t1:7.6,depth:4,door:5}},room=s=>createShops({shops:[{...base,...s}],arcades:[]},()=>1).cameraSolids.find(q=>q.room);
 assert.notEqual(room({name:'A',kind:'clothes'}).opens,undefined,'a plain front: the boom runs out through the door');
 for(const s of [{name:'B',kind:'cafe'},{name:'C',kind:'grocer'},{name:'D',kind:'gadgets',awning:'#7a1f26'}])assert.equal(room(s).opens,undefined,s.kind+': the front is a wall to the walker\'s own lens too');
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/shops.json','utf8')),k=file.shops.find(s=>s.name==='KONDITORIET');assert.ok(k.room&&(k.awning||k.kind==='cafe'));
});

