#!/usr/bin/env node
// The ground agrees with the kerb where two rows were joined (src/kerb-join.js).
//
// A piece laid between two rows' ends is a new stretch of kerb line, and the drawn ground was not made for it: the old
// edge between paving and carriageway zig-zags under it or lies a metre to one side. Daniel on the first joined corner
// (832,-594, 25 Dec): "it's still patchy too". Along every such piece of SIDES.least and more, in a band of up to
// SIDES.deep on either side (2 m was tried first: it cut pavement that reaches across a road into pieces):
//   on the road's side     paving becomes the road that lies there (the carriageway, or the cycle track)
//   on the paving's side   asphalt becomes the paving that lies there
// Only triangles that show are turned (the ground lies in layers: carriageway over slabs, pavement over carriageway).
// Which side is the road's is read from the ground beside the two rows the piece joins, SIDES.back before each end:
// where a kerb row lies, the ground differs across it. A piece whose sides do not say so clearly is left alone.
// Triangles are parted along the piece and the band's edges (scripts/ground-paint.mjs); what shares an edge with a
// parted one is mended (kerb-pads' mend). Islands, lawns, setts, stone flags and paint are never turned.
//
// Run after scripts/kerb-join.mjs and before scripts/kerb-pads.mjs and scripts/stone-strips.mjs.
//   node scripts/kerb-sides.mjs copenhagen            what it would do
//   node scripts/kerb-sides.mjs copenhagen --write
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {paintConvex,groundReader,kind,TILE} from './ground-paint.mjs';import {mend} from './kerb-pads.mjs';
export {kind};

export const SIDES={least:.5,deep:1.2,off:.6,back:.9,clear:.7};

