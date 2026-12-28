import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {STRAND,quayFrame,quayLevels,quayRing,onQuaySteps,strandDecks,quayMetro,strandFurniture,createGammelStrand,fishwife,quayStands,STANDS} from '../src/copenhagen/gammel-strand.js';
import {createShops} from '../src/copenhagen/shops.js';
import {HOJBRO,createHojbroPlads,hojbroFurniture,rider,stork} from '../src/copenhagen/hojbro-plads.js';

// Gammel Strand and Højbro Plads (docs/places/gammel-strand.md, docs/places/hojbro-plads.md). Daniel, 28 Dec 2026: "that building
// does not exist there in gammel strand, there's a metro entry / And on that street at the end there's a statue / also the statue
// in gammel strand, cmon bro... looks like shit / in there there's not a frisor, but a 7eleven / In there there's a big statue /
// also in gammel strand you can go down on some stairs closer to the water".
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8'),flat=()=>-3.8;
const bounds=g=>{g.computeBoundingBox();return g.boundingBox;};

test('the metro\'s stair and lift stand where the map\'s two outlines were drawn as houses',()=>{
 const st=quayMetro({wells:[{place:'x'}],pavilions:[],gone:['a']});quayMetro(st);
 assert.equal(st.wells.length,2,'the stair once, however often the file is read');assert.equal(st.pavilions.length,1);
 assert.deepEqual(st.gone,['a','osm-way-729998643','osm-way-729998647']);
 const w=st.wells[1],p=st.pavilions[0];assert.equal(w.rail,'glass');assert.equal(w.open,true);assert.equal(w.signs,'M');assert.ok(p.lift);
 assert.ok(w.cross<5,'the hall at the stair\'s foot stays inside the quay\'s wall (at 6 m its dark end stood on the lower quay)');assert.ok(w.steps*.165<2.2,'the well\'s foot stays over the canal\'s level (quay about -3.8, water -6): deeper, the plane of water under the harbour showed in it');
 // the lift's box clear of the stair's well, both on the quay (inland of the water line)
 const l=Math.hypot(...STRAND.stair.down),ux=STRAND.stair.down[0]/l,uz=STRAND.stair.down[1]/l;
 for(const [x,z] of p.ring){const dx=x-w.at[0],dz=z-w.at[1];assert.ok(Math.abs(dx*ux+dz*uz)>w.half[0]+.5||Math.abs(dz*ux-dx*uz)>w.half[1]+.5,'lift clear of the well');assert.ok(!onQuaySteps(x,z,0),'lift on the quay');}
 assert.equal(quayMetro(null),null);
 const parts=read('../src/main-parts.js');assert.ok(parts.includes('quayMetro(await json(dataUrl(\'stations.json\'))'),'the stations file passes through quayMetro before the houses are marked');
 const wells=JSON.parse(read('../public/cities/copenhagen/stations.json')).wells.length;assert.ok(wells+1<=12,'one more well still fits the ground\'s pits (MAX_PITS)');
});

