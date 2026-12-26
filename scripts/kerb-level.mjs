// Kerbstones only where the ground changes across the row.
//
// The rows (city.pack kerbs) were laid on 22 Dec 2026 along the register's kerb lines where the drawn ground differed half
// a metre to either side (scripts/kerb-rows.py). The ground has been redrawn since (kerb-pads, the stations' plazas, the
// surveyed streets), the register has kerb where a street is level (a lowered kerb at a gateway, an island that is only
// paint), and a row moved out to the drawn road's edge can end in a stub. What was left: stones lying in the asphalt with
// asphalt on both sides, rows along the middle of a pavement, kerbed outlines with nothing in them ("weird curbs are
// killing me... super out of place", Daniel, 25 Dec, four times in one walk round Nørreport).
//
// The rule, on the ground as it is drawn now: a stone lies where carriageway or cycle track meets something else (paving,
// an island, a lawn, the other of the two, ground the surface data leaves out) within LEVEL.reach metres of the row:
// the ground is read at each of LEVEL.across metres to either side, every LEVEL.step along the row, and a row that runs a
// few decimetres beside the drawn edge stays (it is not moved). A row with the same ground 0.6 m to both sides does
// not: a stub out into the asphalt, a row across a pavement or a cycle track. A row along a pavement a metre in from its
// edge stays only if no other row has that edge.
// Nor does a row across a cycle track's end: a track is kerbed along its sides, and where it ends at a junction it runs
// down to the carriageway (the track is drawn as asphalt a shade lighter, so a kerb across its end read as a kerbed box
// in the road). That is told by the track running on for LEVEL.end metres square to the row while it is under LEVEL.wide
// metres across along it.
// Nor a row between asphalt and setts that cars drive on (LEVEL.setts): the tiles hold setts, flags and lighter carriageway
// as one class, "stone", and 9.3 km of kerb lay between it and asphalt. Where a car lane runs over that stone within
// LEVEL.setts.reach metres behind the row, the two are one carriageway in two surfaces (a lane beside its parking bays, a
// sett street's asphalt strip, a stone band down the middle that the lanes run on) and no stone stands between them. A
// stone band with no lane on it (a pavement's sett band, a kerbed median nobody drives on) keeps its kerb.
// Nearly all of that asphalt (5.9 of 6.1 km) is the ground's base layer, 2 mm under a carriageway polygon's asphalt:
// a gap between the mapped surfaces, and in a stone carriageway the gap is where cars park. GeoDanmark's aerial
// photograph shows marked bays and parked cars in every one of eight looked up (26 Dec 2026): Meldahlsgade's strip down
// the middle is echelon parking, Nordre Toldbod's and Kigkurren's boxes are parking rows on a sett square,
// Dronningens Tværgade's band is a car park. A bay is level with its lane. A raised island is mapped as one (class I)
// and keeps its kerb, and so does the bay's far side, against the pavement.
// A stretch that fails for LEVEL.least metres or more is not laid; what is left of a row in pieces shorter than
// LEVEL.keep is not laid either.
// Nor a tab: the row leaves its line, runs out a metre or two and comes back to within LEVEL.tab.chord metres of where it
// left, and what it goes round is ground that is driven on (asphalt, setts in the road, a cycle track) with driven ground
// beyond it too. The register has such tabs at lowered kerbs and gateway ramps, and where two of its lines were drawn past
// each other; laid, each was a kerbed box a metre or two across standing out in the asphalt (54 of them in the middle of
// Copenhagen, 26 Dec 2026). The stretch round the tab is not laid: the kerb has an opening there as wide as the tab, as at
// a lowered kerb. A tab that holds paving, an island, a tree's bed or a lawn is a built-out pavement and stays.
// So does one with a sign, a signal or a bollard standing in it: an island whose ground is not drawn (a keep-right sign
// in a kerbed ring is right; the sign alone in the asphalt is not). Where the row is laid on both sides of the tab it
// runs straight on across the gap (a chord: two points), so an island's nose or a track's kerb is not left open.
//
//   node scripts/kerb-level.mjs [copenhagen] [--write] [--list]
//
// Written: kerb-level.json {rows: [[row, from, to, from, to, ...], ...]}: for each row that is not laid whole (its number
// in the city pack), the stretches of it that are laid, in whole centimetres along it; none: the row is not laid at all
// (src/kerb-join.js applyKerbLevel cuts the rows at the game's start); chords: [[x1, z1, x2, z2], ...] in centimetres, the
// straight rows it adds across tabs.
// Run after anything that redraws the ground (after kerb-pads.mjs, which reads the rows as laid and so this file too).
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {groundReader} from './ground-paint.mjs';

