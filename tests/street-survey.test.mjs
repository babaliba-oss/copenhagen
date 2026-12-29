import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import zlib from 'node:zlib';
import {STREETS,TRACK,ROAD,SLABS,SNAP,PAVING,toXZ,trackQuads,roadQuads,pavedRings,squareRings,plazaRings,onTrack,paintStreet,streetFile} from '../scripts/street-survey.mjs';
import {groundReader,TILE} from '../scripts/ground-paint.mjs';
import {PLAZA,PAVED} from '../scripts/station-structures.mjs';
import {unpackRow,packRow,dropKerbPoints,applyKerbJoins,applyStreetSurvey} from '../src/kerb-join.js';
import {expandCity} from '../src/city-pack.js';

const root='public/cities/copenhagen',gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
const st=STREETS[0],file=JSON.parse(fs.readFileSync(`${root}/street-survey.json`,'utf8'));
const cache=new Map(),load=k=>{if(!cache.has(k)){const f=`${root}/surfaces/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);};
const cross=(a,b,c,d)=>{const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0;};

test('a surveyed street: its track is cut across in rising order, its bicycles lie on it, the classes of ground are the game\'s own',()=>{
 assert.deepEqual(TRACK,PLAZA.track,'a cycle track is one height and colour everywhere');assert.deepEqual(SLABS,PAVED);assert.ok(ROAD[0]>TRACK[0]&&ROAD[0]>SLABS[1],'carriageway is drawn over what lies under it');
 for(const s of STREETS){
  assert.ok(Math.abs(Math.hypot(...s.along)-1)<.01,'the street\'s direction is a unit');
  const q=trackQuads(s);assert.equal(q.length,s.track?s.track.length-1:0);assert.ok(s.track||s.road||s.paved||s.square||s.plaza,'a street has a track, a road edge or a piece of paving to set right (a square: its own stone)');
  for(let i=0;i+1<q.length;i++){assert.deepEqual(q[i][1],q[i+1][0],'pieces share their ends: no gap, no overlap');assert.deepEqual(q[i][2],q[i+1][3]);}
  for(const [at,a,b] of s.track||[])assert.ok(b-a>=1.9&&b-a<=5,`the track is ${(b-a).toFixed(2)} m wide at s ${at}`);
  for(const [at,t] of s.marks||[]){const [x,z,yaw]=onTrack(s,at,t),ride=[-Math.sin(yaw),-Math.cos(yaw)],l=Math.hypot(...s.along);assert.ok((ride[0]*s.along[0]+ride[1]*s.along[1])/l>.95,'read by those riding along the street, on its right side');assert.deepEqual([x,z],toXZ(s,at,t));}
  if(s.marks)assert.throws(()=>onTrack(s,s.marks[0][0],s.marks[0][1]+4),/no track under/);
  assert.ok(roadQuads(s).length===(s.road?s.road.edge.length-1:0));}
 assert.throws(()=>trackQuads({name:'x',at:[0,0],along:[1,0],track:[[0,0,2],[0,0,2]]}),/out of order/);
});

test('the square\'s corner at Nørregade\'s mouth: carriageway west of the kerb line on the photograph, one kerb round the corner, the signal post on the paving',()=>{
 const c=STREETS.find(s=>/Nørregade/.test(s.name)),at=groundReader(load).at,kind=(s,t)=>{const g=at(...toXZ(c,s,t));return g?g[0]:null;};assert.ok(c&&!c.track&&c.road.raised);
 // "street looks bad there" (Daniel, 26 Dec 2026): the tongue of paving out into the junction is carriageway, the square east of the line is paving
 for(const [s,t] of [[0,-1],[2,-2],[5,-1],[5,-4],[8,-3],[10,-1.5],[11,-.6]])assert.equal(kind(s,t),'road',`s ${s}, t ${t}`);
 for(const [s,t] of [[2.2,.6],[3,.6],[6,.6],[9,.6],[11,.8],[6,4]])assert.equal(kind(s,t),'paving',`s ${s}, t ${t}`); // south of s 1.5 the square's edge is Nørregade's own kerb, which leaves the line to the south-east
 assert.equal(at(-332,-314.6)?.[0],'road','the tongue\'s tip');assert.equal(at(-329.5,-309.5)?.[0],'road','its point along Nørregade');
 const rows=JSON.parse(fs.readFileSync(`${root}/kerb-edges.json`,'utf8')).rows.map(unpackRow);
 const near=(r,x,z,d)=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],l2=(b[0]-a[0])**2+(b[1]-a[1])**2||1,k=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l2));if(Math.hypot(a[0]+(b[0]-a[0])*k-x,a[1]+(b[1]-a[1])*k-z)<d)return true;}return false;};
 const one=rows.filter(r=>near(r,...toXZ(c,5,0),.3));assert.equal(one.length,1);assert.ok(near(one[0],-322.3,-303.9,.5)&&near(one[0],-321.4,-326.8,.5),'the same row comes up Nørregade\'s kerb, turns the corner and runs on along the square\'s north-west side');
 assert.ok(!rows.some(r=>near(r,-331,-311.5,1.5)||near(r,-332.5,-314.5,1)),'no kerb left where the tongue was');
 const posts=JSON.parse(fs.readFileSync(`${root}/signal-posts.json`,'utf8')).posts.filter(p=>Math.hypot(p[0]+329,p[1]+314)<12);assert.ok(posts.length>=1);for(const p of posts)assert.equal(at(p[0],p[1])?.[0],'paving',`the post at ${p[0]},${p[1]} stands on paving`);
 const lines=JSON.parse(fs.readFileSync(`${root}/stations.json`,'utf8')).lines;for(const l of lines){const len=Math.hypot(l[2]-l[0],l[3]-l[1]);for(let d=.3;d<=len-.3;d+=.25){const x=l[0]+(l[2]-l[0])*d/len,z=l[1]+(l[3]-l[1])*d/len;if(Math.hypot(x+330,z+314)<6)assert.notEqual(at(x,z)?.[0],'road',`no pale line of the square on the junction's asphalt (${x.toFixed(1)},${z.toFixed(1)}; a line's end may stand a hand's breadth over the kerb)`);}}
});

