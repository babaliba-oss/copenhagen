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
// A stretch that fails for LEVEL.least metres or more is not laid; what is left of a row in pieces shorter than
// LEVEL.keep is not laid either.
//
//   node scripts/kerb-level.mjs [copenhagen] [--write] [--list]
//
// Written: kerb-level.json {rows: [[row, from, to, from, to, ...], ...]}: for each row that is not laid whole (its number
// in the city pack), the stretches of it that are laid, in whole centimetres along it; none: the row is not laid at all
// (src/kerb-join.js applyKerbLevel cuts the rows at the game's start).
// Run after anything that redraws the ground (after kerb-pads.mjs, which reads the rows as laid and so this file too).
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {groundReader} from './ground-paint.mjs';

export const LEVEL={step:.5,across:[.3,.6],least:1,keep:2,end:3,wide:5,inside:[.9,1.2,1.5],twin:1.6};
// What lies at a point: 'R' asphalt carriageway, 'S' setts or flags in the road, 'T' cycle track, 'P' paving (slabs, or the
// ground of a block of houses), 'I' a traffic island, 'G' anything else drawn (lawn, gravel), null nothing drawn
export const classAt=(at,x,z)=>{const g=at(x,z);if(!g)return null;const k=g[0];return k==='road'?'R':k==='stone'?'S':k==='track'?'T':k==='paving'?'P':g[1]>.0705&&g[1]<.0712?'I':'G';};
// Is a kerb between these two right? One side carriageway (asphalt or setts) or cycle track, the other not the same: asphalt
// against paving, track, setts or lawn, a track against its pavement, a sett street against its pavement or an island in it
// (scripts/kerb-rows.py's rule, with the sett streets that were asphalt when the rows were laid). Nothing drawn on one side
// (ground the surface data leaves out: the terrain shows there) is an edge too.
const DRIVEN={R:1,S:1,T:1};
export const kerbWorthy=(a,b)=>a!==b&&!!(DRIVEN[a]||DRIVEN[b]);
// The samples along a row: where, whether a stone is right there, and what lies either side.
// `inside`: a failing sample with paving on both sides and carriageway or track a little further out on one side only (the
// row is its pavement's kerb, drawn a little inside it): the caller lays it unless another row has the edge (levelRows).
export function sampleRow(row,at,L=LEVEL){
 const S=[],segs=[];let total=0;
 for(let i=0;i+1<row.length;i++){const a=row[i],b=row[i+1],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<1e-6){segs.push({a,b,len:0,from:total});continue;}
  const ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len,n=Math.max(1,Math.round(len/L.step));segs.push({a,b,len,from:total});
  for(let k=0;k<n;k++){const d=(k+.5)*len/n,x=a[0]+ux*d,z=a[1]+uz*d,across=[];for(let q=L.across.length-1;q>=0;q--)across.push(classAt(at,x+uz*L.across[q],z-ux*L.across[q]));for(const o of L.across)across.push(classAt(at,x-uz*o,z+ux*o)); // from one side over to the other
   let ok=false,pairAt=-1;for(let q=0;q+1<across.length&&!ok;q++)if(kerbWorthy(across[q],across[q+1])){ok=true;pairAt=q;}const m=L.across.length;
   if(ok&&(across[pairAt]==='T'||across[pairAt+1]==='T')&&across[pairAt]!==null&&across[pairAt+1]!==null){ // across a track's end? the track runs on square to the row
    const side=across[pairAt]==='T'?1:-1;let deep=true;for(let o=1;o<=L.end&&deep;o+=.5)deep=classAt(at,x+uz*o*side,z-ux*o*side)==='T';
    if(deep){const bx=x+uz*side,bz=z-ux*side;let run=0;for(const dir of [1,-1])for(let d=.5;d<=L.wide;d+=.5){if(classAt(at,bx+ux*d*dir,bz+uz*d*dir)==='T')run+=.5;else break;}if(run<L.wide)ok=false;}} // and is no wider than a track along the row (a wide track's side kerb has it running on both ways)
   let inside=false;if(!ok&&across.every(c=>c==='P'||c==='I'||c==='G')){const driven=sd=>L.inside.some(o=>DRIVEN[classAt(at,x+uz*o*sd,z-ux*o*sd)]);inside=driven(1)!==driven(-1);}
   S.push({s:total+d,from:total+k*len/n,to:total+(k+1)*len/n,ok,inside,pair:[across[m-1]??'-',across[m]??'-'].sort().join('|'),x,z});}
  total+=len;}
 return {S,segs,total};
}
// A sampled row cut to what is laid. -> {pieces: [[[x,z],...],...] (the row itself, in one piece, when nothing fails), spans: [[from, to] m along the row, ...] or null for the whole row, dropped: [{m, pair, at}]}
export function cutRow(row,{S,segs,total},L=LEVEL){
 if(!S.length||S.every(q=>q.ok))return {pieces:[row],spans:null,dropped:[],total};
 // runs of failing samples; a short one between good stretches stays laid
 const runs=[];for(let i=0;i<S.length;){let j=i;while(j<S.length&&S[j].ok===S[i].ok)j++;runs.push({ok:S[i].ok,from:S[i].from,to:S[j-1].to,i,j});i=j;}
 for(const r of runs)if(!r.ok&&r.to-r.from<L.least&&r.from>1e-6&&r.to<total-1e-6)r.ok=true; // not at a row's end: a stub is short
 const good=[];for(const r of runs){if(!r.ok)continue;const last=good[good.length-1];if(last&&Math.abs(last.to-r.from)<1e-6)last.to=r.to;else good.push({from:r.from,to:r.to});}
 const dropped=[];for(const r of runs)if(!r.ok){const pairs={};for(let i=r.i;i<r.j;i++)pairs[S[i].pair]=(pairs[S[i].pair]||0)+1;const m=S[Math.floor((r.i+r.j-1)/2)];dropped.push({m:r.to-r.from,pair:Object.entries(pairs).sort((a,b)=>b[1]-a[1])[0][0],at:[m.x,m.z]});}
 const pointAt=d=>{for(const g of segs){if(g.len>0&&d<=g.from+g.len+1e-9){const t=Math.max(0,Math.min(1,(d-g.from)/g.len));return [g.a[0]+(g.b[0]-g.a[0])*t,g.a[1]+(g.b[1]-g.a[1])*t];}}return row[row.length-1];};
 const pieces=[],spans=[];for(const g of good){if(g.to-g.from<L.keep){dropped.push({m:g.to-g.from,pair:'short',at:pointAt((g.from+g.to)/2)});continue;}spans.push([g.from,g.to]);
  const p=[pointAt(g.from)];for(const sg of segs){const e=sg.from+sg.len;if(e>g.from+1e-6&&e<g.to-1e-6)p.push(sg.b);}p.push(pointAt(g.to));pieces.push(p);}
 return {pieces,spans,dropped,total};
}
// One row on its own (no other row to have the edge: a kerb a little inside its pavement stays)
export function levelRow(row,at,L=LEVEL){const q=sampleRow(row,at,L);for(const s of q.S)if(s.inside)s.ok=true;return cutRow(row,q,L);}
// All rows. rows: lists of [x,z] in the city pack's order. -> {file: {rows}, stats, list}
export function levelRows(rows,at,L=LEVEL){
 const out=[],by={},list=[];let total=0,gone=0,kept=0;
 // a kerb a little inside its pavement is laid unless another row lies on that pavement's edge beside it (LEVEL.twin):
 // two rows a metre apart along one pavement, the inner one in the paving (Daniel's eighth picture of 25 Dec)
 const sampled=rows.map(row=>sampleRow(row,at,L)),C=2,cells=new Map();sampled.forEach((q,i)=>{for(const s of q.S)if(s.ok){const k=Math.floor(s.x/C)+','+Math.floor(s.z/C);(cells.get(k)||cells.set(k,[]).get(k)).push(s.x,s.z,i);}});
 const twin=(x,z,i)=>{for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=cells.get((Math.floor(x/C)+a)+','+(Math.floor(z/C)+b));if(l)for(let k=0;k<l.length;k+=3)if(l[k+2]!==i&&Math.hypot(l[k]-x,l[k+1]-z)<L.twin)return true;}return false;};
 sampled.forEach((q,i)=>{for(const s of q.S)if(s.inside&&!twin(s.x,s.z,i))s.ok=true;});
 rows.forEach((row,i)=>{const r=cutRow(row,sampled[i],L);total+=r.total||0;if(!r.spans)return;out.push([i,...r.spans.flat().map(m=>Math.round(m*100))]);kept+=r.spans.length;
  for(const d of r.dropped){gone+=d.m;by[d.pair]=(by[d.pair]||0)+d.m;list.push({row:i,...d});}});
 return {file:{rows:out},stats:{rows:rows.length,changed:out.length,added:kept,km:total/1000,goneKm:gone/1000,by},list};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`,dir=`${root}/surfaces`;
 const gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
 const {expandCity}=await import('../src/city-pack.js'),{unpackRow,applyKerbJoins}=await import('../src/kerb-join.js');
 const joins=fs.existsSync(`${root}/kerb-joins.json`)?JSON.parse(fs.readFileSync(`${root}/kerb-joins.json`,'utf8')):null,packed=expandCity(JSON.parse(gz(`${root}/city.pack`))).kerbs||[],rows=applyKerbJoins(packed,joins).slice(0,packed.length).map(unpackRow);
 const cache=new Map(),load=k=>{if(!cache.has(k)){const f=`${dir}/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);};
 const r=levelRows(rows,groundReader(load).at),s=r.stats;
 console.log(`${city}: ${s.rows} rows, ${s.km.toFixed(1)} km; ${s.changed} rows change, ${s.goneKm.toFixed(2)} km ${WRITE?'not laid':'not to lay'} (${Object.entries(s.by).sort((a,b)=>b[1]-a[1]).map(([k,m])=>k+' '+(m/1000).toFixed(2)).join(', ')}), ${s.added} pieces stay of them`);
 if(process.argv.includes('--list'))fs.writeFileSync('/tmp/kerb-level-list.json',JSON.stringify(r.list));
 if(WRITE){fs.writeFileSync(`${root}/kerb-level.json`,JSON.stringify({note:'Kerb rows that are not laid whole: [row in the city pack, from, to, from, to, ...], the stretches laid in centimetres along the row (none: not laid). A stone only where the ground changes across the row (scripts/kerb-level.mjs)',...r.file}));console.log('written',`${root}/kerb-level.json`,fs.statSync(`${root}/kerb-level.json`).size,'bytes');}
}
