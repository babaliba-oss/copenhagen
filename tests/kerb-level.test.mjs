import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import zlib from 'node:zlib';
import {LEVEL,classAt,kerbWorthy,sampleRow,cutRow,levelRow,levelRows,tabsOf,standingThings,settLanes} from '../scripts/kerb-level.mjs';
import {groundReader} from '../scripts/ground-paint.mjs';
import {unpackRow,packRow,applyKerbLevel,applyKerbJoins,laidKerbs,dropKerbPoints,applyStreetSurvey} from '../src/kerb-join.js';
import {expandCity} from '../src/city-pack.js';

// A ground made of rules: what(x,z) -> 'R','S','T','P','I','G' or null, as groundReader's at() would answer
const G={R:['road',.0701,.28,.34,.31],S:['stone',.0725,.5,.5,.45],T:['track',.052,.578,.479,.376],P:['paving',.045,.74,.72,.64],I:[null,.0709,.58,.55,.49],G:[null,.03,.4,.6,.3]};
const ground=what=>(x,z)=>{const c=what(x,z);return c?G[c]:null;};
const len=p=>{let m=0;for(let i=0;i+1<p.length;i++)m+=Math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]);return m;},laid=r=>r.pieces.reduce((s,p)=>s+len(p),0);

test('what lies at a point, and where a kerb is right',()=>{
 const at=ground((x)=>x<0?'R':x<2?'T':x<4?'P':x<6?'S':x<8?'I':x<10?'G':null);
 assert.deepEqual([-1,1,3,5,7,9,11].map(x=>classAt(at,x,0)),['R','T','P','S','I','G',null]);
 for(const [a,b] of [['R','P'],['R','T'],['T','P'],['R','I'],['R','G'],['R','S'],['S','P'],['S','I'],['T','G'],['R',null],['T',null]])assert.ok(kerbWorthy(a,b)&&kerbWorthy(b,a),a+'|'+b);
 for(const [a,b] of [['R','R'],['P','P'],['T','T'],['S','S'],['P','I'],['P','G'],['I','G'],['P',null],[null,null]])assert.ok(!kerbWorthy(a,b)&&!kerbWorthy(b,a),a+'|'+b);
});

test('a row along a pavement\'s edge is laid; its stub out into the asphalt is not; a row a few decimetres off the edge stays',()=>{
 const at=ground(x=>x<0?'R':'P'); // carriageway west of x = 0, pavement east of it
 const edge=[[0,0],[0,30]],r=levelRow(edge,at);assert.equal(r.spans,null);assert.equal(r.pieces[0],edge,'untouched: the row itself');
 const stub=levelRow([[0,0],[0,20],[-4,20]],at); // the row turns out into the road for its last 4 m ("fix the weird curbs pls")
 assert.equal(stub.pieces.length,1);assert.ok(Math.abs(laid(stub)-20)<.6,`${laid(stub).toFixed(1)} m of 24 laid`);assert.ok(stub.dropped.some(d=>d.pair==='R|R'&&d.m>3));
 assert.ok(stub.pieces[0].every(p=>p[0]>-.6),'nothing left in the road');
 assert.equal(levelRow([[.4,0],[.4,30]],at).spans,null,'0.4 m inside the pavement: the edge is within reach');assert.equal(levelRow([[-.5,0],[-.5,30]],at).spans,null,'half a metre out in the road too');
 const lone=levelRow([[-3,0],[-3,30]],at);assert.equal(lone.pieces.length,0,'a row along the middle of the road is not laid');
 // a short failing stretch inside a row stays (a sample or two at a driveway's lip); at a row's end it goes
 const gap=ground((x,z)=>x<0||z>10&&z<10.7?'R':'P');assert.equal(levelRow([[0,0],[0,30]],gap).pieces.length,1);
});

