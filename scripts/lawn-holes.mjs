#!/usr/bin/env node
// Lawns the city's surface map leaves out.
//
// The ground tiles come from the municipality's map of street surfaces (kk-surfaces.py). Where it maps nothing and no
// park is drawn, the game lays its own ground, and in the city that is paving (main-ground.js URBAN_GROUND). The drill
// ground of the Life Guards' barracks by Rosenborg (Rosenborg Eksercerplads) is such a hole: state land inside the
// service road's loop, a lawn of about a hectare, drawn as a plain of slabs. Daniel, walking it on 25 Dec: "for kings
// castle nearby, in reality there are military barracks there and it's a park not concrete...".
//
// HOLES names the places that were looked up (aerial views and Street View; nothing is copied from them). For each, the
// outline is the game's own: the hole in the mapped ground that holds the seed point, grown from it over CELL squares
// where no ground is mapped and no house or water lies, traced, straightened (SIMPLIFY) and grown a little (GROW). A hole larger than the
// place's `most` is not written (the seed leaked into the open). The result goes to landcover.json, which the game
// draws as lawn (src/landcover.js).
//
// GeoDanmark's spring orthophoto of 2026 shows a building site on this lawn (sheds, an excavation). The game draws the
// lawn, which is what the place is and what the service road and its kerbs were laid round.
//
//   node scripts/lawn-holes.mjs copenhagen            what it would write
//   node scripts/lawn-holes.mjs copenhagen --write    public/cities/copenhagen/landcover.json
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {groundReader} from './ground-paint.mjs';import {inset} from './station-structures.mjs';

export const HOLES=[{name:'Rosenborg Eksercerplads',at:[12,-534],most:16000,least:6000,
 source:'the hole in the surface map inside the barracks\' service road; a lawn in aerial views and in Street View from Kongens Have (looked up 25 Dec 2026)'}];
export const CELL=1,REACH=220,SIMPLIFY=2.4,GROW=1.2; // the outline straightened, then grown: the lawn lies under the mapped ground (1.9 cm against 4.5 and more), so what shows of its edge is the paving's own edge