test('Nørre Voldgade under the station roof: the cycle track runs through, a kerb along each side of it and none across it',()=>{
 // "random curbs again, the bike path is closed by curbs" (Daniel, 26 Dec 2026): a metre of track for 20 m, none for 8 m, the two kerbs closed over it
 const c=STREETS.find(s=>/under the station roof/.test(s.name)),at=groundReader(load).at,kind=(s,t)=>{const g=at(...toXZ(c,s,t));return g?g[0]:null;};assert.ok(c&&c.road.track);
 const edges=s=>{const T=c.track;for(let i=0;i+1<T.length;i++)if(s>=T[i][0]&&s<=T[i+1][0]){const k=(s-T[i][0])/(T[i+1][0]-T[i][0]);return [T[i][1]+(T[i+1][1]-T[i][1])*k,T[i][2]+(T[i+1][2]-T[i][2])*k];}throw new Error('s '+s);};
 let seams=0,read=0;const is=(s,t,want,what)=>{const k=kind(s,t);read++;if(k===null){seams++;return;}assert.equal(k,want,what);}; // a point exactly on the seam between two polygons reads as nothing (so it did before)
 for(let s=-23;s<=12;s+=1){const [lo,hi]=edges(s);assert.ok(hi-lo>=2&&hi-lo<=3.5,`the track is ${(hi-lo).toFixed(1)} m wide at s ${s}`);
  for(let t=lo+.15;t<hi-.1;t+=.25)is(s,t,'track',`s ${s}, t ${t.toFixed(2)}`);
  for(const t of [lo-.4,lo-1.2])is(s,t,'road',`the carriageway beside it at s ${s}, t ${t.toFixed(2)}`);is(s,hi+.4,'paving',`the square beside it at s ${s}`);}
 assert.ok(seams<read/40,`${seams} of ${read} points on a seam`);
 const rows=JSON.parse(fs.readFileSync(`${root}/kerb-edges.json`,'utf8')).rows.map(unpackRow);
 const near=(r,x,z,d)=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],l2=(b[0]-a[0])**2+(b[1]-a[1])**2||1,k=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l2));if(Math.hypot(a[0]+(b[0]-a[0])*k-x,a[1]+(b[1]-a[1])*k-z)<d)return true;}return false;};
 for(let s=-22;s<=11;s+=1.5){const [lo,hi]=edges(s);assert.ok(rows.some(r=>near(r,...toXZ(c,s,lo),.3)),`a kerb on the street side at s ${s}`);assert.ok(rows.some(r=>near(r,...toXZ(c,s,hi),.45)),`and on the square's side`);
  for(let t=lo+.7;t<=hi-.7;t+=.35)assert.ok(!rows.some(r=>near(r,...toXZ(c,s,t),.25)),`no kerb in the track at s ${s}, t ${t.toFixed(2)}`);}
 // the two bars of stones in the asphalt before it (the old paving's corner, a metre out from the kerb's true line) are gone
 for(const [x,z] of [[-209.66,-444.36],[-208.64,-444.95],[-210.6,-443.4]])assert.ok(!rows.some(r=>near(r,x,z,.35)),`no kerb at ${x},${z}`);
 // the street side is one row from the turn to well past the roof, with no piece under a metre turned off it
 const street=rows.filter(r=>near(r,...toXZ(c,5,edges(5)[0]),.3));assert.equal(street.length,1);assert.ok(near(street[0],...toXZ(c,11,edges(11)[0]),.3)&&near(street[0],-200.1,-451.4,.5),'the same row runs on north-east');
 assert.equal(paintStreet(c,load,()=>{throw new Error('painted twice');},['-1_-2']).track,0,'a second run paints nothing');
});

test('the corner before the Botanical Garden\'s gate: no tongue of paving out into the junction, one kerb round the corner',()=>{
 const c=STREETS.find(s=>/Botanical Garden/.test(s.name)),at=groundReader(load).at;assert.ok(c&&!c.track);
 for(const [x,z] of [[-159.3,-520.5],[-158.9,-519.9],[-159.6,-521.6],[-159.3,-522.2]])assert.equal(at(x,z)?.[0],'road',`the tongue at ${x},${z} is carriageway`);
 for(const [x,z] of [[-159.3,-524.2],[-162,-523.6],[-156.5,-525]])assert.equal(at(x,z)?.[0],'paving',`the pavement at ${x},${z}`);
 const rows=JSON.parse(fs.readFileSync(`${root}/kerb-edges.json`,'utf8')).rows.map(unpackRow);
 const near=(r,x,z,d)=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],l2=(b[0]-a[0])**2+(b[1]-a[1])**2||1,k=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l2));if(Math.hypot(a[0]+(b[0]-a[0])*k-x,a[1]+(b[1]-a[1])*k-z)<d)return true;}return false;};
 const one=rows.filter(r=>near(r,-159.4,-522.9,.5));assert.equal(one.length,1);assert.ok(near(one[0],-168,-524.4,.5)&&near(one[0],-153,-527.5,.6),'the same row comes along Gothersgade, turns the corner and runs up Øster Voldgade');
 assert.ok(!rows.some(r=>near(r,-159.2,-520.3,.8)),'no kerb where the tongue was');
 const posts=JSON.parse(fs.readFileSync(`${root}/signal-posts.json`,'utf8')).posts.filter(p=>Math.hypot(p[0]+159,p[1]+522)<8);for(const p of posts)assert.equal(at(p[0],p[1])?.[0],'paving',`the signal post at ${p[0]},${p[1]} stands on the pavement`);
});

test('the island\'s nose by Ørstedsparken: a straight end between its two kerbs, with a kerb of its own',()=>{
 // the robot's helper on ship188: a torn, stepped edge 6 m across, the kerbs hooked and stopping, 3 m with no kerb
 const c=STREETS.find(s=>/island\'s nose/.test(s.name)),at=groundReader(load).at,kind=(s,t)=>{const g=at(...toXZ(c,s,t));return g?g[0]:null;};assert.ok(c&&!c.track&&c.kerbs.length===1);
 for(const s of [.6,1.5,3,4.5,5.2]){for(const t of [-.4,-1.2,-2.5])assert.notEqual(kind(s,t),'paving',`before the nose at s ${s}, t ${t}: carriageway (or the seam)`);assert.equal(kind(s,.5),'paving',`the island behind the line at s ${s}`);}
 const laid=file.kerbs.map(unpackRow),nose=laid.find(r=>Math.hypot(r[0][0]+450.6,r[0][1]+172.6)<.4);assert.ok(nose,'the nose has its row in street-survey.json');assert.ok(Math.abs(Math.hypot(nose.at(-1)[0]-nose[0][0],nose.at(-1)[1]-nose[0][1])-5.77)<.2);
 const rows=JSON.parse(fs.readFileSync(`${root}/kerb-edges.json`,'utf8')).rows.map(unpackRow);
 const near=(r,x,z,d)=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],l2=(b[0]-a[0])**2+(b[1]-a[1])**2||1,k=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l2));if(Math.hypot(a[0]+(b[0]-a[0])*k-x,a[1]+(b[1]-a[1])*k-z)<d)return true;}return false;};
 assert.ok(rows.some(r=>near(r,nose[0][0],nose[0][1],.5)),'the track\'s kerb passes the nose\'s west corner');assert.ok(rows.some(r=>near(r,nose.at(-1)[0],nose.at(-1)[1],.5)),'the carriageway\'s kerb begins at its east corner');
 assert.equal(paintStreet(c,load,()=>{throw new Error('painted twice');},['-2_-1']).road,0,'a second run paints nothing');
});

