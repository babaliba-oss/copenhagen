// Christiansborg's two entrances to Slotspladsen (round 90, 30 Dec 2026; docs/places/christiansborg.md): the palace
// chapel's temple front and the palace's gateway with the balcony over it. Daniel, 28 Dec 2026: "you need to make the
// castle in gammel strand look like a castle". Ship 255 gave both houses their walls and floors; their entrances stood as
// the city's model has them: boxes with windows.
// Seen on two visitors' photo spheres (Jul 2022 before the chapel, Aug 2016 on the square): four tall Ionic columns
// under a low pediment, a dark door, a half-round window and two niches on the wall behind, steps the width of the
// front; a round-arched gateway with red-brown doors between two pairs of columns that carry a balcony with a stone
// balustrade and six urns, a framed window over it, a small door either side.
// Plain shapes at places read off the model's own walls: nothing copied or traced, no arms, no lettering.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const PORTICO={name:'Christiansborg Slotskirke',house:'osm-way-25521086',part:'kk-osm-way-25521086',
 front:[[237.77,303.52],[244.94,314.80]], // the temple front's two front corners in the city's model (a solid block there)
 deep:4.1,                                 // from that face back to the chapel's front wall
 cut:{depth:4.0,top:9.5},                  // the block is cut open under this height (absolute) and as far back as this: arcade-cut.js
 floor:1.0,steps:{n:6,tread:.36,car:1.4},cheek:.6, // the porch floor over the pavement at the front's foot; the steps down from it; the stone block at each end
 columns:{n:4,inset:.78,end:1.0,r:[.56,.48],foot:.5,head:.7}, // their middles this far behind the front face and from the block's ends; radius at the foot and the head
 eaves:12.1,ridge:14.7,over:.15,cornice:[.65,.42],rake:.34, // the casing over the model's lopsided gable (its eaves are at 12.1 and 10.2, its ridge at 13.7): eaves and ridge (absolute), how far it stands off the block, the cornice's height and reach, the sloping cornice's thickness
 door:{w:2.1,h:4.5,frame:.38,hood:[3.5,.3,.4]},lunette:{r:1.2,at:7.1},niche:{w:1.3,h:3.0,at:1.3},joint:.62, // on the wall set back, heights over the porch floor
 wall:{from:[230.78,300.13],to:[245.45,323.45],top:19,band:[11.45,12.1],cornice:.7}, // the chapel's whole front wall in the model: the moulded band's heights (absolute) and the top cornice's height
 lantern:{out:2.9,side:1.6,h:2.7},
 colour:{stone:'#c4b69f',shade:'#ab9d86',step:'#b5b0a4',wall:'#d5d0c3',joint:'#bcb7aa',niche:'#bdb7a8',door:'#20241f',panel:'#39453e',frame:'#a39178',glass:'#27323a',bar:'#d9d4c6',roof:'#8a9990',iron:'#23272a',lamp:'#efe3b2',verdigris:'#6f8f7c'}};

export const GATEWAY={name:'Christiansborg Slot',part:'kk-osm-way-25992657',
 wall:[[293.2,398.72],[303.21,414.19]],   // the middle block's two corners on the palace's front wall in the city's model
 top:6.0,                                  // the block's flat top (absolute): the balcony's floor
 bay:{s:[7.11,11.30],out:1.06},            // metres along the wall and before it: the bay set back between the two piers
 piers:[{s:[4.53,7.07],out:2.22},{s:[11.28,13.82],out:2.26}],
 sides:[{s:[1.34,4.40],out:1.04},{s:[13.89,17.05],out:1.07}], // the bay either side of the piers: a small door, a window over it
 ends:[.2,18.23],edge:.95,                 // the balustrade's two ends on the block's top, and its line before the wall
 arch:{w:3.0,spring:3.7,ring:.36},
 column:{r:[.31,.27],plinth:[.86,1.7],head:.45,beam:.7,gap:.64,off:.46},
 slab:{h:.36,reach:.5},rail:{h:1.05,post:.42,every:.3},urn:{h:.95,r:.3},
 window:{half:1.3,foot:.5,h:4.95,r:.2,rise:.7,reach:.6},
 first:{pitch:3.6,n:5,w:1.7,h:3.35,sill:.95,frame:.16}, // the first floor's windows over the balcony (the game builds none on a wall that begins at the block's top): as its row has them, an arch over an upright part
 small:{w:1.3,h:2.5,frame:.2,window:[1.5,2.3,4.2]}, // the small door; the window over it: width, height of its upright part, its sill over the ground
 colour:{rough:'#877f72',stone:'#a59b8b',pale:'#b5ad9c',joint:'#746d62',dark:'#141210',door:'#6a2f20',doorDark:'#4f2218',grille:'#2b2f31',shaft:'#b89a8a',cap:'#4a463f',urn:'#3b3a37',glass:'#35517f',frame:'#d2cab9',bar:'#e4e1d8'}};

