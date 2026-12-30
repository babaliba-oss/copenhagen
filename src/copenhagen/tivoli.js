// Tivoli's main entrance on Vesterbrogade (docs/places/tivoli.md, round 93, 30 Dec 2026).
//
// The front is wing, low link, gatehouse, low link, wing; the mapped outline (osm-way-28463477) has it so, and the
// city's model has the gatehouse as a shut block 6.5 m wide with a gable. Here the block is cut away (a box cut,
// arcade-cut.js) and the gatehouse is built as itself: two piers, the round arch right through with its vault, columns
// on plinths, a cornice, a curved top and a shallow dome with a flagpole. The mapped outline is split at the arch, so
// the way in is walked; ticket posts stand across it, so a car does not fit. Each link gets a way in between two
// columns (shut: a dark recess), and two poster columns with a flower bowl stand before the forecourt.
// Looked at on photographs only: no lettering, no statues, no posters. Plain shapes, colours by corner.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {clip} from '../arcade-cut.js';

export const TIVOLI_GATE={name:'Tivoli\'s main entrance',house:'osm-way-28463477',part:'kk-osm-way-28463477',
 centre:[-651.4,592.65],along:[.843,-.538], // the middle of the gate's front as mapped, and the way the front runs (south-west to north-east)
 span:[-4.1,3.95],open:[-2.2,2.3],front:.25,back:5.3, // the gatehouse along the front; the arch's opening; how far it stands before and behind the front's line
 model:{s:[-4.1,2.55],fore:1,depth:5.6,top:40}, // the model's own block (walls at s -4.04 and 2.44), cut away whole
 spring:4.9,pier:{plinth:1.2,brick:[2.2,8]},column:{r:.27,plinth:[.72,2],top:8.1,cap:.4,out:.62,at:.5},
 entablature:[8.5,9.5],cornice:{h:.3,over:.25},attic:[9.8,10.5],dome:{r:[3,2.4,2.3],back:2.35},lunette:[3.1,2.1,.3],pole:{h:6.2,r:.05},flag:[1.9,1.3],
 posts:{at:[-1.07,.05,1.17],back:2.6,r:.09,h:1.05},
 links:[{s:[-10,-5.4],o:-1.08},{s:[4.4,7.4],o:-1.2}],link:{way:[2.6,3.3],column:[.2,.5,3.9],lintel:[3.9,4.3],band:[4.9,5.25]},
 kiosks:[[-5.2,9.6],[4.2,9.6]],kiosk:{r:.55,h:2.6,canopy:[1.25,.12],bowl:[.9,.5,.5],flowers:.95},
 colour:{stone:'#cda472',pale:'#e3c796',base:'#9a8770',brick:'#a8553d',dome:'#75775a',domeRib:'#8f8a63',dark:'#1e2226',way:'#2b2622',steel:'#8d9499',iron:'#24282b',bulb:'#fff0c2',screen:'#2b4a6a',kiosk:'#23302b',poster:'#e9e2d0',flower:'#c2334a',leaf:'#3f6b3a',flagRed:'#c8102e',flagWhite:'#f4f4f2'}};

// The gate's frame: s along the front from its middle, o before it (towards the street), y up.
export function gateFrame(G=TIVOLI_GATE){const [cx,cz]=G.centre,[ax,az]=G.along,o=[az,-ax];
 return {u:[ax,az],o,at:(s,d=0)=>[cx+ax*s+o[0]*d,cz+az*s+o[1]*d],S:(x,z)=>(x-cx)*ax+(z-cz)*az,O:(x,z)=>(x-cx)*o[0]+(z-cz)*o[1]};}
// The box that takes the model's own gatehouse away (a part's `arcades` entry with box:true, arcade-cut.js).
export function gateCut(G=TIVOLI_GATE){const F=gateFrame(G),r=v=>+v.toFixed(4),M=G.model;
 return {part:G.part,house:G.house,cut:{a:F.at(M.s[0]).map(r),b:F.at(M.s[1]).map(r),out:F.o.map(r),depth:M.depth,fore:M.fore,top:M.top,box:true}};}