// "kerb is not continuous in norreport" (Daniel, 26 Dec 2026): the island with the metro's stairs had no kerb down its sides past
// the stairs (gtc-out/r57/before/v5). The ground had it 3 m wide; the city's own zebra paint begins 2 m further out.
test('the metro\'s island past the stairs: as wide as the structures on it, a kerb down both sides, none inside the hall',()=>{
 const c=STREETS.find(s=>/metro\'s island/.test(s.name)),at=groundReader(load).at,kind=(s,t)=>{const g=at(...toXZ(c,s,t));return g?g[0]:null;};assert.ok(c&&c.paved.length===1&&c.kerbs.length===1&&!c.track&&!c.road);
 for(const s of [32,35,38,41,44,47]){for(const t of [-.9,-1.8,-2.6])assert.equal(kind(s,t),'paving',`the island at s ${s}, t ${t}`);assert.equal(kind(s,-3.0),'road',`the roadway (and the zebra's first stripe) at s ${s}, t -3`);}
 assert.equal(kind(29,-2.5),'road','beside the stairs the wall stands at the roadway: nothing set out there');
 const laid=file.kerbs.map(unpackRow),[x0,z0]=toXZ(c,31,-2.05),ne=laid.find(r=>Math.hypot(r[0][0]-x0,r[0][1]-z0)<.1);assert.ok(ne,'the north-east kerb is in street-survey.json');assert.equal(ne.length,5);
 const rows=JSON.parse(fs.readFileSync(`${root}/kerb-edges.json`,'utf8')).rows.map(unpackRow);
 const near=(r,x,z,d)=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],l2=(b[0]-a[0])**2+(b[1]-a[1])**2||1,k=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l2));if(Math.hypot(a[0]+(b[0]-a[0])*k-x,a[1]+(b[1]-a[1])*k-z)<d)return true;}return false;},kerbAt=(s,t,d)=>{const [x,z]=toXZ(c,s,t);return rows.some(r=>near(r,x,z,d));};
 for(const s of [33,36,39,42])assert.ok(kerbAt(s,2.5,.45),`the south-west side has its kerb at s ${s} (read off the ground: the station's 23 no-kerb points broke it into four lone pieces)`);
 assert.ok(rows.some(r=>near(r,ne.at(-1)[0],ne.at(-1)[1],.6)),'the nose\'s own kerb takes over where the surveyed row ends');
 for(const s of [-15,-5,5,15,24,28])for(const t of [-.8,2.2])assert.ok(!kerbAt(s,t,.35),`no kerb inside the hall or the stair well at s ${s}, t ${t}`);
 const st=JSON.parse(fs.readFileSync(`${root}/stations.json`,'utf8'));assert.ok(st.noKerb.every(q=>{const dx=q[0]-c.at[0],dz=q[1]-c.at[1],t=-dx*.57+dz*.823,s2=dx*.823+dz*.57;return !(s2>-27&&s2<49&&Math.abs(t)<2.9);}),'the station lists no kerb points along the metro any more');
 assert.equal(paintStreet(c,load,()=>{throw new Error('painted twice');},['-1_-2','-2_-2']).paved,0,'a second run paints nothing');
});

// Seen in the check pictures of Torvehallerne's corner, 26 Dec 2026: a wedge of setts in the pavement and a bar of stones across the pavement.
test('Linnésgade\'s pavement corner at Frederiksborggade: the triangle of setts over the pavement is paving, the kerb runs straight past it',()=>{
 const c=STREETS.find(s=>/Linnésgade/.test(s.name)),at=groundReader(load).at,kind=(s,t)=>{const g=at(...toXZ(c,s,t));return g?g[0]:null;};assert.ok(c&&c.stone&&c.paved.length===1);
 for(const [s,t] of [[1,.5],[2,1],[2.6,2.2],[3,.4]])assert.equal(kind(s,t),'paving',`the pavement at s ${s}, t ${t}`);for(const [s,t] of [[.5,-.6],[2,-.6],[3.2,-.6]])assert.equal(kind(s,t),'stone',`the street's setts at s ${s}, t ${t}`);
 const rows=JSON.parse(fs.readFileSync(`${root}/kerb-edges.json`,'utf8')).rows.map(unpackRow);
 const near=(r,x,z,d)=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],l2=(b[0]-a[0])**2+(b[1]-a[1])**2||1,k=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l2));if(Math.hypot(a[0]+(b[0]-a[0])*k-x,a[1]+(b[1]-a[1])*k-z)<d)return true;}return false;},kerbAt=(s,t,d)=>{const [x,z]=toXZ(c,s,t);return rows.find(r=>near(r,x,z,d));};
 const one=kerbAt(1.7,0,.3);assert.ok(one,'a kerb along the straight edge');assert.equal(rows.find(r=>near(r,-397.55,-352.9,.4)),one,'the same row as before the corner, up Linnésgade');assert.equal(rows.find(r=>near(r,-393.05,-360.65,.4)),one,'and as beyond it, to Frederiksborggade\'s kerb');
 assert.ok(!kerbAt(2,1.9,.7),'no bar of stones across the pavement');
 assert.equal(paintStreet(c,load,()=>{throw new Error('painted twice');},['-2_-2']).paved,0,'a second run paints nothing');
 // only asphalt and, where asked, setts are turned: a ring over a lawn or a track turns nothing
 const tile=k=>k==='0_0'?new Float32Array([0,.03,0,.4,.6,.3, 10,.03,0,.4,.6,.3, 10,.03,10,.4,.6,.3, 0,.07,20,.402,.397,.342, 10,.07,20,.402,.397,.342, 10,.07,30,.402,.397,.342]):null;
 let set=0;const made={name:'made',at:[0,0],along:[1,0],paved:[[[0,0],[10,0],[10,30],[0,30]]]};assert.equal(paintStreet(made,tile,()=>{set++;},['0_0']).paved,0,'a lawn and setts: nothing without `stone`');assert.equal(set,0);
 assert.ok(paintStreet({...made,stone:true},tile,()=>{set++;},['0_0']).paved>40,'with it the setts are paving');assert.equal(set,1);
});

