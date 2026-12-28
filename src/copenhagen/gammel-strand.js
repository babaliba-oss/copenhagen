import * as THREE from 'three';
import {castFigure,patina} from '../statue-cast.js';
import {scanMaterial,uvMetres} from '../scan-materials.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Gammel Strand's quay by Højbro (docs/places/gammel-strand.md). Daniel, 28 Dec 2026: "that building does not exist there in
// gammel strand, there's a metro entry"; "And on that street at the end there's a statue"; "also in gammel strand you can go
// down on some stairs closer to the water". Looked at in a visitor's photo sphere beside the lift (Aug 2024), street views of
// Aug 2024 and Apr 2026 and GeoDanmark's orthophoto of spring 2026; nothing is copied from them.
//
// The map has two outlines on the quay and the game drew them as houses 10 m tall. They are the metro's stair (an open well
// behind glass) and its lift (a glass box). Both go into the stations' file as it is read (quayMetro: station.js draws a way
// down and a lift as what they are), and the two outlines are no houses. Here: the fishwife on her plinth where the city's
// register has her, a bench at the stair's closed end, and the quay's stepped edge, built out from the game's own water line
// (the real steps lie 2 to 4 m inside it at the statue) as a deck one walks down from the quay and back up; its rim holds.
export const STRAND={
 gone:['osm-way-729998643','osm-way-729998647'],
 // the stair's well: its middle, the way its steps go down (from the end by the bridge toward the lift), half its length and width
 stair:{at:[221.2,251.55],down:[-.958,.287],half:[5.5,2.05],steps:13 /* two metres down and the way on to the left and right: deeper, the well's foot lay under the canal's level and showed the plane of water kept under the harbour */,signs:'M',sign:'METRO',cross:3.6 /* the hall at its foot reaches this far to either side (station.js: 6 m elsewhere): at 6 m its dark end stood out of the quay's wall onto the lower quay as a black box */},
 lift:{id:'gammel-strand-lift',at:[212.3,258.2],along:[.958,-.287],half:[1.6,1.5],h:3.3},
 bench:{out:6.5 /* from the stair's middle, past its closed end */,w:1.8,d:.5,h:.45,back:.85},
 // Fiskerkone: the register's point; she looks at the street
 fishwife:{at:[206.1,258.2],yaw:Math.PI+.26,plinth:[1.05,1.2],colour:'#9a968c'},
 // The lower quay (Daniel, 28 Dec 2026, of the first try, a block of steps 27 m long: "it's not like this, check maps. It goes on the
 // whole length"): a walk some three metres wide close over the water all along the street, under a wall of granite blocks with a
 // broad coping to sit on; a flight of steps down to it at each end, along the wall. line: the game's water line from west to east
 // (read off the page, 28 Dec 2026); level: the walk's height (the water lies at -6); wall: its width, its height over the street,
 // how far its face stands out over the water line; stair: the landing at street level, a step's going and rise, how far the landing
 // reaches onto the quay (where one steps on).
 quay:{line:[[134,298.1],[146,290.25],[158,283.3],[174,275.57],[190,269.13],[204,264.47],[220,260.08],[234,256.51]],width:3.2,level:-5.12,foot:-6.9,
  wall:{w:.55,h:.45,face:.4 /* (0.16 at first: at two bends the coping still stood out of the blocks, the helper on ship 222; 0.34 then: a pale hairline 0.6 m long was left at the bend by (176.3,276.3), the helper on ship 223) */ /* its face stands this far out over the water line: the quay's own coping (quay.js) overhangs the line and showed as a flat pale band across the blocks */},clear:.3 /* the walked outline keeps this far from the wall's face, the rim and the rails: a walker stood half in the wall and with the rail through him */,stair:{landing:2.4,going:.32,rise:.17,onto:1.3,sill:.16 /* the landing a low step over the street: the quay's own edge stone stood up through it */},enter:.35,edge:.5,rail:.95,
  benches:[.16,.3,.44,.58,.72,.86],buoys:[.24,.65],bollards:8,colour:{setts:'#7e7c77',edge:'#b4b0a6',tread:'#aaa69c',riser:'#8d897f',wall:'#b3afa5',cope:'#c4c0b5',side:'#96928a',iron:'#2b2e30',slat:'#3f6a4c',buoy:'#d8452b'}},
};
// Along the water line: P(s, o) the point s metres along it from its west end and o metres out over the water (the offsets of
// its corners mitred); S(x, z) -> [s, o] for a point, s running on past the ends.
let framed=null;
export function quayFrame(Q=STRAND.quay){if(framed?.Q===Q)return framed;const V=Q.line,segs=[];let L=0;
 for(let i=0;i<V.length-1;i++){const dx=V[i+1][0]-V[i][0],dz=V[i+1][1]-V[i][1],l=Math.hypot(dx,dz),u=[dx/l,dz/l];segs.push({a:V[i],u,n:[-u[1],u[0]] /* right of the way: toward the water */,l,s0:L});L+=l;}
 const mit=V.map((_,i)=>{const a=segs[Math.max(0,i-1)].n,b=segs[Math.min(segs.length-1,i)].n,k=1/(1+a[0]*b[0]+a[1]*b[1]);return [(a[0]+b[0])*k,(a[1]+b[1])*k];});
 const P=(s,o)=>{let i=segs.findIndex(g=>s<=g.s0+g.l);if(i<0)i=segs.length-1;const g=segs[i],d=s-g.s0,t=Math.max(0,Math.min(1,d/g.l)),ma=mit[i],mb=mit[i+1];return [g.a[0]+g.u[0]*d+(ma[0]+(mb[0]-ma[0])*t)*o,g.a[1]+g.u[1]*d+(ma[1]+(mb[1]-ma[1])*t)*o];};
 const S=(x,z)=>{let best=null;for(const g of segs){const dx=x-g.a[0],dz=z-g.a[1],raw=dx*g.u[0]+dz*g.u[1],t=Math.max(0,Math.min(g.l,raw)),ox=dx-g.u[0]*t,oz=dz-g.u[1]*t,d=ox*ox+oz*oz;if(!best||d<best.d)best={d,g,raw,s:g.s0+t,o:dx*g.n[0]+dz*g.n[1]};}
  const g=best.g;return [g===segs[0]&&best.raw<0?best.raw:g===segs[segs.length-1]&&best.raw>g.l?g.s0+best.raw:best.s,best.o];};
 return framed={Q,P,S,L,corners:segs.slice(1).map(g=>g.s0)};}