export const LEVEL={step:.5,across:[.3,.6],least:1,keep:2,end:3,wide:5,inside:[.9,1.2,1.5],twin:1.6,tab:{chord:2.2,path:2.5,ratio:1.8,deep:3,points:12,out:.5,stand:.3,bridge:.3,along:1.5},setts:{reach:8,step:.75,gap:1.5,near:1.4}};
// What lies at a point: 'R' asphalt carriageway, 'S' setts or flags in the road, 'T' cycle track, 'P' paving (slabs, or the
// ground of a block of houses), 'I' a traffic island, 'G' anything else drawn (lawn, gravel), null nothing drawn
export const classAt=(at,x,z)=>{const g=at(x,z);if(!g)return null;const k=g[0];return k==='road'?'R':k==='stone'?'S':k==='track'?'T':k==='paving'?'P':g[1]>.0705&&g[1]<.0712?'I':'G';};
// Is a kerb between these two right? One side carriageway (asphalt or setts) or cycle track, the other not the same: asphalt
// against paving, track, setts or lawn, a track against its pavement, a sett street against its pavement or an island in it
// (scripts/kerb-rows.py's rule, with the sett streets that were asphalt when the rows were laid). Nothing drawn on one side
// (ground the surface data leaves out: the terrain shows there) is an edge too.
const DRIVEN={R:1,S:1,T:1};
export const kerbWorthy=(a,b)=>a!==b&&!!(DRIVEN[a]||DRIVEN[b]);
// The tabs in a row -> [{from, to (metres along the row), at: [x,z] the tab's middle, apex, out: [ux,uz] the way it points,
// chord, deep, ground: what lies in it + beyond its tip + behind where it left}], those that hold driven ground only
// things(x0,z0,x1,z1): the [x,z] of what stands in that box (signs, signals, bollards, lamps), or nothing known
export function tabsOf(row,at,L=LEVEL,things=null){
 const T=L.tab,out=[],n=row.length;if(!T||n<4)return out;
 const holds=(i,j)=>{if(!things)return false;let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;for(let q=i;q<=j;q++){x0=Math.min(x0,row[q][0]);x1=Math.max(x1,row[q][0]);z0=Math.min(z0,row[q][1]);z1=Math.max(z1,row[q][1]);}
  for(const [x,z] of things(x0-T.stand,z0-T.stand,x1+T.stand,z1+T.stand)||[]){let inside=false;for(let q=i,p=j;q<=j;p=q++){const a=row[q],b=row[p];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;}if(inside)return true; // in the tab's outline (closed across its gap)
   for(let q=i;q<j;q++){const a=row[q],b=row[q+1],l2=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l2));if(Math.hypot(a[0]+(b[0]-a[0])*t-x,a[1]+(b[1]-a[1])*t-z)<=T.stand)return true;}} // or on its line (a spur out and back)
  return false;};const cum=[0];for(let i=1;i<n;i++)cum.push(cum[i-1]+Math.hypot(row[i][0]-row[i-1][0],row[i][1]-row[i-1][1]));
 for(let i=0;i<n-3;){let best=null;
  for(let j=i+3;j<Math.min(n,i+T.points);j++){const path=cum[j]-cum[i],dx=row[j][0]-row[i][0],dz=row[j][1]-row[i][1],ch=Math.hypot(dx,dz);if(ch>T.chord||path<T.path||path<T.ratio*Math.max(ch,.3))continue;
   let dev=0,apex=null,along=0;for(let q=i+1;q<j;q++){const ex=row[q][0]-row[i][0],ez=row[q][1]-row[i][1],d=ch>.05?Math.abs(ex*dz-ez*dx)/ch:Math.hypot(ex,ez);if(d>dev){dev=d;apex=row[q];}
    if(ch>.05){const f=(ex*dx+ez*dz)/ch;along=Math.max(along,-f,f-ch);}} // how far it strays along the line of its gap: a row doubled back on itself for many metres is no tab
   if(apex&&dev>.2&&dev<=T.deep&&along<=T.along)best={i,j,ch,dev,apex};} // the longest stretch from here that is one
  if(!best){i++;continue;}
  const a=row[best.i],b=row[best.j],mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,c=(x,z)=>classAt(at,x,z);let ux,uz; // the way it points: square to the gap, to the side its tip is on (a spur out and back: along it)
  if(best.ch>.05){ux=-(b[1]-a[1])/best.ch;uz=(b[0]-a[0])/best.ch;if((best.apex[0]-mx)*ux+(best.apex[1]-mz)*uz<0){ux=-ux;uz=-uz;}}else{const d=Math.hypot(best.apex[0]-mx,best.apex[1]-mz);ux=(best.apex[0]-mx)/d;uz=(best.apex[1]-mz)/d;}
  const inside=c(mx+ux*best.dev/2,mz+uz*best.dev/2),beyond=c(mx+ux*(best.dev+T.out),mz+uz*(best.dev+T.out)),behind=c(mx-ux*best.dev/2,mz-uz*best.dev/2);
  if(DRIVEN[inside]&&DRIVEN[beyond]&&!holds(best.i,best.j))out.push({a,b,from:cum[best.i],to:cum[best.j],at:[mx+ux*best.dev/2,mz+uz*best.dev/2],apex:best.apex,out:[ux,uz],chord:best.ch,deep:best.dev,ground:inside+beyond+(behind||'-')});
  i=best.j;}
 return out;
}
// The samples along a row: where, whether a stone is right there, and what lies either side.
// `inside`: a failing sample with paving on both sides and carriageway or track a little further out on one side only (the
// row is its pavement's kerb, drawn a little inside it): the caller lays it unless another row has the edge (levelRows).
// Car-lane points that lie on stone, for sampleRow: lanePoints [[x,z],...] -> settLane(x,z,r): is one within r of the point?
export function settLanes(lanePoints,at,C=4){const g=new Map();for(const [x,z] of lanePoints){if(classAt(at,x,z)!=='S')continue;const k=Math.floor(x/C)+','+Math.floor(z/C);(g.get(k)||g.set(k,[]).get(k)).push(x,z);}
 return (x,z,r)=>{for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=g.get((Math.floor(x/C)+a)+','+(Math.floor(z/C)+b));if(l)for(let i=0;i<l.length;i+=2)if(Math.hypot(l[i]-x,l[i+1]-z)<r)return true;}return false;};}
