// The railway cutting north of the Central Station (docs/places/hovedbanegaarden.md). Daniel, 27 Dec 2026: "I was curious to
// see the central station ... the area in front of it looks weird. Also we can make it much nicer".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import zlib from 'node:zlib';
import {PLACES,CUT,rowOutline,simplifyRing,clipRing,chord,inRing,carve,fieldAt,endsOf,grownRing} from '../scripts/rail-cuttings.mjs';
import {CUTTING,createRailCuttings,cuttingFurniture,underLid,insetRing,convexRing,lidsOf,innerRing,pitRing,levelCuttings} from '../src/copenhagen/rail-cutting.js';
import {settleSurveyed} from '../src/terrain.js';
import {setCuts,inCut,CUT_EDGES} from '../src/ground-pits.js';
import {shownStretch} from '../src/copenhagen/rails.js';
import {decodeTerrain,setTerrain,groundAt} from '../src/terrain.js';

const root='public/cities/copenhagen',file=JSON.parse(fs.readFileSync(`${root}/cuttings.json`,'utf8'));
const terrain=()=>{let raw=fs.readFileSync(`${root}/terrain.pack`);if(raw[0]===0x1f&&raw[1]===0x8b)raw=zlib.gunzipSync(raw);return decodeTerrain(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));};
const area=r=>Math.abs(r.reduce((s,q,i)=>{const p=r[(i+1)%r.length];return s+q[0]*p[1]-p[0]*q[1];},0))/2;

test('the outline of unpainted ground round a seed, simplified; a ring cut by a line; a chord across it',()=>{
 // a slanted block of open cells with a paved patch inside and another open block that does not touch it
 const open=(x,z)=>(z>=0&&z<=40&&x>=z*.5&&x<=30+z*.5&&!(x>18&&x<22&&z>18&&z<22))||(x>80&&x<90&&z>0&&z<10);
 const raw=rowOutline(open,[12,10],60);assert.ok(raw.length>100);const ring=simplifyRing(raw,CUT.simplify);assert.ok(ring.length>=4&&ring.length<=8,'a few corners: '+ring.length);
 assert.ok(Math.abs(area(ring)-31*41)<90,'the block\'s area, the paved patch taken in: '+area(ring).toFixed(0));assert.ok(inRing(ring,20,20)&&inRing(ring,25,38)&&!inRing(ring,85,5)&&!inRing(ring,-3,20));
 assert.equal(rowOutline(open,[60,20],60),null,'no open ground at the seed');assert.equal(rowOutline(open,[20,20],60),null,'nor on the paved patch');
 const sq=[[0,0],[10,0],[10,10],[0,10]],half=clipRing(sq,[5,0],[1,0]);assert.ok(Math.abs(area(half)-50)<1e-9);assert.equal(clipRing(sq,[20,0],[1,0]),null);
 const ab=chord(sq,[5,5],[1,0]);assert.deepEqual(ab,[[0,5],[10,5]]);assert.equal(chord(sq,[5,5],[0,0]),null);
 assert.ok(Math.abs(area(grownRing(sq,2))-14*14)<1e-9&&Math.abs(area(grownRing([...sq].reverse(),1))-144)<1e-9,'a ring grown, either way round');
});

test('the street round a cutting is made level, the pavement\'s edge with it; inside the drop stays; a second run changes nothing',()=>{
 // a bowl: the drop of 6 m spread over 20 m across the rim at x = 0 (the cutting is x > 0)
 const size=80,cell=3,extent=120,ground=new Float32Array(size*size),h=x=>x<-10?1:x>10?-5:1-6*(x+10)/20;
 for(let j=0;j<size;j++)for(let i=0;i<size;i++)ground[j*size+i]=h(-extent+i*cell);
 const t={size,cell,extent,ground},c={ring:[[0,-60],[60,-60],[60,60],[0,60]],floor:-5},at=fieldAt(t);
 assert.ok(at(-2,0)<0,'before: the pavement 2 m from the rim lies under the street');
 const raised=carve(t,c);assert.ok(raised>100);
 for(const z of [-30,0,25])for(const x of [-14,-8,-3,-.5,0])assert.ok(Math.abs(at(x,z)-1)<.02,`level at ${x}, ${z}: ${at(x,z).toFixed(2)}`);
 assert.ok(at(1.5,0)>.5,'the ground is still up just inside the rim (the rim lies in that cell)');assert.ok(at(8,0)<-3&&Math.abs(at(12,0)+5)<.02,'and the drop and the floor are the model\'s own further in');
 assert.equal(carve(t,c),0,'doing it again changes nothing');
 assert.ok(CUT.most>6.6,'a sample just inside the rim lies as deep as the floor: it comes up too');
});