// The walk's height along the quay: street level on the landing at each end, down a step at a time, then level.
export function quayLevels(groundAt,Q=STRAND.quay){const {P,L}=quayFrame(Q),K=Q.stair;
 const ends=[0,1].map(e=>{const q=P(e?L-K.landing/2:K.landing/2,-K.onto-.3),top=(groundAt(q[0],q[1])||0)+(K.sill??.02),n=Math.max(1,Math.ceil((top-Q.level)/K.rise));return {top,n,rise:(top-Q.level)/n,run:n*K.going};});
 const at=s=>{for(const e of [0,1]){const d=e?L-s:s,E=ends[e];if(d<=K.landing)return E.top;if(d<K.landing+E.run)return E.top-Math.min(E.n,Math.floor((d-K.landing)/K.going+1e-6)+1)*E.rise;}return Q.level;};
 return {ends,at};}
// What lies in the lower quay's way: the walk, its wall and its landings (moored boats, the registers' furniture)
export function onQuaySteps(x,z,margin=0,Q=STRAND.quay){const {S,L}=quayFrame(Q),[s,o]=S(x,z);return s>=-margin&&s<=L+margin&&o>=-Q.wall.w-.1-margin&&o<=Q.width+margin;}
// its outline: the walk over the water, and the two landings' reach onto the quay
export function quayRing(Q=STRAND.quay){const {P,L,corners}=quayFrame(Q),K=Q.stair,m=Q.clear||0,f=Q.wall.face+m,w=Q.width-m,mid=corners.filter(s=>s>K.landing+.01&&s<L-K.landing-.01);
 return [P(m,-K.onto),P(K.landing,-K.onto),P(K.landing,f),...mid.map(s=>P(s,f)),P(L-K.landing,f),P(L-K.landing,-K.onto),P(L-m,-K.onto),P(L-m,w),...corners.slice().reverse().map(s=>P(s,w)),P(m,w)];}
// The deck one walks: on at a landing from the quay (from the quay the water is no ground to step onto, player-travel.js: the
// landings begin on the quay), down the steps, along the walk; its rim over the water and the wall hold a walker all along.
// What stands on the walk holds a walker. On a deck the street's solids are not looked at (terrain.js deckBlocks: they are
// below one who is up on a deck), so the benches and the rim's mooring posts are holes in the walked outline, a body's half
// width wider than they are: stepping into one is stepping off the deck where it has no end. (The helper on ship 224: the
// walker stood in a bench at (176.5,275.3), his feet in a post at (177.3,277.4).)
const alongWalk=(lv,L,K)=>t=>K.landing+lv.ends[0].run+1.5+(L-2*K.landing-lv.ends[0].run-lv.ends[1].run-3)*t; // a share of the level walk -> metres along the quay
export const STANDS={body:.3,bench:{half:.85,back:.6,front:.24},post:.18};
export function quayStands(groundAt,Q=STRAND.quay,T=STANDS){const {P,L}=quayFrame(Q),at=alongWalk(quayLevels(groundAt,Q),L,Q.stair),r=T.body,box=(s,h,o0,o1)=>[P(s-h,o0),P(s+h,o0),P(s+h,o1),P(s-h,o1)];
 return [...Q.benches.map(t=>box(at(t),T.bench.half+r,Q.wall.face+.5-T.bench.back,Q.wall.face+.5+T.bench.front+r)),...Array.from({length:Q.bollards},(_,i)=>box(at((i+.5)/Q.bollards),T.post+r,Q.width-.3-T.post-r,Q.width+.3))];}
