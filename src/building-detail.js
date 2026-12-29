import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {isGovernmentFront,createGovernmentFront} from './government-palace.js';
import {isWaterfrontFront,createWaterfrontFront,createPalaceWingDetails,cleanWaterfrontShell} from './kauppatori-buildings.js';
import {isSugarCubeFront,createSugarCubeFront} from './sugar-cube.js';
import {provisionalWindows,churchWindows} from './provisional-facades.js';
import {isForumFront,createForumFront} from './forum-building.js';
import {isSokosFront,createSokosFace} from './sokos-building.js';
import {isLasipalatsiFront,createLasipalatsiFront} from './lasipalatsi-building.js';
import {isPalaceRestaurantFront,createPalaceRestaurantFront} from './palace-restaurant.js';
import {isMarketHallSide,createMarketHallSides} from './market-hall-sides.js';
import {corridorBuilding,corridorFront,createCorridorFacade,hexRGB} from './aleksanterinkatu-facades.js';
import {createFacade,facadeMaterials,FaceFrame,PLASTER_FLAG} from './facade-renderer.js';
import {creasedShellNormals,leanWall,partFoot,stretchPieces} from './shell-colors.js';

 // Photo-assisted interpretation, not surveyed LOD3. Measured shells retain their
// photographic materials; physical reveals supplement them, never erase them.
export function findWindowRegions(values,width,height,step,threshold){
 const seen=new Uint8Array(values.length),regions=[];
 for(let k=0;k<values.length;k++){
  if(seen[k]||values[k]<0||values[k]>=threshold)continue;
  const queue=[k];seen[k]=1;let x0=width,y0=height,x1=0,y1=0;
  for(let n=0;n<queue.length;n++){const i=queue[n],x=i%width,y=Math.floor(i/width);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
   for(const j of [x>0?i-1:-1,x+1<width?i+1:-1,y>0?i-width:-1,y+1<height?i+width:-1])if(j>=0&&!seen[j]&&values[j]>=0&&values[j]<threshold){seen[j]=1;queue.push(j);}
  }
  const w=(x1-x0+1)*step,h=(y1-y0+1)*step,fill=queue.length/((x1-x0+1)*(y1-y0+1));
  if(w>=.45&&w<=2.7&&h>=.65&&h<=3.5&&h/w>.55&&h/w<3.7&&fill>.57&&x0>0&&y0>0&&x1<width-1&&y1<height-1)regions.push({x:x0*step,y:y0*step,w,h});
 }
 return regions;
}
export function imagePixels(image){
 const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
 return {data:ctx.getImageData(0,0,canvas.width,canvas.height).data,width:canvas.width,height:canvas.height};
}
function sample(pixels,u,v){
 if(!pixels)return [.70,.69,.64];
 const x=Math.max(0,Math.min(pixels.width-1,Math.floor(u*pixels.width))),y=Math.max(0,Math.min(pixels.height-1,Math.floor(v*pixels.height))),i=(y*pixels.width+x)*4;
 return [pixels.data[i]/255,pixels.data[i+1]/255,pixels.data[i+2]/255];
}
const luminance=c=>c[0]*.2126+c[1]*.7152+c[2]*.0722;
function colour(samples,wall){
 if(!samples.length)return [.68,.67,.62];
 const sorted=[...samples].sort((a,b)=>luminance(a)-luminance(b));
 // Use the brighter masonry samples to avoid baking photographed shadows/windows.
 const c=sorted[Math.min(sorted.length-1,Math.floor(sorted.length*(wall?.78:.55)))];
 return c.map(v=>Math.min(.94,Math.max(wall?.23:.10,v*(wall?1.10:1.02))));
}
const PLANE_TOLERANCE=.15; // metres off a face's plane that still count as its wall
export const LEAN_FRONT={board:.42,sill:.85,height:1.35,width:1.2,pitch:4.4,frame:.1}; // a leaning board front: joint lines and a row of boxed-out windows (createModelledBuilding)
export function analyseBuilding(array,part,pixels){
 const faces=new Map(),roof=[],triangles=[];
 // Some source meshes are wound inside-out (about half of the Copenhagen city model): orient every normal
 // outward by the sign of the part's volume, or windows end up inside the wall and roofs read as walls.
 let cx=0,cy=0,cz=0;const nv=part.count||1;for(let i=part.start;i<part.start+part.count;i++){cx+=array[i*5];cy+=array[i*5+1];cz+=array[i*5+2];}cx/=nv;cy/=nv;cz/=nv;
 let vol=0;for(let i=part.start;i<part.start+part.count;i+=3){const o=i*5,ax=array[o]-cx,ay=array[o+1]-cy,az=array[o+2]-cz,bx=array[o+5]-cx,by=array[o+6]-cy,bz=array[o+7]-cz,qx=array[o+10]-cx,qy=array[o+11]-cy,qz=array[o+12]-cz;vol+=ax*(by*qz-bz*qy)-ay*(bx*qz-bz*qx)+az*(bx*qy-by*qx);}
 const flip=(vol<0?-1:1)*(part.insideOut?-1:1),foot=part.leanWalls?partFoot(array,part):null; /* insideOut: a house seen to have its walls turned inward all the same (house-colours.json `insideOut`): the volume's sign is no guide for a mesh that is not closed, and its front stood blank, the windows inside the wall */ // leanWalls: a house seen to have walls that lean back (shell-colors.js leanWall)
 for(let i=part.start;i<part.start+part.count;i+=3){
  // a wall triangle on a stretch of a row seen in its own colour is cut at the stretch's ends (shell-colors.js stretchPieces): the colour ends at an upright line and each piece is a face of its own, with its own bays
  const whole=[0,1,2].map(j=>Array.from(array.slice((i+j)*5,(i+j)*5+5))),own=part.recolour?.get((i-part.start)/3);
  for(const [v,tint,stretch] of own||!part.stretches?[[whole,own,null]]:stretchPieces(part,whole)){
  const a=new THREE.Vector3(...v[0]),b=new THREE.Vector3(...v[1]),c=new THREE.Vector3(...v[2]),n=b.clone().sub(a).cross(c.clone().sub(a)).multiplyScalar(flip);
  const area=n.length()/2;if(area<.005)continue;n.normalize();
  const triangle={v,n,area,samples:[sample(pixels,(v[0][3]+v[1][3]+v[2][3])/3,(v[0][4]+v[1][4]+v[2][4])/3)]};triangle.tint=tint;triangle.stretch=stretch||null;triangles.push(triangle);
  if(Math.abs(n.y)>.12&&!(foot!==null&&n.y>0&&leanWall(n.y,Math.min(a.y,b.y,c.y),Math.max(a.y,b.y,c.y),foot))){roof.push(triangle);continue;} // a wall leaning back on a house seen to have them is a face like any other wall's (the faces below carry `lean`), not roof
  const d=n.x*a.x+n.z*a.z,key=`${Math.round(n.x*40)},${Math.round(n.z*40)},${Math.round(d*5)}${triangle.tint?'|'+triangle.tint.join(','):''}${stretch?'|s'+part.stretches.indexOf(stretch):''}`; // a stretch's walls are faces of their own, also beside a stretch of the same colour: each is a house with its own floors and bays
  if(!faces.has(key))faces.set(key,{tint:triangle.tint,stretch:triangle.stretch,normal:n,triangles:[],samples:[],s0:Infinity,s1:-Infinity,y0:Infinity,y1:-Infinity,windows:[]});
  const face=faces.get(key);face.triangles.push(triangle);face.samples.push(...triangle.samples);
  }
 }
 // The key's normal bins are ~1.4 degrees wide and d is taken from the world origin, so walls of one part metres apart
 // (a bent or stepped front, a parallel wall across a courtyard) shared a face, and windows, shop fronts and doors were
 // laid on the plane of its first triangle wherever any of its triangles covered the spot: slabs standing off the wall,
 // up to metres out in the street. Each face keeps only the triangles lying on its plane (largest triangle first); the
 // rest start faces of their own. The plane's horizontal normal is unit length: a wall leaning a few degrees left it
 // short, and elements placed at n*d (d hundreds of metres from the origin) landed metres in front of or behind the wall.
 // A leaning wall (|n.y| up to .12) moves `lean` metres back per metre of height: d is its offset at height yRef, and
 // elements are placed at the offset of their own height (FaceFrame.place), not 0.7 m off it six metres up.
 const planar=[];
 for(const face of faces.values()){const subs=[];
  for(const t of face.triangles.sort((a,b)=>b.area-a.area)){
   let f=subs.find(f=>t.v.every(v=>Math.abs(f.normal.x*v[0]+f.normal.z*v[2]+f.lean*(v[1]-f.yRef)-f.d)<PLANE_TOLERANCE));
   if(!f){const h=Math.hypot(t.n.x,t.n.z),n=new THREE.Vector3(t.n.x/h,t.n.y,t.n.z/h);f={tint:face.tint,stretch:face.stretch||null,normal:n,d:n.x*t.v[0][0]+n.z*t.v[0][2],yRef:t.v[0][1],lean:t.n.y/h,triangles:[],samples:[],s0:Infinity,s1:-Infinity,y0:Infinity,y1:-Infinity,windows:[]};subs.push(f);}
   f.triangles.push(t);f.samples.push(...t.samples);}
  planar.push(...subs);}
 // The keys' bins part one wall in two where its triangles' offsets (or normals) fall either side of a bin's edge: a gable
 // end in three triangles, two of them 4 cm off the third's plane, came out as two faces, neither whole under a window,
 // and the wall stood blank (the pavilions at 439,-611, 2026-12-25). A face joins the largest face in the bins round its
 // own whose plane all its corners lie on (PLANE_TOLERANCE), smallest first. Only for a part with an estimated front (the
 // city model's): the measured fronts of Helsinki's named buildings are chosen face by face as they were.
 if(part.facade?.estimated){const bin=f=>[Math.round(f.normal.x*40),Math.round(f.normal.z*40),Math.round(f.d*5)],at=new Map(),tint=f=>(f.tint?f.tint.join(','):'')+(f.stretch?'|s'+part.stretches.indexOf(f.stretch):'');
  planar.forEach((f,i)=>{f.order=i;f.area=f.triangles.reduce((sum,t)=>sum+t.area,0);const k=bin(f).join(',');if(!at.has(k))at.set(k,[]);at.get(k).push(f);});
  for(const f of [...planar].sort((p,q)=>p.area-q.area||q.order-p.order)){const [a,b,c]=bin(f);let into=null;
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)for(const g of at.get((a+i)+','+(b+j)+','+(c+k))||[]){
    if(g===f||g.gone||g.area<f.area||g.area===f.area&&g.order>f.order||tint(g)!==tint(f)||g.normal.x*f.normal.x+g.normal.z*f.normal.z<.9995||into&&g.area<=into.area)continue;
    if(f.triangles.every(t=>t.v.every(v=>Math.abs(g.normal.x*v[0]+g.normal.z*v[2]+g.lean*(v[1]-g.yRef)-g.d)<PLANE_TOLERANCE)))into=g;}
   if(into){into.triangles.push(...f.triangles);into.samples.push(...f.samples);into.area+=f.area;f.gone=true;}}
  for(let i=planar.length-1;i>=0;i--){const f=planar[i];if(f.gone)planar.splice(i,1);else{delete f.order;delete f.area;}}}
 for(const face of planar){
  const n=face.normal;face.d=n.x*face.triangles[0].v[0][0]+n.z*face.triangles[0].v[0][2];
  for(const t of face.triangles){t.local=t.v.map(v=>[v[0]*n.z-v[2]*n.x,v[1]]);for(const p of t.local){face.s0=Math.min(face.s0,p[0]);face.s1=Math.max(face.s1,p[0]);face.y0=Math.min(face.y0,p[1]);face.y1=Math.max(face.y1,p[1]);}}
  const width=face.s1-face.s0,height=face.y1-face.y0;
  // Never invent a generic window grid when the source doesn't provide evidence.
  if(pixels&&width>=2&&height>=3&&width<150&&height<85){
   const step=Math.max(.23,width/350,height/240),cols=Math.ceil(width/step),rows=Math.ceil(height/step),values=new Float32Array(cols*rows).fill(-1),colours=[];
   for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const s=face.s0+(x+.5)*step,h=face.y0+(y+.5)*step;
    for(const t of face.triangles){const [a,b,c]=t.local,den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<.00001)continue;
     const p=((b[1]-c[1])*(s-c[0])+(c[0]-b[0])*(h-c[1]))/den,q=((c[1]-a[1])*(s-c[0])+(a[0]-c[0])*(h-c[1]))/den,r=1-p-q;
     if(p<-.001||q<-.001||r<-.001)continue;
     const rgb=sample(pixels,p*t.v[0][3]+q*t.v[1][3]+r*t.v[2][3],p*t.v[0][4]+q*t.v[1][4]+r*t.v[2][4]);values[y*cols+x]=luminance(rgb);colours.push(rgb);break;
    }
   }
   face.samples=colours.length?colours:face.samples;
   const bright=luminance(colour(face.samples,true));
   if(bright>.29)face.windows=findWindowRegions(values,cols,rows,step,Math.min(.38,bright*.57)).map(w=>({...w,x:w.x+face.s0,y:w.y+face.y0})).filter(w=>w.y>face.y0+1.6&&w.y+w.h<face.y1-.4);
  }
  face.color=colour(face.samples,true);
 }
 return {faces:planar,roof,triangles};
}

