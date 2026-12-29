// The 54th helper at (775,-1606): "three trees stand on the asphalt at the lane's left". Round 79 counted them: of the
// trees the game draws, 690 stand on carriageway the ground data draws through (parking strips, medians, build-outs).
// scripts/tree-beds.mjs gives each a kerbed bed where there is room; copenhagen/tree-beds.js draws them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {treeBeds,BED} from '../scripts/tree-beds.mjs';
import {createTreeBeds,TREE_BED} from '../src/copenhagen/tree-beds.js';
import {drawnGround} from '../scripts/drawn-ground.mjs';

// a street along z (heading 0: forward is -z), its lane's line at x = 0, a metre between points
const lane=Array.from({length:61},(_,i)=>({x:0,z:-30+i,heading:0})),road=()=>'road';
test('a tree on the carriageway gets a bed along the street, as wide as the lane leaves room for',()=>{
 assert.deepEqual(BED,{half:.8,long:1.2,min:.45,minLong:.6,car:.98,gap:.15,reach:30,parked:[2.45,1.05]});
 const {beds,count}=treeBeds([{p:[3,0]},{p:[1.8,10]},{p:[1.5,-10]}],{ground:road,lanes:lane});
 assert.deepEqual(beds[0],[3,0,0,.8,1.2],'3 m from the line: the whole bed, 1.6 by 2.4 m, its long side along the street');
 assert.deepEqual(beds[1],[1.8,10,0,.67,1.2],'1.8 m: narrower, a car\'s half width and 15 cm clear of the line');
 assert.equal(beds.length,2,'1.5 m: no room for a bed beside the lane');assert.deepEqual({road:count.road,beds:count.beds,inLane:count.inLane},{road:3,beds:2,inLane:1});
 assert.deepEqual(treeBeds([{p:[3,0]},{p:[3,0]},{p:[3.3,.2]},{p:[3,3]}],{ground:road,lanes:lane}).count.shared,2,'the same tree listed twice, or two trunks a hand apart: one bed');
});
test('only trunks on the carriageway: none on paving, lawn or a cycle track',()=>{
 const g=(x,z)=>x<5?'paving':x<10?'green':x<15?'track':'road',{beds,count}=treeBeds([{p:[2,0]},{p:[7,0]},{p:[12,0]},{p:[20,0]}],{ground:g,lanes:lane});
 assert.deepEqual(beds,[[20,0,0,.8,1.2]]);assert.equal(count.track,1);assert.equal(count.road,1);
});
test('parked cars: the bed ends before the next car, a car over the trunk leaves no bed, and far from a lane the bed lies along the cars',()=>{
 const far=[{x:100,z:0,heading:0}]; // a lane 97 m off
 const one=treeBeds([{p:[3,0]}],{ground:road,lanes:lane,parked:[[3,-3.2,0]]}).beds[0]; // a car whose tail is 0.75 m from the trunk
 assert.ok(one[4]<BED.long&&one[4]>=BED.minLong,`shortened to ${one[4]} m`);assert.equal(one[3],.8);
 assert.equal(treeBeds([{p:[3,0]}],{ground:road,lanes:lane,parked:[[3,.5,0]]}).count.underCar,1);
 const lot=treeBeds([{p:[3,0]}],{ground:road,lanes:far,parked:[[3.5,3.4,1.2]]}).beds[0];assert.deepEqual(lot,[3,0,1.2,.8,1.2],'a car park: no lane near, the bed lies along the parked car beside it');
});
test('drawn: a frame of four stones and the earth inside, on the ground, and only where the tree is drawn',()=>{
 assert.deepEqual(TREE_BED,{frame:.14,top:.15,soil:.115,foot:-.06,cell:160,match:.35,stone:'#9d9089',earth:'#4a4036'});
 const file={beds:[300,0,0,80,120, 5000,0,157,80,120, 40000,0,0,80,120]},ground=(x,z)=>10+x*.01;
 const all=createTreeBeds(file,{groundAt:ground});assert.deepEqual(all.count,{beds:3,drawn:3,cells:2},'no tree list: every bed (two in one 160 m cell)');
 const {group,count}=createTreeBeds(file,{groundAt:ground,trees:[{p:[3.1,-.1]},{p:[400,0]}]});assert.deepEqual(count,{beds:3,drawn:2,cells:2},'the bed at x 50 has no tree: not drawn');
 assert.equal(group.name,'Tree beds');const m=group.children[0],p=m.geometry.attributes.position,c=m.geometry.attributes.color;assert.equal(p.count,(4*10+2)*3,'four stones of a top and four sides, and the earth');assert.ok(m.receiveShadow&&m.material.vertexColors);
 let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,top=-1e9,low=1e9;for(let i=0;i<p.count;i++){x0=Math.min(x0,p.getX(i));x1=Math.max(x1,p.getX(i));z0=Math.min(z0,p.getZ(i));z1=Math.max(z1,p.getZ(i));const up=p.getY(i)-ground(p.getX(i));top=Math.max(top,up);low=Math.min(low,up);}
 assert.ok(Math.abs(x0-2.2)<1e-6&&Math.abs(x1-3.8)<1e-6&&Math.abs(z0+1.2)<1e-6&&Math.abs(z1-1.2)<1e-6,'1.6 m across the street, 2.4 m along it');
 assert.ok(Math.abs(top-.15)<1e-6&&Math.abs(low+.06)<1e-6,'15 cm over the ground at every corner (the ground slopes here), its foot in it');
 const soil=[];for(let i=0;i<p.count;i++)if(c.getX(i)<.2)soil.push(i);assert.equal(soil.length,6,'the earth: one dark face');for(const i of soil){assert.ok(Math.abs(p.getY(i)-ground(p.getX(i))-.115)<1e-6);assert.ok(Math.abs(p.getX(i)-3)<=.66+1e-6&&Math.abs(p.getZ(i))<=1.06+1e-6,'inside the frame');}
 // turned a quarter: the long side lies along x
 const q=createTreeBeds({beds:[0,0,157,80,120]},{groundAt:()=>0}).group.children[0].geometry.attributes.position;let qx=0,qz=0;for(let i=0;i<q.count;i++){qx=Math.max(qx,Math.abs(q.getX(i)));qz=Math.max(qz,Math.abs(q.getZ(i)));}assert.ok(Math.abs(qx-1.2)<.01&&Math.abs(qz-.8)<.01);
});
test('Copenhagen: the beds of the file stand on drawn carriageway, the two of the 54th helper\'s street among them, and the game draws them',()=>{
 const f=JSON.parse(fs.readFileSync('public/cities/copenhagen/tree-beds.json','utf8')),b=f.beds,n=b.length/5;
 assert.match(f.source,/Københavns Kommune, Træer \(trae_basis\), CC BY 4\.0/);assert.ok(Number.isInteger(n)&&n>560&&n<740,`about 650 beds (${n})`);
 const at=drawnGround('public/cities/copenhagen');let seen=0;for(let i=0;i<b.length;i+=5){assert.ok(b[i+3]>=45&&b[i+3]<=80&&b[i+4]>=60&&b[i+4]<=120,'a bed\'s measures');if((i/5)%16)continue;seen++;assert.equal(at(b[i]/100,b[i+1]/100),'road',`bed ${i/5} at ${b[i]/100},${b[i+1]/100}`);}
 assert.ok(seen>=35);
 for(const [x,z] of [[763.81,-1604.23],[773.86,-1615.29]]){let hit=null;for(let i=0;i<b.length;i+=5)if(Math.hypot(b[i]/100-x,b[i+1]/100-z)<.05)hit=b.slice(i,i+5);assert.ok(hit,`the tree at ${x},${z}`);assert.ok(Math.abs(hit[2]-242)<4,'along the street there (north-east to south-west)');}
 const main=fs.readFileSync('src/main.js','utf8'),parts=fs.readFileSync('src/main-parts.js','utf8');
 assert.match(parts,/data\.treeBeds=city\.id==='copenhagen'\?await json\(dataUrl\('tree-beds\.json'\)\)\.catch\(\(\)=>null\):null;/);
 assert.match(main,/if\(treeTrunks\)\{const t=treeTrunks\.build\(trees,world\);trees=t\.draw;world\.objects\.add\(t\.obstacles\);\}\n if\(data\.treeBeds\?\.beds\?\.length&&!cityModel\.getObjectByName\('Tree beds'\)\)\{const tb=createTreeBeds\(data\.treeBeds,\{groundAt,trees\}\);cityModel\.add\(tb\.group\);/,'after the trunks have moved or dropped the trees in a lane: a bed only under a drawn tree');
});
