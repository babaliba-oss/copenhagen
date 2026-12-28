// Ground elevation for cities with terrain (public/cities/<id>/terrain.pack, scripts/city-terrain.mjs).
// One shared bilinear height field: physics, traffic, people and every placed object ask groundAt(x,z).
// Without a terrain file (Helsinki) every lookup is 0 and the world stays flat.
//
// File format (little endian): 'TERR', uint32 header length, JSON header, padding to 4 bytes, then one
// Uint16 grid per layer (size×size, row-major, rows run +z). Each row stores its first value and then
// differences mod 65536, which gzip squeezes well. Ground: min+v*scale. Water (mapped water bodies) and lake
// (open water found in the elevation model only): 0 = none, else min+(v-1)*scale.

import {pointInPolygon} from './geo.js';
const hypot=(x,y,z=0)=>Math.sqrt(x*x+y*y+z*z); // not Math.hypot: in optimised code it allocated ~80 bytes a call (its arguments boxed), thousands of calls a frame
const MAGIC='TERR';
export function encodeTerrain({size,cell,extent,base=0,scale=.01,ground,water=null,lake=null,source=''}){
 const layers=[['ground',ground,false],['water',water,true],['lake',lake,true]].filter(l=>l[1]),meta=[];
 const grids=layers.map(([name,values,optional])=>{
  let min=Infinity;for(const v of values)if(Number.isFinite(v)&&v<min)min=v;if(!Number.isFinite(min))min=0;min=Math.floor(min/scale)*scale;
  const q=new Uint16Array(size*size);
  for(let i=0;i<q.length;i++){const v=values[i];q[i]=Number.isFinite(v)?Math.min(65535,Math.round((v-min)/scale)+(optional?1:0)):0;}
  for(let r=0;r<size;r++)for(let c=size-1;c>0;c--){const i=r*size+c;q[i]=(q[i]-q[i-1])&65535;}
  meta.push({name,min:+min.toFixed(4),optional});return q;
 });
 const header=new TextEncoder().encode(JSON.stringify({version:1,size,cell,extent,base,scale,layers:meta,source}));
 const start=Math.ceil((8+header.length)/4)*4,out=new Uint8Array(start+grids.length*size*size*2),view=new DataView(out.buffer);
 out.set(new TextEncoder().encode(MAGIC),0);view.setUint32(4,header.length,true);out.set(header,8);
 grids.forEach((q,k)=>{const o=start+k*size*size*2;for(let i=0;i<q.length;i++)view.setUint16(o+i*2,q[i],true);});
 return out;
}
// → {size,cell,extent,base,ground:Float32Array (relative to base), water:Float32Array|null (NaN = none), source}
export function decodeTerrain(buffer){
 const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(new TextDecoder().decode(bytes.subarray(0,4))!==MAGIC)throw Error('Not a terrain file');
 const length=view.getUint32(4,true),h=JSON.parse(new TextDecoder().decode(bytes.subarray(8,8+length))),start=Math.ceil((8+length)/4)*4,n=h.size*h.size,out={...h,water:null,lake:null};
 h.layers.forEach((layer,k)=>{
  const values=new Float32Array(n),o=start+k*n*2;
  for(let r=0;r<h.size;r++){let v=0;for(let c=0;c<h.size;c++){const i=r*h.size+c;v=(c?v+view.getUint16(o+i*2,true):view.getUint16(o+i*2,true))&65535;
   values[i]=layer.optional?(v?layer.min+(v-1)*h.scale-h.base:NaN):layer.min+v*h.scale-h.base;}}
  out[layer.name]=values;
 });
 return out;
}

let field=null;
export function setTerrain(f){field=f||null;dryList=[];if(builtDecks.length){builtDecks=[];setRaisedDecks(mappedDecks);}return field;}
export const terrain=()=>field;
export const hasTerrain=()=>field!==null;

