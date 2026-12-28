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
 bench:{out:.6,seat:.46,thick:.09,under:.14,slats:44,gap:.035},towerDoor:{w:1.15,h:2.35},stone:{foot:.2,cap:.42,brow:.07},landing:2.8,cross:6,ad:{w:1.2,h:1.25,y:.2},rest:1.5,foot:2.6,cope:.45,counter:1.1,door:2,doorHigh:2.3,poster:1.15,fascia:.5,frost:2.2,kiosk:{counter:1.05,counterHalf:1.7,fridgeIn:1,fridgeHalf:1.95,shelfOut:1.55,shelfFrom:1.3,shelfLong:2.4},duct:2.25,stand:{r:.05,h:.95,cap:.06},bar:{sill:1,head:2.25,eave:2.7,neck:3.75,top:5.2,awning:1},rail:1.05,railPost:1.3,kerb:.14,going:.3,rise:.165,portal:2.3,line:.1,lineStep:6,sign:{post:3.65,plate:.62,gap:.07,r:.07,off:.05}};

const open=r=>{const o=r.map(p=>[p[0],p[1]]);if(o.length>1&&Math.hypot(o[0][0]-o[o.length-1][0],o[0][1]-o[o.length-1][1])<.01)o.pop();return o;};
const signed=o=>{let s=0;for(let i=0;i<o.length;i++){const a=o[i],b=o[(i+1)%o.length];s+=a[0]*b[1]-b[0]*a[1];}return s;};
// A ring moved inward by d (outward when d<0): each corner along the mean of its two edge normals.
export function inset(ring,d){const o=open(ring),n=o.length,sign=signed(o)>0?1:-1,out=[];
 for(let i=0;i<n;i++){const p=o[(i+n-1)%n],c=o[i],q=o[(i+1)%n],e1=[c[0]-p[0],c[1]-p[1]],e2=[q[0]-c[0],q[1]-c[1]],l1=Math.hypot(...e1)||1,l2=Math.hypot(...e2)||1,n1=[-e1[1]/l1*sign,e1[0]/l1*sign],n2=[-e2[1]/l2*sign,e2[0]/l2*sign];
  let mx=n1[0]+n2[0],mz=n1[1]+n2[1];const ml=Math.hypot(mx,mz)||1;mx/=ml;mz/=ml;const k=Math.min(2,1/Math.max(.5,mx*n1[0]+mz*n1[1]));out.push([c[0]+mx*d*k,c[1]+mz*d*k]);}
 return out;}
