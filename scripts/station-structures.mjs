#!/usr/bin/env node
// What stands on the street at a station: roofs on columns, glass pavilions, stair heads, towers.
//
// The game drew all of them as houses. OpenStreetMap maps a stair down to the platforms, a lift, a ventilation tower and
// a glazed kiosk as building=train_station; with no height they got a station's default 12 m and, where the city's 3D
// model has nothing, the brick box with a window grid every unmodelled house gets (main.js createFallbackBuildings).
// The city's model holds a station roof as a block from the ground up, so a canopy over a bicycle stand was a long
// plastered house with arched windows at the kerb. Daniel's screenshot of 25 Dec at Nørreport (-190,-475): "those
// buildings are sitting on the road".
//
// Rules, for every station in the map:
//   a station footprint (KIND) no larger than SMALL.area whose model, if it has one, is no taller than SMALL.height and
//   not older than SMALL.before is a structure on the street, not a station building:
//     round and no wider than TOWER.side   a glass cylinder (a ventilation tower, a lift, a skylight)
//     up to STAIR.area                     a stair head: a low wall round the way down
//     else, and every lift                 a glass pavilion
//   its part in the 3D index, if any, is not drawn (src/station.js draws these from the footprint).
//
// And for the places in PLACES, which were looked up (photographs of the built station; nothing is copied from them):
//   Nørreport's six roofs are mapped in OpenStreetMap as lawns (their tops are planted) and were drawn as lawns on the
//   plaza. A lawn there of ROOF.area with a rounded outline (ROOF.points corners) is a roof: a white slab with a planted
//   top on slim columns, ROOF.clear over the plaza. Under it the ground is the plaza's paving (the lawn's triangles in
//   the ground tiles take the paving beside them: --write), the low parts of the 3D model that stand mostly under it
//   (the model's block for the roof, what it holds of the pavilions) are not drawn, and every mapped footprint under it
//   is a glass pavilion up to the roof. A round hole in a roof is a cylinder through it. The station's name stands in
//   red letters on the edge of the roof the place names (signRoof), on the end that faces signFaces.
//
//   node scripts/station-structures.mjs copenhagen            what it would write
//   node scripts/station-structures.mjs copenhagen --write    public/cities/copenhagen/stations.json and the ground tiles
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {planCells} from './building-pieces.mjs';

export const KIND=/^(train_station|station|elevator|stairway)$/;
export const SMALL={area:150,height:7,before:1950};
export const TOWER={side:5.5,round:.4,corners:5,height:4.2,through:1.5,pipe:12,pipeSide:3.5};
export const STAIR={area:60};
export const PAVILION={height:3.2,most:4.2,lift:3.6};
export const ROOF={area:[100,1500],points:14,clear:4.6,deep:.75,under:.5,low:7,block:90,inset:2.2,apart:9,sign:8};
export const PLACES=[{name:'Nørreport',at:[-250,-390],reach:185,tower:8.5,sign:'NØRREPORT STATION',signRoof:'osm-way-288367148',signFaces:[.9,-.4]}]; // the name stands on the largest roof's end that looks north-east down the plaza (Daniel's aerial and night photographs, 25 Dec), read with the street on the right
export const GREEN=.04,PAVED=[.044,.051]; // ground tiles: a lawn lies under 4 cm, slab paving at 4.5 and 5 cm (kk-surfaces.py)
const TILE=300;