export function openGate(tiles,gc=gateCut()){let n=0;for(const t of tiles||[])for(const p of t.parts||[])if(p.id===gc.part){p.arcades=[...(p.arcades||[]),gc.cut];n++;}return n;}
// The mapped outline split at the arch: the house's ring becomes the half south-west of the opening, and the half
// north-east of it is a house of its own (`<id>-ne`). -> how many outlines were split (0 or 1)
export function splitGateOutline(buildings,G=TIVOLI_GATE){const F=gateFrame(G),i=(buildings||[]).findIndex(b=>b.id===G.house);if(i<0||buildings.some(b=>b.id===G.house+'-ne'))return 0;
 const b=buildings[i],ring=b.rings?.[0];if(!ring||ring.length<4)return 0;
 const closed=ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1],open=closed?ring.slice(0,-1):ring.slice(),box=r=>{const xs=r.map(p=>p[0]),zs=r.map(p=>p[1]);return [Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];};
 const half=f=>{const r=clip(open,f).map(p=>[+p[0].toFixed(2),+p[1].toFixed(2)]);return r.length>=3?(closed?[...r,r[0]]:r):null;};
 const sw=half(p=>G.open[0]-F.S(p[0],p[1])),ne=half(p=>F.S(p[0],p[1])-G.open[1]);if(!sw||!ne)return 0;
 b.rings=[sw,...b.rings.slice(1)];b.bbox=box(sw);buildings.push({...b,id:b.id+'-ne',rings:[ne],bbox:box(ne)});return 1;}

const paint=(g,hex)=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);const c=new THREE.Color(hex),a=new Float32Array(n.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}n.setAttribute('color',new THREE.BufferAttribute(a,3));return n;};
const solid=(id,kind,name,ring,height)=>{const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);return {id,kind,name,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height};};
// Shapes in the gate's own space (x = s, y up from the ground, z = behind the front's line), set into the world by M.
function kit(F,g,parts){const [ax,az]=F.u,[cx,cz]=F.at(0,0),M=new THREE.Matrix4().makeBasis(new THREE.Vector3(ax,0,az),new THREE.Vector3(0,1,0),new THREE.Vector3(-az,0,ax)).setPosition(cx,g,cz);
 const put=(geo,hex)=>{parts.push(paint(geo.applyMatrix4(M),hex));};
 return {put,
  box:(s0,s1,o0,o1,y0,y1,hex)=>put(new THREE.BoxGeometry(Math.abs(s1-s0),y1-y0,Math.abs(o1-o0)).translate((s0+s1)/2,(y0+y1)/2,-(o0+o1)/2),hex),
  cyl:(s,o,y0,y1,r0,r1,hex,seg=10)=>put(new THREE.CylinderGeometry(r1,r0,y1-y0,seg).translate(s,(y0+y1)/2,-o),hex),
  ball:(s,o,y,r,hex,flat=1)=>put(new THREE.SphereGeometry(r,10,7).scale(1,flat,1).translate(s,y,-o),hex),
  bulb:(s,o,y,hex)=>put(new THREE.OctahedronGeometry(.075).translate(s,y,-o),hex)};}

