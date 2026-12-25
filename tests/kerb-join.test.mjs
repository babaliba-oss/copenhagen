import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import zlib from 'node:zlib';
import {joinKerbPoints,joinKerbRows,applyKerbJoins,packRow,unpackRow,JOIN} from '../src/kerb-join.js';
import {keepLongKerbs} from '../src/street-furniture.js';
import {expandCity} from '../src/city-pack.js';

const line=(x0,z0,x1,z1,n=4)=>Array.from({length:n+1},(_,i)=>[x0+(x1-x0)*i/n,z0+(z1-z0)*i/n]);
const len=p=>{let l=0;for(let i=1;i<p.length;i++)l+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);return l;};
const segments=rows=>{const s=new Map();for(const r of rows)for(let i=1;i<r.length;i++){const a=r[i-1].map(v=>Math.round(v*100)),b=r[i].map(v=>Math.round(v*100));if(a[0]===b[0]&&a[1]===b[1])continue;const k=[a.join(','),b.join(',')].sort().join(' ');s.set(k,(s.get(k)||0)+1);}return s;};

test('rows are packed in whole centimetres: the first point, then the steps',()=>{
 const p=[[12.34,-5.6],[13.34,-5.6],[13.34,-7.1]];assert.deepEqual(packRow(p),[1234,-560,100,0,0,-150]);assert.deepEqual(unpackRow(packRow(p)),p);
});

test('two rows that stop and start again along one kerb are one row',()=>{
 const r=joinKerbPoints([line(0,0,20,0),line(21.3,0,40,0)]);
 assert.equal(r.rows.length,1);assert.equal(r.joined,1);assert.ok(Math.abs(len(r.rows[0])-40)<.01,'the 1.3 m between them has stones');
 const far=joinKerbPoints([line(0,0,20,0),line(23.2,0,40,0)]);assert.equal(far.rows.length,2,'not across '+(23.2-20)+' m');
});

test('rows meet round a corner, and a cycle track\'s mouth stays open',()=>{
 const corner=joinKerbPoints([line(0,0,20,0),line(21.2,1.2,21.2,20)]);assert.equal(corner.rows.length,1,'each end turns 45 degrees to reach the other');
 const mouth=joinKerbPoints([line(0,0,20,0),line(0,2,20,2)]);assert.equal(mouth.rows.length,2,'two ends side by side, a quarter turn from each other');assert.equal(mouth.joined+mouth.reached+mouth.closed,0);
 const back=joinKerbPoints([line(0,0,20,0),line(40,.4,21.5,.4)]);assert.equal(back.rows.length,1,'whichever way the rows were drawn');
});

test('a stub into the asphalt goes, and the row carries on round the bend',()=>{
 // a row up a street's side that ends with 1.9 m out into the road; the kerb goes on 2.2 m further up to the left
 const stub=[...line(0,0,0,30),[1.9,30]],on=line(-.6,32.1,-8,40);
 const r=joinKerbPoints([stub,on]);assert.equal(r.trimmed,1);assert.equal(r.rows.length,1,'one line');assert.ok(!r.rows[0].some(p=>Math.abs(p[0]-1.9)<.01),'the stub\'s end is no part of it');
 assert.deepEqual(r.patch.cut,[[0,0,1]],'row 0, its last end, one point');
 const kept=joinKerbPoints([[...line(0,0,0,30),[1.9,30]],line(3.4,30,20,30)]);assert.equal(kept.trimmed,0,'a last piece that leads to the next row is no stub');assert.equal(kept.rows.length,1);
 const short=joinKerbPoints([[...line(0,0,0,5),[1.9,5]]]);assert.equal(short.trimmed,0,'a row of '+5+' m is left alone (under '+JOIN.least+' m would be left)');
});

test('a row whose two ends lie close closes into a ring, and an end runs on to the row it points at',()=>{
 const u=[[0,2],[0,0],[10,0],[10,6],[0,6],[0,4.2]];const r=joinKerbPoints([u]); // a kerb ring with 2.2 m missing in one sideassert.equal(r.closed,1);assert.deepEqual(r.rows[0][0],r.rows[0][r.rows[0].length-1]);
 const t=joinKerbPoints([line(0,0,40,0),line(20,12,20,1.6)]);assert.equal(t.reached,1);assert.ok(t.rows.some(row=>row.some(p=>Math.abs(p[0]-20)<.01&&Math.abs(p[1])<.01)),'up to the row\'s side');
 const along=joinKerbPoints([line(0,0,40,0),line(20,1.6,35,1.6)]);assert.equal(along.reached,0,'not a row that runs beside it');
});