test('a kerb a metre inside its pavement stays unless another row has the pavement\'s edge',()=>{
 const at=ground(x=>x<0?'R':'P'),inner=[[1.1,0],[1.1,30]],edge=[[0,0],[0,30]];
 const q=sampleRow(inner,at);assert.ok(q.S.every(s=>!s.ok&&s.inside),'paving on both sides, the carriageway a little further out on one');
 assert.equal(levelRow(inner,at).spans,null,'alone it is that pavement\'s kerb, drawn a little inside it');
 const both=levelRows([edge,inner],at);assert.deepEqual(both.file.rows,[[1]],'with a row on the edge beside it, it is a second row lying on the pavement: not laid');
 assert.deepEqual(levelRows([inner],at).file.rows,[]);
 assert.equal(levelRow([[4,0],[4,30]],at).pieces.length,0,'4 m in from the road: a row along the middle of a pavement');
});

test('a cycle track is kerbed along its sides, not across its end, and a wide track keeps its side kerbs',()=>{
 // carriageway west of x = 0, a 2.2 m track, pavement east of it; the track ends at z = 0 (south of that: a side street's asphalt)
 const at=ground((x,z)=>z<0||x<0?'R':x<2.2?'T':'P');
 assert.equal(levelRow([[0,0.3],[0,40]],at).spans,null,'the track\'s kerb to the carriageway');assert.equal(levelRow([[2.2,0.3],[2.2,40]],at).spans,null,'and to the pavement');
 const box=levelRow([[0,40],[0,0],[2.2,0],[2.2,40]],at); // round the track's end, as the register has it
 assert.equal(box.pieces.length,2,'two side kerbs');assert.ok(box.dropped.some(d=>d.pair==='R|T'),'the piece across the end');
 for(const p of box.pieces)for(const [x,z] of p)assert.ok(z>.2||Math.abs(x)<.01||Math.abs(x-2.2)<.01,'nothing across the end');
 assert.ok(Math.abs(laid(box)-80)<1.2);
 // a row across the track further up (a kerb the register has at a gateway)
 assert.equal(levelRow([[0,20],[2.2,20]],at).pieces.length,0);
 // a track 5.5 m wide (two ways, along a park): its side kerbs stay
 const wide=ground((x,z)=>x<0?'R':x<5.5?'T':'P');assert.equal(levelRow([[0,0],[0,40]],wide).spans,null);assert.equal(levelRow([[5.5,0],[5.5,40]],wide).spans,null);
 assert.ok(LEVEL.end>2.6&&LEVEL.wide>LEVEL.end,'a one-way track (2.2 to 2.5 m) is narrower than the test for an end, and a wide one is told from an end');
});

test('a sett street keeps its kerbs; a row inside the setts does not',()=>{
 const at=ground(x=>x<0?'S':'P');assert.equal(levelRow([[0,0],[0,30]],at).spans,null);assert.equal(levelRow([[-3,0],[-3,30]],at).pieces.length,0);
 const isle=ground((x,z)=>Math.hypot(x,z-15)<3?'I':'S'),ring=[];for(let i=0;i<=24;i++)ring.push([Math.cos(i/24*Math.PI*2)*3,15+Math.sin(i/24*Math.PI*2)*3]);
 assert.equal(levelRow(ring,isle).spans,null,'an island in a sett square keeps its kerb');
});

