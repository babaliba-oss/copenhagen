import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BIN,RACK,BENCH,binSpot} from '../scripts/bin-spot.mjs';
import {drawnGround} from '../scripts/drawn-ground.mjs';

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
 assert.ok(bins.length>3000);assert.ok(moved.length>500&&moved.length<1000,`${moved.length} bins moved`);assert.ok(items.every(i=>i.k==='bin'||i.k==='bike-rack'||i.k==='bench'||!i.st),'only bins, bicycle racks and benches');
 const racks=items.filter(i=>i.k==='bike-rack'),set=racks.filter(i=>i.st);assert.ok(set.length>1200&&set.length<2400,`${set.length} of ${racks.length} racks set back from the kerb`);for(const r of set){const d=Math.hypot(r.st[0]-r.x,r.st[1]-r.z);assert.ok(d>.2&&d<=RACK.reach+.02);}
 const linne=racks.find(r=>Math.hypot(r.x+398.78,r.z+350.44)<.2);assert.ok(linne?.st&&Math.hypot(linne.st[0]-linne.x,linne.st[1]-linne.z)>.5,'the racks along Linnésgade by Torvehallerne stood in the kerb');
 for(const b of moved){const d=Math.hypot(b.st[0]-b.x,b.st[1]-b.z);assert.ok(d>.2&&d<=BIN.reach+.02,`${d}`);assert.ok(!b.rd);}
 const at=(x,z)=>bins.find(b=>Math.hypot(b.x-x,b.z-z)<.3);
 const track=at(-284.4,-384.8),kerb=at(-268.5,-376.8);assert.ok(track?.st&&Math.hypot(track.st[0]-track.x,track.st[1]-track.z)>1,'the bin on the asphalt of Nørre Voldgade, a metre and more onto the pavement');
 assert.ok(kerb?.st,'the bin in the kerb stones of the station square');
 const src=fs.readFileSync(new URL('../src/main-furniture.js',import.meta.url),'utf8');assert.match(src,/if\(it\.st\)\{it\.x=it\.st\[0\];it\.z=it\.st\[1\];\}/);
 assert.ok(src.indexOf('it.st[0]')<src.indexOf('!onRoad(it.x,it.z)&&!it.rd'),'before the items in traffic lanes are dropped');
 // 18 bins and 23 racks were set on the pad drawn under a house, which reads as paving: inside the house (the robot helper, 26 Dec 2026)
 const dir=new URL('../public/cities/copenhagen',import.meta.url).pathname,ground=drawnGround(dir);
 for(const i of [...moved,...set]){const g=ground(...i.st);assert.notEqual(g,'house',`the ${i.k} of ${i.x},${i.z} is set on the pad under a house at ${i.st}`);}
 const rule=fs.readFileSync(new URL('../scripts/furniture-ground.mjs',import.meta.url),'utf8');assert.match(rule,/binSpot\(it\.x,it\.z,offPads\)/);assert.match(rule,/binSpot\(it\.x,it\.z,offPads,RACK\)/);
});

// A bench stood on the cycle track of Øster Farimagsgade, 9 m from the Botanical Garden's gate (the coverage drive's
// picture 139 of 26 Dec 2026). Benches come from street photographs like the bins: 7 of 2,184 stood on a cycle track and
// 12 on asphalt that furniture-ground.mjs had not left out.
test('a bench on a cycle track or on asphalt is set on the nearest clear paving; with none in reach it goes from a track and stays on asphalt',()=>{
 const street=(x,z)=>x<-3?'R':x<0?'T':x<12?'P':null; // asphalt, a cycle track 3 m wide, a pavement, a house
 let r=binSpot(-2.6,0,street,BENCH);assert.ok(r.to&&r.to[0]>=BENCH.clear-.05&&r.to[0]<1.6,`from the track's roadway edge over the track to the pavement: ${r.to}`);assert.ok(Math.hypot(r.to[0]+2.6,r.to[1])<=BENCH.reach+.01);
 r=binSpot(-1.5,0,(x,z)=>x<0?'R':x<12?'P':null,BENCH);assert.ok(r.to&&r.to[0]>=BENCH.clear-.05&&r.to[0]<1.6,`on the asphalt a metre and a half out from the kerb: ${r.to}`);
 assert.deepEqual(binSpot(-3.5,0,street,BENCH),{gone:true},'beyond a 3 m track: further than a street photograph is off');
 assert.deepEqual(binSpot(-8,0,street,BENCH),{gone:true},'no paving within reach');
 assert.deepEqual(binSpot(-1,0,(x,z)=>x<0?'T':x<1.2?'P':null,BENCH),{gone:true},'a pavement too narrow to stand clear of both the track and the wall');
 r=binSpot(-1,0,(x,z)=>x<0?'T':x<2?'P':null,BENCH);assert.ok(r.to&&r.to[0]>=BENCH.clear-.05&&r.to[0]<=2-BENCH.wall+.05,`2 m wide: between the two, ${r.to}`);
 // the script: only benches whose own spot is a cycle track or asphalt; left out only from a track
 const src=fs.readFileSync(new URL('../scripts/furniture-ground.mjs',import.meta.url),'utf8');
 assert.match(src,/if\(it\.k!=='bench'\|\|it\.rd\)continue;const c=cls\(it\.x,it\.z\);if\(c!=='T'&&c!=='R'\)continue;const r=binSpot\(it\.x,it\.z,street,BENCH\);if\(r\.to\)\{it\.st=r\.to;benchesMoved\+\+;\}else if\(c==='T'\)\{it\.rd=1;benchesGone\+\+;\}/);
 assert.match(src,/const street=\(x,z\)=>\{const g=at\(x,z\);return g&&g\[1\]>\.08\?null:classAt\(at,x,z\);\};/,'the pad under a house is not ground for a bench');
});

test('Copenhagen: no bench stands on a cycle track, and the one by the Botanical Garden\'s gate is on the pavement',()=>{
 const dir=new URL('../public/cities/copenhagen',import.meta.url).pathname,benches=JSON.parse(fs.readFileSync(dir+'/furniture.json','utf8')).items.filter(i=>i.k==='bench'),set=benches.filter(i=>i.st);
 assert.ok(benches.length>2000);assert.ok(set.length>=8&&set.length<60,`${set.length} benches set off a cycle track or asphalt`);
 for(const b of set){const d=Math.hypot(b.st[0]-b.x,b.st[1]-b.z);assert.ok(d>.5&&d<=BENCH.reach+.02,`${d}`);assert.ok(!b.rd);}
 const gate=benches.find(b=>Math.hypot(b.x+288.57,b.z+801.07)<.2);assert.ok(gate?.st&&Math.hypot(gate.st[0]-gate.x,gate.st[1]-gate.z)>3,'the bench on the cycle track of Øster Farimagsgade, over the track onto the pavement');
 const langebro=benches.find(b=>Math.hypot(b.x-86.71,b.z-992)<.2);assert.ok(langebro?.rd===1,'the bench on the cycle track at Langebro, no pavement within reach: left out');
 const ground=drawnGround(dir);let on=0;for(const b of benches){if(b.rd)continue;const [x,z]=b.st||[b.x,b.z];if(ground(x,z)==='track')on++;}
 assert.equal(on,0,`${on} benches the game draws stand on a cycle track`);
 for(const b of set){const g=ground(...b.st);assert.ok(g==='paving'||g==='green',`the bench of ${b.x},${b.z} is set on ${g} at ${b.st}: not on the pad under a house, not on driven ground`);}
});
