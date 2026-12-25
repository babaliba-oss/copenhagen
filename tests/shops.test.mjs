import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SHOPS,SNAP,shopFront} from '../scripts/shops.mjs';
import {createShops,SHOP} from '../src/copenhagen/shops.js';
import {shopSpurs} from '../src/mobility-pack.js';
import zlib from 'node:zlib';
import {shopParts} from '../src/main-parts.js';
import {analyseBuilding} from '../src/building-detail.js';
import {createFacade,shopSpans,cutRuns} from '../src/facade-renderer.js';
import {estimatedFacade} from '../src/facade-data.js';

// Shops in house fronts. Daniel, 25 Dec 2026, at Nørreport: "also the shops there, like in real life... mcdonalds,
// 365. Just change the names. And we can have people going inside, eating, doing groceries".
const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/shops.json','utf8'));

test('every shop is a looked-up place under a made-up name',()=>{
 const real=/mcdonald|7.?eleven|365|netto|joe|juice|burger king|starbucks|humac|apple|emmerys|normal|matas/i;
 for(const s of SHOPS){assert.ok(!real.test(s.name),s.name+' is no real shop\'s name');assert.ok(s.real&&s.seen&&s.place&&s.house,s.name+': what is there in reality, where it was seen, which house');assert.ok(SHOP.looks[s.kind],s.name+': a kind the game draws');}
 assert.equal(new Set(SHOPS.map(s=>s.name)).size,SHOPS.length);
 assert.equal(file.shops.length,SHOPS.length,'every shop found its house front');
 for(const s of file.shops){const len=Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1]);assert.ok(len>=3&&len<30,s.name+' '+len.toFixed(1)+' m');assert.ok(Math.abs(Math.hypot(...s.out)-1)<.01);assert.ok(Math.abs((s.b[0]-s.a[0])*s.out[0]+(s.b[1]-s.a[1])*s.out[1])<.05*len,'out is square to the front');assert.ok(s.door>0&&s.door<1);}
});

test('a front is set on the house\'s outline and looks out of it',()=>{
 const ring=[[0,0],[20,0],[20,10],[0,10],[0,0]];
 const f=shopFront({name:'A',kind:'grocer',from:[4,-.4],to:[14,.3],door:.5},ring);assert.deepEqual(f.a,[4,0]);assert.deepEqual(f.b,[14,0]);assert.deepEqual(f.out,[0,-1]);
 assert.equal(shopFront({name:'A',kind:'grocer',from:[4,-SNAP-1],to:[14,0],door:.5},ring),null,'a point off the house: left out');
 assert.equal(shopFront({name:'A',kind:'grocer',from:[4,0],to:[5,0],door:.5},ring),null,'a metre of front is no shop');
});

test('a shop front: band, door, windows, what stands outside, people, a way in',()=>{
 const sh=createShops({shops:[{name:'HVERDAG',kind:'grocer',a:[0,0],b:[12,0],out:[0,-1],door:.25},{name:'BØFHUSET',kind:'burger',a:[12,0],b:[22,0],out:[0,-1],door:.5}]},()=>2);
 const names=sh.group.children.map(m=>m.name);for(const part of ['Shop band','Shop frame','Shop dark','Shop awning','Shop crate','Shop wood'])assert.ok(names.includes(part),part);
 assert.equal(sh.doors.length,2);const [d]=sh.doors;assert.ok(d.wall,'the way in passes the house wall');assert.ok(d.out[1]<0&&d.in[1]>0,'from the pavement to inside the house');assert.ok(Math.abs(d.out[0]-3)<.01&&Math.abs(d.in[0]-3)<.01);
 const y=sh.group.children.flatMap(m=>[...m.geometry.attributes.position.array].filter((v,i)=>i%3===1));assert.ok(Math.min(...y)>=2-1e-6,'on the ground it was given');assert.ok(Math.max(...y)<2+4.5);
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
 assert.equal(n,with_.length);assert.ok(n>=2&&n<=4,n+' parts');assert.equal(with_.reduce((k,{p})=>k+p.shops.length,0),file.shops.length,'every shop on one part');for(const {p} of with_)for(const q of p.shops)assert.deepEqual(Object.keys(q),['a','b','out']);
 assert.equal(shopParts(index.tiles,null),0);assert.ok(!index.tiles.some(t=>t.parts.some(p=>p.shops)),'and off again');shopParts(index.tiles,file.shops);
 const detail=fs.readFileSync('src/building-detail.js','utf8');assert.match(detail,/createFacade\(analysis\.faces,described,part\.shops\)/);
 const parts=fs.readFileSync('src/main-parts.js','utf8');assert.match(parts,/data\.shops=city\.id==='copenhagen'\?\(await json\(dataUrl\('shops\.json'\)\)\.catch\(\(\)=>null\)\)\?\.shops\|\|null:null;if\(data\.shops\)\{const n=shopParts\(roofIndex\.tiles,data\.shops\);/,'before the houses are drawn');
 // the café's house: fewer guessed bays with its shop than without, the rest of the house as it was
 const {t,p}=with_.find(({p})=>p.id==='kk-osm-way-47119800');let b=fs.readFileSync('public/cities/copenhagen/'+t.file);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const array=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4));
 const an=analyseBuilding(array,p,null),spec=estimatedFacade(p,{});assert.equal(spec.ground.type,'shops','a house whose ground storey the game guesses as shops');
 const bare=createFacade(an.faces,spec).windows,own=createFacade(an.faces,spec,p.shops).windows,again=createFacade(an.faces,spec).windows;assert.ok(own<bare&&bare-own>=3&&bare-own<=7,bare+' windows and bays without, '+own+' with');assert.equal(again,bare,'a house built after it is not cut by the last one\'s shops');
});