test('a tab of driven ground out in the asphalt is not kerbed: the row runs straight on across it; a built-out pavement, an island, a tab with a sign in it and a wide bay stay',()=>{
 // setts east of x = 0 (a sett street's side), asphalt west of it; the row runs along the edge and at z = 14 goes 2 m out, 2.2 m along and back
 const row=[[0,0],[0,14],[-2,14],[-2,16.2],[0,16.2],[0,30]],inTab=(x,z)=>x>-2&&x<0&&z>14&&z<16.2,setts=ground((x,z)=>x>=0||inTab(x,z)?'S':'R');
 const t=tabsOf(row,setts);assert.equal(t.length,1);assert.equal(t[0].ground,'SRS','setts in it, asphalt beyond its tip, setts behind');
 assert.ok(Math.abs(t[0].from-14)<1e-9&&Math.abs(t[0].to-20.2)<1e-9);assert.ok(Math.abs(t[0].chord-2.2)<1e-9&&Math.abs(t[0].deep-2)<1e-9);assert.deepEqual(t[0].out.map(v=>Math.round(v)+0),[-1,0],'it points west');
 const r=levelRow(row,setts);assert.equal(r.pieces.length,2,'the row either side of the tab');assert.ok(r.pieces.every(p=>p.every(q=>q[0]>-.01)),'nothing laid out in the asphalt');
 assert.ok(Math.abs(laid(r)-27.8)<.6,`${laid(r).toFixed(1)} m of the 27.8 along the edge laid`);assert.ok(r.dropped.some(d=>d.pair==='tab'&&d.m>5),'the 6.2 m round the tab');
 assert.deepEqual(r.chords,[[[0,14],[0,16.2]]],'and straight across the gap, from where the row left to where it came back');
 // a kerbed box on its own (the row is the tab): nothing of it is laid, and nothing across it
 const box=levelRow([[0,14],[-2,14],[-2,16.2],[0,16.2]],setts);assert.equal(box.pieces.length,0);assert.equal(box.chords.length,0);
 const stub=levelRow([[0,13],[0,14],[-2,14],[-2,16.2],[0,16.2],[0,30]],setts);assert.equal(stub.pieces.length,1,'the metre before the tab is too short to lay');assert.equal(stub.chords.length,0,'so nothing to run on from');
 // a sign, a signal or a bollard standing in it: an island whose ground is not drawn, and its kerb stays
 const sign=standingThings([{k:'sign',x:-1,z:15.1}]),far=standingThings([{k:'sign',x:-3.5,z:15.1},{k:'bollard',x:1.2,z:15}]);
 assert.equal(tabsOf(row,setts,LEVEL,sign).length,0);assert.equal(levelRow(row,setts,LEVEL,sign).spans,null,'the whole row laid round the sign');assert.equal(tabsOf(row,setts,LEVEL,far).length,1,'a sign beside it does not count');
 assert.equal(tabsOf(row,setts,LEVEL,standingThings([{k:'bollard',x:-2.2,z:15}])).length,0,'one on its line does');
 // a row doubled back along itself for 15 m is no tab (the gap's line is the row's own)
 assert.equal(tabsOf([[0,0],[0,16],[.4,16],[.4,1]],ground(x=>x<.2?'R':'T')).length,0);
 // a cycle track's kerb with a tab of track out in the carriageway: the same
 const track=levelRow(row,ground((x,z)=>x>=0||inTab(x,z)?'T':'R'));assert.equal(track.pieces.length,2);assert.ok(track.pieces.every(p=>p.every(q=>q[0]>-.01)));
 // the same shape holding paving (a built-out pavement), an island or a tree's bed: a kerb goes round it
 for(const [edge,inside] of [['P','P'],['S','I'],['S','G'],['P','G']]){const at=ground((x,z)=>inTab(x,z)?inside:x>=0?edge:'R');assert.equal(tabsOf(row,at).length,0,`${inside} in it`);assert.equal(levelRow(row,at).spans,null,`${inside} in it: the whole row laid`);}
 // a bay 6 m along is no tab, nor is one 4 m deep; a tab at a pavement with nothing but asphalt in it went by the older rule and still does
 const bay=[[0,0],[0,12],[-2,12],[-2,18],[0,18],[0,30]],bayAt=ground((x,z)=>x>=0||x>-2&&z>12&&z<18?'S':'R');assert.equal(tabsOf(bay,bayAt).length,0);assert.equal(levelRow(bay,bayAt).spans,null);
 const deep=[[0,0],[0,14],[-4,14],[-4,16.2],[0,16.2],[0,30]],deepAt=ground((x,z)=>x>=0||x>-4&&z>14&&z<16.2?'S':'R');assert.equal(tabsOf(deep,deepAt).length,0);assert.equal(levelRow(deep,deepAt).spans,null);
 const bare=levelRow(row,ground(x=>x>=0?'P':'R'));assert.equal(bare.pieces.length,2);assert.ok(bare.pieces.every(p=>p.every(q=>q[0]>-.61)));
 const plain=ground(x=>x>=0?'S':'R');assert.equal(tabsOf([[0,0],[0,30]],plain).length,0);assert.equal(levelRow([[0,0],[0,30]],plain).spans,null,'a straight row is as before');
});