test('the game\'s short way gives the same stones as the search',()=>{
 const rows=[line(0,0,20,0),line(21.3,0,40,0),[...line(50,0,50,30),[51.9,30]],line(49.4,32.1,42,40),[[100,0],[110,0],[110,6],[100,6],[100,2.2]],line(200,0,240,0),line(220,12,220,1.6)],packed=rows.map(packRow);
 const full=joinKerbRows(packed),short=applyKerbJoins(packed,full.patch);assert.deepEqual(segments(short.map(unpackRow)),segments(full.rows.map(unpackRow)));
 assert.equal(applyKerbJoins(packed,null),packed,'no file: the rows as they are');
 // runs are told by shared ends: a piece laid between two rows of 3 m each makes a run of over 5 m
 const two=[line(0,0,3,0,2),line(4.2,0,7,0,2)].map(packRow),j=applyKerbJoins(two,joinKerbRows(two).patch).map(unpackRow),segs=j.flatMap(r=>r.slice(1).map((b,i)=>({a:r[i],b})));
 assert.equal(keepLongKerbs(segs,5).length,segs.length);assert.equal(keepLongKerbs(two.map(unpackRow).flatMap(r=>r.slice(1).map((b,i)=>({a:r[i],b}))),5).length,0,'apart, both were dropped as stray stones');
});

test('Copenhagen: the rows are joined, and kerb-joins.json is what the rules give',()=>{
 const root='public/cities/copenhagen';let b=fs.readFileSync(root+'/city.pack');if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const kerbs=expandCity(JSON.parse(b)).kerbs,file=JSON.parse(fs.readFileSync(root+'/kerb-joins.json','utf8'));
 const r=joinKerbRows(kerbs);assert.deepEqual(file,r.patch);assert.ok(r.joined>4000&&r.rows.length<kerbs.length-4000,`${r.joined} joined, ${kerbs.length} rows are ${r.rows.length}`);
 for(const [i,first,n] of file.cut){assert.ok(kerbs[i]&&n>=1&&kerbs[i].length/2-n>=2);assert.ok(first===0||first===1);}
 for(const a of file.add){const p=unpackRow(a);assert.equal(p.length,2);assert.ok(len(p)<=Math.max(JOIN.gap,JOIN.ring)+.02,'a piece of '+len(p).toFixed(2)+' m');}
 assert.deepEqual(segments(applyKerbJoins(kerbs,file).map(unpackRow)),segments(r.rows.map(unpackRow)),'the short way lays the same stones');
 // the kerb by Marmorkirken (832,-594): the row up the street's west side no longer ends in a stub out into the road
 const near=(rows,x,z,d)=>rows.map(unpackRow).filter(p=>p.some(q=>Math.hypot(q[0]-x,q[1]-z)<d));
 const loose=rows=>{const ends=[];for(const p of rows)if(Math.hypot(p[0][0]-p[p.length-1][0],p[0][1]-p[p.length-1][1])>.05)ends.push(p[0],p[p.length-1]);return ends.filter(e=>Math.hypot(e[0]-834,e[1]+592)<12).length;};
 assert.ok(loose(near(r.rows,834,-592,12))<=loose(near(kerbs,834,-592,12))-4,'fewer loose ends at the corner (10 before, 6 after)');
});

test('the game lays the joined rows',()=>{
 const main=fs.readFileSync('src/main.js','utf8');assert.match(main,/kerbs:data\.kerbs\?applyKerbJoins\(data\.kerbs,/);assert.match(main,/json\(dataUrl\('kerb-joins\.json'\)\)\.catch\(\(\)=>null\)/);
 const pads=fs.readFileSync('scripts/kerb-pads.mjs','utf8');assert.match(pads,/joinKerbPoints\(/,'what a closed row holds is paved from the joined rows');
});