export function strandDecks(groundAt,Q=STRAND.quay){const {S,L}=quayFrame(Q),lv=quayLevels(groundAt,Q),K=Q.stair;
 return [{id:'gammel-strand-quay',rings:[quayRing(Q),...quayStands(groundAt,Q)],heightAt:(x,z)=>lv.at(Math.max(0,Math.min(L,S(x,z)[0]))),ends:(x,z)=>{const [s,o]=S(x,z);return o<Q.enter&&(s<K.landing||s>L-K.landing);},floor:true}];}
// The stations' file as it is read (main-parts.js): the stair as a way down in the open street, the lift as a glass box, the
// map's two outlines not drawn. Done once, however often it is called.
export function quayMetro(st,G=STRAND){if(!st)return st;const S=G.stair,L=G.lift,l=Math.hypot(...L.along),ax=L.along[0]/l,az=L.along[1]/l;
 st.wells??=[];st.pavilions??=[];st.gone??=[];
 if(!st.wells.some(w=>w.place==='gammel-strand'))st.wells.push({at:S.at,yaw:+Math.atan2(S.down[1],S.down[0]).toFixed(4),half:S.half,rail:'glass',sign:S.sign,open:true,steps:S.steps,signs:S.signs,cross:S.cross,place:'gammel-strand'});
 if(!st.pavilions.some(p=>p.id===L.id))st.pavilions.push({id:L.id,ring:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[+(L.at[0]+ax*a*L.half[0]-az*b*L.half[1]).toFixed(2),+(L.at[1]+az*a*L.half[0]+ax*b*L.half[1]).toFixed(2)]),h:L.h,lift:true});
 for(const id of G.gone)if(!st.gone.includes(id))st.gone.push(id);return st;}

const limb=(a,b,r,hex)=>{const va=new THREE.Vector3(...a),d=new THREE.Vector3(...b).sub(va),l=d.length()||1e-3,g=new THREE.CylinderGeometry(r,r,l,6);g.translate(0,l/2,0);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));g.translate(a[0],a[1],a[2]);return paint(g,hex);};
const paint=(g,hex)=>{const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);const c=new THREE.Color(hex),a=new Float32Array(n.attributes.position.count*3);for(let i=0;i<a.length;i+=3)a.set([c.r,c.g,c.b],i);n.setAttribute('color',new THREE.BufferAttribute(a,3));return n;};
// The fishwife about her own foot: a stout woman in a long skirt and apron, a shawl over her shoulders, a scarf round her head,
// her hands before her. One stone colour, plain shapes.
export function fishwife(hex=STRAND.fishwife.colour){const dark='#8a867c',p=[];
 p.push(paint(new THREE.CylinderGeometry(.3,.46,1.02,10).translate(0,.51,0),hex),paint(new THREE.CylinderGeometry(.47,.47,.06,10).translate(0,.03,0),dark)); // the skirt to her feet
 p.push(paint(new THREE.BoxGeometry(.42,.74,.05).translate(0,.62,.34),dark)); // the apron
 p.push(paint(new THREE.CapsuleGeometry(.27,.36,4,10).translate(0,1.28,0),hex)); // her body
 p.push(paint(new THREE.CylinderGeometry(.2,.4,.42,10).translate(0,1.42,0),dark)); // the shawl
 p.push(paint(new THREE.SphereGeometry(.15,10,8).translate(0,1.76,.02),hex),paint(new THREE.SphereGeometry(.185,10,8,0,6.2832,0,1.9).translate(0,1.77,-.03),dark)); // head and scarf
 for(const e of [-1,1])p.push(paint(new THREE.CapsuleGeometry(.075,.34,3,6).rotateZ(e*.5).rotateX(-.9).translate(e*.2,1.14,.2),hex)); // her forearms, hands meeting before her
 p.push(paint(new THREE.SphereGeometry(.1,8,6).scale(1.5,.8,1).translate(0,1.02,.34),hex));
 p.push(paint(new THREE.SphereGeometry(.1,8,6).scale(.55,2.4,.5).rotateZ(.25).translate(.03,.84,.4),dark),paint(new THREE.ConeGeometry(.08,.14,4).scale(1,1,.3).rotateZ(Math.PI+.25).translate(.1,.58,.4),dark)); // a fish hanging from her hands
 return mergeGeometries(p);}
