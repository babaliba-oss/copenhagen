// "I think stroget also needs to be represented fairly, with accurate shops" (Daniel, 28 Dec 2026).
// docs/places/ostergade.md round 89: Østergade's last 60 m before Kongens Nytorv, house by house. The houses stood in
// the model's guessed colours (the hotel's side and the south corner in red brick, the modern house as blank cream walls).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {seenColours} from '../src/main-parts.js';
import {stretchOf} from '../src/shell-colors.js';
import {SHOPS} from '../scripts/shops.mjs';

const ROOT='public/cities/copenhagen/',H=JSON.parse(fs.readFileSync(ROOT+'house-colours.json','utf8')),parts=JSON.parse(fs.readFileSync(ROOT+'buildings3d-index.json','utf8')).tiles.flatMap(t=>t.parts),shops=JSON.parse(fs.readFileSync(ROOT+'shops.json','utf8')).shops;
const lum=x=>[1,3,5].reduce((s,i)=>s+parseInt(x.slice(i,i+2),16),0)/3,mid=x=>-12.7-.38*(x-500); // the street's middle line east of x 500 (gtc-tools/streetmid.mjs)

test('the north side from x 501 to 556: a white house, the dark modern house, the dark narrow house, white to the square',()=>{
 const h=id=>{const e=H.houses['kk-osm-way-'+id];assert.ok(e,id);assert.ok(parts.some(p=>p.id==='kk-osm-way-'+id),id+' is a part of the model');assert.match(e.seen,/street view/);return e;};
 assert.ok(lum(h('133045894').wall)>225,'the white rendered house');assert.ok(lum(h('349576535').wall)<85,'the modern house: dark blue glass');assert.equal(h('349576535').ground,'glass');
 const balcony=lum(h('349576532').wall);assert.ok(balcony>70&&balcony<120,'the narrow dark house');assert.ok(lum(h('349576534').wall)>220);
 assert.ok(lum(h('349576533').wall)>225,'the hotel\'s side is white: it stood in red-brown brick');const p=parts.find(q=>q.id==='kk-osm-way-349576533');assert.ok(p.color[0]-p.color[2]>.3,'which the index still has');
});
test('the south side: two houses told apart by the model\'s own wall corners, and the corner house pale',()=>{
 const e=H.houses['kk-osm-way-132682013'],S=e.stretches;assert.equal(S.length,3);assert.deepEqual(S[1].to,S[2].from,'the sandstone house ends where the stone-clad one begins');assert.ok(S[1].from[0]>504&&S[2].to[0]<529.5,'and the stone-clad one where the corner house begins (x 528.8)');
 assert.ok(lum(S[1].wall)>180&&parseInt(S[1].wall.slice(1,3),16)-parseInt(S[1].wall.slice(5,7),16)>40,'yellowish sandstone');assert.ok(lum(S[2].wall)>195,'pale beige stone');
 const p={...parts.find(q=>q.id==='kk-osm-way-132682013')};seenColours([p],H);const on=(a,b)=>stretchOf(p,[a,b,[(a[0]+b[0])/2,(a[1]+b[1])/2]]);
 assert.equal(on([505.5,-9.05],[511.5,-11.7]),p.stretches[1]);assert.equal(on([514.5,-12.9],[519,-14.6]),p.stretches[2]);assert.equal(on([520,-14.9],[526.8,-17.1]),p.stretches[2],'past the bend at 519.4 too');
 assert.equal(on([527.5,-17.33],[528.7,-17.68]),p.stretches[2],'the end pier: it stood as a strip of red brick between two pale houses');assert.equal(on([498,-5.8],[503.5,-8.2]),null,'x 492 to 505 is not settled: the part\'s own colour');assert.match(e.what,/not settled/);
 assert.ok(lum(H.houses['kk-osm-way-132682016'].wall)>220,'the corner house at the square: it stood in red brick');
});
test('five shops under made-up names, each on its own house and its own side of the street',()=>{
 const at=n=>shops.filter(s=>s.name===n),one=n=>{const l=at(n);assert.equal(l.length,1,n);return l[0];},x=s=>(s.a[0]+s.b[0])/2,z=s=>(s.a[1]+s.b[1])/2;
 for(const [n,house,show,kind] of [['SALONEN','osm-way-133045894','dresses','clothes'],['SILKEVEJEN','osm-way-349576535','dresses','clothes'],['TIDEN','osm-way-349576532','jewels','gadgets']]){const s=one(n);assert.equal(SHOPS.find(q=>q.name===n).house,house);assert.equal(s.show,show);assert.equal(s.kind,kind);assert.ok(z(s)<mid(x(s))-3,n+' is on the north side');assert.ok(s.out[1]>.8,n+' looks south onto the street (a north-side front runs east to west: its outward side is on the left of from-to)');}
 const west=x(one('SALONEN')),modern=x(one('SILKEVEJEN')),clock=x(one('TIDEN'));assert.ok(west<modern&&modern<clock,'west to east: the fashion house, the modern front, the watchmaker');
 const bags=at('TASKEN'),bag=bags[0],sad=at('SADELMAGEREN');assert.equal(bags.length,1,'the handbag shop: on the wall piece between the model\'s two piers (the piece west of it is too short for a front)');assert.equal(sad.length,2,'the saddler has two fronts: the door\'s piece and the windows\' piece');
 for(const s of [...bags,...sad]){assert.ok(SHOPS.filter(q=>q.name===s.name).every(q=>q.house==='osm-way-132682013'));assert.equal(s.show,'leather');assert.ok(z(s)>mid(x(s))+3,s.name+' is on the south side');assert.ok(s.out[1]<-.8,s.name+' looks north onto the street');}
 const door=sad.find(s=>!s.windows),win=sad.find(s=>s.windows);assert.ok(door&&win);assert.ok(x(door)<x(win),'the door is at the house\'s west end');assert.ok(door.door<.3,'and at the west end of its own front');assert.ok(x(bag)<x(door),'the handbag shop is west of the saddler');
 const names=SHOPS.filter(s=>s.place==='Østergade').map(s=>s.name);for(const n of ['SALONEN','SILKEVEJEN','TIDEN','TASKEN','SADELMAGEREN'])assert.ok(names.includes(n));
});
test('a piece of a house that was looked at itself keeps what was seen: the watchmaker\'s dark house is no white annex of the hotel',async()=>{
 // annexes.json lists the narrow dark house as a small piece of the white hotel beside it, and the boot painted it white after its own entry had been read
 const src=fs.readFileSync('src/main-parts.js','utf8'),ax=JSON.parse(fs.readFileSync(ROOT+'annexes.json','utf8')).paint,index=JSON.parse(fs.readFileSync(ROOT+'buildings3d-index.json','utf8')),at=new Map();for(const t of index.tiles)for(const p of t.parts)at.set(t.file+':'+p.start,p);
 const mine=[...Object.entries(ax)].filter(([k])=>H.houses[at.get(k)?.id]?.wall).map(([k,o])=>[at.get(k).id,at.get(o)?.id]);assert.ok(mine.some(([a,b])=>a==='kk-osm-way-349576532'&&b==='kk-osm-way-133045890'),'the dark house is listed under the hotel');assert.ok(mine.length>=4,'and three more houses that were looked at: '+mine.length);
 const keep=src.indexOf("if(h&&(h.wall||h.roof))from.set(k,[h.wall?p.color:c,h.roof?p.roofColor:r]);"),paint=src.indexOf('if(!p||p.duplicate)continue;p.color=c;if(r)p.roofColor=r;n++;'),read=src.indexOf('if(q?.color)from.set(k,[q.color,q.roofColor]);');assert.ok(read>0&&keep>read&&paint>keep,'after the owners\' colours are read, before any piece is painted');
 // the same steps on copies of the parts
 const P=new Map([...at].map(([k,p])=>[k,{...p}]));seenColours([...P.values()],H);const from=new Map();for(const [k,o] of Object.entries(ax)){const q=P.get(o);if(q?.color)from.set(k,[q.color,q.roofColor]);}
 for(const [k,[c,r]] of [...from]){const p=P.get(k),h=p&&H.houses[p.id];if(h&&(h.wall||h.roof))from.set(k,[h.wall?p.color:c,h.roof?p.roofColor:r]);}for(const [k,[c,r]] of from){const p=P.get(k);if(!p||p.duplicate)continue;p.color=c;if(r)p.roofColor=r;}
 const dark=[...P.values()].find(p=>p.id==='kk-osm-way-349576532');assert.ok(dark.color[0]<.5,'dark: '+dark.color);const hotel=[...P.values()].find(p=>p.id==='kk-osm-way-133045890');assert.ok(hotel.color[0]>.9);
 const shed=[...P.entries()].find(([k,p])=>ax[k]&&!H.houses[p.id]),owner=P.get(ax[shed[0]]);assert.deepEqual(shed[1].color,owner.color,'a piece nobody looked at still takes its house\'s colour');
});
test('two slivers of the block\'s other model part stand in the sandstone house\'s front and take its colour',()=>{
 const e=H.houses['kk-486-22'],p={...parts.find(q=>q.id==='kk-486-22')},own=p.color.map(c=>Math.round(c*255));assert.ok(e&&p.id);assert.deepEqual([1,3,5].map(i=>parseInt(e.wall.slice(i,i+2),16)),own,'its own colour is kept: its other walls were not looked at');
 seenColours([p],H);const on=(a,b)=>stretchOf(p,[a,b,[(a[0]+b[0])/2,(a[1]+b[1])/2]]);assert.equal(on([507.47,-10.17],[508.14,-10.48]),p.stretches[0]);assert.equal(on([512.27,-12.03],[513.83,-12.62]),p.stretches[0]);assert.equal(on([531.6,.21],[541.79,-2.45]),null,'its wall in the yard is its own');
 assert.equal(e.stretches[0].wall,H.houses['kk-osm-way-132682013'].stretches[1].wall,'the house\'s own sandstone');
});