export const ringArea=r=>{let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return Math.abs(s)/2;};
export const inside=(r,x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],q=r[j];if((a[1]>z)!==(q[1]>z)&&x<a[0]+(q[0]-a[0])*(z-a[1])/(q[1]-a[1]))c=!c;}return c;};
export const open=r=>{const o=r.map(p=>[p[0],p[1]]);if(o.length>1&&Math.hypot(o[0][0]-o[o.length-1][0],o[0][1]-o[o.length-1][1])<.01)o.pop();return o;}; // without the closing point
export const centre=r=>{const o=open(r);return [o.reduce((s,p)=>s+p[0],0)/o.length,o.reduce((s,p)=>s+p[1],0)/o.length];};
const box=r=>{const xs=r.map(p=>p[0]),zs=r.map(p=>p[1]);return [Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];};
// How round an outline is: its corners, its widest side, and how far the corners' distances from the middle differ (0: a circle or a regular polygon).
export function roundness(ring){const o=open(ring),[cx,cz]=centre(ring),rad=o.map(p=>Math.hypot(p[0]-cx,p[1]-cz)),mean=rad.reduce((s,v)=>s+v,0)/rad.length,b=box(o);return {corners:o.length,side:Math.max(b[2]-b[0],b[3]-b[1]),dev:Math.max(...rad.map(v=>Math.abs(v-mean)))/mean,radius:mean};}
export const isRound=ring=>{const r=roundness(ring);return r.corners>=TOWER.corners&&r.side<=TOWER.side&&r.dev<=TOWER.round;};
// A ring moved inward by d (counter-clockwise or clockwise, convex or nearly): each corner along the mean of its two edge normals.
export function inset(ring,d){const o=open(ring),n=o.length;let s=0;for(let i=0;i<n;i++){const a=o[i],b=o[(i+1)%n];s+=a[0]*b[1]-b[0]*a[1];}const sign=s>0?1:-1,out=[];
 for(let i=0;i<n;i++){const p=o[(i+n-1)%n],c=o[i],q=o[(i+1)%n],e1=[c[0]-p[0],c[1]-p[1]],e2=[q[0]-c[0],q[1]-c[1]],l1=Math.hypot(...e1)||1,l2=Math.hypot(...e2)||1,n1=[-e1[1]/l1*sign,e1[0]/l1*sign],n2=[-e2[1]/l2*sign,e2[0]/l2*sign];
  let mx=n1[0]+n2[0],mz=n1[1]+n2[1];const ml=Math.hypot(mx,mz)||1;mx/=ml;mz/=ml;const k=Math.min(2,1/Math.max(.5,mx*n1[0]+mz*n1[1]));out.push([c[0]+mx*d*k,c[1]+mz*d*k]);}
 return out;}
export function hull(pts){pts=[...pts].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),lo=[],up=[];for(const p of pts){while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],p)<=1e-9)lo.pop();lo.push(p);}for(const p of pts.reverse()){while(up.length>1&&cr(up[up.length-2],up[up.length-1],p)<=1e-9)up.pop();up.push(p);}return lo.slice(0,-1).concat(up.slice(0,-1));}
const along=(ring,step)=>{const o=open(ring),n=o.length;let per=0;for(let i=0;i<n;i++)per+=Math.hypot(o[(i+1)%n][0]-o[i][0],o[(i+1)%n][1]-o[i][1]);const count=Math.max(3,Math.round(per/step)),gap=per/count,pts=[];let want=gap/2,run=0;
 for(let i=0;i<n&&pts.length<count;i++){const a=o[i],b=o[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]);while(want<=run+l&&pts.length<count){const t=(want-run)/l;pts.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);want+=gap;}run+=l;}return pts;};