export function sampleRow(row,at,L=LEVEL,things=null,settLane=null){
 const S=[],segs=[];let total=0;
 for(let i=0;i+1<row.length;i++){const a=row[i],b=row[i+1],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<1e-6){segs.push({a,b,len:0,from:total});continue;}
  const ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len,n=Math.max(1,Math.round(len/L.step));segs.push({a,b,len,from:total});
  for(let k=0;k<n;k++){const d=(k+.5)*len/n,x=a[0]+ux*d,z=a[1]+uz*d,across=[];for(let q=L.across.length-1;q>=0;q--)across.push(classAt(at,x+uz*L.across[q],z-ux*L.across[q]));for(const o of L.across)across.push(classAt(at,x-uz*o,z+ux*o)); // from one side over to the other
   let ok=false,pairAt=-1;for(let q=0;q+1<across.length&&!ok;q++)if(kerbWorthy(across[q],across[q+1])){ok=true;pairAt=q;}const m=L.across.length;
   if(ok&&(across[pairAt]==='T'||across[pairAt+1]==='T')&&across[pairAt]!==null&&across[pairAt+1]!==null){ // across a track's end? the track runs on square to the row
    const side=across[pairAt]==='T'?1:-1;let deep=true;for(let o=1;o<=L.end&&deep;o+=.5)deep=classAt(at,x+uz*o*side,z-ux*o*side)==='T';
    if(deep){const bx=x+uz*side,bz=z-ux*side;let run=0;for(const dir of [1,-1])for(let d=.5;d<=L.wide;d+=.5){if(classAt(at,bx+ux*d*dir,bz+uz*d*dir)==='T')run+=.5;else break;}if(run<L.wide)ok=false;}} // and is no wider than a track along the row (a wide track's side kerb has it running on both ways)
   let driven=false;if(ok&&settLane&&L.setts&&(across[pairAt]==='S'&&across[pairAt+1]==='R'||across[pairAt]==='R'&&across[pairAt+1]==='S')){ // asphalt against stone that cars drive on: one carriageway
    const side=across[pairAt]==='S'?1:-1,E=L.setts;for(let d=E.step;d<=E.reach&&!driven;d+=E.step){const px=x+uz*d*side,pz=z-ux*d*side;if(classAt(at,px,pz)!=='S'){if(d>E.gap)break;continue;}driven=settLane(px,pz,E.near);}
    if(driven)ok=false;}
   let inside=false;if(!ok&&across.every(c=>c==='P'||c==='I'||c==='G')){const driven=sd=>L.inside.some(o=>DRIVEN[classAt(at,x+uz*o*sd,z-ux*o*sd)]);inside=driven(1)!==driven(-1);}
   S.push({s:total+d,from:total+k*len/n,to:total+(k+1)*len/n,ok,inside,pair:driven?'R|S driven':[across[m-1]??'-',across[m]??'-'].sort().join('|'),x,z});}
  total+=len;}
 const tabs=tabsOf(row,at,L,things);for(const t of tabs)for(const q of S)if(q.s>t.from&&q.s<t.to){q.ok=false;q.inside=false;q.pair='tab';} // a tab is not laid
 return {S,segs,total,tabs};
}
// A sampled row cut to what is laid. -> {pieces: [[[x,z],...],...] (the row itself, in one piece, when nothing fails), spans: [[from, to] m along the row, ...] or null for the whole row, dropped: [{m, pair, at}]}
export function cutRow(row,{S,segs,total,tabs=[]},L=LEVEL){
 if(!S.length||S.every(q=>q.ok))return {pieces:[row],spans:null,dropped:[],total,chords:[]};
 // runs of failing samples; a short one between good stretches stays laid
 const runs=[];for(let i=0;i<S.length;){let j=i;while(j<S.length&&S[j].ok===S[i].ok)j++;runs.push({ok:S[i].ok,from:S[i].from,to:S[j-1].to,i,j});i=j;}
 for(const r of runs)if(!r.ok&&r.to-r.from<L.least&&r.from>1e-6&&r.to<total-1e-6)r.ok=true; // not at a row's end: a stub is short
 const good=[];for(const r of runs){if(!r.ok)continue;const last=good[good.length-1];if(last&&Math.abs(last.to-r.from)<1e-6)last.to=r.to;else good.push({from:r.from,to:r.to});}
 const dropped=[];for(const r of runs)if(!r.ok){const pairs={};for(let i=r.i;i<r.j;i++)pairs[S[i].pair]=(pairs[S[i].pair]||0)+1;const m=S[Math.floor((r.i+r.j-1)/2)];dropped.push({m:r.to-r.from,pair:Object.entries(pairs).sort((a,b)=>b[1]-a[1])[0][0],at:[m.x,m.z]});}
 const pointAt=d=>{for(const g of segs){if(g.len>0&&d<=g.from+g.len+1e-9){const t=Math.max(0,Math.min(1,(d-g.from)/g.len));return [g.a[0]+(g.b[0]-g.a[0])*t,g.a[1]+(g.b[1]-g.a[1])*t];}}return row[row.length-1];};
 const pieces=[],spans=[];for(const g of good){if(g.to-g.from<L.keep){dropped.push({m:g.to-g.from,pair:'short',at:pointAt((g.from+g.to)/2)});continue;}spans.push([g.from,g.to]);
  const p=[pointAt(g.from)];for(const sg of segs){const e=sg.from+sg.len;if(e>g.from+1e-6&&e<g.to-1e-6)p.push(sg.b);}p.push(pointAt(g.to));pieces.push(p);}
 // across a tab's gap the row runs straight on, where it is laid up to the tab on both sides
 const chords=[];for(const t of tabs)if(t.chord>=L.tab.bridge&&spans.some(q=>Math.abs(q[1]-t.from)<.006)&&spans.some(q=>Math.abs(q[0]-t.to)<.006))chords.push([t.a,t.b]);
 return {pieces,spans,dropped,total,chords};
}
// What stands where, for tabsOf: furniture.json's items in a grid -> things(x0,z0,x1,z1)
export function standingThings(items,C=8){const g=new Map();for(const it of items||[]){const k=Math.floor(it.x/C)+','+Math.floor(it.z/C);(g.get(k)||g.set(k,[]).get(k)).push([it.x,it.z]);}
 return (x0,z0,x1,z1)=>{const o=[];for(let a=Math.floor(x0/C);a<=Math.floor(x1/C);a++)for(let b=Math.floor(z0/C);b<=Math.floor(z1/C);b++)for(const p of g.get(a+','+b)||[])if(p[0]>=x0&&p[0]<=x1&&p[1]>=z0&&p[1]<=z1)o.push(p);return o;};}