test('Nørre Voldgade by the bus layover: the cycle track runs in front of the bays, the island is no wider than on the photograph',()=>{
 const at=groundReader(load).at,kind=(s,t)=>{const g=at(...toXZ(st,s,t));return g?g[0]:null;};
 // the track, from behind the pavement to the kerbed piece before the crossing ("on the left there's a bike lane")
 for(const [s,t] of [[-14.5,3.4],[-13.5,3],[-13,1.2],[-10,.5],[-4,-.5],[3,-.9],[10,-1],[16,-.95],[25,-.6],[31,-.5],[38,.3],[42,.4],[50,.5]])assert.equal(kind(s,t),'track',`s ${s}, t ${t}`);
 for(const [s,t] of st.marks)assert.equal(kind(s,t),'track','a bicycle is painted on the track');
 const g=at(...toXZ(st,10,-1));assert.ok(Math.abs(g[1]-TRACK[0])<1e-4&&Math.abs(g[2]-TRACK[1])<.002&&Math.abs(g[4]-TRACK[3])<.002);
 // beside it the bus lane and the bays' apron stay carriageway, an island's tip stays an island
 for(const [s,t] of [[10,-4],[25,-4],[-4,-4],[10,3.5],[-10,-3]])assert.equal(kind(s,t),'road',`s ${s}, t ${t}`);
 {const g2=at(...toXZ(st,0,2.5));assert.ok(g2&&g2[0]===null&&g2[1]>.0705&&g2[1]<.0712,'the finger island between two bays');}
 // the island between roadway and bus lane: 2.2 m, the turn lane with its arrows beside it ("the pedestrian way is too wide")
 for(const [s,t] of [[-40,-8.5],[-35,-8.2],[-30,-8],[-25,-7.6],[-18,-7.2],[-14,-7.4],[-11,-7.9]])assert.equal(kind(s,t),'road',`the turn lane at s ${s}, t ${t}`);
 for(const [s,t] of [[-40,-6.2],[-30,-5.6],[-18,-5.2],[-10,-6.5],[10,-7.5]])assert.equal(kind(s,t),'paving',`the island at s ${s}, t ${t}`);
 for(const s of [-38,-30,-22]){let w=0;for(let t=-11;t<=-3;t+=.05)if(kind(s,t)==='paving')w+=.05;assert.ok(w>1.8&&w<2.7,`the island is ${w.toFixed(2)} m wide at s ${s}`);}
 // the pavements keep their paving: only carriageway turned to track outside the mouth
 assert.equal(kind(-20,1),'paving');assert.equal(kind(-13.6,.8),'paving','the pavement\'s end beside the track\'s mouth');
 // a second run paints nothing
 const keys=new Set();for(const [x,z] of [...trackQuads(st),...roadQuads(st)].flat())for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)keys.add((Math.floor(x/TILE)+dx)+'_'+(Math.floor(z/TILE)+dz));
 const again=paintStreet(st,load,()=>assert.fail('a tile was painted again'),[...keys]);assert.ok(again.track<.01&&again.road<.01);
});

test('its kerbs: no row through the turn lane or across the track, the island has its true side and its nose, and the file is the survey',()=>{
 const data=expandCity(JSON.parse(gz(`${root}/city.pack`))),rows=data.kerbs.map(unpackRow),fresh=streetFile(STREETS,rows);
 assert.deepEqual(file,fresh,'street-survey.json is what scripts/street-survey.mjs --write makes');
 const own=new Set(rows.flatMap(r=>r.map(p=>Math.round(p[0]*100)+','+Math.round(p[1]*100))));
 assert.equal(file.noKerb.length,STREETS.reduce((n,x)=>n+(x.noKerb||[]).length,0) /* this street's eight, and Højbro Plads' 37 (round 63) */);assert.ok(st.noKerb.length===8);for(const p of file.noKerb)assert.ok(own.has(Math.round(p[0]*100)+','+Math.round(p[1]*100)),'a dropped point is a row\'s own, to the centimetre');
 const stations=JSON.parse(fs.readFileSync(`${root}/stations.json`,'utf8')),joins=JSON.parse(fs.readFileSync(`${root}/kerb-joins.json`,'utf8'));
 const before=dropKerbPoints(applyKerbJoins(data.kerbs,joins),stations.noKerb),laid=applyStreetSurvey(before,file).map(unpackRow);
 assert.equal(applyStreetSurvey(before,null),before);assert.equal(applyStreetSurvey(null,file),null);
 // the island's new row runs from one end of the register's row round the island to its other end: one run
 const island=unpackRow(file.kerbs[0]),k=p=>Math.round(p[0]*100)+','+Math.round(p[1]*100);assert.ok(own.has(k(island[0]))&&own.has(k(island.at(-1))),'both ends on the register\'s row');
 const [nx,nz]=toXZ(st,-42.5,-6.3);assert.ok(island.some(p=>Math.hypot(p[0]-nx,p[1]-nz)<.05),'round the nose');
 // nothing is laid along the old line through the turn lane
 const lane=[[-38,-9.3],[-30,-8.8],[-22,-8.3],[-16,-7.9]].map(([s,t])=>toXZ(st,s,t));
 for(const row of laid)for(const p of row)for(const q of lane)assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])>.6);
 for(const row of laid)for(let i=0;i+1<row.length;i++)for(const [s,t] of [[-30,-8.8],[-20,-8.2]]){const a=toXZ(st,s,t-.5),b=toXZ(st,s,t+.5);assert.ok(!cross(row[i],row[i+1],a,b),'no kerb across the turn lane');}
 // and no row crosses the track's middle, from its mouth to the crossing
 const mid=[...st.track.map(([s,a,b])=>toXZ(st,s,(a+b)/2)),toXZ(st,64.4,1.5)];let crossedBefore=0;
 for(const row of laid)for(let i=0;i+1<row.length;i++)for(let j=0;j+1<mid.length;j++)assert.ok(!cross(row[i],row[i+1],mid[j],mid[j+1]),`a kerb across the track near ${row[i].map(v=>v.toFixed(1))}`);
 for(const row of before.map(unpackRow))for(let i=0;i+1<row.length;i++)for(let j=0;j+1<mid.length;j++)if(cross(row[i],row[i+1],mid[j],mid[j+1]))crossedBefore++;
 assert.ok(crossedBefore>=2,'the register had kerb across its mouth and its end');
 // the pavement's end and the layover's corner keep their kerb beside the mouth
 for(const [s,t] of [[-13.38,1.55],[-13.6,4.9]]){const [x,z]=toXZ(st,s,t);assert.ok(laid.some(r=>r.some(p=>Math.hypot(p[0]-x,p[1]-z)<.02)));}
 assert.ok(SNAP<.5);
});