const inside=(r,x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],q=r[j];if((a[1]>z)!==(q[1]>z)&&x<a[0]+(q[0]-a[0])*(z-a[1])/(q[1]-a[1]))c=!c;}return c;};
const boxOf=r=>{let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;for(const p of r){x0=Math.min(x0,p[0]);z0=Math.min(z0,p[1]);x1=Math.max(x1,p[0]);z1=Math.max(z1,p[1]);}return [x0,z0,x1,z1];};
// Douglas-Peucker on a closed ring (parted at its two points farthest apart).
export function simplify(ring,tol){
 const dp=pts=>{const keep=new Uint8Array(pts.length),stack=[[0,pts.length-1]];keep[0]=keep[pts.length-1]=1;while(stack.length){const [a,b]=stack.pop();if(b-a<2)continue;const dx=pts[b][0]-pts[a][0],dz=pts[b][1]-pts[a][1],l=Math.hypot(dx,dz)||1;let far=-1,fd=tol;for(let i=a+1;i<b;i++){const d=Math.abs((pts[i][0]-pts[a][0])*dz-(pts[i][1]-pts[a][1])*dx)/l;if(d>fd){fd=d;far=i;}}if(far>=0){keep[far]=1;stack.push([a,far],[far,b]);}}return pts.filter((_,i)=>keep[i]);};
 let f=0;for(let i=1;i<ring.length;i++)if(ring[i][0]<ring[f][0]||ring[i][0]===ring[f][0]&&ring[i][1]<ring[f][1])f=i;ring=[...ring.slice(f),...ring.slice(0,f)]; // from a corner that is surely one (the leftmost), to the point farthest from it
 let k=0,best=-1;for(let i=0;i<ring.length;i++){const d=Math.hypot(ring[i][0]-ring[0][0],ring[i][1]-ring[0][1]);if(d>best){best=d;k=i;}}
 return [...dp(ring.slice(0,k+1)).slice(0,-1),...dp([...ring.slice(k),ring[0]]).slice(0,-1)];
}
// The outer outline of the cells set to 1 in a mask (W by H): the cells' corners in order. Every side of a set cell that
// faces a cell not set is an edge, drawn with the region on its left; the edges are strung corner to corner and the
// longest loop is the outline (the others are islands of mapped ground inside it).
export function outline(mask,W,H){
 const on=(i,j)=>i>=0&&j>=0&&i<W&&j<H&&mask[j*W+i]===1,K=W+1,from=new Map(),add=(ax,ay,bx,by)=>{const k=ay*K+ax;(from.get(k)||from.set(k,[]).get(k)).push([bx,by]);};
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){if(!on(i,j))continue;if(!on(i,j-1))add(i+1,j,i,j);if(!on(i+1,j))add(i+1,j+1,i+1,j);if(!on(i,j+1))add(i,j+1,i+1,j+1);if(!on(i-1,j))add(i,j,i,j+1);}
 let best=[];for(const [k0,list0] of from){while(list0.length){const loop=[];let x=k0%K,y=(k0-x)/K,dx=0,dy=0;for(let guard=0;guard<8*W*H;guard++){const list=from.get(y*K+x);if(!list||!list.length)break;
    let pick=0;if(list.length>1){let bt=-9;list.forEach((q,n)=>{const ex=q[0]-x,ey=q[1]-y,turn=dx*ey-dy*ex;if(turn>bt){bt=turn;pick=n;}});} // two ways on at a corner where cells touch by their corners: keep to one side
    const [nx,ny]=list.splice(pick,1)[0];loop.push([x,y]);dx=nx-x;dy=ny-y;x=nx;y=ny;if(y*K+x===k0)break;}
   if(loop.length>best.length)best=loop;}}
 return best;
}
// at: groundReader(get).at; houses: [ring]; water: [ring]. -> {ring, m2} or {error}
export function lawnHole(h,{at,houses=[],water=[]}){
 const x0=h.at[0]-REACH,z0=h.at[1]-REACH,W=Math.ceil(2*REACH/CELL),H=W,hs=[...houses,...water].map(r=>({r,b:boxOf(r)})).filter(o=>o.b[2]>=x0&&o.b[0]<=x0+2*REACH&&o.b[3]>=z0&&o.b[1]<=z0+2*REACH);
 const empty=(i,j)=>{const x=x0+(i+.5)*CELL,z=z0+(j+.5)*CELL;return !at(x,z)&&!hs.some(o=>x>=o.b[0]&&x<=o.b[2]&&z>=o.b[1]&&z<=o.b[3]&&inside(o.r,x,z));};
 const si=Math.floor((h.at[0]-x0)/CELL),sj=Math.floor((h.at[1]-z0)/CELL);if(!empty(si,sj))return {error:'the seed lies on mapped ground or in a house'};
 const mask=new Uint8Array(W*H),q=[[si,sj]];mask[sj*W+si]=1;let n=1;while(q.length){const [i,j]=q.pop();for(const [a,b] of [[i+1,j],[i-1,j],[i,j+1],[i,j-1]]){if(a<0||b<0||a>=W||b>=H)return {error:'the hole runs out of reach'};if(mask[b*W+a])continue;if(!empty(a,b)){mask[b*W+a]=2;continue;}mask[b*W+a]=1;n++;q.push([a,b]);if(n*CELL*CELL>h.most)return {error:`the hole is larger than ${h.most} m2: the seed leaked into the open`};}}
 if(n*CELL*CELL<h.least)return {error:`the hole is only ${n*CELL*CELL} m2`};
 const corners=outline(mask,W,H);if(corners.length<4||corners.length>40000)return {error:'no outline ('+corners.length+' corners)'};const cells=corners.map(([i,j])=>[x0+i*CELL,z0+j*CELL]),ring=inset(simplify(cells,SIMPLIFY),-GROW).map(p=>[+p[0].toFixed(2),+p[1].toFixed(2)]);
 let s=0;for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];s+=a[0]*b[1]-b[0]*a[1];}
 return {ring,m2:Math.round(Math.abs(s)/2),cells:n};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`;
 const {expandCity}=await import('../src/city-pack.js');const gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
 const data=expandCity(JSON.parse(gz(`${root}/city.pack`))),cache=new Map(),get=k=>{if(!cache.has(k)){const f=`${root}/surfaces/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);};
 const houses=data.buildings.filter(b=>b.rings?.[0]).map(b=>b.rings[0]),water=(data.water||[]).filter(w=>w.rings?.[0]).map(w=>w.rings[0]),parks=(data.parks||[]).filter(p=>p.rings?.[0]).map(p=>p.rings[0]),{at}=groundReader(get),polygons=[],notes=[];
 for(const h of HOLES){const r=lawnHole(h,{at,houses,water:[...water,...parks]});if(r.error){console.log(`${h.name}: not written: ${r.error}`);continue;}polygons.push([r.ring]);notes.push({name:h.name,m2:r.m2,source:h.source});console.log(`${h.name}: a lawn of ${r.m2} m2 (${r.ring.length} corners, from ${r.cells} cells)`);}
 if(WRITE){const f=`${root}/landcover.json`;fs.writeFileSync(f,JSON.stringify({polygons,notes}));console.log('written',f,fs.statSync(f).size,'bytes');}
}