// Daniel, 28 Dec 2026, of the first try (a block of steps 27 m long): "it's not like this, check maps. It goes on the whole length".
test('a lower quay runs along the whole street close over the water, a flight down to it at each end',()=>{
 const Q=STRAND.quay,{P,S,L,corners}=quayFrame(),lv=quayLevels(flat),K=Q.stair;
 assert.ok(L>100,'the whole length of the street, not a piece of it: '+L.toFixed(0)+' m');assert.ok(Q.line[0][0]<140&&Q.line.at(-1)[0]>230,'from the street\'s west end to the bridge');
 assert.ok(Q.width>=2.8&&Q.width<=3.6,'some three metres wide');assert.ok(Q.level>-6+.6&&Q.level<-6+1.1,'close over the water (it lies at -6)');assert.ok(-3.8-Q.level>1.1,'well under the street');
 // the frame: a point set out along and out comes back as it was set, also past a corner
 for(const [s,o] of [[5,1],[40,2.5],[corners[2]+.4,1.2],[L-3,.5],[60,-1]]){const [s2,o2]=S(...P(s,o));assert.ok(Math.abs(s2-s)<.06&&Math.abs(o2-o)<.06,`(${s},${o}) -> (${s2.toFixed(2)},${o2.toFixed(2)})`);}
 // the walk's height: street level on each landing, down a step at a time, level between
 for(const e of [0,1]){const E=lv.ends[e];assert.ok(E.n>=6&&E.rise<=.18,'easy steps');assert.ok(Math.abs(E.top-(-3.8+K.sill))<1e-9,'the landing a low sill over the street');assert.ok(K.sill>.1&&K.sill<.3);assert.equal(lv.at(e?L-1:1),E.top);
  let last=E.top;for(let d=K.landing+.01;d<K.landing+E.run+1;d+=K.going){const y=lv.at(e?L-d:d);assert.ok(y<=last+1e-9&&last-y<=E.rise+1e-9,'never more than one riser');last=y;}assert.ok(Math.abs(last-Q.level)<1e-9);}
 assert.equal(lv.at(L/2),Q.level);
 // the deck: one outline, the walk over the water and the landings' reach onto the quay; on and off at the landings only
 const [d]=strandDecks(flat),ring=quayRing();assert.equal(d.id,'gammel-strand-quay');assert.equal(d.rings[0].length,ring.length);
 const inside=(x,z)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]))c=!c;}return c;};
 assert.ok(inside(...P(50,1.5))&&inside(...P(1,-1))&&inside(...P(L-1,-1)),'the walk and both landings\' reach');assert.ok(!inside(...P(50,-.5))&&!inside(...P(50,Q.width+.3)),'not the wall, not the water');
 assert.equal(d.ends(...P(1,-1.5)),true);assert.equal(d.ends(...P(L-1,-1.5)),true);assert.equal(d.ends(...P(50,-1.5)),false,'no way over the wall');assert.equal(d.ends(...P(50,Q.width+.5)),false,'nor off into the water');assert.equal(d.ends(...P(1,2)),false);
 assert.ok(Math.abs(d.heightAt(...P(50,1.5))-Q.level)<1e-9);assert.ok(Math.abs(d.heightAt(...P(1,-1))-lv.ends[0].top)<1e-9);
 // boats and the registers' furniture keep out of it
 assert.ok(onQuaySteps(...P(50,1)));assert.ok(onQuaySteps(...P(50,-.3)),'the wall too');assert.ok(!onQuaySteps(...P(50,-3)));assert.ok(!onQuaySteps(...P(L+4,1)));assert.ok(onQuaySteps(...P(50,Q.width+2),2.5));
 const main=read('../src/main.js');assert.ok(main.includes('addRaisedDecks(gs.decks)'));assert.ok(main.includes('!onQuaySteps(b[0],b[1],2.5)'),'no boat moored in it');
});