test('Copenhagen: the cutting north of the Central Station, read off the game\'s own ground, terrain and tracks',()=>{
 assert.equal(PLACES.length,1);assert.equal(file.cuttings.length,1);const c=file.cuttings[0],t=terrain(),at=fieldAt(t);
 assert.ok(c.ring.length>=4&&c.ring.length<=10);assert.ok(area(c.ring)>3500&&area(c.ring)<5000,area(c.ring).toFixed(0)+' m2');assert.ok(inRing(c.ring,...PLACES[0].seed));assert.ok(c.floor<-5&&c.floor>-7);
 assert.ok(at(...PLACES[0].seed)<c.floor+.3,'the floor is 6.5 m under the street');
 // the street is level round the rim: 1 to 6 m outside, the ground is the street's own (read 16 m out)
 let worst=0;for(let i=0;i<c.ring.length;i++){const a=c.ring[i],b=c.ring[(i+1)%c.ring.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=(b[1]-a[1])/L,nz=-(b[0]-a[0])/L,sg=inRing(c.ring,(a[0]+b[0])/2+nx,(a[1]+b[1])/2+nz)?-1:1;
  for(let s=4;s<L-4;s+=3)for(const o of [1,3,6]){const x=a[0]+(b[0]-a[0])*s/L+nx*sg*o,z=a[1]+(b[1]-a[1])*s/L+nz*sg*o,far=at(x+nx*sg*14,z+nz*sg*14);worst=Math.max(worst,far-at(x,z));}}
 assert.ok(worst<.6,'no pavement tilting down to the rim: at most '+worst.toFixed(2)+' m under the street 14 m further out');
 assert.equal(carve(t,c),0,'the stored terrain is the carved one');
 // the ends: a wall across each, tunnel mouths where the tracks meet it, the street's deck beyond
 const tracks=JSON.parse(fs.readFileSync(`${root}/rails.json`,'utf8')).tracks,again=endsOf(c,tracks,at);assert.deepEqual(again.walls,c.walls,'the same walls from the stored data');
 assert.equal(c.walls.length,2);assert.equal(lidsOf(c).length,1,'a deck only where the map stops the tracks short of the rim (the north-west end)');assert.ok(!('lids' in c));
 // the south-east side is the deck's edge as the orthophoto has it, and its wall stands under the balustrade
 {const [p,q]=PLACES[0].edges[0],l=Math.hypot(q[0]-p[0],q[1]-p[1]),off=r=>Math.abs((r[0]-p[0])*(q[1]-p[1])-(r[1]-p[1])*(q[0]-p[0]))/l,on=c.ring.filter(r=>off(r)<.15);assert.equal(on.length,2,'two corners of the rim lie on that line');
  const w=c.walls.find(w=>!w.lid),a=c.ring[w.side],b=c.ring[(w.side+1)%c.ring.length];assert.ok(on.includes(a)&&on.includes(b),'the wall without a deck is that side\'s');
  // what was cut off is paving outside the balustrade, not bare ground; grown, so it also covers the dark wedge the drawn ground left at the east corner
  assert.equal(c.aprons.length,1);const ap=c.aprons[0],apMid=ap.reduce((s,r)=>[s[0]+r[0]/ap.length,s[1]+r[1]/ap.length],[0,0]);assert.ok(area(ap)>200&&area(ap)<500,'a strip of '+area(ap).toFixed(0)+' m2');assert.ok(!inRing(c.ring,apMid[0],apMid[1])&&ap.filter(r=>off(r)<.15).length===2,'outside the rim, along that side');
  for(const r of ap)assert.ok(Math.abs(at(r[0],r[1])-w.top)<.35,'at the street\'s level: '+at(r[0],r[1]).toFixed(2));assert.ok(inRing(ap,-727.3,724.2),'the wedge at the east corner (the helper\'s dark triangle)');assert.ok(inRing(ap,(a[0]+b[0])/2-w.out[0]*1.5,(a[1]+b[1])/2-w.out[1]*1.5));}
 for(const [i,w] of c.walls.entries()){assert.ok(w.mouths.length>=2,'trains leave under the street at both ends');assert.ok(Math.abs(Math.hypot(...w.out)-1)<.01);const mid=[(w.a[0]+w.b[0])/2,(w.a[1]+w.b[1])/2];assert.ok(inRing(c.ring,mid[0]+w.out[0]*3,mid[1]+w.out[1]*3),'its face looks into the cutting');
  assert.ok(w.top>0&&w.top<1.6,'its top is the street\'s level');assert.ok(w.top-c.floor>=CUT.clear,'room for a train under the street');for(const m of w.mouths)assert.ok(inRing(c.ring,m[0],m[1]));
  {const a=c.ring[w.side],b=c.ring[(w.side+1)%c.ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),off=r=>Math.abs((r[0]-a[0])*(b[1]-a[1])-(r[1]-a[1])*(b[0]-a[0]))/l,wl=Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1]);assert.ok(Number.isInteger(w.side)&&Math.abs(off(w.a)-off(w.b))<.15&&off(w.a)>=CUT.end-.1&&off(w.a)<CUT.deep,'along its side of the rim, '+off(w.a).toFixed(2)+' m in');
   assert.equal(!!w.lid,off(w.a)>CUT.end+.2);for(const m of w.mouths){const s=((m[0]-w.a[0])*(w.b[0]-w.a[0])+(m[1]-w.a[1])*(w.b[1]-w.a[1]))/wl;assert.ok(s>=CUT.side-.1&&s<=wl-CUT.side+.1&&off(m)-off(w.a)<.15,'a mouth on the wall, clear of the side walls');}}
  for(let a=0;a<w.mouths.length;a++)for(let b=0;b<a;b++)assert.ok(Math.hypot(w.mouths[a][0]-w.mouths[b][0],w.mouths[a][1]-w.mouths[b][1])>=CUT.gap);
  if(w.lid){assert.ok(area(w.lid)>20&&area(w.lid)<area(c.ring)*.1,'a narrow strip at the end: '+area(w.lid).toFixed(0)+' m2');assert.ok(!inRing(w.lid,...PLACES[0].seed));}}
});

