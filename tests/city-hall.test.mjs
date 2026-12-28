// The City Hall's front and the terrace before it (docs/places/raadhuspladsen.md), round 56: src/copenhagen/city-hall.js.
// The front's floors and windows are house-colours.json `front` (tests/house-colours.test.mjs holds the rules for that).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {HALL,createCityHall,terraceRing,inTerrace,terraceLevel,terraceHeight,stepAt,terraceBars,hallDecks,hallFurniture,hallMiddle,railOut,footOut,edgeOut} from '../src/copenhagen/city-hall.js';
import {encodeTerrain,decodeTerrain,setTerrain,groundAt,setRaisedDecks,addRaisedDecks,raisedDeckAt,rideDeck,deckBlocks} from '../src/terrain.js';

const root='public/cities/copenhagen',H=HALL,[ax,az]=H.at,[ux,uz]=H.along,[nx,nz]=H.out,m=hallMiddle(),half=(H.span[1]-H.span[0])/2;
const P=(s,d)=>[ax+ux*s+nx*d,az+uz*s+nz*d],S=(x,z)=>[(x-ax)*ux+(z-az)*uz,(x-ax)*nx+(z-az)*nz],here=[{id:H.id}];
const mesh=(k,n)=>{const q=k.group.children.find(c=>c.name==='City Hall '+n);assert.ok(q,n);const p=q.geometry.attributes.position;for(let i=0;i<p.count;i++)assert.ok(Number.isFinite(p.getX(i))&&Number.isFinite(p.getY(i))&&Number.isFinite(p.getZ(i)),n+' has no broken corner');q.geometry.computeBoundingBox();return q;};
// the square as the elevation model has it: 0.3 at the door, falling to -0.9 out on the square
const lie=(x,z)=>{const [,d]=S(x,z);return Math.max(-.9,Math.min(.3,.3-.07*Math.max(0,d)));};

test('the front is the model\'s own wall: its two ends are the part\'s west-most and north-most points',()=>{
 assert.ok(Math.abs(Math.hypot(ux,uz)-1)<.001&&Math.abs(Math.hypot(nx,nz)-1)<.001&&Math.abs(ux*nx+uz*nz)<.001,'along the wall and square out of it');
 const ix=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),part=ix.tiles.flatMap(t=>t.parts).find(p=>p.id==='kk-'+H.id);assert.equal(part.name,'Københavns Rådhus');assert.equal(part.abs,1,'its heights are the world\'s');
 const west=P(H.span[0],H.wall.d[0]),north=P(H.span[1],H.wall.d[1]);assert.ok(Math.abs(west[0]-part.bbox[0])<.3,'the west end at the part\'s west side: '+west[0].toFixed(2)+' against '+part.bbox[0]);assert.ok(Math.abs(north[1]-part.bbox[1])<.3,'the north end at the part\'s north side: '+north[1].toFixed(2)+' against '+part.bbox[1]);
 assert.ok(H.span[1]-H.span[0]>70&&H.span[1]-H.span[0]<72&&H.wall.top>23&&H.wall.top<24.5,'71 m wide, 24 m to the top of the wall');
 // out is toward the square: the Dragon Fountain lies before the front
 const mon=JSON.parse(fs.readFileSync(`${root}/monuments.json`,'utf8')).items,f=mon.find(q=>q.name==='Dragespringvandet');assert.ok(S(f.x,f.z)[1]>40);
 // the register's figure over the door stands on the door's axis, in the wall
 const fig=mon.find(q=>q.name==='Ærkebiskop Absalon'),[fs0,fd]=S(fig.x,fig.z);assert.ok(Math.abs(fs0-m)<1&&fd<0&&fd>-3,'the gilt figure\'s place: '+(fs0-m).toFixed(2)+' m off the axis');
 const hc=JSON.parse(fs.readFileSync(`${root}/house-colours.json`,'utf8')).houses['kk-'+H.id];assert.equal(hc.wall,H.colour.brick,'the battlements and bays are the house\'s own brick');assert.equal(hc.front.storeys,3,'three floors, not the 25 its tower\'s height gave');assert.equal(hc.front.storeyWindows['0'].shape,'arch');
 const [r,g,b]=[1,3,5].map(i=>parseInt(hc.roof.slice(i,i+2),16));assert.ok(Math.abs(r-g)<12&&Math.abs(g-b)<12&&r<110,'a dark grey slate roof, not copper green');
});