const solid=(id,kind,name,ring,height)=>{const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);return {id,kind,name,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height};};
// The rider's statue on Slotspladsen (landmarks.js stands the scan there, turned by `rot`): its foot with the railing is
// 7.3 by 8.3 m, and nothing made it solid: a walker went through fence and plinth (the 57th helper, ship 257).
export const SLOT_STATUE={name:'The equestrian statue on Christiansborg Slotsplads',at:[332.2,384.2],rot:2.142,half:[3.64,4.16],height:5.5};
export function statueSolid(S=SLOT_STATUE){const c=Math.cos(S.rot),s=Math.sin(S.rot),[hx,hz]=S.half,ring=[[-hx,-hz],[hx,-hz],[hx,hz],[-hx,hz]].map(([x,z])=>[S.at[0]+x*c+z*s,S.at[1]-x*s+z*c]); // as three.js turns a mesh by rotation.y
 return solid('slotsplads-statue','monument',S.name,ring,S.height);}

// The lanterns on Slotspladsen (round 92): the city's lighting register has sixteen lamps inside the square's outline
// (furniture.json, kind mast-lamp, src kk-belysning), twelve of them in a row before the palace's front. The furniture
// layer draws each as its plain graphite mast and lights it at night; that stays. Here each gets what the photograph of
// Aug 2016 shows of the real ones: a tall stone foot, and round the mast's own head a lantern's frame under a green copper
// roof with a small top. The real lanterns are lower than the game's 5.6 m mast.
export const SQUARE_LAMPS={name:'A lantern on Christiansborg Slotsplads',kind:'mast-lamp',src:'kk-belysning',
 at:[[239.04,301.02],[247.66,314.75],[253.79,338.94],[254.18,324],[257,344.51],[264.98,340.95],[276,357.75],[287.01,374.64],[299.12,391.51],[311.98,412.46],[322.98,428.9],[334.18,446.67],[344.45,463.5],[351.32,473.95],[358.2,454.34],[365.18,465.59]], // the register's own points, as furniture.json has them
 foot:{r:[.3,.26],h:1.25,base:[.37,.14],cap:[.32,.08],sunk:.12,band:[.3,.07,.82]},sleeve:{r:[.085,.065],h:1.1,ring:[.1,.05]},frame:{y:5.04,half:.27,h:.7,bar:.032},roof:{r:.47,h:.36,eave:.74},top:[.075,.17],
 colour:{stone:'#a9a59b',iron:'#23272a',copper:'#6f8f7c'}};
function buildSquareLamps(groundAt,L,parts,obstacles){const col=L.colour,F=L.foot,M=L.frame,R=L.roof,at=(g,x,y,z)=>g.translate(x,y,z);
 L.at.forEach(([x,z],i)=>{const g=groundAt(x,z)||0,y0=g-F.sunk,top=g+F.h;
  parts.push(paint(at(new THREE.CylinderGeometry(F.base[0],F.base[0],F.base[1]+F.sunk,8),x,g+(F.base[1]-F.sunk)/2,z),col.stone),paint(at(new THREE.CylinderGeometry(F.r[1],F.r[0],top-y0,8),x,(top+y0)/2,z),col.stone),paint(at(new THREE.CylinderGeometry(F.cap[0],F.cap[0],F.cap[1],8),x,top+F.cap[1]/2,z),col.stone),paint(at(new THREE.CylinderGeometry(F.band[0],F.band[0],F.band[1],8),x,g+F.h*F.band[2],z),col.stone));
  {const S=L.sleeve,s0=top+F.cap[1];parts.push(paint(at(new THREE.CylinderGeometry(S.r[1],S.r[0],S.h,8),x,s0+S.h/2,z),col.iron),paint(at(new THREE.CylinderGeometry(S.ring[0],S.ring[0],S.ring[1],8),x,s0+S.ring[1]/2,z),col.iron),paint(at(new THREE.CylinderGeometry(S.ring[0]*.85,S.ring[0]*.85,S.ring[1],8),x,s0+S.h,z),col.iron));} // an iron sleeve over the mast's foot
  const fy=g+M.y;parts.push(paint(at(new THREE.BoxGeometry(M.half*2+.1,.04,M.half*2+.1),x,fy,z),col.iron));for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]])parts.push(paint(at(new THREE.BoxGeometry(M.bar,M.h,M.bar),x+sx*M.half,fy+M.h/2,z+sz*M.half),col.iron));
  const ry=fy+M.h;parts.push(paint(at(new THREE.BoxGeometry(R.eave,.05,R.eave),x,ry,z),col.copper),paint(at(new THREE.CylinderGeometry(.05,R.r,R.h,4).rotateY(Math.PI/4),x,ry+R.h/2,z),col.copper),paint(at(new THREE.CylinderGeometry(L.top[0]*1.3,L.top[0]*.8,L.top[1],6),x,ry+R.h+L.top[1]/2,z),col.copper),paint(at(new THREE.SphereGeometry(L.top[0],8,6),x,ry+R.h+L.top[1]+L.top[0]*.7,z),col.copper));
  const h=F.r[0];obstacles.push(solid('slotsplads-lantern-foot-'+i,'lamp-foot',L.name,[[x-h,z-h],[x+h,z-h],[x+h,z+h],[x-h,z+h]],F.h));});
 return L.at.length;}

