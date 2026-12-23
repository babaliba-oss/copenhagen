import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {SpatialIndex} from '../src/geo.js';

// The cycle tracks as one layer (scripts/cycle-tidy.py): taken from the city's track edges and kerbs (Københavns Kommune's
// WFS k101 vejkant), in place of the three overlapping layers the earlier scripts drew. Inside the map there is one
// track layer at 5.2 cm less a mark; beyond its edge the tracks stay as surface-dissolve.mjs drew them.
const dir=new URL('../public/cities/copenhagen/',import.meta.url),unzip=b=>b[0]===31&&b[1]===139?gunzipSync(b):b;
const city=JSON.parse(unzip(readFileSync(new URL('city.pack',dir)))),E=city.extent;
const lin=h=>[0,2,4].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;}),TRACK=lin('c8b8a5');
const tracks=[],asphalt=[];let old=0,cover=0;
for(const r of JSON.parse(readFileSync(new URL('surface-index.json',dir)))){const b=unzip(readFileSync(new URL(r.file+'.pack',dir))),a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 for(let i=0;i+17<a.length;i+=18){const y=a[i+1],x=(a[i]+a[i+6]+a[i+12])/3,z=(a[i+2]+a[i+8]+a[i+14])/3,inside=Math.abs(x)<E-300&&Math.abs(z)<E-300;
  const tan=[0,1,2].every(k=>Math.abs(a[i+3+k]-TRACK[k])<2e-3);
  if(tan&&Math.abs(y-.05195)<2e-5)tracks.push({x,z,rings:[[[a[i],a[i+2]],[a[i+6],a[i+8]],[a[i+12],a[i+14]],[a[i],a[i+2]]]]});
  else if(y>.065&&y<.075&&Math.abs(x-650)<80&&Math.abs(z+125)<60)asphalt.push({x,z,rings:[[[a[i],a[i+2]],[a[i+6],a[i+8]],[a[i+12],a[i+14]],[a[i],a[i+2]]]]}); // the north side of Kongens Nytorv
  else if(inside&&tan&&Math.abs(y-.05)<1e-4)old++;
  else if(inside&&Math.abs(y-.053)<1e-4)cover++;}}
const index=new SpatialIndex(tracks),on=(x,z)=>!!index.at(x,z);

test('one layer of cycle track inside the map: none of the three it replaces, nor the paving laid over them',()=>{
 assert.ok(tracks.length>35000&&tracks.length<80000,`${tracks.length} track triangles`); // 150,000 before, most of them overlapping
 assert.equal(old,0,'OpenStreetMap strips at 5 cm');assert.equal(cover,0,'paving over old track at 5.3 cm');
 assert.ok(existsSync(new URL('../cities/copenhagen/cycle-tidy-surfaces.npz',import.meta.url)),'the triangles it replaced are kept for a rerun');
});

test('one track where there were two side by side, none on the island beside a separated track or in a junction',()=>{
 assert.ok(on(563.5,-48),'the track on the west side of Kongens Nytorv');
 assert.ok(!on(566,-48),'the island between that track and the road');
 assert.ok(on(365,-262.5),'the track on the south side of Gothersgade');
 assert.ok(!on(365,-259.5),'the second strip that lay beside it');
 assert.ok(!on(386.5,380.5),'the junction by Holmens Kanal');
 assert.ok(!on(-686,148),'the junction at Jarmers Plads');
 assert.ok(on(-760,-750),'Dronning Louises Bro');
});

test('the painted bicycles lie on a track, and hardly a tree stands in one',()=>{
 const marks=JSON.parse(readFileSync(new URL('cycle-marks.json',dir))).marks.filter(([x,z])=>Math.abs(x)<E-300&&Math.abs(z)<E-300);
 const off=marks.filter(([x,z])=>!on(x,z));
 assert.ok(marks.length>2000&&off.length===0,`${off.length} of ${marks.length} painted bicycles off the track: ${JSON.stringify(off.slice(0,5))}`);
 const trees=city.trees.filter(t=>on(t.p[0],t.p[1])).length;
 assert.ok(trees<300,`${trees} trees on a track`); // 1,126 on the old strips: the city's edges pass the tree pits
});

// scripts/surface-fill.py: a small piece of paving with carriageway or track nearly all round it and nothing standing on
// it is drawn as carriageway (what kerb-fit.py cut off a road polygon that overran a kerb, the ends of thin dividers):
// pale blobs in the asphalt before. Their pavement polygons are marked, so no kerbstones are laid round them.
test('small pieces of paving in the carriageway are carriageway, and marked so they get no kerbstones',()=>{
 const road=new SpatialIndex(asphalt);
 for(const [x,z] of [[689.4,-104.8],[657.2,-119.9],[640.4,-127.8],[605.2,-144.5]])assert.ok(road.at(x,z),`asphalt over the piece at ${x}, ${z} on the north side of Kongens Nytorv`);
 const marked=city.pavement.filter(p=>p.inRoad); // the small pieces, and what kerb-fit.py cut off as pavement where the fill draws a lay-by
 assert.ok(marked.length>800&&marked.length<3000,`${marked.length} of ${city.pavement.length} pavement polygons marked inRoad`);
});

// The kerbstones' rows are data (city.pack kerbs, scripts/kerb-rows.py): the city's registered kerb lines where the drawn
// ground changes across them. Before, the stones followed the pavement polygons: an eighth of the kerbs, half of that in
// runs under 20 m, and rows lying in the asphalt (16 m of them at the Christiansborg Slotsplads junction).
test('kerbstones follow the registered kerb lines in long rows',()=>{
 const rows=city.kerbs;assert.ok(Array.isArray(rows)&&rows.length>16000&&rows.length<23000,`${rows?.length} rows`); // 13,172 until 2026-12-23: then the drawn road edge where the register has no line
 assert.ok(rows.every(r=>r.length>=4&&r.length%2===0&&r.every(Number.isInteger)),'a first point and steps, whole centimetres');
 assert.equal(city.kerbSkip,undefined,'the stopgap list of 16 Dec is gone');
 const near=(px,pz)=>{let best=Infinity;for(const r of rows){let x=r[0]/100,z=r[1]/100;for(let i=2;i<r.length;i+=2){const ax=x,az=z;x+=r[i]/100;z+=r[i+1]/100;
   const dx=x-ax,dz=z-az,t=Math.max(0,Math.min(1,((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz||1)));best=Math.min(best,Math.hypot(ax+dx*t-px,az+dz*t-pz));}}return best;};
 let total=0,short=0;for(const r of rows){let l=0;for(let i=2;i<r.length;i+=2)l+=Math.hypot(r[i],r[i+1])/100;total+=l;if(l<20)short+=l;assert.ok(l>=4.9,'no row under 5 m');}
 assert.ok(total>1000e3&&total<1180e3,`${Math.round(total/1000)} km of kerb`);assert.ok(short/total<.1,`${Math.round(short/total*100)}% in rows under 20 m`);
 assert.ok(near(373.6,430)>1.5,'no row in the asphalt at the junction by Christiansborg');
 assert.ok(near(703,-105)<.5,'the cycle track\'s kerb on the north side of Kongens Nytorv');
 assert.ok(near(-900,-1500)<.6,'a side street in Nordvest');
});