test('the lower quay is built: setts and a granite edge, a wall in blocks that holds, rails, benches, buoys, mooring posts',()=>{
 const Q=STRAND.quay,{L}=quayFrame(),k=createGammelStrand(flat),ms=k.group.children.filter(c=>c.name.startsWith('Gammel Strand: the lower quay')),m=ms[0];assert.deepEqual(ms.map(c=>c.name.split(', ')[1]).sort(),['ashlar','setts','slab'],'the walk in scanned setts, slabs of granite, blocks of granite: no face in a flat colour');
 for(const c of ms){assert.ok(c.geometry.attributes.uv&&c.geometry.attributes.color&&c.geometry.attributes.normal,c.name);assert.match(c.material.name,/^Scanned /);}
 let lo=Infinity,hi=-Infinity,n=0;for(const c of ms){const p=c.geometry.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i);lo=Math.min(lo,y);hi=Math.max(hi,y);if(Math.abs(y-Q.level)<1e-6)n++;}}
 assert.ok(lo<-6.5,'its face goes down under the water');assert.ok(Math.abs(hi-(-3.8+Q.wall.h))<.05,'the wall\'s coping a seat\'s height over the street');assert.ok(n>200,'a long level walk');
 {const u=ms.find(c=>c.name.endsWith('setts')).geometry.attributes.uv;let a=Infinity,b=-Infinity;for(let i=0;i<u.count;i++){a=Math.min(a,u.getX(i));b=Math.max(b,u.getX(i));}assert.ok(b-a>L*.8,'the setts are laid along the quay in metres: '+(b-a).toFixed(0));}
 const walls=k.obstacles.filter(o=>o.kind==='wall');assert.ok(walls.length>=5);const len=walls.reduce((s,o)=>s+Math.hypot(o.rings[0][1][0]-o.rings[0][0][0],o.rings[0][1][1]-o.rings[0][0][1]),0);
 assert.ok(Math.abs(len-(L-2*Q.stair.landing))<.5,'the wall from landing to landing, open only at the two landings: '+len.toFixed(1));
 assert.equal(k.count.benches,1+Q.benches.length);assert.equal(k.count.steps.length,2);assert.equal(k.count.length,Math.round(L));
 // nothing built on the fishwife, the lift or the metro's stair
 for(const at of [STRAND.fishwife.at,STRAND.lift.at,STRAND.stair.at])assert.ok(!onQuaySteps(...at,.5));
});

test('the fishwife looks at the street from her plinth; a bench at the stair; nothing mapped stands in the way',()=>{
 const k=createGammelStrand(flat);assert.equal(k.count.statues,1);
 assert.deepEqual(k.obstacles.slice(0,2).map(o=>o.id),['gammel-strand-fishwife','gammel-strand-bench']);
 const F=STRAND.fishwife,face=[Math.sin(F.yaw),Math.cos(F.yaw)];assert.ok(face[1]<-.9,'she looks north, at the houses');assert.ok(!onQuaySteps(...F.at,.5));
 const b=bounds(fishwife());assert.ok(b.max.y>1.8&&b.max.y<2.1,'a little over life size');assert.ok(b.max.z>.4,'her hands and the fish before her');
 const names=k.group.children.map(c=>c.name);for(const n of ['Gammel Strand: the lower quay, setts','Gammel Strand: fishwife','Gammel Strand: plinth','Gammel Strand: benches, rails and posts'])assert.ok(names.includes(n),n);assert.equal(typeof k.cast,'function');assert.equal(k.cast(null),false,'no models: the plain figure stays');
 const it=[{x:STRAND.stair.at[0],z:STRAND.stair.at[1],k:'lamp'},{x:STRAND.lift.at[0],z:STRAND.lift.at[1],k:'bin'},{x:200,z:250,k:'bin'}];assert.equal(strandFurniture(it),2);assert.equal(it.length,1);
});