export function createModelledBuilding(array,part,pixels,texture=null,includeHero=true){
 const analysis=analyseBuilding(array,part,pixels),walls=[],roofs=[],wallColours=[],roofColours=[],wallUV=[],roofUV=[],trim=[],glazing=[],ridges=[],stretchPlaster=[]; // stretchPlaster: [first wall vertex, count] of every face of a stretch seen to be rendered (its own `plaster`, below)
 function triangles(items,rgb,positions,colours){const color=new THREE.Color(...rgb).convertSRGBToLinear();for(const t of items)for(const v of t.v){positions.push(v[0],v[1],v[2]);colours.push(color.r,color.g,color.b);(positions===walls?wallUV:roofUV).push(v[3],v[4]);}}
 function box(face,s,y,w,h,depth,offset,target){const n=face.normal,g=new THREE.BoxGeometry(w,h,depth),d=face.d-(face.lean||0)*(y-(face.yRef||0));g.rotateY(Math.atan2(n.x,n.z));g.translate(n.z*s+n.x*(d+offset),y,-n.x*s+n.z*(d+offset));target.push(g);}
 let windows=0,provisional=false;const authoredFaces=[];
 // Listed smeared-atlas shells: flat photo-guided colours, no pixel-inferred windows.
 const clean=cleanWaterfrontShell(part);
 // Senate Square → Mikonkatu corridor: measured shells recoloured, authored fronts.
 const corridor=corridorBuilding(part.ratu);
 // Cities built from OSM: façades described from street-level photos (facades.json).
 const described=part.facade;
 for(const f of analysis.faces){
  const front=corridor&&corridorFront(corridor,f);
  if(isSokosFront(part.ratu,f)){authoredFaces.push(...createSokosFace(f).meshes);continue;}
  if(isLasipalatsiFront(part.ratu,f))continue;
  if(isPalaceRestaurantFront(part.ratu,f))continue;
  if(isMarketHallSide(part.ratu,f))continue;
  if(part.ratu===5&&isGovernmentFront(f))continue;
  if(isWaterfrontFront(part.ratu,f))continue;
  if(isSugarCubeFront(part.ratu,f))continue;
  if(isForumFront(part.ratu,f))continue;
  if(corridor){f.windows=[];f.color=hexRGB(front?.wall||corridor.wall);}
  else if(described){f.windows=[];f.color=hexRGB(described.wall);}
  else if(clean)f.windows=[];
  else if(!pixels&&!f.windows.length&&!part.noFacade&&![23,1707,324].includes(part.ratu)){
   f.windows=provisionalWindows(f);if(f.windows.length){provisional=true;f.color=[.73,.72,.67];}
  }
  else if(!pixels&&!f.windows.length&&part.noFacade&&!part.blank&&/kirke|kapel|tårn/i.test(part.name||''))f.windows=churchWindows(f); // churches and towers: tall windows, wall colour kept. Not on one seen to have none of that kind (house-colours.json `windows: false`): the Round Tower stood with a church's windows painted flat across its drum, showing as dark strips
  // Untextured meshes from a city's official model can carry their own wall and roof colours.
  if(!pixels&&!described&&!corridor&&!clean&&part.roofColor&&part.color)f.color=part.color;
  if(f.tint&&!pixels&&!described&&!corridor&&!clean)f.color=f.tint; // block wall completing a named building
  if(f.tint&&part.stretches&&!pixels&&!corridor&&!clean)f.color=f.tint; // a stretch of a row seen in its own colour, on a looked-at house too
  if(f.stretch?.facade?.plaster)stretchPlaster.push([walls.length/3,f.triangles.length*3]);
  triangles(f.triangles,clean?clean.wallRGB:part.ratu===324?[.65,.55,.47]:part.ratu===23?[.83,.8,.71]:f.color,walls,wallColours);
  for(const w of f.windows){const s=w.x+w.w/2,y=w.y+w.h/2,frame=.085;windows++;
   // Opaque glazing sits behind the raised reveal and frame, producing real depth.
   box(f,s,y,w.w,w.h,.045,.04,glazing);
   for(const x of [w.x,w.x+w.w])box(f,x,y,frame,w.h+.13,.19,.105,trim);
   for(const y of [w.y,w.y+w.h])box(f,s,y,w.w+.16,frame,.19,.105,trim);
   box(f,s,w.y-.055,w.w+.31,.12,.36,.17,trim);
   if(w.w>.8)box(f,s,y,.055,w.h,.075,.11,trim);
   if(w.h>1.5)box(f,s,w.y+w.h*.65,w.w,.055,.075,.11,trim);
  }
  // Horizontal eaves are derived from actual mesh boundary edges, not bbox spans.
  const edges=new Map();
  for(const t of f.triangles)for(let i=0;i<3;i++){const a=t.local[i],b=t.local[(i+1)%3];if(Math.abs(a[1]-b[1])>.03||Math.abs(a[0]-b[0])<1)continue;const key=[a[0],b[0]].sort((a,b)=>a-b).map(x=>x.toFixed(2)).join(':')+':'+a[1].toFixed(2);if(edges.has(key))edges.delete(key);else edges.set(key,[a,b]);}
  for(const [a,b] of edges.values())if(a[1]>f.y0+3&&!front&&!described){box(f,(a[0]+b[0])/2,a[1]-.10,Math.abs(a[0]-b[0]),.20,.28,.08,trim);}
 }
 for(const t of analysis.roof)triangles([t],!pixels&&!described&&!corridor&&!clean&&part.roofColor?(t.n.y>.25?part.roofColor:part.color):described?hexRGB(Math.abs(t.n.y)>.25?described.roof:described.wall):corridor?(t.n.y>.25?hexRGB(corridor.roof):hexRGB(corridor.wall)):clean?(t.n.y>.25?clean.roofRGB:clean.wallRGB):part.ratu===405?(t.n.y>.25?[.35,.34,.30]:[.64,.63,.59]):part.ratu===324?(t.n.y>.25?[.28,.39,.35]:[.65,.55,.47]):part.ratu===23?(t.n.y>.12&&t.v.every(v=>v[1]>6)?[.29,.34,.33]:[.83,.8,.71]):provisional&&t.n.y>.12?[.30,.34,.35]:colour(t.samples,false),roofs,roofColours);
 // Mesh-space roof seams accent the genuine pitches and ridgelines.
 const edgeMap=new Map();
 for(const t of analysis.roof)for(let i=0;i<3;i++){const a=t.v[i].slice(0,3),b=t.v[(i+1)%3].slice(0,3),key=[a.map(v=>v.toFixed(2)).join(','),b.map(v=>v.toFixed(2)).join(',')].sort().join('|');const prev=edgeMap.get(key);if(prev){if(Math.abs(prev.normal.dot(t.n))<.92)prev.ridge=true;}else edgeMap.set(key,{a,b,normal:t.n,ridge:false});}
 const earthwork=!!part.embankment||/^volden$|bastion|skanse/i.test(part.name||''); // ramparts: no ridge seams (dark lines along the banks' crests and slope breaks), chimneys or dormers
 for(const e of edgeMap.values())if(e.ridge&&!earthwork){const a=new THREE.Vector3(...e.a),b=new THREE.Vector3(...e.b),length=a.distanceTo(b);if(length<1||length>100)continue;const g=new THREE.CylinderGeometry(.055,.055,length,5);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize()));g.translate(...a.add(b).multiplyScalar(.5).toArray());ridges.push(g);}
 // Chimney stacks on the ridges of the city model's pitched roofs (houses up to ~30 m): two or three per house.
 const chimneys=[];
 if(part.roofColor&&part.height<30&&part.height>6&&!earthwork){
  const ridgesFlat=[...edgeMap.values()].filter(e=>e.ridge&&Math.abs(e.a[1]-e.b[1])<.3).map(e=>({e,l:Math.hypot(e.a[0]-e.b[0],e.a[2]-e.b[2])})).filter(r=>r.l>4).sort((a,b)=>b.l-a.l).slice(0,2);
  let k=0;for(const {e,l} of ridgesFlat)for(const f of l>14?[.22,.78]:[.5]){if(k++>=3)break;const x=e.a[0]+(e.b[0]-e.a[0])*f,y=e.a[1]+(e.b[1]-e.a[1])*f,z=e.a[2]+(e.b[2]-e.a[2])*f,yaw=Math.atan2(e.b[0]-e.a[0],e.b[2]-e.a[2]);
   const g=new THREE.BoxGeometry(.75,1.5,1.1);g.rotateY(yaw);g.translate(x,y+.45,z);chimneys.push(g);const c=new THREE.BoxGeometry(.95,.14,1.3);c.rotateY(yaw);c.translate(x,y+1.25,z);chimneys.push(c);}
 }
 // Dormers: a row of small windowed dormers on each pitched roof plane of older houses (the Copenhagen roofline).
 const dormerWalls=[],dormerRoofs=[],dormerGlass=[],dormerFrames=[];
 if(!texture&&part.roofColor&&part.height>8&&part.height<32&&!part.modern&&!(part.year>1935)&&!earthwork&&!part.noDormers){
  const planes=new Map();
  for(const t of analysis.roof){if(t.n.y<.4||t.n.y>.9)continue;const hx=t.n.x,hz=t.n.z,hl=Math.hypot(hx,hz);if(hl<.2)continue;const v0=t.v[0],d=t.n.x*v0[0]+t.n.y*v0[1]+t.n.z*v0[2];
   const key=`${Math.round(Math.atan2(hx,hz)*20)}:${Math.round(t.n.y*20)}:${Math.round(d)}`;if(!planes.has(key))planes.set(key,{n:t.n,h:[hx/hl,hz/hl],tris:[]});planes.get(key).tris.push(t);}
  let count=0;
  for(const pl of planes.values()){
   const [hx,hz]=pl.h,ax=-hz,az=hx,loc=v=>[v[0]*ax+v[2]*az,v[1]];let ymin=Infinity,ymax=-Infinity;
   for(const t of pl.tris)for(const v of t.v){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);}
   if(ymax-ymin<2.6)continue;const yd=ymin+(ymax-ymin)*.3;
   // along-range of the plane at the dormer height
   let lo=Infinity,hi=-Infinity;for(const t of pl.tris){const L=t.v.map(loc);for(let i=0;i<3;i++){const a=L[i],b=L[(i+1)%3];if((a[1]-yd)*(b[1]-yd)>0||a[1]===b[1])continue;const s=a[0]+(b[0]-a[0])*(yd-a[1])/(b[1]-a[1]);lo=Math.min(lo,s);hi=Math.max(hi,s);}}
   if(!(hi-lo>4.5))continue;
   const n=Math.max(1,Math.floor((hi-lo-2.4)/3.6)),step=(hi-lo)/(n+1),yaw=Math.atan2(hx,hz);
   // A dormer stands where the roof is. One plane's key (bins of the normal, and its distance from the world origin to
   // the metre) can hold the roofs of two wings in line, with a yard between them, and roofs metres apart behind one
   // another: a row laid along the whole range and set on the first triangle's plane put dormers in the air (one hung
   // 8 m off the roof over a shed by Langebro). Each is set on the roof triangle that holds its spot, found in the
   // plane's own flat coordinates (along the eaves, height) and taken back to 3D on that triangle; none where the
   // middle or either cheek has no roof under it.
   const flat=pl.tris.map(t=>t.v.map(loc)),roofAt=(s,y)=>{for(let i=0;i<flat.length;i++){const [a,b,c]=flat[i],q=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(q)<1e-9)continue;const u=((b[1]-c[1])*(s-c[0])+(c[0]-b[0])*(y-c[1]))/q,w=((c[1]-a[1])*(s-c[0])+(a[0]-c[0])*(y-c[1]))/q;if(u<-.001||w<-.001||u+w>1.001)continue;const v=pl.tris[i].v,k=1-u-w;return [u*v[0][0]+w*v[1][0]+k*v[2][0],u*v[0][2]+w*v[1][2]+k*v[2][2]];}return null;};
   for(let k=1;k<=n&&count<14;k++){const s0=lo+step*k,at=roofAt(s0,yd);if(!at||!roofAt(s0-.7,yd)||!roofAt(s0+.7,yd))continue;
    const px=at[0],pz=at[1],W=1.15,H=1.25,D=2,cx=px+hx*(.25-D/2),cz=pz+hz*(.25-D/2);
    const put=(g,list,y,ox=0,oz=0)=>{g.rotateY(yaw);g.translate(cx+hx*oz+ax*ox,y,cz+hz*oz+az*ox);list.push(g);};
    put(new THREE.BoxGeometry(W,H,D),dormerWalls,yd+H/2-.2);
    for(const sg of [-1,1]){const r=new THREE.BoxGeometry(W*.62,.08,D+.25);r.rotateZ(sg*-.62);r.translate(sg*W*.26,0,0);put(r,dormerRoofs,yd+H-.2+.2);}
    put(new THREE.BoxGeometry(W*.7,H*.66,.04),dormerFrames,yd+H*.47-.2,0,D/2+.01);put(new THREE.BoxGeometry(W*.56,H*.54,.04),dormerGlass,yd+H*.47-.2,0,D/2+.03);count++;}
  }
 }
 const meshes=[];
 const occlusion={opacity:1,clearTime:1};
 function mesh(g,material){if(!g)return;material.transparent=true;material.forceSinglePass=true;const m=new THREE.Mesh(g,material);m.castShadow=true;m.receiveShadow=true;m.userData.occlusion=occlusion;m.userData.box=new THREE.Box3(new THREE.Vector3(part.bbox[0]-.5,(part.base||0)-.5,part.bbox[1]-.5),new THREE.Vector3(part.bbox[2]+.5,(part.base||0)+part.height+.5,part.bbox[3]+.5));meshes.push(m);}
 function shell(p,c,roughness,metalness,map=texture){if(!p.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(p===walls?wallUV:roofUV,2));creasedShellNormals(g);g.computeBoundingSphere();mesh(g,new THREE.MeshStandardMaterial({map,vertexColors:!map,roughness,metalness,side:THREE.DoubleSide}));meshes.at(-1).userData.shell=true;}
 if(part.ratu===324||clean||corridor||described)texture=null; // clean granite/copper on the measured whole station; no baked trees/shadows
 if(!texture&&walls.length&&roofs.length){ // untextured: walls and roofs in one shell mesh
  for(const [to,from] of [[walls,roofs],[wallColours,roofColours],[wallUV,roofUV]])for(let i=0;i<from.length;i++)to.push(from[i]); /* not push(...roofs): a large part (48,903 vertices, Sydhavn) overflowed the call stack and failed its whole tile's details */roofs.length=0;roofColours.length=0;roofUV.length=0;
  shell(walls,wallColours,.78,.06);meshes.at(-1).userData.role='facade';if(provisional)meshes.at(-1).userData.provisional=true;
 }else{
 shell(walls,wallColours,.86,.02);if(walls.length)meshes.at(-1).userData.role='facade';
 if(walls.length&&provisional)meshes.at(-1).userData.provisional=true;
 shell(roofs,roofColours,.49,.28,part.ratu===405?null:texture);if(roofs.length)meshes.at(-1).userData.role='roof';
 }
 if(includeHero)for(const m of part.ratu===410?[...createWaterfrontFront(410),...createMarketHallSides()]:part.ratu===488?createPalaceRestaurantFront():part.ratu===944?createLasipalatsiFront():part.ratu===588?createForumFront():part.ratu===1707?createSugarCubeFront():part.ratu===5?createGovernmentFront():createWaterfrontFront(part.ratu)){mesh(m.geometry,m.material);meshes.at(-1).userData.shell=true;}
 // Batch the individual Sokos elevations by material, not one draw per face.
 const authoredBatches=new Map();
 for(const m of authoredFaces){const key=[m.material.color.getHex(),m.material.roughness,m.material.metalness].join(':');
  if(!authoredBatches.has(key))authoredBatches.set(key,{material:m.material,geometries:[]});
  else m.material.dispose();
  authoredBatches.get(key).geometries.push(m.geometry);
 }
 for(const {material,geometries} of authoredBatches.values()){
  mesh(mergeGeometries(geometries),material);meshes.at(-1).userData.shell=true;meshes.at(-1).userData.sokos=true;
  geometries.forEach(g=>g.dispose());
 }
 if(part.ratu===23)for(const f of analysis.faces)for(const m of createPalaceWingDetails(f)){mesh(m.geometry,m.material);meshes.at(-1).userData.shell=true;}
 if(corridor){const r=createCorridorFacade(part,analysis.faces,corridor);for(const m of r.meshes){mesh(m.geometry,m.material);meshes.at(-1).userData.shell=true;meshes.at(-1).userData.corridor=true;}windows+=r.windows;}
 // Trim, ridge seams and chimneys share one vertex-coloured mesh; with a described front they join its relief,
 // and the generated window glazing joins its glass (three draw calls per building instead of six).
 // A board front that leans back (part.leanWalls: the stage school and the film school on Kanonbådsvej; street views of
 // Apr 2026: grey-brown boards laid flat on a wall leaning back from the ground, windows boxed out upright through it).
 // The estimated front puts nothing on it (one storey of 4 m, the ground floor solid): it stood as one flat face 40 m
 // long. The boards' joints are thin dark lines along the wall every LEAN_FRONT.board m of height; a row of upright
 // windows stands LEAN_FRONT.sill over the street (part.street, set where the tile is prepared; the face's foot without
 // it), each in a box that is flush with the wall at its sill and stands out of the slope at its head.
 const leanBoards=[],leanFrames=[],leanFoot=part.leanWalls?part.street??Math.min(...analysis.faces.filter(f=>f.lean>.2).map(f=>f.y0)):0; // the joints' heights are counted from one level for the whole house: counted from each face's own foot they stepped at the diagonal between a wall's two triangles
 if(part.leanWalls&&!part.leanPlain)for(const f of analysis.faces){if(!(f.lean>.2))continue;const L=LEAN_FRONT,F=new FaceFrame(f);
  // each joint on its own triangle's plane (a face can hold two triangles of a twisted wall, centimetres apart at their far corners)
  for(const t of f.triangles){const h=Math.hypot(t.n.x,t.n.z),own={normal:{x:t.n.x/h,z:t.n.z/h},lean:t.n.y/h,yRef:t.v[0][1]};own.d=own.normal.x*t.v[0][0]+own.normal.z*t.v[0][2];const loc=t.v.map(v=>[v[0]*own.normal.z-v[2]*own.normal.x,v[1]]);
   for(let y=leanFoot+L.board;y<f.y1-.15;y+=L.board){if(y<f.y0+.1)continue;const xs=[];for(let i=0;i<3;i++){const a=loc[i],b=loc[(i+1)%3];if((a[1]-y)*(b[1]-y)<0)xs.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));}
    if(xs.length===2&&Math.abs(xs[1]-xs[0])>.5)box(own,(xs[0]+xs[1])/2,y,Math.abs(xs[1]-xs[0]),.045,.07,-.005,leanBoards);}} // 3 cm proud of the slope at its middle
  const H=L.height+2*L.frame,yc=Math.max((part.street??f.y0)+L.sill,f.y0+.05)+L.frame+L.height/2,front=f.lean*H/2+.04,depth=f.lean*H+.12; // the sill over the street, not over the face's foot where the wall begins on a base
  for(let s=f.s0+L.pitch/2;s<f.s1-L.width;s+=L.pitch){if(!F.rect(s-L.width/2-L.frame,s+L.width/2+L.frame,yc-H/2,yc+H/2))continue;
   box(f,s,yc,L.width+2*L.frame,H,depth,front-depth,leanFrames);box(f,s,yc,L.width,L.height,.05,front-.02,glazing);windows++;}}
 const tint=(list,hex)=>{const c=new THREE.Color(hex);return list.map(g0=>{const g=g0.index?g0.toNonIndexed():g0;if(g!==g0)g0.dispose();const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));if(g.attributes.uv)g.deleteAttribute('uv');return g;});};
 const hexArr=a=>'#'+a.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');
 let plain=[...tint(trim,part.ratu===324?'#927e60':'#d6d1c4'),...(leanBoards.length?tint(leanBoards,hexArr((part.color||[.5,.5,.5]).map(v=>v*.55))):[]),...(leanFrames.length?tint(leanFrames,hexArr((part.color||[.5,.5,.5]).map(v=>v*.72))):[]),...tint(ridges,'#606869'),...tint(chimneys,'#8b4b3c'),...(dormerWalls.length?[...tint(dormerWalls,hexArr((part.roofColor||[.3,.3,.3]).map(v=>v*1.08+.03))),...tint(dormerRoofs,hexArr((part.roofColor||[.3,.3,.3]).map(v=>v*.82))),...tint(dormerFrames,'#e9e5da')]:[])];
 let glass=[...tint(glazing,'#263e4d'),...tint(dormerGlass,'#22313a')];
 // A row seen in stretches: each stretch is a house, and gets the front of one (facade-data.js gives every stretch its own: floors, windows,
 // surrounds, shop floor from its own colour and what was seen of it). Before, the whole row wore the part's one front: brick sills and a
 // brick cornice ran on across a pale rendered house (Østergade, 29 Dec 2026).
 const fronts=()=>{const S=(part.stretches||[]).filter(s=>s.facade);if(!S.length)return createFacade(analysis.faces,described,part.shops,part.arcades);
  const out={triangles:0,windows:0,glass:[],relief:[],signs:[]};
  for(const [F,spec] of [[analysis.faces.filter(f=>!S.includes(f.stretch)),described],...S.map(s=>[analysis.faces.filter(f=>f.stretch===s),s.facade])]){if(!F.length||spec.blank)continue;const r=createFacade(F,spec,part.shops,part.arcades);out.triangles+=r.triangles||0;out.windows+=r.windows||0;for(const k of ['glass','relief','signs'])if(r[k])out[k].push(r[k]);}
  const one=l=>l.length>1?mergeGeometries(l):l[0]||null;return {...out,glass:one(out.glass),relief:one(out.relief),signs:one(out.signs)};};
 if(described){const r=described.blank?{windows:0} /* a wall seen with nothing in it (facade-data.js blankFacade) */:fronts(),m=facadeMaterials();windows+=r.windows;
  /* merge only matching layouts (position, normal, colour; non-indexed): BoxGeometry carries uvs the facade batches do not, and a mismatch made mergeGeometries return null, dropping all glass */
  const same=list=>list.map(g0=>{let g=g0.index?g0.toNonIndexed():g0;for(const k of Object.keys(g.attributes))if(!['position','normal','color'].includes(k))g.deleteAttribute(k);if(!g.attributes.normal)g.computeVertexNormals();return g;});
  plain=same(plain);glass=same(glass);if(r.relief)r.relief=same([r.relief])[0];if(r.glass)r.glass=same([r.glass])[0];
  const relief=r.relief?mergeGeometries([r.relief,...plain]):(plain.length?mergeGeometries(plain):null);if(r.relief)r.relief.dispose();plain.forEach(g=>g.dispose());plain=[];
  const glassAll=r.glass?mergeGeometries([r.glass,...glass]):(glass.length?mergeGeometries(glass):null);if(r.glass)r.glass.dispose();glass.forEach(g=>g.dispose());glass=[];
  if(r.signs){const sm=new THREE.MeshStandardMaterial({roughness:.6});sm.userData.signs=true;mesh(r.signs,sm);meshes.at(-1).userData.role='signs';}
  // Glass and relief in one mesh (one draw call per building); aGlass marks the glazing for its roughness and night glow.
  const wallFlag=described.plaster?PLASTER_FLAG:0; // a house seen to be rendered: its walls and relief say so to the wall shader (facade-grain.js), which lays bricks by colour
  const flag=(g,v)=>{if(g)g.setAttribute('aGlass',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v),1));return g;};
  const parts=[flag(glassAll,part.noFacade&&/kirke|kapel|tårn/i.test(part.name||'')?.45:1),flag(relief,wallFlag)].filter(Boolean); // church glass (<.5) stays dark at night: no lit-flat stripes on tall windowsm.glass.dispose();m.relief.dispose();
  // Untextured: the wall/roof shell joins the same mesh (one draw call per building). It stays a shell for the
  // camera fade, shadows and LOD; the loader adds the wall grain and the window glow to its material.
  const shellIdx=!texture?meshes.findIndex(m=>m.userData.shell&&m.userData.role==='facade'&&!m.material.map):-1;
  if(shellIdx>=0&&parts.length){const sh=meshes[shellIdx];const sg=same([sh.geometry])[0];flag(sg,wallFlag);{const a=sg.attributes.aGlass.array;for(const [v0,n] of stretchPlaster)if(v0+n<=a.length)a.fill(PLASTER_FLAG,v0,v0+n);} /* a stretch seen to be rendered (its `front.material`) in a row that is not: the wall shader lays bricks by colour, and a house of beige stone panels stood in beige brick (Østergade's corner at Kongens Nytorv) */parts.push(sg);meshes.splice(shellIdx,1);sh.material.dispose();}
  if(parts.length){const g=parts.length>1?mergeGeometries(parts):parts[0];parts.forEach(x=>x!==g&&x.dispose());g.computeBoundingSphere();const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,side:shellIdx>=0?THREE.DoubleSide:THREE.FrontSide});mat.userData.facadeCombined=true;mesh(g,mat);const u=meshes.at(-1).userData;
   if(shellIdx>=0){u.shell=true;u.role='facade';u.provisional=false;}else{u.role='facade-detail';u.provisional=true;}} // a shell is always drawn near; window-only batches stay out to the tile edge
 }
 if(plain.length){mesh(mergeGeometries(plain),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.12}));plain.forEach(g=>g.dispose());}
 if(glass.length){mesh(mergeGeometries(glass),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.19,metalness:.55}));glass.forEach(g=>g.dispose());}
 // Keep the inexpensive interim window batches at follow-camera distance;
 // otherwise a building becomes a blank block again beyond the detail radius.
 if(provisional)for(const m of meshes)if(!m.userData.shell)m.userData.provisional=true;
 return {meshes,windows,walls:analysis.faces.length};
}