// Bilinear ground height in metres relative to the city's base level; 0 when the city is flat.
export function groundAt(x,z){
 const f=field;if(f===null)return 0;
 const n=f.size-1;let u=(x+f.extent)/f.cell,v=(z+f.extent)/f.cell;
 u=u<0?0:u>n?n:u;v=v<0?0:v>n?n:v;
 let i=Math.floor(u),j=Math.floor(v);if(i===n)i--;if(j===n)j--;
 const a=u-i,b=v-j,g=f.ground,k=j*f.size+i;
 return (g[k]*(1-a)+g[k+1]*a)*(1-b)+(g[k+f.size]*(1-a)+g[k+f.size+1]*a)*b;
}
// The common water level (median of every levelled water sample): the harbour. For mapped water the field
// gave no level (narrow slips, small basins), so it is not draped onto the sea bed and out of sight.
let seaCache=null;
export function seaLevel(f=field){
 if(!f?.water)return null;if(seaCache?.f===f)return seaCache.v;
 const v=[];for(let k=0;k<f.water.length;k+=7)if(!Number.isNaN(f.water[k]))v.push(f.water[k]);v.sort((a,b)=>a-b);
 seaCache={f,v:v.length?v[v.length>>1]:null};return seaCache.v;
}
// Water surface height (relative to base) where mapped water has a level, else null.
export function waterAt(x,z){
 const f=field;if(f===null||!f.water)return null;
 const n=f.size-1,u=Math.max(0,Math.min(n,(x+f.extent)/f.cell)),v=Math.max(0,Math.min(n,(z+f.extent)/f.cell));
 const i=Math.min(n-1,Math.floor(u)),j=Math.min(n-1,Math.floor(v)),a=u-i,b=v-j,w=f.water,k=j*f.size+i;
 let sum=0,weight=0;
 for(const [q,s] of [[k,(1-a)*(1-b)],[k+1,a*(1-b)],[k+f.size,(1-a)*b],[k+f.size+1,a*b]])if(!Number.isNaN(w[q])){sum+=w[q]*s;weight+=s;}
 return weight>1e-6?sum/weight:null;
}
// Ground gradient (dh/dx, dh/dz) by central differences over one metre.
export function slopeAt(x,z,out=[0,0]){
 if(field===null){out[0]=out[1]=0;return out;}
 out[0]=(groundAt(x+.5,z)-groundAt(x-.5,z));out[1]=(groundAt(x,z+.5)-groundAt(x,z-.5));return out;
}
// Lowest ground under a footprint (rings of [x,z]): buildings stand on it so no corner floats.
export function footprintBase(rings,step=4){
 if(field===null)return 0;let low=Infinity;
 for(const ring of rings||[])for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],n=Math.max(1,Math.ceil(hypot(b[0]-a[0],b[1]-a[1])/step));
  for(let k=0;k<n;k++){const h=groundAt(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n);if(h<low)low=h;}}
 return Number.isFinite(low)?low:0;
}
// Adds the ground height under each vertex to its y (world-space positions; interleaved attributes work too).
export function drapePositions(position,{lift=0,water=false}={}){
 if(field===null||!position)return position;
 for(let i=0;i<position.count;i++){const x=position.getX(i),z=position.getZ(i),w=water?waterAt(x,z):null;position.setY(i,position.getY(i)+(w??groundAt(x,z))+lift);}
 position.needsUpdate=true;return position;
}
// Pose of a body resting on the ground at x,z facing heading (forward is -sin,-cos as everywhere in the game):
// height (never below the ground under its centre), pitch (nose up positive) and roll (right side up positive).
export function groundPose(x,z,heading,halfLength=2.2,halfWidth=.9,out={y:0,pitch:0,roll:0}){
 if(field===null){out.y=out.pitch=out.roll=0;return out;}
 const s=Math.sin(heading),c=Math.cos(heading);
 const front=groundAt(x-s*halfLength,z-c*halfLength),back=groundAt(x+s*halfLength,z+c*halfLength),right=groundAt(x+c*halfWidth,z-s*halfWidth),left=groundAt(x-c*halfWidth,z+s*halfWidth);
 out.y=Math.max(groundAt(x,z),(front+back)/2,(left+right)/2);out.pitch=Math.atan2(front-back,2*halfLength);out.roll=Math.atan2(right-left,2*halfWidth);
 return out;
}
// The streets after the shaping below: raiseDryHollows and levelBanks move the ground sample by sample, and a street that
// passes through what they moved came out with steps in it (182 kinks of 5 degrees and more along the lanes where the
// height file has 4). scripts/lane-ground.mjs runs the same steps, lays a smooth line through every lane they bent and
// writes what to add per grid sample (lane-ground.json: {check, i: steps between samples, d: centimetres}).
// groundChecksum is taken from the height file as it arrives, before any shaping; a list made for another file is left out.
export function groundChecksum(f=field){if(!f)return 0;const g=f.ground;let s=0;for(let k=0;k<g.length;k+=101){const v=g[k];if(v===v)s=(s+Math.round(v*100))|0;}return s;}
export function smoothLaneGround(fix,check,f=field){
 if(!f||!fix?.i?.length||fix.check!==check)return 0;const g=f.ground,m=g.length;let k=0,moved=0;
 for(let x=0;x<fix.i.length;x++){k+=fix.i[x];if(k>=m)break;g[k]+=fix.d[x]/100;moved++;}
 return moved;
}
// Building tiles ([x,y,z,u,v] per vertex, parts with start/count): each part stands on the lowest ground
// under its own vertices, so the downhill side never floats; the uphill side runs into the slope. Parts marked `abs`
// carry surveyed heights on this terrain and stay where they are, but meet the ground as the game shapes it (settleSurveyed).
export function liftBuildings(array,parts){
 if(field===null)return;
 for(const p of parts){
  if(p.abs){settleSurveyed(array,p);let lo=Infinity;for(let i=p.start;i<p.start+p.count;i++){const y=array[i*5+1];if(y<lo)lo=y;}p.base=lo;continue;} // surveyed heights on this terrain already (scripts/kk-buildings.py)
  let low=Infinity;for(let i=p.start;i<p.start+p.count;i++){const h=groundAt(array[i*5],array[i*5+2]);if(h<low)low=h;}
  if(!Number.isFinite(low))continue;p.base=low;for(let i=p.start;i<p.start+p.count;i++)array[i*5+1]+=low;}
}
// A surveyed part's walls reach about half a metre under the field (the median in 1760). Where the field differs from the
// survey (quays levelled, hollows raised, the moat sunk, a model built on its own ground level) a part sank with its
// ground floor buried (every wall foot over 0.9 m under: raised to 0.5 m under), or a wall foot stood over the street
// with a gap under it (walls whose foot is up to 1.5 m over the field: that foot taken down to 0.3 m under it; higher
// ones are walls rising from a lower roof or out over the water). Wall feet: the lower corners of vertical triangles.
const FOOT=.5,BURIED=.9,GAP=1.5,TUCK=.3;
export function settleSurveyed(array,p){
 const end=p.start+p.count,feet=[];let top=-Infinity;
 for(let v=p.start;v+2<end;v+=3){const o=v*5,ay=array[o+1],by=array[o+6],cy=array[o+11],ux=array[o+5]-array[o],uz=array[o+7]-array[o+2],wx=array[o+10]-array[o],wz=array[o+12]-array[o+2];
  const ny=ux*wz-uz*wx,nl=hypot((by-ay)*wz-uz*(cy-ay),ny,ux*(cy-ay)-(by-ay)*wx);if(!(nl>1e-6)||Math.abs(ny/nl)>.1)continue; // walls only
  const lo=Math.min(ay,by,cy);for(let k=0;k<3;k++){const i=o+k*5;if(array[i+1]>lo+.05)continue;const d=array[i+1]-groundAt(array[i],array[i+2]);if(d<GAP){feet.push(i,d);if(d>top)top=d;}}}
 if(!feet.length)return 0;let lift=0;
 if(top<-BURIED&&(p.height??9)>2){lift=-FOOT-top;for(let v=p.start;v<end;v++)array[v*5+1]+=lift;for(let n=1;n<feet.length;n+=2)feet[n]+=lift;}
 const key=i=>Math.round(array[i]*50)+','+Math.round(array[i+1]*50)+','+Math.round(array[i+2]*50),down=new Map();
 for(let n=0;n<feet.length;n+=2)if(feet[n+1]>-TUCK)down.set(key(feet[n]),feet[n+1]+TUCK);
 if(down.size)for(let v=p.start;v<end;v++){const i=v*5,d=down.get(key(i));if(d)array[i+1]-=d;} // every copy of the corner (the triangles are not indexed)
 return lift||down.size;
}
// Open water found only in the elevation model (src/terrain.js `lake` layer): its level at x,z, else null.
export function lakeAt(x,z){
 const f=field;if(f===null||!f.lake)return null;
 const i=Math.round((x+f.extent)/f.cell),j=Math.round((z+f.extent)/f.cell);if(i<0||j<0||i>=f.size||j>=f.size)return null;
 const v=f.lake[j*f.size+i];return Number.isNaN(v)?null:v;
}