function buildGate(groundAt,G,parts,obstacles){const F=gateFrame(G),g=groundAt(...G.centre)||0,K=kit(F,g,parts),C=G.colour,[p0,p1]=G.span,[a0,a1]=G.open,mid=(a0+a1)/2,R=(a1-a0)/2,fo=G.front,bk=G.back,E=G.entablature;
 let columns=0,bulbs=0,height=0,domeTop=0;
 // two piers: a base course, the body, a brick field on the front behind the columns
 for(const [s0,s1] of [[p0,a0],[a1,p1]]){K.box(s0,s1,fo,-bk,0,E[0],C.stone);K.box(s0-.06,s1+.06,fo+.06,-bk-.06,0,G.pier.plinth,C.base);K.box(s0+.25,s1-.25,fo+.05,fo,G.pier.brick[0],G.pier.brick[1],C.brick);
  const c=(s0+s1)/2,Q=G.column;for(const s of [c-Q.at,c+Q.at]){const h=Q.plinth[0]/2;K.box(s-h,s+h,fo+Q.out+h,fo,0,Q.plinth[1],C.base);K.cyl(s,fo+Q.out,Q.plinth[1],Q.top,Q.r,Q.r*.86,C.pale,12);K.box(s-h*.95,s+h*.95,fo+Q.out+h*.95,fo,Q.top,Q.top+Q.cap,C.pale);columns++;}
  obstacles.push(solid('tivoli-gate-plinths-'+(s0<0?'sw':'ne'),'plinth','The gate\'s column plinths',[F.at(s0,0),F.at(s1,0),F.at(s1,fo+Q.out+Q.plinth[0]/2),F.at(s0,fo+Q.out+Q.plinth[0]/2)],Q.plinth[1]));}
 // the arch right through: a block from the springing to the entablature with the half round cut out of it (its inside is the vault)
 {const sh=new THREE.Shape();sh.moveTo(a0,G.spring);sh.lineTo(a0,E[0]);sh.lineTo(a1,E[0]);sh.lineTo(a1,G.spring);sh.absarc(mid,G.spring,R,0,Math.PI,false);
  K.put(new THREE.ExtrudeGeometry(sh,{depth:fo+bk,bevelEnabled:false,curveSegments:20}).translate(0,0,-fo),C.stone);
  const ring=new THREE.Shape();ring.moveTo(mid+R+.38,G.spring);ring.absarc(mid,G.spring,R+.38,0,Math.PI,false);ring.lineTo(mid-R,G.spring);ring.absarc(mid,G.spring,R,Math.PI,0,true);ring.lineTo(mid+R+.38,G.spring);
  K.put(new THREE.ExtrudeGeometry(ring,{depth:.22,bevelEnabled:false,curveSegments:20}).translate(0,0,-fo-.22),C.pale);
  K.box(mid-.26,mid+.26,fo+.34,fo,G.spring+R-.12,G.spring+R+.62,C.pale); // the keystone
  for(let a=8;a<=172;a+=8){const t=a*Math.PI/180;K.bulb(mid+Math.cos(t)*(R+.19),fo+.26,G.spring+Math.sin(t)*(R+.19),C.bulb);bulbs++;}}
 // entablature and cornice over all of it, forward over the columns
 {const of=fo+G.column.out+G.column.plinth[0]/2+.02,cv=G.cornice.over;K.box(p0-.12,p1+.12,of,-bk-.08,E[0],E[1],C.stone);K.box(p0-.12-cv,p1+.12+cv,of+cv,-bk-.08-cv,E[1],E[1]+G.cornice.h,C.pale);
  for(let s=p0-.2;s<=p1+.2;s+=.56){K.bulb(s,of+cv+.05,E[1]-.06,C.bulb);bulbs++;}
  for(const [s,o] of [[p0-.1,of],[p1+.1,of],[p0-.1,-bk],[p1+.1,-bk]]){K.cyl(s,o,E[1]+G.cornice.h,E[1]+G.cornice.h+.45,.07,.05,C.iron,6);K.ball(s,o,E[1]+G.cornice.h+.63,.22,C.bulb);}}
 // the attic, the curved front on it, and the dome behind
 {const [y0,y1]=G.attic,D=G.dome,L=G.lunette;K.box(mid-3.3,mid+3.3,fo-.05,-bk+.4,y0,y1,C.stone);
  const half=new THREE.Shape();half.moveTo(1,0);half.absarc(0,0,1,0,Math.PI,false);half.lineTo(1,0);
  K.put(new THREE.ExtrudeGeometry(half,{depth:L[2],bevelEnabled:false,curveSegments:20}).scale(L[0],L[1],1).translate(mid,y1,-fo-.12),C.stone);
  K.put(new THREE.CylinderGeometry(.55,.55,.08,16).rotateX(Math.PI/2).translate(mid,y1+L[1]*.42,-fo-.16),C.pale); // a plain boss where the real front has a figure
  for(let a=10;a<=170;a+=10){const t=a*Math.PI/180;K.bulb(mid+Math.cos(t)*L[0]*.97,fo+.2,y1+Math.sin(t)*L[1]*.97,C.bulb);bulbs++;}
  K.put(new THREE.SphereGeometry(1,20,8,0,Math.PI*2,0,Math.PI/2).scale(D.r[0],D.r[1],D.r[2]).translate(mid,y1,D.back),C.dome);
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2;K.put(new THREE.TorusGeometry(1,.035,4,14,Math.PI/2).rotateY(-a).scale(D.r[0],D.r[1],D.r[2]).translate(mid,y1,D.back),C.domeRib);} // ribs over the dome's tiles
  const top=y1+D.r[1];K.cyl(mid,-D.back,top-.1,top+.55,.34,.2,C.pale,10);K.ball(mid,-D.back,top+.7,.2,C.pale);
  K.cyl(mid,-D.back,top+.7,top+.7+G.pole.h,G.pole.r,G.pole.r*.7,C.iron,6);
  // the flag: red with a white cross, flying north-east
  const [fw,fh]=G.flag,fy=top+.7+G.pole.h-fh-.1,sx=mid+G.pole.r;K.box(sx,sx+fw,-D.back+.012,-D.back-.012,fy,fy+fh,C.flagRed);K.box(sx+fw*.3,sx+fw*.3+fh*.18,-D.back+.02,-D.back-.02,fy,fy+fh,C.flagWhite);K.box(sx,sx+fw,-D.back+.02,-D.back-.02,fy+fh*.41,fy+fh*.59,C.flagWhite);
  height=top+.7+G.pole.h;domeTop=top;}
 // ticket posts across the way: feet pass between them, a car does not
 {const P=G.posts;for(const [i,s] of P.at.entries()){K.cyl(s,-P.back,0,P.h,P.r,P.r,C.iron,8);K.box(s-.13,s+.13,-P.back+.13,-P.back-.13,P.h,P.h+.07,C.dark);obstacles.push(solid('tivoli-gate-post-'+i,'post','A ticket post in Tivoli\'s gate',[F.at(s-.12,-P.back+.12),F.at(s+.12,-P.back+.12),F.at(s+.12,-P.back-.12),F.at(s-.12,-P.back-.12)],P.h));}}
 // each link: a way in between two columns (a dark recess), a lintel, two dark screens, a stone band on the parapet
 {const W=G.link;for(const L of G.links){const c=(L.s[0]+L.s[1])/2,o=L.o,hw=W.way[0]/2;K.box(c-hw,c+hw,o+.12,o-.02,0,W.way[1],C.way);for(const s of [c-.85,c,c+.85]){K.box(s-.11,s+.11,o+.62,o+.2,0,1,C.steel);K.box(s-.13,s+.13,o+.64,o+.18,1,1.06,C.dark);} // three ticket gates before it
   for(const s of [c-hw-.25,c+hw+.25]){K.box(s-.26,s+.26,o+.64,o,0,W.column[1],C.base);K.cyl(s,o+.38,W.column[1],W.column[2],W.column[0],W.column[0]*.88,C.pale,10);columns++;}
   K.box(c-hw-.6,c+hw+.6,o+.66,o,W.lintel[0],W.lintel[1],C.stone);K.box(L.s[0],L.s[1],o+.16,o-.04,W.band[0],W.band[1],C.pale);
   for(const s of [c-.62,c+.62]){K.box(s-.5,s+.5,o+.2,o+.1,W.way[1]+.05,W.way[1]+.55,C.dark);K.box(s-.44,s+.44,o+.215,o+.2,W.way[1]+.1,W.way[1]+.5,C.screen);}}}
 return {columns,bulbs,height,domeTop,ground:g};}

