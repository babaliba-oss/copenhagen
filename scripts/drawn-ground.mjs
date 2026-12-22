// What the game draws on the ground at a point of a city, read from its surface tiles (public/cities/<city>/surfaces):
// 'road' (asphalt or setts of the carriageway), 'track' (cycle track), 'green' (lawn, park ground), 'house' (the ground
// under a house), 'paving' (anything else drawn: slabs, gravel, islands) or 'none'.
// The same reading as scripts/ground_raster.py (bridge decks left out, the topmost surface counts), a point at a time.
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
const lin=h=>[0,2,4].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;}),TRACK=lin('c8b8a5');
export function drawnGround(dir){
 // Triangles by 4 m cell (a triangle in every cell its box touches), filled a tile at a time as points come near it.
 const CELL=4,cells=new Map(),loaded=new Set(),load=(kx,kz)=>{const key=`${kx}_${kz}`;if(loaded.has(key))return;loaded.add(key);let b;try{b=readFileSync(`${dir}/surfaces/${key}.bin.pack`);}catch(e){if(e.code==='ENOENT')return;throw e;}
  if(b[0]===31&&b[1]===139)b=gunzipSync(b);const a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
  for(let k=0;k+17<a.length;k+=18){if(Math.abs(a[k+1]-.095)<1e-4)continue;const x0=Math.floor(Math.min(a[k],a[k+6],a[k+12])/CELL),x1=Math.floor(Math.max(a[k],a[k+6],a[k+12])/CELL),z0=Math.floor(Math.min(a[k+2],a[k+8],a[k+14])/CELL),z1=Math.floor(Math.max(a[k+2],a[k+8],a[k+14])/CELL);
   for(let cx=x0;cx<=x1;cx++)for(let cz=z0;cz<=z1;cz++){const c=cx+','+cz;let l=cells.get(c);if(!l)cells.set(c,l=[]);l.push(a,k);}}};
 const top=(x,z)=>{const kx=Math.floor(x/300),kz=Math.floor(z/300);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)load(kx+i,kz+j);
  const l=cells.get(Math.floor(x/CELL)+','+Math.floor(z/CELL));if(!l)return null;let best=null;
  for(let q=0;q<l.length;q+=2){const a=l[q],k=l[q+1],y=a[k+1];if(best&&y<=best[0])continue;const ax=a[k],az=a[k+2],bx=a[k+6],bz=a[k+8],cx=a[k+12],cz=a[k+14],d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz),u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d;if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)best=[y,a[k+3],a[k+4],a[k+5]];}
  return best;};
 return (x,z)=>{const t=top(x,z);if(!t)return 'none';if(t[0]<.04)return 'green';if(t[0]>.08)return 'house';if(t[0]>.049&&t[0]<.0525&&[0,1,2].every(i=>Math.abs(t[1+i]-TRACK[i])<2e-3))return 'track';if(t[0]>.065&&t[0]<.075&&(t[1]<.55||t[0]>.0715))return 'road';return 'paving';};
}