// One row on its own (no other row to have the edge: a kerb a little inside its pavement stays)
export function levelRow(row,at,L=LEVEL,things=null,settLane=null){const q=sampleRow(row,at,L,things,settLane);for(const s of q.S)if(s.inside)s.ok=true;return cutRow(row,q,L);}
// All rows. rows: lists of [x,z] in the city pack's order. -> {file: {rows}, stats, list}
export function levelRows(rows,at,L=LEVEL,things=null,settLane=null){
 const out=[],by={},list=[],chords=[];let total=0,gone=0,kept=0;
 // a kerb a little inside its pavement is laid unless another row lies on that pavement's edge beside it (LEVEL.twin):
 // two rows a metre apart along one pavement, the inner one in the paving (Daniel's eighth picture of 25 Dec)
 const sampled=rows.map(row=>sampleRow(row,at,L,things,settLane)),C=2,cells=new Map();sampled.forEach((q,i)=>{for(const s of q.S)if(s.ok){const k=Math.floor(s.x/C)+','+Math.floor(s.z/C);(cells.get(k)||cells.set(k,[]).get(k)).push(s.x,s.z,i);}});
 const twin=(x,z,i)=>{for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=cells.get((Math.floor(x/C)+a)+','+(Math.floor(z/C)+b));if(l)for(let k=0;k<l.length;k+=3)if(l[k+2]!==i&&Math.hypot(l[k]-x,l[k+1]-z)<L.twin)return true;}return false;};
 sampled.forEach((q,i)=>{for(const s of q.S)if(s.inside&&!twin(s.x,s.z,i))s.ok=true;});
 rows.forEach((row,i)=>{const r=cutRow(row,sampled[i],L);total+=r.total||0;if(!r.spans)return;for(const c of r.chords)chords.push([c[0][0],c[0][1],c[1][0],c[1][1]].map(v=>Math.round(v*100)));out.push([i,...r.spans.flat().map(m=>Math.round(m*100))]);kept+=r.spans.length;
  for(const d of r.dropped){gone+=d.m;by[d.pair]=(by[d.pair]||0)+d.m;list.push({row:i,...d});}});
 const tabs=[];sampled.forEach((q,i)=>{for(const t of q.tabs)tabs.push({row:i,...t});});
 return {file:{rows:out,chords},stats:{rows:rows.length,changed:out.length,added:kept,km:total/1000,goneKm:gone/1000,by,tabs:tabs.length,chords:chords.length},list,tabs};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`,dir=`${root}/surfaces`;
 const gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
 const {expandCity}=await import('../src/city-pack.js'),{unpackRow,applyKerbJoins}=await import('../src/kerb-join.js');
 const joins=fs.existsSync(`${root}/kerb-joins.json`)?JSON.parse(fs.readFileSync(`${root}/kerb-joins.json`,'utf8')):null,packed=expandCity(JSON.parse(gz(`${root}/city.pack`))).kerbs||[],rows=applyKerbJoins(packed,joins).slice(0,packed.length).map(unpackRow);
 const cache=new Map(),load=k=>{if(!cache.has(k)){const f=`${dir}/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);};
 const things=fs.existsSync(`${root}/furniture.json`)?standingThings(JSON.parse(fs.readFileSync(`${root}/furniture.json`,'utf8')).items):null;
 const at=groundReader(load).at,lanePoints=[];{const {expandMobility}=await import('../src/mobility-pack.js'),{prepareGraph,routePoint}=await import('../src/mobility.js');
  for(const e of prepareGraph(expandMobility(JSON.parse(fs.readFileSync(`${root}/mobility.json`,'utf8'))).roads).edges){if(e.crossing)continue;for(const off of new Set([e.lane,...(e.laneOffsets||[])]))for(let d=.5;d<e.length;d+=1){const p=routePoint(e,d,off);lanePoints.push([p.x,p.z]);}}}
 const r=levelRows(rows,at,LEVEL,things,settLanes(lanePoints,at)),s=r.stats;
 console.log(`${city}: ${s.rows} rows, ${s.km.toFixed(1)} km; ${s.changed} rows change, ${s.goneKm.toFixed(2)} km ${WRITE?'not laid':'not to lay'} (${Object.entries(s.by).sort((a,b)=>b[1]-a[1]).map(([k,m])=>k+' '+(m/1000).toFixed(2)).join(', ')}), ${s.added} pieces stay of them; ${s.tabs} tabs, ${s.chords} of them bridged straight`);
 if(process.argv.includes('--list'))fs.writeFileSync('/tmp/kerb-level-list.json',JSON.stringify(r.list));
 if(WRITE){fs.writeFileSync(`${root}/kerb-level.json`,JSON.stringify({note:'Kerb rows that are not laid whole: [row in the city pack, from, to, from, to, ...], the stretches laid in centimetres along the row (none: not laid). A stone only where the ground changes across the row (scripts/kerb-level.mjs). chords: [x1, z1, x2, z2] in centimetres, a straight row laid across the gap of a tab that is not laid',...r.file}));console.log('written',`${root}/kerb-level.json`,fs.statSync(`${root}/kerb-level.json`).size,'bytes');}
}
