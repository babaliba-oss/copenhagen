#!/usr/bin/env node
// Railway cuttings (today's Copenhagen). The elevation model has the open cutting north of the Central Station 6.5 m under
// the street, the drawn ground leaves it unpainted, and rails.json lays the tracks in it: the game showed a pale paved bowl
// with rails on it, three trees and bicycle racks, open to walk and drive into ("the area in front of it looks weird",
// Daniel, 27 Dec 2026). In reality a stone balustrade runs round its rim and the tracks leave under the streets at both ends.
//
// For each place in PLACES this reads off the game's own data:
//   ring    the rim: the outline of the unpainted ground round the seed (1 m cells, each row from its first to its last such
//           cell joined to the seed, then simplified). Row by row, so a paved patch inside is taken in.
//   floor   the level of the cutting's floor (the tenth lowest hundredth of the terrain inside)
//   aprons  what a place's `edges` cut off the drawn ground's outline, grown a little: unpainted ground outside the balustrade,
//           drawn as paving
//   walls   at each end, a wall under the rim's side there: {side (the ring's side it stands under), a, b (on the rim), top
//           (the street's level there), out (the way its face looks), mouths: [[x, z]...] where a track meets it, and lid,
//           the rim's outline beyond the wall, only where the map stops a track short of the rim and the wall stands in
//           from it (the street's deck over the mouths)}
// -> public/cities/<id>/cuttings.json, drawn by src/copenhagen/rail-cutting.js. And it levels the street round the rim in the
// height field (terrain.pack, see carve): run it after city:terrain and terrain-pits.mjs, which hand the cutting on as the
// elevation model has it.
//
//   node scripts/rail-cuttings.mjs copenhagen [--write]
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
// edges: lines the rim is cut back to (the seed's side is kept). The south-east end: the deck's edge with its balustrade, read off
// the city's orthophoto of spring 2026 (positions only); the drawn ground's own edge lies 3 to 4 m further out, on the forecourt.
export const PLACES=[{name:'Hovedbanegården, the cutting to Vesterbrogade',seed:[-770,700],reach:90,edges:[[[-776,751.5],[-734,725.5]]]}];
export const CUT={simplify:2.2,street:16,far:15,most:8 /* a sample just inside the rim lies up to 6.6 m under the street */,gap:6,clear:4.4,
 end:.45 /* an end wall stands this far inside the rim: under the balustrade */,past:.3,deep:12,reach:15,side:4.8 /* a mouth is at least this far from the wall's ends (the side walls' top strips) */};

