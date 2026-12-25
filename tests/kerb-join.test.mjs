import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import zlib from 'node:zlib';
import {joinKerbPoints,joinKerbRows,applyKerbJoins,packRow,unpackRow,JOIN,dropKerbPoints} from '../src/kerb-join.js';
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

test('a hook at a row\'s end goes, and a corner is rounded, not cut across',()=>{
 // a kerb up a street's west side, and the kerb of the bend it leads into, which ends with a curl back toward the road
 const west=line(0,40,0,2,8),bend=[[16,-6],[12,-5.5],[8,-4.5],[5,-3],[2.4,-.6],[2.1,.1],[2.7,.9]]; // the last 1.8 m curl back; without it the two ends lie 3.5 m apart
 const r=joinKerbPoints([west,bend]);assert.equal(r.rows.length,1,'one line');assert.ok(r.trimmed>=1,'the curl is cut back');
 const row=r.rows[0];assert.ok(!row.some(p=>Math.hypot(p[0]-2.7,p[1]-.9)<.05),'its end is no part of the line');
 // the piece between them leaves each row the way it runs: no corner of the line turns more than 40 degrees
 let worst=0;for(let i=1;i+1<row.length;i++){const a=row[i-1],b=row[i],c=row[i+1],t=Math.abs(Math.atan2((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]),(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])));if(t>worst)worst=t;}
 assert.ok(worst<.7,'the sharpest corner of the joined line turns '+(worst*180/Math.PI).toFixed(0)+' degrees');
 const piece=r.patch.add.map(unpackRow).find(p=>p.length>2);assert.ok(piece,'a curved piece of '+(JOIN.curve+1)+' points');
 const straight=joinKerbPoints([line(0,0,20,0),line(21.3,0,40,0)]).patch.add.map(unpackRow);assert.equal(straight[0].length,2,'rows that line up get a straight piece');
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

test('Copenhagen: the rules join the rows, and what kerb-joins.json holds can be laid',()=>{
 const root='public/cities/copenhagen';let b=fs.readFileSync(root+'/city.pack');if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const kerbs=expandCity(JSON.parse(b)).kerbs,file=JSON.parse(fs.readFileSync(root+'/kerb-joins.json','utf8'));
 const r=joinKerbRows(kerbs);assert.ok(r.joined>4000&&r.rows.length<kerbs.length-4000,`${r.joined} joined, ${kerbs.length} rows are ${r.rows.length}`);
 for(const f of [file,r.patch]){for(const [i,first,n] of f.cut){assert.ok(kerbs[i]&&n>=1&&kerbs[i].length/2-n>=2);assert.ok(first===0||first===1);}
 for(const a of f.add){const p=unpackRow(a);assert.ok(p.length>=2&&p.length<=JOIN.curve+1);assert.ok(len(p)<=(JOIN.gap+JOIN.hooked)*1.25,'a piece of '+len(p).toFixed(2)+' m');}}
 assert.deepEqual(segments(applyKerbJoins(kerbs,r.patch).map(unpackRow)),segments(r.rows.map(unpackRow)),'the short way lays the same stones');
 // the kerb by Marmorkirken (832,-594): the row up the street's west side no longer ends in a stub out into the road
 const near=(rows,x,z,d)=>rows.map(unpackRow).filter(p=>p.some(q=>Math.hypot(q[0]-x,q[1]-z)<d));
 const loose=rows=>{const ends=[];for(const p of rows)if(Math.hypot(p[0][0]-p[p.length-1][0],p[0][1]-p[p.length-1][1])>.05)ends.push(p[0],p[p.length-1]);return ends.filter(e=>Math.hypot(e[0]-834,e[1]+592)<12).length;};
 assert.ok(loose(near(r.rows,834,-592,12))<=loose(near(kerbs,834,-592,12))-4,'fewer loose ends at the corner (10 before, 6 after)');
});

// 25 Dec: Daniel on the first joins in the game: "this is bad bro" (a straight piece across a corner with the hook left,
// the ground not agreeing with it) and, at a street's end by Nørreport (-156,-457), "stop adding random curbs... like
// what is that?" (two pieces closed a ring of stones round a patch of asphalt). The rules were not looked at kind by kind
// before they went out. Until they have been (docs/COPENHAGEN.md, review round 20), the file the game reads lays nothing.
test('the joins are off in the game until each kind of join has been looked at',()=>{
 const file=JSON.parse(fs.readFileSync('public/cities/copenhagen/kerb-joins.json','utf8'));assert.deepEqual(file,{cut:[],add:[]});
 const rows=[line(0,0,3,0,2),line(4.2,0,7,0,2)].map(packRow);assert.deepEqual(applyKerbJoins(rows,file),rows,'an empty file changes no row');
});

test('kerb points named as not laid go, and a row is parted there',()=>{
 const through=line(0,0,30,0,30),beside=line(0,8,30,8,6),within=line(12,1,18,1,3),far=line(900,900,930,900,3),points=[[10,0],[11,0],[12,0],[12,1],[14,1],[16,1],[18,1]];
 const out=dropKerbPoints([through,beside,within,far].map(packRow),points).map(unpackRow);
 assert.equal(out.length,4,'the row through them is two rows, the row that is all of them is gone');assert.ok(out.some(r=>r[0][0]===0&&r[r.length-1][0]===9)&&out.some(r=>r[0][0]===13&&r[r.length-1][0]===30));
 assert.ok(out.some(r=>r[0][1]===8&&r.length===7)&&out.some(r=>r[0][0]===900));
 const rows=[through].map(packRow);assert.equal(dropKerbPoints(rows,[]),rows);assert.equal(dropKerbPoints(rows,undefined),rows);assert.equal(dropKerbPoints(null,points),null);
 // Copenhagen: the arc and chord of kerb round the half-disc of asphalt at Tornebuskegade's end ("stop adding random curbs... like what is that?")
 const root='public/cities/copenhagen';let b=fs.readFileSync(root+'/city.pack');if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const kerbs=expandCity(JSON.parse(b)).kerbs,noKerb=JSON.parse(fs.readFileSync(root+'/stations.json','utf8')).noKerb;
 const near=rows2=>rows2.map(unpackRow).flat().filter(q=>Math.hypot(q[0]+156,q[1]+457.5)<3.2).length,laid=dropKerbPoints(kerbs,noKerb);
 assert.ok(near(kerbs)>=4,'the register has kerb points round the patch ('+near(kerbs)+')');assert.equal(near(laid),0,'none of them is laid');assert.ok(noKerb.length<60&&Math.abs(kerbs.length-laid.length)<=8,'and little else changes: '+noKerb.length+' points, '+kerbs.length+' rows are '+laid.length);
});

test('the game lays the joined rows',()=>{
 const main=fs.readFileSync('src/main.js','utf8');assert.match(main,/kerbs:laidKerbs\(data\.kerbs,\{joins:kerbJoinData&&await kerbJoinData,/); /* laidKerbs: the joins first, then the rows cut to where the ground changes, the stations' and a surveyed street's */assert.match(main,/json\(dataUrl\('kerb-joins\.json'\)\)\.catch\(\(\)=>null\)/);
 const pads=fs.readFileSync('scripts/kerb-pads.mjs','utf8');assert.match(pads,/chainRows\(laidKerbs\(/,'what a closed row holds is paved from the rows as the game lays them');
});