// Cities whose mapped water is level within each body (Copenhagen's harbour, canals and moats are all at sea
// level): the elevation model still put bumps of a few metres into the water layer along narrow canals and
// under bridges, which drew the water surface as a ramp over the quay. Each 4-connected water region of the
// grid takes its median level.
// The water level is spread a few cells onto the banks, and the elevation model sometimes reads a pier or a
// quay edge at sea-bed height. Where that happens outside the mapped water (isWet false) the ground showed as
// a dark pit beside the promenade that the car and people could drop into: raise those samples to quay
// height (lift metres above the water). Returns the number of samples raised.
// A raised sample never ends up above the dry ground around it (the median of the samples within `reach` cells that
// are not hollows themselves): a pond or a canal whose level the model put above the street beside it (Højbro Plads
// and a pond in the 1760 town lie below the level spread from their water) had single samples lifted 1.6-2 m out of
// a flat square, and the pavement draped over them showed crumpled spikes.
export function raiseDryHollows(isWet,{lift=1.6,below=1.2,shelf=true,reach=3}={},f=field){
 if(!f?.water)return 0;const n=f.size,w=f.water,g=f.ground,sea=seaLevel(f);let raised=0;
 // wet: 1 = inside the mapped water, 2 = dry land. Deep samples are water without asking the polygons.
 const wet=new Uint8Array(n*n),at=k=>{if(!wet[k]){const wl=w[k];wet[k]=!Number.isNaN(wl)&&(g[k]<wl-2.5||isWet(-f.extent+(k%n)*f.cell,-f.extent+((k/n)|0)*f.cell))?1:2;}return wet[k];};
 const hollow=new Uint8Array(n*n),target=new Float32Array(n*n);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i,wl=Number.isNaN(w[k])?sea:w[k];if(wl===null||g[k]>=wl+below)continue; // away from water: pits below the harbour level (light wells, survey noise)
  if(at(k)===1)continue;hollow[k]=1;target[k]=wl+lift;}
 const vals=[],set=[];
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i;if(!hollow[k])continue;vals.length=0;
  for(let r=Math.max(0,j-reach);r<=Math.min(n-1,j+reach);r++)for(let c=Math.max(0,i-reach);c<=Math.min(n-1,i+reach);c++){const q=r*n+c;if(hollow[q]||Number.isNaN(g[q]))continue;if(!Number.isNaN(w[q])&&at(q)===1)continue;vals.push(g[q]);}
  let to=target[k];if(vals.length>=3){vals.sort((a,b)=>a-b);to=Math.min(to,vals[vals.length>>1]);}
  if(to>g[k]+.02)set.push(k,to);}
 for(let x=0;x<set.length;x+=2)g[set[x]]=set[x+1];raised+=set.length/2;
 // Quay shelf: the first water sample beside dry land takes the land's height, so the bilinear ground under
 // a pavement running to the quay edge stays level instead of sloping down into the water over the last 3 m.
 // (Drawn ground under water is sunk below the surface anyway; the quay wall hides the step.)
 if(shelf){const set=[];
  for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){const k=j*n+i;if(Number.isNaN(w[k])||at(k)!==1||g[k]>=w[k]+below)continue;let top=-Infinity;
   for(const q of [k-1,k+1,k-n,k+n])if(at(q)===2&&g[q]>top)top=g[q];if(top>g[k])set.push(k,top);}
  for(let x=0;x<set.length;x+=2)g[set[x]]=set[x+1];raised+=set.length/2;}
 return raised;
}
// Banks: the elevation model is blurred over a few metres, so a quay or lake edge (a stone wall in the city)
// became a slope running 10-15 m inland, and the pavements and paths along the water were draped over it tilted
// and creased. Dry ground within `reach` metres of the mapped water is raised to the level of the land just behind
// it (the median of dry samples just beyond `reach`, never more than `maxRaise` up); the quay wall then takes the
// drop at the water's edge. Returns the number of samples raised.
// The quay shelf: afterwards every water sample beside dry land (8 neighbours) takes the height of that land, so each
// grid cell the shoreline crosses is level and groundAt along the water's edge is the quay's height. The blurred
// bank used to start inside those cells: the walls' coping and the paving and ground running up to the edge sagged
// and wobbled towards the water (the drop now happens a cell further out, under the water).
export function levelBanks(isWet,{reach=12,maxRaise=1.4,shelf=true}={},f=field){
 if(!f?.water)return 0;const n=f.size,g=f.ground,w=f.water,cell=f.cell,R=Math.max(1,Math.round(reach/cell));
 const wet=new Uint8Array(n*n);for(let k=0;k<n*n;k++)if(!Number.isNaN(w[k]))wet[k]=isWet(-f.extent+(k%n)*cell,-f.extent+((k/n)|0)*cell)?1:2;
 // distance (in cells, Chebyshev) from the mapped water, up to R+3
 const D=R+3,dist=new Uint8Array(n*n).fill(255),queue=[];for(let k=0;k<n*n;k++)if(wet[k]===1){dist[k]=0;queue.push(k);}
 for(let h=0;h<queue.length;h++){const k=queue[h],d=dist[k];if(d>=D)continue;const r=(k/n)|0,c=k-r*n;
  for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const rr=r+dr,cc=c+dc;if(rr<0||cc<0||rr>=n||cc>=n)continue;const q=rr*n+cc;if(dist[q]>d+1){dist[q]=d+1;queue.push(q);}}}
 const target=new Float32Array(n*n).fill(NaN),vals=[],ring=Array.from({length:R+1},()=>[]);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i,d=dist[k];if(d===0||d>R)continue;ring[d].push(k);
  vals.length=0;const r0=Math.max(0,j-D),r1=Math.min(n-1,j+D),c0=Math.max(0,i-D),c1=Math.min(n-1,i+D);
  for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){const q=r*n+c,dq=dist[q];if(dq>R&&dq<=R+3)vals.push(g[q]);}
  if(vals.length<3)continue;vals.sort((a,b)=>a-b);const behind=vals[vals.length>>1];
  if(behind>g[k]+.08)target[k]=Math.min(behind,g[k]+maxRaise);}
 // A deep sample is raised by maxRaise rather than skipped (skipping it left a 1.4 m cliff across the bank where the
 // raise stopped: creases in the pavements along the 1760 quays), and no sample ends up above the samples one step
 // farther from the water (on a long slope such as a rampart the raised band stood as a ridge in front of the
 // unraised ground behind it). Inland first, so each ring sees the final heights of the ring behind it.
 let raised=0;
 for(let d=R;d>=1;d--)for(const k of ring[d]){const r=(k/n)|0,c=k-r*n;let behind=Infinity;
  for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const rr=r+dr,cc=c+dc;if(rr<0||cc<0||rr>=n||cc>=n)continue;const q=rr*n+cc;if(dist[q]===d+1&&g[q]<behind)behind=g[q];}
  const t=Number.isNaN(target[k])?g[k]:target[k],v=Math.max(g[k],Math.min(t,behind));if(v>g[k]){g[k]=v;raised++;}}
 if(shelf){const up=[];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i;if(wet[k]!==1)continue;let top=-Infinity;
   for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const ii=i+di,jj=j+dj;if((di||dj)&&ii>=0&&jj>=0&&ii<n&&jj<n&&wet[jj*n+ii]!==1&&g[jj*n+ii]>top)top=g[jj*n+ii];}
   if(top>g[k])up.push(k,top);}
  for(let x=0;x<up.length;x+=2)g[up[x]]=up[x+1];raised+=up.length/2;}
 return raised;
}
// Water the elevation model never saw (1760's moat, dug where today's city stands on flat ground): its level came out
// at street height, so the causeways and the moat were one surface and the waves showed through the road. A water
// body whose level is within `clearance` of the dry ground around it is sunk `depth` below that ground, with its bed
// below the water; the quay walls then stand at its edges. Returns the number of water bodies sunk.
// Sunken beds (Nørreport's bicycle beds, stations.json): the ground inside each outline goes down by `depth`, easing in over `slope` metres from
// the edge, so that the paving, the racks, the bicycles and whoever walks there lie in a shallow dish. The field's samples are 3 m apart: only
// samples inside an outline move, by how far inside they are; the ground between them follows. -> the number of samples moved
// Ground brought down to `level` inside outlines and eased back to itself over `margin` metres round them; never raised.
// The elevation model holds Israels Plads' two folds as smooth mounds 1.2 and 2.4 m high and 9 m wider than the folds;
// the folds are built (copenhagen/israels-plads.js), so the floor under and round them lies level. -> samples lowered
export function levelGround(rings,level,{margin=9}={},f=field){
 if(!f||!rings?.length||!Number.isFinite(level))return 0;const n=f.size,g=f.ground,cell=f.cell;let moved=0;
 for(const ring of rings){const o=ring.length>1&&ring[0][0]===ring[ring.length-1][0]&&ring[0][1]===ring[ring.length-1][1]?ring.slice(0,-1):ring;if(o.length<3)continue;
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;for(const [x,z] of o){x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);}
  const i0=Math.max(0,Math.ceil((x0-margin+f.extent)/cell)),i1=Math.min(n-1,Math.floor((x1+margin+f.extent)/cell)),j0=Math.max(0,Math.ceil((z0-margin+f.extent)/cell)),j1=Math.min(n-1,Math.floor((z1+margin+f.extent)/cell));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*n+i,v=g[k];if(!(v>level))continue;const x=-f.extent+i*cell,z=-f.extent+j*cell;let inside=false,d=Infinity;
   for(let a=0,b=o.length-1;a<o.length;b=a++){const [xa,za]=o[a],[xb,zb]=o[b];if((za>z)!==(zb>z)&&x<(xb-xa)*(z-za)/(zb-za)+xa)inside=!inside;const dx=xb-xa,dz=zb-za,t=Math.max(0,Math.min(1,((x-xa)*dx+(z-za)*dz)/(dx*dx+dz*dz||1)));d=Math.min(d,Math.hypot(x-xa-dx*t,z-za-dz*t));}
   if(!inside&&d>=margin)continue;const u=inside?0:d/margin;g[k]=level+(v-level)*u*u*(3-2*u);moved++;}}
 return moved;
}
// A lake with banks of earth (Ørstedsparken's, copenhagen/orstedsparken.js): the elevation model blurs its steep banks over
// some 20 m, half of that inside the mapped shore, and holds its footbridge as a ridge from bank to bank. The lawn was
// draped over all of it: the water stood 9 m short of its shore all round, behind a band of bank with a saw-toothed edge
// (the lawn's 10 m triangles through the water's sheet), and a dam cut the lake in two under the bridge. Inside the
// outline the ground goes down to a bed under the water: `shallow` under the surface at the shore, `fall` deeper a
// metre, to `deep`. Nothing outside the outline moves (the paths along the shore keep their level), so the bank is the
// drop within the 3 m cell the shore runs through. Never raised. keep: outlines of paving mapped out into the lake (a
// landing with its handrail): the ground under and a cell round them stays, or the landing's plate and rails stand in the
// water at the bed's height (seen). -> samples lowered
export function sinkLakeBed(rings,level,{shallow=.35,fall=.5,deep=1.2,keep=[]}={},f=field){
 if(!f||!rings?.[0]?.length||!Number.isFinite(level))return 0;const n=f.size,g=f.ground,cell=f.cell,E=f.extent,open=r=>r.length>1&&r[0][0]===r[r.length-1][0]&&r[0][1]===r[r.length-1][1]?r.slice(0,-1):r,R=rings.map(open).filter(r=>r.length>2);if(!R.length)return 0;
 let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;for(const [x,z] of R[0]){x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);}
 const i0=Math.max(0,Math.ceil((x0+E)/cell)),i1=Math.min(n-1,Math.floor((x1+E)/cell)),j0=Math.max(0,Math.ceil((z0+E)/cell)),j1=Math.min(n-1,Math.floor((z1+E)/cell));let moved=0;
 const K=(keep||[]).map(open).filter(r=>r.length>2),reach=cell*1.45,held=(x,z)=>K.some(o=>{let c=false,near=false;for(let a=0,b=o.length-1;a<o.length;b=a++){const [xa,za]=o[a],[xb,zb]=o[b];if((za>z)!==(zb>z)&&x<(xb-xa)*(z-za)/(zb-za)+xa)c=!c;const dx=xb-xa,dz=zb-za,t=Math.max(0,Math.min(1,((x-xa)*dx+(z-za)*dz)/(dx*dx+dz*dz||1)));if(hypot(x-xa-dx*t,z-za-dz*t)<reach)near=true;}return c||near;}); // every corner of a cell the paving touches
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=-E+i*cell,z=-E+j*cell;let inside=false,d=Infinity;
  for(const o of R){let c=false;for(let a=0,b=o.length-1;a<o.length;b=a++){const [xa,za]=o[a],[xb,zb]=o[b];if((za>z)!==(zb>z)&&x<(xb-xa)*(z-za)/(zb-za)+xa)c=!c;const dx=xb-xa,dz=zb-za,t=Math.max(0,Math.min(1,((x-xa)*dx+(z-za)*dz)/(dx*dx+dz*dz||1)));d=Math.min(d,hypot(x-xa-dx*t,z-za-dz*t));}if(c)inside=!inside;} // the first ring is the shore, the others its islands
  if(!inside||held(x,z))continue;const k=j*n+i,to=level-Math.min(deep,shallow+fall*d);if(g[k]>to+1e-4){g[k]=to;moved++;}} // (float32 samples: one set to `to` reads a hair off it)
 return moved;
}
export function sinkBeds(rings,{depth=.4,slope=3}={},f=field){
 if(!f||!rings?.length)return 0;const n=f.size,g=f.ground,cell=f.cell;let moved=0;
 for(const ring of rings){const o=ring.length>1&&ring[0][0]===ring[ring.length-1][0]&&ring[0][1]===ring[ring.length-1][1]?ring.slice(0,-1):ring;if(o.length<3)continue;
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;for(const [x,z] of o){x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);}
  const i0=Math.max(0,Math.ceil((x0+f.extent)/cell)),i1=Math.min(n-1,Math.floor((x1+f.extent)/cell)),j0=Math.max(0,Math.ceil((z0+f.extent)/cell)),j1=Math.min(n-1,Math.floor((z1+f.extent)/cell));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=-f.extent+i*cell,z=-f.extent+j*cell;let inside=false,d=Infinity;
   for(let a=0,b=o.length-1;a<o.length;b=a++){const [xa,za]=o[a],[xb,zb]=o[b];if((za>z)!==(zb>z)&&x<(xb-xa)*(z-za)/(zb-za)+xa)inside=!inside;const dx=xb-xa,dz=zb-za,t=Math.max(0,Math.min(1,((x-xa)*dx+(z-za)*dz)/(dx*dx+dz*dz||1)));d=Math.min(d,Math.hypot(x-xa-dx*t,z-za-dz*t));}
   if(!inside)continue;const u=Math.min(1,d/slope),k=j*n+i;if(Number.isNaN(g[k]))continue;g[k]-=depth*u*u*(3-2*u);moved++;}}
 return moved;
}
export function sinkShallowWater(isWet,{depth=1.8,bed=1.3,clearance=1}={},f=field){
 if(!f?.water)return 0;const n=f.size,w=f.water,g=f.ground,cell=f.cell,label=new Int32Array(n*n).fill(-1),stack=[];let sunk=0;
 const wet=new Uint8Array(n*n);for(let k=0;k<n*n;k++)if(!Number.isNaN(w[k]))wet[k]=isWet(-f.extent+(k%n)*cell,-f.extent+((k/n)|0)*cell)?1:2;
 for(let s=0;s<n*n;s++){if(wet[s]!==1||label[s]>=0)continue;
  const cells=[];label[s]=s;stack.push(s);
  while(stack.length){const k=stack.pop();cells.push(k);const r=(k/n)|0,c=k-r*n;
   const visit=q=>{if(label[q]<0&&wet[q]===1){label[q]=s;stack.push(q);}};if(c>0)visit(k-1);if(c<n-1)visit(k+1);if(r>0)visit(k-n);if(r<n-1)visit(k+n);}
  const shore=[];for(const k of cells){const r=(k/n)|0,c=k-r*n;for(const q of [c>0?k-1:-1,c<n-1?k+1:-1,r>0?k-n:-1,r<n-1?k+n:-1])if(q>=0&&wet[q]!==1)shore.push(g[q]);}
  if(shore.length<4)continue;shore.sort((a,b)=>a-b);const land=shore[shore.length>>1];
  const level=cells.reduce((m,k)=>Math.max(m,w[k]),-Infinity);
  if(level<land-clearance)continue; // a real basin: its level sits well below the banks already
  const to=land-depth;for(const k of cells){w[k]=Math.min(w[k],to);g[k]=Math.min(g[k],to-bed);}
  // the level spread onto the banks around it comes down too (the water surface is drawn from it near the edge)
  for(const k of cells){const r=(k/n)|0,c=k-r*n;for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++){const rr=r+dr,cc=c+dc;if(rr<0||cc<0||rr>=n||cc>=n)continue;const q=rr*n+cc;if(wet[q]===2&&w[q]>to)w[q]=to;}}
  sunk++;}
 if(sunk)seaCache=null; // the common level is taken again: cached from before (main.js reads it first), the 1760 harbour's underlay plane stood 17 cm over the sunk sea and the ships sat that much deeper in it
 return sunk;
}
// Bridges the elevation model never saw (the 1760 moat and canal crossings, footbridges mapped across a canal): the
// railing builder (quay.js) draws a deck plate over the water, but groundAt read the canal bed under it, so whatever
// drove onto the bridge dropped into the water beneath the deck. Water samples inside a drawn deck, or close enough
// that the bilinear ground at its edge would slope down off it, are raised to 12 cm under the deck's surface (decks:
// [{rings, y}], y the plate's height as drawn): a car's ride height puts its wheels on the plate, and the street surfaces
// draped on the ground stay under the plate (level with it they showed through as odd two-tone patches). Returns the
// number of samples raised.
export function raiseBridgeDecks(decks,isWet,f=field){
 if(!f||!decks?.length)return 0;const n=f.size,g=f.ground,cell=f.cell,E=f.extent;let raised=0;
 const segDist=(x,z,r)=>{let best=Infinity;for(let i=0,m=r.length;i<m;i++){const [ax,az]=r[i],[bx,bz]=r[(i+1)%m],dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l)):0;best=Math.min(best,hypot(x-ax-dx*t,z-az-dz*t));}return best;};
 for(const d of decks){const r=d.rings[0];if(!(r?.length>2)||!Number.isFinite(d.y))continue;let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;for(const [x,z] of r){x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);}
  const flat=d.y-.12,i0=Math.max(0,Math.floor((x0+E)/cell)-1),i1=Math.min(n-1,Math.ceil((x1+E)/cell)+1),j0=Math.max(0,Math.floor((z0+E)/cell)-1),j1=Math.min(n-1,Math.ceil((z1+E)/cell)+1);
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*n+i;if(g[k]>=flat-1e-3)continue;const x=-E+i*cell,z=-E+j*cell; // (float32 samples: a raised one reads a hair under top)
   if(!isWet(x,z))continue;let c=false;for(let a=0,m=r.length,b=m-1;a<m;b=a++){const [xa,za]=r[a],[xb,zb]=r[b];if((za>z)!==(zb>z)&&x<(xb-xa)*(z-za)/(zb-za)+xa)c=!c;}
   if(!c&&segDist(x,z,r)>cell*.9)continue;const top=d.heightAt?d.heightAt(x,z)-.12:flat;if(g[k]>=top-1e-3)continue;g[k]=top;raised++;}} // heightAt: a plate that follows its quay (quay.js), never above the flat one
 return raised;
}
// Raised decks (quay.js findRaisedDecks: Cykelslangen, a cycle deck on piers over the quay and the water): a second
// level over the ground. groundAt stays the ground beneath (the footway under the deck, the harbour under its piers); a
// body that comes onto the deck where it meets the ground (its ends) rides it: body.deckY holds the deck's height
// under it until it leaves the outline (at an end; the railings stop it at the sides). Nothing else goes up there.
let raisedList=[],mappedDecks=[],builtDecks=[];const raisedSet=new WeakSet();
export function setRaisedDecks(list){mappedDecks=list||[];raisedList=[...mappedDecks,...builtDecks].filter(d=>d.rings?.[0]?.length>2&&d.heightAt);for(const d of raisedList){const box=r=>r.reduce((b,[x,z])=>[Math.min(b[0],x),Math.min(b[1],z),Math.max(b[2],x),Math.max(b[3],z)],[Infinity,Infinity,-Infinity,-Infinity]);d.bbox??=box(d.rings[0]);if(d.foot?.[0]?.length>2)d.footBox??=box(d.foot[0]);if(d.deck)raisedSet.add(d.deck);}walkDecks=raisedList.filter(d=>d.walk);return raisedList.length;}
// A deck the city's walkers cross (walk: a park's footbridge, built by its place): their ground there is the deck's top.
// The people renderers ask this instead of groundAt (person-model.js, skinned-people.js); with no such deck it is groundAt.
let walkDecks=[];
export function footAt(x,z){for(let i=0;i<walkDecks.length;i++){const d=walkDecks[i],b=d.footBox||d.bbox;if(x<b[0]||x>b[2]||z<b[1]||z>b[3])continue;if(pointInPolygon(x,z,d.footBox?d.foot:d.rings))return d.heightAt(x,z);}return groundAt(x,z);} // `foot`: the outline for the city's walkers where it is wider than what the player rides (`rings`)
// Decks a place builds itself (copenhagen/israels-plads.js: the square's two folds, walked like any raised deck): kept
// through setRaisedDecks, which the sea sets later; one of the same id replaces the old; none outlive the ground field.
export function addRaisedDecks(list){const ids=new Set((list||[]).map(d=>d.id));builtDecks=[...builtDecks.filter(d=>!ids.has(d.id)),...(list||[])];return setRaisedDecks(mappedDecks);}
export const raisedDecks=()=>raisedList;
export const isRaisedDeck=p=>!!p&&raisedSet.has(p); // the map polygon (data.pavement) of a raised deck
export function raisedDeckAt(x,z){for(const d of raisedList){const b=d.bbox;if(x<b[0]||x>b[2]||z<b[1]||z>b[3])continue;if(pointInPolygon(x,z,d.rings))return d.heightAt(x,z);}return null;}
const MOUNT=.45,HEADROOM={car:2.3,bike:2.4,walk:2.4};
// After a move: the deck height under a body that is (or just came) on a raised deck, else null; kept as body.deckY.
export function rideDeck(body){if(!raisedList.length){if(body.deckY!=null)body.deckY=null;return null;}const h=raisedDeckAt(body.x,body.z);
 body.deckY=h!==null&&(body.deckY!=null&&Math.abs(h-body.deckY)<1.2||h-groundAt(body.x,body.z)<MOUNT)?h:null;return body.deckY;}