// Round 91: two things the 57th helper saw on ship 257 (pics/h57-42, h57-43).
test('a plinth stands under the dark modern house, where bare ground showed between its mapped outline and the model\'s facets',async()=>{
 const {MODERN_PLINTH,plinthPieces,plinthRing,createOstergade}=await import('../src/copenhagen/ostergade.js'),zlib=await import('node:zlib');
 const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(ROOT+'city.pack'))),b=city.buildings.find(q=>q.id===MODERN_PLINTH.house),ring=b.rings[0],near=p=>Math.min(...ring.map(q=>Math.hypot(q[0]-p[0],q[1]-p[1])));
 for(const p of MODERN_PLINTH.line)assert.ok(near(p)<.15,'the line is the mapped outline\'s front edge: '+p);
 const shop=shops.find(s=>s.name==='SILKEVEJEN');for(const [i,p] of [shop.b,shop.a].entries())assert.ok(Math.hypot(p[0]-MODERN_PLINTH.shop[i][0],p[1]-MODERN_PLINTH.shop[i][1])<.02,'the shop\'s front as shops.json has it');
 const P=plinthPieces();assert.equal(P.length,2,'west and east of the shop');assert.ok(P[0][0]===0&&P[0][1]>3.9&&P[1][0]<7.7&&Math.abs(P[1][1]-8.65)<1e-9,'to where the house\'s own wall ends');const tiden=shops.find(s=>s.name==='TIDEN');
 const [a,e]=MODERN_PLINTH.line,len=Math.hypot(e[0]-a[0],e[1]-a[1]),u=[(e[0]-a[0])/len,(e[1]-a[1])/len],S=p=>(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1],D=p=>(p[0]-a[0])*u[1]-(p[1]-a[1])*u[0];
 assert.ok(D([514.56,-24.37])>.7&&D([514.56,-24.37])<MODERN_PLINTH.back,'the model\'s deepest facet (0.76 m behind the line) is under it');assert.ok(D([515,-18])<0,'the street is before the line');
 for(const [s0,s1] of P){const r=plinthRing(s0,s1);assert.equal(r.length,4);for(const q of r){assert.ok(D(q)>=-MODERN_PLINTH.fore-1e-9&&D(q)<=MODERN_PLINTH.back+1e-9);assert.ok(S(q)<S(shop.b)-.1||S(q)>S(shop.a)+.1,'clear of the shop\'s door and windows');assert.ok(S(q)<Math.min(S(tiden.a),S(tiden.b))-.5,'and of the watchmaker\'s next door');}}
 const built=createOstergade(()=>-2.2);assert.equal(built.count.pieces,2);const m=built.group.children[0];m.geometry.computeBoundingBox();assert.ok(Math.abs(m.geometry.boundingBox.max.y-(-2.2+MODERN_PLINTH.high))<1e-6,'24 cm over the paving');
 const wall=H.houses['kk-osm-way-349576535'].wall,lum=h=>[1,3,5].reduce((n,i)=>n+parseInt(h.slice(i,i+2),16),0);assert.ok(lum(MODERN_PLINTH.colour)<=lum(wall),'as dark as the wall or darker');
 assert.match(fs.readFileSync('src/main.js','utf8'),/const og=createOstergade\(groundAt\);cityModel\.add\(og\.group\);/);
});
test('over a shop\'s open door one looks into the room: no lit pane there, and the room\'s wall begins at the glass head',async()=>{
 const {SHOP}=await import('../src/copenhagen/shops.js'),src=fs.readFileSync('src/copenhagen/shops.js','utf8');assert.ok(SHOP.head>SHOP.door.h+.2&&SHOP.walkIn.h>SHOP.head,'door 2.3, glass head 2.6, room 3.05');
 assert.ok(src.includes("if(!s.room)quad('light',at(dt-L.door.w/2,L.out,L.door.h),"),'the lit pane over the door is for a shut door only: over a room\'s open doorway it was the cream panel');
 assert.ok(src.includes('[dt-w-W.jamb/2,dt+w+W.jamb/2,Math.max(L.door.h+W.jamb/2,L.head)'),'and the room\'s own front wall over the door begins at the glass head');assert.ok(!src.includes('[dt-w-W.jamb/2,dt+w+W.jamb/2,L.door.h+W.jamb/2]'));
});
