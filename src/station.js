import * as THREE from 'three';

// What stands on the street at a station (public/cities/copenhagen/stations.json, scripts/station-structures.mjs): the
// roofs on their columns, the glass pavilions, the stair heads and the towers. Until 25 Dec 2026 every one of them was
// a house: Nørreport's roofs stood as long plastered blocks with arched windows at the kerb, a stair down to the trains
// as a brick box with a window grid, a ventilation tower as a 12 m brick column.
//
// Nørreport as built (looked up in photographs of the station, 25 Dec; nothing is copied from them): white roofs with
// rounded outlines, thin at the edge and deeper toward the middle, planted on top, on slim steel columns; round glazed
// pavilions under them; glass cylinders for the ventilation towers; red letters with the station's name on one roof's
// edge. The outlines, places and sizes are the map's; what is interpreted is said in LOOK.
//
// Second pass the same day, after Daniel walked it ("that barrier should not be there", "you get the entry to metro and
// train there", "that house is on the bike path") and the place was laid over GeoDanmark's orthophoto: the towers are
// the surveyed eleven, about 10 m of frosted glass on a round timber bench; a way down is a well in the ground (the
// ground's materials leave it out, src/ground-pits.js) with granite steps, a landing and a dark way on, a rail round
// three sides (glass at the metro, steel bars under the roofs) and one down the middle; a pavilion is glass with a
// counter inside, not a wall; the plaza's pale lines lie on its dark paving (the paving itself is in the ground tiles).
export const LOOK={rim:.7,edge:.22,deep:.75,belly:3,column:.13,parapet:1.05,wall:.22,plinth:.12,band:.28,mullion:1.5,overhang:.3,letters:1.6,
 bench:{out:.55,seat:.46},counter:1.1,rail:1.05,railPost:1.3,kerb:.14,going:.3,rise:.165,portal:2.3,line:.1,lineStep:6};

const open=r=>{const o=r.map(p=>[p[0],p[1]]);if(o.length>1&&Math.hypot(o[0][0]-o[o.length-1][0],o[0][1]-o[o.length-1][1])<.01)o.pop();return o;};
const signed=o=>{let s=0;for(let i=0;i<o.length;i++){const a=o[i],b=o[(i+1)%o.length];s+=a[0]*b[1]-b[0]*a[1];}return s;};
// A ring moved inward by d (outward when d<0): each corner along the mean of its two edge normals.
export function inset(ring,d){const o=open(ring),n=o.length,sign=signed(o)>0?1:-1,out=[];
 for(let i=0;i<n;i++){const p=o[(i+n-1)%n],c=o[i],q=o[(i+1)%n],e1=[c[0]-p[0],c[1]-p[1]],e2=[q[0]-c[0],q[1]-c[1]],l1=Math.hypot(...e1)||1,l2=Math.hypot(...e2)||1,n1=[-e1[1]/l1*sign,e1[0]/l1*sign],n2=[-e2[1]/l2*sign,e2[0]/l2*sign];
  let mx=n1[0]+n2[0],mz=n1[1]+n2[1];const ml=Math.hypot(mx,mz)||1;mx/=ml;mz/=ml;const k=Math.min(2,1/Math.max(.5,mx*n1[0]+mz*n1[1]));out.push([c[0]+mx*d*k,c[1]+mz*d*k]);}
 return out;}
const area=o=>Math.abs(signed(o))/2;
// Corners added along the long edges so that no stretch is longer than step (a pavilion's glazing bars).
const divided=(ring,step)=>{const o=open(ring),out=[];for(let i=0;i<o.length;i++){const a=o[i],b=o[(i+1)%o.length],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/step));for(let k=0;k<n;k++)out.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}return out;};

