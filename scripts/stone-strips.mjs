#!/usr/bin/env node
// Asphalt-coloured strips in stone-paved streets take the stone's colour.
// The carriageway strips at 6.8 cm (kk-kerbs.py: out to the kerb under the mapped carriageway at 7 cm; kerb-fit.py's cuts
// at 6.795 cm) are asphalt-coloured in places where the carriageway mapped beside them is setts. There they show between
// the setts and the kerb as dark strips and patches: 242 patches of 3 m2 and more, and the island at 1370,-933 sat in a dark
// frame (2026-12-24). A strip triangle is recoloured when it shows (nothing at 7 cm and no island over some of it) and,
// for VOTE and more of where it shows, of the carriageway within REACH m STONE and more is setts mapped at 7 cm and
// under ASPHALT is asphalt
// mapped at 7 cm: a narrow strip in a stone street. A street half asphalt keeps its asphalt strip, and so does a wide
// asphalt-coloured piece (the city's own word on that street). Only the colour of those triangles changes; the tiles
// keep their order.
//
//   node scripts/stone-strips.mjs copenhagen [--write]     (after kerb-fit.py and any step that rewrites the 6.8 cm strips)
import fs from 'node:fs';import zlib from 'node:zlib';
export const TILE=300,CELL=.5,MARGIN=6,REACH=3.5,STONE=.6,ASPHALT=.05,VOTE=.4; // VOTE: the share of a triangle's showing cells that must lie in stone (a kerbed median 3 to 5 m wide in a street of setts: 45%)
const ASPH=[0x48,0x56,0x50],SETT=[0x67,0x65,0x57],is=(a,i,c)=>Math.abs(a[i+3]*255-c[0])<2&&Math.abs(a[i+4]*255-c[1])<2&&Math.abs(a[i+5]*255-c[2])<2;
const low=y=>y>=.0675&&y<.0685,road=y=>y>=.0675&&y<=.0725,island=y=>Math.abs(y-.0709)<=3e-5; // an island (7.09 cm) covers what lies under it and is no carriageway
// load(key) -> Float32Array (18 floats a triangle: x,y,z,r,g,b three times) or null. Returns the tiles that changed.
export function stoneStrips(load,keys){
 const N=Math.round((TILE+2*MARGIN)/CELL),W=Math.round(REACH/CELL),changed=new Map(),shownIn=new Map();let tris=0,area=0,shown=0,stone=null;
 for(const key of keys){const [kx,kz]=key.split('_').map(Number),x0=kx*TILE-MARGIN,z0=kz*TILE-MARGIN,top=new Float32Array(N*N).fill(-1),cls=new Uint8Array(N*N);let any=false;
  const cells=(a,i,fn)=>{const ax=a[i],az=a[i+2],bx=a[i+6],bz=a[i+8],cx=a[i+12],cz=a[i+14],d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-12)return;
   const x1=Math.max(0,Math.floor((Math.min(ax,bx,cx)-x0)/CELL)),x2=Math.min(N-1,Math.ceil((Math.max(ax,bx,cx)-x0)/CELL)),z1=Math.max(0,Math.floor((Math.min(az,bz,cz)-z0)/CELL)),z2=Math.min(N-1,Math.ceil((Math.max(az,bz,cz)-z0)/CELL));
   for(let gz=z1;gz<=z2;gz++)for(let gx=x1;gx<=x2;gx++){const px=x0+(gx+.5)*CELL,pz=z0+(gz+.5)*CELL,u=((bz-cz)*(px-cx)+(cx-bx)*(pz-cz))/d,v=((cz-az)*(px-cx)+(ax-cx)*(pz-cz))/d;if(u>=0&&v>=0&&u+v<=1)fn(gz*N+gx);}};
  // what lies on top of the carriageway, cell by cell: 1 asphalt at 7 cm, 2 setts at 7 cm, 3 an asphalt-coloured strip, 4 anything else, 5 an island,
  // 6 a strip in the stone's colour (one this script recoloured: it says nothing about its street, or the colour would spread from strip to strip)
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const a=load((kx+dx)+'_'+(kz+dz));if(!a)continue;
   for(let i=0;i+17<a.length;i+=18){const y=a[i+1];if(!road(y))continue;const c=island(y)?5:is(a,i,SETT)?(low(y)?6:2):is(a,i,ASPH)?(low(y)?3:1):4;if(c===2){any=true;stone=stone||[a[i+3],a[i+4],a[i+5]];}cells(a,i,k=>{if(y>top[k]){top[k]=y;cls[k]=c;}});}}
  if(!any)continue;
  const inStone=k=>{const gx=k%N,gz=(k-gx)/N;if(gx<W||gz<W||gx>=N-W||gz>=N-W)return false;let s=0,as=0,r=0;for(let j=-W;j<=W;j++)for(let i=-W;i<=W;i++){const q=cls[(gz+j)*N+gx+i];if(!q||q===5)continue;r++;if(q===2)s++;else if(q===1)as++;}return r>40&&s/r>=STONE&&as/r<ASPHALT;}; // the strips count as carriageway that is not setts: a wide asphalt-coloured piece is the city's own word on that street and stays
  const a=load(key);let out=null;
  for(let i=0;i+17<a.length;i+=18){if(!low(a[i+1])||!is(a,i,ASPH))continue;let shows=0,stony=0;cells(a,i,k=>{if(cls[k]===3&&top[k]===a[i+1]){shows++;if(inStone(k))stony++;}});
   if(!shows||stony<VOTE*shows)continue;out=out||new Float32Array(a);for(const o of [3,9,15]){out[i+o]=stone[0];out[i+o+1]=stone[1];out[i+o+2]=stone[2];}
   tris++;shown+=shows*CELL*CELL;shownIn.set(key,(shownIn.get(key)||0)+shows*CELL*CELL);area+=Math.abs((a[i+6]-a[i])*(a[i+14]-a[i+2])-(a[i+12]-a[i])*(a[i+8]-a[i+2]))/2;}
  if(out)changed.set(key,out);}
 return {changed,tris,area,shown,shownIn}; // shown: m2 of them that were to be seen
}
if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].split('/').pop())){
 const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write'),dir=`public/cities/${city}/surfaces`,cache=new Map();
 const load=k=>{if(!cache.has(k)){const f=`${dir}/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);if(cache.size>80)cache.delete(cache.keys().next().value);}return cache.get(k);};
 const keys=fs.readdirSync(dir).filter(f=>f.endsWith('.bin.pack')).map(f=>f.replace('.bin.pack','')).sort(),r=stoneStrips(load,keys);
 console.log(`${city}: ${r.tris} asphalt-coloured strip triangles show in stone carriageway, ${Math.round(r.shown)} m2 of them to be seen, in ${r.changed.size} tiles${WRITE?': recoloured':''}`);
 if(process.argv.includes('--list'))console.log([...r.shownIn].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([k,v])=>`${k}: ${Math.round(v)} m2`).join('\n'));
 if(WRITE)for(const [k,a] of r.changed)fs.writeFileSync(`${dir}/${k}.bin.pack`,zlib.gzipSync(Buffer.from(a.buffer,a.byteOffset,a.byteLength),{level:9}));
}