// buildings, parks, roads: the city pack's; index: buildings3d-index.json; tile: file => Float32Array (5 floats a vertex).
export function stationStructures({buildings,parks,roads,index,tile},places=PLACES){
 const near=(p,q,d)=>Math.hypot(p[0]-q[0],p[1]-q[1])<=d,placeAt=c=>places.find(pl=>near(c,pl.at,pl.reach));
 const lanes=roads.filter(r=>/^Ajorata/.test(r.kind||'')&&r.rings?.[0]),onRoad=(x,z)=>lanes.some(r=>{const b=r.bbox||box(r.rings[0]);return x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]&&inside(r.rings[0],x,z);});
 // 1. the roofs
 const roofs=[];for(const pl of places)for(const p of parks){const r=p.rings?.[0];if(!r||!/^Nurmikko/.test(p.kind||''))continue;const a=ringArea(r),c=centre(r);if(a<ROOF.area[0]||a>ROOF.area[1]||open(r).length<ROOF.points||!near(c,pl.at,pl.reach))continue;
  roofs.push({id:p.id,place:pl.name,ring:open(r).map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)]),holes:p.rings.slice(1).map(h=>open(h).map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)])),clear:ROOF.clear,area:Math.round(a)});}
 const roofOver=(x,z)=>roofs.find(r=>inside(r.ring,x,z)),holeAt=(x,z)=>roofs.some(r=>r.holes.some(h=>inside(h,x,z)));
 // 2. the parts of the 3D index, by footprint id, and those standing under a roof
 const byId=new Map();for(const t of index.tiles)for(const p of t.parts){const k=p.id.replace(/^kk-/,'');(byId.get(k)||byId.set(k,[]).get(k)).push({t,p,key:t.file+':'+p.start});}
 const hide=new Set(),off=new Set(),under=[];
 if(roofs.length)for(const t of index.tiles)for(const p of t.parts){if(!(p.height<=ROOF.low)||!p.bbox)continue;const rf=roofs.filter(r=>{const b=box(r.ring);return p.bbox[2]>=b[0]&&p.bbox[0]<=b[2]&&p.bbox[3]>=b[1]&&p.bbox[1]<=b[3];});if(!rf.length)continue;
  const cells=planCells(tile(t.file),p,1);let n=0;for(const k of cells){const [x,z]=k.split(',').map(Number);if(rf.some(r=>inside(r.ring,x+.5,z+.5)))n++;}if(!cells.size||n/cells.size<ROOF.under)continue;
  hide.add(t.file+':'+p.start);under.push({id:p.id,plan:cells.size,block:cells.size>=ROOF.block,bbox:p.bbox,t,p});if(cells.size>=ROOF.block)off.add(p.id);}
 // 3. the station footprints, and every mapped footprint under a roof
 const towers=[],pavilions=[],stairs=[],skip=new Set();
 for(const b of buildings){const r=b.rings?.[0];if(!r||b.kind==='model')continue;const c=centre(r),a=ringArea(r),roof=roofOver(c[0],c[1]),station=KIND.test(b.kind||'');
  if(!station&&!roof||a>SMALL.area||b.name)continue;const own=byId.get(b.id)||[];
  if(!roof&&own.some(({p})=>p.year<SMALL.before||p.name||p.height>SMALL.height&&(/^kk-/.test(p.id)||![10,12].includes(p.height))))continue; // a station building (an OpenStreetMap box at the default 10 or 12 m says nothing of its height)
  for(const o of own)hide.add(o.key);skip.add(b.id);const pl=placeAt(c),at=[+c[0].toFixed(2),+c[1].toFixed(2)];
  if(isRound(r)&&!roof)towers.push({id:b.id,at,r:+roundness(r).radius.toFixed(2),h:pl?.tower||TOWER.height});
  else if(roof)pavilions.push({id:b.id,h:roof.clear,under:true});
  else if(b.kind==='elevator')pavilions.push({id:b.id,h:PAVILION.lift});
  else if(a<=STAIR.area)stairs.push({id:b.id});
  else pavilions.push({id:b.id,h:b.height>2&&b.height!==10&&b.height!==12?Math.min(b.height,PAVILION.most):PAVILION.height});}
 // what the model holds under a roof with no mapped footprint: its own outline is the pavilion (a hole in the roof: the cylinder through it)
 for(const u of under){if(u.block||skip.has(u.id.replace(/^kk-/,'')))continue;if(u.plan<=TOWER.pipe&&Math.max(u.bbox[2]-u.bbox[0],u.bbox[3]-u.bbox[1])<=TOWER.pipeSide){const c=[(u.bbox[0]+u.bbox[2])/2,(u.bbox[1]+u.bbox[3])/2],roof=roofOver(c[0],c[1]);if(roof){towers.push({at:c.map(v=>+v.toFixed(2)),r:+((u.bbox[2]-u.bbox[0]+u.bbox[3]-u.bbox[1])/4).toFixed(2),h:Math.max(+(roof.clear+ROOF.deep+TOWER.through).toFixed(2),placeAt(c)?.tower||0),pipe:true});off.add(u.id);continue;}} // a pipe through the roof
  let own=0;for(const b of buildings){if(b.kind!=='model'||!b.id.startsWith('model-'+u.id+'-')||!b.rings?.[0])continue;const c=centre(b.rings[0]);if(holeAt(c[0],c[1])){off.add(u.id);continue;}const roof=roofOver(c[0],c[1]);if(roof){pavilions.push({id:b.id,h:roof.clear,under:true});skip.add(b.id);own++;}}
  if(!own){const a=tile(u.t.file),pts=[];for(let i=u.p.start;i<u.p.start+u.p.count;i++)pts.push([a[i*5],a[i*5+2]]);const ring=hull(pts).map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)]),c=centre(ring),roof=roofOver(c[0],c[1]);if(roof&&ring.length>2){pavilions.push({ring,h:roof.clear,under:true});off.add(u.id);}}} // the model's own outline where no footprint is mapped
 for(const [k,list] of byId)for(const o of list)if(hide.has(o.key)&&/^kk-/.test(o.p.id)&&!pavilions.some(q=>q.id?.startsWith('model-'+o.p.id+'-')))off.add(o.p.id); // a part that is not drawn leaves no wall of its own (the mapped footprint stays solid)
 for(const r of roofs)for(const h of r.holes)if(isRound(h)){const c=centre(h);towers.push({at:[+c[0].toFixed(2),+c[1].toFixed(2)],r:+roundness(h).radius.toFixed(2),h:+(r.clear+ROOF.deep+TOWER.through).toFixed(2)});}
 // 4. the columns: along the outline moved in, not in the carriageway, a pavilion, a stair or a hole
 const solid=[...pavilions,...stairs].map(o=>buildings.find(b=>b.id===o.id)).filter(Boolean);
 for(const r of roofs){r.posts=along(inset(r.ring,ROOF.inset),ROOF.apart).filter(([x,z])=>inside(r.ring,x,z)&&!onRoad(x,z)&&!r.holes.some(h=>inside(h,x,z))&&!solid.some(b=>inside(inset(b.rings[0],-.6),x,z))&&!towers.some(t=>Math.hypot(t.at[0]-x,t.at[1]-z)<t.r+.6)).map(p=>[+p[0].toFixed(2),+p[1].toFixed(2)]);
  const pl=places.find(p=>p.signRoof===r.id);if(pl){let best=null;const o=r.ring,n=o.length;let s=0;for(let i=0;i<n;i++)s+=o[i][0]*o[(i+1)%n][1]-o[(i+1)%n][0]*o[i][1];const sg=s>0?1:-1;
   for(let i=0;i<n;i++){const a=o[i],b=o[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<ROOF.sign)continue;const nx=(b[1]-a[1])/l*sg,nz=-(b[0]-a[0])/l*sg,mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;if([3,7,11].some(d=>onRoad(mx+nx*d,mz+nz*d)))continue;const f=pl.signFaces,score=f?(nx*f[0]+nz*f[1])/Math.hypot(f[0],f[1]):l/1000;if(f&&score<.5)continue;if(!best||score>best.score)best={score,l,a,b,n:[+nx.toFixed(3),+nz.toFixed(3)]};} // the edge that faces the way the place says, else the longest one not over the carriageway
   if(best)r.sign={text:pl.sign,a:best.a,b:best.b,out:best.n};}}
 return {roofs,towers,pavilions,stairs,hide:[...hide].sort(),off:[...off].sort(),skip:[...skip].sort(),under:under.map(({t,p,...u})=>u)};
}