// Height a body stands at: the deck it rides, else the ground.
export const surfaceAt=body=>body.deckY??groundAt(body.x,body.z);
// Whether a step from `from` to `to` is stopped by a raised deck: riding it, by its railing where the step leaves the
// outline above the ground; under it, by the deck itself where it is lower than headroom (its ramps). Cars never ride
// one (cycle decks): a car meets it as a kerb even at its foot. mode: 'car' | 'bike' | 'walk'.
// A deck with `ends(x,z)` (a footbridge between two girders: copenhagen/orstedsparken.js) is stepped onto and off only
// where that says so, at its two ends: its sides are closed all along, also where it lies on its banks a step over the
// ground (the player walked through the lattice there, and in beside it and under it: seen).
const deckOver=(x,z)=>{for(const d of raisedList){const b=d.bbox;if(x<b[0]||x>b[2]||z<b[1]||z>b[3])continue;if(pointInPolygon(x,z,d.rings))return d;}return null;};
export function deckBlocks(from,to,mode='car'){if(!raisedList.length)return false;const h=raisedDeckAt(to.x,to.z);
 if(from.deckY!=null){if(h!==null){const d=deckOver(from.x,from.z);return !!d?.bars?.(from.x,from.z,to.x,to.z);} /* a deck's own barrier between two parts of it (the City Hall's balustrade between its terrace and its steps: the street's solids are below one who is up on a deck) */const d=deckOver(from.x,from.z);return !!(d?.ends&&!d.ends(to.x,to.z))||from.deckY-groundAt(to.x,to.z)>MOUNT;}
 if(h===null)return false;const room=mode==='car'?HEADROOM.car:HEADROOM[mode]??2.4;
 // one who already is under a deck where there is no room for him (dropped there off a bank, or set there) is not held
 // there: every step under it was refused, so he stood trapped till the page was loaded again (the park's footbridge: seen)
 const c=h-groundAt(to.x,to.z);if(mode==='car')return c<room;
 const hf=raisedDeckAt(from.x,from.z);if(hf!==null){const cf=hf-groundAt(from.x,from.z);if(cf>=MOUNT&&cf<room)return false;}
 const d=deckOver(to.x,to.z);return (c<MOUNT&&!!d?.ends&&!d.ends(from.x,from.z))||(c>=MOUNT&&c<room);}
