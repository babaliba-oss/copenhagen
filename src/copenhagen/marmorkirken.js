// The Marble Church, Frederiks Kirke (docs/places/marmorkirken.md, round 94, 30 Dec 2026).
//
// The city's model has the church measured: rotunda, drum with twelve arched niches, dome, lantern, spire. What the
// game made of it lacked three things. The dome's steep lower third was painted as wall, pale stone, so it read as a
// stone drum with a green cap: a copper-green skin a hand outside the model's dome, with ribs, a row of round windows
// in gilded rims and gilded bands, is laid over it here. The drum's niches were stone: they get dark glass. And the
// front towards Amalienborg was a flat wall: the temple front is built before it, steps walked as a raised deck, two
// corner piers, four columns, entablature, pediment, three doors. Looked at on photographs only: no lettering, no figures.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const MARBLE_CHURCH={name:'The Marble Church',house:'osm-way-25524833',part:'kk-osm-way-25524833',
 centre:[852.22,-554.17],axis:25.5, // the dome's middle (a circle fitted to the model's drum) and the church's axis, degrees in the map's plane, towards Amalienborg
 dome:[[16.6,31.4],[16.4,33.7],[16.2,35.5],[15.5,38.7],[14.4,41],[12.8,43.3],[11.3,45.1],[9,47.2],[6.9,48.8],[5.4,49.7],[5.4,50.6]], // the model's own rings: radius, height (absolute)
 skin:.22,ribs:12,rib:[.035,.12],eye:{y:36.7,r:.95,rim:.11},band:.14,
 drum:{r:18.45,sill:17.5,spring:24.4,half:1.3},lantern:[[2.42,59.5],[2.4,60.3],[2.2,61.5],[2,62.8],[1.3,62.9]],spire:67.7,cross:[1.9,1.05,.16],
 front:[[883.3,-549.8],[875.3,-532.9]],eaves:13.8,apex:17.9, // the temple front's line as mapped (out is on its right), the model's eaves there, the pediment's top (absolute)
 steps:{n:3,rise:.14,tread:.4,floor:3.4,side:.6},pier:[.2,2,16.7,18.5],columns:{at:[4.94,7.88,10.82,13.76],r:[.62,.54],out:2.55,base:[1.5,.4],cap:.9,abacus:[1.7,.3]},
 deep:3.4,entablature:2.2,cornice:[.7,.35,.3],doors:[[9.35,2.4,5.6],[4.3,1.8,4.4],[14.4,1.8,4.4]],
 colour:{copper:'#5f9480',rib:'#7fb29e',gold:'#c8a14a',glass:'#27323d',bar:'#d9d6cc',stone:'#d2cfc5',step:'#bdb9ae',door:'#3a2a1e',frame:'#e2dfd6'}};

const rad=d=>d*Math.PI/180;
// The front's frame: s along it, o before it (towards Amalienborg).
export function churchFront(M=MARBLE_CHURCH){const [a,b]=M.front,len=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/len,(b[1]-a[1])/len],o=[u[1],-u[0]];
 return {len,u,o,at:(s,d=0)=>[a[0]+u[0]*s+o[0]*d,a[1]+u[1]*s+o[1]*d],S:(x,z)=>(x-a[0])*u[0]+(z-a[1])*u[1],O:(x,z)=>(x-a[0])*o[0]+(z-a[1])*o[1]};}