// The outline of the cells for which `open(x,z)` holds and that are joined to the seed (4 neighbours), row by row. -> ring
export function rowOutline(open,[sx,sz],reach){
 const seen=new Set(),key=(x,z)=>x+','+z,rows=new Map(),stack=[[Math.round(sx),Math.round(sz)]];
 while(stack.length){const [x,z]=stack.pop(),k=key(x,z);if(seen.has(k)||Math.abs(x-sx)>reach||Math.abs(z-sz)>reach||!open(x,z))continue;seen.add(k);
  const r=rows.get(z);if(!r)rows.set(z,[x,x]);else{if(x<r[0])r[0]=x;if(x>r[1])r[1]=x;}stack.push([x+1,z],[x-1,z],[x,z+1],[x,z-1]);}
 const zs=[...rows.keys()].sort((a,b)=>a-b);if(zs.length<3)return null;
 const left=[],right=[];for(const z of zs){const [a,b]=rows.get(z);left.push([a-.5,z-.5],[a-.5,z+.5]);right.push([b+.5,z-.5],[b+.5,z+.5]);}
 return [...left,...right.reverse()];
}
// Douglas-Peucker on a closed ring (not repeated at its end).
export function simplifyRing(ring,tol){
 const d=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l)):0;return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);};
 const dp=pts=>{if(pts.length<3)return pts;let best=0,at=0;for(let i=1;i<pts.length-1;i++){const v=d(pts[i],pts[0],pts.at(-1));if(v>best){best=v;at=i;}}return best<=tol?[pts[0],pts.at(-1)]:[...dp(pts.slice(0,at+1)).slice(0,-1),...dp(pts.slice(at))];};
 let far=0;for(let i=1;i<ring.length;i++)if(Math.hypot(ring[i][0]-ring[0][0],ring[i][1]-ring[0][1])>Math.hypot(ring[far][0]-ring[0][0],ring[far][1]-ring[0][1]))far=i;
 return [...dp(ring.slice(0,far+1)).slice(0,-1),...dp([...ring.slice(far),ring[0]]).slice(0,-1)];
}
export const inRing=(r,x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z)&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])c=!c;return c;};
// The part of a ring on the side of the line through p where (q-p)·n >= 0 (Sutherland-Hodgman; the ring bulges out, so one piece).
export function clipRing(ring,p,n){const f=q=>(q[0]-p[0])*n[0]+(q[1]-p[1])*n[1],out=[];for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],fa=f(a),fb=f(b);if(fa>=0)out.push(a);if(fa>=0!==fb>=0){const t=fa/(fa-fb);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}return out.length>=3?out:null;}
// Where the line through p along u leaves the ring on each side of p. -> [a, b] | null
export function chord(ring,p,u){let lo=-Infinity,hi=Infinity;for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],ex=b[0]-a[0],ez=b[1]-a[1],den=u[0]*ez-u[1]*ex;if(Math.abs(den)<1e-9)continue;
  const t=((a[0]-p[0])*ez-(a[1]-p[1])*ex)/den,s=((a[0]-p[0])*u[1]-(a[1]-p[1])*u[0])/den;if(s<0||s>1)continue;if(t<0&&t>lo)lo=t;if(t>=0&&t<hi)hi=t;}
 return Number.isFinite(lo)&&Number.isFinite(hi)?[[p[0]+u[0]*lo,p[1]+u[1]*lo],[p[0]+u[0]*hi,p[1]+u[1]*hi]]:null;}

// A ring that bulges out, grown by d: each side moved out along its normal, neighbours met.
export function grownRing(ring,d){const n=ring.length,A=ring.reduce((s,q,i)=>{const r=ring[(i+1)%n];return s+q[0]*r[1]-r[0]*q[1];},0),sg=A>0?1:-1,lines=ring.map((a,i)=>{const b=ring[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return {p:[a[0]+(b[1]-a[1])/l*sg*d,a[1]-(b[0]-a[0])/l*sg*d],u:[(b[0]-a[0])/l,(b[1]-a[1])/l]};});
 return lines.map((L,i)=>{const K=lines[(i+n-1)%n],den=K.u[0]*L.u[1]-K.u[1]*L.u[0];if(Math.abs(den)<1e-6)return L.p;const t=((L.p[0]-K.p[0])*L.u[1]-(L.p[1]-K.p[1])*L.u[0])/den;return [K.p[0]+K.u[0]*t,K.p[1]+K.u[1]*t];});}
// The nearest point of a ring's sides to a point: how far, where, and the way out of the ring there (square to that side).
function edgeDistance(ring,x,z){let best=Infinity,at=null,out=null;for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)),px=a[0]+dx*t,pz=a[1]+dz*t,d=Math.hypot(x-px,z-pz);
  if(d<best){best=d;at=[px,pz];const L=Math.sqrt(l),nx=dz/L,nz=-dx/L,sg=inRing(ring,(a[0]+b[0])/2+nx*.5,(a[1]+b[1])/2+nz*.5)?-1:1;out=[nx*sg,nz*sg];}}return {d:best,at,out};};