test('drawn: a balustrade on the rim that keeps everybody out, the wall\'s top and face, a flat floor of ballast, tunnel mouths, the decks',()=>{
 setTerrain(terrain());const k=createRailCuttings(file,groundAt),c=file.cuttings[0],names=k.group.children.map(m=>m.name);
 for(const n of ['floor','apron','ledge','wall','balustrade','lid','arch','mouth','balusters','piers'])assert.ok(names.includes('Railway cutting '+n),n);
 assert.equal(k.count.mouths,c.walls.reduce((n,w)=>n+w.mouths.length,0),'every mouth is high enough to be drawn');assert.equal(k.count.lids,lidsOf(c).length);assert.ok(k.count.balusters>500&&k.count.piers>60,JSON.stringify(k.count));
 // the balustrade: one solid a side of the rim, each along its side and a wall's height
 assert.equal(k.obstacles.length,c.ring.length);for(const [i,o] of k.obstacles.entries()){const a=c.ring[i],b=c.ring[(i+1)%c.ring.length];assert.equal(o.height,CUTTING.balustrade.h);assert.ok(inRing(o.rings[0],(a[0]+b[0])/2,(a[1]+b[1])/2)&&inRing(o.rings[0],a[0]*.98+b[0]*.02,a[1]*.98+b[1]*.02));}
 const bal=k.group.children.find(m=>m.name==='Railway cutting balusters'),B=CUTTING.balustrade;assert.ok(bal.isInstancedMesh&&bal.count===k.count.balusters);assert.ok(B.h>.9&&B.h<1.3&&B.baluster[1]<.4);
 {const apm=k.group.children.find(m=>m.name==='Railway cutting apron'),AP=apm.geometry.attributes.position;assert.equal(k.count.aprons,1);for(let i=0;i<AP.count;i++){assert.ok(Math.abs(AP.getY(i)-groundAt(AP.getX(i),AP.getZ(i))-CUTTING.apron)<1e-3,'laid on the ground');assert.ok(!inRing(insetRing(c.ring,.3),AP.getX(i),AP.getZ(i)));}assert.ok(apm.material.polygonOffset);}
 // the floor: one flat sheet at the floor's level, inside the rim, out to under the wall's top strip. Not laid on the height field: its
 // floor is narrower than the mapped cutting and rises in 3 m cells, which stood as pale pointed peaks along both walls on the live build
 const fl=k.group.children.find(m=>m.name==='Railway cutting floor'),P=fl.geometry.attributes.position,hidden=underLid(file.cuttings);fl.geometry.computeBoundingBox();assert.ok(k.count.floor>=4);
 for(let i=0;i<P.count;i++){assert.equal(P.getY(i),Math.fround(c.floor));assert.ok(inRing(c.ring,P.getX(i),P.getZ(i)));}assert.ok(!k.group.children.some(m=>m.name==='Railway cutting ground'));
 {let flat=0;for(let i=0;i<P.count;i+=3)flat+=Math.abs((P.getX(i+1)-P.getX(i))*(P.getZ(i+2)-P.getZ(i))-(P.getX(i+2)-P.getX(i))*(P.getZ(i+1)-P.getZ(i)))/2;assert.ok(Math.abs(flat-area(insetRing(c.ring,CUTTING.floor.under)))<1,'the whole floor, once');}
 // the ground is left out inside the rim: a convex outline for the ground's shader, inside the rim everywhere, holding all that lies inside the wall
 assert.equal(k.pits.length,1);const pit=k.pits[0],inner0=innerRing(c);assert.deepEqual(pit,pitRing(c));assert.ok(pit.length>=4&&pit.length<=CUT_EDGES);
 for(let i=0;i<pit.length;i++){const a=pit[i],b=pit[(i+1)%pit.length],d=pit[(i+2)%pit.length];assert.ok(((b[0]-a[0])*(d[1]-b[1])-(b[1]-a[1])*(d[0]-b[0]))*((pit[1][0]-pit[0][0])*(pit[2][1]-pit[1][1])-(pit[1][1]-pit[0][1])*(pit[2][0]-pit[1][0]))>0,'convex');assert.ok(inRing(c.ring,a[0],a[1]),'no hole in the pavement outside the balustrade');}
 for(const q of inner0)assert.ok(inRing(pit,q[0]*.999+PLACES[0].seed[0]*.001,q[1]*.999+PLACES[0].seed[1]*.001),'the floor inside the wall has no ground left over it');
 assert.equal(setCuts(k.pits),1);assert.ok(inCut(...PLACES[0].seed)&&!inCut(c.ring[0][0],c.ring[0][1])&&!inCut(-700,700));for(const q of c.ring)assert.ok(!inCut(q[0],q[1]),'the rim itself keeps its ground');setCuts([]);assert.ok(!inCut(...PLACES[0].seed));
 assert.equal(convexRing([[0,0],[4,0],[4,4],[2,3.9],[0,4],[2,2]]).length,4,'corners that point inward are dropped');assert.equal(convexRing(c.ring).length,c.ring.length-1,'the rim has one, at its north corner');
 // the tracks: at the floor's level inside the rim; not drawn under a lid, under the wall's top strip, or close outside the rim
 assert.equal(k.level(...PLACES[0].seed),c.floor);assert.equal(k.level(-700,700),null);{const l=lidsOf(c)[0];assert.equal(k.level(l[0][0]*.5+l[2][0]*.5,l[0][1]*.5+l[2][1]*.5),c.floor,'under the deck too: no ramp up to the street');}
 {const a=c.ring[5],b=c.ring[4],ux=(b[0]-a[0])/Math.hypot(b[0]-a[0],b[1]-a[1]),uz=(b[1]-a[1])/Math.hypot(b[0]-a[0],b[1]-a[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2],sign=inRing(c.ring,m[0]-uz*2,m[1]+ux*2)?1:-1,at=d=>[m[0]-uz*d*sign,m[1]+ux*d*sign]; // across the east side's middle: d metres in
  assert.ok(k.hidden(...at(-1.5))&&k.hidden(...at(-CUTTING.track+.5)),'the mapped track along the rim\'s outer foot lay on the pavement outside the balustrade');assert.ok(!k.hidden(...at(-CUTTING.track-1)));
  assert.ok(k.hidden(...at(2))&&k.hidden(...at(CUTTING.ledge.w-.3))&&!k.hidden(...at(CUTTING.ledge.w+.5)),'under the wall\'s top strip: no track, no mast through the stone');}
 assert.ok(CUTTING.pit<CUTTING.ledge.w-1&&CUTTING.pit>1,'the ground\'s edge lies under the strip');
 // the wall's top strip: from the rim CUTTING.ledge.w in, at the street's level; the wall's face under its inner edge goes down
 const led=k.group.children.find(m=>m.name==='Railway cutting ledge'),inner=innerRing(c),LP=led.geometry.attributes.position;assert.ok(Math.abs(area(c.ring)-area(inner))>500,'a strip along both sides');
 for(const w of c.walls){const a=c.ring[w.side],b=c.ring[(w.side+1)%c.ring.length],mx=(a[0]+b[0])/2+w.out[0]*.3,mz=(a[1]+b[1])/2+w.out[1]*.3;let near=1e9;for(let i=0;i<LP.count;i++)near=Math.min(near,Math.hypot(LP.getX(i)-mx,LP.getZ(i)-mz));assert.ok(near>4,'no strip along an end: the end wall stands under the balustrade there');
  const wi=Math.abs((w.a[0]-a[0])*(b[1]-a[1])-(w.a[1]-a[1])*(b[0]-a[0]))/Math.hypot(b[0]-a[0],b[1]-a[1]);assert.ok(inRing(pit,(w.a[0]+w.b[0])/2-w.out[0]*.05,(w.a[1]+w.b[1])/2-w.out[1]*.05)&&!inRing(pit,(w.a[0]+w.b[0])/2-w.out[0]*Math.min(wi-.05,CUTTING.end+.15),(w.a[1]+w.b[1])/2-w.out[1]*Math.min(wi-.05,CUTTING.end+.15)),'the ground is left out right up to the end wall, and no further: no ground stands out over the mouths');}
 for(let i=0;i<LP.count;i++){assert.ok(LP.getY(i)>0&&LP.getY(i)<1.7,'at the street\'s level');assert.ok(!inRing(insetRing(c.ring,CUTTING.ledge.w+.3),LP.getX(i),LP.getZ(i)),'no further in than the wall');}
 const wall=k.group.children.find(m=>m.name==='Railway cutting wall');wall.geometry.computeBoundingBox();
 // the side walls reach the end walls: at every corner of what lies inside the walls a piece of wall stands within half a metre (an opening 1.5 m wide stood at both south-east corners on ship 216)
 {const WP=wall.geometry.attributes.position;for(const q of inner){let near=1e9;for(let i=0;i<WP.count;i++)near=Math.min(near,Math.hypot(WP.getX(i)-q[0],WP.getZ(i)-q[1]));assert.ok(near<.5,'a wall at the corner '+q.map(v=>v.toFixed(1))+': '+near.toFixed(2)+' m');}}assert.ok(Math.abs(wall.geometry.boundingBox.min.y-(c.floor-CUTTING.floor.sink))<.01&&wall.geometry.boundingBox.max.y>0,'the wall goes from the street straight down to below the floor');
 const mouth=k.group.children.find(m=>m.name==='Railway cutting mouth');assert.ok(mouth.material.isMeshBasicMaterial,'dark whatever the light');mouth.geometry.computeBoundingBox();assert.ok(Math.abs(mouth.geometry.boundingBox.min.y-c.floor)<.05,'every mouth stands on the floor');assert.ok(mouth.geometry.boundingBox.max.y<Math.max(...c.walls.map(w=>w.top))-CUTTING.mouth.over+.1,'wall left over each mouth');
 // under a lid: the track is not drawn, a stretch is drawn up to where the lid begins
 const [lid]=lidsOf(c),cx=lid.reduce((s,q)=>s+q[0],0)/lid.length,cz=lid.reduce((s,q)=>s+q[1],0)/lid.length;assert.ok(hidden(cx,cz)&&!hidden(...PLACES[0].seed)&&k.hidden(cx,cz));
 assert.equal(shownStretch([cx,cz],[cx+.1,cz],hidden),null);assert.deepEqual(shownStretch([0,0],[1,1],null),[[0,0],[1,1]]);const part=shownStretch(PLACES[0].seed,[cx,cz],hidden);assert.deepEqual(part[0],PLACES[0].seed);assert.ok(!hidden(...part[1])&&Math.hypot(part[1][0]-cx,part[1][1]-cz)<Math.hypot(PLACES[0].seed[0]-cx,PLACES[0].seed[1]-cz));
 const back=shownStretch([cx,cz],PLACES[0].seed,hidden);assert.deepEqual(back[1],PLACES[0].seed);assert.ok(Math.hypot(back[0][0]-part[1][0],back[0][1]-part[1][1])<.05);
 // what stood down in it is left out
 const items=[{k:'bike-rack',x:PLACES[0].seed[0],z:PLACES[0].seed[1]},{k:'bin',x:-900,z:700},{k:'lamp',x:cx,z:cz}];assert.equal(cuttingFurniture(items,file.cuttings),2);assert.deepEqual(items.map(i=>i.k),['bin']);assert.equal(cuttingFurniture(items,null),0);
});

test('the height field inside the rim is the floor\'s, so a house down in the cutting stands on the drawn floor',()=>{
 // a synthetic field: street at 1, a cutting whose own ground is bumpy (the elevation model under the signal buildings, the game's shaping)
 const size=60,cell=3,extent=90,ground=new Float32Array(size*size).fill(1),X=i=>-extent+i*cell,c={ring:[[-30,-30],[30,-30],[30,30],[-30,30]],floor:-5.79};
 for(let j=0;j<size;j++)for(let i=0;i<size;i++)if(Math.abs(X(i))<30&&Math.abs(X(j))<30)ground[j*size+i]=-5.8+((i*7+j*13)%10)/10*1.6;
 const f={size,cell,extent,ground},at=fieldAt(f),n=levelCuttings(f,[c]);assert.ok(n>200);assert.equal(levelCuttings(f,[c]),0,'once');
 for(const [x,z] of [[0,0],[20,-15],[-23,23],[23.9,0]])assert.ok(Math.abs(at(x,z)-c.floor)<1e-4,`flat at ${x}, ${z}: ${at(x,z).toFixed(2)}`); // a cell in from the rim: the rim's own cells are the street's
 assert.equal(at(-33,0),1,'the street outside is not touched');assert.equal(f.ground[(30+10)*size+30+10],1,'nor a sample on the rim itself');assert.equal(levelCuttings(null,[c]),0);assert.equal(levelCuttings(f,null),0);
 // Copenhagen: with the field levelled, the signal building keeps the model's own heights (its walls' feet 0.4 m under the floor, not lifted),
 // so the roof added to it (model-parts.json, in the model's heights) lies just under its walls' tops
 const t=terrain();levelCuttings(t,file.cuttings);setTerrain(t);const index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),tile=index.tiles.find(q=>q.parts.some(p=>p.id==='kk-osm-way-653184917')),part=tile.parts.find(p=>p.id==='kk-osm-way-653184917');
 let b=fs.readFileSync(`${root}/${tile.file}`);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);const a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4)),ys=()=>{let lo=1e9,hi=-1e9;for(let i=part.start;i<part.start+part.count;i++){lo=Math.min(lo,a[i*5+1]);hi=Math.max(hi,a[i*5+1]);}return [lo,hi];},before=ys();
 assert.ok(inRing(file.cuttings[0].ring,(part.bbox[0]+part.bbox[2])/2,(part.bbox[1]+part.bbox[3])/2),'it stands down in the cutting');settleSurveyed(a,part);assert.deepEqual(ys(),before,'not lifted');
 assert.ok(before[0]<file.cuttings[0].floor-.2&&before[0]>file.cuttings[0].floor-.9,'its walls go into the floor');
 const roof=JSON.parse(fs.readFileSync(`${root}/model-parts.json`,'utf8')).parts.find(p=>p.id==='gtc-signal-building-roof');assert.ok(roof.top<before[1]&&roof.top>before[1]-.15,'the roof '+(before[1]-roof.top).toFixed(2)+' m under the walls\' tops');
 const main=fs.readFileSync('src/main.js','utf8');assert.ok(main.indexOf('levelCuttings(terrain(),data.cuttings)')>0&&main.indexOf('levelCuttings(terrain(),data.cuttings)')<main.indexOf('createRailCuttings({cuttings:data.cuttings},groundAt)'),'before the cutting is drawn and before any tile loads');
});