// Where the twelve round windows and the drum's twelve niches look (radians in the map's plane), and the ribs between them.
export const churchBays=(M=MARBLE_CHURCH)=>Array.from({length:M.ribs},(_,i)=>rad(M.axis+i*360/M.ribs));
// The steps before the front as a raised deck (terrain.js): three treads and the floor between the columns.
export const churchDeckRing=(M=MARBLE_CHURCH)=>{const F=churchFront(M),S=M.steps,run=S.floor+(S.n-1)*S.tread;return [F.at(-S.side,run),F.at(F.len+S.side,run),F.at(F.len+S.side,0),F.at(-S.side,0)];};
export function churchDeckHeight(x,z,foot,M=MARBLE_CHURCH){const S=M.steps,d=churchFront(M).O(x,z);return foot+S.rise*(S.n-Math.max(0,Math.min(S.n-1,Math.ceil((d-S.floor)/S.tread-1e-9))));}
export function churchColumns(M=MARBLE_CHURCH){const F=churchFront(M);return M.columns.at.map(s=>F.at(s,M.columns.out));}
const inPier=(F,M,x,z,pad=.2)=>{const s=F.S(x,z),d=F.O(x,z);return d>-pad&&d<M.deep+pad&&((s>M.pier[0]-pad&&s<M.pier[1]+pad)||(s>M.pier[2]-pad&&s<M.pier[3]+pad));};
export function churchDecks(groundAt,M=MARBLE_CHURCH){const F=churchFront(M),[fx,fz]=F.at(F.len/2,M.steps.floor+M.steps.n*M.steps.tread),foot=groundAt(fx,fz)||0,cols=churchColumns(M),r=M.columns.r[0]+.18;
 return [{id:'marmorkirken-steps',rings:[churchDeckRing(M)],heightAt:(x,z)=>Math.max(churchDeckHeight(x,z,foot,M),(groundAt(x,z)||0)+.02),floor:true,
  bars:(x0,z0,x1,z1)=>cols.some(([cx,cz])=>{const d=Math.hypot(x1-cx,z1-cz);return d<r&&d<Math.hypot(x0-cx,z0-cz);})||(inPier(F,M,x1,z1)&&!inPier(F,M,x0,z0))||(F.O(x1,z1)<.3&&F.O(x0,z0)>=.3)}];} // one on the steps is over the street's solids: columns, piers and the church's wall hold him here

const paint=(g,hex)=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);const c=new THREE.Color(hex),a=new Float32Array(n.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}n.setAttribute('color',new THREE.BufferAttribute(a,3));return n;};
const solid=(id,kind,name,ring,height)=>{const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);return {id,kind,name,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height};};