function buildKiosks(groundAt,G,parts,obstacles){const F=gateFrame(G),Q=G.kiosk,C=G.colour;let n=0;
 for(const [s,o] of G.kiosks){const [x,z]=F.at(s,o),g=groundAt(x,z)||0,at=(geo,y)=>geo.translate(x,g+y,z);
  parts.push(paint(at(new THREE.CylinderGeometry(Q.r+.08,Q.r+.08,.3,14),.15),C.kiosk),paint(at(new THREE.CylinderGeometry(Q.r,Q.r,Q.h,14),Q.h/2),C.kiosk),paint(at(new THREE.CylinderGeometry(Q.r+.012,Q.r+.012,Q.h-1,14),Q.h/2+.1),C.poster),
   paint(at(new THREE.CylinderGeometry(Q.canopy[0],Q.canopy[0],Q.canopy[1],18),Q.h+Q.canopy[1]/2),C.kiosk),paint(at(new THREE.CylinderGeometry(Q.bowl[0],Q.bowl[1],Q.bowl[2],14),Q.h+Q.canopy[1]+Q.bowl[2]/2),'#b7a27c'),
   paint(at(new THREE.SphereGeometry(Q.flowers,12,7,0,Math.PI*2,0,Math.PI/2).scale(1,.75,1),Q.h+Q.canopy[1]+Q.bowl[2]-.05),C.flower),paint(at(new THREE.SphereGeometry(Q.flowers*.8,10,6,0,Math.PI*2,0,Math.PI/2).scale(1.12,.5,1.12),Q.h+Q.canopy[1]+Q.bowl[2]-.06),C.leaf));
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2;parts.push(paint(new THREE.OctahedronGeometry(.07).translate(x+Math.cos(a)*(Q.canopy[0]-.08),g+Q.h-.06,z+Math.sin(a)*(Q.canopy[0]-.08)),C.bulb));}
  const h=Q.r+.1;obstacles.push(solid('tivoli-poster-column-'+n,'kiosk','A poster column before Tivoli',[[x-h,z-h],[x+h,z-h],[x+h,z+h],[x-h,z+h]],Q.h));n++;}
 return n;}

// -> {group, obstacles, count:{columns, bulbs, posts, kiosks, pieces}, height}
export function createTivoliGate(groundAt,G=TIVOLI_GATE){
 const group=new THREE.Group();group.name='Tivoli: the main entrance';const parts=[],obstacles=[];
 const gate=buildGate(groundAt,G,parts,obstacles),kiosks=buildKiosks(groundAt,G,parts,obstacles);
 const mesh=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,side:THREE.DoubleSide}));mesh.name='Tivoli: gatehouse, links\' ways in, poster columns';mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
 return {group,obstacles,count:{columns:gate.columns,bulbs:gate.bulbs,posts:G.posts.at.length,kiosks,pieces:parts.length},height:gate.height,domeTop:gate.domeTop};}