test('Absalon rides on a tall pedestal of granite and brick, looking down the square',()=>{
 const A=HOJBRO.absalon,h=A.courses.reduce((s,c)=>s+c[2],0);assert.ok(h>4.5&&h<5.5,'a pedestal of some five metres');
 for(let i=1;i<4;i++)assert.ok(A.courses[i][0]<A.courses[i-1][0]&&A.courses[i][1]<A.courses[i-1][1],'steps, block and shaft draw in');
 assert.ok(A.courses[5][0]>A.courses[3][0],'the cornice stands out over the shaft');assert.match(A.courses[3][3],/^#[67]/,'the shaft in dark red brick');
 assert.ok(Math.abs(A.yaw)<.3,'the horse walks south, to the palace');
 const b=bounds(rider());assert.ok(b.max.y>3&&b.max.y<3.5);assert.ok(b.max.z>1.5,'the horse\'s head before it');assert.ok(b.max.x>.9,'the right arm out with the axe');
 const k=createHojbroPlads(()=>-3.4),o=k.obstacles.find(q=>q.id==='hojbro-absalon');assert.ok(o&&o.height>9,'some ten metres to the axe');assert.ok(k.group.children.some(c=>c.name==='Højbro Plads: Absalon'),'horse and rider a mesh of their own, recast when the models are in');assert.equal(k.cast(null),false,'no models: the plain shapes stay');
 assert.ok(!/add\(rider\([^)]*\),249,227/.test(read('../src/copenhagen/landmarks.js')),'the old rider on a box is gone from the square');
 assert.ok(read('../src/main.js').includes('createHojbroPlads(groundAt)'));
});

test('the Stork Fountain stands on Amagertorv: a low nine-sided basin, three storks under a wide bowl',()=>{
 const F=HOJBRO.fountain;assert.equal(F.sides,9);assert.equal(F.storks,3);assert.ok(F.basin[2]>=.4&&F.basin[2]<=.55,'a rim to sit on');assert.ok(F.basin[0]-F.basin[1]>=.5,'a broad coping');
 assert.ok(F.bowl[0]>F.foot[0]&&F.bowl[1]>3,'the bowl over the birds, wider than the foot');
 const st=stork(),b=bounds(st);assert.ok(b.max.y>1.3,'neck up, wings lifted');assert.ok(b.max.x>.6&&b.min.x<-.6,'wings wide');assert.ok(b.max.z>.7,'a long bill');assert.ok(st.attributes.position.count/3>500,'a body, a neck, wings in feathers and legs: no three blobs');assert.ok(st.attributes.normal);
 const k=createHojbroPlads(()=>-2.76),o=k.obstacles.find(q=>q.id==='amagertorv-stork-fountain');assert.equal(k.count.storks,3);assert.equal(o.rings[0].length,9);
 for(const [x,z] of o.rings[0])assert.ok(Math.abs(Math.hypot(x-F.at[0],z-F.at[1])-F.basin[0])<.2);
 // the toilets' cabin (they lie under the ground) and what the registers put in the basin or on Absalon's steps are not drawn
 const it=[{x:HOJBRO.toilets.at[0],z:HOJBRO.toilets.at[1],k:'toilet'},{x:F.at[0]+2,z:F.at[1],k:'bin'},{x:HOJBRO.absalon.at[0]+.5,z:HOJBRO.absalon.at[1]+1,k:'bench'},{x:F.at[0]+9,z:F.at[1],k:'bin'},{x:HOJBRO.toilets.at[0],z:HOJBRO.toilets.at[1]+1,k:'bin'}];
 assert.equal(hojbroFurniture(it),3);assert.deepEqual(it.map(q=>q.k),['bin','bin']);
});

// Of the first try (the door in the side wall, the cut corner blank): "that bricked off corner should be the entrance to the store. I told you
// to check maps. Make it 1:1" (Daniel, 28 Dec 2026).
test('the corner of Højbro Plads: the convenience shop\'s door in the cut corner, its windows on both streets, souvenirs next door',()=>{
 const file=JSON.parse(read('../public/cities/copenhagen/shops.json')),near=file.shops.filter(s=>Math.hypot(s.a[0]-276,s.a[1]-233)<12),shop=near.filter(s=>s.name==='KVIKKØB');
 assert.equal(shop.length,3,'the corner and a front on each street');const door=shop.filter(s=>!s.windows),sides=shop.filter(s=>s.windows);assert.equal(door.length,1);assert.equal(sides.length,2);
 const d=door[0];assert.ok(Math.abs(d.out[0])>.4&&Math.abs(d.out[1])>.4,'the doorway looks out of the cut corner, between the two streets');assert.ok(Math.hypot(d.b[0]-d.a[0],d.b[1]-d.a[1])<4.5);assert.equal(d.door,.5);
 assert.ok(d.out[0]<0&&d.out[1]>0,'to the south-west, onto the square\'s end');
 for(const s of sides)assert.ok(Math.min(Math.hypot(s.a[0]-d.a[0],s.a[1]-d.a[1]),Math.hypot(s.a[0]-d.b[0],s.a[1]-d.b[1]))<1.2,'each begins at the corner');
 const souv=near.find(s=>s.name==='DANSKE MINDER');assert.ok(souv&&Math.abs(souv.out[0]-sides.find(s=>s.out[0]<-.9).out[0])<.02,'on the square\'s front, next to the shop\'s window');
 const src=read('../scripts/shops.mjs');assert.ok(!/name:'[^']*(7.?eleven)/i.test(src),'no real chain\'s name on the model');
 // a front of windows only: band and windows, no doorway, no way in, nothing set out
 const blind=createShops({shops:[{name:'KVIKKØB',kind:'market',a:[0,0],b:[8,0],out:[0,-1],door:.5,windows:true}]},()=>0),open=createShops({shops:[{name:'KVIKKØB',kind:'market',a:[0,0],b:[8,0],out:[0,-1],door:.5}]},()=>0);
 assert.equal(blind.doors.length,0);assert.equal(open.doors.length,1);assert.equal(blind.people.length,0);assert.equal(blind.obstacles.length,0);
 const names=m=>m.group.children.map(c=>c.name);assert.ok(names(blind).includes('Shop band')&&names(blind).includes('Shop frame'));assert.ok(!names(blind).includes('Shop dark'),'no dark doorway');assert.ok(names(open).includes('Shop dark'));
 const h=JSON.parse(read('../public/cities/copenhagen/house-colours.json')).houses['kk-osm-way-132681350'];assert.ok(h&&/street view/.test(h.seen));
 // pale render, not brick: the wall shader lays bricks where red stands clear of green and blue (facade-grain.js)
 const lin=v=>{const c=parseInt(v,16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;},[r,g,b]=[1,3,5].map(i=>lin(h.wall.slice(i,i+2)));assert.ok(r-Math.max(g,b)*1.1<.06,'reads as render');
});

test('the benches and the mooring posts on the lower walk hold a walker: holes in the walked outline',async()=>{
 const {pointInPolygon}=await import('../src/geo.js'),flat=()=>-3.8,Q=STRAND.quay,[d]=strandDecks(flat),holes=quayStands(flat),{P,S}=quayFrame();
 assert.equal(holes.length,Q.benches.length+Q.bollards);assert.equal(d.rings.length,1+holes.length);assert.deepEqual(d.rings[0],quayRing());
 const on=(x,z)=>pointInPolygon(x,z,d.rings),mid=h=>[(h[0][0]+h[2][0])/2,(h[0][1]+h[2][1])/2];
 for(const [i,h] of holes.entries()){const [x,z]=mid(h),[s0]=S(x,z);assert.ok(!on(x,z),'no standing in it: '+i);
  // the walk goes on past it: across the walk at its middle there is a way for a walker's middle point, also where a post stands right across from a bench (the third bench has one)
  let free=0;for(let o=0;o<=Q.width;o+=.05){const q=P(s0,o);if(on(q[0],q[1]))free+=.05;}assert.ok(free>=.8,'room to pass '+i+': '+free.toFixed(2));}
 assert.ok(STANDS.body>=.25&&STANDS.bench.half>=.8&&STANDS.post>=.16,'as large as what is built: the bench 1.7 m long, the post 0.16 m in radius');
 // the built bench stands inside its hole
 const k=createGammelStrand(flat),m=k.group.children.find(c=>c.name==='Gammel Strand: benches, rails and posts');assert.ok(m);
 assert.match(read('../src/terrain.js'),/d\?\.ends&&!d\.ends\(to\.x,to\.z\)/,'stepping off the deck where it has no end is held (deckBlocks)');
});