test('the terrace: behind a balustrade on a shallow curve, open between the two lamp columns the lighting register has',()=>{
 const furn=JSON.parse(fs.readFileSync(`${root}/furniture.json`,'utf8')).items,masts=furn.filter(it=>it.k==='mast-lamp'&&inTerrace(it.x,it.z));assert.equal(masts.length,2,'two masts before the door in the register');
 for(const side of [-1,1]){const c=P(m+side*H.opening,railOut(H.opening)),near=Math.min(...masts.map(it=>Math.hypot(it.x-c[0],it.z-c[1])));assert.ok(near<.5,'a lamp column '+near.toFixed(2)+' m from the register\'s mast');}
 assert.ok(railOut(0)>14.5&&railOut(0)<16&&railOut(half)>7&&railOut(half)<11,'15 m out by the door, about 9 m at the front\'s ends');assert.ok(railOut(10)>railOut(20)&&railOut(20)>railOut(30)&&Math.abs(railOut(-17)-railOut(17))<1e-9);
 // the steps' foot lies further out than the balustrade in the middle and meets it to either side
 assert.ok(footOut(0)>19&&footOut(0)<20.2&&footOut(0)-railOut(0)>3.5);let meet=0;for(let d=H.opening;d<half;d+=.1)if(footOut(d)>railOut(d)+H.terrace.rail[1]/2)meet=d;assert.ok(meet>16&&meet<21,'the steps die into the balustrade '+meet.toFixed(1)+' m from the axis');assert.equal(edgeOut(30),railOut(30)+H.terrace.rail[1]/2);
 const ring=terraceRing();let area=0;for(let i=0,j=ring.length-1;i<ring.length;j=i++)area+=ring[j][0]*ring[i][1]-ring[i][0]*ring[j][1];area=Math.abs(area)/2;assert.ok(area>950&&area<1250,'about 1,100 m2: '+area.toFixed(0));
 assert.ok(inTerrace(...P(m,5))&&inTerrace(...P(m,19))&&!inTerrace(...P(m,20.5))&&inTerrace(...P(m-30,8))&&!inTerrace(...P(m-30,13))&&!inTerrace(...P(-2,3))&&!inTerrace(...P(m,-2)));
 // what the registers have on it is left out: the two masts (built here) and a bin
 const items=furn.map(it=>({...it})),n=hallFurniture(items);assert.ok(n>=2&&n<=5,n+' pieces');assert.equal(items.filter(it=>it.k==='mast-lamp'&&inTerrace(it.x,it.z)).length,0);assert.equal(items.length,furn.length-n);
});

test('the steps: five, fanned round one point, each a step up; the floor level above them',()=>{
 const T=H.steps,L=.4,tread=(T.foot-T.top)/T.n;assert.equal(T.n,5);assert.ok(tread>.4&&tread<.7&&T.rise>.15&&T.rise<=.22,'broad and low');
 const seen=[];for(let d=footOut(0)-.05;d>10;d-=.1){const [x,z]=P(m,d),k=stepAt(x,z);if(k>=0&&seen.at(-1)!==k)seen.push(k);if(k<0)assert.equal(terraceHeight(x,z,L),L);else assert.ok(Math.abs(terraceHeight(x,z,L)-(L-(T.n-k)*T.rise))<1e-9);}
 assert.deepEqual(seen,[0,1,2,3,4],'from the foot up');assert.equal(stepAt(...P(m,10)),-1);assert.equal(stepAt(...P(m-30,6)),-1,'the floor far to the side, though further from the steps\' point than their top edge');
 // beside the opening the steps lie outside the balustrade only
 assert.equal(stepAt(...P(m+15,railOut(15)-.4)),-1);assert.ok(stepAt(...P(m+15,railOut(15)+.6))>=0);
 // the bowl with flowers of 2017 stood in the middle of the steps (the register's Bronzekumme): on the axis, at the steps' top
 const bowl=JSON.parse(fs.readFileSync(`${root}/monuments.json`,'utf8')).items.find(q=>q.name==='Bronzekumme'),[bs,bd]=S(bowl.x,bowl.z);assert.ok(Math.abs(bs-m)<1&&bd>railOut(0)&&bd<footOut(0),'the opening is where the register has the steps\' bowl');
 assert.equal(terraceLevel(()=>0),H.terrace.over);assert.ok(Math.abs(terraceLevel(lie)-(.3+H.terrace.over))<.02,'just over the highest ground under it');
});