const frameOf=(a,b)=>{const len=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/len,(b[1]-a[1])/len],o=[u[1],-u[0]];
 return {a,len,u,o,at:(s,d)=>[a[0]+u[0]*s+o[0]*d,a[1]+u[1]*s+o[1]*d],S:(x,z)=>(x-a[0])*u[0]+(z-a[1])*u[1],O:(x,z)=>(x-a[0])*o[0]+(z-a[1])*o[1]};};
// The temple front's frame: s along its face from its west corner, d outward from the face (towards the square).
export const porticoFrame=(P=PORTICO)=>frameOf(P.front[0],P.front[1]);
// The gateway's frame: s along the palace's front wall from the block's north corner, d before the wall.
export const gatewayFrame=(G=GATEWAY)=>frameOf(G.wall[0],G.wall[1]);

// The cut for the chapel's model part (main-parts.js): under `top` the block's front and both its sides go, a ceiling and
// the wall set back are put in; the same shape notches the mapped outline, so one can step in between the columns.
export function porticoCut(P=PORTICO){const F=porticoFrame(P),r=v=>+v.toFixed(4);return {part:P.part,house:P.house,cut:{a:P.front[0],b:P.front[1],out:[r(F.o[0]),r(F.o[1])],depth:P.cut.depth,top:P.cut.top,ends:[P.cut.depth,P.cut.depth]}};}
export function openPortico(tiles,pc=porticoCut()){let n=0;for(const t of tiles||[])for(const p of t.parts||[])if(p.id===pc.part){p.arcades=[...(p.arcades||[]),pc.cut];n++;}return n;}
// The four columns' middles. -> [[x, z], ...]
export function porticoColumns(P=PORTICO){const F=porticoFrame(P),K=P.columns,out=[];for(let i=0;i<K.n;i++)out.push(F.at(K.end+(F.len-2*K.end)*i/(K.n-1),-K.inset));return out;}
// The porch as a raised deck (terrain.js): its floor and the steps before it. Walked on foot; a car meets it as a kerb.
export const porchRing=(P=PORTICO)=>{const F=porticoFrame(P),run=P.steps.n*P.steps.tread;return [F.at(0,run),F.at(F.len,run),F.at(F.len,-P.cut.depth),F.at(0,-P.cut.depth)];};
export function porchLevels(groundAt,P=PORTICO){const F=porticoFrame(P),[x,z]=F.at(F.len/2,0),[fx,fz]=F.at(F.len/2,P.steps.n*P.steps.tread),foot=groundAt(fx,fz)||0,level=(groundAt(x,z)||0)+P.floor;return {level,foot,rise:(level-foot)/(P.steps.n+1)};}
// The height of the porch or of the step at a point of its ring.
export function porchHeight(x,z,L,P=PORTICO){const d=porticoFrame(P).O(x,z);if(d<=0)return L.level;return L.level-Math.min(P.steps.n,Math.ceil(d/P.steps.tread-1e-9))*L.rise;}
export function porchDecks(groundAt,P=PORTICO){const L=porchLevels(groundAt,P),cols=porticoColumns(P),r=P.columns.r[0]+.18;
 return [{id:'slotskirken-porch',rings:[porchRing(P)],heightAt:(x,z)=>Math.max(porchHeight(x,z,L,P),(groundAt(x,z)||0)+.02),floor:true,
  bars:(x0,z0,x1,z1)=>cols.some(([cx,cz])=>{const d=Math.hypot(x1-cx,z1-cz);return d<r&&d<Math.hypot(x0-cx,z0-cz);})}];} // one up on the porch is over the street's solids: the columns hold him out here
// The mapped street furniture on the porch, its steps and beside them is left out (two lamp posts stood where the steps
// are, and beside the two lanterns built here). -> how many
export function porchFurniture(items,P=PORTICO){const F=porticoFrame(P),run=P.steps.n*P.steps.tread;let n=0;for(let i=items.length-1;i>=0;i--){const it=items[i];if(!Number.isFinite(it?.x)||!Number.isFinite(it?.z))continue;const s=F.S(it.x,it.z),d=F.O(it.x,it.z);if(s>-P.lantern.side-1.5&&s<F.len+P.lantern.side+1.5&&d>-P.cut.depth&&d<Math.max(run+.6,P.lantern.out+1.2)){items.splice(i,1);n++;}}return n;}