test('asphalt against stone that cars drive on is one carriageway: no kerb between them; a stone band with no lane on it keeps its kerb',()=>{
 // asphalt west of x = 0 (parking bays, say), stone east of it out to x = 7, paving beyond; the row runs along x = 0
 const row=[[0,0],[0,40]],at=ground(x=>x<0?'R':x<7?'S':'P'),lane=x=>{const o=[];for(let z=.5;z<40;z+=1)o.push([x,z]);return o;};
 assert.equal(levelRow(row,at).spans,null,'nobody asked about lanes: as before');assert.equal(levelRow(row,at,LEVEL,null,settLanes([],at)).spans,null,'no lane on the stone: a pavement band, kerbed');
 const driven=levelRow(row,at,LEVEL,null,settLanes(lane(3.5),at));assert.equal(driven.pieces.length,0,'a lane down the stone: not laid');assert.ok(driven.dropped.some(d=>d.pair==='R|S driven'&&d.m>39));
 assert.equal(levelRow(row,at,LEVEL,null,settLanes(lane(-2),at)).spans,null,'the lane is on the asphalt: the stone is no carriageway');
 assert.equal(levelRow(row,at,LEVEL,null,settLanes(lane(9),at)).spans,null,'the lane is on the paving beyond the band');
 // a narrow stone band and the lane 12 m off on other stone: out of reach
 const far=ground(x=>x<0?'R':'S');assert.equal(levelRow(row,far,LEVEL,null,settLanes(lane(12),far)).spans,null);assert.equal(levelRow(row,far,LEVEL,null,settLanes(lane(7),far)).pieces.length,0,'7 m off, within reach');
 // the lane runs on the stone for the first half of the row only: that half is not laid
 const half=levelRow(row,at,LEVEL,null,settLanes(lane(3.5).filter(p=>p[1]<20),at));assert.equal(half.pieces.length,1);assert.ok(half.pieces[0][0][1]>18&&half.pieces[0][0][1]<22.5&&half.pieces[0][1][1]===40,JSON.stringify(half.pieces));
 // the stone's own kerb to its pavement is another matter and stays
 assert.equal(levelRow([[7,0],[7,40]],at,LEVEL,null,settLanes(lane(3.5),at)).spans,null);
});

test('the game cuts the rows by the file: the stretches laid, in centimetres along the row',()=>{
 const rows=[[[0,0],[0,10],[10,10]],[[50,0],[60,0]],[[100,0],[100,5]]].map(packRow);
 const out=applyKerbLevel(rows,{rows:[[0,200,1000,1500,2000],[2]]}).map(unpackRow);
 assert.deepEqual(out,[[[50,0],[60,0]],[[0,2],[0,10]],[[5,10],[10,10]]],'untouched rows first, then the pieces; a row with no stretch is gone');
 assert.deepEqual(applyKerbLevel(rows,{rows:[[0,0,1500]]}).map(unpackRow)[2],[[0,0],[0,10],[5,10]],'a piece keeps the row\'s corners inside it');
 assert.equal(applyKerbLevel(rows,null),rows);assert.equal(applyKerbLevel(rows,{rows:[]}),rows);assert.equal(applyKerbLevel(null,{rows:[[0]]}),null);
 // the order: joins and the level file count rows as the pack does; the plaza's points and a surveyed street's rows come after
 const packed=[[[0,0],[0,10]],[[20,0],[20,10]]].map(packRow);
 const all=laidKerbs(packed,{joins:{cut:[],add:[packRow([[40,0],[40,10]])]},level:{rows:[[1,0,500]]},noKerb:[[0,10]],survey:{noKerb:[[40,0]],kerbs:[packRow([[60,0],[60,3]])]}}).map(unpackRow);
 assert.deepEqual(all,[[[20,0],[20,5]],[[60,0],[60,3]]]);assert.equal(laidKerbs(null,{}),null);assert.deepEqual(laidKerbs(packed).map(unpackRow),packed.map(unpackRow));
});