// The fishwife cast from the game's own models (statue-cast.js): a woman of the crowd, stout, her hands brought together before
// her with a fish hanging from them; over her the clothes the statue wears, shaped here: a long skirt in folds to her feet, an
// apron, a shawl round her shoulders that comes to a point down her back, a scarf round her head knotted under the chin. In
// the granite's grey. Life size about her feet, looking along +Z. -> geometry with colours, or null
export const FISHWIFE={stout:[1.2,1.26],size:1.06,hands:[.045,1.0,.17],skirt:{waist:[1.08,.215],hip:[.86,.3],hem:[.02,.47],folds:13,deep:.06},apron:{half:.62,top:1.07,foot:.3,proud:.022},shawl:{neck:[1.5,.115],hem:[1.14,.29],tail:.3,open:.42},scarf:{r:.178,up:.165,back:-.012,open:.8,down:2.25,cap:1.02},fish:[.3,.055],stone:{base:'#9d998f',light:'#b9b5aa',dark:'#716e66',grain:.1}};
// a surface of revolution about the y axis: at(v, phi) -> [radius, y] for v in 0..1 and phi from `from` to `to` (0: +Z, the front); rounded
function turned(at,{rings=8,segs=40,from=0,to=Math.PI*2,sx=1,sz=1}={}){const P=[],I=[];
 for(let j=0;j<=rings;j++)for(let i=0;i<=segs;i++){const phi=from+(to-from)*i/segs,[r,y]=at(j/rings,phi);P.push(Math.sin(phi)*r*sx,y,Math.cos(phi)*r*sz);}
 for(let j=0;j<rings;j++)for(let i=0;i<segs;i++){const a=j*(segs+1)+i,b=a+1,c=a+segs+2,d=a+segs+1;I.push(a,c,b,a,d,c);} // wound to look outward (the other way the skirt was seen from inside only: a cape round bare legs, in the first picture)
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);
 if(Math.abs(to-from-Math.PI*2)<1e-6){const w=mergeVerticesByRing(g,rings,segs);w.computeVertexNormals();const n=w.toNonIndexed();w.dispose();g.dispose();return n;}
 g.computeVertexNormals();const n=g.toNonIndexed();g.dispose();return n;}