const area=o=>Math.abs(signed(o))/2;
const inRing=(o,x,z)=>{let c=false;for(let i=0,j=o.length-1;i<o.length;j=i++){const [xi,zi]=o[i],[xj,zj]=o[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c;}return c;};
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

// The kiosks' made-up name and colours (not those of the real shop there).
export const KIOSK={band:'#12696b',ink:'#f1c232'};
const flat=(color,roughness)=>new THREE.MeshStandardMaterial({color,roughness,side:THREE.DoubleSide});
// The adverts on the poster boards at the foot of a stair: made up, nobody's. One picture holds them all side by side.
export const ADVERTS=[['#f2c230','#2a2418','KAFFE','hele dagen'],['#1f5fa8','#f4f1e6','SOMMER','i byen'],['#c8402f','#fff3dc','NYT!','hver uge'],['#2f7d57','#f1eedf','CYKLER','vi lapper alt'],['#efe9da','#2b2a28','B\u00d8GER','l\u00e6s en mere'],['#6a3d8f','#f6eeda','MUSIK','l\u00f8rdag kl. 20']];
// What is on in town, on the glass towers and round some of the roofs' columns ("irl the glass tubes have advertising on
// them, posters with concerts, events, etc", Daniel, 25 Dec 2026): made up, nobody's; no place and no name on them.
export const EVENTS=[['#16161c','#f5d04c','JAZZ','fredag kl. 21','tre aftener'],['#c8402f','#fff3dc','KOR','for\u00e5rskoncert','s\u00f8ndag kl. 16'],['#efe9da','#1d3a5f','LOPPER','marked i g\u00e5rden','l\u00f8rdag 10-16'],['#23422f','#f1eedf','TEATER','premiere','13. maj'],
 ['#2b4f9a','#ffffff','FILM','under \u00e5ben himmel','hele august'],['#f2c230','#2a2418','DANS','for alle','torsdag kl. 19'],['#5b2b73','#f6eeda','ORGEL','natkoncert','kl. 22'],['#e8e2d2','#b3352c','REVY','sommer','billetter i d\u00f8ren']];
// Sitting on a tower's bench: the cycling pose with the bench for a saddle and the hands in the lap (as the café guests sit, copenhagen/shops.js).
const BENCH_SEAT={hipY:.5,hipZ:.04,crank:0,crankR:0,crankY:0,crankZ:-.4,barX:.13,barY:.58,barZ:-.2,seated:true,lean:.05};
// The posters' place on a tower and round a column (metres): w, h a poster; y its foot over the tower's bench; n round a
// tower; out: off the glass; wrap: a column's sleeve from `from` to `to` over the ground, `r` thick, on every `every`th column.
export const EVENT_POSTER={w:1.15,h:1.72,y:.5,n:3,out:.025,parts:4,wrap:{from:.95,to:2.25,r:.2,every:3,parts:10}};
function events(){
 if(typeof document==='undefined')return null;const W=192,H=288,c=document.createElement('canvas');c.width=W*EVENTS.length;c.height=H;const g=c.getContext('2d');
 EVENTS.forEach(([bg,fg,word,line,small],i)=>{const x=i*W;g.fillStyle=bg;g.fillRect(x,0,W,H);g.save();g.beginPath();g.rect(x,0,W,H);g.clip();g.fillStyle=fg;g.globalAlpha=.2;
  if(i%3===0){g.beginPath();g.arc(x+W*.5,H*.3,W*.42,0,7);g.fill();}else if(i%3===1){g.translate(x+W/2,H*.3);g.rotate(-.5);g.fillRect(-W,-H*.09,W*2,H*.18);g.fillRect(-W,H*.14,W*2,H*.05);}else{for(let k=0;k<5;k++)g.fillRect(x+W*(.12+k*.17),H*.1,W*.08,H*(.18+((k*7+i)%4)*.07));}
  g.restore();g.globalAlpha=1;g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font='800 50px "Helvetica Neue",Arial,sans-serif';g.fillText(word,x+W/2,H*.6,W-20);g.font='600 20px "Helvetica Neue",Arial,sans-serif';g.fillText(line,x+W/2,H*.76,W-20);g.font='500 16px "Helvetica Neue",Arial,sans-serif';g.fillText(small,x+W/2,H*.86,W-20);
  g.lineWidth=4;g.strokeStyle=fg;g.globalAlpha=.55;g.strokeRect(x+6,6,W-12,H-12);g.globalAlpha=1;});
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
// A poster bent round an upright cylinder at (x,z): from angle a0, `width` metres of arc at radius r, y0 to y1, the k-th
// of the events. Seen from outside it reads left to right. -> pushes into pos, uv
function bentPoster(pos,uv,x,z,r,a0,width,y0,y1,k,parts){const N=EVENTS.length,span=width/r;
 for(let j=0;j<parts;j++){const p=a0-span*j/parts,q=a0-span*(j+1)/parts,u0=(k+j/parts)/N,u1=(k+(j+1)/parts)/N,A=[x+Math.cos(p)*r,z+Math.sin(p)*r],B=[x+Math.cos(q)*r,z+Math.sin(q)*r];
  pos.push(A[0],y0,A[1],B[0],y0,B[1],B[0],y1,B[1],A[0],y0,A[1],B[0],y1,B[1],A[0],y1,A[1]);uv.push(u0,0,u1,0,u1,1,u0,0,u1,1,u0,1);}}
// A road stone's cut face: its own stone, a groove round the field, two round crests side by side at the top and the
// lines of letters under them, cut in (dark, with a pale lower edge). Nothing here is copied from a picture of the stone.
export const STONE={face:'#a08a6c',dark:'#84705a',cut:'#5d4f3e',lit:'#b9a587'};
function stoneFace(lines,w,h){
 if(typeof document==='undefined')return null;const W=256,H=Math.round(256*h/w),c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
 g.fillStyle=STONE.face;g.fillRect(0,0,W,H);for(let i=0;i<900;i++){g.fillStyle=i%2?'rgba(60,48,36,.07)':'rgba(255,240,215,.06)';g.fillRect((i*73)%W,(i*131)%H,3+(i%5),2+(i%3));} // weathering
 g.lineWidth=5;g.strokeStyle=STONE.cut;g.strokeRect(12,12,W-24,H-24);g.lineWidth=2;g.strokeStyle=STONE.lit;g.strokeRect(16,16,W-32,H-32);
 const r=W*.19,cy=H*.2;for(const cx of [W*.29,W*.71]){g.beginPath();g.arc(cx,cy,r,0,7);g.fillStyle=STONE.dark;g.fill();g.lineWidth=5;g.strokeStyle=STONE.cut;g.stroke();g.beginPath();g.arc(cx,cy,r*.72,0,7);g.lineWidth=3;g.strokeStyle=STONE.lit;g.stroke();
  g.fillStyle=STONE.cut;g.fillRect(cx-r*.34,cy-r*.08,r*.68,r*.16);g.fillRect(cx-r*.08,cy-r*.42,r*.16,r*.84);} // a plain cross in each: a crest's place, no real arms
 g.fillStyle=STONE.cut;g.fillRect(W*.2,cy+r+16,W*.6,5);
 g.textAlign='center';g.textBaseline='middle';const top=cy+r+44,step=Math.min(46,(H-top-30)/Math.max(1,lines.length));g.font='700 '+Math.round(step*.72)+'px Georgia,"Times New Roman",serif';
 lines.forEach((t,i)=>{const y=top+step*(i+.5);g.fillStyle=STONE.lit;g.fillText(t,W/2,y+2,W-44);g.fillStyle=STONE.cut;g.fillText(t,W/2,y,W-44);});
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
function adverts(){
 if(typeof document==='undefined')return null;const W=256,H=272,c=document.createElement('canvas');c.width=W*ADVERTS.length;c.height=H;const g=c.getContext('2d');
 ADVERTS.forEach(([bg,fg,word,line],i)=>{const x=i*W;g.fillStyle=bg;g.fillRect(x,0,W,H);g.fillStyle=fg;g.globalAlpha=.16;g.beginPath();g.arc(x+W*(.25+.5*(i%2)),H*.36,W*.44,0,7);g.fill();g.globalAlpha=1;
  g.textAlign='center';g.textBaseline='middle';g.font='800 58px "Helvetica Neue",Arial,sans-serif';g.fillText(word,x+W/2,H*.46,W-24);g.font='500 24px "Helvetica Neue",Arial,sans-serif';g.fillText(line,x+W/2,H*.7,W-24);g.fillRect(x+W*.3,H*.84,W*.4,5);});
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
function board(text,bg=KIOSK.band,fg=KIOSK.ink){
 if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=512;c.height=64;const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);g.fillStyle=fg;g.textBaseline='middle';g.textAlign='center';g.font='700 46px "Helvetica Neue",Arial,sans-serif';g.fillText(text,c.width/2,c.height/2+2);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
// The plates on the post at the head of a way down: a plain letter on a plain plate, S for the S-trains and M for the metro ("you also forgot to
// add the S train symbol and the M from metro in all the entries", Daniel, 27 Dec 2026). Not the operators' own marks (the S in its red hexagon,
// the metro's M): the repo is public and carries no brand marks.
export const SIGN_PLATES={S:['#c4262e','#ffffff'],M:['#2e3540','#ffffff']};
function plate(letter){
 if(typeof document==='undefined')return null;const [bg,fg]=SIGN_PLATES[letter]||SIGN_PLATES.M,c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,128,128);g.strokeStyle=fg;g.lineWidth=5;g.strokeRect(7,7,114,114);
 g.fillStyle=fg;g.textBaseline='middle';g.textAlign='center';g.font='700 96px "Helvetica Neue",Arial,sans-serif';g.fillText(letter,64,70);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
function letters(text){
 if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=2048;c.height=128;const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.fillStyle='#e3262c';g.textBaseline='middle';g.textAlign='center';g.font='700 108px "Helvetica Neue",Arial,sans-serif';
 const n=text.length,step=c.width/(n+.5);for(let i=0;i<n;i++)g.fillText(text[i],step*(i+.75),c.height/2+4);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}

// file: stations.json; buildings: the city pack's (the footprints named in it); groundAt(x,z). -> {group, obstacles, wells (for the ground: setPits), plates (the lettered plates at the ways down)}
// Is the point in one of a station's boxes (stations.json boxes: at, yaw, half), `grow` metres out from its walls?
export const inStationBox=(boxes,x,z,grow=0)=>(boxes||[]).some(b=>{const c=Math.cos(b.yaw),sn=Math.sin(b.yaw),dx=x-b.at[0],dz=z-b.at[1];return Math.abs(dx*c+dz*sn)<b.half[0]+grow&&Math.abs(-dx*sn+dz*c)<b.half[1]+grow;});
// A station's bicycle beds and the roofs that only shelter bicycles (stations.json beds, shelters), each with its box: nobody walks through them, and
// the register's racks that stand round them go (Daniel on Nørreport, 26 Dec 2026: "people are walking through the bikes, and bikes and bike racks
// should only be inside the gray circles, not outside. That's how it is in reality"). The register has 49 racks within ten metres of a bed or bicycle
// roof and outside it: the ends of its lines, which overshoot the surveyed outlines by up to 6.5 m, and one seen in a street photograph.
export const BED_ROUND=10;
// A bed's own paving lies 8.5 cm over the terrain (the tiles' slab for the beds), and what stands in a bed stood that deep in it: the racks' bicycles
// are set on it (main.js gives a placed rack in a bed this `drop`).
export const BED_FLOOR=.08;
// The stairs' outlines (their rail and the 20 cm round it), from the solids createStationStructures gave: what a footway is led round and a café's tables keep off.
export function wellRings(solids){return (solids||[]).filter(o=>o.part==='well'&&o.rings?.[0]?.length>2).map(o=>o.rings[0]);}
// Where no walker has a place: the bicycle beds and roofs, and more outlines given (the stairs, Kultorvet's fountain and stall): each with its box.
export function noWalkRings(file,more=[]){return [...bedRings(file),...bedRings({beds:more})];}
export function bedRings(file){return [...(file?.beds||[]),...(file?.shelters||[])].filter(r=>r?.length>2).map(ring=>{let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;for(const [x,z] of ring){if(x<x0)x0=x;if(x>x1)x1=x;if(z<z0)z0=z;if(z>z1)z1=z;}return {ring,box:[x0,z0,x1,z1]};});}
// Is the point in a bed, or within `reach` metres of its outline?
export function inBeds(beds,x,z,reach=0){
 for(const {ring,box} of beds||[]){if(x<box[0]-reach||x>box[2]+reach||z<box[1]-reach||z>box[3]+reach)continue;let c=false,near=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],q=ring[j];if((a[1]>z)!==(q[1]>z)&&x<a[0]+(q[0]-a[0])*(z-a[1])/(q[1]-a[1]))c=!c;
   if(reach&&!near){const dx=q[0]-a[0],dz=q[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));near=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)<reach;}}
  if(c||near)return true;}
 return false;}