const paint=(g,hex)=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);const c=new THREE.Color(hex),a=new Float32Array(n.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}n.setAttribute('color',new THREE.BufferAttribute(a,3));return n;};
// Shapes in a front's frame: s along it, d before it, y up.
function kit(F,parts){
 const yaw=Math.atan2(-F.u[1],F.u[0]),W=(s,d,y)=>{const [x,z]=F.at(s,d);return [x,y,z];};
 const box=(s0,s1,d0,d1,y0,y1,hex)=>{const [x,z]=F.at((s0+s1)/2,(d0+d1)/2);parts.push(paint(new THREE.BoxGeometry(Math.abs(s1-s0),Math.abs(y1-y0),Math.abs(d1-d0)).rotateY(yaw).translate(x,(y0+y1)/2,z),hex));};
 const round=(s,d,y0,y1,r0,r1,hex,n=14)=>{const [x,z]=F.at(s,d);parts.push(paint(new THREE.CylinderGeometry(r1,r0,y1-y0,n).translate(x,(y0+y1)/2,z),hex));}; // r0 at the foot, r1 at the top
 const lying=(s,d0,d1,y,r,hex,n=12)=>{const [x,z]=F.at(s,(d0+d1)/2);parts.push(paint(new THREE.CylinderGeometry(r,r,Math.abs(d1-d0),n).rotateX(Math.PI/2).rotateY(yaw).translate(x,y,z),hex));}; // a round bar lying across the front (a capital's scroll)
 const face=(pts,hex)=>{const v=[];for(let k=1;k+1<pts.length;k++)for(const p of [pts[0],pts[k],pts[k+1]])v.push(...W(...p));const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(v),3));g.computeVertexNormals();parts.push(paint(g,hex));}; // a flat many-cornered face: [[s, d, y], ...]
 const disc=(s,d,y,r,hex,{from=0,sweep=Math.PI,n=14}={})=>{const [x,z]=F.at(s,d);parts.push(paint(new THREE.CircleGeometry(r,n,from,sweep).rotateY(yaw+Math.PI).translate(x,y,z),hex));}; // upright in the front's plane, looking outward: a half disc by default, its flat side down
 const spoke=(s,d,y,r,turn,w,hex)=>{const [x,z]=F.at(s,d);parts.push(paint(new THREE.BoxGeometry(w,r,w).translate(0,r/2,0).rotateZ(turn).rotateY(yaw+Math.PI).translate(x,y,z),hex));}; // a bar from a middle, turned in the front's plane
 const ball=(s,d,y,r,scale,hex)=>{const [x,z]=F.at(s,d);parts.push(paint(new THREE.SphereGeometry(r,10,7).scale(scale[0],scale[1],scale[2]).rotateY(yaw).translate(x,y,z),hex));};
 return {box,round,lying,face,disc,spoke,ball,yaw};
}