// the seam of a full turn closed (the last column is the first), so the normals run round it
function mergeVerticesByRing(g,rings,segs){const ix=Array.from(g.index.array).map(k=>k%(segs+1)===segs?k-segs:k),w=new THREE.BufferGeometry();w.setAttribute('position',g.attributes.position.clone());w.setIndex(ix);return w;}
export function castFishwife(model,W=FISHWIFE){
 const fig=castFigure(model,{spec:stand=>({...stand,lean:0,grip:false,hands:[W.hands,W.hands]})});if(!fig)return null;
 const [kx,kz]=W.stout,body=fig.geometry.index?fig.geometry.toNonIndexed():fig.geometry;body.scale(kx,1,kz);
 const M=fig.marks,a=M.wristL,b=M.wristR,sm=(p,q,x)=>{const t=Math.max(0,Math.min(1,(x-p)/(q-p)));return t*t*(3-2*t);},bare=g=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(k!=='position'&&k!=='normal')n.deleteAttribute(k);return n;};
 const S=W.skirt,parts=[body];
 // the skirt: from the waist over the hips to the hem, folds that deepen downward
 parts.push(turned((v,phi)=>{const y=S.waist[0]+(S.hem[0]-S.waist[0])*v,r=v<.22?S.waist[1]+(S.hip[1]-S.waist[1])*sm(0,.22,v):S.hip[1]+(S.hem[1]-S.hip[1])*Math.pow((v-.22)/.78,.85);return [r*(1+Math.sin(phi*S.folds)*S.deep*sm(.1,.8,v)),y];},{rings:10,segs:52,sx:1,sz:1.05}));
 parts.push(bare(new THREE.CircleGeometry(S.hem[1]*1.02,26).rotateX(Math.PI/2).translate(0,S.hem[0]+.002,0))); // closed under the hem
 // the apron: a plain panel before the skirt, a band at the waist
 {const A=W.apron;parts.push(turned((v,phi)=>{const y=A.top+(A.foot-A.top)*v,t=(S.waist[0]-y)/(S.waist[0]-S.hem[0]),r=t<.22?S.waist[1]+(S.hip[1]-S.waist[1])*sm(0,.22,t):S.hip[1]+(S.hem[1]-S.hip[1])*Math.pow((t-.22)/.78,.85);return [r*(1+S.deep*.6*sm(.1,.8,t))+A.proud,y];},{rings:6,segs:10,from:-A.half,to:A.half,sz:1.05}));
  parts.push(turned((v,phi)=>[S.waist[1]+.03,A.top+.04-v*.08],{rings:1,segs:30,sz:1.05}));}
 // the shawl: round the shoulders, open before the breast, drawn to a point down the back
 {const H=W.shawl,back=phi=>Math.pow(Math.max(0,-Math.cos(phi)),2);parts.push(turned((v,phi)=>[H.neck[1]+(H.hem[1]-H.neck[1])*Math.pow(v,.5)+.014*Math.sin(phi*7)*v,H.neck[0]+(H.hem[0]-H.neck[0])*v-H.tail*back(phi)*v*v],{rings:6,segs:30,from:H.open,to:Math.PI*2-H.open,sx:1.2,sz:1}));
  for(const e of [-1,1])parts.push(bare(new THREE.CylinderGeometry(.03,.045,.34,6).rotateZ(e*.5).translate(e*.07,H.hem[0]+.05,H.hem[1]*.62))); // its two ends crossed before her
 }
 // the scarf: over the hair, the face left open, a knot under the chin
 {const C=W.scarf,cy=M.head.y+C.up;parts.push(bare(new THREE.SphereGeometry(C.r,16,10,Math.PI/2+C.open,Math.PI*2-2*C.open,0,C.down).scale(kx*.95,1.02,kz*.98).translate(M.head.x,cy,M.head.z*kz+C.back)),bare(new THREE.SphereGeometry(C.r*1.01,16,6,0,Math.PI*2,0,C.cap).scale(kx*.95,1.02,kz*.98).translate(M.head.x,cy,M.head.z*kz+C.back)) /* and over the brow: her fringe showed */,bare(new THREE.SphereGeometry(.035,6,5).translate(0,M.head.y+.01,.085*kz)));
  parts.push(bare(new THREE.ConeGeometry(.1,.2,6).scale(1,1,.5).translate(0,cy-.12,-C.r*kz*.98))); // its point down the neck
 }
 // the fish: held by the gills, the tail down
 {const x=(a.x+b.x)/2*kx,y=Math.min(a.y,b.y)-.04,z=Math.max(a.z,b.z)*kz+.06,[len,r]=W.fish;
  parts.push(bare(new THREE.SphereGeometry(r,10,8).scale(.5,len/2/r,1).translate(x,y-len/2,z)),bare(new THREE.ConeGeometry(r*1.4,.1,4).scale(.25,1,1).rotateX(Math.PI).translate(x,y-len-.03,z)));}
 for(const g of parts)if(!g.attributes.normal)g.computeVertexNormals();
 const cast=mergeGeometries(parts);parts.forEach(g=>g.dispose());cast.scale(W.size,W.size,W.size);
 return patina(cast,W.stone);
}
// The mapped furniture (main-furniture.js): nothing of the registers' stands in the stair's well, in the lift, in the quay's wall or on the lower quay.
export function strandFurniture(items,G=STRAND){const S=G.stair,L=G.lift,l=Math.hypot(...S.down),ux=S.down[0]/l,uz=S.down[1]/l;let n=0;
 for(let i=items.length-1;i>=0;i--){const it=items[i];if(!Number.isFinite(it?.x)||!Number.isFinite(it?.z))continue;const dx=it.x-S.at[0],dz=it.z-S.at[1],a=dx*ux+dz*uz,b=dz*ux-dx*uz;
  if(Math.abs(a)<S.half[0]+.35&&Math.abs(b)<S.half[1]+.35||Math.hypot(it.x-L.at[0],it.z-L.at[1])<Math.hypot(...L.half)+.2||onQuaySteps(it.x,it.z,.2,G.quay)){items.splice(i,1);n++;}}return n;}