test('the game lays the survey over the city: kerbs after the stations\' own, bicycles with the others, the file fetched, the photograph credited',()=>{
 const main=fs.readFileSync('src/main.js','utf8');
 assert.match(main,/laidKerbs\(data\.kerbs,\{[^}]*survey:streetSurveyData&&await streetSurveyData[,}]/);
 assert.match(main,/createCycleMarks\(\[\.\.\.cm\.marks,\.\.\.surveyed\]\.filter/);assert.match(main,/'shops\.json','street-survey\.json','kerb-level\.json','kerb-edges\.json','house-colours\.json','fences\.json','model-sunk\.json','house-slots\.json'\]\)\];/,'new files go at the end of the list');
 assert.match(main,/streetSurveyData=city\.id==='copenhagen'\?json\(dataUrl\('street-survey\.json'\)\)\.catch\(\(\)=>null\):null;/,'only today\'s Copenhagen has one');
 assert.equal(file.marks.length,6);for(const m of file.marks)assert.equal(m.length,3);
 const index=fs.readFileSync('public/cities/index.json','utf8');assert.match(index,/the cycle track before the bays and the island beside it \(where they lie, read off the photograph\): contains data from Klimadatastyrelsen, GeoDanmark Ortofoto/);
 assert.match(file.source,/GeoDanmark Ortofoto/);
});

test('the riders along the bus lane take the track (mobility.json bikeLine, scripts/bike-lines.py run after the repaint)',()=>{
 const mob=JSON.parse(fs.readFileSync(`${root}/mobility.json`,'utf8')),at=groundReader(load).at,l=Math.hypot(...st.along),ux=st.along[0]/l,uz=st.along[1]/l;
 const frame=p=>[(p[0]-st.at[0])*ux+(p[1]-st.at[1])*uz,-(p[0]-st.at[0])*uz+(p[1]-st.at[1])*ux];let n=0;
 mob.roads.edges.forEach((e,i)=>{const p=e.points||[mob.roads.nodes[e.from],mob.roads.nodes[e.to]],a=frame(p[0]),b=frame(p.at(-1));
  if(!(a[0]>=-8&&b[0]<=43&&b[0]>a[0]&&Math.abs(a[1]+4)<2.5&&Math.abs(b[1]+4)<2.5))return; // the bus lane's pieces before the bays, toward the station
  const line=mob.bikeLine[i];assert.ok(line!=null,`piece ${i} is ridden on the track, not along a kerb`);assert.equal(mob.bikeKerb[i],null);
  const v=Array.isArray(line)?line:[line],d=Math.hypot(p.at(-1)[0]-p[0][0],p.at(-1)[1]-p[0][1]),dx=(p.at(-1)[0]-p[0][0])/d,dz=(p.at(-1)[1]-p[0][1])/d;
  for(const k of [0,1]){const off=v[k?v.length-1:0]/10,q=p[k?p.length-1:0],g=at(q[0]-dz*off,q[1]+dx*off);assert.equal(g&&g[0],'track',`piece ${i}, ${off} m right of its ${k?'end':'start'}`);}n++;});
 assert.ok(n>=6,`${n} pieces`);
});

test('the low concrete box beside the south-west roof lies along the street behind the kerb, with no rack of bicycles in its walls',async()=>{
 const {inStationBox}=await import('../src/station.js'),stations=JSON.parse(fs.readFileSync(`${root}/stations.json`,'utf8')),box=stations.boxes.find(b=>b.h>1),l=Math.hypot(...st.along);
 assert.ok(Math.abs(Math.cos(box.yaw)*st.along[0]/l+Math.sin(box.yaw)*st.along[1]/l)>.999,'along Nørre Voldgade (it stood turned 9 degrees from it)');
 const data=expandCity(JSON.parse(gz(`${root}/city.pack`))),rows=applyStreetSurvey(dropKerbPoints(data.kerbs,stations.noKerb),file).map(unpackRow);let near=9;
 for(const row of rows)for(let i=0;i+1<row.length;i++)for(let k=0;k<=8;k++){const x=row[i][0]+(row[i+1][0]-row[i][0])*k/8,z=row[i][1]+(row[i+1][1]-row[i][1])*k/8;if(Math.hypot(x-box.at[0],z-box.at[1])>9)continue;assert.ok(!inStationBox([box],x,z,.05),'no kerb under the box');for(let g=.1;g<3;g+=.1)if(inStationBox([box],x,z,g)){near=Math.min(near,g);break;}}
 assert.ok(near>=.1&&near<1.6,`the kerb passes ${near.toFixed(1)} m from it at the nearest (round its corner)`);
 const racks=JSON.parse(fs.readFileSync(`${root}/furniture.json`,'utf8')).items.filter(it=>it.k==='bike-rack'&&inStationBox(stations.boxes,it.x,it.z,.95));assert.equal(racks.length,2,'the register\'s two racks in and against it');
 assert.ok(inStationBox([{at:[0,0],yaw:Math.PI/2,half:[5,1]}],.5,4.5)&&!inStationBox([{at:[0,0],yaw:Math.PI/2,half:[5,1]}],1.5,0)&&inStationBox([{at:[0,0],yaw:Math.PI/2,half:[5,1]}],1.5,0,.6)&&!inStationBox(null,0,0));
 assert.match(fs.readFileSync('src/main.js','utf8'),/it\.k==='bike-rack'&&\(beds\.some\(b=>pointInPolygon\(it\.x,it\.z,b\)\)\|\|inStationBox\(data\.stations\.boxes,it\.x,it\.z,\.95\)\)/);
});

// One of six bare paving edges looked at from above, 26 Dec 2026: a notch of asphalt cut into the pavement where its edge jogs, kerbed on one side only.
test('Refshalevej at number 14: the notch of asphalt in the pavement is paving, one kerb goes round the step',()=>{
 const c=STREETS.find(s=>/Refshalevej/.test(s.name)),at=groundReader(load).at,kind=(s,t)=>{const g=at(...toXZ(c,s,t));return g?g[0]:null;};assert.ok(c&&!c.stone&&c.paved.length===1);
 for(const [s,t] of [[0,-.5],[1,0],[1.5,.8],[1.7,-1],[-1,-1.1]])assert.equal(kind(s,t),'paving',`the notch at s ${s}, t ${t}`);
 for(const [s,t] of [[0,-2.2],[1.5,-2.5],[-4,0],[-3,-1]])assert.equal(kind(s,t),'road',`the carriageway at s ${s}, t ${t}`);
 const rows=JSON.parse(fs.readFileSync(`${root}/kerb-edges.json`,'utf8')).rows.map(unpackRow);
 const near=(r,x,z,d)=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],l2=(b[0]-a[0])**2+(b[1]-a[1])**2||1,k=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l2));if(Math.hypot(a[0]+(b[0]-a[0])*k-x,a[1]+(b[1]-a[1])*k-z)<d)return true;}return false;};
 const one=rows.find(r=>near(r,2005,341.6,.35));assert.ok(one,'a kerb along the step');assert.equal(rows.find(r=>near(r,2006.9,340,.35)),one,'the same row as up the road');assert.equal(rows.find(r=>near(r,2002.3,344.2,.35)),one,'and as down it');
 for(const [x,z] of [[2006.7,343.5],[2005.5,343.2]])assert.ok(!rows.find(r=>near(r,x,z,.35)),`no kerb left in the notch at ${x},${z}`);
 assert.equal(paintStreet(c,load,()=>{throw new Error('painted twice');},['6_0','6_1']).paved,0,'a second run paints nothing');
});