// The lawn triangles of the ground tiles under the roofs take the slab paving nearest to them. load: key => Float32Array|null. -> {tiles:Map(key,array), triangles, m2}
export function paveUnder(roofs,load,keys){
 const changed=new Map();let n=0,m2=0;
 for(const k of keys){const [kx,kz]=k.split('_').map(Number),x0=kx*TILE,z0=kz*TILE,rs=roofs.filter(r=>{const b=box(r.ring);return b[2]>=x0-TILE&&b[0]<=x0+2*TILE&&b[3]>=z0-TILE&&b[1]<=z0+2*TILE;});if(!rs.length)continue;const a=load(k);if(!a)continue;
  const mid=i=>[(a[i]+a[i+6]+a[i+12])/3,(a[i+2]+a[i+8]+a[i+14])/3],paved=[];for(let i=0;i<a.length;i+=18)if(a[i+1]>=PAVED[0]&&a[i+1]<=PAVED[1]){const m=mid(i);if(rs.some(r=>{const b=box(r.ring);return m[0]>b[0]-15&&m[0]<b[2]+15&&m[1]>b[1]-15&&m[1]<b[3]+15;}))paved.push([m[0],m[1],i]);}
  let touched=false;for(let i=0;i<a.length;i+=18){if(!(a[i+1]<GREEN))continue;const m=mid(i);if(!rs.some(r=>inside(r.ring,m[0],m[1])))continue;let best=-1,bd=1e9;for(const p of paved){const d=(p[0]-m[0])**2+(p[1]-m[1])**2;if(d<bd){bd=d;best=p[2];}}if(best<0)continue;
   const area=Math.abs((a[i+6]-a[i])*(a[i+14]-a[i+2])-(a[i+12]-a[i])*(a[i+8]-a[i+2]))/2;for(const c of [0,6,12]){a[i+c+1]=a[best+1];a[i+c+3]=a[best+3];a[i+c+4]=a[best+4];a[i+c+5]=a[best+5];}n++;m2+=area;touched=true;}
  if(touched)changed.set(k,a);}
 return {tiles:changed,triangles:n,m2};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`;
 const {expandCity}=await import('../src/city-pack.js');const gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
 const data=expandCity(JSON.parse(gz(`${root}/city.pack`))),index=JSON.parse(fs.readFileSync(`${root}/buildings3d-index.json`,'utf8')),tiles=new Map();
 const tile=f=>{if(!tiles.has(f)){const b=gz(`${root}/${f}`);tiles.set(f,new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+Math.floor(b.byteLength/4)*4)));}return tiles.get(f);};
 const r=stationStructures({buildings:data.buildings,parks:data.parks,roads:data.roads,index,tile});
 console.log(`${city}: ${r.roofs.length} roofs (${r.roofs.map(o=>o.area+' m2, '+o.posts.length+' columns').join('; ')}), ${r.towers.length} towers, ${r.pavilions.length} pavilions (${r.pavilions.filter(p=>p.under).length} under a roof), ${r.stairs.length} stair heads; ${r.hide.length} parts of the 3D index not drawn, ${r.off.length} of them blocks that are no longer solid`);
 if(process.argv.includes('--list'))console.log(JSON.stringify({towers:r.towers,pavilions:r.pavilions,stairs:r.stairs,hide:r.hide,off:r.off,under:r.under,signs:r.roofs.map(o=>o.sign)},null,1));
 const dir=`${root}/surfaces`,load=k=>{const f=`${dir}/${k}.bin.pack`;if(!fs.existsSync(f))return null;const b=gz(f);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
 const keys=fs.readdirSync(dir).filter(f=>f.endsWith('.bin.pack')).map(f=>f.replace('.bin.pack','')).sort(),g=paveUnder(r.roofs,load,keys);
 console.log(`${city}: ${g.triangles} lawn triangles under the roofs (${Math.round(g.m2)} m2) in ${g.tiles.size} ground tiles ${WRITE?'turned to':'to turn to'} the paving beside them`);
 if(WRITE){const out={roofs:r.roofs.map(({area,place,...o})=>o),towers:r.towers,pavilions:r.pavilions,stairs:r.stairs,hide:r.hide,off:r.off,skip:r.skip};fs.writeFileSync(`${root}/stations.json`,JSON.stringify(out));
  for(const [k,a] of g.tiles)fs.writeFileSync(`${dir}/${k}.bin.pack`,zlib.gzipSync(Buffer.from(a.buffer,a.byteOffset,a.byteLength),{level:9}));console.log('written',`${root}/stations.json`,fs.statSync(`${root}/stations.json`).size,'bytes');}
}