// groundAt(x,z). -> {group, obstacles, decks, count}
export function createGammelStrand(groundAt,G=STRAND){
 const group=new THREE.Group();group.name='Gammel Strand';const g=(x,z)=>groundAt(x,z)||0,parts=[],obstacles=[],count={statues:0,benches:0,steps:0};
 const stone=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide}),blocks=[];let cast=()=>false;
 const solid=(id,name,kind,ring,height)=>{const xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1]);obstacles.push({id,kind,name,rings:[ring],bbox:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],height});};
 // the fishwife
 {const F=G.fishwife,[x,z]=F.at,y=g(x,z),[w,h]=F.plinth,m=new THREE.Matrix4().makeRotationY(F.yaw).setPosition(x,y,z);
  blocks.push(paint(new THREE.BoxGeometry(w,h,w).translate(0,h/2-.05,0),'#a29e94').applyMatrix4(m),paint(new THREE.BoxGeometry(w+.16,.14,w+.16).translate(0,.02,0),'#8f8b82').applyMatrix4(m));
  // the woman herself: plain shapes until the models are in, then cast from one of them (cast(models), main.js)
  const fig=new THREE.Mesh(fishwife(F.colour).translate(0,h-.05,0).applyMatrix4(m),stone);fig.name='Gammel Strand: fishwife';fig.castShadow=fig.receiveShadow=true;group.add(fig);
  cast=models=>{const c=castFishwife(models?.woman);if(!c)return false;c.translate(0,h-.05,0).applyMatrix4(m);fig.geometry.dispose();fig.geometry=c;return true;};
  const c=Math.cos(F.yaw),s=Math.sin(F.yaw),r=w/2+.08;solid('gammel-strand-fishwife','Fiskerkone','monument',[[-r,-r],[r,-r],[r,r],[-r,r]].map(([a,b])=>[x+a*c+b*s,z-a*s+b*c]),h+1.9);count.statues++;}
 // a bench at the stair's closed end, its back to the glass
 {const S=G.stair,B=G.bench,[dx,dz]=S.down,l=Math.hypot(dx,dz),ux=dx/l,uz=dz/l,x=S.at[0]+ux*B.out,z=S.at[1]+uz*B.out,y=g(x,z),yaw=Math.atan2(ux,uz),m=new THREE.Matrix4().makeRotationY(yaw).setPosition(x,y,z); // local +z: away from the stair
  parts.push(paint(new THREE.BoxGeometry(B.w,.06,B.d).translate(0,B.h,0),'#8a6a4a').applyMatrix4(m),paint(new THREE.BoxGeometry(B.w,.34,.05).translate(0,B.back-.17,-B.d/2+.02),'#8a6a4a').applyMatrix4(m));
  for(const e of [-1,1])parts.push(paint(new THREE.BoxGeometry(.06,B.back,.06).translate(e*(B.w/2-.1),B.back/2,-B.d/2+.03),'#2f3437').applyMatrix4(m),paint(new THREE.BoxGeometry(.06,B.h,.06).translate(e*(B.w/2-.1),B.h/2,B.d/2-.05),'#2f3437').applyMatrix4(m));
  const c=Math.cos(yaw),s=Math.sin(yaw);solid('gammel-strand-bench','a bench','bench',[[-B.w/2,-B.d/2],[B.w/2,-B.d/2],[B.w/2,B.d/2],[-B.w/2,B.d/2]].map(([a,b])=>[x+a*c+b*s,z-a*s+b*c]),B.back);count.benches++;}
 // the lower quay: the walk in setts with a granite edge, the two flights, the wall in blocks with its coping, the faces down into the
 // water; rails round the landings; benches against the wall, life buoys on it, mooring posts at the edge
 {const Q=G.quay,{P,L,corners}=quayFrame(Q),lv=quayLevels(g,Q),K=Q.stair,W=Q.width,C=Q.colour,lists={},tint=new THREE.Color(),at=(s,o,y)=>{const q=P(s,o);return [q[0],y,q[1]];};
  // A face of four corners [s along, o out, y], in a scanned stone (scan-materials.js): setts for the walk, slabs for what lies flat
  // in granite (coping, edge, treads), ashlar for what stands (the wall, the risers, the faces into the water). Its picture is laid
  // along the quay: `lay` says which two of the corner's numbers it is laid by ('so': flat; 'sy': a wall along; 'oy': an end;
  // 'os': a tread, its slabs across the walk), `shift` moves it so a narrow strip lies inside one slab.
  const quad=(kind,hex,c4,lay='so',k=1,shift=[0,0])=>{const L2=lists[kind]??={pos:[],col:[],uv:[]};tint.set(hex);const p=c4.map(c=>at(...c)),u=c4.map(([s,o,y])=>lay==='so'?[s,o]:lay==='sy'?[s,y]:lay==='oy'?[o,y]:[o,s]).map(([a,b])=>[a+shift[0],b+shift[1]]);
   for(const i of [0,1,2,0,2,3]){L2.pos.push(...p[i]);L2.uv.push(...u[i]);L2.col.push(tint.r*k,tint.g*k,tint.b*k);}};
  // where the surface changes along the way: the corners, every step, the landings; and no piece longer than two metres
  const cuts=new Set([0,L,...corners,K.landing,L-K.landing]);for(const e of [0,1])for(let k=1;k<=lv.ends[e].n;k++){const d=K.landing+k*K.going;cuts.add(e?L-d:d);}
  let B=[...cuts].filter(s=>s>=0&&s<=L).sort((a,b)=>a-b).filter((s,i,a)=>!i||s-a[i-1]>1e-4);B=B.flatMap((s,i)=>{if(!i)return [s];const n=Math.ceil((s-B[i-1])/2),o=[];for(let k=1;k<=n;k++)o.push(B[i-1]+(s-B[i-1])*k/n);return o;});
  const street=s=>{const q=P(s,-K.onto);return g(q[0],q[1]);},stair=s=>s<K.landing+lv.ends[0].run||s>L-K.landing-lv.ends[1].run,landing=s=>s<K.landing||s>L-K.landing;
  for(let i=0;i<B.length-1;i++){const a=B[i],b=B[i+1],m=(a+b)/2,h=lv.at(m),onStair=stair(m);
   if(onStair)quad('slab',C.tread,[[a,-.03,h],[a,W,h],[b,W,h],[b,-.03,h]],'os',1,[0,.25-a]); // a tread or a landing: slabs across the walk, each tread within one
   else{quad('setts',C.setts,[[a,-.03,h],[a,W-Q.edge,h],[b,W-Q.edge,h],[b,-.03,h]]);quad('slab',C.edge,[[a,W-Q.edge,h],[a,W,h],[b,W,h],[b,W-Q.edge,h]],'so',1,[0,.3-(W-Q.edge)]);} // the walk in setts, its edge stones
   quad('ashlar',C.side,[[a,W,h],[a,W,Q.foot],[b,W,Q.foot],[b,W,h]],'sy'); // the face down into the water
   if(i<B.length-2){const h2=lv.at((b+B[i+2])/2);if(Math.abs(h2-h)>.01)quad('ashlar',C.riser,[[b,-.03,h],[b,W,h],[b,W,h2],[b,-.03,h2]],'oy');} // a riser where the next piece lies higher or lower
   if(landing(m)){const hs=street(m);quad('slab',C.tread,[[a,-K.onto,h],[a,-.03,h],[b,-.03,h],[b,-K.onto,h]],'os',1,[0,.25-a]);quad('ashlar',C.riser,[[a,-K.onto,h],[b,-K.onto,h],[b,-K.onto,hs-.05],[a,-K.onto,hs-.05]],'sy');continue;} // the landing's reach onto the quay: a sill a low step over the street
   // the wall: its face over the walk, its face to the street, the coping
   const top=Math.max(street(a),street(b))+Q.wall.h,w=Q.wall.w,F=Q.wall.face,low=Math.min(street(a),street(b))-.3;
   quad('ashlar',C.wall,[[a,F,top-.1],[a,F,h],[b,F,h],[b,F,top-.1]],'sy',1,[0,-(top-.1)]);quad('ashlar',C.wall,[[a,-w,top-.1],[b,-w,top-.1],[b,-w,low],[a,-w,low]],'sy',1,[0,-(top-.1)]);
   quad('slab',C.cope,[[a,-w-.05,top],[a,F+.06,top],[b,F+.06,top],[b,-w-.05,top]],'so',1,[0,w+.35]);quad('slab',C.cope,[[a,F+.06,top],[a,F+.06,top-.1],[b,F+.06,top-.1],[b,F+.06,top]],'sy',.9,[0,.4-top]);quad('slab',C.cope,[[a,F,top-.1],[a,F+.06,top-.1],[b,F+.06,top-.1],[b,F,top-.1]],'so',.8,[0,w+.35]);quad('slab',C.cope,[[a,-w-.05,top-.1],[a,-w-.05,top],[b,-w-.05,top],[b,-w-.05,top-.1]],'sy',.9,[0,.4-top]);}
  for(const e of [0,1]){const s=e?L:0,h=lv.ends[e].top,sw=e?L-K.landing:K.landing,top=street(sw)+Q.wall.h,hs=street(sw); // the two ends: the face under the landing, the sill's end, the wall's end
   quad('ashlar',C.side,[[s,-.03,h],[s,W,h],[s,W,Q.foot],[s,-.03,Q.foot]],'oy');quad('ashlar',C.riser,[[s,-K.onto,h],[s,-.03,h],[s,-.03,hs-.05],[s,-K.onto,hs-.05]],'oy');
   quad('slab',C.cope,[[sw,-Q.wall.w-.05,top],[sw,Q.wall.face+.06,top],[sw,Q.wall.face+.06,hs-.2],[sw,-Q.wall.w-.05,hs-.2]],'oy',.9);
   // a rail round the landing and down the flight on the water's side
   const run=K.landing+lv.ends[e].run,pts=[];for(let d=0;d<=run+.01;d+=run/8){const ss=e?L-d:d;pts.push([ss,W-.08,lv.at(Math.max(0,Math.min(L,e?ss+.01:ss-.01)))]);}
   const bar=(p,q,r=.022)=>parts.push(limb(p,q,r,C.iron));
   for(let i=0;i<pts.length;i++){const [ss,o,y]=pts[i],p=at(ss,o,y);bar(p,[p[0],y+Q.rail,p[2]]);if(i){const [s2,o2,y2]=pts[i-1],q=at(s2,o2,y2);bar([q[0],y2+Q.rail,q[2]],[p[0],y+Q.rail,p[2]],.026);bar([q[0],y2+Q.rail*.5,q[2]],[p[0],y+Q.rail*.5,p[2]],.016);}}
   {const a=at(s,W-.08,h),b=at(s,.1,h);bar([a[0],h+Q.rail,a[2]],[b[0],h+Q.rail,b[2]],.026);bar([a[0],h+Q.rail*.5,a[2]],[b[0],h+Q.rail*.5,b[2]],.016);bar(b,[b[0],h+Q.rail,b[2]]);}}
  // what stands on the walk
  const flat=alongWalk(lv,L,K),yawAt=s=>{const a=P(s-.5,0),b=P(s+.5,0);return Math.atan2(-(b[1]-a[1]),b[0]-a[0]);}; // local +X along the quay, +Z to the water
  for(const t of Q.benches){const s=flat(t),q=P(s,Q.wall.face+.5),m=new THREE.Matrix4().makeRotationY(yawAt(s)).setPosition(q[0],Q.level,q[1]); // iron ends, green slats, its back to the wall
   for(let k=0;k<5;k++)parts.push(paint(new THREE.BoxGeometry(1.7,.03,.07).translate(0,.44,-.16+k*.085),C.slat).applyMatrix4(m));for(let k=0;k<4;k++)parts.push(paint(new THREE.BoxGeometry(1.7,.07,.03).rotateX(-.2).translate(0,.56+k*.1,-.25-k*.02),C.slat).applyMatrix4(m));
   for(const e of [-1,1])parts.push(paint(new THREE.BoxGeometry(.05,.44,.42).translate(e*.8,.22,0),C.iron).applyMatrix4(m),paint(new THREE.BoxGeometry(.05,.5,.05).rotateX(-.2).translate(e*.8,.68,-.27),C.iron).applyMatrix4(m),paint(new THREE.BoxGeometry(.05,.04,.4).translate(e*.8,.62,-.02),C.iron).applyMatrix4(m));count.benches++;}
  for(const t of Q.buoys){const s=flat(t),q=P(s,Q.wall.face+.14),m=new THREE.Matrix4().makeRotationY(yawAt(s)).setPosition(q[0],Q.level,q[1]);parts.push(paint(new THREE.TorusGeometry(.3,.075,8,18).translate(0,1.05,0),C.buoy).applyMatrix4(m),paint(new THREE.BoxGeometry(.06,1.4,.04).translate(0,.7,-.07),C.buoy).applyMatrix4(m));}
  for(let i=0;i<Q.bollards;i++){const s=flat((i+.5)/Q.bollards),q=P(s,W-.3);parts.push(paint(new THREE.CylinderGeometry(.13,.16,.32,8).translate(q[0],Q.level+.16,q[1]),C.iron),paint(new THREE.CylinderGeometry(.18,.13,.07,8).translate(q[0],Q.level+.35,q[1]),C.iron));}
  // the wall holds one on the street: a solid along it, piece by piece
  {const a0=K.landing,b0=L-K.landing,S2=[a0,...corners.filter(s=>s>a0&&s<b0),b0];for(let i=0;i<S2.length-1;i++)solid('gammel-strand-wall-'+i,'the quay\'s wall','wall',[P(S2[i],-Q.wall.w-.05),P(S2[i+1],-Q.wall.w-.05),P(S2[i+1],Q.wall.face+.06),P(S2[i],Q.wall.face+.06)],Q.wall.h);}
  for(const [kind,v] of Object.entries(lists)){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(v.pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(v.col,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(v.uv,2));geo.computeVertexNormals();
   const mesh=new THREE.Mesh(geo,scanMaterial(kind,{side:THREE.DoubleSide}));mesh.name='Gammel Strand: the lower quay, '+kind;mesh.receiveShadow=true;mesh.castShadow=kind!=='setts';group.add(mesh);}
  count.steps=lv.ends.map(e=>e.n);count.length=Math.round(L);}
 {const pl=new THREE.Mesh(uvMetres(mergeGeometries(blocks)),scanMaterial('slab'));pl.name='Gammel Strand: plinth';pl.castShadow=pl.receiveShadow=true;group.add(pl);blocks.forEach(q=>q.dispose());}
 const mesh=new THREE.Mesh(mergeGeometries(parts),stone);mesh.name='Gammel Strand: benches, rails and posts';mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);parts.forEach(q=>q.dispose());
 return {group,obstacles,decks:strandDecks(groundAt,G.quay),count,cast};
}
