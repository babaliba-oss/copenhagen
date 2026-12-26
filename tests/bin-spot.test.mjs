import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BIN,RACK,binSpot} from '../scripts/bin-spot.mjs';

// "bin in the middle of the bike path", "bins are going into the texture and the line is going through them" (Daniel at
// Nørreport, 26 Dec 2026): bins placed from street photographs stood on cycle tracks, on asphalt no carriageway polygon
// covers, and in the kerb stones. scripts/furniture-ground.mjs sets each on paving clear of driven ground (`st`).

test('a bin on driven ground or on its edge is set on the nearest paving clear of it; one in the middle of a road goes',()=>{
 const street=(x,z)=>x<-3?'R':x<0?'T':x<12?'P':x<14?'G':null; // asphalt, a cycle track 3 m wide, pavement, a lawn, nothing
 const hyp=(r,x,z)=>Math.hypot(r.to[0]-x,r.to[1]-z);
 assert.deepEqual(binSpot(4,0,street),{stay:true},'well in on the pavement');assert.deepEqual(binSpot(1,0,street),{stay:true},'a metre in from the kerb');
 let r=binSpot(-1.5,0,street);assert.ok(r.to,'in the middle of the cycle track');assert.ok(r.to[0]>=BIN.clear-.05&&r.to[0]<1.6,`set on the pavement, ${r.to}`);assert.ok(hyp(r,-1.5,0)<=BIN.reach+.01);
 r=binSpot(.2,5,street);assert.ok(r.to,'in the kerb stones');assert.ok(r.to[0]>=BIN.clear-.05&&hyp(r,.2,5)<1.01,`moved in from the kerb, no further than it has to: ${r.to}`);
 r=binSpot(-.2,5,street);assert.ok(r.to&&r.to[0]>=BIN.clear-.05,'just on the track');
 assert.deepEqual(binSpot(-9,0,street),{gone:true},'in the carriageway, no paving within reach: left out');
 assert.deepEqual(binSpot(13,0,street),{stay:true},'on a lawn, far from the street: stays');
 // an island in the road holds a bin only where it is wide enough; a bin at the edge of a lawn beside the road with no paving near stays where it is
 const island=(x,z)=>Math.hypot(x,z)<2.5?'I':'R';assert.ok(binSpot(2.2,0,island).to,'moved to the island\'s middle');assert.deepEqual(binSpot(1,0,(x,z)=>Math.hypot(x,z)<.6?'I':'R'),{gone:true},'an island too small for a bin');
 assert.deepEqual(binSpot(.2,0,(x,z)=>x<0?'R':'G'),{stay:true},'a verge: no paving to stand on, and it is not on driven ground');
});

test('a bicycle rack at the kerb is set back so its bicycles clear the stones; a corral on the carriageway and a rack in a narrow pavement stay',()=>{
 const street=(x,z)=>x<0?'R':x<12?'P':null; // asphalt, a pavement 12 m wide, a house
 let r=binSpot(.3,0,street,RACK);assert.ok(r.to&&r.to[0]>=RACK.clear-.05&&r.to[0]<1.7,`from 30 cm inside the kerb to ${r.to}`);
 assert.deepEqual(binSpot(1.3,0,street,RACK),{stay:true},'a bicycle\'s length and a little in: stays');
 r=binSpot(11.6,0,(x,z)=>x<0?'R':x<12?'P':x<13?'R':null,RACK);assert.ok(r.to&&r.to[0]<=12-RACK.clear+.05,'the same from the pavement\'s other kerb');
 assert.deepEqual(binSpot(.3,0,(x,z)=>x<0?'R':x<1.6?'P':null,RACK),{stay:true},'a pavement 1.6 m wide: no spot clear of both the kerb and the wall, the rack stays where the register has it');
 r=binSpot(.3,0,(x,z)=>x<0?'R':x<3?'P':null,RACK);assert.ok(r.to&&r.to[0]>=RACK.clear-.05&&r.to[0]<=3-RACK.wall+.05,'3 m wide: between the two');
 // the script moves only racks that stand on paving or an island
 const src=fs.readFileSync(new URL('../scripts/furniture-ground.mjs',import.meta.url),'utf8');assert.match(src,/if\(it\.k!=='bike-rack'\|\|it\.rd\)continue;const c=cls\(it\.x,it\.z\);if\(c!=='P'&&c!=='I'\)continue;/);
});

test('Copenhagen: the bins of furniture.json stand clear, and the game takes their new places',()=>{
 const items=JSON.parse(fs.readFileSync(new URL('../public/cities/copenhagen/furniture.json',import.meta.url),'utf8')).items,bins=items.filter(i=>i.k==='bin'),moved=bins.filter(i=>i.st);
 assert.ok(bins.length>3000);assert.ok(moved.length>500&&moved.length<1000,`${moved.length} bins moved`);assert.ok(items.every(i=>i.k==='bin'||i.k==='bike-rack'||!i.st),'only bins and bicycle racks');
 const racks=items.filter(i=>i.k==='bike-rack'),set=racks.filter(i=>i.st);assert.ok(set.length>1200&&set.length<2400,`${set.length} of ${racks.length} racks set back from the kerb`);for(const r of set){const d=Math.hypot(r.st[0]-r.x,r.st[1]-r.z);assert.ok(d>.2&&d<=RACK.reach+.02);}
 const linne=racks.find(r=>Math.hypot(r.x+398.78,r.z+350.44)<.2);assert.ok(linne?.st&&Math.hypot(linne.st[0]-linne.x,linne.st[1]-linne.z)>.5,'the racks along Linnésgade by Torvehallerne stood in the kerb');
 for(const b of moved){const d=Math.hypot(b.st[0]-b.x,b.st[1]-b.z);assert.ok(d>.2&&d<=BIN.reach+.02,`${d}`);assert.ok(!b.rd);}
 const at=(x,z)=>bins.find(b=>Math.hypot(b.x-x,b.z-z)<.3);
 const track=at(-284.4,-384.8),kerb=at(-268.5,-376.8);assert.ok(track?.st&&Math.hypot(track.st[0]-track.x,track.st[1]-track.z)>1,'the bin on the asphalt of Nørre Voldgade, a metre and more onto the pavement');
 assert.ok(kerb?.st,'the bin in the kerb stones of the station square');
 const src=fs.readFileSync(new URL('../src/main-furniture.js',import.meta.url),'utf8');assert.match(src,/if\(it\.st\)\{it\.x=it\.st\[0\];it\.z=it\.st\[1\];\}/);
 assert.ok(src.indexOf('it.st[0]')<src.indexOf('!onRoad(it.x,it.z)&&!it.rd'),'before the items in traffic lanes are dropped');
});