function buildPortico(groundAt,P,parts,obstacles){
 const F=porticoFrame(P),K=kit(F,parts),{box,round,lying,face,disc,spoke}=K,col=P.colour,L=porchLevels(groundAt,P),fl=L.level,T=P.cut.top,D=P.cut.depth,len=F.len,mid=len/2,run=P.steps.n*P.steps.tread;
 const under=Math.min(L.foot,groundAt(...F.at(0,0))||0,groundAt(...F.at(len,0))||0)-.5;
 // the porch floor, the steps, a stone block at each end; a pale ceiling under the cut's own
 box(0,len,-D,0,under,fl,col.step);box(0,len,-D,0,T-.08,T-.02,col.wall);for(let k=1;k<=P.steps.n;k++)box(0,len,(k-1)*P.steps.tread,k*P.steps.tread,under,fl-k*L.rise,col.step);
 for(const [s0,s1,i] of [[-P.cheek,0,0],[len,len+P.cheek,1]]){box(s0,s1,-D,run,under,fl+.02,col.step);obstacles.push(solid('slotskirken-cheek-'+i,'wall','The chapel\'s steps',[F.at(s0,-D),F.at(s1,-D),F.at(s1,run),F.at(s0,run)],P.floor));}
 // Solid for what is on the street: the porch and its upper steps, all but the two lowest treads. A car's nose stops there (its middle
 // alone was tried against the deck, so it drove up to the top step: the 58th helper); a walker steps onto the lowest tread clear of
 // it, and once up on the deck the street's solids are below him.
 obstacles.push(solid('slotskirken-steps','steps','The chapel\'s steps',[F.at(0,P.steps.car),F.at(len,P.steps.car),F.at(len,-D),F.at(0,-D)],P.floor));
 // four columns: a square foot, a round base, the shaft, a capital with a scroll either side under a flat slab
 const C=P.columns,cols=[];for(let i=0;i<C.n;i++)cols.push(C.end+(len-2*C.end)*i/(C.n-1));
 for(const s of cols){const d=-C.inset,y0=fl,y1=T,r=C.r;
  box(s-r[0]*1.3,s+r[0]*1.3,d-r[0]*1.3,d+r[0]*1.3,y0,y0+.2,col.shade);round(s,d,y0+.2,y0+C.foot,r[0]*1.22,r[0]*1.06,col.stone,18);
  round(s,d,y0+C.foot,y1-C.head,r[0],r[1],col.stone,18);round(s,d,y1-C.head,y1-C.head+.26,r[1],r[1]*1.2,col.stone,18);
  for(const e of [-1,1])lying(s+e*r[1]*1.16,d-r[1]*1.2,d+r[1]*1.2,y1-C.head+.34,.24,col.stone);box(s-r[1]*1.42,s+r[1]*1.42,d-r[1]*1.25,d+r[1]*1.25,y1-C.head+.26,y1-.2,col.stone);
  box(s-r[1]*1.5,s+r[1]*1.5,d-r[1]*1.35,d+r[1]*1.35,y1-.2,y1,col.shade);}
 // the entablature round three sides, standing off the block (its own walls end at 12.1 on one side and 10.2 on the other)
 const ov=P.over,[ch,cr]=P.cornice,e0=P.eaves-ch;
 for(const [s0,s1,d0,d1] of [[-ov,len+ov,0,ov],[-ov,0,-P.deep,ov],[len,len+ov,-P.deep,ov]])box(s0,s1,d0,d1,T-.02,e0,col.wall);
 for(const [s0,s1,d0,d1] of [[-ov-.06,len+ov+.06,0,ov+.06],[-ov-.06,0,-P.deep,ov+.06],[len,len+ov+.06,-P.deep,ov+.06]])box(s0,s1,d0,d1,T+.85,T+1.0,col.joint); // the architrave's lip
 for(const [s0,s1,d0,d1] of [[-cr,len+cr,0,cr],[-cr,0,-P.deep,cr],[len,len+cr,-P.deep,cr]])box(s0,s1,d0,d1,e0,P.eaves,col.wall);
 for(let s=.25;s<len;s+=.5)box(s-.11,s+.11,ov,ov+.2,e0-.2,e0,col.joint); // teeth under the cornice
 // the pediment and the roof over the model's gable
 const rk=P.rake,R=P.ridge,E=P.eaves;face([[-ov,ov,E],[len+ov,ov,E],[mid,ov,R]],col.wall);
 for(const sE of [-cr,len+cr]){face([[sE,cr,E+rk],[mid,cr,R+rk],[mid,-P.deep,R+rk],[sE,-P.deep,E+rk]],col.roof);face([[sE,cr,E],[mid,cr,R],[mid,cr,R+rk],[sE,cr,E+rk]],col.wall);face([[sE,ov,E],[mid,ov,R],[mid,cr,R],[sE,cr,E]],col.joint);face([[sE,-P.deep,E],[sE,cr,E],[sE,cr,E+rk],[sE,-P.deep,E+rk]],col.wall);}
 // the wall behind: level joints, the door in its frame under a flat hood, the half-round window, a niche either side
 const b=-D,J=P.joint;for(let y=fl+J;y<T-.25;y+=J)box(.05,len-.05,b,b+.015,y-.018,y+.018,col.joint);
 const dr=P.door,hw=dr.w/2;box(mid-hw-dr.frame,mid+hw+dr.frame,b,b+.14,fl,fl+dr.h+dr.frame,col.frame);box(mid-hw,mid+hw,b,b+.17,fl,fl+dr.h,col.door);box(mid-.025,mid+.025,b,b+.19,fl,fl+dr.h,col.iron);for(const e of [-1,1])for(const [y0,y1] of [[.25,1.3],[1.5,2.9],[3.1,dr.h-.25]])box(mid+e*.14,mid+e*(hw-.12),b,b+.19,fl+y0,fl+y1,col.panel);
 box(mid-dr.hood[0]/2,mid+dr.hood[0]/2,b,b+dr.hood[2],fl+dr.h+dr.frame+.1,fl+dr.h+dr.frame+.1+dr.hood[1],col.frame);for(const e of [-1,1])box(mid+e*(hw+dr.frame-.1)-.12,mid+e*(hw+dr.frame-.1)+.12,b,b+.3,fl+dr.h+dr.frame-.25,fl+dr.h+dr.frame+.1,col.frame);
 const lu=P.lunette,ly=fl+lu.at;disc(mid,b+.02,ly-.1,lu.r+.16,col.frame);box(mid-lu.r-.16,mid+lu.r+.16,b,b+.06,ly-.22,ly-.08,col.frame);disc(mid,b+.04,ly-.08,lu.r,col.glass);for(const a of [-60,-30,0,30,60])spoke(mid,b+.06,ly-.08,lu.r,a*Math.PI/180,.045,col.bar);disc(mid,b+.07,ly-.08,lu.r*.3,col.bar);
 const ni=P.niche,bay=(len-2*C.end)/(C.n-1);for(const e of [-1,1]){const s=mid+e*bay,y0=fl+ni.at,y1=y0+ni.h-ni.w/2;box(s-ni.w/2,s+ni.w/2,b,b+.03,y0,y1,col.niche);disc(s,b+.03,y1,ni.w/2,col.niche);box(s-ni.w/2-.1,s+ni.w/2+.1,b,b+.08,y0-.14,y0,col.frame);}
 // the chapel's front either side of the temple front: the moulded band at the entablature's height, the cornice at the top
 const Wl=P.wall,sA=F.S(...Wl.from),sB=F.S(...Wl.to),w0=-P.deep-.2,w1=-P.deep+.25;box(sA,-ov,w0,w1,Wl.band[0],Wl.band[1],col.wall);box(len+ov,sB,w0,w1,Wl.band[0],Wl.band[1],col.wall);
 box(sA-.3,sB+.3,w0,w1+.2,Wl.top-Wl.cornice,Wl.top-.22,col.wall);box(sA-.42,sB+.42,w0,w1+.36,Wl.top-.22,Wl.top+.02,col.wall);
 // a lantern on a dark stand either side of the steps
 const la=P.lantern;for(const [s,i] of [[-la.side,0],[len+la.side,1]]){const d=la.out,[x,z]=F.at(s,d),y=groundAt(x,z)||0;
  for(const [ds,dd] of [[-1,-1],[1,-1],[1,1],[-1,1]])box(s+ds*.2-.03,s+ds*.2+.03,d+dd*.2-.03,d+dd*.2+.03,y-.05,y+la.h,col.iron);for(const h of [.5,1.5,la.h-.04])box(s-.25,s+.25,d-.25,d+.25,y+h-.03,y+h+.03,col.iron);
  box(s-.19,s+.19,d-.19,d+.19,y+la.h,y+la.h+.55,col.lamp);for(const [ds,dd] of [[-1,-1],[1,-1],[1,1],[-1,1]])box(s+ds*.19-.02,s+ds*.19+.02,d+dd*.19-.02,d+dd*.19+.02,y+la.h,y+la.h+.55,col.iron);
  K.round(s,d,y+la.h+.55,y+la.h+.86,.3,.05,col.verdigris,4);obstacles.push(solid('slotskirken-lantern-'+i,'lamp','A lantern before the palace chapel',[[x-.27,z-.27],[x+.27,z-.27],[x+.27,z+.27],[x-.27,z+.27]],la.h+.9));}
 return {columns:C.n,steps:P.steps.n,level:fl};
}