// The robot helper's pictures of 26 and 27 Dec 2026: a kerb 4.6 m out into the junction at Stormbroen along a pad of cycle track lying
// beyond the pavement's tip, and a kerb round a sliver of carriageway between two cycle tracks on Vesterbrogade.
test('Stormbroen\'s junction: the cycle track\'s end pad beyond the pavement is carriageway, no kerb runs out along it',()=>{
 const c=STREETS.find(s=>/^Stormbroen/.test(s.name)),at=groundReader(load).at,kind=(x,z)=>{const g=at(x,z);return g?g[0]:null;};assert.ok(c&&c.road.track&&c.road.edge.length===3);
 for(const [x,z] of [[-28.5,498],[-27,500.3],[-29.5,502],[-30,499.5],[-31,498.5]])assert.equal(kind(x,z),'road',`the pad at ${x},${z}`);
 assert.equal(kind(-33,497),'paving');assert.equal(kind(-33,501.2),'paving','the pavement is untouched');assert.equal(kind(-34.5,503),'track','the track along the pavement stays');
 const rows=JSON.parse(fs.readFileSync(`${root}/kerb-edges.json`,'utf8')).rows.map(unpackRow);
 const near=(r,x,z,d)=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],l2=(b[0]-a[0])**2+(b[1]-a[1])**2||1,k=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l2));if(Math.hypot(a[0]+(b[0]-a[0])*k-x,a[1]+(b[1]-a[1])*k-z)<d)return true;}return false;};
 for(const [x,z] of [[-30.4,498.1],[-29.5,497.5]])assert.ok(!rows.find(r=>near(r,x,z,.35)),`no kerb out in the junction at ${x},${z}`);assert.ok(rows.find(r=>near(r,-32.2,499.3,.35)),'the pavement\'s corner keeps its kerb');
 assert.deepEqual(paintStreet(c,load,()=>{throw new Error('painted twice');},['-1_1']),{track:0,road:0,paved:0},'a second run paints nothing');
});
test('Vesterbrogade at number 42: the sliver of carriageway between the two cycle tracks is track, the kerb does not go round it',()=>{
 const c=STREETS.find(s=>/^Vesterbrogade at number 42/.test(s.name)),at=groundReader(load).at,kind=(x,z)=>{const g=at(x,z);return g?g[0]:null;};assert.ok(c&&c.track.length===2);
 for(const [x,z] of [[-1269.5,856.5],[-1268.5,856],[-1270,857.5]])assert.equal(kind(x,z),'track',`the gap at ${x},${z}`);assert.equal(kind(-1269,854),'road','the roadway north of it');assert.equal(kind(-1268,859),'paving','the pavement');
 const rows=JSON.parse(fs.readFileSync(`${root}/kerb-edges.json`,'utf8')).rows.map(unpackRow);
 const near=(r,x,z,d)=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],l2=(b[0]-a[0])**2+(b[1]-a[1])**2||1,k=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l2));if(Math.hypot(a[0]+(b[0]-a[0])*k-x,a[1]+(b[1]-a[1])*k-z)<d)return true;}return false;};
 assert.ok(!rows.find(r=>near(r,-1270.3,856.8,.35)),'no kerb across the track');assert.ok(rows.find(r=>near(r,-1268.8,857.3,.35)),'the pavement\'s corner has its kerb');
 assert.deepEqual(paintStreet(c,load,()=>{throw new Error('painted twice');},['-5_2','-5_3']),{track:0,road:0,paved:0},'a second run paints nothing');
});
// Round 41: kerb rows 13552 and 20232 ran side by side at the north tip of the paved island before the main station, round a strip of
// cycle track 1.5 m wide: a kerbed box in the junction (top view of 27 Dec 2026). A street view of Sep 2024: blue paint on the asphalt.
test('Banegårdspladsen: the strip of cycle track at the island\'s tip is carriageway, one kerb goes round the island',()=>{
 const c=STREETS.find(s=>/^Banegårdspladsen/.test(s.name)),at=groundReader(load).at,kind=(x,z)=>{const g=at(x,z);return g?g[0]:null;};assert.ok(c&&c.road.track&&c.road.edge.length===3);
 for(const [x,z] of [[-676.8,693.8],[-676.6,695],[-676.4,696],[-676,696.9]])assert.equal(kind(x,z),'road',`the strip at ${x},${z}`);
 for(const [x,z] of [[-679,696],[-678,697],[-677,698]]){const g=at(x,z);assert.ok(g&&g[0]!=='road'&&g[0]!=='track'&&g[1]>.0705,`the island at ${x},${z} is untouched (its own paving, a kerb's height over the asphalt's tile level)`);}
 const rows=JSON.parse(fs.readFileSync(`${root}/kerb-edges.json`,'utf8')).rows.map(unpackRow);
 const near=(r,x,z,d)=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],l2=(b[0]-a[0])**2+(b[1]-a[1])**2||1,k=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l2));if(Math.hypot(a[0]+(b[0]-a[0])*k-x,a[1]+(b[1]-a[1])*k-z)<d)return true;}return false;};
 for(const [x,z] of [[-676.1,694.2],[-675.9,695.5],[-677.4,693.6]])assert.ok(!rows.find(r=>near(r,x,z,.3)),`no kerb out in the junction at ${x},${z}`);
 assert.equal(rows.filter(r=>near(r,-680.9,694.8,.35)).length,1,'the island keeps its kerb, one row of it');
 assert.deepEqual(paintStreet(c,load,()=>{throw new Error('painted twice');},['-3_2']),{track:0,road:0,paved:0},'a second run paints nothing');
});
// Round 42, from the robot helper's pictures and its reading of the files.
const kerbNear=(r,x,z,d)=>{for(let i=0;i+1<r.length;i++){const a=r[i],b=r[i+1],l2=(b[0]-a[0])**2+(b[1]-a[1])**2||1,k=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l2));if(Math.hypot(a[0]+(b[0]-a[0])*k-x,a[1]+(b[1]-a[1])*k-z)<d)return true;}return false;};
test('Nørrebrogade at number 9: the remnant of cycle track in the sett street\'s mouth is carriageway, no kerbed triangle in the mouth',()=>{
 const c=STREETS.find(s=>/^Nørrebrogade at number 9/.test(s.name)),at=groundReader(load).at,kind=(x,z)=>{const g=at(x,z);return g?g[0]:null;};assert.ok(c&&c.road.track);
 for(const [x,z] of [[-936,-867],[-935.5,-866.3],[-935,-867.5]])assert.equal(kind(x,z),'road',`the remnant at ${x},${z}`);assert.equal(kind(-938,-870),'stone','the setts of the mouth stay');
 const rows=JSON.parse(fs.readFileSync(`${root}/kerb-edges.json`,'utf8')).rows.map(unpackRow);
 for(const [x,z] of [[-935.4,-868.4],[-937.1,-866],[-934,-867.5],[-935.5,-865]])assert.ok(!rows.find(r=>kerbNear(r,x,z,.35)),`no kerb in the mouth at ${x},${z}`);
 assert.deepEqual(paintStreet(c,load,()=>{throw new Error('painted twice');},['-4_-3']),{track:0,road:0,paved:0},'a second run paints nothing');
});
test('Ved Vesterport: the slab between the setts and the cycle track is carriageway, the track\'s kerb begins without a hook',()=>{
 const c=STREETS.find(s=>/^Ved Vesterport/.test(s.name)),at=groundReader(load).at;assert.ok(c&&c.road&&!c.road.track);assert.equal(at(-909,542)[0],'road');
 const rows=JSON.parse(fs.readFileSync(`${root}/kerb-edges.json`,'utf8')).rows.map(unpackRow);
 assert.ok(!rows.find(r=>kerbNear(r,-909.35,541.7,.25)),'the hook\'s leg down the slab\'s side is gone');assert.ok(rows.find(r=>kerbNear(r,-905,539.2,.4)),'the cycle track keeps its kerb');
 assert.deepEqual(paintStreet(c,load,()=>{throw new Error('painted twice');},['-4_1']),{track:0,road:0,paved:0});
});
test('Ingerslevsgade at Krusågade: east of the mouth the track reaches the kerb\'s line and stops at it; the surveyed bulge west of the mouth stays',()=>{
 const c=STREETS.find(s=>/^Ingerslevsgade at Krusågade/.test(s.name)),at=groundReader(load).at,kind=(x,z)=>{const g=at(x,z);return g?g[0]:null;};assert.ok(c&&c.track.length===2&&c.road.track);assert.equal(STREETS.filter(s=>/^Ingerslevsgade/.test(s.name)).length,1);
 for(const [x,z] of [[-1221.5,1665.75],[-1222.5,1665.9],[-1220,1665.2]])assert.equal(kind(x,z),'track',`up to the line at ${x},${z}`);assert.equal(kind(-1219.5,1666.1),'road','the blob beyond the line');
 const rows=JSON.parse(fs.readFileSync(`${root}/kerb-edges.json`,'utf8')).rows.map(unpackRow);
 assert.ok(!rows.find(r=>kerbNear(r,-1220,1666.35,.25)),'no kerb round the blob');const line=rows.filter(r=>kerbNear(r,-1221,1665.65,.3));assert.equal(line.length,1,'one row along the line');assert.ok(kerbNear(line[0],-1216,1664.8,.3)&&kerbNear(line[0],-1223.6,1666.05,.3),'from the east to the mouth');
 // west of the mouth the city's own surveyed kerb goes round a bulge (city.pack kerbs): the game's kerb follows it
 assert.ok(rows.find(r=>kerbNear(r,-1232.5,1668.4,.4)),'the bulge keeps its kerb');
 assert.deepEqual(paintStreet(c,load,()=>{throw new Error('painted twice');},['-5_5']),{track:0,road:0,paved:0});
});