// Triangles into flat position lists, one list per material.
function pile(){
 const lists=new Map(),get=k=>lists.get(k)||lists.set(k,[]).get(k);
 const tri=(k,a,b,c)=>get(k).push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);
 return {lists,
  // a band between ring a at height ya and ring b at yb (the same number of corners)
  band(k,a,ya,b,yb){for(let i=0;i<a.length;i++){const j=(i+1)%a.length,p=[a[i][0],ya,a[i][1]],q=[a[j][0],ya,a[j][1]],r=[b[j][0],yb,b[j][1]],s=[b[i][0],yb,b[i][1]];tri(k,p,q,r);tri(k,p,r,s);}},
  cap(k,ring,y){const pts=ring.map(p=>new THREE.Vector2(p[0],p[1]));for(const t of THREE.ShapeUtils.triangulateShape(pts,[]))tri(k,[pts[t[0]].x,y,pts[t[0]].y],[pts[t[1]].x,y,pts[t[1]].y],[pts[t[2]].x,y,pts[t[2]].y]);},
  cylinder(k,x,z,r,y0,y1,sides=14){const c=[];for(let i=0;i<sides;i++){const a=i/sides*Math.PI*2;c.push([x+Math.cos(a)*r,z+Math.sin(a)*r]);}this.band(k,c,y0,c,y1);this.cap(k,c,y1);},
  post(k,x,z,w,y0,y1){const h=w/2,c=[[x-h,z-h],[x+h,z-h],[x+h,z+h],[x-h,z+h]];this.band(k,c,y0,c,y1);},
  quad(k,a,b,c,d){tri(k,a,b,c);tri(k,a,c,d);},
  // a bar of square section w from point a to point b (both [x,y,z])
  bar(k,a,b,w){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1,ux=dx/l,uy=dy/l,uz=dz/l;let sx=-uz,sz=ux;const sl=Math.hypot(sx,sz);if(sl<1e-6){sx=1;sz=0;}else{sx/=sl;sz/=sl;}const tx=uy*sz,ty=uz*sx-ux*sz,tz=-uy*sx,h=w/2;
   const at=(p,i,j)=>[p[0]+sx*h*i+tx*h*j,p[1]+ty*h*j,p[2]+sz*h*i+tz*h*j],A=[at(a,-1,-1),at(a,1,-1),at(a,1,1),at(a,-1,1)],B=[at(b,-1,-1),at(b,1,-1),at(b,1,1),at(b,-1,1)];for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(k,A[i],A[j],B[j],B[i]);}}};
}

function letters(text){
 if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=2048;c.height=128;const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.fillStyle='#e3262c';g.textBaseline='middle';g.textAlign='center';g.font='700 108px "Helvetica Neue",Arial,sans-serif';
 const n=text.length,step=c.width/(n+.5);for(let i=0;i<n;i++)g.fillText(text[i],step*(i+.75),c.height/2+4);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}