function buildGateway(groundAt,G,parts,obstacles){
 const F=gatewayFrame(G),K=kit(F,parts),{box,round,face,disc,spoke,ball}=K,col=G.colour,top=G.top,mid=(G.bay.s[0]+G.bay.s[1])/2,g=groundAt(...F.at(mid,G.bay.out+.5))||0;
 const joints=(s0,s1,d,y1)=>{for(let y=g+.55;y<y1-.2;y+=.55)box(s0+.02,s1-.02,d,d+.012,y-.02,y+.02,col.joint);};
 // the middle bay: a facing of the ground floor's stone, the round arch, its doors and the grille in its head
 {const [s0,s1]=G.bay.s,d=G.bay.out,A=G.arch,hw=A.w/2,ys=g+A.spring;box(s0,s1,d,d+.06,g-.3,top,col.rough);joints(s0,s1,d+.06,top);
  box(mid-hw,mid+hw,d+.06,d+.08,g-.05,ys,col.dark);disc(mid,d+.08,ys,hw,col.dark,{n:20});
  for(const e of [-1,1]){box(mid+e*.02,mid+e*(hw-.02),d+.08,d+.14,g+.04,ys,col.door);for(const [y0,y1] of [[.3,1.5],[1.75,A.spring-.3]])box(mid+e*.2,mid+e*(hw-.2),d+.14,d+.16,g+y0,g+y1,col.doorDark);box(mid+e*(hw+A.ring),mid+e*hw,d+.06,d+.2,g-.05,ys,col.pale);}
  disc(mid,d+.1,ys,hw-.06,col.grille,{n:20});for(const a of [-67.5,-45,-22.5,0,22.5,45,67.5])spoke(mid,d+.12,ys,hw-.08,a*Math.PI/180,.04,col.doorDark);box(mid-hw,mid+hw,d+.1,d+.17,ys-.06,ys+.06,col.doorDark);
  const n=13;for(let i=0;i<n;i++){const a=(i+.5)/n*Math.PI,r=hw+A.ring/2,s=mid-Math.cos(a)*r /* the box is turned in a plane seen from outside: its s runs the other way */,y=ys+Math.sin(a)*r,[x,z]=F.at(s,d+.13);parts.push(paint(new THREE.BoxGeometry(A.ring,(Math.PI*r/n)*1.04,.14).rotateZ(a).rotateY(K.yaw+Math.PI).translate(x,y,z),i===(n-1)/2?col.stone:col.pale));} // the arch's stones, the keystone darker
 }
 // before each pier a pair of columns on tall plinths under a beam, and the pier faced plain (the game put a window on it)
 const C=G.column,slabTop=top+.02,slab0=top-G.slab.h,beam0=slab0-C.beam,cap0=beam0-C.head,colD=p=>p.out+C.off,front=Math.max(...G.piers.map(colD))+C.r[0]+G.slab.reach;
 G.piers.forEach((p,i)=>{const [s0,s1]=p.s,pc=(s0+s1)/2,d=colD(p);box(s0,s1,p.out,p.out+.05,g-.3,top,col.rough);joints(s0,s1,p.out+.05,cap0);
  for(const e of [-1,1]){const s=pc+e*C.gap,h=C.plinth[0]/2;box(s-h,s+h,d-h,d+h,g-.3,g+C.plinth[1],col.stone);box(s-h-.05,s+h+.05,d-h-.05,d+h+.05,g+C.plinth[1]-.14,g+C.plinth[1],col.pale);
   round(s,d,g+C.plinth[1],cap0,C.r[0],C.r[1],col.shaft,16);round(s,d,cap0,cap0+C.head*.6,C.r[1]*1.05,C.r[1]*1.4,col.cap,16);box(s-.42,s+.42,d-.42,d+.42,cap0+C.head*.6,beam0,col.cap);
   const [x,z]=F.at(s,d);obstacles.push(solid(`christiansborg-gate-column-${i}-${e<0?0:1}`,'column','A column at the palace gateway',[[x-h,z-h],[x+h,z-h],[x+h,z+h],[x-h,z+h]],top-g));}
  box(pc-C.gap-.5,pc+C.gap+.5,p.out,d+.5,beam0,slab0,col.stone);});
 // the balcony: a slab from pier to pier, the balustrade round it and along the block's top to both ends, six urns
 const sL=G.piers[0].s[0]-.15,sR=G.piers[1].s[1]+.15;box(sL,sR,G.edge-.1,front,slab0,slabTop,col.stone);box(sL-.08,sR+.08,G.edge-.1,front+.08,slab0+.1,slab0+.22,col.pale);
 const R=G.rail,y0=slabTop,line=[[G.ends[0],.05],[G.ends[0],G.edge],[sL+.2,G.edge],[sL+.2,front-.2],[sR-.2,front-.2],[sR-.2,G.edge],[G.ends[1],G.edge],[G.ends[1],.05]],hp=R.post/2;
 const post=(s,d,urn)=>{box(s-hp,s+hp,d-hp,d+hp,y0,y0+R.h+.08,col.stone);box(s-hp-.04,s+hp+.04,d-hp-.04,d+hp+.04,y0+R.h+.08,y0+R.h+.16,col.pale);
  if(urn){const U=G.urn,b=y0+R.h+.16;round(s,d,b,b+.16,U.r*.5,U.r*.34,col.urn,10);ball(s,d,b+.16+U.h*.36,U.r,[1,1.15,1],col.urn);round(s,d,b+.16+U.h*.66,b+.16+U.h*.86,U.r*.5,U.r*.62,col.urn,10);ball(s,d,b+.16+U.h*.93,U.r*.3,[1,1,1],col.urn);}};
 for(let i=0;i+1<line.length;i++){const [a,b2]=[line[i],line[i+1]],L=Math.hypot(b2[0]-a[0],b2[1]-a[1]),lo=[Math.min(a[0],b2[0]),Math.min(a[1],b2[1])],hi=[Math.max(a[0],b2[0]),Math.max(a[1],b2[1])];
  box(lo[0]-.09,hi[0]+.09,lo[1]-.09,hi[1]+.09,y0,y0+.14,col.stone);box(lo[0]-.11,hi[0]+.11,lo[1]-.11,hi[1]+.11,y0+R.h-.14,y0+R.h,col.pale);
  const n=Math.max(1,Math.round(L/R.every));for(let k=0;k<n;k++){const t=(k+.5)/n,s=a[0]+(b2[0]-a[0])*t,d=a[1]+(b2[1]-a[1])*t;round(s,d,y0+.14,y0+R.h-.14,.075,.055,col.pale,6);}}
 const urnAt=new Set();for(const p of G.piers){const pc=(p.s[0]+p.s[1])/2;for(const e of [-1,1]){post(pc+e*C.gap,front-.2,true);urnAt.add(pc+e*C.gap);}}
 post(sL+.2,front-.2,false);post(sR-.2,front-.2,false);post(sL+.2,G.edge,false);post(sR-.2,G.edge,false);post(G.ends[0],G.edge,true);post(G.ends[1],G.edge,true);
 // over the balcony: the middle window between two dark columns under a curved hood with a plain boss
 {const Wn=G.window,y=slabTop,yc=y+Wn.foot+Wn.h;for(const e of [-1,1]){const s=mid+e*Wn.half;box(s-.3,s+.3,.02,Wn.reach,y,y+Wn.foot,col.stone);round(s,.32,y+Wn.foot,yc-.25,Wn.r,Wn.r*.9,col.cap,12);box(s-.3,s+.3,.02,Wn.reach,yc-.25,yc,col.pale);}
  box(mid-Wn.half-.45,mid+Wn.half+.45,.02,Wn.reach+.08,yc,yc+.3,col.pale);
  const span=Wn.half+.45,rad=(span*span+Wn.rise*Wn.rise)/(2*Wn.rise),half=Math.asin(span/rad),n=9;for(let i=0;i<n;i++){const a=-half+(i+.5)/n*2*half,s=mid+Math.sin(a)*rad,yy=yc+.3+Wn.rise-rad+Math.cos(a)*rad,[x,z]=F.at(s,(Wn.reach+.1)/2);parts.push(paint(new THREE.BoxGeometry(2*half*rad/n*1.06,.3,Wn.reach+.06).rotateZ(a).rotateY(K.yaw+Math.PI).translate(x,yy+.15,z),col.pale));}
  ball(mid,Wn.reach*.5,yc+.3+Wn.rise+.3,.42,[1,1.2,.45],col.stone);
  const W1=G.first;for(let i=0;i<W1.n;i++){const s=mid+(i-(W1.n-1)/2)*W1.pitch,y0=y+W1.sill,y1=y0+W1.h,hw=W1.w/2,f=W1.frame;box(s-hw-f,s+hw+f,.01,.09,y0-f,y1,col.frame);disc(s,.09,y1,hw+f,col.frame,{n:16});box(s-hw-f-.08,s+hw+f+.08,.01,.16,y0-f-.1,y0-f,col.frame);
   box(s-hw,s+hw,.09,.11,y0,y1,col.glass);disc(s,.11,y1,hw,col.glass,{n:16});box(s-.035,s+.035,.11,.13,y0,y1+hw,col.bar);for(const yy of [y0+W1.h*.33,y0+W1.h*.66,y1])box(s-hw,s+hw,.11,.13,yy-.03,yy+.03,col.bar);}}
 // the bay either side: faced plain, a small arched door of the same wood, a round-headed window over it
 G.sides.forEach(b=>{const [s0,s1]=b.s,d=b.out+.02,c=(s0+s1)/2,S=G.small,hw=S.w/2;box(s0,s1,d,d+.05,g-.3,top,col.rough);joints(s0,s1,d+.05,top);
  box(c-hw-S.frame,c+hw+S.frame,d+.05,d+.11,g-.05,g+S.h,col.pale);disc(c,d+.11,g+S.h,hw+S.frame,col.pale);box(c-hw,c+hw,d+.11,d+.15,g+.03,g+S.h,col.door);disc(c,d+.15,g+S.h,hw,col.door);box(c-.02,c+.02,d+.15,d+.17,g+.03,g+S.h+hw,col.doorDark);
  const [ww,wh,sill]=S.window,wy=g+sill;box(c-ww/2-.14,c+ww/2+.14,d+.05,d+.1,wy-.14,wy+wh,col.pale);disc(c,d+.1,wy+wh,ww/2+.14,col.pale);box(c-ww/2,c+ww/2,d+.1,d+.13,wy,wy+wh,col.glass);disc(c,d+.13,wy+wh,ww/2,col.glass);
  box(c-.03,c+.03,d+.13,d+.15,wy,wy+wh+ww/2,col.bar);for(const yy of [wy+wh*.33,wy+wh*.66,wy+wh])box(c-ww/2,c+ww/2,d+.13,d+.15,yy-.025,yy+.025,col.bar);});
 return {columns:G.piers.length*2,urns:urnAt.size+2,ground:g};
}

