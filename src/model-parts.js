// Volumes the city's 3D model lacks, added as parts of their own (model-parts.json, Copenhagen).
// The model holds the hotel on Torvegade (kk-osm-way-25658909) as its tall block only, standing 11 to 15 m back from the
// street; the house's footprint reaches the pavement, and that part of it lay flat at the foot of the block with one
// corner at roof height: a dark slope of 1,290 m² from the roof down to the street (the robot helper's pictures of
// 26 Dec 2026; a street view of Oct 2024 has the house's wall upright at the pavement, six floors of it). Such a
// volume is a part of its own here: a flat-roofed box on a footprint ring, appended to the tile's vertices when the tile
// loads, so every step that takes a part (fronts, far shell, colours) takes it like any other. The model's own
// triangles stay; a corner the model has at the wrong height is set right (`lower`).
//   {parts:[{id, tile, of, ring:[[x,z],...] (convex), top, street, open?:[edge...], lower?:[[triangle, from, to],...], what, seen}]}
//   of: the part of the model it belongs to (its colours, name and year; fronts guessed from the same seed: frontOf)
//   top: the roof, in the model's heights; street: the ground along it (for the part's height; the walls' feet are
//   taken from the ground itself when the tile loads, FOOT under it like the model's own)
//   open: edges (index of their first corner) with no wall, where the volume stands against its house
export const ADDED={foot:.5,grow:.06,base:.2}; // grow: out from the ring, so its walls stand in front of the model's low walls on the same line (no flicker)
// A street that falls along the house: the walls stand level, from the ground at the ring's highest corner (the floors and the
// glazed ground floor are level, as built), and under them a base follows the ground down, ADDED.base proud of the wall (more than
// the 15 cm within which building-detail.js takes two wall pieces for one face), a face
// of its own (one wall with a sloping foot took its floors from its lowest point: the ground floor's windows fitted nowhere).
const area2=r=>{let s=0;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];s+=a[0]*b[1]-b[0]*a[1];}return s;};
// The ring grown outward by g (a convex ring: each corner along its two edges' outward normals).
export function grownRing(ring,g=ADDED.grow){
 const n=ring.length,sign=area2(ring)>0?1:-1,out=i=>{const a=ring[i],b=ring[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [sign*(b[1]-a[1])/l,-sign*(b[0]-a[0])/l];};
 return ring.map((p,i)=>{const n1=out((i+n-1)%n),n2=out(i),k=1+n1[0]*n2[0]+n1[1]*n2[1];return k<.2?[p[0]+n2[0]*g,p[1]+n2[1]*g]:[p[0]+(n1[0]+n2[0])/k*g,p[1]+(n1[1]+n2[1])/k*g];});
}
export const addedCount=spec=>((spec.ring.length-(spec.open?.length||0))*4+(spec.ring.length-2))*3; // vertices: two triangles a wall and two its base, a fan for the roof
// The box's vertices ([x,y,z,u,v] each), wound outward. ground(x,z): the field's height (0 without one).
export function addedVertices(spec,ground=()=>0){
 const ring=grownRing(spec.ring),n=ring.length,open=new Set(spec.open||[]),out=[],cx=ring.reduce((s,p)=>s+p[0],0)/n,cz=ring.reduce((s,p)=>s+p[1],0)/n;
 const tri=(a,b,c,want)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],nn=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
  if(nn[0]*want[0]+nn[1]*want[1]+nn[2]*want[2]<0)[b,c]=[c,b];for(const p of [a,b,c])out.push(p[0],p[1],p[2],0,0);};
 const foot=ring.map(p=>Math.min(spec.top-2,ground(p[0],p[1])-ADDED.foot)),level=Math.max(...foot),base=grownRing(spec.ring,ADDED.grow+ADDED.base);
 for(let i=0;i<n;i++){if(open.has(i))continue;const j=(i+1)%n,a=ring[i],b=ring[j],c=base[i],d=base[j],want=[(a[0]+b[0])/2-cx,0,(a[1]+b[1])/2-cz];
  tri([a[0],level,a[1]],[b[0],level,b[1]],[b[0],spec.top,b[1]],want);tri([a[0],level,a[1]],[b[0],spec.top,b[1]],[a[0],spec.top,a[1]],want);
  tri([c[0],foot[i],c[1]],[d[0],foot[j],d[1]],[d[0],level,d[1]],want);tri([c[0],foot[i],c[1]],[d[0],level,d[1]],[c[0],level,c[1]],want);} // where the ground is at the level the base has no height: no triangle (the analysis drops what has no area)
 for(let i=1;i+1<n;i++)tri([ring[0][0],spec.top,ring[0][1]],[ring[i][0],spec.top,ring[i][1]],[ring[i+1][0],spec.top,ring[i+1][1]],[0,1,0]);
 return new Float32Array(out);
}
// Before anything reads the parts: each added volume becomes a part at the end of its tile's vertices. Returns how many.
export function markAddedParts(tiles,file){
 let n=0;if(!Array.isArray(file?.parts))return 0;
 for(const spec of file.parts){const t=tiles.find(t=>t.file===spec.tile),of=t?.parts.find(p=>p.id===spec.of);if(!t||!of||t.parts.some(p=>p.id===spec.id)||!(spec.ring?.length>=3))continue;
  const start=t.parts.reduce((m,p)=>Math.max(m,p.start+p.count),0),count=addedCount(spec),xs=spec.ring.map(p=>p[0]),zs=spec.ring.map(p=>p[1]),foot=(spec.street??0)-ADDED.foot;
  t.parts.push({id:spec.id,abs:1,bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)].map(v=>+v.toFixed(2)),height:+(spec.top-foot).toFixed(2),texture:null,color:of.color?[...of.color]:undefined,roofColor:of.roofColor?[...of.roofColor]:undefined,start,count,address:of.address||'',name:of.name||'',year:of.year,added:true,frontOf:of.id,...(of.noShops?{noShops:true}:{}),...(of.groundGlass?{groundGlass:true}:{}),...(of.noBalconies?{noBalconies:true}:{})});
  (t.added||(t.added=[])).push({spec,start,count,of});n++;}
 return n;
}
// When the tile's vertices are loaded: the added parts' vertices behind them, and the model's wrong corners set right.
export function addModelParts(array,t,ground=()=>0){
 if(!t?.added?.length)return array;
 const end=t.added.reduce((m,a)=>Math.max(m,a.start+a.count),0),out=new Float32Array(Math.max(array.length,end*5));out.set(array);
 for(const {spec,start,count,of} of t.added){const v=addedVertices(spec,ground);if(v.length===count*5&&array.length<=start*5)out.set(v,start*5);
  for(const [k,from,to] of spec.lower||[])for(let j=0;j<3;j++){const i=(of.start+k*3+j)*5+1;if(k*3+j<of.count&&Math.abs(out[i]-from)<.06)out[i]=to;}}
 return out;
}