test('wired in: loaded with the city, no tree or furniture down in it, solid, the tracks hidden under its decks',()=>{
 const main=fs.readFileSync('src/main.js','utf8'),parts=fs.readFileSync('src/main-parts.js','utf8'),furn=fs.readFileSync('src/main-furniture.js','utf8'),rails=fs.readFileSync('src/copenhagen/rails.js','utf8');
 assert.match(parts,/data\.cuttings=city\.id==='copenhagen'\?\(await json\(dataUrl\('cuttings\.json'\)\)\.catch\(\(\)=>null\)\)\?\.cuttings\|\|null:null;/);
 assert.match(main,/trees=trees\.filter\(t=>!data\.cuttings\.some\(c=>inCutting\(c\.ring,t\.p\[0\],t\.p\[1\]\)\)\);/);
 assert.match(main,/const cut=data\.cuttings\?\.length\?createRailCuttings\(\{cuttings:data\.cuttings\},groundAt\):null;if\(cut\)\{cityModel\.add\(cut\.group\);streetObstacles\.push\(\.\.\.cut\.obstacles\);/,'its balustrade goes into the world\'s solids with the street furniture (the world is made after)');
 assert.match(main,/if\(cut\)setCuts\(cut\.pits\);/);assert.match(main,/createRails\(rd,\{hidden:cut\?\.hidden,level:cut\?\.level\}\)/);assert.match(rails,/H=\(x,z\)=>level\?\.\(x,z\)\?\?groundAt\(x,z\)/);assert.match(rails,/ya=H\(ax,az\)\+\.07,yb=H\(bx,bz\)\+\.07/,'a stretch cut at a deck\'s edge ends at the floor\'s level, not the street\'s');assert.match(furn,/cuttingFurniture\(mapped\.items,data\.cuttings\)/);
 assert.match(rails,/const shown=shownStretch\(t\.p\[i-1\],t\.p\[i\],hidden\);if\(!shown\)continue;/);
 const hc=JSON.parse(fs.readFileSync(`${root}/house-colours.json`,'utf8')).footprints['osm-way-653184914'];assert.ok(hc&&hc.height<6,'the signal building\'s mapped outline no longer stands on it as a red box 10 m high');
});