// tiles: key => Float32Array|null (get), set(key,array); pieces: [[[x,z],...], ...] (the joined rows' added pieces).
export function kerbSides(get,set,pieces,S=SIDES){
 const key=(x,z)=>Math.floor(x/TILE)+'_'+Math.floor(z/TILE),{at}=groundReader(get); // the ground as it was before any of this run's painting (the sides are all read first, then it is painted)
 let done=0,skipped=0,tris=0,m2=0;const fresh=new Map(),touched=new Set(),jobs=[];
 for(const P of pieces){let len=0;for(let i=1;i<P.length;i++)len+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);if(len<S.least||P.length<2)continue;
  // the two rows it joins run on from its ends: the ground beside them, S.back beyond each end, S.off to either side
  const ends=[[P[0],P[1]],[P[P.length-1],P[P.length-2]]],votes=[0,0],ref=[null,null]; // side 0: left of the piece's direction, side 1: right
  for(const [e,q] of ends){const l=Math.hypot(e[0]-q[0],e[1]-q[1])||1,dx=(e[0]-q[0])/l,dz=(e[1]-q[1])/l,bx=e[0]+dx*S.back,bz=e[1]+dz*S.back,nx=-dz,nz=dx,first=e===P[0]; // the normal (-dz,dx) is on the left of the direction (dx,dz)
   for(const sgn of [1,-1]){const g=at(bx+nx*S.off*sgn,bz+nz*S.off*sgn);if(!g)continue;const leftOfPiece=first?sgn<0:sgn>0,side=leftOfPiece?0:1; // at the first end the direction points back along the piece
    if(g[0]==='road'||g[0]==='track'||g[0]==='stone'){votes[side]++;if(g[0]!=='stone')ref[side]??=g;}else if(g[0]==='paving'){votes[side]--;}}}
  // clear: one side is road at both ends and the other is not
  const road=votes[0]>=2&&votes[1]<=0?0:votes[1]>=2&&votes[0]<=0?1:-1;if(road<0||!ref[road]){skipped++;continue;}
  const paving=(()=>{for(const [e,q] of ends){const l=Math.hypot(e[0]-q[0],e[1]-q[1])||1,dx=(e[0]-q[0])/l,dz=(e[1]-q[1])/l,first=e===P[0],sgn=(road===0?-1:1)*(first?-1:1),g=at(e[0]+dx*S.back-dz*S.off*sgn,e[1]+dz*S.back+dx*S.off*sgn);if(g&&g[0]==='paving')return g;}return null;})();
  jobs.push({P,road,ref:ref[road],paving,deep:Math.min(S.deep,Math.max(S.clear,len))});}
 const list=[];for(const {P,road,ref:roadRef,paving,deep} of jobs){let did=false;const before=m2;
  for(let i=0;i+1<P.length;i++){const a=P[i],b=P[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.02)continue;const nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l; // left of a->b
   for(const [side,want] of [[road,'road'],[1-road,'paving']]){const to=want==='road'?roadRef:paving;if(!to)continue;const s=side===0?1:-1,quad=[a,b,[b[0]+nx*deep*s,b[1]+nz*deep*s],[a[0]+nx*deep*s,a[1]+nz*deep*s]];
    const keys=new Set(quad.map(p=>key(p[0],p[1])));for(const k of keys){const arr=get(k);if(!arr)continue;
     const r=paintConvex(arr,quad,(t,j,part)=>{const kd=kind(t[j+1],t[j+3]);if(kd!==(want==='road'?'paving':'road'))return null;let cx=0,cz=0;for(const q of part){cx+=q[0];cz+=q[1];}const seen=at(cx/part.length,cz/part.length);return seen&&Math.abs(seen[1]-t[j+1])<1e-6?[to[1],to[2],to[3],to[4]]:null;}); // only what shows: the ground lies in layers, and what is under another triangle is left as it is
     if(r.painted){set(k,r.array);touched.add(k);tris+=r.painted;m2+=r.m2;did=true;if(r.fresh.length){let f=fresh.get(k);if(!f)fresh.set(k,f=[]);f.push(...r.fresh);}}}}}
  if(did){done++;list.push([+P[0][0].toFixed(1),+P[0][1].toFixed(1),+(m2-before).toFixed(2)]);}}
 // triangles that share an edge with a parted one, in the tile and the eight round it
 let mended=0;for(const [k,pts] of fresh){const [kx,kz]=k.split('_').map(Number);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const kk=(kx+i)+'_'+(kz+j),a=get(kk);if(!a)continue;const b=mend(a,pts);if(b){mended+=(b.length-a.length)/18;set(kk,b);touched.add(kk);}}}
 return {done,skipped,tris,m2,mended,tiles:touched,list};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`,dir=process.env.SIDES_DIR||`${root}/surfaces`,outDir=process.env.SIDES_OUT||dir;
 const {unpackRow}=await import('../src/kerb-join.js');const gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
 const cache=new Map(),get=k=>{if(!cache.has(k)){const f=`${dir}/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);},set=(k,a)=>cache.set(k,a);
 const pieces=(JSON.parse(fs.readFileSync(`${root}/kerb-joins.json`,'utf8')).add||[]).map(unpackRow); // the pieces as the game lays them
 const only=process.env.SIDES_NEAR?process.env.SIDES_NEAR.split(',').map(Number):null,list=only?pieces.filter(p=>Math.hypot(p[0][0]-only[0],p[0][1]-only[1])<only[2]):pieces;
 const r=kerbSides(get,set,list);
 console.log(`${city}: ${list.length} pieces laid between kerb rows; the ground made to agree along ${r.done} (${r.skipped} left alone: their sides do not say which is the road's); ${r.tris} triangles, ${Math.round(r.m2)} m2 ${WRITE?'turned':'to turn'}, ${r.mended} more made beside them, in ${r.tiles.size} tiles`);
 if(process.argv.includes('--list'))console.log(r.list.sort((a,b)=>b[2]-a[2]).slice(0,30).map(p=>`${p[0]},${p[1]}: ${p[2]} m2`).join('\n'),'\n',JSON.stringify([.25,.5,1,2,4].map(v=>[v,r.list.filter(p=>p[2]>=v).length])));
 if(WRITE||process.env.SIDES_OUT){fs.mkdirSync(outDir,{recursive:true});for(const k of r.tiles){const a=cache.get(k);fs.writeFileSync(`${outDir}/${k}.bin.pack`,zlib.gzipSync(Buffer.from(a.buffer,a.byteOffset,a.byteLength),{level:9}));}}
}
