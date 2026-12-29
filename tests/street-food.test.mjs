import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {drawnGround} from '../scripts/drawn-ground.mjs';
import {HOTDOG_STANDS,hotdogItems} from '../src/copenhagen/street-food.js';

// Daniel, 2026-12-23: "the hot dog stands are placed weird". Placed by hand against the city's first pavement polygons:
// the cycle tracks and the walkers' paths drawn since had left two of them on a cycle track (Rådhuspladsen, Kongens
// Nytorv) and four of the five across a walkers' path. One stood in the Christmas tree, and Bent sold from no stand at all.
const dir=new URL('../public/cities/copenhagen/',import.meta.url),ground=drawnGround(dir.pathname),unzip=b=>b[0]===31&&b[1]===139?gunzipSync(b):b;
const city=JSON.parse(unzip(readFileSync(new URL('city.pack',dir)))),items=JSON.parse(readFileSync(new URL('furniture.json',dir))).items,walks=JSON.parse(readFileSync(new URL('mobility.json',dir))).walks.edges;
const pip=(x,z,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
const segD=(x,z,ax,az,bx,bz)=>{const dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l)):0;return Math.hypot(x-ax-dx*t,z-az-dz*t);};

test('every hot-dog stand is on open ground: no carriageway, cycle track, lawn, house or water within 3 m',()=>{
 assert.equal(HOTDOG_STANDS.length,6); // the sixth by the Round Tower (27 Dec 2026)
 for(const [x,z] of HOTDOG_STANDS){
  for(let dx=-3;dx<=3;dx+=.5)for(let dz=-3;dz<=3;dz+=.5){if(dx*dx+dz*dz>9)continue;const g=ground(x+dx,z+dz);assert.ok(g==='paving'||g==='none',`${g} ${Math.hypot(dx,dz).toFixed(1)} m from the stand at ${x}, ${z}`);}
  assert.ok(!city.water.some(w=>{const b=w.bbox;return (!b||x>=b[0]-3&&x<=b[2]+3&&z>=b[1]-3&&z<=b[3]+3)&&pip(x,z,w.rings[0]);}),`water at ${x}, ${z}`);
 }
});

test('no stand stands across a walkers\' path, on the furniture or under a tree',()=>{
 for(const [x,z] of HOTDOG_STANDS){
  let near=1e9;for(const e of walks){const p=e.points;for(let i=1;i<p.length;i++)if(Math.abs(p[i][0]-x)<60&&Math.abs(p[i][1]-z)<60)near=Math.min(near,segD(x,z,...p[i-1],...p[i]));}
  assert.ok(near>=2.4,`a walkers' path ${near.toFixed(1)} m from the stand at ${x}, ${z}`);
  assert.ok(near<=9,`and people do pass it (${near.toFixed(1)} m)`);
  const item=Math.min(...items.filter(i=>i.k!=='wire-lamp').map(i=>Math.hypot(i.x-x,i.z-z))),tree=Math.min(...city.trees.map(t=>Math.hypot((t.p?t.p[0]:t.x)-x,(t.p?t.p[1]:t.z)-z)));
  assert.ok(item>=2.4,`furniture ${item.toFixed(1)} m from the stand at ${x}, ${z}`);assert.ok(tree>=3,`a tree ${tree.toFixed(1)} m from it`);
 }
 const d=HOTDOG_STANDS.flatMap((a,i)=>HOTDOG_STANDS.slice(i+1).map(b=>Math.hypot(a[0]-b[0],a[1]-b[1])));assert.ok(Math.min(...d)>40,'and no two side by side');
 assert.deepEqual(hotdogItems()[2],{k:'hotdog-stand',x:574.9,z:56.4,yaw:-.8,src:'placed'});
});

test('Bent has his stand, and the Christmas trees and the crowds keep clear of all five',()=>{
 // Bent: 'Pølsevogn, Rådhuspladsen' in the game's data, at 55.67610 N 12.56880 E (about -452, 431 in the game's metres)
 const data=readFileSync(new URL('../src/copenhagen/data.js',import.meta.url),'utf8');assert.match(data,/id: 'bent', name: 'Bent', label: 'Pølsevogn, Rådhuspladsen', at: \[55\.67610, 12\.56880\]/);
 const bent=[(12.56880-12.576)*111320*Math.cos(55.68*Math.PI/180),-(55.67610-55.68)*110540],d=Math.min(...HOTDOG_STANDS.map(s=>Math.hypot(s[0]-bent[0],s[1]-bent[1])));
 assert.ok(d<5&&d>1,`a stand ${d.toFixed(1)} m from where Bent stands`);
 const seasons=readFileSync(new URL('../src/copenhagen/seasons.js',import.meta.url),'utf8'),main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 // round 77: the tree stands on the square's freest spot, and a stand counts as 3.2 m more than the branches' 4.6 m (7.8 m clear; tests/seasons.test.mjs places one)
 assert.match(seasons,/for\(const o of avoid\)room=Math\.min\(room,Math\.hypot\(o\.x-x,o\.z-z\)-3\.2\);/,'no tree within 7.8 m of a stand');
 assert.match(seasons,/if\(room<TREE_SOLID\+\.3\|\|!inSight\(p,x,z\)\)continue;/);assert.match(seasons,/export const TREE_SOLID=4\.3;/);
 assert.equal(main.split('avoid:hotdogItems()').length-1,3,'both seasonal set-ups and the square crowds are told where the stands are');
});