test('Copenhagen: the file is what the script makes; no kerb across a track\'s end at Nørreport, the tracks\' sides still kerbed',async()=>{
 const root='public/cities/copenhagen',gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
 const cache=new Map(),load=k=>{if(!cache.has(k)){const f=`${root}/surfaces/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);},at=groundReader(load).at;
 const packed=expandCity(JSON.parse(gz(`${root}/city.pack`))).kerbs,file=JSON.parse(fs.readFileSync(`${root}/kerb-level.json`,'utf8')),joins=JSON.parse(fs.readFileSync(`${root}/kerb-joins.json`,'utf8'));
 const {expandMobility}=await import('../src/mobility-pack.js'),{prepareGraph,routePoint}=await import('../src/mobility.js'),lanePoints=[];
 for(const e of prepareGraph(expandMobility(JSON.parse(fs.readFileSync(`${root}/mobility.json`,'utf8'))).roads).edges){if(e.crossing)continue;for(const off of new Set([e.lane,...(e.laneOffsets||[])]))for(let d=.5;d<e.length;d+=1){const p=routePoint(e,d,off);lanePoints.push([p.x,p.z]);}}
 const settLane=settLanes(lanePoints,at),things=standingThings(JSON.parse(fs.readFileSync(`${root}/furniture.json`,'utf8')).items),rows=applyKerbJoins(packed,joins).slice(0,packed.length).map(unpackRow),r=levelRows(rows,at,LEVEL,things,settLane);
 assert.deepEqual(file.rows,r.file.rows,'kerb-level.json is what scripts/kerb-level.mjs --write makes of the ground as it is (run it after the ground steps)');assert.deepEqual(file.chords,r.file.chords);
 const s=r.stats;assert.ok(s.km>1000&&s.goneKm>16&&s.goneKm<24,`${s.goneKm.toFixed(1)} km of ${s.km.toFixed(0)} not laid`);assert.ok(s.by['R|T']>3000,'across the ends of cycle tracks');assert.ok((s.by['R|R']||0)<600);
 assert.ok(s.by['R|S driven']>6000&&s.by['R|S driven']<9000,`${s.by['R|S driven'].toFixed(0)} m between asphalt and stone that cars drive on: parking bays in sett streets`);
 for(const e of file.rows){assert.ok(Number.isInteger(e[0])&&e[0]<packed.length&&e.length%2===1);for(let k=1;k+1<e.length;k+=2)assert.ok(e[k+1]-e[k]>=LEVEL.keep*100-1,'no piece under two metres');}
 const stations=JSON.parse(fs.readFileSync(`${root}/stations.json`,'utf8')),survey=JSON.parse(fs.readFileSync(`${root}/street-survey.json`,'utf8'));
 const now=laidKerbs(packed,{joins,level:file,noKerb:stations.noKerb,survey}).map(unpackRow),before=laidKerbs(packed,{joins,noKerb:stations.noKerb,survey}).map(unpackRow);
 const near=(list,x,z,d)=>list.some(row=>{for(let i=0;i+1<row.length;i++){const a=row[i],b=row[i+1],l2=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l2));if(Math.hypot(a[0]+(b[0]-a[0])*t-x,a[1]+(b[1]-a[1])*t-z)<d)return true;}return false;});
 // the ends Daniel walked past on 25 Dec: the track's end on Nørre Voldgade's north-west side (his fourth picture), the kerbed square on the south-east track, the stub at the covered walk
 for(const [x,z] of [[-284.4,-383.9],[-265.6,-384.5],[-289.9,-403.3],[-279.8,-418.8]]){assert.ok(near(before,x,z,.5),`there was kerb at ${x},${z}`);assert.ok(!near(now,x,z,.45),`none across the track at ${x},${z}`);
  assert.ok(near(now,x,z,3.2),`the track's side kerbs still run up to its end at ${x},${z}`);} // the kerb to the carriageway and the kerb to the pavement
 // parking bays in stone carriageways are level with their lane (GeoDanmark's aerial photograph, 26 Dec 2026): Meldahlsgade's echelon parking down the middle,
 // a parking row at Nordre Toldbod, a box on Bodenhoffs Plads, the parking on Kigkurren; a pavement's sett band beside an asphalt street keeps its kerb
 for(const [x,z,what] of [[-903.9,603,'Meldahlsgade'],[1435.2,-963.5,'Nordre Toldbod'],[1428,376.9,'Bodenhoffs Plads'],[39.2,1946,'Kigkurren']]){assert.ok(near(before,x,z,.5),`there was kerb at ${what}`);assert.ok(!near(now,x,z,.45),`none between the lane and the bay at ${what}`);}
 for(const [x,z] of [[540.9,-569.8],[21.9,-2105.8],[1236.3,1606.6]])assert.ok(near(now,x,z,.6),`the sett band at ${x},${z} is pavement: its kerb to the asphalt stays`);
 // tabs: kerbed boxes a metre or two across out in the asphalt are not laid (the survey robot met the one at (286.5,1101.2) on 26 Dec: setts in it, asphalt round it)
 assert.ok(r.tabs.length>40&&r.tabs.length<90,`${r.tabs.length} tabs`);assert.ok(file.chords.length>8&&file.chords.length<=r.tabs.length&&file.chords.every(c=>c.length===4&&c.every(Number.isInteger)&&Math.hypot(c[2]-c[0],c[3]-c[1])<=LEVEL.tab.chord*100+2));assert.ok(r.tabs.every(t=>t.chord<=LEVEL.tab.chord+1e-9&&t.deep<=LEVEL.tab.deep+1e-9&&'RST'.includes(t.ground[0])&&'RST'.includes(t.ground[1])));
 assert.ok(s.by.tab>150&&s.by.tab<600,`${s.by.tab.toFixed(0)} m of kerb round tabs not laid`);
 for(const c of file.chords)assert.ok(near(now,c[0]/100,c[1]/100,.02)&&near(now,(c[0]+c[2])/200,(c[1]+c[3])/200,.02),'a chord is laid');
 const tab=r.tabs.find(t=>Math.hypot(t.at[0]-286.5,t.at[1]-1101.2)<1.5);assert.ok(tab,'the tab on Islands Brygge');assert.equal(tab.ground,'SRS');
 const tip=[tab.at[0]+tab.out[0]*tab.deep/2,tab.at[1]+tab.out[1]*tab.deep/2];assert.ok(near(before,tip[0],tip[1],.4),'there was kerb round its tip');assert.ok(!near(now,tip[0],tip[1],.9),'none now');assert.ok(near(before,tab.at[0],tab.at[1],1)&&!near(now,tab.at[0],tab.at[1],2),'the row it stood out of lay between asphalt and setts that cars drive on: not laid either, since 26 Dec');
 const m=l=>l.reduce((q,row)=>{for(let i=0;i+1<row.length;i++)q+=Math.hypot(row[i+1][0]-row[i][0],row[i+1][1]-row[i][1]);return q;},0);
 assert.ok(m(before)-m(now)>16000&&m(before)-m(now)<24000);
 // run on the rows as laid, next to nothing more goes (a piece's new end may shed a sample)
 const again=levelRows(applyKerbLevel(packed,file).map(unpackRow),at,LEVEL,things,settLane).stats;assert.ok(again.goneKm<.4,`${(again.goneKm*1000).toFixed(0)} m more on a second run`);
});

test('the game fetches and lays it; the kerb pads read the rows before the cut',()=>{
 const main=fs.readFileSync('src/main.js','utf8');
 assert.match(main,/kerbs:laidKerbs\(data\.kerbs,\{joins:kerbJoinData&&await kerbJoinData,level:kerbLevelData&&await kerbLevelData,noKerb:data\.stations\?\.noKerb,survey:streetSurveyData&&await streetSurveyData,edges:kerbEdgeData&&await kerbEdgeData\}\)\|\|null/); // edges: the rows read off the ground are laid in place of these when their file is there (scripts/kerb-edges.mjs)
 assert.match(main,/kerbLevelData=city\.id==='copenhagen'\?json\(dataUrl\('kerb-level\.json'\)\)\.catch\(\(\)=>null\):null;/);assert.match(main,/'street-survey\.json','kerb-level\.json','kerb-edges\.json','house-colours\.json','fences\.json','model-sunk\.json','house-slots\.json'\]\)\];/);
 const pads=fs.readFileSync('scripts/kerb-pads.mjs','utf8');assert.match(pads,/chainRows\(laidKerbs\([^;]*\{joins:file\('kerb-joins\.json'\),survey:file\('street-survey\.json'\)\}\)/);assert.ok(!/level:file\(/.test(pads),'the level file says which stones lie on the ground as drawn: it does not redraw the ground');
});
