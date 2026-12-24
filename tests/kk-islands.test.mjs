import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

// The traffic islands (scripts/kk-islands.py): the city's register (k101 helle) and OpenStreetMap's island areas, drawn
// over the carriageway where the game's lanes do not run over them, with kerbstones round them (scripts/kerb-rows.py),
// and the furniture that stood in the asphalt (scripts/furniture-ground.mjs: rd).
const dir=new URL('../public/cities/copenhagen/',import.meta.url),unzip=b=>b[0]===31&&b[1]===139?gunzipSync(b):b;
const city=JSON.parse(unzip(readFileSync(new URL('city.pack',dir)))),index=JSON.parse(readFileSync(new URL('surface-index.json',dir)));
const lin=h=>[0,2,4].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});
const tris=[];for(const r of index){const b=unzip(readFileSync(new URL(r.file+'.pack',dir))),a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 for(let i=0;i+17<a.length;i+=18)if(Math.abs(a[i+1]-.0709)<2e-5)tris.push([a[i],a[i+2],a[i+6],a[i+8],a[i+12],a[i+14],a[i+3],a[i+4],a[i+5]]);}
const inside=(t,x,z)=>{const [ax,az,bx,bz,cx,cz]=t,d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz),u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d;return u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6;};
const islands=city.roads.filter(r=>/^kk-helle-/.test(r.id||''));

test('the registered traffic islands are drawn over the carriageway',()=>{
 assert.ok(islands.length>450&&islands.length<560,`${islands.length} islands`);
 assert.ok(islands.every(r=>r.kind==='traffic_island'&&r.rings?.[0]?.length>3&&r.bbox?.length===4),'traffic islands with a ring and a box');
 assert.ok(tris.length>12000&&tris.length<40000,`${tris.length} triangles at 7.09 cm`);
 const pale=lin('c8c4ba');assert.ok(tris.every(t=>[0,1,2].every(i=>Math.abs(t[6+i]-pale[i])<1e-3)),'pale: the road band draws it as small setts, not as asphalt');
 const area=tris.reduce((s,t)=>s+Math.abs((t[2]-t[0])*(t[5]-t[1])-(t[4]-t[0])*(t[3]-t[1]))/2,0);assert.ok(area>15000&&area<30000,`${area|0} m2`);
 // the junction by Christiansborg Slotsplads: three of its islands
 for(const [x,z] of [[423.3,415.3],[414,425.2],[382.9,428.7]])assert.ok(tris.some(t=>inside(t,x,z)),`an island at ${x}, ${z}`);
 assert.ok(!tris.some(t=>inside(t,376,404)),'not in the lane beside them');
});

// 216 islands lose more than 40% to a lane of the game's (its lanes do not follow the real ones there) and were left out.
// Since 2026-12-22 the part beside the lane is drawn where it is still 30% of the island in pieces 0.9 m wide: 34 islands,
// a narrower median or refuge each. The other 179 have a lane right over them.
test('an island mostly under a lane is drawn as the part beside the lane',()=>{
 assert.ok(islands.length>480&&islands.length<520,`${islands.length} pieces`);
 for(const [x,z] of [[1041.7,2582.4],[1066.3,2277.4],[-2019.6,1465.4]])assert.ok(tris.some(t=>inside(t,x,z)),`the narrowed island at ${x}, ${z}`);
 const src=readFileSync(new URL('../scripts/kk-islands.py',import.meta.url),'utf8');
 assert.match(src,/NARROW, WIDE, PIECE = \.3, \.45, 2\.0/);assert.match(src,/drawn \+= narrowed/,'after the others, so the ids of the islands drawn before stay');
});

// A kerb ring round two paving slabs in the middle of a wide junction read as rubble and tipped the car (Daniel's "weird
// slabs in the ground", 2026-12-23: 2.2 and 2.7 m2 east of Lille Langebro). Pieces under 4 m2 are left out since: 340 of 836.
test('no island under 4 m2 is drawn',()=>{
 const area=r=>{const g=r.rings[0];let a=0;for(let i=0;i<g.length;i++){const [x,z]=g[i],[u,w]=g[(i+1)%g.length];a+=x*w-u*z;}return Math.abs(a/2);};
 const least=Math.min(...islands.map(area));assert.ok(least>=3.95,`the smallest island is ${least.toFixed(2)} m2`);
 for(const [x,z] of [[341.1,1032.9],[347.6,1030.7]])assert.ok(!tris.some(t=>inside(t,x,z)),`no slab at ${x}, ${z}`);
 assert.match(readFileSync(new URL('../scripts/kk-islands.py',import.meta.url),'utf8'),/SMALL = 4\.0/);
});

test('kerbstones run round the islands',()=>{
 const near=(px,pz)=>{let best=Infinity;for(const r of city.kerbs){let x=r[0]/100,z=r[1]/100;for(let i=2;i<r.length;i+=2){const ax=x,az=z;x+=r[i]/100;z+=r[i+1]/100;
   const dx=x-ax,dz=z-az,t=Math.max(0,Math.min(1,((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz||1)));best=Math.min(best,Math.hypot(ax+dx*t-px,az+dz*t-pz));}}return best;};
 let ringed=0;const sample=islands.filter((_,i)=>i%8===0);
 for(const r of sample){const ring=r.rings[0];let on=0;for(let i=0;i<ring.length-1;i++)if(near((ring[i][0]+ring[i+1][0])/2,(ring[i][1]+ring[i+1][1])/2)<.3)on++;if(on>=.6*(ring.length-1))ringed++;}
 assert.ok(ringed>.6*sample.length,`${ringed} of ${sample.length} sampled islands have a row along most of their outline`);
});

test('furniture a metre and more inside the drawn carriageway is flagged, and the game drops it',()=>{
 const items=JSON.parse(readFileSync(new URL('furniture.json',dir))).items,rd=items.filter(i=>i.rd);
 assert.ok(rd.length>1000&&rd.length<2500,`${rd.length} items`);
 assert.ok(!rd.some(i=>['bollard','wire-lamp'].includes(i.k)||i.src==='kk-roadworks'),'bollards, hung lamps and roadworks stay');
 const racks=rd.filter(i=>i.k==='bike-rack');assert.ok(racks.length>300&&racks.length<800,`${racks.length} bicycle racks in the carriageway (since 2026-12-23: four cargo bikes stood in a lane south of Rådhuspladsen)`);
 assert.ok(racks.some(i=>Math.abs(i.x+264.66)<.01&&Math.abs(i.z-552.04)<.01),'the rack in that lane');
 assert.ok(rd.filter(i=>i.k==='traffic-light').length>200,'traffic lights that stood in a lane');
 const src=readFileSync(new URL('../src/main-furniture.js',import.meta.url),'utf8');
 assert.match(src,/!onRoad\(it\.x,it\.z\)&&!it\.rd/);assert.match(src,/kk-helle-/,'what stands on a drawn island is kept');
});

test('the islands are credited',()=>{
 const today=JSON.parse(readFileSync(new URL('../public/cities/index.json',import.meta.url),'utf8')).cities.find(c=>c.id==='copenhagen');
 assert.match(today.attribution,/Traffic islands: Københavns Kommune \/ GeoDanmark, Helle, CC BY 4\.0/);
});