// Daniel on the pedestrian Frederiksborggade, 27 Dec 2026: "weird curb that should not exist there": Rosenborggade's carriageway ran out
// across the pedestrian street to the fronts on its far side, kerbed down both sides.
test('Rosenborggade\'s mouth: the pedestrian street\'s paving runs through from wall to wall, no kerb in it; the asphalt stops at the fronts\' line',()=>{
 const c=STREETS.find(s=>/^Rosenborggade/.test(s.name)),at=groundReader(load).at,kind=(x,z)=>{const g=at(x,z);return g?g[0]:null;};assert.ok(c&&c.paved.length===1&&!c.noKerb&&!c.kerbs);
 for(const [x,z] of [[-169.5,-326.2],[-171.6,-322.1],[-170,-330],[-166,-331.5],[-172,-325],[-167.6,-336.4]])assert.equal(kind(x,z),'paving',`the turning head and its stub at ${x},${z}`);
 for(const [x,z] of [[-158,-340],[-157,-342],[-160,-339]])assert.equal(kind(x,z),'road',`Rosenborggade's own carriageway at ${x},${z}`);
 // across the whole street between the two fronts, every half metre along 16 m of it: paving
 for(let s=56;s<=72;s+=.5)for(let t=-5.5;t<=8.5;t+=.5){const [x,z]=toXZ(c,s,t);assert.notEqual(kind(x,z),'road',`asphalt in the pedestrian street at s ${s}, t ${t}`);}
 const rows=JSON.parse(fs.readFileSync(`${root}/kerb-edges.json`,'utf8')).rows.map(unpackRow);
 for(const [x,z] of [[-171.62,-328.38],[-172.45,-326.62],[-173.27,-322.98],[-171.62,-320.91],[-168.62,-323.09],[-166.91,-323.95],[-161.73,-330.05],[-167.2,-334.59]])assert.ok(!rows.find(r=>kerbNear(r,x,z,.6)),`no kerb where the tongue's kerb ran, at ${x},${z}`);
 for(let s=57;s<=71;s+=1){const [x,z]=toXZ(c,s,1.5);assert.ok(!rows.find(r=>kerbNear(r,x,z,3)),`no kerb within 3 m of the street's middle at s ${s}`);}
 assert.ok(rows.find(r=>kerbNear(r,-152.6,-353.5,.6))&&rows.find(r=>kerbNear(r,-144.5,-351.1,.6)),'Rosenborggade keeps its own two kerbs');
 assert.deepEqual(paintStreet(c,load,()=>{throw new Error('painted twice');},['-1_-2']),{track:0,road:0,paved:0},'a second run paints nothing');
});