// groundAt(x,z) -> {group, obstacles, decks, count}
export function createPalaceFronts(groundAt,P=PORTICO,G=GATEWAY){
 const group=new THREE.Group();group.name='Christiansborg: the chapel\'s temple front and the palace gateway';const parts=[],obstacles=[];
 const porch=buildPortico(groundAt,P,parts,obstacles),gate=buildGateway(groundAt,G,parts,obstacles);obstacles.push(statueSolid());
 const mesh=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,side:THREE.DoubleSide}));mesh.name='Christiansborg: columns, pediment, steps, gateway and balcony';mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
 return {group,obstacles,decks:porchDecks(groundAt,P),count:{columns:porch.columns,steps:porch.steps,gateColumns:gate.columns,urns:gate.urns,pieces:parts.length},level:porch.level};}
// The square's lanterns as a mesh of their own (the entrances' mesh stays what it was): -> {group, obstacles, count}
export function createSquareLanterns(groundAt,L=SQUARE_LAMPS){
 const group=new THREE.Group();group.name='Christiansborg Slotsplads: the lanterns';const parts=[],obstacles=[],lanterns=buildSquareLamps(groundAt,L,parts,obstacles);
 const mesh=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}));mesh.name='Slotspladsen: stone feet and lantern heads';mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
 return {group,obstacles,count:{lanterns,pieces:parts.length}};}