test('walked as a raised deck: on at the steps\' foot, up step by step, not off over the balustrade, no car on it',()=>{
 const size=401,cell=3,extent=600,ground=new Float32Array(size*size);for(let j=0;j<size;j++)for(let i=0;i<size;i++)ground[j*size+i]=lie(-extent+i*cell,-extent+j*cell);
 setTerrain(decodeTerrain(encodeTerrain({size,cell,extent,ground})));setRaisedDecks([]);const decks=hallDecks(groundAt);assert.equal(decks.length,1);assert.equal(decks[0].id,'city-hall-terrace');assert.equal(addRaisedDecks(decks),1);
 const L=terraceLevel(groundAt),at=d=>{const [x,z]=P(m,d);return {x,z};};assert.equal(raisedDeckAt(...P(m,22)),null);assert.ok(Math.abs(raisedDeckAt(...P(m,8))-L)<1e-6);
 const body={...at(22),deckY:null};rideDeck(body);assert.equal(body.deckY,null,'on the square before the steps');let last=null,on=0;
 for(let d=21.8;d>6;d-=.2){const next=at(d);assert.equal(deckBlocks(body,next,'walk'),false,'walking up at '+d.toFixed(1)+' m out');body.x=next.x;body.z=next.z;rideDeck(body);if(d<footOut(0)-.1){assert.ok(body.deckY!=null,'on the deck at '+d.toFixed(1));on++;if(last!=null)assert.ok(body.deckY-last<.45&&body.deckY>=last-1e-9,'a step at a time');last=body.deckY;}}
 assert.ok(on>50&&Math.abs(body.deckY-L)<1e-6,'up on the floor');
 // The thirty-fourth helper on ship 219 ran from the floor at (-426.6,495.5) straight out to (-434.0,489.8) and stood on the square: the
 // outline's outer strip beyond the balustrade counted as the lowest step, so he stepped down onto it and off. Walked here as in the game:
 // step by step, riding the deck, no step out is allowed at either of his two places.
 for(const [[ax0,az0],[bx0,bz0]] of [[[-426.6,495.5],[-434,489.8]],[[-396.7,464.6],[-403.2,458.2]]]){const b={x:ax0,z:az0,deckY:null};rideDeck(b);b.deckY=L;let held=false;const n=60;
  for(let i=1;i<=n&&!held;i++){const next={x:ax0+(bx0-ax0)*i/n,z:az0+(bz0-az0)*i/n};if(deckBlocks(b,next,'walk')){held=true;break;}b.x=next.x;b.z=next.z;rideDeck(b);}
  assert.ok(held,'held at the balustrade on the way from '+ax0+', '+az0);assert.ok(Math.abs(b.deckY-L)<1e-6&&inTerrace(b.x,b.z),'still up on the floor');const [s,d]=S(b.x,b.z);assert.ok(d<railOut(s-m)-.3,'inside the balustrade, clear of the stone');}
 // from the floor: not out over the balustrade's side, 1 m down
 {const [x,z]=P(m-22,8),b={x,z,deckY:null};rideDeck({x,z,deckY:L});b.deckY=L;const [tx,tz]=P(m-22,edgeOut(-22)+.4);assert.equal(deckBlocks(b,{x:tx,z:tz},'walk'),true,'not off the terrace\'s side');}
 // from the square: not in over the balustrade, and no car up the steps
 {const [x,z]=P(m-22,edgeOut(-22)+.6),[tx,tz]=P(m-22,edgeOut(-22)-.8);assert.equal(deckBlocks({x,z,deckY:null},{x:tx,z:tz},'walk'),true,'nobody walks in through the balustrade');}
 assert.equal(deckBlocks({...at(22),deckY:null},at(19),'car'),true,'a car meets the steps as a kerb');
 // beside the opening the balustrade stands between the floor and the steps, both of them deck: its own barrier holds both ways, and the lamp columns too
 {const inn=P(m+14,railOut(14)-1.2),out=P(m+14,railOut(14)+1.2),walk=(a,b)=>{const w={x:a[0],z:a[1],deckY:null};rideDeck(w);w.deckY=raisedDeckAt(a[0],a[1]);for(let i=1;i<=40;i++){const nx={x:a[0]+(b[0]-a[0])*i/40,z:a[1]+(b[1]-a[1])*i/40};if(deckBlocks(w,nx,'walk'))return false;w.x=nx.x;w.z=nx.z;rideDeck(w);}return true;};
  assert.ok(stepAt(...out)>=0&&stepAt(...inn)<0);assert.equal(walk(inn,out),false,'not from the floor through the balustrade onto the steps beside the opening');assert.equal(walk(out,inn),false,'nor back');
  assert.equal(walk(P(m+H.opening-2.5,12),P(m+H.opening,railOut(H.opening))),false,'not into a lamp column');assert.equal(walk(P(m,12),P(m,19)),true,'through the opening and down the steps');assert.equal(terraceBars(...P(m,14),...P(m,16.5)),false);}
 // a step never lies under the ground it dies into
 for(let dl=-20;dl<=20;dl+=2)for(let d=10;d<20;d+=.5){const [x,z]=P(m+dl,d);if(inTerrace(x,z))assert.ok(decks[0].heightAt(x,z)>=groundAt(x,z)+.019);}
 setTerrain(null);
});