function buildDome(M,parts){const C=M.colour,[cx,cz]=M.centre,at=g=>g.translate(cx,0,cz),bays=churchBays(M),step=Math.PI*2/M.ribs;
 const lathe=(pts,off,seg,start=0,length=Math.PI*2)=>new THREE.LatheGeometry(pts.map(([r,y])=>new THREE.Vector2(r+off,y)),seg,start,length);
 // LatheGeometry turns about y from +z towards +x: a point at angle p stands at (sin p, cos p). A bay's direction a (cos a, sin a in x, z) is p = pi/2 - a.
 const phi=a=>Math.PI/2-a;
 parts.push(paint(at(lathe(M.dome,M.skin,48)),C.copper));
 for(const a of bays)parts.push(paint(at(lathe(M.dome.slice(0,-1),M.skin+M.rib[1],1,phi(a+step/2)-M.rib[0]/2,M.rib[0])),C.rib));
 const ringAt=y=>{for(let i=1;i<M.dome.length;i++){const [r0,y0]=M.dome[i-1],[r1,y1]=M.dome[i];if(y<=y1)return r0+(r1-r0)*(y-y0)/(y1-y0);}return M.dome.at(-1)[0];};
 const E=M.eye,er=ringAt(E.y)+M.skin+.1;
 for(const a of bays){const x=cx+Math.cos(a)*er,z=cz+Math.sin(a)*er,turn=g=>g.rotateY(Math.PI/2-a).translate(x,E.y,z); // a disc and its rim, looking out along the bay
  parts.push(paint(turn(new THREE.CylinderGeometry(E.r,E.r,.06,16).rotateX(Math.PI/2)),C.glass),paint(turn(new THREE.TorusGeometry(E.r+E.rim*.6,E.rim,5,16)),C.gold));}
 const band=(r,y,t)=>paint(at(new THREE.TorusGeometry(r,t,5,48).rotateX(Math.PI/2).translate(0,y,0)),C.gold);
 parts.push(band(M.dome[0][0]+M.skin+.12,M.dome[0][1]+.1,M.band),band(M.dome.at(-1)[0]+M.skin+.08,M.dome.at(-1)[1],M.band*.85));
 // the lantern's little dome in gold, a ball and a plain cross on the spire
 parts.push(paint(at(lathe(M.lantern,.06,20)),C.gold),paint(at(new THREE.SphereGeometry(.5,10,8).translate(0,M.spire-1.1,0)),C.gold));
 {const [h,w,t]=M.cross,a=rad(M.axis)+Math.PI/2,bar=(bw,bh,y)=>paint(new THREE.BoxGeometry(bw,bh,t).rotateY(-a).translate(cx,y,cz),C.gold);parts.push(bar(t,h,M.spire+h/2),bar(w,t,M.spire+h*.68));} // its arms square to the axis
 // dark glass in the drum's twelve niches: an upright pane and a half round over it, with pale bars
 const D=M.drum;for(const a of bays){const x=cx+Math.cos(a)*D.r,z=cz+Math.sin(a)*D.r,turn=g=>g.rotateY(Math.PI/2-a).translate(x,0,z),h=D.spring-D.sill;
  parts.push(paint(turn(new THREE.BoxGeometry(D.half*2,h,.05).translate(0,D.sill+h/2,0)),C.glass),paint(turn(new THREE.CylinderGeometry(D.half,D.half,.05,14,1,false,Math.PI/2,Math.PI).rotateX(Math.PI/2).translate(0,D.spring,0)),C.glass),
   paint(turn(new THREE.BoxGeometry(.1,h+D.half*.9,.07).translate(0,D.sill+(h+D.half*.9)/2,.03)),C.bar),paint(turn(new THREE.BoxGeometry(D.half*2,.1,.07).translate(0,D.spring,.03)),C.bar),paint(turn(new THREE.BoxGeometry(D.half*2,.1,.07).translate(0,D.sill+h/2,.03)),C.bar));}
 return {eyes:bays.length,ribs:bays.length,panes:bays.length};}