export function createStationStructures(file,buildings,groundAt){
 const group=new THREE.Group();group.name='Station roofs, pavilions, stair heads and towers';const obstacles=[],P=pile(),L=LOOK,byId=new Map(buildings.map(b=>[b.id,b]));const eventPosters=[],stoneFaces=[];
 const solid=(id,x,z,r,height,part)=>{const ring=[];for(let i=0;i<8;i++){const a=i/8*Math.PI*2;ring.push([x+Math.cos(a)*r,z+Math.sin(a)*r]);}obstacles.push({id,kind:'station',part,rings:[ring],bbox:[x-r,z-r,x+r,z+r],height});};
 const solidRing=(id,ring,height,part)=>{const xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);obstacles.push({id,kind:'station',part,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height});};
 for(const [n,r] of (file.roofs||[]).entries()){
  const o=open(r.ring),cx=o.reduce((s,p)=>s+p[0],0)/o.length,cz=o.reduce((s,p)=>s+p[1],0)/o.length,g=Math.max(groundAt(cx,cz)||0,...(r.posts||[]).map(p=>groundAt(p[0],p[1])||0)),yb=g+r.clear,yt=yb+L.deep,ye=yt-L.edge;
  const belly=Math.min(L.belly,Math.sqrt(area(o))/5),r1=inset(o,L.rim),r2=inset(o,belly);
  P.band('concrete',o,yt,r1,yt);P.cap('sedum',r1,yt+.015);P.band('concrete',o,yt,o,ye);P.band('soffit',o,ye,r2,yb);P.cap('soffit',r2,yb);
  for(const [i,p] of (r.posts||[]).entries()){P.cylinder('steel',p[0],p[1],L.column,groundAt(p[0],p[1])||g,yb+.3,10);solid(`station-column-${n}-${i}`,p[0],p[1],L.column+.05,r.clear,'column');
   if((n*2+i)%EVENT_POSTER.wrap.every===0){const W=EVENT_POSTER.wrap,gp=groundAt(p[0],p[1])||g;eventPosters.push({x:p[0],z:p[1],r:W.r,a0:(n*5+i)*1.3,width:Math.PI*2*W.r,y0:gp+W.from,y1:gp+W.to,k:(n*3+i)%EVENTS.length,parts:W.parts});}} // a poster sleeve round every third column, as the real ones carry
  if(r.sign){const map=letters(r.sign.text);if(map){const [a,b]=[r.sign.a,r.sign.b],len=Math.hypot(b[0]-a[0],b[1]-a[1]),w=Math.min(len-1.5,r.sign.text.length*1.25),mx=(a[0]+b[0])/2-r.sign.out[0]*.12,mz=(a[1]+b[1])/2-r.sign.out[1]*.12,material=new THREE.MeshBasicMaterial({map,transparent:true,alphaTest:.35,side:THREE.FrontSide});
    for(const turn of [0,Math.PI]){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,L.letters),material);m.position.set(mx,yt+.04+L.letters/2,mz);m.rotation.y=Math.atan2(r.sign.out[0],r.sign.out[1])+turn;m.name='Station name on the roof edge';group.add(m);}}}
 }
 const ringOf=o=>o.ring||byId.get(o.id)?.rings?.[0];
 const people=[],signs=[],doors=[],mean=o=>[o.reduce((a,q)=>a+q[0],0)/o.length,o.reduce((a,q)=>a+q[1],0)/o.length],roofAt=(x,z)=>(file.roofs||[]).find(r=>inRing(open(r.ring),x,z));
 // the edge of ring o that looks most nearly toward point q: a door's place
 const edgeToward=(o,c,q)=>{let best=0,bd=-Infinity;const dx=q[0]-c[0],dz=q[1]-c[1],dl=Math.hypot(dx,dz)||1;for(let i=0;i<o.length;i++){const a=o[i],b=o[(i+1)%o.length],mx=(a[0]+b[0])/2-c[0],mz=(a[1]+b[1])/2-c[1],d=(mx*dx+mz*dz)/dl;if(d>bd){bd=d;best=i;}}return best;};
 const wall=(k,a,b,y0,y1)=>P.quad(k,[a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]]);
 for(const [n,p] of (file.pavilions||[]).entries()){const ring=ringOf(p);if(!ring)continue;const kiosk=p.kind==='kiosk',o=divided(ring,kiosk?L.door:L.mullion),g=Math.min(...o.map(q=>groundAt(q[0],q[1])||0)),top=g+p.h,glassTop=top-(p.under?0:L.band),c=mean(o),roof=roofAt(c[0],c[1]);
  const door=(kiosk||p.kind==='toilets'||p.lift)&&roof?edgeToward(o,c,mean(open(roof.ring))):-1; // the door looks into the roof's middle, where people pass
  P.band('frame',o,g,o,g+L.plinth);P.band('concrete',o,glassTop-L.band,o,glassTop);
  for(let i=0;i<o.length;i++){const a=o[i],b=o[(i+1)%o.length],y0=g+L.plinth,y1=glassTop-L.band;
   if(i===door&&kiosk){wall('glass',a,b,g+L.doorHigh,y1);P.bar('frame',[a[0],g+L.doorHigh,a[1]],[b[0],g+L.doorHigh,b[1]],.08);continue;} // open: the way in
   if(p.lift){wall(p.dark&&i!==door?'frame':'glass',a,b,y0,y1);continue;} // a lift: glass (the metro's), or a dark box with a door of glass (under the big roof)
   if(p.kind==='toilets'){wall(i===door?'frame':'frost',a,b,y0,g+L.frost);wall('glass',a,b,g+L.frost,y1);continue;}
   if(kiosk){wall(i%3===1?'posterB':'poster',a,b,y0,g+L.poster);wall('glass',a,b,g+L.poster,y1-L.fascia);wall('poster',a,b,y1-L.fascia,y1);continue;} // posters low on the glass and the shop's band at the top, as on the real kiosks (the name and colours are made up)
   wall('glass',a,b,y0,y1);}
  for(const q of o)P.post('frame',q[0],q[1],.07,g+L.plinth,glassTop-L.band);
  if(!p.under){const out=inset(o,-(p.lift?.04:L.overhang)); /* a lift is a glass tower with a thin top, not a kiosk under a canopy */P.band('concrete',out,top,out,glassTop);P.cap('concrete',out,top);P.cap('concrete',out,glassTop);}
  if(p.lift){const car=inset(open(ring),.35);if(area(car)>1){P.band('steel',car,g,car,top-.5);P.cap('steel',car,top-.5);}solidRing(`station-pavilion-${n}`,o,p.h,'pavilion');continue;} // the lift's car behind the glass
  if(!kiosk||door<0){if(area(o)>45&&!p.kind){const k=inset(open(ring),Math.min(2.6,Math.sqrt(area(o))/3.2));if(area(k)>4){P.band('core',k,g,k,g+L.counter);P.cap('core',k,g+L.counter);}}solidRing(`station-pavilion-${n}`,o,p.h,'pavilion');continue;} // closed to feet: walkers went through the glass ("people go through the building there")
  // A kiosk, fitted out: the way in, an aisle to the counter with the staff behind it, shelves either side, the fridges at the back.
  const a=o[door],b=o[(door+1)%o.length],M=[(a[0]+b[0])/2,(a[1]+b[1])/2],R=Math.hypot(c[0]-M[0],c[1]-M[1]),nx=(c[0]-M[0])/R,nz=(c[1]-M[1])/R,tx=-nz,tz=nx,at=(l,t,y)=>[M[0]+nx*l+tx*t,y,M[1]+nz*l+tz*t],K=L.kiosk;
  const box=(k,l0,l1,t0,t1,y0,y1)=>{const q=(l,t,y)=>at(l,t,g+y);P.quad(k,q(l0,t0,y1),q(l1,t0,y1),q(l1,t1,y1),q(l0,t1,y1));for(const [[la,ta],[lb,tb]] of [[[l0,t0],[l1,t0]],[[l1,t0],[l1,t1]],[[l1,t1],[l0,t1]],[[l0,t1],[l0,t0]]])P.quad(k,q(la,ta,y0),q(lb,tb,y0),q(lb,tb,y1),q(la,ta,y1));};
  const facing=(fx,fz)=>Math.atan2(-fx,-fz),person=(l,t,fx,fz,more)=>{const q=at(l,t,0);people.push({x:q[0],z:q[2],heading:facing(fx,fz),walking:false,...more});};
  P.cap('floor',inset(o,.12),g+.03);
  const cl=R*K.counter;doors.push({out:[+(M[0]-nx*1.3).toFixed(2),+(M[1]-nz*1.3).toFixed(2)],in:[+(M[0]+nx*(cl-.95)).toFixed(2),+(M[1]+nz*(cl-.95)).toFixed(2)]}); // for the walkers: a way in to the counter (main.js shopSpurs)
  box('counter',cl,cl+.7,-K.counterHalf,K.counterHalf,0,1.02);box('goodsB',cl+.12,cl+.5,K.counterHalf-.75,K.counterHalf-.25,1.02,1.3); // the counter and the till
  person(cl+1.25,-.5,-nx,-nz,{pose:'chat',talkable:true,staff:true});if(R>5)person(cl+1.2,1.1,-nx,-nz,{pose:'browse',staff:true});person(cl-.55,.35,nx,nz,{pose:'chat'}); // staff behind it, a customer at it
  const fl=2*R-K.fridgeIn,fw=Math.min(K.fridgeHalf,Math.sqrt(Math.max(.3,.8*R-.16))-.1),units=Math.max(1,Math.round(2*fw/1.3)); // the fridges stand along the back glass
  for(let u=0;u<units;u++){const t0=-fw+2*fw*u/units,t1=-fw+2*fw*(u+1)/units;box('frame',fl,fl+.6,t0+.03,t1-.03,0,2.05);P.quad('fridge',at(fl-.01,t0+.1,g+.25),at(fl-.01,t1-.1,g+.25),at(fl-.01,t1-.1,g+1.95),at(fl-.01,t0+.1,g+1.95));
   for(const [row,k] of [[.45,'goodsA'],[.85,'goodsB'],[1.25,'goodsC'],[1.65,'goodsA']])P.quad(k,at(fl-.02,t0+.16,g+row),at(fl-.02,t1-.16,g+row),at(fl-.02,t1-.16,g+row+.22),at(fl-.02,t0+.16,g+row+.22));}
  person(fl-.8,fw*.4,nx,nz,{pose:'phone'});
  for(const side of [-1,1]){const t0=side*K.shelfOut,t1=side*(K.shelfOut+.5),l0=K.shelfFrom,l1=Math.min(cl-.9,l0+K.shelfLong);if(l1-l0<1)continue;box('shelf',l0,l1,Math.min(t0,t1),Math.max(t0,t1),0,1.4); // a shelf unit either side of the aisle, goods on both faces
   for(const face of [t0-side*.01,t1+side*.01])for(const [row,k] of [[.25,'goodsC'],[.62,'goodsA'],[1,'goodsB']])P.quad(k,at(l0+.08,face,g+row),at(l1-.08,face,g+row),at(l1-.08,face,g+row+.26),at(l0+.08,face,g+row+.26));}
  person(K.shelfFrom+1,-(K.shelfOut-.75),-tx,-tz,{pose:'browse'});
  // the shop's name over the door and twice more round the band
  for(const k of [0,Math.round(o.length/3),-Math.round(o.length/3)]){const i=((door+k)%o.length+o.length)%o.length,p0=o[i],p1=o[(i+1)%o.length],mx=(p0[0]+p1[0])/2,mz=(p0[1]+p1[1])/2,el=Math.hypot(p1[0]-p0[0],p1[1]-p0[1])||1;let ox=(p1[1]-p0[1])/el,oz=-(p1[0]-p0[0])/el;if(ox*(mx-c[0])+oz*(mz-c[1])<0){ox=-ox;oz=-oz;} /* a board on one pane of the band: flat on it, not across the corner */signs.push({text:file.kiosk||'KIOSK',x:mx+ox*.05,z:mz+oz*.05,y:glassTop-L.band-L.fascia/2,out:[ox,oz],w:el*.94,h:L.fascia*.8});}
  // closed to feet but for the way in: the outline with a slot from the door to the counter
  const slot=cl-.15,poly=[];for(let i=1;i<=o.length;i++)poly.push(o[(door+i)%o.length]);poly.push([a[0]+nx*slot,a[1]+nz*slot],[b[0]+nx*slot,b[1]+nz*slot]);solidRing(`station-pavilion-${n}`,poly,p.h,'pavilion');
 }
 // A small bar in an old telephone kiosk (stations.json bars): eight sides, dark green, hatches on the three sides that look out on the plaza
 // with an awning over the middle one, a copper roof with a lantern and a spire, the name on the band, two café tables beside it.
 for(const [n,b] of (file.bars||[]).entries()){const [x,z]=b.at,g=groundAt(x,z)||0,B=L.bar,f0=Math.atan2(b.front[1],b.front[0]),oct=(r,turn=0)=>{const o=[];for(let i=0;i<8;i++){const a=f0+turn+(i+.5)/8*Math.PI*2;o.push([x+Math.cos(a)*r,z+Math.sin(a)*r]);}return o;};
  const body=oct(b.r),ledge=oct(b.r+.14),eave=oct(b.r+.38),neck=oct(.62),lantern=oct(.5),tip=oct(.06);
  P.band('barBody',body,g,body,g+B.sill);P.band('wood',ledge,g+B.sill,ledge,g+B.sill+.06);P.cap('wood',ledge,g+B.sill+.06);P.band('barBody',body,g+B.head,body,g+B.eave);
  for(let i=0;i<8;i++){const p=body[i],q=body[(i+1)%8],open=i===7||i===0||i===6; /* the three sides round the front */P.bar('barBody',[p[0],g+B.sill,p[1]],[p[0],g+B.head,p[1]],.12);if(!open)P.quad('glass',[p[0],g+B.sill,p[1]],[q[0],g+B.sill,q[1]],[q[0],g+B.head,q[1]],[p[0],g+B.head,p[1]]);}
  P.cap('floor',oct(b.r-.05),g+.05);P.cap('dark',oct(b.r-.08),g+B.eave-.02); // dark under the roof inside
  P.band('copper',eave,g+B.eave,eave,g+B.eave+.1);P.cap('copper',eave,g+B.eave+.1);P.band('copper',eave,g+B.eave+.1,neck,g+B.neck);P.band('barBody',lantern,g+B.neck,lantern,g+B.neck+.6);P.band('copper',oct(.62),g+B.neck+.6,tip,g+B.top);P.bar('copper',[x,g+B.top,z],[x,g+B.top+.6,z],.05);
  if(b.clock)for(let k=0;k<4;k++){const a=f0+k*Math.PI/2,ox=Math.cos(a),oz=Math.sin(a),r=.5*Math.cos(Math.PI/8)+.012,sx=-oz,sz=ox,cy=g+B.neck+.3,q=(u,v,d=0)=>[x+ox*(r+d)+sx*u,cy+v,z+oz*(r+d)+sz*u]; // a clock face on four sides of the lantern, hands at ten past ten
   const n=10;for(let i=0;i<n;i++){const t0=i/n*Math.PI*2,t1=(i+1)/n*Math.PI*2;P.quad('cap',q(0,0),q(Math.cos(t0)*.24,Math.sin(t0)*.24),q(Math.cos(t1)*.24,Math.sin(t1)*.24),q(0,0));}
   P.bar('frame',q(0,0,.012),q(-.1,.1,.012),.03);P.bar('frame',q(0,0,.012),q(.17,.1,.012),.022);}
  {const fx=b.front[0],fz=b.front[1],sx=-fz,sz=fx,w=b.r*.8,a0=b.r*.92,a1=b.r+B.awning;P.quad('awning',[x+fx*a0-sx*w,g+B.head+.05,z+fz*a0-sz*w],[x+fx*a0+sx*w,g+B.head+.05,z+fz*a0+sz*w],[x+fx*a1+sx*w,g+B.head-.38,z+fz*a1+sz*w],[x+fx*a1-sx*w,g+B.head-.38,z+fz*a1-sz*w]);
   const face=(dx,dz)=>Math.atan2(-dx,-dz);people.push({x:x-fx*.15,z:z-fz*.15,heading:face(fx,fz),walking:false,pose:'chat',talkable:true,staff:true},{x:x+fx*(b.r+.75)+sx*.25,z:z+fz*(b.r+.75)+sz*.25,heading:face(-fx,-fz),walking:false,pose:'chat'},{x:x+fx*(b.r+1.5)-sx*.9,z:z+fz*(b.r+1.5)-sz*.9,heading:face(-fx+sx*.4,-fz+sz*.4),walking:false,pose:'phone'});
   for(const [k,side] of [[0,1],[1,-1]]){const tx=x+sx*side*(b.r+1.7)+fx*(.4+k*.5),tz=z+sz*side*(b.r+1.7)+fz*(.4+k*.5);P.cylinder('steel',tx,tz,.035,g,g+.72,6);P.cylinder('wood',tx,tz,.34,g+.72,g+.75,12);solid(`station-bar-table-${n}-${k}`,tx,tz,.36,.75,'table');
    for(const c of [-1,1]){const cx=tx+sx*c*.62,cz=tz+sz*c*.62,seat=[[cx-.2,cz-.2],[cx+.2,cz-.2],[cx+.2,cz+.2],[cx-.2,cz+.2]];P.band('frame',seat,g+.42,seat,g+.46);P.cap('frame',seat,g+.46);for(const q of seat)P.post('frame',q[0],q[1],.03,g,g+.44);}}
   for(const turn of [0,Math.PI/4,-Math.PI/4]){const a=f0+turn,ox=Math.cos(a),oz=Math.sin(a),r=b.r*Math.cos(Math.PI/8)+.03;signs.push({text:b.name,x:x+ox*r,z:z+oz*r,y:g+(B.head+B.eave)/2,out:[ox,oz],w:b.r*.72,h:(B.eave-B.head)*.7,bar:true});}}
  solid(`station-bar-${n}`,x,z,b.r+.1,B.eave,'bar');}
 // The bicycle beds' stands (stations.json racks: [x, z, yaw]; a rack's bicycles stand .3 and .9 m either side of its middle): a steel post with a
 // pale cap between the bicycles, as in the real beds (Daniel's photograph of 25 Dec: rows of round steel posts, a wire hook on each).
 for(const [x,z,yaw] of file.racks||[]){const c=Math.cos(yaw),sn=Math.sin(yaw);for(const off of [-.6,0,.6]){const px=x+c*off,pz=z-sn*off,g=groundAt(px,pz)||0,ring=[];for(let i=0;i<5;i++){const a=i/5*Math.PI*2;ring.push([px+Math.cos(a)*L.stand.r,pz+Math.sin(a)*L.stand.r]);}
   P.band('steel',ring,g,ring,g+L.stand.h);P.band('cap',ring,g+L.stand.h,ring,g+L.stand.h+L.stand.cap);P.cap('cap',ring,g+L.stand.h+L.stand.cap);}}
 // the ways down
 const wells=[],wayOn=[],posters=[],plates=[];
 for(const [n,w] of (file.wells||[]).entries()){const [cx,cz]=w.at,a=w.half[0],b=w.half[1],ux=Math.cos(w.yaw),uz=Math.sin(w.yaw),vx=-uz,vz=ux,g=groundAt(cx,cz)||0,at=(l,t,y)=>[cx+l*ux+t*vx,y,cz+l*uz+t*vz];
  // A way down as it is at Nørreport (Daniel's photograph of the stair, 25 Dec 2026: "this goes down lower btw"): two flights with a landing between,
  // some five metres down; walls of dark stone under a pale band, square warm lamps let into them along the steps, two handrails on each wall and a
  // double one down the middle, a dark tactile strip at each landing, and the way on a dark opening under a pale wall (a floor running on into the
  // dim, a lit sign). Past the opening the ground carries on over it (`lid`): the pit is the whole outline. To look into, not to walk.
  const steps=w.steps||Math.max(4,Math.floor((2*a-1.2)/L.going)),under=w.on==='hall',n1=!under&&steps>18?Math.ceil(steps/2):steps,n2=steps-n1,R=n2?L.rest:0,D=steps*L.rise,f1=-a+n1*L.going,f2=f1+R,foot=f2+n2*L.going,end=under?a:Math.min(a,foot+L.foot);wells.push({at:w.at,yaw:w.yaw,half:[a,b]});
  const nose=l=>l<f1?g-(l+a)/L.going*L.rise:l<f2?g-n1*L.rise:l<foot?g-n1*L.rise-(l-f2)/L.going*L.rise:g-D,flights=[[-a,f1],[f1,f2],[f2,foot],[foot,end]].filter(([p,q])=>q-p>.05);
  for(let i=0;i<steps;i++){const l0=i<n1?-a+i*L.going:f2+(i-n1)*L.going,l1=l0+L.going,y=g-(i+1)*L.rise;P.quad('riser',at(l0,-b,y+L.rise),at(l0,b,y+L.rise),at(l0,b,y),at(l0,-b,y));P.quad('tread',at(l0,-b,y),at(l0,b,y),at(l1,b,y),at(l1,-b,y));P.quad('riser',at(l1-.06,-b,y+.004),at(l1-.06,b,y+.004),at(l1,b,y+.004),at(l1,-b,y+.004));} // riser (darker), tread, and a dark strip along each tread's nose: looking down a flight only the treads show, and it read as a ramp
  for(const [p,q,y] of [[f1,f2,g-n1*L.rise],[foot,end,g-D]]){if(q-p<.05)continue;P.quad('tread',at(p,-b,y),at(p,b,y),at(q,b,y),at(q,-b,y));const s0=q-p>1?p+.15:p,s1=Math.min(q,s0+.4);P.quad('riser',at(s0,-b+.1,y+.004),at(s0,b-.1,y+.004),at(s1,b-.1,y+.004),at(s1,-b+.1,y+.004));} // the landings, a tactile strip at the head of each
  for(const t of [-b,b]){const o=t<0?.07:-.07,e=t<0?.02:-.02;P.quad('wellWall',at(-a,t,g-L.cope),at(end,t,g-L.cope),at(end,t,g-D-.05),at(-a,t,g-D-.05));P.quad('concrete',at(-a,t,g),at(end,t,g),at(end,t,g-L.cope),at(-a,t,g-L.cope)); // dark stone under a pale band
   for(const [p,q] of flights)for(const h of [.72,.95])P.bar('steel',at(p,t+o,nose(p)+h),at(q,t+o,nose(q)+h),.035);
   for(let l=-a+2.2;l<end-.4;l+=2.2){const y=nose(l)+1.5;if(y>g-L.cope-.32)continue;P.quad('lampWarm',at(l-.13,t+e,y),at(l+.13,t+e,y),at(l+.13,t+e,y+.26),at(l-.13,t+e,y+.26));}}
  const lintel=Math.min(g-.6,g-D+L.portal); /* under a hall's roof too: with the way on as high as the pit its far wall stood five metres of bare pale wall */ P.quad('concrete',at(end,-b,g),at(end,b,g),at(end,b,lintel),at(end,-b,lintel)); // the wall over the way on
  // The foot (Daniel, 25 Dec 2026: "I dont want to see that wall at the end. Make them seem like they go left and right, and add some billboards
  // on the walls under in front, if it can be seen"): a hall across the foot of the stair, open to the left and to the right, its floor, a guide
  // strip and its lamps running on both ways into the dim; on the pale wall faced, low enough to be seen from the street (the wall over the way
  // on hides all but its lowest metre and a half), lit poster boards with made-up adverts; the board that points both ways hangs on the wall over
  // the way on, where it is read coming down. To look into, not to walk (an idea for later: platforms and trains).
  {const T=L.landing,W=w.cross??L.cross /* a well's own reach where the usual one would come out of a quay's wall (Gammel Strand) */,y0=g-D,e=end+T,t0=-b-W,t1=b+W,m=end+T/2;
   P.quad('passFloor',at(end,t0,y0),at(end,t1,y0),at(e,t1,y0),at(e,t0,y0));P.quad('passage',at(end,t0,lintel),at(end,t1,lintel),at(e,t1,lintel),at(e,t0,lintel));
   P.quad('hallWall',at(e,t0,y0),at(e,t1,y0),at(e,t1,lintel),at(e,t0,lintel));P.quad('riser',at(e-.01,t0,y0),at(e-.01,t1,y0),at(e-.01,t1,y0+.12),at(e-.01,t0,y0+.12)); // the wall faced, a dark skirting
   for(const sd of [-1,1]){P.quad('passage',at(end,sd*b,y0),at(end,sd*(b+W),y0),at(end,sd*(b+W),lintel),at(end,sd*b,lintel));P.quad('dark',at(end,sd*(b+W),y0),at(e,sd*(b+W),y0),at(e,sd*(b+W),lintel),at(end,sd*(b+W),lintel)); // the near wall of each way, and the dim it ends in
    for(let t=b+1.1;t<b+W-.4;t+=2.1)P.quad('lampWarm',at(m-.12,sd*t-.5,lintel-.02),at(m+.12,sd*t-.5,lintel-.02),at(m+.12,sd*t+.5,lintel-.02),at(m-.12,sd*t+.5,lintel-.02));
    P.quad('riser',at(m-.18,sd*.2,y0+.004),at(m+.18,sd*.2,y0+.004),at(m+.18,sd*(b+W),y0+.004),at(m-.18,sd*(b+W),y0+.004));}
   P.quad('lampWarm',at(m-.12,-.5,lintel-.02),at(m+.12,-.5,lintel-.02),at(m+.12,.5,lintel-.02),at(m-.12,.5,lintel-.02));
   {const A=L.ad,k=Math.max(1,Math.min(4,Math.floor((2*b-.3)/(A.w+.25)))),gap=(2*b-k*A.w)/(k+1);for(let i=0;i<k;i++){const t=-b+gap+A.w/2+i*(A.w+gap),y=y0+A.y+A.h/2,q=at(e-.04,t,y);
     P.quad('steel',at(e-.02,t-A.w/2-.05,y-A.h/2-.05),at(e-.02,t+A.w/2+.05,y-A.h/2-.05),at(e-.02,t+A.w/2+.05,y+A.h/2+.05),at(e-.02,t-A.w/2-.05,y+A.h/2+.05));posters.push({x:q[0],y:q[1],z:q[2],out:[-ux,-uz],w:A.w,h:A.h,k:(n*5+i)%ADVERTS.length,floor:y0});}}
   {const q=at(end-.03,0,lintel+.3);wayOn.push({text:w.sign?`\u2190 ${w.sign} \u2192`:w.roof?'\u2190 S-TOG \u00b7 TOG \u2192':'\u2190 METRO \u2192',x:q[0],y:q[1],z:q[2],out:[-ux,-uz],w:Math.min(3.4,2*b-.5),h:.42});}}
  if(end<a-.05)P.quad('lid',at(end,-b,g+.012),at(end,b,g+.012),at(a,b,g+.012),at(a,-b,g+.012)); // the ground carries on over the way on
  // the rail round three sides, on a kerb
  const sides=[[[-a,-b],[end,-b]],[[end,-b],[end,b]],[[end,b],[-a,b]]],k=L.kerb,glass=w.rail!=='steel';
  if(w.rail==='wall'){for(const [[l0,t0],[l1,t1]] of sides){const len=Math.hypot(l1-l0,t1-t0)||1,ox=(t1-t0)/len*L.wall/2,ot=-(l1-l0)/len*L.wall/2,y0=g,y1=g+L.parapet; /* a low wall of concrete round the well */
    for(const sgn of [-1,1])P.quad('concrete',at(l0+ox*sgn,t0+ot*sgn,y0),at(l1+ox*sgn,t1+ot*sgn,y0),at(l1+ox*sgn,t1+ot*sgn,y1),at(l0+ox*sgn,t0+ot*sgn,y1));P.quad('concrete',at(l0-ox,t0-ot,y1),at(l1-ox,t1-ot,y1),at(l1+ox,t1+ot,y1),at(l0+ox,t0+ot,y1));}}
  else for(const [[l0,t0],[l1,t1]] of sides){const len=Math.hypot(l1-l0,t1-t0),m=Math.max(1,Math.round(len/L.railPost));P.bar('concrete',at(l0,t0,g+k/2),at(l1,t1,g+k/2),k);P.bar('steel',at(l0,t0,g+L.rail),at(l1,t1,g+L.rail),.05);
   for(let i=0;i<=m;i++){const l=l0+(l1-l0)*i/m,t=t0+(t1-t0)*i/m;P.bar('steel',at(l,t,g+k),at(l,t,g+L.rail),.045);}
   if(glass)P.quad('glass',at(l0,t0,g+k),at(l1,t1,g+k),at(l1,t1,g+L.rail-.04),at(l0,t0,g+L.rail-.04));else for(const h of [.3,.55,.8])P.bar('steel',at(l0,t0,g+h),at(l1,t1,g+h),.03);}
  for(const [p,q] of flights.filter(([p,q])=>Math.abs(nose(p)-nose(q))>.1)){for(const h of [.72,.95])P.bar('steel',at(p,0,nose(p)+h),at(q,0,nose(q)+h),.04);for(let l=p;l<=q+.01;l+=1.5)P.bar('steel',at(l,0,nose(l)),at(l,0,nose(l)+.95),.04);} // the double rail down the middle of each flight, on posts
  // the sign at its head: a steel post on the rail's corner, a plate for each line the way leads to, read from both ways along the stair
  if(w.signs){const S=L.sign,sd=w.signSide||-1,[px,,pz]=at(-a,sd*b,0);P.bar('steel',[px,g,pz],[px,g+S.post,pz],S.r);
   [...w.signs].forEach((letter,i)=>{const q=at(-a,sd*(b+S.plate/2+S.r/2+S.off),g+S.post-S.plate/2-i*(S.plate+S.gap));plates.push({letter,x:q[0],y:q[1],z:q[2],out:[ux,uz],size:S.plate,well:n});});}
  solidRing(`station-well-${n}`,[[-a-.2,-b-.2],[a+.2,-b-.2],[a+.2,b+.2],[-a-.2,b+.2]].map(([l,t])=>[cx+l*ux+t*vx,cz+l*uz+t*vz]),L.rail,'well'); // closed to feet and wheels: the ground keeps its height here
 }
 // the plaza's pale lines, on the ground
 if(file.lines?.length){const pos=[],hw=(file.lineWidth||.24)/2;for(const [x1,z1,x2,z2] of file.lines){const len=Math.hypot(x2-x1,z2-z1),n=Math.max(1,Math.ceil(len/L.lineStep)),nx=-(z2-z1)/len*hw,nz=(x2-x1)/len*hw;
   for(let i=0;i<n;i++){const ax=x1+(x2-x1)*i/n,az=z1+(z2-z1)*i/n,bx=x1+(x2-x1)*(i+1)/n,bz=z1+(z2-z1)*(i+1)/n,ya=(groundAt(ax,az)||0)+L.line,yb=(groundAt(bx,bz)||0)+L.line;pos.push(ax-nx,ya,az-nz,ax+nx,ya,az+nz,bx+nx,yb,bz+nz,ax-nx,ya,az-nz,bx+nx,yb,bz+nz,bx-nx,yb,bz-nz);}}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.computeVertexNormals();const m=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:'#9c9b95',roughness:1,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.name='Station plaza lines';m.receiveShadow=true;group.add(m);}
 for(const s of file.stairs||[]){const ring=ringOf(s);if(!ring)continue;const o=open(ring),g=Math.max(...o.map(q=>groundAt(q[0],q[1])||0)),inner=inset(o,L.wall),y=g+L.parapet;
  P.band('stone',o,g-.3,o,y);P.band('stone',inner,g-.3,inner,y);P.band('stone',o,y,inner,y);P.cap('dark',inner,g+.04);}
 // a stair's hall: low walls of concrete carrying a ridged glass roof on steel ribs (the metro's stair in Frederiksborggade), dark under the glass
 for(const [i,h] of (file.halls||[]).entries()){const ux=Math.cos(h.yaw),uz=Math.sin(h.yaw),[hl,ht]=h.half,pt=(l,t)=>[h.at[0]+ux*l-uz*t,h.at[1]+uz*l+ux*t],ring=[[-hl,-ht],[hl,-ht],[hl,ht],[-hl,ht]].map(([l,t])=>pt(l,t)),inner=[[-hl+L.wall,-ht+L.wall],[hl-L.wall,-ht+L.wall],[hl-L.wall,ht-L.wall],[-hl+L.wall,ht-L.wall]].map(([l,t])=>pt(l,t));
  const g=Math.min(...ring.map(q=>groundAt(q[0],q[1])||0)),top=Math.max(...ring.map(q=>groundAt(q[0],q[1])||0))+h.h,ridge=top+h.roof,P3=(l,t,y)=>{const q=pt(l,t);return [q[0],y,q[1]];};
  P.band('concrete',ring,g-.2,ring,top);P.band('concrete',ring,top,inner,top);P.band('concrete',inner,top,inner,top-.3);P.cap('dark',inner,top-.28);
  for(const sgn of [-1,1])P.quad('hallGlass',P3(-hl+L.wall,sgn*(ht-L.wall),top),P3(hl-L.wall,sgn*(ht-L.wall),top),P3(hl-L.wall,0,ridge),P3(-hl+L.wall,0,ridge));
  for(const e of [-1,1]){const c=P3(e*(hl-L.wall),0,ridge);P.quad('hallGlass',P3(e*(hl-L.wall),-(ht-L.wall),top),P3(e*(hl-L.wall),ht-L.wall,top),c,c);}
  P.bar('steel',P3(-hl+L.wall,0,ridge),P3(hl-L.wall,0,ridge),.06);for(let l=-hl+L.wall;l<=hl-L.wall+.01;l+=h.rib||2.1)for(const sgn of [-1,1])P.bar('steel',P3(l,sgn*(ht-L.wall),top),P3(l,0,ridge),.04);
  solidRing(`station-hall-${i}`,ring,h.h+h.roof,'hall');}
 // a low box of concrete (a shaft's cover beside Nørreport's south-west roof): solid, about a metre high
 for(const [i,b] of (file.boxes||[]).entries()){const ux=Math.cos(b.yaw),uz=Math.sin(b.yaw),[hl,ht]=b.half,ring=[[-hl,-ht],[hl,-ht],[hl,ht],[-hl,ht]].map(([l,t])=>[b.at[0]+ux*l-uz*t,b.at[1]+uz*l+ux*t]),g=Math.min(...ring.map(q=>groundAt(q[0],q[1])||0)),top=Math.max(...ring.map(q=>groundAt(q[0],q[1])||0))+b.h;
  P.band('concrete',ring,g-.2,ring,top);P.cap('concrete',ring,top);solidRing(`station-box-${i}`,ring,b.h,'box');}
 // An old road stone (Frederiksborggade by no. 18): a square pillar of sandstone on a foot, under a low pointed cap, two
 // round crests cut in its upper part and the towns the road leads to below them, on the side to the street and the side
 // to the houses. Solid.
 for(const [i,st] of (file.stones||[]).entries()){const [x,z]=st.at,g=groundAt(x,z)||0,fx=st.face[0],fz=st.face[1],w=st.w/2,sq=h=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([l,t])=>[x+(fx*l-fz*t)*h,z+(fz*l+fx*t)*h]);
  const foot=sq(w+.09),shaft=sq(w),brow=sq(w+.05),tip=sq(w*.3),y1=g+L.stone.foot,y2=g+st.h-L.stone.cap,y3=y2+L.stone.brow,y4=g+st.h;
  P.band('sandstoneDark',foot,g-.15,foot,y1);P.cap('sandstoneDark',foot,y1);P.band('sandstone',shaft,y1,shaft,y2);P.band('sandstoneDark',brow,y2,brow,y3);P.cap('sandstoneDark',brow,y3);P.band('sandstone',shaft,y3,tip,y4);P.cap('sandstone',tip,y4);
  solidRing(`station-stone-${i}`,foot,st.h,'stone');
  for(const sgn of [1,-1])stoneFaces.push({x:x+fx*sgn*(w+.012),y:(y1+y2)/2,z:z+fz*sgn*(w+.012),out:[fx*sgn,fz*sgn],w:st.w-.1,h:y2-y1-.1,lines:st.lines||[]});}
 for(const [i,t] of (file.towers||[]).entries()){const [x,z]=t.at,g=groundAt(x,z)||0;
  if(t.duct){const split=Math.max(.5,t.h-L.duct);P.cylinder('duct',x,z,t.r,g,g+split,16);P.cylinder('steel',x,z,t.r,g+split,g+t.h,16);solid(`station-tower-${i}`,x,z,t.r,t.h,'tower');continue;} // a ventilation duct through a roof: dark under it, bright steel above
  if(t.bench){const B=L.bench,seat=g+B.seat,door=i*.7; // a surveyed tower; door: the way its door panel looks (each tower its own)
   // The round bench at its foot ("the glass beams in norreport have benches at their base, going in a circle", Daniel
   // with a photograph, 25 Dec 2026): a ring of timber slats a little wider than the glass, low, on a narrower dark
   // foot so that a shadow runs under its edge. Before: one solid drum (brown, then pale), which read as a kerb.
   P.cylinder('benchFoot',x,z,t.r+B.out-B.under,g,seat-B.thick,24);
   {const N=B.slats,r0=t.r-.02,r1=t.r+B.out,yb=seat-B.thick,ring=[];for(let q=0;q<24;q++){const a=q/24*Math.PI*2;ring.push([x+Math.cos(a)*(r1-.03),z+Math.sin(a)*(r1-.03)]);}P.cap('benchFoot',ring,yb+.002);
    for(let q=0;q<N;q++){const a=q/N*Math.PI*2,e=(q+1)/N*Math.PI*2-B.gap/r1,c=[Math.cos(a),Math.sin(a)],d=[Math.cos(e),Math.sin(e)],k=q%2?'slatB':'slat';
     P.quad(k,[x+c[0]*r0,seat,z+c[1]*r0],[x+c[0]*r1,seat,z+c[1]*r1],[x+d[0]*r1,seat,z+d[1]*r1],[x+d[0]*r0,seat,z+d[1]*r0]);P.quad(k,[x+c[0]*r1,yb,z+c[1]*r1],[x+d[0]*r1,yb,z+d[1]*r1],[x+d[0]*r1,seat,z+d[1]*r1],[x+c[0]*r1,seat,z+c[1]*r1]);}}
   P.cylinder('tower',x,z,t.r,seat,g+t.h,24);P.cylinder('steel',x,z,t.r+.03,g+t.h,g+t.h+.1,24);
   // the glass stands in four rings of curved panes: a steel band at each joint, and a door in the lowest ring
   {const H=g+t.h-seat,R=t.r+.014,arc=(k,a0,a1,y0,y1,n=4)=>{for(let q=0;q<n;q++){const u=a0+(a1-a0)*q/n,v=a0+(a1-a0)*(q+1)/n;P.quad(k,[x+Math.cos(u)*R,y0,z+Math.sin(u)*R],[x+Math.cos(v)*R,y0,z+Math.sin(v)*R],[x+Math.cos(v)*R,y1,z+Math.sin(v)*R],[x+Math.cos(u)*R,y1,z+Math.sin(u)*R]);}};
    for(let q=1;q<4;q++)arc('steel',0,Math.PI*2,seat+H*q/4-.025,seat+H*q/4+.025,24);
    const half=L.towerDoor.w/2/t.r,top=seat+Math.min(L.towerDoor.h,H/4-.12),jamb=.045/t.r;arc('frame',door-half,door-half+jamb,seat,top,1);arc('frame',door+half-jamb,door+half,seat,top,1);arc('frame',door-half,door+half,top-.045,top);}
   solid(`station-tower-${i}`,x,z,t.r+B.out,t.h,'tower');
   // what is on in town, on the glass at eye height: a few posters between the door and the next (his photograph shows clean glass too)
   {const E=EVENT_POSTER,R=t.r+E.out,y0=seat+E.y;for(let k=0;k<E.n;k++)eventPosters.push({x,z,r:R,a0:door+Math.PI/E.n*(2*k+1)+E.w/t.r/2,width:E.w,y0,y1:y0+E.h,k:(i*3+k)%EVENTS.length,parts:E.parts});}
   // people sit on it, their backs to the glass, between the posters
   if(i%3!==1)for(const [q,da] of [[0,2.2],[1,3.95]]){if(q&&i%2)continue;const a=door+da,fx=Math.cos(a),fz=Math.sin(a),rr=t.r+B.out*.5;people.push({x:x+fx*rr,z:z+fz*rr,heading:Math.atan2(-fx,-fz),pose:'cycle',bike:BENCH_SEAT,seated:true,walking:false,talkable:true,bench:true});}
   continue;}
  P.cylinder('tower',x,z,t.r,g+.45,g+t.h,20);P.cylinder('steel',x,z,t.r+.07,g,g+.45,20);P.cylinder('steel',x,z,t.r+.04,g+t.h,g+t.h+.12,20);if(!t.id)solid(`station-tower-${i}`,x,z,t.r,t.h,'tower');}
 const materials={concrete:new THREE.MeshStandardMaterial({color:'#ecebe6',roughness:.85,side:THREE.DoubleSide}),sedum:new THREE.MeshStandardMaterial({color:'#7c8a4e',roughness:1,side:THREE.DoubleSide}),soffit:new THREE.MeshStandardMaterial({color:'#f1f0ec',roughness:.9,emissive:'#f1f0ec',emissiveIntensity:.2,side:THREE.DoubleSide}), /* the underside is lit from the plaza: without a little light of its own it stood brown in the roof's own shadow */
  steel:new THREE.MeshStandardMaterial({color:'#b9bdc0',roughness:.5,metalness:.15,side:THREE.DoubleSide}),frame:new THREE.MeshStandardMaterial({color:'#3c4145',roughness:.6,metalness:.3,side:THREE.DoubleSide}),
  glass:new THREE.MeshStandardMaterial({color:'#a9c3cf',roughness:.12,transparent:true,opacity:.36,depthWrite:false,side:THREE.DoubleSide}),core:new THREE.MeshStandardMaterial({color:'#d9cfb9',roughness:.9,side:THREE.DoubleSide}),
  tower:new THREE.MeshStandardMaterial({color:'#d9e8e0',roughness:.4,emissive:'#9bb8aa',emissiveIntensity:.16,transparent:true,opacity:.93,side:THREE.DoubleSide}), /* frosted, with the glass's faint green: the towers read as pale columns by day and glow at night */sandstone:new THREE.MeshStandardMaterial({color:STONE.face,roughness:.95,side:THREE.DoubleSide}),sandstoneDark:new THREE.MeshStandardMaterial({color:STONE.dark,roughness:.95,side:THREE.DoubleSide}),slat:new THREE.MeshStandardMaterial({color:'#7d6850',roughness:.85,side:THREE.DoubleSide}),slatB:new THREE.MeshStandardMaterial({color:'#6c5843',roughness:.85,side:THREE.DoubleSide}),benchFoot:new THREE.MeshStandardMaterial({color:'#2e2b28',roughness:.9,side:THREE.DoubleSide}),
  stone:new THREE.MeshStandardMaterial({color:'#9c9a95',roughness:.9,side:THREE.DoubleSide}),dark:new THREE.MeshBasicMaterial({color:'#0b0c0d',side:THREE.DoubleSide}),riser:new THREE.MeshStandardMaterial({color:'#5d5c59',roughness:.9,emissive:'#5d5c59',emissiveIntensity:.15,side:THREE.DoubleSide}),wellWall:new THREE.MeshStandardMaterial({color:'#55575a',roughness:.8,emissive:'#55575a',emissiveIntensity:.32,side:THREE.DoubleSide}),passage:new THREE.MeshBasicMaterial({color:'#1b1c1e',side:THREE.DoubleSide}),passFloor:new THREE.MeshBasicMaterial({color:'#5a5a58',side:THREE.DoubleSide}),hallWall:new THREE.MeshBasicMaterial({color:'#bdbab1',side:THREE.DoubleSide}),lampWarm:new THREE.MeshBasicMaterial({color:'#ffd49a',side:THREE.DoubleSide}),lid:new THREE.MeshStandardMaterial({color:'#8a8b8d',roughness:.95,side:THREE.DoubleSide}),lamp:new THREE.MeshBasicMaterial({color:'#fff4cf',side:THREE.DoubleSide}),hallGlass:new THREE.MeshStandardMaterial({color:'#9fc1cf',roughness:.15,metalness:.1,transparent:true,opacity:.42,side:THREE.DoubleSide}),
  granite:new THREE.MeshStandardMaterial({color:'#6b6965',roughness:.85,emissive:'#6b6965',emissiveIntensity:.12,side:THREE.DoubleSide}),tread:new THREE.MeshStandardMaterial({color:'#a3a19c',roughness:.9,emissive:'#a3a19c',emissiveIntensity:.22,side:THREE.DoubleSide}), /* a well lies in its own shadow: without a little light of their own the steps were one black hole */wood:new THREE.MeshStandardMaterial({color:'#8a6a4a',roughness:.8,side:THREE.DoubleSide}),
  duct:flat('#4b4e51',.7),poster:flat(KIOSK.band,.7),posterB:flat(KIOSK.ink,.7),floor:flat('#d6d2c8',.9),counter:flat('#4f3d2c',.7),shelf:flat('#e4e1da',.8),frost:new THREE.MeshStandardMaterial({color:'#d3dcdf',roughness:.5,transparent:true,opacity:.92,side:THREE.DoubleSide}),
  fridge:new THREE.MeshStandardMaterial({color:'#dff1f7',roughness:.3,emissive:'#bfe6f2',emissiveIntensity:.55,side:THREE.DoubleSide}),goodsA:flat('#c8402f',.8),goodsB:flat('#e9b93a',.8),goodsC:flat('#3f8f58',.8),cap:flat('#e9e8e1',.6),barBody:flat('#1f4a3a',.6),copper:flat('#6fa392',.7),awning:flat('#b3352c',.8)};
 for(const [k,list] of P.lists){if(!list.length)continue;const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(list,3));geometry.computeVertexNormals();const m=new THREE.Mesh(geometry,materials[k]);m.name='Station '+k;m.castShadow=k!=='glass'&&k!=='dark';m.receiveShadow=k!=='glass';if(k==='glass'||k==='tower')m.renderOrder=2;group.add(m);}
 for(const letter of new Set(plates.map(q=>q.letter))){const map=plate(letter);if(!map)continue;const material=new THREE.MeshBasicMaterial({map,side:THREE.FrontSide});
  for(const q of plates)if(q.letter===letter)for(const turn of [0,Math.PI]){const m=new THREE.Mesh(new THREE.PlaneGeometry(q.size,q.size),material),k=turn?-.012:.012;m.position.set(q.x+q.out[0]*k,q.y,q.z+q.out[1]*k);m.rotation.y=Math.atan2(q.out[0],q.out[1])+turn;m.name='Station sign plate';group.add(m);}}
 {const byText=new Map();for(const q of wayOn)(byText.get(q.text)||byText.set(q.text,[]).get(q.text)).push(q);for(const [text,list] of byText){const map=board(text,'#17324a','#f4f1e6');if(!map)continue;const material=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide});for(const q of list){const m=new THREE.Mesh(new THREE.PlaneGeometry(q.w,q.h),material);m.position.set(q.x,q.y,q.z);m.rotation.y=Math.atan2(q.out[0],q.out[1]);m.name='Station way-on sign';group.add(m);}}}
 for(const bar of [false,true])for(const text of new Set(signs.filter(q=>!!q.bar===bar).map(q=>q.text))){const list=signs.filter(q=>!!q.bar===bar&&q.text===text);if(!list.length)continue;const map=bar?board(text,'#1f4a3a','#e9d9a6'):board(text);if(map){ /* a board for each name: the second bar carried the first one's (seen) */const material=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide});for(const q of list){const m=new THREE.Mesh(new THREE.PlaneGeometry(q.w,q.h),material);m.position.set(q.x,q.y,q.z);m.rotation.y=Math.atan2(q.out[0],q.out[1]);m.name='Kiosk name';group.add(m);}}}
 // the poster boards: one picture of all the adverts, one mesh
 {const map=posters.length?adverts():null;if(map){const pos=[],uv=[],N=ADVERTS.length;for(const q of posters){const rx=q.out[1],rz=-q.out[0],hw=q.w/2,hh=q.h/2,c=[[-hw,-hh,0,0],[hw,-hh,1,0],[hw,hh,1,1],[-hw,-hh,0,0],[hw,hh,1,1],[-hw,hh,0,1]];for(const [dx,dy,u,v] of c){pos.push(q.x+rx*dx,q.y+dy,q.z+rz*dx);uv.push((q.k+u)/N,v);}}
   const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));const m=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}));m.name='Station poster boards';group.add(m);}}
 // what is on in town: one picture of all the events, one mesh
 {const map=eventPosters.length?events():null;if(map){const pos=[],uv=[];for(const q of eventPosters)bentPoster(pos,uv,q.x,q.z,q.r,q.a0,q.width,q.y0,q.y1,q.k,q.parts);
   const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));const m=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map})) /* one-sided: through the glass the posters on a tower's far side showed in mirror writing */;m.name='Station event posters';group.add(m);}}
 for(const q of stoneFaces){const map=stoneFace(q.lines,q.w,q.h);if(!map)continue;const m=new THREE.Mesh(new THREE.PlaneGeometry(q.w,q.h),new THREE.MeshStandardMaterial({map,roughness:.95}));m.position.set(q.x,q.y,q.z);m.rotation.y=Math.atan2(q.out[0],q.out[1]);m.name='Station stone face';m.receiveShadow=true;group.add(m);}
 return {group,obstacles,wells,people,doors,posters,eventPosters,stoneFaces,plates};
}