// The rim and the floor of one cutting, from the ground's kinds and the terrain. open(x,z): unpainted ground; ground(x,z): its height.
export function rimOf(place,open,ground){
 const raw=rowOutline(open,place.seed,place.reach);if(!raw)return null;let ring=simplifyRing(raw,CUT.simplify);
 // What a line cuts off is unpainted ground outside the balustrade now: the forecourt's paving. An apron: the piece cut off, grown
 // by CUT.simplify (the drawn ground's own edge lies up to that far outside the simplified outline, and it ended in a dark wedge
 // at the corner), and cut at the line again.
 const aprons=[],r1=p=>[+p[0].toFixed(1),+p[1].toFixed(1)];
 for(const [p,q] of place.edges||[]){const l=Math.hypot(q[0]-p[0],q[1]-p[1])||1,n=[-(q[1]-p[1])/l,(q[0]-p[0])/l],sg=(place.seed[0]-p[0])*n[0]+(place.seed[1]-p[1])*n[1]<0?-1:1,kept=clipRing(ring,p,[n[0]*sg,n[1]*sg]),off=clipRing(ring,p,[-n[0]*sg,-n[1]*sg]);if(!kept)continue;
  if(off){const grown=clipRing(grownRing(off,CUT.simplify),p,[-n[0]*sg,-n[1]*sg]);if(grown)aprons.push(grown.map(r1));}ring=kept;}
 ring=ring.map(r1);
 const hs=[];{const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);for(let x=Math.min(...xs);x<=Math.max(...xs);x+=2)for(let z=Math.min(...zs);z<=Math.max(...zs);z+=2)if(inRing(ring,x,z))hs.push(ground(x,z));}
 hs.sort((a,b)=>a-b);return {name:place.name,ring,floor:+hs[Math.floor(hs.length*.1)].toFixed(2),...(aprons.length?{aprons}:{})};
}
// The street round a cutting, made level: the elevation model spreads the 6.5 m drop over 20 m, half of it outside the rim, so the
// pavement, the cycle track and a lane of the street tilted 2.3 m down to the rim. Every sample outside the rim and within
// CUT.street of it comes up to the street's level, read CUT.far metres further out from the rim (the middle of three readings).
// So does a sample just inside the rim that has the rim in one of its four cells: left low, it pulled the pavement's edge down
// (the height is read between the four samples round a point). Further in nothing changes: the drop begins up to a cell (3 m)
// inside the rim and runs down to the floor as the model has it. Doing it again changes nothing. t: the decoded terrain (ground is changed in place). -> how many samples were raised
export function carve(t,c){
 const n=t.size,g=t.ground,X=i=>-t.extent+i*t.cell,ring=c.ring,xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),m=CUT.street+CUT.far+t.cell;
 const i0=Math.max(0,Math.floor((Math.min(...xs)-m+t.extent)/t.cell)),i1=Math.min(n-1,Math.ceil((Math.max(...xs)+m+t.extent)/t.cell)),j0=Math.max(0,Math.floor((Math.min(...zs)-m+t.extent)/t.cell)),j1=Math.min(n-1,Math.ceil((Math.max(...zs)+m+t.extent)/t.cell));
 const before=Float32Array.from(g),at=fieldAt({...t,ground:before});let raised=0;
 const e=.004,cellIn=(i,j)=>[[-e,-e],[1+e,-e],[-e,1+e],[1+e,1+e],[.5,.5]].every(([a,b])=>inRing(ring,X(i+a),X(j+b))); // a cell wholly inside the rim: its corners (a centimetre out, so one that only touches the rim is not) and its middle
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*n+i,x=X(i),z=X(j),inside=inRing(ring,x,z);
  if(inside&&i>0&&j>0&&i<n-1&&j<n-1&&cellIn(i-1,j-1)&&cellIn(i,j-1)&&cellIn(i-1,j)&&cellIn(i,j))continue; // a sample with the rim in none of its four cells: the cutting's own
  const e=edgeDistance(ring,x,z);if(e.d>CUT.street)continue;const [ox,oz]=e.out; // the way out from the rim, square to its nearest side (a sample on the rim itself has one too)
  const far=[0,2,4].map(s=>at(e.at[0]+ox*(CUT.far+s),e.at[1]+oz*(CUT.far+s))).sort((a,b)=>a-b)[1];
  if(far>g[k]+.02&&far-g[k]<CUT.most){g[k]=far;raised++;}}
 return raised;
}
// The height at a point of a decoded terrain (as src/terrain.js groundAt reads the one that is set).
export function fieldAt(t){const n=t.size,g=t.ground;return (x,z)=>{let u=(x+t.extent)/t.cell,v=(z+t.extent)/t.cell;u=Math.max(0,Math.min(n-1.001,u));v=Math.max(0,Math.min(n-1.001,v));const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*n+i;return (g[k]*(1-a)+g[k+1]*a)*(1-b)+(g[k+n]*(1-a)+g[k+n+1]*a)*b;};}
// The ends of a cutting: in reality the tracks pass under the street at each end. A wall stands under the rim's side there (the
// side that lies across the tracks' way, furthest along it), CUT.end inside the rim, from rim to rim. Where the map stops a track
// short of the rim, up on what was the slope, the wall stands CUT.past short of that end instead, and what lies beyond it is the
// street's deck (`lid`). Where a track meets the wall is a tunnel mouth (a track the map stops is carried on CUT.reach), none
// nearer than CUT.gap to another or than CUT.side to the wall's ends. The floor is drawn flat (copenhagen/rail-cutting.js), so
// the height field no longer decides where a train has room. ground(x,z): the height. -> {walls: [{side, a, b, top, out, mouths, lid?}]}
export function endsOf(c,tracks,ground){
 const ring=c.ring,n=ring.length,walls=[];let dir=null,longest=0;
 const all=tracks.flatMap(t=>t.p.length>1?[t.p[0],t.p.at(-1)]:[]),shared=e=>all.filter(q=>Math.hypot(q[0]-e[0],q[1]-e[1])<.5).length>1; // two mapped stretches meeting: a joint, not an end
 const stretches=[],ends=[];
 for(const t of tracks){const p=t.p;if(p.length<2)continue;
  for(let i=1;i<p.length;i++){stretches.push([p[i-1],p[i]]);if(!inRing(ring,p[i][0],p[i][1])||!inRing(ring,p[i-1][0],p[i-1][1]))continue;const l=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);if(l>longest){longest=l;dir=[(p[i][0]-p[i-1][0])/l,(p[i][1]-p[i-1][1])/l];}}
  for(const [e,o] of [[p[0],p[1]],[p.at(-1),p.at(-2)]]){if(shared(e))continue;ends.push(e);const l=Math.hypot(e[0]-o[0],e[1]-o[1])||1;stretches.push([e,[e[0]+(e[0]-o[0])/l*CUT.reach,e[1]+(e[1]-o[1])/l*CUT.reach]]);}}
 if(!dir)return {walls};
 const cx=ring.reduce((s,p)=>s+p[0],0)/n,cz=ring.reduce((s,p)=>s+p[1],0)/n,along=q=>(q[0]-cx)*dir[0]+(q[1]-cz)*dir[1];
 for(const side of [-1,1]){
  let best=-1,far=-Infinity;for(let i=0;i<n;i++){const a=ring[i],b=ring[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<8||Math.abs(((b[0]-a[0])*dir[0]+(b[1]-a[1])*dir[1])/l)>.45)continue;const f=along([(a[0]+b[0])/2,(a[1]+b[1])/2])*side;if(f>far){far=f;best=i;}}
  if(best<0||far<=0)continue;const a=ring[best],b=ring[(best+1)%n],L=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/L,(b[1]-a[1])/L],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  let inw=[-u[1],u[0]];if(!inRing(ring,mid[0]+inw[0],mid[1]+inw[1]))inw=[u[1],-u[0]];
  const depth=q=>(q[0]-a[0])*inw[0]+(q[1]-a[1])*inw[1]; // how far inside this side's line
  const own=ends.filter(e=>{const d=depth(e),s=(e[0]-a[0])*u[0]+(e[1]-a[1])*u[1];return d>0&&d<CUT.deep&&s>CUT.side&&s<L-CUT.side&&inRing(ring,e[0],e[1])&&ground(e[0],e[1])>c.floor+1;}); // stopped by the map short of the rim, up where the slope was
  const inset=Math.max(CUT.end,...own.map(e=>depth(e)+CUT.past)),p=[mid[0]+inw[0]*inset,mid[1]+inw[1]*inset],ab=chord(ring,p,u);if(!ab)continue;
  const wl=Math.hypot(ab[1][0]-ab[0][0],ab[1][1]-ab[0][1]),mouths=[];
  for(const [q,r] of stretches){const fq=depth(q)-inset,fr=depth(r)-inset;if(fq>=0===fr>=0)continue;const k=fq/(fq-fr),m=[q[0]+(r[0]-q[0])*k,q[1]+(r[1]-q[1])*k],s=((m[0]-ab[0][0])*(ab[1][0]-ab[0][0])+(m[1]-ab[0][1])*(ab[1][1]-ab[0][1]))/wl;
   if(s<CUT.side||s>wl-CUT.side)continue;if(!mouths.some(o=>Math.hypot(o[0]-m[0],o[1]-m[1])<CUT.gap))mouths.push([+m[0].toFixed(1),+m[1].toFixed(1)]);}
  if(!mouths.length)continue;
  const top=+[.15,.5,.85].map(f=>ground(a[0]+(b[0]-a[0])*f-inw[0]*1.5,a[1]+(b[1]-a[1])*f-inw[1]*1.5)).sort((x,y)=>x-y)[1].toFixed(2); // the street's level just outside this side
  const wall={side:best,a:ab[0].map(v=>+v.toFixed(1)),b:ab[1].map(v=>+v.toFixed(1)),top,out:[+inw[0].toFixed(3),+inw[1].toFixed(3)] /* the way its face looks: into the cutting */,mouths};
  if(inset>CUT.end+.2){const lid=clipRing(ring,p,[-inw[0],-inw[1]]);if(lid)wall.lid=lid.map(q=>[+q[0].toFixed(1),+q[1].toFixed(1)]);}
  walls.push(wall);}
 return {walls};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const city=process.argv.slice(2).find(a=>!a.startsWith('--'))||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`;
 const {groundReader}=await import('./ground-paint.mjs'),{classAt}=await import('./kerb-level.mjs'),{setTerrain,decodeTerrain,groundAt}=await import('../src/terrain.js');
 {let raw=fs.readFileSync(`${root}/terrain.pack`);if(raw[0]===0x1f&&raw[1]===0x8b)raw=zlib.gunzipSync(raw);setTerrain(decodeTerrain(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)));}
 const cache=new Map(),get=k=>{if(!cache.has(k)){const f=`${root}/surfaces/${k}.bin.pack`;cache.set(k,fs.existsSync(f)?(()=>{const b=zlib.gunzipSync(fs.readFileSync(f));return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));})():null);}return cache.get(k);};
 const G=groundReader(get),open=(x,z)=>!classAt((a,b)=>G.at(a,b),x,z),tracks=JSON.parse(fs.readFileSync(`${root}/rails.json`,'utf8')).tracks;
 const file=`${root}/terrain.pack`;let raw=fs.readFileSync(file);const zipped=raw[0]===0x1f&&raw[1]===0x8b;if(zipped)raw=zlib.gunzipSync(raw);
 const {encodeTerrain}=await import('../src/terrain.js'),t=decodeTerrain(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)),stored=a=>a&&a.map(v=>v+t.base);
 const cuttings=[];let changed=0;for(const p of PLACES){const c=rimOf(p,open,(x,z)=>groundAt(x,z)||0);if(!c){console.log(p.name+': no unpainted ground at the seed');continue;}
  const raised=carve(t,c);changed+=raised;Object.assign(c,endsOf(c,tracks,fieldAt(t)));cuttings.push(c);
  const A=Math.abs(c.ring.reduce((s,q,i)=>{const r=c.ring[(i+1)%c.ring.length];return s+q[0]*r[1]-r[0]*q[1];},0))/2;
  console.log(`${c.name}: rim of ${c.ring.length} corners, ${Math.round(A)} m2, floor ${c.floor} m; terrain: ${raised} samples up to the street; ${c.walls.length} end walls (${c.walls.map(w=>'under side '+w.side+', '+w.mouths.length+' mouths, top '+w.top+(w.lid?', a deck beyond':'')).join('; ')})`);console.log(' ring',JSON.stringify(c.ring));for(const w of c.walls)console.log(' wall',JSON.stringify(w));}
 if(WRITE){fs.writeFileSync(`${root}/cuttings.json`,JSON.stringify({source:'scripts/rail-cuttings.mjs: the rim from the drawn ground (its south-east side from the orthophoto), the floor from the terrain, the tunnel mouths from rails.json',cuttings}));console.log('written',`${root}/cuttings.json`);
  if(changed){const out=Buffer.from(encodeTerrain({size:t.size,cell:t.cell,extent:t.extent,base:t.base,scale:t.scale,ground:stored(t.ground),water:stored(t.water),lake:stored(t.lake),source:t.source}));fs.writeFileSync(file,zipped?zlib.gzipSync(out,{level:9}):out);console.log('written',file);}else console.log('terrain: nothing to change');}
}