// file: stations.json; buildings: the city pack's (the footprints named in it); groundAt(x,z). -> {group, obstacles, wells (for the ground: setPits)}
export function createStationStructures(file,buildings,groundAt){
 const group=new THREE.Group();group.name='Station roofs, pavilions, stair heads and towers';const obstacles=[],P=pile(),L=LOOK,byId=new Map(buildings.map(b=>[b.id,b]));
 const solid=(id,x,z,r,height,part)=>{const ring=[];for(let i=0;i<8;i++){const a=i/8*Math.PI*2;ring.push([x+Math.cos(a)*r,z+Math.sin(a)*r]);}obstacles.push({id,kind:'station',part,rings:[ring],bbox:[x-r,z-r,x+r,z+r],height});};
 const solidRing=(id,ring,height,part)=>{const xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);obstacles.push({id,kind:'station',part,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height});};
 for(const [n,r] of (file.roofs||[]).entries()){
  const o=open(r.ring),cx=o.reduce((s,p)=>s+p[0],0)/o.length,cz=o.reduce((s,p)=>s+p[1],0)/o.length,g=Math.max(groundAt(cx,cz)||0,...(r.posts||[]).map(p=>groundAt(p[0],p[1])||0)),yb=g+r.clear,yt=yb+L.deep,ye=yt-L.edge;
  const belly=Math.min(L.belly,Math.sqrt(area(o))/5),r1=inset(o,L.rim),r2=inset(o,belly);
  P.band('concrete',o,yt,r1,yt);P.cap('sedum',r1,yt+.015);P.band('concrete',o,yt,o,ye);P.band('soffit',o,ye,r2,yb);P.cap('soffit',r2,yb);
  for(const [i,p] of (r.posts||[]).entries()){P.cylinder('steel',p[0],p[1],L.column,groundAt(p[0],p[1])||g,yb+.3,10);solid(`station-column-${n}-${i}`,p[0],p[1],L.column+.05,r.clear,'column');}
  if(r.sign){const map=letters(r.sign.text);if(map){const [a,b]=[r.sign.a,r.sign.b],len=Math.hypot(b[0]-a[0],b[1]-a[1]),w=Math.min(len-1.5,r.sign.text.length*1.25),mx=(a[0]+b[0])/2-r.sign.out[0]*.12,mz=(a[1]+b[1])/2-r.sign.out[1]*.12,material=new THREE.MeshBasicMaterial({map,transparent:true,alphaTest:.35,side:THREE.FrontSide});
    for(const turn of [0,Math.PI]){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,L.letters),material);m.position.set(mx,yt+.04+L.letters/2,mz);m.rotation.y=Math.atan2(r.sign.out[0],r.sign.out[1])+turn;m.name='Station name on the roof edge';group.add(m);}}}
 }
 const ringOf=o=>o.ring||byId.get(o.id)?.rings?.[0];
 for(const p of file.pavilions||[]){const ring=ringOf(p);if(!ring)continue;const o=divided(ring,L.mullion),g=Math.min(...o.map(q=>groundAt(q[0],q[1])||0)),top=g+p.h,glassTop=top-(p.under?0:L.band);
  P.band('frame',o,g,o,g+L.plinth);P.band('glass',o,g+L.plinth,o,glassTop-L.band);P.band('concrete',o,glassTop-L.band,o,glassTop);
  for(const q of o)P.post('frame',q[0],q[1],.07,g+L.plinth,glassTop-L.band);
  if(!p.under){const out=inset(o,-L.overhang);P.band('concrete',out,top,out,glassTop);P.cap('concrete',out,top);P.cap('concrete',out,glassTop);}
  if(p.lift){const car=inset(open(ring),.35);if(area(car)>1){P.band('steel',car,g,car,top-.5);P.cap('steel',car,top-.5);}} // the lift's car behind the glass
  else if(area(o)>45){const c=inset(open(ring),Math.min(2.6,Math.sqrt(area(o))/3.2));if(area(c)>4){P.band('core',c,g,c,g+L.counter);P.cap('core',c,g+L.counter);}} // a shop's counter: the first version had a wall up to the roof here ("that wall which in reality is not there")
 }
 // the ways down
 const wells=[];
 for(const [n,w] of (file.wells||[]).entries()){const [cx,cz]=w.at,a=w.half[0],b=w.half[1],ux=Math.cos(w.yaw),uz=Math.sin(w.yaw),vx=-uz,vz=ux,g=groundAt(cx,cz)||0,at=(l,t,y)=>[cx+l*ux+t*vx,y,cz+l*uz+t*vz];
  const steps=w.steps||Math.max(4,Math.floor((2*a-1.2)/L.going)),D=steps*L.rise,foot=-a+steps*L.going;wells.push({at:w.at,yaw:w.yaw,half:[a,b]});
  for(let i=0;i<steps;i++){const l0=-a+i*L.going,l1=l0+L.going,y=g-(i+1)*L.rise;P.quad('granite',at(l0,-b,y+L.rise),at(l0,b,y+L.rise),at(l0,b,y),at(l0,-b,y));P.quad('tread',at(l0,-b,y),at(l0,b,y),at(l1,b,y),at(l1,-b,y));} // riser, tread
  P.quad('tread',at(foot,-b,g-D),at(foot,b,g-D),at(a,b,g-D),at(a,-b,g-D)); // the landing
  for(const t of [-b,b])P.quad('granite',at(-a,t,g),at(a,t,g),at(a,t,g-D-.05),at(-a,t,g-D-.05)); // the side walls
  const lintel=Math.max(g-D,g-D+L.portal>g-.25?g-.25:g-D+L.portal);P.quad('granite',at(a,-b,g),at(a,b,g),at(a,b,lintel),at(a,-b,lintel));P.quad('dark',at(a-.02,-b,lintel),at(a-.02,b,lintel),at(a-.02,b,g-D),at(a-.02,-b,g-D)); // the end wall, and the way on under it
  // the rail round three sides, on a kerb
  const sides=[[[-a,-b],[a,-b]],[[a,-b],[a,b]],[[a,b],[-a,b]]],k=L.kerb,glass=w.rail!=='steel';
  for(const [[l0,t0],[l1,t1]] of sides){const len=Math.hypot(l1-l0,t1-t0),m=Math.max(1,Math.round(len/L.railPost));P.bar('concrete',at(l0,t0,g+k/2),at(l1,t1,g+k/2),k);P.bar('steel',at(l0,t0,g+L.rail),at(l1,t1,g+L.rail),.05);
   for(let i=0;i<=m;i++){const l=l0+(l1-l0)*i/m,t=t0+(t1-t0)*i/m;P.bar('steel',at(l,t,g+k),at(l,t,g+L.rail),.045);}
   if(glass)P.quad('glass',at(l0,t0,g+k),at(l1,t1,g+k),at(l1,t1,g+L.rail-.04),at(l0,t0,g+L.rail-.04));else for(const h of [.3,.55,.8])P.bar('steel',at(l0,t0,g+h),at(l1,t1,g+h),.03);}
  P.bar('steel',at(-a,0,g+.9),at(foot,0,g-D+.9),.05);for(let i=0;i<=steps;i+=4)P.bar('steel',at(-a+i*L.going,0,g-i*L.rise),at(-a+i*L.going,0,g-i*L.rise+.9),.04); // the rail down the middle
  solidRing(`station-well-${n}`,[[-a-.2,-b-.2],[a+.2,-b-.2],[a+.2,b+.2],[-a-.2,b+.2]].map(([l,t])=>[cx+l*ux+t*vx,cz+l*uz+t*vz]),L.rail,'well'); // closed to feet and wheels: the ground keeps its height here
 }
 // the plaza's pale lines, on the ground
 if(file.lines?.length){const pos=[],hw=(file.lineWidth||.24)/2;for(const [x1,z1,x2,z2] of file.lines){const len=Math.hypot(x2-x1,z2-z1),n=Math.max(1,Math.ceil(len/L.lineStep)),nx=-(z2-z1)/len*hw,nz=(x2-x1)/len*hw;
   for(let i=0;i<n;i++){const ax=x1+(x2-x1)*i/n,az=z1+(z2-z1)*i/n,bx=x1+(x2-x1)*(i+1)/n,bz=z1+(z2-z1)*(i+1)/n,ya=(groundAt(ax,az)||0)+L.line,yb=(groundAt(bx,bz)||0)+L.line;pos.push(ax-nx,ya,az-nz,ax+nx,ya,az+nz,bx+nx,yb,bz+nz,ax-nx,ya,az-nz,bx+nx,yb,bz+nz,bx-nx,yb,bz-nz);}}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.computeVertexNormals();const m=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:'#9c9b95',roughness:1,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.name='Station plaza lines';m.receiveShadow=true;group.add(m);}
 for(const s of file.stairs||[]){const ring=ringOf(s);if(!ring)continue;const o=open(ring),g=Math.max(...o.map(q=>groundAt(q[0],q[1])||0)),inner=inset(o,L.wall),y=g+L.parapet;
  P.band('stone',o,g-.3,o,y);P.band('stone',inner,g-.3,inner,y);P.band('stone',o,y,inner,y);P.cap('dark',inner,g+.04);}
 for(const [i,t] of (file.towers||[]).entries()){const [x,z]=t.at,g=groundAt(x,z)||0;
  if(t.bench){P.cylinder('wood',x,z,t.r+L.bench.out,g,g+L.bench.seat,24);P.cylinder('tower',x,z,t.r,g+L.bench.seat,g+t.h,24);P.cylinder('steel',x,z,t.r+.03,g+t.h,g+t.h+.1,24);solid(`station-tower-${i}`,x,z,t.r+L.bench.out,t.h,'tower');continue;} // a surveyed tower: frosted glass on a round timber bench
  P.cylinder('tower',x,z,t.r,g+.45,g+t.h,20);P.cylinder('steel',x,z,t.r+.07,g,g+.45,20);P.cylinder('steel',x,z,t.r+.04,g+t.h,g+t.h+.12,20);if(!t.id)solid(`station-tower-${i}`,x,z,t.r,t.h,'tower');}
 const materials={concrete:new THREE.MeshStandardMaterial({color:'#ecebe6',roughness:.85,side:THREE.DoubleSide}),sedum:new THREE.MeshStandardMaterial({color:'#7c8a4e',roughness:1,side:THREE.DoubleSide}),soffit:new THREE.MeshStandardMaterial({color:'#f1f0ec',roughness:.9,emissive:'#f1f0ec',emissiveIntensity:.2,side:THREE.DoubleSide}), /* the underside is lit from the plaza: without a little light of its own it stood brown in the roof's own shadow */
  steel:new THREE.MeshStandardMaterial({color:'#b9bdc0',roughness:.5,metalness:.15,side:THREE.DoubleSide}),frame:new THREE.MeshStandardMaterial({color:'#3c4145',roughness:.6,metalness:.3,side:THREE.DoubleSide}),
  glass:new THREE.MeshStandardMaterial({color:'#a9c3cf',roughness:.12,transparent:true,opacity:.36,depthWrite:false,side:THREE.DoubleSide}),core:new THREE.MeshStandardMaterial({color:'#d9cfb9',roughness:.9,side:THREE.DoubleSide}),
  tower:new THREE.MeshStandardMaterial({color:'#dfe6e8',roughness:.4,emissive:'#9db0ba',emissiveIntensity:.16,transparent:true,opacity:.93,side:THREE.DoubleSide}), /* frosted: the towers read as pale grey columns by day and glow at night */
  stone:new THREE.MeshStandardMaterial({color:'#9c9a95',roughness:.9,side:THREE.DoubleSide}),dark:new THREE.MeshBasicMaterial({color:'#0b0c0d',side:THREE.DoubleSide}),
  granite:new THREE.MeshStandardMaterial({color:'#6b6965',roughness:.85,emissive:'#6b6965',emissiveIntensity:.12,side:THREE.DoubleSide}),tread:new THREE.MeshStandardMaterial({color:'#a3a19c',roughness:.9,emissive:'#a3a19c',emissiveIntensity:.22,side:THREE.DoubleSide}), /* a well lies in its own shadow: without a little light of their own the steps were one black hole */wood:new THREE.MeshStandardMaterial({color:'#8a6a4a',roughness:.8,side:THREE.DoubleSide})};
 for(const [k,list] of P.lists){if(!list.length)continue;const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(list,3));geometry.computeVertexNormals();const m=new THREE.Mesh(geometry,materials[k]);m.name='Station '+k;m.castShadow=k!=='glass'&&k!=='dark';m.receiveShadow=k!=='glass';if(k==='glass'||k==='tower')m.renderOrder=2;group.add(m);}
 return {group,obstacles,wells};
}