// Round 57 (28 Dec 2026): Rådhuspladsen's floor. The city's ground had the square as pale slab paving and nothing at all
// before the City Hall, where the map leaves a hole between two footways (3,700 m2 of grey patches in the game). In
// reality grey granite slabs all over (street view, June 2017; photo sphere, Oct 2026).
test('Rådhuspladsen: the square is slab paving in its own grey all over, also where the map had a hole',()=>{
 const c=STREETS.find(s=>/^Rådhuspladsen/.test(s.name)),at=groundReader(load).at;assert.ok(c&&c.plaza&&!c.track&&!c.road&&!c.paved);const ring=plazaRings(c)[0],col=c.plaza.colour;assert.equal(plazaRings(c).length,1);
 assert.ok(col[0]<.6&&col[0]>.4&&Math.abs(col[0]-col[2])<.05,'a middle grey, darker than the pale slabs round it ('+PAVING[1]+')');assert.ok(c.plaza.under>=SLABS[0]&&c.plaza.under<=SLABS[1],'laid as slab paving');
 const inR=(x,z)=>{let k=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xa,za]=ring[i],[xb,zb]=ring[j];if((za>z)!==(zb>z)&&x<(xb-xa)*(z-za)/(zb-za)+xa)k=!k;}return k;};
 let n=0,grey=0;for(let x=-498;x<-384;x+=1.3)for(let z=402;z<512;z+=1.3){if(!inR(x,z)||!inR(x+1,z)||!inR(x-1,z)||!inR(x,z+1)||!inR(x,z-1))continue;n++;const g=at(x,z);assert.ok(g,`ground at ${x.toFixed(1)}, ${z.toFixed(1)}`);assert.equal(g[0],'paving');if(Math.abs(g[2]-col[0])<.004&&Math.abs(g[3]-col[1])<.004)grey++;}
 assert.ok(n>3000&&grey===n,`${grey} of ${n} points in the square's grey`);
 for(const [x,z] of [[-420,450],[-440,470],[-410,470],[-446,462]]){const g=at(x,z);assert.ok(g&&Math.abs(g[1]-c.plaza.under)<1e-4,'where nothing was drawn: laid at '+x+', '+z);}
 // outside the ring nothing is turned: the pale paving at the metro's corner, the cycle track, the carriageway
 {const g=at(-480,404);assert.ok(g&&g[0]==='paving'&&Math.abs(g[2]-PAVING[1])<.01,'the metro\'s corner keeps its pale slabs');}assert.equal(at(-504,440)?.[0],'track');assert.equal(at(-392,432)?.[0],'road');
 assert.deepEqual(paintStreet(c,load,()=>{throw new Error('painted twice');},['-2_1']),{track:0,road:0,paved:0,plaza:0,laid:0},'a second run paints and lays nothing');
 assert.throws(()=>plazaRings({name:'x',at:[0,0],along:[1,0],plaza:{rings:[[[0,0],[4,0],[1,1],[0,4]]]}}),/not convex/);
});

// "the overflowing road again" (Daniel, 28 Dec 2026): the city's ground has a cycle track across the north end of Højbro
// Plads, its registers kerbs and white lines along it; it stood as a two-lane asphalt road with kerbs on a walking square.
test('Højbro Plads: the way across the square is the square\'s own floor, with no kerb and no painted line',()=>{
 // made: a cycle track, asphalt, a painted line and slab paving under one ring: the first three turn to paving
 const tri=(z,y,c)=>[0,y,z,...c, 10,y,z,...c, 10,y,z+10,...c],tile=k=>k==='0_0'?new Float32Array([...tri(0,TRACK[0],TRACK.slice(1)),...tri(10,ROAD[0],ROAD.slice(1)),...tri(20,.095,[.73,.71,.62]),...tri(30,.045,[.74,.72,.64])]):null;
 let out=null;const made={name:'made',at:[0,0],along:[1,0],square:[[[0,0],[10,0],[10,40],[0,40]]]},r=paintStreet(made,tile,(k,a)=>{out=a;},['0_0']);assert.ok(Math.abs(r.square-150)<1,'three triangles of 50 m2: '+r.square);
 const ys=new Set();for(let i=0;i<out.length;i+=6)ys.add(out[i+1].toFixed(3));assert.deepEqual([...ys].sort(),['0.045',PAVING[0].toFixed(3)].sort(),'paving, nothing else');
 // the place itself
 const c=STREETS.find(s=>/way across to Læderstræde/.test(s.name));assert.ok(c&&c.square.length===2&&c.stone&&!c.track&&!c.road&&!c.paved&&!c.noKerb);const ring=squareRings(c)[1];
 const f='public/cities/copenhagen/surfaces/0_0.bin.pack';if(!fs.existsSync(f))return;const b=zlib.gunzipSync(fs.readFileSync(f)),a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)),load=k=>k==='0_0'?a:null,at=groundReader(load).at;
 for(const [x,z] of [[233,151],[238,142],[226,156],[236,144]]){const g=at(x,z);assert.equal(g&&g[0],'paving',`paving at ${x},${z}`);}
 assert.equal(at(250,150)[0],'stone','the east carriageway keeps its setts');
 const inRing=(x,z)=>{let s=0;for(let i=0;i<ring.length;i++){const p=ring[i],n=ring[(i+1)%ring.length],d=(n[0]-p[0])*(z-p[1])-(n[1]-p[1])*(x-p[0]);if(d>0)s++;else if(d<0)s--;}return Math.abs(s)===ring.length;};
 let paint=0;for(let i=0;i+17<a.length;i+=18)if(Math.abs(a[i+1]-.095)<1e-3&&inRing(a[i],a[i+2])&&inRing(a[i+6],a[i+8])&&inRing(a[i+12],a[i+14]))paint+=Math.abs((a[i+6]-a[i])*(a[i+14]-a[i+2])-(a[i+12]-a[i])*(a[i+8]-a[i+2]))/2;assert.ok(paint<.01,'no painted line left on it: '+paint.toFixed(4)+' m2 (a sliver is not cut)');
 assert.equal(paintStreet(c,load,()=>{throw new Error('painted twice');},['0_0']).square,0,'a second run paints nothing');
 // and no kerb along it: the rows read off the ground (kerb-edges.json) have no point inside the old track's outline, 1 m in from its ends
 const rows=JSON.parse(fs.readFileSync('public/cities/copenhagen/kerb-edges.json','utf8')).rows.map(unpackRow);let inside=0;for(const row of rows)for(const p of row)if(inRing(p[0],p[1])&&p[0]>224.5&&p[0]<241.5)inside++;assert.equal(inside,0,'kerb points left along the way');
});