function buildFront(groundAt,M,parts,obstacles){const F=churchFront(M),C=M.colour,S=M.steps,K=M.columns,[fx,fz]=F.at(F.len/2,S.floor+S.n*S.tread),foot=groundAt(fx,fz)||0,floor=foot+S.rise*S.n;
 const [ax,az]=F.u,[ox,oz]=F.o,[x0,z0]=F.at(0,0),X=new THREE.Vector3(ax,0,az),Z=new THREE.Vector3(-ox,0,-oz),Mx=new THREE.Matrix4().makeBasis(X,new THREE.Vector3(0,1,0),Z).setPosition(x0,0,z0); // x = s, y absolute, z = behind the front's line
 if(X.clone().cross(new THREE.Vector3(0,1,0)).dot(Z)<0)Mx.makeBasis(X,new THREE.Vector3(0,1,0),Z.clone().negate()).setPosition(x0,0,z0); // keep it right-handed: then o runs along +z
 const flip=X.clone().cross(new THREE.Vector3(0,1,0)).dot(Z)<0?1:-1,put=(g,hex)=>parts.push(paint(g.applyMatrix4(Mx),hex)); // local z of a point o before the line
 const box=(s0,s1,o0,o1,y0,y1,hex)=>put(new THREE.BoxGeometry(Math.abs(s1-s0),y1-y0,Math.abs(o1-o0)).translate((s0+s1)/2,(y0+y1)/2,flip*(o0+o1)/2),hex);
 const cyl=(s,o,y0,y1,r0,r1,hex,seg=14)=>put(new THREE.CylinderGeometry(r1,r0,y1-y0,seg).translate(s,(y0+y1)/2,flip*o),hex);
 const E0=M.eaves-M.cornice[0],E1=E0-M.entablature,top=E1; // the cornice's foot, the entablature's foot (the columns' top)
 // the steps: three slabs, the lowest the longest
 for(let i=0;i<S.n;i++)box(-S.side,F.len+S.side,0,S.floor+(S.n-1-i)*S.tread,foot-.3,foot+S.rise*(i+1),C.step);
 // two corner piers and four columns between them
 for(const [s0,s1] of [[M.pier[0],M.pier[1]],[M.pier[2],M.pier[3]]]){box(s0,s1,0,M.deep,floor,top,C.stone);box(s0-.08,s1+.08,0,M.deep+.08,floor,floor+.5,C.step);box(s0-.06,s1+.06,0,M.deep+.06,top-.5,top,C.frame);}
 for(const s of K.at){const h=K.base[0]/2,a=K.abacus[0]/2;box(s-h,s+h,K.out-h,K.out+h,floor,floor+K.base[1],C.step);cyl(s,K.out,floor+K.base[1],top-K.cap-K.abacus[1],K.r[0],K.r[1],C.stone);cyl(s,K.out,top-K.cap-K.abacus[1],top-K.abacus[1],K.r[1]*1.02,a*.92,C.frame,12);box(s-a,s+a,K.out-a,K.out+a,top-K.abacus[1],top,C.frame);}
 // entablature and cornice over them, the pediment and its copper roof
 box(0,F.len,0,M.deep,E1,E0,C.stone);box(-M.cornice[2],F.len+M.cornice[2],0,M.deep+M.cornice[1],E0,M.eaves,C.frame);
 {const w=F.len+M.cornice[2]*2,sh=new THREE.Shape();sh.moveTo(-M.cornice[2],M.eaves);sh.lineTo(F.len+M.cornice[2],M.eaves);sh.lineTo(F.len/2,M.apex);sh.lineTo(-M.cornice[2],M.eaves);
  const g=new THREE.ExtrudeGeometry(sh,{depth:M.deep+.1,bevelEnabled:false});if(flip<0)g.translate(0,0,-(M.deep+.1));put(g,C.stone);
  const rise=M.apex-M.eaves,run=w/2,L=Math.hypot(run,rise)+.3,t=Math.atan2(rise,run);
  for(const k of [-1,1])put(new THREE.BoxGeometry(L,.14,M.deep+M.cornice[1]+.1).rotateZ(-k*t).translate(F.len/2+k*run/2,M.eaves+rise/2+.12,flip*(M.deep+M.cornice[1]+.1)/2),C.copper);}
 // three doors on the wall behind, each in a pale frame
 for(const [s,w,h] of M.doors){box(s-w/2-.22,s+w/2+.22,.02,.1,floor,floor+h+.25,C.frame);box(s-w/2,s+w/2,.04,.14,floor,floor+h,C.door);box(s-.03,s+.03,.05,.16,floor,floor+h,C.frame);}
 // for what is on the street: the steps from the second tread in, with piers and columns, as one solid (a car's nose stops there)
 const run=S.floor+(S.n-1)*S.tread-.05;obstacles.push(solid('marmorkirken-front','steps','The Marble Church\'s steps',[F.at(-S.side,run-S.tread),F.at(F.len+S.side,run-S.tread),F.at(F.len+S.side,0),F.at(-S.side,0)],1.2));
 return {columns:K.at.length,piers:2,doors:M.doors.length,floor,foot};}

// -> {group, obstacles, decks, count}
export function createMarbleChurch(groundAt,M=MARBLE_CHURCH){
 const group=new THREE.Group();group.name='The Marble Church: dome skin, drum glass, temple front';const parts=[],obstacles=[];
 const dome=buildDome(M,parts),front=buildFront(groundAt,M,parts,obstacles);
 const mesh=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,side:THREE.DoubleSide}));mesh.name='Marmorkirken: copper dome, gilded rims, columns and pediment';mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
 return {group,obstacles,decks:churchDecks(groundAt,M),count:{...dome,columns:front.columns,piers:front.piers,doors:front.doors,pieces:parts.length},floor:front.floor};}