// Dry decks (quay.js findDryDecks: Langeliniebroen): a bridge over dry ground which the elevation model holds as a ridge.
// The ridge is cut out of the ground under the deck's span: every sample within `reach` of its centre line goes down to
// the ground the finder read `SIDE` metres to both sides (d.base, before this), in full under the deck and easing out to
// the ground as it is at `reach`; along the line it eases in over `abut` metres from the two ends of the span, so the
// ground climbs to the deck's ends as a bank, not a cliff. The decks cut are kept (dryDecks) for the sea to draw them with
// the raised decks. Returns the number of samples lowered.
let dryList=[];const RIDGE_MIN=.6;
export const dryDecks=()=>dryList;
export function cutDeckRidges(decks,{reach=14,abut=9}={},f=field){
 dryList=[];if(!f||!decks?.length)return 0;const n=f.size,g=f.ground,cell=f.cell,E=f.extent;let cut=0;
 for(const d of decks){if(!d.dry||!d.line||!(d.span?.[1]>d.span?.[0]))continue;const set=[],[s0,s1]=d.span,[hA,hB]=d.level,L=d.cum.at(-1);
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;for(const [x,z] of d.line){x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);}
  const i0=Math.max(0,Math.floor((x0-reach+E)/cell)),i1=Math.min(n-1,Math.ceil((x1+reach+E)/cell)),j0=Math.max(0,Math.floor((z0-reach+E)/cell)),j1=Math.min(n-1,Math.ceil((z1+reach+E)/cell));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*n+i;if(Number.isNaN(g[k]))continue;const [s,lat]=d.along(-E+i*cell,-E+j*cell),a=Math.abs(lat);if(a>reach||s<s0||s>s1)continue;
   let q=0;while(q<d.cum.length-2&&d.cum[q+1]<s)q++;const t=(s-d.cum[q])/((d.cum[q+1]-d.cum[q])||1),bl=d.base[q][0]+(d.base[q+1][0]-d.base[q][0])*t,br=d.base[q][1]+(d.base[q+1][1]-d.base[q][1])*t,side=d.side||reach+4;
   const low=bl+(br-bl)*Math.max(0,Math.min(1,(side-lat)/(2*side))),deck=hA+(hB-hA)*s/L;if(deck-low<2||g[k]-low<RIDGE_MIN)continue; // base: [left, right] of the line, lat positive to its left; ground that is no ridge (a street under the bridge, the yard) stays as it is
   const u=Math.min(1,(s-s0)/abut,(s1-s)/abut),e=a<=reach*.6?1:1-(a-reach*.6)/(reach*.4),w=u*u*(3-2*u)*e*e*(3-2*e);if(w<=0)continue;set.push(k,g[k]+(low-g[k])*w);}
  for(let q=0;q<set.length;q+=2){g[set[q]]=set[q+1];cut++;}d.cut=set.length/2;if(d.cut)dryList.push(d);}
 return cut;
}
export function flattenWaterBodies(f=field){
 if(!f?.water)return 0;const w=f.water,n=f.size,label=new Int32Array(n*n).fill(-1),stack=[];let regions=0;
 for(let s=0;s<n*n;s++){if(Number.isNaN(w[s])||label[s]>=0)continue;
  const cells=[];label[s]=regions;stack.push(s);
  while(stack.length){const k=stack.pop();cells.push(k);const r=(k/n)|0,c=k-r*n;
   const visit=q=>{if(label[q]<0&&!Number.isNaN(w[q])){label[q]=regions;stack.push(q);}};if(c>0)visit(k-1);if(c<n-1)visit(k+1);if(r>0)visit(k-n);if(r<n-1)visit(k+n);}
  const vals=Float32Array.from(cells,k=>w[k]).sort(),mid=vals[vals.length>>1];for(const k of cells)if(w[k]>mid)w[k]=mid;regions++;} // only bumps come down; nothing is raised
 seaCache=null;return regions;
}
