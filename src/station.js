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
export const LOOK={rim:.7,edge:.22,deep:.75,belly:3,column:.13,parapet:1.05,wall:.22,plinth:.12,band:.28,mullion:1.5,overhang:.3,letters:1.6};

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
  post(k,x,z,w,y0,y1){const h=w/2,c=[[x-h,z-h],[x+h,z-h],[x+h,z+h],[x-h,z+h]];this.band(k,c,y0,c,y1);}};
}

function letters(text){
 if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=2048;c.height=128;const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.fillStyle='#e3262c';g.textBaseline='middle';g.textAlign='center';g.font='700 108px "Helvetica Neue",Arial,sans-serif';
 const n=text.length,step=c.width/(n+.5);for(let i=0;i<n;i++)g.fillText(text[i],step*(i+.75),c.height/2+4);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}

// file: stations.json; buildings: the city pack's (the footprints named in it); groundAt(x,z). -> {group, obstacles}
export function createStationStructures(file,buildings,groundAt){
 const group=new THREE.Group();group.name='Station roofs, pavilions, stair heads and towers';const obstacles=[],P=pile(),L=LOOK,byId=new Map(buildings.map(b=>[b.id,b]));
 const solid=(id,x,z,r,height)=>{const ring=[];for(let i=0;i<8;i++){const a=i/8*Math.PI*2;ring.push([x+Math.cos(a)*r,z+Math.sin(a)*r]);}obstacles.push({id,kind:'station',rings:[ring],bbox:[x-r,z-r,x+r,z+r],height});};
 for(const [n,r] of (file.roofs||[]).entries()){
  const o=open(r.ring),cx=o.reduce((s,p)=>s+p[0],0)/o.length,cz=o.reduce((s,p)=>s+p[1],0)/o.length,g=Math.max(groundAt(cx,cz)||0,...(r.posts||[]).map(p=>groundAt(p[0],p[1])||0)),yb=g+r.clear,yt=yb+L.deep,ye=yt-L.edge;
  const belly=Math.min(L.belly,Math.sqrt(area(o))/5),r1=inset(o,L.rim),r2=inset(o,belly);
  P.band('concrete',o,yt,r1,yt);P.cap('sedum',r1,yt+.015);P.band('concrete',o,yt,o,ye);P.band('soffit',o,ye,r2,yb);P.cap('soffit',r2,yb);
  for(const [i,p] of (r.posts||[]).entries()){P.cylinder('steel',p[0],p[1],L.column,groundAt(p[0],p[1])||g,yb+.3,10);solid(`station-column-${n}-${i}`,p[0],p[1],L.column+.05,r.clear);}
  if(r.sign){const map=letters(r.sign.text);if(map){const [a,b]=[r.sign.a,r.sign.b],len=Math.hypot(b[0]-a[0],b[1]-a[1]),w=Math.min(len-1.5,r.sign.text.length*1.25),mx=(a[0]+b[0])/2-r.sign.out[0]*.12,mz=(a[1]+b[1])/2-r.sign.out[1]*.12,material=new THREE.MeshBasicMaterial({map,transparent:true,alphaTest:.35,side:THREE.FrontSide});
    for(const turn of [0,Math.PI]){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,L.letters),material);m.position.set(mx,yt+.04+L.letters/2,mz);m.rotation.y=Math.atan2(r.sign.out[0],r.sign.out[1])+turn;m.name='Station name on the roof edge';group.add(m);}}}
 }
 const ringOf=o=>o.ring||byId.get(o.id)?.rings?.[0];
 for(const p of file.pavilions||[]){const ring=ringOf(p);if(!ring)continue;const o=divided(ring,L.mullion),g=Math.min(...o.map(q=>groundAt(q[0],q[1])||0)),top=g+p.h,glassTop=top-(p.under?0:L.band);
  P.band('frame',o,g,o,g+L.plinth);P.band('glass',o,g+L.plinth,o,glassTop-L.band);P.band('concrete',o,glassTop-L.band,o,glassTop);
  for(const q of o)P.post('frame',q[0],q[1],.07,g+L.plinth,glassTop-L.band);
  if(!p.under){const out=inset(o,-L.overhang);P.band('concrete',out,top,out,glassTop);P.cap('concrete',out,top);P.cap('concrete',out,glassTop);}
  if(area(o)>45){const core=inset(open(ring),Math.min(1.6,Math.sqrt(area(o))/5));P.band('core',core,g,core,glassTop-L.band);} // something inside the glass: a shop's back wall, a lift
 }
 for(const s of file.stairs||[]){const ring=ringOf(s);if(!ring)continue;const o=open(ring),g=Math.max(...o.map(q=>groundAt(q[0],q[1])||0)),inner=inset(o,L.wall),y=g+L.parapet;
  P.band('stone',o,g-.3,o,y);P.band('stone',inner,g-.3,inner,y);P.band('stone',o,y,inner,y);P.cap('dark',inner,g+.04);}
 for(const [i,t] of (file.towers||[]).entries()){const [x,z]=t.at,g=groundAt(x,z)||0;
  P.cylinder('tower',x,z,t.r,g+.45,g+t.h,20);P.cylinder('steel',x,z,t.r+.07,g,g+.45,20);P.cylinder('steel',x,z,t.r+.04,g+t.h,g+t.h+.12,20);if(!t.id)solid(`station-tower-${i}`,x,z,t.r,t.h);}
 const materials={concrete:new THREE.MeshStandardMaterial({color:'#ecebe6',roughness:.85,side:THREE.DoubleSide}),sedum:new THREE.MeshStandardMaterial({color:'#7c8a4e',roughness:1,side:THREE.DoubleSide}),soffit:new THREE.MeshStandardMaterial({color:'#f1f0ec',roughness:.9,emissive:'#f1f0ec',emissiveIntensity:.2,side:THREE.DoubleSide}), /* the underside is lit from the plaza: without a little light of its own it stood brown in the roof's own shadow */
  steel:new THREE.MeshStandardMaterial({color:'#b9bdc0',roughness:.5,metalness:.15,side:THREE.DoubleSide}),frame:new THREE.MeshStandardMaterial({color:'#3c4145',roughness:.6,metalness:.3,side:THREE.DoubleSide}),
  glass:new THREE.MeshStandardMaterial({color:'#a9c3cf',roughness:.12,transparent:true,opacity:.36,depthWrite:false,side:THREE.DoubleSide}),core:new THREE.MeshStandardMaterial({color:'#d9cfb9',roughness:.9,side:THREE.DoubleSide}),
  tower:new THREE.MeshStandardMaterial({color:'#e3ecef',roughness:.35,emissive:'#9db0ba',emissiveIntensity:.18,transparent:true,opacity:.86,side:THREE.DoubleSide}),
  stone:new THREE.MeshStandardMaterial({color:'#9c9a95',roughness:.9,side:THREE.DoubleSide}),dark:new THREE.MeshStandardMaterial({color:'#17191b',roughness:1,side:THREE.DoubleSide})};
 for(const [k,list] of P.lists){if(!list.length)continue;const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(list,3));geometry.computeVertexNormals();const m=new THREE.Mesh(geometry,materials[k]);m.name='Station '+k;m.castShadow=k!=='glass'&&k!=='dark';m.receiveShadow=k!=='glass';if(k==='glass'||k==='tower')m.renderOrder=2;group.add(m);}
 return {group,obstacles};
}