test('built: the floor in brick courses, granite steps and balustrade, two lamp columns, and on the wall battlements, bays, door, balcony and a plain gilt figure',()=>{
 assert.equal(createCityHall([{id:'osm-way-1'}],()=>0),null,'only where the City Hall stands');
 const k=createCityHall(here,lie),L=k.level;assert.equal(k.group.name,'City Hall');assert.deepEqual({steps:k.count.steps,lamps:k.count.lamps,bays:k.count.bays},{steps:5,lamps:2,bays:2});assert.ok(k.count.merlons>=28&&k.count.merlons<=34);
 for(const n of ['paving','paving2']){const b=mesh(k,n).geometry.boundingBox;assert.ok(Math.abs(b.min.y-L)<1e-4&&Math.abs(b.max.y-L)<1e-4,'the floor is level');}
 {const q=mesh(k,'paving'),p=q.geometry.attributes.position;for(let i=0;i<p.count;i+=7){const [s,d]=S(p.getX(i),p.getZ(i));assert.ok(s>=H.span[0]-.01&&s<=H.span[1]+.01&&d<=Math.max(railOut(s-m),footOut(s-m))+.01,'inside the balustrade');}}
 const granite=mesh(k,'granite').geometry.boundingBox;assert.ok(granite.min.y<L-H.steps.n*H.steps.rise-.5,'the lowest riser goes into the ground');assert.ok(granite.max.y>L+H.lamp.plinth[1]+H.lamp.column[1]-.01,'the lamp columns');
 assert.ok(mesh(k,'lit').geometry.boundingBox.min.y>L+4&&mesh(k,'copper').geometry.boundingBox.max.y>H.bays.y[2],'lanterns on the columns, copper caps on the bays');
 const brick=mesh(k,'brick');assert.equal(typeof brick.material.onBeforeCompile,'function','with the walls\' grain');assert.ok(Math.abs(brick.geometry.boundingBox.max.y-(H.wall.top+H.merlons.h))<1e-4);
 const gilt=mesh(k,'gilt').geometry.boundingBox;assert.ok(gilt.min.y>H.balcony.y[2]+3&&gilt.max.y<H.band[0],'the figure between the balcony and the band under the battlements');
 {const q=mesh(k,'gilt'),p=q.geometry.attributes.position;for(let i=0;i<p.count;i++)assert.ok(Math.abs(S(p.getX(i),p.getZ(i))[0]-m)<H.figure.half+.2);}
 mesh(k,'dark');mesh(k,'stone');mesh(k,'glass');mesh(k,'cap');
 // solid: the balustrade in pieces along its whole line, the two columns
 assert.equal(k.obstacles.filter(o=>o.name==='lamp column').length,2);assert.equal(k.obstacles.filter(o=>o.id.startsWith('city-hall-rail-')).length,k.count.rails);assert.ok(k.count.rails>=16);
 for(const o of k.obstacles){assert.ok(o.rings[0].length===4&&o.bbox[2]>o.bbox[0]&&o.height>.5);for(const [x,z] of o.rings[0]){const [s,d]=S(x,z);assert.ok(Math.abs(s-m)>=H.opening-H.lamp.plinth[0]/2-.01,'nothing solid in the opening');assert.ok(d<=railOut(s-m)+1.2);}}
 assert.equal(k.decks[0].id,'city-hall-terrace');
 const src=fs.readFileSync('src/copenhagen/city-hall.js','utf8');assert.doesNotMatch(src,/CanvasTexture|fillText|TextGeometry/,'plain shapes: nothing lettered');
 const main=fs.readFileSync('src/main.js','utf8');assert.match(main,/const ch=createCityHall\(data\.buildings,groundAt\);if\(ch\)\{cityModel\.add\(ch\.group\);addSolids\(ch\.obstacles\);addRaisedDecks\(ch\.decks\);/);
 assert.match(main,/if\(city\.id==='copenhagen'\)houses\.push\(\{id:'city-hall-terrace',rings:\[terraceRing\(\)\]\},\.\.\.squareWalkRings\(data\.buildings\)\);/,'the city\'s walkers keep off the terrace: a footway mapped across it is dropped');
 assert.match(fs.readFileSync('src/main-furniture.js','utf8'),/const a=hallFurniture\(mapped\.items\),b=raadhusFurniture\(mapped\.items\);/);
 assert.match(fs.readFileSync('public/cities/index.json','utf8'),/The terrace and steps before the City Hall and the Dragon Fountain's pool on Rådhuspladsen \(where they lie, read off the photograph\): contains data from Klimadatastyrelsen, GeoDanmark Ortofoto \(forår\), December 2026 \(datafordeler\.dk\)\. /);
});
