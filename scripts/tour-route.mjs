#!/usr/bin/env node
// The tour boats' loop stays on the water.
// boats.py snaps the loop's waypoints to open water and joins them with straight legs. 1,498 m of the 5,593 m ran over
// land: the boats sailed across the quay at 1475,-1150 past a building's roof, and over a road beside the car
// (2026-12-25, seen in the coverage drive's frames). Here every leg that leaves the water, or comes within CLEAR m of
// land, is replaced by the shortest way through the mapped water that keeps CLEAR m off the land (A* on a CELL m
// raster, dearer close to the land so the boat holds the middle of a channel), then pulled straight wherever the
// straight line is clear. Where no way that clear exists (a narrow canal) half the distance is tried, then any water.
// A leg that stays on the water and KEEP m off the land is left as it is, so a second run changes nothing. A short trip
// into a dead end and straight back out is cut (SPUR, SPUR_MAX), with the waypoint at its end.
//
//   node scripts/tour-route.mjs copenhagen [--write]     (after boats.py)
import fs from 'node:fs';import zlib from 'node:zlib';
export const CELL=2,CLEAR=8,KEEP=3,SPUR=.35,SPUR_MAX=80,MARGIN=300;
// wet(x,z) -> true on water. Returns the new loop and how much of the old and the new one lies off the water.
export function routeOnWater(route,wet,{cell=CELL,clear=CLEAR,keep=KEEP,margin=MARGIN}={}){
 const xs=route.map(p=>p[0]),zs=route.map(p=>p[1]),x0=Math.min(...xs)-margin,z0=Math.min(...zs)-margin,W=Math.ceil((Math.max(...xs)+margin-x0)/cell),H=Math.ceil((Math.max(...zs)+margin-z0)/cell);
 const water=new Uint8Array(W*H);for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(wet(x0+(i+.5)*cell,z0+(j+.5)*cell))water[j*W+i]=1;
 // cells to the nearest land, two sweeps (3-4 chamfer, in thirds of a cell)
 const far=new Uint16Array(W*H);for(let q=0;q<W*H;q++)far[q]=water[q]?60000:0;
 const sweep=(q,i,j,di,dj,c)=>{const x=i+di,y=j+dj;if(x<0||y<0||x>=W||y>=H){if(far[q]>c)far[q]=c;return;}const v=far[y*W+x]+c;if(v<far[q])far[q]=v;}; // the edge of the raster counts as land
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const q=j*W+i;if(!far[q])continue;sweep(q,i,j,-1,0,3);sweep(q,i,j,0,-1,3);sweep(q,i,j,-1,-1,4);sweep(q,i,j,1,-1,4);}
 for(let j=H-1;j>=0;j--)for(let i=W-1;i>=0;i--){const q=j*W+i;if(!far[q])continue;sweep(q,i,j,1,0,3);sweep(q,i,j,0,1,3);sweep(q,i,j,1,1,4);sweep(q,i,j,-1,1,4);}
 const off=q=>far[q]*cell/3,cellOf=(x,z)=>{const i=Math.floor((x-x0)/cell),j=Math.floor((z-z0)/cell);return i<0||j<0||i>=W||j>=H?-1:j*W+i;},mid=q=>[x0+(q%W+.5)*cell,z0+(Math.floor(q/W)+.5)*cell];
 const open=(x,z,c)=>{const q=cellOf(x,z);return q>=0&&water[q]&&off(q)>=c;};
 const sight=(a,b,c)=>{const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(cell/2)));for(let k=0;k<=n;k++)if(!open(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,c))return false;return true;};
 const dryOf=r=>{let d=0;const p=[...r,r[0]];for(let i=0;i+1<p.length;i++){const L=Math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]),n=Math.max(1,Math.ceil(L));for(let k=0;k<n;k++)if(!wet(p[i][0]+(p[i+1][0]-p[i][0])*(k+.5)/n,p[i][1]+(p[i+1][1]-p[i][1])*(k+.5)/n))d+=L/n;}return d;};
 // A* from cell to cell over water at least c m off the land
 const g=new Float32Array(W*H),came=new Int32Array(W*H),stamp=new Int32Array(W*H);let run=0;
 const path=(from,to,c)=>{run++;const heap=[],push=(q,f)=>{heap.push([f,q]);let k=heap.length-1;while(k>0){const p=(k-1)>>1;if(heap[p][0]<=heap[k][0])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p;}},
   pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let k=0;for(;;){const l=2*k+1,r=l+1;let m=k;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===k)break;[heap[m],heap[k]]=[heap[k],heap[m]];k=m;}}return top;};
  const ti=to%W,tj=Math.floor(to/W),h=q=>Math.hypot(q%W-ti,Math.floor(q/W)-tj);g[from]=0;stamp[from]=run;came[from]=-1;push(from,h(from));
  while(heap.length){const [f,q]=pop();if(q===to){const out=[];for(let p=q;p>=0;p=came[p])out.push(p);return out.reverse();}if(f>g[q]+h(q)+1e-6)continue;const i=q%W,j=Math.floor(q/W);
   for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){if(!di&&!dj)continue;const x=i+di,y=j+dj;if(x<0||y<0||x>=W||y>=H)continue;const p=y*W+x;if(!water[p]||off(p)<c&&p!==to)continue;
    const near=Math.max(0,1-off(p)/(3*clear)),cost=g[q]+Math.hypot(di,dj)*(1+2*near);if(stamp[p]===run&&g[p]<=cost)continue;g[p]=cost;stamp[p]=run;came[p]=q;push(p,cost+h(p));}}
  return null;};
 // a waypoint's cell, or the nearest one that clear within 60 m
 const seat=(p,c)=>{const q=cellOf(p[0],p[1]);if(q>=0&&water[q]&&off(q)>=c)return q;let best=-1,bd=60;const r=Math.ceil(60/cell),i0=Math.floor((p[0]-x0)/cell),j0=Math.floor((p[1]-z0)/cell);
  for(let j=Math.max(0,j0-r);j<=Math.min(H-1,j0+r);j++)for(let i=Math.max(0,i0-r);i<=Math.min(W-1,i0+r);i++){const k=j*W+i;if(!water[k]||off(k)<c)continue;const d=Math.hypot(i-i0,j-j0)*cell;if(d<bd){bd=d;best=k;}}return best;};
 const out=[];let rerouted=0,narrow=0,failed=0;
 for(let n=0;n<route.length;n++){const a=route[n],b=route[(n+1)%route.length];out.push(a);if(sight(a,b,keep))continue;
  let cells=null,c=clear;for(const tryC of [clear,clear/2,0]){const s=seat(a,tryC),e=seat(b,tryC);if(s<0||e<0)continue;cells=path(s,e,tryC);if(cells){c=tryC;break;}}
  if(!cells){failed++;continue;}rerouted++;if(c<clear)narrow++;
  // pulled straight: from each point the furthest one in sight
  const pts=[a,...cells.filter((q,i)=>i%3===0||i===cells.length-1).map(mid),b];let k=0;while(k<pts.length-1){let reach=k+1;for(let m=pts.length-1;m>k+1;m--)if(sight(pts[k],pts[m],c)){reach=m;break;}if(reach<pts.length-1)out.push(pts[reach].map(v=>Math.round(v*10)/10));k=reach;}}
 // no short trip into a dead end and straight back out of it: a point up to SPUR_MAX m from its neighbours, which lie much
 // closer to each other than to it, goes when the water between them is open (the loop's north end lay in a basin behind
 // the quay, 68 m in and out; a waypoint 2 m off its seat). The loop's long ways out and back stay. Then points that coincide.
 const D=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1]);let cut=0;
 for(let again=true;again&&out.length>4;){again=false;
  for(let i=0;i<out.length;i++){const p=out[(i+out.length-1)%out.length],q=out[i],n=out[(i+1)%out.length],d=D(p,n);if(D(p,q)<.5){out.splice(i,1);again=true;break;}
   const m=Math.min(D(p,q),D(q,n));if(m<=SPUR_MAX&&d<SPUR*m&&(d<.5||sight(p,n,0))){out.splice(i,1);cut++;again=true;break;}}}
 return {route:out,before:dryOf(route),after:dryOf(out),rerouted,narrow,failed,cut};
}
if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].split('/').pop())){
 const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`;
 const {expandCity}=await import('../src/city-pack.js'),{inWaterPolygons}=await import('../src/geo.js');
 const water=expandCity(JSON.parse(zlib.gunzipSync(fs.readFileSync(`${root}/city.pack`)))).water||[],text=fs.readFileSync(`${root}/boats.json`,'utf8'),boats=JSON.parse(text),len=r=>r.reduce((s,p,i)=>s+Math.hypot(r[(i+1)%r.length][0]-p[0],r[(i+1)%r.length][1]-p[1]),0);
 boats.routes=boats.routes.map((r,i)=>{const t=routeOnWater(r,(x,z)=>inWaterPolygons(water,x,z));
  console.log(`${city} loop ${i}: ${r.length} points, ${Math.round(len(r))} m, ${Math.round(t.before)} m off the water -> ${t.route.length} points, ${Math.round(len(t.route))} m, ${Math.round(t.after)} m off the water (${t.rerouted} legs led round, ${t.narrow} of them closer than ${CLEAR} m to land, ${t.failed} with no way through, ${t.cut} dead ends cut)`);return t.route;});
 // only the loops are written anew, the way boats.py writes them (668.0, not 668): the rest of the file stays as it is
 if(WRITE){const at=text.lastIndexOf('"routes":'),num=v=>Number.isInteger(v)?v+'.0':String(v);if(at<0||!/^"routes":\[.*\]\}\s*$/s.test(text.slice(at)))throw new Error('boats.json: the loops are not its last entry');
  fs.writeFileSync(`${root}/boats.json`,text.slice(0,at)+'"routes":['+boats.routes.map(r=>'['+r.map(p=>'['+num(p[0])+','+num(p[1])+']').join(',')+']').join(',')+']}'+(text.endsWith('\n')?'\n':''));}
}
